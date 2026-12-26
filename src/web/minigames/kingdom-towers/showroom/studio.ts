// Takes the pictures of heroes, foes and rewards that the pages show on cards and in lists. Everybody stands before nothing, so that the
// page's own colours lie behind him. Only `scripts/build-kingdom-towers-faces.mjs` uses it; it is not part of the game.
import { ENEMIES, TROOP_ORDER } from '../../hero-towers/enemies'
import { HERO_ORDER, type HeroId } from '../../hero-towers/hero'
import { REWARDS, type Reward } from '../../hero-towers/rewards'
import { RIVAL_ORDER } from '../../hero-towers/rivals'
import type { TrickState } from '../../hero-towers/trickArts'
import { TRICK_ORDER } from '../../hero-towers/tricks'
import { emblem, wreath } from '../art/honours'
import { skinOf } from '../battle/view'
import type { Extra } from '../battle/extra'
import type { World } from '../battle/world'
import { Actor } from '../scene/actor'
import type { Model } from '../scene/cast'
import { Showroom } from './showroom'

const { max, min, ceil, round, PI, hypot } = Math
/** What is put before the camera just now. */
let posing: ((w: World) => void) | null = null
class Easel implements Extra { constructor(private readonly w: World) {} frame() { posing?.(this.w) } }
interface Shot { /** How far he turns away from the viewer. */ turn?: number; /** From how high up one looks. */ above?: number; /** The share of his height that is shown, from the top; without it, upright people are shown down to the hip. */ bust?: number; /** What sticks up above him and is cut off, as a share of the height. */ top?: number; size?: number; /** Below 1 the edges are cut off, so that the middle fills the tile. */ close?: number; rank?: number; side?: 0 | 1; /** What his trick is up to. */ state?: Partial<TrickState> }
interface Box { x0: number; y0: number; x1: number; y1: number }
/** Those whose trademark faces another way, lies flat, or sits low. */
const POSES: Record<string, Shot> = {
  pavise: { turn: 1.15, bust: .7 }, vaulter: { top: .4, bust: .36 }, copperman: { top: .37, bust: .5 }, softfist: { top: .06, bust: .5 }, nightwalker: { turn: .3, bust: .52 }, ironwing: { turn: .5, above: .75 }, spellmoth: { turn: .5, above: .6 }, kite: { turn: .55, above: .8 },
  // Whoever flies is seen from above, with his wings across the corner.
  swooper: { turn: .75, above: .95, close: .92 }, dreadowl: { turn: .3, above: .5, close: .66 }, dragonfly: { turn: .7, above: .85, close: .88 }, stormpetrel: { turn: .75, above: .9, close: .95 }, cloudray: { turn: .8, above: .95, close: .92 }, vulture: { turn: .2, above: .95, close: .84 }, hivequeen: { turn: .6, above: .5, close: .62 },
  spurox: { bust: 1, turn: .6 }, bodyguard: { bust: .6 }, stiltman: { bust: .6 }, anvilbrute: { bust: .72 }, astralguard: { bust: .6, close: .8 }, flagheir: { bust: .72 }, warwagon: { bust: 1, turn: .55, above: .2 }, sailcart: { bust: 1, turn: .55 }, stelebearer: { bust: .8 }, snowroll: { bust: 1, turn: .8 }, chariot: { turn: .9, above: .2 },
  bellmonk: { bust: .62, state: { n: 0 } }, fogbearer: { bust: .62 }, spelltoad: { turn: .5, above: .2 }, wrecker: { turn: .3 }, shieldroller: { bust: 1, turn: 1.05 }, plaguedoctor: { bust: .58 },
  // The troops of the first chapters: long shafts are cut off above the head, and small bodies between wide wings are brought closer.
  pikeling: { top: .43, bust: .42 }, terracotta: { top: .21, bust: .46 }, boarrider: { turn: .7, top: .16, bust: .84 }, emberling: { bust: 1 }, crow: { turn: .75, above: 1.1, bust: 1, close: .8 }, gargoyle: { turn: .4, above: .4, close: .72 },
  cloudlancer: { turn: .7, above: .6, close: .66 }, wyvern: { turn: .7, above: .7, close: .76 }, bee: { turn: .6, above: .45, close: .8 }, silkmoth: { turn: .5, above: .6, close: .9 }, bat: { turn: .35, above: .3, bust: 1, close: .85 },
}
const SIDE = 960
/** Far away from the pad and the castle. */
const MIDDLE = { x: 24, z: 300 }

export class Studio {
  /** The castle is in the picture. */
  private home = false; private readonly room: Showroom; private readonly raw = document.createElement('canvas'); private readonly brush: CanvasRenderingContext2D
  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.style.cssText = `width:${SIDE}px;height:${SIDE}px;display:block`; const room = this.room = new Showroom(canvas, { quality: 2, calm: true, keep: true, extras: [Easel] }); room.resize(SIDE, SIDE)
    this.raw.width = this.raw.height = SIDE; this.brush = this.raw.getContext('2d', { willReadFrequently: true })!
    const { view, eye } = room, { stage, world } = view; world.light.mood({ sun: '#ffeeda', sky: '#cfdaf2', ground: '#8b8174', haze: '#ffffff', way: [-.42, .72, .72], strength: 1.75 }); stage.finish({ exposure: 1.08, contrast: 1.1, bloom: 0, vignette: [0, 0, 0, 0] }); eye.sway = 0
    // Neither ground nor sky, no woods, no shadows on the ground.
    ;(world.country as unknown as { draw(): void }).draw = () => {}; room.heaven.frame = () => {}
    for (const m of stage.scene.meshes) if (/^(ground|blades|water|shades|heaven|kept|sky)/.test(m.name)) m.isVisible = false
    world.fx.marks.shade = () => {}; const furniture = world.place.frame.bind(world.place); world.place.frame = () => { if (this.home) furniture() }
  }
  private async settled() { const { scene } = this.room.view.stage; for (let k = 0; k < 500; k++) { this.room.frame(0); if (scene.isReady() && k > 2) return; await new Promise(done => setTimeout(done, 12)) } throw Error('The scene never gets ready') }
  /** One picture of what stands there: seen before black and before white, which tells how much of each point is he and how much is air. */
  private take(): { image: ImageData; box: Box } {
    const { room, brush } = this, { scene } = room.view.stage, look = (v: number) => { scene.clearColor.set(v, v, v, 1); room.frame(0); brush.drawImage(this.canvas, 0, 0, SIDE, SIDE); return brush.getImageData(0, 0, SIDE, SIDE) }
    const dark = look(0), pale = look(1), { data } = dark; let top = 1; for (let i = 0; i < data.length; i += 4) top = max(top, pale.data[i] - data[i])
    const box = { x0: SIDE, y0: SIDE, x1: 0, y1: 0 }
    for (let i = 0; i < data.length; i += 4) {
      const air = ((pale.data[i] - data[i]) + (pale.data[i + 1] - data[i + 1]) + (pale.data[i + 2] - data[i + 2])) / 3 / top, a = max(0, min(1, (1 - air - .03) / .97)); for (let c = 0; c < 3; c++) data[i + c] = a > .004 ? min(255, data[i + c] / a) : 0; data[i + 3] = round(a * 255)
      if (a > .4) { const p = i / 4, x = p % SIDE, y = (p - x) / SIDE; box.x0 = min(box.x0, x); box.x1 = max(box.x1, x); box.y0 = min(box.y0, y); box.y1 = max(box.y1, y) }
    }
    if (box.x1 < box.x0) throw Error('Nothing to be seen'); return { image: dark, box }
  }
  /** Puts a picture into one tile of a sheet; what does not fit the square is cut off below. */
  private mount(sheet: CanvasRenderingContext2D, column: number, row: number, tile: number, { image, box }: { image: ImageData; box: Box }, { bust, top = 0, close = 1, frame: whole = box, foot = false }: { bust?: number; top?: number; close?: number; frame?: Box; foot?: boolean } = {}) {
    this.brush.putImageData(image, 0, 0); const h = whole.y1 - whole.y0, frame = { ...whole, y0: whole.y0 + h * top }, w = frame.x1 - frame.x0, share = bust ?? (h > w * 1.12 ? .64 : 1), side = max(w * (share < 1 ? .86 : 1), h * share) * (share < 1 ? 1.03 : 1.08) * close, x = (frame.x0 + frame.x1) / 2 - side / 2, y = share < 1 ? frame.y0 - side * .025 : foot ? frame.y1 - side * .96 : (frame.y0 + frame.y1) / 2 - side / 2
    sheet.save(); sheet.beginPath(); sheet.rect(column * tile, row * tile, tile, tile); sheet.clip(); sheet.imageSmoothingQuality = 'high'; sheet.drawImage(this.raw, x, y, side, side, column * tile, row * tile, tile, tile); sheet.restore()
  }
  /** Lets a figure stand still in the middle of nowhere. */
  private figure(model: Model, { turn = .42, above = .12, size = 1.35, rank = 0, side = 0 }: Shot = {}) {
    const { room } = this, { world: w } = room.view, a = new Actor(w.crowd.form(model), size, .31); a.rank = rank; a.side = side; const { form } = a, tall = form.tall * size, wide = hypot(form.box[1] - form.box[0], form.box[5] - form.box[4]) * size
    posing = world => { a.yaw = 0; a.hold(world.now, 'idle', .12); a.marks(0, 0); a.place(MIDDLE.x, 0, MIDDLE.z); world.crowd.put(a.form, a.n, true) }
    // Ahead is +x for a figure that has not turned, and the eye looks at it from there.
    this.aim(PI / 2 + turn, above, max(-.4, form.box[2]) * size + tall * .5, max(tall * .8, wide * .62))
  }
  private aim(yaw: number, pitch: number, y: number, half: number) { const { eye } = this.room; eye.rest(yaw, pitch); Object.assign(eye.goal, { x: MIDDLE.x, y, z: MIDDLE.z, high: half, wide: half * .8 }); eye.jump() }
  private sheet(columns: number, rows: number, tile: number) { const c = document.createElement('canvas'); c.width = columns * tile; c.height = rows * tile; return c.getContext('2d', { willReadFrequently: true })! }

  /** One row for each hero, one column for each step of his growth; all four are framed alike. */
  async heroes(tile = 256) {
    const { room } = this, { roster } = room.view.world, sheet = this.sheet(4, HERO_ORDER.length, tile); room.show(null)
    for (const [row, id] of HERO_ORDER.entries()) {
      const shots = []; for (let rank = 0; rank < 4; rank++) { this.figure(roster.hero(id as HeroId), { rank, size: 1.3, turn: .4 }); await this.settled(); shots.push(this.take()) }
      const first = shots[0].box, last = shots[3].box, middle = (first.x0 + first.x1) / 2, half = max((first.x1 - first.x0) * .56, (last.x1 - last.x0) * .4), frame = { x0: middle - half, x1: middle + half, y0: last.y0, y1: last.y1 }
      shots.forEach((s, column) => this.mount(sheet, column, row, tile, s, { frame, bust: .66 }))
    }
    return sheet.canvas
  }
  async foes(names: readonly string[], columns: number, tile: number) {
    const { room } = this, { roster } = room.view.world, sheet = this.sheet(columns, ceil(names.length / columns), tile); room.show(null)
    for (const [k, name] of names.entries()) { const pose = POSES[name] ?? {}; this.figure(roster.foe(name), { side: 1, ...pose }); await this.settled(); this.mount(sheet, k % columns, Math.floor(k / columns), tile, this.take(), pose) }
    return sheet.canvas
  }
  rivals() { return this.foes(RIVAL_ORDER, RIVAL_ORDER.length, 160) }
  /** The troops of the first chapters, who are neither rivals nor tricksters. */
  troops() { return this.foes(TROOP_ORDER.map(kind => ENEMIES[kind].model), 12, 128) }
  /** Trick troops have loose things in their hands that only a battle gives them, so each of them stands in a battle whose time has stopped. */
  async tricks(tile = 128, only?: readonly string[]) {
    const { room } = this, { engine: e, view } = room, { world: w } = view, sheet = this.sheet(12, ceil(TRICK_ORDER.length / 12), tile), air = view.stage.scene.meshes.filter(m => /^(smoke|sparks|bits|air |marks|kept |balls|tubes|bars|crests|strands)/.test(m.name)); for (const m of air) m.layerMask = 0
    for (const [k, kind] of TRICK_ORDER.entries()) {
      if (only && !only.includes(kind)) continue; const pose = POSES[kind] ?? {}, { turn = .42, above = .12 } = pose; room.show(null); posing = null; w.foes.all.clear()
      const en = e.spawnEnemy(kind, 0, room.spot(.4), 0); Object.assign(en, { x: MIDDLE.x, z: MIDDLE.z, y: 0, heading: PI / 2, moving: false }); if (en.trick) Object.assign(en.trick, pose.state); for (let n = 0; n < 24; n++) view.frame(1 / 30)
      const f = w.foes.get(en.id)!; for (let far = 1.3; ; far *= 1.35) { this.aim(PI / 2 + turn, above, f.y + f.tall * .5, max(f.tall * .8, f.wide * .62) * far); await this.settled(); const shot = this.take(), { box: b } = shot; if (far < 5 && (b.x0 < 3 || b.y0 < 3 || b.x1 > SIDE - 4 || b.y1 > SIDE - 4)) continue; this.mount(sheet, k % 12, Math.floor(k / 12), tile, shot, pose); break }
    }
    for (const m of air) m.layerMask = 0x0fffffff; return sheet.canvas
  }

  /** Everything one can win, ten to a row, in the order of the hall. */
  async rewards(tile = 208, only?: readonly number[]) {
    const sheet = this.sheet(10, ceil(REWARDS.length / 10), tile)
    for (const [k, item] of REWARDS.entries()) { if (only && !only.includes(k)) continue; this.dress(item); await this.settled(); this.mount(sheet, k % 10, Math.floor(k / 10), tile, this.take(), { bust: 1, foot: !!item.tower }) }
    return sheet.canvas
  }
  private dress(item: Reward) {
    const { room } = this, { world: w } = room.view, { eye } = room; posing = null; this.home = item.kind === 'castle'
    if (item.hero) { room.show(null); this.figure(w.roster.hero(item.hero, skinOf(item)), { rank: 3, size: 1.3 }); return }
    if (item.kind === 'kill' || item.kind === 'aura') {
      room.show(null); const model = item.kind === 'kill' ? emblem(item) : wreath(item), wide = item.kind === 'kill' ? 1.1 : 1.9; posing = world => world.piece(model, MIDDLE.x, .8, MIDDLE.z, { yaw: item.kind === 'kill' ? PI / 2 : .4, size: item.kind === 'kill' ? 1.35 : 1 }); this.aim(item.kind === 'kill' ? .35 : 0, item.kind === 'kill' ? .12 : .98, .8, wide); return
    }
    room.reward(item); // The tower has to grow, and the shine of the building work to fade.
    for (let k = 0; k < 75; k++) { room.engine.units.length = 0; w.allies.all.clear(); room.frame(1 / 30) } room.engine.units.length = 0; w.allies.all.clear(); eye.rest(item.kind === 'castle' ? .45 : .4, .3); eye.near = .78; eye.jump()
  }
}
