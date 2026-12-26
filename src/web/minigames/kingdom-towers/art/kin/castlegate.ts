// The great gate: a wall across the whole valley with one hole in it. Two towers like cliffs, an arch as high as three men, and a crew
// that lives in the rooms over it. x looks out of the gate; the great walls join it on both sides.
import { battery, bowman, chains, course, crest, crossbowman, guard, gunDeck, hoarding, kingtop, paving, quoins, watchtop } from './castlewright'
import { bow, castle, CLOTH_BLUE, type Colours, dirt, girdle, type Mason, PI, SLATE_BLUE, stack, w } from './masonry'

const GATE: Colours = { roof: SLATE_BLUE, cloth: CLOTH_BLUE, trim: 0xa08a5a, glow: 0xffc47a, wall: 0x928a7d, wood: 0x655a4c }

export const greatgate = castle('greatgate', GATE, (t: Mason) => {
  const { f, lv } = t, stone = t.wall(.42), W = 4.8, T = t.by(5.7, 5.9, 6.05, 6.2), G = t.by(5.0, 5.5, 5.55, 5.6), gold = lv > 1, Z = 2.27
  stack(f, dirt, [0, 0, 0], [[1.86, 3.0, -.02], [1.8, 2.96, .03]]); paving(t, -1.75, 2.0, 1.0, { rows: 4, y: .02, c: 0x8d8678 })

  // ---- the arch
  t.gateway([-.02, 0, 0], 1.6, W, 2.1, 3.3, 2.0, { look: stone, pointed: true }); t.voussoirs([1.04, 0, 0], 2.1, 3.3, { size: .28, deep: .2, pointed: true, edge: .08 }); t.voussoirs([1.0, 0, 0], 2.68, 3.62, { size: .18, deep: .16, pointed: true, jambs: false, key: false }); f.middle(() => t.voussoirs([-1.04, 0, 0], 2.1, 3.3, { size: .24, deep: .14, pointed: true }))
  t.portcullis([.72, 0, 0], 2.1, 3.3, 1.94, { pointed: true }); t.portcullis([-.5, 0, 0], 2.1, 3.3, 2.5, { pointed: true }); t.doors([.42, 0, 0], 2.1, 3.0, .92, { turn: .1 }); f.middle(() => { for (const s of [-1, 1]) for (const y of [.3, .8, 1.3]) f.block(t.trim, [.0, y, .985 * s], [.7, .05, .02], { edge: 0 }) })
  // Corbels with little arches between them, a frieze, and the way over the gate.
  f.block(t.ashlar, [1.02, W - .66, 0], [.1, .1, 3.1], { edge: 0 }); f.block(stone, [1.06, W - .02, 0], [.36, .3, 3.1], { edge: 0 }); f.middle(() => { const n = 8; for (let k = 0; k <= n; k++) f.block(t.ashlar, [1.12, W - .34, (k / n * 2 - 1) * 1.42], [.3, .4, .16], { edge: 0, taper: [1.7, 1], lean: [.05, 0] }) }); f.fine(() => { const line = bow(.2, .2, 6); for (let k = 0; k < 8; k++) f.plate(w.rock(0x3a352f), [1.075, W - .52, ((k + .5) / 8 * 2 - 1) * 1.42], line, .02, { turn: [PI / 2, 0, 0], edge: 0 }) })
  for (const s of [-1, 1]) t.torch([1.08, 1.7, 1.38 * s], 0, 1.7)

  // ---- two towers like cliffs
  for (const s of [-1, 1]) {
    const z = Z * s, at = (y: number): [number, number] => [1.5 - .13 * y / T, .74 - .05 * y / T]; stack(f, t.wall(.46, .82), [0, 0, z], [[1.74, .75, 0], [1.7, .75, .24], [at(1.3)[0] + .02, .745, 1.3]], { cap: false }); stack(f, stone, [0, 0, z], [[at(1.28)[0] + .02, .745, 1.28], [...at(T), T - .1]], { cap: false })
    for (const [y, g] of [[1.3, 0], [T * .56, 0], [T * .56 + .16, 1], [T - .62, 0]]) if (!g || gold) course(t, [0, y, z], ...at(y), { look: g ? t.trim : t.ashlar, high: g ? .07 : .1 }); for (const a of [-1, 1]) for (const b of [-1, 1]) quoins(t, [a * at(1.3)[0], 1.36, z + b * at(1.3)[1]], a, b, T - 2.0, { size: .34, lean: .1 })
    for (const a of [-1, 1]) { const yaw = a > 0 ? 0 : PI, x = (y: number) => a * (at(y)[0] + .01); if (a < 0) t.slit([x(2.0), 2.0, z], yaw, .56, .07); t.light_([x(T * .66), T * .66, z - .26], yaw, .2, .5); t.light_([x(T * .66), T * .66, z + .26], yaw, .2, .5); t.slit([x(1.0) + .1 * a, .95, z], yaw, .44, .07) }
    f.middle(() => { for (const x of [-.7, 0, .7]) t.slit([x, T * .7, z + (at(T * .7)[1] + .01) * s], PI / 2 * s, .4, .07) }); for (const x of [-.72, .72]) f.at([x, W + .02, z - .74 * s], () => t.door([0, 0, 0], -PI / 2 * s, .34, .7, { frame: t.ashlar }))
    // The deck on top: a tall cap of slates first, a watchtower later.
    t.parapet([0, T, z], 1.5, .9, { high: .24, tooth: .32, step: .46, thick: .14, caps: lv > 2 ? t.trim : undefined }); f.middle(() => { for (const x of [-1.2, -.6, 0, .6, 1.2]) for (const b of [-1, 1]) f.block(t.ashlar, [x, T - .24, z + b * .74], [.14, .3, .24], { edge: 0 }); for (const b of [-.5, 0, .5]) for (const a of [-1, 1]) f.block(t.ashlar, [a * 1.36, T - .24, z + b], [.26, .3, .14], { edge: 0 }) })
    if (lv < 3) { stack(f, t.wall(.3), [-.28, T, z], [[.82, .6, 0], [.8, .58, .5]], { cap: false }); f.middle(() => { for (const x of [-.7, .14]) t.light_([x, T + .1, z + .59 * s], PI / 2 * s, .16, .26); t.light_([.53, T + .1, z], 0, .16, .26) }); t.hip([-.28, T + .52, z], [1.64, t.by(.92, 1.0, 1, 1), 1.18], { over: .16, sweep: .26 }); if (gold) t.flag([-.28, T + 1.5, z], .75, { long: .74, wide: .34, turn: 2.5 + .2 * s }); crossbowman(t, [1.02, T + .02, z], s * .4) } else {
      t.part({ at: [.42, T, z] }, () => watchtop(t, 0, .54, { high: t.by(.9, .9, .95, 1.1), roof: t.by(.9, .9, 1.0, 1.15), flag: .7, turn: 2.5 + .25 * s })); stack(f, t.wall(.3), [-.72, T, z], [[.5, .54, 0], [.48, .52, .62]], { cap: false }); t.hip([-.72, T + .64, z], [1.0, .74, 1.06], { over: .12, sweep: .26 }); crossbowman(t, [1.18, T + .02, z + .52 * s], s * .5)
    }
    // A long banner, a niche with somebody in it, and a buttress that has seen floods.
    t.hanging([at(T * .6)[0] + .02, T * .54, z], 0, .52, lv > 1 ? 1.9 : 1.4); f.plate(t.wall(.36, .92), [0, 0, z + .74 * s], [[-1.2, 0], [-.7, 0], [-.7, 1.5], [-1.0, 1.9]], .16, { edge: 0 })
  }
  if (lv > 3) for (const s of [-1, 1]) { t.statue([1.86, 0, 1.36 * s], 0, 1.3, { who: 'knight', base: .72 }) } else f.middle(() => { for (const s of [-1, 1]) { f.block(t.ashlar, [1.72, .16, 1.32 * s], [.34, .32, .34], { edge: .12 }); f.hoop(w.iron(0x4c4844), [1.72, .36, 1.32 * s], .1, .025, { round: 10, turn: [PI / 2, 0, 0] }) } }); chains(t, [1.16, 3.72, 1.24], [1.72, .4, 1.32])

  // ---- over the gate: the winch house, and the gun on its roof from the second level on
  for (const s of [-1, 1]) f.middle(() => t.balls([.6, W + .02, 1.1 * s], .08)); t.parapet([-.98, W, 0], .06, 1.5, { floor: null, corbel: false, thick: .12 })
  if (lv === 1) {
    t.curtain([1.0, 1.5], [1.0, -1.5], .42, { y: W + .02 - .22, thick: .28, batter: 0, walk: false, step: .44 }); t.framed([-.06, W + .02, 0], [1.06, .84, 1.7], { bays: [2, 4], windows: 2, thick: .08 }); t.gable([-.06, W + .86, 0], [1.7, .66, 1.06], { look: t.red, turn: PI / 2, ends: w.plain(0xcdbd9b), over: .16 }); t.flag([-.06, W + 1.58, 0], .8, { long: .74, wide: .34 }); crest(t, [1.16, 4.0, 0], .9); for (const s of [-1, 1]) bowman(t, [.72, W + .03, 1.12 * s], s * .2)
  } else {
    stack(f, stone, [.0, W, 0], [[1.0, 1.2, 0], [.98, 1.18, G - W]], { cap: false }); f.middle(() => { for (const z of [-.7, 0, .7]) { t.light_([1.0, W + .16, z], 0, .2, .3); t.light_([-1.0, W + .16, z], PI, .2, .3) } }); gunDeck(t, [.2, G, 0], 1.12, 1.34, { open: .5, look: stone }); battery(t, [.72, G + .02, 0], lv > 2 ? [[-.5, .74], [-.55, -.74]] : [[-.5, .74]]); crest(t, [1.18, 3.98, 0], t.by(.9, 1.1, 1.2, 1.3)); f.middle(() => { t.balls([-.5, G + .02, .9], .09); t.balls([-.3, G + .02, -1.0], .09); t.barrel([-.62, G + .02, -.72], .14, .34) }); for (const s of [-1, 1]) t.brazier([1.2, G + .02, 1.12 * s], .13, .7)
  }
  if (lv > 2) { hoarding(t, [-1.4, 1.54], [-1.4, 2.98], W - 1.4, { look: t.red }); hoarding(t, [-1.4, -2.98], [-1.4, -1.54], W - 1.4, { look: t.red }) }
  if (gold) hoarding(t, [-.98, -1.2], [-.98, 1.2], W - .82, { look: t.red, high: .66, thick: .06 }); else { t.arms([-1.03, 3.98, 0], .9, PI); for (const s of [-1, 1]) t.hanging([-1.04, 4.3, 1.16 * s], PI, .4, 1.5) }
  if (lv > 3) { t.drumTower([-.62, W, 0], .78, 3.7, { batter: .1, teeth: 11, bands: [1.3, 2.3], gold: [3.2], round: 20, deck: 1.24, caps: t.trim, look: t.drum(.32), foot: t.drum(.34, .92) }, m => {
      f.turned(m.drum(.3), [0, -1.2, 0], [[.1, 0], [.34, .22], [.44, .56], [.72, .9], [.86, 1.12], [.86, 1.24]], { round: 20, crease: .8 }); girdle(f, m.ashlar, 0, .84, .1, .04, 20)
      f.around(4, .79, ([x, , z], a) => { m.light_([x, 1.5, z], a, .26, .56); m.light_([x, 2.5, z], a, .22, .46) }); f.around(4, .79, ([x, , z], a) => m.hanging([x, 3.44, z], a, .36, 1.5), .5); kingtop(m, 3.7, .74, { high: 1.05, crown: 1.2 })
    }); bowman(t, [.08, W + 3.72, 0]); for (const s of [-1, 1]) t.standard([-.84, G, 1.24 * s], 2.2, 1.15, .48, 2.4 + .3 * s) }

  // ---- behind the gate: stairs up the towers, a cart that waits, what the guard needs
  for (const s of [-1, 1]) { t.steps([-1.72, 0, 1.6 * s], [-1.72, 1.44, 2.52 * s], .3, 8); f.block(t.wall(.34, .92), [-1.72, .72, 2.74 * s], [.34, 1.44, .46], { edge: 0 }); t.door([-1.47, 1.44, 2.72 * s], PI, .3, .62, { frame: t.ashlar }) } f.middle(() => { t.cart([-1.62, .03, .62], 2.8, 'sacks'); t.barrel([-1.66, .03, -1.2], .15, .36); t.barrel([-1.42, .03, -1.36], .13, .32); t.crate([-1.4, .03, 1.24], [.34, .3, .34], .3) }); guard(t, [-1.3, .04, -.86], PI); guard(t, [1.5, .04, .98], 0)
  t.ivy([1.72, 0, 2.62], 0, .6, 2.2, 5); t.ivy([-1.72, 0, -2.6], PI, .8, 2.6, 7); t.rubble([[1.98, 2.6], [1.94, -2.3], [-2.0, 2.4], [-1.98, -2.0]], .22, 3); f.middle(() => { t.bush([1.96, 0, -2.76], .22, 5); t.bush([-1.96, 0, 2.86], .24, 8) })
})
