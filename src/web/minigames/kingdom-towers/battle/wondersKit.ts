// Where the pieces at the wonders of the maps come from, and which of their parts can turn.
import { MARKS, type Mark } from '../../hero-towers/wonders'
import { type ClipName, type Quat, times, turn } from '../art/moves'
import { lamp, plain, type Vec } from '../art/stuff'
import { Actor } from '../scene/actor'
import { type Model, thing, turned } from '../scene/cast'
import { ink, type Paint } from '../scene/fx'
import { MIX, SEED, SIZE, SPARE, TURN } from '../scene/skin'
import type { Rgb } from '../scene/strands'
import type { World } from './world'

/** Which part of which model moves, and the spot of its base where it hangs: metres ahead, up and to the right, before it is scaled.
 *
 *  These parts are models of their own beside it, named `lever:arm` next to `lever`, each built around the spot where it hangs, at rest;
 *  the base leaves them out. A mark of the part's name on the base (`f.mark('arm', [0, .5, 0])`) says where that spot is and overrules the
 *  one below. A piece without such parts moves as a whole, and a living one has motions of its own. All of them are looked for among
 *  `things`, on the shelf of the country, and among enemies and troops, in this order. */
export const JOINTS: Readonly<Record<string, Readonly<Record<string, Vec>>>> = {
  lever: { arm: [0, .5, 0] }, // nods: leans back by .6 at rest, thrown forward to -.6
  windlass: { drum: [0, .75, 0] }, // turns about its axle, which lies across
  bell: { bell: [0, 2.05, 0] }, // swings ahead and back; hangs down from here
  portcullis: { gate: [0, 0, 0] }, // 1.9 m up when open, lets itself down to the ground
  minecart: { ore: [0, .35, 0] }, // grows with the load
  steamvent: { cap: [0, .55, 0] }, // rattles, is blown off and falls back
  ladle: { pot: [1.1, 1.75, 0] }, // tips ahead and pours
  sluice: { gate: [-.13, .1, 0] }, // .9 m up when open
  chest: { lid: [-.32, .5, 0], hoard: [0, .38, 0] }, // opens backwards by 1.83
  cauldron: { brew: [0, .95, 0] }, // turns and bobs, takes the colour of the brew
  brazier: { flame: [0, 1.15, 0] }, // grows and shrinks, turns about itself
  prism: { gem: [0, .6, 0] }, // looks at the piece of road it lights up
  bigegg: { egg: [0, .22, 0] }, // trembles
  windvane: { arrow: [0, 2.4, 0] }, // points to where the wind blows
  lectern: { tome: [0, 1.01, 0] }, // rises from the desk and turns when it is open
  crocodile: { jaw: [.62, .3, 0] }, // the upper jaw: yawns and snaps
  core: { orb: [0, 1.25, 0] }, // spins, swells and trembles
  runestone: { rune: [0, 0, 0] }, // only seen while the stone is lit
  bonedragon: { spine: [0, 0, 0], wings: [0, 0, 0], skull: [0, 0, 0] }, // three finds that are put together where they belong
}
/** Beings that are at home elsewhere, and how large they come here. */
const GROWN: Readonly<Record<string, number>> = { deer: .7, dragon: .55, phoenix: .73 }
/** Under these names the rules mean the whole of it. */
const WHOLE = new Set(['root', 'body', 'base'])

/** The colours of the older game that would be shrill here, as this kingdom sees them. */
const HUES: Readonly<Record<string, number>> = {
  'reed-tortoise': 0xb4cc9c, 'crocodile-ford': 0xc8c07c, 'breathing-isle': 0xa4ccbc, 'aurora-pillars': 0xa0ccd4, 'tide-obelisk': 0x8cc8dc, glowstones: 0xdcdca4, 'singing-crystals': 0xc4a8e4, 'bribed-goblins': 0xccbc70, 'sulfur-wind': 0xdcc868, fireflies: 0xe8dc8c, 'spore-choice': 0xdca8b4, 'witch-brew': 0xbcbc7c, 'prism-beam': 0xb0dce8, 'rainbow-bridge': 0xe8d4e0,
  'demon-core': 0xd4785c, 'nine-tailed-fox': 0xe4b4c0, 'waking-roots': 0xb8b878, 'great-wave': 0x88c4dc, 'falls-sluice': 0x94ccdc, 'stolen-eggs': 0xc0b874, 'elder-heart': 0xc4d098, 'bone-dragon': 0x98c4c4, 'demon-eggs': 0xb888d8,
}
export function hue({ id, color }: { id: string; color: string }): number { return HUES[id] ?? ink(color).p }
/** The older game painted louder: moss goes back to moss, pink to old rose, and red paint has seen some weather. */
export function tame(c: number, glows: boolean) {
  const r = (c >> 16 & 255) / 255, g = (c >> 8 & 255) / 255, b = (c & 255) / 255, hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (d < .12) return c
  let h = (hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6 * 60, s = d / hi, v = hi
  if (h > 62 && h < 176) { h = glows ? h + (150 - h) * .2 : 72 + (h - 72) * .24; s *= glows ? .42 : .62; v *= glows ? .9 : .74 } else if (h > 286 && h < 352) { h += (350 - h) * .6; s *= .56; v *= glows ? .74 : .78 } else if (h < 12 || h >= 352) { s *= .84; v *= .8 }
  const f = (n: number) => { const k = (n + h / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255) }; return f(5) << 16 | f(3) << 8 | f(1)
}
export interface Part { model: Model; at: Vec }
/** One piece as it can be drawn: its base, the parts that hang on it, by how much it must be scaled to fill the place it was given, and how
 *  tall and wide it is before that. */
export interface Kit { base: Model | null; parts: Readonly<Record<string, Part>>; being: boolean; scale: number; tall: number; wide: number }
export class Stock {
  private readonly kits = new Map<string, Kit>()
  constructor(private readonly w: World) {}
  private forged(name: string): Model | null { const { things, troops, foes } = this.w.roster.kin; return things[name] ?? this.w.country.kinds(name)[0] ?? troops[name] ?? foes[name] ?? null }
  /** `which` chooses among several shapes of one kind; `only` names the parts that are wanted. */
  kit(name: string, which = 0, only?: readonly string[]): Kit {
    const key = `${name} ${which} ${only ?? ''}`; let kit = this.kits.get(key); if (kit) return kit
    const { w } = this, { things, troops, foes } = w.roster.kin, joints = JOINTS[name] ?? {}, whole = !only || only.some(j => WHOLE.has(j)), shelf = w.country.kinds(name), being = things[name] || shelf.length ? undefined : troops[name] ?? foes[name]
    const base = whole ? things[name] ?? (shelf.length ? shelf[which % shelf.length] : being) ?? null : null, form = base ? w.crowd.form(base) : null, parts: Record<string, Part> = {}
    for (const j in joints) { if (only && (whole || !only.includes(j))) continue; const model = this.forged(`${name}:${j}`); if (model) parts[j] = { model, at: form?.points[j]?.[1] ?? joints[j] } }
    const lone = form ? [] : Object.values(parts).map(p => w.crowd.form(p.model))
    this.kits.set(key, kit = { base, parts, being: !!being, scale: being ? GROWN[name] ?? 1 : 1, tall: form?.tall ?? Math.max(.1, ...lone.map(f => f.box[3])), wide: form?.wide ?? Math.max(.1, ...lone.map(f => f.wide)) }); return kit
  }
  /** One model by its name, whole. */
  model(name: string, which = 0) { return this.kit(name, which).base }
  warm(kit: Kit, far: 0 | 1 = 1) { this.w.crowd.warm([...kit.base ? [kit.base] : [], ...Object.values(kit.parts).map(p => p.model)], far) }
}

/** Lines of a sign as strokes of points, in the square of 24 it was drawn in. The browser measures them slowly, so each is asked for once. */
const drawn = new Map<string, [number, number][][]>()
function strokes(d: string): [number, number][][] {
  if (typeof document === 'undefined') return []; const known = drawn.get(d); if (known) return known
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d); const long = path.getTotalLength(), step = .8, out: [number, number][][] = []; let last: [number, number] | null = null
  for (let s = 0; s <= long + step; s += step) {
    const { x, y } = path.getPointAtLength(Math.min(s, long)), p: [number, number] = [x, y]; if (!last || Math.hypot(x - last[0], y - last[1]) > step * 1.6) out.push([p]); else if (Math.hypot(x - last[0], y - last[1]) > .02) {
      // Points on a straight line are left out.
      const line = out[out.length - 1], n = line.length; if (n > 1) { const [a, b] = [line[n - 2], line[n - 1]], turn = Math.atan2(y - b[1], x - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < .05 && Math.hypot(x - a[0], y - a[1]) < 6) line.pop() } line.push(p)
    }
    last = p
  }
  const lines = out.filter(line => line.length > 1); drawn.set(d, lines); return lines
}
const plates = new Map<string, Model>()
/** The sign of a riddle as it is cut into a stone: dark while nobody has touched it, afterwards it shines. */
export function plate(mark: Mark, shines: boolean): Model {
  const key = mark + shines; let made = plates.get(key)
  if (!made) plates.set(key, made = thing(`mark ${key}`, f => { const look = shines ? lamp(0xeef4ff) : plain(0x1c2434); for (const line of strokes(MARKS[mark])) f.bent(look, line.map(([x, y]): Vec => [.012, (12 - y) / 44, (12 - x) / 44]), shines ? .023 : .019, { round: 5, up: [1, 0, 0] }) }, { coarse: 1, fine: 2 })); return made
}

/** How one body, or a part of it, is drawn just now. */
export interface Coat { clip?: ClipName; when?: number; seed?: number; high?: number; tint?: Paint | null; much?: number; wash?: Rgb | null; burn?: number; ice?: number; stone?: number; flash?: number; gone?: number; way?: number; bits?: number; rank?: number }
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 127.5)))
/** Dresses a body and says where it is, turned freely in space. `high` stretches it upwards only. */
export function lay(w: World, a: Actor, x: number, y: number, z: number, q: Quat, size: number, { clip, when = 0, seed, high = 1, tint = null, much = .8, wash = null, burn = 0, ice = 0, stone = 0, flash = 0, gone = 0, way = 0, bits = 0, rank = 0 }: Coat = {}): boolean {
  if (size <= .004) return false; const { n } = a
  if (clip) a.hold(w.now, clip, when); if (seed !== undefined) { n[SEED] = seed; a.sort = Math.floor((seed % 1) * 4.999) } a.rank = rank; a.way = way; a.marks(bits, flash, gone); a.mood(ice, burn, 0, stone); if (tint === null) a.tint(0, 0); else a.tint(ink(tint).p, much)
  n[SPARE] = wash ? byte(wash[0]) << 16 | byte(wash[1]) << 8 | byte(wash[2]) : 0; a.squash = high === 1 ? 1 : high ** (2 / 3); n[SIZE] = high === 1 ? size : size * Math.cbrt(high); a.place(x, y, z); for (let k = 0; k < 4; k++) n[TURN + k] = q[k]
  return w.crowd.put(a.form, n)
}
/** Loose bodies that need no memory: whoever asks gets the next one, and in the next picture they are all free again. */
export class Bodies {
  private readonly all: Actor[] = []; private used = 0
  constructor(private readonly w: World) {}
  begin() { this.used = 0 }
  put(model: Model | null | undefined, x: number, y: number, z: number, q: Quat, size: number, coat: Coat = {}): Actor | null {
    if (!model) return null; const form = this.w.crowd.form(model); let a = this.all[this.used]; if (!a) this.all[this.used] = a = new Actor(form, 1, .3); this.used++; a.become(form); a.hold(this.w.now, coat.clip ?? 'idle', coat.when ?? 0); a.n[MIX] = 0; lay(this.w, a, x, y, z, q, size, { seed: .3, ...coat, clip: undefined }); return a
  }
  /** The same, but its middle comes to the spot and not its foot. */
  middle(model: Model | null | undefined, x: number, y: number, z: number, q: Quat, size: number, coat: Coat = {}) {
    if (!model) return null; const { box } = this.w.crowd.form(model), [a, b, c] = turned(q, (box[0] + box[1]) / 2 * size, (box[2] + box[3]) / 2 * size, (box[4] + box[5]) / 2 * size); return this.put(model, x - a, y - b, z - c, q, size, coat)
  }
  /** Something round or a roll, its lowest point on the ground, turned about its axle by an angle. */
  rolling(model: Model | null | undefined, x: number, y: number, z: number, yaw: number, angle: number, size: number, coat: Coat = {}) { if (!model) return null; const { box } = this.w.crowd.form(model); return this.middle(model, x, y + (box[3] - box[2]) / 2 * size, z, times(turn(yaw), turn(0, -angle)), size, coat) }
}
