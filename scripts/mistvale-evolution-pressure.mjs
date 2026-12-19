// A public end-of-turn view. Unit ids are handles for actions and
// delayed labels only. No terrain identifier, seed or opponent inventory.
import {probability} from './mistvale-evolution-vigil-intent-signal.mjs'

const round=x=>Math.round(x*1000)/1000
const sum=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const n=(xs,f)=>sum(xs,t=>+!!f(t))
export function pressure(M,live){
  const s=M.v4Visible(live),d=M.distance,map=M.mapOf(s)
  const known=p=>!s.fog||M.explored(s,p)
  const visible=s.units.filter(u=>u.hp>0&&!u.guard&&!u.transport&&!(u.z??0)&&known(u))
  const rank=u=>{
    const r=M.stats(u),sp=M.skillPoints(u)
    const spells=M.abilities(u).map(k=>M.skills[k]).filter(a=>a.kind==='attack'&&a.spCost<=sp)
    return {u,r,screen:['armor','line'].includes(M.formation(u)),mp:r.mp,
      reach:Math.max(r.reach,...spells.map(a=>a.reach)),
      power:Math.max(0,...r.attacks.map(a=>a.damage*a.strikes),...spells.map(a=>a.power??0)),
      bow:Math.max(0,...r.attacks.filter(a=>!a.magic&&a.reach>=2).map(a=>a.reach)),
      magic:r.attacks.some(a=>a.magic)||spells.length>0}
  }
  const own=visible.filter(u=>!u.side).map(rank),foes=visible.filter(u=>u.side>0).map(rank)
  const lord=own.find(t=>t.u.type==='leader')
  const tile=p=>(map.layers?.[0]??map).tiles[p.y][p.x]
  const armyHP=sum(own,t=>t.u.hp),rivalHP=sum(foes,t=>t.u.hp)
  // Competition between targets matters even with a single opponent.
  // Other visible armies can also absorb the next action.
  for(const f of foes){
    const targets=visible.filter(t=>t.side!==f.u.side)
    f.nearest=Math.min(80,...targets.map(t=>d(f.u,t)))
    f.targets=n(targets,t=>d(f.u,t)<=f.reach+f.mp)
  }
  const rows=own.map(t=>{
    const {u,r}=t
    const close=own.filter(o=>o!==t&&d(o.u,u)===1)
    const guards=close.filter(o=>o.screen)
    const enemies=foes.map(f=>{
      const gap=d(f.u,u),left=gap-f.reach,turns=left/Math.max(1,f.mp)
      const exposed=f.bow&&gap>=2&&gap<=f.bow+f.mp
      const cover=exposed&&guards.some(g=>M.canScreen(f.u,u,g.u))
      const nearest=gap===f.nearest
      const share=(nearest?1:.5)/(1+Math.max(0,gap-f.nearest))/Math.max(1,f.targets)
      return {f,gap,left,turns,exposed,cover,nearest,share}
    })
    const near=enemies.filter(e=>e.left<=e.f.mp),later=enemies.filter(e=>e.turns<=3)
    const seen=near.filter(e=>e.left<=0)
    const incoming=sum(near,e=>e.f.power*(e.cover?.75:1))
    const open=n(M.neighbors(u.x,u.y,0),p=>{
      if(tileSafe(p)===null)return false
      return !visible.some(v=>!d(v,p))
    })
    function tileSafe(p){
      const tiles=(map.layers?.[0]??map).tiles
      return p.y>=0&&p.y<tiles.length&&p.x>=0&&p.x<tiles[p.y].length&&known(p)?tiles[p.y][p.x]:null
    }
    const x={
      round:s.round,players:s.gold.length,fog:+!!s.fog,city:+!!map.rules.city,
      leaders:+(map.rules.victory==='leaders'),army:own.length,foes:foes.length,armyHP,rivalHP,
      chief:+(t===lord),hero:+!!u.hero,hp:u.hp,max:r.hp,health:u.hp/r.hp,
      wound:r.hp-u.hp,ward:+(u.order==='ward'),tonic:+!!u.tonic,
      heal:r.heal??0,move:t.mp,reach:t.reach,power:t.power,screen:+t.screen,magic:+t.magic,
      fly:+!!r.mobility?.fly,physical:+!!t.bow,
      cover:M.groundPower(u,tile(u)),evasion:tile(u)==='w'?0:M.evasion(s,u),
      keep:+(tile(u)==='k'),village:+(tile(u)==='v'),
      toLord:lord?d(u,lord.u):80,adjacent:close.length,guards:guards.length,
      recover:Math.max(0,...close.map(t=>t.r.heal??0)),open,
      support:n(own,o=>o!==t&&d(o.u,u)<=3),around:n(enemies,e=>e.gap<=3),
      gap:Math.min(80,...enemies.map(e=>e.gap)),left:Math.min(80,...enemies.map(e=>e.left)),
      arrival:Math.min(6,...enemies.map(e=>e.turns)),now:seen.length,
      rivals:new Set(near.map(e=>e.f.u.side)).size,near:near.length,later:later.length,
      closest:n(near,e=>e.nearest),first:n(seen,e=>e.nearest),
      share:sum(near,e=>e.share),shareNow:sum(seen,e=>e.share),
      compete:sum(later,e=>e.share),spell:n(near,e=>e.f.magic),ranged:n(near,e=>e.exposed),
      screened:n(near,e=>e.cover),uncovered:n(near,e=>e.exposed&&!e.cover),
      flanks:n(enemies,e=>e.gap===1),immediate:sum(seen,e=>e.f.power),
      incoming,risk:incoming/u.hp,raw:sum(near,e=>e.f.power*e.share)/u.hp,
      forward:n(enemies,e=>e.gap<=t.reach)
    }
    for(const k of Object.keys(x)){
      if(!Number.isFinite(x[k]))throw Error('Invalid public variable '+k)
      x[k]=round(x[k])
    }
    return {id:u.id,x}
  })
  return rows
}
export function infer(model,x){
  return Object.fromEntries(Object.entries(model).map(([key,head])=>[key,probability(head,x)]))
}
