// The camera of the title screen and of battles one only watches. It looks for what is worth seeing right now, shows it for a few
// seconds in one calm movement and then goes on to something else. Every shot is a function of time that yields an `Eye`.
import { UNITS } from '../../src/web/minigames/star-claw/content'
import { FLY, FRONT } from '../../src/web/minigames/star-claw/crowd'
import type { Battle, Fx } from '../../src/web/minigames/star-claw/engine'
import { position, tallOf, turned, type Eye } from '../../src/web/minigames/star-claw/lens'
import { H, W } from '../../src/web/minigames/star-claw/maps'
import type { Side } from '../../src/web/minigames/star-claw/types'

export type ShotKind = 'march' | 'fleet' | 'ride' | 'line' | 'giant' | 'place' | 'field' | 'clash'
interface Shot { kind: ShotKind; seconds: number; at: (t: number, dt: number, mixing: number) => Eye | null }
const FOV = 46 * Math.PI / 180
const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Starts and ends in motion, never with a jerk. */
const glide = (t: number) => t + Math.sin(t * Math.PI * 2) * -.045
const facing = (dx: number, dy: number) => Math.atan2(dx, -dy)
/** How wide and how tall everybody is drawn, near enough. */
const BULK = Float32Array.from(UNITS, ({ r }) => .65 + r * 1.1), TOP = Float32Array.from(UNITS, ({ r, armor }) => armor === 'air' ? FLY + 1 + r * .8 : 2 + r * 1.4)
/** Whoever takes up so much of the picture's width stands in the way, unless he stays below this line; the middle is 0, the lower edge -1. */
const LOOMS = .28, LINE = -.42, COLUMNS = 24
/** An eye from where the camera hovers and the spot it looks at. */
function from(x: number, high: number, y: number, tx: number, th: number, ty: number, roll = 0, fov = FOV): Eye {
  const dx = tx - x, dy = ty - y, flat = Math.hypot(dx, dy) || .01, far = Math.hypot(flat, high - th)
  return { x: tx, y: ty, high: th, span: 2 * far * Math.tan(fov / 2), pitch: Math.atan2(high - th, flat), yaw: facing(dx, dy), roll, fov }
}

export class Director {
  private shot: Shot | null = null; private clock = 0; private readonly told: ShotKind[] = []
  /** What is being shown. */
  get kind() { return this.shot?.kind ?? null }
  private lift = 0
  /** Follows slowly, so a target that jumps does not shake the picture. */
  private aim: { x: number; y: number; high: number } | null = null
  constructor(private readonly battle: Battle, private plan: readonly ShotKind[] = [], readonly calm = false) {}
  /** Where something blinding goes off, and until when. */
  private glare: { x: number; y: number; until: number }[] = []
  /** Call with what happened: a pillar of light right in front of the camera would burn out the picture. */
  hear(events: readonly Fx[]) { const now = this.battle.time; this.glare = this.glare.filter(o => o.until > now); for (const { k, x, y } of events) if (k === 'cast' || k === 'strike' || k === 'omen' || k === 'resort') this.glare.push({ x, y, until: now + 2.6 }) }
  private blinded(eye: Eye) { if (!this.glare.length) return false; const [x, , y] = position(eye); return this.glare.some(o => Math.hypot(o.x - x, o.y - y) < 13) }
  /** Drops the present shot. */
  cut() { this.shot = null }

  /** Plug this into `pilot.guide`. */
  readonly look = (seconds: number, aspect: number, mixing: number): Eye => {
    const dt = Math.min(seconds, .1)
    this.clock += dt
    let eye = this.shot && this.clock < this.shot.seconds ? this.shot.at(clamp(this.clock / this.shot.seconds), dt, mixing) : null
    if (eye && this.blinded(eye)) eye = null
    for (let tries = 0; !eye && tries < 6; tries++) { this.next(); eye = this.shot!.at(0, 0, mixing); if (eye && tries < 4 && this.blinded(eye)) eye = null }
    return this.clear(eye ?? this.wide(0), dt, aspect)
  }
  private next() {
    const [planned, ...rest] = this.plan
    this.plan = rest; this.clock = 0; this.aim = null; this.lift = -1
    const wish: readonly ShotKind[] = planned ? [planned] : (['line', 'fleet', 'clash', 'giant', 'place', 'march', 'ride', 'field'] as ShotKind[]).filter(kind => !this.told.includes(kind))
    for (const kind of [...wish, 'clash', 'field'] as ShotKind[]) {
      const shot = this.make(kind)
      if (!shot) continue
      this.shot = shot; this.told.push(kind); if (this.told.length > 4) this.told.shift()
      return
    }
  }
  private make(kind: ShotKind): Shot | null {
    switch (kind) {
      case 'march': return this.march()
      case 'fleet': return this.hero(kind, i => UNITS[this.battle.crowd.type[i]].armor === 'air')
      case 'giant': return this.hero(kind, i => UNITS[this.battle.crowd.type[i]].giant === true || UNITS[this.battle.crowd.type[i]].r > .7)
      case 'ride': return this.ride()
      case 'line': return this.line()
      case 'clash': return this.clash()
      case 'place': return this.place()
      default: return { kind: 'field', seconds: 9, at: t => this.wide(t) }
    }
  }

  // ---- finding things ----------------------------------------------------------------------------
  /** The middle of the thickest fighting, which way it runs, and how wide it is. */
  heat(): { x: number; y: number; dx: number; dy: number; n: number; road: number } {
    const { battle } = this, { crowd, field } = battle, cells = new Map<number, [number, number, number]>()
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.aiming[i] && crowd.side[i] < 2 && crowd.duty[i] === FRONT) {
      const key = (crowd.y[i] / 12 | 0) * 64 + (crowd.x[i] / 12 | 0), cell = cells.get(key) ?? [0, 0, 0], worth = Math.sqrt(UNITS[crowd.type[i]].power)
      cell[0] += crowd.x[i] * worth; cell[1] += crowd.y[i] * worth; cell[2] += worth; cells.set(key, cell)
    }
    const best = [...cells.values()].sort((a, b) => b[2] - a[2])[0], [x, y] = best && best[2] > 6 ? [best[0] / best[2], best[1] / best[2]] : field.at(clamp(battle.front, .12, .88))
    const cell = clamp(y | 0, 0, H - 1) * W + clamp(x | 0, 0, W - 1), road = field.road[cell], way = field.way[cell], [ax, ay] = field.at(way - .05, 0, road), [bx, by] = field.at(way + .05, 0, road), d = Math.hypot(bx - ax, by - ay) || 1
    return { x, y, dx: (bx - ax) / d, dy: (by - ay) / d, n: best?.[2] ?? 0, road }
  }
  /** Heads close to a spot: a picture needs somebody in its foreground. */
  private crowd(x: number, y: number, r = 7) { const { crowd } = this.battle; let n = 0; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && (crowd.x[i] - x) ** 2 + (crowd.y[i] - y) ** 2 < r * r) n++; return n }
  private follow(x: number, y: number, high: number, dt: number, seconds: number) {
    const { aim } = this
    if (!aim) return this.aim = { x, y, high }
    const k = 1 - Math.exp(-dt / seconds)
    aim.x += (x - aim.x) * k; aim.y += (y - aim.y) * k; aim.high += (high - aim.high) * k
    return aim
  }
  private body(i: number, mixing: number): [number, number, number] {
    const { crowd } = this.battle, def = UNITS[crowd.type[i]]
    return [crowd.px[i] + (crowd.x[i] - crowd.px[i]) * mixing, crowd.py[i] + (crowd.y[i] - crowd.py[i]) * mixing, def.armor === 'air' ? FLY : def.r * 1.3]
  }

  // ---- shots -------------------------------------------------------------------------------------
  /** Low over a column on its way to the front. */
  private march(): Shot | null {
    const { battle } = this, { field, crowd } = battle, side: Side = battle.sides[0].count >= battle.sides[1].count ? 0 : 1, on = side ? -1 : 1, { road } = this.heat()
    let near = 0
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side && crowd.duty[i] === FRONT) { const c = (crowd.y[i] | 0) * W + (crowd.x[i] | 0), back = (battle.front - field.way[c]) * on; if (field.road[c] === road && back > .03 && back < .22) near++ }
    if (near < 40) return null
    const start = clamp(battle.front - on * .2, .1, .9), end = clamp(battle.front - on * .035, .1, .9), off = field.half[road] * .3
    return { kind: 'march', seconds: 9.5, at: t => {
      const s = glide(t), way = mix(start, end, s), [x, y] = field.at(way, off * (1 - s * 1.4), road), [tx, ty] = field.at(clamp(way + on * .085, .04, .96), 0, road)
      return from(x, mix(6.4, 8.6, s), y, tx, .8, ty, Math.sin(t * Math.PI) * .03 * on)
    } }
  }
  /** One of the mighty, circled slowly from close by. */
  private hero(kind: 'fleet' | 'giant', fits: (i: number) => boolean): Shot | null {
    const { crowd, field, front } = this.battle
    let star = -1, most = 0
    for (let i = 0; i < crowd.top; i++) {
      if (!crowd.alive[i] || crowd.side[i] > 1 || crowd.duty[i] !== FRONT || !fits(i)) continue
      const away = Math.abs(field.way[(crowd.y[i] | 0) * W + (crowd.x[i] | 0)] - front), worth = UNITS[crowd.type[i]].power ** .8 * (1 + crowd.rank[i] * .3) * (away < .12 ? 2 : 1) * (crowd.aiming[i] ? 1.5 : 1) * (crowd.hp[i] / crowd.max[i])
      if (worth > most) { most = worth; star = i }
    }
    if (star < 0) return null
    const gen = crowd.gen[star], def = UNITS[crowd.type[star]], air = def.armor === 'air', a = crowd.heading[star], yaw = facing(Math.cos(a), Math.sin(a)) + (star & 1 ? .95 : -.95), turn = star & 1 ? -.62 : .62, far = clamp(def.r * 7 + 7, 9.5, 17)
    return { kind, seconds: 7.5, at: (t, dt, mixing) => {
      // Whoever falls is mourned for a moment, then the next shot comes.
      const there = crowd.alive[star] === 1 && crowd.gen[star] === gen
      if (!there && !this.aim) return null
      const [x, y, high] = there ? this.body(star, mixing) : [this.aim!.x, this.aim!.y, this.aim!.high], aim = this.follow(x, y, high, dt, .45), s = glide(t), at = yaw + turn * s, up = air ? mix(1.2, 3.4, s) : mix(3.2, 5.6, s), back = far * mix(1.1, .92, s)
      return from(aim.x - Math.sin(at) * back, aim.high + up, aim.y + Math.cos(at) * back, aim.x, aim.high * (air ? .86 : 1), aim.y)
    } }
  }
  /** Behind somebody who walks into the fight. */
  private ride(): Shot | null {
    const { crowd, field, front } = this.battle
    let star = -1, most = 0
    for (let i = 0; i < crowd.top; i++) {
      if (!crowd.alive[i] || crowd.side[i] > 1 || crowd.duty[i] !== FRONT || crowd.aiming[i]) continue
      const back = (front - field.way[(crowd.y[i] | 0) * W + (crowd.x[i] | 0)]) * (crowd.side[i] ? -1 : 1), { r, power } = UNITS[crowd.type[i]]
      if (back < .05 || back > .13 || r < .4) continue
      const worth = power ** .5 * (1 + (i % 7) * .05)
      if (worth > most) { most = worth; star = i }
    }
    if (star < 0) return null
    const gen = crowd.gen[star], a = crowd.heading[star]
    let yaw = facing(Math.cos(a), Math.sin(a))
    return { kind: 'ride', seconds: 8, at: (t, dt, mixing) => {
      const there = crowd.alive[star] === 1 && crowd.gen[star] === gen
      if (!there && !this.aim) return null
      const [x, y, high] = there ? this.body(star, mixing) : [this.aim!.x, this.aim!.y, this.aim!.high], aim = this.follow(x, y, high, dt, .4)
      if (there) { const h = crowd.heading[star]; yaw += turned(yaw, facing(Math.cos(h), Math.sin(h))) * (1 - Math.exp(-dt / 2.4)) }
      const back = mix(10, 13, t), side = Math.sin(yaw + 1.57) * 2.4, along = -Math.cos(yaw + 1.57) * 2.4
      return from(aim.x - Math.sin(yaw) * back + side, aim.high + mix(4, 6.4, t), aim.y + Math.cos(yaw) * back + along, aim.x + Math.sin(yaw) * 7, .8, aim.y - Math.cos(yaw) * 7)
    } }
  }
  /** Sideways along the line of battle, with the shots flying across the picture. */
  private line(): Shot | null {
    const heat = this.heat(), { field } = this.battle
    // Behind whichever army stands closer together.
    if (this.crowd(heat.x + heat.dx * 9, heat.y + heat.dy * 9) > this.crowd(heat.x - heat.dx * 9, heat.y - heat.dy * 9)) { heat.dx = -heat.dx; heat.dy = -heat.dy }
    const half = field.half[heat.road] ?? 14, wide = Math.min(15, half * .8), hand = Math.sin(this.battle.ticks) > 0 ? 1 : -1
    if (heat.n < 10) return null
    return { kind: 'line', seconds: 9, at: (t, dt) => {
      const now = this.heat(), aim = this.follow(now.x, now.y, 1, dt, 3.2), s = glide(t), off = mix(-wide, wide, s) * hand * .7, nx = -heat.dy, ny = heat.dx, back = 15
      const x = aim.x + nx * off - heat.dx * back, y = aim.y + ny * off - heat.dy * back
      return from(x, mix(8.2, 6.4, s), y, aim.x + nx * off * .25 + heat.dx * 5, 1, aim.y + ny * off * .25 + heat.dy * 5, hand * .025)
    } }
  }
  /** From the flank into the thick of it, coming closer. */
  private clash(): Shot | null {
    const heat = this.heat(), road = facing(heat.dx, heat.dy), [{ yaw, hand }] = [1.15, -1.15, .75, -.75, 1.6, -1.6, 2.3, -2.3].map(off => { const yaw = road + off, seen = (back: number) => this.crowd(heat.x - Math.sin(yaw - off * .2) * back, heat.y + Math.cos(yaw - off * .2) * back); return { yaw, hand: Math.sign(off), n: Math.min(60, seen(7)) + Math.min(60, seen(14)) } }).sort((a, b) => b.n - a.n)
    if (!yaw && heat.n < 4) return null
    return { kind: 'clash', seconds: 8.5, at: (t, dt) => {
      const now = this.heat(), aim = this.follow(now.x, now.y, .8, dt, 2.6), s = glide(t), at = yaw - hand * .5 * s, back = mix(27, 16, s)
      return from(aim.x - Math.sin(at) * back, mix(14, 8, s), aim.y + Math.cos(at) * back, aim.x, .8, aim.y)
    } }
  }
  /** A place that is being fought over, or one that somebody has built up well. */
  private place(): Shot | null {
    const { contest, time } = this.battle, site = [...contest.sites].map(o => ({ o, worth: (time - o.hotAt < 4 ? 4 : 0) + o.press[0] * .05 + o.press[1] * .05 + (o.owner < 2 ? 1 + o.level + o.turrets.length * .3 : 0) })).sort((a, b) => b.worth - a.worth)[0]
    if (!site || site.worth < 2) return null
    const { x, y } = site.o, start = (site.o.index * 1.7) % 6.28
    return { kind: 'place', seconds: 7, at: t => { const a = start + glide(t) * .8, back = mix(21, 17, t); return from(x - Math.sin(a) * back, mix(10, 7.5, t), y + Math.cos(a) * back, x, 1.6, y) } }
  }
  /** Up and back, until the whole battle lies below. */
  private wide(t: number): Eye {
    const { x, y } = this.aim ?? (() => { const heat = this.heat(); return this.aim = { x: heat.x, y: heat.y, high: 0 } })(), s = t * t * (3 - 2 * t), cx = mix(x, W / 2, s * .75), cy = mix(y, H / 2, s * .75), yaw = .5 - s * .34, back = mix(24, 66, s)
    return from(cx - Math.sin(yaw) * back, mix(17, 52, s), cy + Math.cos(yaw) * back, cx, 0, cy)
  }

  /** How far to rise until those right in front of the camera hide no more than a third of what lies behind them. */
  private throng(eye: Eye, x: number, high: number, y: number, aspect: number): number {
    const { crowd } = this.battle, flat = Math.hypot(eye.x - x, eye.y - y) || 1, ax = (eye.x - x) / flat, ay = (eye.y - y) / flat, tall = Math.tan(eye.fov / 2), wide = tall * aspect, near: number[] = []
    for (let i = 0; i < crowd.top; i++) {
      if (!crowd.alive[i]) continue
      const dx = crowd.x[i] - x, dy = crowd.y[i] - y, ahead = dx * ax + dy * ay, bulk = BULK[crowd.type[i]]
      if (ahead > .3 && ahead * wide * LOOMS < bulk && Math.abs(dy * ax - dx * ay) < ahead * wide + bulk) near.push(i, ahead, dy * ax - dx * ay)
    }
    for (let up = 0; near.length && up < 7; up += .5) {
      const tip = Math.atan2(high + up - eye.high, flat), sin = Math.sin(tip), cos = Math.cos(tip)
      let hidden = 0
      for (let k = 0; k < near.length; k += 3) {
        const type = crowd.type[near[k]], ahead = near[k + 1], below = high + up - TOP[type], deep = ahead * cos + below * sin, share = BULK[type] / (deep * wide)
        if (deep < .3 || share < LOOMS || (ahead * sin - below * cos) / (deep * tall) < LINE) continue
        const at = near[k + 2] / (deep * wide), a = Math.max(0, Math.round((at - share + 1) / 2 * COLUMNS)), b = Math.min(COLUMNS, Math.round((at + share + 1) / 2 * COLUMNS))
        for (let c = a; c < b; c++) hidden |= 1 << c
      }
      let n = 0
      for (; hidden; hidden &= hidden - 1) n++
      if (n <= COLUMNS / 3) return up
    }
    return near.length ? 7 : 0
  }
  /** No building between the camera and what it looks at, and no cliff around it: then it rises. */
  private clear(eye: Eye, dt: number, aspect: number): Eye {
    const [x, high, y] = position(eye), dx = x - eye.x, dy = y - eye.y, long = Math.hypot(dx, dy) || 1, { structs, contest, field } = this.battle
    let need = 0
    const block = (sx: number, sy: number, r: number, tall: number) => {
      const at = ((sx - eye.x) * dx + (sy - eye.y) * dy) / long ** 2, aside = Math.abs((sx - eye.x) * dy - (sy - eye.y) * dx) / long
      if (at < .18 || at > 1 + (r + 3) / long || aside > r + 2.4) return
      need = Math.max(need, (tall + 1.4 - eye.high) / clamp(at, .35, 1) + eye.high - high)
    }
    for (const s of structs) if (s.alive) block(s.x, s.y, s.r, tallOf(s) * 1.15)
    for (const s of contest.sites) block(s.x, s.y, 3.4, 6.4 + s.level)
    // Rocks and trees stand off the road; over them the camera keeps its distance.
    const cx = clamp(x | 0, 0, W - 1), cy = clamp(y | 0, 0, H - 1)
    if (x < 1 || y < 1 || x > W - 1 || y > H - 1 || field.rock[cy * W + cx]) need = Math.max(need, 11 - high)
    need = Math.max(need, this.throng(eye, x, high, y, aspect))
    // It gives way soon and comes back slowly, so nobody who passes makes it bob.
    this.lift = this.lift < 0 ? need : this.lift + (need - this.lift) * (1 - Math.exp(-dt / (need > this.lift ? .9 : 2.4)))
    if (this.lift < .05) return eye
    const up = high + this.lift - eye.high
    return { ...eye, pitch: Math.atan2(up, long), span: 2 * Math.hypot(up, long) * Math.tan(eye.fov / 2) }
  }
}
