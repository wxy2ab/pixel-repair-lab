import {observe} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {scale} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {create as pairs,teach as update,freeze as snapshot} from './mistvale-evolution-inlet-lance-starling-pairs.mjs'
import {create,plans,teach,freeze} from './mistvale-evolution-inlet-lance-kestrel-fit.mjs'
import {keyed} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {variants,propose} from './mistvale-evolution-inlet-lance-kestrel-choice.mjs'
const sizes=[2,3,4],types=['duel','ffa'],type=v=>v.c.n===2?'duel':'ffa'
export function build(warm){
  return {table:create(),states:keyed(types,k=>pairs(scale(warm.filter(v=>type(v)===k&&v.now&&v.x).map(observe),'joint'))),
    credit:keyed(sizes,()=>keyed(variants,k=>({gain:0,drop:0,late:0,miss:0,n:0}))),observations:0}
}
function best(results){
  let score=0,out='keep'
  for(const [k,t] of Object.entries(results)){
    const value=t.gain-t.drop-.22*t.late-.33*Math.sqrt(t.gain+t.drop)-.02*t.miss
    if(value>score){out=k;score=value}
  }
  return out
}
export function exportPlayer(s){
  return {table:structuredClone(freeze(s.table)),pairs:keyed(types,k=>snapshot(s.states[k])),
    active:keyed(sizes,n=>best(s.credit[n]))}
}
export function commit(model,v,ctx){
  return {...propose(model,v,ctx),table:plans(model.table,v)}
}
export function feedback(s,v,p,known,calibrate){
  const b=known[v.incumbent]
  if(!b)throw Error('Unpaid parent')
  teach(s.table,v,p.table,known,calibrate)
  if(v.x&&v.now)update(s.states[type(v)],v,known)
  s.observations+=Object.keys(known).length-1
  if(!calibrate)return
  const credit=s.credit[v.c.n]
  for(const k of variants){
    const y=known[p.moves[k]],t=credit[k]
    if(!y){t.miss++;continue}
    t.gain+=+(!b.win&&y.win);t.drop+=+(b.win&&!y.win)
    t.late+=+y.timeout- +b.timeout;t.n++
  }
}
