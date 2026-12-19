import test from 'node:test'
import assert from 'node:assert/strict'
import {substitute} from '../scripts/mistvale-evolution-ironwall.mjs'

const M={
  v4Visible:v=>v.public,
  recruitTypes:s=>s.types,
  twilightUnit:(s,u)=>({...u,cost:s.cost}),
  stats:u=>u
}
const view=(gold=17,types=['boltguard','ironwall'])=>({gold:[999],public:{gold:[gold],types,cost:17}})
const action={kind:'recruit',type:'boltguard',x:5,y:4,z:1}

test('A fixed draft rule uses the public shop price, same command and same coordinates',()=>{
  const a={...action}
  assert.deepEqual(substitute(M,view(),a),{...action,type:'ironwall'})
  assert.deepEqual(a,action)
  assert.equal(substitute(M,view(16),a),a)
  assert.equal(substitute(M,view(100,['boltguard']),a),a)
  const other={...action,type:'miner'}
  assert.equal(substitute(M,view(100),other),other)
})
