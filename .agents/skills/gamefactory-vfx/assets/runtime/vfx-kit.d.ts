// Type declarations for OpenDCAI/GameFactory-3A three_js/vfx/vfx-kit.js.
// Upstream blob b35d8be66e0c9f448ee28ec71796a009ae3e4d88.
import type * as THREE from 'three'

type Labels<T extends string> = { readonly [K in Uppercase<T>]: Lowercase<K> }
export type EmitterShape = 'point' | 'box' | 'sphere' | 'cone' | 'disk' | 'edge'
export type ParticleBlending = 'normal' | 'additive' | 'multiply'
export type ParticleAppearance = 'default' | 'gradient' | 'circular' | 'ring'
export type ParticleRenderMode = 'billboard' | 'stretched' | 'mesh'
export const A3GameEmitterShape: Labels<EmitterShape>
export const A3GameParticleBlending: Labels<ParticleBlending>
export const A3GameParticleAppearance: Labels<ParticleAppearance>
export const A3GameParticleRenderMode: Labels<ParticleRenderMode>

type XYZ = { readonly x: number; readonly y: number; readonly z: number }
type Vector = XYZ | readonly [number, number, number]
type Pair = readonly [number, number]
type Range = number | Pair
type Colors = THREE.ColorRepresentation | readonly THREE.ColorRepresentation[]
type Unsubscribe = () => void

export interface WindField {
  elapsedSeconds: number
  sample(position: THREE.Vector3, time: number, out: THREE.Vector3): void
}

export interface TickHost {
  camera?: THREE.Camera | null
  wind?: WindField | null
  onTick(update: (deltaSeconds: number) => void): Unsubscribe
}

export interface VfxHost extends TickHost {
  getRoot(name: string): THREE.Object3D
  add(object: THREE.Object3D, root: string): void
}

interface SpawnParameters {
  position?: Vector
  speed?: Range
  size?: Range
  lifetime?: Range
  colorStart?: Colors
  colorEnd?: Colors
}

export interface EmitOptions extends SpawnParameters {
  direction?: Vector
  /** Jitter around the supplied direction. Omitted or zero defaults to 0.45. */
  spread?: number
  scale?: number
}

export interface PlayOptions extends EmitOptions {
  count?: number
}

export interface ParticleConfig extends SpawnParameters {
  name?: string
  seed?: number
  maxParticles?: number
  sizeOverLife?: Range
  opacityOverLife?: Range
  direction?: readonly [Range, Range, Range]
  gravity?: Vector
  drag?: number
  windResponse?: number
  windField?: WindField | null
  turbulence?: { intensity?: number; frequency?: number; speed?: number } | null
  emitterShape?: EmitterShape
  emitterRadius?: Range
  emitterAngle?: number
  emitterHeight?: Range
  emitterDirection?: Vector
  emitterSize?: Vector
  surfaceOnly?: boolean
  startPositionAsDirection?: boolean
  rotation?: Range
  rotationSpeed?: Range
  stretchBySpeed?: { factor?: number; maxStretch?: number } | null
  intensity?: number
  appearance?: ParticleAppearance
  blending?: ParticleBlending
  map?: THREE.Texture | null
  renderMode?: ParticleRenderMode
  geometry?: THREE.BufferGeometry | null
  material?: THREE.Material | null
  orientToDirection?: boolean
  emissionOverTime?: number
  looping?: boolean
  autoStart?: boolean
  depthTest?: boolean
  renderOrder?: number
}

export type VfxPresetName =
  | 'MUZZLE_FLASH' | 'BULLET_IMPACT' | 'IMPACT_DUST' | 'BLOOD_HIT'
  | 'MELEE_IMPACT' | 'SHOCK_RING' | 'BLOCK_SPARK' | 'FOOT_DUST'
  | 'LIGHT_ARROW_CORE' | 'LIGHT_ARROW_MOTES' | 'LIGHT_ARROW_IMPACT'
  | 'BLADE_SLASH' | 'PICKUP_SPARKLE' | 'SMOKE_PLUME' | 'EXPLOSION'
  | 'FIRE_PLUME' | 'TYRE_SMOKE' | 'SCRAPE_SPARK' | 'BOOST_FLAME'

type Preset = Readonly<ParticleConfig & {
  maxParticles: number
  lifetime: Pair
  speed: Pair
  size: Pair
  sizeOverLife: Pair
  opacityOverLife: Pair
  colorStart: readonly string[]
  colorEnd: readonly string[]
  blending: ParticleBlending
  intensity: number
  /** Preset metadata only. To apply it, pass it to emit or play with a direction. */
  spread?: number
}>
export const A3GameVfxPreset: Readonly<Record<VfxPresetName, Preset>>

export interface ParticleState {
  name: string
  renderMode: ParticleRenderMode
  capacity: number
  activeCount: number
  totalEmitted: number
  emitting: boolean
  elapsedSeconds: number
}

export class A3GameParticleSystem implements ParticleState {
  constructor(config?: ParticleConfig)
  readonly config: ParticleConfig
  readonly object3D: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | THREE.InstancedMesh
  readonly geometry: THREE.BufferGeometry
  readonly material: THREE.Material
  readonly name: string
  readonly renderMode: ParticleRenderMode
  readonly capacity: number
  readonly activeCount: number
  readonly totalEmitted: number
  readonly emitting: boolean
  readonly elapsedSeconds: number
  readonly disposed: boolean
  readonly emitterPosition: THREE.Vector3
  readonly gravity: THREE.Vector3
  emissionOverTime: number
  looping: boolean
  drag: number
  windField: WindField | null
  windResponse: number
  start(): this
  stop(): this
  emit(count?: number, options?: EmitOptions): number
  burst(count?: number, options?: EmitOptions): number
  clear(): this
  update(deltaSeconds: number, camera?: THREE.Camera | null): this
  attachToHost(host: TickHost): Unsubscribe
  getState(): ParticleState
  dispose(): void
}

export interface FireOptions {
  color?: THREE.ColorRepresentation
  lifetime?: number
}

export interface BeamOptions extends FireOptions {
  name?: string
  count?: number
  blending?: ParticleBlending
}

export interface BeamState {
  capacity: number
  activeCount: number
  totalFired: number
}

export interface FiredBeam {
  line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>
  life: number
  maxLife: number
}

export class A3GameBeamEffect {
  constructor(options?: BeamOptions)
  readonly object3D: THREE.Group
  readonly material: THREE.LineBasicMaterial
  readonly capacity: number
  readonly totalFired: number
  lifetime: number
  fire(from: XYZ, to: XYZ, options?: FireOptions): FiredBeam | null
  update(deltaSeconds: number): this
  getState(): BeamState
  dispose(): void
}

export interface TrailOptions {
  name?: string
  segments?: number
  width?: number
  color?: THREE.ColorRepresentation
  endColor?: THREE.ColorRepresentation
  opacity?: number
  taper?: boolean
  blending?: ParticleBlending
}

export class A3GameTrailRibbon {
  constructor(options?: TrailOptions)
  readonly object3D: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  readonly material: THREE.MeshBasicMaterial
  readonly geometry: THREE.BufferGeometry
  readonly segments: number
  color: THREE.Color
  endColor: THREE.Color
  width: number
  taper: boolean
  reset(position?: THREE.Vector3 | null): this
  push(position: THREE.Vector3, camera?: THREE.Camera | null): this
  dispose(): void
}

export interface DirectorOptions {
  host?: VfxHost | null
  root?: string
  seed?: number
  scale?: number
}

export interface CreateDirectorOptions extends DirectorOptions {
  /** Replaces the default eight registrations. */
  presets?: Record<string, ParticleConfig>
  attach?: boolean
}

export interface DirectorState {
  systems: ParticleState[]
  beams: Record<string, BeamState>
  followers: number
  plays: Record<string, number>
  activeParticles: number
}

export class A3GameVfxDirector {
  constructor(options?: DirectorOptions)
  readonly host: VfxHost | null
  readonly rootName: string
  readonly container: THREE.Object3D
  readonly ownsContainer: boolean
  readonly systems: Map<string, A3GameParticleSystem>
  readonly beams: Map<string, A3GameBeamEffect>
  readonly playCounts: Map<string, number>
  seed: number
  scale: number
  register(name: string, config?: ParticleConfig): A3GameParticleSystem
  registerAll(presets?: Record<string, ParticleConfig>): this
  get(name: string): A3GameParticleSystem | null
  play(name: string, options?: PlayOptions): number
  follow(name: string, target: THREE.Object3D, options?: { offset?: Vector; rate?: number }): { stop(): void } | null
  registerBeam(name: string, options?: BeamOptions): A3GameBeamEffect
  fireBeam(name: string, from: XYZ, to: XYZ, options?: FireOptions): FiredBeam | null
  update(deltaSeconds: number, camera?: THREE.Camera | null): this
  attachToHost(host?: VfxHost): Unsubscribe
  getState(): DirectorState
  dispose(): void
}

export function createVfxDirector(options?: CreateDirectorOptions): A3GameVfxDirector
