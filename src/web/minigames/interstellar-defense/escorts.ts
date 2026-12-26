// Whoever a task sends on his way: shuttles, ships, children who want to go home. They never fight, everybody may shoot at them, and
// they go where the task has told them to, at a pace of their own, and wait whenever it says so. The original 55 levels have none.
import { UNITS, unitIndex } from './content'
import { ESCORT, LIVING, type Crowd } from './crowd'
import type { Battle } from './engine'
import { H, W } from './maps'
import type { Side } from './types'
import { hyp } from './vec'

export interface Escort {
  /** Its body, and who that is for good. */
  i: number; id: number
  /** Along which road, how many metres beside its middle, and how far: a share of the way from the core of the first side to the other one.
   * `home` leaves the road alone and leads to the own base from wherever it stands. */
  road: number; aside: number; to: number; home: boolean
  /** Metres a second. */
  pace: number
  halt: boolean
}

export class Escorts {
  list: Escort[] = []
  constructor(private readonly battle: Battle) {}

  /** Sets one down at a share of the way, or at a spot, and tells it where to go. */
  send(unit: string, side: Side, from: number | readonly [x: number, y: number], to: number, more: Partial<Pick<Escort, 'road' | 'aside' | 'pace' | 'halt' | 'home'>> = {}): Escort | null {
    const { crowd, field } = this.battle, road = more.road ?? 0, aside = more.aside ?? 0, [x, y] = typeof from === 'number' ? field.at(from, aside, road) : from
    const i = crowd.spawn(unit, side, x, y, ESCORT)
    if (i < 0) return null
    const escort: Escort = { i, id: crowd.idOf(i), road, aside, to, home: !!more.home, pace: more.pace ?? UNITS[unitIndex.get(unit)!].speed, halt: !!more.halt }
    this.list.push(escort)
    return escort
  }
  /** Whether it is still on its feet, or on its wheels. */
  alive({ i, id }: Escort) { const { crowd } = this.battle; return crowd.alive[i] === LIVING && crowd.idOf(i) === id }
  health(escort: Escort) { const { crowd } = this.battle; return this.alive(escort) ? Math.max(0, crowd.hp[escort.i] / crowd.max[escort.i]) : 0 }
  /** How far along the road it is. */
  way({ i }: Escort) { const { crowd: { x, y }, field } = this.battle; return field.way[spotOf(x[i], y[i])] }
  /** Takes it off the field: it has arrived. */
  take(escort: Escort) {
    if (this.alive(escort)) this.battle.crowd.remove(escort.i)
    this.list = this.list.filter(o => o !== escort)
  }
  /** One step of somebody's way. */
  lead(i: number, crowd: Crowd) {
    const { field } = this.battle, own = this.list.find(o => o.i === i)
    if (!own || own.halt) { crowd.steer(i, 0, 0); return }
    const { x, y } = crowd, spot = spotOf(x[i], y[i])
    if (own.home) {
      const side = crowd.side[i] as Side, [gx, gy] = field.rallyAt(side, -1), d = hyp(gx - x[i], gy - y[i]), flow = field.rally(side, -1), c = spot * 2
      if (d < 2.4) { crowd.steer(i, 0, 0); return }
      if (d > 5 && (flow[c] || flow[c + 1])) this.go(i, crowd, flow[c] * own.pace, flow[c + 1] * own.pace)
      else this.go(i, crowd, (gx - x[i]) / d * own.pace, (gy - y[i]) / d * own.pace)
      return
    }
    const now = field.way[spot], left = own.to - now
    if (Math.abs(left) < .004) { crowd.steer(i, 0, 0); return }
    const [gx, gy] = field.at(Math.max(.01, Math.min(.99, now + Math.sign(left) * Math.min(.03, Math.abs(left) + .004))), own.aside, own.road), d = hyp(gx - x[i], gy - y[i]) || 1
    this.go(i, crowd, (gx - x[i]) / d * own.pace, (gy - y[i]) / d * own.pace)
  }
  /** Whoever has wheels must turn round before it can drive back, and turns towards what it faces as long as it stands. */
  private go(i: number, crowd: Crowd, wx: number, wy: number) { crowd.face[i] = Math.atan2(wy, wx); crowd.steer(i, wx, wy) }
}
const spotOf = (x: number, y: number) => Math.max(0, Math.min(H - 1, y | 0)) * W + Math.max(0, Math.min(W - 1, x | 0))
