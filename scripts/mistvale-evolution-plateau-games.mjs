// Usage: node --import ./scripts/mistvale-v13-fast.mjs scripts/mistvale-evolution-plateau-games.mjs [--smoke]
// Then run without the --import option, with --verify or --repeat (new wins).
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,root,version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {stages,load,archive,models,anchor,revision,prefixOf,fork} from './mistvale-evolution-plateau-fork.mjs'
import {audit} from './mistvale-evolution-plateau-score.mjs'

const url=new URL(import.meta.url),tag='plateau/'+revision
const code=version([url.href,'mistvale-evolution-plateau-score.mjs'])
const home=join(root,'training/mistvale/evolution/plateau')
const file=(dir,t)=>join(dir,'games',t.stage+'-'+t.i+'.json.gz')
function seal(dir,key,value,verify){
  const path=join(dir,key+'.json')
  if(verify||existsSync(path))assert.equal(digest(read(path)),digest(value),'Archive mismatch '+path)
  else save(path,value)
}
if(!isMainThread&&workerData?.startsWith?.(tag)){
  const replay=workerData===tag+'/repeat'
  assert.ok(replay||workerData===tag+'/run')
  const M=runtime(),weights=new Map()
  if(!replay)installRankCache(M)
  await batch(url,workerData,null,({task,path})=>{
    const {stage,i}=task
    if(!weights.has(stage))weights.set(stage,models(stage))
    const pool=weights.get(stage),{row}=archive(stage,i),input=prefixOf(row)
    assert.equal(digest(input),task.prefix)
    assert.equal(digest(pool),task.pool)
    const game=fork(input,pool),link=digest([task,game])
    if(replay)assert.equal(packed(path).link,link)
    else{
      assert.ok(!existsSync(path))
      compress(path,{game,link})
    }
    return {stage,i,link}
  })
}
export function source(){
  const groups=[],tasks=[],all=[]
  for(const stage of stages){
    const summary=load(stage,'summary'),pool=digest(models(stage))
    const rows=[]
    for(let i=0;i<128;i++){
      const {row,hash}=archive(stage,i)
      assert.equal(hash,digest(row))
      assert.equal(row.i,i)
      assert.equal(row.trials.length,4)
      const input=prefixOf(row),a=anchor(row.root,input.prefix)
      const task={stage,i,pool,prefix:digest(input),anchor:a}
      if(a>=0)tasks.push(task)
      rows.push(row)
      all.push({task,row})
    }
    assert.equal(summary.hashes.search,digest(rows))
    groups.push({stage,maps:rows.length,source:summary.hashes.search,pool})
  }
  const plan={revision,code,groups,budget:4,prefix:3,tasks}
  assert.ok(tasks.length*3<=160)
  const key=digest(plan)
  return {plan,key,all,dir:join(home,key)}
}
export async function run({verify=false,repeat=false,smoke=false,threads=2}={}){
  assert.ok([1,2].includes(threads))
  assert.ok([verify,repeat,smoke].filter(Boolean).length<=1)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {plan,dir,key,all}=source(),sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  seal(dir,'plan',plan,sealed)
  let jobs=plan.tasks.map(task=>({task,path:file(dir,task)}))
  if(smoke)jobs=stages.map(s=>jobs.find(j=>j.task.stage===s))
  const queue=jobs.filter(({path,task})=>{
    if(!existsSync(path)){assert.ok(!sealed);return true}
    const {game,link}=packed(path)
    assert.equal(link,digest([task,game]))
    return repeat&&game.edit?.after.win
  })
  console.log(JSON.stringify({dir,queued:queue.length,smoke,repeat}))
  const proof=queue.length?await batch(url,tag+(repeat?'/repeat':'/run'),queue,null,threads):[]
  if(smoke)return
  const rows=all.map(({task,row})=>{
    const result=task.anchor<0?null:packed(file(dir,task))
    return audit(task,row,result)
  })
  const stats=group=>{
    const count=f=>group.filter(f).length
    const total=f=>group.reduce((s,r)=>s+f(r),0)
    return {maps:group.length,attempts:group.length*4,eligible:count(r=>r.anchor>=0),changed:count(r=>r.forked),
      distinct:count(r=>r.distinct),original:count(r=>r.root.win),greedy:count(r=>r.greedy.win),
      trial:count(r=>r.trial.win),added:count(r=>!r.greedy.win&&r.trial.win),lost:count(r=>r.greedy.win&&!r.trial.win),
      union:count(r=>r.greedy.win||r.trial.win),equalActionCap:group.reduce((a,r)=>a.map((n,i)=>n+Number(r.capped[i])),[0,0]),
      actions:group.reduce((a,r)=>a.map((n,i)=>n+r.cost[i]),[0,0]),extraRuns:total(r=>r.anchor<0?0:r.forked?3:2)}
  }
  const summary={key,hash:digest(rows),groups:stages.map(k=>stats(rows.filter(t=>t.stage===k))),total:stats(rows),
    gained:rows.filter(t=>!t.greedy.win&&t.trial.win).map(t=>t.id),lost:rows.filter(t=>t.greedy.win&&!t.trial.win).map(t=>t.id)}
  seal(dir,'rows',rows,sealed)
  seal(dir,'summary',summary,sealed)
  if(repeat){
    assert.equal(proof.length,rows.filter(t=>t.forked&&t.trial.win).length)
    seal(dir,'repeat',{key,source:summary.hash,proof},false)
  }
  console.log(JSON.stringify({total:summary.total,gained:summary.gained,lost:summary.lost}))
  return {dir,summary,rows}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{smoke:{type:'boolean'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
