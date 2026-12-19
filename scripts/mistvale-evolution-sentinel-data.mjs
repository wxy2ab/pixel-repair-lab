// Production games from training maps only. Compute every feature before
// seeing any response. An observation already made cannot change later.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {setup as source,readJob as readUnit} from './mistvale-evolution-pressure-data.mjs'
import {attackers} from './mistvale-evolution-pressure-items.mjs'
import {captain} from './mistvale-evolution-sentinel-observe.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['pressure','pressure-data','pressure-items','known-forts','runtime','sentinel-observe'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/sentinel',revision)
const tag='sentinel/'+revision
export function setup(index){
  const input=source(index)
  const plan={revision,index,source:input.key}
  const key=digest(plan),folder=join(dir,'search-'+index)
  const jobs=input.jobs.map(job=>({...job,unit:job,key:digest([key,job.j]),file:join(folder,'alarms',job.j+'.json.gz')}))
  return {plan,key,folder,jobs}
}
export function labels(t,hits){
  assert.equal(hits.length,t.hits)
  const refill=+hits.some(h=>h.items.some(a=>['elixir','tailwind','skyhorn'].includes(a)))
  const danger=+(refill||t.y.focus||t.y.target&&t.y.lost)
  return {...t.y,refill,danger}
}
export function positions(M,job,visit,limit=Infinity){
  const {seat,config}=job,{data,link}=packed(job.source)
  assert.equal(link,job.link)
  assert.equal(link,digest([job.prior,job.task,data]))
  const game=data.shared??data.base
  assert.equal(game.hash,traceHash(game.trace))
  assert.equal(game.hash,job.hash)
  const g=open(config),s=g.s,seen=new Set()
  try{
    assert.equal(s.rng>>>0,game.combat)
    assert.equal(job.terrain,digest(M.mapOf(g.view()).tiles))
    let remnant=false
    for(const [offset,[k,r,a]] of game.trace.entries()){
      if(offset>limit||r>28)break
      assert.equal(k,g.side)
      assert.equal(r,s.round)
      if(!seen.has(k)){
        const v=g.view();v.config.seed=0
        M.wildUnits(v)
        seen.add(k)
      }
      if(!remnant&&!s.units.some(u=>!u.side&&u.type==='leader')){
        remnant=true
        g.remnantTurns[k]++
      }
      if(k===seat&&a.kind==='end'&&!remnant&&r>=3){
        const v=g.view();v.config.seed=0
        const found=visit(v,offset,game)
        if(found)return found
      }
      g.act(a)
      if(a.kind==='end'||k!==g.side)remnant=false
    }
  }finally{g.dispose()}
  return null
}
export function replay(M,job){
  const {data,link}=readUnit(job.unit)
  const eligible=new Map()
  for(const p of data.periods){
    const t=p.rows.find(t=>t.x.chief)
    if(t?.free&&!t.x.near&&p.round>=3&&p.round<=28)eligible.set(p.offset,t)
  }
  const rows=[]
  positions(M,job,(v,offset,game)=>{
    if(!eligible.has(offset))return
    const row=captain(M,v),t=eligible.get(offset)
    assert.equal(row.id,t.id)
    for(const k in t.x)assert.equal(row.x[k],t.x[k])
    const hits=attackers(M,game.trace,offset,job.seat).get(t.id)??[]
    rows.push({...row,offset,y:labels(t,hits)})
  },Math.max(-1,...eligible.keys()))
  assert.equal(rows.length,eligible.size)
  return {j:job.j,seat:job.seat,terrain:job.terrain,source:link,rows}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime()
  installKnownForts(M)
  await batch(url,workerData,null,t=>{
    const data=replay(M,t),link=digest([t.key,data])
    if(workerData.endsWith('/repeat'))assert.equal(link,packed(t.file).link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data})}
    return link
  })
}
export function readJob(job){
  const {link,data}=packed(job.file)
  assert.equal(link,digest([job.key,data]))
  assert.deepEqual([data.j,data.seat,data.terrain],[job.j,job.seat,job.terrain])
  return {data,link}
}
export function summary(db){
  const links=[],y={target:0,focus:0,lost:0,soon:0,refill:0,danger:0}
  let eligible=0,cases=0,windows=0
  for(const job of db.jobs){
    const {link,data}=readJob(job)
    links.push(link)
    eligible+=+(data.rows.length>0)
    cases+=+data.rows.some(t=>t.y.danger)
    windows+=data.rows.length
    for(const t of data.rows)for(const k in y)y[k]+=t.y[k]
  }
  return {key:db.key,hash:digest(links),eligible,cases,windows,y}
}
export function panel(index){
  const db=setup(index),f=k=>read(join(db.folder,k+'.json'))
  assert.deepEqual(f('plan'),db.plan)
  const parts=db.jobs.map(readJob),summary=f('summary')
  assert.equal(summary.key,db.key)
  assert.equal(summary.hash,digest(parts.map(t=>t.link)))
  return {summary,games:parts.map(t=>t.data)}
}
export async function run(index,{threads=2,verify=false,repeat=false}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=4)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const db=setup(index),{folder,plan,jobs}=db
  const sealed=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const queue=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      return repeat||!existsSync(t.file)
    })
    console.log(JSON.stringify({folder,todo:queue.length}))
    if(queue.length)await batch(url,tag+(repeat?'/repeat':'/run'),queue,null,threads)
    const s=summary(db)
    write(folder,'summary',s,sealed)
    console.log(JSON.stringify({index,...s}))
    return s
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  for(const k of (v.index??'0').split(','))await run(Number(k),{...v,threads:Number(v.threads??2)})
}
