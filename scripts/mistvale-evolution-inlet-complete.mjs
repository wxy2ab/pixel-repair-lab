import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {home,play} from './mistvale-evolution-inlet-panel.mjs'
import {branches} from './mistvale-evolution-inlet-field.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-complete.mjs')])
const live='6290f691fd86ae14788cba69004af73694f1ffe16b6f3c3aad4e332fc3519a59',tag='complete/'+revision
const source=join(home,'live',live)
// Complete only unplayed cells. This never backfills the original two-try score.
function setup(){
  const from=get(source,'plan'),summary=get(source,'summary'),rows=get(source,'rows')
  assert.deepEqual([digest(from),digest(rows),from.engine,from.split,from.first,from.last,from.branches],
    [live,summary.hash,environment(),'search',175,180,branches])
  const tasks=[]
  for(const [j,t] of rows.entries()){
    const {i,seat,combat}=from.tasks[j]
    assert.deepEqual([i,seat],[t.i,t.seat])
    if(!t.gate)continue
    for(const arm of branches)if(!t.links[arm])tasks.push({j,i,seat,arm,combat,gate:t.gate})
  }
  const plan={revision,live,hash:summary.hash,split:from.split,maps:from.maps,player:from.player,tasks}
  const key=digest(plan),dir=join(home,'complete',key)
  return {key,dir,plan,rows}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  batch(url,tag,null,({dir,key,n,verify})=>{
    if(!plan){plan=get(dir,'plan');assert.equal(digest(plan),key)}
    const {i,seat,arm,combat,gate}=plan.tasks[n],map=plan.maps.find(t=>t.i===i)
    const trial=play(M,mask,dir,key,map,seat,arm,plan.player,()=>arm,verify,false)
    assert.deepEqual([trial.gate,trial.combat],[gate,combat])
    return {arm,r:trial.r,link:trial.link}
  })
}
export function fill(){
  const {key,dir,plan}=setup(),rows=get(dir,'rows')
  assert.deepEqual([digest(get(dir,'plan')),digest(rows),plan.split],[key,get(dir,'summary').hash,'search'])
  return {key,hash:digest(rows),rows}
}
export async function complete(verify=false){
  const {key,dir,plan,rows}=setup(),closed=verify||existsSync(join(dir,'summary.json'))
  const done=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.map((_,n)=>({n,key,dir,verify:closed}))
    console.log(JSON.stringify({key,missing:jobs.length}))
    const results=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||2))
    for(const [n,{arm,r,link}] of results.entries()){
      const task=plan.tasks[n],t=rows[task.j]
      assert.equal(arm,task.arm)
      assert.ok(!t.links[arm]&&!t.results[arm])
      t.links[arm]=link
      t.results[arm]=r
    }
    let checked=0
    for(const t of rows){
      const map=plan.maps.find(m=>m.i===t.i)
      for(const arm of branches){
        if(!t.gate&&arm!=='prior'){t.results[arm]=t.results.prior;continue}
        const fresh=plan.tasks.some(a=>a.i===t.i&&a.seat===t.seat&&a.arm===arm)
        const {one,link,receipt}=verified(fresh?dir:source,fresh?key:live,map,t.seat,arm)
        const d=one.data
        assert.deepEqual([link,terminal(d,t.seat),receipt.hash,receipt.n,d.repairs],
          [t.links[arm],t.results[arm],d.hash,d.trace.length,[]])
        if(t.gate)assert.equal(digest(d.trace.slice(0,t.gate.offset)),t.gate.prefix)
        checked++
      }
    }
    const summary={key,hash:digest(rows),checked,added:jobs.length,prior:checked-jobs.length}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary))
  }finally{done()}
}
if(import.meta.main&&isMainThread)await complete(process.argv.includes('--verify'))
