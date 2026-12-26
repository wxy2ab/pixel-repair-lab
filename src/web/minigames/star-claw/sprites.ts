// Four thousand bodies in two draw calls. Every kind of soldier is photographed in the colours of its side and in the gear of
// its level, from twelve directions and in five poses; the battlefield shows flat cut-outs that always face the camera. The
// photographs are taken from the angle the camera looks down at, and once more when it comes down to watch the battle from
// low above. Whoever falls topples over or drops from the sky.
import * as THREE from 'three'
import { UNITS, unitIndex } from './content'
import { CAPACITY, FLY } from './crowd'
import type { Battle, Fx } from './engine'
import { figurePaint, type Kit, type Mood } from './kit'
import { TILT } from './lens'
import { LAY } from './shots'
import type { Owner } from './types'

/** Where the shadow of something one metre up falls, to the right and down on the screen. */
export const LEAN = [.5, .3] as const
const DIRS = 7, POSES = 5, STEP_A = 0, PASS = 1, STEP_B = 2, READY = 3, FIRE = 4
/** Photographs in one row, and how many rows there are: one for every look that is on the field at the same time. */
const SHOTS = DIRS * POSES, ROWS = 48
/** Walk, recoil, sweep of the limbs and turn of the rotors in each pose. */
const POSE = [[.25, 0, 1, 0], [0, 0, 1, .4], [.75, 0, 1, .8], [0, 0, 0, 1.2], [.08, 1, 0, 1.6]] as const
export const TEAM = [new THREE.Color('#2f86ff'), new THREE.Color('#ff4632'), new THREE.Color('#e8a53a')] as const
export const TEAM_LIGHT = [new THREE.Color('#9fdcff'), new THREE.Color('#ffb48a'), new THREE.Color('#6dffe4')] as const
const PLAIN = [TEAM[0].getHex(), TEAM_LIGHT[0].getHex()]
/** Paints the player's army and its lamps in colours of its own, or in the usual blue. For everything that is made from now on. */
export function dress(paint?: string, lamp?: string) { TEAM[0].set(paint ?? PLAIN[0]); TEAM_LIGHT[0].set(lamp ?? PLAIN[1]) }
/** The line around a body: dark for the young ones, so they stand out from each other, and brighter with every promotion. */
const EDGE = [[[.02, .08, .27], [.04, .16, .46], [.1, .34, .82], [.42, .78, 1]], [[.27, .03, .03], [.46, .06, .04], [.8, .16, .08], [1, .62, .34]], [[.2, .13, .03], [.2, .13, .03], [.2, .13, .03], [.2, .13, .03]]] as const
/** Bodies are drawn a little larger than they are: at the size of a pixel or two nobody could tell them apart. */
export const SIZES = Float32Array.from(UNITS, unit => unit.giant ? 1 : unit.r < .5 ? 1.24 : unit.r < .7 ? 1.12 : 1.06)
/** Every promotion makes a body this much bigger. */
export const GROWTH = .04
/** Soldiers cover at least so many pixels per metre, up to 1.6 times their size; `w` is the distance, 1 in the view without depth. */
export const ENLARGE = 'float enlarged(float w, float metre) { return clamp(11. * w / metre, 1., 1.6); }'

/** Who appears in every battle in which colours: both races, the guards, and hired guns on either side. */
function castOf(battle: Battle): { unit: number; side: Owner }[] {
  const cast: { unit: number; side: Owner }[] = []
  for (const { side, race } of battle.sides) for (const unit of race.units) if (!unit.giant) cast.push({ unit: unitIndex.get(unit.id)!, side })
  for (const [id, sides] of [['sentry', [2]], ['warder', [2]], ['merc', [0, 1]], ['raider', [0, 1]]] as const) for (const side of sides) cast.push({ unit: unitIndex.get(id)!, side })
  return cast
}
/** Which photograph shows a body walking or firing in a direction, seen from a camera turned by `turn`. */
export function facing(heading: number, turn: number): { dir: number; flip: number } {
  const c = Math.cos(heading - turn), s = Math.sin(heading - turn)
  return { dir: Math.round(Math.atan2(s, Math.abs(c)) / (Math.PI / 6)) + 3, flip: c < -.03 ? -1 : 1 }
}
/** How many metres one photograph has to cover so that no pose, seen from any side, is cut off, and how high its middle lies in the picture. */
function frame(geometry: THREE.BufferGeometry, tilt: number): [size: number, mid: number] {
  const { array } = geometry.attributes.position, skin = geometry.attributes.skin, up = Math.cos(tilt), away = Math.sin(tilt)
  let wide = 0, low = Infinity, high = -Infinity
  for (let i = 0; i < array.length; i += 3) {
    const x = Math.hypot(array[i], array[i + 2]), y = array[i + 1], flap = skin.getW(i / 3)
    // Wings and legs reach a little farther than the still model.
    const swing = flap > 4.5 && flap < 6.5 ? x * .45 : flap > .5 ? .12 : .04
    wide = Math.max(wide, x + (flap > .5 && flap < 2.5 ? y * .1 + .12 : 0)); low = Math.min(low, (y - swing) * up - x * away); high = Math.max(high, (y + swing) * up + x * away)
  }
  return [Math.max(wide * 2, high - low), (high + low) / 2]
}

/** Something everybody of one kind, side and level looks like. The number holds all three. */
const lookOf = (side: number, unit: number, stage: number) => (side * UNITS.length + unit) * 4 + stage
interface Row { look: number; size: number; mid: number; tilt: number; used: number }
/** One row of photographs per look. They are taken when the first of them turns up; the row that has been idle for longest makes way. */
class Album {
  readonly rows: Row[] = Array.from({ length: ROWS }, () => ({ look: -1, size: 1, mid: 0, tilt: -1, used: -1 }))
  /** In which row a look is, -1 for none. */
  readonly at = new Int16Array(UNITS.length * 12).fill(-1)
  /** The angle at which photographs are taken. */
  tilt = TILT
  /** Up to which level the gear stays as it is, for every kind and rank. */
  readonly stages: Uint8Array
  private readonly out: THREE.WebGLRenderTarget; private readonly raw: THREE.WebGLRenderTarget
  private readonly paint: THREE.ShaderMaterial; private readonly flat: THREE.ShaderMaterial
  private readonly up = { value: new THREE.Vector3() }
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 40)
  private readonly studio = new THREE.Scene(); private readonly wall = new THREE.Scene()
  private readonly models: THREE.Mesh[] = []; private readonly sheet = new THREE.PlaneGeometry(2, 2)
  private now: { side: number; half: number; mid: number } = { side: 0, half: 1, mid: 0 }
  private readonly cell: number

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly kit: Kit, light: Mood, fine: boolean) {
    const cell = this.cell = Math.min(fine ? 117 : 58, Math.floor(renderer.capabilities.maxTextureSize / ROWS)), wide = cell * SHOTS
    this.stages = Uint8Array.from({ length: UNITS.length * 4 }, (_, k) => kit.has(UNITS[k >> 2].id) ? kit.stageAt(UNITS[k >> 2].id, (k & 3) + 1) - 1 : 0)
    this.raw = new THREE.WebGLRenderTarget(wide, cell, { samples: 4, depthBuffer: true })
    this.out = new THREE.WebGLRenderTarget(wide, cell * ROWS, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter })
    // The battlefield turns its light with a camera that has depth; the studio keeps its own.
    this.paint = figurePaint({ ...light, up: this.up, sun: { value: light.sun.value.clone() } })
    const { paint } = this, { uniforms } = paint
    for (let n = 0; n < SHOTS; n++) {
      const model = new THREE.Mesh(this.sheet as THREE.BufferGeometry, paint), [walk, kick, sweep, spun] = POSE[n % POSES], x = (n + .5) / SHOTS * 2 - 1
      model.rotation.y = Math.PI / 2 - (Math.floor(n / POSES) - 3) * Math.PI / 6; model.frustumCulled = false
      model.onBeforeRender = () => {
        const { side, half, mid } = this.now
        uniforms.cell.value.set(x, 0, 1 / SHOTS, 1); uniforms.span.value.set(half, mid / Math.cos(this.tilt))
        uniforms.walk.value = walk; uniforms.kick.value = kick; uniforms.sweep.value = sweep; uniforms.spun.value = spun; uniforms.uTeam.value = TEAM[side]; uniforms.uGlow.value = TEAM_LIGHT[side]
        paint.uniformsNeedUpdate = true
      }
      this.models.push(model); this.studio.add(model)
    }
    // Every body gets a line around it, which also keeps it whole in the small copies for far away.
    this.flat = new THREE.ShaderMaterial({ uniforms: { map: { value: this.raw.texture }, px: { value: new THREE.Vector2(1.5 / wide, 1.5 / cell) }, edge: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec2 px; uniform vec3 edge; varying vec2 vUv;
        void main() {
          vec4 c = texture2D(map, vUv); float near = c.a;
          for (int i = 0; i < 8; i++) { float a = float(i) * .7854; near = max(near, texture2D(map, vUv + vec2(cos(a), sin(a)) * px).a); }
          gl_FragColor = vec4(mix(edge, c.rgb / max(c.a, .01), c.a), max(c.a, near));
        }`, depthTest: false, depthWrite: false })
    const picture = new THREE.Mesh(this.sheet, this.flat); picture.frustumCulled = false; this.wall.add(picture)
  }
  get texture() { return this.out.texture }
  /** Photographs a look into a row. */
  private take(row: Row, look: number) {
    const { renderer, raw, out, cell, tilt } = this, unit = (look >> 2) % UNITS.length, side = Math.floor((look >> 2) / UNITS.length), stage = look & 3, geometry = this.kit.build(UNITS[unit].id, stage + 1), [own, mid] = frame(geometry, tilt)
    if (row.look >= 0) this.at[row.look] = -1
    Object.assign(row, { look, size: own / .9, mid, tilt }); this.at[look] = this.rows.indexOf(row)
    this.now = { side, half: row.size / 2, mid }
    for (const model of this.models) model.geometry = geometry
    renderer.setRenderTarget(raw); renderer.clear(); renderer.render(this.studio, this.camera)
    const y = this.rows.indexOf(row) * cell
    out.viewport.set(0, y, out.width, cell); out.scissor.set(0, y, out.width, cell); out.scissorTest = true
    this.flat.uniforms.edge.value.set(...EDGE[side][stage]); renderer.setRenderTarget(out); renderer.render(this.wall, this.camera)
  }
  /** Sees to it that all these looks are there, first the ones nothing else could stand in for, and renews a few photographs taken from another angle. */
  serve(wanted: readonly number[], clock: number, limit: number) {
    const { at, rows, tilt } = this, jobs: [Row, number][] = [], taken = new Set<Row>()
    for (const look of wanted) if (at[look] >= 0) rows[at[look]].used = clock
    const missing = wanted.filter(look => at[look] < 0).sort((a, b) => this.standIn(a) - this.standIn(b))
    for (const look of missing) {
      if (jobs.length >= limit && this.standIn(look) >= 0) break
      let free: Row | null = null
      for (const row of rows) if (!taken.has(row) && row.used < clock && (!free || row.used < free.used)) free = row
      if (!free) break
      free.used = clock; taken.add(free); jobs.push([free, look])
    }
    if (rows.some(row => row.look >= 0 && row.tilt !== tilt && !taken.has(row))) for (const row of [...rows].sort((a, b) => b.used - a.used)) {
      if (jobs.length >= limit) break
      if (row.look >= 0 && row.tilt !== tilt && !taken.has(row)) jobs.push([row, row.look])
    }
    if (!jobs.length) return
    const { renderer, out } = this, before = { target: renderer.getRenderTarget(), auto: renderer.autoClear, color: renderer.getClearColor(new THREE.Color()).clone(), alpha: renderer.getClearAlpha() }
    this.camera.position.set(0, Math.sin(tilt) * 14, Math.cos(tilt) * 14); this.camera.lookAt(0, 0, 0); this.up.value.set(0, Math.cos(tilt), Math.sin(tilt))
    renderer.setClearColor(0, 0); renderer.autoClear = false
    jobs.forEach(([row, look], n) => {
      // The album makes its smaller copies after every picture that goes in, so only the last one may do it.
      out.texture.generateMipmaps = n === jobs.length - 1
      this.take(row, look)
    })
    renderer.setRenderTarget(before.target); renderer.autoClear = before.auto; renderer.setClearColor(before.color, before.alpha)
  }
  /** The row of the same soldier in the gear of another level, -1 for none. */
  standIn(look: number) {
    const own = look & ~3
    for (let stage = look & 3; stage >= 0; stage--) if (this.at[own + stage] >= 0) return this.at[own + stage]
    for (let stage = (look & 3) + 1; stage < 4; stage++) if (this.at[own + stage] >= 0) return this.at[own + stage]
    return -1
  }
  /** All of them are gone, as after the loss of the graphics context, and are taken again. */
  renew() { for (const row of this.rows) row.tilt = -1; this.serve([], 0, ROWS) }
  dispose() { this.out.dispose(); this.raw.dispose(); this.paint.dispose(); this.flat.dispose(); this.sheet.dispose() }
}

/** What colours a body for the moment: just hit, unseen, slowed, frenzied, fired up by a pulse. Good things shine in the colour
 * of the army, or nobody could tell who is who; that light has a share below zero, dyes whatever is white and is laid on top. */
/** From close by the light on frenzied soldiers would bleach them. */
export const DIM = .4
export function tintOf(battle: Battle, i: number, out: Float32Array, k: number, near = false) {
  const { crowd, time } = battle, owner = crowd.side[i], since = time - crowd.hurtAt[i]
  let r = 1, g = 1, b = 1, a = 0
  if (since < .1) a = .38 * (1 - since / .1)
  else if (time < crowd.slow[i]) { r = .5; g = 1; b = .8; a = .3 }
  else if (crowd.veiled[i]) { r = .16; g = .04; b = .1; a = .3 }
  else if (owner < 2) {
    const army = battle.sides[owner]
    if (time < army.frenzyUntil) { r = owner ? 1 : .1; g = owner ? .34 : .55; b = owner ? .16 : 1; a = -.3 - .2 * Math.sin(time * 11 + i) }
    else if (time < army.pulseUntil) { r = owner ? 1 : .5; g = owner ? .7 : .85; b = owner ? .45 : 1; a = -.22 - .16 * Math.sin(time * 9 + i) }
  }
  out[k] = r; out[k + 1] = g; out[k + 2] = b; out[k + 3] = near && a < 0 ? a * DIM : a
}
/** How far somebody unseen has faded, from 0 to 1. */
export const faded = (veiled: number, time: number, i: number) => veiled ? .6 + .1 * Math.sin(time * 2.4 + i * 1.7) : 0

/** Somebody who has been shot. `solid` while a body in 3D falls over in place of the picture. */
export interface Fallen { look: number; dir: number; flip: number; x: number; y: number; dx: number; dy: number; at: number; side: number; type: number; rank: number; spin: number; heading: number; solid: boolean }
/** Where a camera with depth hovers, over which spot of the field and how high, which way it looks, and how much wider the
 * picture gets with every metre from it; every soldier is then shown the way it is seen from there. */
export interface Lookout { x: number; y: number; high: number; ahead: readonly [number, number, number]; right: readonly [number, number, number]; wide: number }
const LIMIT = CAPACITY + 500
export class Army {
  readonly group = new THREE.Group()
  private readonly geometry = new THREE.InstancedBufferGeometry()
  private readonly path = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly look = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly tint = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly bulk = new THREE.InstancedBufferAttribute(new Float32Array(LIMIT * 4), 4).setUsage(THREE.DynamicDrawUsage)
  private readonly uniforms = { atlas: { value: null as THREE.Texture | null }, mixing: { value: 1 }, metre: { value: 10 }, lean: { value: new THREE.Vector2(...LEAN) } }
  private readonly gaze = new Float32Array(CAPACITY)
  /** Who was unseen the last time, to show when they step out of the dark, and whose place in the lists that was. */
  private readonly unseen = new Uint8Array(CAPACITY); private readonly born = new Uint16Array(CAPACITY)
  private readonly materials: THREE.ShaderMaterial[] = []
  private readonly quad = new THREE.PlaneGeometry(1, 1)
  private readonly album: Album
  private readonly stamp = new Int32Array(UNITS.length * 12)
  private clock = 0
  readonly fallen: Fallen[] = []
  /** Turn of the camera around the vertical axis. */
  turn = 0
  /** Set while the battle is watched through a camera with depth. */
  lookout: Lookout | null = null
  /** Somebody who was shot down has hit the ground. */
  onCrash: (x: number, y: number, side: number, type: number) => void = () => {}
  /** Somebody nobody had seen coming shows up. */
  onReveal: (x: number, y: number, high: number, side: number) => void = () => {}

  constructor(renderer: THREE.WebGLRenderer, kit: Kit, battle: Battle, light: Mood, fine: boolean) {
    this.album = new Album(renderer, kit, light, fine)
    this.album.serve(castOf(battle).filter(({ unit }) => kit.has(UNITS[unit].id)).map(({ unit, side }) => lookOf(side, unit, 0)), 0, ROWS)
    this.uniforms.atlas.value = this.album.texture
    this.geometry.index = this.quad.index
    this.geometry.setAttribute('position', this.quad.attributes.position); this.geometry.setAttribute('uv', this.quad.attributes.uv)
    this.geometry.setAttribute('path', this.path); this.geometry.setAttribute('look', this.look); this.geometry.setAttribute('tint', this.tint); this.geometry.setAttribute('bulk', this.bulk)
    this.geometry.instanceCount = 0
    // look: photograph, mirrored, height, how far gone (2 for bodies that are drawn in 3D). tint: a colour and its share, below zero for light on top.
    // bulk: metres the photograph covers, its middle, side plus three times the rank plus a tenth of the width, turn of the falling.
    const place = `attribute vec4 path; attribute vec4 look; attribute vec4 tint; attribute vec4 bulk; uniform float mixing; uniform float metre; ${LAY} ${ENLARGE}
      vec3 spot() { vec2 p = mix(path.xy, path.zw, mixing); return vec3(p.x, look.z, p.y); }
      float far(vec4 at) { return projectionMatrix[2][3] < -.5 ? max(.1, -at.z) : 1.; }`
    // Both faces: a soldier walking left is the mirrored picture, and mirroring turns the quad's back to the camera.
    const body = new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: `${place} varying vec2 vUv; varying vec4 vTint; varying float vGone;
        void main() {
          if (look.w > 1.5) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec4 at = viewMatrix * vec4(spot(), 1.);
          vec2 q = position.xy * vec2(look.y, 1.) * bulk.x + vec2(0., bulk.y);
          float c = cos(bulk.w), s = sin(bulk.w); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
          // In front of the ground under its feet, however low the camera looks.
          float down = viewMatrix[1][2]; at.xy += q * enlarged(far(at), metre); gl_Position = lay(at, .344 * bulk.x * sqrt(max(0., 1. - down * down)) / max(.2, down));
          vUv = (vec2(mod(look.x, ${SHOTS}.), floor(look.x / ${SHOTS}.)) + uv) / vec2(${SHOTS}., ${ROWS}.);
          vTint = tint; vGone = look.w;
        }`,
      fragmentShader: `uniform sampler2D atlas; varying vec2 vUv; varying vec4 vTint; varying float vGone;
        void main() {
          vec4 c = texture2D(atlas, vUv);
          if (c.a < .5) discard;
          // The dead and the unseen fade in a fine, even screen instead of through costly transparency.
          if (vGone > 0.) { ivec2 g = ivec2(gl_FragCoord.xy) & 3; int k = (g.x ^ g.y) & 3; if ((float(((k & 1) << 3) | ((g.y & 1) << 2) | (k & 2) | (g.y >> 1)) + .5) / 16. < vGone) discard; }
          gl_FragColor = vec4(vTint.a < 0. ? c.rgb * mix(vec3(1.), .3 + vTint.rgb * 1.1, -vTint.a * .95) - vTint.rgb * vTint.a * .6 : mix(c.rgb, vTint.rgb, vTint.a), 1.);
        }` })
    // A soft shadow, and around it a breath of the army's colour on the dark ground, wider and brighter for those who have been promoted.
    const shade = new THREE.ShaderMaterial({ uniforms: this.uniforms, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `${place} uniform vec2 lean; varying vec2 vP; varying float vDim; varying vec3 vTeam; varying float vRank;
        void main() {
          vec3 p = spot(); float high = p.y, who = floor(bulk.z), side = mod(who, 3.), wide = fract(bulk.z) * 10.;
          vec2 r = position.xy * wide * enlarged(far(viewMatrix * vec4(p, 1.)), metre) * 1.9;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x + r.x + high * lean.x, .05, p.z + r.y + high * lean.y, 1.);
          vP = position.xy * 2.; vRank = floor(who / 3.); vDim = (high > 1. ? .55 : 1.) * (look.w > 1.5 ? 1. : 1. - look.w); vTeam = side < .5 ? vec3(.12, .4, 1.) : side < 1.5 ? vec3(1., .2, .1) : vec3(1., .62, .14);
        }`,
      fragmentShader: `varying vec2 vP; varying float vDim; varying vec3 vTeam; varying float vRank;
        void main() { float r = length(vP), dark = smoothstep(.62, .16, r) * .62 * vDim, rim = smoothstep(1., .5, r) * smoothstep(.2, .6, r) * (.3 + .1 * vRank) * vDim; gl_FragColor = vec4(vTeam * rim, dark + rim * .3); }` })
    this.materials.push(body, shade)
    const shadows = new THREE.Mesh(this.geometry, shade), bodies = new THREE.Mesh(this.geometry, body)
    shadows.renderOrder = 3; bodies.renderOrder = 4; shadows.frustumCulled = bodies.frustumCulled = false
    this.group.add(shadows, bodies)
  }
  /** Takes all photographs again after the graphics context came back empty. All at once: whoever returns to the game finds it paused, and a paused battle takes no step that would do it. */
  bake() { this.album.renew() }
  /** The angle from above at which the camera looks at the field from now on. */
  set tilt(tilt: number) { this.album.tilt = tilt }
  get tilt() { return this.album.tilt }
  /** How many pixels of the page one metre covers, one metre away from a camera with depth. */
  set metre(value: number) { this.uniforms.metre.value = value }
  /** Which way shadows fall on the field, per metre of height. */
  set lean([x, y]: readonly [number, number]) { this.uniforms.lean.value.set(x, y) }

  /** Somebody has been shot; the big ones are taken care of elsewhere. `n` is the rank. */
  fall({ x, y, a: type, b: heading, side, n: rank }: Fx, time: number) {
    if (UNITS[type].giant || this.fallen.length > 420) return
    const def = UNITS[type], look = lookOf(side, type, this.album.stages[type * 4 + rank]), pace = def.armor === 'air' ? def.speed * .55 : .5 + Math.random() * .8, { dir, flip } = facing(heading, this.turnAt(x, y)), back = def.armor === 'air' ? 1 : -1
    this.fallen.push({ look, dir, flip, x, y, dx: Math.cos(heading) * pace * back, dy: Math.sin(heading) * pace * back, at: time, side, type, rank, spin: (Math.random() < .5 ? -1 : 1) * (.7 + Math.random() * .6), heading, solid: false })
  }
  /** Which way the camera looks at a spot, about the vertical axis. */
  private turnAt(x: number, y: number) { const { lookout } = this; return lookout ? Math.atan2(x - lookout.x, lookout.y - y) : this.turn }

  /** Copies the state of the battle after a step. `seconds` is how long that step lasts, 0 to look at the same moment from somewhere else; whoever is marked in `solid` is drawn in 3D elsewhere. */
  sync(battle: Battle, seconds: number, solid: Uint8Array | null = null) {
    const { crowd, time } = battle, { x, y, px, py, type, side, alive, heading, aiming, fired, gen, rank, veiled } = crowd, { album, stamp, unseen, born, lookout } = this, { stages, rows, at } = album
    const path = this.path.array as Float32Array, look = this.look.array as Float32Array, tint = this.tint.array as Float32Array, bulk = this.bulk.array as Float32Array, kinds = UNITS.length, clock = ++this.clock
    const wanted: number[] = [], want = (own: number) => { if (stamp[own] !== clock) { stamp[own] = clock; wanted.push(own) } }
    for (let i = 0; i < crowd.top; i++) if (alive[i] && !UNITS[type[i]].giant) want((side[i] * kinds + type[i]) * 4 + stages[type[i] * 4 + rank[i]])
    album.serve(wanted, clock, 4)
    let n = 0
    for (let i = 0; i < crowd.top && n < LIMIT; i++) {
      if (!alive[i]) continue
      const kind = type[i], def = UNITS[kind]
      if (def.giant) continue
      const own = (side[i] * kinds + kind) * 4 + stages[kind * 4 + rank[i]], row = at[own] >= 0 ? at[own] : album.standIn(own)
      if (row < 0) continue
      const air = def.armor === 'air'
      if (born[i] !== gen[i]) { born[i] = gen[i]; unseen[i] = veiled[i]; this.gaze[i] = heading[i] }
      let turn = heading[i] - this.gaze[i]
      turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2
      if (seconds) this.gaze[i] += Math.abs(turn) > 2 ? turn : turn * .45
      const { dir, flip } = facing(this.gaze[i], lookout ? Math.atan2(x[i] - lookout.x, lookout.y - y[i]) : this.turn), beat = Math.floor((time * (air ? 5 : 1.7 + def.speed * .72) + i * .37 + gen[i] * .11) * 2) & 3
      const moved = Math.abs(x[i] - px[i]) + Math.abs(y[i] - py[i]) > .02, busy = aiming[i] === 1, stride = beat === 0 ? STEP_A : beat === 2 ? STEP_B : busy ? READY : PASS
      const pose = time - fired[i] < .13 ? FIRE : air || moved ? stride : READY, k = n * 4, scale = SIZES[kind] * (1 + rank[i] * GROWTH), { size, mid } = rows[row], high = air ? FLY + Math.sin(time * 2.6 + i) * .2 : 0
      path[k] = px[i]; path[k + 1] = py[i]; path[k + 2] = x[i]; path[k + 3] = y[i]
      look[k] = (row * DIRS + dir) * POSES + pose; look[k + 1] = flip; look[k + 2] = high; look[k + 3] = solid?.[i] ? 2 : faded(veiled[i], time, i)
      if (unseen[i] !== veiled[i]) { if (unseen[i]) this.onReveal(x[i], y[i], high, side[i]); unseen[i] = veiled[i] }
      tintOf(battle, i, tint, k, !!lookout)
      bulk[k] = size * scale; bulk[k + 1] = mid * scale; bulk[k + 2] = side[i] + rank[i] * 3 + Math.min(.95, def.r * scale * (1 + rank[i] * .1) * .115 + .012); bulk[k + 3] = 0
      n++
    }
    for (let f = this.fallen.length - 1; f >= 0; f--) {
      const body = this.fallen[f], def = UNITS[body.type], air = def.armor === 'air', age = time - body.at, drop = air ? .85 : .3, life = air ? drop : 1.05, row = at[body.look] >= 0 ? at[body.look] : album.standIn(body.look)
      if (age > life || n >= LIMIT || row < 0) { if (air) this.onCrash(body.x + body.dx * drop, body.y + body.dy * drop, body.side, body.type); this.fallen.splice(f, 1); continue }
      if (body.solid) continue
      const k = n * 4, scale = SIZES[body.type] * (1 + body.rank * GROWTH), { size, mid } = rows[row], before = Math.max(0, age - seconds), move = air ? 1 : 1 / (1 + age * 6), t = Math.min(1, age / drop)
      path[k] = body.x + body.dx * before * move; path[k + 1] = body.y + body.dy * before * move; path[k + 2] = body.x + body.dx * age * move; path[k + 3] = body.y + body.dy * age * move
      look[k] = (row * DIRS + body.dir) * POSES + (air ? PASS : READY); look[k + 1] = body.flip; look[k + 2] = air ? FLY * (1 - t * t) : 0; look[k + 3] = air ? 0 : Math.max(0, (age - .55) / .5)
      tint[k] = .1; tint[k + 1] = .08; tint[k + 2] = .1; tint[k + 3] = Math.min(.62, .2 + age * .9)
      bulk[k] = size * scale; bulk[k + 1] = mid * scale; bulk[k + 2] = body.side + .02; bulk[k + 3] = body.spin * (air ? t * 1.6 : 1 - (1 - t) ** 2)
      n++
    }
    this.geometry.instanceCount = n
    for (const attribute of [this.path, this.look, this.tint, this.bulk]) { attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * 4); attribute.needsUpdate = true }
  }
  /** `mix` runs from 0 to 1 between two steps of the simulation. */
  blend(mix: number) { this.uniforms.mixing.value = mix }
  /** Whoever is falling from the sky right now, for their smoke. */
  get wrecks() { return this.fallen.filter(f => UNITS[f.type].armor === 'air') }
  dispose() { this.album.dispose(); this.geometry.dispose(); this.quad.dispose(); this.materials.forEach(m => m.dispose()) }
}
