// This code is for *offline* repeated search. A decision receives only
// the completed baseline and attempts already paid for on this seat.
import assert from 'node:assert/strict'
import {families} from './mistvale-evolution-harbor-family.mjs'
import {outcome,improved} from './mistvale-evolution-harbor-rerank.mjs'
import {catalog} from './mistvale-evolution-bay-policy.mjs'

const group=Object.fromEntries(Object.entries(families).flatMap(([k,arms])=>arms.map(a=>[a,k])))
export const modes=['depth','spread','adaptive','static']
export function reveal(t,arm){
  const result=t.results[arm],event=t.contact[arm]
  assert.ok(result?.hash&&event)
  return {arm,signal:outcome(event),early:!!event.out&&event.out.round<=6,
    exposed:!!event.in?.prior?.direct,pressure:event.in?.hits??0,
    finished:!!event.out?.killed,...result}
}
export function begin(t){
  const {index,i,players,seat,one}=t
  return {index,i,players,seat,one,done:[reveal(t,'base')]}
}
export function add(s,event){
  assert.ok(catalog.includes(event.arm)&&!s.done.some(q=>q.arm===event.arm))
  const previous=s.done.find(q=>q.hash===event.hash)
  if(previous)assert.deepEqual({...previous,arm:event.arm},event)
  return {...s,done:s.done.concat(event)}
}
export function record(t){
  const {index,i,players,seat,one}=t
  return {index,i,players,seat,one,byArm:Object.fromEntries(['base',...catalog].map(a=>[a,reveal(t,a)]))}
}
export function leader(events){
  return events.reduce((best,v)=>improved(best,v)?v:best)
}
function affinity(a,b){
  if(a.signal!==b.signal)return .39
  return (a.early===b.early?1:.8)*(a.exposed===b.exposed?1:.83)*
    (Math.abs(a.pressure-b.pressure)<2?1:.84)
}
export function rank(history,s,mode){
  assert.ok(modes.includes(mode))
  const used=mode==='adaptive'?s.done:s.done.slice(0,1)
  const scores=Object.fromEntries(catalog.map(a=>[a,{arm:a,n:0,hits:0,repeated:0}]))
  const x=s.one,anchor=s.done[0]
  for(const h of history){
    assert.ok(h.index<s.index,'Overlapping search fold')
    if(h.byArm.base.win!==anchor.win)continue
    const y=h.one
    let weight=(s.players===h.players?1:.18)*(x.fog===y.fog?1:.75)*(x.city===y.city?1:.8)*
      (Math.abs(x.pairs-y.pairs)<2?1:.8)*(Math.abs(x.doses-y.doses)<2?1:.78)
    const past=used.map(t=>h.byArm[t.arm])
    const best=leader(past)
    // Compare what a later experiment added to the best plan so far.
    // The geometric mean keeps a long series of failed attempts from
    // collapsing the historical sample down to a single matching game.
    for(let j=0;j<used.length;j++){
      weight*=Math.pow(affinity(used[j],past[j])*(past[j].win===used[j].win?1:.22),1/Math.sqrt(used.length))
    }
    for(const a of catalog){
      const v=h.byArm[a],score=scores[a]
      score.n+=weight
      if(improved(best,v))score.hits+=weight
      if(past.some(t=>t.hash===v.hash))score.repeated+=weight
    }
  }
  for(const arms of Object.values(families)){
    const prior=arms.reduce((n,a)=>n+scores[a].hits,0)/arms.length
    for(const a of arms){
      const row=scores[a],p=(prior+1)/(row.n+5)
      row.value=(row.hits+3*p)/(row.n+3)-.04*row.repeated/(1+row.n)
    }
  }
  return Object.values(scores).sort((a,b)=>b.value-a.value)
}
export function next(history,s,mode){
  const order=rank(history,s,mode)
  const seen=s.done.map(q=>q.arm)
  const remaining=order.filter(t=>!seen.includes(t.arm))
  assert.ok(remaining.length)
  const counts=a=>seen.filter(k=>group[k]===group[a]).length
  if(mode==='depth'){
    const first=order.find(t=>counts(t.arm)<3)
    return remaining.find(t=>group[t.arm]===group[first.arm])
  }
  if(mode==='spread'||mode==='adaptive'&&s.done.length===2){
    const min=Math.min(...remaining.map(t=>counts(t.arm)))
    return remaining.find(t=>counts(t.arm)===min)
  }
  return remaining[0]
}
export function evaluate(s){
  const base=s.done[0],events=s.done.slice(1)
  let best=base,refinements=0
  const steps=[]
  for(const e of events)if(improved(best,e)){
    if(best.win)refinements++
    steps.push(e.arm)
    best=e
  }
  return {best:best.arm,steps,refinements,improved:best!==base,rescued:!base.win&&best.win,
    repeated:steps.length>1,actions:events.reduce((a,t)=>a+t.actions,0),
    distinct:new Set(events.map(t=>t.hash)).size,won:best.win}
}
export function walk(history,t,mode,n){
  let s=begin(t)
  const steps=[]
  for(let j=0;j<n;j++){
    const option=next(history,s,mode)
    s=add(s,reveal(t,option.arm))
    steps.push({option,summary:evaluate(s)})
  }
  return steps
}
export function totals(rows,budgets=[1,3,6]){
  return Object.fromEntries(modes.map(mode=>[mode,Object.fromEntries(budgets.map(n=>{
    const xs=rows.map(t=>t.paths[mode][n-1].summary)
    return [n,Object.fromEntries(['improved','rescued','won','refinements','repeated','distinct','actions'].map(k=>
      [k,xs.reduce((a,t)=>a+Number(t[k]),0)]))]
  }))]))
}
