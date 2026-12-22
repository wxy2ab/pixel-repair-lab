import * as THREE from 'three'
import { FLIGHT_HEIGHT, FLIGHT_WIDTH, type FlightConfig, type FlightState } from '../shared/flight'
import { flightWingmen } from '../shared/flightShop'
import { allyHull, flightHulls, type Aircraft, type AircraftPart } from './flightAircraft'
import { createFlightLandmarks } from './flightLandmarks'
import { createFlightVfx } from './flightVfx'

/** A single flat-shaded mesh per hull holds all of its beveled deck plates. */
function hullGeometry(parts: AircraftPart[]) {
  const position: number[] = [],
    colors: number[] = []
  const color = new THREE.Color()
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, tint: THREE.Color) => {
    for (const v of [a, b, c]) {
      position.push(v.x, v.y, v.z)
      colors.push(tint.r, tint.g, tint.b)
    }
  }
  for (const part of parts) {
    const outline = part.loop.map(([x, y]) => new THREE.Vector2(x, -y))
    if (THREE.ShapeUtils.isClockWise(outline)) outline.reverse()
    const center = outline.reduce((sum, v) => sum.add(v), new THREE.Vector2()).divideScalar(outline.length)
    const low = outline.map((v) => new THREE.Vector3(v.x, v.y, part.base))
    const high = outline.map(
      (v) =>
        new THREE.Vector3(
          THREE.MathUtils.lerp(v.x, center.x, 0.1),
          THREE.MathUtils.lerp(v.y, center.y, 0.1),
          part.base + part.height,
        ),
    )
    color.set(part.color)
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, [])) tri(high[a], high[b], high[c], color)
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length
      tri(low[i], low[j], high[j], color)
      tri(low[i], high[j], high[i], color)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

export function createFlight3D(canvas: HTMLCanvasElement, setting: FlightConfig['setting']) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  const scene = new THREE.Scene()
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  const geometries = new Map<Aircraft, THREE.BufferGeometry>()
  const batches = new Map<Aircraft, THREE.InstancedMesh>()
  let landmarks: ReturnType<typeof createFlightLandmarks> | undefined
  let effects: ReturnType<typeof createFlightVfx> | undefined
  function dispose() {
    effects?.dispose()
    landmarks?.dispose()
    for (const mesh of batches.values()) mesh.dispose()
    for (const geo of geometries.values()) geo.dispose()
    material.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  try {
    renderer.setClearColor(0x000000, 0)
    const camera = new THREE.OrthographicCamera(
      -FLIGHT_WIDTH / 2,
      FLIGHT_WIDTH / 2,
      FLIGHT_HEIGHT / 2,
      -FLIGHT_HEIGHT / 2,
      5,
      1450,
    )
    const slope = 0.68
    const verticalScale = 1 / Math.sqrt(1 + slope * slope)
    const cruisingHeight = 75
    camera.position.set(0, -900 * slope, 900)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    // Keep hulls and effects on the same screen coordinates at different altitudes.
    function project(out: THREE.Vector3, x: number, y: number, altitude: number) {
      return out.set(x - FLIGHT_WIDTH / 2, (FLIGHT_HEIGHT / 2 - y) / verticalScale - altitude * slope, altitude)
    }
    scene.add(new THREE.HemisphereLight(0xf3fff9, 0x6c808c, 1.55))
    const sun = new THREE.DirectionalLight(0xffe8bd, 1.95)
    sun.position.set(-140, 190, 250)
    scene.add(sun)
    const rim = new THREE.DirectionalLight(0x9dcce8, 0.8)
    rim.position.set(170, -75, 120)
    scene.add(rim)
    const ground = createFlightLandmarks(scene, material, setting)
    landmarks = ground
    const pose = new THREE.Object3D()
    const normal = new THREE.Color('#ffffff'),
      flash = new THREE.Color(1.8, 1.55, 1.45)
    function place(kind: Aircraft, x: number, y: number, bank: number, hit: boolean) {
      let batch = batches.get(kind)
      if (!batch || batch.count === batch.instanceMatrix.count) {
        let geo = geometries.get(kind)
        if (!geo) {
          geo = hullGeometry(flightHulls[kind])
          geometries.set(kind, geo)
        }
        const next = new THREE.InstancedMesh(
          geo,
          material,
          batch ? batch.count * 2 : allyHull(kind) || kind === 'commander' || kind === 'mothership' ? 1 : 12,
        )
        next.frustumCulled = false
        next.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        next.count = batch?.count ?? 0
        if (batch) {
          next.instanceMatrix.array.set(batch.instanceMatrix.array)
          if (batch.instanceColor) {
            next.setColorAt(0, normal)
            next.instanceColor!.array.set(batch.instanceColor.array)
          }
          scene.remove(batch)
          batch.dispose()
        }
        scene.add(next)
        batches.set(kind, next)
        batch = next
      }
      project(pose.position, x, y, cruisingHeight)
      pose.rotation.set(0, -bank * 0.34, allyHull(kind) ? -0.1 * bank : Math.PI + 0.08 * bank, 'ZYX')
      pose.updateMatrix()
      batch.setMatrixAt(batch.count, pose.matrix)
      batch.setColorAt(batch.count, hit ? flash : normal)
      batch.count++
    }
    return {
      resize(width: number, height: number, ratio: number) {
        renderer.setPixelRatio(Math.min(ratio, 1.65))
        renderer.setSize(width, height, false)
      },
      paint(state: FlightState, quiet: boolean) {
        const arcade = state.config.variant === 'plane-fight-arcade'
        ground.paint(state.elapsed, quiet, verticalScale)
        for (const batch of batches.values()) batch.count = 0
        for (const e of state.enemies) {
          const kind = arcade && e.kind === 'commander' ? 'mothership' : e.kind
          place(kind, e.x, e.y, e.bank, !quiet && state.tick - e.hitAt < 2)
        }
        for (const escort of flightWingmen(state)) {
          place('wingman', escort.x, escort.y, state.player.bank, false)
        }
        place(arcade ? 'arcade-sprout' : 'sprout', state.player.x, state.player.y, state.player.bank, false)
        for (const batch of batches.values()) {
          batch.instanceMatrix.needsUpdate = true
          if (batch.instanceColor) batch.instanceColor.needsUpdate = true
        }
        if (!quiet) {
          effects ??= createFlightVfx(scene, camera, (out, x, y, lift = 22) => project(out, x, y, cruisingHeight + lift))
          effects.paint(state)
        } else if (effects) {
          effects.dispose()
          effects = undefined
        }
        renderer.render(scene, camera)
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
