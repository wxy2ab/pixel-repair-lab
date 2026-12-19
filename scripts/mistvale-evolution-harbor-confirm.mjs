// Replace the four fog-sensitive assault treatments. Retain every legacy
// trace as diagnostic evidence, but only count the corrected trajectory.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {lock} from './train-mistvale-v13-auto.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment,packed} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,id,task,files,book as first} from './mistvale-evolution-harbor-games.mjs'
import {book as bank} from './mistvale-evolution-harbor-bank.mjs'
import {option} from './mistvale-evolution-harbor-retry.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
const url=new URL(import.meta.url)
const revision=version([...files,url.href,...['harbor-retry','harbor-clear','harbor-budget','harbor-shield','harbor-contact',
  'relief-public','detach-lanes','toll-position'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='harbor-confirm/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input()
  installKnownForts(M)
  const trial=task(M,fetch,frozen().model.x,option)
  await batch(url,tag,null,job=>{
    const t=trial(job),{arm,dir,old}=job
    const data=packed(join(dir,arm,t.i+'-'+t.seat+'.json.gz')).game.data
    const changed=old.hash!==data.hash
    const signal=changed?encounter(M,fetch(job.t),data):null
    return {...t,old,changed,signal,arm}
  })
}
export function setup(){
  const jobs=[],parents=[]
  for(const [kind,g] of [['assault',first()],['save',bank()]]){
    parents.push([g.key,g.summary.hash])
    const by=new Map(g.rows.map(t=>[id(t),t]))
    for(const {t,choice,arm} of g.jobs){
      const row=by.get(id(t))
      if(row.fog)jobs.push({t,arm,choice:{q:{kind,...choice.q}},old:row.results[arm]})
    }
  }
  const plan={parents,revision,engine:environment(),intent:frozen().seal.key,jobs:digest(jobs),n:jobs.length}
  const key=digest(plan)
  return {jobs,plan,key,dir:join(home,'confirm',key)}
}
export function book(){
  const g=setup(),rows=get(g.dir,'rows'),summary=get(g.dir,'summary')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.equal(g.key,summary.key)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(rows.map(t=>[id(t),t.arm,t.old]),g.jobs.map(q=>[id(q.t),q.arm,q.old]))
  return {...g,rows,summary}
}
export async function run(verify=false){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,plan,key,jobs}=setup(),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const rows=await batch(url,tag,jobs.map(j=>({...j,key,dir,verify})),null,Number(process.env.HARBOR_WORKERS||3))
    const summary={key,hash:digest(rows),n:rows.length,changed:rows.filter(t=>t.changed).length,
      repairs:rows.reduce((n,t)=>n+t.trials[t.arm].repairs,0),
      flips:rows.filter(t=>t.old.win!==t.results[t.arm].win).map(t=>[id(t),t.arm,t.results[t.arm].win])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
