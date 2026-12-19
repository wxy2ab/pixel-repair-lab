import assert from 'node:assert/strict'
import {forest} from './mistvale-evolution-inlet-portfolio-forest.mjs'
import {early,late,arms,start,draft,chooseLate,predict} from './mistvale-evolution-inlet-portfolio-policy.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {checked} from './mistvale-evolution-inlet-pivot-stream.mjs'

const value=y=>Number(y.win)-.2*Number(y.timeout)
const quote=t=>draft(t.rule,t.race,t.invest,t.enlist,t.offers)
const sample=(t,v,y)=>({i:t.i,w:3/t.invest.players,v,y})
const eligible=t=>t.enlist&&t.offers
function lateHead(rows,options){
  return forest(rows.filter(eligible).map(t=>sample(t,quote(t),
    late.map(k=>value(t.results[k])-value(t.results.base)))),options)
}
// Learn the value of waiting against a real out-of-map continuation.
// Neither the later observation nor the best held-out outcome is in v.
export function cross(rows,margin){
  const maps=Array.from(Map.groupBy(rows,t=>t.i).keys()),fold=new Map(maps.map((i,k)=>[i,k%5]))
  const played=new Map()
  for(let j=0;j<5;j++){
    const model={late:lateHead(rows.filter(t=>fold.get(t.i)!==j),{trees:24}),margin}
    for(const t of rows)if(fold.get(t.i)===j)
      played.set(t,chooseLate(model,t.rule,t.race,t.invest,t.enlist,t.offers))
  }
  assert.equal(played.size,rows.length)
  return played
}
export function players(rows){
  const margin=.035,late=lateHead(rows,{trees:64})
  const after=cross(rows,margin)
  const train=rows.map(t=>sample(t,start(t.rule,t.race,t.invest),
    early.map(k=>value(t.results[k])-value(t.results[after.get(t)]))))
  const opening=forest(train,{trees:64,seed:201965})
  return {draft:{late,margin},both:{early:opening,late,margin}}
}

export const pairs=arms.flatMap((a,j)=>arms.slice(j+1).map(b=>[a,b]))
// Order-insensitive coverage, then order-sensitive expected charge.
// The cost of arm b is zero on a row where arm a already succeeds.
export const orders=arms.flatMap(a=>arms.filter(b=>b!==a).map(b=>[a,b]))
function offline(t){
  const b=t.results.base,p=t.paid
  return [...quote(t),+b.timeout,b.actions,b.rounds,b.losses,b.losses/b.rounds,b.actions/b.rounds,
    p.heroes.length,p.units.length,p.town.length,new Set(p.units.map(a=>a[1])).size,
    ...['buy','sell','upgrade','build','train'].map(k=>p.town.filter(a=>a[1]===k).length)]
}
export function labels(r){
  const yes=k=>improves(r.base,r[k])
  return [...arms.map(k=>+yes(k)),...pairs.map(([a,b])=>+(yes(a)||yes(b))),
    ...orders.map(([a,b])=>r[a].actions+(yes(a)?0:r[b].actions)),
    ...orders.map(([a,b])=>Number(r[a].timeout)+(yes(a)?0:Number(r[b].timeout))),
    ...arms.map(k=>r[k].actions)]
}
export function train(rows){
  checked(rows)
  const search={}
  for(const k of ['polish','rescue']){
    const ts=rows.filter(t=>eligible(t)&&t.results.base.win===(k==='polish'))
    search[k]=forest(ts.map(t=>sample(t,offline(t),labels(t.results))),
      {targets:10,min:11,trees:72,depth:5,strength:15,seed:912347})
  }
  return {live:players(rows),search}
}
export function choices(y,mode){
  assert.ok(['joint','separate','efficient'].includes(mode))
  const out=orders.map(([a,b],j)=>{
    const i=pairs.findIndex(p=>p.includes(a)&&p.includes(b))
    const first=y[arms.indexOf(a)],second=y[arms.indexOf(b)],both=y[arms.length+i]
    const commands=y[arms.length+pairs.length+j]
    const timeout=y[arms.length+pairs.length+orders.length+j]
    const cover=mode==='separate'?1-(1-first)*(1-second):both
    const score=cover+.35*first-.035*timeout-(mode==='efficient'?.05:.005)*commands/1000
    const openingCost=y[arms.length+pairs.length+2*orders.length+arms.indexOf(a)]
    return {a,b,first,second,both,commands,openingCost,timeout,score}
  })
  return out.sort((a,b)=>b.score-a.score)
}
// The earliest eligible learner can inspect a full, finished baseline
// but never any result, label or cost from an unplayed candidate.
export function propose(model,t){
  if(!eligible(t))return null
  const head=model[t.results.base.win?'polish':'rescue']
  return predict(head,offline(t))
}
export function proposeOrder(y,mode){
  if(!y)return ['caravan','foundry']
  const {a,b}=choices(y,mode)[0]
  return [a,b]
}
