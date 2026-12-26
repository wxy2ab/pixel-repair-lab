// Small pictures of every building, soldier and place for buttons and panels, taken once from the models the battle itself uses.
// They need no more than a handful of lines of light, so this runs on a small canvas of its own and never touches the battle.
import type { Vec } from './art/forge'
import { CLOTH, EMBER, Forge, GEM, LAMP, METAL, TEAM, TONE } from './art/forge'
import { MODELS } from './art/models'
import { spun } from './art/pose'
import { MAX_CORE, MAX_LEVEL, raceById, RACES, UNITS } from './content'
import { NEUTRALS } from './neutrals'
import { COLORS } from './scene/view'
import { Kit, libraryOf, lookOf } from './scene/kit'
import { plinths } from '../star-claw/plinth'
import { SITES, SOLID } from './sites'
import { NEUTRAL, type Owner, type RaceId } from './types'

const COLS = 16, CELL = 128, CORE = 4.6
export interface Portraits { url: string; at: ReadonlyMap<string, number>; rows: number }
/** Name of the picture that shows something in the colours of its owner. */
export const face = (side: Owner, id: string, level = 1) => `${side}:${id}@${level}`
/** A soldier by number. Hired ones keep the colours they came in. */
export const faceOf = (side: Owner, unit: number) => face(UNITS[unit].race === 'neutral' ? NEUTRAL : side, UNITS[unit].id)
export const coreModel = (race: RaceId) => 'core-' + race

const ready = new Map<string, Promise<Portraits | null>>()
/** Photographs both armies on first use; later battles between the same races share the sheet. With `guests` the soldiers of all other peoples are on it too,
 * in the enemy’s colours: missions and watches at the gate bring some along. Null when 3D graphics are unavailable. */
export function portraits(races: readonly [RaceId, RaceId], guests = false): Promise<Portraits | null> {
  const key = races.join() + (guests ? '+' : '')
  let sheet = ready.get(key)
  if (!sheet) ready.set(key, sheet = shoot(races, guests).catch(() => null))
  return sheet
}
/** Background styles that show one picture of the sheet at any size. */
export function portraitStyle(sheet: Portraits, id: string) {
  const n = sheet.at.get(id) ?? 0
  return { backgroundImage: `url(${sheet.url})`, backgroundSize: `${COLS * 100}% ${sheet.rows * 100}%`, backgroundPosition: `${n % COLS / (COLS - 1) * 100}% ${sheet.rows > 1 ? Math.floor(n / COLS) / (sheet.rows - 1) * 100 : 0}%` }
}

/** What the camera gets to see: corners, which way they look, their colour, their own light, and how shiny and how open they are. */
interface Figure { position: number[]; normal: number[]; base: number[]; glow: number[]; skin: number[]; index: number[] }
const real = (v: number) => (v / 255) ** 2.2, hex = (color: string): Vec => { const n = parseInt(color.slice(1), 16); return [real(n >> 16 & 255), real(n >> 8 & 255), real(n & 255)] }
const TEAMS = COLORS.teams.map(hex), TONES = COLORS.tones.map(hex)
const empty = (): Figure => ({ position: [], normal: [], base: [], glow: [], skin: [], index: [] })

/** Somebody at ease, in the gear of a level. */
function soldier(id: string, owner: Owner, gear: number): Figure {
  const { rig, build } = MODELS[id], rest = rig.clips.idle!.at(0), f = new Forge(0), out = empty()
  build(f)
  const { position, normal, color, meta, index } = f.finish((bone, x, y, z) => rest.spot(bone, [x, y, z])), team = TEAMS[owner], tone = TONES[owner], shown: boolean[] = []
  for (let k = 0; k < position.length / 3; k++) {
    const bone = meta[k * 4], kind = meta[k * 4 + 1], gate = meta[k * 4 + 3], c: Vec = [real(color[k * 4]), real(color[k * 4 + 1]), real(color[k * 4 + 2])]
    shown.push(gear >= gate % 8 && Math.floor(gate / 8) % 4 === 0)
    out.position.push(...rest.spot(bone, [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]])); out.normal.push(...spun(rest.turned(bone), [normal[k * 4], normal[k * 4 + 1], normal[k * 4 + 2]]))
    const base = c.map((v, q) => kind === TEAM ? v * team[q] : kind === CLOTH ? v * (.18 + team[q] * .82) : kind === LAMP ? v * .3 : kind === TONE ? v * tone[q] * .3 : kind === GEM ? v * (.55 + tone[q] * .72) : kind === EMBER ? v * .3 : v)
    out.base.push(...base); out.glow.push(...c.map((v, q) => kind === LAMP ? v * 1.9 : kind === TONE ? v * tone[q] * 2.1 : kind === GEM ? base[q] * .45 : kind === EMBER ? v * 1.1 + [.18, .06, 0][q] : 0))
    out.skin.push(kind === CLOTH ? .1 : meta[k * 4 + 2] / 255, kind === METAL ? .85 : 0, color[k * 4 + 3] / 255)
  }
  for (let i = 0; i < index.length; i += 3) if (shown[index[i]] && shown[index[i + 1]] && shown[index[i + 2]]) out.index.push(index[i], index[i + 1], index[i + 2])
  return out
}
/** One or more models of the kit in one picture: a building and what it stands on. */
function building(kit: Kit, parts: readonly { model: string; level: number; size: number }[], owner: Owner): Figure {
  const out = empty(), team = TEAMS[owner], tone = TONES[owner]
  for (const { model, level, size } of parts) {
    const { position, normal, color, skin, index } = kit.shape(model, level), first = out.position.length / 3
    for (let k = 0; k < position.length / 3; k++) {
      const share = skin[k * 4] / 255, glow = color[k * 4 + 3] / 255
      out.position.push(position[k * 3] * size, position[k * 3 + 1] * size, position[k * 3 + 2] * size); out.normal.push(normal[k * 4], normal[k * 4 + 1], normal[k * 4 + 2])
      const base = [0, 1, 2].map(q => real(color[k * 4 + q]) * (share ? (glow ? tone[q] : team[q]) * share : 1))
      out.base.push(...base.map(v => v * (1 - glow * .7))); out.glow.push(...base.map(v => v * glow * 2)); out.skin.push(.4, skin[k * 4 + 1] / 255, 1)
    }
    for (const i of index) out.index.push(first + i)
  }
  return out
}

const VERTEX = `#version 300 es
layout(location = 0) in vec3 position; layout(location = 1) in vec3 normal; layout(location = 2) in vec3 base; layout(location = 3) in vec3 glow; layout(location = 4) in vec3 skin;
uniform vec3 uRight, uUp, uBack; uniform vec4 uFrame; out vec3 vNormal, vBase, vGlow, vSkin;
void main() { vNormal = normal; vBase = base; vGlow = glow; vSkin = skin; gl_Position = vec4((dot(position, uRight) - uFrame.x) / uFrame.z, (dot(position, uUp) - uFrame.y) / uFrame.z, -dot(position, uBack) / uFrame.w, 1.); }`
const FRAGMENT = `#version 300 es
precision highp float; in vec3 vNormal, vBase, vGlow, vSkin; uniform vec3 uBack, uSun; out vec4 outColor;
void main() {
  vec3 n = normalize(vNormal), h = normalize(uBack + uSun); float sun = max(0., (dot(n, uSun) + .15) / 1.15), rim = pow(1. - max(0., dot(n, uBack)), 3.), gloss = vSkin.x;
  vec3 c = vBase * (vec3(2.5, 2.35, 2.1) * sun + mix(vec3(.34, .3, .42), vec3(.75, .85, 1.1), n.y * .5 + .5) * vSkin.z) * (1. - vSkin.y * .3);
  c += mix(vec3(.05), vBase, vSkin.y) * pow(max(0., dot(n, h)), mix(6., 80., gloss)) * (1. + gloss * 9.) + rim * .32 * vSkin.z + vGlow;
  float low = min(c.r, min(c.g, c.b)); c -= low < .08 ? low - 6.25 * low * low : .04; float peak = max(c.r, max(c.g, c.b));
  if (peak > .76) { float next = 1. - .0576 / (peak - .52); c = mix(c * next / peak, vec3(next), 1. - 1. / (.15 * (peak - next) + 1.)); }
  outColor = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.);
}`

async function shoot(races: readonly [RaceId, RaceId], guests: boolean): Promise<Portraits> {
  const kit = new Kit([...await Promise.all([...new Set<RaceId | 'neutral'>(['neutral', ...races])].map(libraryOf)), ...plinths()]), levels = Array.from({ length: MAX_LEVEL }, (_, k) => k + 1)
  const jobs: [name: string, make: () => Figure | null, flat?: boolean][] = []
  /** The same platform and the same growth as on the field. */
  const founded = (model: string, level: number, race: string, r: number, core = false) => kit.has(model) ? [{ model, level, size: core ? 1 : [1, 1.04, 1.08, 1.12][level - 1] }, { model: 'plinth-' + race, level: core ? Math.ceil(level / 1.5) : level, size: (r + (core ? 1.2 : .9)) / 3.1 }] : null
  const put = (name: string, owner: Owner, parts: ReturnType<typeof founded>) => jobs.push([name, () => parts && building(kit, parts, owner)])
  for (const side of [0, 1] as const) {
    const race = raceById.get(races[side])!
    for (const { id, frame } of race.units) for (const level of levels) jobs.push([face(side, id, level), () => soldier(id, side, level - 1), frame === 'flyer'])
    for (let level = 1; level <= MAX_CORE; level++) put(face(side, coreModel(race.id), level), side, founded(coreModel(race.id), level, race.id, CORE, true))
    for (const { id, look, r } of race.builds) for (const level of levels) put(face(side, id, level), side, founded(lookOf({ look, race: race.id }), level, race.id, r))
  }
  if (guests) for (const race of RACES) if (race.id !== races[1]) for (const { id, frame } of race.units) jobs.push([face(1, id), () => soldier(id, 1, 0), frame === 'flyer'])
  for (const { id } of SITES) for (const level of levels) put(face(NEUTRAL, id, level), NEUTRAL, founded(id, level, 'neutral', SOLID))
  for (const { id, frame } of NEUTRALS) jobs.push([face(NEUTRAL, id), () => soldier(id, NEUTRAL, 0), frame === 'flyer'])

  const rows = Math.ceil(jobs.length / COLS), canvas = document.createElement('canvas')
  canvas.width = COLS * CELL; canvas.height = rows * CELL
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true })
  if (!gl) throw Error('No picture')
  const program = gl.createProgram()!
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const shader = gl.createShader(kind)!; gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader) }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('No picture')
  gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  const place = (name: string) => gl.getUniformLocation(program, name), [uRight, uUp, uBack, uFrame, uSun] = ['uRight', 'uUp', 'uBack', 'uFrame', 'uSun'].map(place), buffers = Array.from({ length: 6 }, () => gl.createBuffer()), at = new Map<string, number>()
  gl.uniform3f(uSun, .62, .7, .36)
  buffers.slice(0, 5).forEach((buffer, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 0, 0) })
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[5])
  for (const [n, [name, make, flat]] of jobs.entries()) {
    // In small batches, so the battle underneath keeps moving.
    if (n % 5 === 4) await new Promise(next => setTimeout(next))
    const figure = make()
    if (!figure?.index.length) continue
    // From the front and a little above. Fliers are seen from higher up, or their wings would be a thin line.
    const turn = .52, down = flat ? .85 : .46, back: Vec = [Math.cos(turn) * Math.cos(down), Math.sin(down), Math.sin(turn) * Math.cos(down)], d = Math.hypot(back[0], back[2]), right: Vec = [back[2] / d, 0, -back[0] / d]
    const up: Vec = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]], { position } = figure
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, far = 1
    for (const i of figure.index) {
      const x = position[i * 3], y = position[i * 3 + 1], z = position[i * 3 + 2], u = x * right[0] + y * right[1] + z * right[2], v = x * up[0] + y * up[1] + z * up[2]
      x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); far = Math.max(far, Math.abs(x * back[0] + y * back[1] + z * back[2]))
    }
    for (const [k, list] of [figure.position, figure.normal, figure.base, figure.glow, figure.skin].entries()) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers[k]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STREAM_DRAW) }
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(figure.index), gl.STREAM_DRAW)
    gl.uniform3f(uRight, ...right); gl.uniform3f(uUp, ...up); gl.uniform3f(uBack, ...back); gl.uniform4f(uFrame, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 * 1.06, far * 1.1)
    gl.viewport(n % COLS * CELL, (rows - 1 - Math.floor(n / COLS)) * CELL, CELL, CELL); gl.drawElements(gl.TRIANGLES, figure.index.length, gl.UNSIGNED_INT, 0)
    at.set(name, n)
  }
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  if (!blob) throw Error('No picture')
  return { url: URL.createObjectURL(blob), at, rows }
}
