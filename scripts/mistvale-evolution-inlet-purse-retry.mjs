// Each policy starts with exactly one paid game, then requests two
// distinct arms. The callback reveals results one at a time.
import assert from 'node:assert/strict'
import {routes} from './mistvale-evolution-inlet-purse-policy.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const same=(a,b)=>a.hash===b.hash
const fixed=n=>Math.round(n*1e6)/1e6
export function learn(history,index){
  assert.ok(history.every(t=>t.index<index))
  const cases=history.map(t=>{
    const hashes=new Map()
    const outcomes={}
    for(const a of routes){
      const {hash,win,timeout,losses,rounds}=t.results[a]
      if(!hashes.has(hash))hashes.set(hash,hashes.size)
      outcomes[a]={hash:hashes.get(hash),win,timeout,losses,rounds}
    }
    return {rule:t.rule,race:t.race,tight:t.invest.actions===1,players:t.invest.players,outcomes}
  })
  const recent=history.filter(t=>t.index>=index-3&&t.search&&!t.y.mixed.win)
  const stalled=new Set(recent.map(t=>t.index)).size===3&&recent.filter(t=>t.search.coach.win).length<recent.filter(t=>t.search.fixed.win).length
  return {index,cases,stalled}
}
export function retry(model,ctx,read,excludeBase=false){
  const {active,rule,race,x}=ctx
  const base=read(active)
  const options=routes.filter(a=>a!==active&&(!excludeBase||a!=='base'))
  const sample=[]
  for(const t of model.cases){
    const b=t.outcomes[active]
    if(b.win!==base.win)continue
    let weight=(t.rule===rule?1:.45)*(t.tight===(x.actions===1)?1:.18)*
      (t.race===race?1:.56)*(t.players===x.players?1:.78)
    if(b.timeout!==base.timeout)weight*=.65
    if((b.losses>=15)!==(base.losses>=15))weight*=.8
    sample.push({weight,b,r:t.outcomes})
  }
  // A partner offsets losses missed by the proposed first try. Duplicate
  // trajectories do not provide coverage and still consume one request.
  function value(a,partner,paid){
    let gain=0,mass=0
    for(const {r,b,weight} of sample){
      const one=r[a],other=r[partner],hit=improves(b,one),backup=improves(b,other)
      let w=weight
      if(paid){
        if(paid.win!==other.win)w*=.14
        if(paid.timeout!==other.timeout)w*=.7
        if(same(base,paid)!==same(b,other))w*=.4
      }
      const better=paid?(backup?Number(improves(other,one)):Number(hit)):
        Number(hit||backup)+.17*Number(hit)
      gain+=w*(better-(model.stalled?.24:.09)*Number(same(one,b)||same(one,other))-.025*Number(one.timeout))
      mass+=w
    }
    return fixed((gain+1)/(mass+4))
  }
  const first=options.map(a=>({a,value:Math.max(...options.filter(b=>b!==a).map(b=>value(a,b,null)))}))
  const a=first.sort((x,y)=>y.value-x.value)[0].a
  const paid=read(a)
  const second=options.filter(b=>b!==a).map(b=>({a:b,value:value(b,a,paid)}))
  const b=second.sort((x,y)=>y.value-x.value)[0].a
  read(b)
  return {first,second}
}
export function evaluate(results,fn){
  const tried=[]
  const scores=fn(a=>{
    assert.ok(routes.includes(a)&&!tried.includes(a)&&tried.length<3)
    tried.push(a)
    return results[a]
  })
  assert.equal(tried.length,3)
  const ys=tried.map(a=>results[a]),[base,one]=ys
  return {tried,scores,first:base.win||one.win,win:ys.some(t=>t.win),
    better:base.win&&ys.some(y=>improves(base,y)),duplicate:new Set(ys.map(t=>t.hash)).size<3,
    commands:ys.reduce((n,y)=>n+y.actions,0)}
}
export function search(model,t,choices){
  const paid=(active,restricted)=>evaluate(t.results,read=>retry(model,
    {active,rule:t.rule,race:t.race,x:t.invest},read,restricted))
  const fixed=(active,tries)=>evaluate(t.results,read=>{for(const a of [active,...tries])read(a)})
  const active=choices.mixed
  return {grid:fixed(t.grid,t.adaptive),restricted:paid(t.grid,true),withBase:paid(t.grid,false),
    fixed:fixed(active,routes.filter(a=>a!==active).slice(0,2)),coach:paid(active,false)}
}
export function coverage(rows){
  const report={}
  for(const k of ['grid','restricted','withBase','fixed','coach']){
    const sample=rows.map(t=>t.search[k])
    const n=f=>sample.filter(f).length
    report[k]={requests:3*sample.length,first:n(t=>t.first),win:n(t=>t.win),better:n(t=>t.better),
      duplicate:n(t=>t.duplicate),commands:sample.reduce((n,t)=>n+t.commands,0)}
  }
  return report
}
