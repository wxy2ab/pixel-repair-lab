import assert from 'node:assert/strict'
import {family,domain,fitGroup,schedule} from './mistvale-evolution-inlet-flow.mjs'
import {release} from './mistvale-evolution-tideline-gate.mjs'
import {plans as recruitment} from './mistvale-evolution-tideline-draft.mjs'
import {grow,routes} from './mistvale-evolution-tideline-growth.mjs'
import {sweep,options} from './mistvale-evolution-inlet-sweep-policy.mjs'
import {duel,plans as shelter} from './mistvale-evolution-inlet-duel.mjs'
import {burst,plans as attack} from './mistvale-evolution-inlet-burst.mjs'
import {prepare,openings} from './mistvale-evolution-tideline-march.mjs'
import {control,branches} from './mistvale-evolution-inlet-field.mjs'
import {choose} from './mistvale-evolution-inlet-model.mjs'
const waves={
  needle:options.needle,raid:{...options.needle,stop:6},
  late:{...options.needle,start:6,go:7,stop:7},
  relief:{...options.torrent,stop:7}
}
export function controller(group,arm,{player,model}){
  if(arm==='base')return (_M,_ctx,base)=>base
  if(group.includes('/limited/')){
    if(recruitment[arm])return (...p)=>release(...p,recruitment[arm])
    if(routes[arm])return (...p)=>grow(...p,routes[arm])
  }else if(group.startsWith('eliminate/')){
    if(waves[arm])return (...p)=>sweep(...p,waves[arm])
  }else if(group==='leaders/open/2'){
    if(shelter[arm])return (...p)=>duel(...p,shelter[arm],player)
    if(attack[arm])return (...p)=>burst(...p,attack[arm],player)
  }else{
    if(arm==='stores')return (...p)=>prepare(...p,openings.stores,player)
    if(branches.includes(arm)||arm==='selector')
      return (...p)=>control(...p,player,arm==='selector'?x=>choose(model,x):()=>arm)
  }
  throw Error('Unknown policy '+group+'/'+arm)
}
// Frozen before the batch. Rotate calendar slots past a promoted arm.
// One map, one assignment for every seat, no seed or outcome in routing.
export function allocate(maps,index,history){
  assert.ok(history.every(t=>t.index<index))
  assert.ok(maps.length===36&&maps.every(t=>t.index===index))
  const states={},tasks=[]
  for(const [group,rows] of Map.groupBy(maps,t=>domain(t.config))){
    const state=states[group]=fitGroup(group,history),arms=family(group)
    assert.equal(rows.length,group.includes('/limited/')?4:2)
    let collision=0
    for(const [ordinal,{i}] of rows.entries()){
      let calendar=schedule(group,index,ordinal)
      if(calendar===state.active){
        const available=arms.filter(a=>a!==state.active)
        calendar=available[(index-181+collision++)%available.length]
      }
      tasks.push({i,group,calendar,active:state.active,ref:state.ref})
    }
  }
  assert.equal(Object.keys(states).length,12)
  return {states,tasks}
}
