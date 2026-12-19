import assert from 'node:assert/strict'
import test from 'node:test'
import {read} from '../scripts/mistvale-v13-auto-jobs.mjs'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {guardedFit} from '../scripts/mistvale-evolution-transfer.mjs'
import {strategyMenu} from '../scripts/mistvale-evolution-support.mjs'

test('The full-menu check blocks an unsupported deployment without changing the tactical policy',()=>{
  const dir=new URL('../training/mistvale/evolution/warmup/',import.meta.url)
  const batches=packed(new URL('examples.json.gz',dir)),prior=read(new URL('model.json',dir))
  const {model,stats}=guardedFit(4,batches)
  assert.equal(stats.strategy.original.missing,286)
  assert.equal(stats.strategy.updated,false)
  assert.equal(model.heads.strategy,undefined)
  assert.deepEqual(model.heads.assist,prior.heads.assist)
  assert.deepEqual(guardedFit(4,batches,prior).model.heads.strategy,prior.heads.strategy)
})

test('The player can learn a supported one-edit policy, but never from an empty menu',()=>{
  const emptyFit=guardedFit(1,[[]])
  assert.equal(emptyFit.stats.strategy.decision,'no-menus')
  const rows=Array.from({length:80},(_,i)=>{
    const context={round:5,left:29,slot:6,troops:4,threats:0,heroes:0,shooters:2,hall:i%2,
      contact:0,risk:0,pressure:0,foes:1,army:1,local:.5,promoted:0,eliminate:1,cash:.4}
    const options=strategyMenu(context),choice=options.findIndex(o=>o.name==='battery')
    const gain=i%2?1:-1
    return {kind:'strategy',seed:i+1,seat:0,at:1,rooted:true,naturalIndex:0,choice,
      b:options[0].x,a:options[choice].x,gain,swing:gain}
  })
  const {model,stats}=guardedFit(2,[rows])
  assert.equal(model.strategyLimit,1)
  assert.ok(model.heads.strategy)
  assert.equal(stats.strategy.decision,'supported')
})
