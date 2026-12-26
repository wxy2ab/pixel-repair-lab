// Everything on the star chart that is a picture: clouds, stars, worlds, the ways between them, and around these the ships and
// buildings of each race, which are the real models of the game. All of it moves in the shaders, so a frame costs little.
import * as THREE from 'three'
import { Bloom, SHINING } from '../../../src/web/minigames/star-claw/bloom'
import { seeded } from '../../../src/web/minigames/star-claw/dice'
import { buildPaint, Kit, life, mood, type Life, type Part } from '../../../src/web/minigames/star-claw/kit'
import { librariesOf } from '../../../src/web/minigames/star-claw/models'
import type { Theme } from '../../../src/web/minigames/star-claw/terrain'
import type { RaceId } from '../../../src/web/minigames/star-claw/types'
import { FOV, LINKS, REGIONS, STOPS, waysOf, type At, type Dot } from './chart'
import type { Levels } from './journey'
import type { Sight } from './sight'
import { CHAPTERS, type ChapterId } from './stories'

const SUN = new THREE.Vector3(-.52, .62, .58).normalize()
const THEMES: readonly Theme[] = ['rift', 'reef', 'dune', 'ice', 'grove', 'port']
/** Deep, middle and bright parts of a world, and what glows on it. */
const LOOKS: Record<Theme, readonly [string, string, string, string]> = {
  rift: ['#241c38', '#574a80', '#9a89b8', '#ff8f52'], reef: ['#0c3350', '#1c6076', '#a7c4ac', '#86dfd4'], dune: ['#583a3c', '#a3745a', '#dbb78c', '#b594dc'],
  ice: ['#2a5280', '#86abc9', '#eaf4fc', '#8fdcff'], grove: ['#28323a', '#5a6246', '#9a9468', '#d9a3bd'], port: ['#141a28', '#465064', '#8995a8', '#ffc873'],
}
interface Tone { /** Army colour and lamps of its buildings, the ways when they are lit, clouds, rock. */ team: string; lamp: string; way: string; cloud: string; rock: string; /** How much of their own colour the models keep. */ keep: number }
const TONES: Record<ChapterId, Tone> = {
  training: { team: '#4c86bf', lamp: '#a8dcff', way: '#8fc9e8', cloud: '#1c3a55', rock: '#454d63', keep: .85 }, human: { team: '#3a7fd0', lamp: '#9fdcff', way: '#6fb7ff', cloud: '#123c78', rock: '#3d4760', keep: 1 },
  swarm: { team: '#9a7a52', lamp: '#d8c08a', way: '#c9ae82', cloud: '#40304a', rock: '#4a3d4c', keep: .9 }, radiant: { team: '#d59d3c', lamp: '#ffe08a', way: '#ffd070', cloud: '#5a4012', rock: '#5c5048', keep: 1 },
  dark: { team: '#6e2a26', lamp: '#f0745c', way: '#d9604c', cloud: '#451518', rock: '#2e2a33', keep: .9 }, meteor: { team: '#7263c4', lamp: '#c5b8ff', way: '#a99aff', cloud: '#33277c', rock: '#3a3560', keep: .52 },
}
const NOISE = /* glsl */`
  float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.);
    return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y), mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z); }
  float fbm(vec3 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return v; }`
/** The renderer writes display colours; these shaders think in them as well. */
const plain = (rgb: string) => { const c = new THREE.Color().setStyle(rgb, THREE.LinearSRGBColorSpace); return c }

interface Spot { m: string; at: At; s: number; /** Radius of the rock it stands on. */ isle?: number; y?: number; turn?: number }
/** What lies between the battles of a region, seen from its middle. The home of the race always comes first. */
const PLACES: Record<ChapterId, readonly Spot[]> = {
  training: [{ m: 'barracks', at: [5.4, 5.6], s: .5, isle: 1.9, turn: -30 }, { m: 'outpost', at: [-9, -2.6], s: .5, isle: 1 }, { m: 'mast', at: [-13, 5], s: .5 }, { m: 'mast', at: [.4, -5.6], s: .5 }, { m: 'mast', at: [11.6, -3], s: .5 }, { m: 'crates', at: [-5, 5.2], s: .42, turn: 20 }, { m: 'capsule', at: [.6, .6], s: .45, turn: 40 }],
  human: [{ m: 'core-human', at: [-12.5, -11.6], s: .5, isle: 3.5 }, { m: 'shipyard', at: [.4, 13], s: .8, isle: 2.7, turn: 35 }, { m: 'relay', at: [5.4, 2.4], s: .52, isle: 1.6 }, { m: 'relay', at: [-13, 1.6], s: .5, isle: 1.5, turn: 50 }, { m: 'airfield', at: [25.6, 2], s: .62, isle: 1.9 }, { m: 'lab', at: [5.8, -14.4], s: .56, isle: 1.7 }, { m: 'relay', at: [19.4, 2.4], s: .36, isle: 1.1, turn: 200 }],
  swarm: [{ m: 'core-swarm', at: [-10.6, -11], s: .5, isle: 3.6 }, { m: 'lair', at: [0, 13], s: .72, isle: 2.7, turn: 20 }, { m: 'bloom', at: [27, 1], s: .72, isle: 2.4 }, { m: 'stormstalk', at: [7.6, -2.2], s: .62, isle: 1.7 }, { m: 'cloudnest', at: [-2, -14.4], s: .5, isle: 1.9 }, { m: 'pit', at: [-19, 11.4], s: .66, isle: 2.2 }, { m: 'egg', at: [19, 6.6], s: .8, isle: 1 }, { m: 'egg', at: [-13.4, 2.6], s: .8, isle: 1 }, { m: 'egg', at: [1.8, -3.8], s: .7, isle: .9 }],
  radiant: [{ m: 'core-radiant', at: [-18.4, 14.4], s: .48, isle: 3.4 }, { m: 'heliostat', at: [-13, 2.6], s: .7, isle: 1.6, turn: 30 }, { m: 'solstice', at: [1.6, 3], s: .66, isle: 1.9 }, { m: 'sunflower', at: [-2.4, -13], s: .66, isle: 1.9 }, { m: 'eclipse', at: [15, 11.4], s: .84, isle: 2.4 }, { m: 'garden', at: [-4.4, 14.8], s: .56, isle: 1.7 }, { m: 'skylamp', at: [-20.4, -3.8], s: .55, y: 1.6 }, { m: 'skylamp', at: [11.6, -5.8], s: .5, y: 1.6 }, { m: 'skylamp', at: [-8.4, -8], s: .42, y: 1.8 }],
  dark: [{ m: 'core-dark', at: [1, 12.4], s: .5, isle: 3.6 }, { m: 'voiddock', at: [-10.8, -3.6], s: .74, isle: 2.3 }, { m: 'logic', at: [2.8, -3.6], s: .62, isle: 1.7, turn: 24 }, { m: 'darknet', at: [-22, 1.6], s: .62, isle: 1.8 }, { m: 'redeye', at: [16.6, -9], s: .62, isle: 1.8 }, { m: 'breakerforge', at: [10.4, 7.6], s: .56, isle: 1.9 }, { m: 'wreckage', at: [-6.6, 14.8], s: 1, y: .4, turn: 70 }, { m: 'girder', at: [-19.6, 13.6], s: .9, turn: 110 }, { m: 'scrap', at: [11.4, -13.4], s: 1.1, y: .2 }, { m: 'wreckage', at: [24, -3], s: 1.2, y: -.4, turn: 200 }, { m: 'girder', at: [-10.6, -13.4], s: .8, y: .5, turn: 20 }],
  meteor: [{ m: 'core-meteor', at: [-23, 9.4], s: .46, isle: 3.3 }, { m: 'starwell', at: [14.6, 10.8], s: .76, isle: 2.5 }, { m: 'comettree', at: [-10, 3.2], s: .5, isle: 1.6 }, { m: 'orbiter', at: [-19.6, -9.6], s: .7, isle: 2.2 }, { m: 'geode', at: [13.6, -2.4], s: .6, isle: 1.8 }, { m: 'cocoon', at: [-3.8, 15.4], s: .56, isle: 1.8 }, { m: 'asteroid', at: [-5, -5.4], s: 1.1 }, { m: 'asteroid', at: [8.4, -14.6], s: .8 }],
}
/** Who travels along the ways: speed in units a second, and how far beside and above. */
const FLIERS: Record<ChapterId, readonly { m: string; s: number; v: number; off: number; y: number }[]> = {
  training: [{ m: 'drone', s: .9, v: 1.1, off: 1.2, y: 2.2 }], human: [{ m: 'battleship', s: .62, v: .8, off: -1.8, y: 2.3 }, { m: 'fighter', s: .5, v: 2.2, off: 1.4, y: 2.8 }, { m: 'fighter', s: .5, v: 2.2, off: 2.6, y: 2.8 }, { m: 'gunship', s: .5, v: 1.3, off: -1, y: 2 }],
  swarm: [{ m: 'brood', s: .55, v: .7, off: 1.6, y: 2.7 }, { m: 'ray', s: .6, v: 1.3, off: -1.8, y: 2.3 }, { m: 'ray', s: .5, v: 1.5, off: 1.2, y: 3 }, { m: 'jelly', s: .5, v: .5, off: -2.4, y: 2 }],
  radiant: [{ m: 'ark', s: .62, v: .7, off: 2, y: 2.8 }, { m: 'glider', s: .5, v: 1.9, off: -1.3, y: 2.6 }, { m: 'glider', s: .5, v: 1.9, off: -2.4, y: 2.9 }], dark: [{ m: 'monolith', s: .66, v: .6, off: -2, y: 2.8 }, { m: 'dartwing', s: .55, v: 2.4, off: 1.2, y: 2.3 }, { m: 'dartwing', s: .55, v: 2.4, off: 2.2, y: 2.3 }, { m: 'minelayer', s: .5, v: 1, off: -1.4, y: 2 }],
  meteor: [{ m: 'whale', s: .66, v: .7, off: 2, y: 2.8 }, { m: 'minnow', s: .5, v: 2, off: -1.2, y: 2.3 }, { m: 'minnow', s: .45, v: 2.2, off: -2.1, y: 2.7 }, { m: 'moth', s: .5, v: 1, off: 1.4, y: 2.2 }],
}
/** A few things on top of each world, so one sees from afar what kind of land it is. Sizes count in radii. */
const ONTOP: Record<Theme, readonly (readonly [m: string, x: number, z: number, s: number, r: number])[]> = {
  rift: [['spire', .12, .1, .15, 0], ['spire', -.34, .22, .1, 80], ['boulder', .36, .4, .16, 30]], reef: [['crystals', .06, .12, .24, 0], ['crystal', -.34, .2, .1, 40], ['coral', .38, .34, .2, 10], ['crystals', -.1, .52, .16, 90]],
  dune: [['ribs', .1, .2, .24, 30], ['boulder', -.36, .1, .17, 0], ['spire', .42, -.05, .08, 60]], ice: [['icicle', .02, .1, .13, 0], ['glacier', -.36, .28, .2, 40], ['glacier', .38, .24, .15, 160]],
  grove: [['shroom', .04, .02, .16, 0], ['shrooms', .36, .3, .26, 20], ['shroom', -.36, .18, .1, 90], ['fern', -.08, .48, .15, 0]], port: [['mast', .05, .02, .15, 0], ['crates', -.3, .26, .16, 30], ['girder', .36, .16, .13, 100]],
}

export interface Shown { levels: Levels; next: number | null }
export class Scenery {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene(); private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 4, 700)
  private readonly bloom: Bloom | null
  private readonly trash: { dispose: () => void }[] = []
  private readonly light = mood()
  private readonly time = { value: 0 }; private readonly pixel = { value: .05 }; private readonly dots = { value: 1 }
  private readonly lives: Life[] = []
  private readonly fliers: { mesh: THREE.Mesh; line: Dot[]; at: number; v: number; off: number; y: number }[] = []
  private readonly turning: { mesh: THREE.Object3D; v: number }[] = []
  private readonly kits: Kit[] = []
  private readonly rock: THREE.BufferGeometry
  private gone = false; private ratio: number; private slow = 0; private width = 0; private height = 0
  /** Whether something new has appeared that a still picture does not show yet. */
  stale = true
  constructor(private readonly canvas: HTMLCanvasElement, shown: Shown, private readonly quality: { sharp: number; glow: number; auto: boolean; fine: boolean }, first: ChapterId) {
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.ratio = Math.min(quality.fine ? 2 : 1.75, devicePixelRatio || 1) * quality.sharp
    renderer.setClearColor('#04060f', 1); renderer.outputColorSpace = THREE.SRGBColorSpace
    this.bloom = quality.glow > 0 ? new Bloom(renderer) : null
    const sun = new THREE.DirectionalLight('#fff1de', 2.7); sun.position.copy(SUN); this.scene.add(sun, new THREE.HemisphereLight('#b9ccf5', '#2a2440', 1.05))
    this.rock = this.keep(rock())
    this.clouds(); this.stars(); this.worlds(shown); this.suns(shown); this.glows(shown); this.stones()
    for (const { id } of CHAPTERS) this.ways(id, shown)
    this.links(); this.wonders()
    canvas.addEventListener('webglcontextrestored', this.again)
    void this.furnish(first)
  }
  private readonly again = () => { this.scene.remove(this.sky!); this.clouds(); this.stale = true }
  private keep<T extends { dispose: () => void }>(thing: T): T { this.trash.push(thing); return thing }
  private shader(options: THREE.ShaderMaterialParameters, uniforms: Record<string, THREE.IUniform> = {}) { return this.keep(new THREE.ShaderMaterial({ ...options, uniforms: { uTime: this.time, uSun: { value: SUN }, uPixel: this.pixel, uDots: this.dots, ...uniforms } })) }
  /** Light that is added to what lies behind it, or covers it, as each speck decides by its alpha. */
  private static readonly GLOW: THREE.ShaderMaterialParameters = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }

  // ---- the depths ------------------------------------------------------------------------------
  private sky?: THREE.Mesh
  /** The clouds are worked out once into a picture and lie far below the chart, so they move less than it does. */
  private clouds() {
    const { renderer } = this, fine = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), wide = this.quality.fine ? 1792 : 1152
    const picture = this.keep(new THREE.WebGLRenderTarget(wide, Math.round(wide * .72), { type: fine ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false })), ids = CHAPTERS.map(c => c.id)
    // Seen at an angle, whatever lies that deep appears closer to the viewer, so the clouds of a region lie behind its battles.
    const paint = new THREE.ShaderMaterial({
      uniforms: { uAt: { value: ids.map(id => new THREE.Vector2(REGIONS[id].at[0], REGIONS[id].at[1] - 23)) }, uTone: { value: ids.map(id => plain(TONES[id].cloud)) } }, depthTest: false,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * vec2(210., 151.); gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vAt; uniform vec2 uAt[6]; uniform vec3 uTone[6]; ${NOISE}
        void main() {
          vec2 p = vAt; vec3 q = vec3(p * .017, 3.); vec2 bend = vec2(fbm(q), fbm(q + 11.)) - .5;
          float veil = fbm(vec3(p * .024 + bend * 2.6, 7.)), fine = fbm(vec3(p * .075 + bend * 5., 19.)), lane = smoothstep(.36, .62, fbm(vec3(p * .03 + bend * 3.4, 31.)));
          vec3 col = vec3(.013, .02, .052) + vec3(.02, .03, .07) * veil; float sum = 0.;
          for (int i = 0; i < 6; i++) {
            vec2 d = (p + bend * 46. - uAt[i]) / vec2(i == 0 ? 20. : 36., i == 0 ? 15. : 25.); float near = exp(-dot(d, d) * .8);
            col += uTone[i] * near * (smoothstep(.3, .74, veil) * 1.35 + pow(fine, 2.6) * 1.5) * (.35 + lane * .75);
          }
          col += vec3(.5, .6, .9) * pow(max(0., fine - .52), 2.) * smoothstep(.5, .72, veil) * .8;
          gl_FragColor = vec4(col, 1.);
        }` })
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paint), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene().add(sheet)
    sheet.frustumCulled = false
    renderer.setRenderTarget(picture); renderer.render(stage, eye); renderer.setRenderTarget(null); paint.dispose(); sheet.geometry.dispose()
    const mesh = this.sky = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(420, 302).rotateX(-Math.PI / 2)), this.shader({ depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = vec2(uv.x, 1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // A grain far below what one can see keeps the soft slopes from falling into steps.
      fragmentShader: 'varying vec2 vUv; uniform sampler2D uSky; void main() { vec2 e = smoothstep(vec2(0.), vec2(.12), vUv) * smoothstep(vec2(1.), vec2(.88), vUv); vec3 c = mix(vec3(.013, .02, .052), texture2D(uSky, vUv).rgb, e.x * e.y); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 170.; gl_FragColor = vec4(c, 1.); }' }, { uSky: { value: picture.texture } }))
    mesh.position.y = -34; mesh.renderOrder = -10; this.scene.add(mesh)
  }
  private stars() {
    // The second part of them lies above and below, where only an upright phone sees them.
    const near = this.quality.fine ? 4200 : 2400, count = near * 2, random = seeded(77), at = new Float32Array(count * 3), look = new Float32Array(count * 4), tints = ['#ffffff', '#bcd6ff', '#ffe3bd', '#cbbcff'].map(plain)
    for (let i = 0; i < count; i++) {
      const deep = random(), x = (random() - .5) * 400, z = (random() - .5) * 285; at.set([x, -6 - deep * 27, i < near ? z : z + Math.sign(z) * 142], i * 3)
      const c = tints[Math.floor(random() ** 2 * 4)], big = random() ** 7
      look.set([c.r, c.g, c.b, .7 + big * 2.6], i * 4)
    }
    const geometry = this.keep(new THREE.BufferGeometry()); geometry.setAttribute('position', new THREE.BufferAttribute(at, 3)); geometry.setAttribute('look', new THREE.BufferAttribute(look, 4))
    const mesh = new THREE.Points(geometry, this.shader({ ...Scenery.GLOW,
      vertexShader: 'attribute vec4 look; varying vec3 vC; uniform float uTime; uniform float uDots; void main() { float seed = position.x * 3.1 + position.z; vC = look.rgb * (.5 + .22 * sin(uTime * (.6 + fract(seed) * 1.4) + seed)) * min(1., .55 + look.a * .3); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = max(1.4, look.a * 1.5) * uDots; }',
      fragmentShader: 'varying vec3 vC; void main() { vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); gl_FragColor = vec4(vC * max(0., exp(-d * 3.4) - .034), 0.); }' }))
    mesh.frustumCulled = false; mesh.renderOrder = -9; this.scene.add(mesh)
  }

  // ---- worlds ------------------------------------------------------------------------------------
  private worlds({ levels, next }: Shown) {
    // The gate and the comet stand in for the worlds of their battles.
    const all = STOPS.filter(s => s.n !== 15 && s.n !== 55), ball = this.keep(new THREE.SphereGeometry(1, 44, 28)), geometry = this.keep(new THREE.InstancedBufferGeometry())
    geometry.index = ball.index; for (const name of ['position', 'normal']) geometry.setAttribute(name, ball.getAttribute(name)); geometry.instanceCount = all.length
    geometry.setAttribute('aAt', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap(({ x, y, z, r, theme }) => [x, y, z, theme === 'port' ? r * .74 : r])), 4))
    geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(Float32Array.from(all.flatMap(({ n, theme, sky }) => [THEMES.indexOf(theme), n * 7.31 % 50, levels[n] || n === next ? 1 : 0, sky === 'ion' ? 1 : sky === 'dust' ? 2 : 0])), 4))
    const mesh = new THREE.Mesh(geometry, this.shader({
      vertexShader: `attribute vec4 aAt; attribute vec4 aKind; varying vec3 vN; varying vec3 vP; varying vec3 vV; varying vec4 vKind; uniform float uTime;
        void main() { vN = normal; vKind = aKind; float a = uTime * (.035 + fract(aKind.y) * .03) + aKind.y, tip = .3; vec3 n = normal; n.xy = mat2(cos(tip), sin(tip), -sin(tip), cos(tip)) * n.xy; n.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * n.xz; vP = n;
          vec4 at = viewMatrix * vec4(position * aAt.w + aAt.xyz, 1.); vV = (vec4(-normalize(at.xyz), 0.) * viewMatrix).xyz; gl_Position = projectionMatrix * at; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec3 vV; varying vec4 vKind; uniform vec3 uSun; uniform float uTime; uniform vec3 uLook[24]; ${NOISE}
        void main() {
          vec3 n = normalize(vN), p = normalize(vP), s = p + vKind.y; int k = int(vKind.x + .5);
          vec3 deep = uLook[0], base = uLook[1], light = uLook[2], ember = uLook[3];
          for (int i = 1; i < 6; i++) if (i == k) { deep = uLook[i * 4]; base = uLook[i * 4 + 1]; light = uLook[i * 4 + 2]; ember = uLook[i * 4 + 3]; }
          float h = fbm(s * 2.3), f = fbm(s * 6.5 + h * 2.), shine = 0.; vec3 col, glow = vec3(0.);
          if (k == 0) { col = mix(deep, base, smoothstep(.3, .62, h)); col = mix(col, light, smoothstep(.5, .72, f) * .7); float crack = abs(fbm(s * 3.1 + 5.) - .48); glow = ember * smoothstep(.03, .0, crack) * smoothstep(.35, .55, h) * 1.1; col *= .55 + .45 * smoothstep(.0, .05, crack); }
          else if (k == 1) { col = mix(deep, base, smoothstep(.36, .56, h) * .9); float isle = smoothstep(.535, .55, h * .75 + f * .25); col = mix(col, mix(ember * .72, light, smoothstep(.55, .6, h * .75 + f * .25)), isle); shine = 1. - isle; }
          else if (k == 2) { float band = sin(p.y * 15. + h * 9.) * .5 + .5; col = mix(base, light, band * .62 + f * .3); col = mix(col, deep, smoothstep(.56, .7, h) * .8); }
          else if (k == 3) { col = mix(base, light, smoothstep(.34, .6, h + abs(p.y) * .22)); float crack = abs(fbm(s * 3.6 + 2.) - .5); col = mix(deep, col, smoothstep(.0, .045, crack)); glow = ember * smoothstep(.016, .0, crack) * .35; shine = .6; }
          else if (k == 4) { col = mix(deep, base, smoothstep(.32, .56, h)); col = mix(col, light, smoothstep(.52, .7, f) * .75); float caps = smoothstep(.66, .72, noise(s * 13.)); col = mix(col, vec3(.55, .32, .37), caps * .75); glow = ember * smoothstep(.8, .9, noise(s * 17. + 9.)) * .5; }
          else { vec2 g = vec2(atan(p.z, p.x) * 5.09, asin(clamp(p.y, -1., 1.)) * 7.); vec2 c = fract(g) - .5; float id = hash(vec3(floor(g), vKind.y)); col = mix(deep, base, .35 + id * .65); col *= .55 + .45 * smoothstep(.5, .43, max(abs(c.x), abs(c.y))); glow = ember * step(.62, id) * smoothstep(.2, .1, max(abs(c.x) * 1.6, abs(c.y) * 2.4)); shine = .3; }
          float sun = dot(n, uSun), day = smoothstep(-.12, .95, sun), edge = 1. - max(0., dot(n, normalize(vV)));
          vec3 lit = col * (day * 1.18 + .1) + glow * (1.15 - day * .75);
          lit += vec3(1., .95, .85) * shine * pow(max(0., dot(reflect(-uSun, n), normalize(vV))), 22.) * .35;
          if (vKind.w > 1.5) lit = mix(lit, vec3(.62, .47, .36) * (day + .12), smoothstep(.36, .66, fbm(s * 2. + vec3(uTime * .06, 0., 0.))) * .62);
          else if (vKind.w > .5) { float cloud = smoothstep(.42, .66, fbm(s * 2.8 + uTime * .03)); lit = mix(lit, vec3(.3, .33, .44) * (day + .2), cloud * .8); float t = uTime * 1.7 + vKind.y; lit += vec3(.7, .8, 1.) * cloud * step(.86, hash(vec3(floor(t), 3., vKind.y))) * smoothstep(.62, .8, noise(p * 3. + floor(t))) * (1. - fract(t)); }
          lit += mix(base, vec3(.55, .75, 1.), .55) * pow(edge, 2.6) * (.18 + smoothstep(-.35, .7, sun)) * .85;
          float grey = dot(lit, vec3(.3, .55, .15)); lit = mix(mix(vec3(grey) * vec3(.82, .92, 1.1), lit, .52) * .74, lit, vKind.z);
          gl_FragColor = vec4(lit, 1.);
        }` }, { uLook: { value: THEMES.flatMap(theme => LOOKS[theme].map(plain)) } }))
    mesh.frustumCulled = false; this.scene.add(mesh)

    // Ports have a broken ring around a small hub.
    const ports = all.filter(s => s.theme === 'port'), hoop = this.keep(new THREE.TorusGeometry(1.42, .15, 8, 72, 5.1).scale(1, 1, 1.5).rotateX(-Math.PI / 2)), rings = new THREE.InstancedMesh(hoop, this.metal('#7f8ca2', '#ffcf86', 46), ports.length), dummy = new THREE.Object3D()
    ports.forEach(({ x, y, z, r, n }, i) => { dummy.position.set(x, y, z); dummy.scale.setScalar(r); dummy.rotation.set(.22, n * 1.3, .1); dummy.updateMatrix(); rings.setMatrixAt(i, dummy.matrix) })
    rings.frustumCulled = false; this.scene.add(rings)
  }
  /** Painted plates with a row of lit windows. */
  private metal(tone: string, lamp: string, windows: number, shut = .45) {
    return this.shader({
      vertexShader: 'varying vec3 vN; varying vec2 vUv; varying vec3 vV; void main() { vUv = uv; mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\n m = m * instanceMatrix;\n#endif\n vN = mat3(m) * normal; vec4 at = m * vec4(position, 1.); vV = cameraPosition - at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }',
      fragmentShader: `varying vec3 vN; varying vec2 vUv; varying vec3 vV; uniform vec3 uSun; uniform vec3 uTone; uniform vec3 uLamp; uniform float uCount; uniform float uShut;
        void main() { vec3 n = normalize(vN); float sun = max(0., dot(n, uSun)), u = vUv.x * uCount, cell = floor(u), plate = .8 + .2 * step(.08, fract(u)); float id = fract(sin(cell * 91.7) * 4375.5);
          vec3 c = uTone * (sun * .95 + .16) * plate * (.75 + .25 * fract(id * 7.)); float lamp = step(uShut, id) * smoothstep(.28, .2, abs(fract(u) - .5)) * smoothstep(.07, .03, abs(vUv.y - .27));
          c += uLamp * lamp + vec3(.35, .55, .8) * pow(1. - max(0., dot(n, normalize(vV))), 3.) * .35; gl_FragColor = vec4(c, 1.); }` },
      { uTone: { value: plain(tone) }, uLamp: { value: plain(lamp) }, uCount: { value: windows }, uShut: { value: shut } })
  }
  private suns({ levels }: Shown) {
    const list: [x: number, y: number, z: number, r: number, bright: string, deep: string, life: number][] = []
    for (const { n, x, y, z, r, sky } of STOPS) {
      if (n === 35) list.push(levels[n] ? [x, y + .2, z - .6, 4.1, '#fff0bd', '#f4a63e', .9] : [x, y + .2, z - .6, 4.1, '#e0885a', '#5e1c18', .1]); else if (n === 25) list.push([x - 5.6, 2.4, z - 5.4, 2.9, '#fff3c4', '#ffb14e', 1])
      else if (sky === 'nova') list.push([x + 5.4, 1.4, z - 2, 2.5, '#ff9a68', '#7c1f1c', .5]); else if (sky === 'flare') list.push([x - r * 2.1, y + 1.5, z - r * 1.9, .95, '#fff2cf', '#ff9c46', 1])
    }
    const ball = this.keep(new THREE.SphereGeometry(1, 40, 26)), geometry = this.keep(new THREE.InstancedBufferGeometry())
    geometry.index = ball.index; geometry.setAttribute('position', ball.getAttribute('position')); geometry.instanceCount = list.length
    const put = (name: string, size: number, of: (o: typeof list[number]) => number[]) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(of)), size))
    put('aAt', 4, o => [o[0], o[1], o[2], o[3]]); put('aBright', 3, o => plain(o[4]).toArray()); put('aDeep', 4, o => [...plain(o[5]).toArray(), o[6]])
    const mesh = new THREE.Mesh(geometry, this.shader({
      vertexShader: 'attribute vec4 aAt; attribute vec3 aBright; attribute vec4 aDeep; varying vec3 vP; varying vec3 vBright; varying vec4 vDeep; varying float vEdge; void main() { vP = position + aAt.x; vBright = aBright; vDeep = aDeep; vec4 at = viewMatrix * vec4(position * aAt.w + aAt.xyz, 1.); vEdge = dot(mat3(viewMatrix) * position, -normalize(at.xyz)); gl_Position = projectionMatrix * at; }',
      fragmentShader: `varying vec3 vP; varying vec3 vBright; varying vec4 vDeep; varying float vEdge; uniform float uTime; ${NOISE}
        void main() { float t = uTime * .09, h = fbm(vP * 2.6 + fbm(vP * 4. + t) * 1.5 + t), spots = smoothstep(.34, .6, h); vec3 c = mix(vDeep.rgb, vBright, mix(spots, 1., vDeep.a * .45)); c *= .62 + .5 * smoothstep(.0, .8, vEdge); gl_FragColor = vec4(c, 1.); }` }))
    mesh.frustumCulled = false; mesh.layers.enable(SHINING); this.scene.add(mesh)
    this.flames = list.map(([x, y, z, r, bright, deep, life]) => ({ at: [x, y, z], size: r * (life < .6 ? 2.6 : 3.4), tone: plain(bright).lerp(plain(deep), .45), style: 1, seed: x }))
  }
  private flames: { at: Dot; size: number; tone: THREE.Color; style: number; seed: number }[] = []
  /** Soft lights that always face whoever looks: air around worlds, coronas, beacons beside battles that have been won. */
  private glows({ levels, next }: Shown) {
    const list = [...this.flames], rooms = STOPS.filter(s => s.n !== 15 && s.n !== 55)
    for (const { n, x, y, z, r, theme } of rooms) if (theme !== 'port') list.push({ at: [x, y, z], size: r * 1.42, tone: plain(LOOKS[theme][1]).lerp(plain('#8fc4ff'), .5).multiplyScalar(levels[n] || n === next ? .5 : .24), style: 0, seed: n })
    for (const id of CHAPTERS.map(c => c.id)) for (const [k, line] of waysOf(id).entries()) {
      const from = CHAPTERS.find(c => c.id === id)!.from + k, won = !!levels[from]
      if (id === 'human') for (let i = 8; i < line.length - 6; i += 8) list.push({ at: [line[i][0], line[i][1] + .1, line[i][2]], size: won ? .62 : .34, tone: plain(won ? '#8fd0ff' : '#52759c'), style: 2, seed: i * .21 + k })
      if (id === 'radiant' && won) for (let i = 10; i < line.length - 8; i += 11) list.push({ at: [line[i][0], line[i][1] + .1, line[i][2]], size: .5, tone: plain('#ffd98a'), style: 3, seed: i + k })
      if (id === 'swarm') for (let i = 7; i < line.length - 5; i += 9) list.push({ at: [line[i][0], line[i][1] + .3, line[i][2]], size: won ? .7 : .4, tone: plain(won ? '#c9a878' : '#6c5a72'), style: 3, seed: i * .7 + k })
    }
    const count = list.length, at = new Float32Array(count * 12), corner = new Float32Array(count * 12), tone = new Float32Array(count * 16), index: number[] = []
    list.forEach((o, i) => { for (let k = 0; k < 4; k++) { at.set(o.at, (i * 4 + k) * 3); corner.set([k % 2 ? 1 : -1, k > 1 ? 1 : -1, o.size], (i * 4 + k) * 3); tone.set([o.tone.r, o.tone.g, o.tone.b, o.style + Math.abs(o.seed * .137 % 1) * .9], (i * 4 + k) * 4) } index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3) })
    const geometry = this.keep(new THREE.BufferGeometry()); geometry.setAttribute('position', new THREE.BufferAttribute(at, 3)); geometry.setAttribute('corner', new THREE.BufferAttribute(corner, 3)); geometry.setAttribute('tone', new THREE.BufferAttribute(tone, 4)); geometry.setIndex(index)
    const mesh = new THREE.Mesh(geometry, this.shader({ ...Scenery.GLOW,
      vertexShader: 'attribute vec3 corner; attribute vec4 tone; varying vec2 vUv; varying vec4 vTone; uniform float uPixel; void main() { vUv = corner.xy; vTone = tone; float size = floor(tone.a) > 1.5 ? max(corner.z, uPixel * 3.2) : corner.z; vec4 at = modelViewMatrix * vec4(position, 1.); at.xy += corner.xy * size; gl_Position = projectionMatrix * at; }',
      fragmentShader: `varying vec2 vUv; varying vec4 vTone; uniform float uTime; ${NOISE}
        void main() { float d = length(vUv), style = floor(vTone.a), seed = fract(vTone.a) * 40., v;
          if (d > 1.) discard;
          if (style < .5) v = smoothstep(1., .66, d) * smoothstep(1., .8, d) * (.62 + .38 * dot(vUv, vec2(-.64, .77)));
          else if (style < 1.5) { float a = atan(vUv.y, vUv.x); float rays = noise(vec3(cos(a) * 3.4, sin(a) * 3.4, uTime * .16 + seed)); v = pow(1. - d, 2.2) * (.9 + rays * .9) + smoothstep(.42, .3, d) * .5; }
          else if (style < 2.5) v = exp(-d * d * 9.) * (.3 + .9 * pow(max(0., sin(uTime * 1.5 - seed)), 10.)) + exp(-d * d * 70.) * .8;
          else v = (exp(-d * d * 8.) * .5 + exp(-d * d * 60.) * .7) * (.72 + .28 * sin(uTime * 1.1 + seed));
          gl_FragColor = vec4(vTone.rgb * v, 0.); }` }))
    mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.layers.enable(SHINING); this.scene.add(mesh)
  }

  // ---- ways ----------------------------------------------------------------------------------------
  /** A ribbon along a line, a little above or below the others. `shine` is 1 for a way that has been opened by a win. */
  private ribbon(lines: readonly { line: readonly Dot[]; wide: (k: number) => number; shine: number }[], style: number, tone: string, order: number) {
    const at: number[] = [], side: number[] = [], look: number[] = [], index: number[] = []
    for (const { line, wide, shine } of lines) {
      let far = 0; const first = at.length / 3
      line.forEach((p, i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], d = Math.hypot(dx, dz) || 1
        if (i) far += Math.hypot(p[0] - line[i - 1][0], p[2] - line[i - 1][2])
        for (const s of [-1, 1]) { at.push(...p); side.push(-dz / d * s, dx / d * s, wide(i / (line.length - 1))); look.push(far, s, shine) }
        if (i) { const k = first + i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1) }
      })
    }
    const geometry = this.keep(new THREE.BufferGeometry()); geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geometry.setAttribute('side', new THREE.Float32BufferAttribute(side, 3)); geometry.setAttribute('look', new THREE.Float32BufferAttribute(look, 3)); geometry.setIndex(index); geometry.computeBoundingSphere(); geometry.boundingSphere!.radius += 4
    const mesh = new THREE.Mesh(geometry, this.shader({ ...Scenery.GLOW, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 side; attribute vec3 look; varying vec3 vLook; varying float vWide; uniform float uPixel; void main() { vLook = look; vWide = max(side.z, uPixel * 1.6); gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(side.x, 0., side.y) * vWide, 1.); }',
      fragmentShader: `varying vec3 vLook; varying float vWide; uniform float uTime; uniform vec3 uTone; ${NOISE}
        void main() { float u = vLook.x, v = vLook.y, a = abs(v), on = vLook.z; vec3 c = vec3(0.); float cover = 0.;
          ${['float pulse = pow(max(0., sin(u * .62 - uTime * 2.2)), 18.); c = uTone * ((smoothstep(.16, .04, abs(a - .62)) * (.24 + .5 * on)) + exp(-v * v * 9.) * (pulse * (.25 + on) + .08 * on) + (1. - a) * .05);',
            // Roots: round, knotted, wet where they live.
            `float knots = noise(vec3(u * 1.7, v * 1.3, 2.)), edge = smoothstep(1., .82, a + knots * .16); float round = sqrt(max(0., 1. - v * v)); vec3 flesh = mix(vec3(.17, .12, .19), mix(vec3(.32, .24, .27), vec3(.5, .39, .28), on), knots) * (.32 + round * .85 - v * .16) * (.8 + .2 * sin(u * 5.2 + knots * 4.)); c = flesh * edge; cover = edge;
             c += uTone * (.15 + .85 * on) * exp(-pow(v + sin(u * 1.3) * .35, 2.) * 26.) * pow(max(0., sin(u * .8 - uTime * 1.1)), 6.) * .8 * edge;`,
            'c = uTone * (exp(-v * v * 60.) * (.18 + .9 * on) + exp(-v * v * 7.) * (.02 + .26 * on * (.8 + .2 * sin(u * .7 - uTime * 1.6)))) * mix(step(.45, fract(u * 1.4)), 1., on);',
            'float bed = smoothstep(.86, .78, a); c = vec3(.035, .03, .042) * bed; cover = bed * .86; float slot = step(.5, fract(u * .9 - uTime * .55)) * step(.66, noise(vec3(floor(u * .9 - uTime * .55) * .37, 4., 1.))); c += uTone * (smoothstep(.1, .02, abs(a - .8)) * (.2 + .5 * on) + smoothstep(.2, .1, a) * (slot * (.35 + .9 * on) + .08));',
            'float dust = noise(vec3(u * 3.4 - uTime * 1.5, v * 5., 3.)), fine = noise(vec3(u * 9. - uTime * 2.6, v * 13., 8.)); c = uTone * exp(-v * v * 3.6) * (smoothstep(.46, .9, dust) * .55 + smoothstep(.68, .92, fine) * 1.1) * (.38 + .85 * on) + uTone * exp(-v * v * 90.) * (.12 + .3 * on);',
            'c = uTone * smoothstep(.9, .3, a) * step(.42, fract(u * 1.1 - uTime * .2)) * (.24 + .5 * on);',
            'c = uTone * smoothstep(1., .2, a) * smoothstep(.36, .5, abs(fract(u * .55 - uTime * .1) - .5)) * .5;',
            // The tail of the comet: strands that part and fade.
            'float far = u / (46. * on), strand = noise(vec3(u * .12 - uTime * .5, v * 9., 5.)), fine = noise(vec3(u * .5 - uTime * 2.4, v * 24., 9.)); float body = exp(-v * v * 3.4) * pow(max(0., 1. - far), 1.5); c = mix(vec3(.86, .9, 1.), uTone, smoothstep(0., .5, far + a * .3)) * body * (.22 + strand * .75 + smoothstep(.62, .95, fine) * .6) * smoothstep(1., .55, a);'][style]}
          gl_FragColor = vec4(c, cover); }` }, { uTone: { value: plain(tone) } }))
    mesh.renderOrder = order; if (style !== 1) mesh.layers.enable(SHINING); this.scene.add(mesh)
  }
  private ways(id: ChapterId, { levels }: Shown) {
    const { from } = CHAPTERS.find(c => c.id === id)!, style = CHAPTERS.findIndex(c => c.id === id), lines = waysOf(id), wide = [.13, .3, .62, .3, .34, .62][style]
    // `training` comes first among the chapters and last among the styles.
    const look = style === 0 ? 5 : style - 1, half = style === 0 ? wide : [.3, .62, .3, .34, .62][look]
    this.ribbon(lines.map((line, k) => ({ line, shine: levels[from + k] ? 1 : 0, wide: id === 'swarm' ? k2 => half * (.72 + .5 * Math.sin(k2 * 9 + k) ** 2) : () => half })), look, TONES[id].way, 1)
    if (id !== 'swarm') return
    // Side roots that lead nowhere yet.
    const random = seeded(9), shoots = lines.flatMap((line, k) => [.2, .42, .66, .84].map((share, j) => {
      const root = line[Math.floor(line.length * share)]; let turn = random() * 6.28, [x, y, z] = root
      const shoot = Array.from({ length: 16 }, (): Dot => { const p: Dot = [x, y, z]; turn += (random() - .5) * .9; x += Math.cos(turn) * .36; z += Math.sin(turn) * .36; y -= .05; return p })
      return { line: shoot, shine: levels[from + k] && j % 2 ? 1 : 0, wide: (q: number) => .34 * (1 - q) + .02 }
    }))
    this.ribbon(shoots, 1, TONES.swarm.way, 0)
  }
  private links() { for (const { to, line } of LINKS) this.ribbon([{ line, wide: () => .16, shine: 0 }], 6, TONES[to].way, 0) }

  // ---- stones ----------------------------------------------------------------------------------------
  private stones() {
    // Middle, distance from it, angle, height, size, speed.
    const list: number[][] = [], random = seeded(5), belt = (x: number, y: number, z: number, r: number, wide: number, count: number, size: number, speed: number, thick = .3) => { for (let i = 0; i < count; i++) list.push([x, y + (random() - .5) * thick, z, r + (random() - .5) * wide, random() * 6.283, size * (.4 + random() ** 2 * 1.3), speed * (.8 + random() * .4)]) }
    for (const { x, y, z, r, sky } of STOPS) if (sky === 'belt') belt(x, y, z, r * 1.95, r * .7, 34, .12, .1)
    const at = REGIONS.meteor.at
    belt(at[0] - 2, -.8, at[1] + 1, 21.6, 3.2, this.quality.fine ? 150 : 90, .3, .006, 1.8); belt(at[0] - 2, -1.2, at[1] + 1, 13.4, 1.6, 60, .19, .01, 1)
    for (const id of ['dark', 'human', 'training', 'swarm'] as const) for (let i = 0; i < 16; i++) { const { at: [x, z], reach: [a, b] } = REGIONS[id]; belt(x + (random() * 2 - 1) * a, -1.5 - random() * 3, z + (random() * 2 - 1) * b, .2, 0, 1, .3, .01) }
    const geometry = this.keep(new THREE.InstancedBufferGeometry()), shape = this.keep(new THREE.IcosahedronGeometry(1, 0)); geometry.setAttribute('position', shape.getAttribute('position')); geometry.setAttribute('normal', shape.getAttribute('normal')); geometry.instanceCount = list.length
    geometry.setAttribute('aOne', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(o => o.slice(0, 4))), 4)); geometry.setAttribute('aTwo', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(o => o.slice(4))), 3))
    const mesh = new THREE.Mesh(geometry, this.shader({
      vertexShader: `attribute vec4 aOne; attribute vec3 aTwo; varying vec3 vN; varying float vSeed; uniform float uTime;
        void main() { float a = aTwo.x + uTime * aTwo.z, b = aTwo.x * 7. + uTime * .3; vSeed = fract(aTwo.x * 13.7); mat2 spin = mat2(cos(b), sin(b), -sin(b), cos(b)); vec3 p = position * vec3(1., .72 + vSeed * .3, .8) * aTwo.y, n = normal; p.xz = spin * p.xz; n.xz = spin * n.xz; p.xy = spin * p.xy; n.xy = spin * n.xy; vN = n;
          gl_Position = projectionMatrix * viewMatrix * vec4(p + aOne.xyz + vec3(cos(a), 0., sin(a)) * aOne.w, 1.); }`,
      fragmentShader: 'varying vec3 vN; varying float vSeed; uniform vec3 uSun; void main() { float d = max(0., dot(normalize(vN), uSun)); vec3 c = mix(vec3(.34, .31, .44), vec3(.45, .4, .4), vSeed); gl_FragColor = vec4(c * (d * 1.15 + .13), 1.); }' }))
    mesh.frustumCulled = false; this.scene.add(mesh)
  }

  // ---- where the chapters end -----------------------------------------------------------------------
  private wonders() {
    const at = (n: number) => { const s = STOPS[n - 1]; return new THREE.Vector3(s.x, s.y, s.z) }, add = (mesh: THREE.Object3D, where: THREE.Vector3, shines = false) => { mesh.position.add(where); if (shines) mesh.layers.enable(SHINING); this.scene.add(mesh); return mesh }
    { // The star gate, with home showing behind it.
      const gate = new THREE.Group(), steel = this.metal('#8fa3bd', '#9fdcff', 40, .3), hoop = new THREE.Mesh(this.keep(new THREE.TorusGeometry(4.5, .42, 10, 90)), steel), outer = new THREE.Mesh(this.keep(new THREE.TorusGeometry(5.35, .16, 8, 90, 2.4)), steel), other = new THREE.Mesh(outer.geometry, steel), claw = this.keep(new THREE.BoxGeometry(.75, 1.7, .95))
      other.rotation.z = Math.PI; gate.add(hoop, outer, other)
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + .3, tooth = new THREE.Mesh(claw, steel); tooth.position.set(Math.cos(a) * 4.75, Math.sin(a) * 4.75, 0); tooth.rotation.z = a - Math.PI / 2; gate.add(tooth) }
      const door = new THREE.Mesh(this.keep(new THREE.CircleGeometry(4.2, 72)), this.shader({ ...Scenery.GLOW, side: THREE.DoubleSide, vertexShader: 'varying vec2 vP; void main() { vP = position.xy / 4.2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 vP; uniform float uTime; ${NOISE}
          void main() { float d = length(vP), a = atan(vP.y, vP.x) + d * 2.6 - uTime * .22; float swirl = fbm(vec3(cos(a) * 2.2, sin(a) * 2.2, d * 3.4 - uTime * .3));
            vec3 c = mix(vec3(.02, .06, .16), vec3(.25, .62, 1.), smoothstep(.32, .75, swirl) * smoothstep(.12, .8, d)); c += vec3(.62, .88, 1.) * pow(smoothstep(.5, 1., d), 3.) * .8;
            vec2 h = vP - vec2(.02, -.04); float home = length(h) / .34, lit = smoothstep(-.5, .9, dot(h / .34, vec2(-.6, .7)) + .35); float land = smoothstep(.48, .56, fbm(vec3(h * 7., 2.)));
            c = mix(c, mix(vec3(.12, .33, .6), vec3(.5, .56, .42), land) * lit + vec3(.02, .05, .1), smoothstep(1., .95, home)); c += vec3(.45, .7, 1.) * exp(-pow(max(0., home - 1.) * 3.4, 2.)) * step(1., home) * .5 * lit; gl_FragColor = vec4(c, .94); }` }))
      door.renderOrder = 2; gate.add(door); gate.rotation.set(-.42, .34, 0); add(gate, at(15).add(new THREE.Vector3(0, 1.2, 0))); door.layers.enable(SHINING)
    }
    { // Golden arcs that hold the first lamp of all.
      const heart = at(35).add(new THREE.Vector3(0, .2, -.6)), gold = this.metal('#d6a550', '#fff0b8', 34, .5)
      for (const [r, tilt, arc, v] of [[5.5, .35, 4.6, .1], [6.4, -.5, 3.4, -.07], [7.2, .12, 2.2, .05]] as const) { const holder = new THREE.Group(), hoop = new THREE.Mesh(this.keep(new THREE.TorusGeometry(r, .17, 8, 90, arc).rotateX(-Math.PI / 2)), gold); holder.add(hoop); holder.rotation.set(tilt, 0, tilt * .6); add(holder, heart); this.turning.push({ mesh: hoop, v }) }
    }
    { // The comet that comes together, and its tail.
      const { x, y, z } = STOPS[54], core = new THREE.Mesh(this.rock, this.stone('#6a62a8', '#cbbcff')); core.scale.set(2.9, 2.7, 2.9); core.rotation.set(.5, .6, .3); add(core, new THREE.Vector3(x, y, z)); this.turning.push({ mesh: core, v: .12 })
      const tail = Array.from({ length: 90 }, (_, i): Dot => { const k = i / 89 * 46; return [x + k * .62, y - .4 + k * .06, z - k * .5 - k * k * .0072] })
      this.ribbon([{ line: tail, wide: k => 2.9 + k * 5.5, shine: 1 }], 7, '#7d72f0', 1); this.ribbon([{ line: tail.slice(0, 64).map(([a, b, c], i): Dot => [a + i * .05, b, c + i * .11]), wide: k => 1.4 + k * 3, shine: .66 }], 7, '#69b4e6', 1)
    }
  }
  private stone(tone: string, rim: string) {
    return this.shader({ vertexShader: 'varying vec3 vP; varying vec3 vV; varying vec3 vO; void main() { vO = position; vec4 at = modelMatrix * vec4(position, 1.); vP = at.xyz; vV = cameraPosition - at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }',
      fragmentShader: `varying vec3 vP; varying vec3 vV; varying vec3 vO; uniform vec3 uSun; uniform vec3 uTone; uniform vec3 uRim; ${NOISE}
        void main() { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); float d = max(0., dot(n, uSun)), grain = noise(vO * 5.); vec3 c = uTone * (.75 + grain * .4) * (d * .95 + .15); c = mix(c, uRim * (d * .5 + .55), smoothstep(.82, .9, noise(vO * 3.2 + 4.)) * .8); c += uRim * pow(1. - max(0., dot(n, normalize(vV))), 2.6) * .3; gl_FragColor = vec4(c, 1.); }` }, { uTone: { value: plain(tone) }, uRim: { value: plain(rim) } })
  }

  // ---- the models of the game ------------------------------------------------------------------------
  /** Region by region, the one in front first, and one model at a time so nothing stutters. */
  private async furnish(first: ChapterId) {
    const order = [first, ...CHAPTERS.map(c => c.id).filter(id => id !== first)], wait = (ms = 0) => new Promise(next => setTimeout(next, ms))
    try {
      for (const [k, id] of order.entries()) {
        await wait(k ? 260 : 30); if (this.gone) return
        const race: RaceId = id === 'training' ? 'human' : id, tone = TONES[id], kit = new Kit(await librariesOf([race])); if (this.gone) return
        this.kits.push(kit)
        const alive = life(new THREE.Color(tone.team), new THREE.Color(tone.lamp)), paint = this.keep(this.faded(alive, tone.keep)), ground = this.stone(tone.rock, tone.way), { at: [x, z] } = REGIONS[id]; this.lives.push(alive)
        if (!k) { this.toppings(kit, paint); this.stale = true; await wait(); if (this.gone) return }
        for (const { m, at: [dx, dz], s, isle, y = 0, turn = 0 } of PLACES[id]) {
          const group = new THREE.Group(), body = new THREE.Mesh(kit.build(m), paint); body.scale.setScalar(s); body.rotation.y = turn * Math.PI / 180; group.add(body)
          if (isle) { const base = new THREE.Mesh(this.rock, ground); base.scale.set(isle, isle * .95, isle); base.position.y = -.1; base.rotation.y = dx; group.add(base) }
          group.position.set(x + dx, y - .7, z + dz); this.scene.add(group); this.stale = true
          await wait(6); if (this.gone) return
        }
        const line = waysOf(id).flat()
        for (const [i, { m, s, v, off, y }] of FLIERS[id].entries()) { const mesh = new THREE.Mesh(kit.build(m), paint); mesh.scale.setScalar(s); this.scene.add(mesh); this.fliers.push({ mesh, line, at: line.length * (.12 + i * .27 - (i && FLIERS[id][i - 1].m === m ? .265 : 0)), v, off, y }); await wait(6); if (this.gone) return }
        this.stale = true
      }
    } catch { /* The chart is complete without them. */ }
  }
  /** The paint of the battlefield, a little quieter for races with loud colours. */
  private faded(alive: Life, keep: number) {
    const paint = buildPaint(alive, this.light), before = paint.onBeforeCompile
    paint.onBeforeCompile = (shader, renderer) => { before(shader, renderer); shader.uniforms.uKeep = { value: keep }; shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uKeep;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight = mix(vec3(dot(outgoingLight, vec3(.3, .5, .2))) * vec3(.86, .88, 1.12), outgoingLight, uKeep);\n#include <opaque_fragment>') }
    return paint
  }
  private toppings(kit: Kit, paint: THREE.Material) {
    const dummy = new THREE.Object3D()
    for (const theme of THEMES) {
      const parts = ONTOP[theme].map(([m, x, z, s, r]): Part => ({ m, at: [x, Math.sqrt(1 - x * x - z * z) - .03, z], s, r })), all = STOPS.filter(o => o.theme === theme && o.n !== 15 && o.n !== 35 && o.n !== 55), mesh = this.keep(new THREE.InstancedMesh(kit.build(parts), paint, all.length))
      all.forEach(({ x, y, z, r, n }, i) => { dummy.position.set(x, y, z); dummy.scale.setScalar(theme === 'port' ? r * .74 : r); dummy.rotation.y = n * 2.4; dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix) })
      mesh.frustumCulled = false; this.scene.add(mesh)
    }
  }

  // ---- every frame -----------------------------------------------------------------------------------
  resize(width: number, height: number) {
    this.width = width; this.height = height
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(width, height, false); this.bloom?.resize(width * this.ratio, height * this.ratio); this.dots.value = this.ratio; this.stale = true
  }
  draw(sight: Sight, now: number, real: number, still: boolean) {
    const { camera, renderer, light } = this, [x, y, z] = sight.stand, [ax, ay] = sight.aside
    if (!this.width) return
    this.time.value = now; for (const alive of this.lives) alive.time.value = now
    camera.aspect = this.width / this.height; camera.near = Math.max(2, sight.look.d * .3); camera.far = sight.look.d * 2.2 + 120; camera.position.set(x, y, z); camera.rotation.set(-sight.tilt, 0, 0)
    camera.setViewOffset(this.width, this.height, -ax, -ay, this.width, this.height); camera.updateMatrixWorld()
    light.sun.value.copy(SUN).transformDirection(camera.matrixWorldInverse); light.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse)
    this.pixel.value = sight.look.d / sight.focal
    for (const { mesh, line, at, v, off, y: high } of this.fliers) {
      const n = line.length - 2, u = (at + now * v * 3) % n, i = Math.floor(u), k = u - i, a = line[i], b = line[i + 1], ahead = line[Math.min(n, i + 9)], back = line[Math.max(0, i - 5)], dx = ahead[0] - back[0], dz = ahead[2] - back[2], d = Math.hypot(dx, dz) || 1, fade = Math.min(1, u / 14, (n - u) / 14)
      mesh.position.set(a[0] + (b[0] - a[0]) * k - dz / d * off, a[1] + high + Math.sin(now * .7 + at) * .16, a[2] + (b[2] - a[2]) * k + dx / d * off); mesh.rotation.y = Math.atan2(dx, dz); mesh.visible = fade > .02; mesh.scale.setScalar(mesh.userData.size ??= mesh.scale.x); mesh.scale.multiplyScalar(Math.max(.01, fade))
    }
    for (const { mesh, v } of this.turning) mesh.rotation.y = now * v
    renderer.setRenderTarget(null); renderer.render(this.scene, camera)
    this.bloom?.draw(renderer, this.scene, camera, .62 * this.quality.glow)
    this.stale = false
    // Gives way when the machine cannot keep up. A single very long frame counts for no more than a slow one.
    if (this.quality.auto && !still && document.hasFocus()) { this.slow = Math.max(0, this.slow + (real > .034 ? Math.min(3, real / .034) : -1)); if (this.slow > 50 && this.ratio > .7) { this.slow = 0; this.ratio = Math.max(.7, this.ratio * .78); this.resize(this.width, this.height) } }
  }
  dispose() {
    this.gone = true; this.canvas.removeEventListener('webglcontextrestored', this.again)
    for (const thing of this.trash) thing.dispose(); for (const kit of this.kits) kit.dispose()
    this.bloom?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss()
  }
}
/** A piece of rock adrift: flat on top, ragged below. */
function rock() {
  const geometry = new THREE.IcosahedronGeometry(1, 3), at = geometry.getAttribute('position') as THREE.BufferAttribute, v = new THREE.Vector3()
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i); const bump = Math.sin(v.x * 5.1 + v.z * 3.7) * Math.cos(v.z * 4.6 - v.y * 3.1) * .13 + Math.sin(v.x * 11 + v.y * 9 + v.z * 7) * .05
    if (v.y > 0) v.y *= .13; else { const k = -v.y; v.y = -k * (.62 + .5 * k); v.x *= 1 - k * .24; v.z *= 1 - k * .24 }
    at.setXYZ(i, v.x * (1 + bump), v.y * (1 + bump * 2), v.z * (1 + bump))
  }
  return geometry
}
