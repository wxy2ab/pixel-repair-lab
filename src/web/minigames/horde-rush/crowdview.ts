// Draws every runner on the field. Each kind of body is one or two draw calls however many there are: a rounded model up
// close and a coarser one farther off, both animated on the graphics card from a phase that follows the ground they cover.
import * as THREE from 'three'
import { ACES, ACE_PLANS, badge } from './aces'
import { Batch, square } from './batch'
import { ALLY, CAP, FOE, FOE_AIR } from './crowd'
import type { Battle, Fx as Event } from './engine'
import { Fallen, LIE, SINK, TRACES, type Body, type Hollow, type Trace } from './fallen'
import { CHIP, DOT, PUFF, SHOCK, STAR, rgb, type Fx } from './fx'
import { WATER_Y, type Land } from './land'
import { liftGrid } from './maps'
import type { ModelLibrary } from './models'
import { clamp } from './rng'
import type { Squad } from './squads'
import { crowdMaterial, GAITS, PROP, propMaterial, TRACE, traceMaterial } from './style'
import { heroKit } from './tech'
import type { UnitKind } from './types'
import { UNITS } from './units'
import { TONES, stuff, type Vfx } from './vfx'

const KINDS = Object.keys(UNITS) as UnitKind[], SHAPES = Object.keys(TRACES) as Trace[], TAU = Math.PI * 2
/** How the giants strike: how high the arms go, where they come to rest after the blow, how far the body turns into it, and how high it leaps before it lands. */
export const POSE: Partial<Record<UnitKind, { up: number; end?: number; twist?: number; hop?: number }>> = {
  ogre: { up: 1.1, twist: 1.15 }, golem: { up: 1.8, hop: .35 }, titan: { up: 1.8, hop: .8 }, overlord: { up: 1.5, twist: .7, hop: .2 }, catapult: { up: .9, end: -.3 }, ram: { up: .8 }, drake: { up: .5, hop: .5 },
}
const RUNNER = [['iPos', 4], ['iAct', 4], ['iLook', 4]] as const, LOST = [...RUNNER, ['iGone', 1]] as const
const DOME_VERT = /* glsl */`
attribute vec4 iPos; attribute vec4 iDome;
varying vec3 vN; varying vec3 vP; varying vec3 vE; varying float vFlash;
void main() {
  vec3 p = position * iDome.xyz, n = normalize(position / iDome.xyz);
  float c = cos(iPos.w), s = sin(iPos.w);
  p.xz = vec2(c * p.x + s * p.z, c * p.z - s * p.x); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x);
  vP = position * iDome.xyz; vFlash = iDome.w; vN = n;
  vec4 w = vec4(p + iPos.xyz, 1.0);
  vE = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`
const DOME_FRAG = /* glsl */`
uniform float uTime;
varying vec3 vN; varying vec3 vP; varying vec3 vE; varying float vFlash;
// How far a point is from the edge of its honeycomb cell.
float comb(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
  vec2 q = abs(dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw);
  return 0.5 - max(dot(q, s * 0.5), q.x);
}
void main() {
  vec3 n = normalize(vN), w = abs(n);
  float rim = 1.0 - abs(dot(n, normalize(vE)));
  vec2 p = w.y > 0.62 ? vP.xz : w.x > w.z ? vP.zy : vP.xy;
  float web = smoothstep(0.09, 0.03, comb(p * 0.95));
  float wave = smoothstep(0.75, 1.0, sin(vP.y * 1.6 - (vP.x + vP.z) * 0.5 - uTime * 2.6));
  vec3 c = mix(vec3(0.5, 0.22, 0.92), vec3(0.93, 0.62, 1.0), clamp(rim * 0.9 + web * 0.5 + vFlash * 0.7, 0.0, 1.0));
  float a = 0.2 + 0.6 * pow(rim, 1.8) + web * (0.26 + 0.12 * wave + 0.4 * vFlash) + wave * 0.07 + vFlash * 0.25;
  a = min(a, 0.95) * smoothstep(-0.05, 0.25, vP.y);
  gl_FragColor = vec4(c * a, a * 0.86);
}`
const BLOB_VERT = /* glsl */`
attribute vec4 iPos; attribute float iDark;
varying vec2 vUv; varying float vDark;
void main() { vUv = position.xy; vDark = iDark; gl_Position = projectionMatrix * viewMatrix * vec4(iPos.x + position.x * iPos.w * 1.16 + position.y * iPos.w * 0.22, iPos.y, iPos.z - position.y * iPos.w * 0.9, 1.0); }`
const BLOB_FRAG = /* glsl */`
varying vec2 vUv; varying float vDark;
void main() { float d = dot(vUv, vUv); if (d > 1.0) discard; gl_FragColor = vec4(0.06, 0.07, 0.13, vDark * (1.0 - d) * (1.0 - d * 0.3)); }`

/** Soft round shadows under whatever moves: place and radius, and how dark. */
export function shades(cap: number) {
  const shape = square(), mat = new THREE.ShaderMaterial({ vertexShader: BLOB_VERT, fragmentShader: BLOB_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const batch = new Batch(shape, mat, [['iPos', 4], ['iDark', 1]], cap)
  batch.mesh.renderOrder = 1
  return { batch, trash: [shape, mat] }
}

/** What the camera can see, and how near a body must be for its full model. */
export class Eye {
  private planes = new Float32Array(24)
  private frustum = new THREE.Frustum()
  private m = new THREE.Matrix4()
  x = 0; y = 0; z = 0
  fine = 40
  look(cam: THREE.Camera) {
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.m)
    this.frustum.planes.forEach((p, i) => { this.planes[i * 4] = p.normal.x; this.planes[i * 4 + 1] = p.normal.y; this.planes[i * 4 + 2] = p.normal.z; this.planes[i * 4 + 3] = p.constant })
    this.x = cam.position.x; this.y = cam.position.y; this.z = cam.position.z
  }
  sees(x: number, y: number, z: number, r: number) {
    const p = this.planes
    for (let i = 0; i < 16; i += 4) if (p[i] * x + p[i + 1] * y + p[i + 2] * z + p[i + 3] < -r) return false
    return true
  }
}

/** Soldiers of a high camp stand a little taller. */
const stature = (kit: number) => 1 + .035 * Math.max(0, kit - 1)
export class CrowdView {
  readonly group = new THREE.Group()
  /** Runners in sight, and how many of them each side has: for the rumble. */
  seen = 0
  private near: Batch[] = []
  private far: Batch[] = []
  /** The same two for those who are just falling, the rough traces that are left of them, and the colour of each kind. */
  private lost: Batch[] = []
  private lostFar: Batch[] = []
  private traces: Batch[] = []
  private tones: THREE.Color[] = []
  private shields: Batch
  private strewn: Batch
  private domes: Batch
  private blobs: Batch
  private phase = new Float32Array(CAP)
  private ang = new Float32Array(CAP)
  private age = new Float32Array(CAP)
  private flash = new Float32Array(CAP)
  private hp = new Float32Array(CAP)
  private code = new Uint8Array(CAP).fill(255)
  private gen = new Uint16Array(CAP)
  private vis = new Int32Array(CAP)
  private shoves = new Uint8Array(CAP)
  /** The level of each camp, whose kit its soldiers wear, and that of the command tent for the specialists. */
  private kits = new Map<number, number>()
  private court = 1
  readonly fallen = new Fallen()
  private loose: { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; pitch: number; spin: number; goal: number; sunk: number; t: number; life: number }[] = []
  /** Height of the ground, or of the leap over a brook or trunk, at each half metre. */
  private lift: Float32Array
  private sw: number
  private trash: { dispose(): void }[] = []
  private dust = 0
  private walk = 0
  private clashes = 0

  constructor(private battle: Battle, lib: ModelLibrary, private land: Land, private fx: Fx, private vfx: Vfx, rim: { value: THREE.Color }, smooth = false) {
    for (const kind of KINDS) {
      const def = UNITS[kind], mat = this.keep(crowdMaterial(GAITS[kind], def.height, rim))
      const near = new Batch(lib.body(kind), mat, RUNNER, 64), far = new Batch(lib.body(kind, def.height * .15), mat, RUNNER, 128)
      const grey = this.keep(crowdMaterial(GAITS[kind], def.height, rim, true, smooth)), lost = new Batch(lib.body(kind), grey, LOST, 16), lostFar = new Batch(lib.body(kind, def.height * .15), grey, LOST, 64)
      for (const b of [near, far, lost, lostFar]) b.mesh.receiveShadow = true
      near.mesh.name = kind; far.mesh.name = kind + '~'; lost.mesh.name = kind + '-lost'; lostFar.mesh.name = kind + '-lost~'
      this.near.push(near); this.far.push(far); this.lost.push(lost); this.lostFar.push(lostFar)
      this.group.add(near.mesh, far.mesh, lost.mesh, lostFar.mesh)
      this.tones.push(lib.tone(kind))
    }
    const grey = this.keep(traceMaterial(rim, smooth)), lay = (name: string, g: THREE.BufferGeometry) => {
      const b = new Batch(g, grey, TRACE, 128)
      b.mesh.receiveShadow = true; b.mesh.name = 'trace-' + name
      this.group.add(b.mesh)
      return b
    }
    this.traces = SHAPES.map(t => lay(t, lib.still('remains', TRACES[t])))
    this.strewn = lay('shield', lib.still('legionshield'))
    this.shields = new Batch(lib.still('legionshield'), this.keep(propMaterial(rim, land.time)), PROP, 256)
    this.group.add(this.shields.mesh)
    const premul = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const
    this.domes = new Batch(this.keep(dome()), this.keep(new THREE.ShaderMaterial({ vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, uniforms: { uTime: land.time }, ...premul })), [['iPos', 4], ['iDome', 4]], 8)
    this.domes.mesh.renderOrder = 5
    const { batch, trash } = shades(1024)
    this.blobs = batch
    this.trash.push(...trash)
    this.group.add(this.domes.mesh, this.blobs.mesh)
    const { map } = battle
    this.lift = liftGrid(map)
    this.sw = map.w * 2 + 1
    // Near a shore the ground dips; feet follow it.
    for (let j = 0, k = 0; j <= map.h * 2; j++) for (let i = 0; i < this.sw; i++, k++) if (!this.lift[k] && land.lakeAt(i / 2, j / 2) < 1) this.lift[k] = Math.min(0, Math.max(-.5, land.height(i / 2, j / 2)))
  }
  private keep<T extends { dispose(): void }>(t: T) { this.trash.push(t); return t }

  /** Where feet are at a point. */
  stand(x: number, z: number) {
    const { sw } = this, sh = this.lift.length / sw, fx = x * 2, fz = z * 2
    if (fx < 0 || fz < 0 || fx >= sw - 1 || fz >= sh - 1) return 0
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * sw + i, l = this.lift
    return (l[k] * (1 - u) + l[k + 1] * u) * (1 - v) + (l[k + sw] * (1 - u) + l[k + sw + 1] * u) * v
  }

  draw(alpha: number, dt: number, eye: Eye) {
    const b = this.battle, c = b.crowd, { phase, ang, age, flash, hp, code, gen, vis, shoves } = this
    const all = [this.near, this.far, this.lost, this.lostFar, this.traces]
    for (const list of all) for (const x of list) x.begin()
    this.shields.begin(); this.strewn.begin(); this.domes.begin(); this.blobs.begin()
    const fine = eye.fine * eye.fine, turn = Math.min(1, dt * 11)
    let seen = 0
    // Whoever is held up by a wall runs on the spot and shoves.
    shoves.fill(0, 0, c.n)
    for (const q of b.squads.list) if (q.leaning && !q.side) for (const i of q.slots) if (i >= 0) shoves[i] = 1
    // Whoever lies in wait crouches in the leaves.
    for (const q of b.squads.list) if (q.lurks) for (const i of q.slots) if (i >= 0) shoves[i] = 2
    this.kits.clear()
    for (const o of b.buildings) if (o.camp) this.kits.set(o.id, o.level)
    if (b.tent) this.court = b.tent.level
    for (const k of ACES) this.kits.set(badge(k), this.court)
    for (let i = 0; i < c.n; i++) {
      if (!c.alive[i]) continue
      if (code[i] === 255 || gen[i] !== c.gen[i]) {
        code[i] = KINDS.indexOf(c.def[i].kind); gen[i] = c.gen[i]; phase[i] = Math.random() * TAU; ang[i] = c.hd[i]; age[i] = 0; flash[i] = 0; hp[i] = c.hp[i]
      }
      const def = c.def[i], k = code[i], gait = GAITS[KINDS[k]], layer = c.layer[i], air = layer >= FOE_AIR, pace = c.pace[i]
      const x = c.px[i] + (c.x[i] - c.px[i]) * alpha, z = c.pz[i] + (c.z[i] - c.pz[i]) * alpha
      age[i] += dt
      const shove = shoves[i] === 1 && c.stunT[i] <= 0, lurks = shoves[i] === 2, run = c.stunT[i] > 0 ? 0 : clamp(pace / (def.speed * .55), shove ? .5 : 0, 1)
      phase[i] += dt * (air ? (gait.flap ? TAU * 9 / (3 + def.height * 3) : 2.2) + pace * .5 : c.stunT[i] > 0 ? 0 : Math.max(pace, shove ? def.speed * .6 : 0) / gait.stride * TAU + (pace < .3 ? 2.4 : 0))
      let turnBy = c.hd[i] - ang[i]
      turnBy -= Math.round(turnBy / TAU) * TAU
      ang[i] += turnBy * turn
      if (c.hp[i] < hp[i] - .01) { flash[i] = Math.min(1, flash[i] + (def.big ? .5 : .9)); hp[i] = c.hp[i] }
      else if (c.hp[i] > hp[i]) hp[i] = c.hp[i]
      if (flash[i] > 0) flash[i] = Math.max(0, flash[i] - dt * 6)
      let y = (def.y ?? 0) + (air ? 0 : this.stand(x, z)), hit = c.swing[i] > 0 ? Math.min(1, c.swing[i] / .2) : 0, twist = 0
      const act = c.raise[i], pose = act ? POSE[KINDS[k]] : undefined
      if (pose) {
        // The arms go up slowly and come down in a flash; then the giant gathers itself.
        const up = act > 0 ? act * (2 - act) : 0, down = act < 0 ? -act : 0, fast = clamp((down - .8) / .2, 0, 1)
        hit = act > 0 ? -pose.up * up : -(pose.up * fast + (pose.end ?? .45) * Math.min(1, down / .8) * (1 - fast))
        twist = (pose.twist ?? 0) * (act > 0 ? -up : (1 - fast) * down - fast)
        if (pose.hop) y += pose.hop * (act > .55 ? Math.sin((act - .55) / .45 * Math.PI * .62) : fast * .9)
      }
      if (!eye.sees(x, y + def.height * .5, z, def.height + 1)) continue
      vis[seen++] = i
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, close = def.big ? 1.9 : 1
      const batch = dx * dx + dy * dy + dz * dz < fine * close ? this.near[k] : this.far[k]
      const o = batch.next() * 4, [P, A, L] = batch.data
      P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = ang[i] + twist
      A[o] = phase[i]; A[o + 1] = air ? 1 : Math.max(.1, run); A[o + 2] = hit; A[o + 3] = 0
      const hot = 1 + flash[i] * 1.5
      let r = hot, g = hot, u = hot
      if (c.burnT[i] > 0) { const w = .5 + .5 * Math.sin(age[i] * 21 + i); r *= 1.5 + w * .4; g *= .85 + w * .3; u *= .45 }
      else if (c.stunT[i] > .2) { r *= .85; g *= 1.12; u *= 1.6 }
      else if (c.slowT[i] > 0) { if (c.slowK[i] < 1) { r *= .68; g *= .95; u *= 1.35 } else { const w = .5 + .5 * Math.sin(age[i] * 9); r *= 1.16 + w * .16; u *= .82 } }
      else if (c.weakT[i] > 0) { r *= 1.25; g *= 1.15; u *= .7 }
      if (lurks) { r *= .6; g *= .92; u *= .5 }
      L[o] = r; L[o + 1] = g; L[o + 2] = u
      const kit = layer === FOE || layer === FOE_AIR ? 0 : i === b.hero.i ? heroKit(b.studies) : this.kits.get(c.home[i]) ?? 1
      L[o + 3] = (age[i] < .26 && layer !== FOE ? .35 + 2.5 * age[i] : 1) * stature(kit) * (lurks ? .74 : 1) + kit * 8
      const s = this.blobs.next(), [S, D] = this.blobs.data
      S[s * 4] = x + (air ? 1.6 : .14); S[s * 4 + 1] = air ? .05 : Math.min(0, y) + .04; S[s * 4 + 2] = z - (air ? 1.4 : .1); S[s * 4 + 3] = def.r * (def.big ? 1.25 : 1.42) * (air ? 1.15 : 1)
      D[s] = air ? .26 : .42 - Math.max(0, y) * .16
      if (def.big && !air && run > .4) this.stomp(i, def.height, x, z, phase[i], pace, dt)
      if (def.big && c.hp[i] < c.maxHp[i] - .5 && !(b.squads.byId.get(c.squad[i])?.vehicle === i)) this.fx.bar(x, y + def.height + .45, z, .45 + def.height * .16, c.hp[i] / c.maxHp[i], layer & 1 ? BLUE : RED)
    }
    this.seen = seen
    for (const q of b.squads.list) if (q.cover) this.shelter(q, alpha, eye)
    this.fall(dt, eye, fine)
    this.fling(dt)
    for (const list of all) for (const x of list) x.end()
    this.shields.end(); this.strewn.end(); this.domes.end(); this.blobs.end()
    this.raise(seen, dt)
    this.clashes = Math.max(0, this.clashes - dt * 90)
  }

  /** Heavy feet send up dust each time one comes down. */
  private stomp(i: number, height: number, x: number, z: number, phase: number, pace: number, dt: number) {
    if (height < 2.5) return
    const now = Math.floor(phase / Math.PI), before = Math.floor((phase - dt * pace / GAITS[KINDS[this.code[i]]].stride * TAU) / Math.PI)
    if (now === before) return
    const c = rgb(this.land.palette.dirt), a = this.ang[i], side = now & 1 ? 1 : -1, r = this.battle.crowd.r[i] * .55
    const px = x + Math.cos(a) * r * side, pz = z - Math.sin(a) * r * side
    this.vfx.roll(3, px, pz, height * .06, height * .5, height * .24, stuff(c))
    if (height > 3) { this.fx.ring(SHOCK, px, pz, .3, height * .5, c, .35, .4, 0); this.vfx.spray('chunk', 2, px, .1, pz, stuff(c), { direction: [0, 1, 0], spread: .6, speed: [3, 6], size: [.12, .26] }) }
  }

  /** The tortoise of shields, the dome of a ward, and what is left of either. */
  private shelter(q: Squad, alpha: number, eye: Eye) {
    const { crowd: c } = this.battle, cover = q.cover!
    let n = 0, mx = 0, mz = 0, top = 0, sx = 0, sz = 0
    for (const i of q.slots) if (i >= 0 && c.alive[i]) { n++; mx += c.px[i] + (c.x[i] - c.px[i]) * alpha; mz += c.pz[i] + (c.z[i] - c.pz[i]) * alpha; top = Math.max(top, c.def[i].height); sx += Math.sin(this.ang[i]); sz += Math.cos(this.ang[i]) }
    if (cover.kind === 'vehicle' && q.vehicle >= 0 && c.alive[q.vehicle]) { const i = q.vehicle; mx = c.x[i]; mz = c.z[i]; n = 1; top = c.def[i].height }
    if (!n) return
    mx /= n; mz /= n
    if (!eye.sees(mx, 1, mz, q.len + q.hw + 2)) return
    // The shelter fits whoever is left, and turns with them rather than with the front rank.
    const l = Math.hypot(sx, sz) || 1, yaw = Math.atan2(sx / l, sz / l)
    let wide = 0, deep = 0
    if (cover.kind === 'ward') for (const i of q.slots) if (i >= 0 && c.alive[i]) { const dx = c.x[i] - mx, dz = c.z[i] - mz; wide = Math.max(wide, Math.abs(dx * sz - dz * sx) / l); deep = Math.max(deep, Math.abs(dx * sx + dz * sz) / l) }
    this.fx.bar(mx, (q.air ? c.def[q.slots.find(i => i >= 0) ?? 0]?.y ?? 0 : 0) + top + (cover.kind === 'ward' ? 1.7 : 1), mz, clamp(q.hw * .42, .7, 1.6), cover.hp / cover.max, cover.kind === 'ward' ? VIOLET : cover.kind === 'shields' ? GOLD : WOOD)
    if (cover.kind === 'ward') {
      const k = this.domes.next() * 4, [P, D] = this.domes.data
      P[k] = mx; P[k + 1] = q.air ? 3.2 : 0; P[k + 2] = mz; P[k + 3] = yaw
      D[k] = wide + 1; D[k + 1] = q.air ? 3 : Math.min(3.4, top + 1.15); D[k + 2] = deep + 1; D[k + 3] = clamp(1 - cover.hit * 5, 0, 1)
    } else if (cover.kind === 'shields') {
      const { files } = q, rows = Math.ceil(q.slots.length / files), shake = Math.max(0, .22 - cover.hit) * 1.4
      // A rank turns its shields as one, whichever way its bodies happen to be pushing.
      const turn = new Float32Array(rows * 2)
      for (let s = 0; s < q.slots.length; s++) { const i = q.slots[s], row = Math.floor(s / files); if (i >= 0 && c.alive[i]) for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) { turn[r * 2] += Math.sin(this.ang[i]); turn[r * 2 + 1] += Math.cos(this.ang[i]) } }
      for (let s = 0; s < q.slots.length; s++) {
        const i = q.slots[s]
        if (i < 0 || !c.alive[i]) continue
        const row = Math.floor(s / files), file = s % files, x = c.px[i] + (c.x[i] - c.px[i]) * alpha, z = c.pz[i] + (c.z[i] - c.pz[i]) * alpha, a = Math.atan2(turn[row * 2], turn[row * 2 + 1]), sx = Math.sin(a), sz = Math.cos(a)
        const bob = Math.abs(Math.sin(this.phase[i])) * .05 + this.stand(x, z), up = c.def[i].height
        const jolt = shake ? (Math.random() - .5) * shake : 0
        // Shields lie across the heads like roof tiles; the outermost ranks and files hold theirs upright.
        this.shield(x - sx * .34, up + .1 + bob + (s & 1) * .035, z - sz * .34, a, -1.42 + jolt, jolt)
        if (row === 0) this.shield(x + sx * .4, .14 + bob, z + sz * .4, a, -.12 + jolt, 0)
        if (row === rows - 1) this.shield(x - sx * .4, .14 + bob, z - sz * .4, a + Math.PI, -.12, 0)
        if (file === 0) this.shield(x + sz * .36, .14 + bob, z - sx * .36, a + Math.PI / 2, -.12 + jolt, 0)
        if (file === files - 1) this.shield(x - sz * .36, .14 + bob, z + sx * .36, a - Math.PI / 2, -.12 + jolt, 0)
      }
    }
  }
  private shield(x: number, y: number, z: number, yaw: number, pitch: number, roll: number, hot = 0) {
    const k = this.shields.next() * 4, [P, O, T] = this.shields.data
    P[k] = x; P[k + 1] = y; P[k + 2] = z; P[k + 3] = yaw
    O[k] = pitch; O[k + 1] = roll; O[k + 2] = 1; O[k + 3] = 1
    T[k] = T[k + 1] = T[k + 2] = 1; T[k + 3] = hot
  }
  /** Shields scatter when a tortoise breaks, and stick in the ground among the fallen. */
  scatter(x: number, z: number, r: number) {
    this.loose.splice(0, Math.max(0, this.loose.length - 182))
    for (let k = 0; k < 26; k++) {
      const a = Math.random() * TAU, d = Math.random() * r, v = 3 + Math.random() * 6
      this.loose.push({ x: x + Math.sin(a) * d, y: 1 + Math.random(), z: z + Math.cos(a) * d, vx: Math.sin(a) * v, vy: 5 + Math.random() * 5, vz: Math.cos(a) * v, yaw: Math.random() * TAU, pitch: Math.random() * TAU, spin: 6 + Math.random() * 10, goal: 0, sunk: 0, t: 0, life: LIE.whole * (.92 + Math.random() * .16) })
    }
  }
  private fling(dt: number) {
    let n = 0
    for (const s of this.loose) {
      if ((s.t += dt) > s.life) continue
      this.loose[n++] = s
      if (s.spin) {
        s.vy -= 20 * dt
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt
        if (s.y < .12 && s.vy < 0) { s.y = .12; s.vy *= -.3; s.vx *= .5; s.vz *= .5; s.spin *= .4 }
        s.pitch += s.spin * dt
        // It bites into the ground aslant.
        if (s.y < .2 && s.spin < 1) { s.spin = 0; s.goal = Math.round(s.pitch / TAU) * TAU + (Math.random() < .5 ? -1 : 1) * (.45 + Math.random() * .65) }
      } else if (s.sunk < 1) { s.sunk = Math.min(1, s.sunk + dt / SINK.time); s.pitch += (s.goal - s.pitch) * Math.min(1, dt * 12) }
      const gone = Fallen.gone(s), k = this.strewn.next(), o = k * 4, [P, O, T, G] = this.strewn.data
      P[o] = s.x; P[o + 1] = s.y * (1 - s.sunk) - SHIELD * Math.cos(s.goal) * s.sunk * (1 - SINK.shows * (1 - .5 * Math.max(0, gone - 1))); P[o + 2] = s.z; P[o + 3] = s.yaw
      O[o] = s.pitch; O[o + 1] = 0; O[o + 2] = 1; O[o + 3] = 1
      T[o] = T[o + 1] = T[o + 2] = 1; T[o + 3] = 0
      G[k] = gone
    }
    this.loose.length = n
  }

  /** A body that has just been struck down: `how` is 0 for a clash, 1 for a blast, 2 for fire, 4 for a fall into a pit, 3 for anything else. */
  fell(e: Event) {
    const kind = KINDS.indexOf(e.kind as UnitKind), def = UNITS[e.kind as UnitKind], how = e.n ?? 3, y = e.y ?? 0, foe = e.side === FOE || e.side === FOE_AIR
    if (kind < 0) return
    const colour = foe ? EMBER : AZURE, tone = foe ? TONES.wrath : TONES.core, h = def.height, { vfx } = this
    if (how === 0) {
      // Two bodies meet and both are gone in a flash.
      this.clashes++
      const calm = this.clashes > 70 ? .35 : 1
      if (Math.random() < calm) this.fx.puff(STAR, e.x, y + h * .6, e.z, foe ? WARM : PALE, { life: .16, size: .5 + h * .32, grow: .35, add: 1, a: .95 })
      if (Math.random() < calm) this.fx.puff(PUFF, e.x, y + h * .4, e.z, WHITE, { life: .34, size: .2 + h * .1, grow: .3, vy: 1.4, a: .8 })
      vfx.spray('spark', 2.5 * calm, e.x, y + h * .6, e.z, tone, { direction: [0, .7, 0], spread: 1, speed: [4, 9] })
      vfx.spray('mote', .7 * calm, e.x, y + h * .6, e.z, tone, { size: [.3, .55], speed: [1, 3.5] })
      if (Math.random() < calm) this.fx.puff(CHIP, e.x, y + h * .6, e.z, colour, { life: .5, size: .09 + h * .03, vx: (Math.random() - .5) * 6, vy: 3 + Math.random() * 3, vz: (Math.random() - .5) * 6, g: 16, spin: 9 })
    } else if (how === 4) { if (Math.random() < .4) this.fx.puff(PUFF, e.x, .3, e.z, rgb(this.land.palette.dirt), { life: .5, size: .24, grow: .4, vy: 1.3, a: .7 }) }
    else if (how === 2) { vfx.spray('flame', 1, e.x, y + h * .4, e.z, TONES.fire, { size: [.5 + h * .3, .8 + h * .4] }); vfx.spray('smoke', .5, e.x, y + h * .7, e.z, TONES.fire, { size: [.4 + h * .15, .7 + h * .2] }) }
    else if (Math.random() < .5) this.fx.puff(PUFF, e.x, y + h * .4, e.z, WHITE, { life: .3, size: .16 + h * .08, grow: .24, vy: 1, a: .65 })
    if (def.big) {
      this.fx.ring(SHOCK, e.x, e.z, .5, h * 1.3, foe ? WARM : PALE, .5)
      vfx.flash(e.x, y + h * .5, e.z, h * 1.5, tone)
      vfx.spray('spark', 8 + h * 3, e.x, y + h * .5, e.z, tone, { direction: [0, .5, 0], spread: 1.2, speed: [5, 12] })
      vfx.spray('chunk', 5 + h * 2, e.x, y + h * .5, e.z, stuff(colour), { direction: [0, .8, 0], spread: 1, speed: [4, 9], size: [.08 + h * .04, .16 + h * .09] })
      vfx.spray('smoke', 2 + h, e.x, y + h * .4, e.z, tone, { size: [h * .25, h * .42], speed: [1, 3] })
    }
    const speed = Math.hypot(e.vx ?? 0, e.vz ?? 0), kit = foe ? 0 : def.kind === 'hero' ? heroKit(this.battle.studies) : this.kits.get(e.id ?? -1) ?? 1
    this.fallen.add(def.kind, kit, { x: e.x, y, z: e.z, a: e.a ?? 0, vx: e.vx ?? 0, vz: e.vz ?? 0 }, how, how === 1 || how === 3 && speed > 2.5, how === 4 ? this.hollow(e.x, e.z) : undefined)
  }
  /** The pit at a spot. The first who fall in are gone from sight, and the last lie on top of the others; whoever fills it up may find it closed already. */
  private hollow(x: number, z: number): Hollow {
    const p = this.battle.pits.find(o => Math.hypot(o.x - x, o.z - z) < 3.5), r = ACE_PLANS.sapper.reach
    return p ? { x: p.x, z: p.z, r: r - .5, floor: HEAP - .5 * Math.max(0, p.room / p.whole) } : { x, z, r: r * .4, floor: HEAP }
  }
  private fall(dt: number, eye: Eye, fine: number) {
    if (dt > 0) this.fallen.step(dt, this.watch)
    for (const o of this.fallen.list) {
      const def = UNITS[o.kind]
      if (!eye.sees(o.x, o.y + .6, o.z, def.height + 1)) continue
      if (dt > 0 && def.big && o.t < THROES) this.throes(o, def.height, dt)
      else if (dt > 0 && Fallen.smokes(o) && Math.random() < dt * (def.big ? 4 : .22)) this.vfx.spray('smoke', 1, o.x, .2 + o.long * .15, o.z, TONES.fire, { size: [o.long * .22, o.long * .5], speed: [.4, 1.2] })
      const k = KINDS.indexOf(o.kind), gone = Fallen.gone(o), ground = Math.min(0, this.stand(o.x, o.z)), left = 1 - o.sunk
      // The flash of the blow. Whoever was burnt is black.
      const hot = (o.how === 2 ? .35 : 1) + (o.how === 0 ? 2.6 : 1) * Math.max(0, 1 - o.t * 5)
      if (left) {
        const dx = o.x - eye.x, dy = o.y - eye.y, dz = o.z - eye.z, batch = dx * dx + dy * dy + dz * dz < fine * (def.big ? 1 : .3) ? this.lost[k] : this.lostFar[k]
        const i = batch.next(), n = i * 4, [P, A, L, G] = batch.data
        P[n] = o.x; P[n + 1] = o.y + ground - Fallen.depth(o); P[n + 2] = o.z; P[n + 3] = o.a
        A[n] = o.limbs; A[n + 1] = .35; A[n + 2] = o.arms; A[n + 3] = Fallen.tilt(o)
        L[n] = L[n + 1] = L[n + 2] = hot; L[n + 3] = stature(o.kit) * (1 - .35 * o.sunk) + o.kit * 8
        G[i] = gone
      }
      if (o.sunk && !o.wet) {
        const batch = this.traces[SHAPES.indexOf(o.trace)], tone = this.tones[k], i = batch.next(), n = i * 4, [P, O, T, G] = batch.data
        P[n] = o.x; P[n + 1] = o.y + ground - Fallen.bury(o); P[n + 2] = o.z; P[n + 3] = o.a + (Math.sin(o.turn) < 0 ? Math.PI : 0)
        O[n] = o.pitch; O[n + 1] = o.roll; O[n + 2] = o.long; O[n + 3] = 1
        T[n] = tone.r * hot; T[n + 1] = tone.g * hot; T[n + 2] = tone.b * hot; T[n + 3] = 0
        G[i] = gone
      }
      if (o.y > .3 || o.floor || o.wet) continue
      const m = this.blobs.next(), [S, D] = this.blobs.data
      S[m * 4] = o.x; S[m * 4 + 1] = ground + .03; S[m * 4 + 2] = o.z; S[m * 4 + 3] = Math.max(def.r * 1.2, def.height * .46) * left + o.long * .46 * o.sunk
      D[m] = (.32 - .12 * o.sunk) * Math.min(1, 2 - gone)
    }
  }
  /** Sparks and smoke while a giant goes down. */
  private throes(o: Body, h: number, dt: number) {
    const at = h * (.2 + Math.random() * .6), tone = o.kit ? TONES.core : TONES.wrath
    this.vfx.spray('spark', dt * 40, o.x, o.y + at, o.z, tone, { direction: [0, .6, 0], spread: 1.2, speed: [3, 8] })
    this.vfx.spray('smoke', dt * 14, o.x, o.y + at, o.z, tone, { size: [h * .16, h * .3] })
  }
  private watch = {
    /** A giant hits the ground: dust all round it, and clods of earth. */
    thud: (o: Body) => {
      const { height: h } = UNITS[o.kind], c = stuff(rgb(this.land.palette.dirt)), reach = UNITS[o.kind].air ? 0 : Math.sign(Math.sin(o.goal)) * h * .4, x = o.x + Math.sin(o.a) * reach, z = o.z + Math.cos(o.a) * reach
      this.vfx.roll(9 + h * 2, x, z, h * .2, h * 1.3, h * .34, c)
      this.vfx.spray('dust', 3 + h, x, .5, z, c, { size: [h * .3, h * .5], speed: [.4, 1.6] })
      if (h > 2.4) this.vfx.spray('chunk', 3 + h, x, .2, z, c, { direction: [0, 1, 0], spread: .8, speed: [3, 7], size: [.1, .28] })
    },
    /** Whoever comes down in a lake goes under with a splash. */
    drowns: (o: Body) => {
      if (this.stand(o.x, o.z) > -.4) return false
      const { height: h } = UNITS[o.kind], foam = rgb(this.land.palette.foam), n = UNITS[o.kind].big ? 16 : 4
      this.fx.ring(SHOCK, o.x, o.z, .2, .5 + h * .8, foam, .8, .8, .3, WATER_Y + .04)
      for (let i = 0; i < n; i++) this.fx.puff(DOT, o.x + (Math.random() - .5) * h * .6, WATER_Y + .1, o.z + (Math.random() - .5) * h * .6, foam, { life: .5 + Math.random() * .3, size: .07 + h * .03, vx: (Math.random() - .5) * 3, vy: 2.4 + Math.random() * (1.6 + h * .6), vz: (Math.random() - .5) * 3, g: 13, a: .95 })
      return true
    },
  }

  /** Dust behind running feet, and tracks worn into the turf. */
  private raise(seen: number, dt: number) {
    const { crowd: c } = this.battle, { vis, fx, land } = this
    if (!seen) return
    this.dust += Math.min(85, seen * .055) * dt
    const tone = rgb(land.palette.dirt), pale = tone.map(v => v + (1 - v) * .35)
    for (; this.dust > 1; this.dust--) {
      const i = vis[Math.floor(Math.random() * seen)]
      if (c.layer[i] > ALLY || c.pace[i] < 1.2) continue
      const s = .16 + c.r[i] * .3
      fx.puff(PUFF, c.x[i] - c.vx[i] * .08, .12, c.z[i] - c.vz[i] * .08, pale, { life: .75, size: s, grow: s * 1.7, vx: c.vx[i] * .12, vy: .55, vz: c.vz[i] * .12, a: .42 })
    }
    // A twelfth of the crowd leaves its mark each frame.
    if (dt > 0) {
      this.walk = (this.walk + 1) % 12
      for (let i = this.walk; i < c.n; i += 12) if (c.alive[i] && c.layer[i] <= ALLY && c.pace[i] > .8) land.tramp(c.x[i], c.z[i], Math.min(.12, .011 * c.def[i].mass * dt * 60))
    }
  }
  dispose() {
    for (const b of [...this.near, ...this.far, ...this.lost, ...this.lostFar, ...this.traces, this.shields, this.strewn, this.domes, this.blobs]) b.dispose()
    for (const t of this.trash) t.dispose()
  }
}
const BLUE = rgb('#4cc3ff'), RED = rgb('#ff5a5a'), VIOLET = rgb('#c07bff'), GOLD = rgb('#ffc94d'), WOOD = rgb('#e09a55')
const WARM = rgb('#ffb648'), PALE = rgb('#86d0ff'), WHITE = rgb('#ffffff'), EMBER = rgb('#ff6f4e'), AZURE = rgb('#5bb8ff')
/** Seconds a giant that has been struck down goes on throwing sparks. */
const THROES = .8
/** Height of a legion's shield, and how high the fallen are piled up in a pit that is full. */
const SHIELD = .84, HEAP = .14

/** A round-cornered dome that fits over a block of runners. */
function dome() {
  const g = new THREE.SphereGeometry(1, 28, 9, 0, TAU, 0, Math.PI / 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (x ** 4 + z ** 4 + Math.abs(y) ** 3.2) ** -.25
    p.setXYZ(i, x * k, Math.min(1, y * k), z * k)
  }
  g.deleteAttribute('uv'); g.deleteAttribute('normal')
  return g
}
