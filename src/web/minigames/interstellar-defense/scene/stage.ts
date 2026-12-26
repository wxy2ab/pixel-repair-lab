// Engine, camera, the sun's shadows and the after-effects. Everything else is hung into the scene by its own file.
import { Engine } from '@babylonjs/core/Engines/engine'
import { Constants } from '@babylonjs/core/Engines/constants'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves'
import type { Material } from '@babylonjs/core/Materials/material'
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration'
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent'
import '@babylonjs/core/Rendering/depthRendererSceneComponent'
import { Scene } from '@babylonjs/core/scene'
import type { Theme } from '../maps'
import type { SkyId } from '../types'
import { rest } from './breath'
import { Light } from './shade'

export type Quality = 0 | 1 | 2 | 3
const SHADE = [0, 1536, 2560, 4096] as const
/** Metres from the eye to where the haze begins, and how far away the middle of the picture may be before that moves back. */
const CLEAR = 70, NEARBY = 150
/** So many milliseconds the first picture waits at most for the graphics card. Should it take longer, whatever is ready is shown. */
const PATIENCE = 1500
/** A breath of colour over the finished picture: the hue of what is dark and of what is bright, how much of each, and how much is taken from all colours. */
type Grade = readonly [dark: number, much: number, bright: number, more: number, fade: number]
const GRADES: Record<Theme, Grade> = { rift: [250, 14, 32, 10, -6], reef: [205, 12, 42, 10, -8], dune: [262, 14, 38, 8, -9], ice: [225, 10, 34, 12, -3], grove: [215, 14, 46, 10, -8], port: [222, 14, 36, 10, 0] }
/** What hangs in the sky colours the picture as well. */
const OVERCAST: Partial<Record<SkyId, Partial<Record<0 | 1 | 2 | 3 | 4, number>>>> = { ion: { 0: 240, 1: 20, 4: -12 }, flare: { 2: 44, 3: 18 }, nova: { 0: 345, 1: 18, 2: 22, 3: 14 }, dust: { 2: 40, 3: 14, 4: -14 } }
/** Mouse, fingers and keys belong to the page. A scene listens to all of them as soon as it is made, and taking its ears off again took the browser longer than making it. */
class Deaf extends Scene { override attachControl() {} }
export class Stage {
  readonly engine: Engine; readonly scene: Scene; readonly camera: FreeCamera; readonly light: Light
  /** Where the camera looks on the ground, and how far away it is. */
  readonly target = new Vector3(); distance = 60
  /** Metres the shadow map covers to each side. */
  private reach = 0
  /** While a battle is being opened: how many meshes the graphics card has been told of, and what throws a shadow and has not been announced yet. */
  private known = 0; private fresh: [Mesh, Material][] | null = []
  private readonly shadow: RenderTargetTexture | null = null
  private readonly pipeline: DefaultRenderingPipeline | null = null
  private readonly lightView = new Matrix(); private readonly lightBox = new Matrix(); private readonly box = new Matrix()
  constructor(canvas: HTMLCanvasElement, readonly quality: Quality) {
    // The browser only keeps a handful of pictures at once, so each is given back as soon as somebody leaves it. Its canvas cannot be used again after that.
    this.engine = new Engine(canvas, quality === 1, { stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', audioEngine: false, loseContextOnDispose: true }, false)
    if (this.engine.webGLVersion < 2) { this.engine.dispose(); throw new Error('webgl2') }
    const scene = this.scene = new Deaf(this.engine), light = this.light = new Light(quality)
    scene.useRightHandedSystem = true; scene.autoClear = true; scene.clearColor = new Color4(.01, .015, .03, 1); scene.blockMaterialDirtyMechanism = true; scene.skipFrustumClipping = true
    const camera = this.camera = new FreeCamera('eye', new Vector3(0, 40, 40), scene)
    // Otherwise it only looks for a new upright when its roll changes, and a flight that ends in a turn would leave every later picture askew.
    camera.updateUpVectorFromRotation = true
    camera.inputs.clear(); camera.fov = .72; camera.minZ = .8; camera.maxZ = 1400
    if (quality > 0) {
      const size = Math.min(SHADE[quality], this.engine.getCaps().maxTextureSize), shadow = this.shadow = new RenderTargetTexture('shade', size, scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Constants.TEXTURE_NEAREST_SAMPLINGMODE, generateDepthBuffer: true, generateStencilBuffer: false })
      shadow.createDepthStencilTexture(Constants.LESS, true); shadow.noPrePassRenderer = true; shadow.renderList = []; shadow.renderParticles = false; shadow.ignoreCameraViewport = true
      shadow.onBeforeRenderObservable.add(() => scene.setTransformMatrix(this.lightView, this.lightBox))
      scene.customRenderTargets.push(shadow); light.shadow = shadow; light.shadeMap.x = 1 / size
      const post = this.pipeline = new DefaultRenderingPipeline('space', true, scene, [camera])
      post.samples = quality > 2 ? 4 : 1; post.fxaaEnabled = quality < 3; post.bloomEnabled = true; post.bloomThreshold = 1.05; post.bloomWeight = .42; post.bloomKernel = quality > 1 ? 72 : 44; post.bloomScale = quality > 1 ? .5 : .3
      const image = post.imageProcessing; image.toneMappingEnabled = true; image.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL; image.exposure = 1; image.contrast = 1.12; image.vignetteEnabled = true; image.vignetteWeight = 1.6; image.vignetteStretch = .4; image.vignetteColor = new Color4(.01, .02, .06, 0)
    }
  }
  /** Only where there are after-effects; the simplest picture stays as it is. */
  grade(theme: Theme, sky?: SkyId) {
    const image = this.pipeline?.imageProcessing; if (!image) return
    const own = GRADES[theme], more = sky && OVERCAST[sky], of = (k: 0 | 1 | 2 | 3 | 4) => more?.[k] ?? own[k], curves = new ColorCurves()
    curves.shadowsHue = of(0); curves.shadowsDensity = of(1); curves.highlightsHue = of(2); curves.highlightsDensity = of(3); curves.globalSaturation = of(4); image.colorCurves = curves; image.colorCurvesEnabled = true
  }
  set exposure(v: number) { if (this.pipeline) this.pipeline.imageProcessing.exposure = v; else this.light.air.w = v }
  set bloom(v: number) { if (this.pipeline) this.pipeline.bloomWeight = v }
  /** These throw shadows; `depth` is what they are made of while the sun looks at them. */
  casts(meshes: readonly Mesh[], depth: Material | null) { if (this.shadow && depth) for (const mesh of meshes) { this.shadow.renderList!.push(mesh); this.shadow.setMaterialForRendering(mesh, depth); this.fresh?.push([mesh, depth]) } }
  forget(meshes: readonly Mesh[]) { const list = this.shadow?.renderList; if (list) for (const mesh of meshes) { const k = list.indexOf(mesh); if (k >= 0) list.splice(k, 1) } if (this.fresh) this.fresh = this.fresh.filter(([mesh]) => !meshes.includes(mesh)) }
  /** Announces everything new in the scene to the graphics card, which works on it while the rest is being built. Otherwise all of it would be asked for in the first frame, and the page would stand still meanwhile. */
  *announce(): Generator<void> {
    const { meshes } = this.scene, order = (mesh: Mesh, material: Material | null) => {
      // As long as there is no copy of it, it would be prepared for being drawn alone.
      const copied = mesh.isVerticesDataPresent('world0'); if (copied) mesh.forcedInstanceCount = 1
      material?.isReady(mesh, copied); mesh.forcedInstanceCount = 0
    }
    for (; this.known < meshes.length; this.known++) { const mesh = meshes[this.known] as Mesh; order(mesh, mesh.material); yield }
    for (const [mesh, depth] of this.fresh?.splice(0) ?? []) { order(mesh, depth); yield }
  }
  /** Until all of that is there, so that the first picture is whole. */
  *settled(): Generator<Promise<void> | void> { yield* this.announce(); this.fresh = null; for (const until = performance.now() + PATIENCE; !this.engine.areAllEffectsReady() && performance.now() < until;) yield rest(4) }
  /** Points the camera, and lays the shadow map over what it sees. A positive roll leans to the right, as into a turn to the right. */
  look(eye: Vector3, at: Vector3, roll = 0) {
    const { camera, light, target } = this
    camera.position.copyFrom(eye); camera.setTarget(at); camera.rotation.z = -roll; target.copyFrom(at); this.distance = Vector3.Distance(eye, at); light.eye.copyFrom(eye)
    // The haze stays behind what is being looked at: from high above, the whole field would drown in it.
    light.air.x = CLEAR + Math.max(0, this.distance - NEARBY)
    if (!this.shadow) return
    // How much it covers only changes in steps: otherwise all edges would crawl while the camera comes closer.
    const want = Math.min(92, Math.max(22, this.distance * .92)); if (want > this.reach || want < this.reach * .68) this.reach = Math.min(92, want * 1.14)
    const { reach } = this, ahead = at.subtract(eye); ahead.y = 0; ahead.normalize(); const middle = at.add(ahead.scale(reach * .22)), sun = light.sun
    Matrix.LookAtRHToRef(sun.scale(120), Vector3.Zero(), Math.abs(sun.y) > .98 ? Vector3.Right() : Vector3.Up(), this.lightView)
    // Shadows must not swim while the camera moves, so the map only ever shifts by whole texels.
    const seen = Vector3.TransformCoordinates(middle, this.lightView), cell = reach * 2 * light.shadeMap.x, x = Math.round(seen.x / cell) * cell, y = Math.round(seen.y / cell) * cell
    Matrix.OrthoOffCenterRHToRef(x - reach, x + reach, y - reach, y + reach, 1, 260, this.lightBox)
    this.lightView.multiplyToRef(this.lightBox, light.shade); light.shadeMap.z = cell * 1.1; light.shadeMap.w = .0009; light.shadeMap.y = 1.15 / 259
  }
  /** The angle between the upper and the lower edge, and by how much of half the picture its middle is moved to the right and up. */
  lens(fov: number, aspect: number, right = 0, up = 0) {
    const { camera, distance } = this
    camera.fov = fov; camera.minZ = Math.max(.4, Math.min(6, distance * .03))
    Matrix.PerspectiveFovRHToRef(fov, aspect, camera.minZ, camera.maxZ, this.box, true, this.engine.isNDCHalfZRange)
    this.box.addAtIndex(8, -right); this.box.addAtIndex(9, -up); camera.freezeProjectionMatrix(this.box)
  }
  resize() { this.engine.resize() }
  dispose() { this.pipeline?.dispose(); this.scene.dispose(); this.engine.dispose() }
}
