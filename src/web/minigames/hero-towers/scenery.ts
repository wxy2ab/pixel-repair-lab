// Scene planner. Each level's scenery is composed into one picture: a landmark
// named after the site, the props that tell its story, groves and clearings
// instead of evenly sprinkled props, water with bridges where it meets a road,
// and a dense frame of forest or cliffs around the battlefield. It runs after
// roads, pads and map events are fixed, on its own random stream, so it never
// changes how a level plays.
import type { ChapterLook } from './chapters'
import { distanceToPaths, distanceToSegment, edgeAt, noise2, PAD_RADIUS, ROAD_HALF, seeded, smoothstep } from './geo'
import type { Biome, Bridge, CastleLayout, CastleStyle, Cave, Decor, Detour, EdgeLine, Entrance, EntranceKind, Feature, Fluid, Mood, Patch, PatchKind, Point, Pool,
  ResourceKind, ResourceNode, River, SceneDef, Text, Tint, TownWall, Vignette, VignetteKind, Weather, RoadKind, WonderPlace } from './types'
import { WONDERS, type WonderDef } from './wonders'

/** Props the hero can chop or quarry: kind, trunk radius, height, hits needed and gold at level 1. */
export const HARVEST: Record<string, { kind: ResourceKind; r: number; h: number; hits: number; gold: number }> = {
  oak: { kind: 'wood', r: .45, h: 2.2, hits: 3, gold: 5 },
  pine: { kind: 'wood', r: .4, h: 2.6, hits: 3, gold: 5 },
  snowpine: { kind: 'wood', r: .4, h: 2.6, hits: 3, gold: 5 },
  deadtree: { kind: 'wood', r: .35, h: 1.8, hits: 2, gold: 4 },
  cactus: { kind: 'wood', r: .35, h: 1.4, hits: 2, gold: 4 },
  mushroom: { kind: 'wood', r: .4, h: .7, hits: 2, gold: 4 },
  appletree: { kind: 'wood', r: .4, h: 1.9, hits: 3, gold: 5 },
  palm: { kind: 'wood', r: .35, h: 2.6, hits: 3, gold: 5 },
  thorn: { kind: 'wood', r: .45, h: .9, hits: 2, gold: 4 },
  rock: { kind: 'stone', r: .55, h: .8, hits: 4, gold: 7 },
  lavarock: { kind: 'stone', r: .55, h: .9, hits: 4, gold: 8 },
  pillar: { kind: 'stone', r: .45, h: 1.6, hits: 4, gold: 7 },
  stalagmite: { kind: 'stone', r: .5, h: 2.2, hits: 4, gold: 7 },
  crystal: { kind: 'crystal', r: .5, h: 1.2, hits: 5, gold: 12 },
}
export const harvestGold = (base: number, level: number) => Math.round(base * (1 + level * .012))

/** Ground footprint of each model at scale 1, used to keep pieces apart and off the roads. */
export const SIZE: Record<string, number> = {
  oak: .85, pine: .7, snowpine: .7, bush: .45, rock: .5, cactus: .45, deadtree: .6, mushroom: .4, crystal: .5, pillar: .45, lavarock: .5,
  logs: .7, stump: .3, cart: .8, flag: .3,
  windmill: 1.5, millruin: 1.8, watermill: 2, house: 1.3, fence: 1, haystack: .6, scarecrow: .5, wheat: .28, appletree: .8, sheep: .45,
  boat: .85, pier: 1.3, lighthouse: 1.9, signpost: .35, lamp: .3, spiritlamp: .3, campfire: .55, tent: 1.1, bigoak: 1.6, menhir: .45,
  palm: .5, adobe: 1.5, camel: .8, stall: 1.1, hoodoo: 1.1, temple: 3.2, obelisk: .67, pyramid: 3.7, volcano: 3.8, dragonbones: 3.25,
  mine: 1.9, crag: 1.7, falls: 2.1, witchhut: 1.9, mushhouse: 1.4, shipwreck: 2.7, eldertree: 2, stalagmite: .8, bigcrystal: 1.6,
  lift: 1.8, rodspire: 1.1, ruin: 1.6, grave: .45, ironfence: 1, arch: 1.6, spire: 1, statue: .9, thorn: .6, bookshelf: .8, throne: 2.1,
  nest: 2.2, forge: 2.1,
  // Chapter terrain and theme props.
  cliff: 1.9, plankway: 1.4, reeds: .48, palmhut: 1.08, coral: .53, shrine: .9, maple: .9, hive: 1.38, eggs: .59,
  // The town: houses, towers and the outer wall.
  townhouse: 1.15, rowhouse: 1.7, belltower: .95, cathedral: 3, citytower: 1.1, fountain: 1.05, citywall: 2, citywalltower: .9,
  gatehouse: 3.2, wallbreach: 2,
}

/** Castle footprints at scale 1: half width, half depth (the door is in the front face) and the clearance it needs. */
export const CASTLES: Record<CastleStyle, { hw: number; hd: number }> = {
  keep: { hw: 2.5, hd: 1.75 }, citadel: { hw: 3.5, hd: 2.5 }, palace: { hw: 3.75, hd: 2.85 }, greatgate: { hw: 3, hd: 1.75 },
}
export const WALL = { hw: 2, hd: 1.1 }
const WALL_TOWER = 1.5
/** The castle each level of a region gets, unless its site asks for another or there is no room for it. */
const CASTLE_RHYTHM: CastleStyle[] = ['keep', 'keep', 'citadel', 'keep', 'citadel', 'greatgate', 'citadel', 'palace', 'greatgate', 'palace']
/** The ground a castle of this style takes at a castle point: keeps sit on the point, larger castles stand behind their gate,
 * set back a little where roads converge on it, and a great gate's wall runs two sections out either side.
 * maps.ts keeps pads off it, with room for every setback. */
export function castleFootprint(style: CastleStyle, castle: Point & { rot: number }, setback = 0) {
  const { hw, hd } = CASTLES[style]
  const front = { x: Math.sin(castle.rot), z: Math.cos(castle.rot) }
  if (style === 'keep') return { x: castle.x, z: castle.z, rot: castle.rot, hw, hd }
  const gate = { x: castle.x + front.x * 1.7, z: castle.z + front.z * 1.7 }
  const back = hd + .05 + setback
  return { x: gate.x - front.x * back, z: gate.z - front.z * back, rot: castle.rot, hw: style === 'greatgate' ? hw + 4 * WALL.hw : hw, hd }
}
export const CASTLE_SETBACKS = [0, .45, .9]
const CASTLE_FALLBACK: Record<CastleStyle, CastleStyle[]> = {
  greatgate: ['greatgate', 'citadel', 'keep'], palace: ['palace', 'citadel', 'keep'], citadel: ['citadel', 'keep'], keep: ['keep'],
}
/** Giant set pieces: half width and half depth of the footprint and the height, at scale 1. */
export const GIANTS: Record<string, { hw: number; hd: number; h: number; joints?: string[]
  /** Its crown would rise above the view from the far edge, so it only stands beside the battlefield. */
  side?: boolean
  /** It rises out of the water: its origin is the water line, and it only stands in the sea. */
  sea?: boolean }> = {
  mountain: { hw: 7.1, hd: 5, h: 12.2, joints: ['cap'] }, rockmount: { hw: 5.6, hd: 3.9, h: 9.2 }, worldtree: { hw: 6.9, hd: 6.9, h: 16, joints: ['leaves'], side: true },
  farcastle: { hw: 6.2, hd: 4.3, h: 15.2 }, mesa: { hw: 5.6, hd: 3.7, h: 7 }, icepeak: { hw: 6, hd: 4.7, h: 10.9 }, darkspire: { hw: 4.1, hd: 3.5, h: 17 },
  crystalpeak: { hw: 5, hd: 4, h: 12.1, joints: ['glow'] }, colossus: { hw: 3.6, hd: 3.2, h: 14 }, volcano: { hw: 3.8, hd: 3.8, h: 4.5 },
  // The chapters' own: a monster or a building that gives the chapter its name.
  phoenixpeak: { hw: 5.1, hd: 4, h: 15.1, joints: ['glow'] }, dragonmount: { hw: 6.4, hd: 4.5, h: 14, joints: ['glow'] },
  kraken: { hw: 6.9, hd: 4.7, h: 9.8, joints: ['glow'], sea: true }, turtleisle: { hw: 6.3, hd: 8.6, h: 9, joints: ['glow'], sea: true },
  foxgiant: { hw: 5.8, hd: 4.8, h: 10.9, joints: ['glow'] }, demonthrone: { hw: 6.1, hd: 4.7, h: 16, joints: ['glow'] },
  wizardtower: { hw: 4.8, hd: 4.2, h: 15, joints: ['glow'] }, galleon: { hw: 8.3, hd: 2.5, h: 14, joints: ['glow'], sea: true },
  cavepillar: { hw: 4.6, hd: 4.1, h: 15, joints: ['glow'] },
}
/** Each region's pair of giants: the far one alternates between the two from level to level. */
const REGION_GIANTS: Record<Biome, [string, string]> = {
  meadow: ['mountain', 'farcastle'], desert: ['mesa', 'rockmount'], snow: ['icepeak', 'mountain'], swamp: ['worldtree', 'rockmount'],
  volcano: ['volcano', 'rockmount'], shadow: ['darkspire', 'colossus'], crystal: ['crystalpeak', 'rockmount'], storm: ['mountain', 'colossus'],
}
const GIANT_TINT: Partial<Record<Biome, Partial<Record<string, Tint>>>> = {
  swamp: { worldtree: [.75, .85, .7], rockmount: [.78, .86, .74] },
  volcano: { rockmount: [.55, .48, .46] },
  storm: { mountain: [.72, .76, .9], colossus: [.8, .84, .95] },
  crystal: { rockmount: [.7, .66, .85] },
  desert: { rockmount: [1.12, .9, .72] },
  shadow: { colossus: [.62, .58, .7] },
  snow: { mountain: [.95, 1, 1.08] },
}

interface Theme {
  /** Grove trees, rim undergrowth and rock outcrops inside the battlefield. */
  trees: [string, number][]
  under: [string, number][]
  rocks: [string, number][]
  /** Dense border outside the battlefield, and tall pieces on the far horizon. */
  frame: [string, number][]
  far: [string, number][]
  /** The region's look for neutral models such as cliffs and ruins. */
  tint: Partial<Record<string, Tint>>
  caps?: boolean
  relief: number
  groves: number
  ground: PatchKind
}
const THEMES: Record<Biome, Theme> = {
  meadow: {
    trees: [['oak', 6], ['pine', 2]], under: [['bush', 3], ['rock', 1]], rocks: [['rock', 1]],
    frame: [['oak', 5], ['pine', 4], ['bush', 2]], far: [['pine', 3], ['oak', 2]],
    tint: { crag: [1.08, 1.04, .96] }, relief: 2.6, groves: 1, ground: 'dirt',
  },
  desert: {
    trees: [['cactus', 5], ['deadtree', 1]], under: [['bush', 1], ['rock', 2]], rocks: [['rock', 3], ['pillar', 1]],
    frame: [['hoodoo', 2], ['crag', 3], ['rock', 2], ['cactus', 2]], far: [['crag', 3], ['hoodoo', 2]],
    tint: { crag: [1.45, 1.06, .76], ruin: [1.38, 1.14, .86], mine: [1.4, 1.1, .8], rock: [1.14, 1, .84], house: [1.1, 1, .88] },
    relief: 3, groves: .7, ground: 'sand',
  },
  snow: {
    trees: [['snowpine', 6], ['pine', 1]], under: [['rock', 2], ['bush', 1]], rocks: [['rock', 2]],
    frame: [['snowpine', 6], ['crag', 2], ['rock', 1]], far: [['crag', 4], ['snowpine', 2]],
    tint: { crag: [1.05, 1.1, 1.2], bush: [.85, .95, 1.05], crystal: [.72, 1.08, 1.3], mine: [1.05, 1.1, 1.2] },
    caps: true, relief: 5, groves: 1, ground: 'dirt',
  },
  swamp: {
    trees: [['deadtree', 4], ['oak', 3]], under: [['mushroom', 2], ['bush', 2]], rocks: [['rock', 1]],
    frame: [['oak', 4], ['deadtree', 4], ['bush', 2]], far: [['oak', 3], ['deadtree', 2]],
    tint: { oak: [.78, .9, .72], bush: [.8, .92, .72], rock: [.82, .9, .78], crag: [.8, .88, .76], house: [.82, .8, .74], pier: [.8, .78, .72] },
    relief: .9, groves: 1.2, ground: 'moss',
  },
  volcano: {
    trees: [['deadtree', 3]], under: [['lavarock', 2], ['rock', 1]], rocks: [['lavarock', 3], ['rock', 2]],
    frame: [['crag', 4], ['lavarock', 3], ['deadtree', 2]], far: [['crag', 4]],
    tint: { crag: [.55, .48, .48], deadtree: [.48, .42, .4], rock: [.62, .56, .55], mine: [.58, .52, .52], ruin: [.6, .55, .55],
      house: [.58, .52, .5], crystal: [.42, .36, .46] },
    relief: 4, groves: .6, ground: 'ash',
  },
  shadow: {
    trees: [['deadtree', 4]], under: [['thorn', 2], ['bush', 1]], rocks: [['pillar', 2], ['rock', 2], ['crystal', 1]],
    frame: [['deadtree', 4], ['crag', 3], ['pillar', 1]], far: [['crag', 3], ['spire', 1]],
    tint: { crag: [.66, .62, .82], deadtree: [.62, .58, .72], rock: [.75, .72, .9], ruin: [.72, .68, .86], bush: [.6, .55, .75] },
    relief: 3.5, groves: .7, ground: 'dirt',
  },
  crystal: {
    trees: [['crystal', 3], ['mushroom', 3]], under: [['mushroom', 2], ['rock', 1]], rocks: [['stalagmite', 2], ['rock', 2], ['crystal', 1]],
    frame: [['crag', 4], ['stalagmite', 3], ['crystal', 2]], far: [['crag', 4], ['stalagmite', 1]],
    tint: { crag: [.78, .72, 1.08], rock: [.82, .78, 1.05], mine: [.8, .74, 1.1], ruin: [.8, .76, 1.05] },
    relief: 6, groves: .8, ground: 'dirt',
  },
  storm: {
    trees: [['pine', 5], ['snowpine', 2], ['deadtree', 1]], under: [['bush', 2], ['rock', 1]], rocks: [['rock', 3]],
    frame: [['pine', 4], ['crag', 3], ['snowpine', 2]], far: [['crag', 5]],
    tint: { crag: [.95, .97, 1.02] }, caps: true, relief: 5, groves: 1, ground: 'dirt',
  },
}

export interface Site {
  key: string
  mood: Mood
  weather: Weather[]
  story: Text
  /** Ambient scenes, the best fitting first; defaults to the region's list. */
  vignettes?: VignetteKind[]
  /** Grove density, 1 by default. */
  groves?: number
  /** Roadside lamps: model and spacing along the road. */
  lamps?: [string, number]
  /** The castle the roads lead to; by default it follows the level's place in its region. */
  castle?: CastleStyle
  /** Giant set pieces beyond the battlefield, the far one first; by default the region's pair. */
  giants?: string[]
  plan: (k: Planner) => void
}
/** What the chapter adds to a site's picture. */
export interface SceneStyle {
  features: Feature[]
  look?: ChapterLook
  /** What runs in the chapter's rivers and fills its seas. */
  fluid: Fluid
  /** The country road's surface and the town's paving. */
  road: RoadKind
  street: RoadKind
  giants?: string[]
  castle?: CastleStyle
  /** Models and fluids in the site's recipe replaced with ones that suit the chapter. */
  swap?: Record<string, string>
}
/** A river laid out with the roads, beside one of them, and ponds where it does not reach the edge. Pads keep clear of it. */
export interface RiversidePlan { points: Point[]; half: number; ponds: (Point & { r: number })[]; bridges: Point[] }
export interface SceneInput {
  level: number; biome: Biome; width: number; height: number; seed: number
  paths: Point[][]; lanes: number; caves: Cave[]; detours: Detour[]
  pads: Point[]; castle: Point & { rot: number }; starts: Point[]
  riverside?: RiversidePlan | null
  wall?: TownWall | null
  /** Key of the wonder to find room for, see wonders.ts. */
  wonder?: number
}
export interface PlannedScene { decor: Decor[]; nodes: ResourceNode[]; vignettes: Vignette[]; entrances: Entrance[]; scene: SceneDef; reach?: EdgeLine
  /** Where the map's wonder stands, and the pads its allies will use. */
  wonder?: { spots: WonderPlace[]; pads: Point[] } }
export type Spot = { x: number; z: number; r: number; rot: number }
type ItemKind = 'land' | 'feature' | 'grove' | 'frame'
interface Item { x: number; z: number; r: number; kind: ItemKind; i: number }
/** Placement limits: clearance from roads and fixed buildings (gap), pads (padGap) and water (shore). */
interface Fit { gap?: number; padGap?: number; shore?: number; spacing?: number; inside?: boolean; wet?: boolean }
interface Add { r?: number; rot?: number; scale?: number; tint?: Tint; joints?: string[]; y?: number; tilt?: number; kind?: ItemKind; solid?: boolean }
type Face = 'in' | 'out' | 'random' | 'camera'
interface Ring extends Fit { r0?: number; r1?: number; face?: Face }
export interface Landmark extends Omit<Fit, 'shore'> {
  scale?: number; r?: number; room?: number; near?: Point | null; dist?: number; shore?: boolean; center?: boolean
  plaza?: PatchKind | null; plazaR?: number; tint?: Tint; joints?: string[]; tilt?: number; y?: number; rot?: number
  score?: (x: number, z: number) => number
}
export type Rect = Spot & { w: number; d: number }

const CELL = .5
const MARGIN = 12
const BIG = 99
const DEFAULT_VIGNETTES: Record<Biome, VignetteKind[]> = {
  meadow: ['woodcutter', 'hunter', 'frogs'],
  desert: ['goblins', 'hunter', 'woodcutter'],
  snow: ['penguins', 'hunter', 'woodcutter'],
  swamp: ['frogs', 'goblins', 'hunter'],
  volcano: ['goblins', 'woodcutter', 'hunter'],
  shadow: ['goblins', 'frogs', 'hunter'],
  crystal: ['goblins', 'frogs', 'woodcutter'],
  storm: ['penguins', 'hunter', 'woodcutter'],
}
/** Rarer company each land has besides, met in turn from level to level. */
const LOCALS: Record<Biome, VignetteKind[]> = {
  meadow: ['goats', 'monkeys', 'herbalist', 'rockspirits'],
  desert: ['prospector', 'rockspirits', 'goats'],
  snow: ['goats', 'herbalist', 'penguins', 'prospector'],
  swamp: ['monkeys', 'herbalist', 'rockspirits'],
  volcano: ['rockspirits', 'prospector', 'goats'],
  shadow: ['rockspirits', 'prospector', 'herbalist'],
  crystal: ['prospector', 'rockspirits', 'monkeys', 'herbalist'],
  storm: ['goats', 'penguins', 'herbalist', 'prospector'],
}
/** A map's scenes in order of importance: the one its picture calls for, two locals in turn, then whoever else has room. */
function company(own: VignetteKind[], biome: Biome, level: number): VignetteKind[] {
  const locals = LOCALS[biome], first = locals[level % locals.length], second = locals[(level + 1 + Math.floor(level / locals.length) % (locals.length - 1)) % locals.length]
  const lead = level % 3 === 2 ? [first, own[0]] : [own[0], first]
  return [...new Set([...lead, second, ...own])].slice(0, 5)
}
const HEIGHTS = new Set(['cliff', 'crag', 'rockmount', 'hoodoo', 'mesa', 'mountain', 'icepeak', 'cavepillar', 'stalagmite', 'crystalpeak'])
/** Metres from the middle of a scene to its edge at size 1, and the sizes one may be drawn at. */
const SCENE_REACH = 2, SCENE_SIZES = [1.6, 1.45, 1.3, 1.15] as const
/** How often each way in turns up in a land. */
const WAYS_IN: Record<Biome, Partial<Record<EntranceKind, number>>> = {
  meadow: { tree: 3, burrow: 3, cave: 2, lake: 2, ship: 1, sky: 1.5, portal: .8 },
  desert: { burrow: 3, crypt: 3, cave: 2, sky: 2, ship: 1, lake: 1, portal: 1 },
  snow: { cave: 3, lake: 2.5, sky: 2, burrow: 2, ship: 1, portal: 1 },
  swamp: { tree: 3, lake: 3, burrow: 2, crypt: 1.5, ship: 1, sky: 1, portal: .8 },
  volcano: { cave: 3, lake: 2.5, burrow: 2.5, sky: 2, crypt: 1, portal: 1.2 },
  shadow: { crypt: 3, tree: 2.5, burrow: 2, sky: 2, lake: 1.5, portal: 2 },
  crystal: { cave: 3, burrow: 3, crypt: 2, sky: 1.5, lake: 2, portal: 2 },
  storm: { ship: 4, lake: 2, cave: 2, sky: 2, crypt: 1.5, portal: .8 },
}
const ORDER: EntranceKind[] = ['cave', 'lake', 'tree', 'ship', 'burrow', 'sky', 'crypt', 'portal']
/** Ways in that would turn their back to the camera, or hide the road behind a mast, on the map's near edge. */
const BACKED = new Set<EntranceKind>(['cave', 'burrow', 'tree', 'crypt', 'ship'])
const round = (v: number) => Math.round(v * 100) / 100
const hyp = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export function weighted(rng: () => number, table: [string, number][]) {
  const total = table.reduce((sum, [, w]) => sum + w, 0)
  let pick = rng() * total
  for (const [name, w] of table) if ((pick -= w) <= 0) return name
  return table[0][0]
}

/** Height of the ground: flat on the battlefield, rising into hills outside it, flat again under water. A mountainside
 * steps up from its foot line in a cliff and keeps climbing; the sea and its beaches lie flat. */
export function groundHeight(scene: Pick<SceneDef, 'relief' | 'seed' | 'flats' | 'massif' | 'sea'>, width: number, height: number, x: number, z: number) {
  const shore = scene.sea ? edgeAt(scene.sea, x) : -Infinity
  if (z < shore) return 0
  const ex = Math.max(-x, x - width, 0), ez = Math.max(-z, z - height, 0)
  const e = Math.hypot(ex, ez)
  let h = 0
  if (e >= 2.5) {
    // The side facing the camera stays low, so nothing rises between the camera and the battle.
    const side = z > height ? .25 : 1
    h = smoothstep(2.5, 16, e) * scene.relief * side
      * (.5 + .4 * noise2(x * .11, z * .11, scene.seed) + .25 * noise2(x * .37, z * .37, scene.seed + 1))
    for (const [fx, fz, fr] of scene.flats) {
      const d = Math.hypot(x - fx, z - fz)
      if (d < fr + 3.5) h *= smoothstep(fr, fr + 3.5, d)
    }
    if (scene.sea) h *= smoothstep(0, 4, z - shore)
  }
  if (scene.massif) {
    const d = edgeAt(scene.massif, x) - z
    if (d > -1.3) h += scene.massif.rise * smoothstep(-1.3, .3, d) + Math.max(0, d - .3) * .2 * (.75 + .5 * noise2(x * .2, z * .2, scene.seed + 3))
  }
  return h
}

const PLAIN: SceneStyle = { features: [], fluid: 'water', road: 'dirt', street: 'cobble' }
export function planScene(input: SceneInput, site: Site, style: SceneStyle = PLAIN): PlannedScene {
  const k = new Planner(input, site, style)
  const has = (f: Feature) => style.features.includes(f)
  // Terrain first, so the site's own pieces keep clear of it: the sea or the mountainside along the far edge,
  // the river beside a road and the town wall with its houses.
  if (has('coast')) k.coast()
  else if (has('massif')) k.massif()
  if (input.riverside) k.riverside(input.riverside)
  if (input.wall) k.townWall(input.wall)
  k.waysIn()
  site.plan(k)
  if (input.wall) k.town()
  k.walkways()
  if (site.lamps) k.lamps(site.lamps[0], site.lamps[1])
  k.groves(site.groves ?? 1)
  k.outcrops()
  if (style.look?.props) k.themeProps(style.look.props)
  if (has('skyline') || k.castle.style === 'greatgate') k.skyline()
  // A chapter's own giants always stand; a site's backdrop only replaces the far piece of the landscape's usual pair.
  k.giants(style.giants ?? site.giants, k.hasBackdrop && !style.giants)
  k.mountainside()
  k.frame()
  const wonder = input.wonder ? k.placeWonder(WONDERS[input.wonder]) : undefined
  k.placeVignettes(company(site.vignettes ?? DEFAULT_VIGNETTES[input.biome], input.biome, input.level))
  const scene = k.finish()
  if (wonder) scene.wonder = wonder
  return scene
}

function makeHeap() {
  const keys: number[] = [], vals: number[] = []
  const swap = (a: number, b: number) => {
    const k = keys[a]; keys[a] = keys[b]; keys[b] = k
    const v = vals[a]; vals[a] = vals[b]; vals[b] = v
  }
  return {
    get size() { return keys.length },
    push(key: number, val: number) {
      keys.push(key); vals.push(val)
      let i = keys.length - 1
      while (i > 0) {
        const p = (i - 1) >> 1
        if (keys[p] <= keys[i]) break
        swap(p, i); i = p
      }
    },
    pop(): [number, number] {
      const top: [number, number] = [keys[0], vals[0]]
      const lk = keys.pop()!, lv = vals.pop()!
      if (keys.length) {
        keys[0] = lk; vals[0] = lv
        let i = 0
        for (;;) {
          const l = 2 * i + 1, r = l + 1
          let m = i
          if (l < keys.length && keys[l] < keys[m]) m = l
          if (r < keys.length && keys[r] < keys[m]) m = r
          if (m === i) break
          swap(m, i); i = m
        }
      }
      return top
    },
  }
}

function segmentHit(a: Point, b: Point, c: Point, d: Point): Point | null {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z
  const den = rx * sz - rz * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / den, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return { x: a.x + rx * t, z: a.z + rz * t }
}
function insidePolygon(p: Point, poly: Point[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j]
    if ((a.z > p.z) !== (b.z > p.z) && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x) inside = !inside
  }
  return inside
}
function resample(points: Point[], step: number) {
  const out: Point[] = [points[0]]
  let carry = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const seg = Math.hypot(b.x - a.x, b.z - a.z)
    let start = 0
    while (carry + seg - start >= step) {
      start += step - carry
      const t = start / seg
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
      carry = 0
    }
    carry += seg - start
  }
  const last = points[points.length - 1]
  if (hyp(out[out.length - 1], last) > step * .3) out.push(last)
  return out
}

export class Planner {
  readonly W: number
  readonly H: number
  readonly rng: () => number
  readonly theme: Theme
  readonly biome: Biome
  decor: Decor[] = []
  pools: Pool[] = []
  rivers: River[] = []
  bridges: Bridge[] = []
  patches: Patch[] = []
  flats: [number, number, number][] = []
  vignettes: Vignette[] = []
  entrances: Entrance[] = []
  focus: (Point & { r: number }) | null = null
  readonly castle: CastleLayout
  private items: Item[] = []
  private buckets = new Map<number, Item[]>()
  private readonly nx: number
  private readonly nz: number
  private readonly x0 = -MARGIN
  private readonly z0 = -MARGIN
  /** Grid fields: distance to roads, to the stretches of routes that open later, to pads, kept clear of
   * the castle, gates and caves, overall clearance, and signed distance to water (negative inside). */
  private road: Float32Array
  private hid: Float32Array
  private pad: Float32Array
  private keep: Float32Array
  private block: Float32Array
  private wet: Float32Array
  private readonly noiseSeed: number
  /** Chapter terrain: the mountainside's foot line, the sea's shore line, the town wall and the city behind the castle. */
  private massifLine: (EdgeLine & { rise: number }) | null = null
  private seaLine: (EdgeLine & { fluid: Fluid }) | null = null
  private wallPlan: TownWall | null = null
  private cityZone: ((x: number, z: number) => boolean) | null = null
  private readonly swap: Record<string, string>

  constructor(readonly input: SceneInput, readonly site: Site, readonly style: SceneStyle = PLAIN) {
    const { width, height, biome, seed } = input
    this.W = width
    this.H = height
    this.biome = biome
    this.rng = seeded(seed ^ 0x51ce9e)
    const base = THEMES[biome], look = style.look ?? {}
    this.theme = { ...base, trees: look.trees ?? base.trees, under: look.under ?? base.under, frame: look.frame ?? base.frame,
      far: look.far ?? base.far, groves: base.groves * (look.groves ?? 1) }
    this.swap = style.swap ?? {}
    this.noiseSeed = seed % 9973
    this.nx = Math.ceil((width + 2 * MARGIN) / CELL) + 1
    this.nz = Math.ceil((height + 2 * MARGIN) / CELL) + 1
    const n = this.nx * this.nz
    this.road = new Float32Array(n).fill(BIG)
    this.hid = new Float32Array(n).fill(BIG)
    this.pad = new Float32Array(n).fill(BIG)
    this.keep = new Float32Array(n).fill(BIG)
    this.block = new Float32Array(n)
    this.wet = new Float32Array(n).fill(BIG)
    const seen = new Set<number>()
    for (const path of input.paths) for (const p of path) {
      const key = Math.round(p.x * 5) * 4096 + Math.round(p.z * 5)
      if (seen.has(key)) continue
      seen.add(key)
      this.stamp(this.road, p.x, p.z, 12)
    }
    for (const cave of input.caves) for (const p of input.paths[cave.path].slice(0, cave.join + 1)) this.stamp(this.hid, p.x, p.z, 8)
    for (const d of input.detours) for (const p of input.paths[d.alt].slice(d.from, d.altTo + 1)) this.stamp(this.hid, p.x, p.z, 8)
    for (const p of input.pads) this.stamp(this.pad, p.x, p.z, 12)
    this.castle = this.layoutCastle(style.castle ?? site.castle ?? CASTLE_RHYTHM[(input.level - 1) % 10])
    this.stamp(this.keep, input.castle.x, input.castle.z, 14, 3.8)
    this.stampCastle(this.castle)
    for (const s of input.starts) this.stamp(this.keep, s.x, s.z, 10, 2.4)
    for (const c of input.caves) this.stamp(this.keep, c.x, c.z, 10, 3.2)
    for (let i = 0; i < n; i++) this.block[i] = Math.min(this.road[i] - ROAD_HALF, this.pad[i] - PAD_RADIUS, this.keep[i])
  }

  // --------------------------------------------------------------- castle
  /** Distance from p to a rectangle centred on c, turned by rot, with half extents hw (across) and hd (front to back). */
  private rectGap(p: Point, c: Point, rot: number, hw: number, hd: number) {
    const dx = p.x - c.x, dz = p.z - c.z
    const lx = dx * Math.cos(rot) - dz * Math.sin(rot), lz = dx * Math.sin(rot) + dz * Math.cos(rot)
    return Math.hypot(Math.max(0, Math.abs(lx) - hw), Math.max(0, Math.abs(lz) - hd))
  }
  /** True when a rectangle keeps clear of pads, roads (apart from the final approach), entrances and caves. */
  private rectClear(c: Point, rot: number, hw: number, hd: number, gate: Point) {
    const { pads, paths, starts, caves } = this.input
    if (pads.some(q => this.rectGap(q, c, rot, hw, hd) < PAD_RADIUS + .3)) return false
    if ([...starts, ...caves].some(q => this.rectGap(q, c, rot, hw, hd) < 3)) return false
    for (const path of paths) for (const p of path) {
      const dg = hyp(p, gate)
      if (dg < 2.6) continue
      // Roads converging on the gate may brush the castle's front corners.
      if (this.rectGap(p, c, rot, hw, hd) < (dg < 6.5 ? ROAD_HALF - .2 : ROAD_HALF + .25)) return false
    }
    return true
  }
  /** Picks the grandest castle that fits, and for a great gate runs wall sections out to either side until they meet something. */
  private layoutCastle(wanted: CastleStyle): CastleLayout {
    const { castle } = this.input
    const rot = castle.rot
    const front = { x: Math.sin(rot), z: Math.cos(rot) }, across = { x: Math.cos(rot), z: -Math.sin(rot) }
    const gate = { x: castle.x + front.x * 1.7, z: castle.z + front.z * 1.7 }
    // A long wall only suits a gate that faces sideways; across the picture it would hide the battle.
    const sideways = Math.abs(front.x) > .7
    for (const style of CASTLE_FALLBACK[wanted]) for (const setback of style === 'keep' ? [0] : CASTLE_SETBACKS) {
      if (style === 'greatgate' && !sideways) continue
      const { hw, hd } = CASTLES[style]
      const c = castleFootprint(style, castle, setback)
      if (style !== 'keep' && !this.rectClear(c, rot, hw + .2, hd + .1, gate)) continue
      const layout: CastleLayout = { style, x: round(c.x), z: round(c.z), rot: round(rot), walls: [], towers: [] }
      if (style === 'greatgate') {
        for (const side of [-1, 1]) {
          let reach = hw
          for (let k = 0; k < 7; k++) {
            const off = hw + WALL.hw + k * 2 * WALL.hw
            const w = { x: c.x + across.x * off * side, z: c.z + across.z * off * side }
            if (w.x < -8 || w.x > this.W + 8 || w.z < -8 || w.z > this.H + 1) break
            if (!this.rectClear(w, rot, WALL.hw, WALL.hd, gate)) break
            layout.walls.push({ x: round(w.x), z: round(w.z), rot: round(rot) })
            reach = off + WALL.hw
            if (k % 2 === 1) layout.towers.push({ x: round(c.x + across.x * reach * side), z: round(c.z + across.z * reach * side) })
          }
          const end = { x: c.x + across.x * reach * side, z: c.z + across.z * reach * side }
          if (reach > hw && !layout.towers.some(t => hyp(t, end) < .5) && this.rectClear(end, rot, WALL_TOWER, WALL_TOWER, gate)) {
            layout.towers.push({ x: round(end.x), z: round(end.z) })
          }
        }
        // Without at least one wall section either side it is just a gatehouse: use a citadel instead.
        if (layout.walls.length < 2) continue
      }
      return layout
    }
    return { style: 'keep', x: castle.x, z: castle.z, rot, walls: [], towers: [] }
  }
  private stampCastle(c: CastleLayout) {
    const rect = (x: number, z: number, hw: number, hd: number, margin: number) => {
      const across = { x: Math.cos(c.rot), z: -Math.sin(c.rot) }
      const r = Math.min(hw, hd), steps = Math.max(1, Math.ceil((Math.max(hw, hd) - r) / r))
      for (let k = -steps; k <= steps; k++) {
        const t = (Math.max(hw, hd) - r) * k / steps
        const along = hw >= hd ? across : { x: -across.z, z: across.x }
        this.stamp(this.keep, x + along.x * t, z + along.z * t, 12, r + margin)
      }
    }
    const { hw, hd } = CASTLES[c.style]
    rect(c.x, c.z, hw, hd, .9)
    for (const w of c.walls) rect(w.x, w.z, WALL.hw, WALL.hd, .7)
    for (const t of c.towers) this.stamp(this.keep, t.x, t.z, 10, WALL_TOWER + .6)
  }

  // --------------------------------------------------------------- giants
  /** Giant set pieces beyond the battlefield: one behind the far edge, one beside the battlefield where there is room. */
  giants(list?: string[], skipFar = false) {
    const pair = [...(list ?? (() => {
      const [a, b] = REGION_GIANTS[this.biome]
      return this.input.level % 2 ? [a, b] : [b, a]
    })())]
    if (pair.length > 1 && GIANTS[pair[0]]?.side && !GIANTS[pair[1]]?.side) pair.reverse()
    const tint = GIANT_TINT[this.biome] ?? {}
    const sea = this.seaLine, mount = this.massifLine
    const inSea = (x: number, z: number) => !!sea && z < edgeAt(sea, x)
    // On a mountainside the giants stand up on the mountain behind the cliff, where nothing else is planned yet.
    const onMountain = (x: number, z: number, r: number) => !!mount && z < Math.min(edgeAt(mount, x - r * .5), edgeAt(mount, x), edgeAt(mount, x + r * .5)) - 1.2
    pair.forEach((model, i) => {
      const g = GIANTS[model]
      if (!g || (i === 0 && skipFar)) return
      // The far piece fills the horizon; the side piece stands on the side away from the castle.
      const scale = (i === 0 ? 1.25 : 1.05) * (model === 'volcano' ? 1.6 : 1) * (.95 + this.rng() * .15)
      const hw = g.hw * scale, hd = g.hd * scale
      let best: Point | null = null, bestScore = -Infinity
      for (let t = 0; t < 40; t++) {
        let x: number, z: number
        if (i === 0) {
          x = this.W * (.18 + this.rng() * .64)
          // Out at sea the far piece can come in as close as the shore allows; on a mountainside it stands up on the mountain.
          const edge = sea ? Math.min(0, edgeAt(sea, x - hw * .6), edgeAt(sea, x), edgeAt(sea, x + hw * .6))
            : mount ? Math.min(0, edgeAt(mount, x - hw * .6), edgeAt(mount, x), edgeAt(mount, x + hw * .6)) - 1.2 : 0
          z = edge - hd * .85 - .6 - this.rng() * 1.5
        } else {
          const left = this.input.castle.x > this.W / 2
          x = left ? -hw * .8 - .8 - this.rng() * 1.5 : this.W + hw * .8 + .8 + this.rng() * 1.5
          z = mount ? Math.min(edgeAt(mount, x - hw * .5), edgeAt(mount, x + hw * .5)) - 1.2 - hd * .7 - this.rng() * 2
            : this.H * (.05 + this.rng() * .35)
        }
        // A piece that rises out of the water stands only in the sea.
        if (g.sea && sea && !inSea(x, z + hd * .5)) continue
        const r = Math.min(hw, hd) * .8
        if (onMountain(x, z, r) ? !this.free(x, z, r, .8) || this.at(this.road, x, z) < ROAD_HALF + r
          : !this.can(x, z, r, { gap: .2, padGap: .5, spacing: .8, wet: inSea(x, z) })) continue
        const score = -Math.abs(x - this.W / 2) * (i === 0 ? .05 : 0) - z * .02 + this.rng() * .5
        if (score > bestScore) { best = { x, z }; bestScore = score }
      }
      if (!best) return
      const y = inSea(best.x, best.z) ? (g.sea ? 0 : -.35 * scale) : this.heightAt(best.x, best.z) - .35 * scale
      this.add(model, best.x, best.z, { scale, rot: (this.rng() - .5) * .5, r: Math.min(hw, hd) * .9, kind: 'land', tint: tint[model],
        joints: g.joints, y })
    })
  }

  // ------------------------------------------------------ chapter terrain
  private seaPools = new WeakSet<Pool>()
  /** The far edge opens onto the sea or a great lake: the shore comes as close as roads and pads allow, with beaches, a pier and boats. */
  coast() {
    const fluid = this.style.fluid
    const line = this.edgeLine((x, z) => this.at(this.road, x, z) - ROAD_HALF < 1.8 || this.at(this.pad, x, z) - PAD_RADIUS < 1.5
      || this.at(this.keep, x, z) < 1.3 || this.at(this.hid, x, z) - ROAD_HALF < 1.6 || this.at(this.wet, x, z) < 1.5,
      -8, x => (x < 0 || x > this.W ? this.H * .28 : this.H * .38))
    const sea = { ...line, fluid }
    this.seaLine = sea
    for (let j = 0; j < this.nz; j++) {
      const z = this.z0 + j * CELL
      for (let i = 0; i < this.nx; i++) {
        const d = z - edgeAt(sea, this.x0 + i * CELL), k = j * this.nx + i
        if (d < this.wet[k]) this.wet[k] = d
      }
    }
    const sand: PatchKind = fluid === 'swamp' ? 'moss' : 'sand'
    for (let x = -8; x <= this.W + 8; x += 4) {
      const z = edgeAt(sea, x), s = (edgeAt(sea, x + 1) - edgeAt(sea, x - 1)) / 2
      if (z > this.H - 2) continue
      this.patch(sand, x + (this.rng() - .5), z + 1, 2.7 + this.rng() * .8, 1.2 + this.rng() * .4, Math.atan2(-s, 1))
    }
    const bay = this.seaPool()
    this.piers(bay, 1)
    this.boats(bay, 2)
  }
  /** The sea as a pool, for recipes that want a bay: its shore inside the battlefield and its middle out on the water. */
  private seaPool(): Pool {
    const sea = this.seaLine!
    const points: Point[] = []
    for (let x = 3; x <= this.W - 3; x += 1.5) points.push({ x: round(x), z: round(edgeAt(sea, x)) })
    const cx = this.W / 2
    const pool: Pool = { fluid: sea.fluid, x: round(cx), z: round(edgeAt(sea, cx) - 4.5), points }
    this.seaPools.add(pool)
    return pool
  }
  /** Unit vector from the water towards the land at a point on a shore. */
  private landward(pool: Pool, p: Point): Point {
    if (this.seaLine && this.seaPools.has(pool)) {
      const s = (edgeAt(this.seaLine, p.x + 1) - edgeAt(this.seaLine, p.x - 1)) / 2, l = Math.hypot(s, 1)
      return { x: -s / l, z: 1 / l }
    }
    const dx = p.x - pool.x, dz = p.z - pool.z, l = Math.hypot(dx, dz) || 1
    return { x: dx / l, z: dz / l }
  }
  /** The far edge rises into a mountainside: its foot comes as close as roads and pads allow, a cliff runs along the foot,
   * and trees and crags grow on top. Roads that pass right beneath it get plank walkways (see walkways). */
  massif() {
    const rise = 3.3
    const line = this.edgeLine((x, z) => this.at(this.road, x, z) - ROAD_HALF < 1.6 || this.at(this.pad, x, z) - PAD_RADIUS < 1.2
      || this.at(this.keep, x, z) < 1.1 || this.at(this.wet, x, z) < 1.3 || this.at(this.hid, x, z) - ROAD_HALF < 1.4,
      -6, x => (x < 0 || x > this.W ? this.H * .24 : this.H * .42))
    const foot = (x: number) => edgeAt(line, x)
    this.massifLine = { ...line, rise }
    this.reserve((x, z) => { if (z < -1.5) return null; const d = z - foot(x) - 1; return d < 6 ? d : null })
    // Cliff faces along the foot, each turned to follow it.
    const pts: Point[] = []
    for (let x = -13; x <= this.W + 13; x += .5) pts.push({ x, z: foot(x) })
    let acc = 2.5
    for (let i = 1; i < pts.length; i++) {
      acc += hyp(pts[i], pts[i - 1])
      if (acc < 3.6) continue
      const a = pts[Math.max(0, i - 3)], b = pts[Math.min(pts.length - 1, i + 3)], l = hyp(a, b) || 1
      const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
      const sc = 1 + this.rng() * .15
      const cx = pts[i].x + nx * .4, cz = pts[i].z + nz * .4
      if (cz > this.H - 1.5) continue
      const span = [-1.8, 0, 1.8].map(t => ({ x: cx + nz * t * sc, z: cz - nx * t * sc }))
      if (span.some(p => this.at(this.road, p.x, p.z) < ROAD_HALF + .9 || this.at(this.pad, p.x, p.z) < PAD_RADIUS + .7)) continue
      acc = 0
      this.add('cliff', cx, cz, { scale: sc, rot: Math.atan2(nx, nz), y: this.heightAt(cx, cz, false) - .05, kind: 'land', r: 1.6 * sc })
    }
  }
  /** Trees on the mountainside inside the battlefield: a fringe along the top of the cliff, thinning further up.
   * Planted after the giants so a peak on the mountain keeps its ground. */
  mountainside() {
    const line = this.massifLine
    if (!line) return
    for (let x = -1.5; x <= this.W + 1.5; x += 1.6) for (let z = -1.5; z < this.H * .44; z += 1.6) {
      const px = x + (this.rng() - .5) * 1.2, pz = z + (this.rng() - .5) * 1.2
      const d = edgeAt(line, px) - pz
      if (d < 1.2 || this.rng() > (d < 3.5 ? .85 : .6)) continue
      const model = this.zoned(this.theme.frame, px, pz), sc = .9 + this.rng() * .4
      if (!this.free(px, pz, (SIZE[model] ?? .7) * sc * .75, .8)) continue
      this.add(model, px, pz, { scale: sc, kind: 'frame' })
    }
  }
  /** A waterfall spilling down the mountainside's cliff into a pool at its foot. */
  private mountainFalls(fluid: Fluid): Spot | null {
    const line = this.massifLine!
    const foot = (x: number) => edgeAt(line, x)
    let best: Point | null = null, bestScore = -Infinity
    for (let x = 4; x <= this.W - 4; x += .5) {
      const z = foot(x) + .7
      if (z < -1 || z > this.H * .5) continue
      if (this.at(this.road, x, z + 2.4) < ROAD_HALF + 2.2 || this.at(this.pad, x, z + 2.4) < PAD_RADIUS + 2) continue
      const s = -Math.abs(x - this.W / 2) * .05 + z * .05 + this.rng() * .3
      if (s > bestScore) { bestScore = s; best = { x, z } }
    }
    if (!best) return null
    const b = best
    // The cliff behind it gives way to the falls.
    const doomed: Item[] = []
    this.near(b.x, b.z, 5, item => { if (item.i >= 0 && this.decor[item.i].model === 'cliff' && hyp(item, b) < 2.8) doomed.push(item) })
    for (const item of doomed) this.removeItem(item)
    const s = (foot(b.x + 1) - foot(b.x - 1)) / 2, rot = Math.atan2(-s, 1)
    this.add('falls', b.x, b.z, { rot, r: 2.1, kind: 'land', y: 0 })
    this.lake(fluid, { r: [1.4, 2.6], near: { x: b.x - s * 2.4, z: b.z + 2.4 }, dist: 0 })
    if (!this.focus) this.focus = { x: round(b.x), z: round(b.z), r: 2.1 }
    return { x: b.x, z: b.z, r: 2.1, rot }
  }
  /** Plank walkways along roads that run right beneath the mountainside, the railing on the open side. */
  walkways() {
    const line = this.massifLine
    if (!line) return
    const { paths, lanes, castle, starts } = this.input
    const laid: Point[] = []
    for (let r = 0; r < lanes; r++) {
      const road = paths[r]
      let run: (Point & { rot: number })[] = []
      const flush = () => {
        // The deck sits a little above the road surface, which is drawn with a depth offset.
        if (run.length >= 3) for (const p of run) { this.add('plankway', p.x, p.z, { rot: p.rot, y: .1, solid: false }); laid.push(p) }
        run = []
      }
      for (let i = 3; i < road.length - 3; i += 5) {
        const p = road[i], a = road[i - 3], b = road[i + 3], l = hyp(a, b) || 1
        const dx = (b.x - a.x) / l, dz = (b.z - a.z) / l
        const under = Math.abs(dx) > .55 && p.z - edgeAt(line, p.x) < ROAD_HALF + 2.8 && hyp(p, castle) > 6 && starts.every(s => hyp(s, p) > 2)
          && !this.bridges.some(br => hyp(br, p) < br.length / 2 + 1.6) && !laid.some(q => hyp(q, p) < 1.6)
        if (!under) { flush(); continue }
        // The deck's length runs along the road; its railing (local +x) faces away from the mountain.
        run.push({ x: p.x, z: p.z, rot: dx < 0 ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz) })
      }
      flush()
    }
  }
  /** The river planned with the roads: it runs beside one road, passes under bridges where it crosses others and ends in ponds. */
  riverside(plan: RiversidePlan) {
    const fluid = this.style.fluid
    const points = plan.points.map(p => ({ x: round(p.x), z: round(p.z) }))
    const bridges = this.riverOk(points, plan.half)
    if (!bridges) { Planner.debug?.push('riverside'); return null }
    const river: River = { fluid, half: plan.half, points }
    this.rivers.push(river)
    for (const b of bridges) {
      this.bridges.push({ x: round(b.x), z: round(b.z), rot: round(b.rot), length: round(b.length), river: this.rivers.length - 1 })
      this.addItem({ x: b.x, z: b.z, r: b.length / 2 + .3, kind: 'feature', i: -1 })
    }
    this.markRiver(river)
    for (const c of plan.ponds) {
      const n = 26, ph = this.rng() * 6.28
      const pts = Array.from({ length: n }, (_, i) => {
        const a = i / n * Math.PI * 2, r = c.r * (.88 + .12 * Math.sin(3 * a + ph))
        return { x: round(c.x + Math.sin(a) * r), z: round(c.z + Math.cos(a) * r) }
      })
      const pool: Pool = { fluid, x: round(c.x), z: round(c.z), points: pts }
      this.pools.push(pool)
      this.markPool(pool)
    }
    return river
  }
  /** The town wall planned with the roads: gatehouses where roads pass, breaches where later routes will, wall and towers between. */
  townWall(wall: TownWall) {
    this.wallPlan = wall
    const { x: cx, z: cz, r: R } = wall
    // Nothing else stands on the ring, and no river cuts through it.
    this.reserve((x, z) => { const d = Math.abs(Math.hypot(x - cx, z - cz) - R) - 1.1; return d < 4 ? d : null })
    const inView = (x: number, z: number) => x > -5 && x < this.W + 5 && z > -5 && z < this.H - .8
    // A gateway shared by roads side by side is an opening between two towers; the joint loop below stands those towers.
    const gates = wall.gates.map(g => ({ g, at: Math.atan2(g.x - cx, g.z - cz), gap: (g.span ? g.span + .9 : g.breach ? 2.1 : 3.4) / R }))
    for (const { g } of gates) if (!g.span) this.add(g.breach ? 'wallbreach' : 'gatehouse', g.x, g.z, { rot: g.rot, y: 0, kind: 'land', r: g.breach ? 2 : 3.1 })
    gates.sort((a, b) => a.at - b.at)
    for (let k = 0; k < gates.length; k++) {
      const a = gates[k], b = gates[(k + 1) % gates.length]
      const a0 = a.at + a.gap, a1 = (k + 1 < gates.length ? b.at : b.at + Math.PI * 2) - b.gap
      if ((a1 - a0) * R < 1.5) continue
      const n = Math.max(1, Math.round((a1 - a0) * R / 4)), da = (a1 - a0) / n
      for (let s = 0; s <= n; s++) {
        const at = a0 + s * da
        const tx = cx + Math.sin(at) * R, tz = cz + Math.cos(at) * R
        if (inView(tx, tz) && this.wallClear(tx, tz, .9)) this.add('citywalltower', tx, tz, { rot: at, kind: 'feature', r: .9 })
        if (s === n) break
        // Sections face outwards; their length follows the ring.
        const am = at + da / 2, x = cx + Math.sin(am) * R, z = cz + Math.cos(am) * R
        if (!inView(x, z)) continue
        if ([-1.7, 0, 1.7].every(t => this.wallClear(x + Math.cos(am) * t, z - Math.sin(am) * t, .55))) {
          this.add('citywall', x, z, { rot: am, kind: 'feature', r: 2 })
        }
      }
    }
  }
  private wallClear(x: number, z: number, r: number) {
    const p = { x, z }
    if (this.at(this.road, x, z) < ROAD_HALF + r + .1 || this.at(this.pad, x, z) < PAD_RADIUS + r + .15 || this.at(this.wet, x, z) < r + .1) return false
    const c = this.castle, { hw, hd } = CASTLES[c.style]
    if (this.rectGap(p, c, c.rot, hw, hd) < r + .5) return false
    if (c.walls.some(w => this.rectGap(p, w, w.rot, WALL.hw, WALL.hd) < r + .3) || c.towers.some(t => hyp(t, p) < WALL_TOWER + r + .2)) return false
    return [...this.input.starts, ...this.input.caves].every(e => hyp(e, p) > r + 2.5)
  }
  /** Houses inside the town wall, lining the streets, with a bell tower and a fountain square. */
  town() {
    const w = this.wallPlan
    if (!w) return
    const inner = (x: number, z: number) => { const d = Math.hypot(x - w.x, z - w.z); return d < w.r - 2.4 && d > 5 }
    const civic = (model: string, plaza: boolean) => {
      const r = SIZE[model] ?? 1
      const p = this.findSpot(r + (plaza ? 1 : 0), (x, z) => (inner(x, z) ? Math.min(this.at(this.block, x, z), 5) * .3 : -99),
        { gap: .5, padGap: .6, step: 1.5 })
      if (!p || !inner(p.x, p.z)) return
      this.add(model, p.x, p.z, { rot: this.faceRoad(p.x, p.z), kind: 'land' })
      if (plaza) this.patch('paving', p.x, p.z, r + 1.3, r + 1.1, this.rng() * Math.PI)
    }
    civic('belltower', false)
    civic('fountain', true)
    const want = Math.round(Math.min(14, Math.max(5, w.r * .65)))
    const mix: [string, number][] = [['townhouse', 5], ['rowhouse', 3], ['citytower', 1]]
    for (let placed = 0, tries = 0; placed < want && tries < want * 3; tries++) {
      const model = weighted(this.rng, mix), r = SIZE[model] ?? 1.2
      // Houses line the streets.
      const p = this.findSpot(r, (x, z) => (inner(x, z) ? -Math.abs(this.at(this.road, x, z) - ROAD_HALF - r - .8) * .6 : -99),
        { gap: .3, padGap: .4, step: 1.5 })
      if (!p || !inner(p.x, p.z)) break
      this.add(model, p.x, p.z, { rot: this.faceRoad(p.x, p.z), kind: 'feature', scale: .92 + this.rng() * .16 })
      placed++
    }
  }
  /** City streets behind the castle in place of forest: low houses first, towers and a cathedral further back. */
  skyline() {
    const c = this.castle
    const { hd } = CASTLES[c.style]
    const front = { x: Math.sin(c.rot), z: Math.cos(c.rot) }, across = { x: Math.cos(c.rot), z: -Math.sin(c.rot) }
    const local = (x: number, z: number) => {
      const dx = x - c.x, dz = z - c.z
      return { u: -(dx * front.x + dz * front.z), v: dx * across.x + dz * across.z }
    }
    this.cityZone = (x, z) => { const { u, v } = local(x, z); return u > hd - .5 && u < 24 && Math.abs(v) < 19 - u * .2 }
    let cathedral = false, placed = 0
    for (let u = hd + 1.8; u < 22 && placed < 40; u += 2.5) for (let v = -17; v <= 17; v += 2.7) {
      const ju = u + (this.rng() - .5) * .6, jv = v + (this.rng() - .5) * .8
      const x = c.x - front.x * ju + across.x * jv, z = c.z - front.z * ju + across.z * jv
      if (z > this.H - .6 || !this.cityZone(x, z)) continue
      const deep = u - hd
      let model = deep < 5 ? weighted(this.rng, [['townhouse', 3], ['rowhouse', 2]])
        : deep < 11 ? weighted(this.rng, [['rowhouse', 3], ['townhouse', 2], ['citytower', 1]])
        : weighted(this.rng, [['citytower', 2], ['belltower', 1], ['rowhouse', 2]])
      if (!cathedral && deep > 7 && Math.abs(v) < 7) model = 'cathedral'
      const sc = .95 + this.rng() * .15
      if (!this.can(x, z, (SIZE[model] ?? 1.2) * sc * .85, { gap: .2, padGap: .3, spacing: .8 })) continue
      if (model === 'cathedral') cathedral = true
      this.add(model, x, z, { rot: c.rot + (this.rng() - .5) * .25, kind: 'feature', scale: sc })
      placed++
    }
  }
  /** The chapter's own props, in small clusters where they belong: reeds and coral at the water, huts near the shore, shrines by the road. */
  themeProps(list: [string, number][]) {
    const grouped = new Set(['reeds', 'coral', 'eggs', 'palm'])
    for (const [model, count] of list) {
      const wet = model === 'coral', r = SIZE[model] ?? .8
      for (let placed = 0, tries = 0; placed < count && tries < count * 2; tries++) {
        const p = this.findSpot(r, (x, z) => this.propScore(model, x, z), { gap: .35, padGap: .5, step: 1.5, wet, inside: true })
        if (!p || this.propScore(model, p.x, p.z) < -30) break
        const group = grouped.has(model) ? Math.min(count - placed, 2 + Math.floor(this.rng() * 2)) : 1
        for (let g = 0, t = 0; g < group && t < 12; t++) {
          const a = this.rng() * Math.PI * 2, d = g ? .8 + this.rng() * 1.1 : 0
          const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, sc = .85 + this.rng() * .3
          if (g && (!this.can(x, z, r * sc, { gap: .3, padGap: .4, wet, spacing: .8 }) || this.propScore(model, x, z) < -30)) continue
          const rot = model === 'shrine' || model === 'palmhut' || model === 'hive' ? this.faceRoad(x, z) : this.rng() * Math.PI * 2
          this.add(model, x, z, { scale: sc, rot, y: wet ? -.15 : undefined, kind: 'feature' })
          g++
          placed++
        }
      }
    }
  }
  private propScore(model: string, x: number, z: number) {
    const wet = this.at(this.wet, x, z), block = this.at(this.block, x, z)
    if (model === 'reeds') return wet > 4 ? -99 : -Math.abs(wet - .7) * 2
    if (model === 'coral') return wet > -.25 || wet < -2.2 ? -99 : -Math.abs(wet + .9) * 2
    if (model === 'palmhut') return -Math.min(Math.abs(wet - 2.6), 6) * .5 - Math.abs(block - 2.2) * .3
    if (model === 'shrine') return -Math.abs(block - 1) * .8
    return Math.min(block, 5) * .25 - (this.focus ? Math.max(0, 5 - hyp({ x, z }, this.focus)) : 0)
  }

  // --------------------------------------------------------------- fields
  private stamp(field: Float32Array, px: number, pz: number, radius: number, offset = 0) {
    const i0 = Math.max(0, Math.floor((px - radius - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.ceil((px + radius - this.x0) / CELL))
    const j0 = Math.max(0, Math.floor((pz - radius - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.ceil((pz + radius - this.z0) / CELL))
    for (let j = j0; j <= j1; j++) {
      const dz = this.z0 + j * CELL - pz
      for (let i = i0; i <= i1; i++) {
        const dx = this.x0 + i * CELL - px
        const d = Math.sqrt(dx * dx + dz * dz) - offset
        const k = j * this.nx + i
        if (d < field[k]) field[k] = d
      }
    }
  }
  private at(field: Float32Array, x: number, z: number) {
    const fx = (x - this.x0) / CELL, fz = (z - this.z0) / CELL
    if (fx < 0 || fz < 0 || fx >= this.nx - 1 || fz >= this.nz - 1) return BIG
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j, k = j * this.nx + i
    const a = field[k], b = field[k + 1], c = field[k + this.nx], d = field[k + this.nx + 1]
    return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz
  }
  clearance(x: number, z: number) { return this.at(this.block, x, z) }
  water(x: number, z: number) { return this.at(this.wet, x, z) }
  heightAt(x: number, z: number, terrain = true) {
    return groundHeight({ relief: this.theme.relief, seed: this.noiseSeed, flats: this.flats,
      massif: terrain ? this.massifLine ?? undefined : undefined, sea: this.seaLine ?? undefined }, this.W, this.H, x, z)
  }
  /** Marks ground the site's pieces must leave alone; v gives a signed clearance, negative inside, or null where it does not reach. */
  private reserve(v: (x: number, z: number) => number | null) {
    for (let j = 0; j < this.nz; j++) {
      const z = this.z0 + j * CELL
      for (let i = 0; i < this.nx; i++) {
        const d = v(this.x0 + i * CELL, z)
        if (d === null) continue
        const k = j * this.nx + i
        if (d < this.keep[k]) this.keep[k] = d
        if (d < this.block[k]) this.block[k] = d
      }
    }
  }
  /** A line along the far edge: from a start depth it reaches towards the camera until stop() or the cap, then is smoothed
   * without ever passing its limit. */
  private edgeLine(stop: (x: number, z: number) => boolean, from: number, cap: (x: number) => number): EdgeLine {
    const x0 = -14, step = 1, n = Math.round((this.W + 28) / step) + 1
    const lim: number[] = []
    for (let i = 0; i < n; i++) {
      const x = x0 + i * step, top = cap(x)
      let z = from
      while (z < top && !stop(x, z)) z += .25
      lim.push(z - .25)
    }
    let f = lim.map((_, i) => Math.min(...lim.slice(Math.max(0, i - 2), i + 3)))
    for (let pass = 0; pass < 3; pass++) {
      const avg = f.map((_, i) => { const w = f.slice(Math.max(0, i - 2), i + 3); return w.reduce((a, b) => a + b, 0) / w.length })
      f = avg.map((v, i) => Math.min(v, lim[i]))
    }
    return { x0, step, z: f.map(round) }
  }
  /** The fluid the site asks for, or the chapter's own in its place. */
  private fluid(f: Fluid): Fluid { return (this.swap[f] as Fluid | undefined) ?? f }

  // ------------------------------------------------------------ occupancy
  private bucketKey(x: number, z: number) { return (Math.floor(x / 4) + 64) * 512 + Math.floor(z / 4) + 64 }
  private addItem(item: Item) {
    this.items.push(item)
    const key = this.bucketKey(item.x, item.z)
    const list = this.buckets.get(key)
    if (list) list.push(item)
    else this.buckets.set(key, [item])
  }
  private removeItem(item: Item) {
    this.items.splice(this.items.indexOf(item), 1)
    const list = this.buckets.get(this.bucketKey(item.x, item.z))
    if (list) list.splice(list.indexOf(item), 1)
    this.decor[item.i].model = ''
  }
  private near(x: number, z: number, reach: number, visit: (item: Item) => boolean | void) {
    const span = Math.ceil(reach / 4)
    const bx = Math.floor(x / 4) + 64, bz = Math.floor(z / 4) + 64
    for (let i = bx - span; i <= bx + span; i++) for (let j = bz - span; j <= bz + span; j++) {
      const list = this.buckets.get(i * 512 + j)
      if (list) for (const item of list) if (visit(item) === false) return false
    }
    return true
  }
  free(x: number, z: number, r: number, spacing = 1) {
    return this.near(x, z, r + 4.5, item => Math.hypot(item.x - x, item.z - z) >= (r + item.r) * spacing)
  }
  can(x: number, z: number, r: number, o: Fit = {}) {
    if (o.inside && (x < r * .5 || x > this.W - r * .5 || z < r * .5 || z > this.H - r * .5)) return false
    if (this.at(this.block, x, z) < r + (o.gap ?? .25)) return false
    if (this.at(this.pad, x, z) < PAD_RADIUS + r + (o.padGap ?? .5)) return false
    if (!o.wet && this.at(this.wet, x, z) < r + (o.shore ?? .35)) return false
    return this.free(x, z, r, o.spacing ?? 1)
  }

  /** Records one prop; returns its index in decor. */
  add(model: string, x: number, z: number, o: Add = {}): number {
    model = this.swap[model] ?? model
    const scale = o.scale ?? 1
    const d: Decor = { model, x: round(x), z: round(z), rot: round(o.rot ?? this.rng() * Math.PI * 2), scale: round(scale) }
    const tint = o.tint ?? this.theme.tint[model] ?? (model === 'cliff' ? this.theme.tint.crag : undefined)
    if (tint) d.tint = tint
    const joints = o.joints ?? (model === 'crag' && this.theme.caps ? ['cap'] : model === 'throne' ? ['trim'] : model === 'falls' ? ['water'] : undefined)
    if (joints?.length) d.joints = joints
    const y = o.y ?? this.heightAt(x, z)
    if (Math.abs(y) > .005) d.y = round(y)
    if (o.tilt) d.tilt = round(o.tilt)
    this.decor.push(d)
    const i = this.decor.length - 1
    if (o.solid !== false) this.addItem({ x, z, r: o.r ?? (SIZE[model] ?? .6) * scale, kind: o.kind ?? 'feature', i })
    return i
  }
  patch(kind: PatchKind, x: number, z: number, rx: number, rz: number, rot = 0, box = false) {
    const p: Patch = { kind, x: round(x), z: round(z), rx: round(rx), rz: round(rz), rot: round(rot) }
    if (box) p.box = true
    this.patches.push(p)
  }

  // ---------------------------------------------------------------- spots
  /** The best open spot of radius r inside the battlefield. */
  findSpot(r: number, score: (x: number, z: number) => number, o: Fit & { step?: number; region?: [number, number, number, number] } = {}) {
    const step = o.step ?? 1
    const [xa, za, xb, zb] = o.region ?? [Math.min(r, 3), Math.min(r, 3), this.W - Math.min(r, 3), this.H - Math.min(r, 3)]
    let best: Point | null = null, bestScore = -Infinity
    for (let x = xa; x <= xb; x += step) for (let z = za; z <= zb; z += step) {
      const px = x + (this.rng() - .5) * step * .6, pz = z + (this.rng() - .5) * step * .6
      if (!this.can(px, pz, r, o)) continue
      const s = score(px, pz) + this.rng() * .4
      if (s > bestScore) { bestScore = s; best = { x: px, z: pz } }
    }
    return best
  }
  /** Fronts turn towards the nearest road, but never away from the camera. */
  faceRoad(x: number, z: number) {
    let best = Infinity, bx = 0, bz = 1
    for (const path of this.input.paths.slice(0, this.input.lanes)) for (let i = 0; i < path.length; i += 2) {
      const d = (path[i].x - x) ** 2 + (path[i].z - z) ** 2
      if (d < best) { best = d; bx = path[i].x - x; bz = path[i].z - z }
    }
    return Math.max(-1.1, Math.min(1.1, Math.atan2(bx, bz))) + (this.rng() - .5) * .2
  }
  private nearestRoad(x: number, z: number) {
    let best = Infinity, p = { x, z }, dir = { x: 1, z: 0 }
    for (const path of this.input.paths.slice(0, this.input.lanes)) for (let i = 1; i < path.length - 1; i++) {
      const d = (path[i].x - x) ** 2 + (path[i].z - z) ** 2
      if (d < best) {
        best = d
        p = path[i]
        const l = Math.hypot(path[i + 1].x - path[i - 1].x, path[i + 1].z - path[i - 1].z) || 1
        dir = { x: (path[i + 1].x - path[i - 1].x) / l, z: (path[i + 1].z - path[i - 1].z) / l }
      }
    }
    return { p, dir, d: Math.sqrt(best) }
  }
  private landScore(x: number, z: number, r: number, o: Landmark) {
    let s = Math.min(this.at(this.block, x, z) - r, 4) * .35
    // Tall pieces stay out of the strip nearest the camera, and clear of the far edge.
    s -= Math.max(0, z - this.H * .64) * .3 + Math.max(0, 3.5 - z) * .4
    if (o.near) s -= Math.abs(hyp({ x, z }, o.near) - (o.dist ?? r + 4)) * .6
    if (o.shore) s -= Math.max(0, this.at(this.wet, x, z) - r - .3) * 1.6
    if (o.center) s -= Math.abs(x - this.W / 2) * .07 + Math.abs(z - this.H * .45) * .07
    if (o.score) s += o.score(x, z)
    return s
  }
  /** Places the piece the level is named after, in the best open ground for it. */
  landmark(model: string, o: Landmark = {}): Spot | null {
    for (const shrink of [1, .86, .74]) {
      const scale = (o.scale ?? 1) * shrink
      const r = (o.r ?? SIZE[model] ?? 1.5) * scale
      const room = Math.max(r, (o.room ?? 0) * shrink)
      const p = this.findSpot(room, (x, z) => this.landScore(x, z, room, o), { gap: o.gap ?? .45, padGap: o.padGap ?? .7, shore: o.shore ? .25 : .7 })
      if (!p) continue
      const rot = o.rot ?? this.faceRoad(p.x, p.z)
      this.add(model, p.x, p.z, { scale, rot, r, kind: 'land', tint: o.tint, joints: o.joints, tilt: o.tilt, y: o.y })
      if (o.plaza !== null) {
        const pr = room + (o.plazaR ?? 1)
        this.patch(o.plaza ?? this.theme.ground, p.x, p.z, pr, pr * (.78 + this.rng() * .2), this.rng() * Math.PI)
      }
      if (!this.focus) this.focus = { x: round(p.x), z: round(p.z), r: round(room) }
      return { x: p.x, z: p.z, r: room, rot }
    }
    return null
  }
  /** Props in a ring around a spot. */
  around(s: Spot | null, list: [string, number, number?][], o: Ring = {}) {
    if (!s) return 0
    const r0 = o.r0 ?? s.r + .6, r1 = o.r1 ?? s.r + 4.5
    let placed = 0
    for (const [model, count, scale = 1] of list) {
      for (let c = 0, tries = 0; c < count && tries < count * 50; tries++) {
        const a = this.rng() * Math.PI * 2, d = r0 + this.rng() * (r1 - r0)
        const x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d
        const sc = scale * (.9 + this.rng() * .2)
        const r = (SIZE[model] ?? .6) * sc
        if (!this.can(x, z, r, { gap: .3, ...o })) continue
        const face = o.face ?? 'random'
        const rot = face === 'in' ? Math.atan2(s.x - x, s.z - z) : face === 'out' ? Math.atan2(x - s.x, z - s.z)
          : face === 'camera' ? (this.rng() - .5) * .8 : this.rng() * Math.PI * 2
        this.add(model, x, z, { scale: sc, rot, kind: 'feature' })
        c++
        placed++
      }
    }
    return placed
  }
  /** Loose clusters of one model in open ground. */
  clusters(model: string, count: number, size: number, scale: [number, number] = [.85, 1.2], o: Fit = {}) {
    for (let k = 0; k < count; k++) {
      const c = this.findSpot(1.4, (x, z) => -Math.abs(this.at(this.block, x, z) - 3) * .3 + (this.focus ? -Math.max(0, 6 - hyp({ x, z }, this.focus)) : 0),
        { gap: .3, step: 2 })
      if (!c) return
      this.around({ x: c.x, z: c.z, r: 0, rot: 0 }, [[model, size, (scale[0] + scale[1]) / 2]], { r0: 0, r1: 1.2 + size * .45, spacing: .8, ...o })
    }
  }
  scatter(model: string, count: number, c: Point, radius: number, scale: [number, number] = [.85, 1.15], o: Fit = {}) {
    let placed = 0
    for (let tries = 0; placed < count && tries < count * 40; tries++) {
      const a = this.rng() * Math.PI * 2, d = Math.sqrt(this.rng()) * radius
      const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d
      const sc = scale[0] + this.rng() * (scale[1] - scale[0])
      if (!this.can(x, z, (SIZE[model] ?? .6) * sc, { gap: .3, ...o })) continue
      this.add(model, x, z, { scale: sc })
      placed++
    }
    return placed
  }
  /** One huge piece on the far horizon, such as a volcano. */
  hasBackdrop = false
  backdrop(model: string, scale: [number, number]): Spot | null {
    this.hasBackdrop = true
    const sc = scale[0] + this.rng() * (scale[1] - scale[0])
    const r = (SIZE[model] ?? 3) * sc
    const aim = this.W * (.3 + this.rng() * .4)
    const p = this.findSpot(r * .6, x => -Math.abs(x - aim) * .03, { region: [r * .5, -10 - r * .25, this.W - r * .5, -7 - r * .2], step: 1.5, gap: .3, padGap: 0 })
    if (!p) return null
    this.add(model, p.x, p.z, { scale: sc, rot: (this.rng() - .5) * .6, r: r * .6, kind: 'land' })
    return { x: p.x, z: p.z, r, rot: 0 }
  }
  /** Big pieces lining the inside edges of the battlefield, like gorge walls. */
  cliffs(count: number, model = 'crag', scale: [number, number] = [1.05, 1.5]) {
    let placed = 0
    for (let tries = 0; placed < count && tries < count * 30; tries++) {
      const side = Math.floor(this.rng() * 3)
      const t = this.rng(), inset = .6 + this.rng() * 2.6
      const [x, z] = side === 0 ? [t * this.W, inset] : side === 1 ? [inset, t * this.H * .9] : [this.W - inset, t * this.H * .9]
      const sc = scale[0] + this.rng() * (scale[1] - scale[0])
      const r = (SIZE[model] ?? 1.7) * sc
      if (!this.can(x, z, r * .85, { gap: .3, spacing: .85 })) continue
      // Long faces run along the edge.
      const rot = (side === 0 ? 0 : Math.PI / 2) + (this.rng() - .5) * .6
      this.add(model, x, z, { scale: sc, rot, kind: 'feature', r: r * .85 })
      placed++
    }
    return placed
  }
  patches2(kind: PatchKind, count: number, size: [number, number]) {
    for (let k = 0; k < count; k++) {
      const c = this.findSpot(1, () => this.rng() * 3, { gap: .2, step: 3, padGap: -PAD_RADIUS })
      if (!c) return
      const r = size[0] + this.rng() * (size[1] - size[0])
      this.patch(kind, c.x, c.z, r, r * (.6 + this.rng() * .35), this.rng() * Math.PI)
    }
  }

  // ---------------------------------------------------------------- water
  private markPool(pool: Pool) {
    let xa = Infinity, xb = -Infinity, za = Infinity, zb = -Infinity
    for (const p of pool.points) { xa = Math.min(xa, p.x); xb = Math.max(xb, p.x); za = Math.min(za, p.z); zb = Math.max(zb, p.z) }
    const pad = 7
    const i0 = Math.max(0, Math.floor((xa - pad - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.ceil((xb + pad - this.x0) / CELL))
    const j0 = Math.max(0, Math.floor((za - pad - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.ceil((zb + pad - this.z0) / CELL))
    const pts = pool.points
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const p = { x: this.x0 + i * CELL, z: this.z0 + j * CELL }
      let d = Infinity
      for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) d = Math.min(d, distanceToSegment(p, pts[b], pts[a]))
      if (insidePolygon(p, pts)) d = -d
      const k = j * this.nx + i
      if (d < this.wet[k]) this.wet[k] = d
    }
    let r = 0
    for (const p of pts) r = Math.max(r, hyp(p, pool))
    this.flats.push([round(pool.x), round(pool.z), round(r + 1)])
  }
  private markRiver(river: River) {
    for (const p of river.points) this.stamp(this.wet, p.x, p.z, river.half + 7, river.half)
    for (let i = 0; i < river.points.length; i += 3) this.flats.push([round(river.points[i].x), round(river.points[i].z), round(river.half + 1.2)])
  }
  /** A lake or pond in open ground; a bay straddles the edge of the battlefield. */
  lake(fluid: Fluid, o: { r?: [number, number]; bay?: boolean; near?: Point | null; dist?: number; center?: boolean; margin?: number } = {}): Pool | null {
    // On a coast the bay is the sea itself.
    if (o.bay && this.seaLine) return this.seaPool()
    fluid = this.fluid(fluid)
    const [rmin, rmax] = o.r ?? [2.5, 6]
    const margin = o.margin ?? .7
    let best: { x: number; z: number; R: number } | null = null, bestScore = -Infinity
    const xa = o.bay ? -5 : 2, xb = o.bay ? this.W + 5 : this.W - 2, za = o.bay ? -5 : 2, zb = o.bay ? this.H + 2 : this.H - 2
    for (let x = xa; x <= xb; x += 1) for (let z = za; z <= zb; z += 1) {
      const px = x + (this.rng() - .5) * .6, pz = z + (this.rng() - .5) * .6
      const ex = Math.max(-px, px - this.W, 0), ez = Math.max(-pz, pz - this.H, 0)
      const inside = ex === 0 && ez === 0
      const edge = inside ? Math.min(px, pz, this.W - px, this.H - pz) : -Math.hypot(ex, ez)
      if (o.bay && (edge > 3 || edge < -4)) continue
      const R = Math.min(rmax, this.at(this.block, px, pz) - margin, this.at(this.wet, px, pz) - 1.4,
        this.at(this.pad, px, pz) - PAD_RADIUS - .9)
      if (R < rmin || !this.free(px, pz, R * .8)) continue
      let s = R * .8 + this.rng() * .6
      if (o.near) s -= Math.abs(hyp({ x: px, z: pz }, o.near) - (o.dist ?? R + 3)) * .5
      if (o.center) s -= Math.abs(px - this.W / 2) * .05 + Math.abs(pz - this.H * .5) * .05
      if (o.bay) s -= edge * .3
      if (s > bestScore) { bestScore = s; best = { x: px, z: pz, R } }
    }
    if (!best) return null
    const { x, z, R } = best
    const n = 34
    const ph = [this.rng() * 6.28, this.rng() * 6.28, this.rng() * 6.28]
    const radii: number[] = []
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2
      let r = R * (.86 + .09 * Math.sin(2 * a + ph[0]) + .06 * Math.sin(3 * a + ph[1]) + .03 * Math.sin(5 * a + ph[2]))
      // Pull the shore in wherever it would reach a road, pad, gate or other water.
      for (let t = .5; t <= r; t += .25) {
        const px = x + Math.sin(a) * t, pz = z + Math.cos(a) * t
        if (this.at(this.block, px, pz) < margin || this.at(this.wet, px, pz) < 1.2 || this.at(this.pad, px, pz) < PAD_RADIUS + .9) { r = t - .3; break }
      }
      radii.push(Math.max(.4, r))
    }
    const smooth = radii.map((r, i) => Math.min(r, (radii[(i + n - 1) % n] + 2 * r + radii[(i + 1) % n]) / 4 + .15))
    const points = smooth.map((r, i) => ({ x: round(x + Math.sin(i / n * Math.PI * 2) * r), z: round(z + Math.cos(i / n * Math.PI * 2) * r) }))
    const pool: Pool = { fluid, x: round(x), z: round(z), points }
    this.pools.push(pool)
    this.markPool(pool)
    return pool
  }
  pools2(fluid: Fluid, count: number, r: [number, number], o: { near?: Point | null; dist?: number } = {}) {
    const out: Pool[] = []
    for (let i = 0; i < count; i++) {
      const pool = this.lake(fluid, { r, near: o.near, dist: o.dist, margin: .6 })
      if (!pool) break
      out.push(pool)
    }
    return out
  }
  /** A river between two sides of the frame, crossing roads square-on under bridges. */
  river(fluid: Fluid, o: { half?: number; head?: boolean; bridge?: boolean } = {}): River | null {
    fluid = this.fluid(fluid)
    const half = o.half ?? 1.1
    // Sides: 0 far, 1 near (camera), 2 left, 3 right. Falls feed a river from the far side.
    const pairs: [number, number][] = o.head ? [[0, 1], [0, 2], [0, 3]] : [[0, 1], [2, 3], [0, 2], [0, 3], [2, 1], [3, 1]]
    let best: { points: Point[]; bridges: { x: number; z: number; rot: number; length: number }[]; score: number } | null = null
    for (const [from, to] of pairs) for (let salt = 0; salt < 3; salt++) {
      const found = this.route(from, to, half, salt * 31.7 + from * 7 + to)
      if (!found) { Planner.debug?.push('noroute ' + from + to); continue }
      let points = this.smoothRoute(found.points)
      // A river that springs from falls at the far edge starts where it enters the battlefield.
      if (o.head) {
        const k = points.findIndex(p => p.z > -2.4)
        if (k < 0 || points[k].x < 3 || points[k].x > this.W - 3) continue
        points = points.slice(k)
      }
      const bridges = this.riverOk(points, half)
      if (!bridges || (o.bridge && !bridges.length)) continue
      // It has to run through the battlefield, not slip round a corner of it.
      let depth = 0
      for (const p of points) depth = Math.max(depth, Math.min(p.x, this.W - p.x, p.z, this.H - p.z))
      if (depth < Math.min(6, this.H * .2)) { Planner.debug?.push('shallow ' + depth.toFixed(1)); continue }
      // Prefer rivers that wind through the middle of the battlefield.
      let inside = 0
      for (const p of points) if (p.x > 2 && p.x < this.W - 2 && p.z > 2 && p.z < this.H - 2) inside += .5 * (1.2 - Math.abs(p.x / this.W - .5) - Math.abs(p.z / this.H - .5) * .6)
      const score = found.cost * .15 + bridges.length * 6 - inside + this.rng() * 3
      if (!best || score < best.score) best = { points, bridges, score }
      break
    }
    if (!best) return o.bridge ? this.ford(fluid, Math.min(half, 1)) : null
    const river: River = { fluid, half, points: best.points.map(p => ({ x: round(p.x), z: round(p.z) })) }
    this.rivers.push(river)
    for (const b of best.bridges) {
      const bridge = { x: round(b.x), z: round(b.z), rot: round(b.rot), length: round(b.length), river: this.rivers.length - 1 }
      this.bridges.push(bridge)
      this.addItem({ x: b.x, z: b.z, r: b.length / 2 + .3, kind: 'feature', i: -1 })
    }
    this.markRiver(river)
    return river
  }
  /** A short channel that passes under one road beneath a bridge, for maps too crowded for a whole river. */
  ford(fluid: Fluid, half: number): River | null {
    const { paths, lanes, castle, starts } = this.input
    let best: { points: Point[]; bridges: { x: number; z: number; rot: number; length: number }[]; score: number } | null = null
    for (let l = 0; l < lanes; l++) {
      const road = paths[l]
      for (let i = 4; i < road.length - 4; i++) {
        const p = road[i], a = road[i - 3], b = road[i + 3]
        if (hyp(p, castle) < 9 || starts.some(s => hyp(s, p) < 7)) continue
        const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1
        // Only on a straight stretch, so the bridge sits square.
        if (Math.abs((p.x - a.x) * dz - (p.z - a.z) * dx) / len > .35) continue
        const nx = -dz / len, nz = dx / len
        const reach = 2.4 + half + this.rng() * 2.2, bend = (this.rng() - .5) * 1.4
        const points: Point[] = []
        for (let t = -reach; t <= reach + 1e-6; t += .5) {
          const u = t / reach, off = bend * (1 - u * u)
          points.push({ x: p.x + nx * t + dx / len * off, z: p.z + nz * t + dz / len * off })
        }
        if (points.some(q => q.x < 1 || q.z < 1 || q.x > this.W - 1 || q.z > this.H - 1)) continue
        if (points.some(q => this.at(this.wet, q.x, q.z) < half + 1.5)) continue
        const bridges = this.riverOk(points, half)
        if (!bridges || bridges.length !== 1) continue
        const score = Math.abs(p.x / this.W - .5) + Math.abs(p.z / this.H - .5) + this.rng() * .3
        if (!best || score < best.score) best = { points, bridges, score }
      }
    }
    if (!best) return null
    const river: River = { fluid, half, points: best.points.map(p => ({ x: round(p.x), z: round(p.z) })) }
    this.rivers.push(river)
    const b = best.bridges[0]
    this.bridges.push({ x: round(b.x), z: round(b.z), rot: round(b.rot), length: round(b.length), river: this.rivers.length - 1 })
    this.addItem({ x: b.x, z: b.z, r: b.length / 2 + .3, kind: 'feature', i: -1 })
    this.markRiver(river)
    return river
  }
  private route(from: number, to: number, half: number, salt: number) {
    const NX = Math.floor(this.W + 2 * MARGIN) + 1, NZ = Math.floor(this.H + 2 * MARGIN) + 1
    const N = NX * NZ
    const side = (x: number, z: number) => {
      if (x >= 0 && x <= this.W && z >= 0 && z <= this.H) return -1
      if (x >= 3 && x <= this.W - 3) return z < 0 ? 0 : 1
      if (z >= 3 && z <= this.H - 3) return x < 0 ? 2 : 3
      return 9
    }
    const cost = new Float32Array(N)
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = this.x0 + i, z = this.z0 + j, k = j * NX + i
      // Outside the battlefield the river may only use the margins of its two sides, so it cannot slip round.
      const s = side(x, z)
      if ((s !== -1 && s !== from && s !== to) || this.at(this.pad, x, z) < PAD_RADIUS + half + .2 || this.at(this.keep, x, z) < half + 1
        || this.at(this.hid, x, z) < ROAD_HALF + half + 1 || this.at(this.wet, x, z) < half + 1.5) { cost[k] = Infinity; continue }
      let c = 1 + noise2(x * .22 + salt, z * .22 - salt, this.noiseSeed + 7) * 1.8
      if (this.at(this.road, x, z) < ROAD_HALF + half + 1.3) c += 30
      else if (this.at(this.pad, x, z) < PAD_RADIUS + half + 1.6) c += 2
      cost[k] = c
    }
    const edge = (k: number, s: number) => {
      const i = k % NX, j = Math.floor(k / NX)
      return s === 0 ? j === 0 : s === 1 ? j === NZ - 1 : s === 2 ? i === 0 : i === NX - 1
    }
    const dist = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1)
    const heap = makeHeap()
    for (let k = 0; k < N; k++) if (cost[k] < Infinity && edge(k, from)) { dist[k] = cost[k]; heap.push(cost[k], k) }
    let end = -1
    while (heap.size) {
      const [d, k] = heap.pop()
      if (d > dist[k]) continue
      if (edge(k, to)) { end = k; break }
      const i = k % NX, j = Math.floor(k / NX)
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue
        const ni = i + di, nj = j + dj
        if (ni < 0 || nj < 0 || ni >= NX || nj >= NZ) continue
        const nk = nj * NX + ni
        if (cost[nk] === Infinity) continue
        const nd = d + cost[nk] * (di && dj ? 1.414 : 1)
        if (nd < dist[nk]) { dist[nk] = nd; prev[nk] = k; heap.push(nd, nk) }
      }
    }
    if (end < 0) return null
    const points: Point[] = []
    for (let k = end; k >= 0; k = prev[k]) points.push({ x: this.x0 + k % NX, z: this.z0 + Math.floor(k / NX) })
    points.reverse()
    return { points, cost: dist[end] }
  }
  private smoothRoute(points: Point[]) {
    let pts = points
    for (let pass = 0; pass < 3; pass++) {
      const next: Point[] = [pts[0]]
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1]
        next.push({ x: a.x * .75 + b.x * .25, z: a.z * .75 + b.z * .25 }, { x: a.x * .25 + b.x * .75, z: a.z * .25 + b.z * .75 })
      }
      next.push(pts[pts.length - 1])
      pts = next
    }
    return resample(pts, .5)
  }
  static debug: string[] | null = null
  private riverOk(pts: Point[], half: number): { x: number; z: number; rot: number; length: number }[] | null {
    const { pads, castle, starts, caves, paths, lanes } = this.input
    const why = (m: string) => { Planner.debug?.push(m); return null }
    for (const p of pts) {
      if (pads.some(q => hyp(q, p) < PAD_RADIUS + half + .1)) return why('pad ' + p.x.toFixed(1) + ',' + p.z.toFixed(1))
      if (hyp(castle, p) < 4.3 + half || starts.some(s => hyp(s, p) < 2.8 + half) || caves.some(c => hyp(c, p) < 3.4 + half)) return why('keep')
      if (this.at(this.hid, p.x, p.z) < ROAD_HALF + half + .5) return why('hidden')
    }
    const crossings: { x: number; z: number; rot: number; length: number }[] = []
    for (let r = 0; r < lanes; r++) {
      const road = paths[r]
      for (let i = 1; i < pts.length; i++) for (let j = 1; j < road.length; j++) {
        const hit = segmentHit(pts[i - 1], pts[i], road[j - 1], road[j])
        if (!hit || crossings.some(c => hyp(c, hit) < 3)) continue
        const rx = pts[i].x - pts[i - 1].x, rz = pts[i].z - pts[i - 1].z, ax = road[j].x - road[j - 1].x, az = road[j].z - road[j - 1].z
        const sin = Math.abs(rx * az - rz * ax) / (Math.hypot(rx, rz) * Math.hypot(ax, az) || 1)
        if (sin < .55) return why('angle ' + sin.toFixed(2))
        const a = road[Math.max(0, j - 3)], b = road[Math.min(road.length - 1, j + 2)]
        const rot = Math.atan2(b.x - a.x, b.z - a.z), length = Math.min(6.4, 2 * half / sin + 1.1)
        // The parapets run along the road past both banks; pads must stay clear of them.
        const ax2 = Math.sin(rot), az2 = Math.cos(rot)
        for (const q of pads) {
          const along = (q.x - hit.x) * ax2 + (q.z - hit.z) * az2, side = Math.abs((q.x - hit.x) * az2 - (q.z - hit.z) * ax2)
          const da = Math.max(0, Math.abs(along) - length / 2 - .22), ds = Math.max(0, side - 1.84, 1.4 - side)
          if (Math.hypot(da, ds) < PAD_RADIUS + .08) return why('parapet')
        }
        crossings.push({ x: hit.x, z: hit.z, rot, length })
      }
    }
    if (crossings.length > 3) return why('crossings ' + crossings.length)
    // Water meets a road only under a bridge.
    for (const p of pts) {
      if (distanceToPaths(p, paths) < ROAD_HALF + half + .2 && !crossings.some(c => hyp(c, p) < 2 * half + 2.6)) return why('alongroad ' + p.x.toFixed(1) + ',' + p.z.toFixed(1) + ' n' + crossings.length)
    }
    return crossings
  }
  /** A watermill on the bank with its wheel dipping into the river. */
  watermill(river: River): Spot | null {
    let best: { x: number; z: number; rot: number } | null = null, bestScore = -Infinity
    const pts = river.points
    for (let i = 2; i < pts.length - 2; i++) {
      const a = pts[i - 2], b = pts[i + 2], l = hyp(a, b) || 1
      const tx = (b.x - a.x) / l, tz = (b.z - a.z) / l
      for (const side of [1, -1]) {
        const nx = -tz * side, nz = tx * side
        const x = pts[i].x + nx * (river.half + 1.15), z = pts[i].z + nz * (river.half + 1.15)
        if (x < 2 || x > this.W - 2 || z < 3 || z > this.H - 2) continue
        if (this.at(this.block, x, z) < 2.3 || this.at(this.pad, x, z) < PAD_RADIUS + 2.4 || !this.free(x, z, 2)) continue
        // The wheel faces the camera from the far bank.
        const s = -nz * 1.2 + Math.min(this.at(this.block, x, z), 5) * .3 - Math.max(0, z - this.H * .7) * .3 + this.rng() * .5
        if (s > bestScore) { bestScore = s; best = { x, z, rot: Math.atan2(nz, -nx) } }
      }
    }
    if (!best) return null
    this.add('watermill', best.x, best.z, { rot: best.rot, r: 2, kind: 'land', y: 0 })
    this.patch(this.theme.ground, best.x, best.z, 2.6, 2.1, best.rot)
    if (!this.focus) this.focus = { x: round(best.x), z: round(best.z), r: 2 }
    return { x: best.x, z: best.z, r: 2, rot: best.rot }
  }
  /** A cliff with a waterfall at the far edge, with a pool or a river (made with head: true) at its foot. */
  falls(fluid: Fluid, river: River | null = null): Spot | null {
    fluid = this.fluid(fluid)
    if (!river && this.massifLine) return this.mountainFalls(fluid)
    let x = this.W / 2, z = -2.6, rot = 0
    if (river) {
      const pts = river.points, b = pts[Math.min(pts.length - 1, 4)]
      rot = Math.atan2(b.x - pts[0].x, b.z - pts[0].z)
      x = pts[0].x - Math.sin(rot) * 1.3; z = pts[0].z - Math.cos(rot) * 1.3
    } else {
      const p = this.findSpot(2.1, px => -Math.abs(px - this.W / 2) * .05, { region: [4, -3.2, this.W - 4, -2.2], step: 1, gap: .3 })
      if (!p) return null
      x = p.x; z = p.z
    }
    this.add('falls', x, z, { rot, r: 2.1, kind: 'land', y: 0 })
    this.flats.push([round(x), round(z), 3])
    if (!river) {
      const pool = this.lake(fluid, { r: [1.4, 2.6], near: { x: x + Math.sin(rot) * 2.4, z: z + Math.cos(rot) * 2.4 }, dist: 0 })
      if (pool) this.flats.push([pool.x, pool.z, 3])
    }
    if (!this.focus) this.focus = { x: round(x), z: round(z), r: 2.1 }
    return { x, z, r: 2.1, rot }
  }
  /** A pier from the shore out into a lake. */
  piers(pool: Pool | null, count: number) {
    if (!pool) return 0
    let placed = 0
    const n = pool.points.length
    for (let tries = 0; placed < count && tries < 40; tries++) {
      const i = Math.floor(this.rng() * n), p = pool.points[i]
      const u = this.landward(pool, p)
      // The deck runs from the bank (local +Z) out over the water.
      const x = p.x - u.x * .9, z = p.z - u.z * .9
      if (this.at(this.block, x + u.x * 1.6, z + u.z * 1.6) < .6 || !this.free(x, z, 1.3, .9)) continue
      if (this.at(this.wet, x - u.x * 1.1, z - u.z * 1.1) > -.3) continue
      // The model's water end is its front, which faces the open water.
      this.add('pier', x, z, { rot: Math.atan2(-u.x, -u.z), r: 1.2, kind: 'feature', y: 0 })
      placed++
    }
    return placed
  }
  /** Boats moored on open water. */
  boats(pool: Pool | null, count: number, model = 'boat') {
    if (!pool) return 0
    const sea = this.seaPools.has(pool)
    let placed = 0
    for (let tries = 0; placed < count && tries < 60; tries++) {
      let x: number, z: number
      if (sea) {
        // Out at sea boats ride a little way off the beach.
        const p = pool.points[Math.floor(this.rng() * pool.points.length)], u = this.landward(pool, p), out = 1.8 + this.rng() * 4
        x = p.x - u.x * out; z = p.z - u.z * out
      } else {
        const a = this.rng() * Math.PI * 2, d = this.rng() * 5
        x = pool.x + Math.sin(a) * d; z = pool.z + Math.cos(a) * d
      }
      if (this.at(this.wet, x, z) > -.9 || !this.free(x, z, .9)) continue
      this.add(model, x, z, { r: .9, y: 0 })
      placed++
    }
    return placed
  }
  /** A big piece standing in the water, such as a wreck. */
  inWater(pool: Pool | null, model: string, scale = 1): Spot | null {
    if (!pool) return null
    const r = (SIZE[model] ?? 2) * scale
    let best: Point | null = null, bestScore = -Infinity
    // In the sea the piece lies in the shallows just off the beach, which may be beyond the far edge.
    const sea = this.seaPools.has(pool)
    const spots: Point[] = []
    if (sea) for (const p of pool.points) for (const out of [r * .7, r * 1.1, r * 1.6]) spots.push({ x: p.x, z: p.z - out })
    else for (let a = 0; a < Math.PI * 2; a += .4) for (let d = 0; d < 6; d += .8) spots.push({ x: pool.x + Math.sin(a) * d, z: pool.z + Math.cos(a) * d })
    for (const { x, z } of spots) {
      const w = this.at(this.wet, x, z)
      if (w > -r * .3 || x < 1 || x > this.W - 1 || z < (sea ? -7 : 2) || z > this.H - 1 || !this.free(x, z, r)) continue
      const s = -w * .2 - Math.abs(z - this.H * .4) * .05 + this.rng() * .3
      if (s > bestScore) { bestScore = s; best = { x, z } }
    }
    if (!best) return null
    const rot = (this.rng() - .5) * 1.4
    this.add(model, best.x, best.z, { scale, rot, r, kind: 'land', y: 0 })
    if (!this.focus) this.focus = { x: round(best.x), z: round(best.z), r: round(r) }
    return { x: best.x, z: best.z, r, rot }
  }
  /** Props along the shore of a lake. */
  shore(pool: Pool | null, list: [string, number, number?][]) {
    if (!pool) return 0
    let placed = 0
    for (const [model, count, scale = 1] of list) {
      for (let c = 0, tries = 0; c < count && tries < count * 40; tries++) {
        const p = pool.points[Math.floor(this.rng() * pool.points.length)]
        const u = this.landward(pool, p)
        const r = (SIZE[model] ?? .6) * scale
        const out = r + .5 + this.rng() * 1.2
        const x = p.x + u.x * out, z = p.z + u.z * out
        if (!this.can(x, z, r, { gap: .3, shore: .2 })) continue
        this.add(model, x, z, { scale: scale * (.9 + this.rng() * .2), rot: Math.atan2(-u.x, -u.z) + (this.rng() - .5) * .8 })
        c++
        placed++
      }
    }
    return placed
  }

  // -------------------------------------------------------------- layouts
  /** A rectangle of open ground for a field, yard or market. */
  plot(w: number, d: number, o: { near?: Spot | Point | null; dist?: number; align?: boolean; patch?: PatchKind | null } = {}): Rect | null {
    let best: Rect | null = null, bestScore = -Infinity
    const R = Math.hypot(w, d) / 2
    for (let x = 2; x <= this.W - 2; x += 1) for (let z = 2; z <= this.H - 2; z += 1) {
      const px = x + (this.rng() - .5) * .5, pz = z + (this.rng() - .5) * .5
      if (!this.can(px, pz, Math.min(w, d) / 2, { gap: .3 })) continue
      const road = this.nearestRoad(px, pz)
      const rots = [Math.atan2(-road.dir.z, road.dir.x), 0, Math.PI / 2]
      for (const rot of (o.align === false ? rots.slice(1) : rots)) {
        if (!this.rectFree(px, pz, w + .8, d + .8, rot)) continue
        let s = Math.min(this.at(this.block, px, pz), 6) * .2 + this.rng() * .5 - Math.max(0, pz - this.H * .8) * .2
        if (o.near) s -= Math.abs(hyp({ x: px, z: pz }, o.near) - (o.dist ?? (('r' in o.near ? o.near.r : 0) + R + 1.5))) * .5
        if (rot !== rots[0]) s -= .3
        if (s > bestScore) { bestScore = s; best = { x: px, z: pz, w, d, r: R, rot } }
      }
    }
    if (best && o.patch !== null) this.patch(o.patch ?? this.theme.ground, best.x, best.z, w / 2 + .3, d / 2 + .3, best.rot, true)
    return best
  }
  private rectFree(cx: number, cz: number, w: number, d: number, rot: number) {
    const ux = Math.cos(rot), uz = -Math.sin(rot), vx = Math.sin(rot), vz = Math.cos(rot)
    for (let u = -w / 2; u <= w / 2 + .01; u += Math.min(.9, w / 2)) for (let v = -d / 2; v <= d / 2 + .01; v += Math.min(.9, d / 2)) {
      const x = cx + ux * u + vx * v, z = cz + uz * u + vz * v
      if (x < .5 || x > this.W - .5 || z < .5 || z > this.H - .5) return false
      if (this.at(this.block, x, z) < .3 || this.at(this.pad, x, z) < PAD_RADIUS + .45 || this.at(this.wet, x, z) < .5) return false
      if (!this.free(x, z, .35)) return false
    }
    return true
  }
  /** World position of a point given in a rectangle's own axes. */
  local(rect: Rect, u: number, v: number): Point {
    return { x: rect.x + Math.cos(rect.rot) * u + Math.sin(rect.rot) * v, z: rect.z - Math.sin(rect.rot) * u + Math.cos(rect.rot) * v }
  }
  /** Rows of one model filling a rectangle. */
  rows(rect: Rect, model: string, su: number, sv: number, o: { scale?: [number, number]; jitter?: number; turn?: number; keep?: number; inset?: number } = {}) {
    const [s0, s1] = o.scale ?? [.9, 1.1]
    const inset = o.inset ?? .35
    const nu = Math.max(1, Math.floor((rect.w - inset * 2) / su) + 1), nv = Math.max(1, Math.floor((rect.d - inset * 2) / sv) + 1)
    const ou = -(nu - 1) * su / 2, ov = -(nv - 1) * sv / 2
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
      if (o.keep !== undefined && this.rng() > o.keep) continue
      const j = o.jitter ?? .08
      const p = this.local(rect, ou + a * su + (this.rng() - .5) * j, ov + b * sv + (this.rng() - .5) * j)
      const sc = s0 + this.rng() * (s1 - s0)
      const r = (SIZE[model] ?? .4) * sc
      if (this.at(this.block, p.x, p.z) < r + .1 || this.at(this.pad, p.x, p.z) < PAD_RADIUS + r + .3) continue
      const rot = o.turn === undefined ? this.rng() * Math.PI * 2 : rect.rot + o.turn + (this.rng() - .5) * .15
      this.add(model, p.x, p.z, { scale: sc, rot, r: r * .7, kind: 'feature' })
    }
  }
  /** Fence segments around a rectangle, with a gap for a gate on the side facing the road. */
  fence(rect: Rect, model = 'fence') {
    const road = this.nearestRoad(rect.x, rect.z)
    const sides = [
      { a: [-rect.w / 2, -rect.d / 2], b: [rect.w / 2, -rect.d / 2] }, { a: [rect.w / 2, -rect.d / 2], b: [rect.w / 2, rect.d / 2] },
      { a: [rect.w / 2, rect.d / 2], b: [-rect.w / 2, rect.d / 2] }, { a: [-rect.w / 2, rect.d / 2], b: [-rect.w / 2, -rect.d / 2] },
    ]
    let gate = 0, gateScore = Infinity
    sides.forEach((s, i) => {
      const m = this.local(rect, (s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2)
      const d = hyp(m, road.p)
      if (d < gateScore) { gateScore = d; gate = i }
    })
    sides.forEach((s, i) => {
      const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])
      const n = Math.max(1, Math.round(len / 2))
      const seg = len / n
      for (let k = 0; k < n; k++) {
        if (i === gate && k === Math.floor(n / 2)) continue
        const t = (k + .5) / n
        const p = this.local(rect, s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t)
        const along = Math.atan2(-(s.b[1] - s.a[1]), s.b[0] - s.a[0])
        this.add(model, p.x, p.z, { rot: rect.rot + along, scale: Math.min(1.25, Math.max(.8, seg / 2)), r: .3, kind: 'feature' })
      }
    })
  }
  /** A planted, fenced or paved yard. */
  field(kind: 'wheat' | 'orchard' | 'pasture' | 'graves' | 'garden' | 'market' | 'library' | 'gallery', o: {
    near?: Spot | Point | null; dist?: number; w?: number; d?: number; scarecrow?: boolean; sheep?: number
  } = {}): Rect | null {
    const size: Record<string, [number, number]> = {
      wheat: [6, 4], orchard: [7, 5], pasture: [7, 5.5], graves: [7, 5], garden: [6.5, 5], market: [7, 5.5], library: [7, 5.5], gallery: [9, 4.5],
    }
    const [w0, d0] = size[kind]
    const w = o.w ?? w0, d = o.d ?? d0
    const patch: PatchKind = kind === 'wheat' ? 'wheat' : kind === 'orchard' || kind === 'pasture' ? 'pasture' : kind === 'garden' ? 'bloom'
      : kind === 'market' || kind === 'library' ? 'paving' : kind === 'graves' ? 'moss' : this.theme.ground
    const rect = this.plot(w, d, { near: o.near, dist: o.dist, patch })
    if (!rect) return null
    if (!this.focus) this.focus = { x: round(rect.x), z: round(rect.z), r: round(rect.r) }
    if (kind === 'wheat') {
      this.rows(rect, 'wheat', .62, .56, { scale: [.9, 1.15], jitter: .12, inset: .3 })
      if (o.scarecrow) this.add('scarecrow', rect.x, rect.z, { rot: (this.rng() - .5) * .6, kind: 'feature', r: .4 })
    } else if (kind === 'orchard') {
      this.rows(rect, 'appletree', 2.3, 2.2, { scale: [.85, 1.05], jitter: .2, inset: .9 })
      this.fence(rect)
    } else if (kind === 'pasture') {
      this.fence(rect)
      const sheep = o.sheep ?? 4
      for (let i = 0, tries = 0; i < sheep && tries < 60; tries++) {
        const p = this.local(rect, (this.rng() - .5) * (rect.w - 1.4), (this.rng() - .5) * (rect.d - 1.4))
        if (!this.free(p.x, p.z, .6)) continue
        this.add('sheep', p.x, p.z, { r: .6, kind: 'feature', scale: 1.45 })
        i++
      }
      const hay = this.local(rect, rect.w / 2 - .9, rect.d / 2 - .9)
      if (this.free(hay.x, hay.z, .6)) this.add('haystack', hay.x, hay.z, { kind: 'feature' })
    } else if (kind === 'graves') {
      this.rows(rect, 'grave', 1.45, 1.6, { scale: [.9, 1.1], jitter: .15, turn: 0, keep: .86, inset: .8 })
      this.fence(rect, 'ironfence')
      for (const [u, v] of [[-1, -1], [1, 1]]) {
        const p = this.local(rect, u * (rect.w / 2 - .5), v * (rect.d / 2 - .5))
        if (this.free(p.x, p.z, .3)) this.add('spiritlamp', p.x, p.z, { kind: 'feature' })
      }
    } else if (kind === 'garden') {
      this.rows(rect, 'thorn', 1.5, 1.5, { scale: [.85, 1.15], jitter: .25, keep: .8, inset: .8 })
      this.fence(rect, 'ironfence')
    } else if (kind === 'market') {
      for (const v of [-1, 1]) {
        const n = Math.max(2, Math.floor(rect.w / 2.3))
        for (let i = 0; i < n; i++) {
          const p = this.local(rect, (i - (n - 1) / 2) * 2.3, v * (rect.d / 2 - .8))
          // Counters face the lane down the middle.
          this.add('stall', p.x, p.z, { rot: rect.rot + (v < 0 ? 0 : Math.PI) + (this.rng() - .5) * .15, r: .9, kind: 'feature' })
        }
      }
    } else if (kind === 'library') {
      for (let row = -1; row <= 1; row += 2) {
        const n = Math.max(2, Math.floor(rect.w / 1.75))
        for (let i = 0; i < n; i++) {
          if (this.rng() < .15) continue
          const p = this.local(rect, (i - (n - 1) / 2) * 1.75, row * rect.d * .22)
          this.add('bookshelf', p.x, p.z, { rot: rect.rot + (row < 0 ? 0 : Math.PI) + (this.rng() - .5) * .25, r: .6, kind: 'feature' })
        }
      }
    } else {
      this.rows(rect, 'stalagmite', 2.2, rect.d - 1.6, { scale: [.85, 1.3], jitter: .3, inset: .8 })
    }
    return rect
  }
  /** Standing stones in a ring. */
  stoneCircle(model: string, radius: number, count: number, o: Landmark = {}): Spot | null {
    const c = this.findSpot(radius + .8, (x, z) => this.landScore(x, z, radius + .8, o), { gap: .4, padGap: .6 })
    if (!c) return null
    const turn = this.rng() * Math.PI
    for (let i = 0; i < count; i++) {
      const a = turn + i / count * Math.PI * 2
      this.add(model, c.x + Math.sin(a) * radius, c.z + Math.cos(a) * radius,
        { rot: a + Math.PI, scale: (o.scale ?? 1) * (.85 + this.rng() * .3), tint: o.tint, kind: 'land' })
    }
    this.patch(o.plaza ?? this.theme.ground, c.x, c.z, radius + .6, radius + .5, turn)
    if (!this.focus) this.focus = { x: round(c.x), z: round(c.z), r: round(radius + .8) }
    return { x: c.x, z: c.z, r: radius + .8, rot: 0 }
  }
  /** A straight walk of arches or pillars in open ground. */
  colonnade(model: string, count: number, spacing: number, o: { double?: number; patch?: PatchKind; near?: Spot | null } = {}): Rect | null {
    const w = count * spacing, d = o.double ? o.double + 1.2 : 2.2
    const rect = this.plot(w, d, { near: o.near, patch: o.patch ?? 'paving' })
    if (!rect) return null
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * spacing
      if (o.double) {
        for (const v of [-o.double / 2, o.double / 2]) {
          const p = this.local(rect, u, v)
          this.add(model, p.x, p.z, { rot: rect.rot + (this.rng() - .5) * .1, kind: 'land' })
        }
      } else {
        const p = this.local(rect, u, 0)
        // The walk passes through each arch.
        this.add(model, p.x, p.z, { rot: rect.rot + Math.PI / 2, kind: 'land', r: .8 })
      }
    }
    if (!this.focus) this.focus = { x: round(rect.x), z: round(rect.z), r: round(rect.r) }
    return rect
  }
  /** Pairs of pieces lining the approach in front of a landmark. */
  avenue(s: Spot | null, model: string, pairs: number, gap = 1.7) {
    if (!s) return
    const fx = Math.sin(s.rot), fz = Math.cos(s.rot)
    for (let k = 0; k < pairs; k++) {
      const d = s.r + 1 + k * 2
      for (const side of [-1, 1]) {
        const x = s.x + fx * d + fz * side * gap, z = s.z + fz * d - fx * side * gap
        if (this.can(x, z, SIZE[model] ?? .5, { gap: .3 })) this.add(model, x, z, { rot: s.rot, kind: 'feature' })
      }
    }
  }
  /** Two pieces flanking a road, like a gate the enemies march through. */
  roadGate(model: string, scale = 1, offset = 2.2): Spot | null {
    const r = (SIZE[model] ?? .6) * scale
    let best: { x: number; z: number; nx: number; nz: number; rot: number } | null = null, bestScore = -Infinity
    for (const path of this.input.paths.slice(0, this.input.lanes)) {
      for (let i = 8; i < path.length - 8; i += 2) {
        const a = path[i - 2], b = path[i + 2], l = hyp(a, b) || 1
        const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
        const p = path[i]
        const ok = [1, -1].every(side => {
          const x = p.x + nx * side * offset, z = p.z + nz * side * offset
          return this.at(this.pad, x, z) >= PAD_RADIUS + r + .4 && this.at(this.keep, x, z) >= r + .5 && this.at(this.wet, x, z) >= r + .3
            && distanceToPaths({ x, z }, this.input.paths) >= offset - .05 && this.free(x, z, r)
        })
        if (!ok) continue
        const s = -Math.abs(p.x - this.W * .45) * .05 - Math.abs(p.z - this.H * .45) * .05 + this.rng() * .5
        if (s > bestScore) { bestScore = s; best = { x: p.x, z: p.z, nx, nz, rot: Math.atan2(b.x - a.x, b.z - a.z) } }
      }
    }
    if (!best) return null
    for (const side of [1, -1]) {
      this.add(model, best.x + best.nx * side * offset, best.z + best.nz * side * offset, { scale, rot: best.rot, kind: 'land' })
    }
    if (!this.focus) this.focus = { x: round(best.x), z: round(best.z), r: offset }
    return { x: best.x, z: best.z, r: offset, rot: best.rot }
  }
  /** One piece right beside a road, such as a signpost. */
  roadside(model: string, count = 1) {
    let placed = 0
    for (const path of this.input.paths.slice(0, this.input.lanes)) {
      for (let i = 10; placed < count && i < path.length - 10; i += 7) {
        const a = path[i - 1], b = path[i + 1], l = hyp(a, b) || 1
        const side = this.rng() < .5 ? 1 : -1
        const nx = -(b.z - a.z) / l * side, nz = (b.x - a.x) / l * side
        const x = path[i].x + nx * (ROAD_HALF + .6), z = path[i].z + nz * (ROAD_HALF + .6)
        if (this.rng() < .6) continue
        if (this.at(this.pad, x, z) < PAD_RADIUS + .6 || this.at(this.keep, x, z) < 1 || this.at(this.wet, x, z) < .6) continue
        if (distanceToPaths({ x, z }, this.input.paths) < ROAD_HALF + .4 || !this.free(x, z, .4)) continue
        this.add(model, x, z, { rot: Math.atan2(-nx, -nz), kind: 'feature' })
        placed++
      }
    }
    return placed
  }
  /** Lamps along the roads at regular spacing, alternating sides. */
  lamps(model: string, every: number) {
    const placed: Point[] = []
    const { paths, lanes } = this.input
    for (let r = 0; r < lanes; r++) {
      const path = paths[r]
      let side = r % 2 ? 1 : -1, acc = every * .55
      for (let i = 2; i < path.length - 2; i++) {
        acc += hyp(path[i], path[i - 1])
        if (acc < every) continue
        const a = path[i - 1], b = path[i + 1], l = hyp(a, b) || 1
        const nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
        for (const s of [side, -side]) {
          const x = path[i].x + nx * s * (ROAD_HALF + .55), z = path[i].z + nz * s * (ROAD_HALF + .55)
          if (placed.some(p => hyp(p, { x, z }) < every * .6)) { acc = 0; break }
          if (this.at(this.pad, x, z) < PAD_RADIUS + .5 || this.at(this.keep, x, z) < .9 || this.at(this.wet, x, z) < .6) continue
          if (distanceToPaths({ x, z }, paths) < ROAD_HALF + .3 || !this.free(x, z, .3)) continue
          this.add(model, x, z, { rot: Math.atan2(-nx * s, -nz * s), kind: 'feature' })
          placed.push({ x, z })
          acc = 0
          side = -s
          break
        }
      }
    }
  }
  /** Mine rails running out of a landmark's mouth with a cart. */
  rails(s: Spot | null) {
    if (!s) return
    const fx = Math.sin(s.rot), fz = Math.cos(s.rot)
    const x = s.x + fx * (s.r + 1.3), z = s.z + fz * (s.r + 1.3)
    if (this.can(x, z, .8, { gap: .2 })) this.add('cart', x, z, { rot: s.rot + Math.PI / 2, kind: 'feature' })
  }

  // ------------------------------------------------------------- planting
  /** Groves of the region's trees in the open ground left over, clear of the landmark. */
  groves(density = 1) {
    const t = this.theme
    const fr = this.focus
    const cands: { x: number; z: number; s: number }[] = []
    for (let x = 1.5; x < this.W - 1.5; x += 1) for (let z = 1.5; z < this.H - 1.5; z += 1) {
      const b = this.at(this.block, x, z)
      if (b < 2 || this.at(this.wet, x, z) < 2 || this.at(this.pad, x, z) < PAD_RADIUS + 2) continue
      if (fr && hyp({ x, z }, fr) < fr.r + 3.5) continue
      if (!this.free(x, z, 1.4)) continue
      const edge = Math.min(x, z, this.W - x, this.H - z)
      cands.push({ x, z, s: Math.min(b, 5) * .3 + Math.max(0, 6 - edge) * .25 + this.rng() * 1.4 })
    }
    if (!cands.length || density <= 0) return
    const want = Math.round(Math.max(3, Math.min(7, cands.length / 70)) * t.groves * density)
    cands.sort((a, b) => b.s - a.s)
    const centres: Point[] = []
    for (const c of cands) {
      if (centres.length >= want) break
      if (centres.some(o => hyp(o, c) < 7)) continue
      if (!this.free(c.x, c.z, 1.4)) continue
      centres.push(c)
      this.grove(c, t.trees, t.under)
    }
  }
  grove(c: Point, trees: [string, number][], under: [string, number][], scale = 1) {
    const R = Math.max(1.6, Math.min(3.4, this.at(this.block, c.x, c.z) - .3)) * (.7 + this.rng() * .35)
    const main = weighted(this.rng, trees)
    for (let tries = 0; tries < 26; tries++) {
      const a = this.rng() * Math.PI * 2, d = Math.sqrt(this.rng()) * R
      const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d
      const model = this.rng() < .72 ? main : weighted(this.rng, trees)
      const sc = (.82 + this.rng() * .45 * (1 - d / R * .4)) * scale
      const r = (SIZE[model] ?? .7) * sc
      if (!this.can(x, z, r, { gap: .3, spacing: .85, inside: true })) continue
      this.add(model, x, z, { scale: sc, kind: 'grove' })
    }
    const n = 1 + Math.floor(this.rng() * 3)
    for (let k = 0, tries = 0; k < n && tries < 30; tries++) {
      const a = this.rng() * Math.PI * 2, d = R + .3 + this.rng() * 1.2
      const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d
      const model = weighted(this.rng, under), sc = .8 + this.rng() * .4
      if (!this.can(x, z, (SIZE[model] ?? .5) * sc, { gap: .25, spacing: .85, inside: true })) continue
      this.add(model, x, z, { scale: sc, kind: 'grove' })
      k++
    }
  }
  /** A few rock outcrops in open ground. */
  outcrops(count = 2 + Math.floor(this.rng() * 3)) {
    for (let k = 0; k < count; k++) {
      const c = this.findSpot(1, (x, z) => -Math.abs(this.at(this.block, x, z) - 2.2) * .4 + (this.focus ? Math.min(hyp({ x, z }, this.focus), 8) * .1 : 0),
        { gap: .3, step: 2.5 })
      if (!c) return
      const n = 2 + Math.floor(this.rng() * 3)
      for (let i = 0, tries = 0; i < n && tries < 20; tries++) {
        const a = this.rng() * Math.PI * 2, d = this.rng() * 1.3
        const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d
        const model = weighted(this.rng, this.theme.rocks), sc = .7 + this.rng() * .6
        if (!this.can(x, z, (SIZE[model] ?? .5) * sc, { gap: .25, spacing: .85, inside: true })) continue
        this.add(model, x, z, { scale: sc, kind: 'grove' })
        i++
      }
    }
  }
  private zoned(table: [string, number][], x: number, z: number) {
    let best = table[0][0], bestV = -1
    table.forEach(([model, w], k) => {
      const v = w * (.25 + noise2(x * .16 + k * 17.3, z * .16, this.noiseSeed + k)) * (.85 + this.rng() * .3)
      if (v > bestV) { bestV = v; best = model }
    })
    return best
  }
  /** Forest or cliffs packed around the battlefield, low on the camera side, and tall pieces on the horizon. */
  frame() {
    const t = this.theme
    const step = 2, out = 8.5
    for (let x = -out; x <= this.W + out; x += step) for (let z = -out; z <= this.H + 3; z += step) {
      const px = x + (this.rng() - .5) * step * .8, pz = z + (this.rng() - .5) * step * .8
      const ex = Math.max(-px, px - this.W, 0), ez = Math.max(-pz, pz - this.H, 0)
      const e = Math.hypot(ex, ez)
      const near = pz > this.H
      const rim = e === 0 && !near && Math.min(px, pz, this.W - px) < 1.4
      if (e === 0 && !rim) continue
      if (near ? e > 2.6 : e > out) continue
      if (this.cityZone?.(px, pz)) continue
      const keep = near ? .3 : e < 5 ? .9 : .9 - (e - 5) * .12
      if (this.rng() > keep) continue
      const model = this.zoned(near ? t.under : t.frame, px, pz)
      const sc = (near ? .8 : 1 + Math.min(e, 8) * .06) * (.85 + this.rng() * .35)
      const r = (SIZE[model] ?? .8) * sc * .8
      if (!this.can(px, pz, r, { gap: .2, padGap: .4, spacing: .7, shore: .3, inside: rim })) continue
      this.add(model, px, pz, { scale: sc, kind: 'frame', r })
    }
    for (let x = -6; x <= this.W + 6; x += 3.4) {
      const px = x + (this.rng() - .5) * 2, pz = -9 - this.rng() * 3
      if (this.cityZone?.(px, pz)) continue
      const model = this.zoned(t.far, px, pz)
      const sc = 1.5 + this.rng() * .9
      const r = (SIZE[model] ?? 1) * sc * .7
      if (!this.can(px, pz, r, { gap: .2, spacing: .6 })) continue
      this.add(model, px, pz, { scale: sc, kind: 'frame', r })
    }
  }

  // ------------------------------------------------------------- ways in
  /** Gives every road an entrance that suits its land, no two alike on one map: caves and burrows in the hills, hollow trees in
   * the woods, crypts on cursed ground, lakes and landing ships by the water, airships anywhere, and now and then a portal. */
  waysIn() {
    const { starts, paths, lanes, level } = this.input
    const seen = new Map<string, Entrance>()
    const rng = seeded((this.input.seed ^ 0x3e17) >>> 0)
    const table = WAYS_IN[this.biome]
    for (let i = 0; i < Math.min(lanes, starts.length); i++) {
      const s = starts[i], key = Math.round(s.x * 2) + ':' + Math.round(s.z * 2)
      const shared = seen.get(key)
      if (shared) { shared.paths.push(i); continue }
      const to = paths[i][Math.min(paths[i].length - 1, 3)]
      const l = hyp(to, s) || 1, dx = (to.x - s.x) / l, dz = (to.z - s.z) / l
      // On the near edge the camera would only see a building's back, so armies there wade ashore or drop in.
      const near = dz < -.7, bySea = !!this.seaLine && s.z - edgeAt(this.seaLine, s.x) < 9
      const used = new Set([...seen.values()].map(e => e.kind))
      const options = (Object.entries(table) as [EntranceKind, number][]).filter(([kind]) => !used.has(kind) && !(near && BACKED.has(kind)))
        .map(([kind, w]): [string, number] => [kind, w * (kind === 'ship' && bySea ? 6 : kind === 'lake' && bySea ? 3 : 1)
          * ((level + ORDER.indexOf(kind)) % 3 === 0 ? 2.2 : 1)])
      const wet = (kind: string) => kind === 'lake' || kind === 'ship'
      let kind = options.length ? weighted(rng, options) as EntranceKind : 'portal'
      const e: Entrance = { x: round(s.x), z: round(s.z), rot: round(Math.atan2(dx, dz)), kind, paths: [i] }
      if (wet(kind)) {
        const pool = this.landing(s, dx, dz, kind === 'ship', rng)
        if (pool) e.fluid = pool.fluid
        else kind = e.kind = near ? 'sky' : used.has('burrow') ? 'portal' : 'burrow'
      }
      seen.set(key, e)
      this.entrances.push(e)
      if (kind === 'sky' || kind === 'portal' || wet(kind)) continue
      // Keep the ground behind the mouth free of trees and hills.
      const back = { x: s.x - dx * 1.6, z: s.z - dz * 1.6 }
      this.addItem({ x: back.x, z: back.z, r: 2.1, kind: 'land', i: -1 })
      this.flats.push([round(back.x), round(back.z), 2.4])
    }
  }
  /** Water right behind the start of a road, for an army that wades ashore or lands from a ship: its shore lies just short of the
   * road's first step and it widens away from the battlefield. */
  private landing(s: Point, dx: number, dz: number, ship: boolean, rng: () => number): Pool | null {
    const depth = ship ? 5.4 : 3.7, wide = ship ? 3.6 : 3.4
    const c = { x: s.x - dx * (depth + .2), z: s.z - dz * (depth + .2) }
    const n = 32, a0 = Math.atan2(dx, dz), ph = [rng() * 6.28, rng() * 6.28]
    const points: Point[] = []
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, fwd = Math.cos(a), side = Math.sin(a)
      const wobble = 1 + .07 * Math.sin(3 * a + ph[0]) + .06 * Math.sin(5 * a + ph[1]) - .06
      let r = 1 / Math.hypot(fwd / depth, side / wide) * (fwd > .9 ? 1 : wobble)
      const ux = Math.sin(a0 + a), uz = Math.cos(a0 + a)
      for (let t = 1; t <= r; t += .25) {
        const x = c.x + ux * t, z = c.z + uz * t
        if (this.at(this.pad, x, z) < PAD_RADIUS + .8 || (hyp({ x, z }, s) > 1.7 && this.at(this.road, x, z) < ROAD_HALF + .3)) { r = t - .3; break }
      }
      points.push({ x: round(c.x + ux * Math.max(.6, r)), z: round(c.z + uz * Math.max(.6, r)) })
    }
    // A bank that had to be pulled in too far leaves no room to land.
    const room = points.filter(p => hyp(p, c) > (ship ? 2.6 : 2.2)).length
    if (room < n * .7) return null
    const pool: Pool = { fluid: this.seaLine?.fluid ?? this.fluid(this.style.fluid), x: round(c.x), z: round(c.z), points }
    this.pools.push(pool)
    this.markPool(pool)
    return pool
  }

  // ------------------------------------------------------------ vignettes
  private context(kind: VignetteKind, p: Point) {
    let s = 0
    const wet = this.at(this.wet, p.x, p.z)
    this.near(p.x, p.z, 7, item => {
      if (item.i < 0) return
      const model = this.decor[item.i].model, d = hyp(item, p)
      if ((kind === 'woodcutter' || kind === 'hunter') && HARVEST[model]?.kind === 'wood' && d > 2.4 && d < 5.5) s += .45
      if (kind === 'goblins' && (model === 'crystal' || model === 'mine' || model === 'cart' || model === 'rock' || model === 'bigcrystal') && d < 7) s += .6
      if ((kind === 'goats' || kind === 'prospector' || kind === 'rockspirits') && HEIGHTS.has(model)) s += .6
      if (kind === 'rockspirits' && HARVEST[model]?.kind === 'stone') s += .3
      if ((kind === 'monkeys' || kind === 'herbalist') && HARVEST[model]?.kind === 'wood' && d > 2.4) s += .3
    })
    if (kind === 'woodcutter' || kind === 'hunter') s = Math.min(s, 2.5)
    if (kind === 'goblins') s = Math.min(s, 3)
    if (kind === 'goats' || kind === 'prospector' || kind === 'rockspirits' || kind === 'monkeys' || kind === 'herbalist') s = Math.min(s, 2.4)
    if ((kind === 'frogs' || kind === 'penguins') && wet < 6) s += 3 - Math.abs(wet - 3.5) * .4
    return s
  }
  private crowd(p: Point, r: number) {
    let n = 0
    this.near(p.x, p.z, r + 3, item => { if ((item.kind === 'grove' || item.kind === 'frame') && hyp(item, p) < r + item.r * .5) n++ })
    return n
  }
  private fixedNear(p: Point, r: number) {
    return !this.near(p.x, p.z, r + 4.5, item => !((item.kind === 'land' || item.kind === 'feature') && hyp(item, p) < r + item.r))
  }
  /** The largest size a scene can have at a spot without crowding the road, pads, water or anything built. */
  private sceneSize(p: Point) {
    const road = Math.min(this.at(this.road, p.x, p.z), distanceToPaths(p, this.input.paths)) - ROAD_HALF - .25
    const room = Math.min(road, this.at(this.pad, p.x, p.z) - PAD_RADIUS - .3, this.at(this.wet, p.x, p.z) - .2, hyp(p, this.input.castle) - 3.4)
    return SCENE_SIZES.find(s => room >= SCENE_REACH * s && !this.fixedNear(p, SCENE_REACH * s)) ?? SCENE_SIZES[SCENE_SIZES.length - 1]
  }
  /** Room beside the road for every spot of the map's wonder, close to the part of the road it asks for. It stands rather on the
   * far side, where neither road nor towers hide it, and where most roads run together. Trees in the way are felled; a landmark,
   * water, a pad or another road is not. Nor is the piece of road an earthquake will close: nobody walks there afterwards. On a map
   * with several roads each spot picks its own, unless one push has to carry on to the next. Draws nothing from the scenery's
   * random numbers. */
  placeWonder({ spots: wanted, play }: WonderDef) {
    const chained = play.kind === 'domino' || play.kind === 'pair'
    const { paths, lanes, castle, detours } = this.input
    const roads = paths.slice(0, lanes), spots: WonderPlace[] = [], pads: Point[] = []
    const closes = (lane: number, i: number) => detours.some(d => d.base === lane && i > d.from - 3 && i < d.to + 3)
    const inside = (p: Point, m: number) => p.x > m && p.x < this.W - m && p.z > m && p.z < this.H - m
    const padAt = (p: Point) => inside(p, 1.6) && this.at(this.road, p.x, p.z) >= ROAD_HALF + PAD_RADIUS + .3 && this.at(this.road, p.x, p.z) <= 4.6
      && this.at(this.pad, p.x, p.z) >= PAD_RADIUS * 2 + .5 && this.at(this.keep, p.x, p.z) >= PAD_RADIUS && hyp(p, castle) >= 4.6
      && this.at(this.wet, p.x, p.z) >= PAD_RADIUS + .3 && !this.fixedNear(p, PAD_RADIUS) && pads.every(q => hyp(p, q) >= 3)
    /** A place for an ally's tower beside a spot. */
    const padBeside = (c: Point, r: number) => {
      let best: Point | null = null, bestD = Infinity
      for (let d = r + PAD_RADIUS + .15; d <= r + PAD_RADIUS + 3; d += .35) for (let a = 0; a < 24; a++) {
        const p = { x: c.x + Math.cos(a / 12 * Math.PI) * d, z: c.z + Math.sin(a / 12 * Math.PI) * d }
        if (!padAt(p) || spots.some(s => hyp(s, p) < s.r + PAD_RADIUS + .2)) continue
        const cost = d + this.crowd(p, PAD_RADIUS) * .2 + Math.abs(this.at(this.road, p.x, p.z) - 3) * .3
        if (cost < bestD) { bestD = cost; best = p }
      }
      return best
    }
    for (const want of wanted) {
      type Seat = { x: number; z: number; r: number; lane: number; i: number; score: number }
      let seat: Seat | undefined, pad: Point | null = null
      for (const [shrink, reach] of [[1, .14], [.85, .2], [.72, .3], [.62, .45]]) {
        const r = want.r * shrink, seats: Seat[] = []
        for (let lane = 0; lane < (chained ? 1 : lanes); lane++) for (let road = roads[lane], end = road.length - 1, i = Math.max(4, Math.round((want.at - reach) * end)); i <= Math.min(end - 4, (want.at + reach) * end); i += 2) {
          if (closes(lane, i)) continue
          const p = road[i], a = road[i - 2], b = road[i + 2], l = hyp(a, b) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l
          const traffic = roads.filter(o => o !== road && distanceToPaths(p, [o]) < 1.2).length
          for (const side of [-1, 1]) for (const off of [0, .5, 1, 1.7, 2.5]) {
            const d = ROAD_HALF + r * .9 + .15 + off, x = p.x - dz * d * side, z = p.z + dx * d * side, c = { x, z }
            if (!inside(c, r * .8 + .2) || this.at(this.road, x, z) < ROAD_HALF + r * .9 + .1 || this.at(this.pad, x, z) < PAD_RADIUS + r + .05) continue
            if (this.at(this.keep, x, z) < r * .8 || this.at(this.wet, x, z) < r * .85 || this.fixedNear(c, r * .85)) continue
            if (spots.some(s => hyp(s, c) < s.r + r + 1.4) || pads.some(q => hyp(q, c) < PAD_RADIUS + r + .2)) continue
            seats.push({ x, z, r, lane, i, score: -Math.abs(i / end - want.at) * 26 - off * 1.1 - this.crowd(c, r) * .22 + (z < p.z ? 1.5 : 0) + traffic * 1.4 - lane * .1 })
          }
        }
        seats.sort((a, b) => b.score - a.score)
        const good = seats.find(s => !want.pad || padBeside(s, s.r))
        if (good) { seat = good; if (want.pad) pad = padBeside(good, good.r); break }
        // Without room for the ally's tower a smaller seat elsewhere may still have some.
        seat ??= seats[0]
      }
      if (!seat) throw new Error(`No room for the wonder of level ${this.input.level}`)
      const road = roads[seat.lane], p = road[seat.i], gap = hyp(p, seat), off = seat.r * .8 + .4
      let along = 0
      for (let i = 1; i <= seat.i; i++) along += hyp(road[i - 1], road[i])
      const clear = (c: Point, r: number) => {
        const doomed: Item[] = []
        this.near(c.x, c.z, r + 4, item => { if ((item.kind === 'grove' || item.kind === 'frame') && hyp(item, c) < r + item.r * .7) doomed.push(item) })
        for (const item of doomed) this.removeItem(item)
        this.addItem({ x: c.x, z: c.z, r, kind: 'feature', i: -1 })
      }
      clear(seat, seat.r + .15)
      const place: WonderPlace = { x: round(seat.x), z: round(seat.z), r: round(seat.r), path: seat.lane, along: round(along), pad: -1,
        rot: round(Math.max(-1.1, Math.min(1.1, Math.atan2(p.x - seat.x, p.z - seat.z)))),
        stand: { x: round(seat.x + (p.x - seat.x) / gap * off), z: round(seat.z + (p.z - seat.z) / gap * off) } }
      if (pad) {
        clear(pad, PAD_RADIUS + .2)
        this.stamp(this.pad, pad.x, pad.z, 12)
        place.pad = pads.length
        pads.push({ x: round(pad.x), z: round(pad.z) })
      }
      spots.push(place)
    }
    return { spots, pads }
  }
  /** Ambient scenes in spots that suit them: woodcutters at a grove's edge, frogs by the water, goblins by crystals. */
  placeVignettes(order: VignetteKind[]) {
    const WANTED = 4
    const { castle, starts, caves, paths } = this.input
    const entrances: Point[] = [...starts, ...caves]
    // Busy maps with many roads and pads get a last, tighter pass, out to the field's edges, so every map has its little scenes.
    for (const pass of [0, 1, 2]) {
      const road = ROAD_HALF + [3.2, 2.5, 2.45][pass], padGap = PAD_RADIUS + [2.9, 2.3, 1.6][pass]
      const edge = pass < 2 ? 3 : 1.5, step = pass < 2 ? 1.5 : 1, apart = pass < 2 ? 9 : 6
      const spots: (Point & { size: number })[] = []
      for (let x = edge; x <= this.W - edge; x += step) for (let z = edge; z <= this.H - edge; z += step) {
        const p = { x, z }
        if (this.at(this.road, x, z) < road || this.at(this.pad, x, z) < padGap) continue
        if (hyp(p, castle) < (pass < 2 ? 6.5 : 5.5) || entrances.some(e => hyp(e, p) < (pass < 2 ? 5.5 : 4.5))) continue
        if (this.at(this.wet, x, z) < (pass < 2 ? 2.5 : 1.8) || this.heightAt(x, z) > .2) continue
        if (this.fixedNear(p, pass < 2 ? 2.4 : 1.9) || distanceToPaths(p, paths) < ROAD_HALF + 2.45) continue
        spots.push({ ...p, size: this.sceneSize(p) })
      }
      for (const kind of order) {
        if (this.vignettes.length >= WANTED) break
        if (this.vignettes.some(v => v.kind === kind)) continue
        let best: Point | null = null, bestScore = -Infinity
        for (const p of spots) {
          if (this.vignettes.some(v => hyp(v, p) < apart)) continue
          const s = Math.min(this.at(this.road, p.x, p.z), 7) * .3 + this.context(kind, p) - this.crowd(p, 2.5) * .45 + this.rng() * 1.5 + p.size * 3
          if (s > bestScore) { bestScore = s; best = p }
        }
        if (!best) continue
        const b = best, size = this.sceneSize(b), reach = SCENE_REACH * size
        // Grove and frame pieces in the way make room.
        const doomed: Item[] = []
        this.near(b.x, b.z, 6, item => { if ((item.kind === 'grove' || item.kind === 'frame') && hyp(item, b) < reach + .1 + item.r * .6) doomed.push(item) })
        for (const item of doomed) this.removeItem(item)
        this.vignettes.push({ kind, x: round(b.x), z: round(b.z), rot: round((this.rng() - .5) * .9), size })
        this.addItem({ x: b.x, z: b.z, r: Math.max(2.4, reach), kind: 'feature', i: -1 })
      }
      if (this.vignettes.length >= 2) break
    }
  }

  // --------------------------------------------------------------- finish
  finish(): PlannedScene {
    const { W, H, input } = this
    const eligible = (d: Decor) => !!HARVEST[d.model] && !d.y && !d.tilt && d.x >= .8 && d.x <= W - .8 && d.z >= .8 && d.z <= H - .8
      && distanceToPaths(d, input.paths) >= ROAD_HALF + 1.1 && input.pads.every(q => hyp(q, d) >= PAD_RADIUS + 1.1)
    // Every map needs a few things to chop or quarry.
    let count = this.decor.filter(d => d.model && eligible(d)).length
    for (let tries = 0; count < 6 && tries < 12; tries++) {
      const model = weighted(this.rng, tries % 2 ? this.theme.rocks : this.theme.trees)
      const p = this.findSpot(.8, () => this.rng(), { gap: 1.2, padGap: 1.2, step: 2 })
      if (!p) break
      const i = this.add(model, p.x, p.z, { kind: 'grove' })
      if (eligible(this.decor[i])) count++
    }
    const decor = this.decor.filter(d => d.model)
    const nodes: ResourceNode[] = []
    decor.forEach((d, index) => {
      if (!eligible(d)) return
      const h = HARVEST[d.model]
      nodes.push({ decor: index, kind: h.kind, x: d.x, z: d.z, r: round(h.r * d.scale), h: round(h.h * d.scale), hits: h.hits,
        gold: harvestGold(h.gold, input.level) })
    })
    const focus = this.focus ?? { x: round(W / 2), z: round(H / 2), r: 2 }
    const scene: SceneDef = {
      site: this.site.key, mood: this.site.mood, weather: this.site.weather, focus,
      pools: this.pools, rivers: this.rivers, bridges: this.bridges, patches: this.patches,
      // Rain turns a dirt road to mud.
      road: this.style.road === 'dirt' && this.site.weather.includes('rain') ? 'mud' : this.style.road, street: this.style.street,
      relief: this.theme.relief, seed: this.noiseSeed, flats: this.flats, castle: this.castle,
    }
    if (this.massifLine) scene.massif = this.massifLine
    if (this.seaLine) scene.sea = this.seaLine
    if (this.wallPlan) scene.wall = this.wallPlan
    // Nobody walks up the mountainside or out into the sea.
    let reach: EdgeLine | undefined
    const line = this.massifLine ?? this.seaLine
    if (line) {
      reach = { x0: line.x0, step: line.step, z: line.z.map((_, i) => {
        const x = line.x0 + i * line.step
        return round(Math.max(this.massifLine ? edgeAt(this.massifLine, x) + .6 : -99, this.seaLine ? edgeAt(this.seaLine, x) + .5 : -99))
      }) }
    }
    return { decor, nodes, vignettes: this.vignettes, entrances: this.entrances, scene, reach }
  }
}
