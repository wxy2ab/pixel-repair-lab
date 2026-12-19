import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,get,grid} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {read,root as boards} from './mistvale-evolution-inlet-shoal-board.mjs'
import {root} from './mistvale-evolution-inlet-shoal-study.mjs'
import {predict,decide} from './mistvale-evolution-inlet-shoal-value.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
const eq=assert.deepEqual
export function fixtures(weights){
  const {model,common}=weights,stages=new Map(),rows=get(root,'test')
  const summary=get(root,'summary'),plan=get(root,'plan'),all=[]
  eq([plan.split,summary.plan,summary.test,digest(get(boards,'summary'))],
    ['search',digest(plan),digest(rows),plan.archive])
  for(let index=205;index<=210;index++){
    const fields=read(index),stamp=get(grid,'batch-'+index),dir=join(grid,String(index),stamp.grid)
    const schedule=get(dir,'plan'),table=get(dir,'rows')
    eq([schedule.config.split,digest(schedule),digest(table)],['search',stamp.grid,stamp.hash])
    stages.set(index,{dir,grid:stamp.grid,plan:schedule,table})
    for(const [j,t] of table.entries()){
      const {i,seat,group}=t,map=schedule.maps.find(m=>m.i===i),c=scene(map.config,seat)
      const row=rows[all.length],{x}=fields[j],arm=decide(predict(model,c,x),common)
      eq([row.i,row.seat,row.group,row.c,row.results,row.routes.map,fields[j].i,fields[j].seat],
        [i,seat,group,c,t.results,arm,i,seat])
      all.push({i,index,j,seat,c,group,x,arm,results:t.results})
    }
  }
  eq(all.length,648)
  // One natural route per opening selected by the frozen model. Prefer
  // a distinct post-kill trajectory where there is one, then shorter games.
  const cases=[]
  for(const [arm,candidates] of Map.groupBy(all,t=>t.arm)){
    const alias=t=>+(t.results.prior?.hash===t.results[arm].hash)
    candidates.sort((a,b)=>alias(a)-alias(b)||a.results[arm].actions-b.results[arm].actions)
    const {i,index,j,seat,group,c,x}=candidates[0]
    const src=stages.get(index),ref=src.table[j],map=src.plan.maps.find(m=>m.i===i)
    const {one,link,receipt}=artifact(src,j,arm)
    const d=one.data
    eq([link,d.combat,d.repairs,receipt.hash,receipt.n,terminal(d,seat)],
      [ref.links[arm],ref.combat,[],d.hash,d.trace.length,ref.results[arm]])
    const fields=x&&model.norm.keys.map(k=>x[k])
    cases.push({i,group,arm,index,seat,c,fields,map,link,game:one})
  }
  cases.sort((a,b)=>a.game.data.trace.length-b.game.data.trace.length)
  return {cases,inputs:all.map(({c,x})=>({c,x})),choices:all.map(t=>t.arm)}
}
