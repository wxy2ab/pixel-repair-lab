// Read the blind alternative book only after the policy is frozen.
// Verify the chosen strategy as a live controller with unchanged opponents.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {home,control,load} from './mistvale-evolution-beacon-control.mjs'
import {match} from './mistvale-evolution-beacon-orders.mjs'
import {manifest,design,stored,evaluate} from './mistvale-evolution-beacon-reference-v2.mjs'
import {freeze as menu,tasksFor,validate,live} from './mistvale-evolution-beacon-menu-v2.mjs'
import {frozen} from './mistvale-evolution-beacon-cycle.mjs'
import {before,validate as verifyPivot} from './mistvale-evolution-beacon-data.mjs'
import {act,beacon} from './mistvale-evolution-beacon-policy.mjs'
import {setTimeout as sleep} from 'node:timers/promises'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-campaign-stats.mjs',
  ...['orders','reference-v2','control','menu-v2','data','cycle','policy'].map(t=>'mistvale-evolution-beacon-'+t+'.mjs')])
const tag='beacon-arena-v2/'+revision
export function prepare(verify=false){
  const schedule=read(join(home,'manifest.json')),train=frozen()
  assert.equal(digest(schedule),manifest)
  assert.ok(schedule.maps.every(t=>!train.plan.maps.includes(t.terrain)))
  const book=menu(verify)
  const original=read(join(home,'candidate','0704b0330bf80e59f8da06eb0229a32ce7a53a818c1857695960e9b78ad77289','plan.json'))
  assert.equal(original.source,train.key)
  const plan={revision,manifest,source:train.key,groups:digest(train.summary.groups),menu:book.key,
    model:digest(train.model),primary:['staged','beacon'],secondary:['shared','muster','multi','groups'],
    recheck:'all activations and all altered winners versus staged, same-map controls, plus an inactive seat per block/count'}
  for(const k of ['manifest','source','groups','model','primary','secondary','recheck'])assert.deepEqual(plan[k],original[k])
  const key=digest(plan),dir=join(home,'orders-candidate',key)
  write(dir,'model',train.model,verify)
  write(dir,'plan',plan,verify)
  return {key,plan,dir,model:train.model,groups:train.summary.groups,book}
}
export function select(t,decision,alternative,rule,groups){
  const choose=accepted=>accepted?alternative:t.staged
  const active=!!decision&&act(rule,decision.x)
  return {arm:!decision?'none':active?'muster':'keep',
    results:{shared:t.shared,staged:t.staged,muster:alternative,
      multi:choose(t.players>2&&decision),groups:choose(decision&&act(groups,decision.x)),beacon:choose(active)}}
}
export function ceiling(rows){
  const n=f=>rows.filter(f).length
  const base=n(r=>r.results.staged.win)
  const available=n(r=>r.decision&&!r.results.staged.win)
  const reached=n(r=>!r.results.staged.win&&r.results.muster.win)
  return {n:rows.length,base,windows:n(t=>t.decision),available,reached,withHindsight:base+reached}
}
export function sample(tasks,rows){
  const seen=new Set(),controls=new Set(),jobs=[]
  assert.equal(tasks.length,rows.length)
  for(const [j,r] of rows.entries()){
    const key=r.index+'/'+r.players
    const changed=r.results.muster.win!==r.results.staged.win
    if(changed)assert.ok(r.decision)
    if(r.decision||r.repairs||!seen.has(key)){
      if(!r.decision)seen.add(key)
      jobs.push({...tasks[j],arm:r.arm,changed,decision:r.decision})
      controls.add(r.i)
    }
  }
  const maps=tasks.filter(t=>!t.seat&&controls.has(t.i))
  assert.equal(maps.length,controls.size)
  return [...jobs,...maps.map(t=>({...t,self:true}))]
}
function compute(db,tasks,verify){
  const ref=design(true),M=runtime(),undo=installKnownForts(M)
  let rows
  try{
    rows=tasks.map(t=>{
      const source=ref.get(t.ref),r=validate(t,source),base=stored(t.ref,source).data
      const {i,seat,players,index,terrain,rule}=t
      const decision=before(M,source.proof,base,db.model.intent,r.moves[0])
      verifyPivot(base,r.data,seat,decision)
      return {i,seat,players,index,terrain,rule,parent:t.prior,link:r.link,decision,repairs:(base.replans?.length??0)+(r.data.replans?.length??0),
        ...select(t,decision,r.result,db.model.rule,db.groups)}
    })
  }finally{undo()}
  assert.equal(rows.length,216)
  assert.deepEqual(read(join(db.book.dir,'seal.json')),{key:db.book.key,n:rows.length,links:digest(rows.map(t=>t.link))})
  const stats=rs=>report(rs,['shared','staged','muster','multi','groups','beacon'])
  const counts=rs=>Object.fromEntries(['none','keep','muster'].map(k=>[k,rs.filter(t=>t.arm===k).length]))
  const summary={key:db.key,hash:digest(rows),all:stats(rows),counts:counts(rows),ceiling:ceiling(rows),
    bounds:[2,3,4].map(n=>ceiling(rows.filter(t=>t.players===n))),
    leaders:stats(rows.filter(t=>t.rule==='leaders')),eliminate:stats(rows.filter(t=>t.rule==='eliminate'))}
  write(db.dir,'rows',rows,verify)
  write(db.dir,'summary',summary,verify)
  return {summary,rows}
}
if(workerData===tag){
  const M=runtime(),model=frozen().model,ref=design(true)
  installKnownForts(M)
  await batch(url,tag,null,t=>{
    const source=ref.get(t.ref),{proof,env}=source
    if(t.self){
      const data=match(M,proof,env.weights.policy,control)
      assert.deepEqual(data,load(env,source.job).data)
      return t.base
    }
    const {data,link}=packed(t.file)
    const base=stored(t.ref,source).data,seen=[]
    const selected=match(M,proof,env.weights.policy,ctx=>beacon(M,
      {fallback:control(ctx),notify:ctx.notify},model,e=>seen.push(e)))
    assert.deepEqual(selected,t.arm==='muster'?data:base)
    const {offset,...decision}=t.decision??{}
    assert.deepEqual(seen,t.decision?[{...decision,accepted:t.arm==='muster'}]:[])
    if(t.changed){
      if(t.arm==='muster')assert.deepEqual(evaluate(M,source,model.intent).data,base)
      else assert.deepEqual(live(M,source,model.intent).data,data)
    }
    return link
  })
}
export async function run({verify=false,repeat=false,follow=false,planOnly=false,threads=4}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=6)
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  const db=prepare(verify)
  console.log(JSON.stringify({dir:db.dir,source:db.plan.source}))
  if(planOnly)return
  const until=Date.now()+86400000
  while(follow&&!existsSync(join(db.book.dir,'seal.json'))){
    assert.ok(Date.now()<until,'Waiting for sealed alternatives')
    await sleep(30000)
  }
  assert.ok(existsSync(join(db.book.dir,'seal.json')))
  const tasks=tasksFor(db.book)
  const {summary,rows}=compute(db,tasks,verify)
  const jobs=sample(tasks,rows).sort((a,b)=>b.staged.actions-a.staged.actions)
  const stats=summary.all.all
  console.log(JSON.stringify({n:jobs.length,counts:summary.counts,ceiling:summary.ceiling,
    scores:Object.values(stats.arms).map(t=>[t.wins,t.timeouts]),paired:stats.pairs.beaconVsStaged}))
  if(repeat||verify){
    const expected=jobs.map(t=>t.self?t.base:rows.find(r=>r.i===t.i&&r.seat===t.seat).link)
    if(repeat)assert.deepEqual(await batch(url,tag,jobs,null,threads),expected)
    const receipt={key:db.key,hash:digest(summary),n:jobs.length,controls:jobs.filter(t=>t.self).length,links:expected}
    write(db.dir,'verified',receipt,verify)
  }
  return {summary,rows}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{follow:{type:'boolean'},verify:{type:'boolean'},repeat:{type:'boolean'},planOnly:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??4)})
}
