// Verify offline first-offer predictions by running the live controller
// from the opening. No use of a saved action, model seed or branch label
// inside the game. Do not update the policy during the rotation.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup,block} from './mistvale-evolution-horizon-games.mjs'
import {dir} from './mistvale-evolution-horizon-offer-fit.mjs'
import {offerTurn,timeline,decide} from './mistvale-evolution-horizon-offer.mjs'

const tag='horizon-offer-replay'
function run(M,proof,spec){
  const {pool,row}=proof,{config,rival,terrain,seat}=row
  assert.equal(rival,'v1312')
  const game=open(config)
  try{
    const view=game.view
    game.s.rng=game.s.rng>>>0
    assert.equal(digest(M.mapOf(view()).tiles),terrain)
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],events=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      return v=>offerTurn(M,M.v1313Turn,v,model,spec,e=>events.push({offset:trace.length,...e}))
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {hash:traceHash(trace),result,trace,events}
  }finally{game.dispose()}
}
if(workerData===tag){
  const M=runtime(),env=setup(true)
  installKnownForts(M)
  await batch(new URL(import.meta.url),tag,null,({j,task})=>{
    const {spec,terrains}=read(join(dir,'before-'+j+'.json'))
    const {proof}=env.get(task)
    assert.ok(!terrains.includes(proof.row.terrain))
    const actual=run(M,proof,spec)
    const row=block(j,env).rows.find(r=>r.i===task.i&&r.seat===task.seat)
    const events=timeline(row),d=decide(spec,events)
    const seen=actual.events.filter(t=>t.kind==='consider').map(t=>[t.offset,t.offers])
    assert.deepEqual(seen,events.slice(0,d.passed+Number(d.arm!=='keep')))
    const expected=d.arm==='keep'?row.original:row.results[d.arm]
    assert.equal(actual.hash,expected.hash)
    assert.deepEqual(actual.events.filter(t=>t.kind==='edit'),expected.changes??[])
    for(const [k,v] of Object.entries(terminal(actual,task.seat)))assert.deepEqual(v,expected[k])
    return {...task,...d,commands:actual.trace.length,hash:actual.hash}
  })
}
export async function replay({j=11,threads=1}={}){
  assert.ok(Number.isInteger(j)&&j>=0&&j<24)
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const env=setup(true),jobs=env.plan.tasks.slice(9*j,9*j+9).map(task=>({task,j}))
  const recorded=read(join(dir,'through-'+j+'.json'))
  assert.equal(recorded.checkpoint,digest(read(join(dir,'before-'+j+'.json'))))
  const results=await batch(new URL(import.meta.url),tag,jobs,null,threads)
  for(const r of results){
    const saved=recorded.rows.find(t=>t.id==='train-'+r.i&&t.seat===r.seat)
    for(const k of ['arm','offset','passed','hash'])assert.equal(r[k],saved[k])
  }
  return {j,seats:results.length,accepted:results.filter(t=>t.arm!=='keep').length,
    declined:results.reduce((s,r)=>s+r.passed,0),commands:results.reduce((s,r)=>s+r.commands,0)}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{j:{type:'string'},threads:{type:'string'}}})
  for(const k of Object.keys(v))v[k]=Number(v[k])
  console.log(JSON.stringify(await replay(v)))
}
