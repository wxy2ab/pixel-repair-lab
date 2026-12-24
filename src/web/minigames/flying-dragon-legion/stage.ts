import type { Scene } from '@babylonjs/core/scene'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type { Battle } from './engine'

export type Quality = 0 | 1 | 2 | 3
export interface StageContext {
  player?: import('./types').Side
  regalia?: import('./wardrobe').Regalia
  scene: Scene
  battle: Battle
  scale: number
  quality: Quality
  camera: FreeCamera
  shadow: ShadowGenerator | null
  cast(mesh: AbstractMesh): void
  /** Navigation coordinates in, height in metres out. */
  ground(x: number, y: number): number
}
