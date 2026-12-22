// The land under the armies: a painted ground, moving water or lava, bridges and scenery. Whatever changes on the
// ground has a cause one can see: paving starts at the city wall, bare earth lies where armies walk, banks follow rivers.
import * as THREE from 'three'
import { seeded, type Dye, type Kit, type Part } from './kit'
import { distanceToLine, H, W, type Field, type HillKind, type Point, type Theme } from './maps'

const PX = 16, LEFT = -16, TOP = -16, WIDE = W + 32, DEEP = H + 32

interface Land {
  base: string; light: string; dark: string; blade: string
  road: string; rut: string; bank: string
  stone: string; stoneLight: string; mortar: string; pave: string
  liquid: 'water' | 'lava' | 'marsh' | 'ice' | 'sea'
  /** Behind the edge of the map, and in the CSS around it. */
  sky: string
  sun: string; sunPower: number; day: string; night: string; dayPower: number
  trees: readonly [model: string, scale: number, dye?: Dye][]
  rocks: readonly [model: string, scale: number, dye?: Dye][]
  peak: readonly [model: string, dye?: Dye]
  small: readonly [model: string, scale: number, dye?: Dye][]
  /** Houses on the edges of the red city. */
  homes: readonly [model: string, scale: number, dye?: Dye][]
}
const GREEN = { sun: '#fff1d6', sunPower: 2.1, day: '#cfe2ff', night: '#56604a', dayPower: 1.25 }
const STONE = { stone: '#77757e', stoneLight: '#8a8790', mortar: '#53515c', pave: '#97928f' }
const HOMES: Land['homes'] = [['townhouse', 1.5], ['rowhouse', 1.3, 'red'], ['house', 1.5], ['citytower', .95, 'red']]
export const LANDS: Record<Theme, Land> = {
  meadow: { ...GREEN, ...STONE, base: '#5d7d46', light: '#6f9150', dark: '#4b6a3e', blade: '#86a85a', road: '#9a8357', rut: '#745f40', bank: '#6d6a48', liquid: 'water', sky: '#22301f',
    trees: [['oak', 1.5], ['bigoak', .8], ['oak', 1.2]], rocks: [['rock', 1.2]], peak: ['rockmount'], small: [['bush', 1], ['stump', 1.1], ['bush', .8]], homes: HOMES },
  forest: { ...GREEN, ...STONE, base: '#4d6f45', light: '#5f8450', dark: '#3b5a3c', blade: '#77994f', road: '#927c55', rut: '#6d5a3e', bank: '#77704e', liquid: 'water', sky: '#1a2a20',
    trees: [['pine', 1.5], ['pine', 1.15], ['oak', 1.3]], rocks: [['rock', 1.3, 'moss']], peak: ['rockmount', 'moss'], small: [['bush', 1], ['stump', 1.1], ['logs', 1.2]], homes: HOMES },
  mountain: { ...GREEN, ...STONE, base: '#6d7562', light: '#80866f', dark: '#585f53', blade: '#8f9a70', road: '#8a7d68', rut: '#6b604f', bank: '#77735f', liquid: 'water', sky: '#23282d',
    trees: [['pine', 1.4], ['pine', 1.05]], rocks: [['rock', 1.5], ['crag', .9]], peak: ['mountain'], small: [['rock', .7], ['bush', .8]], homes: HOMES },
  autumn: { ...GREEN, ...STONE, base: '#7b7443', light: '#948650', dark: '#635f3c', blade: '#b28c48', road: '#a2855a', rut: '#7a6344', bank: '#7b6d4b', liquid: 'water', sky: '#2c2417', sun: '#ffe2b4',
    trees: [['maple', 1.4], ['oak', 1.3], ['maple', 1.1]], rocks: [['rock', 1.2]], peak: ['rockmount'], small: [['bush', .9], ['logs', 1.1], ['stump', 1]], homes: HOMES },
  snow: { ...STONE, base: '#b4c2d2', light: '#cbd6e2', dark: '#97a8bd', blade: '#dfe8f0', road: '#97958f', rut: '#7a7a7c', bank: '#9fb0c2', liquid: 'ice', sky: '#3c4a5e', stone: '#7e828f', pave: '#a3a6ae',
    sun: '#ffeedd', sunPower: 1.75, day: '#c8dcff', night: '#7c8ba3', dayPower: 1.25,
    trees: [['snowpine', 1.5], ['snowpine', 1.15]], rocks: [['rock', 1.3, 'snowy'], ['crag', .9]], peak: ['icepeak'], small: [['rock', .7, 'snowy'], ['stump', 1, 'snowy']], homes: HOMES },
  desert: { ...GREEN, base: '#b7965f', light: '#cbab73', dark: '#9b7d4f', blade: '#d8bc84', road: '#cfb083', rut: '#a4855a', bank: '#8d8a52', liquid: 'water', sky: '#4a3a24', stone: '#a08a6a', stoneLight: '#b39c79', mortar: '#7a664c', pave: '#bca887', sun: '#ffeac4', night: '#7a6547',
    trees: [['palm', 1.4], ['palm', 1.1]], rocks: [['hoodoo', .8], ['rock', 1.3, 'sand']], peak: ['mesa'], small: [['cactus', 1.1], ['rock', .7, 'sand']], homes: [['house', 1.5, 'sand'], ['citytower', .95, 'red'], ['stall', 1.3], ['townhouse', 1.4, 'sand']] },
  lava: { base: '#4a3f42', light: '#5a4c4c', dark: '#382f35', blade: '#6b5551', road: '#7d685d', rut: '#54463f', bank: '#2b2024', liquid: 'lava', sky: '#1c1013', stone: '#58505a', stoneLight: '#6b626b', mortar: '#3a343d', pave: '#776a6c',
    sun: '#ffd2a8', sunPower: 1.9, day: '#d9b8c4', night: '#5c3a34', dayPower: 1.2,
    trees: [['deadtree', 1.4, 'ash']], rocks: [['lavarock', 1.5], ['rock', 1.3, 'basalt']], peak: ['rockmount', 'basalt'], small: [['lavarock', .8], ['rock', .7, 'basalt']], homes: [['citytower', .95, 'red'], ['rowhouse', 1.3, 'red'], ['townhouse', 1.5, 'red']] },
  marsh: { ...STONE, base: '#51634c', light: '#62765a', dark: '#3f5043', blade: '#7d8f5b', road: '#8a7a57', rut: '#655a42', bank: '#4b5540', liquid: 'marsh', sky: '#1d2823',
    sun: '#e8f0d8', sunPower: 1.7, day: '#bcd3cc', night: '#4f5f50', dayPower: 1.35,
    trees: [['deadtree', 1.5], ['oak', 1.2, 'moss']], rocks: [['rock', 1.2, 'moss']], peak: ['rockmount', 'moss'], small: [['reeds', 1.2], ['mushroom', 1], ['stump', 1.1], ['reeds', 1]], homes: HOMES },
  city: { ...GREEN, ...STONE, base: '#66794a', light: '#788b57', dark: '#536540', blade: '#8ea263', road: '#8d7a57', rut: '#6e5d42', bank: '#6d6a48', liquid: 'water', sky: '#242a26', sun: '#ffe9c8',
    trees: [['oak', 1.4], ['oak', 1.1]], rocks: [['rock', 1.2]], peak: ['rockmount'], small: [['bush', .9], ['stump', 1], ['rock', .7]], homes: HOMES },
  sea: { ...GREEN, ...STONE, base: '#7c9160', light: '#92a66e', dark: '#66794f', blade: '#a7b87c', road: '#a08b63', rut: '#80704f', bank: '#cdb98a', liquid: 'sea', sky: '#17303e',
    trees: [['palm', 1.4], ['oak', 1.2]], rocks: [['rock', 1.3]], peak: ['rockmount'], small: [['bush', .9], ['coral', 1], ['boat', 1.1]], homes: HOMES },
  maple: { ...GREEN, ...STONE, base: '#7a6a42', light: '#90794c', dark: '#61553a', blade: '#c0693a', road: '#a4875f', rut: '#7c6446', bank: '#75664a', liquid: 'water', sky: '#2d1c17', sun: '#ffdcb0',
    trees: [['maple', 1.6], ['maple', 1.25], ['pine', 1.3]], rocks: [['rock', 1.2]], peak: ['rockmount'], small: [['stump', 1.1], ['logs', 1.2], ['bush', .8]], homes: HOMES },
  waste: { base: '#7d7059', light: '#91836a', dark: '#675c4b', blade: '#a49674', road: '#a8946f', rut: '#7f6f55', bank: '#77694f', liquid: 'water', sky: '#292420', stone: '#7d7670', stoneLight: '#918a82', mortar: '#5a5450', pave: '#9c9489',
    sun: '#ffe7c0', sunPower: 1.95, day: '#d3d6e6', night: '#665a48', dayPower: 1.2,
    trees: [['deadtree', 1.5], ['deadtree', 1.2]], rocks: [['rock', 1.4, 'sand'], ['crag', .8, 'sand']], peak: ['rockmount', 'sand'], small: [['rock', .8, 'sand'], ['deadtree', .9]], homes: HOMES },
}

type Ctx = CanvasRenderingContext2D
const px = (v: number) => (v - LEFT) * PX, py = (v: number) => (v - TOP) * PX
const rgba = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`
}

/** Rounded path through road points. */
function trace(ctx: Ctx, points: readonly Point[], open = true) {
  if (open) ctx.beginPath()
  ctx.moveTo(px(points[0][0]), py(points[0][1]))
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i], nx = (x + points[i + 1][0]) / 2, ny = (y + points[i + 1][1]) / 2
    ctx.quadraticCurveTo(px(x), py(y), px(nx), py(ny))
  }
  const last = points[points.length - 1]
  ctx.lineTo(px(last[0]), py(last[1]))
}
/** A line whose edges melt into the ground. */
function soft(ctx: Ctx, points: readonly Point[], width: number, color: string, strength: number, feather: number) {
  ctx.lineCap = ctx.lineJoin = 'round'
  const steps = 6
  ctx.strokeStyle = rgba(color, 1 - (1 - strength) ** (1 / steps))
  for (let k = 0; k < steps; k++) { trace(ctx, points); ctx.lineWidth = (width + feather * (1 - 2 * k / (steps - 1))) * PX; ctx.stroke() }
}

function noiseField(seed: number) {
  const random = seeded(seed), table = Float32Array.from({ length: 4096 }, random)
  const at = (x: number, y: number) => table[((x & 63) + (y & 63) * 64) & 4095]
  return (x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx, b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx
    return a + (b - a) * sy
  }
}
/** Broad soft patches of one colour, painted small and stretched. */
function wash(ctx: Ctx, color: string, noise: (x: number, y: number) => number, grain: number, from: number, to: number, strength: number) {
  const canvas = document.createElement('canvas'), w = canvas.width = WIDE * 2, h = canvas.height = DEEP * 2, c = canvas.getContext('2d', { willReadFrequently: true })!
  const image = c.createImageData(w, h), n = parseInt(color.slice(1), 16)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = noise(x * grain, y * grain) * .65 + noise(x * grain * 2.7 + 9, y * grain * 2.7) * .35, k = (y * w + x) * 4
    image.data[k] = n >> 16; image.data[k + 1] = n >> 8 & 255; image.data[k + 2] = n & 255
    image.data[k + 3] = Math.max(0, Math.min(1, (v - from) / (to - from))) * strength * 255
  }
  c.putImageData(image, 0, 0)
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, WIDE * PX, DEEP * PX)
}

/** A river comes from beyond the edge of the picture and leaves it on the other side. */
const beyond = (points: readonly Point[]): Point[] => {
  const out = (a: Point, b: Point): Point => { const d = Math.hypot(a[0] - b[0], a[1] - b[1]); return [a[0] + (a[0] - b[0]) / d * 30, a[1] + (a[1] - b[1]) / d * 30] }
  return [out(points[0], points[1]), ...points, out(points[points.length - 1], points[points.length - 2])]
}
/** Distance to the nearest shore, negative over water. */
export function shore(field: Field, x: number, y: number) {
  let d = Infinity
  for (const river of field.rivers) d = Math.min(d, distanceToLine(x, y, beyond(river.points)) - river.width / 2)
  for (const hill of field.hills) {
    if (hill.kind === 'lake') d = Math.min(d, Math.hypot(x - hill.at[0], y - hill.at[1]) - hill.r + .3)
    if (hill.kind === 'oasis') d = Math.min(d, Math.hypot((x - hill.at[0]) / 1.05, y - hill.at[1]) - hill.r * .66)
  }
  return d
}

/** The roads both armies take, from core to core. */
export const roadsOf = (field: Field): Point[][] => field.lanes.map(lane => [field.cores[0], ...lane.way, field.cores[1]])

function paintGround(field: Field, seed: number): HTMLCanvasElement {
  const land = LANDS[field.map.theme], random = seeded(seed), noise = noiseField(seed + 5)
  const canvas = document.createElement('canvas')
  canvas.width = WIDE * PX; canvas.height = DEEP * PX
  // Painted by the processor: handing these thousands of strokes to a machine without a graphics card stalls it for seconds.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = land.base; ctx.fillRect(0, 0, canvas.width, canvas.height)
  wash(ctx, land.light, noise, .055, .42, .85, .75)
  wash(ctx, land.dark, (x, y) => noise(x + 31, y + 17), .07, .5, .9, .7)
  // Blades of grass, drifts of snow or ripples of sand, a little denser where the ground is lighter.
  for (let i = 0; i < 15000; i++) {
    const x = LEFT + random() * WIDE, y = TOP + random() * DEEP, v = noise(x * .11, y * .11)
    ctx.strokeStyle = rgba(random() < .5 + v * .4 ? land.blade : land.dark, .16 + random() * .2)
    ctx.lineWidth = 1 + random()
    ctx.beginPath(); ctx.moveTo(px(x), py(y))
    if (field.map.theme === 'desert' || field.map.theme === 'snow') ctx.quadraticCurveTo(px(x + .5), py(y - .12), px(x + .9 + random() * .5), py(y))
    else if (field.map.theme === 'lava' || field.map.theme === 'waste') { ctx.lineTo(px(x + random() * .7 - .3), py(y + random() * .4)); ctx.lineTo(px(x + random() * .9 - .4), py(y + .3 + random() * .4)) }
    else ctx.lineTo(px(x + random() * .16 - .08), py(y - .2 - random() * .22))
    ctx.stroke()
  }
  // Leaves gather under the maples.
  if (field.map.theme === 'maple' || field.map.theme === 'autumn') for (const hill of field.hills) if (hill.kind === 'wood') for (let i = 0; i < 420; i++) {
    const a = random() * 6.283, d = hill.r * (.3 + Math.sqrt(random()) * 1.1)
    ctx.fillStyle = rgba(['#c85a2c', '#d98a35', '#a8432a'][i % 3], .55)
    ctx.fillRect(px(hill.at[0] + Math.cos(a) * d), py(hill.at[1] + Math.sin(a) * d), 2 + random() * 2, 2)
  }

  // ---- roads on open land, worn into the ground by marching
  const roads = roadsOf(field)
  for (const road of roads) soft(ctx, road, 5.2, land.road, .9, 1.7)
  for (const road of roads) soft(ctx, road, 2.6, land.rut, .34, 1.4)
  for (const road of roads) for (let i = 0; i < road.length - 1; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1], length = Math.hypot(bx - ax, by - ay)
    for (let s = 0; s < length * 5; s++) {
      const t = random(), side = (random() - .5) * 4.6, x = ax + (bx - ax) * t - (by - ay) / length * side, y = ay + (by - ay) * t + (bx - ax) / length * side
      ctx.fillStyle = rgba(random() < .5 ? land.rut : land.blade, .22)
      ctx.beginPath(); ctx.ellipse(px(x), py(y), 1.5 + random() * 3, 1 + random() * 1.6, 0, 0, 7); ctx.fill()
    }
  }
  // The blue camp stands on trampled earth.
  const camp = (x: number, y: number, r: number, color: string, strength: number) => {
    const g = ctx.createRadialGradient(px(x), py(y), r * PX * .35, px(x), py(y), r * PX)
    g.addColorStop(0, rgba(color, strength)); g.addColorStop(1, rgba(color, 0))
    ctx.fillStyle = g; ctx.fillRect(px(x - r), py(y - r), r * 2 * PX, r * 2 * PX)
  }
  camp(...field.cores[0], 7.5, land.road, .75)
  for (const [x, y] of field.slots[0]) camp(x, y, 4.2, land.road, .55)

  // ---- the city: everything behind its outer wall is paved
  const lines = (field.map.walls ?? []).map((_, line) => {
    const pieces = field.walls.filter(w => w.line === line), points: Point[] = pieces.map(w => [w.ax, w.ay] as Point)
    points.push([pieces[pieces.length - 1].bx, pieces[pieces.length - 1].by])
    return points.sort((a, b) => a[1] - b[1])
  })
  lines.forEach((line, k) => {
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(px(line[0][0]), 0)
    for (const [x, y] of line) ctx.lineTo(px(x), py(y))
    ctx.lineTo(px(line[line.length - 1][0]), canvas.height); ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(canvas.width, 0)
    ctx.closePath(); ctx.clip()
    ctx.fillStyle = land.mortar; ctx.fillRect(0, 0, canvas.width, canvas.height)
    const row = k ? .78 : .95, from = Math.min(...line.map(p => p[0])) - 1
    for (let y = TOP, r = 0; y < TOP + DEEP; y += row, r++) for (let x = from + (r % 2) * .55; x < LEFT + WIDE;) {
      const wide = (k ? .7 : .85) + random() * .8, v = noise(x * .16 + 40, y * .16)
      ctx.fillStyle = random() < .25 + v * .5 ? land.stoneLight : land.stone
      ctx.globalAlpha = .7 + random() * .3
      ctx.beginPath(); ctx.roundRect(px(x) + 1, py(y) + 1, wide * PX - 2, row * PX - 2, 3); ctx.fill()
      x += wide
    }
    ctx.globalAlpha = 1
    // Streets of larger slabs lead from the gates to the core.
    for (const road of roads) {
      ctx.lineCap = ctx.lineJoin = 'round'
      trace(ctx, road); ctx.strokeStyle = land.mortar; ctx.lineWidth = 5.4 * PX; ctx.stroke()
      trace(ctx, road); ctx.strokeStyle = land.pave; ctx.lineWidth = 4.9 * PX; ctx.stroke()
    }
    ctx.globalCompositeOperation = 'source-over'
    for (const road of roads) for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1], length = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / length, uy = (by - ay) / length
      ctx.strokeStyle = rgba(land.mortar, .5); ctx.lineWidth = 1.4
      for (let s = 0; s < length; s += 1.25) { ctx.beginPath(); ctx.moveTo(px(ax + ux * s - uy * 2.3), py(ay + uy * s + ux * 2.3)); ctx.lineTo(px(ax + ux * s + uy * 2.3), py(ay + uy * s - ux * 2.3)); ctx.stroke() }
      for (const side of [-1.2, 0, 1.2]) { ctx.beginPath(); ctx.moveTo(px(ax - uy * side), py(ay + ux * side)); ctx.lineTo(px(bx - uy * side), py(by + ux * side)); ctx.stroke() }
    }
    wash(ctx, land.mortar, (x, y) => noise(x + 70, y + 23), .06, .5, 1, .5)
    ctx.restore()
    // Shade and rubble along the foot of the wall.
    soft(ctx, line, 1.6, '#1d1a22', .34, 1.4)
  })

  // ---- banks: wet ground beside every shore
  for (const river of field.rivers) { const flow = beyond(river.points); soft(ctx, flow, river.width + 2.2, land.bank, .85, 1.6); soft(ctx, flow, river.width + .6, '#20262b', .3, .8) }
  for (const hill of field.hills) {
    const [x, y] = hill.at
    if (hill.kind === 'lake' || hill.kind === 'oasis') camp(x, y, hill.r + 2.4, land.bank, 1)
    if (hill.kind === 'oasis') camp(x, y, hill.r + 1.6, '#5f8a45', .9)
    if (hill.kind === 'hill' || hill.kind === 'wood') camp(x, y, hill.r + 1.8, land.dark, .85)
    if (hill.kind === 'bones') { camp(x, y, hill.r + 2, land.dark, .7); camp(x, y, hill.r, land.light, .5) }
  }
  // ---- building sites
  for (const side of [0, 1]) for (const [x, y] of [field.cores[side], ...field.slots[side]]) {
    const r = x === field.cores[side][0] && y === field.cores[side][1] ? 4.1 : 2.75
    ctx.fillStyle = 'rgba(20,18,24,.35)'; ctx.beginPath(); ctx.ellipse(px(x) + 3, py(y) + 5, r * PX, r * PX, 0, 0, 7); ctx.fill()
    const stones = Math.round(r * 7)
    ctx.fillStyle = side ? '#6d6570' : '#857b6c'; ctx.beginPath(); ctx.arc(px(x), py(y), r * PX, 0, 7); ctx.fill()
    for (let i = 0; i < stones; i++) {
      const a = i / stones * Math.PI * 2, b = (i + .86) / stones * Math.PI * 2
      ctx.beginPath(); ctx.arc(px(x), py(y), r * PX, a, b); ctx.arc(px(x), py(y), (r - .5) * PX, b, a, true); ctx.closePath()
      ctx.fillStyle = [['#6f93c9', '#5c80b8', '#83a4d4'], ['#c06a5c', '#a9574c', '#cf8172']][side][i % 3]; ctx.fill()
    }
    ctx.fillStyle = side ? '#8d8587' : '#a3977f'; ctx.beginPath(); ctx.arc(px(x), py(y), (r - .62) * PX, 0, 7); ctx.fill()
    for (let i = 0; i < 26; i++) {
      const a = random() * 6.283, d = Math.sqrt(random()) * (r - .9)
      ctx.fillStyle = random() < .5 ? 'rgba(255,255,255,.1)' : 'rgba(30,26,30,.13)'
      ctx.beginPath(); ctx.ellipse(px(x + Math.cos(a) * d), py(y + Math.sin(a) * d), 3 + random() * 6, 2 + random() * 4, random() * 3, 0, 7); ctx.fill()
    }
  }
  // The land fades out beyond the battlefield.
  const sky = land.sky, edge = (x0: number, y0: number, x1: number, y1: number, w: number, h: number, ox: number, oy: number) => {
    const g = ctx.createLinearGradient(px(x0), py(y0), px(x1), py(y1))
    g.addColorStop(0, rgba(sky, 0)); g.addColorStop(.55, rgba(sky, .55)); g.addColorStop(1, rgba(sky, 1))
    ctx.fillStyle = g; ctx.fillRect(ox, oy, w, h)
  }
  edge(0, -3, 0, TOP + 1, canvas.width, 13 * PX, 0, 0); edge(0, H + 3, 0, H + 15, canvas.width, 13 * PX, 0, py(H + 3))
  edge(-3, 0, LEFT + 1, 0, 13 * PX, canvas.height, 0, 0); edge(W + 3, 0, W + 15, 0, 13 * PX, canvas.height, px(W + 3), 0)
  return canvas
}

const LIQUIDS = {
  water: { shallow: '#5fa3ad', deep: '#2c6483', foam: '#d8f0ee', speed: 1 }, sea: { shallow: '#4fa9b8', deep: '#1f5a86', foam: '#e6fbf8', speed: 1.3 },
  marsh: { shallow: '#64795a', deep: '#34493f', foam: '#93a57a', speed: .35 }, ice: { shallow: '#c5dcec', deep: '#8db4d2', foam: '#f4fbff', speed: 0 },
  lava: { shallow: '#5a1c12', deep: '#ff7a1e', foam: '#ffd36a', speed: .5 },
} as const

export interface Ground { group: THREE.Group; tick: (time: number) => void; dispose: () => void; land: Land }

export function buildGround(field: Field, kit: Kit, material: THREE.Material, seed: number): Ground {
  const group = new THREE.Group(), trash: { dispose(): void }[] = [], land = LANDS[field.map.theme], time = { value: 0 }
  const texture = new THREE.CanvasTexture(paintGround(field, seed))
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4
  const plane = new THREE.PlaneGeometry(WIDE, DEEP).rotateX(-Math.PI / 2).translate(LEFT + WIDE / 2, 0, TOP + DEEP / 2)
  const soil = new THREE.MeshLambertMaterial({ map: texture, depthWrite: false })
  const floor = new THREE.Mesh(plane, soil)
  floor.receiveShadow = true; floor.renderOrder = -3
  group.add(floor); trash.push(texture, plane, soil)

  // ---- water, ice or lava
  if (field.rivers.length || field.hills.some(h => h.kind === 'lake' || h.kind === 'oasis')) {
    const S = 4, w = WIDE * S, h = DEEP * S, data = new Uint8Array(w * h), wobble = noiseField(seed + 9)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = LEFT + (x + .5) / S, wy = TOP + (y + .5) / S
      data[y * w + x] = Math.max(0, Math.min(255, (shore(field, wx, wy) + (wobble(wx * .8, wy * .8) - .5) * .7) / 6 * 127 + 128))
    }
    const map = new THREE.DataTexture(data, w, h, THREE.RedFormat)
    map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true
    const { shallow, deep, foam, speed } = LIQUIDS[land.liquid], color = (hex: string) => new THREE.Color(hex)
    const liquid = new THREE.ShaderMaterial({ depthWrite: false,
      uniforms: { map: { value: map }, uTime: time, shallow: { value: color(shallow) }, deep: { value: color(deep) }, foam: { value: color(foam) }, speed: { value: speed }, kind: { value: { water: 0, sea: 0, marsh: 0, ice: 1, lava: 2 }[land.liquid] } },
      vertexShader: 'varying vec2 vP; varying vec2 vUv; void main() { vP = position.xz; vUv = vec2(uv.x, 1. - uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0., .01, 0.), 1.); }',
      fragmentShader: `uniform sampler2D map; uniform float uTime; uniform vec3 shallow; uniform vec3 deep; uniform vec3 foam; uniform float speed; uniform float kind; varying vec2 vP; varying vec2 vUv;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
        void main() {
          float d = (texture2D(map, vUv).r - .502) * 12.;
          if (d > 0.) discard;
          float t = uTime * speed; vec3 c;
          if (kind < .5) {
            float n = noise(vP * .55 + vec2(0., t * .35)) * .6 + noise(vP * 1.4 - vec2(t * .2, t * .5)) * .4;
            c = mix(shallow, deep, smoothstep(0., 2.2, -d + (n - .5) * .7));
            float wave = noise(vec2(vP.x * 1.1 + noise(vP + t * .3), vP.y * 2.6 + t * .8)); c += foam * smoothstep(.76, .84, wave) * .16;
            float lap = -d - .18 - sin(t * 1.6 + vP.y * 1.3 + vP.x) * .1; c = mix(c, foam, smoothstep(.14, .0, abs(lap)) * .75 + smoothstep(.1, 0., -d) * .5);
          } else if (kind < 1.5) {
            float n = noise(vP * .5), crack = abs(noise(vP * .7 + 3.) - .5);
            c = mix(shallow, deep, smoothstep(.3, 3.5, -d) * .8 + n * .2); c = mix(c, foam, smoothstep(.02, .004, crack) * .55);
            c = mix(c, foam, smoothstep(.7, .0, -d) * .8); c += .12 * step(.985, noise(vP * 6. + floor(uTime * .7)));
          } else {
            vec2 q = vP * .5 + vec2(noise(vP * .4 + t * .12), t * .12); float n = noise(q * 1.6) * .6 + noise(q * 4. + t * .1) * .4;
            float hot = smoothstep(.62, .3, abs(n - .5) * 3.2) * smoothstep(0., .9, -d);
            c = mix(shallow, deep, hot); c = mix(c, foam, smoothstep(.75, 1., hot) * (.6 + .4 * sin(uTime * 1.5 + n * 12.))); c = mix(c, deep * 1.1, smoothstep(.35, .05, -d) * .6);
          }
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }` })
    const surface = new THREE.Mesh(plane, liquid)
    surface.renderOrder = -2
    group.add(surface); trash.push(map, liquid)
  }

  // ---- everything standing still, in one mesh
  const parts = dress(field, land, seed)
  const props = new THREE.Mesh(kit.build(parts), material)
  props.castShadow = true; props.receiveShadow = true
  group.add(props); trash.push(props.geometry)
  if (field.bridges.length) {
    const bridges = new THREE.Mesh(buildBridges(field), material)
    bridges.castShadow = true; bridges.receiveShadow = true
    group.add(bridges); trash.push(bridges.geometry)
  }
  return { group, land, tick: t => { time.value = t }, dispose: () => trash.forEach(item => item.dispose()) }
}

function buildBridges(field: Field): THREE.BufferGeometry {
  const xyz: number[] = [], rgb: number[] = [], glow: number[] = [], random = seeded(77), color = new THREE.Color()
  const wooden = field.map.theme === 'marsh' || field.map.theme === 'forest'
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, hex: string, dim = 1, lit = 0) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), at = g.attributes.position
    color.set(hex).multiplyScalar(dim)
    for (let i = 0; i < at.count; i++) { xyz.push(at.getX(i) + x, at.getY(i) + y, at.getZ(i) + z); rgb.push(color.r, color.g, color.b); glow.push(lit) }
    g.dispose()
  }
  const stone = field.map.theme === 'lava' ? '#6d626a' : '#9a968f'
  for (const { at: [x, y], length, width } of field.bridges) {
    const step = wooden ? .62 : 1.15, count = Math.round(length / step), one = length / count
    for (let i = 0; i < count; i++) {
      const cx = x - length / 2 + (i + .5) * one
      if (wooden) box(cx, -.03, y, one - .06, .14, width + .25 + random() * .25, '#8a6640', .85 + random() * .3)
      else for (let k = 0; k < 4; k++) box(cx, -.03, y - width / 2 + (k + .5) * width / 4, one - .05, .14, width / 4 - .05, stone, .85 + random() * .25)
    }
    for (const side of [-1, 1]) {
      const z = y + side * (width / 2 + .22)
      if (wooden) {
        for (let i = 0; i <= Math.round(length / 1.6); i++) box(x - length / 2 + i * length / Math.round(length / 1.6), .3, z, .16, .8, .16, '#5d4128')
        box(x, .62, z, length, .1, .1, '#7a5835')
      } else {
        for (let i = 0; i < Math.round(length / 1.5); i++) { const one2 = length / Math.round(length / 1.5); box(x - length / 2 + (i + .5) * one2, .2, z, one2 - .05, .6, .36, stone, .9 + random() * .22) }
        for (const end of [-1, 1]) { box(x + end * length / 2, .45, z, .55, 1.1, .55, stone, 1.08); box(x + end * length / 2, 1.1, z, .3, .24, .3, field.map.theme === 'lava' ? '#ffb04a' : '#ffe08a', 1, 1) }
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); geometry.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3)); geometry.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1))
  geometry.computeVertexNormals(); geometry.computeBoundingSphere()
  return geometry
}

function dress(field: Field, land: Land, seed: number): Part[] {
  const random = seeded(seed + 3), parts: Part[] = [], taken: [number, number, number][] = []
  const pick = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  const put = ([m, s, dye]: readonly [string, number, Dye?], x: number, y: number, scale = 1, r = random() * 360) => parts.push({ m, dye, s: s * scale * (.88 + random() * .26), at: [x, 0, y], r })
  const clear = (x: number, y: number, r: number) => shore(field, x, y) > r && !field.bridges.some(b => Math.abs(x - b.at[0]) < b.length / 2 + r + 1 && Math.abs(y - b.at[1]) < b.width / 2 + r + 1)
  const HILLS: Record<HillKind, (x: number, y: number, r: number) => void> = {
    hill(x, y, r) {
      const [m, dye] = land.peak, s = r / 6.4
      parts.push({ m, dye, at: [x, 0, y], s: [s * 1.05, s * .62, s * 1.25], r: random() < .5 ? 0 : 180 })
      for (let i = 0; i < r * 2.2; i++) { const a = random() * 6.283; put(random() < .5 ? pick(land.rocks) : pick(land.trees), x + Math.cos(a) * r * .95, y + Math.sin(a) * r * .95, .75) }
    },
    wood(x, y, r) {
      for (let k = 0, tries = 0; k < r * r * .95 && tries < 400; tries++) {
        const a = random() * 6.283, d = Math.sqrt(random()) * (r - .4), tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d
        if (taken.some(t => Math.hypot(t[0] - tx, t[1] - ty) < t[2])) continue
        taken.push([tx, ty, 1.55]); put(pick(land.trees), tx, ty); k++
      }
      for (let i = 0; i < 5; i++) { const a = random() * 6.283; put(pick(land.rocks), x + Math.cos(a) * r, y + Math.sin(a) * r, .7) }
    },
    lake(x, y, r) {
      for (let i = 0; i < 22; i++) { const a = random() * 6.283, d = r + .3 + random() * .5; put(random() < .5 ? pick(land.rocks) : ['reeds', 1.1, 'snowy'], x + Math.cos(a) * d, y + Math.sin(a) * d, .7) }
    },
    oasis(x, y, r) {
      for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + random() * .3, d = r * (.74 + random() * .24); put(i % 3 === 2 ? ['reeds', 1.2] : pick(land.trees), x + Math.cos(a) * d, y + Math.sin(a) * d) }
    },
    bones(x, y, r) {
      parts.push({ m: 'dragonbones', at: [x, 0, y], s: r / 2.9, r: 90 + (x > 40 ? 12 : -8) })
      for (let i = 0; i < 7; i++) { const a = random() * 6.283; put(pick(land.rocks), x + Math.cos(a) * r, y + Math.sin(a) * r, .7) }
    },
  }
  for (const { at, r, kind } of field.hills) HILLS[kind](at[0], at[1], r)
  // ---- the frame: woods and rocks beside the open field, houses beside the city
  const wallX = (y: number) => {
    const pieces = field.walls.filter(w => w.line === 0)
    if (!pieces.length) return W
    return pieces.reduce((best, w) => Math.abs(w.y - y) < Math.abs(best.y - y) ? w : best).x
  }
  for (const [y, near] of [[-2.2, false], [H + 2.6, true]] as const) {
    for (let x = -5; x < W + 7;) {
      const city = x > wallX(y) + 2
      if (!clear(x, y, 1.2)) { x += 1.5; continue }
      if (city) {
        // The front row stands further back so its roofs do not hide the street.
        const home = pick(land.homes)
        parts.push({ m: home[0], dye: home[2], s: home[1], at: [x + 1, 0, near ? y + 2.6 : y - .6], r: random() * 6 - 3 }); x += home[0] === 'rowhouse' ? 6 : 3.6
      } else { put(random() < .75 ? pick(land.trees) : pick(land.rocks), x, y + (near ? .8 : 0) + random() * 1.6 - .8, near ? .8 : 1.1); x += 1.5 + random() * 1.8 }
    }
  }
  for (let y = 1; y < H; y += 3.4) {
    const home = pick(land.homes)
    parts.push({ m: home[0], dye: home[2], s: home[1], at: [W + 3 + random(), 0, y], r: -90 + random() * 8 })
    put(random() < .7 ? pick(land.trees) : pick(land.rocks), -3.4 - random() * 1.5, y, 1)
  }
  // ---- small things at the foot of woods and hills and along the edges, clear of roads, sites and walls
  const roads = roadsOf(field)
  for (let k = 0, tries = 0; k < 26 && tries < 1200; tries++) {
    const x = 1 + random() * (W - 2), y = 1 + random() * (H - 2)
    if (x > wallX(y) - 1.5 || !clear(x, y, .5) || roads.some(road => distanceToLine(x, y, road) < 4.2)) continue
    if ([...field.slots[0], ...field.slots[1], ...field.cores].some(p => Math.hypot(p[0] - x, p[1] - y) < 4.4)) continue
    const foot = Math.min(...field.hills.map(h => Math.hypot(h.at[0] - x, h.at[1] - y) - h.r), 99), edge = Math.min(y, H - y)
    if (foot < .6 || (foot > 2.6 && edge > 2.4 && shore(field, x, y) > 2.2)) continue
    put(pick(land.small), x, y); k++
  }
  if (field.map.theme === 'sea') for (const [x, y] of [[40, 3], [44, 23], [40, 42]] as const) if (shore(field, x, y) < -2) parts.push({ m: 'galleon', at: [x, .2, y], s: .32, r: 70 + random() * 40 })
  if (field.map.theme === 'marsh') for (const river of field.rivers) for (let i = 0; i < 16; i++) {
    const p = river.points[1 + i % (river.points.length - 2)], x = p[0] + (random() - .5) * 5, y = p[1] + (random() - .5) * 11
    if (Math.abs(shore(field, x, y)) < .8 && !field.bridges.some(b => Math.hypot(b.at[0] - x, b.at[1] - y) < 5.5)) put(['reeds', 1.2], x, y)
  }
  // Market corners along the edges of the city, away from the streets.
  for (let k = 0, tries = 0; k < 7 && tries < 300; tries++) {
    const x = 58 + random() * (W - 60), y = random() < .5 ? .6 + random() * 2 : H - .6 - random() * 2
    if (x < wallX(y) + 3 || taken.some(t => Math.hypot(t[0] - x, t[1] - y) < 3) || field.slots[1].some(p => Math.hypot(p[0] - x, p[1] - y) < 4.2) || field.walls.some(w => Math.hypot(w.x - x, w.y - y) < 3.4)) continue
    taken.push([x, y, 3]); put(([['stall', 1.3], ['cart', 1.5], ['logs', 1.2], ['stall', 1.2], ['statue', 1.1, 'red']] as const)[k % 5], x, y, 1, k % 5 === 1 ? 60 : 0); k++
  }
  // A camp fire and supplies behind the blue core, clear of the towers it raises later.
  const [cx, cy] = field.cores[0]
  put(['campfire', 1.1], cx - 3.2, cy + 8.6); put(['logs', 1.2], cx - 5, cy + 8.2); put(['cart', 1.5], cx - 4.2, cy - 8.4)
  put(['haystack', 1.1], cx - 7, cy - 1.7); put(['haystack', 1], cx - 7.5, cy - .2); put(['haystack', .9], cx - 6.9, cy + 1.3)
  return parts
}
