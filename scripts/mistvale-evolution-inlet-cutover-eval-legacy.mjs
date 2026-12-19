// Isolated old-observer replay experiment. No resume/grid labels or protected
// trajectories are imported into the fit. Never publish its model to a loop.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {observer} from './mistvale-evolution-cairn-public.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {history} from './mistvale-evolution-inlet-cutover-history.mjs'
import {rounds} from './mistvale-evolution-inlet-grid-view.mjs'
import {snapshots} from './mistvale-evolution-inlet-grid-snap.mjs'
import {defaultArm,liveDriver,select} from './mistvale-evolution-inlet-grid-player.mjs'
import {estimate} from './mistvale-evolution-inlet-grid-fit.mjs'

const root=join(home,'../inlet-cutover-eval-legacy')
const series='78611ab25ebbd76315ed9bcd601fb146d34ec643e8fb0d30f6c25dd3121dcc19'
const target='a2755c76765564628c1054f2d612a45b2657a6a283cc091fbc3ca0cec65354ca'
const location=join(home,'../inlet/loop',series,'181',target)
const url=new URL(import.meta.url),rev=name=>version([...sources('mistvale-evolution-'+name+'.mjs')])
const revision=rev('inlet-cutover-eval-legacy'),tag='legacy-cutover/'+revision
const arms=['base','raid','needle']
const count=(rows,f)=>rows.filter(f).length

function windows(M,mask,{map,seat,base,raid,needle}){
  const {commit}=snapshots(mask,M,map,base.data,[seat],['commit'])[seat]
  const {pursue}=snapshots(mask,M,map,raid.data,[seat],['pursue'])[seat]
  for(const one of [raid,needle]){
    if(commit)assert.equal(digest(one.data.trace.slice(0,commit.offset)),commit.prefix)
    else assert.equal(one.data.hash,base.data.hash)
  }
  if(pursue)assert.equal(digest(needle.data.trace.slice(0,pursue.offset)),pursue.prefix)
  else assert.equal(needle.data.hash,raid.data.hash)
  return {commit,pursue}
}
function fit(M,mask){
  const {key:source,tasks}=history()
  const training=tasks.map(t=>{
    const {map,seat}=t,{i,index}=map
    assert.ok(index>=136&&index<=138)
    const results=Object.fromEntries(arms.map(a=>[a,terminal(t[a].data,seat)]))
    return {i,index,seat,group:domain(map.config),results,windows:windows(M,mask,t)}
  })
  const groups={},evidence={}
  for(const [g,rows] of Map.groupBy(training,t=>t.group)){
    const swap=defaultArm(g)==='raid'?'base':'raid'
    const windows=groups[g]={},stats=evidence[g]={}
    for(const [w,arm] of [['commit',swap],['pursue','needle']]){
      const {head,evidence}=estimate(rows,g,w,arm)
      windows[w]=head?[head]:[]
      stats[w]={arm,...evidence}
    }
  }
  return {source,training,evidence,model:{index:181,groups}}
}
function targets(M,mask,training){
  const plan=get(location,'plan')
  assert.deepEqual([digest(plan),digest(plan.config),plan.config.split,plan.config.opponent,plan.config.engine,
    plan.config.revision],[target,series,'search',opponent,environment(),rev('inlet-loop')])
  const rows=get(location,'rows')
  assert.equal(digest(rows),get(location,'summary').hash)
  const maps=plan.maps.filter(m=>domain(m.config).startsWith('eliminate/open/'))
  validate(maps,'search')
  assert.equal(maps.length,6)
  const seen=new Set(training.map(t=>t.i))
  const tasks=[]
  for(const map of maps){
    assert.equal(map.index,181)
    assert.ok(!seen.has(map.i))
    const base=verified(location,target,map,null,'base')
    for(const seat of map.seats){
      const r=rows.find(t=>t.i===map.i&&t.seat===seat)
      const input={map,seat},results={},links={}
      assert.equal(r.group,domain(map.config))
      for(const arm of arms){
        const item=arm==='base'?base:verified(location,target,map,seat,arm)
        const {data:d}=input[arm]=item.one
        links[arm]=item.link
        results[arm]=terminal(d,seat)
        assert.deepEqual([d.repairs,d.combat,item.link,item.receipt.n,item.receipt.hash,results[arm]],
          [[],base.one.data.combat,r.links[arm],d.trace.length,d.hash,r.results[arm]])
      }
      tasks.push({map,seat,g:r.group,results,links,windows:windows(M,mask,input)})
    }
  }
  assert.equal(tasks.length,18)
  return tasks
}
// Report the path actually entered. Without a fifth turn the live controller
// has only delegated to base, even on four-player maps with a raid default.
function run(M,mask,plan,{dir,key,j,closed,again,force=null}){
  const {map,seat,g,results,links,windows}=plan.tasks[j]
  const pin=arm=>[{arm,bias:1,offset:{}}]
  const model=force?{groups:{[g]:{commit:pin('raid'),pursue:pin(force)}}}:plan.model
  const drive=(P,ctx,base,record)=>liveDriver(P,ctx,base,record,g,model,()=>assert.fail('Unsupported arm'))
  const arm=force?'probe-'+force:'live'
  const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,drive,closed,again)
  const routes=one.observations.filter(t=>t.value.stage==='routing')
  let actual='base'
  const chosen=[]
  for(const w of ['commit','pursue']){
    if(w==='pursue'&&actual!=='raid')break
    const snap=windows[w],entry=routes[chosen.length]
    if(!entry||entry.value.window!==w){
      assert.equal(snap,null)
      break
    }
    const {offset,value}=entry,{x,round}=value
    assert.deepEqual([round,one.data.trace[offset].slice(0,2)],[rounds[w],[seat,rounds[w]]])
    if(snap)assert.deepEqual({offset,x,prefix:digest(one.data.trace.slice(0,offset))},snap)
    else assert.equal(x,null)
    const decision=select(model,g,w,x)
    assert.equal(value.arm,decision)
    chosen.push({window:w,offset,arm:decision})
    actual=decision
  }
  assert.equal(chosen.length,routes.length)
  if(force)assert.equal(actual,force)
  const ref=verified(location,target,map,actual==='base'?null:seat,actual)
  const rest={...one,observations:one.observations.filter(t=>t.value.stage!=='routing')}
  assert.equal(digest(rest),digest(ref.one),'Live orders or decisions diverged from selected full-game reference')
  const result=terminal(one.data,seat)
  assert.deepEqual([receipt.hash,receipt.n,ref.link,result],[result.hash,result.actions,links[actual],results[actual]])
  return {i:map.i,seat,g,force,chosen,actual,link,reference:ref.link,result,matched:digest(rest)}
}

if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=observer(M)
  let plan
  await batch(url,tag,null,job=>{
    if(!plan){
      plan=get(job.dir,'plan')
      assert.deepEqual([digest(plan),plan.revision],[job.key,revision])
    }
    return run(M,mask,plan,job)
  })
}
if(import.meta.main&&isMainThread){
  const M=native(),restore=installKnownForts(M),mask=observer(M)
  try{
    const {source,training,evidence,model}=fit(M,mask)
    console.log(JSON.stringify({source,trained:training.length,evidence}))
    const tasks=targets(M,mask,training)
    const plan={revision,engine:environment(),opponent,observer:'cairn-public',split:'search',source,
      labels:digest(training),model,series,target,tasks}
    const key=digest(plan),dir=join(root,key)
    const again=process.argv.includes('--rerun'),closed=again||process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
    const release=closed?()=>{}:lock(dir)
    try{
      write(dir,'plan',plan,closed)
      write(dir,'training',training,closed)
      write(dir,'evidence',evidence,closed)
      console.log(JSON.stringify({key,seats:tasks.length}))
      const jobs=tasks.map((_,j)=>({dir,key,j,closed,again}))
      const rows=await batch(url,tag,jobs,null,2)
      const probes=[]
      if(!rows.some(t=>t.actual==='needle')){
        const j=tasks.findIndex(t=>t.windows.commit&&t.windows.pursue&&t.results.raid.hash!==t.results.needle.hash)
        assert.ok(j>=0)
        for(const force of ['raid','needle'])probes.push(run(M,mask,plan,{...jobs[j],force}))
      }
      const summary={key,hash:digest(rows),probes:digest(probes),training:training.length,seats:tasks.length,
        commands:rows.reduce((n,t)=>n+t.result.actions,0),repairs:0,
        commit:count(rows,t=>t.chosen.length>0),pursue:count(rows,t=>t.chosen.length>1),
        paths:Object.fromEntries(arms.map(a=>[a,count(rows,t=>t.actual===a)])),
        changed:count(rows,t=>t.actual!==defaultArm(t.g)),won:count(rows,t=>t.result.win),
        defaultWins:count(tasks,t=>t.results[defaultArm(t.g)].win),forced:probes.length}
      write(dir,'rows',rows,closed)
      write(dir,'probes',probes,closed)
      write(dir,'summary',summary,closed)
      console.log(JSON.stringify(summary))
    }finally{release()}
  }finally{mask.close();restore()}
}
