// Grow shallow trees on paired changes. A physical map enters each tree
// as a whole. Candidate interventions share splits and leaf shrinkage.
import assert from 'node:assert/strict'
import {branches} from './mistvale-evolution-inlet-field.mjs'
import {category} from './mistvale-evolution-tideline-rank.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export const arms=branches.slice(1)
const sum=(xs,f)=>xs.reduce((v,x)=>v+Number(f(x)),0)
const groups=(xs,f)=>[...Map.groupBy(xs,f).values()]
const round=n=>Math.round(n*1e5)/1e5
const count=(xs,f)=>xs.filter(f).length
const features=['round','players','fog','full','hp','ratio','adj','guard','front','cash','liquid','local',
  'direct','move','next','near','incoming','hit','dead','danger','visible','remaining','free','close','here',
  'mobile','firepower','strength','spare','horn','windStock','horns','recruit','defense','heal','exposedBow']
const utility=r=>Number(r.win)-.2*Number(r.timeout)
export function fitPlayer(rows,spec={}){
  const {depth=3,trees=72,margin=.035,min=9,shrink=9}=spec
  let seed=89773
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const eligible=rows.filter(t=>t.gate).map(t=>({
    i:t.i,x:t.gate.x,y:arms.map(a=>utility(t.results[a])-utility(t.results.prior))}))
  assert.ok(eligible.length>0)
  const maps=groups(eligible,t=>t.i)
  for(const row of eligible)for(const k of features)assert.ok(Number.isFinite(row.x[k]),k)
  const value=(counts,n)=>sum(counts,v=>v*v)/(n+shrink)
  function grow(data,left){
    const totals=arms.map((_,j)=>sum(data,t=>t.y[j]))
    const leaf={means:totals.map(v=>round(v/(data.length+shrink)))}
    if(!left||data.length<min*2)return leaf
    let best,score=value(totals,data.length)+.04
    const names=features.filter(()=>random()<.4)
    for(const k of names){
      const xs=data.slice().sort((a,b)=>a.x[k]-b.x[k])
      const before=arms.map(()=>0)
      for(let j=0;j<xs.length-min;j++){
        for(let i=0;i<arms.length;i++)before[i]+=xs[j].y[i]
        if(j+1<min||xs[j].x[k]===xs[j+1].x[k])continue
        if(j>min&&j+min+1<xs.length&&random()<.55)continue
        const gain=value(before,j+1)+value(totals.map((v,i)=>v-before[i]),xs.length-j-1)
        if(gain>score){
          score=gain
          best={k,split:xs[j].x[k]}
        }
      }
    }
    if(!best)return leaf
    const {k,split}=best
    return [k,split,grow(data.filter(t=>t.x[k]<=split),left-1),grow(data.filter(t=>t.x[k]>split),left-1)]
  }
  const forest=Array.from({length:trees},()=>{
    const selected=maps.filter(()=>random()<.8)
    return grow((selected.length?selected:maps).flat(),depth)
  })
  return {trees:forest,arms,margin}
}
function signature(x){
  return [x.players,x.full,x.visible>0,x.free>1,x.next<=1,x.hit>.27,x.cash>=40,x.round<8,x.front>0]
}
export function fitSearch(rows){
  const data=rows.filter(t=>t.gate).map(t=>({
    won:t.results.prior.win,z:signature(t.gate.x),
    labels:Object.fromEntries(arms.map(a=>[a,category(t.results.prior,t.results[a])]))
  }))
  const fixed={}
  for(const won of [true,false]){
    const part=data.filter(t=>t.won===won)
    const pairs=arms.flatMap((a,j)=>arms.slice(j+1).map(b=>[a,b]))
    const hits=pair=>sum(part,t=>pair.some(a=>t.labels[a]==='gain'))
    fixed[won]=pairs.sort((a,b)=>hits(b)-hits(a))[0].sort((a,b)=>hits([b])-hits([a]))
  }
  return {data,fixed}
}
export function order(model,x,won,known){
  const z=signature(x)
  const observed=Object.entries(known)
  const xs=model.data.filter(t=>t.won===won).map(t=>{
    let w=1
    for(let k=0;k<z.length;k++)if(z[k]!==t.z[k])w*=k<=3?.62:.85
    // Only condition on feedback already paid for. Complementary moves
    // retain credit even when their unconditional success rate is poor.
    for(const [name,outcome] of observed)w*=outcome===t.labels[name]?1.8:.45
    return {w,labels:t.labels}
  })
  const candidates=arms.filter(a=>!Object.hasOwn(known,a))
  const mass=sum(xs,r=>r.w)
  const scores={}
  for(const a of candidates){
    const reward=sum(xs,r=>r.w*(r.labels[a]==='gain'?1:r.labels[a]==='same'?-.07:0))
    const global=sum(xs,r=>r.labels[a]==='gain')
    scores[a]=round((reward+3*(global+1)/(xs.length+4))/(mass+3))
  }
  return {arm:candidates.sort((a,b)=>scores[b]-scores[a])[0],scores}
}
export function attempt(model,x,prior,play,fixed=false){
  const log=[],known={}
  let best=prior
  for(let i=0;i<2;i++){
    const next=fixed?{arm:model.fixed[prior.win][i]}:order(model,x,prior.win,known)
    const r=play(next.arm)
    assert.ok(r&&!Object.hasOwn(known,next.arm))
    const label=category(prior,r)
    known[next.arm]=label
    log.push({...next,label})
    if(improves(best,r))best=r
  }
  return {log,improved:improves(prior,best),best}
}
export function assess(rows){
  const totals=k=>({gain:count(rows,t=>t[k].improved),
    rescue:count(rows,t=>t[k].improved&&!t.results.prior.win),
    alone:count(rows,t=>t[k].improved&&!t[k==='fixed'?'dynamic':'fixed'].improved),
    duplicates:count(rows.flatMap(t=>t[k].log),x=>x.label==='same')})
  return {n:rows.length,old:count(rows,t=>t.results.prior.win),fixed:totals('fixed'),dynamic:totals('dynamic')}
}
