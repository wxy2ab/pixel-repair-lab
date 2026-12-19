// Matched comparison on the same training panel. The tree and the policy
// calling it stay fixed. Only the duration of its first edit changes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {M,empty,schedule} from './mistvale-v13-auto-search.mjs'
import {digest,read,save} from './mistvale-v13-auto-jobs.mjs'
import {evaluate} from './mistvale-v13-auto-gate.mjs'
import {batch} from './mistvale-parallel.mjs'
import {root,version,environment,packed,compress} from './mistvale-evolution-jobs.mjs'
import {replication} from './mistvale-evolution-replication.mjs'
import {reference} from './mistvale-evolution-alternates.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {installHorizon} from './mistvale-evolution-horizon.mjs'
import {replayMatch} from './mistvale-evolution-prefix.mjs'

const pool={champion:empty(),previous:empty()},tag='evolution-duration/'
const origin=join(root,'training/mistvale/evolution/replication')
const source=()=>digest([environment(),version(['parallel','v13-auto-gate','evolution-replication',
  'evolution-alternates','evolution-rank-cache','evolution-horizon','evolution-prefix',
  'evolution-duration'].map(n=>'mistvale-'+n+'.mjs'))])
const control=(dir,config,job)=>reference(join(dir,'games',job.i+'-0.json.gz'),config,job)
const file=(dir,i)=>join(dir,'games',i+'.json.gz')

// A strategic edit can issue its first different order several turns later.
// Check how often both versions share the entire first altered turn.
export function consistency(base,full,short){
  const first=full.findIndex((entry,i)=>JSON.stringify(entry)!==JSON.stringify(base[i]))
  if(first===-1){
    assert.equal(full.length,base.length)
    return null
  }
  const [seat,round]=full[first]
  let end=first+1
  while(end<full.length&&full[end][0]===seat&&full[end][1]===round)end++
  return {round,shared:digest(full.slice(0,end))===digest(short.slice(0,end))}
}
if(workerData?.startsWith?.(tag)){
  const {parent,dir,key}=JSON.parse(workerData.slice(tag.length))
  const book=read(join(dir,'config.json')),config=read(join(parent,'config.json'))
  assert.equal(book.source,source())
  assert.equal(book.parent,digest(config))
  assert.equal(digest(book),key)
  installHorizon(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,job=>{
    const base=control(parent,config,job)
    const row=replayMatch(base,pool,book.model)
    const hash=digest(row)
    compress(file(dir,job.i),{key,hash,row})
    return hash
  })
}

export async function duration({through=3,maps=128,threads=3,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=16)
  const prior=await replication({through,maps,verify:true})
  assert.ok(prior.complete&&prior.gate)
  const parent=join(origin,'river-'+through+'-'+maps),dir=join(parent,'one-turn')
  const config=read(join(parent,'config.json')),model={...config.model,strategyTurns:1}
  assert.equal(model.strategyLimit,1)
  const settings={source:source(),model,parent:digest(config),experiment:digest(prior)}
  const key=digest(settings),unlock=verify?()=>{}:lock(dir)
  function record(name,data){
    const path=join(dir,name+'.json')
    if(verify||existsSync(path))assert.equal(digest(read(path)),digest(data),'Changed '+path)
    else save(path,data)
  }
  try{
    record('config',settings)
    record('model',model)
    const jobs=schedule(config,1,'search').map(t=>({...t,rival:'v1312'}))
    assert.equal(digest(jobs),config.schedule)
    const pending=jobs.filter(t=>!existsSync(file(dir,t.i)))
    if(pending.length)assert.ok(!verify&&!existsSync(join(dir,'summary.json')),'Missing archived trial')
    const reply=pending.length?await batch(new URL(import.meta.url),
      tag+JSON.stringify({parent,dir,key}),pending,null,threads):[]
    const hashes=[],pairs=[],replay=[]
    const counts={base:0,full:0,short:0}
    for(const job of jobs){
      const {i,seat,config:{seed,sides}}=job
      const base=control(parent,config,job),full=packed(join(parent,'games',i+'-1.json.gz')).row
      const trial=packed(file(dir,i)),t=trial.row
      assert.equal(key,trial.key)
      assert.equal(trial.hash,digest(t))
      hashes.push(trial.hash)
      for(const k of ['i','config','terrain','rival','seat','seed'])assert.deepEqual(base[k],t[k])
      assert.equal(t.trace.length,t.result.commands.reduce((n,x)=>n+x,0))
      assert.equal(t.outcome.hash,digest(t.trace.map(a=>JSON.stringify(a)+'\n').join('')))
      assert.equal(t.outcome.win,t.result.winner===seat)
      for(const [k,r] of Object.entries({base,full,short:t}))counts[k]+=r.trace.filter(
        ([s,n,a])=>s===seat&&n>=5&&n<=9&&a.kind==='hireHero').length
      const first=consistency(base.trace,full.trace,t.trace)
      pairs.push({i,seed,seat,sides,base:base.outcome,full:full.outcome,candidate:t.outcome,first})
      replay.push({seed,seat,base:full.outcome,candidate:t.outcome})
    }
    for(const [i,t] of pending.entries())assert.equal(reply[i],hashes[t.i])
    const result={complete:true,key,games:digest(hashes),pairs:digest(pairs),hires5to9:counts,
      changed:pairs.filter(p=>p.base.hash!==p.candidate.hash).length,
      sharedFirst:pairs.filter(p=>p.first?.shared).length,
      gate:evaluate(pairs),versusFull:evaluate(replay),
      bySides:[2,3,4].map(n=>evaluate(pairs.filter(t=>t.sides===n)))}
    record('pairs',pairs)
    record('summary',result)
    return result
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{through:{type:'string'},maps:{type:'string'},
    threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['through','maps','threads'])if(v[k]!==undefined)v[k]=Number(v[k])
  const {gate,versusFull,hires5to9}=await duration(v)
  console.log({gate,versusFull,hires5to9})
}
