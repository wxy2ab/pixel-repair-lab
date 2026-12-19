import assert from 'node:assert/strict'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'
import {root,source,parent} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {harbor} from './mistvale-evolution-inlet-harbor-policy.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-harbor-run.mjs')])
const tag='harbor-train/'+revision,group='leaders/open/4'
const grids=[
  [184,'1b7218b4ebb2e4d85093ebc2b6ad33297c0d5c1d68d49a49fcf852ede3d1ff69'],
  [185,'619bd160c1370b0f7fa4103718fc3561b472a8a15f5f175f98dc814afad88c08']
]
// Select the full public cohort from plans before consulting results.
export function setup(){
  const tasks=[],byBatch=new Map()
  for(const [index,grid] of grids){
    const dir=join(root,String(index),grid),p=get(dir,'plan')
    assert.deepEqual([digest(p),p.index,p.parent,p.config.split,p.config.engine,p.config.opponent],
      [grid,index,parent,'search',environment(),opponent])
    const maps=p.maps.filter(m=>domain(m.config)===group)
    assert.equal(maps.length,2)
    for(const map of maps){
      assert.deepEqual(map.seats,[0,1,2,3])
      for(const seat of map.seats){
        const t=p.tasks.find(t=>t.i===map.i&&t.seat===seat)
        const control=t.items.find(a=>a.arm==='prior')
        assert.ok(t.group===group&&control.from==='prior'&&control.link)
        tasks.push({index,grid,map,seat,ref:p.stamp.key,control:control.link})
      }
    }
    byBatch.set(index,{dir,p})
  }
  const plan={revision,grids,group,tasks,arm:'harbor',against:'prior',split:'search',engine:environment(),opponent,
    gate:'visible first enemy leader elimination by this side'}
  const key=digest(plan)
  for(const [index,{dir,p}] of byBatch){
    const rows=get(dir,'rows'),summary=get(dir,'summary')
    assert.deepEqual(summary,get(root,'batch-'+index))
    assert.deepEqual([summary.grid,summary.hash],[digest(p),digest(rows)])
    byBatch.get(index).rows=rows
  }
  return {key,dir:join(home,'../inlet-harbor-run',key),plan,byBatch}
}
function trial(M,mask,job,j,verify){
  const {key,dir,plan,byBatch}=job,{map,seat,index,ref,control}=plan.tasks[j],i=map.i
  const {p,rows}=byBatch.get(index),row=rows.find(r=>r.i===i&&r.seat===seat)
  const original=verified(join(source,String(index),ref),ref,map,seat,'prior')
  assert.equal(row.links.prior,control)
  assert.equal(original.link,control)
  const first=original.one.data,prior=terminal(first,seat)
  assert.deepEqual(prior,row.results.prior)
  assert.deepEqual(check(M,map,original.one,seat),original.receipt)
  const drive=(...args)=>harbor(...args,p.config.player)
  const {one,link,receipt}=runOne(M,mask,map,seat,plan.arm,dir,key,drive,verify,false)
  const d=one.data,now=terminal(d,seat),common=prefix(first.trace,d.trace)
  assert.deepEqual([d.repairs,d.combat,d.hash,receipt.n],[[],first.combat,receipt.hash,d.trace.length])
  const commands=one.orders[seat]
  for(const x of commands)assert.deepEqual(d.trace[x.offset],[seat,x.round,x.action])
  const events=commands.filter(e=>e.stage==='command/harbor')
  const trigger=one.observations.find(x=>x.value.stage==='harbor-start')??null
  const changed=first.hash!==d.hash
  if(changed)assert.ok(trigger&&common>=trigger.offset&&d.trace[common][0]===seat)
  if(!trigger)assert.deepEqual(prior,now)
  const delta=Number(now.win)-Number(prior.win)
  const outcome=delta===1?'gained':delta===-1?'lost':now.win?'both':'neither'
  const reasons=Object.fromEntries([...Map.groupBy(events,t=>t.why)].map(([k,v])=>[k,v.length]))
  const diverged=changed?{ordinal:common+1,round:d.trace[common][1],prior:first.trace[common][2],now:d.trace[common][2]}:null
  const counts=k=>events.filter(t=>t.action.kind==='use'&&t.action.item===k).length
  const turns=[...Map.groupBy(events,t=>t.round)].map(([round,orders])=>({round,funds:orders[0].funds,last:orders.at(-1).funds,
    hits:orders.filter(t=>t.action.kind==='attack').length,stock:orders[0].stock}))
  console.log(index,i,seat,trigger?.value.round,common,outcome,events.length)
  return {i,seat,index,mode:map.config.mode,fog:map.config.fog,control,link,prior,now,common,trigger,changed,diverged,
    outcome,events:events.length,reasons,turns,horns:counts('skyhorn'),doses:counts('elixir')}
}
export function tally(rows){
  const count=f=>rows.filter(f).length
  return {n:rows.length,prior:count(t=>t.prior.win),wins:count(t=>t.now.win),gained:count(t=>t.outcome==='gained'),
    lost:count(t=>t.outcome==='lost'),triggered:count(t=>t.trigger),issued:count(t=>t.events),changed:count(t=>t.changed),
    moved:count(t=>t.reasons.divert),reserved:count(t=>t.reasons['reserve']),repeated:count(t=>t.horns>0),
    commands:rows.reduce((n,t)=>n+t.now.actions,0)}
}
if(!isMainThread&&workerData===tag){
  const M=native(),job=setup()
  installKnownForts(M)
  const mask=protectedView(M)
  batch(url,tag,null,({key,j,verify})=>{assert.equal(key,job.key);return trial(M,mask,job,j,verify)})
}
export async function run(verify=false){
  const {key,dir,plan}=setup()
  write(dir,'plan',plan,verify)
  console.log(key)
  const rows=await batch(url,tag,plan.tasks.map((_,j)=>({j,key,verify})),null,2)
  rows.sort((a,b)=>a.i-b.i||a.seat-b.seat)
  assert.deepEqual(rows.map(t=>[t.i,t.seat]),plan.tasks.map(t=>[t.map.i,t.seat]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]))
  const summary={key,hash:digest(rows),...tally(rows),byBatch:grids.map(([index])=>({index,...tally(rows.filter(t=>t.index===index))}))}
  write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
  console.log(summary)
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
