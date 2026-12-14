// Learned abilities share targeting, effect groups and actions with innate
// abilities. A sanctum unlocks study, but casting never requires the building.
;(() => {
  'use strict'
  const M = globalThis.MV
  const text = (zh, en) => ({ zh, en })
  const traits = {
    leader: [4,4,4], infantry: [5,3,1], archer: [2,5,2],
    priest: [1,3,5], rider: [4,4,1], mage: [1,2,5],
    groveblade: [3,5,2], thornbow: [2,5,3], dryad: [2,3,5], stag: [4,4,2],
    ironwall: [5,1,3], runist: [3,1,5], miner: [4,3,2], smith: [4,2,4],
    tidelance: [4,3,3], coral: [2,3,5], siren: [1,4,5], turtle: [5,1,3],
    falcon: [2,5,2], tempest: [2,4,5], sunwing: [1,4,5], gryphon: [5,4,1],
    outrider: [3,5,1], lamplancer: [4,2,4], wispwing: [1,5,4], gravepike: [5,2,3],
    briarbow: [3,5,2], rootcaller: [3,3,5], boltguard: [5,3,1], cinderseer: [3,2,5],
    reefbow: [3,4,3], foamrider: [4,5,1], skybow: [2,5,3], windward: [5,3,2],
    briarhart: [3,4,4], slagboar: [5,3,1], mistlynx: [2,5,3],
    tidewyrm: [4,2,4], glowmoth: [1,4,5], stormrook: [3,5,3],
    mossbuck: [5,3,1], shadefox: [2,5,4], shellback: [5,1,3],
    emberlizard: [3,2,5], lanternbee: [1,5,4], galeowl: [2,5,3],
    prismguard: [5,1,4], shardling: [1,3,5], capwarden: [4,2,4],
    sporeling: [1,3,5], duneserpent: [3,5,2], sunscarab: [4,4,2],
  }
  const attributes = {
    might: text('力量','Might'), agility: text('敏捷','Agility'), spirit: text('精神','Spirit'),
  }
  function affinities(u) {
    const [might, agility, spirit] = traits[u.type] ?? [0,0,0]
    const bonus = M.heroInfo?.(u)?.stats
    return { might: might + (bonus?.might ?? 0), agility: agility + (bonus?.agility ?? 0),
      spirit: spirit + (bonus?.spirit ?? 0) }
  }
  const studySlots = u => M.heroInfo?.(u)?.slots ?? 2
  const catalog = new Map(), advancedStudies = []
  function course(id, zh, en, school, reach, stat, power, need, cost, options = {}) {
    const kind = options.kind ?? (stat === 'hp' ? 'attack' : power < 0 ? 'debuff' : 'buff')
    const list = lang => Object.entries(need).map(([key,n]) => attributes[key][lang] + ' ≥ ' + n).join(' · ')
    const skill = { id, name: text(zh,en), school, kind, enemy: kind === 'attack' || kind === 'debuff', reach,
      stat, power, need, cost, requirement: text(list('zh'),list('en')),
      duration: kind === 'buff' ? 2 : kind === 'debuff' ? 1 : 0, group: kind + '-' + stat }
    if (kind === 'attack') skill.damageType = options.damageType ?? (school === 'magic' ? 'magic' : 'physical')
    if (options.level) {
      const { level, branch = 0, race, spCost, cleanse } = options
      skill.sanctum = { id, name: skill.name, branch, level, ...(race === undefined ? {} : { race }) }
      advancedStudies.push(skill.sanctum)
      skill.spCost = spCost
      if (cleanse) skill.cleanse = true
    } else if (Object.values(need).some(n => n >= 7)) skill.spCost = 4
    M.registerSkill(skill)
    catalog.set(id, skill)
  }
  course('sunmantle','日晕护幕','Sun mantle','magic', 2,'guard',28,{spirit:3},{gold:5,stone:2,crystal:1})
  course('starpath','星轨','Star path','magic', 3,'accuracy',18,{spirit:3,agility:3},{gold:5,gem:1,wood:2})
  course('ashbind','灰烬缚印','Ash binding','magic', 2,'damage',-28,{spirit:4},{gold:6,gem:1,stone:2})
  course('moonmist','月雾显影','Moon haze','magic', 3,'evade',-16,{spirit:3},{gold:5,crystal:1,wood:2})
  course('cinderfall','流火','Cinderfall','magic', 2,'hp',17,{spirit:4},{gold:9,gem:1,crystal:1})
  course('skybolt','云霆','Skybolt','magic', 4,'hp',12,{spirit:5},{gold:10,crystal:2})
  course('eclipse','蚀日','Eclipse','magic', 3,'hp',23,{spirit:7},{gold:21,crystal:4,gem:3})
  course('battlecry','破阵战歌','Battle cry','skill', 2,'damage',26,{might:3},{gold:5,wood:2,metal:1})
  course('sidestep','踏风步','Wind step','skill', 2,'evade',15,{agility:3},{gold:5,wood:3})
  course('shieldcrack','破阵压制','Breach','skill', 1,'guard',-32,{might:4},{gold:6,stone:3,metal:1})
  course('feint','虚晃','Feint','skill', 2,'accuracy',-18,{agility:4},{gold:5,wood:2,gem:1})
  course('mirage','流影迷踪','Mirage','skill', 3,'evade',-26,{agility:7},{gold:16,wood:6,gem:3})
  course('impact','崩岩击','Crag crush','skill', 1,'hp',20,{might:5},{gold:8,metal:2,stone:2})
  course('swiftshot','疾影','Swift strike','skill', 3,'hp',13,{agility:4},{gold:8,wood:3,metal:1})
  course('earthshaker','裂地','Earthshaker','skill', 1,'hp',28,{might:7},{gold:18,metal:5,stone:6})

  // Opening choices remain available to every faction. True damage trades
  // raw power for consistency against wards and heavily armored enemies.
  course('piercingtip','穿隙刺','Gap strike','skill',1,'hp',12,{might:4,agility:3},{gold:9,metal:2,gem:1},{damageType:'true'})
  course('soulshard','灵魂碎片','Soul shard','magic',3,'hp',9,{spirit:4,agility:3},{gold:10,gem:2,crystal:1},{damageType:'true'})
  course('deadeye','弱点瞄准','Deadeye','skill',2,'crit',18,{agility:4},{gold:7,wood:3,gem:1})
  course('dimlight','藏锋咒','Dull edge','magic',3,'crit',-18,{spirit:3,agility:3},{gold:6,wood:2,gem:1})
  course('ironlayers','叠甲','Layered armor','skill',2,'physicalDefense',36,{might:4},{gold:7,stone:2,metal:1})
  course('spellguard','镜甲','Mirror ward','magic',2,'magicDefense',36,{spirit:4},{gold:7,crystal:2,gem:1})
  course('leverage','拆甲钩','Armor hook','skill',2,'physicalDefense',-34,{might:4,agility:3},{gold:7,stone:2,metal:1})
  course('runesplit','裂印','Rune split','magic',3,'magicDefense',-34,{spirit:4,agility:3},{gold:7,crystal:1,gem:1})
  course('whetstone','磨刃','Hone blades','skill',2,'physicalDamage',34,{might:3,agility:3},{gold:8,wood:2,metal:1})
  course('manaflow','法力潮','Mana tide','magic',2,'magicDamage',34,{spirit:4},{gold:8,crystal:1,gem:1})
  course('farcall','远阵号','Far call','skill',4,'damage',16,{might:3,spirit:3},{gold:8,wood:2,crystal:1})

  course('windwell','风脉灌注','Wind infusion','magic', 3,'sp',6,{spirit:4,agility:3},
    {gold:14,wood:4,crystal:3},{level:5,branch:1,kind:'restore',spCost:4})
  course('valorchant','英灵赞歌','Anthem of valor','magic', 3,'damage',36,{spirit:4,might:3},
    {gold:14,metal:3,gem:3},{level:5,branch:2,spCost:4})
  course('cometfall','彗星坠落','Cometfall','magic', 5,'hp',20,{spirit:5},
    {gold:22,crystal:5,gem:3},{level:6,spCost:5})
  course('tidalsanctuary','回澜圣泉','Tidal sanctuary','magic', 4,'hp',20,{spirit:5,agility:3},
    {gold:24,crystal:6,gem:4},{level:7,race:4,kind:'heal',cleanse:true,spCost:5})
  course('gravecurse','死寂诅咒','Grave curse','magic', 4,'guard',-42,{spirit:5},
    {gold:24,crystal:4,stone:6,gem:2},{level:7,race:1,spCost:5})

  function sanctumRequirement({ level, branch, race }) {
    const path = branch && M.ecoBuildings.sanctum.choices[branch - 1].name
    const clan = M.clans[race]?.name
    return text(`圣堂 Lv.${level} · ${path ? path.zh + '路线' : '任一路线'}${clan ? ' · ' + clan.zh + '专属' : ''}`,
      `Sanctum Lv.${level} · ${path ? path.en : 'Either path'}${clan ? ' · ' + clan.en + ' only' : ''}`)
  }
  const fits = (stats, skill) => Object.entries(skill.need).every(([k,n]) => stats[k] >= n)
  function studyList(s, u, { includeLocked = false } = {}) {
    if (!u) return []
    const stats = affinities(u), known = u.learned ?? [], slots = studySlots(u)
    const supplies = M.ecoStock?.(s, u.side)
    const blocked = s.eco && M.townBlocked?.(s, 'train')
    const ready = s.phase === 'playing' && s.side === u.side && u.hp > 0 && s.units.includes(u)
    const rows = []
    for (const [id, course] of catalog) {
      const { sanctum } = course, learned = known.includes(id)
      if (sanctum?.race != null && !learned && M.townRace?.(s, u.side) !== sanctum.race) continue
      // Keep every learned spell visible after losing the site or changing chapters.
      const unlocked = !sanctum || learned || !!(s.eco && M.economy?.has(s, u.side, 'sanctum', sanctum.branch, sanctum.level))
      if (!unlocked && !includeLocked) continue
      const skill = M.skillInfo(u, id, undefined, s)
      const building = sanctum && sanctumRequirement(sanctum)
      let reason = null
      if (learned) reason = text('已学会','Learned')
      else if (!unlocked) reason = text('需要' + building.zh, 'Requires ' + building.en)
      else if (!ready) reason = text('须在本方回合学习','Learn on your turn')
      else if (!s.eco || !supplies) reason = text('本关未开放训练','Training unavailable')
      else if (!fits(stats, skill)) reason = text('属性不足','Traits too low')
      else if (known.length >= slots) reason = text('学习槽已满','No free slots')
      else if (blocked) reason = blocked === 'actions' ? text('经营次数已用完','Town action limit reached')
        : text('本回合训练次数已用完','Training limit reached')
      else if (Object.entries(skill.cost).some(([k,n]) => (k === 'gold' ? s.gold[u.side] : supplies[k]) < n))
        reason = text('资源不足','Insufficient resources')
      rows.push({ ...skill, learned, reason, ...(sanctum ? { building, unlocked } : {}) })
    }
    return rows
  }
  function learn(s, action, events) {
    if (action?.kind !== 'learn' || !catalog.has(action.skill)) return false
    const u = s.units.find(x => x.id === action.id)
    const row = studyList(s, u).find(k => k.id === action.skill)
    if (!row || row.reason) return false
    const stock = M.ecoStock(s, u.side)
    for (const [key, n] of Object.entries(row.cost)) {
      if (key === 'gold') s.gold[u.side] -= n
      else stock[key] -= n
    }
    u.learned ??= []
    u.learned.push(row.id)
    M.recordTown?.(s, 'train')
    events.push({ kind: 'learn', id: u.id, skill: row.id })
    return true
  }
  function validStudies(s) {
    for (const u of s.units) {
      if (!u) return false
      if (u.learned === undefined) continue
      const list = u.learned
      if (!Object.hasOwn(traits, u.type) || !Array.isArray(list) ||
          list.length > studySlots(u) || new Set(list).size !== list.length) return false
      const stats = affinities(u)
      for (const id of list) if (!catalog.has(id) || !fits(stats, catalog.get(id))) return false
    }
    return true
  }
  Object.assign(M, { studyList, studySlots, affinities, learn, validStudies, advancedStudies })
})()
