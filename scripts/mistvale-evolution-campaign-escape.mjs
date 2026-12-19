import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {label} from './mistvale-evolution-reactive-source.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {campaignInput} from './mistvale-evolution-campaign-input.mjs'
import {campaign} from './mistvale-evolution-campaign-policy.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {retreat} from './mistvale-evolution-campaign-retreat.mjs'
import {home,core} from './mistvale-evolution-campaign-trials.mjs'
import {evolve} from './mistvale-evolution-campaign-search.mjs'

const dir=join(home,'escape'),tag='campaign-escape/',M=runtime()
const path=j=>join(dir,'games',label(j.task)+'-'+j.attempt+'.json.gz')
export function interruptible(M,turn,style,record){
  let used=false
  return (v,model)=>{
    let driver=turn(v,model)
    return {next(live=v){
      driver??=turn(live,model)
      const a=driver.next(live)
      if(used||!a)return a
      const move=retreat(M,live,a,style)
      if(!move)return a
      used=true
      record(a,move)
      driver=null
      return move
    }}
  }
}
export function simulate({row,pool},policy,job){
  const game=open(row.config)
  try{
    assert.equal(row.terrain,digest(M.mapOf(game.view()).tiles))
    const view=game.view
    game.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],changes=[],decide=campaign(policy,job.program)
    const players=row.config.races.map((_,i)=>{
      const memory={}
      if(i===row.seat){
        const model={memory,weights:pool.champion}
        return v=>{
          const record=(before,move)=>changes.push({round:v.round,at:trace.length,before,move})
          const turn=interruptible(M,M.v1313Turn,job.style,record)
          return adaptiveDriver(M,turn,v,model,decide)
        }
      }
      const {rival}=row
      if(['previous','champion'].includes(rival))return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
      return v=>M[rival+'Turn'](v,{memory,...M[rival+'Model']})
    })
    const result=play(game,players,undefined,(v,k,a)=>trace.push([k,v.round,a]))
    return {win:result.winner===row.seat,result,trace,hash:traceHash(trace),changes}
  }finally{game.dispose()}
}
function setup(){
  const input=campaignInput({worker:true}),{source,shared}=core()
  const key=digest([source,shared,input.hash,version(['escape','retreat'].map(
    n=>'mistvale-evolution-campaign-'+n+'.mjs'))])
  return {input,key,shared}
}
if(workerData?.startsWith?.(tag)){
  const {input,key,shared}=setup()
  assert.equal(workerData,tag+key)
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const data=simulate(input.load(job.task),shared,job)
    assert.ok(!existsSync(path(job)))
    compress(path(job),{data,link:digest([key,job,data])})
    return data.changes.length
  })
}

export async function escape({threads=10,verify=false}={}){
  const {rows,study,hash}=await evolve({until:9,verify:true})
  const {key}=setup(),unlock=verify?()=>{}:lock(dir)
  const history=rows.map(()=>[])
  try{
    write(dir,'config',{key,hash},verify)
    for(const attempt of [1,2,3]){
      const jobs=[]
      for(const [i,row] of rows.entries()){
        if(row.at(-1).win||history[i].some(g=>g.win))continue
        const task=study.tasks[i],base=study.proofs[i].row.root
        // A stricter test on the same trajectory cannot fire if the early
        // test was never eligible. Also try the longest live policy prefix.
        if(attempt===2&&!history[i][0].changes.length)continue
        const best=row.toSorted((a,b)=>b.turns-a.turns||b.attacks-a.attacks)[0]
        if(attempt===3&&best.hash===base.hash)continue
        const program=attempt===3?best.program:{base:'keep'}
        const parent=attempt===3?best.hash:base.hash
        jobs.push({i,task,attempt,program,parent,style:attempt===2?'strict':'early'})
      }
      const missing=jobs.filter(j=>!existsSync(path(j)))
      if(missing.length){
        assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
        await batch(new URL(import.meta.url),tag+key,missing,null,threads)
      }
      for(const job of jobs){
        const {i,task,parent,style}=job
        const {data,link}=packed(path(job)),{row}=study.proofs[i]
        assert.equal(link,digest([key,job,data]))
        assert.equal(data.hash,traceHash(data.trace))
        assert.equal(data.win,data.result.winner===row.seat)
        const {changes}=data
        if(!changes.length)assert.equal(data.hash,parent,'Unchanged controller must replay its parent')
        assert.equal(changes.length,new Set(changes.map(c=>c.round)).size)
        for(const c of changes)assert.deepEqual(data.trace[c.at],[row.seat,c.round,c.move])
        history[i].push({id:label(task),attempt,style,program:job.program,hash:data.hash,
          parent,win:data.win,link,changes,actions:data.trace.length,timeout:data.result.reason==='timeout'})
      }
      console.log('Stage',attempt,'new wins',history.flat().filter(t=>t.win).map(t=>t.id))
    }
    const all=history.flat()
    const summary={key,search:hash,attempts:all.length,changed:all.filter(t=>t.hash!==t.parent).length,
      solved:all.filter(t=>t.win).map(t=>t.id),actions:all.reduce((s,t)=>s+t.actions,0)}
    write(dir,'summary',{...summary,games:all},verify)
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads)v.threads=Number(v.threads)
  console.log(await escape(v))
}
