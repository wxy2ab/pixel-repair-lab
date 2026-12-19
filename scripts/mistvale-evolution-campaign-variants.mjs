// Classify proposals by actual choices on recorded paths. A matching path
// is an exact deterministic transposition, even for a different program.
import {lookup,matchesPath} from './mistvale-evolution-campaign-policy.mjs'

export const starters=[
  {base:'selective',army:'volley','pressure.army':'support',upgrade:'exchange'},
  {base:'keep',capital:'citadel',upgrade:'exchange','opening.army':'mix',
    'line.army':'support',hireHero:'reach',axis:'pursue',strike:'secure'},
  {base:'selective',hireHero:'force','opening.build':'market','pressure.bond':'power'},
  {base:'keep',army:'mix',capital:'haven',upgrade:'exchange',promote:'power','advantage.axis':'mass'}
]

const clamp=n=>Math.max(-1,Math.min(1,n))
export function utility(g,anchor){
  if(g.win)return 1
  if(g.duplicate)return -.6
  const survive=clamp((g.turns-anchor.turns)/10),fight=clamp((g.attacks-anchor.attacks)/24)
  const exchange=clamp((g.exchanges-anchor.exchanges)/14)
  return .06*survive+.035*fight+.075*exchange+
    .1*clamp(anchor.survivors-g.survivors)+.14*(+g.alive- +anchor.alive)+.12*(g.share-anchor.share)
}
export function alternatives(g,scoped){
  const genes=new Map()
  for(const e of g.events){
    for(const [value,pick] of Object.entries(e.picks)){
      if(pick===e.choice)continue
      const key=scoped?e.mode+'.'+e.role:e.role
      if(!scoped&&g.program[e.mode+'.'+e.role])continue
      const id=key+'='+value
      if(!genes.has(id))genes.set(id,{key,value,count:0})
      genes.get(id).count++
    }
  }
  return [...genes.values()]
}
export function idOf(program){
  return JSON.stringify(Object.keys(program).sort().map(k=>[k,program[k]]))
}
export const hashCode=s=>{
  let h=2166136261
  for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)
  return (h>>>0)/4294967296
}
export function distinct(row,program){
  return !row.some(g=>matchesPath(program,g.events))
}
export function diff(a,program){
  let count=0,first=-1
  const roles=new Set()
  for(const [i,e] of a.events.entries())if(lookup(program,e)!==e.choice){
    count++
    roles.add(e.role)
    if(first<0)first=i
  }
  return {count,first,roles:roles.size}
}
