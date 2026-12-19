// Forecast the direction and intensity of pressure four turns out.
// Inputs are public team observations only. No next square or particular
// victim is a training target. Invisible is different from observed retreat.
import {gap,value} from './mistvale-evolution-rendezvous-zones.mjs'
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:0
const nearest=(u,army)=>Math.min(60,...army.map(t=>gap(u,t)))
const median=a=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]:0
const count=(a,f)=>a.filter(f).length
export function directions(history){
  const s=history.at(-1)
  if(!s?.homes?.length)return []
  const home=s.homes.find(t=>!t.side)
  const allies=s.units.filter(t=>!t.side)
  const leader=allies.find(t=>t.type==='leader')??home
  if(!home||!leader)return []
  const prev=history.slice(-3,-1).reverse()
  const rows=[]
  for(const base of s.homes){
    const side=base.side
    if(!side)continue
    const enemies=s.units.filter(t=>t.side===side)
    const others=s.homes.filter(t=>t.side!==side&&t.side!==0)
    const profile=[s.players,s.city,s.leaders,s.fog,s.limited,s.round,
      gap(home,base),nearest(base,others),gap(leader,home),gap(leader,base),
      allies.length,count(allies,t=>t.reach>=3),count(allies,t=>t.mp>=7),mean(allies.map(t=>t.hp)),
      mean(allies.map(t=>gap(t,home))),nearest(base,allies)]
    const past=prev.map(f=>new Map(f.units.filter(t=>t.side===side).map(t=>[t.id,t])))
    const course=[]
    for(const t of enemies){
      const older=past.findLastIndex(m=>m.has(t.id))
      if(older<0)continue
      const p=past[older].get(t.id)
      const age=Math.max(1,s.round-prev[older].round)
      course.push({advance:(gap(p,home)-gap(t,home))/age,
        retreat:(gap(p,base)-gap(t,base))/age,pace:gap(p,t)/age,
        flank:(nearest(p,others)-nearest(t,others))/age})
    }
    const now=enemies.map(t=>({t,home:gap(t,home),leader:gap(t,leader),other:nearest(t,others),
      range:nearest(t,allies)-t.reach,dist:gap(t,base)}))
    const gapToLine=Math.min(60,...now.map(a=>a.range-a.t.mp))
    const geometry=[enemies.length,gapToLine,nearest(home,enemies),nearest(leader,enemies),
      Math.min(60,...now.map(a=>a.home-a.t.reach-a.t.mp)),mean(now.map(a=>a.home)),
      mean(now.map(a=>a.range)),mean(now.map(a=>a.dist)),median(now.map(a=>a.other-a.home)),
      count(now,t=>t.home<t.other),count(now,t=>t.home<t.dist),count(now,t=>t.range<=2*t.t.mp),
      count(now,t=>t.range<=t.t.mp),count(now,t=>t.t.reach>=3),count(now,t=>t.t.type==='leader')]
    const movement=[course.length,...past.map(m=>m.size),...Array(2-past.length).fill(0),
      count(course,a=>a.advance>0),count(course,a=>a.retreat>0),count(course,a=>a.flank>0),
      count(course,a=>a.pace>2),mean(course.map(a=>a.advance)),mean(course.map(a=>a.retreat)),
      mean(course.map(a=>a.pace)),mean(course.map(a=>a.flank)),median(course.map(a=>a.advance-a.flank))]
    const x=[...profile,...geometry,...movement]
    if(!x.every(Number.isFinite))throw Error('Invalid pressure features')
    // Center of approaching groups. One scout cannot drag the whole
    // army away from the public avenue of approach.
    const mass=now.map(a=>({p:a.t,w:Math.min(2,a.t.hp/24)/(1+a.home/12)}))
    mass.push({p:base,w:2})
    const weight=mass.reduce((n,a)=>n+a.w,0)
    const center=k=>Math.round(mass.reduce((n,t)=>n+t.w*t.p[k],0)/weight)
    rows.push({side,axis:{x:center('x'),y:center('y')},x,seen:enemies.length,near:gapToLine<=0,
      gap:gapToLine,clock:profile,position:[...profile,...geometry]})
  }
  return rows
}
export function readIntent(forest,x){
  if(forest.length!==3||forest.some(t=>t.n!==x.length))throw Error('Wrong pressure model')
  const p=[0,0,0]
  for(let i=0;i<3;i++)value(forest[i],x).forEach((v,j)=>{p[(i+j)%3]+=v/3})
  const [press,elsewhere,probe]=p
  return {press,elsewhere,probe,quiet:Math.max(0,1-press-elsewhere-probe)}
}
export function intentions(model,history){
  return directions(history).map(r=>({side:r.side,seen:r.seen,axis:r.axis,near:r.near,
    ...readIntent(model,r.x)})).sort((a,b)=>b.press-a.press)
}
