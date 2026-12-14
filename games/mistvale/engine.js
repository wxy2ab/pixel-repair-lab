// Deterministic campaign simulation. Rendering consumes events, never advances rules.
;(() => {
  'use strict'
  const MV = globalThis.MV ??= {}
  const stats = unit => MV.stats(unit)
  const { promotable } = MV
  // Surface coordinates retain their original keys in pre-layer campaign saves.
  const key = p => (p.z ? p.z + ':' : '') + p.x + ',' + p.y
  const same = (a, b) => a.x === b.x && a.y === b.y && (a.z ?? 0) === (b.z ?? 0)
  const pos = ({ x, y, z = 0 }) => ({ x, y, z })
  const campaignMap = s => {
    const base=(MV.bookOf?.(s)?.chapters??(s.campaign==='tide'?MV.tideChapters:s.atlas===2?MV.previousChapters:MV.chapters))[s.chapter]
    return s.difficulty===undefined?base:(s.atlas===2?MV.previousClassic:MV.classicMap)(base,s.chapter,s.difficulty)
  }
  const mapOf = s => {
    const map=MV.scenarioMap?MV.scenarioMap(s):campaignMap(s)
    if(s.shifts?.fired?.length)return MV.shiftedMap(map,s.shifts)
    return map?.fieldwork&&s.units&&s.fieldwork===undefined?MV.priorFront(map):map
  }
  const atLayer = (s, z = 0) => mapOf(s).layers?.[z] ?? (z === 0 ? mapOf(s) : undefined)
  const at = (s, id) => s.units.find(u => u.id === id)
  const tile = (s, p) => atLayer(s, p.z)?.tiles[p.y]?.[p.x]
  const owns = (s, u) => s.phase === 'playing' && u?.side === s.side
  const active = (s, u) => owns(s, u) && !u.acted
  const time = s => (s.round - 1) % 4
  const base = (s, side) => mapOf(s).spawns.find(u => u.side === side && u.type === 'leader')
  // Keeps are occupied only while the invader is present. Their original
  // owner and upgrade path never change, unlike a captured village.
  const keepSide = (s,p,home) => s.units.find(u=>u.hp>0&&same(u,p))?.side ?? home
  const mission = s => mapOf(s).mission ?? ['villages', 'hold', 'commander'][s.chapter]
  const villageCount = (s, side) => Object.values(s.villages).filter(v => v === side).length
  function villageIncome(s,p){
    return s.villages[key(p)]===0&&MV.heroNear?.(s,'yuno',p,0)?6:3
  }
  function income(s, side = s.side) {
    const steward=!side&&MV.expeditionHero?.(s,'yuno')
    const bonus=steward?villageIncome(s,steward)-3:0
    return 3 + villageCount(s, side) * 3 + (s.eco ? MV.ecoIncome(s,side) : 0) + bonus
  }
  function progress(s) {
    const map = mapOf(s)
    switch (mission(s)) {
      case 'expedition': return MV.expeditionProgress(s)
      case 'beacons':
        return { current: map.beacons.filter(p => s.villages[key(p)] === 0).length, required: map.beacons.length }
      case 'villages': {
        const current = s.chapter === 0
          ? Object.keys(s.villages).filter(k => !k.includes(':') && s.villages[k] === 0).length
          : villageCount(s, 0)
        return { current, required: map.required ?? 2 }
      }
      case 'hold': return { current: s.phase === 'won' ? s.round : s.round - 1, required: map.limit }
      case 'commander': return { current: s.units.some(u => u.side && u.type === 'leader') ? 0 : 1, required: 1 }
      default: return MV.operationProgress(s)
    }
  }
  function controlsObjective(s) {
    if (!['villages', 'beacons'].includes(mission(s))) return false
    const map=mapOf(s)
    if(map.front==='trade'&&s.trade[0]<map.tradeGoal[0]||map.beaconTurns&&s.navigation<map.beaconTurns)return false
    const { current, required } = progress(s)
    return current >= required
  }

  function neighbors(x, y, z = 0) {
    const row = y + (x & 1)
    return [
      { x, y: y - 1, z }, { x: x + 1, y: row - 1, z }, { x: x + 1, y: row, z },
      { x, y: y + 1, z }, { x: x - 1, y: row, z }, { x: x - 1, y: row - 1, z },
    ]
  }
  function distance(a, b) {
    if ((a.z ?? 0) !== (b.z ?? 0)) return Infinity
    const q = a.x - b.x
    const r = a.y - (a.x >> 1) - b.y + (b.x >> 1)
    return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))
  }

  const terrain = {
    '.': { cost: 1, defense: 30 }, r: { cost: 1, defense: 25 },
    f: { cost: 2, defense: 50 }, h: { cost: 2, defense: 45 },
    w: { cost: 3, defense: 10 }, b: { cost: 1, defense: 25 },
    k: { cost: 1, defense: 55 }, c: { cost: 1, defense: 45 },
    v: { cost: 1, defense: 50 }, m: { cost: Infinity, defense: 0 },
  }
  const affinity = { forest: 'f', mountain: 'h', water: 'w' }
  // Water exposed to a bank is a ford. Surrounded channel cells are deep.
  // The lower realm uses the same tile glyph for lava, not a ford.
  const depths=new WeakMap()
  function waterKind(s,x,y,z=0){
    const layer=atLayer(s,z)
    if(layer?.tiles[y]?.[x]!=='w')return null
    if(z===1)return 'lava'
    let table=depths.get(layer)
    if(!table){table=[];depths.set(layer,table)}
    const index=y*layer.w+x
    return table[index]??=(neighbors(x,y,z).filter(p=>layer.tiles[p.y]?.[p.x]==='w').length>=4?'deep':'shallow')
  }
  function terrainInfo(s, x, y, unit, z = unit?.z ?? 0, rank) {
    const code = atLayer(s, z)?.tiles[y]?.[x]
    const info = terrain[code] ?? terrain.m
    if(unit?.transport){
      const mounted=MV.travelTerrain(s,{x,y,z},unit,rank,code)
      if(mounted)return mounted
    }
    if (!unit || info.cost === Infinity) return info
    if (!rank && unit.type) rank = stats(unit)
    const travel=rank?.mobility
    if(!travel)return info
    let cost=info.cost, transit=false
    if(code==='f')cost=travel.woods
    if(code==='h')cost=travel.hills
    if(s.domains&&cost>1&&(code==='f'||code==='h')&&MV.domainBuff(s,{...unit,x,y,z}).trail)cost=1
    if((code==='f'||code==='h')&&cost>1&&unit.side===0&&unit.hero?.id!=='sira'&&
        MV.heroNear?.(s,'sira',{x,y,z},2))cost=1
    if(code==='w'){
      const water=waterKind(s,x,y,z)
      if(travel.fly){
        cost=1
        transit=water==='lava'||travel.water==='soar'
      }else if(travel.water==='aquatic'&&water!=='lava')cost=1
      else if(water==='shallow'&&((s.campaign==='tide'&&s.round%2===1)||unit.side===0&&MV.heroNear?.(s,'nemi',{x,y,z},2))){
        cost=1
        transit=true
      }
      else if(travel.water==='wade'&&water==='shallow'){
        cost=travel.ford
        transit=true
      }else return {cost:Infinity,defense:0}
    }
    const native = (unit.type === 'archer' && code === 'f') || affinity[rank?.terrain] === code
    const bonus=(native?10:0)+(unit.order==='ward'?15:0)+(rank.evade??0)
    const defense=Math.min(90,Math.max(info.defense,travel.fly?30:0)+bonus)
    return transit?{cost,defense,transit:true}:{cost,defense}
  }
  function canStand(s,p,u) {
    const info=terrainInfo(s,p.x,p.y,u,p.z??0)
    return Number.isFinite(info.cost)&&!info.transit
  }

  function portalAt(s, p) {
    if (!p) return null
    for (const { a, b, kind } of mapOf(s).portals ?? []) {
      const to = same(p, a) ? b : same(p, b) ? a : null
      if (!to) continue
      const unit = p.id == null ? null : at(s, p.id)
      const ready = p.id == null || (active(s, unit) && same(p, unit) && !unit.guard && unit.mp > 0)
      const can = ready && canStand(s,to,unit) && !s.units.some(u => same(u, to))
      const guided=kind!=='cave'&&unit?.side===0&&MV.heroNear?.(s,'haro',unit)
      return { kind, to: pos(to), can, ...(guided?{guided:true}:{}) }
    }
    return null
  }

  // Dijkstra with small integer buckets. A reverse search seeds several goals at
  // once and ignores occupants, so AI can plan beyond its current legal move.
  function routes(s, unit, goals, avoidTraffic=false, allowed) {
    const rank = stats(unit)
    const blocked = goals && !avoidTraffic ? new Set() : new Set(s.units.filter(u=>u!==unit).map(key))
    const limit = goals ? Infinity : unit.mp
    const found = new Map()
    // On transit-only tiles a longer route may reach land sooner. Keep
    // alternatives by distance to the next landing, merging on dry ground.
    const crossings = new Map()
    const dens = goals && s.wild ? new Set(MV.wildUnits(s).map(key)) : null
    const buckets = []
    function push(point, cost, prev, crossing=0) {
      const id=key(point)
      const step = { ...pos(point), cost, prev, crossing }
      if(crossing){
        const earlier=crossings.get(id)??[]
        if(earlier.some(route=>route.cost<=cost&&route.crossing<=crossing))return
        earlier[crossing]=step
        crossings.set(id,earlier)
      }
      if(cost<(found.get(id)?.cost??Infinity))found.set(id,step)
      ;(buckets[cost] ??= []).push(step)
    }
    for (const start of goals ?? [unit]) push(start, 0, null)
    for (let i = 0; i < buckets.length; i++) {
      for (const step of buckets[i] ?? []) {
        const current=step.crossing?crossings.get(key(step))[step.crossing]:found.get(key(step))
        if (current !== step || step.cost === limit) continue
        // Hostile villages and fortified sites are destinations, never shortcuts.
        if (!goals && step.cost > 0 && ((tile(s, step) === 'v' && s.villages[key(step)] !== unit.side) ||
            MV.defensePreview?.(s, unit, step))) continue
        const back = goals && terrainInfo(s, step.x, step.y, unit, step.z, rank)
        // A target hovering beyond the bank is still a valid destination
        // for an approach, even when the attacker cannot occupy its tile.
        const backCost=goals&&(back.cost===Infinity&&!step.prev?1:back.cost)
        for (const next of neighbors(step.x, step.y, step.z)) {
          const id = key(next)
          if (blocked.has(id) || allowed && !allowed(next)) continue
          if (unit.guard && distance(unit.guard, next) > 3) continue
          const info = terrainInfo(s, next.x, next.y, unit, step.z, rank)
          if (info.cost === Infinity) continue
          // In a reverse field never plan a rest partway across water. The
          // full crossing must fit in one turn, including its landing cost.
          const crossing=goals&&(info.transit||dens?.has(id))?step.crossing+backCost:0
          if(crossing && crossing+info.cost>rank.mp)continue
          const cost = i + (goals ? backCost : info.cost)
          if (cost <= limit && (crossing||cost < (found.get(id)?.cost ?? Infinity))) push(next,cost,step,crossing)
        }
        // A normal move cannot change layers. The AI's long-range distance
        // field can, but it must still use a separate, legal travel command.
        if (goals) for (const { a, b, kind } of mapOf(s).portals ?? []) {
          const dest = same(step, a) ? b : same(step, b) ? a : null
          if (!dest) continue
          if (blocked.has(key(dest))) continue
          if (s.units.some(u => u.side !== unit.side && same(u, step))) continue
          const cost = i + (kind === 'cave' ? 1 : rank.mp)
          if (cost < (found.get(key(dest))?.cost ?? Infinity)) push(dest, cost, step)
        }
      }
    }
    return found
  }
  function moves(s, id, avoidLoss = false) {
    const unit = at(s, id)
    if (!active(s, unit) || !unit.mp) return []
    const result = []
    const dens=MV.wildUnits?.(s)??[]
    for (const dest of routes(s, unit).values()) {
      if (!dest.cost || !canStand(s,dest,unit) || dens.some(p=>same(p,dest))) continue
      if (avoidLoss && MV.defensePreview?.(s, unit, dest)?.failed) continue
      const path = []
      for (let step = dest; step.prev; step = step.prev) path.push(pos(step))
      result.push({ ...pos(dest), cost: dest.cost, path: path.reverse() })
    }
    return result
  }
  // Trace both sides of an exact hex edge. One clear path is enough when the
  // shot runs along the boundary between a cliff and open ground.
  function sight(s,a,b,rows) {
    const d=distance(a,b)
    if(!Number.isFinite(d)||!d)return false
    if(d===1)return true
    rows??=atLayer(s,a.z).tiles
    function clear(epsilon){
      const ar=a.y-(a.x>>1), br=b.y-(b.x>>1)
      for(let i=1;i<d;i++){
        const q=a.x+(b.x-a.x)*i/d+epsilon
        const r=ar+(br-ar)*i/d+epsilon
        const t=-q-r
        let x=Math.round(q),y=Math.round(r)
        const z=Math.round(t)
        const dx=Math.abs(x-q),dy=Math.abs(y-r),dz=Math.abs(z-t)
        if(dx>dy&&dx>dz)x=-y-z
        else if(dy>dz)y=-x-z
        const cell=rows[y+(x>>1)]?.[x]
        if(!cell||cell==='m')return false
      }
      return true
    }
    return clear(.00001)||clear(-.00001)
  }
  const inReach=(s,u,v,reach=stats(u).reach)=>distance(u,v)<=reach&&
    (!s.fog||u.side!==0||!v.side||MV.explored(s,v))&&sight(s,u,v)
  function targets(s, id) {
    const unit = at(s, id)
    if (!active(s, unit)) return []
    const reach=stats(unit).reach
    return s.units.filter(v => v.side !== unit.side && inReach(s,unit,v,reach)).map(v => v.id)
  }

  // Follow a legal segment only. Recompute after travel, captures and combat,
  // since they can change the reachable exit or consume the rest of the turn.
  function pursue(s,u,goal) {
    if(!active(s,u)||!u.mp||!goal||same(u,goal))return null
    const link=portalAt(s,u)
    const destinations=moves(s,u.id,true)
    const step=p=>({kind:'move',id:u.id,...pos(p)})
    if(destinations.some(p=>same(p,goal)))return step(goal)
    for(const avoid of [true,false]){
      const field=routes(s,u,[goal],avoid)
      const cost=p=>field.get(key(p))?.cost??Infinity
      if(link?.can&&cost(link.to)<cost(u)&&!MV.defensePreview?.(s,u,link.to)?.failed)return {kind:'travel',id:u.id}
      let best=cost(u), pick
      for(const p of destinations){
        if(cost(p)<best){best=cost(p);pick=p}
      }
      if(pick)return step(pick)
    }
    return null
  }

  function favoredTime(s,unit) {
    const phase=time(s)
    if(phase!==1&&phase!==3)return false
    const night=(s.campaign==='dusk'||MV.duskExpedition?.(s))?!unit.side:!!unit.side
    return phase===(night?3:1)
  }
  // The phase rewards fighting from cover. Airborne mounts cannot use the
  // woods or ridge below them. Projected positions use the same calculation.
  // Preserve the historical combat rolls on the two retired campaign atlases.
  const legacyCombat=s=>s.atlas===2||s.vintage
  const watchBonus=(s,u,land=tile(s,u))=>!legacyCombat(s)&&!u.transport?.airborne&&
    (land==='f'||land==='h')&&favoredTime(s,u)?2:0
  const phasePower=(s,unit,attack)=>favoredTime(s,unit)?Math.round(attack.damage*.25):0
  function attackDamage(s, unit, attack,phase=phasePower(s,unit,attack)) {
    return attack.damage + phase + (MV.relicBonus?.(s, unit) ?? 0) + (unit.order==='charge'?2:0) + (MV.cityBonus?.(s,unit.side)?.damage??0)
  }
  const effects=(s,u)=>MV.skillEffects?.(s,u)??{guard:0,damage:0,accuracy:0,evade:0,list:[]}
  const limit=(n,low,high)=>Math.max(low,Math.min(n,high))
  const critLimit=45
  // Rank armor includes growth and permanent equipment. Add transient fields
  // exactly once for a real or a projected position, including retaliation.
  function combatProfile(s,u,mods){
    const rank=u.gear||u.hero?stats(u):MV.baseRank(u)
    const active=mods??(s?effects(s,u):{})
    const tonic=s&&u.tonic&&MV.tonicCombat?.(s,u)
    const town=s&&MV.townCombat?.(s,u)
    const gear=u.gear&&MV.gearCombat?.(u)
    const guard=(active.guard??0)+(s?MV.cityBonus?.(s,u.side)?.guard??0:0)
    const bonus=k=>(active[k]??0)+(tonic?.[k]??0)+(town?.[k]??0)
    const critical=bonus('crit')
    return {
      crit:limit(rank.crit+critical,0,critLimit),magicCrit:limit(rank.magicCrit+critical,0,critLimit),
      physicalDefense:limit(rank.physicalDefense+guard+bonus('physicalDefense'),-30,55),
      magicDefense:limit(rank.magicDefense+guard+bonus('magicDefense'),-30,55),
      physicalDamage:bonus('physicalDamage')+(gear?.physicalDamage??0),
      magicDamage:bonus('magicDamage')+(gear?.magicDamage??0),
      allDamage:(active.damage??0)+bonus('allDamage')+(gear?.allDamage??0),
      critSpecialist:rank.critSpecialist,guard
    }
  }
  function channel(off,def,damageType){
    const pure=damageType==='true',magic=damageType==='magic'
    const resistance=pure?0:magic?def.magicDefense:def.physicalDefense
    const damageBonus=limit(off.allDamage+(pure?0:magic?off.magicDamage:off.physicalDamage),-50,60)
    return {damageType,resistance,damageBonus}
  }
  // Compress base terrain cover while keeping each point of equipment,
  // orders and natural affinity effective. The final hit roll has a floor.
  const baseEvasion=base=>Math.round(4+base*.36)
  const groundEvasion=code=>baseEvasion(terrain[code].defense)
  const hitChance=(evade,aim=0)=>limit(100-evade+aim,60,98)
  // Weapon tactics already emit domain and transport modifiers for the
  // combat breakdown. Casts have no weapon context, so read them directly.
  const baseAim=(u,mods)=>mods.accuracy+(stats(u).accuracy??0)
  function attackAim(s,u,mods=effects(s,u)){
    return baseAim(u,mods)+(s.domains?MV.domainBuff(s,u).accuracy:0)+
      (u.transport?MV.travelBuff(s,u)?.accuracy??0:0)
  }
  const skillAimBonus=skill=>skill?.school==='magic'||skill?.damageType==='magic'?8:0
  function skillHitChance(s,caster,target,skill,off,def){
    return hitChance(evasion(s,target,def),attackAim(s,caster,off)+skillAimBonus(skill))
  }
  function evasion(s,u,mods=effects(s,u),watch=watchBonus(s,u)){
    const code=tile(s,u)
    // terrainInfo replaces the water base with open ground for hoverers.
    // Use that same base here, or its 20-point difference counts as an aura.
    const base=(u.transport&&MV.travelBase(s,u))??
      (code==='w'&&!legacyCombat(s)&&MV.baseRank(u).mobility.fly?terrain['.']:terrain[code]).defense
    const info=terrainInfo(s,u.x,u.y,u)
    return Math.max(0,baseEvasion(base)+info.defense-base+mods.evade+watch)
  }
  // A blocking guard must be one hex closer to the shooter. Guards to the
  // side or behind the target leave a clear shot. Count either shortest ray.
  const front=u=>['armor','line'].includes(MV.formation(u))
  function canScreen(unit,target,guard) {
    const d=distance(unit,target)
    return d>=2 && Number.isFinite(d) && guard.side===target.side && guard.hp>0 &&
      distance(guard,target)===1 && distance(unit,guard)===d-1 && front(guard)
  }
  // Opposite neighbors must share the same axis, even across an odd column.
  function pincerPartner(a,b,candidates) {
    return distance(a,b)===1&&candidates.find(v=>v.hp>0&&v.side===a.side&&v.id!==a.id&&
      v.x+a.x===2*b.x && v.y-(v.x>>1)+a.y-(a.x>>1)===2*(b.y-(b.x>>1)) &&
      distance(v,b)===1 && stats(v).attacks.some(w=>w.range==='melee'))
  }
  // Skip ids (not references) so
  // the AI and the player's position preview never see a unit's old square.
  function neighborsOfFight(s,a,b) {
    const allies=[],enemies=[],supports=[],protectors=[]
    for(const v of s.units){
      if(v.id===a.id||v.id===b.id||v.hp<=0)continue
      if(distance(a,v)===1)(v.side===a.side?allies:enemies).push(v)
      if(distance(b,v)===1){
        if(v.side===b.side)protectors.push(v)
        else if(v.side===a.side)supports.push(v)
      }
    }
    const flank=!!pincerPartner(a,b,supports)
    return {allies,enemies,supports,protectors,flank}
  }
  // Rates are percentages of *hits*, not of attempts. One outcome per hit.
  // Freeze the modifiers at the start of the exchange, like damage and aim.
  function impactProfile(damage,{from,to,distance,flank,screen,counter,watch},aim,def,profile,damageType,hp=Infinity){
    let crit=0,precision=0
    const impactReasons=[]
    function add(zh,en,c,p){
      const dc=Math.max(-crit,Math.min(critLimit-crit,c))
      const dp=Math.max(-precision,Math.min(12-precision,p))
      if(!dc&&!dp)return
      impactReasons.push({label:{zh,en},crit:dc,precision:dp})
      crit+=dc
      precision+=dp
    }
    const magic=damageType==='magic'
    const specialist=!magic&&profile.critSpecialist
    if(magic)add('魔法基础','Magic base',profile.magicCrit,1)
    else if(specialist)add('暴击专精','Crit specialist',profile.crit,1)
    else add('物理基础','Physical base',profile.crit,1)
    if(counter>0)add('兵种克制','Favorable matchup',4,1)
    if(flank)add('两面夹击','Pincer',6,6)
    if(distance>=2&&from==='h'&&to!=='h')add('居高临下','High ground',3,2)
    if(watch&&'.rb'.includes(to))add('择时伏击','Timed ambush',watch,0)
    if(aim>=5)add('精准加成','Improved aim',3,2)
    const weakened=def.guard+(magic?def.magicDefense??0:def.physicalDefense??0)
    if(weakened<0||def.evade<0)add('破甲或显形','Exposed target',4,3)
    if(specialist&&(flank||weakened<0||def.evade<0))add('追击破绽','Exploit opening',5,0)
    if(counter<0)add('兵种受克','Poor matchup',-3,-1)
    if(aim<=-5)add('命中受损','Impaired aim',-3,-1)
    if(!flank&&to==='f')add('森林掩蔽','Woodland cover',-6,-1)
    if(to==='k'||to==='c')add('工事掩体','Fortifications',-6,-2)
    if(screen)add('前排掩护','Screen',-4,-2)
    if(weakened>=10)add('守护','Protected',-5,-3)
    return {crit,precision,impactReasons,critDamage:Math.min(hp,Math.round(damage*1.5)),
      precisionDamage:Math.min(hp,damage*2)}
  }
  // Nearby campaign seeds produce almost identical opening accuracy rolls.
  // Mix all the bits for the impact die, without advancing the hit stream.
  function impactAt(s,a,word){
    if(!a.crit&&!a.precision)return
    let n=word^Math.imul(s.chapter+1,0x9e3779b1)
    n=Math.imul(n^(n>>>16),0x85ebca6b)
    n=Math.imul(n^(n>>>13),0xc2b2ae35)
    const percent=((n^(n>>>16))>>>0)/4294967296*100
    return percent<a.precision?'precision':percent<a.precision+a.crit?'crit':undefined
  }
  const maxHit=a=>a.precision?a.precisionDamage:a.crit?a.critDamage:a.damage
  function expectedHit(a){
    return a.damage+(a.crit?(a.critDamage-a.damage)*a.crit/100:0)+
      (a.precision?(a.precisionDamage-a.damage)*a.precision/100:0)
  }
  function skillImpact(s,caster,target,base,skill){
    const damageType=skill?.damageType??(skill?.school==='skill'?'physical':'magic')
    const off=effects(s,caster),def=effects(s,target)
    const attacker=combatProfile(s,caster,off)
    const result=channel(attacker,combatProfile(s,target,def),damageType)
    // Avoidance precedes mitigation. True damage bypasses only the latter.
    const aim=attackAim(s,caster,off)
    result.accuracy=aim+skillAimBonus(skill)
    result.evade=evasion(s,target,def)
    result.chance=hitChance(result.evade,result.accuracy)
    const multiplier=limit(100+result.damageBonus-result.resistance,35,200)
    const damage=Math.min(target.hp,base>0?Math.max(1,Math.round(base*multiplier/100)):0)
    result.damage=damage
    if(damage&&damage<target.hp&&damageType!=='true')Object.assign(result,impactProfile(damage,{
      from:caster.transport?.airborne?'.':tile(s,caster),to:target.transport?.airborne?'.':tile(s,target),
      distance:distance(caster,target)
    },aim,def,attacker,damageType,target.hp))
    const fatal=damage>=target.hp?1:((result.critDamage>=target.hp?result.crit:0)+
      (result.precisionDamage>=target.hp?result.precision:0))/100
    result.expected=expectedHit(result)*result.chance/100
    result.killChance=fatal*result.chance/100
    return result
  }
  function weapon(s,unit,target,attack,off,def,d,adj,attacker,defender,initiating) {
    const retaliation=!!initiating
    const phase=phasePower(s,unit,attack)
    const base=attackDamage(s,unit,attack,phase)
    const counter=MV.matchup(attack,target)
    const from=unit.transport?.airborne?'.':tile(s,unit),to=target.transport?.airborne?'.':tile(s,target)
    const ground=unit.transport&&MV.travelMode(s,unit)?0:MV.groundPower(unit,from)
    const falloff=(d-1)*12
    const fort=to==='k'?20:0
    const guard=defender.guard+fort
    const hit=channel(attacker,defender,attack.magic?'magic':'physical')
    const melee=attack.range==='melee'
    const flank=melee&&!retaliation&&adj.flank
    const screen=d>=2&&!attack.magic&&adj.protectors.some(v=>canScreen(unit,target,v))
    const tactics=[]
    let modifier=100+counter+ground+hit.damageBonus-hit.resistance-fort-falloff
    let aim=0
    function add(label,percent,stat){
      if(stat==='accuracy'){
        aim+=percent
        tactics.push({label,percent,stat})
      }else{
        tactics.push({label,percent})
        modifier+=percent
      }
    }
    if(flank)add({zh:'两面夹击',en:'Pincer'},30)
    if(retaliation&&melee&&adj.flank)add({zh:'腹背受敌',en:'Flanked'},-20)
    if(screen)add({zh:'前排掩护',en:'Screen'},-25)
    if(target.side&&target.type==='leader'&&MV.supplyArmor){
      const armor=MV.supplyArmor(s)
      if(armor)add({zh:'王庭补给',en:'Royal supplies'},-armor)
    }
    if(d>=2&&from==='h'&&to!=='h')add({zh:'居高临下',en:'High ground'},12)
    if(d>=2&&to==='f'&&!attack.magic)add({zh:'林冠遮蔽',en:'Canopy cover'},-15)
    if(melee&&from==='f'&&attack.school==='blade')add({zh:'林间突袭',en:'Woodland ambush'},20)
    if(melee&&!flank&&front(target)&&(to==='c'||to==='b'))add({zh:'隘口固守',en:'Chokepoint'},-20)
    if(from==='w'&&to==='b'&&stats(unit).mobility.water==='aquatic')add({zh:'水路奇袭',en:'River assault'},20)
    if(s.campaign==='tide'&&s.round%2===0&&MV.clanOf(unit)===4&&'wb'.includes(from))
      add({zh:'涨潮借势',en:'Rising tide'},20)
    if(s.quest)MV.bookTactics(s,unit,target,adj,from,to,add,attack,retaliation)
    if(s.campaign==='tide')MV.tideTactics?.({s,unit,target,adj,from,to,distance:d,attack,retaliation},add)
    if(!retaliation&&attack.school==='rider'&&['.','r'].includes(to)&&!adj.protectors.length)
      add({zh:'追击孤军',en:'Run down'},15)
    const ctx={s,unit,target,attack,from,to,distance:d,counter,ground,flank,screen,retaliation,initiating,watch:watchBonus(s,unit,from),
      allies:adj.allies,enemies:adj.enemies,supports:adj.supports,protectors:adj.protectors}
    MV.unitTactics(ctx,add)
    MV.neutralTactics?.(ctx,add)
    if(s.pact)MV.pactPlan(s)?.tactics?.(ctx,add,s.pact)
    MV.heroTactics?.(ctx,add)
    MV.gearTactics?.(ctx,add)
    if(s.eco?.heritage||unit.training||target.training)MV.townTactics?.(ctx,add)
    if(unit.transport||target.transport)MV.travelTactics(ctx,add)
    if(s.domains)MV.domainTactics(ctx,add)
    if(s.fieldwork)MV.frontTactics?.(ctx,add)
    const multiplier=Math.max(35,Math.min(200,modifier))
    const damage=Math.max(1,Math.round(base*multiplier/100))
    const coverTime=watchBonus(s,target,to)
    const evade=evasion(s,target,def,coverTime)
    const accuracy=baseAim(unit,off)+(attack.magic?8:0)+aim
    const chance=hitChance(evade,accuracy)
    return {...attack,...hit,damage,chance,base,phase,counter,ground,falloff,guard,fort,power:off.damage,evade,coverTime,accuracy,
      tactics,aim,multiplier,limit:multiplier-modifier,...impactProfile(damage,ctx,accuracy-(attack.magic?8:0),def,attacker,hit.damageType)}
  }
  // A miss gives the same combatant +20 points on their next strike in
  // this exchange. Track the two streaks independently in AI and gameplay.
  const followup=chance=>Math.min(100,chance+20)
  function expected(attack){
    if(!attack)return 0
    let missed=0,hits=0
    for(let i=0;i<attack.strikes;i++){
      const chance=((1-missed)*attack.chance+missed*followup(attack.chance))/100
      hits+=chance
      missed=1-chance
    }
    return hits*expectedHit(attack)
  }
  function forecast(s, unit, enemy, attack) {
    const d=distance(unit,enemy)
    const off=effects(s,unit),def=effects(s,enemy)
    const adj=neighborsOfFight(s,unit,enemy)
    const a=combatProfile(s,unit,off),b=combatProfile(s,enemy,def)
    const attacker = weapon(s,unit,enemy,attack,off,def,d,adj,a,b)
    let defender = null
    let reverse
    for (const counter of stats(enemy).attacks) {
      if (counter.range !== attack.range || counter.reach<d) continue
      reverse??={...neighborsOfFight(s,enemy,unit),flank:adj.flank}
      const candidate = weapon(s,enemy,unit,counter,def,off,d,reverse,b,a,attack)
      if (expected(candidate) > expected(defender)) defender = candidate
    }
    // A prepared defender can act first even with no movement remaining.
    // The formation belongs to the defender, even when a hero borrows a weapon.
    let first=null
    if(defender&&attack.range==='melee'&&!adj.flank){
      const role=MV.formation(enemy),land=enemy.transport?.airborne?'.':tile(s,enemy)
      if(role==='line'&&['rider','wing'].includes(attack.school))first={zh:'列阵拒冲',en:'Set against charge'}
      else if(role==='blade'&&land==='f')first={zh:'林中伏击',en:'Forest ambush'}
      else if(front(enemy)&&(land==='b'||land==='c'))first={zh:'据险先击',en:'Hold the pass'}
    }
    return { attacker, defender, distance:d, first }
  }
  function preview(s, id, target, index) {
    const unit = at(s, id)
    const enemy=at(s,target)
    if(!active(s,unit)||!enemy||enemy.side===unit.side)return null
    const attacks=stats(unit).attacks
    if(index===undefined)index=attacks.findIndex(a=>distance(unit,enemy)<=a.reach)
    const attack=Number.isInteger(index)&&attacks[index]
    return attack&&inReach(s,unit,enemy,attack.reach)?forecast(s,unit,enemy,attack):null
  }
  function roll(s) {
    s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
    return s.rng / 4294967296 * 100
  }
  function finish(s, phase, reason) {
    s.phase = phase
    s.reason = reason
  }
  // Site defenses and ordinary combat share revival, equipment and victory rules.
  function fallen(s, target, events, killer) {
    if (MV.revive?.(s, target, events)) return
    MV.dropGear?.(s, target)
    const index = s.units.indexOf(target)
    if (index >= 0) s.units.splice(index, 1)
    events.push({ kind: 'death', id: target.id, ...pos(target) })
    const drain = killer && MV.heroPassive?.(killer)?.drain
    if (drain && killer.hp > 0) {
      const amount = Math.min(drain, stats(killer).hp - killer.hp)
      if (amount > 0) {
        killer.hp += amount
        events.push({ kind: 'heal', id: killer.id, hp: killer.hp, amount })
      }
    }
    if (target.type === 'leader') {
      if (target.side === 0) finish(s, 'lost', 'leader')
      else if (mission(s) === 'commander') finish(s, 'won', 'commander')
    }
    // Under elimination rules the army fights on after losing its commander.
    const side = target.side
    if (!s.config || !side || target.wild !== undefined || !MV.defeated(s, side)) return
    s.units = s.units.filter(u => u.side !== side)
    for (const [k, owner] of Object.entries(s.villages)) if (owner === side) delete s.villages[k]
    for (const [k, fort] of Object.entries(s.eco?.forts ?? {})) if (fort.side === side) delete s.eco.forts[k]
    events.push({ kind: 'rout', side })
  }
  function defendSite(s, unit, events) {
    const defense = MV.defensePreview?.(s, unit, unit)
    if (!defense) return true
    unit.mp = 0
    unit.hp = defense.hp
    events.push({ kind: 'defense', id: unit.id, ...pos(unit), ...defense })
    if (!unit.hp) fallen(s, unit, events)
    if (!unit.hp) return false
    MV.clearFort(s, unit)
    return true
  }
  // Predicted and real fights share the order and stop on the first lethal
  // strike, including a strike that consumes a Phoenix plume.
  function exchange({attacker,defender,first},strike){
    for(let i=0;i<Math.max(attacker.strikes,defender?.strikes??0);i++){
      if(first&&i<defender.strikes&&strike(true,defender))break
      if(i<attacker.strikes&&strike(false,attacker))break
      if(!first&&defender&&i<defender.strikes&&strike(true,defender))break
    }
  }
  function exchangeOdds(a,b,odds){
    // Track remaining HP and a separate miss streak for each side. Paths
    // merge when a crit and a different series of hits leave the same HP.
    // A fatal hit (also a plume activation) ends both combatants' rolls.
    const side=target=>({live:1,distribution:new Map([[target.hp,[1,0]]]),damage:0,fatal:0})
    const deal=side(b),take=side(a)
    exchange(odds,(counter,attack)=>{
      const who=counter?take:deal, other=counter?deal:take
      const after=new Map()
      const crit=(attack.crit??0)/100,precision=(attack.precision??0)/100
      function carry(hp,i,probability){
        if(probability<=0)return
        let pair=after.get(hp)
        if(!pair)after.set(hp,pair=[0,0])
        pair[i]+=probability
      }
      function hit(hp,amount,probability){
        who.damage+=other.live*probability*Math.min(hp,amount)
        if(hp<=amount){
          who.fatal+=other.live*probability
          who.live=Math.max(0,who.live-probability)
        }else carry(hp-amount,0,probability)
      }
      for(const [hp,[normal,missed]] of who.distribution){
        const landed=(normal*attack.chance+missed*followup(attack.chance))/100
        carry(hp,1,normal+missed-landed)
        hit(hp,attack.damage,landed*(1-crit-precision))
        if(crit)hit(hp,attack.critDamage,landed*crit)
        if(precision)hit(hp,attack.precisionDamage,landed*precision)
      }
      who.distribution=after
    })
    return {dealt:deal.damage,taken:take.damage,kill:b.gear==='phoenix'?0:deal.fatal,
      loss:a.gear==='phoenix'?0:take.fatal,revive:a.gear==='phoenix'?take.fatal:0,
      enemyRevive:b.gear==='phoenix'?deal.fatal:0}
  }
  function fight(s, a, b, odds, events) {
    a.mp = 0
    a.acted = true
    const missed=new Set()
    let first=odds.first
    exchange(odds,(counter,attack)=>{
      const from=counter?b:a, target=counter?a:b
      const chance=missed.has(from)?followup(attack.chance):attack.chance
      const draw=roll(s)
      const impact=draw<chance?impactAt(s,attack,s.rng):undefined
      const amount=impact?attack[impact+'Damage']:attack.damage
      const damage=draw<chance?Math.min(amount,target.hp):0
      if(damage)missed.delete(from)
      else missed.add(from)
      target.hp -= damage
      events.push({ kind: 'strike', id: from.id, target: target.id, damage, chance, hp: target.hp, range: attack.range,
        ...(impact?{impact}:{}),...(first?{first}:{}),...pos(target) })
      first=null
      if (!target.hp) {
        fallen(s, target, events, from)
        return true
      }
    })
    const drill=u=>u.side===0&&!u.hero&&u.type!=='leader'&&MV.heroNear?.(s,'vein',u)?3:0
    if (a.hp) a.xp = Math.min(stats(a).xp, a.xp + (b.hp ? 4 : 12) + drill(a))
    if (b.hp) b.xp = Math.min(stats(b).xp, b.xp + (a.hp ? 2 : 12) + drill(b))
    if (a.hp) MV.gainHeroXP?.(a, b.hp ? 8 : 18)
    if (b.hp) MV.gainHeroXP?.(b, a.hp ? 4 : 14)
  }

  function spawn(s, unit, reserve = false, events = []) {
    const { type, side, branch = 0, xp = 0 } = unit
    const inherited = !side && s.config?.book ? {perks: MV.legacy(s)} : {}
    if(s.campaign==='tide'&&!side&&type==='leader')inherited.tideLord=true
    if((s.campaign==='dusk'||MV.duskExpedition?.(s))&&MV.twilightType(type))inherited.twilight=true
    if(!side&&type==='leader'&&MV.bookOf?.(s))inherited.bookLord=s.campaign
    if (inherited.perks && unit.training) inherited.training = {...unit.training}
    if (!side && unit.hero) inherited.hero = structuredClone(unit.hero)
    if (!side && unit.learned) inherited.learned = [...unit.learned]
    const rank = stats({...unit,...inherited})
    const result = { ...pos(unit), id: s.nextId++, type, side, branch, xp,
      hp: rank.hp, mp: reserve ? 0 : rank.mp, acted: reserve, ...inherited }
    if (unit.guard) result.guard = pos(unit)
    s.units.push(result)
    if (tile(s, result) === 'v' && defendSite(s, result, events)) s.villages[key(result)] = side
    return result
  }
  function veterans(s, ids = []) {
    const army = s.units.filter(u => !u.side && u.hp > 0)
    const leader = army.find(u => u.type === 'leader')
    const escort = army.filter(u => u !== leader && ids.includes(u.id)).slice(0, 2)
    return [leader, ...escort].filter(Boolean).map(u => {
      const {type,branch,xp,training}=u
      const next={type,branch,xp}
      if (s.config?.book && training) next.training={...training}
      if (u.hero) next.hero=MV.heroCarry(u)
      if (u.learned) next.learned=[...u.learned]
      return next
    })
  }
  function newGame(chapter = 0, seed = Date.now(), carry = [], inherit, config, lineage, difficulty=1, version=3, campaign) {
    if(config&&difficulty!==1)throw Error('Generated chapters use their own difficulty')
    if(![2,3].includes(version)&&!(config&&version===1))throw Error('Invalid map version')
    const map = mapOf(config ? {chapter,config,lineage,generator:version} : {chapter,difficulty,atlas:version,campaign})
    const s = {
      chapter, round: 1, side: 0, nextId: 1, seed: seed >>> 0, rng: seed >>> 0,
      gold: [...map.gold], units: [], villages: {}, phase: 'playing', reason: '',
    }
    if(config){
      s.config={...config}
      if(version>1)s.generator=version
    }else s.atlas=version
    if(campaign)s.campaign=campaign
    if(map.fieldwork)MV.initFieldwork(s,map.fieldwork)
    if(difficulty!==1)s.difficulty=difficulty
    if(config?.book)s.lineage=lineage?.slice()??Array(chapter).fill(0)
    const leader = carry.find(u => u.type === 'leader')
    for (const unit of map.spawns) {
      const returning = !unit.side && unit.type === 'leader' && leader
      spawn(s, returning ? { ...unit, branch: leader.branch, xp: leader.xp, training: leader.training,
        hero: leader.hero, learned: leader.learned } : unit)
    }
    const escort = carry.filter(u => u.type !== 'leader').slice(0, 2)
    for (const [i, u] of escort.entries()) {
      if (map.veterans[i]) {
        spawn(s, { ...pos(map.veterans[i]), type: u.type, side: 0, branch: u.branch, xp: u.xp,
          training: u.training, hero: u.hero, learned: u.learned })
        if (u.hero) (s.hired??=[]).push(u.hero.id)
      }
    }
    MV.initItems?.(s, inherit)
    if(map.rules?.puzzle)MV.initPuzzles(s)
    if(map.sanctums?.length)MV.initDomains?.(s)
    if(map.terrainEvents?.length&&MV.triggerTerrain)s.shifts={fired:[],waiting:[]}
    if(!map.rules||MV.battle(map))MV.initEconomy?.(s)
    if(config&&MV.battle(map))MV.initOrders?.(s)
    if(config?.book){MV.initMission(s);MV.endow(s)}
    MV.initWild?.(s)
    MV.initOperation?.(s)
    if(s.config||s.atlas===3)MV.initFog?.(s,map)
    return s
  }

  const startClassic=(chapter=0,difficulty=1,seed=Date.now(),carry=[],bag)=>
    newGame(chapter,seed,carry,bag,undefined,undefined,difficulty)
  MV.startTide=(chapter=0,difficulty=1,seed=Date.now(),carry=[],bag)=>
    newGame(chapter,seed,carry,bag,undefined,undefined,difficulty,3,'tide')
  MV.startBook=(id,chapter=0,difficulty=1,seed=Date.now(),carry=[],bag)=>{
    const book=MV.books[id]
    if(typeof id!=='string'||!Number.isInteger(chapter)||!book?.chapters[chapter])throw Error('Unknown campaign chapter')
    return newGame(chapter,seed,carry,bag,undefined,undefined,difficulty,3,id)
  }
  // Retune only a chapter's opening snapshot. Copy the saved party, deployment
  // and custom guardians verbatim, including any veterans from earlier maps.
  function retryClassic(initial,difficulty){
    if(initial.config||initial.vintage||initial.round!==1||initial.side||initial.phase!=='playing'||
       ![0,1,2].includes(difficulty))throw Error('Expected a classic chapter start')
    const retry=structuredClone(initial)
    if(difficulty===1)delete retry.difficulty
    else retry.difficulty=difficulty
    const map=mapOf(retry)
    retry.gold=[...map.gold]
    for(const p of map.spawns){
      if(!p.side||p.guard)continue
      const u=retry.units.find(v=>v.side===p.side&&v.type===p.type&&same(v,p))
      if(!u||u.branch===(p.branch??0))continue
      u.branch=p.branch??0
      const rank=stats(u)
      u.hp=rank.hp
      u.mp=rank.mp
    }
    return retry
  }
  function specialistAccess(s, side=0){
    if(!MV.specialistsFor||!MV.townRace)return null
    const map=mapOf(s)
    if(s.config){
      if(!map.armies?.[side])return null
      const race=MV.townRace(s,side), types=MV.specialistsFor(race)
      return types.every(type=>map.armies[side].includes(type))?{race,types,available:true}:null
    }
    // The campaign's curated garrisons, opening lessons, restricted rosters
    // and earlier atlases stay intact. Visiting allies grant no unlocks.
    if(side||!s.eco||s.atlas!==3||s.chapter<1||!map.recruits)return null
    const race=MV.townRace(s), types=MV.specialistsFor(race)
    if(!MV.rosterFor(race).every(type=>types.includes(type)||map.recruits.includes(type)))return null
    return {race,types,available:MV.heritageLevel(s)>0}
  }
  function recruitTypes(s){
    const map=mapOf(s)
    if(map.armies?.[s.side])return map.armies[s.side]
    if(s.side)return map.enemies??map.recruits
    const access=specialistAccess(s)
    return access?.available?[...map.recruits,...access.types]:map.recruits
  }
  const oldFord=(difficulty=1,seed=Date.now())=>newGame(0,seed,[],undefined,undefined,undefined,difficulty,2)
  function atCapacity(s){
    const limit=mapOf(s).fieldCap
    return !!limit&&s.units.filter(u=>!u.side).length>=limit
  }
  function recruitCells(s) {
    if(!s.side&&atCapacity(s))return []
    const leader = s.units.find(u => owns(s, u) && u.type === 'leader')
    if (!leader || tile(s, leader) !== 'k') return []
    return neighbors(leader.x, leader.y, leader.z).filter(p => tile(s, p) === 'c' && !s.units.some(u => same(u, p)) && !MV.wildAt?.(s,p))
  }
  function endTurn(s, events) {
    if(!s.side&&s.campaign==='tide')MV.bellShock(s,events)
    if(!s.side&&s.quest)MV.bookOf(s).shock?.(s,events)
    let next=s.side+1
    while(next<s.gold.length && s.config && MV.defeated(s,next)) next++
    if (next===s.gold.length) {
      next=0
      MV.pactStep?.(s,'onRound',events)
      if(s.quest){
        const result=MV.bookTurn(s,events)
        if(result)return finish(s,...result)
      }else if(s.campaign==='tide'){
        const result=MV.tideTurn(s,events)
        if(result)return finish(s,...result)
      }else if(mapOf(s).front||mapOf(s).beaconTurns){
        const result=MV.frontTurn(s,events)
        if(result)return finish(s,...result)
      }
      if(MV.chordTurn?.(s,events)==='discord')return finish(s,'lost','discord')
      if(s.resonance===2)return finish(s,'won','chord')
      if (controlsObjective(s)) return finish(s, 'won', mission(s))
      if (s.round >= mapOf(s).limit) {
        if (mission(s) === 'hold') return finish(s, 'won', 'hold')
        return finish(s, 'lost', 'timeout')
      }
      s.round++
      MV.tonicTurn?.(s)
    }
    s.side = next
    if(!next&&s.shifts)MV.triggerTerrain(s,null,events)
    s.gold[s.side] += income(s)
    events.push({ kind: 'turn', round: s.round, side: s.side })
    if (s.side === 0) {
      for (const wave of mapOf(s).waves ?? []) {
        if (wave.round !== s.round) continue
        const turned=wave.cut!==undefined&&mapOf(s).sealSupply&&MV.sealEnvoy(s,wave.cut)
        if(!turned&&wave.cut!==undefined&&MV.landmarkDone(s,wave.cut)){
          events.push({kind:'objective',op:'intercept',index:wave.cut,side:0})
          continue
        }
        if(wave.requires!==undefined&&(s.villages[key(mapOf(s).landmarks[wave.requires])]!==0||
          (s.fieldwork?.kind==='pyre'&&!(s.signals&(1<<wave.requires)))))continue
        if(mission(s)==='eclipse'&&!s.units.some(u=>u.side&&u.type==='leader'))continue
        let converted=0
        for (const reinforcement of wave.spawns) {
          if (s.config && MV.defeated(s,reinforcement.side)) continue
          if (s.units.some(u => same(u, reinforcement))) continue
          const prior = s.villages[key(reinforcement)]
          const unit = spawn(s, turned?{...reinforcement,side:0}:reinforcement, true, events)
          if(turned&&unit.hp)converted++
          if (unit.hp) events.push({ kind: 'recruit', id: unit.id })
          if (unit.hp && prior!==unit.side && tile(s,unit)==='v' && s.villages[key(unit)]===unit.side)
            events.push({kind:'capture',id:unit.id,...pos(unit),side:unit.side})
        }
        if(turned)events.push({kind:'objective',op:'defect',side:0,index:wave.cut,count:converted})
      }
    }
    if (s.eco) MV.ecoTurn(s,events)
    if (s.commands) MV.commandTurn(s)
    if(!s.side&&s.campaign==='dusk')MV.duskMuster(s)
    MV.skillTurn?.(s)
    const army = s.units.filter(u => u.side === s.side)
    for (const unit of army) {
      if(!unit.side&&unit.effects&&MV.heroNear?.(s,'maeli',unit)){
        const kept=unit.effects.filter(e=>!MV.skills[e.skill].enemy)
        if(kept.length<unit.effects.length)events.push({kind:'dew',id:unit.id,amount:unit.effects.length-kept.length})
        if(kept.length)unit.effects=kept
        else delete unit.effects
      }
      const rank = stats(unit)
      unit.acted = false
      unit.mp = rank.mp
      let healing = tile(s,unit)==='v'?8:tile(s,unit)==='k'?5:0
      for (const ally of army) {
        if (distance(unit, ally) === 1) healing = Math.max(healing, stats(ally).heal)
      }
      const regen = MV.heroPassive?.(unit)?.regen ?? 0
      const amount = Math.min(healing + (unit.perks?.healer??0)*3 + regen, rank.hp - unit.hp)
      if (amount > 0) {
        unit.hp += amount
        events.push({ kind: 'heal', id: unit.id, hp: unit.hp, amount })
      }
    }
  }

  function arrive(s, unit, events) {
    if (tile(s, unit) === 'v' && s.villages[key(unit)] !== s.side) {
      if (!defendSite(s, unit, events)) return
      s.villages[key(unit)] = s.side
      unit.mp = 0
      events.push({ kind: 'capture', id: unit.id, ...pos(unit), side: s.side })
    }
    if(s.eco)MV.ecoArrive(s,unit,events)
    if (!unit.hp) return
    if(s.domains)MV.domainArrive(s,unit,events)
    if(s.shifts)MV.triggerTerrain(s,unit,events)
    if(unit.hp && tile(s,unit)==='k'){
      const home=mapOf(s).spawns.find(p=>p.type==='leader'&&p.side!==unit.side&&same(p,unit))
      if(home)events.push({kind:'city',id:unit.id,...pos(unit),side:unit.side,home:home.side})
    }
    MV.pickup?.(s, unit, events)
    if(mapOf(s).rules?.puzzle && !unit.side)MV.puzzleArrive(s,unit,events)
    if ((mission(s) === 'hold'||mapOf(s).defendKeep) && s.side === 1 && same(unit, base(s, 0))) finish(s, 'lost', 'fort')
  }

  // Commands are validated before mutation, including before any random roll.
  function act(s, action) {
    if (s.phase !== 'playing' || !action) return null
    const unit = at(s, action.id)
    const contact=s.fog&&unit?.side&&['attack','skill'].includes(action.kind)&&
      at(s,action.target)?.side===0?unit:null
    const events = []
    switch (action.kind) {
      case 'transport':
        if(!MV.transportAct?.(s,action,events))return null
        break
      case 'domain':
        if(!MV.domainAct?.(s,action,events))return null
        break
      case 'hireHero':
      case 'levelHero':
      case 'talent':
      case 'bond':
        if(!MV.heroAct?.(s,action,events))return null
        break
      case 'learn':
        if(!MV.learn?.(s,action,events))return null
        break
      case 'encounter':
        if(!MV.wildAct?.(s,action,events))return null
        break
      case 'skill':
        if(!MV.skillCast?.(s,action,events))return null
        if (events.some(e=>e.kind==='skill' && e.damage)) {
          unit.xp=Math.min(stats(unit).xp,unit.xp+(events.some(e=>e.kind==='death')?12:4))
        }
        MV.gainHeroXP?.(unit,events.some(e=>e.kind==='death')?18:8)
        break
      case 'order':
        if(!MV.command?.(s,action,events))return null
        break
      case 'economy':
        if(!s.eco||!MV.ecoAct(s,action,events))return null
        break
      case 'puzzle':
        if(s.side||!mapOf(s).rules?.puzzle||!MV.puzzleAct(s,action,events))return null
        break
      case 'move': {
        const point = { ...action, z: action.z ?? unit?.z }
        const dest = moves(s, action.id).find(p => same(p, point))
        if (!dest) return null
        events.push({ kind: 'move', id: unit.id, from: pos(unit), path: dest.path })
        Object.assign(unit, pos(dest))
        unit.mp -= dest.cost
        arrive(s, unit, events)
        break
      }
      case 'recall': {
        if(!MV.duskRecall?.(s,unit))return null
        const to=pos(MV.duskAnchor(s,unit))
        events.push({kind:'travel',id:unit.id,from:pos(unit),to,portal:'recall'})
        Object.assign(unit,to,{mp:0,acted:true})
        s.echo.spent=unit.id
        arrive(s,unit,events)
        break
      }
      case 'dial':
        if(s.campaign!=='dusk'||s.side||!MV.books.dusk.dial(s,action,events))return null
        break
      case 'travel': {
        const link = portalAt(s, unit)
        if (!link?.can) return null
        events.push({ kind: 'travel', id: unit.id, from: pos(unit), to: link.to, portal: link.kind })
        Object.assign(unit, link.to)
        unit.mp = link.guided ? Math.min(unit.mp-1,2) : link.kind === 'cave' ? unit.mp - 1 : 0
        if (link.kind === 'rift'&&!link.guided) unit.acted = true
        arrive(s, unit, events)
        break
      }
      case 'attack': {
        const odds = preview(s, unit?.id, action.target, action.attack)
        if (!odds) return null
        const defender=at(s,action.target)
        fight(s, unit, defender, odds, events)
        if(s.fieldwork?.kind==='duet'&&odds.defender&&defender.hp&&s.phase==='playing')
          MV.frontStrike?.(s,defender,odds.defender,events)
        break
      }
      case 'autoEquip':
        if (!MV.autoEquip?.(s, action, events)) return null
        break
      case 'use':
      case 'equip':
      case 'unequip':
        if (!owns(s, unit) || !MV.itemAction?.(s, unit, action, events)) return null
        break
      case 'promote': {
        if (!owns(s, unit) || !promotable(unit) || ![1, 2].includes(action.branch)) return null
        unit.branch = action.branch
        unit.xp = 0
        const rank = stats(unit)
        unit.hp = rank.hp
        unit.mp = Math.min(unit.mp, rank.mp)
        events.push({ kind: 'promote', id: unit.id })
        break
      }
      case 'recruit': {
        const cell = recruitCells(s).find(p => same(p, { ...action, z: action.z ?? p.z }))
        if (!cell || !recruitTypes(s).includes(action.type)) return null
        const recruit = { ...pos(cell), side: s.side, type: action.type }
        const price = stats(MV.twilightUnit(s,recruit)).cost
        if (s.gold[s.side] < price) return null
        s.gold[s.side] -= price
        const created = spawn(s, recruit, true)
        events.push({ kind: 'recruit', id: created.id })
        break
      }
      case 'end':
        if(!s.side)MV.pactStep?.(s,'onEnd',events)
        if(!s.side)MV.wildTurn?.(s,events)
        if(s.phase==='playing')endTurn(s, events)
        break
      default:
        return null
    }
    if(s.shifts?.waiting.length)MV.releaseTerrain(s,events)
    if(events.some(e=>e.kind==='death'||e.kind==='rout'))MV.clearWildTargets?.(s)
    if (unit && events.some(e=>e.kind==='capture'||e.op==='occupy'||e.kind==='bound')) MV.gainHeroXP?.(unit,6)
    if(s.config?.book)MV.missionAfter(s,action,events)
    MV.pactStep?.(s,'after',action,events)
    if(!s.config)MV.operationAfter?.(s,action,events)
    if(s.config && s.phase==='playing'){
      const {current,required}=progress(s)
      if(current===required)finish(s,'won','expedition')
    }
    if(s.phase==='won'&&MV.gainHeroXP)for(const u of s.units)MV.gainHeroXP(u,24)
    if(s.fog)MV.revealFog(s,unit,events,contact)
    return events
  }

  // Give an exposed unit a risk penalty, especially if it is the commander.
  function combatScore(s, unit, foe, attack) {
    const odds = forecast(s, unit, foe, attack)
    const { attacker, defender } = odds
    const lethal=attacker.strikes*maxHit(attacker)>=foe.hp ||
      (defender && defender.strikes*maxHit(defender)>=unit.hp)
    const risk=lethal?exchangeOdds(unit,foe,odds):null
    const deal = risk?.dealt??expected(attacker)
    const take = risk?.taken??expected(defender)
    const defeat = risk ? risk.kill + risk.enemyRevive*.4 : 0
    const danger = risk ? risk.loss + risk.revive*.35 : 0
    return Math.min(deal, foe.hp) + defeat * 20 + (foe.type === 'leader' ? 22 : 0)
      - 0.55 * take - danger * (unit.type === 'leader' ? 45 : 9)
  }
  function ai(s, orders) {
    if (!s.side && orders?.super===true && MV.superPlan) return MV.superPlan(s,orders)?.action ?? null
    return standardAI(s,orders)
  }
  // Let an optional planner distinguish an authored mission order from
  // a generic move. The tag never enters an action, replay or save.
  function standardAI(s, orders, intent) {
    if (s.phase !== 'playing') return null
    const side = s.side
    const allies = s.units.filter(u => u.side === side)
    const enemies = s.units.filter(u => u.side !== side && (side||!s.fog||MV.explored(s,u)))
    const map = mapOf(s)
    const task = mission(s)
    const promoted = allies.find(promotable)
    if (promoted) return { kind: 'promote', id: promoted.id, branch: MV.heroPromotion?.(s,promoted,orders) ?? promoted.id % 2 + 1 }
    // A second pass can reserve a budget or price a side trip against
    // the best order available without it. Never alter the actual state.
    const allowed=a=>a&&!intent?.exclude?.(a)
    const hero=!side&&MV.heroAI?.(s,orders)
    if(allowed(hero)){if(intent)intent.source='hero';return hero}
    const pact=MV.wildAI?.(s)
    if(allowed(pact)){if(intent)intent.source='pact';return pact}
    const field=s.domains&&MV.domainAI(s)||map.docks?.length&&MV.transportAI?.(s)
    if(allowed(field))return field
    if(s.eco){
      const work=MV.ecoAI(s,orders)
      if(allowed(work))return work
    }
    const deployment=!side&&MV.deployFront?.(s)
    if(allowed(deployment)){if(intent)intent.source='mission';return deployment}
    if(s.config || orders){
      const plan=MV.ordersAI?.(s,orders,combatScore,intent)
      if(plan)return plan
    }
    const skill=MV.skillAI?.(s)
    if(skill)return skill
    const cells = recruitCells(s)
    // Reserve strength varies by chapter. Leave room around a crowded keep.
    const cap = side ? map.enemyLimit ?? [4, 8, 11][s.chapter] ?? 11 : 15
    if (!intent?.save && cells.length && enemies.length && allies.filter(u => !u.guard).length < cap) {
      const reserve=!side&&task==='foundry'&&!MV.foundryBuilt(s)?16:
        !side&&task==='chronicle'&&map.works&&!MV.bookFunded(s)&&allies.length>4?map.reserve??9:
        !side&&task==='tide'&&[5,8,11].includes(s.chapter)&&allies.length>4?9:0
      const choices = recruitTypes(s).filter(type => stats(MV.twilightUnit(s,{type,side})).cost <= s.gold[side]-reserve)
      if (choices.length) {
        let type
        if (side) type = choices[(s.round + allies.length) % choices.length]
        else {
          // Rebuild the field army after casualties. Garrison guards do
          // not leave their chamber, so counter the mobile forces first.
          const ranks = allies.map(stats)
          const lacksHeal = !ranks.some(r => r.heal)
          const lacksRange = !ranks.some(r => r.reach >= 3)
          const foes = enemies.filter(u => !u.guard)
          const surface = atLayer(s, cells[0].z).tiles.join('')
          const water = cells[0].z !== 1 && surface.split('w').length - 1 > surface.length * .2
          let best = -Infinity
          for (const candidate of choices) {
            const rank = stats(MV.twilightUnit(s,{type:candidate,side}))
            const match = foes.reduce((sum, u) => sum +
              Math.max(...rank.attacks.map(a => MV.matchup(a, u))), 0) / Math.max(1, foes.length)
            const power = Math.max(...rank.attacks.map(a => a.damage * a.strikes))
            const score = rank.mp + rank.hp * .2 + power * .4 + rank.reach * (water ? 3 : 2) +
              (lacksRange && rank.reach >= 3 ? 7 : 0) + (lacksHeal && rank.heal ? 7 : 0) + match * .3 -
              allies.filter(u => u.type === candidate).length * 4 +
              (water && rank.mobility.water === 'aquatic' ? 7 : 0) - rank.cost * .3
            if (score > best) { best = score; type = candidate }
          }
        }
        const goal = base(s, side ? 0 : 1) ?? enemies[0]
        cells.sort((a, b) => distance(a, goal) - distance(b, goal))
        return { kind: 'recruit', type, ...cells[0] }
      }
    }
    const operation=MV.operationAI?.(s)
    if(allowed(operation)){if(intent)intent.source='mission';return operation}
    const flags=task==='chronicle'?(MV.bookOf(s).front?.(s)??[]):task==='tide'?MV.tideFront(s):task==='beacons'?map.beacons:task==='foundry'?map.landmarks:
      map.front==='watch'&&!side?map.landmarks.filter((p,i)=>s.round<MV.signalRounds[i]):[]
    const locked=new Set(MV.wildUnits?.(s).map(key))
    const required=MV.requiredGuards?.(s)
    const unclaimed=p=>s.villages[key(p)]!==side&&(!locked.has(key(p))||required?.has(key(p)))
    const villages = flags.filter(unclaimed)
    if (task === 'villages') {
      for (const layer of map.layers ?? [map]) {
        if (!s.chapter && layer.z) continue
        for (let y = 0; y < layer.h; y++) {
          for (let x = 0; x < layer.w; x++) {
            if (layer.tiles[y][x] !== 'v') continue
            const p = { x, y, z: layer.z ?? 0 }
            if (unclaimed(p)&&(side||!s.fog||MV.explored(s,p))) villages.push(p)
          }
        }
      }
    }
    let choice = { kind: 'end' }
    let best = -Infinity
    function consider(score, action) {
      if (score > best) { best = score; choice = action }
    }
    const attackingFort = side && (task === 'hold'||map.defendKeep)
    const fort = base(s, 0)
    const objectives = villages.length ? villages : attackingFort ? [fort] :
      !side&&s.fog&&!enemies.length?MV.scoutGoals(s):enemies.filter(u => !u.guard)
    const costs = new Map()
    for (const unit of allies) {
      if (unit.acted || intent?.hold===unit.id) continue
      // Loot guardians defend their own room, never the far end of a portal.
      const nearby = enemies.filter(u => (u.z ?? 0) === (unit.z ?? 0) &&
        (!unit.guard || distance(unit.guard, u) <= 3))
      if (unit.guard && !nearby.length) continue
      const rank = stats(unit)
      const id = unit.id
      const link = portalAt(s, unit)
      const canMove = (unit.mp === rank.mp || link?.can || MV.travelReady?.(s,unit,rank)) &&
        (unit.type !== 'leader' || intent?.advanceLord) && !MV.operationReserved?.(s,unit)
      const destinations = canMove ? moves(s, id, true) : []
      if (attackingFort && destinations.some(p => same(p, fort))) return { kind: 'move', id, ...pos(fort) }
      const winches=map.winches&&unit.z===0?map.landmarks.slice(0,2).filter(unclaimed):[]
      const goals = unit.guard ? [] : winches.length?winches:objectives
      const movement = unit.type + ':' + unit.branch + ':' + rank.mp + ':' + MV.travelRoute?.(unit)+(winches.length?':winch':'')
      if (canMove && goals.length && !costs.has(movement)) costs.set(movement, routes(s, unit, goals))
      const field = costs.get(movement)
      const remaining = p => field?.get(key(p))?.cost ?? 10000
      const screenValue=MV.screenValue?.(s,unit,nearby)
      const fixed=screenValue?.(unit)??0
      // Never spend a turn shuttling between the two ends of one passage.
      if (canMove && link?.can && field?.has(key(link.to)) && remaining(unit) > remaining(link.to) &&
          !MV.defensePreview?.(s, unit, link.to)?.failed) {
        consider(25 + remaining(unit) - remaining(link.to), { kind: 'travel', id })
      }
      for (const p of [unit, ...destinations]) {
        const moving = p !== unit
        const move = { kind: 'move', id, ...pos(p) }
        if (moving && intent?.exclude?.(move)) continue
        const stationed = moving ? { ...unit, ...pos(p) } : unit
        const cover = terrainInfo(s, p.x, p.y, unit).defense
        const capture = tile(s, p) === 'v' && s.villages[key(p)] !== side
        const cost = (moving ? MV.defensePreview?.(s, unit, p)?.damage ?? 0 : 0) +
          (task==='tide'?MV.bellDamage(s,p):0)
        const objective = (capture ? (villages.some(v => same(p, v))||winches.some(v=>same(p,v)) ? 90 : 16) : 0) - cost
        const protection=screenValue?.(p)??0
        if (moving && goals.length) {
          const gain = remaining(unit) - remaining(p)
          const march=2 * gain + cover / 20 + objective + protection-fixed +
            (intent?.position?.(unit,p,gain,cover) ?? 0)
          if ((gain > 0 || capture) && march>0) consider(march, move)
        }
        for (const foe of nearby) {
          if (!inReach(s,p,foe,rank.reach)) continue
          for (const [index, attack] of rank.attacks.entries()) {
            if(distance(p,foe)>attack.reach)continue
            const score = intent?.exchange ? intent.exchange(unit,stationed,foe,attack,cover) : combatScore(s, stationed, foe, attack)
            if (score < 0 && unit.type === 'leader') continue
            const action = { kind: 'attack', id, target: foe.id, attack: index }
            const screen=!side&&fort&&distance(foe,fort)<=stats(foe).reach+1?16:0
            consider(40 + score + cover / 10 + screen + objective + protection + (moving ? 0 : 3), moving ? move : action)
          }
        }
      }
    }
    return choice
  }

  // Imported saves contain only scalar game data. Never trust user-provided
  // indices for map lookups, unit ranks, render assets or the random stream.
  const integer = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi
  function valid(s){
    try{return checkSave(s)}catch{return false}
  }
  function checkSave(s) {
    if (!s || !integer(s.chapter, 0, s.config ? MV.scenario(s.config).length-1 : MV.chapters.length - 1)) return false
    if(s.campaign!==undefined&&((s.campaign!=='tide'&&!MV.bookOf?.(s))||s.config||s.atlas!==3||s.vintage))return false
    if(!!MV.bookOf?.(s)!==(s.quest!==undefined))return false
    if(s.campaign!=='tide'&&s.tide!==undefined)return false
    if((s.campaign==='dusk')!==(s.echo!==undefined))return false
    if (s.config!==undefined && (!s.config || Object.keys(s.config).length!==Object.keys(MV.scenario(s.config)).length))return false
    if(s.difficulty!==undefined&&(s.config||s.vintage||!integer(s.difficulty,0,2)))return false
    if(s.generator!==undefined&&(!s.config||![2,3].includes(s.generator)))return false
    if(s.atlas!==undefined&&(s.config||![2,3].includes(s.atlas)))return false
    const map = mapOf(s)
    const lastSide=map.gold.length-1
    if((s.fog!==undefined||s.config&&map.fog)&&!MV.validFog?.(s,map))return false
    // Only generated worlds require these fields. Classic saves may predate their sites.
    if(s.config&&(!!map.terrainEvents?.length!==(s.shifts!==undefined)||
      !!map.sanctums?.length!==(s.domains!==undefined)))return false
    if(s.shifts!==undefined&&!MV.validShifts?.(s,map))return false
    if(s.domains!==undefined&&!MV.validDomains?.(s))return false
    if(s.units.some(u=>u?.transport!==undefined)&&!MV.validTransport?.(s))return false
    if(s.fieldwork!==undefined&&(!map.fieldwork||MV.validFieldwork&&!MV.validFieldwork(s)))return false
    if(s.vintage!==undefined&&(s.vintage!==true||s.config||s.atlas||!MV.legacyChapters?.[s.chapter]))return false
    const size = (map.layers ?? [map]).reduce((sum, layer) => sum + layer.w * layer.h, 0)
    const square = p => {
      if (p.z !== undefined && !integer(p.z, 0, 2)) return false
      const layer = atLayer(s, p.z)
      return layer && integer(p.x, 0, layer.w - 1) && integer(p.y, 0, layer.h - 1)
    }
    if (!integer(s.round, 1, map.limit) || !integer(s.side, 0, lastSide)
        || !integer(s.rng, 0, 0xffffffff) || !integer(s.seed, 0, 0xffffffff)
        || !integer(s.nextId, 2, 10000) || !Array.isArray(s.units) || s.units.length > size
        || !Array.isArray(s.gold) || s.gold.length !== map.gold.length || !s.gold.every((n,side) => integer(n, 0, side ? 10000 : Number.MAX_SAFE_INTEGER))
        || !s.villages || typeof s.villages !== 'object' || Array.isArray(s.villages)) return false
    if (MV.validHeroes && !MV.validHeroes(s))return false
    if (MV.validStudies && !MV.validStudies(s))return false
    for (const [id, side] of Object.entries(s.villages)) {
      const [y, x, z = 0] = id.split(/[:,]/).reverse().map(Number)
      const p = { x, y, z }
      if (!integer(side, 0, lastSide) || !square(p) || id !== key(p) || tile(s, p) !== 'v') return false
    }
    const ids = new Set()
    const occupied = new Set()
    const leaders = map.gold.map(()=>0)
    let fortTaken = false
    for (const u of s.units) {
      if (!u || !square(u) || tile(s, u) === 'm' || !integer(u.id, 1, s.nextId - 1)
          || ids.has(u.id) || occupied.has(key(u)) || !integer(u.side, 0, lastSide)
          || !MV.unitTypes.includes(u.type) || u.wild!==undefined || (u.side && MV.creatures?.[u.type])
          || !integer(u.branch, 0, 2) || typeof u.acted !== 'boolean') return false
      if(u.tideLord!==(s.campaign==='tide'&&!u.side&&u.type==='leader'?true:undefined))return false
      if(u.twilight!==((s.campaign==='dusk'||MV.duskExpedition?.(s))&&MV.twilightType(u.type)?true:undefined))return false
      if(u.bookLord!==(!u.side&&u.type==='leader'?MV.bookOf?.(s)?.id:undefined))return false
      if(!canStand(s,u,u))return false
      if (u.guard !== undefined && (!u.guard || !square(u.guard) || distance(u, u.guard) > 3)) return false
      const rank = stats(u)
      if (!integer(u.hp, 1, rank.hp) || !integer(u.mp, 0, rank.mp) || !integer(u.xp, 0, rank.xp)
          || (u.acted && u.mp) || (tile(s, u) === 'v' && s.villages[key(u)] !== u.side)) return false
      if (u.type === 'leader') leaders[u.side]++
      if ((mission(s) === 'hold'||map.defendKeep) && u.side && same(u, base(s, 0))) fortTaken = true
      ids.add(u.id)
      occupied.add(key(u))
    }
    if (MV.validSkills && !MV.validSkills(s))return false
    if (MV.validLegacy && !MV.validLegacy(s))return false
    if (MV.validItems && !MV.validItems(s)) return false
    if (MV.validWild && !MV.validWild(s)) return false
    if (MV.validOperation && !MV.validOperation(s))return false
    if (MV.validOrders && !MV.validOrders(s))return false
    if (MV.validEconomy && !MV.validEconomy(s))return false
    if (map.rules?.puzzle ? !MV.validPuzzles(s) : s.puzzles!==undefined)return false
    if (leaders[0] !== (s.reason === 'leader' ? 0 : 1) || leaders.some(n=>n>1)
        || (mission(s) === 'commander' && leaders[1] !== (s.reason === 'commander' ? 0 : 1))
        || fortTaken !== (s.reason === 'fort')) return false
    if(s.config){
      if(s.units.some(u=>MV.defeated(s,u.side)))return false
      const {current,required}=progress(s), complete=current===required
      if(s.phase==='playing')return s.reason===''&&!complete
      if(s.phase==='won')return s.reason==='expedition'&&complete
      const final=s.round===map.limit && s.gold.every((_,i)=>i<=s.side||MV.defeated(s,i))
      return s.phase==='lost'&&(s.reason==='leader'||(s.reason==='timeout'&&final&&!complete))
    }
    if (s.phase === 'playing') return s.reason === ''
    const finalTurn = s.side === 1 && s.round === map.limit
    if (s.phase === 'won') {
      if (s.reason !== mission(s)) return false
      if (s.reason === 'commander') return true
      if (s.reason === 'hold') return finalTurn
      if(!['beacons','villages'].includes(mission(s)))return progress(s).current===progress(s).required
      return s.side === 1 && controlsObjective(s)
    }
    if (s.phase !== 'lost') return false
    if(s.campaign==='tide'&&['fleet','drowned'].includes(s.reason))return s.side===1
    if(s.quest&&s.reason==='quest')return !!map.fail
    if(s.reason==='frozen'||s.reason==='discord')return s.side===1&&map.fieldwork===(s.reason==='frozen'?'ice':'duet')
    if(s.reason==='signals'||s.reason==='blockade')return s.side===1&&map.front===(s.reason==='signals'?'watch':'trade')
    return s.reason === 'leader' || s.reason === 'fort'
      || (s.reason === 'timeout' && mission(s) !== 'hold' && finalTurn && !controlsObjective(s))
  }

  Object.assign(MV, { atLayer, mapOf, villageKey: key, villageIncome, keepSide, portalAt, progress, neighbors, distance, time, terrainInfo, moves, targets, preview, income, attackDamage,
    sight,inReach,evasion,groundEvasion,favoredTime,watchBonus,expected,expectedHit,maxHit,impactAt,skillImpact,combatProfile,followup,exchangeOdds,canStand,canScreen,pincerPartner,waterKind,spawn,forecast,fight,defendSite,fallen,
    hitChance,attackAim,skillHitChance,skillAimBonus,
    veterans, newGame, startClassic, oldFord, atCapacity, retryClassic, specialistAccess, recruitTypes, recruitCells, act, ai, standardAI, valid, pursue, routes })
})()
