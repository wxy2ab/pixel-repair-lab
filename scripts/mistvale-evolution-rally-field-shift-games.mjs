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
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {batch} from './mistvale-parallel.mjs'
import {parent} from './mistvale-evolution-rally-field-origin.mjs'
import {probe,shift} from './mistvale-evolution-rally-field-shift-policy.mjs'
import {open} from './mistvale-v138-ffa.mjs'
export const previous='d3a10513ae047c0aa5ae6d9ab16c5bf71f5344b376ac608e60a732ef6554c1ff'
const source='90c5d191e6aaf4008032375e87de703128b52819563b86b21f4e8980278cd3fc'
const url=new URL(import.meta.url)
const revision=version([url.href,...['rally-field-shift-policy','rally-field-origin','rally-field-games',
  'contact-field','maneuver-stage','maneuver-policy','adaptive-driver','rendezvous-play','known-forts',
  'runtime','rank-cache'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='rally-shift-'+revision
const home=join(root,'training/mistvale/evolution')
function different(a,b){
  return ['kind','op','id','item','order','type'].some(k=>a[k]!==b[k])
}

// Select an earlier training checkpoint only if a known path gives a
// verified positive exchange. Later outcomes play no part in the trigger.
export function locate(M,job,t,state){
  const origin=parent(job,state)
  assert.equal(origin.link,t.link)
  const {trace}=origin.data,{seat,config}=job.proof.row
  const g=open(config),seen=new Set()
  let first,round,best,checks=0,count=0
  const last=Math.max(t.best.round+4,t.initial.round+5)
  try{
    for(const [n,[k,r,a]]of trace.entries()){
      if(r>last)break
      if(!seen.has(k)){const v=g.view();v.config.seed=0;M.wildUnits(v);seen.add(k)}
      if(k===seat){
        if(r!==round){round=r;first=n}
        if(r>=t.initial.round&&n>first&&trace[n-1][2].kind==='move'&&
          g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
          checks++
          const v=g.view();v.config.seed=0
          const q=probe(M,v)
          if(q&&different(a,q.craft??q.action)){
            count++
            const score=q.utility+4*(q.selected.length-1)
            if(!best||score>best.score){
              best={start:r,before:n-first,score,opportunity:q,
                prefix:{n,hash:digest(trace.slice(0,n))}}
            }
            if(q.selected.length>=2||q.utility>22||count>=7)break
          }
        }
      }
      g.act(a)
    }
  }finally{g.dispose()}
  return {id:job.id,mode:t.mode,parent:origin.link,script:t.script,actual:t.actual,checks,count,best:best??null}
}
export function setup({audit=false,locked=false}={}){
  const state=load(previous),db=hard()
  const file=name=>read(join(home,'rally-field',source,name+'.json'))
  const summary=file('summary'),snapshot=file('selection')
  assert.equal(summary.key,source)
  assert.equal(snapshot.hash,summary.selection)
  assert.equal(digest(snapshot.targets),summary.selection)
  const solved=new Set(summary.successes.map(a=>a[0]))
  const jobs=db.rows.filter(j=>!solved.has(j.id)&&state.remaining.includes(j.id)&&j.proof.row.config.victory==='eliminate')
  assert.equal(jobs.length+solved.size,21)
  const fit=frozen(),plan={revision,previous,source,sourceHash:digest(summary),fit:fit.seal.key,
    targets:jobs.map(j=>({id:j.id,seat:j.proof.row.seat,base:j.base.hash,proof:digest(j.proof)})),limit:16}
  const key=digest(plan),dir=join(home,'rally-field-shift',key)
  write(dir,'plan',plan,locked)
  const path=join(dir,'selection.json')
  let targets
  if(audit||!existsSync(path)){
    const M=runtime(),undo=installKnownForts(M)
    try{
      targets=jobs.map(job=>locate(M,job,snapshot.targets.find(z=>z.id===job.id),state))
      write(dir,'selection',{key,hash:digest(targets),targets},locked||existsSync(path))
    }finally{undo()}
  }else{
    const snap=read(path)
    targets=snap.targets
    assert.equal(snap.key,key)
    assert.equal(snap.hash,digest(targets))
  }
  return {key,plan,dir,jobs,targets}
}
export function tasks(db){
  return db.targets.filter(t=>t.best).sort((a,b)=>b.best.score-a.best.score)
    .slice(0,db.plan.limit).map(t=>{
      const {start,before,prefix}=t.best
      // The proposed action list is never part of the live controller.
      const task={id:t.id,arm:'advance',parent:t.parent,script:t.script,start,before,prefix}
      return {job:db.jobs.find(j=>j.id===t.id),task,file:join(db.dir,task.arm,t.id+'.json.gz'),key:digest([db.key,task])}
    })
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=frozen().model.x,repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,t=>{
    const log=[],{task,key,file,job}=t
    const data=match(M,job.proof,ctx=>shift(M,ctx,model,task,log))
    const link=digest([key,data,log])
    if(repeat)assert.equal(link,packed(file).link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{link,data,log})
    }
    return link
  })
}
export function inspect(t,origin){
  const {job,task,key,file}=t,{prefix}=task
  const {data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,job.proof.row.seat)
  assert.deepEqual(check(job,data),actual.result)
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash,'Original control diverged before '+job.id+' '+task.arm)
  assert.equal(data.trace[prefix.n][1],task.start)
  assert.deepEqual(data.events.filter(e=>e.stage.startsWith('shift-')).map(({offset,...e})=>e),log)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(log,t=>t.stage)).map(([k,v])=>[k,v.length]))
  const refill=log.find(e=>e.stage==='shift-refill')
  assert.deepEqual(refill.action,origin.best.opportunity.action)
  assert.deepEqual(refill.targets,origin.best.opportunity.selected)
  assert.equal(data.trace[prefix.n][0],job.proof.row.seat)
  assert.ok(log.every(e=>e.round===task.start))
  const count=counts['shift-hit']??0
  return {...task,key,link,actual,counts,count,orders:log,changed:actual.result.hash!==origin.actual.result.hash,
    rank:origin.actual.rank-actual.rank,turns:actual.survived-origin.actual.survived}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({threads=2,verify=false,repeat=false,audit=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup({audit,locked:verify||repeat}),{dir,key}=db,all=tasks(db)
  const sealed=repeat||verify||existsSync(join(dir,'summary.json'))
  const pending=all.filter(t=>!existsSync(t.file))
  if(sealed)assert.equal(pending.length,0)
  if(pending.length){
    console.log(JSON.stringify({dir,todo:pending.length}))
    await batch(url,tag+'/play',pending,null,threads)
  }
  const rows=all.map(t=>inspect(t,db.targets.find(z=>z.id===t.job.id)))
  const wins=all.filter((_,i)=>rows[i].actual.result.win)
  const again=wins.filter(t=>repeat||!existsSync(join(dir,proofName(t)+'.json')))
  if(again.length){
    assert.ok(!sealed||repeat)
    const links=await batch(url,tag+'/repeat',again,null,threads)
    for(const [i,t] of again.entries())write(dir,proofName(t),{key:t.key,link:links[i]},sealed)
  }
  for(const t of wins)assert.deepEqual(read(join(dir,proofName(t)+'.json')),{key:t.key,link:packed(t.file).link})
  const summary={key,n:rows.length,hash:digest(rows),selection:digest(db.targets),
    unique:new Set(rows.map(t=>t.actual.result.hash)).size,
    successes:rows.filter(r=>r.actual.result.win).map(r=>[r.id,r.arm,r.link]),
    eligible:db.targets.filter(t=>t.best).length,
    attacks:rows.reduce((s,r)=>s+r.count,0),attacked:rows.filter(t=>t.count>0).length,
    changed:rows.filter(t=>t.changed).length,rankUp:rows.filter(t=>t.rank>0).length,
    rankDown:rows.filter(t=>t.rank<0).length,longer:rows.filter(t=>t.turns>0).length,
    shorter:rows.filter(t=>t.turns<0).length}
  write(dir,'rows',rows,sealed)
  write(dir,'summary',summary,sealed)
  console.log(JSON.stringify(summary))
  return {db,all,rows,summary}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},audit:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??2)})
}
