// Isolate the opening condition. Keep the same recruitment program,
// role ordering, two earlier observations, and five-turn command window.
// Once coordination starts, forecast-only opportunities are allowed again.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {file} from './mistvale-evolution-lineup-games.mjs'
import {portfolio} from './mistvale-evolution-lineup-portfolio.mjs'
import {source,verify,stats,run as earlier} from './mistvale-evolution-escort-games.mjs'
import {options} from './mistvale-evolution-escort.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {context} from './mistvale-evolution-joint-search.mjs'
import {decision} from './mistvale-evolution-joint-brain.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['escort','escort-games','lineup-portfolio','joint-brain',
  'joint-search','joint-policy','joint-orders','rendezvous-play','rendezvous-sight'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='escort-contact/'+revision
export function waitForContact(x,start){
  return start===null&&!x.nearby&&!x.pressure
}
export function contact(M,ctx,model,opening){
  const memory={}
  let history=[],turn=0,start=null
  return v=>{
    turn++
    if(turn>24&&start===null||start!==null&&turn-start>=5)return ctx.fallback(v)
    const scene=turn<=5?null:context(M,v,history,model)
    history=[...history.slice(-1),sighting(M,v)]
    if(!scene)return opening(v)
    if(waitForContact(scene.x,start))return ctx.fallback(v)
    const step=start===null?0:turn-start
    const proposals=options(scene.x,step)
    if(!proposals.length)return ctx.fallback(v)
    let mode
    const z=scene.forecast.zones[0]
    const target={own:z.own,foe:z.foe,side:z.side,step:z.step,chance:scene.x.chance}
    const player={memory,fallback:ctx.fallback,notify:e=>{
      start??=turn
      ctx.notify({...e,mode,turn,step,escort:true,forecast:target,
        visible:scene.x.foes,nearby:scene.x.nearby,pressure:scene.x.pressure})
    }}
    return decision(M,v,player,model,scene,proposals,t=>{mode=t.mode})
  }
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=loadModel()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,opening,key,path})=>{
    const data=match(M,job.proof,ctx=>contact(M,ctx,model,portfolio(M,ctx,opening.model)))
    const link=digest([key,data])
    if(repeat)assert.equal(link,packed(path).link)
    else{assert.ok(!existsSync(path));compress(path,{link,data})}
    return link
  })
}
export function compare(old,current){
  assert.equal(old.length,current.length)
  let changed=0,delayed=0,missed=0,same=0,better=0,worse=0
  for(const [i,t] of current.entries()){
    const p=old[i]
    assert.deepEqual([p.id,p.mode,p.prior],[t.id,t.mode,t.prior])
    changed+=+(p.actual.result.hash!==t.actual.result.hash)
    if(t.start!==null){
      assert.ok(p.start!==null&&p.start<=t.start)
      if(p.start===t.start){
        assert.equal(p.actual.result.hash,t.actual.result.hash)
        same++
      }else delayed++
    }else if(p.start!==null)missed++
    better+=+(t.actual.rank<p.actual.rank)
    worse+=+(t.actual.rank>p.actual.rank)
  }
  return {changed,delayed,missed,same,better,worse}
}
export async function run({threads=2,verify:locked=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=4)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const initial=source()
  const ids=initial.plan.tasks.flatMap((t,j)=>t.mode==='portfolio'?[j]:[])
  const records=ids.map(i=>initial.records[i])
  const plan={revision,source:initial.key,tasks:ids.map(i=>initial.plan.tasks[i])}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/escort-contact',key)
  const sealed=locked||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const jobs=plan.tasks.map((t,j)=>({j,key:digest([key,t]),path:file(dir,t)}))
    const inspect=({j,key,path})=>{
      const {link,data}=packed(path)
      assert.equal(link,digest([key,data]))
      const row=verify(records[j],data)
      const first=data.events.find(e=>e.escort)
      if(first)assert.ok(first.nearby||first.pressure)
      return {...row,link}
    }
    const queue=jobs.filter(j=>{
      if(sealed)assert.ok(existsSync(j.path))
      return !existsSync(j.path)||repeat&&inspect(j).actual.result.win
    }).map(t=>({...t,job:records[t.j].job,opening:records[t.j].opening}))
    console.log(JSON.stringify({dir,todo:queue.length,repeat}))
    if(queue.length)await batch(url,tag+(repeat?'/repeat':'/run'),queue,null,threads)
    const rows=jobs.map(inspect)
    const summary={key,hash:digest(rows),control:stats(rows)}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {dir,key,rows,records,plan,summary}
  }finally{release()}
}
export async function pair(verify=false){
  const a=await earlier({verify:true}),b=await run({verify:true})
  assert.equal(b.plan.source,a.key)
  const previous=a.rows.filter(t=>t.mode==='portfolio')
  const result={source:a.summary.hash,current:b.summary.hash,...compare(previous,b.rows)}
  write(b.dir,'pair',result,verify)
  console.log(JSON.stringify(result))
  return result
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},pair:{type:'boolean'},
    repeat:{type:'boolean'},verify:{type:'boolean'}}})
  if(v.pair)await pair(v.verify)
  else await run({...v,threads:Number(v.threads??2)})
}
