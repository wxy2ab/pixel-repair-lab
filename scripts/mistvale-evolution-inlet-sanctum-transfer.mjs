import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native,sources,check} from './mistvale-evolution-toll-eval-control.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {environment,version} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {runOne,validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {situation} from './mistvale-evolution-toll-position.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {metrics} from './mistvale-evolution-delta-hard-observe.mjs'
import {prefix} from './mistvale-evolution-inlet-finish-origin.mjs'

import {baseline} from './mistvale-evolution-inlet-sanctum-origin.mjs'
import {guard,methods} from './mistvale-evolution-inlet-sanctum-policy.mjs'
import {intercept,methods as patrols} from './mistvale-evolution-inlet-sanctum-outer-policy.mjs'
import {assess} from './mistvale-evolution-inlet-sanctum-run.mjs'
const histories=[['run','3e50bc94a0e42dd3fae68ae9da07fe855e72e25e5be45c8ff3f17f278a413ac6'],['outer','9f1d36126816f1636f0ead2ee78f6d84985b619cab1f33b3e629102e7cc6dc14']]
function samples(){
  const bank=get(join(home,'../inlet-gap-bank'),'manifest')
  assert.equal(bank.split,'search')
  const pairs=bank.maps.map((map,j)=>({j:j+1,map})).filter(t=>t.map.cell.startsWith('3/leaders/strict/war/3/all/')).slice(0,2)
  assert.deepEqual(pairs.map(t=>t.map.i),[432001,432004])
  validate(pairs.map(t=>t.map),'search')
  const tasks=pairs.flatMap(({map,j})=>map.seats.filter(seat=>j>1||seat!==1).map(seat=>({j,map,seat})))
  assert.equal(tasks.length,5)
  return tasks
}
function select(){
  const pool=[]
  for(const [name,key] of histories){
    const dir=join(home,'../inlet-sanctum-'+name,key),p=get(dir,'plan')
    const rows=get(dir,'rows'),s=get(dir,'summary')
    assert.deepEqual([digest(p),p.split,p.opponent,p.engine,digest(rows),p.map.i,p.seat],[key,'search',opponent,environment(),s.hash,432001,1])
    for(const t of rows)pool.push({name,arm:t.arm,q:p.methods[t.arm],link:t.link,win:t.result.win,kills:t.report.kills,engaged:t.report.own.length>0,alive:t.report.alive,losses:t.result.losses})
  }
  return pool.sort((a,b)=>Number(b.win)-Number(a.win)||b.kills-a.kills||Number(b.engaged)-Number(a.engaged)||b.alive-a.alive||a.losses-b.losses)
}
export function run(verify=false){
  const ranked=select(),tasks=samples(),best=ranked[0]
  const plan={revision:version([...sources('mistvale-evolution-inlet-sanctum-transfer.mjs')]),histories,ranked,tasks,
    split:'search',opponent,engine:environment(),selection:'Complete the first map, then rotate all seats of the next 3/leaders/strict/war/3/all/ cell.'}
  const key=digest(plan),dir=join(home,'../inlet-sanctum-transfer',key)
  write(dir,'plan',plan,verify)
  console.log(key,best.arm)
  const policy=best.name==='run'?guard:intercept
  assert.deepEqual(best.q,(best.name==='run'?methods:patrols)[best.arm])
  const drive=(...args)=>policy(...args,best.q)
  const M=native(),restore=installKnownForts(M),mask=protectedView(M),rows=[]
  try{
    for(const {j,map,seat} of tasks){
      const {map:original,trial}=baseline(j,'base',seat)
      assert.deepEqual(original,map)
      assert.deepEqual(check(M,map,trial.one,null),trial.receipt)
      const prior=terminal(trial.one.data,seat),old=metrics(M,map,trial.one.data,seat,'base')
      const row=assess(M,mask,dir,key,trial,map,seat,best.arm,drive,verify)
      const info={...row,prior,old}
      rows.push(info)
      write(dir,'row-'+map.i+'-'+seat,info,verify)
      console.log('prior',prior.win,old.alive)
    }
    const summary={key,hash:digest(rows),n:rows.length,arm:best.arm,commands:rows.reduce((s,t)=>s+t.result.actions,0),
      prior:rows.filter(t=>t.prior.win).length,wins:rows.filter(t=>t.result.win).length,changed:rows.filter(t=>t.changed).length,
      gained:rows.filter(t=>t.result.win&&!t.prior.win).map(t=>[t.i,t.seat]),lost:rows.filter(t=>!t.result.win&&t.prior.win).map(t=>[t.i,t.seat])}
    write(dir,'rows',rows,verify)
    write(dir,'summary',summary,verify)
    console.log(summary)
  }finally{mask.close();restore()}
}
