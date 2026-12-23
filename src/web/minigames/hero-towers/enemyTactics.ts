import { ENEMIES } from './enemies'
import type { Enemy } from './engine'
import { tx, type Text, type LevelDef, type DamageType } from './types'

export type TacticKind = 'focus' | 'warcry' | 'bastion' | 'purge' | 'veil' | 'march'
export type Resistance = 'poison' | 'shock' | 'arcane'
export interface TacticEvent {
  t: 'tactic'
  kind: TacticKind | Resistance
  stage: 'windup' | 'release' | 'interrupt' | 'resist'
  by: number; x: number; y: number; z: number; r: number; targets: number[]
}
interface Cast { kind: TacticKind; remaining: number; duration: number; r: number }
interface Training {
  from: number
  ability?: TacticKind
  poison?: number
  shock?: number
}
export interface EnemyCombat {
  stage: number
  kit: Training
  cooldown: number
  cast?: Cast
  focusT: number; wardT: number; frenzyT: number; barrierT: number
  barrier: number
  resistAt: number
}
const names = {
  focus: tx('猎手专注', 'Deadeye'), warcry: tx('沸血战吼', 'Blood Roar'),
  bastion: tx('铸甲', 'Iron Mantle'), purge: tx('净化脉冲', 'Purifying Pulse'),
  veil: tx('隔魔帷幕', 'Spell Veil'), march: tx('疾行令', 'Quick March'),
  poison: tx('毒抗', 'Poison resist'), shock: tx('电抗', 'Shock resist'), arcane: tx('魔抗', 'Magic resist'),
}
export const tacticName = (kind: TacticKind | Resistance) => names[kind]
const drills: Record<TacticKind, {windup: number; cd: number; r: number; count: number}> = {
  focus:   { windup: 1.1, cd: 10, r: 1.1, count: 1 },
  warcry:  { windup: .9, cd: 14, r: 2.5, count: 3 },
  bastion: { windup: 1, cd: 13, r: 2.1, count: 2 },
  purge:   { windup: 1.1, cd: 12, r: 3.4, count: 2 },
  veil:    { windup: 1.15, cd: 14, r: 3, count: 4 },
  march:   { windup: 1, cd: 12, r: 3.2, count: 4 },
}

// The same formations gain a second role as the campaign advances. No RNG
// calls: a replay or a preview must never alter the order of hit rolls.
const schools: Record<string, Training> = {
  ironvanguard: { from: 6, ability: 'bastion' },
  hexhunter: { from: 15, ability: 'veil' },
  cloudlancer: { from: 27, ability: 'march' },
  siegecaller: { from: 41, ability: 'purge' },
  duskmarshal: { from: 57, ability: 'warcry', poison: .4 },
  windbanner: { from: 37, ability: 'march' },
  tidepriest: { from: 49, ability: 'purge', poison: .55 },
  stormchief: { from: 61, ability: 'warcry', shock: .65 },
  crossbow: { from: 10, ability: 'focus' },
  spider: { from: 12, poison: .55 },
  troll: { from: 15, ability: 'warcry' },
  gargoyle: { from: 17, shock: .4 },
  skeleton: { from: 17, poison: .4 },
  summoner: { from: 19, ability: 'veil' },
  golem: { from: 21, ability: 'bastion', shock: .35 },
  mosshulk: { from: 22, poison: .35 },
  medic: { from: 23, ability: 'purge' },
  bloodlord: { from: 24, ability: 'warcry', poison: .35 },
  magmabrute: { from: 25, ability: 'bastion', poison: .5 },
  wyvern: { from: 28, ability: 'march' },
  absorbguard: { from: 30, shock: .3 },
  wardweaver: { from: 33, ability: 'veil' },
  aegis: { from: 37, ability: 'bastion' },
  hurler: { from: 41, ability: 'focus' },
  shaman: { from: 45, ability: 'purge' },
  knight: { from: 49, ability: 'bastion' },
  boarrider: { from: 53, ability: 'march' },
  warlock: { from: 57, ability: 'veil', shock: .25 },
}
// Only coordinated endless runs advance past stage 80 (two stages per wave).
// Each new drill keeps any resistance learned earlier. Old runs stay capped.
const endlessDrills: Record<string, Training> = {
  drummer: { from: 102, ability: 'march' },
  mosshulk: { from: 122, ability: 'warcry', poison: .35 },
  wraith: { from: 142, ability: 'veil' },
  gargoyle: { from: 162, ability: 'march', shock: .4 },
  raider: { from: 182, ability: 'warcry' },
  wolf: { from: 202, ability: 'march' },
}
const stoneBoss = { from: 29, shock: .3 }
const cryptBoss = { from: 25, poison: .4 }
const commander = { from: 45, ability: 'warcry' } as const
function training(kind: string, stage: number): Training | undefined {
  if (!stage) return
  const def = ENEMIES[kind]
  const drill = endlessDrills[kind]
  let kit = drill && stage >= drill.from ? drill : schools[kind]
  if (def?.boss) {
    if (['golem','yeti','gargoyle','crab'].includes(def.model)) kit = stoneBoss
    else if (['lich','skeleton','scorpion','spider'].includes(def.model)) kit = cryptBoss
    else if (['warlord','ogre','minotaur'].includes(def.model) && !def.rage) kit = commander
  }
  return kit && stage >= kit.from ? kit : undefined
}

export function tacticsStage(level: LevelDef, waveNumber: number) {
  if (!level.tactics) return 0
  if (!level.endless) return level.number
  const stage = Math.max(1, waveNumber) * 2
  return level.formations ? stage : Math.min(80, stage)
}
type Intel = { kind: TacticKind | Resistance; name: Text; detail: Text; counter: Text }
const breakCast = tx('蓄力时眩晕，或单次打掉 12% 最大生命。', 'Stun during the windup or hit for 12% of max HP in one blow.')
const intel: Record<TacticKind, Omit<Intel,'name' | 'kind'>> = {
  focus: {
    detail: tx('瞄准后专注 4 秒，远射、投掷加快 40%，弩箭伤害提高 30%。', 'Focus for 4s. Shoots and throws 40% faster. Bolts hit 30% harder.'),
    counter: tx('近战拦截或眩晕可打断专注。', 'Engage in melee or stun to disrupt focus.'),
  },
  warcry: {
    detail: tx('生命低于一半时，与两名近卫狂暴 4 秒，移速提高 20%，近战伤害提高 35%。', 'Below half health, enrages itself and two nearby allies for 4s. +20% speed and +35% melee damage.'),
    counter: tx('半血时集中火力，眩晕可打断战吼。', 'Focus fire at half health. Stun to interrupt the roar.'),
  },
  bastion: {
    detail: tx('负伤后为自己和一名同伴铸甲，4 秒内抵挡自身最大生命 14% 的物理伤害。', 'When wounded, shields itself and one ally for 4s. Absorbs physical damage up to 14% of each target’s max HP.'),
    counter: tx('魔法或毒伤能绕过这层护盾。', 'Magic and poison bypass this shield.'),
  },
  purge: {
    detail: tx('为至多两名负伤同伴清除灼烧、中毒、减速和定身。', 'Cleanses burns, poison, slow and root from up to two wounded allies.'),
    counter: tx('优先眩晕施法者。净化后立刻补上灼烧或中毒。', 'Stun the caster or reapply burns or poison right after the pulse.'),
  },
  veil: {
    detail: tx('为至多 4 名同伴披上帷幕，4 秒内少受 30% 魔法伤害。', 'Covers up to 4 allies for 4s, reducing magic damage by 30%.'),
    counter: tx('用箭塔、重弩或火炮打穿帷幕。', 'Arrows, bolts and cannon shells pass through the veil.'),
  },
  march: {
    detail: tx('带至多 3 名同类空军或地面友军冲刺 3 秒，移速提高 30%。', 'Rushes with up to three allies of the same altitude for 3s at +30% speed.'),
    counter: tx('眩晕可打断号令。束缚塔能拖慢冲锋的队伍。', 'Stun the caller or slow the advancing group with a Binding Tower.'),
  },
}
// Officers can rally a whole rank. Keep the same interrupt windows as regular troops.
const officers: Partial<Record<string, { count: number; detail: Text }>> = {
  hexhunter: { count: 2, detail: tx('为另两名同伴展开帷幕，4 秒内少受 30% 魔法伤害。', 'Shrouds up to two other allies in a veil for 4s, reducing magic damage by 30%.') },
  cloudlancer: { count: 3, detail: tx('与至多两名同路飞兵一起加速 30%，持续 3 秒。', 'Rushes with up to two other flyers on its route for 3s at +30% speed.') },
  siegecaller: { count: 3, detail: tx('为至多三名伤兵驱散灼烧、中毒、减速和定身。号手无法净化自己。', 'Cleanses burns, poison, slows and roots from up to three wounded allies. The herald cannot cleanse itself.') },
  duskmarshal: { count: 4, detail: tx('半血以下时，与至多三名近卫狂暴 4 秒，移速提高 20%，近战伤害提高 35%。', 'Below half health, enrages itself and up to three guards for 4s. +20% speed and +35% melee damage.') },
  windbanner: { count: 8, detail: tx('带至多 7 名地面友军冲锋 3 秒，移速提高 30%。', 'Charges with up to seven ground allies for 3s at +30% speed.') },
  tidepriest: { count: 4, detail: tx('为至多 4 名负伤同伴清除灼烧、中毒、减速和定身。', 'Cleanses burns, poison, slow and root from up to four wounded allies.') },
  stormchief: { count: 6, detail: tx('半血以下时，与至多 5 名近卫狂暴 4 秒，移速提高 20%，近战伤害提高 35%。', 'Below half health, enrages itself and up to five guards for 4s. +20% speed and +35% melee damage.') },
}
export function enemyIntel(kind: string, stage = 80): Intel[] {
  const kit = training(kind, stage)
  if (!kit) return []
  const rows: Intel[] = []
  if (kit.ability) {
    const info = intel[kit.ability]
    const seconds = drills[kit.ability].windup
    const detail = officers[kind]?.detail ?? info.detail
    rows.push({ ...info, kind: kit.ability, name: names[kit.ability], detail: tx(`蓄力 ${seconds} 秒。${detail.zh}`, `Windup ${seconds}s. ${detail.en}`) })
  }
  if (kit.poison) {
    const p = Math.round(kit.poison * 100)
    rows.push({ kind: 'poison', name: names.poison, detail: tx(`毒伤降低 ${p}%。`, `Takes ${p}% less poison damage.`),
      counter: ENEMIES[kind].regen
        ? tx('灼烧仍有效。中毒仍能压制再生。', 'Burns still work. Poison still prevents regeneration.')
        : tx('改用灼烧或直接伤害。', 'Switch to burns or direct hits.') })
  }
  if (kit.shock) {
    const p = Math.round(kit.shock * 100)
    rows.push({ kind: 'shock', name: names.shock, detail: tx(`雷电伤害降低 ${p}%。`, `Takes ${p}% less lightning damage.`),
      counter: tx('换用魔法塔的奥术弹或物理攻击。', 'Use arcane bolts or physical attacks.') })
  }
  return rows
}
export const interruptHint = breakCast

const recruit: Training = { from: 0 }
function prepare(stage: number, kit: Training, id: number): EnemyCombat {
  return { stage, kit, cooldown: 1.8 + (id % 7) * .17, focusT: 0, wardT: 0, frenzyT: 0,
    barrierT: 0, barrier: 0, resistAt: 0 }
}
export function train(e: Enemy, stage: number) {
  const kit = training(e.kind, stage)
  if (kit) e.combat = prepare(stage, kit, e.id)
}

const needsPurge = (e: Enemy) => e.hp < e.maxHp && (e.slowT > 0 || e.rootT > 0 || e.burnT > 0 || e.poisonT > 0)
const blocked = (e: Enemy) => e.blockUnit >= 0 || e.blockBarrier >= 0
function eligible(e: Enemy, target: Enemy, kind: TacticKind) {
  if (target.dead || target.path !== e.path || target.def.boss) return false
  switch (kind) {
    case 'march': return !!target.def.flying === !!e.def.flying && target.hasteT <= 0
    case 'warcry': return !target.def.flying && !target.raged && !target.combat?.frenzyT
    case 'purge': return target !== e && needsPurge(target)
    case 'veil': return target !== e && !target.combat?.wardT
    case 'bastion': return !target.def.flying && !target.combat?.barrierT
    default: return false
  }
}

type Emit = (event: TacticEvent) => void
/** Per-lane intervals keep a full column from chain-casting the same spell. */
export class EnemyTactics {
  private readonly next = new Map<number, Partial<Record<TacticKind, number>>>()
  constructor(private send: Emit) {}
  private show(e: Enemy, kind: TacticEvent['kind'], stage: TacticEvent['stage'], r: number, targets: number[] = []) {
    this.send({ t: 'tactic', stage, kind, by: e.id, x: e.x, y: e.y, z: e.z, r, targets })
  }
  interrupt(e: Enemy) {
    const c = e.combat
    if (!c) return
    c.focusT = 0
    if (!c.cast) return
    const { kind, r } = c.cast
    c.cast = undefined
    c.cooldown = drills[kind].cd * .65
    this.show(e, kind, 'interrupt', r)
  }
  /** Poison damage is a separate channel even though it normally bypasses armor.
   * Shock is a subtype of magic, never inferred from projectile color. */
  mitigate(e: Enemy, amount: number, type: DamageType, element?: Resistance) {
    const c = e.combat!
    let reduced: Resistance | 'bastion' | undefined
    if (type === 'physical' && c.barrierT > 0) {
      const stopped = Math.min(amount, c.barrier)
      c.barrier -= stopped
      amount -= stopped
      if (c.barrier <= 0) c.barrierT = 0
      reduced = 'bastion'
    }
    if (type === 'magic' && c.wardT > 0) {
      amount *= .7
      reduced = 'arcane'
    }
    if (element === 'poison' && c.kit.poison) {
      amount *= 1 - c.kit.poison
      reduced = 'poison'
    }
    if (element === 'shock' && c.kit.shock) {
      amount *= 1 - c.kit.shock
      reduced = 'shock'
    }
    if (reduced && e.age >= c.resistAt) {
      c.resistAt = e.age + .65
      this.show(e, reduced, 'resist', .6)
    }
    return amount
  }
  private candidates(e: Enemy, kind: TacticKind, enemies: readonly Enemy[]) {
    const { r } = drills[kind]
    const count = officers[e.kind]?.count ?? drills[kind].count
    const includeCaster = kind !== 'purge' && kind !== 'veil'
    const party: Enemy[] = includeCaster ? [e] : []
    if (count === 1) return party
    const nearby: Enemy[] = []
    for (const ally of enemies) {
      if (ally === e || (ally.x - e.x) ** 2 + (ally.z - e.z) ** 2 > r * r || !eligible(e, ally, kind)) continue
      nearby.push(ally)
    }
    // Tend the worst wounds, shield the vanguard, and move as one group.
    if (kind === 'purge') nearby.sort((a,b) => a.hp / a.maxHp - b.hp / b.maxHp)
    else nearby.sort((a,b) => b.dist - a.dist)
    return party.concat(nearby.slice(0, count - party.length))
  }
  private resolve(e: Enemy, kind: TacticKind, enemies: readonly Enemy[]) {
    const c = e.combat!
    const selected = this.candidates(e, kind, enemies)
    c.cast = undefined
    c.cooldown = drills[kind].cd
    if (!selected.length) {
      this.show(e, kind, 'interrupt', drills[kind].r)
      return
    }
    for (const other of selected) {
      const buff = other.combat ??= prepare(c.stage, recruit, other.id)
      switch (kind) {
        case 'focus': buff.focusT = 4; break
        case 'bastion':
          buff.barrierT = 4
          buff.barrier = other.maxHp * .14
          break
        case 'warcry': buff.frenzyT = 4; break
        case 'purge':
          other.burnT = other.poisonT = other.slowT = other.rootT = 0
          other.burnDps = other.poisonDps = 0
          other.slowF = 1
          other.boom = null
          break
        case 'veil': buff.wardT = 4; break
        case 'march':
          other.hasteMul = Math.max(other.hasteMul, 1.3)
          other.hasteT = Math.max(other.hasteT, 3)
          break
      }
    }
    e.attackAnim = 0
    this.show(e, kind, 'release', drills[kind].r, selected.map(o => o.id))
  }
  update(e: Enemy, dt: number, time: number, enemies: readonly Enemy[]) {
    const c = e.combat!
    if (c.barrierT > 0 && (c.barrierT -= dt) <= 0) c.barrierT = c.barrier = 0
    if (c.wardT > 0) c.wardT = Math.max(0, c.wardT - dt)
    if (c.frenzyT > 0) c.frenzyT = Math.max(0, c.frenzyT - dt)
    if (c.focusT > 0) c.focusT = blocked(e) ? 0 : Math.max(0, c.focusT - dt)
    const kind = c.kit.ability
    if (!kind) return
    if (e.stunT > 0 || (kind === 'focus' && blocked(e))) {
      if (c.cast || c.focusT > 0) this.interrupt(e)
      return
    }
    if (c.cast) {
      if ((c.cast.remaining -= dt) <= 0) this.resolve(e, kind, enemies)
      return
    }
    if ((c.cooldown -= dt) > 0 || e.pauseT > 0 || e.mendT > 0 || e.chargeT > 0) return
    c.cooldown = .45
    const lane = this.next.get(e.path) ?? {}
    if ((lane[kind] ?? 0) > time) return
    if (kind === 'warcry' && (e.hp >= e.maxHp * .5 || c.frenzyT)) return
    if (kind === 'bastion' && (e.hp >= e.maxHp * .8 || c.barrierT)) return
    if (kind === 'focus' && !(e.def.hurl || e.attackAnim < 2 || e.hp < e.maxHp)) return
    if (kind === 'march' && (e.hasteT > 0 || e.dist < 4)) return
    if (kind === 'purge' || kind === 'veil' || kind === 'march') {
      const candidates = this.candidates(e, kind, enemies)
      if (candidates.length < (kind === 'march' ? 2 : 1)) return
    }
    const { windup, r } = drills[kind]
    c.cast = { kind, remaining: windup, duration: windup, r }
    lane[kind] = time + (kind === 'focus' ? 2.4 : 4.5)
    this.next.set(e.path, lane)
    this.show(e, kind, 'windup', r)
  }
}
