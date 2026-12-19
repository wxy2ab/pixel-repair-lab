import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {value} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {choose,width} from './mistvale-evolution-inlet-rung-policy.mjs'

export function fit(first,rows,diag){
  const eligible=rows.filter(t=>t.causal)
  const n=eligible.length
  const heads=n?ridge(eligible,24,t=>[t.gain,t.loss,t.better,t.worse]):[null,null,null,null]
  // Learn separate search objectives. Conditional branch outcomes may be
  // used to plan offline, never to label an on-board decision.
  const cautious=diag.bad>=2
  const model={live:first.live,margin:first.margin,heads,mix:n/(n+12),
    penalty:cautious?2:1.25,maxLoss:cautious?.09:.22,margin2:cautious?.06:.02}
  return {model,rescue:ranker(rows,false),refine:ranker(rows,true),wide:diag.dry>=3,n,observed:rows.length}
}
export function outcomes(b,y){
  return {won:b.win,gain:+(!b.win&&y.win),loss:+(b.win&&!y.win),
    better:+(y.win&&b.win&&improves(b,y)),worse:+(y.win&&b.win&&improves(y,b))}
}
function searchVector(v,b,last){
  return v.concat([last.round/b.rounds,b.rounds/40,Math.min(b.losses/50,2),+b.timeout])
}
export function label(t,b,map,seat,level){
  const {position,k,v,y,arm,fast,live}=t
  assert.ok(v.length===width&&v.every(Number.isFinite))
  return {i:map.i,seat,level,position,k,arm,v,x:searchVector(v,b,t),...outcomes(b,y),
    causal:fast||live,w:3/map.players}
}
function ranker(rows,won){
  const data=rows.filter(t=>t.won===won).map(t=>({...t,v:t.x}))
  return data.length?ridge(data,20,t=>[t.gain+t.better-.3*t.worse-t.loss])[0]:null
}
export function proposal(events,b,weights){
  const {model,wide}=weights
  const w=b.win?weights.refine:weights.rescue
  const pool=[]
  let on=null
  for(const [position,e] of events.entries()){
    const choice=on?null:choose(model,e.options)
    for(const option of e.options){
      const {v,k,action}=option
      const t={k,action,position,round:e.round,offset:e.offset,prior:e.prior,v}
      const score=value(w,searchVector(v,b,t))
      if(k===choice?.k)on=t
      pool.push({t,score})
    }
  }
  if(!pool.length)return []
  const first=pool[0].t,sorted=pool.slice().sort((a,b)=>b.score-a.score)
  const top=sorted[0].t,list=[...new Set([first,on,top].filter(Boolean))]
  if(wide&&list.length<3){
    const fresh=sorted.find(({t})=>list.every(a=>Math.abs(a.round-t.round)>=3))
    if(fresh)list.push(fresh.t)
  }
  return list.map(t=>({...t,live:t===on,fast:t===first,ranked:t===top}))
}
export function report(rows){
  const d={seats:rows.length,base:0,single:0,live:0,gain:0,loss:0,laterGain:0,laterLoss:0,
    laterBetter:0,laterWorse:0,cases:0,second:0,third:0,tries:0,orders:0,found:0,
    fast:0,ranked:0,paired:0,cap:0,full:0}
  for(const r of rows){
    const {b,single:y,end:z}=r
    d.base+=+b.win;d.single+=+y.win;d.live+=+z.win
    const one=outcomes(b,z),two=outcomes(y,z)
    d.gain+=one.gain;d.loss+=one.loss
    d.laterGain+=two.gain;d.laterLoss+=two.loss;d.laterBetter+=two.better;d.laterWorse+=two.worse
    d.second+=+(r.changes>=2);d.third+=+(r.changes>=3)
    d.full+=r.end.actions
    for(const s of r.steps){
      if(!s.trials.length)continue
      d.cases++
      const cap=2*s.b.actions
      d.cap+=cap
      d.paired+=+s.trials.some(t=>t.fast&&!t.ranked)
      d.found+=+s.trials.some(t=>improves(s.b,t.y))
      for(const t of s.trials){
        d.tries++;d.orders+=t.y.actions
        if(t.y.actions<=cap&&improves(s.b,t.y))for(const k of ['fast','ranked'])d[k]+=+t[k]
      }
    }
  }
  return d
}
export function advance(diag,rows){
  const now=report(rows),total={...now}
  for(const k in now)total[k]+=diag.total?.[k]??0
  return {dry:now.found?0:diag.dry+1,bad:now.laterLoss>now.laterGain?diag.bad+1:0,total,now}
}
