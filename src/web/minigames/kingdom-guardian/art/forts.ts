// The six towers, from a stand of timber to the works of a master, and what becomes of them once they have chosen a calling.
// Shots leave them at the heights `MUZZLES` of combat.ts says, so the heads have to sit just there.
import type { Paint, Vec } from '../../interstellar-defense/art/forge'
import {
  ARM, ASHLAR, balls, banner, barrel, BLACK, BLUE, BOARDS, BOB, BRASS, BRONZE, COPPER, crate, crown, DARK_OAK, drum, ember, flag, FLOAT, footing, gem, glow, GOLD, GREY, GUN, HEAD, IRON, MARBLE, type Mason,
  metal, OAK, palings, PALE_OAK, plain, PULSE, ROPE, rubble, SLATE, SPIN, spire, STEEL, stone, team, torch, VIOLET, wheel, window, cloth, cog, sack,
} from './mason'

const CHALK = rubble(0xb5ad9c), EARTH = plain(0x6e5238, .1), WICKER = cloth(0xa07a48), SANDBAG = cloth(0xbfa776), VIOLET_STONE = gem(0x7a4ac0, 0xd0a8ff), RUNE = glow(0xb98aff), SOOT = stone(0x5a5458), ICE = gem(0x6fb4dc, 0xe8f6ff), GILT = metal(0xf0c25a, .74), WHITE = plain(0xd3cab6, .4)
const head = (f: Mason, work: () => void) => f.moving(HEAD, [0, 0, 0], work), gunned = (f: Mason, work: () => void) => f.moving(GUN, [0, 0, 0], work)

// ---- arrows -------------------------------------------------------------------------------------------------
/** A great crossbow on a swivel, `n` bolts side by side. */
function ballista(f: Mason, y: number, s: number, { n = 1, look = OAK, arms = PALE_OAK, trim = IRON, foot = .5 }: { n?: number; look?: Paint; arms?: Paint; trim?: Paint; foot?: number } = {}) {
  head(f, () => {
    f.rod(trim, [0, y - foot, 0], .1 * s, .08 * s, foot - .05, { round: 9 }); f.block(look, [-.1 * s, y - .1 * s, 0], [1.35 * s, .13 * s, .2 * s * n ** .6], { edge: .12 }); f.block(trim, [.42 * s, y - .08 * s, 0], [.16 * s, .2 * s, .3 * s * n ** .6], { edge: .15 })
    f.both(() => { f.bent(arms, [[.44 * s, y, .06 * s], [.52 * s, y + .02 * s, .36 * s], [.4 * s, y, .72 * s], [.2 * s, y, .92 * s]], [.055 * s, .06 * s, .045 * s, .025 * s], { round: 7 }); f.middle(() => { f.ball(trim, [.2 * s, y, .92 * s], [.045 * s, .045 * s, .045 * s], { round: 7 }) }) })
    f.middle(() => { f.both(() => { f.bent(ROPE, [[.2 * s, y, .92 * s], [-.42 * s, y + .02 * s, 0]], .012 * s, { round: 4 }) }); f.both(() => { f.block(look, [-.55 * s, y - .16 * s, .16 * s], [.4 * s, .06 * s, .05 * s], { turn: [.12, .3, 0] }) }); wheel(f, [-.6 * s, y - .06 * s, .2 * s], .13 * s, { thick: .03 * s, spokes: 4, rim: trim, tyre: trim }) })
  })
  gunned(f, () => { for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * .1 * s; f.pipe(PALE_OAK, [-.4 * s, y + .03 * s, z], .018 * s, .018 * s, 1.05 * s, 6); f.rod(STEEL, [.64 * s, y + .03 * s, z], .035 * s, .004, .16 * s, { round: 6, turn: [0, -Math.PI / 2, 0] }); f.fine(() => { for (const a of [0, 1.57]) f.block(team(), [-.34 * s, y + .03 * s, z], [.14 * s, .09 * s, .008], { turn: [0, 0, a] }) }) } })
}
const ladder = (f: Mason, x: number, z: number, y0: number, y1: number, lean: number, yaw: number) => { f.at([x, y0, z], [yaw, lean, 0], () => { const h = (y1 - y0) / Math.cos(lean); for (const s of [-1, 1]) f.block(PALE_OAK, [0, h / 2, s * .15], [.045, h, .045]); f.middle(() => { for (let k = 0; k < h / .26; k++) f.block(PALE_OAK, [0, .16 + k * .26, 0], [.035, .035, .3]) }) }) }
/** Four posts that lean in, braced crosswise. */
function trestle(f: Mason, y0: number, y1: number, w0: number, w1: number, look = OAK) {
  f.around(4, 0, (_, a) => { const lean = Math.atan2((w0 - w1) * Math.SQRT2, y1 - y0); f.block(look, [(w0 + w1) / 2 * Math.SQRT2, (y0 + y1) / 2, 0], [.16, Math.hypot(y1 - y0, (w0 - w1) * Math.SQRT2), .16], { edge: .15, turn: [0, lean, 0] }); void a }, Math.PI / 4)
  f.around(4, 0, () => { const w = (w0 + w1) / 2, long = Math.hypot(w * 1.8, (y1 - y0) * .7), a = Math.atan2((y1 - y0) * .7, w * 1.8); for (const s of [-1, 1]) f.block(DARK_OAK, [w, (y0 + y1) / 2, 0], [.07, .09, long], { edge: .15, turn: [0, 0, s * a] }); f.block(DARK_OAK, [w1 + .02, y1 - .14, 0], [.1, .13, w1 * 2.2], { edge: .15 }) })
}
function arrow(f: Mason) {
  const { level, calling } = f
  if (calling === 1) {
    // A drum of iron and stone that is never still: three crossbows and a magazine.
    drum(f, ASHLAR, [1.18, 1.06], [0, 2.7], { foot: .2, rim: .26, bands: [.45], trim: GREY }); crown(f, GREY, 1.32, 2.7, { n: 10 }); footing(f, 1.36, 11, CHALK, 4)
    f.around(3, 1.12, () => { window(f, [0, 1.35, 0], 0, .16, .5, { arch: true, frame: GREY, bars: false }) }, .5); f.around(4, 1.1, () => { banner(f, [.06, 2.34, 0], 0, .4, .95) }, .2); door(f, 1.17)
    f.turned(IRON, [0, 2.7, 0], [[.8, 0], [.8, .16], [.72, .2], [0, .2]], { round: 16, crease: .5 }); f.middle(() => { f.around(8, .74, () => { f.ball(BRASS, [0, 2.88, 0], [.05, .04, .05], { round: 6 }) }) })
    head(f, () => { f.block(metal(0x4f6a96, .5), [-.1, 3.5, 0], [.9, .7, 1.05], { edge: .16, taper: [.8, .84] }); f.block(GOLD, [-.1, 3.2, 0], [1, .08, 1.14], { edge: .2 }); f.both(() => { f.block(IRON, [.2, 3.65, .56], [.7, .5, .07], { edge: .2, turn: [.1, 0, .1] }) }) })
    f.moving(SPIN, [0, 0, 0], () => { cog(f, [0, 3.98, 0], .4, BRASS, { n: 12, thick: .12 }); f.around(6, .24, () => { f.rod(PALE_OAK, [0, 4, 0], .05, .05, .46, { round: 7 }) }); f.turned(IRON, [0, 4.42, 0], [[.32, 0], [.32, .06], [.1, .16], [0, .2]], { round: 12 }) })
    for (const z of [-.42, 0, .42]) ballista(f, 4.1 - Math.abs(z) * .3, .62, { arms: STEEL, look: DARK_OAK, trim: BRASS, foot: .5 })
    return
  }
  if (calling === 2) {
    // Slender, with nothing on top that would block the view but one great bow.
    drum(f, ASHLAR, [1.02, .72], [0, 4.5], { foot: .3, rim: .36, bands: [.3, .62], trim: GREY, round: 20 }); crown(f, GREY, 1.06, 4.5, { n: 9 }); footing(f, 1.3, 11, CHALK, 8); door(f, 1.03)
    f.at([-.86, 0, .1], () => { drum(f, ASHLAR, [.34, .32], [2.1, 5.2], { trim: GREY, round: 12 }); f.turned(GREY, [0, 0, 0], [[.04, 1.5], [.34, 2.1]], { round: 12 }); spire(f, BLUE, 5.2, .46, 1.35); window(f, [-.31, 4.3, 0], Math.PI, .14, .36, { arch: true, frame: GREY, bars: false }) })
    f.around(3, .84, k => { window(f, [0, 1.7 + k * .85, 0], 0, .16, .46, { arch: true, frame: GREY, bars: false }) }, .7); f.around(3, .82, () => { banner(f, [.1, 4.1, 0], 0, .42, 1.5) }, .1); flag(f, [-.86, 6.5, .1], .7, { long: .75 })
    head(f, () => {
      f.rod(BRASS, [0, 4.5, 0], .3, .14, .9, { round: 12 }); f.block(DARK_OAK, [.05, 5.6, 0], [1.3, .13, .15], { edge: .15 }); f.block(GOLD, [.5, 5.6, 0], [.2, .24, .22], { edge: .2 })
      f.bent(PALE_OAK, [[.08, 6.95, 0], [.4, 6.55, 0], [.62, 6, 0], [.6, 5.6, 0], [.62, 5.2, 0], [.4, 4.8, 0], [.14, 4.62, 0]], [.02, .05, .065, .075, .065, .05, .02], { round: 8 }); f.middle(() => { f.bent(ROPE, [[.08, 6.95, 0], [-.35, 5.62, 0], [.14, 4.62, 0]], .013, { round: 4 }) })
      f.hoop(GOLD, [.1, 5.95, 0], .17, .035, { round: 16, turn: [0, 0, Math.PI / 2] }); f.ball(gem(0x57a7e0, 0xd8f0ff), [.1, 5.95, 0], [.05, .14, .14], { round: 10 })
    })
    gunned(f, () => { f.pipe(PALE_OAK, [-.4, 5.7, 0], .026, .026, 1.5, 7); f.rod(STEEL, [1.08, 5.7, 0], .06, .004, .26, { round: 6, turn: [0, -Math.PI / 2, 0] }); f.block(team(), [-.3, 5.7, 0], [.24, .16, .01]); f.block(team(), [-.3, 5.7, 0], [.24, .01, .16]) })
    return
  }
  const deck = [0, 2.3, 2.75, 3.4, 4.1][level], y = [0, 2.9, 3.4, 4.1, 4.9][level]
  if (level === 1) {
    trestle(f, 0, deck, 1.08, .8); footing(f, 1.36, 4, CHALK, 3, .26); f.around(4, 1.52, () => { f.rock(CHALK, [0, .08, 0], [.2, .16, .2], 2, { fine: 0 }) }, Math.PI / 4)
    f.block(BOARDS, [0, deck, 0], [2.1, .13, 2.1], { edge: .05 }); f.around(4, 1.02, k => { if (k !== 2) palings(f, [0, deck + .06, 0], 2.02, .42, { seed: k }) }); ladder(f, -1.36, 0, 0, deck, -.13, 0); banner(f, [1.1, deck - .02, 0], 0, .5, .8); barrel(f, [1.05, 0, -1.02], .2, .46); crate(f, [-.55, 0, 1.12], .36, .4); f.fine(() => { sack(f, [.6, 0, 1.24]) })
  } else {
    const top = level === 2 ? 1.5 : deck, r = [0, 0, 1.1, 1.08, 1.12][level]
    drum(f, level === 2 ? rubble(0xaaa294) : ASHLAR, [r, level === 2 ? 1 : .88], [0, top], { foot: .2, rim: level === 2 ? .1 : .3, bands: level === 4 ? [.36, .66] : level === 3 ? [.5] : [], trim: GREY }); footing(f, r + .26, 11, CHALK, level * 3); door(f, r + .01)
    if (level === 2) { trestle(f, top, deck, .74, .76); f.block(BOARDS, [0, deck, 0], [2.05, .13, 2.05], { edge: .05 }); f.around(4, 1, k => { palings(f, [0, deck + .06, 0], 1.98, .4, { seed: k + 4 }) }); banner(f, [1.08, deck, 0], 0, .55, .95); barrel(f, [.9, 0, -1.12]); f.around(2, 1.06, () => { torch(f, [0, 1.05, 0], 0) }, 1.2) }
    else {
      crown(f, GREY, 1.18, deck, { n: 10 }); f.around(level + 1, r * .9, k => { window(f, [-.02, deck * (.4 + (k % 2) * .24), 0], 0, .17, .5, { arch: true, frame: GREY, bars: false }) }, .8); f.around(level, .95, () => { banner(f, [.06, deck - .5, 0], 0, .44, 1.1 + level * .08) }, .25)
      if (level === 4) { f.turned(BLUE, [0, 0, 0], [[1.62, 2.52], [1.4, 2.62], [1.02, 3.12]], { round: 20 }); f.turned(DARK_OAK, [0, 0, 0], [[1, 2.5], [1.62, 2.48], [1.62, 2.54]], { round: 20 }); f.around(10, 1.3, () => { f.block(OAK, [-.1, 2.38, 0], [.55, .08, .09], { turn: [0, .5, 0] }) }); f.around(4, 1.08, () => { flag(f, [0, deck + .3, 0], 1.05, { long: .6, high: .34 }) }, .78); f.turned(GOLD, [0, 0, 0], [[1.14, deck - .06], [1.21, deck - .03], [1.21, deck + .02], [1.14, deck + .04]], { round: 20 }) }
      else torch(f, [1.02, 1.3, .3], .2)
    }
  }
  ballista(f, y, [0, .92, 1, 1.06, 1.14][level], { n: [1, 1, 1, 2, 3][level], trim: level > 3 ? GOLD : level > 2 ? BRASS : IRON, foot: y - deck - .06 })
  if (level > 2) f.at([.3, 0, .3], () => { f.middle(() => { barrel(f, [-.9, deck, .1], .13, .3); f.around(5, .06, () => { f.rod(PALE_OAK, [-.9, deck + .2, .1], .012, .012, .34, { round: 4, turn: [0, .1, 0] }) }) }) })
}
const door = (f: Mason, r: number) => { f.at([0, 0, 0], [2.5, 0, 0], () => { f.one(() => { f.block(GREY, [r - .02, .46, 0], [.16, .94, .66], { edge: .1 }); f.block(plain(0x18130f, .05), [r + .055, .42, 0], [.04, .78, .42], { edge: 0 }); f.block(BOARDS, [r + .07, .4, 0], [.04, .74, .38], { edge: .05 }); f.middle(() => { for (const y of [.2, .58]) f.block(IRON, [r + .095, y, 0], [.02, .06, .36]) }); f.block(GREY, [r + .16, .04, 0], [.34, .1, .7], { edge: .15 }) }) }) }

// ---- fire --------------------------------------------------------------------------------------------------------
/** The head of a dragon, cast in bronze; the fire comes out of its throat. */
function dragon(f: Mason, y: number, s: number, look = BRONZE, trim = GOLD) {
  f.at([0, y, 0], () => {
    f.block(look, [.12 * s, .06 * s, 0], [.62 * s, .42 * s, .5 * s], { edge: .24, taper: [.8, .72] }); f.block(look, [.62 * s, .02 * s, 0], [.6 * s, .2 * s, .36 * s], { edge: .26, taper: [.9, .7] }); f.block(look, [.54 * s, -.22 * s, 0], [.62 * s, .1 * s, .3 * s], { edge: .24, turn: [0, -.18, 0] })
    f.block(ember(0xff8a30), [.42 * s, -.1 * s, 0], [.5 * s, .12 * s, .22 * s], { edge: .1 }); f.ball(glow(0xffb040), [.72 * s, -.09 * s, 0], [.1 * s, .055 * s, .09 * s], { round: 8 })
    f.both(() => {
      f.bent(trim, [[.0, .2 * s, .16 * s], [-.24 * s, .38 * s, .28 * s], [-.56 * s, .42 * s, .32 * s], [-.78 * s, .56 * s, .3 * s]], [.085 * s, .075 * s, .05 * s, .01], { round: 7 }); f.ball(glow(0xffc24a), [.36 * s, .14 * s, .2 * s], [.06 * s, .05 * s, .03 * s], { round: 8 }); f.block(look, [.34 * s, .22 * s, .19 * s], [.26 * s, .07 * s, .1 * s], { edge: .3, turn: [0, .3, 0] })
      f.middle(() => { for (let k = 0; k < 4; k++) f.rod(trim, [(.5 + k * .11) * s, -.08 * s, .14 * s], .024 * s, .003, .09 * s, { round: 5, turn: [0, 0, Math.PI] }); f.ball(look, [.86 * s, .1 * s, .09 * s], [.06 * s, .05 * s, .05 * s], { round: 7 }); f.plate(look, [-.1 * s, -.05 * s, .26 * s], [[0, 0], [-.42 * s, .1 * s], [-.3 * s, -.06 * s], [-.46 * s, -.16 * s], [-.02, -.18 * s]], .035 * s, { turn: [.35, 0, 0] }) })
    })
    f.middle(() => { for (let k = 0; k < 4; k++) f.plate(trim, [(.2 - k * .2) * s, (.26 - k * .02) * s, 0], [[0, 0], [-.16 * s, .16 * s], [-.18 * s, -.02 * s]], .04 * s) })
  })
}
const vents = (f: Mason, r: number, y: number, n: number, h = .32) => { f.around(n, r, () => { f.one(() => { f.block(IRON, [-.02, y, 0], [.12, h + .14, .34], { edge: .15 }); f.block(ember(0xff7a28), [.035, y, 0], [.03, h, .22], { edge: 0 }); f.middle(() => { for (const z of [-.06, .06]) f.block(IRON, [.055, y, z], [.025, h, .025]) }) }) }, .5) }
const tank = (f: Mason, x: number, z: number, y: number, h: number, r = .24, look = COPPER) => { f.at([x, y, z], () => { f.turned(look, [0, 0, 0], [[0, 0], [r * .7, .02], [r, .14], [r, h - .14], [r * .7, h], [.05, h + .03], [.05, h + .16], [0, h + .16]], { round: 13 }); f.middle(() => { for (const t of [.25, .75]) f.turned(IRON, [0, h * t, 0], [[r, -.03], [r + .025, -.02], [r + .025, .02], [r, .03]], { round: 13 }) }) }) }
const chimney = (f: Mason, [x, y, z]: Vec, r: number, h: number, look = SOOT) => { f.at([x, y, z], () => { f.turned(look, [0, 0, 0], [[r, 0], [r * .82, h * .85], [r * 1.12, h * .88], [r * 1.12, h], [r * .7, h], [r * .7, h - .1], [0, h - .12]], { round: 11, crease: .5 }); f.ball(ember(0xff6a20), [0, h - .1, 0], [r * .62, .04, r * .62], { round: 8 }) }) }
function flame(f: Mason) {
  const { level, calling } = f
  if (calling === 2) {
    // A cauldron of burning oil, and an arm that throws it by the ladle.
    drum(f, SOOT, [1.24, 1.08], [0, 2.2], { foot: .18, rim: .2, trim: IRON, bands: [.5] }); vents(f, 1.2, .74, 6, .4); footing(f, 1.44, 11, rubble(0x6a6266), 5); f.around(3, 1.12, k => { chimney(f, [0, 1.5, 0], .16, 1.25 + k * .1) }, 1.3)
    f.turned(BLACK, [0, 2.2, 0], [[.5, 0], [.86, .16], [1.02, .5], [.98, .78], [1.08, .86], [1.08, .96], [.92, .96], [.88, .8]], { round: 18, crease: .5 }); f.turned(ember(0xff7a22), [0, 2.96, 0], [[.92, 0], [.5, .05], [0, .03]], { round: 16 }); f.around(6, 1.05, () => { f.hoop(BRASS, [0, 2.86, 0], .1, .025, { round: 10, turn: [0, 0, Math.PI / 2] }) })
    head(f, () => { f.both(() => { f.block(DARK_OAK, [-.1, 3.2, .66], [.2, 1.2, .16], { edge: .15, turn: [0, .06, 0] }); cog(f, [-.1, 3.62, .78], .24, BRASS, { turn: [0, 0, Math.PI / 2], thick: .08 }) }); f.rod(IRON, [-.1, 3.6, -.76], .07, .07, 1.52, { round: 8, turn: [Math.PI / 2, -Math.PI / 2, 0] }) })
    f.moving(ARM, [-.1, 3.6, 0], () => { f.bent(OAK, [[.72, 3.15, 0], [-.1, 3.6, 0], [-1.15, 3.92, 0]], [.12, .11, .06], { round: 7 }); f.block(IRON, [.76, 3.05, 0], [.5, .46, .6], { edge: .15 }); f.turned(BLACK, [-1.22, 3.82, 0], [[.06, 0], [.22, .1], [.26, .26], [.22, .28]], { round: 12 }); f.ball(ember(0xff8a30), [-1.22, 4.04, 0], [.2, .1, .2], { round: 9 }) })
    return
  }
  const top = calling ? 2.1 : [0, 1.35, 1.7, 2.2, 2.6][level], y = calling ? 3.7 : [0, 1.9, 2.4, 3.1, 3.7][level], r = level > 2 ? 1.16 : 1.02
  drum(f, SOOT, [r, r - .16], [0, top], { foot: .16, rim: level > 1 ? .18 : .08, trim: level > 3 ? BRASS : IRON, bands: level > 2 ? [.34, .7] : [.55], round: 16 }); vents(f, r - .02, .62, level + 2, .26 + level * .04); footing(f, r + .24, 10, rubble(0x6a6266), level); if (level > 2) crown(f, SLATE, r + .02, top, { n: 8, tall: .3 })
  if (level > 1) f.around(level > 3 ? 3 : 2, r + .06, () => { tank(f, 0, 0, .1, .8 + level * .12) ; f.middle(() => { f.bent(COPPER, [[0, .95 + level * .12, 0], [-.05, 1.2 + level * .14, 0], [-.3, 1.3 + level * .14, 0]], .05, { round: 7 }) }) }, 1.4); if (level > 2) f.around(2, r - .16, k => { chimney(f, [0, top - .1, 0], .17, .85 + k * .2) }, 2.4)
  if (level === 1) { barrel(f, [-.95, 0, .85], .2, .46, OAK, IRON); f.fine(() => { sack(f, [-1.2, 0, .3], .19, cloth(0x5a4a40)) }) }
  if (calling === 1) {
    // A whole neck rises from the furnace.
    head(f, () => { f.bent(BRONZE, [[-.2, 2.05, 0], [-.62, 2.7, 0], [-.5, 3.4, 0], [.02, 3.72, 0]], [.52, .42, .34, .3], { round: 13 }); f.middle(() => { for (let k = 0; k < 6; k++) { const t = k / 5; f.plate(GOLD, [-.86 - Math.sin(t * 2.6) * .22 + t * .55, 2.35 + t * 1.55, 0], [[.1, -.12], [-.26, .1], [.12, .16]], .05) } for (let k = 0; k < 4; k++) f.hoop(GOLD, [-.42 - Math.sin(k * .8 + .4) * .16, 2.3 + k * .32, 0], .47 - k * .04, .03, { round: 16, turn: [0, .3 - k * .22, 0] }) }); f.both(() => { f.plate(metal(0xa8552e, .4), [-.6, 2.7, .3], [[0, 0], [-.5, 1.05], [-.72, .5], [-1, .72], [-.95, .2], [-1.2, .1], [-.4, -.3]], .05, { turn: [.75, 0, .15] }) }) }); head(f, () => { dragon(f, y + .1, 1.24) })
    return
  }
  head(f, () => { f.turned(BRASS, [0, top, 0], [[.42, 0], [.42, .1], [.26, .2], [.2, y - top - .2], [.3, y - top - .05]], { round: 12, crease: .5 }); f.middle(() => { f.both(() => { f.bent(COPPER, [[-.1, top + .1, .3], [-.42, (top + y) / 2, .3], [-.2, y, .16]], .05, { round: 7 }) }) }) })
  head(f, () => { dragon(f, y + .08, [0, .82, .92, 1.04, 1.16][level], level > 3 ? BRONZE : level > 2 ? COPPER : BRONZE, level > 2 ? GOLD : IRON) })
  if (level > 3) f.around(4, r + .1, () => { banner(f, [.02, top - .35, 0], 0, .36, .9, cloth(0xa8472c)) }, .78)
}

// ---- lightning and frost ----------------------------------------------------------------------------------------------
const shards = (f: Mason, look: Paint, y: number, n: number, r: number, s: number) => { f.moving(BOB, [0, y, 0], () => { f.around(n, r, k => { f.gem(look, [0, y - s * .5 + (k % 2) * s * .3, 0], s * .2, s, { sides: 5, foot: .5, tip: .5, turn: [k, .18, 0] }) }) }) }
const runes = (f: Mason, r: number, y: number, n: number, look = RUNE) => { f.around(n, r, k => { f.one(() => { f.block(look, [.01, y, 0], [.02, .22, .045], { edge: 0 }); f.block(look, [.01, y + (k % 2 ? .06 : -.05), .03], [.02, .04, .12], { edge: 0, turn: [0, 0, k % 2 ? .5 : -.5] }) }) }) }
function magic(f: Mason) {
  const { level, calling } = f
  if (calling === 1) {
    // Copper rings around an iron heart; the storm sits on its golden ball.
    drum(f, SLATE, [1.2, 1.02], [0, 1.5], { foot: .2, rim: .2, trim: GREY, bands: [.6] }); footing(f, 1.42, 11, CHALK, 2); runes(f, 1.17, .8, 8, glow(0x8fb8ff)); f.around(4, 1.08, () => { f.block(GREY, [0, .95, 0], [.4, 1.9, .34], { edge: .12, taper: [.6, .8] }); f.rod(BRASS, [.02, 1.9, 0], .05, .03, .7, { round: 7 }); f.ball(GOLD, [.02, 2.66, 0], [.1, .1, .1], { round: 10 }) }, .78)
    f.turned(IRON, [0, 1.5, 0], [[.5, 0], [.34, .2], [.26, 3], [.3, 3.05]], { round: 14 }); for (let k = 0; k < 8; k++) f.hoop(COPPER, [0, 1.85 + k * .32, 0], .62 - k * .042, .075, { round: 20 }); f.turned(GOLD, [0, 4.42, 0], [[.3, 0], [.62, .1], [.66, .18], [.3, .26]], { round: 18 }); f.ball(GILT, [0, 5, 0], [.44, .44, .44], { round: 18 }); f.moving(PULSE, [0, 5, 0], () => { f.ball(glow(0xa8c8ff), [0, 5.46, 0], [.09, .12, .09], { round: 8 }) }); f.moving(SPIN, [0, 0, 0], () => { f.hoop(GOLD, [0, 5, 0], .74, .035, { round: 24, turn: [0, .4, 0] }); f.ball(glow(0xc8dcff), [.68, 5.28, 0], [.07, .07, .07], { round: 8 }) })
    return
  }
  if (calling === 2) {
    drum(f, stone(0xb4c0cc), [1.18, 1], [0, 1.2], { foot: .22, rim: .2, trim: stone(0x93a3b4), bands: [.6] }); footing(f, 1.42, 11, rubble(0xc4d4e2), 6); runes(f, 1.15, .62, 8, glow(0x8fdcff)); f.around(6, .86, k => { f.gem(ICE, [0, 1.1, 0], .2, 1.35 + (k % 2) * .7, { sides: 6, tip: .5, turn: [k, -.2, 0] }) }, .3); f.around(5, 1.24, k => { f.gem(ICE, [0, -.05, 0], .14, .55 + (k % 3) * .2, { sides: 5, tip: .5, turn: [k, -.34, 0] }) }, .9)
    f.gem(ICE, [0, 1.1, 0], .5, 3.5, { sides: 6, tip: .42 }); f.moving(SPIN, [0, 0, 0], () => { f.hoop(STEEL, [0, 3.2, 0], .92, .04, { round: 26, turn: [0, .16, 0] }); f.around(6, .92, () => { f.gem(ICE, [0, 3.02, 0], .07, .4, { sides: 5, foot: .5, tip: .5 }) }) }); shards(f, ICE, 4.9, 5, .42, .5); f.moving(FLOAT, [0, 5, 0], () => { f.ball(glow(0xc8f0ff), [0, 4.9, 0], [.13, .16, .13], { round: 10 }) })
    return
  }
  const y = [0, 2, 3.3, 4.3, 5.4][level]
  if (level === 1) {
    f.turned(GREY, [0, 0, 0], [[1.34, 0], [1.34, .14], [1.14, .16], [1.14, .3], [0, .3]], { round: 8, crease: .3 }); f.around(4, 1.08, k => { f.block(rubble(0x8f8a94), [0, .72, 0], [.3, 1.2 + (k % 2) * .16, .34], { edge: .2, taper: [.62, .72], turn: [0, .12, 0] }); runes(f, .14, .8, 1) }, .78); f.turned(VIOLET, [0, .3, 0], [[.5, 0], [.44, .12], [.24, .2], [.16, .62], [.3, .74], [.3, .8], [0, .8]], { round: 12, crease: .5 })
  } else {
    const top = y - 1.05, r = [0, 0, .92, 1.02, 1.1][level]
    drum(f, level > 2 ? ASHLAR : GREY, [r, r * .66], [0, top], { rim: level > 2 ? .26 : .14, trim: level > 3 ? GOLD : VIOLET_TRIM, bands: level > 2 ? [.36, .7] : [.6], round: level > 3 ? 20 : 8 }); f.turned(GREY, [0, 0, 0], [[r + .26, 0], [r + .24, .24], [r + .08, .4], [r - .05, .46]], { round: level > 3 ? 20 : 8, crease: .5 }); footing(f, r + .32, 11, CHALK, level * 2); runes(f, r * .93, top * .3, 6 + level); door(f, r); if (level > 2) f.around(3, r * .84, k => { window(f, [0, top * (.5 + (k % 2) * .14), 0], 0, .17, .48, { arch: true, frame: GREY, bars: false }) }, 1)
    if (level > 2) f.around(level, r * .68, () => { f.bent(level > 3 ? GOLD : VIOLET_TRIM, [[.1, top - .1, 0], [.46, top + .4, 0], [.3, y + .1, 0], [.16, y + .36, 0]], [.09, .08, .055, .02], { round: 7 }) }, .4); if (level > 3) { f.turned(VIOLET, [0, 0, 0], [[1.42, top - 1.5], [1.2, top - 1.38], [.84, top - .84]], { round: 20 }); f.turned(DARK_OAK, [0, 0, 0], [[.8, top - 1.5], [1.42, top - 1.54], [1.42, top - 1.48]], { round: 20 }); f.around(4, .9, () => { banner(f, [.02, top - .3, 0], 0, .34, .5, cloth(0x6a4aa0)) }, .78) }
    f.turned(GOLD, [0, top, 0], [[.2, 0], [.3, .1], [.14, .24], [.24, .34], [0, .36]], { round: 12, crease: .5 })
  }
  f.moving(BOB, [0, y, 0], () => { f.gem(VIOLET_STONE, [0, y - .46 - level * .05, 0], .2 + level * .04, .92 + level * .1, { sides: 6, foot: .4, tip: .42 }) }); if (level > 1) f.moving(SPIN, [0, 0, 0], () => { f.hoop(level > 2 ? GOLD : BRASS, [0, y, 0], .52 + level * .05, .035, { round: 24, turn: [0, .32, 0] }); if (level > 3) f.hoop(GOLD, [0, y + .05, 0], .86, .03, { round: 26, turn: [1.2, -.3, 0] }) }); if (level > 2) shards(f, VIOLET_STONE, y, level + 1, .66, .3)
}
const VIOLET_TRIM = metal(0x6d5f92, .5)

// ---- guns ---------------------------------------------------------------------------------------------------------------
/** A gun barrel along +x, with its rings, its mouth and its trunnions. */
function barrelled(f: Mason, y: number, r: number, back: number, long: number, look: Paint, trim: Paint, pitch = 0, z = 0) {
  f.at([0, y, z], [0, pitch, 0], () => {
    f.turned(look, [-back, 0, 0], [[0, -.12 * r], [r * .5, 0], [r * 1.12, r * .3], [r * 1.12, r * 1.1], [r, r * 1.2], [r * .78, long * .82], [r * .82, long * .9], [r * 1.04, long * .97], [r * 1, long], [r * .6, long], [r * .56, long - .16], [0, long - .18]], { round: 15, turn: [0, -Math.PI / 2, 0], crease: .5 })
    for (const t of [.2, .46, .74]) f.turned(trim, [-back + long * t, 0, 0], [[r * .8, -.05], [r * (1.16 - t * .26), -.045], [r * (1.16 - t * .26), .045], [r * .8, .05]], { round: 15, turn: [0, -Math.PI / 2, 0] })
    f.ball(trim, [-back - r * .3, 0, 0], [r * .34, r * .34, r * .34], { round: 9 }); f.middle(() => { f.bent(trim, [[-back + long * .3, r * .9, 0], [-back + long * .37, r * 1.5, 0], [-back + long * .46, r * .92, 0]], r * .14, { round: 6 }) })
  })
}
const carriage = (f: Mason, y: number, s: number, { look = OAK, trim = IRON, wheels = .42 }: { look?: Paint; trim?: Paint; wheels?: number } = {}) => { f.both(() => { f.plate(look, [0, y, .27 * s], [[-.95 * s, -.42 * s], [.42 * s, -.38 * s], [.5 * s, -.02], [.18 * s, .1 * s], [-.1 * s, -.06 * s], [-.9 * s, -.2 * s]], .12 * s); f.middle(() => { f.block(trim, [.2 * s, y + .02 * s, .27 * s], [.3 * s, .07 * s, .15 * s], { edge: .2 }) }); wheel(f, [.06 * s, y - .32 * s, .46 * s], wheels * s, { thick: .1 * s, rim: look, tyre: trim }) }); f.block(look, [-.5 * s, y - .34 * s, 0], [.16 * s, .12 * s, .5 * s]); f.rod(trim, [.06 * s, y - .32 * s, -.5 * s], .05 * s, .05 * s, 1 * s, { round: 7, turn: [Math.PI / 2, -Math.PI / 2, 0] }) }
const gabion = (f: Mason, x: number, z: number, s = 1) => { f.turned(WICKER, [x, 0, z], [[.27 * s, 0], [.31 * s, .3 * s], [.28 * s, .62 * s], [.24 * s, .62 * s]], { round: 12 }); f.ball(EARTH, [x, .6 * s, z], [.25 * s, .1, .25 * s], { round: 9 }); f.fine(() => { for (const y of [.14, .3, .46]) f.hoop(DARK_OAK, [x, y * s, z], .3 * s, .02, { round: 12 }) }) }
function cannon(f: Mason) {
  const { level, calling } = f
  if (calling) {
    const top = calling === 1 ? 2.1 : 1.55; drum(f, ASHLAR, [1.32, 1.2], [0, top], { foot: .16, rim: .14, trim: GREY, bands: [.5], round: 8 }); crown(f, GREY, 1.36, top, { n: 8, tall: .3, round: 8 }); footing(f, 1.5, 12, CHALK, calling); door(f, 1.24); f.around(4, 1.26, () => { banner(f, [.03, top - .3, 0], 0, .4, .8, calling === 1 ? team() : cloth(0xb98a3a)) }, .4); f.turned(IRON, [0, top, 0], [[1, 0], [1, .1], [.9, .16], [0, .16]], { round: 18, crease: .5 })
    head(f, () => { f.both(() => { f.block(calling === 1 ? metal(0x4f6a96, .5) : IRON, [-.1, top + .58, .5], [1, .9, .16], { edge: .16, taper: [.62, 1] }); f.turned(GOLD, [-.1, top + (calling === 1 ? 1.2 : 1.02), .56], [[.17, 0], [.17, .1], [0, .12]], { round: 12, turn: [Math.PI / 2, -Math.PI / 2, 0] }) }); if (calling === 1) f.block(metal(0x4f6a96, .5), [-.78, top + .5, 0], [.5, .7, 1], { edge: .2 }) })
    if (calling === 1) gunned(f, () => { barrelled(f, 3.3, .3, .95, 2.75, BRONZE, GOLD, .06) }); else gunned(f, () => { for (const [y, z] of [[2.36, -.24], [2.36, .24], [2.84, -.24], [2.84, .24], [2.6, 0]]) barrelled(f, y, .16, .5, 1.35, BLACK, BRASS, 0, z); f.block(BRASS, [.3, 2.6, 0], [.14, .82, .86], { edge: .25 }) })
    f.middle(() => { balls(f, [-.7, top, .66], .1); balls(f, [-.7, top, -.66], .1) })
    return
  }
  const y = [0, 1.1, 1.9, 2.7, 3.4][level], top = y - .72 - level * .02, s = [0, 1, 1.08, 1.18, 1.3][level]
  if (level === 1) { f.turned(EARTH, [0, 0, 0], [[1.48, 0], [1.2, .26], [1, .28], [0, .3]], { round: 16 }); f.around(7, 1.18, k => { if (k) gabion(f, 0, 0, .9 + (k % 2) * .1) }); f.around(2, 1.25, () => { sack(f, [0, 0, .5], .2, SANDBAG); sack(f, [.05, .2, .42], .19, SANDBAG) }, .45); balls(f, [-.6, .3, .5], .1); barrel(f, [-.55, .3, -.55], .16, .36) }
  else {
    drum(f, level > 2 ? ASHLAR : rubble(0xa79e8e), [1.34, 1.18], [0, top], { foot: .14, rim: .16, trim: GREY, bands: level > 2 ? [.5] : [], round: level > 3 ? 20 : 8 }); crown(f, GREY, 1.36, top, { n: 8 + level, tall: .32, round: level > 3 ? 20 : 8 }); footing(f, 1.5, 12, CHALK, level * 5); door(f, 1.28); balls(f, [-.72, top, .5], .1); f.middle(() => { barrel(f, [-.66, top, -.6], .15, .34) }); f.around(level, 1.27, () => { banner(f, [.02, top - .28, 0], 0, .4, Math.min(1.1, top * .55)) }, .6)
    if (level > 3) f.around(3, 1.3, () => { f.turned(GREY, [0, 0, 0], [[.05, 1.1], [.3, 1.6], [.3, 3], [.34, 3.05], [.34, 3.2]], { round: 12 }); spire(f, BLUE, 3.2, .42, .85); window(f, [.27, 2.2, 0], 0, .1, .36, { frame: GREY, bars: false }) }, 1.1); if (level > 2) f.around(3, 1.24, () => { torch(f, [.03, top * .55, 0], 0) }, .1)
  }
  head(f, () => { carriage(f, y, s, { trim: level > 3 ? GOLD : IRON, look: level > 2 ? DARK_OAK : OAK, wheels: .36 }); if (level > 2) f.at([.42 * s, y, 0], [0, -.16, 0], () => { f.both(() => { f.block(level > 3 ? metal(0x4f6a96, .5) : IRON, [0, .1, .42 * s], [.06, .74, .42 * s], { edge: .2 }) }) }) }); gunned(f, () => { barrelled(f, y, .2 * s, .72 * s, (1.62 + level * .1) * s, level > 2 ? BRONZE : BLACK, level > 3 ? GOLD : level > 2 ? BRASS : IRON, .06) })
}
const mortar = (f: Mason, y: number, r: number, long: number, look: Paint, trim: Paint, pitch = .95, x = 0, z = 0) => { f.at([x, y, z], [0, pitch, 0], () => { f.turned(look, [-long * .52, 0, 0], [[0, -r * .4], [r * .7, -r * .22], [r * 1.02, r * .25], [r, long * .72], [r * 1.22, long * .8], [r * 1.22, long], [r * .82, long], [r * .78, long * .6], [0, long * .56]], { round: 16, turn: [0, -Math.PI / 2, 0], crease: .5 }); for (const t of [.2, .5]) f.turned(trim, [-long * .52 + long * t, 0, 0], [[r * .9, -.05], [r * 1.13, -.045], [r * 1.13, .045], [r * .9, .05]], { round: 16, turn: [0, -Math.PI / 2, 0] }) }) }
function bomb(f: Mason) {
  const { level, calling } = f, BRICK = stone(0x9a5a48), DARKB = stone(0x6e4238)
  if (calling) {
    const top = calling === 1 ? 2.2 : 2.4; drum(f, BRICK, [1.3, 1.16], [0, top], { foot: .16, rim: .18, trim: DARKB, bands: [.36, .7] }); crown(f, DARKB, 1.32, top, { n: 10, tall: .28 }); footing(f, 1.48, 12, CHALK, 7); door(f, 1.24); f.turned(IRON, [0, top, 0], [[1, 0], [1, .12], [.86, .2], [0, .2]], { round: 18, crease: .5 }); f.around(3, 1.2, () => { banner(f, [.04, top - .4, 0], 0, .42, 1, cloth(0xa84a3e)) }, .5)
    if (calling === 1) { head(f, () => { f.both(() => { f.plate(DARK_OAK, [0, top + .2, .62], [[-.7, 0], [.6, 0], [.42, .9], [-.3, 1.1]], .14); f.middle(() => { f.block(BRASS, [0, top + .3, .72], [1.1, .08, .04]) }) }) }); gunned(f, () => { for (let k = 0; k < 5; k++) mortar(f, 3.34 + (k % 2) * .16, .17, 1.05, k % 2 ? BLACK : IRON, BRASS, .95 + (k % 2) * .1, (k % 2) * -.28, (k - 2) * .24) }) }
    else { head(f, () => { f.both(() => { f.block(IRON, [0, top + .7, .82], [.6, 1.25, .2], { edge: .16, taper: [.6, 1] }); cog(f, [0, top + 1.2, .96], .36, BRASS, { turn: [0, 0, Math.PI / 2], n: 12 }) }); f.block(IRON, [-.7, top + .5, 0], [.4, .7, 1.2], { edge: .2 }); f.both(() => { f.rod(BLACK, [-.75, top + .85, .34], .2, .2, .5, { round: 10 }) }) }); gunned(f, () => { mortar(f, 3.72, .52, 1.5, BLACK, BRASS, 1.02) }) }
    return
  }
  const y = [0, 1.7, 2.4, 3.2, 4][level], top = y - .95, r = [0, .24, .28, .34, .4][level]
  if (level === 1) { f.block(EARTH, [0, .12, 0], [2.7, .3, 2.7], { edge: .3 }); f.around(4, 1.2, k => { for (let j = 0; j < 3; j++) f.at([0, .3 + j * .2, 0], [Math.PI / 2, 0, 0], () => { f.pipe(DARK_OAK, [-1.2 + (k + j) % 2 * .06, 0, 0], .11, .1, 2.4, 8) }) }); f.block(BOARDS, [0, .66, 0], [1.7, .14, 1.7], { edge: .06 }); crate(f, [-.8, .3, .75], .36, .3); barrel(f, [-.75, .3, -.75], .17, .4, plain(0x9a4a3c), IRON) }
  else { drum(f, level > 2 ? BRICK : rubble(0xa59585), [1.28, 1.14], [0, top], { foot: .16, rim: .2, trim: level > 2 ? DARKB : GREY, bands: level > 2 ? [.5] : [] }); crown(f, level > 2 ? DARKB : GREY, 1.32, top, { n: 10, tall: .3 }); footing(f, 1.46, 12, CHALK, level * 4); door(f, 1.22); f.around(level, 1.2, () => { banner(f, [.03, top - .34, 0], 0, .4, Math.min(1.05, top * .5), cloth(0xa84a3e)) }, .6); if (level > 2) f.around(2, 1.18, () => { window(f, [0, top * .4, 0], 0, .2, .4, { arch: true, frame: DARKB, bars: false }) }, 1.7)
    // A crane that lifts the next bomb.
    f.at([-.78, top, .78], [2.4, 0, 0], () => { f.block(OAK, [0, .8, 0], [.13, 1.6, .13], { edge: .15 }); f.block(OAK, [.32, 1.56, 0], [.9, .1, .1], { edge: .15 }); f.block(OAK, [.2, 1.3, 0], [.5, .07, .07], { turn: [0, .85, 0] }); f.middle(() => { f.rod(ROPE, [.7, .95, 0], .015, .015, .6, { round: 4 }); f.ball(BLACK, [.7, .82, 0], [.14, .14, .14], { round: 10 }); f.rod(BRASS, [.7, .94, 0], .045, .04, .05, { round: 7 }) }) }) }
  head(f, () => { f.turned(IRON, [0, level === 1 ? .7 : top, 0], [[.62, 0], [.62, .1], [.4, .16], [0, .16]], { round: 14, crease: .5 }); f.both(() => { f.plate(level > 2 ? DARK_OAK : OAK, [0, level === 1 ? .75 : top + .08, r * 1.3], [[-.55, 0], [.5, 0], [.34, .62], [-.2, .74]], .13); f.turned(level > 3 ? GOLD : BRASS, [.02, y - .32, r * 1.3 + .04], [[.13, 0], [.13, .06], [0, .08]], { round: 10, turn: [Math.PI / 2, -Math.PI / 2, 0] }) }) }); gunned(f, () => { mortar(f, y - .32, r, [0, .95, 1.1, 1.25, 1.42][level], level > 2 ? BLACK : IRON, level > 3 ? GOLD : BRASS) })
  if (level > 3) flag(f, [.8, top + .1, -.85], 1.5, { look: cloth(0xa84a3e), long: .7 })
}

// ---- light ---------------------------------------------------------------------------------------------------------------
/** A pair of golden wings, spread upwards. */
const wings = (f: Mason, y: number, s: number, look = GOLD) => { f.both(() => { for (let k = 0; k < (f.far ? 3 : 6); k++) { const n = f.far ? 3 : 6, t = k / (n - 1), a = .2 + t * .95, l = s * (1.12 - t * .38); f.plate(look, [0, y + t * .1 * s, .08 * s], [[0, -.05 * s], [l * .7, -.09 * s], [l, 0], [l * .7, .07 * s], [0, .06 * s]], .035 * s, { turn: [-Math.PI / 2, a, 0] }) } }) }
const sunburst = (f: Mason, y: number, r: number, look = GOLD) => { f.turned(look, [0, y, 0], [[r * .5, -.05], [r * .6, 0], [r * .5, .05], [0, .06]], { round: 18, turn: [0, -Math.PI / 2, 0] }); f.around(1, 0, () => { for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, l = k % 2 ? r * .82 : r * 1.12; f.plate(look, [0, y, 0], [[Math.cos(a - .12) * r * .52, Math.sin(a - .12) * r * .52], [Math.cos(a) * l, Math.sin(a) * l], [Math.cos(a + .12) * r * .52, Math.sin(a + .12) * r * .52]], .045, { turn: [Math.PI / 2, 0, 0] }) } }) }
function holy(f: Mason) {
  const { level, calling } = f, LIGHT = gem(0xe0b04e, 0xfff0c0), column = (r: number, y0: number, y1: number) => f.turned(WHITE, [0, 0, 0], [[r * 1.5, y0], [r * 1.5, y0 + .08], [r * 1.1, y0 + .14], [r, y0 + .2], [r * .88, y1 - .2], [r * 1.35, y1 - .08], [r * 1.35, y1]], { round: 12, crease: .5 })
  if (calling === 2) {
    // A round temple whose dome lets the light out.
    f.turned(MARBLE, [0, 0, 0], [[1.5, 0], [1.5, .16], [1.34, .17], [1.34, .34], [1.18, .35], [1.18, .52], [0, .52]], { round: 24, crease: .4 }); f.around(8, 1.02, () => { column(.1, .52, 2.5) }); f.turned(MARBLE, [0, 0, 0], [[.86, 2.5], [1.24, 2.5], [1.24, 2.68], [1.18, 2.72]], { round: 24, crease: .4 }); f.turned(GOLD, [0, 0, 0], [[1.18, 2.72], [1.26, 2.76], [1.26, 2.84], [1.16, 2.86]], { round: 24, crease: .4 })
    f.around(8, 0, () => { f.bent(GOLD, [[1.12, 2.86, 0], [.98, 3.34, 0], [.6, 3.72, 0], [.22, 3.9, 0]], [.055, .05, .045, .04], { round: 6 }) }); f.turned(gem(0xc99a48, 0xf4dda4), [0, 0, 0], [[1.08, 2.86], [.94, 3.32], [.56, 3.68], [.2, 3.86]], { round: 20 }); f.turned(GOLD, [0, 3.84, 0], [[.26, 0], [.3, .08], [.16, .16], [0, .18]], { round: 14 }); f.moving(FLOAT, [0, 4.4, 0], () => { f.gem(LIGHT, [0, 4.05, 0], .2, .74, { sides: 6, foot: .45, tip: .45 }) }); f.moving(SPIN, [0, 0, 0], () => { f.hoop(GOLD, [0, 4.42, 0], .5, .03, { round: 26, turn: [0, .2, 0] }) })
    f.moving(PULSE, [0, .9, 0], () => { f.ball(glow(0xfff0c0), [0, 1.35, 0], [.22, .4, .22], { round: 10 }) }); f.turned(MARBLE, [0, .52, 0], [[.36, 0], [.24, .1], [.2, .4], [.34, .5], [0, .5]], { round: 14, crease: .5 }); f.around(4, 1.2, () => { banner(f, [.05, 2.48, 0], 0, .34, 1.1, plain(0xf4ecd8, .1)) }, .39); return
  }
  if (calling === 1) {
    // A blade of white stone and gold that points at heaven.
    f.turned(MARBLE, [0, 0, 0], [[1.42, 0], [1.42, .2], [1.2, .22], [1.2, .44], [0, .44]], { round: 8, crease: .3 }); drum(f, MARBLE, [.9, .7], [.44, 2.1], { rim: .24, trim: GOLD, bands: [.5], round: 8 }); f.around(4, .98, () => { column(.12, .44, 2.2); f.ball(GOLD, [0, 2.28, 0], [.13, .13, .13], { round: 9 }) }, .78)
    head(f, () => { f.plate(WHITE, [0, 2.1, 0], [[-.42, 0], [.42, 0], [.32, 2.9], [0, 4.5], [-.32, 2.9]], .5, { edge: .4, turn: [Math.PI / 2, 0, 0] }); f.plate(GOLD, [.05, 2.4, 0], [[-.1, 0], [.1, 0], [.07, 2.5], [0, 3.8], [-.07, 2.5]], .5, { edge: .3, turn: [Math.PI / 2, 0, 0] }); wings(f, 2.9, 1.25); f.hoop(GOLD, [.16, 5.8, 0], .34, .05, { round: 20, turn: [0, 0, Math.PI / 2] }); f.ball(LIGHT, [.16, 5.8, 0], [.1, .28, .28], { round: 14 }) }); f.moving(SPIN, [0, 0, 0], () => { f.hoop(GOLD, [0, 4.6, 0], .78, .03, { round: 26 }); f.around(4, .78, () => { f.gem(LIGHT, [0, 4.46, 0], .06, .28, { sides: 5, foot: .5, tip: .5 }) }) }); return
  }
  const y = [0, 2.5, 3.6, 4.6, 5.9][level]
  f.turned(MARBLE, [0, 0, 0], [[1.36, 0], [1.36, .16], [1.16, .18], [1.16, .36], [0, .36]], { round: level > 2 ? 20 : 8, crease: .3 })
  if (level === 1) { column(.22, .36, 1.75); f.around(4, 1.02, () => { f.turned(WHITE, [0, .36, 0], [[.12, 0], [.08, .1], [.08, .4], [.13, .48], [0, .5]], { round: 9 }); f.moving(PULSE, [0, .9, 0], () => { f.turned(glow(0xffe09a), [0, .84, 0], [[.05, 0], [.06, .06], [0, .22]], { round: 6 }) }) }, .78) }
  else {
    const top = y - 1.3; f.around(level + 2, .86, () => { column(.12, .36, top) }, .4); drum(f, MARBLE, [.62, .5], [.36, top], { trim: GOLD, bands: [.5], round: 14 }); f.turned(MARBLE, [0, 0, 0], [[.4, top], [1.1, top], [1.1, top + .16], [1, top + .2]], { round: 20, crease: .4 }); f.turned(GOLD, [0, 0, 0], [[1, top + .18], [1.12, top + .2], [1.12, top + .27], [0, top + .3]], { round: 20, crease: .4 })
    f.around(level + 2, .5, k => { window(f, [.1, .9 + (k % 2) * .3, 0], 0, .15, .55, { arch: true, frame: GOLD, bars: false }) }, .85); f.around(level === 2 ? 2 : 4, 1.06, () => { banner(f, [.05, top + .04, 0], 0, .32, Math.min(1.5, top * .42), plain(0xf4ecd8, .1)) }, .78)
    if (level > 2) f.around(4, .95, () => { f.ball(GOLD, [0, top + .38, 0], [.1, .1, .1], { round: 9 }); f.rod(GOLD, [0, top + .42, 0], .04, .005, .4, { round: 7 }) }, 0); if (level > 3) f.turned(WHITE, [0, 0, 0], [[.72, top + .28], [.6, top + .5], [.24, top + .72], [.2, y - .5]], { round: 16 })
  }
  head(f, () => { f.rod(GOLD, [0, y - (level > 1 ? 1.04 : .8), 0], .11, .08, level > 1 ? .6 : .36, { round: 9 }); sunburst(f, y, .42 + level * .05); if (level > 1) wings(f, y - .3, .62 + level * .1) }); f.moving(FLOAT, [0, y, 0], () => { f.ball(LIGHT, [0, y, 0], [.17 + level * .02, .17 + level * .02, .17 + level * .02], { round: 14 }) }); if (level > 2) f.moving(SPIN, [0, 0, 0], () => { f.hoop(GOLD, [0, y + .62, 0], .34, .028, { round: 22 }) })
}
export const FORTS: Record<string, (f: Mason) => void> = { arrow, flame, magic, cannon, bomb, holy }
