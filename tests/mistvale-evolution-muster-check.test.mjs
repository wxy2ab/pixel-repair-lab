import assert from 'node:assert/strict'
import test from 'node:test'
import {choose,combat,describe} from '../scripts/mistvale-evolution-muster-check.mjs'
import {offsetCombat} from '../scripts/mistvale-evolution-duty-flank-check.mjs'

test('probe choices are fixed by training order and prior coverage',()=>{
  const records=[{players:2,won:true,reach:true},{players:3,won:false},
    {players:2,won:true},{players:2,won:true},{players:3,won:true,bank:true},
    {players:3,won:true},{players:4,won:true},{players:3,won:true,bank:true}]
  assert.deepEqual(choose(records),[records[2],records[5],records[6],records[4]])
})
test('fresh perturbations are distinct from the original and first eight streams',()=>{
  const seed=0xfffffffe
  const prior=Array.from({length:9},(_,i)=>offsetCombat(seed,i))
  const next=[9,10,11].map(i=>combat(seed,i))
  assert.equal(new Set([...prior,...next]).size,12)
})
test('matched counts include timing out and losing an existing win',()=>{
  const row=(stream,a,b)=>({stream,combat:stream+1,original:{win:false},previous:{win:a},
    result:{win:b,timeout:stream===10}})
  const rows=[row(9,true,false),row(10,false,false),row(11,false,true)]
  assert.deepEqual(describe(rows),{games:3,base:0,reach:1,wins:1,timeouts:1,gained:1,lost:1})
  assert.throws(()=>describe([row(0,false,true)]),assert.AssertionError)
  assert.throws(()=>describe([...rows,rows[1]]),assert.AssertionError)
})
