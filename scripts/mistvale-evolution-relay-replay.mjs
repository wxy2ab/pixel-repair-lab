// Read-only, independent confirmation of selected relay wins. This worker
// has its own tag so importing simulate cannot start the sampling worker.
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {simulate,describe} from './mistvale-evolution-relay-games.mjs'

const tag='relay-replay/'
function setup(){
  const {shared,source}=core()
  const files=['games','policy','tactics','replay'].map(k=>'mistvale-evolution-relay-'+k+'.mjs')
  return {id:tag+digest([source,shared,version(files)]),shared}
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const {id,shared}=setup()
  installKnownForts(runtime())
  await batch(new URL(import.meta.url),id,null,({i,proof,job,expected})=>{
    assert.equal(job.stream,0)
    assert.equal(job.input,digest(proof))
    assert.equal(job.task.i,proof.row.i)
    const data=simulate(shared,proof,job)
    const link=digest([job,data])
    assert.equal(link,expected.link,'Changed relay game '+job.task.stage+'-'+job.task.i)
    const {win,hash,rounds,losses,actions}=describe(job,proof,data,link)
    assert.equal(win,true)
    assert.deepEqual({link,hash,rounds,losses,actions},expected)
    return {i,stage:job.task.stage,map:job.task.i,hash,link,rounds,losses,actions}
  })
}

export async function replay(db,selection,threads=5){
  assert.ok(isMainThread&&Array.isArray(selection))
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=16)
  const {id,shared}=setup()
  assert.deepEqual(db.shared,shared)
  // Check all archive references before scheduling even the first game.
  const jobs=selection.map(({i,program,link})=>{
    assert.ok(Number.isSafeInteger(i)&&i>=0&&i<db.tasks.length)
    const job=db.job(i,program),proof=db.proofs[i]
    const saved=db.load(job)
    assert.equal(saved.link,link,'Wrong selected relay game')
    assert.equal(saved.win,true,'Expected a selected winning program')
    const {hash,rounds,losses,actions}=saved
    return {i,job,proof,expected:{hash,link,rounds,losses,actions}}
  })
  return batch(new URL(import.meta.url),id,jobs,null,threads)
}
