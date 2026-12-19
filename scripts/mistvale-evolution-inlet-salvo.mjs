// Same openings, changing only late play. "rescue" has known failures.
// "panel" is assigned by map and seat before consulting the outcome.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-cairn-arena.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {opponent,runOne} from './mistvale-evolution-tideline-base.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {actor,root as grid} from './mistvale-evolution-inlet-grid.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as films,signals} from './mistvale-evolution-inlet-film.mjs'
import {home} from './mistvale-evolution-inlet-panel.mjs'
import {salvo,firstRound} from './mistvale-evolution-inlet-salvo-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-salvo.mjs')])
export const variants=['order','focus']
export function select(rows,mode,index){
  const subset=rows.filter(t=>t.group.includes('/limited/'))
  if(mode==='panel'){
    const group=(index%2?'leaders':'eliminate')+'/limited/'+(2+index%3)
    const m=subset.find(t=>t.group===group)
    return [{i:m.i,seat:index%m.players,arm:'base'}]
  }
  assert.equal(mode,'rescue')
  for(const t of subset){
    if(Object.values(t.results).some(y=>y.win))continue
    const arm=Object.keys(t.results).find(k=>t.results[k].timeout&&!t.film[k].fallen)
    if(arm)return [{i:t.i,seat:t.seat,arm}]
  }
  return []
}
function source(index){
  const name='batch-'+index,stamp=get(grid,name),film=get(films,name)
  const dir=join(grid,String(index),stamp.grid),plan=get(dir,'plan'),rows=get(dir,'rows')
  assert.deepEqual([digest(plan),plan.index,plan.config.engine,plan.config.split,plan.config.opponent,digest(rows)],
    [stamp.grid,index,environment(),'search',opponent,stamp.hash])
  assert.deepEqual([film.index,film.stamp,digest(film.rows)],[index,stamp,film.hash])
  for(const [j,t] of rows.entries()){
    const f=film.rows[j]
    assert.deepEqual([f.i,f.seat],[t.i,t.seat])
    t.film=f.arms
  }
  return {grid:stamp.grid,dir,plan,rows,stamp,film:film.hash}
}
function trial(M,mask,stage,task,out,key,verify){
  const {index,i,seat,arm}=task,{plan,rows}=stage
  const j=rows.findIndex(t=>t.i===i&&t.seat===seat)
  const map=plan.maps.find(m=>m.i===i),{group,results,links,combat}=rows[j]
  const reference=artifact(stage,j,arm)
  const old=reference.one.data
  assert.deepEqual([old.combat,reference.link,terminal(old,seat)],[combat,links[arm],results[arm]])
  const opening=actor(group,arm,plan.config)
  const read=(item)=>{
    const {one,link}=item,{trace,result}=one.data
    const y=terminal(one.data,seat),log=signals(trace,result,seat)
    return {link,y,active:log.active,fallen:log.fallen,bodies:log.bodies,shots:log.shots,
      wards:log.wards,actions:trace.length}
  }
  const detail={...task,group,old:read(reference)}
  for(const k of variants){
    const driver=(P,ctx,base,record)=>salvo(P,ctx,opening(P,ctx,base,record),record,k)
    const item=runOne(M,mask,map,seat,k,out,key,driver,verify,false)
    const {one}=item,{trace}=one.data
    assert.deepEqual([one.data.combat,one.data.repairs],[combat,[]])
    const orders=one.orders[seat].filter(a=>a.stage==='command/salvo')
    for(const {offset,round,action} of orders){
      assert.ok(round>=firstRound)
      assert.deepEqual(trace[offset],[seat,round,action])
    }
    const start=orders[0]?.offset??trace.length
    assert.deepEqual(old.trace.slice(0,start),trace.slice(0,start))
    if(!orders.length)assert.equal(one.data.hash,old.hash)
    let d=start
    while(d<trace.length&&d<old.trace.length&&JSON.stringify(trace[d])===JSON.stringify(old.trace[d]))d++
    if(d<trace.length||d<old.trace.length)assert.ok(orders.length&&d>=start)
    detail[k]={...read(item),orders:orders.filter(t=>t.action.kind==='order').length,
      focus:orders.filter(t=>t.action.kind==='attack').length,first:orders[0]?.round??null,
      split:one.data.hash===old.hash?null:{command:d+1,was:old.trace[d],now:trace[d]}}
  }
  return detail
}
export function summary(rows){
  const count=fn=>rows.filter(fn).length
  const totals={}
  for(const k of ['old',...variants]){
    const more=count(t=>!t.old.y.win&&t[k].y.win),lost=count(t=>t.old.y.win&&!t[k].y.win)
    totals[k]={wins:count(t=>t[k].y.win),more,lost,timeout:count(t=>t[k].y.timeout),
      aliveTimeout:count(t=>t[k].y.timeout&&!t[k].fallen),active:count(t=>t[k].first),
      changed:count(t=>t[k].y.hash!==t.old.y.hash)}
  }
  return {seats:rows.length,totals,different:count(t=>t.order.y.hash!==t.focus.y.hash),
    newWins:rows.filter(t=>!t.old.y.win&&variants.some(k=>t[k].y.win)).map(t=>t.i+'/'+t.seat),
    commands:rows.reduce((s,t)=>s+t.order.actions+t.focus.actions,0)}
}
export function run(mode,verify){
  assert.ok(['rescue','panel'].includes(mode))
  const stages=new Map(),tasks=[],inputs=[]
  for(let index=184;index<=193;index++){
    const s=source(index)
    stages.set(index,s)
    inputs.push({index,stamp:s.stamp,film:s.film})
    tasks.push(...select(s.rows,mode,index).map(t=>({index,...t})))
  }
  const plan={revision,mode,split:'search',inputs,tasks,variants,firstRound}
  const key=digest(plan),out=join(home,'salvo',key)
  const closed=verify||existsSync(join(out,'summary.json')),release=verify?()=>{}:lock(out)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    write(out,'plan',plan,closed)
    console.log(JSON.stringify({key,mode,verify,tasks:tasks.length}))
    const rows=[]
    for(const t of tasks){
      const one=trial(M,mask,stages.get(t.index),t,out,key,closed)
      rows.push(one)
      write(out,'batch-'+t.index,one,closed)
      console.log(t.index,t.i,t.seat,...variants.map(k=>[one[k].orders,one[k].focus,one[k].y.win,one[k].fallen]))
    }
    const stats={key,mode,hash:digest(rows),...summary(rows)}
    write(out,'rows',rows,closed)
    write(out,'summary',stats,closed)
    console.log(JSON.stringify(stats))
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(process.argv[2],process.argv.includes('--verify'))
