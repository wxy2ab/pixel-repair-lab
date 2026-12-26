// A keep on the border: field stone, galleries of timber, red tiles, a hall where everybody eats, and as much of it as grew over the
// years. x looks out of the gate.
import { battery, bowman, butt, crest, guard, gunDeck, hoarding, kingtop, leanTo, paving, rack, watchtop } from './castlewright'
import { castle, CLOTH_BLUE, type Colours, dirt, type Mason, PI, SLATE_BLUE, stack, w } from './masonry'

const KEEP: Colours = { roof: SLATE_BLUE, cloth: CLOTH_BLUE, trim: 0xa08a5c, glow: 0xffc47a, wall: 0x9a907e, wood: 0x6b5a46 }

export const keep = castle('keep', KEEP, (t: Mason) => {
  const { f, lv } = t, stone = t.wall(.34), H = t.by(1.7, 1.8, 2.05, 2.15), G = t.by(2.3, 2.92, 2.96, 3.0), front = t.by(2.5, 2.6, 2.7, 2.75), rear = t.by(2.15, 2.35, 2.75, 2.95), gold = lv > 1
  // Trodden earth, a paved way, the wall around the yard.
  f.turned(dirt, [-.05, 0, 0], [[1.98, -.02], [1.9, .03], [0, .05]], { round: 18, wide: 1.32 }); paving(t, -.25, 1.95, .6, { y: .02 })
  t.curtain([-1.2, 2.0], [.62, 2.0], H, { thick: .4, buttress: lv > 2 ? 2 : 1, slits: 2, seed: 2 }); t.curtain([.62, -2.0], [-1.2, -2.0], H, { thick: .4, buttress: lv > 2 ? 2 : 1, slits: 2, seed: 5 }); t.curtain([-1.5, -1.75], [-1.5, 1.75], H, { thick: .4, buttress: 2, slits: 0, seed: 8 })
  for (const s of [-1, 1]) f.block(stone, [.95, H / 2, s * 1.05], [.42, H, .3], { edge: 0 })

  // ---- the gatehouse
  t.gateway([1.02, 0, 0], 1.0, G, 1.2, 1.62, .92, { look: stone }); t.voussoirs([1.5, 0, 0], 1.2, 1.62, { size: .19, deep: .12 }); t.portcullis([1.3, 0, 0], 1.2, 1.62, .98); t.doors([.56, 0, 0], 1.2, 1.62, .56, { turn: .12 })
  f.middle(() => { for (const s of [-1, 1]) { f.block(t.ashlar, [1.5, 1.92, s * .72], [.08, .07, .62], { edge: 0 }); t.torch([1.5, 1.28, s * .84], 0, 1.05) } })
  if (lv === 1) {
    // A room of timber over the gate, with a hole to pour things down.
    f.middle(() => { for (const z of [-.86, -.3, .3, .86]) t.beam(t.boards, [1.46, G - .34, z], [1.68, G - .02, z], .09, { edge: 0 }) }); f.block(t.beamwood(.86), [1.06, G + .03, 0], [1.34, .08, 2.12], { edge: 0 }); t.framed([1.06, G + .06, 0], [1.22, .66, 2.0], { bays: [2, 4], windows: 2, thick: .08 }); t.gable([1.06, G + .72, 0], [2.0, .58, 1.22], { look: t.red, turn: PI / 2, ends: w.plain(0xcdbd9b), over: .16 })
    t.flag([1.06, G + 1.32, -.96], .62, { long: .6, wide: .3 }); t.hanging([1.72, G + .62, 0], 0, .4, .78); t.arms([1.52, 1.95, 0], .62)
  } else {
    gunDeck(t, [1.08, G, 0], .66, 1.08, { open: .42 }); battery(t, [1.04, G + .02, 0], lv > 2 ? [[-.42, .66], [-.46, -.66]] : [[-.44, .66]]); crest(t, [1.54, G - .74, 0], t.by(.7, .8, .9, 1.0)); for (const s of [-1, 1]) t.hanging([1.51, G - .42, s * .74], 0, .32, 1.02)
    f.middle(() => { t.balls([.62, G + .02, -.36], .07); t.barrel([.6, G + .02, .2], .1, .24) })
  }
  if (lv > 3) for (const s of [-1, 1]) t.statue([1.74, 0, s * .94], 0, .86, { who: 'knight', base: .42 })

  // ---- towers at the front
  for (const s of [-1, 1]) t.drumTower([.95, 0, 1.72 * s], .57, front, { teeth: lv > 2 ? 0 : 8, bands: [front * .66], gold: gold ? [front * .82] : [], slits: [[0, 1.15], [.95 * s, 1.7], [-.4 * s, 2.0]], deck: 1.17 }, m => {
    if (lv > 1) f.at([0, 0, 0], [.28 * s, 0, 0], () => t.hanging([.6, front - .36, 0], 0, .34, .95))
    if (lv > 2) { m.deck(front, .67, { look: m.drum(.3), many: 9, high: .3, corbels: 9, under: .26, caps: lv > 3 ? t.trim : undefined }); watchtop(m, front, .4, { high: t.by(.8, .8, .82, .95), roof: t.by(.7, .7, .74, .86), flag: lv > 3 ? .62 : .5, turn: 2.5 + s * .2 }) }
  })
  if (lv < 3) for (const s of [-1, 1]) bowman(t, [.95, front + .01, 1.72 * s], s * .5)

  // ---- towers at the back
  for (const s of [-1, 1]) t.drumTower([-1.3, 0, 1.96 * s], .42, rear, { teeth: lv > 1 ? 0 : 7, bands: [rear * .62], slits: [[PI - .8 * s, 1.2], [1.3 * s, 1.5]], round: 14, deck: 1.2 }, m => {
    if (lv > 1) { f.turned(m.drum(.24), [0, rear - .1, 0], [[.4, -.16], [.48, -.02], [.48, .3]], { round: 14, crease: 2 }); f.middle(() => f.around(6, .482, ([x, , z], a) => m.slit([x, rear + .05, z], a, .16, .07))); m.cone([0, rear + .2, 0], .56, t.by(.8, 1.0, .96, 1.0), { round: 14 }); m.flag([0, rear + t.by(1, 1.2, 1.16, 1.2), 0], t.by(.5, .92, .5, .5), { long: t.by(.5, .66, .5, .5), wide: .26 }) }
  })
  if (lv < 3) hoarding(t, [-.72, 2.0], [.34, 2.0], H + .02, { look: t.red }); hoarding(t, [.34, -2.0], [-.72, -2.0], H + .02, { look: t.red })
  if (lv > 2) { guard(t, [-.2, H + .03, 1.93], PI / 2); t.torch([.1, H - .3, 1.8], -PI / 2) } guard(t, [-1.44, H + .03, t.by(.9, .9, -1.1, -1.1)], PI)

  // ---- the hall: stone below, plaster and posts above, red tiles
  const h = t.by(1.3, 1.36, 1.6, 1.7), up = t.by(.58, .6, .68, .7), tall = t.by(.74, .78, .86, .9), ridge = h + up + tall
  stack(f, t.wall(.3), [-.86, 0, 0], [[.62, 1.14, 0], [.58, 1.1, .16], [.56, 1.08, h]]); f.block(t.beamwood(.86), [-.86, h + .03, 0], [1.26, .08, 2.3], { edge: 0 }); t.framed([-.86, h + .06, 0], [1.18, up, 2.22], { bays: [2, 5], windows: 3, thick: .075 }); t.gable([-.86, h + up + .05, 0], [2.22, tall, 1.18], { look: t.red, turn: PI / 2, ends: w.plain(0xcdbd9b), over: .15 })
  t.door([-.28, 0, .34], 0, .4, .74, { frame: t.ashlar }); for (const z of [-.76, -.3]) t.light_([-.29, .5, z], 0, .18, .42); f.middle(() => { for (const s of [-1, 1]) { t.light_([-.86, .55, 1.08 * s], PI / 2 * s, .18, .42); t.light_([-.86, h + up + .22, 1.11 * s], PI / 2 * s, .15, .24, { frame: t.boards, sill: false }) } for (const z of [-.6, 0, .6]) t.light_([-1.43, .62, z], PI, .16, .38) })
  f.middle(() => { for (const z of lv > 2 ? [-.62, .62] : [.05]) if (lv < 4 || Math.abs(z) > .3) { t.dormer([-.5, h + up + tall * .3, z], 0, 1.05, t.red); if (lv > 2) t.dormer([-1.22, h + up + tall * .3, z], PI, 1.05, t.red) } })
  t.chimney([-1.12, h + up + .2, -.8], tall + .34, .24); if (lv > 2) t.chimney([-1.12, h + up + .2, .84], tall + .26, .22)
  if (lv < 4) t.belfry([-.86, ridge - .06, lv > 2 ? 0 : .68], t.by(1, 1, 1.25, 1.25), 0, t.slates(.1))
  else {
    // The great tower, right through the roof of the old hall.
    t.drumTower([-.86, 0, 0], .66, 5.0, { teeth: 10, bands: [3.3, 4.2], gold: [3.9, 4.72], round: 20, deck: 1.24, caps: t.trim, slits: [[0, 4.0], [PI / 2, 4.4], [-PI / 2, 4.4], [PI, 4.0]] }, m => { for (const a of [0, PI / 2, PI, -PI / 2]) f.at([0, 0, 0], [a, 0, 0], () => m.light_([.64, 3.45, 0], 0, .22, .46)); for (const a of [.6, -.6, PI - .6, PI + .6]) f.at([0, 0, 0], [a, 0, 0], () => t.hanging([.65, 4.66, 0], 0, .32, 1.1)); kingtop(m, 5.0, .6) })
    bowman(t, [-.3, 5.01, 0]); for (const s of [-1, 1]) t.standard([.46, G, .98 * s], 1.7, .95, .4, 2.4 + .3 * s)
  }

  // ---- life in the yard
  t.steps([.42, 0, -1.6], [-.66, H, -1.6], .34, 9); leanTo(t, [-.18, .03, 1.24], -PI / 2, [1.15, .86, .52]); t.cart([.12, .04, .62], .5, 'hay', .95); t.well([.14, .03, -1.02], .95, .3); f.middle(() => { t.barrel([.44, .03, 1.02], .12, .3); t.barrel([.3, .03, 1.2], .1, .25); t.sacks([.4, .03, -.72], .8); t.logs([-.44, .03, -1.32], PI / 2, .42, 3); t.washing([-.24, 1.18, -.96], [.5, 1.32, -1.3], 3) })
  if (lv > 1) f.middle(() => { rack(t, [-.21, .03, 1.02], 0, 4); butt(t, [-.52, .03, 1.52], 0, .8) })
  // What grows and gathers outside.
  t.ivy([-.3, 0, -2.24], -PI / 2, .9, 1.35, 3); t.ivy([-1.75, 0, .7], PI, .8, 1.5, 5); t.rubble([[1.75, 2.0], [-1.0, 2.42], [.3, -2.5], [-1.95, -.9], [-1.9, 1.3]], .16, 4); f.middle(() => { t.bush([-.5, 0, 2.46], .2, 3); t.bush([1.72, 0, -1.86], .17, 6); t.bush([-1.86, 0, .1], .2, 8); t.barrel([1.72, 0, 1.34], .13, .32); t.crate([1.76, 0, 1.68], [.26, .24, .26], .4) })
  for (const [k, [x, z]] of ([[1.8, 1.1], [1.7, -2.2], [.0, 2.5], [-1.2, -2.5], [-1.9, 1.9], [.9, -2.44]] as const).entries()) t.weeds([x, 0, z], 7, .22, k + 3)
})
