// The moments worth looking at, staged with the GameFactory kit: shots with a tail, breath, impacts, collapses, spells.
// Whatever happens by the hundred stays in fx.ts on the graphics card. This layer only draws; it never touches the battle.
import { BufferAttribute, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Vector3, type Camera, type Scene } from 'three'
import { A3GameTrailRibbon, A3GameVfxPreset as preset, createVfxDirector, type PlayOptions } from '../../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'

export type Element = 'fire' | 'storm' | 'frost' | 'dark' | 'soul' | 'gold'
interface Paint { hot: Color[]; body: Color[]; end: Color[]; tail: readonly [string, string] }
const paint = (hot: string[], body: string[], end: string, tail: readonly [string, string]): Paint => ({ hot: hot.map(c => new Color(c)), body: body.map(c => new Color(c)), end: [new Color(end)], tail })
const PAINT: Record<Element, Paint> = {
  fire: paint(['#fff0b0', '#ffd056'], ['#ffb22c', '#ff7a16', '#f7480f'], '#5a1608', ['#ff9a3a', '#c42c06']),
  storm: paint(['#ffffff', '#c4ecff'], ['#8ad8ff', '#4aa6ff', '#3478f5'], '#152c8c', ['#8fd2ff', '#2456e0']),
  frost: paint(['#ffffff', '#dff8ff'], ['#d5f6ff', '#a4e2f7', '#79c4e8'], '#4a86b4', ['#c8f2ff', '#4a9fd6']),
  dark: paint(['#f6d9ff', '#d08cff'], ['#b25cff', '#7c2ce0', '#4f169c'], '#170826', ['#d79aff', '#5a18b8']),
  soul: paint(['#f0ffdc', '#b6ff86'], ['#86f56a', '#3fd05a', '#1c9448'], '#08301c', ['#c8ff9c', '#1f9a48']),
  gold: paint(['#fffbe0', '#ffe9a0'], ['#ffdd72', '#ffc23c', '#f29c1c'], '#8a4e0c', ['#fff0b4', '#e09418']),
}
/** Which element a weapon speaks. */
export const ELEMENT: Record<string, Element> = { wyvern: 'storm', frost: 'frost', black: 'dark', drake: 'fire', bone: 'soul', loong: 'storm', emperor: 'fire', spark: 'storm', ember: 'fire', bolt: 'storm', flame: 'fire', meteor: 'fire' }
const EARTH = ['#c2ad8c', '#a08c70', '#8a7a66'].map(c => new Color(c)), SOOT = [new Color('#4b433e')], ASH = ['#6d625c', '#544b48'].map(c => new Color(c)), STEEL = ['#ffffff', '#ffe7b4', '#ffd07a'].map(c => new Color(c))

/** A picture computed on the spot: brightness and cover for every point of a small square. */
function picture(wide: number, high: number, at: (u: number, v: number) => readonly [shade: number, cover: number]) {
  const data = new Uint8Array(wide * high * 4)
  for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) { const [shade, cover] = at((x + .5) / wide, (y + .5) / high), i = (y * wide + x) * 4; data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, shade * 255)); data[i + 3] = Math.max(0, Math.min(255, cover * 255)) }
  const texture = new DataTexture(data, wide, high)
  texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true
  return texture
}
const grain = (x: number, y: number) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
const noise = (x: number, y: number) => {
  const i = Math.floor(x), j = Math.floor(y), f = (x - i) ** 2 * (3 - 2 * (x - i)), g = (y - j) ** 2 * (3 - 2 * (y - j))
  return (grain(i, j) * (1 - f) + grain(i + 1, j) * f) * (1 - g) + (grain(i, j + 1) * (1 - f) + grain(i + 1, j + 1) * f) * g
}
/** A billow, hot in the middle and thin and dark towards its ragged rim; every particle turns it another way. */
const billow = () => picture(64, 64, (u, v) => {
  const r = Math.hypot(u - .5, v - .5) * 2, n = noise(u * 4, v * 4) * .55 + noise(u * 9 + 7, v * 9) * .3 + noise(u * 19, v * 19 + 5) * .15, deep = Math.max(0, 1 - r)
  const cover = Math.max(0, Math.min(1, deep * 1.55 + (n - .5) * 1.1 - .08)) * Math.min(1, deep * 4)
  return [.5 + deep * .62 + (n - .5) * .75, cover * cover * (3 - 2 * cover) * .94]
})
/** Across a wake it is bright in the middle and soft at the rims; along it, the head is rounded off. */
const streamer = () => picture(32, 64, (u, v) => { const side = Math.sin(u * Math.PI), head = Math.min(1, (1 - v) * 9); return [side ** 1.7 * Math.sqrt(head) * (.75 + .25 * noise(u * 5, v * 22)), 1] })

type Kind = 'dust' | 'plume' | 'breath' | 'core' | 'spark' | 'mote'
const TICK = 1 / 60, SEGMENTS = 20, TAILS = 24
/** How far a puff gets in `life` seconds with the drag of its pool. */
const carry = (drag: number, life: number) => (1 - Math.exp(-drag * life)) / drag

/** The burning wake of one shot. Sampled in game time, so it is as long at 30 frames a second as at 144. */
export interface Tail { to(x: number, y: number, z: number, seconds: number): void; end(): void }
class Comet implements Tail {
  readonly ribbon = new A3GameTrailRibbon({ segments: SEGMENTS, opacity: .95 })
  private readonly at = new Vector3(); private readonly last = new Vector3()
  private left = 0; private owed = 0
  busy = false
  constructor(private readonly camera: Camera, cloth: DataTexture) {
    const { geometry, material, object3D } = this.ribbon, uv = new Float32Array(SEGMENTS * 4)
    for (let i = 0; i < SEGMENTS; i++) uv.set([0, i / (SEGMENTS - 1), 1, i / (SEGMENTS - 1)], i * 4)
    geometry.setAttribute('uv', new BufferAttribute(uv, 2)); material.map = cloth
    object3D.renderOrder = 6; object3D.visible = false
  }
  start(x: number, y: number, z: number, element: Element, width: number) {
    const { ribbon } = this, [head, end] = PAINT[element].tail
    ribbon.color.set(head); ribbon.endColor.set(end); ribbon.width = width
    ribbon.reset(this.last.set(x, y, z)); this.busy = true; this.left = -1; this.owed = 0
    return this
  }
  to(x: number, y: number, z: number, seconds: number) {
    this.owed += seconds
    const n = Math.floor(this.owed / TICK + 1e-6)
    if (!n) return
    this.owed -= n * TICK
    for (let k = Math.max(1, n - SEGMENTS + 1); k <= n; k++) this.ribbon.push(this.at.set(x, y, z).sub(this.last).multiplyScalar(k / n).add(this.last), this.camera)
    this.last.set(x, y, z); this.ribbon.object3D.visible = true
  }
  /** The shot has landed; its wake runs into the same spot. */
  end() { this.left = SEGMENTS * TICK }
  update(dt: number) {
    if (this.left < 0) return
    this.to(this.last.x, this.last.y, this.last.z, dt)
    if ((this.left -= dt) < 0) this.hide()
  }
  hide() { this.busy = false; this.left = -1; this.ribbon.object3D.visible = false }
}

export class Spectacle {
  private readonly billow = billow(); private readonly cloth = streamer()
  private readonly kit = createVfxDirector({ presets: {
    // Rolls outwards along the ground from a hit.
    dust: { ...preset.IMPACT_DUST, maxParticles: 200, lifetime: [.5, 1.05], size: [.8, 1.7], sizeOverLife: [.55, 1.9], opacityOverLife: [.5, 0], colorStart: EARTH, colorEnd: ['#5f564c'], emitterShape: 'disk', emitterRadius: [.1, .7], startPositionAsDirection: true,
      speed: [2, 5], drag: 3.2, gravity: [0, .7, 0], turbulence: { intensity: 1.4, frequency: .7, speed: .6 }, map: this.billow, appearance: 'default', renderOrder: 5 },
    // The coloured body of a fireball. It covers rather than adds, so it stays orange in broad daylight.
    plume: { ...preset.EXPLOSION, maxParticles: 380, lifetime: [.28, .62], size: [.7, 1.5], sizeOverLife: [.65, 1.5], opacityOverLife: [.95, 0], emitterRadius: [0, .35], speed: [3, 8], drag: 3.6, gravity: [0, 2.4, 0], blending: 'normal', intensity: 1.1, map: this.billow, appearance: 'default', renderOrder: 6 },
    // Flies straight to where it is aimed and widens on the way.
    breath: { ...preset.FIRE_PLUME, maxParticles: 460, lifetime: [.24, .34], size: [.8, 1.3], sizeOverLife: [.42, 1.75], opacityOverLife: [.92, .05], emitterShape: 'sphere', emitterRadius: [0, .34], speed: [20, 30], drag: 0, gravity: [0, 0, 0], turbulence: null, blending: 'normal', intensity: 1.15, map: this.billow, appearance: 'default', renderOrder: 6 },
    core: { ...preset.MUZZLE_FLASH, maxParticles: 260, lifetime: [.1, .2], size: [1, 2], sizeOverLife: [1.1, .35], opacityOverLife: [.85, 0], speed: [.2, 1], drag: 2, intensity: 1.15, renderOrder: 7 },
    spark: { ...preset.LIGHT_ARROW_IMPACT, maxParticles: 460, lifetime: [.24, .6], size: [.15, .27], sizeOverLife: [1, .25], speed: [8, 18], drag: 2.4, gravity: [0, -13, 0], stretchBySpeed: { factor: .42, maxStretch: 7 }, emitterRadius: [.05, .4], intensity: 1.7, renderOrder: 8 },
    mote: { ...preset.LIGHT_ARROW_MOTES, maxParticles: 260, lifetime: [.6, 1.3], size: [.16, .34], sizeOverLife: [1, .15], emitterShape: 'sphere', emitterRadius: [.1, 1], speed: [.8, 2.4], drag: 1, gravity: [0, 2.6, 0], turbulence: { intensity: 7, frequency: .8, speed: 1.6 }, intensity: 1.7, renderOrder: 7 },
  } })
  private readonly tails: Comet[] = []
  private readonly waiting: [Kind, PlayOptions][] = []
  private readonly plans: { at: number; run: () => void }[] = []
  private clock = 0
  private still = false
  /** Share of particles to keep; lower on slow machines. */
  richness = 1

  constructor(private readonly scene: Scene, private readonly camera: Camera) { scene.add(this.kit.container) }

  /** Reduced motion: this layer goes, the calmer one underneath already tells what happened. */
  get calm() { return this.still }
  set calm(on: boolean) {
    if (on === this.still) return
    this.still = on; this.kit.container.visible = !on
    if (!on) return
    this.waiting.length = this.plans.length = 0
    for (const system of this.kit.systems.values()) system.clear()
    for (const tail of this.tails) tail.hide()
  }
  /** Call once a frame, after everything has been moved and before the picture is taken. */
  update(dt: number) {
    if (!dt || this.still) return
    this.clock += dt
    for (let i = this.plans.length - 1; i >= 0; i--) if (this.plans[i].at <= this.clock) this.plans.splice(i, 1)[0].run()
    // Age what is there first: a flash shorter than a slow frame would otherwise never be seen.
    const fresh = Math.min(dt, .034)
    if (dt > fresh) this.kit.update(dt - fresh, this.camera)
    for (const [kind, options] of this.waiting) this.kit.play(kind, options)
    this.waiting.length = 0
    this.kit.update(fresh, this.camera)
    for (const tail of this.tails) if (tail.busy) tail.update(dt)
  }
  private put(kind: Kind, n: number, options: PlayOptions) {
    const wanted = n * this.richness, count = Math.floor(wanted) + (Math.random() < wanted % 1 ? 1 : 0)
    if (count && !this.still) this.waiting.push([kind, { ...options, count }])
  }
  after(seconds: number, run: () => void) { if (!this.still) this.plans.push({ at: this.clock + seconds, run }) }

  // ---- shots ------------------------------------------------------------------------------
  /** A wake for something that flies, or null when all are taken. */
  tail(x: number, y: number, z: number, element: Element, width: number): Tail | null {
    if (this.still) return null
    let free = this.tails.find(t => !t.busy)
    if (!free && this.tails.length < TAILS) { this.tails.push(free = new Comet(this.camera, this.cloth)); this.scene.add(free.ribbon.object3D) }
    return free?.start(x, y, z, element, width) ?? null
  }
  /** Fire and sparks shed by a flying shot; `n` may be a fraction. */
  shed(x: number, y: number, z: number, element: Element, n: number, size: number) {
    const { hot, body, end } = PAINT[element]
    this.put('plume', n, { position: [x, y, z], size: [size * .7, size * 1.2], speed: [.3, 1.4], lifetime: [.2, .42], colorStart: body, colorEnd: end })
    this.put('spark', n * .3, { position: [x, y, z], speed: [2, 6], size: [.1, .19], colorStart: hot, colorEnd: body })
  }
  /** The flash at the mouth of a tower. */
  muzzle(x: number, y: number, z: number, tx: number, tz: number, element: Element, size = 1) {
    const { hot, body } = PAINT[element], far = Math.hypot(tx - x, tz - z) || 1, direction = [(tx - x) / far, .45, (tz - z) / far] as const
    this.put('core', 4, { position: [x, y, z], size: [1.5 * size, 2.6 * size], lifetime: [.12, .24], colorStart: hot, colorEnd: body })
    this.put('spark', 12 * size, { position: [x, y, z], direction, spread: .5, speed: [7, 19], colorStart: hot, colorEnd: body })
  }
  /** One moment of a breath that reaches from a mouth to the ground; call it every frame while it lasts. */
  breath(x: number, y: number, z: number, tx: number, ty: number, tz: number, element: Element, n: number, size = 1, wide = .1) {
    const { hot, body, end } = PAINT[element], direction = [tx - x, ty - y, tz - z] as const, far = Math.hypot(...direction), life = .3
    this.put('breath', n, { position: [x, y, z], direction, spread: wide, speed: [far / life * .8, far / life * 1.05], size: [.9 * size, 1.5 * size], colorStart: body, colorEnd: end })
    this.put('core', n * .3, { position: [x + (tx - x) * .12, y + (ty - y) * .12, z + (tz - z) * .12], direction, spread: wide * .5, speed: [far / carry(2, .2) * .55, far / carry(2, .2) * .75], lifetime: [.12, .2], size: [.6 * size, 1.05 * size], colorStart: hot, colorEnd: body })
    this.put('spark', n * .22, { position: [x, y, z], direction, spread: wide * 2, speed: [far / life * .7, far / life * 1.2], size: [.1, .2], colorStart: hot, colorEnd: body })
  }

  // ---- hits -------------------------------------------------------------------------------
  /** Something bursts: a hot heart, a coloured body, streaks and rolling dust. */
  burst(x: number, z: number, r: number, element: Element, force = 1, y = .7) {
    const { hot, body, end } = PAINT[element], cold = element === 'storm' || element === 'frost'
    this.put('core', 1 + 2 * force, { position: [x, y, z], size: [.5 + r * .45, .8 + r * .75], lifetime: [.13, .24], colorStart: hot, colorEnd: body })
    this.put('plume', (4 + r * 4.5) * force * (element === 'storm' ? .55 : 1), { position: [x, y, z], size: [.4 + r * .26, .7 + r * .46], speed: [r * 2.2, r * 5.2], colorStart: body, colorEnd: end })
    this.put('spark', (5 + r * 5) * force, { position: [x, y, z], speed: [6 + r * 2.4, 12 + r * 5], size: cold ? [.13, .24] : undefined, colorStart: hot, colorEnd: body })
    this.put('dust', (3 + r * 2.6) * Math.min(1.3, force), { position: [x, .3, z], speed: [r * 1.8, r * 3.6], size: [.5 + r * .2, .9 + r * .36] })
  }
  /** Lights that rise from a spot and lose their way. */
  embers(x: number, y: number, z: number, element: Element, n: number, r: number) {
    this.put('mote', n, { position: [x, y, z], scale: Math.max(1, r * .7), size: [.16, .32], speed: [.6, 1.8], colorStart: PAINT[element].hot, colorEnd: PAINT[element].body })
  }
  /** Streaks drawn from a ring towards its middle, as if something were breathing in. */
  gather(x: number, z: number, r: number, element: Element, n: number) {
    const { hot, body } = PAINT[element]
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + Math.random() * .4, c = Math.cos(a), s = Math.sin(a)
      this.put('spark', 1, { position: [x + c * r, .5 + Math.random() * 1.6, z + s * r], direction: [-c, .1, -s], spread: .06, speed: [r * 4.4, r * 5.4], lifetime: [.2, .3], colorStart: body, colorEnd: hot })
    }
  }
  /** Streaks standing up from the rim of a circle: something has been blessed or raised. */
  pillar(x: number, z: number, r: number, element: Element, n: number, high = 1) {
    const { hot, body } = PAINT[element]
    for (let k = 0; k < n; k++) {
      const a = (k + Math.random() * .6) / n * Math.PI * 2
      this.put('spark', 1, { position: [x + Math.cos(a) * r, .2, z + Math.sin(a) * r], direction: [0, 1, 0], spread: .05, speed: [9 * high, 17 * high], size: [.17, .3], lifetime: [.45, .85], colorStart: hot, colorEnd: body })
    }
  }
  /** Blades and shields meeting: a glint, no more. */
  clash(x: number, y: number, z: number) {
    this.put('spark', 2.4, { position: [x, y, z], speed: [3, 8], size: [.1, .18], lifetime: [.12, .26], colorStart: STEEL, colorEnd: PAINT.gold.body })
  }
  /** Dust kicked up along the ground. */
  puff(x: number, z: number, n: number, r = 1) { this.put('dust', n, { position: [x, .25, z], speed: [r * 1.4, r * 3], size: [.5 + r * .22, .9 + r * .3], lifetime: [.4, .8] }) }
  /** Open flames on a spot; `n` may be a fraction, so call it every frame while it burns. */
  flames(x: number, y: number, z: number, element: Element, n: number, size: number) {
    const { body, end } = PAINT[element]
    this.put('plume', n, { position: [x, y, z], direction: [0, 1, 0], spread: .28, size: [size * .7, size * 1.25], speed: [2.4 * size, 5 * size], lifetime: [.3, .62], colorStart: body, colorEnd: end })
  }
  /** A building comes down: a flash, two more from inside, then it smoulders. */
  collapse(x: number, z: number, r: number, element: Element, heavy: boolean) {
    const { body } = PAINT[element]
    this.put('dust', heavy ? 26 : 16, { position: [x, .4, z], speed: [r * 2, r * 4.6], size: [1.1, 2.3], lifetime: [.7, 1.4] })
    this.put('dust', heavy ? 10 : 7, { position: [x, 1.2, z], direction: [0, 1, 0], spread: .7, speed: [2, 5], size: [1.2, 2.2], lifetime: [.8, 1.5], colorStart: ASH, colorEnd: SOOT })
    if (!heavy) return
    this.burst(x, z, r, 'fire', 1.15, 1.6)
    this.put('spark', 12, { position: [x, 1.8, z], speed: [9, 21], size: [.18, .3], colorStart: body })
    for (const [at, side] of [[.13, 1], [.27, -1]] as const) this.after(at, () => this.burst(x + side * r * (.25 + Math.random() * .3), z + (Math.random() - .5) * r * .7, r * .5, 'fire', .7, 1.2))
    for (let k = 1; k < 9; k++) this.after(.25 + k * .24, () => {
      const sx = x + (Math.random() - .5) * r * .9, sz = z + (Math.random() - .5) * r * .6
      this.flames(sx, .3, sz, 'fire', 4 - k * .4, .85); this.embers(sx, .5, sz, 'fire', 1.6, 1)
      this.put('dust', 1.5, { position: [sx, .9, sz], direction: [.1, 1, -.1], spread: .3, speed: [2, 4], size: [.9, 1.6], lifetime: [.9, 1.5], colorStart: ASH, colorEnd: SOOT })
    })
  }
  get state() { return this.kit.getState() }
  dispose() {
    this.waiting.length = this.plans.length = 0
    this.kit.dispose()
    for (const tail of this.tails) tail.ribbon.dispose()
    this.billow.dispose(); this.cloth.dispose()
  }
}
