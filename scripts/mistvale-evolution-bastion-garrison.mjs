// Iterative, two-seat training search. Each generation inherits a complete
// formation plan. A later mutation can extend an earlier failed branch.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,root,version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {checkedBook} from './mistvale-evolution-entry-archive.mjs'
import {identify} from './mistvale-evolution-pressure-raid.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {muster} from './mistvale-evolution-bastion-muster.mjs'

export const previous='cc8c64479acc47f1d55cf39cd8cc4e68c41e42c71d242d2923d58b094f321222'
const url=new URL(import.meta.url),revision=version([url.href,...['bastion-policy','bastion-muster','contact-field',
  'rendezvous-play','known-forts','rank-cache','pressure-raid','duty-hard','lineup-games',
  'adaptive-driver','runtime'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='bastion-garrison/'+revision
export const load=key=>checkedBook(key,read(join(home,'recovery',key,'summary.json')))
export function setup(){
  const prior=load(previous),db=hard()
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const jobs=db.rows.filter(t=>['1-92','2-76'].includes(t.id))
  assert.equal(jobs.length,2)
  const M=runtime(),undo=installKnownForts(M)
  try{
    const targets=jobs.map(job=>{
      assert.ok(prior.remaining.includes(job.id))
      const {offset,round,actor,leader,items,hits,from,ray}=identify(M,job)
      const {seat,config}=job.proof.row
      assert.equal(config.victory,'leaders')
      return {id:job.id,proof:digest(job.proof),base:job.base.hash,seat,offset,round,actor,leader,items,hits,from,ray}
    })
    const plan={previous,revision,source:db.key,targets},key=digest(plan)
    return {plan,key,jobs,dir:join(root,'training/mistvale/evolution/bastion-garrison',key)}
  }finally{undo()}
}


export function initial(round){
  const spec={start:round-3,stop:round,force:12,wait:1,gear:true,guard:15,fast:0,dx:0,dy:0,arrows:0}
  return [{},{start:round-2},{wait:2,force:16},{force:16,wait:2,arrows:2,fast:1},
    {arrows:3,guard:30,dx:2},{start:round-4,force:17,wait:2,dy:-2}].map(a=>({...spec,...a}))
}
const compare=(a,b)=>Number(b.actual.result.win)-Number(a.actual.result.win)||
  (a.actual.result.win?a.actual.result.rounds-b.actual.result.rounds:
    b.actual.survived-a.actual.survived||b.hits-a.hits)||
  (a.log.at(-1)?.shots??25)-(b.log.at(-1)?.shots??25)||a.index-b.index
function mutations(round,history,step){
  const parents=history.toSorted(compare).slice(0,3)
  const used=new Set(history.map(t=>digest(t.policy))),list=[]
  for(let j=0;j<48&&list.length<6;j++){
    const a=parents[j%parents.length],i=Math.floor(j/parents.length)
    const tweak=step===2?[
      {start:round-4,wait:2,force:18,arrows:1,dx:-2,dy:0},
      {start:round-3,wait:2,force:14,arrows:0,dx:0,dy:2,gear:false},
      {start:round-3,wait:1,force:12,arrows:1,dx:-3,dy:2,gear:false},
      {start:round-2,wait:1,force:12,arrows:5,guard:28,fast:1}
    ][i%4]:{start:round-(i%3)-2,wait:1+(j%2),force:12+i,guard:20,dx:j%3-1,dy:i,arrows:j%5}
    const policy={...a.policy,...tweak},key=digest(policy)
    if(used.has(key))continue
    used.add(key)
    list.push({policy,parent:a.link})
  }
  return list
}
export function play(M,job,policy){
  const log=[]
  const data=match(M,job.proof,ctx=>muster(M,ctx,policy,log))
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
export function inspect({task,job,key,file}){
  const {data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const {seat}=job.proof.row
  const actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  const hits=data.trace.filter(([k,,a])=>k===seat&&a.kind==='attack').length
  const moved=[...new Set(log.flatMap(t=>t.moved))]
  return {...task,key,link,actual,orders:data.events.length,first:data.events[0]?.offset??null,hits,moved,log}
}
export function jobsFor(db,rows,step){
  return db.plan.targets.flatMap(({round,id},j)=>{
    const history=rows.filter(t=>t.id===id)
    const proposals=step===1?initial(round).map(policy=>({policy,parent:null})):mutations(round,history,step)
    return proposals.map((option,k)=>{
      const index=history.length+k,task={id,step,index,...option}
      return {job:db.jobs[j],policy:task.policy,task,key:digest([db.key,task]),
        file:join(db.dir,'games',id+'-'+index+'.json.gz')}
    })
  })
}
export function best(rows){
  return rows.toSorted(compare)[0]
}
export async function run({until=1,threads=2,repeat=false,verify=false}={}){
  assert.ok(Number.isInteger(until)&&until>=1&&until<=3)
  assert.ok([1,2].includes(threads))
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{dir,key}=db,rows=[],all=[]
  write(dir,'plan',db.plan,verify||repeat)
  let parent=key
  console.log(JSON.stringify({dir,until}))
  for(let step=1;step<=until;step++){
    const jobs=jobsFor(db,rows,step)
    const locked=verify||repeat||existsSync(join(dir,'round-'+step+'.json'))
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      return repeat?inspect(t).actual.result.win:!existsSync(t.file)
    })
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    all.push(...jobs)
    rows.push(...jobs.map(inspect))
    const report=db.jobs.map(job=>{
      const r=rows.filter(t=>t.id===job.id),top=best(r)
      return {id:job.id,n:r.length,distinct:new Set(r.map(t=>t.actual.result.hash)).size,
        joint:r.filter(t=>t.moved.length>1).length,won:r.filter(t=>t.actual.result.win).map(t=>t.index),
        first:r.filter(t=>t.actual.result.win).map(t=>t.link)[0]??null,
        index:top.index,survived:top.actual.survived,hits:top.hits}
    })
    const book={step,parent,hash:digest(rows),report,rows}
    write(dir,'round-'+step,book,locked)
    parent=digest(book)
    if(step===until||todo.length)console.log(JSON.stringify(report))
  }
  if(repeat)write(dir,'repeat-'+until,{parent,wins:rows.filter(t=>t.actual.result.win).map(t=>t.link)})
  return {db,rows,all,parent}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{until:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,until:Number(v.until??1),threads:Number(v.threads??2)})
}
