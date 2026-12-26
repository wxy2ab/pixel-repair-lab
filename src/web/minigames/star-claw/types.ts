/** 0 stands on the left, 1 on the right. Nobody's troops and places carry `NEUTRAL`. */
export type Side = 0 | 1
export const NEUTRAL = 2
export type Owner = Side | typeof NEUTRAL
export interface Text { zh: string; en: string }
export const t = (zh: string, en: string): Text => ({ zh, en })

export type RaceId = 'human' | 'swarm' | 'radiant' | 'dark' | 'meteor'
export type Armor = 'light' | 'heavy' | 'air'
export type Prey = 'ground' | 'air' | 'both'

/** How a shot looks on its way and where it lands. The picture knows what each of them means, see `shots.ts`. */
export type ShotLook =
  // the humans: tracers, rockets, lasers
  | 'tracer' | 'snipe' | 'rocket' | 'flame' | 'twin' | 'shell' | 'hive' | 'laser' | 'autogun' | 'bomb' | 'broadside' | 'gauss' | 'lance' | 'barrage' | 'nova'
  // the swarm: acid, bone, plasma, spores
  | 'claw' | 'acid' | 'spine' | 'plasma' | 'glow' | 'spore' | 'segment' | 'stomp' | 'blade' | 'barb' | 'arc' | 'larva' | 'spit' | 'lash' | 'boil' | 'gland' | 'plague'
  // the radiant: golden beams, discs of light, pillars of sunlight
  | 'gleam' | 'refract' | 'disc' | 'flare' | 'twinray' | 'sunfall' | 'spectrum' | 'corona' | 'feather' | 'glimmer' | 'sunbomb' | 'dawn' | 'daybreak' | 'pinray' | 'petal' | 'sunlance' | 'solar' | 'newsun' | 'zenithray'
  // the dark machines: dark red bolts, rails, flocks of missiles
  | 'redbolt' | 'rail' | 'dartlet' | 'saw' | 'twinred' | 'slug' | 'swarmlet' | 'annihilate' | 'shadow' | 'burner' | 'mine' | 'railbroad' | 'flock' | 'redhail' | 'quiver' | 'voidbeam' | 'longrail' | 'singularity' | 'blackray'
  // the meteor folk: comets with long tails, crystals, stones out of the sky
  | 'comet' | 'arrow' | 'crystal' | 'ram' | 'twincomet' | 'meteor' | 'antler' | 'quake' | 'hurl' | 'dartlight' | 'glitter' | 'skyfall' | 'songwave' | 'supernova' | 'starhail' | 'cometflock' | 'aurora' | 'gravity' | 'starfall' | 'starray' | 'fallen'
  // whoever was here before them, and what falls out of the sky by itself
  | 'relic' | 'merc' | 'ancient' | 'colossus' | 'rock'

/** One thing a soldier or a tower shoots with. */
export interface Gun {
  look: ShotLook
  /** Metres from edge to edge. */
  range: number
  /** Seconds between two shots. */
  every: number
  damage: number
  prey: Prey
  /** Shots fired at once, each with the full damage, spread over what stands around the target. */
  volley?: number
  /** Radius of the burst. */
  splash?: number
  /** Metres per second; a beam that lands at once when left out. */
  speed?: number
  /** Lands where the target stood instead of following it. */
  blind?: boolean
  /** Damage multipliers against kinds of armour and buildings. */
  vs?: Partial<Record<Armor | 'building', number>>
  slow?: readonly [share: number, seconds: number]
  /** Leaves something harmful on the ground. */
  pool?: readonly [radius: number, seconds: number, dps: number]
  /** Jumps on to this many more targets, each time weaker. */
  chain?: number
  /** Goes on for this many metres through everybody who stands behind the target. */
  pierce?: number
}
export interface UnitDef {
  id: string
  race: RaceId | 'neutral'
  name: Text
  /** One line on what the unit is good at. */
  tip: Text
  hp: number
  armor: Armor
  speed: number
  /** Body radius in metres. */
  r: number
  /** Strength in riflemen. Used for sending troops, guards, prizes and balance alike. */
  power: number
  guns: readonly Gun[]
  /** Dies with its first blow. */
  bursts?: boolean
  /** Drawn as a real model of its own instead of a photograph. */
  giant?: boolean
}

export type BuildKind = 'camp' | 'tower' | 'hall'
/** What a tower shoots at. */
export type Aim = 'troops' | 'camps' | 'towers' | 'all'
export interface BuildDef {
  id: string
  race: RaceId
  kind: BuildKind
  /** Same place in the build menu for every race, so whoever knows one race knows them all. */
  role: 'infantry' | 'veterans' | 'vehicles' | 'giants' | 'wings' | 'fleet' | 'rapid' | 'missile' | 'beam' | 'siege' | 'doom' | 'arms' | 'armour' | 'supply'
  name: Text
  tip: Text
  cost: number
  hp: number
  /** Core level that unlocks it. */
  core: number
  r: number
  /** Only this many at a time. */
  limit?: number
  /** What a camp sends: the first kind from the start, the second one from level 3 on. */
  troops?: readonly [first: Squad, second: Squad]
  /** Seconds between two squads. */
  period?: number
  gun?: Gun & { aim: Aim; raze?: number }
  research?: readonly string[]
}
export interface Squad { unit: string; count: number }

export interface Mods {
  damage: number; hp: number; speed: number; reach: number; haste: number
  /** Squad size, may be a fraction: camps save up the rest for the next squad. */
  muster: number
  income: number; bounty: number
  /** Damage of towers, durability of buildings, damage against buildings. */
  tower: number; build: number; siege: number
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
  mods: Partial<Mods>
}
export type TacticEffect = 'strike' | 'drop' | 'frenzy' | 'mend'
export interface TacticDef {
  id: string
  name: Text
  tip: Text
  effect: TacticEffect
  /** Seconds until it is charged again. */
  charge: number
  seconds?: number
  /** Radius when it is aimed at a spot. */
  area?: number
  amount?: number
  troops?: readonly Squad[]
}
export interface ResortDef { id: string; name: Text; tip: Text; troops: readonly Squad[]; damage: number }

/** What a race does all by itself, without a button. */
export type Gift = { name: Text; tip: Text } & (
  /** Every so many seconds the whole front fires one more round at double damage. */
  | { kind: 'volley'; every: number }
  /** A share of every fallen soldier's strength is saved; once it is `full` a wave comes out of the core. */
  | { kind: 'clutch'; full: number; share: number; troops: readonly Squad[] }
  /** Every further hit on the same target within a moment cuts this much deeper, up to `top` hits. */
  | { kind: 'focus'; step: number; top: number }
  /** New troops stay unseen until they shoot, are hit or stand `spot` metres from an enemy. Their first shot does `first` times the damage. */
  | { kind: 'veil'; first: number; spot: number }
  /** The fallen crash into the nearest enemy; the damage is that of a rifleman, stronger ones do more. */
  | { kind: 'fall'; gun: Gun })

export interface RaceDef {
  id: RaceId
  name: Text
  tip: Text
  gift: Gift
  /** Light of its shots and lamps. */
  tone: number
  units: readonly UnitDef[]
  builds: readonly BuildDef[]
  research: readonly ResearchDef[]
  tactics: readonly TacticDef[]
  resort: ResortDef
  core: { name: Text; gun: Gun }
}

export type SiteKind = 'ore' | 'well' | 'salvage' | 'arsenal' | 'gate' | 'aegis' | 'pulsar' | 'nano' | 'skygun' | 'mercs' | 'wrecks' | 'drones'
export interface SiteDef {
  id: SiteKind
  /** One of the four families: what it gives. */
  family: 'resource' | 'trait' | 'buff' | 'troops'
  name: Text
  tip: Text
  /** What each level gives, in words. */
  gives: readonly [Text, Text, Text, Text]
  /** Seconds between two gifts at levels 1 to 4, for places that charge up. */
  every?: readonly [number, number, number, number]
}

/** What happens in the sky over a battle, see `sky.ts`. */
export type SkyId = 'belt' | 'flare' | 'dust' | 'ion' | 'cargo' | 'rich' | 'lean' | 'nova' | 'relics'
/** Whatever a battle may do without: kinds of buildings, kinds of tactics, the last resort. */
export type Feature = BuildDef['role'] | TacticEffect | 'resort'
export interface SideSetup {
  race: RaceId
  gold: number
  /** Multiplies every income. */
  eco: number
  core?: number
  /** Buildings that stand before the first second. */
  ready?: readonly { role: BuildDef['role']; level?: number; special?: true }[]
  /** Places it holds from the start; of several of a kind it is the one closest to its base. */
  holds?: readonly { kind: SiteKind; level?: number }[]
  // ---- what a side brings along from outside the battle; nothing of it in the campaign or in a plain free battle
  /** Added to its modifiers, the way research does. */
  mods?: Partial<Mods>
  /** Multiplies strength and toughness of its light, heavy and flying troops. */
  arms?: readonly [light: number, heavy: number, air: number]
  /** How much stronger the gift of its race works, 1 when left out. */
  zeal?: number
  /** Multiplies what its core can take, and how much of that is left at the start. */
  hull?: number; wear?: number
  /** Share of all harm its troops shrug off. */
  ward?: number
  /** How far its tactics are charged at the start, .35 when left out. */
  charge?: number
}
/** A great machine at the core of one side that fires at the thickest crowd of the other, on the beat. Every place the other
 * side holds draws power from it. */
export interface Colossus { side: Side; first: number; every: number; area: number; damage: number; jam: number }
/** Another way for the first side to win: to last that long, or to hold so many places for a while. */
export type Mission = { kind: 'last'; seconds: number } | { kind: 'places'; count: number; seconds: number }
export interface BattleConfig {
  map: string
  /** One of the ways a map can turn out, see `LAYOUTS`. */
  layout?: number
  sides: readonly [SideSetup, SideSetup]
  sky?: SkyId
  /** What nobody has in this battle. */
  closed?: readonly Feature[]
  /** No star storm and no burning cores, however long it takes. For lessons. */
  calm?: true
  /** No places around the battlefield. */
  barren?: true
  colossus?: Colossus
  mission?: Mission
}
