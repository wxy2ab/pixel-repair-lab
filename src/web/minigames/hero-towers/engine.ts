// Deterministic fixed-step simulation for Hero Towers. The renderer and the
// headless bot both drive this class; nothing here touches the DOM or three.js.
import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import { endlessWave } from './endless'
import { endlessPay } from './endlessArmies'
import { BossBattle } from './bossBattle'
import type { BossDuel, BossEvent } from './bossDuels'
import { EnemyTactics, tacticsStage, train, type EnemyCombat, type TacticEvent, type Resistance } from './enemyTactics'
import {
  at, BARRIERS, dragonCost, dragonDuration, dragonPower, HERO_MAX_LEVEL, HERO_SKILLS, heroLevelFor, HEROES, heroStats, heroXpFor, kitOf, MAX_BARRIERS,
  restOf, SPIKE_DAMAGE, validRanks, type BarrierKind, type HeroDef, type HeroId, type HeroSkillId, type SkillEffect, type TurretDef,
} from './hero'
import { HeroArts, type ArtEvent, type ArtHands } from './heroArts'
import type { SignatureEffect } from './signatures'
import { Evasion, type EvadeEvent } from './evade'
import { applyTech, techCostMul, techGold, techHero, techLives, techMight, techRefund, type TechLevels } from './tech'
import { actIndex, CROWD, LATE_START, lullOf, REFIT, TRUCE_WAIT, truceOf } from './acts'
import { drillOf, FITTED, HOSTS, LEADER, standing, type HostKind } from './hosts'
import { bossHealthScale } from './levels'
import { edgeAt } from './geo'
import { harvestGold, PAD_RADIUS, ROAD_HALF, seeded } from './maps'
import { BASKET, HARD_BLOW, poise, spoil, type Brewed } from './brewing'
import { gradeOf, GRADES, seasonedDef } from './grades'
import { openingGuard, troopHealth } from './reinforcements'
import { vigorFor } from './strength'
import { fleeing, outOfSight } from './rout'
import { weariness, WEARY } from './weary'
import { PAVISE_SHARE, RivalArts, type RivalEvent, type RivalState } from './rivalArts'
import { TrickArts, type TrickEvent, type TrickHands, type TrickState } from './trickArts'
import { RIVAL_FILES, type RivalKind } from './rivals'
import { dispatch, lineup, patience, riposte, SCOUTING, slips, wingspan } from './rivalWaves'
import { CASTLE_TIERS } from './castle'
import { HEAD_START, mightOf, WAR_ORDERS } from './warOrders'
import { WonderWorks, type Place, type WonderEvent, type WonderHands } from './wonderWorks'
import { castleAim } from './castleRig'
import { computeTowerStats, keptTowers, TOWERS } from './towers'
import type {
  Active, AttackStyle, DamageType, EnemyDef, JamMode, LevelDef, MapEvent, Point, ResourceKind, RunnerStats, SoldierModel, SoldierStats, TowerKind,
  TowerStats, WaveDef,
} from './types'

/** Who plays: the chosen hero with the experience and ranks it kept from earlier levels, and the star workshop's upgrades. */
export interface EngineOptions {
  hero?: { id: HeroId; xp: number; ranks?: Partial<Record<string, number>>; xpBoost?: number }
  tech?: TechLevels
  /** Towers the player switched off on the start card; see keptTowers. */
  towersOff?: TowerKind[]
}
/** A gun turret the engineer sets down by the road; it shoots by itself until its time runs out. */
export interface Post { id: number; x: number; z: number; dmg: number; interval: number; range: number; cd: number; aim: number; lifeT: number; life: number }

export const STEP = 1 / 30
export const WAVE_GAP = 25
const XP_RATE = .8
const SAMPLE = .4
export const ELEMENT_COLORS = ['#ff7a3a', '#7fdbff', '#c39bff', '#d2a46c', '#c45cff']

export type Phase = 'prep' | 'play' | 'won' | 'lost'
type EnemyAbility = 'heal' | 'summon' | 'disable' | 'stomp' | 'haste' | 'shield' | 'jam' | 'hurl' | 'shoot' | 'charge' | 'dash'
  | 'selfHeal' | 'fortify' | 'drop'
/** Seconds a parachute takes to come down, and how long an army's transport circles before the first one jumps. */
export const DROP_FALL = 2.6
const DROP_LEAD = 1.6
/** How far either side of the middle a rank of drilled troops reaches: from kerb to kerb. */
const RANK_REACH = 1.2
/** What an ability event shows: the cooldown abilities, plus a boss's rage, revival, and the two ends of a burrow or a blink. */
type AbilityShow = Exclude<EnemyAbility, 'jam' | 'hurl' | 'shoot' | 'dash'> | 'rage' | 'revive' | 'burrow' | 'blink' | 'surface'
/** Pads in play, ruined until repaired, still underground, or broken for good. */
export type PadState = 'open' | 'ruined' | 'hidden' | 'gone'
/** Gold the hero may harvest before the first wave is called. */
export const PREP_HARVEST_CAP = 20
/** How often a boss can cure itself in one fight, each cure half as strong as the last, so a slow defence still wears it down. */
export const SELF_MENDS = 3
/** Taps a rubble pile or an ice block needs; ice also melts by itself, one tap every ICE_MELT seconds. */
export const RUBBLE_TAPS = 10
export const ICE_TAPS = 8
export const ICE_MELT = 3.5
/** Growth of the hero's damage per campaign level, the foes a skill hits at full strength, and how fast it thins out
 * beyond them. Part of the rules of `paced` campaign battles: saved ones replay with these numbers. */
export const HERO_PACE = { growth: .02, crowd: 6, curve: .5 }
/** The same where heroes have skills of their own: a blow thins out sooner, so one meteor no longer clears a whole road. */
export const HERO_CROWD = { crowd: 4, curve: .6 }
const heroGrowth = (n: number, step = .05) => 1 + step * (n - 1)
/** Gold a player taps eleven times on the lives counter for. */
export const CHEAT_GOLD = 999999

export interface PathData { pts: Point[]; cum: number[]; length: number }
export interface Enemy {
  combat?: EnemyCombat
  duel?: BossDuel
  /** State of a rival's art, and whether nobody can aim at it for now. */
  rival?: RivalState
  veiled: boolean
  /** What a newcomer's trick is up to; see trickArts.ts. */
  trick?: TrickState
  /** Seconds it stays hidden in the fog of a lantern. How fast its comrades spur it on, and what the flag beside it keeps off. */
  fogT: number; cheer: number; cheerT: number; brace: number; braceT: number
  /** Plates a rivet smith gave it: each stops one hit. */
  plate: number
  /** Called back by a soul banner. That happens to nobody twice. */
  ghost: boolean
  /** Chevrons: how long its kind has been marching. */
  grade: number
  horde?: boolean
  /** The host whose banner it marches under, and which towers' fire and poison it carries. */
  host?: HostKind
  burnBy?: TowerKind; poisonBy?: TowerKind
  openingGuard?: number
  id: number; kind: string; def: EnemyDef
  hp: number; maxHp: number
  path: number; dist: number; lateral: number
  /** How far beside and ahead of its place in the column it stands for now, stepping out of a blow; see evade.ts. */
  aside: number; fore: number
  /** It came in a rank and keeps its place there. */
  ranked: boolean
  x: number; y: number; z: number; heading: number
  slowF: number; slowT: number; aura: number
  stunT: number; rootT: number; controlFatigue: number; pushCount: number
  burnDps: number; burnT: number; boom: { dmg: number; r: number } | null
  poisonDps: number; poisonT: number
  /** How much harder every blow lands on a boss who has run out of breath. */
  weary?: number
  /** Who called him to the road. */
  caller?: number
  /** How many he has thrown from his basket. */
  thrown?: number
  shred: number; shredT: number; mrShred: number; mrShredT: number; mark: number; markT: number
  hasteMul: number; hasteT: number; shieldT: number
  /** Damage cut from the strongest guard in reach this step. */
  guard: number
  /** A boss hardened it: damage cut by ward while wardT runs. mendT is time left in a boss's own healing trance, mends how many it has used. */
  reserve: number; counterAt: number
  ward: number; wardT: number; mendT: number; mends: number
  /** For show: seconds since a real hit, since armour or magic resistance took most of one, and which of them did. */
  hurtT: number; resistT: number; resist: 'armor' | 'magic' | 'ward'
  /** Bosses stop to roar or hurl debris; roarT counts down to the next roar. */
  pauseT: number; roarT: number
  /** Time left in a charge, and whether this boss has already raged and got back up. */
  chargeT: number; raged: boolean; revived: boolean
  blockUnit: number; blockBarrier: number
  /** Escorts walk behind this ally (-1 none) and look for a new one when leadT runs out. */
  lead: number; leadT: number
  attackT: number; attackAnim: number
  cds: Record<EnemyAbility, number>
  /** Walks back the way it came, at this pace, led astray by a map's wonder. */
  turnT: number; turnV: number
  flash: number; moving: boolean; dead: boolean; age: number; dmgMul: number; bounty: number; swell: number
}
export type UnitRole = 'hero' | 'soldier' | 'special' | 'militia' | 'raised'
export interface Unit {
  id: number; role: UnitRole; model: SoldierModel | 'hero'; tower: number; slot: number
  x: number; z: number; heading: number
  hp: number; maxHp: number; dmg: [number, number]; armor: number; interval: number; speed: number
  attackT: number; attackAnim: number
  stats: SoldierStats | null
  anchorX: number; anchorZ: number; leash: number; capacity: number
  engaged: number[]; target: number
  dead: boolean; respawnT: number; stunT: number; lifeT: number
  chargeT: number; stompT: number
  moving: boolean; scale: number; tint?: string
  /** Called by a hero skill: its kills count as the hero's for experience. */
  summoned?: boolean
  /** It was one of the enemy's until it changed sides, and still looks like it. */
  guise?: string
}
/** The HUD shows the specialization beyond the fourth storey as rank five.
 * Snapshot this on launch so upgrading or selling a tower cannot recolour an in-flight round. */
function visualRank(tower?: Tower | null) { return tower?.spec ? 5 : tower?.level }
/** What the picture shows of the tower behind an event: its kind, its rank and what it has specialised in. */
const badge = (t: Tower) => t.spec ? { towerKind: t.kind, towerLevel: visualRank(t), spec: t.spec } : { towerKind: t.kind, towerLevel: visualRank(t) }

export interface Tower {
  id: number; pad: number; kind: TowerKind; x: number; z: number
  level: number; spec: string | null; ranks: Record<string, number>; stats: TowerStats
  cooldown: number; activeT: number[]; aim: number; target: number
  disabledT: number; buffT: number; buffSpeed: number; buildT: number
  /** How long the building work takes that buildT counts down. Long ones put up a scaffold. */
  works: number
  rallyX: number; rallyZ: number; units: number[]; mines: number; healT: number
  zoneCd: number; element: number; kills: number; damage: number; fireAnim: number
  neutral: boolean
  /** Gold actually paid into the tower (after the workshop's discount), which selling refunds from. */
  paid: number
  /** The act it was put up in, and the act it was made to measure for by a refit, or -1. */
  since: number; fitted: number
  /** Somebody on the road slows its hands to hushF, or narrows its sight to dimF, for so many seconds. */
  hushT: number; hushF: number; dimT: number; dimF: number
  /** Taps still needed to break the ice a boss froze this tower in. */
  ice: number; iceMax: number; meltT: number
}
/** A harvestable tree, rock or crystal. Nodes from quakes have decor -1. */
export interface NodeState {
  id: number; kind: ResourceKind; x: number; z: number; r: number; h: number; hits: number; maxHits: number; gold: number
  alive: boolean; decor: number
}
export interface Balloon {
  id: number; tower: number; slot: number; x: number; y: number; z: number; heading: number
  target: number; dropT: number; carpetT: number; dead: boolean
}
/** A bomb rat or horse archer a tower sent out along the roads; see RunnerStats. Rats wait by their den until a ground enemy
 * walks a road. out is how far it has got from the tower's door to the road, 0 to 1. */
export interface Runner {
  id: number; tower: number; model: 'bombrat' | 'horsearcher'; tint?: string
  path: number; dist: number; lateral: number; out: number; slot: number
  x: number; z: number; heading: number; hp: number; maxHp: number
  target: number; seekT: number; shotT: number; attackAnim: number; age: number
  moving: boolean; dead: boolean
}
/** A pad buried in rubble (taps) or sealed (gold). */
export interface PadJam { mode: Exclude<JamMode, 'ice'>; left: number; total: number; cost: number }
/** The final boss visiting early: it walks out, summons minions and retreats. */
export interface Cameo {
  id: number; kind: string; path: number; dist: number; phase: 'enter' | 'summon' | 'leave'; t: number; spawned: number; count: number
  x: number; y: number; z: number; heading: number; minions: string[]
}
export interface Projectile {
  id: number; motion: 'homing' | 'ballistic' | 'line'
  style: AttackStyle | 'hero' | 'elfArrow' | 'boneBolt' | 'dragon'
  tower: Tower | null; unit: Unit | null; stats: TowerStats | null; towerLevel?: number
  x: number; y: number; z: number; sx: number; sy: number; sz: number; tx: number; ty: number; tz: number
  target: number; speed: number; t: number; dur: number; arc: number
  dmg: number; type: DamageType; element: number
  dirX: number; dirZ: number; travel: number; maxTravel: number; hits: number[]; pierce: number
  done: boolean
}
export interface Zone {
  id: number; x: number; z: number; r: number; t: number; dur: number; dps: number; type: DamageType
  slow?: number; pull?: number; air: boolean; fx: string; tower: Tower | null; center: (number | null)[]
  /** Hero zones: health a second for allies inside, and holding ground foes in place. */
  heal?: number; root?: boolean; limit?: number
}
export interface Mine { id: number; x: number; z: number; dmg: number; r: number; stun?: number; tower: Tower }
export interface Barrier {
  id: number; kind: BarrierKind; x: number; z: number; rot: number
  hp: number; maxHp: number; armor: number; charges: number; tickT: number; block: (number | null)[]
  /** Reload timers and facing of the wall's guns. */
  cds: number[]; aims: number[]
  /** Set up by the map's wonder, which takes no place from the player's walls: a fallen rock, a gate, a gap in a bridge, or the
   * city gate being rebuilt. All but the last clear away by themselves. */
  wonder?: 'boulder' | 'portcullis' | 'gap' | 'rampart' | 'oath' | 'stele'; lifeT?: number; life?: number
  /** How many more it can hold, where that is limited: the knight's planted shield, which also counts as no wall of the player's. */
  room?: number
}
export interface HeroState {
  id: HeroId
  def: HeroDef
  unit: Unit
  level: number; xp: number; points: number
  /** Experience the hero came in with, so the end card can show what this level added. */
  startXp: number
  ranks: Record<HeroSkillId, number>
  cds: Record<HeroSkillId, number>
  order: Point | null
  /** The wall the hero is walking to raise; it was paid for when ordered and is refunded if the order is dropped. */
  build: { kind: BarrierKind; x: number; z: number; paid: number } | null
  buildT: number
  home: Point
  respawnT: number
  hurtT: number
  rangedT: number
  /** Node being harvested (-1 none) and the swing timer. */
  harvest: number
  chopT: number
  /** Seconds left in dragon form, its full length, and the fire-breath timer. */
  dragonT: number
  dragonMax: number
  fireT: number
}

type Xyz = { x: number; y: number; z: number }
/** What the hero does with body and soul. An echo carries a spell, not a leap. */
const BODILY = new Set<SkillEffect['kind']>(['charge', 'flash', 'gale', 'bear', 'falcon'])
export type GameEvent =
  | TacticEvent
  | BossEvent
  | RivalEvent
  | WonderEvent
  | ArtEvent
  | EvadeEvent
  | TrickEvent
  /** The strategist's crow has looked over the defence: which tower it circled, whom he sends for it, and the wave they come in.
   * Without a target it found no weakness, and dropped its purse on the way out. */
  | { t: 'scout'; tower?: TowerKind; rival?: RivalKind; count?: number; share: number; wave: number; gold: number; x: number; z: number }
  | { t: 'castle'; level: number; x: number; z: number }
  | { t: 'shot'; style: string; x: number; y: number; z: number; tx: number; ty: number; tz: number; color: string; towerKind?: TowerKind; towerLevel?: number; spec?: string }
  | { t: 'impact'; style: string; x: number; z: number; r: number; color: string; towerKind?: TowerKind; towerLevel?: number; spec?: string }
  | { t: 'chain'; pts: Xyz[]; color: string; towerKind?: TowerKind; towerLevel?: number; spec?: string }
  | { t:'intercept'; mode:'fold'|'absorb'|'break'; x:number; z:number; sx:number; sz:number; r:number; outer:number }
  | { t: 'pulse'; x: number; z: number; r: number; color: string; towerKind?: TowerKind; towerLevel?: number; spec?: string }
  | { t: 'bind'; from: Xyz; to: Xyz[]; color: string; towerKind?: TowerKind; towerLevel?: number; spec?: string }
  | { t: 'fx'; name: string; x: number; z: number; y?: number; r?: number; color?: string; towerKind?: TowerKind; towerLevel?: number; spec?: string }
  /** `from` is where the tower or the hero stands that did it. */
  | { t: 'kill'; x: number; y: number; z: number; boss: number; gold: number; kind: string; byHero?: boolean; towerKind?: TowerKind; towerLevel?: number; from?: { x: number; z: number } }
  | { t: 'hit'; x: number; y: number; z: number; crit: boolean; amount: number }
  | { t: 'leak'; lives: number; x: number; z: number }
  | { t: 'tower'; action: 'build' | 'upgrade' | 'spec' | 'skill' | 'sell' | 'refit'; tower: number; x: number; z: number; kind: TowerKind }
  /** Both sides change their guard: the act that comes next and its host. */
  | { t: 'truce'; act: number; host: HostKind; secs: number }
  /** A war order carried out by this tower. */
  | { t: 'order'; kind: TowerKind; tower: number; x: number; z: number }
  /** A host's drill at work: a shot bounced off, or went through where nobody stood any more. */
  | { t: 'drill'; way: 'hide' | 'dodge'; host: HostKind; x: number; y: number; z: number }
  | { t: 'melee'; x: number; z: number; hero: boolean; id: number; towerKind?: TowerKind; towerLevel?: number }
  | { t: 'heroLevel'; level: number } | { t: 'heroDeath'; x: number; z: number } | { t: 'heroRespawn'; x: number; z: number }
  | { t: 'skill'; id: HeroSkillId; x: number; z: number }
  | { t: 'wave'; index: number; boss?: 1 | 2 | 3; bonus: number }
  | { t: 'boss'; kind: string; tier: number }
  /** A boss runs out of breath. */
  | { t: 'weary'; kind: string; by: number }
  /** The last boss is down and those left run for it; one of them is out of sight. */
  | { t: 'rout'; count: number }
  | { t: 'scatter'; kind: string; by: number; x: number; y: number; z: number }
  | { t: 'ability'; kind: AbilityShow; x: number; z: number; r: number; by?: number }
  | { t: 'spoil'; kind: Brewed; by: number; x: number; y: number; z: number }
  /** A transport flies over with paratroops, then each one comes down on its own spot. */
  | { t: 'dropship'; x: number; z: number; dx: number; dz: number; count: number; boss: boolean }
  | { t: 'airdrop'; kind: string; x: number; z: number; dur: number }
  | { t: 'landed'; kind: string; x: number; z: number }
  | { t: 'runner'; action: 'out' | 'leave' | 'fall'; model: 'bombrat' | 'horsearcher'; x: number; z: number; heading: number }
  | { t: 'barrier'; kind: BarrierKind; x: number; z: number }
  | { t: 'barrierBreak'; x: number; z: number; kind: BarrierKind }
  | { t: 'unitDeath'; x: number; z: number; role: UnitRole }
  | { t: 'victory'; stars: number } | { t: 'defeat' }
  | { t: 'grant'; amount: number }
  | { t: 'barrage'; x: number; z: number; count: number }
  | { t: 'skyfall'; x: number; y: number; z: number }
  | { t: 'balloon'; action: 'launch' | 'pop'; x: number; y: number; z: number }
  | { t: 'chop'; node: number; kind: ResourceKind; x: number; z: number }
  | { t: 'harvest'; node: number; kind: ResourceKind; gold: number; x: number; z: number }
  | { t: 'node'; node: number }
  | { t: 'rumble'; kind: 'cave' | 'quake'; x: number; z: number }
  | { t: 'cave'; index: number; x: number; z: number }
  | { t: 'quake'; detour: number; rocks: Point[] }
  | { t: 'roar'; enemy: number; kind: string; tier: number; line: number; x: number; y: number; z: number; cameo?: 'arrive' | 'leave' }
  | { t: 'cameo'; action: 'arrive' | 'leave'; kind: string; x: number; z: number }
  | { t: 'jamThrow'; mode: JamMode; x: number; y: number; z: number; tx: number; tz: number; by?: number }
  | { t: 'jam'; mode: JamMode; pad: number }
  | { t: 'chip'; mode: JamMode; pad: number; left: number }
  | { t: 'unjam'; mode: JamMode; pad: number }
  | { t: 'dragon'; action: 'start' | 'end'; x: number; z: number }
  | { t: 'unlock'; skill: HeroSkillId }
  | { t: 'pad'; action: 'repair' | 'rise' | 'collapse'; pad: number; refund: number }
  | { t: 'padWarn'; action: 'rise' | 'collapse'; pads: number[] }
  | { t: 'dismount'; kind: string; x: number; z: number; heading: number }
  | { t: 'fuse'; kind: string; x: number; z: number }
  | { t: 'hurl'; kind: string; x: number; y: number; z: number; tx: number; tz: number; dur: number; by?: number; last?: boolean }
  | { t: 'enemyShot'; x: number; y: number; z: number; tx: number; ty: number; tz: number }
  | { t: 'mend'; x: number; y: number; z: number; tx: number; ty: number; tz: number }
  | { t: 'harvestCap'; cap: number }

const dist2 = (ax: number, az: number, bx: number, bz: number) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function makePath(pts: Point[]): PathData {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
  return { pts, cum, length: cum[cum.length - 1] }
}
export function samplePath(path: PathData, d: number, out = { x: 0, z: 0, dx: 0, dz: 1 }) {
  const { pts, cum } = path
  let i = Math.min(pts.length - 2, Math.max(0, Math.floor(d / SAMPLE)))
  while (i > 0 && cum[i] > d) i--
  while (i < pts.length - 2 && cum[i + 1] < d) i++
  const a = pts[i], b = pts[i + 1]
  const seg = cum[i + 1] - cum[i] || 1
  const t = Math.max(0, Math.min(1, (d - cum[i]) / seg))
  out.x = a.x + (b.x - a.x) * t
  out.z = a.z + (b.z - a.z) * t
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
  out.dx = (b.x - a.x) / l
  out.dz = (b.z - a.z) / l
  return out
}
/** Nearest point of a path: distance along it and distance away from it. */
export function projectOnPath(path: PathData, x: number, z: number) {
  let best = Infinity, along = 0
  const { pts, cum } = path
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz
    const t = len ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len)) : 0
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t)
    if (d < best) { best = d; along = cum[i - 1] + (cum[i] - cum[i - 1]) * t }
  }
  return { along, away: best }
}

export function starsFor(lives: number, maxLives: number) {
  if (lives >= maxLives - 2) return 3
  if (lives >= maxLives / 2) return 2
  return 1
}

/** What a tower turns into when its worth goes into another kind. fee is what taking it down costs, short is what the player
 * has to add for the first storey, and back is what comes home. fits: it gives up a tower the host shrugs off for one that
 * is made to measure against it. */
export interface Refit { kind: TowerKind; fee: number; short: number; back: number; paid: number; level: number; spec: string | null; ranks: Record<string, number>; fits: boolean }

export class Engine {
  /** The level as played: its definition, with only the towers the player kept. The definition itself is shared. */
  level: LevelDef
  readonly classicTowers: boolean
  /** The battle as it was set up, before the player switched any towers off. */
  readonly def: LevelDef
  readonly n: number
  readonly paths: PathData[]
  /** Hero and militia damage grows with the campaign so skills stay useful. */
  readonly power: number
  readonly vigor: number
  time = 0
  phase: Phase = 'prep'
  castleLevel = 1
  castleAimAngle: number
  castleShotT = 9
  gold: number
  lives: number
  readonly maxLives: number
  wave = 0
  nextWaveT = -1
  enemies: Enemy[] = []
  towers: (Tower | null)[]
  units: Unit[] = []
  projectiles: Projectile[] = []
  zones: Zone[] = []
  mines: Mine[] = []
  barriers: Barrier[] = []
  nodes: NodeState[]
  balloons: Balloon[] = []
  runners: Runner[] = []
  padJams: (PadJam | null)[]
  padState: PadState[]
  /** Gold harvested before the first wave, which is capped. */
  prepHarvest = 0
  /** Health multiplier of the wave now marching, from the difficulty's ramp. */
  private waveHp = 1
  private waveVigor = 1
  private wavePay = 1
  private waveSwell = 1
  private encounter?: import('./endlessBosses').EndlessEncounter
  /** Which routes enemies can use now, and where new spawns for each route go after detours. */
  live: boolean[]
  lane: number[]
  caveOpen: boolean[]
  cameo: Cameo | null = null
  hero: HeroState
  rallyT = 0
  rallyMul = 1
  /** Fractions of a coin from kills, paid out once they add up to a whole one. */
  bountyCarry = 0
  /** Time Warp: every foe on the map moves at warpF of its speed while warpT runs. */
  warpT = 0
  warpF = 1
  posts: Post[] = []
  readonly tech: TechLevels
  /** Multiplier on every tower price from the star workshop, and the part of it that comes back in battle. */
  readonly costMul: number
  readonly refund: number
  private heroPower = 1
  private heroCd = 1
  private xpBoost = 1
  events: GameEvent[] = []
  stats = { kills: 0, leaked: 0, earned: 0, bossKills: 0, heroKills: 0 }
  /** Who got through the gate and how many lives each kind took, for the talk after a lost battle. */
  readonly leaks = new Map<string, { count: number; lives: number }>()
  private queue: { t: number; kind: string; path: number; at?: number; lateral?: number; horde?: boolean; host?: HostKind }[] = []
  private rng: () => number
  private nextId = 1
  private delayed: { t: number; run: () => void }[] = []
  private readonly escorts = new Set<Enemy>()
  private readonly duels = new BossBattle(this, {
    emit: ev => this.emit(ev),
    road: (e,d) => samplePath(this.paths[e.path],d),
    hit: (u,dmg) => this.hurtUnit(u,dmg,null),
    move: (e,d) => { this.releaseEnemy(e); e.dist = d; this.place(e) },
    jam: (e,pads) => this.hurlJam(e,e.def.jam!,pads),
    freeze: pad => {
      const t = this.towers[pad]
      if (!t) return
      t.ice = t.iceMax = ICE_TAPS
      t.meltT = 0
      this.emit({t:'jam', mode:'ice', pad})
    },
  })
  private readonly commands = new EnemyTactics(event => this.emit(event))
  readonly arts = new RivalArts(this, {
    emit: event => this.emit(event),
    release: e => this.releaseEnemy(e),
    place: e => this.place(e),
    roadLength: path => this.paths[path].length,
    banish: u => { u.hp = 0; this.unitDies(u) },
    popBalloon: b => this.popBalloon(b),
    fellRunner: r => this.endRunner(r, 'fall'),
    hurtUnit: (u, dmg) => this.hurtUnit(u, dmg, null),
  })
  /** The next wave as the enemy's strategist rearranged it after scouting the towers. */
  orders: { index: number; wave: WaveDef; tower: TowerKind; rival: RivalKind; share: number } | null = null
  private scoutedAt = 0
  /** The change of guard between two acts: which one comes next, and how long the clock still waits for the road to clear. */
  truce: { act: number; wait: number } | null = null
  /** Towers refitted so far. */
  refits = 0
  /** Seconds until each sort of tower on the field can carry out its war order again. Null where no drums are beaten. */
  drums: Map<TowerKind, number> | null = null
  /** How each kind of tower was last finished in this battle. A refit builds it that way again. */
  readonly drafts = new Map<TowerKind, { spec: string; ranks: Record<string, number> }>()
  readonly drills: { blunt: number; answer: number }
  /** Whose work the next blow is where it comes without its tower: a soldier's strike, a burn, a blast that jumps on. */
  private maker: TowerKind | undefined
  /** Orders given so far, so that he takes his companies in turn. */
  private sorties = 0
  /** Those of them that went to hawks or sappers, whom no soldier can hold. */
  private wings = 0
  /** The last boss has fallen to the defence, and the seconds since those left behind began to run, negative before. */
  private leaderless = false
  private routT = -1
  /** What this map alone has, from level 16 on; see wonders.ts. */
  readonly wonder: WonderWorks | null
  /** The skills only this hero has, and troops that step out of a marked circle. Null in battles saved before either existed. */
  readonly heroArts: HeroArts | null
  readonly evade: Evasion | null
  /** What the newcomers from level 24 on can do. */
  readonly tricks: TrickArts | null
  /** The hero's skills in this battle. */
  readonly kit: HeroSkillId[]
  private lastSkill: HeroSkillId | null = null
  private enemyById = new Map<number, Enemy>()
  private unitById = new Map<number, Unit>()
  private tmp = { x: 0, z: 0, dx: 0, dz: 1 }

  constructor(level: LevelDef, seed = 1, opts: EngineOptions = {}) {
    this.def = level
    this.classicTowers = !!level.legacy || level.antiSplash === false
    this.level = opts.towersOff?.length ? { ...level, towers: keptTowers(level.towers, opts.towersOff) } : level
    this.castleAimAngle = level.map.scene.castle.rot
    this.n = level.number
    this.drills = drillOf(this.n, level.difficulty)
    if (level.acts && this.n >= LATE_START) this.drums = new Map()
    this.paths = level.map.paths.map(makePath)
    this.power = this.heroPaced ? heroGrowth(this.n, HERO_PACE.growth) : heroGrowth(this.n)
    this.vigor = 1 + .035 * (this.n - 1)
    // Side missions use their own supplies. Even a fully upgraded campaign must respect a one-life trial.
    this.tech = level.questId ? {} : opts.tech ?? {}
    this.costMul = techCostMul(this.tech)
    this.refund = techRefund(this.tech)
    const heroTech = techHero(this.tech)
    this.heroPower = heroTech.power
    this.heroCd = heroTech.cd
    this.gold = Math.round(level.gold * techGold(this.tech) / 5) * 5
    this.lives = level.lives + techLives(this.tech)
    this.maxLives = this.lives
    this.towers = level.map.pads.map(() => null)
    this.padJams = level.map.pads.map(() => null)
    this.padState = level.map.pads.map((_, i) => (level.map.late.includes(i) ? 'hidden' : level.map.ruined.includes(i) ? 'ruined' : 'open'))
    this.rng = seeded(seed * 7907 + level.number * 104729)
    const map = level.map
    this.live = this.paths.map((_, i) => !map.hidden.includes(i))
    this.lane = this.paths.map((_, i) => i)
    this.caveOpen = map.caves.map(() => false)
    this.nodes = map.nodes.map((node, id) => ({ ...node, id, maxHits: node.hits, alive: true }))
    // The hero waits beside the main road where it passes closest to the middle of the map.
    const road = this.paths[0], cx = level.map.width / 2, cz = level.map.height / 2
    let start = samplePath(road, road.length * .62), nearest = Infinity
    for (let f = .3; f <= .8; f += .025) {
      const s = samplePath(road, road.length * f)
      const d = (s.x - cx) ** 2 + (s.z - cz) ** 2
      if (d < nearest) { nearest = d; start = s }
    }
    const side = (cz - start.z) * start.dx - (cx - start.x) * start.dz >= 0 ? 1 : -1
    const heroId: HeroId = opts.hero && HEROES[opts.hero.id] ? opts.hero.id : 'knight'
    const xp = Math.max(0, Math.min(heroXpFor(HERO_MAX_LEVEL), opts.hero?.xp ?? 0))
    const heroLevel = heroLevelFor(xp)
    this.xpBoost = Math.max(1, Math.min(2, opts.hero?.xpBoost ?? 1))
    const stats = heroStats(heroLevel, heroId)
    const unit = this.makeUnit('hero', 'hero', -1, 0, start.x - start.dz * 2.2 * side, start.z + start.dx * 2.2 * side, {
      hp: stats.hp * this.vigor * this.heroPower, dmg: [stats.dmg[0] * this.heroPower, stats.dmg[1] * this.heroPower], armor: stats.armor,
      interval: stats.interval, speed: stats.speed,
    })
    unit.capacity = 2
    unit.leash = 3.2
    const def = HEROES[heroId]
    this.kit = kitOf(heroId, !!level.veterans)
    const { ranks, points } = validRanks(heroId, heroLevel, opts.hero?.ranks, this.kit)
    const cds = {} as Record<HeroSkillId, number>
    for (const sk of this.kit) cds[sk] = 0
    this.hero = {
      id: heroId, def, unit, level: heroLevel, xp, points, startXp: xp, ranks, cds,
      order: null, build: null, buildT: 0, home: { x: unit.x, z: unit.z }, respawnT: 0, hurtT: 9, rangedT: 0,
      harvest: -1, chopT: 0, dragonT: 0, dragonMax: 0, fireT: 0,
    }
    for (const nt of map.neutral) this.placeTower(nt.pad, nt.kind, true)
    this.wonder = map.wonder ? new WonderWorks(this, this.wonderHands(), seed) : null
    this.heroArts = level.veterans ? new HeroArts(this, this.artHands()) : null
    this.evade = level.veterans ? new Evasion(this, {
      emit: event => this.emit(event), road: (path, d) => samplePath(this.paths[path], d, { x: 0, z: 0, dx: 0, dz: 1 }),
      pace: e => (this.firm(e) ? 1 : e.slowT > 0 ? e.slowF : 1) * e.def.speed * e.hasteMul * (e.rival ? this.arts.pace(e) : 1) * this.tricks!.pace(e),
      slips: e => this.slips(e) || (!!e.trick && this.tricks!.busy(e)),
    }) : null
    this.tricks = level.veterans ? new TrickArts(this, this.trickHands(), this.paths.map(p => p.length)) : null
  }

  get waveCount() { return this.level.endless ? Infinity : this.level.waves.length }
  waveAt(index: number): WaveDef {
    if (this.orders?.index === index) return this.orders.wave
    const { endless, waves, difficulty, map } = this.level
    return endless && index >= waves.length ? endlessWave(endless.seed, map.lanes, difficulty, index + 1, this.level.antiSplash, this.level.tactics, !!this.level.reinforced, !!this.level.formations, !!this.level.bossTeams, !!this.level.rivals) : waves[index]
  }
  get spawning() { return this.queue.length > 0 }
  /** A boss is on the road, or belongs to a wave that has not marched out completely. */
  get bossOn() { return this.enemies.some(e => e.def.boss && !e.dead) || this.queue.some(q => ENEMIES[q.kind].boss) }
  drainEvents() { const out = this.events; this.events = []; return out }
  /** Observe the simulation clock before the display budget drops any effects. */
  record?: import('./achievements').BattleRecord
  private emit(event: GameEvent) {
    this.record?.log(event)
    if (this.events.length < 600 || event.t === 'victory' || event.t === 'defeat' || event.t === 'boss' || event.t === 'duel') this.events.push(event)
  }
  private id() { return this.nextId++ }
  private roll(range: [number, number]) { return lerp(range[0], range[1], this.rng()) }
  enemy(id: number) { return this.enemyById.get(id) }
  unit(id: number) { return this.unitById.get(id) }
  towerById(id: number) { return this.towers.find(t => t?.id === id) ?? null }
  gate(): Point { const p = this.paths[0].pts; return p[p.length - 1] }

  // ---------------------------------------------------------------- commands
  callWave() {
    if (this.phase === 'prep') {
      this.phase = 'play'
      this.startWave(0)
      return true
    }
    if (this.phase !== 'play' || this.wave >= this.waveCount || this.queue.length) return false
    const bonus = this.nextWaveT > 0 ? Math.round(this.nextWaveT * 1.6) : 0
    this.gold += bonus
    this.stats.earned += bonus
    this.startWave(bonus)
    return true
  }
  canCallWave() { return this.phase === 'prep' || (this.phase === 'play' && this.wave < this.waveCount && !this.queue.length) }

  private startWave(bonus: number) {
    const def = this.waveAt(this.wave)
    const number = this.wave + 1
    this.waveHp = def.hp ?? 1
    this.waveVigor = def.vigor ?? 1
    this.wavePay = def.pay ?? 1
    this.waveSwell = def.swell ?? 1
    this.encounter = def.encounter
    this.emit({ t: 'wave', index: this.wave, boss: def.boss, bonus })
    // Map events fire before the wave's enemies are queued, so they already use new routes.
    for (const ev of this.level.events) {
      if (ev.wave === number) this.fireEvent(ev)
      else if (ev.wave === number + 1) this.warnEvent(ev)
    }
    for (const g of def.groups) {
      const path = this.lane[g.path % this.paths.length]
      const host = ENEMIES[g.kind].boss ? def.host : g.host
      if (g.drop) {
        this.sendDrop(g.kind, path, g.count, this.paths[path].length * g.drop[0], this.paths[path].length * g.drop[1], g.delay, g.gap, false, host)
        continue
      }
      const wide = g.ranks ?? 0
      for (let i = 0; i < g.count; i++) {
        if (wide < 2) { this.queue.push({ t: this.time + g.delay + i * g.gap, kind: g.kind, path, horde: g.horde, host }); continue }
        // A rank steps off together, evenly spread across the road; a short last rank closes up in the middle.
        const rank = Math.floor(i / wide), files = Math.min(wide, g.count - rank * wide)
        this.queue.push({ t: this.time + g.delay + rank * g.gap, kind: g.kind, path, at: 0, horde: g.horde, host,
          lateral: (i % wide - (files - 1) / 2) * (2 * RANK_REACH / (wide - 1)) })
      }
    }
    this.queue.sort((a, b) => a.t - b.t)
    if (this.level.cameos.includes(number)) this.later(2.5, () => this.startCameo())
    this.wave++
    this.nextWaveT = -1
    this.truce = null
    if (this.wonder) this.waveHp *= this.wonder.wave()
    if (this.level.rivals) this.scout()
  }

  /** Every few waves the enemy's strategist sends a crow over the towers. Where one kind holds too much of the gold he
   * trades part of the next wave for troops trained against it, in the open: the panel shows the change a wave ahead. */
  private scout() {
    this.orders = null
    const index = this.wave, number = index + 1
    if (number < SCOUTING.first || index >= this.waveCount || number - this.scoutedAt < SCOUTING.hurried || this.wonder?.quiet) return
    const next = this.waveAt(index)
    if (next.boss || next.elite) return
    const spent = new Map<TowerKind, number>()
    let total = 0
    for (const t of this.towers) if (t && t.paid) { total += t.paid; spent.set(t.kind, (spent.get(t.kind) ?? 0) + t.paid) }
    if (total < SCOUTING.worth) return
    const [tower, gold] = [...spent].reduce((a, b) => (b[1] > a[1] ? b : a))
    const share = gold / total
    if (number - this.scoutedAt < patience(share)) return
    const over = this.towers.filter(t => t?.kind === tower)[0]!
    if (share <= SCOUTING.even) {
      const purse = Math.round((24 + this.n * .5) / 5) * 5
      this.scoutedAt = number
      this.gold += purse
      this.stats.earned += purse
      this.emit({ t: 'scout', share, wave: index, gold: purse, x: over.x, z: over.z })
      return
    }
    if (share < SCOUTING.heavy) return
    // He goes through the companies he could send, and takes the first this wave has room for.
    for (const rival of lineup(tower, this.level.endless ? 80 : this.n, next.armies ?? [], this.sorties)) {
      const wave: WaveDef = { ...next, groups: next.groups.map(g => ({ ...g })), armies: next.armies && [...next.armies] }
      const plan = riposte(share, this.level.difficulty, rival, this.sorties), loose = slips(rival)
      if (loose && this.level.brisk) plan.most = wingspan(rival, this.maxLives, this.wings)
      const count = dispatch(wave, rival, plan)
      if (!count) continue
      if (loose) this.wings++
      // His own men never learned the host's drill.
      if (wave.host && !HOSTS[wave.host].rivals.includes(rival)) for (const g of wave.groups) if (g.kind === rival) g.host = undefined
      this.scoutedAt = number
      this.sorties++
      this.orders = { index, wave, tower, rival, share }
      this.emit({ t: 'scout', tower, rival, count, share, wave: index, gold: 0, x: over.x, z: over.z })
      return
    }
  }

  /** Paratroops: a transport crosses the road, then count of them jump one after another and land at random spots between two
   * distances along it. They join the queue, so a wave is not over while someone still hangs in the air. */
  private sendDrop(kind: string, path: number, count: number, from: number, to: number, delay: number, gap: number, boss: boolean, host?: HostKind) {
    const road = this.paths[path], mid = samplePath(road, (from + to) / 2, this.tmp)
    const ship = { t: 'dropship' as const, x: mid.x, z: mid.z, dx: mid.dx, dz: mid.dz, count, boss }
    this.later(delay, () => this.emit(ship))
    for (let i = 0; i < count; i++) {
      const at = lerp(from, to, this.rng()), lateral = (this.rng() - .5) * 1.7
      const s = samplePath(road, at, this.tmp)
      const x = s.x - s.dz * lateral, z = s.z + s.dx * lateral
      const jump = delay + DROP_LEAD + i * gap
      this.later(jump, () => this.emit({ t: 'airdrop', kind, x, z, dur: DROP_FALL }))
      this.queue.push({ t: this.time + jump + DROP_FALL, kind, path, at, lateral, host })
    }
    this.queue.sort((a, b) => a.t - b.t)
  }

  /** Switches towers off (or back on) from the start card. Only before the first wave, with nothing built yet. */
  setTowersOff(off: readonly TowerKind[]) {
    if (this.phase !== 'prep' || this.towers.some(Boolean)) return false
    this.level = off.length ? { ...this.def, towers: keptTowers(this.def.towers, off) } : this.def
    return true
  }

  build(pad: number, kind: TowerKind) {
    if (this.phase === 'won' || this.phase === 'lost') return false
    if (!Number.isInteger(pad) || pad < 0 || pad >= this.towers.length) return false
    if (this.towers[pad] || this.padJams[pad] || this.padState[pad] !== 'open' || !this.level.towers.includes(kind)) return false
    const cost = this.buildCost(kind)
    if (this.gold < cost) return false
    this.gold -= cost
    this.placeTower(pad, kind, false).paid = cost
    return true
  }
  /** Rebuilds a ruined pad so a tower can stand on it. */
  repairPad(pad: number) {
    if (this.phase === 'won' || this.phase === 'lost' || this.padState[pad] !== 'ruined') return false
    const cost = this.level.repairCost
    if (this.gold < cost) return false
    this.gold -= cost
    this.padState[pad] = 'open'
    this.emit({ t: 'pad', action: 'repair', pad, refund: 0 })
    return true
  }
  private placeTower(pad: number, kind: TowerKind, neutral: boolean, as?: Refit) {
    const p = this.level.map.pads[pad]
    const { level, spec, ranks } = as ?? { level: 1, spec: null, ranks: {} }
    const stats = applyTech(kind, computeTowerStats(kind, level, spec, ranks, this.classicTowers), this.tech)
    const tower: Tower = {
      id: this.id(), pad, kind, x: p.x, z: p.z, level, spec, ranks, stats,
      cooldown: .4, activeT: [], aim: 0, target: -1, disabledT: 0, buffT: 0, buffSpeed: 1, buildT: neutral ? 0 : .6, works: .6,
      hushT: 0, hushF: 1, dimT: 0, dimF: 1,
      rallyX: p.x, rallyZ: p.z, units: [], mines: 0, healT: 3, zoneCd: 0, element: 0, kills: 0, damage: 0, fireAnim: 9,
      neutral, ice: 0, iceMax: 0, meltT: 0, paid: 0, since: this.act(), fitted: -1,
    }
    if (stats.soldiers) {
      const rally = this.defaultRally(p, stats.range)
      tower.rallyX = rally.x
      tower.rallyZ = rally.z
    }
    // It starts out looking at the road it guards.
    const road = this.roadFrom(tower)
    if (road.path >= 0) {
      const door = samplePath(this.paths[road.path], road.along, this.tmp)
      tower.aim = Math.atan2(door.x - tower.x, door.z - tower.z)
    }
    this.towers[pad] = tower
    this.refreshTower(tower)
    if (!neutral) this.emit({ t: 'tower', action: as ? 'refit' : 'build', tower: tower.id, x: p.x, z: p.z, kind })
    return tower
  }

  /** How much dearer work on a kind of tower is because so many of it stand here already, with `more` of them on the way. */
  crowding(kind: TowerKind, more = 0) {
    if (!this.level.acts) return 1
    let n = more
    for (const t of this.towers) if (t && !t.neutral && t.kind === kind) n++
    return 1 + CROWD.step * Math.max(0, n - CROWD.free)
  }
  /** A price after the star workshop's discount and the crowding of its kind, rounded to fives. */
  price(cost: number, crowd = 1) { return this.costMul === 1 && crowd === 1 ? cost : Math.round(cost * this.costMul * crowd / 5) * 5 }
  buildCost(kind: TowerKind) { return this.price(TOWERS[kind].levels[0].cost, this.crowding(kind, 1)) }
  specCost(kind: TowerKind, specId: string) {
    const spec = TOWERS[kind].specs.find(s => s.id === specId)
    return spec ? this.price(spec.cost, this.crowding(kind)) : null
  }
  upgradeCost(tower: Tower): number | null {
    if (tower.level < 4) return this.price(TOWERS[tower.kind].levels[tower.level].cost, this.crowding(tower.kind))
    return null
  }

  /** What a tower becomes when what it would sell for goes into another kind: as many storeys as that pays for, then the
   * specialisation and the skills this kind was last given in the battle. Null where there is no refitting it. */
  refitPlan(tower: Tower, kind: TowerKind): Refit | null {
    if (tower.neutral || tower.kind === kind || !this.level.towers.includes(kind)) return null
    const def = TOWERS[kind], crowd = this.crowding(kind, 1)
    const worth = this.sellValue(tower), fee = tower.paid - worth
    let paid = this.price(def.levels[0].cost, crowd), level = 1, spec: string | null = null
    const short = Math.max(0, paid - worth), ranks: Record<string, number> = {}
    const buy = (cost: number) => {
      const price = this.price(cost, crowd)
      if (paid + price > worth) return false
      paid += price
      return true
    }
    while (level < 4 && buy(def.levels[level].cost)) level++
    const draft = this.drafts.get(kind), chosen = level === 4 && draft ? def.specs.find(s => s.id === draft.spec) : undefined
    if (chosen && buy(chosen.cost)) {
      spec = chosen.id
      for (let r = 0; r < 3; r++) for (const skill of chosen.skills) if ((draft!.ranks[skill.id] ?? 0) > r && (ranks[skill.id] ?? 0) === r && buy(skill.cost[r])) ranks[skill.id] = r + 1
    }
    // Only a tower that stood before this host was announced teaches the crew anything.
    const now = this.act(), host = this.level.acts?.[now].host
    const fits = !!host && tower.since < now && standing(host, tower.kind) === 'blunt' && standing(host, kind) === 'answer'
    return { kind, fee, short, back: Math.max(0, worth - paid), paid, level, spec, ranks, fits }
  }
  /** Takes a tower down and puts one of another kind in its place, in one go. */
  refit(towerId: number, kind: TowerKind) {
    const tower = this.towerById(towerId)
    if (!tower || this.phase === 'won' || this.phase === 'lost' || this.jammed(tower)) return false
    const plan = this.refitPlan(tower, kind)
    if (!plan || this.gold < plan.short) return false
    const { rallyX, rallyZ, aim, pad } = tower, soldiers = !!tower.stats.soldiers
    if (this.phase === 'play') this.refits++
    this.gold += plan.back - plan.short
    this.dismantle(tower)
    const fresh = this.placeTower(pad, kind, false, plan)
    fresh.paid = plan.paid
    fresh.aim = aim
    if (plan.fits) fresh.fitted = fresh.since
    fresh.buildT = fresh.works = this.phase === 'prep' ? .6 : this.truce ? REFIT.truce : REFIT.fire
    // New soldiers hold the old post. They come out of the door when the last beam is in place.
    if (soldiers && fresh.stats.soldiers) this.setRally(fresh.id, rallyX, rallyZ)
    if (this.phase === 'play') for (const id of fresh.units) { const u = this.unitById.get(id)!; u.dead = true; u.respawnT = fresh.works }
    return true
  }
  /** Gives one sort of tower its war order. The one with the most enemies in reach carries it out. */
  warOrder(kind: TowerKind) {
    if (this.phase !== 'play' || this.drums?.get(kind) !== 0) return false
    const order = WAR_ORDERS[kind], tower = this.captain(kind)?.tower
    if (!tower) return false
    const w = mightOf(tower) * techMight(kind, this.tech)
    let done = false
    for (const a of order.does?.(w) ?? []) if (this.castActive(tower, a)) done = true
    if (order.raise) done = this.raiseDead(tower, order.raise)
    if (order.tide) done = this.ratTide(tower, order.tide)
    if (order.rally && (done || kind === 'barracks')) done = this.rallySoldiers(kind, order.rally)
    if (!done) return false
    this.drums.set(kind, order.cd)
    tower.fireAnim = 0
    this.emit({ t: 'order', kind, tower: tower.id, x: tower.x, z: tower.z })
    return true
  }
  /** Who of a sort would carry out an order now, and how many enemies it has in reach, with a boss counting for five. Null
   * where none of them could hit anyone. */
  captain(kind: TowerKind): { tower: Tower; load: number } | null {
    let best: { tower: Tower; load: number } | null = null, most = 0
    for (const t of this.towers) {
      if (!t || t.kind !== kind || t.neutral || t.buildT > 0 || t.disabledT > 0 || this.jammed(t)) continue
      // Rats, riders and balloons leave their tower, so for them everyone on the road is in reach.
      const roams = !!(t.stats.runners || t.stats.balloons), r2 = t.stats.range ** 2
      let load = 0
      for (const e of this.enemies) if (!e.dead && this.canHit(t.stats, e) && (roams || dist2(e.x, e.z, t.x, t.z) <= r2)) load += e.def.boss ? 5 : 1
      if (load * mightOf(t) > most) { best = { tower: t, load }; most = load * mightOf(t) }
    }
    return best
  }
  /** Every soldier of this sort gets up, is patched up, and fights twice as fast for a while. */
  private rallySoldiers(kind: TowerKind, t: number) {
    for (const tower of this.towers) {
      if (!tower || tower.kind !== kind || tower.neutral) continue
      tower.buffT = t
      tower.buffSpeed = 2
      for (const id of tower.units) {
        const u = this.unitById.get(id)
        if (!u) continue
        if (u.dead) { u.dead = false; u.x = tower.x; u.z = tower.z + 1; u.stunT = 0 }
        u.hp = u.maxHp
      }
      this.emit({ t: 'fx', towerKind: kind, towerLevel: visualRank(tower), name: 'overdrive', x: tower.rallyX, z: tower.rallyZ, r: 1.6 })
    }
    return true
  }
  private raiseDead(tower: Tower, count: number) {
    const s = tower.stats.soldiers
    if (!s) return false
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, x = tower.rallyX + Math.cos(a) * .9, z = tower.rallyZ + Math.sin(a) * .9
      const u = this.makeUnit('raised', 'skeleton', tower.id, -1, x, z, { hp: s.hp * 1.6, dmg: [s.dmg[0] * 3, s.dmg[1] * 3], armor: s.armor, interval: s.interval * .7, speed: 2.4 })
      u.stats = s
      u.leash = 3.2
      u.lifeT = 16
      u.tint = '#b58cff'
      this.emit({ t: 'fx', name: 'soul', x, z })
    }
    return true
  }
  /** Bomb rats beyond the litter: they run at once, and nothing takes their place in the den. */
  private ratTide(tower: Tower, count: number) {
    if (!tower.stats.runners) return false
    for (let i = 0; i < count; i++) this.runOut(tower, 20 + i)
    return true
  }
  /** Every sort of tower on the field gathers its strength. One that has just arrived starts half way. */
  private beatDrums(drums: Map<TowerKind, number>, dt: number) {
    const here = new Set<TowerKind>()
    for (const t of this.towers) if (t && !t.neutral) here.add(t.kind)
    for (const kind of drums.keys()) if (!here.has(kind)) drums.delete(kind)
    for (const kind of here) {
      const left = drums.get(kind)
      drums.set(kind, left === undefined ? WAR_ORDERS[kind].cd * (1 - HEAD_START) : Math.max(0, left - (this.phase === 'play' ? dt : 0)))
    }
  }
  private draft(tower: Tower) {
    if (tower.spec) this.drafts.set(tower.kind, { spec: tower.spec, ranks: { ...tower.ranks } })
  }
  upgradeCastle() {
    const next = CASTLE_TIERS[this.castleLevel]
    if (!next || this.gold < next.cost || this.phase === 'lost' || this.phase === 'won') return false
    this.gold -= next.cost
    this.castleLevel++
    const { x, z } = this.level.map.scene.castle
    this.emit({ t: 'castle', level: this.castleLevel, x, z })
    return true
  }

  upgrade(towerId: number) {
    const tower = this.towerById(towerId)
    if (!tower || this.jammed(tower)) return false
    const cost = this.upgradeCost(tower)
    if (cost === null || this.gold < cost) return false
    this.gold -= cost
    tower.paid += cost
    tower.level++
    tower.buildT = this.level.acts ? Math.max(tower.buildT, .35) : .35
    this.refreshTower(tower)
    this.emit({ t: 'tower', action: 'upgrade', tower: tower.id, x: tower.x, z: tower.z, kind: tower.kind })
    return true
  }
  chooseSpec(towerId: number, specId: string) {
    const tower = this.towerById(towerId)
    if (!tower || tower.level < 4 || tower.spec || this.jammed(tower)) return false
    const cost = this.specCost(tower.kind, specId)
    if (cost === null || this.gold < cost) return false
    this.gold -= cost
    tower.paid += cost
    tower.spec = specId
    tower.buildT = this.level.acts ? Math.max(tower.buildT, .45) : .45
    this.refreshTower(tower)
    this.draft(tower)
    this.emit({ t: 'tower', action: 'spec', tower: tower.id, x: tower.x, z: tower.z, kind: tower.kind })
    return true
  }
  skillCost(tower: Tower, skillId: string): number | null {
    const spec = tower.spec ? TOWERS[tower.kind].specs.find(s => s.id === tower.spec) : null
    const skill = spec?.skills.find(s => s.id === skillId)
    if (!skill) return null
    const rank = tower.ranks[skillId] ?? 0
    return rank >= 3 ? null : this.price(skill.cost[rank], this.crowding(tower.kind))
  }
  upgradeSkill(towerId: number, skillId: string) {
    const tower = this.towerById(towerId)
    if (!tower || this.jammed(tower)) return false
    const cost = this.skillCost(tower, skillId)
    if (cost === null || this.gold < cost) return false
    this.gold -= cost
    tower.paid += cost
    tower.ranks = { ...tower.ranks, [skillId]: (tower.ranks[skillId] ?? 0) + 1 }
    this.refreshTower(tower)
    this.draft(tower)
    this.emit({ t: 'tower', action: 'skill', tower: tower.id, x: tower.x, z: tower.z, kind: tower.kind })
    return true
  }
  sellValue(tower: Tower) {
    if (tower.neutral) return 0
    return this.phase === 'prep' ? tower.paid : Math.round(tower.paid * this.refund)
  }
  sell(towerId: number) {
    const tower = this.towerById(towerId)
    if (!tower || tower.neutral || this.jammed(tower)) return false
    this.gold += this.sellValue(tower)
    this.dismantle(tower)
    this.emit({ t: 'tower', action: 'sell', tower: tower.id, x: tower.x, z: tower.z, kind: tower.kind })
    return true
  }
  private dismantle(tower: Tower) {
    for (const id of tower.units) this.removeUnit(id)
    this.mines = this.mines.filter(m => m.tower !== tower)
    for (const b of this.balloons) if (b.tower === tower.id) this.popBalloon(b)
    for (const r of this.runners) if (r.tower === tower.id) this.endRunner(r, 'leave')
    this.towers[tower.pad] = null
  }
  /** Barracks rally points must sit on or beside the road inside the tower range. */
  rallyValid(tower: Tower, x: number, z: number) {
    if (dist2(x, z, tower.x, tower.z) > tower.stats.range * tower.stats.range) return false
    return this.paths.some((p, i) => this.live[i] && projectOnPath(p, x, z).away <= ROAD_HALF + 1)
  }
  setRally(towerId: number, x: number, z: number) {
    const tower = this.towerById(towerId)
    if (!tower || !tower.stats.soldiers || !this.rallyValid(tower, x, z)) return false
    tower.rallyX = x
    tower.rallyZ = z
    for (const id of tower.units) {
      const u = this.unitById.get(id)
      if (!u) continue
      this.release(u)
      this.placeAnchor(u, tower)
    }
    return true
  }

  moveHero(x: number, z: number) {
    const h = this.hero
    if (h.unit.dead || this.phase === 'won' || this.phase === 'lost') return false
    const { width, height } = this.level.map
    const ox = Math.max(.5, Math.min(width - .5, x))
    h.order = { x: ox, z: Math.max(.5, this.reachAt(ox) + .1, Math.min(height - .5, z)) }
    this.cancelBuild()
    this.wonder?.drop()
    h.harvest = -1
    this.release(h.unit)
    return true
  }

  /** One of the things the map's wonder offers at one of its spots. Null when it is done or the hero is on the way, else why not. */
  useWonder(spot: number, act: number) {
    return this.wonder ? this.wonder.use(spot, act) : { zh: '这里没有机关', en: 'Nothing here' }
  }

  /** Cheat: the lives counter tapped eleven times. */
  grant(amount = CHEAT_GOLD) {
    this.gold += amount
    this.emit({ t: 'grant', amount })
    return true
  }

  /** Sends the hero to chop a tree or break a rock or crystal for gold. */
  harvestNode(id: number) {
    const h = this.hero
    const node = this.nodes[id]
    if (!node?.alive || h.unit.dead || h.dragonT > 0 || this.phase === 'won' || this.phase === 'lost') return false
    if (this.harvestCapped()) { this.emit({ t: 'harvestCap', cap: PREP_HARVEST_CAP }); return false }
    const u = h.unit
    const d = Math.hypot(u.x - node.x, u.z - node.z) || 1
    const reach = node.r + .6
    this.moveHero(node.x + (u.x - node.x) / d * reach, node.z + (u.z - node.z) / d * reach)
    h.harvest = id
    h.chopT = .25
    return true
  }
  nearestNode(x: number, z: number, reach = 12) {
    let best: NodeState | null = null, bestD = reach * reach
    for (const node of this.nodes) {
      if (!node.alive) continue
      const d = dist2(node.x, node.z, x, z)
      if (d < bestD) { best = node; bestD = d }
    }
    return best
  }

  /** A jammed tower neither fires nor trains soldiers until the player clears it. */
  jammed(tower: Tower) { return tower.ice > 0 || !!this.padJams[tower.pad] }
  jamOf(pad: number): { mode: JamMode; left: number; total: number; cost: number } | null {
    const jam = this.padJams[pad]
    if (jam) return jam
    const t = this.towers[pad]
    return t && t.ice > 0 ? { mode: 'ice', left: t.ice, total: t.iceMax, cost: 0 } : null
  }
  /** One tap on a buried pad or a frozen tower. */
  tapPad(pad: number) {
    if (this.phase === 'won' || this.phase === 'lost') return false
    const jam = this.padJams[pad]
    if (jam?.mode === 'rubble') {
      jam.left--
      this.emit({ t: 'chip', mode: 'rubble', pad, left: jam.left })
      if (jam.left <= 0) { this.padJams[pad] = null; this.emit({ t: 'unjam', mode: 'rubble', pad }) }
      return true
    }
    const t = this.towers[pad]
    if (t && t.ice > 0) {
      t.ice--
      this.emit({ t: 'chip', mode: 'ice', pad, left: t.ice })
      if (t.ice <= 0) this.thaw(t)
      return true
    }
    return false
  }
  clearSeal(pad: number) {
    const jam = this.padJams[pad]
    if (!jam || jam.mode !== 'seal' || this.gold < jam.cost || this.phase === 'won' || this.phase === 'lost') return false
    this.gold -= jam.cost
    this.padJams[pad] = null
    this.emit({ t: 'unjam', mode: 'seal', pad })
    return true
  }
  private thaw(t: Tower) {
    t.ice = 0
    t.meltT = 0
    this.emit({ t: 'unjam', mode: 'ice', pad: t.pad })
  }

  /** Walls the player raised; what the map puts across the road does not count. */
  barrierCount() { return this.barriers.reduce((n, b) => n + (b.wonder ? 0 : 1), 0) }
  /** A wall's price; the engineer builds for less. */
  barrierCost(kind: BarrierKind) { return Math.round(BARRIERS[kind].cost * (1 - (this.hero.def.wallDiscount ?? 0)) / 5) * 5 }
  barrierProblem(kind: BarrierKind, x: number, z: number): 'locked' | 'limit' | 'unique' | 'gold' | 'road' | 'crowded' | 'dead' | null {
    const def = BARRIERS[kind]
    if (this.hero.unit.dead) return 'dead'
    if (this.hero.level < def.unlock) return 'locked'
    if (this.barrierCount() >= MAX_BARRIERS) return 'limit'
    if (def.limit && this.barriers.filter(b => b.kind === kind).length >= def.limit) return 'unique'
    if (this.gold < this.barrierCost(kind)) return 'gold'
    const onRoad = this.paths.some((p, i) => this.live[i] && projectOnPath(p, x, z).away <= ROAD_HALF + .3)
    if (!onRoad) return 'road'
    const room = def.room ?? 2.6
    if (this.barriers.some(b => dist2(b.x, b.z, x, z) < Math.max(room, BARRIERS[b.kind].room ?? 2.6) ** 2)) return 'crowded'
    if (this.paths.some((p, i) => this.live[i] && dist2(p.pts[0].x, p.pts[0].z, x, z) < (room + .4) ** 2)) return 'crowded'
    const gate = this.gate()
    if (dist2(gate.x, gate.z, x, z) < Math.max(6, (room + .2) ** 2)) return 'crowded'
    if (room > 3 && this.level.map.pads.some((q, i) => this.padState[i] !== 'gone' && dist2(q.x, q.z, x, z) < (room - .2) ** 2)) return 'crowded'
    return null
  }
  orderBarrier(kind: BarrierKind, x: number, z: number) {
    // A wall the hero is already walking to raise is refunded when this one replaces it, so its gold counts here.
    const pending = this.hero.build?.paid ?? 0
    this.gold += pending
    const problem = this.barrierProblem(kind, x, z)
    this.gold -= pending
    if (problem) return problem
    this.moveHero(x, z)
    // Paid now, so the gold cannot be spent twice while the hero walks there.
    const cost = this.barrierCost(kind)
    this.gold -= cost
    this.hero.build = { kind, x, z, paid: cost }
    return null
  }
  /** Drops the hero's wall order and gives its gold back. */
  private cancelBuild() {
    const h = this.hero
    if (h.build) this.gold += h.build.paid
    h.build = null
    h.buildT = 0
  }

  upgradeHeroSkill(id: HeroSkillId) {
    const h = this.hero
    const def = HERO_SKILLS[id]
    if (!this.kit.includes(id)) return false
    if (h.points <= 0 || (h.ranks[id] ?? 0) >= def.maxRank || h.level < def.unlock) return false
    h.points--
    h.ranks = { ...h.ranks, [id]: (h.ranks[id] ?? 0) + 1 }
    return true
  }
  /** Skills cast from where the hero stands need the hero alive; aimed ones can be called in while it waits to return. */
  private selfCast(id: HeroSkillId) {
    const kind = HERO_SKILLS[id].effect.kind
    return kind === 'nova' || kind === 'rally' || kind === 'dragon' || kind === 'chain' || kind === 'line' || kind === 'warp' || kind === 'charge'
      || (!!HERO_SKILLS[id].own && !HERO_SKILLS[id].targeted)
  }
  skillReady(id: HeroSkillId) {
    const h = this.hero
    const rank = h.ranks[id] ?? 0
    if (!this.kit.includes(id) || rank <= 0 || (h.cds[id] ?? 0) > 0 || this.phase === 'won' || this.phase === 'lost') return false
    if (this.selfCast(id) && h.unit.dead) return false
    if (id === 'dragon' && (h.dragonT > 0 || this.gold < dragonCost(rank))) return false
    const fx = HERO_SKILLS[id].effect
    if (fx.kind === 'chain' && !this.nearestEnemy(h.unit.x, h.unit.z, 7, true, true)) return false
    // Nobody jumps off a flying dragon to ride a horse, dance through the ranks or turn into a bear.
    if (h.dragonT > 0 && (fx.kind === 'charge' || fx.kind === 'flash' || fx.kind === 'bear' || fx.kind === 'gale')) return false
    return !this.heroArts || !HERO_SKILLS[id].own || this.heroArts.ready(fx as SignatureEffect)
  }
  /** A skill's cooldown for the hero's rank, shortened by the star workshop. */
  skillCooldown(id: HeroSkillId) { return restOf(id, this.hero.ranks[id] ?? 1, !!this.level.veterans) * this.heroCd }
  /** Snaps a tapped point onto the nearest road within reach. */
  roadPoint(x: number, z: number, reach = 5): Point | null {
    let best: { p: number; along: number; away: number } | null = null
    this.paths.forEach((path, p) => {
      if (!this.live[p]) return
      const hit = projectOnPath(path, x, z)
      if (hit.away <= reach && (!best || hit.away < best.away)) best = { p, ...hit }
    })
    if (!best) return null
    const b = best as { p: number; along: number; away: number }
    const s = samplePath(this.paths[b.p], b.along, this.tmp)
    return { x: s.x, z: s.z }
  }
  /** The nearest open road within reach of a point, and where on it. */
  private roadSpot(x: number, z: number, reach = 5) {
    let best: { path: number; along: number; away: number } | null = null
    for (const [path, road] of this.paths.entries()) {
      if (!this.live[path]) continue
      const hit = projectOnPath(road, x, z)
      if (hit.away <= reach && (!best || hit.away < best.away)) best = { path, ...hit }
    }
    if (!best) return null
    const s = samplePath(this.paths[best.path], best.along, this.tmp)
    return { path: best.path, along: best.along, x: s.x, z: s.z }
  }
  private get heroPaced() { return !!this.level.paced && !this.level.endless && !this.level.questId }
  /** A hero's blow that lands in a crowd is shared out: past the first few foes everybody takes a smaller part, so
   * clearing a full road stays the towers' work. */
  private spread(caught: number) {
    const { crowd, curve } = this.level.veterans ? HERO_CROWD : HERO_PACE
    return this.heroPaced && caught > crowd ? (crowd / caught) ** curve : 1
  }
  /** Whoever a hero's blow lands on, and the part of it each takes. Saved battles from before walk the live list, where
   * the brood of a spider killed by the same blow is hit as well. */
  private struck(hits: (e: Enemy) => boolean): [foes: Enemy[], share: number] {
    if (!this.heroPaced) return [this.enemies, 1]
    const foes = this.enemies.filter(hits)
    return [foes, this.spread(foes.length)]
  }
  castSkill(id: HeroSkillId, x = 0, z = 0) {
    if (!this.skillReady(id) || !this.unleash(id, x, z)) return false
    if (id === 'dragon') this.gold -= dragonCost(this.hero.ranks[id] ?? 0)
    this.hero.cds[id] = this.skillCooldown(id)
    if (!BODILY.has(HERO_SKILLS[id].effect.kind)) this.lastSkill = id
    return true
  }
  /** A great blow is on its way, for everybody to see: ranks look for a way out, and some raise a shield against it. */
  private herald(x: number, z: number, r: number, delay: number) {
    this.evade?.warn(x, z, r, delay)
    this.tricks?.warned(x, z, r, delay)
  }
  /** What a skill does, apart from its price and the rest it asks for. False when there is nothing it could do there. */
  private unleash(id: HeroSkillId, x: number, z: number) {
    const h = this.hero
    const rank = h.ranks[id] ?? 0
    const u = h.unit
    const fx = HERO_SKILLS[id].effect
    const power = this.power * this.heroPower
    switch (fx.kind) {
      case 'nova': {
        const near = (e: Enemy) => !e.dead && dist2(e.x, e.z, u.x, u.z) <= fx.r * fx.r
        const [foes, share] = this.struck(near)
        const dmg = at(fx.dmg, rank) * power * share
        for (const e of foes) {
          if (!near(e)) continue
          this.damage(e, dmg, fx.type, null, 0, true)
          if (e.dead) continue
          if (fx.slow) this.slow(e, fx.slow.f, at(fx.slow.t, rank))
          if (fx.stun) this.stun(e, at(fx.stun, rank))
        }
        this.emit({ t: 'skill', id, x: u.x, z: u.z })
        u.attackAnim = 0
        break
      }
      case 'strike': {
        const heal = fx.heal ? at(fx.heal, rank) * this.vigor : 0
        this.emit({ t: 'skill', id, x, z })
        this.herald(x, z, fx.r, fx.delay)
        this.later(fx.delay, () => {
          // Dynamite stuns what stands on the ground; it bursts below the flyers.
          const near = (e: Enemy) => !e.dead && dist2(e.x, e.z, x, z) <= fx.r * fx.r && !(fx.stun && e.def.flying)
          const [foes, share] = this.struck(near)
          const dmg = at(fx.dmg, rank) * power * share
          if (this.tricks) this.tricks.sky = this.tricks.great = true
          for (const e of foes) {
            if (!near(e)) continue
            const mult = fx.finisher && e.hp < e.maxHp * .4 ? 2 : e.def.flying ? 1 + (fx.airBonus ?? 0) : 1
            this.damage(e, dmg * mult, fx.type, null, 0, true)
            if (e.dead) continue
            if (fx.burn) this.burn(e, dmg * fx.burn, 3, null)
            if (fx.slow) this.slow(e, fx.slow.f, fx.slow.t)
            if (fx.stun) this.stun(e, at(fx.stun, rank))
          }
          if (this.tricks) this.tricks.sky = this.tricks.great = false
          if (heal) for (const a of this.units) if (!a.dead && dist2(a.x, a.z, x, z) <= (fx.r + .5) ** 2) a.hp = Math.min(a.maxHp, a.hp + heal)
          this.emit({ t: 'fx', name: fx.fx === 'meteor' ? 'explosion' : fx.fx === 'arrows' ? 'arrowhit' : fx.fx, x, z, r: fx.r })
        })
        break
      }
      case 'summon': {
        const p = this.roadPoint(x, z)
        if (!p) return false
        const count = at(fx.count, rank)
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2
          const ux = p.x + Math.cos(a) * .7, uz = p.z + Math.sin(a) * .7
          const m = this.makeUnit('militia', fx.model, -1, i, ux, uz, {
            hp: at(fx.hp, rank) * this.vigor, dmg: [(fx.dmg[0] + fx.dmgGrow[0] * rank) * power, (fx.dmg[1] + fx.dmgGrow[1] * rank) * power],
            armor: fx.armor, interval: 1, speed: fx.speed,
          })
          m.anchorX = ux
          m.anchorZ = uz
          m.leash = 3
          m.lifeT = fx.life
          m.tint = fx.tint
          m.scale = fx.scale ?? 1
          m.summoned = true
          if (fx.model === 'bear') m.capacity = 3
        }
        this.emit({ t: 'skill', id, x: p.x, z: p.z })
        break
      }
      case 'rally': {
        this.rallyT = fx.dur
        this.rallyMul = at(fx.speed, rank)
        for (const unit of this.units) if (!unit.dead) unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * fx.heal)
        this.emit({ t: 'skill', id, x: u.x, z: u.z })
        break
      }
      case 'zone': {
        const dps = at(fx.dps, rank) * power
        this.addZone(null, x, z, fx.r, at(fx.dur, rank), dps, fx.type, fx.slow, undefined, fx.air, fx.fx)
        const zone = this.zones[this.zones.length - 1]
        if (fx.heal) zone.heal = at(fx.heal, rank) * this.vigor
        if (fx.root) zone.root = true
        this.emit({ t: 'skill', id, x, z })
        break
      }
      case 'chain': {
        const dmg = at(fx.dmg, rank) * power
        const hit = new Set<number>()
        const pts: { x: number; y: number; z: number }[] = [{ x: u.x, y: 1.4, z: u.z }]
        let from: { x: number; z: number } = u
        let reach = 7
        for (let j = 0; j < at(fx.jumps, rank); j++) {
          const target = this.nearestEnemy(from.x, from.z, reach, true, true, e => !hit.has(e.id))
          if (!target) break
          hit.add(target.id)
          pts.push({ x: target.x, y: target.y + target.def.height * .6, z: target.z })
          this.damage(target, dmg * Math.pow(.9, j), fx.type, null, 0, true, false, fx.siphon ? undefined : 'shock')
          if (fx.siphon) u.hp = Math.min(u.maxHp, u.hp + fx.siphon * u.maxHp)
          if (!target.dead && fx.stun) this.stun(target, fx.stun)
          from = target
          reach = fx.range
        }
        this.emit({ t: 'chain', pts, color: fx.siphon ? '#bc81ff' : '#bfe6ff' })
        this.emit({ t: 'skill', id, x: u.x, z: u.z })
        u.attackAnim = 0
        break
      }
      case 'line': {
        // A shot from the hero towards the tapped point that pierces everything along its line.
        let dx = x - u.x, dz = z - u.z
        const d = Math.hypot(dx, dz)
        if (d < .001 && (fx.burn || fx.push)) return false
        dx /= d || 1; dz /= d || 1
        const inLine = (e: Enemy) => {
          if (e.dead) return false
          const along = (e.x - u.x) * dx + (e.z - u.z) * dz
          return along >= -.5 && along <= fx.len && Math.abs((e.x - u.x) * dz - (e.z - u.z) * dx) <= fx.width
        }
        const [foes, share] = this.struck(inLine)
        const dmg = at(fx.dmg, rank) * power * share
        for (const e of foes) {
          if (!inLine(e)) continue
          this.damage(e, dmg, fx.type, null, 0, true)
          if (e.dead) continue
          if (fx.burn) this.burn(e, dmg * fx.burn, 3, null)
          if (fx.push) this.pushBack(e, fx.push)
        }
        u.heading = Math.atan2(dx, dz)
        u.attackAnim = 0
        this.emit({ t: 'skill', id, x: u.x + dx * fx.len, z: u.z + dz * fx.len })
        break
      }
      case 'turret': {
        // Set beside the road, never on it, so it does not stand in the way.
        const p = this.roadPoint(x, z) ?? { x, z }
        let px = x, pz = z
        const road = this.paths.map(path => projectOnPath(path, px, pz)).reduce((a, b) => (b.away < a.away ? b : a))
        if (road.away < ROAD_HALF + .6) {
          const ox = px - p.x, oz = pz - p.z, len = Math.hypot(ox, oz)
          const nx = len > .05 ? ox / len : 1, nz = len > .05 ? oz / len : 0
          px = p.x + nx * (ROAD_HALF + .9)
          pz = p.z + nz * (ROAD_HALF + .9)
        }
        const life = at(fx.life, rank)
        this.posts.push({ id: this.id(), x: px, z: pz, dmg: at(fx.dmg, rank) * power, interval: fx.interval, range: fx.range, cd: .5, aim: 0, lifeT: life, life })
        if (this.posts.length > 3) this.posts.shift()
        this.emit({ t: 'skill', id, x: px, z: pz })
        break
      }
      case 'warp': {
        this.warpT = at(fx.dur, rank)
        this.warpF = at(fx.f, rank)
        this.emit({ t: 'skill', id, x: u.x, z: u.z })
        break
      }
      case 'mark': {
        const amp = at(fx.amp, rank)
        for (const e of this.enemies) {
          if (e.dead || dist2(e.x, e.z, x, z) > fx.r * fx.r) continue
          e.mark = Math.max(e.markT > 0 ? e.mark : 0, amp)
          e.markT = Math.max(e.markT, fx.dur)
        }
        this.emit({ t: 'skill', id, x, z })
        break
      }
      case 'overclock': {
        const speed = at(fx.speed, rank)
        for (const t of this.towers) {
          if (!t || dist2(t.x, t.z, x, z) > fx.r * fx.r) continue
          t.buffT = Math.max(t.buffT, fx.dur)
          t.buffSpeed = Math.max(t.buffT > fx.dur ? t.buffSpeed : 1, speed)
        }
        this.emit({ t: 'skill', id, x, z })
        break
      }
      case 'dragon': {
        h.dragonT = h.dragonMax = dragonDuration(rank)
        this.heroArts?.calm()
        h.harvest = -1
        this.cancelBuild()
        this.wonder?.drop()
        h.fireT = .3
        this.release(u)
        u.hp = Math.min(u.maxHp, u.hp + u.maxHp * .3)
        this.emit({ t: 'dragon', action: 'start', x: u.x, z: u.z })
        break
      }
      default:
        return !!this.heroArts?.cast(id, fx, rank, x, z)
    }
    return true
  }

  // -------------------------------------------------------------- simulation
  step() {
    if (this.phase === 'won' || this.phase === 'lost') return
    const dt = STEP
    this.time += dt
    if (this.rallyT > 0) this.rallyT -= dt
    if (this.warpT > 0 && (this.warpT -= dt) <= 0) this.warpF = 1
    for (let i = 0; i < this.delayed.length; i++) {
      const item = this.delayed[i]
      item.t -= dt
      if (item.t <= 0) { this.delayed.splice(i--, 1); item.run() }
    }
    this.updateWaves(dt)
    this.updateCameo(dt)
    if (this.leaderless) this.updateRout(dt)
    this.updateEnemies(dt)
    this.updateHero(dt)
    if (this.heroArts) { this.heroArts.tick(dt); this.evade!.tick(dt) }
    this.updateUnits(dt)
    this.updateTowers(dt)
    if (this.drums) this.beatDrums(this.drums, dt)
    if (this.castleLevel > 1) this.updateCastle(dt)
    this.updateBalloons(dt)
    this.updateRunners(dt)
    this.updateProjectiles(dt)
    this.updateZones(dt)
    this.updatePosts(dt)
    this.updateBarriers(dt)
    if (this.wonder && this.phase === 'play') this.wonder.tick(dt)
    this.cleanup()
    if (this.lives <= 0 && this.phase === 'play') {
      this.lives = 0
      this.phase = 'lost'
      this.emit({ t: 'defeat' })
    } else if (this.phase === 'play' && this.wave >= this.waveCount && !this.queue.length && !this.enemies.length && !this.cameo) {
      this.phase = 'won'
      this.emit({ t: 'victory', stars: starsFor(this.lives, this.maxLives) })
    }
  }

  private later(t: number, run: () => void) { this.delayed.push({ t, run }) }

  private updateWaves(dt: number) {
    if (this.phase !== 'play') return
    while (this.queue.length && this.queue[0].t <= this.time) {
      const next = this.queue.shift()!
      const e = this.spawnEnemy(next.kind, next.path, next.at ?? 0, next.lateral, next.horde, next.host)
      e.ranked = next.at === 0
      if (next.at) {
        // A paratrooper needs a moment to get out of its harness.
        e.stunT = .5
        this.emit({ t: 'landed', kind: next.kind, x: e.x, z: e.z })
      }
    }
    if (this.wave < this.waveCount && !this.queue.length) {
      const { acts } = this.level, lull = acts ? lullOf(this.n) : { t: WAVE_GAP, clear: 6 }
      if (this.nextWaveT < 0) {
        this.nextWaveT = lull.t
        if (acts?.some(act => act.from === this.wave)) this.changeGuard()
      }
      // While both sides change their guard the clock stands still until the road is clear, or the stragglers have had their time.
      if (this.truce && this.truce.wait > 0) {
        this.truce.wait = this.enemies.length ? this.truce.wait - dt : 0
        return
      }
      this.nextWaveT -= dt
      if (!this.enemies.length && !this.truce) this.nextWaveT = Math.min(this.nextWaveT, lull.clear)
      if (this.nextWaveT <= 0) this.startWave(0)
    }
  }
  /** The act the towers have to serve now: the one on the road, or during the change of guard the one to come. */
  act() {
    const { acts } = this.level
    return acts ? this.truce?.act ?? actIndex(acts, Math.max(0, this.wave - 1)) : -1
  }
  /** Towers the host of this act shrugs off and that could be refitted, the dearest first. */
  misfits(): Tower[] {
    const act = this.level.acts?.[this.act()]
    return act ? (this.towers.filter(t => t && !t.neutral && standing(act.host, t.kind) === 'blunt' && !this.jammed(t)) as Tower[]).sort((a, b) => b.paid - a.paid) : []
  }
  /** An act is over: its host marches off, and the next one is still on its way. */
  private changeGuard() {
    const act = actIndex(this.level.acts!, this.wave), { t, waits } = truceOf(this.n, this.level.difficulty)
    this.truce = { act, wait: waits ? TRUCE_WAIT : 0 }
    this.nextWaveT = t
    this.emit({ t: 'truce', act, host: this.level.acts![act].host, secs: t })
  }

  /** Chevrons of a kind on this level. Only the campaign has a past. */
  gradeOf(kind: string) { return this.level.veterans && !this.level.endless && !this.level.questId ? gradeOf(kind, this.n) : 0 }
  private healthOf(def: EnemyDef, base: number, waveHp: number, vigor: number, stage: number, horde: boolean, grade = 0) {
    let hp = GRADES[grade].hp * base * this.level.hpMul * waveHp * vigorFor(def, vigor) * (horde ? .4 : 1)
    if (this.level.reinforced) hp *= troopHealth(def, stage, horde)
    if (def.boss) hp *= bossHealthScale(this.n, def.boss) * (this.level.bossHpMul ?? 1)
    if (def.boss === 3) hp *= this.level.finalHpMul ?? 1
    // The last boss is mostly the hero's fight. Where the hero grows more slowly it has that much less health, or the two
    // would stand there for five minutes.
    if (def.boss === 3 && this.heroPaced) hp *= this.power / heroGrowth(this.n)
    return hp
  }
  /** Health one enemy of a wave will come with, for the intel book. */
  healthIn(index: number, kind: string) {
    const wave = this.waveAt(index), def = ENEMIES[kind]
    if (!wave) return 0
    const member = wave.encounter?.members.find(m => m.kind === kind)
    const cut = this.wonder && index === this.wave ? this.wonder.nextCut : 1
    return Math.round(this.healthOf(def, member?.hp ?? def.hp, (wave.hp ?? 1) * cut, wave.vigor ?? 1, tacticsStage(this.level, index + 1), false, this.gradeOf(kind)))
  }

  spawnEnemy(kind: string, path: number, dist: number, lateral?: number, horde = false, host?: HostKind) {
    const grade = horde ? 0 : this.gradeOf(kind), def = seasonedDef(kind, grade)
    const encounter = def.boss ? this.encounter : undefined
    const member = encounter?.members.find(m => m.kind === kind)
    if (member) lateral = member.lateral
    const attack = GRADES[grade].dmg * (1 + .025 * (this.n - 1)) * this.level.dmgMul * (this.level.endless ? 1 + (this.level.formations ? .02 : .035) * Math.max(0, this.wave - 1) : 1)
    const stage = tacticsStage(this.level, this.wave)
    const hp = this.healthOf(def, member?.hp ?? def.hp, this.waveHp, this.waveVigor, stage, horde, grade)
    const rand = () => this.rng()
    const cd = (v?: { cd: number }) => (v ? v.cd * (.45 + rand() * .4) : 0)
    // Every enemy starts with every field, even those only a few will use. Fields added later would give the many kinds
    // different shapes, and the loops over a crowded road run several times slower on mixed shapes.
    const e: Enemy = {
      combat: undefined, duel: undefined, rival: undefined, veiled: false, trick: undefined, fogT: 0, cheer: 1, cheerT: 0, brace: 0, braceT: 0, plate: 0, ghost: false, grade,
      horde, host, burnBy: undefined, poisonBy: undefined, openingGuard: 0,
      id: this.id(), kind, def, hp, maxHp: hp, path, dist, lateral: lateral ?? (def.boss || def.flying ? 0 : (rand() - .5) * 1.2),
      aside: 0, fore: 0, ranked: false,
      x: 0, y: 0, z: 0, heading: 0, slowF: 1, slowT: 0, aura: 1, stunT: 0, rootT: 0, controlFatigue: 0, pushCount: 0, burnDps: 0, burnT: 0, boom: null,
      poisonDps: 0, poisonT: 0, shred: 0, shredT: 0, mrShred: 0, mrShredT: 0, mark: 0, markT: 0, hasteMul: 1, hasteT: 0, shieldT: 0,
      pauseT: 0, roarT: def.boss ? 3.5 : Infinity, chargeT: 0, raged: false, revived: false,
      blockUnit: -1, blockBarrier: -1, lead: -1, leadT: 0, attackT: def.interval * rand(), attackAnim: 9,
      cds: { heal: cd(def.heal), summon: cd(def.summon), disable: cd(def.disable), stomp: cd(def.stomp), haste: cd(def.haste), shield: cd(def.shield),
        jam: def.jam ? 6 + def.jam.cd * .3 * rand() : 0, hurl: def.hurl ? 2 + def.hurl.cd * .4 * rand() : 0, shoot: def.ranged ? def.ranged.cd * rand() : 0,
        charge: cd(def.charge), dash: def.dash ? 5 + def.dash.cd * .4 * rand() : 0,
        selfHeal: def.selfHeal ? 4 : 0, fortify: def.fortify ? 5 + rand() * 3 : 0, drop: def.drop ? 6 + rand() * 4 : 0 },
      reserve: hp * (def.absorb?.capacity ?? 0), counterAt: 0,
      guard: 0, ward: 0, wardT: 0, mendT: 0, mends: 0, hurtT: 9, resistT: 9, resist: 'armor', turnT: 0, turnV: 0,
      flash: 0, moving: true, dead: false, age: 0, dmgMul: attack, bounty: (def.boss ? Math.round((member?.bounty ?? def.bounty) * this.level.bountyMul) : def.bounty * this.level.bountyMul / (this.level.crowd ?? 1)) * this.wavePay, swell: this.waveSwell,
    }
    if (this.level.formations && !def.boss) e.bounty *= endlessPay(this.wave, this.level.difficulty)
    if (horde) e.bounty *= .1
    if (this.level.reinforced && !horde) e.openingGuard = openingGuard(ENEMIES[kind], stage)
    if (this.level.tactics) train(e, stage)
    if (def.art) e.rival = this.arts.begin(e, def.art)
    if (def.trick && this.tricks) e.trick = this.tricks.begin(e, def.trick)
    this.place(e)
    this.enemies.push(e)
    this.enemyById.set(e.id, e)
    if (def.ward || def.absorb) this.escorts.add(e)
    if (def.boss) {
      this.emit({ t: 'boss', kind, tier: def.boss })
      if (this.level.duels) this.duels.enter(e, encounter && member ? { wave:this.wave, encounter, member } : undefined)
    }
    return e
  }

  private place(e: Enemy) {
    const s = samplePath(this.paths[e.path], e.dist + e.fore, this.tmp), beside = e.lateral + e.aside
    e.x = s.x - s.dz * beside
    e.z = s.z + s.dx * beside
    const hover = e.def.flying || e.trick ? 2.1 + Math.sin(this.time * 2.6 + e.id) * .18 : 0
    e.y = e.trick ? this.tricks!.height(e, hover) : e.def.flying ? hover : e.rival ? this.arts.lift(e) : 0
    if (e.blockUnit < 0 && e.blockBarrier < 0) e.heading = e.turnT > 0 ? Math.atan2(-s.dx, -s.dz) : Math.atan2(s.dx, s.dz)
  }

  // Rivals and newcomers have arts of their own; these four ask both.
  /** Nobody who stands there can make it out: it hides, or the fog of a lantern hides it. */
  private unseen(e: Enemy, x: number, z: number) {
    return (e.veiled && (!!e.trick || !this.arts.glimpse(e, x, z))) || (e.fogT > 0 && this.tricks!.hidden(e, x, z))
  }
  /** True while neither soldiers nor walls can get hold of it. */
  private slips(e: Enemy) { return (!!e.rival && this.arts.slips(e)) || (!!e.trick && this.tricks!.slips(e)) }
  /** Whether slows, snares, stuns and shoves do nothing to it now. */
  private firm(e: Enemy) { return (!!e.rival && this.arts.firm(e)) || (!!e.trick && this.tricks!.firm(e)) }
  /** Someone is about to stop it, and it gets past him all the same. */
  private passes(e: Enemy, over: Unit | null) { return (!!e.rival && this.arts.vault(e, over)) || (!!e.trick && this.tricks!.passes(e, over)) }

  /** With nobody left to lead them and nobody else on the way, the rest lose heart. */
  private updateRout(dt: number) {
    if (this.routT < 0) {
      if (this.phase !== 'play' || this.wave < this.waveCount || this.queue.length || this.cameo) return
      const left = this.enemies.filter(e => !e.dead)
      if (!left.length || left.some(e => e.def.boss)) return
      this.routT = 0
      this.emit({ t: 'rout', count: left.length })
    }
    this.routT += dt
  }
  /** Runs back the way it came. Towers still shoot at its back, soldiers let it go, and it counts as beaten all the same. */
  private flee(e: Enemy, dt: number) {
    this.releaseEnemy(e)
    e.turnT = 1
    if (e.stunT <= 0) e.dist = Math.max(0, e.dist - fleeing(e.def.speed) * dt)
    e.moving = e.stunT <= 0
    this.place(e)
    if (e.dist > .3 && this.routT < outOfSight(e.id)) return
    e.dead = true
    this.reward(e, null, false)
    this.emit({ t: 'scatter', kind: e.kind, by: e.id, x: e.x, y: e.y, z: e.z })
  }

  private updateEnemies(dt: number) {
    if (this.tricks) this.tricks.flying = this.hero.dragonT > 0
    // Guards shield everyone around them; the strongest guard in reach counts.
    for (const e of this.enemies) e.guard = 0
    for (const g of this.enemies) {
      const guard = g.def.guard
      if (!guard || g.dead || (this.level.tactics && g.stunT > 0)) continue
      const r2 = guard.r * guard.r
      for (const o of this.enemies) if (!o.dead && dist2(o.x, o.z, g.x, g.z) <= r2) o.guard = Math.max(o.guard, guard.reduce)
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i]
      if (e.dead) continue
      e.age += dt
      if (e.def.boss && e.age > WEARY.after && this.level.veterans) {
        if (!e.weary) this.emit({ t: 'weary', kind: e.kind, by: e.id })
        e.weary = weariness(e.age)
      }
      e.flash = Math.max(0, e.flash - dt)
      e.attackAnim += dt
      if (e.slowT > 0) e.slowT -= dt
      if (this.tricks) {
        if (e.fogT > 0) e.fogT -= dt
        if (e.cheerT > 0) e.cheerT -= dt
        if (e.braceT > 0) e.braceT -= dt
      }
      // Consecutive disables build resolve, then it decays while the enemy can walk.
      if (!this.classicTowers && (e.stunT > 0 || e.rootT > 0 || e.controlFatigue > 0)) {
        const held = e.stunT > 0 || e.rootT > 0
        e.controlFatigue = Math.max(0, Math.min(3, e.controlFatigue + (held ? dt : -dt * .45)))
      }
      if (e.stunT > 0) e.stunT -= dt
      if (e.rootT > 0) e.rootT -= dt
      if (e.shredT > 0 && (e.shredT -= dt) <= 0) e.shred = 0
      if (e.mrShredT > 0 && (e.mrShredT -= dt) <= 0) e.mrShred = 0
      if (e.markT > 0 && (e.markT -= dt) <= 0) e.mark = 0
      if (e.hasteT > 0 && (e.hasteT -= dt) <= 0) e.hasteMul = 1
      if (e.shieldT > 0) e.shieldT -= dt
      if (e.wardT > 0 && (e.wardT -= dt) <= 0) e.ward = 0
      e.hurtT += dt
      e.resistT += dt
      if (e.pauseT > 0) e.pauseT -= dt
      if (e.chargeT > 0) e.chargeT -= dt
      if (e.burnT > 0) {
        e.burnT -= dt
        this.maker = e.burnBy
        if (!e.rival || !this.arts.bathe(e, dt)) this.damage(e, e.burnDps * dt, 'magic', null, 0, false, false, undefined, true)
        this.maker = undefined
        if (e.burnT <= 0) e.boom = null
      }
      if (e.poisonT > 0) {
        e.poisonT -= dt
        this.maker = e.poisonBy
        this.damage(e, e.poisonDps * dt, 'true', null, 0, false, false, 'poison', true)
        this.maker = undefined
      }
      if (e.dead) continue
      if (this.routT >= 0 && !e.def.boss) { this.flee(e, dt); continue }
      // A boss regrows its share of the health it was given; others scale with the level. Fire and poison keep wounds open.
      if (e.def.regen && e.burnT <= 0 && e.poisonT <= 0) {
        const regen = e.def.regen * (e.def.boss ? e.maxHp / e.def.hp : this.level.hpMul) * dt
        if (this.level.bossTeams && e.duel) {
          // A tank stalled on a long road can otherwise heal through several boss waves.
          const used = e.duel.regrown ?? 0
          const heal = Math.max(0, Math.min(regen, e.maxHp - e.hp, e.maxHp * .2 - used))
          e.duel.regrown = used + heal
          e.hp += heal
        } else e.hp = Math.min(e.maxHp, e.hp + regen)
      }
      const casting = e.duel ? this.duels.update(e,dt) : false
      if (!casting && e.combat) this.commands.update(e, dt, this.time, this.enemies)
      if (!casting && !e.combat?.cast && (!this.level.tactics || e.stunT <= 0 || !!e.def.boss)) this.enemyAbilities(e, dt)
      if (e.dead) continue
      if (e.rival) this.arts.update(e, dt)
      if (e.trick) {
        this.tricks!.update(e, dt)
        if (e.dead) continue
      }
      if (!casting && e.def.boss && (e.roarT -= dt) <= 0 && e.stunT <= 0) this.roar(e)
      const blocker = e.blockUnit >= 0 ? this.unitById.get(e.blockUnit) : undefined
      const wall = e.blockBarrier >= 0 ? this.barriers.find(b => b.id === e.blockBarrier) : undefined
      if (e.blockUnit >= 0 && (!blocker || blocker.dead)) e.blockUnit = -1
      if (e.blockBarrier >= 0 && !wall) e.blockBarrier = -1
      const disabled = casting || e.stunT > 0 || !!e.combat?.cast || (!!e.trick && this.tricks!.busy(e))
      const shooting = !blocker && !wall && e.def.ranged ? this.enemyShoot(e, dt, disabled) && !e.def.ranged.roll : false
      if (blocker && !blocker.dead) {
        e.moving = false
        e.heading = Math.atan2(blocker.x - e.x, blocker.z - e.z)
        if (!disabled) this.enemyAttack(e, dt, blocker, null)
      } else if (wall) {
        e.moving = false
        // Nobody hacks at a gap in a bridge; they wait at the edge.
        if (!disabled && wall.wonder !== 'gap') this.enemyAttack(e, dt, null, wall)
      } else if (shooting) {
        e.moving = false
      } else {
        const under = Math.min(e.slowT > 0 ? e.slowF : 1, e.aura) * (this.warpT > 0 ? this.warpF : 1)
        const slow = this.firm(e) ? 1 : e.trick ? this.tricks!.glide(e, under) : under
        const haste = e.combat?.frenzyT ? Math.max(e.hasteMul, 1.2) : e.hasteMul
        let speed = e.def.speed * slow * haste * (e.chargeT > 0 ? e.def.charge!.mul : 1) * (e.raged ? e.def.rage!.mul : 1)
        if (e.duel?.phase === 2) speed *= 1.1
        if (e.rival) speed *= this.arts.pace(e)
        if (this.tricks) speed *= this.tricks.pace(e)
        if (disabled || e.pauseT > 0 || (e.rootT > 0 && !e.def.flying)) speed = 0
        e.moving = speed > 0 || !!e.duel?.rush
        let next = e.dist + speed * dt
        if (e.turnT > 0) {
          e.turnT -= dt
          next = Math.max(0, e.dist - (speed > 0 ? e.turnV : 0) * dt)
        }
        // Escorts keep behind the ally they guard: healers stay out of melee, drummers inside the column,
        // marksmen shoot over the front line. One that got ahead waits for its ally to pass.
        if (e.def.escort && !e.def.flying && e.turnT <= 0) {
          if ((e.leadT -= dt) <= 0) { e.leadT = 1; e.lead = this.findLeader(e) }
          const lead = e.lead >= 0 ? this.enemyById.get(e.lead) : undefined
          if (lead && !lead.dead && lead.path === e.path) {
            const hold = lead.dist - (1.1 + (e.id % 3) * .35)
            if (next > hold) next = Math.max(e.dist, Math.min(next, hold))
            e.moving = next > e.dist + 1e-4
          } else e.lead = -1
        }
        if (!e.def.flying && !e.def.ethereal && !this.slips(e)) {
          for (const b of this.barriers) {
            if (b.kind === 'spikes') continue
            const at = b.block[e.path]
            if (at === null || at === undefined) continue
            const stop = at - .75 - Math.abs(e.lateral) * .2
            if (e.dist <= stop + .01 && next > stop) {
              // The planted shield holds only so many; the others find their way around it.
              if (b.room !== undefined && b.room <= 0) continue
              next = stop
              if (!this.passes(e, null)) { e.blockBarrier = b.id; if (b.room !== undefined) b.room-- }
              break
            }
          }
        }
        e.dist = next
        if (e.dist >= this.paths[e.path].length - .15) { this.leak(e); continue }
      }
      e.aura = 1
      this.place(e)
      if (e.def.fuse) this.tryFuse(e)
    }
  }

  /** The toughest ground ally close to an escort on its road, ahead of it or a little behind. */
  private findLeader(e: Enemy) {
    let best: Enemy | null = null
    for (const o of this.enemies) {
      if (o.dead || o === e || o.path !== e.path || o.def.escort || o.def.flying || o.def.traits.includes('swarm')) continue
      if (o.maxHp < e.maxHp * 1.4 || o.dist < e.dist - 6 || o.dist > e.dist + 7) continue
      if (!best || o.maxHp > best.maxHp) best = o
    }
    return best ? best.id : -1
  }

  /** A ranged enemy shoots the nearest soldier, the hero, or a wall ahead on its road. True while there is anybody to shoot at. */
  private enemyShoot(e: Enemy, dt: number, disabled: boolean) {
    const r = e.def.ranged!
    e.cds.shoot -= dt * (e.combat?.focusT ? 1.4 : e.duel?.phase === 2 ? 1.25 : 1)
    const flying = this.hero.dragonT > 0 ? this.hero.unit : null
    let unit: Unit | null = null, best = r.range * r.range
    for (const u of this.units) {
      if (u.dead || u === flying) continue
      const d = dist2(u.x, u.z, e.x, e.z)
      if (d <= best) { best = d; unit = u }
    }
    let wall: Barrier | null = null
    if (!unit) {
      let ahead = r.range
      for (const b of this.barriers) {
        const at = b.block[e.path]
        if (b.kind === 'spikes' || at === null || at === undefined) continue
        const gap = at - e.dist
        if (gap > 0 && gap <= ahead) { ahead = gap; wall = b }
      }
    }
    if (!unit && !wall) return false
    const tx = unit ? unit.x : wall!.x, tz = unit ? unit.z : wall!.z
    e.heading = Math.atan2(tx - e.x, tz - e.z)
    if (disabled || e.cds.shoot > 0) return true
    e.cds.shoot = r.cd
    e.attackAnim = 0
    const dmg = this.roll(r.dmg) * e.dmgMul * (e.combat?.focusT ? 1.3 : 1)
    const y = e.def.height * .7
    this.emit({ t: 'enemyShot', x: e.x, y, z: e.z, tx, ty: unit ? .8 : 1, tz })
    const target = unit, block = wall
    this.later(.25, () => {
      if (target) { if (!target.dead) this.hurtUnit(target, dmg, null) }
      else if (block && this.barriers.includes(block)) {
        // Bolts tear through timber and stone: walls take extra damage from marksmen.
        block.hp -= dmg * 1.6 * (1 - block.armor * .5)
        if (block.hp <= 0) this.breakBarrier(block)
      }
    })
    return true
  }

  /** Two fusing kinds that meet merge into a stronger one that keeps their share of health. */
  private tryFuse(e: Enemy) {
    const fuse = e.def.fuse!
    const r2 = fuse.r * fuse.r
    for (const o of this.enemies) {
      if (o.dead || o.kind !== fuse.with || o.path !== e.path || dist2(o.x, o.z, e.x, e.z) > r2) continue
      const lead = o.dist > e.dist ? o : e
      const share = (e.hp / e.maxHp + o.hp / o.maxHp) / 2
      for (const part of [e, o]) { part.dead = true; this.releaseEnemy(part) }
      const fused = this.spawnEnemy(fuse.into, lead.path, lead.dist, (e.lateral + o.lateral) / 2, false, lead.host)
      fused.hp = Math.max(1, fused.maxHp * Math.min(1, share + .15))
      fused.slowT = 0
      this.emit({ t: 'fuse', kind: fuse.into, x: fused.x, z: fused.z })
      return
    }
  }

  /** A stun or one hard blow in the middle of a windup, and a spell comes to nothing. */
  private foil(e: Enemy) {
    const kind = this.level.veterans ? spoil(e) : null
    if (kind) this.emit({ t: 'spoil', kind, by: e.id, x: e.x, y: e.y, z: e.z })
  }

  private enemyAbilities(e: Enemy, dt: number) {
    const def = e.def
    const near = (r: number) => this.enemies.filter(o => !o.dead && dist2(o.x, o.z, e.x, e.z) <= r * r)
    if (this.level.veterans) poise(e, dt, this)
    if (def.heal && (e.cds.heal -= dt) <= 0) {
      const hurt = near(def.heal.r).filter(o => o.hp < o.maxHp * .95)
      if (hurt.length && def.heal.beam) {
        // A mender pours the whole heal into the ally in the worst shape.
        const worst = hurt.reduce((a, b) => (b.hp / b.maxHp < a.hp / a.maxHp ? b : a))
        worst.hp = Math.min(worst.maxHp, worst.hp + def.heal.amount * this.level.hpMul * (worst.def.boss ? .5 : 1))
        this.emit({ t: 'mend', x: e.x, y: e.def.height * 1.05, z: e.z, tx: worst.x, ty: worst.y + worst.def.height * .6, tz: worst.z })
        e.cds.heal = def.heal.cd
      } else if (hurt.length) {
        for (const o of hurt) o.hp = Math.min(o.maxHp, o.hp + def.heal.amount * this.level.hpMul)
        this.emit({ t: 'ability', kind: 'heal', x: e.x, z: e.z, r: def.heal.r, by: e.id })
        e.cds.heal = def.heal.cd
      } else e.cds.heal = .6
    }
    const basket = this.level.veterans && !def.boss ? BASKET - (e.thrown ?? 0) : Infinity
    if (def.hurl && e.stunT <= 0 && basket > 0 && !e.weary && (e.cds.hurl -= dt * (e.combat?.focusT ? 1.4 : 1)) <= 0) {
      const path = this.paths[e.path]
      // Right before the gate nobody could stop what he throws, so with `veterans` it comes down where towers still reach it.
      const land = Math.min(path.length - (this.level.veterans ? 10 : 4), e.dist + def.hurl.ahead)
      if (land > e.dist + 2) {
        e.pauseT = Math.max(e.pauseT, .7)
        e.attackAnim = 0
        const route = e.path
        for (let k = 0; k < def.hurl.count; k++) {
          const at = land - k * .6, lateral = (this.rng() - .5) * 1.2
          const s = samplePath(path, at, this.tmp)
          const dur = .85 + k * .1
          // The imp leaves from the hurler's raised right fist (model x .44, height 1.92 of its 2.05).
          const hand = .44 * e.def.scale
          this.emit({ t: 'hurl', kind: def.hurl.kind, x: e.x + Math.cos(e.heading) * hand, y: e.def.height * .94, z: e.z - Math.sin(e.heading) * hand,
            tx: s.x - s.dz * lateral, tz: s.z + s.dx * lateral, dur, by: k ? undefined : e.id, ...(basket <= def.hurl.count && { last: true }) })
          this.later(dur, () => {
            if (this.phase !== 'play') return
            const imp = this.spawnEnemy(def.hurl!.kind, route, at, lateral, false, e.host)
            imp.stunT = .2
          })
        }
        e.cds.hurl = def.hurl.cd
        if (basket < Infinity) e.thrown = (e.thrown ?? 0) + def.hurl.count
      } else e.cds.hurl = 1
    }
    if (def.summon && (e.cds.summon -= dt) <= 0) {
      for (let i = 0; i < def.summon.count; i++) {
        const minion = this.spawnEnemy(def.summon.kind, e.path, Math.max(0, e.dist - .4 - i * .5), (this.rng() - .5) * 1.4, false, e.host)
        minion.bounty *= .5
        minion.caller = e.id
      }
      this.emit({ t: 'ability', kind: 'summon', x: e.x, z: e.z, r: 1.6, by: e.id })
      e.cds.summon = def.summon.cd
    }
    if (!e.duel && def.disable && (e.cds.disable -= dt) <= 0) {
      const r2 = def.disable.r * def.disable.r
      let any = false
      for (const t of this.towers) {
        if (t && t.disabledT <= 0 && dist2(t.x, t.z, e.x, e.z) <= r2) { t.disabledT = def.disable.dur; any = true }
      }
      if (any) {
        this.emit({ t: 'ability', kind: 'disable', x: e.x, z: e.z, r: def.disable.r, by: e.id })
        e.cds.disable = def.disable.cd
      } else e.cds.disable = .6
    }
    if (def.selfHeal) {
      if (e.mendT > 0) {
        // A stun breaks the trance and costs the boss the rest of the cure.
        if (e.stunT > 0) { e.mendT = 0; e.pauseT = 0 }
        else {
          e.mendT -= dt
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * def.selfHeal.pct * .5 ** (e.mends - 1) / def.selfHeal.dur * dt)
        }
      } else if (e.mends < SELF_MENDS && (e.cds.selfHeal -= dt) <= 0) {
        if (e.hp < e.maxHp * .65 && e.stunT <= 0) {
          e.mendT = def.selfHeal.dur
          e.mends++
          e.pauseT = Math.max(e.pauseT, def.selfHeal.dur)
          this.emit({ t: 'ability', kind: 'selfHeal', x: e.x, z: e.z, r: 2, by: e.id })
          e.cds.selfHeal = def.selfHeal.cd
        } else e.cds.selfHeal = .6
      }
    }
    if (def.fortify && (e.cds.fortify -= dt) <= 0) {
      const allies = near(def.fortify.r)
      if (allies.length >= 4) {
        for (const o of allies) { o.ward = Math.max(o.ward, def.fortify.reduce); o.wardT = Math.max(o.wardT, def.fortify.dur) }
        this.emit({ t: 'ability', kind: 'fortify', x: e.x, z: e.z, r: def.fortify.r, by: e.id })
        e.cds.fortify = def.fortify.cd
      } else e.cds.fortify = .8
    }
    if (def.drop && (e.cds.drop -= dt) <= 0) {
      const length = this.paths[e.path].length, from = e.dist + 2, to = Math.min(length - 6, e.dist + 2 + def.drop.spread)
      if (this.phase === 'play' && e.stunT <= 0 && to > from + 2) {
        this.sendDrop(def.drop.kind, e.path, def.drop.count, from, to, .3, .22, true, e.host)
        this.emit({ t: 'ability', kind: 'drop', x: e.x, z: e.z, r: 1.8, by: e.id })
        e.cds.drop = def.drop.cd
      } else e.cds.drop = 1
    }
    if (!e.duel && def.jam && (e.cds.jam -= dt) <= 0) e.cds.jam = this.hurlJam(e, def.jam) ? def.jam.cd : .8
    if (!e.duel && def.stomp && (e.cds.stomp -= dt) <= 0) {
      const r2 = def.stomp.r * def.stomp.r
      const flying = this.hero.dragonT > 0 ? this.hero.unit : null
      const victims = this.units.filter(u => !u.dead && u !== flying && dist2(u.x, u.z, e.x, e.z) <= r2)
      if (victims.length) {
        for (const u of victims) {
          u.stunT = Math.max(u.stunT, def.stomp.stun)
          this.hurtUnit(u, def.stomp.dmg * e.dmgMul, null)
        }
        this.emit({ t: 'ability', kind: 'stomp', x: e.x, z: e.z, r: def.stomp.r, by: e.id })
        e.cds.stomp = def.stomp.cd
      } else e.cds.stomp = .6
    }
    if (def.haste && (e.cds.haste -= dt) <= 0) {
      for (const o of near(def.haste.r)) { o.hasteMul = def.haste.mul; o.hasteT = def.haste.dur }
      this.emit({ t: 'ability', kind: 'haste', x: e.x, z: e.z, r: def.haste.r, by: e.id })
      e.cds.haste = def.haste.cd
    }
    if (def.shield && (e.cds.shield -= dt) <= 0) {
      e.shieldT = def.shield.dur
      this.emit({ t: 'ability', kind: 'shield', x: e.x, z: e.z, r: 1.5, by: e.id })
      e.cds.shield = def.shield.cd
    }
    const path = this.paths[e.path]
    if (!e.duel && def.charge && (e.cds.charge -= dt) <= 0) {
      // A charge shakes off whoever holds it and runs through soldiers until it ends; never into the castle gate.
      if (e.stunT <= 0 && e.pauseT <= 0 && !e.def.flying && e.dist < path.length - 9) {
        this.releaseEnemy(e)
        e.chargeT = def.charge.dur
        this.emit({ t: 'ability', kind: 'charge', x: e.x, z: e.z, r: 1.6, by: e.id })
        e.cds.charge = def.charge.cd
      } else e.cds.charge = .8
    }
    if (!e.duel && def.dash && (e.cds.dash -= dt) <= 0) {
      const to = Math.min(path.length - 7, e.dist + def.dash.dist)
      if (e.stunT <= 0 && to > e.dist + 1) {
        // A burrow goes under soldiers and walls, a blink jumps over them; either way the boss comes up further down its road.
        this.emit({ t: 'ability', kind: def.dash.style, x: e.x, z: e.z, r: 1.4, by: e.id })
        this.releaseEnemy(e)
        e.dist = to
        this.place(e)
        e.pauseT = Math.max(e.pauseT, .6)
        this.emit({ t: 'ability', kind: def.dash.style === 'burrow' ? 'surface' : 'blink', x: e.x, z: e.z, r: 1.6, by: e.id })
        e.cds.dash = def.dash.cd
      } else e.cds.dash = 1
    }
    if (def.rage && !e.raged && e.hp < e.maxHp * def.rage.at) {
      // Once, when badly hurt: it bellows, then moves and hits harder for the rest of the fight.
      e.raged = true
      e.dmgMul *= def.rage.mul
      this.emit({ t: 'ability', kind: 'rage', x: e.x, z: e.z, r: 2.2, by: e.id })
      this.roar(e)
    }
  }

  private enemyAttack(e: Enemy, dt: number, unit: Unit | null, wall: Barrier | null) {
    e.attackT -= dt
    if (e.attackT > 0) return
    e.attackT = e.def.interval * (e.duel?.phase === 2 ? .8 : 1)
    e.attackAnim = 0
    const dmg = this.roll(e.def.dmg) * e.dmgMul * (e.combat?.frenzyT ? 1.35 : 1) * (e.trick ? this.tricks!.might(e) : 1)
    if (unit) {
      this.hurtUnit(unit, dmg, e)
      if (e.trick) this.tricks!.swings(e, unit, dmg)
    } else if (wall) {
      wall.hp -= dmg * (e.trick ? this.tricks!.siege(e) : 1) * (1 - wall.armor)
      if (wall.hp <= 0) this.breakBarrier(wall)
    }
  }

  private hurtUnit(u: Unit, dmg: number, attacker: Enemy | null) {
    if (u.dead) return
    if (u.stats?.dodge && this.rng() < u.stats.dodge) return
    if (this.heroArts) dmg = this.heroArts.ward(u, dmg)
    u.hp -= dmg * (1 - Math.min(.85, u.armor))
    if (u.role === 'hero') this.hero.hurtT = 0
    if (attacker && u.stats?.thorns) this.damage(attacker, dmg * u.stats.thorns, 'true', null, 0)
    if (u.hp <= 0) this.unitDies(u)
  }

  private leak(e: Enemy) {
    e.dead = true
    // An image that walks through the gate, or a chest on legs, does no harm there.
    if (this.tricks && !e.def.lives) { this.releaseEnemy(e); this.tricks.burst(e); return }
    this.lives -= e.def.lives
    this.stats.leaked += e.def.lives
    const row = this.leaks.get(e.kind) ?? { count: 0, lives: 0 }
    this.leaks.set(e.kind, { count: row.count + 1, lives: row.lives + e.def.lives })
    this.releaseEnemy(e)
    this.emit({ t: 'leak', lives: e.def.lives, x: e.x, z: e.z })
  }

  /** Only tower area effects consult the escorts. A direct shot, a piercing bolt and a
   * hero's skills always reach the selected unit. Identical auras cannot multiply. */
  private foldedRadius(x: number, z: number, r: number) {
    for (const source of this.escorts) {
      const field = source.def.ward
      if (!field || source.dead || source.stunT > 0 || dist2(x,z,source.x,source.z) > field.r ** 2) continue
      const inner = r * (1 - field.reduce)
      if (source.counterAt <= this.time) {
        source.counterAt = this.time + .32
        this.emit({t:'intercept', mode:'fold', x, z, sx:source.x, sz:source.z, r:inner, outer:r})
      }
      return inner
    }
    return r
  }

  /** Pay from the closest live guard's finite pool, after resistance and marks. */
  private absorbSplash(target: Enemy, amount: number) {
    let guard: Enemy | undefined, nearest = Infinity
    for (const source of this.escorts) {
      const field = source.def.absorb
      if (!field || source === target || source.dead || source.stunT > 0 || source.reserve <= 0) continue
      const d = dist2(source.x,source.z,target.x,target.z)
      if (d <= field.r ** 2 && d < nearest) { guard=source; nearest=d }
    }
    if (!guard) return amount
    const payment = Math.min(guard.reserve, amount * guard.def.absorb!.share)
    guard.reserve -= payment
    if (guard.counterAt <= this.time || guard.reserve === 0) {
      guard.counterAt = this.time + .2
      this.emit({t:'intercept', mode:guard.reserve > 0 ? 'absorb' : 'break', x:target.x, z:target.z,
        sx:guard.x, sz:guard.z, r:guard.def.absorb!.r, outer:0})
    }
    return amount - payment
  }

  /** Applies mitigation and returns the damage dealt. `steady` marks damage that keeps ticking, such as a burn or burning ground. */
  damage(e: Enemy, amount: number, type: DamageType, tower: Tower | null, armorPen: number, byHero = false, splash = false, element?: Resistance, steady = false): number {
    if (e.dead || amount <= 0) return 0
    if (this.wonder && tower) amount *= this.wonder.might
    if (this.evade && !steady) amount *= this.evade.cover(e)
    if (this.tricks && (amount = this.tricks.before(e, amount, type, tower, splash, steady, byHero)) <= 0) return 0
    let a = amount
    if (e.openingGuard) {
      if (type === 'physical') {
        a *= 1 - e.openingGuard
        this.emit({ t:'tactic', kind:'bastion', stage:'resist', by:e.id, x:e.x, y:e.y, z:e.z, r:.7, targets:[] })
      }
      e.openingGuard = 0
    }
    const shield = e.def.shield
    if (e.shieldT > 0 && shield && (shield.type === 'all' || shield.type === type)) a *= .25
    const cut = Math.max(e.guard, e.ward)
    if (cut > 0 && type !== 'true') a *= 1 - cut
    if (type === 'physical') a *= 1 - Math.max(0, e.def.armor - e.shred) * (1 - armorPen)
    else if (type === 'magic') a *= 1 - Math.max(0, e.def.mr - e.mrShred)
    if (e.combat) {
      const resistance = element ?? (tower?.kind === 'lightning' || (tower?.kind === 'balloon' && tower.spec === 'storm') ? 'shock' : undefined)
      a = this.commands.mitigate(e, a, type, resistance)
    }
    if (e.rival) a = this.arts.mitigate(e, a, type, tower, splash, steady, byHero, element === 'shock')
    if (this.level.rivals) a = this.arts.shelter(e, a, type, tower)
    if (e.host && !byHero) {
      const kind = tower?.kind ?? this.maker
      if (kind) a = this.drill(e, a, amount, kind, steady)
      if (tower && tower.fitted >= 0) a *= this.fit(tower, e)
    }
    // For show: a hit that armour, magic resistance or a ward mostly swallowed makes the target brace instead of reel.
    if (amount > 1) {
      if (a < amount * .62) { e.resistT = 0; e.resist = type === 'magic' ? 'magic' : cut > 0 && e.def.armor < .4 ? 'ward' : 'armor' }
      else e.hurtT = 0
    }
    a *= 1 + e.mark
    if (e.weary) a *= 1 + e.weary
    if (splash && tower && this.escorts.size) a = this.absorbSplash(e,a)
    if (this.tricks) a = this.tricks.weigh(e, a, tower, splash, steady, byHero)
    e.hp -= a
    if (e.duel) this.duels.damage(e,a)
    if (e.combat?.cast && (e.hp <= 0 || a >= e.maxHp * .12)) this.commands.interrupt(e)
    else if (e.hp > 0 && a >= e.maxHp * HARD_BLOW) this.foil(e)
    if (a > 1) e.flash = .1
    if (tower) tower.damage += a
    if (this.heroArts) this.heroArts.struck(e, a, splash, steady)
    if (e.trick && e.hp > 0 && !e.dead) this.tricks!.felt(e, a, type, tower, steady, byHero)
    if (e.hp <= 0) this.kill(e, tower, byHero)
    return a
  }

  /** The part of its force that a tower keeps against an enemy's drill, holding effects included. */
  private force(e: Enemy, kind: TowerKind) {
    // Whoever turns this tower's shots aside by an art of his own cannot do it twice.
    if (standing(e.host!, kind) !== 'blunt' || (e.rival && RIVAL_FILES[e.kind as RivalKind].blunts.includes(kind))) return 1
    return 1 - (1 - this.drills.blunt) * (e.def.boss ? LEADER : 1)
  }
  /** How much harder a tower hits an enemy because it was refitted for that one's host. */
  private fit(tower: Tower | null | undefined, e: Enemy) {
    return !tower || tower.fitted < 0 || e.host !== this.level.acts![tower.fitted].host ? 1 : 1 + (FITTED - 1) * (e.def.boss ? LEADER : 1)
  }
  /** How firmly a tower's ability takes hold of an enemy after dealing it `dealt` of `dmg`: not at all where the blow went to waste. */
  private hold(e: Enemy, tower: Tower, dealt: number, dmg: number) {
    if (!e.host) return this.tricks && dmg > 0 && dealt <= 0 ? 0 : 1
    const force = this.force(e, tower.kind)
    return dmg <= 0 ? force : dealt <= 0 ? 0 : dealt < dmg * force ? force : 1
  }
  /** A host's drill. Most of the blows it is good against bounce off or hit empty air, however hard they are: a shell that would
   * kill a rat ten times over kills it no more often than a pebble. Those that find the gap land with all their weight, and
   * heat and poison lose as much on the whole. What the drill leaves open bites deeper. */
  private drill(e: Enemy, a: number, amount: number, kind: TowerKind, steady: boolean) {
    const { way } = HOSTS[e.host!], force = this.force(e, kind)
    if (force === 1) return standing(e.host!, kind) === 'answer' ? a * (1 + (this.drills.answer - 1) * (e.def.boss ? LEADER : 1)) : a
    // Thick plate and the drill are one obstacle, not two: a gap in the one is a gap in the other.
    const full = way === 'hide' ? amount : a
    const left = a <= full * force ? a : steady ? full * force : this.rng() < force ? full : 0
    if (left < a && !steady && this.drillShow <= this.time) {
      this.drillShow = this.time + .12
      this.emit({ t: 'drill', way, host: e.host!, x: e.x, y: e.y + e.def.height * .6, z: e.z })
    }
    return left
  }
  private drillShow = 0

  private kill(e: Enemy, tower: Tower | null, byHero: boolean) {
    if (e.def.revive && !e.revived) {
      // The first fall does not count: the boss gets up again with part of its health, and pays out only at the second.
      e.revived = true
      if (e.duel) this.duels.revive(e)
      e.hp = e.maxHp * e.def.revive.hp
      e.burnT = 0; e.poisonT = 0; e.boom = null; e.chargeT = 0
      e.pauseT = Math.max(e.pauseT, 2.2)
      this.emit({ t: 'ability', kind: 'revive', x: e.x, z: e.z, r: 2.4, by: e.id })
      return
    }
    // A cat has more lives than one, and a twin only falls for good when nobody is left to hold out for him.
    if (e.trick && this.tricks!.fell(e)) return
    e.dead = true
    e.hp = 0
    this.releaseEnemy(e)
    if (e.def.sham) { this.tricks!.burst(e); return }
    if (e.def.boss === 3 && this.level.brisk) this.leaderless = true
    if (e.duel) this.duels.death(e)
    const pay = this.reward(e, tower, byHero), from = tower ?? (byHero ? this.hero.unit : null)
    this.emit({ t: 'kill', x: e.x, y: e.y, z: e.z, boss: e.def.boss ?? 0, gold: pay, kind: e.kind, byHero, towerKind: tower?.kind, from: from ? { x: from.x, z: from.z } : undefined })
    this.heroArts?.died(e)
    this.tricks?.died(e)
    if (e.def.spawnOnDeath) {
      for (let i = 0; i < e.def.spawnOnDeath.count; i++) {
        // A rival's crew is large and keeps to the road, three abreast.
        const { count } = e.def.spawnOnDeath, abreast = this.tricks && count < 3 ? (i - (count - 1) / 2) * .8 : (i % 3 - 1) * .6
        const beside = e.rival || this.tricks ? Math.max(-.9, Math.min(.9, e.lateral + abreast)) : e.lateral + (i - .5) * .6
        this.spawnEnemy(e.def.spawnOnDeath.kind, e.path, Math.max(0, e.dist - i * .35), beside, false, e.host)
      }
    }
    if (e.def.dismount) {
      // The mount falls; its rider picks itself up and carries on from the same spot.
      const rider = this.spawnEnemy(e.def.dismount.kind, e.path, e.dist, e.lateral, false, e.host)
      rider.stunT = .6
      this.emit({ t: 'dismount', kind: e.kind, x: e.x, z: e.z, heading: e.heading })
    }
    if (e.boom && e.burnT > 0) {
      const boom = e.boom, maker = this.maker
      e.boom = null
      this.emit({ t: 'fx', name: 'fireburst', x: e.x, z: e.z, r: boom.r })
      this.maker = e.burnBy
      for (const o of this.enemies) {
        if (!o.dead && o !== e && dist2(o.x, o.z, e.x, e.z) <= boom.r * boom.r) this.damage(o, boom.dmg, 'magic', null, 0)
      }
      this.maker = maker
    }
    if (!e.def.flying && !e.def.boss) this.tryRaise(e)
  }

  /** What a beaten foe is worth: gold, and experience for the hero. */
  private reward(e: Enemy, tower: Tower | null, byHero: boolean) {
    this.bountyCarry += this.wonder ? e.bounty * this.wonder.bounty : e.bounty
    const pay = Math.floor(this.bountyCarry + 1e-9)
    this.bountyCarry -= pay
    this.gold += pay
    this.stats.earned += pay
    this.stats.kills++
    if (e.def.boss) this.stats.bossKills++
    if (byHero) this.stats.heroKills++
    if (tower) tower.kills++
    const share = e.def.boss ? 1 : (e.horde ? .1 : 1) / (this.level.crowd ?? 1) / e.swell
    this.gainXp(e.def.bounty * XP_RATE * share * (byHero ? 1.6 : 1) * (e.kind === 'spiderling' ? .3 : 1))
    return pay
  }

  private tryRaise(e: Enemy) {
    for (const t of this.towers) {
      const s = t?.stats.soldiers
      if (!t || !s?.raise) continue
      if (dist2(t.rallyX, t.rallyZ, e.x, e.z) > (t.stats.range + 1) ** 2) continue
      if (this.units.filter(u => u.role === 'raised' && u.tower === t.id && !u.dead).length >= 6) continue
      if (this.rng() >= s.raise) continue
      const u = this.makeUnit('raised', 'skeleton', t.id, -1, e.x, e.z, { hp: s.hp * .7, dmg: s.dmg, armor: s.armor, interval: s.interval, speed: 2.4 })
      u.stats = s
      u.anchorX = e.x
      u.anchorZ = e.z
      u.leash = 2.8
      u.lifeT = 15
      u.tint = '#b58cff'
      this.emit({ t: 'fx', name: 'soul', x: e.x, z: e.z })
      return
    }
  }

  private gainXp(xp: number) {
    const h = this.hero
    h.xp = Math.min(heroXpFor(HERO_MAX_LEVEL), h.xp + xp * this.xpBoost)
    while (h.level < HERO_MAX_LEVEL && h.xp >= heroXpFor(h.level + 1)) {
      h.level++
      h.points++
      const s = heroStats(h.level, h.id)
      const u = h.unit
      const ratio = u.dead ? 1 : u.hp / u.maxHp
      u.maxHp = s.hp * this.vigor * this.heroPower
      u.dmg = [s.dmg[0] * this.heroPower, s.dmg[1] * this.heroPower]
      const bulk = this.heroArts?.bulk ?? 1
      if (bulk !== 1) { u.maxHp *= bulk; u.dmg = [u.dmg[0] * bulk, u.dmg[1] * bulk] }
      u.hp = u.maxHp * Math.min(1, ratio + .25)
      u.armor = s.armor
      this.emit({ t: 'heroLevel', level: h.level })
      if (h.level >= HERO_SKILLS.dragon.unlock && h.ranks.dragon === 0) {
        h.ranks = { ...h.ranks, dragon: 1 }
        this.emit({ t: 'unlock', skill: 'dragon' })
      }
    }
  }

  private releaseEnemy(e: Enemy) {
    if (e.blockUnit >= 0) {
      const u = this.unitById.get(e.blockUnit)
      if (u) u.engaged = u.engaged.filter(id => id !== e.id)
      e.blockUnit = -1
    }
    e.blockBarrier = -1
  }
  private release(u: Unit) {
    for (const id of u.engaged) {
      const e = this.enemyById.get(id)
      if (e && e.blockUnit === u.id) e.blockUnit = -1
    }
    u.engaged = []
    u.target = -1
  }

  // ------------------------------------------------------------- status helpers
  slow(e: Enemy, f: number, t: number) {
    if (this.firm(e)) return
    const resist = e.def.slowResist ?? (e.def.boss ? .5 : 0)
    const eff = 1 - (1 - f) * (1 - resist)
    e.slowF = e.slowT > 0 ? Math.min(e.slowF, eff) : eff
    e.slowT = Math.max(e.slowT, t)
  }
  stun(e: Enemy, t: number) {
    if ((e.def.boss && e.def.boss >= 2) || this.firm(e)) return
    if (e.trick) t *= this.tricks!.grip(e)
    e.stunT = Math.max(e.stunT, (e.def.boss ? t * .5 : t) / (1 + e.controlFatigue))
    if (e.stunT > 0) this.foil(e)
    if (e.combat && e.stunT > 0) this.commands.interrupt(e)
  }
  root(e: Enemy, t: number) {
    if (e.def.flying || e.def.boss || this.firm(e)) return
    if (e.trick) t *= this.tricks!.grip(e)
    e.rootT = Math.max(e.rootT, t / (1 + e.controlFatigue))
  }
  burn(e: Enemy, dps: number, t: number, boom: { dmg: number; r: number } | null, by?: TowerKind) {
    if (e.burnT <= 0 || dps >= e.burnDps) e.burnBy = by
    e.burnDps = e.burnT > 0 ? Math.max(e.burnDps, dps) : dps
    e.burnT = Math.max(e.burnT, t)
    if (boom) e.boom = boom
  }
  private pushBack(e: Enemy, d: number) {
    if (e.def.boss || this.firm(e)) return
    this.releaseEnemy(e)
    this.tricks?.shoved(e)
    // Full first displacement, then 50%, 25% ... so a pair of towers cannot reset a lane forever.
    if (!this.classicTowers) d *= .5 ** e.pushCount++
    e.dist = Math.max(0, e.dist - d)
    this.place(e)
  }

  // -------------------------------------------------------------------- hero
  private updateHero(dt: number) {
    const h = this.hero
    const u = h.unit
    for (const id of Object.keys(h.cds) as HeroSkillId[]) if (h.cds[id] > 0) h.cds[id] = Math.max(0, h.cds[id] - dt)
    if (h.dragonT > 0 && (u.dead || (h.dragonT -= dt) <= 0)) {
      h.dragonT = 0
      h.home = { x: u.x, z: u.z }
      this.emit({ t: 'dragon', action: 'end', x: u.x, z: u.z })
    }
    if (u.dead) {
      h.respawnT -= dt
      if (h.respawnT <= 0) {
        const gate = this.gate()
        u.dead = false
        u.hp = u.maxHp
        u.x = gate.x
        u.z = gate.z
        h.home = { x: gate.x, z: gate.z }
        h.order = null
        this.emit({ t: 'heroRespawn', x: u.x, z: u.z })
      }
      return
    }
    h.hurtT += dt
    if (h.hurtT > 3 && !u.engaged.length) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * .04 * dt)
    if (h.dragonT > 0) { this.updateDragon(dt); return }
    if (this.heroArts?.steer(dt)) return
    if (u.stunT > 0) { u.stunT -= dt; u.moving = false; return }
    u.attackAnim += dt
    // A wall order always keeps the hero walking to it.
    if (h.build && !h.order) h.order = { x: h.build.x, z: h.build.z }
    if (h.order) {
      const dx = h.order.x - u.x, dz = h.order.z - u.z
      const d = Math.hypot(dx, dz)
      if (h.build && Math.hypot(h.build.x - u.x, h.build.z - u.z) < 1.3) {
        u.moving = false
        h.buildT += dt
        if (h.buildT >= .8) {
          this.finishBarrier(h.build)
          h.build = null
          h.buildT = 0
          h.order = null
          h.home = { x: u.x, z: u.z }
        }
        return
      }
      const move = u.speed * dt * (this.heroArts?.stride ?? 1)
      if (d <= move) {
        u.x = h.order.x
        u.z = h.order.z
        if (!h.build) { h.order = null; h.home = { x: u.x, z: u.z } }
      } else {
        u.x += dx / d * move
        u.z += dz / d * move
        u.heading = Math.atan2(dx, dz)
      }
      u.moving = true
      return
    }
    u.moving = false
    if (this.wonder?.job) { this.wonder.work(dt); return }
    if (h.harvest >= 0 && this.updateHarvest(dt)) return
    if (this.unitCombat(u, dt, h.home.x, h.home.z)) return
    // Ranged attack: each hero's own shot (light spears, arrows, bolts or spells) reaches both air and ground units.
    h.rangedT -= dt
    const s = heroStats(h.level, h.id)
    // A bear throws nothing, and the ranger's volley has its own rhythm.
    if (h.rangedT <= 0 && !this.heroArts?.gale && !this.heroArts?.bear) {
      const target = this.nearestEnemy(u.x, u.z, s.rangedRange, true, true)
      if (target) {
        h.rangedT = s.rangedInterval / (this.rallyT > 0 ? this.rallyMul : 1)
        u.heading = Math.atan2(target.x - u.x, target.z - u.z)
        u.attackAnim = 0
        const shot = h.def.shot
        this.launchHoming(shot.style, null, u, null, u.x, 1.4, u.z, target, shot.style === 'arrow' ? 20 : 15,
          this.roll(u.dmg) * s.rangedMul * this.power, shot.type, 0)
      }
    }
    // Drift back home after a chase.
    const back = Math.hypot(h.home.x - u.x, h.home.z - u.z)
    if (back > .2 && !u.engaged.length && u.target < 0) this.walk(u, h.home.x, h.home.z, dt)
  }

  /** Chops the ordered node; returns true while the hero is busy with it. */
  private updateHarvest(dt: number) {
    const h = this.hero
    const u = h.unit
    const node = this.nodes[h.harvest]
    if (!node?.alive) { h.harvest = -1; return false }
    if (this.unitCombat(u, dt, h.home.x, h.home.z)) return true
    const d = Math.hypot(node.x - u.x, node.z - u.z)
    if (d > node.r + 1.05) { this.walk(u, h.home.x, h.home.z, dt); return true }
    u.moving = false
    u.heading = Math.atan2(node.x - u.x, node.z - u.z)
    h.chopT -= dt
    if (h.chopT > 0) return true
    h.chopT = .7
    u.attackAnim = 0
    node.hits--
    if (node.hits > 0) {
      this.emit({ t: 'chop', node: node.id, kind: node.kind, x: node.x, z: node.z })
      return true
    }
    node.alive = false
    // Before the first wave the hero may only gather a little, so nobody farms the map bare before the fight.
    const gold = this.wave === 0 ? Math.max(0, Math.min(node.gold, PREP_HARVEST_CAP - this.prepHarvest)) : node.gold
    if (this.wave === 0) this.prepHarvest += gold
    this.gold += gold
    this.stats.earned += gold
    this.emit({ t: 'harvest', node: node.id, kind: node.kind, gold, x: node.x, z: node.z })
    if (this.wave === 0 && this.prepHarvest >= PREP_HARVEST_CAP) this.emit({ t: 'harvestCap', cap: PREP_HARVEST_CAP })
    h.harvest = -1
    h.home = { x: u.x, z: u.z }
    return true
  }
  /** True while the hero has gathered all the gold allowed before the first wave. */
  harvestCapped() { return this.wave === 0 && this.prepHarvest >= PREP_HARVEST_CAP }

  /** Dragon form: flies over everything, cannot be held, and breathes fire on ground and air. */
  private updateDragon(dt: number) {
    const h = this.hero
    const u = h.unit
    u.stunT = 0
    u.attackAnim += dt
    if (u.engaged.length) this.release(u)
    if (h.order) {
      const dx = h.order.x - u.x, dz = h.order.z - u.z
      const d = Math.hypot(dx, dz)
      const move = u.speed * 1.55 * dt
      if (d <= move) { u.x = h.order.x; u.z = h.order.z; h.order = null; h.home = { x: u.x, z: u.z } }
      else { u.x += dx / d * move; u.z += dz / d * move; u.heading = Math.atan2(dx, dz) }
      u.moving = true
    } else u.moving = false
    h.fireT -= dt
    if (h.fireT > 0) return
    const target = this.nearestEnemy(u.x, u.z, 6.5, true, true)
    if (!target) return
    h.fireT = .55
    if (!h.order) u.heading = Math.atan2(target.x - u.x, target.z - u.z)
    u.attackAnim = 0
    const dmg = this.roll(u.dmg) * dragonPower(h.ranks.dragon) * this.power
    this.launchHoming('dragon', null, u, null, u.x, 2.9, u.z, target, 17, dmg, 'magic', 0)
  }

  private finishBarrier(build: { kind: BarrierKind; x: number; z: number; paid: number }) {
    const def = BARRIERS[build.kind]
    if (this.barrierCount() >= MAX_BARRIERS) { this.gold += build.paid; return }
    const barrier = this.raise(build.kind, build.x, build.z, def.hp * (build.kind === 'spikes' ? 1 : this.vigor))
    if (build.kind === 'spikes') barrier.charges = def.hp
    this.emit({ t: 'barrier', kind: build.kind, x: barrier.x, z: barrier.z })
  }
  private raise(kind: BarrierKind, x: number, z: number, hp: number, life = Infinity): Barrier {
    const def = BARRIERS[kind]
    let best = { path: 0, along: 0, away: Infinity }
    const block = this.paths.map((path, p) => {
      const hit = projectOnPath(path, x, z)
      if (this.live[p] && hit.away < best.away) best = { path: p, ...hit }
      return hit.away <= ROAD_HALF + .6 ? hit.along : null
    })
    const s = samplePath(this.paths[best.path], best.along, this.tmp)
    const rot = Math.atan2(s.dx, s.dz)
    const barrier: Barrier = {
      id: this.id(), kind, x: s.x, z: s.z, rot, hp, maxHp: hp, armor: def.armor, charges: 0, tickT: 0, block,
      cds: (def.turrets ?? []).map((_, i) => .4 + i * .2), aims: (def.turrets ?? []).map(() => rot + Math.PI), wonder: undefined, lifeT: life, life,
    }
    this.barriers.push(barrier)
    return barrier
  }
  /** What a wonder laid across the road is out of the way again. */
  private clearRoad(b: Barrier) {
    this.barriers = this.barriers.filter(o => o !== b)
    for (const e of this.enemies) if (e.blockBarrier === b.id) e.blockBarrier = -1
    if (b.wonder === 'stele') this.emit({ t: 'barrierBreak', x: b.x, z: b.z, kind: b.kind })
    else this.emit({ t: 'wonder', on: 'open', what: b.wonder!, x: b.x, z: b.z })
  }
  /** Everything the map's wonder can have the battle do. */
  private wonderHands(): WonderHands {
    return {
      emit: event => this.emit(event),
      later: (t, run) => this.later(t, run),
      road: (path, d) => samplePath(this.paths[path], d, { x: 0, z: 0, dx: 0, dz: 1 }),
      length: path => this.paths[path].length,
      walk: to => this.moveHero(to.x, to.z),
      crush: (e, amount) => {
        if (e.dead || amount <= 0 || this.tricks?.absent(e)) return
        e.hp -= amount
        if (e.rival) this.arts.wear(e)
        if (e.duel) this.duels.damage(e, amount)
        if (e.combat?.cast && (e.hp <= 0 || amount >= e.maxHp * .12)) this.commands.interrupt(e)
        if (amount > 1) { e.flash = .1; e.hurtT = 0 }
        if (e.hp <= 0) this.kill(e, null, false)
      },
      shove: (e, d) => {
        if (e.dead || e.def.boss || this.firm(e)) return
        this.releaseEnemy(e)
        this.tricks?.shoved(e)
        e.dist = Math.max(0, e.dist - d)
        this.place(e)
      },
      sendBack: e => {
        this.releaseEnemy(e)
        if (!this.live[e.path]) e.path = this.lane[e.path] ?? e.path
        e.dist = 0
        e.stunT = Math.max(e.stunT, .6)
        this.place(e)
      },
      stun: (e, t) => this.stun(e, t),
      turn: (e, t, pace) => {
        this.releaseEnemy(e)
        e.turnT = t
        e.turnV = pace
      },
      slow: (e, f, t) => this.slow(e, f, t),
      root: (e, t) => this.root(e, t),
      slips: e => this.slips(e),
      firm: e => this.firm(e),
      bathes: (e, dt) => !!e.rival && this.arts.bathe(e, dt),
      bare: t => this.arts.bare(t),
      block: (what, kind, at, life) => {
        const b = this.raise(kind, at.x, at.z, what === 'rampart' ? BARRIERS[kind].hp * this.vigor : 1e9, life)
        b.wonder = what
        return b
      },
      unblock: b => this.clearRoad(b),
      squad: (at, i, d) => {
        const a = i / d.n * Math.PI * 2, r = d.n > 1 ? .75 : 0, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r
        const u = this.makeUnit('militia', d.model, -1, i, x, z, {
          hp: d.hp * this.vigor, dmg: [d.dmg[0] * this.power, d.dmg[1] * this.power], armor: d.armor ?? 0, interval: 1.1, speed: 2.6,
        })
        u.leash = 3.4
        u.lifeT = d.life
        u.tint = d.tint
        u.scale = d.scale ?? 1
        u.capacity = d.hold ?? 1
      },
      spawn: (kind, at, i) => {
        const e = this.spawnEnemy(kind, at.path, Math.max(0, at.along - Math.floor(i / 3) * .8), (i % 3 - 1) * .7)
        e.stunT = .6
      },
      guard: (pad, tower, level, spec, ranks) => {
        this.padState[pad] = 'open'
        this.emit({ t: 'pad', action: 'rise', pad, refund: 0 })
        const t = this.placeTower(pad, tower, true)
        t.level = level
        t.spec = spec
        t.ranks = { ...ranks }
        this.refreshTower(t)
      },
      dismiss: pad => {
        const t = this.towers[pad]
        if (t) {
          // Nobody sold it: what the player put into a reflection comes back when it fades.
          this.gold += t.paid
          this.dismantle(t)
        }
        this.padJams[pad] = null
        this.padState[pad] = 'hidden'
      },
      echo: at => this.echo(at),
      lastSkill: () => this.lastSkill,
    }
  }
  /** Everything the skills only one hero has can do in the battle. */
  private artHands(): ArtHands {
    const { width, height } = this.level.map
    return {
      emit: event => this.emit(event),
      later: (t, run) => this.later(t, run),
      road: (path, d) => samplePath(this.paths[path], d, { x: 0, z: 0, dx: 0, dz: 1 }),
      length: path => this.paths[path].length,
      roadAt: (x, z) => this.roadSpot(x, z),
      within: (x, z) => {
        const ox = Math.max(.5, Math.min(width - .5, x))
        return { x: ox, z: Math.max(.5, this.reachAt(ox) + .1, Math.min(height - .5, z)) }
      },
      power: () => this.power * this.heroPower,
      aim: () => this.power,
      vigor: this.vigor,
      roll: range => this.roll(range),
      share: caught => this.spread(caught),
      freeFoe: e => this.releaseEnemy(e),
      freeUnit: u => this.release(u),
      leave: () => { this.hero.harvest = -1; this.hero.order = null; this.wonder?.drop() },
      shove: (e, d) => {
        if (e.dead || e.def.boss || this.firm(e)) return
        this.tricks?.shoved(e)
        this.send(e, d)
      },
      send: (e, d) => this.send(e, d),
      fling: (e, aside, t) => this.evade!.fling(e, aside, t),
      wound: (e, amount) => {
        if (e.dead || amount <= 0 || this.tricks!.absent(e)) return
        e.hp -= amount
        if (e.rival) this.arts.wear(e)
        if (e.duel) this.duels.damage(e, amount)
        if (e.combat?.cast && (e.hp <= 0 || amount >= e.maxHp * .12)) this.commands.interrupt(e)
        if (amount > 1) { e.flash = .1; e.hurtT = 0 }
        if (e.hp <= 0) this.kill(e, null, true)
      },
      claim: e => {
        e.dead = true
        this.releaseEnemy(e)
        this.tricks!.parted(e)
        this.reward(e, null, true)
      },
      slips: e => this.slips(e),
      firm: e => this.firm(e),
      unearth: e => { if (e.rival) this.arts.unearth(e) },
      recruit: ({ def, kind, dmgMul }, x, z, hp, life, tint) => {
        const u = this.makeUnit('militia', 'skeleton', -1, 0, x, z, {
          hp, dmg: [Math.max(3, def.dmg[0]) * dmgMul * 1.3, Math.max(5, def.dmg[1]) * dmgMul * 1.3], armor: def.armor, interval: def.interval, speed: Math.max(1.5, def.speed * 1.25),
        })
        u.leash = 3.6
        u.lifeT = life
        u.tint = tint
        u.scale = def.scale
        u.guise = kind
        u.summoned = true
        return u
      },
      shoot: (target, dmg) => {
        const u = this.hero.unit, { shot } = this.hero.def
        this.launchHoming(shot.style, null, u, null, u.x, 1.4, u.z, target, shot.style === 'arrow' ? 20 : 15, dmg, shot.type, 0)
      },
      nearest: (x, z, range, filter) => this.nearestEnemy(x, z, range, true, true, filter),
      wall: (at, r) => {
        const block = this.paths.map((path, p) => {
          const i = this.live[p] ? path.pts.findIndex(q => dist2(q.x, q.z, at.x, at.z) <= r * r) : -1
          return i < 0 ? null : path.cum[i] + .75
        })
        const b: Barrier = { id: this.id(), kind: 'barricade', x: at.x, z: at.z, rot: 0, hp: 1e9, maxHp: 1e9, armor: 0, charges: 0, tickT: 0, block, cds: [], aims: [],
          wonder: 'oath', lifeT: Infinity, life: Infinity, room: 0 }
        this.barriers.push(b)
        return b
      },
      unwall: b => {
        this.barriers = this.barriers.filter(o => o !== b)
        for (const e of this.enemies) if (e.blockBarrier === b.id) e.blockBarrier = -1
      },
      warn: (x, z, r, delay) => this.evade!.warn(x, z, r, delay),
    }
  }
  /** Everything the newcomers' tricks can do in the battle. */
  private trickHands(): TrickHands {
    return {
      emit: event => this.emit(event),
      later: (t, run) => this.later(t, run),
      length: path => this.paths[path].length,
      spawn: (kind, path, dist, lateral, host) => this.spawnEnemy(kind, path, dist, lateral, false, host),
      place: e => this.place(e),
      release: e => this.releaseEnemy(e),
      loosen: u => this.release(u),
      hurtUnit: (u, dmg) => this.hurtUnit(u, dmg, null),
      harm: (e, dmg, tower, byHero) => {
        if (e.dead || dmg <= 0) return
        e.hp -= dmg
        if (e.rival) this.arts.wear(e)
        if (e.duel) this.duels.damage(e, dmg)
        if (dmg > 1) { e.flash = .1; e.hurtT = 0 }
        if (tower) tower.damage += dmg
        if (e.hp <= 0) this.kill(e, tower, byHero)
      },
      fall: e => this.kill(e, null, false),
      vanish: e => { e.dead = true; this.releaseEnemy(e) },
      gold: (n, won) => {
        this.gold += n
        if (won) this.stats.earned += n
      },
      slab: (e, t) => { this.raise('stonewall', e.x, e.z, 1e9, t).wonder = 'stele' },
      grounded: e => this.heroArts!.fallen.has(e.id),
    }
  }
  /** Back up its road, however often it has been there. */
  private send(e: Enemy, d: number) {
    this.releaseEnemy(e)
    e.dist = Math.max(0, e.dist - d)
    this.place(e)
  }
  /** The hero's last skill once more where the wonder wants it, for nothing and without a rest. It is no command of the player's, so
   * a saved battle must not record it as one. What goes out from the hero goes out from there; the hero stays where it is. */
  private echo(at: Place) {
    const id = this.lastSkill, u = this.hero.unit
    if (!id || u.dead) return false
    const { kind } = HERO_SKILLS[id].effect, { x, z, heading } = u, { dx, dz } = samplePath(this.paths[at.path], at.along, this.tmp)
    if (kind === 'nova' || kind === 'chain' || kind === 'line') { u.x = at.x; u.z = at.z }
    // A shot that pierces flies up the road, towards those who come.
    const up = kind === 'line' ? 3 : 0
    const cast = (kind !== 'chain' || !!this.nearestEnemy(u.x, u.z, 7, true, true)) && this.unleash(id, at.x - dx * up, at.z - dz * up)
    u.x = x
    u.z = z
    u.heading = heading
    return cast
  }
  /** Speed of everything the towers and soldiers do: a rally and whatever the map's wonder adds. */
  private get pace() { return (this.rallyT > 0 ? this.rallyMul : 1) * (this.wonder ? this.wonder.haste : 1) }
  private breakBarrier(b: Barrier) {
    this.barriers = this.barriers.filter(o => o !== b)
    for (const e of this.enemies) if (e.blockBarrier === b.id) e.blockBarrier = -1
    this.emit({ t: 'barrierBreak', x: b.x, z: b.z, kind: b.kind })
  }

  // ------------------------------------------------------------------- units
  private makeUnit(role: UnitRole, model: SoldierModel | 'hero', tower: number, slot: number, x: number, z: number,
    s: { hp: number; dmg: [number, number]; armor: number; interval: number; speed: number }): Unit {
    const u: Unit = {
      id: this.id(), role, model, tower, slot, x, z, heading: 0, hp: s.hp, maxHp: s.hp, dmg: [...s.dmg] as [number, number],
      armor: s.armor, interval: s.interval, speed: s.speed, attackT: .3, attackAnim: 9, stats: null,
      anchorX: x, anchorZ: z, leash: 2.8, capacity: 1, engaged: [], target: -1, dead: false, respawnT: 0, stunT: 0,
      lifeT: Infinity, chargeT: 0, stompT: 3, moving: false, scale: 1,
    }
    this.units.push(u)
    this.unitById.set(u.id, u)
    return u
  }
  private removeUnit(id: number) {
    const u = this.unitById.get(id)
    if (!u) return
    this.release(u)
    this.unitById.delete(id)
    this.units = this.units.filter(o => o !== u)
  }
  private unitDies(u: Unit) {
    if (u.dead || this.heroArts?.saves(u)) return
    u.dead = true
    u.hp = 0
    this.release(u)
    this.emit({ t: 'unitDeath', x: u.x, z: u.z, role: u.role })
    if (u.stats?.deathNova && u.role !== 'hero') {
      const nova = u.stats.deathNova
      const owner = !this.classicTowers ? this.towerById(u.tower) : null
      const r = owner ? this.foldedRadius(u.x, u.z, nova.r) : nova.r
      for (const e of this.enemies) {
        if (e.dead || (!this.classicTowers && e.def.flying) || dist2(e.x, e.z, u.x, u.z) > r * r) continue
        this.damage(e, nova.dmg, 'magic', owner, 0, false, true)
      }
      this.emit({ t: 'fx', name: 'darkblast', x: u.x, z: u.z, r })
    }
    if (u.role === 'hero') {
      this.hero.respawnT = Math.max(6, heroStats(this.hero.level, this.hero.id).respawn - Math.min(12, this.hero.level) * .4)
      this.hero.order = null
      this.cancelBuild()
      this.wonder?.drop()
      this.emit({ t: 'heroDeath', x: u.x, z: u.z })
    } else if (u.role === 'soldier' || u.role === 'special') {
      u.respawnT = u.stats?.respawn ?? 10
      if (u.role === 'special') u.respawnT *= 1.6
    }
  }

  private defaultRally(p: Point, range: number): Point {
    let best: { x: number; z: number; d: number } | null = null
    for (const [i, path] of this.paths.entries()) {
      if (!this.live[i]) continue
      const hit = projectOnPath(path, p.x, p.z)
      if (hit.away > range) continue
      const s = samplePath(path, hit.along, this.tmp)
      if (!best || hit.away < best.d) best = { x: s.x, z: s.z, d: hit.away }
    }
    return best ? { x: best.x, z: best.z } : { x: p.x, z: p.z + 1.5 }
  }
  private placeAnchor(u: Unit, tower: Tower) {
    const count = Math.max(1, tower.units.length)
    const a = (u.slot / count) * Math.PI * 2 + .4
    const r = u.role === 'special' ? 0 : .75
    u.anchorX = tower.rallyX + Math.cos(a) * r
    u.anchorZ = tower.rallyZ + Math.sin(a) * r
  }

  /** Re-resolves stats after any purchase and keeps the soldier roster in sync. */
  private refreshTower(tower: Tower) {
    const old = tower.stats
    tower.stats = applyTech(tower.kind, computeTowerStats(tower.kind, tower.level, tower.spec, tower.ranks, this.classicTowers), this.tech)
    const actives = tower.stats.actives
    tower.activeT = actives.map((a, i) => (old.actives[i] && tower.activeT[i] !== undefined ? tower.activeT[i] : a.cd * .4))
    const s = tower.stats.soldiers
    if (!s) return
    const wanted = s.count + (s.special ? 1 : 0)
    const door = { x: tower.x, z: tower.z + 1 }
    while (tower.units.length < wanted) {
      const slot = tower.units.length
      const special = s.special && slot === s.count
      const u = this.makeUnit(special ? 'special' : 'soldier', special ? s.special!.model : s.model, tower.id, slot, door.x, door.z,
        { hp: 1, dmg: [1, 1], armor: 0, interval: 1, speed: 2.4 })
      tower.units.push(u.id)
    }
    // The special unit always occupies the last slot.
    tower.units.forEach((id, slot) => {
      const u = this.unitById.get(id)
      if (!u) return
      const special = !!s.special && slot === wanted - 1
      u.role = special ? 'special' : 'soldier'
      u.slot = slot
      u.stats = s
      const maxHp = special ? s.special!.hp : s.hp
      const ratio = u.dead ? 1 : u.hp / u.maxHp
      u.model = special ? s.special!.model : s.model
      u.maxHp = maxHp
      u.hp = u.dead ? maxHp : Math.max(1, maxHp * ratio)
      u.dmg = special ? [...s.special!.dmg] as [number, number] : [...s.dmg] as [number, number]
      u.armor = special ? s.special!.armor : s.armor
      u.interval = s.interval
      u.speed = s.model === 'cavalry' ? 3.6 : special && s.special!.model === 'treant' ? 1.8 : s.model === 'elf' ? 2.8 : 2.4
      u.capacity = special ? 2 : 1 + (s.multiBlock ?? 0)
      u.leash = 2.8
      u.scale = special ? (s.special!.model === 'skeleton' ? 1.9 : 1.15) : s.scale ?? 1
      u.tint = special ? undefined : s.tint
      this.placeAnchor(u, tower)
    })
  }

  private nearestEnemy(x: number, z: number, range: number, air: boolean, ground: boolean, filter?: (e: Enemy) => boolean) {
    let best: Enemy | null = null, bestD = range * range
    for (const e of this.enemies) {
      if (e.dead || this.unseen(e, x, z) || (e.def.flying ? !air : !ground)) continue
      if (filter && !filter(e)) continue
      const d = dist2(e.x, e.z, x, z)
      if (d <= bestD) { best = e; bestD = d }
    }
    return best
  }

  /** How far towards the far edge anyone can walk at x: the foot of a mountainside or the shore of the sea. */
  private reachAt(x: number) {
    const reach = this.level.map.reach
    return reach ? edgeAt(reach, x) : -Infinity
  }
  private walk(u: Unit, x: number, z: number, dt: number) {
    const dx = x - u.x, dz = z - u.z
    const d = Math.hypot(dx, dz)
    if (d < .05) { u.moving = false; return true }
    const move = u.speed * dt
    if (d <= move) { u.x = x; u.z = z } else { u.x += dx / d * move; u.z += dz / d * move }
    // Walkers slide along the foot of a mountainside or the water's edge rather than climb or wade in.
    const limit = this.reachAt(u.x)
    if (u.z < limit) u.z = limit
    u.heading = Math.atan2(dx, dz)
    u.moving = true
    return d <= move
  }

  /** Shared melee logic for soldiers, militia and the hero. Returns true when busy. */
  private unitCombat(u: Unit, dt: number, cx: number, cz: number): boolean {
    u.engaged = u.engaged.filter(id => { const e = this.enemyById.get(id); return !!e && !e.dead && e.blockUnit === u.id })
    // The hero and those who follow a skill hold as many as they have hands for, too.
    const reinforce = !this.classicTowers && (u.tower >= 0 || !!this.level.veterans)
    let target = u.engaged.length ? this.enemyById.get(u.engaged[0]) : undefined
    if (reinforce && target) u.target = target.id
    if (!target && u.target >= 0) {
      const t = this.enemyById.get(u.target)
      if (t && !t.dead && !this.slips(t) && dist2(t.x, t.z, cx, cz) <= (u.leash + 1.2) ** 2) target = t
      else u.target = -1
    }
    // A helper may keep striking a friend's target, but should peel off to stop a new arrival.
    const helping = reinforce && !u.engaged.length && target && (target.blockUnit >= 0 || target.blockBarrier >= 0 || target.chargeT > 0)
    if (!target || (helping && this.enemies.length > 1)) {
      // Intercept the most advanced enemy nobody holds yet, else help a friend.
      const leash2 = u.leash * u.leash
      let free: Enemy | null = null, freeScore = -Infinity, assist: Enemy | null = null, assistD = Infinity
      for (const e of this.enemies) {
        if (e.dead || e.def.flying || e.def.ethereal || this.slips(e)) continue
        if (dist2(e.x, e.z, cx, cz) > leash2) continue
        if (e.blockUnit < 0 && e.blockBarrier < 0 && e.turnT <= 0 && (!reinforce || e.chargeT <= 0)) {
          const score = e.dist / this.paths[e.path].length - Math.sqrt(dist2(e.x, e.z, u.x, u.z)) * .01
          if (score > freeScore) { free = e; freeScore = score }
        } else if (!target) {
          const d = dist2(e.x, e.z, u.x, u.z)
          if (d < assistD) { assist = e; assistD = d }
        }
      }
      target = free ?? target ?? assist ?? undefined
      if (target) u.target = target.id
    }
    if (!target) {
      // Ranged soldiers shoot at anything in reach when nothing needs blocking.
      const ranged = u.stats?.ranged
      if (ranged && u.role !== 'hero') {
        u.attackT -= dt * (u.tower >= 0 ? this.pace : this.rallyT > 0 ? this.rallyMul : 1)
        const t = this.nearestEnemy(u.x, u.z, ranged.range, ranged.air, true)
        if (t) {
          u.heading = Math.atan2(t.x - u.x, t.z - u.z)
          if (u.attackT <= 0) {
            u.attackT = u.interval
            u.attackAnim = 0
            const dmg = this.roll(u.dmg) * ranged.dmgMul * (this.wonder ? this.wonder.might : 1)
            this.launchHoming(ranged.type === 'magic' ? 'boneBolt' : 'elfArrow', null, u, null, u.x, .9, u.z, t, 14, dmg, ranged.type, 0)
          }
          return true
        }
      }
      return false
    }
    const reach = .62 + target.def.scale * .3
    const d = Math.sqrt(dist2(target.x, target.z, u.x, u.z))
    const holds = target.blockUnit === u.id
    if (!holds && target.blockUnit < 0 && target.blockBarrier < 0 && target.chargeT <= 0 && target.turnT <= 0 && u.engaged.length < u.capacity && d < reach + .35) {
      if (this.passes(target, u)) { u.target = -1; return true }
      target.blockUnit = u.id
      u.engaged.push(target.id)
    }
    // Extra slots pin nearby foes without granting extra attacks or abandoning the first opponent.
    if (reinforce && u.engaged.length && u.engaged.length < u.capacity && u.engaged.length < this.enemies.length) {
      const leash2 = u.leash * u.leash
      for (const e of this.enemies) {
        if (e.dead || e.blockUnit >= 0 || e.blockBarrier >= 0 || e.chargeT > 0 || e.turnT > 0 || e.def.flying || e.def.ethereal || this.slips(e)) continue
        const intercept = .62 + e.def.scale * .3 + .35
        if (dist2(e.x, e.z, u.x, u.z) >= intercept * intercept || dist2(e.x, e.z, cx, cz) > leash2) continue
        if (this.passes(e, u)) continue
        e.blockUnit = u.id
        u.engaged.push(e.id)
        if (u.engaged.length === u.capacity) break
      }
    }
    if (d > reach) {
      const k = (d - reach * .9) / d
      this.walk(u, u.x + (target.x - u.x) * k, u.z + (target.z - u.z) * k, dt)
      return true
    }
    u.moving = false
    u.heading = Math.atan2(target.x - u.x, target.z - u.z)
    u.attackT -= dt * (u.tower >= 0 ? this.pace * this.zeal(u) : this.rallyT > 0 ? this.rallyMul : 1)
    if (u.attackT <= 0) {
      u.attackT = u.interval
      u.attackAnim = 0
      this.unitStrike(u, target)
    }
    return true
  }

  /** How much faster a soldier strikes after a war order. */
  private zeal(u: Unit) {
    if (!this.drums) return 1
    const tower = this.towerById(u.tower)
    return tower && tower.buffT > 0 ? tower.buffSpeed : 1
  }
  private unitStrike(u: Unit, target: Enemy) {
    const s = u.stats
    const hero = u.role === 'hero'
    const source = u.tower >= 0 ? this.towerById(u.tower) : undefined
    this.maker = source?.kind
    if (this.tricks) this.tricks.from = u
    let dmg = this.roll(u.dmg) * (hero ? this.power : 1)
    if (this.wonder && u.tower >= 0) dmg *= this.wonder.might
    const fit = this.fit(source, target)
    if (fit !== 1) dmg *= fit
    if (s?.crit && this.rng() < s.crit.chance) dmg *= s.crit.mult
    if (s?.charge && u.chargeT <= 0) {
      dmg *= s.charge.mult
      u.chargeT = s.charge.cd
      this.emit({ t: 'fx', name: 'slash', x: target.x, z: target.z, r: s.charge.line ?? 1 })
      if (s.charge.line) {
        const line = s.charge.line
        for (const e of this.enemies) {
          if (e !== target && !e.dead && !e.def.flying && dist2(e.x, e.z, target.x, target.z) <= line * line) this.damage(e, dmg * .6, 'physical', null, 0)
        }
      }
    }
    const dealt = this.damage(target, dmg, 'physical', null, 0, hero || !!u.summoned)
    if (s?.magicAdd) this.damage(target, s.magicAdd * fit, 'magic', null, 0)
    if (s?.lifesteal) u.hp = Math.min(u.maxHp, u.hp + dealt * s.lifesteal)
    if (s?.cleave) {
      for (const e of this.enemies) {
        if (e !== target && !e.dead && !e.def.flying && dist2(e.x, e.z, target.x, target.z) <= s.cleave.r * s.cleave.r) {
          this.damage(e, dmg * s.cleave.frac, 'physical', null, 0)
        }
      }
    }
    this.maker = undefined
    if (this.tricks) {
      this.tricks.from = null
      this.tricks.prick(target, u, dmg)
    }
    if (s?.root && !target.dead && (!s.root.chance || this.rng() < s.root.chance)) this.root(target, s.root.t)
    this.emit({ t: 'melee', x: target.x, z: target.z, hero, towerKind: source?.kind, towerLevel: visualRank(source), id: target.id })
  }

  private updateUnits(dt: number) {
    for (const u of this.units) {
      if (u.role === 'hero') continue
      if (u.dead) {
        if (u.role === 'soldier' || u.role === 'special') {
          u.respawnT -= dt
          const tower = this.towerById(u.tower)
          if (u.respawnT <= 0 && tower && tower.disabledT <= 0 && !this.jammed(tower)) {
            u.dead = false
            u.hp = u.maxHp
            u.x = tower.x
            u.z = tower.z + 1
            u.stunT = 0
          }
        }
        continue
      }
      if (u.lifeT !== Infinity) {
        u.lifeT -= dt
        if (u.lifeT <= 0) { u.dead = true; this.release(u); this.emit({ t: 'fx', name: 'poof', x: u.x, z: u.z }); continue }
      }
      u.attackAnim += dt
      if (u.chargeT > 0) u.chargeT -= dt
      if (u.stunT > 0) { u.stunT -= dt; u.moving = false; continue }
      const s = u.stats
      const tower = u.tower >= 0 ? this.towerById(u.tower) : null
      if (s?.regen && !u.engaged.length) u.hp = Math.min(u.maxHp, u.hp + s.regen * dt)
      if (u.role === 'special' && s?.special?.stomp) {
        u.stompT -= dt
        if (u.stompT <= 0) {
          const st = s.special.stomp
          const r = this.foldedRadius(u.x, u.z, st.r)
          const hit = this.enemies.filter(e => !e.dead && !e.def.flying && dist2(e.x, e.z, u.x, u.z) <= r * r)
          if (hit.length) {
            for (const e of hit) { this.stun(e, st.stun); this.damage(e, u.dmg[1], 'physical', this.classicTowers ? null : tower, 0, false, true) }
            this.emit({ t: 'fx', name: 'quake', x: u.x, z: u.z, r })
            u.stompT = st.cd
          } else u.stompT = .5
        }
      }
      const cx = u.role === 'soldier' || u.role === 'special' ? tower?.rallyX ?? u.anchorX : u.anchorX
      const cz = u.role === 'soldier' || u.role === 'special' ? tower?.rallyZ ?? u.anchorZ : u.anchorZ
      if (this.unitCombat(u, dt, cx, cz)) continue
      this.walk(u, u.anchorX, u.anchorZ, dt)
    }
    // Temporary units leave once they are gone.
    if (this.units.some(u => u.dead && (u.role === 'militia' || u.role === 'raised'))) {
      for (const u of this.units) if (u.dead && (u.role === 'militia' || u.role === 'raised')) this.unitById.delete(u.id)
      this.units = this.units.filter(u => !(u.dead && (u.role === 'militia' || u.role === 'raised')))
    }
  }

  // ------------------------------------------------------------------ towers
  private canHit(stats: TowerStats, e: Enemy) {
    return e.def.flying ? stats.targets !== 'ground' : stats.targets !== 'air'
  }
  /** Enemies in range ordered by how close they are to the castle. */
  inRange(tower: Tower, range = tower.stats.range, filter?: (e: Enemy) => boolean) {
    if (tower.dimT > 0) range *= tower.dimF
    const r2 = range * range
    const list: Enemy[] = []
    for (const e of this.enemies) {
      if (e.dead || this.unseen(e, tower.x, tower.z) || !this.canHit(tower.stats, e) || dist2(e.x, e.z, tower.x, tower.z) > r2) continue
      if (filter && !filter(e)) continue
      list.push(e)
    }
    // Those the tower can hardly hurt come last.
    const last = new Set(this.level.rivals ? list.filter(e => this.futile(e, tower)) : [])
    list.sort((a, b) => Number(last.has(a)) - Number(last.has(b)) || (this.paths[a.path].length - a.dist) - (this.paths[b.path].length - b.dist))
    return list
  }
  /** Whether this foe turns aside most of what the tower throws at it, as things stand. */
  private futile(e: Enemy, tower: Tower) { return (!!e.rival && this.arts.futile(e, tower)) || (!!e.trick && this.tricks!.futile(e, tower)) }
  private first(tower: Tower) {
    const s = tower.stats
    const range = tower.dimT > 0 ? s.range * tower.dimF : s.range, r2 = range * range
    let best: Enemy | null = null, bestRemain = Infinity
    let preferred: Enemy | null = null, preferredRemain = Infinity
    let spared: Enemy | null = null, sparedRemain = Infinity
    const mage = !this.classicTowers && tower.kind === 'mage'
    const rockets = !this.classicTowers && tower.kind === 'rocket'
    for (const e of this.enemies) {
      if (e.dead || this.unseen(e, tower.x, tower.z) || !this.canHit(s, e) || dist2(e.x, e.z, tower.x, tower.z) > r2) continue
      const remain = this.paths[e.path].length - e.dist
      // Rivals trained against this tower are left to the others, as long as there is anyone else to shoot at.
      if (this.futile(e, tower)) {
        if (remain < sparedRemain) { spared = e; sparedRemain = remain }
        continue
      }
      if (remain < bestRemain) { best = e; bestRemain = remain }
      if (remain < preferredRemain && ((rockets && e.def.flying)
        || (mage && e.def.mr < .35 && (e.def.armor >= .3 || e.def.hp >= 180)))) {
        preferred = e
        preferredRemain = remain
      }
    }
    // Prioritize a counter near the front of the column without abandoning the gate.
    if (best && bestRemain > 3 && !best.def.boss && this.escorts.size && (tower.kind==='mage' || tower.kind==='archer')) {
      let lead = bestRemain + 3
      for (const e of this.escorts) {
        if (e.dead || (tower.kind==='mage' ? !e.def.absorb || e.reserve<=0 : !e.def.ward)) continue
        const distance = this.paths[e.path].length - e.dist
        if (distance < lead && dist2(e.x,e.z,tower.x,tower.z) <= r2 && this.canHit(s,e)) {
          preferred = e
          preferredRemain = distance
          lead = distance
        }
      }
    }
    if (preferred && bestRemain > 3 && !best?.def.boss && (rockets || preferredRemain <= bestRemain + 3)) return preferred
    return best ?? spared
  }

  // One gate archer. The keep never gains a tower slot, splash, workshop bonuses or free lives.
  private updateCastle(dt: number) {
    const tier = CASTLE_TIERS[this.castleLevel - 1]
    this.castleShotT += dt
    if (this.castleShotT < tier.interval) return
    const gate = this.level.map.castle
    let target: Enemy | undefined, remaining = Infinity
    for (const e of this.enemies) {
      if (e.dead || e.veiled || (e.fogT > 0 && this.tricks!.hidden(e, gate.x, gate.z)) || dist2(e.x, e.z, gate.x, gate.z) > tier.range ** 2) continue
      const distance = this.paths[e.path].length - e.dist
      if (distance < remaining) { target = e; remaining = distance }
    }
    if (!target) return
    const { x, y, z } = castleAim(this.level.map.scene.castle)
    this.castleAimAngle = Math.atan2(target.x - x, target.z - z)
    this.castleShotT = 0
    this.launchHoming('elfArrow', null, null, null, x, y, z, target, 24, tier.damage, 'physical', 0)
    this.emit({ t: 'shot', style: 'arrow', x, y, z, tx: target.x, ty: target.y, tz: target.z, color:'#ffde82' })
  }

  private updateTowers(dt: number) {
    for (const tower of this.towers) {
      if (!tower) continue
      tower.fireAnim += dt
      if (tower.zoneCd > 0) tower.zoneCd -= dt
      if (tower.disabledT > 0) tower.disabledT -= dt
      if (tower.hushT > 0) tower.hushT -= dt
      if (tower.dimT > 0) tower.dimT -= dt
      if (tower.buildT > 0) { tower.buildT -= dt; continue }
      if (tower.ice > 0) {
        tower.target = -1
        if ((tower.meltT += dt) >= ICE_MELT) {
          tower.meltT = 0
          tower.ice--
          this.emit({ t: 'chip', mode: 'ice', pad: tower.pad, left: tower.ice })
          if (tower.ice <= 0) this.thaw(tower)
        }
        continue
      }
      if (this.padJams[tower.pad]) { tower.target = -1; continue }
      const s = tower.stats
      if (s.balloons) { this.crewBalloons(tower, s, dt); continue }
      if (s.runners) { this.sendRunners(tower, s, dt); continue }
      if (s.soldiers) {
        if (this.drums && tower.buffT > 0) tower.buffT -= dt
        if (s.auraHeal) {
          const r2 = s.auraHeal.r * s.auraHeal.r
          for (const u of this.units) if (!u.dead && dist2(u.x, u.z, tower.rallyX, tower.rallyZ) <= r2) u.hp = Math.min(u.maxHp, u.hp + s.auraHeal.hps * dt)
        }
        if (s.soldiers.heal && (tower.healT -= dt) <= 0) {
          let worst: Unit | null = null
          for (const id of tower.units) {
            const u = this.unitById.get(id)
            if (u && !u.dead && u.hp < u.maxHp * .9 && (!worst || u.hp / u.maxHp < worst.hp / worst.maxHp)) worst = u
          }
          if (worst) {
            worst.hp = Math.min(worst.maxHp, worst.hp + s.soldiers.heal.amount)
            this.emit({ t: 'fx', name: 'heal', x: worst.x, z: worst.z })
            tower.healT = s.soldiers.heal.cd
          } else tower.healT = .5
        }
        continue
      }
      if (tower.disabledT > 0) continue
      if (tower.buffT > 0) tower.buffT -= dt
      const rate = (tower.buffT > 0 ? tower.buffSpeed : 1) * this.pace * (tower.hushT > 0 ? tower.hushF : 1)
      if (s.auraSlow || s.auraDps) {
        const r = s.auraDps ? s.auraDps.r : s.range
        for (const e of this.enemies) {
          if (e.dead) continue
          const d = dist2(e.x, e.z, tower.x, tower.z)
          if (s.auraSlow && d <= s.range * s.range && !e.veiled) e.aura = Math.min(e.aura, 1 - (1 - s.auraSlow) * (e.def.boss ? .5 : 1) * (e.host ? this.force(e, tower.kind) : 1))
          if (s.auraDps && d <= r * r && this.canHit(s, e)) this.damage(e, s.auraDps.dps * dt, s.auraDps.type, tower, 0, false, true, undefined, true)
        }
      }
      tower.cooldown -= dt * rate
      const target = this.first(tower)
      if (target) {
        tower.target = target.id
        tower.aim = Math.atan2(target.x - tower.x, target.z - tower.z)
        if (tower.cooldown <= 0) {
          tower.cooldown = s.interval
          tower.fireAnim = 0
          this.fire(tower, target)
        }
      } else {
        tower.target = -1
        if (tower.cooldown < 0) tower.cooldown = 0
      }
      s.actives.forEach((a, i) => {
        tower.activeT[i] -= dt
        if (tower.activeT[i] > 0) return
        tower.activeT[i] = this.castActive(tower, a) ? a.cd : .5
      })
    }
  }

  private head(tower: Tower): Xyz {
    return { x: tower.x, y: Math.max(1.2, TOWERS[tower.kind].headHeight) + .3, z: tower.z }
  }
  private aimPoint(e: Enemy): Xyz {
    return { x: e.x, y: e.y + e.def.height * Math.min(1.6, e.def.scale) * .55, z: e.z }
  }
  /** Where a slow shell should land so the target walks into it. */
  private lead(e: Enemy, t: number): Point {
    if (!e.moving || e.blockUnit >= 0 || e.blockBarrier >= 0) return { x: e.x, z: e.z }
    const speed = (this.tricks ? this.tricks.drift(e) : e.def.speed) * Math.min(e.slowT > 0 ? e.slowF : 1, 1) * e.hasteMul * (e.rival ? this.arts.pace(e) : 1)
    const d = Math.min(this.paths[e.path].length, e.dist + speed * t)
    const s = samplePath(this.paths[e.path], d, this.tmp)
    return { x: s.x - s.dz * e.lateral, z: s.z + s.dx * e.lateral }
  }

  private fire(tower: Tower, target: Enemy) {
    const s = tower.stats
    const h = this.head(tower)
    const color = TOWERS[tower.kind].color
    const roll = () => this.roll(s.dmg)
    switch (s.style) {
      case 'arrow': case 'magic': case 'element': {
        const list = s.targetsCount > 1 ? this.inRange(tower).slice(0, s.targetsCount) : [target]
        if (!list.includes(target)) list[list.length - 1] = target
        let element = 0
        if (s.style === 'element') {
          const spec = tower.spec ? ['pyro', 'cryo', 'tempest', 'geo', 'void'].indexOf(tower.spec) : -1
          element = spec >= 0 ? spec : tower.element++ % 4
        }
        for (const e of list) {
          const speed = s.style === 'arrow' ? 20 : 13
          this.launchHoming(s.style, tower, null, s, h.x, h.y, h.z, e, speed, roll() * (e === target ? 1 : s.secondaryMul ?? 1), s.type, element)
        }
        this.emit({ t: 'shot', ...badge(tower), style: s.style, x: h.x, y: h.y, z: h.z, tx: target.x, ty: target.y, tz: target.z, color: s.style === 'element' ? ELEMENT_COLORS[element] : color })
        break
      }
      case 'cannon': case 'bomb': {
        if (this.tricks) target = this.tricks.magnet(target, s.style)
        const d = Math.sqrt(dist2(target.x, target.z, tower.x, tower.z))
        const dur = s.style === 'cannon' ? .65 + d / 16 : .9 + d / 12
        const at = this.lead(target, dur)
        const p = this.projectile('ballistic', s.style, tower, null, s, h.x, h.y, h.z, at.x, 0, at.z, roll(), s.type)
        p.dur = dur
        p.target = target.id
        p.arc = s.style === 'cannon' ? 1.6 + d * .14 : 3 + d * .26
        this.emit({ t: 'shot', ...badge(tower), style: s.style, x: h.x, y: h.y, z: h.z, tx: at.x, ty: 0, tz: at.z, color })
        break
      }
      case 'chain':
        this.chain(tower, s, target, roll(), s.chains, s.chainFalloff, h, color)
        break
      case 'pulse': {
        this.pulse(tower, s, roll(), color)
        if (s.echo) { const echo = s.echo; this.later(.6, () => this.pulse(tower, s, roll() * echo, color)) }
        break
      }
      case 'flame': {
        const tp = this.aimPoint(target)
        const dmg = roll()
        const radius = this.foldedRadius(target.x,target.z,s.splash)
        for (const e of this.enemies) {
          if (e.dead || !this.canHit(s, e)) continue
          if (e === target || dist2(e.x, e.z, target.x, target.z) <= radius * radius) this.applyHit(tower, s, e, e === target ? dmg : dmg * .7, e !== target)
        }
        if (s.zoneOnHit) this.zoneOnHit(tower, s, target.x, target.z)
        this.emit({ t: 'shot', ...badge(tower), style: 'flame', x: h.x, y: h.y - .3, z: h.z, tx: tp.x, ty: tp.y, tz: tp.z, color })
        break
      }
      case 'bind': {
        const near = this.inRange(tower).sort((a, b) => (a.rootT > 0 ? 1 : 0) - (b.rootT > 0 ? 1 : 0)).slice(0, s.targetsCount)
        // Chains are iron: a copper sentinel nearby draws them all to itself.
        const list = this.level.rivals ? [...new Set(near.map(e => this.arts.rod(e.x, e.z) ?? e))] : near
        for (const e of list) this.applyHit(tower, s, e, roll())
        this.emit({ t: 'bind', ...badge(tower), from: h, to: list.map(e => this.aimPoint(e)), color })
        break
      }
      case 'rocket': {
        const list = s.targetsCount > 1 ? this.inRange(tower) : [target]
        if (s.targetsCount > 1 && !this.classicTowers) {
          list.sort((a, b) => Number(b === target) - Number(a === target) || Number(!!b.def.flying) - Number(!!a.def.flying))
        }
        list.slice(0, s.targetsCount).forEach((e, i) => {
          if (this.tricks) e = this.tricks.magnet(e, 'rocket')
          this.launchHoming('rocket', tower, null, s, h.x + (i - (Math.min(list.length, s.targetsCount) - 1) / 2) * .3, h.y, h.z, e, 10.5, roll(), s.type, 0)
        })
        this.emit({ t: 'shot', ...badge(tower), style: 'rocket', x: h.x, y: h.y, z: h.z, tx: target.x, ty: target.y, tz: target.z, color })
        break
      }
      case 'bolt': {
        const tp = this.aimPoint(target)
        const dx = tp.x - h.x, dz = tp.z - h.z, d = Math.hypot(dx, dz) || 1
        const p = this.projectile('line', 'bolt', tower, null, s, h.x, h.y, h.z, tp.x, tp.y, tp.z, roll(), s.type)
        p.speed = 34
        p.dirX = dx / d
        p.dirZ = dz / d
        p.maxTravel = s.range + 1.5
        p.pierce = s.pierce
        this.emit({ t: 'shot', ...badge(tower), style: 'bolt', x: h.x, y: h.y, z: h.z, tx: tp.x, ty: tp.y, tz: tp.z, color })
        break
      }
      default: break
    }
  }

  private projectile(motion: Projectile['motion'], style: Projectile['style'], tower: Tower | null, unit: Unit | null, stats: TowerStats | null,
    x: number, y: number, z: number, tx: number, ty: number, tz: number, dmg: number, type: DamageType): Projectile {
    const p: Projectile = {
      id: this.id(), motion, style, tower, unit, stats, towerLevel: visualRank(tower ?? (unit && unit.tower >= 0 ? this.towerById(unit.tower) : null)), x, y, z, sx: x, sy: y, sz: z, tx, ty, tz, target: -1, speed: 12, t: 0, dur: 1, arc: 0,
      dmg, type, element: 0, dirX: 0, dirZ: 0, travel: 0, maxTravel: 0, hits: [], pierce: 0, done: false,
    }
    this.projectiles.push(p)
    return p
  }
  private launchHoming(style: Projectile['style'], tower: Tower | null, unit: Unit | null, stats: TowerStats | null,
    x: number, y: number, z: number, target: Enemy, speed: number, dmg: number, type: DamageType, element: number) {
    const tp = this.aimPoint(target)
    const p = this.projectile('homing', style, tower, unit, stats, x, y, z, tp.x, tp.y, tp.z, dmg, type)
    p.target = target.id
    p.speed = speed
    p.element = element
    return p
  }

  /** Damage plus every on-hit rider of a tower. */
  private applyHit(tower: Tower | null, s: TowerStats, e: Enemy, base: number, splash = false, element?: Resistance) {
    if (e.dead) return
    let dmg = base
    if (e.def.flying) dmg *= s.airMul
    if (e.def.boss) dmg *= s.bossMul
    let crit = false
    if (s.crit && this.rng() < s.crit.chance) { dmg *= s.crit.mult; crit = true }
    if (s.execute && !e.def.boss && this.rng() < s.execute.chance) { dmg *= s.execute.mult; crit = true }
    if (!this.classicTowers && tower?.kind === 'archer' && e.def.armor <= .15) dmg *= 1.25
    const penetration = !this.classicTowers && tower?.kind === 'rocket' && e.def.flying ? .7 : s.armorPen
    const dealt = this.damage(e, dmg, s.type, tower, penetration, false, splash, element)
    if (crit) this.emit({ t: 'hit', x: e.x, y: e.y + e.def.height, z: e.z, crit: true, amount: Math.round(dealt) })
    // What a rival turned aside leaves no burn, poison or chill behind.
    if (e.dead || ((e.rival || e.host || this.tricks) && dealt <= 0)) return
    const grip = e.host && tower ? this.force(e, tower.kind) : 1, fit = this.fit(tower, e)
    if (s.slow) this.slow(e, grip === 1 ? s.slow.f : 1 - (1 - s.slow.f) * grip, s.slow.t)
    if (s.stun && (!s.stun.chance || this.rng() < s.stun.chance)) this.stun(e, s.stun.t * grip)
    if (s.root && (!s.root.chance || this.rng() < s.root.chance)) this.root(e, s.root.t * grip)
    if (s.burn) this.burn(e, s.burn.dps * fit, s.burn.t, s.explodeOnKill ?? null, tower?.kind)
    if (s.poison) {
      const dps = s.poison.dps * fit
      if (e.poisonT <= 0 || dps >= e.poisonDps) e.poisonBy = tower?.kind
      e.poisonDps = e.poisonT > 0 ? Math.max(e.poisonDps, dps) : dps
      e.poisonT = Math.max(e.poisonT, s.poison.t)
    }
    if (s.shred) { e.shred = Math.max(e.shredT > 0 ? e.shred : 0, s.shred.armor); e.shredT = Math.max(e.shredT, s.shred.t) }
    if (s.mrShred) { e.mrShred = Math.max(e.mrShredT > 0 ? e.mrShred : 0, s.mrShred.mr); e.mrShredT = Math.max(e.mrShredT, s.mrShred.t) }
    if (s.mark) { e.mark = Math.max(e.markT > 0 ? e.mark : 0, s.mark.amp); e.markT = Math.max(e.markT, s.mark.t) }
    if (s.knock && this.rng() < s.knock.chance) this.pushBack(e, s.knock.dist * grip)
  }

  private chain(tower: Tower, s: TowerStats, first: Enemy, dmg: number, jumps: number, falloff: number, from: Xyz, color: string, prior?: number) {
    const hit = new Set<number>()
    if (prior !== undefined && !this.classicTowers) hit.add(prior)
    const pts: Xyz[] = [from]
    let current: Enemy | null = first
    let d = dmg
    // A copper sentinel draws lightning from anyone near it, and there the bolt goes to ground.
    const live = this.level.rivals && (tower.kind === 'lightning' || tower.kind === 'balloon' || s.style === 'element')
    for (let i = 0; i <= jumps && current; i++) {
      const rod = live ? this.arts.rod(current.x, current.z) : null
      if (rod) current = rod
      hit.add(current.id)
      pts.push(this.aimPoint(current))
      this.applyHit(tower, s, current, d, i > 0 || prior !== undefined, s.style === 'element' ? 'shock' : undefined)
      if (rod) break
      d *= falloff
      const c: Enemy = current
      const air = s.targets !== 'ground' && (tower.kind !== 'balloon' || this.classicTowers)
      current = this.nearestEnemy(c.x, c.z, 3.6, air, true, e => !hit.has(e.id))
    }
    this.emit({ t: 'chain', ...badge(tower), pts, color })
  }

  private pulse(tower: Tower, s: TowerStats, dmg: number, color: string) {
    const radius = this.foldedRadius(tower.x,tower.z,tower.dimT > 0 ? s.range * tower.dimF : s.range)
    for (const e of this.enemies) if (!e.dead && !e.def.flying && dist2(e.x, e.z, tower.x, tower.z) <= radius * radius) this.applyHit(tower, s, e, dmg, true)
    this.emit({ t: 'pulse', ...badge(tower), x: tower.x, z: tower.z, r: radius, color })
  }

  private zoneOnHit(tower: Tower, s: TowerStats, x: number, z: number) {
    const zh = s.zoneOnHit
    if (!zh || tower.zoneCd > 0) return
    tower.zoneCd = zh.cd
    this.addZone(tower, x, z, zh.r, zh.dur, zh.dps, zh.type, zh.slow, undefined, false, 'fire')
  }
  private addZone(tower: Tower | null, x: number, z: number, r: number, dur: number, dps: number, type: DamageType,
    slow: number | undefined, pull: number | undefined, air: boolean, fx: string) {
    if (tower && dps > 0) r = this.foldedRadius(x,z,r)
    const center = this.paths.map(p => { const hit = projectOnPath(p, x, z); return hit.away <= r + 1 ? hit.along : null })
    this.zones.push({ id: this.id(), x, z, r, t: 0, dur, dps, type, slow, pull, air, fx, tower, center })
  }

  private explode(p: Projectile, x: number, z: number, r: number, dmg: number, style: string, secondary = false) {
    const s = p.stats!
    const tower = p.tower
    // A balloon can hit its chosen flyer on the way down. The blast spreads at ground level.
    const air = style === 'balloon'
    if (tower) r = this.foldedRadius(x,z,r)
    let first: Enemy | null = null, firstD = Infinity
    for (const e of this.enemies) {
      if (e.dead || (e.def.flying && (!air || (!this.classicTowers && e.id !== p.target)))) continue
      const d = Math.sqrt(dist2(e.x, e.z, x, z))
      if (d <= r) {
        this.applyHit(tower, s, e, dmg * (1 - .35 * d / r), secondary || p.target !== e.id)
        if (d < firstD) { first = e; firstD = d }
      }
    }
    this.emit({ t: 'impact', towerKind: tower?.kind, towerLevel: p.towerLevel, ...(tower?.spec && { spec: tower.spec }), style: secondary ? 'bomblet' : style, x, z, r, color: TOWERS[tower?.kind ?? 'cannon'].color })
    if (air && s.chains && tower) {
      const from = { x, y: .6, z }
      const next = this.nearestEnemy(x, z, 3.6, this.classicTowers, true, e => e !== first)
      if (next) this.chain(tower, s, next, dmg * s.chainFalloff, s.chains - 1, s.chainFalloff, from, '#b18cff', first?.id)
    }
    if (secondary || !tower) return
    if (s.bomblets) {
      const b = s.bomblets
      for (let i = 0; i < b.count; i++) {
        const a = this.rng() * Math.PI * 2, rr = .8 + this.rng() * 1
        const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr
        this.later(.18 + i * .07, () => this.explode(p, bx, bz, b.r, dmg * b.frac, style, true))
      }
    }
    if (s.echo) { const echo = s.echo; this.later(.55, () => this.explode(p, x, z, r * .9, dmg * echo, style, true)) }
    if (s.zoneOnHit) this.zoneOnHit(tower, s, x, z)
  }

  private updateProjectiles(dt: number) {
    for (const p of this.projectiles) {
      if (p.done) continue
      p.t += dt
      if (p.motion === 'ballistic') {
        const k = Math.min(1, p.t / p.dur)
        p.x = lerp(p.sx, p.tx, k)
        p.z = lerp(p.sz, p.tz, k)
        p.y = lerp(p.sy, p.ty, k) + p.arc * 4 * k * (1 - k)
        if (k >= 1) {
          p.done = true
          this.explode(p, p.tx, p.tz, p.stats!.splash, p.dmg, p.style)
        }
      } else if (p.motion === 'homing') {
        const target = this.enemyById.get(p.target)
        const alive = target && !target.dead ? target : null
        if (alive) { const a = this.aimPoint(alive); p.tx = a.x; p.ty = a.y; p.tz = a.z }
        const dx = p.tx - p.x, dy = p.ty - p.y, dz = p.tz - p.z
        const d = Math.hypot(dx, dy, dz)
        const move = p.speed * dt
        if (d <= move + .05) {
          p.done = true
          p.x = p.tx; p.y = p.ty; p.z = p.tz
          this.homingHit(p, alive)
        } else {
          p.x += dx / d * move
          p.y += dy / d * move
          p.z += dz / d * move
        }
      } else {
        const move = p.speed * dt
        const ox = p.x, oz = p.z
        p.x += p.dirX * move
        p.z += p.dirZ * move
        p.y = lerp(p.y, 1, .1)
        p.travel += move
        const s = p.stats!
        for (const e of this.enemies) {
          if (e.dead || !this.canHit(s, e) || p.hits.includes(e.id) || (e.rival && this.arts.slips(e)) || this.tricks?.absent(e)) continue
          if (segmentDistance(e.x, e.z, ox, oz, p.x, p.z) <= .6 + e.def.scale * .2) {
            p.hits.push(e.id)
            const shield = this.level.rivals ? this.arts.catcher(e) : null
            this.applyHit(p.tower, s, shield ?? e, p.dmg * Math.pow(this.classicTowers ? .85 : .72, p.hits.length - 1))
            if (shield || p.hits.length > p.pierce) { p.done = true; break }
          }
        }
        if (p.travel >= p.maxTravel) p.done = true
      }
    }
    if (this.projectiles.some(p => p.done)) this.projectiles = this.projectiles.filter(p => !p.done)
  }

  private homingHit(p: Projectile, target: Enemy | null) {
    if (p.style === 'dragon') {
      const x = target?.x ?? p.tx, z = target?.z ?? p.tz
      for (const e of this.enemies) {
        if (e.dead || dist2(e.x, e.z, x, z) > 1.8 * 1.8) continue
        this.damage(e, e === target ? p.dmg : p.dmg * .6, 'magic', null, 0, true)
        if (!e.dead) this.burn(e, p.dmg * .08, 3, null)
      }
      this.emit({ t: 'impact', style: 'dragon', x, z, r: 1.8, color: '#ff9a3c' })
      return
    }
    // Shots from the hero (whatever they look like) and from soldiers carry no tower stats.
    const byHero = p.unit?.role === 'hero'
    if (target && this.level.rivals && !byHero && (p.style === 'arrow' || p.style === 'rider' || p.style === 'elfArrow')) {
      const shield = this.arts.catcher(target)
      if (shield) { target = shield; if (!p.tower) p.dmg *= PAVISE_SHARE }
    }
    if (p.style === 'hero' || p.style === 'elfArrow' || p.style === 'boneBolt' || (!p.stats && byHero)) {
      if (!target) return
      const s = p.unit?.stats
      let dmg = p.dmg
      if (s?.crit && this.rng() < s.crit.chance) dmg *= s.crit.mult
      const home = !byHero && p.unit && p.unit.tower >= 0 ? this.towerById(p.unit.tower) : null
      if (home) this.maker = home.kind
      this.damage(target, dmg * this.fit(home, target), p.type, null, 0, byHero)
      this.maker = undefined
      if (s?.root && !target.dead && (!s.root.chance || this.rng() < s.root.chance)) this.root(target, s.root.t)
      return
    }
    const s = p.stats!
    if (target) this.applyHit(p.tower, s, target, p.dmg, false, p.style === 'element' && p.element === 2 ? 'shock' : undefined)
    if (p.style === 'rocket' && target && !s.splash) {
      this.emit({ t: 'impact', towerKind: 'rocket', towerLevel: p.towerLevel, style: 'rocket', x: target.x, z: target.z, r: .45, color: TOWERS.rocket.color })
    }
    const x = target?.x ?? p.tx, z = target?.z ?? p.tz
    if (s.splash > 0) {
      const radius = this.foldedRadius(x,z,s.splash)
      for (const e of this.enemies) {
        if (e === target || e.dead || !this.canHit(s, e)) continue
        if (dist2(e.x, e.z, x, z) <= radius * radius) this.applyHit(p.tower, s, e, p.dmg * .6, true)
      }
      this.emit({ t: 'impact', towerKind: p.tower?.kind, towerLevel: p.towerLevel, ...(p.tower?.spec && { spec: p.tower.spec }), style: p.style, x, z, r: radius, color: ELEMENT_COLORS[p.element] })
    }
    if (p.style === 'element') {
      // Unspecialised elemental towers add a small rider for the element they fired.
      if (!p.tower?.spec && target && !target.dead) {
        if (p.element === 0) this.burn(target, p.dmg * .12, 2, null, p.tower?.kind)
        else if (p.element === 1) this.slow(target, .72, 1.4)
        else if (p.element === 3) { target.shred = Math.max(target.shred, .1); target.shredT = Math.max(target.shredT, 3) }
      }
      const jumps = s.chains || (!p.tower?.spec && p.element === 2 ? 1 : 0)
      if (jumps && target) {
        const from = this.aimPoint(target)
        const next = this.nearestEnemy(target.x, target.z, 3.6, true, true, e => e !== target)
        const retention = !p.tower?.spec && !this.classicTowers ? .45 : s.chainFalloff
        if (next) this.chain(p.tower!, s, next, p.dmg * retention, jumps - 1, retention, from, ELEMENT_COLORS[2], target.id)
      }
    }
    if (s.zoneOnHit && p.tower) this.zoneOnHit(p.tower, s, x, z)
  }

  private densest(tower: Tower, r: number, air: boolean, groundOnly = false) {
    const list = this.inRange(tower, tower.stats.range, e => (groundOnly ? !e.def.flying : air || !e.def.flying))
    if (!list.length) return null
    let best = list[0], bestCount = -1
    for (const a of list) {
      let count = 0
      for (const b of list) if (dist2(a.x, a.z, b.x, b.z) <= r * r) count++
      if (count > bestCount) { best = a; bestCount = count }
    }
    return best
  }

  private castActive(tower: Tower, a: Active): boolean {
    const s = tower.stats
    switch (a.kind) {
      case 'rain': {
        const c = this.densest(tower, a.r, !!a.air, !a.air)
        if (!c) return false
        const x = c.x, z = c.z
        this.emit({ t: 'fx', ...badge(tower), name: a.fx, x, z, r: a.r })
        this.herald(x, z, a.r, .5)
        this.later(.5, () => {
          const radius = this.foldedRadius(x,z,a.r)
          let remaining = a.limit ?? Infinity
          if (this.tricks) this.tricks.sky = this.tricks.great = true
          for (const e of this.enemies) {
            if (e.dead || (e.def.flying && !a.air) || dist2(e.x, e.z, x, z) > radius * radius) continue
            if (remaining-- <= 0) break
            const grip = this.hold(e, tower, this.damage(e, a.dmg, a.type, tower, 0, false, true), a.dmg)
            if (e.dead || !grip) continue
            if (a.stun) this.stun(e, a.stun * grip)
            if (a.burn) this.burn(e, a.burn, 3, null, tower.kind)
          }
          if (this.tricks) this.tricks.sky = this.tricks.great = false
          this.emit({ t: 'impact', ...badge(tower), style: a.fx, x, z, r: radius, color: TOWERS[tower.kind].color })
        })
        return true
      }
      case 'strike': {
        const list = this.inRange(tower)
        if (!list.length) return false
        const t = list.reduce((best, e) => (e.hp > best.hp ? e : best), list[0])
        if (a.execute && !t.def.boss) this.damage(t, t.hp + 1, 'true', tower, 0)
        else this.damage(t, a.dmg, a.type, tower, 0)
        this.emit({ t: 'fx', ...badge(tower), name: a.fx, x: t.x, z: t.z, y: t.y, r: 1.2 })
        return true
      }
      case 'multiStrike': {
        const list = this.inRange(tower)
        if (!list.length) return false
        const locks = !this.classicTowers && (tower.kind === 'mage' || tower.kind === 'archer')
        if (locks && tower.kind === 'mage') list.sort((a, b) => b.hp - a.hp)
        for (let i = 0; i < (locks ? Math.min(a.count, list.length) : a.count); i++) {
          const e = locks ? list[i] : list[Math.floor(this.rng() * list.length)]
          this.later(i * .12, () => {
            if (e.dead) return
            this.damage(e, a.dmg, a.type, tower, 0)
            this.emit({ t: 'fx', ...badge(tower), name: a.fx, x: e.x, z: e.z, y: e.y, r: 1 })
          })
        }
        return true
      }
      case 'zone': {
        const air = a.fx === 'frostnova' || a.fx === 'darkblast'
        const c = this.densest(tower, a.r, air, !air)
        if (!c) return false
        this.addZone(tower, c.x, c.z, a.r, a.dur, a.dps, a.type, a.slow, a.pull, air, a.fx)
        this.zones[this.zones.length - 1].limit = a.limit
        this.emit({ t: 'fx', ...badge(tower), name: a.fx, x: c.x, z: c.z, r: this.zones[this.zones.length - 1].r })
        return true
      }
      case 'line': {
        const list = this.inRange(tower, s.range, e => !!a.air || !e.def.flying)
        if (!list.length) return false
        const t = list[0]
        const path = this.paths[t.path]
        const pts: Point[] = []
        for (let d = t.dist - a.len * .5; d <= t.dist + a.len * .5; d += .8) {
          if (d < 0 || d > path.length) continue
          const sp = samplePath(path, d, this.tmp)
          pts.push({ x: sp.x, z: sp.z })
        }
        for (const e of this.enemies) {
          if (e.dead || (e.def.flying && !a.air)) continue
          if (!pts.some(p => dist2(p.x, p.z, e.x, e.z) <= 1.7 * 1.7)) continue
          const grip = this.hold(e, tower, this.damage(e, a.dmg, a.type, tower, 0, false, true), a.dmg)
          if (e.dead || !grip) continue
          if (a.stun) this.stun(e, a.stun * grip)
          if (a.burn) this.burn(e, a.burn, 3, null, tower.kind)
        }
        pts.forEach((p, i) => { if (i % 2 === 0) this.emit({ t: 'fx', ...badge(tower), name: a.fx, x: p.x, z: p.z, r: 1 }) })
        return true
      }
      case 'nova': {
        const c = this.densest(tower, a.r, false, true)
        if (!c) return false
        const radius = a.dmg ? this.foldedRadius(c.x,c.z,a.r) : a.r
        for (const e of this.enemies) {
          if (e.dead || e.def.flying || dist2(e.x, e.z, c.x, c.z) > radius * radius) continue
          const grip = this.hold(e, tower, this.damage(e, a.dmg, a.type, tower, 0, false, true), a.dmg)
          if (e.dead || !grip) continue
          if (a.root) this.root(e, a.root * grip)
          if (a.stun) this.stun(e, a.stun * grip)
        }
        this.emit({ t: 'fx', ...badge(tower), name: a.fx, x: c.x, z: c.z, r: radius })
        return true
      }
      case 'teleport': {
        const list = this.inRange(tower, s.range, e => !e.def.boss).slice(0, a.count)
        if (!list.length) return false
        for (const e of list) {
          this.emit({ t: 'fx', ...badge(tower), name: a.fx, x: e.x, z: e.z, y: e.y, r: .9 })
          this.pushBack(e, a.dist * this.hold(e, tower, 0, 0))
          this.emit({ t: 'fx', ...badge(tower), name: a.fx, x: e.x, z: e.z, y: e.y, r: .9 })
        }
        return true
      }
      case 'mines': {
        if (tower.mines >= a.max) return false
        const spots: Point[] = []
        for (const [index, path] of this.paths.entries()) {
          if (!this.live[index]) continue
          for (let i = 0; i < path.pts.length; i += 3) {
            const p = path.pts[i]
            if (dist2(p.x, p.z, tower.x, tower.z) <= s.range * s.range && !this.mines.some(m => dist2(m.x, m.z, p.x, p.z) < 2.2)) spots.push(p)
          }
        }
        if (!spots.length) return false
        const p = spots[Math.floor(this.rng() * spots.length)]
        this.mines.push({ id: this.id(), x: p.x + (this.rng() - .5) * .8, z: p.z + (this.rng() - .5) * .8, dmg: a.dmg, r: a.r, stun: a.stun, tower })
        tower.mines++
        return true
      }
      case 'buff': {
        if (!this.first(tower)) return false
        tower.buffT = a.dur
        tower.buffSpeed = a.speed
        this.emit({ t: 'fx', ...badge(tower), name: 'overdrive', x: tower.x, z: tower.z, r: 1.2 })
        return true
      }
      case 'chainOrb': {
        const t = this.first(tower)
        if (!t) return false
        const orb: TowerStats = { ...s, crit: undefined, execute: undefined, dmg: [a.dmg, a.dmg], type: a.type }
        this.chain(tower, orb, t, a.dmg, a.chains - 1, a.falloff ?? 1, this.head(tower), '#a77bff')
        return true
      }
      case 'barrage': {
        const list = this.enemies.filter(e => !e.dead && !e.veiled && !(e.fogT > 0 && this.tricks!.hidden(e, tower.x, tower.z)))
        if (!this.classicTowers) {
          list.sort((a, b) => Number(!!b.def.flying) - Number(!!a.def.flying)
            || (this.paths[a.path].length - a.dist) - (this.paths[b.path].length - b.dist))
          list.splice(5)
        }
        if (!list.length) return false
        tower.fireAnim = 0
        this.emit({ t: 'barrage', x: tower.x, z: tower.z, count: list.length })
        list.forEach((e, i) => {
          const id = e.id
          this.later(1.25 + (i % 16) * .055, () => {
            const t = this.enemyById.get(id)
            if (!t || t.dead) return
            this.emit({ t: 'skyfall', x: t.x, y: t.y, z: t.z })
            const grip = this.hold(t, tower, this.damage(t, a.dmg, a.type, tower, .25), a.dmg)
            if (t.dead || !grip) return
            if (a.stun) this.stun(t, a.stun * grip)
            if (a.burn) this.burn(t, a.burn, 3, null, tower.kind)
          })
        })
        return true
      }
      default:
        return false
    }
  }

  private updateZones(dt: number) {
    for (const zone of this.zones) {
      zone.t += dt
      const r2 = zone.r * zone.r
      let remaining = zone.limit ?? Infinity
      const share = zone.tower ? 1 : this.spread(this.enemies.reduce((n, e) =>
        (e.dead || (e.def.flying && !zone.air) || dist2(e.x, e.z, zone.x, zone.z) > r2 ? n : n + 1), 0))
      if (zone.heal) for (const u of this.units) if (!u.dead && dist2(u.x, u.z, zone.x, zone.z) <= r2) u.hp = Math.min(u.maxHp, u.hp + zone.heal * dt)
      for (const e of this.enemies) {
        if (e.dead || (e.def.flying && !zone.air) || dist2(e.x, e.z, zone.x, zone.z) > r2) continue
        // What burns on the ground passes below one who is in the air or on stilts.
        if (this.tricks?.aloft(e)) continue
        if (remaining-- <= 0) break
        this.damage(e, zone.dps * share * dt, zone.type, zone.tower, 0, !zone.tower, !!zone.tower, zone.fx === 'poison' ? 'poison' : undefined, true)
        if (e.dead) continue
        if (zone.slow) this.slow(e, e.host && zone.tower ? 1 - (1 - zone.slow) * this.force(e, zone.tower.kind) : zone.slow, .25)
        const firm = this.firm(e)
        if (zone.root && !firm && !e.def.flying && !(e.def.boss && e.def.boss >= 2)) e.rootT = Math.max(e.rootT, .2)
        const c = zone.center[e.path]
        if (zone.pull && !firm && c !== null && c !== undefined && !e.def.boss && e.dist > c + .2) e.dist = Math.max(c, e.dist - zone.pull * dt)
      }
    }
    if (this.zones.some(z => z.t >= z.dur)) this.zones = this.zones.filter(z => z.t < z.dur)
    for (const m of this.mines) {
      const hit = this.enemies.find(e => !e.dead && !e.def.flying && dist2(e.x, e.z, m.x, m.z) <= .75 * .75 && !this.tricks?.aloft(e))
      if (!hit) continue
      m.dmg = -m.dmg
      const radius = this.foldedRadius(m.x,m.z,m.r)
      for (const e of this.enemies) {
        if (e.dead || e.def.flying || dist2(e.x, e.z, m.x, m.z) > radius * radius || this.tricks?.aloft(e)) continue
        if (e.rival) this.arts.unearth(e)
        this.damage(e, -m.dmg, 'physical', m.tower, 0, false, hit !== e)
        if (!e.dead && m.stun) this.stun(e, m.stun)
      }
      m.tower.mines = Math.max(0, m.tower.mines - 1)
      this.emit({ t: 'impact', ...badge(m.tower), style: 'mine', x: m.x, z: m.z, r: radius, color: '#ffb347' })
    }
    if (this.mines.some(m => m.dmg < 0)) this.mines = this.mines.filter(m => m.dmg > 0)
  }

  /** The engineer's turrets: a quick gun that shoots ground and air foes until its time is up. */
  private updatePosts(dt: number) {
    if (!this.posts.length) return
    for (const p of this.posts) {
      p.lifeT -= dt
      if ((p.cd -= dt) > 0) continue
      const target = this.nearestEnemy(p.x, p.z, p.range, true, true)
      if (!target) { p.cd = .2; continue }
      p.cd = p.interval / (this.rallyT > 0 ? this.rallyMul : 1)
      p.aim = Math.atan2(target.x - p.x, target.z - p.z)
      this.damage(target, p.dmg, 'physical', null, .15, true)
      this.emit({ t: 'shot', style: 'gun', x: p.x, y: .95, z: p.z, tx: target.x, ty: target.y + target.def.height * .5, tz: target.z, color: '#ffd27a' })
    }
    if (this.posts.some(p => p.lifeT <= 0)) {
      for (const p of this.posts) if (p.lifeT <= 0) this.emit({ t: 'fx', name: 'poof', x: p.x, z: p.z })
      this.posts = this.posts.filter(p => p.lifeT > 0)
    }
  }

  private updateBarriers(dt: number) {
    for (const b of [...this.barriers]) {
      if (b.wonder && (b.lifeT! -= dt) <= 0) { this.clearRoad(b); continue }
      const turrets = BARRIERS[b.kind].turrets
      if (turrets) { this.wallGuns(b, turrets, dt); continue }
      if (b.kind !== 'spikes') continue
      b.tickT -= dt
      if (b.tickT > 0) continue
      b.tickT = .5
      let any = false
      for (const e of this.enemies) {
        if (e.dead || e.def.flying || e.def.ethereal || dist2(e.x, e.z, b.x, b.z) > 1.25 * 1.25 || this.tricks?.aloft(e)) continue
        this.damage(e, SPIKE_DAMAGE * this.power, 'physical', null, 0)
        if (!e.dead) this.slow(e, .6, 1)
        any = true
      }
      if (any && --b.charges <= 0) this.breakBarrier(b)
    }
  }

  /** Archer walls, cannon walls and forts shoot by themselves, like small towers. */
  private wallGuns(b: Barrier, turrets: TurretDef[], dt: number) {
    turrets.forEach((gun, i) => {
      if ((b.cds[i] -= dt) > 0) return
      // Corner guns of a fort sit at its corners; single guns stand in the middle of the wall.
      const corner = turrets.length > 1 && i > 0 ? (i % 2 ? 1 : -1) : 0
      const ox = b.x + Math.cos(b.rot) * corner * 1.4, oz = b.z - Math.sin(b.rot) * corner * 1.4
      const target = this.nearestEnemy(ox, oz, gun.range, gun.air, true)
      if (!target) { b.cds[i] = .25; return }
      b.cds[i] = gun.interval
      b.aims[i] = Math.atan2(target.x - ox, target.z - oz)
      const stats = this.wallStats(gun)
      const dmg = this.roll(gun.dmg) * this.power
      if (gun.style === 'arrow') {
        this.launchHoming('arrow', null, null, stats, ox, gun.y, oz, target, 20, dmg, 'physical', 0)
        this.emit({ t: 'shot', style: 'arrow', x: ox, y: gun.y, z: oz, tx: target.x, ty: target.y, tz: target.z, color: '#e9c46a' })
      } else {
        const d = Math.sqrt(dist2(target.x, target.z, ox, oz))
        const dur = .6 + d / 16
        const at = this.lead(target, dur)
        const p = this.projectile('ballistic', 'cannon', null, null, stats, ox, gun.y, oz, at.x, 0, at.z, dmg, 'physical')
        p.dur = dur
        p.arc = 1.4 + d * .14
        this.emit({ t: 'shot', style: 'cannon', x: ox, y: gun.y, z: oz, tx: at.x, ty: 0, tz: at.z, color: '#ffb347' })
      }
    })
  }
  private wallStatsCache = new Map<TurretDef, TowerStats>()
  private wallStats(gun: TurretDef): TowerStats {
    let s = this.wallStatsCache.get(gun)
    if (!s) {
      s = { style: gun.style, type: 'physical', targets: gun.air ? 'both' : 'ground', dmg: gun.dmg, interval: gun.interval, range: gun.range,
        splash: gun.splash ?? 0, chains: 0, chainFalloff: .8, targetsCount: 1, pierce: 0, armorPen: gun.style === 'cannon' ? .25 : 0,
        airMul: 1, bossMul: 1, actives: [] }
      this.wallStatsCache.set(gun, s)
    }
    return s
  }

  // ------------------------------------------------------------ boss behaviours
  /** The boss stops, roars a taunt and spurs nearby allies on. */
  private roar(e: Enemy) {
    e.roarT = 14 + this.rng() * 5
    e.pauseT = Math.max(e.pauseT, 1.8)
    for (const o of this.enemies) {
      if (o.dead || o === e || dist2(o.x, o.z, e.x, e.z) > 4.5 * 4.5) continue
      o.hasteMul = Math.max(o.hasteMul, 1.25)
      o.hasteT = Math.max(o.hasteT, 3)
    }
    this.emit({ t: 'roar', enemy: e.id, kind: e.kind, tier: e.def.boss ?? 1, line: Math.floor(this.rng() * 1000), x: e.x, y: e.y, z: e.z })
  }

  /** Hurls rubble, a seal or ice at pads in reach. Returns false when no pad qualifies. */
  private hurlJam(e: Enemy, jam: NonNullable<EnemyDef['jam']>, locked?: number[]) {
    const pads = this.level.map.pads
    const free = (i: number) => this.padState[i] === 'open' && !this.padJams[i] && !(this.towers[i]?.ice)
    const near = pads.map((p, i) => i).filter(i => free(i) && dist2(pads[i].x, pads[i].z, e.x, e.z) <= 11 * 11)
    const towered = near.filter(i => this.towers[i])
    const pool = locked ? locked.filter(free) : jam.mode === 'ice' ? towered : towered.length ? towered : near
    if (!pool.length) return false
    e.pauseT = Math.max(e.pauseT, 1)
    const from = { x: e.x, y: e.y + e.def.height * Math.min(1.6, e.def.scale) * .7, z: e.z }
    for (let k = 0; k < jam.count && pool.length; k++) {
      const pad = pool.splice(Math.floor(this.rng() * pool.length), 1)[0]
      this.emit({ t: 'jamThrow', mode: jam.mode, x: from.x, y: from.y, z: from.z, tx: pads[pad].x, tz: pads[pad].z, by: k ? undefined : e.id })
      this.later(.9, () => {
        if (this.phase !== 'play' || !free(pad)) return
        if (jam.mode === 'ice') {
          const t = this.towers[pad]
          if (!t) return
          t.ice = t.iceMax = ICE_TAPS
          t.meltT = 0
        } else {
          this.padJams[pad] = jam.mode === 'rubble'
            ? { mode: 'rubble', left: RUBBLE_TAPS, total: RUBBLE_TAPS, cost: 0 }
            : { mode: 'seal', left: 1, total: 1, cost: Math.round(40 + this.n * 2) }
        }
        this.emit({ t: 'jam', mode: jam.mode, pad })
      })
    }
    return true
  }

  private finalBoss() {
    const last = this.level.waves[this.level.waves.length - 1]
    return last?.groups.find(g => ENEMIES[g.kind]?.boss === 3)?.kind ?? null
  }
  private startCameo() {
    const kind = this.finalBoss()
    if (this.cameo || !kind || this.phase !== 'play') return
    const lanes = this.level.map.lanes
    const path = this.lane[Math.floor(this.rng() * lanes)]
    const pool = ['grunt', 'wolf', 'skeleton', 'spider', 'bat', 'orc'].filter(k => ENEMY_UNLOCK[k] <= this.n)
    // The boss brings its own kind of minions where it has one (wolves for the wolfmother, imps for the Demon King), and
    // fewer of them when they are tough.
    const boss = ENEMIES[kind]
    const own = boss.summon?.kind ?? boss.hurl?.kind ?? boss.spawnOnDeath?.kind
    const minions = [own ?? pool[Math.floor(this.rng() * pool.length)], pool[Math.floor(this.rng() * pool.length)]]
    const tough = own && ENEMIES[own].hp > 90 ? .6 : 1
    this.cameo = {
      id: this.id(), kind, path, dist: 0, phase: 'enter', t: 0, spawned: 0, count: Math.round((4 + Math.floor(this.n / 15)) * tough),
      x: 0, y: 0, z: 0, heading: 0, minions,
    }
    this.placeCameo(this.cameo)
    this.emit({ t: 'cameo', action: 'arrive', kind, x: this.cameo.x, z: this.cameo.z })
  }
  private placeCameo(c: Cameo) {
    const s = samplePath(this.paths[c.path], c.dist, this.tmp)
    c.x = s.x
    c.z = s.z
    c.y = ENEMIES[c.kind].flying ? 2.4 + Math.sin(this.time * 2) * .15 : 0
    c.heading = Math.atan2(s.dx, s.dz) + (c.phase === 'leave' ? Math.PI : 0)
  }
  private updateCameo(dt: number) {
    const c = this.cameo
    if (!c) return
    c.t += dt
    const path = this.paths[c.path]
    const def = ENEMIES[c.kind]
    if (c.phase === 'enter') {
      c.dist += 1.5 * dt
      if (c.dist >= Math.min(6.5, path.length * .22)) {
        c.phase = 'summon'
        c.t = 0
        this.emit({ t: 'roar', enemy: c.id, kind: c.kind, tier: 3, line: Math.floor(this.rng() * 1000), x: c.x, y: c.y, z: c.z, cameo: 'arrive' })
      }
    } else if (c.phase === 'summon') {
      while (c.spawned < c.count && c.t >= .6 + c.spawned * .32) {
        const kind = c.minions[c.spawned % c.minions.length]
        const minion = this.spawnEnemy(kind, c.path, Math.max(0, c.dist - .2 - (c.spawned % 3) * .35), (this.rng() - .5) * 1.6)
        minion.bounty *= .6
        this.emit({ t: 'fx', name: 'summon', x: minion.x, z: minion.z, r: 1 })
        c.spawned++
      }
      if (c.t >= .6 + c.count * .32 + 1.2) {
        c.phase = 'leave'
        this.emit({ t: 'roar', enemy: c.id, kind: c.kind, tier: 3, line: Math.floor(this.rng() * 1000), x: c.x, y: c.y, z: c.z, cameo: 'leave' })
      }
    } else {
      c.dist -= 2.3 * dt
      if (c.dist <= 0) {
        const gate = path.pts[0]
        this.emit({ t: 'cameo', action: 'leave', kind: c.kind, x: gate.x, z: gate.z })
        this.cameo = null
        return
      }
    }
    if (def) this.placeCameo(c)
  }

  // ---------------------------------------------------------------- map events
  private eventSpot(ev: MapEvent): Point {
    const map = this.level.map
    if (ev.kind === 'cave') return map.caves[ev.cave] ?? map.castle
    if (ev.kind === 'rise' || ev.kind === 'collapse') {
      const pads = ev.pads.map(i => map.pads[i])
      return { x: pads.reduce((t, p) => t + p.x, 0) / pads.length, z: pads.reduce((t, p) => t + p.z, 0) / pads.length }
    }
    if (ev.detour !== undefined) {
      const d = map.detours[ev.detour]
      if (d) return this.paths[d.base].pts[Math.floor((d.from + d.to) / 2)]
    }
    return { x: map.width / 2, z: map.height / 2 }
  }
  private warnEvent(ev: MapEvent) {
    const spot = this.eventSpot(ev)
    const rise = ev.kind === 'rise' ? ev.pads : ev.kind === 'quake' ? ev.rise ?? [] : []
    const collapse = ev.kind === 'collapse' ? ev.pads : ev.kind === 'quake' ? ev.collapse ?? [] : []
    if (ev.kind !== 'rise') this.emit({ t: 'rumble', kind: ev.kind === 'cave' ? 'cave' : 'quake', x: spot.x, z: spot.z })
    if (rise.length) this.emit({ t: 'padWarn', action: 'rise', pads: rise })
    if (collapse.length) this.emit({ t: 'padWarn', action: 'collapse', pads: collapse })
  }
  /** Pads a coming event will raise or break, for the warning markers. */
  doomedPads(): { rise: number[]; collapse: number[] } {
    const rise: number[] = [], collapse: number[] = []
    for (const ev of this.level.events) {
      if (ev.wave !== this.wave + 1) continue
      if (ev.kind === 'rise') rise.push(...ev.pads)
      else if (ev.kind === 'collapse') collapse.push(...ev.pads)
      else if (ev.kind === 'quake') { rise.push(...ev.rise ?? []); collapse.push(...ev.collapse ?? []) }
    }
    return { rise: rise.filter(p => this.padState[p] === 'hidden'), collapse: collapse.filter(p => this.padState[p] !== 'gone') }
  }
  private risePads(pads: number[]) {
    for (const pad of pads) {
      if (this.padState[pad] !== 'hidden') continue
      this.padState[pad] = 'open'
      this.emit({ t: 'pad', action: 'rise', pad, refund: 0 })
    }
  }
  /** The ground gives way: a tower standing there is refunded in full and the pad is gone for good. */
  private collapsePads(pads: number[]) {
    for (const pad of pads) {
      if (this.padState[pad] === 'gone') continue
      const tower = this.towers[pad]
      let refund = 0
      if (tower) {
        refund = tower.neutral ? 0 : tower.paid
        this.gold += refund
        for (const id of tower.units) this.removeUnit(id)
        this.mines = this.mines.filter(m => m.tower !== tower)
        for (const b of this.balloons) if (b.tower === tower.id) this.popBalloon(b)
        for (const r of this.runners) if (r.tower === tower.id) this.endRunner(r, 'leave')
        this.towers[pad] = null
      }
      this.padJams[pad] = null
      this.padState[pad] = 'gone'
      this.emit({ t: 'pad', action: 'collapse', pad, refund })
    }
  }
  private fireEvent(ev: MapEvent) {
    const map = this.level.map
    if (ev.kind === 'rise') { this.risePads(ev.pads); return }
    if (ev.kind === 'collapse') {
      const spot = this.eventSpot(ev)
      this.emit({ t: 'rumble', kind: 'quake', x: spot.x, z: spot.z })
      this.collapsePads(ev.pads)
      return
    }
    if (ev.kind === 'cave') {
      const cave = map.caves[ev.cave]
      if (!cave || this.caveOpen[ev.cave]) return
      this.caveOpen[ev.cave] = true
      this.live[cave.path] = true
      this.emit({ t: 'cave', index: ev.cave, x: cave.x, z: cave.z })
      return
    }
    // The ground shakes: walkers stumble, boulders crash onto the roads and some roll aside to be quarried.
    for (const e of this.enemies) if (!e.dead && !e.def.flying) this.stun(e, 1.5)
    const rocks: Point[] = []
    const lanes = this.paths.map((_, i) => i).filter(i => this.live[i])
    for (let k = 0; k < 4; k++) {
      const path = this.paths[lanes[Math.floor(this.rng() * lanes.length)]]
      const at = samplePath(path, path.length * (.15 + this.rng() * .7), this.tmp)
      const x = at.x, z = at.z
      rocks.push({ x, z })
      this.later(.35 + k * .18, () => {
        for (const e of this.enemies) {
          if (!e.dead && !e.def.flying && dist2(e.x, e.z, x, z) <= 1.8 * 1.8) this.damage(e, 40 * this.level.hpMul, 'physical', null, 0)
        }
      })
      // A loose boulder settles beside the road.
      for (let tries = 0; tries < 12; tries++) {
        const a = this.rng() * Math.PI * 2, r = ROAD_HALF + 1.4 + this.rng() * 2
        const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }
        if (p.x < 1 || p.z < 1 || p.x > map.width - 1 || p.z > map.height - 1) continue
        if (this.paths.some(path => projectOnPath(path, p.x, p.z).away < ROAD_HALF + .9)) continue
        if (map.pads.some(q => dist2(q.x, q.z, p.x, p.z) < (PAD_RADIUS + .9) ** 2)) continue
        if (this.nodes.some(n => n.alive && dist2(n.x, n.z, p.x, p.z) < 1.4)) continue
        const id = this.nodes.length
        this.nodes.push({ id, kind: 'stone', x: p.x, z: p.z, r: .5, h: .8, hits: 3, maxHits: 3, gold: harvestGold(9, this.n), alive: true, decor: -1 })
        this.later(.35 + k * .18, () => this.emit({ t: 'node', node: id }))
        break
      }
    }
    let detour = -1
    if (ev.detour !== undefined && map.detours[ev.detour]) {
      detour = ev.detour
      const d = map.detours[ev.detour]
      this.live[d.alt] = true
      this.live[d.base] = false
      for (let i = 0; i < this.lane.length; i++) if (this.lane[i] === d.base) this.lane[i] = d.alt
      // The two routes share every point before the break, so walkers keep their place.
      const split = this.paths[d.base].cum[d.from]
      for (const e of this.enemies) if (e.path === d.base && e.dist < split - .3) e.path = d.alt
      for (const q of this.queue) if (q.path === d.base) q.path = d.alt
      if (this.cameo?.path === d.base) this.cameo.path = d.alt
      // Rats and riders keep their place too, before the break and after it; the stretch in between takes down whoever is on it.
      const joined = this.paths[d.base].cum[d.to], ahead = this.paths[d.alt].cum[d.altTo] - joined
      this.wonder?.reroute(d.base, d.alt, split, joined, ahead)
      for (const r of this.runners) {
        if (r.path !== d.base || r.dead) continue
        if (r.dist < split - .3) r.path = d.alt
        else if (r.dist >= joined) { r.path = d.alt; r.dist += ahead }
        else if (r.out >= 1) this.endRunner(r, 'fall')
        else {
          // Its way down to the road is gone: back inside and out by the new one.
          const tower = this.towerById(r.tower), road = tower && this.roadFrom(tower)
          if (road) { r.path = road.path; r.dist = road.along; r.out = 0 }
        }
      }
    }
    this.emit({ t: 'quake', detour, rocks })
    if (ev.collapse) this.collapsePads(ev.collapse)
    if (ev.rise) this.risePads(ev.rise)
  }

  // ---------------------------------------------------------------- balloons
  private crewBalloons(tower: Tower, s: TowerStats, dt: number) {
    const want = s.balloons!.count
    let mine = 0
    for (const b of this.balloons) if (b.tower === tower.id && !b.dead) mine++
    if (mine >= want) return
    tower.cooldown -= dt
    if (tower.cooldown > 0) return
    tower.cooldown = 2.5
    tower.fireAnim = 0
    const used = new Set(this.balloons.filter(b => b.tower === tower.id).map(b => b.slot))
    let slot = 0
    while (used.has(slot)) slot++
    const h = this.head(tower)
    const b: Balloon = { id: this.id(), tower: tower.id, slot, x: tower.x, y: h.y, z: tower.z, heading: 0, target: -1, dropT: 1, carpetT: 4, dead: false }
    this.balloons.push(b)
    this.emit({ t: 'balloon', action: 'launch', x: b.x, y: b.y, z: b.z })
  }
  private popBalloon(b: Balloon) {
    if (b.dead) return
    b.dead = true
    this.emit({ t: 'balloon', action: 'pop', x: b.x, y: b.y, z: b.z })
  }
  /** The enemy closest to the castle that no other balloon of the same tower is chasing. */
  private balloonTarget(b: Balloon) {
    const taken = new Set(this.balloons.filter(o => o !== b && o.tower === b.tower && !o.dead).map(o => o.target))
    let best: Enemy | null = null, bestScore = -Infinity
    for (const e of this.enemies) {
      if (e.dead || e.veiled) continue
      const progress = e.dist / this.paths[e.path].length
      const score = progress - (taken.has(e.id) ? 1 : 0) - Math.sqrt(dist2(e.x, e.z, b.x, b.z)) * .012
      if (score > bestScore) { best = e; bestScore = score }
    }
    return best
  }
  private updateBalloons(dt: number) {
    for (const b of this.balloons) {
      if (b.dead) continue
      const tower = this.towerById(b.tower)
      const s = tower?.stats
      if (!tower || !s?.balloons) { this.popBalloon(b); continue }
      const mine = this.balloons.filter(o => o.tower === tower.id && !o.dead)
      if (mine.length > s.balloons.count && mine[mine.length - 1] === b) { this.popBalloon(b); continue }
      const jammed = this.jammed(tower)
      b.dropT -= dt
      b.carpetT -= dt
      let target = b.target >= 0 ? this.enemyById.get(b.target) : undefined
      if (jammed) target = undefined
      else if (!target || target.dead) target = this.balloonTarget(b) ?? undefined
      b.target = target?.id ?? -1
      let gx: number, gz: number, speed: number
      if (target) {
        const lead = this.lead(target, 1.2)
        gx = lead.x
        gz = lead.z
        speed = s.balloons.speed
      } else {
        const a = this.time * .3 + b.slot * 2.1
        gx = tower.x + Math.cos(a) * 1.9
        gz = tower.z + Math.sin(a) * 1.9
        speed = .9
      }
      const dx = gx - b.x, dz = gz - b.z, d = Math.hypot(dx, dz)
      const move = speed * dt
      if (d > .05) {
        if (d <= move) { b.x = gx; b.z = gz } else { b.x += dx / d * move; b.z += dz / d * move }
        b.heading = Math.atan2(dx, dz)
      }
      b.y = 3.5 + Math.sin(this.time * 1.3 + b.id) * .15
      if (jammed) continue
      if (b.dropT <= 0) {
        const victim = this.nearestEnemy(b.x, b.z, 1.6, true, true)
        if (victim) {
          b.dropT = s.interval
          this.dropBomb(tower, s, b, this.lead(victim, .55), victim.id)
        }
      }
      const carpet = s.balloons.carpet
      if (carpet && target && b.carpetT <= 0 && dist2(target.x, target.z, b.x, b.z) < 2.6 * 2.6) {
        b.carpetT = carpet.cd
        const path = this.paths[target.path]
        for (let k = 0; k < carpet.count; k++) {
          const at = samplePath(path, Math.min(path.length, target.dist + (k - 1) * 1.1), this.tmp)
          const spot = { x: at.x, z: at.z }
          this.later(k * .18, () => this.dropBomb(tower, s, b, spot))
        }
      }
    }
    if (this.balloons.some(b => b.dead)) this.balloons = this.balloons.filter(b => !b.dead)
  }
  // -------------------------------------------------------------- runners
  /** Where a tower's own units come out of its door, and where they reach each open road. */
  private roadFrom(tower: Tower, prefer?: (path: number) => boolean) {
    let best = -1, along = 0, away = Infinity
    this.paths.forEach((path, i) => {
      if (!this.live[i]) return
      const hit = projectOnPath(path, tower.x, tower.z)
      const score = hit.away - (prefer?.(i) ? 4 : 0)
      if (score < away) { best = i; along = hit.along; away = score }
    })
    return { path: best, along }
  }
  private sendRunners(tower: Tower, s: TowerStats, dt: number) {
    const r = s.runners!
    if (tower.disabledT > 0) return
    const mine = this.runners.filter(o => o.tower === tower.id && !o.dead)
    tower.cooldown -= dt * (this.rallyT > 0 ? this.rallyMul : 1)
    if (tower.cooldown > 0 || mine.length >= r.count || this.phase !== 'play') return
    tower.cooldown = s.interval
    tower.fireAnim = 0
    let slot = 0
    while (mine.some(o => o.slot === slot)) slot++
    this.runOut(tower, slot)
  }
  private runOut(tower: Tower, slot: number) {
    const r = tower.stats.runners!
    const from = this.roadFrom(tower)
    const door = samplePath(this.paths[from.path], from.along, this.tmp)
    const heading = Math.atan2(door.x - tower.x, door.z - tower.z)
    this.runners.push({
      id: this.id(), tower: tower.id, model: r.model, tint: r.tint, path: from.path, dist: from.along, lateral: (this.rng() - .5) * 1.4, out: 0, slot,
      x: tower.x, z: tower.z, heading, hp: (r.hp ?? 1) * this.vigor, maxHp: (r.hp ?? 1) * this.vigor,
      target: -1, seekT: 0, shotT: .4, attackAnim: 9, age: 0, moving: false, dead: false,
    })
    tower.aim = heading
    this.emit({ t: 'runner', action: 'out', model: r.model, x: tower.x, z: tower.z, heading })
  }
  private endRunner(r: Runner, action: 'leave' | 'fall') {
    if (r.dead) return
    r.dead = true
    this.emit({ t: 'runner', action, model: r.model, x: r.x, z: r.z, heading: r.heading })
  }
  /** The ground enemy a rat goes for: the nearest along its own road, or one on another road that runs past its den while it
   * waits there, or that shares the stretch it is running on. */
  private ratTarget(r: Runner, tower: Tower): Enemy | null {
    let best: Enemy | null = null, bestScore = Infinity
    const home = r.out <= .6
    const doors = home || r.out >= 1 ? this.paths.map((path, i) => {
      if (i === r.path || !this.live[i]) return null
      const hit = home ? projectOnPath(path, tower.x, tower.z) : projectOnPath(path, r.x, r.z)
      return hit.away <= (home ? 7 : ROAD_HALF) ? hit : null
    }) : null
    // Litter mates spread out over the column instead of all chasing its first soldier.
    const taken = new Map<number, number>()
    for (const o of this.runners) if (o !== r && !o.dead && o.target >= 0) taken.set(o.target, (taken.get(o.target) ?? 0) + 1)
    for (const e of this.enemies) {
      if (e.dead || e.veiled || e.def.flying) continue
      let gap: number
      if (e.path === r.path) gap = Math.abs(e.dist - r.dist)
      else {
        const door = doors?.[e.path]
        if (!door) continue
        gap = Math.abs(e.dist - door.along) + (home ? door.away : 0)
      }
      const score = gap + (taken.get(e.id) ?? 0) * 2.5
      if (score < bestScore) { best = e; bestScore = score }
    }
    return best
  }
  private updateRunners(dt: number) {
    for (const r of this.runners) {
      if (r.dead) continue
      const tower = this.towerById(r.tower), s = tower?.stats, stats = s?.runners
      if (!tower || !s || !stats) { this.endRunner(r, 'leave'); continue }
      r.age += dt
      r.attackAnim += dt
      if (r.model === 'bombrat') this.runRat(r, tower, s, stats, dt)
      else this.rideOut(r, tower, s, stats, dt)
    }
    if (this.runners.some(r => r.dead)) this.runners = this.runners.filter(r => !r.dead)
  }
  /** Moves a runner to its place: beside the road from the tower's door while out < 1, then along the road. */
  private placeRunner(r: Runner, tower: Tower, face: number | null) {
    const p = samplePath(this.paths[r.path], r.dist, this.tmp)
    const rx = p.x - p.dz * r.lateral, rz = p.z + p.dx * r.lateral
    const x = lerp(tower.x, rx, r.out), z = lerp(tower.z, rz, r.out)
    if (face !== null) r.heading = face
    else if (Math.hypot(x - r.x, z - r.z) > 1e-4) r.heading = Math.atan2(x - r.x, z - r.z)
    r.x = x
    r.z = z
  }
  private runRat(r: Runner, tower: Tower, s: TowerStats, stats: RunnerStats, dt: number) {
    let target = r.target >= 0 ? this.enemyById.get(r.target) : undefined
    if (target?.dead) target = undefined
    if ((r.seekT -= dt) <= 0 || !target) {
      if (r.seekT <= 0) { r.seekT = .4; target = this.ratTarget(r, tower) ?? undefined }
    }
    r.target = target?.id ?? -1
    if (!target) {
      // Nobody on the road: the litter mills about in front of the den and those already out trot home.
      if (r.out > .55) { r.out = Math.max(.55, r.out - dt * .8); r.moving = true } else {
        r.out = Math.min(.55, r.out + dt * .9)
        r.moving = Math.sin(r.age * 1.3 + r.id) > .55
      }
      const mill = Math.sin(r.age * .9 + r.slot * 2.1) * .5
      r.lateral += (mill + (r.slot - (stats.count - 1) / 2) * .5 - r.lateral) * Math.min(1, dt * 2)
      this.placeRunner(r, tower, null)
      return
    }
    r.moving = true
    if (target.path !== r.path && r.out >= 1) {
      // Both roads run together here: it carries on along the other one from where it stands.
      r.path = target.path
      r.dist = projectOnPath(this.paths[r.path], r.x, r.z).along
      const p = samplePath(this.paths[r.path], r.dist, this.tmp)
      r.lateral = (r.z - p.z) * p.dx - (r.x - p.x) * p.dz
    } else if (target.path !== r.path && r.out > .2) {
      // The way to that road starts at the den's door.
      r.out = Math.max(.2, r.out - stats.speed * dt / Math.max(.5, projectOnPath(this.paths[r.path], tower.x, tower.z).away))
      this.placeRunner(r, tower, null)
      return
    } else if (target.path !== r.path) {
      r.path = target.path
      r.dist = projectOnPath(this.paths[r.path], tower.x, tower.z).along
    }
    if (r.out < 1) {
      const gap = Math.max(.5, projectOnPath(this.paths[r.path], tower.x, tower.z).away)
      r.out = Math.min(1, r.out + stats.speed * dt / gap)
    } else {
      const ahead = target.dist - r.dist
      r.dist = Math.max(0, Math.min(this.paths[r.path].length - 1, r.dist + Math.sign(ahead) * Math.min(Math.abs(ahead), stats.speed * dt)))
    }
    r.lateral += (target.lateral - r.lateral) * Math.min(1, dt * 3)
    this.placeRunner(r, tower, null)
    for (const e of this.enemies) {
      if (e.dead || e.def.flying || this.slips(e)) continue
      const reach = .45 + e.def.scale * .2
      if (dist2(e.x, e.z, r.x, r.z) > reach * reach) continue
      r.dead = true
      const bomb = this.projectile('ballistic', 'rat', tower, null, s, r.x, .3, r.z, r.x, 0, r.z, this.roll(s.dmg), s.type)
      bomb.done = true
      this.explode(bomb, r.x, r.z, s.splash, bomb.dmg, 'rat')
      return
    }
  }
  private rideOut(r: Runner, tower: Tower, s: TowerStats, stats: RunnerStats, dt: number) {
    const reach = stats.reach ?? 5, path = this.paths[r.path]
    if (r.out < 1) {
      r.moving = true
      r.out = Math.min(1, r.out + stats.speed * dt / Math.max(.5, projectOnPath(path, tower.x, tower.z).away))
      this.placeRunner(r, tower, null)
      return
    }
    // Whatever gets close enough to grab the reins hurts the rider.
    let near = Infinity
    for (const e of this.enemies) {
      if (e.dead || e.def.flying) continue
      const d = dist2(e.x, e.z, r.x, r.z)
      near = Math.min(near, d)
      if (d < .8 && e.blockUnit < 0) r.hp -= (e.def.dmg[0] + e.def.dmg[1]) / 2 / e.def.interval * e.dmgMul * dt
    }
    if (r.hp <= 0) { this.endRunner(r, 'fall'); return }
    const target = this.nearestEnemy(r.x, r.z, reach, true, true)
    r.target = target?.id ?? -1
    r.shotT -= dt
    let step = 0
    if (target) {
      // Parthian tactics: hold at bow range, and fall back from anything that comes close, still shooting.
      if (near < 2.6 * 2.6) step = 1
      else if (dist2(target.x, target.z, r.x, r.z) > reach * reach * .6) step = -1
      if (r.shotT <= 0) {
        r.shotT = stats.reload ?? 1.2
        r.attackAnim = 0
        const list = (stats.volley ?? 1) > 1
          ? this.enemies.filter(e => !e.dead && !this.unseen(e, r.x, r.z) && dist2(e.x, e.z, r.x, r.z) <= reach * reach).sort((a, b) => dist2(a.x, a.z, r.x, r.z) - dist2(b.x, b.z, r.x, r.z)).slice(0, stats.volley)
          : [target]
        for (const e of list) this.launchHoming('rider', tower, null, s, r.x, 1.25, r.z, e, 19, this.roll(s.dmg) * (e === list[0] ? 1 : s.secondaryMul ?? 1), s.type, 0)
        this.emit({ t: 'shot', ...badge(tower), style: 'rider', x: r.x, y: 1.25, z: r.z, tx: target.x, ty: target.y, tz: target.z, color: TOWERS[tower.kind].color })
      }
    } else step = -1
    r.dist = Math.min(path.length - 5, r.dist + step * stats.speed * (step > 0 ? .8 : 1) * dt)
    r.moving = step !== 0
    r.lateral += (Math.sin(r.age * .7 + r.id) * .8 - r.lateral) * Math.min(1, dt)
    // Nobody left to shoot all the way to the enemy's gate: the rider leaves the map there.
    if (r.dist <= .4) { r.dist = 0; this.placeRunner(r, tower, null); this.endRunner(r, 'leave'); return }
    this.placeRunner(r, tower, target ? Math.atan2(target.x - r.x, target.z - r.z) : null)
  }
  private dropBomb(tower: Tower, s: TowerStats, b: Balloon, at: Point, victim = -1) {
    const p = this.projectile('ballistic', 'balloon', tower, null, s, b.x, b.y - .5, b.z, at.x, 0, at.z, this.roll(s.dmg), s.type)
    p.target = victim
    p.dur = .55
    p.arc = 0
    this.emit({ t: 'shot', ...badge(tower), style: 'balloon', x: b.x, y: b.y - .5, z: b.z, tx: at.x, ty: 0, tz: at.z, color: TOWERS[tower.kind].color })
  }

  private cleanup() {
    if (this.enemies.some(e => e.dead)) {
      for (const e of this.enemies) if (e.dead) { this.enemyById.delete(e.id); this.escorts.delete(e) }
      this.enemies = this.enemies.filter(e => !e.dead)
      if (this.level.rivals) this.arts.sweep()
      this.heroArts?.sweep()
      this.evade?.sweep()
      this.tricks?.sweep()
    }
  }

  // ---------------------------------------------------------------- UI helpers
  upcoming(index = this.wave) {
    const def = this.waveAt(index)
    if (!def) return null
    const counts = new Map<string, number>()
    for (const g of def.groups) counts.set(g.kind, (counts.get(g.kind) ?? 0) + g.count)
    const orders = this.orders?.index === index ? this.orders : undefined
    return { index, tactics: !!this.level.tactics, tacticsStage: tacticsStage(this.level, index + 1), horde: !!def.horde, boss: def.boss, elite: !!def.elite, theme: def.theme, host: def.host, armies: def.armies, orders, plan: def.plan, encounter: def.encounter, groups: [...counts.entries()].map(([kind, count]) => ({ kind, count })) }
  }
  /** The rivals the player has to reckon with now: the level's own companies, the next wave's, and any still on an endless road. */
  companies(): RivalKind[] {
    if (!this.level.rivals) return []
    const out = new Set<RivalKind>(this.level.armies)
    for (const kind of this.upcoming()?.armies ?? []) out.add(kind)
    if (this.level.endless) for (const e of this.enemies) if (e.rival && !e.dead) out.add(e.kind as RivalKind)
    return [...out]
  }
  boss() {
    let best: Enemy | null = null
    for (const e of this.enemies) if (e.def.boss && (!best || (e.def.boss ?? 0) > (best.def.boss ?? 0))) best = e
    return best
  }
}

function segmentDistance(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, len = dx * dx + dz * dz
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len)) : 0
  return Math.hypot(px - ax - dx * t, pz - az - dz * t)
}
