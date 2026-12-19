import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {run as garrison,best,inspect} from './mistvale-evolution-bastion-garrison.mjs'
import {relief} from './mistvale-evolution-bastion-relief.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-evolution-bastion-relief.mjs',
  'mistvale-evolution-bastion-garrison.mjs','mistvale-evolution-joint-boost.mjs'])
const tag='bastion-hold/'+revision
export function play(M,job,policy){
  const log=[]
  const data=match(M,job.proof,ctx=>relief(M,ctx,policy,log))
  check(job,data)
  return {data,log}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({file,job,policy,key})=>{
    const {data,log}=play(M,job,policy),link=digest([key,data,log])
    if(repeat)assert.equal(link,packed(file).link)
    else{assert.ok(!existsSync(file));compress(file,{data,log,link})}
    return link
  })
}
const choices=['refill','plain','reserve','project','freeze','supply','march']
export function next(rows,step){
  if(step===1)return [...choices.map(s=>[s]),['reserve','reserve'],['project','project'],['plain','plain']]
  const used=new Set(rows.map(t=>digest(t.policy.step))),arr=[]
  const left=[...rows],leaders=[]
  while(left.length&&leaders.length<5){
    const t=best(left)
    left.splice(left.indexOf(t),1)
    if(!leaders.some(a=>a.actual.result.hash===t.actual.result.hash))leaders.push(t)
  }
  for(let j=0;j<choices.length*leaders.length&&arr.length<9;j++){
    const p=leaders[j%leaders.length]
    const arr2=[...p.policy.step,choices[(Math.floor(j/leaders.length)+step+1)%choices.length]]
    if(used.has(digest(arr2)))continue
    used.add(digest(arr2))
    arr.push(arr2)
  }
  return arr
}
export async function run({until=1,verify=false,repeat=false,threads=2}={}){
  assert.ok([1,2,3].includes(until)&&[1,2].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const last=await garrison({until:3,verify:true})
  const prior=best(last.rows.filter(t=>t.id==='1-92'))
  const source=last.all.find(t=>t.task.id===prior.id&&t.task.index===prior.index)
  const {job}=source,{data}=packed(source.file)
  const plan={revision,parent:last.parent,source:prior.link,old:prior.actual,policy:prior.policy,id:prior.id}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/bastion-hold',key)
  const end=data.trace.findIndex(([k,r,a])=>k===job.proof.row.seat&&r===prior.policy.stop&&a.kind==='end')+1
  assert.ok(end>0)
  write(dir,'plan',plan,verify||repeat)
  const all=[],rows=[]
  let parent=key
  console.log(JSON.stringify({dir}))
  for(let k=1;k<=until;k++){
    const jobs=next(rows,k).map((step,j)=>{
      const index=rows.length+j,policy={policy:prior.policy,step}
      const ancestor=rows.find(t=>digest(t.policy.step)===digest(step.slice(0,-1)))
      const task={id:prior.id,index,step:k,policy,parent:ancestor?.link??prior.link}
      return {job,policy,task,key:digest([key,task]),file:join(dir,'games',prior.id+'-'+index+'.json.gz')}
    })
    const locked=verify||repeat||existsSync(join(dir,'round-'+k+'.json'))
    const queue=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat?inspect(t).actual.result.win:!existsSync(t.file)
    })
    if(queue.length)await batch(url,tag+(repeat?'/repeat':'/run'),queue,null,threads)
    for(const t of jobs){
      const value=inspect(t)
      const played=packed(t.file).data
      assert.deepEqual(played.trace.slice(0,end),data.trace.slice(0,end))
      all.push(t)
      rows.push(value)
    }
    const report={n:rows.length,won:rows.filter(t=>t.actual.result.win).map(t=>t.index),survived:best(rows).actual.survived,
      distinct:new Set(rows.map(t=>t.actual.result.hash)).size}
    const book={parent,step:k,report,rows}
    write(dir,'round-'+k,book,locked)
    parent=digest(book)
    console.log(JSON.stringify(report))
  }
  if(repeat)write(dir,'repeat-'+until,{parent,wins:rows.filter(t=>t.actual.result.win).map(t=>t.link)})
  return {db:{dir,key,jobs:[job]},all,rows,parent}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,until:Number(v.until??1),threads:Number(v.threads??2)})
}
