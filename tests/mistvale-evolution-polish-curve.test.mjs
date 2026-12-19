import assert from 'node:assert/strict'
import test from 'node:test'
import {compare,panel} from '../scripts/mistvale-evolution-polish-curve.mjs'

test('Each extra budget has a disjoint, prespecified block of combat streams',()=>{
  const seen=new Set([0,1,2,3,4,11,12,13,14])
  for(const until of [12,18,24,30]){
    const {rounds,streams}=panel(until)
    assert.deepEqual(rounds,[0,until/2,until])
    assert.equal(streams.length,4)
    for(const s of streams){
      assert.ok(!seen.has(s))
      seen.add(s)
    }
  }
  for(const n of [0,6,11,13,12.5,Number.MAX_SAFE_INTEGER])assert.throws(()=>panel(n))
})

const trial=(hash,win,rounds,combat=37)=>({hash,win,rounds,combat})
test('Faster victories count only on games won at both budgets',()=>{
  const a=trial('a',true,15),b=trial('b',true,10),c=trial('c',false,9)
  const rows=[[c,a],[b,c],[a,b],[b,trial('d',true,13)],[a,a]].map(games=>({games}))
  assert.deepEqual(compare(rows,0,1),{gained:1,lost:1,changed:4,faster:1,slower:1,roundsSaved:2})
})
test('A comparison rejects mismatched combat seeds and contradictory identical traces',()=>{
  const a=trial('a',true,15)
  for(const b of [{...a,combat:38},{...a,win:false},{...a,rounds:14}]){
    assert.throws(()=>compare([{games:[a,b]}],0,1))
  }
})
