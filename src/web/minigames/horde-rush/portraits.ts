// Small pictures of every building, soldier and foe for the buttons, taken from the very models that run about in the field.
// All of them fit on one sheet that is drawn once, before the first frame, and shared by every button.
import * as THREE from 'three'
import type { ModelLibrary } from './models'
import { stillMaterial } from './style'
import { BUILDS, MINES, WALLS, type BuildKind } from './tech'
import { ALLY_KINDS, FOE_KINDS } from './units'
import { partsOf } from './works'

export const FACES: string[] = [...BUILDS, ...WALLS.map(w => 'wall-' + w), ...MINES.map(m => 'mine-' + m), ...FOE_KINDS, ...ALLY_KINDS, 'core']
export const COLUMNS = 8
export const ROWS = Math.ceil(FACES.length / COLUMNS)
const CELL = 144
/** Where the picture of something is on the sheet, as CSS percentages. */
export function faceAt(name: string) {
  const i = FACES.indexOf(name)
  return i < 0 ? null : { x: (i % COLUMNS) / (COLUMNS - 1) * 100, y: Math.floor(i / COLUMNS) / (ROWS - 1) * 100 }
}

let sheet: Promise<string> | null = null
/** Draws the sheet on the canvas of the game before it is shown and hands back an address for it. */
export function portraits(renderer: THREE.WebGLRenderer, lib: ModelLibrary): Promise<string> {
  return sheet ??= new Promise(done => {
    const w = COLUMNS * CELL, h = ROWS * CELL, scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60)
    const mat = stillMaterial({ value: new THREE.Color('#9fc4ff').multiplyScalar(.55) }), v = new THREE.Vector3(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha()
    const sun = new THREE.DirectionalLight('#fff3dc', 2.7)
    sun.position.set(-2, 4, 3)
    scene.add(new THREE.HemisphereLight('#eaf3ff', '#8a7a8c', 2.1), sun)
    renderer.setPixelRatio(1)
    renderer.setSize(w, h, false)
    renderer.setClearColor(0, 0)
    renderer.clear()
    renderer.setScissorTest(true)
    FACES.forEach((name, i) => {
      const building = (BUILDS as readonly string[]).includes(name), kind = name as BuildKind
      const { base, head } = building ? partsOf(kind, 1, 0, lib) : { base: undefined, head: null }
      const meshes = [lib.still(name, base), ...(head ? [lib.still(name, head)] : [])].map(g => new THREE.Mesh(g, mat))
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
      const px = i % COLUMNS * CELL, py = h - (Math.floor(i / COLUMNS) + 1) * CELL
      renderer.setViewport(px, py, CELL, CELL)
      renderer.setScissor(px, py, CELL, CELL)
      scene.add(...meshes)
      renderer.render(scene, camera)
      scene.remove(...meshes)
    })
    // The picture has to be copied out before the browser shows the canvas.
    const copy = document.createElement('canvas')
    copy.width = w; copy.height = h
    copy.getContext('2d')?.drawImage(renderer.domElement, 0, 0)
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, w, h)
    renderer.setClearColor(color, alpha)
    mat.dispose()
    copy.toBlob(blob => done(blob ? URL.createObjectURL(blob) : ''))
  })
}
