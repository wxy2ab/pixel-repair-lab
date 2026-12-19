import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ceiling,review} from '../scripts/mistvale-evolution-inlet-lance-harbor-review.mjs'

test('incomplete DEV panels disclose no outcomes',()=>{
  let reads=0
  for(const patch of [{stop:true},{complete:false},{done:359},{games:1439}])
    assert.throws(()=>review(()=>({stop:false,complete:true,done:360,games:1440,...patch}),
      ()=>{reads++}),/Incomplete independent panel/)
  assert.equal(reads,0)
})
test('a changed incumbent win cannot contribute a second win to the upper bound',()=>{
  const seat=(win,offered,switched)=>({results:{shoal:{win}},offered,switched})
  const sample=[seat(true,1,1),seat(false,1,1),seat(false,1,0),seat(false,0,0)]
  assert.deepEqual(ceiling(sample),{n:4,wins:1,offered:{seats:3,losses:2,maxWins:3},
    switched:{seats:2,losses:1,maxWins:2}})
})
