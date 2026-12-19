// Fixed development comparison. The stage-3 challenger and Entry were
// fitted on the same first three training blocks. Use this challenger
// whether or not it passes the subsequent training league.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {panel} from './mistvale-evolution-mandate-data.mjs'
import {dir} from './mistvale-evolution-mandate-league.mjs'
import {testGame,inspect} from './mistvale-evolution-mandate-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const module=new URL(import.meta.url)
const revision=version([import.meta.url,...['mandate-play','mandate-league','mandate-data',
  'mandate-policy','mandate-learn','mandate','entry-fit','entry-review','campaign-stats',
  'rendezvous-play','routing-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const names=['base','shared','entry','live','fixed','retry']
const tag='mandate-arena/'+revision+'/'
export function weights(){
  const folder=join(dir,'stage-3')
  const plan=read(join(folder,'plan.json')),candidate=read(join(folder,'candidate.json'))
  const {gate:old,key,plan:base}=frozen()
  assert.equal(plan.k,3)
  assert.equal(plan.maps,108)
  assert.equal(plan.parent,key)
  assert.equal(plan.candidate,digest(candidate))
  const blocks=[0,1,2].map(panel)
  assert.deepEqual(plan.training,blocks.map(t=>t.summary.hash))
  assert.deepEqual(base.maps,[...new Set(blocks.flatMap(t=>t.rows.map(r=>r.key)))].sort())
  const {brain,plan:student,key:joint}=trained(),{model,seal}=loadModel()
  const used=new Set([...base.maps,...student.terrains])
  const id=digest({revision,candidate:plan.candidate,old:key,joint,seal})
  return {old,brain,model,...candidate,key:plan.candidate,id,used,home:join(dir,'dev',id)}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),w=weights()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(module,workerData,null,job=>{
    const data=testGame(M,job,w)
    inspect(job,data,w)
    const link=digest([job.key,data])
    if(repeat)assert.equal(packed(job.file).link,link)
    else{assert.ok(!existsSync(job.file));compress(job.file,{link,data})}
    return link
  })
}
function setup(w,index){
  assert.ok([22,23].includes(index))
  const {env,book}=readPanel('dev',index)
  assert.equal(digest(env.config.policy),'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  const plan={index,id:w.id,source:book.hash,model:w.key}
  const key=digest(plan),folder=join(w.home,'dev-'+index)
  const jobs=env.input.tasks.map((task,j)=>{
    const {row,data}=load(env,task)
    assert.deepEqual(row,book.rows[j])
    assert.ok(!w.used.has(row.terrain))
    return {j,proof:env.input.load(task),policy:env.config.policy,original:data.base,
      base:data.shared??data.base,key:digest([key,j,row.link]),file:join(folder,'games',j+'.json.gz')}
  })
  return {plan,folder,jobs,key}
}
export function unpack(w,t){
  const {data,link}=packed(t.file)
  assert.equal(link,digest([t.key,data]))
  return {...inspect(t,data,w),j:t.j,link}
}
export function stats(rows){
  const result=report(rows,names)
  const distribution=field=>[0,1,2,3,4].map(k=>rows.filter(r=>r.picks[field]===k).length)
  const cost=k=>rows.filter(t=>t.picks[k]).length
  assert.equal(cost('fixed'),cost('retry'))
  const pair=result.all.pairs
  const brief={n:rows.length,wins:names.map(k=>result.all.arms[k].wins),players:[2,3,4]
    .map(n=>names.map(k=>result.byPlayers[n].arms[k].wins)),live:distribution('live'),
    retry:distribution('retry'),cost:cost('retry'),policy:pair.liveVsEntry,planning:pair.retryVsFixed}
  return {hash:digest(rows),names,brief,result}
}
export async function run(index,{threads=5,verify=false,repeat=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=8)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const w=weights(),{jobs,key,plan,folder}=setup(w,index)
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      if(!existsSync(t.file))return true
      if(!repeat)return false
      const {results:r}=unpack(w,t)
      return r.live.win&&(!r.entry.win||!r.shared.win)||r.retry.win&&!r.fixed.win
    })
    console.log(JSON.stringify({folder,todo:todo.length,repeat}))
    if(todo.length)await batch(module,tag+key+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(t=>unpack(w,t)),summary={key,...stats(rows)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify(summary.brief))
    return {rows,summary,folder}
  }finally{release()}
}
export function aggregate(verify=false){
  const {home,id}=weights(),sources=[]
  const rows=[22,23].flatMap(index=>{
    const folder=join(home,'dev-'+index)
    const plan=read(join(folder,'plan.json')),summary=read(join(folder,'summary.json'))
    const r=read(join(folder,'rows.json'))
    assert.equal(plan.id,id)
    assert.equal(plan.index,index)
    assert.equal(summary.key,digest(plan))
    assert.equal(summary.hash,digest(r))
    sources.push([summary.key,summary.hash])
    return r
  })
  assert.equal(new Set(rows.map(t=>t.terrain)).size,72)
  const summary={id,sources,...stats(rows)}
  write(home,'summary',summary,verify)
  console.log(JSON.stringify({home,...summary.brief}))
  return {home,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'},aggregate:{type:'boolean'}}})
  if(v.aggregate)aggregate(v.verify)
  else for(const index of (v.index??'22').split(','))await run(Number(index),{...v,threads:Number(v.threads??5)})
}
