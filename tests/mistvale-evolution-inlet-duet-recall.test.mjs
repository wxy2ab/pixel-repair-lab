import assert from 'node:assert/strict'
import test from 'node:test'
import {select,report} from '../scripts/mistvale-evolution-inlet-duet-recall.mjs'

test('recall selects the last four genuine rescues without changing their source order',()=>{
  const rows=[0,1,2,3,4,5,6].map(i=>({i,b:{win:i===4},y:{win:i!==5}}))
  assert.deepEqual(select(rows).map(t=>t.i),[6,3,2,1])
  assert.deepEqual(rows.map(t=>t.i),[0,1,2,3,4,5,6])
  assert.deepEqual(select(rows.slice(4,6)),[])
})

test('fixed weights report regressions, unchanged games and trade-offs separately',()=>{
  const old={win:true,rounds:30,losses:60,hash:'original'}
  const rows=[{}, {rounds:29,hash:'faster'}, {losses:63,hash:'worse'},
    {rounds:27,losses:62,hash:'trade'}, {win:false,rounds:10,losses:11,hash:'failed'}]
    .map((changes,i)=>({i,seat:1,old,now:{...old,...changes}}))
  assert.deepEqual(report(rows),{attempts:5,kept:4,exact:1,improved:1,worse:1,lost:[[4,1]]})
})
