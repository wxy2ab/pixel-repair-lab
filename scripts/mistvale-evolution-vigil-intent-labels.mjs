// Reconstruct stored search commands. The only bridge into observe is
// the current masked public state and the previous own end snapshot.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {observe} from './mistvale-evolution-vigil-intent-signal.mjs'

const module=new URL(import.meta.url)
const revision=version([import.meta.url,'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs',
  ...['vigil-intent-signal','vigil-cycle-model','known-forts','runtime','routing-games','rescue']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='intent-labels/'+revision+'/'
const splits=['fit','fit','calibrate','holdout']

export function setup(){
  const boards=new Set(),records=[],inputs=[]
  for(const [index,split] of splits.entries()){
    const {env,book}=readPanel('search',index)
    inputs.push([env.key,book.hash])
    const terrains=new Set(book.rows.map(t=>t.terrain))
    assert.equal(terrains.size,36)
    assert.equal(book.rows.length,108)
    for(const tile of terrains){
      assert.ok(!boards.has(tile))
      boards.add(tile)
    }
    for(const [j,task] of env.input.tasks.entries()){
      const row=book.rows[j],{config,seat,terrain}=env.input.load(task).row
      assert.equal(row.seat,seat)
      assert.equal(row.terrain,terrain)
      const id=[index,row.i,seat].join('-')
      records.push({id,index,split,seat,terrain,config,source:env.file(task),task,
        prior:env.key,link:row.link,trace:row.shared.hash})
    }
  }
  const plan={revision,inputs,splits,boards:boards.size,
    tasks:records.map(t=>[t.id,t.terrain,t.link,t.trace,digest(t.config)])}
  const key=digest(plan),folder=join(home,'vigil-intent-labels',key)
  const jobs=records.map(t=>({...t,key:digest([key,t.id,t.link]),file:join(folder,'data',t.id+'.json.gz')}))
  assert.equal(new Set(jobs.map(j=>j.id)).size,jobs.length)
  return {jobs,plan,key,folder}
}

export function finish(sample,info,seat){
  const losses=info.losses[seat]-sample.losses
  assert.ok(losses>=0)
  return {round:sample.round,x:sample.x,offset:sample.offset,
    y:{focus:+(sample.hits>=2),death:+(info.lordHP[seat]<=0),attrition:+(losses>=3)},
    detail:{hits:sample.hits,losses,shooters:sample.sources.size,parties:sample.parties.size,
      remaining:info.lordHP[seat],terminal:info.reason!=='playing'}}
}

export function replay(M,job){
  const {seat,config}=job,{data,link}=packed(job.source)
  assert.equal(link,job.link)
  assert.equal(link,digest([job.prior,job.task,data]))
  const game=data.shared??data.base
  assert.equal(game.hash,traceHash(game.trace))
  assert.equal(game.hash,job.trace)
  const g=open(config),s=g.s
  try{
    assert.equal(s.rng=s.rng>>>0,game.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),job.terrain)
    const lord=s.units.find(u=>u.side===seat&&u.type==='leader').id
    const rows=[],seen=new Set()
    let previous=null,pending=null,remnant=false
    function flush(){
      if(!pending)return
      rows.push(finish(pending,g.result(),seat))
      pending=null
    }
    for(const [offset,[actor,round,a]] of game.trace.entries()){
      assert.equal(s.phase,'playing')
      assert.equal(actor,g.side)
      assert.equal(round,s.round)
      if(!seen.has(actor)){
        const v=g.view()
        v.config.seed=0
        M.wildUnits(v)
        seen.add(actor)
      }
      if(!remnant&&!s.units.some(t=>!t.side&&t.type==='leader')){
        remnant=true
        g.remnantTurns[actor]++
      }
      if(actor===seat){
        flush()
        if(a.kind==='end'&&!remnant){
          const v=g.view()
          v.config.seed=0
          const {x,history}=observe(M,v,previous)
          previous=history
          pending={x,round,offset,hits:0,losses:g.result().losses[seat],sources:new Set(),parties:new Set()}
        }
      }else if(pending&&a.target===lord&&
        (a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill].kind==='attack')){
        pending.hits++
        pending.sources.add(a.id)
        pending.parties.add(actor)
      }
      g.act(a)
      if(actor!==g.side||a.kind==='end')remnant=false
    }
    flush()
    assert.deepEqual(g.result(),game.result)
    assert.ok(rows.filter(r=>r.y.death).length<=1)
    return {id:job.id,terrain:job.terrain,index:job.index,seat,split:job.split,rows}
  }finally{g.dispose()}
}

if(workerData?.startsWith?.(tag)){
  const M=runtime()
  installKnownForts(M)
  await batch(module,workerData,null,job=>{
    const data=replay(M,job),seal=digest([job.key,data])
    assert.ok(!existsSync(job.file))
    compress(job.file,{data,seal})
    return seal
  })
}

function readJob(t){
  const {data,seal}=packed(t.file)
  assert.equal(seal,digest([t.key,data]))
  assert.equal(data.id,t.id)
  assert.equal(data.terrain,t.terrain)
  return data
}
function describe(rows){
  return Object.fromEntries(Object.entries(Object.groupBy(rows,r=>r.index)).map(([k,b])=>{
    const samples=b.flatMap(t=>t.rows)
    return [k,{games:b.length,samples:samples.length,boards:new Set(b.map(t=>t.terrain)).size,
      focus:samples.filter(t=>t.y.focus).length,death:samples.filter(t=>t.y.death).length,
      attrition:samples.filter(t=>t.y.attrition).length}]
  }))
}
export function dataset(){
  const db=setup(),{folder,plan,jobs,key}=db
  assert.deepEqual(read(join(folder,'plan.json')),plan)
  const rows=jobs.map(readJob)
  const summary={key,hash:digest(rows),stats:describe(rows)}
  assert.deepEqual(summary,read(join(folder,'summary.json')))
  return {key,folder,summary,rows}
}
export async function run({threads,verify}){
  threads=Number(threads)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=2)
  const {folder,key,jobs,plan}=setup()
  const sealed=verify||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const todo=jobs.filter(t=>!existsSync(t.file))
    console.log(folder,todo.length)
    if(todo.length){
      assert.ok(!sealed)
      await batch(module,tag+key,todo,null,threads)
    }
    const rows=jobs.map(readJob)
    const summary={key,hash:digest(rows),stats:describe(rows)}
    write(folder,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return summary
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(parseArgs({options:{
  threads:{type:'string',default:'2'},verify:{type:'boolean'}}}).values)
