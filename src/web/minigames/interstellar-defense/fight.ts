// What everybody does with himself: marching in ranks, looking for an enemy, closing in, winding up and striking.
import { ARMS, FIRST_ARM, HEIGHT, IS_AIR, IS_GIANT, IS_MELEE, IS_WHEELED, MAIN_ARM, MASS, MUZZLES, PLACE, RADIUS, SPEED, UNITS } from './content'
import { CAPACITY, DIG, ESCORT, FRONT, GUARD, HELD, HIT, HOLD, LIVING, MUSTER, MUZZLE, RAID, REBOUND, RELIEF, RISE, RUSH, SET_UP, SHIELD, STAND, STEP, SWUNG, turnTo, WALL } from './crowd'
import type { Battle, Struct } from './engine'
import { H, W } from './maps'
import type { Origin } from './shots'
import { RING, WATCH } from './sites'
import type { Weapon } from './types'
import { hyp } from './vec'
import { CHARGING, PLAINLY, REBOUNDING, VOLLEY } from './witness'

/** Steps between two looks around, for somebody who has a target and for somebody who has just lost his. */
const LOOK = 12, LOST = 4
/** On the open field everybody moves faster than in a fight, and faster still while the front line is far ahead. */
const HASTE = 1.35, RUN = 1.1
/** Pace of a troop on its way to a place, the same for everybody, so it arrives together. */
const MARCH = 5
/** Seconds a blow with the hand is still seen after it has landed. */
export const FOLLOW = .42
/** Whoever fights hand to hand sees his next enemy this far off; bearers of shields wait until he is close. */
const CHASE = 11, STALK = 17, MEET = 5.5, AWARE = 21
/** Seconds to set up a big gun, and to pack it up again. */
const SETUP = 1.5, PACK = .7
/** A run-up makes blows harder: every metre a second above a walk adds this share to the push. */
const MOMENTUM = .13

/** Some who march in step, and the spot their ranks are lined up behind. */
export interface Band { side: number; lane: number; off: number; x: number; y: number; dx: number; dy: number; heads: number; busy: number; late: number; pace: number; size: number }

/** Somebody whom the rift pulls back, see `homeward`. */
const PULLED = 2
/** Shots of a burst that still have to leave the barrel. */
interface Due { at: number; i: number; gen: number; arm: number; second: boolean; /** Part of a volley, for the books. */ salvo?: boolean }

export class Fight {
  readonly bands: (Band | null)[] = [null]
  /** Number of somebody's band, and his place in it: so far ahead and aside of its middle. */
  readonly band = new Uint16Array(CAPACITY); private readonly ahead = new Float32Array(CAPACITY); private readonly aside = new Float32Array(CAPACITY)
  /** Who has been called back to the base, 1, or is pulled back by the rift, `PULLED`; the endless watch does both. */
  readonly homeward = new Uint8Array(CAPACITY)
  private due: Due[] = []
  /** How many are fighting right now. */
  busy = 0
  readonly origin: Origin = { side: 0, duty: 0, post: 0, by: -1, x: 0, y: 0, z: 0, might: 1, force: 1, grade: 0, raze: 1 }

  /** Where `onward` and `tether` want somebody to go. Hundreds ask in every step, so the answer is always written to the same place. */
  private readonly way = new Float64Array(2)
  private go(x: number, y: number) { this.way[0] = x; this.way[1] = y }

  /** How far the own main army goes, as a share of the way: a task may hold it back, and the endless watch calls it back once somebody has got past it. */
  line: number
  constructor(private readonly battle: Battle) { this.line = battle.config.line ?? 1 }

  // ---- ranks -------------------------------------------------------------------------------
  /** Lines a new squad up: shields in front, then whoever strikes with his hands, shooters behind them, and whoever breaks easily last. */
  form(list: readonly number[], x: number, y: number) {
    const { crowd, random, field } = this.battle, walkers = list.filter(i => !IS_AIR[crowd.type[i]] && !IS_GIANT[crowd.type[i]] && RADIUS[crowd.type[i]] < 1.35)
    if (walkers.length < 2) return
    const side = crowd.side[walkers[0]], lane = crowd.lane[walkers[0]], [ax, ay] = field.ahead[side]
    let at = this.bands.indexOf(null, 1)
    if (at < 0) at = this.bands.length
    walkers.sort((a, b) => PLACE[crowd.type[a]] - PLACE[crowd.type[b]] || RADIUS[crowd.type[b]] - RADIUS[crowd.type[a]])
    const rows: number[][] = []
    for (const i of walkers) {
      const row = rows[rows.length - 1]
      if (row && row.length < 5 && PLACE[crowd.type[row[0]]] === PLACE[crowd.type[i]]) row.push(i); else rows.push([i])
    }
    let depth = 1.4
    rows.forEach((row, r) => {
      const big = Math.max(...row.map(i => RADIUS[crowd.type[i]]))
      if (r) depth -= Math.max(1.75, big * 2 + .5)
      row.forEach((i, k) => { this.band[i] = at; crowd.lane[i] = lane; this.ahead[i] = depth; this.aside[i] = (k - (row.length - 1) / 2) * Math.max(1.35, big * 2.6) + (r % 2 ? .35 : 0) })
    })
    this.bands[at] = { side, lane, off: (random() - .5) * 3.6, x, y, dx: ax, dy: ay, heads: walkers.length, busy: 0, late: 0, pace: 3, size: walkers.length }
  }
  leave(i: number) { this.band[i] = this.homeward[i] = 0 }
  /** Calls somebody back to the base. He walks home on his own and still fights whoever stands in his way, unless something pulls him. */
  recall(i: number, pulled = false) { this.band[i] = 0; this.homeward[i] = pulled ? PULLED : 1 }
  /** Whether the rift has got hold of somebody. */
  pulled(i: number) { return this.homeward[i] === PULLED }
  private march() {
    const { battle, bands, band, line } = this, { crowd, field } = battle
    for (const b of bands) if (b) b.heads = b.busy = b.late = 0
    for (let i = 0; i < crowd.top; i++) {
      const b = band[i] ? bands[band[i]] : null
      if (!b) continue
      if (crowd.alive[i] !== LIVING || crowd.duty[i] !== FRONT) { band[i] = 0; continue }
      b.heads++; if (crowd.aiming[i]) b.busy++
      b.late += Math.min(12, hyp(crowd.x[i] - b.x, crowd.y[i] - b.y))
      const speed = SPEED[crowd.type[i]]
      b.pace = b.heads === 1 ? speed : Math.min(b.pace, speed)
    }
    for (let k = 1; k < bands.length; k++) {
      const b = bands[k]
      if (!b) continue
      if (!b.heads) { bands[k] = null; continue }
      // Where there is a line to hold, no squad is left standing far beyond it or beside the road, where it came from a place: it walks back to the others.
      const c = Math.max(0, Math.min(H - 1, b.y | 0)) * W + Math.max(0, Math.min(W - 1, b.x | 0)), afield = battle.holding && !field.open[c], home = battle.holding && !b.side && field.way[c] > line + .05, flow = field.lane(home ? 1 : b.side, b.lane), s = c * 2
      // The way of the lane, or of a line a step beside it, so squads do not walk in single file.
      const ox = Math.max(0, Math.min(W - 1, b.x + flow[s + 1] * b.off | 0)), oy = Math.max(0, Math.min(H - 1, b.y - flow[s] * b.off | 0)), o = (oy * W + ox) * 2, from = flow[o] || flow[o + 1] ? o : s
      let dx = flow[from], dy = flow[from + 1]
      if (!dx && !dy) { dx = b.dx; dy = b.dy }
      b.dx += (dx - b.dx) * .08; b.dy += (dy - b.dy) * .08
      const n = hyp(b.dx, b.dy) || 1, late = b.late / b.heads
      b.dx /= n; b.dy /= n
      // It waits for the last man, and halts as soon as a good part of it is fighting.
      const lag = b.side || home ? field.way[c] - battle.front : battle.front - field.way[c], halt = b.busy >= Math.max(1, b.heads * .34) ? .05 : late > 7 ? .12 : late > 4.6 ? .6 : 1
      // Whoever has something to look after does not go farther than its line.
      if (line < 1 && !b.side && field.way[c] >= line && !home && !afield) continue
      const pace = b.pace * battle.sides[b.side].mods.speed * (HASTE + RUN * Math.max(0, Math.min(1, lag * 6 - .5))) * halt
      const nx = b.x + dx * pace * STEP, ny = b.y + dy * pace * STEP
      if (nx > 1 && ny > 1 && nx < W - 1 && ny < H - 1) { b.x = nx; b.y = ny }
    }
    while (bands.length > 1 && !bands[bands.length - 1]) bands.pop()
  }

  // ---- one step for everybody --------------------------------------------------------------
  step() {
    const { battle, way } = this, { crowd, sides: armies, ticks, time } = battle, { x, y, alive, act, type: types, side: sides, foe: foes, mark: marks } = crowd
    this.march()
    this.volleys()
    const rates = [0, 0, 1], speeds = [0, 0, 1], reaches = [0, 0, 1], salvos = [false, false, false]
    for (const own of armies) {
      const { mods, side } = own, rage = time < own.frenzyUntil ? own.frenzyBy : 0
      rates[side] = mods.haste * (1 + rage) * (time < own.pulseUntil ? 1 + own.pulseBy : 1); speeds[side] = mods.speed * (rage ? 1.25 : 1)
      reaches[side] = mods.reach + own.sightline; salvos[side] = own.salvo
    }
    const { haste, sight } = battle.sky
    let busy = 0
    for (const side of [0, 1, 2]) { rates[side] *= haste; reaches[side] *= sight }
    for (let i = 0; i < crowd.top; i++) {
      if (alive[i] !== LIVING) continue
      const type = types[i], side = sides[i], state = act[i], slowed = time < crowd.slowUntil[i], rate = rates[side] * (slowed ? 1 - crowd.slowBy[i] * .6 : 1)
      if (crowd.cool[i] > 0) crowd.cool[i] -= rate * STEP
      if (crowd.cool2[i] > 0) crowd.cool2[i] -= rate * STEP
      if (state === RUSH) { battle.cause = CHARGING; battle.skills.rushing(i); battle.cause = PLAINLY; continue }
      if (state !== STAND) { crowd.aiming[i] = 0; continue }
      if (crowd.duty[i] === ESCORT) { battle.escorts.lead(i, crowd); continue }
      if (this.homeward[i] === PULLED) { this.away(i, SPEED[type] * speeds[side] * (slowed ? 1 - crowd.slowBy[i] : 1), speeds[side]); continue }
      const unit = UNITS[type], duty = crowd.duty[i], post = crowd.post[i], air = IS_AIR[type], melee = IS_MELEE[type], bearer = crowd.guardMax[i] > 0, arm = MAIN_ARM[type][battle.drillOf(side, type)], weapon = ARMS[arm]
      const reach = melee ? weapon.range : weapon.range * reaches[side], r = RADIUS[type]
      let foe = foes[i], struct: Struct | undefined = marks[i] >= 0 ? battle.structById(marks[i]) : undefined
      if (foe >= 0 && (alive[foe] !== LIVING || crowd.gen[foe] !== crowd.foeGen[i] || crowd.hp[foe] <= 0 || act[foe] === HELD || act[foe] === DIG || crowd.z[foe] < -.5 || crowd.cloak[foe] && crowd.unseen(foe))) foe = foes[i] = -1
      if (struct && !struct.alive) struct = undefined
      if (!struct) marks[i] = -1
      // Everybody looks around a few times a second, and sooner when the last target has gone.
      if (!crowd.swing[i] && ((ticks + i) % LOOK === 0 || foe < 0 && !struct && (ticks + i) % LOST === 0)) {
        foe = crowd.nearest(side, duty, post, x[i], y[i], melee ? bearer ? AWARE : unit.klass === 'diver' || unit.klass === 'bomber' ? STALK : CHASE : reach + 5, weapon, weapon.kind !== 'lob')
        struct = undefined
        if (weapon.prey !== 'air') {
          const near = battle.nearestStruct(side, duty, post, x[i], y[i], melee ? 7 : reach + 3)
          // Troops come first, unless a building is in reach and nobody else is.
          if (near && (foe < 0 || hyp(x[foe] - x[i], y[foe] - y[i]) > (bearer ? MEET : reach) + r + RADIUS[types[foe]] && battle.gap(near, x[i], y[i]) <= reach + r)) { struct = near; foe = -1 }
        }
        foes[i] = foe; marks[i] = struct ? struct.id : -1
        if (foe >= 0) crowd.foeGen[i] = crowd.gen[foe]
        battle.skills.consider(i, foe, struct)
        if (act[i] !== STAND) continue
      }
      const speed = SPEED[type] * speeds[side] * (slowed ? 1 - crowd.slowBy[i] : 1), set = unit.skill.kind === 'siege'
      let wx = 0, wy = 0, near = 0, walled = false, watching = false
      if (foe >= 0 || struct) {
        const tx = foe >= 0 ? x[foe] : struct!.x, ty = foe >= 0 ? y[foe] : struct!.y, dx = tx - x[i], dy = ty - y[i], far = hyp(dx, dy) || .01
        const gap = foe >= 0 ? far - r - RADIUS[types[foe]] : battle.gap(struct!, x[i], y[i]) - r, goal = Math.atan2(dy, dx)
        crowd.face[i] = turnTo(crowd.face[i], goal, (IS_WHEELED[type] ? 3.4 : IS_GIANT[type] ? 2.4 : 11) * STEP)
        crowd.aimX[i] = tx; crowd.aimY[i] = ty; crowd.aimZ[i] = foe >= 0 ? crowd.z[foe] + HEIGHT[types[foe]] * .55 : 1.6
        const facing = Math.cos(goal - crowd.face[i])
        watching = bearer && foe >= 0 && gap > MEET && duty !== RAID
        if (gap <= reach) {
          near = 1; busy++
          if (unit.skill.kind === 'bomb') { battle.skills.detonate(i); continue }
          if (set) { if (!crowd.dug[i]) crowd.note(SET_UP, x[i], y[i], 0, dx / far, dy / far, r, side, -1, type, 0, i); crowd.dug[i] = Math.min(1, crowd.dug[i] + STEP / SETUP) }
          if (crowd.cool[i] <= 0 && !crowd.swing[i] && facing > (melee ? .74 : .955) && (!set || crowd.dug[i] >= 1)) this.begin(i, weapon, rate)
          if (salvos[side] && !melee) this.due.push({ at: time + (i % 7) * .05, i, gen: crowd.gen[i], arm, second: false, salvo: true })
          // Shooters keep walking until they stand where they like it, so the ranks behind get their shot as well, and give
          // ground when somebody comes too close: that keeps a stretch of open field between the lines. Whoever is after a
          // place never settles down in front of its turrets: they walk in on them while they shoot.
          const like = melee ? .35 : struct && duty === RAID ? .3 : .72 + (i * 37 % 31) / 31 * .24
          if (set) { /* stands where it stands */ }
          else if (gap > reach * like) { wx = dx / far * speed * (melee ? .55 : .5); wy = dy / far * speed * (melee ? .55 : .5) }
          else if (!melee && gap < Math.min(7, reach * .5) && duty === FRONT && !IS_GIANT[type]) { const back = speed * .5; wx = -dx / far * back; wy = -dy / far * back }
        } else if (!watching) {
          const pace = speed * (melee && gap < 7 ? 1.4 : 1)
          wx = dx / far * pace; wy = dy / far * pace
          // Nobody runs into a wall because there is somebody behind it: then the way leads on.
          if (!air) for (let d = .9; !walled && d < 3; d += .9) walled = battle.field.rock[(Math.max(0, Math.min(H - 1, y[i] + dy / far * d)) | 0) * W + (Math.max(0, Math.min(W - 1, x[i] + dx / far * d)) | 0)] > 0
        }
        const second = unit.arms[1]
        if (second && crowd.cool2[i] <= 0 && gap <= second.range * reaches[side] && (foe < 0 || second.prey !== (IS_AIR[types[foe]] ? 'ground' : 'air'))) { crowd.cool2[i] = second.every * (.9 + battle.random() * .2); this.shoot(i, FIRST_ARM[type] + 1, true) }
      } else if (time > crowd.firedAt[i] + 1.2) crowd.face[i] = turnTo(crowd.face[i], crowd.heading[i], (IS_WHEELED[type] ? 2 : 7) * STEP)
      if (crowd.swing[i]) this.follow(i, weapon, foe, struct ?? null)
      crowd.aiming[i] = near

      // Whoever is on the way to a place shoots back at the main army without stopping for it.
      const onward = foe >= 0 && post >= 0 && crowd.duty[foe] === FRONT && (duty === RAID || duty === RELIEF) && (battle.field.spots[post].x - x[i]) ** 2 + (battle.field.spots[post].y - y[i]) ** 2 > WATCH * WATCH
      if (foe < 0 && !struct || onward || walled || watching) { this.onward(i, speed, speeds[side], watching); wx = way[0]; wy = way[1] }
      else if ((duty === GUARD || duty === HOLD) && !near) {
        // Defenders do not chase anybody across the map.
        const site = battle.field.spots[post]
        if (hyp(x[i] - site.x, y[i] - site.y) > WATCH) { foes[i] = marks[i] = -1; wx = wy = 0 }
      }
      // Fliers of the main army do not drift off over the cliffs.
      if (air && duty === FRONT) { this.tether(i, wx, wy, speed); wx = way[0]; wy = way[1] }
      // A gun that has been set up has to be packed up before it can move on.
      if (set && !near && crowd.dug[i] > 0) { crowd.dug[i] = Math.max(0, crowd.dug[i] - STEP / PACK); wx = wy = 0 }
      if (crowd.swing[i] === 1 && !air) { const slow = melee ? .75 : .35; wx *= slow; wy *= slow }
      crowd.steer(i, wx, wy)
    }
    this.busy = busy
  }
  /** Turns round and looks at nobody any more. */
  private away(i: number, speed: number, haste: number) {
    const { battle: { crowd }, way } = this, type = crowd.type[i]
    crowd.foe[i] = crowd.mark[i] = -1; crowd.swing[i] = crowd.aiming[i] = 0
    this.onward(i, speed, haste, false)
    if (crowd.dug[i] > 0) { crowd.dug[i] = Math.max(0, crowd.dug[i] - STEP / PACK); this.go(0, 0) }
    crowd.face[i] = turnTo(crowd.face[i], crowd.heading[i], (IS_WHEELED[type] ? 2 : 7) * STEP)
    crowd.steer(i, way[0], way[1])
  }
  private tether(i: number, wx: number, wy: number, speed: number) {
    const { field, crowd } = this.battle, { x, y } = crowd, spot = Math.min(H - 1, y[i] | 0) * W + Math.min(W - 1, x[i] | 0)
    if (field.open[spot]) return this.go(wx, wy)
    const over = Math.abs(field.aside[spot]) - field.half[field.road[spot]]
    if (over <= 0) return this.go(wx, wy)
    const [ax, ay] = field.at(field.way[spot], 0, field.road[spot]), d = hyp(ax - x[i], ay - y[i]) || 1, push = Math.min(1.2, over * .4) * speed / d
    return this.go(wx + (ax - x[i]) * push, wy + (ay - y[i]) * push)
  }
  /** Nothing to fight: go where the duty calls. */
  private onward(i: number, speed: number, haste: number, watching: boolean) {
    const { battle } = this, { crowd, field } = battle, { rock, way, cores, lanes } = field, { x, y } = crowd, duty = crowd.duty[i], side = crowd.side[i], air = IS_AIR[crowd.type[i]]
    const spot = Math.max(0, Math.min(H - 1, y[i] | 0)) * W + Math.max(0, Math.min(W - 1, x[i] | 0)), c = spot * 2
    if (duty === FRONT) {
      const lag = side ? way[spot] - battle.front : battle.front - way[spot], pace = speed * (HASTE + RUN * Math.max(0, Math.min(1, lag * 6 - .5)))
      if (this.homeward[i]) {
        const [gx, gy] = field.rallyAt(side as 0 | 1, -1), flow = field.rally(side as 0 | 1, -1), dx = gx - x[i], dy = gy - y[i], d = hyp(dx, dy) || 1, run = speed * (HASTE + RUN)
        return !air && d > 5 && (flow[c] || flow[c + 1]) ? this.go(flow[c] * run, flow[c + 1] * run) : this.go(dx / d * run, dy / d * run)
      }
      if (air) {
        // Fliers keep to a lane as well, but nothing stands in their way.
        const goal = cores[1 - side], left = hyp(goal[0] - x[i], goal[1] - y[i]), { road: r, off } = lanes[crowd.lane[i]]
        let ax: number, ay: number
        if (!side && this.line < 1 && way[spot] > this.line - .08) [ax, ay] = field.at(this.line, off, r)
        else if (left > 28) [ax, ay] = field.at(way[spot] + (side ? -.08 : .08), off * Math.min(1, left / 40), r)
        else { const [nx, ny] = field.ahead[1 - side], wide = off * (side ? -.4 : .4); ax = goal[0] + ny * wide; ay = goal[1] - nx * wide }
        const d = hyp(ax - x[i], ay - y[i]) || 1
        return this.go((ax - x[i]) / d * pace, (ay - y[i]) / d * pace)
      }
      const band = this.band[i] ? this.bands[this.band[i]] : null
      if (band) {
        // Back to one's place in the ranks, or a step ahead with the shield when the enemy is in sight.
        const f = this.ahead[i] + (watching ? 1.6 : 0), s = this.aside[i]
        let gx = band.x + band.dx * f - band.dy * s, gy = band.y + band.dy * f + band.dx * s
        if (gx < 1 || gy < 1 || gx > W - 1 || gy > H - 1 || rock[(gy | 0) * W + (gx | 0)]) { gx = band.x; gy = band.y }
        const dx = gx - x[i], dy = gy - y[i], d = hyp(dx, dy)
        if (d < .12) return this.go(0, 0)
        // Far behind, the flow leads around whatever is in the way.
        if (crowd.walks(x[i], y[i], gx, gy)) { const v = Math.min(pace * (d > 3 ? 1.35 : 1.12), d * 3.4) / d; return this.go(dx * v, dy * v) }
      }
      const far = battle.holding && way[spot] > this.line + .05
      if (!side && this.line < 1 && way[spot] >= this.line && (field.open[spot] || far)) {
        const home = far ? field.lane(1, crowd.lane[i]) : null
        return home ? this.go(home[c] * pace, home[c + 1] * pace) : this.go(0, 0)
      }
      // Everybody follows a lane a few steps to one side of it, so the army fills the whole width instead of queueing up.
      const flow = field.lane(side, crowd.lane[i]), off = ((i * 61 % 97) / 97 - .5) * 6.4
      const s = (Math.max(0, Math.min(H - 1, (y[i] - flow[c] * off) | 0)) * W + Math.max(0, Math.min(W - 1, (x[i] + flow[c + 1] * off) | 0))) * 2
      let shut = rock[s >> 1] || !flow[s] && !flow[s + 1]
      for (let d = .9; !shut && d < 3; d += .9) shut = rock[(Math.max(0, Math.min(H - 1, y[i] + flow[s + 1] * d)) | 0) * W + (Math.max(0, Math.min(W - 1, x[i] + flow[s] * d)) | 0)] > 0 ? 1 : 0
      const from = shut ? c : s
      return this.go(flow[from] * pace, flow[from + 1] * pace)
    }
    let gx: number, gy: number, room: number, flow: Float32Array | null = null
    const post = crowd.post[i]
    if (duty === MUSTER) {
      const goal = battle.contest.goalOf(crowd.crew[i]);
      [gx, gy] = field.rallyAt(side as 0 | 1, goal); room = 2 + (i % 17) * .35; flow = field.rally(side as 0 | 1, goal)
    } else {
      // Defenders stand around the place in a wide ring, so whatever they guard stays in sight; attackers step into it, and whoever moves in walks up to the door.
      const site = field.spots[post], a = i * 2.399, ring = RING * (duty === RELIEF ? .42 : duty === RAID ? .52 + i % 5 * .08 : .68 + i * 7 % 11 * .05)
      gx = site.x + Math.cos(a) * ring; gy = site.y + Math.sin(a) * ring; room = .5
      if (hyp(site.x - x[i], site.y - y[i]) > 11) flow = field.site(post)
    }
    const dx = gx - x[i], dy = gy - y[i], d = hyp(dx, dy)
    if (d <= room) return this.go(0, 0)
    // On the road everybody keeps step, so a troop arrives together; fliers stay behind the ridges as well.
    if (flow && d > 5 && (!air || post >= 0) && (flow[c] || flow[c + 1])) { const pace = post >= 0 ? MARCH * haste : speed; return this.go(flow[c] * pace, flow[c + 1] * pace) }
    const pace = Math.min(speed, d * 3) / d
    return this.go(dx * pace, dy * pace)
  }

  // ---- striking ----------------------------------------------------------------------------
  private begin(i: number, weapon: Weapon, rate: number) {
    const { crowd, time, random } = this.battle
    crowd.swing[i] = 1; crowd.swingAt[i] = time; crowd.strikeAt[i] = time + (weapon.wind ?? .06) / Math.max(.6, rate); crowd.turn[i]++
    crowd.cool[i] = weapon.every * (.92 + random() * .16)
  }
  /** Carries an attack on: the wind-up, the blow itself, and the rest of the movement. */
  private follow(i: number, weapon: Weapon, foe: number, struct: Struct | null) {
    const { battle } = this, { crowd, time } = battle
    if (crowd.swing[i] === 1 && time >= crowd.strikeAt[i]) {
      crowd.swing[i] = 2
      if (weapon.kind === 'swing') this.sweep(i, weapon, struct)
      else if (foe >= 0 || struct) this.shoot(i, MAIN_ARM[crowd.type[i]][battle.drillOf(crowd.side[i], crowd.type[i])], false)
    } else if (crowd.swing[i] === 2 && time > crowd.strikeAt[i] + FOLLOW) crowd.swing[i] = 0
  }
  /** The first shot of an attack, and the rest of the burst after it. */
  private shoot(i: number, arm: number, second: boolean) {
    const { battle } = this, { crowd, time } = battle, w = ARMS[arm], gap = w.gap ?? .1
    this.discharge(i, arm, second, 0)
    for (let k = 1; k < (w.burst ?? 1); k++) this.due.push({ at: time + gap * k, i, gen: crowd.gen[i], arm, second })
  }
  /** Lets a body shoot some weapon a few times in a row, for whoever has a special one. */
  barrage(i: number, arm: number, count: number, gap: number) { for (let k = 0; k < count; k++) this.due.push({ at: this.battle.time + gap * k, i, gen: this.battle.crowd.gen[i], arm, second: true }) }
  private volleys() {
    if (!this.due.length) return
    const { crowd, time } = this.battle, later: Due[] = []
    for (const d of this.due) {
      if (d.at > time) later.push(d)
      else if (crowd.alive[d.i] === LIVING && crowd.gen[d.i] === d.gen && (crowd.act[d.i] === STAND || crowd.act[d.i] === RISE || crowd.act[d.i] === RUSH)) { this.battle.cause = d.salvo ? VOLLEY : PLAINLY; this.discharge(d.i, d.arm, d.second, 1) }
    }
    this.battle.cause = PLAINLY
    this.due = later
  }
  /** Fills in who shoots, from the mouth of his weapon. */
  from(i: number, second = false): Origin {
    const { battle, origin } = this, { crowd } = battle, type = crowd.type[i], side = crowd.side[i], m = MUZZLES[UNITS[type].frame], k = second ? 3 : 0, r = RADIUS[type], hand = crowd.turn[i] & 1 ? 1 : -1, fx = Math.cos(crowd.face[i]), fy = Math.sin(crowd.face[i])
    origin.side = side; origin.duty = crowd.duty[i]; origin.post = crowd.post[i]; origin.by = i; origin.might = crowd.might(i); origin.force = crowd.force(i); origin.grade = crowd.rank[i]; origin.raze = 1
    origin.x = crowd.x[i] + fx * m[k] * r - fy * m[k + 1] * r * hand; origin.y = crowd.y[i] + fy * m[k] * r + fx * m[k + 1] * r * hand; origin.z = crowd.z[i] + HEIGHT[type] * m[k + 2]
    return origin
  }
  private discharge(i: number, arm: number, second: boolean, late: number) {
    const { battle } = this, { crowd, time } = battle, w = ARMS[arm]
    let foe = crowd.foe[i], struct = crowd.mark[i] >= 0 ? battle.structById(crowd.mark[i]) ?? null : null
    if (foe >= 0 && (crowd.alive[foe] !== LIVING || crowd.gen[foe] !== crowd.foeGen[i] || crowd.hp[foe] <= 0)) foe = -1
    // Whoever a burst was meant for may be gone: the rest of it goes to whoever stands there now. Missiles look for somebody each.
    if (late && (foe < 0 && !struct || w.homing)) { foe = crowd.nearest(crowd.side[i], crowd.duty[i], crowd.post[i], crowd.aimX[i] + (battle.random() - .5) * 5, crowd.aimY[i] + (battle.random() - .5) * 5, 5, w); if (foe >= 0) struct = null }
    if (foe < 0 && !struct || foe >= 0 && w.prey === (IS_AIR[crowd.type[foe]] ? 'ground' : 'air')) return
    if (w.burst && w.burst > 2) crowd.turn[i]++
    const from = this.from(i, second), aimX = foe >= 0 ? crowd.x[foe] : struct!.x, aimY = foe >= 0 ? crowd.y[foe] : struct!.y, d = hyp(aimX - from.x, aimY - from.y) || 1
    crowd.firedAt[i] = time
    crowd.note(MUZZLE, from.x, from.y, from.z, (aimX - from.x) / d, (aimY - from.y) / d, RADIUS[crowd.type[i]], from.side, arm, crowd.type[i], Number(second), i)
    // The barrel throws light vehicles back a little.
    if ((w.push ?? 0) > 6 && w.kind === 'bolt' && !w.homing && MASS[crowd.type[i]] > 3) { crowd.kx[i] -= (aimX - from.x) / d * .9; crowd.ky[i] -= (aimY - from.y) / d * .9 }
    // Big guns look for the thickest crowd in reach, not for the first man.
    if (w.kind === 'lob' && !second && foe >= 0 && crowd.duty[i] === FRONT && UNITS[crowd.type[i]].klass === 'siege') {
      const spot = crowd.densest(from.side, from.x, from.y, w.range + 3, w.near)
      if (spot) { const [sx, sy] = crowd.ahead(1 - from.side, spot[0], spot[1], 4, hyp(spot[0] - from.x, spot[1] - from.y) / (w.speed ?? 20)); battle.shots.fire(arm, from, -1, null, sx, sy); return }
    }
    battle.shots.fire(arm, from, foe, struct)
  }

  /** A blow with the hand reaches whoever stands in its sweep, the closest first. */
  private sweep(i: number, w: Weapon, struct: Struct | null) {
    const { battle } = this, { crowd } = battle, type = crowd.type[i], side = crowd.side[i], r = RADIUS[type], face = crowd.face[i], fx = Math.cos(face), fy = Math.sin(face), hand = crowd.turn[i] & 1 ? 1 : -1, half = (w.arc ?? 1.6) / 2
    const speed = Math.max(0, crowd.vx[i] * fx + crowd.vy[i] * fy), force = crowd.force(i) * (1 + Math.min(.6, Math.max(0, speed - 3) * MOMENTUM)), might = crowd.might(i) * (crowd.cloak[i] ? battle.skills.unveil(i) : 1), reach = w.range + r + .35
    crowd.note(SWUNG, crowd.x[i] + fx * r, crowd.y[i] + fy * r, crowd.z[i] + HEIGHT[type] * .6, fx, fy, w.range + r, side, battle.shots.lookOf(w), type, hand, i)
    const met: { j: number; d: number }[] = []
    for (const j of crowd.around(side, crowd.duty[i], crowd.post[i], crowd.x[i], crowd.y[i], reach)) {
      const ox = crowd.x[j] - crowd.x[i], oy = crowd.y[j] - crowd.y[i], d = hyp(ox, oy) || .01, other = RADIUS[crowd.type[j]]
      if (IS_AIR[crowd.type[j]] && w.prey === 'ground' || crowd.z[j] > HEIGHT[type] * 1.1) continue
      if (d > other + r && Math.acos(Math.max(-1, Math.min(1, (ox * fx + oy * fy) / d))) > half + Math.asin(Math.min(1, other / d))) continue
      met.push({ j, d: d - other })
    }
    met.sort((a, b) => a.d - b.d)
    let landed = 0, stopped = false
    for (const { j } of met) {
      if (landed >= (w.hits ?? 1)) break
      const ox = crowd.x[j] - crowd.x[i], oy = crowd.y[j] - crowd.y[i], d = hyp(ox, oy) || .01
      let dx = ox / d, dy = oy / d
      // Which way somebody flies depends on how the blow is led.
      if (w.way === 'slash') { dx = dx * .55 - dy * hand * .8; dy = dy * .55 + ox / d * hand * .8 }
      else if (w.way === 'shove' || w.way === 'thrust') { dx = dx * .3 + fx * .7; dy = dy * .3 + fy * .7 }
      else if (w.way === 'scoop') { dx = dx * .8 - dy * hand * .45; dy = dy * .8 + ox / d * hand * .45 }
      const n = hyp(dx, dy) || 1, blocked = crowd.guardMax[j] > 0 && crowd.covers(j, ox / d, oy / d)
      const what = crowd.harm(j, w.damage * might * (landed ? .8 : 1), w, side, i, dx / n, dy / n, force * (landed ? .85 : 1), crowd.x[j] - ox / d * RADIUS[crowd.type[j]], crowd.y[j] - oy / d * RADIUS[crowd.type[j]], crowd.z[j] + HEIGHT[crowd.type[j]] * .55, blocked ? 1 : 2)
      landed++
      if (what === SHIELD && w.way !== 'shove') {
        // The blow rebounds off a shield, all the more when it is locked with its neighbours.
        stopped = true
        battle.cause = REBOUNDING; battle.author = crowd.idOf(j)
        crowd.shove(i, -ox / d, -oy / d, MASS[type] * (crowd.locked[j] ? 3.4 : 2.3))
        battle.cause = PLAINLY; battle.author = 0
        crowd.note(REBOUND, crowd.x[j] - ox / d * .6, crowd.y[j] - oy / d * .6, 1.2, -ox / d, -oy / d, 1, crowd.side[j], -1, crowd.type[j], 0, j)
        break
      }
    }
    if (!landed && struct && battle.gap(struct, crowd.x[i], crowd.y[i]) < reach + .4) {
      const d = hyp(struct.x - crowd.x[i], struct.y - crowd.y[i]) || 1, dx = (struct.x - crowd.x[i]) / d, dy = (struct.y - crowd.y[i]) / d
      battle.batter(struct, w.damage * might * (w.vs?.building ?? 1) * Math.max(1, (w.hits ?? 1) * .55), side, type)
      crowd.note(HIT, struct.x - dx * struct.r * .92, struct.y - dy * struct.r * .92, HEIGHT[type] * .55, dx, dy, 1.4, side, battle.shots.lookOf(w), -1, WALL, -1)
      landed++
    }
    battle.skills.struck(i, landed, stopped)
  }
}
