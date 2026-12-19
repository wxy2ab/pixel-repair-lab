// Refit from whole prior maps. Historical first-eligible comparisons
// and chronological live decisions can train a player. Suffix-selected
// probes and outcome-directed branches can train only a search planner.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {modes,vector} from './mistvale-evolution-inlet-ladder-policy.mjs'
export function target(t){
  assert.ok([-1,0,1].includes(t.delta)&&[-1,0,1].includes(t.preference))
  return t.delta||.12*t.preference
}
function weights(rows,f){
  if(!rows.length)return null
  assert.ok(rows.every(t=>t.w>0&&Number.isFinite(t.w)&&t.v.length===rows[0].v.length&&t.v.every(Number.isFinite)))
  return ridge(rows,20,t=>[f(t)])[0]
}
export function first(rows){
  const usable=rows.filter(t=>t.route==='live'||t.route==='paired')
  return {n:usable.length,live:weights(usable,target),margin:.04}
}
export function fit(actions,orders,diag){
  const data=orders.filter(t=>t.ordinal===0)
  return {...first(actions),observations:data.length,
    team:weights(data,target),threshold:diag.bad>=2?.15:.04,
    rescue:weights(orders.filter(t=>!t.won),t=>t.better),
    refine:weights(orders.filter(t=>t.won),t=>t.better),
    wide:diag.dry>=3}
}
export function sample(c,e,k,ordinal,b,y){
  const better=+improves(b,y)
  return {v:vector(c,e,k),k,ordinal,won:b.win,delta:+y.win-Number(b.win),
    better,preference:better-Number(improves(y,b)),w:3/c.sides/2}
}
export function order(c,e,model,won){
  const w=won?model.refine:model.rescue
  return modes.slice().sort((a,b)=>value(w,vector(c,e,b))-value(w,vector(c,e,a)))
}
// The extra search branch is retrospective and cannot supply live labels.
export function extra(c,events,model,won){
  if(!model.wide||events.length<2)return null
  const w=won?model.refine:model.rescue,pool=[]
  for(let ordinal=1;ordinal<events.length;ordinal++)for(const k of modes){
    const e=events[ordinal],score=value(w,vector(c,e,k))+.001*e.options[0].swing
    pool.push({ordinal,k,score})
  }
  return pool.sort((a,b)=>b.score-a.score)[0]
}
