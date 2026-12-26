// Small pictures of every building, soldier and foe for the buttons, taken from the very models that run about in the field.
// Those that any battle needs fit on one sheet that is drawn once, before the first frame, and shared by every button. The
// looks of single levels are taken one at a time, when a panel first asks for them.
import * as THREE from 'three'
import { kitted, partsOf, type ModelLibrary } from './models'
import { stillMaterial } from './style'
import { HOUSES, MINES, WALLS, type BuildKind } from './tech'
import { ALLY_KINDS, FOE_KINDS } from './units'

export const FACES: string[] = [...HOUSES, ...WALLS.map(w => 'wall-' + w), ...MINES.map(m => 'mine-' + m), ...FOE_KINDS, ...ALLY_KINDS, 'core']
export const COLUMNS = 8
export const ROWS = Math.ceil(FACES.length / COLUMNS)
const CELL = 144
const isBuilding = (kind: string): kind is BuildKind => (HOUSES as readonly string[]).includes(kind)
/** The name of the picture of a building or a soldier at a level; `a` and `b` stand for the two callings. */
export const lookOf = (kind: string, level: number, spec = 0) => `${kind}:${spec ? 'ab'[spec - 1] : level}`
/** Where a picture is on the sheet, as CSS percentages. Buildings are on it as they look at level 3, soldiers in their plainest kit. */
export function faceAt(name: string) {
  const [kind, look] = name.split(':'), i = FACES.indexOf(kind)
  return i < 0 || (look && look !== (isBuilding(kind) ? '3' : '1')) ? null : { x: (i % COLUMNS) / (COLUMNS - 1) * 100, y: Math.floor(i / COLUMNS) / (ROWS - 1) * 100 }
}

/** The light, the camera and the stand that every picture is taken with. It borrows the canvas of the game. */
export class Studio {
  private scene = new THREE.Scene()
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60)
  private mat = stillMaterial({ value: new THREE.Color('#9fc4ff').multiplyScalar(.55) })
  private v = new THREE.Vector3()
  constructor(private renderer: THREE.WebGLRenderer, private lib: ModelLibrary) {
    const sun = new THREE.DirectionalLight('#fff3dc', 2.7)
    sun.position.set(-2, 4, 3)
    this.scene.add(new THREE.HemisphereLight('#eaf3ff', '#8a7a8c', 2.1), sun)
  }
  /** Lets the graphics card prepare, so that the first picture does not hold up the game. */
  warm() {
    const probe = new THREE.Mesh(this.lib.still('gem'), this.mat)
    this.scene.add(probe); this.renderer.compile(this.scene, this.camera); this.scene.remove(probe)
  }
  private shapes(name: string) {
    const { lib } = this, [kind, look = ''] = name.split(':')
    if (kind === 'core') return [lib.still(kind, ['base', 'crystal', 'ring'])]
    if (!isBuilding(kind)) return [lib.still(kind, kitted(lib.joints(kind), +look || 1))]
    const { base, head } = partsOf(kind, +look || 3, look === 'a' ? 1 : look === 'b' ? 2 : 0, lib)
    return [lib.still(kind, base), ...(head ? [lib.still(kind, head)] : [])]
  }
  /** Takes one picture after the other, each in a square of the canvas, and leaves the renderer as it was found. */
  session(names: string[], place: (i: number) => [x: number, y: number, size: number], each?: (name: string) => void) {
    const { renderer } = this, color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), size = renderer.getSize(new THREE.Vector2())
    renderer.setClearColor(0, 0)
    renderer.setScissorTest(true)
    names.forEach((name, i) => { this.shoot(name, ...place(i)); each?.(name) })
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, size.x, size.y)
    renderer.setClearColor(color, alpha)
  }
  private shoot(name: string, x: number, y: number, size: number) {
    const { renderer, scene, camera, v } = this, building = isBuilding(name.split(':')[0]), meshes = this.shapes(name).map(g => new THREE.Mesh(g, this.mat))
    // Walls are seen along their length, everything that has a face from the front quarter.
    const turn = name.startsWith('wall') ? .75 : building || name.startsWith('mine') || name === 'core' ? .5 : .42
    camera.position.set(Math.sin(turn), building ? .78 : .5, Math.cos(turn)).multiplyScalar(20)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    const inv = camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const m of meshes) { const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y) } }
    const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.06, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    camera.left = cx - half; camera.right = cx + half; camera.top = cy + half; camera.bottom = cy - half
    camera.updateProjectionMatrix()
    renderer.setViewport(x, y, size, size)
    renderer.setScissor(x, y, size, size)
    scene.add(...meshes)
    renderer.render(scene, camera)
    scene.remove(...meshes)
  }
  /** A copy of the lower left part of the canvas. It has to be made before the browser shows the canvas. */
  lift(w: number, h: number) {
    const from = this.renderer.domElement, copy = document.createElement('canvas')
    copy.width = w; copy.height = h
    copy.getContext('2d')?.drawImage(from, 0, from.height - h, w, h, 0, 0, w, h)
    return copy
  }
  /** Draws the sheet, for which the canvas has to be made as large as the sheet is. */
  sheet() {
    const w = COLUMNS * CELL, h = ROWS * CELL
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(w, h, false)
    this.session(FACES, i => [i % COLUMNS * CELL, h - (Math.floor(i / COLUMNS) + 1) * CELL, CELL])
    return this.lift(w, h)
  }
  /** Takes a few of the pictures that panels have asked for, in a corner of the canvas. To be called just before a frame, which covers them. */
  develop() {
    if (!asked.length) return
    const size = CELL / this.renderer.getPixelRatio()
    this.session(asked.splice(0, 3), () => [0, 0, size], name => shots.set(name, this.lift(CELL, CELL).toDataURL()))
    for (const tell of waiting) tell()
  }
  dispose() { this.mat.dispose() }
}

let sheet: Promise<string> | null = null
/** An address for the sheet, which is drawn when the first battle opens, before its first frame. */
export const portraits = (studio: Studio): Promise<string> => sheet ??= new Promise(done => studio.sheet().toBlob(blob => done(blob ? URL.createObjectURL(blob) : '')))

const shots = new Map<string, string>(), asked: string[] = [], waiting = new Set<() => void>()
/** The picture of a look that is not on the sheet, or nothing yet, in which case it will be taken with the next frame. */
export function shotOf(name: string) {
  const shot = shots.get(name)
  if (shot === undefined && !asked.includes(name)) asked.push(name)
  return shot
}
/** Tells when new pictures have been taken. */
export function onShot(tell: () => void) { waiting.add(tell); return () => { waiting.delete(tell) } }
