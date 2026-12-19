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
import {harbor} from './mistvale-evolution-inlet-harbor-policy.mjs'

import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'

const revision=version([...sources('mistvale-evolution-inlet-harbor-rescue.mjs')])
const groups=['leaders/open/3','leaders/open/4']
export function select(cohort){
  return [...Map.groupBy(cohort.filter(t=>t.uncovered&&t.decision!=null)
    .sort((a,b)=>a.index-b.index||a.i-b.i||a.seat-b.seat),t=>t.index).values()]
    .flatMap(rows=>rows.slice(0,2)).slice(0,12)
}
function setup(){
  const cohort=[],grids=[],plans=new Map(),split='search',engine=environment()
  for(let index=184;index<=191;index++){
    const stamp=get(root,'batch-'+index),key=stamp.grid,dir=join(root,String(index),key)
    const plan=get(dir,'plan'),rows=get(dir,'rows')
    assert.deepEqual(get(dir,'summary'),stamp)
    assert.deepEqual([digest(plan),stamp.hash,plan.index,plan.parent,plan.config.split,plan.config.engine,plan.config.opponent],
      [key,digest(rows),index,parent,split,engine,opponent])
    assert.equal(rows.length,108)
    assert.deepEqual(get(source,'batch-'+index),plan.stamp)
    const resume=join(source,String(index),plan.stamp.key)
    assert.equal(digest(get(resume,'plan')),plan.stamp.key)
    grids.push({index,key,ref:plan.stamp.key})
    plans.set(index,plan)
    const maps=plan.maps.filter(m=>groups.includes(domain(m.config)))
    assert.equal(maps.length,4)
    for(const map of maps){
      const group=domain(map.config)
      assert.deepEqual(map.seats,Array.from({length:map.players},(_,i)=>i))
      for(const seat of map.seats){
        const i=map.i,match=r=>r.i===i&&r.seat===seat,t=rows.find(match)
        assert.deepEqual([t.group,t.index,t.players,Object.keys(t.results)],[group,index,map.players,menu(group)])
        const item=plan.tasks.find(match).items.find(t=>t.arm==='prior')
        assert.equal(item.from,'prior')
        const ref=item.link?plan.stamp.key:key,loc=item.link?resume:dir
        const {one,link}=verified(loc,ref,map,seat,'prior')
        assert.deepEqual([link,one.data.combat,one.data.repairs,terminal(one.data,seat)],[t.links.prior,t.combat,[],t.results.prior])
        if(item.link)assert.equal(link,item.link)
        const decisions=one.observations.filter(o=>o.value.stage==='decision')
        assert.ok(decisions.length<=1)
        let decision=null
        if(decisions.length){
          const {offset,value}=decisions[0]
          assert.equal(value.arm,'prior')
          const [actor,round,action]=one.data.trace[offset-1]
          assert.deepEqual([actor,round,action.kind],[seat,value.round,'attack'])
          decision={offset,round,target:action.target}
        }
        const results=Object.values(t.results)
        const uncovered=!results.some(a=>a.win)
        cohort.push({index,i,seat,players:map.players,group,ref,link,fromResume:!!item.link,
          prior:t.results.prior,uncovered,decision,variants:results.length,distinct:new Set(results.map(a=>a.hash)).size})
      }
    }
  }
  assert.equal(cohort.length,112)
  const picks=select(cohort)
  assert.ok(picks.every(t=>t.players===4),'Original Harbor policy was validated for four players only')
  const plan={revision,grids,split,engine,opponent,cohort,picks,arm:'harbor-rescue',
    sampling:'First two by map and seat per batch where no grid arm wins and prior observed its decision. Up to twelve.'}
  const key=digest(plan),dir=join(home,'../inlet-harbor-rescue',key)
  return {plan,key,plans,dir}
}
function count(cohort,rows){
  const n=cohort.length,uncovered=cohort.filter(t=>t.uncovered).length,before=n-uncovered
  const gained=rows.filter(t=>t.result.win).length
  return {n,before,uncovered,triggered:cohort.filter(t=>t.decision).length,
    eligible:cohort.filter(t=>t.decision&&t.uncovered).length,attempted:rows.length,
    changed:rows.filter(t=>t.changed).length,gained,after:before+gained,remaining:uncovered-gained}
}
export function run(verify=false){
  const {plan,key,plans,dir}=setup()
  console.log(key)
  write(dir,'plan',plan,verify)
  const rows=[]
  if(plan.picks.length){
    const M=native(),restore=installKnownForts(M),mask=protectedView(M)
    try{
      for(const t of plan.picks){
        const {i,index,seat,decision,ref}=t,p=plans.get(index),map=p.maps.find(m=>m.i===i)
        const original=verified(join(t.fromResume?source:root,String(index),ref),ref,map,seat,'prior')
        const prior=original.one.data,report=metrics(M,map,prior,seat,'prior')
        assert.deepEqual(check(M,map,original.one,seat),original.receipt)
        const kill=report.own.find(t=>t.removed)
        assert.deepEqual([kill.offset+1,kill.target,kill.round],[decision.offset,decision.target,decision.round])
        const drive=(...args)=>harbor(...args,p.config.player)
        const {one,link,receipt}=runOne(M,mask,map,seat,plan.arm,dir,key,drive,verify,false)
        const d=one.data,result=terminal(d,seat),common=prefix(prior.trace,d.trace)
        const gate=one.observations.find(o=>o.value.stage==='harbor-start')
        assert.deepEqual([gate?.offset,gate?.value.round],[decision.offset,decision.round])
        assert.ok(common>=decision.offset)
        const changed=d.hash!==prior.hash
        if(changed)assert.equal(d.trace[common][0],seat)
        assert.deepEqual([d.repairs,d.combat,d.hash,receipt.n],[[],prior.combat,receipt.hash,d.trace.length])
        for(const e of one.orders[seat])assert.deepEqual(d.trace[e.offset],[seat,e.round,e.action])
        const next=metrics(M,map,d,seat,plan.arm),actions=one.orders[seat].filter(e=>e.stage==='command/harbor')
        const row={...t,arm:plan.arm,link,result,common,changed,
          first:changed?{ordinal:common+1,prior:prior.trace[common][2],action:d.trace[common][2]}:null,
          old:report,report:next,events:actions.length,reasons:Object.fromEntries([...Map.groupBy(actions,x=>x.why)].map(([k,a])=>[k,a.length]))}
        rows.push(row)
        console.log(i,seat,decision.round,common,actions.length,result.win,next.kills)
      }
    }finally{mask.close();restore()}
  }
  const summary={key,hash:digest(rows),...count(plan.cohort,rows),
    groups:groups.map(group=>({group,...count(plan.cohort.filter(t=>t.group===group),rows.filter(t=>t.group===group))})),
    batches:plan.grids.map(({index})=>({index,...count(plan.cohort.filter(t=>t.index===index),rows.filter(t=>t.index===index))}))}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  console.log(summary.groups)
}
if(import.meta.main)run(process.argv.includes('--verify'))
