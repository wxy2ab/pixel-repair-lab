import test from 'node:test'
import assert from 'node:assert/strict'
import {actual,unique} from '../scripts/mistvale-evolution-inlet-lessons.mjs'
import {absent,queue} from '../scripts/mistvale-evolution-inlet-gap-bank.mjs'
import {training as past} from '../scripts/mistvale-evolution-inlet-training.mjs'
import {training as extension} from '../scripts/mistvale-evolution-inlet-continuation-bank.mjs'

test('accepted edits that later become inactive have no command credit',()=>{
  const steps=[{round:11,method:'finish'},{round:12,method:'cover'}]
  const action={kind:'attack',id:20,target:6,attack:0}
  const report=[{round:11,action,offset:0,stage:'command/polish',why:'finish'}]
  const trace=[[1,11,action]]
  assert.deepEqual(actual(steps,report,trace,1).map(t=>t.commands),[[0],[]])
  assert.throws(()=>actual(steps,report,trace,0))
})
test('the same command stream from two names counts once on the same seat',()=>{
  const seen=new Set(),y={hash:'same game'}
  assert.equal(unique(seen,1,0,y),1)
  assert.equal(unique(seen,1,0,y),0)
  assert.equal(unique(seen,1,1,y),1)
  assert.equal(unique(seen,2,0,y),1)
})
test('each missing cell gains two distinct layouts with their full starting rotation',()=>{
  const old=[...past().maps,...extension().maps],holes=absent(old),{maps}=queue()
  assert.equal(holes.length,40)
  assert.deepEqual(absent([...old,...maps]),[])
  for(const {id} of holes){
    const matches=maps.filter(t=>t.cell===id)
    assert.equal(matches.length,2)
    assert.notEqual(matches[0].shape,matches[1].shape)
    assert.notEqual(matches[0].terrain,matches[1].terrain)
    assert.notEqual(matches[0].config.seed,matches[1].config.seed)
  }
  assert.equal(maps.reduce((s,t)=>s+t.seats.length,0),230)
})
