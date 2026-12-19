import assert from 'node:assert/strict'
import {menu} from './mistvale-evolution-inlet-grid.mjs'
import {bins,defaultArm} from './mistvale-evolution-inlet-grid-player.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export function actions(g,w){
  switch(w){
    case 'invest':return ['base','caravan','foundry']
    case 'enlist':return ['base','guild','line']
    case 'commit':return ['base','raid','late','relief']
    case 'pursue':return ['raid','needle']
    case 'march':return menu(g)
    default:throw Error('Unknown window')
  }
}
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const points=r=>Number(r.win)-.25*Number(r.timeout)
const groupSum=(rs,fn)=>[...Map.groupBy(rs,fn).values()].map(xs=>sum(xs.map(t=>t.gain)))
const fixed=x=>Math.round(x*1e6)/1e6
// Each comparison is paired on map, seat, opponents and combat stream.
// Unreached decisions have no features. Counts are over physical maps,
// so one lucky four-player map cannot unlock a player.
export function estimate(rows,g,w,arm){
  const ref=w==='pursue'?'raid':w==='enlist'?'base':defaultArm(g)
  const rowsWithDecision=rows.filter(t=>t.windows[w])
  const sample=rowsWithDecision.map(t=>{
    const a=t.results[arm],b=t.results[ref],x=t.windows[w].x
    return {i:t.i,index:t.index,keys:bins(x,w),gain:points(a)-points(b),
      time:Number(a.timeout)-Number(b.timeout),diff:a.hash!==b.hash}
  })
  const maps=groupSum(sample,r=>r.i),days=groupSum(sample,r=>r.index)
  const n=sample.length,total=sum(maps),noise=Math.sqrt(sum(maps.map(v=>v*v)))
  const timeouts=sum(sample.map(t=>t.time))
  const evidence={n,maps:maps.length,changed:sample.filter(r=>r.diff).length,total,timeouts,
    batches:days.length,positive:days.filter(x=>x>0).length,negative:days.filter(x=>x<0).length}
  if(evidence.batches<3)return {evidence}
  // A negative global effect need not invalidate a locally useful action.
  // Require the same multi-batch test independently in each local bin.
  const global=evidence.positive>=2&&total>noise&&timeouts<=0
  const bias=(global?total-noise:Math.min(-1,total-.5*noise))/(n+12)
  const parts=new Map()
  for(const t of sample)for(const k of t.keys){
    if(!parts.has(k))parts.set(k,[])
    parts.get(k).push(t)
  }
  const offset={}
  for(const [k,rs] of parts){
    const m=groupSum(rs,t=>t.i),d=groupSum(rs,t=>t.index)
    if(m.length<3||d.length<3)continue
    const local=sum(m),sd=Math.sqrt(sum(m.map(y=>y*y)))
    // The penalty grows when gains on a single map dominate.
    const edge=local>0?Math.max(0,local-sd):Math.min(0,local+sd)
    if(!global&&(d.filter(v=>v>0).length<2||sum(rs.map(t=>t.time))>0||edge<=0))continue
    const residual=(edge-bias*rs.length)/(rs.length+10)
    offset[k]=fixed(.5*residual)
  }
  const useful=global||Object.values(offset).some(v=>v>0)
  return {evidence,head:useful?{arm,bias:fixed(bias),offset}:null}
}
export function fit(rows,index){
  assert.ok(rows.every(t=>t.index<index),'Future outcome in player fit')
  const groups={},evidence={}
  for(const [g,ts] of Map.groupBy(rows,t=>t.group)){
    groups[g]={}
    evidence[g]={}
    for(const w of windowFor(g)){
      const ref=w==='pursue'?'raid':w==='enlist'?'base':defaultArm(g)
      const heads=groups[g][w]=[],counts=evidence[g][w]={}
      for(const arm of actions(g,w))if(arm!==ref){
        const {head,evidence:stats}=estimate(ts,g,w,arm)
        counts[arm]=stats
        if(head)heads.push(head)
      }
    }
  }
  return {model:{index,groups},evidence}
}

const repeat=(a,b)=>a.hash===b.hash
const pattern=(r,b)=>repeat(r,b)?'duplicate':!r.win?r.timeout?'timeout':'loss':improves(b,r)?'gain':'win'
function weight(a,b){
  if(!a||!b)return .5
  const same=a.filter((k,i)=>b[i]===k).length
  return .4+1.6*(same/a.length)**2
}
// This secondary model ranks PAID attempts. It may see their results.
// Only the first public decision window is known on an untried line.
export function searchModel(history,index){
  assert.ok(history.every(t=>t.index<index),'Future outcome in search fit')
  const groups={}
  for(const t of history){
    const w=windowFor(t.group)[0],x=t.windows[w]?.x
    const outcomes={}
    for(const [arm,r] of Object.entries(t.results)){
      const {win,timeout,rounds,losses}=r
      outcomes[arm]={win,timeout,rounds,losses,hash:Object.values(t.results).findIndex(a=>a.hash===r.hash)}
    }
    ;(groups[t.group]??=[]).push({keys:x?bins(x,w):null,outcomes})
  }
  return {index,groups}
}
export function remaining(g,active,gate){
  return menu(g).filter(a=>a!==active&&a!=='base'&&a!=='prior'&&
    !(gate===false&&g.startsWith('leaders/open/')&&['wheel','chase','rampart','cache','selector'].includes(a)))
}
export function propose(model,{group,active,gate,x},baseline,first=null){
  const w=windowFor(group)[0],keys=x?bins(x,w):null
  const available=remaining(group,active,gate).filter(a=>a!==first?.arm)
  assert.ok(available.length>0)
  const data=model.groups[group]??[]
  const sample=data.map(({keys:prior,outcomes:r})=>{
    const b=r[active]
    let mass=weight(keys,prior)*(baseline.win===b.win?1:.12)
    if(first){
      const p=pattern(first.result,baseline),other=pattern(r[first.arm],b)
      mass*=p===other?1.75:.4
    }
    return {r,b,mass}
  })
  const scores={}
  for(const a of available){
    let best=-Infinity
    // On the first trial, value a pair by the union of wins, not
    // the sum of two gains that usually occur on the same seats.
    for(const partner of first?[null]:available.filter(k=>k!==a)){
      let total=0,n=0
      for(const {r,b,mass} of sample){
        const one=r[a],other=partner?r[partner]:r[first.arm]
        const hit=improves(b,one),second=improves(b,other)
        const benefit=first?(second?Number(improves(other,one)):+hit):Number(hit||second)+.25*hit
        const cost=.18*repeat(one,b)+.15*repeat(one,other)+.05*Number(one.timeout)
        total+=mass*(benefit-cost)
        n+=mass
      }
      best=Math.max(best,(1+total)/(5+n))
    }
    scores[a]=fixed(best)
  }
  const arm=available.sort((a,b)=>scores[b]-scores[a])[0]
  return {arm,scores}
}
