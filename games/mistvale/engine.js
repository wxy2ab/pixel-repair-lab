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
  const mapOf = s => {
    if (MV.scenarioMap) return MV.scenarioMap(s)
    const base=MV.chapters[s.chapter]
    return s.difficulty===undefined?base:MV.classicMap(base,s.chapter,s.difficulty)
  }
  const atLayer = (s, z = 0) => mapOf(s).layers?.[z] ?? (z === 0 ? mapOf(s) : undefined)
  const at = (s, id) => s.units.find(u => u.id === id)
  const tile = (s, p) => atLayer(s, p.z)?.tiles[p.y]?.[p.x]
  const owns = (s, u) => s.phase === 'playing' && u?.side === s.side
  const active = (s, u) => owns(s, u) && !u.acted
  const time = s => (s.round - 1) % 4
  const base = (s, side) => mapOf(s).spawns.find(u => u.side === side && u.type === 'leader')
  const mission = s => mapOf(s).mission ?? ['villages', 'hold', 'commander'][s.chapter]
  const villageCount = (s, side) => Object.values(s.villages).filter(v => v === side).length
  const income = (s, side = s.side) => 3 + villageCount(s, side) * 3 + (s.eco ? MV.ecoIncome(s,side) : 0)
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
    if (!unit || info.cost === Infinity) return info
    if (!rank && unit.type) rank = stats(unit)
    const travel=rank?.mobility
    if(!travel)return info
    let cost=info.cost, transit=false
    if(code==='f')cost=travel.woods
    if(code==='h')cost=travel.hills
    if(code==='w'){
      const water=waterKind(s,x,y,z)
      if(travel.fly){
        cost=1
        transit=water==='lava'||travel.water==='soar'
      }else if(travel.water==='aquatic'&&water!=='lava')cost=1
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
      return { kind, to: pos(to), can }
    }
    return null
  }

  // Dijkstra with small integer buckets. A reverse search seeds several goals at
  // once and ignores occupants, so AI can plan beyond its current legal move.
  function routes(s, unit, goals, avoidTraffic=false) {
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
          if (blocked.has(id)) continue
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
  function sight(s,a,b) {
    const d=distance(a,b)
    if(!Number.isFinite(d)||!d)return false
    if(d===1)return true
    const rows=atLayer(s,a.z).tiles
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
  const inReach=(s,u,v,reach=stats(u).reach)=>distance(u,v)<=reach&&sight(s,u,v)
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

  function attackDamage(s, unit, attack) {
    const damage = time(s) === (unit.side ? 3 : 1) ? Math.round(attack.damage * 1.25) : attack.damage
    return damage + (MV.relicBonus?.(s, unit) ?? 0) + (unit.order==='charge'?2:0) + (MV.cityBonus?.(s,unit.side)?.damage??0)
  }
  const effects=(s,u)=>MV.skillEffects?.(s,u)??{guard:0,damage:0,accuracy:0,evade:0,list:[]}
  // Compress base terrain cover while keeping each point of equipment,
  // orders and natural affinity effective. The final hit roll has a floor.
  function evasion(s,u,mods=effects(s,u)){
    const base=terrain[tile(s,u)].defense
    const info=terrainInfo(s,u.x,u.y,u)
    return Math.max(0,Math.round(4+base*.36)+info.defense-base+mods.evade)
  }
  function weapon(s,unit,target,attack,off,def,d) {
    const base=attackDamage(s,unit,attack)
    const counter=MV.matchup(attack,target)
    const ground=MV.groundPower(unit,tile(s,unit))
    const falloff=(d-1)*12
    const fort=tile(s,target)==='k'?20:0
    const guard=def.guard+(MV.cityBonus?.(s,target.side)?.guard??0)+fort
    const multiplier=Math.max(35,100+counter+ground+off.damage-guard-falloff)
    const damage=Math.max(1,Math.round(base*multiplier/100))
    const evade=evasion(s,target,def)
    const accuracy=off.accuracy+(attack.magic?8:0)
    const chance=Math.max(60,Math.min(98,100-evade+accuracy))
    return {...attack,damage,chance,base,counter,ground,falloff,guard,fort,power:off.damage,evade,accuracy}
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
    return hits*attack.damage
  }
  function forecast(s, unit, enemy, attack) {
    const d=distance(unit,enemy)
    const off=effects(s,unit),def=effects(s,enemy)
    const attacker = weapon(s,unit,enemy,attack,off,def,d)
    let defender = null
    for (const counter of stats(enemy).attacks) {
      if (counter.range !== attack.range || counter.reach<d) continue
      const candidate = weapon(s,enemy,unit,counter,def,off,d)
      if (expected(candidate) > expected(defender)) defender = candidate
    }
    return { attacker, defender, distance:d }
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
  function fallen(s, target, events) {
    if (MV.revive?.(s, target, events)) return
    MV.dropGear?.(s, target)
    const index = s.units.indexOf(target)
    if (index >= 0) s.units.splice(index, 1)
    events.push({ kind: 'death', id: target.id, ...pos(target) })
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
  function fight(s, a, b, { attacker, defender }, events) {
    a.mp = 0
    a.acted = true
    const missed=new Set()
    function strike(from, target, attack) {
      const chance=missed.has(from)?followup(attack.chance):attack.chance
      const damage = roll(s) < chance ? Math.min(attack.damage, target.hp) : 0
      if(damage)missed.delete(from)
      else missed.add(from)
      target.hp -= damage
      events.push({ kind: 'strike', id: from.id, target: target.id, damage, chance, hp: target.hp, range: attack.range, ...pos(target) })
      if (!target.hp) {
        fallen(s, target, events)
        return true
      }
    }
    for (let i = 0; i < Math.max(attacker.strikes, defender?.strikes ?? 0); i++) {
      if (i < attacker.strikes && strike(a, b, attacker)) break
      if (defender && i < defender.strikes && strike(b, a, defender)) break
    }
    if (a.hp) a.xp = Math.min(stats(a).xp, a.xp + (b.hp ? 4 : 12))
    if (b.hp) b.xp = Math.min(stats(b).xp, b.xp + (a.hp ? 2 : 12))
    if (a.hp) MV.gainHeroXP?.(a, b.hp ? 8 : 18)
    if (b.hp) MV.gainHeroXP?.(b, a.hp ? 4 : 14)
  }

  function spawn(s, unit, reserve = false, events = []) {
    const { type, side, branch = 0, xp = 0 } = unit
    const inherited = !side && s.config?.book ? {perks: MV.legacy(s)} : {}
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
  function newGame(chapter = 0, seed = Date.now(), carry = [], inherit, config, lineage, difficulty=1) {
    if(config&&difficulty!==1)throw Error('Generated chapters use their own difficulty')
    const map = mapOf({chapter,config,lineage,difficulty:config?undefined:difficulty})
    const s = {
      chapter, round: 1, side: 0, nextId: 1, seed: seed >>> 0, rng: seed >>> 0,
      gold: [...map.gold], units: [], villages: {}, phase: 'playing', reason: '',
    }
    if(config){s.config={...config};s.generator=2}
    else if(chapter>0)s.atlas=2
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
    if(!map.rules||MV.battle(map))MV.initEconomy?.(s)
    if(config&&MV.battle(map))MV.initOrders?.(s)
    if(config?.book){MV.initMission(s);MV.endow(s)}
    MV.initWild?.(s)
    MV.initOperation?.(s)
    return s
  }

  const startClassic=(chapter=0,difficulty=1,seed=Date.now(),carry=[],bag)=>
    newGame(chapter,seed,carry,bag,undefined,undefined,difficulty)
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
  const recruitTypes = s => mapOf(s).armies?.[s.side] ?? (s.side ? mapOf(s).enemies ?? mapOf(s).recruits : mapOf(s).recruits)
  function recruitCells(s) {
    const leader = s.units.find(u => owns(s, u) && u.type === 'leader')
    if (!leader || tile(s, leader) !== 'k') return []
    return neighbors(leader.x, leader.y, leader.z).filter(p => tile(s, p) === 'c' && !s.units.some(u => same(u, p)))
  }
  function endTurn(s, events) {
    let next=s.side+1
    while(next<s.gold.length && s.config && MV.defeated(s,next)) next++
    if (next===s.gold.length) {
      next=0
      MV.chordTurn?.(s,events)
      if(s.resonance===2)return finish(s,'won','chord')
      if (controlsObjective(s)) return finish(s, 'won', mission(s))
      if (s.round >= mapOf(s).limit) {
        if (mission(s) === 'hold') return finish(s, 'won', 'hold')
        return finish(s, 'lost', 'timeout')
      }
      s.round++
    }
    s.side = next
    s.gold[s.side] += income(s)
    events.push({ kind: 'turn', round: s.round, side: s.side })
    if (s.side === 0) {
      for (const wave of mapOf(s).waves ?? []) {
        if (wave.round !== s.round) continue
        if(wave.requires!==undefined&&s.villages[key(mapOf(s).landmarks[wave.requires])]!==0)continue
        if(mission(s)==='eclipse'&&!s.units.some(u=>u.side&&u.type==='leader'))continue
        for (const reinforcement of wave.spawns) {
          if (s.config && MV.defeated(s,reinforcement.side)) continue
          if (s.units.some(u => same(u, reinforcement))) continue
          const unit = spawn(s, reinforcement, true, events)
          if (unit.hp) events.push({ kind: 'recruit', id: unit.id })
        }
      }
    }
    if (s.eco) MV.ecoTurn(s,events)
    if (s.commands) MV.commandTurn(s)
    MV.skillTurn?.(s)
    const army = s.units.filter(u => u.side === s.side)
    for (const unit of army) {
      const rank = stats(unit)
      unit.acted = false
      unit.mp = rank.mp
      let healing = tile(s,unit)==='v'?8:tile(s,unit)==='k'?5:0
      for (const ally of army) {
        if (distance(unit, ally) === 1) healing = Math.max(healing, stats(ally).heal)
      }
      const amount = Math.min(healing + (unit.perks?.healer??0)*3, rank.hp - unit.hp)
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
    MV.pickup?.(s, unit, events)
    if(mapOf(s).rules?.puzzle && !unit.side)MV.puzzleArrive(s,unit,events)
    if (mission(s) === 'hold' && s.side === 1 && same(unit, base(s, 0))) finish(s, 'lost', 'fort')
  }

  // Commands are validated before mutation, including before any random roll.
  function act(s, action) {
    if (s.phase !== 'playing' || !action) return null
    const unit = at(s, action.id)
    const events = []
    switch (action.kind) {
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
      case 'travel': {
        const link = portalAt(s, unit)
        if (!link?.can) return null
        events.push({ kind: 'travel', id: unit.id, from: pos(unit), to: link.to, portal: link.kind })
        Object.assign(unit, link.to)
        unit.mp = link.kind === 'cave' ? unit.mp - 1 : 0
        if (link.kind === 'rift') unit.acted = true
        arrive(s, unit, events)
        break
      }
      case 'attack': {
        const odds = preview(s, unit?.id, action.target, action.attack)
        if (!odds) return null
        fight(s, unit, at(s, action.target), odds, events)
        break
      }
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
        const price = stats(recruit).cost
        if (s.gold[s.side] < price) return null
        s.gold[s.side] -= price
        const created = spawn(s, recruit, true)
        events.push({ kind: 'recruit', id: created.id })
        break
      }
      case 'end':
        if(!s.side)MV.wildTurn?.(s,events)
        if(s.phase==='playing')endTurn(s, events)
        break
      default:
        return null
    }
    if (unit && events.some(e=>e.kind==='capture'||e.op==='occupy'||e.kind==='bound')) MV.gainHeroXP?.(unit,6)
    if(s.config?.book)MV.missionAfter(s,action,events)
    if(!s.config)MV.operationAfter?.(s,action,events)
    if(s.config && s.phase==='playing'){
      const {current,required}=progress(s)
      if(current===required)finish(s,'won','expedition')
    }
    if(s.phase==='won'&&MV.gainHeroXP)for(const u of s.units)MV.gainHeroXP(u,24)
    return events
  }

  // Give an exposed unit a risk penalty, especially if it is the commander.
  function combatScore(s, unit, foe, attack) {
    const { attacker, defender } = forecast(s, unit, foe, attack)
    const deal = expected(attacker)
    const take = expected(defender)
    const canFinish = attacker.strikes * attacker.damage >= foe.hp
    const defeat = canFinish ? Math.min(1, deal / foe.hp) : 0
    const danger = Math.min(1, take / unit.hp)
    return Math.min(deal, foe.hp) + defeat * 20 + (foe.type === 'leader' ? 22 : 0)
      - 0.55 * take - danger * (unit.type === 'leader' ? 45 : 9)
  }
  function ai(s, orders) {
    if (s.phase !== 'playing') return null
    const side = s.side
    const allies = s.units.filter(u => u.side === side)
    const enemies = s.units.filter(u => u.side !== side)
    const map = mapOf(s)
    const task = mission(s)
    const promoted = allies.find(promotable)
    if (promoted) return { kind: 'promote', id: promoted.id, branch: MV.heroPromotion?.(s,promoted,orders) ?? promoted.id % 2 + 1 }
    const hero=!side&&MV.heroAI?.(s,orders)
    if(hero)return hero
    const pact=MV.wildAI?.(s)
    if(pact)return pact
    if(s.eco){
      const work=MV.ecoAI(s)
      if(work)return work
    }
    if(s.config || orders){
      const plan=MV.ordersAI?.(s,orders,combatScore)
      if(plan)return plan
    }
    const skill=MV.skillAI?.(s)
    if(skill)return skill
    const cells = recruitCells(s)
    // Reserve strength varies by chapter. Leave room around a crowded keep.
    const cap = side ? map.enemyLimit ?? [4, 8, 11][s.chapter] ?? 11 : 15
    if (cells.length && enemies.length && allies.filter(u => !u.guard).length < cap) {
      const reserve=!side&&task==='foundry'&&MV.capitalLevel(s,0)<3?16:0
      const choices = recruitTypes(s).filter(type => stats({ type, side }).cost <= s.gold[side]-reserve)
      if (choices.length) {
        const type = choices[(s.round + allies.length) % choices.length]
        const goal = base(s, side ? 0 : 1) ?? enemies[0]
        cells.sort((a, b) => distance(a, goal) - distance(b, goal))
        return { kind: 'recruit', type, ...cells[0] }
      }
    }
    const operation=MV.operationAI?.(s)
    if(operation)return operation
    const flags=task==='beacons'?map.beacons:task==='foundry'?map.landmarks:[]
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
            if (unclaimed(p)) villages.push(p)
          }
        }
      }
    }
    let choice = { kind: 'end' }
    let best = -Infinity
    function consider(score, action) {
      if (score > best) { best = score; choice = action }
    }
    const attackingFort = side && task === 'hold'
    const fort = base(s, 0)
    const objectives = villages.length ? villages : attackingFort ? [fort] : enemies.filter(u => !u.guard)
    const costs = new Map()
    for (const unit of allies) {
      if (unit.acted) continue
      // Loot guardians defend their own room, never the far end of a portal.
      const nearby = enemies.filter(u => (u.z ?? 0) === (unit.z ?? 0) &&
        (!unit.guard || distance(unit.guard, u) <= 3))
      if (unit.guard && !nearby.length) continue
      const rank = stats(unit)
      const id = unit.id
      const link = portalAt(s, unit)
      const canMove = (unit.mp === rank.mp || link?.can) && unit.type !== 'leader' && !MV.operationReserved?.(s,unit)
      const destinations = canMove ? moves(s, id, true) : []
      if (attackingFort && destinations.some(p => same(p, fort))) return { kind: 'move', id, ...pos(fort) }
      const goals = unit.guard ? [] : objectives
      const movement = unit.type + ':' + unit.branch + ':' + rank.mp
      if (canMove && goals.length && !costs.has(movement)) costs.set(movement, routes(s, unit, goals))
      const field = costs.get(movement)
      const remaining = p => field?.get(key(p))?.cost ?? 10000
      // Never spend a turn shuttling between the two ends of one passage.
      if (canMove && link?.can && field?.has(key(link.to)) && remaining(unit) > remaining(link.to) &&
          !MV.defensePreview?.(s, unit, link.to)?.failed) {
        consider(25 + remaining(unit) - remaining(link.to), { kind: 'travel', id })
      }
      for (const p of [unit, ...destinations]) {
        const moving = p !== unit
        const move = { kind: 'move', id, ...pos(p) }
        const stationed = moving ? { ...unit, ...pos(p) } : unit
        const cover = terrainInfo(s, p.x, p.y, unit).defense
        const capture = tile(s, p) === 'v' && s.villages[key(p)] !== side
        const cost = moving ? MV.defensePreview?.(s, unit, p)?.damage ?? 0 : 0
        const objective = (capture ? (villages.some(v => same(p, v)) ? 90 : 16) : 0) - cost
        if (moving && goals.length) {
          const gain = remaining(unit) - remaining(p)
          if (gain > 0 || capture) consider(2 * gain + cover / 20 + objective, move)
        }
        for (const foe of nearby) {
          if (!inReach(s,p,foe,rank.reach)) continue
          for (const [index, attack] of rank.attacks.entries()) {
            if(distance(p,foe)>attack.reach)continue
            const score = combatScore(s, stationed, foe, attack)
            if (score < 0 && unit.type === 'leader') continue
            const action = { kind: 'attack', id, target: foe.id, attack: index }
            const screen=!side&&fort&&distance(foe,fort)<=stats(foe).reach+1?16:0
            consider(40 + score + cover / 10 + screen + objective + (moving ? 0 : 16), moving ? move : action)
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
    if (s.config!==undefined && (!s.config || Object.keys(s.config).length!==Object.keys(MV.scenario(s.config)).length))return false
    if(s.difficulty!==undefined&&(s.config||s.vintage||!integer(s.difficulty,0,2)))return false
    if(s.generator!==undefined&&(!s.config||s.generator!==2))return false
    const map = mapOf(s)
    const lastSide=map.gold.length-1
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
      if(!canStand(s,u,u))return false
      if (u.guard !== undefined && (!u.guard || !square(u.guard) || distance(u, u.guard) > 3)) return false
      const rank = stats(u)
      if (!integer(u.hp, 1, rank.hp) || !integer(u.mp, 0, rank.mp) || !integer(u.xp, 0, rank.xp)
          || (u.acted && u.mp) || (tile(s, u) === 'v' && s.villages[key(u)] !== u.side)) return false
      if (u.type === 'leader') leaders[u.side]++
      if (mission(s) === 'hold' && u.side && same(u, base(s, 0))) fortTaken = true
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
    return s.reason === 'leader' || s.reason === 'fort'
      || (s.reason === 'timeout' && mission(s) !== 'hold' && finalTurn && !controlsObjective(s))
  }

  Object.assign(MV, { atLayer, mapOf, villageKey: key, portalAt, progress, neighbors, distance, time, terrainInfo, moves, targets, preview, income, attackDamage,
    sight,inReach,evasion,expected,followup,canStand,waterKind,spawn,forecast,fight,defendSite,fallen,
    veterans, newGame, startClassic, retryClassic, recruitTypes, recruitCells, act, ai, valid, pursue, routes })
})()
