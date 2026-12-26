// What this game adds to the buildings of Star Claw, so that on every one of them something moves by itself and something is lit: radars, fans
// and hoists of the Ring Guard, breathing sacs and feelers of the Swarm, sun wheels and lanterns of the Radiants, pistons and watching eyes of
// the Dark, stones that hover around the Meteor Kin. They are written the way those models are, joints included, and `kit.ts` puts them on.
export type Spot = readonly [ahead: number, up: number, right: number]
interface Stuff { color: number; metal?: boolean; rough?: number; glow?: number }
export interface Bit extends Stuff { xyz: number[]; faces: number[] }
/** How high the building is at a spot. */
export type Top = (ahead: number, right: number) => number
type Place = (spot: Spot) => Spot

const TURN = Math.PI * 2, UPRIGHT = -Math.PI / 2, SPECK = 0x00ff00
const steel = (color: number, rough = .4): Stuff => ({ color, metal: true, rough }), plain = (color: number, rough = .7): Stuff => ({ color, rough }), light = (color: number, glow = 1): Stuff => ({ color, glow })
const TEAM = steel(0xff00ff, .5), LAMP: Stuff = { color: 0xff00ff, glow: 1 }
/** Measured from here, turned to the right and with its nose up. With UPRIGHT whatever lies flat stands and looks ahead. */
const from = ([x, y, z]: Spot, yaw = 0, nose = 0): Place => { const c = Math.cos(yaw), s = Math.sin(yaw), u = Math.cos(nose), v = Math.sin(nose); return ([a, b, r]) => { const far = a * u - b * v; return [x + c * far - s * r, y + a * v + b * u, z + s * far + c * r] } }
const round = (n: number, r: number, up = 0, turn = 0): Spot[] => Array.from({ length: n }, (_, k) => { const a = (turn + k / n) * TURN; return [Math.cos(a) * r, up, Math.sin(a) * r] })

class Bench {
  readonly made: [motion: string, bits: Bit[]][] = []
  private bits = new Map<Stuff, Bit>()
  constructor(readonly level: number, readonly top: Top) { this.still() }
  /** From here on everything moves like this about this spot. */
  moving(motion: string, [x, y, z]: Spot) { this.bits = new Map(); const joint: Bit[] = [{ color: SPECK, xyz: [-z, y, x], faces: [] }]; this.made.push([motion, joint]); return this }
  still() { this.bits = new Map(); this.made.push(['body', []]) }
  /** Rings of corners one behind the other with a skin around them; `open` leaves away the last lid, `under` closes the first one as well. */
  skin(stuff: Stuff, rings: readonly (readonly Spot[])[], { under = false, open = false } = {}) {
    let bit = this.bits.get(stuff); if (!bit) { this.bits.set(stuff, bit = { ...stuff, xyz: [], faces: [] }); this.made[this.made.length - 1][1].push(bit) }
    const { xyz, faces } = bit, first = xyz.length / 3, n = rings[0].length, all = rings.flat()
    for (const [x, y, z] of all) xyz.push(-z, y, x)
    const face = (a: number, b: number, c: number, [mx, my, mz]: Spot) => {
      const [p, q, r] = [all[a], all[b], all[c]], ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
      if (nx * nx + ny * ny + nz * nz < 1e-12) return
      const out = nx * (p[0] - mx) + ny * (p[1] - my) + nz * (p[2] - mz) > 0; faces.push(first + a, first + (out ? b : c), first + (out ? c : b))
    }
    const middle = (from: number, to: number): Spot => { const list = all.slice(from, to), sum = (k: number) => list.reduce((s, p) => s + p[k], 0) / list.length; return [sum(0), sum(1), sum(2)] }
    for (let row = 0; row + 1 < rings.length; row++) { const mid = middle(row * n, (row + 2) * n), a = row * n, b = a + n; for (let k = 0; k < n; k++) { const next = (k + 1) % n; face(a + k, a + next, b + next, mid); face(a + k, b + next, b + k, mid) } }
    const lid = (at: number, inside: Spot) => { for (let k = 1; k + 1 < n; k++) face(at, at + k, at + k + 1, inside) }
    if (!open) lid(all.length - n, middle(0, all.length - n)); if (under) lid(0, middle(n, all.length))
  }
  /** A post along the upright axis of its place, narrower or wider at its top. */
  post(stuff: Stuff, place: Place, n: number, r: number, top: number, high: number, { turn = 0, low = 0, under = false } = {}) { this.skin(stuff, [round(n, r, low, turn).map(place), round(n, top, low + high, turn).map(place)], { under }) }
  box(stuff: Stuff, place: Place, [x, y, z]: Spot, [long, high, wide]: Spot, taper = 1, under = false) {
    const ring = (up: number, k: number): Spot[] => [[x + long / 2 * k, up, z + wide / 2 * k], [x + long / 2 * k, up, z - wide / 2 * k], [x - long / 2 * k, up, z - wide / 2 * k], [x - long / 2 * k, up, z + wide / 2 * k]]
    this.skin(stuff, [ring(y, 1).map(place), ring(y + high, taper).map(place)], { under })
  }
  gem(stuff: Stuff, place: Place, r: number, up: number, down: number, n = 4) { this.skin(stuff, [round(n, 0, -down).map(place), round(n, r).map(place), round(n, 0, up).map(place)], { open: true }) }
  /** A flat ring, whole or made of plates with gaps between them. */
  ring(stuff: Stuff, place: Place, n: number, inner: number, outer: number, high: number, gap = 0) {
    for (let k = 0; k < n; k++) {
      const [a, b] = [(k + gap / 2) / n * TURN, (k + 1 - gap / 2) / n * TURN], quad = (up: number): Spot[] => [[Math.cos(a) * inner, up, Math.sin(a) * inner], [Math.cos(a) * outer, up, Math.sin(a) * outer], [Math.cos(b) * outer, up, Math.sin(b) * outer], [Math.cos(b) * inner, up, Math.sin(b) * inner]]
      this.skin(stuff, [quad(-high / 2).map(place), quad(high / 2).map(place)], { under: true })
    }
  }
  /** A sun with `n` rays, thickest in its middle. */
  sun(stuff: Stuff, place: Place, n: number, inner: number, outer: number, thick: number) {
    const edge = Array.from({ length: n * 2 }, (_, k): Spot => { const a = k / n / 2 * TURN, r = k % 2 ? inner : outer; return [Math.cos(a) * r, 0, Math.sin(a) * r] })
    this.skin(stuff, [round(n * 2, 0, -thick).map(place), edge.map(place), round(n * 2, 0, thick).map(place)], { open: true })
  }
  /** Hollow on the side it looks to. */
  dish(back: Stuff, inside: Stuff, place: Place, n: number, r: number, deep: number) {
    this.skin(back, [round(n, r * .22, -.05).map(place), round(n, r, deep).map(place)], { open: true, under: true })
    // The hollow side is the outside of a cone that points away from whoever looks into it.
    const rim = round(n, r, deep).map(place), foot = round(n, 0, .04).map(place); let bit = this.bits.get(inside); if (!bit) { this.bits.set(inside, bit = { ...inside, xyz: [], faces: [] }); this.made[this.made.length - 1][1].push(bit) }
    const first = bit.xyz.length / 3; for (const [x, y, z] of [...rim, foot[0]]) bit.xyz.push(-z, y, x)
    const [m, a, b, ahead] = [foot[0], rim[0], rim[1], place([0, 1, 0])], o = place([0, 0, 0]), n0 = (a[1] - m[1]) * (b[2] - m[2]) - (a[2] - m[2]) * (b[1] - m[1]), n1 = (a[2] - m[2]) * (b[0] - m[0]) - (a[0] - m[0]) * (b[2] - m[2]), n2 = (a[0] - m[0]) * (b[1] - m[1]) - (a[1] - m[1]) * (b[0] - m[0]), same = n0 * (ahead[0] - o[0]) + n1 * (ahead[1] - o[1]) + n2 * (ahead[2] - o[2]) > 0
    for (let k = 0; k < n; k++) { const next = (k + 1) % n; bit.faces.push(first + n, first + (same ? k : next), first + (same ? next : k)) }
  }
  /** Something that has grown along a path. */
  stalk(stuff: Stuff, path: readonly Spot[], thick: readonly number[], n = 5) { this.skin(stuff, path.map(([x, y, z], k) => round(n, thick[k], 0, k * .06).map(([a, , r]): Spot => [x + a, y, z + r])), { under: false }) }
}
const both = (work: (side: 1 | -1) => void) => { work(1); work(-1) }

// ---- Ring Guard: every gun has a small radar of its own, workshops have fans and hoists --------------------------------
const WHITE = steel(0xe6edfa, .35), GREY = steel(0x708099), DARK = steel(0x293042, .45), GOLD = steel(0xfab83d, .3), WARM = light(0xffc766, .6), SHELL: Stuff = { color: 0xff6b1a, glow: .05 }
function search(b: Bench, x: number, z: number, high: number, r = .34) {
  const y = b.top(x, z), at: Spot = [x, y + high, z]; b.still(); b.post(DARK, from([x, y - .05, z]), 6, .13, .1, .14); b.post(GREY, from([x, y, z]), 5, .055, .045, high)
  b.moving('scan', at); b.box(DARK, from(at), [-.02, -.08, 0], [.2, .16, .2], .85, true); b.dish(WHITE, GREY, from([x + .1, y + high + .06, z], 0, UPRIGHT + .35), 8, r, r * .34); b.post(GOLD, from([x + .1, y + high + .06, z], 0, UPRIGHT + .35), 4, .02, .035, r * .7)
}
function sweep(b: Bench, x: number, z: number, high = .34, wide = .95) {
  const y = b.top(x, z), at: Spot = [x, y + high, z]; b.still(); b.post(DARK, from([x, y - .05, z]), 6, .16, .12, .12); b.post(GREY, from([x, y, z]), 5, .06, .05, high)
  b.moving('spin', at); b.box(WHITE, from(at), [0, 0, 0], [.1, .24, wide], .92, true); b.box(TEAM, from(at), [-.07, .04, 0], [.06, .15, wide * .72], 1, true); b.box(WARM, from(at), [0, .24, 0], [.06, .05, .06], 1)
}
function fan(b: Bench, x: number, z: number, r = .36) {
  const y = b.top(x, z), at: Spot = [x, y + .13, z]; b.still(); b.ring(DARK, from([x, y + .04, z]), 8, r, r + .09, .3); b.post(WARM, from([x, y - .1, z]), 8, r * .98, r * .98, .11)
  b.moving('spin', at); b.post(GREY, from(at), 6, .08, .05, .1); for (let k = 0; k < 4; k++) b.box(GREY, from(at, k * TURN / 4), [r * .54, -.02, 0], [r * .82, .035, r * .36], .9)
}
/** Lifts a shell up to whoever loads it. */
function hoist(b: Bench, x: number, z: number, high = 1.7) {
  const y = b.top(x, z), side = Math.sign(z) || 1; b.still(); for (const a of [-.42, .42]) { b.post(GREY, from([x + a, y - .04, z]), 4, .075, .06, high, { turn: .125 }); b.box(DARK, from([x + a, y - .05, z]), [0, 0, 0], [.24, .1, .3], .8) }
  b.box(TEAM, from([x, y + high - .06, z]), [0, 0, 0], [1.1, .14, .2], .92, true); b.box(WARM, from([x, y + high + .08, z]), [0, 0, 0], [.1, .08, .1], .7)
  const at: Spot = [x, y + high * .62, z]; b.moving('pump', at); b.box(DARK, from(at), [0, .1, 0], [.05, high * .3, .05], 1); b.box(GOLD, from(at), [0, .06, 0], [.34, .08, .1], 1, true); b.post(SHELL, from([x, at[1] - .5, z + side * .02]), 6, .13, .13, .42, { under: true }); b.post(WHITE, from([x, at[1] - .08, z + side * .02]), 6, .13, .02, .18)
}
/** Swings its ladle full of molten metal over the pit. */
function ladle(b: Bench, x: number, z: number, high: number, reach: number) {
  const y = b.top(x, z), at: Spot = [x, y + high, z]; b.still(); b.post(DARK, from([x, y - .05, z]), 6, .26, .2, .24); b.post(GREY, from([x, y, z]), 6, .13, .1, high)
  b.moving('scan', at); b.box(TEAM, from(at), [-.05, 0, 0], [.5, .3, .34], .85, true); b.box(GREY, from(at, 0, .06), [reach * .5, .08, 0], [reach, .14, .13], .95, true); b.box(DARK, from(at), [-.42, .02, 0], [.34, .28, .4], .9, true)
  const end = from([x + reach * .92, y + high - .62, z]); b.box(DARK, end, [0, .3, 0], [.035, .4, .035], 1); b.post(DARK, end, 7, .15, .24, .32, { under: true }); b.post(light(0xff851f, .8), end, 7, .19, .19, .02, { low: .29 })
}

// ---- Swarm: it breathes, and it feels for whoever comes ------------------------------------------------------------------
const HIDE = steel(0x5e4c66, .5), FLESH = plain(0xae917f, .6), BONE = plain(0xebe0c6, .5), VIOLET = light(0x8b7bbc, .5)
/** A sac that lifts and sinks in its collar. */
function sac(b: Bench, x: number, z: number, r: number, bead = true) {
  const y = b.top(x, z), ring = (k: number, up: number, turn = 0) => round(7, r * k, up, turn).map(from([x, y, z])); b.still(); b.skin(HIDE, [ring(1.32, -.08), ring(1.22, r * .42), ring(.96, r * .56)], { open: true })
  b.moving('pump', [x, y, z]); b.skin(FLESH, [ring(.92, -.06), ring(1.02, r * .62, .03), ring(.8, r * 1.22, .05), ring(.36, r * 1.62, .08)]); if (bead) b.gem(VIOLET, from([x, y + r * 1.6, z]), r * .3, r * .34, r * .1, 6)
}
/** Two or three of them grow out of one spot, each in its own direction. */
function feelers(b: Bench, x: number, z: number, high: number, leans: readonly (readonly [number, number])[]) {
  const y = b.top(x, z); for (const [k, [a, r]] of leans.entries()) {
    const h = high * (1 - k * .17), px = x + a * .12, pz = z + r * .12, path: Spot[] = [[px, y - .1, pz], [px + a * .22 * h, y + h * .34, pz + r * .22 * h], [px + a * .34 * h, y + h * .68, pz + r * .34 * h], [px + a * .62 * h, y + h * .95, pz + r * .62 * h], [px + a * .86 * h, y + h * .9, pz + r * .86 * h]]
    b.moving('sway', [px, y, pz]); b.stalk(k % 2 ? FLESH : BONE, path, [.13, .095, .065, .045, .02].map(v => v * (.75 + h * .3)), 5); const [ex, ey, ez] = path[4]; b.gem(VIOLET, from([ex, ey, ez]), .075, .1, .09, 5)
  }
}

// ---- Radiants: what turns, turns with the light --------------------------------------------------------------------------
const MARBLE = plain(0xede3cc, .35), SUNNY = steel(0xf5b545, .3), HONEY = light(0xffc247, .6)
/** A sun that looks ahead and turns, held by a fork or by the wall behind it. */
function sunwheel(b: Bench, x: number, z: number, up: number, r: number) {
  const y = b.top(x, z), at: Spot = [x, y + up, z]; b.still(); b.box(MARBLE, from([x - .12, y - .1, z]), [0, 0, 0], [.16, up + .1, .2], .7)
  b.moving('gear', at); b.sun(SUNNY, from(at, 0, UPRIGHT), 8, r * .56, r, .09); b.ring(TEAM, from(at, 0, UPRIGHT), 8, r * .5, r * .66, .1, .3); b.gem(HONEY, from([at[0] + .04, at[1], at[2]], 0, UPRIGHT), r * .3, .14, .02, 8)
}
/** Lies flat above a chimney or a lantern: the warm air that rises turns it. */
function vane(b: Bench, x: number, z: number, r: number, up = .42) {
  const y = b.top(x, z), at: Spot = [x, y + up, z]; b.still(); for (let k = 0; k < 3; k++) { const foot = from([x, y, z], (k + .5) * TURN / 3); b.skin(SUNNY, [[[r * .62, -.06, -.035], [r * .7, -.06, -.035], [r * .7, -.06, .035], [r * .62, -.06, .035]].map(p => foot(p as unknown as Spot)), [[0, up - .07, -.03], [.05, up - .03, -.03], [.05, up - .03, .03], [0, up - .07, .03]].map(p => foot(p as unknown as Spot))]) }
  b.moving('spin', at); b.post(SUNNY, from(at), 6, .07, .03, .2); for (let k = 0; k < 6; k++) { const place = from(at, k * TURN / 6); b.skin(k % 2 ? TEAM : SUNNY, [[[.05, .0, -.03], [.05, .035, -.03], [.05, .035, .03], [.05, .0, .03]].map(p => place(p as unknown as Spot)), [[r, -.05, -.17], [r, -.015, -.17], [r, .125, .17], [r, .09, .17]].map(p => place(p as unknown as Spot))]) }
}
/** Lanterns that nobody has hung up. */
function lanterns(b: Bench, spots: readonly (readonly [number, number])[], up: number, r = .13) { for (const [x, z] of spots) { const at: Spot = [x, b.top(x, z) + up, z]; b.moving('bob', at); b.gem(HONEY, from(at), r, r * 1.5, r * 1.1, 5); b.ring(SUNNY, from(at), 5, r * 1.02, r * 1.4, .035); b.gem(SUNNY, from([at[0], at[1] + r * 1.45, at[2]]), r * .3, r * .6, .02, 4) } }

// ---- Dark: it watches, and it never stops working ------------------------------------------------------------------------
const BLACK = steel(0x21212b, .35), GUN = steel(0x454759), EDGE = steel(0x8f94a8, .3), EYE = light(0xff331f), PALE = light(0xff7a4d)
function eye(b: Bench, x: number, z: number, high: number, r = .22) {
  const y = b.top(x, z), at: Spot = [x, y + high, z], ahead = from(at, 0, UPRIGHT); b.still(); b.post(GUN, from([x, y - .05, z]), 4, .2, .12, .2, { turn: .125 }); b.skin(EDGE, [round(4, .07, 0).map(from([x, y, z])), round(4, .05, high * .55).map(from([x - .1, y, z])), round(4, .045, high - .08).map(from([x, y, z]))])
  b.moving('scan', at); b.post(BLACK, ahead, 6, r * 1.15, r, r * 1.2, { low: -r * .75, under: true }); b.ring(EDGE, from([x + r * .5, y + high, z], 0, UPRIGHT), 6, r * .74, r * 1.08, .07); b.gem(EYE, from([x + r * .45, y + high, z], 0, UPRIGHT), r * .62, r * .34, .01, 6); b.box(TEAM, from([x - r * .1, y + high + r * .92, z]), [0, 0, 0], [r * 1.3, .07, r * .9], .6, true)
}
/** Goes down and up in its cylinder, all day and all night. */
function piston(b: Bench, x: number, z: number, high: number, r = .17) {
  const y = b.top(x, z); b.still(); b.post(BLACK, from([x, y - .05, z]), 6, r * 1.3, r * 1.15, high * .55); b.ring(EYE, from([x, y + high * .5, z]), 6, r * 1.12, r * 1.24, .05)
  b.moving('pump', [x, y, z]); b.post(EDGE, from([x, y + high * .3, z]), 6, r * .62, r * .62, high * .62); b.post(GUN, from([x, y + high * .9, z]), 6, r * 1.05, r * .85, high * .16, { under: true }); b.post(PALE, from([x, y + high * 1.055, z]), 6, r * .5, r * .36, .035)
}
/** A broken ring that hovers and turns. */
function orbit(b: Bench, x: number, z: number, up: number, r: number, n = 6) { const at: Spot = [x, up, z]; b.moving('spin', at); b.ring(EDGE, from(at), n, r * .86, r, .1, .22); for (let k = 0; k < n; k += 2) { const a = k / n * TURN; b.gem(EYE, from([x + Math.cos(a) * r * .93, up, z + Math.sin(a) * r * .93]), .085, .15, .15, 4) } }

// ---- Meteor Kin: stones are not heavy where they come from ---------------------------------------------------------------
const CRUST = plain(0x6661ad), CHALK = plain(0xbdc2f2, .45), ROSE = light(0xff80db), ICE: Stuff = { color: 0x80edff, glow: .09 }
/** Loose stones that hover over the ground, some of them still hot inside. */
function stones(b: Bench, spots: readonly (readonly [ahead: number, right: number, up: number, size: number])[]) {
  for (const [k, [x, z, up, size]] of spots.entries()) {
    const at: Spot = [x, b.top(x, z) + up, z], place = from(at, k * 2.3, .3 - k * .37 % .7), jag = (n: number) => { const v = Math.sin(n * 91.7 + x * 17 + z * 31) * 4375.5; return v - Math.floor(v) }
    const ring = (r: number, h: number, s: number): Spot[] => round(6, 1, 0, s * .08).map(([a, , c], q): Spot => { const w = size * r * (.8 + jag(s * 9 + q) * .4); return [a * w * 1.25, size * (h + jag(s * 5 + q + 40) * .16), c * w] }).map(place)
    b.moving('bob', at); b.skin(k % 3 === 1 ? CHALK : CRUST, [ring(.42, -.72, 0), ring(.98, -.18, 1)], { under: true, open: true }); b.skin(k % 3 === 1 ? CHALK : CRUST, [ring(.98, .06, 2), ring(.5, .66, 3)]); b.skin(k % 3 === 2 ? ICE : ROSE, [ring(.84, -.22, 4), ring(.84, .12, 5)], { open: true })
  }
}
/** Shards that go round and round. */
function shards(b: Bench, x: number, z: number, up: number, r: number, n = 5) { b.moving('spin', [x, up, z]); for (let k = 0; k < n; k++) { const a = k / n * TURN; b.gem(k % 2 ? ROSE : ICE, from([x + Math.cos(a) * r, up + (k % 3) * .07, z + Math.sin(a) * r], a + .4, .5), .085, .26, .16, 4) } }
/** Beats what lies on the anvil below. */
function hammer(b: Bench, x: number, z: number, up: number) { const at: Spot = [x, b.top(x, z) + up, z]; b.moving('pump', at); b.box(CHALK, from(at), [0, 0, 0], [.42, .34, .5], .82, true); b.ring(ROSE, from([at[0], at[1] + .15, at[2]]), 4, .24, .33, .06, .1); b.gem(ICE, from([at[0], at[1] + .34, at[2]]), .13, .42, .03, 5) }

// ---- the shield dome: one plan, five builders ----------------------------------------------------------------------------
function coil(b: Bench, metal: Stuff, lamp: Stuff, n: number) { if (b.level > 2) return; const at: Spot = [0, b.level > 1 ? 1.5 : 1.2, 0]; b.moving('spin', at); b.ring(metal, from(at), n, 1.12, 1.24, .1, .3); for (let k = 0; k < n; k += 2) { const a = (k + 1) / n * TURN; b.gem(lamp, from([Math.cos(a) * 1.18, at[1], Math.sin(a) * 1.18]), .09, .17, .17, 4) } }

/** What a building gets at each level. Positions are ahead and to the right of its middle, in metres. */
const FITTINGS: Readonly<Record<string, (b: Bench) => void>> = {
  barracks: b => { if (b.level < 3) sweep(b, -1.05, 0, .3, .8); else if (b.level < 4) sweep(b, -.9, .5, .3, .8) },
  armory: b => { if (b.level < 4) hoist(b, .05, b.level > 2 ? -1.75 : -1.52, b.level > 2 ? 1.3 : 1.7) },
  garage: b => { if (b.level < 2) fan(b, -.15, .55) },
  foundry: b => { if (b.level < 2) ladle(b, -.75, -.45, 1.9, 1.35) },
  silo: b => { if (b.level < 4) search(b, -1.9, 1.1, 1.1) },
  plating: b => { if (b.level < 2) fan(b, -.2, 0, .32) },
  gatling: b => search(b, -1.25, b.level > 3 ? 1.35 : 1.3, .75, .26), howitzer: b => search(b, -1.5, .1, .8, .28), sam: b => { if (b.level < 4) search(b, -1.4, 1.35, .95, .28) }, prism: b => { if (b.level === 3) search(b, -1.35, 0, .6, .26) },
  burrow: b => { if (b.level < 3) { sac(b, -.8, -1.25, .42); feelers(b, .95, 1.2, 1.7, [[.7, .7], [.1, 1]]); feelers(b, .95, -1.2, 1.6, [[.7, -.7]]) } },
  lair: b => { if (b.level < 4) { both(s => feelers(b, -.75, s * 1.45, 2, [[-.3, s], [-.9, s * .5]])); sac(b, -1.5, .7, .42); sac(b, -1.65, -.62, .33, false) } },
  shell: b => { if (b.level < 2) { both(s => feelers(b, -1.15, s * .3, 1.5, [[-.4, s * .7]])); sac(b, -1.5, .78, .34); sac(b, -1.55, -.85, .27, false) } },
  quills: b => { if (b.level < 5) { feelers(b, -1.15, 1.15, 1.6, [[-.6, .8], [.2, 1]]); sac(b, -1.2, -1.05, .36) } },
  geyser: b => { if (b.level < 4) feelers(b, -1.35, -1.25, 1.6, [[-.8, -.5], [0, -1]]); if (b.level < 2) sac(b, -1.35, 1.1, .38) },
  cloister: b => { if (b.level < 4) vane(b, b.level > 2 ? -.2 : 0, 0, .5, .3) },
  mews: b => { if (b.level < 4) sunwheel(b, -1.12, 0, .95, .55) },
  idolhall: b => { if (b.level < 4) sunwheel(b, -1.7, 0, b.level > 1 ? 1.25 : .85, b.level > 1 ? .95 : .8) },
  kiln: b => { if (b.level < 4) vane(b, 0, 0, .55) },
  garden: b => lanterns(b, [[.85, 1.35], [.85, -1.35], [-.75, 1.4], [-.75, -1.4]], .42),
  needle: b => lanterns(b, [[-1.2, 1], [-1.2, -1], [1.3, 0]], .6, .11), solstice: b => lanterns(b, [[-1.5, 1.2], [-1.5, -1.2], [1.6, .9], [1.6, -.9]], .5, .11), heliostat: b => lanterns(b, [[-1.25, 1.15], [-1.25, -1.15]], .6, .11), sunflower: b => { if (b.level < 4) lanterns(b, [[0, 1.5], [0, -1.5], [1.45, 0]], .5, .11) },
  nightbay: b => { if (b.level < 4) { eye(b, -1.15, 1.3, 1.5); piston(b, -1.25, -1.25, 1.1) } },
  logic: b => { if (b.level < 3) orbit(b, -.75, 0, b.top(-.75, 0) + .35, .62) }, dartbay: b => { if (b.level < 4) eye(b, -1.55, 0, 1.6) },
  rackworks: b => { if (b.level < 4) both(s => piston(b, -1.6, s * .85, 1.5)) },
  breakerforge: b => { if (b.level < 4) both(s => piston(b, -1.35, s * .55, 1.5, .2)) },
  redeye: b => eye(b, -1.35, 1.1, .9, .17), longbow: b => eye(b, -.2, 1.45, 1, .19), quiver: b => { if (b.level < 4) eye(b, 1.35, b.level > 2 ? 1.6 : 1.3, .8, .18) },
  cocoon: b => { if (b.level < 4) { shards(b, 0, 0, b.level > 2 ? 2.75 : 2.35, .55); stones(b, [[1.45, -.35, .75, .24], [-.9, -1.35, .95, .3], [.35, -1.55, 1.5, .2]]) } },
  crust: b => { if (b.level < 2) { hammer(b, 1.72, 0, .42); stones(b, [[-.6, 1.55, .8, .24], [-1.2, -1.4, .7, .28], [.3, -1.6, 1.15, .18]]) } },
  geode: b => { if (b.level < 4) stones(b, [[-1, 1.75, .9, .26], [-1.35, -1.55, .7, .3], [.75, -1.85, 1.1, .19]]) },
  cairn: b => { if (b.level < 4) stones(b, [[1.45, 1.35, 1.2, .24], [-1.3, -.55, 1.5, .28], [1.75, .2, .75, .18]]) },
  stardust: b => { if (b.level < 4) stones(b, [[-.2, 1.65, .7, .22], [-1.4, -.9, .9, .25]]) },
  shower: b => stones(b, [[-1.2, .9, .8, .22], [1.25, -.9, .65, .24], [-.6, -1.55, .95, .17]]), comettree: b => stones(b, [[1.35, .6, .6, .24], [-1.25, -1, .8, .2], [.3, -1.6, .55, .27]]),
  'aegis-human': b => coil(b, WHITE, LAMP, 8), 'aegis-swarm': b => coil(b, BONE, VIOLET, 8), 'aegis-radiant': b => coil(b, SUNNY, HONEY, 8), 'aegis-dark': b => coil(b, EDGE, EYE, 6), 'aegis-meteor': b => coil(b, CHALK, ROSE, 6),
}
/** The joints and pieces that a model gets at this level, in the form of those libraries. */
export function fittingsOf(look: string, level: number, top: Top): [motion: string, bits: Bit[]][] {
  const work = FITTINGS[look]; if (!work) return []
  const bench = new Bench(level, top); work(bench); return bench.made.filter(([, bits]) => bits.some(bit => bit.faces.length))
}
