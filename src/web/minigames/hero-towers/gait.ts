// How bodies move: a small vertex shader swings the legs of instanced models, so a whole crowd can walk with one draw call.
// Soldiers stride with a leg each side, beasts trot or gallop, spiders and crabs ripple their legs in a wave, slimes squash and
// stretch, and robes and tails trail behind. Each instance carries its own step, twist and lean.
import * as THREE from 'three'

export type GaitKind = 'stride' | 'trot' | 'gallop' | 'crawl' | 'ooze' | 'robe' | 'tail' | 'still'
export interface Gait {
  kind: GaitKind
  /** Height under which the legs (or the cloth) move, in model units. */
  hem: number
  /** How far a foot swings either way, and how high it lifts. */
  step: number
  lift: number
  /** Beasts: the line between front and back legs. Crawlers: where a leg leaves the body and where it ends, to the side. */
  a?: number
  b?: number
  /** Turn of the shoulders against the hips with each step. */
  twist?: number
  /** Metres per whole cycle at scale 1; from the step length when left out. */
  cycle?: number
  /** Bounce of the whole body with each step, its roll from side to side, and how far it wanders off a straight line. */
  bob: number
  roll: number
  weave?: number
}
const stride = (hem: number, step: number, o: Partial<Gait> = {}): Gait => ({ kind: 'stride', hem, step, lift: step * .7, twist: .1, bob: .05, roll: .05, ...o })
const beast = (kind: 'trot' | 'gallop', hem: number, step: number, a: number, o: Partial<Gait> = {}): Gait =>
  ({ kind, hem, step, lift: step * .6, a, twist: 0, bob: kind === 'gallop' ? .1 : .04, roll: .03, ...o })
const crawl = (a: number, b: number, step: number, o: Partial<Gait> = {}): Gait =>
  ({ kind: 'crawl', hem: 0, step, lift: step * .9, a, b, twist: 0, bob: .02, roll: .03, weave: .12, ...o })
const robe = (hem: number, o: Partial<Gait> = {}): Gait => ({ kind: 'robe', hem, step: .05, lift: .09, twist: .06, cycle: 1.1, bob: .05, roll: .05, ...o })
/** Wheels, shells and dolls: nothing bends, the whole of it rocks or hops. */
const rigid = (o: Partial<Gait> = {}): Gait => ({ kind: 'still', hem: 0, step: 0, lift: 0, twist: 0, cycle: 1.3, bob: .012, roll: .014, ...o })
const tail = (a: number, step: number): Gait => ({ kind: 'tail', hem: 0, step, lift: 0, a, twist: 0, cycle: 1.4, bob: .04, roll: .05 })

/** Measured from the models: hem heights and leg positions are theirs. */
const GAITS: Record<string, Gait> = {
  // Little ones waddle and hop.
  grunt: stride(.1, .09, { bob: .09, roll: .13 }), imp: stride(.08, .07, { bob: .11, roll: .12 }), gremlin: stride(.08, .07, { bob: .13, roll: .14, weave: .08 }),
  emberling: stride(.09, .07, { bob: .1, roll: .1 }), raider: stride(.1, .1, { bob: .08, roll: .08 }),
  // Drilled troops: a crisp, level step so a rank moves as one.
  ironvanguard: stride(.27,.14,{bob:.026,twist:.035}), hexhunter: stride(.22,.14,{bob:.049,twist:.12}),
  siegecaller: stride(.24,.125,{bob:.047,roll:.06}), duskmarshal: stride(.32,.16,{bob:.042,twist:.09}),
  windbanner: stride(.24, .13, { bob: .04, twist: .07 }), tidepriest: stride(.16, .1, { bob: .045, twist: .04 }),
  stormchief: stride(.3, .13, { bob: .03, twist: .06 }),
  absorbguard: stride(.23,.1,{bob:.03,twist:.04}), wardweaver: stride(.18,.09,{bob:.05,twist:.07}),
  pikeling: stride(.2, .12, { bob: .05, roll: .03, twist: .06 }), legionary: stride(.28, .15, { bob: .035, roll: .015, twist: .05 }),
  terracotta: stride(.3, .13, { bob: .03, roll: .05, twist: .03 }),
  orc: stride(.14, .13, { roll: .1 }), knight: stride(.14, .12, { roll: .05 }), shaman: stride(.1, .09, { roll: .07 }), crossbow: stride(.14, .12),
  drummer: stride(.14, .12, { bob: .07, roll: .1 }), aegis: stride(.14, .11, { bob: .03, roll: .08 }), skeleton: stride(.26, .17, { bob: .06, roll: .06, twist: .16 }),
  hurler: stride(.16, .15, { roll: .1 }), bloodlord: stride(.38, .2, { bob: .04, roll: .04 }),
  // Heavies roll from foot to foot.
  golem: stride(.36, .17, { bob: .06, roll: .11 }), troll: stride(.32, .18, { bob: .06, roll: .1, twist: .14 }), magmabrute: stride(.42, .2, { bob: .06, roll: .11 }),
  mosshulk: stride(.5, .22, { bob: .07, roll: .1, twist: .06 }), ogre: stride(.34, .22, { roll: .09 }), ratking: stride(.3, .2, { roll: .08 }), yeti: stride(.42, .26, { roll: .09, twist: .14 }),
  minotaur: stride(.5, .28, { roll: .06 }), piratecaptain: stride(.45, .22, { roll: .08 }), demon: stride(.55, .28, { roll: .05 }), demonking: stride(.5, .28, { roll: .05 }),
  treantking: stride(.56, .24, { roll: .08 }), warlord: beast('trot', .4, .28, 0, { bob: .06 }),
  // Beasts.
  wolf: beast('gallop', .26, .17, -.05), boarrider: beast('gallop', .3, .15, -.08, { bob: .08 }), boar: beast('gallop', .3, .15, -.08, { bob: .08 }),
  bear: beast('trot', .42, .16, 0, { bob: .05, roll: .05 }), deer: beast('gallop', .36, .2, 0, { bob: .1 }),
  foxspirit: beast('gallop', .36, .24, 0, { bob: .08, weave: .1 }), rat: beast('gallop', .11, .07, -.05, { bob: .05, weave: .1 }),
  hydra: beast('trot', .3, .2, .1, { roll: .05 }), tortoise: beast('trot', .3, .16, .05, { roll: .06 }),
  // Many legs.
  spider: crawl(.14, .42, .13, { bob: .03 }), scarab: crawl(.16, .28, .07, { bob: .02, weave: .16 }), crab: crawl(.7, 1.3, .22, { roll: .05 }),
  scorpion: crawl(.55, 1.1, .22, { roll: .04, weave: .06 }), krakenspawn: crawl(.35, 1.1, .24, { roll: .05, bob: .05 }),
  // Blobs and robes.
  slime: { kind: 'ooze', hem: 0, step: .16, lift: 0, twist: 0, cycle: .8, bob: .1, roll: .04 },
  slimeking: { kind: 'ooze', hem: 0, step: .09, lift: 0, twist: 0, cycle: 2.2, bob: .1, roll: .03 },
  mudling: { kind: 'ooze', hem: 0, step: .12, lift: 0, twist: 0, cycle: .9, bob: .05, roll: .08 },
  wraith: robe(.6, { step: .08, lift: .16, bob: .1, weave: .12 }), warlock: robe(.45), medic: robe(.4), summoner: robe(.45), lich: robe(.9, { step: .12, lift: .16, bob: .08 }),
  // Tails of the big flyers.
  dragon: tail(-.4, .16), wyvern: tail(-.3, .13), phoenix: tail(-.3, .1), gargoyle: tail(-.15, .06),
  // Rivals: each walks as its trade demands. The pavise never sways, the runner bounds, the copper sentinel is stiff in the knees.
  pavise: stride(.16, .1, { bob: .03, roll: .05, twist: 0 }), vaulter: stride(.3, .2, { bob: .08, roll: .03, twist: .04 }),
  ironhide: beast('trot', .3, .16, -.05, { bob: .05, roll: .07 }), softfist: stride(.09, .09, { bob: .03, roll: .11, twist: .05 }),
  nightwalker: stride(.17, .15, { bob: .025, roll: .02, twist: .06, weave: .1 }), titan: stride(.8, .25, { bob: .06, roll: .09, twist: .1 }),
  copperman: stride(.3, .13, { bob: .025, roll: .08, twist: .02 }), badger: stride(.1, .1, { bob: .06, roll: .11 }),
  harpooner: stride(.13, .12, { bob: .05, roll: .07, twist: .05 }), sapper: stride(.1, .08, { bob: .08, roll: .11 }),
  salamander: crawl(.25, .44, .12, { bob: .012, roll: .02, weave: .16 }), puppet: stride(.42, .18, { bob: .05, roll: .08, twist: .02 }),
  testudo: rigid(),
  exorcist: robe(.4, { bob: .03, roll: .04 }), mirrormage: robe(.25, { bob: .04, roll: .03 }), swordsaint: robe(.45, { step: .06, lift: .13, bob: .02, roll: .012, twist: .03 }),
  kite: tail(-.5, .2), ironwing: tail(-.26, .05), spellmoth: tail(-.16, .06),
  // Newcomers. A name with a colon is one of the figures a model turns into.
  hyena: beast('gallop', .24, .15, -.06, { bob: .07 }), spurox: beast('trot', .38, .16, -.11, { bob: .05, roll: .05 }), ninecat: beast('gallop', .28, .16, -.01, { weave: .06 }),
  nullhound: beast('gallop', .36, .2, -.05), scapegoat: beast('trot', .28, .13, -.02, { bob: .06 }), briarback: beast('trot', .2, .1, 0, { roll: .06 }),
  leaper: rigid({ cycle: .7, bob: .1, roll: .03 }), spelltoad: rigid({ cycle: .9, bob: .13, roll: .03 }), nestdoll: rigid({ cycle: .9, bob: .15, roll: .13 }),
  slimesnail: { kind: 'ooze', hem: 0, step: .05, lift: 0, twist: 0, cycle: 1.8, bob: .02, roll: .02 }, silkworm: { kind: 'ooze', hem: 0, step: .1, lift: 0, twist: 0, cycle: 1.1, bob: .03, roll: .03 },
  grublet: { kind: 'ooze', hem: 0, step: .14, lift: 0, twist: 0, cycle: .5, bob: .05, roll: .04 },
  lodecrab: crawl(.37, .62, .13, { roll: .04 }), armyant: crawl(.16, .34, .1, { bob: .02 }), eggmother: crawl(.4, .78, .12, { roll: .04, weave: .05 }),
  boulderer: stride(.27, .16, { roll: .1 }), snowroll: stride(.24, .16, { twist: 0, bob: .04 }),
  shutshell: stride(.2, .12, { roll: .12, bob: .06 }), platebearer: stride(.26, .14, { roll: .1, bob: .04 }), 'platebearer:bare': stride(.27, .16, { bob: .08, roll: .06 }),
  stelebearer: stride(.4, .17, { bob: .03, twist: .04 }), gorger: stride(.24, .13, { roll: .12, twist: .06 }), anvilbrute: stride(.27, .16, { roll: .11, bob: .06 }),
  twinhead: stride(.42, .18, { roll: .1, bob: .06, twist: .06 }), 'twinhead:one': stride(.42, .18, { roll: .12, bob: .08, twist: .06 }),
  halberdier: stride(.26, .14, { roll: .02, bob: .035, twist: .05 }), bodyguard: stride(.27, .14, { roll: .03, bob: .03, twist: .03 }), bellmonk: robe(.35, { bob: .03, roll: .03 }),
  echomonk: stride(.3, .15, { roll: .04, bob: .04, twist: .05 }), astralguard: stride(.27, .14, { roll: .03, bob: .035, twist: .05 }), bonepicker: stride(.26, .14, { roll: .08, twist: .12 }),
  powderimp: stride(.15, .09, { bob: .1, roll: .12 }), coinsnatcher: stride(.17, .12, { roll: .1, weave: .08 }), strawcloak: stride(.2, .14), towershield: stride(.14, .1, { bob: .03, roll: .04, twist: 0 }),
  drunkfist: stride(.2, .13, { roll: .14, weave: .14 }), bladetwin: stride(.28, .18), 'bladetwin:other': stride(.28, .18), chainmate: stride(.14, .11, { roll: .1 }),
  parasol: stride(.2, .13, { bob: .03, twist: .04 }), waxrunner: stride(.2, .16, { bob: .08 }), flagheir: stride(.2, .14),
  frostskater: stride(.12, .07, { lift: .01, bob: .01, roll: .08, weave: .12 }), relayrunner: stride(.39, .2, { bob: .08 }), billhook: stride(.2, .14),
  ramcrew: rigid(), chariot: rigid({ bob: .02 }), 'chariot:horse': beast('gallop', .38, .2, 0), warwagon: rigid(), sailcart: rigid({ bob: .02, roll: .03 }),
  mimic: stride(.14, .1, { bob: .1, roll: .08 }), hushstone: beast('trot', .24, .09, 0, { bob: .03, roll: .05 }),
  fogbearer: robe(.4), soulbanner: robe(.45), plaguedoctor: robe(.4), rivetsmith: stride(.12, .1, { bob: .06, roll: .09 }), shieldroller: stride(.17, .1, { bob: .04 }), wrecker: stride(.24, .13),
  hourmummy: stride(.24, .12, { bob: .04, roll: .1, twist: .04 }), avenger: stride(.28, .14, { bob: .04, roll: .04, twist: .06 }), phantom: stride(.3, .16, { bob: .03, roll: .03, twist: .06, weave: .1 }),
  twofold: robe(.6, { bob: .03, roll: .03, twist: .04 }), stiltman: stride(1.25, .34, { roll: .08, twist: .04 }), 'stiltman:short': stride(.1, .08, { bob: .09, roll: .12 }),
  shadestitcher: stride(.33, .13, { bob: .04, roll: .04, twist: .05, weave: .08 }), mountebank: stride(.18, .1, { bob: .07, roll: .08, twist: .12 }), forceborrower: stride(.23, .12, { bob: .025, twist: .08 }),
  swooper: tail(-.2, .08), 'swooper:stand': stride(.2, .12, { bob: .06, roll: .09 }), stormpetrel: tail(-.14, .1), vulture: tail(-.25, .08), dreadowl: tail(-.2, .08), emberchick: tail(-.15, .12),
  cloudray: tail(-.27, .14), cloudsheep: rigid(), airbarge: rigid(), dragonfly: tail(-.2, .12), hivequeen: tail(-.05, .1), bee: tail(-.05, .08), silkmoth: tail(-.05, .05),
  lumenjelly: robe(.02, { step: .06, lift: .08, cycle: 2, twist: 0 }), falcon: tail(-.2, .08),
  // The player's side.
  // The hero's shoulder is already a separate joint. Keep it fixed to the cuirass as the boots stride.
  hero: stride(.21, .13, { twist: 0 }), ranger: stride(.2, .14, { twist: 0 }),
  engineer: stride(.2, .12, { twist: 0 }), beastcaller: stride(.22, .13, { twist: 0 }),
  flameblade: stride(.17,.14,{twist:0}), dragonlord: stride(.22,.12,{twist:0}), shadowlord: stride(.19,.1,{twist:0}),
  priestess: robe(.4, { twist: 0 }), sorceress: robe(.38, { twist: 0 }),
  footman: stride(.14, .12), skeletonguard: stride(.26, .17, { twist: .16 }), treant: stride(.3, .16, { roll: .1 }), angel: robe(.5, { step: .04, bob: 0 }),
  cavalry: beast('gallop', .36, .24, -.04), horsearcher: beast('gallop', .45, .3, 0, { bob: .09 }), bombrat: beast('gallop', .115, .08, 0, { bob: .07, weave: .08 }),
}
const PLAIN: Gait = stride(.12, .09)
/** A wolf as tall as a house that comes at the pace of a stroll does not gallop. It prowls, one paw after the other. */
const PROWL = new Map<string, Gait>()
export function gaitOf(model: string, tier = 0): Gait {
  const own = GAITS[model] ?? PLAIN
  if (!tier || own.kind !== 'gallop') return own
  let prowl = PROWL.get(model)
  if (!prowl) PROWL.set(model, prowl = { ...own, kind: 'trot', a: own.a ?? 0, bob: .035, roll: .045 })
  return prowl
}
/** Whether this figure of a model has a walk of its own; one without it stands as it is. */
export const walks = (figure: string) => figure in GAITS
/** Distance covered by one full cycle of steps at a drawn scale; steps never blur, however fast the unit runs. */
export function cycleOf(gait: Gait, scale: number, speed: number) {
  return Math.max((gait.cycle ?? gait.step * 4.6) * scale, speed / 3.6)
}
/** Whole cycles a second that a boss of each rank walks with at least. Robes, tails and slimes keep moving on their own. */
const BRISK = [0, .52, .43, .37], SHUFFLE = .5
/** A giant is slow for his size. With his full stride he would put a foot down every four or five seconds and seem to wade through
 * syrup, so he takes shorter steps and more of them: metres to a cycle, and how much of the full swing is left. */
export function strideOf(gait: Gait, scale: number, speed: number, tier = 0): { cycle: number; reach: number } {
  const legs = gait.kind === 'stride' || gait.kind === 'trot' || gait.kind === 'gallop' || gait.kind === 'crawl'
  const whole = cycleOf(gait, scale, speed), cycle = tier && legs ? Math.min(whole, speed / BRISK[tier]) : whole
  return { cycle, reach: Math.max(SHUFFLE, cycle / whole) }
}

const KIND_INDEX: Record<GaitKind, number> = { stride: 0, trot: 1, gallop: 2, crawl: 3, ooze: 4, robe: 5, tail: 6, still: 7 }
const HEAD = /* glsl */`
attribute vec4 aPose;
uniform vec4 uGait;
uniform vec4 uBody;
void gaitPose(inout vec3 p) {
  float ph = aPose.x, am = aPose.y, hem = uGait.y, kind = uGait.x;
  if (kind < 2.5) {
    float w = hem > 0.0 ? clamp((hem - p.y) / hem, 0.0, 1.0) : 0.0;
    float o = p.x > 0.0 ? 0.0 : 3.14159;
    if (kind > 1.5) o = (p.z < uBody.x ? 2.5 : 0.0) + (p.x > 0.0 ? 0.0 : 0.8);
    else if (kind > 0.5 && p.z < uBody.x) o += 3.14159;
    p.z += sin(ph + o) * uGait.z * am * w;
    p.y += max(0.0, cos(ph + o)) * uGait.w * am * w;
  } else if (kind < 3.5) {
    // Legs ripple front to back, one side half a cycle behind the other.
    float w = smoothstep(uBody.x, uBody.y, abs(p.x));
    float o = p.z * 3.6 / max(0.2, uBody.y * 0.55) + (p.x > 0.0 ? 0.0 : 3.14159);
    p.z += sin(ph + o) * uGait.z * am * w;
    p.y += (max(0.0, cos(ph + o)) * am + max(0.0, sin(ph * 0.4 + o)) * 0.12 * (1.0 - am)) * uGait.w * w;
  } else if (kind < 4.5) {
    float s = sin(ph) * (uGait.z * am + 0.035);
    p.y *= 1.0 + s;
    p.xz *= 1.0 - s * 0.55;
    p.x += sin(ph * 0.5 + p.y * 3.0) * 0.06 * p.y;
  } else if (kind < 5.5) {
    float w = clamp((hem - p.y) / hem, 0.0, 1.0);
    p.x += sin(ph + p.z * 6.0 + p.y * 4.0) * uGait.z * w;
    p.z -= (0.2 + 0.8 * am) * uGait.w * w;
  } else if (kind < 6.5) {
    float w = clamp(uBody.x - p.z, 0.0, 2.0);
    p.x += sin(ph + p.z * 2.6) * uGait.z * w;
  }
  if (kind < 2.5 || kind > 4.5) {
    // Shoulders turn against the hips, swing into a blow and rock back from a hit.
    float u = smoothstep(hem, hem + uBody.w, p.y);
    float a = u * (sin(ph) * uBody.z * am + aPose.z);
    float c = cos(a), s = sin(a);
    p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x);
    float b = u * aPose.w, h = p.y - hem;
    if (b != 0.0) { p.z += h * sin(b); p.y -= h * (1.0 - cos(b)); }
  }
}
`
/** Light along the edges of a big boss (materials that define HT_RIM), so a dark one stands out from a dark land. */
const RIM = /* glsl */`
  float rim = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
  outgoingLight += (diffuseColor.rgb * 1.2 + vec3(0.08, 0.08, 0.1)) * rim * rim * 0.8;
`
/** Articulated bosses use rigid joint transforms, so apply the same silhouette light without the gait vertex shader. */
export function lordMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>',
      RIM + 'outgoingLight += diffuseColor.rgb * 0.24;\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey = () => 'ht-lord'
  return mat
}

const cache = new WeakMap<THREE.Material, Map<string, THREE.Material>>()
/** A copy of a material that moves its model's legs. The program is shared by every model; only the numbers differ. */
export function gaitMaterial<T extends THREE.Material>(source: T, model: string, solo?: THREE.Vector4, tier = 0): T {
  let all = cache.get(source)
  if (!all) cache.set(source, all = new Map())
  const g = gaitOf(model, tier)
  const key = solo ? model + ':solo' : g === gaitOf(model) ? model : model + ':prowl'
  const hit = all.get(key)
  if (hit) return hit as T
  const mat = source.clone() as T
  const uGait = { value: new THREE.Vector4(KIND_INDEX[g.kind], g.hem, g.step, g.lift) }
  const uBody = { value: new THREE.Vector4(g.a ?? 0, g.b ?? 1, g.twist ?? 0, Math.max(.12, g.hem * .7)) }
  const rim = (source as { defines?: Record<string, unknown> }).defines?.HT_RIM !== undefined
  mat.onBeforeCompile = shader => {
    shader.uniforms.uGait = uGait
    shader.uniforms.uBody = uBody
    if (solo) shader.uniforms.aPose = { value: solo }
    const head = solo ? HEAD.replace('attribute vec4 aPose;', 'uniform vec4 aPose;') : HEAD
    shader.vertexShader = head + shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = vec3(position);\ngaitPose(transformed);')
    if (rim) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', RIM + '#include <opaque_fragment>')
  }
  mat.customProgramCacheKey = () => solo ? 'ht-gait-solo' : 'ht-gait'
  all.set(key, mat)
  return mat
}
/** Frees the copies made for a renderer's materials. */
export function disposeGaits(...sources: THREE.Material[]) {
  for (const s of sources) {
    for (const m of cache.get(s)?.values() ?? []) m.dispose()
    cache.delete(s)
  }
}
