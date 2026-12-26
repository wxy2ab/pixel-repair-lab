// The one thing each kind of unit can do that nobody else can, and that its camp drills it in: leaps, charges, throws,
// shields that lock together. `consider` decides when somebody uses it, the rest carries it out.
import { GEAR_HP, HEIGHT, IS_AIR, IS_GIANT, likeOf, MASS, RADIUS, SKILL_ARM, SPARK, SPEED, unitIndex, UNITS } from './content'
import { CAPACITY, CLOAKED, DIG, DIVED, DOWN, FALLEN, FLY, FRONT, GRABBED, GRAVITY, HELD, HOOKED, HURLED, LEAP, LEAPT, LIVING, MENDED, PILLAR, PRICKED, PULSE, QUAKE, REBOUND, REVEALED, RUSH, RUSHED, SHIELD, SLAM, SPLIT, STAGGER, STAND, STASIS, STEP, STUN, SURFACED, turnTo, WAVE } from './crowd'
import type { Battle, Struct } from './engine'
import { H, W } from './maps'
import type { Owner, Side, SkillDef } from './types'
import { hyp } from './vec'
import { BURSTING, HURLING, PLAINLY, SPIKES, STOMPING, SURFACING } from './witness'

const VENOMOUS = unitIndex.get('stinger') ?? -1, LARVA = unitIndex.get('larva') ?? -1, BROOD = unitIndex.get('brood') ?? -1, SHARD = unitIndex.get('shard') ?? -1, SPLITTER = unitIndex.get('splitter') ?? -1
/** Speed under the ground, in metres a second. */
const BORE = 8.5
/** What a bomber does when somebody else sets it off, compared with doing it itself. */
const BURST = .55
/** Seconds between lifting a foot and bringing it down, and between grabbing somebody and letting go of him. */
export const STOMP = .55, CARRY = .8
/** Speed of a charge, and of a tank with its boosters on. */
const CHARGE = 11.5, BOOST = 9.5
/** From this weight on pillars do not throw a body, they lift its wheels off the ground: for so many seconds by rank, giants for less,
 * and that hurts so much more than being thrown. A tank has the thinnest belly of all. */
const BULKY = 7, STUCK = [2, 2.4, 2.9, 3.5] as const, BELLY = 4, HULL = 14
/** Seconds until a hijacker's hook has hold of somebody, how far away he may be by then, and the share of his health a hijacker may
 * lose meanwhile before the line breaks. */
const HOOKING = .9, SLACK = 3, SCRATCH = .1
/** Heaviest body a stag can throw, by rank. */
const LIFTS = [2.6, 3.4, 9, 15] as const
/** Three blasts of one stomp: how late, and how wide compared with the plain one. */
const RINGS = [[0, 1], [.2, 1.3], [.42, 1.65]] as const

/** What somebody has begun and will finish in a moment: a stomp and each of its rings, a throw and the landing of whoever was thrown, a wave, a brood,
 * pillars one by one and what they lift, the hook of a hijacker, spikes. All of it in plain numbers, so a battle can be put away right in the middle of it. */
type Chore = 'stomp' | 'ring' | 'hurl' | 'drop' | 'tide' | 'hatch' | 'pillar' | 'bar' | 'lift' | 'link' | 'spikes'
interface Later { at: number; i: number; gen: number; k: Chore; n: readonly number[] }

export class Skills {
  private later: Later[] = []
  /** Nobody is run over twice by the same vehicle. */
  private readonly spared = new Float32Array(CAPACITY).fill(-99)
  private readonly second = new Float32Array(CAPACITY).fill(-99)
  /** Whoever is thrown as a stone: who threw him, plus one. */
  private readonly stone = new Int32Array(CAPACITY)
  /** Direction of a charge. */
  private readonly way = new Float32Array(CAPACITY)
  constructor(private readonly battle: Battle) {}

  private rank(i: number) { return this.battle.drillOf(this.battle.crowd.side[i], this.battle.crowd.type[i]) }
  private rest(i: number, skill: SkillDef, rank: number) { const { crowd, time, random, witness } = this.battle; crowd.readyAt[i] = time + skill.cool![rank] * (.88 + random() * .24); crowd.skillAt[i] = time; witness?.skill(i, rank) }
  private wait(i: number, seconds: number, k: Chore, ...n: number[]) { this.later.push({ at: this.battle.time + seconds, i, gen: this.battle.crowd.gen[i], k, n }) }
  /** The moment has come. */
  private finish({ i, k, n }: Later) {
    const { battle } = this, { crowd, shots, fields } = battle, type = crowd.type[i], { skill } = UNITS[type]
    switch (k) {
      case 'stomp': this.stomp(i, skill, n[0]); return
      case 'ring': {
        const [x, y, side, ring, rank] = n, area = skill.area![rank] * RINGS[ring][1], part = ring ? .55 : 1
        crowd.note(QUAKE, x, y, 0, 0, 0, area, side, -1, type, rank, i)
        battle.cause = STOMPING
        shots.quake(side, x, y, area, skill.damage![rank] * crowd.might(i) * part, skill.push![rank] * crowd.force(i), skill.lift!, null, i, crowd.duty[i], crowd.post[i])
        battle.cause = PLAINLY
        return
      }
      case 'hurl': this.hurl(i, n[0]); return
      case 'drop': {
        // Whoever was thrown as a stone comes down; whoever threw him may be gone by now.
        if (!this.stone[i]) return
        this.stone[i] = 0
        const [side, by, thrower, rank] = n, { skill: throws } = UNITS[thrower], area = throws.area![rank], might = crowd.alive[by] ? crowd.might(by) : 1
        crowd.note(QUAKE, crowd.x[i], crowd.y[i], 0, 0, 0, area, side, -1, crowd.type[by], rank, i)
        battle.cause = HURLING
        shots.quake(side, crowd.x[i], crowd.y[i], area, throws.damage![rank] * might, throws.push![rank] * (rank > 2 ? .85 : .55), .5, null, by)
        battle.cause = PLAINLY
        return
      }
      case 'tide': {
        const [side, duty, post, x, y, dx, dy, half, left, damage, push, lift, mend] = n
        fields.roll({ look: 'light', side, duty, post, by: i, x, y, dx, dy, speed: 12, half, left, damage, push, lift, mend })
        return
      }
      case 'hatch': {
        const [heads, side, r1, rank] = n, list: number[] = []
        for (let q = 0; q < heads; q++) {
          // Many mothers may hatch in the same moment. In a watch their brood keeps to the room there is on the field; the old levels stay as they were tuned.
          if (battle.config.endless && battle.sides[side as Side].count >= battle.sides[side as Side].most) break
          const a = crowd.face[i] + (q - (heads - 1) / 2) * .7, j = crowd.spawn(LARVA, side as Owner, crowd.x[i] + Math.cos(a) * r1, crowd.y[i] + Math.sin(a) * r1, crowd.duty[i], crowd.post[i], crowd.crew[i], crowd.special[i], crowd.rank[i])
          if (j < 0) break
          crowd.leash[j] = battle.time + skill.seconds![rank] * (.85 + battle.random() * .3); crowd.kx[j] = Math.cos(a) * 3; crowd.ky[j] = Math.sin(a) * 3; crowd.readyAt[j] = 0
          list.push(j)
        }
        battle.witness?.group('brood', side as Owner, list, i, 'larva')
        return
      }
      case 'pillar': {
        const [px, py, rank, side, might, force, duty, post] = n
        if (battle.field.shore(px, py) > .1 || crowd.wall[Math.max(0, Math.min(H - 1, py | 0)) * W + Math.max(0, Math.min(W - 1, px | 0))]) return
        fields.erect(side, px, py, skill.seconds![rank])
        crowd.note(PILLAR, px, py, 0, 0, 0, 1.3, side, -1, type, 0, i)
        shots.quake(side, px, py, 1.35, skill.damage![rank] * might, skill.push![rank] * force, .85, null, i, duty, post)
        return
      }
      case 'bar': {
        const [q, bars, from, x, y, r, side, rank] = n, a = from + q / bars * Math.PI * 2, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r
        if (battle.field.shore(px, py) > .1) return
        fields.erect(side, px, py, STUCK[rank] + .5)
        crowd.note(PILLAR, px, py, 0, 0, 0, 1.1, side, -1, type, 0, i)
        return
      }
      case 'lift': {
        const [foe, gen, side, x, y, r, rank, kind, from] = n
        if (crowd.alive[foe] !== LIVING || crowd.gen[foe] !== gen || crowd.side[foe] === side || hyp(crowd.x[foe] - x, crowd.y[foe] - y) > r + 1) return
        battle.witness?.caged(i, foe)
        crowd.strike(foe, skill.damage![rank] * (UNITS[kind].klass === 'armour' ? HULL : BELLY) * crowd.might(i), 0, 0, side, i, Math.cos(from), Math.sin(from))
        if (crowd.alive[foe] === LIVING && crowd.act[foe] === STAND) { crowd.vx[foe] = crowd.vy[foe] = 0; crowd.enter(foe, STUN, STUCK[rank] * (IS_GIANT[kind] ? .6 : 1)) }
        return
      }
      case 'link': this.link(i, n[0], n[1], n[2], n[3], skill, n[4]); return
      case 'spikes': {
        const [rank] = n
        battle.cause = SPIKES
        shots.quake(crowd.side[i], crowd.x[i], crowd.y[i], skill.area![rank], skill.damage![rank] * crowd.might(i), skill.push![rank] * 1.1, .4, null, i, crowd.duty[i], crowd.post[i])
        battle.cause = PLAINLY
      }
    }
  }
  private heads(i: number, x: number, y: number, r: number) { const { crowd } = this.battle; let n = 0; for (const j of crowd.around(crowd.side[i], crowd.duty[i], crowd.post[i], x, y, r)) if (!IS_AIR[crowd.type[j]]) n += MASS[crowd.type[j]] > 4 ? 2 : 1; return n }

  /** Whoever has just looked around thinks about his skill. */
  consider(i: number, foe: number, struct: Struct | undefined) {
    const { battle } = this, { crowd, time, fight, shots } = battle, type = crowd.type[i], { skill } = UNITS[type]
    if (skill.kind === 'none' || time < crowd.readyAt[i] || crowd.swing[i] === 1) return
    const rank = this.rank(i), side = crowd.side[i], duty = crowd.duty[i], post = crowd.post[i], x = crowd.x[i], y = crowd.y[i], might = crowd.might(i), force = crowd.force(i)
    if (rank < (skill.from ?? 0)) return
    const tx = foe >= 0 ? crowd.x[foe] : struct?.x ?? x, ty = foe >= 0 ? crowd.y[foe] : struct?.y ?? y, d = hyp(tx - x, ty - y), reach = skill.reach?.[rank] ?? 0, area = skill.area?.[rank] ?? 0, flying = foe >= 0 && (!!IS_AIR[crowd.type[foe]] || crowd.z[foe] > 1), r1 = RADIUS[type] + .5
    switch (skill.kind) {
      case 'grenade': case 'vortex': {
        if (flying || foe < 0 && !struct || d > reach || d < 4 || foe >= 0 && this.heads(i, tx, ty, area + .4) < (skill.kind === 'vortex' ? 5 : 3)) return
        const from = fight.from(i), arm = SKILL_ARM[type][rank], n = skill.kind === 'vortex' ? 1 : skill.count![rank], ax = -(ty - y) / (d || 1), ay = (tx - x) / (d || 1)
        for (let k = 0; k < n; k++) { const off = (k - (n - 1) / 2) * 2; shots.fire(arm, from, -1, null, tx + ax * off, ty + ay * off) }
        this.rest(i, skill, rank); crowd.firedAt[i] = time
        return
      }
      case 'bulwark': {
        if (rank < 3 || !skill.cool?.[rank] || this.heads(i, x, y, 2.1) < 3) return
        this.rest(i, skill, rank)
        crowd.note(PULSE, x, y, 0, 0, 0, area, side, -1, type, 0, i)
        shots.quake(side, x, y, area, skill.damage![rank] * might, skill.push![rank] * force, skill.lift!, null, i, duty, post)
        return
      }
      case 'slam': {
        if (IS_GIANT[type]) {
          if (this.heads(i, x, y, area * .72) < 3) return
          this.rest(i, skill, rank)
          this.wait(i, STOMP, 'stomp', rank)
          return
        }
        if (flying || foe < 0 || d < 3.4 || d > reach || !crowd.sees(x, y, tx, ty) || this.heads(i, tx, ty, area) < 2) return
        this.rest(i, skill, rank); this.jump(i, tx, ty, 1.35)
        return
      }
      case 'leap': {
        // Goes for a shooter behind the front row, if there is one.
        const prey = this.softest(i, reach)
        if (prey < 0) return
        this.rest(i, skill, rank); crowd.foe[i] = prey; crowd.foeGen[i] = crowd.gen[prey]
        this.jump(i, crowd.x[prey] + crowd.vx[prey] * .3, crowd.y[prey] + crowd.vy[prey] * .3, 1.1)
        return
      }
      case 'ram': case 'plough': {
        if (!skill.cool?.[rank] || flying || foe < 0 && !struct || d < 4.2 || d > reach || !crowd.sees(x, y, tx, ty) || foe >= 0 && this.heads(i, tx, ty, 2.6) < 2) return
        if (skill.kind === 'plough' && Math.cos(Math.atan2(ty - y, tx - x) - crowd.heading[i]) < .8) return
        this.rest(i, skill, rank); this.way[i] = Math.atan2(ty - y, tx - x); crowd.tally[i] = 0
        crowd.enter(i, RUSH, .6 + (d + 5) / (skill.kind === 'ram' ? CHARGE : BOOST))
        crowd.note(RUSHED, x, y, 0, tx - x, ty - y, RADIUS[type], side, -1, type, 0, i)
        return
      }
      case 'strafe': {
        if (foe < 0 && !struct || flying || d > reach) return
        this.rest(i, skill, rank); fight.barrage(i, SKILL_ARM[type][rank], skill.count![rank], .09)
        return
      }
      case 'toss': {
        const prey = this.handy(i, reach, LIFTS[rank])
        if (prey < 0) return
        this.rest(i, skill, rank); crowd.release(prey); crowd.held[i] = prey; crowd.holder[prey] = i
        crowd.enter(prey, HELD, 9)
        crowd.note(GRABBED, crowd.x[prey], crowd.y[prey], 1, 0, 0, 1, side, -1, crowd.type[prey], 0, prey)
        this.wait(i, CARRY, 'hurl', rank)
        return
      }
      case 'hook': {
        // Fliers are the best catch of all: it pulls them out of the sky.
        let prey = foe, near = reach
        for (const j of crowd.around(side, duty, post, x, y, reach)) if (IS_AIR[crowd.type[j]] && MASS[crowd.type[j]] <= LIFTS[rank] && crowd.act[j] === STAND) { const far = hyp(crowd.x[j] - x, crowd.y[j] - y); if (far < near) { near = far; prey = j } }
        if (prey < 0) return
        const px = crowd.x[prey], py = crowd.y[prey], kind = crowd.type[prey], aloft = IS_AIR[kind], far = hyp(px - x, py - y) || .1, ux = (px - x) / far, uy = (py - y) / far
        if (far < (aloft ? 1.5 : 4) || far > reach || MASS[kind] > LIFTS[rank] || !crowd.sees(x, y, px, py) || crowd.act[prey] === FLY) return
        this.rest(i, skill, rank); crowd.firedAt[i] = time
        crowd.note(HOOKED, x, y, HEIGHT[type] * .6, px, py, rank, side, -1, type, 0, prey)
        if (crowd.guardMax[prey] && crowd.covers(prey, ux, uy) && rank < 3) { crowd.harm(prey, skill.damage![rank] * might, null, side, i, ux, uy, 1, px, py, 1.2, 1, 0, 0); return }
        const fly = .34 + far * .026, pull = Math.max(0, far - RADIUS[type] - .8) / fly
        crowd.harm(prey, skill.damage![rank] * might * (aloft ? 2.2 : 1), null, side, i, -ux, -uy, 1, px, py, crowd.z[prey] + 1.2, 2, 0, 0)
        crowd.throwOff(prey, -ux * pull, -uy * pull, GRAVITY * fly / 2 - (aloft ? crowd.z[prey] / fly : 0), 5, side)
        return
      }
      case 'wave': {
        if (foe < 0 || d > reach * .8 || flying || this.heads(i, tx, ty, 2.4) < 2) return
        this.rest(i, skill, rank)
        const dx = (tx - x) / (d || 1), dy = (ty - y) / (d || 1)
        crowd.note(WAVE, x, y, 0, dx, dy, area, side, -1, type, 0, i)
        for (let k = 0; k < (rank > 2 ? 2 : 1); k++) this.wait(i, .18 + k * .4, 'tide', side, duty, post, x + dx, y + dy, dx, dy, area, reach, skill.damage![rank] * might, skill.push![rank] * force, skill.lift!, skill.amount![rank])
        return
      }
      case 'burrow': {
        const prey = this.softest(i, reach, true)
        if (prey < 0 || !this.solid(x, y, crowd.x[prey], crowd.y[prey])) return
        this.rest(i, skill, rank); crowd.goalX[i] = crowd.x[prey] + crowd.vx[prey] * .8; crowd.goalY[i] = crowd.y[prey] + crowd.vy[prey] * .8; crowd.foe[i] = prey; crowd.foeGen[i] = crowd.gen[prey]
        crowd.burnUntil[i] = 0; crowd.enter(i, DIG, 7)
        crowd.note(DIVED, x, y, 0, crowd.x[prey] - x, crowd.y[prey] - y, RADIUS[type], side, -1, type, 0, i)
        return
      }
      case 'bomb': {
        // The best of them jump the last few metres.
        if (rank < 3 || flying || foe < 0 || d < 2.5 || d > reach || !crowd.sees(x, y, tx, ty)) return
        this.rest(i, skill, rank); this.jump(i, tx + crowd.vx[foe] * .3, ty + crowd.vy[foe] * .3, .8)
        return
      }
      case 'brood': {
        const own = battle.sides[side as 0 | 1], n = Math.min(skill.count![rank], own.most - own.count)
        if (foe < 0 && !struct || n <= 0) return
        this.rest(i, skill, rank)
        this.wait(i, .4, 'hatch', n, side, r1, rank)
        return
      }
      case 'raise': {
        const bulky = foe >= 0 && !IS_AIR[crowd.type[foe]] && MASS[crowd.type[foe]] >= BULKY
        if (foe < 0 || flying || d > reach || (bulky ? crowd.act[foe] !== STAND : this.heads(i, tx, ty, 2.8) < 3)) return
        this.rest(i, skill, rank); crowd.firedAt[i] = time
        if (bulky) { this.cage(i, foe, skill, rank); return }
        // A row across the way they come from.
        const n = skill.count![rank], ax = -(ty - y) / (d || 1), ay = (tx - x) / (d || 1)
        for (let k = 0; k < n; k++) {
          const off = (k - (n - 1) / 2) * 1.75
          this.wait(i, .3 + Math.abs(off) * .05, 'pillar', tx + ax * off, ty + ay * off, rank, side, might, force, duty, post)
        }
        return
      }
      case 'stasis': {
        if (foe < 0 || d > reach) return
        let worth = 0
        for (const j of crowd.around(side, duty, post, tx, ty, area)) worth += UNITS[crowd.type[j]].power
        if (worth < 11) return
        this.rest(i, skill, rank); crowd.firedAt[i] = time
        crowd.note(STASIS, tx, ty, 0, x, y, area, side, -1, type, skill.seconds![rank], i)
        for (const j of [...crowd.around(side, duty, post, tx, ty, area)]) this.freeze(j, skill.seconds![rank], i)
        return
      }
      case 'hack': {
        let prey = -1, high = 0
        for (const j of crowd.around(side, duty, post, x, y, reach)) {
          const kind = crowd.type[j], { power } = UNITS[kind]
          if (crowd.side[j] > 1 || crowd.duty[j] !== FRONT || UNITS[kind].minor || power > skill.limit![rank] || power < 2.5 || power <= high || crowd.act[j] !== STAND || crowd.turnedUntil[j] || battle.fight.pulled(j) || crowd.unseen(j) || !crowd.sees(x, y, crowd.x[j], crowd.y[j])) continue
          high = power; prey = j
        }
        if (prey < 0) return
        this.rest(i, skill, rank); crowd.firedAt[i] = time
        crowd.note(HOOKED, x, y, HEIGHT[type] * .7, crowd.x[prey], crowd.y[prey], rank, side, -1, type, 0, prey)
        this.link(i, prey, crowd.gen[prey], time, crowd.hp[i] - crowd.max[i] * SCRATCH, skill, rank)
        return
      }
      case 'dome': {
        if (foe < 0 && !struct || battle.fields.domes.some(o => o.side === side && hyp(o.x - x, o.y - y) < o.r * .7)) return
        this.rest(i, skill, rank)
        battle.fields.raise({ side, x, y, r: area, hp: skill.amount![rank], until: time + skill.seconds![rank], body: i })
        return
      }
    }
  }
  /** Whether there is ground all the way between two spots; rocks do not matter below. */
  private solid(x0: number, y0: number, x1: number, y1: number) {
    const { battle } = this, n = Math.ceil(hyp(x1 - x0, y1 - y0) / 1.2)
    for (let k = 1; k < n; k++) if (battle.field.shore(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) > .1) return false
    return true
  }
  /** The one worth jumping at: what it is after more than anything else, and rather far behind the front row. */
  private softest(i: number, reach: number, below = false): number {
    const { crowd } = this.battle, like = likeOf(UNITS[crowd.type[i]].arms[0])
    let best = -1, high = 0
    for (const j of crowd.around(crowd.side[i], crowd.duty[i], crowd.post[i], crowd.x[i], crowd.y[i], reach)) {
      const kind = crowd.type[j], d = hyp(crowd.x[j] - crowd.x[i], crowd.y[j] - crowd.y[i])
      if (d < 3.2 || IS_AIR[kind] || IS_GIANT[kind] || crowd.z[j] > .5 || crowd.act[j] === HELD || crowd.unseen(j)) continue
      const score = like[kind] * (.5 + d / reach) * (.8 + (i * 13 + j * 7) % 10 * .04)
      if (score > high && (below || crowd.sees(crowd.x[i], crowd.y[i], crowd.x[j], crowd.y[j]))) { high = score; best = j }
    }
    return best
  }
  private handy(i: number, reach: number, lifts: number): number {
    const { crowd } = this.battle
    let best = -1, near = Infinity
    for (const j of crowd.around(crowd.side[i], crowd.duty[i], crowd.post[i], crowd.x[i], crowd.y[i], reach + RADIUS[crowd.type[i]])) {
      const kind = crowd.type[j], ox = crowd.x[j] - crowd.x[i], oy = crowd.y[j] - crowd.y[i], d = hyp(ox, oy) || .1
      if (MASS[kind] > lifts || IS_AIR[kind] || crowd.act[j] === HELD || crowd.z[j] > 1 || (ox * Math.cos(crowd.face[i]) + oy * Math.sin(crowd.face[i])) / d < .3) continue
      // The heavier the stone, the better the throw.
      const cost = d - MASS[kind]
      if (cost < near) { near = cost; best = j }
    }
    return best
  }

  /** Pillars all around a tank or a giant: neither wheels nor feet reach the ground any more, and nothing is as thin as a belly. */
  private cage(i: number, foe: number, skill: SkillDef, rank: number) {
    const { crowd } = this.battle, kind = crowd.type[foe], side = crowd.side[i], x = crowd.x[foe], y = crowd.y[foe], n = skill.count![rank] + 2, r = RADIUS[kind] + .55, from = Math.atan2(y - crowd.y[i], x - crowd.x[i])
    for (let k = 0; k < n; k++) this.wait(i, .3 + k * .03, 'bar', k, n, from, x, y, r, side, rank)
    this.wait(i, .36, 'lift', foe, crowd.gen[foe], side, x, y, r, rank, kind, from)
  }
  /** The data hook needs a moment to get a hold. Whoever hits the hijacker meanwhile breaks the line, so he wants a shield before him. */
  private link(i: number, prey: number, gen: number, since: number, enough: number, skill: SkillDef, rank: number) {
    const { crowd, time } = this.battle, type = crowd.type[i], side = crowd.side[i], x = crowd.x[i], y = crowd.y[i], px = crowd.x[prey], py = crowd.y[prey]
    const say = (what: number) => crowd.note(HOOKED, x, y, HEIGHT[type] * .7, px, py, rank, side, -1, type, what, prey)
    if (crowd.alive[prey] !== LIVING || crowd.gen[prey] !== gen || crowd.side[prey] === side || crowd.hp[i] < enough || crowd.act[i] !== STAND || hyp(px - x, py - y) > skill.reach![rank] + SLACK) {
      crowd.readyAt[i] = time + skill.cool![rank] * .5; say(3); return
    }
    if (time - since < HOOKING) { if (time > since) say(2); this.wait(i, .15, 'link', prey, gen, since, enough, rank); return }
    say(1); crowd.defect(prey, side as Side, skill.seconds![rank], i)
  }

  /** Time stands still for somebody. Giants shake it off sooner. */
  freeze(j: number, seconds: number, by = -1) {
    const { crowd, time } = this.battle, kind = crowd.type[j], share = IS_GIANT[kind] ? .6 : 1
    if (crowd.act[j] === FLY || crowd.act[j] === HELD || crowd.act[j] === DIG) return
    crowd.frozen[j] = time + seconds * share; crowd.vx[j] = crowd.vy[j] = crowd.kx[j] = crowd.ky[j] = 0
    crowd.enter(j, STUN, seconds * share)
    this.battle.witness?.frozen(j, by, seconds * share)
  }
  // ---- under the ground ----------------------------------------------------------------------
  digging(i: number) {
    const { battle } = this, { crowd, time, shots } = battle, { skill } = UNITS[crowd.type[i]], dx = crowd.goalX[i] - crowd.x[i], dy = crowd.goalY[i] - crowd.y[i], d = hyp(dx, dy)
    if (time < crowd.actAt[i] + .45) return
    crowd.heading[i] = crowd.face[i] = Math.atan2(dy, dx)
    const foe = crowd.foe[i]
    // It hears them walk, and follows for as long as it is far away.
    if (d > 4 && foe >= 0 && crowd.alive[foe] === LIVING && crowd.gen[foe] === crowd.foeGen[i] && hyp(crowd.x[foe] - crowd.goalX[i], crowd.y[foe] - crowd.goalY[i]) < 6) { crowd.goalX[i] += (crowd.x[foe] - crowd.goalX[i]) * .1; crowd.goalY[i] += (crowd.y[foe] - crowd.goalY[i]) * .1 }
    if (d > .4 && time < crowd.actAt[i] + crowd.actFor[i]) { const step = Math.min(d, BORE * STEP); crowd.x[i] += dx / d * step; crowd.y[i] += dy / d * step; return }
    if (battle.field.rock[(crowd.y[i] | 0) * W + (crowd.x[i] | 0)]) [crowd.x[i], crowd.y[i]] = crowd.unstick(crowd.x[i], crowd.y[i])
    const rank = this.rank(i), side = crowd.side[i], area = skill.area![rank]
    crowd.act[i] = STAND; crowd.actAt[i] = time; crowd.cool[i] = .3; crowd.z[i] = 0
    crowd.note(SURFACED, crowd.x[i], crowd.y[i], 0, dx, dy, area, side, -1, crowd.type[i], 0, i)
    battle.cause = SURFACING
    shots.quake(side, crowd.x[i], crowd.y[i], area, skill.damage![rank] * crowd.might(i), skill.push![rank] * crowd.force(i), skill.lift!, null, i, crowd.duty[i], crowd.post[i])
    battle.cause = PLAINLY
  }
  // ---- unseen ----------------------------------------------------------------------------------
  /** Shows itself with a blow that hits all the harder. */
  unveil(i: number) {
    const { crowd, time } = this.battle, { skill } = UNITS[crowd.type[i]], rank = this.rank(i)
    crowd.cloak[i] = 0; crowd.readyAt[i] = time + skill.cool![rank]
    crowd.note(REVEALED, crowd.x[i], crowd.y[i], 0, 0, 0, RADIUS[crowd.type[i]], crowd.side[i], -1, crowd.type[i], 1, i)
    this.battle.witness?.skill(i, rank)
    return skill.amount![rank]
  }
  /** Somebody has brought an enemy down. */
  killed(i: number) {
    const { crowd, time } = this.battle, { skill } = UNITS[crowd.type[i]]
    if (skill.kind !== 'snipe' && skill.kind !== 'cloak' || this.rank(i) < 3) return
    if (skill.kind === 'snipe') crowd.cool[i] = Math.min(crowd.cool[i], .5); else crowd.readyAt[i] = time + .3
  }
  /** Runs into somebody and goes off. */
  detonate(i: number) {
    const { crowd } = this.battle
    if (crowd.tally[i] === GONE) return
    crowd.tally[i] = GONE; crowd.hp[i] = 0; crowd.bySide[i] = 2; crowd.by[i] = -1
    this.erupt(i, 1)
  }
  /** Whoever strikes at spikes hurts himself. */
  pricked(j: number, by: number, amount: number, close: boolean) {
    const { battle } = this, { crowd, time } = battle, type = crowd.type[j], { skill } = UNITS[type], rank = this.rank(j)
    if (close && by >= 0 && crowd.alive[by] === LIVING && crowd.side[by] !== crowd.side[j]) {
      const dx = crowd.x[by] - crowd.x[j], dy = crowd.y[by] - crowd.y[j], d = hyp(dx, dy) || .1, { cause, author, deed } = battle
      battle.cause = SPIKES; battle.author = battle.deed = 0
      crowd.strike(by, Math.min(160, amount * skill.amount![rank]), skill.push![rank], .2, crowd.side[j], j, dx / d, dy / d)
      battle.cause = cause; battle.author = author; battle.deed = deed
      crowd.note(PRICKED, crowd.x[j] + dx / d * RADIUS[type], crowd.y[j] + dy / d * RADIUS[type], 1, dx, dy, 1, crowd.side[j], -1, type, 0, j)
    }
    if (!skill.cool![rank] || time < crowd.readyAt[j] || crowd.act[j] !== STAND || this.heads(j, crowd.x[j], crowd.y[j], skill.area![rank]) < 3) return
    this.rest(j, skill, rank)
    crowd.note(PRICKED, crowd.x[j], crowd.y[j], 1, 0, 0, skill.area![rank], crowd.side[j], -1, type, 1, j)
    this.wait(j, .12, 'spikes', rank)
  }

  // ---- leaps and stomps ----------------------------------------------------------------------
  private jump(i: number, x: number, y: number, high: number) {
    const { crowd } = this.battle, dx = x - crowd.x[i], dy = y - crowd.y[i], d = hyp(dx, dy) || 1, far = Math.max(1, d - .5), fly = (.36 + far * .045) * high
    crowd.goalX[i] = x; crowd.goalY[i] = y; crowd.face[i] = crowd.heading[i] = Math.atan2(dy, dx)
    crowd.enter(i, LEAP, 9)
    crowd.vx[i] = crowd.vy[i] = 0; crowd.kx[i] = dx / d * far / fly; crowd.ky[i] = dy / d * far / fly; crowd.vz[i] = GRAVITY * fly / 2
    crowd.note(LEAPT, crowd.x[i], crowd.y[i], 0, dx / d, dy / d, RADIUS[crowd.type[i]], crowd.side[i], -1, crowd.type[i], fly, i)
  }
  /** Back on the ground after a leap of one's own. */
  landed(i: number) {
    const { battle } = this, { crowd, time, fields, shots } = battle, type = crowd.type[i], { skill } = UNITS[type], rank = this.rank(i), side = crowd.side[i], duty = crowd.duty[i], post = crowd.post[i], x = crowd.x[i], y = crowd.y[i], area = skill.area?.[rank] ?? 1.5, might = crowd.might(i), force = crowd.force(i)
    crowd.act[i] = STAND; crowd.actAt[i] = time; crowd.cool[i] = .35; crowd.vx[i] = crowd.vy[i] = 0
    if (crowd.alive[i] !== LIVING || !skill.damage || !skill.push) return
    if (skill.kind === 'bomb') { this.detonate(i); return }
    crowd.note(QUAKE, x, y, 0, Math.cos(crowd.face[i]), Math.sin(crowd.face[i]), area, side, -1, type, rank, i)
    const before = crowd.around(side, duty, post, x, y, area).filter(j => crowd.hp[j] > 0)
    shots.quake(side, x, y, area, skill.damage[rank] * might, skill.push[rank] * force, skill.lift ?? .4, null, i, duty, post)
    if (skill.kind === 'leap' && rank > 2 && before.some(j => crowd.hp[j] <= 0)) crowd.readyAt[i] = time + .5
    if (skill.kind === 'slam' && (skill.count?.[rank] ?? 1) > 1) for (let k = -1; k <= 1; k++) {
      const a = crowd.face[i] + k * .42, dx = Math.cos(a), dy = Math.sin(a)
      fields.roll({ look: 'quake', side, duty, post, by: i, x: x + dx * 1.5, y: y + dy * 1.5, dx, dy, speed: 11, half: 1.1, left: 7.5, damage: skill.damage[rank] * .5 * might, push: skill.push[rank] * .8 * force, lift: .75, mend: 0 })
    }
  }
  private stomp(i: number, skill: SkillDef, rank: number) {
    const { crowd } = this.battle, side = crowd.side[i], x = crowd.x[i] + Math.cos(crowd.face[i]) * .8, y = crowd.y[i] + Math.sin(crowd.face[i]) * .8, rings = skill.count?.[rank] ?? 1
    for (let k = 0; k < rings; k++) this.wait(i, RINGS[k][0], 'ring', x, y, side, k, rank)
  }

  // ---- charges -------------------------------------------------------------------------------
  /** One step of a charge: straight ahead, over whoever is in the way. */
  rushing(i: number) {
    const { battle } = this, { crowd, time, field } = battle, type = crowd.type[i], { skill } = UNITS[type], rank = this.rank(i), side = crowd.side[i], r = RADIUS[type], ram = skill.kind === 'ram', top = (ram ? CHARGE : BOOST) * (time < crowd.slowUntil[i] ? .7 : 1), run = time - crowd.actAt[i]
    crowd.aiming[i] = 1
    // It paws the ground for a moment before it goes.
    if (run < .22) { crowd.heading[i] = crowd.face[i] = turnTo(crowd.heading[i], this.way[i], 9 * STEP); crowd.vx[i] *= .8; crowd.vy[i] *= .8; return }
    const speed = Math.min(top, hyp(crowd.vx[i], crowd.vy[i]) + top * 2.6 * STEP), foe = crowd.foe[i]
    if (foe >= 0 && crowd.alive[foe] === LIVING) this.way[i] = turnTo(this.way[i], Math.atan2(crowd.y[foe] - crowd.y[i], crowd.x[foe] - crowd.x[i]), .5 * STEP)
    const dx = Math.cos(this.way[i]), dy = Math.sin(this.way[i])
    crowd.heading[i] = turnTo(crowd.heading[i], this.way[i], 5 * STEP); if (ram) crowd.face[i] = crowd.heading[i]
    crowd.vx[i] = dx * speed; crowd.vy[i] = dy * speed
    if (run > crowd.actFor[i]) { this.halt(i, skill, rank); return }
    // ---- what is ahead
    const ax = crowd.x[i] + dx * (r + 1.3), ay = crowd.y[i] + dy * (r + 1.3)
    if (ax < 1 || ay < 1 || ax > W - 1 || ay > H - 1 || field.rock[(ay | 0) * W + (ax | 0)]) {
      if (crowd.wall[Math.max(0, Math.min(H - 1, ay | 0)) * W + Math.max(0, Math.min(W - 1, ax | 0))]) { crowd.note(SLAM, ax, ay, 1, dx, dy, r * 1.5, side, -1, type, speed, i); crowd.enter(i, STUN, .9); crowd.vx[i] = crowd.vy[i] = 0 }
      else this.halt(i, skill, rank)
      return
    }
    for (const s of battle.structsNear(ax, ay)) if (s.kind !== 'site' && s.side !== side && hyp(s.x - ax, s.y - ay) < s.r + .4) {
      battle.batter(s as Struct, skill.damage![rank] * crowd.might(i) * 4, side, type)
      crowd.note(SLAM, ax, ay, 1, dx, dy, r * 1.6, side, -1, type, speed, i)
      crowd.kx[i] -= dx * 4; crowd.ky[i] -= dy * 4
      crowd.enter(i, STAGGER, .7)
      return
    }
    const hits = skill.count?.[rank] ?? 5, share = .35 + .65 * speed / top
    for (const j of [...crowd.around(side, crowd.duty[i], crowd.post[i], crowd.x[i] + dx * r * .7, crowd.y[i] + dy * r * .7, r * .85 + .15)]) {
      const kind = crowd.type[j], ox = crowd.x[j] - crowd.x[i], oy = crowd.y[j] - crowd.y[i], lying = crowd.act[j] === DOWN
      if (time < this.spared[j] || IS_AIR[kind] || crowd.z[j] > 1.4 || lying && rank < 2 || ox * dx + oy * dy < 0) continue
      this.spared[j] = time + 1
      if (lying) { crowd.wear(j, skill.damage![rank] * crowd.might(i) * .6, side); continue }
      const aside = Math.sign(ox * -dy + oy * dx) || (j & 1 ? 1 : -1), n = hyp(1, .55), fx = (dx - dy * aside * .55) / n, fy = (dy + dx * aside * .55) / n, held = crowd.guardMax[j] > 0 && crowd.covers(j, dx, dy)
      const met = crowd.harm(j, skill.damage![rank] * crowd.might(i) * share * (held ? 2.4 : 1), null, side, i, held ? dx : fx, held ? dy : fy, 1, crowd.x[j] - dx * .4, crowd.y[j] - dy * .4, HEIGHT[kind] * .5, held ? 1 : 2, skill.push![rank] * crowd.force(i) * share, skill.lift ?? .5)
      crowd.tally[i]++
      battle.witness?.ran(i, j, crowd.tally[i])
      if (met === SHIELD && crowd.guard[j] > 0 && (crowd.locked[j] || !ram)) {
        // A wall of locked shields stands. Whoever ran into it does not.
        crowd.note(REBOUND, crowd.x[j] - dx * .7, crowd.y[j] - dy * .7, 1.1, -dx, -dy, 2, crowd.side[j], -1, kind, 1, j)
        crowd.vx[i] = crowd.vy[i] = 0; crowd.kx[i] = -dx * 5; crowd.ky[i] = -dy * 5
        crowd.enter(i, STUN, 1.3); crowd.feats.rebounds++
        return
      }
      // A single shield saves the skin of its bearer, but not his footing.
      if (met === SHIELD) crowd.shove(j, fx, fy, skill.push![rank] * crowd.force(i) * share * .85, (skill.lift ?? .5) * .7)
      if (MASS[kind] > MASS[type] * .8 || crowd.tally[i] >= hits) { this.halt(i, skill, rank); return }
      // Everybody it runs into costs it some speed.
      const keep = 1 - Math.min(.3, MASS[kind] / MASS[type] * .5)
      crowd.vx[i] *= keep; crowd.vy[i] *= keep
    }
  }
  private halt(i: number, skill: SkillDef, rank: number) {
    const { battle } = this, { crowd, shots } = battle, side = crowd.side[i], area = skill.area?.[rank] ?? 0
    crowd.act[i] = STAND; crowd.actAt[i] = battle.time; crowd.cool[i] = Math.min(crowd.cool[i], .2)
    if (skill.kind !== 'ram' || !area) return
    crowd.note(QUAKE, crowd.x[i], crowd.y[i], 0, crowd.vx[i], crowd.vy[i], area, side, -1, crowd.type[i], rank, i)
    shots.quake(side, crowd.x[i], crowd.y[i], area, skill.damage![rank] * .7 * crowd.might(i), skill.push![rank] * .7 * crowd.force(i), .7, null, i, crowd.duty[i], crowd.post[i])
  }

  // ---- throws --------------------------------------------------------------------------------
  /** Lets go of whoever it holds, towards the thickest part of the crowd ahead. */
  private hurl(i: number, rank: number) {
    const { battle } = this, { crowd } = battle, j = crowd.held[i], side = crowd.side[i]
    if (j < 0 || crowd.holder[j] !== i || crowd.alive[i] !== LIVING) return
    let tx = crowd.x[i] + Math.cos(crowd.face[i]) * 9, ty = crowd.y[i] + Math.sin(crowd.face[i]) * 9, high = 0
    for (const o of crowd.around(side, crowd.duty[i], crowd.post[i], tx, ty, 6)) {
      if (o === j || IS_AIR[crowd.type[o]]) continue
      let near = 0
      for (let k = crowd.first[crowd.side[o]][crowd.cellAt(crowd.x[o], crowd.y[o])]; k >= 0; k = crowd.next[k]) near++
      if (near > high) { high = near; tx = crowd.x[o]; ty = crowd.y[o] }
    }
    const dx = tx - crowd.x[j], dy = ty - crowd.y[j], fly = .62 + hyp(dx, dy) * .022
    crowd.held[i] = crowd.holder[j] = -1
    crowd.throwOff(j, dx / fly, dy / fly, GRAVITY * fly / 2 - crowd.z[j] / fly, 9, side)
    crowd.by[j] = i; this.stone[j] = i + 1
    crowd.note(HURLED, crowd.x[j], crowd.y[j], crowd.z[j], dx, dy, 1, side, -1, crowd.type[j], fly, j)
    this.wait(j, fly, 'drop', side, i, crowd.type[i], rank)
  }

  // ---- what works all by itself ----------------------------------------------------------------
  step() {
    const { battle } = this, { crowd, time, ticks } = battle
    if (this.later.length) {
      const due = this.later.filter(o => o.at <= time)
      if (due.length) { this.later = this.later.filter(o => o.at > time); for (const o of due) if (crowd.alive[o.i] && crowd.gen[o.i] === o.gen && (crowd.alive[o.i] === LIVING || this.stone[o.i])) this.finish(o) }
    }
    for (let i = 0; i < crowd.top; i++) {
      if (crowd.alive[i] !== LIVING) continue
      const j = crowd.held[i]
      if (j >= 0) {
        // Whoever is held hangs in front of the jaws and is lifted up.
        const up = Math.min(1, (time - crowd.actAt[j]) / .4), r = RADIUS[crowd.type[i]]
        crowd.x[j] += (crowd.x[i] + Math.cos(crowd.face[i]) * r * 1.25 - crowd.x[j]) * .4; crowd.y[j] += (crowd.y[i] + Math.sin(crowd.face[i]) * r * 1.25 - crowd.y[j]) * .4
        crowd.z[j] = up * HEIGHT[crowd.type[i]] * .8; crowd.kx[j] = crowd.ky[j] = 0
      }
      if ((ticks + i) % 5) continue
      const type = crowd.type[i], { skill } = UNITS[type], act = crowd.act[i]
      if (skill.kind === 'bulwark') this.lock(i, act)
      else if (skill.kind === 'plough' && act === STAND) this.plough(i, skill)
      else if (skill.kind === 'trail') this.scorch(i, skill)
      else if (act !== STAND || time < crowd.readyAt[i]) continue
      else if (skill.kind === 'mend') this.tend(i, skill)
      else if (skill.kind === 'revive') this.relight(i, skill)
      else if (skill.kind === 'cloak' && !crowd.cloak[i] && time > crowd.hurtAt[i] + 1.6) { crowd.cloak[i] = 1; crowd.seenUntil[i] = -99; crowd.note(CLOAKED, crowd.x[i], crowd.y[i], 0, 0, 0, RADIUS[type], crowd.side[i], -1, type, 0, i) }
    }
  }
  /** Patches up whoever is worst off nearby. */
  private tend(i: number, skill: SkillDef) {
    const { crowd } = this.battle, rank = this.rank(i), side = crowd.side[i], amount = skill.amount![rank] * GEAR_HP[crowd.rank[i]]
    const list = crowd.friends(side, crowd.x[i], crowd.y[i], skill.reach![rank]).filter(j => j !== i && crowd.hp[j] < crowd.max[j] * .9).sort((a, b) => crowd.hp[a] / crowd.max[a] - crowd.hp[b] / crowd.max[b]).slice(0, skill.count![rank])
    if (!list.length) return
    this.rest(i, skill, rank)
    for (const j of list) {
      const before = crowd.hp[j]
      crowd.mend(j, amount)
      this.battle.witness?.mended(j, crowd.hp[j] - before, 'medic', i)
      if (rank > 2) crowd.halo[j] = Math.max(crowd.halo[j], Math.min(crowd.max[j] * .25, crowd.halo[j] + amount * .6))
      crowd.note(MENDED, crowd.x[i], crowd.y[i], HEIGHT[crowd.type[i]] * .8, crowd.x[j], crowd.y[j], 1, side, -1, crowd.type[i], j, i)
    }
  }
  /** Sets the freshly fallen back on their feet. */
  private relight(i: number, skill: SkillDef) {
    const { crowd, sides, time } = this.battle, rank = this.rank(i), side = crowd.side[i], reach = skill.reach![rank]
    if (side > 1 || sides[side as 0 | 1].count >= sides[side as 0 | 1].most) return
    const list = crowd.litter.filter(j => crowd.alive[j] === FALLEN && crowd.home[j] === side && crowd.side[j] === side && !UNITS[crowd.type[j]].minor && !IS_AIR[crowd.type[j]] && time < crowd.actAt[j] + 3.6 && hyp(crowd.x[j] - crowd.x[i], crowd.y[j] - crowd.y[i]) < reach)
      .sort((a, b) => UNITS[crowd.type[b]].power - UNITS[crowd.type[a]].power).slice(0, skill.count![rank])
    if (!list.length) return
    this.rest(i, skill, rank); crowd.firedAt[i] = time
    for (const j of list) { crowd.raise(j, skill.amount![rank]); this.battle.witness?.revived(j, i); crowd.note(MENDED, crowd.x[i], crowd.y[i], HEIGHT[crowd.type[i]] * .8, crowd.x[j], crowd.y[j], 2, side, -1, crowd.type[i], j, i) }
  }
  /** Drilled shield bearers next to each other lock their shields. */
  private lock(i: number, act: number) {
    const { crowd } = this.battle
    crowd.locked[i] = 0
    if (act !== STAND || crowd.guard[i] <= 0 || this.rank(i) < 2 || crowd.side[i] > 1) return
    for (const j of crowd.friends(crowd.side[i], crowd.x[i], crowd.y[i], 2.7)) if (j !== i && crowd.type[j] === crowd.type[i] && crowd.guard[j] > 0 && crowd.act[j] === STAND && Math.cos(crowd.face[i] - crowd.face[j]) > .6) { crowd.locked[i] = 1; return }
  }
  /** A tank on the move pushes whoever is in the way aside. */
  private plough(i: number, skill: SkillDef) {
    const { battle } = this, { crowd, time } = battle, speed = hyp(crowd.vx[i], crowd.vy[i]), rank = this.rank(i), type = crowd.type[i], r = RADIUS[type], side = crowd.side[i]
    if (rank > 2 && time > this.second[i] && this.heads(i, crowd.x[i], crowd.y[i], r + 1.1) >= 4) {
      this.second[i] = time + skill.cool![rank]; crowd.skillAt[i] = time
      crowd.note(PULSE, crowd.x[i], crowd.y[i], 0, 0, 0, skill.area![rank], side, -1, type, 1, i)
      battle.shots.quake(side, crowd.x[i], crowd.y[i], skill.area![rank], skill.damage![rank] * crowd.might(i), skill.push![rank] * crowd.force(i), .6, null, i, crowd.duty[i], crowd.post[i])
      return
    }
    if (speed < 1.1) return
    const dx = Math.cos(crowd.heading[i]), dy = Math.sin(crowd.heading[i]), pace = Math.min(1.5, .55 + speed / SPEED[type] * .5)
    for (const j of [...crowd.around(side, crowd.duty[i], crowd.post[i], crowd.x[i] + dx * r, crowd.y[i] + dy * r, r * .8)]) {
      const kind = crowd.type[j], ox = crowd.x[j] - crowd.x[i], oy = crowd.y[j] - crowd.y[i]
      if (time < this.spared[j] || IS_AIR[kind] || MASS[kind] > 6 || crowd.z[j] > 1 || crowd.act[j] === DOWN || ox * dx + oy * dy < 0) continue
      this.spared[j] = time + .8
      const aside = Math.sign(ox * -dy + oy * dx) || 1, n = hyp(.8, 1)
      crowd.strike(j, skill.damage![rank] * crowd.might(i) * pace, skill.push![rank] * crowd.force(i) * pace, skill.lift ?? .3, side, i, (dx * .8 - dy * aside) / n, (dy * .8 + dx * aside) / n)
    }
  }
  private scorch(i: number, skill: SkillDef) {
    const { crowd, fields, time } = this.battle, rank = this.rank(i)
    if (rank < (skill.from ?? 0) || hyp(crowd.vx[i], crowd.vy[i]) < 2) return
    fields.pour({ x: crowd.x[i] - Math.cos(crowd.heading[i]) * RADIUS[crowd.type[i]], y: crowd.y[i] - Math.sin(crowd.heading[i]) * RADIUS[crowd.type[i]], r: skill.area![rank], side: crowd.side[i], duty: crowd.duty[i], post: crowd.post[i], dps: skill.damage![rank] * crowd.might(i), until: time + skill.seconds![rank], look: 'fire', slow: 0 })
  }
  /** After a blow with the hand. */
  struck(i: number, landed: number, stopped: boolean) { if (landed && !stopped) this.battle.crowd.tally[i]++ }
  /** A shell has come down: some of them have more in them. */
  landing(arm: number, side: number, duty: number, post: number, by: number, x: number, y: number, might: number, force: number) {
    const { battle } = this, { crowd, fields, shots, fight } = battle
    if (by < 0) return
    const type = crowd.type[by], { skill } = UNITS[type]
    if (skill.kind === 'vortex' && arm === SKILL_ARM[type][this.rank(by)]) {
      const rank = this.rank(by)
      fields.open({ side, duty, post, by, x, y, r: skill.area![rank], until: battle.time + skill.seconds![rank], dps: skill.damage![rank] * might, pull: skill.amount![rank], damage: skill.damage![rank] * 2.5 * might, push: skill.push![rank] * force })
    } else if (skill.kind === 'cluster' && arm !== SPARK[type]) {
      const n = skill.count![this.rank(by)]
      if (!n) return
      const from = Object.assign(fight.origin, { side, duty, post, by, x, y, z: .4, might, force, raze: .6, grade: 0 }), turn = battle.random() * 6.3
      for (let k = 0; k < n; k++) { const a = turn + k / n * Math.PI * 2, d = 2.6 + battle.random() * 1.6; shots.fire(SPARK[type], from, -1, null, x + Math.cos(a) * d, y + Math.sin(a) * d) }
    }
  }
  /** Somebody has fallen. */
  fallen(i: number) {
    const { battle } = this, { crowd, fields } = battle, type = crowd.type[i], { skill } = UNITS[type], side = crowd.side[i], x = crowd.x[i], y = crowd.y[i]
    if (skill.kind === 'burst') {
      if (!IS_AIR[type]) this.erupt(i, 1)
      else if (this.rank(i)) {
        // With its last strength it dives at whoever is below.
        const prey = crowd.around(side, crowd.duty[i], crowd.post[i], x + crowd.vx[i], y + crowd.vy[i], 7).find(j => !IS_AIR[crowd.type[j]])
        if (prey !== undefined) { const fall = Math.sqrt(2 * Math.max(1, crowd.z[i]) / (GRAVITY * .75)); crowd.kx[i] = (crowd.x[prey] - x) / fall; crowd.ky[i] = (crowd.y[prey] - y) / fall; crowd.joltX[i] = crowd.kx[i]; crowd.joltY[i] = crowd.ky[i] }
      }
    }
    if (skill.kind === 'bomb' && crowd.tally[i] !== GONE) this.erupt(i, BURST)
    if (skill.kind === 'split' && side < 2) {
      const n = Math.min(skill.count![this.rank(i)], battle.sides[side as 0 | 1].most - battle.sides[side as 0 | 1].count), turn = battle.random() * 6.3
      crowd.note(SPLIT, x, y, .8, 0, 0, RADIUS[type], side, -1, type, n, i)
      const list: number[] = []
      for (let k = 0; k < n; k++) {
        const a = turn + k / n * Math.PI * 2, j = crowd.spawn(SHARD, side as Owner, x + Math.cos(a) * .4, y + Math.sin(a) * .4, crowd.duty[i], crowd.post[i], crowd.crew[i], crowd.special[i], crowd.rank[i])
        if (j >= 0) { crowd.throwOff(j, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 4.4, 7, side); list.push(j) }
      }
      battle.witness?.group('split', side as Owner, list, i, 'shard')
    }
    // The little ones of a well drilled brood go off as well.
    if (type === SHARD && battle.drillOf(side, SPLITTER) > 2 || type === LARVA && battle.drillOf(side, BROOD) > 2) battle.shots.blast(null, type === SHARD ? -2 : -4, side, crowd.duty[i], crowd.post[i], x, y, .5, 1.5, 24 * crowd.might(i), 20, 5, .6, i)
    const from = crowd.bySide[i]
    if (crowd.venom[i] && from < 2 && VENOMOUS >= 0 && battle.time < crowd.slowUntil[i] && battle.drillOf(from, VENOMOUS) > 2) fields.pour({ x, y, r: UNITS[VENOMOUS].skill.area![3], side: from, duty: 0, post: -1, dps: 16, until: battle.time + 3.2, look: 'cloud', slow: .3 })
  }
  /** A body full of something bursts. */
  private erupt(i: number, part: number) {
    const { battle } = this, { crowd, shots, fields } = battle, type = crowd.type[i], { skill, arms: [arm] } = UNITS[type], rank = this.rank(i), area = skill.area![rank] * Math.sqrt(part), side = crowd.side[i], x = crowd.x[i], y = crowd.y[i], bomb = skill.kind === 'bomb', harm = skill.damage![rank] * crowd.might(i) * part
    if (!area) return
    battle.cause = BURSTING
    shots.blast(bomb ? arm : null, shots.lookOf(arm), side, crowd.duty[i], crowd.post[i], x, y, .8, area, harm, harm * (bomb ? arm.vs?.building ?? 1 : 1), skill.push![rank] * Math.sqrt(part), skill.lift!, i)
    battle.cause = PLAINLY
    if (arm.pool || bomb && rank > 1) fields.pour({ x, y, r: area * .6, side, duty: crowd.duty[i], post: crowd.post[i], dps: 14, until: battle.time + 4, look: 'acid', slow: .25 })
  }
  /** A flier that has been shot down hits the ground. */
  crashed(i: number) { if (UNITS[this.battle.crowd.type[i]].skill.kind === 'burst') this.erupt(i, 1) }
  /** Forgets what it knew about whoever stood here before. */
  forget(i: number) { this.spared[i] = this.second[i] = -99; this.stone[i] = 0 }
}
/** What `tally` says once a bomber has gone off. */
const GONE = 99
