// Retry every timeout in four consecutive search blocks. The two
// windows are fixed before play. Do not rank by the judge's final HP.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {setup as panel,input,parent,book} from './mistvale-evolution-council-games.mjs'
import {frozen as pressure} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {home} from './mistvale-evolution-circuit-data.mjs'
import {pursue} from './mistvale-evolution-circuit-pursue.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['circuit-pursue','circuit-relief-initiative','council-games','maneuver-stage',
  'maneuver-intent-fit','rendezvous-play','rendezvous-sight','march-field','contact-field',
  'known-forts','rank-cache','runtime','fork-play'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='circuit-timeouts/'+revision
export const alternatives=[{back:12,spread:false,cap:8},{back:8,spread:true,cap:12}]
export function window(rounds,arm){
  assert.ok(Number.isInteger(rounds)&&rounds>arm.back)
  return {...arm,from:rounds-arm.back,attack:false}
}
export function setup(){
  const indices=[8,9,10,11],refs=[],rows=[]
  for(const index of indices){
    const db=panel([index]),base=book(db)
    refs.push({index,key:db.key,source:digest(base.summary)})
    for(const [j,r] of base.rows.entries()){
      if(!r.results.staged.timeout)continue
      const t=db.tasks[j]
      assert.equal(t.seat,r.seat)
      assert.equal(t.i,r.i)
      rows.push({t,r})
    }
  }
  assert.equal(rows.length,15)
  const plan={revision,refs,model:pressure().seal.key,alternatives,
    parents:rows.map(({r})=>[r.i,r.seat,r.link,r.results.staged.rounds])}
  const key=digest(plan),dir=join(home,'timeouts',key)
  const tasks=rows.flatMap(({t,r})=>alternatives.map((arm,j)=>({t,r,j,spec:window(r.results.staged.rounds,arm),
    file:join(dir,'games',r.i+'-'+r.seat+'-'+j+'.json.gz'),key:digest([key,t.key,r.link,j])})))
  return {plan,key,dir,tasks}
}
export function inspect({t,r,j,file,key,spec},source){
  const {data,log,link}=packed(file),parent=packed(t.file)
  const {proof}=source
  assert.equal(link,digest([key,data,log]))
  assert.equal(parent.link,r.link)
  assert.equal(parent.link,digest([t.key,proof,parent.data,parent.log]))
  assert.equal(traceHash(data.trace),data.hash)
  assert.deepEqual(terminal(parent.data,t.seat),r.results.staged)
  const pivot=parent.data.trace.findIndex(([k,round])=>k===t.seat&&round>=spec.from)
  const n=pivot<0?parent.data.trace.length:pivot
  assert.equal(traceHash(data.trace.slice(0,n)),traceHash(parent.data.trace.slice(0,n)))
  assert.deepEqual(data.events.filter(t=>t.stage==='pursue').map(({offset,...t})=>t),log)
  for(const {offset,round,action} of data.events)assert.deepEqual(data.trace[offset],[t.seat,round,action])
  if(!log.length)assert.equal(data.hash,r.results.staged.hash)
  assert.equal(data.terrain,parent.data.terrain)
  assert.equal(data.combat,parent.data.combat)
  const end=terminal(data,t.seat)
  return {index:t.index,i:t.i,seat:t.seat,players:t.players,rule:r.rule,terrain:r.terrain,
    parent:r.link,arm:j,from:spec.from,link,n,orders:log.length,changed:data.hash!==r.results.staged.hash,end}
}
if(workerData?.startsWith?.(tag)){
  const M=runtime(),model=pressure().model.x,get=input(),repeat=workerData.endsWith('/repeat')
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,task=>{
    const {t,key,file,spec}=task,source=get(t),{proof,env}=source,log=[]
    const data=match(M,proof,ctx=>{
      const c=parent(ctx,env.config.policy)
      return pursue(M,c,staged(M,c,model,'both'),spec,log)
    })
    const link=digest([key,data,log])
    if(repeat)assert.equal(packed(file).link,link)
    else{assert.ok(!existsSync(file));compress(file,{link,data,log})}
    inspect(task,source)
    return link
  })
}
export function totals(rows){
  const count=rs=>new Set(rs.map(t=>t.i+'-'+t.seat)).size
  const wins=rows.filter(t=>t.end.win)
  return {parents:count(rows),played:rows.length,changed:rows.filter(t=>t.changed).length,
    unique:count(wins),wins:wins.length,timeouts:rows.filter(t=>t.end.timeout).length,
    distinctMaps:new Set(wins.map(t=>t.terrain)).size,
    ids:wins.map(t=>[t.i,t.seat,t.arm,t.end.rounds])}
}
export async function run({verify=false,repeat=false,threads=4}={}){
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=6)
  const {tasks,plan,key,dir}=setup()
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const todo=tasks.filter(t=>!existsSync(t.file))
    if(sealed)assert.equal(todo.length,0)
    console.log(JSON.stringify({dir,n:todo.length}))
    if(todo.length)await batch(url,tag+'/play',todo,null,threads)
    const get=input(),rows=tasks.map(t=>inspect(t,get(t.t)))
    const summary={key,hash:digest(rows),all:totals(rows),arms:alternatives.map((_,j)=>totals(rows.filter(t=>t.arm===j)))}
    write(dir,'rows',rows,sealed)
    write(dir,'summary',summary,sealed)
    const wins=tasks.filter((t,j)=>rows[j].end.win)
    if(repeat){
      const links=wins.length?await batch(url,tag+'/repeat',wins,null,threads):[]
      write(dir,'verified',{hash:digest(summary),links},existsSync(join(dir,'verified.json')))
    }
    if(verify||repeat)assert.deepEqual(read(join(dir,'verified.json')),{hash:digest(summary),links:rows.filter(t=>t.end.win).map(t=>t.link)})
    console.log(JSON.stringify(summary))
    return {rows,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??4)})
}
