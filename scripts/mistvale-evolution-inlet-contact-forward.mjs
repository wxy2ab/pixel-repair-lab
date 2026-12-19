// Reserve models several maps ahead of the game writer. A consumer that
// waits for the last map may otherwise always arrive after the next start.
// The continuously updated, slower selector is kept as a separate control.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as series,deck} from './mistvale-evolution-inlet-contact-series.mjs'
import {root as slow,adapt,report,decide} from './mistvale-evolution-inlet-contact-learn.mjs'
import {empty,update} from './mistvale-evolution-inlet-contact-model.mjs'
const revision=version([...sources('mistvale-evolution-inlet-contact-forward.mjs')])
export const root=join(home,'contact-forward',revision)
export const lag=3

export function freeze(jobs,n,history,panels,long){
  assert.ok(history.length===panels.length&&long.maps===history.length)
  assert.equal(history.length,Math.max(0,n-lag+1))
  for(const [j,p] of history.entries()){
    assert.equal(jobs[j].map.i,p.i)
    assert.ok(p.i!==jobs[n].map.i)
  }
  const recent=panels.slice(-18).reduce(update,empty())
  return {long:structuredClone(long),recent,...adapt(history)}
}
export function admission(dir,job,previous){
  if(previous)return previous.trainOnly
  return existsSync(join(dir,String(job.map.i),'plan.json'))
}
export async function run(limit,mode){
  const panel=deck(),learner=get(slow,'plan'),verify=mode==='verify'
  assert.deepEqual(panel,get(series,'plan'))
  assert.equal(learner.source,digest(panel))
  assert.ok(Number.isInteger(limit)&&limit>=0&&limit<=panel.jobs.length&&['follow','run','verify'].includes(mode))
  const spec={revision,split:'search',learner:digest(learner),lag}
  const release=verify?()=>{}:lock(root)
  try{
    save(root,'plan',spec,verify)
    const past=[],panels=[],long=empty(),jobs=panel.jobs
    let chain=digest(spec),upstream=digest(panel),sourceChain=digest(learner),ordinal=0
    function reserve(n){
      if(n>=jobs.length)return
      const job=jobs[n],dir=join(root,'step-'+n)
      const exists=existsSync(join(dir,'ready.json'))
      const model=freeze(jobs,n,past,panels,long)
      // Write the exact policy first, then conservatively check whether
      // the source game has already started. Never reclassify after a crash.
      save(dir,'model',model,exists||verify)
      const trainOnly=admission(series,job,exists?get(dir,'ready'):null)
      const ready={n,chain,upstream,model:digest(model),job:digest(job),trainOnly,learned:past.length}
      save(dir,'ready',ready,exists||verify)
      console.log(JSON.stringify({ready:n+1,i:job.map.i,learned:past.length,trainOnly,head:model.head}))
    }
    for(let j=0;j<lag;j++)reserve(j)
    for(let n=0;n<limit;n++){
      const job=jobs[n],dir=join(root,'step-'+n),before=join(slow,'step-'+n)
      const closed=join(before,'closed.json')
      while(mode==='follow'&&!existsSync(closed)&&alive(slow))await wait(5000)
      if(!existsSync(closed)&&!verify)return
      const mark=get(before,'ready'),prior=get(before,'closed')
      const page=get(series,'map-'+(n+1)),raw=join(series,String(job.map.i)),rows=get(raw,'rows')
      assert.deepEqual([mark.chain,mark.upstream,mark.job,prior.mark,prior.upstream,prior.i],
        [sourceChain,upstream,digest(job),digest(mark),digest(page),job.map.i])
      assert.deepEqual([page.chain,page.hash,page.i],[upstream,digest(rows),job.map.i])
      sourceChain=digest(prior)
      upstream=digest(page)
      const ready=get(dir,'ready'),model=get(dir,'model')
      assert.deepEqual([ready.n,ready.job,ready.model,model.long.maps],
        [n,digest(job),digest(model),Math.max(0,n-lag+1)])
      const decisions=rows.map(row=>decide(model,row,ordinal++))
      const data={chain,upstream,sourceChain,ready:digest(ready),trainOnly:ready.trainOnly,i:job.map.i,decisions}
      panels.push(rows)
      past.push(data)
      update(long,rows)
      const forward=report(past.filter(t=>!t.trainOnly))
      const result={...data,all:report(past),forward}
      save(dir,'closed',result,verify)
      chain=digest(result)
      console.log(JSON.stringify({closed:n+1,forward:forward.maps,live:forward.live.live,search:forward.search.adaptive}))
      reserve(n+lag)
    }
    if(limit===jobs.length){
      const model={long,recent:panels.slice(-18).reduce(update,empty()),...adapt(past)}
      save(root,'model',model,verify)
      save(root,'summary',{chain,model:digest(model),all:report(past),forward:report(past.filter(t=>!t.trainOnly))},verify)
    }
  }finally{release()}
}
if(import.meta.main)await run(Number(process.argv[2]??323),process.argv[3]?.slice(2)??'run')
