// Compact projection for prediction. A caller supplies one observer turn at
// a time. No command, hidden inventories, identity of the map or RNG.
export function sighting(M,live){
  const s=M.v4Visible(live),map=M.mapOf(s),{w,h,tiles}=map.layers?.[0]??map
  const known=p=>!s.fog||M.explored(s,p)
  const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>
    known({x,y,z:0})?tiles[y][x]:'?').join(''))
  const homes=map.spawns.filter(p=>p.type==='leader'&&!(p.z??0)).map(({side,x,y})=>({side,x,y}))
  const units=[]
  for(const u of s.units){
    if(u.hp<=0||u.guard||(u.z??0)!==0||!known(u))continue
    const {id,type,x,y,side,hp}=u,r=M.stats(u)
    const d=r.mobility
    const reach=Math.max(r.reach,...M.abilities(u).map(k=>M.skills[k]).filter(k=>
      k.kind==='attack'&&k.spCost<=M.skillPoints(u)).map(k=>k.reach))
    units.push({id,type,x,y,side,hp,maxHp:r.hp,reach,mp:r.mp,remaining:side?null:u.mp,
      fly:+!!d?.fly,woods:d?.woods??2,hills:d?.hills??2,role:M.formation(u)})
  }
  return {w,h,tiles:rows,units,homes,round:s.round,players:s.gold.length,city:+!!map.rules.city,
    fog:+!!s.fog,leaders:+(map.rules.victory==='leaders'),limited:+!!M.townLimits(s).actions,
    gold:s.gold[0],wind:s.bag?.tailwind??0,dew:s.bag?.elixir??0}
}
