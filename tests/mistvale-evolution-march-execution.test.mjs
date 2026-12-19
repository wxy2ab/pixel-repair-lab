import assert from 'node:assert/strict'
import test from 'node:test'
import {execution,summarize,audit} from '../scripts/mistvale-evolution-march-execution.mjs'
import {cooperation} from '../scripts/mistvale-evolution-duty-first-audit.mjs'

function placement(fields={}){
  const p={gun:1,guard:2,sources:[],gapAtHandoff:1,forecast:true,facing:true,pre:true,shots:[],...fields}
  return {...p,kills:cooperation(p)}
}
function game(seat,win,mode,pairs=[],shots=[]){
  return {id:'612/'+seat,group:'dev-17',i:612,seat,j:seat,players:2,mode,win,aborted:0,
    results:{control:{win:false,hash:'anchor'},trial:{win,hash:mode}},pairs,shots}
}
test('temporary regrouping, omitted contacts, deaths and handoff gaps have separate denominators',()=>{
  const together={offset:60,gap:1,alive:true,aligned:true,possible:false}
  const split={offset:31,step:1,mover:'rear',tag:'rear'}
  const r=game(0,false,'first',[
    placement({split,rejoined:{offset:32},member:together,atFirst:together}),
    placement({split:{...split,tag:'fallback'},member:{...together,gap:4,aligned:false},gapAtHandoff:4}),
    placement({split}),
    placement({member:{offset:75,alive:false,gap:null}})])
  const t=execution([r])
  assert.equal(t.formation.splitBeforeMemberContact,3)
  assert.equal(t.formation.adjacentAtHandoff,3)
  assert.equal(t.contact.noMemberContact,1)
  assert.equal(t.contact.splitBeforeActualContact,2)
  assert.equal(t.contact.restoredAtContact,1)
  assert.deepEqual(t.contact.source,{rear:1,fallback:1})
  assert.deepEqual(t.contact.atContact,{n:3,adjacent:1,apart:1,lostMember:1,facingActual:1,physicalOpportunity:0})
  assert.equal(t.contact.latestAtFirst.adjacent,1)
})
test('a forecast, another screen provider and three actual strikes are not three planned screens',()=>{
  const t=execution([game(0,true,'march',[placement({sources:[6]})],[
    {walls:[7],attempts:1,planned:false},{walls:[2],attempts:3,planned:true,sole:true,counter:true}])])
  assert.equal(t.formation.predicted,1)
  assert.equal(t.formation.immediatePhysical,1)
  assert.equal(t.actual.anyScreen,2)
  assert.equal(t.actual.planned,1)
  assert.equal(t.actual.counter,1)
  assert.equal(t.actual.strikes,3)
})
test('same target requires two orders, a joint kill also requires actual damage from both members',()=>{
  const shot={id:1,offset:11,target:7,damage:3,kind:'attack',directed:true,tag:'fire'}
  const strike={...shot,id:2,offset:12,tag:'counterpress',death:true}
  const t=execution([game(0,true,'first',[
    placement({shots:[shot,strike]}),
    placement({shots:[{...shot,damage:0},strike]}),
    placement({shots:[shot,{...strike,id:3,directed:false}]})
  ])])
  assert.equal(t.sameTurn.bothFired,2)
  assert.equal(t.firing.bothSameTarget,2)
  assert.equal(t.sameTurn.jointKills,2)
  assert.equal(t.sameTurn.jointByBoth,1)
  assert.equal(t.sameTurn.jointBothDirected,1)
  assert.equal(t.firing.seatsJointKill,1)
})
test('gain and loss are paired against first, not the shared control, on each separate seat',()=>{
  const rows=[0,1].map(seat=>({first:game(seat,!!seat,'first'),march:game(seat,!seat,'march')}))
  const s=summarize(rows)
  assert.deepEqual(s.gained.ids,['612/0'])
  assert.deepEqual(s.lost.ids,['612/1'])
  assert.deepEqual(s.lost.first.vsShared.gained,['612/1'])
  assert.equal(s.all.first.seats,2)
  assert.throws(()=>summarize([...rows,rows[0]]),/Repeated seat/)
  assert.throws(()=>summarize([{first:rows[0].first,march:rows[1].march}]))
  rows[1].first.results.control.hash='other'
  assert.throws(()=>summarize(rows))
})
test('reject more than two replay workers before accessing archives',async()=>{
  await assert.rejects(audit({threads:3}))
})
