import type { Locale } from '../../../shared/types'

export type Text = Record<Locale, string>
/** 0 is the attacking horde, 1 the defenders. */
export type Side = 0 | 1

export type FoeKind = 'grunt' | 'runner' | 'legion' | 'acolyte' | 'rider' | 'brute' | 'ogre' | 'golem' | 'titan' | 'ram' | 'wagon' | 'bat' | 'gargoyle' | 'drake'
export type AllyKind = 'footman' | 'warrior' | 'knight' | 'mech' | 'spellblade' | 'arcknight' | 'balloon' | 'eagle' | 'griffin' | 'hero'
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
  mass: number
  /** Damage per second to walls and buildings while it pushes against them. */
  siege: number
  /** Damage to the magic core when it arrives. */
  core: number
  bounty: number
  /** Heavy bodies: they survive many clashes, and shoulder their way to a wall that holds the horde up. */
  big?: boolean
  breaker?: boolean
  /** Room between files and between ranks. */
  gapF: number
  gapR: number
  height: number
  /** Flying height. */
  y?: number
}
