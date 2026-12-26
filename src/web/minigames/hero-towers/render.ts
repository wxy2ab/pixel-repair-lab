// three.js view of a running Engine. It owns the scene, camera, instancing and
// effects; the React component feeds it engine events and pointer input.
import * as THREE from 'three'
import { ENEMIES } from './enemies'
import { ELEMENT_COLORS, samplePath, type Enemy, type Engine, type GameEvent, type PadState, type Projectile, type Tower } from './engine'
import { ActSigns, type ActEvent } from './actSigns'
import { AimView } from './aimView'
import type { BattleView, Pick, Selection } from './battleView'
import { AirDrops } from './airdrop'
import { Ambience } from './ambience'
import { lordAction, lordForm, lordMatrix } from './lordRig'
import type { LordPose } from './lordPose'
import { ASCEND_SECONDS } from './bossDuels'
import { Batch, JointBatch, type Pose } from './batches'
import { bossBody, chisel, crestAt, extentOf, FACET, WING_MOUNT, type BossBody } from './bosslook'
import { blowOf, burstsOf, deathStyle, deathStyleOf, Fallen, NO_BLOW, type Blow } from './fallen'
import { Fields, RISES } from './fields'
import { Effects } from './fx'
import { CastleDress, castleLook } from './castleSkins'
import { CastleWorks } from './castleWorks'
import { HeroArtsView } from './heroArtsView'
import type { ArtEvent } from './heroArts'
import { cycleOf, disposeGaits, gaitMaterial, gaitOf, lordMaterial, strideOf, type GaitKind } from './gait'
import { COMES_OUT, Gates } from './gates'
import { heroGrowthStage, growthModel } from './heroGrowth'
import { towerShotScale } from './towerPower'
import { HERO_SKILLS } from './hero'
import { laid } from './laid'
import { coatOf, grownMen, roofOf } from './livery'
import { distanceToPaths, PAD_RADIUS, ROAD_HALF } from './maps'
import { fallbackGeometry, ModelLibrary, type Shapes } from './models'
import { BossEntrance, Footprints, HeroStride } from './motion'
import { strangeTree } from './orchard'
import { equippedRewards, type Reward } from './rewards'
import { planRoads, type RoadLayout } from './roads'
import { RoadView } from './roadview'
import { RivalVfx } from './rivalVfx'
import type { RivalEvent } from './rivalArts'
import { ScoutCrow } from './scoutCrow'
import { BIOMES, moodLook, SceneryView, type DecorSlot, type Look, type Palette } from './scenery3d'
import { skinShapes, TOWER_MODEL } from './skins'
import type { TetherKind } from './tethers'
import { toneOf } from './tones'
import { TowerLife } from './towerlife'
import { mixSize, rankOf, TOWER_RANKS, towerSize, type Size } from './towerSize'
import { TOWERS } from './towers'
import type { TrickEvent } from './trickArts'
import { figureWalks, TrickVfx } from './trickVfx'
import type { Biome, CastleStyle, EnemyDef, JamMode, Point, ResourceKind, TowerKind } from './types'
import { DRESSED } from './backdrop'
import { Vignettes } from './vignettes'
import { WonderView } from './wonderView'

const batchName = (model: string, body: BossBody | null) => body ? `${model}#${body.tier}` : model
/** Figures of a body on the move: whoever dies as one of them falls as himself. */
const AFOOT = new Set(['leap', 'ball', 'wheel', 'full'])
const figureName = (model: string, joint: string, clear: boolean) => model + (joint && ':' + joint) + (clear ? '#clear' : '')
const AIMED: TowerKind[] = ['archer', 'cannon', 'bomb', 'fire', 'ballista', 'rocket', 'watchtower']
const SPINNING: TowerKind[] = ['mage', 'lightning', 'elemental', 'binding', 'sentinel']
/** Where the dragon rider's right wing hinges on its body (scene axes). */
const DRAKE_WING: [number, number, number] = [.17, .12, -.1]
const CHIP_COLOR: Record<ResourceKind, string> = { wood: '#a0703f', stone: '#9a958e', crystal: '#c58bff' }
const JAM_GLYPH: Record<JamMode, string> = { rubble: '⛏', seal: '🔒', ice: '❄' }
/** Heads that sit a little behind the middle of their tower. */
const HEAD_BACK: Partial<Record<TowerKind, number>> = { ratnest: -.05, outriders: -.1 }
/** Half width of each castle across its gate, for the banners beside it. */
const CASTLE_HALF: Record<CastleStyle, number> = { keep: 2.7, citadel: 3.5, palace: 3.75, greatgate: 3 }
/** Height of the turning gun on walls that shoot, and how high their health bar floats. */
const WALL_HEAD: Partial<Record<string, number>> = { archwall: 2.45, cannonwall: 1.95, fortress: 3.25 }
const WALL_BAR: Partial<Record<string, number>> = { archwall: 3.6, cannonwall: 2.9, fortress: 4.6 }
const easeOutBack = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2
export type RoarEvent = Extract<GameEvent, { t: 'roar' }>
const FLYER_ALTITUDE_FIX: Record<string, number> = { gargoyle: .3, dragon: .6 }
// The battle is watched from a high camera, so enemies, soldiers and the hero are drawn larger than the sizes the
// engine fights with (melee reach, hit radii and aim points stay as they are). Bosses are sized by rank in bosslook.ts.
const ENEMY_LOOK = 1.35, UNIT_LOOK = 1.35, HERO_LOOK = 1.3
const STATUS = {
  slow: new THREE.Color(.62, .82, 1.35), burn: new THREE.Color(1.35, .8, .5), poison: new THREE.Color(.75, 1.25, .6),
  ward: new THREE.Color(1.3, 1.12, .66), haste: new THREE.Color(.72, 1.28, 1.23), mark: new THREE.Color(1.1, .75, 1.3), stun: new THREE.Color(1.25, 1.2, .7),
  rage: new THREE.Color(1.45, .66, .56), focus: new THREE.Color(1.28, 1.18, .65),
}

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3()
const _spot = { x: 0, z: 0, dx: 0, dz: 1 }
const _c = new THREE.Color(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0)
/** The body an enemy was drawn with, for whatever it carries. */
const _worn = new THREE.Matrix4(), _wornTint = new THREE.Color()

/**
 * An enemy's tint multiplies every colour of its model, so a dark tint would leave only a black
 * silhouette. The tint keeps its hue and is lifted until its strongest channel passes half light.
 */
const TINT_FLOOR = .5
function enemyTint(tint: string | undefined): THREE.Color {
  _c.set(tint ?? '#ffffff')
  const top = Math.max(_c.r, _c.g, _c.b)
  if (top <= 0) _c.setScalar(TINT_FLOOR)
  else if (top < TINT_FLOOR) _c.multiplyScalar(TINT_FLOOR / top)
  return _c
}

function mirrorX(source: THREE.BufferGeometry) {
  const g = source.clone()
  const pos = g.attributes.position.array as Float32Array
  const col = g.attributes.color?.array as Float32Array | undefined
  for (let i = 0; i < pos.length; i += 3) pos[i] = -pos[i]
  // Reverse the winding so the mirrored copy keeps outward faces.
  for (let i = 0; i < pos.length; i += 9) {
    for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t }
    if (col) for (let k = 0; k < 3; k++) { const t = col[i + 3 + k]; col[i + 3 + k] = col[i + 6 + k]; col[i + 6 + k] = t }
  }
  g.computeVertexNormals()
  return g
}

interface TowerView {
  tower: Tower; group: THREE.Group; head: THREE.Group | null; headY: number; tiers: THREE.Object3D[][]; master: THREE.Object3D[]
  trim: THREE.MeshLambertMaterial; level: number; spec: string | null; bounce: number; lock: THREE.Mesh
  life: TowerLife; shot: number; droop: number; body: THREE.Group
  /** Height of the model at each rank, how large it is drawn now, what it grows from and how far it has got. */
  tops: number[]; size: Size; from: Size; grown: number
  /** Still going up for the first time. */
  rising: boolean
}
/** How fast wings beat, and how far: iron is heavy, a moth flutters, a bee's wings are a blur. */
const PLAIN_WINGS = [9, .6] as const
const WING_BEAT: Partial<Record<string, readonly [number, number]>> = {
  dragon: [4.5, .45], bat: [16, .6], ironwing: [6.6, .6], spellmoth: [13, .8], swooper: [8, .6], stormpetrel: [13, .6], vulture: [5.5, .5], dreadowl: [6.5, .55], emberchick: [16, .6],
  cloudray: [3.6, .5], dragonfly: [26, .25], hivequeen: [24, .35], bee: [30, .4], silkmoth: [6.5, .7],
}
/** Colour of the circle an enemy caster draws for each ability. */
const ABILITY_RUNE: Partial<Record<string, string>> = {
  heal: '#7dffa0', selfHeal: '#7dffa0', fortify: '#ffd977', drop: '#ff9b6a', summon: '#b06cff', disable: '#c77dff', haste: '#53f8ed', shield: '#9fd8ff', revive: '#ffe28a', blink: '#c39bff',
}
/** What the renderer last drew of an enemy: where it stood and what was afflicting it, for its death and its strikes. */
interface LastEnemy {
  lord?: string; pose?: LordPose
  model: string; x: number; y: number; z: number; heading: number; scale: number; flying: boolean; tint?: string; gate: boolean
  burn: boolean; chill: boolean; poison: boolean; anim: number; h: number; boss: boolean
  /** Its walk: where it was, the phase of its steps, how much of a walk it is in, the way it faces and how fast it turns. */
  px: number; pz: number; walk: number; amp: number; face: number; bank: number
  /** A boss's drawn body, and the top of whatever it is, for bars, names and speech. */
  body: BossBody | null; top: number
  /** The point just over it on screen, height and depth in the world: a long body reaches further up the picture than its middle. */
  overY: number; overZ: number
  /** Footfalls counted so far. */
  beats?: number
  /** What the binding tower has thrown round it. */
  bound?: { kind: TetherKind; tint: THREE.Color }
  wake?: string
  /** Seconds into its reaction to a hit, what kind, and the engine's hit clocks when last looked at. */
  react: number; how: Reaction; hurt: number; resist: number
  /** How far it crouches, and how high its last leap has carried it. */
  duck: number; air: number
  /** The figure of its model that stood for it, how much its trick adds to its height, and whether it leaves no body behind. */
  joint: string; more: number; gone: boolean
  /** How far a blow throws it: 1 for a runt. */
  light: number
}
/** A hit makes light bodies hop back and heavy ones stagger; armour, magic resistance and shields turn it away. */
type Reaction = 'flinch' | 'brace' | 'parry'
interface LastUnit {
  model: string; x: number; z: number; heading: number; scale: number; tint?: string; coat?: string
  walk: number; amp: number; face: number; hp: number; react: number; how: Reaction
}
interface UnitGhost { model: string; x: number; z: number; heading: number; scale: number; tint?: string; coat?: string; t: number }

export class HeroTowersRenderer implements BattleView {
  readonly renderer: THREE.WebGLRenderer
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(42, 1, .5, 220)
  readonly fx: Effects
  private lib: ModelLibrary
  private solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  /** The same with a light along the edges, for big bosses (see gait.ts). */
  private lordSolid = lordMaterial()
  private bossSolid = Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), { defines: { HT_RIM: '' } })
  private solidDouble = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })
  /** Night walkers no tower can see: the player still makes out a shadow. */
  private shade = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: .42, color: 0x7a6ab0 })
  private shadeGlow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: .55 })
  /** Ghosts, images and bells: whatever the eye goes through. */
  private clear = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: .52 })
  private glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  private world = new THREE.Group()
  private dynamic = new THREE.Group()
  private enemyBatches = new Map<string, JointBatch>()
  private unitBatches = new Map<string, JointBatch>()
  private towerViews = new Map<number, TowerView>()
  private barrierViews = new Map<number, { group: THREE.Group; head: THREE.Group | null }>()
  private padMeshes: THREE.InstancedMesh[] = []
  private padRot: number[] = []
  private padSeen: PadState[] = []
  private padAnim = new Map<number, { kind: 'rise' | 'sink' | 'repair'; t: number }>()
  private ruinViews = new Map<number, THREE.Group>()
  private ruinBadges = new Map<number, HTMLElement>()
  private padMarks = new Map<number, THREE.Mesh>()
  private padMarkGeo = new THREE.RingGeometry(.84, 1, 40).rotateX(-Math.PI / 2)
  private guardRings: Batch
  private signs: ActSigns
  private lobs: { obj: THREE.Group; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number }[] = []
  private castleHome = new THREE.Vector3()
  private banner = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: '#5a8be0' })
  private heroTrim = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: '#e8b04a' })
  private hero: { growth: THREE.Group[]; group: THREE.Group; body: THREE.Group; arm: THREE.Group; ring: THREE.Mesh; drake: THREE.Group; wingR: THREE.Group; wingL: THREE.Group; bear: THREE.Group }
  private shadows: Batch
  /** Width and length of each model's soft shadow at scale 1. */
  private footprints = new Map<string, [number, number]>()
  private hpBack: Batch
  private hpFill: Batch
  /** What old hands wear beside their health bar. */
  private chevrons: Batch
  private sweat: Batch
  private shields: Batch
  private projectileBatches = new Map<string, Batch>()
  private mineBatch: Batch
  private readonly fields = new Fields()
  private fallen: Fallen
  private lastEnemies = new Map<number, LastEnemy>()
  /** Kills reported this frame, so the enemies that vanish with them fall the way their body falls. */
  private kills: { x: number; z: number; model: string; blow: Blow }[] = []
  private lastUnits = new Map<number, LastUnit>()
  private unitGhosts: UnitGhost[] = []
  private unitDeaths: Point[] = []
  /** Seconds left of the hero's casting pose. */
  private castT = 0
  private castHeading = 0
  private swingT = 0
  private swingHeading = 0
  private heroPose = new THREE.Vector4()
  private stride: HeroStride
  private tracks: Footprints
  private tree: number
  private simTime: number
  private simStep = 0
  private entrance = new BossEntrance()
  private prevProjectile = new Map<number, { at: THREE.Vector3; style: Projectile['style']; element: number; motion: Projectile['motion']; lead?: THREE.Vector3; pierced?: number; skin?:Reward; level?:number; splash?:boolean; rise?: number; tone?: string }>()
  private rangeRing: THREE.Mesh
  private rangeDisc: THREE.Mesh
  private padRing: THREE.Mesh
  private rallyFlag: THREE.Group
  private aim: AimView
  private moveMarker: THREE.Mesh
  private moveT = 9
  private castle: THREE.Group
  private castleWorks: CastleWorks
  private castleDress?: CastleDress
  private castleHit = 0
  private width = 1
  private height = 1
  private time = 0
  private trauma = 0
  private displayedTrauma = 0
  private ray = new THREE.Raycaster()
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  target = new THREE.Vector3()
  distance = 26
  minDistance = 9
  maxDistance = 48
  follow = false
  private pitch = 1.02
  private overlay: HTMLElement | null
  private roadObjects: THREE.Object3D[][] = []
  private closedRoads: THREE.Group[] = []
  private gates: Gates
  private drops: AirDrops
  private rivals: RivalVfx
  private tricks: TrickVfx
  private arts: HeroArtsView
  private crow: ScoutCrow
  private caveViews: { group: THREE.Group; seal: THREE.Group | null; shake: number }[] = []
  private decorSlots: DecorSlot[] = []
  private scenery: SceneryView
  private ambience: Ambience
  private look: Look
  private hemi: THREE.HemisphereLight
  private sun: THREE.DirectionalLight
  private shadowDue = 0
  private nodeViews = new Map<number, THREE.Group>()
  private nodeAnim = new Map<number, { shake: number; fall: number; dir: number }>()
  private nodePop = new Map<number, number>()
  private harvestRing: THREE.Mesh
  private vignettes: Vignettes
  private readonly wonders: WonderView | null
  private jamViews = new Map<number, { mode: JamMode; group: THREE.Group; pieces: THREE.Object3D[]; spin: THREE.Object3D | null }>()
  private jamBadges = new Map<number, { el: HTMLElement; text: string }>()
  private throws: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = []
  private bubbles: { el: HTMLElement; enemy: number; x: number; y: number; z: number; t: number }[] = []
  private falling: { x: number; y: number; z: number; t: number }[] = []
  private boulders: { group: THREE.Group; x: number; z: number; t: number; delay: number }[] = []
  private launches: { x: number; z: number; t: number }[] = []
  /** Floating word shown when a rider loses its mount. */
  dismountText = '!'
  /** Supplies the taunt a boss shouts, in the player's language. */
  bubbleText: ((ev: RoarEvent) => string) | null = null
  /** Names a skill in the player's language; shown over a boss as it uses one. */
  abilityText: ((kind: string) => string) | null = null
  /** Says in a word what a rival has just done to a tower's work. */
  set actText(words: (ev: ActEvent) => string) { this.signs.words = words }
  set rivalText(words: ((ev: RivalEvent, by: Enemy | undefined) => string) | null) { this.rivals.words = words }
  /** Names a newcomer's trick, and says what somebody is doing to a tower. */
  set trickText(words: ((ev: TrickEvent) => string) | null) { this.tricks.words = words }
  set towerText(words: TrickVfx['towerWords']) { this.tricks.towerWords = words }
  /** Names what one of the hero's own skills has just done. */
  set artText(words: ((ev: ArtEvent) => string) | null) { this.arts.words = words }
  /** What the front rank shouts as it jumps out of the way. */
  dodgeText = '!'
  private dodgeAt = -9
  private named = { id: -1, at: -9, row: 0 }

  constructor(canvas: HTMLCanvasElement, overlay: HTMLElement | null, shapes: Shapes, private engine: Engine) {
    this.overlay = overlay
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    const rewards = equippedRewards()
    const outfits = Object.values(rewards.towers)
    const costume = rewards.heroes[engine.hero.id]
    if (costume) outfits.push(costume)
    if (rewards.castle) outfits.push(rewards.castle)
    this.lib = new ModelLibrary(skinShapes(shapes, outfits))
    this.fx = new Effects(overlay)
    this.fx.vfx.equip(rewards.kill, rewards.aura)
    this.fx.vfx.equipWeapons(costume, rewards.towers)
    this.scene.add(this.world, this.dynamic, this.fx.group)
    const map = engine.level.map
    const palette = BIOMES[map.biome]
    // Each level has its own time of day: it sets the sky, fog, sun and how brightly lamps glow.
    const look = this.look = moodLook(palette, map.scene.mood, map.scene.weather)
    this.scene.background = look.sky.clone()
    this.scene.fog = new THREE.Fog(look.fog, 45, 120)
    const hemi = this.hemi = new THREE.HemisphereLight(look.hemiSky, look.hemiGround, look.hemiIntensity)
    const sun = this.sun = new THREE.DirectionalLight(look.sun, look.sunIntensity)
    const mid = new THREE.Vector3(map.width / 2, 0, map.height / 2)
    sun.position.copy(mid).addScaledVector(look.sunDir, 60)
    sun.target.position.copy(mid)
    this.scene.add(hemi, sun, sun.target)
    // Static shadows: drawn once and redrawn only when towers or scenery change.
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.needsUpdate = true
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const reach = Math.hypot(map.width, map.height) / 2 + 12
    const cam = sun.shadow.camera
    cam.left = -reach; cam.right = reach; cam.top = reach; cam.bottom = -reach; cam.near = 1; cam.far = 140
    cam.updateProjectionMatrix()
    sun.shadow.bias = -.0006
    sun.shadow.normalBias = .04
    // Roads are drawn wider wherever the map leaves room; bridges, walkways and lamps follow their new edges.
    const roads = planRoads(map)
    this.scenery = new SceneryView(map, palette, look, this.lib, this.world, this.solid, this.glow, roads)
    this.decorSlots = this.scenery.decorSlots
    // Resuming a battle skips the original chopping events. Restore the cleared terrain directly.
    for (const node of engine.nodes) if (!node.alive && node.decor >= 0) {
      this.placeNode(node, 0, 0, 0, 0, 0)
      if (node.kind === 'wood') this.addStump(node)
    }
    this.tree = strangeTree(engine.level)
    if (engine.nodes[this.tree]?.alive) {
      const slot = this.decorSlots[engine.nodes[this.tree].decor]
      // One tree has violet leaves. Tint its own instance, keeping the rest of the orchard intact.
      for (const mesh of slot.meshes) {
        mesh.setColorAt(slot.k, _c.setRGB(4.8, .25, 16))
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    }
    this.tracks = new Footprints(map.biome)
    this.dynamic.add(this.tracks.mesh, this.fields.mesh)
    this.buildRoads(palette, roads)
    this.castle = this.buildCastle()
    this.castleWorks = new CastleWorks(this.castle, map.scene.castle.style, engine.castleLevel, this.solid,
      () => this.meshesFor('ballista', 'head'), rewards.castle && castleLook(rewards.castle.variant).works)
    if (rewards.castle) {
      const { x, z } = this.castle.position, c = Math.cos(this.castle.rotation.y), s = Math.sin(this.castle.rotation.y)
      this.castleDress = new CastleDress(this.castle, this.lib.has(map.scene.castle.style) ? map.scene.castle.style : 'keep', rewards.castle.variant, this.solid, this.glow,
        // Nothing may stand in a road, on a tower pad or under what a map keeps by its castle.
        (lx, lz, r) => {
          const p = { x: x + lx * c + lz * s, z: z - lx * s + lz * c }
          return distanceToPaths(p, map.paths) > ROAD_HALF + r + .2 && map.pads.every(pad => Math.hypot(pad.x - p.x, pad.z - p.z) > PAD_RADIUS * 1.3 + r)
        })
      this.banner.color.set(rewards.castle.colors[1])
    }
    const parts = {
      has: (model: string, joint?: string) => this.lib.has(model, joint),
      model: (model: string, color: string) => this.staticModel(model, color, 'tower'),
      joint: (model: string, joint: string) => { const g = new THREE.Group(); for (const m of this.meshesFor(model, joint)) g.add(m); return g },
    }
    this.gates = new Gates(map, parts, this.world)
    this.drops = new AirDrops(parts, this.dynamic)
    this.signs = new ActSigns(engine, this.dynamic, this.fx)
    this.rivals = new RivalVfx(this.fx, this.dynamic, mixColor(palette.road, palette.ground[1], .35))
    this.tricks = new TrickVfx(engine, this.fx, this.dynamic, { figure: (model, joint, clear) => this.figure(model, joint, clear), shape: this.shapeOf, shake: power => this.shake(power) })
    this.fallen = new Fallen(this.fx, this.dynamic, power => this.shake(power), trace => this.lib.get('remains', trace).solid, p => this.scenery.splashAt(p), (p, r) => this.scenery.offWalls(this.offPads(p, r), r))
    this.crow = new ScoutCrow(parts, this.dynamic)
    this.arts = new HeroArtsView(engine, { ...parts, double: this.solidDouble, body: id => {
      const l = this.lastEnemies.get(id)
      return l ? { x: l.x, y: l.y, z: l.z, tall: l.top - l.y, wide: l.body ? l.body.w : Math.max(...(this.footprints.get(l.model) ?? [.8, .8])) * l.scale * .5 } : null
    } }, this.dynamic, this.fx)
    this.buildPads()
    this.buildCaves()
    const planks = engine.level.map.decor.filter(d => d.model === 'plankway')
    this.wonders = engine.wonder && new WonderView(engine, engine.wonder, {
      has: (model, joint) => this.lib.has(model, joint) || (!joint && this.lib.joints(model).length > 0), joints: model => this.lib.joints(model), shape: (model, joint) => this.lib.get(model, joint),
      solid: this.solid, glow: this.glow, roof: (x, z) => this.roofAt(x, z), deck: (x, z) => planks.some(d => (d.x - x) ** 2 + (d.z - z) ** 2 < 1.3) ? .08 : 0, wide: (x, z) => this.roadWidth(roads, x, z), shake: power => this.shake(power), screen: (x, y, z) => this.screenOf(x, y, z), shadows: () => this.refreshShadows(),
    }, this.dynamic, this.fx, overlay)
    this.vignettes = new Vignettes(map, { ...parts, solid: this.solid, water: f => this.scenery.waterMaterial(f) }, this.world, this.fx)
    this.ambience = new Ambience(map, look, this.scenery.emitters)
    this.scene.add(this.ambience.group)

    // Pulled well towards the camera in depth: the road's own layers are pulled forward too and would hide them.
    this.shadows = new Batch(new THREE.CircleGeometry(.5, 16).rotateX(-Math.PI / 2),
      laid(0x000000, .26), this.dynamic, 96)
    const bar = new THREE.PlaneGeometry(1, .11)
    this.hpBack = new Batch(bar, new THREE.MeshBasicMaterial({ color: 0x1b1d2a, depthTest: false, transparent: true, opacity: .85 }), this.dynamic, 64)
    // Both bar layers are transparent so renderOrder puts the fill over its backing.
    this.hpFill = new Batch(bar, new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }), this.dynamic, 64)
    this.chevrons = new Batch(new THREE.ShapeGeometry(new THREE.Shape([[-.12, -.075], [0, .015], [.12, -.075], [.12, -.012], [0, .078], [-.12, -.012]].map(([x, y]) => new THREE.Vector2(x, y)))),
      new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, toneMapped: false }), this.dynamic, 64)
    const drop = new THREE.Shape()
    drop.moveTo(0, .21)
    drop.bezierCurveTo(.03, .1, .12, .04, .12, -.05)
    drop.absarc(0, -.05, .12, 0, Math.PI, true)
    drop.bezierCurveTo(-.12, .04, -.03, .1, 0, .21)
    this.sweat = new Batch(new THREE.ShapeGeometry(drop, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, toneMapped: false }), this.dynamic, 32)
    this.hpBack.mesh.renderOrder = 20
    this.hpFill.mesh.renderOrder = 21
    this.chevrons.mesh.renderOrder = 22
    this.sweat.mesh.renderOrder = 22
    this.shields = new Batch(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: .28, depthWrite: false, blending: THREE.AdditiveBlending,
    }), this.dynamic, 8)
    this.guardRings = new Batch(new THREE.RingGeometry(.94, 1, 48).rotateX(-Math.PI / 2), laid(0xffffff, .5), this.dynamic, 8)
    this.mineBatch = new Batch(new THREE.CylinderGeometry(.26, .3, .14, 10).translate(0, .07, 0),
      new THREE.MeshLambertMaterial({ color: 0x4a4038 }), this.dynamic, 8)

    // Selection helpers.
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(.97, 1, 96).rotateX(-Math.PI / 2), laid(0xffffff, .85))
    this.rangeDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), laid(0xffffff, .12))
    this.padRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 40).rotateX(-Math.PI / 2), laid(0xfff2a8, .9))
    this.moveMarker = new THREE.Mesh(new THREE.RingGeometry(.35, .5, 24).rotateX(-Math.PI / 2), laid(0x9ff2ff, .9))
    this.harvestRing = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 40).rotateX(-Math.PI / 2), laid(0xffd166, .8))
    this.aim = new AimView(this.dynamic)
    this.rallyFlag = this.staticModel('flag', '#ffd166', 'prop')
    for (const o of [this.rangeRing, this.rangeDisc, this.padRing, this.moveMarker, this.harvestRing]) {
      o.visible = false; o.renderOrder = 3; this.dynamic.add(o)
    }
    this.rallyFlag.visible = false
    this.dynamic.add(this.rallyFlag)

    this.hero = this.buildHero()
    const start = engine.hero.unit
    this.stride = new HeroStride(start.x, start.z)
    this.simTime = engine.time
    this.target.set(start.x, 0, start.z)
    this.fx.reduced = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    this.ambience.reduced = this.fx.reduced
  }

  // ------------------------------------------------------------ construction
  private meshesFor(model: string, joint: string, material?: THREE.Material) {
    const g = this.lib.get(model, joint)
    const out: THREE.Mesh[] = []
    if (g.solid) out.push(new THREE.Mesh(g.solid, material ?? this.solid))
    if (g.glow) out.push(new THREE.Mesh(g.glow, this.glow))
    for (const m of out) m.name = joint
    return out
  }
  private staticModel(model: string, color: string, kind: 'tower' | 'unit' | 'flyer' | 'prop'): THREE.Group {
    const group = new THREE.Group()
    if (this.lib.has(model)) for (const m of this.meshesFor(model, 'root')) group.add(m)
    else group.add(new THREE.Mesh(fallbackGeometry(kind, color), this.solid))
    return group
  }

  private ribbon(path: Point[], half: number, y: number) {
    const pos: number[] = [], idx: number[] = []
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)]
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
      const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
      pos.push(path[i].x + nx * half, y, path[i].z + nz * half, path[i].x - nx * half, y, path[i].z - nz * half)
      if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  /** Half the width the road nearest to a point is drawn with there. */
  private roadWidth(layout: RoadLayout, x: number, z: number) {
    let best = Infinity, half = ROAD_HALF
    for (const r of layout.roads) {
      const pts = this.engine.level.map.paths[r.path]
      for (let i = Math.max(0, r.from); i <= Math.min(pts.length - 1, r.to); i++) {
        const d = (pts[i].x - x) ** 2 + (pts[i].z - z) ** 2
        if (d < best) { best = d; half = r.half[i] ?? half }
      }
    }
    return half
  }
  private buildRoads(p: Palette, layout: RoadLayout) {
    const map = this.engine.level.map
    const view = new RoadView(map, p, layout, this.world)
    map.paths.forEach((_, i) => {
      const objects = view.objects[i] ?? []
      this.roadObjects[i] = objects
      if (map.hidden.includes(i)) for (const o of objects) o.visible = false
    })
    // The stretch a quake breaks: cracked and heaped with boulders once the bypass opens.
    const crack = new THREE.MeshLambertMaterial({
      color: new THREE.Color(p.edge).multiplyScalar(.55), polygonOffset: true, polygonOffsetFactor: -3,
      polygonOffsetUnits: RoadView.surfaceUnits(-4, layout.roads.length),
    })
    for (const d of map.detours) {
      const group = new THREE.Group()
      const pts = map.paths[d.base].slice(d.from + 1, d.to)
      const base = layout.roads.find(r => r.path === d.base)
      const half = base ? base.half.slice(d.from + 1, d.to).reduce((t, h) => t + h, 0) / Math.max(1, d.to - d.from - 1) : ROAD_HALF
      if (pts.length >= 2) {
        group.add(new THREE.Mesh(this.ribbon(pts, half * .8, .06), crack))
        for (let i = 1; i < pts.length - 1; i += 3) {
          const rock = this.staticModel('rock', '#8a7d6e', 'prop')
          rock.position.set(pts[i].x + Math.sin(i * 7.1) * half * .42, 0, pts[i].z + Math.cos(i * 5.3) * half * .42)
          rock.rotation.y = i * 1.7
          rock.scale.setScalar(.6 + ((i * 37) % 10) / 25)
          group.add(rock)
        }
      }
      group.visible = false
      this.world.add(group)
      this.closedRoads.push(group)
    }
  }
  private buildCaves() {
    for (const cave of this.engine.level.map.caves) {
      const group = new THREE.Group()
      let seal: THREE.Group | null = null
      if (this.lib.has('cave')) {
        for (const m of this.meshesFor('cave', 'root')) group.add(m)
        if (this.lib.has('cave', 'seal')) {
          seal = new THREE.Group()
          for (const m of this.meshesFor('cave', 'seal')) seal.add(m)
          group.add(seal)
        }
      } else {
        const mound = new THREE.Mesh(fallbackGeometry('prop', '#6f655b'), this.solid)
        mound.scale.set(4, 2.6, 3)
        mound.position.z = -1.2
        group.add(mound)
      }
      group.position.set(cave.x, 0, cave.z)
      group.rotation.y = cave.rot
      this.world.add(group)
      this.caveViews.push({ group, seal, shake: 0 })
    }
  }
  private buildCastle() {
    const map = this.engine.level.map
    const layout = map.scene.castle
    // A grander castle needs its model; without it the level keeps the classic keep where the roads end.
    const style: CastleStyle = layout.style !== 'keep' && this.lib.has(layout.style) ? layout.style : 'keep'
    const model = style === 'keep' ? 'castle' : style
    const at = style === 'keep' ? { x: map.castle.x, z: map.castle.z } : layout
    const rot = layout.rot
    const group = this.staticModel(model, '#c9c3b8', 'tower')
    if (this.lib.has(model, 'trim')) for (const m of this.meshesFor(model, 'trim', this.banner)) group.add(m)
    group.traverse(o => { o.castShadow = true })
    group.position.set(at.x, 0, at.z)
    group.rotation.y = rot
    this.castleHome.set(at.x, 0, at.z)
    this.world.add(group)
    if (style === 'greatgate') {
      // Fire burns in the braziers on top of the gatehouse.
      for (const side of [-1, 1]) {
        const lx = side * 2.225, lz = .35, c = Math.cos(rot), s = Math.sin(rot)
        const x = at.x + lx * c + lz * s, z = at.z - lx * s + lz * c
        this.scenery.emitters.push({ kind: 'flame', x, y: 6.45, z, acc: side > 0 ? .5 : 0, rate: 14, scale: 1 },
          { kind: 'smoke', x, y: 7, z, acc: 0, rate: 1.4, scale: 1 })
      }
      // The great wall runs out from the gatehouse until it meets the battlefield's edge or a road.
      const piece = (name: string, x: number, z: number, turn: number) => {
        if (!this.lib.has(name)) return
        const view = this.staticModel(name, '#b9b2a6', 'prop')
        view.traverse(o => { o.castShadow = true })
        view.position.set(x, 0, z)
        view.rotation.y = turn
        this.world.add(view)
      }
      for (const w of layout.walls) piece('greatwall', w.x, w.z, w.rot)
      for (const t of layout.towers) piece('walltower', t.x, t.z, rot)
      return group
    }
    const half = CASTLE_HALF[style] + .5
    for (const side of [-1, 1]) {
      const flag = this.staticModel(this.lib.has('castleflag') ? 'castleflag' : 'flag', '#4f7fd6', 'prop')
      const front = style === 'keep' ? 0 : 1.2
      const dx = Math.cos(rot) * side * half + Math.sin(rot) * front, dz = -Math.sin(rot) * side * half + Math.cos(rot) * front
      flag.position.set(at.x + dx, 0, at.z + dz)
      flag.rotation.y = rot
      flag.scale.setScalar(1.4)
      this.world.add(flag)
    }
    return group
  }
  private buildPads() {
    const pads = this.engine.level.map.pads
    const g = this.lib.get('pad')
    const geos = g.solid || g.glow ? [g.solid, g.glow] : [fallbackGeometry('prop', '#9a9a9a')]
    this.padRot = pads.map((_, k) => ((k * 2.39) % 1) * .4 - .2)
    geos.forEach((geo, i) => {
      if (!geo) return
      const mesh = new THREE.InstancedMesh(geo, i === 1 ? this.glow : this.solid, pads.length)
      mesh.frustumCulled = false
      this.padMeshes.push(mesh)
      this.world.add(mesh)
    })
    // Hidden pads wait underground, ruined ones show rubble until repaired, swallowed ones are gone.
    this.padSeen = [...this.engine.padState]
    this.padSeen.forEach((st, k) => {
      this.setPad(k, st === 'open' ? 1 : 0)
      if (st === 'ruined') this.addRuin(k)
    })
  }
  /** How far each footing has been widened for the tower on it. */
  private readonly padWide: number[] = []
  private setPad(k: number, scale: number, y = 0) {
    const p = this.engine.level.map.pads[k], s = Math.max(.0001, scale), wide = s * (this.padWide[k] ?? 1)
    _m.compose(_v.set(p.x, y, p.z), _q.setFromAxisAngle(_up, this.padRot[k]), _s.set(wide, s, wide))
    for (const mesh of this.padMeshes) { mesh.setMatrixAt(k, _m); mesh.instanceMatrix.needsUpdate = true }
  }
  private addRuin(k: number) {
    const p = this.engine.level.map.pads[k]
    const view = this.staticModel(this.lib.has('ruinpad') ? 'ruinpad' : 'rock', '#8a7d6e', 'prop')
    view.traverse(o => { o.castShadow = true })
    view.position.set(p.x, 0, p.z)
    view.rotation.y = this.padRot[k] * 7
    this.world.add(view)
    this.ruinViews.set(k, view)
  }
  /** Pads that rise, sink or get repaired, the warning rings for the next wave and the repair badges. */
  private drawPads(dt: number) {
    const e = this.engine, fx = this.fx
    const pads = e.level.map.pads
    e.padState.forEach((st, i) => {
      const prev = this.padSeen[i]
      if (st === prev) return
      this.padSeen[i] = st
      const p = pads[i]
      const ruin = this.ruinViews.get(i)
      if (ruin) {
        this.world.remove(ruin)
        this.ruinViews.delete(i)
        fx.sprite('poof', p.x, .3, p.z, 2.6)
        fx.burst(p.x, .5, p.z, '#a08a6e', 16, 3, { size: .3, additive: false, gravity: 9, life: .7 })
      }
      if (st === 'open') {
        this.padAnim.set(i, { kind: prev === 'hidden' ? 'rise' : 'repair', t: 0 })
        if (prev === 'hidden') {
          fx.vfx.quake(p.x, p.z, 1.5)
          fx.ring(p.x, p.z, .4, 2.2, '#9ff2ff', .6)
        } else {
          fx.sprite('levelup', p.x, .2, p.z, 2.4)
          fx.ring(p.x, p.z, .4, 1.8, '#fff2c0', .45)
        }
      } else if (st === 'hidden') {
        // A guest has left, and the pad it stood on goes with it.
        this.padAnim.set(i, { kind: 'sink', t: .3 })
        fx.vfx.spell(p.x, 1, p.z, '#a8f0ff', 2)
        fx.ring(p.x, p.z, 1.8, .3, '#a8f0ff', .6)
      } else if (st === 'gone') {
        this.padAnim.set(i, { kind: 'sink', t: 0 })
        fx.vfx.quake(p.x, p.z, 1.9, 1.3)
        fx.ring(p.x, p.z, .3, 2.6, '#7d6448', .7, .8)
        this.shake(.22)
      } else if (st === 'ruined') this.addRuin(i)
      this.refreshShadows()
    })
    for (const [i, a] of this.padAnim) {
      a.t += dt
      const p = pads[i]
      if (a.kind === 'sink') {
        const k = Math.min(1, a.t / 1.1)
        this.setPad(i, 1 - k * .35, -k * 1.5 + Math.sin(this.time * 50) * .03 * (1 - k))
        if (Math.random() < dt * 24) fx.particle({ x: p.x + (Math.random() - .5) * 2.2, y: .1, z: p.z + (Math.random() - .5) * 2.2, vy: 1.2,
          life: .7, size: .45, endSize: .9, color: '#8a7358', alpha: .6, gravity: 1 }, false)
        if (k >= 1) { this.setPad(i, 0); this.padAnim.delete(i) }
      } else {
        const k = Math.min(1, a.t / (a.kind === 'rise' ? .9 : .45))
        this.setPad(i, easeOutBack(k), a.kind === 'rise' ? -(1 - k) * .7 : 0)
        if (k >= 1) { this.setPad(i, 1); this.padAnim.delete(i) }
      }
    }
    // Rings warn which pads sink and which rise when the next wave starts.
    const doomed = e.doomedPads()
    const marked = new Set<number>()
    const pulse = .5 + .5 * Math.sin(this.time * 6)
    const mark = (i: number, color: string) => {
      if (e.padState[i] === 'gone') return
      marked.add(i)
      let ring = this.padMarks.get(i)
      if (!ring) {
        ring = new THREE.Mesh(this.padMarkGeo, laid(color, 1))
        ring.position.set(pads[i].x, .09, pads[i].z)
        ring.renderOrder = 2
        this.dynamic.add(ring)
        this.padMarks.set(i, ring)
      }
      ring.visible = true
      ;(ring.material as THREE.MeshBasicMaterial).color.set(color)
      ;(ring.material as THREE.MeshBasicMaterial).opacity = .35 + pulse * .5
      ring.scale.setScalar(PAD_RADIUS * (this.padWide[i] ?? 1) + .25 + pulse * .3)
    }
    for (const i of doomed.collapse) {
      mark(i, '#ff5a5a')
      if (Math.random() < dt * 3) fx.particle({ x: pads[i].x + (Math.random() - .5) * 1.6, y: .1, z: pads[i].z + (Math.random() - .5) * 1.6, vy: .8,
        life: .6, size: .3, endSize: .6, color: '#8a7358', alpha: .5, gravity: 1 }, false)
    }
    for (const i of doomed.rise) mark(i, '#9ff2ff')
    for (const [i, ring] of this.padMarks) if (!marked.has(i)) ring.visible = false
    // Ruined pads carry a small price tag so players know they can rebuild them.
    for (const [i, el] of this.ruinBadges) if (!this.ruinViews.has(i)) { el.remove(); this.ruinBadges.delete(i) }
    if (!this.overlay) return
    for (const i of this.ruinViews.keys()) {
      let el = this.ruinBadges.get(i)
      if (!el) {
        el = document.createElement('div')
        el.className = 'ht-jam ht-jam-ruined'
        el.textContent = '⚒ ' + e.level.repairCost
        this.overlay.appendChild(el)
        this.ruinBadges.set(i, el)
      }
      const s = this.screenOf(pads[i].x, 1.2, pads[i].z)
      el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`
      el.style.display = s.visible ? '' : 'none'
    }
  }
  private buildHero() {
    const group = new THREE.Group()
    const body = new THREE.Group()
    body.rotation.order = 'YXZ'
    const arm = new THREE.Group()
    arm.rotation.order = 'YXZ'
    // Each hero has its own sculpt with the same body and sword-arm joints; the knight's stands in for any that is missing.
    const wanted = this.engine.hero.def.model
    const model = this.lib.has(wanted, 'body') ? wanted : 'hero'
    if (this.lib.has(model, 'body')) {
      for (const m of this.meshesFor(model, 'body', gaitMaterial(this.solid, model, this.heroPose))) body.add(m)
      for (const m of this.meshesFor(model, 'arm')) arm.add(m)
    } else body.add(new THREE.Mesh(fallbackGeometry('unit', '#e8c25a'), this.solid))
    // The heroes are stocky figures with a large head, so the shoulder sits low on the body.
    arm.position.set(.34, .8, 0)
    body.add(arm)
    const growth = ['rank1','rank2','rank3'].map(joint=>{
      const group = new THREE.Group()
      const outfit = growthModel(this.engine.hero.id)
      if (this.lib.has(outfit,joint)) group.add(...this.meshesFor(outfit,joint))
      body.add(group)
      return group
    })
    // A little larger than the soldiers, so the hero stays easy to spot on a zoomed-out map.
    body.scale.setScalar(1.25 * HERO_LOOK)
    const ring = new THREE.Mesh(new THREE.RingGeometry(.82, 1.04, 32).rotateX(-Math.PI / 2), laid(0xffd166, .75))
    ring.position.y = .05
    // Dragon form: the hero rides a winged drake.
    const drake = new THREE.Group()
    drake.rotation.order = 'YXZ'
    const wingR = new THREE.Group(), wingL = new THREE.Group()
    if (this.lib.has('herodrake', 'body')) {
      for (const m of this.meshesFor('herodrake', 'body')) drake.add(m)
      const wing = this.lib.get('herodrake', 'wing')
      for (const [geo, mat] of [[wing.solid, this.solidDouble], [wing.glow, this.glow]] as const) {
        if (!geo) continue
        wingR.add(new THREE.Mesh(geo, mat))
        wingL.add(new THREE.Mesh(mirrorX(geo), mat))
      }
    } else {
      const torso = new THREE.Mesh(fallbackGeometry('flyer', '#d0583a'), this.solid)
      torso.scale.set(2.2, 1.4, 3)
      torso.position.y = 1
      drake.add(torso)
      for (const [w, side] of [[wingR, 1], [wingL, -1]] as const) {
        const plane = new THREE.Mesh(new THREE.BoxGeometry(1.6, .05, .9).translate(.8, 0, 0), this.solidDouble)
        plane.scale.x = side
        w.add(plane)
      }
    }
    wingR.position.set(...DRAKE_WING)
    wingL.position.set(-DRAKE_WING[0], DRAKE_WING[1], DRAKE_WING[2])
    drake.add(wingR, wingL)
    drake.scale.setScalar(1.15)
    drake.visible = false
    const bear = new THREE.Group()
    bear.rotation.order = 'YXZ'
    bear.visible = false
    if (this.engine.kit.includes('bearForm') && this.lib.has('bear')) for (const m of this.meshesFor('bear', 'root', gaitMaterial(this.solid, 'bear', this.heroPose))) bear.add(m)
    group.add(body, ring, drake, bear)
    this.dynamic.add(group)
    return { group, body, arm, growth, ring, drake, wingR, wingL, bear }
  }

  /** The two shared materials, moving this model's legs. */
  private walking(model: string, tier = 0) { return [gaitMaterial(tier > 1 ? this.bossSolid : this.solid, model, undefined, tier), gaitMaterial(this.glow, model, undefined, tier)] }
  /** A soft oval on the ground the size of the model's body, turned the way it faces. */
  private bodies = new Map<string, BossBody>()
  /** The drawn body of a boss; null for everything else. */
  private bodyOf(def: EnemyDef, model: string = def.chapterModels?.[0] ?? def.model): BossBody | null {
    if (!def.boss) return null
    const key = def.chapterModels ? model : def.id
    let body = this.bodies.get(key)
    if (!body) this.bodies.set(key, body = bossBody(def, extentOf(this.lib, model)))
    return body
  }
  private scaleOf(def: EnemyDef) { return this.bodyOf(def)?.scale ?? def.scale * ENEMY_LOOK }
  /** How tall an enemy is drawn. A flyer's height includes the altitude it flies at, which does not grow. */
  private tallOf(def: EnemyDef) {
    const body = this.bodyOf(def)
    return body ? body.h : def.flying ? def.height + (ENEMY_LOOK - 1) * Math.max(.3, def.height - 1.2) : def.height * ENEMY_LOOK
  }
  /** The boss whose fighting spot this is. Its body is drawn behind and above that spot, so shots and spells aimed at the spot
   * have to be led to the body. */
  private bossAt(x: number, z: number): LastEnemy | null {
    let best: LastEnemy | null = null, bestD = .6
    for (const l of this.lastEnemies.values()) {
      if (!l.body) continue
      const d = Math.hypot(l.px - x, l.pz - z)
      if (d < bestD) { best = l; bestD = d }
    }
    return best
  }
  /** A coil round whoever stands at (x, z), or round everyone within `r` of it. It stays while the engine holds him. */
  private holdFast(x: number, z: number, kind: TetherKind, tint: string, r = 0) {
    const bound = { kind, tint: new THREE.Color(tint) }
    let best: LastEnemy | null = null, bestD = .5
    for (const l of this.lastEnemies.values()) {
      const d = Math.hypot(l.px - x, l.pz - z)
      if (r && d < r) l.bound = bound
      else if (!r && d < bestD) { best = l; bestD = d }
    }
    if (best) best.bound = bound
  }
  /** Where a shot from (fromX, fromZ) strikes a boss: on the side of its chest that faces the shooter. */
  private strikeOn(l: LastEnemy, fromX: number, fromZ: number, out: THREE.Vector3) {
    const b = l.body!, dx = fromX - l.x, dz = fromZ - l.z, d = Math.hypot(dx, dz) || 1, r = Math.min(d * .5, Math.min(b.w, b.l) * .3)
    return out.set(l.x + dx / d * r, l.y + (l.flying ? (b.low + b.h) / 2 : b.h * .5), l.z + dz / d * r)
  }
  /** Where a boss throws from: over its shoulder on the right. */
  private handOf(x: number, y: number, z: number, by?: number) {
    const l = by === undefined ? this.bossAt(x, z) : this.lastEnemies.get(by), b = l?.body, at = new THREE.Vector3(x, y, z)
    if (l && b) at.set(l.x + Math.sin(l.face) * b.front * .4 - Math.cos(l.face) * b.w * .3, l.y + b.h * .9, l.z + Math.cos(l.face) * b.front * .4 + Math.sin(l.face) * b.w * .3)
    return at
  }
  /** Leads a point the engine aims at a boss to the boss's drawn body; any other point comes back as it is. */
  private onBody<T extends { x: number; y: number; z: number }>(p: T, fromX = p.x, fromZ = p.z): T {
    const l = this.bossAt(p.x, p.z)
    if (!l) return p
    this.strikeOn(l, fromX, fromZ, _v)
    return { ...p, x: _v.x, y: _v.y, z: _v.z }
  }
  private shadeUnder(model: string, x: number, z: number, heading: number, scale: number, joint = '') {
    const name = figureName(model, joint, false)
    let foot = this.footprints.get(name)
    if (!foot) {
      // From how its vertices spread, so a long spear or banner does not stretch it.
      const at = (joint ? this.lib.get(model, joint) : this.trunk(model)).solid?.getAttribute('position')
      let n = 0, sx = 0, sz = 0, xx = 0, zz = 0
      if (at) for (let i = 0; i < at.count; i++) { const px = at.getX(i), pz = at.getZ(i); n++; sx += px; sz += pz; xx += px * px; zz += pz * pz }
      foot = n ? [3.7 * Math.sqrt(Math.max(.01, xx / n - (sx / n) ** 2)), 3.7 * Math.sqrt(Math.max(.01, zz / n - (sz / n) ** 2))] : [.8, .8]
      this.footprints.set(name, foot)
    }
    _m.compose(_v.set(x, .045, z), _q.setFromAxisAngle(_v2.set(0, 1, 0), heading), _s.set(foot[0] * scale, 1, foot[1] * scale))
    this.shadows.push(_m, _white)
  }
  /** The body of a model: what walks, or what hangs between its wings. Clouds and airships hang in the air without any. */
  private trunk(model: string) { return this.lib.get(model, WING_MOUNT[model] || !this.lib.has(model) ? 'body' : 'root') }
  /** Bosses have batches of their own, by rank, with their faces cut finer for the size they are drawn at. */
  private enemyBatch(model: string, body: BossBody | null = null): JointBatch {
    const name = batchName(model, body)
    let batch = this.enemyBatches.get(name)
    if (batch) return batch
    const cut = (g: THREE.BufferGeometry | null) => {
      if (!g || !body || body.tier < 2) return g
      const fine = chisel(g, FACET / body.scale)
      this.chiselled.push(fine)
      return fine
    }
    const flyer = !!WING_MOUNT[model], room = body ? 2 : flyer ? 16 : 24
    if (flyer) {
      const trunk = this.lib.get(model, 'body')
      const geos = trunk.solid || trunk.glow ? [cut(trunk.solid), trunk.glow] : [fallbackGeometry('flyer', '#7a5a8a'), null]
      batch = new JointBatch(geos, this.walking(model, body?.tier), this.dynamic, room, true)
      this.enemyBatches.set(name, batch)
      this.addWings(name, model, [this.solidDouble, this.glow], room, cut)
      return batch
    }
    const g = this.trunk(model)
    const geos = g.solid || g.glow ? [cut(g.solid), g.glow] : [fallbackGeometry('unit', '#b0574a'), null]
    batch = new JointBatch(geos, this.walking(model, body?.tier), this.dynamic, room, true)
    this.enemyBatches.set(name, batch)
    return batch
  }
  private addWings(name: string, model: string, look: THREE.Material[], room: number, cut: (g: THREE.BufferGeometry | null) => THREE.BufferGeometry | null = g => g) {
    const wing = this.lib.get(model, 'wing'), right = [cut(wing.solid), wing.glow]
    this.enemyBatches.set(name + ':wingR', new JointBatch(right, look, this.dynamic, room))
    this.enemyBatches.set(name + ':wingL', new JointBatch(right.map(g => g && mirrorX(g)), look, this.dynamic, room))
  }
  /** Both wings of the body in _m, in the colour in _c, raised by this angle; those of the dead are grey. */
  private drawWings(name: string, model: string, angle: number, grey = false) {
    const mount = WING_MOUNT[model], right = this.enemyBatches.get(name + ':wingR'), left = this.enemyBatches.get(name + ':wingL')
    if (!mount || !right || !left) return
    _m2.compose(_v.set(mount[0], mount[1], mount[2]), _q.setFromAxisAngle(_v2.set(0, 0, 1), angle), _s.set(1, 1, 1))
    ;(grey ? right.ashes : right).push(_m3.multiplyMatrices(_m, _m2), _c)
    _m2.compose(_v.set(-mount[0], mount[1], mount[2]), _q.setFromAxisAngle(_v2.set(0, 0, 1), -angle), _s.set(1, 1, 1))
    ;(grey ? left.ashes : left).push(_m3.multiplyMatrices(_m, _m2), _c)
  }
  /** One of the figures a model turns into, or its body when `joint` is ''; `clear` for one the eye goes through. */
  private figure(model: string, joint: string, clear = false): JointBatch {
    if (!joint && !clear) return this.enemyBatch(model)
    const name = figureName(model, joint, clear)
    let batch = this.enemyBatches.get(name)
    if (!batch) {
      const g = joint ? this.lib.get(model, joint) : this.trunk(model), steps = figureWalks(model, joint), gait = joint ? model + ':' + joint : model
      const look: THREE.Material[] = clear ? [this.clear, this.shadeGlow] : [this.solid, this.glow]
      batch = new JointBatch(g.solid || g.glow ? [g.solid, g.glow] : [fallbackGeometry('unit', '#b0574a'), null], steps ? look.map(m => gaitMaterial(m, gait)) : look, this.dynamic, 12, steps)
      this.enemyBatches.set(name, batch)
      if (!joint && WING_MOUNT[model]) this.addWings(name, model, [this.clear, this.shadeGlow], 6)
    }
    return batch
  }
  /** A night walker in the dark: the same body, half gone. */
  private shadeBatch(model: string): JointBatch {
    const name = model + '#shade'
    let batch = this.enemyBatches.get(name)
    if (!batch) {
      const g = this.lib.get(model)
      batch = new JointBatch(g.solid || g.glow ? [g.solid, g.glow] : [fallbackGeometry('unit', '#4a3f74'), null], [gaitMaterial(this.shade, model), gaitMaterial(this.shadeGlow, model)], this.dynamic, 12, true)
      this.enemyBatches.set(name, batch)
    }
    return batch
  }
  private chiselled: THREE.BufferGeometry[] = []
  /** Animals made of two pieces walk with the trunk, and the head rides along on the neck. */
  private unitBatch(model: string, joint = 'root', walks = true, coat?: string): JointBatch {
    const name = (joint === 'root' ? model : model + ':' + joint) + (coat ? '@' + coat : '')
    let batch = this.unitBatches.get(name)
    if (!batch) {
      const g = this.lib.get(model, joint, coat)
      const geos = g.solid || g.glow ? [g.solid, g.glow] : [fallbackGeometry('unit', '#5b8def'), null]
      batch = new JointBatch(geos, walks ? this.walking(model) : [this.solid, this.glow], this.dynamic, 12, walks)
      this.unitBatches.set(name, batch)
    }
    return batch
  }
  private projectileBatch(style: string): Batch {
    let batch = this.projectileBatches.get(style)
    if (batch) return batch
    let geo: THREE.BufferGeometry
    let mat: THREE.Material
    switch (style) {
      case 'arrow': case 'elfArrow': case 'rider':
        geo = new THREE.BoxGeometry(.05, .05, .62); mat = new THREE.MeshLambertMaterial({ color: style === 'elfArrow' ? 0x3f7d3a : 0x6b4a2a }); break
      case 'bolt':
        geo = new THREE.BoxGeometry(.09, .09, 1.3); mat = new THREE.MeshLambertMaterial({ color: 0x5a5f69 }); break
      case 'cannon':
        geo = new THREE.SphereGeometry(.2, 10, 8); mat = new THREE.MeshLambertMaterial({ color: 0x2e2e33 }); break
      case 'bomb':
        geo = new THREE.SphereGeometry(.28, 10, 8); mat = new THREE.MeshLambertMaterial({ color: 0x222228 }); break
      case 'hero':
        geo = new THREE.OctahedronGeometry(.2); mat = new THREE.MeshBasicMaterial({ color: 0xfff1a8, toneMapped: false }); break
      case 'boneBolt':
        geo = new THREE.IcosahedronGeometry(.17); mat = new THREE.MeshBasicMaterial({ color: 0x9dff7a, toneMapped: false }); break
      case 'element':
        geo = new THREE.OctahedronGeometry(.24); mat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }); break
      case 'rocket':
        geo = new THREE.CylinderGeometry(.06, .09, .55, 6).rotateX(Math.PI / 2); mat = new THREE.MeshLambertMaterial({ color: 0xd8452e }); break
      case 'balloon':
        geo = new THREE.SphereGeometry(.16, 8, 6); mat = new THREE.MeshLambertMaterial({ color: 0x2a2a30 }); break
      case 'dragon':
        geo = new THREE.IcosahedronGeometry(.3); mat = new THREE.MeshBasicMaterial({ color: 0xffa040, toneMapped: false }); break
      default:
        geo = new THREE.IcosahedronGeometry(.21); mat = new THREE.MeshBasicMaterial({ color: 0xc58bff, toneMapped: false })
    }
    batch = new Batch(geo, mat, this.dynamic, 32)
    this.projectileBatches.set(style, batch)
    return batch
  }

  private buildTowerView(tower: Tower): TowerView {
    const model = TOWER_MODEL[tower.kind]
    const def = TOWERS[tower.kind]
    const group = new THREE.Group()
    group.position.set(tower.x, .25, tower.z)
    const trim = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: def.color })
    const tiers: THREE.Object3D[][] = [[], [], [], []]
    const master: THREE.Object3D[] = []
    let head: THREE.Group | null = null
    if (this.lib.has(model, 'base')) {
      const add = (joint: string, list: THREE.Object3D[] | null, material?: THREE.Material) => {
        if (!this.lib.has(model, joint)) return
        for (const m of this.meshesFor(model, joint, material)) { group.add(m); list?.push(m) }
      }
      add('base', tiers[0])
      add('tier2', tiers[1])
      add('tier3', tiers[2])
      add('tier4', tiers[3])
      add('master', master)
      add('trim', null, trim)
      if (this.lib.has(model, 'head')) {
        head = new THREE.Group()
        for (const m of this.meshesFor(model, 'head')) head.add(m)
        head.position.set(0, def.headHeight, HEAD_BACK[tower.kind] ?? 0)
        group.add(head)
      }
    } else {
      const body = new THREE.Mesh(fallbackGeometry('tower', def.color), this.solid)
      group.add(body)
      tiers[0].push(body)
      if (def.headHeight > 0) {
        head = new THREE.Group()
        head.add(new THREE.Mesh(new THREE.OctahedronGeometry(.35), new THREE.MeshBasicMaterial({ color: def.color })))
        head.position.y = Math.max(2.2, def.headHeight)
        group.add(head)
      }
    }
    // What stands there at each rank, and how high it reaches.
    const reach = (list: readonly THREE.Object3D[]) => Math.max(0, ...list.map(o => new THREE.Box3().setFromObject(o).max.y))
    const parts = [...tiers, master].map(reach), crown = head ? reach([head]) : 0
    const tops = Array.from({ length: TOWER_RANKS }, (_, r) => Math.max(1, crown, ...parts.slice(0, r + 1)))
    const lock = new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 6, 20), new THREE.MeshBasicMaterial({ color: 0xb06cff, toneMapped: false }))
    lock.rotation.x = Math.PI / 2
    lock.visible = false
    group.add(lock)
    // A tower leans and squats around its foot, so everything on it sits in a body inside the placed group.
    const body = new THREE.Group()
    body.add(...group.children)
    group.add(body)
    let idle: THREE.Group | null = null
    if (this.lib.has(model, 'idle')) {
      idle = new THREE.Group()
      for (const m of this.meshesFor(model, 'idle')) idle.add(m)
    }
    body.traverse(o => { o.castShadow = true })
    // The idle part never rests, so it stays out of the static shadows.
    const life = new TowerLife(tower.kind, idle, body, tower.id)
    this.dynamic.add(group)
    const size = towerSize(rankOf(tower), tops[rankOf(tower)])
    return { tower, group, head, headY: head?.position.y ?? 0, tiers, master, trim, level: 0, spec: null, bounce: 0, lock, life, shot: 9, droop: 0, body, tops, size, from: size, grown: 1, rising: true }
  }
  private refreshTowerView(view: TowerView) {
    const t = view.tower
    if (view.level === t.level && view.spec === t.spec) return
    view.tiers.forEach((list, i) => list.forEach(o => { o.visible = t.level >= i + 1 }))
    view.master.forEach(o => { o.visible = !!t.spec })
    const spec = t.spec ? TOWERS[t.kind].specs.find(s => s.id === t.spec) : null
    view.trim.color.set(spec?.color ?? TOWERS[t.kind].color)
    // Its roof, cloth, leaves or fire take the colour too. A skin has changed those colours already and stays as it is.
    const roof = roofOf(t.kind, t.spec), model = TOWER_MODEL[t.kind]
    if (view.spec !== t.spec) view.body.traverse(o => {
      if (!(o instanceof THREE.Mesh) || !this.lib.has(model, o.name)) return
      const plain = this.lib.get(model, o.name), painted = this.lib.get(model, o.name, roof)
      o.geometry = (o.material === this.glow ? painted.glow ?? plain.glow : painted.solid ?? plain.solid) ?? o.geometry
    })
    if (view.level) { view.bounce = 1; view.from = view.size; view.grown = 0 }
    view.level = t.level
    view.spec = t.spec
    this.refreshShadows()
  }

  // ------------------------------------------------------------------ camera
  resize(width: number, height: number) {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    const dpr = Math.min(window.devicePixelRatio || 1, this.width * this.height > 1.6e6 ? 1.5 : 2)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
    this.minDistance = this.width < 700 ? 8 : 10
    // Start with the whole map in view, unless a map unit would get narrower than 15 CSS pixels
    // (phones in portrait): then start closer and let the player pan.
    const fit = this.fitDistance()
    const halfWidth = Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect)
    const readable = this.width / (2 * 15 * Math.tan(halfWidth))
    const start = Math.max(this.minDistance, Math.min(fit, readable))
    // It never backs off so far that the country beyond the dressed scenery comes into view.
    const { width: w, height: h } = this.engine.level.map
    const top = this.viewRow(1), bottom = this.viewRow(-1)
    const dressed = Math.min((h + DRESSED.far + DRESSED.near) / (bottom.z - top.z), (w + 2 * DRESSED.side) / (2 * top.half))
    this.maxDistance = Math.max(this.minDistance, Math.min(dressed, Math.max(fit, start)))
    if (!this.sized) { this.distance = start; this.sized = true }
    this.distance = Math.min(this.maxDistance, Math.max(this.minDistance, this.distance))
    this.fx.resize(this.width, this.height, dpr)
    this.ambience.setScale(this.height * dpr * .5)
  }
  private sized = false
  /** Redraw the static shadows soon: something that casts them was added, moved or removed. */
  private refreshShadows() { if (this.shadowDue <= 0) this.shadowDue = .15 }
  /** Camera distance at which the whole map fits between the top bar and the hero bar. */
  private fitDistance() {
    const { width: w, height: h } = this.engine.level.map
    const corners = [[-.5, -.5], [w + .5, -.5], [-.5, h + .5], [w + .5, h + .5]]
    let lo = 4, hi = 160
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2
      this.camera.position.set(w / 2, d * Math.sin(this.pitch), h / 2 + d * Math.cos(this.pitch))
      this.camera.lookAt(w / 2, 0, h / 2 - d * .04)
      this.camera.updateMatrixWorld()
      const fits = corners.every(([x, z]) => {
        _v.set(x, 0, z).project(this.camera)
        return Math.abs(_v.x) <= .97 && _v.y <= .82 && _v.y >= -.84
      })
      if (fits) hi = d
      else lo = d
    }
    return hi
  }
  zoom(factor: number) {
    this.distance = Math.min(this.maxDistance, Math.max(this.minDistance, this.distance * factor))
  }
  /** Pans by a screen-space drag, in CSS pixels. */
  pan(dx: number, dy: number) {
    const scale = this.distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 2 / this.height
    this.target.x -= dx * scale
    this.target.z -= dy * scale / Math.sin(this.pitch)
    this.follow = false
    this.clampTarget()
  }
  focus(x: number, z: number) { this.target.set(x, 0, z); this.clampTarget() }
  /** The strip of ground seen along one row of the screen (1 top, -1 bottom), for a camera one metre from its target: how far in
   * front of the target it lies and half its width. Both grow in step with the distance. */
  private viewRow(y: number) {
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), off = Math.atan(y * t)
    const down = Math.atan2(Math.sin(this.pitch), Math.cos(this.pitch) + .04) - off
    const depth = Math.sin(this.pitch) / Math.sin(down) * Math.cos(off)
    return { z: Math.cos(this.pitch) - Math.sin(this.pitch) / Math.tan(down), half: depth * t * this.camera.aspect }
  }
  /** Keeps the view on the battlefield: it can be moved until the map's edge clears the bars at the top and bottom, no further, and
   * always stays within the dressed country around it. */
  private clampTarget() {
    const { width, height } = this.engine.level.map, d = this.distance
    // Where the whole map fits, the view rests as close to its middle as the bars allow.
    const keep = (v: number, lo: number, hi: number, rest = (lo + hi) / 2) => lo > hi ? Math.max(hi, Math.min(lo, rest)) : Math.max(lo, Math.min(hi, v))
    const top = this.viewRow(1), bottom = this.viewRow(-1), middle = this.viewRow(0).half * d * .94
    const x = keep(this.target.x, middle - .5, width - middle + .5)
    const z = keep(this.target.z, -.5 - this.viewRow(.8).z * d, height + .5 - this.viewRow(-.8).z * d, height / 2)
    this.target.x = keep(x, top.half * d - DRESSED.side, width + DRESSED.side - top.half * d)
    this.target.z = keep(z, -DRESSED.far - top.z * d, height + DRESSED.near - bottom.z * d)
  }
  /** How far the view is moved up the map, for the head of a boss that stands near its top edge. */
  private headroom = 0
  private makeHeadroom(dt: number) {
    let want = 0
    const base = this.target.z, tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), d = this.distance
    for (const l of this.lastEnemies.values()) {
      if (!l.body || l.body.tier < 2) continue
      // Only for one whose feet are in view: a boss elsewhere on the map never pulls the camera.
      if (Math.abs(l.x - this.target.x) > this.viewRow(0).half * d || l.z < base + this.viewRow(1).z * d || l.z > base + this.viewRow(-1).z * d) continue
      // Where the line of sight along the row under the top bar meets the height of its head.
      const down = Math.atan2(Math.sin(this.pitch), Math.cos(this.pitch) + .04) - Math.atan(.8 * tan)
      const row = base + d * Math.cos(this.pitch) - (d * Math.sin(this.pitch) - l.overY) / Math.tan(down)
      want = Math.max(want, row - l.overZ)
    }
    // It stays within the dressed country, and never gives up more than a strip at the bottom.
    want = Math.max(0, Math.min(want, d * .16, base + this.viewRow(1).z * d + DRESSED.far))
    this.headroom += (want - this.headroom) * Math.min(1, dt * 1.6)
    if (this.headroom < .01) this.headroom = 0
  }
  /** The parts of the view at its right and at its bottom that a panel covers, while it speaks about a place on the map. */
  cover = { right: 0, bottom: 0 }
  private aside = { x: 0, z: 0 }
  /** Moves the view aside for as long as a panel would hide the very place it is about. */
  private makeAside(dt: number) {
    const spot = this.wonders?.place, d = this.distance, { width, height } = this.engine.level.map
    let x = 0, z = 0
    if (spot && this.cover.bottom) z = spot.z - (this.target.z + this.viewRow(Math.min(.62, this.cover.bottom * 2 - .78)).z * d)
    if (spot && this.cover.right) x = spot.x - (this.target.x + (.86 - this.cover.right * 2) * this.viewRow(0).half * d)
    x = Math.max(0, Math.min(x, width + DRESSED.side - this.viewRow(1).half * d - this.target.x))
    z = Math.max(0, Math.min(z, height + DRESSED.near - this.viewRow(-1).z * d - this.target.z))
    const k = Math.min(1, dt * 5)
    this.aside.x += (x - this.aside.x) * k
    this.aside.z += (z - this.aside.z) * k
  }
  shake(amount: number) { if (!this.fx.reduced) this.trauma = Math.min(1, this.trauma + amount) }
  private placeCamera(dt: number) {
    if (this.follow && !this.engine.hero.unit.dead) {
      const u = this.engine.hero.unit
      const k = 1 - Math.exp(-dt * 4)
      this.target.x += (u.x - this.target.x) * k
      this.target.z += (u.z - this.target.z) * k
    }
    this.clampTarget()
    this.makeHeadroom(dt)
    this.makeAside(dt)
    const d = this.distance
    // Fog starts past the farthest visible ground, so zooming out never greys out the map.
    if (this.scene.fog instanceof THREE.Fog) {
      const k = this.look.fogScale
      this.scene.fog.near = Math.max(45 * k, d * (1 + .5 * k))
      this.scene.fog.far = this.scene.fog.near + 75 * k
    }
    const tx = this.target.x + this.aside.x, tz = this.target.z - this.headroom + this.aside.z
    this.camera.position.set(tx, d * Math.sin(this.pitch), tz + d * Math.cos(this.pitch))
    this.camera.lookAt(tx, 0, tz - d * .04)
    this.entrance.update(dt)
    this.camera.position.x += this.entrance.x * d
    this.camera.position.y += this.entrance.y * d
    this.camera.rotation.z += this.entrance.roll
    if (dt > 0) this.displayedTrauma = this.trauma = Math.max(0, this.trauma - dt * 1.6)
    if (this.displayedTrauma > 0) {
      // Noise is a function of battle time, so pausing in mid-impact freezes the camera too.
      const s = this.displayedTrauma ** 2
      this.camera.position.x += Math.sin(this.time * 73) * s * .37
      this.camera.position.y += Math.sin(this.time * 51) * s * .26
      this.camera.rotation.z += Math.sin(this.time * 43) * s * .012
    }
  }

  // ----------------------------------------------------------------- picking
  groundAt(x: number, y: number): Point | null {
    this.ray.setFromCamera(new THREE.Vector2(x / this.width * 2 - 1, -(y / this.height) * 2 + 1), this.camera)
    const hit = this.ray.ray.intersectPlane(this.plane, _v)
    return hit ? { x: hit.x, z: hit.z } : null
  }
  /** Screen position (CSS px) of a world point. */
  screenOf(x: number, y: number, z: number) {
    _v.set(x, y, z).project(this.camera)
    return { x: (_v.x + 1) / 2 * this.width, y: (1 - _v.y) / 2 * this.height, visible: _v.z < 1 }
  }
  pick(x: number, y: number): Pick {
    const ground = this.groundAt(x, y)
    const out: Pick = { ground, castle: false, pad: -1, tower: null, hero: false, enemy: -1, node: -1, wonder: -1 }
    if (!ground) return out
    const e = this.engine
    const touch = this.width < 900 ? 1.25 : 1
    out.wonder = this.wonders?.at(x, y, ground, touch, true) ?? -1
    const h = e.hero.unit
    if (!h.dead && Math.hypot(h.x - ground.x, h.z - ground.z) < 1.05 * touch) out.hero = true
    let best = 1.1 * touch
    e.level.map.pads.forEach((p, i) => {
      if (e.padState[i] === 'hidden' || e.padState[i] === 'gone') return
      const d = Math.hypot(p.x - ground.x, p.z - ground.z)
      if (d < PAD_RADIUS * touch + .2 && d < best + .4) { out.pad = i; out.tower = e.towers[i]; best = d }
    })
    // Tall towers are easier to hit near their top too.
    if (out.pad < 0) {
      e.towers.forEach(t => {
        if (!t) return
        // Anywhere between its foot and its head.
        const foot = this.screenOf(t.x, .5, t.z), top = this.screenOf(t.x, this.tallAt(t.pad) - .5, t.z), rise = Math.max(1, foot.y - top.y)
        const k = Math.max(0, Math.min(1, (foot.y - y) / rise))
        if (Math.hypot(foot.x + (top.x - foot.x) * k - x, foot.y - rise * k - y) < 28 * touch) { out.pad = t.pad; out.tower = t }
      })
    }
    // Badges over buried, sealed, frozen or ruined pads are tappable too.
    if (out.pad < 0) {
      e.level.map.pads.forEach((p, i) => {
        const ruined = e.padState[i] === 'ruined'
        if (!e.jamOf(i) && !ruined) return
        const s = this.screenOf(p.x, this.badgeAt(i, ruined ? 1.2 : 1.4), p.z)
        if (Math.hypot(s.x - x, s.y - y) < 30 * touch) { out.pad = i; out.tower = e.towers[i] }
      })
    }
    if (out.wonder < 0 && out.pad < 0) out.wonder = this.wonders?.at(x, y, ground, touch, false) ?? -1
    // Use the actual silhouette, including its gun and spires. The approach road,
    // nearby tower pads and the decorative wall sections stay independently usable.
    if (out.pad < 0 && !out.hero) out.castle = this.ray.intersectObject(this.castle, true).length > 0
    let enemyD = .9 * touch
    for (const en of e.enemies) {
      const l = this.lastEnemies.get(en.id), b = l?.body
      const s = b && l ? this.screenOf(l.x, (l.y + l.top) / 2, l.z) : this.screenOf(en.x, en.y + this.tallOf(en.def) * .5, en.z)
      // A boss can be tapped anywhere on its body.
      const wide = b ? Math.min(b.w, Math.max(b.h, b.l)) * .42 * 26 / this.distance * this.height / 20 : 0
      const d = Math.hypot(s.x - x, s.y - y) / Math.max(18, 40 * 26 / this.distance, wide) * .9
      if (d < enemyD) { enemyD = d; out.enemy = en.id }
    }
    // Trees are tall, so their crowns count as well as their trunks.
    let nodeD = Infinity
    const reach = Math.max(20, 30 * 26 / this.distance) * touch
    for (const n of e.nodes) {
      if (!n.alive) continue
      const ground2 = Math.hypot(n.x - ground.x, n.z - ground.z)
      const s = this.screenOf(n.x, n.h * .55, n.z)
      const screen = Math.hypot(s.x - x, s.y - y)
      const d = ground2 < (n.r + .45) * touch ? ground2 : screen < reach ? screen / reach * (n.r + .45) : Infinity
      if (d < nodeD) { nodeD = d; out.node = n.id }
    }
    return out
  }

  // ------------------------------------------------------------------ events
  wakeTree() {
    const tree = this.engine.nodes[this.tree]
    if (!tree?.alive) return
    if (!this.fx.reduced) this.nodeAnim.set(tree.id, { shake:.28, fall:0, dir:0 })
    this.fx.vfx.spell(tree.x, tree.h, tree.z, '#ffdb56', 1.3)
    this.fx.ring(tree.x, tree.z, .25, 1.25, '#ffe27a', .45)
  }

  handle(events: GameEvent[]) {
    const fx = this.fx, vfx = fx.vfx
    const arms = vfx.weapons, heroSkin = arms?.hero
    // Whoever fell to a great blow flies away from it.
    const bursts = events.some(ev => ev.t === 'kill') ? burstsOf(events, this.engine.hero.unit) : []
    for (const raw of events) {
      let ev = raw.t === 'shot' && raw.towerKind ? this.muzzle(raw) : raw.t === 'bind' && raw.towerKind ? { ...raw, from: this.muzzle(raw.from) }
        : raw.t === 'chain' && raw.towerKind ? { ...raw, pts: raw.pts.map((p, i) => (i ? p : this.muzzle(p))) } : raw
      const turret = 'towerKind' in ev ? arms?.tower(ev.towerKind) : undefined
      // A specialised tower fights in its own colour, unless the player has given it a skin. Elements keep theirs.
      const tone = !turret && 'spec' in ev && ev.towerKind !== 'elemental' ? toneOf(ev.towerKind, ev.spec) : undefined
      if (tone && (ev.t === 'shot' || ev.t === 'impact' || ev.t === 'chain' || ev.t === 'pulse' || ev.t === 'bind')) ev = { ...ev, color: tone }
      if ('towerLevel' in ev && ev.towerLevel && ev.towerLevel > 1) vfx.power.event(ev,ev.towerLevel,turret)
      switch (ev.t) {
        case 'duel':
          fx.bosses.event(ev, this.lastEnemies.get(ev.by), this.lastEnemies)
          break
        case 'tactic':
          if (ev.stage === 'windup') this.nameAbility(ev.kind, ev.by)
          fx.foes.event(ev, this.engine)
          break
        case 'spoil':
          fx.foes.event({ ...ev, t: 'tactic', kind: 'purge', stage: 'interrupt', r: 1.6, targets: [] }, this.engine)
          break
        case 'dropship': case 'airdrop': case 'landed':
          this.drops.handle(ev, fx)
          break
        case 'rival': {
          const by = this.engine.enemy(ev.by)
          this.rivals.event(ev, by, by ? this.tallOf(by.def) : 1.6, (x, z) => this.roofAt(x, z))
          if (ev.show === 'discharge' || ev.show === 'unearth') this.shake(.1)
          break
        }
        case 'trick': {
          const by = this.engine.enemy(ev.by), def = by?.def ?? ENEMIES[ev.kind]
          this.tricks.event(ev, by, this.tallOf(def), this.scaleOf(def), (x, z) => this.roofAt(x, z))
          // Whoever is called back stands up from where he lay.
          if (ev.show === 'raise') this.fallen.rouse(ev.tx, ev.tz)
          break
        }
        case 'wonder': this.wonders?.event(ev); break
        case 'truce': case 'drill': this.signs.event(ev); break
        case 'order': {
          const t = this.engine.towerById(ev.tower)
          this.signs.event(ev, t ? this.shapeOf(t) : undefined)
          this.shake(.12)
          break
        }
        case 'scout': {
          const gate = this.engine.paths[0].pts[0]
          this.crow.send(ev, gate)
          break
        }
        case 'runner': {
          const skin = arms?.tower(ev.model === 'bombrat' ? 'ratnest' : 'outriders')
          if (skin && ev.action === 'out') arms!.fire(skin,{x:ev.x,y:.68,z:ev.z},ev.heading)
          if (ev.action === 'out') fx.burst(ev.x, .3, ev.z, '#b7a07a', ev.model === 'bombrat' ? 5 : 9, 1.8, { size: .26, additive: false, gravity: 3, life: .5 })
          else if (ev.action === 'leave') { fx.sprite('poof', ev.x, .2, ev.z, 1.8); fx.ring(ev.x, ev.z, .3, 1.4, '#9fe9ff', .5, .6) }
          else {
            this.unitDeaths.push({ x: ev.x, z: ev.z })
            fx.burst(ev.x, .7, ev.z, '#c9d3e0', 8, 2.6, { size: .16, additive: false, gravity: 9, life: .6 })
          }
          break
        }
        case 'intercept': {
          if (ev.mode==='fold') {
            fx.ring(ev.x,ev.z,ev.outer,ev.r,'#5df8ec',.34,.85)
            fx.bolt([{x:ev.sx,y:1.38,z:ev.sz},{x:ev.x,y:.24,z:ev.z}],'#5df8ec',.05,.19)
          } else if (ev.mode==='break') {
            fx.ring(ev.sx,ev.sz,.4,ev.r,'#ffad3e',.32,.7)
            vfx.play('shard',{position:[ev.sx,.85,ev.sz],count:11,scale:.84,colorStart:'#fffac6',colorEnd:'#ff952e'})
          } else {
            fx.bolt([{x:ev.x,y:.72,z:ev.z},{x:ev.sx,y:1.1,z:ev.sz}],'#ffad3e',.06,.15)
            vfx.glow(ev.sx,1.1,ev.sz,.88,'#ffbd54',.17)
          }
          break
        }
        case 'shot': {
          const skin = ev.style === 'gun' ? heroSkin : turret
          if (skin) arms!.fire(skin,ev,Math.atan2(ev.tx-ev.x,ev.tz-ev.z))
          if (ev.style === 'cannon') vfx.muzzle(ev, { x: ev.tx, y: ev.ty, z: ev.tz }, 1.15)
          else if (ev.style === 'bomb') vfx.muzzle(ev, { x: ev.tx, y: ev.ty + 4, z: ev.tz }, 1)
          else if (ev.style === 'flame') vfx.jet(ev, this.onBody({ x: ev.tx, y: ev.ty, z: ev.tz }, ev.x, ev.z), 18, skin, tone)
          else if (ev.style === 'magic' || ev.style === 'element') vfx.spell(ev.x, ev.y, ev.z, ev.style === 'element' ? ev.color : skin?.colors[0] ?? ev.color, .75)
          else if (ev.style === 'rocket') vfx.muzzle(ev, { x: ev.tx, y: ev.ty + 2, z: ev.tz }, .85)
          else if (ev.style === 'bolt') vfx.strike(ev.x, ev.y, ev.z, ev.tx, ev.tz, 6, '#d6e8ff')
          else if (ev.style === 'gun') {
            // The engineer's turret: a muzzle flash and a quick tracer.
            vfx.muzzle(ev, { x: ev.tx, y: ev.ty - 1, z: ev.tz }, .4, false)
            for (let i = 0; i < 2; i++) fx.particle({ x: ev.x, y: ev.y, z: ev.z, vx: (ev.tx - ev.x) * 7, vy: (ev.ty - ev.y) * 7, vz: (ev.tz - ev.z) * 7,
              life: .14, size: .14, endSize: .1, color: '#fff2b0', gravity: 0 })
          }
          break
        }
        case 'impact': {
          const skin = ev.style === 'dragon' ? heroSkin : turret
          if (skin) arms!.impact(skin,ev.x,.86,ev.z,ev.r)
          const big = ev.style === 'bomb' || ev.style === 'blast'
          if (ev.style === 'rat') {
            // A small sharp blast: straw, splinters and a scorched ring.
            vfx.blast(ev.x, 0, ev.z, ev.r)
            fx.ring(ev.x, ev.z, .25, ev.r * 1.15, '#ffb15a', .32, .9)
            fx.burst(ev.x, .3, ev.z, '#c9a25c', 8, 4, { size: .14, additive: false, gravity: 11, life: .65 })
            this.shake(.05)
            break
          }
          if (ev.style === 'cannon' || ev.style === 'bomb' || ev.style === 'mine' || ev.style === 'bomblet' || ev.style === 'blast') {
            vfx.blast(ev.x, 0, ev.z, ev.r, { big })
            fx.ring(ev.x, ev.z, .3, ev.r * 1.2, '#ffcf7a', .35)
            this.shake(ev.style === 'bomblet' ? .05 : big ? .22 : .12)
          } else if (ev.style === 'element' || ev.style === 'magic') {
            fx.ring(ev.x, ev.z, .3, ev.r, ev.color, .4)
            vfx.spell(ev.x, .6, ev.z, ev.color, 1.1 + ev.r * .4)
          } else if (ev.style === 'meteor' || ev.style === 'flamepillar') {
            fx.sprite('flamepillar', ev.x, 0, ev.z, ev.r * 2)
            fx.ring(ev.x, ev.z, .4, ev.r, '#ff8a3a', .45)
            vfx.blast(ev.x, 0, ev.z, ev.r)
            this.shake(.15)
          } else if (ev.style === 'arrows') {
            fx.burst(ev.x, .2, ev.z, '#c9b28a', 8, 3, { size: .18, additive: false, gravity: 10 })
          } else if (ev.style === 'rocket' || ev.style === 'balloon') {
            vfx.blast(ev.x, 0, ev.z, ev.r)
            fx.ring(ev.x, ev.z, .3, ev.r * 1.1, ev.style === 'rocket' ? '#ffb15a' : '#ff8fc4', .35)
            if (ev.style === 'balloon') fx.burst(ev.x, .4, ev.z, '#f27bb0', 6, 3.5, { size: .16, additive: false, gravity: 8, life: .7 })
            this.shake(.05)
          } else if (ev.style === 'dragon') {
            vfx.blast(ev.x, 0, ev.z, ev.r)
            vfx.blaze(ev.x, ev.z, ev.r * .8, 8)
            fx.ring(ev.x, ev.z, .3, ev.r, '#ff8a3a', .35)
          } else vfx.blast(ev.x, 0, ev.z, ev.r)
          break
        }
        case 'chain': {
          const pts = ev.pts.map((p, i) => i ? this.onBody(p, ev.pts[i - 1].x, ev.pts[i - 1].z) : p)
          const skin = ev.towerKind ? turret : heroSkin
          if (skin && pts[1]) {
            arms!.fire(skin,pts[0],Math.atan2(pts[1].x-pts[0].x,pts[1].z-pts[0].z))
            for (const p of pts.slice(1,4)) arms!.impact(skin,p.x,p.y,p.z)
          }
          fx.bolt(pts, ev.towerKind === 'elemental' ? ev.color : skin?.colors[0] ?? ev.color, .32, .3, 1 + .1 * ((ev.towerLevel ?? 1) - 1) + (ev.spec === 'thunderlord' ? .25 : 0))
          vfx.glow(pts[0].x, pts[0].y, pts[0].z, 1.5, ev.color)
          for (let i = 1; i < pts.length; i++) {
            vfx.glow(pts[i].x, pts[i].y, pts[i].z, 1.3, ev.color)
            vfx.play('ray', { position: pts[i], count: 7, scale: .8, colorStart: ['#ffffff', ev.color], colorEnd: ev.color })
          }
          break
        }
        case 'pulse':
          if (turret) arms!.cast(turret,ev.x,ev.z,ev.r)
          fx.ring(ev.x, ev.z, .5, ev.r, ev.color, .55, .8)
          fx.ring(ev.x, ev.z, .3, ev.r * .7, '#ffffff', .4, .5)
          vfx.quake(ev.x, ev.z, ev.r)
          this.shake(.12)
          break
        case 'bind':
          if (turret) arms!.cast(turret,ev.from.x,ev.from.z,1.55)
          for (const p of ev.to) {
            const boss = this.bossAt(p.x, p.z)
            if (turret) arms!.impact(turret,p.x,p.y,p.z)
            const x = boss?.x ?? p.x, z = boss?.z ?? p.z, wide = boss?.body ? 1.6 + boss.body.tier : 1.3, at = this.onBody(p, ev.from.x, ev.from.z)
            if (ev.spec === 'gravity') {
              // Nothing is thrown: a thread of dark light, and the air round the victim falls inward.
              fx.bolt([ev.from, at], turret?.colors[1] ?? ev.color, .08, .34, .9)
              fx.ring(x, z, wide * 1.3, wide * .25, ev.color, .42, .9)
              fx.ring(x, z, wide * .85, wide * .1, '#d9ccff', .34, .7)
            } else if (ev.spec === 'thorns') {
              fx.tethers.cast('briar', ev.from, at, turret?.colors[1] ?? '#ffffff')
              fx.sprite('roots', x, 0, z, wide, { speed: 1.4 })
              this.holdFast(x, z, 'briar', turret?.colors[1] ?? '#ffffff')
            } else {
              const iron = turret?.colors[1] ?? (ev.spec ? '#c3cad6' : '#a9c2b7')
              fx.tethers.cast('chain', ev.from, at, iron, ev.spec ? 1.35 : 1.1)
              this.holdFast(x, z, 'chain', iron)
              fx.ring(x, z, wide * .8, wide * .42, turret?.colors[1] ?? '#cfe0da', .4, .8)
            }
            vfx.rise(x, z, .5, ev.color, 3)
          }
          break
        case 'fx':
          if (turret) arms!.cast(turret,ev.x,ev.z,ev.r ?? 1.3,0,ev.y)
          this.namedFx(ev.name, ev.x, ev.y ?? 0, ev.z, ev.r ?? 1, ev.color)
          if (ev.name === 'roots' && ev.towerKind === 'binding') this.holdFast(ev.x, ev.z, 'briar', turret?.colors[1] ?? '#ffffff', ev.r ?? 1)
          break
        case 'kill': {
          const killed = ENEMIES[ev.kind]
          if (killed) {
            this.kills.push({ x: ev.x, z: ev.z, model: killed.model, blow: ev.boss ? NO_BLOW : blowOf(ev, bursts) })
            this.deathFx(ev.x, ev.y, ev.z, killed)
          }
          const fallen = ev.boss ? this.bossAt(ev.x, ev.z) : null, at = fallen ?? ev
          vfx.finish(at.x, ev.y, at.z, ev.boss)
          if (ev.boss) {
            this.toppleFx(at.x, at.z, ev.boss, fallen)
            fx.sprite('soul', at.x, 0, at.z, 2 + ev.boss * 1.2)
            fx.ring(at.x, at.z, .5, 4 + ev.boss * 1.6, '#ffd166', .8)
            this.shake(.4 + ev.boss * .12)
          }
          if (ev.gold > 0) {
            if (ev.boss) fx.text('+' + ev.gold, at.x, fallen ? Math.min(6, fallen.top * .7) : ev.y + 1.4, at.z, 'ht-gold ht-big', 1.6)
            else fx.bounty(ev.gold, at.x, ev.y, at.z)
          }
          if (ev.boss) fx.sprite('coins', at.x, .5, at.z, 2.5 + ev.boss * .8)
          break
        }
        case 'hit':
          if (ev.crit) {
            const p = this.onBody(ev)
            fx.text(ev.amount + '!', p.x, p.y, p.z, 'ht-crit', .7)
            vfx.play('ray', { position: [p.x,p.y,p.z], count: 4, scale:.68, colorStart:'#fff6c7', colorEnd:'#ff871c' })
          }
          break
        case 'scatter':
          // He is gone between the trees; the dust of his heels is all there is to see.
          if (ev.y < 1) vfx.skirt(ev.x, ev.z, .55, 5)
          else vfx.play('mote', { position: [ev.x, ev.y, ev.z], count: 3 })
          break
        case 'leak':
          this.castleHit = .5
          vfx.spell(ev.x, 1, ev.z, '#ff4a4a', 1.6)
          vfx.play('rock', { position: [ev.x, 1, ev.z], count: 6 })
          this.shake(.18)
          break
        case 'tower': {
          const color = TOWERS[ev.kind].color
          // What happens to a tower is as large as the tower is.
          const at = this.towerAt(ev.x, ev.z), wide = at?.size.wide ?? 1.2, tall = at ? at.tops[rankOf(at.tower)] * at.size.high : 3
          if (ev.action === 'refit') {
            // The old tower comes down in a cloud of dust, and scaffolding in the new one's colours goes up in it.
            vfx.skirt(ev.x, ev.z, 2.8, 22)
            vfx.play('rock', { position: [ev.x, .8, ev.z], count: 12, scale: 1.1 })
            vfx.coil(ev.x, ev.z, 1.35, 3.4, color, '#fff2c0', .9, 2, .16)
            vfx.after(.45, () => vfx.skirt(ev.x, ev.z, 2.3, 12))
            fx.ring(ev.x, ev.z, .4, 2.4, color, .5)
            // Made to measure for the host that comes: gold runs up the new walls.
            if (at && at.tower.fitted >= 0) vfx.after(.5, () => { vfx.coil(ev.x, ev.z, 1.3 * wide, tall + 1, '#ffc02e', '#fff2c0'); vfx.rise(ev.x, ev.z, 1.2 * wide, '#ffd45e', 18) })
          } else if (ev.action === 'build') {
            vfx.skirt(ev.x, ev.z, 2.5, 18)
            vfx.play('rock', { position: [ev.x, .4, ev.z], count: 8, scale: .9 })
            vfx.after(.42, () => vfx.skirt(ev.x, ev.z, 2.2, 9))
            fx.ring(ev.x, ev.z, .4, 2.1, '#fff2c0', .4)
          } else if (ev.action === 'upgrade') {
            vfx.coil(ev.x, ev.z, 1.3 * wide, tall + 1, '#ffc02e', '#ff8a10')
            vfx.rise(ev.x, ev.z, 1.15 * wide, '#ffc83e', 16)
            // Its footing is pushed out: dust and chips all around.
            vfx.skirt(ev.x, ev.z, 1.75 * wide, 12)
            vfx.play('rock', { position: [ev.x, .35, ev.z], count: 6, scale: .7 })
            fx.ring(ev.x, ev.z, .5, 1.75 * wide, '#ffe27a', .45, .8)
          } else if (ev.action === 'spec') {
            fx.sprite('holy', ev.x, 0, ev.z, 3 * wide)
            fx.ring(ev.x, ev.z, .4, 2.6 * wide, color, .6)
            vfx.coil(ev.x, ev.z, 1.5 * wide, tall + 1.4, color, color, 1, 2, .22)
            vfx.rise(ev.x, ev.z, 1.35 * wide, color, 20)
            vfx.skirt(ev.x, ev.z, 2 * wide, 16)
            vfx.after(.55, () => vfx.spell(ev.x, tall + .3, ev.z, color, 2.4))
            this.shake(.1)
          } else if (ev.action === 'skill') {
            vfx.coil(ev.x, ev.z, 1.15 * wide, tall * .85, color, color, .6, 1)
            vfx.after(.35, () => vfx.spell(ev.x, tall * .8, ev.z, color, 1.7))
          } else {
            fx.sprite('coins', ev.x, .6, ev.z, 2.5)
            vfx.skirt(ev.x, ev.z, 2.4, 16)
            vfx.play('rock', { position: [ev.x, .8, ev.z], count: 9 })
          }
          break
        }
        case 'melee': {
          // Steel on the target: sparks every time, a slash now and then, grit under the hero's heavier blows.
          const y = .5 + Math.random() * .35
          // Whoever is hit turns the blow aside as often as it takes it.
          const foe = this.lastEnemies.get(ev.id)
          if (foe && foe.react > .3 && Math.random() < .6) {
            foe.react = 0
            foe.how = Math.random() < .6 ? 'parry' : 'flinch'
          }
          if (!ev.hero) {
            const from = foe?.face ?? 0
            vfx.power.melee(ev.towerLevel,{x:ev.x,y,z:ev.z},from,turret)
            if (turret) arms!.slash(turret,{x:ev.x+Math.sin(from)*.52,y,z:ev.z+Math.cos(from)*.52},from+Math.PI,.74,false)
            vfx.strike(ev.x + Math.sin(from) * .3, y, ev.z + Math.cos(from) * .3, ev.x + Math.sin(from), ev.z + Math.cos(from), 4, '#ffd98a', .8)
            break
          }
          // The hero's blade leaves a bright arc through whatever it cuts, forehand and backhand in turn.
          const u = this.engine.hero.unit, facing = Math.atan2(ev.x - u.x, ev.z - u.z), reach = Math.max(1.15, Math.min(2, Math.hypot(ev.x - u.x, ev.z - u.z)))
          this.backhand = !this.backhand
          this.swingT = .37
          this.swingHeading = facing
          if (this.engine.hero.id==='flameblade') {
            vfx.slash(u.x,.72,u.z,reach,facing,2.7,'#ffde76','#ff4d25',.17)
            vfx.slash(u.x,1.16,u.z,reach*.88,facing,-2.7,'#fff3c4','#ff5124',.2)
          } else if (heroSkin) arms!.slash(heroSkin,{x:u.x,y:1.04,z:u.z},facing,reach,this.backhand)
          else vfx.slash(u.x, 1.04, u.z, reach, facing, this.backhand ? -2.5 : 2.5, '#fff0c8', this.engine.hero.def.color, .15)
          const hit = this.onBody({ x: ev.x, y: y + .2, z: ev.z }, u.x, u.z)
          vfx.glow(hit.x, hit.y, hit.z, .9, '#ffe2a0', .1)
          vfx.strike(hit.x, hit.y, hit.z, u.x, u.z, 9)
          if (Math.random() < .5) vfx.skirt(ev.x, ev.z, .8, 3)
          break
        }
        case 'heroLevel': {
          const u = this.engine.hero.unit
          const tone = heroSkin?.colors[1] ?? this.engine.hero.def.color
          const upgrade = heroGrowthStage(ev.level) > heroGrowthStage(ev.level-1)
          fx.rune(u.x,u.z,upgrade ? 2.45 : 1.7,tone,1.2,{spin:1.6})
          if (upgrade) {
            fx.ring(u.x,u.z,2.4,.55,tone,.55,.9)
            vfx.after(.32,()=>{
              vfx.spell(u.x,1.6,u.z,tone,1.85)
              vfx.play('ray',{position:[u.x,1.65,u.z],colorStart:['#ffffff',tone],colorEnd:'#ffc448',count:18,scale:1.5})
            })
          }
          vfx.coil(u.x, u.z, 1.3, 3, '#ffc02e', tone, .9, 1.8)
          vfx.rise(u.x, u.z, 1.2, '#ffc83e', 18)
          fx.ring(u.x, u.z, .4, 2.4, '#ffe27a', .6)
          fx.text(this.lvText + ev.level, u.x, 2.6, u.z, 'ht-level', 1.4)
          break
        }
        case 'heroDeath':
          fx.sprite('soul', ev.x, 0, ev.z, 2.4)
          vfx.spell(ev.x, 1, ev.z, this.engine.hero.def.color, 1.8)
          fx.burst(ev.x, .8, ev.z, '#c9d3e0', 10, 3.2, { size: .16, additive: false, gravity: 9, life: .7 })
          fx.ring(ev.x, ev.z, .3, 2.4, this.engine.hero.def.color, .7, .8)
          this.shake(.12)
          break
        case 'heroRespawn':
          fx.sprite('holy', ev.x, 0, ev.z, 3)
          vfx.coil(ev.x, ev.z, 1.2, 2.8, this.engine.hero.def.color, this.engine.hero.def.color)
          vfx.rise(ev.x, ev.z, 1.2, this.engine.hero.def.color, 14)
          break
        case 'skill': {
          const effect = HERO_SKILLS[ev.id].effect
          const u = this.engine.hero.unit
          const color = heroSkin?.colors[0] ?? this.engine.hero.def.color
          const own = !!HERO_SKILLS[ev.id].own && effect.kind !== 'turret'
          if (effect.kind !== 'dragon' && effect.kind !== 'charge' && effect.kind !== 'flash' && this.engine.hero.dragonT <= 0) {
            // Every spell starts at the hero: a circle opens underfoot and light rises around the raised arm.
            this.castT = .55
            this.castHeading = Math.hypot(ev.x - u.x, ev.z - u.z) > .1 ? Math.atan2(ev.x - u.x, ev.z - u.z) : u.heading
            if (heroSkin) arms!.cast(heroSkin,u.x,u.z,2.05,this.castHeading)
            else fx.rune(u.x, u.z, 1.5, color, .9, { spin: 2.2 })
            vfx.rise(u.x, u.z, 1.1, color, 10)
            if (Math.hypot(ev.x - u.x, ev.z - u.z) > 1.5 && effect.kind !== 'line' && !own) {
              const radius = Math.min(2.6, 'r' in effect ? effect.r : 1.6)
              if (heroSkin) arms!.cast(heroSkin,ev.x,ev.z,radius,this.castHeading)
              else fx.rune(ev.x, ev.z, radius, color, .8, { spin: -1.6, alpha: .7 })
            }
          }
          switch (effect.kind) {
            case 'nova':
              if (effect.fx === 'fireDance' || effect.fx === 'stormCry') {
                const fire = effect.fx === 'fireDance'
                for (const i of [-1,1]) vfx.slash(ev.x,fire ? .84+i*.25 : 1.1,ev.z,effect.r,i*1.57,fire ? 6.4 : 3.14,'#ffffff',color,.38)
                fx.ring(ev.x,ev.z,.46,effect.r,color,.4,.88)
                if (fire) { this.spin=.5; vfx.blaze(ev.x,ev.z,effect.r,14) }
                else vfx.coil(ev.x,ev.z,effect.r*.75,3.1,'#befbff',color,.55,1.3)
              } else if (effect.fx === 'whirlwind') {
                fx.ring(ev.x, ev.z, .5, 2.8, '#fff3c4', .35, 1)
                fx.ring(ev.x, ev.z, .3, 2.2, '#9fe9ff', .45, .7)
                // Two blades of light chase each other round, with the dust they raise.
                for (let i = 0; i < 3; i++) vfx.slash(ev.x, .55 + i * .45, ev.z, effect.r * (.95 - i * .14), i * 2.1, 9.5,
                  heroSkin?.colors[i === 1 ? 2 : 1] ?? (i === 1 ? '#6fd8ff' : '#ffc23e'), heroSkin?.colors[0] ?? (i === 1 ? '#2f8fff' : '#ff8a10'), .46)
                vfx.skirt(ev.x, ev.z, effect.r, 14)
                for (const e of this.engine.enemies) if (!e.dead && Math.hypot(e.x - ev.x, e.z - ev.z) < effect.r) vfx.strike(e.x, .8, e.z, ev.x, ev.z, 5)
                this.shake(.15)
                this.spin = .5
              } else if (effect.fx === 'frostnova') {
                this.namedFx('frostnova', ev.x, 0, ev.z, effect.r)
                fx.ring(ev.x, ev.z, .2, effect.r * .7, '#ffffff', .4, .7)
                this.shake(.1)
              } else {
                fx.ring(ev.x, ev.z, .5, effect.r, '#ffcf7a', .6, .8)
                fx.ring(ev.x, ev.z, .3, effect.r * .7, '#ffffff', .45, .6)
                vfx.quake(ev.x, ev.z, effect.r)
                for (const e of this.engine.enemies) if (!e.dead && e.stunT > 0 && Math.hypot(e.x - ev.x, e.z - ev.z) < effect.r) fx.sprite('thunder', e.x, (this.lastEnemies.get(e.id)?.top ?? this.tallOf(e.def)) + .4, e.z, e.def.boss ? 2 : .9)
                this.shake(.25)
              }
              break
            case 'strike': {
              if (heroSkin) vfx.after(effect.delay,()=>arms!.impact(heroSkin,ev.x,.8,ev.z,effect.r))
              const tone = effect.fx === 'skyDive' || effect.fx === 'cinderfall' ? color : effect.fx === 'meteor' ? '#ff6a2a' : effect.fx === 'arrows' ? '#f2dfae' : effect.fx === 'holy' ? '#fff0a0' : '#ffb347'
              fx.ring(ev.x, ev.z, effect.r - .1, effect.r, tone, .85, effect.delay + .1)
              if (effect.fx === 'skyDive') {
                for (const side of [-1,0,1]) vfx.streak('#edffff',color,side ? .27 : .46,effect.delay,(k,v)=>{
                  const wing=side*(1-k)*2.5
                  v.set(ev.x+wing+(k-1)*2, .5+(1-k)*6, ev.z+(1-k)*(side ? -5 : -3.8))
                },true)
              } else if (effect.fx === 'cinderfall') {
                for (const sign of [-1,1]) vfx.streak('#ffefb3',color,.32,effect.delay,(k,v)=>{
                  v.set(ev.x+(2*k-1)*effect.r,.72,ev.z+sign*(2*k-1)*effect.r)
                },true)
              } else if (effect.fx === 'meteor') this.meteors.push({ x: ev.x, z: ev.z, t: 0, key: 'meteor' + this.meteorCount++ })
              else if (effect.fx === 'arrows') this.namedFx('arrows', ev.x, 0, ev.z, effect.r)
              else if (effect.fx === 'holy') fx.sprite('holy', ev.x, 0, ev.z, effect.r * 1.6, { delay: Math.max(0, effect.delay - .3) })
              else {
                // Dynamite is thrown: a fizzing stick flies from the hero to the spot.
                fx.particle({ x: u.x, y: 1.4, z: u.z, vx: (ev.x - u.x) / effect.delay, vy: 4, vz: (ev.z - u.z) / effect.delay, life: effect.delay, size: .3,
                  color: '#d94a3a', gravity: 8 / effect.delay }, false)
              }
              break
            }
            case 'summon':
              fx.sprite('summon', ev.x, 0, ev.z, 3)
              fx.ring(ev.x, ev.z, .4, 2.4, effect.tint, .5)
              vfx.skirt(ev.x, ev.z, 2, 10)
              vfx.rise(ev.x, ev.z, 1.6, effect.tint, 14)
              break
            case 'rally':
              fx.sprite('holy', u.x, 0, u.z, 3.6)
              fx.ring(u.x, u.z, .5, 9, color, .9, .8)
              vfx.rise(u.x, u.z, 1.6, color, 16)
              for (const t of this.engine.towers) if (t) vfx.rise(t.x, t.z, 1.2, color, 9)
              this.shake(.1)
              break
            case 'zone':
              if (effect.fx === 'eclipse') {
                fx.rune(ev.x,ev.z,effect.r,color,1.2,{spin:-1})
                vfx.coil(ev.x,ev.z,effect.r*.8,2.2,'#9b5cff','#371453',.72,2)
                break
              }
              fx.ring(ev.x, ev.z, .3, effect.r, effect.fx === 'roots' ? '#9be27a' : effect.fx === 'sanctuary' ? '#fff0a0' : '#ff8a3a', .6, .6)
              if (effect.fx === 'firestorm') {
                vfx.blast(ev.x, 0, ev.z, effect.r)
                vfx.blaze(ev.x, ev.z, effect.r, 26)
              } else {
                fx.sprite(effect.fx === 'roots' ? 'roots' : 'holy', ev.x, 0, ev.z, effect.r * 1.7)
                vfx.rise(ev.x, ev.z, effect.r, effect.fx === 'roots' ? '#8ee05a' : '#ffd95a', 18)
                if (effect.fx === 'roots') vfx.skirt(ev.x, ev.z, effect.r, 12)
              }
              break
            case 'chain':
              if (effect.siphon) {
                vfx.coil(u.x,u.z,1,2.1,'#ce93ff','#692fc6',.5,1.45)
                fx.sprite('soul',u.x,1.4,u.z,1.7)
                break
              }
              fx.sprite('thunder', u.x, 1.6, u.z, 1.6)
              vfx.spell(u.x, 2, u.z, '#7fd0ff', 1.4)
              this.shake(.06)
              break
            case 'line': {
              // A streak of light along the arrow's path.
              const x = u.x, z = u.z, dx = ev.x - x, dz = ev.z - z, d = Math.hypot(dx, dz) || 1
              if (effect.burn || effect.push) {
                for (const side of [-1,1]) vfx.streak(effect.burn ? '#ffdb54' : '#dbffff',color,.34,.21,(k,out)=>{
                  const a=side*effect.width*Math.sin(k*Math.PI)
                  out.set(x+dx*k-dz/d*a,1+.45*Math.sin(k*6),z+dz*k+dx/d*a)
                },true)
                vfx.spell(ev.x,.85,ev.z,color,1)
                break
              }
              vfx.streak('#ffd05a', '#ff8a10', .5, .13, (k, out) => { out.set(x + dx * k, 1.2, z + dz * k) })
              vfx.streak('#7fdcff', '#2f8fff', .18, .17, (k, out) => {
                const turn = Math.sin(k * 22) * .28
                out.set(x + dx * k - dz / d * turn, 1.2 + Math.cos(k * 22) * .28, z + dz * k + dx / d * turn)
              })
              for (let i = 1; i <= 9; i++) vfx.play('mote', { position: [x + dx * i / 9, 1.2, z + dz * i / 9], count: 2, size: [.1, .2], colorStart: ['#ffffff', '#ffd45a'], colorEnd: '#ff9d1e' })
              vfx.spell(ev.x, 1.1, ev.z, '#ffd45a', 1.2)
              this.shake(.05)
              break
            }
            case 'turret':
              fx.sprite('summon', ev.x, 0, ev.z, 1.8)
              vfx.skirt(ev.x, ev.z, 1.6, 10)
              vfx.play('spark', { position: [ev.x, .6, ev.z], count: 10 })
              break
            case 'warp':
              fx.ring(u.x, u.z, .5, 12, '#b98cff', .7, 1.2)
              vfx.coil(u.x, u.z, 2.6, 3.4, '#a45cff', '#5410f0', 1, 2.2, .24)
              vfx.spell(u.x, 1.2, u.z, '#a06bff', 2.4)
              for (const e of this.engine.enemies) if (!e.dead && Math.random() < .5) fx.sprite('arcane', e.x, e.y + .3, e.z, 1, { delay: Math.random() * .3 })
              break
            case 'mark':
              fx.ring(ev.x, ev.z, effect.r - .2, effect.r, ev.id==='darkSeal' ? color : '#ff6a6a', .7, .9)
              for (const e of this.engine.enemies) if (!e.dead && e.markT > 0 && Math.hypot(e.x - ev.x, e.z - ev.z) < effect.r) fx.sprite('arcane', e.x, this.lastEnemies.get(e.id)?.top ?? e.y + this.tallOf(e.def), e.z, e.def.boss ? 2 : .9)
              break
            case 'overclock':
              fx.ring(ev.x, ev.z, effect.r - .2, effect.r, '#ffb347', .6, .8)
              for (const t of this.engine.towers) if (t && Math.hypot(t.x - ev.x, t.z - ev.z) < effect.r) {
                const roof = this.roofAt(t.x, t.z)
                vfx.coil(t.x, t.z, 1.75, roof + 1, '#ffb02e', '#ff5a10', .55, 1.4)
                vfx.play('spark', { position: [t.x, roof, t.z], count: 12 })
              }
              break
            case 'dragon':
              break
            default:
              this.arts.cast(ev.id, ev.x, ev.z)
          }
          break
        }
        case 'art': {
          if (ev.id === 'conversion' && ev.by !== undefined) {
            // He walks on as one of ours: nobody falls here.
            const last = this.lastEnemies.get(ev.by)
            if (last?.wake) vfx.landed(last.wake)
            this.lastEnemies.delete(ev.by)
          }
          if (ev.id === 'flashfire' && ev.on === 'step') { this.swingT = .3; this.swingHeading = this.engine.hero.unit.heading; this.backhand = !this.backhand }
          if (ev.id === 'deadMarch' && ev.on === 'rise') this.fallen.rouse(ev.x, ev.z, 1.6)
          this.arts.beat(ev)
          break
        }
        case 'evade': {
          if (!ev.out) break
          // They saw it coming: a mark jumps up over a few of them, and now and then the front rank calls out.
          let marks = 0
          for (const en of this.engine.enemies) {
            if (marks >= 5) break
            if (en.dead || (en.x - ev.x) ** 2 + (en.z - ev.z) ** 2 > (ev.r + .3) ** 2 || !this.engine.evade?.watches(en)) continue
            marks++
            fx.text('!', en.x, (this.lastEnemies.get(en.id)?.top ?? this.tallOf(en.def)) + .45, en.z, 'ht-dodge', .55)
          }
          if (ev.out >= 3 && this.time - this.dodgeAt > 5) { this.dodgeAt = this.time; fx.text(this.dodgeText, ev.x, 3.1, ev.z, 'ht-shout', .95) }
          break
        }
        case 'wave':
          break
        case 'boss':
          this.entrance.arrive(this.engine.level, this.engine.wave, ev.tier, fx.reduced)
          break
        case 'ability': {
          // Casters draw a circle underfoot as the spell goes off.
          this.nameAbility(ev.kind, ev.by)
          // Round a big boss the spell is as big as the boss, and centred on its body. Only the ring that marks the reach stays true.
          const by = ev.by === undefined ? undefined : this.lastEnemies.get(ev.by), body = by?.body
          // (One that jumps down the road was last drawn where it left.)
          const there = body && ev.kind !== 'surface' && ev.kind !== 'blink'
          const big = body ? .9 + body.tier * .45 : 1, x = there ? by!.x : ev.x, z = there ? by!.z : ev.z
          const rune = ABILITY_RUNE[ev.kind]
          if (rune) fx.rune(x, z, body ? Math.max(body.w, body.l) * .55 : Math.min(2.2, Math.max(1, ev.r * .6)), rune, .85, { spin: 1.8 })
          const wide = body ? Math.max(body.w, body.l) * .5 : 1, tall = body ? body.h : 1.6
          // From the caster's hand to everybody it reaches, so that nobody has to guess who got what.
          const reach = (list: readonly { x: number; z: number; y?: number }[], colour: string, most: number, height: number, land: (o: { x: number; z: number }) => void) => {
            if (fx.reduced) return
            const from = new THREE.Vector3(x, tall * .8, z)
            for (const o of list.slice(0, most)) {
              const to = new THREE.Vector3(o.x, (o.y ?? 0) + height, o.z)
              vfx.streak('#ffffff', colour, .14, .34, (k, out) => { out.lerpVectors(from, to, k); out.y += Math.sin(k * Math.PI) * 1.1 })
              vfx.after(.24, () => land(o))
            }
          }
          const inside = (o: { x: number; z: number }) => Math.hypot(o.x - ev.x, o.z - ev.z) <= ev.r
          if (ev.kind === 'heal') {
            fx.sprite('heal', x, .2, z, 2.2 * big)
            vfx.rise(x, z, wide * 1.3, '#59f08a', 14, body ? wide * .8 : 0, big)
            fx.ring(ev.x, ev.z, .4, ev.r, '#7dffa0', .55, .8)
            reach(this.engine.enemies.filter(o => !o.dead && o.id !== ev.by && inside(o)), '#4fe886', 8, .8, o => vfx.rise(o.x, o.z, .4, '#7dffa0', 5))
          }
          else if (ev.kind === 'selfHeal') {
            fx.sprite('heal', x, .2, z, 3.4 * big)
            vfx.coil(x, z, wide * 1.1, tall, '#4fe886', '#12a84a', .9, 1.4, .2 * big)
            vfx.rise(x, z, wide * 1.4, '#59f08a', 22, body ? wide * .8 : 0, big)
            fx.ring(x, z, 2.6 * big, .4, '#7dffa0', .9, .8)
          } else if (ev.kind === 'fortify') {
            fx.ring(ev.x, ev.z, .5, ev.r, '#ffd977', .7, .95)
            fx.ring(ev.x, ev.z, .3, ev.r * .7, '#fff3c4', .55, .7)
            fx.sprite('holy', x, 0, z, 2.6 * big)
            vfx.rise(x, z, wide * 1.4, '#ffd95a', 22, body ? wide * .8 : 0, big)
            for (const o of this.engine.enemies) if (!o.dead && o.wardT > 0 && Math.random() < .5 && Math.hypot(o.x - ev.x, o.z - ev.z) <= ev.r)
              fx.ring(o.x, o.z, .7, .35, '#ffd977', .45, .7)
          } else if (ev.kind === 'drop') {
            // A whistle blast: rings race up for the airship to see.
            for (let i = 0; i < 3; i++) fx.ring(x, z, .3, (1.4 + i * .5) * big, '#ff9b6a', .5 + i * .12, .8, .3 + i * 1.1 * big)
          }
          else if (ev.kind === 'summon') {
            fx.sprite('summon', x, 0, z, 2.4 * big)
            vfx.rise(x, z, wide * 1.5, rune ?? '#b06cff', 20, body ? wide * .8 : 0, big)
            vfx.skirt(x, z, wide * 2, 12)
            // Each of the new ones comes up through a circle of his own.
            const raised = this.engine.enemies.find(o => o.id === ev.by)?.def.summon?.kind
            for (const o of this.engine.enemies) if (!o.dead && o.kind === raised && o.age < .2 && Math.hypot(o.x - ev.x, o.z - ev.z) < 6) {
              fx.rune(o.x, o.z, .62, '#b06cff', .9, { spin: -2.2 })
              if (!fx.reduced) vfx.rise(o.x, o.z, .5, '#b06cff', 7)
            }
          }
          else if (ev.kind === 'disable') {
            fx.sprite('darkblast', x, .3, z, 2.5 * big)
            fx.ring(ev.x, ev.z, .5, ev.r, '#b06cff', .7, .9)
            vfx.spell(x, tall * .75, z, '#a24dff', 1.6 * big)
            vfx.rise(x, z, wide * 1.4, '#a24dff', 18, body ? wide * .8 : 0, big)
            reach(this.engine.towers.flatMap(t => (t && t.disabledT > 0 && inside(t) ? [t] : [])), '#a24dff', 8, 1.7, o => { vfx.glow(o.x, 1.8, o.z, 2, '#a24dff', .3); fx.ring(o.x, o.z, 1.5, .4, '#c77dff', .4, .9) })
          }
          else if (ev.kind === 'stomp') { vfx.quake(ev.x, ev.z, ev.r, big); fx.ring(ev.x, ev.z, .5, ev.r, '#d9b38c', .5); this.shake(.25 * big) }
          else if (ev.kind === 'haste') {
            for (let i = 0; i < (fx.reduced ? 1 : 3); i++) vfx.after(i * .16, () => fx.ring(ev.x, ev.z, .4, ev.r, '#53f8ed', .5, .8))
            vfx.rise(x, z, wide * 1.2, '#53f8ed', 12, wide * .45, 1.2)
            if (!fx.reduced) for (const o of this.engine.enemies.filter(o => !o.dead && o.id !== ev.by && inside(o)).slice(0, 12)) vfx.rise(o.x, o.z, .35, '#53f8ed', 4)
          }
          else if (ev.kind === 'shield') {
            vfx.coil(x, z, wide, tall, '#f5ffff', '#69c7ff', .48, 1.15)
            vfx.glow(x, tall * .5, z, wide * 1.8, '#69c7ff')
          }
          else if (ev.kind === 'charge') {
            fx.sprite('slash', x, .4, z, 2.2 * big)
            vfx.skirt(x, z, wide * 1.6, 16)
            vfx.play('rock', { position: [x, .3, z], count: 8, scale: big })
            this.shake(.12)
          } else if (ev.kind === 'rage') {
            // Fire breaks out all round its feet and streams up its sides.
            vfx.glow(x, tall * .5, z, wide * 3.4, '#ff3b1e', .3)
            for (let i = 0; i < 12; i++) {
              const a = i / 12 * Math.PI * 2, fx0 = x + Math.cos(a) * wide * 1.15, fz0 = z + Math.sin(a) * wide * 1.15
              vfx.play('flame', { position: [fx0, .4, fz0], direction: [Math.cos(a) * .35, 1, Math.sin(a) * .35], spread: .2, count: 4, scale: 1.3 * big, speed: [1.6, 4.4] })
            }
            vfx.coil(x, z, wide * 1.15, tall, '#ff7a1e', '#ff1e08', .7, 1.3, .24 * big)
            fx.ring(x, z, .5, ev.r * 1.6 * big, '#ff3b3b', .6, .8)
            this.shake(.2)
          } else if (ev.kind === 'revive') {
            fx.sprite('soul', x, .2, z, 2.8 * big)
            fx.sprite('holy', x, 0, z, ev.r * 1.2 * big)
            fx.ring(x, z, .3, ev.r * 1.5 * big, '#ffe28a', .9, 1)
            vfx.coil(x, z, wide * 1.2, tall * 1.1, '#ffc23e', '#ff8a10', 1.1, 2, .24 * big)
            vfx.rise(x, z, wide * 1.4, '#ffd95a', 26, body ? wide * .8 : 0, big)
            this.shake(.15)
          } else if (ev.kind === 'burrow') {
            fx.sprite('earthspike', x, 0, z, 2.4 * big)
            vfx.quake(x, z, wide * 1.3, big)
          } else if (ev.kind === 'surface') {
            vfx.quake(x, z, wide * 1.6, big)
            vfx.play('rock', { position: [x, .4, z], count: 14, scale: 1.2 * big })
            this.shake(.15)
          } else if (ev.kind === 'blink') {
            fx.sprite('arcane', x, .3, z, 2.4 * big)
            vfx.coil(x, z, wide * 1.1, tall, '#a45cff', '#5410f0', .45, 1.6, .22 * big)
            vfx.spell(x, tall * .5, z, '#a06bff', 1.6 * big)
          } else { fx.sprite('shatter', x, .6 * big, z, 2 * big); vfx.shatter(x, tall * .4, z, 1.4 * big) }
          break
        }
        case 'barrier':
          vfx.skirt(ev.x, ev.z, 1.8, 14)
          break
        case 'barrierBreak':
          vfx.skirt(ev.x, ev.z, 2.2, 16)
          fx.burst(ev.x, .5, ev.z, '#7d6448', 20, 4, { size: .3, additive: false, gravity: 10, life: .9 })
          this.shake(.12)
          break
        case 'unitDeath':
          // The soldier topples (see buryOwn); bits of armour fly and a small wisp rises.
          this.unitDeaths.push({ x: ev.x, z: ev.z })
          fx.burst(ev.x, .7, ev.z, '#c9d3e0', 6, 2.6, { size: .13, additive: false, gravity: 9, life: .55 })
          fx.particle({ x: ev.x, y: .8, z: ev.z, vy: 1.1, life: .9, size: .5, endSize: .1, color: '#cfe8ff', gravity: 0, alpha: .6 })
          fx.sprite('poof', ev.x, .2, ev.z, 1.2, { delay: .3 })
          break
        case 'victory':
          this.celebrate = 4.5
          break
        case 'grant': {
          const u = this.engine.hero.unit
          fx.sprite('coins', u.x, .6, u.z, 4)
          fx.text('+' + ev.amount, u.x, 3, u.z, 'ht-gold ht-big', 2.2)
          vfx.coil(u.x, u.z, 1.4, 3.4, '#ffc02e', '#ff8a10', .9, 1.8)
          vfx.rise(u.x, u.z, 2, '#ffc83e', 34)
          this.celebrate = Math.max(this.celebrate, 1.6)
          break
        }
        case 'barrage':
          this.launches.push({ x: ev.x, z: ev.z, t: 0 })
          vfx.blast(ev.x, 1.2, ev.z, 1.8, { ground: false })
          vfx.skirt(ev.x, ev.z, 2.6, 14)
          this.shake(.15)
          break
        case 'skyfall':
          this.falling.push({ x: ev.x, y: ev.y, z: ev.z, t: 0 })
          break
        case 'balloon':
          if (ev.action === 'launch') fx.burst(ev.x, ev.y, ev.z, '#ffffff', 10, 1.6, { size: .4, life: .6, additive: false, gravity: -1 })
          else { fx.sprite('poof', ev.x, ev.y - .5, ev.z, 2.2); fx.burst(ev.x, ev.y + .8, ev.z, '#f27bb0', 14, 3, { size: .25, life: .6, gravity: 6 }) }
          break
        case 'chop': {
          const node = this.engine.nodes[ev.node]
          this.nodeAnim.set(ev.node, { shake: .3, fall: 0, dir: 0 })
          fx.burst(ev.x, ev.kind === 'wood' ? .7 : .5, ev.z, CHIP_COLOR[ev.kind], 7, 2.6,
            { size: .16, additive: ev.kind === 'crystal', gravity: ev.kind === 'crystal' ? 2 : 10, life: .5 })
          if (node && ev.kind === 'crystal') fx.sprite('arcane', ev.x, .4, ev.z, 1.2)
          break
        }
        case 'harvest': {
          const u = this.engine.hero.unit
          this.nodeAnim.set(ev.node, { shake: 0, fall: .0001, dir: Math.atan2(ev.x - u.x, ev.z - u.z) })
          fx.sprite('coins', ev.x, .5, ev.z, 2)
          fx.text('+' + ev.gold, ev.x, 2, ev.z, 'ht-gold', 1.1)
          fx.burst(ev.x, .6, ev.z, CHIP_COLOR[ev.kind], 16, 3.5, { size: .22, additive: ev.kind === 'crystal', gravity: 9, life: .8 })
          if (ev.kind !== 'wood') fx.sprite('poof', ev.x, .2, ev.z, 1.8)
          break
        }
        case 'node': {
          const node = this.engine.nodes[ev.node]
          if (!node) break
          const view = this.staticModel('rock', '#8a7d6e', 'prop')
          view.position.set(node.x, 0, node.z)
          view.rotation.y = ev.node * 2.3
          view.scale.setScalar(.01)
          this.dynamic.add(view)
          this.nodeViews.set(node.id, view)
          this.nodePop.set(node.id, 0)
          fx.burst(node.x, .4, node.z, '#8a7358', 10, 3, { size: .3, additive: false, gravity: 9, life: .7 })
          break
        }
        case 'rumble':
          this.shake(.18)
          if (ev.kind === 'cave') {
            const cave = this.nearestCave(ev.x, ev.z)
            if (cave) cave.shake = 3
          }
          for (let i = 0; i < 10; i++) {
            const a = Math.random() * Math.PI * 2, r = Math.random() * 3
            fx.particle({ x: ev.x + Math.cos(a) * r, y: .1, z: ev.z + Math.sin(a) * r, vy: 1 + Math.random() * 1.5, life: .9, size: .5, endSize: .9,
              color: '#a08a6e', alpha: .55, gravity: 1 }, false)
          }
          break
        case 'cave': {
          const view = this.caveViews[ev.index]
          if (view?.seal) view.seal.visible = false
          if (view) view.shake = 0
          const cave = this.engine.level.map.caves[ev.index]
          if (cave) for (const o of this.roadObjects[cave.path] ?? []) o.visible = true
          vfx.blast(ev.x, 0, ev.z, 3.6, { big: true })
          vfx.play('rock', { position: [ev.x, 1.4, ev.z], count: 26, scale: 1.7 })
          this.shake(.45)
          break
        }
        case 'quake': {
          this.shake(.9)
          const { width, height } = this.engine.level.map
          for (let i = 0; i < 6; i++) {
            const x = width * (.15 + Math.random() * .7), z = height * (.15 + Math.random() * .7)
            vfx.after(i * .1, () => vfx.quake(x, z, 2.4))
          }
          ev.rocks.forEach((r, k) => {
            const group = this.staticModel('rock', '#8a7d6e', 'prop')
            group.visible = false
            group.scale.setScalar(1.2)
            this.dynamic.add(group)
            this.boulders.push({ group, x: r.x, z: r.z, t: 0, delay: k * .18 })
          })
          if (ev.detour >= 0) {
            const d = this.engine.level.map.detours[ev.detour]
            if (d) {
              for (const o of this.roadObjects[d.alt] ?? []) o.visible = true
              const closed = this.closedRoads[ev.detour]
              if (closed) closed.visible = true
              const path = this.engine.level.map.paths[d.alt]
              for (let i = d.from; i <= d.altTo; i += 2) {
                fx.burst(path[i].x, .2, path[i].z, '#a08a6e', 3, 2, { size: .45, additive: false, gravity: 3, life: .8 })
              }
            }
          }
          break
        }
        case 'roar': {
          const color = ev.tier >= 3 ? '#ff4d6d' : ev.tier === 2 ? '#ff9b4a' : '#ffd166'
          const l = this.lastEnemies.get(ev.enemy), x = l?.x ?? ev.x, z = l?.z ?? ev.z
          fx.ring(x, z, .5, 2.5 + ev.tier * 2, color, .8, .9)
          fx.ring(x, z, .3, 2 + ev.tier * 1.4, '#ffffff', .55, .6, .15)
          if (!ev.cameo) this.shake(.08 + ev.tier * .1)
          this.speak(ev)
          break
        }
        case 'cameo':
          if (ev.action === 'arrive') {
            fx.sprite('summon', ev.x, 0, ev.z, 4)
            fx.sprite('darkblast', ev.x, .3, ev.z, 3)
          } else {
            fx.sprite('arcane', ev.x, .4, ev.z, 3)
            fx.sprite('poof', ev.x, .2, ev.z, 3)
          }
          break
        case 'enemyShot':
          fx.bolt([this.onBody(ev, ev.tx, ev.tz), { x: ev.tx, y: ev.ty, z: ev.tz }], '#ffd6a0', .02, .14)
          vfx.strike(ev.tx, ev.ty, ev.tz, ev.x, ev.z, 5)
          break
        case 'mend':
          fx.bolt([this.onBody(ev, ev.tx, ev.tz), this.onBody({ x: ev.tx, y: ev.ty, z: ev.tz }, ev.x, ev.z)], '#7dffa0', .08, .35)
          fx.sprite('heal', ev.tx, Math.max(0, ev.ty - .6), ev.tz, 1.5)
          break
        case 'hurl': {
          this.nameAbility(ev.last ? 'empty' : 'hurl', ev.by)
          const model = ENEMIES[ev.kind]?.model ?? 'imp'
          const obj = this.staticModel(model, '#b0503a', 'unit')
          obj.scale.setScalar(ENEMIES[ev.kind] ? this.scaleOf(ENEMIES[ev.kind]) : .8)
          const hand = this.handOf(ev.x, ev.y, ev.z, ev.by)
          obj.position.copy(hand)
          this.dynamic.add(obj)
          this.lobs.push({ obj, from: hand, to: new THREE.Vector3(ev.tx, 0, ev.tz), t: 0, dur: ev.dur })
          fx.burst(hand.x, hand.y, hand.z, '#d9b38c', 8, 2, { size: .25, additive: false, gravity: 6, life: .5 })
          break
        }
        case 'dismount': {
          // The fallen mount sinks away instead of the whole rider.
          for (const last of this.lastEnemies.values()) {
            if (last.model !== ENEMIES.boarrider?.model || Math.hypot(last.x - ev.x, last.z - ev.z) > .4) continue
            if (this.lib.has('boar')) last.model = 'boar'
            break
          }
          fx.sprite('poof', ev.x, .2, ev.z, 2)
          fx.burst(ev.x, .4, ev.z, '#a08a6e', 12, 2.6, { size: .3, additive: false, gravity: 9, life: .6 })
          fx.text(this.dismountText, ev.x, 2, ev.z, 'ht-crit', .8)
          break
        }
        case 'fuse':
          vfx.blast(ev.x, .4, ev.z, 1.8)
          fx.ring(ev.x, ev.z, .3, 2.4, '#ff8a3a', .55)
          this.shake(.1)
          break
        case 'jamThrow': {
          this.nameAbility(ev.mode, ev.by)
          const geo = ev.mode === 'rubble' ? new THREE.DodecahedronGeometry(.4) : ev.mode === 'seal' ? new THREE.IcosahedronGeometry(.32) : new THREE.OctahedronGeometry(.36)
          const mat = ev.mode === 'rubble' ? new THREE.MeshLambertMaterial({ color: 0x7d6a55 })
            : new THREE.MeshBasicMaterial({ color: ev.mode === 'seal' ? 0xb06cff : 0xbff1ff, toneMapped: false })
          const mesh = new THREE.Mesh(geo, mat)
          this.dynamic.add(mesh)
          if (this.bossAt(ev.x, ev.z)) mesh.scale.setScalar(1.7)
          this.throws.push({ mesh, from: this.handOf(ev.x, ev.y, ev.z, ev.by), to: new THREE.Vector3(ev.tx, .4, ev.tz), t: 0 })
          break
        }
        case 'jam': {
          const p = this.engine.level.map.pads[ev.pad]
          if (ev.mode === 'rubble') { vfx.quake(p.x, p.z, 1.8, 1.4); vfx.play('rock', { position: [p.x, .8, p.z], count: 12, scale: 1.3 }); this.shake(.15) }
          else if (ev.mode === 'seal') { fx.sprite('darkblast', p.x, .3, p.z, 3); fx.ring(p.x, p.z, .4, 1.6, '#b06cff', .6); vfx.spell(p.x, 1.6, p.z, '#a24dff', 1.8) }
          else { vfx.frost(p.x, .3, p.z, 1.9); vfx.shatter(p.x, 1.8, p.z, 1.6) }
          break
        }
        case 'chip': {
          const p = this.engine.level.map.pads[ev.pad]
          const color = ev.mode === 'ice' ? '#d6f6ff' : '#8a7358'
          fx.burst(p.x, ev.mode === 'ice' ? 1.6 : .5, p.z, color, 6, 2.6, { size: .2, additive: ev.mode === 'ice', gravity: 10, life: .45 })
          const view = this.jamViews.get(ev.pad)
          if (view) view.group.userData.hit = .15
          break
        }
        case 'unjam': {
          const p = this.engine.level.map.pads[ev.pad]
          if (ev.mode === 'ice') { fx.sprite('shatter', p.x, 1.2, p.z, 3); vfx.shatter(p.x, 1.6, p.z, 4) }
          else if (ev.mode === 'seal') { fx.sprite('arcane', p.x, .4, p.z, 2.6); fx.sprite('coins', p.x, .5, p.z, 2); vfx.spell(p.x, 1.6, p.z, '#a24dff', 2) }
          else { vfx.skirt(p.x, p.z, 2, 14); vfx.play('rock', { position: [p.x, .8, p.z], count: 14, scale: 1.2 }) }
          break
        }
        case 'dragon':
          if (ev.action === 'start') {
            if (heroSkin) arms!.cast(heroSkin,ev.x,ev.z,2.8)
            vfx.blast(ev.x, .4, ev.z, 2.6, { big: true })
            vfx.coil(ev.x, ev.z, 2, 4.6, '#ff8a1e', '#ff1e08', .8, 2, .3)
            vfx.blaze(ev.x, ev.z, 2, 24)
            fx.ring(ev.x, ev.z, .5, 4, '#ff8a3a', .7)
            this.shake(.3)
          } else {
            vfx.play('smoke', { position: [ev.x, 1.8, ev.z], count: 12, scale: 1.5 })
            vfx.play('mote', { position: [ev.x, 1.8, ev.z], count: 16, scale: 1.6, size: [.09, .17], colorStart: ['#fff0a0', '#ffa63a'], colorEnd: '#ff4a14' })
          }
          break
        case 'unlock': {
          const u = this.engine.hero.unit
          fx.sprite('holy', u.x, 0, u.z, 3.4)
          vfx.coil(u.x, u.z, 1.4, 3.4, '#ff8a1e', '#ff3008', .9, 1.8)
          vfx.rise(u.x, u.z, 1.4, '#ff8a3a', 18)
          break
        }
        default: break
      }
    }
  }
  private towerAt(x: number, z: number) {
    for (const v of this.towerViews.values()) if (Math.abs(v.tower.x - x) < .6 && Math.abs(v.tower.z - z) < .6) return v
    return undefined
  }
  /** Height at which something reaches the head of the tower that stands here. */
  private roofAt(x: number, z: number) {
    const v = this.towerAt(x, z)
    return v ? .25 + Math.max(1.4, v.headY) * v.size.high : 1.8
  }
  /** How high the tower on this pad reaches. */
  private tallAt(pad: number) {
    const t = this.engine.towers[pad], v = t && this.towerViews.get(t.id)
    return v ? .25 + v.tops[rankOf(t)] * v.size.high : 0
  }
  /** The rules shoot from a tower of the size it was sculpted in. Its fire leaves the one that is drawn. */
  private muzzle<T extends { x: number; y: number; z: number }>(p: T): T {
    const v = this.towerAt(p.x, p.z)
    return v ? { ...p, y: .25 + (p.y - .25) * v.size.high } : p
  }
  private nearestCave(x: number, z: number) {
    let best: typeof this.caveViews[number] | null = null, bestD = Infinity
    this.caveViews.forEach(view => {
      const d = Math.hypot(view.group.position.x - x, view.group.position.z - z)
      if (d < bestD) { best = view; bestD = d }
    })
    return best as typeof this.caveViews[number] | null
  }
  /** The name of the skill a boss has just used, floating up over its head. */
  private readonly called = new Map<string, number>()
  private calledAt = -9
  private nameAbility(kind: string, by: number | undefined) {
    const e = by === undefined ? undefined : this.engine.enemies.find(o => o.id === by)
    if (!e || !this.abilityText) return
    if (!e.def.boss) {
      // A wave brings a dozen of them: one speaks for all, and not everybody at once.
      const key = e.kind + ' ' + kind
      if (this.time - (this.called.get(key) ?? -9) < 4.5 || this.time - this.calledAt < 1) return
      const word = this.abilityText(kind)
      if (!word) return
      this.called.set(key, this.time)
      this.calledAt = this.time
      this.fx.text(word, e.x, e.y + this.tallOf(e.def) + .85, e.z, 'ht-trick ht-named', 1.35)
      return
    }
    const text = this.abilityText(kind)
    if (!text) return
    // Two skills in one breath: the second name goes above the first.
    const row = this.named.id === e.id && this.time - this.named.at < 1.2 ? this.named.row + 1 : 0
    this.named = { id: e.id, at: this.time, row: row % 3 }
    const l = this.lastEnemies.get(e.id)
    this.fx.text(text, l?.x ?? e.x, (l?.overY ?? e.y + this.tallOf(e.def)) + .9 + this.named.row * .95, l?.overZ ?? e.z, 'ht-skillname', 1.5)
  }
  /** A speech bubble over a boss that follows it while it roars. */
  private speak(ev: RoarEvent) {
    if (!this.overlay || !this.bubbleText) return
    const text = this.bubbleText(ev)
    if (!text) return
    for (const b of this.bubbles) if (b.enemy === ev.enemy) b.t = 9
    const el = document.createElement('div')
    el.className = 'ht-bubble' + (ev.tier >= 3 ? ' ht-bubble-final' : '')
    el.textContent = text
    this.overlay.appendChild(el)
    this.bubbles.push({ el, enemy: ev.enemy, x: ev.x, y: ev.y, z: ev.z, t: 0 })
  }
  lvText = 'LV '
  private spin = 0
  private backhand = false
  private celebrate = 0
  private meteors: { x: number; z: number; t: number; key: string }[] = []
  private meteorCount = 0

  private namedFx(name: string, x: number, y: number, z: number, r: number, color?: string) {
    const fx = this.fx, vfx = fx.vfx
    switch (name) {
      case 'arrows':
        vfx.volley(x, z, r)
        break
      case 'blast': fx.ring(x, z, r * .9, r, '#ff9b4a', .5, .7); break
      case 'flamepillar': fx.ring(x, z, r * .9, r, '#ff7a2f', .5, .7); break
      case 'meteor':
        this.meteors.push({ x, z, t: .25, key: 'meteor' + this.meteorCount++ })
        break
      case 'poison': fx.sprite('poison', x, 0, z, r * 2); vfx.rise(x, z, r, '#7be04a', 8); break
      case 'fire': vfx.blaze(x, z, r, 12); vfx.glow(x, .5, z, r * 2.2, '#ff8a2e'); break
      case 'arcane': fx.sprite('arcane', x, y + .6, z, 2.2); vfx.spell(x, y + 1, z, '#a06bff', 1.7); break
      case 'portal': case 'lock': fx.sprite('arcane', x, y + .4, z, 1.4); break
      case 'roots': fx.sprite('roots', x, 0, z, r * 1.8); vfx.skirt(x, z, r, 6); break
      case 'darkblast': fx.sprite('darkblast', x, .3, z, r * 2); fx.ring(x, z, .3, r, '#a66bff', .6); vfx.spell(x, .9, z, '#a24dff', 1 + r * .4); break
      case 'lightning': {
        // A bolt out of the sky, with the ground lit and stones thrown where it strikes.
        fx.bolt([{ x: x + 1.2, y: 11, z: z - 1.5 }, { x, y: .2, z }], '#8fd6ff', .7, .3, 1.6)
        fx.sprite('thunder', x, y + .5, z, 1.6)
        vfx.glow(x, .9, z, 3.4, '#7fd0ff', .2)
        vfx.play('ray', { position: [x, .4, z], count: 12, colorStart: ['#ffffff', '#a6e2ff'], colorEnd: '#3f9ce0' })
        vfx.play('rock', { position: [x, .1, z], count: 3 })
        this.shake(.05)
        break
      }
      case 'impact': vfx.blast(x, y, z, 1.2, { ground: y < 1 }); break
      case 'frostnova': vfx.frost(x, 0, z, r); fx.ring(x, z, .3, r, '#bff1ff', .7); break
      case 'earthspike': fx.sprite('earthspike', x, 0, z, 1.8); vfx.quake(x, z, .9); break
      case 'explosion': vfx.blast(x, 0, z, r, { big: true }); fx.ring(x, z, .4, r * 1.2, '#ffb15a', .5); this.shake(.3); break
      case 'skyDive':
        vfx.spell(x,.63,z,'#66ecff',1.6)
        vfx.skirt(x,z,r,11)
        fx.ring(x,z,.23,r,'#c4f6ff',.34)
        break
      case 'cinderfall':
        vfx.blaze(x,z,r,13)
        fx.ring(x,z,r,.34,'#ff7741',.28)
        break
      case 'fireburst': vfx.blast(x, 0, z, r); vfx.blaze(x, z, r * .8, 10); break
      case 'soul':
        // Raised from the dead: he gets up from where he lay.
        this.fallen.rouse(x, z)
        fx.sprite('soul', x, 0, z, 1.6)
        break
      case 'heal': fx.sprite('heal', x, .2, z, 1.5); vfx.rise(x, z, .5, '#59f08a', 4); break
      case 'arrowhit': vfx.skirt(x, z, r, 16); vfx.play('rock', { position: [x, .2, z], count: 8, scale: .7 }); fx.ring(x, z, .3, r, '#f2dfae', .4); break
      case 'holy':
        fx.sprite('holy', x, 0, z, r * 1.8)
        fx.ring(x, z, .4, r, '#fff0a0', .6)
        vfx.glow(x, .8, z, r * 2.4, '#ffe27a', .24)
        vfx.play('ray', { position: [x, .5, z], direction: [0, 1, 0], spread: 1, count: 16, scale: 1.2, colorStart: ['#ffffff', '#ffe27a'], colorEnd: '#ffb52e' })
        vfx.rise(x, z, r, '#ffd95a', 14)
        for (const u of this.engine.units) if (!u.dead && Math.hypot(u.x - x, u.z - z) < r + .5) fx.sprite('heal', u.x, .2, u.z, 1.2)
        break
      case 'slash': fx.sprite('slash', x, .5, z, 1.6 * Math.max(1, r * .6)); break
      case 'quake': vfx.quake(x, z, r); fx.ring(x, z, .3, r, '#d9b38c', .5); this.shake(.12); break
      case 'overdrive': vfx.play('spark', { position: [x, 1.6, z], count: 14 }); break
      case 'poof': fx.sprite('poof', x, .2, z, 1.2); break
      default: vfx.blast(x, y, z, r, { ground: y < 1 })
    }
    void color
  }

  // ------------------------------------------------------------------- frame
  markMove(x: number, z: number) {
    this.moveMarker.position.set(x, .06, z)
    this.moveT = 0
  }

  setSelection(sel: Selection) {
    this.wonders?.focus(sel.wonder?.spot ?? -1, sel.wonder?.act)
    const pad = sel.pad ?? -1
    if (pad >= 0) {
      const p = this.engine.level.map.pads[pad]
      this.padRing.position.set(p.x, .3, p.z)
      this.padRing.scale.setScalar(this.padWide[pad] ?? 1)
      this.padRing.visible = true
    } else this.padRing.visible = false
    if (sel.range) {
      const { x, z, r } = sel.range
      for (const o of [this.rangeRing, this.rangeDisc]) {
        o.position.set(x, .07, z)
        o.scale.set(r, 1, r)
        o.visible = true
        ;(o.material as THREE.MeshBasicMaterial).color.set(sel.range.color ?? '#ffffff')
      }
    } else { this.rangeRing.visible = false; this.rangeDisc.visible = false }
    if (sel.rally) { this.rallyFlag.position.set(sel.rally.x, 0, sel.rally.z); this.rallyFlag.visible = true } else this.rallyFlag.visible = false
    this.aim.show(sel.cursor ?? null, this.time)
  }

  frame(dt: number) {
    this.time += dt
    const e = this.engine
    this.simStep = e.time - this.simTime
    this.simTime = e.time
    this.placeCamera(dt)
    this.camera.updateMatrixWorld()
    this.syncTowers(dt)
    this.drawEnemies(dt)
    this.drawUnits(dt)
    this.drawHero(dt)
    this.arts.update(dt, this.simStep)
    const jolt = this.arts.shaken
    if (jolt > 0) this.shake(jolt)
    this.tracks.update(dt)
    this.drawMeteors(dt)
    this.drawProjectiles(dt)
    this.drawZones(dt)
    this.drawBarriers()
    this.drawBars()
    this.drawWorldChanges(dt)
    this.vignettes.update(dt, this.time)
    this.wonders?.update(dt)
    this.drawJams(dt)
    this.drawPads(dt)
    this.drawLobs(dt)
    this.drawSkyfire(dt)
    this.drawBubbles(dt)
    if (this.castleWorks.update(e, dt, this.fx)) this.refreshShadows()
    this.castleDress?.update(dt, this.fx.vfx, e.castleLevel)
    if (this.castleHit > 0) {
      this.castleHit -= dt
      this.castle.position.x = this.castleHome.x + Math.sin(this.time * 60) * this.castleHit * .12
    } else this.castle.position.x = this.castleHome.x
    if (this.moveT < .8) {
      this.moveT += dt
      this.moveMarker.visible = true
      const k = this.moveT / .8
      this.moveMarker.scale.setScalar(1 + k)
      ;(this.moveMarker.material as THREE.MeshBasicMaterial).opacity = .9 * (1 - k)
    } else this.moveMarker.visible = false
    if (this.rangeRing.visible) (this.rangeDisc.material as THREE.MeshBasicMaterial).opacity = .1 + Math.sin(this.time * 3) * .03
    this.padRing.rotation.y += dt * .8
    if (this.celebrate > 0) this.fireworks(dt)
    this.gates.update(dt, this.time, this.fx)
    this.crow.update(dt, this.time, this.fx)
    this.scenery.update(dt, this.time)
    this.ambience.update(dt, this.time, this.target, this.distance)
    // Lightning brightens the whole valley for a moment.
    this.hemi.intensity = this.look.hemiIntensity * (1 + this.ambience.flash * 1.4)
    if (this.shadowDue > 0) {
      this.shadowDue -= dt
      if (this.shadowDue <= 0) this.renderer.shadowMap.needsUpdate = true
    }
    this.fx.update(dt, this.camera, this.width, this.height)
    this.renderer.render(this.scene, this.camera)
  }

  private fireworks(dt: number) {
    const before = this.celebrate
    this.celebrate -= dt
    if (Math.floor(before * 4) === Math.floor(this.celebrate * 4)) return
    const { castle } = this.engine.level.map
    const x = castle.x + (Math.random() - .5) * 14, z = castle.z + (Math.random() - .5) * 10, y = 5 + Math.random() * 4
    const colors = ['#ff5d73', '#ffd166', '#7bdff2', '#b388ff', '#8ce99a']
    const color = colors[Math.floor(Math.random() * colors.length)]
    this.fx.sprite('firework', x, y - 1.5, z, 4.5)
    this.fx.burst(x, y, z, color, 46, 7, { size: .32, life: 1.2, gravity: 3, drag: 1.2 })
    this.fx.ring(x, z, .5, 4, color, .8, .5, .1)
  }

  private syncTowers(dt: number) {
    const live = new Set<number>()
    for (const t of this.engine.towers) {
      if (!t) continue
      live.add(t.id)
      let view = this.towerViews.get(t.id)
      if (!view) {
        view = this.buildTowerView(t)
        this.towerViews.set(t.id, view)
        this.refreshShadows()
      }
      view.tower = t
      this.refreshTowerView(view)
      // Construction rise and upgrade bounce.
      if (t.buildT <= 0) view.rising = false
      const build = view.rising ? 1 - t.buildT / t.works : 1
      if (view.bounce > 0) view.bounce = Math.max(0, view.bounce - dt * 2.4)
      const b = Math.sin(view.bounce * Math.PI) * .12, rank = rankOf(t)
      if (view.grown < 1) {
        view.grown = Math.min(1, view.grown + dt * 1.9)
        view.size = mixSize(view.from, towerSize(rank, view.tops[rank]), easeOutBack(view.grown))
        // Its shadow was drawn while it still grew.
        if (view.grown >= 1) this.refreshShadows()
      }
      const { wide, high, pad } = view.size
      view.group.scale.set(wide * (1 + b), Math.max(.05, build) * high * (1 + b * .6), wide * (1 + b))
      if (this.padWide[t.pad] !== pad && !this.padAnim.has(t.pad)) { this.padWide[t.pad] = pad; this.setPad(t.pad, 1) }
      const off = t.disabledT > 0 || this.engine.jammed(t)
      if (t.fireAnim < view.shot) view.life.strike()
      view.shot = t.fireAnim
      view.life.update(dt, off)
      const [lean, squat] = view.life.recoil(t.fireAnim)
      // Thrown back from its target; the body is turned with the group, so the push is worked out against that turn.
      const push = t.aim - view.group.rotation.y
      view.body.rotation.set(-Math.cos(push) * lean, 0, Math.sin(push) * lean)
      view.body.scale.set(1 + squat * .5, 1 - squat, 1 + squat * .5)
      if (!off && build >= 1) view.life.breathe(dt, this.fx, t.x, t.z, (view.headY + .7) * high, t.level + (t.spec ? 1 : 0), TOWERS[t.kind].color)
      if (view.head) {
        const head = view.head
        // Silenced or frozen, it hangs its head.
        if (AIMED.includes(t.kind)) {
          head.rotation.order = 'YXZ'
          const want = off ? head.rotation.y : view.life.scan(dt, t.aim, t.target >= 0 || t.fireAnim < .8)
          let diff = want - head.rotation.y
          diff = Math.atan2(Math.sin(diff), Math.cos(diff))
          head.rotation.y += diff * Math.min(1, dt * (t.target >= 0 ? 10 : 2.5))
          const heavy = t.kind === 'cannon' || t.kind === 'bomb' || t.kind === 'ballista'
          const span = heavy ? .3 : .14
          const kick = t.fireAnim < span ? (1 - t.fireAnim / span) ** 2 * (heavy ? .3 : .15) : 0
          head.position.set(-Math.sin(head.rotation.y) * kick, view.headY, -Math.cos(head.rotation.y) * kick)
          view.droop += ((off ? .4 : 0) - view.droop) * Math.min(1, dt * 5)
          head.rotation.x = view.droop - (heavy ? kick * .5 : 0)
          // Drawing breath: the barrel swells a touch just as it goes off.
          head.scale.setScalar(1 + (t.fireAnim < .1 ? (1 - t.fireAnim / .1) * .1 : 0))
        } else if (SPINNING.includes(t.kind)) {
          const flash = t.fireAnim < .3 ? 1 - t.fireAnim / .3 : 0
          if (!off) head.rotation.y += dt * ((t.target >= 0 ? 2.4 : .8) + flash * 14)
          head.position.y = view.headY + Math.sin(this.time * 2 + t.id) * .07 + flash * .2 - (off ? .15 : 0)
          head.scale.setScalar(1 + flash * .38 + Math.sin(this.time * 2.6 + t.id) * .025)
        } else if (t.kind === 'quake') {
          // The hammer rests on its strike plate: it rises after each blow and slams down on the next.
          const lift = Math.min(1, Math.max(0, (t.fireAnim - .06) / .5))
          head.position.y = view.headY + .38 * lift * (2 - lift)
          head.rotation.y = Math.sin(this.time * .7 + t.id) * .12 * lift
        } else if (t.kind === 'balloon') {
          // The envelope on the roof refills after each launch.
          head.scale.setScalar(t.fireAnim < .7 ? .35 + .65 * t.fireAnim / .7 : 1)
          head.position.y = view.headY + Math.sin(this.time * 1.8 + t.id) * .08
          head.rotation.y = Math.sin(this.time * .6 + t.id) * .3
        } else if (t.kind === 'ratnest') {
          // The treadmill never stops; it races while a rat is sent out.
          if (!off) head.rotation.x += dt * (2.2 + (t.fireAnim < .6 ? (1 - t.fireAnim / .6) * 16 : 0))
        } else if (t.kind === 'outriders') {
          // The standard flutters, and dips to salute whoever rides out.
          head.rotation.set((t.fireAnim < .9 ? Math.sin(t.fireAnim / .9 * Math.PI) * .45 : 0) + Math.sin(this.time * 1.3 + t.id) * .04,
            Math.sin(this.time * .8 + t.id) * .22, Math.sin(this.time * 2.1 + t.id) * .06)
        }
      }
      if (t.stats.soldiers || t.stats.runners) {
        // Barracks doors face their rally point; dens and camps face the road their own run out to.
        let turn = (t.stats.soldiers ? Math.atan2(t.rallyX - t.x, t.rallyZ - t.z) : t.aim) - view.group.rotation.y
        turn = Math.atan2(Math.sin(turn), Math.cos(turn))
        view.group.rotation.y += turn * Math.min(1, dt * 6)
      }
      view.lock.visible = t.disabledT > 0
      if (view.lock.visible) { view.lock.rotation.z += dt * 3; view.lock.position.y = view.tops[rank] + .35 + Math.sin(this.time * 4) * .07 }
    }
    for (const [id, view] of this.towerViews) {
      if (live.has(id)) continue
      this.dynamic.remove(view.group)
      view.trim.dispose()
      this.towerViews.delete(id)
      // The footing goes back to its own size, unless a new tower stands on it already.
      if (!this.engine.towers[view.tower.pad]) { this.padWide[view.tower.pad] = 1; if (this.engine.padState[view.tower.pad] === 'open' && !this.padAnim.has(view.tower.pad)) this.setPad(view.tower.pad, 1) }
      this.refreshShadows()
    }
  }

  private rigs = new Map<string, Array<{ joint: string; batch: JointBatch }>>()
  private drawLord(model: string, pose: LordPose, fold = 0, grey = false) {
    let rig = this.rigs.get(model)
    if (!rig) {
      rig = this.lib.joints(model).map(joint => {
        const g = this.lib.get(model, joint)
        const batch = new JointBatch([g.solid, g.glow], [this.lordSolid, this.glow], this.dynamic, 2)
        this.enemyBatches.set(model + ':' + joint, batch)
        return { joint, batch }
      })
      this.rigs.set(model, rig)
    }
    for (const { joint, batch } of rig) {
      lordMatrix(_m2, model, joint, pose, fold)
      ;(grey ? batch.ashes : batch).push(_m3.multiplyMatrices(_m, _m2), _c)
    }
  }

  private drawEnemies(dt: number) {
    this.fx.bosses.begin(this.simStep, this.width, this.height)
    this.rivals.begin(this.simStep)
    this.tricks.begin(this.simStep)
    for (const b of this.enemyBatches.values()) b.begin()
    // The player's fallen are drawn together with the foes'.
    for (const b of this.unitBatches.values()) b.begin()
    this.shadows.begin()
    this.shields.begin()
    this.guardRings.begin()
    this.signs.begin(dt)
    const seen = new Set<number>()
    const e = this.engine
    for (const en of e.enemies) {
      // A skill cast between two steps leaves the dead in the list until the next one; they go down now, while the blow is known.
      if (en.dead) continue
      const def = en.def
      seen.add(en.id)
      const model = def.model
      // One that was dragged out of the sky keeps its wings.
      const downed = !def.flying && !!e.heroArts?.fallen.has(en.id)
      const form = def.chapterModels && lordForm(en.duel, this.fx.reduced)
      const lord = form && def.chapterModels?.[form.phase-1]
      const body = this.bodyOf(def, lord), scale = body?.scale ?? this.scaleOf(def), tall = body?.h ?? this.tallOf(def)
      // What its trick makes of it. One that is still coming down to the road flies for the eye.
      const dress = body ? null : this.tricks.dress(en, scale, downed), figure = dress?.joint ?? ''
      const flyer = !!def.flying || downed || !!dress?.winged
      const gait = gaitOf(figure ? model + ':' + figure : model, body?.tier)
      let last = this.lastEnemies.get(en.id)
      if (!last) {
        last = {
          model, x: en.x, y: 0, z: en.z, heading: en.heading, scale, flying: flyer, tint: def.tint, gate: false, burn: false, chill: false, poison: false,
          anim: en.attackAnim, h: tall, boss: !!def.boss, body, top: tall, overY: tall, overZ: en.z, px: en.x, pz: en.z, walk: en.id * 2.4, amp: 0, face: en.heading, bank: 0,
          react: 9, how: 'flinch', hurt: 9, resist: 9, duck: 0, air: 0, joint: '', more: 0, gone: !!def.sham, light: def.hp < 90 ? 1 : def.hp < 260 ? .7 : .4,
        }
        this.lastEnemies.set(en.id, last)
        if (en.dist < .6) this.gates.arrive(en.path, this.fx, !!def.boss)
      }
      // Steps follow the ground covered, so feet hold it whatever slows or hastens the unit. Drilled troops all count from the
      // start of the road: everyone in a rank puts the same foot down.
      const drilled = def.traits.includes('formation')
      const { cycle, reach } = strideOf(gait, scale, def.speed, body?.tier)
      const distance = Math.hypot(en.x - last.px, en.z - last.pz)
      const moved = Math.min(.75, distance)
      const oldWalk = last.walk
      last.px = en.x
      last.pz = en.z
      if (drilled) last.walk = en.dist / cycle * Math.PI * 2
      else last.walk += (moved / cycle + (gait.kind === 'ooze' || gait.kind === 'robe' || flyer ? dt * .35 : 0)) * Math.PI * 2
      last.amp += ((en.moving && !dress?.still ? 1 : 0) - last.amp) * Math.min(1, dt * 9)
      // A big body follows its own nose down the road, a few metres behind the spot it fights from, and turns ponderously.
      let hx = en.x, hz = en.z, heading = en.heading
      if (body && body.back > 0) {
        const s = samplePath(e.paths[en.path], Math.max(0, en.dist - body.back * Math.min(1, en.dist / COMES_OUT)), _spot)
        hx = s.x; hz = s.z
        if (en.moving && Math.hypot(en.x - hx, en.z - hz) > .5) heading = Math.atan2(en.x - hx, en.z - hz)
      }
      const turn = Math.atan2(Math.sin(heading - last.face), Math.cos(heading - last.face))
      last.face += turn * (1 - Math.exp(-dt * (drilled ? 16 : body ? 5 - body.tier : 12)))
      last.bank += (Math.max(-.5, Math.min(.5, -turn * 1.6)) - last.bank) * (1 - Math.exp(-dt * 6))
      // Reactions: one plays out before the next hit starts another, so steady fire makes a body jerk rather than freeze.
      if (last.react > .3) {
        if (en.resistT < last.resist && en.resistT < .1) this.react(last, 'brace', en, tall)
        else if (en.hurtT < last.hurt && en.hurtT < .1) this.react(last, 'flinch', en, tall)
      }
      last.resist = en.resistT
      last.hurt = en.hurtT
      last.react += dt
      const jolt = last.react < .26 ? Math.sin(last.react / .26 * Math.PI) : 0
      const weight = def.boss ? .3 : def.hp >= 90 ? .6 : 1
      const side = en.id % 2 ? 1 : -1
      // A blow winds the shoulders up and swings through; a parry turns the shield side forward.
      const melee = !en.duel?.ascendT && en.attackAnim + 1e-5 < en.age - (en.duel?.releasedAt ?? -10)
      const strike = melee && en.attackAnim < .3 ? Math.sin(en.attackAnim / .3 * Math.PI) : 0
      let shoulders = -strike * .75 * side, lean = strike * .28
      if (jolt > 0) {
        if (last.how === 'flinch') { lean -= jolt * .5 * weight; shoulders += jolt * .22 * side * weight }
        else if (last.how === 'brace') { lean += jolt * .24; shoulders += jolt * .5 * side }
        else { lean -= jolt * .1; shoulders -= jolt * .65 * side }
      }
      const trance = en.mendT > 0
      if (trance) lean += .32
      const cast = en.combat?.cast
      if (cast && !this.fx.reduced) {
        const charge = 1 - cast.remaining / cast.duration
        lean += (cast.kind === 'focus' ? .21 : -.24) * charge
        shoulders += .28 * Math.sin(charge * Math.PI)
      }
      // A lord's joints are set for one stride. Half of it would look lame, so he keeps more of the swing.
      const step = Math.sin(last.walk), amp = last.amp * (lord ? Math.max(.75, reach) : reach)
      const lunge = strike * (body ? .35 : .18 * ENEMY_LOOK) - (last.how === 'flinch' ? jolt * .13 * weight : 0)
      const rival = en.rival, guise = rival ? this.rivals.guise(en) : null
      let y = 0, pitch = 0, roll = 0, along = lunge, across = 0
      const leap = e.evade && !flyer ? e.evade.height(en) : 0
      last.duck += ((e.evade?.ducking(en.id) ? 1 : 0) - last.duck) * Math.min(1, dt * 14)
      if (last.duck > .02) { lean += .34 * last.duck; shoulders += .5 * last.duck * side }
      if (downed) {
        // It lies on the road with its wings spread and struggles, or is on its way there or back.
        const lies = 1 - Math.min(1, en.y / 1.1)
        y = en.y + (body ? body.lift * .2 : .2 * scale) + Math.abs(Math.sin(this.time * 8 + en.id)) * .07 * lies
        pitch = .22 * lies + (1 - lies) * .5
        roll = side * .28 * lies + Math.sin(this.time * 9 + en.id) * .08 * lies
      } else if (flyer) {
        y = body ? body.lift + (en.y - 2.1) * 1.6 : en.y + (FLYER_ALTITUDE_FIX[model] ?? 0) * scale + Math.sin(this.time * 2.1 + en.id) * .09 + (model === 'spellmoth' ? Math.sin(this.time * 5.7 + en.id * 1.9) * .13 : 0)
        pitch = .08 + Math.sin(this.time * 1.3 + en.id) * .05 - strike * .25 + (last.how === 'flinch' ? jolt * .3 : 0)
        roll = last.bank
      } else {
        const hop = Math.abs(step)
        y = (gait.kind === 'ooze' ? Math.max(0, step) : hop) * gait.bob * scale * amp
        roll = step * gait.roll * amp
        if (gait.kind === 'gallop') pitch = Math.sin(last.walk + .6) * .09 * amp
        // Light bodies jump at a hit; many-legged ones, which have no waist to bend, rear up instead.
        if (jolt > 0 && last.how === 'flinch' && weight === 1) y += jolt * .16
        if (gait.kind === 'crawl' || gait.kind === 'ooze') pitch -= strike * .35 - jolt * .22 * (last.how === 'flinch' ? -1 : 1) * weight
        if (gait.kind === 'crawl') along += Math.sin(this.time * 3.1 + en.id * 1.7) * .1 * amp * scale
        if (gait.weave && !drilled) across = Math.sin(last.walk * .21 + en.id * 1.9) * gait.weave * scale * amp
        // Standing still, it breathes and shifts its weight.
        roll += Math.sin(this.time * 1.7 + en.id) * .018 * (1 - amp)
        if (leap > 0) {
          // A leap to the side keeps its feet; whoever is thrown there turns over in the air.
          y += leap * ENEMY_LOOK
          if (leap > .33) { roll += leap * 1.9 * side; pitch -= leap * .9 } else pitch += leap * .5
        } else if (last.air > 0 && dt > 0) this.fx.vfx.skirt(en.x, en.z, .55, last.air > .33 ? 5 : 2)
        last.air = leap
        if (guise) {
          y += en.y - guise.sink * tall * 1.05
          // Over the top: nose up at the start of the leap, feet first at the end of it.
          if (rival!.leapT > 0 && def.art!.kind === 'vault') pitch += (.42 - rival!.leapT / def.art!.dur) * 1.5
          else if (guise.sink > 0) pitch += guise.sink * (1 - guise.sink) * 2.4
        } else if (en.trick) y += en.y
      }
      if (dress) { y += dress.y; across += dress.aside; pitch += dress.pitch; roll += dress.roll }
      const face = last.face + (across ? Math.cos(last.walk * .21 + en.id * 1.9) * (gait.weave ?? 0) * 1.3 : 0)
      const sin = Math.sin(last.face), cos = Math.cos(last.face)
      let x = hx + sin * along + cos * across, z = hz + cos * along - sin * across
      let size = scale, dark = 0
      const out = body ? this.gates.emergeBoss(en.path, en.dist, tall, flyer) : this.gates.emerge(en.path, en.dist, en.lateral, tall, flyer)
      if (out) { x += out.dx; z += out.dz; y += out.dy; size *= out.scale; dark = out.dark }
      if (this.simStep > 0 && dt > 0 && !this.fx.reduced) {
        const speed = distance / this.simStep
        // Ignore the jumps made by portals and knockback. Only a self-propelled rush leaves a wake.
        const running = !out && en.moving && speed < 9
        if (flyer && running && speed > 1.65) {
          last.wake ??= 'wind-' + en.id
          this.fx.vfx.shot(last.wake, 'slipstream', _v.set(x, y + .14 * size, z), null, dt)
        } else if (last.wake) {
          this.fx.vfx.landed(last.wake)
          last.wake = undefined
        }
        if (!flyer && running && speed > 1.95 && Math.floor(oldWalk / Math.PI) !== Math.floor(last.walk / Math.PI)) {
          this.tracks.step(this.fx.vfx, x, z, face, step >= 0 ? 1 : -1)
        }
      }
      const duel = en.duel
      if (duel && body) {
        if (duel.rush) { pitch += .11; lean += .28 }
        if (duel.phase === 2) {
          lean += .14
          pitch -= .064
          shoulders += .09
          if (!this.fx.reduced && duel.ascendT > 0) {
            const flare = Math.sin(Math.PI * duel.ascendT / ASCEND_SECONDS)
            pitch -= .105 * flare
            lean -= .26 * flare
            size *= 1 + .085 * flare
          }
        }
        if (duel.cast && !this.fx.reduced) {
          const ready = 1 - duel.cast.remaining / duel.cast.duration
          const forward = duel.cast.skill.art === 'charge' || duel.cast.skill.art === 'crush'
          lean += ready * (forward ? .27 : -.23)
          shoulders += .31 * Math.sin(ready * Math.PI)
          pitch += ready * (forward ? .08 : -.08)
        }
      }
      if (dress) size *= dress.size
      const broad = dress?.wide ?? 1, lofty = dress?.high ?? 1
      _q.setFromEuler(_eFall.set(pitch, face + (dress?.turn ?? 0), roll))
      // A hit squashes the body for a moment.
      const squash = en.flash > 0 ? Math.min(1, en.flash / .1) : 0
      const breath = 1 + Math.sin(this.time * 2.2 + en.id) * .012 * (1 - amp)
      _m.compose(_v.set(x, y, z), _q, _s.set(size * broad * (1 + .08 * squash), size * lofty * (1 - .1 * squash) * breath * (1 - .2 * last.duck), size * broad * (1 + .08 * squash)))
      enemyTint(lord ? undefined : def.tint)
      // A hit brightens the enemy in its own colour, so a tinted boss under steady fire keeps its hue.
      if (en.flash > 0) _c.multiplyScalar(2.2)
      else if (en.stunT > 0) _c.multiply(STATUS.stun)
      else if (en.slowT > 0 && en.slowF < .95) _c.multiply(STATUS.slow)
      else if (en.burnT > 0) _c.multiply(STATUS.burn)
      else if (en.poisonT > 0) _c.multiply(STATUS.poison)
      else if (en.raged || (en.combat?.frenzyT ?? 0) > 0) _c.multiply(STATUS.rage)
      else if ((en.combat?.focusT ?? 0) > 0) _c.multiply(STATUS.focus)
      else if (en.wardT > 0) _c.multiply(STATUS.ward)
      else if (en.hasteT > 0) _c.multiply(STATUS.haste)
      else if (en.markT > 0) _c.multiply(STATUS.mark)
      if (dark > 0) _c.multiplyScalar(1 - dark)
      if (guise && guise.tone > 0) _c.lerp(_c2.copy(_c).multiply(guise.skin), guise.tone)
      if (dress && dress.tone > 0) _c.lerp(_c2.copy(_c).multiply(dress.skin), dress.tone)
      _pose[0] = last.walk
      _pose[1] = amp
      _pose[2] = shoulders
      _pose[3] = lean
      if (lord && form) {
        last.pose = lordAction(en, form.phase, last.walk, amp, this.fx.reduced)
        this.drawLord(lord, last.pose, form.fold)
      } else if (dress && (figure || dress.pale)) this.figure(model, figure, dress.pale).push(_m, _c, _pose)
      else if (!guise || guise.sink < 1) (guise && guise.veil > .5 ? this.shadeBatch(model) : this.enemyBatch(model, body)).push(_m, _c, _pose)
      if (duel && body) this.fx.bosses.body(en.kind, duel, body, _m, !!lord)
      _worn.copy(_m)
      _wornTint.copy(_c)
      if (flyer && !lord && !figure) {
        const [beat, sweep] = WING_BEAT[model] ?? PLAIN_WINGS
        // Wings beat in bursts, with a glide between them.
        const effort = .62 + .38 * Math.sin(this.time * .9 + en.id * 2.3)
        // Paper does not beat: a kite's sail shivers in the wind and tips from side to side.
        const flap = model === 'kite' ? Math.sin((this.time + en.id * .21) * 25) * .05 + Math.sin(this.time * 1.7 + en.id * 2.3) * .14
          : Math.sin((this.time + en.id * .21) * (body ? 6.5 - body.tier * 1.1 : beat)) * sweep * effort + (1 - effort) * .22
        this.drawWings(dress?.pale ? figureName(model, '', true) : batchName(model, body), model, flap)
      }
      if (!out && !(guise && guise.sink > .5)) {
        this.shadeUnder(lord ?? model, x, z, last.face, scale, dress?.joint)
        if (en.host) this.signs.troop(en, x, z, Math.max(...this.footprints.get(figureName(lord ?? model, dress?.joint ?? '', false))!) * scale)
      }
      if (en.trick || en.ghost || en.plate > 0 || en.cheerT > 0) this.tricks.wear(en, dress, _worn, _wornTint, x, y, z, tall, last.face, scale, this.reach)
      if (guise) this.rivals.signs(en, guise, x, guise.sink > 0 || rival!.leapT > 0 ? 0 : y, z, tall, last.face, this.reach)
      const veil = (en.combat?.wardT ?? 0) > 0
      const barrier = (en.combat?.barrierT ?? 0) > 0
      if (en.shieldT > 0 || veil || barrier) {
        // def.height is already the height in the world, scale included.
        const r = body ? Math.max(body.w, body.h, body.l) * .58 : tall * .7
        _m.compose(_v.set(x, y + tall * .5, z), _q.identity(), _s.setScalar(r))
        this.shields.push(_m, _c.set(veil ? '#ce9cff' : barrier ? '#69c7ff' : def.shield?.type === 'magic' ? '#b48cff' : '#ffd27a'))
      }
      const field = def.ward ?? (en.reserve > 0 && def.absorb)
      if (field && en.stunT <= 0) {
        _m.compose(_v.set(en.x,.085,en.z),_q.identity(),_s.set(field.r,1,field.r))
        this.guardRings.push(_m, _c.set(def.ward ? '#5df8ec' : '#ffad3e'))
        if (def.absorb) {
          const shieldSize = tall * (.47 + .29 * en.reserve / (en.maxHp*def.absorb.capacity))
          _m.compose(_v.set(x,y+tall*.5,z),_q.identity(),_s.setScalar(shieldSize))
          this.shields.push(_m,_c.set('#ffad3e'))
        }
      }
      if (last.bound) {
        if (en.rootT <= 0 && en.stunT <= 0) last.bound = undefined
        else {
          const foot = this.footprints.get(figureName(lord ?? model, dress?.joint ?? '', false)) ?? [.8, .8]
          this.fx.tethers.wrap(last.bound.kind, x, y, z, Math.max(.3, Math.min(foot[0], foot[1]) * size * .56), tall, en.id, last.bound.tint)
        }
      }
      if (def.guard && (!e.level.tactics || en.stunT <= 0)) {
        // Shield bearers show how far their protection reaches.
        const r = def.guard.r * (1 + Math.sin(this.time * 3 + en.id) * .03)
        _m.compose(_v.set(en.x, .07, en.z), _q.identity(), _s.set(r, 1, r))
        this.guardRings.push(_m, _c.set('#9fd8ff'))
      } else if (en.guard > 0 && Math.random() < dt * 2.5) {
        const a = Math.random() * Math.PI * 2
        this.fx.particle({ x: en.x + Math.cos(a) * .35, y: y + tall * .6, z: en.z + Math.sin(a) * .35, vy: .5, life: .45, size: .18, color: '#9fd8ff', gravity: 0 })
      }
      // Marks of a spell spread over the whole body, larger and thicker on a big one.
      const wide = body ? body.w * .32 : .35, long = body ? body.l * .32 : .35, much = body ? 1 + body.tier : 1, big = body ? 1 + body.tier * .4 : 1
      if (en.stunT > 0 && Math.random() < dt * 8 * much) {
        const a = this.time * 6 + en.id
        this.fx.particle({ x: x + Math.cos(a) * Math.min(1.2, wide), y: y + tall + .2, z: z + Math.sin(a) * Math.min(1.2, wide), life: .3, size: .22 * big, color: '#ffe066', gravity: 0 })
      }
      // Out of breath: he pants. The sweat is drawn beside his bar.
      if (en.weary && (this.time + en.id * .7) % 1.9 < dt) this.fx.sprite('poof', x, y + tall * .82, z + .3, .8 * big)
      if (en.burnT > 0 && Math.random() < dt * 10 * much) {
        this.fx.particle({ x: x + (Math.random() - .5) * wide * 1.2, y: y + tall * (body ? .2 + Math.random() * .7 : .6), z: z + (Math.random() - .5) * long * 1.2, vy: 1.4, life: .45, size: .3 * big, endSize: .05, color: '#ff8a2a' })
      }
      if (en.poisonT > 0 && Math.random() < dt * 6 * much) {
        this.fx.particle({ x: x + (body ? (Math.random() - .5) * wide * 1.6 : 0), y: y + tall * (body ? .3 + Math.random() * .6 : .5), z: z + (body ? (Math.random() - .5) * long * 1.6 : 0), vy: .8, life: .5, size: .25 * big, color: '#8be05a' })
      }
      // Wounds that close by themselves give off green motes, thickly while a boss heals itself in a trance.
      if (def.regen && en.hp < en.maxHp && en.burnT <= 0 && en.poisonT <= 0 && Math.random() < dt * 3.5 * much) {
        this.fx.particle({ x: x + (Math.random() - .5) * wide * 2.4, y: y + tall * .25, z: z + (Math.random() - .5) * long * 2.4, vy: .9, life: .8, size: .22 * big, endSize: .05, color: '#6fe07a', gravity: 0 })
      }
      if (trance && Math.random() < dt * 34) {
        const a = Math.random() * Math.PI * 2, r = Math.max(wide, long) * 1.7
        this.fx.particle({ x: x + Math.cos(a) * r, y: .1, z: z + Math.sin(a) * r, vx: -Math.cos(a) * .7, vy: 2.2 + tall * .3, vz: -Math.sin(a) * .7, life: .9, size: .3 * big, endSize: .04, color: Math.random() < .6 ? '#6fff9a' : '#e8ffd0', gravity: 0 })
      }
      if (en.wardT > 0 && Math.random() < dt * 3 * much) {
        const a = Math.random() * Math.PI * 2
        this.fx.particle({ x: x + Math.cos(a) * wide * 1.3, y: y + tall * (.3 + Math.random() * .5), z: z + Math.sin(a) * long * 1.3, vy: .25, life: .35, size: .2 * big, endSize: .02, color: '#ffd977', gravity: 0 })
      }
      // A melee blow lands: sparks and grit where the weapon meets its target.
      if (melee && en.attackAnim < last.anim - .05 && !en.moving && !def.ranged && !def.hurl && dt > 0) {
        const reach = body ? .7 + def.scale * .25 : .45 * scale
        const tx = en.x + Math.sin(en.heading) * reach, tz = en.z + Math.cos(en.heading) * reach
        this.fx.burst(tx, Math.min(1.4, tall * .55), tz, '#ffe2b0', body ? 6 + body.tier * 4 : 3, body ? 3.6 + body.tier * .6 : 2.4, { size: body ? .2 : .13, life: body ? .32 : .22, gravity: 7 })
        if (body) {
          this.fx.sprite('slash', tx, .5, tz, 1.4 + body.tier * .7, { rot: en.heading, speed: 1.3 })
          this.fx.ring(tx, tz, .2, 1.2 + body.tier * .55, '#ffd9a0', .35, .6)
          if (!this.fx.reduced && body.tier > 1) {
            this.fx.burst(tx, .15, tz, '#9a8a6e', 7, 2.6, { size: .35, additive: false, gravity: 5, life: .55, drag: 2.5 })
            this.shake(.07 * body.tier)
          }
        } else if (Math.random() < .25) this.fx.sprite('slash', tx, .45, tz, .8, { rot: Math.random() * 6.28, speed: 1.5 })
      }
      const was = last.z
      last.model = model
      last.lord = lord
      last.body = body
      last.x = x; last.y = Math.max(0, y); last.z = z
      last.heading = last.face; last.scale = scale; last.flying = flyer; last.tint = lord ? undefined : def.tint
      last.gate = en.dist >= e.paths[en.path].length - .6
      last.burn = en.burnT > 0; last.chill = en.slowT > 0 && en.slowF < .95; last.poison = en.poisonT > 0
      last.anim = en.attackAnim
      last.joint = figure
      last.more = dress ? dress.y + tall * (dress.size * dress.high - 1) : 0
      last.h = tall
      last.top = y + tall
      const [crestY, crestZ] = body ? crestAt(body, last.face) : [tall, 0], follow = Math.min(1, dt * 5)
      last.overY = last.top + (last.overY - last.top) * (1 - follow) + (crestY - tall) * follow
      if (body && !lord && duel?.phase === 2) last.overY += Math.max(body.w, body.h, body.l) * .19 * follow
      last.overZ = z + (last.overZ - was) * (1 - follow) + crestZ * follow
      if (body) this.tread(last, body, gait.kind, out ? 1 - Math.min(1, en.dist / COMES_OUT) : 0, dt)
    }
    // The final boss visiting early: untargetable, shimmering, followed by its own shadow.
    const cameo = e.cameo
    if (cameo) {
      const def = ENEMIES[cameo.kind]
      const model = def.model
      const flyer = !!def.flying
      const body = this.bodyOf(def), scale = this.scaleOf(def)
      const lord = def.chapterModels?.[0]
      const pace = body && body.tier > 1 ? 3.2 : 6
      const walk = cameo.phase !== 'summon' ? Math.abs(Math.sin(this.time * pace)) : 0
      const y = !flyer ? walk * .05 * scale : body ? body.lift + (cameo.y - 2.4) * 1.6 : cameo.y + (FLYER_ALTITUDE_FIX[model] ?? 0) * scale
      _q.setFromEuler(_e.set(flyer ? .08 : 0, cameo.heading, 0))
      _m.compose(_v.set(cameo.x, y, cameo.z), _q, _s.setScalar(scale))
      const pulse = .5 + Math.sin(this.time * 5) * .5
      enemyTint(lord ? undefined : def.tint).multiply(_c2.setRGB(1 + .35 * pulse, .82, 1 + .55 * pulse))
      _pose[0] = this.time * pace
      _pose[1] = cameo.phase !== 'summon' ? 1 : 0
      _pose[2] = cameo.phase === 'summon' ? Math.sin(this.time * 3) * .25 : 0
      _pose[3] = 0
      if (lord) this.drawLord(lord, { time: this.time, phase: 1, walk: _pose[0], stride: _pose[1],
        wind: 0, attack: 0, cast: cameo.phase === 'summon' ? .65 + pulse*.35 : 0, release: 0 })
      else this.enemyBatch(model, body).push(_m, _c, _pose)
      if (flyer && !lord) this.drawWings(batchName(model, body), model, Math.sin(this.time * (model === 'dragon' ? 4.5 : 9)) * .45)
      this.shadeUnder(lord ?? model, cameo.x, cameo.z, cameo.heading, scale)
      if (Math.random() < dt * 16) {
        const a = Math.random() * Math.PI * 2, r = body ? Math.max(body.w, body.l) * .45 : scale * .6
        this.fx.particle({ x: cameo.x + Math.cos(a) * r, y: y + .2, z: cameo.z + Math.sin(a) * r, vy: 1.6, life: .8, size: .4, endSize: .05, color: '#b06cff' })
      }
    }
    // Defeated enemies go down the way their body would; anything else that leaves the road sinks away.
    for (const [id, last] of this.lastEnemies) {
      if (seen.has(id)) continue
      this.lastEnemies.delete(id)
      if (last.wake) this.fx.vfx.landed(last.wake)
      if (last.gate || last.gone) continue
      const kill = this.kills.findIndex(k => k.model === last.model && Math.hypot(k.x - last.px, k.z - last.pz) < 1)
      const foot = this.footprints.get(last.lord ?? last.model) ?? [.8, .8]
      this.fallen.add({
        lord: last.lord, pose: last.pose, model: last.model, joint: AFOOT.has(last.joint) ? '' : last.joint, x: last.x, y: last.y, z: last.z, heading: last.heading, scale: last.scale,
        flying: last.flying, tint: last.tint, body: last.body, style: kill < 0 ? 'sink' : deathStyleOf(last.model, last.flying, last.boss),
        blow: kill < 0 ? NO_BLOW : this.kills.splice(kill, 1)[0].blow, char: last.burn, cold: last.chill,
        h: Math.max(.2, last.h), thick: Math.min(foot[0], foot[1]) * last.scale * .3, long: Math.max(foot[0], foot[1]) * last.scale, light: last.light,
      })
    }
    this.kills.length = 0
    this.buryOwn()
    this.fallen.draw(dt, (b, matrix, color, wings, grey) => {
      _m.copy(matrix)
      _c.copy(color)
      if (b.lord && b.pose) { this.drawLord(b.lord, b.pose, 0, grey); return }
      const batch = b.own ? this.unitBatch(b.model) : b.joint ? this.figure(b.model, b.joint) : this.enemyBatch(b.model, b.body)
      ;(grey ? batch.ashes : batch).push(_m, _c)
      if (b.flying && !b.joint) this.drawWings(batchName(b.model, b.body), b.model, wings, grey)
    }, enemyTint)
    this.chutes ??= new JointBatch(this.lib.has('parachute') ? [this.lib.get('parachute').solid, this.lib.get('parachute').glow]
      : [new THREE.SphereGeometry(.75, 8, 3, 0, Math.PI * 2, 0, 1.2).translate(0, .7, 0), null], [this.solidDouble, this.glow], this.dynamic, 24)
    this.chutes.begin()
    this.drops.draw(dt, this.time, this.fx, (kind, x, y, z, heading, tilt, pose) => {
      const def = ENEMIES[kind]
      const scale = this.scaleOf(def)
      _q.setFromEuler(_eFall.set(0, heading, tilt))
      _m.compose(_v.set(x, y, z), _q, _s.setScalar(scale))
      this.enemyBatch(def.model).push(_m, enemyTint(def.tint), pose)
      return this.tallOf(def)
    }, this.chutes, (x, z, size) => {
      _m.compose(_v.set(x, .045, z), _q.identity(), _s.set(size, 1, size))
      this.shadows.push(_m, _white)
    })
    this.chutes.end()
    this.tricks.field()
    this.tricks.end()
    for (const b of this.enemyBatches.values()) b.end()
    this.rivals.end()
    this.shields.end()
    this.guardRings.end()
    this.signs.update(this.camera, this.shapeOf)
  }

  /** Where a tower's roof is, and how broad its foot. */
  private readonly shapeOf = (t: Tower) => {
    const view = this.towerViews.get(t.id)
    return view ? { top: .25 + view.tops[rankOf(t)] * view.size.high, wide: view.size.wide } : { top: 3, wide: 1.2 }
  }
  private readonly reach = (x: number, z: number, r: number, color: string) => {
    r *= 1 + Math.sin(this.time * 3 + x) * .015
    _m.compose(_v.set(x, .07, z), _q.identity(), _s.set(r, 1, r))
    this.guardRings.push(_m, _c.set(color))
  }

  /** Boots and wings disturb the dust. Leave the entrance jolt to the one final boss event.
   * coming runs from 1 at the gate to 0 once it is out. */
  private tread(l: LastEnemy, b: BossBody, gait: GaitKind, coming: number, dt: number) {
    const dust = (x: number, z: number, n: number, size: number) => this.fx.burst(x, .12, z, '#9a8a6e', n, 1.3 + b.tier * .5, { size, additive: false, gravity: 3.5, life: .7, drag: 2.4 })
    if (coming > 0 && Math.random() < dt * 9 * b.tier) {
      const a = Math.random() * Math.PI * 2
      dust(l.x + Math.cos(a) * b.w * .4, l.z + Math.sin(a) * b.w * .4, 3, .3 + b.tier * .08)
    }
    if (b.tier < 2) return
    if (l.flying) {
      if (Math.random() < dt * 7) {
        const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * b.w * .3
        this.fx.particle({ x: l.x + Math.cos(a) * r, y: .15, z: l.z + Math.sin(a) * r, vx: Math.cos(a) * 2.6, vy: .25, vz: Math.sin(a) * 2.6, life: .7, size: .3, endSize: .7, color: '#a99a7c', gravity: 0, drag: 2, alpha: .4 }, false)
      }
      return
    }
    if (gait === 'robe' || gait === 'tail' || gait === 'still') return
    // Two footfalls to a cycle; many-legged ones patter with smaller ones, and a blob slaps down once.
    const beats = Math.floor(l.walk / (gait === 'ooze' ? Math.PI * 2 : gait === 'crawl' ? Math.PI / 2 : Math.PI))
    if (beats === l.beats) return
    const first = l.beats === undefined
    l.beats = beats
    if (first || l.amp < .4) return
    const side = gait === 'ooze' ? 0 : beats % 2 ? 1 : -1, light = gait === 'crawl' ? .5 : 1
    const fx = l.x + Math.cos(l.face) * side * b.w * .22 + Math.sin(l.face) * b.l * .12, fz = l.z - Math.sin(l.face) * side * b.w * .22 + Math.cos(l.face) * b.l * .12
    this.fx.vfx.skirt(fx, fz, (.9 + b.tier * .5) * light, Math.round((4 + b.tier * 2) * light))
    if (b.tier > 2 && light === 1) this.fx.vfx.play('rock', { position: [fx, .15, fz], count: 4, scale: .8 })
    this.fx.ring(fx, fz, .3, (1 + b.tier * .5) * light, '#c9b691', .4, .45 * light)
    this.shake((b.tier > 2 ? .09 : .06) * light)
  }

  private chutes: JointBatch | null = null
  /** Starts an enemy's reaction to a hit, with sparks where armour, magic resistance or a boss's ward turned it away. */
  private react(last: LastEnemy, how: Reaction, en: Enemy, tall: number) {
    last.react = 0
    last.how = how
    if (how !== 'brace') return
    const reach = last.body ? last.body.front * .5 : .3 * last.scale, x = (last.body ? last.x : en.x) + Math.sin(last.face) * reach, z = (last.body ? last.z : en.z) + Math.cos(last.face) * reach
    const y = Math.max(.4, last.y + tall * .55), size = Math.min(last.body ? 3 : 1.4, .5 + tall * .3)
    if (en.resist === 'magic') {
      // The spell breaks into ripples of its own colour.
      this.fx.ring(x, z, .15, .75 * size, '#b48cff', .3, .75, y)
      this.fx.burst(x, y, z, '#d9c2ff', 3, 1.6, { size: .14, life: .3, gravity: 0 })
    } else if (en.resist === 'ward') {
      this.fx.ring(x, z, .3 * size, .7 * size, '#ffd977', .3, .8, y)
      this.fx.burst(x, y, z, '#ffe9a8', 3, 1.8, { size: .14, life: .25, gravity: 2 })
    } else {
      // Metal rings: a spray of sparks thrown back the way the shot came.
      this.fx.burst(x, y, z, '#fff0b8', last.boss ? 7 : 4, 3.4, { size: .1, life: .22, gravity: 9 })
      if (Math.random() < .3) this.fx.sprite('slash', x, y - .3, z, .7 * size, { rot: Math.random() * 6.28, speed: 1.8 })
    }
  }

  /** The nearest place where something with this radius lies beside the footings of the towers instead of sticking out of one. */
  private offPads(p: Point, r: number): Point {
    let { x, z } = p
    for (const [i, pad] of this.engine.level.map.pads.entries()) {
      if (this.engine.padState[i] === 'hidden' || this.engine.padState[i] === 'gone') continue
      const dx = x - pad.x, dz = z - pad.z, d = Math.hypot(dx, dz) || .01, least = PAD_RADIUS * (this.padWide[i] ?? 1) + .15 + r
      if (d < least) { x = pad.x + dx / d * least; z = pad.z + dz / d * least }
    }
    return { x, z }
  }
  /** The player's soldiers who fell in battle go down like everybody else. */
  private buryOwn() {
    if (!this.unitDeaths.length) return
    const here = new Set<number>()
    for (const u of this.engine.units) if (!u.dead) here.add(u.id)
    for (const r of this.engine.runners) here.add(r.id)
    for (const [id, last] of this.lastUnits) {
      // A rat that went off left nothing behind.
      if (here.has(id) || last.model === 'bombrat') continue
      const death = this.unitDeaths.findIndex(p => Math.hypot(p.x - last.x, p.z - last.z) < 1)
      if (death < 0) continue
      this.unitDeaths.splice(death, 1)
      this.lastUnits.delete(id)
      let tall = this.unitTall.get(last.model)
      if (!tall) this.unitTall.set(last.model, tall = Math.max(.3, extentOf(this.lib, last.model).h) || 1)
      const foot = this.footprints.get(last.model) ?? [.8, .8]
      this.fallen.add({
        own: true, model: last.model, joint: '', x: last.x, y: 0, z: last.z, heading: last.heading, scale: last.scale, flying: false, tint: last.tint, body: null,
        style: deathStyleOf(last.model, false, false), blow: NO_BLOW, char: false, cold: false,
        h: tall * last.scale, thick: Math.min(foot[0], foot[1]) * last.scale * .3, long: Math.max(foot[0], foot[1]) * last.scale, light: 1,
      })
    }
  }
  private readonly unitTall = new Map<string, number>()

  private drawUnits(dt: number) {
    this.arts.beginAllies()
    const seen = new Set<number>()
    for (const u of this.engine.units) {
      if (u.dead || u.role === 'hero') continue
      seen.add(u.id)
      // Some have changed sides and look as they always did.
      const foe = u.guise ? ENEMIES[u.guise] : undefined
      const model = foe ? foe.model : u.model === 'hero' ? 'footman' : u.model
      const home = !foe && u.tower >= 0 ? this.engine.towerById(u.tower) : null
      const scale = foe ? this.scaleOf(foe) : u.scale * UNIT_LOOK * (home ? grownMen(home.level, home.spec) : 1)
      const last = this.unitStep(u.id, model, u.x, u.z, u.heading, scale, u.moving, dt)
      last.coat = home ? coatOf(home.kind, home.spec) : undefined
      // Wounded: a soldier takes the blow on the shield as often as it staggers.
      if (last.react > .3 && u.hp < last.hp - .5) { last.react = 0; last.how = Math.random() < .5 ? 'parry' : 'flinch' }
      last.hp = u.hp
      const side = u.id % 2 ? 1 : -1
      const strike = u.attackAnim < .28 ? Math.sin(u.attackAnim / .28 * Math.PI) : 0
      const jolt = last.react < .26 ? Math.sin(last.react / .26 * Math.PI) : 0
      _pose[2] = -strike * .8 * side + jolt * (last.how === 'parry' ? .6 : .2) * side
      _pose[3] = strike * .28 - (last.how === 'flinch' ? jolt * .4 : -jolt * .12)
      _c.set(last.coat ? '#ffffff' : u.tint ?? '#ffffff')
      if (u.stunT > 0) _c.multiply(STATUS.stun)
      if (u.lifeT !== Infinity && u.lifeT < 2) _c.multiplyScalar(.6 + .4 * Math.abs(Math.sin(this.time * 10)))
      const lift = foe ? (this.arts.rise(u.id) - 1) * this.tallOf(foe) : model === 'angel' ? .35 + Math.sin(this.time * 3 + u.id) * .08 : 0
      this.drawWalker(last, u.x, u.z, scale, (strike * .16 - (last.how === 'flinch' ? jolt * .08 : 0)) * UNIT_LOOK, lift, dt)
      if (foe) this.arts.halo(u.x, lift + this.tallOf(foe) + .38, u.z, u.tint ?? '#ffe9a6')
      this.shadeUnder(model, u.x, u.z, last.face, scale)
      last.tint = last.coat ? undefined : u.tint
    }
    this.arts.endAllies()
    this.arts.herd((beast, x, y, z, heading, scale, pose) => {
      _m.compose(_v.set(x, y, z), _q.setFromEuler(_eFall.set(0, heading, 0)), _s.setScalar(scale))
      _c.setRGB(1, 1, 1)
      if (this.lib.has(beast, 'head')) {
        this.unitBatch(beast, 'body').push(_m, _c, pose)
        this.unitBatch(beast, 'head', false).push(_m3.multiplyMatrices(_m, _m2.makeTranslation(0, .62, .32)), _c)
      } else this.unitBatch(beast).push(_m, _c, pose)
      this.shadeUnder(beast, x, z, heading, scale)
    })
    // Bomb rats and horse archers out on the roads.
    for (const r of this.engine.runners) {
      seen.add(r.id)
      const rat = r.model === 'bombrat'
      const home = this.engine.towerById(r.tower)
      const scale = (rat ? 1.6 : .95) * (.4 + .6 * Math.min(1, r.age * 3)) * (home ? grownMen(home.level, home.spec) : 1)
      const last = this.unitStep(r.id, r.model, r.x, r.z, r.heading, scale, r.moving, dt)
      last.tint = r.tint
      last.coat = home ? coatOf(home.kind, home.spec) : undefined
      const loose = r.attackAnim < .3 ? Math.sin(r.attackAnim / .3 * Math.PI) : 0
      _pose[2] = 0
      _pose[3] = -loose * .12
      this.drawWalker(last, r.x, r.z, scale, -loose * .1, 0, dt, _c.setRGB(1, 1, 1))
      this.shadeUnder(r.model, r.x, r.z, last.face, scale)
      if (rat && Math.random() < dt * (r.target >= 0 ? 22 : 6)) {
        // The fuse spits sparks, and leaves a thread of smoke once the rat is off.
        this.fx.particle({ x: r.x, y: .62 * scale, z: r.z, vx: (Math.random() - .5) * 1.2, vy: 1 + Math.random(), vz: (Math.random() - .5) * 1.2, life: .28, size: .13, endSize: .02, color: Math.random() < .5 ? '#ffd24a' : '#ff8a3a', gravity: 3 })
        if (r.target >= 0) this.fx.particle({ x: r.x, y: .6 * scale, z: r.z, vy: .5, life: .6, size: .16, endSize: .4, color: '#b8b2a6', alpha: .4, gravity: 0 }, false)
      } else if (!rat && r.moving && Math.random() < dt * 9) {
        this.fx.particle({ x: r.x, y: .1, z: r.z, vy: .5, life: .5, size: .22, endSize: .55, color: '#a99a7c', alpha: .4, gravity: 0 }, false)
      }
    }
    // Those dismissed or timed out shrink away.
    for (const [id, last] of this.lastUnits) {
      if (seen.has(id)) continue
      this.lastUnits.delete(id)
      if (last.model !== 'bombrat') this.unitGhosts.push({ model: last.model, x: last.x, z: last.z, heading: last.heading, scale: last.scale, tint: last.tint, coat: last.coat, t: 0 })
    }
    this.unitDeaths.length = 0
    for (let i = 0; i < this.unitGhosts.length; i++) {
      const g = this.unitGhosts[i], k = g.t / .35
      g.t += dt
      if (k > 1) { this.unitGhosts.splice(i--, 1); continue }
      _m.compose(_v.set(g.x, -k * .2, g.z), _q.setFromEuler(_eFall.set(0, g.heading, 0)), _s.setScalar(g.scale * (1 - k * .8)))
      this.unitBatch(g.model, 'root', true, g.coat).push(_m, _c.set(g.tint ?? '#ffffff').multiplyScalar(1 - k * .55))
    }
    // Bomber balloons drift over the map.
    for (const b of this.engine.balloons) {
      const tower = this.engine.towerById(b.tower)
      const batch = this.unitBatch('airship', 'root', true, tower ? roofOf(tower.kind, tower.spec) : undefined)
      _q.setFromEuler(_e2.set(Math.sin(this.time * 1.6 + b.id) * .06, b.heading, Math.cos(this.time * 1.3 + b.id) * .05, 'YXZ'))
      _m.compose(_v.set(b.x, b.y, b.z), _q, _s.setScalar(.8))
      batch.push(_m, tower && this.engine.jammed(tower) ? _c.set('#9fb4c8') : _c.setRGB(1, 1, 1))
      _m.compose(_v.set(b.x, .045, b.z), _q.identity(), _s.set(1.1, 1, 1.1))
      this.shadows.push(_m, _white)
    }
    // The engineer's turrets: a base and a gun head that swings to its target.
    for (const p of this.engine.posts) {
      const fade = p.lifeT < 2 ? .6 + .4 * Math.abs(Math.sin(this.time * 10)) : 1
      _c.setRGB(fade, fade, fade)
      _m.compose(_v.set(p.x, 0, p.z), _q.identity(), _s.setScalar(1))
      this.unitBatch('gunturret').push(_m, _c)
      if (this.lib.has('gunturret', 'head')) {
        _q.setFromEuler(_e.set(0, p.aim, 0))
        _m.compose(_v.set(p.x, .85, p.z), _q, _s.setScalar(1))
        this.postHeads().push(_m, _c)
      }
      _m.compose(_v.set(p.x, .045, p.z), _q.identity(), _s.set(1, 1, 1))
      this.shadows.push(_m, _white)
    }
    for (const b of this.unitBatches.values()) b.end()
  }
  /** Advances a walker's steps by the ground it covered since the last frame and keeps its record. */
  private unitStep(id: number, model: string, x: number, z: number, heading: number, scale: number, moving: boolean, dt: number): LastUnit {
    let last = this.lastUnits.get(id)
    if (!last) this.lastUnits.set(id, last = { model, x, z, heading, scale, walk: id * 1.9, amp: 0, face: heading, hp: 0, react: 9, how: 'flinch' })
    const gait = gaitOf(model)
    const moved = Math.min(.8, Math.hypot(x - last.x, z - last.z))
    const speed = moved / Math.max(this.simStep, .001)
    const oldWalk = last.walk
    last.walk += (moved / cycleOf(gait, scale, speed) + (gait.kind === 'robe' ? dt * .4 : 0)) * Math.PI * 2
    last.amp += ((moving ? 1 : 0) - last.amp) * Math.min(1, dt * 9)
    last.face += Math.atan2(Math.sin(heading - last.face), Math.cos(heading - last.face)) * (1 - Math.exp(-dt * 14))
    if (dt > 0 && moving && speed > 2.5 && speed < 9 && gait.kind !== 'robe' &&
      Math.floor(oldWalk / Math.PI) !== Math.floor(last.walk / Math.PI)) {
      this.tracks.step(this.fx.vfx, x, z, Math.atan2(x - last.x, z - last.z), Math.sin(last.walk) >= 0 ? 1 : -1)
    }
    last.react += dt
    last.model = model; last.x = x; last.z = z; last.heading = last.face; last.scale = scale
    return last
  }
  /** Draws a soldier or runner in its stride; the caller has set its shoulders and lean in _pose and its colour in _c. */
  private drawWalker(last: LastUnit, x: number, z: number, scale: number, along: number, lift: number, _dt: number, color = _c) {
    const gait = gaitOf(last.model), step = Math.sin(last.walk), amp = last.amp
    const pitch = gait.kind === 'gallop' ? Math.sin(last.walk + .6) * .08 * amp : 0
    _q.setFromEuler(_eFall.set(pitch, last.face, step * gait.roll * amp))
    _m.compose(_v.set(x + Math.sin(last.face) * along, lift + Math.abs(step) * gait.bob * scale * amp, z + Math.cos(last.face) * along), _q, _s.setScalar(scale))
    _pose[0] = last.walk
    _pose[1] = amp
    this.unitBatch(last.model, 'root', true, last.coat).push(_m, color, _pose)
  }
  private postHeadBatch: JointBatch | null = null
  /** Gun heads of the engineer's turrets, kept in the soldier batches so they begin and end with them. */
  private postHeads() {
    if (!this.postHeadBatch) {
      const g = this.lib.get('gunturret', 'head')
      this.postHeadBatch = new JointBatch([g.solid, g.glow], [this.solid, this.glow], this.dynamic, 4)
      this.unitBatches.set('gunturret:head', this.postHeadBatch)
      this.postHeadBatch.begin()
    }
    return this.postHeadBatch
  }

  private drawHero(dt: number) {
    const h = this.engine.hero, u = h.unit, view = this.hero, stride = this.stride, vfx = this.fx.vfx
    const flying = !u.dead && h.dragonT > 0
    if (!flying || !u.moving) {
      vfx.landed('wing-l')
      vfx.landed('wing-r')
    }
    for (let i=0;i<view.growth.length;i++) view.growth[i].visible = i < heroGrowthStage(h.level)
    view.group.visible = !u.dead
    vfx.auraAt(u.x, u.z, !u.dead)
    if (u.dead) {
      this.castT = this.swingT = this.spin = 0
      this.shadows.end()
      return
    }
    const landing = view.drake.visible && !flying
    view.group.position.set(u.x, 0, u.z)
    const bear = flying ? null : this.engine.heroArts?.bear ?? null
    view.body.visible = !flying && !bear
    view.drake.visible = flying
    view.bear.visible = !!bear
    const ring = view.ring.material as THREE.MeshBasicMaterial
    ring.color.set(flying ? '#ff8a3a' : h.def.color)
    ring.opacity = .55 + Math.sin(this.time * 4) * .2
    this.swingT = Math.max(0, this.swingT - dt)
    this.castT = Math.max(0, this.castT - dt)
    this.spin = Math.max(0, this.spin - dt)
    const aim = !flying && this.castT > .15 ? this.castHeading : this.swingT > .13 ? this.swingHeading : u.heading
    const foot = stride.move(u.x, u.z, aim, u.moving, flying, dt)
    const push = stride.effort
    if (flying) {
      this.castT = this.swingT = this.spin = 0
      // Wings keep their beat through a speed change. Bank into the turn, then rise in response to the downstroke.
      const flap = Math.sin(stride.flap) * (.48 + .14 * push)
      const kick = Math.max(0, 1 - u.attackAnim / .23)
      view.drake.rotation.set(.16 * push - .2 * kick, stride.facing, stride.bank * .82)
      view.drake.position.y = 2.1 + Math.sin(this.time * 3) * .12 - flap * .23 + .1 * kick
      view.wingR.rotation.z = flap - stride.bank * .15
      view.wingL.rotation.z = -flap - stride.bank * .15
      // Follow the actual wing bones through pitch, flapping and banking. Append only once per simulation tick.
      if (this.simStep > 0 && dt > 0 && u.moving && !this.fx.reduced) {
        vfx.shot('wing-r', 'wingtip', view.wingR.localToWorld(_v.set(1.27,0,.045)), null, dt)
        vfx.shot('wing-l', 'wingtip', view.wingL.localToWorld(_v.set(-1.27,0,.045)), null, dt)
      }
      if (Math.random() < dt * 10) {
        const tail = view.drake.localToWorld(_v.set(0, .02, -.85))
        vfx.play('mote', { position:tail, count:1, size:.21, speed:.45, lifetime:.55, colorStart:'#ffdf66', colorEnd:'#ff4a1a' })
      }
    } else {
      if ((foot || landing) && !this.fx.reduced) {
        const surface = this.scenery.splashAt(u)
        if (surface) {
          this.fx.ring(u.x, u.z, .15, landing ? 1.7 : .72, surface.glint, .38, .68)
          vfx.play('mote', { position:[u.x,.12,u.z], count:landing ? 13 : 5, size:[.1,.19], speed:[.7,1.8],
            lifetime:.3, colorStart:surface.glint, colorEnd:surface.shallow })
        } else if (landing) vfx.skirt(u.x, u.z, 1.6, 12)
        else this.tracks.step(vfx, u.x, u.z, u.heading, foot, true)
      }
      const step = Math.sin(stride.phase) * push
      this.heroPose.set(stride.phase, push, 0, 0)
      const hit = h.hurtT < .26 ? Math.sin(Math.PI * h.hurtT / .26) : 0
      const strike = this.swingT > 0 ? 1 - this.swingT / .37 : 1
      const side = this.backhand ? -1 : 1
      // The first part of a cut follows the visible blade ribbon, then the shoulders return to guard.
      const cut = Math.min(1, strike * .37 / .15)
      const arc = side * (cut * 2 - 1) * Math.min(1, this.swingT / .22)
      const lunge = Math.sin(Math.PI * Math.sqrt(strike))
      const recoil = !this.swingT && u.attackAnim < .35 ? Math.sin(Math.PI * Math.sqrt(u.attackAnim / .35)) : 0
      const cast = this.castT > 0 ? 1 - this.castT / .55 : 1
      const raise = Math.sin(Math.PI * Math.min(.5, cast * 2, (1 - cast) * 1.7))
      const spin = this.spin > 0 ? (1 - this.spin / .5) * 4 * Math.PI : 0
      const turn = stride.facing + spin + arc * .41 - step * .1 + raise * .21
      const along = lunge * .24 - hit * .18 - recoil * .08
      const pitch = .14 * push + .23 * lunge - .17 * hit - .1 * raise
      view.body.rotation.set(pitch, turn, .06 * step + stride.bank * push * .16 - arc * .11)
      view.body.position.set(Math.sin(stride.facing) * along,
        Math.abs(step) * .082 + .16 * raise + Math.sin(this.time * 3.2) * .015 * (1 - push), Math.cos(stride.facing) * along)
      view.arm.rotation.set(this.spin > 0 ? -.62 : -2.45 * raise - 1.12 * lunge - .95 * recoil + .48 * step,
        arc * .86 - .16 * raise, .34 * raise + .18 * lunge + .16 * hit)
      const up = this.arts.saddle
      if (up > 0) {
        // On horseback, the sword held out ahead.
        view.body.position.y += up
        view.body.rotation.x = .24
        view.arm.rotation.set(-1.72, .12, .1)
      }
      if (bear) this.drawBear(bear, step, push)
      if (this.castT > 0 && cast < .7 && Math.random() < dt * 32) {
        // The hand is local to the shoulder joint, itself attached to the moving body.
        const hand = view.arm.localToWorld(_v.set(.02,-.36,.08))
        vfx.play('mote', { position:hand, count:2, size:[.11,.24], speed:[.35,.95], lifetime:.36,
          colorStart:['#ffffff', vfx.weapons?.hero?.colors[2] ?? h.def.color], colorEnd:vfx.weapons?.hero?.colors[0] ?? h.def.color })
      }
    }
    const shadow = flying ? 2 : bear ? 2.5 : 1.2
    _m.compose(_v.set(u.x, .045, u.z), _q.identity(), _s.set(shadow, 1, shadow))
    this.shadows.push(_m, _white)
    this.shadows.end()
  }

  /** The beastcaller as a bear. It turns about its hind legs: up on them before a stomp, and down with its whole weight. */
  private drawBear(b: NonNullable<NonNullable<Engine['heroArts']>['bear']>, step: number, push: number) {
    const u = this.engine.hero.unit, { bear } = this.hero, { facing, bank } = this.stride
    const size = 1.95 * (.5 + .5 * Math.min(1, (b.dur - b.t) / .28))
    const bite = u.attackAnim < .36 ? Math.sin(Math.PI * u.attackAnim / .36) : 0
    const near = b.slamT < .42 && this.engine.enemies.some(en => !en.dead && !en.def.flying && (en.x - u.x) ** 2 + (en.z - u.z) ** 2 < (b.r - .4) ** 2)
    const rear = near ? Math.sin((1 - b.slamT / .42) * Math.PI / 2) : Math.max(0, 1 - (b.every - b.slamT) / .12)
    const tip = -.95 * rear - .42 * bite, hind = .42 * size, back = hind * (Math.cos(tip) - 1)
    bear.scale.setScalar(size * (b.t < 1.2 ? .97 + .03 * Math.sin(this.time * 22) : 1))
    bear.rotation.set(tip, facing, .05 * step + bank * push * .12)
    bear.position.set(Math.sin(facing) * back, -Math.sin(tip) * hind + Math.abs(step) * .05, Math.cos(facing) * back)
  }

  private drawProjectiles(dt: number) {
    const arms = this.fx.vfx.weapons
    for (const b of this.projectileBatches.values()) b.begin()
    const seen = new Set<number>()
    for (const p of this.engine.projectiles) {
      seen.add(p.id)
      let last = this.prevProjectile.get(p.id)
      if (!last) {
        const unit = p.unit
        const skin = !arms ? undefined : unit?.role === 'hero' || unit?.summoned ? arms.hero
          : arms.tower(p.tower?.kind ?? (unit && unit.tower >= 0 ? this.engine.towerById(unit.tower)?.kind : undefined))
        const from = p.tower ? this.muzzle({ x: p.sx, y: p.sy, z: p.sz }) : null
        last = {at:new THREE.Vector3(p.sx,from?.y ?? p.sy,p.sz), rise: from ? from.y - p.sy : 0, style:p.style, element:p.element, motion:p.motion, skin, level:p.towerLevel,
          splash:!!p.stats?.splash || p.style === 'dragon', tone: skin || p.style === 'element' ? undefined : toneOf(p.tower?.kind, p.tower?.spec)}
        this.prevProjectile.set(p.id,last)
        if (unit && skin && p.t < .16) arms?.fire(skin,last.at,Math.atan2(p.tx-p.sx,p.tz-p.sz))
      }
      // Orbs of a specialised mage tower are the plain white ones, dyed.
      const orb = p.style === 'magic' && last.tone, batch = this.projectileBatch(orb ? 'element' : p.style)
      const prev = last.at
      let px = p.x, py = p.y, pz = p.z
      // From the muzzle that is drawn down to the path the rules know.
      if (last.rise) py += last.rise * (1 - (p.motion === 'ballistic' ? Math.min(1, p.t / p.dur) : Math.min(1, Math.hypot(p.x - p.sx, p.z - p.sz) / Math.max(1, p.motion === 'homing' ? Math.hypot(p.tx - p.sx, p.tz - p.sz) : 6))))
      if (p.motion === 'homing') {
        // A shot at a boss closes in on its drawn body, not on the spot it fights from.
        const boss = this.lastEnemies.get(p.target)
        if (boss?.body) {
          this.strikeOn(boss, p.sx, p.sz, _v2)
          last.lead = (last.lead ?? new THREE.Vector3()).set(_v2.x - p.tx, _v2.y - p.ty, _v2.z - p.tz)
        }
        if (last.lead) {
          const left = Math.hypot(p.tx - p.x, p.ty - p.y, p.tz - p.z), all = Math.max(left, Math.hypot(p.tx - p.sx, p.ty - p.sy, p.tz - p.sz), .01)
          const k = 1 - left / all
          px += last.lead.x * k; py += last.lead.y * k; pz += last.lead.z * k
        }
      }
      _v.set(px - prev.x, py - prev.y, pz - prev.z)
      if (_v.lengthSq() > 1e-6) {
        _v.normalize()
        _q.setFromUnitVectors(_fwd, _v)
      } else _q.identity()
      const spin = p.style === 'element' || p.style === 'magic' || p.style === 'hero' || p.style === 'dragon'
      if (spin) _q.multiply(_q2.setFromEuler(_e.set(this.time * 7, this.time * 5, 0)))
      _m.compose(_v.set(px, py, pz), _q, _s.setScalar(towerShotScale(last.level)))
      _c.set(p.style === 'element' ? ELEMENT_COLORS[p.element] : orb ? orb : '#ffffff')
      batch.push(_m, _c)
      prev.set(px, py, pz)
      const tint = p.style === 'element' ? ELEMENT_COLORS[p.element] : last.skin?.colors[0] ?? null
      this.fx.vfx.shot(p.id, p.style, prev, tint, dt, last.skin, last.tone)
      const heading = Math.atan2(p.tx-p.sx,p.tz-p.sz)
      if (last.skin) arms?.follow(last.skin,p.id,prev,this.time,heading,dt)
      this.fx.vfx.power.follow(p.id,p.style,prev,last.level,heading,dt,last.skin,tint ?? last.tone)
      if (p.motion === 'line' && p.hits.length > (last.pierced ?? 0)) {
        // A ballista bolt goes on through: each body it passes throws sparks.
        last.pierced = p.hits.length
        if (last.skin) arms?.impact(last.skin,px,py,pz)
        this.fx.vfx.power.hit(p.style,prev,last.level,last.skin,tint ?? last.tone)
        this.fx.vfx.strike(px, py, pz, p.sx, p.sz, 8, '#cfe2ff', 1.1)
      }
    }
    for (const [id, last] of this.prevProjectile) {
      if (seen.has(id)) continue
      this.prevProjectile.delete(id)
      this.fx.vfx.landed(id)
      this.fx.vfx.power.land(id)
      if (last.motion === 'homing' && !last.splash) this.fx.vfx.power.hit(last.style,last.at,last.level,last.skin,last.style==='element' ? ELEMENT_COLORS[last.element] : last.tone)
      if (last.skin) {
        arms?.land(id)
        if (last.motion === 'homing' && !last.splash) arms?.impact(last.skin,last.at.x,last.at.y,last.at.z)
      }
      this.projectileHit(last.style, last.element, last.motion, last.at)
    }
    // Boulders falling out of the sky tumble inside their own fire.
    for (const m of this.meteors) {
      const batch = this.projectileBatch('cannon')
      this.meteorAt(m, _v)
      batch.push(_m.compose(_v, _q.setFromEuler(_e.set(this.time * 6, this.time * 4, 0)), _s.setScalar(2.3)), _white)
    }
    for (const b of this.projectileBatches.values()) b.end()
    // Mines
    this.mineBatch.begin()
    for (const m of this.engine.mines) {
      _m.compose(_v.set(m.x, 0, m.z), _q.identity(), _s.set(1, 1, 1))
      this.mineBatch.push(_m, _c.setRGB(1, 1, 1))
      if (Math.random() < .03) this.fx.particle({ x: m.x, y: .2, z: m.z, life: .3, size: .25, color: '#ff4040' })
    }
    this.mineBatch.end()
  }
  /** What flies off an enemy as it dies: chunks, splashes, bone chips, wisps or embers by body, then smoke, ice or
   * poison if it was burning, chilled or poisoned. */
  private deathFx(x: number, y: number, z: number, def: EnemyDef) {
    const fx = this.fx, vfx = fx.vfx
    const last = [...this.lastEnemies.values()].find(l => l.model === def.model && Math.hypot(l.px - x, l.pz - z) < 1)
    const body = last?.body
    if (body) { x = last!.x; z = last!.z; y = last!.flying ? last!.y : y }
    const s = body ? 1.6 + body.tier * .8 : Math.min(2.4, this.scaleOf(def))
    const mid = y + (body ? body.h * .45 : Math.min(2.2, this.tallOf(def)) * .5)
    const tint = def.tint ?? '#ffffff'
    switch (deathStyle(def)) {
      case 'crumble':
        vfx.play('rock', { position: [x, mid, z], count: Math.round(6 * s), scale: .8 + s * .3, colorStart: [mixColor('#8f8576', tint, .3), mixColor('#6f665a', tint, .2)] })
        fx.ring(x, z, .3, 1.3 * s, '#c8b89a', .5, .45)
        vfx.after(.25, () => vfx.skirt(x, z, 1.1 * s, Math.round(5 * s)))
        break
      case 'splat': {
        const goo = def.model === 'mudling' ? '#7a5a3a' : def.model === 'krakenspawn' ? '#5a7a9a' : '#7ad45a'
        fx.burst(x, .35, z, goo, Math.round(10 * s), 3.2, { size: .2 * s, additive: false, gravity: 12, life: .55 })
        fx.ring(x, z, .2, 1.1 * s, goo, .4, .55)
        break
      }
      case 'bones':
        fx.burst(x, mid, z, '#efe6cf', Math.round(9 * s), 3.2, { size: .13 * s, additive: false, gravity: 10, life: .7 })
        vfx.play('mote', { position: [x, mid, z], count: 4, colorStart: ['#eaffdc', '#9dff7a'], colorEnd: '#39c25a' })
        break
      case 'fade':
        fx.sprite('soul', x, 0, z, 1.3 * s)
        vfx.play('mote', { position: [x, mid, z], count: Math.round(7 * s), scale: .8 + s * .3, size: [.16, .3], colorStart: ['#ffffff', '#b98cff', '#9fd8ff'], colorEnd: '#7a4bd8' })
        break
      case 'burst':
        vfx.blast(x, def.flying ? y : 0, z, .9 * s, { ground: !def.flying })
        break
      case 'flip':
        fx.burst(x, .2, z, '#9a8a6e', 4, 1.6, { size: .14, additive: false, gravity: 6, life: .4 })
        break
      case 'wreck':
        // Planks fly, and the wreck smokes for as long as it lies there.
        vfx.play('rock', { position: [x, mid, z], count: Math.round(9 * s), scale: 1, colorStart: ['#a87a48', '#6b4a2a'], colorEnd: '#4a3420' })
        vfx.play('smoke', { position: [x, mid, z], count: 5, scale: 1.1 })
        fx.ring(x, z, .3, 1.8 * s, '#e0c090', .45, .7)
        break
      case 'fall':
        fx.burst(x, y + .3, z, mixColor('#d8d0e0', tint, .4), Math.round(7 * s), 2, { size: .15, additive: false, gravity: 2, drag: 3, life: 1.1 })
        break
      default:
        vfx.play('dust', { position: [x, Math.max(.3, y + .3), z], count: 3, scale: .7 })
        break
    }
    if (last?.burn) {
      vfx.play('smoke', { position: [x, mid, z], count: 3, scale: .8, colorStart: ['#5a534d', '#6f675f'], colorEnd: '#3d3834' })
      vfx.play('flame', { position: [x, mid, z], count: 4 })
    }
    if (last?.chill) vfx.shatter(x, mid, z, s)
    if (last?.poison) vfx.play('mote', { position: [x, mid, z], count: 6, size: [.18, .32], colorStart: ['#e4ffc9', '#8be05a'], colorEnd: '#3f9c2a' })
  }
  /** A boss coming down: blasts run over its body, then one great one breaks it open and gold light pours out. */
  private toppleFx(x: number, z: number, tier: number, fallen: LastEnemy | null) {
    const vfx = this.fx.vfx, b = fallen?.body, y = fallen?.y ?? 0
    const w = b ? b.w * .32 : .5, l = b ? b.l * .32 : .5, h = b ? b.h : 1.8
    const pops = 2 + tier * 2
    for (let i = 0; i < pops; i++) {
      const a = i * 2.4 + .6
      vfx.after(i * .1, () => vfx.blast(x + Math.cos(a) * w, y + h * (.25 + .5 * ((i * .37) % 1)), z + Math.sin(a) * l, .8 + tier * .35, { ground: false }))
    }
    vfx.after(pops * .1 + .05, () => {
      vfx.blast(x, y + h * .2, z, 2.4 + tier * 1.1, { big: true, tint: '#ffd166' })
      vfx.skirt(x, z, 3 + tier * 1.4, 18)
      vfx.play('rock', { position: [x, y + h * .45, z], count: 14 + tier * 5, scale: 1.2 + tier * .3 })
      vfx.coil(x, z, 1 + Math.max(w, l), h + 1.5, '#ffc23e', '#ff8a10', 1, 1.8, .2 + tier * .06)
      vfx.rise(x, z, 1 + Math.max(w, l) * 1.6, '#ffc83e', 16 + tier * 6)
      this.shake(.2 + tier * .1)
    })
  }

  /** Where a single-target shot lands: the splash shots have their own impact events. */
  private projectileHit(style: Projectile['style'], element: number, motion: Projectile['motion'], at: THREE.Vector3) {
    if (motion === 'line') return
    const fx = this.fx, vfx = fx.vfx
    switch (style) {
      case 'arrow': case 'elfArrow': case 'bolt':
        vfx.play('spark', { position: at, count: 5, scale: .8, speed: [2, 5], colorStart: ['#ffffff', '#ffe2a0'], colorEnd: '#c98a3a' })
        fx.burst(at.x, at.y, at.z, '#a88a5c', 2, 2, { size: .1, additive: false, gravity: 10, life: .4 })
        break
      case 'magic':
        vfx.spell(at.x, at.y, at.z, '#9a55ff')
        break
      case 'element':
        vfx.spell(at.x, at.y, at.z, ELEMENT_COLORS[element] ?? '#ffffff')
        break
      case 'hero':
        vfx.spell(at.x, at.y, at.z, '#ffc23e', 1.1)
        break
      case 'boneBolt':
        vfx.spell(at.x, at.y, at.z, '#5fe07a', .9)
        break
      default:
        break
    }
  }
  private drawZones(dt: number) {
    const zones = this.engine.zones
    this.fields.draw(zones)
    for (const z of zones) {
      if (z.pull) {
        // Everything is drawn in to the middle.
        if (Math.random() < dt * 22) {
          const a = Math.random() * Math.PI * 2, r = z.r * (.5 + Math.random() * .5)
          this.fx.particle({ x: z.x + Math.cos(a) * r, y: .2, z: z.z + Math.sin(a) * r, vx: -Math.cos(a) * 2.4, vz: -Math.sin(a) * 2.4, life: .6, size: .3, color: RISES[z.fx] ?? '#9b7cf0', gravity: 0, drag: 0 })
        }
      } else {
        const color = RISES[z.fx]
        this.fx.vfx.field('zone' + z.id, z.x, z.z, z.r * .92, color ?? 'fire', (color ? 5 : 20) * Math.min(4, z.r * z.r * .5), z.t / z.dur > .85 ? 0 : dt)
      }
    }
  }

  private drawBarriers() {
    const live = new Set<number>()
    for (const b of this.engine.barriers) {
      // What a wonder drops across the road is drawn with it; only a rebuilt wall is a wall like the others.
      const stele = b.wonder === 'stele'
      if (b.wonder && b.wonder !== 'rampart' && !stele) continue
      live.add(b.id)
      let view = this.barrierViews.get(b.id)
      if (!view) {
        const group = stele ? new THREE.Group() : this.staticModel(b.kind, '#8b6a45', 'prop')
        if (stele) { for (const m of this.meshesFor('stelebearer', 'stele')) group.add(m); group.scale.set(2.2, 1.6, 1.6) }
        else if (this.lib.has(b.kind, 'trim')) for (const m of this.meshesFor(b.kind, 'trim', this.heroTrim)) group.add(m)
        let head: THREE.Group | null = null
        const mount = WALL_HEAD[b.kind]
        if (mount !== undefined && this.lib.has(b.kind, 'head')) {
          head = new THREE.Group()
          for (const m of this.meshesFor(b.kind, 'head')) head.add(m)
          head.position.y = mount
          group.add(head)
        }
        group.traverse(o => { o.castShadow = true })
        group.position.set(b.x, 0, b.z)
        group.rotation.y = b.rot
        this.dynamic.add(group)
        view = { group, head }
        this.barrierViews.set(b.id, view)
        this.refreshShadows()
      }
      const hurt = b.kind === 'spikes' ? 0 : 1 - b.hp / b.maxHp
      view.group.position.x = b.x + (hurt > 0 ? Math.sin(this.time * 40) * .02 * hurt : 0)
      if (view.head && b.aims.length) {
        // The gun turns toward whatever it last shot at.
        let diff = b.aims[0] - b.rot - view.head.rotation.y
        diff = Math.atan2(Math.sin(diff), Math.cos(diff))
        view.head.rotation.y += diff * .2
      }
    }
    for (const [id, view] of this.barrierViews) {
      if (live.has(id)) continue
      this.dynamic.remove(view.group)
      this.barrierViews.delete(id)
      this.refreshShadows()
    }
  }

  private drawBars() {
    this.hpBack.begin()
    this.hpFill.begin()
    this.chevrons.begin()
    this.sweat.begin()
    const q = this.camera.quaternion
    const right = _v3.set(1, 0, 0).applyQuaternion(q), up = _over.set(0, 1, 0).applyQuaternion(q)
    // Long service: beside the bar of whoever is hurt, and over everybody's head once the camera is close enough to read it.
    const close = this.distance < CHEVRONS_FROM
    const service = (grade: number, x: number, y: number, z: number, aside: number) => {
      const step = .1, at = (k: number, lift: number) => _v.set(x - right.x * k + up.x * lift, y - right.y * k + up.y * lift, z - right.z * k + up.z * lift)
      _m.compose(at(aside, .01), q, _s.set(.31, (grade * step + .11) / .11, 1))
      this.hpBack.push(_m, _white)
      for (let i = 0; i < grade; i++) {
        _m.compose(at(aside, (i - (grade - 1) / 2) * step), q, _s.set(1, 1, 1))
        this.chevrons.push(_m, SERVICE[grade - 1])
      }
    }
    const bar = (x: number, y: number, z: number, ratio: number, width: number, color: THREE.Color) => {
      _m.compose(_v.set(x, y, z), q, _s.set(width + .06, 1.6, 1))
      this.hpBack.push(_m, _white)
      const w = width * Math.max(0, Math.min(1, ratio))
      _m.compose(_v.set(x - right.x * (width - w) / 2, y - right.y * (width - w) / 2, z - right.z * (width - w) / 2), q, _s.set(Math.max(.001, w), 1, 1))
      this.hpFill.push(_m, color)
    }
    // Drops thrown off to both sides of the head of somebody out of breath, more of them the longer it lasts.
    const sweat = (en: Enemy, x: number, y: number, z: number, from: number, size: number) => {
      const n = Math.min(8, 2 + 2 * Math.round(en.weary!))
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, at = (this.time * .8 + Math.floor(i / 2) * 2 / n + (i % 2) * .5 / n + en.id * .13) % 1
        const out = side * (from + at * size * 1.7), lift = size * (at * 1.6 - at * at * 2.6), turn = Math.atan2(-side * 1.7, 1.6 - at * 5.2), grown = size * Math.min(1, at * 6, (1 - at) * 4)
        _q.setFromAxisAngle(_z, turn).premultiply(q)
        for (const [scale, colour] of SWEAT) {
          _m.compose(_v.set(x + right.x * out + up.x * lift, y + right.y * out + up.y * lift, z + right.z * out + up.z * lift), _q, _s.setScalar(grown * scale))
          this.sweat.push(_m, colour)
        }
      }
    }
    const foes = this.fx.foes
    foes.brews = !!this.engine.level.veterans
    foes.begin(this.simStep, this.width, this.height, this.engine.enemies.length, this.distance, this.camera)
    for (const en of this.engine.enemies) {
      // Whoever is under the ground shows nothing but the furrow.
      if (en.rival?.on && en.def.art?.kind === 'burrow') continue
      const last = this.lastEnemies.get(en.id)
      const x = last?.body ? last.x : en.x, z = last?.body ? last.overZ : en.z
      const y = last?.body ? last.overY + .45 :
        (en.def.flying ? en.y + (FLYER_ALTITUDE_FIX[en.def.model] ?? 0) * this.scaleOf(en.def) : en.rival || en.trick ? en.y : 0) + (last?.more ?? 0) + this.tallOf(en.def) + .35
      const top = foes.draw(en, x, y, z)
      if (en.duel && !en.dead) this.fx.bosses.marker(en.id, en.duel, x, y, z, top ?? 3)
      if (en.weary && !en.dead) sweat(en, x, y - (last?.body ? 1 : .5), z, last?.body ? Math.min(1.4, last.body.w * .28) : .35, last?.body ? 1 + last.body.tier * .28 : .9)
      const hurt = en.hp < en.maxHp || !!en.def.boss
      if (en.grade > 0 && (hurt || close) && !en.veiled && !en.dead) service(en.grade, x, y, z, hurt ? .63 : 0)
      if (!hurt) continue
      const ratio = en.hp / en.maxHp
      bar(x, y, z, ratio, last?.body ? 1.6 + last.body.tier * .8 : .9, _c2.setHSL(ratio * .33, .85, .5))
    }
    foes.end()
    this.fx.bosses.end(this.camera, this.engine.enemies.length > 72)
    for (const u of this.engine.units) {
      if (u.dead || u.hp >= u.maxHp) continue
      const top = u.role === 'hero' ? (this.engine.hero.dragonT > 0 ? 4.4 : this.hero.bear.visible ? 3.3 : 2.25 * HERO_LOOK * u.scale)
        : u.guise && ENEMIES[u.guise] ? this.tallOf(ENEMIES[u.guise]) + .2 : 1.35 * UNIT_LOOK * u.scale
      bar(u.x, top, u.z, u.hp / u.maxHp, u.role === 'hero' ? 1 : .7, _c2.set(u.role === 'hero' ? '#ffd166' : '#5fb2ff'))
    }
    for (const b of this.engine.barriers) {
      if (b.kind === 'spikes' || b.hp >= b.maxHp) continue
      bar(b.x, b.wonder === 'portcullis' ? 3.7 : b.wonder === 'boulder' || b.wonder === 'stele' ? 2.4 : WALL_BAR[b.kind] ?? 1.8, b.z, b.hp / b.maxHp, b.kind === 'fortress' ? 1.8 : 1.2, _c2.set('#d9b38c'))
    }
    this.hpBack.end()
    this.hpFill.end()
    this.chevrons.end()
    this.sweat.end()
  }

  private meteorAt(m: { x: number; z: number; t: number }, out: THREE.Vector3) {
    const k = 1 - Math.min(1, m.t / .85)
    return out.set(m.x - 6 * k, 14 * k + .3, m.z - 4 * k)
  }
  private drawMeteors(dt: number) {
    for (let i = 0; i < this.meteors.length; i++) {
      const m = this.meteors[i]
      m.t += dt
      const k = Math.min(1, m.t / .85)
      this.fx.vfx.shot(m.key, 'meteor', this.meteorAt(m, _v), null, dt, this.fx.vfx.weapons?.hero)
      if (k >= 1) { this.fx.vfx.landed(m.key); this.meteors.splice(i--, 1) }
    }
  }

  // ------------------------------------------------------- changing world
  private drawWorldChanges(dt: number) {
    const tree = this.engine.nodes[this.tree]
    if (tree?.alive && !this.fx.reduced && dt > 0 && Math.floor(this.time * 4) !== Math.floor((this.time - dt) * 4)) {
      this.fx.vfx.play('mote', { position:[tree.x + .46 * Math.cos(this.time * 3),tree.h - .08,tree.z + .46 * Math.sin(this.time * 3)],
        count:1, size:.23, speed:.3, colorStart:'#fff99c', colorEnd:'#ffa11e', lifetime:.86 })
    }
    for (const cave of this.caveViews) {
      if (cave.shake <= 0 || !cave.seal) continue
      cave.shake -= dt
      cave.seal.position.x = cave.shake > 0 ? Math.sin(this.time * 47) * .05 : 0
      cave.seal.position.z = cave.shake > 0 ? Math.cos(this.time * 39) * .03 : 0
      if (Math.random() < dt * 10) {
        const p = cave.group.localToWorld(_v4.set((Math.random() - .5) * 1.6, .2, .4))
        this.fx.particle({ x: p.x, y: p.y, z: p.z, vy: .8, life: .9, size: .45, endSize: .9, color: '#a08a6e', alpha: .5, gravity: 1 }, false)
      }
    }
    // The node the hero is chopping.
    const h = this.engine.hero
    const target = h.harvest >= 0 ? this.engine.nodes[h.harvest] : null
    if (target?.alive && !h.unit.dead) {
      const r = target.r + .45
      this.harvestRing.visible = true
      this.harvestRing.position.set(target.x, .08, target.z)
      this.harvestRing.scale.set(r, 1, r)
      ;(this.harvestRing.material as THREE.MeshBasicMaterial).opacity = .55 + Math.sin(this.time * 6) * .25
    } else this.harvestRing.visible = false
    for (const [id, anim] of this.nodeAnim) {
      const node = this.engine.nodes[id]
      if (!node) { this.nodeAnim.delete(id); continue }
      if (anim.fall > 0) {
        anim.fall += dt
        const t = anim.fall
        if (node.kind === 'wood') {
          const k = Math.min(1, t / .8)
          const fade = Math.max(0, Math.min(1, (t - .8) / .55))
          if (t >= .8 && anim.shake >= 0) {
            anim.shake = -1
            const fx = node.x + Math.sin(anim.dir) * node.h * .6, fz = node.z + Math.cos(anim.dir) * node.h * .6
            this.fx.burst(fx, .3, fz, '#a08a6e', 12, 3, { size: .4, additive: false, gravity: 4, life: .8 })
            this.fx.burst(fx, .8, fz, '#5f9a3a', 10, 3, { size: .2, additive: false, gravity: 7, life: .7 })
          }
          this.placeNode(node, k * k * Math.PI / 2 * .95, anim.dir, fade * .3, 1 - fade, 1)
          if (t > 1.35) { this.placeNode(node, 0, 0, 0, 0, 0); this.nodeAnim.delete(id); this.addStump(node); this.refreshShadows() }
        } else {
          const k = Math.min(1, t / .45)
          this.placeNode(node, 0, 0, 0, 1 - k * .4, 1 - k)
          if (t > .45) { this.placeNode(node, 0, 0, 0, 0, 0); this.nodeAnim.delete(id); this.refreshShadows() }
        }
      } else if (anim.shake > 0) {
        anim.shake -= dt
        this.placeNode(node, Math.sin(this.time * 48) * .07 * Math.max(0, anim.shake / .3), id * 1.3, 0, 1, 1)
      } else {
        this.placeNode(node, 0, 0, 0, 1, 1)
        this.nodeAnim.delete(id)
      }
    }
    for (const [id, t0] of this.nodePop) {
      const view = this.nodeViews.get(id)
      const t = t0 + dt
      if (!view || t > .4) { if (view) view.scale.setScalar(.95); this.nodePop.delete(id); continue }
      this.nodePop.set(id, t)
      const k = t / .4
      view.scale.setScalar(.95 * (k < .7 ? k / .7 * 1.15 : 1.15 - (k - .7) / .3 * .15))
    }
    for (let i = 0; i < this.boulders.length; i++) {
      const b = this.boulders[i]
      b.t += dt
      const t = b.t - b.delay
      if (t < 0) continue
      const k = Math.min(1, t / .35)
      b.group.visible = true
      b.group.position.set(b.x - (1 - k) * 2, 11 * (1 - k * k), b.z - (1 - k) * 1.2)
      b.group.rotation.set(t * 6, t * 4, 0)
      if (k < 1) continue
      this.fx.vfx.quake(b.x, b.z, 1.5, 1.2)
      this.shake(.2)
      this.dynamic.remove(b.group)
      this.boulders.splice(i--, 1)
    }
  }
  private placeNode(node: { id: number; decor: number; x: number; z: number }, tilt: number, dir: number, sink: number, scale: number, yScale: number) {
    const slot = node.decor >= 0 ? this.decorSlots[node.decor] : null
    const view = slot ? null : this.nodeViews.get(node.id)
    if (!slot && !view) return
    const yaw = slot ? slot.rot : (view!.userData.rot as number | undefined) ?? (view!.userData.rot = view!.rotation.y)
    const base = slot ? slot.scale : .95, high = slot ? slot.high : base
    _q.setFromAxisAngle(_axis.set(Math.cos(dir), 0, -Math.sin(dir)), tilt).multiply(_q2.setFromAxisAngle(_up, yaw))
    _v.set(node.x, -sink, node.z)
    _s.set(base * scale, high * scale * yScale, base * scale)
    if (slot) {
      _m.compose(_v, _q, _s)
      for (const mesh of slot.meshes) { mesh.setMatrixAt(slot.k, _m); mesh.instanceMatrix.needsUpdate = true }
    } else if (view) {
      view.position.copy(_v)
      view.quaternion.copy(_q)
      view.scale.copy(_s)
      view.visible = scale > 0
    }
  }
  private addStump(node: { x: number; z: number; decor: number }) {
    const scale = node.decor >= 0 ? this.decorSlots[node.decor]?.scale ?? 1 : 1
    let stump: THREE.Object3D
    if (this.lib.has('stump')) stump = this.staticModel('stump', '#7a5230', 'prop')
    else stump = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .22, 7).translate(0, .11, 0), new THREE.MeshLambertMaterial({ color: 0x7a5230 }))
    stump.position.set(node.x, 0, node.z)
    stump.scale.setScalar(scale * .9)
    stump.rotation.y = node.x * 3.1
    this.world.add(stump)
  }

  // ------------------------------------------------------------ jammed pads
  private drawJams(dt: number) {
    const e = this.engine
    const pads = e.level.map.pads
    for (let i = 0; i < pads.length; i++) {
      const jam = e.jamOf(i)
      let view = this.jamViews.get(i)
      if (view && (!jam || view.mode !== jam.mode)) { this.removeJam(view); this.jamViews.delete(i); view = undefined }
      if (jam && !view) { view = this.buildJam(i, jam.mode); this.jamViews.set(i, view) }
      if (jam && view) {
        const k = jam.total ? jam.left / jam.total : 1
        const hit = (view.group.userData.hit as number | undefined) ?? 0
        if (hit > 0) view.group.userData.hit = hit - dt
        const jiggle = hit > 0 ? Math.sin(hit * 70) * .05 : 0
        if (jam.mode === 'ice') {
          const s = .62 + .38 * k + jiggle
          view.pieces[0].scale.set(s, .55 + .45 * k, s)
        } else if (jam.mode === 'rubble') {
          const visible = Math.ceil(view.pieces.length * k)
          view.pieces.forEach((p, n) => { p.visible = n < visible })
          view.group.position.x = pads[i].x + jiggle
        } else if (view.spin) {
          view.spin.rotation.z += dt * 2.2
          view.spin.position.y = (this.tallAt(i) || 1.9) + .3 + Math.sin(this.time * 3) * .1
          if (Math.random() < dt * 5) {
            const a = Math.random() * Math.PI * 2
            this.fx.particle({ x: pads[i].x + Math.cos(a) * 1.1, y: .4, z: pads[i].z + Math.sin(a) * 1.1, vy: 1.4, life: .7, size: .2, color: '#c58bff' })
          }
        }
      }
      this.updateBadge(i, jam)
    }
  }
  private buildJam(pad: number, mode: JamMode) {
    const p = this.engine.level.map.pads[pad]
    const group = new THREE.Group()
    group.position.set(p.x, 0, p.z)
    const pieces: THREE.Object3D[] = []
    let spin: THREE.Object3D | null = null
    if (mode === 'rubble') {
      for (let n = 0; n < 6; n++) {
        const a = n * 1.05 + pad, r = n === 0 ? 0 : .55 + (n % 2) * .25
        const rock = this.staticModel('rock', '#7d6a55', 'prop')
        rock.position.set(Math.cos(a) * r, n === 0 ? .3 : .15, Math.sin(a) * r)
        rock.rotation.set(n * .7, n * 1.3, 0)
        rock.scale.setScalar(n === 0 ? .9 : .5 + (n % 3) * .12)
        group.add(rock)
        pieces.push(rock)
      }
      // Pieces vanish from the outside in as the player digs.
      pieces.reverse()
    } else if (mode === 'ice') {
      // Ice closes over the whole tower, however large it has grown.
      const h = Math.max(1.4, this.tallAt(pad) + .3), w = 2 * (this.padWide[pad] ?? 1) + .1
      const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, w).translate(0, h / 2, 0),
        new THREE.MeshLambertMaterial({ color: 0xbfefff, emissive: 0x24546c, transparent: true, opacity: .55, depthWrite: false }))
      block.rotation.y = pad * .6
      block.renderOrder = 4
      group.add(block)
      pieces.push(block)
    } else {
      const wide = this.padWide[pad] ?? 1
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.02 * wide, 1.22 * wide, 40).rotateX(-Math.PI / 2), laid(0xb06cff, .85, { toneMapped: false }))
      ring.position.y = .32
      const rune = new THREE.Mesh(new THREE.TorusGeometry(.6 * wide, .06, 6, 24), new THREE.MeshBasicMaterial({ color: 0xc58bff, toneMapped: false }))
      rune.rotation.x = Math.PI / 2
      rune.position.y = (this.tallAt(pad) || 1.9) + .3
      group.add(ring, rune)
      pieces.push(ring)
      spin = rune
    }
    this.dynamic.add(group)
    return { mode, group, pieces, spin }
  }
  private removeJam(view: { mode: JamMode; group: THREE.Group }) {
    this.dynamic.remove(view.group)
    // Rocks share the model library's geometry; only the ice and seal meshes are this pad's own.
    if (view.mode === 'rubble') return
    view.group.traverse(o => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    })
  }
  /** Where the note of a jammed pad hangs: over the shoulders of its tower, or low over an empty one. */
  private badgeAt(pad: number, bare: number) { return this.engine.towers[pad] ? this.tallAt(pad) * .8 : bare }
  private updateBadge(pad: number, jam: { mode: JamMode; left: number; cost: number } | null) {
    let badge = this.jamBadges.get(pad)
    if (!jam) {
      if (badge) { badge.el.remove(); this.jamBadges.delete(pad) }
      return
    }
    if (!this.overlay) return
    if (!badge) {
      const el = document.createElement('div')
      this.overlay.appendChild(el)
      badge = { el, text: '' }
      this.jamBadges.set(pad, badge)
    }
    const text = JAM_GLYPH[jam.mode] + ' ' + (jam.mode === 'seal' ? jam.cost : jam.left)
    if (badge.text !== text) {
      badge.text = text
      badge.el.textContent = text
      badge.el.className = 'ht-jam ht-jam-' + jam.mode
    }
    const p = this.engine.level.map.pads[pad]
    const s = this.screenOf(p.x, this.badgeAt(pad, 1.4), p.z)
    badge.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`
    badge.el.style.display = s.visible ? '' : 'none'
  }

  // -------------------------------------------------- rockets, throws, talk
  private drawSkyfire(dt: number) {
    for (let i = 0; i < this.launches.length; i++) {
      const l = this.launches[i]
      l.t += dt
      if (l.t > 1.1) { this.launches.splice(i--, 1); continue }
      for (let k = 0; k < 2; k++) {
        const x = l.x + (Math.random() - .5) * .5, z = l.z + (Math.random() - .5) * .5
        this.fx.particle({ x, y: 2.2, z, vx: (Math.random() - .5) * 2, vy: 16 + Math.random() * 6, vz: (Math.random() - .5) * 2,
          life: .6, size: .35, endSize: .1, color: '#ffb347', gravity: 0 })
      }
      this.fx.vfx.field('launch' + i, l.x, l.z, .5, 'fire', 20, dt)
      if (Math.random() < dt * 16) this.fx.vfx.play('smoke', { position: [l.x, 1.6, l.z], direction: [0, 1, 0], spread: .3, count: 1, scale: 1.2, speed: [2, 4] })
    }
    for (let i = 0; i < this.falling.length; i++) {
      const f = this.falling[i]
      f.t += dt
      const k = Math.min(1, f.t / .2)
      const x = f.x + (1 - k) * 1.5, y = f.y + (1 - k) * 10, z = f.z - (1 - k) * .8
      this.fx.particle({ x, y, z, life: .25, size: .5, endSize: .05, color: '#ffd27a' })
      this.fx.particle({ x, y, z, life: .6, size: .4, endSize: .8, color: '#9a958e', alpha: .5 }, false)
      if (k < 1) continue
      this.fx.vfx.blast(f.x, 0, f.z, 1.3)
      this.fx.ring(f.x, f.z, .3, 1.6, '#ffb15a', .35)
      this.shake(.03)
      this.falling.splice(i--, 1)
    }
    for (let i = 0; i < this.throws.length; i++) {
      const th = this.throws[i]
      th.t += dt
      const k = Math.min(1, th.t / .9)
      th.mesh.position.lerpVectors(th.from, th.to, k)
      th.mesh.position.y += Math.sin(Math.PI * k) * 4
      th.mesh.rotation.set(th.t * 7, th.t * 5, 0)
      if (k < 1) continue
      this.dynamic.remove(th.mesh)
      th.mesh.geometry.dispose()
      ;(th.mesh.material as THREE.Material).dispose()
      this.throws.splice(i--, 1)
    }
  }
  /** Imps thrown by hurlers fly in an arc and land on the road ahead. */
  private drawLobs(dt: number) {
    for (let i = 0; i < this.lobs.length; i++) {
      const l = this.lobs[i]
      l.t += dt
      const k = Math.min(1, l.t / l.dur)
      l.obj.position.lerpVectors(l.from, l.to, k)
      l.obj.position.y += Math.sin(Math.PI * k) * 3.5
      l.obj.rotation.set(k * Math.PI * 2, Math.atan2(l.to.x - l.from.x, l.to.z - l.from.z), 0)
      if (k < 1) continue
      this.dynamic.remove(l.obj)
      this.fx.sprite('poof', l.to.x, .2, l.to.z, 1.6)
      this.fx.burst(l.to.x, .3, l.to.z, '#8a7358', 10, 2.4, { size: .25, additive: false, gravity: 9, life: .5 })
      this.lobs.splice(i--, 1)
    }
  }
  private drawBubbles(dt: number) {
    const e = this.engine
    for (let i = 0; i < this.bubbles.length; i++) {
      const b = this.bubbles[i]
      b.t += dt
      if (b.t > 2.9) { b.el.remove(); this.bubbles.splice(i--, 1); continue }
      const en = e.enemy(b.enemy)
      let height = 2
      if (en && !en.dead) {
        const l = this.lastEnemies.get(en.id)
        b.x = l?.x ?? en.x; b.y = 0; b.z = l?.overZ ?? en.z
        height = l?.overY ?? en.y + this.tallOf(en.def)
      } else if (e.cameo && e.cameo.id === b.enemy) {
        const def = ENEMIES[e.cameo.kind]
        b.x = e.cameo.x; b.y = this.bodyOf(def)?.lift ?? 0; b.z = e.cameo.z
        height = this.tallOf(def)
      }
      const s = this.screenOf(b.x, b.y + height + 1.1, b.z)
      b.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -100%)`
      b.el.style.opacity = String(b.t < .2 ? b.t / .2 : b.t > 2.5 ? (2.9 - b.t) / .4 : 1)
      b.el.style.display = s.visible ? '' : 'none'
    }
  }

  /** Points along a road for previews (used by the HUD minimap). */
  roadPoints(step = 6) {
    return this.engine.paths.map(p => {
      const out: Point[] = []
      for (let d = 0; d <= p.length; d += step) { const s = samplePath(p, d); out.push({ x: s.x, z: s.z }) }
      return out
    })
  }

  dispose() {
    for (const b of this.jamBadges.values()) b.el.remove()
    for (const b of this.bubbles) b.el.remove()
    this.jamBadges.clear()
    this.bubbles = []
    this.wonders?.dispose()
    this.fx.dispose()
    this.fields.dispose()
    for (const b of this.enemyBatches.values()) b.dispose()
    for (const g of this.chiselled) g.dispose()
    this.chutes?.dispose()
    disposeGaits(this.solid, this.bossSolid, this.glow, this.shade, this.shadeGlow, this.clear)
    this.rivals.dispose()
    this.tricks.dispose()
    this.fallen.dispose()
    this.clear.dispose()
    this.arts.dispose()
    this.shade.dispose()
    this.shadeGlow.dispose()
    this.bossSolid.dispose()
    this.lordSolid.dispose()
    for (const b of this.unitBatches.values()) b.dispose()
    for (const b of this.projectileBatches.values()) b.dispose()
    this.scene.traverse(o => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh || (o as THREE.Points).isPoints || (o as THREE.LineSegments).isLine) {
        mesh.geometry?.dispose()
        const mat = mesh.material as THREE.Material | THREE.Material[]
        if (Array.isArray(mat)) mat.forEach(m => m.dispose())
        else mat?.dispose()
      }
    })
    this.lib.dispose()
    this.renderer.dispose()
  }
}

const _white = new THREE.Color(1, 1, 1)
const _pose: [number, number, number, number] = [0, 0, 0, 0]
const _c2 = new THREE.Color()
const _v2 = new THREE.Vector3()
const _v3 = new THREE.Vector3()
const _m3 = new THREE.Matrix4()
const _q2 = new THREE.Quaternion()
const _fwd = new THREE.Vector3(0, 0, 1)
const _axis = new THREE.Vector3()
const _v4 = new THREE.Vector3()
const _over = new THREE.Vector3()
/** A drop of sweat, outline first. */
const SWEAT: [scale: number, colour: THREE.Color][] = [[1.28, new THREE.Color('#1c4a70')], [1, new THREE.Color('#8fd3fa')]]
const _z = new THREE.Vector3(0, 0, 1)
/** Camera distance from which every old hand shows his chevrons, and their colours: bronze, silver, gold. */
const CHEVRONS_FROM = 13
const SERVICE = ['#e09a5c', '#dbe5f1', '#ffcf3e'].map(c => new THREE.Color(c))
const _e2 = new THREE.Euler(0, 0, 0, 'YXZ')
/** Heading, then pitch, then roll in the body's own frame: for enemies and soldiers falling over. */
const _eFall = new THREE.Euler(0, 0, 0, 'YXZ')
const _cMixA = new THREE.Color(), _cMixB = new THREE.Color()
const mixColor = (a: string, b: string, k: number) => '#' + _cMixA.set(a).lerp(_cMixB.set(b), k).getHexString()
const smooth = (k: number) => { const t = Math.max(0, Math.min(1, k)); return t * t * (3 - 2 * t) }
/** Lily pads first (indices 0-2), then spots on the bank. */
