// Read-only verification. Recreate actual winning training trajectories
// without restoring any game states, using the same deployed opponents.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {root,packed} from './mistvale-evolution-jobs.mjs'
import {digest,read,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {confirm,winningEdits} from './mistvale-evolution-confirm.mjs'
import {withOrders} from './mistvale-evolution-openings.mjs'
import {validation} from './mistvale-evolution-validation.mjs'
import {batch} from './mistvale-parallel.mjs'

const base=join(root,'training/mistvale/evolution'),tag='validation-replay/'
const file=(dir,i)=>join(dir,'games',i+'.json.gz')
if(workerData?.startsWith?.(tag)){
  const {dir,key}=JSON.parse(workerData.slice(tag.length)),config=read(join(dir,'config.json'))
  assert.equal(digest(config),key)
  runtime()
  await batch(new URL(import.meta.url),workerData,null,({i,mode,hash,origin})=>{
    const {row}=packed(join(stagePath(join(base,'river'),config.stage),'search',i+'.json.gz'))
    assert.equal(digest(row),origin)
    const {result}=packed(file(dir,i))
    assert.equal(digest(result),hash)
    const {pair,proofs,extra}=result
    let replay
    if(mode==='extra'){
      replay=withOrders(()=>confirm(row,config.pool,extra.win.edits,extra.records.at(-1).outcome))
      assert.equal(digest(replay.points),digest(extra.win.points))
      assert.equal(replay.trace.length,extra.win.actions)
    }else{
      replay=confirm(row,config.pool,winningEdits(row,pair,mode),pair[mode].outcome)
      assert.deepEqual(proofs[mode],{hash:replay.outcome.hash,actions:replay.trace.length,edits:replay.points.length})
    }
    return {i,mode,actions:replay.trace.length,rounds:replay.outcome.rounds,
      edits:replay.points.map(t=>[t.round,t.kind,t.a.name])}
  })
}
export async function replayValidation({stage=5,budget=4,threads=4,i:only}={}){
  const book=await validation({stage,budget,threads,verify:true})
  const dir=join(base,'validation','river-'+stage+'-'+budget),config=read(join(dir,'config.json'))
  assert.equal(digest(config),book.key)
  const tasks=[],hashes=[]
  for(const {i,origin} of config.jobs){
    const {result}=packed(file(dir,i)),hash=digest(result)
    hashes.push(hash)
    if(only!==undefined&&i!==only)continue
    for(const mode of ['beam','greedy'])if(result.pair[mode].outcome.win)tasks.push({i,mode,hash,origin})
    if(result.extra?.win)tasks.push({i,mode:'extra',hash,origin})
  }
  assert.equal(digest(hashes),book.games)
  if(only!==undefined)assert.ok(tasks.length,'No additional win on that training map')
  const logs=await batch(new URL(import.meta.url),tag+JSON.stringify({dir,key:book.key}),tasks,null,threads)
  const actions=logs.reduce((n,t)=>n+t.actions,0)
  if(only===undefined){
    assert.equal(book.replays,logs.length)
    assert.equal(book.replayed,actions)
  }
  return {stage,actions,games:logs.length,maps:new Set(logs.map(t=>t.i)).size,logs}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:Object.fromEntries(['stage','budget','threads','i'].map(k=>[k,{type:'string'}]))})
  for(const k in v)v[k]=Number(v[k])
  const {logs,...report}=await replayValidation(v)
  for(const t of logs)console.log(JSON.stringify(t))
  console.log(report)
}
