// Run a live policy from turn one. A task contains a public map assignment,
// never a baseline trace, a winner label or the competing player's menus.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {packed,compress,version,archived} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {frozenAction} from './mistvale-evolution-observe-action-fit.mjs'
import {pickAction} from './mistvale-evolution-observe-action.mjs'
import {actionTurn} from './mistvale-evolution-observe-live.mjs'

const tag='observe-action/'
export function setup(index,n=2,worker=false){
  assert.ok(Number.isInteger(index)&&index>=3&&index<16384)
  assert.ok(Number.isInteger(n)&&n>=0&&n<=8)
  const {dir,model,summary}=frozenAction(n)
  const input=boards(index,{worker})
  const dependencies=['observe-action-fit','observe-action','observe-live','observe-budget',
    'observe-space','observe-learn','fork-learn','fork-push','fork-points','fork-hero','fork-formation',
    'adaptive-driver','known-forts','rank-cache','rank-boards'].map(k=>'mistvale-evolution-'+k+'.mjs')
  // Read previously completed panels under the identity of their actual
  // producer. Never create or append games under a historical identity.
  const previous=version([archived('mistvale-evolution-observe-action-games'),...dependencies])
  const sealed=existsSync(join(dir,'direct',previous,'dev-'+index,'summary.json'))
  const revision=sealed?previous:version([import.meta.url,...dependencies])
  const config={revision,index,input:input.hash,training:digest(summary),model:digest(model),tasks:input.tasks}
  const folder=join(dir,'direct',revision,'dev-'+index)
  const file=t=>join(folder,t.i+'-'+t.seat+'.json.gz')
  return {config,folder,file,summary,key:digest(config),input,gate:model.gate,sealed}
}
export function playOne(M,{row,pool},gate){
  const {config,seat,rival}=row
  assert.equal(rival,'v1312')
  const game=open(config)
  try{
    const combat=game.s.rng=game.s.rng>>>0
    const terrain=digest(M.mapOf(game.view()).tiles)
    assert.equal(terrain,row.terrain)
    const view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const ballots=[],trace=[]
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat)return v=>M.v1312Turn(v,{...M.v1312Model,memory})
      const model={memory,weights:pool.champion}
      return v=>actionTurn(M,M.v1313Turn,v,model,(point,live)=>{
        const arm=pickAction(M,gate,point,live)
        ballots.push({point,arm,offset:trace.length})
        return arm
      })
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {combat,terrain,trace,hash:traceHash(trace),result,ballots}
  }finally{game.dispose()}
}
export function validateBallots({ballots,trace},seat){
  assert.equal(new Set(ballots.map(t=>t.point.kind)).size,ballots.length)
  assert.ok(ballots.length<=2)
  for(const [i,t] of ballots.entries()){
    assert.ok(Number.isSafeInteger(t.offset)&&t.offset>=0&&t.offset<trace.length)
    if(i)assert.ok(t.offset>=ballots[i-1].offset)
    if(t.arm){
      assert.equal(t,ballots.at(-1))
      assert.ok(Object.hasOwn(t.point.options,t.arm))
    }
    const next=ballots[i+1]
    if(next&&next.offset===t.offset){
      // Rejecting a push can immediately expose a purchase at this
      // exact command. Only the last choice consumes a trace entry.
      assert.equal(t.point.kind,'advance')
      assert.equal(next.point.kind,'purchase')
      assert.equal(t.point.round,next.point.round)
      assert.deepEqual(t.point.original,next.point.original)
      continue
    }
    const action=t.arm?t.point.options[t.arm][0]:t.point.original
    assert.deepEqual(trace[t.offset],[seat,t.point.round,action])
  }
}
export function loadGame(env,task){
  const {row}=env.input.load(task),{link,data}=packed(env.file(task))
  assert.equal(digest([env.key,task,data]),link)
  assert.equal(row.terrain,data.terrain)
  assert.ok(!env.summary.terrains.includes(row.terrain))
  validateBallots(data,task.seat)
  return {data,record:{...task,terrain:data.terrain,link,...terminal(data,task.seat),
    choice:data.ballots.find(t=>t.arm)?.arm??null}}
}
if(workerData?.startsWith?.(tag)){
  const [,index,n,key,mode]=workerData.split('/')
  const env=setup(Number(index),Number(n),true)
  assert.equal(key,env.key)
  const M=runtime()
  installKnownForts(M)
  if(mode==='play')installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const data=playOne(M,env.input.load(task),env.gate),link=digest([key,task,data])
    if(mode==='verify')assert.equal(loadGame(env,task).record.link,link)
    else{
      assert.ok(!env.sealed)
      assert.ok(!existsSync(env.file(task)))
      compress(env.file(task),{data,link})
    }
    return link
  })
}
export async function panel({index,n=2,threads=4,replay=false,verify=false}){
  const env=setup(index,n)
  const {config,folder,input,file,key}=env
  const release=verify||replay?()=>{}:lock(folder)
  try{
    write(folder,'config',config,verify||replay||env.sealed)
    const jobs=input.tasks.filter(t=>replay||!existsSync(file(t))).sort((a,b)=>b.players-a.players)
    console.log(JSON.stringify({index,n,key,todo:jobs.length}))
    if(jobs.length){
      if(!replay)assert.ok(!verify&&!existsSync(join(folder,'summary.json')))
      await batch(new URL(import.meta.url),tag+[index,n,key,replay?'verify':'play'].join('/'),jobs,null,threads)
    }
    const rows=input.tasks.map(t=>loadGame(env,t).record)
    write(folder,'summary',{key,rows,hash:digest(rows)},verify||replay||env.sealed)
    console.log(JSON.stringify({index,wins:rows.filter(t=>t.win).length,used:rows.filter(t=>t.choice).length}))
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},count:{type:'string'},n:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},replay:{type:'boolean'}}})
  const start=Number(v.index??3),count=Number(v.count??2)
  assert.ok(Number.isSafeInteger(count)&&count>=1&&start+count<=16384)
  for(let index=start;index<start+count;index++)await panel({...v,index,n:Number(v.n??2),threads:Number(v.threads??4)})
}
