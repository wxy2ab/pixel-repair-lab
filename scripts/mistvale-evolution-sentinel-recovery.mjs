// Reuse the observed point of contact only to schedule offline forks.
// All execution within a fork uses the current player's ordinary view.
// Test the same plan twice, then extend a complete winning or losing prefix.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {relief} from './mistvale-evolution-bastion-relief.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['bastion-policy','bastion-muster','bastion-garrison','bastion-relief','joint-boost','contact-field',
    'rendezvous-play','known-forts','rank-cache','duty-hard','lineup-games','adaptive-driver','runtime']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='sentinel-recovery/'+revision
export const previous='e971fd91c84cc3a3e2e770e11f5162de6ec772aea9dce3c94d816e2bc35614ab'
export function contact(M,job){
  const {config,seat}=job.proof.row,g=open(config)
  try{
    assert.equal(g.s.rng>>>0,job.base.combat)
    const lord=g.s.units.find(t=>t.side===seat&&t.type==='leader')
    let turn=0
    for(const [k,r,a] of job.base.trace){
      if(k===seat&&a.kind==='end')turn=r
      if(k!==seat&&a.target===lord.id&&(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'))return turn
    }
    return null
  }finally{g.dispose()}
}
export function setup(){
  const prior=load(previous),db=hard(),M=runtime()
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const records=db.rows.filter(t=>prior.remaining.includes(t.id))
  const targets=records.map(job=>{
    const {seat,config}=job.proof.row,round=contact(M,job)
    assert.ok(round>=9)
    return {id:job.id,seat,victory:config.victory,round,proof:digest(job.proof),hash:job.base.hash,
      original:outcome(job.base,seat)}
  })
  const plan={revision,previous,source:db.key,targets}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/sentinel-recovery',key)
  return {plan,key,dir,records}
}
export function schedule(stop){
  return {start:stop-3,stop,force:12,wait:1,gear:true,guard:30,fast:0,dx:2,dy:0,arrows:3}
}
export function sortResults(a,b){
  const x=a.actual,y=b.actual
  return Number(y.result.win)-Number(x.result.win)||
    (x.result.win?x.result.rounds-y.result.rounds:x.rank-y.rank||y.survived-x.survived)||
    x.result.losses-y.result.losses||a.arm.localeCompare(b.arm,'en')
}
export function jobsFor(db,step,rows){
  return db.plan.targets.flatMap((t,j)=>{
    const job=db.records[j]
    const make=(arm,policy,extra,parent=null)=>{
      const task={id:t.id,step,arm,policy,extra,parent:parent?.link??null}
      return {job,task,key:digest([db.key,task]),file:join(db.dir,arm,t.id+'.json.gz')}
    }
    if(step===1)return [make('contact',schedule(t.round),[]),make('early',schedule(8),[])]
    const parents=rows.filter(r=>r.id===t.id).sort(sortResults)
    const p=parents.find(r=>r.completed&&r.actual.survived>r.policy.stop)
    if(!p)return []
    const suffix=step===2?'plain':(p.extra.includes('plain')?'reserve':'project')
    return [make('follow-'+step,p.policy,[...p.extra,suffix],p)]
  })
}
function finish(M,{job,task}){
  const log=[]
  const data=match(M,job.proof,ctx=>relief(M,ctx,{policy:task.policy,step:task.extra},log))
  check(job,data)
  return {data,log}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const {data,log}=finish(M,t),link=digest([t.key,data,log])
    if(repeat)assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data,log})}
    return link
  })
}
export function inspect(t,parents){
  const {task,job}=t,{data,log,link}=packed(t.file)
  assert.equal(link,digest([t.key,data,log]))
  const {seat}=job.proof.row,actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(data.events[0]?.round,task.policy.start)
  if(task.parent){
    const parent=parents.get(task.parent)
    assert.ok(parent)
    const prior=packed(parent.file).data
    const last=task.policy.stop+task.extra.length-1
    const end=prior.trace.findIndex(([k,r,a])=>k===seat&&r===last&&a.kind==='end')
    assert.ok(end>=0)
    assert.deepEqual(prior.trace.slice(0,end+1),data.trace.slice(0,end+1))
  }
  const completed=data.trace.some(([k,r,a])=>k===seat&&r===task.policy.stop+task.extra.length&&a.kind==='end')
  return {...task,link,actual,completed,log,recruits:data.events.filter(e=>e.action.kind==='recruit').length,
    moved:new Set(log.flatMap(l=>l.moved)).size,orders:data.events.length}
}
export async function run({threads=2,until=2,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok([1,2,3].includes(until)&&[1,2,3,4].includes(threads))
  const db=setup(),{dir,plan,key}=db,rows=[],all=[],parents=new Map()
  const release=verify||repeat?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,repeat||verify)
    let parent=key
    for(let k=1;k<=until;k++){
      const tasks=jobsFor(db,k,rows),name='step-'+k
      const sealed=verify||repeat||existsSync(join(dir,name+'.json'))
      const todo=tasks.filter(t=>{
        if(sealed)assert.ok(existsSync(t.file))
        if(!existsSync(t.file))return true
        return repeat&&inspect(t,parents).actual.result.win
      })
      console.log(JSON.stringify({dir,k,todo:todo.length}))
      if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
      for(const t of tasks){
        const row=inspect(t,parents)
        parents.set(row.link,t)
        rows.push(row);all.push(t)
      }
      const summary={n:rows.length,unique:new Set(rows.map(r=>r.actual.result.hash)).size,
        joint:rows.filter(r=>r.moved>1).length,won:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm])}
      const book={parent,summary,rows}
      write(dir,name,book,sealed)
      parent=digest(book)
      console.log(JSON.stringify(summary))
    }
    if(repeat)write(dir,'verified-'+until,{parent,wins:rows.filter(t=>t.actual.result.win).map(t=>t.link)},
      existsSync(join(dir,'verified-'+until+'.json')))
    return {db,all,rows,parent}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},until:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,until:Number(v.until??2),threads:Number(v.threads??2)})
}
