// Read-only SEARCH fixtures. Only the test harness sees archive offsets,
// opponent commands, route identities and terminal labels.
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {join} from 'node:path'
import {open,play} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {environment,root} from './mistvale-evolution-jobs.mjs'
import {get,verified} from './mistvale-evolution-cairn-arena.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {validate,opponent} from './mistvale-evolution-tideline-base.mjs'
import {game} from './mistvale-evolution-estuary-series.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {root as grid} from './mistvale-evolution-inlet-grid.mjs'
import {player,policies} from './mistvale-evolution-inlet-junction-policy.mjs'

const revision='4e622b80734b3ede1b7d390cb9b121e3db624589b3d36b65f4cd3c18a4de72f7'
export const series=join(root,'training/mistvale/evolution/inlet/contact-series',revision)
const last='79a4666c3bb0dea2285819eacb9a37186deb48066fd9088d928d3491f5ddef1d'
export function fixtures(){
  const plan=get(series,'plan')
  assert.deepEqual([plan.split,plan.revision],['search',revision])
  const jobs=new Map([[7515,0],[7414,1],[7420,2],[7155,1]])
  let chain=digest(plan)
  const samples=[]
  for(let n=1;n<=91;n++){
    const stamp=get(series,'map-'+n),job=plan.jobs[n-1],{map,source}=job
    assert.deepEqual([stamp.i,stamp.chain],[map.i,chain])
    chain=digest(stamp)
    const seat=jobs.get(map.i)
    if(seat===undefined)continue
    validate([map],'search')
    const d=join(series,String(map.i)),spec=get(d,'plan'),rows=get(d,'rows'),t=rows[seat]
    assert.deepEqual([spec.job,spec.split,digest(spec),digest(rows),t.seat],
      [job,'search',stamp.key,stamp.hash,seat])
    const dir=join(grid,String(map.index),source),stage=get(dir,'plan')
    assert.deepEqual([digest(stage),stage.config.split,stage.config.engine,stage.config.opponent],
      [source,'search',environment(),opponent])
    const j=stage.tasks.findIndex(v=>v.i===map.i&&v.seat===seat)
    const items={base:artifact({dir,plan:stage,grid:source},j,'base')}
    for(const arm of policies){
      const item=items[arm]??=t.alias[arm]?items[t.alias[arm]]:verified(d,stamp.key,map,seat,arm)
      const {one:{data},receipt}=item
      assert.deepEqual([item.link,data.combat,data.hash,traceHash(data.trace),receipt.repairs,data.repairs],
        [t.links[arm],items.base.one.data.combat,t.results[arm].hash,receipt.hash,0,[]])
    }
    samples.push({map,seat,items})
  }
  assert.equal(chain,last)
  assert.equal(samples.length,jobs.size)
  return samples
}

// Offline verification uses only command equality at the current step.
// Retain a route even when hundreds of actions agree but later ones differ.
export function forks(sample,desired){
  const {items,seat}=sample
  let alive=[...policies]
  const trace=items[desired].one.data.trace,events=[]
  for(const [offset,[k,round]] of trace.entries()){
    const byAction=[]
    for(const arm of alive){
      const step=items[arm].one.data.trace[offset]
      assert.deepEqual(step.slice(0,2),[k,round])
      let group=byAction.find(t=>isDeepStrictEqual(t.action,step[2]))
      if(!group)byAction.push(group={action:step[2],arms:[]})
      group.arms.push(arm)
    }
    if(byAction.length===1)continue
    assert.equal(k,seat,'An opponent diverged before the target')
    const groups=byAction.map(t=>t.arms)
    events.push({offset,round,groups})
    alive=groups.find(g=>g.includes(desired))
    if(alive.length===1)break
  }
  for(const arm of alive)assert.deepEqual(items[arm].one.data.trace,trace)
  return events
}

// Recompute the whole target policy from the opening. Archived commands
// are used solely for the other seats, outside any policy callback.
function targetOnly(M,mask,sample,desired,build){
  const {map,seat,items}=sample,g=open(map.config)
  try{
    const reference=items[desired].one.data
    const view=g.view,combat=g.s.rng=g.s.rng>>>0,terrain=digest(M.mapOf(view()).tiles)
    assert.deepEqual([combat,terrain],[reference.combat,map.terrain])
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],observations=[],orders=map.seats.map(()=>[])
    const dead=()=>assert.fail('No repairs or shared driver allowed')
    const ctx={fallback:dead,notify:e=>orders[seat].push({...structuredClone(e),offset:trace.length})}
    const record=value=>observations.push({offset:trace.length,value})
    const guarded=mask.wrap(checked(M,ctx,build(M,ctx,dead,record),dead))
    const players=map.seats.map(k=>k===seat?guarded:()=>({
      next:()=>structuredClone(reference.trace[trace.length][2])
    }))
    const result=play(g,players,undefined,(v,k,a)=>{
      const step=[k,v.round,a]
      assert.deepEqual(step,reference.trace[trace.length])
      const observation=observations.at(-1)
      if(observation?.offset===trace.length){
        const visible=v.units.filter(u=>u.side&&u.hp>0&&!u.z&&!u.guard&&!u.transport&&
          (!v.fog||M.explored(v,u)))
        assert.equal(observation.value.x.visible,visible.length)
      }
      trace.push(step)
    })
    return {data:{combat,terrain,trace,hash:traceHash(trace),result,repairs:[]},
      observations,orders,calls:orders.map(()=>null)}
  }finally{g.dispose()}
}
export function confirm(M,mask,sample,desired,{allSeats=false,share=true}={}){
  const {map,seat,items}=sample
  const states=[]
  const build=player(state=>{states.push(state);return desired},{share})
  const actual=allSeats?game(M,mask,map,seat,build):targetOnly(M,mask,sample,desired,build)
  assert.deepEqual(actual.data,items[desired].one.data)
  assert.deepEqual(check(M,map,actual,seat),items[desired].receipt)
  assert.deepEqual(actual.observations.map(t=>t.value),
    states.map(t=>({stage:'junction',...t,picked:desired})))
  const cuts=actual.observations.map(({offset,value})=>({
    offset,round:value.x.round,groups:value.options.map(t=>t.arms)
  }))
  assert.deepEqual(cuts,forks(sample,desired))
  return {i:map.i,seat,desired,allSeats,share,actions:actual.data.trace.length,hash:actual.data.hash,cuts,states}
}
export function run(){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const rows=[]
    for(const sample of fixtures()){
      const {i}=sample.map
      if(i===7515)rows.push(confirm(M,mask,sample,'base',{allSeats:true}))
      if(i===7414)rows.push(confirm(M,mask,sample,'focus'))
      if(i===7420)for(const arm of ['focus','paired'])rows.push(confirm(M,mask,sample,arm))
      if(i===7155){
        rows.push(confirm(M,mask,sample,'early',{allSeats:true}))
        rows.push(confirm(M,mask,sample,'early',{share:false}))
      }
    }
    return rows
  }finally{mask.close();undo()}
}
if(import.meta.main)for(const {states,...row} of run())console.log(JSON.stringify(row))
