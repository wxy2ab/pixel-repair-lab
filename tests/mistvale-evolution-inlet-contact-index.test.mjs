import test from 'node:test'
import assert from 'node:assert/strict'
import {indexSeat} from '../scripts/mistvale-evolution-inlet-frontier.mjs'
import {applyRows,combine} from '../scripts/mistvale-evolution-inlet-contact-index.mjs'
const item=(hash,rounds,losses,stream='grid')=>({stream,label:hash,link:'test',y:{hash,win:true,winner:0,rounds,losses}})
const first={i:123,seat:0,...indexSeat([item('old',18,7)])}
const other={i:124,seat:0,...indexSeat([item('second',21,5)])}
test('an unchanged replay keeps its lineage and receives no extra weight',()=>{
  const patch=combine(first,[item('old',18,7,'team-flow'),item('better',16,7,'burst-matches')])
  assert.deepEqual(patch.frontier,['better'])
  assert.deepEqual(patch.attempts.map(t=>t.weight),[1,0,1])
  assert.equal(patch.improved,true)
  const rows=applyRows([first,other],[patch])
  assert.deepEqual(rows,[patch,other])
  assert.deepEqual(first.frontier,['old'])
})
test('supplements cannot overwrite prior evidence or switch seats',()=>{
  assert.throws(()=>combine({...first,seat:1},[item('wrong',15,6)]))
  assert.throws(()=>combine(first,[item('old',13,4)]))
  assert.throws(()=>applyRows([first],[other]))
  assert.throws(()=>applyRows([first],[first,first]))
  assert.throws(()=>applyRows([first],[{...first,attempts:[]}]))
})
