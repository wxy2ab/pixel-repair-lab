import test from 'node:test'
import assert from 'node:assert/strict'
import {classify,cohorts,compare} from '../scripts/mistvale-evolution-inlet-lance-transfer-audit.mjs'

const eq=assert.deepEqual
const policy={keys:['late/army_hp'],mean:[100],scale:[.1],margin:.025,
  w:{base:[0,0],line:[0,1],guild:[0,-1]}}
function board(hp){
  const data={army_hp:hp}
  return new Proxy(data,{get(t,k){
    if(['seed','winner','results','trace'].includes(k))assert.fail('Non-public property read')
    return t[k]??1
  }})
}
function row(terrain,seat,hp,incumbent='base',fog='off'){
  const c={n:2,goal:'leaders',slots:2,first:+!seat,city:0,rich:1,trade:0,train:1,build:2,size:3,race:seat,fog}
  return {terrain,seat,view:{c,x:board(100),now:board(hp),incumbent},
    get results(){assert.fail('Read terminal')}}
}
const map=(id,hp,fog='off')=>[0,1].map(seat=>row(id,seat,hp,'base',fog))

test('actual public inputs are independent of the retrospective rival cohort',()=>{
  const same=classify(policy,map('a',140))
  const early=classify(policy,[row('a',0,140),row('a',1,140,'foundry')])
  eq([same[0].earlyRival,early[0].earlyRival],[false,true])
  eq(same[0].values,early[0].values)
  eq([same[0].arm,early[0].arm,early[1].arm],['line','line','foundry'])
  eq(early[0].z['late/army_hp'],3)
  const groups=cohorts(early)
  eq([groups.eligible.length,groups.earlySelf.length,groups.eligibleEarlyRival.length],[1,1,1])
})

test('exact matching removes a pure composition shift but preserves a real conditional change',()=>{
  const a=classify(policy,[...map('a',100),...map('b',120,'all')])
  const b=classify(policy,[...map('c',100),...map('d',100),...map('e',120,'all')])
  const t=compare(a,b)
  eq([t.support.cells,t.support.seats,t.support.unmatched],[2,6,0])
  const hp=t.fields['late/army_hp']
  assert.notEqual(hp.train.mean,hp.control.mean)
  eq([hp.matched.delta,hp.model.delta,t.switchRate.delta],[0,0,0])
  const c=compare(a,classify(policy,map('c',130)))
  eq(c.fields['late/army_hp'].matched.delta,30)
  eq(c.fields['late/army_hp'].outside,2)
})

test('unmatched settings remain in raw statistics without creating extrapolated decisions',()=>{
  const t=compare(classify(policy,map('a',100)),classify(policy,map('b',90,'partial')))
  eq([t.control.seats,t.support.unmatched,t.support.seats,t.switchRate],[2,2,0,null])
  eq(t.fields['late/army_hp'].matched,null)
  eq(t.fields['late/army_hp'].model,null)
})

test('missing seats and missing activation windows fail instead of silently changing the denominator',()=>{
  assert.throws(()=>classify(policy,map('a',100).slice(1)))
  const bad=map('b',100)
  bad[0].view.now=null
  assert.throws(()=>classify(policy,bad))
})

test('a preceding R5 recruitment can differ even when the first four rounds share a prefix',()=>{
  const rows=classify(policy,[row('a',0,100,'guild'),row('a',1,100,'line')])
  const groups=cohorts(rows)
  eq(groups.eligibleNoEarlyRival.length,2)
  eq(groups.eligibleEarlierDraftOnly.map(t=>t.seat),[1])
  eq(groups.eligibleBasePrefix.map(t=>t.seat),[0])
})

test('cluster uncertainty keeps correlated seats in each map together',()=>{
  const a=classify(policy,[...map('a',100),...map('b',100)])
  const b=classify(policy,[...map('c',90),...map('d',110)])
  const t=compare(a,b)
  eq(t.fields['late/army_hp'].matched.se,10)
  eq(t.fields['late/army_hp'].model.se,1)
})
