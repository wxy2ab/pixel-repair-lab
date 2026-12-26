// The words both halves of the game share: the rules, which run without a screen, and the picture, which only looks on.
import type { Owner, Side, SiteDef, SiteKind, Text } from '../star-claw/types'

export { NEUTRAL } from '../star-claw/types'
export type { Owner, Side, SiteDef, SiteKind, Text }
/** A number stays on the same line as what it counts. */
export const glued = (text: string) => text.replace(/(\d) (?=[\u4e00-\u9fff])/g, '$1\u00a0').replace(/(\d) (?=(?:s|seconds?|strength|crystals|m)\b)/g, '$1\u00a0')
export const t = (zh: string, en: string): Text => ({ zh: glued(zh), en: glued(en) })

export type RaceId = 'human' | 'swarm' | 'meteor' | 'radiant' | 'dark'
export type Armor = 'light' | 'heavy' | 'air'
export type Prey = 'ground' | 'air' | 'both'
/** What somebody is on the field for. Who beats whom is written in `klass.ts`, and measured in `counters.ts`. */
export type Klass = 'shield' | 'shooter' | 'breaker' | 'diver' | 'burner' | 'bomber' | 'siege' | 'sniper' | 'hunter' | 'armour' | 'giant' | 'air' | 'control' | 'support' | 'summoner' | 'small'

/** What a shot is made of. The rules treat them alike; the picture and the sound do not. */
export type Look =
  | 'tracer' | 'shell' | 'missile' | 'grenade' | 'gatling' | 'steel' | 'laser'
  | 'spine' | 'acid' | 'claw' | 'horn' | 'sting' | 'jaw'
  | 'stone' | 'lava' | 'magma' | 'rock' | 'comet'
  | 'light' | 'blade' | 'wave' | 'prism' | 'dawn' | 'feather'
  | 'nail' | 'saw' | 'gravity' | 'spark' | 'dart'
  | 'relic' | 'rail' | 'crystal' | 'disc' | 'sun'

/** One thing somebody fights with. */
export interface Weapon {
  /** `bolt` flies straight, `lob` goes over heads, `beam` is there at once, `swing` sweeps whoever stands in reach, `cone` washes over them, `ray` comes down from above and ploughs along the ground. */
  kind: 'bolt' | 'lob' | 'beam' | 'swing' | 'cone' | 'ray'
  look: Look
  /** Metres from edge to edge. */
  range: number
  /** Cannot hit anybody closer than this. */
  near?: number
  /** Seconds between two attacks, and how long one takes to wind up. Whoever loses his footing meanwhile does not get to strike. */
  every: number
  wind?: number
  damage: number
  prey: Prey
  /** Shots of one attack, each with the full damage, and the seconds between them. */
  burst?: number
  gap?: number
  /** How far off the aim is, in radians. */
  spread?: number
  /** Metres a second. */
  speed?: number
  splash?: number
  /** How wide a swing or a cone is, in radians, and how many it hits at most. */
  arc?: number
  hits?: number
  /** How a swing is led. A `smash` comes down from above, a `shove` pushes straight ahead, a `scoop` tosses upwards. */
  way?: 'slash' | 'smash' | 'thrust' | 'shove' | 'scoop'
  /** Metres a second it gives to a body of mass 1, and the share of that which goes upwards. */
  push?: number
  lift?: number
  homing?: true
  /** Goes on through this many more bodies; jumps on from the ground this many times; leaps over to this many more. */
  pierce?: number
  bounce?: number
  chain?: number
  /** Damage a second and for how many seconds. */
  burn?: readonly [dps: number, seconds: number]
  slow?: readonly [share: number, seconds: number]
  /** Now and then it leaves somebody unable to move. */
  stun?: readonly [chance: number, seconds: number]
  /** Goes through shields in the hand; or this share of it gets around them. */
  breach?: true
  /** So thin and so fast that no dome of light stops it. */
  needle?: true
  /** How much harder than others it strikes domes. */
  crack?: number
  seep?: number
  /** Whoever is hit takes more harm from everybody for so many seconds. */
  mark?: number
  /** Leaves something harmful on the ground. */
  pool?: readonly [radius: number, seconds: number, dps: number]
  /** How much better or worse it does against armour, kinds of units and buildings. */
  vs?: Partial<Record<Armor | Klass | 'building', number>>
  /** The same by number of the unit, and how much its owner would like to meet each of them. Filled in by `content.ts`. */
  bite?: Float32Array
  like?: Float32Array
}

/** What every kind of unit does better the more often it is drilled. The rules of each live in `skills.ts`. */
export type SkillKind =
  | 'grenade' | 'bulwark' | 'slam' | 'salvo' | 'plough' | 'strafe' | 'venom' | 'ram' | 'leap' | 'burst' | 'toss'
  | 'ricochet' | 'scorch' | 'cluster' | 'trail' | 'pierce' | 'wave' | 'refract' | 'dome' | 'pin' | 'hook' | 'vortex'
  | 'siege' | 'snipe' | 'mend' | 'bomb' | 'burrow' | 'brood' | 'split' | 'raise' | 'thorns' | 'revive' | 'stasis' | 'sunray' | 'cloak' | 'hack' | 'none'
export type Ranks<T = number> = readonly [T, T, T, T]
export interface SkillDef {
  kind: SkillKind
  name: Text
  /** What the unit can do from the start, and what each of the three ranks adds. */
  gives: Ranks<Text>
  /** Seconds between two uses, 0 where there is nothing to wait for. Everything below reads the same way: from rank 0 to 3. */
  cool?: Ranks
  /** Whether it can do it at all at a rank. */
  from?: 0 | 1
  reach?: Ranks
  area?: Ranks
  push?: Ranks
  lift?: number
  damage?: Ranks
  count?: Ranks
  /** A share, or strength, or whatever the kind counts in. */
  amount?: Ranks
  seconds?: Ranks
  /** How often it works; for a shield, how often a shot flies back to where it came from. */
  chance?: Ranks
  /** The strongest body it works on, by its `power`. */
  limit?: Ranks
}

/** How somebody is built and moves; the picture has a skeleton for each. */
export type Frame = 'biped' | 'crawler' | 'roller' | 'tank' | 'walker' | 'flyer'
export interface UnitDef {
  id: string
  race: RaceId | 'neutral'
  klass: Klass
  name: Text
  tip: Text
  frame: Frame
  hp: number
  armor: Armor
  speed: number
  /** Radius and height of the body, in metres. */
  r: number
  h: number
  /** 1 is a soldier in armour. Decides who pushes whom. */
  mass: number
  /** Strength in the currency of the game. Prizes, garrisons and expeditions count in it. */
  power: number
  arms: readonly Weapon[]
  skill: SkillDef
  /** A shield in the hand or a shell in front: how much it takes before it gives way, and how wide it covers, in radians. */
  guard?: { points: number; arc: number }
  giant?: true
  /** Comes out of somebody else instead of a camp, and is not drilled. */
  minor?: true
  /** Part of the harm from behind a vehicle takes on top. */
  soft?: number
}

export type BuildKind = 'camp' | 'tower' | 'hall'
export type Aim = 'troops' | 'camps' | 'all'
export type Role = 'line' | 'assault' | 'vehicles' | 'giants' | 'wings' | 'rapid' | 'mortar' | 'beam' | 'flak' | 'dome' | 'doom' | 'arms' | 'armour' | 'supply' | 'radar'
export interface Squad { unit: string; count: number }
/** One of the squads a camp can be set to. Changing over takes a few seconds and costs nothing else. */
export interface Crew { id: string; name: Text; tip: Text; troops: readonly Squad[] }
export interface BuildDef {
  id: string
  race: RaceId
  kind: BuildKind
  /** Same place in the build menu for every race, so whoever knows one race knows them all. */
  role: Role
  /** The model it wears, by its name in the kit of its race. */
  look: string
  name: Text
  tip: Text
  cost: number
  hp: number
  /** Core level that unlocks it. */
  core: number
  r: number
  limit?: number
  /** What a camp can send. How often depends on how strong the squad is. */
  crews?: readonly Crew[]
  gun?: Weapon & { aim: Aim; raze?: number }
  research?: readonly string[]
}

export interface Mods {
  damage: number; hp: number; speed: number; reach: number; haste: number
  /** Every body gets a shield of energy worth this share of its health. */
  shield: number
  /** How hard blows throw others, and how firmly the own people stand. */
  force: number; footing: number
  /** Squad size, may be a fraction: camps save up the rest for the next squad. */
  muster: number
  income: number; bounty: number
  tower: number; build: number
  /** How hard the troops of a race hit buildings. */
  raze: number
  /** Turrets and garrisons of captured places. */
  sites: number
  /** How fast tactics charge. */
  tactic: number
}
export interface ResearchDef {
  id: string
  name: Text
  tip: Text
  cost: number
  seconds: number
  after?: string
  core?: number
  mods?: Partial<Mods>
  /** What the radar can do from now on. */
  radar?: 'forecast' | 'sweep' | 'mark'
  /** A drill for one kind of unit instead: which one, and the rank it reaches. */
  drill?: { unit: string; rank: 1 | 2 | 3 }
}
export type TacticEffect = 'strike' | 'drop' | 'bastion' | 'vortex' | 'frenzy' | 'mend'
export interface TacticDef {
  id: string
  name: Text
  tip: Text
  effect: TacticEffect
  /** Seconds until it is charged again. */
  charge: number
  seconds?: number
  area?: number
  amount?: number
  push?: number
  troops?: readonly Squad[]
}
/** What a race does all by itself, without a button. */
export type Gift = { name: Text; tip: Text } & (
  /** Every so many seconds the whole front fires once more. */
  | { kind: 'volley'; every: number }
  /** A share of every fallen soldier's strength is saved; once it is `full` a wave comes out of the core. */
  | { kind: 'clutch'; full: number; share: number; troops: readonly Squad[] }
  /** Whoever falls bursts: a blow around him, stronger for bigger ones. */
  | { kind: 'fall'; damage: number; push: number }
  /** Everybody has a shield of light from the start. */
  | { kind: 'halo'; share: number }
  /** Beaten enemies are melted down: their killer's side mends itself. */
  | { kind: 'reap'; share: number; reach: number })

export interface RaceDef {
  id: RaceId
  name: Text
  tip: Text
  gift: Gift
  /** Light of its lamps and shields. */
  tone: number
  units: readonly UnitDef[]
  builds: readonly BuildDef[]
  research: readonly ResearchDef[]
  tactics: readonly TacticDef[]
  core: { name: Text; look: string; gun: Weapon }
}

/** What happens in the sky over a battle, see `sky.ts`. */
export type SkyId = 'belt' | 'flare' | 'dust' | 'ion' | 'cargo' | 'rich' | 'lean' | 'nova' | 'relics'
/** Whatever a battle may do without. */
export type Feature = Role | TacticEffect | 'drill' | 'crews'
export interface SideSetup {
  race: RaceId
  gold: number
  /** Multiplies every income. */
  eco: number
  core?: number
  /** Buildings that stand before the first second. */
  ready?: readonly { role: Role; level?: number; special?: true; /** Which of its squads a camp is set to. */ crew?: string }[]
  /** Places it holds from the start; of several of a kind it is the one closest to its base. */
  holds?: readonly { kind: SiteKind; level?: number }[]
  /** Drills its troops have had already, by role of the unit: `aegis 2`. */
  drills?: readonly { unit: string; rank: number }[]
  /** A small post: the share of the usual speed at which its camps work, how much strength it can feed with a core of level 1 to 6 (camps and places
   * wait when there is more on the field), and how many heads there may be at all, whoever brings them. */
  pace?: number; rations?: readonly number[]; most?: number
}
export interface BattleConfig {
  map: string
  /** One of the ways a map can turn out. */
  layout?: number
  sides: readonly [SideSetup, SideSetup]
  sky?: SkyId
  closed?: readonly Feature[]
  /** The word before the battle has told the first side what the other one opens with. */
  briefed?: true
  /** No star storm and no burning cores, however long it takes. For lessons. */
  calm?: true
  /** The first side wins as soon as it has held out for so many seconds: until then its star gate is charging. */
  hold?: number
  /** For the tasks beyond the original levels: where the other core would be there is a gate that nothing can harm, and whoever comes, comes through it. */
  rift?: true
  /** How far the own main army goes on its own, as a share of the way: it stays with whatever it has to protect. */
  line?: number
  /** A watch without an end: nobody plans for a last minute, and troops of all these races may come through the rift. */
  endless?: readonly RaceId[]
  /** Where the emergency dome of the first side goes up, as a share of the way: over what a task has to protect, instead of right behind the front. */
  dome?: number
}
