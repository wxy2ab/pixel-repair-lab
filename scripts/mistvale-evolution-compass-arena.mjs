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
import {home,control,match,load} from './mistvale-evolution-compass-control.mjs'
import {manifest,design,stored,evaluate} from './mistvale-evolution-compass-reference.mjs'
import {freeze as menu,tasksFor,validate,live} from './mistvale-evolution-compass-menu.mjs'
import {frozen} from './mistvale-evolution-compass-cycle.mjs'
import {locked} from './mistvale-evolution-compass-balance.mjs'
import {decide} from './mistvale-evolution-compass-policy.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-campaign-stats.mjs',
  ...['reference','control','menu','balance','cycle','policy'].map(t=>'mistvale-evolution-compass-'+t+'.mjs')])
const tag='compass-arena/'+revision
export function prepare(verify=false){
  const schedule=read(join(home,'manifest.json')),train=frozen(11),guard=locked()
  assert.equal(digest(schedule),manifest)
  assert.ok(schedule.maps.every(t=>!train.plan.maps.includes(t.terrain)))
  const book=menu(true)
  const plan={revision,manifest,source:train.key,balance:guard.key,menu:book.key,
    model:digest(train.model),primary:['staged','compass'],secondary:['shared','march','group','balance'],
    recheck:'all activations and all altered winners versus staged, same-map controls, plus an inactive seat per block/count'}
  const key=digest(plan),dir=join(home,'candidate',key)
  write(dir,'model',train.model,verify)
  write(dir,'plan',plan,verify)
  return {key,plan,dir,model:train.model,guard:guard.plan.rule,book}
}
export function select(row,rule,guard){
  const {decision,results}=row
  const active=decision?.offer.x
  const arm=active?decide(rule,active):'keep'
  const conservative=active?decide(guard,active):'keep'
  return {arm:active?arm:'none',guard:active?conservative:'none',
    results:{...results,compass:arm==='keep'?results.staged:results[arm],
      balance:conservative==='keep'?results.staged:results[conservative]}}
}
export function ceiling(rows){
  const n=f=>rows.filter(f).length
  const base=n(r=>r.results.staged.win)
  const available=n(r=>r.decision&&!r.results.staged.win)
  const reached=n(r=>!r.results.staged.win&&(r.results.march.win||r.results.group.win))
  return {n:rows.length,base,windows:n(t=>t.decision),flanks:n(t=>t.decision?.offer.x.flank),
    available,reached,withHindsight:base+reached,maximum:base+available}
}
export function sample(tasks,rows){
  const seen=new Set(),controls=new Set(),jobs=[]
  assert.equal(tasks.length,rows.length)
  for(const [j,r] of rows.entries()){
    const key=r.index+'/'+r.players
    const changed=['march','group','compass','balance'].some(k=>r.results[k].win!==r.results.staged.win)
    if(changed)assert.ok(r.decision)
    if(r.decision||!seen.has(key)){
      if(!r.decision)seen.add(key)
      jobs.push({...tasks[j],arm:r.arm,changed})
      controls.add(r.i)
    }
  }
  const maps=tasks.filter(t=>!t.seat&&controls.has(t.i))
  assert.equal(maps.length,controls.size)
  return [...jobs,...maps.map(t=>({...t,self:true}))]
}
function compute(db,tasks,verify){
  const ref=design(true)
  const rows=tasks.map(t=>{
    const r=validate(t,ref.get(t.ref))
    const {i,seat,players,index,terrain,rule}=t
    const input={decision:r.decision,results:{shared:t.shared,staged:t.staged,...r.results}}
    return {i,seat,players,index,terrain,rule,parent:t.prior,link:r.link,decision:r.decision,
      ...select(input,db.model.rule,db.guard)}
  })
  assert.equal(rows.length,216)
  assert.deepEqual(read(join(db.book.dir,'seal.json')),{key:db.book.key,n:rows.length,links:digest(rows.map(t=>t.link))})
  const stats=rs=>report(rs,['shared','staged','compass','march','group','balance'])
  const counts=rs=>Object.fromEntries(['none','keep','march','group'].map(k=>[k,rs.filter(t=>t.arm===k).length]))
  const summary={key:db.key,hash:digest(rows),all:stats(rows),counts:counts(rows),ceiling:ceiling(rows),
    bounds:[2,3,4].map(n=>ceiling(rows.filter(t=>t.players===n))),
    leaders:stats(rows.filter(t=>t.rule==='leaders')),eliminate:stats(rows.filter(t=>t.rule==='eliminate'))}
  write(db.dir,'rows',rows,verify)
  write(db.dir,'summary',summary,verify)
  return {summary,rows}
}
if(workerData===tag){
  const M=runtime(),model=frozen(11).model,ref=design(true)
  installKnownForts(M)
  await batch(url,tag,null,t=>{
    const source=ref.get(t.ref),{proof,env}=source
    if(t.self){
      const data=match(M,proof,env.weights.policy,control)
      assert.deepEqual(data,load(env,source.job).data)
      return t.base
    }
    const {decision,variants,link}=packed(t.file)
    const base=stored(t.ref,source).data
    const selected=live(M,source,model,decision,t.arm)
    assert.deepEqual(selected,variants[t.arm]??base)
    if(t.changed){
      if(variants[t.arm])assert.deepEqual(evaluate(M,source,model.intent).data,base)
      for(const [arm,data] of Object.entries(variants)){
        if(t.arm===arm||(data.result.winner===t.seat)===t.staged.win)continue
        assert.deepEqual(live(M,source,{...model,rule:arm},decision,arm),data)
      }
    }
    return link
  })
}
export async function run({verify=false,repeat=false,planOnly=false,threads=4}={}){
  assert.ok(Number.isInteger(threads)&&threads>0&&threads<=6)
  if(repeat)assert.doesNotMatch([...process.execArgv,process.env.NODE_OPTIONS].join(' '),/mistvale-v13-fast/)
  const db=prepare(verify)
  console.log(JSON.stringify({dir:db.dir,source:db.plan.source}))
  if(planOnly)return
  const tasks=tasksFor(db.book)
  const {summary,rows}=compute(db,tasks,verify)
  const jobs=sample(tasks,rows).sort((a,b)=>b.staged.actions-a.staged.actions)
  const stats=summary.all.all
  console.log(JSON.stringify({n:jobs.length,counts:summary.counts,ceiling:summary.ceiling,
    scores:Object.values(stats.arms).map(t=>[t.wins,t.timeouts]),paired:stats.pairs.compassVsStaged}))
  if(repeat||verify){
    const expected=jobs.map(t=>t.self?t.base:rows.find(r=>r.i===t.i&&r.seat===t.seat).link)
    if(repeat)assert.deepEqual(await batch(url,tag,jobs,null,threads),expected)
    const receipt={key:db.key,hash:digest(summary),n:jobs.length,controls:jobs.filter(t=>t.self).length,links:expected}
    write(db.dir,'verified',receipt,verify)
  }
  return {summary,rows}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},repeat:{type:'boolean'},planOnly:{type:'boolean'},threads:{type:'string'}}})
  await run({...v,threads:Number(v.threads??4)})
}
