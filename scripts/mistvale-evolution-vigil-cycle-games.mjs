// Hard-training paired retrospective. Reuse the sealed ordinary sector
// opponent, stream and result. No diagnostic rows are sent to players.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {match,check,files} from './mistvale-evolution-rendezvous-play.mjs'
import {dir as home} from './mistvale-evolution-duty-games.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {inputs} from './mistvale-evolution-vigil-losses.mjs'
import {cycle} from './mistvale-evolution-vigil-cycle.mjs'

const module=new URL(import.meta.url)
const revision=version([import.meta.url,...files,...['cycle','cycle-model','rays','precontact','losses','sector','angle','directions','hold','policy','field']
  .map(name=>'mistvale-evolution-vigil-'+name+'.mjs')])
const tag='vigil-cycle/'+revision+'/'
const mode='vigil-cycle'
const early=e=>e.stage.startsWith('cycle')
const count=(rows,p)=>rows.filter(p).length
const hist=(rows,p)=>Object.fromEntries(Object.entries(Object.groupBy(rows,p)).map(([k,v])=>[k,v.length]))

export function setup(){
  const db=inputs(),source=digest(db.plan)
  const plan={mode,revision,source,window:{start:-1,end:'game'},
    tasks:db.jobs.map(({job,row,label})=>[job.id,row.link,label.markers.first.clock,digest(job.proof)])}
  const key=digest(plan),folder=join(home,mode,key)
  const jobs=db.jobs.map(({job,label,data},j)=>{
    const contact=label.markers.first.clock,begin=contact-2
    assert.ok(begin>=1)
    return {...job,j,begin,contact,control:data,key:digest([key,j,job.key]),
      file:join(folder,'games',job.id+'.json.gz')}
  })
  return {plan,key,folder,jobs}
}

if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(module,workerData,null,({begin,proof,key,file})=>{
    const data=match(M,proof,ctx=>cycle(M,ctx,begin)),link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{
      assert.ok(!existsSync(file))
      compress(file,{link,data})
    }
    return link
  })
}

export function compare(control,data,begin,seat){
  const events=data.events.filter(early)
  for(const e of events){
    assert.equal(e.elapsed,e.round-begin)
    assert.ok(e.elapsed>=1)
  }
  const first=events[0]
  const offset=data.trace.findIndex((a,i)=>!isDeepStrictEqual(a,control.trace[i]))
  if(offset<0){
    assert.equal(data.hash,control.hash)
    assert.deepEqual(data.result,control.result)
    return null
  }
  assert.ok(first&&first.offset<=offset)
  const [actor,round,after]=data.trace[offset]
  assert.equal(actor,seat)
  const [prev,clock,before]=control.trace[offset]
  assert.equal(prev,actor)
  assert.equal(clock,round)
  return {offset,round,before,after}
}

function result(job,data){
  const {seat}=job.proof.row,out=data.result.outAt,at=out[seat]
  const ahead=count(out,t=>t!=null&&(at==null||t<at))
  return {...check(job,data),at,ahead}
}
export function unpack(job){
  const {file,j,id,key,begin,contact,base}=job,{link,data}=packed(file)
  assert.equal(link,digest([key,data]))
  const {i,seat,config,terrain}=job.proof.row
  const change=compare(job.control,data,begin,seat)
  const control=result(job,job.control),trial=result(job,data)
  assert.ok(!control.win&&!control.timeout&&control.at!=null)
  assert.equal(data.events.filter(e=>e.opening).length,data.events.length?1:0)
  if(data.events.length)assert.ok(data.events[0].opening)
  const stages=data.events.filter(early).map(e=>[e.round,e.stage,e.x.visible])
  const row={id,j,i,seat,players:config.races.length,victory:config.victory,terrain,link,
    begin,contact,stages,change,results:{base:result(job,{...base,events:[]}),control,trial}}
  return {row,data}
}

export function summarize(key,rows){
  const lost=rows.filter(t=>t.results.trial.at!=null)
  const direction=delta=>delta>0?'higher':delta<0?'lower':'same'
  return {plan:key,hash:digest(rows),count:rows.length,
    scope:'Original training defeat supplies only the first contact clock. The cumulative reply controller may intervene from the preceding opportunity until game end. Baseline and sector use identical original random streams.',
    changed:count(rows,t=>t.change),changedBeforeContact:count(rows,t=>t.change&&t.change.round<t.contact),
    advance:hist(rows,t=>t.change?t.contact-t.change.round:'unchanged'),
    stages:hist(rows.flatMap(t=>t.stages),e=>e[1]),
    won:rows.filter(t=>t.results.trial.win).map(t=>t.id),
    timeout:rows.filter(t=>t.results.trial.timeout).map(t=>t.id),
    surviving:rows.filter(t=>t.results.trial.at==null).map(t=>t.id),
    outRoundAmongEliminated:hist(lost,({results:r})=>direction(r.trial.at-r.control.at)),
    rivalsOutEarlier:hist(rows,({results:r})=>direction(r.trial.ahead-r.control.ahead))}
}
export function readTrial(){
  const db=setup(),rows=read(join(db.folder,'rows.json'))
  assert.deepEqual(db.plan,read(join(db.folder,'plan.json')))
  assert.equal(rows.length,db.jobs.length)
  const summary=summarize(db.key,rows)
  assert.deepEqual(summary,read(join(db.folder,'summary.json')))
  return {...db,rows,summary}
}
export function winning(){
  const db=readTrial()
  return db.jobs.filter(t=>db.rows[t.j].results.trial.win).map(job=>{
    const {row,data}=unpack(job)
    assert.deepEqual(row,db.rows[job.j])
    const result=terminal(data,row.seat)
    assert.ok(result.win)
    return {job,data,result,mode,origin:{mode,source:row.link,begin:job.begin,plan:db.key}}
  })
}
export async function run({threads,verify,repeat}){
  threads=Number(threads)
  assert.ok(Number.isInteger(threads)&&threads>=1&&threads<=3)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {jobs,key,plan,folder}=setup()
  const sealed=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=sealed?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,sealed)
    const priority=new Set(['1-92','1-119','2-76','4-81','6-39','2-13'])
    const todo=jobs.toSorted((a,b)=>Number(priority.has(b.id))-Number(priority.has(a.id))).filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      if(!existsSync(t.file))return true
      return repeat&&unpack(t).row.results.trial.win
    }).map(({begin,proof,file,key})=>({begin,proof,file,key}))
    console.log(JSON.stringify({folder,todo:todo.length,repeat:!!repeat}))
    if(todo.length)await batch(module,tag+key+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(t=>unpack(t).row),summary=summarize(key,rows)
    write(folder,'rows',rows,sealed)
    write(folder,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
    return {rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(parseArgs({options:{
  threads:{type:'string',default:'3'},verify:{type:'boolean'},repeat:{type:'boolean'}}}).values)
