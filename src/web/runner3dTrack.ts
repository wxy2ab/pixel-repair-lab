import * as THREE from 'three'
import { RUNNER_GEOMETRY } from '../shared/runner'
import type { RunnerTrack } from '../shared/types'
import type { createStationModels } from './station3d/models'

// The track always runs towards -Z. The two cameras look at it from the side or from behind.
export const RUNNER_LANE_WIDTH = 46
export const laneX = (lane: number) => (lane - 1) * RUNNER_LANE_WIDTH

type Block = { x: number; y: number; z: number; w: number; h: number; d: number; color: number; pitch?: number }
type Models = ReturnType<typeof createStationModels>

export function createRunnerTrack(scene: THREE.Scene, track: RunnerTrack, models: Models) {
  const vertical = track.orientation === 'vertical'
  const setting = track.setting ?? 'harbor'
  const lanes = vertical ? [0, 1, 2] : [1]
  const laneWidth = vertical ? RUNNER_LANE_WIDTH : 62
  const half = lanes.length * laneWidth / 2
  const end = track.length + 320
  const stripe = { harbor: 0xe7c795, alpine: 0x9ec5ad, observatory: 0xbaafce }[setting]
  const steel: Block[] = [], lights: Block[] = [], drums: Block[] = [], domes: Block[] = []
  const backgroundSteel: Block[] = [], backgroundLights: Block[] = []
  let behindTrack = false
  const rotorPositions: { x: number; y: number; distance: number; size: number }[] = []
  function box(x: number, y: number, distance: number, w: number, h: number, d: number, color: number, glow = false, pitch = 0) {
    const blocks = behindTrack ? (glow ? backgroundLights : backgroundSteel) : (glow ? lights : steel)
    blocks.push({ x, y, z: -distance, w, h, d, color, pitch })
  }
  function brace(x: number, y1: number, d1: number, y2: number, d2: number, width: number, color: number) {
    box(x, (y1 + y2) / 2, (d1 + d2) / 2, width, width, Math.hypot(y2 - y1, d2 - d1), color, false,
      Math.atan2(y2 - y1, d2 - d1))
  }
  function tankPart(parts: Block[], x: number, y: number, distance: number, radius: number, h: number, color: number) {
    parts.push({ x, y, z: -distance, w: radius, h, d: radius, color })
  }

  for (const lane of lanes) {
    const center = laneX(lane)
    const laneObstacles = vertical ? track.obstacles.filter(o => o.lane === lane) : track.obstacles
    const gaps = laneObstacles.filter(o => o.kind === 'gap').sort((a, b) => a.x - b.x)
    function deck(from: number, to: number) {
      if (from >= to) return
      const d = to - from, mid = (from + to) / 2
      box(center, -6.6, mid, laneWidth, 9.2, d, 0x24465a)
      box(center, -1.3, mid, laneWidth - .7, 2.6, d, lane === 1 ? 0x52647a : 0x445c70)
      for (const side of [-1, 1]) {
        const edge = center + side * (laneWidth / 2 - 1.4)
        if (Math.abs(edge) < half - 2) continue
        box(edge, .6, mid, 2.3, 1.4, d, 0x9be7dc, true)
        box(edge, -9.8, mid, 3.2, 3.2, d, 0x267e86)
        box(edge, -18.4, mid, 2.9, 2.6, d, 0x397382)
        for (let at = from; at < to - 2; at += 45) {
          const next = Math.min(to, at + 45)
          brace(edge, -11, at, -18.4, (at + next) / 2, 2.1, 0x31818a)
          brace(edge, -18.4, (at + next) / 2, -11, next, 2.1, 0x31818a)
        }
      }
      for (let line = Math.ceil(from / 72) * 72; line + 10 < to; line += 72) {
        box(center, .08, line, laneWidth - 5.5, .16, .8, 0x374b5c)
        if (vertical && lane < 2) box(center + laneWidth / 2, .18, line + 6, 1.65, .36, 11, 0xd1e0cf)
      }
    }
    let from = -320
    for (const gap of gaps) {
      deck(from, gap.x)
      box(center, -.7, gap.x - 1.4, laneWidth - 2, 2.2, 2.6, 0xffaa63, true)
      box(center, -.7, gap.x + gap.width + 1.4, laneWidth - 2, 2.2, 2.6, 0xffaa63, true)
      from = Math.max(from, gap.x + gap.width)
    }
    deck(from, end)
  }
  // Keep the underside open: the child sees daylight through a missing deck.
  for (let d = -258; d < end; d += 154) {
    for (const side of [-1, 1]) {
      const lane = side < 0 ? 0 : 2
      if (track.obstacles.some(o => o.kind === 'gap' && (!('lane' in o) || o.lane === lane)
        && d >= o.x - 9 && d <= o.x + o.width + 9)) continue
      const x = side * (half - 8)
      box(x, -88, d, 7.5, 140, 9.5, 0x375668)
      box(x, -103, d, 13.4, 16, 15.8, 0x63858a)
      box(x, -26, d, 13, 14, 14, 0x597f83)
      box(x, -25, d, 13.4, 3, 14.4, 0xe6a96f)
      brace(x, -40, d, -17, d - 17, 4, 0x395e69)
      brace(x, -40, d, -17, d + 17, 4, 0x395e69)
      if (vertical || side < 0) {
        box(side * (half + 1), 3.5, d, 2.6, 7, 3.4, 0x305064)
        box(side * (half + 1), 7.7, d, 3.1, 1.6, 3.8, 0xffdd95, true)
      }
    }
  }

  // Start timing mats sit flush on the road. The signal mast is on the far shoulder.
  for (let i = 0; i < lanes.length * 8; i++) {
    const w = half * 2 / (lanes.length * 8)
    for (const row of [0, 1]) box(-half + (i + .5) * w, .19, -12 - row * 4, w, .32, 4, (i + row) % 2 ? 0x334658 : stripe)
  }
  const mastX = -half - 6
  box(mastX, -1, -24, 11, 5, 17, 0x365269)
  box(mastX, 17, -24, 3.7, 34, 4.5, 0x506575)
  box(mastX, 37, -24, 7.6, 11, 20, 0x304955)
  for (const offset of [-6, 0, 6]) {
    box(mastX + 4, 37, -24 + offset, 1.1, 4.6, 3.6, 0x9be4bd, true)
  }
  box(mastX, 37, -13.6, 3.6, 1.4, 1.2, 0x9be4bd, true)
  // A series of separate islands, with open water and sky between landmarks.
  behindTrack = true
  for (const side of vertical ? [-1, 1] : [-1]) {
    for (let i = -1; i * 440 < end + 600; i++) {
      const d = i * 440 + (side < 0 ? 78 : 286)
      const x = side * (half + 169 + (i % 2 ? 53 : 0))
      const island = setting === 'observatory' ? 0x526078 : setting === 'alpine' ? 0x547a76 : 0x607982
      for (const footing of [-45, 0, 45]) {
        box(x, -100, d + footing, 49, 75, 12, island)
        brace(x - side * 22, -92, d + footing, -62, d + footing - 15, 7, island)
      }
      box(x, -64, d, 83, 8, 146, island)
      box(x, -59, d, 87, 3, 148, 0x8ca19b)
      box(x, -49, d + 35, 55, 22, 47, island)
      box(x, -37, d + 35, 59, 3.5, 51, 0x93a8a3)
      for (let window = -1; window <= 1; window++) {
        box(x - side * 28, -47, d + 35 + window * 11, 1.1, 3, 6.5, 0xb2d7c9, true)
      }
      if (setting === 'harbor') {
        // A dockside crane with a suspended four-corner container spreader.
        const top = 28 + ((i + 2) % 3) * 10
        const color = 0x9c7665
        for (const leg of [-1, 1]) {
          brace(x, -59, d + leg * 20, top, d + leg * 6, 5.2, color)
          box(x, -48, d + leg * 18, 9, 3, 9, 0xe1b288)
        }
        box(x, top + 1, d + 18, 8, 5, 83, color)
        box(x, top, d - 19, 15, 11, 15, 0xa1b1a8)
        box(x - side * 8, top + 1, d - 19, 1.5, 5, 9, 0x688491)
        brace(x, top + 1, d - 19, top + 24, d + 1, 2.1, color)
        brace(x, top + 24, d + 1, top + 2, d + 55, 2.1, color)
        for (const cable of [-2.3, 2.3]) box(x, top - 17, d + 52 + cable, 1.2, 35, 1.2, 0x536c7c)
        box(x, top - 36, d + 52, 10, 5.5, 17, 0xbd8e72)
        for (let j = 0; j < 3; j++) box(x - side * 14, -55 + 5 * (j % 2), d - 42 + 14 * j, 18, 10, 13, j % 2 ? 0x9d8775 : 0x628a8b)
        if (i % 2 === 0) {
          const quay = x + side * 32, bow = d + 150
          box(quay, -104, bow, 21, 9, 65, 0x4d6877)
          box(quay, -99, bow, 22, 3, 72, 0xd5b399)
          box(quay, -91, bow - 21, 17, 13, 13, 0xbec9bb)
          box(quay, -83, bow - 21, 18.5, 2.4, 15, 0x666f78)
          box(quay, -78, bow - 21, 2.2, 10, 2.2, 0x8f9a99)
          box(quay, -72, bow - 21, 2.6, 1.5, 2.6, 0xe4c6a3, true)
          box(quay - side * 9, -89, bow - 21, 1.2, 3, 9, 0x466e83)
          for (const offset of [0, 14]) box(quay, -93, bow + offset, 17, 10, 12, offset ? 0xa37865 : 0x6d9394)
        }
      } else if (setting === 'alpine') {
        const top = 38 + (i % 2 ? 14 : 0)
        tankPart(drums, x, (top - 58) / 2, d - 18, 3.4, top + 58, 0xa0b4a6)
        box(x, top, d - 18, 13, 5, 5.5, 0xacbdb0)
        rotorPositions.push({ x: x - side * 7.4, y: top, distance: d - 18, size: 29 + (i % 2 ? 5 : 0) })
        for (const offset of [-12, 7]) {
          tankPart(drums, x, -46, d + offset, 8, 26, 0x789b97)
          tankPart(domes, x, -33, d + offset, 8.3, 3.2, 0xa7b5a1)
        }
        // A pair of penstocks follows the slope into the powerhouse below the deck.
        for (const offset of [-7, 7]) brace(x + offset, -33, d + 30, -93, d + 79, 5.2, 0x77969c)
      } else {
        tankPart(drums, x, -38, d - 14, 23, 45, 0x6f8398)
        tankPart(drums, x, -17, d - 14, 25, 4, 0xb5c9cc)
        tankPart(domes, x, -14, d - 14, 24, 22, 0xb9d4d5)
        box(x - side * 18, -7, d - 14, 9, 13, 4.2, 0x566e87)
        brace(x - side * 12, -7, d - 14, 13, d + 4, 7, 0x859fb2)
        brace(x - side * 12, 12, d + 3, 16, d + 7, 9, 0xb9d3d6)
        const antenna = d + 48
        box(x, 0, antenna, 2.4, 66, 2.4, 0x91aab9)
        for (const offset of [-13, 13]) brace(x, -37, antenna + offset, 14, antenna, 1.4, 0x6c859b)
        box(x, 33, antenna, 3.2, 3.2, 3.2, 0xffbd92, true)
        for (const tier of [5, 17]) {
          box(x, tier, antenna, 2.7, 1.8, 19, 0x93a9b8)
          for (const tip of [-8, 8]) box(x, tier + 2.1, antenna + tip, 1.8, 5.8, 1.8, 0xa6bed1)
        }
      }
    }
  }
  behindTrack = false
  for (const obstacle of track.obstacles) {
    const x = 'lane' in obstacle ? laneX(obstacle.lane) : 0, mid = obstacle.x + obstacle.width / 2
    if (obstacle.kind === 'crate') {
      const crate = models.cargoCrate()
      crate.userData.parkedBadge.visible = false
      const height = vertical ? 27 : RUNNER_GEOMETRY.crateHeight
      crate.scale.set((laneWidth - 9) / .76, height / .60, obstacle.width / .76)
      crate.position.set(x, -1, -mid)
      scene.add(crate)
    } else if (obstacle.kind === 'beam') {
      const { beamTop, beamBottom } = RUNNER_GEOMETRY
      box(x, (beamTop + beamBottom) / 2, mid, laneWidth + 3, beamTop - beamBottom, obstacle.width, 0x25485b)
      box(x, beamTop - 4, mid, laneWidth + 6, 8, obstacle.width + 3, 0xc17644)
      box(x, beamBottom + 3.1, mid, laneWidth + 5, 6.2, obstacle.width + 1.6, 0xffc965)
      for (let mark = obstacle.x + 2; mark + 3 < obstacle.x + obstacle.width; mark += 8) {
        box(x + laneWidth / 2 + 2.6, beamBottom + 2.1, mark, .7, 4.2, 3.4, 0x4b413b)
      }
      const face = x + laneWidth / 2 + 2.1
      for (const edge of [-1, 1]) {
        box(face, (beamTop + beamBottom) / 2, mid + edge * (obstacle.width / 2 - 1.6), 2.5, beamTop - beamBottom - 6, 1.6, 0x628b91)
      }
      for (const y of [beamTop - 23, beamTop - 31]) {
        const span = Math.min(7.5, obstacle.width * .26)
        brace(face, y + 3, mid - span, y - 1, mid, 2, 0xffdc78)
        brace(face, y - 1, mid, y + 3, mid + span, 2, 0xffdc78)
      }
      // Ceiling crane behind the running surface; its support never occupies the lane.
      box(-half - 10, 17, mid, 6, 150, 7, 0x394d62)
      box(-12, beamTop + 8, mid, laneWidth + 3, 5, 7, 0x657a84)
      for (const side of [-1, 1]) box(x + side * 18, beamTop + 3, mid, 2, 7, 2, 0xa0c3bd)
    }
  }
  for (const side of [-1, 1]) {
    box(side * (half + 3), 38, track.length, 5.4, 77, 6, 0x38727c)
    box(side * (half + 3), 40, track.length, 6.1, 10, 6.4, 0x7af4c2, true)
  }
  box(0, 75, track.length, half * 2 + 11, 7, 7, 0xd1e6dc)
  for (let col = 0; col < 12; col++) {
    const w = (half * 2 + 11) / 12
    box(-half - 5.5 + (col + .5) * w, 75 + (col % 2 ? 1.7 : -1.7), track.length, w, 3.5, 7.3, 0x244454)
  }
  // A small warm glint distinguishes floating pickups from amber hazard markings.
  const sparkle = document.createElement('canvas')
  sparkle.width = sparkle.height = 64
  const ink = sparkle.getContext('2d')!
  const aura = ink.createRadialGradient(32, 32, 6, 32, 32, 31)
  aura.addColorStop(0, '#ffd47a77')
  aura.addColorStop(1, '#ffc46b00')
  ink.fillStyle = aura
  ink.fillRect(0, 0, 64, 64)
  ink.fillStyle = '#fff0a9'
  ink.beginPath()
  ink.moveTo(48, 5)
  ink.lineTo(50, 12)
  ink.lineTo(57, 14)
  ink.lineTo(50, 16)
  ink.lineTo(48, 22)
  ink.lineTo(46, 16)
  ink.lineTo(40, 14)
  ink.lineTo(46, 12)
  ink.closePath()
  ink.fill()
  const glowMap = new THREE.CanvasTexture(sparkle)
  glowMap.colorSpace = THREE.SRGBColorSpace
  const glint = new THREE.SpriteMaterial({ map: glowMap, transparent: true, depthWrite: false, toneMapped: false })
  const cells = track.cells.map(cell => {
    const battery = models.battery()
    battery.scale.setScalar(28)
    battery.position.set('lane' in cell ? laneX(cell.lane) : 0, ('y' in cell ? cell.y : 17) - 7, -cell.x)
    const glow = new THREE.Sprite(glint)
    glow.scale.setScalar(.85)
    glow.position.y = .27
    battery.add(glow)
    scene.add(battery)
    return battery
  })
  const cube = new THREE.BoxGeometry()
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 14)
  const dome = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2)
  const painted = new THREE.MeshStandardMaterial({ roughness: .74, metalness: .13 })
  const lit = new THREE.MeshBasicMaterial({ toneMapped: false })
  const transform = new THREE.Object3D(), tint = new THREE.Color()
  const islands = new THREE.Group()
  scene.add(islands)
  function batch(blocks: Block[], material: THREE.Material, shape: THREE.BufferGeometry, group: THREE.Object3D = scene) {
    const mesh = new THREE.InstancedMesh(shape, material, blocks.length)
    for (const [i, b] of blocks.entries()) {
      transform.position.set(b.x, b.y, b.z)
      transform.rotation.set(b.pitch ?? 0, 0, 0)
      transform.scale.set(b.w, b.h, b.d)
      transform.updateMatrix()
      mesh.setMatrixAt(i, transform.matrix)
      mesh.setColorAt(i, tint.setHex(b.color))
    }
    group.add(mesh)
    return mesh
  }
  const batches = [batch(steel, painted, cube), batch(lights, lit, cube)]
  batches.push(batch(backgroundSteel, painted, cube, islands))
  if (backgroundLights.length) batches.push(batch(backgroundLights, lit, cube, islands))
  if (drums.length) batches.push(batch(drums, painted, cylinder, islands))
  if (domes.length) batches.push(batch(domes, painted, dome, islands))
  // Three tapered blades share a mesh. All turbines update in one instanced draw.
  const blades: THREE.Shape[] = []
  for (let i = 0; i < 3; i++) {
    const bladeShape = new THREE.Shape()
    const a = i * 2 * Math.PI / 3, c = Math.cos(a), s = Math.sin(a)
    const at = (x: number, y: number) => new THREE.Vector2(x * c - y * s, y * c + x * s)
    const polygon = [[-.065, -.02], [-.075, .32], [.065, 1], [.11, .98], [.07, .23], [.05, .01]]
    for (const [j, point] of polygon.entries()) {
      const p = at(point[0], point[1])
      if (!j) bladeShape.moveTo(p.x, p.y)
      else bladeShape.lineTo(p.x, p.y)
    }
    bladeShape.closePath()
    blades.push(bladeShape)
  }
  const rotorGeometry = new THREE.ShapeGeometry(blades).rotateY(Math.PI / 2)
  const rotorMaterial = new THREE.MeshStandardMaterial({ color: 0xc7d0b7, side: THREE.DoubleSide })
  const rotors = new THREE.InstancedMesh(rotorGeometry, rotorMaterial, rotorPositions.length)
  if (rotorPositions.length) islands.add(rotors)
  function animate(tick: number, parallax: number) {
    islands.position.z = -parallax
    for (const [i, hub] of rotorPositions.entries()) {
      transform.position.set(hub.x, hub.y, -hub.distance)
      transform.rotation.set(i * 2.5 + tick * .009, 0, 0)
      transform.scale.setScalar(hub.size)
      transform.updateMatrix()
      rotors.setMatrixAt(i, transform.matrix)
    }
    if (rotorPositions.length) rotors.instanceMatrix.needsUpdate = true
  }
  return { cells, animate, dispose() {
    for (const mesh of batches) mesh.dispose()
    rotors.dispose()
    rotorGeometry.dispose()
    rotorMaterial.dispose()
    glowMap.dispose()
    glint.dispose()
    cube.dispose()
    cylinder.dispose()
    dome.dispose()
    painted.dispose()
    lit.dispose()
  } }
}
