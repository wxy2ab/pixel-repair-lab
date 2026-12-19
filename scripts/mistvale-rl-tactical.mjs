// One physical seat, one turn. Call inside the existing public-view wrapper.
// The prefix owns its own counters and never consumes a decision of base.
// Base is constructed on the first *resolved* position after the prefix.
export function option(M,v,base,name){
  if(name==='base')return base(v)
  if(!['intercept','guard','battery'].includes(name))throw Error('Unknown tactical option')
  const {round,chapter,seat}=v
  const active=s=>s.phase==='playing'&&s.side===0&&s.round===round&&s.chapter===chapter&&s.seat===seat
  const lord=s=>s.units.find(u=>!u.side&&u.hp>0&&u.type==='leader')
  if(!active(v)||!lord(v))return {next:()=>null}
  if(!M.v138Execute||!M.v4Visible||!v.eco||!v.config||!['war','city'].includes(v.config.mode))return base(v)
  // v4Visible omits the private combat and economy streams and supplies a
  // constant seed even to the native hero catalog. The economy also spreads
  // config to derive the town race, so detach its random fields as well.
  function project(live){
    const s=M.v4Visible(live),fields=Object.getOwnPropertyDescriptors(s.config)
    delete fields.rng
    fields.seed={value:0,enumerable:true,writable:true,configurable:true}
    const config=Object.create(Object.getPrototypeOf(s.config),fields)
    return Object.create(Object.getPrototypeOf(s),{...Object.getOwnPropertyDescriptors(s),
      config:{value:config,enumerable:true,writable:true,configurable:true}})
  }
  const initial=project(v),chief=lord(initial)
  const known=(s,p)=>!!p&&(!s.fog||M.explored(s,p))
  const urgent=initial.units.some(u=>{
    if(!u.side||!u.hp||u.guard||u.transport||!known(initial,u))return false
    const r=M.stats(u)
    return M.distance(u,chief)<=r.reach+r.mp+2
  })
  if(name==='intercept'){
    if(!urgent)return base(v)
  }else if(name==='battery'){
    if(urgent||M.mapOf(initial).limit-round<2||!M.recruitCells(initial).some(p=>known(initial,p)))
      return base(v)
  }else if(!urgent&&M.mapOf(initial).limit-round<2)return base(v)

  const same=(p,a)=>p.x===a.x&&p.y===a.y&&(p.z??0)===(a.z??0)
  function legal(s,live,a){
    if(!a)return false
    const u=s.units.find(t=>t.id===a.id&&!t.side&&t.hp>0)
    switch(a.kind){
      case 'move':
        // Only the real view carries the arena's occupancy overlay. Match
        // the proposed landing to its real path before emitting the order.
        return !!u&&!u.acted&&!u.guard&&u.mp>0&&M.moves(live,u.id,false).some(p=>
          same(p,a)&&known(s,p)&&(!s.fog||p.path?.every(q=>known(s,q))))
      case 'attack':
        return !!u&&!u.acted&&!u.guard&&s.units.some(t=>t.id===a.target&&t.side&&t.hp>0&&known(s,t))
          &&!!M.preview(s,u.id,a.target,a.attack)
      case 'order':{
        const pool=s.commands?.[0]
        return !!u&&!!pool&&!pool.used&&pool.points>=M.commandTypes[a.order]?.cost&&
          M.recipients(s,u.id,a.order).length>0
      }
      case 'economy':{
        if(a.op==='train'&&!u)return false
        if(a.op==='build'||a.op==='upgrade'){
          const index=a.op==='build'?M.economy.plotIndex(s,a.type):a.index
          if(!known(s,M.mapOf(s).economy.plots[index]))return false
        }
        return !!M.economy.quote(s,a)
      }
      case 'recruit':
        return M.recruitCells(s).some(p=>same(p,a)&&known(s,p))&&M.recruitTypes(s).includes(a.type)&&
          M.stats(M.twilightUnit(s,{side:0,type:a.type})).cost<=s.gold[0]
      case 'hireHero':
        return M.heroOffers(s).some(t=>t.id===a.hero&&!t.reason&&known(s,t.cell))
      case 'use':case 'equip':
        return !!u&&M.items[a.item]?.kind===a.kind&&M.usable(s,u,a.item)
      case 'promote':
        return !!u&&[1,2].includes(a.branch)&&M.promotable(u)
      case 'bond':
        return !!u&&!!u.hero&&!u.acted&&u.hero.bondRound!==round&&
          M.heroBonds(s,u).some(t=>!t.reason&&a.type===t.type&&a.branch===t.branch)
      default:return false
    }
  }
  const prefix=M.v138Execute(initial,{next:()=>null},name)
  let rest,count=0
  return {get interventions(){return count},next(live=v){
    if(!active(live)||!lord(live))return null
    if(rest)return rest.next(live)
    const s=project(live),a=prefix?.next(s)
    if(legal(s,live,a)){
      count++
      return a
    }
    rest=base(live)
    return rest.next(live)
  }}
}
