import assert from 'node:assert/strict'
import {join} from 'node:path'
import {digest,get,grid,stage} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {family} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {panel} from './mistvale-evolution-inlet-shoal-fit.mjs'

const eq=assert.deepEqual
export function fixtures(weights){
  const stages=new Map(),all=[]
  const rows=panel(205,210)
  for(let index=205;index<=210;index++){
    const s=stage(index),dir=join(grid,String(index),s.stamp.grid)
    const plan=get(dir,'plan'),table=get(dir,'rows')
    eq([plan.config.split,digest(plan),digest(table)],['search',s.stamp.grid,s.stamp.hash])
    stages.set(index,{dir,grid:s.stamp.grid,plan,table})
    for(const [j,t] of table.entries()){
      const {i,seat,group}=t,map=s.maps.get(i),c=scene(map.config,seat)
      const row=rows[all.length]
      eq([row.i,row.seat,row.group,row.c,row.results],[i,seat,group,c,t.results])
      const {sides,victory,mode,size,fog,richness,townLimits}=map.config
      const view={side:0,seat,round:1,config:{sides,victory,mode,size,fog,richness,townLimits,race:c.race}}
      all.push({i,index,j,seat,c,group,view,chosen:pick(weights,c),category:family(c),results:t.results})
    }
  }
  eq(all.length,648)
  const cases=[]
  for(const [category,arms] of Object.entries({...weights.groups,town:weights.town})){
    const choices=all.filter(q=>q.category===category)
    let full=false
    for(const arm of ['base',...arms.arms]){
      const order=choices.filter(q=>q.results[arm]).sort((a,b)=>
        +(a.chosen!==arm)- +(b.chosen!==arm)||+(a.results[arm].rounds<7)- +(b.results[arm].rounds<7)||
        a.results[arm].actions-b.results[arm].actions)
      const t=order[0],{i,index,j,seat,chosen,group,c}=t
      const src=stages.get(index),ref=src.table[j],map=src.plan.maps.find(m=>m.i===i)
      const {one,link,receipt}=artifact(src,j,arm)
      const d=one.data
      eq([link,d.combat,d.repairs,receipt.hash,receipt.n,terminal(d,seat)],
        [ref.links[arm],ref.combat,[],d.hash,d.trace.length,t.results[arm]])
      const forced=chosen!==arm
      const complete=!full&&!forced
      if(complete)full=true
      cases.push({category,i,group,arm,chosen,forced,complete,index,seat,c,map,link,game:one})
    }
    assert.ok(full)
  }
  return {cases,inputs:all.map(t=>t.view),choices:all.map(t=>t.chosen)}
}
// Test-only intervention. Never incorporated into the release HTML.
// Preserve all tactical weights, override a single first-turn choice.
export function force(w,category,arm){
  if(category==='town'){
    if(arm==='base'){w.rule={mode:'base'};return}
    w.rule={mode:'compete',cost:0,bonus:0,limit:1}
  }
  const head=category==='town'?w.town:w.groups[category]
  const a=category==='town'?head.rates:head.live[w.live.kind]
  for(const row of a)row.fill(0)
  if(arm!=='base')a[2*head.arms.indexOf(arm)][0]=1
}
