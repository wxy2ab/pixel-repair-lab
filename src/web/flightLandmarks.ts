import * as THREE from 'three'
import { FLIGHT_HEIGHT, FLIGHT_WIDTH, type FlightConfig } from '../shared/flight'
import { flightBackdropPeriod, flightGroundOffset } from './flightBackdrop'

// Merge each installation into one geometry. All its visible copies share the same draw call.
function landmarkGeometry(setting: FlightConfig['setting']) {
  const vertices: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const color = new THREE.Color()
  function attach(raw: THREE.BufferGeometry, tint: string, x: number, y: number, z: number) {
    const shape = raw.toNonIndexed()
    shape.translate(x, y, z)
    const pos = shape.getAttribute('position'),
      normal = shape.getAttribute('normal')
    color.set(tint)
    for (let i = 0; i < pos.count; i++) {
      vertices.push(pos.getX(i), pos.getY(i), pos.getZ(i))
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      colors.push(color.r, color.g, color.b)
    }
    raw.dispose()
    shape.dispose()
  }
  function block(x: number, y: number, z: number, w: number, d: number, h: number, tint: string) {
    attach(new THREE.BoxGeometry(w, d, h), tint, x, y, z + h / 2)
  }
  function cylinder(x: number, y: number, z: number, low: number, high: number, h: number, tint: string) {
    const shape = new THREE.CylinderGeometry(high, low, h, 8)
    shape.rotateX(Math.PI / 2)
    attach(shape, tint, x, y, z + h / 2)
  }
  if (setting === 'coast') {
    // A striped harbor light rises from a rock breakwater.
    cylinder(0, 0, 0, 17, 14, 4, '#606f68')
    cylinder(0, 0, 4, 10, 8, 12, '#b2b7a5')
    cylinder(0, 0, 16, 8, 7, 10, '#af6c54')
    cylinder(0, 0, 26, 7, 6, 12, '#b9baa3')
    cylinder(0, 0, 38, 8, 8, 2, '#475c66')
    cylinder(0, 0, 40, 4, 4, 6, '#e1bf80')
    cylinder(0, 0, 46, 7, 1, 5, '#5c827a')
    for (const side of [-1, 1]) block(side * 4, -3, 40, 1, 1, 7, '#405761')
  } else if (setting === 'canyon') {
    // Ore hoppers and a transfer gantry over the canyon rim.
    block(0, 0, 0, 28, 23, 3, '#6e6268')
    for (const side of [-1, 1]) {
      cylinder(side * 8, 0, 3, 6, 7, 14, '#9a7a69')
      cylinder(side * 8, 0, 17, 7, 4, 4, '#a38d77')
      block(side * 10, -8, 2, 2, 2, 26, '#665c63')
    }
    block(0, -8, 27, 25, 3, 3, '#a88a6b')
    block(-1, -8, 30, 10, 6, 5, '#88716a')
    block(7, 8, 3, 5, 6, 6, '#758382')
  } else {
    // A solar relay hangs above the orbital route.
    cylinder(0, 0, 0, 5, 6, 10, '#878598')
    block(0, 0, 8, 50, 3, 3, '#9b9185')
    for (const side of [-1, 1]) {
      block(side * 19, 0, 11, 21, 17, 2, '#506e8e')
      for (const cell of [-1, 0, 1]) block(side * 19 + 5 * cell, 0, 13, 1, 17, 0.7, '#85939c')
      block(side * 19, 0, 13, 21, 1, 0.7, '#738fa1')
    }
    cylinder(0, 0, 10, 3, 2, 12, '#b5a38e')
    cylinder(0, 0, 21, 2, 8, 4, '#a09fab')
    cylinder(0, 0, 25, 1, 0.5, 5, '#8b877e')
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

export function createFlightLandmarks(
  scene: THREE.Scene,
  material: THREE.Material,
  setting: FlightConfig['setting'],
) {
  const geometry = landmarkGeometry(setting)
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
