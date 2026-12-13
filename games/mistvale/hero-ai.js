// Autoplay makes exactly one normal command per call. Offers and previews are
// read-only: looking at the suggested order cannot commit a choice or roll RNG.
;(() => {
  'use strict'
  const M = globalThis.MV
  const managed = mode => mode === undefined || mode === 'assist' || mode === 'full'
  const reserved = (s, u) => s.mission?.carrier === u.id || M.missionReserved?.(s, u) || M.operationReserved?.(s, u)
  const healer = u => M.stats(u).heal > 0

  // A promotion also changes the hero's aura, healing and movement even when
  // the normal attacks have been replaced by a bond.
  function heroPromotion(s, u, orders = {}) {
    if (s.side || !managed(orders.heroMode)) return
    const hero = M.heroInfo?.(u)
    if (!hero) return
    const support = !s.units.some(v => !v.side && v !== u && healer(v))
    const style = orders.style
    switch (hero.id) {
      case 'regent': return support || style === 'warden' ? 2 : 1
      case 'odan': return style === 'raider' && u.hp * 2 > M.stats(u).hp ? 2 : 1
      case 'mira': return 1
      case 'lark': return style === 'explore' || style === 'raider' ? 1 : 2
      case 'ves': return support || style === 'warden' ? 2 : 1
      // Fast multi-hit promotions profit from extra damage per strike.
      case 'sol':
      case 'feye': return style === 'raider' || M.stats(u).attacks[0].damage >= M.baseRank(u).attacks[0].damage + 3 ? 2 : 1
    }
  }

  const valor = ['strength', 'force', 'onslaught']
  const agility = ['footwork', 'stride', 'farshot']
  const mystic = ['insight', 'focus', 'spring']
  const interests = {
    regent: [...valor, ...mystic, ...agility],
    odan: [...valor, ...agility, ...mystic],
    feye: [...agility, ...valor, ...mystic],
    mira: [...mystic, ...agility, ...valor],
    sol: [...mystic, ...agility, ...valor],
    lark: [...agility, ...valor, ...mystic],
    ves: [...mystic, ...valor, ...agility],
  }
  function growth(s, u, h) {
    if (h.level < 25 && h.xp >= h.nextXP) return { kind:'levelHero', id:u.id, method:'xp' }
    // Points are awarded at 23 and 43, two levels before a signature opens.
    if (!h.points || (h.points === 1 && [23,24,43,44].includes(h.level))) return
    const tree = M.heroTree(s, u).filter(n => !n.reason)
    const order = [h.id+'0', h.id+'1', ...interests[h.id]]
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
    // A guaranteed finishing spell does not justify spending the single
    // change of formation for this turn.
    if (u.learned?.some(id => M.skills?.[id]?.kind === 'attack' &&
      nearby.some(v => M.skillPreview?.(s,u.id,id,v.id)?.damage === v.hp))) return
    const rows = M.heroBonds(s, u)
    function value(row) {
      let best = 0
      for (const v of nearby) for (const a of row.attacks) {
        if (M.distance(u, v) > a.reach) continue
        const {attacker, defender} = M.forecast(s, u, v, a)
        const hit = M.expected(attacker), risk = M.expected(defender)
        const target = v.type === 'leader' ? 14 : v.side === focus ? 5 : 0
        const weight = u.type === 'leader' || u.hp < 20 ? 1.4 : .65
        const score = Math.min(hit, v.hp) + (hit >= v.hp ? 13 : 0) + target - risk * weight
        best = Math.max(best, score)
      }
      return best
    }
    let best = value(rows.find(r => r.active)) + 5, choice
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
    ['lionheart', ['odan','regent','feye']],
    ['starveil', ['mira','sol','ves']],
    ['sunlance', ['lark','feye','regent']],
    ['moonaegis', ['mira','ves','regent']],
    ['drakeplate', ['odan','regent']], ['starlamp', ['mira','ves']],
    ['cloudstep', ['lark','sol']], ['emberseal', ['feye','lark','ves']],
    ['mistorb', ['mira','ves','sol']],
    ['oathblade', ['regent','odan','feye','lark']],
  ]
  const openSlot = (s, u) => !u.gear && !reserved(s,u)
  function equipment(s, heroes) {
    if (!s.bag || !M.usable) return
    let fallback
    for (const [item, preferred] of gear) {
      if (!s.bag[item]) continue
      const choices = heroes.filter(({u}) => openSlot(s,u) && M.usable(s,u,item))
      const wearer = preferred.map(id => choices.find(({h}) => id === h.id)).find(Boolean)
      if (wearer) return {kind:'equip', id:wearer.u.id, item}
      if (choices.length) fallback ??= {kind:'equip',id:choices[0].u.id,item}
    }
    return fallback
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
    let fallback
    for (const [type, preferred] of gear) {
      if (!M.items[type]?.heroOnly || M.economy.recipes[type]?.need !== 'armory' || s.bag[type]) continue
      const craft = {kind:'economy',op:'craft',type}
      const quote = M.economy.quote(site.view,craft)
      if (!quote || !surplus(quote.cost,reserve,site.cost)) continue
      const action = site.build ?? craft
      if (recipients.some(({h}) => preferred.includes(h.id))) return action
      fallback ??= action
    }
    return fallback
  }
  const lessons = {
    regent: ['skybolt','swiftshot','cinderfall','sunmantle','ashbind'],
    odan: ['earthshaker','impact','shieldcrack','battlecry'],
    feye: ['mirage','swiftshot','starpath','moonmist'],
    mira: ['sunmantle','starpath','eclipse','skybolt','cinderfall'],
    sol: ['eclipse','skybolt','cinderfall','ashbind'],
    lark: ['swiftshot','impact','feint','shieldcrack'],
    ves: ['eclipse','skybolt','impact','ashbind'],
  }
  function investment(s, army, heroes, foes, style) {
    if (!s.eco || !M.studyList || !M.affinities || !M.townCounts || !foes.length) return
    const { mission, rules, quest } = M.mapOf(s)
    // Finish mandatory construction before discretionary spending, including
    // the shared town action that might be needed to finish the project.
    if (mission === 'foundry' && (M.ecoCount(s) < 3 || M.capitalLevel(s,0) < 3)) return
    if (rules?.city && (M.ecoCount(s) < rules.buildings || (s.eco.projects && M.projectLevel(s) < 3))) return
    if ((mission === 'chord' && army.length < 3) || (quest?.kind === 'hold' && army.length < 2)) return
    const lord = army.find(u => u.type === 'leader')
    if (!lord) return
    const danger = foes.some(v => M.distance(v, lord) <= M.stats(v).reach + 1)
    const gold = s.gold[0], troops = army.filter(u => !u.guard).length
    const minCost = Math.min(...M.recruitTypes(s).map(type => M.stats({type, side:0}).cost))
    const holdPosts = mission === 'chord' || mission === 'beacons' || mission === 'villages'
    const reserve = danger || holdPosts || troops < 6 ? minCost : 6
    const funds = {...M.ecoStock(s),gold}
    const surplus = (cost, keep, construction = {}) => Object.keys(funds).every(key => {
      const buffer = key === 'gold' ? keep : key === 'wood' || key === 'stone' ? 3 : 0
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
      const needHealer = !army.some(healer)
      const terrain = M.atLayer(s,lord.z).tiles.join('')
      const water = terrain.split('w').length - 1 > terrain.length / 4
      const preference = [
        danger && 'odan', needHealer && 'mira',
        style === 'warden' && 'odan', style === 'explore' && 'lark', style === 'raider' && 'feye',
        water && 'sol', water && lord.z !== 1 && 'mira',
        !army.some(v => M.stats(v).reach >= 3) && 'feye',
        !army.some(v => M.stats(v).attacks.some(a => a.magic)) && 'sol',
        'feye','sol','ves','odan','mira','lark',
      ]
      const offers = M.heroOffers(hall.view).filter(o =>
        !o.reason && surplus(o.cost, hired || holdPosts ? reserve : 0,hall.cost))
      const hero = preference.find(id => offers.some(o => o.id === id))
      if (hero) return hall.build ?? { kind:'hireHero', hero }
    }
    // First cover the squad's basics. Save later slots for advanced courses
    // unlocked by permanent traits, leaving room for manual specialization.
    const available = canTrain ? heroes.filter(({u,h}) => !reserved(s,u) &&
      (u.learned?.length ?? 0) < 2 + Number(h.level >= 25) + Number(h.level >= 45)) : []
    available.sort((a,b) => (a.u.learned?.length ?? 0) - (b.u.learned?.length ?? 0) || Number(a.u.type==='leader') - Number(b.u.type==='leader'))
    for (const {u,h} of available) {
      const choices = M.studyList(s, u).filter(k => !k.reason && surplus(k.cost,reserve))
      const plan = (u.learned?.length ?? 0) < 2 ? lessons[h.id] : ['eclipse','earthshaker','mirage']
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
    const foes = s.units.filter(u => u.side && u.hp > 0)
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
