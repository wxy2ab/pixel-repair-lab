// Kingdom Guardian and Kingdom Towers draw with this file. It is the one Interstellar Defense had when they were built on it; since then that game has light, stuff and shapes of its own.
// Engine, camera, the sun's shadows and the after-effects. Everything else is hung into the scene by its own file.
import { Engine } from '@babylonjs/core/Engines/engine'
import { Constants } from '@babylonjs/core/Engines/constants'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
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
import { Light } from './shade'

export type Quality = 0 | 1 | 2 | 3
const SHADE = [0, 1536, 2560, 4096] as const
/** Metres from the eye to where the haze begins, and how far away the middle of the picture may be before that moves back. */
const CLEAR = 70, NEARBY = 150
export class Stage {
  readonly engine: Engine; readonly scene: Scene; readonly camera: FreeCamera; readonly light: Light
  /** Where the camera looks on the ground, and how far away it is. */
  readonly target = new Vector3(); distance = 60
  private readonly shadow: RenderTargetTexture | null = null
  private readonly pipeline: DefaultRenderingPipeline | null = null
  private readonly lightView = new Matrix(); private readonly lightBox = new Matrix(); private readonly box = new Matrix()
  constructor(canvas: HTMLCanvasElement, readonly quality: Quality) {
    this.engine = new Engine(canvas, quality === 1, { stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance', audioEngine: false }, false)
    if (this.engine.webGLVersion < 2) throw new Error('webgl2')
    const scene = this.scene = new Scene(this.engine), light = this.light = new Light(quality)
    scene.useRightHandedSystem = true; scene.skipPointerMovePicking = true; scene.detachControl(); scene.autoClear = true; scene.clearColor = new Color4(.01, .015, .03, 1); scene.blockMaterialDirtyMechanism = true; scene.skipFrustumClipping = true
    const camera = this.camera = new FreeCamera('eye', new Vector3(0, 40, 40), scene)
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
  set exposure(v: number) { if (this.pipeline) this.pipeline.imageProcessing.exposure = v; else this.light.air.w = v }
  set bloom(v: number) { if (this.pipeline) this.pipeline.bloomWeight = v }
  /** These throw shadows; `depth` is what they are made of while the sun looks at them. */
  casts(meshes: readonly Mesh[], depth: Material | null) { if (this.shadow && depth) for (const mesh of meshes) { this.shadow.renderList!.push(mesh); this.shadow.setMaterialForRendering(mesh, depth) } }
  forget(meshes: readonly Mesh[]) { const list = this.shadow?.renderList; if (list) for (const mesh of meshes) { const k = list.indexOf(mesh); if (k >= 0) list.splice(k, 1) } }
  /** Points the camera, and lays the shadow map over what it sees. A positive roll leans to the right, as into a turn to the right. */
  look(eye: Vector3, at: Vector3, roll = 0) {
    const { camera, light, target } = this
    camera.position.copyFrom(eye); camera.setTarget(at); camera.rotation.z = -roll; target.copyFrom(at); this.distance = Vector3.Distance(eye, at); light.eye.copyFrom(eye)
    // The haze stays behind what is being looked at: from high above, the whole field would drown in it.
    light.air.x = CLEAR + Math.max(0, this.distance - NEARBY)
    if (!this.shadow) return
    const reach = Math.min(92, Math.max(16, this.distance * .92)), ahead = at.subtract(eye); ahead.y = 0; ahead.normalize(); const middle = at.add(ahead.scale(reach * .22)), sun = light.sun
    Matrix.LookAtRHToRef(sun.scale(120), Vector3.Zero(), Math.abs(sun.y) > .98 ? Vector3.Right() : Vector3.Up(), this.lightView)
    // Shadows must not swim while the camera moves, so the map only ever shifts by whole texels.
    const seen = Vector3.TransformCoordinates(middle, this.lightView), cell = reach * 2 * light.shadeMap.x, x = Math.round(seen.x / cell) * cell, y = Math.round(seen.y / cell) * cell
    Matrix.OrthoOffCenterRHToRef(x - reach, x + reach, y - reach, y + reach, 1, 260, this.lightBox)
    this.lightView.multiplyToRef(this.lightBox, light.shade); light.shadeMap.z = cell * 1.1; light.shadeMap.w = .0009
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
