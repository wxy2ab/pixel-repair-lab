// Everything an army can put around its core, and the short shows after a victory. Made here from a few simple bodies, so it
// costs next to nothing beside a battle. The battle and the preview of the outfit use the same class.
import * as THREE from 'three'
import { SHINING } from '../../../src/web/minigames/star-claw/bloom'
import { EMBLEMS, type EmblemId } from './emblems'
import type { FlagId, OrnamentId, VictoryId } from './wardrobe'

export interface Finds { ornament?: OrnamentId; flag?: FlagId; emblem?: EmblemId; victory?: VictoryId }
export interface Spot { x: number; y: number; /** Radius of the core and height of its model. */ r: number; top: number }
const TURN = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0)
const smooth = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k) }
/** Adds light and leaves the opacity of the picture alone, so nothing dark shows around it where the page lies behind. */
export const GLOW = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const
/** The same scatter every time. */
const rough = (k: number) => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }

/** Specks of light that are thrown once and then fly by themselves on the graphics card. */
class Sparks {
  private readonly geometry = new THREE.BufferGeometry()
  private readonly material: THREE.ShaderMaterial
  readonly points: THREE.Points
  private next = 0
  private readonly size = new THREE.Vector2()
  constructor(private readonly count: number) {
    for (const [name, wide] of [['position', 3], ['flight', 3], ['tone', 3], ['life', 4]] as const) this.geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * wide).fill(name === 'life' ? -99 : 0), wide).setUsage(THREE.DynamicDrawUsage))
    this.material = new THREE.ShaderMaterial({ ...GLOW, uniforms: { uNow: { value: 0 }, uHalf: { value: 400 } },
      vertexShader: `attribute vec3 flight; attribute vec3 tone; attribute vec4 life; uniform float uNow; uniform float uHalf; varying vec4 vTone;
        void main() {
          float age = uNow - life.x, k = age / life.y;
          vec3 p = position + flight * (1. - exp(-1.7 * age)) / 1.7 - vec3(0., .5 * life.w * age * age, 0.);
          vTone = vec4(tone, step(0., age) * step(k, 1.) * min(1., (1. - k) * 1.8) * min(1., age * 9. + .25));
          gl_Position = vTone.a > 0. ? projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.) : vec4(9., 9., 9., 1.);
          gl_PointSize = clamp(length(modelMatrix[0].xyz) * life.z * (1. - .45 * k) * projectionMatrix[1][1] * uHalf / gl_Position.w, 1.5, 160.);
        }`,
      fragmentShader: `varying vec4 vTone; void main() { float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float a = pow(1. - d, 2.2); gl_FragColor = vec4(mix(vTone.rgb, vec3(1.), smoothstep(.5, 1., a) * .8) * a * vTone.a, 1.); }` })
    this.points = new THREE.Points(this.geometry, this.material); this.points.frustumCulled = false; this.points.renderOrder = 7; this.points.layers.enable(SHINING)
    // Seen through any camera and in any picture, a speck covers as many metres as it should.
    this.points.onBeforeRender = renderer => { this.material.uniforms.uHalf.value = (renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(this.size).y) / 2; this.material.uniformsNeedUpdate = true }
  }
  throw(at: THREE.Vector3Like, way: THREE.Vector3Like, tone: THREE.Color, size: number, seconds: number, fall: number, now: number) {
    const i = this.next, { position, flight, tone: tones, life } = this.geometry.attributes as Record<string, THREE.BufferAttribute>
    this.next = (i + 1) % this.count
    position.setXYZ(i, at.x, at.y, at.z); flight.setXYZ(i, way.x, way.y, way.z); tones.setXYZ(i, tone.r, tone.g, tone.b); life.setXYZW(i, now, seconds, size, fall)
    position.needsUpdate = flight.needsUpdate = tones.needsUpdate = life.needsUpdate = true
  }
  tick(now: number) { this.material.uniforms.uNow.value = now }
  dispose() { this.geometry.dispose(); this.material.dispose() }
}

/** An empty sheet for a picture that is drawn only once. */
export const sheet = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!
/** Keeps the finished picture as plain numbers. The sheet itself is blank as soon as the browser takes the graphics card away from a page in the background. */
export function kept(g: CanvasRenderingContext2D): THREE.Texture {
  const texture = new THREE.Texture(g.getImageData(0, 0, g.canvas.width, g.canvas.height)); texture.needsUpdate = true
  return texture
}
/** Cuts cloth out of a picture and prints the sign of the army on it. */
function cloth(shape: FlagId, paint: string, lamp: string, emblem?: EmblemId): THREE.Texture {
  const tall = shape === 'banner' || shape === 'sail', [w, h] = tall ? [192, 384] : [384, 224], g = sheet(w, h)
  const edge = new Path2D(shape === 'pennant' ? `M0 6L${w - 6} ${h / 2}L0 ${h - 6}Z` : shape === 'swallow' ? `M0 6H${w - 4}L${w - 88} ${h / 2}L${w - 4} ${h - 6}H0Z` : shape === 'twin' ? `M0 6H${w - 60}Q${w - 4} ${h / 2} ${w - 60} ${h - 6}H0Z`
    : shape === 'banner' ? `M6 0H${w - 6}V${h - 70}L${w / 2} ${h - 4}L6 ${h - 70}Z` : `M6 ${h - 8}Q20 ${h * .3} ${w * .45} 6Q${w + 30} ${h * .45} ${w * .72} ${h - 8}Z`)
  const base = new THREE.Color(paint), shade = (k: number) => '#' + base.clone().multiplyScalar(k).getHexString(), fill = tall ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0)
  fill.addColorStop(0, shade(.5)); fill.addColorStop(.55, shade(.95)); fill.addColorStop(1, shade(.62))
  g.fillStyle = fill; g.fill(edge); g.save(); g.clip(edge)
  g.strokeStyle = lamp; g.globalAlpha = .9; g.lineWidth = 12; g.stroke(edge)
  // Two thin bands woven in along the staff.
  g.globalAlpha = .4; g.fillStyle = lamp; if (tall) { g.fillRect(0, h * .1, w, 5); g.fillRect(0, h * .1 + 12, w, 3) } else { g.fillRect(w * .09, 0, 5, h); g.fillRect(w * .09 + 12, 0, 3, h) }
  g.restore()
  if (emblem) { const size = tall ? 118 : shape === 'pennant' ? 108 : 138, [cx, cy] = shape === 'pennant' ? [w * .32, h / 2] : tall ? [shape === 'sail' ? w * .52 : w / 2, h * .46] : [w * .45, h / 2]; g.translate(cx - size / 2, cy - size / 2); g.scale(size / 24, size / 24); g.fillStyle = lamp; g.fill(new Path2D(EMBLEMS[emblem].path), 'evenodd') }
  const texture = kept(g); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4
  return texture
}
function seal(emblem: EmblemId): THREE.Texture {
  const g = sheet(256, 256), path = new Path2D(EMBLEMS[emblem].path)
  g.translate(38, 38); g.scale(7.5, 7.5); g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 16; g.globalAlpha = .75; g.fill(path, 'evenodd'); g.shadowBlur = 0; g.globalAlpha = 1; g.fill(path, 'evenodd')
  return kept(g)
}

/** A curved blade that stands up from the ground and closes over the middle. */
function talon(high: number, reach: number, wide: number): THREE.BufferGeometry {
  const steps = 14, ring = 5, xyz: number[] = [], faces: number[] = []
  for (let i = 0; i <= steps; i++) {
    const k = i / steps, a = k * 1.9, out = reach * (1 - Math.max(0, k - .1) ** 1.7 * .82), y = Math.sin(Math.min(Math.PI / 2, a * .86)) * high, w = wide * (1 - k) ** .7 + .03
    for (let n = 0; n < ring; n++) { const t = n / ring * TURN; xyz.push(Math.cos(t) * w * .62, y + Math.sin(t) * w * .3 * k, out + Math.sin(t) * w) }
  }
  for (let i = 0; i < steps; i++) for (let n = 0; n < ring; n++) { const a = i * ring + n, b = i * ring + (n + 1) % ring; faces.push(a, a + ring, b, b, a + ring, b + ring) }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); geometry.setIndex(faces)
  const flat = geometry.toNonIndexed(); geometry.dispose(); flat.computeVertexNormals()
  return flat
}

/** Light without a body: a sheet with a pattern of its own that adds to what lies behind it. */
const LIGHT = { ...GLOW, side: THREE.DoubleSide } as const
/** Seconds a victory show lasts. The battle hands over to its report after not quite two. */
export const SHOW = 2.6

export class Finery {
  readonly group = new THREE.Group()
  /** What turns with the camera, so flags never hide the core. */
  private readonly front = new THREE.Group()
  private readonly trash: { dispose: () => void }[] = []
  private readonly moves: ((now: number, dt: number) => void)[] = []
  private readonly paint: THREE.Color; private readonly lamp: THREE.Color
  private readonly metal: THREE.MeshLambertMaterial; private readonly shine: THREE.MeshBasicMaterial
  private readonly sparks = new Sparks(900)
  private now = 0; private began = -1
  private show: { at: Spot; step: (age: number, dt: number) => void; clear: () => void } | null = null
  constructor(private readonly finds: Finds, private readonly at: Spot, paint: string, lamp: string, private readonly calm: boolean) {
    this.paint = new THREE.Color(paint); this.lamp = new THREE.Color(lamp)
    this.metal = this.keep(new THREE.MeshLambertMaterial({ color: this.paint.clone().lerp(new THREE.Color('#c9d6ea'), .45).multiplyScalar(.8), flatShading: true })); this.shine = this.keep(new THREE.MeshBasicMaterial({ color: this.lamp }))
    this.keep(this.sparks); this.group.position.set(at.x, 0, at.y); this.group.add(this.front, this.sparks.points)
    if (finds.ornament) this[finds.ornament]()
    if (finds.flag) this.fly(finds.flag, paint, lamp)
    if (finds.emblem) this.hang(finds.emblem)
    this.update(0, 0)
  }
  private keep<T extends { dispose: () => void }>(thing: T) { this.trash.push(thing); return thing }
  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = this.group, /** Shadows are drawn anew only when something is built, so whatever moves has none. */ still = true) {
    const mesh = new THREE.Mesh(geometry, material)
    if (material === this.shine || material.blending === GLOW.blending) mesh.layers.enable(SHINING); else mesh.castShadow = still
    parent.add(mesh); return mesh
  }
  /** Soft light around something small. */
  private halo(size: number, parent: THREE.Object3D, strength = .5) {
    const material = this.keep(new THREE.SpriteMaterial({ color: this.lamp.clone().multiplyScalar(strength), map: this.dot, ...GLOW })), sprite = new THREE.Sprite(material)
    sprite.scale.setScalar(size); sprite.layers.enable(SHINING); parent.add(sprite); return sprite
  }
  private spot: THREE.Texture | null = null
  private get dot() {
    if (this.spot) return this.spot
    const n = 48, data = new Uint8Array(n * n * 4)
    for (let i = 0; i < n * n; i++) { const d = Math.hypot(i % n - n / 2 + .5, Math.floor(i / n) - n / 2 + .5) / (n / 2), a = Math.max(0, 1 - d) ** 2 * 255; data.set([a, a, a, 255], i * 4) }
    const map = new THREE.DataTexture(data, n, n); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true
    return this.spot = this.keep(map)
  }

  // ---- around the core ----------------------------------------------------------------------
  private lanterns() {
    const cage = this.keep(new THREE.CylinderGeometry(.16, .3, .22, 6)), light = this.keep(new THREE.OctahedronGeometry(.36)), ring = new THREE.Group(), n = 8
    light.scale(1, 1.35, 1); this.group.add(ring)
    const all = Array.from({ length: n }, (_, k) => { const one = new THREE.Group(), a = k / n * TURN; one.position.set(Math.cos(a) * 6.1, 0, Math.sin(a) * 6.1); this.mesh(light, this.shine, one); this.mesh(cage, this.metal, one, false).position.y = .56; const foot = this.mesh(cage, this.metal, one, false); foot.position.y = -.56; foot.rotation.x = Math.PI; this.halo(2.6, one, .42); ring.add(one); return one })
    this.moves.push(now => { ring.rotation.y = now * .12; all.forEach((one, k) => { one.position.y = 3.1 + Math.sin(now * .9 + k * 1.7) * .32 + (k % 2) * .7 }) })
  }
  private crystals() {
    const shard = this.keep(new THREE.ConeGeometry(.34, 1.7, 5)), stone = this.keep(new THREE.MeshLambertMaterial({ color: this.lamp.clone().lerp(this.paint, .45), emissive: this.lamp, emissiveIntensity: .3, flatShading: true }))
    for (let k = 0; k < 27; k++) {
      const a = (Math.floor(k / 3) + (rough(k) - .5) * .42) / 9 * TURN, big = k % 3 ? .45 + rough(k + 9) * .4 : 1 + rough(k + 4) * .55, d = 5.95 + rough(k + 2) * .35, mesh = this.mesh(shard, stone)
      mesh.position.set(Math.cos(a) * d, .6 * big, Math.sin(a) * d); mesh.scale.set(.8 * big ** .6, big, .8 * big ** .6); mesh.quaternion.setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a) * (.3 + rough(k) * .4), 1, Math.sin(a) * (.3 + rough(k + 6) * .4)).normalize())
    }
    let next = 0
    this.moves.push(now => {
      stone.emissiveIntensity = .3 + .12 * Math.sin(now * 1.3)
      if (this.calm || now < next) return
      next = now + .3
      if (this.show) return
      const a = Math.random() * TURN; this.sparks.throw({ x: Math.cos(a) * 6.1, y: 1, z: Math.sin(a) * 6.1 }, { x: 0, y: 1.1, z: 0 }, this.lamp, .3, 2, 0, now)
    })
  }
  private orbit() {
    const wire = this.keep(new THREE.TorusGeometry(1, .012, 5, 96)), bead = this.keep(new THREE.IcosahedronGeometry(.27, 1))
    for (const [r, tip, lean, pace] of [[6.4, .42, 0, .5], [5.8, -.36, .5, -.72]] as const) {
      const plane = new THREE.Group(); plane.position.y = this.at.top * .62; plane.rotation.set(Math.PI / 2 + tip, lean, 0); this.group.add(plane)
      const hoop = this.mesh(wire, this.metal, plane, false); hoop.scale.setScalar(r); const fine = this.mesh(wire, this.shine, plane); fine.scale.setScalar(r * .965)
      const runner = new THREE.Group(); plane.add(runner); this.mesh(bead, this.shine, runner); this.halo(2.4, runner, .5)
      this.moves.push(now => { const a = now * pace; runner.position.set(Math.cos(a) * r, Math.sin(a) * r, 0) })
    }
  }
  private claws() {
    const blade = this.keep(talon(this.at.top + 1.6, 6, .62)), vein = this.keep(talon(this.at.top + 1.35, 6.32, .2))
    for (const turn of [.5, .5 + 1 / 3, .5 - 1 / 3]) { const one = new THREE.Group(); one.rotation.y = turn * TURN; this.mesh(blade, this.metal, one); this.mesh(vein, this.shine, one); this.front.add(one) }
  }
  private beacon() {
    const material = this.keep(new THREE.ShaderMaterial({ ...LIGHT, uniforms: { tone: { value: this.lamp } }, vertexShader: 'varying float vFar; varying vec3 vN; varying vec3 vE; void main() { vFar = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform vec3 tone; varying float vFar; varying vec3 vN; varying vec3 vE; void main() { gl_FragColor = vec4(tone * .3 * vFar * vFar * pow(abs(normalize(vN).z), 1.6), 1.); }' }))
    const cone = this.keep(new THREE.CylinderGeometry(.16, 1.9, 13, 24, 1, true).translate(0, -6.5, 0)), lens = this.keep(new THREE.IcosahedronGeometry(.42, 1)), hood = this.keep(new THREE.CylinderGeometry(.2, .62, .34, 6)), head = new THREE.Group(), y = this.at.top + .7
    head.position.y = y; this.group.add(head); this.mesh(lens, this.shine, head); this.mesh(hood, this.metal, head, false).position.y = .55; this.halo(3.2, head, .55)
    for (const side of [0, Math.PI]) { const beam = this.mesh(cone, material, head), arm = new THREE.Group(); arm.rotation.y = side; beam.rotation.z = Math.PI / 2 + .13; arm.add(beam); head.add(arm); beam.renderOrder = 6 }
    this.moves.push(now => { head.rotation.y = now * .55 })
  }
  private moons() {
    const wire = this.keep(new THREE.TorusGeometry(1, .009, 5, 96)), pale = this.keep(new THREE.MeshLambertMaterial({ color: this.lamp.clone().lerp(new THREE.Color('#8f9bb0'), .55), emissive: this.lamp, emissiveIntensity: .12, flatShading: true }))
    for (const [r, size, high, pace, tip] of [[6.6, .82, 1.2, .3, .2], [5, .5, 2.4, -.46, -.26]] as const) {
      // Dents make a moon out of a ball.
      const ball = this.keep(new THREE.IcosahedronGeometry(size, 3)), p = ball.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), dents = Array.from({ length: 7 }, (_, k) => new THREE.Vector3(rough(k) - .5, rough(k + 20) - .5, rough(k + 40) - .5).normalize())
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const deep = Math.max(...dents.map((o, k) => smooth(.86 + .02 * (k % 4), 1, v.dot(o)))); v.multiplyScalar(size * (1 - deep * .14)); p.setXYZ(i, v.x, v.y, v.z) }
      ball.computeVertexNormals()
      const plane = new THREE.Group(); plane.position.y = this.at.top * .72 + high; plane.rotation.set(Math.PI / 2 + tip, 0, 0); this.group.add(plane); this.mesh(wire, this.shine, plane).scale.setScalar(r)
      const moon = this.mesh(ball, pale, plane, false); this.moves.push(now => { moon.position.set(Math.cos(now * pace) * r, Math.sin(now * pace) * r, 0); moon.rotation.z = now * .4 })
    }
  }

  // ---- cloth and sign ------------------------------------------------------------------------
  private fly(kind: FlagId, paint: string, lamp: string) {
    const map = this.keep(cloth(kind, paint, lamp, this.finds.emblem)), stuff = this.keep(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: .5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .28 }))
    const tall = kind === 'banner' || kind === 'sail', high = kind === 'sail' ? 9.6 : kind === 'banner' ? 9 : 8.6, [w, h] = kind === 'sail' ? [3.3, 6] : kind === 'banner' ? [2, 4] : kind === 'twin' ? [3, 1.7] : [3.7, 2.15]
    const pole = this.keep(new THREE.CylinderGeometry(.07, .12, high, 6).translate(0, high / 2, 0)), tip = this.keep(new THREE.OctahedronGeometry(.24)), foot = this.keep(new THREE.CylinderGeometry(.34, .5, .34, 6)), bar = this.keep(new THREE.CylinderGeometry(.05, .05, w + .3, 5).rotateZ(Math.PI / 2))
    // Behind the core and to both sides of it, as the camera sees it.
    for (const side of [-1, 1]) {
      const mast = new THREE.Group(); mast.position.set(side * 5.1, 0, -3.5); this.front.add(mast)
      this.mesh(pole, this.metal, mast); this.mesh(foot, this.metal, mast).position.y = .17; this.mesh(tip, this.shine, mast).position.y = high + .2
      if (kind === 'banner') this.mesh(bar, this.metal, mast).position.y = high - .25
      for (const low of kind === 'twin' ? [0, 2] : [0]) {
        const sheet = this.keep(new THREE.PlaneGeometry(w, h, 14, 8)), still = Float32Array.from(sheet.attributes.position.array), p = sheet.attributes.position as THREE.BufferAttribute, flag = this.mesh(sheet, stuff, mast)
        // Cloth on a staff streams away from the core; a banner hangs in front of its bar.
        flag.position.set(tall && kind !== 'sail' ? 0 : side * (w / 2 + .06), high - .3 - h / 2 - low, kind === 'banner' ? .12 : 0); if (side < 0 && kind !== 'banner') flag.scale.x = -1
        flag.customDepthMaterial = this.keep(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: THREE.DoubleSide }))
        const wave = (now: number) => {
          for (let i = 0; i < p.count; i++) {
            const x = still[i * 3], y = still[i * 3 + 1], u = Math.max(0, kind === 'banner' ? .5 - y / h : x / w + .5), t = now * 3.1 + side * .8 + low
            p.setXYZ(i, x - (kind === 'banner' ? 0 : u * u * .16), y - (kind === 'banner' ? 0 : u * u * .22), Math.sin(u * 5.4 - t) * .34 * u ** .8 + Math.sin(u * 9 - t * 1.6 + y) * .1 * u + (kind === 'sail' ? Math.sin((y / h + .5) * Math.PI) * .5 : 0))
          }
          p.needsUpdate = true; sheet.computeVertexNormals()
        }
        wave(.6); this.moves.push(wave)
      }
    }
  }
  /** The sign of the army stands over the core as a figure of light. */
  private hang(emblem: EmblemId) {
    const map = this.keep(seal(emblem)), material = this.keep(new THREE.SpriteMaterial({ map, color: this.lamp.clone().multiplyScalar(.85), ...GLOW })), sign = new THREE.Sprite(material), y = this.at.top + 4.4
    sign.scale.setScalar(3.7); sign.position.y = y; sign.renderOrder = 6; sign.layers.enable(SHINING); this.group.add(sign)
    this.moves.push(now => { sign.position.y = y + Math.sin(now * .8) * .16; material.opacity = .86 + .1 * Math.sin(now * 1.7) })
  }

  // ---- after the victory -----------------------------------------------------------------------
  /** Plays the victory show once around a spot, usually where the core of the enemy stood. */
  /** `size` 1 fills the stage of the preview. A battlefield seen from far above asks for more. */
  celebrate(at: Spot = this.at, size = 1) {
    this.end()
    const { victory } = this.finds
    if (!victory) return
    const stage = new THREE.Group(), own: { dispose: () => void }[] = []
    stage.position.set(at.x - this.at.x, 0, at.y - this.at.y); stage.scale.setScalar(size); stage.add(this.sparks.points); this.group.add(stage)
    const step = this.shows[victory]({ stage, keep: thing => { own.push(thing); return thing }})
    this.began = 0; this.show = { at, step, clear: () => { this.group.remove(stage); this.group.add(this.sparks.points); for (const thing of own) thing.dispose() } }
  }
  private end() { this.show?.clear(); this.show = null; this.began = -1 }
  get playing() { return !!this.show }
  private readonly shows: Record<VictoryId, (o: { stage: THREE.Group; keep: <T extends { dispose: () => void }>(thing: T) => T }) => (age: number, dt: number) => void> = {
    // Shells climb from all around and open above the field, one after the other.
    salute: () => {
      const tones = [this.lamp, this.paint.clone().lerp(this.lamp, .35), new THREE.Color('#ffe2a4')], shells = Array.from({ length: this.calm ? 3 : 9 }, (_, k) => { const a = k * 2.4, d = 3 + rough(k) * 9; return { at: k * .15, x: Math.cos(a) * d, z: Math.sin(a) * d * .8, high: 9 + rough(k + 5) * 6, state: 0 } })
      return age => shells.forEach((o, k) => {
        if (!o.state && age >= o.at) { o.state = 1; for (let i = 0; i < 7; i++) this.sparks.throw({ x: o.x, y: i * .3, z: o.z }, { x: 0, y: (o.high - 1) * 2.7 - i, z: 0 }, tones[2], .55, .42, 0, this.now) }
        if (o.state === 1 && age >= o.at + .4) { o.state = 2; const tone = tones[k % 3]; for (let i = 0; i < 46; i++) { const u = 1 - 2 * (i + .5) / 46, a = i * 2.39996, r = Math.sqrt(1 - u * u), v = 10.5 + rough(k) * 4; this.sparks.throw({ x: o.x, y: o.high, z: o.z }, { x: Math.cos(a) * r * v, y: u * v, z: Math.sin(a) * r * v }, tone, .8, .85 + rough(i) * .5, 3.4, this.now) } for (let i = 0; i < 4; i++) this.sparks.throw({ x: o.x, y: o.high, z: o.z }, { x: 0, y: 0, z: 0 }, tone, 4.4, .24, 0, this.now) }
      })
    },
    // Paper lanterns rise out of the dust where the core stood.
    lanterns: ({ stage, keep }) => {
      const n = 46, body = keep(new THREE.CylinderGeometry(.5, .34, .86, 6)), paper = keep(new THREE.MeshBasicMaterial({ color: '#ffd9a0' })), mesh = keep(new THREE.InstancedMesh(body, paper, n)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), warm = new THREE.Color('#ffcf8a')
      mesh.frustumCulled = false; mesh.layers.enable(SHINING); stage.add(mesh); for (let k = 0; k < n; k++) mesh.setColorAt(k, k % 3 ? warm : this.lamp)
      const glow = keep(new THREE.SpriteMaterial({ map: this.dot, color: warm.clone().multiplyScalar(.34), ...GLOW })), halos = Array.from({ length: n }, () => { const o = new THREE.Sprite(glow); o.layers.enable(SHINING); stage.add(o); return o })
      return age => {
        for (let k = 0; k < n; k++) {
          const t = Math.max(0, age - rough(k + 3) * .55), a = k * 2.39996, d = 1.5 + 12 * Math.sqrt((k + .5) / n), rise = (1 - Math.exp(-1.5 * t)) * (7 + rough(k) * 9) + t * 1.2, size = smooth(0, .3, t) * (.75 + rough(k + 8) * .5) * (1 - smooth(SHOW - .4, SHOW, age))
          v.set(Math.cos(a) * d + Math.sin(t * 1.6 + k) * .5, rise, Math.sin(a) * d * .85); q.setFromAxisAngle(UP, k + t * .5); mesh.setMatrixAt(k, m.compose(v, q, s.setScalar(size || .001))); halos[k].position.copy(v); halos[k].scale.setScalar(4 * size)
        }
        mesh.instanceMatrix.needsUpdate = true
      }
    },
    // Three curtains of light unfold over the field.
    aurora: ({ stage, keep }) => {
      const uniforms = { uAge: { value: 0 }, uLow: { value: this.lamp.clone().lerp(new THREE.Color('#59c9d8'), .5) }, uHigh: { value: new THREE.Color('#8d74e0') } }
      const material = keep(new THREE.ShaderMaterial({ ...LIGHT, uniforms, vertexShader: `uniform float uAge; varying vec2 vUv; void main() { vUv = uv; vec3 p = position; p.z += sin(uv.x * 9. + uAge * 1.9 + position.z) * 1.7 + sin(uv.x * 21. - uAge * 2.6) * .6; p.y *= smoothstep(0., .8, uAge); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
        fragmentShader: `uniform float uAge; uniform vec3 uLow; uniform vec3 uHigh; varying vec2 vUv; void main() { float folds = .55 + .45 * sin(vUv.x * 46. + sin(vUv.x * 13. + uAge * 2.) * 2.6 + uAge * 1.5), foot = smoothstep(0., .1, vUv.y), top = pow(1. - vUv.y, 1.4), ends = smoothstep(0., .22, vUv.x) * smoothstep(1., .78, vUv.x);
          float shown = smoothstep(0., .5, uAge) * (1. - smoothstep(${(SHOW - .7).toFixed(2)}, ${SHOW.toFixed(2)}, uAge)); gl_FragColor = vec4(mix(uLow, uHigh, smoothstep(.1, .8, vUv.y)) * folds * foot * top * ends * shown * .8, 1.); }` }))
      ;([[-7, 34, 15], [-1, 40, 18], [6, 30, 13]] as const).forEach(([z, wide, high], k) => { const sheet = this.mesh(keep(new THREE.PlaneGeometry(wide, high, 60, 1).translate(k * 2 - 2, high / 2 + 1, z)), material, stage); sheet.renderOrder = 6 })
      return age => { uniforms.uAge.value = age }
    },
    // Shooting stars come in at a slant and burst on the ground.
    meteors: ({ stage, keep }) => {
      const n = this.calm ? 8 : 26, tail = keep(new THREE.ShaderMaterial({ ...LIGHT, uniforms: { tone: { value: this.lamp } }, vertexShader: 'varying float vK; void main() { vK = uv.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 tone; varying float vK; void main() { gl_FragColor = vec4(mix(tone, vec3(1.), pow(vK, 6.)) * pow(vK, 2.2), 1.); }' }))
      const mesh = keep(new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(.2, .02, 7, 6, 1, true).translate(0, -3.5, 0)), tail, n)), way = new THREE.Vector3(.62, -1, .3).normalize(), q = new THREE.Quaternion().setFromUnitVectors(UP, way), m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), hit = new Set<number>(), warm = new THREE.Color('#ffe9c4')
      mesh.frustumCulled = false; mesh.layers.enable(SHINING); mesh.renderOrder = 6; stage.add(mesh)
      return age => {
        for (let k = 0; k < n; k++) {
          const t = (age - k * .058) / .42, a = k * 2.39996, d = 13 * Math.sqrt((k + .5) / n), tx = Math.cos(a) * d, tz = Math.sin(a) * d * .8, back = 30 * (1 - t)
          v.set(tx, 0, tz).addScaledVector(way, -back); mesh.setMatrixAt(k, m.compose(v, q, s.setScalar(t > 0 && t < 1 ? 1 : .0001)))
          if (t >= 1 && !hit.has(k)) { hit.add(k); this.sparks.throw({ x: tx, y: .6, z: tz }, { x: 0, y: 0, z: 0 }, this.lamp, 5, .3, 0, this.now); for (let i = 0; i < 13; i++) { const b = i * 2.4 + k; this.sparks.throw({ x: tx, y: .4, z: tz }, { x: Math.cos(b) * (3 + rough(i) * 5), y: 4 + rough(i + k) * 7, z: Math.sin(b) * (3 + rough(i) * 5) }, i % 3 ? this.lamp : warm, .5, .5 + rough(i) * .5, 9, this.now) } }
        }
        mesh.instanceMatrix.needsUpdate = true
      }
    },
    // Three strokes of light tear across the field: the sign of the legion.
    claw: ({ stage, keep }) => {
      const strokes = [-1, 0, 1].map(k => {
        const material = keep(new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uAge: { value: -1 }, tone: { value: this.lamp } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
          fragmentShader: `uniform float uAge; uniform vec3 tone; varying vec2 vUv; void main() { float drawn = smoothstep(vUv.x, vUv.x + .08, uAge / .2), left = 1. - smoothstep(.5, 1.5, uAge + (1. - vUv.x) * .3), wide = pow(sin(vUv.x * 3.1416), .55), d = abs(vUv.y - .5) * 2. / max(.02, wide * mix(1., .4, smoothstep(.3, 1.4, uAge)));
            float body = 1. - smoothstep(.5, 1., d), core = 1. - smoothstep(0., .42, d); gl_FragColor = vec4((tone * body * .95 + vec3(core * .6)) * drawn * left, 1.); }` }))
        const long = 25 - Math.abs(k) * 5, sheet = new THREE.PlaneGeometry(long, 2.5, 40, 1), p = sheet.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < p.count; i++) { const u = p.getX(i) / long; p.setY(i, p.getY(i) + (.25 - u * u) * 9 + k * 5.4 - 1) }
        const mesh = this.mesh(keep(sheet), material, stage); mesh.rotation.set(-Math.PI / 2 + .35, 0, -.62); mesh.position.y = 2.6; mesh.renderOrder = 7
        return { material, k, long, mesh }
      }), v = new THREE.Vector3()
      let thrown = 0
      return age => strokes.forEach(({ material, k, long, mesh }, i) => {
        const t = age - .1 - i * .19; material.uniforms.uAge.value = t
        if (t < 0 || thrown > i) return
        thrown = i + 1; mesh.updateMatrix()
        for (let n = 0; n < 60; n++) { const u = n / 60 - .5; v.set(u * long, (.25 - u * u) * 9 + k * 5.4 - 1, 0).applyMatrix4(mesh.matrix); this.sparks.throw({ x: v.x, y: v.y, z: v.z }, { x: 5 + rough(n) * 7, y: 2 + rough(n + 9) * 7, z: -3 - rough(n + 4) * 5 }, this.lamp, .6, .5 + rough(n + 2) * .8, 7, this.now) }
      })
    },
  }

  /** `turn` is how far the camera is turned about the vertical axis. */
  update(dt: number, turn: number) {
    this.now += dt; this.sparks.tick(this.now); this.front.rotation.y = -turn
    if (!this.calm || !dt) for (const move of this.moves) move(this.calm ? 1 : this.now, dt)
    if (!this.show) return
    this.began += dt
    if (this.began > SHOW) this.end(); else this.show.step(this.began, dt)
  }
  dispose() { this.end(); this.group.removeFromParent(); for (const thing of this.trash) thing.dispose(); this.trash.length = 0 }
}
