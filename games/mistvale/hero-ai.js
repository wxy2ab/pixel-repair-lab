// Autoplay makes exactly one normal command per call. Offers and previews are
// read-only: looking at the suggested order cannot commit a choice or roll RNG.
;(() => {
  'use strict'
  const M = globalThis.MV
  const managed = mode => mode === undefined || mode === 'assist' || mode === 'full'
  const reserved = (s, u) => s.mission?.carrier === u.id || M.missionReserved?.(s, u) || M.operationReserved?.(s, u)
  const healer = u => M.stats(u).heal > 0
  const peak = rank => Math.max(...rank.attacks.map(a => a.damage * a.strikes))
  // A temporary formation or borrowed healing equipment should not change
  // a permanent talent path. A promotion with innate healing can change it.
  function role(u) {
    const base = M.baseRank(u)
    return base.heal && base.role !== 'lord' ? 'mend' : base.role
  }

  // A promotion also changes the hero's aura, healing and movement even when
  // the normal attacks have been replaced by a bond.
  function heroPromotion(s, u, orders = {}) {
    if (s.side || !managed(orders.heroMode)) return
    const hero = M.heroInfo?.(u)
    if (!hero) return
    const support = !s.units.some(v => !v.side && v !== u && healer(v))
    const style = orders.style
    switch (u.type) {
      case 'leader': return support || style === 'warden' ? 2 : 1
      case 'ironwall': return style === 'raider' && u.hp * 2 > M.stats(u).hp ? 2 : 1
      case 'coral': return 1
      case 'rider': return style === 'explore' || style === 'raider' ? 1 : 2
      case 'runist': return support || style === 'warden' ? 2 : 1
      // Fast multi-hit promotions profit from extra damage per strike.
      case 'tempest':
      case 'thornbow': return style === 'raider' || M.stats(u).attacks[0].damage >= M.baseRank(u).attacks[0].damage + 3 ? 2 : 1
    }
    const protect = style === 'warden' || u.hp * 2 <= M.stats(u).hp
    const scout = style === 'explore' || style === 'settler'
    const score = branch => {
      const promoted = {...u,branch}
      const rank = M.stats(promoted), aura = M.auraOf?.(promoted)
      return peak(rank) * (style === 'raider' ? 1.2 : .7) + rank.reach * 2 +
        rank.hp * (protect ? .85 : .25) + rank.mp * (scout ? 6 : 1.5) +
        rank.heal * (support ? 3 : 1) + (aura ? aura.reach * aura.power * .3 : 0)
    }
    return score(1) >= score(2) ? 1 : 2
  }

  const valor = ['strength', 'force', 'onslaught']
  const agility = ['footwork', 'stride', 'farshot']
  const mystic = ['insight', 'focus', 'spring']
  function interests(u) {
    switch (role(u)) {
      case 'lord': return [...valor, ...mystic, ...agility]
      case 'line':
      case 'armor': return [...valor, ...agility, ...mystic]
      case 'spell':
      case 'mend': return [...mystic, ...agility, ...valor]
      default: return [...agility, ...valor, ...mystic]
    }
  }
  function growth(s, u, h) {
    if (h.level < 25 && h.xp >= h.nextXP) return { kind:'levelHero', id:u.id, method:'xp' }
    // Points are awarded at 23 and 43, two levels before a signature opens.
    if (!h.points || (h.points === 1 && [23,24,43,44].includes(h.level))) return
    const tree = M.heroTree(s, u).filter(n => !n.reason)
    const order = [h.id+'0', h.id+'1', ...interests(u)]
    if (u.hp * 2 <= M.stats(u).hp) order.unshift('strength')
    const next = order.map(id => tree.find(n => n.id === id))
      .find(n => n && !(n.effect.reach && M.stats(u).reach === 1))
    // Save a movement talent for after marching. Raising max movement now
    // would make the route planner mistake a fresh unit for a spent one.
    if (next && !(next.effect.mp && u.mp && u.type !== 'leader'))
      return { kind:'talent', id:u.id, talent:next.id }
  }

  // Compare attacks against actual targets with terrain, counters, auras,
  // hero bonuses and gear included. Never switch just to churn formations.
  function chooseBond(s, u, enemies, focus) {
    if (u.acted || u.hero?.bondRound === s.round || reserved(s, u)) return
    const nearby = enemies.filter(v => M.inReach(s, u, v, 6))
    if (!nearby.length) return
    // A reliable finishing spell does not justify spending the single
    // change of formation for this turn.
    if ((M.abilities?.(u) ?? u.learned)?.some(id => M.skills?.[id]?.kind === 'attack' &&
      nearby.some(v => v.gear!=='phoenix' && M.skillPreview?.(s,u.id,id,v.id)?.killChance >= .9))) return
    const rows = M.heroBonds(s, u)
    function value(row) {
      let best = 0
      for (const v of nearby) for (const a of row.attacks) {
        if (M.distance(u, v) > a.reach) continue
        // A flank can cancel a first strike. Forecast the entire exchange
        // rather than counting blows a defeated combatant cannot land.
        const odds = M.exchangeOdds(u, v, M.forecast(s, row.candidate, v, a))
        const target = v.type === 'leader' ? 14 : v.side === focus ? 5 : 0
        const weight = u.type === 'leader' || u.hp < 20 ? 1.4 : .65
        const score = odds.dealt + odds.kill * 13 + odds.enemyRevive * 5 + target -
          odds.taken * weight - odds.loss * (u.type === 'leader' ? 45 : 9) - odds.revive * 4
        best = Math.max(best, score)
      }
      return best
    }
    // A modest edge can decide a close fight. Ignore differences smaller
    // than one weak strike, otherwise honor the actual terrain and counters.
    let best = value(rows.find(r => r.active)) + 3, choice
    for (const row of rows) {
      if (row.reason) continue
      const score = value(row)
      if (score > best) {
        best = score
        choice = { kind:'bond', id:u.id, type:row.type, branch:row.branch }
      }
    }
    return choice
  }

  // Use the same priorities for goods brought in from a previous chapter
  // and for new orders. Never remove a player's existing equipment.
  const gear = [
    ['jetstream', ['bow','spell','wing','rider']],
    ['daystar', ['rider','blade','bow','wing','lord']],
    ['nightbloom', ['mend','spell','lord']],
    ['deepheart', ['armor','line','lord']],
    ['riftbrand', ['bow','rider','blade']], ['wardglass', ['mend','spell']],
    ['lionheart', ['armor','line','lord','blade','bow']],
    ['starveil', ['mend','spell']],
    ['sunlance', ['rider','wing','bow','blade','lord']],
    ['moonaegis', ['mend','spell','lord']],
    ['drakeplate', ['armor','line','lord']], ['starlamp', ['mend','spell']],
    ['cloudstep', ['wing','rider','blade','spell']], ['emberseal', ['bow','rider','wing','blade','spell']],
    ['mistorb', ['mend','spell']],
    ['oathblade', ['blade','line','armor','bow','wing','rider','lord']],
  ]
  const openSlot = (s, u) => !u.gear && !reserved(s,u)
  // Match the gear to its owner before issuing a craft or equip order.
  // Role and quality break close calls. A usable screen, advantageous duel
  // or a protected wounded neighbor can make a different wearer better.
  function gearChoice(s,heroes,eligible,canWear) {
    const choices=heroes.filter(({u}) => openSlot(s,u))
    let best=-Infinity,choice
    for (const [index,[item,preferred]] of gear.entries()) {
      if (!eligible(item)) continue
      for (const {u,h} of choices) {
        if (canWear && !canWear(s,u,item)) continue
        const priority=preferred.indexOf(role(u))
        const score=(priority<0 ? -5 : 7-priority)-index/2+(h.quality??0)*.6+
          (M.gearFit?.(s,u,item)??0)
        if(score>best){best=score;choice={kind:'equip',id:u.id,item}}
      }
    }
    return choice
  }
  function equipment(s, heroes) {
    if (!s.bag || !M.usable) return
    return gearChoice(s,heroes,item=>s.bag[item],M.usable)
  }
  // Preview the actual site returned by the build quote. Check the combined
  // price before starting, but issue only one order and recheck ownership,
  // quotas and prices next time (possibly on a later turn).
  function facility(s, type) {
    if (M.economy.has(s,0,type)) return { view:s }
    const build = {kind:'economy',op:'build',type}
    const quote = M.economy.quote(s,build)
    if (!quote) return
    const sites = [...s.eco.sites]
    sites[quote.index] = quote.site
    return { view:{...s,eco:{...s.eco,sites}}, build, cost:quote.cost }
  }
  function armory(s, heroes, surplus, reserve) {
    if (!s.bag || !M.usable || M.townBlocked(s,'craft') || M.townCounts(s).craft) return
    const recipients = heroes.filter(({u}) => openSlot(s,u))
    if (!recipients.length) return
    const site = facility(s,'armory')
    if (!site) return
    const choice=gearChoice(s,recipients,type=>{
      if (!M.items[type]?.heroOnly || M.economy.recipes[type]?.need !== 'armory' || s.bag[type]) return false
      const craft = {kind:'economy',op:'craft',type}
      const quote = M.economy.quote(site.view,craft)
      return !!quote && surplus(quote.cost,reserve,site.cost)
    })
    if(choice)return site.build ?? {kind:'economy',op:'craft',type:choice.item}
  }
  function lessons(u) {
    switch (role(u)) {
      case 'lord': return ['skybolt','swiftshot','cinderfall','sunmantle','ashbind']
      case 'armor':
      case 'line': return ['earthshaker','impact','shieldcrack','battlecry','sunmantle']
      case 'bow': return ['mirage','swiftshot','starpath','moonmist','feint']
      case 'mend': return ['sunmantle','starpath','eclipse','skybolt','cinderfall','ashbind']
      case 'spell': return ['eclipse','skybolt','impact','cinderfall','ashbind']
      default: return ['swiftshot','impact','feint','shieldcrack','mirage','battlecry','sidestep']
    }
  }
  // Keep the first lesson useful without a partner. Spend a second slot on
  // the current opposition or the team's strongest weapons, including bonds.
  function counters(s, u, army, foes, style) {
    if (!M.combatProfile || !u.learned?.length) return []
    const local = foes.filter(v => v.z === u.z)
    if (!local.length) return []
    const strongest = unit => M.stats(unit).attacks.reduce((a,b) =>
      a.damage*a.strikes >= b.damage*b.strikes ? a : b)
    const partners = army.filter(v => v !== u && v.z === u.z)
    const profiles = local.map(v => M.combatProfile(s,v))
    const answers = []
    // At the armor cap an armor-piercing hit can beat a regular spell.
    if (profiles.some(p => p.physicalDefense >= 40 && p.magicDefense >= 35))
      answers.push(...(M.stats(u).reach > 1 ? ['soulshard','piercingtip'] : ['piercingtip','soulshard']))
    if (profiles.some(p => p.crit >= 22 || p.magicCrit >= 22)) answers.push('dimlight')
    if (partners.length) {
      const magical = partners.filter(v => strongest(v).magic).length
      const type = magical*2 > partners.length ? 'magic' : 'physical'
      const armor = profiles.filter(p => p[type+'Defense'] >= 25).length
      if (armor*3 >= local.length) answers.push(type === 'magic' ? 'runesplit' : 'leverage')
      const incoming = local.filter(v => strongest(v).magic).length
      if (style === 'warden' || healer(u)) {
        if (incoming*3 >= local.length*2) answers.push('spellguard')
        if (incoming*3 <= local.length) answers.push('ironlayers')
      }
      if (style === 'raider' || healer(u)) {
        if (partners.some(v => M.combatProfile(s,v).critSpecialist)) answers.push('deadeye')
        if (magical*3 >= partners.length*2) answers.push('manaflow')
        else if (magical*3 <= partners.length) answers.push('whetstone')
        else answers.push('farcall')
      }
    }
    const known = new Set(M.abilities(u).map(id => M.skills[id].group))
    return answers.filter(id => M.skills[id].kind === 'attack' || !known.has(M.skills[id].group))
  }
  // Estimate how often each specialty can matter. Build this picture once
  // per hiring decision, without spawning or pathfinding for every offer.
  function specialtyFit(s, army, ranks, foes, lord, style, danger, terrain) {
    const map = M.mapOf(s)
    const local = foes.filter(v => v.z === lord.z)
    const rivals = local.length ? local : foes
    const enemy = rivals.map(M.stats)
    const front = r => r.role === 'line' || r.role === 'armor'
    const clustered = (u, i, group) => group.some(v => v.side === u.side && M.distance(u,v) === 1)
    const share = (group, predicate) => group.filter(predicate).length / group.length
    const together = share(rivals, clustered)
    const guard = ranks.some(front), ranged = ranks.some(r => r.reach >= 2)
    const healer = ranks.some(r => r.heal > 0)
    const line = enemy.some(front)
    const magic = enemy.some(r => r.attacks.some(a => a.magic))
    const missiles = enemy.some(r => r.attacks.some(a => !a.magic && a.reach >= 2))
    function skills(units) {
      const available = new Set()
      for (const u of units) for (const id of M.abilities(u)) {
        const skill = M.skills[id]
        available.add(skill.kind)
        available.add(skill.group)
        if (skill.cleanse) available.add('cleanse')
      }
      return available
    }
    const ownSkills = skills(army), enemySkills = skills(rivals)
    const status = (units,kind) => units.some(u => u.effects?.length &&
      M.skillEffects(s,u).list.some(e => e.kind === kind))
    const debuff = ownSkills.has('debuff') || status(rivals,'debuff')
    const marked = status(army,'debuff')
    const wounded = (u,i) => 2*u.hp <= ranks[i].hp
    const hold = danger || style === 'warden' || map.mission === 'hold' || map.quest?.kind === 'hold'
    const travel = style === 'explore' || map.rules?.puzzle || ['escort','visit'].includes(map.quest?.kind) ||
      ['courier','chord','beacons','cipher','eclipse'].includes(map.mission)
    const city = style === 'settler' || map.rules?.city || map.mission === 'foundry'||map.works||s.campaign==='tide'&&[5,8,11].includes(s.chapter)
    const assault = map.mission === 'commander' || map.rules?.victory === 'leaders'
    const cover = (code, fraction = .25) => Math.min(1, terrain(code)/fraction)
    const woods = cover('f'), hills = cover('h'), water = lord.z === 1 ? 0 : cover('w')
    const bank = Math.max(water,cover('b',.04))
    const occupied = codes => rivals.some(v => codes.includes(M.atLayer(s,v.z).tiles[v.y][v.x]))
    const melee = ranks.filter(r => r.attacks.some(a => a.range === 'melee')).length
    const weak = share(ranks, r => rivals.some(v => r.attacks.every(a => M.matchup(a,v)<0)))
    const hostileFort = Object.values(s.eco.forts ?? {}).some(f => f.side !== 0)
    const guardians = M.wildUnits?.(s).some(v => v.z === lord.z)
    const gate = map.portals?.some(p => p.kind === 'wind' || p.kind === 'rift')
    return {
      // Field rules depend on who can set up a flank, screen or counter.
      odan: together * (hold ? 6 : 4), korm: guard ? 4 : 0,
      feye: 6*woods, velan: line ? 6*together : 0,
      mira: 5*bank, sol: 4*together,
      lark: 5*(1-together)*cover('.',.4), saven: rivals.some((v,i) => 2*v.hp <= enemy[i].hp) ? 6 : 0,
      ves: enemy.some(r => r.role === 'armor') && ranks.some(r => r.attacks.some(a => !a.magic)) ? 5 : 0,
      bran: hold ? 5 : 2*bank, redon: 6*weak,
      ryn: guard ? 4 : 0, alen: army.some(wounded) ? 5 : hold ? 3 : 0,
      lyra: assault && occupied('kcv') ? 6 : occupied('kcv') ? 3 : 0,
      syl: 5*woods, ivny: M.time(s) >= 2 ? 5 : 1,
      ilia: missiles ? 6*woods : 0, cael: melee >= 2 ? 4 : 0, tavi: healer && hold ? 5 : 0,
      durn: line && melee ? 4 : 0, berko: lord.z === 1 || occupied('h') ? 6 : 5*hills,
      briga: guard && magic ? 6 : 0,
      naro: 5*water, heisa: occupied('wb') ? 6 : bank*2,
      neva: debuff ? 4 : 0, toru: missiles && army.length >= 3 ? 4 : 0, lotu: 5*(1-together),
      kiri: ranged ? 4 : 0, aela: melee >= 2 ? 3 : 0,
      orik: 5*together, yalna: ranged ? 4*share(rivals,(v,i) => v.hp === enemy[i].hp) : 0,
      // Prefer an art with a live target, a setup ally or a missing answer.
      sethi: status(rivals,'buff') ? 6 : enemySkills.has('buff') ? 4 : 0,
      enno: healer && army.some(wounded) ? 6 : 1,
      nalia: army.some((u,i) => wounded(u,i) && clustered(u,i,army)) ? 6 : 3*share(army,clustered),
      loven: (hold ? 6 : 4)*together, fiora: travel ? 6 : 0, tamu: debuff ? 5 : 0,
      herro: guard && !ownSkills.has('buff-guard') ? 5 : hold ? 3 : 0,
      reesha: marked ? 6 : enemySkills.has('debuff') ? 4 : 0,
      kolan: together * (ownSkills.has('attack') ? 4 : 6),
      corven: enemy.some(r => r.mobility.fly) ? 6 : 0,
      // Logistics specialists need a route, a recruit or an income source.
      sira: 6*Math.max(woods*share(ranks,r => r.mobility.woods>1),hills*share(ranks,r => r.mobility.hills>1)),
      garr: hostileFort ? 6 : 0, maeli: marked ? 6 : enemySkills.has('debuff') && !ownSkills.has('cleanse') ? 4 : 0,
      vein: 6*share(army,u => !u.hero && u !== lord && !u.branch),
      haro: gate && travel ? 6 : 0,
      nemi: 6*water*share(ranks,r => !r.mobility.fly && r.mobility.water !== 'aquatic'),
      vora: s.eco.owners.includes(0) ? city ? 6 : 3 : 0,
      yuno: city || map.mission === 'villages' ? 5 : Object.values(s.villages).includes(0) ? 2 : 0,
      tess: guardians ? travel ? 5 : 2 : 0,
    }
  }
  // Offers are generated per chapter. First exclude unaffordable candidates,
  // then compare the actual rolls against gaps in this particular army.
  function selectRecruit(s, offers, army, foes, lord, style, danger, funds) {
    if (offers.length < 2) return offers[0]
    const ranks = army.map(M.stats)
    const magic = r => r.attacks.some(a => a.magic)
    const needHealer = !ranks.some(r => r.heal > 0)
    const needRange = !ranks.some(r => r.reach >= 3)
    const needMagic = !ranks.some(magic)
    const deployed = new Set(army.map(u => u.type))
    // A slow army can lose a distant siege on the clock. Seek one fast
    // escort for the crossing, then return to filling normal combat roles.
    const map = M.mapOf(s), fastFlier = r => r.mobility.fly && r.mp >= 7
    const fastest = Math.max(...ranks.map(r => r.mp))
    const siege = map.mission === 'commander' || map.rules?.victory === 'leaders'
    const distant = siege && foes.some(v => v.type === 'leader' && v.z === lord.z && M.distance(v,lord) > 3*fastest)
    const escort = map.mission === 'courier' || map.quest?.kind === 'escort'
    const needScout = !danger && (distant || escort) && !ranks.some(fastFlier)
    const tiles = M.atLayer(s,lord.z).tiles.join('')
    const counts = {}
    for (const code of tiles) counts[code] = (counts[code] ?? 0) + 1
    const terrain = code => (counts[code] ?? 0) / tiles.length
    const islands = terrain('w') > .25, woods = terrain('f') > .35, hills = terrain('h') > .35
    const specialty = specialtyFit(s,army,ranks,foes,lord,style,danger,terrain)
    const counters = new Map()
    let best = -Infinity, pick
    for (const offer of offers) {
      const r = offer.rank ?? M.stats(M.twilightUnit(s,{type:offer.type,side:0}))
      const travel = r.mobility
      const ranged = r.reach >= 3, mobile = fastFlier(r)
      const guard = r.role === 'armor' || r.role === 'line'
      // Damage, extra strikes, healing and movement already include perks.
      // Count only the remaining benefits separately.
      let score = (offer.quality ?? 0) * 2 + peak(r) * .35 + r.hp * .12 +
        r.mp * .6 + r.reach + (r.evade ?? 0) * .1 + (specialty[offer.id] ?? 0)
      for (const {effect} of offer.perks ?? []) {
        score += (effect.guard ?? 0) * .2 + (effect.accuracy ?? 0) * .15 +
          (effect.power ?? 0) + (effect.xp ?? 0) * .05 + (effect.slots ?? 0) * .5 +
          (effect.regen ?? 0) * .5 + (effect.drain ?? 0) * .2
      }
      if (deployed.has(offer.type)) score -= 5
      if (Math.max(...Object.values(offer.traits)) >= 7) score += 2
      if (needHealer && r.heal) score += 20 + r.heal * 1.5
      if (needRange && ranged) score += 8
      if (needMagic && magic(r)) score += 6
      if (needScout) score += 1.5*r.mp + (mobile ? 2 : 0)
      if (danger || style === 'warden') score += r.hp * .4 + (guard ? 15 : 0)
      if (style === 'explore') score += r.mp * 2 + (mobile ? 14 : 0)
      if (style === 'raider') score += peak(r) * .35 + (ranged ? 15 : 0)
      if (style === 'mystic' && magic(r)) score += 14
      if (style === 'settler') score += r.mp - offer.cost.gold * .5
      if (islands) {
        // On scarce landing hexes a ranged unit that can end its turn on
        // water can cover a port without blocking the capturing unit.
        const afloat = lord.z !== 1 && ['aquatic','hover'].includes(travel.water)
        if (travel.fly) score += 12
        else if (afloat) score += 8
        if (afloat && r.reach > 1) score += 8
      }
      if (woods) score += (2 - travel.woods) * 5
      if (hills) score += (2 - travel.hills) * 5
      // Counter the actual enemy formations, without letting one uncommon
      // target outweigh the rest of the deployment.
      if (!counters.has(offer.type)) counters.set(offer.type,
        foes.reduce((sum,v) => sum + Math.max(...r.attacks.map(a => M.matchup(a,v))),0) / (5 * foes.length))
      score += counters.get(offer.type)
      for (const [key,n] of Object.entries(offer.cost)) score -= (key === 'gold' ? 8 : 2) * n / Math.max(1,funds[key])
      if (score > best) { best = score; pick = offer }
    }
    return pick
  }
  function investment(s, army, heroes, foes, style) {
    if (!s.eco || !M.studyList || !M.affinities || !M.townCounts || !foes.length) return
    const { mission, rules, quest, front } = M.mapOf(s)
    // Finish mandatory construction before discretionary spending, including
    // the shared town action that might be needed to finish the project.
    if (mission === 'foundry' && !M.foundryBuilt(s)) return
    if (s.campaign==='tide'&&[5,8,10,11].includes(s.chapter)&&!M.tideFunded(s)) return
    if (s.quest&&M.mapOf(s).works&&!M.bookFunded(s))return
    if (rules?.city && (M.ecoCount(s) < rules.buildings || (s.eco.projects && M.projectLevel(s) < 3))) return
    if ((mission === 'chord' && army.length < 3) || (quest?.kind === 'hold' && army.length < 2)) return
    const lord = army.find(u => u.type === 'leader')
    if (!lord) return
    const danger = foes.some(v => M.distance(v, lord) <= M.stats(v).reach + 1)
    const gold = s.gold[0], troops = army.filter(u => !u.guard).length
    const minCost = Math.min(...M.recruitTypes(s).map(type => M.stats(M.twilightUnit(s,{type, side:0})).cost))
    const holdPosts = mission === 'chord' || mission === 'beacons' || mission === 'villages'
    const reserve = danger || holdPosts || troops < 6 ? minCost : 6
    const funds = {...M.ecoStock(s),gold}
    const surplus = (cost, keep, construction = {}) => Object.keys(funds).every(key => {
      const buffer = key === 'gold' ? keep : key === 'wood' || key === 'stone' ? 3 :
        key === 'metal' && front === 'foundry' ? 2 : 0
      return funds[key] >= buffer + (cost[key] ?? 0) + (construction[key] ?? 0)
    })
    const canTrain = gold >= reserve + 3 && !M.townBlocked(s,'train') &&
      M.townCounts(s).train < (gold >= 60 ? 2 : 1)
    // Prioritize a veteran's expensive dual-cost level before hiring a new
    // hero who could use up the last crystals.
    if (canTrain) for (const {u,h} of heroes) {
      if (h.level < 25 || !h.nextXP || h.xp < h.nextXP) continue
      const next = M.heroUpgrade(s, u)
      if (next.methods.some(m => !m.reason) && surplus(next.cost,reserve))
        return { kind:'levelHero', id:u.id, method:'both' }
    }
    // A returning hero starts ready. A fresh recruit is already marked as
    // spent, so the army can hire a companion but won't buy two on turn one.
    const hired = s.hired?.length ?? 0
    const returning = s.round === 1 && heroes.some(({u}) => u !== lord && !u.acted)
    const hall = hired < 2 && (!hired || returning || s.round >= 3) &&
      troops < (s.config ? 13 : 15) && M.recruitCells(s).length && facility(s,'hall')
    if (hall) {
      const offers = M.heroOffers(hall.view).filter(o =>
        !o.reason && surplus(o.cost, hired || holdPosts ? reserve : 0,hall.cost))
      const recruit = selectRecruit(s,offers,army,foes,lord,style,danger,funds)
      if (recruit) return hall.build ?? { kind:'hireHero', hero:recruit.id }
    }
    // First cover the squad's basics. Save later slots for advanced courses
    // unlocked by permanent traits, leaving room for manual specialization.
    const advanced = M.economy.has(s, 0, 'sanctum', 0, 5)
    const available = canTrain ? heroes.filter(({u,h}) => !reserved(s,u) &&
      (u.learned?.length ?? 0) < 2 + Number(h.level >= 25) + Number(h.level >= 45) + Number(advanced)) : []
    available.sort((a,b) => (a.u.learned?.length ?? 0) - (b.u.learned?.length ?? 0) || Number(a.u.type==='leader') - Number(b.u.type==='leader'))
    for (const {u,h} of available) {
      const choices = M.studyList(s, u).filter(k => !k.reason && surplus(k.cost,reserve))
      const plan = (u.learned?.length ?? 0) < 2 ?
        [...counters(s,u,army,foes,style),...lessons(u)] : ['eclipse','earthshaker','mirage']
      if (advanced) {
        const spells = healer(u) ? ['tidalsanctuary','gravecurse','windwell','valorchant','cometfall'] :
          ['gravecurse','cometfall','tidalsanctuary','valorchant','windwell']
        const spell = spells.find(id => choices.some(k => k.id === id))
        if (spell) return { kind:'learn', id:u.id, skill:spell }
      }
      const skill = plan.find(id => choices.some(k => k.id === id))
      if (skill) return { kind:'learn', id:u.id, skill }
    }
    const forge = gold >= reserve + 6 && armory(s,heroes,surplus,reserve)
    if (forge) return forge
    if (!canTrain) return
    for (const {u,h} of heroes) {
      if (h.level >= 25) continue
      const next = M.heroUpgrade(s,u)
      if (next.methods.some(m => m.id === 'resources' && !m.reason) && surplus(next.cost,reserve))
        return { kind:'levelHero', id:u.id, method:'resources' }
    }
  }

  function heroAI(s, orders = {}) {
    if (s.phase !== 'playing' || s.side || !managed(orders.heroMode) || !M.heroInfo) return null
    const army = s.units.filter(u => !u.side && u.hp > 0)
    const heroes = army.filter(u => u.hero || u.type === 'leader').map(u => ({ u, h:M.heroInfo(u) }))
    if (!heroes.length) return null
    for (const {u,h} of heroes) {
      const action = growth(s,u,h)
      if (action) return action
    }
    const foes = s.units.filter(u => u.side && u.hp > 0 && (!s.fog || M.explored(s,u)))
    if (orders.heroMode === 'full') {
      const action = equipment(s,heroes) || investment(s,army,heroes,foes,orders.style)
      if (action) return action
    }
    for (const {u} of heroes) {
      const action = chooseBond(s,u,foes,orders.focus)
      if (action) return action
    }
    return null
  }
  Object.assign(M, {heroAI, heroPromotion})
})()
