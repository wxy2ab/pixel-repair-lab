// Fire, smoke, sparks and splinters: whatever changes colour, swirls and drifts for as long as it lives. The particles come from
// the GameFactory kit, one draw call for each kind. Marks on the ground, light and bars stay in fx.ts. Nothing in here is ever
// read by the battle.
import * as THREE from 'three'
import { A3GameVfxPreset as P, createVfxDirector, type A3GameParticleSystem, type A3GameVfxDirector, type ParticleConfig, type PlayOptions } from '../../../../.agents/skills/gamefactory-vfx/assets/runtime/vfx-kit.js'
import { rgb } from './fx'
import { clamp } from './rng'

const TAU = Math.PI * 2
const smooth = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u) }

// ---- pictures ------------------------------------------------------------------------------------------------------------

/** Paints a picture texel by texel. `dab` is given a place from -1 to 1 and answers with red, green and how solid it is there. */
function paint(n: number, dab: (x: number, y: number) => readonly [number, number, number]) {
  const data = new Uint8Array(n * n * 4)
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
    const [r, g, a] = dab((i + .5) / n * 2 - 1, (j + .5) / n * 2 - 1)
    data[k] = clamp(r, 0, 1) * 255
    data[k + 1] = data[k + 2] = clamp(g, 0, 1) * 255
    data[k + 3] = clamp(a, 0, 1) * 255
  }
  const t = new THREE.DataTexture(data, n, n)
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}
/** The balls a cloud is made of: place and radius. */
const PUFFS = [[0, -.04, .66], [-.4, -.14, .46], [.42, -.06, .45], [-.16, .34, .48], [.26, .3, .44], [.1, -.4, .44], [-.3, -.42, .36]]
/** The same for a ball of fire. No two of them are alike, or it would look like a flower. */
const FLARES = [[.04, -.02, .64], [-.42, .12, .5], [.2, .44, .42], [.56, -.04, .33], [.3, -.42, .46], [-.24, -.52, .34], [-.3, .58, .26]]
/** How much light from above falls on a lumpy cloud, and how far inside it a place lies. */
function lump(balls: number[][], x: number, y: number) {
  let sum = 0, all = 0, deep = -9
  for (const [cx, cy, r] of balls) {
    const dx = (x - cx) / r, dy = (y - cy) / r, d = Math.hypot(dx, dy)
    deep = Math.max(deep, (1 - d) * r)
    if (d >= 1) continue
    // The balls melt into each other a little, so that there are no hard creases between them.
    const up = Math.sqrt(1 - d * d), w = Math.exp(r * up * 13)
    sum += w * Math.max(0, -.34 * dx + .66 * dy + .5 * up); all += w
  }
  return [all ? sum / all : 0, deep]
}
/** Three flames side by side that lick upwards: from left to right, how far they lean, how high they reach and how wide they are. */
const LICKS = [[-.42, -.16, .1, .33], [.04, .1, .95, .5], [.46, .06, .42, .34]]
/** Fire is painted in bands, as in a cartoon: a yellow heart, orange round it, red at the rim. */
const bands = (heat: number) => .42 * smooth(.16, .27, heat) + .58 * smooth(.48, .62, heat)
/** A plain picture is multiplied with the colour of its particle. For fire, red holds the heat and green the light. */
const PICTURES = {
  /** A puff of smoke or dust, lit from above. */
  cloud: () => paint(96, (x, y) => { const [lit, deep] = lump(PUFFS, x, y), v = .56 + .5 * lit; return [v, v, smooth(-.02, .12, deep)] }),
  /** A ball of fire. */
  blaze: () => paint(96, (x, y) => { const [lit, deep] = lump(FLARES, x, y); return [bands(deep * 1.1 + .5 * (1 - (x * x + y * y) * 1.15) + .1 * lit - .14), .5 + .5 * lit, smooth(-.02, .07, deep)] }),
  /** A little fire whose flames lick upwards. Its foot fades away, so that it grows out of whatever it burns on. */
  tongue: () => paint(128, (x, y) => {
    let deep = -9
    for (const [cx, lean, top, w] of LICKS) {
      const t = (y + .98) / (top + .98), side = Math.abs(x - cx - lean * t * t - .07 * Math.sin(t * 5 + cx * 9))
      if (t > 0 && t < 1) deep = Math.max(deep, w * Math.min(1, .55 + t * 1.6) * (1 - t) ** .72 - side)
    }
    return [bands(deep * 2.4 + .24 * (1 - (y + 1) / 2)), .92, smooth(-.01, .05, deep) * smooth(-1, -.6, y)]
  }),
  /** A star with four points. */
  star: () => paint(64, (x, y) => { const s = Math.abs(x) ** .66 + Math.abs(y) ** .66; return [1, 1, Math.max(smooth(1, .7, s), .5 * Math.max(0, 1 - Math.hypot(x, y) * 1.4) ** 2)] }),
}

// ---- colours -------------------------------------------------------------------------------------------------------------

const hues = (...list: string[]) => list.map(c => new THREE.Color(c))
/** What a blast is made of: its colours when it bursts, when it cools, those of its smoke, and that of its light on the ground. */
export interface Tone { hot: THREE.Color[]; cool: THREE.Color[]; smoke: THREE.Color[]; ash: THREE.Color[]; glow: readonly number[] }
const SMOKE = hues('#6b5452', '#59494f', '#7a6460'), ASH = hues('#7d7680', '#8b858f')
const tone = (glow: string, hot: string[], cool: string[], smoke = SMOKE, ash = ASH): Tone => ({ hot: hues(...hot), cool: hues(...cool), smoke, ash, glow: rgb(glow) })
export const TONES = {
  fire: tone('#ffae3b', ['#ffd84f', '#ffae2e', '#ff8a1f'], ['#e23b10', '#b3260f']),
  /** What the horde throws burns redder than what the defenders do. */
  wrath: tone('#ff6a3a', ['#ffc040', '#ff7f2a', '#ff5a2c'], ['#c2200f', '#8c1512']),
  core: tone('#55d2ff', ['#c8fbff', '#62e2ff', '#38b4ff'], ['#2a6df0', '#3b4fe0'], hues('#4c6f9e', '#5a86b4'), hues('#8fb4d6')),
  arcane: tone('#a95cff', ['#efc4ff', '#bb6bff', '#9a45ff'], ['#5f20dd', '#7a1fc4'], hues('#5d4884', '#6d5595'), hues('#9d8bbf')),
  holy: tone('#ffd866', ['#fff7c4', '#ffe06a', '#ffc638'], ['#f08c1c', '#e9a83a'], hues('#c9a75e'), hues('#e6d3a2')),
  ice: tone('#8fe2ff', ['#f4feff', '#b2f0ff', '#79d6ff'], ['#3f97ea', '#5fb4f4'], hues('#bfe3f7', '#d8f1ff'), hues('#e9f8ff')),
  mint: tone('#7dffd8', ['#e4fff6', '#8dffd6', '#5cf0c0'], ['#1fb090', '#2ea6b8'], hues('#5e8f86'), hues('#a6d8cc')),
}
const plain = new Map<readonly number[], Tone>()
/** Something in a single colour, as `rgb` gives it: stone, wood, the dirt of this land. */
export function stuff(c: readonly number[]) {
  let t = plain.get(c)
  if (!t) { const h = [new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace)]; plain.set(c, t = { hot: h, cool: h, smoke: h, ash: h, glow: c }) }
  return t
}

// ---- the kinds of particles ------------------------------------------------------------------------------------------------

/** Little bodies with facets that shine in their own colour, whatever the light. */
function facets(g: THREE.BufferGeometry, from: number, to: number) {
  const p = g.index ? g.toNonIndexed() : g, n = p.attributes.position.count, tint = new Float32Array(n * 3), at = new THREE.Vector3()
  p.computeVertexNormals()
  for (let i = 0; i < n; i++) { at.fromBufferAttribute(p.attributes.normal, i); tint.fill(from + (to - from) * clamp(.5 + at.y * .42 - at.x * .3, 0, 1), i * 3, i * 3 + 3) }
  p.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  return p
}
/** One metre is one unit. `size` is the full width of a particle. */
function kinds(picture: Record<keyof typeof PICTURES, THREE.Texture>) {
  const upright = { rotation: [-.42, .42], rotationSpeed: [-.5, .5] } as const, anyway = { rotation: [0, TAU], rotationSpeed: [-1.2, 1.2] } as const, solid = { appearance: 'default', blending: 'normal' } as const
  const glow = () => new THREE.MeshBasicMaterial({ vertexColors: true })
  /** To all sides, but never deep into the ground, which would cut them off. */
  const OVER = { startPositionAsDirection: false, direction: [[-1, 1], [-.08, .72], [-1, 1]] } as const
  return {
    dust: {
      ...P.IMPACT_DUST, ...upright, ...solid, map: picture.cloud, maxParticles: 360, lifetime: [.6, 1.15], size: [.9, 1.6], sizeOverLife: [.6, 1.7], opacityOverLife: [.9, 0],
      speed: [1, 3], drag: 3, gravity: [0, .3, 0], turbulence: { intensity: .8, frequency: .7, speed: .7 }, intensity: 1.2, renderOrder: 5,
    },
    smoke: {
      ...P.SMOKE_PLUME, ...upright, ...solid, map: picture.cloud, maxParticles: 560, lifetime: [.75, 1.4], size: [.9, 1.5], sizeOverLife: [.7, 1.6], opacityOverLife: [.72, 0],
      speed: [.5, 1.6], direction: [[-1, 1], [.2, 1], [-1, 1]], drag: 1.7, gravity: [0, 2.1, 0], turbulence: { intensity: 1.1, frequency: .55, speed: .8 }, intensity: 1.15, emissionOverTime: 0, renderOrder: 5.1,
    },
    fire: {
      ...P.EXPLOSION, ...anyway, ...solid, map: picture.blaze, maxParticles: 420, lifetime: [.24, .5], size: [.9, 1.5], sizeOverLife: [.7, 1.2], opacityOverLife: [1.7, 0],
      ...OVER, speed: [2, 5], drag: 4.2, gravity: [0, 3, 0], intensity: 1.2, renderOrder: 6.5,
    },
    flame: {
      ...P.FIRE_PLUME, ...solid, map: picture.tongue, rotation: [-.16, .16], rotationSpeed: [-.5, .5], maxParticles: 460, lifetime: [.35, .7], size: [1.1, 1.8], sizeOverLife: [1, .4], opacityOverLife: [1.7, 0],
      speed: [.8, 1.9], direction: [[-.16, .16], [.8, 1], [-.16, .16]], gravity: [0, 2.4, 0], drag: .8, turbulence: { intensity: 1.5, frequency: .9, speed: 1.6 }, intensity: 1.2,
      emitterShape: 'point', emissionOverTime: 0, renderOrder: 6.4,
    },
    jet: {
      ...P.BOOST_FLAME, ...anyway, ...solid, map: picture.blaze, maxParticles: 640, lifetime: [.34, .52], size: [.7, 1.1], sizeOverLife: [.35, 1.7], opacityOverLife: [1.5, 0],
      speed: [9, 14], drag: 1.1, gravity: [0, 2, 0], turbulence: { intensity: 4, frequency: .6, speed: 2 }, intensity: 1.2, emissionOverTime: 0, renderOrder: 6.6,
    },
    spark: {
      ...P.SCRAPE_SPARK, blending: 'normal', appearance: 'circular', maxParticles: 640, lifetime: [.28, .6], size: [.12, .2], sizeOverLife: [1, .3], opacityOverLife: [1.8, 0],
      speed: [5, 11], drag: .7, gravity: [0, -16, 0], stretchBySpeed: { factor: .55, maxStretch: 7 }, intensity: 1.6, emissionOverTime: 0, renderOrder: 7.5,
    },
    ember: {
      ...P.LIGHT_ARROW_MOTES, blending: 'normal', appearance: 'circular', maxParticles: 320, lifetime: [.8, 1.7], size: [.13, .24], sizeOverLife: [1, .25], opacityOverLife: [1.8, 0],
      speed: [1, 3], direction: [[-1, 1], [.3, 1.4], [-1, 1]], gravity: [0, 1.3, 0], drag: 1.3, turbulence: { intensity: 5, frequency: .8, speed: 1.2 }, intensity: 1.6, emissionOverTime: 0, renderOrder: 7.4,
    },
    mote: {
      ...P.LIGHT_ARROW_IMPACT, blending: 'normal', maxParticles: 520, lifetime: [.45, .95], size: [.5, .9], sizeOverLife: [1.1, .2], opacityOverLife: [1.9, 0], renderMode: 'billboard', stretchBySpeed: null,
      ...OVER, speed: [1.5, 4], drag: 3, turbulence: { intensity: 3, frequency: .9, speed: 1.4 }, emitterRadius: [0, .2], intensity: 1.5, renderOrder: 7.6,
    },
    glint: {
      ...P.PICKUP_SPARKLE, blending: 'normal', appearance: 'default', map: picture.star, maxParticles: 260, lifetime: [.5, 1.1], size: [.7, 1.25], sizeOverLife: [1, .2], opacityOverLife: [1.8, 0],
      speed: [2.5, 5.5], direction: [[-.6, .6], [.7, 1], [-.6, .6]], gravity: [0, -5, 0], drag: .9, emitterShape: 'point', rotation: [-.3, .3], rotationSpeed: [-1.6, 1.6], intensity: 1.5, renderOrder: 7.7,
    },
    flash: {
      ...P.MUZZLE_FLASH, maxParticles: 60, lifetime: [.1, .14], size: [1, 1], sizeOverLife: [.8, 1.15], opacityOverLife: [.8, 0], speed: [0, 0], intensity: 1.1, renderOrder: 7.8,
    },
    ring: {
      ...P.SHOCK_RING, blending: 'normal', maxParticles: 20, lifetime: [.24, .3], size: [1, 1], sizeOverLife: [.25, 1.5], opacityOverLife: [.9, 0], intensity: 1.3, renderOrder: 7.2,
    },
    // Real little stones, lit like everything else on the field.
    chunk: {
      renderMode: 'mesh', geometry: new THREE.IcosahedronGeometry(.5, 0).scale(1, .82, .7), material: new THREE.MeshLambertMaterial(), maxParticles: 220, lifetime: [.7, 1.15], size: [.25, .55], sizeOverLife: [1, .6],
      opacityOverLife: [1, 1], speed: [4, 10], gravity: [0, -20, 0], drag: .25,
    },
    /** Splinters of ice and of magic. */
    shard: {
      renderMode: 'mesh', geometry: facets(new THREE.OctahedronGeometry(.5, 0).scale(.46, 1, .46), .72, 1.35), material: glow(), maxParticles: 200, lifetime: [.55, 1.05], size: [.5, 1], sizeOverLife: [1, .15],
      opacityOverLife: [1, 1], speed: [4, 9], gravity: [0, -15, 0], drag: .6, orientToDirection: true,
    },
    /** Crystals that shoot out of the ground and melt away. They point where they are sent, but hardly move. */
    spike: {
      renderMode: 'mesh', geometry: facets(new THREE.ConeGeometry(.22, 1.4, 5).translate(0, .55, 0), .7, 1.25), material: glow(), maxParticles: 120, lifetime: [.7, 1.2], size: [.7, 1.4], sizeOverLife: [1.1, .1],
      opacityOverLife: [1, 1], speed: [.02, .02], gravity: [0, 0, 0], drag: 0, orientToDirection: true,
    },
  } satisfies Record<string, ParticleConfig>
}
export type Kind = keyof ReturnType<typeof kinds>
/** How particles leave: `direction` and how much each of them strays from it, `speed`, `size` and `lifetime` from and to. */
export type Spray = Omit<PlayOptions, 'position' | 'count'>
/** Kinds whose sprites are as large as a man: the ground would cut them in half. */
const BULKY: readonly Kind[] = ['dust', 'smoke', 'fire', 'flame', 'jet', 'flash', 'mote', 'ring']
const BURNING: readonly Kind[] = ['fire', 'flame', 'jet']
const PLACED = 'gl_Position = projectionMatrix * viewPosition;', COLOURED = 'gl_FragColor = vec4(vColor * sampled.rgb * uIntensity, alpha);'
/** Lets a cloud rest on the ground, as the sprites in fx.ts do: in depth alone, its lower edge comes forward along the ground. */
const RESTING = `${PLACED}
  vec3 up = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);
  vec4 fore = projectionMatrix * vec4(viewPosition.xy, min(viewPosition.z + max(0.0, -corner.y) * up.y / max(up.z, 0.3), -0.5), 1.0);
  gl_Position.z = fore.z / fore.w * gl_Position.w;`
/** Towards the heart of a flame the colour moves on, towards its rim it is deeper: yellow, orange and red, or cyan, blue and deep blue. */
const HEATED = 'gl_FragColor = vec4(pow(max(vColor, vec3(0.001)), mix(vec3(1.8, 2.1, 2.0), vec3(0.8, 0.5, 0.8), sampled.r)) * (0.66 + 0.38 * sampled.g) * uIntensity, alpha);'

/** On a slow frame old particles are aged first, so that a flash is on the screen for at least one picture. */
const FRESH = .034

export class Vfx {
  readonly group: THREE.Object3D
  /** Share of the particles to spawn; slow machines get fewer. */
  thrift = 1
  /** For players who have asked their system for less motion: no flashes, and only a third of everything else. */
  calm = false
  /** Whether a place is in the picture. Nothing is wasted on the rest of the field. */
  sees: (x: number, y: number, z: number, r: number) => boolean = () => true
  private pictures: Record<keyof typeof PICTURES, THREE.Texture>
  private kit: A3GameVfxDirector
  private systems: A3GameParticleSystem[]
  private rehearsing = false

  constructor() {
    this.pictures = { cloud: PICTURES.cloud(), blaze: PICTURES.blaze(), tongue: PICTURES.tongue(), star: PICTURES.star() }
    this.kit = createVfxDirector({ presets: kinds(this.pictures) })
    this.systems = [...this.kit.systems.values()]
    for (const s of this.systems) s.object3D.visible = false
    for (const k of BULKY) this.adapt(k, 'vertexShader', PLACED, RESTING)
    for (const k of BURNING) this.adapt(k, 'fragmentShader', COLOURED, HEATED)
    this.group = this.kit.container
  }

  private adapt(kind: Kind, part: 'vertexShader' | 'fragmentShader', from: string, to: string) {
    const m = this.kit.get(kind)!.material as THREE.ShaderMaterial, shader = m[part].replace(from, to)
    if (shader === m[part]) throw new Error('The particle shader of the GameFactory kit has changed')
    m[part] = shader
  }

  /**
   * Hands the pictures to the graphics card and gives every kind a part in the next picture, too small to be seen. Otherwise the
   * first blast of a battle would wait for its shaders, which takes a whole second on a computer without a graphics card.
   */
  warm(renderer: THREE.WebGLRenderer, camera: THREE.Camera) {
    for (const t of Object.values(this.pictures)) renderer.initTexture(t)
    for (const k of this.kit.systems.keys()) this.kit.play(k, { position: [0, 0, 0], count: 1, size: .001 })
    this.advance(.001, camera)
    this.rehearsing = true
  }
  /** Call this once a picture is drawn: the rehearsal ends with the first one. */
  drawn() { if (this.rehearsing) this.clear() }
  /** Throws `n` particles of a kind into the air, in the colours of `t`. */
  spray(kind: Kind, n: number, x: number, y: number, z: number, t: Tone, o: Spray = {}) {
    const count = Math.floor(n * this.thrift * (this.calm ? .35 : 1) + Math.random()), murky = kind === 'smoke' || kind === 'dust'
    if (count > 0 && this.sees(x, y, z, 5)) this.kit.play(kind, { colorStart: murky ? t.smoke : t.hot, colorEnd: murky ? t.ash : t.cool, ...o, position: [x, y, z], count })
  }
  /** A burst of light, `w` metres across. */
  flash(x: number, y: number, z: number, w: number, t: Tone) { if (!this.calm && this.sees(x, y, z, w)) this.kit.play('flash', { position: [x, y, z], count: 1, size: w, colorStart: t.hot, colorEnd: t.cool }) }
  /** A ring that faces the player, for what happens in the air. */
  ring(x: number, y: number, z: number, w: number, t: Tone) { if (!this.calm && this.sees(x, y, z, w)) this.kit.play('ring', { position: [x, y, z], count: 1, size: w, colorStart: t.hot, colorEnd: t.cool }) }

  /** A ball of fire, or of anything else that bursts, of radius `r`. `k` is how much of it there is. */
  blast(x: number, y: number, z: number, r: number, t: Tone, k = 1) {
    const s = Math.sqrt(r)
    this.flash(x, y + r * .25, z, r * 3, t)
    this.spray('fire', (5 + r * 3.4) * k, x, y + r * .16, z, t, { scale: r * .52, speed: [1.6, 6.6], lifetime: [.24 + s * .05, .36 + s * .1] })
    this.spray('smoke', (3 + r * 2) * k, x, y + r * .25, z, t, { size: [r * .55, r * .95], speed: [r * .5, r * 1.4], lifetime: [.6 + s * .1, .85 + s * .3] })
    this.spray('spark', (5 + r * 4) * k, x, y + .2, z, t, { direction: [0, .75, 0], spread: 1.1, speed: [4 + r, 8 + r * 1.8] })
    this.spray('ember', (1 + r * 2) * k, x, y + r * .3, z, t, { speed: [r * .6, r * 1.6] })
  }
  /** Dust that rolls outwards along the ground from a ring of radius `r`. */
  roll(n: number, x: number, z: number, r: number, speed: number, size: number, t: Tone) {
    for (let i = 0; i < n; i++) {
      const a = (i + Math.random() * 1.4) / n * TAU, s = Math.sin(a), c = Math.cos(a), d = r * (.5 + Math.random() * .7), k = .6 + Math.random() * .8
      this.spray('dust', 1, x + s * d, size * .3, z + c * d, t, { direction: [s, .1 + Math.random() * .2, c], spread: .2, speed: [speed * .55, speed * 1.25], size: size * k })
    }
  }
  /** Something keeps burning on a round patch: `heat` from 0 to 1 for its flames, `soot` for its smoke. */
  burn(x: number, y: number, z: number, r: number, dt: number, heat: number, soot = heat, t: Tone = TONES.fire) {
    const spot = () => { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r; return [x + Math.sin(a) * d, z + Math.cos(a) * d] as const }
    for (let n = dt * heat * (6 + r * r * 5) + Math.random(); n >= 1; n--) { const [px, pz] = spot(); this.spray('flame', 1, px, y + .4, pz, t, { scale: .6 + heat * .4 }) }
    if (Math.random() < dt * heat * (2 + r * 2)) { const [px, pz] = spot(); this.spray('ember', 1, px, y + .5, pz, t, { speed: [1.5, 3] }) }
    if (Math.random() < dt * soot * (2 + r * 3)) { const [px, pz] = spot(); this.spray('smoke', 1, px, y + .9, pz, t, { size: [.6 + r * .1, 1 + r * .2], speed: [.6, 1.4], direction: [0, 1, 0] }) }
  }

  /** Moves everything on by `dt` seconds of the battle. Call `age` before the effects of a frame are played and `frame` afterwards. */
  age(dt: number, camera: THREE.Camera) { if (dt > FRESH) this.advance(dt - FRESH, camera) }
  frame(dt: number, camera: THREE.Camera) { if (dt > 0) this.advance(Math.min(dt, FRESH), camera) }
  private advance(dt: number, camera: THREE.Camera) {
    // A kind of which nothing is left costs neither a draw call nor an upload.
    for (const s of this.systems) if (s.object3D.visible = s.activeCount > 0) s.update(dt, camera)
  }
  get count() { return this.systems.reduce((n, s) => n + s.activeCount, 0) }
  clear() { this.rehearsing = false; for (const s of this.systems) { s.clear(); s.object3D.visible = false } }
  dispose() { this.kit.dispose(); for (const t of Object.values(this.pictures)) t.dispose() }
}
