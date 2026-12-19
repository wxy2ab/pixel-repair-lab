// Targeted replay of the archived hard failures. Try an alternate
// destination, a shield following a rear unit, then another change
// on the altered game. A tied or worse first change remains expandable.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {root,version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {source} from './mistvale-evolution-lineage-games.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {frozen} from './mistvale-evolution-pressure-fit.mjs'
import {plans,tickets,rerun,verify} from './mistvale-evolution-pressure-rescue.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-rescue','pressure-fit',
  'pressure-policy','pressure','contact-field','lineage-games','lineup-games','rendezvous-play',
  'known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='pressure-retry/'+revision
export function setup(){
  const db=source(),{key:forecast}=frozen(),plan={revision,source:db.key,forecast,
    tasks:db.records.map(t=>t.task)}
  const key=digest(plan),folder=join(root,'training/mistvale/evolution/pressure-hard',key)
  const jobs=db.records.map(({job,task})=>({job,key:digest([key,task]),file:join(folder,'games',task.id+'.json.gz')}))
  return {plan,key,folder,jobs}
}
export function answer(rows,edit){
  const t=rows.find(t=>t.id===edit.target.id&&t.round===edit.round)
  const guard=rows.find(t=>t.id===edit.action.id&&t.round===edit.round)
  return {hits:t?.hits??0,ranged:t?.ranged.length??0,guardHits:guard?.hits??0,
    directCover:!!t?.ranged.some(p=>p.guards.includes(edit.action.id))}
}
export function solve(M,job,model){
  const search=plans(M,job,job.base,model)
  const attempts=[]
  function tryOne(parent,edit,mode){
    if(!edit)return
    const data=rerun(M,job,parent,edit)
    const reply=answer(tickets(M,job,data),edit)
    attempts.push({edit,data,reply,mode,parent:parent.hash})
  }
  for(const stage of ['interpose','divert'])tryOne(job.base,search.queue.find(t=>t.stage===stage),stage)
  const first=attempts[0]
  if(first){
    const later=plans(M,job,first.data,model,first.edit.offset).queue
      .filter(t=>t.round>first.edit.round&&t.round<=first.edit.round+4)
    tryOne(first.data,later[0],'extend')
  }
  return {sites:search.rows.length,options:search.queue.length,attempts}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat'),{model}=frozen()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({job,key,file})=>{
    const data=solve(M,job,model),link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{data,link})
    }
    return link
  })
}
export function unpack({job,key,file}){
  const {data,link}=packed(file)
  assert.equal(link,digest([key,data]))
  const {seat}=job.proof.row
  const original=outcome(job.base,seat)
  assert.equal(original.result.win,false)
  const attempts=data.attempts.map((a,j)=>{
    const {mode,edit,reply}=a
    const parent=mode==='extend'?data.attempts[0].data:job.base
    assert.equal(a.parent,parent.hash)
    assert.ok(mode==='extend'?j!==0&&edit.round>data.attempts[0].edit.round:mode===edit.stage)
    const actual=verify(job,parent,edit,a.data)
    return {mode,edit,reply,actual,parent:outcome(parent,seat)}
  })
  assert.equal(new Set(attempts.map(t=>t.actual.result.hash)).size,attempts.length)
  return {id:job.id,original,sites:data.sites,options:data.options,link,attempts}
}
export function summarize(rows){
  const modes={}
  for(const mode of ['interpose','divert','extend']){
    const a=rows.flatMap(r=>r.attempts.filter(t=>t.mode===mode).map(t=>({...t,id:r.id})))
    const sum=f=>a.reduce((n,t)=>n+Number(f(t)),0)
    modes[mode]={count:a.length,won:a.filter(t=>t.actual.result.win).map(t=>t.id),
      up:sum(t=>t.actual.rank<t.parent.rank),down:sum(t=>t.actual.rank>t.parent.rank),
      oldHits:sum(t=>t.edit.target.hits),newHits:sum(t=>t.reply.hits),
      afterFire:sum(t=>t.edit.target.fired),directCover:sum(t=>t.reply.directCover)}
  }
  return {hash:digest(rows),count:rows.length,modes,
    recovered:rows.filter(r=>r.attempts.some(t=>t.actual.result.win)).map(t=>t.id),
    none:rows.filter(r=>!r.attempts.length).map(t=>t.id)}
}
export async function run({threads=2,repeat=false,verify=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=3)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {key,plan,folder,jobs}=setup()
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat?unpack(t).attempts.some(a=>a.actual.result.win):!existsSync(t.file)
    })
    console.log(JSON.stringify({folder,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(unpack),summary={key,...summarize(rows)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify(summary))
    return {rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
