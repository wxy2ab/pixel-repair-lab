// At handoff, estimate which of the current guard posts would be most
// costly to vacate if the other mobile guards leave. Reserve one, only
// while the lord remains adjacent, and allow the final angle adjustment.
import {field} from './mistvale-evolution-vigil-field.mjs'
import {approaches,exposure} from './mistvale-evolution-vigil-directions.mjs'
import {remain} from './mistvale-evolution-vigil-hold.mjs'
import {angle} from './mistvale-evolution-vigil-angle.mjs'

export function critical(M,f,fronts,mobile){
  const fixed=f.friends.filter(u=>!mobile.includes(u))
  const rate=friends=>{
    const {risks}=exposure(M,{...f,friends},fronts)
    let score=0,blocked=0
    for(const t of risks){
      // Compare the strongest ranged reply and the share of useful
      // covered origins. Do not grant a shield bonus to spell damage.
      const weight=t.screened/Math.max(1,t.count)
      score+=t.risk*(1-.20*weight)
      blocked+=t.screened
    }
    return {score,blocked}
  }
  const vacant=rate(fixed)
  let best=1,pick
  for(const u of mobile){
    const held=rate([...fixed,u])
    if(held.blocked<=vacant.blocked)continue
    const gain=vacant.score-held.score
    // A fast unit has other useful work. Charge an opportunity cost
    // of one expected HP per unspent movement point for retaining it.
    const value=gain-u.mp
    if(value<=best)continue
    best=value
    pick={id:u.id,covered:held.blocked-vacant.blocked,gain:Math.round(1000*gain)/1000}
  }
  return pick
}
export function reserve(M,live){
  const f=field(M,live)
  if(!f||!f.x.supply||f.x.near||!f.x.extended)return
  const mobile=f.guards.filter(t=>t.mp>0&&!t.acted&&!t.guard&&!t.transport)
  if(!mobile.length)return
  const threats=f.dangers.filter(t=>t.factory&&M.stats(t.source).attacks.some(a=>!a.magic&&a.reach>=2))
  if(!threats.length)return
  const fronts=threats.sort((a,b)=>b.power-a.power).slice(0,5).map(approaches(M,f))
  return critical(M,f,fronts,mobile)
}
export function sector(M,ctx){
  let assigned
  const start=angle(M,{
    notify:e=>{
      if(e.stage==='escort'||e.stage==='ward')assigned=true
      ctx.notify?.(e)
    },
    fallback:v=>{
      if(!assigned)return ctx.fallback(v)
      const choice=reserve(M,v)
      if(!choice)return ctx.fallback(v)
      return remain(M,v,{round:v.round,seat:v.seat,id:choice.id},ctx.fallback)
    }
  })
  return live=>{
    assigned=false
    return start(live)
  }
}
