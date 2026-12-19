import test from 'node:test'
import assert from 'node:assert/strict'
import {append} from '../scripts/mistvale-evolution-pivot-catalog.mjs'
const score=(hash,rounds,losses)=>({win:true,timeout:false,hash,rounds,losses})
const original={arm:'original',score:score('a',10,5)}
const prior=[{i:1,seat:0,attempts:2,wins:[original]}]
function hit(arm,s){
  return {i:1,seat:0,arm,score:s,win:{arm,score:s}}
}
test('retain every distinct victory when the fastest and safest change independently',()=>{
  const [t]=append(prior,[hit('fast',score('b',7,4)),hit('safe',score('c',9,2)),hit('same',original.score)])
  assert.equal(t.wins.length,3)
  assert.equal(t.attempts,5)
  assert.deepEqual(t.front,['fast','safe'])
  assert.equal(t.fastest,'fast')
  assert.equal(t.safest,'safe')
  assert.equal(prior[0].wins.length,1)
})
test('a losing retry consumes one attempt and preserves the old victory',()=>{
  const [t]=append(prior,[{i:1,seat:0,arm:'weak',score:{win:false},win:null}])
  assert.equal(t.attempts,3)
  assert.deepEqual(t.wins,[original])
})
test('reject skipped seats, duplicate branches and a win without its proof',()=>{
  const x=hit('fast',score('b',8,2))
  for(const trials of [[x,x],[{...x,i:2}],[{...x,win:null}],[{...x,win:original}]])
    assert.throws(()=>append(prior,trials))
})
