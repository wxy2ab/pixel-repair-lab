// Browser-safe within-kind ranking. Keep the sampled number of each kind.
// The candidate budget and the class bias therefore stay exactly the same.
import {A} from './mistvale-rl-actor.mjs'
import {kinds} from './mistvale-rl-menu.mjs'

export function proposal(model){
  const weights={}
  for(const [k,w] of Object.entries(model.weights)){
    if(!kinds.includes(k)||w.length!==A||!w.every(Number.isFinite))throw Error('Invalid proposal '+k)
    weights[k]=Float64Array.from(w)
  }
  return weights
}
export function shortlist(all,features,slate,weights){
  if(features.length!==all.length||slate.length>all.length)throw Error('Proposal shape')
  if(slate.length===all.length)return slate
  const slots=new Map(),out=slate.slice()
  for(const [i,a] of slate.entries()){
    if(!weights[a.kind]||a.kind==='end')continue
    if(!slots.has(a.kind))slots.set(a.kind,{at:[],rows:[],seen:new Map()})
    const group=slots.get(a.kind)
    group.at.push(i)
    group.seen.set(a,i)
  }
  for(const [i,a] of all.entries()){
    const group=slots.get(a.kind)
    if(!group)continue
    const w=weights[a.kind],f=features[i]
    let score=0
    for(let j=0;j<w.length;j++)score+=w[j]*f[j]
    if(!Number.isFinite(score))throw Error('Invalid proposal score')
    group.rows.push({a,score,tie:group.seen.get(a)??(slate.length+i)})
  }
  for(const {at,rows} of slots.values()){
    if(rows.length<=at.length)continue
    rows.sort((a,b)=>b.score-a.score||a.tie-b.tie)
    // At least one learned nomination per supported kind, preserving
    // one in four slots as random exploration for larger groups.
    const chosen=new Set(rows.slice(0,at.length-Math.floor(at.length/4)).map(t=>t.a))
    for(const i of at)if(chosen.size<at.length)chosen.add(slate[i])
    if(chosen.size!==at.length)throw Error('Duplicate proposal')
    let j=0
    for(const a of chosen)out[at[j++]]=a
  }
  return out
}
