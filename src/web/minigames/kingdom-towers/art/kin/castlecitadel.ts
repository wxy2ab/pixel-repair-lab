// A citadel of the army: cool grey stone, towers with eight faces, a drill yard, a smithy, and a keep in the middle that needs none of
// the others. x looks out of the gate.
import { battery, butt, chains, course, crest, crossbowman, eightTower, guard, gunDeck, kingtop, paving, quoins, rack, watchtop } from './castlewright'
import { SMITH } from './towercrew'
import { castle, CLOTH_BLUE, type Colours, gravel, iron, type Mason, PI, soot, stack, w } from './masonry'

const CITADEL: Colours = { roof: 0x566170, cloth: CLOTH_BLUE, trim: 0x9c8b62, glow: 0xffc47a, wall: 0x898a89, wood: 0x5f564a }

export const citadel = castle('citadel', CITADEL, (t: Mason) => {
  const { f, lv } = t, stone = t.wall(.36), slate = t.slates(.15), H = t.by(2.1, 2.2, 2.45, 2.55), G = t.by(2.95, 3.4, 3.46, 3.5), front = t.by(3.0, 3.2, 3.3, 3.4), rear = t.by(2.9, 3.2, 3.5, 3.7), D = t.by(3.9, 4.05, 4.4, 4.7), gold = lv > 1
  f.turned(gravel, [-.05, 0, 0], [[2.68, -.02], [2.6, .03], [0, .05]], { round: 20, wide: 1.32 }); paving(t, .2, 2.62, .68, { y: .02, c: 0x86867f })

  // ---- the walls
  const strong = { thick: .46, buttress: lv > 2 ? 3 : 2, slits: 3 }; t.curtain([-1.75, 2.95], [1.5, 2.95], H, { ...strong, seed: 3 }); t.curtain([1.5, -2.95], [-1.75, -2.95], H, { ...strong, seed: 6 }); t.curtain([-2.08, -2.5], [-2.08, 2.5], H, { ...strong, seed: 9 }); t.curtain([1.55, 2.4], [1.55, 1.3], H, { thick: .46, seed: 12 }); t.curtain([1.55, -1.3], [1.55, -2.4], H, { thick: .46, seed: 15 })

  // ---- towers at the four corners
  for (const s of [-1, 1]) {
    eightTower(t, [1.5, 0, 2.66 * s], .72, front, { teeth: true, bands: [front * .62], gold: gold ? [front * .8] : [], slits: [[0, 1.3], [s, 1.9], [2 * s, 1.3], [-s, 2.1]], caps: lv > 3 ? t.trim : undefined }, () => { if (gold) f.at([0, 0, 0], [0, 0, 0], () => t.hanging([.75, front - .42, 0], 0, .36, 1.05)); if (lv > 2) watchtop(t, front, .5, { high: t.by(.9, .9, .95, 1.05), roof: t.by(.8, .8, .9, 1.0), flag: .6, turn: 2.5 + s * .25 }) })
    eightTower(t, [-1.85, 0, 2.66 * s], .64, rear, { teeth: lv === 1, bands: [rear * .6], slits: [[4, 1.4], [3 * s, 2.0], [2 * s, 1.4]] }, () => { if (lv > 1) { f.turned(t.wall(.3), [0, rear - .14, 0], [[.6, -.16], [.74, 0], [.74, .42]], { round: 8, crease: .3 }); f.fine(() => f.around(8, .69, ([x, , z], a) => t.slit([x, rear + .06, z], a, .2, .07), .5)); t.cone([0, rear + .28, 0], .8, t.by(.9, 1.0, 1.15, 1.25), { sides: 8, look: t.slates(.15), bell: .1 }); t.flag([0, rear + t.by(1.2, 1.3, 1.45, 1.55), 0], .55, { long: .6, wide: .28 }) } })
  }
  if (lv < 3) for (const s of [-1, 1]) crossbowman(t, [1.5, front + .01, 2.66 * s], s * .4)

  // ---- the gate between its two drums
  t.gateway([1.42, 0, 0], .86, G, 1.3, 1.86, 1.15, { look: stone, pointed: true }); t.voussoirs([2.02, 0, 0], 1.3, 1.86, { size: .2, deep: .14, pointed: true }); t.portcullis([1.78, 0, 0], 1.3, 1.86, 1.12, { pointed: true }); t.portcullis([1.1, 0, 0], 1.3, 1.86, 1.4, { pointed: true }); t.doors([.86, 0, 0], 1.3, 1.86, .6, { turn: .1 })
  for (const s of [-1, 1]) t.drumTower([1.78, 0, 1.14 * s], .46, G, { teeth: lv > 1 ? 0 : 7, bands: [G * .6], gold: gold ? [G * .76] : [], slits: [[0, 1.4], [.9 * s, 2.0], [-.3 * s, 2.3]], round: 16, deck: 1.2, batter: .24 }, () => { if (gold) t.hanging([.47, G - .5, 0], 0, .3, 1.0) }); f.middle(() => { for (const s of [-1, 1]) t.torch([2.06, 1.42, s * .76], 0, 1.15) })
  if (lv === 1) { t.parapet([1.4, G - .1, 0], .62, .72, { tooth: .24 }); crest(t, [2.03, 2.36, 0], .8); for (const s of [-1, 1]) t.flag([1.78, G + .02, 1.14 * s], .95, { long: .62, wide: .3, turn: 2.4 + .3 * s }); guard(t, [1.35, G - .08, 0]) } else {
    gunDeck(t, [1.52, G, 0], .84, 1.62, { open: .5, look: t.wall(.32) }); battery(t, [1.5, G + .02, 0], lv > 2 ? [[-.5, .72], [-.55, -.72]] : [[-.5, .72]]); crest(t, [2.04, G - .82, 0], t.by(.8, .95, 1.05, 1.15)); f.middle(() => { for (const s of [-1, 1]) { t.balls([.98, G + .02, 1.18 * s], .08); t.barrel([.92, G + .02, .3 * s], .11, .27) } })
    chains(t, [2.1, 2.28, .62], [2.62, .1, .7]); f.middle(() => { for (let k = 0; k < 5; k++) f.block(t.timber(.8 + .1 * (k * 3 % 4)), [2.04 + k * .15, .05, 0], [.142, .06, 1.5 - .04 * (k % 2)], { edge: 0 }); for (const s of [-1, 1]) f.block(iron, [2.34, .085, .7 * s], [.74, .03, .06], { edge: 0 }) })
  }
  if (lv > 2) { for (const s of [-1, 1]) t.brazier([2.16, G + .02, 1.42 * s], .12, .34); guard(t, [-.1, H + .03, 2.9], PI / 2); guard(t, [-.4, H + .03, -2.9], -PI / 2) } else guard(t, [-2.02, H + .03, 1.1], PI)
  if (lv > 3) for (const s of [-1, 1]) { t.statue([2.42, 0, s * 1.02], 0, .98, { who: 'knight', base: .5 }); t.standard([.8, G, 1.5 * s], 2.0, 1.05, .44, 2.4 + .3 * s) }

  // ---- the keep: thick at its foot, quoins at its corners, little turrets that look down every wall
  const hx = .94, hz = 1.2, X = -.78; stack(f, t.wall(.42, .84), [X, 0, 0], [[hx + .24, hz + .24, 0], [hx + .2, hz + .2, .2], [hx + .05, hz + .05, .95]], { cap: false }); stack(f, t.wall(.36), [X, 0, 0], [[hx + .05, hz + .05, .93], [hx, hz, D - .1]], { cap: false }); for (const [y, g] of [[1.55, 0], [D * .7, 0], [D - .42, 1]]) course(t, [X, y, 0], hx + .03 - .03 * y / D, hz + .03 - .03 * y / D, { look: g && gold ? t.trim : t.ashlar })
  for (const a of [-1, 1]) for (const b of [-1, 1]) quoins(t, [X + a * (hx + .03), .95, b * (hz + .03)], a, b, D - 1.45, { lean: .03 })
  for (const z of [-.66, 0, .66]) { if (z) t.light_([X + hx + .02, 1.75, z], 0, .24, .52); t.light_([X + hx + .01, D * .75, z], 0, .22, .48) } f.middle(() => { for (const s of [-1, 1]) for (const x of [-.4, .4]) { t.light_([X + x, 1.75, (hz + .02) * s], PI / 2 * s, .2, .46); t.light_([X + x, D * .75, (hz + .01) * s], PI / 2 * s, .2, .44) } for (const z of [-.6, .6]) { t.light_([X - hx - .02, 1.75, z], PI, .2, .46); t.light_([X - hx - .01, D * .75, z], PI, .2, .44) } })
  t.steps([.74, 0, .0], [.22, .62, .0], .7, 4); f.block(t.wall(.4, .9), [.13, .31, 0], [.3, .62, .8], { edge: 0 }); t.door([.2, .62, 0], 0, .46, .8, { frame: t.ashlar }); if (gold) for (const s of [-1, 1]) t.hanging([X + hx + .03, D * .7 - .14, .36 * s], 0, .3, .95)
  t.parapet([X, D, 0], hx + .15, hz + .15, { tooth: .28, step: .4, caps: lv > 2 ? t.trim : undefined }); for (const a of [-1, 1]) for (const b of [-1, 1]) f.at([X + a * (hx + .1), D, b * (hz + .1)], () => { f.turned(t.drum(.24), [0, 0, 0], [[.04, -.78], [.2, -.4], [.2, .42], [.24, .46], [.24, .56]], { round: 12, crease: .8 }); f.turned(t.slates(.12), [0, .54, 0], [[.3, -.03], [.17, .22], [.012, .66]], { round: 12, crease: .9 }); f.middle(() => { f.ball(t.trim, [0, 1.22, 0], [.035, .045, .035], { round: 6 }); t.slit([a * .2, .1, 0], a > 0 ? 0 : PI, .22, .05); t.slit([0, .1, b * .2], PI / 2 * b, .22, .05) }) })
  if (lv < 4) {
    t.hip([X, D + .1, 0], [1.6, t.by(1.05, 1.12, 1.35, 1.35), 2.1], { look: slate, over: .06, sweep: .3 }); t.chimney([X - .5, D + .2, .52], 1.02, .24); if (lv > 1) t.chimney([X - .5, D + .2, -.52], .94, .22); f.middle(() => { for (const z of [-.42, .42]) t.dormer([X + .62, D + .36, z], 0, 1.1, slate) }); t.flag([X, D + t.by(1.2, 1.28, 1.5, 1.5), 0], t.by(.8, .85, .9, .9), { long: .8, wide: .38 })
  } else {
    t.drumTower([X, D - .1, 0], .74, 2.0, { batter: .16, teeth: 11, bands: [.6], gold: [1.5], round: 20, deck: 1.24, caps: t.trim, look: t.drum(.3), foot: t.drum(.34, .92) }, m => { f.around(4, .765, ([x, , z], a) => m.light_([x, .82, z], a, .24, .5)); f.around(4, .75, ([x, , z], a) => m.hanging([x, 1.76, z], a, .32, .95), .5); kingtop(m, 2.0, .7, { high: 1.0, crown: 1.1 }) }); crossbowman(t, [X + .66, D + 1.92, 0])
  }

  // ---- barracks on one side, the smithy on the other, and the yard where they drill
  const B = .92; stack(f, t.wall(.28), [-.35, 0, 2.2], [[.88, .4, 0], [.84, .36, B]], { cap: false }); t.gable([-.35, B - .02, 2.2], [1.68, .44, .74], { look: slate, ends: t.wall(.28), over: .1 }); t.chimney([-.95, B + .1, 2.3], .66, .2); f.middle(() => { for (const x of [-.8, .1]) t.light_([x, .36, 1.835], -PI / 2, .16, .28); t.dormer([.1, B + .06, 1.98], -PI / 2, .7, slate) }); t.door([-.35, 0, 1.82], -PI / 2, .32, .58, { frame: t.ashlar })
  for (const x of [-.9, -.1, .5]) f.block(t.boards, [x, .55, -1.98], [.08, 1.1, .08], { edge: 0 }); f.block(slate, [-.2, 1.22, -2.36], [1.66, .07, .98], { edge: 0, turn: [0, 0, .3] }); f.block(t.wall(.2, .8), [-.62, .28, -2.5], [.5, .56, .42], { edge: 0 }); f.block(w.ember(0xd07030), [-.62, .57, -2.44], [.32, .03, .24], { edge: 0 }); t.chimney([-.62, .5, -2.62], 1.35, .24); t.breath('glow', [-.6, .72, -2.3])
  f.middle(() => { f.plate(iron, [-.12, .3, -2.12], [[-.17, .08], [-.05, .02], [-.06, -.05], [.06, -.05], [.05, .02], [.2, .05], [.2, .1], [-.05, .11]], .1, { edge: 0 }); f.rod(t.timber(), [-.12, 0, -2.12], .1, .09, .25, { round: 8 }); t.barrel([.28, .02, -2.5], .13, .3); f.rod(soot, [.28, .32, -2.5], .1, .1, .01, { round: 8 }); rack(t, [.62, .03, -2.2], -PI / 2, 5) }); t.man(SMITH, [-.32, .04, -1.95], 'work', { size: .92, yaw: -.6 })
  f.middle(() => { butt(t, [.36, .03, 2.45], PI, .95); rack(t, [.98, .03, 1.95], PI, 4); t.balls([.86, .04, -1.12], .08); t.balls([.62, .04, -1.2], .08); t.crate([.92, .03, 1.2], [.3, .26, .3], .3); t.crate([.66, .03, 1.26], [.24, .2, .24], .8); t.barrel([.95, .03, -1.45], .12, .3) }); if (lv > 1) t.cart([.52, .04, -1.62], 1.2, 'sacks')
  // Outside: rubble, thorns, a sledge of stone for the next repair.
  t.ivy([-2.33, 0, -1.2], PI, .9, 1.6, 6); t.rubble([[2.5, 2.2], [-1.0, 3.5], [.5, -3.5], [-2.6, .9], [2.4, -2.0]], .19, 7); f.middle(() => { t.bush([.2, 0, 3.5], .22, 4); t.bush([-2.6, 0, -.3], .24, 7); t.crate([2.5, 0, 1.72], [.32, .28, .32], .3); t.barrel([2.46, 0, -1.7], .14, .34) }); for (const [k, [x, z]] of ([[2.5, 1.5], [2.3, -2.4], [-.4, 3.55], [-1.3, -3.5], [-2.7, 1.6]] as const).entries()) t.weeds([x, 0, z], 7, .24, k + 21)
})
