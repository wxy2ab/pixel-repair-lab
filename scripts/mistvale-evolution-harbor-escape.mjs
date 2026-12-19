import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home,id,task} from './mistvale-evolution-harbor-games.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {book as previous} from './mistvale-evolution-harbor-counter.mjs'
import {plans,evade} from './mistvale-evolution-harbor-evade.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-harbor-evade.mjs'])
const tag='harbor-escape/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime(),fetch=input()
  installKnownForts(M)
  const play=task(M,fetch,frozen().model.x,evade)
  await batch(url,tag,null,j=>{
    const {t,arm,dir}=j,a=play(j)
    const {game}=packed(join(dir,arm,t.i+'-'+t.seat+'.json.gz'))
    a.contact={[arm]:encounter(M,fetch(t),game.data)}
    return a
  })
}
function setup(){
  const prev=previous()
  const plan={revision,previous:prev.key,hash:prev.summary.hash,plans,targets:prev.plan.targets}
  const key=digest(plan),dir=join(home,'escape',key)
  return {key,dir,plan}
}
export function book(){
  const g=setup(),summary=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual([g.plan,g.key,digest(rows),rows.map(id)],[get(g.dir,'plan'),summary.key,summary.hash,g.plan.targets.map(id)])
  return {...g,summary,rows}
}
export async function run(verify=false){
  const {key,dir,plan}=setup(),closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.targets.flatMap(t=>Object.entries(plans).map(([arm,q])=>({t,arm,key,dir,choice:{q},verify:closed})))
    console.log(JSON.stringify({key,n:jobs.length}))
    const xs=await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||2))
    const rows=[...Map.groupBy(xs,id).values()].map(parts=>{
      const group=k=>Object.assign({},...parts.map(a=>a[k]))
      assert.deepEqual(Object.keys(group('trials')),Object.keys(plans))
      for(const t of parts)assert.deepEqual(t.results.base,parts[0].results.base)
      return {...parts[0],contact:group('contact'),trials:group('trials'),results:group('results'),wins:parts.flatMap(t=>t.wins)}
    })
    const summary={key,hash:digest(rows),trials:xs.length,
      distinct:rows.map(t=>new Set(Object.keys(plans).map(k=>t.results[k].hash)).size),
      repairs:xs.reduce((s,t)=>s+Object.values(t.trials)[0].repairs,0),
      wins:rows.flatMap(t=>t.wins.map(w=>[id(t),w.arm,w.score.rounds]))}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
