// Two paired R6 interventions per seat. No policy receives an archived
// order, opponent state, terrain ID or seed. Use traces only for comparison.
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
import {ledger} from './mistvale-evolution-inlet-return-fork.mjs'
import {order} from './mistvale-evolution-inlet-return-order-policy.mjs'
import {routes} from './mistvale-evolution-tideline-growth.mjs'

const parent='5ba80d7bc857b4a2326c9b3abae93e210454874eefd8bee89105206bb7740ca0'
const src=join(home,'../inlet-return-rescue',parent)
const revision=version([...sources('mistvale-evolution-inlet-return-order.mjs')])
const tag='return-order/'+revision,url=new URL(import.meta.url)
const arms=['caravan','early']
function setup(){
  const p=get(src,'plan'),rows=get(src,'rows'),stamp=get(src,'summary')
  assert.deepEqual([digest(p),digest(rows),p.split,p.opponent,p.engine,p.observer,p.route],
    [parent,stamp.hash,'search',opponent,environment(),'protectedView',{...routes.caravan,until:4}])
  const cases=rows.flatMap((t,j)=>t.result.win?[{...p.tasks[j],win:t}]:[])
  assert.deepEqual(cases.map(t=>[t.map.i,t.seat]),[[6626,0],[6772,1]])
  validate(cases.map(t=>t.map),'search')
  const tasks=cases.flatMap(t=>arms.map(arm=>({...t,arm})))
  const plan={revision,split:'search',engine:p.engine,opponent,observer:p.observer,parent,hash:stamp.hash,
    grid:p.grid,resume:p.resume,useForWinRate:false,tasks,rule:'Only exchange first capital/hall upgrade at R6 if both legal. Resume same driver.'}
  const key=digest(plan),dir=join(home,'../inlet-return-order',key)
  return {key,plan,dir}
}
function reference(plan,{map,seat,old,win,arm,combat}){
  const ref=arm==='early'?win:old.caravan
  const folder=arm==='early'?src:join(home,'../inlet',ref.source,plan[ref.source],String(map.index),ref.key)
  const {one,link,receipt}=verified(folder,ref.key,map,seat,arm)
  const d=one.data
  assert.deepEqual([terminal(d,seat),d.combat,d.repairs,link,receipt.hash,receipt.n],
    [ref.result,combat,[],ref.link,d.hash,d.trace.length])
  return d
}
function detail(d,seat){
  const actions=d.trace.filter(([k,r])=>k===seat&&r===6).map(t=>t[2])
  const bonds=actions.filter(t=>t.kind==='bond')
  return {result:terminal(d,seat),actions,bonds,out:d.result.outAt[seat],remaining:d.result.survivors[seat],
    window:ledger(d.trace,seat)}
}
export function comparison(one,before,seat){
  const d=one.data
  const changes=one.observations.filter(t=>t.value.stage==='exchange')
  assert.equal(changes.length,1)
  const [{offset,value}]=changes
  assert.deepEqual(before.trace.slice(0,offset),d.trace.slice(0,offset))
  assert.deepEqual(before.trace[offset],[seat,6,value.prior])
  assert.deepEqual(d.trace[offset],[seat,6,value.action])
  assert.equal(value.changed,!!value.cost&&!!value.alternative)
  if(!value.changed)assert.equal(d.hash,before.hash)
  const prior=detail(before,seat),after=detail(d,seat)
  const later=d.trace.findIndex((t,j)=>j>offset&&!isDeepStrictEqual(t,before.trace[j]))
  return {offset,exchange:value,prior,...after,bondPreserved:isDeepStrictEqual(prior.bonds,after.bonds),
    nextDifference:later===-1?null:{offset:later,prior:before.trace[later]??null,after:d.trace[later]}}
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
    const task=plan.tasks[j],{map,seat,arm,combat,old,win}=task
    const before=reference(plan,task)
    const play=(M,ctx,base,record)=>order(M,ctx,base,record,arm)
    const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,play,verify,false)
    const d=one.data
    assert.deepEqual([d.combat,d.repairs,receipt.hash,receipt.n],[combat,[],d.hash,d.trace.length])
    for(const {offset,round,action} of one.orders[seat])assert.deepEqual(d.trace[offset],[seat,round,action])
    const same=Object.entries({...old,early:win}).filter(([,v])=>v.result.hash===d.hash).map(([k])=>k)
    return {i:map.i,index:map.index,seat,arm,key,link,same,...comparison(one,before,seat)}
  })
}
if(import.meta.main&&isMainThread){
  const {dir,key,plan}=setup()
  const verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,tasks:plan.tasks.length}))
    const rows=await batch(url,tag,plan.tasks.map((_,j)=>({key,dir,j,verify})),null,2)
    const cases=rows.map(t=>({i:t.i,seat:t.seat,arm:t.arm,offset:t.offset,changed:t.exchange.changed,
      bond:t.bondPreserved,wonBefore:t.prior.result.win,won:t.result.win,rounds:t.result.rounds,
      out:t.out,remaining:t.remaining,same:t.same,next:t.nextDifference?.after?.[1]??null}))
    const summary={key,hash:digest(rows),useForWinRate:false,cases,
      commands:rows.reduce((n,t)=>n+t.result.actions,0),repairs:0}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
