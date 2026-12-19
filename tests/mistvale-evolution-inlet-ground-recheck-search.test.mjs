import test from 'node:test'
import assert from 'node:assert/strict'
import {build as catalogue} from '../scripts/mistvale-evolution-inlet-ground-recheck-catalogue.mjs'
import {build,patch,project,examples} from '../scripts/mistvale-evolution-inlet-ground-recheck-attach.mjs'
import {reserve,company} from '../scripts/mistvale-evolution-inlet-ground-recheck-surge.mjs'
import {second} from '../scripts/mistvale-evolution-inlet-ground-recheck-next.mjs'
import {window} from '../scripts/mistvale-evolution-inlet-ground-recheck-plan.mjs'
const eq=assert.deepEqual
test('save points without changing the input state, prioritize actual recipients',()=>{
  const s={commands:[{points:3,used:false}],bag:{elixir:1}}
  const parked=reserve(s)
  assert.ok(!s.commands[0].used&&parked.commands[0].used)
  const lord={id:1,type:'leader',training:{attribute:'vigor'},gear:'cloak',x:0}
  const friends=[2,3,4].map((id,j)=>({id,x:j,hp:23,mp:5}))
  const P={stats:t=>({mp:5,reach:3,attacks:[{strikes:t.id===4?5:2}]}),
    distance:(u,t)=>Math.abs(t.x-u.x),commandTypes:{charge:{cost:3}},
    recipients:(_,id)=>id===1?friends.slice(0,2):id===3?friends.slice(1):[]}
  const b={s,lord,friends,foes:[{u:{type:'leader',x:13}}]}
  eq(company(P,b).ids,[3,4])
  eq(company(P,{...b,s:parked}),undefined)
  eq(window(P,b),{safe:true,shooters:3,pairs:1,refill:true})
  s.commands[0].points=2
  eq(company(P,b),undefined)
})
test('a single visible leader is insufficient in fog or before two were present',()=>{
  const b={s:{fog:false},foes:[{u:{type:'leader',id:1}}]}
  eq(second(b,1),undefined)
  eq(second(b,2),b.foes[0].u)
  eq(second({...b,s:{fog:true}},2),undefined)
  eq(second({...b,foes:[...b.foes,...b.foes]},2),undefined)
})
test('a repeated hash is a provenance alias, conflicting weights are rejected',()=>{
  const t={hash:'x',weight:1},r={attempts:[t,{...t,weight:0}],traces:[{hash:'x',win:true}]}
  eq(examples(r).length,1)
  assert.throws(()=>examples({...r,attempts:[t,t]}))
  assert.throws(()=>examples({...r,traces:[]}))
})
test('native replays, prior evidence and seven distinct wins survive the fixed 24-seat merge',()=>{
  const s=catalogue(patch)
  eq(s.stats,{attempts:34,priorUnique:22,unique:34,wins:7,timeouts:0,rescued:3})
  const merged=build('384b81c5d4aa11e2df78b530fbe970c52fef4a18413336730c88ea16891149c1')
  eq(merged.base,'b2e64f19ac74ba4921497ad8812e3d0d660fe2e29220db58a87046ced6780079')
  eq([merged.cut.playFinal,merged.cut.rescueFinal],[true,true])
  eq([merged.totals.attempts,merged.totals.unique,merged.totals.wins],[250,214,35])
  eq(merged.totals.designated,24)
  eq(merged.solved.map(t=>[t.i,t.seat,t.wins.length]),[[432591,1,3],[432579,1,2],[432505,2,2]])
  const {records,summary}=project(merged.base)
  eq(summary,merged)
  eq(records.reduce((n,t)=>n+examples(t).length,0),merged.totals.unique)
  const row=records.find(t=>t.i===432505)
  const wins=examples(row).filter(t=>t.y.win)
  eq(wins.map(t=>[t.arm,t.y.rounds,t.y.losses]),[['next-1',8,1],['next-4',9,5]])
  eq(row.frontier,[wins[0].hash])
  eq(row.curves[wins[0].link].deaths,[[6,1],[8,0]])
})
