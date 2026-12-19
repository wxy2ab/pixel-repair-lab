// Complete counterfactual panels on SEARCH maps only. A prior failed
// decision must not select which seats enter a player's training labels.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {runOne} from './mistvale-evolution-tideline-base.mjs'
import {family,domain,reference} from './mistvale-evolution-inlet-flow.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {prepare,openings} from './mistvale-evolution-tideline-march.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {start,stagePlan,validate,append,unreachable} from './mistvale-evolution-inlet-resume.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-inlet-grid.mjs')])
const tag='inlet-grid/'+revision
export const parent='b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0'
export const source=join(home,'resume',parent)
export const root=join(home,'grid',revision)
export function menu(g){
  const arms=new Set(['base',reference(g),...family(g)])
  if(g==='leaders/open/3'||g==='leaders/open/4')for(const a of ['early','reserve'])arms.add(a)
  return [...arms]
}
export function actor(g,a,config){
  if(a==='early'||a==='reserve'){
    assert.ok(menu(g).includes(a))
    return (...p)=>prepare(...p,openings[a],config.player)
  }
  return controller(g,a,config)
}
export function spec(t){
  const paid={...t.links,...t.extraLinks},items=[]
  for(const arm of menu(t.group)){
    // All these plans execute exactly the same controller before the
    // first confirmed kill. A gate verdict is only usable after a real
    // prior rollout has been played, never for player selection.
    let from=arm
    if(t.aliases.includes(arm)||!paid[arm]&&unreachable('prior',t.players,t.gate,arm))from='prior'
    assert.ok(!t.aliases.includes(arm)||paid[arm]===paid.prior)
    if(from!==arm)assert.ok(paid.prior&&t.gate===false&&unreachable('prior',t.players,t.gate,arm))
    items.push({arm,from,link:paid[from]??null})
  }
  assert.ok(Object.keys(paid).every(a=>menu(t.group).includes(a)))
  return {i:t.i,seat:t.seat,players:t.players,group:t.group,items}
}
export function alive(dir){
  try{
    const pid=Number(readFileSync(join(dir,'trainer.pid'),'utf8'))
    assert.ok(Number.isSafeInteger(pid)&&pid>0)
    process.kill(pid,0)
    return true
  }catch(e){if(['ENOENT','ESRCH'].includes(e.code))return false;throw e}
}
export function readStage(run,index,previous){
  const original=stagePlan(run,index,previous),stamp=get(source,'batch-'+index),key=digest(original)
  assert.equal(stamp.key,key)
  const dir=join(source,String(index),key),rows=get(dir,'rows'),s=get(dir,'summary')
  assert.deepEqual(get(dir,'plan'),original)
  assert.equal(digest(s),stamp.previous)
  assert.deepEqual([s.index,s.key,s.previous,s.control.hash],[index,key,previous,digest(rows)])
  assert.equal(original.config.split,'search')
  validate(rows,original)
  const plan={revision,parent,stamp,index,maps:original.maps,config:original.config,tasks:rows.map(spec)}
  const grid=digest(plan)
  append(run,rows)
  return {plan,grid,dir:join(root,String(index),grid),rows,previous:stamp.previous}
}
function execute(M,mask,plan,key,dir,j,verify){
  const t=plan.tasks[j],{i,seat,group}=t
  const map=plan.maps.find(m=>m.i===i)
  assert.equal(domain(map.config),group)
  const prior=join(source,String(plan.index),plan.stamp.key)
  const results={},links={}
  let combat
  for(const {arm,from,link} of t.items){
    if(from!==arm){
      assert.equal(links[from],link)
      links[arm]=link
      results[arm]=results[from]
      continue
    }
    const baseline=arm==='base',role=baseline?null:seat
    const item=link?verified(prior,plan.stamp.key,map,role,arm):
      runOne(M,mask,map,seat,arm,dir,key,actor(group,arm,plan.config),verify,false)
    if(link)assert.equal(link,item.link)
    const {one,receipt}=item
    if(link&&verify&&(!baseline||seat===0))assert.deepEqual(check(M,map,one,role),receipt)
    if(baseline)combat=one.data.combat
    assert.deepEqual([one.data.combat,one.data.repairs,one.data.hash],[combat,[],receipt.hash])
    if(arm==='prior'&&t.items.some(x=>x.from!==x.arm))
      assert.ok(!one.observations.some(x=>x.value.stage==='decision'))
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(one.data.trace[offset],[seat,round,action])
    results[arm]=terminal(one.data,seat)
    links[arm]=item.link
  }
  return {i,seat,group,players:t.players,index:plan.index,results,links,combat}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  batch(url,tag,null,({dir,key,j,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.parent,plan.revision,plan.config.split],[key,parent,revision,'search'])
    }
    return execute(M,mask,plan,key,dir,j,verify)
  })
}
export function audit(stage,full){
  const {plan,rows,grid}=stage
  let extra=0,additional=0,uncovered=0,gained=0,unique=0,aliases=0
  assert.equal(full.length,108)
  for(const [j,t] of full.entries()){
    const old=rows[j],input=plan.tasks[j]
    assert.deepEqual([t.i,t.seat,t.index,t.group,t.players],[old.i,old.seat,old.index,old.group,old.players])
    assert.deepEqual(input,spec(old))
    assert.deepEqual([Object.keys(t.results),Object.keys(t.links)],[menu(t.group),menu(t.group)])
    const prior={...old.results,...old.extra},all=Object.values(t.results)
    for(const {arm,from,link} of input.items){
      assert.match(t.links[arm],/^[a-f0-9]{64}$/)
      if(link){
        assert.equal(t.links[arm],link)
        assert.deepEqual(t.results[arm],prior[from])
        if(arm!==from)aliases++
      }else extra++
    }
    const prev=Object.values(prior),changed=xs=>xs.some(r=>improves(prior[old.active],r))
    unique+=new Set(all.map(r=>r.hash)).size-new Set(prev.map(r=>r.hash)).size
    const wins=all.some(r=>r.win)
    if(!wins)uncovered++
    if(wins&&!prev.some(r=>r.win))additional++
    if(changed(all)&&!changed(prev))gained++
  }
  return {index:plan.index,grid,hash:digest(full),extra,unique,aliases,additional,gained,uncovered}
}
export async function collect(through,mode){
  const status=mode==='status',verify=mode==='verify',follow=mode==='follow'
  assert.ok(Number.isSafeInteger(through)&&through>=184&&through<=210)
  assert.ok(status||verify||follow||mode==='run')
  const run=start()
  assert.equal(run.series,parent)
  const done=verify||status?()=>{}:lock(root)
  try{
    console.log(JSON.stringify({mode,revision,through}))
    let previous=parent
    for(let index=184;index<=through;index++){
      const file=join(source,'batch-'+index+'.json'),sealed=join(root,'batch-'+index+'.json')
      if(status&&!existsSync(sealed))break
      while(follow&&!existsSync(file)&&alive(source))await wait(20000)
      if(!existsSync(file)&&follow)break
      const stage=readStage(run,index,previous),{dir,grid:key,plan}=stage
      previous=stage.previous
      const closed=existsSync(sealed)
      write(dir,'plan',plan,verify||closed||status)
      let full
      if(closed&&!verify)full=get(dir,'rows')
      else{
        const jobs=plan.tasks.map((t,j)=>({dir,key,j,verify,jobs:t.items.filter(x=>!x.link).length,
          cost:t.items.filter(x=>!x.link).length*t.players*(t.group.startsWith('eliminate/')?3:1)}))
        console.log(JSON.stringify({index,key,missing:jobs.reduce((n,t)=>n+t.jobs,0)}))
        jobs.sort((a,b)=>b.cost-a.cost)
        full=await batch(url,tag,jobs,null,Number(process.env.TIDELINE_THREADS||4))
        full.sort((a,b)=>a.i-b.i||a.seat-b.seat)
      }
      const s=audit(stage,full)
      write(dir,'rows',full,verify||closed||status)
      write(dir,'summary',s,verify||closed||status)
      write(root,'batch-'+index,s,verify||closed||status)
      console.log(JSON.stringify(s))
    }
  }finally{done()}
}
if(import.meta.main&&isMainThread)await collect(Number(process.argv[2]??210),process.argv[3]?.replace(/^--/,'')??'run')
