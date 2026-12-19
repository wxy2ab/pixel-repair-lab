import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {common,attacks} from '../scripts/mistvale-evolution-vigil-review.mjs'
import {trials as first} from '../scripts/mistvale-evolution-vigil-games.mjs'
import {trials as held} from '../scripts/mistvale-evolution-vigil-hold-games.mjs'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'

test('no hidden intervention is permitted before the first escort',()=>{
  const a={events:[],hash:'a'}
  assert.throws(()=>common(a,{...a,hash:'b'}))
  a.events=[{stage:'escort',offset:1,round:4}]
  a.trace=[[0,4,{kind:'order'}],[0,4,{kind:'move'}],[0,4,{kind:'end'}]]
  const b=structuredClone(a)
  b.hash='b'
  b.trace[2][2]={kind:'attack'}
  assert.deepEqual(common(a,b),{first:4,identical:false})
  b.trace[1][2].id=3
  assert.throws(()=>common(a,b))
})
test('the difficult four-seat replay distinguishes adjacency and effective directional cover',
  {skip:!existsSync(join(held.dir,'vigil-hold','hard','summary.json'))&&'Optional training archive unavailable'},()=>{
    const a=first.readTrial('hard','vigil'),b=held.readTrial('hard','vigil-hold')
    assert.deepEqual(a.plan.tasks,b.plan.tasks)
    const job=a.jobs.find(t=>t.id==='4-24')
    const x=first.unpack(job),y=held.unpack(b.jobs[job.j])
    assert.equal(common(x.data,y.data).first,4)
    assert.equal(x.row.x.near,0)
    assert.equal(x.row.x.leg,3)
    assert.equal(x.row.results.trial.win,true)
    assert.equal(y.row.results.trial.win,false)
    const M=runtime(),restore=installKnownForts(M)
    try{
      const base=attacks(M,job,job.base),mobile=attacks(M,job,x.data),fixed=attacks(M,job,y.data)
      assert.equal(base[1].targetAfter,0)
      assert.ok(fixed[1].nearby.length>0)
      assert.deepEqual(fixed[1].potentialScreen,[])
      assert.equal(fixed[1].targetAfter,0)
      assert.equal(mobile[0].attackerAfter,0)
      assert.equal(mobile[1].targetAfter,32)
      assert.deepEqual(mobile[1].potentialScreen,[23])
      assert.ok(mobile[1].profile.tactics.some(k=>k.percent===-25))
    }finally{restore()}
  })
