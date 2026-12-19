// Portable FFA intervention at the end of our turn, or before a leader
// or front-line move. Positive score is improvement over the proposed
// landing (or staying still). All candidates start at the same position.
export function shelter(M,live,original){
  const end=original?.kind==='end'
  if(!live||live.side!==0||live.phase!=='playing'||!end&&original?.kind!=='move')return []
  const s=M.v4Visible(live),d=M.distance,known=p=>!s.fog||M.explored(s,p)
  const lord=s.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)
  if(!lord||lord.transport||!known(lord))return []
  const z=lord.z??0,front=u=>['line','armor'].includes(M.formation(u))
  const mobile=u=>u&&!u.side&&!u.guard&&!u.acted&&u.mp>0&&u.hp>0&&!u.transport&&(u.z??0)===z
  const actor=end?lord:s.units.find(t=>t.id===original.id)
  if(!end&&(!mobile(actor)||actor!==lord&&(!front(actor)||d(actor,lord)>actor.mp+1)))return []
  const map=M.mapOf(s),layer=map.layers?.[z]??map,{w,h,tiles}=layer
  const inside=p=>(p.z??0)===z&&p.x>=0&&p.y>=0&&p.x<w&&p.y<h
  const tile=p=>inside(p)&&known(p)?tiles[p.y][p.x]:null
  if(!tile(lord)||'wm'.includes(tile(lord)))return []
  const ours=s.units.filter(u=>!u.side&&u.hp>0&&(u.z??0)===z)
  const foes=s.units.filter(u=>u.side&&known(u)&&u.hp>0&&(u.z??0)===z).map(u=>{
    const r=M.stats(u),physical=r.attacks.some(k=>!k.magic&&k.reach>1)
    const spells=M.abilities(u).map(k=>M.skills[k]).filter(k=>k.kind==='attack'&&M.skillPoints(u)>=k.spCost)
    const reach=Math.max(r.reach,...spells.map(k=>k.reach))
    return {u,r,reach,physical,spells}
  })
  const rows=[],blocked=new Set(),key=p=>p.y*w+p.x
  // Treat an unknown ray as open to enemy fire. Its cells cannot be
  // used as a landing, a known shield, or a shortcut through the fog.
  const possible=s.fog?Array.from({length:h},(_,y)=>Array.from({length:w},
    (_,x)=>tile({x,y,z})??'.')):tiles
  for(const p of [...map.loot??[],map.treasure,...map.economy?.plots??[],
      ...map.economy?.sources??[],...s.eco?.caches??[],...(map.portals??[]).flatMap(t=>[t.a,t.b])])
    if(p&&inside(p)&&known(p))blocked.add(key(p))
  const safe=(u,p)=>{
    const t=tile(p)
    if(!t||'wmv'.includes(t)||blocked.has(key(p))||M.defensePreview?.(s,u,p))return false
    if(t==='k'&&(u!==lord||!map.spawns.some(v=>!v.side&&v.type==='leader'&&!d(v,p))))return false
    return !M.wildAt?.(s,p)&&p.path.every(q=>known(q)&&!M.defensePreview?.(s,u,q))
  }
  function moved(board,u,p){
    const unit={...u,x:p.x,y:p.y,z,mp:u.mp-p.cost}
    return {...board,units:board.units.map(t=>t.id===u.id?unit:t)}
  }
  // Static danger is a sum of best direct expected HP losses. The two
  // pressure bands use public base speed, including a possible movement
  // refresh. They do not assume any particular opponent owns supplies.
  function assess(board){
    const chief=board.units.find(t=>t.id===lord.id),code=tile(chief)
    const profile=M.combatProfile(board,chief)
    const adjacent=board.units.filter(t=>!t.side&&t.hp>0&&d(t,chief)===1)
    const line=adjacent.filter(front)
    const f={hp:chief.hp,maxHp:M.stats(chief).hp,evade:M.evasion(board,chief),
      physical:profile.physicalDefense,magic:profile.magicDefense,
      keep:+(code==='k'),forest:+(code==='f'),phoenix:+(chief.gear==='phoenix'),
      allies:adjacent.length,guards:line.length,healing:0,unknown:0,
      nearest:0,visible:foes.length,shooters:0,standard:0,burst:0,
      screens:0,facing:0,damage:0,kill:0,pressure:0}
    for(const t of adjacent)f.healing=Math.max(f.healing,M.stats(t).heal??0)
    for(const p of M.neighbors(chief.x,chief.y,z))if(inside(p)&&!known(p))f.unknown++
    for(const {u,r,physical,reach,spells} of foes){
      const gap=d(u,chief)
      if(!f.nearest||gap<f.nearest)f.nearest=gap
      const normal=r.mp+reach,fast=2*r.mp+reach+3
      const facing=line.some(t=>M.canScreen(u,chief,t))
      if(gap<=normal)f.standard++
      if(gap<=fast)f.burst++
      f.facing+=+facing
      f.pressure+=(gap<=normal?1:gap<=fast?.55:.2)*Math.max(0,25-gap)/4*
        (facing?(physical?.65:.82):1)
      if(gap>reach||!M.sight(s,u,chief,possible))continue
      f.shooters++
      if(facing&&physical&&r.attacks.some(k=>k.reach>=gap&&!k.magic))f.screens++
      let damage=0,kill=0
      // A water-depth lookup can inspect neighbouring hidden terrain.
      // Use printed weapon power conservatively for such origins.
      for(const w of r.attacks){
        if(w.reach<gap)continue
        if(s.fog&&tile(u)==='w'){
          damage=Math.max(damage,Math.min(chief.hp,w.damage*w.strikes))
          continue
        }
        const odds=M.exchangeOdds(u,chief,M.forecast(board,u,chief,w))
        damage=Math.max(damage,odds.dealt)
        kill=Math.max(kill,odds.kill)
      }
      for(const k of spells)if(k.reach>=gap){
        const impact=M.skillImpact(board,u,chief,M.skillInfo(u,k.id,undefined,board).power,k)
        damage=Math.max(damage,impact.expected)
        if(!f.phoenix)kill=Math.max(kill,impact.killChance)
      }
      f.damage+=damage;f.kill=Math.max(f.kill,kill)
    }
    const fatal=+(f.damage>=f.hp&&!f.phoenix)
    const safety=f.hp+f.evade*.38+(f.physical+f.magic)*.18+f.keep*9+f.forest*2+
      f.phoenix*(12+Math.max(0,20-f.hp))+.65*Math.min(4,f.allies)+2.4*Math.min(3,f.guards)+
      .45*Math.min(12,f.healing)+Math.min(4,f.facing)+1.6*f.screens-
      .75*f.unknown-f.pressure-3*f.standard-1.5*f.burst-1.25*f.damage-23*f.kill-18*fatal
    return {...f,fatal,safety}
  }
  const baseMoves=end?null:M.moves(live,actor.id,false)
  const prior=baseMoves?.find(p=>!d(p,original))
  if(!end&&!prior)return []
  // A proposed unexplored landing has no public safety score. Compare
  // to the current position instead of querying its terrain.
  const baseline=assess(prior&&safe(actor,prior)?moved(s,actor,prior):s)
  function add(action,style,board,cost=0,penalty=0,followup=null){
    const f=assess(board),score=f.safety-baseline.safety-penalty-.03*cost
    if(!(score>1e-6)||f.hp<baseline.hp||f.fatal>baseline.fatal)return
    const features={...f,cost,penalty,before:baseline.safety,healed:f.hp-baseline.hp,
      avoided:baseline.damage-f.damage,killDrop:baseline.kill-f.kill,
      retreat:f.nearest-baseline.nearest,guardGain:f.guards-baseline.guards,
      screenGain:f.screens-baseline.screens,evadeGain:f.evade-baseline.evade}
    if(style==='cover'&&features.retreat>0)style='retreat'
    rows.push({action,style,features,score,...(followup?{followup}:{})})
  }
  function moveOptions(board,u,moves,restore=null){
    for(const p of moves){
      if(!end&&!d(p,original)||u.type!=='leader'&&d(p,lord)!==1||!safe(u,p))continue
      const a={kind:'move',id:u.id,x:p.x,y:p.y,z}
      const after=moved(board,u,p)
      if(restore)add(restore,'refresh',after,p.cost,3,a)
      else add(a,u.type==='leader'?'cover':'screen',after,p.cost)
    }
  }
  if(!end)moveOptions(s,actor,baseMoves)
  else{
    for(const u of ours)if(mobile(u)&&(u===lord||front(u)&&d(u,lord)<=u.mp+1))
      moveOptions(s,u,M.moves(live,u.id,false))
    // Inventory and group orders are validated on private shallow copies.
    // These specific commands only replace fields on a unit, bag or pool.
    function copy(){
      return {...s,units:s.units.map(t=>({...t})),bag:{...s.bag},
        commands:s.commands?.map(p=>({...p}))}
    }
    for(const order of ['ward','heal']){
      const board=copy(),action={kind:'order',id:lord.id,order}
      if(!M.command(board,action,[]))continue
      add(action,order,board,0,order==='ward'?1:2)
    }
    for(const item of Object.keys(s.bag??{})){
      const kind=M.items[item]?.kind
      const refresh=['elixir','tailwind','hourglass'].includes(item)
      const healing=['potion','daybreak','aurora','skyhorn'].includes(item)
      const tonic=['oakbalm','veilmist'].includes(item)
      if(!refresh&&!healing&&!tonic&&kind!=='equip')continue
      if(tonic&&!baseline.burst&&!baseline.shooters)continue
      if(healing&&baseline.hp===baseline.maxHp&&item!=='daybreak')continue
      const board=copy(),chief=board.units.find(t=>t.id===lord.id)
      const action={kind,id:lord.id,item}
      if(!M.itemAction(board,chief,action,[]))continue
      if(refresh){
        if(!mobile(chief)||chief.mp<=lord.mp)continue
        // A different config identity detaches the FFA legal overlay from
        // the still-unrefreshed live board, retaining its public map ID.
        const projected=board.ffaId?{...board,config:Object.create(board.config)}:board
        const moves=M.moves(projected,chief.id,false).filter(p=>p.cost>lord.mp)
        const start=rows.length
        moveOptions(board,chief,moves,action)
        const best=rows.splice(start).sort((a,b)=>b.score-a.score)[0]
        if(best)rows.push(best)
      }else add(action,healing?'heal':tonic?'tonic':'gear',board,0,
        healing?item==='potion'?1:4:tonic?1.5:lord.gear?2:.5)
    }
  }
  // Keep representatives of distinct tactics before filling remaining
  // slots with comparable destinations, in descending safety order.
  rows.sort((a,b)=>b.score-a.score)
  const chosen=new Set(),styles=new Set()
  for(const r of rows)if(!styles.has(r.style)){chosen.add(r);styles.add(r.style)}
  for(const r of rows){if(chosen.size>=8)break;chosen.add(r)}
  return rows.filter(r=>chosen.has(r))
}
