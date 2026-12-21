import { tx, type Active, type SkillDef, type SoldierStats, type SpecDef, type TowerDef, type TowerKind, type TowerStats } from './types'

// Levels 1–4 raise the base tower. Level 5 picks one specialization; each
// specialization then trains three to five skills up to rank 3.
const pct = (v: number) => Math.round(v * 100) + '%'
const at = <T,>(values: T[], rank: number) => values[Math.max(0, Math.min(values.length, rank) - 1)]

function skill(id: string, zh: string, en: string, cost: [number, number, number],
  desc: (rank: number) => [string, string], apply: (s: TowerStats, rank: number) => void): SkillDef {
  return { id, name: tx(zh, en), cost, desc: rank => { const [a, b] = desc(rank); return tx(a, b) }, apply }
}
function spec(id: string, zh: string, en: string, color: string, cost: number, descZh: string, descEn: string,
  apply: (s: TowerStats) => void, skills: SkillDef[]): SpecDef {
  return { id, name: tx(zh, en), desc: tx(descZh, descEn), color, cost, apply, skills }
}
const scaleDmg = (s: TowerStats, mul: number) => { s.dmg = [s.dmg[0] * mul, s.dmg[1] * mul] }
type Barrage = Extract<Active, { kind: 'barrage' }>
const barrageOf = (s: TowerStats): Barrage => {
  const found = s.actives.find((a): a is Barrage => a.kind === 'barrage')
  if (found) return found
  const made: Barrage = { kind: 'barrage', cd: 30, dmg: 120, type: 'physical' }
  s.actives.push(made)
  return made
}
const soldier = (s: TowerStats) => s.soldiers!
const SKILL_LO: [number, number, number] = [110, 150, 200]
const SKILL: [number, number, number] = [140, 190, 250]
const SKILL_HI: [number, number, number] = [170, 230, 300]

const archer: TowerDef = {
  kind: 'archer', name: tx('箭塔', 'Archer Tower'), role: tx('快速物理单体，可对空', 'Fast physical shots, hits air'),
  style: 'arrow', type: 'physical', targets: 'both', speed: 'fast', area: 'single', color: '#5aa0e8', headHeight: 1.95,
  levels: [
    { cost: 70, dmg: [4, 7], interval: .8, range: 7 },
    { cost: 100, dmg: [7, 11], interval: .75, range: 7.5 },
    { cost: 140, dmg: [11, 16], interval: .7, range: 8 },
    { cost: 200, dmg: [16, 24], interval: .6, range: 8.6 },
  ],
  specs: [
    spec('marksman', '神射手', 'Marksmen', '#f2c14e', 260, '射程 +2，伤害 +40%。', 'Range +2 and damage +40%.',
      s => { s.range += 2; scaleDmg(s, 1.4) }, [
        skill('headshot', '致命一击', 'Headshot', SKILL, r => [`${at([12, 18, 24], r)}% 几率造成 3 倍伤害`, `${at([12, 18, 24], r)}% chance to deal triple damage`],
          (s, r) => { s.crit = { chance: at([.12, .18, .24], r), mult: 3 } }),
        skill('piercing', '穿甲箭', 'Piercing Arrows', SKILL, r => [`无视 ${pct(at([.25, .4, .55], r))} 护甲，并削减目标护甲`, `Ignores ${pct(at([.25, .4, .55], r))} armor and shreds it`],
          (s, r) => { s.armorPen = at([.25, .4, .55], r); s.shred = { armor: at([.1, .15, .2], r), t: 4 } }),
      ]),
    spec('ranger', '游侠连射', 'Rangers', '#6fcf6b', 240, '攻速 +35%。', 'Attack speed +35%.',
      s => { s.interval /= 1.35 }, [
        skill('multishot', '多重射击', 'Multishot', SKILL, r => [`同时射击 ${1 + r} 个目标`, `Shoots ${1 + r} targets at once`],
          (s, r) => { s.targetsCount = 1 + r }),
        skill('arrowstorm', '箭雨', 'Arrow Storm', SKILL_HI, r => [`每 ${at([10, 9, 8], r)} 秒向敌群降下箭雨，造成 ${at([45, 80, 120], r)} 物理伤害`, `Every ${at([10, 9, 8], r)}s rains ${at([45, 80, 120], r)} physical damage on a crowd`],
          (s, r) => { s.actives.push({ kind: 'rain', cd: at([10, 9, 8], r), dmg: at([45, 80, 120], r), type: 'physical', r: 2.6, air: true, fx: 'arrows' }) }),
      ]),
    spec('venom', '毒箭', 'Venom Archers', '#8ad14a', 240, '箭矢附带 5 点每秒的真实毒伤。', 'Arrows add 5 true poison damage per second.',
      s => { s.poison = { dps: 5, t: 3 } }, [
        skill('toxin', '剧毒', 'Deadly Toxin', SKILL, r => [`毒伤提高到每秒 ${at([11, 17, 25], r)}`, `Poison rises to ${at([11, 17, 25], r)} per second`],
          (s, r) => { s.poison = { dps: at([11, 17, 25], r), t: 3 } }),
        skill('plague', '瘟疫云', 'Plague Cloud', SKILL_HI, r => [`每 ${at([12, 11, 10], r)} 秒在目标处留下毒云，每秒 ${at([16, 26, 38], r)} 真实伤害并减速`, `Every ${at([12, 11, 10], r)}s leaves a cloud dealing ${at([16, 26, 38], r)} true damage per second and slowing`],
          (s, r) => { s.actives.push({ kind: 'zone', cd: at([12, 11, 10], r), r: 2.2, dur: 3.5, dps: at([16, 26, 38], r), type: 'true', slow: .25, fx: 'poison' }) }),
      ]),
  ],
}

const rocket: TowerDef = {
  kind: 'rocket', name: tx('火箭塔', 'Rocket Tower'), role: tx('追踪火箭范围爆炸，可对空', 'Homing rockets with blasts, hits air'),
  style: 'rocket', type: 'physical', targets: 'both', speed: 'slow', area: 'splash', color: '#e8603c', headHeight: 1.45,
  levels: [
    { cost: 120, dmg: [12, 20], interval: 2.2, range: 8, splash: 1.3 },
    { cost: 160, dmg: [20, 32], interval: 2.1, range: 8.5, splash: 1.4 },
    { cost: 220, dmg: [32, 50], interval: 2, range: 9, splash: 1.5 },
    { cost: 300, dmg: [50, 76], interval: 1.9, range: 9.6, splash: 1.6 },
  ],
  specs: [
    spec('doomsday', '末日发射井', 'Doomsday Silo', '#ff5a3c', 300, '伤害 +30%，每 30 秒发射一次全屏火箭，命中地图上的全部敌人。',
      'Damage +30%. Every 30s a map-wide salvo hits every enemy on the map.',
      s => { scaleDmg(s, 1.3); s.actives.push({ kind: 'barrage', cd: 30, dmg: 120, type: 'physical' }) }, [
        skill('salvo', '天穹齐射', 'Sky Salvo', SKILL_HI, r => [`全屏火箭每 ${at([26, 22, 18], r)} 秒一次，每发 ${at([200, 320, 480], r)} 伤害`, `The map-wide salvo fires every ${at([26, 22, 18], r)}s for ${at([200, 320, 480], r)} damage each`],
          (s, r) => { const b = barrageOf(s); b.cd = at([26, 22, 18], r); b.dmg = at([200, 320, 480], r) }),
        skill('concussion', '震荡弹头', 'Concussion Warheads', SKILL, r => [`全屏火箭击晕 ${at([.6, .9, 1.2], r)} 秒，并点燃每秒 ${at([10, 18, 28], r)} 魔法伤害`, `The salvo stuns for ${at([.6, .9, 1.2], r)}s and burns for ${at([10, 18, 28], r)} magic per second`],
          (s, r) => { const b = barrageOf(s); b.stun = at([.6, .9, 1.2], r); b.burn = at([10, 18, 28], r) }),
      ]),
    spec('swarm', '蜂群火箭', 'Swarm Pods', '#ffb347', 280, '每次齐射 3 枚火箭追踪不同目标，单发伤害 -35%。', 'Each volley sends 3 rockets at different targets, 35% less per rocket.',
      s => { s.targetsCount = 3; scaleDmg(s, .65) }, [
        skill('ripple', '多管齐射', 'Ripple Fire', SKILL, r => [`每次齐射 ${3 + r} 枚火箭`, `Each volley fires ${3 + r} rockets`],
          (s, r) => { s.targetsCount = 3 + r }),
        skill('thermite', '铝热弹头', 'Thermite', SKILL, r => [`爆炸点燃敌人，每秒 ${at([10, 16, 24], r)} 魔法伤害`, `Blasts burn for ${at([10, 16, 24], r)} magic per second`],
          (s, r) => { s.burn = { dps: at([10, 16, 24], r), t: 3 } }),
      ]),
    spec('seeker', '猎空导弹', 'Sky Seeker', '#7fc8ff', 280, '对空伤害 ×2，射程 +2。', 'Double damage against flyers and range +2.',
      s => { s.airMul = 2; s.range += 2 }, [
        skill('lockon', '锁定标记', 'Lock-on', SKILL, r => [`命中后目标受到的伤害 +${at([10, 16, 22], r)}%`, `Hit enemies take ${at([10, 16, 22], r)}% more damage`],
          (s, r) => { s.mark = { amp: at([.1, .16, .22], r), t: 4 } }),
        skill('flak', '高爆破片', 'Flak Burst', SKILL_HI, r => [`爆炸范围 +${at([30, 50, 70], r)}%，削减 ${at([15, 25, 35], r)}% 护甲`, `Blast radius +${at([30, 50, 70], r)}% and shreds ${at([15, 25, 35], r)}% armor`],
          (s, r) => { s.splash *= 1 + at([.3, .5, .7], r); s.shred = { armor: at([.15, .25, .35], r), t: 4 } }),
      ]),
  ],
}

const balloonCrew = (count: number, speed: number) => (s: TowerStats) => { s.balloons = { count, speed } }
const balloon: TowerDef = {
  kind: 'balloon', name: tx('气球塔', 'Balloon Tower'), role: tx('放出缓慢飘行的轰炸气球，全图攻击', 'Slow bomber balloons that roam the whole map'),
  style: 'balloon', type: 'physical', targets: 'both', speed: 'slow', area: 'splash', color: '#f27bb0', headHeight: 2.3,
  levels: [
    { cost: 120, dmg: [10, 16], interval: 2.3, range: 99, splash: 1.3, extra: balloonCrew(1, .9) },
    { cost: 150, dmg: [16, 26], interval: 2.2, range: 99, splash: 1.4, extra: balloonCrew(1, 1) },
    { cost: 200, dmg: [22, 34], interval: 2.1, range: 99, splash: 1.5, extra: balloonCrew(2, 1.1) },
    { cost: 270, dmg: [32, 50], interval: 2, range: 99, splash: 1.6, extra: balloonCrew(2, 1.2) },
  ],
  specs: [
    spec('bombers', '轰炸飞艇', 'Bomber Blimps', '#ff8a5c', 270, '炸弹伤害 +50%，爆炸范围更大。', 'Bombs deal 50% more and blast wider.',
      s => { scaleDmg(s, 1.5); s.splash *= 1.25 }, [
        skill('payload', '重磅炸弹', 'Heavy Payload', SKILL, r => [`炸弹伤害再 +${at([20, 40, 60], r)}%，35% 几率击晕 ${at([.4, .6, .8], r)} 秒`, `Bombs deal ${at([20, 40, 60], r)}% more and have a 35% chance to stun for ${at([.4, .6, .8], r)}s`],
          (s, r) => { scaleDmg(s, 1 + at([.2, .4, .6], r)); s.stun = { chance: .35, t: at([.4, .6, .8], r) } }),
        skill('carpet', '地毯轰炸', 'Carpet Bombing', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒，每只气球沿着敌人的路线投下 ${at([4, 5, 6], r)} 枚炸弹`, `Every ${at([12, 10, 8], r)}s each balloon drops ${at([4, 5, 6], r)} bombs along the enemy route`],
          (s, r) => { if (s.balloons) s.balloons.carpet = { cd: at([12, 10, 8], r), count: at([4, 5, 6], r) } }),
      ]),
    spec('fleet', '气球舰队', 'Balloon Fleet', '#7fd4ff', 280, '多放 1 只气球，飘行速度 +30%。', 'One more balloon and 30% faster drifting.',
      s => { if (s.balloons) { s.balloons.count += 1; s.balloons.speed *= 1.3 } }, [
        skill('squadron', '编队飞行', 'Squadron', SKILL_HI, r => [`再多 ${r} 只气球`, `${r} more balloon${r > 1 ? 's' : ''}`],
          (s, r) => { if (s.balloons) s.balloons.count += r }),
        skill('tailwind', '顺风', 'Tailwind', SKILL, r => [`飘行速度 +${at([20, 35, 50], r)}%，投弹间隔 -${at([10, 18, 25], r)}%`, `Drift ${at([20, 35, 50], r)}% faster and bomb ${at([10, 18, 25], r)}% more often`],
          (s, r) => { if (s.balloons) s.balloons.speed *= 1 + at([.2, .35, .5], r); s.interval *= 1 - at([.1, .18, .25], r) }),
      ]),
    spec('storm', '雷暴气球', 'Storm Balloons', '#b18cff', 290, '炸弹改为魔法雷击，并向附近敌人弹跳 2 次。', 'Bombs turn into magic thunderbolts that jump to 2 nearby foes.',
      s => { s.type = 'magic'; s.chains = 2; s.chainFalloff = .75 }, [
        skill('thunderhead', '雷云', 'Thunderhead', SKILL, r => [`雷击弹跳 ${2 + r} 次`, `Thunderbolts jump ${2 + r} times`],
          (s, r) => { s.chains = 2 + r }),
        skill('hail', '冰雹', 'Hailstorm', SKILL, r => [`命中减速 ${at([25, 35, 45], r)}%`, `Hits slow by ${at([25, 35, 45], r)}%`],
          (s, r) => { s.slow = { f: 1 - at([.25, .35, .45], r), t: 2 } }),
      ]),
  ],
}

// Neutral towers: found on some maps, upgraded with gold, never sold and never specialised.
const sentinel: TowerDef = {
  kind: 'sentinel', neutral: true, name: tx('远古守护塔', 'Ancient Sentinel'), role: tx('中立古塔，魔法光束可对空', 'Neutral relic whose magic beam hits air'),
  style: 'magic', type: 'magic', targets: 'both', speed: 'medium', area: 'single', color: '#5fe0b0', headHeight: 2.35,
  levels: [
    { cost: 0, dmg: [12, 18], interval: 1.2, range: 7.5 },
    { cost: 110, dmg: [22, 32], interval: 1.15, range: 8 },
    { cost: 160, dmg: [36, 52], interval: 1.1, range: 8.5 },
    { cost: 230, dmg: [58, 82], interval: 1, range: 9.2, extra: s => { s.mrShred = { mr: .15, t: 3 } } },
  ],
  specs: [],
}
const watchtower: TowerDef = {
  kind: 'watchtower', neutral: true, name: tx('古老箭楼', 'Old Watchtower'), role: tx('中立箭楼，快速连射可对空', 'Neutral tower with rapid bolts, hits air'),
  style: 'arrow', type: 'physical', targets: 'both', speed: 'fast', area: 'single', color: '#d9b26a', headHeight: 1.9,
  levels: [
    { cost: 0, dmg: [5, 8], interval: .6, range: 7.5 },
    { cost: 100, dmg: [9, 14], interval: .55, range: 8 },
    { cost: 150, dmg: [14, 21], interval: .5, range: 8.5 },
    { cost: 220, dmg: [20, 30], interval: .45, range: 9, targets: 2 },
  ],
  specs: [],
}

const footman: Partial<SoldierStats> = { model: 'footman', count: 3, interval: 1, respawn: 10, mr: 0 }
const barracks: TowerDef = {
  kind: 'barracks', name: tx('兵营', 'Barracks'), role: tx('派出步兵拦截地面敌人', 'Footmen block ground enemies'),
  style: 'barracks', type: 'physical', targets: 'ground', speed: 'medium', area: 'soldiers', color: '#4f7fd6', headHeight: 0,
  levels: [
    { cost: 90, dmg: [2, 4], interval: 1, range: 5.5, soldiers: { ...footman, hp: 60, dmg: [2, 4], armor: .1 } },
    { cost: 110, dmg: [4, 6], interval: 1, range: 5.5, soldiers: { ...footman, hp: 90, dmg: [4, 6], armor: .2 } },
    { cost: 150, dmg: [6, 9], interval: 1, range: 6, soldiers: { ...footman, hp: 130, dmg: [6, 9], armor: .3 } },
    { cost: 210, dmg: [9, 13], interval: 1, range: 6, soldiers: { ...footman, hp: 180, dmg: [9, 13], armor: .4 } },
  ],
  specs: [
    spec('paladin', '圣骑士', 'Paladins', '#ffd76a', 250, '生命 +50%，护甲 +10%，脱战回血。', 'Health +50%, armor +10% and regeneration.',
      s => { const u = soldier(s); u.hp *= 1.5; u.armor += .1; u.regen = 6; u.tint = '#ffe6a0' }, [
        skill('holylight', '圣光', 'Holy Light', SKILL, r => [`每 6 秒为伤势最重的队友恢复 ${at([30, 50, 75], r)} 生命`, `Every 6s heals the most injured ally for ${at([30, 50, 75], r)}`],
          (s, r) => { soldier(s).heal = { amount: at([30, 50, 75], r), cd: 6 } }),
        skill('aegis', '神圣庇护', 'Aegis', SKILL, r => [`${at([15, 25, 35], r)}% 几率完全格挡攻击`, `${at([15, 25, 35], r)}% chance to block an attack`],
          (s, r) => { soldier(s).dodge = at([.15, .25, .35], r) }),
      ]),
    spec('berserker', '狂战士', 'Berserkers', '#e0563b', 250, '伤害 +80%，攻速 +25%。', 'Damage +80% and attack speed +25%.',
      s => { const u = soldier(s); u.dmg = [u.dmg[0] * 1.8, u.dmg[1] * 1.8]; u.interval /= 1.25; u.tint = '#ff9f8a' }, [
        skill('bloodlust', '嗜血', 'Bloodlust', SKILL, r => [`造成伤害的 ${at([15, 25, 35], r)}% 转为生命`, `Heals for ${at([15, 25, 35], r)}% of damage dealt`],
          (s, r) => { soldier(s).lifesteal = at([.15, .25, .35], r) }),
        skill('cleave', '横扫', 'Cleave', SKILL_HI, r => [`攻击波及周围敌人，造成 ${at([40, 60, 80], r)}% 伤害`, `Attacks splash nearby enemies for ${at([40, 60, 80], r)}%`],
          (s, r) => { soldier(s).cleave = { r: 1.4, frac: at([.4, .6, .8], r) } }),
      ]),
    spec('guardian', '盾卫', 'Guardians', '#7aa7e6', 230, '多一名士兵，生命 +30%，护甲 +25%。', 'One more soldier, health +30% and armor +25%.',
      s => { const u = soldier(s); u.count += 1; u.hp *= 1.3; u.armor += .25; u.tint = '#c4dcff' }, [
        skill('taunt', '挑衅', 'Taunt', SKILL, r => [`每名士兵可同时拦住 ${1 + at([1, 1, 2], r)} 个敌人`, `Each soldier blocks ${1 + at([1, 1, 2], r)} enemies`],
          (s, r) => { soldier(s).multiBlock = at([1, 1, 2], r); if (r >= 2) soldier(s).hp *= 1.15 }),
        skill('bulwark', '铁壁', 'Bulwark', SKILL, r => [`反弹 ${at([12, 22, 32], r)}% 近战伤害，护甲再 +${at([10, 15, 20], r)}%`, `Reflects ${at([12, 22, 32], r)}% melee damage, armor +${at([10, 15, 20], r)}%`],
          (s, r) => { const u = soldier(s); u.thorns = at([.12, .22, .32], r); u.armor += at([.1, .15, .2], r) }),
      ]),
  ],
}

const mage: TowerDef = {
  kind: 'mage', name: tx('魔法塔', 'Mage Tower'), role: tx('魔法伤害无视护甲，可对空', 'Magic bolts ignore armor, hits air'),
  style: 'magic', type: 'magic', targets: 'both', speed: 'slow', area: 'single', color: '#9b6bff', headHeight: 2.6,
  levels: [
    { cost: 100, dmg: [9, 17], interval: 1.5, range: 6.5 },
    { cost: 130, dmg: [16, 28], interval: 1.5, range: 7 },
    { cost: 180, dmg: [26, 44], interval: 1.4, range: 7.5 },
    { cost: 250, dmg: [40, 66], interval: 1.3, range: 8 },
  ],
  specs: [
    spec('arcane', '奥术', 'Arcane Sanctum', '#b06cff', 280, '伤害 +50%。', 'Damage +50%.', s => scaleDmg(s, 1.5), [
      skill('disintegrate', '分解', 'Disintegrate', SKILL_HI, r => [`每 ${at([18, 15, 12], r)} 秒分解范围内生命最高的非首领敌人，对首领造成 ${at([500, 850, 1300], r)} 伤害`, `Every ${at([18, 15, 12], r)}s erases the toughest non-boss, or deals ${at([500, 850, 1300], r)} to a boss`],
        (s, r) => { s.actives.push({ kind: 'strike', cd: at([18, 15, 12], r), dmg: at([500, 850, 1300], r), type: 'magic', execute: true, fx: 'arcane' }) }),
      skill('overload', '奥术涌动', 'Arcane Surge', SKILL, r => [`命中削弱 ${at([12, 18, 25], r)}% 魔抗`, `Hits strip ${at([12, 18, 25], r)}% magic resistance`],
        (s, r) => { s.mrShred = { mr: at([.12, .18, .25], r), t: 4 } }),
    ]),
    spec('chrono', '时空', 'Chronomancers', '#5fd3ff', 260, '命中减速 35%。', 'Hits slow by 35%.', s => { s.slow = { f: .65, t: 2 } }, [
      skill('timewarp', '时光倒流', 'Time Warp', SKILL_HI, r => [`每 ${at([14, 12, 10], r)} 秒把 ${at([3, 4, 5], r)} 个非首领敌人送回 ${at([6, 8, 10], r)} 米`, `Every ${at([14, 12, 10], r)}s sends ${at([3, 4, 5], r)} non-bosses back ${at([6, 8, 10], r)} m`],
        (s, r) => { s.actives.push({ kind: 'teleport', cd: at([14, 12, 10], r), count: at([3, 4, 5], r), dist: at([6, 8, 10], r), fx: 'portal' }) }),
      skill('stasis', '时间冻结', 'Stasis', SKILL, r => [`${at([10, 15, 20], r)}% 几率冻结目标 1.5 秒`, `${at([10, 15, 20], r)}% chance to freeze for 1.5s`],
        (s, r) => { s.stun = { chance: at([.1, .15, .2], r), t: 1.5 } }),
    ]),
    spec('shadow', '暗影', 'Shadow Spire', '#7d5cff', 260, '命中的敌人受到伤害 +15%。', 'Hit enemies take 15% more damage.', s => { s.mark = { amp: .15, t: 4 } }, [
      skill('hex', '妖术', 'Hex', SKILL, r => [`易伤提高到 ${15 + at([10, 18, 26], r)}%`, `Vulnerability rises to ${15 + at([10, 18, 26], r)}%`],
        (s, r) => { s.mark = { amp: .15 + at([.1, .18, .26], r), t: 4 } }),
      skill('drain', '汲魂暗球', 'Soul Orb', SKILL_HI, r => [`每 ${at([10, 9, 8], r)} 秒发射暗球，在 ${at([3, 4, 5], r)} 个敌人间弹射，各造成 ${at([60, 95, 135], r)} 魔法伤害`, `Every ${at([10, 9, 8], r)}s an orb bounces through ${at([3, 4, 5], r)} enemies for ${at([60, 95, 135], r)} magic each`],
        (s, r) => { s.actives.push({ kind: 'chainOrb', cd: at([10, 9, 8], r), chains: at([3, 4, 5], r), dmg: at([60, 95, 135], r), type: 'magic' }) }),
    ]),
  ],
}

const cannon: TowerDef = {
  kind: 'cannon', name: tx('炮塔', 'Cannon Tower'), role: tx('物理范围爆炸，只打地面', 'Physical splash, ground only'),
  style: 'cannon', type: 'physical', targets: 'ground', speed: 'slow', area: 'splash', color: '#a8916d', headHeight: 1.25,
  levels: [
    { cost: 110, dmg: [8, 14], interval: 2, range: 6.5, splash: 1.4 },
    { cost: 140, dmg: [14, 24], interval: 1.9, range: 6.8, splash: 1.5 },
    { cost: 190, dmg: [24, 38], interval: 1.8, range: 7.2, splash: 1.6 },
    { cost: 260, dmg: [36, 58], interval: 1.7, range: 7.6, splash: 1.8 },
  ],
  specs: [
    spec('siege', '攻城炮', 'Siege Mortar', '#c98b4a', 280, '伤害 +70%，爆炸更大，射程 +1.5，攻速略降。', 'Damage +70%, bigger blasts, range +1.5, slightly slower.',
      s => { scaleDmg(s, 1.7); s.splash *= 1.3; s.range += 1.5; s.interval *= 1.15 }, [
        skill('shrapnel', '破片弹', 'Shrapnel', SKILL, r => [`爆炸削减 ${at([15, 25, 35], r)}% 护甲`, `Blasts shred ${at([15, 25, 35], r)}% armor`],
          (s, r) => { s.shred = { armor: at([.15, .25, .35], r), t: 4 } }),
        skill('bigbertha', '巨炮轰击', 'Big Shell', SKILL_HI, r => [`每 ${at([15, 13, 11], r)} 秒发射巨弹，造成 ${at([160, 260, 380], r)} 物理伤害并击晕`, `Every ${at([15, 13, 11], r)}s a giant shell deals ${at([160, 260, 380], r)} and stuns`],
          (s, r) => { s.actives.push({ kind: 'rain', cd: at([15, 13, 11], r), dmg: at([160, 260, 380], r), type: 'physical', r: 3, stun: 1, fx: 'blast' }) }),
      ]),
    spec('gatling', '连发炮', 'Gatling Cannon', '#ffb347', 260, '攻速 ×2.2，单发伤害 -40%。', 'Fires 2.2× faster, 40% less per shot.',
      s => { s.interval /= 2.2; scaleDmg(s, .6) }, [
        skill('incendiary', '燃烧弹', 'Incendiary Rounds', SKILL, r => [`命中点燃敌人，每秒 ${at([8, 14, 20], r)} 魔法伤害`, `Sets enemies ablaze for ${at([8, 14, 20], r)} magic per second`],
          (s, r) => { s.burn = { dps: at([8, 14, 20], r), t: 3 } }),
        skill('overdrive', '过载射击', 'Overdrive', SKILL_HI, r => [`每 12 秒进入 ${at([3, 4, 5], r)} 秒双倍射速`, `Every 12s doubles fire rate for ${at([3, 4, 5], r)}s`],
          (s, r) => { s.actives.push({ kind: 'buff', cd: 12, dur: at([3, 4, 5], r), speed: 2 }) }),
      ]),
    spec('cluster', '集束弹', 'Cluster Bombard', '#e07b39', 260, '每发炮弹散出 2 枚子弹。', 'Each shell scatters 2 bomblets.',
      s => { s.bomblets = { count: 2, frac: .4, r: 1 } }, [
        skill('bomblets', '子母弹', 'More Bomblets', SKILL, r => [`子弹增加到 ${2 + r} 枚`, `Scatter ${2 + r} bomblets`],
          (s, r) => { s.bomblets = { count: 2 + r, frac: .45, r: 1.1 } }),
        skill('napalm', '凝固汽油', 'Napalm', SKILL_HI, r => [`爆炸处燃起火焰，每秒 ${at([12, 20, 30], r)} 魔法伤害`, `Blasts leave fire dealing ${at([12, 20, 30], r)} magic per second`],
          (s, r) => { s.zoneOnHit = { r: 1.5, dur: 3, dps: at([12, 20, 30], r), type: 'magic', cd: 2.5 } }),
      ]),
  ],
}

const binding: TowerDef = {
  kind: 'binding', name: tx('束缚塔', 'Binding Tower'), role: tx('锁链减速并定身地面敌人', 'Chains slow foes and root ground units'),
  style: 'bind', type: 'magic', targets: 'both', speed: 'medium', area: 'chain', color: '#56b89a', headHeight: 2.2,
  levels: [
    { cost: 90, dmg: [3, 5], interval: 1.6, range: 6, targets: 2, extra: s => { s.slow = { f: .6, t: 1.5 }; s.root = { t: .6 } } },
    { cost: 120, dmg: [5, 8], interval: 1.5, range: 6.5, targets: 2, extra: s => { s.slow = { f: .58, t: 1.6 }; s.root = { t: .8 } } },
    { cost: 160, dmg: [8, 12], interval: 1.4, range: 7, targets: 3, extra: s => { s.slow = { f: .55, t: 1.7 }; s.root = { t: 1 } } },
    { cost: 220, dmg: [12, 18], interval: 1.3, range: 7.5, targets: 3, extra: s => { s.slow = { f: .5, t: 1.8 }; s.root = { t: 1.2 } } },
  ],
  specs: [
    spec('thorns', '荆棘', 'Thornbinders', '#59b86b', 240, '定身 +0.5 秒，荆棘每秒造成 10 物理伤害。', 'Roots last 0.5s longer and thorns deal 10 physical per second.',
      s => { s.root = { t: (s.root?.t ?? 1) + .5 }; s.poison = { dps: 10, t: 2 } }, [
        skill('entangle', '缠绕藤蔓', 'Entangle', SKILL_HI, r => [`每 ${at([10, 9, 8], r)} 秒定身一片地面敌人 ${at([2, 2.5, 3], r)} 秒`, `Every ${at([10, 9, 8], r)}s roots a group of ground enemies for ${at([2, 2.5, 3], r)}s`],
          (s, r) => { s.actives.push({ kind: 'nova', cd: at([10, 9, 8], r), r: 2.8, dmg: 20 * r, type: 'magic', root: at([2, 2.5, 3], r), fx: 'roots' }) }),
        skill('briar', '荆棘之地', 'Briar Patch', SKILL, r => [`被定身的敌人每秒受到 ${at([16, 26, 38], r)} 真实伤害`, `Rooted enemies take ${at([16, 26, 38], r)} true damage per second`],
          (s, r) => { s.poison = { dps: 10 + at([16, 26, 38], r), t: 2 } }),
      ]),
    spec('chains', '锁链', 'Chainwardens', '#a0a6b8', 240, '同时锁住多 2 个目标。', 'Binds two more targets.',
      s => { s.targetsCount += 2 }, [
        skill('shackle', '枷锁', 'Shackles', SKILL, r => [`被锁敌人护甲 -${at([15, 25, 35], r)}%`, `Bound enemies lose ${at([15, 25, 35], r)}% armor`],
          (s, r) => { s.shred = { armor: at([.15, .25, .35], r), t: 3 } }),
        skill('drag', '拖拽', 'Drag Back', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒把 4 个非首领敌人拖回 ${at([4, 6, 8], r)} 米`, `Every ${at([12, 10, 8], r)}s drags 4 non-bosses back ${at([4, 6, 8], r)} m`],
          (s, r) => { s.actives.push({ kind: 'teleport', cd: at([12, 10, 8], r), count: 4, dist: at([4, 6, 8], r), fx: 'lock' }) }),
      ]),
    spec('gravity', '重力井', 'Gravity Well', '#8a6cff', 260, '范围内所有敌人减速 25%，含飞行单位。', 'Slows every enemy in range by 25%, air included.',
      s => { s.auraSlow = .75 }, [
        skill('singularity', '奇点', 'Singularity', SKILL_HI, r => [`每 ${at([14, 12, 10], r)} 秒制造引力奇点，吸住敌人并每秒造成 ${at([22, 36, 52], r)} 魔法伤害`, `Every ${at([14, 12, 10], r)}s a singularity pulls enemies in for ${at([22, 36, 52], r)} magic per second`],
          (s, r) => { s.actives.push({ kind: 'zone', cd: at([14, 12, 10], r), r: 2.6, dur: 3, dps: at([22, 36, 52], r), type: 'magic', slow: .2, pull: 2.2, fx: 'darkblast' }) }),
        skill('crush', '重压', 'Crushing Weight', SKILL, r => [`受束缚的敌人承受伤害 +${at([10, 15, 22], r)}%`, `Bound enemies take ${at([10, 15, 22], r)}% more damage`],
          (s, r) => { s.mark = { amp: at([.1, .15, .22], r), t: 2 } }),
      ]),
  ],
}

const bomb: TowerDef = {
  kind: 'bomb', name: tx('炸弹塔', 'Bomb Tower'), role: tx('抛射重型炸弹，大范围物理伤害', 'Lobbed bombs with wide physical blasts'),
  style: 'bomb', type: 'physical', targets: 'ground', speed: 'slow', area: 'splash', color: '#d08a3a', headHeight: 1.15,
  levels: [
    { cost: 120, dmg: [14, 24], interval: 2.6, range: 7, splash: 1.8 },
    { cost: 150, dmg: [24, 38], interval: 2.5, range: 7.4, splash: 2 },
    { cost: 200, dmg: [38, 58], interval: 2.4, range: 7.8, splash: 2.2 },
    { cost: 280, dmg: [58, 88], interval: 2.3, range: 8.2, splash: 2.4 },
  ],
  specs: [
    spec('minefield', '布雷', 'Minelayers', '#d4a24c', 260, '自动在道路上布置地雷。', 'Plants mines on the road.',
      s => { s.actives.push({ kind: 'mines', cd: 7, dmg: 70, r: 1.5, max: 5 }) }, [
        skill('mines', '高爆地雷', 'High Explosives', SKILL, r => [`布雷间隔 ${at([6, 5, 4], r)} 秒，每颗 ${at([100, 150, 210], r)} 伤害`, `A mine every ${at([6, 5, 4], r)}s for ${at([100, 150, 210], r)} damage`],
          (s, r) => { const m = s.actives.find(a => a.kind === 'mines'); if (m && m.kind === 'mines') { m.cd = at([6, 5, 4], r); m.dmg = at([100, 150, 210], r); m.max = 5 + r } }),
        skill('shockmine', '震荡雷', 'Shock Mines', SKILL, r => [`地雷击晕 ${at([1, 1.5, 2], r)} 秒`, `Mines stun for ${at([1, 1.5, 2], r)}s`],
          (s, r) => { const m = s.actives.find(a => a.kind === 'mines'); if (m && m.kind === 'mines') m.stun = at([1, 1.5, 2], r) }),
      ]),
    spec('concussion', '震撼弹', 'Concussion', '#f0d264', 250, '爆炸击晕非首领敌人 0.6 秒。', 'Blasts stun non-bosses for 0.6s.',
      s => { s.stun = { t: .6 } }, [
        skill('daze', '眩晕', 'Daze', SKILL, r => [`击晕延长到 ${(.6 + at([.4, .8, 1.2], r)).toFixed(1)} 秒`, `Stuns last ${(.6 + at([.4, .8, 1.2], r)).toFixed(1)}s`],
          (s, r) => { s.stun = { t: .6 + at([.4, .8, 1.2], r) } }),
        skill('aftershock', '余震', 'Aftershock', SKILL_HI, r => [`炸弹再爆一次，造成 ${at([30, 45, 60], r)}% 伤害`, `Bombs blast again for ${at([30, 45, 60], r)}%`],
          (s, r) => { s.echo = at([.3, .45, .6], r) }),
      ]),
    spec('dynamite', '巨型炸药', 'Big Bombs', '#ff6a3d', 280, '伤害 +60%，爆炸范围 +0.4。', 'Damage +60% and blast radius +0.4.',
      s => { scaleDmg(s, 1.6); s.splash += .4 }, [
        skill('megaton', '毁灭弹', 'Megaton', SKILL_HI, r => [`每 ${at([14, 12, 10], r)} 秒投下 ${at([260, 420, 580], r)} 伤害的巨弹`, `Every ${at([14, 12, 10], r)}s drops a ${at([260, 420, 580], r)} damage bomb`],
          (s, r) => { s.actives.push({ kind: 'rain', cd: at([14, 12, 10], r), dmg: at([260, 420, 580], r), type: 'physical', r: 3.2, fx: 'blast' }) }),
        skill('scorch', '焦土', 'Scorched Earth', SKILL, r => [`爆炸点燃敌人，每秒 ${at([10, 16, 24], r)} 魔法伤害`, `Blasts burn for ${at([10, 16, 24], r)} magic per second`],
          (s, r) => { s.burn = { dps: at([10, 16, 24], r), t: 3 } }),
      ]),
  ],
}

const quake: TowerDef = {
  kind: 'quake', name: tx('地震塔', 'Earthquake Tower'), role: tx('震击周围全部地面敌人并减速', 'Pulses hit every ground foe around it'),
  style: 'pulse', type: 'physical', targets: 'ground', speed: 'slow', area: 'pulse', color: '#b07a4a', headHeight: 1.8,
  levels: [
    { cost: 120, dmg: [10, 16], interval: 2.4, range: 4, extra: s => { s.slow = { f: .7, t: 1 } } },
    { cost: 150, dmg: [16, 26], interval: 2.3, range: 4.3, extra: s => { s.slow = { f: .7, t: 1 } } },
    { cost: 200, dmg: [26, 40], interval: 2.2, range: 4.6, extra: s => { s.slow = { f: .65, t: 1.2 } } },
    { cost: 270, dmg: [40, 60], interval: 2, range: 5, extra: s => { s.slow = { f: .6, t: 1.2 } } },
  ],
  specs: [
    spec('fissure', '裂地', 'Fissure', '#c27a3a', 270, '震击伤害 +30%。', 'Pulse damage +30%.', s => scaleDmg(s, 1.3), [
      skill('rift', '地裂', 'Earth Rift', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒裂开大地，沿路造成 ${at([130, 210, 310], r)} 物理伤害`, `Every ${at([12, 10, 8], r)}s splits the road for ${at([130, 210, 310], r)} physical`],
        (s, r) => { s.actives.push({ kind: 'line', cd: at([12, 10, 8], r), len: 8, dmg: at([130, 210, 310], r), type: 'physical', stun: .5, fx: 'earthspike' }) }),
      skill('tremor', '震荡', 'Tremor', SKILL, r => [`每次震击 ${at([15, 20, 25], r)}% 几率击晕 1 秒`, `${at([15, 20, 25], r)}% chance per pulse to stun for 1s`],
        (s, r) => { s.stun = { chance: at([.15, .2, .25], r), t: 1 } }),
    ]),
    spec('aftershockSpec', '余波', 'Aftershock', '#9e7bd8', 260, '震击削减 20% 护甲。', 'Pulses shred 20% armor.', s => { s.shred = { armor: .2, t: 3 } }, [
      skill('shatter', '碎甲', 'Shatter', SKILL, r => [`护甲削减提高到 ${20 + at([10, 15, 20], r)}%`, `Armor shred rises to ${20 + at([10, 15, 20], r)}%`],
        (s, r) => { s.shred = { armor: .2 + at([.1, .15, .2], r), t: 3 } }),
      skill('echo', '回响', 'Echo', SKILL_HI, r => [`0.6 秒后再震一次，造成 ${at([40, 60, 80], r)}% 伤害`, `A second pulse follows for ${at([40, 60, 80], r)}%`],
        (s, r) => { s.echo = at([.4, .6, .8], r) }),
    ]),
  ],
}

const fire: TowerDef = {
  kind: 'fire', name: tx('火焰塔', 'Fire Tower'), role: tx('近距离喷火并灼烧，可对空', 'Short-range flames that burn, hits air'),
  style: 'flame', type: 'magic', targets: 'both', speed: 'fast', area: 'splash', color: '#ff7a2f', headHeight: 2,
  levels: [
    { cost: 110, dmg: [5, 8], interval: .5, range: 5, splash: 1.1, extra: s => { s.burn = { dps: 4, t: 2 } } },
    { cost: 140, dmg: [8, 12], interval: .5, range: 5.3, splash: 1.2, extra: s => { s.burn = { dps: 7, t: 2 } } },
    { cost: 190, dmg: [12, 18], interval: .45, range: 5.6, splash: 1.2, extra: s => { s.burn = { dps: 11, t: 2 } } },
    { cost: 260, dmg: [18, 26], interval: .4, range: 6, splash: 1.3, extra: s => { s.burn = { dps: 16, t: 2 } } },
  ],
  specs: [
    spec('inferno', '炼狱', 'Inferno', '#ff5a1f', 270, '灼烧伤害 ×1.8。', 'Burning deals 1.8× damage.',
      s => { if (s.burn) s.burn = { dps: s.burn.dps * 1.8, t: s.burn.t + .5 } }, [
        skill('firepatch', '爆燃', 'Combustion', SKILL, r => [`燃烧中的敌人死亡时爆炸，造成 ${at([45, 75, 110], r)} 魔法伤害`, `Burning enemies explode for ${at([45, 75, 110], r)} magic on death`],
          (s, r) => { s.explodeOnKill = { dmg: at([45, 75, 110], r), r: 1.7 } }),
        skill('meltdown', '熔甲', 'Meltdown', SKILL, r => [`灼烧削减 ${at([15, 25, 35], r)}% 护甲`, `Burning shreds ${at([15, 25, 35], r)}% armor`],
          (s, r) => { s.shred = { armor: at([.15, .25, .35], r), t: 3 } }),
      ]),
    spec('phoenix', '凤凰', 'Phoenix Roost', '#ffa62b', 260, '对飞行单位伤害 +50%。', 'Damage against flyers +50%.', s => { s.airMul = 1.5 }, [
      skill('phoenixstrike', '凤凰俯冲', 'Phoenix Dive', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒凤凰沿路俯冲，造成 ${at([110, 180, 260], r)} 魔法伤害`, `Every ${at([12, 10, 8], r)}s a phoenix dives along the road for ${at([110, 180, 260], r)} magic`],
        (s, r) => { s.actives.push({ kind: 'line', cd: at([12, 10, 8], r), len: 9, dmg: at([110, 180, 260], r), type: 'magic', burn: 12, air: true, fx: 'flamepillar' }) }),
      skill('blaze', '炽焰', 'Skyblaze', SKILL, r => [`对飞行单位伤害再 +${at([25, 45, 70], r)}%`, `A further ${at([25, 45, 70], r)}% against flyers`],
        (s, r) => { s.airMul = 1.5 + at([.25, .45, .7], r) }),
    ]),
    spec('magma', '熔岩', 'Magma Vent', '#d63c1e', 270, '火焰留下熔岩池。', 'Flames leave lava pools.',
      s => { s.zoneOnHit = { r: 1.3, dur: 2.5, dps: 10, type: 'magic', slow: .75, cd: 2 } }, [
        skill('lavapool', '熔岩池', 'Lava Pools', SKILL, r => [`熔岩池每秒 ${at([16, 26, 38], r)} 魔法伤害并减速`, `Pools deal ${at([16, 26, 38], r)} magic per second and slow`],
          (s, r) => { s.zoneOnHit = { r: 1.5, dur: 3, dps: at([16, 26, 38], r), type: 'magic', slow: .7, cd: 1.8 } }),
        skill('eruption', '喷发', 'Eruption', SKILL_HI, r => [`每 ${at([14, 12, 10], r)} 秒在敌群下喷发，造成 ${at([170, 270, 390], r)} 魔法伤害`, `Every ${at([14, 12, 10], r)}s erupts under a crowd for ${at([170, 270, 390], r)} magic`],
          (s, r) => { s.actives.push({ kind: 'rain', cd: at([14, 12, 10], r), dmg: at([170, 270, 390], r), type: 'magic', r: 2.6, burn: 14, fx: 'flamepillar' }) }),
      ]),
  ],
}

const lightning: TowerDef = {
  kind: 'lightning', name: tx('雷电塔', 'Lightning Tower'), role: tx('连锁闪电，可对空', 'Chain lightning, hits air'),
  style: 'chain', type: 'magic', targets: 'both', speed: 'medium', area: 'chain', color: '#5fc8ff', headHeight: 2.7,
  levels: [
    { cost: 120, dmg: [10, 18], interval: 1.6, range: 6.5, chains: 2 },
    { cost: 150, dmg: [16, 28], interval: 1.5, range: 7, chains: 3 },
    { cost: 200, dmg: [26, 42], interval: 1.4, range: 7.4, chains: 3 },
    { cost: 270, dmg: [38, 60], interval: 1.3, range: 7.8, chains: 4 },
  ],
  specs: [
    spec('storm', '风暴', 'Stormcaller', '#6ad7ff', 270, '闪电多弹射 2 次。', 'Lightning jumps two more times.', s => { s.chains += 2 }, [
      skill('thunderstorm', '雷暴', 'Thunderstorm', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒落下 ${at([5, 7, 9], r)} 道雷，各造成 ${at([70, 110, 160], r)} 魔法伤害`, `Every ${at([12, 10, 8], r)}s calls ${at([5, 7, 9], r)} bolts of ${at([70, 110, 160], r)} magic`],
        (s, r) => { s.actives.push({ kind: 'multiStrike', cd: at([12, 10, 8], r), count: at([5, 7, 9], r), dmg: at([70, 110, 160], r), type: 'magic', fx: 'lightning' }) }),
      skill('conduct', '导电', 'Conduction', SKILL, r => [`弹射伤害保留 ${at([90, 95, 100], r)}%`, `Jumps keep ${at([90, 95, 100], r)}% damage`],
        (s, r) => { s.chainFalloff = at([.9, .95, 1], r) }),
    ]),
    spec('static', '静电', 'Static Coil', '#ffe066', 260, '20% 几率击晕 0.5 秒。', '20% chance to stun for 0.5s.', s => { s.stun = { chance: .2, t: .5 } }, [
      skill('overcharge', '过载', 'Overcharge', SKILL, r => [`击晕几率 ${20 + at([10, 15, 20], r)}%，持续 ${(.5 + .3 * r).toFixed(1)} 秒`, `${20 + at([10, 15, 20], r)}% stun chance for ${(.5 + .3 * r).toFixed(1)}s`],
        (s, r) => { s.stun = { chance: .2 + at([.1, .15, .2], r), t: .5 + .3 * r } }),
      skill('staticfield', '静电场', 'Static Field', SKILL, r => [`塔周围 3 米内敌人每秒受到 ${at([14, 24, 36], r)} 魔法伤害`, `Enemies within 3 m take ${at([14, 24, 36], r)} magic per second`],
        (s, r) => { s.auraDps = { dps: at([14, 24, 36], r), type: 'magic', r: 3.2 } }),
    ]),
    spec('thunderlord', '雷霆', 'Thunderlord', '#a58bff', 280, '伤害 +60%，弹射 -1。', 'Damage +60%, one fewer jump.', s => { scaleDmg(s, 1.6); s.chains = Math.max(1, s.chains - 1) }, [
      skill('judgement', '雷霆一击', 'Judgement', SKILL_HI, r => [`每 ${at([10, 9, 8], r)} 秒对最强敌人造成 ${at([300, 500, 750], r)} 魔法伤害`, `Every ${at([10, 9, 8], r)}s strikes the toughest foe for ${at([300, 500, 750], r)} magic`],
        (s, r) => { s.actives.push({ kind: 'strike', cd: at([10, 9, 8], r), dmg: at([300, 500, 750], r), type: 'magic', fx: 'lightning' }) }),
      skill('ionize', '电离', 'Ionize', SKILL, r => [`命中削弱 ${at([15, 25, 35], r)}% 魔抗`, `Hits strip ${at([15, 25, 35], r)}% magic resistance`],
        (s, r) => { s.mrShred = { mr: at([.15, .25, .35], r), t: 3 } }),
    ]),
  ],
}

const bones: Partial<SoldierStats> = { model: 'skeleton', count: 4, interval: 1, respawn: 5, mr: .3, armor: 0 }
const necro: TowerDef = {
  kind: 'necro', name: tx('骷髅兵营', 'Skeleton Crypt'), role: tx('大量骷髅兵，阵亡后快速复活', 'Many skeletons that rise again quickly'),
  style: 'barracks', type: 'physical', targets: 'ground', speed: 'fast', area: 'soldiers', color: '#a58fd0', headHeight: 0,
  levels: [
    { cost: 100, dmg: [2, 3], interval: 1, range: 5.5, soldiers: { ...bones, hp: 40, dmg: [2, 3] } },
    { cost: 120, dmg: [3, 5], interval: 1, range: 5.5, soldiers: { ...bones, hp: 60, dmg: [3, 5] } },
    { cost: 160, dmg: [5, 8], interval: 1, range: 6, soldiers: { ...bones, hp: 85, dmg: [5, 8], armor: .1 } },
    { cost: 220, dmg: [8, 12], interval: 1, range: 6, soldiers: { ...bones, hp: 115, dmg: [8, 12], armor: .15 } },
  ],
  specs: [
    spec('bonemage', '骷髅法师', 'Bone Mages', '#9be36f', 260, '骷髅改为远程魔法攻击，可打飞行单位。', 'Skeletons cast ranged magic and can hit flyers.',
      s => { soldier(s).ranged = { range: 4.5, air: true, type: 'magic', dmgMul: 1.6 }; soldier(s).tint = '#c8ffb0' }, [
        skill('bonespear', '骨矛', 'Bone Spear', SKILL, r => [`法术伤害再 +${at([40, 70, 100], r)}%`, `Spell damage +${at([40, 70, 100], r)}%`],
          (s, r) => { soldier(s).ranged!.dmgMul = 1.6 * (1 + at([.4, .7, 1], r)) }),
        skill('deathnova', '死亡新星', 'Death Nova', SKILL, r => [`骷髅阵亡时爆炸，造成 ${at([40, 65, 90], r)} 魔法伤害`, `Fallen skeletons explode for ${at([40, 65, 90], r)} magic`],
          (s, r) => { soldier(s).deathNova = { dmg: at([40, 65, 90], r), r: 1.6 } }),
      ]),
    spec('bonegolem', '白骨巨人', 'Bone Colossus', '#e8e0c8', 280, '召唤一名高生命的白骨巨人。', 'Raises a towering bone colossus.',
      s => { soldier(s).special = { model: 'skeleton', hp: 600, dmg: [18, 28], armor: .3 } }, [
        skill('golemsize', '巨像', 'Colossal', SKILL, r => [`巨人生命和伤害 +${at([40, 80, 120], r)}%`, `Colossus health and damage +${at([40, 80, 120], r)}%`],
          (s, r) => { const g = soldier(s).special!; const m = 1 + at([.4, .8, 1.2], r); g.hp *= m; g.dmg = [g.dmg[0] * m, g.dmg[1] * m] }),
        skill('stomp', '践踏', 'Stomp', SKILL_HI, r => [`巨人每 ${at([7, 6, 5], r)} 秒践踏，击晕周围敌人 1 秒`, `The colossus stomps every ${at([7, 6, 5], r)}s, stunning for 1s`],
          (s, r) => { soldier(s).special!.stomp = { cd: at([7, 6, 5], r), r: 2.2, stun: 1 } }),
      ]),
    spec('raise', '亡者大军', 'Undead Legion', '#b07bd6', 250, '附近死亡的敌人有 25% 几率变成骷髅援兵。', 'Enemies slain nearby may rise as skeletons (25%).',
      s => { soldier(s).raise = .25 }, [
        skill('reap', '收割', 'Reaping', SKILL, r => [`复生几率提高到 ${25 + at([15, 25, 35], r)}%`, `Rise chance up to ${25 + at([15, 25, 35], r)}%`],
          (s, r) => { soldier(s).raise = .25 + at([.15, .25, .35], r) }),
        skill('legion', '军团', 'Legion', SKILL, r => [`常驻骷髅 +${r}`, `${r} more standing skeletons`],
          (s, r) => { soldier(s).count += r }),
      ]),
  ],
}

const riders: Partial<SoldierStats> = { model: 'cavalry', count: 2, interval: 1.1, respawn: 12, mr: 0 }
const cavalry: TowerDef = {
  kind: 'cavalry', name: tx('骑兵兵营', 'Cavalry Stable'), role: tx('高护甲骑兵，冲锋造成双倍伤害', 'Armored riders whose charge hits twice as hard'),
  style: 'barracks', type: 'physical', targets: 'ground', speed: 'medium', area: 'soldiers', color: '#3f74c9', headHeight: 0,
  levels: [
    { cost: 130, dmg: [6, 10], interval: 1.1, range: 6, soldiers: { ...riders, hp: 120, dmg: [6, 10], armor: .3, charge: { mult: 2, cd: 10 } } },
    { cost: 150, dmg: [10, 15], interval: 1.1, range: 6, soldiers: { ...riders, hp: 170, dmg: [10, 15], armor: .35, charge: { mult: 2, cd: 10 } } },
    { cost: 200, dmg: [15, 22], interval: 1.1, range: 6.5, soldiers: { ...riders, hp: 230, dmg: [15, 22], armor: .4, charge: { mult: 2, cd: 9 } } },
    { cost: 270, dmg: [22, 32], interval: 1.1, range: 6.5, soldiers: { ...riders, hp: 300, dmg: [22, 32], armor: .45, charge: { mult: 2, cd: 8 } } },
  ],
  specs: [
    spec('lancer', '枪骑', 'Lancers', '#5b8def', 270, '冲锋伤害提高到 3 倍。', 'Charges hit for triple damage.',
      s => { soldier(s).charge!.mult = 3 }, [
        skill('trample', '践踏冲锋', 'Trample', SKILL, r => [`冲锋贯穿路线，波及 ${at([2, 3, 4], r)} 米内敌人`, `Charges trample foes within ${at([2, 3, 4], r)} m`],
          (s, r) => { soldier(s).charge!.line = at([2, 3, 4], r) }),
        skill('momentum', '冲势', 'Momentum', SKILL, r => [`冲锋冷却缩短到 ${at([6, 5, 4], r)} 秒`, `Charge every ${at([6, 5, 4], r)}s`],
          (s, r) => { soldier(s).charge!.cd = at([6, 5, 4], r) }),
      ]),
    spec('templar', '圣殿骑士', 'Templars', '#ffd76a', 270, '护甲 +20%，魔抗 +30%。', 'Armor +20% and magic resistance +30%.',
      s => { const u = soldier(s); u.armor += .2; u.mr += .3; u.tint = '#fff0b8' }, [
        skill('holyaura', '圣光光环', 'Holy Aura', SKILL, r => [`附近士兵和英雄每秒恢复 ${at([5, 9, 14], r)} 生命`, `Nearby soldiers and the hero regenerate ${at([5, 9, 14], r)} per second`],
          (s, r) => { s.auraHeal = { hps: at([5, 9, 14], r), r: 4.5 } }),
        skill('smite', '天罚', 'Smite', SKILL, r => [`攻击追加 ${at([12, 20, 30], r)} 魔法伤害`, `Attacks add ${at([12, 20, 30], r)} magic damage`],
          (s, r) => { soldier(s).magicAdd = at([12, 20, 30], r) }),
      ]),
    spec('horsearcher', '弓骑兵', 'Horse Archers', '#7bc96f', 250, '远程攻击，可以射击飞行单位。', 'Ranged attacks that can hit flyers.',
      s => { soldier(s).ranged = { range: 5, air: true, type: 'physical', dmgMul: 1 } }, [
        skill('volley', '齐射', 'Volley', SKILL, r => [`攻击速度 +${at([25, 50, 75], r)}%`, `Attack speed +${at([25, 50, 75], r)}%`],
          (s, r) => { soldier(s).interval /= 1 + at([.25, .5, .75], r) }),
        skill('skirmish', '游击', 'Skirmish', SKILL, r => [`${at([15, 22, 30], r)}% 几率暴击 2.5 倍`, `${at([15, 22, 30], r)}% chance to crit for 2.5×`],
          (s, r) => { soldier(s).crit = { chance: at([.15, .22, .3], r), mult: 2.5 } }),
      ]),
  ],
}

const ballista: TowerDef = {
  kind: 'ballista', name: tx('重弩塔', 'Heavy Crossbow'), role: tx('超远射程穿透巨弩，可对空', 'Very long range piercing bolts, hits air'),
  style: 'bolt', type: 'physical', targets: 'both', speed: 'slow', area: 'line', color: '#8f9aa8', headHeight: 1.6,
  levels: [
    { cost: 130, dmg: [24, 36], interval: 2.8, range: 9, pierce: 3, extra: s => { s.armorPen = .3 } },
    { cost: 160, dmg: [38, 56], interval: 2.7, range: 9.6, pierce: 4, extra: s => { s.armorPen = .3 } },
    { cost: 210, dmg: [58, 84], interval: 2.6, range: 10.2, pierce: 4, extra: s => { s.armorPen = .35 } },
    { cost: 290, dmg: [88, 124], interval: 2.5, range: 11, pierce: 5, extra: s => { s.armorPen = .4 } },
  ],
  specs: [
    spec('breaker', '破甲巨弩', 'Armor Breaker', '#9aa5b1', 270, '护甲穿透提高到 65%。', 'Armor penetration rises to 65%.', s => { s.armorPen = .65 }, [
      skill('sunder', '碎盾', 'Sunder', SKILL, r => [`命中削减 ${at([20, 30, 40], r)}% 护甲 5 秒`, `Hits shred ${at([20, 30, 40], r)}% armor for 5s`],
        (s, r) => { s.shred = { armor: at([.2, .3, .4], r), t: 5 } }),
      skill('impale', '穿刺', 'Impale', SKILL, r => [`多穿透 ${at([2, 3, 4], r)} 个敌人`, `Pierces ${at([2, 3, 4], r)} more enemies`],
        (s, r) => { s.pierce += at([2, 3, 4], r) }),
    ]),
    spec('repeater', '连弩', 'Repeater', '#c7a46b', 260, '攻速 ×2，单发伤害 -35%。', 'Twice the fire rate, 35% less per bolt.', s => { s.interval /= 2; scaleDmg(s, .65) }, [
      skill('rapid', '速装', 'Rapid Reload', SKILL, r => [`攻速再 +${at([15, 30, 45], r)}%`, `Attack speed +${at([15, 30, 45], r)}%`],
        (s, r) => { s.interval /= 1 + at([.15, .3, .45], r) }),
      skill('barbed', '倒刺', 'Barbed Bolts', SKILL, r => [`造成流血，每秒 ${at([10, 16, 24], r)} 真实伤害`, `Bleeds for ${at([10, 16, 24], r)} true damage per second`],
        (s, r) => { s.poison = { dps: at([10, 16, 24], r), t: 3 } }),
    ]),
    spec('sniper', '巨弩狙击', 'Siege Sniper', '#e05d5d', 290, '伤害 +80%，射程 +3，对首领 +50%。', 'Damage +80%, range +3 and 50% more against bosses.',
      s => { scaleDmg(s, 1.8); s.range += 3; s.bossMul = 1.5 }, [
        skill('deadeye', '致命狙击', 'Deadeye', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒对生命最高的敌人造成 ${at([600, 1000, 1500], r)} 伤害`, `Every ${at([12, 10, 8], r)}s hits the toughest foe for ${at([600, 1000, 1500], r)}`],
          (s, r) => { s.actives.push({ kind: 'strike', cd: at([12, 10, 8], r), dmg: at([600, 1000, 1500], r), type: 'physical', fx: 'impact' }) }),
        skill('weakspot', '弱点', 'Weak Spot', SKILL, r => [`${at([15, 25, 35], r)}% 几率暴击 2.5 倍`, `${at([15, 25, 35], r)}% chance to crit for 2.5×`],
          (s, r) => { s.crit = { chance: at([.15, .25, .35], r), mult: 2.5 } }),
      ]),
  ],
}

const rangers: Partial<SoldierStats> = { model: 'elf', count: 3, interval: .9, respawn: 10, mr: .2, dodge: .2 }
const elfRanged = { range: 4.5, air: true, type: 'physical' as const, dmgMul: 1 }
const elves: TowerDef = {
  kind: 'elves', name: tx('精灵兵营', 'Elven Grove'), role: tx('能拦截也能远程射击的精灵，可对空', 'Elves that block and shoot, hits air'),
  style: 'barracks', type: 'physical', targets: 'both', speed: 'fast', area: 'soldiers', color: '#4fae5c', headHeight: 0,
  levels: [
    { cost: 120, dmg: [4, 7], interval: .9, range: 6, soldiers: { ...rangers, hp: 70, dmg: [4, 7], armor: 0, ranged: elfRanged } },
    { cost: 140, dmg: [7, 11], interval: .9, range: 6, soldiers: { ...rangers, hp: 100, dmg: [7, 11], armor: .05, ranged: elfRanged } },
    { cost: 190, dmg: [11, 16], interval: .9, range: 6.5, soldiers: { ...rangers, hp: 140, dmg: [11, 16], armor: .1, ranged: elfRanged } },
    { cost: 260, dmg: [16, 23], interval: .9, range: 6.5, soldiers: { ...rangers, hp: 190, dmg: [16, 23], armor: .15, ranged: elfRanged } },
  ],
  specs: [
    spec('warden', '森林守卫', 'Wardens', '#4caf50', 260, '生命 +40%。', 'Health +40%.', s => { soldier(s).hp *= 1.4; soldier(s).tint = '#b7f5b0' }, [
      skill('entanglearrow', '缠绕箭', 'Snaring Arrows', SKILL, r => [`${at([15, 22, 30], r)}% 几率定身 1.5 秒`, `${at([15, 22, 30], r)}% chance to root for 1.5s`],
        (s, r) => { soldier(s).root = { chance: at([.15, .22, .3], r), t: 1.5 } }),
      skill('barkskin', '树皮', 'Barkskin', SKILL, r => [`护甲 +${at([20, 30, 40], r)}%`, `Armor +${at([20, 30, 40], r)}%`],
        (s, r) => { soldier(s).armor += at([.2, .3, .4], r) }),
    ]),
    spec('shadowblade', '月影刺客', 'Moonblades', '#6a5acd', 270, '伤害 +60%，闪避 +20%。', 'Damage +60% and dodge +20%.',
      s => { const u = soldier(s); u.dmg = [u.dmg[0] * 1.6, u.dmg[1] * 1.6]; u.dodge = (u.dodge ?? 0) + .2; u.tint = '#c9c2ff' }, [
        skill('assassinate', '暗杀', 'Assassinate', SKILL, r => [`${at([20, 30, 40], r)}% 几率造成 3 倍伤害`, `${at([20, 30, 40], r)}% chance to deal triple damage`],
          (s, r) => { soldier(s).crit = { chance: at([.2, .3, .4], r), mult: 3 } }),
        skill('vanish', '隐匿', 'Vanish', SKILL, r => [`闪避再 +${at([10, 18, 25], r)}%`, `Dodge +${at([10, 18, 25], r)}%`],
          (s, r) => { soldier(s).dodge = (soldier(s).dodge ?? 0) + at([.1, .18, .25], r) }),
      ]),
    spec('druid', '德鲁伊', 'Druids', '#8bc34a', 260, '治疗附近的士兵和英雄，每秒 8 生命。', 'Heals nearby soldiers and the hero, 8 per second.',
      s => { s.auraHeal = { hps: 8, r: 4.5 } }, [
        skill('treant', '树人召唤', 'Treant', SKILL_HI, r => [`召唤 ${at([400, 600, 850], r)} 生命的树人守路`, `Summons a ${at([400, 600, 850], r)} health treant`],
          (s, r) => { soldier(s).special = { model: 'treant', hp: at([400, 600, 850], r), dmg: [10 + 6 * r, 16 + 8 * r], armor: .25 } }),
        skill('bloom', '生命绽放', 'Bloom', SKILL, r => [`治疗提高到每秒 ${8 + at([8, 15, 22], r)}`, `Healing rises to ${8 + at([8, 15, 22], r)} per second`],
          (s, r) => { s.auraHeal = { hps: 8 + at([8, 15, 22], r), r: 4.5 } }),
      ]),
  ],
}

const elemental: TowerDef = {
  kind: 'elemental', name: tx('元素塔', 'Elemental Tower'), role: tx('轮换火、冰、雷、土四元素，可对空', 'Cycles fire, frost, storm and stone, hits air'),
  style: 'element', type: 'magic', targets: 'both', speed: 'medium', area: 'single', color: '#e0a04a', headHeight: 2.4,
  levels: [
    { cost: 130, dmg: [12, 20], interval: 1.6, range: 7 },
    { cost: 160, dmg: [20, 32], interval: 1.5, range: 7.4 },
    { cost: 210, dmg: [32, 50], interval: 1.4, range: 7.8 },
    { cost: 280, dmg: [48, 74], interval: 1.3, range: 8.2 },
  ],
  specs: [
    spec('pyro', '火元素', 'Pyromancy', '#ff6b35', 280, '火球爆炸，灼烧每秒 15。', 'Fireballs splash and burn for 15 per second.',
      s => { s.splash = 1.5; s.burn = { dps: 15, t: 3 } }, [
        skill('firestorm', '火焰风暴', 'Firestorm', SKILL_HI, r => [`每 ${at([10, 9, 8], r)} 秒降下 ${at([150, 240, 340], r)} 伤害的火雨`, `Every ${at([10, 9, 8], r)}s rains fire for ${at([150, 240, 340], r)}`],
          (s, r) => { s.actives.push({ kind: 'rain', cd: at([10, 9, 8], r), dmg: at([150, 240, 340], r), type: 'magic', r: 2.6, burn: 15, air: true, fx: 'meteor' }) }),
        skill('ignite', '点燃', 'Ignite', SKILL, r => [`灼烧每秒再 +${at([10, 18, 26], r)}`, `Burning +${at([10, 18, 26], r)} per second`],
          (s, r) => { s.burn = { dps: 15 + at([10, 18, 26], r), t: 3 } }),
      ]),
    spec('cryo', '冰元素', 'Cryomancy', '#7fdbff', 270, '冰弹减速 50%。', 'Frost bolts slow by 50%.', s => { s.slow = { f: .5, t: 2 } }, [
      skill('blizzard', '暴风雪', 'Blizzard', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒召唤暴风雪，每秒 ${at([26, 42, 62], r)} 伤害并大幅减速`, `Every ${at([12, 10, 8], r)}s a blizzard deals ${at([26, 42, 62], r)} per second and slows hard`],
        (s, r) => { s.actives.push({ kind: 'zone', cd: at([12, 10, 8], r), r: 3, dur: 4, dps: at([26, 42, 62], r), type: 'magic', slow: .3, fx: 'frostnova' }) }),
      skill('deepfreeze', '深冻', 'Deep Freeze', SKILL, r => [`${at([10, 16, 22], r)}% 几率冻结 1.5 秒`, `${at([10, 16, 22], r)}% chance to freeze for 1.5s`],
        (s, r) => { s.stun = { chance: at([.1, .16, .22], r), t: 1.5 } }),
    ]),
    spec('tempest', '风元素', 'Tempest', '#b388ff', 270, '风暴闪电弹射 4 次。', 'Storm bolts chain four times.', s => { s.chains = 4 }, [
      skill('galeforce', '狂风', 'Gale', SKILL, r => [`${at([10, 15, 20], r)}% 几率把敌人吹回 3 米`, `${at([10, 15, 20], r)}% chance to blow foes back 3 m`],
        (s, r) => { s.knock = { chance: at([.1, .15, .2], r), dist: 3 } }),
      skill('cyclone', '气旋', 'Cyclone', SKILL, r => [`弹射再 +${r}，伤害不再衰减`, `${r} more jumps without falloff`],
        (s, r) => { s.chains = 4 + r; s.chainFalloff = 1 }),
    ]),
    spec('geo', '土元素', 'Geomancy', '#c49a6c', 270, '岩弹削减 20% 护甲。', 'Stone shots shred 20% armor.', s => { s.shred = { armor: .2, t: 4 } }, [
      skill('earthspike', '地刺', 'Earth Spikes', SKILL_HI, r => [`每 ${at([9, 8, 7], r)} 秒沿路刺出地刺，造成 ${at([160, 260, 380], r)} 物理伤害并击晕`, `Every ${at([9, 8, 7], r)}s spikes erupt along the road for ${at([160, 260, 380], r)} and stun`],
        (s, r) => { s.actives.push({ kind: 'line', cd: at([9, 8, 7], r), len: 7, dmg: at([160, 260, 380], r), type: 'physical', stun: .8, fx: 'earthspike' }) }),
      skill('petrify', '石化', 'Petrify', SKILL, r => [`${at([10, 14, 18], r)}% 几率石化 2 秒`, `${at([10, 14, 18], r)}% chance to petrify for 2s`],
        (s, r) => { s.stun = { chance: at([.1, .14, .18], r), t: 2 } }),
    ]),
    spec('void', '虚空', 'Voidcaller', '#9c27b0', 300, '造成真实伤害，伤害 +20%。', 'Deals true damage, 20% more.', s => { s.type = 'true'; scaleDmg(s, 1.2) }, [
      skill('voidrift', '虚空裂隙', 'Void Rift', SKILL_HI, r => [`每 ${at([14, 12, 10], r)} 秒撕开裂隙，吸住敌人并每秒造成 ${at([40, 65, 95], r)} 真实伤害`, `Every ${at([14, 12, 10], r)}s a rift pulls foes in for ${at([40, 65, 95], r)} true damage per second`],
        (s, r) => { s.actives.push({ kind: 'zone', cd: at([14, 12, 10], r), r: 2.4, dur: 3, dps: at([40, 65, 95], r), type: 'true', slow: .3, pull: 2.4, fx: 'darkblast' }) }),
      skill('annihilate', '湮灭', 'Annihilate', SKILL, r => [`${at([5, 8, 11], r)}% 几率对非首领造成 10 倍伤害`, `${at([5, 8, 11], r)}% chance to deal 10× damage to non-bosses`],
        (s, r) => { s.execute = { chance: at([.05, .08, .11], r), mult: 10 } }),
    ]),
  ],
}

// ------------------------------------------------------------ further skills
// Each specialization's two signature skills are joined by two or three more. They change other
// stats than the signature pair, or strengthen what the specialization already does, so any order
// of training adds up.
const plus = (v: number) => (Math.round(v * 10) / 10).toString()
const more = (v: number) => Math.round((v - 1) * 100) + '%'
const sold = (s: TowerStats) => s.soldiers as SoldierStats
const rangeUp = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL_LO, r => [`射程 +${plus(at(values, r))}`, `Range +${plus(at(values, r))}`], (s, r) => { s.range += at(values, r) })
const dmgUp = (id: string, zh: string, en: string, values: [number, number, number], cost = SKILL) =>
  skill(id, zh, en, cost, r => [`伤害 +${more(at(values, r))}`, `Damage +${more(at(values, r))}`], (s, r) => scaleDmg(s, at(values, r)))
const speedUp = (id: string, zh: string, en: string, values: [number, number, number], cost = SKILL) =>
  skill(id, zh, en, cost, r => [`攻速 +${more(at(values, r))}`, `Attack speed +${more(at(values, r))}`], (s, r) => { s.interval /= at(values, r) })
const airUp = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL, r => [`对空伤害 +${more(at(values, r))}`, `+${more(at(values, r))} damage to flyers`], (s, r) => { s.airMul *= at(values, r) })
const bossUp = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL, r => [`对首领伤害 +${more(at(values, r))}`, `+${more(at(values, r))} damage to bosses`], (s, r) => { s.bossMul *= at(values, r) })
const shredOn = (id: string, zh: string, en: string, values: [number, number, number], t = 3) =>
  skill(id, zh, en, SKILL, r => [`命中后削减 ${pct(at(values, r))} 护甲，持续 ${t} 秒`, `Hits strip ${pct(at(values, r))} armor for ${t}s`],
    (s, r) => { s.shred = { armor: Math.max(s.shred?.armor ?? 0, at(values, r)), t: Math.max(s.shred?.t ?? 0, t) } })
const mrShredOn = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL, r => [`命中后削减 ${pct(at(values, r))} 魔抗，持续 4 秒`, `Hits strip ${pct(at(values, r))} magic resist for 4s`],
    (s, r) => { s.mrShred = { mr: Math.max(s.mrShred?.mr ?? 0, at(values, r)), t: 4 } })
const markOn = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL, r => [`被命中的敌人 3 秒内多受 ${pct(at(values, r))} 伤害`, `Enemies hit take ${pct(at(values, r))} more damage for 3s`],
    (s, r) => { s.mark = { amp: Math.max(s.mark?.amp ?? 0, at(values, r)), t: Math.max(s.mark?.t ?? 0, 3) } })
const deeperSlow = (id: string, zh: string, en: string) =>
  skill(id, zh, en, SKILL, r => [`减速再强 ${pct(at([.05, .1, .15], r))}，持续 +${at([.3, .6, 1], r)} 秒`, `Slows ${pct(at([.05, .1, .15], r))} harder and ${at([.3, .6, 1], r)}s longer`],
    (s, r) => { if (s.slow) s.slow = { f: Math.max(.2, s.slow.f - at([.05, .1, .15], r)), t: s.slow.t + at([.3, .6, 1], r) } })
const soldierDmg = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL, r => [`士兵伤害 +${more(at(values, r))}`, `Soldier damage +${more(at(values, r))}`],
    (s, r) => { const u = sold(s); u.dmg = [u.dmg[0] * at(values, r), u.dmg[1] * at(values, r)] })
const soldierHp = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL_LO, r => [`士兵生命 +${more(at(values, r))}`, `Soldier health +${more(at(values, r))}`], (s, r) => { sold(s).hp *= at(values, r) })
const soldierSpeed = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL, r => [`士兵攻速 +${more(at(values, r))}`, `Soldier attack speed +${more(at(values, r))}`], (s, r) => { sold(s).interval /= at(values, r) })
const soldierMr = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL_LO, r => [`士兵魔抗 +${pct(at(values, r))}`, `Soldier magic resist +${pct(at(values, r))}`], (s, r) => { sold(s).mr = Math.min(.8, sold(s).mr + at(values, r)) })
const soldierRegen = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL_LO, r => [`士兵脱战时每秒回复 ${at(values, r)} 生命`, `Soldiers out of combat heal ${at(values, r)} per second`], (s, r) => { sold(s).regen = (sold(s).regen ?? 0) + at(values, r) })
const soldierRespawn = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL_LO, r => [`士兵复活时间 -${pct(1 - at(values, r))}`, `Soldiers return ${pct(1 - at(values, r))} sooner`], (s, r) => { sold(s).respawn *= at(values, r) })
const soldierArmor = (id: string, zh: string, en: string, values: [number, number, number]) =>
  skill(id, zh, en, SKILL_LO, r => [`士兵护甲 +${pct(at(values, r))}`, `Soldier armor +${pct(at(values, r))}`], (s, r) => { sold(s).armor = Math.min(.85, sold(s).armor + at(values, r)) })

const FURTHER: Partial<Record<string, SkillDef[]>> = {
  'archer/marksman': [
    rangeUp('eagleeye', '鹰眼', 'Eagle Eye', [1, 1.6, 2.2]),
    bossUp('giantslayer', '屠巨箭', 'Giant Slayer', [1.3, 1.6, 2]),
    skill('aimedvolley', '精准齐射', 'Aimed Volley', SKILL_HI, r => [`每 ${at([12, 10, 8], r)} 秒连射 ${at([3, 4, 5], r)} 箭，每箭 ${at([60, 90, 130], r)} 物理伤害`, `Every ${at([12, 10, 8], r)}s looses ${at([3, 4, 5], r)} arrows of ${at([60, 90, 130], r)} physical damage`],
      (s, r) => { s.actives.push({ kind: 'multiStrike', cd: at([12, 10, 8], r), count: at([3, 4, 5], r), dmg: at([60, 90, 130], r), type: 'physical', fx: 'impact' }) }),
  ],
  'archer/ranger': [
    speedUp('quickdraw', '快速上弦', 'Quick Draw', [1.1, 1.2, 1.3], SKILL_LO),
    airUp('falcon', '猎鹰箭', 'Falcon Arrows', [1.35, 1.7, 2.1]),
  ],
  'archer/venom': [
    skill('cripple', '麻痹毒液', 'Crippling Venom', SKILL, r => [`命中后减速 ${pct(1 - at([.85, .77, .7], r))}，持续 2 秒`, `Hits slow by ${pct(1 - at([.85, .77, .7], r))} for 2s`],
      (s, r) => { s.slow = { f: at([.85, .77, .7], r), t: 2 } }),
    skill('toxicburst', '毒爆', 'Toxic Burst', SKILL, r => [`敌人被击杀时爆出毒雾，周围敌人受到 ${at([30, 50, 75], r)} 伤害`, `Slain enemies burst, dealing ${at([30, 50, 75], r)} damage around them`],
      (s, r) => { s.explodeOnKill = { dmg: at([30, 50, 75], r), r: 1.6 } }),
  ],
  'barracks/paladin': [
    skill('blessedarmor', '圣佑铠甲', 'Blessed Armor', SKILL, r => [`士兵护甲 +${pct(at([.08, .14, .2], r))}、魔抗 +${pct(at([.15, .25, .35], r))}`, `Soldier armor +${pct(at([.08, .14, .2], r))} and magic resist +${pct(at([.15, .25, .35], r))}`],
      (s, r) => { const u = sold(s); u.armor = Math.min(.85, u.armor + at([.08, .14, .2], r)); u.mr = Math.min(.8, u.mr + at([.15, .25, .35], r)) }),
    soldierDmg('crusade', '圣战', 'Crusade', [1.2, 1.4, 1.65]),
    soldierRespawn('swiftreturn', '圣光召回', 'Swift Return', [.8, .65, .5]),
  ],
  'barracks/berserker': [
    soldierSpeed('rage', '狂怒', 'Rage', [1.15, 1.3, 1.45]),
    skill('brutal', '重创', 'Brutal Blow', SKILL, r => [`士兵 ${pct(at([.12, .18, .24], r))} 几率造成 2.5 倍伤害`, `Soldiers have a ${pct(at([.12, .18, .24], r))} chance to deal 2.5× damage`],
      (s, r) => { sold(s).crit = { chance: at([.12, .18, .24], r), mult: 2.5 } }),
  ],
  'barracks/guardian': [
    soldierMr('wardstone', '守护符石', 'Ward Stones', [.15, .25, .35]),
    soldierRegen('secondwind', '回气', 'Second Wind', [5, 9, 14]),
  ],
  'mage/arcane': [
    dmgUp('focus', '奥术专注', 'Arcane Focus', [1.15, 1.3, 1.45]),
    skill('missiles', '奥术飞弹', 'Arcane Missiles', SKILL_HI, r => [`每 ${at([9, 8, 7], r)} 秒射出 ${at([3, 4, 5], r)} 枚飞弹，每枚 ${at([45, 65, 90], r)} 魔法伤害`, `Every ${at([9, 8, 7], r)}s fires ${at([3, 4, 5], r)} missiles of ${at([45, 65, 90], r)} magic damage`],
      (s, r) => { s.actives.push({ kind: 'multiStrike', cd: at([9, 8, 7], r), count: at([3, 4, 5], r), dmg: at([45, 65, 90], r), type: 'magic', fx: 'arcane' }) }),
    rangeUp('farsight', '远视', 'Far Sight', [.8, 1.4, 2]),
  ],
  'mage/chrono': [
    speedUp('quicken', '时间加速', 'Quicken', [1.12, 1.25, 1.4]),
    deeperSlow('timedrag', '时滞加深', 'Deeper Drag'),
  ],
  'mage/shadow': [
    skill('soulfire', '噬魂之火', 'Soulfire', SKILL, r => [`命中后点燃，每秒 ${at([10, 16, 24], r)} 伤害，持续 3 秒`, `Hits burn for ${at([10, 16, 24], r)} damage per second for 3s`],
      (s, r) => { s.burn = { dps: at([10, 16, 24], r), t: 3 } }),
    skill('soulreap', '灵魂收割', 'Soul Reap', SKILL_HI, r => [`${pct(at([.05, .08, .12], r))} 几率对非首领造成 5 倍伤害`, `${pct(at([.05, .08, .12], r))} chance to deal 5× damage to non-bosses`],
      (s, r) => { s.execute = { chance: at([.05, .08, .12], r), mult: 5 } }),
  ],
  'cannon/siege': [
    dmgUp('heavyshell', '重型炮弹', 'Heavy Shells', [1.15, 1.3, 1.5]),
    skill('widecharge', '扩散装药', 'Wide Charge', SKILL, r => [`爆炸范围 +${plus(at([.3, .55, .8], r))}`, `Blast radius +${plus(at([.3, .55, .8], r))}`], (s, r) => { s.splash += at([.3, .55, .8], r) }),
    rangeUp('rangefinder', '测距仪', 'Rangefinder', [.8, 1.4, 2]),
  ],
  'cannon/gatling': [
    skill('tungsten', '钨芯弹', 'Tungsten Rounds', SKILL, r => [`无视 ${pct(at([.2, .35, .5], r))} 护甲`, `Ignores ${pct(at([.2, .35, .5], r))} armor`], (s, r) => { s.armorPen = Math.max(s.armorPen, at([.2, .35, .5], r)) }),
    speedUp('spinup', '预热枪管', 'Spin-Up', [1.1, 1.2, 1.3], SKILL_LO),
  ],
  'cannon/cluster': [
    skill('shockcharge', '震荡装药', 'Shock Charge', SKILL, r => [`${pct(at([.12, .18, .25], r))} 几率击晕 0.6 秒`, `${pct(at([.12, .18, .25], r))} chance to stun for 0.6s`],
      (s, r) => { s.stun = { chance: at([.12, .18, .25], r), t: .6 } }),
    skill('carpetshell', '地毯轰炸', 'Carpet Shelling', SKILL_HI, r => [`每 ${at([12, 10, 9], r)} 秒轰炸敌群，造成 ${at([70, 110, 160], r)} 物理伤害`, `Every ${at([12, 10, 9], r)}s shells a crowd for ${at([70, 110, 160], r)} physical damage`],
      (s, r) => { s.actives.push({ kind: 'rain', cd: at([12, 10, 9], r), dmg: at([70, 110, 160], r), type: 'physical', r: 2.4, fx: 'blast' }) }),
  ],
  'binding/thorns': [
    skill('ensnare', '多重缠绕', 'Ensnare', SKILL, r => [`同时束缚 +${r} 个目标`, `Binds ${r} more target${r > 1 ? 's' : ''} at once`], (s, r) => { s.targetsCount += r }),
    skill('thornburst', '荆棘爆裂', 'Thorn Burst', SKILL, r => [`被束缚的敌人死亡时炸开荆棘，周围敌人受到 ${at([35, 60, 90], r)} 伤害`, `Bound foes burst into thorns when slain, dealing ${at([35, 60, 90], r)} around them`],
      (s, r) => { s.explodeOnKill = { dmg: at([35, 60, 90], r), r: 1.6 } }),
  ],
  'binding/chains': [
    deeperSlow('heavychain', '重链', 'Heavy Chains'),
    markOn('markedprey', '锁定猎物', 'Marked Prey', [.1, .15, .2]),
  ],
  'binding/gravity': [
    rangeUp('horizon', '视界', 'Event Horizon', [.6, 1.1, 1.6]),
    skill('gravcrush', '重力碾压', 'Gravity Crush', SKILL, r => [`3 格内的敌人每秒受到 ${at([10, 17, 26], r)} 魔法伤害`, `Enemies within 3 tiles take ${at([10, 17, 26], r)} magic damage per second`],
      (s, r) => { s.auraDps = { dps: at([10, 17, 26], r), type: 'magic', r: 3 } }),
  ],
  'bomb/minefield': [
    skill('bigmines', '高爆装药', 'Big Charges', SKILL, r => [`地雷伤害 +${more(at([1.2, 1.4, 1.6], r))}，爆炸范围 +${plus(at([.2, .4, .6], r))}`, `Mines deal +${more(at([1.2, 1.4, 1.6], r))} damage over +${plus(at([.2, .4, .6], r))} more radius`],
      (s, r) => { const m = s.actives.find(a => a.kind === 'mines'); if (m && m.kind === 'mines') { m.dmg *= at([1.2, 1.4, 1.6], r); m.r += at([.2, .4, .6], r) } }),
    dmgUp('demolition', '拆迁专家', 'Demolition', [1.15, 1.3, 1.5]),
  ],
  'bomb/concussion': [
    skill('shockwave', '冲击波', 'Shockwave', SKILL, r => [`爆炸范围 +${plus(at([.3, .6, .9], r))}`, `Blast radius +${plus(at([.3, .6, .9], r))}`], (s, r) => { s.splash += at([.3, .6, .9], r) }),
    markOn('rattled', '晕头转向', 'Rattled', [.1, .15, .2]),
  ],
  'bomb/dynamite': [
    rangeUp('throwarm', '投掷臂', 'Throwing Arm', [.8, 1.4, 2]),
    shredOn('debris', '碎石飞溅', 'Flying Debris', [.1, .15, .2], 4),
  ],
  'lightning/storm': [
    skill('forked', '分叉闪电', 'Forked Lightning', SKILL, r => [`闪电额外弹射 ${r} 次`, `Lightning jumps ${r} more time${r > 1 ? 's' : ''}`], (s, r) => { s.chains += r }),
    dmgUp('supercharge', '雷暴充能', 'Supercharge', [1.12, 1.25, 1.4]),
  ],
  'lightning/static': [
    speedUp('capacitor', '电容', 'Capacitor', [1.1, 1.2, 1.32]),
    skill('teslaarc', '特斯拉电弧', 'Tesla Arc', SKILL_HI, r => [`每 ${at([9, 8, 7], r)} 秒放出电球，在 ${at([4, 6, 8], r)} 个敌人间跳跃，每跳 ${at([50, 75, 105], r)} 伤害`, `Every ${at([9, 8, 7], r)}s an orb jumps between ${at([4, 6, 8], r)} enemies for ${at([50, 75, 105], r)} each`],
      (s, r) => { s.actives.push({ kind: 'chainOrb', cd: at([9, 8, 7], r), chains: at([4, 6, 8], r), dmg: at([50, 75, 105], r), type: 'magic' }) }),
  ],
  'lightning/thunderlord': [
    airUp('skybreaker', '裂空', 'Skybreaker', [1.3, 1.6, 2]),
    bossUp('stormlord', '雷霆威压', 'Storm Mastery', [1.2, 1.4, 1.65]),
    skill('thunderclap', '雷鸣', 'Thunderclap', SKILL_HI, r => [`每 ${at([11, 10, 9], r)} 秒震击地面敌群，${at([60, 95, 140], r)} 魔法伤害并击晕 ${at([.6, .8, 1], r)} 秒`, `Every ${at([11, 10, 9], r)}s blasts a ground crowd for ${at([60, 95, 140], r)} magic damage and stuns for ${at([.6, .8, 1], r)}s`],
      (s, r) => { s.actives.push({ kind: 'nova', cd: at([11, 10, 9], r), r: 2.4, dmg: at([60, 95, 140], r), type: 'magic', stun: at([.6, .8, 1], r), fx: 'lightning' }) }),
  ],
  'ballista/breaker': [
    dmgUp('heavybolt', '重弩箭', 'Heavy Bolts', [1.15, 1.3, 1.5]),
    skill('knockbolt', '冲击弩', 'Knockback Bolts', SKILL, r => [`${pct(at([.15, .22, .3], r))} 几率把敌人击退 ${at([1, 1.4, 1.8], r)} 格`, `${pct(at([.15, .22, .3], r))} chance to knock enemies back ${at([1, 1.4, 1.8], r)} tiles`],
      (s, r) => { s.knock = { chance: at([.15, .22, .3], r), dist: at([1, 1.4, 1.8], r) } }),
  ],
  'ballista/repeater': [
    rangeUp('steadymount', '稳固支架', 'Steady Mount', [1, 1.6, 2.2]),
    skill('apbolts', '破甲弩箭', 'Armor-Piercing Bolts', SKILL, r => [`额外无视 ${pct(at([.1, .2, .3], r))} 护甲`, `Ignores another ${pct(at([.1, .2, .3], r))} armor`], (s, r) => { s.armorPen = Math.min(.9, s.armorPen + at([.1, .2, .3], r)) }),
  ],
  'ballista/sniper': [
    airUp('skyhook', '防空弩', 'Skyhook', [1.4, 1.8, 2.3]),
    bossUp('hitlist', '刺杀名单', 'Hit List', [1.3, 1.6, 2]),
  ],
  'fire/inferno': [
    dmgUp('fanned', '烈焰增幅', 'Fanned Flames', [1.15, 1.3, 1.45]),
    rangeUp('longflame', '火舌延伸', 'Long Flames', [.6, 1.1, 1.6]),
  ],
  'fire/phoenix': [
    speedUp('feathers', '炽羽', 'Blazing Feathers', [1.1, 1.2, 1.3]),
    mrShredOn('sunfire', '日炎', 'Sunfire', [.1, .15, .2]),
  ],
  'fire/magma': [
    shredOn('obsidian', '黑曜碎片', 'Obsidian Shards', [.1, .15, .2]),
    dmgUp('moltencore', '熔核', 'Molten Core', [1.15, 1.3, 1.45]),
  ],
  'quake/fissure': [
    speedUp('rapidtremor', '频震', 'Rapid Tremors', [1.1, 1.2, 1.32]),
    rangeUp('widerift', '裂谷扩张', 'Widening Rift', [.4, .8, 1.2]),
  ],
  'quake/aftershockSpec': [
    dmgUp('seismic', '地脉共振', 'Seismic Resonance', [1.15, 1.3, 1.5]),
    deeperSlow('quicksand', '流沙', 'Quicksand'),
  ],
  'elves/warden': [
    soldierDmg('elvenmight', '精灵之力', 'Elven Might', [1.15, 1.3, 1.5]),
    soldierHp('ancientblessing', '古树祝福', 'Ancient Blessing', [1.15, 1.3, 1.5]),
  ],
  'elves/shadowblade': [
    soldierSpeed('twinblades', '双刃', 'Twin Blades', [1.12, 1.25, 1.4]),
    skill('moonarc', '月轮斩', 'Moon Arc', SKILL, r => [`近战攻击波及身边敌人，造成 ${pct(at([.3, .45, .6], r))} 伤害`, `Melee strikes sweep nearby foes for ${pct(at([.3, .45, .6], r))} damage`],
      (s, r) => { sold(s).cleave = { r: 1.2, frac: at([.3, .45, .6], r) } }),
  ],
  'elves/druid': [
    soldierRegen('regrowth', '再生', 'Regrowth', [4, 7, 10]),
    skill('thornhide', '荆棘护体', 'Thorn Hide', SKILL_LO, r => [`士兵把 ${pct(at([.15, .25, .35], r))} 受到的伤害反弹给攻击者`, `Soldiers reflect ${pct(at([.15, .25, .35], r))} of damage taken`],
      (s, r) => { sold(s).thorns = Math.max(sold(s).thorns ?? 0, at([.15, .25, .35], r)) }),
  ],
  'cavalry/lancer': [
    skill('barding', '马铠', 'Barding', SKILL, r => [`骑士护甲 +${pct(at([.1, .16, .22], r))}、生命 +${more(at([1.1, 1.2, 1.3], r))}`, `Rider armor +${pct(at([.1, .16, .22], r))} and health +${more(at([1.1, 1.2, 1.3], r))}`],
      (s, r) => { const u = sold(s); u.armor = Math.min(.85, u.armor + at([.1, .16, .22], r)); u.hp *= at([1.1, 1.2, 1.3], r) }),
    soldierDmg('warhorse', '战马', 'Warhorses', [1.15, 1.3, 1.5]),
  ],
  'cavalry/templar': [
    soldierDmg('holyblades', '圣剑', 'Holy Blades', [1.15, 1.3, 1.5]),
    soldierMr('sanctuary', '庇护', 'Sanctuary', [.15, .25, .35]),
  ],
  'cavalry/horsearcher': [
    skill('composite', '复合弓', 'Composite Bows', SKILL, r => [`骑射伤害 +${more(at([1.2, 1.4, 1.6], r))}`, `Mounted shots deal +${more(at([1.2, 1.4, 1.6], r))} damage`],
      (s, r) => { const u = sold(s); if (u.ranged) u.ranged.dmgMul *= at([1.2, 1.4, 1.6], r) }),
    skill('nimble', '灵巧骑术', 'Nimble Riding', SKILL_LO, r => [`骑手 ${pct(at([.1, .16, .22], r))} 几率闪避攻击`, `Riders dodge ${pct(at([.1, .16, .22], r))} of attacks`],
      (s, r) => { sold(s).dodge = Math.min(.75, (sold(s).dodge ?? 0) + at([.1, .16, .22], r)) }),
  ],
  'necro/bonemage': [
    soldierArmor('boneshield', '骨盾', 'Bone Shield', [.1, .16, .22]),
    soldierSpeed('quickhex', '速咒', 'Quick Hex', [1.12, 1.25, 1.4]),
  ],
  'necro/bonegolem': [
    skill('ironbones', '铁骨', 'Iron Bones', SKILL, r => [`骨巨人护甲 +${pct(at([.1, .16, .22], r))}`, `The colossus gains ${pct(at([.1, .16, .22], r))} armor`],
      (s, r) => { const sp = sold(s).special; if (sp) sp.armor = Math.min(.85, sp.armor + at([.1, .16, .22], r)) }),
    soldierRegen('marrow', '骨髓再生', 'Marrow', [4, 7, 10]),
  ],
  'necro/raise': [
    skill('plaguebearer', '瘟疫携带者', 'Plague Bearers', SKILL, r => [`骷髅倒下时爆开，周围敌人受到 ${at([30, 50, 75], r)} 伤害`, `Skeletons burst when they fall, dealing ${at([30, 50, 75], r)} around them`],
      (s, r) => { sold(s).deathNova = { dmg: at([30, 50, 75], r), r: 1.6 } }),
    soldierRespawn('gravecall', '墓地召唤', 'Grave Call', [.8, .65, .5]),
  ],
  'elemental/pyro': [
    skill('heatwave', '热浪', 'Heat Wave', SKILL, r => [`火焰波及范围 +${plus(at([.3, .55, .8], r))}`, `Fire spreads ${plus(at([.3, .55, .8], r))} wider`], (s, r) => { s.splash += at([.3, .55, .8], r) }),
    dmgUp('solarflare', '耀斑', 'Solar Flare', [1.12, 1.25, 1.4]),
  ],
  'elemental/cryo': [
    shredOn('brittle', '冰裂', 'Brittle Ice', [.1, .16, .22]),
    skill('icelance', '冰枪', 'Ice Lance', SKILL_HI, r => [`每 ${at([10, 9, 8], r)} 秒沿道路刺出冰枪，${at([55, 85, 120], r)} 魔法伤害并击晕 ${at([.3, .4, .5], r)} 秒`, `Every ${at([10, 9, 8], r)}s a lance of ice runs down the road for ${at([55, 85, 120], r)} magic damage and a ${at([.3, .4, .5], r)}s stun`],
      (s, r) => { s.actives.push({ kind: 'line', cd: at([10, 9, 8], r), len: 5, dmg: at([55, 85, 120], r), type: 'magic', stun: at([.3, .4, .5], r), fx: 'frostnova' }) }),
  ],
  'elemental/tempest': [
    speedUp('stormwinds', '雷风', 'Storm Winds', [1.1, 1.2, 1.32]),
    airUp('windshear', '风刃', 'Wind Shear', [1.35, 1.7, 2.1]),
  ],
  'elemental/geo': [
    bossUp('landslide', '山崩', 'Landslide', [1.2, 1.4, 1.65]),
    skill('seismicslam', '震地', 'Seismic Slam', SKILL_HI, r => [`每 ${at([11, 10, 9], r)} 秒重击地面敌群，${at([50, 80, 115], r)} 物理伤害并击晕 ${at([.5, .7, .9], r)} 秒`, `Every ${at([11, 10, 9], r)}s slams a ground crowd for ${at([50, 80, 115], r)} physical damage and a ${at([.5, .7, .9], r)}s stun`],
      (s, r) => { s.actives.push({ kind: 'nova', cd: at([11, 10, 9], r), r: 2.2, dmg: at([50, 80, 115], r), type: 'physical', stun: at([.5, .7, .9], r), fx: 'quake' }) }),
  ],
  'elemental/void': [
    markOn('entropy', '熵蚀', 'Entropy', [.1, .16, .22]),
    rangeUp('voidreach', '虚空延伸', 'Void Reach', [.8, 1.4, 2]),
    skill('collapse', '坍缩', 'Collapse', SKILL_HI, r => [`每 ${at([14, 12, 10], r)} 秒对血量最多的敌人造成 ${at([220, 340, 480], r)} 真实伤害`, `Every ${at([14, 12, 10], r)}s deals ${at([220, 340, 480], r)} true damage to the toughest enemy`],
      (s, r) => { s.actives.push({ kind: 'strike', cd: at([14, 12, 10], r), dmg: at([220, 340, 480], r), type: 'true', fx: 'darkblast' }) }),
  ],
  'rocket/doomsday': [
    dmgUp('warheads', '高爆弹头', 'High-Ex Warheads', [1.15, 1.3, 1.5]),
    speedUp('autoloader', '自动装填', 'Autoloader', [1.1, 1.2, 1.3], SKILL_LO),
  ],
  'rocket/swarm': [
    skill('clusterpods', '子母火箭', 'Cluster Pods', SKILL, r => [`火箭炸开时再散出 ${at([2, 3, 4], r)} 枚小火箭`, `Rockets scatter ${at([2, 3, 4], r)} mini rockets when they burst`],
      (s, r) => { s.bomblets = { count: at([2, 3, 4], r), frac: .35, r: 1.1 } }),
    speedUp('swarmrush', '蜂群加速', 'Swarm Rush', [1.1, 1.2, 1.32]),
  ],
  'rocket/seeker': [
    airUp('skynet', '天网', 'Sky Net', [1.3, 1.6, 2]),
    rangeUp('radar', '雷达', 'Radar', [1, 1.6, 2.2]),
  ],
  'balloon/bombers': [
    skill('biggerbombs', '加大药量', 'Bigger Bombs', SKILL, r => [`炸弹爆炸范围 +${plus(at([.3, .6, .9], r))}`, `Bomb radius +${plus(at([.3, .6, .9], r))}`], (s, r) => { s.splash += at([.3, .6, .9], r) }),
    skill('firebombs', '燃烧弹', 'Firebombs', SKILL, r => [`炸弹点燃地面敌人，每秒 ${at([8, 14, 20], r)} 伤害，持续 3 秒`, `Bombs set foes alight for ${at([8, 14, 20], r)} damage per second for 3s`],
      (s, r) => { s.burn = { dps: at([8, 14, 20], r), t: 3 } }),
  ],
  'balloon/fleet': [
    skill('apbombs', '穿甲炸弹', 'Armor-Piercing Bombs', SKILL, r => [`炸弹无视 ${pct(at([.2, .35, .5], r))} 护甲`, `Bombs ignore ${pct(at([.2, .35, .5], r))} armor`], (s, r) => { s.armorPen = Math.max(s.armorPen, at([.2, .35, .5], r)) }),
    dmgUp('biggerbays', '加大弹仓', 'Bigger Bays', [1.15, 1.3, 1.5]),
  ],
  'balloon/storm': [
    skill('staticcharge', '静电', 'Static Charge', SKILL, r => [`${pct(at([.1, .15, .2], r))} 几率击晕 0.5 秒`, `${pct(at([.1, .15, .2], r))} chance to stun for 0.5s`],
      (s, r) => { s.stun = { chance: at([.1, .15, .2], r), t: .5 } }),
    mrShredOn('ionstorm', '离子风暴', 'Ion Storm', [.1, .15, .2]),
  ],
}

// Two towers that send their fighters out along the roads by themselves (see RunnerStats and the engine's runners).
const run = (s: TowerStats) => s.runners!
const rats = (count: number, speed: number) => (s: TowerStats) => { s.runners = { model: 'bombrat', count, speed } }
const ratnest: TowerDef = {
  kind: 'ratnest', name: tx('爆炸鼠巢', 'Bomb Rat Den'), role: tx('老鼠背着炸弹顺着路冲进敌群自爆，不限射程', 'Rats run bombs down the road into the enemy, at any distance'),
  style: 'rat', type: 'physical', targets: 'ground', speed: 'medium', area: 'splash', color: '#d98a3d', headHeight: 1.76,
  levels: [
    { cost: 120, dmg: [12, 18], interval: 2.6, range: 3, splash: 1.5, extra: rats(4, 4.6) },
    { cost: 150, dmg: [20, 29], interval: 2.4, range: 3, splash: 1.6, extra: rats(5, 4.8) },
    { cost: 200, dmg: [32, 45], interval: 2.2, range: 3, splash: 1.7, extra: rats(6, 5) },
    { cost: 270, dmg: [48, 68], interval: 2, range: 3, splash: 1.8, extra: rats(7, 5.2) },
  ],
  specs: [
    spec('blockbuster', '重磅鼠', 'Blockbusters', '#ff8a3a', 280, '炸药加倍：伤害 +60%，爆炸范围 +0.4。', 'Twice the powder: damage +60%, blast radius +0.4.',
      s => { scaleDmg(s, 1.6); s.splash += .4 }, [
        skill('shapedcharge', '聚能装药', 'Shaped Charge', SKILL, r => [`无视 ${pct(at([.25, .4, .55], r))} 护甲`, `Ignores ${pct(at([.25, .4, .55], r))} armor`],
          (s, r) => { s.armorPen = at([.25, .4, .55], r) }),
        skill('concussion', '震荡爆破', 'Concussion', SKILL, r => [`${pct(at([.15, .22, .3], r))} 几率击晕 1 秒`, `${pct(at([.15, .22, .3], r))} chance to stun for 1s`],
          (s, r) => { s.stun = { chance: at([.15, .22, .3], r), t: 1 } }),
        skill('bossbreaker', '拆楼专家', 'Demolition Experts', SKILL_HI, r => [`对首领伤害 +${pct(at([.25, .45, .7], r))}`, `Damage to bosses +${pct(at([.25, .45, .7], r))}`],
          (s, r) => { s.bossMul = 1 + at([.25, .45, .7], r) }),
      ]),
    spec('plague', '瘟疫鼠', 'Plague Rats', '#8ad14a', 260, '爆炸让敌人中毒，每秒 14 点真实伤害，持续 4 秒，并停止回血。', 'Blasts poison for 14 true damage a second over 4s and stop regrowth.',
      s => { s.poison = { dps: 14, t: 4 } }, [
        skill('blight', '恶疫', 'Blight', SKILL, r => [`毒伤提高到每秒 ${at([22, 32, 46], r)}`, `Poison rises to ${at([22, 32, 46], r)} per second`],
          (s, r) => { s.poison = { dps: at([22, 32, 46], r), t: 4 } }),
        skill('miasma', '疫雾', 'Miasma', SKILL_HI, r => [`爆炸留下毒雾，每秒 ${at([14, 22, 32], r)} 伤害并减速 25%`, `Blasts leave a cloud dealing ${at([14, 22, 32], r)} per second and slowing 25%`],
          (s, r) => { s.zoneOnHit = { r: 1.7, dur: 3, dps: at([14, 22, 32], r), type: 'true', slow: .25, cd: 2.4 } }),
        skill('corrosion', '腐蚀', 'Corrosion', SKILL, r => [`削减 ${pct(at([.1, .16, .24], r))} 护甲和魔抗 5 秒`, `Shreds ${pct(at([.1, .16, .24], r))} armor and magic resistance for 5s`],
          (s, r) => { const v = at([.1, .16, .24], r); s.shred = { armor: v, t: 5 }; s.mrShred = { mr: v, t: 5 } }),
      ]),
    spec('tide', '鼠潮', 'Rat Tide', '#c9a27a', 270, '出鼠快 60%，多养 3 只，单只伤害 -20%。', 'Rats come 60% faster with 3 more out at once, each 20% weaker.',
      s => { s.interval /= 1.6; run(s).count += 3; scaleDmg(s, .8) }, [
        skill('litter', '多子多福', 'Big Litters', SKILL, r => [`再多养 ${at([2, 3, 5], r)} 只，出鼠再快 ${at([10, 18, 28], r)}%`, `${at([2, 3, 5], r)} more rats and ${at([10, 18, 28], r)}% faster breeding`],
          (s, r) => { run(s).count += at([2, 3, 5], r); s.interval /= 1 + at([.1, .18, .28], r) }),
        skill('firecrackers', '连环炮仗', 'Firecrackers', SKILL_HI, r => [`爆炸后再炸开 ${at([2, 3, 4], r)} 个小炮仗，各造成 35% 伤害`, `Each blast throws ${at([2, 3, 4], r)} crackers for 35% damage`],
          (s, r) => { s.bomblets = { count: at([2, 3, 4], r), frac: .35, r: .9 } }),
        skill('quickpaws', '飞毛腿', 'Quick Paws', SKILL_LO, r => [`跑得快 ${at([15, 30, 50], r)}%，伤害 +${at([6, 12, 20], r)}%`, `${at([15, 30, 50], r)}% faster on their feet, damage +${at([6, 12, 20], r)}%`],
          (s, r) => { run(s).speed *= 1 + at([.15, .3, .5], r); scaleDmg(s, 1 + at([.06, .12, .2], r)) }),
      ]),
  ],
}

const riding = (count: number, hp: number, reload: number, reach: number) => (s: TowerStats) => {
  s.runners = { model: 'horsearcher', count, speed: 3, hp, reload, reach }
}
const outriders: TowerDef = {
  kind: 'outriders', name: tx('骑射兵营', 'Horse Archer Camp'), role: tx('不断派出骑射手，沿路迎敌骑射，可对空', 'Keeps sending riders up the road, shooting as they go. Hits air'),
  style: 'rider', type: 'physical', targets: 'both', speed: 'medium', area: 'single', color: '#3fa7a0', headHeight: 1.66,
  levels: [
    { cost: 140, dmg: [5, 8], interval: 7, range: 5, extra: riding(2, 90, 1.15, 5) },
    { cost: 160, dmg: [8, 13], interval: 6.4, range: 5.2, extra: riding(3, 130, 1.1, 5.2) },
    { cost: 210, dmg: [13, 19], interval: 5.8, range: 5.5, extra: riding(3, 180, 1.05, 5.5) },
    { cost: 290, dmg: [19, 27], interval: 5.2, range: 5.8, extra: riding(4, 240, 1, 5.8) },
  ],
  specs: [
    spec('steppe', '草原铁骑', 'Steppe Riders', '#5fc7b0', 280, '同时多 2 名骑手，出兵快 25%。', 'Two more riders out at once, sent 25% faster.',
      s => { run(s).count += 2; s.interval /= 1.25 }, [
        skill('volleyfire', '连珠箭', 'Volley Fire', SKILL_HI, r => [`每次同时射 ${1 + r} 个目标`, `Looses at ${1 + r} foes at once`], (s, r) => { run(s).volley = 1 + r }),
        skill('fleet', '快马', 'Fleet Mounts', SKILL_LO, r => [`马速 +${at([12, 22, 35], r)}%，生命 +${at([15, 30, 50], r)}%`, `Mounts ${at([12, 22, 35], r)}% faster, health +${at([15, 30, 50], r)}%`],
          (s, r) => { run(s).speed *= 1 + at([.12, .22, .35], r); run(s).hp! *= 1 + at([.15, .3, .5], r) }),
        skill('drawnbow', '满弓', 'Full Draw', SKILL, r => [`射程 +${at([.5, 1, 1.5], r)}，伤害 +${at([10, 20, 30], r)}%`, `Reach +${at([.5, 1, 1.5], r)}, damage +${at([10, 20, 30], r)}%`],
          (s, r) => { const v = at([.5, 1, 1.5], r); run(s).reach! += v; s.range += v; scaleDmg(s, 1 + at([.1, .2, .3], r)) }),
      ]),
    spec('firebow', '火箭骑', 'Fire Bows', '#ff7a3a', 280, '箭矢点燃目标，每秒 12 点伤害，持续 3 秒，灼烧会停止回血。', 'Arrows burn for 12 damage a second over 3s, which stops regrowth.',
      s => { s.burn = { dps: 12, t: 3 } }, [
        skill('naphtha', '猛火油', 'Naphtha', SKILL, r => [`灼烧提高到每秒 ${at([20, 30, 44], r)}`, `Burns rise to ${at([20, 30, 44], r)} per second`], (s, r) => { s.burn = { dps: at([20, 30, 44], r), t: 3 } }),
        skill('wildfire', '野火', 'Wildfire', SKILL_HI, r => [`燃烧的敌人死亡时爆炸，造成 ${at([40, 70, 110], r)} 伤害`, `Burning foes explode on death for ${at([40, 70, 110], r)} damage`],
          (s, r) => { s.explodeOnKill = { dmg: at([40, 70, 110], r), r: 1.6 } }),
        skill('burningtips', '火镞', 'Burning Tips', SKILL, r => [`无视 ${pct(at([.15, .28, .4], r))} 护甲`, `Ignores ${pct(at([.15, .28, .4], r))} armor`], (s, r) => { s.armorPen = at([.15, .28, .4], r) }),
      ]),
    spec('falconer', '猎鹰骑', 'Falconers', '#f2c14e', 270, '对飞行单位伤害 +50%，命中标记目标：受到的伤害 +10%。', 'Damage to flyers +50%; hits mark the target to take 10% more damage.',
      s => { s.airMul = 1.5; s.mark = { amp: .1, t: 4 } }, [
        skill('eagleeye', '鹰眼', 'Eagle Eye', SKILL, r => [`${pct(at([.12, .2, .28], r))} 几率暴击，造成 2.5 倍伤害`, `${pct(at([.12, .2, .28], r))} chance to crit for 2.5×`],
          (s, r) => { s.crit = { chance: at([.12, .2, .28], r), mult: 2.5 } }),
        skill('prey', '锁定猎物', 'Marked Prey', SKILL, r => [`标记让目标受到的伤害 +${pct(at([.15, .2, .27], r))}`, `The mark raises damage taken by ${pct(at([.15, .2, .27], r))}`],
          (s, r) => { s.mark = { amp: at([.15, .2, .27], r), t: 5 } }),
        skill('swiftdraw', '速射', 'Swift Draw', SKILL, r => [`射速 +${at([15, 30, 50], r)}%`, `Fire rate +${at([15, 30, 50], r)}%`], (s, r) => { run(s).reload! /= 1 + at([.15, .3, .5], r) }),
      ]),
  ],
}

export const TOWERS: Record<TowerKind, TowerDef> = {
  archer, barracks, mage, cannon, binding, bomb, quake, fire, lightning, necro, cavalry, ballista, elves, elemental, rocket, balloon,
  ratnest, outriders, sentinel, watchtower,
}
/** The eighteen towers the player can build, in build-menu order. Neutral towers are not listed. */
for (const def of Object.values(TOWERS)) for (const sp of def.specs) sp.skills.push(...(FURTHER[def.kind + '/' + sp.id] ?? []))

export const TOWER_ORDER: TowerKind[] = ['archer', 'barracks', 'mage', 'cannon', 'binding', 'bomb', 'lightning', 'ballista',
  'fire', 'quake', 'elves', 'cavalry', 'necro', 'elemental', 'rocket', 'balloon', 'ratnest', 'outriders']
export const NEUTRAL_TOWERS: TowerKind[] = ['sentinel', 'watchtower']
/** Fewest towers a level can be played with once some are switched off on the start card. */
export const MIN_TOWERS = 3
/** A level's towers less the ones the player switched off. A list that would leave fewer than MIN_TOWERS (or fewer than
 * the level offers, where it offers fewer) is ignored, so a stale save never shrinks a level below the rule. */
export function keptTowers(offered: readonly TowerKind[], off: readonly TowerKind[] = []): TowerKind[] {
  const kept = offered.filter(k => !off.includes(k))
  return kept.length >= Math.min(MIN_TOWERS, offered.length) ? kept : [...offered]
}

export function computeTowerStats(kind: TowerKind, level: number, specId?: string | null, skillRanks: Record<string, number> = {}): TowerStats {
  const def = TOWERS[kind]
  const base = def.levels[Math.min(4, Math.max(1, level)) - 1]
  const s: TowerStats = {
    style: def.style, type: def.type, targets: def.targets, dmg: [...base.dmg], interval: base.interval, range: base.range,
    splash: base.splash ?? 0, chains: base.chains ?? 0, chainFalloff: .8, targetsCount: base.targets ?? 1, pierce: base.pierce ?? 0,
    armorPen: 0, airMul: 1, bossMul: 1, actives: [],
  }
  if (base.soldiers) {
    const u = base.soldiers
    s.soldiers = { model: u.model ?? 'footman', count: u.count ?? 3, hp: u.hp ?? 60, dmg: [...(u.dmg ?? [2, 4])] as [number, number],
      armor: u.armor ?? 0, mr: u.mr ?? 0, interval: u.interval ?? 1, respawn: u.respawn ?? 10, dodge: u.dodge,
      ranged: u.ranged && { ...u.ranged }, charge: u.charge && { ...u.charge } }
  }
  base.extra?.(s)
  const chosen = specId ? def.specs.find(item => item.id === specId) : undefined
  if (chosen) {
    chosen.apply(s)
    for (const sk of chosen.skills) {
      const rank = skillRanks[sk.id] ?? 0
      if (rank > 0) sk.apply(s, rank)
    }
  }
  return s
}

/** Total gold put into a tower; selling refunds a share of it. */
export function towerInvestment(kind: TowerKind, level: number, specId?: string | null, skillRanks: Record<string, number> = {}) {
  const def = TOWERS[kind]
  let total = 0
  for (let i = 0; i < Math.min(4, level); i++) total += def.levels[i].cost
  const chosen = specId ? def.specs.find(item => item.id === specId) : undefined
  if (chosen) {
    total += chosen.cost
    for (const sk of chosen.skills) for (let r = 0; r < (skillRanks[sk.id] ?? 0); r++) total += sk.cost[r]
  }
  return total
}
