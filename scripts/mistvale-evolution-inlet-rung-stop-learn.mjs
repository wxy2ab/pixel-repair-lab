// Train on observed returns under the *preceding* stopping rule. Use no
// hindsight max over future outcomes, even for a rejected early proposal.
import assert from 'node:assert/strict'
import {ridge} from './mistvale-evolution-inlet-pivot-train.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {accept,size} from './mistvale-evolution-inlet-rung-stop-policy.mjs'
const eq=assert.deepEqual
export function utility(b,y){
  if(b.win!==y.win)return y.win?1:-1
  if(!b.win)return 0
  return .12*(Number(improves(b,y))-Number(improves(y,b)))
}
export function fit(labels){
  for(const t of labels)assert.ok(t.v.length===size&&t.v.every(Number.isFinite)&&t.w>0)
  return {weights:labels.length?ridge(labels,25,t=>[t.target])[0]:Array(size).fill(0),threshold:.015}
}
export function evaluate(start,changes,stop,players){
  const decisions=changes.map(t=>accept(stop,t.v))
  const outcomes=[start,...changes.map(t=>t.result)]
  const first=decisions.indexOf(false),index=first<0?changes.length:first
  const labels=[]
  let future=outcomes.at(-1)
  for(let i=changes.length-1;i>=0;i--){
    const {v,level}=changes[i]
    const target=utility(outcomes[i].y,future.y)
    labels.unshift({level,v,w:3/players,target,now:utility(outcomes[i].y,outcomes[i+1].y)})
    if(!decisions[i])future=outcomes[i]
  }
  eq(outcomes[index],future)
  return {index,decisions,labels,final:future}
}
export function summary(rows){
  const counts={seats:0,decisions:0,used:0,stopped:0,partial:0,base:0,all:0,live:0,
    gain:0,loss:0,improved:0,worse:0,saved:0,missed:0,credit:0}
  for(const t of rows){
    const {start,changes,final,index,labels}=t
    const b=start.y,y=final.y,z=changes.at(-1)?.result.y??b
    counts.seats++;counts.base+=+b.win;counts.live+=+y.win;counts.all+=+z.win
    counts.decisions+=changes.length;counts.used+=index
    counts.stopped+=+(index<changes.length);counts.partial+=+(index>0&&index<changes.length)
    counts.gain+=+(!b.win&&y.win);counts.loss+=+(b.win&&!y.win)
    counts.improved+=+(b.win&&improves(b,y));counts.worse+=+(y.win&&improves(y,b))
    counts.saved+=+(!z.win&&y.win);counts.missed+=+(z.win&&!y.win)
    counts.credit+=labels.filter(t=>t.now!==t.target).length
  }
  return counts
}
