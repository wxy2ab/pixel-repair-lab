// Retrospective ablation. Same starting seat, opponents, five possible
// turns, intervention vocabulary and two terminal evaluations per task.
// Rank changes on the unmodified prefix by their one-cycle gain only.
// No outcome, alternate suffix or multi-turn beam rank selects the moves.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {run,unpack,loadModel} from './mistvale-evolution-joint-games.mjs'
import {recompute,validateFinish} from './mistvale-evolution-joint-search.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-joint-games.mjs'])
const tag='role-single/'+revision+'/'
export function shortlist(graph,limit=2){
  const base=new Map(graph.edges.filter(t=>t.first===null).map(t=>[t.parent,t]))
  return graph.edges.filter(t=>t.first===t.id).map(t=>{
    const ref=base.get(t.parent)
    assert.equal(ref.depth,t.depth)
    return {id:t.id,mode:t.mode,round:graph.round+t.depth-1,step:t.step,gain:t.score-ref.score}
  }).sort((a,b)=>b.gain-a.gain||a.id-b.id).slice(0,limit)
}
function check(job,t,data){
  const {seat}=job.record.proof.row
  const result=validateFinish(job.record.base,data,seat)
  const offset=job.record.base.trace.findIndex(([k,r])=>k===seat&&r===t.round)
  assert.ok(offset>=0&&data.events.length&&data.events.every(e=>e.round===t.round))
  assert.equal(traceHash(data.trace.slice(offset,offset+t.step.commands)),t.step.hash)
  return result
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=loadModel()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,job=>{
    for(const t of job.choices){
      const data=recompute(M,job.record,model,null,t.round,[t.mode])
      check(job,t,data)
      const link=digest([job.key,t.id,data])
      if(repeat)assert.equal(packed(t.file).link,link)
      else{assert.ok(!existsSync(t.file));compress(t.file,{link,data})}
    }
    return job.record.id
  })
}
export async function single({window='approach',threads=3,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(threads)&&threads>=1&&threads<=8)
  const db=await run({window,verify:true})
  const plan={revision,window,source:db.summary}
  const key=digest(plan),dir=join(db.folder,'single',key)
  const locked=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    const jobs=db.jobs.map(job=>{
      const {row,value}=unpack(job)
      const choices=shortlist(value.graph).map(t=>({...t,file:join(dir,'games',row.id+'-'+t.id+'.json.gz')}))
      return {record:job.record,key:digest([key,row.id,row.link]),choices}
    })
    const pending=jobs.flatMap(j=>{
      const choices=j.choices.filter(t=>{
        if(locked)assert.ok(existsSync(t.file))
        return !existsSync(t.file)||repeat&&check(j,t,packed(t.file).data).win
      })
      return choices.length?[{...j,choices}]:[]
    })
    console.log(JSON.stringify({dir,todo:pending.length}))
    if(pending.length)await batch(url,tag+(repeat?'repeat':'run'),pending,null,threads)
    const rows=jobs.map((j,i)=>{
      const choices=j.choices.map(({file,...t})=>{
        const {link,data}=packed(file)
        assert.equal(link,digest([j.key,t.id,data]))
        return {...t,link,result:check(j,t,data)}
      })
      const {id,choices:full}=db.rows[i]
      const won=cs=>cs.some(c=>c.result.win)
      return {id,choices,multi:won(full),single:won(choices),attempts:full.length}
    })
    const ids=p=>rows.filter(p).map(t=>t.id)
    const summary={key,hash:digest(rows),attempts:rows.reduce((n,t)=>n+t.choices.length,0),
      matched:rows.every(t=>t.choices.length===t.attempts),wins:ids(t=>t.single),
      multiOnly:ids(t=>t.multi&&!t.single),singleOnly:ids(t=>!t.multi&&t.single),
      both:ids(t=>t.single&&t.multi)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(summary))
    return {dir,rows,summary,jobs}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},window:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await single({...v,threads:Number(v.threads??3)})
}
