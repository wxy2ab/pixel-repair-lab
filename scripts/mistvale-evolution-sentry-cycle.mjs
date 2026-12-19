// Generation n is locked before the matched outcomes of n+1 are scored.
// Nothing in this loop reads a development result or changes a release.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {readFileSync,existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch,frozen} from './mistvale-evolution-beacon-cycle.mjs'
import {setup as harvest,validate,audit} from './mistvale-evolution-beacon-harvest.mjs'
import {home,setup,selected,readRow,stats,revision as lab} from './mistvale-evolution-sentry-lab.mjs'
import {prior,joinRow,score,train} from './mistvale-evolution-sentry-fit.mjs'

const revision=version([import.meta.url,...['sentry-fit','sentry-lab','beacon-cycle','beacon-search','beacon-adapt',
  'beacon-policy','beacon-harvest','council-fit','rendezvous-learn'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const sequence=Object.freeze([10,11,13,14,15,16])
export const folder=join(home,'cycle',digest([revision,lab]))
function active(dir){
  try{
    const pid=Number(readFileSync(join(dir,'trainer.pid'),'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){
    if(['ESRCH','ENOENT'].includes(e.code))return false
    throw e
  }
}
async function wait(dir){
  const end=Date.now()+86400000
  while(active(dir)){
    assert.ok(Date.now()<end,'Producer still active')
    await delay(20000)
  }
}
function simulate(index,repeat,fast){
  const argv=['scripts/mistvale-evolution-sentry-lab.mjs','--indices',String(index),'--threads','1']
  if(fast)argv.unshift('--import','./scripts/mistvale-v13-fast.mjs')
  if(repeat)argv.push('--repeat')
  const result=spawnSync(process.execPath,argv,{cwd:root,stdio:'inherit',windowsHide:true})
  if(result.error)throw result.error
  return result.status===0
}
async function finish(db,index){
  const {dir}=db
  await wait(dir)
  if(!existsSync(join(dir,'summary.json'))){
    // Resume only completed per-game receipts, once more with native
    // movement and rankings if the accelerated producer could not finish.
    if(!simulate(index,false,true))assert.ok(simulate(index,false,false),'Native recovery failed')
  }
  if(!existsSync(join(dir,'verified.json')))assert.ok(simulate(index,true,false),'Native repeat failed')
}
export function merged(db,index){
  const {key,dir,tasks}=db
  const rows=tasks.map(t=>readRow(db,t)),summary=read(join(dir,'summary.json'))
  assert.deepEqual(summary,{key,hash:digest(rows),all:stats(rows),
    sizes:[2,3,4].map(k=>stats(rows.filter(r=>r.players===k)))})
  assert.deepEqual(read(join(dir,'rows.json')),rows)
  const checks=selected(rows),links=checks.map(({t,name})=>rows[t.j].links[name])
  assert.deepEqual(read(join(dir,'verified.json')),{key,source:digest(summary),audit:checks,links})
  let earlier
  if(index<14)earlier=batch(index).rows
  else{
    const d=harvest(index)
    earlier=validate(d)
    const source=read(join(d.dir,'summary.json'))
    assert.deepEqual(read(join(d.dir,'verified.json')),{hash:digest(source),links:audit(earlier)})
  }
  assert.equal(earlier.length,108)
  return {data:rows.map((r,j)=>joinRow(r,earlier[j])),summary}
}
export function checkpoint(n){
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=sequence.length)
  const dir=join(folder,String(n))
  const readOne=k=>read(join(dir,k+'.json'))
  const summary=readOne('summary'),model=readOne('model'),plan=readOne('plan'),{key}=readOne('seal')
  assert.equal(key,digest(summary))
  assert.equal(summary.model,digest(model))
  assert.equal(summary.plan,digest(plan))
  assert.deepEqual([plan.lab,plan.revision,plan.index],[lab,revision,sequence[n-1]])
  return {summary,model,plan,key}
}
export async function cycle({count=4,verify=false,follow=false}={}){
  assert.ok(Number.isSafeInteger(count)&&count>=0&&count<=sequence.length&&!(follow&&verify))
  const release=verify?()=>{}:lock(folder)
  try{
    const warm=frozen(3),previous=[],maps=[...warm.maps],history=[]
    for(const [j,index] of warm.plan.indices.entries()){
      const block=batch(index)
      assert.equal(warm.plan.sources[j],block.hash)
      previous.push(...block.rows.filter(t=>t.request).map(t=>({request:{...t.request,x:null},results:t.results,terrain:t.key})))
    }
    let model=train(previous),parent=digest([warm.key,model])
    write(folder,'start',{lab,revision,source:warm.key,parent,old:previous.length,sequence},verify)
    console.log(JSON.stringify({folder,warm:parent,count}))
    for(let n=1;n<=count;n++){
      const index=sequence[n-1],dir=join(folder,String(n))
      const sealed=verify||existsSync(join(dir,'seal.json'))
      const choice=prior(history)
      const plan={lab,revision,parent,index,maps:[...maps],choice,model:digest(model)}
      write(dir,'plan',plan,sealed)
      if(follow&&index>=15){
        const source=harvest(index)
        const end=Date.now()+86400000
        while(!existsSync(join(source.dir,'verified.json'))){
          assert.ok(Date.now()<end,'Waiting for Shared training parent')
          await delay(30000)
        }
      }
      const db=setup(index)
      if(follow)await finish(db,index)
      const {data,summary:origin}=merged(db,index)
      const keys=[...new Set(data.map(t=>t.terrain))]
      assert.equal(keys.length,36)
      assert.ok(keys.every(k=>!maps.includes(k)),'Reused map')
      maps.push(...keys)
      const {runs,...forward}=await score(data,model,choice)
      history.push(forward)
      previous.push(...data)
      model=train(previous)
      if(n>=5){
        // Isolate the new opponent after two complete batches.
        model=train(previous.filter(t=>t.index>=14))
      }
      const summary={plan:digest(plan),origin,source:digest(data),...forward,next:prior(history),
        runs:digest(runs),model:digest(model),samples:model.expanded.samples,trained:model.expanded.trained}
      parent=digest(summary)
      for(const [k,v] of Object.entries({runs,model,summary,seal:{key:parent}}))write(dir,k,v,sealed)
      checkpoint(n)
      console.log(JSON.stringify({n,index,parent,live:summary.live,extra:summary.potential,next:summary.next,
        improved:summary.scores.filter(t=>t.budget===25000).map(t=>t.improved)}))
    }
  }finally{release()}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{count:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await cycle({...v,count:Number(v.count??4)})
}
