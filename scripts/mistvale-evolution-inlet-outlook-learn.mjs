import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {dot} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {frame,decide} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {arms} from './mistvale-evolution-inlet-outlook-rush.mjs'
import {train as hazard,rows} from './mistvale-evolution-inlet-outlook-fit.mjs'

export const pairs=arms.flatMap(k=>arms.filter(t=>t!==k).map(t=>[k,t]))
const value=y=>Number(y.win)-.25*Number(y.timeout)
const outcomes=t=>k=>t.results[k]?.y??t.base
const data=(x,b)=>[...frame(x),+b.win,+b.timeout,Math.min(2,b.rounds/14),
  Math.min(2,b.losses/8),Math.min(2,b.actions/400)]
export function searchTargets(t){
  const y=outcomes(t),win=k=>Number(improves(t.base,y(k)))
  return pairs.map(([a,b])=>{
    const alt=1-win(a)
    const cost=y(a).actions+alt*y(b).actions
    const repeat=y(a).hash===t.base.hash||alt&&[t.base.hash,y(a).hash].includes(y(b).hash)
    return win(a)+.74*alt*win(b)-.035*cost/600-.045*Number(repeat)
  })
}
export function train(history,cal,original,examples,blocks){
  const h=hazard(rows(history),rows(cal),original.old)
  h.method=original.method
  const ts=examples.filter(t=>t.trip)
  const samples=ts.map(t=>({v:frame(t.trip.x),w:1,t}))
  const weights=ridge(samples,10,({t})=>arms.map(k=>{
    const gain=value(outcomes(t)(k))-value(t.base)
    return gain<0?1.5*gain:gain
  }))
  const evidence=arms.map(k=>new Set(ts.filter(t=>!t.base.win&&outcomes(t)(k).win).map(t=>t.i)).size)
  const search=ridge(samples.map(r=>({...r,v:data(r.t.trip.x,r.t.base)})),10,({t})=>searchTargets(t))
  const last=blocks.slice(-2)
  const pause=last.length===2&&last.every(t=>t.player<t.base)
  const stalled=last.length===2&&last.every(t=>t.search<t.fixed)
  const player={weights,evidence,pause,margin:.065}
  return {hazard:h,player,search,stalled,history:history.length,examples:ts.length}
}
// No other outcomes exist when this function is called by the producer.
export function plan(models,trip,base){
  if(!trip)return {live:'base',order:[]}
  const v=data(trip.x,base)
  const scores=models.search.map(w=>dot(w,v))
  const live=decide(models.player,trip.x)
  return {live,order:models.stalled?['escort','sortie']:pairs[scores.indexOf(Math.max(...scores))]}
}
export function summarize(samples){
  const report={maps:new Set(samples.map(t=>t.i)).size,seats:samples.length,alerts:0,attempts:0,distinct:0,
    base:0,player:0,gain:0,lost:0,changed:0,baseTimeout:0,timeout:0,improved:0,
    search:0,fixed:0,first:0,oracle:0,rescued:0,polished:0,cost:0,fixedCost:0}
  for(const t of samples){
    const {base,decision:{live,order}}=t,y=outcomes(t)
    if(t.trip)assert.deepEqual(Object.keys(t.results),arms)
    else assert.deepEqual([live,order],['base',[]])
    const player=y(live)
    report.base+=Number(base.win);report.player+=Number(player.win)
    report.gain+=Number(!base.win&&player.win);report.lost+=Number(base.win&&!player.win)
    report.baseTimeout+=Number(base.timeout);report.timeout+=Number(player.timeout)
    report.improved+=Number(base.win&&improves(base,player))
    report.changed+=Number(player.hash!==base.hash)
    const paths=[base,...Object.values(t.results).map(r=>r.y)]
    report.attempts+=paths.length;report.distinct+=new Set(paths.map(q=>q.hash)).size
    if(!t.trip)continue
    report.alerts++
    assert.ok(order.length===2&&order[0]!==order[1]&&order.every(a=>arms.includes(a)))
    const success=k=>improves(base,y(k))
    report.oracle+=Number(arms.some(success))
    report.first+=Number(success(order[0]))
    report.search+=Number(order.some(success))
    report[base.win?'polished':'rescued']+=Number(order.some(success))
    const fixed=['escort','sortie']
    report.fixed+=Number(fixed.some(success))
    const cost=([a,b])=>y(a).actions+(success(a)?0:y(b).actions)
    report.cost+=cost(order);report.fixedCost+=cost(fixed)
  }
  return report
}
