import test from 'node:test'
import assert from 'node:assert/strict'
import {screen,pick,roll} from '../scripts/mistvale-evolution-lineup-portfolio.mjs'
import {lineup,programs} from '../scripts/mistvale-evolution-lineup-policy.mjs'
import {fit,forecast,heldOut,buildExamples,utility,report} from '../scripts/mistvale-evolution-lineup-model.mjs'

const candidate=(type,cell,score=10,other={})=>({score,type,cell,reach:1,shield:0,heal:0,
  bill:{gold:10},...other})
test('screen excludes leaders and heavy flyers without an eligible formation',()=>{
  const M={formation:u=>u.form}
  assert.ok(screen(M,{type:'a',form:'line'}))
  assert.ok(screen(M,{type:'b',form:'armor'}))
  assert.ok(!screen(M,{type:'leader',form:'armor'}))
  assert.ok(!screen(M,{type:'gryphon',form:'wing',hp:60,reach:1}))
})
test('formation pair qualifies for a bonus but cannot double-spend a cell or material',()=>{
  const front=candidate('line','cell1',12,{shield:true,bill:{gold:10,metal:1}})
  const heal=candidate('medic','cell2',8,{heal:5})
  const mage=candidate('mage','cell3',14)
  const pool=[front,heal,mage]
  const funds={gold:20,metal:1}
  assert.deepEqual(pick(pool,funds).b,heal)
  assert.notEqual(pick(pool,{gold:20}).a,front)
  assert.equal(pick(pool,{gold:19,metal:1}).b,undefined)
  assert.equal(pick(pool,funds,false).b,undefined)
  assert.equal(pick([front,{...heal,cell:'cell1'}],funds).b,undefined)
  assert.equal(pick([front,{...heal,bill:{gold:10,metal:1}}],funds).b,undefined)
})
function dummy(){
  const rank={hp:35,mp:6,attacks:[{strikes:3,damage:6,reach:1}],reach:1,cost:10}
  const M={v4Visible:v=>v,mapOf:()=>({rules:{},fieldCap:20}),townLimits:()=>({actions:1}),
    formation:u=>u.type==='guard'?'line':'wing',stats:()=>rank,ecoStock:()=>({wood:1}),
    twilightUnit:(_s,u)=>u,recruitCells:()=>[{x:1,y:0},{x:2,y:0},{x:3,y:0}],
    recruitTypes:()=>['guard','bird'],explored:(_,p)=>p.x!==1,
    economy:{prices:()=>({sell:1})}}
  const s={round:1,eco:{sites:[]},fog:true,units:[{type:'leader',hp:40,side:0}],gold:[21,10]}
  return {M,s}
}
test('unknown first cell does not hide known cells, and a changed budget voids the partner',()=>{
  const {M,s}=dummy()
  const plan=roll(M,s,false,true)
  assert.ok(plan.partner)
  assert.notEqual(plan.action.x,1)
  assert.notEqual(plan.partner.action.x,1)
  assert.equal(roll(M,{...s,gold:[9,10]},false,false,plan.partner),undefined)
  assert.ok(roll(M,{...s,gold:[10,10]},false,false,plan.partner).honored)
})
test('controller passes the actual live post-purchase state to the original marcher',()=>{
  const {M,s}=dummy()
  s.fog=false
  const events=[],balances=[]
  const ctx={fallback:v=>{
    balances.push(v.gold[0])
    return {next:()=>({kind:'move'})}
  },notify:e=>events.push(e)}
  const decide=lineup(M,ctx,()=>programs.wing),d=decide(s)
  assert.equal(d.next(s).kind,'recruit')
  const after={...s,gold:[11,10]}
  assert.equal(d.next(after).kind,'move')
  assert.deepEqual(balances,[11])
  assert.equal(events.length,1)
  assert.equal(events[0].reserve,11)
})

function sample(){
  const mk=(id,terrain,value,y)=>({id,terrain,y,x:Array.from({length:29},(_,i)=>i===0?value:1),
    hall:y>0,wing:y<0})
  return [mk('a','a',1,1),mk('b','a',2,1),mk('c','b',3,-1),mk('d','c',4,-1)]
}
test('held-out terrain removes all its seats before fitting, and irrelevant fields cannot affect forecasts',()=>{
  const p=sample(),rows=heldOut(p)
  assert.equal(rows[0].n,2)
  assert.equal(rows[0].estimate,-1)
  const model=fit(p),x=p[0].x.slice(),before=forecast(model,x)
  x[14]=900;x[22]=-1
  assert.equal(forecast(model,x),before)
  p[1].y=-50;p[0].y=-5
  assert.equal(heldOut(p)[0].estimate,-1)
  assert.equal(report(rows).pairs,4)
})
test('ignore duplicated traces and refuse unpaired or mismatched observations',()=>{
  const x=Array(29).fill(0)
  const a={id:'a',seat:0,players:3,rank:1,survived:12,x,result:{win:true,hash:'a'},mode:'hall'}
  const b={...a,result:{win:false,hash:'b'},mode:'wing',rank:2,survived:100}
  const map=new Map([['a','terrain']])
  assert.ok(utility(a)>utility(b))
  assert.ok(buildExamples([a,b],map)[0].y>0)
  assert.deepEqual(buildExamples([a,{...b,result:a.result}],map),[])
  assert.throws(()=>buildExamples([a],map),/Unpaired/)
  assert.throws(()=>buildExamples([a,{...b,x:[1,...x.slice(1)]}],map),/Mismatched/)
})
