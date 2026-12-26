// Everything that flies. A shot is a dozen numbers the battle wrote down when it was fired; the flash at the barrel, the
// way through the air, the trail, the impact and the light it throws on the ground are all worked out on the graphics card.
// Thousands of shots at once are one draw call.
import * as THREE from 'three'
import { UNITS } from './content'
import { FLY, GUNS, SHOT_FIELDS, type ShotLog } from './crowd'
import type { Battle, Struct } from './engine'
import type { Kit, Muzzle } from './kit'
import { LEVEL_SIZE } from './plinth'
import type { ShotLook } from './types'

type RGB = readonly [number, number, number]
/**
 * Puts something a little closer to the camera than it is, so it lies on top of what it touches, without moving it on
 * screen. Works for the flat view from above and for the one with depth alike; there `w` is the distance.
 */
export const LAY = /* glsl */`
  vec4 lay(vec4 q, float near) { vec4 p = projectionMatrix * q, n = projectionMatrix * (q + vec4(0., 0., near, 0.)); if (n.w > .05) p.z = n.z * p.w / n.w; return p; }
  /** Where a point seen by the camera ends up in the picture, up to a factor. */
  vec2 seen(vec4 q) { return projectionMatrix[2][3] < -.5 ? q.xy / max(.1, -q.z) : q.xy; }
  vec2 toward(vec4 q, vec4 r) { vec2 way = seen(r) - seen(q); return length(way) > .00001 ? normalize(way) : vec2(1., 0.); }`
/** Heart and rim of the light, then the same for the other side when a race fights itself. */
type Tint = readonly [RGB, RGB, RGB, RGB]
const TINTS = {
  brass: [[1, .92, .62], [1, .5, .1], [1, .86, .92], [1, .16, .42]],
  laser: [[.88, .97, 1], [.16, .56, 1], [1, .9, .8], [1, .2, .1]],
  flame: [[1, .84, .42], [1, .3, .04], [1, .74, .9], [.95, .12, .5]],
  rocket: [[1, .93, .74], [1, .52, .14], [1, .86, .96], [1, .2, .5]],
  acid: [[.87, .95, .74], [.46, .59, .36], [1, .86, .66], [.8, .45, .17]],
  bone: [[1, .97, .84], [.95, .74, .42], [.9, 1, 1], [.3, .8, .95]],
  plasma: [[.89, .84, 1], [.42, .33, .72], [.98, .93, .89], [.74, .48, .3]],
  relic: [[.86, 1, .97], [.06, .92, .78], [.86, 1, .97], [.06, .92, .78]],
  merc: [[1, 1, .84], [1, .78, .16], [1, 1, .84], [1, .78, .16]],
  sun: [[1, .84, .36], [1, .62, .08], [1, .74, .66], [1, .34, .46]],
  dawn: [[1, .9, .52], [1, .54, .05], [1, .84, .8], [1, .26, .42]],
  red: [[1, .42, .3], [1, .06, .05], [.96, .56, 1], [.86, .1, .92]],
  ember: [[1, .66, .34], [1, .13, .05], [.98, .66, 1], [.8, .16, .96]],
  dark: [[1, .42, .34], [1, .05, .07], [.95, .55, 1], [.66, .1, 1]],
  star: [[.5, .94, 1], [1, .36, .86], [1, .88, .46], [.56, .42, 1]],
  blaze: [[1, .93, .84], [1, .34, .6], [1, .96, .8], [.7, .4, 1]],
  aurora: [[.32, 1, .8], [.96, .32, .9], [1, .86, .4], [.5, .4, 1]],
} satisfies Record<string, Tint>

/** Ways through the air. A pillar comes down from the sky once the light has gathered, a rail leaves rings behind, a void is a beam that swallows light. */
const FORMS = { BOLT: 0, BEAM: 1, ROCKET: 2, GLOB: 3, SHELL: 4, FLAME: 5, FORK: 6, CUT: 7, STOMP: 8, COMET: 9, PILLAR: 10, RAIL: 11, VOID: 12, CURTAIN: 13, GLARE: 14 } as const
const BURSTS = { NONE: 0, SPARK: 1, BLAST: 2, SPLASH: 3, STAR: 4, CHIPS: 5, PUFF: 6, SLASH: 7, HALO: 8, IMPLODE: 9, SHARDS: 10 } as const
/** What flies at the tip: a ball of light, a spinning disc, a burning stone, a crystal, a mine. */
const HEADS = { BALL: 0, DISC: 1, ROCK: 2, CRYSTAL: 3, MINE: 4 } as const
const { BOLT, BEAM, ROCKET, GLOB, SHELL, FLAME, FORK, CUT, STOMP, COMET, PILLAR, RAIL, VOID, CURTAIN, GLARE } = FORMS, { NONE, SPARK, BLAST, SPLASH, STAR, CHIPS, PUFF, SLASH, HALO, IMPLODE, SHARDS } = BURSTS, { DISC, ROCK, CRYSTAL, MINE } = HEADS
/** In place of an arc: comes down from the sky instead of out of a barrel. */
const SKY = -1
interface Style {
  form: number; tint: keyof typeof TINTS
  /** Metres: thickness, visible length, height of the arc per metre of way or `SKY`. */
  width: number; long?: number; arc?: number
  /** Size of the flash at the barrel, of the impact, and its kind. */
  muzzle: number; hit: number; burst: number; hitLast?: number
  /** Seconds a beam or a trail stays. */
  last?: number
  /** Light on the ground, smoke of the trail, how far a missile swings out, size of what flies at the tip. */
  light?: number; smoke?: number; sway?: number; head?: number; shape?: number
  /** Two strands wound around each other. */
  braid?: number
  /** Every beam has a colour of its own, as out of a prism. */
  prism?: number
}
const STYLES: Record<ShotLook, Style> = {
  // ---- the humans
  tracer: { form: BOLT, tint: 'brass', width: .15, long: 1.5, muzzle: .62, hit: .52, burst: SPARK, light: .32 },
  twin: { form: BOLT, tint: 'brass', width: .17, long: 1.9, muzzle: .72, hit: .55, burst: SPARK, light: .32 },
  autogun: { form: BOLT, tint: 'brass', width: .2, long: 2.2, muzzle: .95, hit: .68, burst: SPARK, light: .4 },
  gauss: { form: BOLT, tint: 'brass', width: .3, long: 4.2, muzzle: 1.7, hit: 1.15, burst: SPARK, light: .6 },
  snipe: { form: BEAM, tint: 'laser', width: .17, last: .42, muzzle: 1, hit: .85, burst: SPARK, light: .5 },
  rocket: { form: ROCKET, tint: 'rocket', width: .17, last: .34, sway: .1, smoke: .5, head: .42, muzzle: .7, hit: .95, burst: BLAST, light: .6 },
  hive: { form: ROCKET, tint: 'rocket', width: .18, last: .42, sway: .42, smoke: .55, head: .5, muzzle: .9, hit: 1.15, burst: BLAST, light: .7 },
  barrage: { form: ROCKET, tint: 'rocket', width: .3, last: .62, sway: .34, smoke: .62, head: .95, muzzle: 1.8, hit: 1.9, burst: BLAST, hitLast: .46, light: .9 },
  shell: { form: SHELL, tint: 'rocket', width: .2, last: .3, arc: .2, smoke: .35, head: .62, muzzle: 1.7, hit: 2.4, burst: BLAST, hitLast: .5, light: 1 },
  bomb: { form: SHELL, tint: 'rocket', width: .14, last: .18, arc: 0, smoke: .3, head: .5, muzzle: 0, hit: 2.4, burst: BLAST, hitLast: .5, light: 1 },
  nova: { form: SHELL, tint: 'laser', width: .7, last: .8, arc: .22, smoke: .7, head: 2.2, muzzle: 3.6, hit: 3.6, burst: STAR, hitLast: .5, light: 1.4 },
  flame: { form: FLAME, tint: 'flame', width: 1.15, last: .42, muzzle: 0, hit: 0, burst: NONE, light: .7 },
  laser: { form: BEAM, tint: 'laser', width: .34, last: .2, muzzle: 1.1, hit: 1, burst: STAR, light: .8 },
  broadside: { form: BEAM, tint: 'laser', width: .3, last: .17, muzzle: 1, hit: .95, burst: STAR, light: .75 },
  lance: { form: BEAM, tint: 'laser', width: 1.15, last: .52, muzzle: 3.4, hit: 2.6, burst: STAR, hitLast: .5, light: 1.5 },
  // ---- the swarm
  claw: { form: CUT, tint: 'bone', width: 0, muzzle: 0, hit: .8, burst: SLASH, hitLast: .2 },
  blade: { form: CUT, tint: 'acid', width: 0, muzzle: 0, hit: .95, burst: SLASH, hitLast: .22 },
  acid: { form: GLOB, tint: 'acid', width: .2, long: 1.3, arc: .1, head: .36, muzzle: .5, hit: .8, burst: SPLASH, hitLast: .3, light: .42 },
  spine: { form: BOLT, tint: 'bone', width: .13, long: 1.15, muzzle: .35, hit: .5, burst: CHIPS, light: .12 },
  segment: { form: BOLT, tint: 'acid', width: .17, long: 1.1, muzzle: .42, hit: .6, burst: SPLASH, light: .3 },
  barb: { form: BOLT, tint: 'bone', width: .15, long: 1.3, muzzle: .3, hit: .55, burst: CHIPS, light: .12 },
  spit: { form: BOLT, tint: 'bone', width: .26, long: 3, muzzle: 1.2, hit: 1.05, burst: CHIPS, light: .3 },
  plasma: { form: BEAM, tint: 'plasma', width: .46, last: .28, braid: 1, muzzle: 1, hit: 1.1, burst: STAR, light: .85 },
  glow: { form: BEAM, tint: 'acid', width: .15, last: .34, braid: .45, muzzle: .55, hit: .65, burst: STAR, light: .5 },
  spore: { form: GLOB, tint: 'acid', width: .34, long: 2.6, arc: .26, head: .8, muzzle: 1.3, hit: 2.3, burst: PUFF, hitLast: .8, light: .7 },
  stomp: { form: STOMP, tint: 'bone', width: 0, muzzle: 0, hit: 3.4, burst: NONE, hitLast: .5, light: 1 },
  arc: { form: FORK, tint: 'plasma', width: .3, last: .24, muzzle: .6, hit: .85, burst: STAR, light: .7 },
  lash: { form: FORK, tint: 'plasma', width: .7, last: .4, muzzle: 1.6, hit: 1.6, burst: STAR, hitLast: .4, light: 1.1 },
  larva: { form: ROCKET, tint: 'acid', width: .16, last: .5, sway: .5, smoke: .12, head: .5, muzzle: .7, hit: 1.2, burst: SPLASH, hitLast: .36, light: .6 },
  gland: { form: ROCKET, tint: 'acid', width: .22, last: .7, sway: .4, smoke: .14, head: .8, muzzle: 1.5, hit: 1.8, burst: SPLASH, hitLast: .42, light: .8 },
  boil: { form: GLOB, tint: 'acid', width: .75, long: 5, arc: .22, head: 1.5, muzzle: 2.4, hit: 3.4, burst: SPLASH, hitLast: .6, light: 1.2 },
  plague: { form: GLOB, tint: 'plasma', width: 1.1, long: 9, arc: .24, head: 2.6, muzzle: 3.6, hit: 5, burst: PUFF, hitLast: 1.1, light: 1.4 },
  // ---- the radiant
  gleam: { form: BEAM, tint: 'sun', width: .15, last: .24, muzzle: .62, hit: .6, burst: HALO, hitLast: .26, light: .36 },
  refract: { form: BEAM, tint: 'sun', prism: 1, width: .2, last: .38, muzzle: .9, hit: .85, burst: HALO, hitLast: .3, light: .5 },
  disc: { form: ROCKET, tint: 'sun', width: .24, last: .15, sway: .14, head: .62, shape: DISC, muzzle: .7, hit: 1.1, burst: HALO, hitLast: .34, light: .55 },
  flare: { form: GLARE, tint: 'sun', width: 2, last: .34, muzzle: 1.3, hit: 0, burst: NONE, light: .8 },
  twinray: { form: BEAM, tint: 'sun', width: .17, last: .17, muzzle: .75, hit: .65, burst: HALO, hitLast: .24, light: .42 },
  sunfall: { form: PILLAR, tint: 'dawn', width: .95, last: .6, muzzle: 2, hit: 2.6, burst: HALO, hitLast: .62, light: 1.2 },
  spectrum: { form: BEAM, tint: 'sun', prism: 1, width: .24, last: .36, muzzle: 1.1, hit: 1.05, burst: HALO, hitLast: .32, light: .6 },
  corona: { form: BEAM, tint: 'dawn', width: .8, last: .42, muzzle: 2.8, hit: 2.4, burst: HALO, hitLast: .48, light: 1.3 },
  feather: { form: BEAM, tint: 'sun', width: .13, last: .2, muzzle: .7, hit: .7, burst: HALO, hitLast: .24, light: .3 },
  glimmer: { form: BEAM, tint: 'dawn', width: .2, last: .36, muzzle: .6, hit: .75, burst: HALO, hitLast: .4, light: .6 },
  sunbomb: { form: SHELL, tint: 'dawn', width: .4, last: .2, arc: 0, head: 1.15, muzzle: 0, hit: 2.9, burst: HALO, hitLast: .62, light: 1.4 },
  dawn: { form: BEAM, tint: 'dawn', width: .42, last: .26, muzzle: 1.5, hit: 1.4, burst: HALO, hitLast: .34, light: .9 },
  daybreak: { form: PILLAR, tint: 'dawn', width: 1.7, last: .85, muzzle: 4, hit: 4, burst: HALO, hitLast: .8, light: 1.6 },
  pinray: { form: BEAM, tint: 'sun', width: .24, last: .15, muzzle: 1.2, hit: 1.15, burst: HALO, hitLast: .26, light: .6 },
  petal: { form: ROCKET, tint: 'sun', width: .3, last: .34, sway: .42, head: .95, shape: CRYSTAL, muzzle: 1.4, hit: 1.8, burst: HALO, hitLast: .42, light: .85 },
  sunlance: { form: BEAM, tint: 'dawn', width: 1.35, last: .62, muzzle: 3.8, hit: 2.6, burst: HALO, hitLast: .55, light: 1.5 },
  solar: { form: PILLAR, tint: 'dawn', width: 2.1, last: 1, muzzle: 3.4, hit: 4.4, burst: HALO, hitLast: .9, light: 1.7 },
  newsun: { form: SHELL, tint: 'dawn', width: 1.3, last: .9, arc: .22, head: 3.4, muzzle: 4, hit: 5, burst: HALO, hitLast: .9, light: 1.7 },
  zenithray: { form: BEAM, tint: 'dawn', width: .52, last: .3, muzzle: 2, hit: 1.6, burst: HALO, hitLast: .36, light: 1 },
  // ---- the dark machines
  redbolt: { form: BOLT, tint: 'red', width: .14, long: 1.35, muzzle: .55, hit: .5, burst: SPARK, light: .3 },
  rail: { form: RAIL, tint: 'red', width: .52, last: .5, muzzle: 1.1, hit: .95, burst: IMPLODE, hitLast: .3, light: .5 },
  dartlet: { form: ROCKET, tint: 'ember', width: .14, last: .32, sway: .36, smoke: .42, head: .38, muzzle: .6, hit: .9, burst: BLAST, light: .5 },
  saw: { form: CUT, tint: 'ember', width: 0, muzzle: 0, hit: 1, burst: SLASH, hitLast: .18 },
  twinred: { form: BOLT, tint: 'red', width: .17, long: 1.8, muzzle: .66, hit: .56, burst: SPARK, light: .34 },
  slug: { form: RAIL, tint: 'red', width: .95, last: .6, arc: .05, head: .7, muzzle: 2, hit: 2.6, burst: BLAST, hitLast: .5, light: 1.1 },
  swarmlet: { form: ROCKET, tint: 'ember', width: .13, last: .36, sway: .6, smoke: .34, head: .36, muzzle: .5, hit: .95, burst: BLAST, light: .5 },
  annihilate: { form: VOID, tint: 'dark', width: 1.25, last: .55, muzzle: 3, hit: 2.6, burst: IMPLODE, hitLast: .5, light: 1.1 },
  shadow: { form: BOLT, tint: 'dark', width: .24, long: 2.6, muzzle: .7, hit: .85, burst: IMPLODE, hitLast: .26, light: .4 },
  burner: { form: BOLT, tint: 'ember', width: .15, long: 1.2, muzzle: .5, hit: .62, burst: SPARK, light: .4 },
  mine: { form: SHELL, tint: 'ember', width: .1, last: .1, arc: 0, head: .85, shape: MINE, muzzle: 0, hit: 2.5, burst: BLAST, hitLast: .5, light: 1.1 },
  railbroad: { form: RAIL, tint: 'red', width: .95, last: .62, muzzle: 2.2, hit: 1.9, burst: IMPLODE, hitLast: .42, light: 1 },
  flock: { form: ROCKET, tint: 'ember', width: .19, last: .5, sway: .62, smoke: .42, head: .58, muzzle: 1, hit: 1.4, burst: BLAST, hitLast: .34, light: .8 },
  redhail: { form: BOLT, tint: 'red', width: .27, long: 3.4, muzzle: 1.3, hit: 1.1, burst: SPARK, light: .6 },
  quiver: { form: ROCKET, tint: 'ember', width: .28, last: .62, sway: .42, smoke: .55, head: .9, muzzle: 1.7, hit: 1.9, burst: BLAST, hitLast: .46, light: .9 },
  voidbeam: { form: VOID, tint: 'dark', width: 1.7, last: .72, muzzle: 3.8, hit: 2.9, burst: IMPLODE, hitLast: .6, light: 1.3 },
  longrail: { form: RAIL, tint: 'red', width: 1.7, last: .95, head: 1.3, muzzle: 3.6, hit: 3.4, burst: BLAST, hitLast: .6, light: 1.5 },
  singularity: { form: SHELL, tint: 'dark', width: 1, last: .9, arc: .2, smoke: .4, head: 3, muzzle: 3.6, hit: 6, burst: IMPLODE, hitLast: 1, light: 1.5 },
  blackray: { form: VOID, tint: 'dark', width: .72, last: .36, muzzle: 2, hit: 1.8, burst: IMPLODE, hitLast: .4, light: 1 },
  // ---- the meteor folk
  comet: { form: COMET, tint: 'star', width: .19, long: 2.2, arc: .05, head: .36, muzzle: .5, hit: .78, burst: SHARDS, hitLast: .28, light: .42 },
  arrow: { form: COMET, tint: 'star', width: .16, long: 5, arc: .03, muzzle: .8, hit: .9, burst: SHARDS, hitLast: .3, light: .45 },
  crystal: { form: COMET, tint: 'star', width: .17, long: 1.3, arc: .08, head: .56, shape: CRYSTAL, muzzle: .5, hit: 1, burst: SHARDS, hitLast: .32, light: .45 },
  ram: { form: CUT, tint: 'star', width: 0, muzzle: 0, hit: 1.6, burst: SHARDS, hitLast: .3 },
  twincomet: { form: COMET, tint: 'star', width: .17, long: 2, head: .32, muzzle: .55, hit: .72, burst: SHARDS, hitLast: .26, light: .42 },
  meteor: { form: SHELL, tint: 'blaze', width: .55, last: .5, arc: SKY, smoke: .34, head: 1.05, shape: ROCK, muzzle: 1.6, hit: 2.8, burst: BLAST, hitLast: .5, light: 1.2 },
  antler: { form: COMET, tint: 'star', width: .17, long: 2, sway: .5, head: .4, muzzle: .9, hit: 1.05, burst: SHARDS, hitLast: .32, light: .55 },
  quake: { form: STOMP, tint: 'star', width: 0, muzzle: 0, hit: 4, burst: NONE, hitLast: .55, light: 1.1 },
  hurl: { form: SHELL, tint: 'blaze', width: .34, last: .36, arc: .2, smoke: .26, head: 1, shape: ROCK, muzzle: 0, hit: 2.3, burst: SHARDS, hitLast: .5, light: 1 },
  dartlight: { form: COMET, tint: 'star', width: .16, long: 2.6, muzzle: .5, hit: .8, burst: SHARDS, hitLast: .26, light: .36 },
  glitter: { form: COMET, tint: 'star', width: .15, long: 1.4, sway: .34, head: .3, muzzle: .4, hit: .85, burst: SHARDS, hitLast: .3, light: .5 },
  skyfall: { form: SHELL, tint: 'blaze', width: .5, last: .24, arc: 0, smoke: .2, head: 1.35, shape: ROCK, muzzle: 0, hit: 3, burst: BLAST, hitLast: .55, light: 1.3 },
  songwave: { form: COMET, tint: 'star', width: .27, long: 3.4, sway: .58, head: .62, muzzle: 1.1, hit: 1.35, burst: SHARDS, hitLast: .36, light: .8 },
  supernova: { form: SHELL, tint: 'star', width: .8, last: .7, arc: .16, head: 1.9, muzzle: 2.8, hit: 4.2, burst: SHARDS, hitLast: .75, light: 1.5 },
  starhail: { form: COMET, tint: 'star', width: .3, long: 5.4, arc: SKY, head: .5, muzzle: 1.4, hit: 1.4, burst: SHARDS, hitLast: .32, light: .75 },
  cometflock: { form: COMET, tint: 'star', width: .32, long: 4, sway: .42, head: .8, muzzle: 1.5, hit: 1.9, burst: SHARDS, hitLast: .42, light: .9 },
  aurora: { form: CURTAIN, tint: 'aurora', width: 1.5, last: .85, muzzle: 2.4, hit: 1.9, burst: SHARDS, hitLast: .5, light: 1 },
  gravity: { form: SHELL, tint: 'blaze', width: .7, last: .6, arc: .2, smoke: .3, head: 1.9, shape: ROCK, muzzle: 2.2, hit: 4, burst: BLAST, hitLast: .6, light: 1.5 },
  starfall: { form: SHELL, tint: 'blaze', width: 1.6, last: 1, arc: SKY, smoke: .5, head: 4, muzzle: 3.4, hit: 6, burst: SHARDS, hitLast: 1, light: 1.7 },
  starray: { form: BEAM, tint: 'star', width: .5, last: .32, braid: .8, muzzle: 1.6, hit: 1.6, burst: SHARDS, hitLast: .4, light: 1 },
  fallen: { form: COMET, tint: 'star', width: .22, long: 2.8, arc: .42, head: .46, muzzle: .7, hit: 1.05, burst: SHARDS, hitLast: .32, light: .55 },
  // ---- whoever was here before them
  relic: { form: BEAM, tint: 'relic', width: .24, last: .2, muzzle: .8, hit: .75, burst: STAR, light: .6 },
  ancient: { form: BEAM, tint: 'relic', width: .6, last: .34, muzzle: 1.8, hit: 1.9, burst: STAR, hitLast: .4, light: 1.1 },
  merc: { form: BOLT, tint: 'merc', width: .15, long: 1.3, muzzle: .6, hit: .5, burst: SPARK, light: .3 },
  colossus: { form: SHELL, tint: 'relic', width: 1, last: .8, arc: .2, smoke: .22, head: 2.8, muzzle: 6.5, hit: 9, burst: HALO, hitLast: .7, light: 2 },
  rock: { form: SHELL, tint: 'rocket', width: 1.25, last: .7, arc: 0, smoke: .5, head: 3.4, shape: ROCK, muzzle: 0, hit: 8, burst: BLAST, hitLast: .7, light: 2 },
}
/** Shots that end in something the big effects have to play: an explosion, a cloud, a splash of acid. */
const HEAVY = new Set<ShotLook>(['shell', 'bomb', 'nova', 'barrage', 'lance', 'spore', 'boil', 'plague', 'gland', 'lash', 'ancient',
  'sunfall', 'corona', 'sunbomb', 'daybreak', 'petal', 'sunlance', 'solar', 'newsun', 'slug', 'annihilate', 'mine', 'railbroad', 'quiver', 'voidbeam', 'longrail', 'singularity',
  'meteor', 'hurl', 'skyfall', 'supernova', 'cometflock', 'aurora', 'gravity', 'starfall', 'quake'])
/** The heaviest shots fly as real models. */
export const WARHEADS: Partial<Record<ShotLook, string>> = { nova: 'warhead', plague: 'sporeball', newsun: 'newborn', singularity: 'voidcore', starfall: 'asteroid' }
/** Where something that falls out of the sky comes from, seen from where it lands. */
export const HIGH = [-15, 46, -9] as const
/** A warhead on its way; `arc` is how high it climbs. */
export interface Launch { at: number; flight: number; from: readonly [number, number, number]; to: readonly [number, number, number]; arc: number; look: ShotLook; side: number }
export interface Landing { at: number; x: number; y: number; high: number; look: ShotLook; side: number; r: number; building: boolean }

const SIZE = 5000, SEGMENTS = 10, PAGES = 6
/** Seconds until nothing of a shot is left. */
const LASTING = GUNS.map(({ look }) => { const { last = 0, hitLast = .22, form } = STYLES[look]; return Math.max(last, hitLast, .14) + (form === ROCKET || form === SHELL ? last : form === COMET ? .25 : 0) })
/** So many shots at once are a light exchange, and so many fill the air. */
const THIN = 250, THICK = 1500
/** Every promotion of whoever fires makes flash, beam and burst this much bigger. */
const BIGGER = .14

/** One page per gun and palette with everything the shader has to know. */
function book(mirror: boolean, beam?: string): THREE.DataTexture {
  // Light of one's own choice for the first army: mostly in the glow, only a breath of it in the white heart.
  const own = beam ? new THREE.Color(beam) : null, dyed = (rgb: readonly number[], share: number) => own ? [rgb[0] + (own.r - rgb[0]) * share, rgb[1] + (own.g - rgb[1]) * share, rgb[2] + (own.b - rgb[2]) * share] : rgb
  const rows = GUNS.length * 2, data = new Float32Array(PAGES * rows * 4)
  for (let side = 0; side < 2; side++) GUNS.forEach(({ look }, gun) => {
    const s = STYLES[look], tint: Tint = TINTS[s.tint], other = mirror && side ? 2 : 0
    data.set([s.form, s.width, s.long ?? 1, s.arc ?? 0, ...(side ? tint[other] : dyed(tint[other], .22)), s.muzzle, ...(side ? tint[other + 1] : dyed(tint[other + 1], .8)), s.hit, s.burst, s.hitLast ?? .22, s.last ?? .2, s.light ?? 0, s.smoke ?? 0, s.sway ?? 0, s.head ?? 0, s.braid ?? 0, s.shape ?? 0, s.prism ?? 0, 0, 0], (side * GUNS.length + gun) * PAGES * 4)
  })
  const texture = new THREE.DataTexture(data, PAGES, rows, THREE.RGBAFormat, THREE.FloatType)
  texture.needsUpdate = true
  return texture
}

const NAMES = Object.entries({ ...FORMS, ...BURSTS, ...HEADS }).map(([name, n]) => `#define ${name} ${n}`).join('\n')
const VERTEX = /* glsl */`
  ${NAMES}
  attribute vec3 spot; attribute vec4 from; attribute vec4 to; attribute vec4 what;
  uniform sampler2D uBook; uniform float uTime; uniform float uPx; uniform float uLight; uniform float uShy;
  varying vec2 vP; varying vec4 vLife; flat varying vec4 vMode; flat varying vec3 vCore; flat varying vec3 vRim; flat varying float vShape;
  ${LAY}
  /** Right in front of a deep camera, light looks no larger than from this far away, or a single flash would fill the picture. */
  float shy(vec4 q) { return uShy > 0. ? clamp(-q.z / uShy, .05, 1.) : 1.; }
  float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  vec4 page(int k) { return texelFetch(uBook, ivec2(k, int(what.x + .5)), 0); }
  vec3 a, d, across; float far, bow, swing, lift;
  vec3 way(float s) {
    float w = sin(s * 3.14159); vec3 p = a + d * s;
    p.y += bow * far * 4. * s * (1. - s) + lift * w; p += across * swing * w;
    return p;
  }
  void main() {
    gl_Position = vec4(2., 2., 2., 1.);
    float t = uTime - from.w, flight = to.w, part = spot.z;
    if (t < 0.) return;
    vec4 p0 = page(0), p1 = page(1), p2 = page(2), p3 = page(3), p4 = page(4), p5 = page(5);
    int form = int(p0.x + .5);
    float seed = hash(from.x * 3.17 + from.z * 7.71 + from.w * 1.37), last = p3.z, big = 1. + what.y * ${BIGGER};
    a = from.xyz; bow = p0.w;
    // Some come down from the sky, always from the same quarter.
    if (bow < -.5) { bow = 0.; if (part < .5 || part > 3.5) a = to.xyz + vec3(${HIGH.map(n => n.toFixed(1)).join(', ')}) * (.8 + .4 * seed) + vec3(6. * hash(seed * 17.) - 3., 0., 6. * hash(seed * 29.) - 3.); }
    d = to.xyz - a; far = max(.3, length(d.xz)); across = vec3(-d.z, 0., d.x) / far;
    // Missiles fan out and close in again.
    swing = (hash(seed * 91.3) - .5) * 2. * p4.y * min(far, 16.); lift = (.35 + hash(seed * 37.1)) * p4.y * min(far, 16.) * .55;
    vCore = p1.rgb; vRim = p2.rgb; vMode = vec4(part, p0.x, p3.x, seed); vP = spot.xy; vLife = vec4(0., p4.x, p4.w, far); vShape = p5.x;
    if (p5.y > .5) { vRim = mix(vRim, .5 + .5 * cos(6.2832 * (hash(seed * 53.) + vec3(0., .67, .33))), .85); vCore = mix(vec3(1.), vRim, .22); }
    if (part < .5) {
      // ---- the way: a ribbon that always faces the camera
      if (form == CUT || form == STOMP) return;
      float u = spot.x, s, half_ = p0.y * big, x = 0., y = 0.;
      vec3 here, next;
      if (form == PILLAR) {
        // A thin line while the light gathers, then all of it at once.
        float life = t < flight ? t / flight - 1. : (t - flight) / last;
        if (life > 1.) return;
        vLife.x = life; half_ *= life < 0. ? .16 : (1. - life * .5) * min(1., .35 + life * 14.);
        here = to.xyz + vec3(0., (u * 1.02 - .02) * 38., 0.); next = here + vec3(0., 1., 0.);
      } else {
        if (form == BOLT || form == GLOB || form == COMET) {
          float tip = t / max(flight, .001), tail = tip - p0.z * (1. + (big - 1.) * 1.6) / length(d);
          if (tail > 1.) return;
          s = clamp(mix(tail, tip, u), 0., 1.); vLife.x = u; half_ *= form == COMET ? .12 + .88 * u : .35 + .65 * u;
        } else if (form == RAIL) {
          float tip = min(1., t / max(flight, .001)), life = max(0., t - flight) / last;
          if (life > 1.) return;
          vLife.x = life; s = u * tip;
        } else if (form == ROCKET || form == SHELL) {
          // The trail starts where its oldest puff still hangs in the air and ends at the tip.
          float tip = min(1., t / max(flight, .001)), tail = max(0., (t - last) / max(flight, .001));
          if (tail >= 1.) return;
          s = mix(tail, tip, u); float age = t - s * flight; vLife.x = age / last; half_ *= .55 + 2.1 * vLife.x * step(.05, p4.x) + .4 * smoothstep(.12, 0., vLife.x);
        } else {
          float life = t / last;
          if (life > 1.) return;
          vLife.x = life; s = u;
          if (form == FLAME || form == GLARE) { s = u * (1.12 + .1 * seed); half_ *= (.1 + u) * (.55 + .6 * life); }
          else if (form == FORK) {
            float k = floor(u * 10. + .5), beat = floor(uTime * 24.), loose = min(1., 5. * min(u, 1. - u)) * min(1.5, .35 + far * .07);
            x = (hash(k * 7.13 + seed * 91. + beat * 3.7) - .5) * 1.7 * loose; y = (hash(k * 3.31 + seed * 57. + beat * 5.3) - .5) * 1.2 * loose;
          } else if (form == CURTAIN) {
            float loose = min(1., 5. * min(u, 1. - u)); x = sin(u * 8. + seed * 6.28 + uTime * 4.) * .7 * loose; y = (sin(u * 5. + seed * 9. - uTime * 3.) * .5 + 1.2) * loose; half_ *= .35 + .65 * loose;
          } else half_ *= 1. - life * .55;
        }
        here = way(s) + across * x; here.y += y; next = way(s + .03);
      }
      vec4 q = viewMatrix * vec4(here, 1.); vec2 along = toward(q, viewMatrix * vec4(next, 1.));
      float w = projectionMatrix[2][3] < -.5 ? max(.1, -q.z) : 1.;
      // A pillar right in front of a low camera would burn out the whole picture, so it is slim there.
      if (form == PILLAR && projectionMatrix[2][3] < -.5) half_ *= clamp((-(viewMatrix * vec4(to.xyz, 1.)).z - 4.) / 24., .1, 1.);
      // No other trail takes up more than about a seventh of the picture's height, however close it passes the lens.
      else if (uShy > 0.) half_ = min(half_, w * .07);
      q.xy += vec2(-along.y, along.x) * spot.y * max(half_, uPx * w * 1.4);
      gl_Position = lay(q, 1.4); return;
    }
    vec3 at; float size, life;
    if (part < 1.5) {
      // ---- the flash at the barrel, leaning the way the shot goes, or a glint where light is thrown
      size = p1.w * big; life = t / (.07 + size * .022);
      if (life > 1. || size < .01) return;
      bool glint = form == BEAM || form == COMET || form == RAIL || form == VOID || form == CURTAIN || form == PILLAR || form == GLARE;
      vec4 q = viewMatrix * vec4(from.xyz, 1.); vec2 along = toward(q, viewMatrix * vec4(from.xyz + (to.xyz - from.xyz) * .05, 1.));
      vLife.x = life; q.xy += (glint ? spot.xy * .8 : along * (spot.x + .55) + vec2(-along.y, along.x) * spot.y * .62) * size * shy(q) * (.75 + .35 * life);
      gl_Position = lay(q, 1.7); return;
    }
    float since = t - flight;
    if (part < 2.5) {
      // ---- the impact
      size = p2.w * big; life = since / p3.y;
      if (since < 0. || life > 1. || size < .01 || p3.x < .5) return;
      vLife.x = life; at = to.xyz; vec4 q = viewMatrix * vec4(at, 1.);
      q.xy += spot.xy * size * shy(q) * (what.w > .5 ? 1.25 : 1.); gl_Position = lay(q, 1.8); return;
    }
    if (part < 3.5) {
      // ---- its light on the ground
      size = (p2.w * 2.3 + .5) * big; life = since / (p3.y * 1.25);
      float power = p3.w * (to.y > 3. ? .3 : 1.) * uLight; at = to.xyz;
      if (form == FLAME || form == GLARE) { size = far * .62; life = t / last; since = t; at = a + d * .7; }
      if (form == PILLAR && since < 0.) { life = 1. - (1. + since / flight) * .7; since = 0.; size *= .45; }
      if (since < 0. || life > 1. || p3.w * uLight < .02) return;
      vLife.x = life; vLife.y = power;
      gl_Position = projectionMatrix * viewMatrix * vec4(at.x + spot.x * size, .09, at.z + spot.y * size, 1.); return;
    }
    // ---- what flies at the tip
    size = p4.z * (1. + (big - 1.) * .7); life = t / max(flight, .001);
    if (life > 1. || size < .01) return;
    vLife.x = life; vec4 q = viewMatrix * vec4(way(life), 1.); vec2 along = toward(q, viewMatrix * vec4(way(life + .02), 1.));
    float w = projectionMatrix[2][3] < -.5 ? max(.1, -q.z) : 1.;
    q.xy += (along * spot.x + vec2(-along.y, along.x) * spot.y) * max(size * shy(q), uPx * w * 2.4); gl_Position = lay(q, 1.6);
  }`
const FRAGMENT = /* glsl */`
  ${NAMES}
  varying vec2 vP; varying vec4 vLife; flat varying vec4 vMode; flat varying vec3 vCore; flat varying vec3 vRim; flat varying float vShape; uniform float uTime; uniform float uPure; uniform float uDense;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  /** Light on top of a little cover, so a dense stream keeps its colour instead of burning out to white. The fuller the air, the more every light covers instead of adding up. */
  vec4 glow(vec3 c, float g, float cover) { g *= 1. - .22 * uDense; return vec4(c * g, clamp(g * mix(cover, 1., uDense), 0., 1.)); }
  /** The white in the heart of a light, which gives way to its colour in the thick of a battle. */
  vec3 white() { return mix(vec3(1.), vCore, uDense * .8); }
  vec4 ribbon(int form, float seed) {
    float v = abs(vP.y), halo = (1. - v) * (1. - v), heart = smoothstep(.5, .12, v), life = vLife.x;
    if (form == BOLT) { float along = life * life; return glow(mix(vRim, vCore, heart), (halo * .55 + heart) * along * 1.25, .55); }
    if (form == COMET) {
      // White at the head, one colour behind it, another at the end, with glitter that falls off.
      float along = vP.x * vP.x, lit = step(.8, hash(floor(vec2(vP.x * 16. + seed * 7., vP.y * 2.6 + 9.)) + floor(uTime * 15.))) * vP.x * (1. - vP.x) * 4.;
      vec3 c = mix(mix(vRim, vCore, smoothstep(.2, .8, vP.x)), white(), heart * smoothstep(.62, 1., vP.x));
      return glow(c, (halo * .75 + heart * .8) * along * 1.35 + lit * halo * .8, .5);
    }
    if (form == BEAM) {
      float fade = (1. - life) * (1. - life);
      if (vLife.z > .01) {
        float w = vP.x * vLife.w * 1.9 - uTime * 26., one = smoothstep(.3, 0., abs(vP.y - sin(w) * .52)), two = smoothstep(.3, 0., abs(vP.y + sin(w) * .52));
        return glow(mix(vRim, vCore, min(1., one * two + max(one, two) * .55)), (max(one, two) + halo * .5) * fade * 1.5, .4);
      }
      float run = .82 + .18 * sin(vP.x * vLife.w * 2.4 - uTime * 48.);
      return glow(mix(vRim, vCore, heart), (halo * .75 + heart * 1.1) * fade * run * 1.35, .4);
    }
    if (form == PILLAR) {
      float high = smoothstep(1., .3, vP.x);
      if (life < 0.) return glow(mix(vRim, vCore, heart), (halo * .5 + heart) * (.25 + .6 * (1. + life)) * high, .3);
      float fade = (1. - life) * (1. - life), rays = .7 + .3 * noise(vec2(vP.y * 5. + seed * 30., vP.x * 7. - uTime * 4.));
      return glow(mix(vRim, vCore, heart), (halo * 1.1 + heart * 1.2) * fade * rays * high * 1.3, .42);
    }
    if (form == RAIL) {
      // A line as thin as a wire and the rings it has torn into the air, widening until they are gone.
      float left = 1. - life, core = smoothstep(.13, .02, v) * left * left * left, w = vP.x * vLife.w * 2.2 + seed * 6., wide = .2 + .74 * sqrt(life);
      float helix = smoothstep(.17, 0., abs(vP.y - sin(w) * wide)) + smoothstep(.17, 0., abs(vP.y + sin(w) * wide));
      return glow(mix(vRim, vCore, core), core * 2.1 + helix * left * .85 + halo * left * left * .45, .45);
    }
    if (form == VOID) {
      // Black in the middle, all its light is at the rim.
      // It runs out into a point at both ends, or one would see a black bar that is cut off.
      float left = 1. - life, tip = smoothstep(0., .1, vP.x) * smoothstep(1., .8, vP.x), wave = .82 + .18 * sin(vP.x * vLife.w * 1.7 - uTime * 40.), inner = .4 * wave * (.35 + .65 * left) * tip, rim = smoothstep(.2, 0., abs(v - inner - .08)), black = smoothstep(inner + .06, inner - .06, v) * min(1., left * 1.6);
      return vec4((vRim * halo * .9 + mix(vRim, vCore, rim) * rim * 1.5) * left * (1. - black * .92), max(black * .94, (rim + halo) * left * .34)) * min(1., tip * 2.5);
    }
    if (form == CURTAIN) {
      float fold = noise(vec2(vP.x * vLife.w * .45 + seed * 20., uTime * 1.6)), streak = .4 + .6 * noise(vec2(vP.x * vLife.w * 2.4 + seed * 9., vP.y * .7 + uTime * 2.4)), left = 1. - life;
      return glow(mix(vCore, vRim, smoothstep(-.8, .8, vP.y + (fold - .5) * .9)), (halo * .9 + smoothstep(.16, 0., abs(vP.y - .5 + fold)) * .8) * streak * left * min(1., .3 + life * 9.) * 1.7, .32);
    }
    if (form == GLARE) {
      float rays = .3 + .7 * noise(vec2(vP.y * 7. + seed * 40., uTime * 6. + seed * 9.)), g = smoothstep(1., .3, v) * smoothstep(1., .1, vP.x) * rays * (1. - life) * (1. - life);
      return glow(mix(vRim, vCore, min(1., g * 1.2)), g * 1.7, .32);
    }
    if (form == ROCKET || form == SHELL) {
      float burn = smoothstep(.2, 0., life), n = noise(vec2(vP.x * vLife.w * 1.1 + seed * 40., vP.y * 1.6 + life * 2.)), puff = smoothstep(1., .25, v + (n - .5) * .7) * (1. - life) * vLife.y * smoothstep(.02, .14, life);
      if (vLife.y < .2) return glow(mix(vRim, vCore, heart * burn), halo * (1. - life) * (1. - life) * 1.1 + burn * heart, .35);
      vec3 grey = mix(vec3(.5, .46, .5), vec3(.24, .23, .3), life);
      return vec4(grey * puff, puff) * (1. - uPure) + glow(mix(vRim, vCore, heart * burn), burn * (halo * .8 + heart) * 1.5, .3);
    }
    if (form == GLOB) { float along = life * life, drip = .7 + .5 * noise(vec2(vP.x * 9. + seed * 30., vP.y * 2.)); return glow(mix(vRim, vCore, heart * .6), (halo + heart * .5) * along * drip, .75); }
    if (form == FLAME) {
      // Tongues of fire that thin out and turn dark towards the end.
      float u = vP.x, n = noise(vec2(u * 5. - uTime * 11. + seed * 50., vP.y * 2.6)) * .62 + noise(vec2(u * 11. - uTime * 19., vP.y * 6. + seed * 9.)) * .38;
      float body = smoothstep(1., .35, v + (n - .5) * .9) * smoothstep(1., .62, u) * (1. - life * life), heat = clamp(1.25 - u * .95 - life * .5 + (n - .5) * .9 - v * .4, 0., 1.);
      vec3 c = mix(vRim * vec3(.42, .2, .3), vRim, smoothstep(.08, .4, heat)); c = mix(c, vCore, smoothstep(.45, .95, heat));
      return vec4(c * body * 1.15, body * .7);
    }
    float fade = (1. - life * life) * (hash(vec2(floor(uTime * 26.), seed * 77.)) > .25 ? 1. : .4), core = smoothstep(.34, .1, v);
    return glow(mix(vRim, white(), core), (halo * .8 + core) * fade * 1.2, .4);
  }
  vec4 impact(int kind, float seed) {
    float r = length(vP), life = vLife.x, left = 1. - life, a = atan(vP.y, vP.x) + seed * 6.2832;
    if (kind == SPARK) {
      float rays = pow(abs(cos(a * 3.5 + sin(a * 2. + seed * 40.))), 9.), out_ = smoothstep(.12 + life * .8, .02 + life * .8, r) * smoothstep(life * .75 - .12, life * .75 + .12, r + .1);
      float flash = smoothstep(.55, 0., r) * left * left; return glow(mix(vRim, vCore, flash), flash * 1.5 + rays * out_ * left * 1.2, .4);
    }
    if (kind == BLAST) {
      float n = noise(vP * 3.1 + seed * 60.) * .6 + noise(vP * 7.3 - seed * 30.) * .4, grown = .45 + .55 * (1. - left * left), body = smoothstep(1., .55, r / grown + (n - .45) * .75), heat = clamp(1.15 - life * 1.35 - r * .55 + (n - .5) * .9, 0., 1.);
      vec3 c = mix(vec3(.13, .1, .12), vRim * vec3(.8, .55, .5), smoothstep(.05, .3, heat)); c = mix(c, vRim, smoothstep(.25, .5, heat)); c = mix(c, vCore, smoothstep(.5, .9, heat));
      float cover = body * (1. - smoothstep(.55, 1., life)); return vec4(c * cover * (1. + heat * .5), cover * (.9 - heat * .35));
    }
    if (kind == SPLASH) {
      // A splash: drops thrown outwards around a pool that is gone at once.
      float sector = a / 6.2832 * 9., id = floor(sector), h = hash(vec2(id, seed * 91.)), reach = (.3 + .65 * h) * (1. - left * left), off = (fract(sector) - .5) * 6.2832 / 9. * r;
      float drop = smoothstep(.13 * left + .04, .03, length(vec2(off, r - reach))), pool = smoothstep(.62, .1, r + (noise(vP * 4. + seed * 9.) - .5) * .5) * left;
      return glow(mix(vRim, vCore, drop * .5 + pool * .4), drop * 1.1 * left + pool * .95, .7);
    }
    if (kind == STAR) {
      float ring = smoothstep(.13, 0., abs(r - .25 - life * .7)) * left, cross_ = max(smoothstep(.09, 0., abs(vP.x * cos(seed * 9.) + vP.y * sin(seed * 9.))), smoothstep(.09, 0., abs(vP.y * cos(seed * 9.) - vP.x * sin(seed * 9.)))) * smoothstep(1., .1, r) * left * left;
      float flash = smoothstep(.6, 0., r) * left; return glow(mix(vRim, vCore, flash * flash), flash * 1.2 + ring * .7 + cross_ * .9, .35);
    }
    if (kind == CHIPS) {
      float sector = a / 6.2832 * 6., h = hash(vec2(floor(sector), seed * 71.)), off = (fract(sector) - .5) * 6.2832 / 6. * r, reach = (.25 + .7 * h) * (1. - left * left);
      float chip = smoothstep(.07, .02, abs(off)) * smoothstep(.2, .1, abs(r - reach)) * left, dust = smoothstep(.5, 0., r) * left * left * .5; return glow(mix(vRim, vCore, chip), chip * 1.1 + dust, .75);
    }
    if (kind == PUFF) {
      float n = noise(vP * 2.6 + seed * 50. + vec2(0., -life * .8)) * .6 + noise(vP * 6.1 + seed * 20.) * .4, grown = .4 + .6 * sqrt(life), body = smoothstep(1., .3, r / grown + (n - .5) * .8) * left, bright = smoothstep(.55, .9, n + left * .3);
      vec3 c = mix(vRim * .42, mix(vRim, vCore, .3), bright); return vec4(c * body * .9, body * .62);
    }
    if (kind == HALO) {
      // A little sun: a disc that fades, a ring that widens, fine rays all around.
      float disc = smoothstep(.36, .16, r) * left, ring = smoothstep(.08, 0., abs(r - .4 - .42 * life)) * left, rays = pow(abs(cos(a * 5.)), 26.) * smoothstep(1., .3, r) * smoothstep(.22, .34, r) * left * left;
      return glow(mix(vRim, vCore, disc), disc * 1.45 + ring * .95 + rays * .85 + smoothstep(.8, 0., r) * left * left * .4, .4);
    }
    if (kind == IMPLODE) {
      // Falls in on itself: a ring that closes around a black heart, spikes of light where it goes out.
      float reach = .1 + .78 * left * left, ring = smoothstep(.11, 0., abs(r - reach)) * min(1., .4 + life * 4.) * min(1., left * 3.), black = smoothstep(.34, .2, r / (.35 + .65 * left)) * min(1., left * 2.2), spikes = pow(abs(cos(a * 2.5)), 34.) * smoothstep(1., .05, r) * left;
      return vec4((vRim * (ring * 1.25 + smoothstep(.9, .1, r) * left * .4) + mix(vRim, vCore, .6) * spikes * 1.2) * (1. - black * .9), max(black * .92, (ring + spikes) * .36));
    }
    if (kind == SHARDS) {
      // Splinters of crystal in both colours around a bright star.
      float sector = a / 6.2832 * 8., h = hash(vec2(floor(sector), seed * 71.)), off = (fract(sector) - .5) * 6.2832 / 8. * r, reach = (.22 + .62 * h) * (1. - left * left), long_ = abs(r - reach) / (.13 + .12 * h);
      float shard = smoothstep(.1 * max(0., 1. - long_), .02 * max(0., 1. - long_), abs(off)) * step(long_, 1.) * min(1., left * 1.6), flash = smoothstep(.5, 0., r) * left * left;
      float star = max(smoothstep(.07, 0., abs(vP.x)), smoothstep(.07, 0., abs(vP.y))) * smoothstep(.85, 0., r) * left * left;
      return glow(mix(mix(vRim, vCore, step(.5, fract(h * 7.))), white(), min(1., flash + star * .5)), shard * 1.3 + star * .9 + flash * 1.1, .5);
    }
    // Three claw marks, drawn in one sweep.
    vec2 p = mat2(cos(seed * 6.), sin(seed * 6.), -sin(seed * 6.), cos(seed * 6.)) * vP; float g = 0.;
    for (int k = -1; k < 2; k++) { float y = p.y - float(k) * .34 + p.x * p.x * .35, sweep = smoothstep(-1., 1., p.x) ; g += smoothstep(.1 * (1. - abs(p.x)), 0., abs(y)) * step(sweep, life * 2.4) * smoothstep(1., .7, abs(p.x)); }
    return glow(mix(vRim, vCore, .7), g * left * 1.6, .5);
  }
  /** What flies at the tip; x points the way it goes. */
  vec4 head(int shape, int form) {
    float r = length(vP), seed = vMode.w, g = smoothstep(1., .1, r);
    if (shape == DISC) {
      vec2 p = vec2(vP.x, vP.y / .62); float d = length(p), a = atan(p.y, p.x) + uTime * 24., rim = smoothstep(.17, 0., abs(d - .7));
      return glow(mix(vRim, vCore, rim), rim * (1. + .5 * cos(a * 5.)) + smoothstep(.74, .3, d) * (.55 + .25 * cos(a * 2.)) + g * .22, .62);
    }
    if (shape == ROCK) {
      float turn = uTime * 5. + seed * 20.; vec2 p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * vP * 1.5;
      float n = noise(p * 2.1 + seed * 30.) * .65 + noise(p * 5.3 + 7.) * .35, stone = smoothstep(.72, .62, r + (n - .5) * .34), crack = smoothstep(.07, .0, abs(n - .52)), ahead = smoothstep(-.5, .8, vP.x), fire = g * (.45 + 1.1 * ahead);
      vec3 body = vec3(.2, .16, .28) * (.55 + n) + vRim * crack * 1.5 + mix(vRim, vCore, .5) * ahead * smoothstep(.35, .7, r) * .9;
      return vec4(body * stone * (1. - uPure * .5) + mix(vRim, vCore, ahead * .6) * fire * (1. - stone), max(stone * .96, fire * .3));
    }
    if (shape == CRYSTAL) {
      float d = abs(vP.x) * .62 + abs(vP.y) * 1.7, body = smoothstep(.62, .52, d), edge = smoothstep(.12, 0., abs(d - .5)), light = vP.y > 0. ? .85 : .35;
      return glow(mix(vRim, mix(vCore, vec3(1.), edge * .6), max(edge, light)), body * (.75 + light * .5) + edge * .5 + g * .22, .75);
    }
    if (shape == MINE) {
      float ball = smoothstep(.56, .48, r), lamp = .55 + .45 * sin(uTime * 34. + seed * 9.), ring = smoothstep(.09, 0., abs(r - .5)), eye = smoothstep(.2, .08, r) * lamp;
      return vec4(vec3(.09, .08, .11) * ball * (1. + vP.y) + mix(vRim, vCore, .3) * (ring * .9 + eye * 1.6) + vRim * g * lamp * .4 * (1. - ball), max(ball * .97, g * .2));
    }
    // Something glowing with a bright side towards the tip.
    float heart = smoothstep(.52, .2, length(vP - vec2(.12, 0.)));
    if (form == COMET || form == SHELL && vLife.y < .1) return glow(mix(mix(vRim, vCore, g), white(), heart), g * g * .8 + heart * 1.1, .4);
    return glow(mix(vRim, vCore, heart * (.55 + .45 * smoothstep(.3, -.2, vP.y - vP.x))), g * g * .75 + heart, form == GLOB ? .95 : .35);
  }
  void main() {
    float part = vMode.x, r = length(vP), life = vLife.x; int form = int(vMode.y + .5); vec4 c;
    if (part < .5) c = ribbon(form, vMode.w);
    else if (part < 1.5) {
      if (form == BEAM || form == COMET || form == RAIL || form == VOID || form == CURTAIN || form == PILLAR || form == GLARE) {
        float left = 1. - life, star = max(smoothstep(.1, 0., abs(vP.y)) * smoothstep(1., 0., abs(vP.x)), smoothstep(.1, 0., abs(vP.x)) * smoothstep(1., 0., abs(vP.y))), ball = smoothstep(.55, 0., r);
        c = glow(mix(vRim, vCore, min(1., ball + star * .4)), (ball * 1.4 + star * .9) * left, .3);
      } else {
        vec2 p = vec2((vP.x + .55) * .62, vP.y); float tongue = smoothstep(1. - max(0., p.x) * .85, 0., abs(p.y) * 2.4) * smoothstep(-.3, 0., p.x) * smoothstep(1., .1, p.x), ball = smoothstep(.6, 0., length(vec2(p.x * 1.5, p.y)));
        float g = max(tongue, ball) * (1. - life); c = glow(mix(vRim, vCore, g), g * 1.5, .3);
      }
    } else if (part < 2.5) c = impact(int(vMode.z + .5), vMode.w);
    else if (part < 3.5) {
      if (form == STOMP) {
        // The ground jumps where a giant sets its foot down.
        float e = 1. - (1. - life) * (1. - life), ring = smoothstep(.1, 0., abs(r - e * .85)) * (1. - life), dust = smoothstep(e, e * .4, r) * (1. - life) * .5 * noise(vP * 6. + vMode.w * 40.);
        c = vec4(vec3(.62, .52, .44) * (ring * .7 + dust), ring * .3 + dust * .8);
      } else { float g = smoothstep(1., 0., r); g *= g * (1. - life) * vLife.y; c = vec4(mix(vRim, vCore, .15) * g * .62, 0.); }
    } else c = head(int(vShape + .5), form);
    if (max(max(c.r, c.g), max(c.b, c.a)) < .004) discard;
    gl_FragColor = vec4(min(c.rgb, 1.6), min(c.a, 1.));
  }`

export class Shots {
  readonly mesh: THREE.Mesh
  /** What the big effects have to play, in the order it was fired. */
  readonly landings: Landing[] = []
  /** Warheads that fly as real models. */
  readonly launches: Launch[] = []
  private readonly data = new Float32Array(SIZE * SHOT_FIELDS)
  private readonly buffer = new THREE.InstancedInterleavedBuffer(this.data, SHOT_FIELDS).setUsage(THREE.DynamicDrawUsage)
  private readonly geometry = new THREE.InstancedBufferGeometry()
  private readonly material: THREE.ShaderMaterial
  private readonly pages: THREE.DataTexture
  private count = 0
  private readonly seen = [0, 0]
  /** The barrels of every kind of soldier at each of its four levels. */
  private readonly barrels: Muzzle[][][]; private turn = 0
  /** How much larger than life the troops are drawn; their barrels move along. */
  private readonly sizes: readonly number[]
  enlarge = 1
  /** How far the buildings are turned towards the camera. */
  spin = 0

  constructor(private readonly kit: Kit, battle: Battle, beam?: string) {
    this.pages = book(battle.sides[0].race === battle.sides[1].race, beam)
    this.barrels = UNITS.map(unit => [1, 2, 3, 4].map(level => kit.has(unit.id) ? kit.muzzles(unit.id, level) : []))
    this.sizes = UNITS.map(unit => unit.giant ? 1 : unit.r < .5 ? 1.24 : unit.r < .7 ? 1.12 : 1.06)
    const spots: number[] = [], index: number[] = []
    for (let k = 0; k <= SEGMENTS; k++) { spots.push(k / SEGMENTS, -1, 0, k / SEGMENTS, 1, 0); if (k < SEGMENTS) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2) }
    // The light on the ground comes first, so everything else lies on top of it.
    const first: number[] = []
    for (const part of [3, 1, 2, 4]) { const at = spots.length / 3; spots.push(-1, -1, part, 1, -1, part, 1, 1, part, -1, 1, part); (part === 3 ? first : index).push(at, at + 1, at + 2, at, at + 2, at + 3) }
    this.geometry.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); this.geometry.setAttribute('spot', this.geometry.attributes.position); this.geometry.setIndex([...first, ...index])
    for (const [name, at] of [['from', 0], ['to', 4], ['what', 8]] as const) this.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, at))
    this.geometry.instanceCount = 0
    this.material = new THREE.ShaderMaterial({ uniforms: { uBook: { value: this.pages }, uTime: { value: 0 }, uPx: { value: .1 }, uLight: { value: 1 }, uShy: { value: 0 }, uPure: { value: 0 }, uDense: { value: 0 } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
    this.mesh = new THREE.Mesh(this.geometry, this.material)
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 6
  }

  /** Copies whatever is new and lets go of what is over. */
  sync(battle: Battle) {
    const { data } = this, { time } = battle
    let n = 0
    for (let i = 0; i < this.count; i++) {
      const at = i * SHOT_FIELDS
      if (data[at + 3] + data[at + 7] + LASTING[data[at + 8] % GUNS.length] < time) continue
      if (n !== i) data.copyWithin(n * SHOT_FIELDS, at, at + SHOT_FIELDS)
      n++
    }
    this.count = n
    this.take(battle, battle.crowd.log, 0); this.take(battle, battle.crowd.heavy, 1)
    this.geometry.instanceCount = this.count
    this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.count * SHOT_FIELDS); this.buffer.needsUpdate = true
  }
  private take(battle: Battle, log: ShotLog, which: number) {
    const { data } = this
    for (let k = Math.max(this.seen[which], log.count - log.size); k < log.count; k++) {
      const s = (k % log.size) * SHOT_FIELDS, d = log.data, type = d[s + 10], gun = d[s + 8], side = d[s + 9], { look, splash } = GUNS[gun]
      const tx = d[s + 3], ty = d[s + 4], far = Math.hypot(tx - d[s], ty - d[s + 1]) || 1, sin = (tx - d[s]) / far, cos = (ty - d[s + 1]) / far
      let x = d[s], y = d[s + 1], high = d[s + 2]
      // The last number tells whether a building is hit and how far whoever fired has been promoted.
      const building = d[s + 11] & 1, rank = d[s + 11] >> 1, home = type === -1 ? battle.structs.find(o => Math.abs(o.x - x) < .01 && Math.abs(o.y - y) < .01) : undefined
      const barrel = type >= 0 ? this.barrels[type][rank] : home ? this.kit.muzzles(modelOf(home, battle), home.level) : null
      if (barrel?.length) {
        // Barrels take turns.
        const { at, turns } = barrel[this.turn++ % barrel.length], size = type >= 0 ? this.sizes[type] * (UNITS[type].giant ? 1 : this.enlarge) : home!.kind === 'core' ? 1 : LEVEL_SIZE[home!.level - 1]
        const [mx, my, mz] = at
        if (type >= 0 || turns) { x += (mx * cos + mz * sin) * size; y += (mz * cos - mx * sin) * size } else { const c = Math.cos(this.spin), n = Math.sin(this.spin); x += (mx * c + mz * n) * size; y += (mz * c - mx * n) * size }
        high = my * size + (type >= 0 && UNITS[type].armor === 'air' ? FLY : 0)
      } else if (type >= 0) { x += sin * UNITS[type].r; y += cos * UNITS[type].r }
      if (WARHEADS[look] && type === -1) {
        const { arc = 0 } = STYLES[look], sky = arc === SKY
        this.launches.push({ at: d[s + 6], flight: d[s + 7], from: sky ? [tx + HIGH[0] * 1.4, HIGH[1] * 1.4, ty + HIGH[2] * 1.4] : [x, high, y], to: [tx, d[s + 5], ty], arc: sky ? 0 : far * 4 * arc, look, side })
      }
      if (HEAVY.has(look)) this.landings.push({ at: d[s + 6] + d[s + 7], x: tx, y: ty, high: d[s + 5], look, side, r: splash ?? 1, building: building > 0 })
      if (this.count >= SIZE) continue
      data.set([x, high, y, d[s + 6], tx, d[s + 5], ty, d[s + 7], gun + (side === 1 ? GUNS.length : 0), rank, type, building], this.count++ * SHOT_FIELDS)
    }
    this.seen[which] = log.count
  }
  /** A shot out of no barrel, for the picture alone. */
  add(look: ShotLook, side: number, from: readonly [number, number, number], to: readonly [number, number, number], at: number, flight: number) {
    const gun = GUNS.findIndex(own => own.look === look)
    if (gun < 0 || this.count >= SIZE) return
    this.data.set([...from, at, ...to, flight, gun + (side === 1 ? GUNS.length : 0), 0, -1, 0], this.count++ * SHOT_FIELDS); this.geometry.instanceCount = this.count
    this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, this.count * SHOT_FIELDS); this.buffer.needsUpdate = true
  }
  /** `px` is how many metres one pixel of the screen covers. */
  frame(time: number, px: number, light: number) {
    const { uniforms } = this.material
    uniforms.uTime.value = time; uniforms.uPx.value = px; uniforms.uLight.value = light
    uniforms.uDense.value += (Math.min(1, Math.max(0, (this.count - THIN) / (THICK - THIN))) - uniforms.uDense.value) * .06
  }
  /** Metres in front of the camera within which light is drawn smaller; 0 for none. */
  set shy(metres: number) { this.material.uniforms.uShy.value = metres }
  /** For the glow: light without smoke, and nothing thinner than the pixels of a small picture. */
  shine(on: boolean, px: number) { const { uniforms } = this.material; uniforms.uPx.value = px; uniforms.uPure.value = on ? 1 : 0 }
  get live() { return this.count }
  dispose() { this.geometry.dispose(); this.material.dispose(); this.pages.dispose() }
}
/** The model of a building. */
export const modelOf = (s: Struct, battle: Battle) => s.kind === 'core' ? 'core-' + battle.sides[s.side as 0 | 1].race.id : s.kind === 'turret' ? 'outpost' : s.def!.id
