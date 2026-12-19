// Fixed training seats. Rebuild the exact parent commands from the
// policies, then change the final duel starting at the next own turn.
// One process, no parallel workers, no fast simulation or rank cache.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setPriority,constants} from 'node:os'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {setup as predecessor,milestones,previous} from './mistvale-evolution-expedition-games.mjs'
import {endgame} from './mistvale-evolution-expedition-end-policy.mjs'

const revision=version([import.meta.url,'mistvale-evolution-expedition-end-policy.mjs',
  'mistvale-evolution-expedition-games.mjs'])
export function setup(){
  const from=predecessor()
  const {rows,summary}=read(join(from.dir,'step-4.json'))
  assert.equal(summary.hash,'29e39433bebefa08f33f509166e16294fba2744ad1e7700e96fcca19cb06d302')
  assert.equal(summary.key,from.key)
  assert.equal(digest(rows),summary.hash)
  const jobs=from.jobs.filter(j=>!rows.some(t=>t.id===j.id&&t.actual.result.win))
  const targets=jobs.map(job=>{
    const {seat,config}=job.proof.row
    const r=rows.filter(t=>t.id===job.id&&t.cut&&t.marks.length===config.races.length-2)
      .sort((a,b)=>a.closestHP-b.closestHP||a.cut.round-b.cut.round||b.actual.survived-a.actual.survived)[0]
    const {data,log,link}=packed(join(from.dir,r.arm,r.id+'.json.gz'))
    assert.equal(link,r.link)
    assert.equal(link,digest([r.key,data,log]))
    assert.equal(r.cut.hash,digest(data.trace.slice(0,r.cut.n)))
    const first=r.policy.filter(t=>t.start<=r.cut.round)
    return {id:r.id,seat,arm:r.arm,parent:link,cut:r.cut,marks:r.marks,original:r.actual,closestHP:r.closestHP,first}
  })
  assert.equal(targets.length,4)
  const plan={revision,previous,prior:from.key,source:summary.hash,targets}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/expedition-end',key)
  return {key,plan,dir,jobs}
}
export function spec(start,index,parent){
  const base={start,stop:start+23,stock:4,launch:start+5,size:16,bows:10,keep:0,bowFirst:false,
    home:true,mark:true,tonic:false,position:.35,risk:.22,safety:1,gate:10,wait:true,axis:0}
  const early=[
    {},{stock:3,launch:start+3,tonic:true,bowFirst:true,safety:2,gate:0,axis:2},
    {stock:7,launch:start+10,home:false,safety:0,gate:0,keep:5,tonic:true},
    {stock:2,launch:start+1,gate:12,axis:-3,safety:3,bowFirst:true,risk:.8},
    {stock:5,launch:start+5,gate:0,axis:-2,safety:2,tonic:true,risk:0},
    {stock:6,launch:start+7,gate:13,axis:3,safety:0,position:1.4,tonic:true,mark:false}]
  if(index<early.length)return {...base,...early[index]}
  const p=parent.policy.spec
  if(index===6)return {...p,mark:!p.mark,position:p.position+.01}
  if(index===7)return {...p,risk:p.risk<.35?.95:.05,position:-.55,tonic:!p.tonic}
  throw Error('Unknown duel menu')
}
export function tasks(db,step,rows){
  const items=[]
  const batch=[[0,1],[2,3],[4,5],[6,7]][step-1]
  for(const index of batch)for(const [j,t] of db.plan.targets.entries()){
    const best=index>=6?rows.filter(r=>r.id===t.id)
      .sort((a,b)=>Number(b.actual.result.win)-Number(a.actual.result.win)||a.closestHP-b.closestHP||
        b.actual.survived-a.actual.survived||a.actual.result.losses-b.actual.result.losses)[0]:null
    const policy={first:t.first,spec:spec(t.cut.round+1,index,best)}
    const task={id:t.id,step,arm:'finish-'+index,policy,parent:t.parent,prefix:t.cut,mutation:best?.link??null}
    items.push({job:db.jobs[j],task,key:digest([db.key,task]),file:join(db.dir,task.arm,t.id+'.json.gz')})
  }
  return items
}
function play(M,{job,task,key}){
  const log=[]
  const data=match(M,job.proof,ctx=>endgame(M,ctx,task.policy,log))
  return {data,log,link:digest([key,data,log])}
}
function inspect(M,t,original){
  const {job,task,key,file}=t,{seat}=job.proof.row
  const {data,log,link}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  const {prefix}=task
  assert.equal(digest(data.trace.slice(0,prefix.n)),prefix.hash)
  assert.deepEqual(data.trace[prefix.n-1],[seat,prefix.round,{kind:'end'}])
  const {marks,visits}=milestones(M,job,data)
  assert.deepEqual(marks.filter(z=>z.offset<prefix.n),original.marks)
  const hits=visits.filter(t=>t.offset>=prefix.n)
  const closestHP=Math.min(999,...hits.map(t=>t.left))
  const events=data.events.filter(e=>e.offset>=prefix.n)
  const counts=Object.fromEntries(Object.entries(Object.groupBy(events,e=>e.stage)).map(([k,a])=>[k,a.length]))
  return {...task,key,link,actual,marks,visits,hits,closestHP,counts,changed:actual.result.hash!==original.original.result.hash}
}
const proofName=t=>'proof-'+t.task.arm+'-'+t.task.id
export async function run({until,verify=false,repeat=false}={}){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(),{dir,key,plan}=db
  let latest=0
  while(existsSync(join(dir,'step-'+(latest+1)+'.json')))latest++
  until??=verify||repeat?latest:1
  assert.ok(Number.isInteger(until)&&until>0&&until<=4)
  const all=[],rows=[]
  const locked=verify||repeat
  write(dir,'plan',plan,locked)
  let parent=key,summary
  const M=runtime(),undo=installKnownForts(M)
  try{
    for(let step=1;step<=until;step++){
      const items=tasks(db,step,rows),name='step-'+step
      const sealed=locked||existsSync(join(dir,name+'.json'))
      for(const t of items){
        if(!existsSync(t.file)){
          assert.ok(!sealed)
          const record=play(M,t)
          compress(t.file,record)
        }
        const r=inspect(M,t,plan.targets.find(o=>o.id===t.task.id))
        if(r.actual.result.win){
          const receipt={key:t.key,link:r.link}
          if(repeat||!existsSync(join(dir,proofName(t)+'.json'))){
            assert.ok(repeat||!sealed)
            assert.equal(play(M,t).link,r.link)
            write(dir,proofName(t),receipt,sealed)
          }
          assert.deepEqual(read(join(dir,proofName(t)+'.json')),receipt)
        }
        if(!sealed)console.log(t.task.id,t.task.arm,r.closestHP,r.actual.survived,r.actual.result.win)
        all.push(t)
        rows.push(r)
      }
      summary={key,step,parent,n:rows.length,hash:digest(rows),unique:new Set(rows.map(r=>r.actual.result.hash)).size,
        successes:rows.filter(t=>t.actual.result.win).map(t=>[t.id,t.arm,t.link]),
        changed:rows.filter(t=>t.changed).length,hit:rows.filter(t=>t.hits.length).length,
        best:plan.targets.map(t=>{
          const trials=rows.filter(z=>z.id===t.id)
          return [t.id,t.closestHP,Math.min(...trials.map(z=>z.closestHP)),t.original.survived,
            Math.max(...trials.map(z=>z.actual.survived))]
        })}
      write(dir,name,{summary,rows},sealed)
      parent=digest(summary)
      if(!sealed||step===until)console.log(JSON.stringify(summary))
    }
    return {db,all,rows,parent,summary}
  }finally{undo()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const {values:v}=parseArgs({options:{until:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,until:v.until?Number(v.until):undefined})
}
