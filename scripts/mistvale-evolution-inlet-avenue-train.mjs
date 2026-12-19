import assert from 'node:assert/strict'
import {dot} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {alternatives,ridge,searchModel,retry} from './mistvale-evolution-inlet-pivot-train.mjs'
import {routes} from './mistvale-evolution-inlet-supply-view.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {timing,risk,features,spatial,choose} from './mistvale-evolution-inlet-avenue-policy.mjs'

export const modes=['base','quote','terrain','intent','guarded']
const sample=t=>({w:3/t.invest.players,t})
const clamp=x=>Math.max(0,Math.min(1,x))
const cap=x=>Math.max(-2,Math.min(2,x))
const timeModel=ts=>ridge(ts,40,({t})=>[Number(!!t.attack)])[0]
export function players(rows){
  const ts=rows.filter(t=>t.enlist).map(t=>({...sample(t),v:timing(t)}))
  // All seats on a map share a fold. No in-sample contact probability
  // is fed into a second-stage purchase decision during training.
  const heads={timing:timeModel(ts)}
  const fold=t=>t.index%4
  for(let i=0;i<4;i++){
    const head=timeModel(ts.filter(({t})=>fold(t)!==i))
    for(const u of ts)if(fold(u.t)===i)u.p=risk(head,u.t)
  }
  for(const mode of ['quote','terrain','intent']){
    const data=ts.map(u=>({...u,v:features(u.t,mode,u.p)}))
    const y=x=>Number(x.win)-.25*Number(x.timeout)
    const head=ridge(data,220,({t})=>routes.map(k=>y(t.results[k])-y(t.results.base)))
    heads[mode]={mode,margin:.035,head}
  }
  heads.guarded={...heads.intent,margin:.095}
  return heads
}
// Replay-only diagnostics, including how the original fight actually
// unfolded. Only the original may be known at scheduling time.
function trace(t){
  const b=t.results.base,p=t.paid,a=t.attack
  const r=t.enlist?[...spatial(t)]:null
  if(!r)return null
  return [1,...r,t.invest.players-3,+(t.rule==='leaders'),t.enlist.x.actions/3,
    t.enlist.x.gold/30,t.enlist.x.income/15,t.enlist.x.ranged/5,t.enlist.stats.walls/4,
    +!!a,+!!a?.defender,+(a?.nearest!=null&&a.nearest<=3),p.units.length/6,p.heroes.length/4,
    +(p.heroes.length===0),+(p.units.length===0),+b.timeout,(b.rounds-24)/12,
    b.losses/20,b.losses/b.rounds,b.actions/1400,b.actions/b.rounds/40,
    +(b.losses===0),+(b.rounds<16),+(b.rounds>=35),b.losses*t.invest.players/80,
    ...routes.flatMap(k=>{
      const m=t.offers[k].metrics
      return [m.cost/25,m.bodies,m.guards,m.medics,m.shots,m.used,m.cash/20]
    })].map(cap)
}
const pairs=alternatives.flatMap(a=>alternatives.filter(b=>b!==a).map(b=>[a,b]))
export function train(rows){
  const models={live:players(rows),old:searchModel(rows)}
  for(const task of ['polish','rescue']){
    const samples=rows.filter(t=>t.enlist&&t.results.base.win===(task==='polish'))
      .map(t=>({...sample(t),v:trace(t)}))
    models[task]=ridge(samples,100,({t})=>{
      const hit=k=>Number(improves(t.results.base,t.results[k]))
      const cost=k=>t.results[k].actions/2400
      return [...alternatives.flatMap(k=>[hit(k),cost(k)]),
        ...pairs.flatMap(([a,b])=>[(1-hit(a))*hit(b),(1-hit(a))*cost(b)])]
    })
  }
  return models
}
export function plans(heads,t){
  const a=retry(heads.old,t),b=a==='guild'?'caravan':'guild'
  const v=trace(t)
  const previous={a,b,first:0,both:0,openingCost:2400,commands:4800}
  if(!v)return {previous,rank:previous,extend:previous,free:previous}
  const y=heads[t.results.base.win?'polish':'rescue'].map(w=>dot(w,v))
  const offers=pairs.map(([a,b],j)=>{
    const i=alternatives.indexOf(a)*2,k=alternatives.length*2+2*j
    const first=clamp(y[i]),both=clamp(first+Math.max(0,y[k]))
    const openingCost=2400*Math.max(.16,y[i])
    const commands=openingCost+2400*Math.max(.10,y[k+1])
    return {a,b,first,both,openingCost,commands}
  })
  const rank=offers.find(t=>t.a===a&&t.b===b)
  offers.sort((x,y)=>y.both/y.commands-x.both/x.commands||y.first-x.first)
  return {previous,rank,extend:offers.find(t=>t.a===a),free:offers[0]}
}
export function predict(heads,rows){
  return rows.map(t=>{
    const {rule,race,invest,enlist,offers,avenue,intent}=t
    const state={rule,race,invest,enlist,offers,avenue,intent}
    const live=Object.fromEntries(modes.map(k=>[k,choose(heads.live,state,k)]))
    const chance=t.enlist?risk(heads.live.timing,state):null
    const base=t.results.base
    const options=plans(heads,{...state,results:{base},paid:t.paid,attack:t.attack})
    assert.ok(Object.values(options).every(q=>q.a!==q.b))
    return {i:t.i,seat:t.seat,live,chance,base,options}
  })
}
