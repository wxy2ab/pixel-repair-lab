// Replay exactly the same shield intervention, then preserve the pair
// until the end of this turn. Never deduct real movement or suppress fire.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {reserve,accepts} from './mistvale-evolution-pressure-hold.mjs'
import {tickets,verify} from './mistvale-evolution-pressure-rescue.mjs'
import {examine,count} from './mistvale-evolution-pressure-lines.mjs'
import {setup,answer,unpack} from './mistvale-evolution-pressure-hard.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-hard','pressure-hold',
  'pressure-rescue','pressure-lines','lineup-games','rendezvous-play','known-forts','rank-cache']
  .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pressure-pair/'+revision
export function preserve(M,ctx,edit,step,log){
  let n=0
  const ids=[edit.action.id,edit.target.id]
  const project=v=>ids.reduce((s,id)=>reserve(s,{id,round:edit.round}),v)
  return initial=>{
    let driver=ctx.fallback(initial),standing=false
    return {next(s=initial){
      const v=standing?project(s):s
      driver??=ctx.fallback(v)
      const a=driver.next(v)
      if(n++===step){
        assert.equal(s.round,edit.round)
        assert.deepEqual(a,edit.original)
        const {action,stage,round}=edit
        ctx.notify({action,stage,round,original:a})
        standing=true
        driver=null
        return action
      }
      if(standing&&!ids.every(id=>accepts(M,s,a,id))){
        standing=false
        driver=ctx.fallback(s)
        log.push(a??null)
        return driver.next(s)
      }
      return a
    }}
  }
}
function game(M,job,edit){
  const {seat}=job.proof.row,log=[]
  const step=job.base.trace.slice(0,edit.offset).filter(([k])=>seat===k).length
  const data=match(M,job.proof,ctx=>preserve(M,ctx,edit,step,log))
  verify(job,job.base,edit,data)
  const reply=answer(tickets(M,job,data),edit)
  const line=examine(M,job,{edit,data,reply})
  return {data,log,reply,line}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,edit,key,file})=>{
    const run=game(M,job,edit)
    const link=digest([key,run])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{link,run})}
    return link
  })
}
export function taskList(){
  const db=setup(),base=read(join(db.folder,'summary.json'))
  const rows=db.jobs.map(unpack)
  assert.equal(base.hash,digest(rows))
  assert.equal(base.key,db.key)
  const items=db.jobs.flatMap((j,k)=>{
    const a=packed(j.file).data.attempts.find(t=>t.mode==='interpose')
    if(!a)return []
    const t=rows[k].attempts.find(t=>t.mode==='interpose')
    return [{job:j.job,edit:a.edit,parent:t.actual,link:rows[k].link}]
  })
  const plan={revision,base:base.hash,tasks:items.map(t=>[t.job.id,t.link,digest(t.edit)])}
  const key=digest(plan),folder=join(db.folder,'pair',key)
  const jobs=items.map(t=>({...t,key:digest([key,t.link]),file:join(folder,'games',t.job.id+'.json.gz')}))
  assert.equal(items.length,base.modes.interpose.count)
  return {jobs,folder,key,plan}
}
function inspect(t){
  const {run,link}=packed(t.file),{job,parent,edit}=t
  assert.equal(link,digest([t.key,run]))
  const actual=verify(job,job.base,edit,run.data)
  assert.equal(run.line.hash,actual.result.hash)
  return {id:job.id,parent,actual,base:outcome(job.base,job.proof.row.seat),line:run.line,
    log:run.log,reply:run.reply,link}
}
export async function run({threads=2,repeat=false,verify=false}={}){
  assert.ok([1,2,3].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {jobs,folder,plan,key}=taskList()
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat?inspect(t).actual.result.win:!existsSync(t.file)
    })
    console.log(JSON.stringify({folder,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(inspect)
    const n=f=>rows.filter(f).length
    const summary={key,hash:digest(rows),...count(rows.map(t=>t.line)),released:n(t=>t.log.length),
      up:n(t=>t.actual.rank<t.parent.rank),down:n(t=>t.actual.rank>t.parent.rank),
      changed:n(t=>t.actual.result.hash!==t.parent.result.hash),
      won:rows.filter(t=>t.actual.result.win).map(t=>t.id)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
