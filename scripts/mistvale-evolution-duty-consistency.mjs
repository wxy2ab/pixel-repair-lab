// Sensitivity of the actual retained strategy per map. Replay a fresh AI
// on each shifted combat stream, never replay its stream-zero commands.
import assert from 'node:assert/strict'
import {compileFunction} from 'node:vm'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {workerData,isMainThread} from 'node:worker_threads'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {compress,packed,version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {stay} from './mistvale-evolution-duty-stay.mjs'
import {limited} from './mistvale-evolution-duty-prefix.mjs'
import {contrast} from './mistvale-evolution-duty-streams.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['rendezvous-play','duty-streams',
  'duty-stay','duty-prefix','duty-first'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='duty-shift/'+revision
// Keep the archived runner byte-identical. Supply an opener that varies
// only the combat generator after the map has been constructed.
const runner=compileFunction('return ('+match.toString()+')',
  ['open','play','digest','assert','adaptiveDriver','traceHash'])
export function shifted(M,proof,model,mode,stream){
  function setup(config){
    const g=open(config)
    g.s.rng=(g.s.rng+Math.imul(0x9e3779b9,stream))>>>0
    return g
  }
  const run=runner(setup,play,digest,assert,adaptiveDriver,traceHash)
  return run(M,proof,ctx=>{
    if(mode==='control')return v=>ctx.fallback(v)
    if(mode==='first')return firstDuty(M,ctx,model)
    if(mode==='stay')return stay(M,ctx,model)
    assert.match(mode,/^prefix-[1-9][0-9]*$/)
    return limited(M,ctx,model,Number(mode.slice(7)))
  })
}
if(workerData===tag){
  const M=runtime(),{model}=teamModel()
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag,null,({proof,mode,stream,file,key})=>{
    const pair=['control',mode].map(m=>shifted(M,proof,model,m,stream))
    const link=digest([key,pair])
    assert.ok(!existsSync(file))
    compress(file,{pair,link})
    return link
  })
}
export async function assess(receipt,verify=false){
  assert.match(receipt,/^[0-9a-f]{64}$/)
  const parent=join(home,'recovery',receipt)
  const {key,...body}=read(join(parent,'summary.json'))
  assert.equal(digest(body),receipt)
  assert.equal(key,receipt)
  const db=trials.readTrial('hard','first')
  assert.equal(db.plan.source,body.previous)
  const plan={receipt,revision,streams:Array.from({length:9},(_,k)=>k)}
  const hash=digest(plan),folder=join(parent,'consistency',hash)
  const jobs=body.best.flatMap(({id,mode,result})=>{
    const job=db.jobs.find(t=>t.id===id)
    return plan.streams.map(stream=>({id,mode,proof:job.proof,stream,original:job.base.hash,
      combat:job.base.combat,winner:result.hash,key:digest([hash,id,stream]),
      file:join(folder,'games',id+'-'+stream+'.json.gz')}))
  })
  const locked=verify||existsSync(join(folder,'summary.json')),release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>!existsSync(t.file))
    if(locked)assert.equal(todo.length,0)
    if(todo.length)await batch(url,tag,todo,null,5)
    const rows=jobs.map(({id,mode,proof,stream,original,combat,winner,key,file})=>{
      const {link,pair}=packed(file),[base,trial]=pair
      assert.equal(digest([key,pair]),link)
      const control=check({base,proof},base),first=check({base,proof},trial)
      assert.equal(base.combat,(combat+Math.imul(stream,0x9e3779b9))>>>0)
      if(!stream){
        assert.equal(control.hash,original)
        assert.equal(first.hash,winner)
        assert.ok(first.win&&!control.win)
      }
      return {id,mode,stream,link,base:control,first}
    })
    const summary={plan:hash,hash:digest(rows),overall:contrast(rows),
      byGame:Object.fromEntries(body.best.map(({id})=>[id,contrast(rows.filter(t=>t.id===id))]))}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log({folder,summary:JSON.stringify(summary)})
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main)await assess(process.argv[2],process.argv.includes('--verify'))
