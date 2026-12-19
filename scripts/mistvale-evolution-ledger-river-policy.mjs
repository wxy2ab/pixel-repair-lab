// Single strategic edits. The only branch predicates are public fields in
// the legal menu. No outcome, map identifier or sampling key enters play.
import assert from 'node:assert/strict'
import {signature} from './mistvale-evolution-river-distinct.mjs'
import {mark} from './mistvale-evolution-concert-repair-trial.mjs'

export const arms={
  draft:['levy','battery'],muster:['guard','levy'],range:['guard','battery'],
  train:['levy','guard'],advance:['guard','march']
}
export const opening=6
export const candidates=Object.keys(arms).flatMap(k=>k==='advance'?[k]:[k,k+'-opening',k+'-later'])
export function branch(key){
  assert.ok(key==='base'||candidates.includes(key))
  if(key==='base')return 0
  const [kind,when]=key.split('-'),[from,to]=arms[kind]
  let tree=kind==='draft'?['ahall',0,1,0]:1
  if(when)tree=['around',opening,when==='opening'?tree:0,when==='opening'?0:tree]
  return ['achoice_'+to,0,0,['bchoice_'+from,0,0,tree]]
}
export function weights(tree,stage){
  const model=tree===0?{schema:1,stage,heads:{}}:
    {schema:1,stage,heads:{strategy:{trees:[tree],margin:.25}},strategyLimit:1}
  signature(model)
  return model
}
export function assemble(routes,stage){
  const [two,three,four]=[2,3,4].map(n=>branch(routes[n]))
  return weights(!two&&!three&&!four?0:['asides',2,two,['asides',3,three,four]],stage)
}
export const versions=Object.fromEntries(candidates.map(k=>[k,weights(branch(k),0)]))
export function trigger(nodes,model){
  return model.heads.strategy?mark(nodes,model):null
}
export const token=t=>t?[t.offset,t.round,t.prefix,t.choice,t.from,t.to].join('/'):'base'
export function menu(nodes){
  const events={base:null}
  for(const k of candidates)events[k]=trigger(nodes,versions[k])
  for(const k of Object.keys(arms).filter(k=>k!=='advance')){
    const first=events[k],early=events[k+'-opening'],later=events[k+'-later']
    assert.deepEqual(first,early||later)
    if(early)assert.ok(early.round<=opening)
    if(later)assert.ok(later.round>opening)
  }
  return events
}
export function variant(sides,menuEvents,model,route,nodes){
  const event=trigger(nodes,model)
  assert.deepEqual(event,menuEvents[route[sides]])
  return event
}
