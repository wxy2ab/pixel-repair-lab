// Draws the places of a map's wonder: the props and how they move while they are worked, rest and get ready again, the sign over
// each place, and the stretch of road an act would reach. What then happens on the road is drawn in wonderVfx.ts. A riddle shows
// here only what the player has found out so far.
import * as THREE from 'three'
import type { Engine } from './engine'
import type { Effects } from './fx'
import { assemble, Band, flap, WonderVfx, type Figure, type WonderParts } from './wonderVfx'
import { BEAMS, RESCUE_TIME, WINDS } from './wonderPlay'
import { MARKS, type ActDef, type Mark, type PropDef } from './wonders'
import { signOf, standing, type SignState } from './wonderStatus'
import type { Spot, WonderEvent, WonderWorks } from './wonderWorks'

interface Prop { def: PropDef; fig: Figure; size: number; on: boolean; grow: number; i: number }
interface Sign { el: HTMLElement; path: SVGPathElement; known: boolean; count: HTMLElement; state: string; ring: number; text: string; x: number; y: number; on: boolean }
interface View {
  spot: Spot; root: THREE.Group; props: Prop[]; over: Prop[]; ring: THREE.Mesh; beam: THREE.Mesh | null; pool: THREE.Mesh | null
  sign: Sign | null; top: number; seed: number
  /** Seconds since the last act here, whether somebody is at work, and the eased values of turning parts. */
  since: number; busy: boolean; swing: number; face: number; lit: number; gate: number
  lunge: { t: number; x: number; z: number } | null
  /** A pillar in a row stands until it is its turn to fall, however long ago the first one was pushed. */
  stands: boolean
}

const smooth = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k)
const QUARTER = Math.PI / 2
/** Which way a statue looks for each quarter turn: to the sunset on the left, up, right, down the map. */
const LOOKS = [-QUARTER, Math.PI, QUARTER, 0]
const LIGHT = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide } as const

const veilVertex = /* glsl */`
uniform float time;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.z += sin(uv.x * 9.0 + time * .9) * .4 + sin(uv.x * 23.0 - time * 1.3) * .14;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`
const veilFragment = /* glsl */`
uniform float time;
uniform float alpha;
varying vec2 vUv;
void main() {
  float rays = .5 + .5 * sin(vUv.x * 52.0 + sin(vUv.x * 13.0 + time * .8) * 3.0 + time * .6);
  float body = smoothstep(0.0, .18, vUv.y) * pow(1.0 - vUv.y, 1.4);
  float ends = smoothstep(0.0, .05, vUv.x) * smoothstep(0.0, .05, 1.0 - vUv.x);
  vec3 col = mix(vec3(.2, 1.0, .62), vec3(.52, .38, 1.0), smoothstep(.1, .75, vUv.y + .14 * sin(vUv.x * 9.0 + time * .4)));
  gl_FragColor = vec4(col, alpha * body * ends * (.4 + .6 * rays));
}`

const marks = new Map<string, THREE.Texture | null>()
function markTexture(mark: Mark): THREE.Texture | null {
  if (marks.has(mark)) return marks.get(mark)!
  const canvas = typeof document === 'undefined' ? null : document.createElement('canvas'), g = canvas?.getContext('2d')
  if (!canvas || !g) return null
  canvas.width = canvas.height = 96
  g.scale(4, 4)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 2
  g.lineCap = g.lineJoin = 'round'
  g.stroke(new Path2D(MARKS[mark]))
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  marks.set(mark, texture)
  return texture
}

export class WonderView {
  readonly vfx: WonderVfx
  private readonly views: View[]
  private readonly ringGeo = new THREE.RingGeometry(.93, 1, 48).rotateX(-QUARTER)
  private readonly discGeo = new THREE.CircleGeometry(1, 40).rotateX(-QUARTER)
  private readonly shaftGeo = new THREE.CylinderGeometry(.55, .8, 1, 18, 1, true).translate(0, .5, 0)
  private readonly rodGeo = new THREE.CylinderGeometry(.07, .07, 1, 8).rotateX(QUARTER).translate(0, 0, .5)
  private chosen: { spot: number; act: number } | null = null
  private reach: Band | null = null
  private reachKey = ''
  private ray: { band: Band; rod: THREE.Mesh; step: number } | null = null
  /** The phoenix, once hatched, circles over its nest. */
  private pet: Figure | null = null
  private petAway = 0
  private firefly = -1
  private readonly veils: THREE.Mesh[] = []
  private veil = 0
  private time = 0
  private look = 0

  constructor(private readonly engine: Engine, readonly works: WonderWorks, private readonly parts: WonderParts, private readonly parent: THREE.Object3D, private readonly fx: Effects, private readonly overlay: HTMLElement | null) {
    this.vfx = new WonderVfx(engine, works, parts, parent, fx)
    this.views = works.spots.map(spot => this.build(spot))
    if (works.def.play.kind === 'feed' && works.solved) this.hatch(false)
  }

  // ------------------------------------------------------------------ building
  private build(spot: Spot): View {
    const { def } = this.works, root = new THREE.Group(), size = spot.r / spot.def.r
    root.position.set(spot.x, 0, spot.z)
    root.rotation.y = spot.rot
    root.scale.setScalar(size)
    const props = spot.def.props.map((p, i) => this.prop(p, i, root))
    const over: Prop[] = []
    if (spot.def.over) {
      const at = this.works.place(spot), p = this.works.stretch(at, 0, 0)[0], frame = new THREE.Group()
      frame.position.set(at.x, 0, at.z)
      frame.rotation.y = Math.atan2(p.dx, p.dz)
      spot.def.over.forEach((o, i) => over.push(this.prop(o, i, frame)))
      this.parent.add(frame)
    }
    root.traverse(o => { o.castShadow = o.receiveShadow = true })
    this.parent.add(root)
    root.updateMatrixWorld(true)
    const box = new THREE.Box3()
    for (const p of props) box.expandByObject(p.fig.group)
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: .4, depthWrite: false }))
    ring.position.set(spot.x, .07, spot.z)
    ring.scale.setScalar(spot.r + .12)
    ring.renderOrder = 2
    this.parent.add(ring)
    let beam: THREE.Mesh | null = null, pool: THREE.Mesh | null = null
    if (['lamps', 'order', 'light', 'dials', 'trace'].includes(def.play.kind)) {
      beam = new THREE.Mesh(this.shaftGeo, new THREE.MeshBasicMaterial({ color: def.color, opacity: 0, ...LIGHT }))
      beam.position.set(spot.x, 0, spot.z)
      beam.scale.set(.75, 9, .75)
      this.parent.add(beam)
    }
    if (def.play.kind === 'light' || def.play.kind === 'tide') {
      const water = def.play.kind === 'tide'
      pool = new THREE.Mesh(this.discGeo, water ? new THREE.MeshLambertMaterial({ color: '#4ab4e0', emissive: '#0c4a6a', transparent: true, opacity: 0, depthWrite: false }) : new THREE.MeshBasicMaterial({ color: def.color, opacity: 0, ...LIGHT }))
      pool.position.set(spot.x, .08, spot.z)
      pool.scale.setScalar(water ? spot.r * 1.5 : 5.5)
      pool.renderOrder = 2
      this.parent.add(pool)
    }
    return { spot, root, props, over, ring, beam, pool, sign: this.sign(spot), top: Math.min(3.3, Number.isFinite(box.max.y) ? box.max.y : 1.4) + .85, seed: spot.i * 2.3 + spot.x * .3,
      since: 99, busy: false, swing: 0, face: spot.turn, lit: spot.lit ? 1 : 0, gate: 0, lunge: null, stands: spot.cool <= 0 }
  }
  private prop(def: PropDef, i: number, root: THREE.Object3D): Prop {
    // Houses burn and need colours of their own; flames of an aurora are painted in its light.
    const fig = assemble(this.parts, def.m, def.j, def.m === 'house' ? '#ffffff' : def.c, def.m === 'brazier' && def.c ? this.works.def.color : undefined, def.m === 'dragon' || def.m === 'deer' ? .3 : 0)
    const size = def.s ?? 1
    // Loose bones lie on the ground, wherever they sit in the whole dragon.
    if (def.m === 'bonedragon' && this.works.spots.length > 1 && def.on === 'ready') {
      const box = new THREE.Box3().setFromObject(fig.group)
      for (const o of fig.group.children) o.position.set(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)
    }
    fig.group.position.set(def.x ?? 0, def.y ?? 0, def.z ?? 0)
    fig.group.rotation.set(def.roll ?? 0, def.rot ?? 0, 0, 'YXZ')
    fig.group.scale.setScalar(size)
    const mark = this.works.def.play.kind === 'order' && def.m === 'runestone'
    if (mark) {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ color: '#1c2a44', transparent: true, depthWrite: false }))
      plane.position.set(0, .755, .029)
      plane.rotation.x = -.611
      plane.name = 'mark'
      fig.group.add(plane)
    }
    root.add(fig.group)
    return { def, fig, size, on: true, grow: 1, i }
  }
  private sign(spot: Spot): Sign | null {
    if (!this.overlay) return null
    const el = document.createElement('div'), icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS('http://www.w3.org/2000/svg', 'path'), count = document.createElement('span')
    icon.setAttribute('viewBox', '0 0 24 24')
    path.setAttribute('d', signOf(this.works, spot))
    icon.append(path)
    el.className = 'ht-wonder'
    el.style.setProperty('--w', this.works.def.color)
    el.append(icon, count)
    this.overlay.appendChild(el)
    return { el, path, known: this.works.def.family !== 'riddle', count, state: '', ring: -1, text: '', x: -99, y: -99, on: false }
  }

  // ------------------------------------------------------------------ what the player points at
  /** The place whose sign or ground is under the pointer, or -1. `near` only counts a hit on a sign itself. */
  at(x: number, y: number, ground: { x: number; z: number }, touch: number, near: boolean): number {
    let best = -1, most = near ? 23 * touch : 30 * touch
    for (const v of this.views) {
      if (!v.sign?.on) continue
      const d = Math.hypot(v.sign.x - x, v.sign.y - y)
      if (d < most) { most = d; best = v.spot.i }
    }
    if (best >= 0 || near) return best
    for (const v of this.views) if (!v.spot.gone && Math.hypot(v.spot.x - ground.x, v.spot.z - ground.z) < v.spot.r * 1.05) return v.spot.i
    return -1
  }
  /** Shows how far an act would reach. */
  focus(spot: number, act = -1) { this.chosen = spot >= 0 ? { spot, act } : null }
  /** The place that is being looked at. */
  get place() { return this.chosen ? this.works.spots[this.chosen.spot] : undefined }

  private span(spot: Spot, a: number): [number, number] | null {
    const { play } = this.works.def
    if (play.kind === 'wind') return [WINDS[this.works.step] - 4.5, WINDS[this.works.step] + 4.5]
    const list = a >= 0 ? [spot.acts[a]] : this.works.offers(spot).map(i => spot.acts[i])
    return list.find((x): x is ActDef => !!x?.span)?.span ?? null
  }
  private outline() {
    const c = this.chosen, spot = c && this.works.spots[c.spot], span = spot && !spot.gone ? this.span(spot, c!.act) : null
    const key = spot && span ? `${spot.i}:${span[0]}:${span[1]}` : ''
    if (key !== this.reachKey) {
      this.reach?.dispose()
      this.reach = null
      this.reachKey = key
      if (spot && span) {
        // What starts at this place runs away from it; what falls on a stretch has no direction.
        const way = span[1] - span[0] < 6 ? 0 : span[1] <= 2 ? -1 : span[0] >= -2 ? 1 : 0
        this.reach = new Band(this.works.stretch(this.works.place(spot), span[0], span[1]), { low: this.works.def.color, high: '#ffffff', mark: true, flow: way * 2.6 }, this.vfx.breadth, this.vfx.level)
        this.parent.add(this.reach.mesh)
      }
    }
    if (!this.reach) return
    this.reach.set('time', this.time)
    this.reach.set('alpha', .74 + .14 * Math.sin(this.time * 4))
  }

  // ------------------------------------------------------------------ events
  event(ev: WonderEvent) {
    const { fx, works } = this, vfx = fx.vfx, color = works.def.color
    this.vfx.event(ev)
    const v = 'spot' in ev ? this.views[ev.spot] : undefined
    switch (ev.on) {
      case 'work': fx.ring(v!.spot.x, v!.spot.z, .4, v!.spot.r + .4, color, .5, .7); break
      case 'act': {
        v!.since = 0
        const { x, z, r } = v!.spot
        fx.ring(x, z, .5, r + 1.1, color, .5)
        vfx.spell(x, 1.1, z, color, 1.1)
        if (works.def.id === 'echo-horn') for (const wait of [0, .16, .32]) vfx.after(wait, () => fx.ring(x, z, .5, 7, '#d8ccff', .9, .8, 1.2))
        if (works.def.id === 'phoenix-egg' && works.solved) { const f = works.floods.at(-1), at = f?.pts[Math.floor(f.pts.length / 2)] ?? works.thickest(works.place(v!.spot), 5); this.petAway = 1.9; this.vfx.pass('phoenix', undefined, 1.25, v!.spot, at, .2, 1.9, '#ffb84a', 3.4) }
        if (works.def.id === 'four-guardians' && v!.spot.mark === 'south') { const p = works.place(v!.spot); this.vfx.pass('phoenix', undefined, 1.7, v!.spot, p, .3, 2.6, '#ff9a3a', 3.6) }
        if (works.def.id === 'singing-crystals') this.sing(v!)
        break
      }
      case 'fall': v!.stands = false; break
      case 'wrong': fx.ring(v!.spot.x, v!.spot.z, v!.spot.r + .8, .4, '#ff6a6a', .45); vfx.play('smoke', { position: [v!.spot.x, .8, v!.spot.z], count: 6, scale: .9 }); break
      case 'solved':
        if (works.def.play.kind === 'feed') this.hatch(true)
        for (const s of works.spots) { fx.rune(s.x, s.z, s.r + 1, color, 1.4); vfx.coil(s.x, s.z, s.r, 3.6, color, '#ffffff', 1.1) }
        fx.sprite('levelup', v!.spot.x, .2, v!.spot.z, 4)
        break
      case 'ready':
        fx.ring(v!.spot.x, v!.spot.z, .3, v!.spot.r + .5, color, .6)
        vfx.rise(v!.spot.x, v!.spot.z, v!.spot.r * .7, color, 7)
        break
      case 'note':
        if (works.def.play.kind === 'tune') this.sing(v!)
        else if (works.def.play.kind === 'trace') {
          const from = works.spots[this.firefly] ?? v!.spot, to = v!.spot
          for (let i = 0; i < 5; i++) vfx.after(i * .07, () => vfx.streak('#f4ffb0', '#a8ff5a', .14, 1.1, (k, out) => out.set(mix(from.x, to.x, k) + Math.sin(k * 9 + i) * .5, 1 + Math.sin(k * Math.PI) * 2 + i * .12, mix(from.z, to.z, k) + Math.cos(k * 8 + i) * .5), true))
          this.firefly = to.i
        } else if (works.def.play.kind === 'pressure') this.vfx.event({ t: 'wonder', on: 'land', what: 'steam', x: v!.spot.x, z: v!.spot.z, r: 1, heading: 0 })
        else if (works.def.play.kind === 'channel') vfx.blast(v!.spot.x, .6, v!.spot.z, 2, { tint: '#ff5a8a' })
        break
      case 'bolt': if (ev.what === 'bite' && ev.to[0]) this.views[0].lunge = { t: 0, x: ev.to[0].x, z: ev.to[0].z }; break
      case 'gust': { const near = this.views.find(o => o.spot.x === ev.x && o.spot.z === ev.z); if (near) near.since = 0; break }
      default: break
    }
  }
  private sing(v: View) {
    const color = v.spot.def.props[0].c ?? this.works.def.color, { x, z } = v.spot
    this.fx.ring(x, z, .3, 2.6, color, .55)
    this.fx.ring(x, z, .2, 1.6, '#ffffff', .4, .8, 1)
    this.fx.vfx.spell(x, 1.3, z, color, 1.8)
    v.since = 0
  }
  private hatch(show: boolean) {
    const s = this.works.spots[0]
    if (!this.parts.has('phoenix', 'body') || this.pet) return
    this.pet = assemble(this.parts, 'phoenix')
    this.parent.add(this.pet.group)
    if (!show) return
    this.fx.sprite('flamepillar', s.x, .1, s.z, 5)
    this.fx.vfx.blast(s.x, .6, s.z, 2, { big: true })
    this.parts.shake(.3)
  }

  // ------------------------------------------------------------------ every frame
  update(dt: number) {
    this.time += dt
    const { works } = this
    let stale = false
    for (const v of this.views) {
      const s = v.spot
      v.since += dt
      v.busy = !!works.job?.begun && works.job.spot === s.i
      v.lit += ((s.lit ? 1 : 0) - v.lit) * Math.min(1, dt * 7)
      if (s.cool <= 0) v.stands = true
      for (const p of [...v.props, ...v.over]) {
        const on = this.shows(p.def, v)
        if (on !== p.on) {
          p.on = on
          stale = true
          if (on && p.def.on === 'lit') this.fx.vfx.spell(s.x, 1, s.z, works.def.color, 1.6)
        }
        // It grows into place and is gone at once: whoever let it loose saw it leave.
        p.grow = on ? Math.min(1, p.grow + dt * 2.6) : Math.max(0, p.grow - dt * 14)
        const g = p.fig.group
        g.visible = p.grow > .01
        if (!g.visible) continue
        const nudge = p.i === 0 && v.since < .35 ? Math.sin(v.since / .35 * Math.PI) * .07 : 0, k = p.size * smooth(p.grow)
        g.scale.set(k * (1 + nudge), k * (1 - nudge), k * (1 + nudge))
        this.move(v, p, dt)
      }
      this.glow(v, dt)
    }
    if (stale) this.parts.shadows()
    this.outline()
    this.shine(dt)
    this.aurora(dt)
    if (this.pet) this.circle(dt)
    this.vfx.update(dt)
    this.look -= dt
    this.signs()
  }

  private shows(p: PropDef, v: View): boolean {
    const s = v.spot, row = this.works.def.play.kind === 'domino'
    if (p.from !== undefined && s.stage < p.from || p.until !== undefined && s.stage > p.until) return false
    // The golem that was cast here is out on the road.
    if (p.m === 'golem' && s.lit) return false
    switch (p.on) {
      case 'ready': return row ? v.stands : s.cool <= 0 && !s.gone && !this.works.spent(s)
      case 'cool': return row ? !v.stands : s.cool > 0
      case 'lit': return s.lit
      case 'dark': return !s.lit
      case 'solved': return this.works.solved
      case 'unsolved': return !this.works.solved
      default: return true
    }
  }

  /** What each model does with its joints. */
  private move(v: View, p: Prop, dt: number) {
    const { works, time: t, fx } = this, s = v.spot, vfx = fx.vfx, joint = (name: string) => p.fig.joints.get(name), g = p.fig.group, since = v.since, id = works.def.id
    const base = p.def.rot ?? 0
    switch (p.fig.model) {
      case 'lever': {
        // It goes over with a jerk and creeps back while the mechanism is being made ready.
        const arm = joint('arm')
        if (arm) arm.rotation.x = v.busy ? -.6 + Math.sin(t * 11) * .16 : s.cool > 0 ? mix(.6, -.6, since < .16 ? 1 - since / .16 : smooth(works.charge(s) * 1.05)) : -.6
        break
      }
      case 'windlass': {
        const drum = joint('drum')
        if (!drum) break
        if (since < 1.1) drum.rotation.x += dt * 22 * (1 - since / 1.1)
        else if (v.busy) drum.rotation.x -= dt * 3 * (1 + Math.sin(t * 12))
        else if (s.cool > 0) drum.rotation.x -= dt * .9
        break
      }
      case 'portcullis': {
        const gate = joint('gate')
        if (!gate) break
        const shut = this.engine.barriers.some(b => b.wonder === 'portcullis') || (s.cool > 0 && since < .4)
        // Falls in a third of a second, is winched up again in two.
        v.gate = shut ? Math.min(1, v.gate + dt * 3.2) : Math.max(0, v.gate - dt * .55)
        gate.position.y = 1.9 * (1 - (shut ? v.gate * v.gate : smooth(v.gate)))
        break
      }
      case 'bell': {
        const bell = joint('bell'), toll = works.cool > 0 ? works.coolMax - works.cool : 99, k = Math.min(since, toll)
        if (bell) bell.rotation.x = k < 5 ? -.75 * Math.sin(k * 6.2) * Math.exp(-k * .75) : v.lit * Math.sin(t * 1.6 + v.seed) * .06
        break
      }
      case 'minecart': { const ore = joint('ore'); if (ore) { v.swing += (works.step / 5 - v.swing) * Math.min(1, dt * 8); ore.scale.setScalar(Math.max(.001, v.swing)); ore.visible = v.swing > .03 } break }
      case 'steamvent': {
        const cap = joint('cap'), force = works.def.play.kind === 'wind' ? .35 : s.gauge
        if (!cap) break
        // The higher the pressure, the harder it rattles; when it goes, the lid takes a trip through the air.
        const up = since < 1.2 ? Math.sin(since / 1.2 * Math.PI) * 2.6 : 0
        cap.position.set(Math.sin(t * 47) * .035 * force, .55 + up + Math.abs(Math.sin(t * 31)) * .07 * force ** 2, 0)
        cap.rotation.set(up * 1.9, up * .8, Math.sin(t * 39) * .06 * force)
        if (Math.random() < dt * (1 + force * 9)) vfx.play('smoke', { position: [g.getWorldPosition(_p).x, .75, _p.z], direction: [0, 1, 0], spread: .5, count: 1, scale: .5 + force * .7, speed: [.8, 1.8 + force * 2], colorStart: works.def.play.kind === 'wind' ? ['#f2ec9a'] : ['#ffffff', '#e8eef2'], colorEnd: '#b8c0c4' })
        break
      }
      case 'ladle': {
        const pot = joint('pot'), gun = id === 'dragonfire-gun', pour = id === 'molten-iron' || id === 'gold-caster'
        if (!pot) break
        const k = pour && since < 2.2 ? Math.sin(Math.min(1, since / .5) * QUARTER) * (since > 1.5 ? 1 - smooth((since - 1.5) / .7) : 1) : 0
        pot.rotation.x = k * 1.45 + (gun && since < .5 ? -.5 * (1 - since / .5) : 0) + Math.sin(t * 1.4 + v.seed) * .03
        if (k > .5) {
          pot.getWorldPosition(_p)
          vfx.play('flame', { position: [_p.x + (s.stand.x - s.x) * .3, 1.3, _p.z + (s.stand.z - s.z) * .3], direction: [0, -1, 0], spread: .1, count: 1, scale: 1.2, colorStart: ['#fff6c0', '#ffc23a'], colorEnd: '#ff6a10' })
        } else if (Math.random() < dt * 4) { pot.getWorldPosition(_p); vfx.play('mote', { position: [_p.x, _p.y + .5, _p.z], direction: [0, 1, 0], spread: .3, count: 1, speed: [.5, 1.3], colorStart: '#ffe08a', colorEnd: '#ff7a1a' }) }
        break
      }
      case 'sluice': {
        const gate = joint('gate')
        if (!gate) break
        const open = since < 1.6 || works.floods.length > 0
        v.gate += ((open ? 1 : 0) - v.gate) * Math.min(1, dt * (open ? 9 : 2))
        gate.position.y = .1 + .9 * v.gate
        if (works.def.play.kind === 'swell') {
          // Spray jumps over the gate at the top of the swell.
          if (Math.random() < dt * 26 * s.gauge ** 3) fx.burst(s.x + (Math.random() - .5) * 1.4, 1.1 + s.gauge * .9, s.z, '#eaf8ff', 3, 2.6 * s.gauge, { size: .2, additive: false, gravity: 8, life: .6 })
        } else if (Math.random() < dt * 3) fx.burst(s.x, .5, s.z, id === 'lava-sluice' ? '#ff9a3a' : '#dff4ff', 2, 1.4, { size: .15, additive: id === 'lava-sluice', gravity: 7, life: .5 })
        break
      }
      case 'chest': {
        const lid = joint('lid'), open = p.def.still ? 0 : s.stage > 0 ? 1 : 0
        v.swing += (open - v.swing) * Math.min(1, dt * 7)
        if (lid) lid.rotation.x = -1.83 * v.swing
        if (open && s.lit && Math.random() < dt * 9) vfx.rise(s.x, s.z, .4, '#ffd84a', 1)
        if (open && !s.lit && Math.random() < dt * 4) vfx.play('smoke', { position: [s.x, .7, s.z], direction: [0, 1, 0], spread: .4, count: 1, scale: .6, colorStart: '#5a4a78', colorEnd: '#2a2040' })
        break
      }
      case 'runestone': {
        const rune = joint('rune'), mark = g.getObjectByName('mark') as THREE.Mesh | undefined
        if (rune) rune.visible = v.lit > .15
        if (mark && s.mark) {
          const m = mark.material as THREE.MeshBasicMaterial
          if (!m.map) { m.map = markTexture(s.mark); m.needsUpdate = true }
          m.color.set('#1c2a44').lerp(_c.set('#f4fbff'), v.lit)
        }
        break
      }
      case 'cauldron': {
        const brew = joint('brew')
        if (!brew) break
        const pot = works.marks.length, color = s.cool > 0 ? '#5a7a5a' : pot ? BREW_TONE[works.marks[0]] ?? '#8dff7a' : '#7ad8a0'
        if (!brew.userData.own) { brew.userData.own = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); brew.traverse(o => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = brew.userData.own as THREE.Material }) }
        ;(brew.userData.own as THREE.MeshBasicMaterial).color.lerp(_c.set(color), Math.min(1, dt * 4))
        brew.position.y = .95 + Math.sin(t * 3) * .02
        brew.rotation.y += dt * (.4 + pot * 1.6)
        if (Math.random() < dt * (2 + pot * 7)) vfx.play('mote', { position: [s.x + (Math.random() - .5) * .7, 1.15, s.z + (Math.random() - .5) * .7], direction: [0, 1, 0], spread: .3, count: 1, speed: [.6, 1.6], colorStart: ['#ffffff', color], colorEnd: color })
        break
      }
      case 'brazier': {
        const flame = joint('flame')
        if (!flame) break
        const lamp = works.def.play.kind === 'upkeep', on = works.def.play.kind === 'friend' ? 1 : v.lit
        flame.visible = on > .06
        const size = on * (lamp ? .4 + .7 * s.gauge : 1)
        flame.scale.set(size * (1 + Math.sin(t * 13 + v.seed) * .07), size * (1 + Math.sin(t * 17 + v.seed) * .12), size)
        flame.rotation.y += dt * 1.6
        break
      }
      case 'prism': {
        const gem = joint('gem')
        if (!gem) break
        if (works.def.play.kind === 'beam') {
          const to = works.place(s, BEAMS[works.step])
          v.face = turnTo(v.face, Math.atan2(to.x - s.x, to.z - s.z) - v.root.rotation.y, dt * 6)
          gem.rotation.y = v.face
        } else gem.rotation.y += dt * (since < 1.2 ? 14 * (1 - since / 1.2) + .4 : .4)
        break
      }
      case 'bigegg': { const egg = joint('egg'); if (egg) { const k = s.stage / 3; egg.rotation.set(Math.sin(t * (3 + k * 14)) * .03 * (1 + k * 3), 0, Math.cos(t * (2.6 + k * 11)) * .04 * (1 + k * 3)) } if (Math.random() < dt * (1 + s.stage * 4)) vfx.blaze(s.x, s.z, .7, 1); break }
      case 'windvane': { const arrow = joint('arrow'), to = works.place(s, WINDS[works.step]); if (arrow) { v.face = turnTo(v.face, Math.atan2(to.x - s.x, to.z - s.z) - v.root.rotation.y, dt * 3); arrow.rotation.y = v.face + Math.sin(t * 2.3) * .09 } break }
      case 'lectern': {
        const tome = joint('tome')
        if (tome) { tome.position.y = 1.01 + v.lit * (.22 + Math.sin(t * 3) * .05); tome.rotation.y = v.lit * Math.sin(t * 1.4) * .12 }
        if (tome && v.lit > .5 && Math.random() < dt * 14) vfx.play('mote', { position: [s.x, 1.5, s.z], count: 1, colorStart: ['#ffffff', p.def.c!], colorEnd: p.def.c! })
        break
      }
      case 'crocodile': this.snap(v, p, dt); break
      case 'core': {
        const orb = joint('orb')
        if (!orb) break
        const k = s.gauge, rest = s.cool > 0 ? .6 : .85
        orb.scale.setScalar(rest + k * .65 + Math.sin(t * (3 + k * 16)) * .03 * (1 + k * 2))
        orb.position.y = 1.25 + Math.sin(t * 1.7) * .06
        orb.rotation.y += dt * (.6 + k * 7)
        if (Math.random() < dt * (3 + k * 40)) { const a = Math.random() * 6.28, r = 1.3 + Math.random(); fx.particle({ x: s.x + Math.cos(a) * r, y: 1.3 + (Math.random() - .5), z: s.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 2, vz: -Math.sin(a) * r * 2, life: .45, size: .24, color: '#ff5a8a', gravity: 0, drag: 0 }) }
        break
      }
      case 'statue': v.face = turnTo(v.face, LOOKS[s.turn] - v.root.rotation.y, dt * 5); g.rotation.y = v.face; break
      case 'monkey': {
        const arm = joint('arm'), rain = works.def.acts[0].deeds?.[0], busy = rain?.do === 'rain' && since < rain.n * rain.every, k = t * (busy ? 9 : 2) + p.i * 1.9
        if (arm) arm.rotation.x = busy ? -1.6 + Math.sin(k) * 1.2 : -.2 + Math.max(0, Math.sin(k)) * -.5
        g.position.y = busy ? Math.abs(Math.sin(k * .5)) * .22 : Math.abs(Math.sin(k)) * .03
        break
      }
      case 'goblin': { const arm = joint('arm'), k = t * 2.4 + p.i * 2; if (arm) arm.rotation.x = -.5 - Math.max(0, Math.sin(k)) * .8; g.position.y = Math.abs(Math.sin(k)) * .04; break }
      case 'deer': { const head = joint('head'); if (head) head.rotation.x = .25 + Math.sin(t * .8) * .35; if (Math.random() < dt * 9) vfx.rise(s.x, s.z, .8, '#ffe9b0', 1); break }
      case 'lift': {
        const cage = joint('cage'), wheel = joint('wheel'), k = since < 2.4 ? Math.sin(since / 2.4 * Math.PI) : 0
        if (cage) cage.position.y = .05 - k * .7
        if (wheel) wheel.rotation.x += dt * (.3 + k * 9)
        break
      }
      case 'windmill': { const sails = joint('sails'); if (sails) sails.rotation.z += dt * (.7 + (since < 2.5 ? (1 - since / 2.5) * 15 : 0)); break }
      case 'golem': g.position.y = -1.55 * p.size * (1 - s.stage / 3) + (p.def.y ?? 0); g.rotation.y = base + Math.sin(t * .8) * .06; break
      case 'eldertree': { const k = 1 + .34 * v.swing; v.swing += (s.gauge - v.swing) * Math.min(1, dt * 2); g.scale.multiplyScalar(k); if (Math.random() < dt * (1 + s.gauge * 8)) vfx.play('mote', { position: [s.x + (Math.random() - .5) * 2, 1.4 + Math.random() * 2, s.z + (Math.random() - .5) * 1.4], count: 1, speed: [.1, .5], colorStart: ['#ffffff', '#b0ffb8'], colorEnd: '#5ae07a' }); break }
      case 'rodspire': {
        v.swing += ((s.lit ? 1 : 0) - v.swing) * Math.min(1, dt * 5)
        g.scale.y *= .72 + .5 * v.swing
        if (s.lit && Math.random() < dt * (3 + s.gauge * 26)) vfx.play('ray', { position: [s.x, 5.3 * g.scale.y * v.root.scale.y, s.z], count: 1, scale: .5 + s.gauge * .5, colorStart: ['#ffffff', '#ffe95a'], colorEnd: '#8ab8ff' })
        break
      }
      case 'reeds': { const away = s.stage ? .55 : 0, sway = Math.sin(t * 1.6 + p.i * 2 + v.seed) * .06; v.swing += (away - v.swing) * Math.min(1, dt * 3); const a = Math.atan2(p.def.x ?? 0, p.def.z ?? 0); g.rotation.set(Math.cos(a) * v.swing + sway, base, -Math.sin(a) * v.swing + sway * .6); break }
      case 'tortoise': g.position.y = (p.def.y ?? 0) + Math.sin(t * 1.3) * .03; break
      case 'penguin': g.position.y = Math.abs(Math.sin(t * 5 + p.i * 1.7)) * .09; g.rotation.y = base + Math.sin(t * 1.2 + p.i) * .3; if (since < 3) g.position.y += Math.abs(Math.sin(t * 11 + p.i)) * .16; break
      case 'foxspirit': g.position.y = .1 + Math.sin(t * 1.5) * .08; if (since < 2.4) g.rotation.y = base + since * 5.2; else g.rotation.y = turnTo(g.rotation.y, base, dt * 4); break
      case 'dragon': case 'phoenix': flap(p.fig, .5 + Math.sin(t * 1.6 + v.seed) * .1); g.position.y = (p.def.y ?? 0) + Math.sin(t * 1.3) * .03; break
      case 'crow': g.position.y = (p.def.y ?? 0) + Math.abs(Math.sin(t * 3 + p.i * 2)) * .05; break
      case 'eggs': { const k = works.def.play.kind === 'seal' && s.lit ? .05 + s.gauge * .2 : 0; if (k) { const beat = 1 + Math.max(0, Math.sin(t * (4 + s.gauge * 12))) * k; g.scale.multiplyScalar(beat); if (Math.random() < dt * (3 + s.gauge * 22)) vfx.play('mote', { position: [s.x, .7, s.z], count: 1, colorStart: ['#ffffff', '#d070ff'], colorEnd: '#7a20b0' }) } break }
      case 'crystal': { const k = Math.max(0, 1 - since / .5) * .3 + v.lit * .1; g.scale.multiplyScalar(1 + k); if (s.lit && Math.random() < dt * 12) vfx.play('mote', { position: [s.x, 1, s.z], count: 1, colorStart: ['#ffffff', p.def.c ?? works.def.color], colorEnd: p.def.c ?? works.def.color }); break }
      case 'house': this.burn(v, p, dt); break
      case 'obelisk': for (let i = 0; i < s.stage; i++) if (Math.random() < dt * 20) { const a = t * 2.4 + i / Math.max(1, s.stage) * 6.28; vfx.play('mote', { position: [s.x + Math.cos(a) * .85, 1.1 + i * .45, s.z + Math.sin(a) * .85], count: 1, size: [.24, .34], speed: [0, .2], lifetime: [.4, .7], colorStart: ['#ffffff', '#8fe8ff'], colorEnd: '#2a9ad0' }) } break
      case 'spiritlamp': if (Math.random() < dt * (3 + (since < 4 ? 26 : 0))) vfx.play('flame', { position: [s.x + (Math.random() - .5) * .3, 1.75 * v.root.scale.x, s.z], count: 1, scale: since < 4 ? 1.1 : .55, colorStart: ['#e4f2ff', '#8ab8ff'], colorEnd: '#2a5ad0' }); break
      case 'campfire': case 'forge': if (Math.random() < dt * 5) { g.getWorldPosition(_p); vfx.play('mote', { position: [_p.x, .5, _p.z], direction: [0, 1, 0], spread: .4, count: 1, speed: [.8, 2], colorStart: '#ffe08a', colorEnd: '#ff6a1a' }) } break
      case 'fountain': if (Math.random() < dt * 5) vfx.play('mote', { position: [s.x + (Math.random() - .5), .9, s.z + (Math.random() - .5)], direction: [0, 1, 0], spread: .3, count: 1, speed: [.3, 1], colorStart: '#ffffff', colorEnd: '#7ad8f0' }); break
      case 'bonedragon': if (s.lit && p.def.j?.[0] === 'skull') {
        g.position.y = (p.def.y ?? 0) + Math.sin(t * 1.4) * .05
        if (since < 3.6) { const to = s.stand, dx = to.x - s.x, dz = to.z - s.z; vfx.play('flame', { position: [s.x + dx * .7, 1.5, s.z + dz * .7], direction: [dx, -.35, dz], spread: .25, count: 2, scale: 1.4, speed: [3, 6], colorStart: ['#d8fff8', '#5af0e0'], colorEnd: '#0a5a78' }) }
      } break
      case 'kegs': if (Math.random() < dt * 2 && s.def.acts === undefined && id === 'powder-store') vfx.play('spark', { position: [s.x - .5, .25, s.z + .5], count: 1, scale: .6 }); break
      default: break
    }
  }

  /** The crocodile leaps out at whoever it fancies, closes its jaws and slides home. */
  private snap(v: View, p: Prop, dt: number) {
    const jaw = p.fig.joints.get('jaw'), g = p.fig.group, l = v.lunge, rot = p.def.rot ?? 0
    if (!l) {
      const yawn = Math.max(0, Math.sin(this.time * .7 + v.seed) - .75) * 2.4
      if (jaw) jaw.rotation.x = -yawn
      g.position.set(p.def.x ?? 0, 0, p.def.z ?? 0)
      g.rotation.set(0, rot + Math.sin(this.time * .5) * .06, 0)
      return
    }
    const before = l.t
    l.t += dt
    const home = _p.set(p.def.x ?? 0, 0, p.def.z ?? 0), to = v.root.worldToLocal(_q.set(l.x, 0, l.z)), face = Math.atan2(to.x - home.x, to.z - home.z), far = Math.hypot(to.x - home.x, to.z - home.z)
    // Its mouth, not its middle, arrives at the prey.
    const reach = Math.max(0, 1 - 1.1 * p.size / Math.max(.1, far)), k = l.t < .2 ? smooth(l.t / .2) : l.t < .55 ? 1 : 1 - smooth((l.t - .55) / .9)
    g.position.set(home.x + (to.x - home.x) * reach * k, Math.sin(Math.min(1, l.t / .2) * Math.PI) * .7, home.z + (to.z - home.z) * reach * k)
    g.rotation.set(l.t < .2 ? -.3 : 0, turnTo(rot, face, Math.min(1, l.t * 9, (1.45 - l.t) * 4)), l.t > .22 && l.t < .55 ? Math.sin(l.t * 50) * .12 : 0)
    if (jaw) jaw.rotation.x = l.t < .2 ? -.78 * smooth(l.t / .12) : 0
    if (before < .2 && l.t >= .2) {
      this.fx.vfx.quake(l.x, l.z, 1.4)
      this.fx.vfx.slash(l.x, .9, l.z, 1.2, face, 3.6, '#ffffff', '#a9d36a', .2)
      this.fx.burst(l.x, .5, l.z, '#dff4ff', 14, 4, { size: .22, additive: false, gravity: 9, life: .6 })
      this.parts.shake(.16)
    }
    if (l.t > 1.45) v.lunge = null
  }

  private burn(v: View, p: Prop, dt: number) {
    const s = v.spot, vfx = this.fx.vfx, m = p.fig.own[0] as THREE.MeshLambertMaterial | undefined
    const lost = s.stage < 0
    v.swing += ((lost ? 1 : 0) - v.swing) * Math.min(1, dt * 3)
    p.fig.group.scale.y *= 1 - v.swing * .68
    m?.color.set('#ffffff').lerp(_c.set('#3a302c'), Math.max(v.swing, s.lit ? .5 * (1 - s.t / RESCUE_TIME) : 0))
    if (s.lit) {
      // Fire climbs the walls as time runs out.
      const k = 1 - s.t / RESCUE_TIME, r = s.r * .75
      for (let n = dt * (16 + k * 34); n > 0; n--) if (Math.random() < n) vfx.play('flame', { position: [s.x + (Math.random() - .5) * r * 1.7, .3 + Math.random() * (.8 + k * 1.3), s.z + (Math.random() - .3) * r * 1.4], count: 1, scale: 1 + k * .7 })
      if (Math.random() < dt * (6 + k * 10)) vfx.play('smoke', { position: [s.x + (Math.random() - .5) * r, 2, s.z], direction: [.3, 1, 0], spread: .3, count: 1, scale: 1.3, speed: [1, 2.4], colorStart: ['#6a625c', '#4a4440'], colorEnd: '#2a2624' })
    } else if (lost && Math.random() < dt * 2) vfx.play('smoke', { position: [s.x, .6, s.z], direction: [0, 1, 0], spread: .4, count: 1, scale: .9, colorStart: '#6a625c', colorEnd: '#3a3632' })
  }

  /** The circle on the ground, columns of light and pools. */
  private glow(v: View, dt: number) {
    const s = v.spot, ring = v.ring.material as THREE.MeshBasicMaterial, state = v.sign?.state ?? 'ready', on = this.chosen?.spot === s.i
    v.ring.visible = !s.gone
    const beat = state === 'ripe' || state === 'alarm' ? .5 + .4 * Math.sin(this.time * 8) : state === 'dark' || state === 'rest' ? .16 : .34
    ring.opacity += ((on ? .95 : beat) - ring.opacity) * Math.min(1, dt * 12)
    ring.color.set(state === 'alarm' ? '#ff6a5a' : this.works.def.color)
    v.ring.scale.setScalar(s.r + .12 + (state === 'ripe' ? Math.sin(this.time * 8) * .06 : 0))
    if (v.beam) {
      const kind = this.works.def.play.kind, k = kind === 'trace' ? v.lit * .7 : kind === 'order' && this.works.solved ? 0 : v.lit
      ;(v.beam.material as THREE.MeshBasicMaterial).opacity = k * (.17 + .04 * Math.sin(this.time * 2.4 + v.seed))
      v.beam.visible = k > .02
      v.beam.rotation.y += dt * .3
      if (kind === 'trace' && s.lit && Math.random() < dt * 34) { const a = Math.random() * 6.28, r = Math.random() * 1.1; this.fx.vfx.play('mote', { position: [s.x + Math.cos(a) * r, .4 + Math.random() * 1.4, s.z + Math.sin(a) * r], count: 1, speed: [.1, .6], size: [.13, .24], colorStart: ['#ffffff', '#e8ff8a'], colorEnd: '#9ae04a' }) }
    }
    if (v.pool) {
      const tide = this.works.def.play.kind === 'tide', m = v.pool.material as THREE.MeshBasicMaterial
      m.opacity = tide ? .8 * Math.min(1, s.gauge * 2.5) : v.lit * (.16 + .03 * Math.sin(this.time * 2))
      v.pool.visible = m.opacity > .01
      if (tide) { v.pool.position.y = .04 + s.gauge * .62; v.pool.scale.setScalar(s.r * (1.1 + s.gauge * .45) + Math.sin(this.time * 1.8) * .05) }
    }
  }
  /** Curtains of light sway from one pillar to the next for as long as all of them burn. */
  private aurora(dt: number) {
    if (this.works.def.play.kind !== 'lamps') return
    const on = this.works.clock > 0
    if (on && !this.veils.length) for (const [i, b] of this.works.spots.entries()) {
      const a = this.works.spots[i - 1]
      if (!a) continue
      const l = Math.hypot(b.x - a.x, b.z - a.z), mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, 4.6, Math.ceil(l * 3), 1), new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, alpha: { value: 0 } }, vertexShader: veilVertex, fragmentShader: veilFragment, ...LIGHT }))
      mesh.position.set((a.x + b.x) / 2, 4, (a.z + b.z) / 2)
      mesh.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
      mesh.renderOrder = 6
      this.parent.add(mesh)
      this.veils.push(mesh)
    }
    this.veil += ((on ? Math.min(1, this.works.clock / 3) : 0) - this.veil) * Math.min(1, dt * 2.5)
    for (const m of this.veils) { const u = (m.material as THREE.ShaderMaterial).uniforms; u.time.value = this.time; u.alpha.value = this.veil; m.visible = this.veil > .01 }
  }

  /** The prism's beam never goes out. */
  private shine(dt: number) {
    const { works } = this
    if (works.def.play.kind !== 'beam') return
    const s = works.spots[0]
    if (!this.ray || this.ray.step !== works.step) {
      this.ray?.band.dispose()
      const to = works.place(s, BEAMS[works.step]), l = Math.hypot(to.x - s.x, to.z - s.z), n = Math.max(3, Math.ceil(l)), dx = (to.x - s.x) / l, dz = (to.z - s.z) / l
      const pts = Array.from({ length: n + 1 }, (_, i) => ({ x: s.x + dx * l * i / n, z: s.z + dz * l * i / n, dx, dz }))
      const band = new Band(pts, { low: '#5ad8ff', high: '#ffffff', light: true, flow: 3, alpha: .7 }, 1.35, this.vfx.level, 0)
      this.parent.add(band.mesh)
      let rod = this.ray?.rod
      if (!rod) {
        rod = new THREE.Mesh(this.rodGeo, new THREE.MeshBasicMaterial({ color: '#d8fbff', opacity: .9, ...LIGHT }))
        this.parent.add(rod)
      }
      const high = 1.5 * (s.r / s.def.r)
      rod.position.set(s.x, high, s.z)
      rod.lookAt(to.x, .1, to.z)
      rod.scale.set(1, 1, Math.hypot(l, high))
      this.ray = { band, rod, step: works.step }
    }
    this.ray.band.set('time', this.time)
    const to = works.place(s, BEAMS[works.step])
    const w = 1 + Math.sin(this.time * 17) * .18
    this.ray.rod.scale.x = this.ray.rod.scale.y = w
    if (Math.random() < dt * 16) this.fx.vfx.play('spark', { position: [to.x + (Math.random() - .5) * 1.6, .15, to.z + (Math.random() - .5) * 1.6], direction: [0, 1, 0], spread: .8, count: 1, colorStart: ['#ffffff', '#9af0ff'], colorEnd: '#3ab0e0' })
  }

  private circle(dt: number) {
    const s = this.works.spots[0], g = this.pet!.group, a = this.time * .9
    this.petAway = Math.max(0, this.petAway - dt)
    g.visible = this.petAway <= 0
    g.position.set(s.x + Math.cos(a) * 1.7, 3 + Math.sin(this.time * 1.4) * .25, s.z + Math.sin(a) * 1.7)
    g.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)), -.25, 'YXZ')
    g.scale.setScalar(.85)
    flap(this.pet!, Math.sin(this.time * 7) * .5)
    if (g.visible && Math.random() < dt * 12) this.fx.vfx.play('mote', { position: [g.position.x, g.position.y, g.position.z], count: 1, colorStart: ['#fff0a0', '#ffb02e'], colorEnd: '#ff4a10' })
  }

  // ------------------------------------------------------------------ signs
  private signs() {
    const fresh = this.look <= 0
    if (fresh) this.look = .12
    for (const v of this.views) {
      const { sign, spot } = v
      if (!sign) continue
      if (fresh) {
        const { state, ring, text } = standing(this.works, spot), on = this.chosen?.spot === spot.i ? state + ' on' : state
        if (on !== sign.state) { sign.state = state; sign.el.dataset.state = state; sign.el.toggleAttribute('data-on', this.chosen?.spot === spot.i) }
        // Once its riddle is solved a place has no questions left.
        if (!spot.mark && this.works.solved && !sign.known) { sign.known = true; sign.path.setAttribute('d', SOLVED_ICON) }
        if (Math.abs(ring - sign.ring) > .008) { sign.ring = ring; sign.el.style.setProperty('--k', ring.toFixed(3)) }
        if (text !== sign.text) sign.count.textContent = sign.text = text
      }
      const at = this.parts.screen(spot.x, v.top, spot.z)
      sign.x = at.x; sign.y = at.y
      sign.on = at.visible && !spot.gone && !this.works.spent(spot)
      sign.el.style.display = sign.on ? '' : 'none'
      // `translate`, not `transform`: the pulse of a sign scales it, and would scale its place along.
      if (sign.on) sign.el.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`
    }
  }

  dispose() {
    for (const v of this.views) { v.sign?.el.remove(); for (const p of [...v.props, ...v.over]) for (const m of p.fig.own) m.dispose() }
    for (const m of this.veils) { m.geometry.dispose(); (m.material as THREE.Material).dispose() }
    this.reach?.dispose()
    this.ray?.band.dispose()
    this.vfx.dispose()
    for (const g of [this.ringGeo, this.discGeo, this.shaftGeo, this.rodGeo]) g.dispose()
    for (const t of marks.values()) t?.dispose()
    marks.clear()
  }
}
const SOLVED_ICON = 'M12 3l2.600 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600l-5.500 3.100 1.300-6.100L3.200 9.400l6.200-.700z'
const BREW_TONE: Record<string, string> = { frog: '#7ae05a', toadstool: '#e05ab0', moongrass: '#8ab8ff', scale: '#ffb03a' }
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _c = new THREE.Color()
