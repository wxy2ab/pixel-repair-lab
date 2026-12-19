// Matched sensitivity check on discovered training wins. Only the combat
// RNG is shifted. The map, skill rolls keyed to the game seed, seats,
// opponents, policy weights and public view remain the same.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-rendezvous-play.mjs'])
const tag='duty-streams/'+revision
export function simulate(M,{row,pool},model,stream,useDuties){
  const {config,seat,rival}=row,g=open(config)
  try{
    const combat=g.s.rng=(g.s.rng+Math.imul(stream,0x9e3779b9))>>>0
    const terrain=digest(M.mapOf(g.view()).tiles)
    assert.equal(terrain,row.terrain)
    const trace=[],events=[],view=g.view
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const players=config.races.map((_,k)=>{
      const memory={}
      if(k!==seat){
        if(rival==='champion'||rival==='previous')return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
        return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
      }
      const player={memory,weights:pool.champion}
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,player,()=>0)
      const notify=e=>events.push({offset:trace.length,...e})
      return useDuties?firstDuty(M,{fallback,notify},model):fallback
    })
    const result=play(g,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {terrain,combat,trace,events,hash:traceHash(trace),result}
  }finally{g.dispose()}
}

if(workerData===tag){
  const M=runtime(),{model}=teamModel()
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag,null,({proof,file,key,stream})=>{
    const pair=[false,true].map(flag=>simulate(M,proof,model,stream,flag))
    const link=digest([key,pair])
    assert.ok(!existsSync(file))
    compress(file,{pair,link})
    return link
  })
}

export function contrast(rows){
  const shifted=rows.filter(t=>t.stream>0)
  const count=fn=>shifted.filter(fn).length
  return {pairs:shifted.length,base:count(t=>t.base.win),first:count(t=>t.first.win),
    gained:count(t=>!t.base.win&&t.first.win),lost:count(t=>t.base.win&&!t.first.win),
    changed:count(t=>t.base.hash!==t.first.hash)}
}
export async function streams({threads=2,verify=false}={}){
  const db=trials.readTrial('hard','first')
  const plan={revision,source:db.key,witness:db.summary.hash,won:db.summary.won,
    streams:Array.from({length:9},(_,j)=>j)}
  const hash=digest(plan),folder=join(trials.dir,'streams',hash)
  const jobs=db.jobs.filter(t=>plan.won.includes(t.id)).flatMap(({id,proof,j})=>
    plan.streams.map(stream=>({id,j,proof,stream,key:digest([hash,id,stream]),
      file:join(folder,'games',id+'-'+stream+'.json.gz')})))
  const locked=verify||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>!existsSync(t.file))
    if(locked)assert.equal(todo.length,0)
    console.log({folder,todo:todo.length})
    if(todo.length)await batch(url,tag,todo,null,Number(threads))
    const rows=jobs.map(({id,j,proof,stream,key,file})=>{
      const {link,pair}=packed(file),[base,trial]=pair
      assert.equal(link,digest([key,pair]))
      const control=check({base,proof},base),first=check({base,proof},trial)
      assert.equal(base.combat,(db.jobs[j].base.combat+Math.imul(stream,0x9e3779b9))>>>0)
      if(!stream){
        assert.deepEqual(control,db.rows[j].results.control)
        assert.deepEqual(trial,trials.unpack(db.jobs[j]).data)
      }
      return {id,stream,link,base:control,first,round:trial.events[0]?.round??null}
    })
    const summary={plan:hash,hash:digest(rows),overall:contrast(rows),
      byGame:Object.fromEntries(plan.won.map(id=>[id,contrast(rows.filter(r=>r.id===id))]))}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(summary)
    return summary
  }finally{release()}
}
if(import.meta.main&&isMainThread)await streams(parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}}).values)
