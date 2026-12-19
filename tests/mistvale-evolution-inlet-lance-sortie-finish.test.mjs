import test from 'node:test'
import assert from 'node:assert/strict'
import {finish,finishOrder} from '../scripts/mistvale-evolution-inlet-lance-sortie-finish.mjs'

function fixture(){
  const me={side:0,type:'leader',hp:38,id:3}
  const target={id:7,side:1,type:'leader',hp:4,x:4,y:2,z:0}
  const v={side:0,phase:'playing',round:7,fog:{},known:true,units:[me,target],stock:{wood:34,gem:0,stone:19},
    config:{mode:'city',victory:'leaders',project:'either',sides:2},eco:{projects:[{type:'trade',level:1}]}}
  const stages=(...bills)=>({stages:bills.map(cost=>({cost}))})
  const M={explored:(s,p)=>s.known&&p.x===4&&p.y===2,
    mapOf:s=>({rules:{city:true,buildings:3,project:s.config.project}}),
    ecoCount:s=>s.buildings??4,ecoStock:s=>s.stock,projectLevel:s=>s.eco.projects[0]?.level??0,
    projects:{trade:stages({wood:4},{gem:2,wood:5},{gem:3,wood:7}),
      beacon:stages({stone:4},{stone:5},{stone:7})},
    townBlocked:s=>s.full,
    economy:{projectReady:(s,k,type,j)=>!s.unready||j<2,
      quote(s,a){
        if(s.full)return null
        if(a.op==='project'){
          const {cost}=M.projects[a.type].stages[M.projectLevel(s,0)]
          return Object.entries(cost).every(([k,n])=>s.stock[k]>=n)?{cost}:null
        }
        if(a.op==='buy')return a.amount<=(s.max??5)?{gold:-a.amount}:null
        if(a.op==='sell')return {gold:2*a.amount}
      }}}
  const log=[],attack={kind:'attack',id:3,target:7},other={kind:'move'}
  const start=finish((M,ctx,base)=>base)(M,{notify:t=>log.push(t)},
    ()=>({next:s=>s.units.includes(target)?attack:other}))
  return {M,v,start,log,attack,other,me,target}
}

test('fog needs a witnessed strike, a still observable target tile and the same turn',()=>{
  for(const mod of ['hidden','lost','survived','later','empty','other']){
    const {v,start,log,other,attack,target,me}=fixture()
    if(mod==='hidden')v.known=false
    if(mod==='empty')v.units=[me]
    const turn=start(v)
    if(mod!=='empty')assert.deepEqual(turn.next(v),attack)
    v.known=mod!=='lost'
    v.units=[me]
    if(mod==='other')v.units.push({...target,type:'bow',id:19})
    if(mod==='survived')v.units.push({...target,hp:1})
    if(mod==='later')v.round++
    assert.deepEqual(turn.next(v),other)
    assert.deepEqual(log,[])
  }
})
test('public kill survives quota exhaustion and is local to one controller',()=>{
  const {v,start,me,attack,log}=fixture(),t=start(v)
  assert.deepEqual(t.next(),attack)
  v.units=[me];v.full=true
  assert.deepEqual(t.next(v),{kind:'end'})
  v.full=false;v.round++
  const next=start(v)
  assert.deepEqual(next.next(),{kind:'economy',op:'buy',type:'gem',amount:5})
  v.stock.gem=5
  assert.deepEqual(next.next(v),{kind:'economy',op:'project',type:'trade'})
  assert.deepEqual(log.map(t=>t.round),[7,8,8])
  const fresh=fixture()
  assert.deepEqual(fresh.start(v).next(),fresh.other)
})
test('excludes multiplayer, unmet prerequisites, wrong objectives, active opponents and completed projects',()=>{
  for(const change of [v=>v.config.sides=3,v=>v.config.victory='eliminate',v=>v.config.mode='war',
    v=>v.config.project='off',v=>v.unready=true,v=>v.buildings=2,v=>v.eco.projects[0].level=3,
    v=>v.units=[],v=>v.units.push({side:1,hp:2,type:'bow'})]){
    const {v,M,me}=fixture()
    v.units=[me];v.fog=null
    change(v)
    assert.equal(finishOrder(M,v),undefined)
  }
})
test('open board chooses a feasible cheaper route and respects purchases already made',()=>{
  const {v,start,me}=fixture()
  v.units=[me];v.fog=null;v.eco.projects[0]=null
  assert.deepEqual(start(v).next(),{kind:'economy',op:'project',type:'beacon'})
  v.eco.projects[0]={level:1,type:'trade'}
  v.max=3
  assert.deepEqual(start(v).next(),{kind:'economy',op:'buy',type:'gem',amount:3})
})
test('raising cash never sells reserved goods for a later stage',()=>{
  const {v,M,me}=fixture()
  v.units=[me];v.max=0;v.stock={gem:0,wood:12,stone:0}
  assert.deepEqual(finishOrder(M,v),{kind:'end'})
  v.stock.wood+=3
  assert.deepEqual(finishOrder(M,v),{kind:'economy',op:'sell',type:'wood',amount:3})
})
