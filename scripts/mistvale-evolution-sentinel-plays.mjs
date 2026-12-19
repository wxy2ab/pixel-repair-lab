// Live, public round-three branching. Schedule complete matched games
// for every seat with the applicable public rules, including baseline wins.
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
import {trials} from './mistvale-evolution-pressure-games.mjs'
import {opening} from './mistvale-evolution-sentinel-opening.mjs'
import {dir as home} from './mistvale-evolution-sentinel-fit.mjs'

const url=new URL(import.meta.url),revision=version([url.href,...['pressure-games','sentinel-opening',
  'bastion-policy','bastion-muster','bastion-relief','joint-boost','contact-field','rendezvous-play',
  'pressure','reactive-format','lineup-games','known-forts','rank-cache'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='sentinel-plays/'+revision
export const dir=join(home,'plays',revision)
export const options=['early','late','hold','advance']
export function setup(index){
  const db=trials.setup('search-'+index,'divert'),targets=[]
  for(const record of db.jobs){
    const {config,seat,i,terrain}=record.proof.row
    if(config.victory!=='leaders'||config.townLimits?.actions)continue
    const original=outcome(record.base,seat)
    targets.push({j:record.j,id:i+'-'+seat,i,original,seat,players:config.races.length,fog:config.fog,terrain})
  }
  const plan={revision,index,source:db.key,targets,options}
  const key=digest(plan),folder=join(dir,'search-'+index)
  const jobs=targets.flatMap(t=>options.map(mode=>({
    mode,record:db.jobs[t.j],policy:db.policy,t,key:digest([key,t,mode]),
    file:join(folder,mode,t.j+'.json.gz')
  })))
  return {plan,key,folder,jobs}
}
export function finish(M,{record,mode,policy}){
  const choose=shared(policy),log=[]
  const data=match(M,record.proof,ctx=>opening(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},x=>{
    log.push({x})
    return mode
  },log))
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
  const {record,mode,t}=job,{data,log,link}=packed(job.file)
  assert.equal(link,digest([job.key,data,log]))
  const actual=outcome(data,t.seat)
  assert.deepEqual(actual.result,check(record,data))
  assert.equal(log.filter(t=>t.x).length,1)
  const x=log[0].x
  assert.ok(x.leaders)
  assert.equal(x.round,3)
  assert.equal(data.events.filter(e=>e.round<3||e.round>8).length,0)
  return {data,row:{...t,link,mode,actual,x,orders:data.events.length}}
}
export function tally(rows){
  const n=f=>rows.filter(f).length
  return {n:rows.length,wins:n(t=>t.actual.result.win),original:n(t=>t.original.result.win),
    gained:n(t=>t.actual.result.win&&!t.original.result.win),lost:n(t=>!t.actual.result.win&&t.original.result.win),
    changed:n(t=>t.orders>0)}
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
      return repeat&&unpack(t).row.actual.result.win!==t.t.original.result.win
    })
    console.log(JSON.stringify({index,folder,todo:todo.length}))
    if(todo.length)await batch(url,tag+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(t=>unpack(t).row)
    for(const target of plan.targets){
      const group=rows.filter(t=>t.j===target.j)
      assert.equal(group.length,options.length)
      for(const t of group)assert.deepEqual(t.x,group[0].x)
    }
    const summary={key,hash:digest(rows),stats:Object.fromEntries(options.map(mode=>[mode,tally(rows.filter(t=>t.mode===mode))]))}
    write(folder,'rows',rows,sealed)
    write(folder,'summary',summary,sealed)
    if(repeat)write(folder,'verified',{key,links:todo.map(t=>unpack(t).row.link)},existsSync(join(folder,'verified.json')))
    console.log(JSON.stringify({index,...summary}))
    return {...db,summary,rows}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const k of (v.index??'0,1,2,3,4').split(','))await run(Number(k),{...v,threads:Number(v.threads??2)})
}
