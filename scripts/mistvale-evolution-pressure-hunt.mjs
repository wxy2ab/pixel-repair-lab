// Transfer the leader recovery to other completed shared-policy losses.
// No handpicked map or side. Publish every rejected target and retry.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {panel} from './mistvale-evolution-pressure-data.mjs'
import {identify,validate} from './mistvale-evolution-pressure-raid.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-games','pressure-data',
  'pressure-raid','rendezvous-play','reactive-format','known-forts','rank-cache']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pressure-hunt/'+revision
export const dir=join(trials.dir,'leader',revision)
export function trigger(row,periods){
  if(row.results.control.win)return null
  return periods.find(p=>p.rows.some(t=>t.x.chief&&!t.x.near&&t.y.focus&&t.y.lost))?.offset??null
}
export function setup(index){
  assert.ok(Number.isInteger(index)&&index>=3)
  const db=trials.readTrial('search-'+index,'divert'),data=panel(index),tasks=[]
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(const [j,row] of db.rows.entries()){
      const offset=trigger(row,data.games[j].periods)
      if(offset===null)continue
      const t=identify(M,db.jobs[j])
      const proposal=t?.offset===offset?t.candidates[0]??null:null
      tasks.push({i:row.i,seat:row.seat,j,offset,hash:row.results.control.hash,proposal,
        plan:proposal?{offset,round:t.round,moves:t.moves,hits:t.hits,items:t.items,from:t.from}:null})
    }
  }finally{undo()}
  const plan={revision,index,book:db.summary.hash,labels:data.summary.hash,tasks}
  const key=digest(plan),folder=join(dir,'search-'+index)
  const jobs=tasks.filter(t=>t.proposal).map(t=>({t,job:db.jobs[t.j],policy:db.policy,
    key:digest([key,t]),file:join(folder,'games',t.j+'.json.gz')}))
  return {plan,key,folder,jobs}
}
export function finish(M,{job,t,policy}){
  const choose=shared(policy)
  const data=match(M,job.proof,ctx=>initial=>{
    const driver=ctx.fallback(initial,choose)
    if(initial.round!==t.plan.round)return driver
    let done=false
    return {next(v=initial){
      if(done)return {kind:'end'}
      const original=driver.next(v)
      if(original.kind!=='end')return original
      const {action}=t.proposal
      done=true
      ctx.notify({round:v.round,action,stage:'leader',opening:true})
      return action
    }}
  })
  validate(job,t.plan,t.proposal,data)
  return data
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,item=>{
    const {file,key}=item,data=finish(M,item)
    const link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{link,data})}
    return link
  })
}
export function inspect({t,job,key,file}){
  const {link,data}=packed(file)
  assert.equal(link,digest([key,data]))
  const actual=validate(job,t.plan,t.proposal,data)
  return {id:t.i+'-'+t.seat,j:t.j,link,actual,round:t.plan.round,action:t.proposal.action}
}
export async function run(index,{threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2,3].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {plan,key,folder,jobs}=setup(index)
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat?inspect(t).actual.result.win:!existsSync(t.file)
    })
    console.log(JSON.stringify({index,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(inspect)
    const summary={key,hash:digest(rows),eligible:plan.tasks.length,tried:rows.length,
      won:rows.filter(t=>t.actual.result.win).map(t=>t.id)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    if(repeat)write(folder,'verified',{key,links:rows.filter(t=>t.actual.result.win).map(t=>t.link)},existsSync(join(folder,'verified.json')))
    console.log(JSON.stringify({index,dir,...summary}))
    return {folder,rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const i of (v.index??'3,4,5,6').split(',').map(Number))await run(i,{...v,threads:Number(v.threads??2)})
}
