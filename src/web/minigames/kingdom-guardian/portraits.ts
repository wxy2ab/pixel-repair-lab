// Small pictures of everybody and everything for buttons and panels, taken from the very models that fight on the field. The
// studio has a small canvas and lights of its own, works beside the page and never touches the battle. What any battle needs fits
// on one sheet that is taken once; the looks of single levels are taken one by one, when a panel first asks for them.
import { EMBER, GEM, LAMP, METAL, ROCK, TEAM, TONE, type Vec } from '../interstellar-defense/art/forge'
import { spun } from '../interstellar-defense/art/pose'
import { ARMS } from './arms'
import { BARK, LEAF, PANE, PLANK, PLASTER, STONE, THATCH, TILE } from './art/mason'
import { MODELS } from './art/models'
import { Smith } from './art/smith'
import { CLOTH, FUR, MAIL, SKIN, WOOD } from './art/wear'
import { shapeOf } from './scene/things'
import { CELL, Studio, type Dots, type Shaders, type Sitter } from './studio'
import StudioWorker from './studio.worker?worker&inline'
import type { Order, Print } from './studio.worker'
import { BUILDS, MINES, WALLS, type BuildKind } from './tech'
import type { UnitKind } from './types'
import { ALLY_KINDS, FOE_KINDS, UNITS } from './units'

export const FACES: string[] = [...BUILDS, ...WALLS.map(w => 'wall-' + w), ...MINES.map(m => 'mine-' + m), ...FOE_KINDS, ...ALLY_KINDS, 'core']
export const COLUMNS = 8
export const ROWS = Math.ceil(FACES.length / COLUMNS)
const isBuilding = (kind: string): kind is BuildKind => (BUILDS as readonly string[]).includes(kind)
const isSoldier = (kind: string): kind is UnitKind => kind in MODELS
/** The level that is on the sheet: buildings as they look when they are well on their way, everybody else as he sets out. */
const usual = (kind: string) => (isBuilding(kind) ? 3 : kind === 'hero' ? 4 : 1)
/** The name of the picture of a building or a soldier at a level; `a` and `b` stand for the two callings. */
export const lookOf = (kind: string, level: number, spec = 0) => `${kind}:${spec ? 'ab'[spec - 1] : level}`
/** Where a picture is on the sheet, as CSS percentages. */
export function faceAt(name: string) {
  const [kind, look] = name.split(':'), i = FACES.indexOf(kind)
  return i < 0 || (look && look !== String(usual(kind))) ? null : { x: (i % COLUMNS) / (COLUMNS - 1) * 100, y: Math.floor(i / COLUMNS) / (ROWS - 1) * 100 }
}

/** What the camera gets to see: corners, which way they look, their colour, what they are made of, and where they are on the model. */
interface Figure { at: number[]; n: number[]; base: number[]; stuff: number[]; own: number[]; index: ArrayLike<number>; side: number; /** Lowest and highest line of the picture, when it is not all of it. */ cut?: [low: number, high: number] }
const real = (v: number) => (v / 255) ** 2.2, ENGINES: ReadonlySet<string> = new Set(['ram', 'wagon', 'catapult'])

/** Somebody ready to fight, in the gear of a level. */
function soldier(kind: UnitKind, level: number, spec: number): Figure {
  const own = MODELS[kind], model = own.called?.[spec as 1 | 2] ?? own, { rig } = model, pose = (rig.clips.ready ?? rig.clips.idle!).at(.12), f = new Smith(0, Math.min(3, level - 1), spec)
  model.build(f)
  const { position, normal, color, meta, index } = f.finish((bone, x, y, z) => pose.spot(bone, [x, y, z])), out: Figure = { at: [], n: [], base: [], stuff: [], own: [], index, side: (ALLY_KINDS as string[]).includes(kind) ? 1 : 0 }
  let top = 0
  for (let k = 0; k < position.length / 3; k++) {
    const bone = meta[k * 4], p: Vec = [position[k * 3], position[k * 3 + 1], position[k * 3 + 2]], at = pose.spot(bone, p)
    out.at.push(...at); out.n.push(...spun(pose.turned(bone), [normal[k * 4], normal[k * 4 + 1], normal[k * 4 + 2]])); out.own.push(...p)
    out.base.push(real(color[k * 4]), real(color[k * 4 + 1]), real(color[k * 4 + 2])); out.stuff.push(meta[k * 4 + 1], meta[k * 4 + 2] / 255, color[k * 4 + 3] / 255)
    if (bone === 2) top = Math.max(top, at[1])
  }
  // People on foot are shown from the hips up, so that one can see who it is. Animals, riders and machines are shown whole, and so is the golem, whose head sits lower than its shoulders.
  if (!ARMS[kind].mounted && !UNITS[kind].air && !ENGINES.has(kind) && kind !== 'golem') out.cut = [top * (UNITS[kind].big ? .1 : .3), top * (UNITS[kind].big ? 1.16 : 1.12)]
  return out
}
/** One or more models that stand on the same spot. */
function building(models: readonly string[], level: number, spec: number): Figure {
  const all: number[] = [], out: Figure = { at: [], n: [], base: [], stuff: [], own: [], index: all, side: 1 }
  for (const model of models) {
    const { position, normal, color, meta, index } = shapeOf(model, level, spec), first = out.at.length / 3
    for (let k = 0; k < position.length; k++) { out.at.push(position[k]); out.own.push(position[k]) }
    for (let k = 0; k < position.length / 3; k++) { out.n.push(normal[k * 4] / 127, normal[k * 4 + 1] / 127, normal[k * 4 + 2] / 127); out.base.push(real(color[k * 4]), real(color[k * 4 + 1]), real(color[k * 4 + 2])); out.stuff.push(meta[k * 4 + 1], meta[k * 4 + 2] / 255, color[k * 4 + 3] / 255) }
    for (let k = 0; k < index.length; k++) all.push(first + index[k])
  }
  return out
}
function figure(name: string): Figure | null {
  const [kind, look = ''] = name.split(':'), spec = look === 'a' ? 1 : look === 'b' ? 2 : 0, level = spec ? 5 : +look || usual(kind)
  if (isSoldier(kind)) return soldier(kind, spec ? 4 : level, spec)
  if (isBuilding(kind)) return building([kind], level, spec)
  if (kind === 'core') return building(['core', 'heart', 'orbit'], 1, 0)
  const [what, which] = kind.split('-')
  return what === 'wall' ? building([what], WALLS.indexOf(which as never) + 1, 0) : what === 'mine' ? building([what], MINES.indexOf(which as never) + 1, 0) : null
}

const VERTEX = `#version 300 es
layout(location = 0) in vec3 at; layout(location = 1) in vec3 n; layout(location = 2) in vec3 base; layout(location = 3) in vec3 stuff; layout(location = 4) in vec3 own;
uniform vec3 uRight, uUp, uBack; uniform vec4 uFrame; uniform vec2 uFar; out vec3 vN, vBase, vOwn, vFlat; flat out vec3 vStuff; out float vHigh;
void main() { vN = n; vFlat = n; vBase = base; vOwn = own; vStuff = stuff; vHigh = at.y; gl_Position = vec4((dot(at, uRight) - uFrame.x) / uFrame.z, (dot(at, uUp) - uFrame.y) / uFrame.w, -(dot(at, uBack) - uFar.x) / uFar.y, 1.); }`
const FRAGMENT = `#version 300 es
precision highp float; in vec3 vN, vBase, vOwn, vFlat; flat in vec3 vStuff; in float vHigh; uniform vec3 uBack, uRight; uniform vec3 uTeam, uTone; uniform vec2 uFade; out vec4 outColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.7, 289.3))) * 4375.5); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 a = i.xy + i.z * 17.; vec4 h = vec4(hash(a), hash(a + vec2(1, 0)), hash(a + vec2(0, 1)), hash(a + 1.)), g = vec4(hash(a + 17.), hash(a + vec2(18, 17)), hash(a + vec2(17, 18)), hash(a + 18.)); vec4 m = mix(h, g, f.z); return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y); }
void main() {
  int kind = int(vStuff.x + .5); float gloss = vStuff.y, open = vStuff.z, metal = 0.; vec3 n = normalize(vN), base = vBase, glow = vec3(0), q = vOwn, m = normalize(vFlat);
  // The same materials as on the field, only drawn a little coarser: these pictures are small.
  float across = dot(q.xz, normalize(vec2(-m.z, m.x) + 1e-4)); vec2 uv = abs(m.y) > .8 ? q.xz : vec2(across, q.y);
  if (kind == ${TEAM}) base *= uTeam;
  else if (kind == ${METAL}) { metal = .8; base *= .9 + .2 * noise(q * vec3(40., 9., 40.)); }
  else if (kind == ${STONE}) { vec2 s = vec2(.62, .34); float row = floor(uv.y / s.y); uv.x += mod(row, 2.) * s.x * .5; vec2 cell = floor(uv / s), f = uv - cell * s; base *= .78 + .36 * hash(cell); base *= 1. - .42 * smoothstep(.05, .015, min(min(f.x, s.x - f.x), min(f.y, s.y - f.y))); gloss = .1; }
  else if (kind == ${TILE}) { vec2 s = vec2(.3, .28), p = vec2(across, q.y / max(.25, length(m.xz))); float row = floor(p.y / s.y); p.x += mod(row, 2.) * s.x * .5; vec2 f = fract(p / s); base *= (.8 + .36 * hash(floor(p / s))) * mix(.5, 1.12, smoothstep(0., .5, f.y + (f.x - .5) * (f.x - .5) * 1.5)); }
  else if (kind == ${THATCH}) base *= .62 + .6 * noise(vec3(across * 24., q.y * 3., 0));
  else if (kind == ${PLANK}) { float f = fract(uv.x / .2); base *= (.76 + .36 * hash(vec2(floor(uv.x / .2), 3.))) * (1. - .5 * smoothstep(.12, .03, min(f, 1. - f))); }
  else if (kind == ${WOOD} || kind == ${BARK}) base *= .72 + .5 * noise(q * vec3(9., 5., 9.));
  else if (kind == ${ROCK} || kind == ${PLASTER}) base *= .78 + .4 * noise(q * 4.);
  else if (kind == ${LEAF}) base *= .7 + .5 * noise(q * 7.);
  else if (kind == ${FUR}) base *= .68 + .6 * noise(q * vec3(30., 12., 30.));
  else if (kind == ${MAIL}) { metal = .6; vec2 p = q.zy * 26.; p.x += step(.5, fract(p.y * .5)) * .5; base *= .7 + .55 * smoothstep(.5, .15, length(fract(p) - .5)); }
  else if (kind == ${CLOTH}) gloss = .06;
  else if (kind == ${LAMP}) { glow = base * 1.7; base *= .3; }
  else if (kind == ${TONE}) { glow = base * uTone * 1.7; base *= .3; }
  else if (kind == ${PANE}) { glow = base * .95; base *= .2; }
  else if (kind == ${GEM}) { glow = base * (.35 + .6 * pow(1. - max(0., dot(n, uBack)), 2.)); gloss = .9; }
  else if (kind == ${EMBER}) { glow = base * .9 + vec3(.24, .08, 0); base *= .3; }
  // Sun from the upper left, the open sky, a warm glow from below, and a bright rim that sets everything off from its button.
  vec3 sun = normalize(uBack * .62 - uRight * .62 + vec3(0, .72, 0)); float light = max(0., (dot(n, sun) + .12) / 1.12), rim = pow(1. - max(0., dot(n, uBack)), 3.);
  vec3 c = base * (vec3(2.7, 2.5, 2.2) * light + mix(vec3(.42, .34, .3), vec3(.72, .8, 1.02), n.y * .5 + .5) * open) * (1. - metal * .35);
  c += mix(vec3(.05), base * 1.5, metal) * pow(max(0., dot(n, normalize(uBack + sun))), mix(5., 60., gloss)) * (1. + gloss * 7.); c += mix(vec3(.04), base, metal) * mix(vec3(.3, .26, .22), vec3(1.1, 1.25, 1.5), smoothstep(-.3, .6, reflect(-uBack, n).y)) * metal * .7 * open;
  c += rim * vec3(.6, .66, .8) * (.25 + base) * open; if (kind == ${SKIN}) c += base * vec3(.4, .12, .06) * rim; c += glow;
  c = c / (1. + max(0., max(c.r, max(c.g, c.b)) - .55) * .85); float a = smoothstep(uFade.x, uFade.y, vHigh); outColor = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.) * a;
}`

const paper = (w: number, h: number) => { const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; return canvas }
/** Sheets are kept in ordinary memory: they are written and printed without a word to the graphics card. */
const penFor = (canvas: HTMLCanvasElement) => canvas.getContext('2d', { willReadFrequently: true })

const SHADERS: Shaders = [VERTEX, FRAGMENT], orders = new Map<number, (dots: Dots | null) => void>()
let helper: Worker | null | undefined, camera: Studio | null | undefined, last = 0
/** Without a helper the page takes the picture itself and waits for it. */
const alone = (sitter: Sitter) => { if (camera === undefined) try { camera = new Studio(paper(CELL, CELL), SHADERS) } catch { camera = null } return camera?.shoot(sitter) ?? null }
function take(sitter: Sitter): Promise<Dots | null> | Dots | null {
  if (helper === undefined) try {
    helper = new StudioWorker()
    helper.onmessage = ({ data: { id, dots } }: MessageEvent<Print>) => { orders.get(id)?.(dots); orders.delete(id) }
    helper.onerror = () => { helper = null; for (const give of orders.values()) give(null); orders.clear() }
  } catch { helper = null }
  const { id, by } = { id: ++last, by: helper }
  return by ? new Promise<Dots | null>(give => { orders.set(id, give); by.postMessage({ id, shaders: SHADERS, sitter } satisfies Order) }).then(dots => dots ?? alone(sitter)) : alone(sitter)
}
/** Takes one picture and lays it down in a square of a sheet. */
async function shoot(name: string, sheet: CanvasRenderingContext2D, x: number, y: number) {
  const f = figure(name)
  if (!f?.index.length) return
  const [kind] = name.split(':'), wall = kind.startsWith('wall'), person = isSoldier(kind), flat = person && ['bat', 'eagle', 'drake', 'gargoyle', 'griffin'].includes(kind)
  // From the front quarter and a little above. Fliers are seen from higher up, or their wings would be a thin line; walls along their length.
  const turn = wall ? .95 : person ? f.cut ? .5 : .72 : .62, down = flat ? .62 : f.cut ? .12 : person ? .3 : .5, back: Vec = [Math.cos(turn) * Math.cos(down), Math.sin(down), Math.sin(turn) * Math.cos(down)], d = Math.hypot(back[0], back[2]), right: Vec = [back[2] / d, 0, -back[0] / d]
  const up: Vec = [back[1] * right[2] - back[2] * right[1], back[2] * right[0] - back[0] * right[2], back[0] * right[1] - back[1] * right[0]], dot = (v: Vec, k: number) => f.at[k * 3] * v[0] + f.at[k * 3 + 1] * v[1] + f.at[k * 3 + 2] * v[2]
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < f.index.length; i++) { const k = f.index[i], u = dot(right, k), v = dot(up, k), w = dot(back, k); x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); z0 = Math.min(z0, w); z1 = Math.max(z1, w) }
  let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = Math.max(x1 - x0, y1 - y0) / 2 * 1.05
  if (f.cut) { const [low, high] = f.cut; half = (high - low) / 2; cy = (high + low) / 2 * up[1]; cx = Math.max(x0 + half * .8, Math.min(x1 - half * .8, dot(right, 0) * 0)) }
  const own = f.side === 1, many = (list: number[]) => new Float32Array(list)
  const dots = await take({
    corners: [f.at, f.n, f.base, f.stuff, f.own].map(many), index: new Uint32Array(f.index),
    set: {
      uRight: right, uUp: up, uBack: back, uFrame: [cx, cy, half, half], uFar: [(z0 + z1) / 2, (z1 - z0) / 2 + .1], uFade: f.cut ? [f.cut[0], f.cut[0] + half * .34] : [-99, -98],
      uTeam: own ? [.026, .107, .455] : [.35, .069, .03], uTone: own ? [.21, .55, 1] : [1, .32, .07],
    },
  })
  if (!dots) return
  // Whoever is seen from head to foot stands on something.
  if (!f.cut && !flat) { const s = sheet.createRadialGradient(0, 0, 0, 0, 0, CELL * .4); s.addColorStop(0, 'rgba(10,12,24,.5)'); s.addColorStop(1, 'rgba(10,12,24,0)'); sheet.save(); sheet.translate(x + CELL / 2, y + CELL * .5 + (cy / half) * CELL / 2 * up[1]); sheet.scale((x1 - x0) / 2 / half * 1.15, .36); sheet.fillStyle = s; sheet.fillRect(-CELL / 2, -CELL / 2, CELL, CELL); sheet.restore() }
  const print = paper(CELL, CELL); penFor(print)?.putImageData(new ImageData(dots, CELL, CELL), 0, 0); sheet.drawImage(print, x, y)
}

let sheet: Promise<string> | null = null
/** An address for the sheet. The pictures are taken a few at a time, so that the battle underneath keeps moving. Those that are wanted `first` come first, and `early` gets a sheet as soon as they are on it. */
export const portraits = (first: readonly string[] = [], early?: (url: string) => void): Promise<string> => sheet ??= (async () => {
  const canvas = paper(COLUMNS * CELL, ROWS * CELL), pen = penFor(canvas), FEW = 3
  if (!pen) return ''
  const head = [...new Set(first)].filter(name => FACES.includes(name)), names = [...new Set([...head, ...FACES])]
  const print = () => new Promise<string>(done => canvas.toBlob(blob => done(blob ? URL.createObjectURL(blob) : '')))
  for (let k = 0; k < names.length; k += FEW) {
    await Promise.all(names.slice(k, k + FEW).map(name => { const i = FACES.indexOf(name); return shoot(name, pen, i % COLUMNS * CELL, Math.floor(i / COLUMNS) * CELL) }))
    if (early && k < head.length && k + FEW >= head.length) early(await print())
    await new Promise(next => setTimeout(next))
  }
  return print()
})()

const shots = new Map<string, string>(), asked: string[] = [], waiting = new Set<() => void>()
let busy = false
async function develop() {
  busy = true
  for (; asked.length; asked.shift()) {
    const canvas = paper(CELL, CELL), pen = penFor(canvas)
    if (pen) { await shoot(asked[0], pen, 0, 0); shots.set(asked[0], canvas.toDataURL()) }
    for (const tell of waiting) tell()
  }
  busy = false
}
/** The picture of a look that is not on the sheet, or nothing yet, in which case it will be taken in a moment. */
export function shotOf(name: string) {
  const shot = shots.get(name)
  if (shot === undefined && !asked.includes(name)) { asked.push(name); if (!busy) { busy = true; setTimeout(develop) } }
  return shot
}
/** Tells when new pictures have been taken. */
export function onShot(tell: () => void) { waiting.add(tell); return () => { waiting.delete(tell) } }
