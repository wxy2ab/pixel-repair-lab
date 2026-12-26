// The twelve spells of the great bosses, from the first sign to the last spark. `gather` is drawn anew in every frame while he prepares:
// whatever hovers then is told how far he is, so that it hangs ready, aims and comes down in the very moment the rules speak of. `blow` is
// that moment. What everything is made of he brings along himself.
import { samplePath } from '../../hero-towers/engine'
import type { BossArt, BossAspect, BossZone } from '../../hero-towers/bossDuels'
import type { Model } from '../scene/cast'
import { SHIELD } from '../scene/domes'
import { ink } from '../scene/fx'
import { CHEVRON, LANE, RING, RIPPLE, SPIRAL } from '../scene/marks'
import { DUST, GLOW, HEART, WISP } from '../scene/motes'
import { WINDY } from '../scene/strands'
import type { Matter } from './duelsMatter'
import { fract, type Held, phase, type Props, type Spot } from './duelsProps'
import type { Foe } from './foes'
import { clamp, cos, ease, hypot, max, min, type Piece, random, sin, some, springy, type World } from './world'

const TAU = Math.PI * 2, { atan2, sqrt, round } = Math
/** One spell of one boss. */
export interface Show {
  readonly id: number; readonly f: Foe | undefined; readonly art: BossArt; readonly aspect: BossAspect; readonly m: Matter; readonly tier: number; readonly phase: number; readonly seed: number; /** How large things of his are: he himself is a giant. */ big: number
  readonly zones: readonly BossZone[]; readonly pads: readonly number[]; readonly roads: readonly number[]; readonly partners: readonly number[]; readonly land?: number; readonly path: number
  /** He calls, wards or hastens his own people instead of hurting anybody. */ readonly support: boolean
  /** A siege comes afterwards by the common way: only the preparation is ours. */ readonly siege: boolean
  /** How far he is, seconds left, how far his circle has turned. */ k: number; left: number; spin: number
  /** Where he is and how large. */ x: number; y: number; z: number; tall: number; wide: number; yaw: number; dist: number; /** The spot he fights from; a giant's body stands behind it. */ ex: number; ez: number; readonly hands: Spot[]
  readonly held: Held[]
}
interface Art { gather(p: Props, s: Show): void; blow(p: Props, s: Show): void; land?(p: Props, s: Show): void }
const lin = (c: number) => ink(c).l
const at = { x: 0, z: 0, dx: 0, dz: 1 }
/** Something that hovers as long as he prepares, and falls if somebody stops him. */
export function hold(p: Props, s: Show, model: Model, x: number, y: number, z: number, more: Piece) { const size = more.size ?? 1; if (size < .03) return; p.w.piece(model, x, y, z, { side: 1, ...more }); s.held.push({ model, x, y, z, size }) }
function aim(p: Props, s: Show, model: Model, x: number, y: number, z: number, dx: number, dy: number, dz: number, more: Piece) { const size = more.size ?? 1; if (size < .03) return; p.w.flying(model, x, y, z, dx, dy, dz, { side: 1, ...more }); s.held.push({ model, x, y, z, size }) }

/** Spikes in rings round a spot, from the middle outwards. `open` is how much of the circle they fill, about the direction `from`. */
export function thicket(p: Props, m: Matter, x: number, z: number, r: number, { rings = 3, size = 1, lean = .36, long = 1.25, late = 0, from = 0, open = TAU, thick = 1, start = .38 }: { rings?: number; size?: number; lean?: number; long?: number; late?: number; from?: number; open?: number; thick?: number; start?: number } = {}) {
  for (let q = 0; q < rings; q++) {
    const d = r * (rings === 1 ? .9 : start + (.95 - start) * q / (rings - 1)), many = max(3, round((3 + d * 2.9) * thick * open / TAU)), big = size * (1 - .13 * q)
    for (let k = 0; k < many; k++) { const a = from - open / 2 + (k + .5 + some(.5)) / many * open + (open > 6 ? q * .5 : 0), e = d * (.93 + random() * .14); p.stand(m.arms.spikes[(k + q) % 2], x + cos(a) * e, z + sin(a) * e, { yaw: a, lean: lean * (.6 + random() * .8), size: big * (.72 + random() * .5), late: late + q * .06 + random() * .03, long: long + random() * .45, leave: m.leave, off: k % (m.leave === 'splash' ? 2 : 3) ? undefined : (u, v) => m.chip(p.w, u, .25, v, .5) }) }
  }
}
/** The ground shakes, and what he is made of breaks out of it. */
export function slam(p: Props, s: Show, x: number, z: number, r: number, much = 1, more: Parameters<typeof thicket>[5] = {}) {
  const { w } = p, { m, tier, big } = s, { fx } = w; m.burst(w, x, z, r * .9, (.8 + .3 * tier) * much); thicket(p, m, x, z, r, { size: 1.42 * big, rings: 2, start: .56, ...more }); fx.shell(x, 0, z, r * 1.08, m.main, .36, .5, 'blast', .7 * much); fx.ring(x, z, .4, r * 1.5, m.pale, .42, 1.3); fx.ring(x, z, .3, r * 1.12, m.main, .62, 1.1, .06); m.scar(w, x, z, r * 1.12, 7)
  // A wall of dust runs outwards, and pieces fly as high as he is tall.
  for (let k = fx.some(9 * much * tier ** .5); k > 0; k--) { const a = random() * TAU, v = r * (1.1 + random() * .9); fx.motes.add(DUST, x + cos(a) * r * .6, .25, z + sin(a) * r * .6, cos(a) * v, .5 + random() * .8, sin(a) * v, .9 + random() * .7, .3 * big, 1.25 * big, -.05, 2.2, m.dust, .55) }
  for (let k = fx.some((2 + 2.4 * tier) * much); k > 0; k--) { const a = random() * TAU, v = 2.5 + random() * 4; w.debris.toss(m.arms.lump, x + cos(a) * r * .5, .4, z + sin(a) * r * .5, cos(a) * v, 5.5 + random() * 4.5, sin(a) * v, { size: (.2 + random() * .32) * big, life: 1.7 + random() * .7, spin: 8, bounce: .3, side: 1 }) }
  w.shake((.14 + .1 * tier) * much); w.land.stir(x, z, r * 1.2, 1, w.now)
}
/** He is gone, and what is left of him where he stood dissolves into light. */
function fade(p: Props, s: Show, f: Foe) { const n = Float32Array.from(f.actor.n), { form } = f.actor; p.play(.55, k => p.image(form, n, n[0], n[1] + k * .35, n[2], { tone: s.m.main, much: .5 + .5 * k, gone: .08 + .92 * k, shade: false, size: 1 + .06 * k })) }
/** Where the road goes at a spot, and which way. */
const road = (w: World, s: Show, d: number) => { const path = w.engine.paths[s.path]; if (path) samplePath(path, max(0, min(path.length, d)), at); return at }

// ---- darts ----------------------------------------------------------------------------------------------------------------
const FLIGHT = .44, GAP = .04
const darts = (s: Show) => s.zones.length * (2 + s.tier)
function mark(s: Show, j: number, out: { x: number; z: number }) { const n = s.zones.length, z = s.zones[j % n], own = Math.floor(j / n), a = j * 2.4 + s.seed * 6, d = own ? z.r * .66 * sqrt(fract(j * .618 + .3)) : 0; out.x = z.x + cos(a) * d; out.z = z.z + sin(a) * d }
const goal = { x: 0, z: 0 }
/** One of his missiles, so many seconds before or after the spell is spoken. */
function missile(p: Props, s: Show, j: number, n: number, tau: number, held: boolean) {
  const { w } = p, { m } = s, { now } = w, u = clamp(1 - (j * GAP - tau) / FLIGHT), q = n > 1 ? j / (n - 1) - .5 : 0, ax = cos(s.yaw), az = sin(s.yaw), spread = 1.4 + s.wide * .9 + s.big * .5, born = springy((s.k - .04 - .55 * j / n) / .1), size = .82 * s.big * (tau > 0 ? 1 : max(0, born)); if (size < .03) return
  mark(s, j, goal); const hx = s.x - az * q * spread - ax * .35, hy = s.y + s.tall + .3 + cos(q * Math.PI) * .6 + sin(now * 3 + j) * .05, hz = s.z + ax * q * spread - az * .35, dx = goal.x - hx, dy = .1 - hy, dz = goal.z - hz
  if (u <= 0) { const t = phase(s.k, .5, .85), l = hypot(dx, hypot(dy, dz)) || 1, back = phase(s.left, .16, 0) * .25; aim(p, s, m.arms.dart, hx - dx / l * back, hy - dy / l * back, hz - dz / l * back, -az * q * .9 * (1 - t) + dx / l * t, (1 - t) + dy / l * t, ax * q * .9 * (1 - t) + dz / l * t, { size, seed: fract(j * .37) }); if (w.often(3)) w.fx.motes.add(GLOW, hx, hy, hz, 0, 0, 0, .3, .1, .4 * size, 0, 0, m.pale, .6); return }
  const v = u * u * .3 + u * .7, arc = .9 + .12 * l3(dx, dz), x = hx + dx * v, y = hy + dy * v + 4 * arc * v * (1 - v), z = hz + dz * v; if (held) s.held.push({ model: m.arms.dart, x, y, z, size })
  w.flying(m.arms.dart, x, y, z, dx, dy + 4 * arc * (1 - 2 * v), dz, { size, side: 1, seed: fract(j * .37), roll: now * 5 }); m.trail(w, x, y, z, size)
}
const l3 = (x: number, z: number) => min(9, hypot(x, z))

// ---- seals on towers ------------------------------------------------------------------------------------------------------------
/** Something of his comes down on a tower and shuts it. */
export function seals(p: Props, s: Show, danger: readonly [number, number, number]) {
  const { w } = p, { m, k } = s, { marks, strands } = w.fx
  for (const [i, pad] of s.pads.entries()) {
    const spot = w.engine.level.map.pads[pad]; if (!spot) continue; const top = w.engine.towers[pad] ? w.towers.tallAt(pad) : .4, y = top + .35 + 2.9 * (1 - phase(k, .1, 1)) + sin(w.now * 2 + i) * .04, size = 1.06 * springy((k - .04) / .22)
    hold(p, s, m.arms.seal, spot.x, y, spot.z, { yaw: s.spin * .8 + i, size }); marks.put(RING, spot.x, spot.z, 1.32, danger, 1.1, { own: 4, own2: .35 }); marks.put(RING, spot.x, spot.z, 1.02, lin(m.main), .5 + .5 * k, { own: 9, own2: -.5 })
    for (let j = 0; j < 3; j++) { const a = s.spin * .8 + j / 3 * TAU; strands.span(spot.x + cos(a) * .92 * size, y, spot.z + sin(a) * .92 * size, spot.x + cos(a) * 1.05, .05, spot.z + sin(a) * 1.05, .05 + .03 * k, lin(m.main), .3 + .5 * k, m.vein, 0, j * .3) }
    if (w.often(9 * k)) { const a = random() * TAU; w.fx.motes.add(WISP, spot.x + cos(a) * .95, y, spot.z + sin(a) * .95, 0, -1.2, 0, .7, .14, .05, 0, .3, m.main, .8) }
    const hand = s.hands[i % s.hands.length]; if (hand && k > .1) strands.span(hand[0], hand[1], hand[2], spot.x, y, spot.z, .045 + .05 * k, lin(m.main), .5 * k, m.vein, -.08, i * .2)
  }
}
/** The seal lies on the roof for so many seconds and then breaks. */
function stamp(p: Props, s: Show, seconds: number) {
  const { w } = p, { m } = s
  for (const [i, pad] of s.pads.entries()) {
    const spot = w.engine.level.map.pads[pad]; if (!spot) continue; const top = w.engine.towers[pad] ? w.towers.tallAt(pad) : .4
    w.fx.shell(spot.x, 0, spot.z, 1.35, m.main, .6, max(.8, top / 1.35), 'hush', .7); w.fx.ring(spot.x, spot.z, .4, 1.9, m.pale, .45, 1.1, .05); m.chip(w, spot.x, top + .2, spot.z, 1.6); w.fx.flash(spot.x, top, spot.z, 3, m.main, .3, .8); w.shake(.12)
    p.play(seconds, (k, t) => {
      const down = ease(t / .1), y = top + .35 - .28 * down + (t < .3 ? sin(t * 30) * .05 * (1 - t / .3) : 0), a0 = s.spin * .8 + i + t * .5, out = clamp((k - .93) / .07); w.piece(m.arms.seal, spot.x, y + out * .3, spot.z, { yaw: a0, size: 1.06 * (1 - out * .3), side: 1 })
      for (let j = 0; j < 4; j++) { const a = a0 + j / 4 * TAU; w.fx.strands.span(spot.x + cos(a) * .95, y, spot.z + sin(a) * .95, spot.x + cos(a) * 1.02, .05, spot.z + sin(a) * 1.02, .08, lin(m.main), .9 * (1 - out), m.cord, 0, j * .27) } w.fx.marks.put(RING, spot.x, spot.z, 1.12, lin(m.main), .8 * (1 - out), { own: 6, own2: .3 }); if (w.often(5)) m.breath(w, spot.x, top * .7, spot.z, .7)
    }, 0, () => { m.chip(w, spot.x, top + .3, spot.z, 1.6); p.drop([0, 1, 2].map(j => ({ model: m.arms.lump, x: spot.x + cos(j * 2.1) * .7, y: top + .2, z: spot.z + sin(j * 2.1) * .7, size: .26 })), () => {}) })
  }
}

// ---- everything else ----------------------------------------------------------------------------------------------------------------
/** A posse of his own people who are to get something: those in the circle. */
const company = (w: World, s: Show, most: number) => { const out: Foe[] = []; for (const f of w.foes.all.values()) if (!f.e.dead && f.e.id !== s.id && s.zones.some(z => hypot(f.e.x - z.x, f.e.z - z.z) <= z.r) && out.push(f) >= most) break; return out }
/** How large a gate he opens: soldiers have to come through it, and it must not look like a toy beside him. */
const gate = (s: Show) => .78 + .44 * s.big
export const ARTS: Readonly<Record<BossArt, Art>> = {
  // Chunks rise out of the ground around him and come down with his fists.
  crush: {
    gather(p, s) {
      const { w } = p, { m } = s
      for (const [i, z] of s.zones.entries()) {
        const n = round((4 + s.tier * 3) * min(1, z.r / 2.4)), down = s.left < .13 ? (s.left / .13) ** 2 : 1
        for (let j = 0; j < n; j++) {
          const a = j * 2.4 + s.seed * 6 + i, own = hypot(z.x - s.ex, z.z - s.ez) < 1.2, d = own ? z.r * (.78 + .3 * fract(j * .41)) : z.r * .9 * sqrt((j + .7) / n), up = phase(s.k, .05 + .45 * j / n, .45 + .45 * j / n), size = (.42 + .4 * fract(j * .618)) * s.big, high = (up * (.8 + 1.5 * fract(j * .37)) * s.big + sin(w.now * 3.4 + j) * .08 * up) * down, x = z.x + cos(a) * d, y = high - size * .55 * (1 - up), q = z.z + sin(a) * d
          if (up <= 0) continue; hold(p, s, m.arms.lump, x, y, q, { size: size * min(1, .5 + up), yaw: j + w.now * .6 * up, pitch: j * 2 + w.now * .4 * up }); w.fx.marks.shade(x, q, size * .6, .3 * up); if (up < .9 && w.often(5)) m.chip(w, x, .1, q, .3)
        }
      }
    },
    blow(p, s) { for (const [i, z] of s.zones.entries()) p.w.fx.after(i * .1, () => slam(p, s, z.x, z.z, z.r, i ? .8 : 1.1)) },
  },
  // A fan of missiles over his shoulders; one after the other they find those he has marked.
  volley: {
    gather(p, s) { const n = darts(s); for (let j = 0; j < n; j++) missile(p, s, j, n, -s.left, true) },
    blow(p, s) {
      const { w } = p, { m } = s, n = darts(s), many = s.zones.length; p.play(GAP * n + .02, (_, t) => { for (let j = 0; j < n; j++) if (t < j * GAP) missile(p, s, j, n, t, false) })
      for (let j = 0; j < n; j++) { const spot = { x: 0, z: 0 }, z = s.zones[j % many]; mark(s, j, spot); w.fx.after(j * GAP, () => {
        if (j < many) { m.burst(w, z.x, z.z, z.r * .82, .75 + .25 * s.tier); m.scar(w, z.x, z.z, z.r * .85, 6); w.fx.ring(z.x, z.z, .3, z.r * 1.1, m.pale, .5, 1); w.shake(.14 + .06 * s.tier); w.land.stir(z.x, z.z, z.r, .8, w.now) } else { m.chip(w, spot.x, .25, spot.z, 1.3); w.fx.skirt(spot.x, spot.z, .6, 4) }
        p.stand(m.arms.dart, spot.x, spot.z, { y: .3 * s.big, yaw: atan2(spot.z - s.z, spot.x - s.x), lean: .95 + some(.3), size: .82 * s.big, grow: .02, long: 1.5 + random() * .5, leave: m.leave })
      }) }
    },
  },
  // Splinters circle him ever closer; then they are let go, and the ground opens in a ring.
  nova: {
    gather(p, s) {
      const { w } = p, { m } = s
      for (const [i, z] of s.zones.entries()) {
        const own = hypot(z.x - s.ex, z.z - s.ez) < 1.2, n = own ? 8 + 2 * s.tier : 5, far = z.r * .95, near = own ? s.wide * .5 + .4 : z.r * .3, d = far + (near - far) * ease(s.k); w.fx.marks.put(RIPPLE, z.x, z.z, z.r, lin(m.main), .8, { share: 1 - fract(w.now * (.7 + s.k)) })
        for (let j = 0; j < n; j++) { const a = s.spin * (own ? 1.3 : -1) + j / n * TAU + i, y = .3 * s.big + (own ? .9 * s.big : .3) * ease(s.k) + sin(a * 2 + w.now * 3) * .12, size = (own ? .42 : .28) * springy((s.k - .03 * j) / .15) * s.big; hold(p, s, m.arms.lump, z.x + cos(a) * d, y, z.z + sin(a) * d, { size, yaw: a, pitch: w.now * 3 + j }); if (own && w.often(8 * s.k)) m.trail(w, z.x + cos(a) * d, y, z.z + sin(a) * d, .5) }
      }
    },
    blow(p, s) {
      const { w } = p, { m } = s
      for (const [i, z] of s.zones.entries()) w.fx.after(i * .12, () => {
        m.burst(w, z.x, z.z, z.r * .72, .75 + .25 * s.tier); w.fx.shell(z.x, 0, z.z, z.r * 1.05, m.main, .42, .4, 'wave', .9); w.fx.ring(z.x, z.z, .3, z.r * 1.2, m.pale, .45, 1.2); m.scar(w, z.x, z.z, z.r * .85, 6); w.shake(.15 + .08 * s.tier); w.land.stir(z.x, z.z, z.r * 1.1, 1, w.now)
        const n = 10 + s.tier * 2, turn = random() * 6; p.play(.26, k => { const e = 1 - (1 - k) ** 2, d = z.r * (.15 + .8 * e); for (let j = 0; j < n; j++) { const a = turn + j / n * TAU, x = z.x + cos(a) * d, y = .7 * (1 - k * k) + .1, q = z.z + sin(a) * d; w.flying(m.arms.dart, x, y, q, cos(a), -.2 * k, sin(a), { size: .62 * s.big, side: 1 }); m.trail(w, x, y, q, .8) } })
        thicket(p, m, z.x, z.z, z.r, { rings: 2, start: .62, size: .86 * s.big, late: .16, lean: .55, long: 1 })
        const next = s.zones[i + 1]; if (next) for (let j = 1; j < 6; j++) { const u = j / 6; p.stand(m.arms.spikes[j % 2], z.x + (next.x - z.x) * u + some(.4), z.z + (next.z - z.z) * u + some(.4), { yaw: atan2(next.z - z.z, next.x - z.x), lean: .5, size: (.6 + random() * .4) * s.big, late: j * .02, long: 1, leave: m.leave }) }
      })
    },
  },
  // Ribs peep out of the ground round somebody and close over him.
  bind: {
    gather(p, s) {
      const { w } = p, { m } = s
      for (const [i, z] of s.zones.entries()) { const n = 6 + min(2, s.tier); for (let j = 0; j < n; j++) { const a = j / n * TAU + s.seed * 6 + i, up = .1 + .3 * phase(s.k, .05 + .4 * j / n, .5 + .4 * j / n), size = z.r * .92; hold(p, s, m.arms.rib, z.x + cos(a) * z.r * .84, -size * (1 - up) * 1.05 + sin(w.now * 9 + j) * .02 * s.k, z.z + sin(a) * z.r * .84, { yaw: a + Math.PI, pitch: .55, size }) } const hand = s.hands[i % s.hands.length]; if (hand) w.fx.strands.span(hand[0], hand[1], hand[2], z.x, .15, z.z, .05 + .05 * s.k, lin(m.main), .55 * s.k, m.vein, -.12, i * .3) }
    },
    blow(p, s) {
      const { w } = p, { m } = s, web = s.f?.model.startsWith('spider')
      for (const [i, z] of s.zones.entries()) {
        const n = 6 + min(2, s.tier), size = z.r * .92; m.burst(w, z.x, z.z, z.r * .6, .5 + .15 * s.tier); w.fx.skirt(z.x, z.z, z.r, 8); w.fx.ring(z.x, z.z, z.r * 1.3, .3, m.pale, .22, 1.2); m.scar(w, z.x, z.z, z.r * .95, 5); w.shake(.16); w.fx.wall(z.x, z.z, z.r * .86, 1.5, m.main, .5, 'fence', .6)
        p.play(1.7, (_, t) => {
          const shut = ease(t / .13), away = clamp((t - 1.38) / .3), up = .4 + .6 * springy(t / .15)
          for (let j = 0; j < n; j++) { const a = j / n * TAU + s.seed * 6 + i; w.piece(m.arms.rib, z.x + cos(a) * z.r * .84, -size * (1 - up) * 1.05 - away * away * size * 1.3 + (t < .4 ? sin(t * 60 + j) * .02 : 0), z.z + sin(a) * z.r * .84, { yaw: a + Math.PI, pitch: .55 - .6 * shut, size, side: 1 }) }
          const fade = min(1, t * 8) * (1 - away); if (fade > 0) for (const [high, wide] of [[.42, 1.02], [.8, .92]] as const) for (let j = 0; j < n; j++) { const a = j / n * TAU + s.seed * 6 + i, b = a + TAU / n, d = z.r * .84 * wide; w.fx.strands.span(z.x + cos(a) * d, high * size, z.z + sin(a) * d, z.x + cos(b) * d, high * size, z.z + sin(b) * d, .11, lin(m.main), fade, web ? 13 : m.cord, .12, j * .19) }
        })
        w.fx.after(1.4, () => { for (let j = 0; j < 4; j++) { const a = j * 1.57 + 1; m.chip(w, z.x + cos(a) * z.r * .7, .6, z.z + sin(a) * z.r * .7, 1) } })
      }
    },
  },
  // His seal sinks on towers and shuts them.
  silence: { gather() {}, blow(p, s) { const { w } = p; stamp(p, s, s.partners.length ? 2 : 2.5); for (const [i, pad] of s.pads.entries()) { const spot = w.engine.level.map.pads[pad], hand = s.hands[i % s.hands.length]; if (spot && hand) w.fx.beam(hand[0], hand[1], hand[2], spot.x, w.towers.tallAt(pad), spot.z, s.m.main, .3, .3, s.m.vein) } for (const z of s.zones) if (!s.pads.some(pad => { const q = w.engine.level.map.pads[pad]; return q && hypot(q.x - z.x, q.z - z.z) < .5 })) slam(p, s, z.x, z.z, z.r, .8, { rings: 2 }) } },
  // He paws the ground; then he is there, and the road is torn up behind him.
  charge: {
    gather(p, s) {
      const { w } = p, { m } = s, end = s.land ?? s.dist + 3, long = max(.5, end - s.dist), n = Math.ceil(long / .8)
      for (let j = 0; j < n; j++) { const u = (j + fract(w.now * 1.8)) / n; if (u > .15 + s.k) continue; road(w, s, s.dist + long * u); w.fx.marks.put(CHEVRON, at.x, at.z, .62, [1, .3, .08], 1.5 * min(1, u * 6, (1 - u) * 6), { turn: atan2(at.dz, at.dx) }) }
      road(w, s, s.dist + long * .5); const { x, z, dx, dz } = at; w.fx.marks.put(LANE, x, z, .95, lin(m.main), .35 + .5 * s.k, { turn: atan2(dz, dx), long: long * .5 / .95 })
      if (w.often(12 * s.k)) { const a = s.yaw + Math.PI + some(1.1); w.fx.motes.add(DUST, s.x + some(s.wide * .6), .1, s.z + some(s.wide * .6), cos(a) * 3, 1 + random(), sin(a) * 3, .6, .16, .6, .4, 2, 0xcbb692, .6); m.trail(w, s.x + cos(a) * .4, .2, s.z + sin(a) * .4, .7) }
    },
    blow(p, s) { const { w } = p, { m, f } = s; if (f) fade(p, s, f); m.chip(w, s.x, .4, s.z, 2.4); w.fx.skirt(s.x, s.z, 1 + s.wide * .5, 14); w.fx.ring(s.x, s.z, .3, 1.6 + s.wide * .5, m.pale, .35, 1); w.shake(.12) },
    land(p, s) { const { w } = p; for (const [i, z] of s.zones.entries()) { road(w, s, s.land ?? s.dist); const way = atan2(at.dz, at.dx); w.fx.after(i * .05, () => slam(p, s, z.x, z.z, z.r, i ? .7 : 1.15, { from: way, open: 3.6, lean: .6, rings: i ? 2 : 3 })) } },
  },
  // Two posts grow at the roadside, and something opens between them.
  summon: {
    gather(p, s) {
      const { w } = p, { m, k } = s, { fx } = w, g = gate(s)
      for (const [i, z] of s.zones.entries()) {
        road(w, s, s.roads[i] ?? s.dist); const { dx, dz } = at, up = springy((k - .06 - i * .08) / .4), size = 1.3 * g, out = 1.02 * g
        for (const q of [-1, 1]) hold(p, s, m.arms.rib, z.x - dz * q * out, -size * 1.15 * (1 - min(1, up)), z.z + dx * q * out, { yaw: atan2(-dx * q, dz * q), size, squash: max(.05, .9 + .1 * up), pitch: .04 * sin(w.now * 2) })
        const wide = (.2 + .75 * ease(k)) * g; fx.marks.put(SPIRAL, z.x, z.z, 1.25 * wide, lin(m.main), 1.1 * k, { turn: w.now * 1.5 }); if (k > .15) { fx.strands.span(z.x, .05, z.z, z.x, 1.75 * g * ease(k), z.z, wide * .95, lin(m.main), .55 * k, m.vein, .04, .2 + i); fx.strands.span(z.x, .05, z.z, z.x, 1.6 * g * ease(k), z.z, wide * .4, lin(m.pale), .6 * k, m.vein, -.04, .6 + i) } m.gather(w, z.x, .9 * g, z.z, 1.6 * g, 10 * k)
      }
    },
    blow(p, s) {
      const { w } = p, { m } = s, g = gate(s), size = 1.3 * g, out = 1.02 * g
      for (const [i, z] of s.zones.entries()) {
        road(w, s, s.roads[i] ?? s.dist); const { dx, dz } = at; m.burst(w, z.x, z.z, z.r * .8, .7 + .2 * s.tier); w.fx.pillar(z.x, z.z, .75 * g, 3.4 * g, m.main, .7, .5); w.fx.ring(z.x, z.z, .2, z.r * 1.1 * g, m.pale, .45, 1)
        p.play(1.3, k => { const fade = clamp((1 - k) * 3), open = 1.1 * fade * g; for (const q of [-1, 1]) w.piece(m.arms.rib, z.x - dz * q * out, -size * 1.2 * (1 - fade) ** 2, z.z + dx * q * out, { yaw: atan2(-dx * q, dz * q), size, side: 1 }); w.fx.strands.span(z.x, .05, z.z, z.x, 1.75 * g, z.z, open * .95, lin(m.main), .9 * fade, m.vein, .04, .2 + i); if (w.often(14 * fade)) m.trail(w, z.x + some(.8 * g), .3 + random() * g, z.z + some(.8 * g), .8) })
      }
    },
  },
  // Shields rise on the rim of his circle and go to everybody within.
  ward: {
    gather(p, s) {
      const { w } = p, { m } = s
      for (const z of s.zones) { const n = 8 + 2 * s.tier, d = z.r * .94; for (let j = 0; j < n; j++) { const a = j / n * TAU + s.spin * .12, up = springy((s.k - .55 * j / n - .04) / .16), size = .84 * s.big; if (up > .02) hold(p, s, m.arms.plate, z.x + cos(a) * d, -size * 1.1 * (1 - up) + .05 + sin(w.now * 2.4 + j) * .04, z.z + sin(a) * d, { yaw: a, pitch: .1, size }) } w.fx.domes.ball(SHIELD, z.x, 0, z.z, d, lin(m.main), .05 + .16 * s.k, { high: .42 }) }
    },
    blow(p, s) {
      const { w } = p, { m } = s
      for (const z of s.zones) {
        const n = 8 + 2 * s.tier, d = z.r * .94, turn = s.spin * .12; w.fx.shell(z.x, 0, z.z, z.r, m.main, .7, .5, 'globe', .8); w.fx.ring(z.x, z.z, z.r, .3, m.pale, .4, 1); w.fx.flash(z.x, 1.4, z.z, z.r * 1.4, m.main, .4, .8)
        p.play(.36, k => { for (let j = 0; j < n; j++) { const a = turn + j / n * TAU + k * 1.4, e = d * (1 - ease(k)) + (s.wide * .6 + .4) * ease(k); w.piece(m.arms.plate, z.x + cos(a) * e, .05 + s.tall * .3 * ease(k), z.z + sin(a) * e, { yaw: a, size: .84 * s.big * (1 - .35 * k), side: 1 }) } })
      }
      const boss = w.foes.get(s.id); for (const f of [...(boss ? [boss] : []), ...company(w, s, 16)]) { const own = f === boss, n = own ? 3 + s.tier : 2, size = own ? .56 * s.big : .4; p.play(3.65, (k, t) => { if (!f.seen || f.e.dead) return; const come = springy(t / .3), out = clamp((k - .9) * 10), d = f.wide * .62 + (own ? .5 : .34); for (let j = 0; j < n; j++) { const a = j / n * TAU + w.now * (own ? 1.1 : 1.7) + f.e.id; w.piece(m.arms.plate, f.x + cos(a) * d, f.y + f.tall * .34 + sin(w.now * 2 + j) * .06, f.z + sin(a) * d, { yaw: a, size: size * come * (1 - out), side: 1 }) } }, own ? .3 : .1 + random() * .2) }
    },
  },
  // A mouth opens under somebody. If it catches him, his life runs along the ground to the boss.
  drain: {
    gather(p, s) {
      const { w } = p, { m, k } = s
      for (const [i, z] of s.zones.entries()) {
        const n = 7 + s.tier; for (let j = 0; j < n; j++) { const a = j / n * TAU + s.seed * 6, up = .12 + .5 * phase(k, .05 + .3 * j / n, .6 + .3 * j / n), size = .92 * s.big * (j % 2 ? .85 : 1.05); hold(p, s, m.arms.spikes[j % 2], z.x + cos(a) * z.r * .9, -size * (1 - up) + sin(w.now * 5 + j) * .03, z.z + sin(a) * z.r * .9, { yaw: a + Math.PI, pitch: .35 - .3 * k, size }) }
        if (w.often(16 * k)) { const a = random() * TAU, d = z.r * sqrt(random()) * .8; w.fx.motes.add(WISP, z.x + cos(a) * d, .1, z.z + sin(a) * d, some(.2), 1, some(.2), .9, .16, .05, 0, .4, m.pale, .9) } const hand = s.hands[i % s.hands.length]; if (hand) w.fx.strands.span(z.x, .2, z.z, hand[0], hand[1], hand[2], .06 + .08 * k, lin(m.main), .6 * k, m.vein, .1, i * .3)
      }
    },
    blow(p, s) {
      const { w } = p, { m } = s, boss = w.foes.get(s.id), full = w.foes.get(s.id)?.e.hp ?? 0
      for (const z of s.zones) {
        const n = 7 + s.tier; w.fx.ring(z.x, z.z, z.r * 1.2, .3, m.pale, .2, 1.2); m.burst(w, z.x, z.z, z.r * .62, .5 + .2 * s.tier); m.scar(w, z.x, z.z, z.r * .85, 5); w.shake(.14)
        p.play(.95, (_, t) => { const shut = ease(t / .1), away = clamp((t - .55) / .4); for (let j = 0; j < n; j++) { const a = j / n * TAU + s.seed * 6, size = 1.1 * s.big * (j % 2 ? .85 : 1.05), d = z.r * (.9 - .24 * shut); w.piece(m.arms.spikes[j % 2], z.x + cos(a) * d, -size * (.38 * (1 - shut) + away * away * 1.1), z.z + sin(a) * d, { yaw: a + Math.PI, pitch: .05 - .75 * shut, size, side: 1 }) } })
        const caught = [...w.allies.all.values()].filter(u => u.seen && hypot(u.x - z.x, u.z - z.z) <= z.r + .3).slice(0, 5)
        const ribbon = (x: number, y: number, q: number, reach: number, late: number) => p.play(.75, k => {
          const to = boss && !boss.e.dead ? boss : null, tx = to?.x ?? s.x, ty = (to?.y ?? s.y) + s.tall * .6, tz = to?.z ?? s.z, head = min(reach, k * 1.5), tail = max(0, k * 1.5 - .75), fade = reach < 1 ? clamp((1 - k) * 2) : 1; if (tail >= head) return; const spot = (u: number): Spot => [x + (tx - x) * u + sin(u * 7 + late * 40) * .22 * sin(u * Math.PI), y + (ty - y) * u + sin(u * Math.PI) * 1.1 - (reach < 1 ? k * k * u * 1.6 : 0), q + (tz - q) * u]
          for (let j = 0; j < 6; j++) { const a = spot(tail + (head - tail) * j / 6), b = spot(tail + (head - tail) * (j + 1) / 6); w.fx.strands.span(a[0], a[1], a[2], b[0], b[1], b[2], .2 * (.4 + .6 * j / 5), lin(m.main), 1.2 * fade, m.vein, 0, j * .1) } const h = spot(head); w.fx.motes.add(GLOW, h[0], h[1], h[2], 0, 0, 0, .05, .3, .3, 0, 0, m.pale, fade)
        }, late, () => { if (reach < 1) { m.chip(w, (x + s.x) / 2, .5, (q + s.z) / 2, .8); return } const to = boss && !boss.e.dead ? boss : null; if (!to) return; w.fx.glow(to.x, to.y + to.tall * .6, to.z, s.wide * .7, m.main, .3, .9); w.fx.add(HEART, to.x + some(.6), to.y + to.tall * .7, to.z, 0, .9, 0, .9, .3, .2, 0, .4, m.pale, 1.1) })
        // Whether it has caught anybody shows in his own life a moment later.
        w.fx.after(.03, () => { const fed = caught.length > 0 || (boss?.e.hp ?? 0) > full; if (fed && caught.length) for (const [j, u] of caught.entries()) { ribbon(u.x, u.y + u.tall * .5, u.z, 1, j * .06); ribbon(u.x + some(.5), .3, u.z + some(.5), 1, .08 + j * .06) } else for (let j = 0; j < 2; j++) ribbon(z.x + some(1), .2, z.z + some(1), fed ? 1 : .45, j * .1) })
      }
    },
  },
  // He flickers, is gone, and falls out of the air somewhere else.
  blink: {
    gather(p, s) {
      const { w } = p, { m, k, f } = s, z = s.zones[s.zones.length - 1]; w.fx.marks.put(SPIRAL, s.x, s.z, 1 + s.wide * .5, lin(m.main), .5 + .8 * k, { turn: -w.now * 3 })
      // The first scraps of him are already there where he will come down.
      if (f?.seen && k > .12) p.image(f.actor.form, f.actor.n, z.x, f.e.def.flying ? f.actor.n[1] : 0, z.z, { tone: m.main, much: .9, gone: .97 - .5 * k * k + .03 * sin(w.now * 11), shade: false })
      const n = 9; for (let j = 0; j < n; j++) { const u = (j + fract(w.now * 1.3)) / n; if (u < k * 1.4) w.fx.motes.add(GLOW, s.x + (z.x - s.x) * u, .3 + s.tall * .5 * (1 - u) + sin(u * Math.PI) * 1.4, s.z + (z.z - s.z) * u, 0, 0, 0, .05, .2, .2, 0, 0, m.main, .9) }
      for (const q of s.zones.slice(0, -1)) m.gather(w, q.x, .6, q.z, 1.2, 8 * k)
    },
    blow(p, s) {
      const { w } = p, { m, f } = s, z = s.zones[s.zones.length - 1], { x, y, tall } = s, q = s.z
      if (f) fade(p, s, f)
      m.chip(w, x, y + tall * .5, q, 2.4); w.fx.ring(x, q, 1.8 + s.wide * .5, .2, m.pale, .26, 1.1); w.fx.streak(m.main, .55 + .1 * s.tier, .2, (k, out) => { out.x = x + (z.x - x) * k; out.y = y + tall * .5 * (1 - k) + sin(k * Math.PI) * 1.6 + .2; out.z = q + (z.z - q) * k }, { tail: .7, kind: m.vein, power: 1.4 })
      for (const o of s.zones.slice(0, -1)) if (hypot(o.x - x, o.z - q) > .8) { m.burst(w, o.x, o.z, o.r * .5, .6); w.fx.ring(o.x, o.z, .2, o.r, m.pale, .4, .9) } w.fx.after(.09, () => slam(p, s, z.x, z.z, z.r, 1.05, { rings: 2, start: .55 }))
    },
  },
  // The ground beats like a drum, faster and faster; then a gust carries his people forward.
  haste: {
    gather(p, s) {
      const { w } = p, { m, k } = s, beat = k * (2 + 5 * k), near = 1 - fract(beat)
      for (const z of s.zones) {
        for (const q of [0, .5]) w.fx.marks.put(RIPPLE, z.x, z.z, z.r, lin(m.main), .9 * (.4 + .6 * k), { share: fract(beat + q) }); const n = 3 + s.tier
        for (let j = 0; j < n; j++) { const a = s.spin * .9 + j / n * TAU, d = z.r * (.82 - .1 * near), b = a + .7; w.fx.strands.span(z.x + cos(a) * d, .35 + .2 * sin(j * 2 + w.now * 3), z.z + sin(a) * d, z.x + cos(b) * d, .5, z.z + sin(b) * d, .3 + .2 * k, lin(m.pale), .5 * k, WINDY, .1, j * .2); hold(p, s, m.arms.lump, z.x + cos(b) * d, .35 + .35 * near * k, z.z + sin(b) * d, { size: .32 * s.big * springy(k * 6), yaw: b, pitch: w.now * 4 }) }
      }
    },
    blow(p, s) {
      const { w } = p, { m } = s
      for (const z of s.zones) { w.fx.wall(z.x, z.z, z.r * .7, 2.2, m.main, .6, 'twister', .5); w.fx.ring(z.x, z.z, .3, z.r * 1.15, m.pale, .5, 1.3); w.fx.ring(z.x, z.z, .3, z.r * .8, m.main, .42, .9, .12); w.fx.flash(z.x, 1.2, z.z, z.r * 1.3, m.main, .35, .8); for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; m.chip(w, z.x + cos(a) * z.r * .5, .3, z.z + sin(a) * z.r * .5, .7) } }
      const from = s.dist - 3, long = 9; p.play(.95, k => { for (let j = 0; j < 9; j++) { const u = j / 9 * .45 + k * .8; if (u > 1) continue; road(w, s, from + long * u); w.fx.marks.put(CHEVRON, at.x, at.z, .8, lin(m.main), 1.7 * min(1, (1 - k) * 2.5, u * 5), { turn: atan2(at.dz, at.dx) }) } })
      for (const f of [w.foes.get(s.id), ...company(w, s, 14)]) if (f) { const trail: Spot[] = []; p.play(1.5, k => { if (!f.seen || f.e.dead) return; trail.unshift([f.x, f.y + f.tall * .45, f.z]); if (trail.length > 14) trail.pop(); const fade = clamp((1 - k) * 3); for (const q of [-1, 1]) for (let j = 1; j < trail.length; j += 3) { const a = trail[j - 1], b = trail[min(trail.length - 1, j + 2)], o = q * f.wide * .4; w.fx.strands.span(a[0] + o, a[1] + q * .2, a[2] + o * .4, b[0] + o, b[1] + q * .2, b[2] + o * .4, .13, lin(m.pale), .8 * fade * (1 - j / 14), WINDY, 0, j * .1) } }) }
    },
  },
  // The sky over several spots grows dark, and more than one thing comes out of it.
  storm: {
    gather(p, s) {
      const { w } = p, { m, k } = s
      for (const [i, z] of s.zones.entries()) { const high = 5.4 - i * .25; m.cloud(w, z.x, high, z.z, z.r * .8, min(1, .25 + k)); w.fx.domes.tube(7, z.x, 0, z.z, z.r * .92 * (.35 + .65 * k), high, lin(m.main), .05 + .12 * k); w.fx.marks.shade(z.x, z.z, z.r * 1.1, .3 * k) }
    },
    blow(p, s) {
      const { w } = p, { m } = s, more = 2 + s.tier
      for (const [i, z] of s.zones.entries()) {
        const first = i * .05; w.fx.after(first, () => { m.burst(w, z.x, z.z, z.r * .85, .75 + .22 * s.tier); m.scar(w, z.x, z.z, z.r * .85, 6); thicket(p, m, z.x, z.z, z.r, { rings: 1, size: .8 * s.big, thick: .7, long: 1 }); w.fx.ring(z.x, z.z, .3, z.r * 1.15, m.pale, .5, 1); w.shake(.13 + .06 * s.tier); w.land.stir(z.x, z.z, z.r, .9, w.now) })
        for (let j = 0; j < more; j++) { const a = random() * TAU, d = z.r * (.35 + .6 * random()); w.fx.after(first + .04 + j * .13 + random() * .05, () => m.fall(p, z.x + cos(a) * d, z.z + sin(a) * d, .62 * s.big, .2)) }
      }
    },
  },
}
