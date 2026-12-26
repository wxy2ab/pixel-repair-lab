// The gun of a castle. It is a body of its own that stands on the platform over the gate: the battle turns it towards whoever it aims at.
import type { Model } from '../../scene/cast'
import { gadget } from '../gadget'
import { Smith } from '../smith'
import { bronze, FACING, iron, kick, Mason, PI, type Point2, soot, star, steel, w } from './masonry'

/** Bigger and richer with every level: a cannon, a long culverin with side shields, the two dragons of the king. */
function gun(t: Mason) {
  const { f, lv } = t, s = t.by(.8, .86, .96, 1.06), long = t.by(.8, .8, 1.04, .98), fat = t.by(.15, .15, .145, .125), twin = lv > 3, zs = twin ? [-.19, .19] : [0], wood = t.timber(.86), band = lv > 2 ? t.bright : iron, plate = w.iron(0x6f6a62), high = .5 * s
  // A turntable, a carriage of oak with iron straps, wedge and wheel.
  f.turned(iron, [0, 0, 0], [[.5 * s, -.03], [.5 * s, .05 * s], [.44 * s, .07 * s], [.4 * s, .07 * s], [.38 * s, .1 * s], [0, .1 * s]], { round: 18 }); f.fine(() => f.around(10, .455 * s, ([x, , z]) => f.ball(steel, [x, .07 * s, z], [.022, .014, .022], { round: 5 })))
  const cheek: Point2[] = [[-.5 * s, 0], [.32 * s, 0], [.27 * s, .3 * s], [.13 * s, .46 * s], [-.05 * s, .46 * s], [-.14 * s, .3 * s], [-.3 * s, .27 * s], [-.33 * s, .15 * s], [-.5 * s, .12 * s]], out = (twin ? .37 : .21) * s
  for (const q of [-1, 1]) { f.plate(wood, [0, .1 * s, out * q], cheek, .075 * s, { edge: .15 }); f.middle(() => { f.plate(band, [.04 * s, .1 * s, (out + .045 * s) * q], [[-.05 * s, .02], [.05 * s, .02], [.05 * s, .47 * s], [-.05 * s, .47 * s]], .02, { edge: .2 }); f.block(iron, [-.4 * s, .2 * s, out * q], [.2 * s, .03 * s, .09 * s], { edge: .2 }) }) }
  f.middle(() => { f.block(t.boards, [-.3 * s, .17 * s, 0], [.36 * s, .07 * s, out * 2], { edge: 0 }); f.block(t.timber(1.1), [-.24 * s, .31 * s, 0], [.3 * s, .07 * s, .16 * s], { edge: .1, taper: [1, 1], lean: [0, 0] }); t.wheel(band, [-.16 * s, .34 * s, out + .1 * s], .13 * s, 6, .018 * s) })
  // Plates that turn with it and cover whoever loads.
  if (lv > 1) for (const q of [-1, 1]) { const wide = lv > 2 ? .2 : .17, tall = t.by(.4, .44, .58, .64); f.at([.34 * s, .06 * s, (out + wide * .9 * s) * q], [-.34 * q, 0, 0], () => { const line: Point2[] = [[-wide * s, 0], [wide * s, 0], [wide * s, tall * .74 * s], [.2 * wide * q * s, tall * s], [-wide * s, tall * .74 * s]]; f.plate(plate, [0, 0, 0], line, .05 * s, { turn: FACING, edge: .2 }); f.middle(() => f.plate(lv > 2 ? t.trim : iron, [-.012, -.015, 0], line.map(([a, b]): Point2 => [a * 1.1, b * 1.07]), .034 * s, { turn: FACING, edge: .15 })); f.fine(() => { if (lv > 2) f.plate(t.bright, [.03 * s, tall * .46 * s, 0], star(lv > 3 ? 8 : 4, .11 * s, .042 * s), .02, { turn: FACING, sharp: true }); else for (const y of [.08, .28]) for (const z of [-.11, .11]) f.ball(steel, [.03 * s, y * s, z * s], [.012, .016, .016], { round: 5 }) }) }) }
  // The barrel runs back when it fires.
  t.part({ head: true, at: [0, high, 0], fire: u => ({ x: kick(u, .02, -.22) * s, pitch: kick(u, 0, .07) }) }, g => {
    for (const z of zs) g.at([0, 0, z * s], [0, .05, 0], () => {
      g.turned(bronze, [0, 0, 0], [[0, -.45 * s], [.035 * s, -.45 * s], [.055 * s, -.41 * s], [.03 * s, -.36 * s], [fat * s, -.32 * s], [fat * 1.08 * s, -.22 * s], [fat * .94 * s, .04 * s], [fat * .74 * s, (long - .14) * s], [fat * .98 * s, (long - .09) * s], [fat * 1.02 * s, long * s], [fat * .62 * s, (long + .03) * s], [fat * .58 * s, (long - .1) * s]], { round: 15, turn: [0, -PI / 2, 0], crease: .7 }); g.pipe(soot, [(long - .06) * s, 0, 0], fat * .57 * s, fat * .57 * s, .07 * s, 9)
      g.middle(() => { for (const v of lv > 2 ? [-.2, .04, .3, long * .62] : [-.18, .1, .4]) g.hoop(band, [v * s, 0, 0], fat * (1.06 - Math.max(0, v) * .34) * s, .017 * s, { round: 14, turn: [0, PI / 2, 0], tall: 1.5 }); for (const q of [-1, 1]) g.bent(bronze, [[-.06 * s, fat * .92 * s, .035 * s * q], [.01 * s, fat * 1.32 * s, .035 * s * q], [.08 * s, fat * .92 * s, .035 * s * q]], .016 * s, { round: 5 }) })
      if (lv > 3) { // Their jaws are the muzzles.
        for (const q of [-1, 1]) { g.horn(t.bright, [[(long - .1) * s, fat * .8 * s, .06 * s * q], [(long - .26) * s, fat * 1.7 * s, .1 * s * q], [(long - .46) * s, fat * 1.8 * s, .09 * s * q]], .035 * s, { round: 6 }); g.ball(t.light, [(long - .03) * s, fat * .95 * s, fat * .52 * s * q], [.03 * s, .024 * s, .02 * s], { round: 6 }); g.fine(() => { for (const k of [0, 1]) g.gem(t.bright, [(long + .02) * s, fat * .7 * s, fat * (.2 + k * .45) * s * q], .014 * s, .07 * s, { sides: 4, turn: [0, 0, PI] }) }) }
        g.loft(t.bright, [0, 0, 0], [[(long - .16) * s, fat * .72 * s, fat * .5 * s, fat * .8 * s], [(long + .02) * s, fat * .86 * s, fat * .34 * s, fat * .66 * s], [(long + .14) * s, fat * .76 * s, fat * .2 * s, fat * .4 * s]], { round: 8 }); g.loft(t.trim, [0, 0, 0], [[(long - .12) * s, -fat * .86 * s, fat * .3 * s, fat * .7 * s], [(long + .1) * s, -fat * .96 * s, fat * .16 * s, fat * .42 * s]], { round: 8 })
      }
    })
    g.rod(iron, [0, 0, -out - .02], .045 * s, .045 * s, out * 2 + .04, { round: 8, turn: [0, 0, PI / 2] }); g.mark('muzzle', [(long + .1) * s, .04 * s, 0])
  })
  if (lv > 2) f.middle(() => { f.rod(iron, [-.44 * s, .1 * s, -out - .08], .016, .014, .5 * s, { round: 5 }); t.lantern([-.44 * s, .62 * s, -out - .08], -PI / 2, .9 * s) })
}
const made = new Map<string, Model>()
/** The gun for the castle whose mason asks for it. */
export function castleGun(t: Mason): Model {
  const { lv, c, skin } = t, key = `${lv} ${c.trim} ${c.wood} ${c.glow} ${skin?.variant ?? ''}`; let model = made.get(key)
  if (!model) { const dry = new Mason(new Smith(2), lv, c, skin); gun(dry); made.set(key, model = { name: `castle gun ${key}`, rig: gadget(dry.parts, { upper: dry.upper, waist: .4, middle: .5 }), build: f => { gun(new Mason(f, lv, c, skin)) }, fine: .8 }) }
  return model
}
