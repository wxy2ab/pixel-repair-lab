// Compare each item with an empty slot. Inventory counts, swaps and locks
// belong to the caller, so equipped and unequipped copies have the same value.
;(() => {
  'use strict'
  const M = globalThis.MV
  const rating = (score, zh, en) => ({ score: Math.round(score), reason: { zh, en } })
  const front = unit => ['line', 'armor'].includes(M.formation(unit))

  function gearAdvisor(s, unit, item) {
    const gear = M.items[item]
    if (!unit || unit.side !== 0 || unit.wild != null || gear?.kind !== 'equip' ||
        (gear.heroOnly && unit.type !== 'leader' && !unit.hero))
      return rating(0, '', '')

    // Use live ranks: a hero's borrowed attacks, extra strikes from training,
    // and the wearer's tempering all affect the return from an upgrade.
    const bare = { ...unit, gear: undefined }
    const rank = M.stats(bare), worn = M.stats({ ...bare, gear: item })
    const gain = key => (worn[key] ?? 0) - (rank[key] ?? 0)
    const hp = gain('hp'), heal = gain('heal'), mp = gain('mp'), evade = gain('evade')
    const damage = worn.attacks[0].damage - rank.attacks[0].damage
    const hits = Math.max(...rank.attacks.map(a => a.strikes))
    const lord = unit.type === 'leader', hero = !!unit.hero
    const hurt = unit.hp * 2 <= rank.hp
    if (item === 'crown') {
      return rating(132 + (lord ? 18 : hero ? 9 : 0) + damage * hits,
        '全军每击伤害 +2，多顶不叠加', '+2 per allied strike, crowns do not stack')
    }
    if (item === 'phoenix') {
      const restored = Math.ceil(rank.hp / 2)
      // Prioritize one-use rescues for lords and wounded allies. Healthy
      // specialists should still prefer their best permanent equipment.
      return rating(42 + (lord ? 78 : hero ? 18 : 0) + Math.min(12, restored / 3) + (hurt ? 30 : 0) + evade,
        '抵挡致命一击，恢复 ' + restored + ' 生命', 'Survive a fatal hit with ' + restored + ' HP')
    }

    const role = M.formation(bare)
    const melee = rank.attacks[0].range === 'melee'
    const close = rank.attacks.some(a => a.range === 'melee')
    const ranged = rank.reach > 1
    const mobile = melee && ['blade', 'rider', 'wing'].includes(rank.attacks[0].school)
    const defender = front(bare) || (lord && melee)
    const healer = rank.heal > 0 || role === 'mend'

    // gearFit checks for actual pincers, screens, protective auras and
    // injured neighbors. Hide unseen units *before* projecting the fight:
    // even a hidden bystander could otherwise change a visible duel.
    const placed = Array.isArray(s?.units) && Number.isInteger(s.chapter) &&
      Number.isInteger(unit.x) && Number.isInteger(unit.y)
    const units = placed ? s.units.filter(v => !v.side || !s.fog || M.explored?.(s, v))
      .map(v => (v === unit || v.id != null && v.id === unit.id) ? bare : v) : []
    const adjacent = units.filter(v => !v.side && M.distance(v, bare) === 1)
    const terrain = placed ? M.atLayer(s, bare.z).tiles[bare.y][bare.x] : null
    const fit = units.includes(bare) && M.gearFit ? M.gearFit({ ...s, units }, bare, item) : 0

    // Each point of strike damage scales with one attack sequence, never
    // the sum of mutually exclusive weapons. Weight HP by expected exposure
    // and healing by the unit's role. A local opening is a bounded bonus.
    const attack = damage * (3 + hits * 2 + Number(ranged))
    const armor = hp * (defender ? 1 : melee ? .8 : .5)
    const dodge = evade * (melee || hurt ? 1.1 : .9) * Math.max(.5, 1 - (rank.evade ?? 0) / 50)
    const movement = mp * (mobile ? 8 : melee ? 5 : 4)
    const healing = heal * (role === 'mend' ? 4.4 : healer ? 3.6 : role === 'spell' ? 2.1 : 1.35)
    const combat = M.gearCombat({ ...bare, gear: item })
    const protection = (combat.physicalDefense ?? 0) * (defender ? 1.8 : melee ? 1.4 : .9) +
      (combat.magicDefense ?? 0) * (melee ? 1.4 : 1.1)
    const value = 2 + attack + armor + dodge + movement + healing + protection + Math.min(14, fit * 1.4)
    const support = Math.min(3, adjacent.length) * 2
    const rate = (extra, zh, en) => rating(value + extra, zh, en)
    if (item === 'trueglass') {
      // A hit bonus is worth the damage prevented from missing. Discount
      // accuracy already present on trained units and magical attacks.
      // Compare against 25 evasion, with 23 points left to the 98% cap.
      const aim = gain('accuracy')
      const expected = (power, magic) => power * Math.min(aim, Math.max(0,
        23 - (rank.accuracy ?? 0) - (magic ? 8 : 0))) / 100
      const spells = (M.abilities?.(bare) ?? []).map(id => M.skills[id]).filter(a => a?.kind === 'attack')
      const best = Math.max(...rank.attacks.map(a => expected(a.damage * a.strikes, a.magic)),
        ...spells.map(a => expected(a.power, a.school === 'magic' || a.damageType === 'magic')))
      return rate(Math.min(45, best * 7), `命中 +${aim}，对林地和丘陵目标有利`,
        `+${aim} accuracy, stronger against woods and hills`)
    }
    if (item === 'lamellar')
      return rate(defender ? 9 : 2, `物防 +15，魔防 +${combat.magicDefense}，护桥守路`,
        `+15 physical, +${combat.magicDefense} magic defense on the front line`)
    if (combat.crit || combat.magicDamage) {
      // A caster's spell can be a better use of their turn than a weak
      // sidearm. Price the better channel, never sum mutually exclusive hits.
      const spells = (M.abilities?.(bare) ?? []).map(id => M.skills[id]).filter(a => a?.kind === 'attack')
      const power = (type, base) => {
        const magic = type === 'magic'
        const room = 45 - (magic ? rank.magicCrit ?? 0 : rank.crit ?? 0)
        const crit = type === 'true' ? 0 : Math.min(combat.crit ?? 0, Math.max(0, room))
        const bonus = combat.allDamage ?? (magic ? combat.magicDamage : type === 'physical' ? combat.physicalDamage : 0) ?? 0
        return base * (bonus + crit * .5) / 100
      }
      const best = Math.max(...rank.attacks.map(a => power(a.magic ? 'magic' : 'physical', a.damage * a.strikes)),
        ...spells.map(a => power(a.damageType ?? (a.school === 'skill' ? 'physical' : 'magic'), a.power)))
      const score = Math.min(55, best * 6)
      if (item === 'keenlens')
        return rate(score + (ranged && !rank.attacks[0].magic ? 7 : 0), `物理增伤 14%，暴击 +${combat.crit}`,
          `+14% physical damage, +${combat.crit} critical chance`)
      if (item === 'moonquartz')
        return rate(score + (rank.attacks[0].magic && adjacent.length ? 6 : 0), `魔法增伤 ${combat.magicDamage}%，魔防 +8`,
          `+${combat.magicDamage}% magic damage, +8 magic defense`)
      return rate(score + support + (spells.some(a => a.damageType === 'true') ? 13 : 0),
        `所有伤害 +${combat.allDamage}%，含真实伤害`, `+${combat.allDamage}% to all damage including true hits`)
    }
    switch (item) {
      case 'riftbrand':
        return rate(hits >= 4 ? 6 : 2, `每击 +${damage}，克制重甲与卫队`, `+${damage} per hit, stronger against armor and line`)
      case 'wardglass':
        return rate(support, `治疗可达 ${worn.heal}，守护据点邻军`, `${worn.heal} healing, guard allies on strategic tiles`)
      case 'deepheart':
        return rate(defender ? 17 : 0, `生命上限 +${hp}，山丘和城防反击增伤`, `+${hp} HP, stronger counters on hills and walls`)
      case 'daystar':
        return rate(mobile || ranged ? 9 : 2, `每击 +${damage}，优先打击满血敌军`, `+${damage} per hit, stronger against fresh targets`)
      case 'nightbloom':
        return rate(support, `治疗可达 ${worn.heal}，掩护被围攻的邻军`, `${worn.heal} healing, protect surrounded allies`)
      case 'jetstream':
        return rate(rank.reach >= 3 ? 22 : 0, `移动上限 +${mp}，闪避 +${evade}`, `+${mp} move and +${evade} evasion`)
      case 'prism':
        return rate(0, `最多 ${hits} 击，每击伤害 +${damage}`, `Up to ${hits} strikes at +${damage} damage each`)
      case 'boots':
        return melee ? rate(mobile ? 7 : 3, `移动上限 +${mp}，近战夹击增伤`, `+${mp} move, stronger melee pincers`)
          : rate(0, `移动上限 +${mp}，便于拉开距离`, `+${mp} move to keep your distance`)
      case 'cloak':
        return rate((terrain === 'f' ? 7 : 0) + (hurt ? 4 : 0),
          `闪避 +${evade}，林中抵御远射`, `+${evade} evasion, ranged cover in woods`)
      case 'bell':
        return rate(support, `治疗可达 ${worn.heal}，保护低血量邻军`,
          `${worn.heal} healing, guard allies at ≤50% HP`)
      case 'emberseal':
        return rate(ranged ? 5 : 2, `最多 ${hits} 击，每击 +${damage}，攻城增伤`, `Up to ${hits} hits at +${damage} each, stronger sieges`)
      case 'drakeplate':
        return melee || defender ? rate(defender ? 15 : 6, `生命上限 +${hp}，抵御近战围攻`, `+${hp} max HP, resist melee swarms`)
          : rate(0, `最多 ${hits} 击，每击 +${damage}`, `Up to ${hits} strikes at +${damage} damage each`)
      case 'cloudstep':
        if (placed && !adjacent.length && !unit.transport && M.groundPower(bare, terrain) > 0)
          return rate(8, '独处优势地形，普攻伤害 +16%', 'Solo on favored ground, +16% strike damage')
        return rate(0, `移动上限 +${mp}，闪避 +${evade}`, `+${mp} move and +${evade} evasion`)
      case 'starlamp':
        return healer ? rate(support, `治疗可达 ${worn.heal}，邻军抵御魔法普攻`, `${worn.heal} healing, guard allies from magic strikes`)
          : rate(support, `获得主动治疗，治疗量 +${heal}`, `Gain a healing skill and +${heal} healing`)
      case 'oathblade':
        return close ? rate((defender ? 6 : melee ? 4 : 0) + (adjacent.length ? 3 : 0),
          `每击 +${damage}，靠近友军强化近战反击`, `+${damage} per hit, melee counters gain near allies`)
          : rate(0, `每击 +${damage}，生命上限 +${hp}`, `+${damage} per hit, +${hp} max HP`)
      case 'mistorb':
        return ranged ? rate(adjacent.some(front) ? 9 : 4,
          `治疗 +${heal}，紧邻前排远攻增伤`, `+${heal} healing, stronger shots near guards`)
          : rate(0, `治疗 +${heal}，闪避 +${evade}`, `+${heal} healing and +${evade} evasion`)
      case 'sunlance':
        return rate(mobile ? 8 : ranged ? 5 : 3, `每击 +${damage}，移动上限 +${mp}`, `+${damage} per strike and +${mp} move`)
      case 'moonaegis':
        return rate(support + (defender ? 4 : 0), `治疗 +${heal}，保护邻军抵御远射`, `+${heal} healing, ranged cover for allies`)
      case 'lionheart':
        return rate((defender ? 16 : 0) + (adjacent.length ? 0 : 5),
          `每击 +${damage}，生命上限 +${hp}`, `+${damage} per strike and +${hp} max HP`)
      case 'starveil':
        return rate(support, `治疗可达 ${worn.heal}，行动后帮邻军抵御反击`, `${worn.heal} healing, act to guard allies from counters`)
      default:
        return rate(0, gear.name.zh, gear.name.en)
    }
  }
  M.gearAdvisor = gearAdvisor
})()
