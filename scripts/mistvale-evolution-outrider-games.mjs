import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {hard} from './mistvale-evolution-duty-hard.mjs'
import {load} from './mistvale-evolution-bastion-garrison.mjs'
import {wing} from './mistvale-evolution-outrider-wing.mjs'

export const previous='4aeb165f171e6fe55e274031997e2f470f1004e92053a55748e8b6d908caa3a7'
const revision=version([import.meta.url,...['outrider-wing','rendezvous-play','lineup-games','duty-hard',
  'adaptive-driver','runtime','known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export function source(){
  const db=hard(),prior=load(previous)
  assert.deepEqual(db.rows.map(t=>t.id),prior.ids)
  const jobs=db.rows.filter(t=>prior.remaining.includes(t.id)&&t.proof.row.config.victory==='leaders')
  assert.equal(jobs.length,10)
  const targets=jobs.map(job=>{
    const {seat,config}=job.proof.row
    return {id:job.id,seat,fog:config.fog,mode:config.mode,proof:digest(job.proof),
      original:outcome(job.base,seat),hash:job.base.hash}
  })
  return {hard:db.key,jobs,targets}
}
const base={start:1,stop:22,bows:7,keep:0,group:12,quorum:3,gate:8,axis:0,mode:'near',ranged:false,sanctum:false}
export const arms={wave:base,harry:{...base,bows:5,group:7,quorum:1,gate:0,axis:1,mode:'danger',ranged:true,sanctum:true},
  flank:{...base,start:4,bows:6,group:10,quorum:4,gate:10,axis:-2,mode:'flank',ranged:true,sanctum:true}}

export function setup(){
  const {hard,jobs,targets}=source()
  const plan={revision,previous,hard,targets,arms}
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/outrider',key)
  return {dir,key,plan,jobs}
}
export function attempt(M,{job,task,key},control=wing){
  const log=[]
  const data=match(M,job.proof,ctx=>control(M,ctx,task.policy,log))
  check(job,data)
  return {link:digest([key,data,log]),data,log}
}
export function inspect({job,task,key,file}){
  const {link,data,log}=packed(file)
  assert.equal(link,digest([key,data,log]))
  const {seat}=job.proof.row,actual=outcome(data,seat)
  assert.deepEqual(check(job,data),actual.result)
  const events=data.events,first=events[0]
  const hits=events.filter(e=>e.stage==='chief'&&e.action.kind==='attack')
  const counts=Object.fromEntries(Object.entries(Object.groupBy(events,e=>e.stage)).map(([k,a])=>[k,a.length]))
  const ranged=events.filter(e=>e.stage==='advance')
  return {...task,key,link,actual,first:first?.offset??null,orders:events.length,counts,
    moved:new Set(ranged.map(e=>e.action.id)).size,visible:events.find(t=>t.visible)?.round??null,
    closer:Math.min(99,...log.map(t=>t.closest)),leaderShots:hits.length,
    leaders:[...new Set(hits.map(t=>t.target))],attacked:hits[0]?.round??null,
    different:actual.result.hash!==job.base.hash}
}
export function processTasks(db,tasks,name,{verify=false,repeat=false}={},control=wing){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,plan,key}=db
  const locked=verify||repeat||existsSync(join(dir,name+'.json'))
  write(dir,'plan',plan,locked)
  const M=runtime(),undo=installKnownForts(M)
  if(!repeat&&!verify)installRankCache(M)
  const rows=[],all=[]
  console.log(JSON.stringify({dir,name,n:tasks.length}))
  try{
    for(const task of tasks){
      const job=db.jobs.find(t=>t.id===task.id)
      const file=join(dir,task.arm,task.id+'.json.gz')
      const item={task,job,file,key:digest([key,task])}
      if(locked)assert.ok(existsSync(file))
      if(!existsSync(file))compress(file,attempt(M,item,control))
      const row=inspect(item)
      if(repeat&&row.actual.result.win){
        const proof=attempt(M,item,control)
        assert.equal(proof.link,row.link)
        write(dir,'proof-'+task.arm+'-'+task.id,{key:item.key,link:row.link},
          existsSync(join(dir,'proof-'+task.arm+'-'+task.id+'.json')))
      }
      if(!verify)console.log(JSON.stringify([row.id,row.arm,row.moved,row.leaderShots,row.actual.rank,
        row.actual.survived,row.actual.result.win]))
      rows.push(row);all.push(item)
    }
    const summary={key,n:rows.length,hash:digest(rows),wins:rows.filter(t=>t.actual.result.win).map(t=>[t.id,t.arm,t.link]),
      shot:rows.filter(r=>r.leaderShots).length,changed:rows.filter(r=>r.different).length}
    write(dir,name,{summary,rows},locked)
    console.log(JSON.stringify(summary))
    return {db,rows,summary,all}
  }finally{undo()}
}
export function run({phase='pilot',...opts}={}){
  const db=setup()
  const order=db.plan.targets.toSorted((a,b)=>Number(['3-67','6-45'].includes(b.id))-Number(['3-67','6-45'].includes(a.id)))
  const name=phase==='pilot'?'wave':phase
  assert.ok(arms[name])
  const tasks=order.slice(0,phase==='pilot'?2:10).map(t=>({id:t.id,arm:name,policy:arms[name]}))
  return processTasks(db,tasks,phase,opts)
}
if(import.meta.main)run(parseArgs({options:{phase:{type:'string'},repeat:{type:'boolean'},verify:{type:'boolean'}}}).values)
