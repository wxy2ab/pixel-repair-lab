import assert from 'node:assert/strict'
import test from 'node:test'
import {packed} from '../scripts/mistvale-evolution-jobs.mjs'
import {assessSupport} from '../scripts/mistvale-evolution-support.mjs'
import {label,measure,setup,targeted,verifyTrial} from '../scripts/mistvale-evolution-targeted.mjs'

test('Select the previous opponent from the correct training stage and reject non-training jobs',async()=>{
  const first=setup(1),last=setup()
  assert.equal(first.previous.stage,0)
  assert.equal(last.stage,5)
  assert.equal(last.previous.stage,4)
  assert.equal(last.weights.strategyLimit,1)
  assert.deepEqual(Object.keys(last.weights.heads),['strategy'])
  for(const stage of [0,6,1.5])assert.throws(()=>setup(stage),/stage/)
  for(const seed of [0,-1,0x80000000,0xc0000001])
    assert.throws(()=>measure({config:{seed}},last),/training seed/)
  await assert.rejects(targeted({threads:0}),/threads/)
  await assert.rejects(targeted({jobs:1,verify:true}),/job count/)
})

test('No intervention is distinct from a measured edit with zero terminal gain',()=>{
  assert.equal(label({nodes:[]}),null)
  assert.equal(label({nodes:[{choice:0,missing:[1,2]}]}),null)
})

test('A single recorded training match reproduces the original all-seat hash and saves a legal first change',()=>{
  const archive=packed(new URL(
    '../training/mistvale/q-v13-auto/main/stage-000005/search/00008.json.gz',import.meta.url)).row
  assert.equal(archive.rival,'previous')
  const settings=setup(5)
  const row=measure(archive,settings)
  assert.equal(row.base.outcome.hash,archive.root.hash)
  const node=row.nodes.at(-1)
  assert.ok(node.choice>0)
  assert.equal(row.nodes.filter(t=>t.choice!==0).length,1)
  assert.equal(node.options.length,node.missing.length+2)
  assert.deepEqual(row.base.trace.slice(0,node.offset),row.candidate.trace.slice(0,node.offset))
  assert.notEqual(row.candidate.outcome.hash,row.base.outcome.hash)
  assert.equal(row.candidate.outcome.hash,'8e2e7973639a171ab84da83d8e5fac09cd3a5baba7121e9d5ab14dc0350ef62b')
  const sample=label(row)
  assert.equal(sample.gain,0)
  assert.deepEqual(sample.a,node.options[node.choice].x)
  const info=assessSupport([sample],settings.weights)
  assert.equal(info.observed,1)
  assert.equal(info.missing,0)
  verifyTrial(JSON.parse(JSON.stringify(row)),archive,settings.weights)
  node.prefix='tampered'
  assert.throws(()=>verifyTrial(row,archive,settings.weights))
})
