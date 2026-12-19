// The choice is committed at the beginning of round three, with no
// knowledge of the other players' purchases, later moves, or outcome.
import {muster} from './mistvale-evolution-bastion-muster.mjs'
import {relief} from './mistvale-evolution-bastion-relief.mjs'
import {boost} from './mistvale-evolution-joint-boost.mjs'
import {pressure} from './mistvale-evolution-pressure.mjs'

export function openingView(M,v){
  if(v.side||v.round!==3||M.townLimits(v).actions||M.mapOf(v).rules.victory!=='leaders')return null
  const t=pressure(M,v).find(t=>t.x.chief)
  if(!t)return null
  const s=M.v4Visible(v),map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles
  const lord=s.units.find(u=>u.id===t.id),own=s.units.filter(u=>!u.side&&u.hp>0&&!u.guard)
  const bag=s.eco?.stocks?.[0]??{}
  const x={...t.x,scale:s.config.size,rich:s.config.richness,cash:s.gold[0],metal:bag.metal??0,
    gem:bag.gem??0,crystal:bag.crystal??0,buildings:M.ecoCount(s,0),
    ready:M.recruitCells(v).filter(p=>!p.z&&(!s.fog||M.explored(s,p))).length,
    front:own.filter(u=>['line','armor'].includes(M.formation(u))).length,
    bows:own.filter(u=>M.stats(u).reach>=3).length,healers:own.filter(u=>M.stats(u).heal>0).length,
    corner:M.distance(lord,{x:lord.x<tiles[0].length/2?0:tiles[0].length-1,y:lord.y<tiles.length/2?0:tiles.length-1,z:0})}
  for(const [k,n] of Object.entries(x))if(!Number.isFinite(n))throw Error('Invalid opening feature '+k)
  return x
}
export function earlyPlan(mode){
  const stop=mode==='early'?6:mode==='late'?8:7
  return {start:stop-3,stop,force:12,wait:1,gear:true,guard:30,fast:0,dx:2,dy:0,arrows:3}
}
export function opening(M,ctx,select,log=[]){
  let active
  return initial=>{
    if(active)return active(initial)
    const x=openingView(M,initial)
    if(!x)return ctx.fallback(initial)
    const mode=select(x)
    if(mode==='keep')return ctx.fallback(initial)
    const spec=earlyPlan(mode)
    if(mode==='hold')active=relief(M,ctx,{policy:spec,step:['plain']},log)
    else if(mode==='advance'){
      const attack=boost(M,ctx,null)
      active=v=>v.round<=7?attack(v):ctx.fallback(v)
    }else if(mode==='early'||mode==='late')active=muster(M,ctx,spec,log)
    else throw Error('Invalid deployment')
    return active(initial)
  }
}
