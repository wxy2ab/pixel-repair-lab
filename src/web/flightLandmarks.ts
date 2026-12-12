import * as THREE from 'three'
import { FLIGHT_HEIGHT, FLIGHT_WIDTH, type FlightConfig } from '../shared/flight'
import { flightBackdropPeriod, flightGroundOffset } from './flightBackdrop'
import { sculptGeometry } from './sculptGeometry'

const landmark = { coast: 'lighthouse', canyon: 'quarry', orbit: 'orbital' } as const

export function createFlightLandmarks(
  scene: THREE.Scene,
  material: THREE.Material,
  setting: FlightConfig['setting'],
) {
  // This camera looks down the Z axis. Restore the original Z-up model from
  // the common Y-up mesh and keep all installations in a single draw.
  const geometry = sculptGeometry(landmark[setting]).rotateX(Math.PI / 2)
  const stations = [
    { x: 29, y: 251 },
    { x: 453, y: 737 },
  ]
  const mesh = new THREE.InstancedMesh(geometry, material, stations.length)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const pose = new THREE.Object3D()
  scene.add(mesh)
  return {
    paint(elapsed: number, quiet: boolean, projectedY: number) {
      const offset = flightGroundOffset(setting, elapsed, quiet)
      mesh.count = 0
      for (const station of stations) {
        let y = (station.y + offset) % flightBackdropPeriod
        if (y > FLIGHT_HEIGHT + 64) y -= flightBackdropPeriod
        if (y < -64) continue
        pose.position.set(station.x - FLIGHT_WIDTH / 2, (FLIGHT_HEIGHT / 2 - y) / projectedY, 0)
        pose.rotation.z = station.x < FLIGHT_WIDTH / 2 ? -0.35 : 0.65
        pose.updateMatrix()
        mesh.setMatrixAt(mesh.count++, pose.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
    dispose() {
      scene.remove(mesh)
      mesh.dispose()
      geometry.dispose()
    },
  }
}
