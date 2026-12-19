import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {input} from './mistvale-evolution-council-games.mjs'
import {get,design} from './mistvale-evolution-pivot-source.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {frames} from './mistvale-evolution-truce-frames.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {home,id,task,files} from './mistvale-evolution-harbor-games.mjs'
import {reserve} from './mistvale-evolution-harbor-budget.mjs'
const url=new URL(import.meta.url)
const revision=version([...files,url.href,'mistvale-evolution-harbor-budget.mjs','mistvale-evolution-harbor-shield.mjs','mistvale-evolution-toll-position.mjs',
  'mistvale-evolution-pressure-hold.mjs','mistvale-evolution-detach-lanes.mjs']),tag='harbor-bank/'+revision
if(!isMainThread&&workerData===tag){
  const M=runtime()
  installKnownForts(M)
  await batch(url,tag,null,task(M,input(),frozen().model.x,reserve))
}
export const choices={
  salvo:{start:5,fire:6,span:2,gate:8,axis:0,size:2,screen:false},
  muster:{start:5,fire:7,span:2,gate:12,axis:1,size:3,screen:true}
}
const names=Object.keys(choices)
export function setup(){
  const f=frames(),lookup=new Map(f.rows.map(t=>[id(t),t.frames[0].p]))
  const tasks=Array.from({length:10},(_,j)=>design(j+33)).flatMap(g=>g.tasks)
    .filter(t=>!lookup.get(id(t)).town)
  assert.equal(tasks.length,180)
  const jobs=tasks.flatMap(t=>names.map(arm=>({t,arm,choice:{q:choices[arm]}})))
  const plan={revision,engine:environment(),frames:f.key,locked:digest(jobs),intent:frozen().seal.key,
    split:'reused training, all seats in unlimited towns, fixed pair of live reserve schedules'}
  const key=digest(plan),dir=join(home,'bank',key)
  return {key,plan,dir,jobs,lookup}
}
export function book(){
  const g=setup(),summary=get(g.dir,'summary'),rows=get(g.dir,'rows')
  assert.deepEqual(get(g.dir,'plan'),g.plan)
  assert.equal(summary.key,g.key)
  assert.equal(digest(rows),summary.hash)
  assert.deepEqual(rows.map(id),g.jobs.filter(t=>t.arm===names[0]).map(t=>id(t.t)))
  return {...g,summary,rows}
}
export async function run(verify=false,threads=3){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,plan,key,jobs,lookup}=setup(),release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const games=await batch(url,tag,jobs.map(t=>({...t,key,dir,verify})),null,threads)
    const rows=[...Map.groupBy(games,id).values()].map(([a,b])=>{
      assert.deepEqual(a.results.base,b.results.base)
      return {...a,results:{...a.results,...b.results},wins:[...a.wins,...b.wins],
        trials:{...a.trials,...b.trials},fog:lookup.get(id(a)).fog}
    })
    const rate=xs=>report(xs,['base',...names])
    const summary={key,hash:digest(rows),repairs:games.reduce((s,t)=>s+Object.values(t.trials)[0].repairs,0),
      play:rate(rows),fog:rate(rows.filter(t=>t.fog)),clear:rate(rows.filter(t=>!t.fog))}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,verify)
    console.log(JSON.stringify({key,repairs:summary.repairs,all:summary.play.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),Number(process.env.HARBOR_WORKERS||3))
