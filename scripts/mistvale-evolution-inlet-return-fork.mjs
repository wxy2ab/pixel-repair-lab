// Two retrospective cases. All four runs start from the original terrain.
// Verify the actual first four rounds of every seat before comparing spend.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {home,opponent,runOne,validate} from './mistvale-evolution-tideline-base.mjs'
import {fork} from './mistvale-evolution-inlet-return-fork-policy.mjs'
import {plans} from './mistvale-evolution-tideline-draft.mjs'
import {routes} from './mistvale-evolution-tideline-growth.mjs'

const parent='5ba80d7bc857b4a2326c9b3abae93e210454874eefd8bee89105206bb7740ca0'
const src=join(home,'../inlet-return-rescue',parent)
const revision=version([...sources('mistvale-evolution-inlet-return-fork.mjs')])
const tag='return-fork/'+revision,url=new URL(import.meta.url)
const arms=['guild','line']
function setup(){
  const p=get(src,'plan'),rows=get(src,'rows'),stamp=get(src,'summary')
  assert.deepEqual([digest(p),digest(rows),p.split,p.opponent,p.engine,p.observer,p.route],
    [parent,stamp.hash,'search',opponent,environment(),'protectedView',{...routes.caravan,until:4}])
  const cases=rows.flatMap((t,j)=>t.result.win?[{...p.tasks[j],win:t}]:[])
  assert.deepEqual(cases.map(t=>[t.map.i,t.seat]),[[6626,0],[6772,1]])
  validate(cases.map(t=>t.map),'search')
  const tasks=cases.flatMap(t=>arms.map(arm=>({...t,arm})))
  const plan={revision,split:'search',engine:p.engine,opponent,observer:p.observer,parent,hash:stamp.hash,
    opening:p.route,plans,useForWinRate:false,tasks}
  const key=digest(plan),dir=join(home,'../inlet-return-fork',key)
  return {key,plan,dir}
}
export function ledger(trace,seat,from=5,until=12){
  const commands=trace.flatMap(([k,r,a],offset)=>k===seat&&r>=from&&r<=until?[{offset,r,a}]:[])
  const spending=commands.filter(({a})=>['hireHero','recruit','bond','economy'].includes(a.kind))
  const extract=kind=>spending.filter(({a})=>a.kind===kind).map(({a})=>a.hero||a.type)
  const buildings=spending.filter(({a})=>a.kind==='economy'&&['build','upgrade','capital'].includes(a.op))
    .map(({a})=>[a.op,a.type])
  return {commands:commands.length,heroes:extract('hireHero'),troops:extract('recruit'),
    bonds:extract('bond'),buildings,spending}
}
function info(one,seat){
  const d=one.data,window=ledger(d.trace,seat),{spending,...total}=ledger(d.trace,seat,1,Infinity)
  return {result:terminal(d,seat),out:d.result.outAt[seat],remaining:d.result.survivors[seat],window,total}
}
export function compare(before,after,seat){
  assert.deepEqual(before.filter(t=>t[1]<5),after.filter(t=>t[1]<5))
  const offset=after.findIndex((t,j)=>!isDeepStrictEqual(t,before[j]))
  if(offset===-1){
    assert.equal(before.length,after.length)
    return null
  }
  assert.equal(after[offset][0],seat)
  const round=after[offset][1]
  assert.ok(round>=5)
  return {offset,round,prior:before[offset][2],next:after[offset][2]}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  const mask=protectedView(M)
  let plan
  await batch(url,tag,null,({dir,key,j,verify})=>{
    if(!plan){
      plan=get(dir,'plan')
      assert.deepEqual([digest(plan),plan.revision,plan.split],[key,revision,'search'])
    }
    const {map,seat,arm,win,combat,old}=plan.tasks[j]
    const baseline=verified(src,parent,map,seat,'early')
    assert.deepEqual([baseline.link,baseline.receipt.hash,baseline.one.data.combat,
      terminal(baseline.one.data,seat)],[win.link,win.result.hash,combat,win.result])
    const play=(M,ctx,base,record)=>fork(M,ctx,base,record,arm)
    const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,play,verify,false)
    const d=one.data
    assert.deepEqual([d.combat,d.repairs,receipt.hash,receipt.n],[combat,[],d.hash,d.trace.length])
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
    const divergence=compare(baseline.one.data.trace,d.trace,seat)
    const same=Object.keys(old).filter(arm=>old[arm].result.hash===d.hash)
    return {i:map.i,index:map.index,seat,arm,link,key,divergence,same,orders:one.orders[seat].length,
      early:info(baseline.one,seat),...info(one,seat)}
  })
}
function summary(t){
  const {result:r,window:w}=t
  return {win:r.win,timeout:r.timeout,rounds:r.rounds,out:t.out,remaining:t.remaining,actions:r.actions,
    ownCommands:w.commands,heroes:w.heroes.length,troops:w.troops.length,buildings:w.buildings.length,
    bonds:w.bonds.length,divergence:t.divergence??null}
}
if(import.meta.main&&isMainThread){
  const {dir,key,plan}=setup()
  const verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,tasks:plan.tasks.length}))
    const rows=await batch(url,tag,plan.tasks.map((_,j)=>({key,dir,j,verify})),null,2)
    const tables={}
    for(const [name,items] of Map.groupBy(rows,t=>t.i+'/'+t.seat)){
      const [a,b]=items
      assert.deepEqual(a.early,b.early)
      tables[name]={early:summary(a.early),guild:summary(a),line:summary(b),
        distinct:new Set([a.early,a,b].map(t=>t.result.hash)).size}
    }
    const result={key,hash:digest(rows),useForWinRate:false,window:[5,12],tables,
      commands:rows.reduce((n,t)=>n+t.result.actions,0),repairs:0}
    write(dir,'rows',rows,verify)
    write(dir,'summary',result,verify)
    console.log(JSON.stringify(result))
  }finally{release()}
}
