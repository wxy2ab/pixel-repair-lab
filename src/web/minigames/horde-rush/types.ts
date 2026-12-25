import type { Locale } from '../../../shared/types'

export type Text = Record<Locale, string>
/** 0 is the attacking horde, 1 the defenders. */
export type Side = 0 | 1

export type FoeKind = 'grunt' | 'runner' | 'pikeman' | 'bomber' | 'hurler' | 'berserker' | 'legion' | 'acolyte' | 'rider' | 'brute' | 'drummer' | 'necromancer' | 'skeleton' | 'ogre' | 'golem' | 'titan' | 'overlord' | 'ram' | 'wagon' | 'catapult'
  | 'bat' | 'gargoyle' | 'airship' | 'drake'
export type AllyKind = 'footman' | 'warrior' | 'knight' | 'mech' | 'spellblade' | 'arcknight' | 'balloon' | 'eagle' | 'griffin' | 'hero' | AceKind
/** The four specialists of the command tent. There is never more than one of each. */
export type AceKind = 'sapper' | 'tambour' | 'sergeant' | 'engineer'
export type UnitKind = FoeKind | AllyKind

export type DamageType = 'pierce' | 'fire' | 'magic' | 'blast' | 'holy' | 'charge'
/** What shelters a block of runners: a shield wall, a spell or the vehicle it pushes. Nothing inside is hurt before it breaks. */
export type CoverKind = 'shields' | 'ward' | 'vehicle'
export interface Cover { kind: CoverKind; hp: number; max: number; /** Seconds since it was last hit, for the flash. */ hit: number }

export interface UnitDef {
  kind: UnitKind
  side: Side
  name: Text
  about: Text
  air?: boolean
  /** Strength in the clash: two bodies trade blows until one is gone, so hp times atk is what a body is worth. */
  hp: number
  atk: number
  /** Metres per second at a run. */
  speed: number
  /** Body radius. */
  r: number
  /** How far a long body reaches ahead of its middle: with this it stops at a wall. A ram leaves room for the swing of its trunk. */
  nose?: number
  mass: number
  /** Damage per second to walls and buildings while it pushes against them. */
  siege: number
  /** Damage to the magic core when it arrives. */
  core: number
  bounty: number
  /** Heavy bodies: they survive many clashes, and shoulder their way to a wall that holds the horde up. */
  big?: boolean
  breaker?: boolean
  /** Does something on its own account besides running: see wrath.ts. */
  wild?: boolean
  /** Goes up in a blast of this size when it falls or runs into something. */
  powder?: { r: number; harm: number; smash: number }
  /** How many more it wounds with each blow. */
  cleave?: number
  /** Marches behind a hedge of points: from the front it is hard to hurt and strikes harder. From the side and from behind it is like anybody else. */
  pikes?: boolean
  /** Room between files and between ranks. */
  gapF: number
  gapR: number
  height: number
  /** Flying height. */
  y?: number
}
