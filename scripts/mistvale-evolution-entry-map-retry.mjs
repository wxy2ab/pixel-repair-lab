// Post-hoc development recovery. A map with zero winning seats after
// both timing variants receives other controllers. Never fit on this.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {trials} from './mistvale-evolution-joint-student-games.mjs'
import {muster} from './mistvale-evolution-muster-policy.mjs'
import {sector} from './mistvale-evolution-vigil-sector.mjs'
import {firstDuty} from './mistvale-evolution-duty-first.mjs'
import {select} from './mistvale-evolution-entry-retry-check.mjs'

const module=new URL(import.meta.url)
const revision=version([import.meta.url,...['entry-retry-check','entry-queue','duty-first','vigil-policy',
  'vigil-field','vigil-angle','vigil-directions','vigil-hold','vigil-sector','muster-policy','muster-field',
  'joint-reach','joint-boost','rendezvous-play'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const tag='missing-maps/'+revision
const modes={sector,muster,first:firstDuty}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=teamModel()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(module,workerData,null,({proof,policy,mode,key,file})=>{
    const choose=shared(policy)
    const data=match(M,proof,ctx=>modes[mode](M,{...ctx,fallback:v=>ctx.fallback(v,choose)},model))
    const link=digest([key,data])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{data,link})}
    return link
  })
}
export function missing(rows){
  const boards=Map.groupBy(rows,t=>t.terrain)
  return [...boards.values()].filter(group=>{
    assert.equal(group.length,group[0].players)
    assert.equal(new Set(group.map(t=>t.seat)).size,group.length)
    return !group.some(t=>['shared','immediate','later'].some(k=>t.results[k].win))
  })
}
export function spend(rows,budget){
  assert.ok(Number.isInteger(budget)&&budget>=0)
  const solved=new Set(),attempts=[],won=[]
  for(const t of rows){
    if(attempts.length>=budget)break
    if(solved.has(t.terrain))continue
    attempts.push(t.j)
    if(t.result.win){solved.add(t.terrain);won.push([t.i,t.seat,t.mode,t.j])}
  }
  return {attempts,won}
}
export async function run({verify=false,repeat=false,threads='4'}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(+threads)&&+threads>=1&&+threads<=6)
  const {folder,id}=select(true)
  const rows=read(join(folder,'rows.json')),source=digest(rows)
  assert.equal(source,read(join(folder,'summary.json')).hash)
  const panels=[20,21].map(k=>trials.setup('dev-'+k,'student'))
  const boards=missing(rows),tasks=[]
  // Take one seat from every still-unsolved map per wave, rotating the
  // controller before moving on to the following seat.
  for(let seat=0;seat<4;seat++)for(const mode of Object.keys(modes))for(const group of boards){
    const t=group.find(r=>r.seat===seat)
    if(!t)continue
    const j=rows.indexOf(t),panel=panels[Math.floor(j/108)],job=panel.jobs[j%108]
    assert.deepEqual([t.i,t.seat,t.terrain,t.results.shared.hash],
      [job.proof.row.i,job.proof.row.seat,job.base.terrain,job.base.hash])
    tasks.push({...job,policy:panel.policy,mode,j:tasks.length})
  }
  const plan={revision,id,source,model:teamModel().seal,modes:Object.keys(modes),
    tasks:tasks.map(t=>[t.key,t.mode]),budget:33}
  const key=digest(plan),dir=join(folder,'recovery',key)
  const jobs=tasks.map(t=>({...t,file:join(dir,'games',t.j+'.json.gz'),key:digest([key,t.j,t.key])}))
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&packed(t.file).data.result.winner===t.proof.row.seat
    }).map(({proof,policy,mode,key,file})=>({proof,policy,mode,key,file}))
    console.log(JSON.stringify({key,todo:todo.length}))
    if(todo.length)await batch(module,tag+(repeat?'/repeat':'/run'),todo,null,+threads)
    const records=jobs.map(t=>{
      const {link,data}=packed(t.file)
      assert.equal(link,digest([t.key,data]))
      const {i,seat,terrain}=t.proof.row
      return {j:t.j,link,i,seat,terrain,mode:t.mode,result:check(t,data),changed:t.base.hash!==data.hash,
        opening:data.events[0]?.round??null}
    })
    const summary={key,hash:digest(records),missing:boards.map(g=>g[0].i),limited:spend(records,plan.budget),
      all:records.filter(t=>t.result.win).map(t=>[t.i,t.seat,t.mode,t.j]),
      changed:records.filter(t=>t.changed).length}
    write(dir,'rows',records,sealed)
    write(dir,'summary',summary,sealed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(import.meta.main&&isMainThread)await run(parseArgs({options:{
  verify:{type:'boolean'},repeat:{type:'boolean'},threads:{type:'string'}}}).values)
