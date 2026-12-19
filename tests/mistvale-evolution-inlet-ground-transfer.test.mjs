import {test} from 'node:test'
import assert from 'node:assert/strict'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {pairs,budget,arms,driver,eligible,parameters,schedule} from '../scripts/mistvale-evolution-inlet-ground-transfer-policy.mjs'
import {readLoop,root} from '../scripts/mistvale-evolution-inlet-ground-transfer-verify.mjs'

test('paired transfer programmes have identical purchase windows and deployment rules',()=>{
  assert.equal(new Set(arms).size,4)
  for(const {candidate,control,budget:b} of schedule()){
    const {program:a,...q}=parameters(candidate),{program:c,...r}=parameters(control)
    assert.notEqual(a,c)
    assert.deepEqual(q,r)
    assert.equal(b,budget)
    assert.equal(typeof driver(candidate),'function')
  }
  assert.throws(()=>driver('other'))
  const config={sides:3,victory:'eliminate',get seed(){throw Error('private')}}
  assert.equal(eligible({config}),true)
  config.townLimits={actions:1}
  assert.equal(eligible({config}),false)
  assert.equal(driver('base')(null,{},()=>7)(),7)
})
test('both archived successes have complete decision hashes and distinct native receipts',()=>{
  const {history,panel}=readLoop(),summary=get(root,'summary')
  assert.deepEqual([history.length,new Set(history.map(t=>t.y.hash)).size,summary.won],[16,15,2])
  const cost=get(root,'costs-3af82f61c14cb1190aa00125eb2548730174cc0c049ff9bcacc802036ac457d5')
  assert.equal(cost.key,summary.key)
  for(const t of panel){
    const r=get(root,t.name),p=cost.records.find(u=>u.name===t.name)
    assert.deepEqual(summary.records.find(u=>u.name===t.name),r)
    assert.deepEqual([r.decisions,r.link,r.recomputed],[digest(t.one),t.link,t.y.win])
    assert.deepEqual([p.link,p.outcome.win,p.economy.orders],[r.link,t.y.win,7])
  }
  for(const [candidate,control] of pairs){
    const r=cost.contrasts.find(t=>t.name===candidate)
    assert.deepEqual([r.control,r.diff.offset],[control,205])
    assert.equal(cost.records.find(t=>t.name===candidate).outcome.win,true)
    assert.equal(cost.records.find(t=>t.name===control).outcome.win,false)
  }
})
