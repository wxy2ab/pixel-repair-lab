// The country around the battle: woods, rocks, houses, landmarks and bridges, and what smokes, glows and turns in it.
import { planBackdrop } from '../../hero-towers/backdrop'
import { hash2 } from '../../hero-towers/geo'
import { BRIDGE_INNER } from '../../hero-towers/roads'
import type { Biome, Decor } from '../../hero-towers/types'
import { times, turn } from '../art/moves'
import { bridge, walkway } from '../art/ways'
import { WILD } from '../art/wild'
import { Actor } from './actor'
import { Cast, type Form, type Model } from './cast'
import { type Chart, type Rgb, rgb } from './chart'
import { litter } from './litter'
import { TURN } from './skin'
import type { Stage } from './stage'

export type EmitKind = 'smoke' | 'darksmoke' | 'flame' | 'bubbles' | 'steam' | 'embers' | 'spray' | 'spark' | 'beam' | 'halo' | 'ghost'
export interface Emitter { kind: EmitKind; x: number; y: number; z: number; acc: number; rate: number; scale: number }
/** Light that lies on the ground around something that shines. */
export interface Glow { x: number; z: number; r: number; color: Rgb }
const EMITTERS: Readonly<Record<string, readonly (readonly [EmitKind, number, number, number])[]>> = {
  lamp: [['halo', .4, 1.16, 0]], spiritlamp: [['ghost', .3, 1.3, 0]], house: [['smoke', .55, 2.75, -.35]], witchhut: [['smoke', -.5, 3.1, -.35], ['bubbles', 0, .42, 1.4]], mushhouse: [['smoke', .45, 2.6, -.3]], forge: [['darksmoke', .95, 3.5, -.7], ['embers', .95, 3.4, -.7]], volcano: [['darksmoke', 0, 3.6, 0], ['embers', 0, 3.4, 0]],
  campfire: [['flame', 0, .2, 0], ['smoke', 0, .7, 0]], rodspire: [['spark', 0, 5.1, 0]], falls: [['spray', 0, .2, .9]], lighthouse: [['beam', 0, 4.5, 0]], mountain: [['steam', -1, 12, -.8]], icepeak: [['steam', .3, .3, 3.6]], darkspire: [['darksmoke', 0, 16.6, 0]], crystalpeak: [['spark', .1, 12.1, -.25]],
  phoenixpeak: [['flame', 0, 14.9, .45], ['embers', 4.2, 13.7, -.45], ['embers', -4.2, 13.7, -.45], ['flame', 2.75, 3.6, .95], ['flame', -2.8, 3.5, .85]], dragonmount: [['darksmoke', 0, 12.35, 3.45], ['embers', -.25, 3.85, 1.55], ['embers', 2, 3.2, 1.35]], kraken: [['spray', -6.15, .05, 3.05], ['spray', 6.1, .05, 2.8], ['spray', 0, .05, 2.3]],
  turtleisle: [['smoke', 2.15, 5, .95], ['spray', -4.85, .1, 4.7]], foxgiant: [['flame', 0, 10.91, -4.73], ['flame', 2.65, 10.13, -4.52], ['flame', -2.65, 10.13, -4.52], ['embers', 4.3, 8.67, -4.13], ['embers', -4.3, 8.67, -4.13]], demonthrone: [['flame', 4.45, 5.27, 2.49], ['flame', -4.45, 5.27, 2.49], ['flame', 1.2, 12.18, .01], ['flame', -1.2, 12.18, .01], ['embers', 2.95, .95, 4.3], ['embers', -2.95, .95, 4.3]],
  wizardtower: [['smoke', -1.95, 8, -.95], ['spark', -2.55, 13.7, .9], ['spark', 2.75, 14.4, -.1], ['spark', 2.85, 10.2, 1.9]], cavepillar: [['spark', 2.3, 13.9, .5], ['spark', -3.5, 11.6, .9], ['spark', 2.65, 5.85, 2.75]], hive: [['darksmoke', -.1, 2.76, .14]],
}
const GLOWS: Readonly<Record<string, readonly [color: number, r: number, much: number]>> = {
  lamp: [0xffae52, 2.7, .62], spiritlamp: [0x9682e8, 2.7, .6], campfire: [0xff8a38, 3.4, .8], crystal: [0xb48cff, 1.8, .6], bigcrystal: [0xb48cff, 4.6, 1], forge: [0xff7a30, 3.4, 1], lighthouse: [0xffe08a, 3.2, .9], mine: [0xffb060, 2.4, .8], witchhut: [0xd8b070, 2.6, .8], rodspire: [0x9fd8ff, 2.8, .8], eldertree: [0xd8c88a, 4.6, .7], mushhouse: [0xffd27a, 2, .6],
  house: [0xffd27a, 1.8, .5], adobe: [0xffc070, 1.6, .4], throne: [0xc8a0ff, 3.2, .7], spire: [0xa070ff, 2.2, .6], stall: [0xffc070, 1.6, .4], tent: [0xffb060, 1.4, .3], lavarock: [0xff6a30, 1.3, .35], volcano: [0xff5a20, 6, .8], nest: [0xff8a40, 2.6, .5], obelisk: [0xffd27a, 1.4, .25], temple: [0xffd27a, 3, .4], statue: [0xa08cff, 1.6, .3], crystalpeak: [0xb48cff, 6.5, .8], darkspire: [0xa070ff, 4.5, .55], worldtree: [0xffd27a, 5, .4],
  phoenixpeak: [0xff8a40, 7.5, .7], dragonmount: [0xff6a30, 6.5, .55], foxgiant: [0xff9a50, 6.5, .5], demonthrone: [0xff5a20, 7, .7], wizardtower: [0xb48cff, 5.5, .5], cavepillar: [0x8fd8ff, 6.5, .6], galleon: [0xffcf7a, 4, .35], shrine: [0xffb060, 1.6, .6], hive: [0xb46a9a, 2.6, .5], eggs: [0xb46a9a, 1.4, .35], townhouse: [0xffd27a, 1.7, .5], rowhouse: [0xffd27a, 2.3, .5], cathedral: [0xffd9a0, 3.5, .5],
}
const NIGHT_ONLY = new Set(['house', 'adobe', 'stall', 'tent', 'mushhouse', 'obelisk', 'temple', 'statue', 'worldtree', 'galleon', 'townhouse', 'rowhouse', 'cathedral'])
const VARIED = new Set(['oak', 'pine', 'snowpine', 'bush', 'appletree', 'maple', 'palm', 'cactus', 'reeds', 'wheat'])
const ACCENT: Readonly<Record<Biome, Rgb>> = { meadow: [1.25, 1.02, .45], desert: [1.3, 1, .4], snow: [.72, 1.05, 1.35], swamp: [1.05, 1, .6], volcano: [1.35, .6, .3], shadow: [.9, .55, 1.35], crystal: [1.15, .75, 1.4], storm: [.75, 1, 1.4] }
/** Landmarks that never stand still, and how many rounds a second they do. */
const SPEED: Readonly<Record<string, number>> = { windmill: .12, watermill: .16, lighthouse: .14, lift: .06, sheep: .11, camel: .07 }

/** The shapes of everything, by the name the maps use. */
export type Shelf = Record<string, readonly Model[]>
interface Item { form: Form; n: Float32Array; decor: number; gone: boolean }
export class Country {
  readonly cast: Cast; readonly emitters: Emitter[] = []; readonly glows: Glow[] = []; readonly beams: { x: number; y: number; z: number; scale: number }[] = []; readonly halos: { x: number; y: number; z: number; r: number; pale: boolean }[] = []
  private readonly items: Item[] = []; private readonly movers: { a: Actor; rate: number; item: Item }[] = []
  private ex = NaN; private ey = 0; private ez = 0; private dirty = true
  constructor(stage: Stage, readonly chart: Chart, private readonly shelf: Shelf, dark: number) {
    this.cast = new Cast(stage.scene, stage.light); this.cast.onMesh = (mesh, depth) => stage.casts([mesh], depth)
    const { map, scene, layout } = chart, pieces: { d: Decor; k: number }[] = chart.decor.map((d, k) => ({ d, k })).filter(({ k }) => !chart.drowned.has(k)); for (const d of planBackdrop(map, scene, m => Math.max(0, ...this.kinds(m).map(kind => this.cast.form(kind).tall)) || 2)) pieces.push({ d, k: -1 })
    for (const { d, k } of pieces) {
      const deck = k >= 0 ? layout.decks.get(k) : undefined; this.stand(d, k, d.model === 'plankway' ? walkway(deck ?? 1.4) : undefined)
      const c = Math.cos(d.rot), s = Math.sin(d.rot); for (const [kind, lx, ly, lz] of EMITTERS[d.model] ?? []) { const x = d.x + (lx * c + lz * s) * d.scale, z = d.z + (lz * c - lx * s) * d.scale, y = (d.y ?? 0) + ly * d.scale; if (kind === 'beam') { if (dark > .4) this.beams.push({ x, y, z, scale: d.scale }); continue } if (kind === 'halo' || kind === 'ghost') { if (dark > .3) this.halos.push({ x, y, z, r: d.scale * (.3 + dark * .5), pale: kind === 'ghost' }); continue } this.emitters.push({ kind, x, y, z, acc: hash2(Math.round(x * 9), Math.round(z * 9), 3), rate: { flame: 14, embers: 4, spark: .25, bubbles: 3, spray: 10 }[kind as string] ?? 2.2, scale: d.scale }) }
      const g = GLOWS[d.model]; if (g && !(NIGHT_ONLY.has(d.model) && dark < .5) && !(d.model === 'lavarock' && map.biome !== 'volcano')) { const hot = d.model === 'lavarock' || d.model === 'volcano' || d.model === 'forge', much = g[2] * (hot ? Math.max(.6, dark) : .18 + dark), t = d.tint && /crystal|throne/.test(d.model) ? d.tint : [1, 1, 1], q = rgb(g[0]); this.glows.push({ x: d.x, z: d.z, r: g[1] * d.scale, color: [q[0] * t[0] * much, q[1] * t[1] * much, q[2] * t[2] * much] }) }
    }
    scene.bridges.forEach((b, k) => { this.stand({ model: 'bridge', x: b.x, z: b.z, rot: b.rot, scale: 1 }, -2 - k, bridge(layout.bridges[k] ?? BRIDGE_INNER, b.length, map.biome)) })
    for (const { decor, own } of litter(chart, [0, .35, .7, 1][stage.light.quality])) this.stand(decor, -1, own)
    for (const pool of scene.pools) { if (pool.fluid === 'sulfur' || pool.fluid === 'toxic') this.emitters.push({ kind: 'steam', x: pool.x, y: .1, z: pool.z, acc: 0, rate: 1.6, scale: 1 }); if (pool.fluid === 'lava') this.emitters.push({ kind: 'embers', x: pool.x, y: .1, z: pool.z, acc: 0, rate: 3, scale: 1 }); const c = SHINE[pool.fluid]; if (c) { const r = Math.max(...pool.points.map(p => Math.hypot(p.x - pool.x, p.z - pool.z))), much = Math.max(.5, dark) * .6; this.glows.push({ x: pool.x, z: pool.z, r: r * 1.5, color: [c[0] * much, c[1] * much, c[2] * much] }) } }
    for (const river of scene.rivers) { if (river.fluid === 'lava' || river.fluid === 'gold') for (let i = 4; i < river.points.length; i += 14) this.emitters.push({ kind: 'embers', x: river.points[i].x, y: .1, z: river.points[i].z, acc: 0, rate: 1.2, scale: 1 }); const c = SHINE[river.fluid]; if (c) { const much = Math.max(.45, dark) * .34; for (let i = 0; i < river.points.length; i += 6) this.glows.push({ x: river.points[i].x, z: river.points[i].z, r: river.half * 2.3, color: [c[0] * much, c[1] * much, c[2] * much] }) } }
  }
  /** The shapes something can have. */
  kinds(name: string): readonly Model[] { return this.shelf[name] ?? WILD[name] ?? [] }
  private stand(d: Decor, decor: number, own?: Model) {
    const list = own ? [own] : this.kinds(d.model); if (!list.length) return
    const pick = hash2(Math.round(d.x * 13), Math.round(d.z * 13), 5), model = list[Math.floor(pick * list.length)], form = this.cast.form(model), a = new Actor(form, d.scale, pick), yaw = Math.PI / 2 - d.rot; a.yaw = yaw
    let q = turn(yaw); if (d.tilt) q = times(q, turn(0, -d.tilt, 0)); a.place(d.x, d.y ?? 0, d.z); a.marks(0); for (let k = 0; k < 4; k++) a.n[TURN + k] = q[k]
    let t: Rgb = (d.tint as Rgb | undefined) ?? [1, 1, 1]; if (d.model === 'throne') t = ACCENT[this.chart.map.biome]; if (VARIED.has(d.model)) { const l = .86 + hash2(Math.round(d.x * 7), Math.round(d.z * 7), 1) * .26, w = (hash2(Math.round(d.z * 7), Math.round(d.x * 7), 2) - .5) * .2; t = [t[0] * l * (1 + w), t[1] * l, t[2] * l * (1 - w)] }
    if (t[0] !== 1 || t[1] !== 1 || t[2] !== 1) a.wash(t[0], t[1], t[2])
    const item: Item = { form, n: a.n, decor, gone: false }; this.items.push(item); const speed = SPEED[d.model]; if (speed) { this.movers.push({ a, rate: speed * (.8 + pick * .4), item }); item.gone = true }
  }
  /** The piece that belongs to some entry of the map's scenery. */
  of(decor: number) { return this.items.find(i => i.decor === decor) ?? null }
  /** Takes a piece away, or puts it back. */
  hide(decor: number, gone = true) { for (const i of this.items) if (i.decor === decor && i.gone !== gone) { i.gone = gone; this.dirty = true } }
  /** Sorts by distance and sends everything anew, but only when the eye has moved. Whatever turns by itself goes with the crowd. */
  draw(view: Parameters<Cast['begin']>[0], eye: { x: number; y: number; z: number }, crowd: Cast, now: number, dt: number) {
    if (this.dirty || Math.abs(eye.x - this.ex) + Math.abs(eye.y - this.ey) + Math.abs(eye.z - this.ez) > .02) { this.dirty = false; this.ex = eye.x; this.ey = eye.y; this.ez = eye.z; this.cast.begin(view, eye); for (const i of this.items) if (!i.gone) this.cast.put(i.form, i.n); this.cast.end() }
    for (const { a, rate } of this.movers) { const q = [a.n[TURN], a.n[TURN + 1], a.n[TURN + 2], a.n[TURN + 3]]; a.tick(now, dt, 'idle', rate); a.n.set(q, TURN); a.form = crowd.form(a.form.model); a.n[11] = a.form.tape.column; crowd.put(a.form, a.n) }
  }
  touch() { this.dirty = true }
  dispose() { this.cast.dispose() }
}
const SHINE: Readonly<Partial<Record<string, Rgb>>> = { lava: [1, .42, .12], gold: [1, .74, .26], void: [.42, .28, .8], toxic: [.3, .3, .12] }
