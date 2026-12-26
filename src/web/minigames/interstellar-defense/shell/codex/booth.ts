// A small lit stage for one soldier. He stands there, walks on the spot, or fights the few seconds `acts.ts` has written for him. Bodies,
// shots and explosions come from the renderers of the battlefield; only the floor, the backdrop and the lights around him are made here.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Forge } from '../../art/forge'
import { MODELS } from '../../art/models'
import { HEIGHT, IS_AIR, RADIUS, SPEED, unitIndex, UNITS } from '../../content'
import { Crowd, LIVING } from '../../crowd'
import { STEP, type Battle } from '../../engine'
import { H, W } from '../../maps'
import { cardless } from '../../quality'
import { Arms, SLIME } from '../../scene/arms'
import { Bodies } from '../../scene/bodies'
import { Kit, libraryOf } from '../../scene/kit'
import { colorOf, COMMON, LIGHT } from '../../scene/shade'
import { Solids } from '../../scene/solid'
import { Sparks, type Rgb } from '../../scene/sparks'
import { Stage, type Quality } from '../../scene/stage'
import { Traces } from '../../scene/traces'
import { Troops } from '../../scene/troops'
import { COLORS } from '../../scene/view'
import type { Works } from '../../scene/works'
import { castOf, Show, type How } from './show'

export type Deed = 'idle' | 'walk' | How
/** How high somebody floats who flies, while he is only looked at. */
const HOVER = 1.1
/** Dark metal needs more light than white armour does. */
const BRIGHT: Partial<Record<string, number>> = { dark: 1.75, meteor: 1.15 }
/** The angle between the upper and the lower edge of the picture; how far down one can look, and how close and how far one can go. */
const LENS = .52, LOW = -.04, HIGH = 1.35, CLOSE = .42, FAR = 1.9
/** Seconds between the end of a show and the next one, and how long a new picture takes to light up. */
const REST = .9, LIGHTING = .35
/** Whatever is farther away than this has nothing to do with the show. */
const ROOM = 34, FEET = 12, SCARS = 12
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))

const BACK = /* glsl */`
uniform vec4 uRoom;
vec3 back(vec2 pixel) { vec2 p = pixel / uRoom.xy - vec2(.5, .58); p.x *= min(1.5, uRoom.x / uRoom.y); float d = length(p); return (mix(vec3(.062, .050, .135), vec3(.007, .008, .022), smoothstep(.02, .9, d)) + (hash2(pixel) - .5) * .003) * uRoom.z; }
`
const BACKDROP_VERTEX = 'in vec3 position; void main() { gl_Position = vec4(position.xy, .9999, 1.); }'
const BACKDROP = COMMON + BACK + 'out vec4 outColor; void main() { outColor = vec4(finished(back(gl_FragCoord.xy)), 1.); }'
const FLOOR_VERTEX = 'in vec3 position; uniform mat4 viewProjection; uniform vec4 uStage; out vec3 vWorld; void main() { vWorld = position + vec3(uStage.x, 0., uStage.y); gl_Position = viewProjection * vec4(vWorld, 1.); }'
/** Dark polished slabs under a pool of light. Around somebody who is only looked at runs a ring of light; when he walks, the floor inside it runs away under his feet. */
const FLOOR = LIGHT + BACK + /* glsl */`
in vec3 vWorld; uniform vec4 uStage; uniform vec4 uRing; uniform vec4 uRun; uniform vec4 uFeet[${FEET}]; uniform vec4 uScars[${SCARS}];
float line(float d, float wide, float soft) { return 1. - smoothstep(wide, wide + soft, abs(d)); }
void main() {
  vec2 p = vWorld.xz - uStage.xy; float far = length(p), plate = uStage.w, inside = plate > 0. ? 1. - smoothstep(plate - .01, plate + .01, far) : 0.;
  vec2 q = p + uRun.xy * inside; float soft = max(fwidth(p.x), fwidth(p.y)) * 1.2, near = smoothstep(.5, .04, soft);
  float cloud = fbm2(q * .7 + 3.), grain = noise2(q * 11.);
  vec3 base = mix(vec3(.020, .017, .046), vec3(.044, .038, .084), cloud) * (.9 + .2 * mix(.5, grain, near));
  // Seams between the slabs, closer together on the plate.
  float size = mix(2.4, .9, inside); vec2 g = abs(fract(q / size + .5) - .5) * size; base *= 1. - .6 * near * max(line(g.x, .012, soft), line(g.y, .012, soft) * (1. - inside));
  base *= 1. + .5 * inside;
  for (int k = 0; k < ${SCARS}; k++) { vec4 s = uScars[k]; if (s.w == 0.) continue; float d = length(vWorld.xz - s.xy) / s.z; if (d > 1.3) continue; float a = smoothstep(1.15, .25, d + (noise2(vWorld.xz * 2.7) - .5) * .5) * abs(s.w); base = mix(base, s.w > 0. ? vec3(.012, .010, .014) : vec3(.11, .17, .03), a); }
  float open = 1.; for (int k = 0; k < ${FEET}; k++) { vec4 f = uFeet[k]; if (f.w <= 0.) continue; float d = length(vWorld.xz - f.xy) / f.z; open *= 1. - f.w * exp(-d * d * 1.5); }
  vec3 n = vec3(0, 1, 0), v = normalize(uEye - vWorld); float pool = 1. - smoothstep(uStage.z * .3, uStage.z, far);
  vec3 c = lit(base, n, v, vWorld, open, .66, 0., shaded(vWorld, n) * mix(1., open, .5)) * (.12 + 1.1 * pool) * uRoom.w;
  if (plate > 0.) { float glow = line(far - plate, .016, soft) + exp(-abs(far - plate) * 16. / plate) * .16 + line(far - plate * 1.16, .005, soft) * .35 * step(.35, fract(atan(p.y, p.x) * 3.8197 + uTime * .05)); c += uRing.rgb * glow * uRoom.z; }
  outColor = vec4(finished(mix(c * uRoom.z, back(gl_FragCoord.xy), smoothstep(uStage.z * .75, uStage.z * 1.9, far))), 1.);
}`

/** Somebody without a battle around him: he stands where he is put, and that is all he can do. */
class Mannequin {
  time = 100; private drill = 0
  readonly crowd = new Crowd({ field: { rock: new Uint8Array(W * H) } } as unknown as Battle)
  drillOf() { return this.drill }
  put(type: number, gear: number, drill: number) {
    const { crowd } = this
    crowd.top = 1; crowd.alive[0] = LIVING; crowd.gen[0] = 5; crowd.type[0] = type; crowd.rank[0] = gear; crowd.hp[0] = crowd.max[0] = 1; crowd.foe[0] = -1; crowd.aimX[0] = 9; crowd.aimZ[0] = 1
    crowd.z[0] = crowd.pz[0] = IS_AIR[type] ? HOVER : 0; crowd.x[0] = crowd.px[0] = 0; this.drill = drill
  }
  /** Walking on the spot: the body stays, only what it was a step ago is somewhere else. */
  walk(speed: number) { this.crowd.px[0] = -speed * STEP }
}
/** What the renderer of the crowd looks at. It keeps its models while one battle after the other passes before it. */
class Seen {
  at: { time: number; crowd: Crowd; drillOf(side: number, type: number): number }
  constructor(first: Mannequin) { this.at = first }
  get time() { return this.at.time }
  get crowd() { return this.at.crowd }
  drillOf(side: number, type: number) { return this.at.drillOf(side, type) }
}
/** Buildings have no part in this. */
const NO_WORKS = { kick() {}, kickPlace() {}, barrel: () => false, ailing: () => [] } as unknown as Works
const NO_SOLIDS = { begin() {}, put() {}, end() {} } as unknown as Solids

interface Sight { yaw: number; pitch: number; zoom: number }
interface Reach { low: number; high: number; /** Around the middle of his body, which lies so far ahead of his feet. */ wide: number; ahead: number }
function measured(unit: string, gear: number): Reach {
  const { rig, build } = MODELS[unit], rest = rig.clips.idle!.at(0), f = new Forge(1); build(f)
  const { position, meta } = f.finish((bone, x, y, z) => rest.spot(bone, [x, y, z])), all: (readonly number[])[] = []
  for (let k = 0; k < position.length / 3; k++) { const gate = meta[k * 4 + 3]; if (gear >= gate % 8 && Math.floor(gate / 8) % 4 === 0) all.push(rest.spot(meta[k * 4], [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]])) }
  let low = Infinity, high = -Infinity, back = Infinity, front = -Infinity, wide = 0
  for (const [x, y] of all) { low = Math.min(low, y); high = Math.max(high, y); back = Math.min(back, x); front = Math.max(front, x) }
  const ahead = (back + front) / 2
  for (const [x, , z] of all) wide = Math.max(wide, Math.hypot(x - ahead, z))
  const { size } = rig
  return { low: low * size, high: high * size, wide: wide * size, ahead: ahead * size }
}
export interface Told { deed: Deed; /** What the show has brought so far, and whether it is over. */ show: Show | null; done: boolean }

export class Booth {
  readonly stage: Stage; private readonly sparks: Sparks; private readonly traces: Traces; private readonly bodies: Bodies
  private readonly floor: ShaderMaterial; private readonly dummy = new Mannequin(); private readonly seen = new Seen(this.dummy)
  /** Himself alone, and with everybody he fights: the second one is only made when somebody wants to see him fight. */
  private lone: Troops | null = null; private cast: Troops | null = null; private castFor = ''
  private show: Show | null = null; private arms: Arms | null = null; private solids: Solids = NO_SOLIDS
  private unit = ''; private type = 0; private gear = 0; private rank = 3; private deed: Deed = 'idle'
  private width = 1; private height = 1; private now = 0; private acc = 0; private over = 0; private begun = 0; private round = 0; private shake = 0; private told = 0; private raf = 0; private last = 0; private gone = false
  private readonly sights: Record<'still' | 'deed', Sight> = { still: { yaw: 0, pitch: 0, zoom: 1 }, deed: { yaw: 0, pitch: 0, zoom: 1 } }
  private readonly target = new Vector3(); private readonly eye = new Vector3(); private far = 6; private size = 2; private bright = 1; private lamps: Vector3[] = []; private readonly spot = { x: 0, y: 0 }; private turning = true
  private readonly room = new Vector4(1, 1, 1, 1); private readonly ground = new Vector4(); private readonly ring = new Vector4(); private readonly run = new Vector4(); private readonly feet: number[] = Array(FEET * 4).fill(0); private readonly scars: number[] = Array(SCARS * 4).fill(0); private scar = 0
  private readonly sight = new Matrix(); private readonly screen = new Vector4(); private readonly tones: Rgb[]
  /** Nobody looks: it is scrolled out of the page. */
  away = false
  /** Called when somebody can be seen for the first time, and a few times a second while he fights. */
  onReady: () => void = () => {}; onTell: (told: Told) => void = () => {}

  constructor(private readonly canvas: HTMLCanvasElement, private readonly quality: Quality, private readonly calm: boolean) {
    const stage = this.stage = new Stage(canvas, quality), { scene, light } = stage
    stage.bloom = .3
    for (let k = 0; k < 3; k++) light.side(k, COLORS.teams[k], COLORS.tones[k])
    this.tones = [0, 1, 2].map(k => [light.tones[k * 3] * 1.5, light.tones[k * 3 + 1] * 1.5, light.tones[k * 3 + 2] * 1.5] as const)
    const plane = (name: string, position: number[], material: ShaderMaterial) => {
      const mesh = new Mesh(name, scene); mesh.setVerticesBuffer(new VertexBuffer(stage.engine, new Float32Array(position), 'position', false, undefined, 3)); mesh.setIndices([0, 1, 2, 0, 2, 3], 4)
      mesh.material = material; mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; mesh.doNotSyncBoundingInfo = true; mesh.freezeWorldMatrix(); return material
    }
    plane('backdrop', [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], light.material(scene, 'backdrop', BACKDROP_VERTEX, BACKDROP, { lit: false, both: true, uniforms: ['uRoom'] })).setVector4('uRoom', this.room)
    this.floor = plane('floor', [-90, 0, -90, -90, 0, 90, 90, 0, 90, 90, 0, -90], light.material(scene, 'floor', FLOOR_VERTEX, FLOOR, { both: true, uniforms: ['uRoom', 'uStage', 'uRing', 'uRun', 'uFeet', 'uScars'] }))
    this.floor.setVector4('uRoom', this.room).setVector4('uStage', this.ground).setVector4('uRing', this.ring).setVector4('uRun', this.run).setArray4('uFeet', this.feet).setArray4('uScars', this.scars)
    this.sparks = new Sparks(scene, light); this.traces = new Traces(scene, light); this.bodies = new Bodies(scene, light)
    this.raf = requestAnimationFrame(this.tick)
  }

  // ---- who is there and what he does ------------------------------------------------------------
  /** Somebody else steps onto the stage. */
  put(unit: string, tone: string, gear = 0) {
    this.end(); this.drop('lone'); this.drop('cast')
    this.unit = unit; this.type = unitIndex.get(unit)!; this.gear = gear; this.deed = 'idle'
    const c = colorOf(tone, 1.4), { light } = this.stage; this.ring.set(c.x, c.y, c.z, 0); this.bright = BRIGHT[UNITS[this.type].race] ?? 1
    light.mood({ sun: '#ffe9d2', sky: '#97a4ea', ground: '#4c3f69', haze: '#1b1533', way: [.4, .8, .3], strength: .86 }); this.lamps = [light.sunColor.clone(), light.sky.clone(), light.ground.clone()]
    this.lone = this.troops([this.type]); this.dummy.put(this.type, gear, this.rank)
    Object.assign(this.sights.still, { yaw: .62, pitch: IS_AIR[this.type] ? .3 : .17, zoom: 1 }); Object.assign(this.sights.deed, { yaw: 2.5, pitch: .3, zoom: 1 }); this.turning = !this.calm
    this.stand(); this.waiting = true
  }
  /** The gear he wears, from 0 to 3. */
  dress(gear: number) { this.gear = gear; if (this.show) this.play(this.deed, this.rank); else this.dummy.put(this.type, gear, this.rank) }
  play(deed: Deed, rank = this.rank) {
    this.rank = rank; this.deed = deed
    if (deed === 'idle' || deed === 'walk') { this.end(); this.dummy.put(this.type, this.gear, rank); if (deed === 'walk') this.dummy.walk(SPEED[this.type]); this.stand(); return }
    if (this.castFor !== this.unit) { this.drop('cast'); this.cast = this.troops(castOf(this.unit)); this.castFor = this.unit; if (UNITS[this.type].skill.kind === 'raise') this.quarry() }
    this.begin()
  }
  private waiting = false
  private troops(types: readonly number[]) { const { stage } = this, made = new Troops(stage.scene, stage.light, this.seen as unknown as Battle, types, this.quality > 0); for (const _ of made.fill()) {} if (made.depth) stage.casts(made.meshes, made.depth); return made }
  private drop(which: 'lone' | 'cast') {
    const old = this[which]; if (!old) return
    this[which] = null; if (which === 'cast') this.castFor = ''
    this.stage.forget(old.meshes)
    const paint = new Set(old.meshes.map(mesh => mesh.material)); for (const mesh of old.meshes) mesh.dispose()
    // They share one texture with everybody's motions.
    for (const material of [...paint, old.depth]) material?.dispose(false, true)
  }
  /** Pillars of rock are the only thing here that comes out of the quarry of the battlefield. */
  private quarry() {
    if (this.solids !== NO_SOLIDS) return
    void libraryOf('neutral').then(library => { if (!this.gone && this.solids === NO_SOLIDS) { const { scene, light } = this.stage; this.solids = new Solids(scene, light, new Kit([library]), (meshes, depth) => this.stage.casts(meshes, depth)); if (this.show) this.begin() } })
  }
  private stand() {
    const { low, high, wide, ahead } = this.frameOf(), lift = IS_AIR[this.type] ? HOVER : 0, ring: [number, number, number, number][] = []
    this.seen.at = this.dummy; this.begun = this.now; this.size = Math.max(high - low, wide * 1.3); this.ground.set(ahead, 0, this.size * 3.4, wide * 1.12); this.run.set(0, 0, 0, 0); this.scars.fill(0); this.shake = 0
    this.target.set(ahead, (lift + high) / 2 + (lift ? 0 : low / 2), 0)
    // Room for him from whichever side he is looked at, and for the plate below him.
    for (let k = 0; k < 16; k++) for (const [y, r] of [[lift + low, wide], [lift + high, wide], [0, wide * .8]]) { const a = k / 8 * Math.PI; ring.push([ahead + Math.cos(a) * r, y, Math.sin(a) * r, 0]) }
    this.fit(ring, this.sights.still, .86)
  }
  /** How far he reaches, measured on the figure itself in the gear he wears. */
  private readonly frames = new Map<string, Reach>()
  private frameOf(): Reach { const key = this.unit + this.gear; let reach = this.frames.get(key); if (!reach) this.frames.set(key, reach = measured(this.unit, this.gear)); return reach }
  private begin() {
    const { stage: { light }, sparks, traces, bodies } = this
    this.end()
    const show = this.show = new Show(this.unit, this.deed as How, this.deed === 'trick' ? this.rank : 0, this.gear, undefined, ++this.round), { battle } = show, near = (x: number, y: number) => Number(Math.hypot(x - Show.at[0], y - Show.at[1]) < ROOM)
    this.arms = new Arms(battle, { light, sparks, traces, bodies, troops: this.cast!, works: NO_WORKS, solids: this.solids, near, linger() {},
      scar: (kind, x, y, r, strength) => { if (!near(x, y)) return; const k = this.scar++ % SCARS * 4; this.scars[k] = x; this.scars[k + 1] = y; this.scars[k + 2] = Math.max(.3, r); this.scars[k + 3] = kind === SLIME ? -strength : strength },
      jolt: force => { if (!this.calm) this.shake = Math.min(.5, this.shake + force * .5) } }, this.tones)
    this.arms.calm = this.calm
    this.seen.at = battle; this.acc = this.over = 0; this.begun = this.now; this.scars.fill(0); this.run.set(0, 0, 0, 0)
    show.middle(this.spot); this.embrace(show); this.ground.set(this.spot.x, this.spot.y, clamp(this.far * 1.25, 11, 26), 0)
    this.onTell({ deed: this.deed, show, done: false })
  }
  /** Room for everybody who takes part, and for himself up to the tips of his horns. */
  private embrace({ battle: { crowd }, who, act }: Show) {
    const points: [number, number, number, number][] = []
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] < 2) {
      const own = crowd.type[i] === this.type ? this.frameOf() : null, high = own ? own.high : HEIGHT[crowd.type[i]], wide = own ? own.wide * .8 : RADIUS[crowd.type[i]]
      for (const y of [high * .12, high * .92]) points.push([crowd.x[i], crowd.z[i] + y, crowd.y[i], i === who ? wide : wide * .7])
    }
    let low = Infinity, high = 0; for (const [, y] of points) { low = Math.min(low, y); high = Math.max(high, y) }
    this.target.set(this.spot.x, (low + high) / 2, this.spot.y); this.fit(points, this.sights.deed, .93); this.far *= act.wide
  }
  private end() { this.show = null; this.arms = null; this.seen.at = this.dummy }

  // ---- the camera -------------------------------------------------------------------------------
  private get view() { return this.show ? this.sights.deed : this.sights.still }
  private get ahead() { return this.show ? Math.atan2(Show.way[1], Show.way[0]) : 0 }
  /** Finds the distance from which all of these fit into the picture. */
  private fit(points: readonly (readonly [number, number, number, number])[], { yaw, pitch }: Sight, room: number) {
    const a = this.ahead + yaw, bx = Math.cos(a) * Math.cos(pitch), by = Math.sin(pitch), bz = Math.sin(a) * Math.cos(pitch), rx = -Math.sin(a), rz = Math.cos(a), ux = -Math.cos(a) * by, uy = Math.cos(pitch), uz = -Math.sin(a) * by, t = Math.tan(LENS / 2), wide = t * this.width / this.height
    let far = 0
    for (const [x, y, z, r] of points) {
      const dx = x - this.target.x, dy = y - this.target.y, dz = z - this.target.z, back = dx * bx + dy * by + dz * bz
      far = Math.max(far, back + (Math.abs(dx * rx + dz * rz) + r) / (wide * room), back + (Math.abs(dx * ux + dy * uy + dz * uz) + r) / (t * room))
    }
    this.far = far
  }
  /** However far the others are thrown, he himself stays in the picture. */
  private hold() {
    const { show, target } = this; if (!show) return
    const { battle: { crowd }, who } = show, a = this.ahead + this.view.yaw, rx = -Math.sin(a), rz = Math.cos(a), dx = crowd.x[who] - target.x, dz = crowd.y[who] - target.z, far = this.far * this.view.zoom
    // The closer he is to the eye, the less there is to either side of him.
    const room = Math.max(.3, Math.tan(LENS / 2) * this.width / this.height * (far - (dx * Math.cos(a) + dz * Math.sin(a)) * Math.cos(this.view.pitch)) * .8 - RADIUS[crowd.type[who]] * 1.2), off = dx * rx + dz * rz, much = off - clamp(off, -room, room)
    if (crowd.alive[who] && much) { target.x += rx * much; target.z += rz * much }
  }
  /** Turns around him, in radians. */
  turn(yaw: number, pitch: number) { const { view } = this; view.yaw += yaw; view.pitch = clamp(view.pitch + pitch, LOW, HIGH); this.turning = false }
  zoom(factor: number) { const { view } = this; view.zoom = clamp(view.zoom / factor, CLOSE, FAR); this.turning = false }
  get zoomed() { return 1 / this.view.zoom }
  /** Back to where the camera was at first. */
  reset() { if (this.show) Object.assign(this.sights.deed, { yaw: 2.5, pitch: .3, zoom: 1 }); else { Object.assign(this.sights.still, { yaw: .62, pitch: IS_AIR[this.type] ? .3 : .17, zoom: 1 }); this.turning = !this.calm } }
  resize(width: number, height: number) {
    this.width = Math.max(1, width); this.height = Math.max(1, height)
    const { engine } = this.stage, ratio = cardless() ? .7 : Math.min(window.devicePixelRatio || 1, [1, 1.25, 1.75, 2][this.quality])
    engine.setHardwareScalingLevel(1 / ratio); engine.setSize(Math.round(this.width * ratio), Math.round(this.height * ratio)); this.sparks.rich = [.5, .8, 1.1, 1.3][this.quality]
    if (!this.unit) return
    if (this.show) this.embrace(this.show); else this.stand()
  }

  // ---- every frame ------------------------------------------------------------------------------
  private readonly tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick)
    const real = Math.max(0, (now - this.last) / 1000); this.last = now
    if (this.unit && !this.away && !document.hidden) this.frame(Math.min(.1, real))
  }
  private frame(dt: number) {
    const { stage, sparks, traces, bodies, solids, arms, show, dummy, seen } = this, troops = show ? this.cast : this.lone
    if (!troops) return
    this.now += dt
    let share = 1, step = dt
    if (show && arms) {
      if (this.over) { step = dt; if (!this.calm && (this.over += dt) > REST) { this.begin(); return } }
      else {
        this.acc += dt
        for (let k = 0; this.acc >= STEP && !this.over && k < 5; k++) { const more = show.step(); arms.stepped(); this.acc -= STEP; if (!more) { this.over = dt; this.onTell({ deed: this.deed, show, done: true }) } }
        if (this.acc > STEP * 2) this.acc = 0
        share = this.over ? 1 : Math.min(1, this.acc / STEP)
      }
      show.middle(this.spot); const k = 1 - Math.exp(-dt * 3.2); this.target.x += (this.spot.x - this.target.x) * k; this.target.z += (this.spot.y - this.target.z) * k; this.hold()
      if (this.now - this.told > .16 && !this.over) { this.told = this.now; this.onTell({ deed: this.deed, show, done: false }) }
    } else { dummy.time += dt; if (this.deed === 'walk') this.run.x = (this.run.x + SPEED[this.type] * dt) % 900; if (this.turning) this.sights.still.yaw += dt * .2 }
    // ---- the camera, and the lights that go with it: turning him around feels like turning the plate he stands on
    const { view: { yaw, pitch, zoom }, target, eye, room, ground } = this, { light, scene, camera, engine } = stage, a = this.ahead + yaw, far = this.far * zoom, r = show ? 7 : this.size
    this.shake *= Math.exp(-dt * 7); const jx = this.shake * .12 * Math.sin(this.now * 61), jy = this.shake * .12 * Math.sin(this.now * 47)
    eye.set(target.x + Math.cos(a) * Math.cos(pitch) * far + jx, Math.max(.12, target.y + Math.sin(pitch) * far + jy), target.z + Math.sin(a) * Math.cos(pitch) * far + jx)
    light.sun.set(Math.cos(a - .85) * .62, .74, Math.sin(a - .85) * .62).normalize()
    // Among others he does not get quite as much of it, or they would glare.
    const bright = show ? 1 + (this.bright - 1) * .6 : this.bright; [light.sunColor, light.sky, light.ground].forEach((lamp, k) => this.lamps[k].scaleToRef(bright, lamp))
    stage.look(eye, target); stage.lens(LENS, this.width / this.height)
    light.tick(this.now); sparks.now = traces.now = this.now
    const at = show ? [show.battle.crowd.x[show.who], show.battle.crowd.y[show.who]] : [0, 0], behind = (k: number, turn: number, wide: number, high: number, size: number, c: Rgb) => { const f = light.flash, o = k * 8; f[o] = at[0] + Math.cos(a + Math.PI + turn) * wide; f[o + 1] = high; f[o + 2] = at[1] + Math.sin(a + Math.PI + turn) * wide; f[o + 3] = size; f[o + 4] = c[0]; f[o + 5] = c[1]; f[o + 6] = c[2] }
    // A warm rim from behind on one side, a cool one on the other. `tick` has put out whatever burned in these two places.
    behind(6, -.75, r * 1.25, target.y + r * .9, r * 2.6, [2.7 * bright, 1.35 * bright, .55 * bright]); behind(7, .95, r * 1.35, target.y + r * .5, r * 2.6, [.4 * bright, .8 * bright, 2.1 * bright])
    const lights = clamp((this.now - this.begun) / LIGHTING, 0, 1); room.set(engine.getRenderWidth(), engine.getRenderHeight(), .25 + .75 * lights, 1 / bright); stage.exposure = .25 + .72 * lights
    // ---- the shade under everybody's feet
    const { crowd } = seen; this.feet.fill(0)
    for (let i = 0, k = 0; i < crowd.top && k < FEET; i++) if (crowd.alive[i] === LIVING && (crowd.side[i] < 2 || !show) && !crowd.cloak[i]) { const lift = crowd.z[i], o = k++ * 4; this.feet[o] = crowd.x[i]; this.feet[o + 1] = crowd.y[i]; this.feet[o + 2] = RADIUS[crowd.type[i]] * 1.5 + lift * .3; this.feet[o + 3] = (this.quality ? .5 : .75) / (1 + lift * .35) }
    if (show) ground.set(ground.x + (target.x - ground.x) * .1, ground.y + (target.z - ground.y) * .1, ground.z, 0)
    camera.getViewMatrix(true).multiplyToRef(camera.getProjectionMatrix(), this.sight)
    solids.begin(); traces.begin(); bodies.begin()
    arms?.frame(this.over ? 0 : step, share); solids.end(); bodies.end(); traces.end(); sparks.flush()
    troops.draw(this.sight, camera.position, share, step, 2.4)
    for (const [other, shown] of [[this.lone, !show], [this.cast, !!show]] as const) if (other && !shown) for (const mesh of other.meshes) if (mesh.isEnabled(false)) mesh.setEnabled(false)
    this.screen.set(2 / engine.getRenderWidth(), 2 / engine.getRenderHeight(), 0, 0); traces.signs.material.setVector4('uScreen', this.screen)
    scene.render(false)
    if (this.waiting && troops.seen && troops.meshes.some(mesh => mesh.isEnabled(false) && mesh.isReady(true))) { this.waiting = false; this.onReady() }
  }
  /** What is there right now, for the checks. */
  get state() { const { seen, stage: { engine, scene } } = this; return { unit: this.unit, deed: this.deed, seen: (this.show ? this.cast : this.lone)?.seen ?? 0, time: seen.time, over: this.over > 0, facts: this.show?.tally.facts, meshes: scene.meshes.length, materials: scene.materials.length, textures: scene.textures.length, size: [engine.getRenderWidth(), engine.getRenderHeight()] } }
  dispose() {
    this.gone = true; cancelAnimationFrame(this.raf); this.end(); this.stage.dispose()
    // The browser only keeps a handful of these, and would take back an old one whenever it likes.
    this.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
