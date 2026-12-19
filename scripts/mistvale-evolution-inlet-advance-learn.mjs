import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {features,choose,estimate} from './mistvale-evolution-inlet-advance-value.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const attacks=['together','sprint']
const value=y=>Number(y.win)-.20*Number(y.timeout)
export function liveFit(rows,hold=false){
  assert.ok(rows.length)
  const evidence={},weights={}
  // Arm labels stay paired on the same seat. Duplicated paths are
  // measured once within an arm, never counted as independent maps.
  const samples=rows.map(t=>({v:features(t.trigger.x),w:1,t}))
  const fitted=ridge(samples,10,({t})=>attacks.map(k=>{
    const delta=value(t[k].y)-value(t.control.y)
    return delta<0?1.5*delta:delta
  }))
  for(const [j,k] of attacks.entries()){
    weights[k]=fitted[j]
    evidence[k]=new Set(rows.filter(r=>!r.control.y.win&&r[k].y.win).map(r=>r.i)).size
  }
  return {evidence,weights,margin:.035,hold}
}
export function assess(model,rows){
  const r={n:rows.length,old:0,chosen:0,changes:0,gained:0,lost:0,wins:0,oldTimeout:0,timeout:0}
  for(const t of rows){
    const arm=choose(model,t.trigger.x),b=t.control.y,y=arm==='base'?b:t[arm].y
    r.old+=+b.win;r.oldTimeout+=+b.timeout;r.chosen+=+(arm!=='base')
    r.changes+=+(b.hash!==y.hash)
    r.gained+=+(!b.win&&y.win);r.lost+=+(b.win&&!y.win)
    r.wins+=+y.win;r.timeout+=+y.timeout
  }
  return r
}
export function accept(r){
  return r.gained>r.lost&&r.timeout<=r.oldTimeout
}
// Apart from the two immediate attacks, the search may wait for the
// next activation. Only the offline ranker knows the parent result.
export const arms=['together','sprint','later-together','later-sprint']
export const pairs=arms.flatMap(a=>arms.filter(b=>b!==a).map(b=>[a,b]))
export const reference=['together','later-sprint']
export function inputs(t){
  const y=t.control.y
  return [...features(t.trigger.x),Number(y.win),Number(y.timeout),Math.min(y.losses,12)/6,
    Math.min(2,(y.rounds-t.trigger.round)/6),Math.min(2,y.actions/500)]
}
export function rewards(t){
  const b=t.control.y
  return pairs.map(([k,m])=>{
    const a=t[k].y,z=t[m].y,hit=improves(b,a)
    const rescue=!hit&&improves(b,z),cost=a.actions+(hit?0:z.actions)
    const repeat=a.hash===b.hash||!hit&&(z.hash===a.hash||z.hash===b.hash)
    return Number(hit||rescue)+.1*Number(hit)-.035*Number(repeat)-.025*Math.min(3,cost/600)
  })
}
export function fitOrder(rows,hold=false){
  const data=rows.map(t=>({v:inputs(t),w:1,t}))
  return {n:rows.length,hold,weights:data.length?ridge(data,16,({t})=>rewards(t)):[]}
}
export function order(model,t){
  if(model.hold||model.n<4)return [...reference]
  const v=inputs(t),scores=model.weights.map(w=>estimate(w,v))
  return pairs[scores.indexOf(Math.max(...scores))]
}
export function pause(blocks,kind){
  const tail=blocks.slice(-2)
  return tail.length===2&&tail.every(t=>kind==='live'?t.live<t.old||t.timeouts>t.oldTimeout:t.hits<t.fixed)
}
