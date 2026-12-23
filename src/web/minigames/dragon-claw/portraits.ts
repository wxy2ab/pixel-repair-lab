// Small pictures of every building and soldier for buttons and panels, photographed once from the real models.
import * as THREE from 'three'
import { bastionParts, coreParts, crown, dressed, ORB, orbHeight, PREFABS, RIDERS, STEP_UP } from './buildings'
import { buildById, MAX_CORE, MAX_LEVEL } from './content'
import { Kit, paintMaterial, type Dye, type Part, type Shapes } from './kit'
import { pathsOf } from './paths'
import { LOOKS, VETERANS } from './sprites'
import type { School } from './types'

const COLS = 10, CELL = 128
export interface Portraits { url: string; at: ReadonlyMap<string, number>; rows: number }
let ready: Promise<Portraits | null> | undefined

/** Name of the picture that shows a building at its level. */
export const atLevel = (id: string, level: number, path?: string) => level > 1 ? id + '@' + level + (path ? '.' + path : '') : id

function nest(id: string, level = 1, school?: School): Part[] {
  const parts = [...dressed(id, buildById.get(id)!.side, level, school), ...(school ? crown(school) : [])], rider = RIDERS[id], lift = STEP_UP(level)
  if (rider) {
    const { m, dye, s, seat, wing } = rider, [x, , z] = seat, y = seat[1] + lift
    parts.push({ m, dye, s, at: [x, y, z], j: ['body'] },
      { m, dye, s, at: [x + wing[0] * s, y + wing[1] * s, z + wing[2] * s], j: ['wing'], tilt: [0, 14] },
      { m, dye, s: [-s, s, s], at: [x - wing[0] * s, y + wing[1] * s, z + wing[2] * s], j: ['wing'], tilt: [0, -14] })
  }
  if (id === 'loongs' || id === 'emperors') {
    const dye: Dye = id === 'emperors' ? 'crimson' : 'none'
    // The loong coils above its palace, head to the front.
    for (let i = 0; i < 9; i++) {
      const a = 1.2 + i * .42
      parts.push({ m: 'loong', dye, j: ['seg'], s: 1.05 - i * .05, at: [Math.sin(a) * 2.3, 4.4 + lift + Math.sin(i * .8) * .35 + i * .08, Math.cos(a) * 2], r: a * 180 / Math.PI - 90 })
    }
    parts.push({ m: 'loong', dye, j: ['head'], s: 1.25, at: [Math.sin(.8) * 2.3, 4.5 + lift, Math.cos(.8) * 2 + .2], r: -30 })
  }
  if (id === 'guild') parts.push({ m: 'windmill', j: ['sails'], dye: 'blue', s: .82, at: [Math.sin(.35) * .86, 3.03, Math.cos(.35) * .86], r: 20, tilt: [0, 30] })
  return parts
}

/** Photographs everything on first use; later calls share the same sheet. Null when 3D graphics are unavailable. */
export function portraits(shapes: Shapes): Promise<Portraits | null> {
  return ready ??= shoot(shapes).catch(() => null)
}
async function shoot(shapes: Shapes): Promise<Portraits> {
  const jobs: [string, Part[]][] = [
    ...Object.keys(PREFABS).map((id): [string, Part[]] => [id, nest(id)]),
    ...Object.entries(LOOKS).map(([id, look]): [string, Part[]] => ['unit:' + id, look.parts(12)]),
    ...Object.entries(VETERANS).flatMap(([id, looks]) => looks.map((look, i): [string, Part[]] => ['unit:' + id + (i + 1), look.parts(12)])),
    ...[0, 1].map((side): [string, Part[]] => ['bastion' + side, bastionParts(side, 2)]),
    ...Object.keys(PREFABS).filter(id => buildById.get(id)!.kind !== 'support').flatMap(id => [...Array.from({ length: MAX_LEVEL - 2 }, (_, i): [string, Part[]] => [atLevel(id, i + 2), nest(id, i + 2)]),
      ...pathsOf(id).map((p): [string, Part[]] => [atLevel(id, MAX_LEVEL, p.id), nest(id, MAX_LEVEL, p.school)])]),
    ...[0, 1].flatMap(side => Array.from({ length: MAX_CORE }, (_, i): [string, Part[]] => [atLevel('core' + side, i + 1), [...coreParts(side, i + 1), { ...ORB(side, i + 1)[0], at: [0, orbHeight(i + 1), 0] }]])),
  ]
  const rows = Math.ceil(jobs.length / COLS), canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1); renderer.setSize(COLS * CELL, rows * CELL, false); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; renderer.setScissorTest(true)
  const kit = new Kit(shapes), material = paintMaterial(), scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff3d6', 2.7)
  scene.add(sun, new THREE.HemisphereLight('#dfeaff', '#6d6257', 1.7))
  sun.position.set(-3, 7, 6)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -40, 80), at = new Map<string, number>()
  const turn = .42, down = .55, right = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)), back = new THREE.Vector3(Math.sin(turn) * Math.cos(down), Math.sin(down), Math.cos(turn) * Math.cos(down))
  const up = new THREE.Vector3().crossVectors(back, right), v = new THREE.Vector3()
  for (const [n, [id, parts]] of jobs.entries()) {
    // In small batches, so the game underneath keeps moving.
    if (n % 8 === 7) await new Promise(next => setTimeout(next))
    const geometry = kit.build(parts), mesh = new THREE.Mesh(geometry, material), points = geometry.attributes.position
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points, i)
      const x = v.dot(right), y = v.dot(up)
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
    const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.06, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    camera.position.copy(back).multiplyScalar(20).addScaledVector(right, cx).addScaledVector(up, cy)
    camera.up.set(0, 1, 0); camera.lookAt(v.copy(camera.position).sub(back))
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half }); camera.updateProjectionMatrix()
    const x = n % COLS * CELL, y = (rows - 1 - Math.floor(n / COLS)) * CELL
    renderer.setViewport(x, y, CELL, CELL); renderer.setScissor(x, y, CELL, CELL)
    scene.add(mesh); renderer.render(scene, camera); scene.remove(mesh)
    geometry.dispose(); at.set(id, n)
  }
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done))
  material.dispose(); renderer.dispose(); renderer.forceContextLoss()
  if (!blob) throw Error('No picture')
  return { url: URL.createObjectURL(blob), at, rows }
}
/** Background styles that show one picture of the sheet at any size. */
export function portraitStyle(sheet: Portraits, id: string) {
  const n = sheet.at.get(id) ?? 0
  return { backgroundImage: `url(${sheet.url})`, backgroundSize: `${COLS * 100}% ${sheet.rows * 100}%`,
    backgroundPosition: `${n % COLS / (COLS - 1) * 100}% ${sheet.rows > 1 ? Math.floor(n / COLS) / (sheet.rows - 1) * 100 : 0}%` }
}
