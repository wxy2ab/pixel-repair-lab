// Buildings and places as they stand on the field: how much of them is up, which way their guns point, how badly they are
// damaged, and what becomes of them when they fall.
import { hallStage } from '../content'
import type { Battle, Struct } from '../engine'
import { W } from '../maps'
import { SOLID } from '../sites'
import type { Side } from '../types'
import type { Kit } from './kit'
import { stand, type Solids, type Stand } from './solid'

/** How much larger a building is at each level; cores have six of them and grow by themselves. */
const SIZES = [1, 1.04, 1.08, 1.12]
/** Seconds until a new building or level stands. */
const RISING = 1.5
/** How far a platform of the top level reaches beyond the footprint. */
export const RIM = .9
const REMAINS = 21
interface Work { model: string; level: number; base: string; baseLevel: number; baseSize: number; stand: Stand; grown: number; old: { model: string; level: number; size: number } | null; tall: number; hp: number; firedAt: number; flashedAt: number }
export const modelOf = (s: Struct, battle: Battle) => s.kind === 'core' ? 'core-' + battle.sides[s.side as Side].race.id : s.kind === 'turret' ? 'outpost' : s.def!.look
const turned = (from: number, to: number) => { const d = to - from; return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2 }

export class Works {
  private readonly works = new Map<number, Work>(); private readonly places: Work[]; private readonly fallen: { work: Work; at: number }[] = []
  /** Whether something has changed that throws a shadow. */
  constructor(private readonly battle: Battle, private readonly kit: Kit, private readonly solids: Solids) {
    this.places = battle.contest.sites.map(site => this.raise(site.x, site.y, site.owner, this.facing(site.x, site.y, 2)))
    this.settle(true)
  }
  private raise(x: number, y: number, side: number, turn: number): Work { return { model: '', level: 0, base: '', baseLevel: 1, baseSize: 0, stand: stand({ x, z: y, side, turn, aim: 0, seed: (x * .173 + y * .37) % 1 }), grown: RISING, old: null, tall: 1, hp: 0, firedAt: -99, flashedAt: -99 } }
  /** Buildings look towards the field in front of their base, places along the road. */
  private facing(x: number, y: number, side: number) {
    const { field } = this.battle
    if (side < 2) { const [ax, ay] = field.ahead[side]; return Math.atan2(ay, ax) }
    const c = Math.floor(y) * W + Math.floor(x), [fx, fy] = field.at(field.way[c], 0, field.road[c])
    return Math.hypot(fx - x, fy - y) > .5 ? Math.atan2(fy - y, fx - x) : 0
  }
  private show(work: Work, model: string, level: number, race: string, r: number, core: boolean, grow: boolean) {
    if (work.model === model && work.level === level) return
    if (!this.kit.has(model)) model = 'ancient'
    const size = core ? 1 : SIZES[Math.min(3, level - 1)]
    if (grow && work.model) work.old = { model: work.model, level: work.level, size: work.stand.size }
    work.model = model; work.level = level; work.stand.size = size; work.grown = grow ? 0 : RISING; work.stand.rise = grow ? 0 : 99
    work.tall = this.kit.shape(model, level).tall * size
    work.base = r ? 'plinth-' + race : ''; work.baseLevel = core ? Math.ceil(level / 1.5) : level; work.baseSize = (r + (core ? 1.2 : RIM)) / 3.1
  }
  /** After the steps of a frame: whatever has been built, has grown or has fallen. */
  settle(fresh = false) {
    const { battle, works } = this
    for (const s of battle.structs) {
      let work = works.get(s.id)
      if (!work) { work = this.raise(s.x, s.y, s.side, this.facing(s.x, s.y, s.side)); work.hp = s.hp; works.set(s.id, work); for (let k = this.fallen.length - 1; k >= 0; k--) { const { stand: o } = this.fallen[k].work; if (Math.hypot(o.x - s.x, o.z - s.y) < s.r + 2) this.fallen.splice(k, 1) } }
      this.show(work, modelOf(s, battle), s.def?.kind === 'hall' ? hallStage(s.def, battle.sides[s.side as Side].done) : s.level, s.side === 2 ? 'neutral' : battle.sides[s.side].race.id, s.kind === 'turret' ? 0 : s.r, s.kind === 'core', !fresh)
    }
    for (const [id, work] of works) if (!battle.structById(id)?.alive) { works.delete(id); if (work.model) { work.old = null; work.stand.rise = 99; work.stand.wear = 1; this.fallen.push({ work, at: 0 }) } }
    battle.contest.sites.forEach((site, k) => this.show(this.places[k], site.def.id, site.level, 'neutral', SOLID, false, !fresh))
  }
  /** A door opens, a gift goes out. */
  kick(id: number) { const work = this.works.get(id); if (work) work.stand.kick = 1 }
  kickPlace(index: number) { this.places[index].stand.kick = 1 }
  /** Where the shots of a building leave it right now. */
  mouth(id: number, out: number[]): boolean {
    const work = this.works.get(id)
    if (!work) return false
    return this.lip(work, out)
  }
  private lip(work: Work, out: number[]) {
    const list = this.kit.muzzles(work.model, work.level), { stand: o } = work
    if (!list.length) { out[0] = o.x; out[1] = work.tall * .8; out[2] = o.z; return true }
    const { at, turns } = list[Math.floor(Math.random() * list.length)], a = o.turn + (turns ? o.aim : 0), c = Math.cos(a), s = Math.sin(a), k = o.size
    out[0] = o.x + (at[0] * c - at[2] * s) * k; out[1] = at[1] * k; out[2] = o.z + (at[0] * s + at[2] * c) * k
    return true
  }
  barrel(index: number, out: number[]) { return this.lip(this.places[index], out) }
  tallOf(id: number) { return this.works.get(id)?.tall ?? 3 }
  tallAt(index: number) { return this.places[index].tall }
  /** `step` is the time that has passed on the field, `real` the time in front of the screen: new buildings also rise during a pause. */
  frame(step: number, real: number) {
    const { battle, solids } = this, ease = Math.min(1, step * 5)
    const put = (work: Work) => {
      const { stand: o } = work
      if (work.grown < RISING) { work.grown += step || real; if (work.grown >= RISING) { o.rise = 99; work.old = null } else o.rise = work.tall * 1.12 * (work.grown / RISING) ** .85 }
      o.kick = Math.max(0, o.kick - step * (.6 + o.kick * 5)); o.flash = Math.max(0, o.flash - step * 6)
      solids.put(work.model, work.level, o)
      if (work.old) solids.put(work.old.model, work.old.level, { ...o, size: work.old.size, rise: 99 })
      if (work.base) solids.put(work.base, work.baseLevel, { ...o, size: work.baseSize, wear: Math.min(.5, o.wear * .7), rise: work.old ? 99 : o.rise * 2.5 })
    }
    for (const [id, work] of this.works) {
      const s = battle.structById(id); if (!s) continue
      const { stand: o } = work
      if (s.hp < work.hp - s.max * .0015 && battle.time > work.flashedAt + .35) { o.flash = .6; work.flashedAt = battle.time }
      work.hp = s.hp; o.side = s.side; o.wear += (Math.max(0, 1 - s.hp / s.max) * .97 - o.wear) * ease
      if (s.firedAt !== work.firedAt) { work.firedAt = s.firedAt; o.kick = 1 }
      if (battle.time - s.firedAt < 4) o.aim += turned(o.turn + o.aim, Math.atan2(s.aimY - s.y, s.aimX - s.x)) * Math.min(1, step * 8)
      o.power = s.retool ? .25 + .2 * Math.sin(battle.time * 9) : 1
      put(work)
    }
    this.places.forEach((work, k) => {
      const site = battle.contest.sites[k], { stand: o } = work
      o.side = site.owner; o.power = site.owner === 2 ? .55 : 1
      if (site.def.id === 'skygun' && (site.aimX !== site.x || site.aimY !== site.y)) o.aim += turned(o.turn + o.aim, Math.atan2(site.aimY - site.y, site.aimX - site.x)) * Math.min(1, step * 5)
      put(work)
    })
    for (let k = this.fallen.length - 1; k >= 0; k--) {
      const fall = this.fallen[k]; fall.at += step
      if (fall.at > REMAINS) { this.fallen.splice(k, 1); continue }
      const { work } = fall; work.stand.gone = Math.max(.001, fall.at); solids.put(work.model, work.level, work.stand)
      if (work.base) solids.put(work.base, work.baseLevel, { ...work.stand, size: work.baseSize })
    }
  }
  /** Buildings that are badly damaged, for smoke and flames. */
  *ailing(): Generator<[Struct, Work]> { for (const [id, work] of this.works) { const s = this.battle.structById(id); if (s && work.stand.wear > .3) yield [s, work] } for (const { work, at } of this.fallen) if (at < 9) yield [{ x: work.stand.x, y: work.stand.z, r: 2.2, side: work.stand.side } as Struct, work] }
}
