// Hero Towers' adapter for the shared GameFactory VFX kit: gun smoke, fireballs, sparks, spell motes, rubble,
// ice and the ribbons behind shots. Eleven batches serve the whole battle, one draw call each, and every one
// is a fixed pool. Ground rings, spell circles and warnings stay in fx.ts: those tell the player the true reach.
import * as THREE from 'three'
import { A3GameTrailRibbon, A3GameVfxPreset as preset, createVfxDirector, type ParticleConfig, type PlayOptions } from '../../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { Finishers } from './finisher'
import { TowerPower } from './towerPower'
import { SkinCombat } from './skinCombat'
import type { TowerKind } from './types'
import type { Reward } from './rewards'

export interface Spot { x: number; y: number; z: number }
type Batch = 'bloom' | 'flash' | 'spark' | 'ray' | 'mote' | 'fire' | 'flame' | 'smoke' | 'dust' | 'rock' | 'shard'
/** `solid`: painted over the ground instead of added to it, which on bright sand would turn every colour to a pale pink or white. */
interface TrailLook { color: string; end: string; width: number; opacity: number; solid?: boolean }

/** Ribbons behind shots, by projectile style. Elemental shots take the colour of their element. */
const TRAILS: Record<string, TrailLook> = {
  arrow: { color: '#fff4d2', end: '#c9b27a', width: .09, opacity: .55 },
  elfArrow: { color: '#dcffbf', end: '#58b84f', width: .1, opacity: .65 },
  bolt: { color: '#d4e6ff', end: '#5f9ae8', width: .2, opacity: .8 },
  magic: { color: '#a45cff', end: '#5410f0', width: .42, opacity: .9 },
  hero: { color: '#ffc23e', end: '#ff6a10', width: .32, opacity: .9 },
  boneBolt: { color: '#6af07a', end: '#14a03e', width: .28, opacity: .85 },
  cannon: { color: '#d98a4a', end: '#6a3a1e', width: .24, opacity: .4 },
  bomb: { color: '#ffb03e', end: '#ff4a10', width: .12, opacity: .8 },
  rocket: { color: '#ffb02e', end: '#ff3a08', width: .34, opacity: .9 },
  dragon: { color: '#ffb02e', end: '#ff3000', width: .7, opacity: .9 },
  balloon: { color: '#ff8fc4', end: '#e0408a', width: .12, opacity: .6 },
  meteor: { color: '#ffb02e', end: '#ff3000', width: 1.1, opacity: .9 },
  wingtip: { color: '#fff4b0', end: '#ff601d', width: .21, opacity: .86 },
  slipstream: { color: '#c2faff', end: '#66a3e3', width: .13, opacity: .57 },
}
/** Ribbons are a draw call each: thin arrows stop getting one when the sky is full, the rest a little later. */
const ARROW_TRAILS = 16, MAX_TRAILS = 32
const SHORT = 9, LONG = 20
const HOT = new THREE.Color('#ffc21e')
/** The engine moves shots thirty times a second, whatever the screen does. */
const BEAT = 1 / 30

const FIRE = ['#ffe45a', '#ffb31e', '#ff8a12'], FIRE_END = ['#e8380c', '#b3260c']
const SMOKE = ['#d9d3c9', '#bdb5aa'], SMOKE_END = '#8f877d'
const DUST = ['#cdb78d', '#b89f76'], DUST_END = '#94805f'
const ROCK = ['#8f8576', '#776c5e', '#a3988a']
const ICE = ['#e4f8ff', '#b4e6ff', '#8fd2ff']

/** A lumpy cartoon puff lit from the upper left, drawn once in white and tinted by each particle. */
function puffTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null
  const size = 128, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')
  if (!g) return null
  // One big body with bumps of uneven size and spacing, or a row of puffs looks like a row of flowers.
  const lobes = [[65, 67, 43], [37, 57, 26], [96, 63, 22], [68, 32, 24], [88, 88, 27], [50, 97, 22], [31, 81, 17], [92, 41, 17]]
  const layer = (shade: string, dx: number, dy: number, shrink: number) => {
    g.fillStyle = shade
    for (const [x, y, r] of lobes) { g.beginPath(); g.arc(x + dx, y + dy, r * shrink, 0, Math.PI * 2); g.fill() }
  }
  layer('#b3acb8', 0, 0, 1)
  layer('#ddd8dd', -3, -5, .9)
  layer('#ffffff', -8, -12, .62)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

interface Ribbon { trail: A3GameTrailRibbon; opacity: number; at: THREE.Vector3; ending: number; clock: number }
interface Swirl extends Ribbon { t: number; dur: number; path: (k: number, out: THREE.Vector3) => void; width: number; glitter: boolean }

export class BattleVfx {
  readonly group = new THREE.Group()
  readonly power = new TowerPower(this)
  weapons?: SkinCombat
  /** Reduced motion keeps a third of the dust and rubble and leaves out flashes, ribbons and glitter. */
  reduced = false
  readonly director: ReturnType<typeof createVfxDirector>
  private puff = puffTexture()
  private rockShape = new THREE.DodecahedronGeometry(.5)
  private shardShape = new THREE.OctahedronGeometry(.5).scale(.45, 1.5, .45)
  private trails = new Map<number | string, Ribbon>()
  private fading: Ribbon[] = []
  private swirls: Swirl[] = []
  private spare: Record<number, A3GameTrailRibbon[]> = { [SHORT]: [], [LONG]: [] }
  private later: { t: number; run: () => void }[] = []
  private carry = new Map<string, number>()
  private v = new THREE.Vector3()
  private d = new THREE.Vector3()
  private mix = new THREE.Color()
  private hsl = { h: 0, s: 0, l: 0 }
  private camera: THREE.Camera | null = null
  private finishers?: Finishers

  constructor() {
    const puff: ParticleConfig = this.puff ? { map: this.puff, appearance: 'default' } : { appearance: 'circular' }
    const upright: ParticleConfig = { rotation: [-.9, .9], rotationSpeed: [-.7, .7] }
    this.director = createVfxDirector({ presets: {
      // Fire and smoke are painted, not added: on bright grass added orange turns to pale yellow.
      dust: { ...preset.IMPACT_DUST, ...puff, ...upright, maxParticles: 260, size: [.34, .66], lifetime: [.4, .85], speed: [1.4, 3],
        emitterShape: 'disk', emitterRadius: [.25, .8], startPositionAsDirection: true, drag: 3.4, gravity: [0, .8, 0],
        colorStart: DUST, colorEnd: DUST_END, sizeOverLife: [.5, 1.5], opacityOverLife: [.8, 0], renderOrder: 6 },
      smoke: { ...preset.SMOKE_PLUME, ...puff, ...upright, maxParticles: 300, size: [.42, .8], lifetime: [.55, 1.15], speed: [.5, 1.5],
        emitterShape: 'sphere', emitterRadius: [.08, .45], startPositionAsDirection: true, drag: 2.2, gravity: [0, 1.7, 0],
        colorStart: SMOKE, colorEnd: SMOKE_END, sizeOverLife: [.6, 1.35], opacityOverLife: [1.05, 0], renderOrder: 6 },
      fire: { ...preset.EXPLOSION, ...puff, ...upright, maxParticles: 260, blending: 'normal', intensity: 1.12, size: [.6, 1.1], lifetime: [.26, .52],
        speed: [1.8, 4.6], emitterRadius: [.05, .4], drag: 5, gravity: [0, 2.4, 0],
        colorStart: FIRE, colorEnd: FIRE_END, sizeOverLife: [1.1, .25], opacityOverLife: [4, .4], renderOrder: 7 },
      flame: { ...preset.FIRE_PLUME, ...puff, ...upright, maxParticles: 340, blending: 'normal', intensity: 1.12, size: [.3, .5], lifetime: [.26, .5],
        speed: [1, 2.2], drag: 1.5, colorStart: FIRE, colorEnd: FIRE_END, sizeOverLife: [.7, 1.25], opacityOverLife: [1.9, 0], renderOrder: 7 },
      // Light spills over the ground and whatever stands near, so it is not cut off where its card meets the floor.
      bloom: { ...preset.MUZZLE_FLASH, maxParticles: 60, size: 1, lifetime: .16, speed: 0, sizeOverLife: [.75, 1.1], opacityOverLife: [.8, 0], intensity: 1.15, depthTest: false, renderOrder: 9 },
      flash: { ...preset.MUZZLE_FLASH, maxParticles: 120, size: [.6, 1.05], lifetime: [.07, .14], speed: [.6, 2.4], intensity: 1.7, renderOrder: 8 },
      // The kit stretches by the share of motion across the screen, from 0 to 1, not by metres a second.
      spark: { ...preset.BULLET_IMPACT, maxParticles: 460, size: [.06, .11], lifetime: [.18, .44], speed: [3.5, 8.5], gravity: [0, -13, 0],
        stretchBySpeed: { factor: 4, maxStretch: 5 }, appearance: 'circular', blending: 'normal', intensity: 1.15, opacityOverLife: [2.4, 0], renderOrder: 8 },
      ray: { ...preset.LIGHT_ARROW_IMPACT, maxParticles: 260, size: [.07, .13], lifetime: [.16, .36], speed: [4.5, 9.5], drag: 5,
        stretchBySpeed: { factor: 5.5, maxStretch: 6.5 }, appearance: 'circular', blending: 'normal', intensity: 1.15, opacityOverLife: [2.2, 0], renderOrder: 8 },
      mote: { ...preset.LIGHT_ARROW_MOTES, maxParticles: 460, size: [.14, .27], lifetime: [.4, .95], speed: [.4, 1.5], gravity: [0, .7, 0],
        turbulence: { intensity: 2.6, frequency: 1.3, speed: 1.6 }, emitterShape: 'sphere', emitterRadius: [.05, .35], startPositionAsDirection: true,
        blending: 'normal', intensity: 1.35, opacityOverLife: [2.6, 0], renderOrder: 8 },
      // Solid little stones and ice, shaded like the world they come out of. They shrink away instead of fading.
      rock: { maxParticles: 170, geometry: this.rockShape, material: new THREE.MeshLambertMaterial({ flatShading: true }),
        size: [.13, .3], lifetime: [.45, .9], speed: [3, 6.4], gravity: [0, -15, 0], drag: .4,
        direction: [[-1, 1], [.7, 1.8], [-1, 1]], colorStart: ROCK, sizeOverLife: [1, .3], opacityOverLife: [1, 1] },
      shard: { maxParticles: 150, geometry: this.shardShape, material: new THREE.MeshLambertMaterial({ flatShading: true, emissive: 0x2c5c78 }),
        size: [.22, .46], lifetime: [.4, .85], speed: [3, 6], gravity: [0, -12, 0], drag: .8,
        direction: [[-1, 1], [.5, 1.7], [-1, 1]], colorStart: ICE, sizeOverLife: [1, .2], opacityOverLife: [1, 1] },
    } satisfies Record<Batch, ParticleConfig> })
    this.group.add(this.director.container)
  }

  /** Only the renderer and the hall preview know about equipped effects. */
  equip(kill?: Reward, aura?: Reward) {
    this.finishers?.dispose()
    this.finishers = kill || aura ? new Finishers(this, kill, aura) : undefined
  }
  equipWeapons(hero?:Reward, towers:Partial<Record<TowerKind,Reward>> = {}) {
    this.weapons?.dispose()
    this.weapons = hero || Object.keys(towers).length ? new SkinCombat(this,hero,towers) : undefined
  }
  auraAt(x: number, z: number, visible = true) { this.finishers?.auraAt(x, z, visible) }
  finish(x: number, y: number, z: number, boss = 0) { this.finishers?.finish(x, y, z, boss) }

  // ------------------------------------------------------------------ parts
  /** Plays a batch. A pool that is filling up gives each new effect fewer particles instead of cutting old ones short. */
  play(name: Batch, options: PlayOptions & { count: number }) {
    const system = this.director.systems.get(name)!
    let n = options.count
    if (this.reduced) {
      if (name !== 'dust' && name !== 'smoke' && name !== 'rock' && name !== 'shard') return
      n /= 3
    }
    const room = 1 - system.activeCount / system.capacity
    n = Math.ceil(n * Math.min(1, .3 + 1.4 * room))
    this.director.play(name, { ...options, count: n })
  }
  /** The same hue, richer, with `light` of its lightness. */
  private deep(color: string, light: number) {
    this.mix.set(color).getHSL(this.hsl)
    return '#' + this.mix.setHSL(this.hsl.h, Math.min(1, this.hsl.s * 1.2 + .1), this.hsl.l * light).getHexString()
  }
  /** Whole particles from a rate a second, kept between frames for each source. */
  private due(key: string, rate: number, dt: number) {
    const sum = (this.carry.get(key) ?? 0) + rate * dt, whole = Math.floor(sum)
    this.carry.set(key, sum - whole)
    return whole
  }
  after(delay: number, run: () => void) { this.later.push({ t: delay, run }) }
  /** One soft bloom of light. */
  glow(x: number, y: number, z: number, size: number, color: string, life = .16) {
    this.play('bloom', { position: [x, y, z], count: 1, size, lifetime: life, colorStart: color, colorEnd: color })
  }

  // ------------------------------------------------------------------ recipes
  /** A gun going off: light and sparks out of the barrel, smoke rolling after them. */
  muzzle(from: Spot, to: Spot, power: number, smoke = true) {
    const position = this.v.set(from.x, from.y, from.z)
    const direction = this.d.set(to.x - from.x, Math.max(.35, to.y - from.y + 1), to.z - from.z).normalize()
    position.addScaledVector(direction, .35 * power)
    this.play('flash', { position, direction, spread: .25, count: 5, scale: power, speed: [2, 7] })
    this.play('spark', { position, direction, spread: .4, count: Math.round(7 * power), scale: power, colorStart: ['#fff0b8', '#ffb84a'], colorEnd: '#ff5a1e' })
    if (smoke) this.play('smoke', { position, direction, spread: .5, count: Math.round(5 * power), scale: .85 * power, speed: [1.4, 4] })
  }
  /** An explosion of radius `r`: a flash, a fireball, smoke that rolls up out of it, streaking sparks, dust and stones along the ground. */
  blast(x: number, y: number, z: number, r: number, opts: { big?: boolean; ground?: boolean; tint?: string } = {}) {
    const s = Math.min(3.4, (.62 + r * .34) * (opts.big ? 1.2 : 1)), n = opts.big ? 1.6 : 1, up = y + .55 * s
    // Off the ground it opens upward, or the floor would cut the fireball flat.
    const rolling: Partial<PlayOptions> = opts.ground === false ? {} : { direction: [0, 1, 0], spread: 1.15 }
    this.glow(x, up, z, s * 3.6, opts.tint ?? '#ffa02e', opts.big ? .24 : .17)
    // The smoke rolls out from under the fire as that burns down.
    this.after(.09, () => this.play('smoke', { ...rolling, position: [x, up + .15 * s, z], count: 6 * n, scale: s * 1.1, colorStart: ['#8f867c', '#b0a598'], colorEnd: '#7a7168' }))
    this.play('fire', { ...rolling, position: [x, up, z], count: 12 * n, scale: s })
    this.play('spark', { position: [x, up, z], direction: [0, 1, 0], spread: 1.3, count: 12 * n, scale: Math.min(1.7, s), colorStart: opts.tint ? ['#ffffff', opts.tint] : ['#fff0b0', '#ffb13e'], colorEnd: '#ff4d14' })
    if (opts.ground !== false) {
      this.skirt(x, z, r, Math.round(9 * n))
      this.play('rock', { position: [x, y + .2, z], count: 6 * n, scale: Math.min(1.6, .75 + r * .13), colorStart: ['#6f5c46', '#8a745a', '#57493a'] })
    }
  }
  /** Dust thrown outward along the ground, ending about `r` away. */
  skirt(x: number, z: number, r: number, count: number, color: string | string[] = DUST, end = DUST_END) {
    const s = Math.max(.45, r * .5)
    this.play('dust', { position: [x, .28, z], count, scale: s, size: [.42 / Math.sqrt(s), .82 / Math.sqrt(s)], colorStart: color, colorEnd: end })
  }
  /** The ground breaks: stones jump all over the reach of the blow and dust runs out from it. */
  quake(x: number, z: number, r: number, power = 1) {
    this.skirt(x, z, r, Math.round(16 * power))
    const rings = r > 3 ? 3 : 2
    for (let ring = 0; ring < rings; ring++) this.after(ring * .07, () => {
      const reach = r * (ring + .6) / rings, n = 5 + ring * 3
      for (let i = 0; i < n; i++) {
        const a = (i + ring * .5) / n * Math.PI * 2
        this.play('rock', { position: [x + Math.cos(a) * reach, .1, z + Math.sin(a) * reach], direction: [Math.cos(a) * .35, 1, Math.sin(a) * .35], spread: .3, count: Math.max(1, Math.round(1.4 * power)), scale: .8 + power * .3, speed: [3, 5.6] })
      }
    })
  }
  /** Ice bursts outward: crystals, a rolling cold mist and glints. */
  frost(x: number, y: number, z: number, r: number) {
    const n = Math.round(10 + r * 5)
    this.glow(x, y + .6, z, r * 2, '#9fe2ff', .2)
    this.skirt(x, z, r, Math.round(n * .8), ['#eefaff', '#cdeeff'], '#a9d8f0')
    for (let i = 0; i < n; i++) {
      const a = (i + .5) / n * Math.PI * 2
      this.play('shard', { position: [x + Math.cos(a) * r * .3, y + .25, z + Math.sin(a) * r * .3], direction: [Math.cos(a), .75, Math.sin(a)], spread: .3, count: 1, speed: [r * 1.3, r * 2.3] })
    }
    this.play('mote', { position: [x, y + .5, z], count: n, scale: Math.max(.8, r * .5), size: [.1, .2], colorStart: ['#ffffff', '#a6e6ff'], colorEnd: '#3f9ce0' })
  }
  /** Something frozen or made of ice breaking. */
  shatter(x: number, y: number, z: number, size: number) {
    this.play('shard', { position: [x, y, z], count: Math.round(5 + size * 3), scale: Math.min(1.8, .5 + size * .35) })
    this.play('mote', { position: [x, y, z], count: 5, colorStart: ['#ffffff', '#bfeaff'], colorEnd: '#56aee6' })
  }
  /** A spell landing: a bloom, streaks flying out and motes left hanging in the air. */
  spell(x: number, y: number, z: number, color: string, power = 1) {
    this.glow(x, y, z, 1.5 * power, color)
    this.play('ray', { position: [x, y, z], count: Math.min(26, Math.round(7 * power)), scale: Math.min(2.4, .75 * power), colorStart: ['#ffffff', color], colorEnd: color })
    this.play('mote', { position: [x, y, z], count: Math.round(6 * Math.sqrt(power)), scale: power, size: [.14 / Math.sqrt(power), .26 / Math.sqrt(power)], colorStart: ['#ffffff', color], colorEnd: color })
  }
  /** Steel or an arrow striking: sparks thrown back the way the blow came. */
  strike(x: number, y: number, z: number, fromX: number, fromZ: number, count: number, color = '#ffd98a', power = 1) {
    const dx = fromX - x, dz = fromZ - z, d = Math.hypot(dx, dz) || 1
    this.play('spark', { position: [x, y, z], direction: [dx / d, .8, dz / d], spread: .7, count, scale: power, colorStart: ['#ffffff', color], colorEnd: '#ff8a2e' })
  }
  /** Motes lifting off a disc of ground, for blessings, healing and gold. Round a giant they start outside its `inner` radius, so its body does not hide them, and `lift` makes them bigger and faster. */
  rise(x: number, z: number, r: number, color: string, count: number, inner = 0, lift = 1) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.4, d = inner + (r - inner) * Math.sqrt((i + .5) / count)
      this.play('mote', { position: [x + Math.cos(a) * d, .15, z + Math.sin(a) * d], direction: [0, 1, 0], spread: .2, count: 1, scale: lift, speed: [1.3, 3], colorStart: ['#ffffff', color], colorEnd: color })
    }
  }
  /** Arrows raining on a circle: bright shafts slant down in quick volleys. */
  volley(x: number, z: number, r: number) {
    for (let i = 0; i < 6; i++) this.after(i * .05, () => {
      for (let k = 0; k < 6; k++) {
        const a = (i * 6 + k) * 2.4, d = r * Math.sqrt((i * 6 + k + .5) / 36)
        this.play('spark', { position: [x + Math.cos(a) * d - 1.2, 7.5, z + Math.sin(a) * d - .8], direction: [.16, -1, .11], spread: .02, count: 1, size: .13, speed: [17, 19], lifetime: [.34, .4], colorStart: ['#fff6da', '#ffe0a0'], colorEnd: '#e8b04a' })
      }
    })
  }
  /** Fire breath from a mouth or a nozzle, reaching as far as what it burns. Whoever it hits burns in the same moment, so the tongue
   * stands there at once in its whole length, thicker towards its end; what follows from the nozzle only feeds it. */
  jet(from: Spot, to: Spot, count = 18, skin?: Reward, tone?: string) {
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, reach = Math.max(.6, Math.hypot(dx, dy, dz))
    const direction = [dx / reach, dy / reach, dz / reach] as const
    // A flame of its own colour still starts yellow and goes out dark, or it looks like powder.
    const hue = skin ? { colorStart: [skin.colors[2], skin.colors[0]], colorEnd: skin.colors[0] }
      : tone ? { colorStart: ['#' + this.mix.set(tone).lerp(HOT, .5).getHexString(), tone], colorEnd: '#' + this.mix.set(tone).multiplyScalar(.55).getHexString() } : {}
    // As many tufts as it takes for each to touch the next.
    const whole = Math.max(count * .6, Math.min(26, Math.ceil(reach / .24)))
    for (let i = 0; i < whole; i++) {
      const k = (i + .3) / whole, wide = .46 + k * .62
      this.play('flame', { position: [from.x + dx * k, from.y + dy * k, from.z + dz * k], direction, spread: .14, count: 1, size: [wide * .85, wide * 1.2], lifetime: [.2 + k * .1, .3 + k * .12], speed: [reach * .5, reach], ...hue })
    }
    const position = [from.x, from.y, from.z] as const
    for (let i = 0; i < 2; i++) this.after(.03 + i * .05, () => {
      this.play('flame', { position, direction, spread: .1, count: Math.ceil(count * .3), size: [.42, .66], lifetime: [.15, .21], speed: [reach * 4.4, reach * 5.6], ...hue })
      this.play('mote', { position: [from.x + dx * .6, from.y + dy * .6, from.z + dz * .6], direction, spread: .3, count: 1, speed: [reach * .8, reach * 1.8], size: [.08, .15], colorStart: ['#fff0a0', tone ?? '#ffa63a'], colorEnd: tone ?? '#ff4a14' })
    })
  }
  /** Flames licking up over a disc of ground. */
  blaze(x: number, z: number, r: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, d = r * Math.sqrt(Math.random())
      this.play('flame', { position: [x + Math.cos(a) * d, .3, z + Math.sin(a) * d], count: 1, scale: 1.25 })
    }
  }
  /** A steady source, such as a burning field: `rate` particles a second spread over a disc. */
  field(key: string, x: number, z: number, r: number, kind: 'fire' | string, rate: number, dt: number) {
    const n = this.due(key, rate, dt)
    if (!n) return
    if (kind === 'fire') this.blaze(x, z, r, n)
    else for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = r * Math.sqrt(Math.random())
      this.play('mote', { position: [x + Math.cos(a) * d, .2, z + Math.sin(a) * d], direction: [0, 1, 0], spread: .3, count: 1, speed: [.5, 1.4], colorStart: ['#ffffff', kind], colorEnd: kind })
    }
  }

  // ------------------------------------------------------------------ ribbons
  private ribbon(segments: number, look: TrailLook) {
    let trail = this.spare[segments].pop()
    if (!trail) {
      trail = new A3GameTrailRibbon({ segments })
      trail.object3D.renderOrder = 7
      this.group.add(trail.object3D)
    }
    trail.width = look.width
    trail.color.set(look.color)
    trail.endColor.set(look.end)
    trail.material.opacity = look.opacity
    trail.material.blending = look.solid ? THREE.NormalBlending : THREE.AdditiveBlending
    trail.object3D.visible = false // Until it has somewhere to go.
    return trail
  }
  private drop(r: Ribbon) {
    r.trail.object3D.visible = false
    this.spare[r.trail.segments].push(r.trail)
  }
  /** Draws a shot's ribbon on to its new place, with the smoke, fire or motes it sheds. Call it every frame. */
  shot(id: number | string, style: string, at: THREE.Vector3, tint: string | null, dt: number, skin?: Reward, tone?: string) {
    if (dt > 0) {
      if (style === 'rocket') {
        const n = this.due('rocket', 42, dt)
        if (n) this.play('smoke', { position: at, count: n, scale: .62, speed: [.1, .5], colorStart: ['#efe9df', '#cfc7bb'] })
      } else if (style === 'cannon') {
        const n = this.due('cannon', 16, dt)
        if (n) this.play('smoke', { position: at, count: n, scale: .42, speed: [.1, .4] })
      } else if (style === 'dragon' || style === 'meteor') {
        const big = style === 'meteor'
        const n = this.due(style, big ? 90 : 46, dt)
        if (n) this.play('flame', { position: at, count: n, scale: big ? 2.3 : 1.1, speed: [.1, .8] })
        const m = this.due(style + '-ember', big ? 40 : 16, dt)
        if (m) this.play('mote', { position: at, count: m, scale: big ? 1.6 : 1, size: [.08, .15], colorStart: ['#fff0a0', '#ffa63a'], colorEnd: '#ff4a14' })
      } else if (tint || style === 'magic' || style === 'hero' || style === 'boneBolt') {
        const n = this.due(style, 34, dt), color = tint ?? tone ?? TRAILS[style].end
        if (n) this.play('mote', { position: at, count: n, size: [.1, .2], speed: [.1, .7], colorStart: ['#ffffff', color], colorEnd: color })
      }
    }
    if (this.reduced) return
    let r = this.trails.get(id)
    if (!r) {
      let look = TRAILS[style]
      if (skin) look = {
        color:style === 'element' && tint ? tint : skin.colors[2], end:skin.colors[0],
        width:Math.max(.24,(look?.width ?? .18) * 1.2), opacity:.92,
      }
      // A specialised tower leaves its own colour behind.
      else if (tone && look) look = { color: tone, end: this.deep(tone, .72), width: look.width * 1.2, opacity: Math.max(.78, look.opacity), solid: true }
      if (!look && !tint) return
      const slim = style === 'arrow' || style === 'elfArrow'
      // Leave the two wingtip slots available even during a volley. Flocks share a much smaller allowance.
      const limit = style === 'wingtip' ? MAX_TRAILS + 2 : style === 'slipstream' ? 6 : slim ? ARROW_TRAILS : MAX_TRAILS
      if (this.trails.size >= limit) return
      const trail = this.ribbon(SHORT, look ?? { color: tint!, end: this.deep(tint!, .72), width: style === 'power' ? .16 : .38, opacity: .85, solid: true })
      trail.reset(at)
      r = { trail, opacity: trail.material.opacity, at: at.clone(), ending: 0, clock: 0 }
      this.trails.set(id, r)
      return
    }
    // Shots move in engine beats: between two of them the ribbon has nothing new to show.
    if (r.at.distanceToSquared(at) < 1e-6) return
    r.at.copy(at)
    r.trail.push(at, this.camera)
    r.trail.object3D.visible = true
  }
  /** The shot has landed: its ribbon runs on into the point of impact and is gone. */
  landed(id: number | string) {
    const r = this.trails.get(id)
    if (!r) return
    this.trails.delete(id)
    this.fading.push(r)
  }
  /** A ribbon of light that runs once along a path, given from 0 to 1. It swells and thins out as it goes, and may shed glitter. */
  streak(color: string, end: string, width: number, dur: number, path: (k: number, out: THREE.Vector3) => void, glitter = false) {
    if (this.reduced) return
    if (this.swirls.length >= 20) this.drop(this.swirls.shift()!)
    const trail = this.ribbon(LONG, { color, end, width, opacity: .8 }), at = new THREE.Vector3()
    path(0, at)
    trail.reset(at)
    this.swirls.push({ trail, opacity: .8, at, ending: 0, clock: 0, t: 0, dur, path, width, glitter })
  }
  /** The bright arc a blade leaves, swung round (x, z) through `arc` radians about `heading`. */
  slash(x: number, y: number, z: number, r: number, heading: number, arc: number, color: string, end: string, dur = .18) {
    this.streak(color, end, Math.min(.5, r * .26), dur, (k, out) => {
      const a = heading + arc * (k - .5)
      out.set(x + Math.sin(a) * r, y + Math.sin(k * Math.PI) * .12, z + Math.cos(a) * r)
    })
  }
  /** Two ribbons winding up round something, from its foot to `height`. */
  coil(x: number, z: number, r: number, height: number, color: string, end: string, dur = .75, turns = 1.4, width = .17) {
    for (const half of [0, Math.PI]) this.streak(color, end, width, dur, (k, out) => {
      const a = half + k * turns * Math.PI * 2, reach = r * (1 - k * .25)
      out.set(x + Math.cos(a) * reach, .15 + height * k * k * .5 + height * k * .5, z + Math.sin(a) * reach)
    }, true)
  }

  // ------------------------------------------------------------------ frame
  private follow(s: Swirl, dt: number) {
    const from = s.t
    s.t += dt
    // Several points a frame, so that a fast arc stays round.
    const steps = Math.max(1, Math.min(LONG, Math.ceil((Math.min(s.t, s.dur) - from) / s.dur * LONG)))
    const k = Math.min(1, s.t / s.dur)
    s.trail.width = s.width * Math.min(1, k * 6 + .3, (1 - k) * 3 + (s.glitter ? .06 : .4))
    for (let i = 1; i <= steps; i++) {
      s.path(Math.min(1, (from + dt * i / steps) / s.dur), s.at)
      s.trail.push(s.at, this.camera)
    }
    s.trail.object3D.visible = true
    if (s.glitter) this.play('mote', { position: s.at, count: 1, size: [s.width * 1.1, s.width * 1.7], speed: [.1, .5], lifetime: [.25, .5], colorStart: ['#ffffff', s.trail.color], colorEnd: s.trail.endColor })
  }
  /** Draws a finished ribbon in to its end. True once nothing is left. */
  private wane(r: Ribbon, dt: number, life: number) {
    r.ending += dt
    if (r.ending >= life) return true
    r.trail.material.opacity = r.opacity * (1 - r.ending / life)
    for (r.clock += dt; r.clock >= BEAT; r.clock -= BEAT) r.trail.push(r.at, this.camera)
    return false
  }
  update(dt: number, camera: THREE.Camera) {
    this.camera = camera
    this.power.update(dt)
    this.weapons?.update(dt,camera)
    this.finishers?.update(dt, camera)
    if (dt > 0) {
      for (let i = 0; i < this.later.length; i++) {
        const job = this.later[i]
        job.t -= dt
        if (job.t > 0) continue
        this.later.splice(i--, 1)
        job.run()
      }
      for (let i = 0; i < this.fading.length; i++) {
        if (this.wane(this.fading[i], dt, SHORT * BEAT * .7)) this.drop(this.fading.splice(i--, 1)[0])
      }
      for (let i = 0; i < this.swirls.length; i++) {
        const s = this.swirls[i]
        if (s.t < s.dur) this.follow(s, dt)
        else if (this.wane(s, dt, .22)) this.drop(this.swirls.splice(i--, 1)[0])
      }
    }
    this.director.update(dt, camera)
  }

  clear() {
    this.power.clear()
    this.weapons?.clear()
    this.finishers?.clear()
    for (const system of this.director.systems.values()) system.clear()
    for (const r of [...this.trails.values(), ...this.fading, ...this.swirls]) this.drop(r)
    this.trails.clear()
    this.fading.length = this.swirls.length = this.later.length = 0
    this.carry.clear()
  }
  dispose() {
    this.clear()
    this.equip()
    this.equipWeapons()
    this.power.dispose()
    for (const list of Object.values(this.spare)) { for (const trail of list) trail.dispose(); list.length = 0 }
    this.director.dispose()
    this.puff?.dispose()
    this.group.parent?.remove(this.group)
  }
}
