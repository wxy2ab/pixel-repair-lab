import test from 'node:test'
import assert from 'node:assert/strict'
import {read} from '../scripts/arena-mistvale-v136.mjs'
import {optimize} from '../scripts/search-mistvale-v136.mjs'
import {replay,playOrders} from '../scripts/replay-mistvale-v136.mjs'

test('Pass three resumes an improved two-edit win without losing any commands in the previous archives',()=>{
  const archive=read('search/camp-2')
  const i=archive.findIndex(t=>t.config.seed===1702069334&&t.seat===1)
  const prior=archive[i],copy=structuredClone(prior)
  assert.equal(prior.plan.length,2)
  assert.equal(prior.best.winner,prior.seat)
  const result=optimize(read('camp/base')[i],prior,3,2,i,'v131')
  assert.deepEqual(prior,copy)
  assert.deepEqual(result.attempts.slice(0,prior.attempts.length),prior.attempts)
  const added=result.attempts.slice(prior.attempts.length)
  assert.equal(added.length,2)
  for(const a of added){
    assert.equal(a.pass,3)
    assert.equal(a.parent,prior.hash)
    assert.equal(a.parentScore,prior.score)
  }
  assert.equal(result.best.winner,result.seat)
  assert.ok(result.score>=prior.score)
  const game=replay(result,'v131')
  assert.deepEqual(playOrders(game),game.result)
})
