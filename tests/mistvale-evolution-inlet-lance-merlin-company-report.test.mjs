import test from 'node:test'
import assert from 'node:assert/strict'
import {prefix,summarize} from '../scripts/mistvale-evolution-inlet-lance-merlin-company-report.mjs'

const eq=assert.deepEqual
test('a read includes contiguous closures only, with an optional exclusive cap',()=>{
  const names=['closed-49.json','closed-48.json','map-50','plan.json']
  eq(prefix(names),50)
  eq(prefix(names,49),49)
  assert.throws(()=>prefix(names,51))
  assert.throws(()=>prefix([...names,'closed-51.json']))
  assert.throws(()=>prefix([...names,'summary.json']))
})

test('identical games across arms stay paired, and censored responses have no denominator',()=>{
  const t={j:51,seat:2,trace:'A',offset:12,arm:'shield',direct:1,future:0,
    retained:true,directHeld:1,futureHeld:0,shieldMoved:false,targetMoved:false,
    shieldAttacks:0,targetAttacks:1,targetDamage:10,shieldDamage:0,
    screened:1,soleScreened:1,screenedHits:2,removedThreats:0}
  const dup={...t,arm:'joint'}
  const other={...t,j:52,direct:0,future:2,directHeld:0,shieldMoved:true,retained:false,screened:0,soleScreened:0,screenedHits:0}
  const censored={...other,j:53,direct:1,retained:null,futureHeld:null,directHeld:null,removedThreats:null}
  const q=summarize([t,dup,other,censored])
  eq([q.byArm.shield.events,q.byArm.joint.events,q.duplicateEvents],[3,1,1])
  eq([q.unique.events,q.unique.observed,q.unique.rate,q.unique.screened],[3,2,.5,1])
  eq([q.directOnly.held,q.futureOnly.brokenAfterMove,q.mixed.rate,q.unique.future],[1,1,null,2])
  eq(q.examples.screened,t)
  eq(q.examples.displaced,other)
  assert.throws(()=>summarize([t,{...dup,screened:0}]))
})
