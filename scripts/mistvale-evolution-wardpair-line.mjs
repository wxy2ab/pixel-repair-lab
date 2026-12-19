// First distinguish two friendly intentions. A holding group expects the
// enemy to close the gap. A sortie sends mobile allies down the same lane.
// Never move enemy units or import a future frame.
import {sector} from './mistvale-evolution-wardpair-sector.mjs'
import {travel} from './mistvale-evolution-march-field.mjs'
import {gap} from './mistvale-evolution-rendezvous-zones.mjs'

export function estimate(frame,lane,holding){
  const {side,gate}=lane
  const move=sector(frame,side)
  if(!holding)return move?.gate??gate
  const home=frame.homes.find(t=>t.side===0)
  const army=frame.units.filter(t=>t.side===0)
  const enemy=frame.units.filter(t=>t.side===side)
  const target=frame.homes.find(t=>t.side===side)
  if(!home||!army.length||!target)return gate
  // Keep one cloud around the bulk of the defenders. Do not treat a lone
  // distant scout as a post that a reserve at home could plausibly cover.
  const allies=army.filter(t=>gap(t,home)<=9)
  if(!allies.length)return move?.gate??gate
  const nearest=a=>Math.min(...allies.map(t=>gap(a,t)))
  const known=enemy.sort((a,b)=>nearest(a)-nearest(b))[0]
  const direction=known??target
  const aim=allies.map(u=>{
    const support=allies.filter(t=>gap(t,u)<=3).length
    const score=gap(u,direction)-.6*Math.min(4,support)+.35*gap(u,home)
    return {u,score}
  }).sort((a,b)=>a.score-b.score)[0].u
  // Project only the distance of a typical ranged attack in front of the
  // friendly line. Unknown ground can carry an estimate, never a command.
  const path=travel(frame,aim).path(direction)
  if(!path.length)return gate
  const range=Math.min(3,known?.reach??2)
  return path[Math.min(range,path.length-1)]
}
