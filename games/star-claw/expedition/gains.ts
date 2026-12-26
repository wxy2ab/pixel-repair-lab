// What a side of the expedition brings into a battle beyond the plain rules, how several such things add up, and how to say it.
// The words are made from the numbers, so no text can promise something the battle does not do.
import { STARTING_GOLD } from '../../../src/web/minigames/star-claw/bands'
import { raceById } from '../../../src/web/minigames/star-claw/content'
import { sketch } from '../../../src/web/minigames/star-claw/maps'
import { siteById } from '../../../src/web/minigames/star-claw/sites'
import { t, type BuildDef, type Mods, type RaceId, type Side, type SideSetup, type SiteKind, type Text } from '../../../src/web/minigames/star-claw/types'

export interface Ready { role: BuildDef['role']; level?: number }
/** Everything is added to the plain value: .1 means a tenth more. */
export interface Gains {
  gold?: number
  /** Share of all income. */
  eco?: number
  ready?: readonly Ready[]
  /** A crystal vein of its own at this level, and so many of the places closest to the base. */
  vein?: number; places?: number
  mods?: Partial<Mods>
  /** Light, heavy and flying troops: strength and toughness at once. */
  arms?: readonly [light: number, heavy: number, air: number]
  zeal?: number; hull?: number; ward?: number; charge?: number
}
const round = (v: number) => Math.round(v * 1000) / 1000
/** Several of them as one. Shields lie behind each other, so two of them never make a wall. */
export function gather(all: readonly (Gains | undefined)[]): Gains {
  const sum: Required<Omit<Gains, 'ready' | 'mods' | 'arms'>> & { ready: Ready[]; mods: Partial<Mods>; arms: [number, number, number] } = { gold: 0, eco: 0, vein: 0, places: 0, zeal: 0, hull: 0, ward: 0, charge: 0, ready: [], mods: {}, arms: [0, 0, 0] }
  for (const o of all) {
    if (!o) continue
    sum.gold += o.gold ?? 0; sum.eco = round(sum.eco + (o.eco ?? 0)); sum.zeal = round(sum.zeal + (o.zeal ?? 0)); sum.hull = round(sum.hull + (o.hull ?? 0)); sum.charge = round(sum.charge + (o.charge ?? 0))
    sum.vein = Math.max(sum.vein, o.vein ?? 0); sum.places += o.places ?? 0; sum.ward = round(1 - (1 - sum.ward) * (1 - (o.ward ?? 0)))
    sum.ready.push(...o.ready ?? [])
    for (const [key, v] of Object.entries(o.mods ?? {}) as [keyof Mods, number][]) sum.mods[key] = round((sum.mods[key] ?? 0) + v)
    o.arms?.forEach((v, k) => { sum.arms[k] = round(sum.arms[k] + v) })
  }
  return sum
}
/** The kinds of places on a field, the closest to a side's core first. */
export function nearby(map: string, layout: number, side: Side): SiteKind[] {
  const { spots, cores } = sketch(map, layout), far = (n: number, { x, y }: { x: number; y: number }) => Math.hypot(x - cores[n][0], y - cores[n][1])
  return spots.filter(spot => far(side, spot) < far(1 - side, spot) - 4).sort((a, b) => far(side, a) - far(side, b)).map(spot => spot.kind)
}
/** Tactics are this far charged at the start of any battle. */
export const CHARGED = .35
/** The most a shield may ever swallow. */
const THICKEST = .4
/** What a side of the battle really gets. */
export function equip(race: RaceId, all: Gains, { side, map, layout, wear = 1, gold = STARTING_GOLD, eco = 1 }: { side: Side; map: string; layout: number; wear?: number; gold?: number; eco?: number }): SideSetup {
  const near = nearby(map, layout, side), holds: { kind: SiteKind; level?: number }[] = []
  if (all.vein) holds.push({ kind: 'ore', level: Math.min(4, all.vein) })
  // The vein is the nearest crystal place already, so the ones that come on top pass over it once.
  const vein = all.vein ? near.indexOf('ore') : -1
  for (const kind of near.filter((_, n) => n !== vein).slice(0, all.places ?? 0)) holds.push({ kind })
  const mods = Object.fromEntries(Object.entries(all.mods ?? {}).filter(([, v]) => v)) as Partial<Mods>
  return { race, gold: Math.max(60, Math.round(gold + (all.gold ?? 0))), eco: Math.max(.2, round(eco * (1 + (all.eco ?? 0)))),
    ...all.ready?.length && { ready: all.ready.map(o => ({ ...o })) }, ...holds.length && { holds }, ...Object.keys(mods).length && { mods },
    ...all.arms?.some(v => v) && { arms: [1 + all.arms[0], 1 + all.arms[1], 1 + all.arms[2]].map(v => Math.max(.3, round(v))) as [number, number, number] },
    ...all.zeal && { zeal: Math.max(.2, 1 + all.zeal) }, ...all.hull && { hull: Math.max(.3, 1 + all.hull) }, ...wear < 1 && { wear: round(wear) },
    ...all.ward && { ward: Math.min(THICKEST, all.ward) }, ...all.charge && { charge: Math.min(1, round(CHARGED + all.charge)) } }
}

// ---- in words -----------------------------------------------------------------------------------
export interface Line { text: Text; bad?: true }
const signed = (v: number) => (v < 0 ? '−' : '+') + Math.round(Math.abs(v) * 100) + '%'
const MODS: Record<keyof Mods, Text> = {
  damage: t('全军伤害', 'damage'), hp: t('全军生命', 'health'), speed: t('移动速度', 'march speed'), reach: t('射程', 'range'), haste: t('射速', 'rate of fire'), muster: t('每批出兵', 'squad size'),
  income: t('核心和矿脉收入', 'income of core and veins'), bounty: t('击败敌人的收益', 'pay for defeated enemies'), tower: t('炮塔伤害', 'tower damage'), build: t('建筑耐久', 'building durability'), siege: t('对建筑伤害', 'damage to buildings'), sites: t('资源点驻军和炮塔', 'garrisons and turrets of places'), tactic: t('战术充能速度', 'tactic charging'),
}
/** What more of its gift means for each race. */
const ZEAL: Record<RaceId, Text> = { human: t('齐射频率', 'volley frequency'), swarm: t('虫卵积攒', 'eggs from the fallen'), radiant: t('聚光增伤', 'focus bonus'), dark: t('暗袭首枪伤害', 'ambush first shot'), meteor: t('坠落伤害', 'falling star damage') }
const ARMS = [t('轻甲部队攻防', 'light troops, strength and health'), t('重甲部队攻防', 'heavy troops, strength and health'), t('飞行部队攻防', 'flying troops, strength and health')] as const
export const buildName = (race: RaceId, { role, level = 1 }: Ready): Text => { const { name } = raceById.get(race)!.builds.find(b => b.role === role)!; return t(`${level} 级${name.zh}`, `${name.en} L${level}`) }
export function lines(all: Gains, race: RaceId): Line[] {
  const out: Line[] = [], add = (v: number | undefined, zh: string, en: string) => { if (v) out.push({ text: t(zh, en), ...v < 0 && { bad: true as const } }) }, share = (v: number | undefined, name: Text) => add(v, `${name.zh} ${signed(v ?? 0)}`, `${signed(v ?? 0)} ${name.en}`)
  if (all.ready?.length) {
    const heads = new Map<string, { text: Text; n: number }>()
    for (const o of all.ready) { const text = buildName(race, o), seen = heads.get(text.zh); if (seen) seen.n++; else heads.set(text.zh, { text, n: 1 }) }
    const list = [...heads.values()].map(({ text, n }) => n > 1 ? t(`${n} 座 ${text.zh}`, `${n} × ${text.en}`) : text)
    add(1, `开局就有 ${list.map(o => o.zh).join('、')}`, `Starts with ${list.map(o => o.en).join(', ')}`)
  }
  add(all.vein, `开局占有最近的晶矿脉（${all.vein} 级）`, `Holds the nearest crystal vein (L${all.vein})`)
  add(all.places, `开局占有自己半场最近的 ${all.places} 处资源点`, all.places === 1 ? 'Holds the nearest place' : `Holds the ${all.places} nearest places on its own half`)
  add(all.gold, `开局晶矿 ${(all.gold ?? 0) < 0 ? '−' : '+'}${Math.abs(all.gold ?? 0)}`, `${(all.gold ?? 0) < 0 ? '−' : '+'}${Math.abs(all.gold ?? 0)} starting crystals`)
  share(all.eco, t('所有收入', 'all income'))
  if (all.arms && all.arms[0] && all.arms[0] === all.arms[1] && all.arms[1] === all.arms[2]) share(all.arms[0], t('全军攻防', 'strength and health of all troops')); else all.arms?.forEach((v, k) => share(v, ARMS[k]))
  for (const [key, v] of Object.entries(all.mods ?? {}) as [keyof Mods, number][]) share(v, MODS[key])
  share(all.zeal, ZEAL[race])
  add(all.ward, `全军受到的伤害 −${Math.round((all.ward ?? 0) * 100)}%`, `Troops take ${Math.round((all.ward ?? 0) * 100)}% less damage`)
  share(all.hull, t('核心耐久', 'core durability'))
  add(all.charge, `战术开局充能 +${Math.round((all.charge ?? 0) * 100)}%`, `Tactics start ${Math.round((all.charge ?? 0) * 100)}% further charged`)
  return out.sort((a, b) => Number(!!a.bad) - Number(!!b.bad))
}
export const siteNames = (kinds: readonly SiteKind[]): Text => t(kinds.map(k => siteById.get(k)!.name.zh).join('、'), kinds.map(k => siteById.get(k)!.name.en).join(', '))
