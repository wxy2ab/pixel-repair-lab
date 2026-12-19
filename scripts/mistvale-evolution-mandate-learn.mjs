// Five complete continuations of a single game. Learn (a) a sequential
// controller that never observes an unplayed alternative and (b) a replay
// selector which may inspect the previously completed shared game.
import assert from 'node:assert/strict'
import {fit} from './mistvale-evolution-rendezvous-learn.mjs'
import {value} from './mistvale-evolution-rendezvous-zones.mjs'
import {chooseLive,liveFeatures,sequence} from './mistvale-evolution-mandate-policy.mjs'

export function examples(rows){
  const samples=[]
  for(const row of rows){
    const seen=[]
    for(const [slot,e] of row.events.entries()){
      const x=liveFeatures(e,seen)
      for(const arm of e.arms)samples.push({row,slot,arm,x,key:row.key})
      seen.push(e.arms[0])
    }
  }
  return samples
}
export function delta(a,b){
  const difference=Number(a.win)-Number(b.win)
  const reward=.97*difference-.03*(Number(a.timeout)-Number(b.timeout))
  return [.5+.5*reward,+(difference>0),+(difference<0)]
}
// When the first offer is skipped the player can still act on a later
// offer. Only the target uses this outcome, and the continuation model
// used to construct it must have been trained on disjoint maps.
export function later(row,slot,gate){
  const prior=row.events.slice(0,slot+1).map(e=>e.arms[0])
  for(const event of row.events.slice(slot+1)){
    const a=chooseLive(gate,event,prior)
    if(a)return a
    prior.push(event.arms[0])
  }
  return 0
}
export function inputs({events,games,later},slot){
  const base=games[0],e=events[slot]
  const available=events.flatMap(t=>t.arms)
  return [...e.x,slot,events.length,...[1,3,4].map(k=>+available.includes(k)),
    Number(later!=null),+base.timeout,base.rounds,base.losses,base.actions/Math.max(1,base.rounds),
    e.offset/Math.max(base.actions,1)]
}
export function chooseRetry(row,models){
  if(row.games[0].win)return 0
  let best=-1,pick=0
  for(const [slot,event] of row.events.entries()){
    const x=inputs(row,slot)
    for(const arm of event.arms){
      if(arm===2&&row.later==null)continue
      const score=value(models[arm],x)[0]
      if(score>best){pick=arm;best=score}
    }
  }
  return pick
}
function fitArms(data,leaf,seed,trees){
  return Object.fromEntries([1,2,3,4].map(arm=>{
    const set=data.filter(t=>t.arm===arm)
    assert.ok(set.length,'No training positions for arm '+arm)
    return [arm,fit(set,{leaf,depth:6,draws:36,trees,seed:seed+737*arm})]
  }))
}
function warm(rows,leaf,seed){
  const data=examples(rows).map(t=>({...t,y:delta(t.row.games[t.arm],t.row.games[0])}))
  return {models:fitArms(data,leaf,seed,36),risk:.15,margin:.02}
}
export function split(rows,index){
  const train=rows.filter(r=>r.index!==index),test=rows.filter(r=>r.index===index)
  const maps=new Set(train.map(r=>r.key))
  assert.ok(train.length&&test.length&&test.every(r=>!maps.has(r.key)))
  return {train,test}
}
export function learn(rows,style='balanced'){
  const spec={
    balanced:{leaf:22,risk:.12,margin:.02,rare:0},
    conservative:{leaf:34,risk:.35,margin:.04,rare:0},
    diversify:{leaf:13,risk:.03,margin:0,rare:.45}
  }[style]
  assert.ok(spec)
  const {leaf,risk,margin,rare}=spec
  const panels=[...new Set(rows.map(t=>t.index))]
  assert.ok(panels.length>=2)
  const live=[],search=[]
  for(const k of panels){
    const {train,test}=split(rows,k)
    const teacher=warm(train,leaf,k+127)
    for(const t of examples(test)){
      const {row,slot,arm}=t
      const g=row.games,winner=g[arm]
      const reference=later(row,slot,teacher)
      const always=delta(winner,g[0]),skip=delta(winner,g[reference])
      // Partial pooling with the ordinary controller stabilizes small panels.
      const y=skip.map((v,j)=>.65*v+.35*always[j])
      live.push({...t,y})
      if(g[0].win||arm===2&&row.later==null)continue
      const n=g.filter(g=>g.win).length
      const rescue=+winner.win*(1-rare+rare/Math.max(n,1))
      search.push({...t,x:inputs(row,slot),y:[rescue,+winner.win,+winner.timeout]})
    }
  }
  return {style,gate:{models:fitArms(live,leaf,1959,48),risk,margin},
    search:fitArms(search,Math.max(8,Math.round(leaf*.75)),3782,48)}
}
export function predict(rows,model){
  return rows.map(r=>({
    live:sequence(model.gate,r.events),
    search:chooseRetry(r,model.search)
  }))
}
export function grades(rows,picks){
  assert.equal(rows.length,picks.length)
  let live=0,timeouts=0,solved=0,cost=0,won=0,lost=0,any=0
  const usage={live:[0,0,0,0,0],search:[0,0,0,0,0]}
  for(const [j,r] of rows.entries()){
    const {live:l,search:s}=picks[j],g=r.games
    assert.ok([l,s].every(n=>Number.isInteger(n)&&n>=0&&n<g.length))
    usage.live[l]++
    usage.search[s]++
    live+=+g[l].win
    timeouts+=+g[l].timeout
    won+=+(g[l].win&&!g[0].win)
    lost+=+(!g[l].win&&g[0].win)
    solved+=+(g[0].win||g[s].win)
    cost+=+(!g[0].win&&s!==0)
    any+=+g.some(t=>t.win)
  }
  return {live,timeouts,solved,cost,won,lost,any,usage}
}
