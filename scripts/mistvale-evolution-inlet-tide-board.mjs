// No absolute seat number, seed, private inventory, global unit ID or
// future event is needed to reason about a coalition of visible groups.
const finite=value=>Math.min(255,Math.max(-255,Math.round(value)))
export function inspect(M,v){
  const map=M.mapOf(v),{w,h,tiles}=map.layers?.[0]??map
  const known=p=>!p.z&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h&&(!v.fog||M.explored(v,p))
  const key=p=>p.y*w+p.x
  const homes=map.spawns.filter(p=>!p.z&&p.type==='leader').sort((a,b)=>a.side-b.side)
  if(homes.length!==v.gold.length||homes.some((p,j)=>p.side!==j))throw Error('Incomplete public starting points')
  const groups=homes.map(p=>({home:key(p),units:[]}))
  let ground=''
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)
    ground+=known({x,y,z:0})?tiles[y][x]:'?'
  const units=v.units.filter(u=>u.hp>0&&!u.guard&&!u.transport&&known(u))
  const s=Object.create(v,{units:{value:units}})
  for(const u of units){
    const r=M.stats(u),role=M.formation(u),mods=M.skillEffects(s,u)
    const tonic=u.tonic&&M.tonicCombat?.(s,u),gear=u.gear&&M.gearCombat?.(u)
    let plus=u.order==='charge'?8:u.order==='ward'?15:0,minus=0
    for(const d of [...mods.list.map(q=>q.power),...Object.values(tonic||{})]){
      if(d>0)plus+=d
      if(d<0)minus+=d
    }
    const bonus=k=>(mods[k]??0)+(tonic?.[k]??0)+(gear?.[k]??0)
    let attack=0,magic=0
    for(const a of r.attacks){
      const damage=a.damage+(M.favoredTime(s,u)?Math.round(a.damage*.25):0)+(u.order==='charge'?2:0)
      const n=damage*a.strikes*(1+bonus('damage')/100+bonus(a.magic?'magicDamage':'physicalDamage')/100)
      if(a.magic)magic=Math.max(magic,n)
      attack=Math.max(attack,n)
    }
    const wall=+(role==='armor'||role==='line'),quick=+(role==='rider'||role==='wing'||!!r.mobility?.fly)
    const armor=(r.physicalDefense??0)+(r.magicDefense??0)+bonus('physicalDefense')+bonus('magicDefense')+2*bonus('guard')
    const stats=[key(u),+(u.type==='leader'),u.hp,r.hp,r.mp,r.reach,wall,quick,r.heal??0,
      finite(attack),finite(magic),finite(armor),finite(plus),finite(minus),+!!u.gear,+!!u.hero]
    if(!stats.every(Number.isFinite))throw Error('Non-finite unit observation')
    groups[u.side].units.push(stats)
  }
  if(!groups[0].units.some(u=>u[1]))return null
  const rule=v.config.stages?M.stageConfig(v.config,v.chapter):v.config
  return {w,h,ground,round:v.round,leaders:+(rule.victory==='leaders'),groups,
    wind:v.bag?.tailwind??0,points:v.commands?.[0]?.points??0,rich:rule.richness??0}
}
