// A single disk in public odd-column coordinates. The route is only an
// axis of approach, not a prediction of any unit's commands or path.
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'

const sum=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const point=({x,y})=>({x,y})
const mean=(xs,f)=>sum(xs,f)/Math.max(1,xs.length)
function front(frame,units,from,to){
  const force=units.filter(t=>t.type!=='leader')
  const all=force.length?force:units
  const fastest=all.map(u=>{
    const field=travel(frame,u)
    const eta=p=>Math.max(0,field.at(p)-u.reach)/Math.max(1,u.mp)
    return {field,u,eta,at:eta(to)}
  }).sort((a,b)=>a.at-b.at)
  const first=fastest[0]?.at??10,second=fastest[1]?.at??first
  const clock=p=>{
    if(!fastest.length)return gap(p,from)/6
    const times=fastest.slice(0,6).map(t=>t.eta(p)).sort((a,b)=>a-b)
    return .55*times[0]+.45*(times[1]??times[0])
  }
  const info={first,second,spread:mean(all,u=>gap(u,from)),mass:all.length,
    pace:Math.max(0,...all.map(t=>t.mp)),sprint:sum(all,t=>+(t.mp>=8||t.fly)),
    reach:mean(all,t=>t.reach),distance:Math.min(gap(from,to),...all.map(t=>gap(t,to)))}
  return {fastest,clock,info}
}
function projected(frame,home,end,us,them){
  const paths=us.fastest.slice(0,4).map(t=>t.field.path(end)).filter(p=>p.length)
  const axis=travel(frame,{...home,fly:1}).path(end)
  if(axis.length)paths.push(axis)
  if(!paths.length)paths.push([point(home)])
  const onPath=(path,loss)=>path.reduce((a,b)=>loss(a)<=loss(b)?a:b)
  const central=p=>{
    const a=us.clock(p),b=them.clock(p)
    return Math.max(a,b)+.6*Math.abs(a-b)
  }
  const wedge=paths.map(path=>onPath(path,central))
  const front=paths.map(path=>onPath(path,p=>Math.abs(gap(p,end)-7)))
  // Find a disk that spans as much as possible of the candidate fronts.
  // Centers are regions, not deployable orders. Include unknown cells.
  const cells=[]
  for(let y=0;y<frame.h;y++)for(let x=0;x<frame.w;x++)cells.push({x,y})
  const density=sites=>{
    const value=p=>sum(sites,t=>{
      const r=gap(p,t)
      return (r<=4?1:0)+.08*Math.max(0,5-r)
    })
    let best=null,score=-Infinity
    for(const p of cells){
      const v=value(p)
      if(v>score){best=p;score=v}
    }
    return best
  }
  const band=paths.flatMap(path=>path.filter(p=>gap(p,end)>=4&&gap(p,end)<=10))
  // Move the home center two cells toward the pressured approach.
  // The leader remains inside a radius-four disk.
  return {protect:axis[Math.min(2,axis.length-1)]??point(home),cross:density(wedge),push:density([...front,...band]),
    flank:density(front),line:onPath(axis.length?axis:paths[0],p=>Math.abs(gap(p,end)-.3*gap(home,end)))}
}
export function design({frame,teams}){
  const army=frame.units.filter(t=>!t.side)
  const chief=army.find(t=>t.type==='leader')
  const main=teams[0]
  const target=frame.homes.find(t=>t.side===main?.side)
  if(!chief||!target)throw Error('Missing public front')
  const rivals=frame.units.filter(t=>t.side===main.side)
  const us=front(frame,army,chief,target),them=front(frame,rivals,target,chief)
  const zones=projected(frame,chief,target,us,them)
  const a=us.info,b=them.info
  const signals={round:frame.round,players:frame.players,fog:frame.fog,city:frame.city,
    wind:frame.wind,reserve:frame.gold,press:main.press,probe:main.probe,
    margin:main.press-sum(teams.slice(1),t=>t.press),span:gap(chief,target),
    lead:b.first-a.first,pair:b.second-a.second,
    speed:a.pace-b.pace,offset:a.spread-b.spread,wide:a.mass-b.mass,compact:-b.spread}
  for(const [k,v]of Object.entries(a))signals['us_'+k]=v
  for(const [k,v]of Object.entries(b))signals['them_'+k]=v
  if(!Object.values(signals).every(Number.isFinite))throw Error('Non-finite observation')
  return {zones,signals}
}
export function predict(observation,model){
  const {signals,zones}=design(observation)
  const k=choose(signals,model)
  if(!Object.hasOwn(zones,k))throw Error('Unknown prediction region')
  return {k,center:zones[k]}
}
export function choose(signals,model){
  let node=model
  while(Array.isArray(node)){
    const [field,cut,low,high]=node
    if(!Number.isFinite(signals[field])||!Number.isFinite(cut))throw Error('Invalid area classifier')
    node=signals[field]<=cut?low:high
  }
  return node
}
