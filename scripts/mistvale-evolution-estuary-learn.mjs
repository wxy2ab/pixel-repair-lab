// Labels for deployment and for paid retries are deliberately disjoint.
// Deployment sees public settings. Offline retries also see the incumbent
// and only those continuations which were already run on this seat.
import assert from 'node:assert/strict'
import {lookup} from './mistvale-evolution-estuary-choose.mjs'

export const available=fog=>['anchor','bank','wing','screen',...fog==='all'?['flank','reach']:[]]
const sum=(xs,k)=>xs.reduce((n,r)=>n+Number(k(r)),0)
const group=(xs,k)=>[...Map.groupBy(xs,k).values()]
const grade=r=>Number(r.win)-.15*Number(r.timeout)
export const sector=t=>t.players+'/'+t.fog+'/'+t.size
export function scenarios(){
  return [2,3,4].flatMap(players=>['all','partial','off'].flatMap(fog=>[3,4].map(size=>({players,fog,size}))))
}
// Cluster the change in utility by physical map. Shrink toward the parent
// if only one batch contributed gains or there was little real intervention.
export function fitChoice(history){
  assert.ok(history.length)
  return Object.fromEntries(scenarios().map(q=>{
    const rows=history.filter(t=>t.fog===q.fog)
    const weights=t=>(t.players===q.players?2.5:1)*(t.size===q.size?1.5:1)
    const scores={base:0},evidence={}
    for(const a of available(q.fog)){
      const effect=t=>weights(t)*(grade(t.results[a])-grade(t.results.base))
      const n=sum(rows,weights),gain=sum(rows,effect)
      const variance=sum(group(rows,r=>r.i),xs=>sum(xs,effect)**2)
      const changes=rows.filter(r=>r.results[a].hash!==r.results.base.hash)
      const batches=group(changes,r=>r.index).length
      const wins=group(changes,r=>r.index).filter(xs=>sum(xs,effect)>0).length
      const se=Math.sqrt(variance)
      scores[a]=batches>=2&&wins>=2?(gain-.65*se)/(n+40):0
      evidence[a]={n:rows.length,changed:changes.length,batches,wins,gain,se}
    }
    const pick=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0]
    return [sector(q),{pick,scores,evidence}]
  }))
}
export function improves(prior,r){
  return r.win&&(!prior.win||r.rounds<=prior.rounds&&r.losses<=prior.losses&&
    (r.rounds<prior.rounds||r.losses<prior.losses))
}
function outcome(b,r){
  if(r.hash===b.hash)return 'duplicate'
  if(improves(b,r))return 'gain'
  if(r.timeout)return 'timeout'
  if(r.win)return 'trade'
  if(b.win)return 'lost'
  return r.rounds>b.rounds?'longer':'earlier'
}
const phase=r=>r.timeout?'timeout':r.rounds<=8?'early':r.rounds<=13?'middle':'late'
const signature=(t,b)=>[t.fog,t.players,t.size,phase(b),b.win]
const similarity=(q,x)=>[1,2.2,1.35,1.7,1].reduce((w,n,j)=>q[j]===x[j]?w*n:w,1)
// A compact joint outcome table retains dependencies between execution
// variants. Hash IDs are replaced by within-seat equivalence classes.
export function fitSearch(history){
  return history.map(t=>{
    const hashes=new Map()
    const variants=Object.fromEntries(Object.entries(t.results).map(([a,r])=>{
      if(!hashes.has(r.hash))hashes.set(r.hash,hashes.size)
      return [a,{path:hashes.get(r.hash),effect:outcome(t.results.base,r),win:r.win,rounds:r.rounds,losses:r.losses}]
    }))
    return {x:signature(t,t.results.base),variants}
  })
}
export function rank(model,q,b,seen){
  const x=signature(q,b)
  const pool=model.filter(r=>r.x[0]===x[0]&&r.x[4]===x[4])
  const choices=available(q.fog).filter(a=>!seen.some(t=>t.arm===a))
  const scores={}
  for(const a of choices){
    let n=0,gain=0,diverse=0
    for(const {x:y,variants:v} of pool){
      let weight=similarity(x,y),prior=v.base
      const paid=new Set([v.base.path])
      for(const t of seen){
        const old=v[t.arm]
        paid.add(old.path)
        if(improves(prior,old))prior=old
        if(t.effect===old.effect)weight*=2
      }
      n+=weight
      if(paid.has(v[a].path))continue
      diverse+=weight
      if(improves(prior,v[a]))gain+=weight
    }
    scores[a]=(gain+.065*diverse)/(10+n)
  }
  const arm=choices.sort((a,b)=>scores[b]-scores[a])[0]
  return {arm,scores}
}
// Choose the best non-adaptive pair on preceding blocks, separately for
// repairs and improving existing victories, with the exact same arm pool.
export function fixed(history,fog,won){
  const data=history.filter(t=>t.fog===fog&&t.results.base.win===won)
  const names=available(fog)
  const hits=pair=>sum(data,({results:r})=>pair.some(a=>improves(r.base,r[a])))
  const pairs=names.flatMap((a,k)=>names.slice(k+1).map(b=>[a,b]))
  return pairs.sort((a,b)=>hits(b)-hits(a))[0].sort((a,b)=>hits([b])-hits([a]))
}
export function retry(model,q,b,run,limit,pair=null){
  const history=[],paths=new Set([b.hash])
  let best=b
  for(let k=0;k<limit;k++){
    const {arm,scores}=pair?{arm:pair[k],scores:null}:rank(model,q,b,history)
    assert.ok(arm&&!history.some(t=>t.arm===arm))
    const r=run(arm)
    const better=improves(best,r)
    if(better)best=r
    history.push({arm,scores,hash:r.hash,effect:outcome(b,r),better,different:!paths.has(r.hash),best:best.hash})
    paths.add(r.hash)
  }
  return {history,better:improves(b,best),best}
}
export function choose(policy,t){
  return lookup({sides:t.players,fog:t.fog,size:t.size},policy)
}
