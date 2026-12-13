// Active skills spend the same action as an attack. Auras are evaluated from
// live positions, so a forecast may pass a copy of a unit at a proposed hex.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const label = (zh, en) => ({ zh, en })
  const skills = {}
  const character = {
    damage: label('伤害', 'damage'), guard: label('减伤', 'damage reduction'),
    accuracy: label('命中', 'accuracy'), evade: label('闪避', 'evasion'),
  }
  function change(stat, power) {
    const text = character[stat]
    const n = (power > 0 ? '+' : '−') + Math.abs(power)
    const percent = stat === 'damage' || stat === 'guard'
    return label(text.zh + ' ' + n + (percent ? '%' : ' 个百分点'), n + (percent ? '% ' : ' points of ') + text.en)
  }
  function healing(id, zh, en, reach, power, cleanse = false) {
    const description = label(
      '为一支友军恢复 ' + power + ' 点生命，另加施法者的治疗值' + (cleanse ? '，清除全部减益。' : '。'),
      'Restore ' + power + ' HP plus the caster’s healing to one ally.' + (cleanse ? ' Clear all debuffs.' : ''))
    skills[id] = { id, name: label(zh, en), description, kind: 'heal', group: 'heal', reach,
      power, enemy: false, duration: 0, cleanse }
  }
  function status(id, zh, en, reach, stat, power) {
    const enemy = power < 0, kind = enemy ? 'debuff' : 'buff'
    const text = change(stat, power)
    const description = enemy
      ? label('令一名敌人' + text.zh + '，覆盖其下次行动回合。', 'One foe gets ' + text.en + ' through its next turn.')
      : label('令一支友军' + text.zh + '，持续本回合和下个己方回合。', 'Give one ally ' + text.en + ' for this turn and your next turn.')
    skills[id] = { id, name: label(zh, en), description, kind, group: kind + '-' + stat,
      stat, power, enemy, reach, duration: enemy ? 1 : 2 }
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
    const shell = aura('熔岩背甲', 'Cinder plates', 1, 'guard', 12)
    Object.assign(auras, {
      briarhart: [shade, shade, wind], slagboar: [shell, bulwark, valor],
      mistlynx: [null, wind, valor], tidewyrm: [null, guard],
      glowmoth: [null, guard, shade], stormrook: [sight, sight, lookout],
    })
    Object.assign(actions, {
      slagboar: [null, null, 'fracture'], mistlynx: ['unlace', 'veil', 'unlace'],
      tidewyrm: ['wake', 'wake', 'wake'], glowmoth: ['dazzle', null, 'dazzle'],
      stormrook: [null, 'thunder', 'aim'],
    })
    Object.assign(cures, {
      briarhart: ['dewdrop', 'spring', 'dewdrop'], tidewyrm: [null, null, 'tide'],
      glowmoth: ['ray', 'spring', 'ray'],
    })
  }
  M.registerCreatureSkills = registerCreatureSkills
  registerCreatureSkills()
  const actionOf = u => ((u.side && dusk[u.type]) || actions[u.type])?.[u.branch ?? 0]
  const auraOf = u => u && auras[u.type]?.[u.branch ?? 0] || null
  function abilities(u) {
    if (!u || !M.unitTypes.includes(u.type)) return []
    const result = []
    if (M.stats(u).heal > 0) result.push(cures[u.type]?.[u.branch ?? 0] || 'aid')
    const skill = actionOf(u)
    if (skill) result.push(skill)
    return result
  }

  // A hostile cast after the recipient's turn must still cover a full turn
  // next round. Expiration follows the recipient, even if the caster falls.
  const live = (s, u, e) => s.round < e.until || (s.round === e.until && s.side < u.side)
  const expiry = (s, u, skill) => s.round + (u.side < s.side ? 1 : 0) + skill.duration
  const byId = (s, id) => s.units.find(u => u.id === id)
  const canAct = (s, u) => s.phase === 'playing' && u?.side === s.side && u.hp > 0 && !u.acted
  function previewFor(s, caster, skill, target) {
    if (!target || target.hp <= 0 || target.id === caster.id || skill.enemy !== (target.side !== caster.side) ||
        !M.inReach(s, caster, target, skill.reach)) return null
    const current = target.effects?.filter(e => live(s, target, e)) ?? []
    if (skill.kind !== 'heal') {
      if (current.some(e => skills[e.skill].group === skill.group)) return null
      return { amount: 0, cleanses: 0, duration: skill.duration, until: expiry(s, target, skill) }
    }
    const cleanses = skill.cleanse ? current.filter(e => skills[e.skill].enemy).length : 0
    const healing = skill.power + M.stats(caster).heal + (M.cityBonus?.(s, caster.side)?.healing ?? 0)
    const amount = Math.min(healing, Math.max(0, M.stats(target).hp - target.hp))
    return amount || cleanses ? { amount, cleanses, duration: 0 } : null
  }
  function skillTargets(s, id, skill) {
    const u = byId(s, id)
    if (!canAct(s, u) || !abilities(u).includes(skill)) return []
    return s.units.filter(v => previewFor(s, u, skills[skill], v)).map(v => v.id)
  }
  function skillPreview(s, id, skill, target) {
    const u = byId(s, id)
    if (!canAct(s, u) || !abilities(u).includes(skill)) return null
    return previewFor(s, u, skills[skill], byId(s, target))
  }
  function skillCast(s, action, events) {
    if (action?.kind !== 'skill') return false
    const { id, target, skill } = action
    const preview = skillPreview(s, id, skill, target)
    if (!preview) return false
    const caster = byId(s, id), receiver = byId(s, target)
    caster.mp = 0
    caster.acted = true
    if (preview.cleanses) {
      receiver.effects = receiver.effects.filter(e => !skills[e.skill].enemy)
      if (!receiver.effects.length) delete receiver.effects
    }
    if (preview.until) {
      receiver.effects ??= []
      receiver.effects.push({ skill, source: id, until: preview.until })
    }
    receiver.hp += preview.amount
    s.skillCasts = (s.skillCasts ?? 0) + 1
    events.push({ kind: 'skill', id, skill, target, amount: preview.amount })
    return true
  }
  function skillTurn(s) {
    delete s.skillCasts
    for (const u of s.units) {
      if (!u.effects) continue
      u.effects = u.effects.filter(e => live(s, u, e))
      if (!u.effects.length) delete u.effects
    }
  }
  function skillEffects(s, u) {
    const result = { damage: 0, guard: 0, accuracy: 0, evade: 0, list: [] }
    if (!u || u.hp <= 0) return result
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
      const skill = skills[e.skill]
      result[skill.stat] += skill.power
      result.list.push({ ...skill, until: e.until, source: e.source })
    }
    return result
  }
  function validSkills(s) {
    if (s.skillCasts !== undefined && (!Number.isInteger(s.skillCasts) || s.skillCasts < 1 || s.skillCasts > 10000)) return false
    for (const u of s.units) {
      if (u.effects === undefined) continue
      if (!Array.isArray(u.effects) || !u.effects.length || u.effects.length > 8) return false
      const seen = new Set()
      for (const e of u.effects) {
        if (!e || Object.keys(e).length !== 3 || typeof e.skill !== 'string' || !Object.hasOwn(skills, e.skill) ||
            !Number.isInteger(e.source) || e.source < 1 || e.source === u.id || e.source >= s.nextId ||
            !Number.isInteger(e.until) || !live(s, u, e)) return false
        const skill = skills[e.skill], caster = byId(s, e.source)
        if (skill.kind === 'heal' || seen.has(skill.group) || e.until < 1 + skill.duration ||
            e.until > s.round + skill.duration + Number(skill.enemy && s.side > u.side)) return false
        if (caster) {
          if (skill.enemy !== (caster.side !== u.side)) return false
          const roles = (caster.side && dusk[caster.type]) || actions[caster.type]
          if (!roles?.includes(skill.id)) return false
        }
        seen.add(skill.group)
      }
    }
    return true
  }

  // A spell should not delay an objective or replace a good attack. The AI
  // budgets one support action per side, without restricting human players.
  function skillAI(s) {
    if (s.phase !== 'playing' || s.skillCasts) return null
    const allies = s.units.filter(u => u.side === s.side && u.hp > 0)
    const foes = s.units.filter(u => u.side !== s.side && u.hp > 0)
    if (!foes.length) return null
    const free = u => !u.acted && !u.guard && s.mission?.carrier !== u.id && !M.missionReserved?.(s, u)
    const ready = allies.filter(free)
    const pressure = u => foes.some(v => M.inReach(s, v, u))
    const goal = !s.side && (s.mission?.done?.includes(false) || (s.puzzles && !M.puzzleSolved?.(s, 3)))
    let best = 0, command = null
    for (const caster of ready) {
      const close = foes.some(v => M.distance(v, caster) === 1)
      const canStrike = close || foes.some(v => M.inReach(s, caster, v))
      for (const id of abilities(caster)) {
        const skill = skills[id]
        if (skill.kind !== 'heal' && (close || goal || caster.type === 'leader')) continue
        for (const target of skill.enemy ? foes : allies) {
          const preview = previewFor(s, caster, skill, target)
          if (!preview) continue
          let score = 0
          if (skill.kind === 'heal') {
            const critical = target.hp * 2 <= M.stats(target).hp
            const hero = target.type === 'leader'
            if ((canStrike || goal) && !(critical && (hero || pressure(target)))) continue
            if (preview.amount < 8 && !(preview.cleanses && pressure(target))) continue
            score = preview.amount + preview.cleanses * 5 + (critical ? 7 : 0) + (hero ? 6 : 0)
          } else if (skill.enemy) {
            // Set up a hit only if another ally can exploit it immediately.
            const attackers = ready.filter(u => u !== caster && M.inReach(s, u, target)).length
            if (!attackers || (canStrike && attackers < 2) || target.hp <= 10) continue
            score = 7 + Math.min(attackers, 3) * 2 + (target.type === 'leader' ? 4 : 0)
          } else {
            if (canStrike || !pressure(target)) continue
            const defense = skill.stat === 'guard' || skill.stat === 'evade'
            if (!defense && target.acted) continue
            score = 10 + (target.type === 'leader' ? 3 : 0) + (defense && target.hp <= 20 ? 2 : 0)
          }
          if (score > best) {
            best = score
            command = { kind: 'skill', id: caster.id, skill: id, target: target.id }
          }
        }
      }
    }
    return command
  }

  Object.assign(M, { skills, abilities, skillTargets, skillPreview, skillCast, skillTurn, skillEffects, auraOf, skillAI, validSkills })
})()
