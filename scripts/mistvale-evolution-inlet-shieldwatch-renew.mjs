import assert from 'node:assert/strict'
import {join} from 'node:path'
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
import {root,source,parent,menu} from './mistvale-evolution-inlet-grid.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {methods,station as shieldwatch} from './mistvale-evolution-inlet-shieldwatch-renew-policy.mjs'

import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'

const revision=version([...sources('mistvale-evolution-inlet-shieldwatch-renew.mjs')])
const archive='55b77f9e722c796ed3aeb9f6534601fc703294c79ba4ca285832ce89a22cbe39'
export function picks(cohort){
  const list=cohort.filter(t=>t.uncovered&&!t.decision).sort((a,b)=>a.index-b.index||a.i-b.i||a.seat-b.seat)
  return [...Map.groupBy(list,t=>t.index).values()].map(a=>a[0])
}
function setup(){
  const src=join(home,'../inlet-harbor-rescue',archive),original=get(src,'plan')
  assert.deepEqual([digest(original),original.engine,original.opponent,original.split],[archive,environment(),opponent,'search'])
  const eligible=original.cohort.filter(t=>t.uncovered&&!t.decision)
  const tasks=picks(original.cohort).filter(t=>t.i===6746&&t.seat===3||t.i===6850&&t.seat===1),plans=new Map()
  assert.deepEqual([eligible.length,tasks.map(t=>t.index)],[26,[187,190]])
  for(const t of tasks){
    const {index,i,seat}=t,{key}=original.grids.find(g=>g.index===index),dir=join(root,String(index),key)
    const p=get(dir,'plan'),g=get(root,'batch-'+index),rows=get(dir,'rows')
    assert.deepEqual([digest(p),g.grid,digest(rows),p.config.engine,p.config.opponent,p.parent],
      [key,key,g.hash,original.engine,opponent,parent])
    const r=rows.find(y=>y.i===i&&y.seat===seat)
    assert.equal(r.links.prior,t.link)
    assert.equal(domain(p.maps.find(m=>m.i===i).config),t.group)
    assert.deepEqual(Object.keys(r.results),menu(t.group))
    assert.ok(Object.values(r.results).every(a=>!a.win))
    plans.set(index,{p,r})
  }
  const first='37354431316572936aaf9138bce9c8f6b5265140141caea17610abe423278f19',previous=join(home,'../inlet-shieldwatch-strict',first)
  assert.equal(digest(get(previous,'plan')),first)
  assert.deepEqual(tasks,get(previous,'plan').tasks.filter(t=>t.index===187||t.index===190))
  assert.equal(digest(get(previous,'rows')),get(previous,'summary').hash)
  const plan={revision,first,archive,split:'search',tasks,methods,engine:original.engine,opponent,eligible:eligible.length,
    selection:'Two selected prior deployments that had a correct ray and then abandoned their post.'}
  const key=digest(plan),dir=join(home,'../inlet-shieldwatch-renew',key)
  return {plan,key,plans,dir}
}
function trial(M,mask,dir,key,t,old,report,p,r,map,arm,verify){
  const {i,index,seat,players}=t
  const drive=(...args)=>shieldwatch(...args,p.config.player,arm)
  const {one,receipt,link}=runOne(M,mask,map,seat,arm,dir,key,drive,verify,false)
  const d=one.data,prior=old.data,common=prefix(prior.trace,d.trace),changed=d.hash!==prior.hash
  assert.deepEqual([d.repairs,d.combat,d.hash,receipt.n],[[],prior.combat,receipt.hash,d.trace.length])
  const events=one.orders[seat]
  for(const e of events)assert.deepEqual(d.trace[e.offset],[seat,e.round,e.action])
  const orders=events.filter(e=>e.stage==='command/shieldwatch')
  const decisions=one.observations.filter(x=>x.value.stage==='decision')
  assert.ok(decisions.length<=1)
  const stop=decisions[0]?.offset??Infinity
  assert.ok(orders.every(e=>e.offset<stop))
  const obs=one.observations.filter(x=>x.value.stage.startsWith('shieldwatch-'))
  const result=terminal(d,seat),next=metrics(M,map,d,seat,arm)
  if(changed)assert.ok(orders.length&&orders[0].offset<=common&&d.trace[common][0]===seat)
  else assert.deepEqual(result,t.prior)
  const alerts=obs.filter(o=>o.value.stage==='shieldwatch-alert')
  const turns=alerts.map(({value:a})=>{
    const get=stage=>obs.find(o=>o.value.round===a.round&&o.value.stage===stage)?.value
    const b=get('shieldwatch-handoff'),end=get('shieldwatch-end')
    return {round:a.round,reason:a.reason,hit:a.hit,dead:a.dead,risk:a.risk,guards:a.guards,
      prepared:b?.guards??null,left:end?.guards??null,sent:b?.sent??0,reserve:a.keep,funds:a.funds,
      after:b?.funds??null,cost:b?a.funds-b.funds:0}
  })
  const count=kind=>orders.filter(e=>e.action.kind===kind).length
  const details={moves:count('move'),recruits:count('recruit'),items:count('use'),skills:count('skill'),ward:count('order')}
  const first=changed?{ordinal:common+1,round:d.trace[common][1],prior:prior.trace[common][2],action:d.trace[common][2]}:null
  const novel=Object.values(r.results).every(o=>o.hash!==d.hash)
  console.log(index,i,seat,arm,'orders',orders.length,'first',first?.ordinal,'kills',next.kills,'won',result.win,'round',result.rounds)
  const stationary=one.observations.filter(k=>k.value.stage.startsWith('station-')||k.value.stage==='candidate-screen'||k.value.stage.startsWith('renew'))
  return {stationary,index,i,seat,players,group:t.group,arm,mode:map.config.mode,fog:map.config.fog,prior:t.prior,
    priorLink:t.link,link,common,changed,novel,first,alerts:turns,actions:orders.length,...details,
    decision:decisions[0]?.offset??null,old:report,result,report:next}
}
function totals(rows){
  const count=f=>rows.filter(f).length
  return {n:rows.length,alerted:count(t=>t.alerts.some(a=>a.reason)),acted:count(t=>t.actions),
    changed:count(t=>t.changed),novel:count(t=>t.novel),won:count(t=>t.result.win),attacked:count(t=>t.report.own.length),
    kills:count(t=>t.report.kills>0),gate:count(t=>t.decision!=null),survived9:count(t=>t.report.alive>9||t.result.win),
    moves:count(t=>t.moves),recruits:count(t=>t.recruits),items:count(t=>t.items),skills:count(t=>t.skills),
    commands:rows.reduce((n,t)=>n+t.result.actions,0)}
}
export function run(verify=false){
  const {plan,key,plans,dir}=setup()
  console.log(key)
  write(dir,'plan',plan,verify)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    for(const t of plan.tasks){
      const {i,index,seat,ref}=t,{p,r}=plans.get(index),map=p.maps.find(m=>m.i===i)
      const control=verified(join(t.fromResume?source:root,String(index),ref),ref,map,seat,'prior')
      assert.equal(control.link,t.link)
      assert.deepEqual(check(M,map,control.one,seat),control.receipt)
      assert.ok(!control.one.observations.some(o=>o.value.stage==='decision'))
      const report=metrics(M,map,control.one.data,seat,'prior')
      const pair=methods.map(arm=>trial(M,mask,dir,key,t,control.one,report,p,r,map,arm,verify))
      rows.push(...pair)
      write(dir,'batch-'+index,pair,verify)
    }
    const group=fn=>Object.fromEntries([...Map.groupBy(rows,fn)].map(([k,a])=>[k,totals(a)]))
    const targets=new Set(rows.filter(r=>r.result.win).map(t=>t.index))
    const summary={key,hash:digest(rows),...totals(rows),different:plan.tasks.filter(t=>new Set(rows.filter(r=>r.index===t.index).map(r=>r.result.hash)).size===2).length,
      unique:new Set(rows.map(r=>r.result.hash)).size,byMethod:group(t=>t.arm),byPlayers:group(t=>t.players),rescued:targets.size}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
if(import.meta.main)run(process.argv.includes('--verify'))
