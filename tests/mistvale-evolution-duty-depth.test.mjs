import test from 'node:test'
import assert from 'node:assert/strict'
import {grade,better,propose} from '../scripts/mistvale-evolution-duty-depth.mjs'
import {protect} from '../scripts/mistvale-evolution-duty-stay.mjs'
import {prefer,pairs} from '../scripts/mistvale-evolution-duty-budget.mjs'
import {early} from '../scripts/mistvale-evolution-duty-gate.mjs'
const result=(win,rounds=23,losses=10,hash=String(win))=>({win,timeout:false,hash,rounds,losses,actions:30})
function candidate(k,win,rounds=23,losses=10){
  return {k,result:result(win,rounds,losses),grade:grade({winner:win?0:1,rounds,
    outAt:win?[null,rounds]:[rounds,null],hp:win?[100,0]:[0,200],losses:[losses,0]},0)}
}
test('every feasible prefix stays searchable even after an unsuccessful intermediate step',()=>{
  const stages=['rear','guard','medic','rear','guard','fire','counterpress','rear','guard']
  const events=stages.map((stage,i)=>({stage,round:i<3?12:i<7?13:14}))
  const history=[candidate(0,false),candidate(stages.length,false)]
  assert.equal(propose(events,history),3)
  for(let i=1;i<events.length;i++){
    const k=propose(events,history)
    assert.ok(k>0&&k<events.length&&!history.some(h=>h.k===k))
    history.push(candidate(k,k===4||k===8))
  }
  assert.equal(propose(events,history),null)
  assert.equal(propose([],history),null)
  assert.equal(propose(events.slice(0,1),history),null)
})
test('victory always outranks survival, then shorter wins and lower losses take precedence',()=>{
  assert.ok(better(candidate(5,true,42,50),candidate(2,false,60,0)))
  assert.ok(better(candidate(13,true,32,39),candidate(15,true,39,60)))
  assert.ok(!better(candidate(15,true,32,61),candidate(13,true,32,39)))
  assert.equal(prefer(result(false),result(true)).win,true)
  assert.equal(prefer(result(true,25),result(true,24)).rounds,24)
  assert.equal(prefer(result(true,25,8),result(true,25,2)).losses,2)
})
test('the same map may have gains and regressions in different seats',()=>{
  const rows=[0,1].map(seat=>({i:14,seat,players:2,results:{
    shared:result(!seat),base:result(!seat),first:result(!!seat)}}))
  const {costs,stats}=pairs(rows,['base','first'])
  assert.equal(costs.first.gained,1)
  assert.equal(costs.first.lostIfReplaced,1)
  assert.equal(costs.first.games,4)
  assert.equal(stats.all.arms.first.wins,2)
  assert.equal(stats.all.arms.base.wins,1)
  assert.equal(early({step:3}),false)
  assert.equal(early({step:4}),true)
})
test('a hold only constrains the inherited view of a completed living pair this turn',()=>{
  const M={distance:(a,b)=>Math.abs(a.x-b.x)}
  const v={round:8,units:[0,1,2].map(id=>({x:id,id,side:0,hp:8,mp:4,acted:false}))}
  const order={round:8,plan:{gun:1,guard:2},completed:true}
  const mask=protect(M,v,order)
  assert.deepEqual(mask.units.map(u=>u.mp),[4,0,0])
  assert.ok(mask.units.every(u=>!u.acted))
  assert.deepEqual(v.units.map(u=>u.mp),[4,4,4])
  assert.equal(protect(M,v,{...order,completed:false}),v)
  assert.equal(protect(M,v,{...order,round:7}),v)
  v.units[1].hp=0
  assert.equal(protect(M,v,order),v)
})
