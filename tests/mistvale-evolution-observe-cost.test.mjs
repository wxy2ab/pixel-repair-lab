import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {dir} from '../scripts/mistvale-evolution-observe-feedback.mjs'
import {cost,tally} from '../scripts/mistvale-evolution-observe-cost.mjs'

test('Count actual full commands, interrupted groups and repeat routes separately within each seat',()=>{
  const a={actions:100,offset:12,hash:'a',win:false,complete:true}
  const b={...a,complete:false}
  const c={actions:85,offset:54,hash:'c',win:true,complete:true}
  const paths=[[a,b,c,a],[],[c,b]]
  assert.deepEqual(tally(paths,3),{branches:4,wins:2,commands:370,prefix:132,suffix:238,
    interrupted:1,uniqueRoutes:3,duplicateBranches:1,duplicateCommands:100})
  const short=tally(paths,2)
  assert.equal(short.wins,1)
  assert.equal(short.branches,3)
  assert.equal(short.commands,285)
  const archive=tally(paths)
  assert.equal(archive.branches,6)
  assert.equal(archive.interrupted,2)
  assert.equal(archive.duplicateBranches,2)
  assert.equal(archive.uniqueRoutes,4)
  assert.equal(archive.commands,archive.prefix+archive.suffix)
})

test('Reject count values outside the complete training schedule',()=>{
  for(const k of [0,9,1.5,-1,'4',NaN])assert.throws(()=>cost(k),/1 to 8/)
})

test('Frozen training rotations reproduce the three orderings and exact control/branch costs',t=>{
  if(!existsSync(join(dir,'through-3.json')))return t.skip('No complete first four training blocks')
  const x=cost(4)
  assert.equal(x.maps,36)
  assert.equal(x.failed,74)
  assert.equal(x.baselineCommands,212887)
  assert.equal(x.archive.uniqueRoutes,367)
  assert.equal(x.archive.branches,370)
  assert.equal(x.interrupted.length,3)
  assert.equal(x.duplicates.length,3)
  assert.deepEqual(x.budget.map(b=>[b.old.wins,b.observed.wins,b.feedback.wins]),
    [[5,8,8],[12,14,16],[17,18,19],[23,23,23]])
  assert.equal(x.budget[1].feedback.commands,290875)
  assert.equal(x.budget[3].feedback.duplicateCommands,5294)
  for(const {k,old,observed,feedback} of x.budget)for(const v of [old,observed,feedback]){
    assert.equal(v.commands,v.prefix+v.suffix)
    assert.equal(v.branches,v.uniqueRoutes+v.duplicateBranches)
    assert.ok(v.branches<=k*x.eligible)
  }
})
