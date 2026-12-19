import test from 'node:test'
import assert from 'node:assert/strict'
import {cohort,openings} from '../scripts/mistvale-evolution-inlet-ground-intercept-transfer.mjs'

test('transfer includes only difficult new two-player limited war maps from the frozen population',()=>{
  const eligible={i:77,group:'leaders/limited/2',problem:'early',map:{config:{size:3,mode:'war'}},hashes:[1,2,3,4,5]}
  const other=[{i:432537},{group:'leaders/open/2'},{group:'leaders/limited/3'},{problem:'loss'},
    {map:{config:{size:4,mode:'war'}}},{map:{config:{size:3,mode:'city'}}},{hashes:[1,2,3,4,4]}]
  const input=[eligible,...other.map(change=>({...eligible,...change}))]
  assert.deepEqual(cohort(input),[eligible])
})
test('the two fixed openings do not request a particular attack round',()=>{
  assert.deepEqual(openings,[{until:2,radius:0},{until:3,radius:3,hire:'defend'}])
})
