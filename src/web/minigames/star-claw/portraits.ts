// Small pictures of every building, soldier and place for buttons and panels, photographed once from the real models.
import * as THREE from 'three'
import { MAX_CORE, MAX_LEVEL, raceById } from './content'
import { buildPaint, Kit, life, mood, type Library, type Part } from './kit'
import { founded } from './plinth'
import { NEUTRALS, SITES, SOLID } from './sites'
import { TEAM, TEAM_LIGHT } from './sprites'
import { NEUTRAL, type Owner, type RaceId } from './types'

const COLS = 16, CELL = 128, CORE = 4.6
export interface Portraits { url: string; at: ReadonlyMap<string, number>; rows: number }
/** Name of the picture that shows something in the colours of its owner. */
export const face = (side: Owner, id: string, level = 1) => `${side}:${id}@${level}`
export const coreModel = (race: RaceId) => 'core-' + race

const ready = new Map<string, Promise<Portraits | null>>()
/** Photographs both armies on first use; later battles between the same races share the sheet. Null when 3D graphics are unavailable. */
export function portraits(libraries: readonly Library[], races: readonly [RaceId, RaceId]): Promise<Portraits | null> {
  const key = [...races, TEAM[0].getHexString(), TEAM_LIGHT[0].getHexString()].join()
  let sheet = ready.get(key)
  if (!sheet) ready.set(key, sheet = shoot(libraries, races).catch(() => null))
  return sheet
}
async function shoot(libraries: readonly Library[], races: readonly [RaceId, RaceId]): Promise<Portraits> {
  const kit = new Kit(libraries), levels = Array.from({ length: MAX_LEVEL }, (_, k) => k + 1), jobs: [name: string, owner: Owner, parts: Part[]][] = [], same: [name: string, as: string][] = []
  for (const side of [0, 1] as const) {
    const race = raceById.get(races[side])!
    for (let level = 1; level <= MAX_CORE; level++) jobs.push([face(side, coreModel(race.id), level), side, founded(coreModel(race.id), level, race.id, CORE)])
    for (const { id, r } of race.builds) for (const level of levels) jobs.push([face(side, id, level), side, founded(id, level, race.id, r)])
    // Soldiers get new gear with the level of their camp, but not every kind at every level.
    for (const { id } of race.units) for (const level of levels) {
      const stage = kit.has(id) ? kit.stageAt(id, level) : 1
      if (stage < level) same.push([face(side, id, level), face(side, id, stage)]); else jobs.push([face(side, id, level), side, [{ m: id, level }]])
    }
  }
  for (const { id } of SITES) for (const level of levels) jobs.push([face(NEUTRAL, id, level), NEUTRAL, founded(id, level, 'neutral', SOLID)])
  for (const { id } of NEUTRALS) jobs.push([face(NEUTRAL, id), NEUTRAL, [{ m: id, level: 1 }]])

  const rows = Math.ceil(jobs.length / COLS), canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1); renderer.setSize(COLS * CELL, rows * CELL, false); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; renderer.setScissorTest(true)
  const light = mood(), paints = TEAM.map((team, k) => buildPaint(life(team, TEAM_LIGHT[k]), light)), scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff0dc', 2.5)
  sun.position.set(-4, 8, 6); scene.add(sun, new THREE.HemisphereLight('#cfdcff', '#4a4468', 1.7))
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -40, 80), at = new Map<string, number>()
  const turn = .46, right = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)), back = new THREE.Vector3(), up = new THREE.Vector3(), v = new THREE.Vector3()
  for (const [n, [name, owner, parts]] of jobs.entries()) {
    // In small batches, so the battle underneath keeps moving.
    if (n % 6 === 5) await new Promise(next => setTimeout(next))
    if (!parts.every(part => kit.has(part.m))) continue
    const mesh = new THREE.Mesh(kit.build(parts), paints[owner]), points = mesh.geometry.attributes.position
    // From the front and a little above. Flat fliers are seen from higher up, or their wings would be a thin line.
    mesh.geometry.computeBoundingBox(); mesh.geometry.boundingBox!.getSize(v)
    const down = v.y < Math.max(v.x, v.z) * .38 && owner !== NEUTRAL && parts.length === 1 ? 1.05 : .58
    back.set(Math.sin(turn) * Math.cos(down), Math.sin(down), Math.cos(turn) * Math.cos(down)); up.crossVectors(back, right)
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (let i = 0; i < points.count; i++) {
      v.fromBufferAttribute(points as THREE.BufferAttribute, i)
      const x = v.dot(right), y = v.dot(up)
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
    const half = Math.max(x1 - x0, y1 - y0) / 2 * 1.05
    camera.position.copy(back).multiplyScalar(20).addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2)
    camera.lookAt(v.copy(camera.position).sub(back)); camera.updateMatrixWorld()
    Object.assign(camera, { left: -half, right: half, top: half, bottom: -half }); camera.updateProjectionMatrix()
    light.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); light.sun.value.copy(sun.position).normalize().transformDirection(camera.matrixWorldInverse)
    const x = n % COLS * CELL, y = (rows - 1 - Math.floor(n / COLS)) * CELL
    renderer.setViewport(x, y, CELL, CELL); renderer.setScissor(x, y, CELL, CELL)
    scene.add(mesh); renderer.render(scene, camera); scene.remove(mesh)
    at.set(name, n)
  }
  for (const [name, as] of same) if (at.has(as)) at.set(name, at.get(as)!)
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done))
  for (const paint of paints) paint.dispose()
  kit.dispose(); renderer.dispose(); renderer.forceContextLoss()
  if (!blob) throw Error('No picture')
  return { url: URL.createObjectURL(blob), at, rows }
}
/** Background styles that show one picture of the sheet at any size. */
export function portraitStyle(sheet: Portraits, id: string) {
  const n = sheet.at.get(id) ?? 0
  return { backgroundImage: `url(${sheet.url})`, backgroundSize: `${COLS * 100}% ${sheet.rows * 100}%`, backgroundPosition: `${n % COLS / (COLS - 1) * 100}% ${sheet.rows > 1 ? Math.floor(n / COLS) / (sheet.rows - 1) * 100 : 0}%` }
}
