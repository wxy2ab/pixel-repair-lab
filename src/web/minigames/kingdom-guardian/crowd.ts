// Every runner on the field, kept in flat arrays so thousands can be moved, kept apart and matched against the other side
// each step. Bodies never overlap: they are discs pushed off each other, off rock and water, and off buildings and walls.
import { ARMS } from './arms'
import { dist, plankDistance, type Ground } from './ground'
import type { UnitDef } from './types'

export const CAP = 6000
/** Metres of open ground beyond the map where the horde forms up before it runs in. */
export const MARGIN = 30
const CELL = 1.25
/** Layers of the crowd: the horde and the defenders on the ground, then both in the air. */
export const FOE = 0, ALLY = 1, FOE_AIR = 2, ALLY_AIR = 3
/** What a body is leaning against. */
export const TOUCH_NONE = 0, TOUCH_BOX = 1, TOUCH_WALL = 2
const TERRAIN_R = .9
/** What a body is busy with. Everything from REEL on keeps it from doing anything else. */
export const FREE = 0, STRIKE = 1, GUARD = 2, REEL = 3, FLY = 4, DOWN = 5, RISE = 6
/** Room two opponents leave between them, so that there is space to swing something. */
const ROOM = .17
/** How fast a body that was thrown comes down again. */
export const FALL = 15
/** Reach beyond which a weapon is asked for its opponents separately: the grid only shows the very next cells. */
const LONG = .62
/** Buildings may stand a metre apart. Defenders know their own alleys: even their mechs squeeze through sideways. */
const SIDEWAYS = .46

class Layer {
  readonly items = new Int32Array(CAP)
  readonly start: Int32Array
  n = 0
  /** The first and the last cell with anybody in it. */
  lo = 0; hi = -1
  constructor(cells: number) { this.start = new Int32Array(cells + 3) }
}

export class Crowd {
  /** One past the highest index in use. */
  n = 0
  count = [0, 0, 0, 0]
  readonly alive = new Uint8Array(CAP)
  readonly layer = new Uint8Array(CAP)
  readonly big = new Uint8Array(CAP)
  /** How far a long body reaches ahead of its middle, or 0. */
  readonly nose = new Float32Array(CAP)
  /** Heavy bodies shouldering through their own ranks. */
  readonly barge = new Uint8Array(CAP)
  readonly gen = new Uint16Array(CAP)
  readonly def: UnitDef[] = []
  readonly x = new Float32Array(CAP)
  readonly z = new Float32Array(CAP)
  readonly px = new Float32Array(CAP)
  readonly pz = new Float32Array(CAP)
  readonly vx = new Float32Array(CAP)
  readonly vz = new Float32Array(CAP)
  readonly hd = new Float32Array(CAP)
  /** How fast it really moved last step. */
  readonly pace = new Float32Array(CAP)
  readonly r = new Float32Array(CAP)
  readonly w = new Float32Array(CAP)
  readonly hp = new Float32Array(CAP)
  readonly maxHp = new Float32Array(CAP)
  readonly atk = new Float32Array(CAP)
  readonly speed = new Float32Array(CAP)
  readonly squad = new Int32Array(CAP)
  /** The camp that trained it, or -1. */
  readonly home = new Int32Array(CAP)
  /** The opponent within reach, or -1, and the one of the step before. */
  readonly foe = new Int32Array(CAP)
  private was = new Int32Array(CAP)
  private foeGap = new Float32Array(CAP)
  /** Seconds it has had an enemy within reach. */
  readonly press = new Float32Array(CAP)
  readonly aim = new Int32Array(CAP)
  readonly slowT = new Float32Array(CAP)
  readonly slowK = new Float32Array(CAP)
  readonly stunT = new Float32Array(CAP)
  readonly burnT = new Float32Array(CAP)
  readonly burnD = new Float32Array(CAP)
  readonly burnSource: string[] = []
  /** Extra damage taken while a tower's mark lasts. */
  readonly weakT = new Float32Array(CAP)
  readonly swing = new Float32Array(CAP)
  /** For those who strike on their own account (see wrath.ts): seconds until they may again, and how far one has wound up, from 0 to 1. After the blow it climbs back from -1 to 0. */
  readonly wild = new Uint8Array(CAP)
  readonly rest = new Float32Array(CAP)
  readonly raise = new Float32Array(CAP)
  /** Looks where its block looks, whichever way it is pushed. */
  readonly stare = new Uint8Array(CAP)
  readonly touch = new Uint8Array(CAP)
  readonly touchId = new Int32Array(CAP)
  /** Kind-specific flags the engine keeps (see engine.ts). */
  readonly mark = new Uint8Array(CAP)
  /** The hand-to-hand fight (see melee.ts): what somebody is doing, for how long already and for how long in all, and with which stroke. */
  readonly act = new Uint8Array(CAP)
  readonly actT = new Float32Array(CAP)
  readonly actD = new Float32Array(CAP)
  readonly move_ = new Uint8Array(CAP)
  /** Whether the stroke has landed already, how many strokes came before, and seconds until the next may begin. */
  readonly spent = new Uint8Array(CAP)
  readonly combo = new Uint16Array(CAP)
  readonly cool = new Float32Array(CAP)
  /** How far beyond both bodies its weapon reaches. */
  readonly reach = new Float32Array(CAP)
  /** Run-up, from 0 to 1. Whoever meets an enemy with a full one knocks him over. */
  readonly mom = new Float32Array(CAP)
  /** Height above the ground of a body that has been thrown, and how fast it rises. */
  readonly y = new Float32Array(CAP)
  readonly vy = new Float32Array(CAP)
  /** Seconds since it was last struck, for the picture. */
  readonly hurt = new Float32Array(CAP)
  /** Seconds for which its guard is down: whoever sees that in time strikes home. */
  readonly open = new Float32Array(CAP)
  /** How tightly it is wedged in among its own people, from 0 to 1. Whoever is has no room to raise an arm. */
  readonly jam = new Float32Array(CAP)
  /** Its part in a band of three, or 0, and the shield that covers it there, or -1 (see melee.ts). */
  readonly role = new Uint8Array(CAP)
  readonly lead = new Int32Array(CAP)
  /** The giant it has a rope on, or -1 (see maneuvers.ts). */
  readonly rope = new Int32Array(CAP)
  private free: number[] = []
  private cellOf = new Int32Array(CAP)
  private bigs: number[] = []
  readonly gw: number
  readonly gh: number
  readonly layers: Layer[]
  readonly found = new Int32Array(CAP)

  constructor(readonly ground: Ground) {
    this.gw = Math.ceil((ground.w + MARGIN * 2) / CELL) + 1
    this.gh = Math.ceil((ground.h + MARGIN * 2) / CELL) + 1
    this.layers = [0, 1, 2, 3].map(() => new Layer(this.gw * this.gh))
  }

  add(def: UnitDef, x: number, z: number, hd: number, squad: number, hp = def.hp, atk = def.atk, speed = def.speed) {
    const i = this.free.length ? this.free.pop()! : this.n < CAP ? this.n++ : -1
    if (i < 0) return -1
    this.alive[i] = 1
    this.gen[i]++
    this.def[i] = def
    this.layer[i] = def.side + (def.air ? 2 : 0)
    this.big[i] = def.big ? 1 : 0
    this.nose[i] = def.nose ?? 0
    this.wild[i] = def.wild ? 1 : 0
    this.barge[i] = 0
    this.x[i] = this.px[i] = x
    this.z[i] = this.pz[i] = z
    this.vx[i] = this.vz[i] = this.pace[i] = 0
    this.hd[i] = hd
    this.r[i] = def.r
    this.w[i] = 1 / def.mass
    this.hp[i] = this.maxHp[i] = hp
    this.atk[i] = atk
    this.speed[i] = speed
    this.squad[i] = squad
    this.home[i] = -1
    this.foe[i] = this.aim[i] = -1
    this.press[i] = this.slowT[i] = this.stunT[i] = this.burnT[i] = this.burnD[i] = this.weakT[i] = this.swing[i] = this.stare[i] = this.raise[i] = this.rest[i] = 0
    this.slowK[i] = 1
    this.touch[i] = 0
    this.mark[i] = 0
    this.act[i] = this.actT[i] = this.actD[i] = this.move_[i] = this.spent[i] = this.cool[i] = this.mom[i] = this.y[i] = this.vy[i] = this.open[i] = this.jam[i] = this.role[i] = 0
    this.lead[i] = this.rope[i] = -1
    this.combo[i] = i * 7 & 255
    this.hurt[i] = 9
    this.reach[i] = ARMS[def.kind].reach
    this.burnSource[i] = ''
    this.count[this.layer[i]]++
    return i
  }
  remove(i: number) {
    if (!this.alive[i]) return
    this.alive[i] = 0
    this.count[this.layer[i]]--
    this.free.push(i)
  }

  /** Advances every body by its own velocity, then keeps the bodies apart. */
  move(dt: number) {
    const { n, alive, x, z, px, pz, vx, vz, stunT, raise, layer, act, y, vy } = this
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue
      px[i] = x[i]; pz[i] = z[i]
      if (act[i] === FLY) {
        y[i] += vy[i] * dt
        vy[i] -= FALL * dt
        if (y[i] <= 0) { y[i] = 0; act[i] = DOWN; this.actT[i] = 0; this.actD[i] = .5 + (i % 7) * .06; vx[i] *= .4; vz[i] *= .4 }
      } else if (act[i] === DOWN || act[i] === RISE) { vx[i] *= .84; vz[i] *= .84 }
      else if (stunT[i] > 0) { vx[i] *= .8; vz[i] *= .8 }
      // Nobody swings a tree trunk at a run.
      else if (raise[i] > 0 && layer[i] < FOE_AIR) { vx[i] *= .72; vz[i] *= .72 }
      x[i] += vx[i] * dt
      z[i] += vz[i] * dt
    }
    this.hash()
    for (let k = 0; k < 2; k++) {
      for (let l = 0; l < 4; l++) if (this.count[l] > 1) this.separate(this.layers[l])
      this.separateBig(k === 0 ? dt : 0)
    }
    this.meet()
    this.hold()
    const { hd, pace, stare } = this
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue
      const dx = x[i] - px[i], dz = z[i] - pz[i]
      const v = dist(dx, dz) / dt
      pace[i] += (v - pace[i]) * .35
      if (v > .7 && !stare[i]) {
        let a = Math.atan2(dx, dz) - hd[i]
        if (a > Math.PI) a -= Math.PI * 2
        else if (a < -Math.PI) a += Math.PI * 2
        hd[i] += a * .28
        if (hd[i] > Math.PI) hd[i] -= Math.PI * 2
        else if (hd[i] < -Math.PI) hd[i] += Math.PI * 2
      }
    }
  }

  /** Whoever is in the air is in nobody's way, and nothing on the ground can reach him. */
  private hash() {
    const { n, alive, x, z, layer, cellOf, layers, gw, gh, big, bigs, act } = this
    const cells = gw * gh
    bigs.length = 0
    for (let l = 0; l < 4; l++) { const y = layers[l]; if (this.count[l] || y.n) y.start.fill(0); y.n = 0; y.lo = cells; y.hi = -1 }
    for (let i = 0; i < n; i++) {
      if (!alive[i] || act[i] === FLY) continue
      let cx = ((x[i] + MARGIN) / CELL) | 0, cz = ((z[i] + MARGIN) / CELL) | 0
      cx = cx < 1 ? 1 : cx > gw - 2 ? gw - 2 : cx
      cz = cz < 1 ? 1 : cz > gh - 2 ? gh - 2 : cz
      const c = cz * gw + cx
      cellOf[i] = c
      const y = layers[layer[i]]
      y.start[c]++
      if (c < y.lo) y.lo = c
      if (c > y.hi) y.hi = c
      if (big[i]) bigs.push(i)
    }
    for (let l = 0; l < 4; l++) {
      if (!this.count[l]) continue
      const y = layers[l], s = y.start
      let sum = 0
      for (let c = y.lo; c <= y.hi; c++) { sum += s[c]; s[c] = sum }
      s.fill(sum, y.hi + 1)
      y.n = sum
    }
    for (let i = n - 1; i >= 0; i--) {
      if (!alive[i] || act[i] === FLY) continue
      const l = layers[layer[i]]
      l.items[--l.start[cellOf[i]]] = i
    }
  }

  private separate(l: Layer) {
    const { items, start, n } = l, { x, z, r, w, big, gw, cellOf } = this
    // The people lie sorted by cell, so the empty cells between them need no look.
    for (let a = 0; a < n;) {
      const c = cellOf[items[a]], a1 = start[c + 1], right = start[c + 2], b0 = start[c + gw - 1], b1 = start[c + gw + 2]
      for (; a < a1; a++) {
        const i = items[a]
        if (big[i]) continue
        for (let b = a + 1; b < right; b++) push(i, items[b])
        for (let b = b0; b < b1; b++) push(i, items[b])
      }
    }
    function push(i: number, j: number) {
      if (big[j]) return
      const dx = x[j] - x[i], dz = z[j] - z[i], min = r[i] + r[j], d2 = dx * dx + dz * dz
      if (d2 >= min * min) return
      const wi = w[i], wj = w[j], d = Math.sqrt(d2)
      if (d < 1e-3) { x[i] -= .02; x[j] += .02; return }
      const k = (min - d) / d * .85 / (wi + wj)
      x[i] -= dx * k * wi; z[i] -= dz * k * wi
      x[j] += dx * k * wj; z[j] += dz * k * wj
    }
  }

  /** Giants part the crowd: small bodies step aside for one that is shouldering forward and close up behind it. */
  private separateBig(dt: number) {
    const { x, z, r, w, big, bigs, layer, layers, gw, vx, vz, barge, hd } = this
    for (let a = 0; a < bigs.length; a++) {
      const i = bigs[a], l = layers[layer[i]]
      const forward = dt > 0 && barge[i] ? 2.2 : 0
      const reach = r[i] + .6 + forward
      const dirX = Math.sin(hd[i]), dirZ = Math.cos(hd[i])
      const cx0 = Math.max(1, ((x[i] - reach + MARGIN) / CELL) | 0), cx1 = Math.min(gw - 2, ((x[i] + reach + MARGIN) / CELL) | 0)
      const cz0 = Math.max(1, ((z[i] - reach + MARGIN) / CELL) | 0), cz1 = Math.min(this.gh - 2, ((z[i] + reach + MARGIN) / CELL) | 0)
      for (let cz = cz0; cz <= cz1; cz++) {
        const from = l.start[cz * gw + cx0], to = l.start[cz * gw + cx1 + 1]
        for (let b = from; b < to; b++) {
          const j = l.items[b]
          if (big[j]) continue
          const dx = x[j] - x[i], dz = z[j] - z[i], d2 = dx * dx + dz * dz
          if (forward) {
            const along = dx * dirX + dz * dirZ, side = dx * dirZ - dz * dirX
            if (along > -.3 && along < r[i] + forward && Math.abs(side) < r[i] + r[j] + .25) {
              const s = (Math.abs(side) < .05 ? (j & 1 ? 1 : -1) : Math.sign(side)) * 2.6 * dt
              x[j] += dirZ * s; z[j] -= dirX * s
              vx[j] *= .9; vz[j] *= .9
            }
          }
          const min = r[i] + r[j]
          if (d2 >= min * min || d2 < 1e-6) continue
          const d = Math.sqrt(d2), k = (min - d) / d * .9 / (w[i] + w[j])
          x[i] -= dx * k * w[i]; z[i] -= dz * k * w[i]
          x[j] += dx * k * w[j]; z[j] += dz * k * w[j]
        }
      }
      for (let b = a + 1; b < bigs.length; b++) {
        const j = bigs[b]
        if ((layer[i] ^ layer[j]) & 2) continue
        const dx = x[j] - x[i], dz = z[j] - z[i], min = r[i] + r[j], d2 = dx * dx + dz * dz
        if (d2 >= min * min || d2 < 1e-6) continue
        const d = Math.sqrt(d2), k = (min - d) / d * .7 / (w[i] + w[j])
        x[i] -= dx * k * w[i]; z[i] -= dz * k * w[i]
        x[j] += dx * k * w[j]; z[j] += dz * k * w[j]
      }
    }
  }

  private beat = 0
  /** Finds the opponent each body has within reach of its weapon, if any. Whoever is already fighting somebody sticks to him. */
  private meet() {
    const { n, foe, foeGap, count, layers, x, z, r, big, bigs, gw, cellOf, layer, reach: far, was, alive, act } = this
    for (let i = 0; i < n; i++) { was[i] = foe[i]; foe[i] = -1; foeGap[i] = 9 }
    const touch = (i: number, j: number) => {
      const ri = far[i], rj = far[j], min = r[i] + r[j] + (ri > rj ? ri : rj)
      const dx = x[j] - x[i], dz = z[j] - z[i], d2 = dx * dx + dz * dz
      if (d2 >= min * min) return
      const d = Math.sqrt(d2), gap = d - r[i] - r[j]
      if (gap < ri) { const g = was[i] === j ? gap - .3 : gap; if (g < foeGap[i]) { foe[i] = j; foeGap[i] = g } }
      if (gap < rj) { const g = was[j] === i ? gap - .3 : gap; if (g < foeGap[j]) { foe[j] = i; foeGap[j] = g } }
      if (gap < ROOM && d > 1e-3) {
        const k = (ROOM - gap) / d * .5, wi = this.w[i] / (this.w[i] + this.w[j])
        x[i] -= dx * k * wi; z[i] -= dz * k * wi
        x[j] += dx * k * (1 - wi); z[j] += dz * k * (1 - wi)
      }
    }
    for (let side = 0; side < 4; side += 2) {
      if (!count[side] || !count[side + 1]) continue
      const allies = layers[side + 1], foes = layers[side]
      for (let a = 0; a < allies.n; a++) {
        const i = allies.items[a]
        if (big[i]) continue
        const c = cellOf[i]
        for (let row = c - gw; row <= c + gw; row += gw) {
          for (let b = foes.start[row - 1], e = foes.start[row + 2]; b < e; b++) if (!big[foes.items[b]]) touch(i, foes.items[b])
        }
      }
    }
    for (let a = 0; a < bigs.length; a++) {
      const i = bigs[a], other = layer[i] ^ 1
      if (!count[other]) continue
      const l = layers[other], reach = r[i] + .7 + far[i]
      const cx0 = Math.max(1, ((x[i] - reach + MARGIN) / CELL) | 0), cx1 = Math.min(gw - 2, ((x[i] + reach + MARGIN) / CELL) | 0)
      const cz0 = Math.max(1, ((z[i] - reach + MARGIN) / CELL) | 0), cz1 = Math.min(this.gh - 2, ((z[i] + reach + MARGIN) / CELL) | 0)
      for (let cz = cz0; cz <= cz1; cz++) {
        for (let b = l.start[cz * gw + cx0], e = l.start[cz * gw + cx1 + 1]; b < e; b++) if (!big[l.items[b]]) touch(i, l.items[b])
      }
      for (let b = 0; b < bigs.length; b++) if (layer[bigs[b]] === other && layer[i] & 1) touch(i, bigs[b])
    }
    // Long shafts reach over the heads of those in front, further than the neighbouring cells.
    this.beat++
    for (let i = 0; i < n; i++) {
      if (!alive[i] || far[i] <= LONG || foe[i] >= 0 || big[i] || act[i] >= REEL) continue
      const j = was[i]
      if (j >= 0 && alive[j] && (i + this.beat) % 3) { if (dist(x[j] - x[i], z[j] - z[i]) < r[i] + r[j] + far[i]) foe[i] = j }
      else if (count[layer[i] ^ 1] && (i + this.beat) % 3 === 0) foe[i] = this.nearest(layer[i] ^ 1, x[i], z[i], r[i] + far[i])
    }
  }

  /** Keeps bodies out of rock, water, buildings and walls, and notes what the horde is pushing against. */
  private hold() {
    const { n, alive, layer, x, z, pz, px, r, touch, touchId, nose, ground } = this
    const { sdf, sw, sh, w, h, occ, nearWall, boxes, planks } = ground
    for (let i = 0; i < n; i++) {
      if (!alive[i] || layer[i] > 1) continue
      touch[i] = TOUCH_NONE
      const fx = x[i] * 2, fz = z[i] * 2
      if (fz < 0) continue
      // Whoever is still outside a side gate stays outside until it has run in.
      if (x[i] < .4) { if (px[i] < .4) continue; x[i] = .4 }
      else if (x[i] > w - .4) { if (px[i] > w - .4) continue; x[i] = w - .4 }
      if (z[i] > h - .4) z[i] = h - .4
      const rr = r[i] < TERRAIN_R ? r[i] : TERRAIN_R
      if (fx >= 1 && fz >= 1 && fx < sw - 2 && fz < sh - 2) {
        const a = fx | 0, b = fz | 0, tx = fx - a, tz = fz - b, k = b * sw + a
        const s0 = sdf[k] + (sdf[k + 1] - sdf[k]) * tx, s1 = sdf[k + sw] + (sdf[k + sw + 1] - sdf[k + sw]) * tx
        const d = s0 + (s1 - s0) * tz
        if (d < rr) {
          const gx = (sdf[k + 1] - sdf[k]) * (1 - tz) + (sdf[k + sw + 1] - sdf[k + sw]) * tz, gz = s1 - s0
          const l = dist(gx, gz)
          if (l > .02) { x[i] += gx / l * (rr - d); z[i] += gz / l * (rr - d) }
        }
      }
      const cx = x[i] | 0, cz = z[i] | 0
      const body = layer[i] ? Math.min(r[i], SIDEWAYS) : r[i] * (r[i] > 1 ? .8 : 1)
      const x0 = Math.max(0, (x[i] - body) | 0), x1 = Math.min(w - 1, (x[i] + body) | 0)
      const z0 = Math.max(0, (z[i] - body) | 0), z1 = Math.min(h - 1, (z[i] + body) | 0)
      let last = 0
      for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
        const id = occ[gz * w + gx]
        if (!id || id === last) continue
        last = id
        const box = boxes.get(id - 1)
        if (!box) continue
        const dx = x[i] - box.x, dz = z[i] - box.z
        const ox = Math.abs(dx) - box.hx, oz = Math.abs(dz) - box.hz
        if (ox >= body || oz >= body) continue
        if (ox <= 0 && oz <= 0) {
          // Inside: leave by the nearest face.
          if (ox > oz) x[i] = box.x + Math.sign(dx || 1) * (box.hx + body)
          else z[i] = box.z + Math.sign(dz || 1) * (box.hz + body)
        } else {
          const nx = Math.max(0, ox) * Math.sign(dx), nz = Math.max(0, oz) * Math.sign(dz), d = dist(nx, nz)
          if (d >= body) continue
          x[i] += nx / d * (body - d); z[i] += nz / d * (body - d)
        }
        if (!layer[i]) { touch[i] = TOUCH_BOX; touchId[i] = id - 1 }
      }
      // Only the horde is held by the hero's walls. Defenders vault over them.
      if (!layer[i] && planks.length && cx >= 0 && cx < w && cz >= 0 && cz < h && nearWall[cz * w + cx]) {
        const near = Math.min(body, 1.3)
        for (let k = 0; k < planks.length; k++) {
          const p = planks[k]
          if (plankDistance(p, x[i], z[i]) >= near) continue
          const dx = x[i] - p.x, dz = z[i] - p.z
          const u = dx * p.c + dz * p.s, v = -dx * p.s + dz * p.c
          const was = -(px[i] - p.x) * p.s + (pz[i] - p.z) * p.c
          if (Math.abs(u) <= p.half) {
            const side = Math.abs(was) > .05 ? Math.sign(was) : Math.sign(v) || 1
            const move = side * (p.thick + near) - v
            x[i] -= p.s * move; z[i] += p.c * move
          } else {
            const cu = Math.sign(u) * p.half, cv = Math.max(-p.thick, Math.min(p.thick, v))
            const eu = u - cu, ev = v - cv, d = dist(eu, ev)
            if (d < near && d > 1e-3) {
              const m = (near - d) / d
              x[i] += (p.c * eu - p.s * ev) * m; z[i] += (p.s * eu + p.c * ev) * m
            }
          }
          touch[i] = TOUCH_WALL
          touchId[i] = p.id
        }
      }
      if (nose[i] && planks.length) this.bump(i)
    }
  }
  /** A ram or a wagon stops with its front at a wall, long before its middle gets there. */
  private bump(i: number) {
    const { x, z, hd, nose, touch, touchId, ground } = this, { nearWall, planks } = ground
    const fx = x[i] + Math.sin(hd[i]) * nose[i], fz = z[i] + Math.cos(hd[i]) * nose[i]
    if (!ground.inside(fx, fz) || !nearWall[ground.cell(fx, fz)]) return
    for (const p of planks) {
      if (Math.abs((fx - p.x) * p.c + (fz - p.z) * p.s) > p.half) continue
      const side = (z[i] - p.z) * p.c - (x[i] - p.x) * p.s < 0 ? -1 : 1, deep = p.thick - side * ((fz - p.z) * p.c - (fx - p.x) * p.s)
      if (deep <= 0) continue
      // Softly, for a wall may go up right in front of it.
      const m = Math.min(deep, .12) * side
      x[i] -= p.s * m; z[i] += p.c * m
      touch[i] = TOUCH_WALL
      touchId[i] = p.id
    }
  }

  /** Collects bodies of a layer whose edge lies within a circle. Returns how many; they are listed in `found`. */
  around(layer: number, cx: number, cz: number, reach: number) {
    if (!this.count[layer]) return 0
    const { gw, gh, found, x, z, r, alive } = this, l = this.layers[layer]
    const pad = reach + 2
    const x0 = Math.max(0, ((cx - pad + MARGIN) / CELL) | 0), x1 = Math.min(gw - 1, ((cx + pad + MARGIN) / CELL) | 0)
    const z0 = Math.max(0, ((cz - pad + MARGIN) / CELL) | 0), z1 = Math.min(gh - 1, ((cz + pad + MARGIN) / CELL) | 0)
    let n = 0
    for (let gz = z0; gz <= z1; gz++) {
      for (let b = l.start[gz * gw + x0], e = l.start[gz * gw + x1 + 1]; b < e; b++) {
        const i = l.items[b]
        if (!alive[i]) continue
        const dx = x[i] - cx, dz = z[i] - cz, m = reach + r[i] * .7
        if (dx * dx + dz * dz <= m * m) found[n++] = i
      }
    }
    return n
  }
  nearest(layer: number, cx: number, cz: number, reach: number) {
    if (!this.count[layer]) return -1
    const { gw, gh, x, z, r, alive } = this, l = this.layers[layer]
    const x0 = Math.max(0, ((cx - reach + MARGIN) / CELL) | 0), x1 = Math.min(gw - 1, ((cx + reach + MARGIN) / CELL) | 0)
    const z0 = Math.max(0, ((cz - reach + MARGIN) / CELL) | 0), z1 = Math.min(gh - 1, ((cz + reach + MARGIN) / CELL) | 0)
    let best = -1, bd = reach
    for (let gz = z0; gz <= z1; gz++) {
      for (let b = l.start[gz * gw + x0], e = l.start[gz * gw + x1 + 1]; b < e; b++) {
        const i = l.items[b]
        if (!alive[i]) continue
        const d = dist(x[i] - cx, z[i] - cz) - r[i]
        if (d < bd) { bd = d; best = i }
      }
    }
    return best
  }
  /** How crowded a spot is, counted over the nine cells around it. */
  density(layer: number, cx: number, cz: number) {
    if (!this.count[layer]) return 0
    const { gw, gh } = this, s = this.layers[layer].start
    const gx = ((cx + MARGIN) / CELL) | 0, gz = ((cz + MARGIN) / CELL) | 0
    if (gx < 1 || gz < 1 || gx > gw - 2 || gz > gh - 2) return 0
    let n = 0
    for (let k = gz - 1; k <= gz + 1; k++) n += s[k * gw + gx + 2] - s[k * gw + gx - 1]
    return n
  }
}
