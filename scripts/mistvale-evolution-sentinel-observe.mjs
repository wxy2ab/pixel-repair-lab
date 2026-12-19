// Inputs are limited to the player's end-of-turn view. The response
// trace is used separately in sentinel-data, never by the live driver.
import {pressure} from './mistvale-evolution-pressure.mjs'

export function captain(M,v){
  if(v.round<3||v.round>28||v.phase!=='playing')return null
  const u=v.units.find(t=>!t.side&&t.type==='leader'&&t.hp>0)
  if(!u||!u.mp||u.acted||u.guard||u.transport||u.z)return null
  const t=pressure(M,v).find(r=>r.id===u.id&&r.x.chief)
  if(!t||t.x.near)return null
  const s=M.v4Visible(v),map=M.mapOf(s)
  const known=p=>!s.fog||M.explored(s,p)
  const plots=map.economy?.plots??[],own=s.eco?.stocks?.[0]??{}
  const sites=(s.eco?.sites??[]).filter((b,i)=>b?.side>0&&plots[i]&&known(plots[i]))
  const levels=sites.filter(b=>b.type==='sanctum'&&b.branch===1).map(b=>M.economy.siteLevel(b))
  const limits=M.townLimits(s)
  const foes=s.units.filter(o=>o.side>0&&o.hp>0&&!o.z&&!o.transport&&!o.guard&&known(o))
  const values=foes.map(o=>{
    const r=M.stats(o),d=M.distance(u,o),mp=Math.max(1,r.mp)
    const cost=reach=>Math.max(0,Math.ceil((d-reach)/mp)-1)
    const ranged=Math.max(0,...r.attacks.filter(a=>!a.magic&&a.reach>1).map(a=>a.reach))
    return {fills:cost(r.reach),range:ranged?cost(ranged):20,
      force:Math.max(0,...r.attacks.map(a=>a.strikes*a.damage))/(1+cost(r.reach))}
  })
  const tiles=(map.layers?.[0]??map).tiles
  const x={...t.x,richness:s.config.richness??0,scale:s.config.size??0,
    trade:limits.trade,craft:limits.craft,actions:limits.actions,
    stock:own.crystal??0,gem:own.gem??0,metal:own.metal??0,cash:s.gold[0],mpLeft:u.mp,
    sites:sites.length,brew:levels.length,sanctum:Math.max(0,...levels),
    markets:sites.filter(b=>b.type==='market').length,
    sides:new Set(foes.map(o=>o.side)).size,
    refills:Math.min(8,...values.map(a=>a.fills)),
    bowRefills:Math.min(8,...values.map(a=>a.range)),
    double:values.filter(a=>a.fills<=1).length,farBow:values.filter(a=>a.range<=4).length,
    burst:Math.round(Math.max(0,...values.map(a=>a.force))*100)/100,
    edge:Math.min(u.x,u.y,tiles.length-1-u.y,tiles[u.y].length-1-u.x)}
  for(const k of Object.keys(x))if(!Number.isFinite(x[k]))throw Error('Invalid observation '+k)
  return {id:u.id,x}
}
