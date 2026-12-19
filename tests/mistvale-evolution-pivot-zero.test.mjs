import test from 'node:test'
import assert from 'node:assert/strict'
import {blanks,aim} from '../scripts/mistvale-evolution-pivot-zero.mjs'

const row=(terrain,seat,won=false)=>({terrain,players:2,seat,wins:won?[{}]:[]})
test('retry the full board only when every seat has failed',()=>{
  const a=[row('north',0),row('north',1)]
  assert.deepEqual(blanks([...a,row('south',1,true),row('south',0)]),a)
  assert.deepEqual(blanks([row('west',0,true),row('west',1,true)]),[])
})
test('reject incomplete or duplicate training seats before any new attempt',()=>{
  assert.throws(()=>blanks([row('a',1)]))
  assert.throws(()=>blanks([row('a',0),row('a',0)]))
})
test('attack the lower pressure side without disturbing the other plan or the observations',()=>{
  const teams=Object.freeze([{press:.7,side:2},{press:.28,side:3},{press:.13,side:1}])
  assert.deepEqual(aim(teams,'weak').map(t=>t.side),[1,3,2])
  assert.deepEqual(aim(teams,'counter').map(t=>t.side),[2,3,1])
  assert.deepEqual(aim([],'weak'),[])
})
