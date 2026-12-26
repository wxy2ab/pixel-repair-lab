// How everybody handles his weapon: how far it reaches, how long a stroke takes, whether there is a shield to stop one with,
// and how hard it hits. The unit table says what somebody is worth; this one says what his fight looks like.
import type { Text, UnitKind } from './types'

export type Arm = 'sword' | 'axe' | 'twin' | 'pike' | 'hammer' | 'lance' | 'claw' | 'fist' | 'staff' | 'bow' | 'keg' | 'blade'
/** The strokes. The picture has a motion for each of them. */
export const SLASH = 0, BACKHAND = 1, CHOP = 2, THRUST = 3, BASH = 4, SPIN = 5, FINISH = 6, SHOT = 7, CLAW = 8, PUNCH = 9, POUND = 10
export const STROKES = ['slash', 'backhand', 'chop', 'thrust', 'bash', 'spin', 'finish', 'shot', 'claw', 'punch', 'pound'] as const
/** Harm and weight of each stroke beside an ordinary one. */
export const WEIGHT = [
  { harm: 1, force: 1 }, { harm: .95, force: .9 }, { harm: 1.15, force: 1.25 }, { harm: 1.05, force: .8 }, { harm: .55, force: 2.1 }, { harm: .9, force: 1.4 },
  { harm: 1.2, force: .5 }, { harm: 1, force: .5 }, { harm: 1, force: 1 }, { harm: 1, force: 1.3 }, { harm: 1.2, force: 1.6 },
] as const
/** Share of a stroke after which it lands. */
export const CONTACT = .42

export interface Style {
  arm: Arm
  moves: readonly number[]
  /** Metres beyond both bodies at which a stroke still lands. */
  reach: number
  /** Seconds a stroke takes, and seconds from one to the next. */
  time: number
  beat: number
  /** Chance that a blow from the front ends on the shield, and that the weapon turns it aside and throws the striker off balance. */
  block: number
  parry: number
  /** How hard a stroke pushes, measured against the mass of whoever it hits. */
  force: number
  /** How many others the same stroke catches. */
  wide: number
  /** How well it runs somebody over, and how well it stands when somebody tries. Above 3 it holds points in the way. */
  shock: number
  brace: number
  /** How much of its table value it brings into a melee. Whoever has other ways to do harm, or more reach than most, needs less of it. */
  might: number
  mounted?: boolean
}
const style = (arm: Arm, moves: readonly number[], o: Partial<Style>): Style => ({ arm, moves, reach: .42, time: .58, beat: 1, block: 0, parry: .06, force: 1, wide: 0, shock: 1, brace: 1, might: 1, ...o })
const HACK = [SLASH, BACKHAND, CHOP, SLASH, THRUST], SHIELDED = [SLASH, THRUST, BACKHAND, BASH, CHOP], POINTS = [THRUST, THRUST, THRUST, BASH], HEAVY = [CHOP, SLASH, BACKHAND, SPIN]

export const ARMS: Record<UnitKind, Style> = {
  // The horde.
  grunt: style('sword', HACK, { block: .1, parry: .07, shock: .95 }),
  runner: style('twin', [SLASH, BACKHAND, THRUST], { reach: .34, time: .42, beat: .74, parry: .14, force: .6, shock: .7, brace: .7 }),
  pikeman: style('pike', POINTS, { reach: 1.3, time: .62, beat: 1.14, parry: .08, force: 1.1, shock: .7, brace: 3.4 }),
  bomber: style('keg', [BASH], { reach: .2 }),
  hurler: style('axe', [CHOP, SLASH, BACKHAND], { time: .6, beat: 1.1, parry: .05, force: 1.2, brace: .9 }),
  berserker: style('twin', [SLASH, BACKHAND, CHOP, SPIN], { reach: .56, time: .56, beat: .84, parry: .08, force: 2.6, wide: 2, shock: 1.35, brace: 1.3 }),
  legion: style('sword', SHIELDED, { time: .6, beat: 1.08, block: .36, force: 1.1, shock: 1, brace: 1.9, might: 1.12 }),
  acolyte: style('staff', [CHOP, THRUST, SLASH], { reach: .55, time: .62, beat: 1.1, parry: .12, force: .9, shock: .7, brace: .9, might: 1.25 }),
  rider: style('axe', [SLASH, BACKHAND, CHOP], { reach: .66, beat: .95, block: .08, force: 2.4, wide: 1, shock: 1.75, brace: 1.2, mounted: true }),
  brute: style('hammer', HEAVY, { reach: .66, time: .84, beat: 1.34, block: .1, force: 4.4, wide: 2, shock: 1.5, brace: 2.2, might: 1.4 }),
  drummer: style('hammer', [CHOP, SLASH], { reach: .46, time: .7, beat: 1.4, force: 2.4, brace: 1.4 }),
  necromancer: style('staff', [CHOP, THRUST], { reach: .62, time: .7, beat: 1.4, force: 1.6 }),
  skeleton: style('sword', HACK, { time: .56, beat: 1.02, parry: .03, force: .8, shock: .6, brace: .6 }),
  ogre: style('hammer', [SLASH, BACKHAND, CHOP], { reach: 1.1, time: 1.05, beat: 1.8, force: 14, wide: 4, shock: 1.6, brace: 1.6, might: 0.8 }),
  golem: style('fist', [PUNCH, PUNCH, POUND], { reach: 1.2, time: 1.15, beat: 1.95, force: 24, wide: 5, shock: 1.6, brace: 2, might: 0.9 }),
  titan: style('hammer', [SLASH, CHOP, BACKHAND], { reach: 1.8, time: 1.35, beat: 2.3, force: 44, wide: 9, shock: 1.6, brace: 2 }),
  overlord: style('blade', [SLASH, BACKHAND, CHOP], { reach: 2, time: 1.2, beat: 2, force: 36, wide: 9, shock: 1.6, brace: 2 }),
  ram: style('fist', [BASH], { reach: .5, time: .8, beat: 1.3, force: 10, wide: 2, shock: 1.8, brace: 2 }),
  wagon: style('fist', [BASH], { reach: .5, time: .8, beat: 1.3, force: 10, wide: 2, shock: 1.8, brace: 2 }),
  catapult: style('fist', [BASH], { reach: .5, time: .8, beat: 1.4, force: 8, wide: 1, brace: 2 }),
  bat: style('claw', [CLAW], { reach: .4, time: .5, beat: .86, parry: .1, force: .6, shock: .6 }),
  gargoyle: style('claw', [CLAW], { reach: .55, time: .6, beat: 1, block: .1, force: 2.4, wide: 1, shock: 1.1, brace: 1.4 }),
  airship: style('fist', [BASH], { reach: .6, time: .8, beat: 1.2, force: 8, wide: 3 }),
  drake: style('claw', [CLAW], { reach: 1.2, time: .9, beat: 1.4, force: 12, wide: 4, shock: 1.6, brace: 1.6 }),
  // The kingdom.
  footman: style('sword', SHIELDED, { block: .3, parry: .08, shock: .95, brace: 1.5 }),
  warrior: style('axe', HEAVY, { reach: .58, time: .66, beat: 1.05, parry: .16, force: 2.2, wide: 1, shock: 1.25, brace: 1.2 }),
  knight: style('lance', [THRUST, SLASH, BACKHAND], { reach: .84, beat: .95, block: .2, force: 2.6, wide: 1, shock: 2, brace: 3, mounted: true }),
  mech: style('hammer', [PUNCH, SLASH, POUND], { reach: .95, time: .95, beat: 1.5, block: .16, force: 12, wide: 3, shock: 1.5, brace: 2.2 }),
  spellblade: style('blade', [SLASH, BACKHAND, THRUST, SPIN], { reach: .54, time: .48, beat: .8, parry: .24, force: 1.6, wide: 1, shock: 1.1, brace: 1.1 }),
  arcknight: style('lance', [THRUST, SLASH, BACKHAND], { reach: 1.05, beat: .94, block: .2, parry: .08, force: 3.4, wide: 2, shock: 2.5, brace: 3.4, mounted: true }),
  archer: style('bow', [SLASH, BACKHAND], { reach: .34, time: .52, beat: 1, parry: .08, force: .7, shock: .6, brace: .7 }),
  balloon: style('fist', [BASH], { reach: .3, time: .6, beat: .8, force: 1.4 }),
  eagle: style('claw', [CLAW], { reach: .46, time: .46, beat: .76, parry: .16, force: 1.3, shock: 1.2 }),
  griffin: style('claw', [CLAW], { reach: .8, time: .66, beat: 1.02, block: .1, force: 7, wide: 2, shock: 1.7, brace: 1.6 }),
  hero: style('blade', [SLASH, BACKHAND, SPIN, THRUST, CHOP], { reach: .85, time: .46, beat: .7, block: .3, parry: .22, force: 6, wide: 3, shock: 1.4, brace: 9 }),
}

// ---- weapon against weapon -----------------------------------------------------------------------------------------------

type Trait = Arm | 'shield' | 'horse'
/** Whom each weapon has the better of, roughly and the way everybody knows it: a sword is quicker than an axe, an axe hews the
 * shafts of pikes, and points keep swords away and stop horses. A hammer does not care about shields, two light blades are
 * twice round whoever swings something heavy, and a lance rides down whoever has neither points nor a shield. */
const BEATS: Record<Arm, readonly Trait[]> = {
  sword: ['axe', 'claw'], axe: ['pike', 'fist'], pike: ['sword', 'blade', 'horse'], twin: ['hammer', 'fist'], hammer: ['shield'], lance: ['sword', 'staff', 'bow', 'twin'],
  blade: ['axe', 'staff'], claw: ['bow', 'staff'], fist: ['shield'], staff: [], bow: [], keg: [],
}
const SHIELD = .2
const over = (a: Style, d: Style) => {
  const list = BEATS[a.arm]
  // Light blades slide off a shield.
  return !!d.mounted && list.includes('horse') || d.block >= SHIELD && list.includes('shield') || !d.mounted && !(d.arm === 'sword' && d.block >= SHIELD && a.mounted) && list.includes(d.arm) || a.block >= SHIELD && !a.mounted && (d.arm === 'twin' || d.arm === 'claw')
}
const table = new Map<UnitKind, Map<UnitKind, number>>()
/** 1 when the first has the better weapon against the second, -1 the other way round, and 0 when it is all the same. */
export function versus(a: UnitKind, d: UnitKind): number {
  let row = table.get(a)
  if (!row) table.set(a, row = new Map())
  let v = row.get(d)
  if (v === undefined) { const up = over(ARMS[a], ARMS[d]), down = over(ARMS[d], ARMS[a]); row.set(d, v = up === down ? 0 : up ? 1 : -1) }
  return v
}
/** What that is worth: harm dealt, and how much of the other's skill at turning a blade aside is left. */
export const MATCH = { better: 1.25, worse: .8, parry: .4 }

const T = (zh: string, en: string): Text => ({ zh, en })
export const ARM_NAMES: Record<Arm, Text> = {
  sword: T('刀剑', 'Sword'), axe: T('战斧', 'Axe'), twin: T('双刃', 'Twin blades'), pike: T('长枪', 'Pike'), hammer: T('重锤', 'Hammer'), lance: T('骑枪', 'Lance'),
  claw: T('利爪', 'Claws'), fist: T('巨拳', 'Fists'), staff: T('法杖', 'Staff'), bow: T('弓弩', 'Bow'), keg: T('火药', 'Powder'), blade: T('长刃', 'Long blade'),
}
/** The other side's kinds that somebody's weapon beats, and those whose weapon beats his. */
export function matchups(kind: UnitKind, others: readonly UnitKind[]) {
  return { good: others.filter(o => versus(kind, o) > 0), bad: others.filter(o => versus(kind, o) < 0) }
}
