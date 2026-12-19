import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {features,choose} from './mistvale-evolution-inlet-advance-value.mjs'
import {decide} from './mistvale-evolution-inlet-advance-delay.mjs'
import {arms,reference,liveFit,fitOrder,pause,order} from './mistvale-evolution-inlet-advance-learn.mjs'

export function update(source,observed,blocks){
  const extra=observed.filter(t=>t.trigger?.kind==='wave')
  const fit=liveFit(source.rows.concat(extra))
  // Keep a rejected challenger in shadow until earlier unseen blocks
  // show a net gain without extra timeouts. No same-block feedback.
  const net=name=>blocks.reduce((n,b)=>n+b[name],0)
  const firstGate=!source.result.passed&&
    (net('shadow')<=net('old')||net('shadowTimeout')>net('oldTimeout'))
  if(firstGate||pause(blocks,'live'))fit.hold=true
  const later=arms.slice(2)
  if(extra.length){
    const value=y=>Number(y.win)-.2*Number(y.timeout)
    const h=ridge(extra.map(t=>({v:features(t.trigger.x),w:1,t})),16,({t})=>later.map(k=>{
      const d=value(t[k].y)-value(t.control.y)
      return d<0?1.5*d:d
    }))
    for(const [j,k] of later.entries()){
      fit.weights[k]=h[j]
      fit.evidence[k]=new Set(extra.filter(t=>!t.control.y.win&&t[k].y.win).map(t=>t.i)).size
    }
  }
  return {fit,search:fitOrder(extra,pause(blocks,'search')),extra:extra.length}
}
export function assign(source,models,trigger,control){
  if(trigger?.kind!=='wave')return {frozen:'base',rolling:'base',shadow:'base',order:[]}
  const frozen=choose(source.model,trigger.x),rolling=decide(models.fit,trigger.x)
  const shadow=decide({...models.fit,hold:false},trigger.x)
  return {frozen,rolling,shadow,order:order(models.search,{trigger,control})}
}
export function summary(rows){
  const out={seats:0,old:0,base:0,waves:0,alerts:0,frozen:0,live:0,shadow:0,shadowTimeout:0,gained:0,lost:0,oldTimeout:0,timeouts:0,
    hits:0,fixed:0,all:0,first:0,cost:0,fixedCost:0,rescued:0,polished:0,attempts:0,distinct:0}
  for(const t of rows){
    const {picks,base,control,trigger}=t,old=control.y
    const y=k=>k==='base'?old:t[k].y
    const now=y(picks.rolling)
    out.seats++;out.base+=+base.win;out.old+=+old.win
    out.live+=+now.win;out.frozen+=+y(picks.frozen).win
    out.shadow+=+y(picks.shadow).win;out.shadowTimeout+=+y(picks.shadow).timeout
    out.gained+=+(!old.win&&now.win);out.lost+=+(old.win&&!now.win)
    out.oldTimeout+=+old.timeout;out.timeouts+=+now.timeout
    out.alerts+=+(trigger?.kind==='alarm')
    const paths=[base.hash]
    if(control.arm!=='base')paths.push(old.hash)
    if(trigger?.kind==='wave'){
      out.waves++
      const seq=picks.order
      assert.ok(seq.length===2&&seq[0]!==seq[1]&&seq.every(a=>arms.includes(a)))
      const ok=k=>improves(old,y(k))
      const cost=([a,b])=>y(a).actions+(ok(a)?0:y(b).actions)
      out.first+=+ok(seq[0]);out.hits+=+seq.some(ok)
      out[old.win?'polished':'rescued']+=+seq.some(ok)
      out.fixed+=+reference.some(ok);out.all+=+arms.some(ok)
      out.cost+=cost(seq);out.fixedCost+=cost(reference)
      paths.push(...arms.map(k=>y(k).hash))
    }else assert.deepEqual(picks,{frozen:'base',rolling:'base',shadow:'base',order:[]})
    out.attempts+=paths.length;out.distinct+=new Set(paths).size
  }
  return out
}
