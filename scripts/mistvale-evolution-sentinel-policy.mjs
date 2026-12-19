// Evaluate an ordinary final move after all support units have acted.
// Account for multiple firing positions, not the ray in a later replay.
import {captain} from './mistvale-evolution-sentinel-observe.mjs'
import {probability} from './mistvale-evolution-vigil-intent-signal.mjs'
import {landings,place} from './mistvale-evolution-contact-field.mjs'

export function shelter(M,live,id){
  const s=M.v4Visible(live),map=M.mapOf(s),tiles=(map.layers?.[0]??map).tiles,d=M.distance
  const known=p=>!s.fog||M.explored(s,p)
  const tile=p=>tiles[p.y][p.x]
  const u=s.units.find(o=>o.id===id),pos=landings(M,s,id,{root:true})
    .filter(p=>p.hold||!p.z&&!p.special&&tile(p)!=='w')
  if(!u||pos.length<2)return null
  const visible=s.units.filter(o=>o.hp>0&&!o.z&&o.id!==id&&known(o))
  const friends=visible.filter(o=>!o.side&&!o.guard&&!o.transport)
  const rivals=visible.filter(o=>o.side>0&&!o.guard&&!o.transport).map(o=>{
    const r=M.stats(o),mp=Math.max(1,r.mp)
    const spells=M.abilities(o).map(k=>M.skills[k]).filter(a=>a.kind==='attack'&&a.spCost<=M.skillPoints(o))
    const reach=Math.max(r.reach,...spells.map(a=>a.reach))
    const force=Math.max(0,...r.attacks.map(a=>a.damage*a.strikes),...spells.map(a=>a.power??0))
    return {o,mp,r,reach,force,rank:force/(1+Math.max(0,d(o,u)-reach)/mp)}
  })
  const important=rivals.toSorted((a,b)=>b.rank-a.rank).slice(0,6)
  const key=p=>p.y*tiles[0].length+p.x,occupied=new Map(visible.map(o=>[key(o),o]))
  function evaluate(p){
    const projected=place(s,id,p),lord=projected.units.find(o=>o.id===id)
    const close=friends.filter(o=>d(o,p)===1)
    const guards=close.filter(o=>['armor','line'].includes(M.formation(o)))
    const heal=Math.max(0,...close.map(o=>M.stats(o).heal??0))
    let melee=0,range=0,unknown=0
    const cells=[]
    for(let y=Math.max(0,p.y-3);y<=Math.min(tiles.length-1,p.y+3);y++){
      for(let x=Math.max(0,p.x-3);x<=Math.min(tiles[y].length-1,p.x+3);x++){
        const q={x,y,z:0},gap=d(q,p)
        if(!gap||gap>3)continue
        const actor=occupied.get(key(q))
        if(actor&&!actor.side)continue
        const seen=known(q),code=seen?tile(q):null
        const screened=guards.some(g=>M.canScreen(q,lord,g))
        const slot=code==='w'?.5:1
        if(gap===1)melee+=slot
        else range+=slot*(screened?.75:1)*(code==='h'&&tile(p)!=='h'?1.12:1)
        if(!seen)unknown++
        cells.push({q,gap,actor,seen,screened,code})
      }
    }
    // Each visible threat chooses its best plausible firing cell after
    // up to four refills. Distances are lower bounds, not a path oracle.
    const risks=important.map(({o,mp,r,reach,force})=>{
      let worst=0
      for(const {q,gap,actor,seen,screened,code} of cells){
        if(gap>reach||actor&&actor.id!==o.id||seen&&!M.canStand(projected,q,o))continue
        const fills=Math.max(0,Math.ceil(d(q,o)/mp)-1)
        if(fills>4)continue
        const physical=Math.max(0,...r.attacks.filter(a=>a.reach>=gap&&!a.magic).map(a=>a.damage*a.strikes))
        const hit=physical===force&&gap>=2
        const modifier=1-.12*(gap-1)-(screened&&hit?.25:0)-(hit&&tile(p)==='f'?.15:0)+
          (gap>=2&&code==='h'&&tile(p)!=='h'?.12:0)
        worst=Math.max(worst,force*modifier/(1+fills*.55))
      }
      return worst
    }).sort((a,b)=>b-a)
    const immediate=rivals.filter(t=>d(t.o,p)<=t.reach+t.mp).length
    const exposure=((risks[0]??0)+.5*(risks[1]??0))/Math.max(1,lord.hp)
    const evasion=M.evasion(projected,lord)
    const cost=3*immediate+1.8*exposure+.16*melee+.041*range+.009*unknown-
      .024*evasion-.12*guards.length-.02*Math.min(8,heal)-
      .32*(tile(p)==='k')-.14*(tile(p)==='f')+.021*p.cost
    return {p,cost,melee,range,unknown,exposure,immediate,evasion,guards:guards.length,heal}
  }
  const [before,...options]=pos.map(evaluate)
  const after=options.sort((a,b)=>a.cost-b.cost)[0]
  if(after.immediate)return null
  return {before,after,gain:before.cost-after.cost}
}
export function proposal(M,v,model){
  if(v.side!==0)return null
  const t=captain(M,v)
  if(!t)return null
  const risk=probability(model.danger,t.x)
  if(risk<model.danger.cut)return null
  const plan=shelter(M,v,t.id)
  if(!plan||plan.gain<model.minimum)return null
  const {before,after,gain}=plan,{x,y}=after.p
  const metrics=a=>[a.cost,a.melee,a.range,a.unknown,a.exposure,a.immediate,a.evasion,a.guards,a.heal]
  const vector=[risk,gain,...Object.values(t.x),...metrics(before),...metrics(after)]
  if(!vector.every(Number.isFinite))throw Error('Invalid shelter features')
  return {action:{kind:'move',id:t.id,x,y,z:0},x:vector,risk,gain}
}
export function sentinel(M,ctx,model){
  let used=false
  return initial=>{
    const driver=ctx.fallback(initial)
    if(used||initial.round>28)return driver
    let end
    return {next(v=initial){
      if(end)return end
      const original=driver.next(v)
      if(used||original?.kind!=='end')return original
      const t=proposal(M,v,model)
      if(!t)return original
      end=original
      used=true
      ctx.notify?.({...t,round:v.round,stage:'sentinel',opening:true,original})
      return t.action
    }}
  }
}
