// One sequential process, no worker pool. Eligibility uses map type and
// prefix through the planned investment only, never the eventual outcome.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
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
import {foundry,routesAfterHall} from './mistvale-evolution-inlet-foundry-policy.mjs'

export const grid='16b94b6b769269c156ca6c7008a7355114702db885c569a9b41642aa581ef2da'
export const resume='b099869d62ba98fbe3e2b254e38195374271059443bffc87e019f0c1815163e0'
export const excluded=[6626,6637,6662,6661,6698,6712,6740,6742,6773,6772,6809,6805,6842,6847,6878,6886]
const origin=join(home,'../inlet/grid',grid)
const revision=version([...sources('mistvale-evolution-inlet-foundry-run.mjs')])
const indexes=[185,186,187,189,190,191,192,193]
export function panel(index){
  assert.ok(index>=184&&index<=193)
  const b=get(origin,'batch-'+index),dir=join(origin,String(index),b.grid)
  const p=get(dir,'plan'),rows=get(dir,'rows')
  assert.deepEqual([digest(p),digest(rows),p.index,p.parent,p.config.split,p.config.engine,p.config.opponent],
    [b.grid,b.hash,index,resume,'search',environment(),opponent])
  const tasks=[]
  for(const [j,{i,seat,combat,results,links,group}] of rows.entries()){
    if(!group.includes('/limited/'))continue
    const item=p.tasks[j].items.find(t=>t.arm==='caravan')
    assert.equal(item.from,'caravan')
    const map=p.maps.find(t=>t.i===i)
    assert.ok(map.config.townLimits.actions&&map.index===index)
    const ref={source:item.link?'resume':'grid',key:item.link?p.stamp.key:b.grid,
      result:results.caravan,link:links.caravan}
    tasks.push({map,seat,combat,group,ref,old:results})
  }
  assert.equal(tasks.length,72)
  tasks.sort((a,b)=>a.map.i-b.map.i||a.seat-b.seat)
  return {b,tasks}
}
export function original({map,seat,combat,ref}){
  const where=join(home,'../inlet',ref.source,ref.source==='grid'?grid:resume,String(map.index),ref.key)
  const {one,receipt,link}=verified(where,ref.key,map,seat,'caravan')
  const d=one.data
  assert.deepEqual([terminal(d,seat),d.combat,d.repairs,link,receipt.hash,receipt.n],
    [ref.result,combat,[],ref.link,d.hash,d.trace.length])
  return one
}
export function windowOf(one,seat){
  const tr=one.data.trace
  const hall=tr.find(([k,r,a])=>k===seat&&r<=9&&a.kind==='economy'&&a.op==='build'&&a.type==='hall')
  if(!hall)return null
  const c=one.orders[seat].find(t=>t.round>hall[1]&&t.action.op==='capital'&&t.action.type==='citadel')
  if(!c)return null
  assert.deepEqual(tr[c.offset],[seat,c.round,c.action])
  const ready=!tr.slice(0,c.offset).some(([k,,a])=>k===seat&&a.kind==='economy'&&
    ((a.op==='upgrade'&&a.type==='hall')||(a.op==='build'&&a.type==='quarry')))
  return {built:hall[1],round:c.round,offset:c.offset,ready}
}
export function setup(){
  const tasks=[],stages=[]
  for(const index of indexes){
    const {b,tasks:pool}=panel(index)
    stages.push(b)
    for(const t of pool){
      if(excluded.includes(t.map.i)||t.map.players<3)continue
      const w=windowOf(original(t),t.seat)
      if(w?.built===5&&w.round===6&&w.ready){tasks.push({...t,w});break}
    }
  }
  assert.equal(tasks.length,indexes.length)
  validate(tasks.map(t=>t.map),'search')
  const plan={revision,split:'search',engine:environment(),opponent,observer:'protectedView',
    indexes,grid,resume,excluded,stages,arms:routesAfterHall,tasks,useForWinRate:false,
    selection:'One smallest map and seat per non-anchor batch. Multiplayer, new R5 hall and R6 citadel before hall upgrade or quarry. No outcome filters.'}
  const key=digest(plan),dir=join(home,'../inlet-foundry',key)
  return {key,plan,dir}
}
const diff=(a,b)=>a.findIndex((t,n)=>!isDeepStrictEqual(t,b[n]))
export function stats(d,seat){
  const actions=d.trace.filter(([k,r])=>k===seat&&r>=5&&r<=12).map(t=>t[2])
  const n=(kind,f=()=>true)=>actions.filter(a=>a.kind===kind&&f(a)).length
  return {result:terminal(d,seat),out:d.result.outAt[seat],remaining:d.result.survivors[seat],
    heroes:n('hireHero'),troops:n('recruit'),bonds:n('bond'),trades:n('economy',a=>['sell','buy'].includes(a.op)),
    buildings:n('economy',a=>['build','upgrade','capital'].includes(a.op))}
}
export function collect(one,seat){
  const values=stage=>one.observations.filter(t=>t.value.stage===stage).map(({offset,value})=>({offset,...value}))
  for(const {offset,round,action} of [...one.orders[seat],...values('ledger')])
    assert.deepEqual(one.data.trace[offset],[seat,round,action])
  return {offers:values('offer'),opening:values('opening'),ledger:values('ledger')}
}
export function summarize(rows){
  const byArm={}
  for(const key of ['caravan',...routesAfterHall]){
    const n=f=>rows.filter(t=>f(t[key],t)).length
    byArm[key]={wins:n(x=>x.result.win),timeouts:n(x=>x.result.timeout),
      changed:n((x,t)=>x.result.hash!==t.caravan.result.hash),gained:n((x,t)=>x.result.win&&!t.caravan.result.win),
      lost:n((x,t)=>!x.result.win&&t.caravan.result.win)}
  }
  return {byArm,distinctSecond:rows.filter(t=>t.hall.result.hash!==t.quarry.result.hash).length,
    distinct:rows.reduce((n,t)=>n+new Set([t.caravan,t.hall,t.quarry].map(x=>x.result.hash)).size,0),
    uncovered:rows.filter(t=>!Object.values(t.old).some(x=>x.win)).length,
    rescued:rows.filter(t=>!Object.values(t.old).some(x=>x.win)&&(t.hall.result.win||t.quarry.result.win)).map(t=>[t.i,t.seat])}
}
if(import.meta.main){
  const {key,dir,plan}=setup(),verify=process.argv.includes('--verify')||existsSync(join(dir,'summary.json'))
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    console.log(JSON.stringify({key,seats:plan.tasks.map(t=>[t.map.i,t.seat])}))
    const M=native()
    installKnownForts(M)
    const mask=protectedView(M),rows=[]
    let commands=0
    for(const t of plan.tasks){
      const {map,seat,w,combat,group,old}=t,prior=original(t).data
      const row={i:map.i,index:map.index,seat,group,old,caravan:stats(prior,seat)}
      let before=prior
      for(const arm of routesAfterHall){
        const play=(M,ctx,base,record)=>foundry(M,ctx,base,record,arm)
        const {one,link,receipt}=runOne(M,mask,map,seat,arm,dir,key,play,verify,false)
        const d=one.data,changes=collect(one,seat)
        assert.deepEqual([d.combat,d.repairs,receipt.hash,receipt.n],[combat,[],d.hash,d.trace.length])
        assert.equal(changes.offers[0]?.offset,w.offset)
        const offer=changes.offers.find(a=>a.target===arm),cut=diff(d.trace,before.trace)
        if(offer?.changed){
          assert.equal(cut,offer.offset)
          assert.deepEqual(before.trace[cut],[seat,offer.round,offer.prior])
          assert.deepEqual(d.trace[cut],[seat,offer.round,offer.action])
        }else assert.deepEqual(d.trace,before.trace)
        if(arm==='quarry')assert.deepEqual(row.hall.offers[0],changes.offers[0])
        const same=Object.keys(old).filter(k=>old[k].hash===d.hash)
        row[arm]={arm,link,key,cut,same,...stats(d,seat),...changes}
        before=d
        commands+=d.trace.length
        console.log(JSON.stringify({i:map.i,seat,arm,cut,win:row[arm].result.win}))
      }
      rows.push(row)
    }
    const summary={key,hash:digest(rows),useForWinRate:false,attempts:rows.length*2,commands,repairs:0,...summarize(rows)}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
