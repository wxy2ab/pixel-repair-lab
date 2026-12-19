// Outcome-independent assignment: first map by ID in each stratum, ALL
// seats. Bind the old caravan rollout and pay for every missing branch.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {setTimeout as wait} from 'node:timers/promises'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {root as grid,alive} from './mistvale-evolution-inlet-grid.mjs'
import {artifact,snapshots} from './mistvale-evolution-inlet-grid-snap.mjs'
import {estimate} from './mistvale-evolution-inlet-grid-fit.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {branches,transition,decision} from './mistvale-evolution-inlet-portico-policy.mjs'

const groups=['eliminate/limited/4','leaders/limited/3']
const revision=version([...sources('mistvale-evolution-inlet-portico.mjs')])
const url=new URL(import.meta.url),tag='portico/'+revision
export const root=join(home,'portico',revision)
export function roster(maps){
  const ids=groups.map(g=>maps.filter(m=>domain(m.config)===g).sort((a,b)=>a.i-b.i)[0])
  validate(ids,'search')
  return ids.flatMap(m=>m.seats.map(seat=>({i:m.i,group:domain(m.config),seat})))
}
export function train(rows,index){
  assert.ok(rows.every(t=>t.index<index))
  const model={index,groups:{}},stats={}
  for(const g of groups){
    // In this conditional fit "base" always means continuing investment.
    const examples=rows.filter(t=>t.group===g).map(t=>({...t,windows:{enlist:t.window},
      results:{...t.results,base:t.results.caravan}}))
    const heads=[],counts={}
    for(const arm of branches.slice(1)){
      const {head,evidence}=estimate(examples,g,'enlist',arm)
      if(head)heads.push(head)
      counts[arm]=evidence
    }
    model.groups[g]={enlist:heads}
    stats[g]=counts
  }
  return {model,stats}
}
function open(index){
  const stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
  const plan=get(dir,'plan')
  assert.deepEqual([digest(plan),plan.index,plan.config.engine,plan.config.split,plan.config.opponent],
    [stamp.grid,index,environment(),'search',opponent])
  return {grid:stamp.grid,stamp,dir,plan}
}
function execute(M,mask,{index,key,dir,task,verify}){
  const input=open(index),{i,seat,group}=task
  const s=get(dir,'plan')
  assert.deepEqual([digest(s),s.stamp,s.revision,s.index],[key,input.stamp,revision,index])
  const j=input.plan.tasks.findIndex(t=>t.i===i&&t.seat===seat)
  const m=input.plan.maps.find(t=>t.i===i)
  assert.equal(domain(m.config),group)
  const old=artifact(input,j,'caravan'),data=old.one.data
  const window=snapshots(mask,M,m,data,[seat],['enlist'])[seat].enlist
  const chosen=decision(s.model,group,window?.x)
  const results={caravan:terminal(data,seat)},links={caravan:old.link},first={}
  for(const arm of branches.slice(1)){
    const driver=transition(group,arm)
    const {one,link}=runOne(M,mask,m,seat,arm,dir,key,driver,verify,false)
    assert.equal(one.data.combat,data.combat)
    const obs=one.observations.filter(t=>t.value.stage==='pivot')
    if(window){
      assert.deepEqual(obs.map(t=>[t.offset,t.value.arm,t.value.x]),[[window.offset,arm,window.x]])
      assert.equal(digest(one.data.trace.slice(0,window.offset)),window.prefix)
    }else assert.equal(one.data.hash,data.hash)
    results[arm]=terminal(one.data,seat)
    links[arm]=link
    let k=0
    while(k<data.trace.length&&k<one.data.trace.length&&JSON.stringify(data.trace[k])===JSON.stringify(one.data.trace[k]))k++
    first[arm]=k===data.trace.length&&k===one.data.trace.length?null:
      {command:k+1,prior:data.trace[k]??null,trial:one.data.trace[k]??null}
    if(first[arm])assert.ok(window&&k>=window.offset)
  }
  return {index,i,seat,group,window,chosen,links,results,first}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  batch(url,tag,null,job=>execute(M,mask,job))
}
export function summary(rows){
  const n=f=>rows.filter(f).length
  const metrics={}
  for(const k of [...branches,'chosen']){
    const value=t=>t.results[k==='chosen'?t.chosen:k]
    metrics[k]={wins:n(t=>value(t).win),timeouts:n(t=>value(t).timeout),
      more:n(t=>value(t).win&&!t.results.caravan.win),less:n(t=>!value(t).win&&t.results.caravan.win),
      changed:n(t=>value(t).hash!==t.results.caravan.hash)}
  }
  return {seats:rows.length,covered:n(t=>branches.some(a=>t.results[a].win)),metrics}
}
export async function run(through,mode){
  assert.ok(Number.isInteger(through)&&through>=192&&through<=210&&['run','follow','verify'].includes(mode))
  const verify=mode==='verify',done=verify?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({revision,through,mode}))
    let chain=revision
    const history=[]
    for(let index=192;index<=through;index++){
      const name='batch-'+index,file=join(grid,name+'.json')
      while(mode==='follow'&&!existsSync(file)&&alive(grid))await wait(20000)
      if(!existsSync(file)&&mode==='follow')break
      const {model,stats}=train(history,index)
      const input=open(index),tasks=roster(input.plan.maps),stamp=input.stamp
      const plan={revision,index,chain,stamp,tasks,model,stats,split:'search'}
      const key=digest(plan),dir=join(root,String(index),key),closed=existsSync(join(root,name+'.json'))
      write(dir,'plan',plan,verify||closed)
      const jobs=tasks.map(task=>({task,index,key,dir,verify:verify||closed}))
      const rows=closed&&!verify?get(dir,'rows'):
        await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||2))
      rows.sort((a,b)=>a.i-b.i||a.seat-b.seat)
      const matrix=get(input.dir,'rows')
      assert.equal(digest(matrix),stamp.hash)
      assert.deepEqual(rows.map(t=>[t.i,t.seat]),tasks.map(t=>[t.i,t.seat]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]))
      for(const t of rows){
        const ref=matrix.find(r=>r.i===t.i&&r.seat===t.seat)
        assert.deepEqual([t.links.caravan,t.results.caravan],[ref.links.caravan,ref.results.caravan])
      }
      history.push(...rows)
      const report={index,key,hash:digest(rows),summary:summary(rows),total:summary(history)}
      write(dir,'rows',rows,verify||closed)
      write(root,name,report,verify||closed)
      chain=digest(report)
      console.log(JSON.stringify(report))
    }
  }finally{done()}
}
if(import.meta.main&&isMainThread)await run(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
