// A single immutable ledger, augmented only by new sealed generations.
// Every candidate starts at turn 1. Its prefix is checked against an
// actual earlier match. All commands and failed branches are retained.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {milestones,setup as earlier} from './mistvale-evolution-expedition-games.mjs'
import {setup as previousDuel} from './mistvale-evolution-expedition-end-games.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {batch} from './mistvale-parallel.mjs'
export const previous='d3a10513ae047c0aa5ae6d9ab16c5bf71f5344b376ac608e60a732ef6554c1ff'
const url=new URL(import.meta.url)
const revision=version([url.href,...['rally-policy','expedition-end-policy','expedition-games',
  'expedition-end-games','expedition-policy','outrider-wing','outrider-column','rendezvous-play',
  'known-forts','runtime','lineup-games','adaptive-driver'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='rally-'+revision
const moduleFile=n=>'mistvale-evolution-rally-stage-'+n+'.mjs'
export function boundary(data,seat,round){
  const n=data.trace.findIndex(([k,r,a])=>k===seat&&r===round&&a.kind==='end')+1
  if(!round)return {n:0,round:0,hash:digest([])}
  assert.ok(n)
  return {n,round,hash:digest(data.trace.slice(0,n))}
}
export function setup(){
  const state=load(previous),db=hard()
  assert.deepEqual(state.ids,db.rows.map(j=>j.id))
  const jobs=db.rows.filter(j=>state.remaining.includes(j.id)&&j.proof.row.config.victory==='leaders')
  assert.deepEqual(jobs.map(z=>z.id),['3-49','6-90'])
  const targets=jobs.map(job=>{
    const {config,seat}=job.proof.row
    const late=config.races.length===4
    const from=late?previousDuel():earlier(),arm=late?'finish-4':'leg-1-1'
    const {rows,summary}=read(join(from.dir,'step-4.json'))
    assert.equal(summary.key,from.key)
    assert.equal(summary.hash,digest(rows))
    const r=rows.find(t=>t.id===job.id&&t.arm===arm)
    const {data,log,link}=packed(join(from.dir,r.arm,r.id+'.json.gz'))
    assert.equal(link,r.link)
    assert.equal(link,digest([r.key,data,log]))
    const prefix=late?r.prefix:boundary(data,seat,6)
    return {id:job.id,seat,arm,prior:from.key,role:late?'wounded':'columns',origin:r.policy,
      original:r.actual,parent:link,marks:r.marks,visits:r.visits,prefix,proof:digest(job.proof)}
  })
  const plan={previous,source:db.key,revision,targets}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/rally',key)
  return {dir,key,plan,jobs}
}
async function tasks(db,step,rows){
  const module=await import('./'+moduleFile(step))
  const source=version([moduleFile(step),...(module.files??[])])
  const items=[]
  for(const [i,t] of db.plan.targets.entries()){
    const job=db.jobs[i],history=rows.filter(r=>r.id===t.id)
    if(history.some(r=>r.actual.result.win))continue
    const choices=module.proposals(t,history,db)
    for(const [j,choice]of choices.entries()){
      const {parent=t.parent,prefix=t.prefix,origin=t.origin,spec=choice}=choice
      if(parent!==t.parent)assert.ok(history.some(r=>r.link===parent))
      const task={id:t.id,step,source,arm:'step-'+step+'-'+j,role:t.role,parent,prefix,origin,spec}
      items.push({job,task,key:digest([db.key,task]),file:join(db.dir,task.arm,t.id+'.json.gz')})
    }
  }
  return items
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat')
  const step=Number(workerData.split('/')[1])
  const {driver}=await import('./'+moduleFile(step))
  const M=runtime()
  installKnownForts(M)
  await batch(url,workerData,null,t=>{
    assert.equal(t.task.step,step)
    const log=[]
    const data=match(M,t.job.proof,ctx=>driver(M,ctx,t.task,log))
    const link=digest([t.key,data,log])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{
      assert.ok(!existsSync(t.file))
      compress(t.file,{data,log,link})
    }
    return link
  })
}
function inspect(M,{job,task,key,file}){
  const {seat}=job.proof.row,{data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  const {prefix}=task
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash)
  const {marks,visits}=milestones(M,job,data)
  const hits=visits.filter(t=>t.offset>=prefix.n)
  const last=marks.at(-1)
  const closestHP=Math.min(999,...visits.filter(v=>!last||v.offset>last.offset).map(v=>v.left))
  const cut=last&&!actual.result.win?boundary(data,seat,last.round):null
  const events=data.events.filter(t=>t.offset>=prefix.n)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(events,e=>e.stage)).map(([k,a])=>[k,a.length]))
  return {...task,key,link,actual,marks,visits,hits,closestHP,cut,counts}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({until,threads=2,verify=false,repeat=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{dir,key,plan}=db
  let latest=0
  while(existsSync(join(dir,'step-'+(latest+1)+'.json')))latest++
  until??=verify||repeat?latest:1
  assert.ok(Number.isInteger(until)&&until>0&&until<=10)
  const locked=verify||repeat,all=[],rows=[]
  write(dir,'plan',plan,locked)
  const M=runtime(),undo=installKnownForts(M)
  let parent=key,summary
  try{
    for(let step=1;step<=until;step++){
      const items=await tasks(db,step,rows),name='step-'+step,sealed=locked||existsSync(join(dir,name+'.json'))
      assert.ok(items.length&&all.length+items.length<=90)
      const pending=items.filter(t=>!existsSync(t.file))
      if(sealed)assert.equal(pending.length,0)
      if(pending.length){
        console.log(JSON.stringify({dir,step,todo:pending.length}))
        await batch(url,tag+'/'+step+'/play',pending,null,threads)
      }
      const stage=items.map(t=>inspect(M,t)),wins=items.filter((_,j)=>stage[j].actual.result.win)
      const again=wins.filter(t=>repeat||!existsSync(join(dir,proofName(t)+'.json')))
      if(again.length){
        assert.ok(!sealed||repeat)
        const links=await batch(url,tag+'/'+step+'/repeat',again,null,threads)
        for(const [i,t]of again.entries())write(dir,proofName(t),{key:t.key,link:links[i]},sealed)
      }
      for(const t of wins)assert.deepEqual(read(join(dir,proofName(t)+'.json')),{key:t.key,link:packed(t.file).link})
      all.push(...items)
      rows.push(...stage)
      summary={key,step,parent,n:rows.length,hash:digest(rows),unique:new Set(rows.map(r=>r.actual.result.hash)).size,
        successes:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm,r.link]),
        counts:plan.targets.map(t=>{
          const a=rows.filter(r=>r.id===t.id)
          return [t.id,a.length,a.filter(r=>r.actual.result.win).length,Math.max(...a.map(r=>r.marks.length)),
            Math.min(...a.filter(r=>r.marks.length===db.jobs.find(j=>j.id===t.id).proof.row.config.races.length-2).map(r=>r.closestHP),999)]
        })}
      write(dir,name,{rows,summary},sealed)
      if(!sealed||step===until)console.log(JSON.stringify(summary))
      parent=digest(summary)
    }
    return {db,all,rows,summary}
  }finally{undo()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},until:{type:'string'},threads:{type:'string'}}})
  await run({...v,until:v.until?Number(v.until):undefined,threads:Number(v.threads??2)})
}
