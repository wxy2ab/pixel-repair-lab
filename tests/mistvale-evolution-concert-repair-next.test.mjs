import test from 'node:test'
import assert from 'node:assert/strict'
import {encode} from '../scripts/mistvale-evolution-concert-repair-fit.mjs'
import {fillQueue} from '../scripts/mistvale-evolution-concert-repair-next.mjs'
import {signature} from '../scripts/mistvale-evolution-river-distinct.mjs'
const prior={through:36,source:'f'.repeat(64),champion:{schema:1,stage:0,heads:{}},history:[]}
const candidate=encode('guard>levy',37)
const scores={alternatives:['guard>levy','levy>guard','guard>march'].map(pair=>({pair,eligible:true}))}
const note={through:36,incumbent:signature(prior.champion),source:prior.source,trainingOnly:true,
  promotion:false,measured:[signature(candidate),signature(encode('levy>guard',35))]}
const run=receipt=>fillQueue({prior,candidate,scores,fitHistory:[],receipts:[receipt]})
test('A failed independent trial cannot be reintroduced as a fresh proposal in the same setting',()=>{
  const answer=run(note)
  assert.equal(answer.action,'screen-replacement')
  assert.deepEqual(answer.model,encode('guard>march',37))
})
test('Future data and promotion results are rejected, mismatched context has no effect',()=>{
  assert.throws(()=>run({...note,through:37}))
  assert.throws(()=>run({...note,promotion:true}))
  assert.deepEqual(run({...note,source:'b'.repeat(64)}).model,candidate)
  assert.deepEqual(run({...note,incumbent:'b'.repeat(64)}).model,candidate)
})
