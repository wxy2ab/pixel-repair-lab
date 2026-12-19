// Training-only transfer of the four-round formation. Two paired arms
// from an identical prefix. Neither branch is allowed to see future orders.
// The offline scheduler alone knows how many rounds before the loss to fork.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {outcome} from './mistvale-evolution-lineup-games.mjs'
import {setup as controls,dir as home} from './mistvale-evolution-sentinel-trials.mjs'
import {muster} from './mistvale-evolution-bastion-muster.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['sentinel-trials','sentinel-data',
  'bastion-policy','bastion-muster','contact-field','rendezvous-play','reactive-format','lineup-games',
  'known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='sentinel-team/'+revision
export const dir=join(home,'team',revision)
export function schedule(stop,mode){
  assert.ok(['position','reinforce'].includes(mode))
  return {start:stop-3,stop,force:mode==='reinforce'?12:0,wait:1,gear:true,
    guard:30,fast:0,dx:2,dy:0,arrows:3}
}
export function setup(index){
  const db=controls(index),targets=[]
  for(const t of db.jobs){
    if(t.mode!=='timing')continue
    const {record}=t,r=db.records[record.j],w=t.pick.find(t=>t.y.lost)
    if(!w||r.base.win||w.round<5)continue
    const {config,seat}=record.proof.row
    if(config.victory!=='leaders')continue
    const original=outcome(record.base,seat)
    targets.push({j:r.j,id:r.id,original,seat,players:r.players,fog:config.fog,round:w.round,offset:w.offset})
  }
  const plan={revision,index,source:db.key,targets}
  const key=digest(plan),folder=join(dir,'search-'+index)
  const jobs=targets.flatMap(t=>['position','reinforce'].map(mode=>{
    const {record,policy}=db.jobs.find(j=>j.record.j===t.j)
    const spec=schedule(t.round,mode)
    return {mode,record,policy,spec,t,key:digest([key,t,mode,spec]),
      file:join(folder,mode,t.j+'.json.gz')}
  }))
  return {plan,key,folder,jobs}
}
export function finish(M,{record,spec,policy}){
  const choose=shared(policy),log=[]
  const data=match(M,record.proof,ctx=>muster(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},spec,log))
  check(record,data)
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
export function unpack(job){
  const {record,mode,spec,t}=job,{data,log,link}=packed(job.file)
  assert.equal(link,digest([job.key,data,log]))
  const actual=outcome(data,t.seat),events=data.events
  assert.deepEqual(actual.result,check(record,data))
  assert.equal(events[0].round,spec.start)
  assert.ok(events.every(e=>e.round>=spec.start&&e.round<=spec.stop&&e.stage==='garrison'))
  const recruits=events.filter(e=>e.action.kind==='recruit').map(e=>e.action.type)
  if(mode==='position')assert.equal(recruits.length,0)
  const last=log.find(r=>r.round===spec.stop)
  return {data,row:{...t,link,mode,spec,actual,log,recruits,orders:events.length,
    moved:new Set(log.flatMap(l=>l.moved)).size,closed:!!last&&!last.gaps&&!last.shots}}
}
export function tally(rows){
  const n=f=>rows.filter(f).length
  return {n:rows.length,win:rows.filter(t=>t.actual.result.win).map(t=>t.id),
    lasted:n(t=>t.actual.survived>t.original.survived),earlier:n(t=>t.actual.survived<t.original.survived),
    survived:n(t=>t.actual.out===null||t.actual.out>t.original.survived),
    closed:n(t=>t.closed),joint:n(t=>t.moved>=2),bought:n(t=>t.recruits.length>0)}
}
export async function run(index,{threads=2,verify=false,repeat=false}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=4)
  const db=setup(index),{folder,jobs,plan,key}=db
  const sealed=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const todo=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(!existsSync(t.file))return true
      return repeat&&unpack(t).row.actual.result.win
    })
    console.log(JSON.stringify({index,folder,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(t=>unpack(t).row)
    const summary={key,hash:digest(rows),position:tally(rows.filter(t=>t.mode==='position')),
      reinforce:tally(rows.filter(t=>t.mode==='reinforce'))}
    write(folder,'rows',rows,sealed)
    write(folder,'summary',summary,sealed)
    if(repeat)write(folder,'verified',{key,links:todo.map(t=>unpack(t).row.link)},existsSync(join(folder,'verified.json')))
    console.log(JSON.stringify({index,...summary}))
    return {...db,summary,rows}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const k of (v.index??'0,1,2,3,4,5,6,7').split(','))await run(Number(k),{...v,threads:Number(v.threads??2)})
}
