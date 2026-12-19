import test from 'node:test'
import assert from 'node:assert/strict'
import {uses,branch,compare} from '../scripts/mistvale-evolution-joint-bank-check.mjs'

const tail={kind:'use',item:'tailwind',id:7},end={kind:'end'}
function pair(){
  const trace=[[0,7,tail],[1,7,tail],[1,9,{kind:'economy',op:'craft',item:'tailwind'}],
    [1,9,tail],[1,9,tail],[1,9,tail],[1,9,tail],[1,9,end]]
  const bank={trace,events:[{offset:6,refills:4,action:tail}]}
  const limit=structuredClone(bank)
  limit.trace.splice(6,1)
  limit.events=[]
  return {bank,limit}
}
test('only a fourth use by the same side on the same turn is ablated',()=>{
  const {bank,limit}=pair()
  assert.deepEqual(uses(bank.trace,1).map(t=>t.offset),[1,3,4,5,6])
  const change=branch(bank,limit,1)
  assert.equal(change.round,9)
  assert.equal(change.offset,6)
  assert.deepEqual(change.instead,end)
  assert.equal(branch(limit,structuredClone(limit),1),null)
})
test('a fallback that spends the fourth tailwind later is not a valid ablation',()=>{
  const {bank,limit}=pair()
  limit.trace.splice(6,0,[1,9,{kind:'move',id:7}],[1,9,tail])
  assert.throws(()=>branch(bank,limit,1),assert.AssertionError)
})
test('divergence before the fourth use or without a trigger fails verification',()=>{
  const {bank,limit}=pair(),altered=structuredClone(limit)
  altered.trace[2][2].item='elixir'
  assert.throws(()=>branch(bank,altered,1),assert.AssertionError)
  assert.throws(()=>branch(limit,altered,1),assert.AssertionError)
})
test('only the eight new paired streams count, including regressions',()=>{
  const game=win=>({win,timeout:false,hits:[]})
  const rows=Array.from({length:9},(_,stream)=>({stream,combat:100+stream,
    change:{round:9,prefix:'prefix'},bank:game(stream<=2),base:game(stream===2||stream===3),
    early:game(false),limit3:game(stream===1)}))
  const s=compare(rows)
  assert.equal(s.pairs,8)
  assert.equal(s.bank.wins,2)
  assert.equal(s.base.gainedByBank,1)
  assert.equal(s.base.lostByBank,1)
  assert.equal(s.limit3.gainedByBank,1)
  assert.equal(s.limit3.both,1)
  assert.equal(s.limit3.neither,6)
  assert.throws(()=>compare(rows.slice(1)),assert.AssertionError)
  rows[1].combat=rows[2].combat
  assert.throws(()=>compare(rows),assert.AssertionError)
})
