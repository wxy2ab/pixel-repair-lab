import assert from 'node:assert/strict'
import test from 'node:test'
import {counts} from '../scripts/mistvale-evolution-relay-inventory.mjs'

test('A candidate awaiting confirmation is not yet solved, and an old proof survives a new candidate',()=>{
  const rows=Array.from({length:1024},(_,i)=>({stage:1+Math.floor(i/128),i:i%128,win:false}))
  Object.assign(rows[0],{win:true,confirmed:{},candidate:{}})
  Object.assign(rows[1],{candidate:{}})
  Object.assign(rows[2],{candidate:{hash:'new'},confirmed:{hash:'previous'}})
  const [first,second]=counts(rows)
  assert.deepEqual(first,{stage:1,before:1,added:1,won:2,pending:1,remaining:126,unseenWin:125})
  assert.equal(second.remaining,128)
  assert.throws(()=>counts(rows.slice(1)))
})
