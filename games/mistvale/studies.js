// Learned abilities share targeting, effect groups and actions with innate
// abilities. Eligibility depends only on permanent traits, never on gear or MP.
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
    briarhart: [3,4,4], slagboar: [5,3,1], mistlynx: [2,5,3],
    tidewyrm: [4,2,4], glowmoth: [1,4,5], stormrook: [3,5,3],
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
  const catalog = new Map()
  function course(id, zh, en, school, reach, stat, power, need, cost) {
    const kind = stat === 'hp' ? 'attack' : power < 0 ? 'debuff' : 'buff'
    const list = lang => Object.entries(need).map(([key,n]) => attributes[key][lang] + ' ≥ ' + n).join(' · ')
    const skill = { id, name: text(zh,en), school, kind, enemy: kind !== 'buff', reach,
      stat, power, need, cost, requirement: text(list('zh'),list('en')),
      duration: kind === 'buff' ? 2 : kind === 'debuff' ? 1 : 0, group: kind + '-' + stat }
    if (Object.values(need).some(n => n >= 7)) skill.spCost = 4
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

  const fits = (stats, skill) => Object.entries(skill.need).every(([k,n]) => stats[k] >= n)
  function studyList(s, u) {
    if (!u) return []
    const stats = affinities(u), known = u.learned ?? [], slots = studySlots(u)
    const supplies = M.ecoStock?.(s, u.side)
    const blocked = s.eco && M.townBlocked?.(s, 'train')
    const ready = s.phase === 'playing' && s.side === u.side && u.hp > 0 && s.units.includes(u)
    return Array.from(catalog.keys(), id => {
      const skill = M.skillInfo(u, id, undefined, s), learned = known.includes(id)
      let reason = null
      if (learned) reason = text('已学会','Learned')
      else if (!ready) reason = text('须在本方回合学习','Learn on your turn')
      else if (!s.eco || !supplies) reason = text('本关未开放训练','Training unavailable')
      else if (!fits(stats, skill)) reason = text('属性不足','Traits too low')
      else if (known.length >= slots) reason = text('学习槽已满','No free slots')
      else if (blocked) reason = blocked === 'actions' ? text('经营次数已用完','Town action limit reached')
        : text('本回合训练次数已用完','Training limit reached')
      else if (Object.entries(skill.cost).some(([k,n]) => (k === 'gold' ? s.gold[u.side] : supplies[k]) < n))
        reason = text('资源不足','Insufficient resources')
      return { ...skill, learned, reason }
    })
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
  Object.assign(M, { studyList, studySlots, affinities, learn, validStudies })
})()
