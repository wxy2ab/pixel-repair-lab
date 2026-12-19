// Public-only. Each row describes one currently observable allied unit.
// ETA estimates compare broad regions, never grant a movement order.
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
const point=({x,y})=>({x,y})
const sum=(xs,f)=>xs.reduce((s,t,j)=>s+f(t,j),0)
const cap=v=>Math.max(-2,Math.min(2,v))
const nearest=(xs,f)=>xs.reduce((a,b)=>f(a)<=f(b)?a:b)
const eta=(t,p)=>Math.max(0,t.field.at(p)-t.u.reach)/Math.max(1,t.u.mp)
const cover=u=>u.role==='armor'||u.role==='line'
function progress(frames,u,p){
  for(const f of frames){
    const prev=f.units.find(t=>t.side===u.side&&t.id===u.id)
    if(prev&&f.round<frames.at(-1).round)
      return (gap(prev,p)-gap(u,p))/(frames.at(-1).round-f.round)
  }
  return 0
}
export function design({frame:s,frames,teams}){
  if(!teams.length||frames.at(-1).round!==s.round||frames.some(t=>t.round>s.round))
    throw Error('Missing pre-deployment history')
  const live=s.units.map(u=>({u,field:travel(s,u)}))
  const own=live.filter(t=>!t.u.side),foe=live.filter(t=>t.u.side)
  const chief=own.find(t=>t.u.type==='leader')?.u
  if(!chief||!foe.length)throw Error('Need a visible threat and own leader')
  const sides=teams.map((team,j)=>{
    const rivals=foe.filter(t=>t.u.side===team.side)
    const lord=rivals.find(t=>t.u.type==='leader')?.u??s.homes.find(t=>t.side===team.side)
    const active=rivals.filter(t=>t.u.type!=='leader')
    const closing=sum(active,t=>progress(frames,t.u,chief))/Math.max(1,active.length)
    return {rivals,lord,front:active.length?active:rivals,team,closing,j}
  })
  const units=own.map(t=>{
    const {u,field}=t,leader=+(u.type==='leader')
    const others=own.filter(r=>r!==t)
    const friends=others.filter(r=>gap(u,r.u)<=3)
    const danger=Math.min(10,...foe.map(r=>eta(r,u)))
    const exposed=gap(u,chief)
    const fast=cap((u.mp-6)/3)
    const best=Math.min(10,...foe.map(r=>eta(t,r.u)))
    const advance=progress(frames,u,sides[0].lord)
    const x=[leader,fast,u.fly,(u.reach-2),+(u.role==='mend'),+cover(u),
      (u.hp-30)/16,(u.remaining-u.mp)/6,cap(exposed/6),cap(advance/4),
      cap((danger-3)/3),cap((best-3)/3),friends.length/6,
      +friends.some(r=>cover(r.u)),leader*s.city,leader*cap(teams[0].press*3),
      +own.every(r=>r.u.mp<=u.mp),cap((gap(chief,sides[0].lord)-gap(u,sides[0].lord))/4)]
    const options=[]
    for(const {rivals,front,lord,closing,team,j} of sides){
      const first=front.length?nearest(front,r=>eta(r,u)):null
      const enemy=first?.u??lord
      const mainPath=field.path(lord),otherPath=field.path(enemy)
      const lane=mainPath.length?mainPath:otherPath.length?otherPath:[point(u)]
      const trial=otherPath.length?otherPath:lane
      const elapsed=p=>Math.max(0,field.at(p)+u.mp-u.remaining)/Math.max(1,u.mp)
      const hostile=p=>front.length?Math.min(...front.map(r=>eta(r,p))):gap(p,lord)/6
      // Find the first place both vanguards can reach. The target must
      // physically reach the tile. Its allies and enemy may shoot at range.
      const balance=p=>{
        const a=elapsed(p),b=hostile(p)
        const friend=Math.min(8,...others.map(o=>eta(o,p)))
        return Math.max(a,b)+.4*Math.abs(a-b)+.15*Math.max(0,friend-a)
      }
      const intercept=nearest(trial,balance)
      const towards=(distance)=>nearest(lane,p=>Math.abs(gap(p,lord)-distance))
      const markers=[['guard',u],['clash',intercept],['drive',towards(6+u.reach)],['rush',towards(1+u.reach)]]
      for(const [mode,p] of markers){
        const a=elapsed(p),b=hostile(p)
        const allies=others.filter(o=>eta(o,p)<=a+.5)
        const threats=rivals.filter(o=>eta(o,p)<=a+.5)
        const guard=+(mode==='guard'),clash=+(mode==='clash'),rush=+(mode==='rush')
        const v=[guard,clash,rush,+!j,cap(3*team.press),cap(closing/4),
          +(rivals.length>0),cap((a-2)/2),cap((b-2)/2),cap(Math.abs(a-b)/2),
          cap(Math.max(a,b)/3),cap((gap(u,lord)-gap(chief,lord))/5),
          cap((gap(p,lord)-gap(p,chief))/15),cap((gap(p,chief)-10)/10),
          +allies.some(o=>cover(o.u)),+allies.some(o=>o.u.reach>=3),
          cap(allies.length/6),cap(threats.length/6),guard*leader,guard*fast,
          guard*cap(3*team.press),clash*fast,rush*fast,guard*s.city,rush*s.city,
          guard*s.fog,clash*s.fog,cap((a-2)/2)*u.fly,guard*cap(exposed/6)]
        options.push({p:point(p),side:team.side,mode,x:v})
      }
    }
    return {id:u.id,type:u.type,p:point(u),speed:u.mp,nearest:danger,x,options}
  })
  for(const {x,options} of units)for(const v of [x,...options.map(t=>t.x)])
    if(!v.every(Number.isFinite))throw Error('Non-finite coordinates or features')
  return {w:s.w,h:s.h,units}
}
export function softmax(scores){
  const hi=Math.max(...scores)
  const a=scores.map(z=>Math.exp(z-hi))
  const norm=sum(a,t=>t)
  return a.map(z=>z/norm)
}
const logits=(items,w)=>items.map(t=>sum(t.x,(v,i)=>v*w[i]))
// Conditional logit. A sample is a choice set, not independent binary
// labels. A map with two observed arms contributes at most one per seat.
function train(rows,penalty){
  if(!rows.length)throw Error('No matched targets')
  const zero=()=>Array(rows[0].items[0].x.length).fill(0)
  const w=zero(),m=zero(),v=zero(),total=sum(rows,t=>t.weight)
  for(let k=1;k<=96;k++){
    const g=w.map(t=>t*penalty)
    for(const {items,y,weight} of rows){
      const probs=softmax(logits(items,w))
      for(let j=0;j<items.length;j++){
        const err=(probs[j]-y[j])*weight/total
        const x=items[j].x
        for(let i=0;i<w.length;i++)g[i]+=err*x[i]
      }
    }
    for(let i=0;i<w.length;i++){
      m[i]=.9*m[i]+.1*g[i]
      v[i]=.999*v[i]+.001*g[i]*g[i]
      w[i]-=.065*m[i]/(1-.9**k)/(Math.sqrt(v[i]/(1-.999**k))+1e-8)
    }
  }
  return w
}
export function learn(records,penalty){
  const unit=[],move=[]
  for(const {d,hits} of records){
    const items=d.units
    const observed=hits.filter(p=>items.some(u=>u.id===p.id))
    for(const p of observed){
      const weight=1/observed.length
      unit.push({items,y:items.map(u=>Number(u.id===p.id)),weight})
      const {options}=items.find(u=>u.id===p.id)
      // Smoothed route labels use the target location only, never the
      // identity of the attacking side, turn number or actual orders.
      move.push({items:options,y:softmax(options.map(t=>-gap(t.p,p)/1.75)),weight})
    }
  }
  return {penalty,n:unit.length,unit:train(unit,penalty),move:train(move,penalty)}
}
// Spread each forecast over legal *prediction centers*. An unknown
// tile is permitted as a center and never interpreted as a movement.
export function center({w,h},cloud,first=null){
  const value=new Float64Array(w*h)
  for(const {p,weight} of cloud){
    if(first&&gap(first,p)<=4)continue
    for(let y=Math.max(0,p.y-4);y<=Math.min(h-1,p.y+4);y++){
      for(let x=Math.max(0,p.x-4);x<=Math.min(w-1,p.x+4);x++){
        const d=gap({x,y},p)
        if(d<=4)value[y*w+x]+=weight*(1-.025*d)
      }
    }
  }
  let best=-1
  for(let k=0;k<value.length;k++){
    if(first&&k===first.y*w+first.x)continue
    if(best<0||value[k]>value[best])best=k
  }
  if(best<0)throw Error('Two distinct centers required')
  if(first&&!value[best]){
    const other=cloud.find(t=>gap(first,t.p)>0)
    if(other)return other.p
  }
  return {x:best%w,y:Math.floor(best/w)}
}
export function distribution(d,model,mode='joint'){
  const {units}=d
  const prob=softmax(logits(units,model.unit))
  const risk=units.map((u,i)=>({id:u.id,type:u.type,p:u.p,prob:prob[i]})).sort((a,b)=>b.prob-a.prob)
  const cloud=units.flatMap((u,i)=>{
    const prior=mode==='equal'?1/units.length:prob[i]
    if(mode==='static')return [{p:u.p,weight:prior}]
    const values=softmax(logits(u.options,model.move))
    return u.options.map(({p},j)=>({p,weight:prior*values[j]}))
  })
  return {risk,cloud}
}
export function project(d,model,meeting,mode='joint'){
  const {risk,cloud}=distribution(d,model,mode)
  const primary=center(d,cloud)
  return {risk,one:[primary],two:[primary,center(d,cloud,primary)],backup:[meeting,center(d,cloud,meeting)]}
}
