// Active skills spend the same action as an attack. Auras are evaluated from
// live positions, so a forecast may pass a copy of a unit at a proposed hex.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const label = (zh, en) => ({ zh, en })
  const skills = {}
  // Unspent units (including old saves and returning veterans) start full.
  // Movement, promotion and actions restored by a relic never refill SP.
  const skillCap = u => u.hero || u.type === 'leader' ? 8 : 6
  const skillPoints = u => u.sp ?? skillCap(u)
  const skillCost = id => skills[id].spCost
  const channeler = u => ['priest', 'coral', 'dryad'].includes(u.type)
  function restoreSP(u, amount) {
    const actual = Math.min(amount, skillCap(u) - skillPoints(u))
    if (actual > 0) u.sp = skillPoints(u) + actual
    return actual
  }
  function skillRegen(s, u, round = s.round) {
    const insight = round % 2 === 0 && (u.hero?.talents?.insight ||
      s.units.some(v => v.side === u.side && v.hp > 0 && channeler(v) && M.distance(v, u) === 1))
    const turn = round === s.round ? s : { ...s, round }
    return 1 + Number(!!insight) + (M.domainBuff?.(turn, u)?.recovery ?? 0)
  }
  function fieldPower(s, u) {
    if (!s || u?.id == null) return 0
    const power = (M.domainBuff?.(s,u)?.power ?? 0) + (M.travelBuff?.(s,u)?.power ?? 0)
    return Math.max(-10, Math.min(10, power))
  }
  const character = {
    damage: label('通用伤害', 'all damage'), guard: label('物防和魔防', 'physical and magic defense'),
    accuracy: label('命中', 'accuracy'), evade: label('闪避', 'evasion'),
    crit: label('暴击率', 'critical chance'),
    physicalDefense: label('物防', 'physical defense'), magicDefense: label('魔防', 'magic defense'),
    physicalDamage: label('物理伤害', 'physical damage'), magicDamage: label('魔法伤害', 'magic damage'),
  }
  function change(stat, power) {
    const text = character[stat]
    const n = (power > 0 ? '+' : '−') + Math.abs(power)
    const percent = !['accuracy','evade','crit'].includes(stat)
    return label(text.zh + ' ' + n + (percent ? '%' : ' 个百分点'), n + (percent ? '% ' : ' points of ') + text.en)
  }
  function describe({kind, stat, cleanse, enemy, damageType}, power) {
    if (kind === 'restore') return label('为一支友军补充最多 ' + power + ' SP，不消耗对方的行动。',
      'Restore up to ' + power + ' SP to one ally without using their action.')
    if (kind === 'attack') {
      if (damageType === 'true') return label('命中造成 ' + power + ' 点真实伤害，只受通用伤害修正。无视防御，可闪避，无反击、暴击和会心。',
        'Deal ' + power + ' true damage on hit. Only universal damage modifiers apply. Ignores defense. Can miss. No counter, critical or perfect strike.')
      return label('基础' + (damageType === 'magic' ? '魔法' : '物理') + '伤害 ' + power + '。可闪避，无反击，可暴击或会心。',
        'Deal ' + power + ' base ' + damageType + ' damage. Can miss, crit or strike perfectly. No counter.')
    }
    if (kind === 'heal') return label(
      '为一支友军恢复 ' + power + ' 点生命，另加施法者的治疗值' + (cleanse ? '，清除全部减益。' : '。'),
      'Restore ' + power + ' HP plus the caster’s healing to one ally.' + (cleanse ? ' Clear all debuffs.' : ''))
    const text = change(stat, power)
    return enemy
      ? label('令一名敌人' + text.zh + '，覆盖其下次行动回合。', 'One foe gets ' + text.en + ' through its next turn.')
      : label('令一支友军' + text.zh + '，持续本回合和下个己方回合。', 'Give one ally ' + text.en + ' for this turn and your next turn.')
  }
  // A specialised status occupies the same timed slot as a universal one.
  // Opposite signs have separate slots. Passive auras keep their own rules.
  const family = { physicalDefense:'guard', magicDefense:'guard', physicalDamage:'damage', magicDamage:'damage' }
  const statusGroups = new Set()
  function registerSkill(skill) {
    skill.spCost ??= skill.kind === 'attack' ? 3 : 2
    if (skill.kind === 'buff' || skill.kind === 'debuff') {
      skill.group = skill.kind + '-' + (family[skill.stat] ?? skill.stat)
      statusGroups.add(skill.group)
    }
    skill.description = describe(skill, skill.power)
    skills[skill.id] = skill
  }
  // Active statuses use the boost earned at cast time. A later level-up or
  // the caster's death cannot change a bonus the other player has seen.
  function skillInfo(u, id, boost = M.heroPower?.(u) ?? 0, s) {
    const skill = skills[id]
    if (!skill || skill.kind === 'restore' || skill.damageType === 'true') return skill
    // A penalty may weaken a debuff, but it cannot reverse its sign.
    boost = Math.max(1 - Math.abs(skill.power), boost + fieldPower(s, u))
    if (!boost) return skill
    const power = skill.power + Math.sign(skill.power) * boost
    if (skill.art) {
      const base = skill.description
      const total = skill.stat ? change(skill.stat, power)
        : skill.enemy ? label('伤害 ' + power, power + ' damage') : label('治疗 ' + power, power + ' healing')
      return { ...skill, power, description: label(base.zh + ' 当前主效果为' + total.zh + '。', base.en + ' Current primary effect is ' + total.en + '.') }
    }
    return { ...skill, power, description: describe(skill, power) }
  }
  function healing(id, zh, en, reach, power, cleanse = false) {
    registerSkill({ id, name: label(zh, en), kind: 'heal', group: 'heal', reach,
      power, enemy: false, duration: 0, cleanse })
  }
  function status(id, zh, en, reach, stat, power) {
    const enemy = power < 0, kind = enemy ? 'debuff' : 'buff'
    registerSkill({ id, name: label(zh, en), kind, group: kind + '-' + stat,
      stat, power, enemy, reach, duration: enemy ? 1 : 2 })
  }
  healing('heal', '圣光祈祷', 'Healing prayer', 2, 9, true)
  healing('bloom', '花雨', 'Spring bloom', 2, 10)
  healing('spring', '净化之泉', 'Cleansing spring', 2, 12, true)
  healing('mend', '熔炉暖光', 'Hearthlight', 1, 13)
  healing('tide', '涤潮', 'Cleansing tide', 3, 6, true)
  healing('ray', '晨曦', 'Sunbeam', 3, 7)
  healing('aid', '救护', 'Field aid', 1, 7)
  status('rally', '振奋', 'Inspire', 2, 'damage', 20)
  status('ward', '守护印记', 'Rune ward', 2, 'guard', 20)
  status('aim', '观星指引', 'Guiding star', 2, 'accuracy', 15)
  status('veil', '叶幕', 'Leaf veil', 2, 'evade', 12)
  status('weaken', '虚弱', 'Weaken', 2, 'damage', -20)
  status('fracture', '破甲', 'Sunder', 2, 'guard', -20)
  status('haze', '惑雾', 'Daze', 2, 'accuracy', -15)
  status('mark', '显形', 'Reveal', 2, 'evade', -12)
  registerSkill({ id: 'channel', name: label('引泉', 'Wellspring'), kind: 'restore', group: 'restore',
    power: 4, spCost: 3, reach: 2, enemy: false, duration: 0 })

  function aura(zh, en, reach, stat, power) {
    const text = change(stat, power)
    return {
      name: label(zh, en), reach, stat, power, group: stat, kind: 'aura',
      description: label('同层 ' + reach + ' 格内其他友军' + text.zh + '，同类光环取最高值。',
        'Other allies within ' + reach + (reach === 1 ? ' hex' : ' hexes') + ' on this layer gain ' + text.en +
        '. Only the strongest aura of this kind applies.'),
    }
  }
  const valor = aura('战旗', 'War banner', 1, 'damage', 10)
  const glory = aura('统御', 'Command', 2, 'damage', 14)
  const guard = aura('盾阵', 'Shield wall', 1, 'guard', 10)
  const bulwark = aura('坚壁', 'Rampart', 2, 'guard', 14)
  const sight = aura('鹰眼', 'Keen sight', 1, 'accuracy', 6)
  const lookout = aura('远望', 'Far sight', 2, 'accuracy', 9)
  const shade = aura('林荫', 'Canopy', 1, 'evade', 6)
  const wind = aura('流云', 'Cloud cover', 2, 'evade', 8)
  const shelter = aura('灯下结界','Lamplight',1,'magicDefense',10)
  const windbreak = aura('折风','Windbreak',1,'physicalDefense',9)
  const vigil = aura('墓园守望','Gravewatch',2,'guard',10)

  // Each row is base rank, first promotion, second promotion. Active healing
  // also checks final stats so a new promotion or equipped bell works instantly.
  const auras = {
    leader: [null, glory, guard], infantry: [null, guard], archer: [null, lookout],
    priest: [null, null, valor], rider: [null, null, sight],
    groveblade: [null, shade], thornbow: [null, lookout], dryad: [null, wind],
    stag: [null, null, wind], ironwall: [guard, bulwark, valor], runist: [null, null, guard],
    miner: [null, null, valor], tidelance: [null, guard], coral: [null, null, bulwark],
    turtle: [guard, bulwark, valor], falcon: [sight, lookout, sight],
    sunwing: [null, sight, valor], gryphon: [valor, glory, wind],
    outrider: [null,null,sight], lamplancer: [shelter,shelter,shelter],
    wispwing: [null,null,shade], gravepike: [vigil,bulwark,vigil],
    briarbow: [null,null,shade], rootcaller: [null,guard],
    boltguard: [null,null,guard], cinderseer: [shelter,shelter,shelter],
    reefbow: [null,sight], foamrider: [null,null,valor],
    skybow: [null,null,lookout], windward: [windbreak,windbreak,windbreak],
  }
  const actions = {
    leader: ['rally', 'rally', 'ward'], infantry: [null, null, 'fracture'], archer: ['mark', 'mark', 'aim'],
    priest: [null, null, 'aim'], rider: [null, 'mark'], mage: ['haze', 'fracture', 'ward'],
    groveblade: [null, null, 'weaken'], thornbow: ['mark', 'mark', 'haze'],
    dryad: ['veil', 'veil'], stag: [null, 'weaken'], ironwall: [null, null, 'rally'],
    runist: ['ward', 'fracture', 'ward'], miner: [null, 'fracture'], smith: ['ward', 'ward', 'rally'],
    tidelance: [null, null, 'aim'], coral: [null, null, 'ward'], siren: ['haze', 'weaken', 'haze'],
    turtle: [null, null, 'fracture'], falcon: [null, 'mark'], tempest: ['weaken', 'haze', 'aim'],
    sunwing: ['aim', null, 'aim'], gryphon: [null, null, 'veil'],
    outrider: ['mark','mark','aim'], lamplancer: ['ward','ward','rally'],
    wispwing: ['haze','weaken','haze'], gravepike: ['weaken','ward','fracture'],
    briarbow: ['veil','mark','haze'], rootcaller: ['haze','weaken','fracture'],
    boltguard: ['aim','mark','ward'], cinderseer: ['ward','fracture','ward'],
    reefbow: ['mark','mark','haze'], foamrider: ['weaken','fracture','aim'],
    skybow: ['mark','aim','mark'], windward: ['ward','ward','rally'],
  }
  const dusk = { leader: ['weaken', 'weaken', 'ward'], mage: ['weaken', 'fracture', 'haze'], priest: [null, null, 'haze'] }
  const cures = {
    leader: [null, null, 'heal'], priest: ['heal', 'spring', 'heal'],
    dryad: ['bloom', 'bloom', 'spring'], smith: ['mend', 'mend', 'mend'],
    coral: ['tide', 'spring', 'tide'], siren: [null, null, 'tide'], sunwing: ['ray', 'spring', 'ray'],
  }
  // The neutral roster is optional. An ability shares its effect group with
  // familiar spells, so Reveal and Silver Wake cannot tag the same foe twice.
  function registerCreatureSkills() {
    if (!M.creatures || skills.dewdrop) return
    healing('dewdrop', '角上清露', 'Antler dew', 2, 8, true)
    status('unlace', '雾中解扣', 'Unfasten', 2, 'guard', -18)
    status('wake', '银色尾波', 'Silver wake', 3, 'evade', -10)
    status('dazzle', '幻光鳞粉', 'Prism dust', 3, 'accuracy', -12)
    status('thunder', '雷鸣助阵', 'Thunder call', 3, 'damage', 15)
    status('bracehorn', '角阵护卫', 'Horn shelter', 1, 'guard', 25)
    status('foxlight', '狐火引路', 'Foxlight', 3, 'evade', 9)
    status('sear', '灼蚀', 'Caustic burn', 3, 'guard', -14)
    healing('nectar', '流光蜜', 'Luminous nectar', 2, 7, true)
    status('refraction', '棱镜指引', 'Refraction', 3, 'accuracy', 12)
    status('sporecloud', '麻痹孢雾', 'Numbing spores', 3, 'damage', -15)
    status('venom', '蚀甲毒', 'Corrosive venom', 1, 'guard', -25)
    status('discflash', '耀日闪', 'Sun flash', 1, 'accuracy', -19)
    const shell = aura('熔岩背甲', 'Cinder plates', 1, 'guard', 12)
    const reef = aura('龟背礁', 'Living reef', 1, 'guard', 13)
    const watch = aura('听风', 'Wind sense', 2, 'accuracy', 6)
    const facets = aura('晶壁', 'Crystal wall', 2, 'guard', 8)
    const cap = aura('伞下藏身', 'Cap cover', 1, 'evade', 8)
    Object.assign(auras, {
      briarhart: [shade, shade, wind], slagboar: [shell, bulwark, valor],
      mistlynx: [null, wind, valor], tidewyrm: [null, guard],
      glowmoth: [null, guard, shade], stormrook: [sight, sight, lookout],
      mossbuck: [null, guard, valor], shadefox: [null, shade],
      shellback: [reef, bulwark, sight], emberlizard: [null, null, shell],
      lanternbee: [null, wind], galeowl: [watch, lookout, wind],
      prismguard: [facets, bulwark, valor], shardling: [null, sight, facets],
      capwarden: [cap, cap, shade], sporeling: [null, null, shade],
      duneserpent: [null, valor], sunscarab: [null, sight, guard],
    })
    Object.assign(actions, {
      slagboar: [null, null, 'fracture'], mistlynx: ['unlace', 'veil', 'unlace'],
      tidewyrm: ['wake', 'wake', 'wake'], glowmoth: ['dazzle', null, 'dazzle'],
      stormrook: [null, 'thunder', 'aim'],
      mossbuck: ['bracehorn', 'bracehorn', 'rally'], shadefox: ['foxlight', 'unlace', 'dazzle'],
      shellback: [null, 'ward', 'wake'], emberlizard: ['sear', 'sear', 'fracture'],
      lanternbee: [null, null, 'weaken'], galeowl: [null, 'mark', 'veil'],
      prismguard: [null, 'ward', 'fracture'], shardling: ['refraction', 'refraction'],
      capwarden: [null, 'ward'], sporeling: ['sporecloud', 'sporecloud'],
      duneserpent: ['venom', 'venom', 'sear'], sunscarab: ['discflash', 'dazzle', 'discflash'],
    })
    Object.assign(cures, {
      briarhart: ['dewdrop', 'spring', 'dewdrop'], tidewyrm: [null, null, 'tide'],
      glowmoth: ['ray', 'spring', 'ray'],
      lanternbee: ['nectar', 'spring'], shardling: [null, null, 'ray'],
      capwarden: [null, null, 'bloom'], sporeling: ['aid', null, 'spring'],
    })
  }
  M.registerCreatureSkills = registerCreatureSkills
  registerCreatureSkills()
  // Arts belong to the hero template, independent of the adopted weapon,
  // promotion and study slots. Either module may be loaded first.
  function registerHeroArts() {
    if (!M.heroTactic || skills.art_sethi) return
    function art(hero, type, kind, reach, power, effect) {
      const { name, description } = M.heroTactic(hero)
      const id = 'art_' + hero, enemy = kind === 'attack' || kind === 'debuff'
      const stat = kind === 'attack' ? undefined : effect
      skills[id] = { id, art: hero, type, name, description, kind, reach, power, stat, enemy, spCost: 3,
        group: stat ? kind + '-' + stat : kind, duration: stat ? (enemy ? 1 : 2) : 0,
        ...(kind === 'attack' ? { damageType:effect } : {}) }
    }
    art('sethi', 'mage', 'attack', 3, 8, 'true')
    art('enno', 'priest', 'heal', 3, 16)
    art('nalia', 'dryad', 'heal', 2, 6)
    art('loven', 'siren', 'debuff', 2, -14, 'damage')
    art('fiora', 'sunwing', 'heal', 2, 4)
    art('tamu', 'runist', 'attack', 2, 8, 'magic')
    art('herro', 'smith', 'buff', 1, 16, 'guard')
    art('reesha', 'coral', 'buff', 2, 10, 'evade')
    art('kolan', 'tempest', 'attack', 3, 10, 'magic')
    art('corven', 'archer', 'attack', 4, 9, 'physical')
  }
  M.registerHeroArts = registerHeroArts
  registerHeroArts()
  const ownsArt = (u, skill) => !u.side && u.hero?.id === skill.art && u.type === skill.type
  const cinderActions = ['weaken','fracture','ward']
  const cinderAuras = [null,lookout,wind]
  const actionRanks = u => u.bookLord==='dusk'?cinderActions:(M.armyIndex(u) && dusk[u.type]) || actions[u.type]
  const actionOf = u => actionRanks(u)?.[u.branch ?? 0]
  const auraOf = u => u && (u.bookLord==='dusk'?cinderAuras:auras[u.type])?.[u.branch ?? 0] || null
  function abilities(u) {
    if (!u || !M.unitTypes.includes(u.type)) return []
    const result = []
    if (M.stats(u).heal > 0) result.push(cures[u.type]?.[u.branch ?? 0] || 'aid')
    const skill = actionOf(u)
    if (skill) result.push(skill)
    const art = u.hero && skills['art_' + u.hero.id]
    if (art && ownsArt(u, art)) result.push(art.id)
    if (Array.isArray(u.learned)) for (const id of u.learned) {
      if (Object.hasOwn(skills, id) && skills[id].school && !result.includes(id)) result.push(id)
    }
    if (channeler(u)) result.push('channel')
    return result
  }

  // A hostile cast after the recipient's turn must still cover a full turn
  // next round. Expiration follows the recipient, even if the caster falls.
  const live = (s, u, e) => s.round < e.until || (s.round === e.until && s.side < u.side)
  const expiry = (s, u, skill) => s.round + (u.side < s.side ? 1 : 0) + skill.duration
  const byId = (s, id) => s.units.find(u => u.id === id)
  const canAct = (s, u) => s.phase === 'playing' && u?.side === s.side && u.hp > 0 && !u.acted
  const activeEffects = (s, u) => u.effects?.filter(e => live(s, u, e)) ?? []
  const hasGroup = (effects, skill) => effects.some(e => skills[e.skill].group === skill.group)
  const healAmount = (u, amount) => Math.min(amount, Math.max(0, M.stats(u).hp - u.hp))
  // Splash originates from the target. It never crosses a layer or side,
  // even when rival armies meet. Resolve HP ties by stable deployment id.
  function splash(s, caster, skill, target) {
    const near = s.units.filter(u => u.side === target.side && u.hp > 0 &&
      u.id !== caster.id && u.id !== target.id && M.inReach(s, target, u, 1))
    if (skill.art === 'nalia') return near.map(u => ({ id: u.id, amount: healAmount(u, 5) })).filter(e => e.amount)
    if (skill.art === 'loven') return near.filter(u => !hasGroup(activeEffects(s, u), skill))
      .sort((a, b) => b.hp - a.hp || a.id - b.id).slice(0, 2)
      .map(u => ({ id: u.id, amount: 0, until: expiry(s, u, skill) }))
    return near.sort((a, b) => a.hp - b.hp || a.id - b.id).slice(0, 1)
      .map(u => ({ id: u.id, amount: 0, damage: 6 }))
  }
  function previewFor(s, caster, skill, target) {
    if (!target || target.hp <= 0 || target.id === caster.id || skill.enemy !== (target.side !== caster.side) ||
        !M.inReach(s, caster, target, skill.reach)) return null
    const current = activeEffects(s, target)
    const p = { amount: 0, cleanses: 0, duration: skill.duration, spCost: skill.spCost }
    if (skill.kind === 'restore') {
      p.sp = Math.min(skill.power, skillCap(target) - skillPoints(target))
      return p.sp > 0 ? p : null
    }
    if (['nalia', 'loven', 'kolan'].includes(skill.art)) p.extra = splash(s, caster, skill, target)
    if (skill.kind === 'attack') {
      if (skill.art === 'sethi') {
        p.dispels = current.filter(e => skills[e.skill].kind === 'buff').length
        if (p.dispels) p.bonus = 6
      }
      if (skill.art === 'tamu' && current.some(e => skills[e.skill].kind === 'debuff')) p.bonus = 10
      if (skill.art === 'corven' && (target.transport?.airborne || M.stats(target).mobility.fly)) p.bonus = 10
      // Resolve each defender separately. Clipping the raw power to remaining
      // health here would incorrectly let a wounded, armored unit survive.
      const power = skillInfo(caster, skill.id, undefined, s).power + (p.bonus ?? 0)
      Object.assign(p, M.skillImpact(s, caster, target, power, skill))
      for (const e of p.extra ?? []) Object.assign(e, M.skillImpact(s, caster, byId(s, e.id), e.damage, skill))
      return p
    }
    if (skill.cleanse || skill.art === 'reesha') p.cleanses = current.filter(e => skills[e.skill].enemy).length
    if (skill.kind !== 'heal') {
      if (hasGroup(current, skill)) return null
      if (skill.art === 'herro') p.amount = healAmount(target, 6)
      p.until = expiry(s, target, skill)
      return p
    }
    if (skill.art === 'enno') {
      p.selfCost = 6
      if (caster.hp <= p.selfCost) return null
    }
    if (skill.art === 'fiora') {
      p.move = Math.min(3, M.stats(target).mp - target.mp)
      if (target.acted || p.move <= 0) return null
    }
    const healing = skillInfo(caster, skill.id, undefined, s).power + M.stats(caster).heal + (M.cityBonus?.(s, caster.side)?.healing ?? 0)
    p.amount = healAmount(target, healing)
    return p.amount || p.cleanses || p.move || p.extra?.length ? p : null
  }
  function skillTargets(s, id, skill) {
    const u = byId(s, id)
    if (!canAct(s, u) || !abilities(u).includes(skill) || skillPoints(u) < skillCost(skill)) return []
    return s.units.filter(v => previewFor(s, u, skills[skill], v)).map(v => v.id)
  }
  function skillPreview(s, id, skill, target) {
    const u = byId(s, id)
    if (!canAct(s, u) || !abilities(u).includes(skill) || skillPoints(u) < skillCost(skill)) return null
    const p = previewFor(s, u, skills[skill], byId(s, target))
    if (!p || !skills[skill].art) return p
    const parts = []
    if (p.selfCost) parts.push(label('自身生命 −' + p.selfCost, 'Caster HP −' + p.selfCost))
    if (p.move) parts.push(label('移动力 +' + p.move, 'Movement +' + p.move))
    if (p.dispels) parts.push(label('驱散增益 ×' + p.dispels, 'Dispel ×' + p.dispels))
    if (p.bonus) parts.push(label('触发伤害加成 +' + p.bonus, 'Bonus triggered +' + p.bonus + ' damage'))
    for (const e of p.extra ?? []) {
      const v = byId(s, e.id)
      // Keep splash resolution intact without advertising an unseen second target.
      if (!u.side && v.side && M.explored?.(s, v) === false) continue
      const cell = '(' + (v.x + 1) + ', ' + (v.y + 1) + ') '
      const hp = e.amount ? 'HP +' + e.amount : 'HP −' + e.damage + (e.damage && M.maxHit(e)>e.damage ? '…−'+M.maxHit(e) : '')
      const effect = e.until ? change(skills[skill].stat, skillInfo(u, skill, undefined, s).power) : label(hp, hp)
      parts.push(label(cell + effect.zh, cell + effect.en))
    }
    if (parts.length) p.detail = label(parts.map(p => p.zh).join(' · '), parts.map(p => p.en).join(' · '))
    return p
  }
  // Independent hit and impact draws per
  // recipient so a chain spell cannot shift later weapon rolls. Previewing,
  // saving and reopening a cast never generate a fresh draw.
  function skillRoll(s,caster,receiver,skill){
    let n=s.seed^Math.imul(s.round,0x9e3779b1)^Math.imul(caster,0x85ebca6b)^
      Math.imul(receiver,0xc2b2ae35)^Math.imul(s.skillCasts,0x27d4eb2d)
    for(let i=0;i<skill.length;i++)n=Math.imul(n^skill.charCodeAt(i),0x01000193)
    return n
  }
  function skillMiss(word,chance) {
    // Finalize a salted copy. The original word still drives the existing
    // impact roll. Adjacent seeds must not share their high bits.
    let n=word^0x61c88647
    n=Math.imul(n^(n>>>16),0x7feb352d)
    n=Math.imul(n^(n>>>15),0x846ca68b)
    return ((n^(n>>>16))>>>0)/4294967296*100>=chance
  }
  function skillCast(s, action, events) {
    if (action?.kind !== 'skill') return false
    const { id, target, skill } = action
    const preview = skillPreview(s, id, skill, target)
    if (!preview) return false
    const caster = byId(s, id)
    const field = preview.until && fieldPower(s, caster)
    caster.sp = skillPoints(caster) - preview.spCost
    caster.mp = 0
    caster.acted = true
    if (preview.selfCost) caster.hp -= preview.selfCost
    s.skillCasts = (s.skillCasts ?? 0) + 1
    // Resolve every hit before a fallen commander can rout their army.
    const fallen = []
    function apply(target, effect) {
      const receiver = byId(s, target)
      const word=effect.damage?skillRoll(s,id,target,skill):0
      if(effect.damage&&skillMiss(word,effect.chance)){
        events.push({kind:'skill',id,skill,target,amount:0,damage:0,chance:effect.chance,miss:true})
        return
      }
      if (effect.cleanses || effect.dispels) {
        const remove = effect.cleanses ? 'debuff' : 'buff'
        receiver.effects = receiver.effects.filter(e => skills[e.skill].kind !== remove)
        if (!receiver.effects.length) delete receiver.effects
      }
      if (effect.until) {
        receiver.effects ??= []
        const status = { skill, source: id, until: effect.until }
        const boost = M.heroPower?.(caster) ?? 0
        if (boost) status.boost = boost
        if (field) status.fieldPower = field
        receiver.effects.push(status)
      }
      if (effect.move) receiver.mp += effect.move
      const event = { kind: 'skill', id, skill, target, amount: effect.amount }
      if (effect.sp) event.sp = restoreSP(receiver, effect.sp)
      for(const key of ['cleanses','dispels','move','selfCost'])if(effect[key])event[key]=effect[key]
      if (effect.damage) {
        event.chance=effect.chance
        const impact=M.impactAt(s,effect,word)
        if(impact)event.impact=impact
        event.damage=impact?effect[impact+'Damage']:effect.damage
      }
      receiver.hp += effect.amount - (event.damage ?? 0)
      events.push(event)
      if (!receiver.hp) fallen.push(receiver)
    }
    apply(target, preview)
    for (const e of preview.extra ?? []) apply(e.id, e)
    for (const u of fallen) if (s.units.includes(u)) M.fallen(s, u, events, caster)
    return true
  }
  function skillTurn(s) {
    delete s.skillCasts
    for (const u of s.units) {
      if (u.side === s.side && skillPoints(u) < skillCap(u)) restoreSP(u, skillRegen(s, u))
      if (!u.effects) continue
      u.effects = u.effects.filter(e => live(s, u, e))
      if (!u.effects.length) delete u.effects
    }
  }
  function skillEffects(s, u) {
    const result = { damage: 0, guard: 0, accuracy: 0, evade: 0, crit: 0,
      physicalDefense: 0, magicDefense: 0, physicalDamage: 0, magicDamage: 0, list: [] }
    if (!u || u.hp <= 0) return result
    // Inborn traits remain in force alongside timed effects and nearby auras.
    const traits = M.heroPassive?.(u)
    result.guard = traits?.guard ?? 0
    result.accuracy = traits?.accuracy ?? 0
    const best = {}
    for (const v of s.units) {
      if (v.side !== u.side || v.id === u.id || v.hp <= 0 || (v.z ?? 0) !== (u.z ?? 0)) continue
      const aura = auraOf(v)
      if (!aura || best[aura.stat]?.power >= aura.power || M.distance(v, u) > aura.reach) continue
      best[aura.stat] = aura
    }
    for (const aura of Object.values(best)) {
      result[aura.stat] += aura.power
      result.list.push(aura)
    }
    for (const e of u.effects ?? []) {
      if (!live(s, u, e)) continue
      const power = (e.boost ?? 0) + (e.fieldPower ?? 0)
      const skill = power ? skillInfo(null, e.skill, power) : skills[e.skill]
      result[skill.stat] += skill.power
      result.list.push({ ...skill, until: e.until, source: e.source })
    }
    return result
  }
  function validSkills(s) {
    if (s.skillCasts !== undefined && (!Number.isInteger(s.skillCasts) || s.skillCasts < 1 || s.skillCasts > 10000)) return false
    for (const u of s.units) {
      if (u.sp !== undefined && (!Number.isInteger(u.sp) || u.sp < 0 || u.sp > skillCap(u))) return false
      if (u.effects === undefined) continue
      if (!Array.isArray(u.effects) || !u.effects.length || u.effects.length > statusGroups.size) return false
      const seen = new Set()
      for (const e of u.effects) {
        if (!e || typeof e.skill !== 'string' || !Object.hasOwn(skills, e.skill) ||
            !Number.isInteger(e.source) || e.source < 1 || e.source === u.id || e.source >= s.nextId ||
            !Number.isInteger(e.until) || !live(s, u, e)) return false
        const skill = skills[e.skill], caster = byId(s, e.source)
        const boosted = Object.hasOwn(e, 'boost'), field = Object.hasOwn(e, 'fieldPower')
        if (Object.keys(e).length !== 3 + Number(boosted) + Number(field) ||
            (field && (!Number.isInteger(e.fieldPower) || !e.fieldPower || Math.abs(e.fieldPower) > 10)) ||
            (boosted && (!Number.isInteger(e.boost) || e.boost < 1 || e.boost > (M.maxHeroPower ?? 6))) ||
            !['buff','debuff'].includes(skill.kind) || seen.has(skill.group) || e.until < 1 + skill.duration ||
            e.until > s.round + skill.duration + Number(skill.enemy && s.side > u.side)) return false
        if (skill.art && (!s.hired?.includes(skill.art) || skill.enemy !== !!u.side ||
            (!caster && s.units.some(v => v.hero?.id === skill.art)))) return false
        if (caster) {
          if (skill.enemy !== (caster.side !== u.side) || (boosted && e.boost > (M.heroPower?.(caster) ?? 0))) return false
          if (skill.art) {
            if (!ownsArt(caster, skill)) return false
          } else if (skill.school) {
            if (!Array.isArray(caster.learned) || !caster.learned.includes(e.skill)) return false
          } else {
            if (!actionRanks(caster)?.includes(skill.id)) return false
          }
        }
        seen.add(skill.group)
      }
    }
    return true
  }

  // Compare expected exchange outcomes, including a failed finishing blow.
  function attackScore(s, caster, target, cast, extra) {
    const score=cast.expected+extra+(target.gear==='phoenix'?0:30*cast.killChance)
    const attacks=M.stats(caster).attacks
    const risk=caster.type==='leader'?1.5:caster.hero?1:.5
    for (let i=0;i<attacks.length;i++) {
      const duel=M.preview(s,caster.id,target.id,i)
      if(!duel)continue
      const odds=M.exchangeOdds(caster,target,duel)
      if(odds.dealt+30*odds.kill-risk*(odds.taken+30*odds.loss)>=score)return 0
    }
    return score+(target.type==='leader'?15*cast.chance/100:0)
  }
  // Estimate the benefit of a specialist status from attacks that actually
  // reach a recipient now. A true-damage cast can never justify a typed buff.
  function specialistScore(s, caster, target, skill, ready, allies, foes) {
    const defense = family[skill.stat] === 'guard'
    const others = !skill.enemy ? foes : defense ? ready.filter(v => v !== caster) : allies
    if (!defense && !skill.enemy && !ready.includes(target)) return 0
    const stats = M.combatProfile(s, target)
    const power = Math.abs(skillInfo(caster, skill.id, undefined, s).power)
    const critical = skill.stat === 'crit'
    function benefit(type) {
      if (type === 'true') return 0
      if (critical) {
        const current = type === 'magic' ? stats.magicCrit : stats.crit
        return Math.min(power, skill.enemy ? current : 45 - current) / 2
      }
      if (!skill.stat.startsWith(type)) return 0
      const value = stats[skill.stat]
      const room = defense ? (skill.enemy ? value + 30 : 55 - value) : 60 - value - stats.allDamage
      return Math.min(power, room)
    }
    let best = 0
    for (const other of others) {
      const source = defense ? other : target, victim = defense ? target : other
      for (const a of M.stats(source).attacks) {
        if (M.inReach(s,source,victim,a.reach))
          best = Math.max(best, a.damage * a.strikes * benefit(a.magic ? 'magic' : 'physical') / 100)
      }
      for (const id of abilities(source)) {
        const a = skills[id]
        if (a.kind === 'attack' && skillPoints(source) >= a.spCost && M.inReach(s,source,victim,a.reach))
          best = Math.max(best, a.power * benefit(a.damageType) / 100)
      }
    }
    if (best <= 0) return 0
    return 7 + best + (target.type === 'leader' ? 3 : 0) + (defense && !skill.enemy && target.hp <= 20 ? 3 : 0)
  }
  // A support order should not prevent another hero from saving the lord
  // or following up with a finishing blow. Each caster spends its own action.
  function skillAI(s) {
    if (s.phase !== 'playing') return null
    const allies = s.units.filter(u => u.side === s.side && u.hp > 0)
    if (s.skillCasts && !allies.some(u => !u.acted && (u.learned?.length || u.hero || M.stats(u).heal))) return null
    const foes = s.units.filter(u => u.side !== s.side && u.hp > 0 && (s.side || !s.fog || M.explored(s,u)))
    if (!foes.length) return null
    const free = u => !u.acted && !u.guard && s.mission?.carrier !== u.id &&
      s.dispatch?.carrier !== u.id && !M.missionReserved?.(s, u)
    const ready = allies.filter(free)
    const pressure = u => foes.some(v => M.inReach(s, v, u))
    // Refuel only if the recipient can immediately finish a foe or rescue
    // our commander. Prefer a channeler to spending a scarce tonic.
    function refillScore(u, gain) {
      if (!free(u)) return 0
      const sp = skillPoints(u)
      let score = 0
      for (const id of abilities(u)) {
        const spell = skills[id]
        if (spell.spCost <= sp || spell.spCost > sp + gain) continue
        if (spell.kind === 'attack') for(const v of foes)
          score = Math.max(score, 22*(previewFor(s,u,spell,v)?.killChance??0))
        if (!u.side && spell.kind === 'heal' && allies.some(v => v.type === 'leader' &&
          v.hp * 2 <= M.stats(v).hp && previewFor(s, u, spell, v)?.amount)) score = 26
      }
      return score
    }
    const goal = !s.side && (s.mission?.done?.includes(false) || (s.puzzles && !M.puzzleSolved?.(s, 3)))
    let best = 0, command = null
    for (const caster of ready) {
      if (!s.side && s.bag?.potion && skillPoints(caster) < 4 && M.usable?.(s, caster, 'potion')) {
        const score = refillScore(caster, 3) - 1
        if (score > best) {
          best = score
          command = { kind: 'use', id: caster.id, item: 'potion' }
        }
      }
      const close = foes.some(v => M.distance(v, caster) === 1)
      const canStrike = close || foes.some(v => M.inReach(s, caster, v))
      const commander = caster.type === 'leader' && !!M.heroInfo?.(caster)
      for (const id of abilities(caster)) {
        const skill = skills[id]
        if (skillPoints(caster) < skill.spCost) continue
        const attack = skill.kind === 'attack'
        if (s.skillCasts && !attack && skill.kind !== 'heal' && !skill.art) continue
        if (!attack && skill.kind !== 'heal' && (goal || (!skill.school && !skill.art && (close || (caster.type === 'leader' && !commander))))) continue
        for (const target of skill.enemy ? foes : allies) {
          const preview = previewFor(s, caster, skill, target)
          if (!preview) continue
          let score = 0
          if (skill.kind === 'restore') {
            score = refillScore(target, preview.sp)
          } else if (attack) {
            const arc = preview.extra?.[0], second = arc && byId(s, arc.id)
            const visible=second&&(s.side||!s.fog||M.explored(s,second))
            if (goal && preview.killChance < .5 && !canStrike && !(visible && arc.killChance >= .5)) continue
            const extra = (preview.dispels ?? 0) * 4 * preview.chance/100 +
              (visible ? arc.expected + 30*arc.killChance + (second.type==='leader'?15*arc.chance/100:0) : 0)
            score = attackScore(s,caster,target,preview,extra)
          } else if (skill.kind === 'heal') {
            const critical = target.hp * 2 <= M.stats(target).hp
            const lord = target.type === 'leader', hero = lord || !!target.hero
            if (s.skillCasts && !(critical && hero && !target.side)) continue
            if ((canStrike || goal) && !(critical && (hero || pressure(target)))) continue
            if (preview.selfCost && caster.hp <= preview.selfCost + 10 && !(critical && lord)) continue
            const healing = preview.amount + (preview.extra?.reduce((n, e) => n + e.amount, 0) ?? 0)
            // The route planner only moves a fresh unit or a portal user.
            const push = preview.move && free(target) && !lord && target.mp + preview.move === M.stats(target).mp
            if (healing < 8 && !push && !(preview.cleanses && pressure(target))) continue
            score = healing + preview.cleanses * 5 + (critical ? 7 : 0) + (hero ? 6 : 0)
              + (push ? 5 + preview.move : 0) - (preview.selfCost ?? 0)
            if (critical && lord && !target.side && pressure(target)) score += 35
          } else if (skill.art === 'loven') {
            const group = [target, ...preview.extra.map(e => byId(s, e.id))]
            const threats = group.filter(v => allies.some(u => M.inReach(s, v, u)))
            if (!threats.length || (canStrike && threats.length < 2)) continue
            score = 4 + threats.length * 6
          } else if (skill.stat === 'crit' || Object.hasOwn(family, skill.stat)) {
            score = specialistScore(s,caster,target,skill,ready,allies,foes)
            if (canStrike) score -= 5
          } else if (skill.enemy) {
            // Set up a hit only if another ally can exploit it immediately.
            const attackers = ready.filter(u => u !== caster && M.inReach(s, u, target)).length
            if (!attackers || (canStrike && attackers < 2) || target.hp <= 10) continue
            score = 7 + Math.min(attackers, 3) * 2 + (target.type === 'leader' ? 4 : 0)
          } else {
            const rescue = preview.amount + preview.cleanses * 6
            if ((canStrike && !rescue) || (!pressure(target) && !(preview.cleanses && free(target)))) continue
            const defense = skill.stat === 'guard' || skill.stat === 'evade'
            if (!defense && (target.acted || (commander && !foes.some(v => M.inReach(s, target, v))))) continue
            score = 10 + rescue + (target.type === 'leader' ? 3 : target.hero ? 2 : 0) + (defense && target.hp <= 20 ? 2 : 0)
          }
          if (score > 0 && skill.school && !attack) score += Math.abs(skillInfo(caster,id,undefined,s).power) / 10
          if (score > best) {
            best = score
            command = { kind: 'skill', id: caster.id, skill: id, target: target.id }
          }
        }
      }
    }
    return command
  }

  Object.assign(M, { skills, registerSkill, skillInfo, abilities, skillTargets, skillPreview, skillCast, skillTurn, skillEffects, auraOf, skillAI, validSkills,
    skillPoints, skillCap, skillRegen, skillCost, restoreSP, fieldPower })
})()
