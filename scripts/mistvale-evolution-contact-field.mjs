// All coordinates and sides remain relative to the original observer.
// Only the root may use the live FFA movement overlay. Each later node
// needs its own config reference so the overlay uses the projected units.
export function landings(M,s,id,{root=false}={}){
  const u=s.units.find(v=>v.id===id)
  const known=p=>!s.fog||M.explored(s,p)
  if(!u||u.side!==s.side||u.hp<=0||!known(u))return []
  const out=[{x:u.x,y:u.y,z:u.z??0,cost:0,special:false,hold:true,path:[]}]
  if(s.phase!=='playing'||u.acted||u.guard||!u.mp)return out
  const board=root?s:Object.create(s,{config:{
    value:Object.defineProperties({},Object.getOwnPropertyDescriptors(s.config??{}))}})
  const map=M.mapOf(s)
  const same=(p,q)=>p.x===q.x&&p.y===q.y&&(p.z??0)===(q.z??0)
  for(const p of M.moves(board,id,false)){
    if(!known(p)||!p.path.every(known))continue
    const {x,y,z=0,cost,path}=p,tile=(map.layers?.[z]??map).tiles[y][x]
    const special=tile==='v'||tile==='k'||!!M.wildAt?.(s,p)||!!M.defensePreview?.(s,u,p)||
      !!map.loot?.some(t=>same(t,p))||!!map.economy?.plots?.some(t=>same(t,p))
    out.push({x,y,z,cost,special,hold:false,path})
  }
  return out
}

// No capture, pickup, combat, fog discovery or randomness. The caller
// handles special destinations separately before advancing the field.
export function place(s,id,p){
  const index=s.units.findIndex(u=>u.id===id),u=s.units[index]
  if(!u||u.side!==s.side||u.hp<=0)throw Error('Expected an active side unit')
  if(!Number.isInteger(p.cost)||p.cost<0||p.cost>u.mp||
      !p.hold&&(!p.cost||u.acted||u.guard))throw Error('Invalid movement budget')
  const units=s.units.slice()
  if(!p.hold)units[index]={...u,x:p.x,y:p.y,z:p.z??0,mp:u.mp-p.cost}
  const next={}
  for(const k of Object.keys(s))if(k!=='rng'&&k!=='seed')next[k]=s[k]
  next.config=Object.defineProperties({},Object.getOwnPropertyDescriptors(s.config??{}))
  next.units=units
  return next
}

// Forecast one side's refresh without income, healing or private vaults.
// skillTurn expires effects on every side and refills only the active side.
export function begin(M,s,side,round){
  const next={}
  for(const k of Object.keys(s))if(k!=='rng'&&k!=='seed')next[k]=s[k]
  next.config=Object.defineProperties({},Object.getOwnPropertyDescriptors(s.config??{}))
  const units=s.units.map(u=>({...u}))
  Object.assign(next,{units,side,round})
  if(round>s.round)M.tonicTurn?.(next)
  M.skillTurn(next)
  const healer=units.find(u=>u.side===side&&u.hp>0&&u.hero?.id==='maeli')
  for(const u of units){
    if(u.side!==side)continue
    delete u.order
    if(healer&&u.effects&&M.distance(healer,u)<=1){
      u.effects=u.effects.filter(e=>!M.skills[e.skill].enemy)
      if(!u.effects.length)delete u.effects
    }
    u.acted=false
    u.mp=M.stats(u).mp
  }
  return next
}
