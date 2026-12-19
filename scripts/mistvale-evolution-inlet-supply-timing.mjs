// The player may see only the current sixth-turn forecast. The offline
// searcher additionally knows whether its archived long game was won.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {dot} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {decision,variants} from './mistvale-evolution-inlet-supply-turn.mjs'

export const modes=['single',...variants]
function vector({x,arm,players}){
  const hero=+(arm==='guild')
  const v=[1,hero,players-3,hero*(players-3),+(x.absent??0),...(x.absent?Array(18).fill(0):
    [(x.cash-20)/10,(x.income-12)/5,x.kits,x.direct,x.engaged/2,x.urgent,
      x.front/8,x.guards/4,x.meds,x.shots/5,x.exposed/3,x.unsupported/3,
      x.forward/6,x.arrival,(x.balance-10)/10,x.guard,x.healer,x.ranged]),
    ...variants.map(k=>+!!decision(k,x,false))]
  assert.ok(v.every(Number.isFinite))
  return v.map(t=>Math.max(-2,Math.min(t,2)))
}
const score=y=>+y.win-.15*(+y.timeout)
export function fit(history){
  if(!history.length)return null
  // One sample per seat, one unit of weight per map. A shared trace
  // can be the outcome of multiple options but creates no extra row.
  const groups=Map.groupBy(history,t=>t.i)
  const rows=history.map(t=>({v:vector(t),w:1/groups.get(t.i).length,y:t.results}))
  const player=ridge(rows,24,t=>modes.map(k=>score(t.y[k])-score(t.y.long)))
  const search={}
  for(const key of ['polish','rescue']){
    const subset=rows.filter(t=>t.y.long.win===(key==='polish'))
    search[key]=subset.length?ridge(subset,18,t=>modes.map(k=>Number(improves(t.y.long,t.y[k])))):null
  }
  return {player,search,groups:groups.size,seats:rows.length}
}
function available(x){
  // The two programmes that stop immediately are identical to single.
  // Never use a later observation to collapse the player's choices.
  return ['single',...variants.filter(k=>!decision(k,x,false))]
}
function rank(state,heads){
  const v=vector(state)
  return available(state.x).map(k=>({k,score:heads?dot(heads[modes.indexOf(k)],v):0}))
    .sort((a,b)=>b.score-a.score)
}
export function choosePlayer(model,state){
  const [t]=rank(state,model?.player)
  return t.score>.03?t.k:'long'
}
export function chooseSearch(model,state,won){
  return rank(state,model?.search[won?'polish':'rescue']).map(t=>t.k)
}
export function summary(rows){
  const count=f=>rows.filter(f).length,stats={}
  for(const k of ['long','single','adaptive',...variants,'player','retry']){
    const result=t=>t.results[t[k]??k]
    stats[k]={wins:count(t=>result(t).win),timeouts:count(t=>result(t).timeout),
      changed:count(t=>result(t).hash!==t.results.long.hash),
      restored:count(t=>!t.results.long.win&&result(t).win),
      dropped:count(t=>t.results.long.win&&!result(t).win),
      polished:count(t=>t.results.long.win&&improves(t.results.long,result(t))),
      actions:rows.reduce((n,t)=>n+result(t).actions,0)}
  }
  const added=t=>variants.some(k=>improves(t.results.long,t.results[k]))&&
    !['single','adaptive'].some(k=>improves(t.results.long,t.results[k]))
  return {seats:rows.length,maps:new Set(rows.map(t=>t.i)).size,stats,
    physical:rows.reduce((n,t)=>n+t.played.length,0),
    distinct:count(t=>t.results.cover.hash!==t.results.reserve.hash),
    extraRescues:count(t=>!t.results.long.win&&added(t)),extraPolish:count(t=>t.results.long.win&&added(t))}
}
