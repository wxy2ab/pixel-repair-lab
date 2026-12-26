// Shared shapes for the Hero Towers simulation, data tables and renderer.
// World units are metres on the XZ ground plane (three.js Y is up).

export type Text = { zh: string; en: string }
export const tx = (zh: string, en: string): Text => ({ zh, en })

export type DamageType = 'physical' | 'magic' | 'true'
export type TargetClass = 'ground' | 'air' | 'both'
export type Point = { x: number; z: number }

/** Towers the player builds, plus the two neutral towers that some maps place in advance. */
export type TowerKind = 'archer' | 'barracks' | 'mage' | 'cannon' | 'binding' | 'bomb' | 'quake' | 'fire'
  | 'lightning' | 'necro' | 'cavalry' | 'ballista' | 'elves' | 'elemental' | 'rocket' | 'balloon' | 'ratnest' | 'outriders'
  | 'sentinel' | 'watchtower'
export type AttackStyle = 'arrow' | 'magic' | 'cannon' | 'bomb' | 'chain' | 'pulse' | 'flame' | 'bind' | 'bolt' | 'element' | 'barracks'
  | 'rocket' | 'balloon' | 'rat' | 'rider'
export type SoldierModel = 'footman' | 'skeleton' | 'cavalry' | 'elf' | 'treant' | 'wolf' | 'bear' | 'angel' | 'golem' | 'hydra' | 'whitetiger'
export type EnemyModel = 'grunt' | 'wolf' | 'orc' | 'knight' | 'shaman' | 'golem' | 'wraith' | 'warlock' | 'troll'
  | 'spider' | 'skeleton' | 'bat' | 'gargoyle' | 'wyvern' | 'ogre' | 'lich' | 'hydra' | 'demon' | 'dragon'
  | 'medic' | 'summoner' | 'aegis' | 'crossbow' | 'imp' | 'raider' | 'boarrider' | 'boar' | 'mudling' | 'emberling' | 'magmabrute' | 'hurler'
  | 'rat' | 'scarab' | 'gremlin' | 'crow' | 'slime' | 'drummer'
  | 'ratking' | 'warlord' | 'treantking' | 'yeti' | 'minotaur' | 'scorpion' | 'crab'
  | 'piratecaptain' | 'tortoise' | 'phoenix' | 'foxspirit' | 'krakenspawn' | 'demonking' | 'slimeking'
  | 'legionary' | 'pikeling' | 'terracotta' | 'mosshulk' | 'bloodlord' | 'absorbguard' | 'wardweaver'
  | 'windbanner' | 'tidepriest' | 'stormchief'
  | 'ironvanguard' | 'hexhunter' | 'cloudlancer' | 'siegecaller' | 'duskmarshal'
  | import('./rivals').RivalKind | import('./tricks').TrickKind | 'grublet' | 'bee' | 'silkmoth'
/** Easy, normal, hard and expert: enemy strength and numbers, starting gold, lives and elite waves. */
export type Difficulty = 'easy' | 'normal' | 'hard' | 'expert'

/** Periodic tower or boss abilities. Parameters are already resolved for a skill rank. */
export type Active =
  | { kind: 'rain'; limit?: number; cd: number; dmg: number; type: DamageType; r: number; stun?: number; burn?: number; air?: boolean; fx: string }
  | { kind: 'strike'; cd: number; dmg: number; type: DamageType; execute?: boolean; fx: string }
  | { kind: 'multiStrike'; cd: number; count: number; dmg: number; type: DamageType; fx: string }
  | { kind: 'zone'; limit?: number; cd: number; r: number; dur: number; dps: number; type: DamageType; slow?: number; pull?: number; fx: string }
  | { kind: 'line'; cd: number; len: number; dmg: number; type: DamageType; stun?: number; burn?: number; air?: boolean; fx: string }
  | { kind: 'nova'; cd: number; r: number; dmg: number; type: DamageType; root?: number; stun?: number; fx: string }
  | { kind: 'teleport'; cd: number; count: number; dist: number; fx: string }
  | { kind: 'mines'; cd: number; dmg: number; r: number; stun?: number; max: number }
  | { kind: 'buff'; cd: number; dur: number; speed: number }
  | { kind: 'chainOrb'; falloff?: number; cd: number; chains: number; dmg: number; type: DamageType }
  | { kind: 'stomp'; cd: number; r: number; dmg: number; stun: number }
  /** A long-range salvo with a fixed number of locks. */
  | { kind: 'barrage'; cd: number; dmg: number; type: DamageType; stun?: number; burn?: number }

export interface Status { chance?: number; t: number }
/** Fully resolved combat stats of a tower at its level, specialization and skill ranks. */
export interface TowerStats {
  style: AttackStyle
  type: DamageType
  targets: TargetClass
  dmg: [number, number]
  interval: number
  range: number
  splash: number
  chains: number
  chainFalloff: number
  targetsCount: number
  secondaryMul?: number
  pierce: number
  armorPen: number
  airMul: number
  bossMul: number
  crit?: { chance: number; mult: number }
  execute?: { chance: number; mult: number }
  slow?: { f: number; t: number }
  stun?: Status
  root?: Status
  burn?: { dps: number; t: number }
  poison?: { dps: number; t: number }
  shred?: { armor: number; t: number }
  mrShred?: { mr: number; t: number }
  mark?: { amp: number; t: number }
  knock?: { chance: number; dist: number }
  zoneOnHit?: { r: number; dur: number; dps: number; type: DamageType; slow?: number; cd: number }
  explodeOnKill?: { dmg: number; r: number }
  echo?: number
  bomblets?: { count: number; frac: number; r: number }
  auraSlow?: number
  auraDps?: { dps: number; type: DamageType; r: number }
  auraHeal?: { hps: number; r: number }
  actives: Active[]
  soldiers?: SoldierStats
  balloons?: BalloonStats
  runners?: RunnerStats
}

/** Units a tower keeps sending out along the roads by themselves: bomb rats that run into the enemy and blow up, and horse
 * archers that ride towards the enemy's gate, shooting, and leave the map where the road begins. */
export interface RunnerStats {
  model: 'bombrat' | 'horsearcher'
  /** Most of them out at once; the tower sends a new one every interval while there is room. */
  count: number
  speed: number
  /** Riders only: health, seconds between shots and reach. */
  hp?: number
  reload?: number
  reach?: number
  /** Arrows a rider looses at once, each at another foe. */
  volley?: number
  tint?: string
}

/** Bomber balloons drift slowly anywhere on the map and drop bombs on what passes below. */
export interface BalloonStats {
  count: number
  speed: number
  carpet?: { cd: number; count: number }
}

export interface SoldierStats {
  model: SoldierModel
  count: number
  hp: number
  dmg: [number, number]
  armor: number
  mr: number
  interval: number
  respawn: number
  ranged?: { range: number; air: boolean; type: DamageType; dmgMul: number }
  lifesteal?: number
  dodge?: number
  thorns?: number
  multiBlock?: number
  cleave?: { r: number; frac: number }
  regen?: number
  magicAdd?: number
  heal?: { amount: number; cd: number }
  deathNova?: { dmg: number; r: number }
  charge?: { mult: number; cd: number; line?: number }
  root?: Status
  crit?: { chance: number; mult: number }
  special?: { model: SoldierModel; hp: number; dmg: [number, number]; armor: number; stomp?: { cd: number; r: number; stun: number } }
  raise?: number
  scale?: number
  tint?: string
}

export interface SkillDef {
  id: string
  name: Text
  /** Short description of the effect at a 1-based rank. */
  desc: (rank: number) => Text
  cost: [number, number, number]
  apply: (s: TowerStats, rank: number) => void
}
export interface SpecDef {
  id: string
  name: Text
  desc: Text
  color: string
  cost: number
  apply: (s: TowerStats) => void
  /** Three to five skills, each trained up to rank 3 once the specialization is chosen. */
  skills: SkillDef[]
}
export interface TowerLevel {
  cost: number
  dmg: [number, number]
  interval: number
  range: number
  splash?: number
  chains?: number
  targets?: number
  pierce?: number
  soldiers?: Partial<SoldierStats>
  extra?: (s: TowerStats) => void
}
export interface TowerDef {
  kind: TowerKind
  name: Text
  role: Text
  style: AttackStyle
  type: DamageType
  targets: TargetClass
  speed: 'fast' | 'medium' | 'slow'
  area: 'single' | 'splash' | 'chain' | 'line' | 'pulse' | 'soldiers'
  color: string
  headHeight: number
  levels: [TowerLevel, TowerLevel, TowerLevel, TowerLevel]
  specs: SpecDef[]
  /** Neutral towers stand on some maps from the start: they can be upgraded but never sold or specialised. */
  neutral?: boolean
}

export type EnemyTrait = 'air' | 'armored' | 'magicResist' | 'fast' | 'tank' | 'regen' | 'ethereal' | 'healer' | 'summoner'
  | 'disabler' | 'swarm' | 'boss' | 'shield' | 'haste' | 'splitter' | 'rubble' | 'seal' | 'freeze'
  | 'mounted' | 'fusion' | 'thrower' | 'guardian' | 'ranged' | 'charge' | 'rage' | 'revive' | 'burrow' | 'blink' | 'stomp'
  | 'formation' | 'mending' | 'fortify' | 'paratroops' | 'absorb' | 'ward' | 'rival'
/** How a boss jams the defence: rubble and ice need taps, a seal costs gold. */
export type JamMode = 'rubble' | 'seal' | 'ice'
export interface EnemyDef {
  id: string
  name: Text
  model: EnemyModel
  /** Visual rig pair, separate from the enemy's movement and combat archetype. */
  chapterModels?: readonly [string, string]
  scale: number
  tint?: string
  hp: number
  speed: number
  armor: number
  mr: number
  bounty: number
  lives: number
  dmg: [number, number]
  interval: number
  flying?: boolean
  ethereal?: boolean
  /** Health a second it grows back by itself; burning or poison stops it. */
  regen?: number
  slowResist?: number
  /** Heals allies in range; with beam it pours the whole amount into the most wounded one. */
  heal?: { amount: number; r: number; cd: number; beam?: boolean }
  spawnOnDeath?: { kind: string; count: number }
  /** A mount: when it falls, its rider carries on from the same spot. */
  dismount?: { kind: string }
  /** Two kinds that merge into a stronger one when they meet on the road. */
  fuse?: { with: string; into: string; r: number }
  /** A big unit that throws smaller, faster ones ahead along its road. */
  hurl?: { kind: string; count: number; cd: number; ahead: number }
  /** Allies within r take this much less damage (the strongest guard counts, guards do not stack). */
  guard?: { r: number; reduce: number }
  /** Intercepts a share of nearby allies' splash damage. Capacity is a fraction of the guard's maximum HP. */
  absorb?: { r: number; share: number; capacity: number }
  /** Fraction removed from the radius of explosions centred within r. */
  ward?: { r: number; reduce: number }
  /** Stops to shoot soldiers, the hero and barricades within range. */
  /** `roll` for one that shoots without stopping for it. */
  ranged?: { range: number; dmg: [number, number]; cd: number; roll?: true }
  /** Walks behind the toughest ally near it on its road instead of running ahead: healers, drummers, marksmen and summoners. */
  escort?: boolean
  /** One line for the start card when the enemy first appears. */
  blurb?: Text
  summon?: { kind: string; count: number; cd: number }
  disable?: { r: number; dur: number; cd: number }
  stomp?: { r: number; stun: number; dmg: number; cd: number }
  haste?: { r: number; mul: number; dur: number; cd: number }
  shield?: { type: DamageType | 'all'; dur: number; cd: number }
  /** Stops to knit its own wounds: this share of its full health over dur seconds, once it is hurt enough. */
  selfHeal?: { pct: number; dur: number; cd: number }
  /** Hardens every ally in reach: they take this much less damage for a while. */
  fortify?: { r: number; reduce: number; dur: number; cd: number }
  /** Calls minions down by parachute at random spots along its road, up to spread metres ahead. */
  drop?: { kind: string; count: number; cd: number; spread: number }
  jam?: { mode: JamMode; cd: number; count: number }
  /** Bursts forward through soldiers now and then. */
  charge?: { cd: number; dur: number; mul: number }
  /** Below this share of health it flies into a rage once: faster, harder hitting. */
  rage?: { at: number; mul: number }
  /** Gets up once more with this share of its health after its first fall. */
  revive?: { hp: number }
  /** Burrows under or blinks ahead along its road. */
  dash?: { cd: number; dist: number; style: 'burrow' | 'blink' }
  /** Trained against one way of defending; see rivals.ts. */
  art?: import('./rivals').RivalArt
  /** What a newcomer from level 24 on can do; see tricks.ts. */
  trick?: import('./tricks').Trick
  /** It only stands in for somebody: no reward for it, and no life lost. */
  sham?: true
  /** Its own battle cries, shouted before the stock taunts. */
  taunts?: Text[]
  boss?: 1 | 2 | 3
  traits: EnemyTrait[]
  height: number
}

export type Biome = 'meadow' | 'desert' | 'snow' | 'swamp' | 'volcano' | 'shadow' | 'crystal' | 'storm'
export type Tint = [number, number, number]
export interface Decor {
  model: string; x: number; z: number; rot: number; scale: number
  /** Multiplies the model's colours; [1, 1, 1] keeps them. */
  tint?: Tint
  /** Static joints drawn with the root, such as a crag's snow cap. */
  joints?: string[]
  /** Base height: terrain outside the battlefield, or below zero for something half sunk. */
  y?: number
  /** Lean in radians about the model's own X axis. */
  tilt?: number
}
export type Mood = 'morning' | 'day' | 'golden' | 'dusk' | 'night'
export type Weather = 'pollen' | 'leaves' | 'sand' | 'snow' | 'fireflies' | 'embers' | 'ash' | 'wisps' | 'sparkles' | 'rain' | 'mist' | 'aurora' | 'steam' | 'birds'
export type Fluid = 'water' | 'ice' | 'swamp' | 'lava' | 'gold' | 'toxic' | 'sulfur' | 'quicksand' | 'void' | 'mirror'
export type PatchKind = 'dirt' | 'paving' | 'wheat' | 'tilled' | 'pasture' | 'sand' | 'moss' | 'ash' | 'scorch' | 'snow' | 'glow' | 'bloom'
/** Painted ground: an ellipse, or a rectangle when box is set, turned by rot about its centre. */
export interface Patch { kind: PatchKind; x: number; z: number; rx: number; rz: number; rot: number; box?: boolean }
/** A lake or pool: its outline is star-shaped around x, z. */
export interface Pool { fluid: Fluid; x: number; z: number; points: Point[] }
/** A river, lava flow or chasm along a centre line. */
export interface River { fluid: Fluid; points: Point[]; half: number }
/** Bridge sides where a river passes under a road; rot turns the bridge along the road, length runs along it. */
export interface Bridge { x: number; z: number; rot: number; length: number; river: number }
export type CastleStyle = 'keep' | 'citadel' | 'palace' | 'greatgate'
/** The defenders' castle: its main building and, for a great gate, the wall sections and towers either side. */
export interface CastleLayout { style: CastleStyle; x: number; z: number; rot: number; walls: (Point & { rot: number })[]; towers: Point[] }
/** Terrain a chapter adds to a level: a mountainside reaching into the far edge, a river beside the roads,
 * a town wall around the castle's outer town, city streets behind the castle, or the sea along the far edge. */
export type Feature = 'massif' | 'river' | 'wall' | 'skyline' | 'coast'
/** The town wall: a ring round the castle, crossed by roads at gates (breaches on routes that open later). */
/** A gate in the town wall: a gatehouse, a breach for a route that opens later, or, where roads meet the wall side by side,
 * an open gateway `span` wide either side of its middle with a tower at each end. */
export interface WallGate extends Point { rot: number; breach?: boolean; span?: number }
export interface TownWall { x: number; z: number; r: number; gates: WallGate[] }
/** A line sampled every step along x: the foot of the mountainside or the shore of the sea, in z. */
export interface EdgeLine { x0: number; step: number; z: number[] }
/** The composed picture of one level: purely for show, the engine never reads it. */
export interface SceneDef {
  site: string
  mood: Mood
  weather: Weather[]
  /** The landmark that anchors the picture. */
  focus: Point & { r: number }
  pools: Pool[]
  rivers: River[]
  bridges: Bridge[]
  patches: Patch[]
  /** What the roads are made of across open country, and what the town's streets and the castle's forecourt are paved with. */
  road: RoadKind
  street: RoadKind
  /** Height of the hills that ring the battlefield, the noise seed, and circles kept flat for water. */
  relief: number
  seed: number
  flats: [number, number, number][]
  castle: CastleLayout
  /** The far edge rises into a mountainside from this foot line, by this much. */
  massif?: EdgeLine & { rise: number }
  /** The far edge is open sea up to this shore line. */
  sea?: EdgeLine & { fluid: Fluid }
  wall?: TownWall
}
export type ResourceKind = 'wood' | 'stone' | 'crystal'
/** Road surfaces. Planks are bridge decks and boardwalks. */
export type RoadKind = 'dirt' | 'gravel' | 'flagstone' | 'cobble' | 'mud' | 'rock' | 'planks' | 'sand' | 'snow'
  | 'basalt' | 'crystal' | 'slate'
/** A tree, rock or crystal inside the map that the hero can harvest for gold. */
export interface ResourceNode { decor: number; kind: ResourceKind; x: number; z: number; r: number; h: number; hits: number; gold: number }
export type VignetteKind = 'woodcutter' | 'hunter' | 'penguins' | 'goblins' | 'frogs' | 'goats' | 'monkeys' | 'rockspirits' | 'prospector' | 'herbalist'
/** A small looping scene of villagers or animals beside the road; size is how much larger than its own metres there is room to draw it. */
export interface Vignette { kind: VignetteKind; x: number; z: number; rot: number; size: number }
/** A sealed cave whose route (paths[path]) opens during the level. The route joins a road at index join. */
export interface Cave { x: number; z: number; rot: number; path: number; join: number }
/** Where an army comes from at the start of a road: through a portal, out of a cave, a burrow, a hollow tree or a crypt, up from a
 * lake or the sea, down the ramp of a landing ship, or down ropes from an airship. */
export type EntranceKind = 'portal' | 'cave' | 'burrow' | 'tree' | 'crypt' | 'lake' | 'ship' | 'sky'
/** The way in at the start of one or more roads. rot faces along the road. */
export interface Entrance extends Point { rot: number; kind: EntranceKind; fluid?: Fluid; paths: number[] }
/** An earthquake closes paths[base] between indices from and to; paths[alt] takes over (its new stretch ends at altTo). */
export interface Detour { base: number; alt: number; from: number; to: number; altTo: number
  /** Pads that rise beside the new stretch, and pads along the old stretch that break, when the quake strikes. */
  rise: number[]; collapse: number[] }
export interface MapDef {
  width: number
  height: number
  /** Every route: the template roads first (lanes of them), then detours and cave routes. */
  paths: Point[][]
  lanes: number
  /** Routes that stay closed until a map event opens them. */
  hidden: number[]
  castle: Point & { rot: number }
  pads: Point[]
  decor: Decor[]
  biome: Biome
  nodes: ResourceNode[]
  vignettes: Vignette[]
  /** The way in of every road that is open from the start. */
  entrances: Entrance[]
  caves: Cave[]
  detours: Detour[]
  neutral: { pad: number; kind: TowerKind }[]
  /** Pads that start in ruins and must be repaired with gold before a tower can stand on them. */
  ruined: number[]
  /** Pads that stay underground until a map event raises them (detour pads and engineers' pads). */
  late: number[]
  /** Nobody walks further towards the far edge than this line: the foot of a mountainside or the shore of the sea. */
  reach?: EdgeLine
  /** Pads engineers raise mid-level, and pads a sinkhole swallows mid-level (apart from earthquake detours). */
  raise: number[]
  sink: number[]
  scene: SceneDef
  /** What this map alone has, see wonders.ts, and where each part of it stands. */
  wonder?: WonderSite
}
export interface WonderSite { of: number; spots: WonderPlace[] }
/** A spot beside road `path`, `along` metres from its start: how much room it has, where the hero stands to work on it, and the pad kept for an ally (-1 none). */
export interface WonderPlace { x: number; z: number; rot: number; r: number; path: number; along: number; stand: Point; pad: number }
/** Map changes that fire when a wave starts. */
export type MapEvent =
  | { kind: 'cave'; wave: number; cave: number }
  /** An earthquake; with a detour it moves a road, raising new pads beside it and breaking pads along the old stretch. */
  | { kind: 'quake'; wave: number; detour?: number; rise?: number[]; collapse?: number[] }
  /** Engineers raise new pads. */
  | { kind: 'rise'; wave: number; pads: number[] }
  /** The ground gives way under some pads; towers on them are refunded in full. */
  | { kind: 'collapse'; wave: number; pads: number[] }
export interface SpawnGroup { kind: string; count: number; gap: number; delay: number; path: number
  /** Extra ranks of light infantry, with a fraction of regular HP and rewards. */
  horde?: boolean
  /** Marches in ranks this many abreast across the road; gap is then the time between two ranks. */
  ranks?: number
  /** Comes down by parachute instead of marching in: each lands at a random spot between these shares of the road. */
  drop?: [number, number]
  /** Marches under the banner of this host and knows its drill; see hosts.ts. */
  host?: import('./hosts').HostKind }
export interface WaveDef { groups: SpawnGroup[]; boss?: 1 | 2 | 3
  horde?: boolean
  encounter?: import('./endlessBosses').EndlessEncounter
  /** Coordinated attacks shown before an endless wave. */
  plan?: { name: Text; counter: Text; attacks: { name: Text; counter: Text; path: number; delay: number }[] }
  /** Several mini bosses march together. */
  elite?: boolean
  /** What kind of wave it is: rush, swarm, armored, air, siege and so on. */
  theme?: string
  /** How it marches: column, vanguard (heavies first), escort (squads), flood (swarm pulses) or ranks (blocks in step). */
  formation?: string
  /** Companies of rivals that march in this wave, for the panels that name it. */
  armies?: import('./rivals').RivalKind[]
  /** The host this act of the battle belongs to. Its bosses lead it. */
  host?: import('./hosts').HostKind
  /** Health of this wave's enemies on top of the level's, which eases a harder difficulty in over the first waves. */
  hp?: number
  /** Toughness that answers a hero and workshop grown along the campaign. Troops take all of it, bosses a part. */
  vigor?: number
  /** In a battle with acts: what a kill in this wave pays on top of the usual, and how many times the usual numbers march
   * in, by which experience is divided. */
  pay?: number
  swell?: number }
export interface EndlessOptions {
  seed: number
  biome: Biome | 'random'
  lanes: 1 | 2 | 3 | 4 | 'random'
}
export interface LevelDef {
  /** Resume old battles under their original wave and economy rules. */
  legacy?: boolean
  /** False when resuming a battle whose original roster predates splash counters. */
  antiSplash?: boolean
  /** Rules 4 introduce specialist tactics and bonus infantry formations. */
  tactics?: boolean
  /** Rules 5 use independent roads and two-phase boss encounters. */
  duels?: boolean
  /** Veteran companies and coordinated reinforcement waves. */
  reinforced?: boolean
  /** Flyers, plate and magic resistance grow from a scouting party, and strength follows a hero who has grown. */
  paced?: boolean
  /** Companies trained against the player's towers, a strategist who scouts them, and one wonder on every map past the last new tower. */
  rivals?: boolean
  /** The companies of this battle, the main one first. */
  armies?: import('./rivals').RivalKind[]
  /** The parts of the battle and the host that fights each. With them come the change of guard between two acts, dearer
   * copies of one kind and, late in the campaign, orders to the towers; see acts.ts. */
  acts?: import('./acts').Act[]
  /** Heroes have two skills of their own and rest longer between casts, troops the player has long known come promoted, and
   * ranks step out of a marked circle. Battles saved before have none of it. */
  veterans?: boolean
  /** Less waiting. Every wave of the campaign pays about the same, and enough for towers to grow up from the first chapter on, see PURSE
   * in acts.ts. The strategist's first hawks and sappers are few, and when the last boss has fallen whoever is left runs for it, see rout.ts. */
  brisk?: boolean
  /** In endless play waves is only the opening preview. Later waves come from the seed and wave number. */
  endless?: EndlessOptions
  /** Mixed endless columns, tactical reserves and the corresponding income curve. */
  formations?: boolean
  /** Endless chapter finales and linked boss squads. */
  bossTeams?: boolean
  /** Optional missions use their own ID. Their number only controls combat scaling. */
  questId?: string
  /** Earlier expeditions used the main chapter's terrain and resource node placement. */
  questMap?: 2
  number: number
  difficulty: Difficulty
  title: Text
  /** Chapter index, 0 based: four levels to a chapter. */
  region: number
  map: MapDef
  waves: WaveDef[]
  gold: number
  lives: number
  towers: TowerKind[]
  hpMul: number
  /** Boss health on top of hpMul: lower where the roads run apart, since a boss walks only one of them. */
  bossHpMul: number
  /** Replace some of the last boss's staying power with escorts on long routes. */
  finalHpMul?: number
  bountyMul: number
  /** How many times the formulas' numbers this level sends: its tuning factor times its road factor. Each kill pays its
   * bounty and experience divided by this, so the level pays out the same however many come. Bosses come in the same
   * numbers whatever the factor and pay in full. */
  crowd: number
  /** Enemy damage factor set by the difficulty. */
  dmgMul: number
  /** Gold to rebuild one ruined pad. */
  repairCost: number
  tip?: Text
  /** One line about the place and why it must be held. */
  story: Text
  events: MapEvent[]
  /** Waves on which the final boss briefly shows up, summons minions and retreats. */
  cameos: number[]
  /** Some waves bring paratroops that land along the roads. */
  airdrops: boolean
}
