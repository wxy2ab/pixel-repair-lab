// Archers, barracks, mages and cannons.
import { BOWMAN, DRUMMER, GUNNER, MAGE, RAMMER, SERGEANT } from './towercrew'
import { AHEAD, arch, blend, EARTH, FACING, iron, kick, lancet, PI, prism, rope, shade, silver, soot, star, steel, straw, sway, swell, tower, w, type Paint, type Point2, type Smith, type Vec } from './toweryard'

// ---- archers: a deck full of bowmen, a stair turret behind them ------------------------------------------------------
export const archer = tower('archer', { roof: 0x4c6788, cloth: 0x4c6788, trim: 0xbd9046, glow: 0xf2c070, wall: 0xb4ac9a, wood: 0x8d683f }, { marksman: 0xc4983e, ranger: 0x7d9a80, venom: 0x8e8a4a }, t => {
  const { f, lv } = t, F = t.y, D = t.pick(1.28, 1.62, 2.02, 2.42, 2.82), P = t.pick(.86, .92, 1, 1.05, 1.02)
  t.footing(t.is('marksman') ? 8 : 0, t.is('marksman') ? 'spikes' : t.is('ranger') ? 'light' : undefined)
  if (lv === 1) {
    const at = (k: number, y: number): Vec => { const s = .76 - .2 * y / D, a = k * PI / 2 + PI / 4; return [Math.cos(a) * s * 1.41, y, Math.sin(a) * s * 1.41] }
    for (let k = 0; k < 4; k++) { t.beam(t.timber(), at(k, .04), at(k, D - .05), .12); t.beam(t.timber(.86), at(k, .22), at(k + 1, D * .82), .06, { edge: 0 }); t.beam(t.timber(.9), at(k + 1, .22), at(k, D * .82), .06, { edge: 0 }); t.beam(t.timber(.8), at(k, D - .1), at(k + 1, D - .1), .11, { edge: 0 }) }
    t.planks([0, D, 0], P, { many: 9 })
    f.around(17, P - .05, ([x, , z], a, k) => { if (k !== 8 && k !== 9) f.turned(t.timber(.86 + .1 * (k % 3)), [x, D - .14, z], [[.055, 0], [.055, .42 + .05 * (k * 3 % 4) / 3], [0, .55]], { round: 5 }) })
    t.ladder([-1.08, .06, 0], [-.76, D + .2, 0], .32); f.hoop(rope, [0, D + .16, 0], P - .02, .018, { round: 18 })
    t.barrel([-.34, D, -.46], .11, .24); f.fine(() => { for (let k = 0; k < 5; k++) f.rod(w.pole(0xc8a878), [-.34 + .04 * Math.cos(k * 1.3), D + .1, -.46 + .04 * Math.sin(k * 1.3)], .008, .008, .34, { round: 4, turn: [k, .1, .06] }) })
    t.flag([-.5, D, .42], 2.62 - D).man(BOWMAN, [.16, D, 0], 'shoot')
  } else if (lv === 2) {
    f.turned(t.drum(.3), [0, 0, 0], [[.76, .18], [.7, .4], [.62, 1.25]], { round: 18 }); f.hoop(t.drum(.3, .86), [0, 1.24, 0], .62, .05, { round: 18 })
    f.around(8, .6, ([x, , z], a) => t.beam(t.timber(.85), [x, 1.16, z], [Math.cos(a) * (P - .08), D - .08, Math.sin(a) * (P - .08)], .075, { edge: 0 }), .5)
    t.planks([0, D, 0], P); f.around(10, P - .02, ([x, , z], a, k) => { if (k !== 5) { const h = k % 2 ? .42 : .3; f.block(t.timber(.88 + .12 * (k % 3)), [x, D + h / 2 - .05, z], [.055, h, PI * 2 * P / 10 * .96], { edge: .2, turn: [a, 0, 0] }) } })
    t.door([.7, .2, 0], 0, .38, .62); for (const a of [-1.1, 1.1]) t.window([Math.cos(a) * .66, .66, Math.sin(a) * .66], a, .1, .34)
    f.turned(t.drum(.2), [-.52, 1.3, 0], [[.27, 0], [.28, 1.26]], { round: 12 }); t.door([-.27, D, 0], 0, .22, .5); t.cone([-.52, 2.54, 0], .32, .46, { look: straw, round: 12 }); t.man(BOWMAN, [.28, D, .1], 'shoot')
    t.flag([-.3, D, -.62], 1.02, { long: .42 })
  } else if (lv < 5) {
    const rich = lv === 4
    f.turned(t.drum(.32), [0, 0, 0], [[rich ? .86 : .82, .28], [.72, .62], [.64, D * .6], [.66, D - .24]], { round: 20 }); if (rich) f.around(6, .7, ([x, , z], a) => f.at([x, .3, z], [a, 0, 0], () => { f.block(t.drum(.3, .94), [.06, .4, 0], [.26, .84, .17], { edge: .1, taper: [.3, .8], lean: [-.09, 0] }) }), .5)
    f.hoop(t.drum(.3, .84), [0, D * .56, 0], .65, .045, { round: 20 }); t.deck(D, P, { many: 11, corbels: 14, caps: rich ? t.trim : undefined, shift: .5 }); t.door([.76, .3, 0], 0, .42, .68)
    for (const a of [-.75, .75, 1.7, -1.7]) t.window([Math.cos(a) * .655, D * .62, Math.sin(a) * .655], a, .12, .36, { kind: lancet })
    // The stair turrets behind the archers.
    for (const z of rich ? [-.6, .6] : [0]) { const top = rich ? (z > 0 ? 3.62 : 3.32) : 3.1, x = rich ? -.54 : -.64; f.turned(t.drum(.2), [x, D * .55, z], [[.05, -.2], [.27, .06], [.27, top - D * .55]], { round: 13 }); f.hoop(t.drum(.2, .84), [x, top - .03, z], .27, .035, { round: 13 }); t.window([x + .26, top - .42, z], 0, .1, .26); t.cone([x, top, z], .33, z > 0 || !rich ? .5 : .46, { round: 13 }) }
    if (rich) { t.flag([-.54, 4.0, .6], .32, { long: .56, wide: .26, thick: .012 }); for (const z of [-.62, .62]) t.banner([.72, D - .16, z], z * .95, .3, .78); for (const a of [-.42, .42]) t.brazier([Math.cos(a) * 0 - .1, D, Math.sign(a) * .78], .1, .3) } else { t.flag([-.42, D, .62], 1.36, { long: .5 }); t.banner([.68, D - .2, 0], 0, .3, .66) }
    // A wooden stand at the side, for one more bow.
    t.part({ at: [0, 0, 0], turn: [rich ? -1.75 : 1.75, 0, 0] }, () => { f.block(t.timber(.95), [.86, D * .44, 0], [.42, .4, .5], { edge: .06 }); for (const z of [-.18, .18]) t.beam(t.timber(.75), [.68, D * .44 - .5, z], [1.02, D * .44 - .2, z], .06, { edge: 0 }); f.block(soot, [1.075, D * .44 + .06, 0], [.02, .1, .3], { edge: 0 }); f.block(t.slates(.14), [.87, D * .44 + .29, 0], [.56, .05, .6], { edge: .2, turn: [0, -.42, 0] }) })
    for (const [x, z] of (rich ? [[.56, 0], [.18, .55], [.18, -.55]] : [[.44, .34], [.44, -.34]])) t.man(BOWMAN, [x, D, z], 'shoot', { yaw: z * .7 })
  } else if (t.is('marksman')) {
    // Sharp and lean: a shaft with corners, a breastwork of steel shields, and a bow of steel as high as three men.
    prism(f, t.drum(.32, .82), [0, 0, 0], 8, [[.78, .3], [.6, .7], [.48, D - .5], [.62, D - .16]]); f.around(4, .52, ([x, , z], a) => f.at([x, .3, z], [a, 0, 0], () => { f.plate(steel, [0, 0, 0], [[-.05, 0], [.36, 0], [.2, .7], [.1, 1.5], [.16, D - .5], [-.05, D - .7]], .06, { sharp: true }) }), .5)
    t.deck(D, P, { sides: 8, many: 0, teeth: false, corbels: 8, high: .2, look: t.drum(.26, .82) })
    f.around(8, P - .03, ([x, , z], a, k) => { if (k !== 4) f.at([x, D - .02, z], [a, .1, 0], () => { f.plate(steel, [0, 0, 0], [[-.28, .0], [.28, .0], [.3, .3], [.16, .36], [0, .56], [-.16, .36], [-.3, .3]], .05, { turn: FACING, edge: .3 }); f.plate(t.hung, [.03, .08, 0], lancet(.24, .32), .03, { turn: FACING, edge: 0 }) }) })
    t.door([.68, .34, 0], 0, .38, .7, { kind: lancet }); for (const a of [0, PI / 4 * 3, -PI / 4 * 3]) t.window([Math.cos(a) * .53, 1.5, Math.sin(a) * .53], a, .1, .6, { kind: lancet })
    prism(f, t.drum(.2, .82), [-.62, D - .4, 0], 6, [[.1, -.3], [.24, 0], [.2, 1.0]]); f.rod(iron, [-.62, D + .9, 0], .06, .045, 4.3 - D - .9, { round: 8 }); t.part({ at: [-.56, 4.26, 0], idle: u => ({ yaw: sway(u, .1) }) }, g => {
      const limb = ([x, y, z]: Vec, s: number): Vec => [x * 1.3, y * 1.3, z * 1.3 * s]
      for (const s of [1, -1]) { g.bent(silver, [[.12, 0, 0], [.1, .06, .26], [.0, .13, .52], [-.14, .19, .78], [-.1, .25, .92]].map(v => limb(v as unknown as Vec, s)), [.075, .074, .058, .04, .014], { round: 7, flat: .7 }); g.bent(w.plain(0xe8e2d0), [limb([-.12, .23, .87], s), limb([-.34, .04, 0], s)], .009, { round: 4 }); g.hoop(t.bright, limb([.09, .06, .3], s), .085, .02, { round: 10, turn: [0, 0, PI / 2] }) }
      g.block(iron, [.1, 0, 0], [.16, .18, .18], { edge: .25 }); g.pipe(w.pole(0xd8c49a), [-.46, .05, 0], .026, .026, 1.12, 6); g.at([.62, .05, 0], AHEAD, () => g.gem(silver, [0, 0, 0], .1, .42, { sides: 4, foot: .1, wide: .4 })); g.both(() => { g.blade(t.hung, [-.3, .05, .01], [-.62, .05, .2], .085, .6) }); g.blade(t.hung, [-.3, .06, 0], [-.62, .24, 0], .085, .6)
      g.rank(2, () => { g.gem(t.bright, [.1, .08, 0], .07, .36, { sides: 4, foot: .06 }) }); g.rank(3, () => { g.both(() => { for (let k = 0; k < 3; k++) g.blade(t.bright, [.08, .05, .12 + k * .12], [-.08 - k * .1, .42 - k * .08, .36 + k * .24], .06, .4) }) })
    })
    f.rank(2, () => { f.around(8, P - .02, ([x, , z], a, k) => { if (k !== 4) f.gem(t.bright, [x, D + .48, z], .03, .16, { sides: 4 }) }) })
    for (const z of [-.5, 0, .5]) t.man(BOWMAN, [z ? .3 : .58, D, z], 'shoot', { yaw: z * .5 })
  } else if (t.is('ranger')) {
    // White stone, two galleries, and arrows of light that circle the lookout.
    const white = w.stones(blend(t.c.wall, 0xf2ead8, .62), .3, true), D2 = 1.5
    f.turned(white, [0, 0, 0], [[.9, .3], [.72, .66], [.62, D2 - .2], [.6, D - .22]], { round: 22 }); t.deck(D2, .84, { look: white, many: 0, teeth: false, corbels: 12, high: .3 }); f.hoop(t.bright, [0, D2 + .16, 0], .8, .026, { round: 24 })
    t.deck(D, 1.08, { look: white, many: 12, corbels: 14, caps: t.bright, shift: .5 }); f.hoop(t.bright, [0, D - .1, 0], 1.02, .028, { round: 26 })
    t.door([.82, .34, 0], 0, .42, .72); for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * PI * 2; t.window([Math.cos(a) * .615, 1.95, Math.sin(a) * .615], a, .15, .44, { kind: lancet, frame: white }) }
    for (const z of [-.66, .66]) t.banner([.8, D - .18, z], z * .9, .34, .86)
    f.turned(white, [-.56, D - .3, 0], [[.1, -.3], [.26, 0], [.25, 1.12]], { round: 14 }); f.hoop(t.bright, [-.56, D + .8, 0], .27, .024, { round: 14 }); t.cone([-.56, D + .82, 0], .33, .52, { round: 14, look: t.tiles(.14) })
    t.part({ at: [-.56, 4.4, 0], idle: u => ({ yaw: -u * PI * 2, y: sway(u, .04, 0, 2) }) }, g => { g.gem(t.stone_, [0, .0, 0], .09, .34, { sides: 6, foot: .4, tip: .4 }); for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; const dart = (r: number, y: number, s: number) => g.at([Math.cos(a) * r, y, Math.sin(a) * r], [a + PI / 2, 0, 0], () => { g.pipe(t.bright, [-.16 * s, 0, 0], .016 * s, .014 * s, .3 * s, 5); g.at([.13 * s, 0, 0], AHEAD, () => g.gem(t.stone_, [0, 0, 0], .045 * s, .16 * s, { sides: 4, foot: .15 })); g.both(() => g.blade(t.bright, [-.1 * s, 0, 0], [-.22 * s, 0, .08 * s], .035 * s, .6)) }); dart(.46, .06, 1.8); g.rank(2, () => dart(.72, -.2, 1.5)) } g.rank(3, () => { g.hoop(t.bright, [0, .1, 0], .3, .02, { round: 20, turn: [0, .3, 0] }); g.hoop(t.bright, [0, .1, 0], .24, .016, { round: 20, turn: [1, 1.2, 0] }) }) })
    for (const [x, z] of [[.62, .26], [.62, -.26], [.05, .72], [.05, -.72]]) t.man(BOWMAN, [x, D, z], 'shoot', { yaw: z * .9 })
  } else {
    // A serpent has wound itself round the tower and watches over the pot in which the arrows are dipped.
    const hide = w.scale(0x857440), belly = w.scale(0xd4c698), poison = w.lamp(0xb4c060)
    f.turned(t.drum(.3, .74), [0, 0, 0], [[.86, F - .02], [.66, F + .5], [.54, D * .6], [.6, D - .2]], { round: 20 }); t.deck(D, P, { look: t.timber(.74), many: 11, corbels: 11, high: .36, shift: .5 }); f.around(11, P - .02, ([x, , z], a) => f.turned(t.timber(.66), [x, D - .1, z], [[.05, 0], [.05, .58], [0, .72]], { round: 5, turn: [a, 0, 0] }))
    t.door([.78, F, 0], 0, .4, .68, { frame: t.timber(.62) }); for (const a of [.9, -.9]) t.window([Math.cos(a) * .57, 1.7, Math.sin(a) * .57], a, .13, .36, { kind: lancet, frame: t.timber(.62) })
    const turns = 30, coil = Array.from({ length: turns }, (_, k): Vec => { const u = k / (turns - 1), a = .75 + u * PI * 4.24, up = Math.max(0, (u - .76) / .24); return [Math.cos(a) * (1.02 - .2 * u + up * .36), F + .16 + u * (D - .5) + up * up * .5, Math.sin(a) * (1.02 - .2 * u + up * .36)] }), last = coil[turns - 1]
    f.bent(hide, [...coil, [-1.2, D + .72, last[2] * .4], [-1.02, D + 1.18, 0], [-.7, D + 1.5, 0]], Array.from({ length: turns + 3 }, (_, k) => k < 8 ? .03 + k * .013 : k < turns ? .135 : [.13, .12, .105][k - turns]), { round: 8 }); f.middle(() => { for (let k = 9; k < turns; k += 3) { const [x, y, z] = coil[k], l = Math.hypot(x, z); f.gem(belly, [x / l * (l + .1), y, z / l * (l + .1)], .05, .1, { sides: 4, turn: [Math.atan2(z, x), -PI / 2, 0], foot: .1 }) } })
    t.part({ at: [-.66, D + 1.52, 0], idle: u => ({ yaw: sway(u, .2), y: sway(u, .04, .2, 2), pitch: sway(u, .06, .1) }) }, g => {
      g.ball(hide, [-.12, -.12, 0], [.07, .36, .34], { round: 14, turn: [0, .35, 0] }); g.ball(belly, [-.07, -.14, 0], [.06, .3, .22], { round: 12, turn: [0, .35, 0] }); g.loft(hide, [0, 0, 0], [[-.12, .04, .13, .17], [.08, .07, .15, .25], [.28, .03, .1, .18], [.42, .0, .05, .09]], { round: 11 }); g.loft(belly, [.04, -.09, 0], [[0, 0, .05, .16], [.2, -.03, .04, .13], [.32, -.03, .02, .07]], { round: 8, turn: [0, -.25, 0] }); g.both(() => { g.ball(poison, [.17, .1, .105], [.045, .035, .025], { round: 8 }); g.horn(w.ivory, [[.34, -.01, .05], [.35, -.14, .045]], .02, { round: 5 }) }); g.bent(w.cloth(0x8a4a44), [[.36, -.08, 0], [.52, -.1, 0], [.6, -.06, .04]], .012, { round: 4 })
      g.rank(2, () => { g.both(() => g.blade(w.gold, [.02, .13, .08], [-.3, .42, .22], .06, .4)); g.gem(t.stone_, [.13, .13, 0], .045, .14, { sides: 5, foot: .3 }) }); g.rank(3, () => { for (let k = 0; k < 5; k++) g.blade(w.gold, [-.08, .02, 0], [-.2, .18 + .3 * Math.cos((k - 2) * .55), Math.sin((k - 2) * .55) * .52], .06, .5) })
    })
    f.turned(iron, [-.3, D, -.5], [[.12, .04], [.24, .16], [.25, .3], [.2, .36], [.23, .38]], { round: 13 }); f.turned(poison, [-.3, D + .32, -.5], [[.2, 0], [.1, .02], [0, .02]], { round: 11 }); f.around(3, .16, ([x, , z]) => f.rod(iron, [x - .3, D, z - .5], .02, .02, .1, { round: 4 })); f.both(() => { f.gem(poison, [.82, D - .34, .5], .06, .2, { sides: 6, foot: .3, tip: .1 }) })
    for (const [x, z] of [[.6, 0], [.22, .56], [.22, -.56]]) t.man(BOWMAN, [x, D, z], 'shoot', { yaw: z * .7 })
  }
  f.mark('top', [-.5, t.h, 0]); if (lv > 1) t.crest(['feathers', 'sun'], lv > 3 ? .95 : .8, [-.3, D + .02, lv > 3 ? 0 : -.34])
  return { round: 6, windup: .5 }
})

// ---- barracks: a gate, a hall behind it, spears and shields ----------------------------------------------------------
const shieldOn = (f: Smith, spot: Vec, yaw: number, s: number, look: Paint, trim: Paint) => f.at(spot, [yaw, 0, 0], () => { const o: Point2[] = [[-.19, .2], [-.1, .28], [0, .3], [.1, .28], [.19, .2], [.17, 0], [.09, -.24], [0, -.4], [-.09, -.24], [-.17, 0]]; f.plate(trim, [0, 0, 0], o.map(([a, b]): Point2 => [a * s, b * s]), .05 * s, { turn: FACING, edge: .3 }); f.plate(look, [.022 * s, 0, 0], o.map(([a, b]): Point2 => [a * .84 * s, b * .86 * s]), .05 * s, { turn: FACING, edge: .2 }); f.plate(trim, [.05 * s, .02 * s, 0], star(4, .12 * s, .045 * s), .02 * s, { turn: FACING, edge: 0 }) })
const blade = (f: Smith, spot: Vec, turn: Vec, long: number, s = 1) => f.at(spot, turn, () => { f.plate(silver, [0, 0, 0], [[-.09 * s, .3 * s], [.09 * s, .3 * s], [.085 * s, long * .86], [0, long], [-.085 * s, long * .86]], .05 * s, { sharp: true, turn: FACING }); f.block(w.gold, [0, .27 * s, 0], [.09 * s, .08 * s, .46 * s], { edge: .3 }); f.rod(w.hide, [0, 0, 0], .035 * s, .035 * s, .26 * s, { round: 7 }); f.ball(w.gold, [0, -.02 * s, 0], [.055 * s, .055 * s, .055 * s], { round: 8 }) })
export const barracks = tower('barracks', { roof: 0x9a6242, cloth: 0x9a6242, trim: 0xbd9046, glow: 0xf4b860, wall: 0xb0a692, wood: 0x80603c }, { paladin: 0xcfa84e, berserker: 0x86443a, guardian: 0x6486b4 }, t => {
  const { f, lv } = t, plaster = w.plain(0xded2b8), F = t.y; t.footing(8, t.is('berserker') ? 'spikes' : t.is('paladin') ? 'light' : undefined)
  const half = (y0: number, y1: number, x: number, z: number) => {
    // A storey of beams and plaster.
    f.block(plaster, [-.08, (y0 + y1) / 2, 0], [x * 2, y1 - y0, z * 2], { edge: .02 })
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.beam(t.timber(.72), [sx * x - .08, y0, sz * z], [sx * x - .08, y1, sz * z], .1, { edge: 0 })
    for (const sx of [-1, 1]) { t.across(g => { for (const y of [y0 + .03, y1 - .03]) g.block(t.beamwood(.72), [0, y, -(sx * (x + .01) - .08)], [z * 2, .08, .08], { edge: 0 }) }); for (const z0 of [-1, 1]) t.beam(t.timber(.72), [sx * (x + .02) - .08, y0 + .05, z0 * z * .9], [sx * (x + .02) - .08, y1 - .05, z0 * z * .45], .06, { edge: 0 }) }
    f.both(() => { for (const y of [y0 + .03, y1 - .03]) f.block(t.beamwood(.72), [-.08, y, z + .01], [x * 2, .08, .08], { edge: 0 }); t.beam(t.timber(.72), [-x * .7, y0, z + .02], [x * .3, y1, z + .02], .055, { edge: 0 }) })
  }
  if (lv === 1) {
    t.across(g => { for (let k = 0; k < 6; k++) for (const x of [-.72, .52]) if (x < 0 || k > 4) g.rod(w.pole(shade(t.c.wood, .85 + .1 * (k % 3))), [-.86, F + .07 + k * .135, -x], .075, .075, 1.72, { round: 7, turn: AHEAD }); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) g.rod(w.pole(shade(t.c.wood, .85 + .1 * (k % 3))), [s * .58 - .27, F + .07 + k * .135, -.52], .075, .075, .54, { round: 7, turn: AHEAD }) })
    f.both(() => { for (let k = 0; k < 6; k++) f.pipe(w.pole(shade(t.c.wood, .82 + .1 * (k % 3))), [-.84, F + .13 + k * .135, .74], .072, .072, 1.5, 7) })
    f.block(soot, [-.1, F + .4, 0], [1.1, .78, 1.4], { edge: 0 }); t.door([.5, F, 0], 0, .5, .72, { named: true, frame: t.timber(.7) }); f.plate(t.timber(.95), [.5, F + .82, 0], [[-.72, 0], [.72, 0], [0, .82]], .1, { turn: FACING, edge: .1 })
    t.gable([-.1, F + .84, 0], [1.4, .84, 1.6], { look: straw, over: .16, thick: .13 }); shieldOn(f, [.62, F + 1.16, 0], 0, .7, t.hung, t.trim)
    t.flag([-.62, F + 1.4, 0], 2.62 - F - 1.4, { long: .62, wide: .32 }); for (let k = 0; k < 3; k++) { t.beam(t.timber(1.1), [.66, F, -.5 - k * .09], [.56, 1.42 - k * .06, -.5 - k * .09], .032, { edge: 0 }); f.gem(steel, [.555, 1.4 - k * .06, -.5 - k * .09], .04, .2, { sides: 4, foot: .1, wide: .4 }) }
    t.man(SERGEANT, [.84, .12, .56], 'watch', { yaw: .2 })
  } else if (lv === 2) {
    f.block(t.wall(.3), [-.08, F + .42, 0], [1.36, .86, 1.62], { edge: .03 }); half(F + .84, F + 1.46, .72, .86); t.door([.62, F, 0], 0, .54, .74, { named: true })
    f.plate(plaster, [.62, F + 1.45, 0], [[-.86, 0], [.86, 0], [0, .86]], .08, { turn: FACING, edge: 0 }); t.beam(t.timber(.72), [.67, F + 1.45, 0], [.67, F + 2.2, 0], .08, { edge: 0 }); t.gable([-.08, F + 1.46, 0], [1.44, .88, 1.74], { over: .13 })
    for (const z of [-.5, .5]) t.window([.66, F + 1.0, z], 0, .2, .3, { frame: t.timber(.72) }); shieldOn(f, [.72, F + 1.2, 0], 0, .72, t.hung, t.trim)
    f.block(t.wall(.18), [-.5, F + 2.2, .42], [.24, 1.0, .24], { edge: .06 }); f.block(t.wall(.18, .8), [-.5, F + 2.72, .42], [.3, .07, .3], { edge: .1 }); f.mark('smoke', [-.5, F + 2.8, .42])
    t.flag([.5, F + 2.2, 0], 3.1 - F - 2.2, { long: .6, wide: .32 }); t.barrel([.78, F, -.68], .12, .3); t.man(SERGEANT, [.9, F, .52], 'watch', { yaw: .2 })
  } else if (lv === 3) {
    f.block(t.wall(.3), [-.08, F + .5, 0], [1.4, 1.02, 1.66], { edge: .03 }); half(F + 1.0, F + 1.7, .74, .88); t.door([.64, F, 0], 0, .56, .82, { named: true })
    f.plate(plaster, [.64, F + 1.69, 0], [[-.88, 0], [.88, 0], [0, .84]], .08, { turn: FACING, edge: 0 }); t.gable([-.08, F + 1.7, 0], [1.48, .86, 1.78], { over: .13 })
    f.block(t.wall(.26), [-.52, F + 1.35, -.56], [.62, 2.7, .62], { edge: .04 }); for (const [x, y, a] of [[-.2, 2.55, 0], [-.52, 2.2, -PI / 2]]) t.window([x, F + y - .1, a ? -.88 : -.56], a, .13, .32); f.block(t.wall(.26, .84), [-.52, F + 2.7, -.56], [.7, .1, .7], { edge: .1 }); t.cone([-.52, F + 2.74, -.56], .4, .5, { sides: 4, look: t.slates(.15), bell: .1 })
    f.block(t.beamwood(), [.86, F + 1.0, 0], [.5, .07, 1.1], { edge: .1 }); for (const z of [-.46, .46]) { t.beam(t.timber(.75), [.66, F + .62, z], [1.02, F + .97, z], .06, { edge: 0 }); t.beam(t.timber(.8), [1.08, F + 1.0, z * 1.15], [1.08, F + 1.36, z * 1.15], .055, { edge: 0 }) }; t.across(g => { g.block(t.beamwood(.9), [0, F + 1.36, -1.08], [1.12, .05, .06], { edge: 0 }); g.block(t.beamwood(.9), [0, F + 1.18, -1.08], [1.08, .04, .04], { edge: 0 }) })
    for (const z of [-.66, .66]) shieldOn(f, [.66, F + .72, z], 0, .62, t.hung, t.trim); t.flag([.56, F + 2.45, 0], .74, { long: .56 }); f.block(t.wall(.18), [-.4, F + 2.5, .5], [.22, .7, .22], { edge: .06 }); f.mark('smoke', [-.4, F + 2.9, .5])
    t.man(SERGEANT, [.86, F + 1.04, .22], 'watch').man(DRUMMER, [.98, .16, -.6], 'work', { yaw: -.2 })
  } else if (t.is('guardian')) {
    // A wall that has come to stay: four bastions, gates like shields, and the stone that wards them all.
    const look = t.wall(.34, .92), top = F + 1.5, K = 2.72; f.block(look, [-.1, (F + top) / 2, 0], [1.5, top - F, 1.56], { edge: .03 }); f.block(t.wall(.34, .78), [-.1, F + .1, 0], [1.66, .24, 1.72], { edge: .1 })
    for (const x of [-.78, .58]) for (const z of [-.74, .74]) { prism(f, t.drum(.3, .92), [x, 0, z], 8, [[.38, F - .02], [.33, F + .4], [.31, top + .3], [.38, top + .42], [.38, top + .62], [.3, top + .62], [.3, top + .5], [0, top + .5]]); f.around(4, .33, ([a, , b], yaw) => f.block(t.drum(.3, .92), [x + a, top + .7, z + b], [.12, .2, .26], { edge: .14, turn: [yaw, 0, 0] })); f.hoop(steel, [x, top + .5, z], .4, .03, { round: 8, tall: 1.6 }); if (x < 0) t.brazier([x, top + .5, z], .14, .14) }
    f.block(look, [-.22, (top + K) / 2, 0], [.96, K - top + .04, 1.0], { edge: .04 }); f.block(t.wall(.34, .8), [-.22, K, 0], [1.1, .14, 1.14], { edge: .12 }); for (const x of [-.68, .24]) for (let k = -1; k < 2; k++) f.block(look, [x, K + .18, k * .4], [.16, .26, .24], { edge: .12 }); f.both(() => f.block(look, [-.22, K + .18, .48], [.26, .26, .16], { edge: .12 }))
    // Two leaves of steel as high as three men, with the way in between them.
    t.door([.66, F, 0], 0, .5, .84, { named: true, look: iron, frame: steel, kind: lancet }); f.both(() => shieldOn(f, [.96, F + .92, .74], .0, 2.1, t.hung, steel)); shieldOn(f, [.3, K - .5, 0], 0, 1.55, t.hung, t.bright); f.both(() => f.at([-.1, F + .85, .82], () => shieldOn(f, [0, 0, .02], PI / 2, 1.6, t.hung, steel)))
    t.part({ at: [-.22, 3.86, 0], idle: u => ({ y: sway(u, .05), yaw: u * PI * 2 }) }, g => { g.gem(t.stone_, [0, -.44, 0], .22, .9, { sides: 6, foot: .4, tip: .4 }); g.hoop(steel, [0, 0, 0], .27, .03, { round: 12, tall: 2 }) }); t.part({ at: [-.22, 3.86, 0], idle: u => ({ yaw: -u * PI * 2, y: sway(u, .04, .3) }) }, g => { for (let k = 0; k < 4; k++) g.at([0, 0, 0], [k * PI / 2, 0, 0], () => shieldOn(g, [.56, .04, 0], 0, .82, t.hung, k % 2 ? steel : t.bright)); g.rank(2, () => g.hoop(t.bright, [0, .02, 0], .52, .022, { round: 26 })); g.rank(3, () => g.around(4, .56, ([x, , z]) => g.gem(t.stone_, [x, .28, z], .05, .26, { sides: 5, foot: .3 }), .5)) })
    t.man(SERGEANT, [1.02, F, .0], 'watch').man(SERGEANT, [.5, top + .5, .74], 'watch', { yaw: .4, size: .74 }).man(SERGEANT, [.5, top + .5, -.74], 'watch', { yaw: -.4, size: .74 })
  } else {
    const p = t.is('berserker'), s = t.is('paladin'), look = p ? t.wall(.3, .72) : s ? w.stones(blend(t.c.wall, 0xf4ecd8, .6), .3) : t.wall(.3), round = p ? t.drum(.24, .72) : s ? w.stones(blend(t.c.wall, 0xf4ecd8, .6), .24, true) : t.drum(.24), top = F + (lv === 4 ? 1.62 : 1.78)
    f.block(look, [-.12, (F + top) / 2, 0], [1.42, top - F, 1.5], { edge: .03 }); f.block(p ? t.wall(.3, .6) : t.wall(.3, .86), [-.12, top - .04, 0], [1.54, .13, 1.62], { edge: .12 }); f.block(look, [-.12, top + .02, 0], [1.4, .06, 1.48], { edge: 0 })
    for (const x of [-.82, .58]) for (let k = -2; k <= 2; k++) f.block(look, [x, top + .15, k * .33], [.13, .26, .2], { edge: .12 }); f.both(() => { for (let k = 0; k < 3; k++) f.block(look, [-.46 + k * .34, top + .15, .74], [.2, .26, .13], { edge: .12 }) })
    // Two turrets hold the gate between them.
    for (const z of [-.72, .72]) {
      const h = lv === 4 ? 2.3 : 2.6; if (p) prism(f, round, [.62, 0, z], 6, [[.33, F], [.27, F + .5], [.25, h - .2], [.31, h - .08], [.31, h]]); else f.turned(round, [.62, 0, z], [[.36, F], [.31, F + .4], [.29, h - .24], [.35, h - .12], [.35, h]], { round: 14 })
      t.window([.62 + (p ? .25 : .29), h - .75, z], 0, .11, .36, { kind: lancet }); t.cone([.62, h, z], p ? .3 : .35, p ? .95 : s ? .56 : .6, { sides: p ? 6 : 0, round: 14, look: s ? w.shingles(t.c.trim, .13) : t.tiles(.14), bell: p ? .34 : .16 })
      t.banner([.93, F + 1.32, z], 0, .3, .8)
    }
    t.door([.6, F, 0], 0, .62, .92, { named: true, look: p ? iron : t.timber(.7), kind: p || s ? lancet : arch }); if (!p && !s) shieldOn(f, [.63, F + 1.36, 0], 0, .8, t.hung, t.bright)
    // The keep behind, higher with every step.
    const K = lv === 4 ? 3.42 : p ? 3.5 : 3.06
    if (p) prism(f, round, [-.42, 0, 0], 4, [[.46, top - .1], [.36, K - .3], [.44, K - .12], [.44, K]]); else if (s) f.turned(round, [-.38, 0, 0], [[.5, top - .1], [.42, K - .3], [.5, K - .14], [.5, K]], { round: 18 }); else { f.block(look, [-.42, (top + K) / 2, 0], [.78, K - top + .1, .78], { edge: .04 }); f.block(t.wall(.3, .84), [-.42, K - .05, 0], [.9, .12, .9], { edge: .12 }) }
    for (const z of p ? [0] : [-.2, .2]) t.window([-.42 + (p ? .38 : s ? .43 : .39), K - .75, z], z * (s ? 1.6 : 0), .13, .4, { kind: lancet })
    if (lv === 4) { t.cone([-.42, K, 0], .5, .6, { sides: 4, look: t.slates(.15), bell: .1 }); t.flag([.0, top, -.52], 1.5, { long: .56 }); for (const z of [-.36, .36]) t.brazier([.98, F, z], .1, .34) }
    if (p) { t.cone([-.42, K, 0], .44, .96, { sides: 4, look: t.slates(.15), bell: .3 }); f.around(4, .56, ([x, , z]) => { f.gem(silver, [x - .42, K - .06, z], .05, .7, { sides: 4, foot: .1 }) }, .5); f.both(() => blade(f, [.72, F + 1.0, .5], [0, 0, -.62], 1.75, 1.05)); f.around(5, 1.12, ([x, , z], a, k) => { if (k !== 0) f.gem(steel, [x, .1, z], .05, .8, { sides: 4, foot: .04, turn: [a, -.2, 0] }) }, 0); f.rank(2, () => { f.both(() => f.plate(w.gold, [.66, F + 1.2, .0], [[.1, .0], [.34, .1], [.62, .34], [.36, .3], [.12, .2]], .05, { turn: FACING, sharp: true })) }); f.rank(3, () => { f.both(() => blade(f, [-.42, K - .5, .5], [0, 0, .22], 1.3, .85)) }) }
    if (s) {
      f.around(6, .46, ([x, , z]) => f.rod(w.stones(0xf0e6d0, .2, true), [x - .38, K, z], .05, .045, .42, { round: 7 }), .5); t.part({ at: [-.38, K + .4, 0] }, g => { g.turned(t.bright, [0, 0, 0], [[.52, 0], [.54, .05], [.48, .08], [.44, .24], [.3, .42], [.1, .52], [0, .54]], { round: 18 }) })
      t.part({ at: [-.38, K + .2, 0], idle: u => ({ roll: sway(u, .1) }) }, g => g.turned(w.gold, [0, 0, 0], [[.15, -.18], [.13, -.12], [.08, .02], [.03, .08], [0, .1]], { round: 12 }))
      t.part({ at: [-.38, 4.24, 0], idle: u => ({ y: sway(u, .035), yaw: 0 }) }, g => { shieldOn(g, [0, .02, 0], 0, .62, t.hung, t.bright); g.both(() => { for (let k = 0; k < 4; k++) g.blade(t.bright, [0, .06 - k * .05, .08], [-.06, .3 - k * .13, .5 - k * .06], .06, .55) }); g.rank(2, () => { g.hoop(t.light, [-.06, .06, 0], .34, .016, { round: 24, turn: AHEAD }) }); g.rank(3, () => g.around(8, .37, ([x, , z]) => g.at([-.06, .06, 0], AHEAD, () => g.blade(t.bright, [x, 0, z], [x * 1.5, 0, z * 1.5], .045, .3)))) })
      f.plate(t.light, [.62, F + 1.42, 0], star(6, .24, .13), .05, { turn: FACING, edge: 0 }); f.hoop(t.bright, [.63, F + 1.42, 0], .26, .03, { round: 20, turn: AHEAD })
    }
    t.man(SERGEANT, [.24, top + .05, .46], 'watch', { yaw: .2 }).man(lv === 5 ? SERGEANT : DRUMMER, [.24, top + .05, -.46], lv === 5 ? 'watch' : 'work', { yaw: -.2 }); if (lv === 5) t.man(DRUMMER, [.3, top + .05, 0], 'work')
  }
  t.crest(['horns', 'ice'], .8, [t.lv < 3 ? .3 : t.lv === 3 ? .2 : -.1, t.y + t.pick(1.7, 2.3, 2.52, 1.5, 1.5), t.lv < 4 ? 0 : 0]); f.mark('top', [-.4, t.h, 0])
  return { round: 7 }
})

// ---- mages: a crooked spire with a stone that floats above it ----------------------------------------------------------
export const mage = tower('mage', { roof: 0x625884, cloth: 0x625884, trim: 0xc0954c, glow: 0xb9a6ee, wall: 0xaaa6b2, wood: 0x7c5c40 }, { arcane: 0x8b66b4, chrono: 0x5f9cb2, shadow: 0x524686 }, t => {
  const { f, lv } = t, B = t.pick(.72, 1.05, 1.3, 1.5, 1.6), F = t.y; t.footing(t.is('shadow') ? 6 : 0, t.is('shadow') ? 'spikes' : t.is('arcane') ? 'light' : undefined)
  const balcony = (r: number, x: number, rail: Paint, floor?: Paint) => {
    // A ledge in front of the tower, open to the sky.
    if (floor) { f.turned(floor, [x, B, 0], [[r * .34, -.42], [r * .8, -.16], [r, -.08], [r, 0], [0, .005]], { round: 16 }) } else t.planks([x, B, 0], r, { many: 7 })
    for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 3.6; f.rod(rail, [x + Math.cos(a) * (r - .05), B, Math.sin(a) * (r - .05)], .022, .022, .34, { round: 5 }) } f.hoop(rail, [x, B + .35, 0], r - .05, .026, { round: 18, from: -.29, to: .29 })
  }
  // The stone: it hangs in the air, swells with the spell and jumps when it leaves.
  const stone = (y: number, size: number, more?: (g: Smith) => void, x = 0, named = true) => t.part({ at: [x, y, 0], head: true, idle: u => ({ y: sway(u, .04) }), fire: u => ({ y: kick(u, .12, -.05), size: swell(u, .35), yaw: PI * 2 * u * u * (3 - 2 * u) }) }, g => { g.gem(t.stone_, [0, -.3 * size, 0], .15 * size, .66 * size, { sides: 6, foot: .38, tip: .42 }); if (named) g.mark('muzzle', [0, .02, 0]).mark('glow', [0, .02, 0]); more?.(g) })
  if (lv === 1) {
    f.turned(w.stones(0x969088, .3, true), [0, 0, 0], [[.62, .08], [.5, .5], [.42, 1.3], [.46, 1.55]], { round: 14, turn: [0, 0, .03] }); for (let k = 0; k < 5; k++) f.rock(w.rock(0x8a847a), [Math.cos(k * 1.3 + 1) * .6, .16, Math.sin(k * 1.3 + 1) * .6], [.17, .2, .16], k + 5, { fine: 0 })
    balcony(.46, .62, t.timber(.8)); for (const z of [-.3, .3]) t.beam(t.timber(.8), [.92, .08, z], [.86, B - .06, z], .08, { edge: 0 }); t.door([.42, B, 0], 0, .3, .56, { frame: t.timber(.7), open: true })
    t.cone([0, 1.56, 0], .58, .66, { look: w.shingles(t.c.roof, .16), round: 14, top: false, bell: .22 }); for (const a of [0, 2.1, 4.2]) f.at([0, 2.1, 0], [a, 0, 0], () => f.horn(t.timber(.7), [[.05, 0, 0], [.15, .12, 0], [.13, .3, 0]], .024, { round: 5 })); stone(2.46, .72)
    f.at([.5, 1.42, -.2], [-.4, 0, 0], () => f.plate(t.trim, [.05, 0, 0], star(5, .1, .045), .02, { turn: FACING, edge: 0 })); t.lantern([.4, 1.32, .3], .6, .9); t.man(MAGE, [.66, B, 0], 'cast', { size: .76 })
  } else if (lv < 5) {
    const N = t.pick(0, 1.86, 2.26, 2.62, 0), rich = lv === 4
    f.turned(t.drum(.28), [0, 0, 0], [[.66, F - .02], [.52, F + .4], [.42, N - .5], [.42, N - .22], [.58, N], [.6, N + .34], [.56, N + .38]], { round: 18 }); f.hoop(t.trim, [0, N - .02, 0], .6, .026, { round: 18 }); f.around(8, .5, ([x, , z], a) => f.block(t.drum(.2, .84), [x, N - .13, z], [.14, .2, .07], { edge: 0, turn: [a, 0, 0], taper: [1.5, 1], lean: [.05, 0] }), .5)
    for (const a of [-1.0, 0, 1.0, 2.3, -2.3]) t.window([Math.cos(a) * .59, N + .03, Math.sin(a) * .59], a, .13, .28, { lit: true, sill: false })
    t.cone([0, N + .36, 0], .66, rich ? .86 : .78, { bell: .24, round: 18, top: false }); balcony(rich ? .62 : .54, .56, t.trim, t.drum(.24, .95)); t.door([.47, B, 0], 0, .3, .62, { open: true }); t.door([.6, F, 0], 0, .34, .56)
    const tip = N + .36 + (rich ? .86 : .78); for (const a of [0, 2.1, 4.2]) f.at([0, tip - .12, 0], [a, 0, 0], () => f.horn(t.trim, [[.03, 0, 0], [.17, .12, 0], [.17, .34, 0]], .026, { round: 5 }))
    stone(t.h - .3, rich ? .86 : .78)
    if (lv > 2) { const sides: readonly number[] = rich ? [-1, 1] : [-1]; for (const s of sides) { const y = N - .3 + (s > 0 ? .25 : 0); f.turned(t.drum(.18), [-.2, y, s * .5], [[.05, -.55], [.2, -.2], [.2, .42]], { round: 11 }); t.window([-.03, y + .1, s * .62], .5 * s, .08, .2, { lit: true, sill: false }); t.cone([-.2, y + .42, s * .5], .25, .5, { round: 11, bell: .24 }) } }
    if (rich) { t.part({ at: [0, t.h - .28, 0], idle: u => ({ yaw: u * PI * 2 }) }, g => { g.hoop(t.bright, [0, 0, 0], .4, .02, { round: 26, turn: [0, .42, 0] }); g.hoop(t.bright, [0, 0, 0], .33, .016, { round: 24, turn: [1, -.8, 0] }); g.at([0, 0, 0], [0, .42, 0], () => { for (const a of [0, 2.1, 4.2]) g.ball(t.stone_, [Math.cos(a) * .4, 0, Math.sin(a) * .4], [.045, .045, .045], { round: 8 }) }) }); t.banner([.36, N - .3, .34], .85, .24, .66); t.banner([.36, N - .3, -.34], -.85, .24, .66); f.around(5, .58, ([x, , z], a) => f.block(t.drum(.26, .9), [x, F + .32, z], [.2, .7, .13], { edge: .1, taper: [.3, .8], lean: [-.07, 0], turn: [a, 0, 0] }), .5) } else if (lv === 3) t.flag([-.2, 2.95, -.5], .5, { long: .34, wide: .17, kind: 'pennon', thick: .01 })
    // Books that will not stay on their shelf.
    if (lv > 2) t.part({ at: [0, N + .55, 0], idle: u => ({ yaw: -u * PI * 2, y: sway(u, .05, .3, 2) }) }, g => { for (let k = 0; k < (rich ? 3 : 2); k++) { const a = k * 2.1; g.at([Math.cos(a) * .92, .1 * k, Math.sin(a) * .92], [a + .6, .3, .3], () => { g.both(() => { g.block(w.leather(0x7a4a5a), [0, 0, .07], [.18, .02, .13], { edge: .1, turn: [0, 0, -.3] }); g.block(w.paper(0xf4ecd4), [0, .02, .065], [.16, .02, .115], { edge: 0, turn: [0, 0, -.3] }) }) }) } })
    if (lv === 2) t.man(MAGE, [.66, B, 0], 'cast', { size: .78 }); else for (const z of [-.3, .3]) t.man(MAGE, [z * .1 + .72, B, z], 'cast', { size: .76, yaw: z })
  } else if (t.is('shadow')) {
    // A needle of dark stone with edges of steel, and a lance of crystal at its top.
    const dark = t.drum(.34, .5); prism(f, dark, [0, 0, 0], 6, [[.7, F - .02], [.5, F + .5], [.4, 2.3], [.3, 3.1], [.14, 3.55]]); f.around(6, 1, (_, a) => f.at([0, 0, 0], [a, 0, 0], () => f.plate(steel, [0, 0, 0], [[.74, F], [.9, F + .02], [.62, F + .56], [.5, 2.2], [.62, 2.62], [.38, 3.1], [.2, 3.66], [.1, 3.5], [.3, 3.0], [.42, 2.3], [.54, F + .5]], .045, { sharp: true })), .5)
    for (const [y, r] of [[1.95, .435], [2.75, .35]]) for (const a of [0, PI / 3 * 2, -PI / 3 * 2]) t.window([Math.cos(a) * r, y, Math.sin(a) * r], a, .12, .56, { kind: lancet, frame: t.drum(.4, .72), sill: false }); balcony(.66, .52, steel, t.drum(.24, .6)); t.door([.44, B, 0], 0, .32, .66, { open: true, kind: lancet }); t.door([.62, F, 0], 0, .34, .56, { kind: lancet })
    for (const a of [0, 1, 2]) f.at([0, 3.4, 0], [a * PI * 2 / 3 + PI / 3, 0, 0], () => f.horn(silver, [[.08, 0, 0], [.3, .22, 0], [.3, .62, 0], [.16, .98, 0]], .055, { flat: .5 }))
    t.part({ at: [0, 4.02, 0], head: true, idle: u => ({ y: sway(u, .035) }), fire: u => ({ y: kick(u, -.14, .22), size: swell(u, .25), yaw: PI * 2 * u * u * (3 - 2 * u) }) }, g => { g.gem(t.stone_, [0, -.42, 0], .13, 1.08, { sides: 6, foot: .3, tip: .62 }); g.mark('muzzle', [0, .3, 0]).mark('glow', [0, 0, 0]) })
    t.part({ at: [0, 3.9, 0], idle: u => ({ yaw: u * PI * 2 }) }, g => { for (let k = 0; k < 3; k++) { const a = k * 2.094; g.gem(t.stone_, [Math.cos(a) * .52, -.2, Math.sin(a) * .52], .055, .36, { sides: 5, foot: .4, tip: .4 }); g.rank(2, () => g.gem(silver, [Math.cos(a + 1) * .66, -.45, Math.sin(a + 1) * .66], .05, .46, { sides: 4, foot: .3, tip: .5 })) } g.rank(3, () => g.hoop(t.bright, [0, -.05, 0], .56, .018, { round: 28 })) })
    for (const z of [-.4, 0, .4]) t.man(MAGE, [z ? .62 : .9, B, z], 'cast', { size: .74, yaw: z * 1.2 })
  } else if (t.is('arcane')) {
    // The upper half has come loose and floats; what holds it burns in the gap.
    const pale = w.stones(blend(t.c.wall, 0xe8e2f2, .5), .28, true); f.turned(pale, [0, 0, 0], [[.78, F - .02], [.58, F + .45], [.48, 1.9], [.56, 2.1], [.5, 2.14], [.3, 2.04], [0, 2.04]], { round: 20 }); for (const a of [.5, 1.7, 2.9, 4.2, 5.5]) f.rock(w.rock(0x9a96a4), [Math.cos(a) * .46, 2.14, Math.sin(a) * .46], [.12, .1, .12], a * 9, { fine: 0 })
    balcony(.7, .54, t.bright, pale); t.door([.52, B, 0], 0, .32, .66, { open: true }); t.door([.68, F, 0], 0, .36, .56); f.hoop(t.bright, [0, F + .46, 0], .58, .024, { round: 20 }); for (const a of [1.2, -1.2, 2.6, -2.6]) t.window([Math.cos(a) * .52, 1.35, Math.sin(a) * .52], a, .14, .4, { frame: pale })
    t.part({ at: [0, 2.42, 0], head: true, fire: u => ({ size: swell(u, .5) }) }, g => { g.ball(t.light, [0, 0, 0], [.17, .2, .17], { round: 12 }); g.mark('glow') })
    t.part({ at: [0, 2.74, 0], idle: u => ({ y: sway(u, .05), yaw: sway(u, .05, .2) }) }, g => {
      g.turned(pale, [0, 0, 0], [[0, -.12], [.26, -.02], [.44, .06], [.54, .16], [.56, .52], [.5, .56]], { round: 20 }); g.hoop(t.bright, [0, .17, 0], .56, .028, { round: 22 }); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; t.window([Math.cos(a) * .555, .22, Math.sin(a) * .555], a, .15, .27, { frame: pale, sill: false }) } for (const a of [1, 3.3, 5.2]) g.rock(w.rock(0x9a96a4), [Math.cos(a) * .3, -.16, Math.sin(a) * .3], [.1, .12, .1], a * 5, { fine: 0 })
      t.cone([0, .55, 0], .64, .72, { bell: .26, round: 20, top: false })
    })
    t.part({ at: [0, 4.36, 0], head: true, idle: u => ({ y: sway(u, .05, .1) }), fire: u => ({ y: kick(u, .1, -.06), size: swell(u, .3), yaw: PI * 2 * u * u * (3 - 2 * u) }) }, g => { g.gem(t.stone_, [0, -.32, 0], .17, .7, { sides: 6, foot: .4, tip: .42 }); g.mark('muzzle') })
    t.part({ at: [0, 4.36, 0], idle: u => ({ yaw: u * PI * 2 }) }, g => { g.hoop(t.bright, [0, 0, 0], .46, .022, { round: 28, turn: [0, .4, 0] }); g.hoop(t.bright, [0, 0, 0], .38, .018, { round: 26, turn: [1.2, -.9, 0] }); g.rank(2, () => g.hoop(t.bright, [0, 0, 0], .56, .018, { round: 30, turn: [2.2, .2, 0] })) })
    t.part({ at: [0, 2.5, 0], idle: u => ({ yaw: -u * PI * 2 }) }, g => { for (let k = 0; k < 4; k++) { const a = k * PI / 2; g.gem(t.stone_, [Math.cos(a) * .86, -.12 + .1 * (k % 2), Math.sin(a) * .86], .06, .3, { sides: 5, foot: .4, tip: .4 }); g.rank(3, () => g.gem(t.bright, [Math.cos(a + .8) * 1.0, .3, Math.sin(a + .8) * 1.0], .045, .26, { sides: 4, foot: .4, tip: .4 })) } })
    for (const z of [-.42, 0, .42]) t.man(MAGE, [z ? .64 : .96, B, z], 'cast', { size: .74, yaw: z * 1.2 })
  } else {
    // A clock that three hands turn, and above it an hourglass that turns itself over with every spell.
    const pale = w.stones(blend(t.c.wall, 0xdfe8ea, .5), .28), round = w.stones(blend(t.c.wall, 0xdfe8ea, .5), .28, true), face = w.plain(0xf0eada), H = 3.14; f.turned(round, [0, 0, 0], [[.74, F - .02], [.56, F + .42], [.46, 2.2], [.5, 2.5]], { round: 18 }); balcony(.68, .5, t.bright, round); t.door([.46, B, 0], 0, .32, .66, { open: true }); t.door([.64, F, 0], 0, .36, .56)
    f.block(pale, [0, 2.52, 0], [1.02, .16, 1.02], { edge: .1, taper: [1.16, 1.16] }); f.block(pale, [0, H, 0], [1.1, 1.16, 1.1], { edge: .05 }); for (const x of [-1, 1]) for (const z of [-1, 1]) { f.rod(t.trim, [x * .56, 2.56, z * .56], .07, .06, 1.2, { round: 8 }); f.gem(t.bright, [x * .56, 3.76, z * .56], .075, .34, { sides: 6, foot: .2 }) } f.block(t.trim, [0, H + .6, 0], [1.24, .1, 1.24], { edge: .2 }); f.block(pale, [0, H + .68, 0], [.9, .1, .9], { edge: .1, taper: [.7, .7] })
    for (const a of [0, PI / 2, -PI / 2]) f.at([0, H, 0], [a, 0, 0], () => { f.rod(t.bright, [.53, 0, 0], .49, .49, .06, { round: 26, turn: AHEAD }); f.rod(face, [.56, 0, 0], .43, .43, .05, { round: 24, turn: AHEAD }); for (let k = 0; k < 12; k++) f.at([.615, 0, 0], [0, 0, k * PI / 6], () => f.block(w.ebony, [0, .36, 0], [.012, k % 3 ? .06 : .11, k % 3 ? .022 : .04], { edge: 0 })) })
    for (const [turns, long, wide] of [[3, .36, .03], [1, .25, .045]]) t.part({ at: [.63, H, 0], idle: u => ({ roll: u * PI * 2 * turns }) }, g => { g.plate(w.ebony, [0, 0, 0], [[-wide, -.07], [wide, -.07], [wide * 1.3, long * .7], [0, long], [-wide * 1.3, long * .7]], .014, { turn: FACING, edge: 0 }); g.ball(t.bright, [.01, 0, 0], [.02, .045, .045], { round: 8 }) })
    f.both(() => { for (const [long, wide, a] of [[.36, .03, .9], [.25, .045, -.9]]) f.at([0, H, .63], [PI / 2, 0, a], () => f.plate(w.ebony, [0, 0, 0], [[-wide, -.07], [wide, -.07], [wide * 1.3, long * .7], [0, long], [-wide * 1.3, long * .7]], .014, { turn: FACING, edge: 0 })) })
    for (const [x, y, r, s, n] of [[-.62, 2.86, .4, 1, 14], [-.66, 3.4, .27, -1, 10]] as const) t.part({ at: [x, y, r > .3 ? .2 : -.26], turn: [PI / 2, 0, 0], idle: u => ({ pitch: s * u * PI * 2 }) }, () => t.gear(t.trim, [0, 0, -.03], r, n, .07))
    t.part({ at: [0, 4.28, 0], head: true, idle: u => ({ y: sway(u, .03) }), fire: u => { const v = u * u * (3 - 2 * u); return { roll: PI * 2 * v, size: swell(u, .16) } } }, g => { for (const s of [1, -1]) { g.turned(w.glass(0xbfe0ea), [0, 0, 0], [[.03, 0], [.05, s * .06], [.17, s * .2], [.18, s * .3], [.15, s * .34]], { round: 14 }); g.rod(t.bright, [0, s > 0 ? .33 : -.38, 0], .22, .22, .05, { round: 14 }) } g.turned(t.light, [0, 0, 0], [[.02, -.02], [.05, .05], [.12, .17], [0, .19]], { round: 10 }); g.turned(t.light, [0, -.33, 0], [[.13, 0], [.06, .1], [0, .17]], { round: 10 }); g.around(4, .19, ([x, , z]) => g.rod(t.bright, [x, -.36, z], .017, .017, .72, { round: 6 }), .5); g.mark('muzzle').mark('glow') })
    t.part({ at: [0, 4.28, 0], idle: u => ({ yaw: u * PI * 2 }) }, g => { g.hoop(t.bright, [0, 0, 0], .52, .022, { round: 30, turn: [0, .35, 0] }); g.at([0, 0, 0], [0, .35, 0], () => { for (let k = 0; k < 12; k++) { const a = k * PI / 6; g.block(k % 3 ? t.bright : t.light, [Math.cos(a) * .52, 0, Math.sin(a) * .52], [.09, .05, .03], { edge: .2, turn: [a, 0, 0] }) } }); g.rank(2, () => g.hoop(t.bright, [0, 0, 0], .44, .018, { round: 28, turn: [1.2, -.9, 0] })); g.rank(3, () => g.hoop(t.light, [0, 0, 0], .62, .012, { round: 30, turn: [2.1, .1, 0] })) })
    for (const z of [-.4, 0, .4]) t.man(MAGE, [z ? .6 : .92, B, z], 'cast', { size: .74, yaw: z * 1.2 })
  }
  t.crest(['trident', 'rings'], .7, [-.46, lv === 1 ? 1.5 : lv === 5 ? 2.0 : t.pick(0, 2.1, 2.5, 2.9, 0), 0]); f.mark('top', [0, t.h, 0])
  return { round: 5, windup: .6 }
})

// ---- cannons: a round bastion and the gun that turns on it ---------------------------------------------------------------
/** A gun that lies along the way ahead about its trunnions. */
export const gun = (f: Smith, look: Paint, band: Paint, long: number, r: number, { mouth = 1.18, rings = 3 }: { mouth?: number; rings?: number } = {}) => {
  f.turned(look, [0, 0, 0], [[0, -long * .4], [r * .3, -long * .39], [r * .3, -long * .35], [r * .84, -long * .32], [r * 1.12, -long * .24], [r * 1.14, 0], [r * .92, long * .3], [r * .8, long * .54], [r * mouth, long * .58], [r * mouth, long * .64], [r * .66, long * .64], [r * .6, long * .5]], { round: 14, turn: AHEAD }); f.turned(soot, [0, 0, 0], [[r * .64, long * .632], [0, long * .56]], { round: 12, turn: AHEAD }); f.ball(look, [-long * .42, 0, 0], [r * .34, r * .34, r * .34], { round: 9 })
  for (let k = 0; k < (f.far > 1 ? 1 : rings); k++) f.hoop(band, [long * (-.2 + k * .24), 0, 0], r * (1.14 - k * .1), r * .09, { round: 14, turn: AHEAD }); f.rod(band, [0, 0, -r * 1.5], r * .3, r * .3, r * 3, { round: 8, turn: [0, 0, PI / 2] })
}
export const cannon = tower('cannon', { roof: 0x8d5a38, cloth: 0x8d5a38, trim: 0xb98a42, glow: 0xf2a552, wall: 0xa37f66, wood: 0x7e5c3a }, { siege: 0xa6733f, gatling: 0xc58d42, cluster: 0xa8674a }, t => {
  const { f, lv } = t, D = t.pick(1.12, 1.44, 1.84, 2.26, 2.72), P = t.pick(.98, 1.02, 1.06, 1.1, 1.08), F = t.y; t.footing(lv > 1 && !t.is('cluster') ? 8 : 0, t.is('gatling') ? 'spikes' : t.is('cluster') ? 'light' : undefined)
  const bronze = w.metal(0xb07c44), body = lv < 2 ? iron : t.is('gatling') ? steel : bronze
  if (lv === 1) {
    // Logs laid crosswise, baskets full of stones.
    for (let k = 0; k < 4; k++) { const y = F + .12 + k * .24, s = .8 - k * .03; if (k % 2) { f.both(() => f.pipe(t.beamwood(.86 + .1 * (k % 3)), [-.96, y, s * .86], .12, .12, 1.92, 8)) } else t.across(g => { for (const x of [-1, 1]) g.pipe(t.beamwood(.9), [-.96, y, x * s * .86], .12, .12, 1.92, 8) }) } f.block(w.rock(EARTH), [0, .5, 0], [1.3, .94, 1.3], { edge: .1 })
    t.planks([0, D, 0], P, { many: 9 }); for (const a of [-1.0, -.4, .4, 1.0, 2.2, -2.2]) { const x = Math.cos(a) * (P - .12), z = Math.sin(a) * (P - .12); f.turned(w.thatch(0xa88f5c), [x, D - .02, z], [[.14, 0], [.165, .2], [.155, .32], [.12, .33]], { round: 10 }); f.middle(() => f.rock(w.rock(0x8e887c), [x, D + .32, z], [.12, .07, .12], a * 7 + 20, { fine: 0 })) }
    t.balls([-.36, D, -.56], .085); t.flag([-.66, D, .5], 2.6 - D)
  } else {
    const p = t.is('gatling'), s = t.is('cluster'), wall = p ? t.drum(.22, .62) : t.drum(.22), pale = w.stones(0xb9ad98, .3, true), low: readonly Point2[] = [[.98, F - .02], [.88, F + .4], [.8, D * .62], [.84, D - .22]]
    if (p) prism(f, wall, [0, 0, 0], 8, [[.92, F - .02], [.74, F + .5], [.66, D * .6], [.78, D - .2]]); else if (s) f.turned(wall, [0, 0, 0], low, { round: 22 }); else {
      // Brick between corners of pale stone.
      prism(f, wall, [0, 0, 0], 8, low.map(([r, y]): Point2 => [r - .02, y])); f.around(8, 1, (_, a) => f.at([0, 0, 0], [a, 0, 0], () => { for (let k = 0; k < (f.far > 1 ? 0 : 3); k++) { const u = (k + .5) / 3, y = F + .02 + (D - .3 - F) * u, r = y < F + .4 ? .98 - (y - F) * .25 : .88 - (y - F - .4) * .06; f.block(pale, [r * 1.045, y, 0], [.12, (D - .3 - F) / 3 * .86, k % 2 ? .2 : .28], { edge: .12 }) } }), .5)
    }
    if (s) { f.hoop(pale, [0, D * .6, 0], .81, .055, { round: 18 }); for (const y of [F + .42, D - .3]) f.hoop(t.trim, [0, y, 0], y < 1 ? .88 : .84, .034, { round: 24 }) }
    t.deck(D, P, { look: p ? wall : pale, sides: s ? 0 : 8, many: 8, corbels: s ? 12 : 8, high: .36, shift: s ? .5 : 0, caps: lv > 3 ? (p ? steel : t.trim) : undefined }); t.door([.86, F, 0], 0, .44, .66)
    const holes = lv === 2 ? [1.2, -1.2] : [1.05, -1.05, 2.3, -2.3]; for (const a of holes) f.at([0, D * .6, 0], [a, 0, 0], () => { const r = p ? .68 : .8; f.block(t.wall(.3, .84), [r, 0, 0], [.14, .32, .36], { edge: .16 }); f.block(soot, [r + .06, 0, 0], [.05, .2, .24], { edge: 0 }); if (lv > 3) f.at([r + .06, 0, 0], () => f.turned(body, [0, 0, 0], [[.075, -.1], [.065, .16], [.085, .18], [.085, .23], [.05, .23], [.045, .1]], { round: 10, turn: AHEAD })) })
    t.balls([-.3, D, -.68], .09); if (lv > 2) t.balls([-.55, D, .52], .08); t.barrel([-.7, D, -.3], .11, .28)
    // The hoist that brings up powder and shot.
    const M = t.h - (lv > 4 ? .06 : .38); if (lv > 2) { t.beam(t.timber(.8), [-.86, D - .1, 0], [-.86, M, 0], .11); t.beam(t.timber(.85), [-1.1, M - .16, 0], [-.3, M + .08, 0], .08, { edge: 0 }); t.beam(t.timber(.7), [-.86, M - .5, 0], [-.52, M - .02, 0], .055, { edge: 0 }); t.part({ at: [-.32, M + .05, 0], idle: u => ({ pitch: sway(u, .1), roll: sway(u, .07, .25) }) }, g => { g.rod(rope, [0, -.42, 0], .01, .01, .42, { round: 4 }); g.ball(iron, [0, -.5, 0], [.09, .09, .09], { round: 9 }); g.hoop(rope, [0, -.5, 0], .092, .012, { round: 9 }) }); if (lv < 5) t.flag([-.86, M - .05, 0], .42, { long: .5 }) } else t.flag([-.78, D, .3], 3.1 - D)
    if (lv > 3) for (const z of [-.6, .6]) t.banner([.8, D - .26, z], z * 1.05, .32, .76)
    if (s) { f.around(4, .92, ([x, , z], a) => f.at([x, F - .04, z], [a, 0, 0], () => { f.block(t.drum(.3, .92), [-.02, .5, 0], [.3, 1.05, .24], { edge: .1, taper: [.42, .8], lean: [-.09, 0] }); f.ball(t.bright, [-.12, 1.1, 0], [.09, .1, .09], { round: 9 }) }), .5) }
    if (p) { f.around(8, .7, ([x, , z], a) => f.at([x, D * .36, z], [a, 0, 0], () => f.plate(steel, [0, 0, 0], [[-.04, -.5], [.24, -.6], [.14, .1], [.2, D * .5], [-.04, D * .4]], .045, { sharp: true })), .5) }
  }
  const A = D + t.pick(.44, .48, .54, .6, .62)
  t.part({ at: [0, D, 0], head: true }, g => {
    const h = A - D
    if (lv < 3) { g.both(() => { g.plate(t.timber(1.02), [0, 0, .17], [[-.46, .06], [.36, .06], [.4, .3], [.16, h + .06], [-.1, h + .06], [-.24, .3], [-.46, .22]], .07, { edge: .2 }); for (const x of [-.26, .28]) t.wheel(t.timber(.7), [x, .13, .26], .12, 4, .026) }); g.block(t.beamwood(.8), [-.05, .16, 0], [.62, .08, .3], { edge: .1 }) }
    else { g.turned(iron, [0, 0, 0], [[.5, 0], [.5, .06], [.44, .1], [0, .1]], { round: 18 }); if (lv > 3) g.hoop(t.trim, [0, .06, 0], .5, .026, { round: 20 }); g.both(() => { g.plate(lv < 5 ? t.timber(.95) : body, [0, .08, .24], [[-.4, 0], [.34, 0], [.26, .24], [.13, h + .06], [-.12, h + .06], [-.3, .22]], .08, { edge: .2 }); g.ball(t.trim, [0, h, .29], [.075, .075, .03], { round: 9 }) }); t.gear(t.trim, [-.2, .24, .33], .15, 9, .05) }
    if (lv === 3 || lv === 4) g.at([.34, h * .72, 0], [0, .16, 0], () => { const plate = lv === 3 ? t.timber(1.05) : bronze; for (const z of [-1, 1]) g.plate(plate, [0, 0, z * .29], [[-.19, -.42], [.19, -.42], [.19, .22], [z * .1 + .02, .4], [-.19, .3]], .055, { turn: FACING, edge: .3 }); g.studs(t.trim, [.04, -.3, -.44], [.04, .24, -.44], 4, .022); g.studs(t.trim, [.04, -.3, .44], [.04, .24, .44], 4, .022) })
    const back = lv < 3 ? .2 : .26
    if (t.is('gatling')) t.part({ at: [0, h + .04, 0], turn: [0, .14, 0], fire: u => ({ x: kick(u, -.02, -.16) }) }, b => {
      // Six barrels that run round once with every shot.
      b.turned(steel, [0, 0, 0], [[0, -.5], [.15, -.48], [.24, -.34], [.25, .02], [.2, .06]], { round: 16, turn: AHEAD }); b.hoop(t.trim, [-.16, 0, 0], .25, .024, { round: 16, turn: AHEAD }); b.block(iron, [-.18, .26, 0], [.3, .2, .16], { edge: .2 }); b.block(t.trim, [-.18, .38, 0], [.34, .05, .2], { edge: .2 })
      t.part({ at: [0, 0, 0], fire: u => ({ roll: PI * 2 * u * u * (3 - 2 * u) }) }, r => { for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2, y = Math.cos(a) * .135, z = Math.sin(a) * .135; r.turned(steel, [0, y, z], [[.05, -.02], [.046, .9], [.058, .92], [.058, 1.0], [.034, 1.0], [.03, .92]], { round: 8, turn: AHEAD }) } for (const x of [.34, .84]) r.turned(iron, [x, 0, 0], [[.21, 0], [.21, .06], [0, .06]], { round: 14, turn: AHEAD }) }); b.mark('muzzle', [1.06, .08, 0]).mark('muzzle2', [1.06, -.08, 0]).mark('smoke', [.3, .24, 0])
      b.both(() => b.plate(silver, [.2, .02, .3], [[-.4, -.16], [.3, -.1], [.62, .02], [.3, .2], [-.4, .26]], .035, { sharp: true })); b.rank(2, () => { b.hoop(w.gold, [.6, 0, 0], .19, .024, { round: 14, turn: AHEAD }); b.both(() => b.blade(w.gold, [.1, .2, .3], [-.5, .46, .44], .07, .4)) }); b.rank(3, () => { b.blade(w.gold, [.1, .4, 0], [-.42, .84, 0], .08, .4); b.both(() => b.blade(w.gold, [.05, .36, .05], [-.42, .68, .2], .06, .4)) })
    })
    else if (t.is('cluster')) t.part({ at: [0, h + .06, 0], turn: [0, .2, 0], fire: u => ({ x: kick(u, -.03, -.3), size: 1 + (swell(u, .05) - 1) }) }, b => {
      // A bombard whose mouth is a dragon's.
      b.turned(bronze, [0, 0, 0], [[0, -.62], [.12, -.6], [.14, -.5], [.27, -.44], [.33, -.3], [.33, .02], [.28, .26], [.27, .56]], { round: 18, turn: AHEAD }); for (const x of [-.34, -.02, .3]) b.hoop(t.bright, [x, 0, 0], x < 0 ? .335 : .29, .032, { round: 18, turn: AHEAD }); b.rod(bronze, [0, 0, -.4], .09, .09, .8, { round: 9, turn: [0, 0, PI / 2] })
      b.loft(bronze, [.5, 0, 0], [[0, .13, .16, .25], [.22, .19, .13, .23], [.46, .2, .1, .17], [.58, .19, .07, .12]], { round: 14 }); b.loft(bronze, [.5, 0, 0], [[0, -.16, .1, .22], [.24, -.21, .07, .19], [.46, -.22, .05, .13]], { round: 12 }); b.turned(w.ember(0xe06a24), [.52, 0, 0], [[.19, 0], [.17, .12], [0, .14]], { round: 12, turn: AHEAD })
      b.both(() => { b.horn(t.bright, [[.56, .28, .14], [.3, .44, .24], [.02, .58, .26]], .06); b.ball(t.light, [.78, .3, .15], [.05, .04, .03], { round: 8 }); b.block(bronze, [.76, .34, .15], [.2, .05, .08], { edge: .3, turn: [0, -.25, 0] }); for (let k = 0; k < (b.far > 1 ? 0 : 4); k++) { b.horn(w.ivory, [[.62 + k * .13, .1, .18 - k * .022], [.64 + k * .13, -.02, .17 - k * .022]], .026, { round: 5 }); b.horn(w.ivory, [[.6 + k * .11, -.15, .17 - k * .02], [.62 + k * .11, -.05, .16 - k * .02]], .022, { round: 5 }) } for (let k = 0; k < 3; k++) b.blade(t.bright, [.5, .0 - k * .1, .24], [.18, .1 - k * .16, .46], .07, .4) })
      b.mark('muzzle', [1.1, 0, 0]).mark('smoke', [-.3, .36, 0]); b.rank(2, () => { for (let k = 0; k < 4; k++) b.blade(w.gold, [.34 - k * .2, .3, 0], [.14 - k * .22, .54 - k * .03, 0], .06, .4) }); b.rank(3, () => { b.both(() => b.sheet(w.gold, [[[.1, .28, .2], [-.1, .2, .26], [-.3, .12, .28]], [[-.02, .62, .5], [-.26, .42, .52], [-.46, .22, .5]], [[-.2, .86, .74], [-.42, .56, .7], [-.6, .3, .62]]], .02)) })
    })
    else if (t.is('siege')) {
      // One gun, longer than its tower is wide, on wheels as high as a man's chest.
      g.both(() => { t.wheel(t.timber(.75), [.02, .4, .46], .4, 8, .045); g.rod(t.bright, [.02, .4, .42], .1, .08, .16, { round: 9, turn: [0, 0, PI / 2] }); g.plate(w.dark, [0, .1, .27], [[-.86, -.02], [.3, .1], [.24, .4], [.1, h + .16], [-.12, h + .16], [-.3, .5], [-.86, .14]], .07, { edge: .2 }) }); g.block(iron, [-.84, .12, 0], [.16, .16, .62], { edge: .2 }); t.part({ at: [-.24, h * .62, .36], fire: u => ({ pitch: PI * 2 * u * u * (3 - 2 * u) }) }, () => t.gear(t.bright, [0, 0, 0], .19, 11, .05))
      t.part({ at: [0, h + .14, 0], turn: [0, .52, 0], fire: u => ({ x: kick(u, -.03, -.34), y: kick(u, -.02, -.19) }) }, b => {
        gun(b, bronze, t.bright, 2.2, .235, { mouth: 1.24, rings: 5 }); b.mark('muzzle', [1.52, 0, 0]).mark('smoke', [-.44, .3, 0]); b.turned(t.bright, [0, 0, 0], [[.235, -.5], [.25, -.46], [.25, -.4], [.235, -.36]], { round: 16, turn: AHEAD }); b.both(() => b.pipe(steel, [-.3, -.2, .1], .045, .04, .9, 7)); b.at([.0, .3, .12], () => { b.turned(t.bright, [0, 0, 0], [[.05, -.2], [.045, .1], [.065, .14], [.065, .22]], { round: 9, turn: AHEAD }) }); b.ball(t.bright, [.5, .2, 0], [.13, .06, .07], { round: 9 }); b.both(() => b.sheet(t.bright, [[[.52, .22, .03], [.36, .22, .04]], [[.46, .36, .16], [.26, .32, .16]], [[.3, .46, .34], [.12, .38, .32]]], .02))
        b.rank(2, () => { for (const x of [1.0, 1.16]) b.hoop(w.gold, [x, 0, 0], .245, .036, { round: 16, turn: AHEAD }) }); b.rank(3, () => b.at([1.32, 0, 0], AHEAD, () => b.around(8, .27, ([x, , z]) => b.blade(w.gold, [x, 0, z], [x * 1.6, -.2, z * 1.6], .06, .3))))
      })
    } else t.part({ at: [0, h, 0], turn: [0, t.pick(.2, .2, .22, .2, 0), 0], fire: u => ({ x: kick(u, -.02, -back), y: kick(u, 0, -back * .2) }) }, b => { const long = t.pick(1.0, 1.16, 1.32, 1.5, 1), r = t.pick(.15, .165, .18, .2, .2); gun(b, body, lv > 1 ? t.trim : w.dark, long, r, { rings: lv > 3 ? 4 : 3 }); b.mark('muzzle', [long * .72, 0, 0]).mark('smoke', [-long * .24, r * 1.2, 0]); if (lv === 4) { b.ball(t.trim, [long * .1, r * 1.05, 0], [.1, .05, .05], { round: 8 }); b.both(() => b.bent(t.trim, [[long * .02, r, .03], [long * .1, r * 1.7, .06], [long * .18, r, .03]], .02, { round: 5 })) } })
  })
  t.man(RAMMER, lv < 3 ? [-.3, D, .5] : [-.12, D, -.7], 'work', { rides: true, yaw: lv < 3 ? -.5 : .5 }); if (lv > 2) t.man(GUNNER, [-.46, D, .52], 'load', { rides: true, yaw: -.6 }); if (lv > 4) t.man(RAMMER, [.1, D, .74], 'work', { rides: true, yaw: -.5 })
  t.crest(['horns', 'ice'], .8, [-.86, lv < 3 ? D : D + .1, lv < 3 ? 0 : 0]); f.mark('top', [-.86, t.h, 0])
  return { waist: A, aims: true, tilt: .35, round: 6, windup: .45 }
})
