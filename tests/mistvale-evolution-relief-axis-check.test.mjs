import test from 'node:test'
import assert from 'node:assert/strict'
import {probe} from '../scripts/mistvale-evolution-relief-axis-check.mjs'
import {measured,classification} from '../scripts/mistvale-evolution-relief-axis-check-report.mjs'
const bids=[{side:1},{side:2}]
const shot=(actor,round,offset,id,defender,leader=false)=>({actor,round,offset,from:{id},defender,leader})
const turns=[{actor:2,round:5,offset:0},{actor:3,round:5,offset:1},
  {actor:0,round:6,offset:3},{actor:3,round:8,offset:6},{actor:0,round:9,offset:7}]
test('label four physical turns, correctly wrapping around the seat before the next global round',()=>{
  const {responses}=measured(2,4,5,bids,turns,[
    shot(3,5,1,1,2),shot(3,5,2,1,2),shot(0,6,3,5,2),
    shot(3,8,6,2,2),shot(0,9,7,6,2),shot(0,10,8,7,2)])
  assert.deepEqual(responses.pressure,{actor:3,label:'press',turnsSeen:2,attacks:3,attackingUs:3})
  assert.deepEqual(responses.flank,{actor:0,label:'press',turnsSeen:2,attacks:2,attackingUs:2})
})
test('one unit can shoot multiple times without committing a second unit, or fire once elsewhere',()=>{
  const {responses}=measured(2,4,5,bids,turns,[
    shot(3,5,1,1,2),shot(3,5,2,1,2),shot(0,6,3,4,3),
    shot(3,9,8,2,2),shot(0,10,9,5,2)])
  assert.equal(responses.pressure.label,'probe')
  assert.equal(responses.flank.label,'quiet')
  assert.equal(responses.flank.attacks,1)
})
test('actual target and first leader after assignment can differ from planned front',()=>{
  const seen=measured(2,4,5,bids,turns,[shot(2,4,-1,9,0,true),shot(2,5,0,10,3),shot(2,6,4,11,1,true)])
  assert.equal(seen.responses.pressure.actor,3)
  assert.equal(seen.firstShot.defender,3)
  assert.equal(seen.firstLord.defender,1)
  assert.deepEqual(seen.targets,[3,1])
  const labels={flank:'quiet',pressure:'quiet'}
  const item={bids,observed:{flank:labels,pressure:labels,budget:labels},details:{flank:seen,pressure:seen},
    flank:{hash:'a',win:true},budget:{hash:'b',win:false},far:{hash:'a',win:true},pressure:{hash:'b',win:false}}
  const d=classification([item,{bids:null}])
  assert.equal(d.altered.n,1)
  assert.equal(d.altered.sameFar,1)
  assert.equal(d.actual.pressure.firstChosen,1)
  assert.equal(d.actual.pressure.firstLordChosen,0)
  assert.equal(d.actual.flank.everChosen,0)
})
test('fallback sentinel never becomes a command and resets at the next own turn',()=>{
  const M={v12Orders:{}},prior=probe(M,null,'budget',false),now=probe(M,null,'budget',true)
  for(const p of [prior,now]){
    assert.deepEqual(p.step({round:18},true,610),{round:18,offset:610,action:null})
    assert.equal(p.step({round:18},false,611),null)
    assert.deepEqual(p.step({round:19},true,771),{round:19,offset:771,action:null})
    assert.equal(p.events.length,0)
    assert.equal(p.history.length,2)
  }
})
