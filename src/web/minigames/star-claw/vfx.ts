// The big moments, staged with the GameFactory kit: fireballs, plasma, acid, beams from orbit, collapsing towers.
// Shots, deaths and everything else that happens by the hundred stay on the graphics card in shots.ts and in Dragon
// Claw's fx.ts. This layer only draws; it never touches the battle.
import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, type Camera, type Scene } from 'three'
import { A3GameVfxPreset as preset, createVfxDirector, type PlayOptions } from '../../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'

export type Element = 'fire' | 'ion' | 'acid' | 'plasma' | 'relic' | 'gold' | 'sun' | 'dark' | 'star'
interface Paint { hot: Color[]; body: Color[]; end: Color[] }
const paint = (hot: string[], body: string[], end: string): Paint => ({ hot: hot.map(c => new Color(c)), body: body.map(c => new Color(c)), end: [new Color(end)] })
const PAINT: Record<Element, Paint> = {
  fire: paint(['#fff2c0', '#ffd860'], ['#ffb636', '#ff7d1c', '#f4480e'], '#4a1510'),
  ion: paint(['#ffffff', '#cdf0ff'], ['#9be0ff', '#4aa9ff', '#2f6cf2'], '#142a78'),
  acid: paint(['#f6ffd0', '#d2ff7a'], ['#a6ff3e', '#5fdc22', '#2f9a1c'], '#0f3414'),
  plasma: paint(['#fbe6ff', '#d9a0ff'], ['#bd6bff', '#8a35ee', '#5a1cb4'], '#1b0a34'),
  relic: paint(['#f0fffb', '#a8fff0'], ['#5ff5dc', '#22cdb6', '#138a86'], '#08302f'),
  gold: paint(['#fffbe0', '#ffe9a0'], ['#ffdd72', '#ffc23c', '#f29c1c'], '#8a4e0c'),
  sun: paint(['#ffffff', '#fff6cc'], ['#ffe9a4', '#ffd05a', '#ffae34'], '#c2701c'),
  dark: paint(['#ffd8c4', '#ff6a50'], ['#ff2c1e', '#a0121c', '#2c0a12'], '#07040a'),
  star: paint(['#f6ffff', '#c2f6ff'], ['#7fe6ff', '#8f8cff', '#ff86d6'], '#2c1c62'),
}
/** Dust of either battlefield. */
const EARTH = ['#a39ab4', '#7f7896', '#686080'].map(c => new Color(c)), SOOT = [new Color('#2a2632')], ASH = ['#5d5868', '#474252'].map(c => new Color(c))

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

type Kind = 'dust' | 'plume' | 'core' | 'spark' | 'mote' | 'fume'
export class Spectacle {
  private readonly billow = billow()
  private readonly kit = createVfxDirector({ presets: {
    // Rolls outwards along the ground from a hit.
    dust: { ...preset.IMPACT_DUST, maxParticles: 260, lifetime: [.5, 1.05], size: [.8, 1.7], sizeOverLife: [.55, 1.9], opacityOverLife: [.5, 0], colorStart: EARTH, colorEnd: ['#3e3a50'], emitterShape: 'disk', emitterRadius: [.1, .7], startPositionAsDirection: true,
      speed: [2, 5], drag: 3.2, gravity: [0, .7, 0], turbulence: { intensity: 1.4, frequency: .7, speed: .6 }, map: this.billow, appearance: 'default', renderOrder: 5 },
    // The coloured body of a fireball. It covers rather than adds, so many at once keep their colour.
    plume: { ...preset.EXPLOSION, maxParticles: 460, lifetime: [.28, .62], size: [.7, 1.5], sizeOverLife: [.65, 1.5], opacityOverLife: [.95, 0], emitterRadius: [0, .35], speed: [3, 8], drag: 3.6, gravity: [0, 2.4, 0], blending: 'normal', intensity: 1.1, map: this.billow, appearance: 'default', renderOrder: 7 },
    // Dark smoke that climbs and drifts off.
    fume: { ...preset.SMOKE_PLUME, maxParticles: 260, lifetime: [1.1, 2.4], size: [1, 1.9], sizeOverLife: [.55, 2], opacityOverLife: [.55, 0], colorStart: ASH, colorEnd: SOOT, emitterShape: 'sphere', emitterRadius: [0, .4], speed: [1.6, 3.4], drag: .7, gravity: [0, .9, 0], turbulence: { intensity: 1.2, frequency: .5, speed: .5 }, blending: 'normal', map: this.billow, appearance: 'default', renderOrder: 6 },
    core: { ...preset.MUZZLE_FLASH, maxParticles: 300, lifetime: [.1, .2], size: [1, 2], sizeOverLife: [1.1, .35], opacityOverLife: [.85, 0], speed: [.2, 1], drag: 2, intensity: 1.15, renderOrder: 8 },
    spark: { ...preset.LIGHT_ARROW_IMPACT, maxParticles: 560, lifetime: [.24, .6], size: [.15, .27], sizeOverLife: [1, .25], speed: [8, 18], drag: 2.4, gravity: [0, -13, 0], stretchBySpeed: { factor: .42, maxStretch: 7 }, emitterRadius: [.05, .4], intensity: 1.7, renderOrder: 9 },
    mote: { ...preset.LIGHT_ARROW_MOTES, maxParticles: 300, lifetime: [.6, 1.3], size: [.16, .34], sizeOverLife: [1, .15], emitterShape: 'sphere', emitterRadius: [.1, 1], speed: [.8, 2.4], drag: 1, gravity: [0, 2.6, 0], turbulence: { intensity: 7, frequency: .8, speed: 1.6 }, intensity: 1.7, renderOrder: 8 },
  } })
  private readonly waiting: [Kind, PlayOptions][] = []
  private readonly plans: { at: number; run: () => void }[] = []
  private clock = 0
  private still = false
  /** Share of particles to keep; lower on slow machines. */
  richness = 1

  /** `camera` is the one the next picture is taken with. */
  constructor(scene: Scene, public camera: Camera) { scene.add(this.kit.container) }

  /** Reduced motion: this layer goes, the calmer one underneath already tells what happened. */
  get calm() { return this.still }
  set calm(on: boolean) {
    if (on === this.still) return
    this.still = on; this.kit.container.visible = !on
    if (!on) return
    this.waiting.length = this.plans.length = 0
    for (const system of this.kit.systems.values()) system.clear()
  }
  /** Shows one speck of everything far below the ground, so no shader has to be compiled in the middle of a battle. */
  warm() { for (const kind of ['dust', 'plume', 'fume', 'core', 'spark', 'mote'] as const) this.put(kind, 1 / Math.max(.01, this.richness), { position: [0, -60, 0] }) }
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
  }
  private put(kind: Kind, n: number, options: PlayOptions) {
    const wanted = n * this.richness, count = Math.floor(wanted) + (Math.random() < wanted % 1 ? 1 : 0)
    if (count && !this.still) this.waiting.push([kind, { ...options, count }])
  }
  after(seconds: number, run: () => void) { if (!this.still) this.plans.push({ at: this.clock + seconds, run }) }

  /** Something bursts: a hot heart, a coloured body, streaks and rolling dust. */
  burst(x: number, z: number, r: number, element: Element, force = 1, y = .7) {
    const { hot, body, end } = PAINT[element], thin = element === 'ion' || element === 'plasma' || element === 'relic' || element === 'star' || element === 'sun'
    this.put('core', 1 + 2 * force, { position: [x, y, z], size: [.5 + r * .45, .8 + r * .75], lifetime: [.13, .24], colorStart: hot, colorEnd: body })
    this.put('plume', (4 + r * 4.5) * force * (thin ? .5 : 1), { position: [x, y, z], size: [.4 + r * .26, .7 + r * .46], speed: [r * 2.2, r * 5.2], colorStart: body, colorEnd: end })
    this.put('spark', (5 + r * 5) * force, { position: [x, y, z], speed: [6 + r * 2.4, 12 + r * 5], size: thin ? [.13, .24] : undefined, colorStart: hot, colorEnd: body })
    if (y < 2) this.put('dust', (3 + r * 2.6) * Math.min(1.3, force), { position: [x, .3, z], speed: [r * 1.8, r * 3.6], size: [.5 + r * .2, .9 + r * .36] })
  }
  /** Lights that rise from a spot and lose their way. */
  embers(x: number, y: number, z: number, element: Element, n: number, r: number) {
    this.put('mote', n, { position: [x, y, z], scale: Math.max(1, r * .7), size: [.16, .32], speed: [.6, 1.8], colorStart: PAINT[element].hot, colorEnd: PAINT[element].body })
  }
  /** Streaks drawn from a ring towards its middle, as if something were breathing in. */
  gather(x: number, z: number, r: number, element: Element, n: number, y = 1) {
    const { hot, body } = PAINT[element]
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + Math.random() * .4, c = Math.cos(a), s = Math.sin(a)
      this.put('spark', 1, { position: [x + c * r, y + Math.random() * .8, z + s * r], direction: [-c, .1, -s], spread: .06, speed: [r * 4.4, r * 5.4], lifetime: [.2, .3], colorStart: body, colorEnd: hot })
    }
  }
  /** Streaks standing up from the rim of a circle: something has been raised or won. */
  pillar(x: number, z: number, r: number, element: Element, n: number, high = 1) {
    const { hot, body } = PAINT[element]
    for (let k = 0; k < n; k++) {
      const a = (k + Math.random() * .6) / n * Math.PI * 2
      this.put('spark', 1, { position: [x + Math.cos(a) * r, .2, z + Math.sin(a) * r], direction: [0, 1, 0], spread: .05, speed: [9 * high, 17 * high], size: [.17, .3], lifetime: [.45, .85], colorStart: hot, colorEnd: body })
    }
  }
  /** The blast out of a big barrel, with smoke that is torn along. */
  muzzle(x: number, y: number, z: number, tx: number, tz: number, element: Element, size = 1) {
    const { hot, body, end } = PAINT[element], far = Math.hypot(tx - x, tz - z) || 1, direction = [(tx - x) / far, .4, (tz - z) / far] as const
    this.put('core', 3, { position: [x, y, z], size: [1.2 * size, 2.1 * size], lifetime: [.12, .22], colorStart: hot, colorEnd: body })
    this.put('plume', 5 * size, { position: [x, y, z], direction, spread: .3, speed: [6 * size, 13 * size], size: [.5 * size, 1 * size], lifetime: [.18, .36], colorStart: body, colorEnd: end })
    this.put('fume', 2 * size, { position: [x, y, z], direction, spread: .5, speed: [2, 5], size: [.7 * size, 1.2 * size], lifetime: [.7, 1.2] })
    this.put('spark', 9 * size, { position: [x, y, z], direction, spread: .45, speed: [8, 20], colorStart: hot, colorEnd: body })
  }
  /** Sparks from something that has been hit or scraped. */
  sparks(x: number, y: number, z: number, element: Element, n: number, force = 1) {
    this.put('spark', n, { position: [x, y, z], speed: [4 * force, 11 * force], size: [.1, .2], lifetime: [.16, .4], colorStart: PAINT[element].hot, colorEnd: PAINT[element].body })
  }
  /** A flare that opens high above the ground into a ball of streaks. */
  salute(x: number, y: number, z: number, element: Element) {
    const { hot, body } = PAINT[element]
    this.put('core', 2, { position: [x, y, z], size: [2.4, 3.6], lifetime: [.16, .28], colorStart: hot, colorEnd: body })
    this.put('spark', 42, { position: [x, y, z], speed: [13, 17], size: [.3, .46], lifetime: [.55, 1], colorStart: body, colorEnd: body })
    this.put('mote', 9, { position: [x, y, z], scale: 3, size: [.2, .36], speed: [.4, 1.4], lifetime: [.8, 1.5], colorStart: hot, colorEnd: body })
  }
  /** Dust kicked up along the ground. */
  puff(x: number, z: number, n: number, r = 1) { this.put('dust', n, { position: [x, .25, z], speed: [r * 1.4, r * 3], size: [.5 + r * .22, .9 + r * .3], lifetime: [.4, .8] }) }
  /** Black smoke; `n` may be a fraction, so call it every frame while something burns. */
  fume(x: number, y: number, z: number, n: number, size = 1) { this.put('fume', n, { position: [x, y, z], direction: [.15, 1, -.1], spread: .3, size: [size * .8, size * 1.5] }) }
  /** A cloud of spores or gas that hangs over the ground. */
  cloud(x: number, z: number, r: number, element: Element, n: number, life = 1.6) {
    const { body, end } = PAINT[element]
    for (let k = Math.floor(n + Math.random()); k > 0; k--) { const a = Math.random() * 6.283, d = r * Math.sqrt(Math.random()); this.put('fume', 1, { position: [x + Math.cos(a) * d, .3 + Math.random() * .7, z + Math.sin(a) * d], direction: [0, 1, 0], spread: 1.2, speed: [.2, .9], size: [r * .32, r * .6], lifetime: [life * .7, life * 1.2], colorStart: body, colorEnd: end }) }
  }
  /** Open flames on a spot; `n` may be a fraction, so call it every frame while it burns. */
  flames(x: number, y: number, z: number, element: Element, n: number, size: number) {
    const { body, end } = PAINT[element]
    this.put('plume', n, { position: [x, y, z], direction: [0, 1, 0], spread: .28, size: [size * .7, size * 1.25], speed: [2.4 * size, 5 * size], lifetime: [.3, .62], colorStart: body, colorEnd: end })
  }
  /** A building comes down: a flash, more from inside, then it smoulders. */
  collapse(x: number, z: number, r: number, element: Element, high: number) {
    const { body } = PAINT[element]
    this.put('dust', 24, { position: [x, .4, z], speed: [r * 2, r * 4.6], size: [1.1, 2.3], lifetime: [.7, 1.4] })
    this.burst(x, z, r, element, 1.15, 1.6)
    this.put('spark', 14, { position: [x, 1.8, z], speed: [9, 21], size: [.18, .3], colorStart: body })
    for (const [at, side] of [[.13, 1], [.27, -1], [.42, .4]] as const) this.after(at, () => this.burst(x + side * r * (.25 + Math.random() * .3), z + (Math.random() - .5) * r * .7, r * .5, element, .7, Math.max(.8, high * (1 - at * 1.8))))
    for (let k = 1; k < 10; k++) this.after(.25 + k * .24, () => {
      const sx = x + (Math.random() - .5) * r * .9, sz = z + (Math.random() - .5) * r * .6
      this.flames(sx, .3, sz, element, 4 - k * .36, .85); this.embers(sx, .5, sz, element, 1.6, 1); this.fume(sx, .9, sz, 1.4, 1.1)
    })
  }
  /** Where a warhead lands: a white heart, a dome of fire, a stem of smoke that keeps climbing. */
  doom(x: number, z: number, r: number, element: Element) {
    const { hot, body, end } = PAINT[element]
    this.put('core', 8, { position: [x, 1.2, z], size: [r * .9, r * 1.7], lifetime: [.2, .42], colorStart: hot, colorEnd: body })
    // `scale` stretches where a speck starts, how fast it goes and how big it is.
    this.put('plume', 60, { position: [x, 1, z], scale: r * .5, size: [.44, .84], speed: [2.8, 6], lifetime: [.5, 1.05], colorStart: body, colorEnd: end })
    this.put('spark', 60, { position: [x, 1.2, z], speed: [r * 2.6, r * 5.4], size: [.24, .44], lifetime: [.5, 1.1], colorStart: hot, colorEnd: body })
    this.put('dust', 46, { position: [x, .3, z], scale: r * .5, speed: [3, 6], size: [.44, .8], lifetime: [.9, 1.7] })
    for (let k = 0; k < 12; k++) this.after(.1 + k * .09, () => {
      const high = 1 + k * .62
      this.put('plume', 5 - k * .25, { position: [x, high, z], direction: [0, 1, 0], spread: .35, size: [r * .2, r * .34], speed: [3, 7], lifetime: [.5, .9], colorStart: body, colorEnd: end })
      this.fume(x + (Math.random() - .5) * r * .4, high + .6, z + (Math.random() - .5) * r * .3, 2.4, r * .34)
    })
    for (let k = 0; k < 16; k++) this.after(.7 + k * .2, () => { const a = Math.random() * 6.283, d = r * .7 * Math.sqrt(Math.random()); this.flames(x + Math.cos(a) * d, .3, z + Math.sin(a) * d, element, 2.6 - k * .13, .9); this.embers(x + Math.cos(a) * d, .6, z + Math.sin(a) * d, element, 2, 1.4) })
  }
  get state() { return this.kit.getState() }
  dispose() { this.waiting.length = this.plans.length = 0; this.kit.dispose(); this.billow.dispose() }
}
