// Same compact tables as the live Grid player. The long and short plans
// have an identical prefix but now each gets credit at the launch decision.
import assert from 'node:assert/strict'
import {actions,estimate} from './mistvale-evolution-inlet-grid-fit.mjs'
import {defaultArm,bins} from './mistvale-evolution-inlet-grid-player.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'

export const variants=['grid','launch','stable','local']
const sum=a=>a.reduce((p,t)=>p+t,0)
const groupSums=(ts,key)=>Array.from(Map.groupBy(ts,t=>t[key]).values(),rs=>sum(rs.map(t=>t.gain)))
const fix=x=>Math.round(x*1e6)/1e6
export function utility(y,log){
  // An eliminated seat cannot be blamed for the remainder of a timeout.
  // It still has zero wins. Reported global timeouts are never recoded.
  return Number(y.win)-.25*Number(y.timeout&&!log.fallen)
}
function evidence(ts){
  const maps=groupSums(ts,'i'),days=groupSums(ts,'index')
  const total=sum(maps),scale=Math.sqrt(sum(maps.map(v=>v*v)))
  const margin=total-.65*scale
  const positive=days.filter(d=>d>0).length
  return {days:days.length,positive,total,scale,margin,
    usable:days.length>=3&&positive>=2&&margin>0&&sum(ts.map(t=>t.win))>0}
}
function alternative(rows,ref,arm,w,local){
  const samples=rows.filter(t=>t.windows[w]).map(t=>{
    const a=t.results[arm],b=t.results[ref]
    return {i:t.i,index:t.index,gain:utility(a,t.film[arm])-utility(b,t.film[ref]),
      win:Number(a.win)-Number(b.win),keys:bins(t.windows[w].x,w)}
  })
  const e=evidence(samples)
  if(e.days<3)return null
  const bias=fix((e.usable?e.margin:Math.min(-1,e.total))/(samples.length+12))
  const offset={}
  if(local){
    const buckets=new Map()
    for(const s of samples)for(const k of s.keys){
      if(!buckets.has(k))buckets.set(k,[])
      buckets.get(k).push(s)
    }
    for(const [k,ts] of buckets){
      if(ts.length===samples.length)continue
      const v=evidence(ts)
      if(v.days<3||!v.usable&&!e.usable)continue
      const net=v.total>0?Math.max(0,v.margin):Math.min(0,v.total+.65*v.scale)
      offset[k]=fix((net-bias*ts.length)/(ts.length+25))
    }
  }
  return e.usable||Object.values(offset).some(x=>x>0)?{arm,bias,offset}:null
}
export function fit(rows,grid,index){
  assert.ok(grid.index===index&&rows.every(t=>t.index<index),'Lookahead in launch fit')
  const launch=structuredClone(grid)
  const stable={index,groups:{}},local={index,groups:{}}
  for(const [g,ts] of Map.groupBy(rows,t=>t.group)){
    const one=stable.groups[g]={},two=local.groups[g]={}
    if(g.startsWith('eliminate/open/')){
      const v=estimate(ts,g,'commit','needle')
      if(v.head)launch.groups[g].commit.push(v.head)
    }
    for(const w of windowFor(g)){
      const options=actions(g,w)
      if(w==='commit')options.push('needle')
      const ref=w==='pursue'?'raid':w==='enlist'?'base':defaultArm(g)
      const others=options.filter(a=>a!==ref)
      one[w]=others.map(a=>alternative(ts,ref,a,w,false)).filter(Boolean)
      two[w]=others.map(a=>alternative(ts,ref,a,w,true)).filter(Boolean)
    }
  }
  return {grid,launch,stable,local}
}
// Model selection sees only previously predicted seats. A selector that
// has never changed a decision cannot be promoted for that rule.
export function promote(past,models,index){
  assert.ok(past.every(t=>t.index<index))
  const chosen=structuredClone(models.grid),evidenceByGroup={}
  for(const [g,ts] of Map.groupBy(past,t=>t.group)){
    const audit=evidenceByGroup[g]={}
    let high=0,mode='grid'
    for(const k of variants.slice(1)){
      const xs=ts.filter(t=>t.picks[k]!==t.picks.grid).map(t=>({
        i:t.i,index:t.index,gain:t.scores[k]-t.scores.grid,win:Number(t.wins[k])-Number(t.wins.grid)
      }))
      const e=evidence(xs)
      audit[k]=e
      if(e.usable&&e.margin>high){
        mode=k
        high=e.margin
      }
    }
    audit.mode=mode
    chosen.groups[g]=structuredClone(models[mode].groups[g])
  }
  return {chosen,evidenceByGroup}
}
