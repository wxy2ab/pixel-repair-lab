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
  /** Body radius in cells. */
  r: number
  armor: Armor
  /** Ranged light troops can have a more specific multiplier than other light troops. */
  vs?: Partial<Record<Armor | 'building' | 'ranged', number>>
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
  /** Soldiers of camps at this level or higher throw a crowd back with their first blow. */
  charge?: { level: number; damage: number; radius: number; push: number }
  /** Heads for buildings before troops. */
  siege?: boolean
  bounty: number
}

export type BuildKind = 'camp' | 'battery' | 'support'
/** What an attack building shoots at. `field` is everything except the enemy core. */
export type Prey = 'units' | 'camps' | 'batteries' | 'all' | 'field'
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
  // ---- only from the directions of level 5, see paths.ts
  /** Extra shots at other targets, leaps of lightning after a hit, and cells the enemy is thrown back. */
  twin?: number; chain?: number; push?: number
  /** Extra damage enemies take after a hit, and extra damage to the core. */
  mark?: number; core?: number
  /** Chance to shoot down what is aimed nearby, health own troops regain at the impact, soldiers that rise there. */
  screen?: number; mend?: number; raise?: [unit: string, count: number]
  /** Made by a direction. With `hush` its jam also silences attack buildings and halls, not only camps. */
  forged?: boolean; hush?: boolean
  look: 'wyvern' | 'frost' | 'black' | 'bolt' | 'loong' | 'drake' | 'flame' | 'bone' | 'meteor' | 'emperor' | 'spark' | 'ember'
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

/** Effects of a direction and its skills. Zero changes nothing; ranks add up. Most are shares, the rest amounts or seconds. */
export interface Perk {
  // ---- troops of a camp
  hp: number; damage: number; speed: number; reach: number; squad: number; pace: number; siege: number; pierce: number; flak: number
  leech: number; guard: number; thorns: number; regen: number; rage: number; finish: number; slow: number; burn: number
  sweep: number; slam: number; again: number; area: number; blast: number; rise: number
  heal: number; aura: number; drive: number; shelter: number; snag: number; escort: number
  // ---- shots of an attack building, which also use damage, pace, reach, area, slow and burn
  raze: number; twin: number; chain: number; mark: number; push: number; jam: number; spread: number; core: number; raise: number; screen: number; mend: number
}
/** What a direction looks and feels like: its colour, its ornaments and its element. */
export type School = 'blood' | 'fury' | 'guard' | 'wind' | 'storm' | 'frost' | 'fire' | 'dark' | 'soul' | 'siege' | 'life'
export interface ArtDef { id: string; name: Text; perk: Partial<Perk>; ranks: number }
export interface PathDef {
  id: string; build: string; school: School; name: Text; tip: Text
  perk: Partial<Perk>
  arts: readonly ArtDef[]
  /** Unit that `escort` or `raise` brings along. */
  escort?: string
}

export interface Mods {
  damage: number; hp: number; speed: number; siege: number; home: number; blast: number
  build: number; wear: number; produce: number; cooldown: number; battery: number; wall: number
  income: number; bounty: number; aid: number
  /** Damage against heavy troops and fliers, reach of ranged troops. */
  pierce: number; flak: number; reach: number
  /** Share of dealt damage that heals the attacker, or strikes back at whoever hits in melee. */
  leech: number; thorns: number
  /** What gets through to troops and to buildings from attack buildings, skills and strikes. */
  ward: number; dome: number
  /** Squad size, may be a fraction: camps save up the rest for the next squad. */
  squad: number
  /** Damage of the towers beside buildings. */
  guard: number
  core: number; thrift: number; study: number; area: number
}
export interface ResearchDef {
  id: string
  name: Text
  tip: Text
  cost: number
  seconds: number
  /** Another project that has to be finished first. */
  after?: string
  /** Core level it needs. */
  core?: number
  /** Puts a tower beside every building. */
  tower?: boolean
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
/** Open only while the army is close to being wiped out. */
export interface ResortDef {
  id: string
  side: Side
  name: Text
  tip: Text
  effect: 'horde' | 'wrath' | 'soul'
  /** Price in crystals. */
  cost: number
  /** Seconds until it can be used again, 0 for once in a battle. */
  cooldown: number
  seconds?: number
  troops?: readonly (readonly [unit: string, count: number])[]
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
  legacyMarch?:boolean
  pursuit?:boolean
  pairedFronts?:boolean
  jointAdvance?:boolean
  rightOfWay?:boolean
  fieldReserves?:boolean
  /** Physical spacing of navigation cells. Travel, weapon and sight distances share this scale. */
  metresPerCell?: number
  map: string
  mirror?: boolean
  twist?: TwistId
  sides: readonly [SideSetup, SideSetup]
}
