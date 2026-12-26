// The picture on the stage: engine, camera, light and shadows, and everything that is hung into it. What happens there is decided in
// `stage.ts`; this file only knows how it looks.
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Engine } from '@babylonjs/core/Engines/engine'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent'
import '@babylonjs/core/Rendering/depthRendererSceneComponent'
import { Scene } from '@babylonjs/core/scene'
import type { Vec } from '../art/forge'
import { turn as turned } from '../art/pose'
import type { Quality } from '../scene/stage'
import { faceOf, type Doing } from './body'
import type { Figure } from './cast'
import { BLOTS, BONES, Lights, rgb, SPRITES, type Burning, type Rgb } from './shade'
import { Body, finished, meshOf, Tailor, type Shape } from './tailor'

/** A colour, and how strong it is. */
export type Tint = readonly [color: number, power: number]
/** How the air of a place looks: the great light, what comes from all sides, the haze, and the sky if one can see it. */
export interface Climate {
  /** A lamp at a spot that shines on another one, `wide` in radians, or light from far away. */
  key: { at?: Vec; to?: Vec; wide?: number; way?: Vec; reach?: number; color: number; power: number; area?: number }
  sky: Tint; ground: Tint; haze: Tint; glow: Tint; glowWay: Vec; air: readonly [from: number, thick: number]
  rim: Tint; rimWay: Vec
  heaven?: { zenith: Tint; cloud: Tint; stars: number; veils: number; clouds: number; fall: number; moon?: { way: Vec; size: number; hue: Tint }; /** Just above the ground, where that is not the air of the place itself: what one sees from a window. */ low?: Tint }
  motes?: { many: number; hue: Tint; size: number; drift: Vec; sway: number; box: Vec; from: Vec }
  /** How dark it is where things touch the ground. */
  dark: number
  /** What the whole picture is multiplied with, and how much of the glow of bright spots is seen. */
  exposure?: number; bloom?: number
}
/** What a place looks like from this much light on. Between two hours everything changes gradually: the sun rises with the light. */
export interface Hour { from: number; climate: Climate }
const SHADE = [0, 1024, 2048, 3072] as const
const many = (t: Tint): Rgb => rgb(t[0], t[1])
const between = (a: number, b: number, t: number) => a + (b - a) * t

/** Shapes that have been cut before: people meet again and again. The oldest go when there are too many. */
const cut = new Map<string, Shape>()
let kept = 0
export function shapeOf(key: string, figure: Pick<Figure, 'build' | 'rest'>): Shape {
  const known = cut.get(key)
  if (known) { cut.delete(key); cut.set(key, known); return known }
  const f = new Tailor()
  figure.build(f)
  const shape = finished(f, figure.rest)
  cut.set(key, shape); kept += shape.position.length
  for (const [old, { position }] of cut) { if (kept < 1.6e6 || old === key) break; cut.delete(old); kept -= position.length }
  return shape
}

/** Somebody or something in the picture. */
export class Puppet {
  readonly body: Body; readonly bones: number[]; readonly place = new Vector4(0, 0, 0, 1); readonly way = new Vector4(0, 0, 0, 1)
  readonly face: number[] = Array(20).fill(0); readonly eyes: number[] = Array(8).fill(0)
  readonly mine = new Vector4(0, 1, 0, 0)
  /** How high it is when it stands still. */
  top = 0
  constructor(readonly figure: Figure, readonly meshes: readonly Mesh[], private readonly materials: readonly ShaderMaterial[]) { this.body = new Body(figure.bones); this.bones = Array(BONES * 12).fill(0) }
  /** Puts it into the posture of what it is doing, at a spot in the world, turned about the upright axis. */
  show(d: Doing, x: number, y: number, z: number, yaw: number, size: number, lean = 0) {
    const { body, figure } = this, q = turned(yaw, lean)
    figure.pose(d, body); body.write(figure.rest, this.bones)
    if (figure.face) faceOf(figure.face, d, this.face, this.eyes)
    this.place.set(x, y, z, size); this.way.set(q[0], q[1], q[2], q[3])
  }
  set seen(v: boolean) { for (const mesh of this.meshes) mesh.setEnabled(v) }
  dispose() { for (const mesh of this.meshes) mesh.dispose(); for (const material of this.materials) material.dispose() }
}

export class View {
  readonly engine: AbstractEngine; readonly scene: Scene; readonly camera: FreeCamera; readonly lights: Lights
  readonly eye = new Vector3(0, 2, 8); readonly at = new Vector3(0, 1, 0)
  private readonly shadow: RenderTargetTexture | null = null; private readonly pipeline: DefaultRenderingPipeline | null = null
  private readonly lightView = new Matrix(); private readonly lightBox = new Matrix(); private readonly box = new Matrix()
  private readonly own: boolean
  private readonly sprites: number[] = Array(SPRITES * 8).fill(0); private readonly tints: number[] = Array(SPRITES * 4).fill(0); private readonly veils: number[] = Array(SPRITES * 8).fill(0); private readonly veilTints: number[] = Array(SPRITES * 4).fill(0); private readonly blots: number[] = Array(BLOTS * 4).fill(0)
  private halos = 0; private smokes = 0; private spots = 0; private frozen = false; private sky: ShaderMaterial | null = null; private under: ShaderMaterial | null = null
  private readonly hours: readonly Hour[]; private readonly climate: Climate
  /** `target` is a canvas, or an engine for whoever has none. */
  constructor(target: HTMLCanvasElement | AbstractEngine, readonly quality: Quality, hours: Climate | readonly Hour[]) {
    this.hours = 'key' in hours ? [{ from: 0, climate: hours }] : hours; this.own = 'getContext' in target
    const climate = this.climate = this.hours[0].climate
    const engine = this.engine = 'getContext' in target ? new Engine(target, quality === 1, { stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', audioEngine: false, loseContextOnDispose: true }, false) : target
    if (this.own && (engine as Engine).webGLVersion < 2) { engine.dispose(); throw new Error('webgl2') }
    const scene = this.scene = new Scene(engine), lights = this.lights = new Lights(quality), { haze } = climate, back = rgb(haze[0], haze[1])
    scene.useRightHandedSystem = true; scene.skipPointerMovePicking = true; scene.detachControl(); scene.autoClear = true; scene.clearColor = new Color4(back[0], back[1], back[2], 1); scene.blockMaterialDirtyMechanism = true; scene.skipFrustumClipping = true
    const camera = this.camera = new FreeCamera('eye', this.eye.clone(), scene)
    camera.inputs.clear(); camera.minZ = .12; camera.maxZ = 400
    if (quality > 0) {
      const size = Math.min(SHADE[quality], engine.getCaps().maxTextureSize), shadow = this.shadow = new RenderTargetTexture('shade', size, scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Constants.TEXTURE_NEAREST_SAMPLINGMODE, generateDepthBuffer: true, generateStencilBuffer: false })
      shadow.createDepthStencilTexture(Constants.LESS, true); shadow.noPrePassRenderer = true; shadow.renderList = []; shadow.renderParticles = false; shadow.ignoreCameraViewport = true
      shadow.onBeforeRenderObservable.add(() => scene.setTransformMatrix(this.lightView, this.lightBox))
      scene.customRenderTargets.push(shadow); lights.shadow = shadow; lights.shadeMap.x = 1 / size
      const post = this.pipeline = new DefaultRenderingPipeline('stage', true, scene, [camera]), image = post.imageProcessing
      post.samples = quality > 2 ? 4 : 1; post.fxaaEnabled = quality < 3; post.bloomEnabled = true; post.bloomThreshold = .95; post.bloomKernel = quality > 1 ? 84 : 48; post.bloomScale = quality > 1 ? .5 : .3
      image.toneMappingEnabled = true; image.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL; image.contrast = 1.1; image.vignetteEnabled = true; image.vignetteWeight = 2.1; image.vignetteStretch = .35; image.vignetteColor = new Color4(.01, .015, .04, 0)
    }
    this.light(1)
  }
  /** Turns the light of the place up or down: 0 leaves the night and the lamps, 1 is as bright as it gets here. Where the sun rises it does so with the light. `veil` darkens the whole picture for a moment. */
  light(level: number, veil = 0) {
    const { hours, lights: l } = this, several = hours.length > 1
    let k = 0
    while (k < hours.length - 1 && level >= hours[k + 1].from) k++
    const from = hours[k], next = hours[k + 1] ?? from, a = from.climate, b = next.climate, t = next === from ? 0 : Math.min(1, Math.max(0, (level - from.from) / (next.from - from.from)))
    const all = several ? 1 : .56 + .62 * level, air = several ? 1 : .66 + .4 * level, bright = several ? 1 : .54 + .62 * level
    const n = (f: (c: Climate) => number | undefined, other: number) => between(f(a) ?? other, f(b) ?? other, t), tint = (f: (c: Climate) => Tint, by: number): Rgb => { const x = many(f(a)), y = many(f(b)); return [between(x[0], y[0], t) * by, between(x[1], y[1], t) * by, between(x[2], y[2], t) * by] }
    const way = (f: (c: Climate) => Vec | undefined): Vec | undefined => { const x = f(a), y = f(b); return x && y ? [between(x[0], y[0], t), between(x[1], y[1], t), between(x[2], y[2], t)] : t < .5 ? x : y }
    l.sky.set(...tint(c => c.sky, all)); l.ground.set(...tint(c => c.ground, all)); l.haze.set(...tint(c => c.haze, air)); l.glow.set(...tint(c => c.glow, air)); l.rim.set(...tint(c => c.rim, all))
    l.glowWay.set(...way(c => c.glowWay)!).normalize(); l.rimWay.set(...way(c => c.rimWay)!).normalize(); l.air.x = n(c => c.air[0], 0); l.air.y = n(c => c.air[1], 0)
    const seen = n(c => c.exposure, 1) * (1 - veil)
    if (this.pipeline) { this.pipeline.imageProcessing.exposure = seen; this.pipeline.bloomWeight = n(c => c.bloom, .45) } else l.air.w = seen
    this.shine({ at: way(c => c.key.at), to: way(c => c.key.to), way: way(c => c.key.way), wide: n(c => c.key.wide, 1.9), reach: n(c => c.key.reach, 16), area: n(c => c.key.area, 12) }, tint(c => [c.key.color, c.key.power], bright))
    this.under?.setFloat('uDark', n(c => c.dark, .5))
    const near = (t < .5 ? a : b).heaven?.moon ?? a.heaven?.moon ?? b.heaven?.moon, night: Tint = [0, 0]
    if (this.sky && (a.heaven || b.heaven)) {
      const m = near ? new Vector3(...near.way).normalize() : Vector3.Up()
      this.sky.setVector3('uZenith', new Vector3(...tint(c => c.heaven?.zenith ?? night, 1))).setVector3('uCloud', new Vector3(...tint(c => c.heaven?.cloud ?? night, 1))).setVector4('uHeaven', new Vector4(n(c => c.heaven?.stars, 0), n(c => c.heaven?.veils, 0), n(c => c.heaven?.clouds, 0), n(c => c.heaven?.fall, 3)))
        .setVector4('uMoon', new Vector4(m.x, m.y, m.z, near?.size ?? 0)).setVector3('uMoonHue', new Vector3(...tint(c => c.heaven?.moon?.hue ?? night, 1)))
    }
  }
  private shine({ at, to = [0, 0, 0], wide, way, reach, area }: { at?: Vec; to?: Vec; way?: Vec; wide: number; reach: number; area: number }, color: Rgb) {
    const l = this.lights
    l.keyColor.set(color[0], color[1], color[2], reach)
    if (at) {
      const from = new Vector3(...at), there = new Vector3(...to), d = there.subtract(from).normalize()
      l.key.set(at[0], at[1], at[2], 1); l.cone.set(d.x, d.y, d.z, Math.cos(wide / 2))
      if (!this.shadow) return
      Matrix.LookAtRHToRef(from, there, Math.abs(d.y) > .97 ? new Vector3(0, 0, -1) : Vector3.Up(), this.lightView); Matrix.PerspectiveFovRHToRef(Math.min(2.6, wide * 1.04), 1, 2, reach, this.lightBox, true, false)
      l.shadeMap.z = 2 * Math.tan(Math.min(2.6, wide * 1.04) / 2) * l.shadeMap.x * 1.15; l.shadeMap.w = .0006
    } else {
      const sun = new Vector3(...way ?? [.4, .8, .3]).normalize(), there = new Vector3(...to)
      l.key.set(sun.x, sun.y, sun.z, 0)
      if (!this.shadow) return
      Matrix.LookAtRHToRef(there.add(sun.scale(60)), there, Math.abs(sun.y) > .98 ? Vector3.Right() : Vector3.Up(), this.lightView); Matrix.OrthoOffCenterRHToRef(-area, area, -area, area, 1, 130, this.lightBox)
      l.shadeMap.z = area * 2 * l.shadeMap.x * 1.2; l.shadeMap.w = .0011
    }
    l.shadeMap.y = 1.35; this.lightView.multiplyToRef(this.lightBox, l.shade)
  }

  // ---- what is hung into it ------------------------------------------------------------------------
  private casts(mesh: Mesh, depth: ShaderMaterial | null) { if (this.shadow && depth) { this.shadow.renderList!.push(mesh); this.shadow.setMaterialForRendering(mesh, depth) } }
  /** The land and the walls. `turf` is the colour of what grows, `middle` where the pattern of the floor has its centre, `snow` how high it begins to lie on the mountains and where it covers them,
   *  in the colour of `tone`, `air` what lies between here and there outside a window. */
  scenery(name: string, shape: Shape, { turf = 0x6f8552, tone = 0xffd79a, middle = [0, 0], snow, shadows = true, rim = .5, air }: { turf?: number; tone?: number; middle?: readonly [number, number]; snow?: readonly [from: number, till: number]; shadows?: boolean; rim?: number; air?: Tint } = {}): Mesh {
    const { lights, scene } = this, material = lights.scenery(scene), a = rgb(turf), b = rgb(tone)
    material.setVector3('uTeam', new Vector3(...a)).setVector3('uTone', new Vector3(...b)).setVector4('uMine', new Vector4(.3, rim, ...snow ?? middle)).setVector3('uHead', Vector3.Zero()).setVector4('uOwn', new Vector4(...many(air ?? [0, 0]), air ? 1 : 0))
    const mesh = meshOf(scene, name, shape, material, false)
    if (shadows) this.casts(mesh, this.shadow ? lights.sceneryDepth(scene) : null)
    this.frozen = false
    return mesh
  }
  puppet(figure: Figure, key: string, [team, tone]: readonly [number, number], seed: number): Puppet {
    const { lights, scene } = this, shape = shapeOf(key, figure), material = lights.figure(scene, !!figure.face), depth = this.shadow ? lights.figureDepth(scene) : null, mesh = meshOf(scene, key, shape, material, true), puppet = new Puppet(figure, [mesh], depth ? [material, depth] : [material]), { face } = figure
    puppet.top = shape.high[1]
    material.setArray4('uBones', puppet.bones).setVector4('uPlace', puppet.place).setVector4('uTurn', puppet.way).setVector3('uTeam', new Vector3(...rgb(team))).setVector3('uTone', new Vector3(...rgb(tone))).setVector4('uMine', puppet.mine)
    depth?.setArray4('uBones', puppet.bones).setVector4('uPlace', puppet.place).setVector4('uTurn', puppet.way)
    puppet.mine.set(seed, 1, 0, 0)
    if (face) { const h = figure.rest.spot(face.bone, face.at); material.setArray4('uFace', puppet.face).setArray3('uInk', face.ink.flatMap(c => [...rgb(c)])).setArray4('uEyes', puppet.eyes).setVector3('uHead', new Vector3(...h)) }
    this.casts(mesh, depth); this.frozen = false
    return puppet
  }
  /** Sky, dust in the air, halos and steam, and the dark spots under things. */
  air() {
    const { scene, lights, climate: { heaven, motes, dark }, engine } = this, quads = (count: number) => { const at: number[] = [], index: number[] = []; for (let k = 0; k < count; k++) { at.push(-1, -1, k, 1, -1, k, 1, 1, k, -1, 1, k); index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3) } return { at, index } }
    const mesh = (name: string, at: readonly number[], index: readonly number[], material: ShaderMaterial, order: number) => { const m = new Mesh(name, scene); m.setVerticesBuffer(new VertexBuffer(engine, Float32Array.from(at), 'position', false, undefined, 3)); m.setIndices(Uint32Array.from(index), at.length / 3); m.material = material; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.useVertexColors = false; m.alphaIndex = order; return m }
    if (heaven) {
      const material = this.sky = lights.heaven(scene).setVector4('uOwn', new Vector4(...many(heaven.low ?? [0, 0]), heaven.low ? 1 : 0)), box = [-1, -1, -1, 1, -1, -1, 1, 1, -1, -1, 1, -1, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1]
      mesh('heaven', box, [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0], material, 0)
    }
    if (motes && this.quality > 0) {
      const { at, index } = quads(motes.many), material = lights.motes(scene), flat = at.map((v, k) => k % 3 === 2 ? 0 : v), m = mesh('motes', flat, index, material, 40), seeds = new Float32Array(motes.many * 16)
      for (let k = 0; k < motes.many; k++) { const s = [1, 2, 3, 4].map(n => { const v = Math.sin((k + 1) * n * 78.233) * 43758.5453; return v - Math.floor(v) }); for (let j = 0; j < 4; j++) seeds.set(s, (k * 4 + j) * 4) }
      m.setVerticesBuffer(new VertexBuffer(engine, seeds, 'seed', false, undefined, 4))
      material.setVector4('uBox', new Vector4(...motes.box, motes.size)).setVector4('uDrift', new Vector4(...motes.drift, motes.sway)).setVector3('uFrom', new Vector3(...motes.from)).setVector3('uHue', new Vector3(...many(motes.hue)))
    }
    const flames = quads(SPRITES), one = lights.sprites(scene, false), two = lights.sprites(scene, true), dots = quads(BLOTS), blot = lights.blots(scene)
    one.setArray4('uSprites', this.sprites).setArray4('uTints', this.tints); two.setArray4('uSprites', this.veils).setArray4('uTints', this.veilTints); (this.under = blot).setArray4('uBlots', this.blots).setFloat('uDark', dark)
    mesh('blots', dots.at, dots.index, blot, 1); mesh('flames', flames.at, flames.index, one, 30); mesh('steam', flames.at, flames.index, two, 20); this.light(1)
  }
  /** Panes of glass: four corners each. */
  panes(quads: readonly (readonly Vec[])[]) {
    if (!quads.length) return
    const { scene, engine, lights } = this, at: number[] = [], way: number[] = [], index: number[] = []
    quads.forEach((corners, k) => { const [a, b, c] = corners, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], d = Math.hypot(...n) || 1; for (const p of corners) { at.push(...p); way.push(n[0] / d, n[1] / d, n[2] / d) } index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3) })
    const m = new Mesh('panes', scene); m.setVerticesBuffer(new VertexBuffer(engine, Float32Array.from(at), 'position', false, undefined, 3)); m.setVerticesBuffer(new VertexBuffer(engine, Float32Array.from(way), 'normal', false, undefined, 3)); m.setIndices(Uint32Array.from(index), at.length / 3)
    m.material = lights.pane(scene); m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.doNotSyncBoundingInfo = true; m.useVertexColors = false; m.alphaIndex = 10
  }

  // ---- every frame -----------------------------------------------------------------------------------
  begin() { this.halos = 0; this.smokes = 0; this.spots = 0; this.lights.carried.fill(0) }
  /** The halo of a lamp in somebody's hand also falls on whatever is a little in front of it. */
  carry([x, y, z]: Vec, wide: number, tint: Rgb, power: number, apart: boolean) { const a = this.lights.carried, q = a[3] ? 8 : 0; if (a[q + 3]) return; [x, y, z, wide, ...tint.map(v => v * power), apart ? 1 : 0].forEach((v, k) => { a[q + k] = v }) }
  /** A halo, a flame or a beam that is added to the picture, or steam that lies over it. */
  sprite(kind: number, x: number, y: number, z: number, wide: number, tall: number, tint: Rgb, power: number, seed = 0, push = 0) {
    const steam = kind === 2, k = steam ? this.smokes++ : this.halos++
    if (k >= SPRITES) return
    const a = steam ? this.veils : this.sprites, b = steam ? this.veilTints : this.tints, q = k * 8
    a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = wide; a[q + 4] = kind; a[q + 5] = tall; a[q + 6] = seed; a[q + 7] = push; b[k * 4] = tint[0]; b[k * 4 + 1] = tint[1]; b[k * 4 + 2] = tint[2]; b[k * 4 + 3] = power
  }
  /** The dark under something: a radius and how strong it is, below 1. */
  blot(x: number, y: number, z: number, r: number, dark: number) { const q = this.spots++ * 4; if (q >= BLOTS * 4) return; const a = this.blots; a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = Math.floor(r * 64) + Math.min(.98, Math.max(0, dark)) }
  finish(now: number, lamps: readonly Burning[]) {
    for (let k = this.halos; k < SPRITES; k++) this.sprites[k * 8 + 3] = 0
    for (let k = this.smokes; k < SPRITES; k++) this.veils[k * 8 + 3] = 0
    for (let k = this.spots; k < BLOTS; k++) this.blots[k * 4 + 3] = 0
    this.lights.tick(now); this.lights.hang(lamps)
  }
  look(eye: Vec, at: Vec) {
    const { camera, lights } = this
    this.eye.set(...eye); this.at.set(...at); camera.position.copyFrom(this.eye); camera.setTarget(this.at); lights.eye.copyFrom(this.eye)
    const dx = at[0] - eye[0], dz = at[2] - eye[2], d = Math.hypot(dx, dz) || 1; lights.right.set(-dz / d, 0, dx / d)
  }
  /** The angle between the upper and the lower edge, and by how much of half the picture its middle is moved to the right and up. */
  lens(fov: number, aspect: number, right = 0, up = 0) {
    const { camera } = this
    camera.fov = fov
    Matrix.PerspectiveFovRHToRef(fov, aspect, camera.minZ, camera.maxZ, this.box, true, this.engine.isNDCHalfZRange)
    this.box.addAtIndex(8, -right); this.box.addAtIndex(9, -up); camera.freezeProjectionMatrix(this.box)
  }
  /** Whether every surface has reached the graphics card. Until then the picture stays dark. Asked again after something else has been hung into it. */
  get ready() { return this.frozen ||= this.scene.meshes.every(m => m.isReady(true)) && this.camera._postProcesses.every(p => !p || p.isReady()) }
  render() { this.scene.render() }
  dispose() { this.pipeline?.dispose(); this.scene.dispose(); if (this.own) this.engine.dispose() }
}
