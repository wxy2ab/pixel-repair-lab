/** Blue storms the city, red holds it. */
export type Side = 0 | 1
export const BLUE = 0, RED = 1
export interface Text { zh: string; en: string }
export type Armor = 'light' | 'heavy' | 'air'

export interface UnitDef {
  id: string
  side: Side
  name: Text
  /** One line on what the unit is good at. */
  tip: Text
  hp: number
  /** Health drained per second from whatever it is fighting. */
  dps: number
  speed: number
  range: number
  /** Body radius in metres. */
  r: number
  armor: Armor
  /** Damage multipliers against armour classes and buildings. */
  vs?: Partial<Record<Armor | 'building', number>>
  /** Radius of area damage; the unit then strikes in half-second blows. */
  splash?: number
  /** Share of arrow and bolt damage that gets through shields or a fast gallop. */
  cover?: number
  /** Heals nearby allies this many points per second. */
  heal?: number
  /** Nearby allies drain this much faster. */
  aura?: number
  /** Blows itself up on contact. */
  suicide?: boolean
  /** Damage and radius of the blast it leaves when it dies. */
  blast?: [damage: number, radius: number]
  /** Heads for buildings before troops. */
  siege?: boolean
  bounty: number
}

export type BuildKind = 'camp' | 'battery' | 'support'
/** What an attack building shoots at. */
export type Prey = 'units' | 'camps' | 'batteries' | 'all'
export interface Weapon {
  prey: Prey
  damage: number
  /** Damage to buildings when it can hit them. */
  raze?: number
  radius: number
  cooldown: number
  range: number
  /** Seconds between launch and impact. */
  flight: number
  slow?: [factor: number, seconds: number]
  burn?: [dps: number, seconds: number]
  /** Halts the camp it hits for a while. */
  jam?: number
  /** Chance to hurt buildings next to the target too. */
  spread?: number
  look: 'wyvern' | 'frost' | 'black' | 'bolt' | 'loong' | 'drake' | 'flame' | 'bone' | 'meteor' | 'emperor'
}
export interface BuildDef {
  id: string
  side: Side
  kind: BuildKind
  name: Text
  tip: Text
  cost: number
  hp: number
  /** Core level that unlocks it. */
  core: number
  /** A building that must have been built once before. */
  after?: string
  /** Only this many at a time. */
  limit?: number
  unit?: string
  squad?: number
  period?: number
  weapon?: Weapon
  research?: string[]
}

export interface Mods {
  damage: number; hp: number; speed: number; siege: number; home: number; blast: number
  build: number; wear: number; produce: number; cooldown: number; battery: number; wall: number
  income: number; bounty: number; aid: number
}
export interface ResearchDef {
  id: string
  name: Text
  tip: Text
  cost: number
  seconds: number
  /** Another project that has to be finished first. */
  after?: string
  mods?: Partial<Mods>
  skill?: string
  points?: number
}
export interface SkillDef {
  id: string
  side: Side
  name: Text
  tip: Text
  cooldown: number
  seconds?: number
  /** Needs a spot on the battlefield. */
  area?: number
}
export type AidEffect = 'troops' | 'gold' | 'shield' | 'jam' | 'starve' | 'mend' | 'strike'
export interface AidDef {
  id: string
  side: Side
  name: Text
  tip: Text
  effect: AidEffect
  points: number
  cooldown: number
  seconds?: number
  unit?: string
  count?: number
  amount?: number
}

export type TwistId = 'gale' | 'frost' | 'harvest' | 'famine' | 'bloodmoon' | 'starfall' | 'breach'
export interface Prebuilt { build: string; level?: number; slot?: number }
export interface SideSetup {
  gold: number
  /** Multiplies core income and bounties. */
  eco: number
  points: number
  slots: number
  core?: number
  builds?: readonly string[]
  aids?: readonly string[]
  prebuilt?: readonly Prebuilt[]
}
export interface BattleConfig {
  map: string
  mirror?: boolean
  twist?: TwistId
  sides: readonly [SideSetup, SideSetup]
}
