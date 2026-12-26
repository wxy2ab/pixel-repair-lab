// The palace: pale limestone on a terrace, a grand stair, a portico, domes with gilded ribs, clipped hedges. Nobody built it for a
// siege, and then the siege came. x looks down the stair towards the road.
import { battery, bowman, course, crest, guard, gunDeck, kingtop, paving, quoins, watchtop } from './castlewright'
import { castle, CLOTH_BLUE, type Colours, gravel, HEDGE, lead, leaves, type Mason, PI, type Paint, prism, shade, stack, type Vec, w, water } from './masonry'

const PALACE: Colours = { roof: 0x5e6872, cloth: CLOTH_BLUE, trim: 0xa38c58, glow: 0xffcf8a, wall: 0xb5a98e, wood: 0x6b5843 }

/** A column with a foot and a capital. */
const column = (t: Mason, [x, y, z]: Vec, high: number, r: number, look: Paint) => t.f.turned(look, [x, y, z], [[r * 1.4, 0], [r * 1.4, .06], [r * 1.02, .12], [r * 1.02, high * .34], [r * .84, high - .2], [r * 1.02, high - .15], [r * 1.42, high - .06], [r * 1.42, high]], { round: 12, crease: .7 })
/** A rail of stone on little posts. */
function balustrade(t: Mason, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], y: number, look: Paint) {
  const { f } = t, long = Math.hypot(bx - ax, bz - az), many = Math.max(1, Math.round(long / .17)); return f.at([(ax + bx) / 2, y, (az + bz) / 2], [Math.atan2(bz - az, bx - ax), 0, 0], () => { f.block(look, [0, .31, 0], [long, .06, .12], { edge: 0 }); f.block(look, [0, .03, 0], [long, .06, .12], { edge: 0 }); if (f.far) f.block(look, [0, .17, 0], [long, .22, .04], { edge: 0 }); else for (let k = 0; k < many; k++) f.turned(look, [((k + .5) / many - .5) * long, .06, 0], [[.03, 0], [.045, .08], [.025, .22]], { round: 5, crease: 2 }) })
}
const urn = (t: Mason, [x, y, z]: Vec, s: number, look: Paint, plant = true) => { const { f } = t; f.turned(look, [x, y, z], [[.09 * s, 0], [.09 * s, .04 * s], [.04 * s, .08 * s], [.12 * s, .2 * s], [.13 * s, .3 * s], [.1 * s, .3 * s]], { round: 9, crease: .7 }); if (plant) t.bush([x, y + .24 * s, z], .13 * s, x * 3 + z) }
/** A roof that rises steeply and then lies almost flat, with lead on its edge. */
function mansard(t: Mason, [x, y, z]: Vec, hx: number, hz: number, high: number, look: Paint) {
  const { f } = t; stack(f, look, [x, y, z], [[hx + .1, hz + .1, -.03], [hx + .1, hz + .1, .02], [hx - .02, hz - .02, high * .3], [hx - .16, hz - .16, high * .84]], { cap: false }); stack(f, lead, [x, y, z], [[hx - .12, hz - .12, high * .82], [hx - .12, hz - .12, high * .92], [hx - .4, hz - .4, high]])
  f.fine(() => { for (const a of [-1, 1]) for (const b of [-1, 1]) t.beam(lead, [x + a * (hx + .09), y + .02, z + b * (hz + .09)], [x + a * (hx - .13), y + high * .84, z + b * (hz - .13)], .055, { edge: 0 }) })
}

export const palace = castle('palace', PALACE, (t: Mason) => {
  const { f, lv } = t, stone = t.wall(.5), pale = w.stones(shade(t.c.wall, 1.14), .74), base = t.wall(.46, .84), slate = t.slates(.15), gold = lv > 1, P = .8, E = t.by(3.3, 3.4, 3.7, 3.8), wing = t.by(2.35, 2.4, 2.95, 3.05), G = t.by(3.2, 3.55, 3.6, 3.65)
  f.turned(gravel, [0, 0, 0], [[2.9, -.02], [2.82, .03], [0, .05]], { round: 22, wide: 1.32 }); paving(t, 2.3, 2.95, .95, { rows: 4, y: .02, c: 0xa89f8b })

  // ---- the terrace and the stair
  stack(f, base, [-.62, 0, 0], [[2.04, 3.42, 0], [2.02, 3.4, .1], [1.96, 3.34, .16], [1.94, 3.32, P - .12]], { cap: false }); stack(f, pale, [-.62, 0, 0], [[1.94, 3.32, P - .13], [2.02, 3.4, P - .07], [2.02, 3.4, P]]); f.fine(() => { for (const s of [-1, 1]) for (const z of [1.55, 2.2, 2.85]) f.at([1.34, .16, z * s], () => f.block(w.rock(shade(t.c.wall, .7)), [0, .2, 0], [.03, .34, .3], { edge: 0 })) })
  t.steps([2.62, 0, 0], [1.34, P, 0], 1.9, 6, pale); for (const s of [-1, 1]) { f.plate(pale, [1.3, 0, 1.07 * s], [[0, 0], [1.4, 0], [1.4, .3], [1.16, .42], [.06, P + .12], [0, P + .12]], .24, { edge: .05 }); f.block(pale, [2.62, .2, 1.07 * s], [.34, .44, .34], { edge: .08 }); if (lv < 4) urn(t, [2.62, .42, 1.07 * s], 1.1, pale); balustrade(t, [1.32, 1.24 * s], [1.32, 3.24 * s], P, pale); balustrade(t, [1.3, 3.3 * s], [.62, 3.3 * s], P, pale); f.block(pale, [1.32, P + .2, 3.3 * s], [.2, .4, .2], { edge: .1 }); urn(t, [1.32, P + .4, 3.3 * s], .8, pale) }

  // ---- the main house
  const X = -.72, hx = 1.22, hz = 1.62, hall = .74; stack(f, stone, [X - hall / 2, P, 0], [[hx - hall / 2, hz, 0], [hx - hall / 2, hz, E - P]], { cap: false }); f.block(stone, [X + hx - hall / 2, P + 1.86 + (E - P - 1.86) / 2, 0], [hall, E - P - 1.86, hz * 2], { edge: 0 })
  for (const s of [-1, 1]) f.block(stone, [X + hx - hall / 2, P + .94, (.6 + (hz - .6) / 2) * s], [hall, 1.88, hz - .6], { edge: 0 }); stack(f, stone, [X, P, 0], [[hx + .06, hz + .06, 0], [hx + .05, hz + .05, .18], [hx - .02, hz - .02, .24]], { cap: false }); course(t, [X, P + 1.36, 0], hx, hz, { look: pale }); course(t, [X, E - .04, 0], hx, hz, { look: pale, out: .12, high: .16 }); for (const a of [-1, 1]) for (const b of [-1, 1]) quoins(t, [X + a * hx, P + .24, b * hz], a, b, E - P - .36, { look: pale, size: .26 })
  const tall = (at: Vec, yaw: number, wide = .24, high = .62) => { t.light_(at, yaw, wide, high, { frame: pale }); f.fine(() => f.at(at, [yaw, 0, 0], () => f.block(pale, [.05, high + .1, 0], [.12, .05, wide + .22], { edge: 0 }))) }
  for (const s of [-1, 1]) { tall([X + hx + .01, P + .42, 1.32 * s], 0, .22, .64); for (const z of [.44, 1.32]) tall([X + hx + .01, P + 1.56, z * s], 0, .22, .56) } f.middle(() => { for (const z of [-1.1, -.37, .37, 1.1]) { tall([X - hx - .01, P + .42, z], PI, .22, .64); tall([X - hx - .01, P + 1.56, z], PI, .22, .56) } })
  mansard(t, [X, E + .06, 0], hx, hz, t.by(.8, .82, .9, .9), slate); f.middle(() => { for (const s of [-1, 1]) { t.dormer([X + hx - .04, E + .22, 1.2 * s], 0, .95, slate); t.dormer([X - hx + .04, E + .22, .9 * s], PI, .95, slate); t.chimney([X - .5, E + .4, 1.22 * s], .86, .26, stone) } })

  // ---- the gate under its portico
  t.gateway([.6, P, 0], .86, 2.1, 1.16, 1.72, .3, { look: stone }); t.voussoirs([.76, P, 0], 1.16, 1.72, { size: .17, deep: .1, look: pale }); t.portcullis([.62, P, 0], 1.16, 1.72, 1.2, { look: t.trim }); t.doors([.46, P, 0], 1.16, 1.72, .5, { look: t.timber(.9), turn: .1 })
  // The hall: a carpet, a lamp, and a throne at its far end.
  f.block(t.hung, [.1, P + .012, 0], [1.3, .024, .5], { edge: 0 }); f.block(w.ember(0x5e4426), [-.225, P + .86, 0], [.01, 1.7, 1.18], { edge: 0 }); f.middle(() => { f.block(t.timber(.7), [-.1, P + .3, 0], [.2, .08, .32], { edge: 0 }); f.plate(t.trim, [-.2, P + .3, 0], [[-.17, 0], [.17, 0], [.17, .5], [0, .68], [-.17, .5]], .06, { turn: [PI / 2, 0, 0], edge: 0 }); f.ball(t.light, [.12, P + 1.4, 0], [.07, .09, .07], { round: 7 }) }); t.breath('glow', [.14, P + 1.36, 0])
  for (const z of [-1.16, -.72, .72, 1.16]) column(t, [1.12, P, z], G - P - .5, .12, pale); for (const s of [-1, 1]) f.block(stone, [.62, P + (G - P - .5) / 2, 1.0 * s], [.3, G - P - .5, .5], { edge: 0 })
  f.block(pale, [.92, G - .42, 0], [.86, .16, 2.66], { edge: 0 }); f.block(stone, [.92, G - .26, 0], [.8, .18, 2.58], { edge: 0 }); f.block(pale, [.92, G - .12, 0], [.96, .1, 2.78], { edge: .1 }); f.middle(() => { for (const s of [-1, 1]) t.lantern([1.2, P + 1.62, .72 * s], 0, 1.35) })
  if (lv === 1) {
    // A pediment with the arms of the house, and a stone star on its tip.
    const line: [number, number][] = [[-1.36, 0], [1.36, 0], [0, .72]]; f.plate(stone, [1.24, G - .07, 0], line, .1, { turn: [PI / 2, 0, 0], edge: 0 }); t.gable([.92, G - .08, 0], [.86, .74, 2.6], { look: slate, over: .08, boards: pale }); t.arms([1.31, G + .2, 0], .72); for (const z of [-1.36, 1.36]) urn(t, [1.2, G - .04, z], .7, pale, false); for (const s of [-1, 1]) t.hanging([1.26, G - .5, .94 * s], 0, .26, 1.1)
  } else {
    gunDeck(t, [.96, G, 0], .72, 1.46, { open: .48, look: stone }); battery(t, [.98, G + .02, 0], lv > 2 ? [[-.46, .72], [-.5, -.72]] : [[-.46, .72]]); crest(t, [1.36, G - .26, 0], t.by(.7, .72, .8, .88)); for (const s of [-1, 1]) t.hanging([1.29, G - .5, .94 * s], 0, .3, 1.36)
  }

  // ---- the great dome
  if (lv < 4) {
    const y = E + t.by(.72, .74, .82, .82), r = .86; prism(f, stone, [X, y, 0], 8, [[r + .06, 0], [r + .02, .08], [r, .1], [r, .72]], { cap: false }); f.at([X, y, 0], () => { f.around(8, r + .01, ([x, , z], a) => { t.light_([x, .16, z], a, .24, .42, { frame: pale, sill: false }) }); f.middle(() => f.around(8, r * 1.09, ([x, , z], a) => f.block(pale, [x, .38, z], [.12, .66, .14], { edge: 0, turn: [a, 0, 0] }), .5)) }); prism(f, pale, [X, y + .7, 0], 8, [[r, 0], [r + .13, .04], [r + .13, .1], [r - .05, .14]]); t.dome([X, y + .82, 0], r - .02, t.by(.98, 1.02, 1.12, 1.12), { ribs: 8, tip: false, look: t.tiles(.13) })
    const top = y + .8 + t.by(.98, 1.02, 1.12, 1.12); f.at([X, top, 0], () => { f.turned(pale, [0, 0, 0], [[.26, -.04], [.26, .06], [.2, .08]], { round: 10, crease: 2 }); f.around(6, .17, ([x, , z]) => f.rod(pale, [x, .06, z], .03, .03, .32, { round: 5 })); f.gem(t.light, [0, .08, 0], .1, .3, { sides: 6, foot: .2, tip: .3 }) }); t.breath('glow', [X, top + .22, 0]); t.dome([X, top + .36, 0], .24, .26, { ribs: 0, round: 12, rib: t.trim, look: t.tiles(.09) }); if (lv > 1) t.flag([X, top + .95, 0], .7, { long: .72, wide: .34 })
  } else {
    // The tower of the crown stands where the dome was, on a ring of columns.
    const y = E + .8; t.drumTower([X, y, 0], .92, 2.15, { batter: .06, teeth: 12, bands: [], gold: [1.72], round: 22, deck: 1.2, caps: t.trim, look: t.drum(.4), foot: t.drum(.44, .92) }, m => { f.around(10, 1.02, ([x, , z]) => f.rod(pale, [x, .1, z], .065, .055, 1.12, { round: 7 }), .5); f.turned(pale, [0, 0, 0], [[1.12, 0], [1.12, .1], [.96, .12]], { round: 20, crease: 2 }); f.turned(pale, [0, 1.2, 0], [[.94, 0], [1.14, .02], [1.14, .1], [.9, .16]], { round: 20, crease: 2 }); f.around(5, .915, ([x, , z], a) => m.light_([x, .3, z], a, .26, .62, { frame: pale })); f.around(4, .9, ([x, , z], a) => m.hanging([x, 2.0, z], a, .3, .62)); kingtop(m, 2.15, .84, { high: 1.05, crown: 1.1 }) }); bowman(t, [X + .82, y + 2.16, 0])
  }

  // ---- wings and pavilions
  for (const s of [-1, 1]) {
    const z = 2.32 * s; stack(f, stone, [-.95, P, z], [[.84, .78, 0], [.8, .74, .06], [.8, .74, wing - P]], { cap: false }); course(t, [-.95, wing - .04, z], .8, .74, { look: pale, out: .1, high: .13 }); if (lv > 2) course(t, [-.95, P + 1.08, z], .8, .74, { look: pale }); mansard(t, [-.95, wing + .04, z], .8, .74, t.by(.56, .58, .64, .66), slate)
    for (const x of [-1.35, -.95, -.55]) for (const y of lv > 2 ? [.3, 1.24] : [.36]) if (y < 1 || x !== -.95) tall([x, P + y, z + .75 * s], PI / 2 * s, .2, lv > 2 ? .5 : .66); f.middle(() => { for (const q of [-.3, .3]) tall([-1.76, P + .36, z + q], PI, .2, .6); t.dormer([-.95, wing + .06, z + .7 * s], PI / 2 * s, .62, slate) })
    // Pavilions at the front corners of the terrace. From the third level on they are watchtowers.
    const high = t.by(2.0, 2.1, 2.3, 2.4), r = .56; f.at([.36, P, 2.62 * s], () => { prism(f, stone, [0, 0, 0], 8, [[r + .08, 0], [r + .06, .16], [r, .2], [r, high]], { cap: false }); prism(f, pale, [0, high - .06, 0], 8, [[r, 0], [r + .13, .05], [r + .13, .13], [r - .06, .15]]); for (const k of [0, s * 2, s, -s]) f.at([0, 0, 0], [k * PI / 4, 0, 0], () => tall([r + .005, .42, 0], 0, .24, .74)); f.middle(() => f.around(8, r * 1.07, ([x, , q], a) => f.block(pale, [x, high * .54, q], [.09, high * .84, .11], { edge: 0, turn: [a, 0, 0] }), .5)) })
    if (lv < 3) { t.dome([.36, P + high + .07, 2.62 * s], r + .02, .78, { ribs: 8, bulge: 1.08, look: t.tiles(.12), round: 16 }); if (gold) f.at([.36, P + high - .18, 2.62 * s], () => prism(f, t.trim, [0, 0, 0], 8, [[r + .02, 0], [r + .02, .07]], { cap: false })) } else t.part({ at: [.36, P + high + .08, 2.62 * s] }, () => { f.turned(t.drum(.3), [0, -.02, 0], [[r * 1.02, 0], [r * 1.12, .06], [r * 1.12, .24], [r * .96, .24], [r * .96, .08]], { round: 16, crease: 2 }); watchtop(t, .06, .42, { high: t.by(.9, .9, 1.0, 1.15), roof: t.by(.8, .8, .85, 1.0), flag: .6, look: t.drum(.4), turn: 2.5 + .2 * s }) })
    // Rear corners: chimneys and a low round stair tower.
    t.drumTower([-1.86, 0, 3.0 * s], .42, wing + t.by(.5, .62, .9, 1.0), { teeth: 0, bands: [P, P + 1.0], gold: gold ? [wing + .2] : [], round: 14, batter: .14, look: t.drum(.4), foot: t.drum(.44, .84), slits: [[PI - .4 * s, 1.5], [1.5 * s, 2.0]] }, () => t.cone([0, wing + t.by(.42, .54, .82, .92), 0], .54, t.by(.9, .95, 1.1, 1.2), { round: 14 }))
  }
  if (lv < 3) for (const s of [-1, 1]) bowman(t, [1.0, P + .01, 1.9 * s], s * .3); else for (const s of [-1, 1]) guard(t, [1.0, P + .01, 1.86 * s], s * .3)
  for (const s of [-1, 1]) guard(t, [1.62, P * .8, .86 * s], 0); if (lv > 3) for (const s of [-1, 1]) { t.statue([2.62, .42, 1.07 * s], 0, .92, { who: s > 0 ? 'queen' : 'knight', look: pale, base: .3 }); t.standard([.34, G, 1.36 * s], 2.1, 1.05, .44, 2.4 + .3 * s) }

  // ---- the garden: clipped hedges around gravel, small cypresses, a basin with water on each side
  for (const s of [-1, 1]) f.at([2.06, .03, 2.34 * s], () => {
    const hedge = leaves(HEDGE), box = (x: number, z: number, a: number, b: number, h = .24) => stack(f, hedge, [x, 0, z], [[a, b, 0], [a, b, h - .04], [a - .03, b - .03, h]]); box(.5, 0, .07, .84); box(-.46, 0, .07, .84); for (const q of [-1, 1]) { box(.24, .8 * q, .2, .07); box(-.24, .8 * q, .16, .07) }
    f.turned(pale, [0, 0, 0], [[.34, 0], [.34, .16], [.27, .16], [.27, .1]], { round: 14, crease: 2 }); f.turned(water, [0, .11, 0], [[.28, 0], [0, .005]], { round: 12 }); f.turned(pale, [0, .08, 0], [[.06, 0], [.04, .22], [.13, .3], [.1, .3], [0, .28]], { round: 9 }); f.middle(() => { f.ball(w.ice(0x9db8bd), [0, .42, 0], [.03, .08, .03], { round: 6 }); for (const q of [-1, 1]) { f.turned(leaves(0x3d4e33), [.3, 0, .5 * q], [[.05, .06], [.13, .16], [.1, .5], [.012, .92]], { round: 8, crease: 2 }); t.bush([-.24, 0, .46 * q], .12, 3 + q) } })
  })
  f.middle(() => { t.cart([-2.3, .03, 1.5], 1.4, 'sacks', .9); t.barrel([-2.72, .02, .4], .13, .32); t.barrel([-2.74, .02, .08], .12, .3); t.crate([-2.74, .02, -.4], [.3, .28, .32], .2) }); t.ivy([-2.6, 0, -1.6], PI, 1.1, 1.0, 4, { look: 0x4a5a36 }); t.ivy([X - hx - .03, P, 1.45], PI, .5, 1.7, 9, { look: 0x4a5a36 })
})
