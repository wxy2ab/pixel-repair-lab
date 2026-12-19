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
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {pressure} from './mistvale-evolution-pressure.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['pressure','known-forts','runtime','routing-games','rescue'].map(k=>'mistvale-evolution-'+k+'.mjs')])
export const dir=join(root,'training/mistvale/evolution/pressure',revision)
const tag='pressure/'+revision
export function setup(index){
  assert.ok(Number.isInteger(index)&&index>=0&&index<16384)
  const {env,book}=readPanel('search',index)
  const input=env.input.tasks.map((task,j)=>{
    const {seat,terrain,config}=env.input.load(task).row
    const r=book.rows[j]
    assert.deepEqual([r.seat,r.terrain],[seat,terrain])
    return {j,task,seat,terrain,config,link:r.link,hash:r.shared.hash,source:env.file(task),prior:env.key}
  })
  const plan={revision,index,source:book.hash,tasks:input.map(t=>[t.seat,t.terrain,digest(t.config),t.link,t.hash])}
  assert.equal(input.length,108)
  assert.equal(new Set(input.map(t=>t.terrain)).size,36)
  const key=digest(plan),folder=join(dir,'search-'+index)
  const jobs=input.map(t=>({...t,key:digest([key,t.j]),file:join(folder,'units',t.j+'.json.gz')}))
  return {jobs,plan,key,folder}
}
export function response(M,s,a,active){
  if(!active||!(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack'))return
  const t=active.get(a.target)
  if(!t)return
  t.hits++
  if(a.kind==='attack'){
    const from=s.units.find(u=>u.id===a.id),to=s.units.find(u=>u.id===a.target)
    if(from&&to&&M.distance(from,to)>=2&&!M.preview(s,a.id,a.target,a.attack).attacker.magic)t.ranged++
  }
}
export function horizons(periods){
  const hits=new Map()
  for(let k=periods.length-1;k>=0;k--){
    const g=periods[k]
    for(const t of g.rows){
      if(t.hits)hits.set(t.id,k)
      t.y={target:+(t.hits>0),focus:+(t.hits>=2),ranged:+(t.ranged>0),lost:+!t.survives,
        soon:+((hits.get(t.id)??Infinity)<k+3)}
    }
  }
  return periods
}
export function replay(M,job){
  const {seat,config}=job,{data,link}=packed(job.source)
  assert.equal(link,job.link)
  assert.equal(link,digest([job.prior,job.task,data]))
  const game=data.shared??data.base
  assert.equal(game.hash,traceHash(game.trace))
  assert.equal(game.hash,job.hash)
  const g=open(config),s=g.s,periods=[],seen=new Set()
  try{
    assert.equal(s.rng=s.rng>>>0,game.combat)
    assert.equal(job.terrain,digest(M.mapOf(g.view()).tiles))
    let active=null,remnant=false
    function finish(){
      if(!active)return
      const alive=new Set(s.units.filter(u=>u.hp>0).map(u=>u.id))
      for(const t of active.values())t.survives=alive.has(t.id)
      active=null
    }
    for(const [offset,[k,r,a]] of game.trace.entries()){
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
      if(k===seat){
        finish()
        if(a.kind==='end'&&!remnant){
          const v=g.view();v.config.seed=0
          const rows=pressure(M,v)
          for(const t of rows){
            const u=v.units.find(u=>u.id===t.id)
            t.free=+(!u.acted&&u.mp>0)
            t.hits=t.ranged=0
          }
          const period={offset,round:r,rows}
          active=new Map(rows.map(t=>[t.id,t]))
          periods.push(period)
        }
      }else response(M,s,a,active)
      g.act(a)
      if(a.kind==='end'||k!==g.side)remnant=false
    }
    finish()
    assert.deepEqual(g.result(),game.result)
    return {j:job.j,seat,terrain:job.terrain,periods:horizons(periods)}
  }finally{g.dispose()}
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
  const links=[],y={target:0,focus:0,ranged:0,lost:0,soon:0}
  let turns=0,units=0,free=0,freeTarget=0,freeThreats=0,active=0
  for(const job of db.jobs){
    const {link,data}=readJob(job)
    links.push(link)
    for(const p of data.periods){
      turns++
      active+=+p.rows.some(t=>t.hits)
      for(const t of p.rows){
        units++
        for(const k of Object.keys(y))y[k]+=t.y[k]
        free+=t.free
        freeTarget+=t.free*t.y.target
        freeThreats+=+(t.free&&t.x.near>0)
      }
    }
  }
  return {key:db.key,hash:digest(links),turns,active,units,y,free,freeTarget,freeThreats}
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
