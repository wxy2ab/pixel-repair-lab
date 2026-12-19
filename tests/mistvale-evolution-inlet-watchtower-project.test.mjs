import test from 'node:test'
import assert from 'node:assert/strict'
import {projectOrder,closeProject} from '../scripts/mistvale-evolution-inlet-watchtower-project.mjs'
import {closeTown} from '../scripts/mistvale-evolution-inlet-watchtower-project-town.mjs'

function scene(){
  const rules={city:true,project:'either',buildings:5},map={limit:52,rules}
  const state={round:48,units:[{type:'leader',hp:5,side:0}],fog:{},eco:{projects:[{level:2,type:'beacon'}]}}
  const M={mapOf:()=>map,ecoCount:()=>7,townBlocked:()=>false,projectLevel:v=>v.eco.projects[0].level,
    v4Visible:v=>v,explored:(_,u)=>u.public,ecoStock:()=>({gem:0,stone:5}),projects:{beacon:{stages:[
      {},{},{cost:{gem:3,stone:4}}]}},economy:{projectReady:()=>true,quote:()=>({})}}
  return {M,state,rules}
}

test('a late public quote uses the established path and no elimination ledger',()=>{
  const {M,state}=scene()
  for(const k of ['seed','result','outAt','winner','trace','seat','opponent'])
    Object.defineProperty(state,k,{get(){throw Error('Unexpected '+k)}})
  assert.deepEqual(projectOrder(M,state),{kind:'economy',op:'project',type:'beacon'})
  state.units.push({side:1,hp:50,public:true})
  assert.equal(projectOrder(M,state),undefined)
  state.units[1].public=false
  assert.equal(projectOrder(M,state).type,'beacon')
})
test('ordinary turns, missing buildings, finished projects and blocked towns are left alone',()=>{
  const {M,state,rules}=scene()
  assert.equal(projectOrder(M,{...state,round:12}),undefined)
  assert.equal(projectOrder({...M,townBlocked:()=>true},state),undefined)
  assert.equal(projectOrder({...M,ecoCount:()=>2},state),undefined)
  assert.equal(projectOrder({...M,projectLevel:()=>3},state),undefined)
  assert.equal(projectOrder({...M,economy:{...M.economy,quote:()=>null}},state),undefined)
  rules.city=false
  assert.equal(projectOrder(M,state),undefined)
})
test('a one-slot purchase protects required materials and requires a later project turn',()=>{
  const {M,state}=scene()
  M.economy.quote=(_,a)=>a.op==='buy'||a.op==='sell'
  assert.deepEqual(projectOrder(M,state),{kind:'economy',op:'buy',type:'gem',amount:3})
  assert.equal(projectOrder(M,{...state,round:52}),undefined)
  M.economy.quote=(_,a)=>a.op==='sell'
  assert.deepEqual(projectOrder(M,state),{kind:'economy',op:'sell',type:'stone',amount:1})
})
test('single intervention falls through to the original controller for every later command',()=>{
  const {M,state}=scene(),orders=[],ctx={notify:q=>orders.push(q)}
  const original=()=>v=>({next:()=>({kind:'end',round:v.round})})
  const controller=closeProject(original)(M,ctx)
  const first=controller(state)
  assert.equal(first.next().op,'project')
  assert.deepEqual(first.next(),{kind:'end',round:48})
  assert.deepEqual(controller({...state,round:49}).next(),{kind:'end',round:49})
  assert.equal(orders.length,1)
  const repeat=closeProject(original,'finish')(M,ctx)
  assert.equal(repeat(state).next().op,'project')
  assert.equal(repeat({...state,round:49}).next().op,'project')
  assert.equal(repeat({...state,round:50,units:[]}).next().kind,'end')
})

test('a second town slot starts the now affordable project before reverting to crafts',()=>{
  const {M,state}=scene(),orders=[]
  M.townLimits=()=>({actions:2})
  M.economy.quote=(s,a)=>a.op==='buy'||a.op==='project'&&s.paid
  const original=()=>()=>({next:()=>({kind:'end'})})
  const turn=closeTown(original)(M,{notify:a=>orders.push(a)})(state)
  assert.equal(turn.next().op,'buy')
  assert.equal(turn.next({...state,paid:true}).op,'project')
  assert.equal(turn.next().kind,'end')
  assert.equal(orders.length,2)
  const noCredit=closeTown(original)(M,{notify(){}})(state)
  assert.equal(noCredit.next().op,'buy')
  assert.equal(noCredit.next(state).kind,'end')
})
