// Engine, camera, the sun's shadows and the finish of the picture. Everything else is hung into the scene by its own file.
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
import { Daylight } from './light'
import { weave } from './weave'

export type Quality = 0 | 1 | 2 | 3
const SHADE = [0, 1536, 2560, 4096] as const
export interface Finish { exposure?: number; contrast?: number; bloom?: number; vignette?: readonly [strength: number, r: number, g: number, b: number] }
export class Stage {
  readonly engine: Engine; readonly scene: Scene; readonly camera: FreeCamera; readonly light: Daylight
  /** Where the camera looks on the ground, and how far away it is. */
  readonly target = new Vector3(); distance = 26
  /** From here on the haze begins. */
  clear = 60
  /** How many metres around its middle the shadows reach at most. */
  reach = 46
  private readonly shadow: RenderTargetTexture | null = null
  private readonly pipeline: DefaultRenderingPipeline | null = null
  private readonly lightView = new Matrix(); private readonly lightBox = new Matrix(); private readonly box = new Matrix()
  constructor(canvas: HTMLCanvasElement, readonly quality: Quality, keep = false) {
    this.engine = new Engine(canvas, quality === 1, { stencil: false, preserveDrawingBuffer: keep, powerPreference: 'high-performance', audioEngine: false }, false)
    if (this.engine.webGLVersion < 2) throw new Error('webgl2')
    const scene = this.scene = new Scene(this.engine), light = this.light = new Daylight(quality), { grain, cells } = weave(scene, quality > 1 ? 512 : 256)
    light.grain = grain; light.cells = cells
    scene.useRightHandedSystem = true; scene.skipPointerMovePicking = true; scene.detachControl(); scene.autoClear = true; scene.clearColor = new Color4(.5, .6, .7, 1); scene.blockMaterialDirtyMechanism = true; scene.skipFrustumClipping = true
    const camera = this.camera = new FreeCamera('eye', new Vector3(0, 40, 40), scene)
    camera.inputs.clear(); camera.fov = .733; camera.minZ = .5; camera.maxZ = 600; camera.updateUpVectorFromRotation = true
    if (quality > 0) {
      const size = Math.min(SHADE[quality], this.engine.getCaps().maxTextureSize), shadow = this.shadow = new RenderTargetTexture('shade', size, scene, { generateMipMaps: false, type: Constants.TEXTURETYPE_UNSIGNED_BYTE, samplingMode: Constants.TEXTURE_NEAREST_SAMPLINGMODE, generateDepthBuffer: true, generateStencilBuffer: false })
      shadow.createDepthStencilTexture(Constants.LESS, true); shadow.noPrePassRenderer = true; shadow.renderList = []; shadow.renderParticles = false; shadow.ignoreCameraViewport = true
      shadow.onBeforeRenderObservable.add(() => scene.setTransformMatrix(this.lightView, this.lightBox))
      scene.customRenderTargets.push(shadow); light.shadow = shadow; light.shadeMap.x = 1 / size
      const post = this.pipeline = new DefaultRenderingPipeline('finish', true, scene, [camera])
      post.samples = quality > 2 ? 4 : 1; post.fxaaEnabled = quality < 3; post.bloomEnabled = true; post.bloomThreshold = 1; post.bloomWeight = .4; post.bloomKernel = quality > 1 ? 80 : 44; post.bloomScale = quality > 1 ? .5 : .3
      const image = post.imageProcessing; image.toneMappingEnabled = true; image.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL; image.exposure = 1; image.contrast = 1.12; image.vignetteEnabled = true; image.vignetteWeight = 1.3; image.vignetteStretch = .4; image.vignetteColor = new Color4(.05, .04, .06, 0)
    }
  }
  finish({ exposure = 1, contrast = 1.12, bloom = .4, vignette = [1.3, .05, .04, .06] }: Finish) {
    if (!this.pipeline) { this.light.air.w = exposure; return }
    const image = this.pipeline.imageProcessing; image.exposure = exposure; image.contrast = contrast; this.pipeline.bloomWeight = bloom; image.vignetteWeight = vignette[0]; image.vignetteColor = new Color4(vignette[1], vignette[2], vignette[3], 0)
  }
  /** These throw shadows; `depth` is what they are made of while the sun looks at them. */
  casts(meshes: readonly Mesh[], depth: Material | null) { if (this.shadow && depth) for (const mesh of meshes) { this.shadow.renderList!.push(mesh); this.shadow.setMaterialForRendering(mesh, depth) } }
  forget(meshes: readonly Mesh[]) { const list = this.shadow?.renderList; if (list) for (const mesh of meshes) { const k = list.indexOf(mesh); if (k >= 0) list.splice(k, 1) } }
  /** Points the camera, and lays the shadow map over what it sees. */
  look(eye: Vector3, at: Vector3, roll = 0) {
    const { camera, light, target } = this
    camera.position.copyFrom(eye); camera.setTarget(at); camera.rotation.z = -roll; target.copyFrom(at); this.distance = Vector3.Distance(eye, at); light.eye.copyFrom(eye)
    light.air.x = this.clear
    if (!this.shadow) return
    const reach = Math.min(this.reach, Math.max(9, this.distance * .95)), ahead = at.subtract(eye); ahead.y = 0; ahead.normalize(); const middle = at.add(ahead.scale(reach * .2)), sun = light.sun
    Matrix.LookAtRHToRef(sun.scale(90), Vector3.Zero(), Math.abs(sun.y) > .98 ? Vector3.Right() : Vector3.Up(), this.lightView)
    // Shadows must not swim while the camera moves, so the map only ever shifts by whole texels.
    const seen = Vector3.TransformCoordinates(middle, this.lightView), cell = reach * 2 * light.shadeMap.x, x = Math.round(seen.x / cell) * cell, y = Math.round(seen.y / cell) * cell
    Matrix.OrthoOffCenterRHToRef(x - reach, x + reach, y - reach, y + reach, 1, 200, this.lightBox)
    this.lightView.multiplyToRef(this.lightBox, light.shade); light.shadeMap.z = cell * 1.25; light.shadeMap.w = .0007
  }
  /** The angle between the upper and the lower edge, and by how much of half the picture its middle is moved to the right and up. */
  lens(fov: number, aspect: number, right = 0, up = 0) {
    const { camera, distance } = this
    camera.fov = fov; camera.minZ = Math.max(.25, Math.min(4, distance * .03))
    Matrix.PerspectiveFovRHToRef(fov, aspect, camera.minZ, camera.maxZ, this.box, true, this.engine.isNDCHalfZRange)
    this.box.addAtIndex(8, -right); this.box.addAtIndex(9, -up); camera.freezeProjectionMatrix(this.box); camera.getViewMatrix(true); this.scene.updateTransformMatrix(true)
  }
  resize() { this.engine.resize() }
  dispose() { this.pipeline?.dispose(); this.scene.dispose(); this.engine.dispose() }
}
