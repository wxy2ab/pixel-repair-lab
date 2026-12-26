// What a kingdom builds besides towers and camps: the smithy and the university, the heart it all stands for, walls and mines,
// scaffolds, and the black gate that the horde comes out of.
import { chance, type Vec } from '../../interstellar-defense/art/forge'
import {
  ASHLAR, balls, barrel, battlement, BLACK, BLUE, BOARDS, BOB, brazier, BRASS, BROWN, cog, COPPER, crate, DARK_OAK, door, drum, ember, flag, FLOAT, framed, gable, gem, glow, GOLD, GREY, HEAD, IRON, LIME, LINEN,
  MARBLE, type Mason, metal, OAK, PALE_OAK, plain, PULSE, PUMP, ROPE, rubble, SHINGLE, SPIN, STEEL, stone, team, tile, window, cloth, spire, banner,
} from './mason'

const right = Math.PI / 2, half = Math.PI
const PAVING = stone(0xa89f8d), ROUGH = rubble(0xaaa294), WHITE = plain(0xd3cab6, .4), BRICK = stone(0x8a6a58), HOT = ember(0xff7a28), LIGHT = gem(0xe0b04e, 0xfff0c0)
/** A paved square with a kerb. */
const square = (f: Mason, look = PAVING) => { f.one(() => { f.block(GREY, [0, .02, 0], [4.86, .14, 4.86], { edge: .3 }); f.block(look, [0, .06, 0], [4.5, .12, 4.5], { edge: .1 }) }) }
const stack = (f: Mason, [x, y, z]: Vec, r: number, h: number, look = BRICK) => { f.at([x, y, z], () => { f.turned(look, [0, 0, 0], [[r * 1.15, 0], [r * .8, h * .9], [r * 1.12, h * .93], [r * 1.12, h], [r * .75, h], [0, h - .06]], { round: 11, crease: .5 }); f.ball(HOT, [0, h - .03, 0], [r * .66, .04, r * .66], { round: 8 }) }) }

function workshop(f: Mason) {
  const level = Math.min(4, f.level), roof = level > 2 ? SHINGLE : BROWN; square(f)
  f.at([-.75, .1, -.35], () => {
    const h = 1.35 + (level > 1 ? .75 : 0), w = 3.2; f.block(GREY, [0, .2, 0], [2.7, .42, w + .14], { edge: .08 }); f.block(BRICK, [0, .75, 0], [2.5, 1.2, w], { edge: .03 }); if (level > 1) framed(f, LIME, [0, 1.3, 0], [2.66, h - 1.2, w + .16], { bays: 4 })
    gable(f, roof, [0, h + .1, 0], [w + (level > 1 ? .16 : 0), 2.66, 1.2], { yaw: right, wall: LIME }); f.block(plain(0x130f0d, .05), [1.27, .72, .6], [.05, 1.15, 1.5], { edge: 0 }); f.block(HOT, [1.22, .42, .6], [.12, .34, .7], { edge: .2 }); for (const s of [-1, 1]) f.block(GREY, [1.3, .72, .6 + s * .84], [.18, 1.26, .2], { edge: .12 }); f.block(DARK_OAK, [1.32, 1.36, .6], [.2, .18, 2], { edge: .12 }); door(f, [1.28, .06, -.95], 0, .56, .88); window(f, [1.35, 1.6, .6], 0, .4, .4, { shutters: BOARDS }); window(f, [1.35, 1.6, -.6], 0, .4, .4, { shutters: BOARDS })
    stack(f, [-.5, h - .1, .95], .32, 1.9 + level * .16); if (level > 1) stack(f, [-.5, h - .1, .2], .26, 1.5 + level * .14); if (level > 3) stack(f, [-.5, h - .1, -.95], .28, 2)
  })
  // The hammer that never stops, driven by a big wheel.
  f.at([1.35, .1, -.9], () => { f.both(() => { f.block(DARK_OAK, [0, .75, .34], [.16, 1.5, .14], { edge: .15 }) }); f.block(DARK_OAK, [0, 1.52, 0], [.22, .16, .9], { edge: .15 }); f.moving(PUMP, [0, 0, 0], () => { f.block(IRON, [0, .92, 0], [.3, .42, .32], { edge: .14 }); f.rod(STEEL, [0, 1.1, 0], .05, .05, .5, { round: 7 }) }); f.block(BLACK, [0, .3, 0], [.5, .2, .34], { edge: .16, taper: [.8, .8] }); f.block(GREY, [0, .12, 0], [.6, .24, .5], { edge: .1 }); f.ball(ember(0xffa040), [0, .43, 0], [.12, .04, .08], { round: 7 }) })
  if (level > 1) f.at([-.75, 1.1, 1.72], () => { cog(f, [0, 0, 0], .62, BRASS, { turn: [0, 0, right], n: 14, thick: .14 }); cog(f, [.86, .3, 0], .34, COPPER, { turn: [0, 0, right], n: 10, thick: .12 }) })
  f.at([1.15, .1, 1.3], () => { f.block(OAK, [0, .22, 0], [.34, .44, .34], { edge: .1 }); f.block(BLACK, [0, .52, 0], [.62, .16, .24], { edge: .2 }); f.rod(BLACK, [.28, .52, 0], .08, .01, .28, { round: 7, turn: [0, -right, 0] }); f.middle(() => { f.at([.02, .62, .04], [.4, .1, 0], () => { f.block(STEEL, [.1, .02, 0], [.4, .03, .07]) }) }) })
  f.at([1.85, .1, .5], () => { f.turned(OAK, [0, 0, 0], [[.26, 0], [.3, .4], [.26, .42]], { round: 12, crease: .5 }); f.turned(plain(0x5f8ba0, .8), [0, .36, 0], [[.27, 0], [0, .01]], { round: 12 }) }); balls(f, [1.9, .1, 1.9], .13); crate(f, [.35, .1, 2], .42, .2); barrel(f, [-.2, .1, 2], .19, .44); f.middle(() => { f.at([-1.6, .1, 2.02], () => { for (let k = 0; k < 6; k++) f.pipe(k % 2 ? STEEL : IRON, [-.4, .08 + Math.floor(k / 3) * .12, (k % 3 - 1) * .13], .05, .05, .9, 6) }) })
  if (level > 2) { f.at([.55, .1, -1.95], () => { f.turned(COPPER, [0, 0, 0], [[.3, 0], [.34, .1], [.34, 1.1], [.18, 1.36], [0, 1.4]], { round: 13 }); f.bent(COPPER, [[0, 1.3, 0], [0, 1.7, .1], [-.5, 1.75, .3]], .06, { round: 7 }); f.middle(() => { f.turned(BRASS, [.3, .7, 0], [[.12, 0], [.12, .04], [0, .05]], { round: 10, turn: [0, -right, 0] }) }) }) }
  if (level > 3) { flag(f, [1.9, .1, -1.95], 2.6, { long: .8 }); f.at([-.75, 4.05, -.35], () => { f.at([0, 0, 0], [0, 0, .5], () => { f.rod(DARK_OAK, [0, -.5, 0], .05, .05, 1.1, { round: 7 }); f.block(GOLD, [0, .6, 0], [.3, .28, .62], { edge: .14 }) }) }) }
}
function university(f: Mason) {
  const level = Math.min(4, f.level), DOME = metal(0x5f7f8e, .5); square(f, stone(0xb8b0a0))
  f.at([-.45, .1, 0], () => {
    const h = 1.5 + level * .24; f.turned(GREY, [0, 0, 0], [[1.52, 0], [1.52, .18], [1.38, .2], [1.38, .36]], { round: 20, crease: .4 }); f.turned(ASHLAR, [0, 0, 0], [[1.26, .3], [1.22, h]], { round: 20 }); f.around(8, 1.32, () => { f.turned(WHITE, [0, .34, 0], [[.13, 0], [.1, .08], [.085, h - .56], [.14, h - .42]], { round: 9, crease: .5 }) }, half / 8); f.turned(WHITE, [0, 0, 0], [[1.2, h - .12], [1.5, h - .08], [1.5, h + .06], [1.4, h + .12], [0, h + .12]], { round: 20, crease: .4 })
    f.around(8, 1.25, k => { if (k !== 4) window(f, [0, .72, 0], 0, .26, .62, { arch: true, frame: GREY }) }, half); f.turned(ASHLAR, [0, 0, 0], [[1.02, h + .1], [1, h + .5]], { round: 18 }); f.turned(GOLD, [0, 0, 0], [[1, h + .46], [1.1, h + .5], [1.1, h + .56], [1, h + .6]], { round: 18, crease: .4 })
    f.moving(HEAD, [0, 0, 0], () => { f.ball(DOME, [0, h + .54, 0], [1.02, 1, 1.02], { from: .5, to: 1, round: 20 }); f.middle(() => { f.around(8, 0, () => { f.bent(BRASS, [[1.03, h + .56, 0], [.88, h + 1.1, 0], [.5, h + 1.46, 0], [.06, h + 1.57, 0]], .028, { round: 5 }) }) }); f.at([.55, h + 1, 0], [0, .52, 0], () => { f.block(plain(0x18212c, .4), [.05, .1, 0], [.9, .5, .44], { edge: .1 }); f.pipe(BRASS, [-.2, .14, 0], .2, .17, .85, 14); f.pipe(BRASS, [.6, .14, 0], .15, .13, .5, 13); f.turned(GOLD, [1.1, .14, 0], [[.12, -.03], [.18, 0], [.18, .06], [.12, .08]], { round: 13, turn: [0, -right, 0] }); f.turned(gem(0x5f9ac8, 0xe0f2ff), [1.12, .14, 0], [[.12, 0], [0, .03]], { round: 12, turn: [0, -right, 0] }) }) })
  })
  // The entrance: columns, a gable and steps.
  f.at([1.05, .1, 0], () => { for (const y of [0, 1, 2]) f.block(MARBLE, [.62 - y * .14, .05 + y * .09, 0], [.36, .1 + y * .02, 1.7 - y * .12], { edge: .1 }); for (const z of [-.62, -.22, .22, .62]) f.turned(WHITE, [.3, .24, z], [[.11, 0], [.08, .06], [.07, 1.12], [.11, 1.2]], { round: 9, crease: .5 }); f.block(WHITE, [.1, 1.5, 0], [.8, .14, 1.62], { edge: .1 }); gable(f, tile(0x4c6386), [.1, 1.56, 0], [.72, 1.5, .46], { wall: WHITE, beam: GOLD, over: .1 }); f.middle(() => { f.turned(GOLD, [.5, 1.74, 0], [[.12, 0], [0, .03]], { round: 11, turn: [0, -right, 0] }) }); door(f, [-.02, .22, 0], 0, .5, .9, { frame: GOLD }) })
  if (level > 1) f.at([-1.75, .1, 1.7], () => { const h = 2.3 + level * .3; drum(f, ASHLAR, [.52, .46], [0, h], { trim: GREY, rim: .12, bands: [.4, .7], round: 13 }); spire(f, BLUE, h, .64, 1.3); f.around(3, .5, k => { window(f, [0, h * (.36 + k * .16), 0], 0, .14, .4, { arch: true, frame: GREY, bars: false }) }) })
  if (level > 2) f.at([-1.75, .1, -1.7], () => { const h = 2.1 + level * .25; drum(f, ASHLAR, [.52, .46], [0, h], { trim: GREY, rim: .16, bands: [.5], round: 13 }); battlementRing(f, h); f.moving(SPIN, [0, 0, 0], () => { f.hoop(GOLD, [0, h + .85, 0], .5, .03, { round: 24, turn: [0, .4, 0] }); f.hoop(BRASS, [0, h + .85, 0], .36, .025, { round: 20, turn: [1.3, -.5, 0] }); f.ball(gem(0x6f86d8, 0xdce4ff), [.46, h + 1.04, 0], [.08, .08, .08], { round: 8 }) }); f.ball(GOLD, [0, h + .85, 0], [.16, .16, .16], { round: 11 }); f.rod(BRASS, [0, h, 0], .05, .04, .7, { round: 7 }) })
  // Books, a globe, and a tree to read under.
  f.at([1.7, .1, 1.7], () => { f.block(DARK_OAK, [0, .34, 0], [.5, .06, .9], { edge: .1 }); for (const s of [-1, 1]) f.block(DARK_OAK, [0, .16, s * .36], [.42, .32, .07]); f.middle(() => { for (const [k, c] of [[0, 0x7a3f34], [1, 0x3f5c7a], [2, 0x5f6a3f]] as const) f.block(plain(c, .2), [.02, .4 + k * .06, -.2], [.26, .055, .2], { turn: [k * .4, 0, 0] }); f.block(LINEN, [.02, .39, .16], [.26, .03, .34]); f.ball(gem(0x4f8ab0, 0xb8d8a8), [-.05, .54, .34], [.12, .12, .12], { round: 11 }); f.hoop(BRASS, [-.05, .54, .34], .15, .014, { round: 14, turn: [0, 0, right] }) }) })
  f.at([1.7, .1, -1.75], () => { f.turned(MARBLE, [0, 0, 0], [[.34, 0], [.3, .1], [.24, .46], [.34, .52], [0, .54]], { round: 12, crease: .5 }); f.block(GOLD, [0, .66, 0], [.4, .08, .56], { edge: .1, turn: [0, .3, 0] }); f.middle(() => { f.both(() => { f.block(LINEN, [0, .73, .13], [.36, .05, .25], { edge: .1, turn: [0, .3, .16] }) }) }) })
  if (level > 3) { f.around(4, 3.05, () => { f.moving(PULSE, [0, 1.3, 0], () => { f.ball(glow(0xffe0a0), [0, 1.36, 0], [.08, .11, .08], { round: 8 }) }); f.rod(BRASS, [0, .1, 0], .045, .035, 1.16, { round: 7 }) }, right / 2); f.at([-.45, 0, 0], () => { f.around(2, 1.4, () => { banner(f, [0, 1.9, 0], 0, .4, 1.1) }, .9); f.around(2, 1.4, () => { banner(f, [0, 1.9, 0], 0, .4, 1.1) }, -.9) }) }
}
const battlementRing = (f: Mason, h: number) => { f.around(7, .54, () => { f.block(GREY, [0, h + .1, 0], [.12, .22, .26], { edge: .14 }) }) }

// ---- the heart of the kingdom --------------------------------------------------------------------------------------------
/** The basin that the crystal floats over, and the round court about it. */
function core(f: Mason) {
  f.turned(MARBLE, [0, 0, 0], [[2.95, -.1], [2.95, .12], [2.62, .13], [2.62, .28], [2.28, .29], [2.28, .44], [0, .44]], { round: 32, crease: .3 }); f.turned(GOLD, [0, 0, 0], [[2.6, .28], [2.64, .3], [2.6, .33]], { round: 32 })
  f.turned(WHITE, [0, .44, 0], [[1.28, 0], [1.42, .1], [1.3, .24], [1.5, .56], [1.62, .72], [1.5, .8], [1.28, .74], [.9, .5], [0, .46]], { round: 28, crease: .7 }); f.turned(gem(0x5f9fd8, 0xd8f0ff), [0, 1.02, 0], [[1.36, 0], [0, .03]], { round: 24 })
  f.around(4, 1.36, () => { f.bent(GOLD, [[.16, .5, 0], [.5, 1.2, 0], [.36, 2, 0], [-.06, 2.5, 0]], [.15, .13, .09, .02], { round: 8 }); f.middle(() => { f.ball(GOLD, [.5, 1.2, 0], [.17, .13, .17], { round: 9 }); f.gem(gem(0x4f8fd0, 0xd8eeff), [.62, 1.1, 0], .07, .24, { sides: 5, foot: .5, tip: .5 }) }) }, right / 2)
  f.around(8, 2.45, k => { f.turned(WHITE, [0, .28, 0], [[.17, 0], [.12, .08], [.1, .36], [.16, .44], [0, .46]], { round: 9, crease: .5 }); f.moving(PULSE, [0, .8, 0], () => { f.turned(glow(0xa8d4ff), [0, .74, 0], [[.07, 0], [.08, .08], [.03, .24], [0, .34]], { round: 6 }) }); void k }, half / 8)
  f.middle(() => { f.around(4, 2.78, () => { f.block(MARBLE, [.1, .1, 0], [.5, .1, 1.1], { edge: .15 }) }); f.around(16, 1.95, k => { f.block(k % 2 ? GOLD : plain(0x4a6188, .3), [0, .445, 0], [.3, .02, .1], { edge: 0 }) }) })
}
/** The crystal itself; `level` 2 to 4 has lost one, two or three splinters. */
function heart(f: Mason) {
  const LIFE = gem(0x3f86cc, 0xe8f8ff), lost = f.level - 1
  f.gem(LIFE, [0, 1.35, 0], .78, 3.1, { sides: 6, foot: .3, tip: .36 }); for (let k = 0; k < 3; k++) if (k >= lost) f.at([0, 0, 0], [k * 2.09 + .5, 0, 0], () => { f.gem(LIFE, [.62, 1.7, 0], .3, 1.5, { sides: 5, foot: .3, tip: .4, turn: [k, -.2, 0] }) }); f.fine(() => { f.around(5, .95, k => { f.gem(LIFE, [0, 2.2 + (k * 7 % 5) * .3, 0], .05, .22, { sides: 5, foot: .5, tip: .5 }) }) })
}
/** Rings about the crystal that turn against each other. */
function orbit(f: Mason) { f.moving(SPIN, [0, 0, 0], () => { f.hoop(GOLD, [0, 2.9, 0], 1.42, .05, { round: 40, turn: [0, .22, 0] }); f.around(6, 1.42, k => { if (k % 2) f.gem(gem(0x4f8fd0, 0xd8eeff), [0, 2.76, 0], .06, .28, { sides: 5, foot: .5, tip: .5 }) }) }); f.moving(BOB, [0, 2.9, 0], () => { f.hoop(BRASS, [0, 2.9, 0], 1.18, .035, { round: 36, turn: [1.4, -.5, 0] }) }) }
/** More life: buttresses, a ring of pillars, a second basin wall. */
function courtHp(f: Mason) {
  f.around(8, 2.95, () => { f.block(WHITE, [0, .3, 0], [.44, .6, .34], { edge: .12, taper: [.6, .8] }) })
  if (f.level > 1) f.around(8, 3.05, () => { f.turned(WHITE, [0, .5, 0], [[.2, 0], [.14, .1], [.12, 1.5], [.2, 1.62], [.2, 1.7], [0, 1.7]], { round: 10, crease: .5 }); f.ball(GOLD, [0, 2.32, 0], [.13, .13, .13], { round: 9 }) })
  if (f.level > 2) { f.hoop(WHITE, [0, 2.36, 0], 3.05, .12, { round: 40, tall: 1 }); f.hoop(GOLD, [0, 2.5, 0], 3.05, .045, { round: 40 }); f.around(8, 3.05, () => { f.gem(gem(0x4f8fd0, 0xd8eeff), [0, 2.5, 0], .1, .5, { sides: 6, foot: .3, tip: .5 }) }, half / 8) }
}
/** More guard: shields, then knights of stone, then a wall with banners. */
function courtGuard(f: Mason) {
  f.around(4, 3.3, () => { f.plate(metal(0x4f6a96, .5), [0, .5, 0], [[-.4, .46], [.4, .46], [.36, -.16], [0, -.56], [-.36, -.16]], .1, { edge: .3, turn: [right, 0, 0] }); f.plate(GOLD, [.05, .52, 0], [[-.08, .34], [.08, .34], [.06, -.3], [-.06, -.3]], .06, { turn: [right, 0, 0] }) }, right / 2)
  if (f.level > 1) f.around(4, 3.35, () => { f.block(GREY, [0, .3, 0], [.8, .6, .8], { edge: .1 }); f.turned(WHITE, [0, .6, 0], [[.3, 0], [.24, .5], [.3, 1], [.2, 1.36], [.1, 1.44]], { round: 11 }); f.ball(WHITE, [0, 2.2, 0], [.18, .22, .18], { round: 10 }); f.plate(GOLD, [0, 2.36, 0], [[-.16, 0], [.16, -.02], [-.12, .26]], .05); f.both(() => { f.ball(WHITE, [0, 1.86, .32], [.17, .15, .16], { round: 9 }) }); f.block(STEEL, [.34, 1.06, 0], [.06, 1.2, .15], { edge: .3, taper: [1, 1] }); f.block(GOLD, [.34, 1.62, 0], [.1, .08, .46], { edge: .2 }) })
  if (f.level > 2) f.around(4, 3.55, () => { battlement(f, ASHLAR, [0, .5, 0], 2.1, { tall: .34 }); f.block(ASHLAR, [0, .26, 0], [.3, .54, 2.1], { edge: .06 }); banner(f, [.17, .9, 0], 0, .5, .7) }, right / 2)
}
/** More power: lenses that throw its light at the horde. */
function courtPower(f: Mason) {
  f.around(3, 2.2, () => { f.rod(GOLD, [0, .44, 0], .1, .06, 1, { round: 9 }); f.gem(LIGHT, [0, 1.4, 0], .14, .6, { sides: 6, foot: .4, tip: .45 }) }, .5)
  if (f.level > 1) f.moving(SPIN, [0, 0, 0], () => { f.hoop(GOLD, [0, 4.3, 0], 1, .045, { round: 32 }); f.around(6, 1, () => { f.gem(LIGHT, [0, 4.1, 0], .08, .44, { sides: 5, foot: .5, tip: .5 }) }) })
  if (f.level > 2) f.moving(FLOAT, [0, 5.2, 0], () => { f.hoop(GOLD, [0, 5.3, 0], .56, .06, { round: 26, turn: [0, 0, right] }); f.around(8, .02, k => { f.at([0, 5.3, 0], [0, 0, k * half / 4], () => { f.rod(GOLD, [0, .56, 0], .06, .004, k % 2 ? .26 : .46, { round: 5 }) }) }); f.ball(LIGHT, [0, 5.3, 0], [.24, .24, .24], { round: 14 }) })
}

// ---- walls and mines ---------------------------------------------------------------------------------------------------------
/** Two metres of wall along z; `level` says what it is made of. Both ends overlap a little, so that rows close. */
function wall(f: Mason) {
  if (f.level === 1) {
    const n = f.far > 1 ? 4 : 8, r = chance(3); for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * 2.04 / n, h = 1.35 + r() * .3; f.at([(k % 2) * .05, -.1, z], [r() * 3, (r() - .5) * .05, 0], () => { f.turned(OAK, [0, 0, 0], [[1.06 / n, 0], [1 / n, h], [.02, h + .3]], { round: 8, crease: .5 }) }) }
    for (const y of [.42, 1.1]) f.block(DARK_OAK, [-.17, y, 0], [.1, .13, 2.06], { edge: .15 }); f.middle(() => { for (const z of [-.6, .6]) f.block(OAK, [-.5, .5, z], [.1, 1.25, .1], { edge: .15, turn: [0, 0, 0] }), f.block(DARK_OAK, [-.46, .46, z], [.09, 1.3, .09], { edge: .15, turn: [0, -.72, 0] }); for (const z of [-.75, -.25, .25, .75]) f.hoop(ROPE, [0, 1.1, z], .15, .025, { round: 9 }) })
  } else if (f.level === 2) {
    f.block(ASHLAR, [0, .6, 0], [.86, 1.34, 2.04], { edge: .05, taper: [.86, 1] }); f.block(GREY, [0, .1, 0], [1.04, .34, 2.04], { edge: .12 }); f.block(GREY, [0, 1.28, 0], [.92, .12, 2.05], { edge: .2 }); battlement(f, GREY, [.3, 1.32, 0], 2.04, { tall: .38, thick: .22, low: .12 }); f.middle(() => { for (const z of [-.6, .3]) f.block(plain(0x1d1814), [.4, .82, z], [.06, .34, .08]) })
  } else if (f.level === 3) {
    const PLATE = metal(0x62718a, .5), EDGE = metal(0x3f4654, .4); f.block(GREY, [0, .12, 0], [1.06, .38, 2.04], { edge: .1 }); f.block(PLATE, [0, .86, 0], [.7, 1.3, 2.04], { edge: .05, taper: [.8, 1] }); for (const z of [-.68, 0, .68]) { f.block(EDGE, [.02, .84, z], [.84, 1.36, .14], { edge: .15, taper: [.8, 1] }); f.rod(STEEL, [.02, 1.5, z], .08, .006, .36, { round: 7 }) } f.block(EDGE, [0, 1.5, 0], [.68, .12, 2.05], { edge: .2 }); f.middle(() => { for (const z of [-.34, .34]) { f.rod(STEEL, [.32, .95, z], .1, .008, .4, { round: 7, turn: [0, -right, 0] }); for (const y of [.45, 1.3]) for (const q of [-.24, .24]) f.ball(STEEL, [.36 - y * .04, y, z + q], [.03, .035, .035], { round: 6 }) } })
  } else {
    const MITHRIL = metal(0xa8c4d2, .8), RUNE = glow(0x8fdcf4); f.block(stone(0x8fa0ac), [0, .12, 0], [1.02, .38, 2.04], { edge: .12 }); for (const z of [-.68, 0, .68]) f.plate(MITHRIL, [0, .2, z], [[-.35, 0], [.35, 0], [.35, 1.16], [0, 1.72], [-.35, 1.16]], .46, { edge: .3, turn: [right, 0, 0] }); f.block(GOLD, [0, .42, 0], [.62, .1, 2.05], { edge: .2 }); f.middle(() => { for (const z of [-.68, 0, .68]) { f.gem(RUNE, [.24, .74, z], .07, .5, { sides: 4, foot: .5, tip: .5 }); f.block(RUNE, [-.24, .98, z], [.02, .4, .05], { edge: 0 }) } })
  }
}
/** Half buried where the horde will tread; `level` says what is in it. */
function mine(f: Mason) {
  f.turned(rubble(0x8a7a62), [0, 0, 0], [[.62, 0], [.46, .07], [.4, .08]], { round: 13 })
  if (f.level === 1) { f.ball(BLACK, [0, .12, 0], [.34, .24, .34], { round: 14 }); f.around(6, .25, () => { f.rod(IRON, [0, .2, 0], .04, .03, .14, { round: 6, turn: [0, -.6, 0] }) }); f.turned(BRASS, [0, .33, 0], [[.12, 0], [.12, .05], [0, .06]], { round: 11 }); f.moving(PULSE, [0, .38, 0], () => { f.ball(glow(0xff7a5a), [0, .42, 0], [.05, .06, .05], { round: 7 }) }) }
  if (f.level === 2) { f.gem(gem(0x5aa4cc, 0xe4f6ff), [0, .02, 0], .15, .56, { sides: 6, tip: .5 }); f.around(5, .26, k => { f.gem(gem(0x5aa4cc, 0xe4f6ff), [0, 0, 0], .08, .3 + (k % 2) * .08, { sides: 5, tip: .5, turn: [k, -.5, 0] }) }) }
  if (f.level === 3) { f.turned(plain(0x8a4a36, .2), [0, 0, 0], [[.2, 0], [.34, .14], [.32, .28], [.18, .4], [.22, .46], [.14, .46]], { round: 14 }); f.hoop(ROPE, [0, .34, 0], .27, .025, { round: 13 }); f.ball(HOT, [0, .43, 0], [.14, .05, .14], { round: 9 }); f.moving(PULSE, [0, .44, 0], () => { f.turned(glow(0xffa23c), [0, .44, 0], [[.07, 0], [.08, .06], [0, .28]], { round: 6 }) }) }
  if (f.level === 4) { f.turned(stone(0x6a6078), [0, 0, 0], [[.46, 0], [.42, .12], [0, .14]], { round: 8, crease: .3 }); f.hoop(glow(0xb98aff), [0, .15, 0], .3, .025, { round: 20 }); f.around(4, .3, () => { f.block(glow(0xb98aff), [0, .15, 0], [.16, .02, .04], { edge: 0 }) }); f.moving(BOB, [0, .4, 0], () => { f.gem(gem(0x7a4ac0, 0xd0a8ff), [0, .24, 0], .1, .4, { sides: 5, foot: .5, tip: .5 }) }) }
}
/** Poles and planks round something that is being built: `level` 1 for a tower, 2 for a camp. */
function scaffold(f: Mason) {
  const w = f.level === 1 ? 1.62 : 2.62, h = f.level === 1 ? 3.1 : 2.5, n = f.level === 1 ? 2 : 3
  f.around(4, w, (_, a) => { void a; for (let k = 0; k <= n; k++) f.rod(PALE_OAK, [0, 0, (k / n - .5) * w * 2], .05, .042, h + ((k * 7) % 3) * .16, { round: 6 }); for (let y = 1; y < h; y += 1.1) { f.block(BOARDS, [.02, y, 0], [.4, .05, w * 2], { edge: .1 }); f.block(OAK, [.1, y + .5, 0], [.05, .06, w * 2.05]) } f.middle(() => { f.block(OAK, [.1, h * .48, 0], [.05, .07, Math.hypot(w * 1.9, h * .8)], { turn: [0, 0, Math.atan2(h * .8, w * 1.9)] }) }) })
  f.at([-w, 0, w], () => { f.block(OAK, [0, h * .7, 0], [.14, h * 1.4, .14], { edge: .12 }); f.at([0, h * 1.38, 0], [.785, 0, 0], () => { f.block(OAK, [.5, 0, 0], [1.5, .11, .11], { edge: .12 }); f.moving(PUMP, [1.1, 0, 0], () => { f.rod(ROPE, [1.1, -.85, 0], .014, .014, .85, { round: 4 }); f.block(ASHLAR, [1.1, -1, 0], [.34, .28, .3], { edge: .08 }) }) }) })
  crate(f, [w * .9, 0, -w * 1.1], .4, .3); f.middle(() => { for (let k = 0; k < 5; k++) f.block(PALE_OAK, [w * .2, .05 + Math.floor(k / 3) * .09, w * 1.18 + (k % 3 - 1) * .13], [1.3, .07, .11], { edge: .1 }); f.rock(ROUGH, [-w * 1.12, .12, -w * .5], [.2, .15, .2], 3, { fine: 0 }); f.rock(ROUGH, [-w * 1.14, .1, -w * .2], [.17, .13, .17], 5, { fine: 0 }) })
}

// ---- where they come from -----------------------------------------------------------------------------------------------------
/** The black gate: nine metres of dead rock, horn and chains. The veil in it is drawn by the effects. */
function gate(f: Mason) {
  const DEAD = rubble(0x57494f, 0x75646a), DARK = stone(0x4a3f48), HORN = plain(0xb3a284, .3), RUST = metal(0x7a4a34, .35), EYE = glow(0xff7a3a), VEIN = ember(0xff6a2c)
  f.both(s => {
    f.at([0, 0, 3.7], () => {
      f.rock(DEAD, [0, .6, 0], [1.35, 1.1, 1.3], 11 + s, { rough: .22 }); f.rock(DEAD, [.75, .3, .95], [.8, .6, .75], 5 + s, { rough: .2 }); f.rock(DEAD, [-.7, .35, -.75], [.75, .65, .7], 8 - s, { rough: .2 })
      f.block(DARK, [0, 2.7, .02], [1.25, 4.2, 1.25], { edge: .1, taper: [.78, .82], turn: [0, 0, -.05] }); for (const y of [1.5, 2.9, 4.2]) f.block(RUST, [0, y, 0], [1.5 - y * .06, .22, 1.5 - y * .06], { edge: .15, turn: [0, 0, -.05] }); f.block(VEIN, [.66, 2.2, 0], [.05, .75, .16], { edge: .2, turn: [0, 0, .2] }); f.block(VEIN, [.62, 3.5, .05], [.05, .6, .12], { edge: .2, turn: [0, 0, -.3] })
      f.bent(HORN, [[.1, 4.5, .3], [.2, 5.4, .95], [.3, 6.5, .85], [.35, 7.3, .2]], [.46, .4, .27, .02], { round: 10 }); f.middle(() => { for (let k = 0; k < 4; k++) f.hoop(RUST, [.14 + k * .04, 4.75 + k * .4, .5 + k * .14], .44 - k * .03, .04, { round: 13, turn: [0, 0, .5 - k * .16] }) })
      f.middle(() => { for (const [y, l, a] of [[1.3, .8, .3], [2.3, .7, .1], [3.5, .6, .35]]) f.bent(HORN, [[.5, y, .3], [.95, y + .15, .45], [1.15, y + l * .7, .4 + a * .3]], [.17, .12, .012], { round: 7 }) })
      f.at([1.7, 0, .7], () => { brazier(f, [0, 0, 0], 1.9, RUST) })
    })
  })
  // The lintel, and the beast that looks down from it.
  f.block(DARK, [0, 5.05, 0], [1.15, .95, 6.9], { edge: .1 }); f.block(RUST, [.05, 5.6, 0], [1.3, .2, 7], { edge: .2 }); f.middle(() => { for (const z of [-2.4, -1.5, 1.5, 2.4]) f.rod(HORN, [.1, 5.66, z], .13, .008, .9 - Math.abs(z) * .1, { round: 7, turn: [0, 0, z * .08] }) })
  f.at([.55, 5.35, 0], () => { f.block(DEAD, [0, .3, 0], [.9, 1.15, 1.5], { edge: .22, taper: [.86, .8] }); f.block(DEAD, [.4, -.18, 0], [.7, .5, .95], { edge: .25 }); f.both(() => { f.ball(EYE, [.44, .42, .36], [.1, .12, .19], { round: 9, turn: [0, 0, .3] }); f.block(DEAD, [.46, .64, .38], [.3, .16, .52], { edge: .3, turn: [0, 0, .34] }); f.bent(HORN, [[-.05, .72, .5], [.05, 1.1, 1.05], [.3, 1.75, 1.2], [.6, 2.05, .85]], [.25, .21, .13, .015], { round: 9 }); f.middle(() => { for (const [x, z, l] of [[.72, .34, .42], [.76, .14, .3], [.6, .46, .3]]) f.rod(HORN, [x, -.34, z], .075, .006, l, { round: 6, turn: [0, 0, half] }) }) }) })
  f.middle(() => { f.both(() => { for (let k = 0; k < 6; k++) f.hoop(RUST, [.35, 4.4 - k * .3, 2.5 - Math.sin(k * .5) * .5], .13, .035, { round: 10, turn: [0, 0, k % 2 ? right : 0], tall: 1 }) }) })
  f.block(DARK, [0, .02, 0], [2.6, .16, 6.4], { edge: .1 }); f.middle(() => { for (let k = 0; k < 7; k++) f.block(k % 2 ? VEIN : DARK, [1.05, .1, (k - 3) * .82], [.5, .06, k % 2 ? .1 : .7], { edge: 0 }) })
}
/** A stake with a rag, where the horde's own country begins. */
function totem(f: Mason) { const HORN = plain(0xb3a284, .3), RAG = cloth(0x7a3a30); f.rod(DARK_OAK, [0, -.1, 0], .09, .06, 2.4, { round: 7 }); f.block(DARK_OAK, [0, 1.75, 0], [.09, .09, 1], { edge: .15, turn: [0, 0, .08] }); f.ball(HORN, [.06, 2.36, 0], [.2, .2, .17], { round: 10 }); f.both(() => { f.bent(HORN, [[0, 2.44, .12], [-.05, 2.6, .36], [.1, 2.85, .4]], [.07, .05, .008], { round: 6 }); f.ball(plain(0x1b1416), [.2, 2.38, .07], [.05, .055, .045], { round: 6 }) }); banner(f, [.06, 1.72, .28], 0, .36, .8, RAG, null, null); banner(f, [.06, 1.74, -.28], 0, .32, .6, RAG, null, null) }
/** A post with a flag: the spot a camp holds. */
function post(f: Mason) { f.turned(GREY, [0, 0, 0], [[.3, 0], [.24, .12], [.12, .16]], { round: 10, crease: .5 }); flag(f, [0, .1, 0], 2.5, { long: 1.15, high: .62 }) }
/** A war drum on its stand. */
function wardrum(f: Mason) { for (const s of [-1, 1]) f.block(DARK_OAK, [0, .5, s * .52], [.1, 1, .1], { edge: .15, turn: [0, 0, s * -.14] }); f.at([0, .95, 0], [0, .3, 0], () => { f.turned(team(), [-.34, 0, 0], [[.4, 0], [.48, .34], [.4, .68]], { round: 16, turn: [0, -right, 0] }); f.turned(plain(0xe0cfa8, .2), [.34, 0, 0], [[.4, 0], [0, .02]], { round: 16, turn: [0, -right, 0] }); for (const x of [-.33, .33]) f.turned(GOLD, [x, 0, 0], [[.4, -.03], [.44, 0], [.4, .03]], { round: 16, turn: [0, -right, 0] }) }) }
export const WORKS: Record<string, (f: Mason) => void> = { workshop, university, core, heart, orbit, courtHp, courtGuard, courtPower, wall, mine, scaffold, gate, totem, post, wardrum }
