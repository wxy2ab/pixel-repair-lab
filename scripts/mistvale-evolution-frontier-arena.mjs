// Fresh development boards. The frozen controller has no access to either
// controls or outcomes. Reuse the exact self-play game only on leader maps
// where the deployment controller is disabled for all players by rule.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {setup,indices,control,home,match,inspect,load,run as controls} from './mistvale-evolution-frontier-arena-control.mjs'
import {frontier} from './mistvale-evolution-frontier-policy.mjs'
import {variants} from './mistvale-evolution-frontier-games.mjs'
import {check} from './mistvale-evolution-rendezvous-play.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['frontier-arena-control','frontier-policy',
  'frontier-games','campaign-stats','rendezvous-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='frontier-arena/'+revision
export const folder=join(home,'reserve',revision)
export function prepare(worker=false){
  const prior=read(join(home,'manifest.json')),envs=indices.map(i=>setup(i,worker))
  assert.deepEqual(prior.candidate,variants.reserve)
  assert.deepEqual(prior.keys,envs.map(t=>t.key))
  const plan={revision,source:digest(prior),policy:prior.candidate,keys:prior.keys,
    reuse:'leaders only, independently replay first one per player count and block'}
  const id=digest(plan)
  const jobs=envs.flatMap(e=>{
    const audit=new Set()
    return e.jobs.map(({task,j})=>{
      const {config,terrain}=e.input.load(task).row
      if(!worker)assert.equal(prior.maps.find(t=>t.i===task.i).terrain,terrain)
      const applied=config.victory==='eliminate',count=config.races.length
      assert.ok(applied||config.victory==='leaders')
      const repeat=applied||!audit.has(count)
      if(!applied)audit.add(count)
      const file=join(folder,'games',task.i+'-'+task.seat+'.json.gz')
      return {index:e.index,j,task,applied,repeat,file,key:digest([id,e.key,task])}
    })
  })
  assert.equal(jobs.length,216)
  assert.equal(jobs.filter(t=>!t.applied&&t.repeat).length,6)
  return {id,plan,jobs,envs}
}
if(workerData?.startsWith?.(tag)){
  const db=prepare(true),M=runtime(),repeat=workerData.endsWith('/repeat')
  assert.equal(workerData,tag+db.id+(repeat?'/repeat':'/run'))
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,j=>{
    const t=db.jobs[j],env=db.envs.find(e=>e.index===t.index)
    assert.ok(t.repeat)
    const proof=env.input.load(t.task)
    const data=match(M,proof,env.weights.policy,ctx=>frontier(M,{fallback:control(ctx),notify:ctx.notify},db.plan.policy))
    inspect(proof,data)
    const link=digest([t.key,proof,data])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data})}
    return link
  })
}
export function summarize(db,verify){
  const rows=db.jobs.map(t=>{
    const env=db.envs.find(e=>e.index===t.index)
    const {proof,data:base,row}=load(env,env.jobs[t.j])
    let trial=row.shared,trace=row.link,changes=0,first=null
    if(t.repeat){
      const {data,link}=packed(t.file)
      assert.equal(link,digest([t.key,proof,data]))
      trace=link
      trial=inspect(proof,data)
      assert.deepEqual(check({proof,base},data),trial)
      changes=data.events.length
      if(!t.applied)assert.equal(changes,0)
      if(changes){
        const e=data.events[0]
        assert.deepEqual(base.trace[e.offset],[t.task.seat,e.round,e.original])
        first={round:e.round,role:e.role,original:e.original,action:e.action}
      }
    }else assert.equal(proof.row.config.victory,'leaders')
    return {...t.task,terrain:row.terrain,applied:t.applied,replayed:t.repeat,base:row.link,
      trace,first,changes,results:{shared:row.shared,frontier:trial}}
  })
  const scoring=a=>report(a,['shared','frontier'])
  const flips=rows.filter(t=>t.results.shared.win!==t.results.frontier.win).map(r=>r.i+'/'+r.seat)
  const summary={id:db.id,hash:digest(rows),flips,played:rows.filter(t=>t.replayed).length,
    full:scoring(rows),eliminate:scoring(rows.filter(t=>t.applied))}
  write(folder,'rows',rows,verify)
  write(folder,'summary',summary,verify)
  return summary
}
export async function run({threads=2,verify=false,repeat=false,playOnly=false}={}){
  assert.ok([1,2,3,4].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=prepare(),locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',db.plan,locked)
    const flips=repeat?new Set(summarize(db,true).flips):null
    const todo=db.jobs.map((t,j)=>({...t,n:j})).filter(t=>{
      if(!t.repeat)return false
      if(locked)assert.ok(existsSync(t.file))
      return repeat?flips.has(t.task.i+'/'+t.task.seat):!existsSync(t.file)
    }).sort((a,b)=>b.task.players-a.task.players)
    console.log(JSON.stringify({folder,id:db.id,games:todo.length}))
    if(todo.length)await batch(url,tag+db.id+(repeat?'/repeat':'/run'),todo.map(t=>t.n),null,threads)
    if(playOnly)return
    await controls({verify:true})
    const summary=summarize(db,locked)
    if(repeat)write(folder,'verified',{hash:summary.hash,flips:summary.flips},existsSync(join(folder,'verified.json')))
    console.log(JSON.stringify({played:summary.played,all:summary.full.all,eliminate:summary.eliminate.all}))
    return summary
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'},playOnly:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
