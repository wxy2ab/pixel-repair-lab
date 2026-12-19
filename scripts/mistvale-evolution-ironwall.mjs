// Diagnostic only. Test a single frozen substitution on other training
// batches, including games that the original policy won. Until the first
// recruit the policies are identical, so filter by this decision alone.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M,empty,schedule} from './mistvale-v13-auto-search.mjs'
import {read,digest,save,stagePath} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version,packed,compress,root,match} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const dir=join(root,'training/mistvale/evolution/recruit/ironwall-123')
const river=join(root,'training/mistvale/evolution/river'),tag='ironwall/'
const source=()=>digest([environment(),version([import.meta.url,'mistvale-evolution-known-forts.mjs',
  'mistvale-evolution-rank-cache.mjs','mistvale-evolution-rescue.mjs'])])
const file=({stage,i})=>join(dir,'games',stage+'-'+i+'.json.gz')
const load=({stage,i})=>packed(join(stagePath(river,stage),'search',i+'.json.gz')).row
const first=(trace,seat)=>trace.findIndex(([k,,a])=>k===seat&&a.kind==='recruit')

export function substitute(M,v,a){
  if(a.type!=='boltguard')return a
  const s=M.v4Visible(v),type='ironwall'
  if(!M.recruitTypes(s).includes(type)||M.stats(M.twilightUnit(s,{side:0,type})).cost>s.gold[0])return a
  return {...a,type}
}
function trial(job,pool){
  const {i,config,seat,rival}=job,assignment={i,config,seat,rival}
  const before=match(assignment,pool,pool.champion)
  const original=M.v1313Turn,weights=structuredClone(pool.champion)
  let done=false
  try{
    M.v1313Turn=(initial,model,...args)=>{
      const driver=original(initial,model,...args)
      if(model.weights!==weights||done)return driver
      return {...driver,next(v=initial){
        const a=driver.next(v)
        if(done||a?.kind!=='recruit')return a
        done=true
        return substitute(M,v,a)
      }}
    }
    const after=match(assignment,pool,weights)
    return [before,after].map(({trace,outcome,terrain})=>({trace,outcome,terrain}))
  }finally{M.v1313Turn=original}
}
function inspect(row,[before,after]){
  assert.equal(before.terrain,row.terrain)
  assert.equal(after.terrain,row.terrain)
  assert.deepEqual(before.outcome,row.root)
  assert.deepEqual(before.trace,row.trace)
  assert.equal(traceHash(after.trace),after.outcome.hash)
  assert.equal(after.outcome.win,after.outcome.winner===row.seat)
  const at=first(row.trace,row.seat)
  assert.ok(at>=0&&row.trace[at][2].type==='boltguard')
  assert.deepEqual(after.trace.slice(0,at),row.trace.slice(0,at))
  const [seat,round,a]=row.trace[at],changed=after.trace[at][2].type==='ironwall'
  if(changed)assert.deepEqual(after.trace[at],[seat,round,{...a,type:'ironwall'}])
  else assert.deepEqual(after,before)
  return {changed,round,old:before.outcome.win,win:after.outcome.win,
    priorTimeout:before.outcome.timeout,timeout:after.outcome.timeout}
}
if(workerData?.startsWith?.(tag)){
  const key=workerData.slice(tag.length),cfg=read(join(dir,'config.json'))
  assert.equal(cfg.source,source())
  assert.equal(key,digest(cfg))
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const row=load(job)
    assert.equal(job.origin,digest(row))
    const pair=trial(row,cfg.pools[job.stage])
    inspect(row,pair)
    compress(file(job),{key,job,pair,hash:digest([key,job,pair])})
  })
}
export async function study({threads=8,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=16)
  const jobs=[],pools={},seen=new Set(),batches=[]
  const settings=read(join(river,'config.json'))
  for(const stage of [1,2,3]){
    const book=read(join(stagePath(river,stage),'summary.json'))
    const previous=stage>1?read(join(stagePath(river,stage-1),'model.json')):empty()
    if(stage>1){
      const prev=read(join(stagePath(river,stage-1),'summary.json'))
      assert.equal(prev.champion,0)
      assert.equal(book.hashes.prev,digest(prev))
      assert.equal(prev.hashes.model,digest(previous))
    }
    pools[stage]={champion:empty(),previous}
    assert.deepEqual(settings.baseline,pools[stage].champion)
    const rows=schedule(settings,stage+8192,'search').map(job=>{
      const row=load({stage,i:job.i})
      for(const k of Object.keys(job))assert.deepEqual(row[k],job[k])
      assert.ok(!seen.has(row.config.seed)&&row.config.seed>0&&row.config.seed<0x80000000)
      seen.add(row.config.seed)
      if(row.trace[first(row.trace,row.seat)]?.[2].type==='boltguard')
        jobs.push({stage,i:row.i,origin:digest(row)})
      return row
    })
    assert.equal(book.hashes.search,digest(rows))
    batches.push(book.hashes.search)
  }
  const cfg={source:source(),batches,pools,jobs,total:seen.size},key=digest(cfg)
  const unlock=verify?()=>{}:lock(dir)
  function saveOnce(name,v){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(v))
    else save(path,v)
  }
  try{
    saveOnce('config',cfg)
    const missing=jobs.filter(job=>!existsSync(file(job)))
    if(missing.length){
      assert.ok(!verify&&!existsSync(join(dir,'summary.json')))
      await batch(new URL(import.meta.url),tag+key,missing,null,threads)
    }
    const games=jobs.map(job=>{
      const {pair,hash}=packed(file(job))
      assert.equal(hash,digest([key,job,pair]))
      return {stage:job.stage,i:job.i,hash,...inspect(load(job),pair)}
    })
    const count=f=>games.filter(f).length
    const summary={key,total:cfg.total,cohort:jobs.length,changed:count(t=>t.changed),
      before:count(t=>t.old),after:count(t=>t.win),gained:count(t=>t.win&&!t.old),lost:count(t=>!t.win&&t.old),
      timeouts:[count(t=>t.priorTimeout),count(t=>t.timeout)]}
    saveOnce('summary',{...summary,games})
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'}}})
  if(v.threads!==undefined)v.threads=Number(v.threads)
  console.log(await study(v))
}
