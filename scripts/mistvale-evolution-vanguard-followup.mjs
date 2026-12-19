// Extend a completed draft by exactly one later recruit. Keep every
// previously solved trajectory and the existing first edit. Audit the
// complete command prefix before considering any terminal improvement.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {workerData,isMainThread} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {frozen} from './mistvale-evolution-entry-fit.mjs'
import {roster,vanguard} from './mistvale-evolution-vanguard.mjs'
import {trials} from './mistvale-evolution-vanguard-games.mjs'
import {dir as home} from './mistvale-evolution-vanguard-coverage.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...['vanguard','vanguard-games','vanguard-coverage','joint-compare',
  'entry-policy','rendezvous-play','adaptive-driver','reactive-format'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='vanguard-next/'+revision+'/'
export function eligible(t,data){
  if(t.best&&!t.accepted)return false
  const first=data.events[0]
  return first?.stage==='vanguard'&&data.trace.some(([k,r,a])=>
    k===t.seat&&r>first.round&&r<=7&&a.kind==='recruit')
}
export function second(M,ctx,model,brain,gate){
  let first=null,done=false
  function notify(e){
    if(e.stage==='vanguard')first=e.round
    ctx.notify(e)
  }
  function fallback(v){
    let driver=ctx.fallback(v)
    if(done||first===null||v.round<=first||v.round>7)return driver
    return {next(live=v){
      driver??=ctx.fallback(live)
      const original=driver.next(live)
      if(done||original?.kind!=='recruit')return original
      const offer=roster(M,live,original)
      if(!offer)return original
      done=true
      driver=null
      ctx.notify({...offer,original,opening:false,stage:'second',round:live.round})
      return offer.action
    }}
  }
  return vanguard(M,{...ctx,notify,fallback},model,brain,gate,()=>true)
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),{model}=loadModel(),{brain}=trained(),{gate}=frozen()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(url,workerData,null,({proof,policy,key,file})=>{
    const choose=shared(policy)
    const data=match(M,proof,ctx=>second(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},model,brain,gate))
    const link=digest([key,data])
    if(repeat)assert.equal(link,packed(file).link)
    else{assert.ok(!existsSync(file));compress(file,{link,data})}
    return link
  })
}
function source(){
  const base=join(home,'first-5'),load=k=>read(join(base,k+'.json'))
  const book=load('rows'),summary=load('summary')
  assert.equal(summary.key,digest(load('plan')))
  assert.equal(summary.hash,digest(book))
  assert.equal(book.length,540)
  const tasks=[],parents=[]
  for(let index=0;index<5;index++){
    const db=trials.readTrial('search-'+index,'draft')
    for(const t of book.filter(t=>t.index===index&&(!t.best||t.accepted))){
      const job=db.jobs[t.j]
      const {row,data}=trials.unpack(job)
      assert.deepEqual(row,db.rows[t.j])
      assert.deepEqual([row.i,row.seat,row.terrain,row.link],[t.i,t.seat,t.key,t.history.at(-1).link])
      assert.deepEqual(row.results.trial,t.history.at(-1).result)
      if(!eligible(t,data))continue
      tasks.push({index,j:t.j,i:t.i,seat:t.seat,link:row.link,key:job.key})
      parents.push({t,data,job,policy:db.policy})
    }
  }
  const plan={source:summary.hash,tasks,revision},key=digest(plan),dir=join(home,'next',key)
  return {book,parents,plan,key,dir}
}
export function audit(t,parent,data,link,result){
  assert.deepEqual(data.events[0],parent.events[0])
  const edits=data.events.filter(e=>e.stage==='second')
  assert.ok(edits.length<=1)
  const e=edits[0]
  if(!e)assert.equal(data.hash,parent.hash)
  else{
    assert.ok(e.round>parent.events[0].round&&e.round<=7)
    assert.deepEqual(parent.trace.slice(0,e.offset),data.trace.slice(0,e.offset))
    assert.deepEqual(parent.trace[e.offset],[t.seat,e.round,e.original])
    assert.deepEqual(data.trace[e.offset],[t.seat,e.round,e.action])
    assert.deepEqual(e.action,{...e.original,type:e.after.type})
    assert.notEqual(e.action.type,e.original.type)
    assert.ok(e.after.left>=0)
    assert.notEqual(data.hash,parent.hash)
  }
  const accepted=result.win&&(!t.best||preferred(t.best.result,result)===result)
  if(accepted)assert.ok(e)
  return {id:t.i+'-'+t.seat,link,result,accepted,previous:t.best,first:parent.events[0].round,
    second:e?{offset:e.offset,round:e.round,before:e.before,after:e.after}:null}
}
export async function run({verify=false,repeat=false,threads=3}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=5)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {plan,key,dir,parents,book}=source()
  const sealed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=sealed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,sealed)
    const jobs=plan.tasks.map((t,j)=>({j,file:join(dir,'games',t.i+'-'+t.seat+'.json.gz'),key:digest([key,t])}))
    function unpack({j,key,file}){
      const {t,job,data:parent}=parents[j]
      const {data,link}=packed(file)
      assert.equal(link,digest([key,data]))
      return audit(t,parent,data,link,check(job,data))
    }
    const queue=jobs.filter(t=>{
      if(sealed)assert.ok(existsSync(t.file))
      return !existsSync(t.file)||repeat&&unpack(t).accepted
    }).map(t=>({...t,proof:parents[t.j].job.proof,policy:parents[t.j].policy}))
    console.log(JSON.stringify({dir,todo:queue.length,repeat}))
    if(queue.length)await batch(url,tag+key+(repeat?'/repeat':'/run'),queue,null,threads)
    const rows=jobs.map(unpack),lookup=new Map(rows.map(t=>[t.id,t]))
    assert.equal(rows.length,lookup.size)
    const best=book.map(t=>{
      const id=t.i+'-'+t.seat,r=lookup.get(id)
      return {id,best:r?.accepted?{result:r.result,source:'second',link:r.link}:t.best}
    })
    const remaining=best.filter(t=>!t.best).map(t=>t.id)
    const maps=Map.groupBy(best,t=>t.id.split('-')[0])
    const summary={key,hash:digest(rows),book:digest(best),tried:rows.length,changed:rows.filter(t=>t.second).length,
      added:rows.filter(t=>t.accepted&&!t.previous).length,improved:rows.filter(t=>t.accepted&&t.previous).length,
      solved:best.length-remaining.length,all:[...maps.values()].filter(g=>g.every(t=>t.best)).length,remaining:remaining.length}
    for(const [k,v] of Object.entries({rows,best,remaining,summary}))write(dir,k,v,sealed)
    console.log(JSON.stringify(summary))
    return {dir,summary}
  }finally{release()}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},repeat:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??3)})
}
