// Linlan, the Windwalker Ranger: a hood like a leaf, a chestnut plait, a long bow and a falcon of her own.
import { biped, type Build, CHEST, type Clip, HAND_R, HEAD, HIPS, OFF, PROP, SHIN, spun, STRIKE, track, turn } from '../moves'
import { cloth, feather, fur, gem, ice, lamp, leather, metal, plain, type Point2, pole, polished, skin, type Smith, type Vec } from '../wear'
import type { Skin } from '../kin'
import { crest, type Dress, dressed, mantle } from './dress'
import { axes, lock, Loom, pin, sail, skirt, solids, strand, tongues } from './loom'
import { after, blossom, burst, cut, falls, hero, leafy, lean, orbit, paced, plumes, rim, starry, vane, winged } from './regalia'

const B: Build = { carry: 'bow', gait: 'sneak', hip: .6, thigh: .29, shin: .27, ankle: .07, waist: .095, shoulder: [0, .28, .155], neck: [.01, .35, 0], arm: .2, fore: .215, feet: [.28, .26] }
const base = biped(B), S = solids(B), shot = base.clips.hit!
const upwards = (much: number, side = 0) => after(shot, (pose, t) => lean(pose, base, much * track(t, [[0, [0]], [.2, [1], 'o'], [.66, [1]], [1, [0]]])[0], side * track(t, [[0, [0]], [.2, [1], 'o'], [.66, [1]], [1, [0]]])[0]))
/** Down on one knee for a shot that goes through everything. */
const low = after(paced(shot, t => t < .3 ? t * 1.1 : t < STRIKE ? .33 + (t - .3) / (STRIKE - .3) * (STRIKE - .33) : t, 30), (pose, t) => { const k = track(t, [[0, [0]], [.22, [1], 'o'], [.7, [1]], [1, [0]]])[0]; return lean(pose, base, -.12 * k, .1 * k) })
/** At rest the bow leans away from her, so that it covers neither face nor hood. */
const carried = (clip: Clip, roll = -.5) => after(clip, pose => { pose.put(OFF, pose.spot(OFF, [0, 0, 0]), turn(-.35, -.3, roll)); return pose })
const loom = new Loom({ ...base, clips: { ...base.clips, idle: carried(base.clips.idle!), walk: carried(base.clips.walk!), run: carried(base.clips.run!, -.9), hit2: low, hit3: upwards(.42, -.25), cast: upwards(1.0) } })
const cape = loom.net({ on: CHEST, across: 6, down: 5, stiff: [.03, .003], way: [-1, 0, 0], over: [...S.body, ...S.legs, ...S.skirt, ...S.arms], off: .025, at: mantle({ long: .74, hem: .27, top: .31, back: .14 }) })
const coat = loom.net({ on: HIPS, across: 9, down: 3, ring: true, stiff: [.26, .08], over: S.legs, off: .012, at: skirt(.112, .2, .27) })
const plait = loom.net({ on: HEAD, across: 1, down: 4, stiff: [.12, .01], over: S.body, off: .05, drag: 2.8, at: lock([.07, .09, -.12], .4, [.05, 0, .015]) })
/** The string: one half from the upper tip of the bow to the fingers, one from the lower tip. */
const NOCK: Vec = [-.15, 0, 0], TIP = .5, string = loom.mover(2, true, (pose, first, t, clip) => {
  const hand = pose.spot(HAND_R, [0, -B.fore!, 0]), [q0, q1, q2, q3] = pose.turned(OFF), o = pose.spot(OFF, [0, 0, 0]), [x, y, z] = spun([-q0, -q1, -q2, q3], [hand[0] - o[0], hand[1] - o[1], hand[2] - o[2]]), held = !falls(clip) && x < NOCK[0] && x > -.7 && Math.abs(y) < .14 && Math.abs(z) < .14
  const hum = clip === 'hit' || clip === 'hit2' || clip === 'hit3' || clip === 'cast' ? burst(t, STRIKE, 0, .16) * Math.sin(t * 210) * .025 : 0, nock = pose.spot(OFF, held ? [x + .02, y, z] : [NOCK[0] + hum, 0, 0])
  for (const k of [0, 1]) { const tip = pose.spot(OFF, [NOCK[0], k ? -TIP : TIP, 0]), d: Vec = [tip[0] - nock[0], tip[1] - nock[1], tip[2] - nock[2]], l = Math.hypot(...d) || 1, up: Vec = [d[0] / l, d[1] / l, d[2] / l], side = pose.spot(OFF, [NOCK[0], k ? -TIP : TIP, 1]), s: Vec = [side[0] - tip[0], side[1] - tip[1], side[2] - tip[2]], n: Vec = [up[1] * s[2] - up[2] * s[1], up[2] * s[0] - up[0] * s[2], up[0] * s[1] - up[1] * s[0]], m = Math.hypot(...n) || 1; pose.put(first + k, tip, axes([n[0] / m, n[1] / m, n[2] / m], up)); pose.s[first + k] = l / TIP }
})
/** The falcon sits behind her shoulder and opens its wings whenever something happens. */
const PERCH: Vec = [-.1, .385, .205], bird = loom.mover(1, true, (pose, first, t, clip) => { const k = clip === 'idle' ? Math.sin(t * Math.PI * 4) * .06 : 0, up = clip === 'cast' ? burst(t, .4, .3, .5) * .12 : clip === 'cheer' || clip === 'air' ? .05 + .05 * Math.sin(t * Math.PI * 2) : 0; pose.hang(first, CHEST, [PERCH[0], PERCH[1] + up, PERCH[2]], turn(.25 + k * 2, .1 + k)); if (falls(clip)) pose.s[first] = Math.max(.001, 1 - t * 2) })
const flight = loom.mover(4, true, winged([-.01, .055, .03], .11, { on: bird, much: 1.1 })), leaves = loom.mover(1, false, orbit(HIPS, [0, .3, 0], 6, { upright: true, bob: .05 }))
const rig = loom.rig()

const RANGER: Dress = { main: 0x5c7a68, low: 0x3b5549, edge: 0xcda552, light: 0xd4f0d0, v: -1 }
const falcon = (f: Smith) => {
  const back = feather(0x5d5348, 0x7a6d5e), chest = feather(0xd9cdb6), beak = plain(0x3a3330)
  f.on(bird).ball(back, [-.01, .045, 0], [.05, .062, .042], { round: 9, turn: [0, .7, 0] }).ball(chest, [.014, .04, 0], [.036, .05, .034], { round: 8, turn: [0, .5, 0] }).ball(back, [.035, .112, 0], [.034, .032, .03], { round: 8 }).horn(beak, [[.062, .115, 0], [.085, .11, 0], [.09, .095, 0]], .011, { round: 5 }).blade(back, [-.04, .01, 0], [-.15, -.045, 0], .035, .6)
  f.fine(() => { for (const s of [-1, 1]) { f.ball(plain(0xe0b040), [.052, .122, .02 * s], [.007, .008, .006], { round: 5 }); f.horn(plain(0xd0a040), [[.01, .0, .015 * s], [.03, -.02, .018 * s]], .008, { round: 4 }) } })
  for (const side of [0, 1]) { const s = side ? -1 : 1; f.on(flight + side * 2); plumes(f, back, 4, k => [.01, 0, s * (.0 + k * .1)], k => [-.075 - k * .03, -.012, s * (.02 + k * .12)], .02); f.on(flight + side * 2 + 1); plumes(f, back, 5, k => [.008 - k * .01, 0, s * k * .03], k => [-.1 + k * .075, 0, s * (.03 + k * .14)], .018) }
}
/** What a dress makes of the bow: `s` is the upper or the lower limb. The tips stay where the string is tied. */
const FORMS: readonly (readonly Point2[])[] = [
  [[.03, .05], [.075, .1], [.05, .15], [.095, .2], [.045, .25], [.07, .33], [.005, .345], [.01, .43], [-.06, .43], [-.158, .51], [-.075, .36], [-.01, .2]],
  [[.03, .05], [.08, .15], [.055, .3], [-.03, .45], [-.158, .52], [-.06, .34], [-.005, .18]],
  [[.035, .03], [.1, .16], [.075, .33], [-.02, .47], [-.158, .52], [-.055, .39], [-.0, .27], [.0, .13]],
  [[.02, .08], [.05, .16], [.02, .26], [-.05, .4], [-.158, .51], [-.075, .36], [-.01, .2]],
  [[.02, .07], [.045, .2], [.0, .36], [-.03, .56], [-.07, .47], [-.13, .64], [-.158, .5], [-.06, .34], [-.01, .2]],
  [[.03, .05], [.115, .09], [.055, .15], [.12, .22], [.035, .26], [.075, .37], [-.03, .37], [-.03, .49], [-.158, .52], [-.075, .35], [-.01, .18]],
]
const formed = (f: Smith, d: Required<Dress>, s: number) => {
  const trim = polished(d.edge), look = d.v === 1 ? ice(d.main, 0xdcecf2) : d.v === 5 ? polished(0x4a4658, 0x2a2836) : d.v === 3 ? pole(0x6b5236, 0x8a7048) : metal(d.main, d.pale)
  f.plate(look, [0, 0, 0], FORMS[d.v].map(([x, y]): Point2 => [x, y * s]), .018, { sharp: true, edge: .3 })
  if (d.v === 2) f.both(() => cut(f, lamp(d.light), [.06, .24 * s, .008], starry(4, .034, .3), .008, { turn: [Math.PI / 2, 0, 0], behind: 0 }))
  if (d.v === 3) for (const [x, y, a] of [[.04, .16, .5], [.03, .27, -.5], [-.03, .38, .5]] as const) cut(f, cloth(a > 0 ? d.main : d.pale), [x, y * s, 0], leafy(.12, .032, .02), .014, { turn: [a, s > 0 ? -.5 : Math.PI + .5, 0] })
  if (d.v === 4) for (const [y, r] of [[.17, .042], [.3, .032]] as const) f.both(() => blossom(f, cloth(0xe6d2ca), trim, [.03 - y * .1, y * s, .01], r, [Math.PI / 2, 0, 0]))
}
export const ranger = (worn?: Skin) => {
  const d = dressed(RANGER, worn), own = d.v < 0, gold = polished(d.edge), green = cloth(d.low, d.main), dim = cloth(d.low), hide = leather(0x5c3f2b), strapped = leather(0x7a553a), linen = cloth(0xe4d9c2), locks = fur(0x5a3626, 0x8e5a3a), glow = lamp(d.light), stone = gem(d.light), flesh = skin(0xf1c6a4), steel = metal(0xb4bcc4), white = feather(0xe8e0cc, 0xf6f0e0)
  return hero('ranger' + d.v, B, rig, t => {
    t.trunk(linen, { chest: .112, waist: .084, hips: .104, low: hide }).limbs(linen, leather(0x4d3a2e), { hand: strapped, fore: linen, r: .042, q: .064 }).face(flesh, { eye: 0x4f7f64, hair: 0x6a4028, stern: .05 })
    // A laced bodice, a belt with pouches, a quiver strap.
    t.on(CHEST, f => { f.turned(hide, [0, 0, 0], [[.092, -.02], [.09, .03], [.106, .1], [.12, .15], [.112, .19]], { round: 14, wide: 1.26, crease: 2 }); rim(f, gold, [0, .188, 0], .112, .008, { round: 13, wide: 1.26 }); f.fine(() => { for (let k = 0; k < 4; k++) f.bent(linen, [[.112 + k * .006, .02 + k * .042, -.02], [.118 + k * .006, .04 + k * .042, .02]], .0045, { round: 4 }) }); f.bent(strapped, [[.075, .3, -.11], [.13, .19, -.02], [.115, .08, .09], [-.02, .02, .125]], [.016, .018, .018, .014], { round: 5, flat: .45 }); f.ball(gold, [.133, .17, .0], [.012, .02, .02], { round: 7 }) })
    t.on(HIPS, f => { sail(f, green, coat, { folds: 4, deep: .008, across: 28, down: 5, hem: tongues(7, .3, true), rim: cloth(d.edge), wide: .09 }); f.turned(strapped, [0, .015, 0], [[.112, 0], [.12, .006], [.12, .04], [.112, .046]], { round: 13, wide: 1.24 }); cut(f, gold, [.12, .037, 0], leafy(.045, .02, .02), .016); f.middle(() => { f.block(strapped, [.02, -.015, .15], [.075, .08, .045], { edge: .3 }); f.block(hide, [.022, .012, .156], [.08, .035, .05], { edge: .3 }) }); f.at([.03, .0, -.155], [.2, -1.15, 0], () => { f.pipe(hide, [0, 0, 0], .02, .012, .2, 7); f.pipe(gold, [-.03, 0, 0], .024, .022, .035, 7); f.pipe(pole(0x4a3020), [-.12, 0, 0], .012, .012, .09, 6) }) })
    t.shoes(hide, gold, { r: .058, tall: .98, cuff: 1.3, toe: strapped }).pair(SHIN, f => f.fine(() => { for (let k = 0; k < 3; k++) rim(f, strapped, [0, -.07 - k * .055, 0], .064 - k * .004, .007, { round: 8 }) }))
    // Bracers and a shoulder of leaves.
    t.pair([4, 6], f => { f.turned(hide, [0, 0, 0], [[.038, -.185], [.043, -.12], [.053, -.045], [.048, -.04]], { round: 10 }); f.fine(() => { rim(f, gold, [0, -.05, 0], .052, .007, { round: 9 }); rim(f, gold, [0, -.18, 0], .039, .007, { round: 9 }) }) })
    t.pair([3, 5], f => { for (let k = 0; k < 3; k++) f.at([0, .03 - k * .035, .02 + k * .012], [0, 0, .5 + k * .16], () => f.ball(k % 2 ? strapped : hide, [0, 0, 0], [.074 - k * .004, .05, .08], { round: 9, from: .5 })) })
    t.rank(1, () => t.perch(f => { for (let k = 0; k < 4; k++) { const a = (k - 1.5) * .62; f.at([Math.sin(a) * -.05, .045 - Math.abs(k - 1.5) * .012, .05], [-Math.PI / 2 + a, 1.15, 0], () => { cut(f, k % 2 ? cloth(d.pale) : gold, [0, 0, 0], leafy(.24, .058, .03), .016); f.fine(() => f.plate(k % 2 ? gold : cloth(d.low), [.014, .01, 0], [[-.004, 0], [.004, 0], [.001, .19], [-.001, .19]], .006, { turn: [Math.PI / 2, 0, 0] })) }) } cut(f, stone, [.0, .075, .06], leafy(.05, .024, .03), .02, { turn: [Math.PI / 2, 1.1, 0] }) }))
    // Hood, mantle and cloak.
    t.cowl(green, gold, { lining: dim, peak: .17 }).shawl(green, gold, { r: .19, high: .36, low: .235, leaves: 9, long: .075 }).on(HEAD, f => { f.fine(() => { for (const s of [-1, 1]) f.bent(gold, [[.07, .33, .09 * s], [-.02, .355, .1 * s], [-.12, .32, .085 * s]], .006, { round: 4 }) }); cut(f, gold, [.128, .345, 0], leafy(.07, .026, .02), .018, { turn: [0, .5, 0] }) })
    t.on(CHEST, f => { sail(f, green, cape, { folds: 5, deep: .02, lining: dim, across: 20, down: 9, hem: tongues(5, .16), rim: cloth(d.edge), wide: .05 }); cut(f, gold, [.09, .335, 0], leafy(.07, .03, .035), .02, { turn: [0, .3, 0] }); f.ball(stone, [.108, .34, 0], [.01, .013, .013], { round: 6 }) })
    t.locks(locks, [[[.07, .31, .06], [.15, .26, .09], [.148, .17, .118], [.115, .08, .125]], [[.1, .325, .02], [.162, .27, .045], [.158, .215, .08]]], .03).crop(locks, { from: .55 })
    t.on(HEAD, f => { strand(f, locks, plait, 0, .03, { flat: .8, parts: 8, tip: .5 }); f.middle(() => { for (let k = 1; k < 7; k++) pin(f, plait, 0, k / 7.4, () => { for (const s of [-1, 1]) f.ball(locks, [-.004, .011 * s, .012 * s], [.023, .028, .02], { round: 5, turn: [0, 0, .5 * s] }) }, 0) }); pin(f, plait, 0, .92, () => { rim(f, gold, [-.01, 0, 0], .02, .01, { round: 7 }); f.blade(own ? white : cloth(d.pale), [0, 0, 0], [.01, -.09, .02], .018, .5) }, 0) })
    // Quiver on the back.
    t.on(CHEST, f => f.at([-.17, .12, -.05], [0, 0, -.42], () => { f.turned(hide, [0, -.13, 0], [[0, 0], [.034, .004], [.044, .06], [.052, .3], [.046, .305]], { round: 9 }); rim(f, gold, [0, .165, 0], .052, .01, { round: 9 }); rim(f, gold, [0, -.05, 0], .046, .008, { round: 9 }); f.middle(() => { for (let k = 0; k < 5; k++) { const a = k * 2.4, x = Math.cos(a) * .024, z = Math.sin(a) * .024; f.rod(pole(0xb08c5c), [x, .1, z], .005, .005, .16, { round: 4 }); f.blade(k % 2 ? white : cloth(d.edge), [x, .2, z], [x * 1.3, .29, z * 1.3], .016, .5) } }) }))
    // The bow with its carved limbs, and an arrow.
    t.on(OFF, f => {
      f.mark('muzzle', [.16, 0, 0]); const wood = own ? pole(0x7a4c2a, 0x99683a) : pole(d.main, d.edge)
      for (const s of [-1, 1]) { f.bent(wood, [[0, 0, 0], [.022, .09 * s, 0], [.012, .2 * s, 0], [-.05, .33 * s, 0], [-.13, .44 * s, 0], [-.158, .51 * s, 0], [-.13, .575 * s, 0]], [.02, .021, .019, .016, .012, .01, .005], { round: 7, flat: .72 }); f.bent(gold, [[-.125, .43 * s, 0], [-.158, .505 * s, 0], [-.125, .59 * s, 0]], [.012, .0145, .004], { round: 6 }); rim(f, gold, [.02, .1 * s, 0], .02, .008, { round: 8 }) }
      if (d.v >= 0) for (const s of [-1, 1]) formed(f, d, s)
      f.turned(hide, [.004, -.06, 0], [[.021, 0], [.025, .06], [.021, .12]], { round: 8 })
      t.rank(1, () => { for (const s of [-1, 1]) { f.plate(own ? cloth(d.pale) : gold, [0, 0, 0], [[.03, .1 * s], [.1, .2 * s], [.05, .3 * s], [.02, .25 * s]], .014, { edge: .3 }); f.plate(gold, [0, 0, 0], [[-.03, .3 * s], [.05, .4 * s], [-.02, .47 * s], [-.08, .4 * s]], .013, { edge: .3 }) } })
      t.rank(3, () => { for (const s of [-1, 1]) { f.bent(glow, [[.034, .05 * s, 0], [.04, .15 * s, 0], [.0, .29 * s, 0], [-.09, .42 * s, 0]], .0055, { round: 4 }); f.blade(glow, [-.13, .56 * s, 0], [-.02, .72 * s, 0], .022, .4) } cut(f, glow, [.045, 0, 0], leafy(.075, .025, .06), .018) })
    }).on(PROP, f => { f.pipe(pole(0xc0a070), [-.02, 0, 0], .0065, .0065, .6, 5); f.plate(steel, [.58, 0, 0], [[0, -.02], [.075, 0], [0, .02], [.012, 0]], .014, { sharp: true }); f.both(() => f.plate(white, [0, 0, 0], [[.0, .006], [.02, .026], [.1, .026], [.12, .006]], .004)); t.rank(3, () => f.gem(glow, [.6, 0, 0], .016, .12, { sides: 5, turn: [0, -Math.PI / 2, 0] })) })
    for (const k of [0, 1]) t.on(string + k, f => { f.rod(own ? plain(0xece4d0) : lamp(d.light), [0, -TIP, 0], .0042, .0042, TIP, { round: 4 }); t.rank(3, () => f.rod(glow, [0, -TIP, 0], .0062, .0062, TIP, { round: 4 })) })
    if (!own) crest(t, d, { r: .19, y: .29, back: -.2, high: .27 })
    // Feathers over the cloak and the falcon.
    t.rank(2, () => { t.on(CHEST, f => { for (let row = 2; row >= 0; row--) for (let k = 0; k < 7 - (row & 1); k++) { const n = 7 - (row & 1), u = n < 2 ? 0 : (-1 + 2 * k / (n - 1)) * .84; pin(f, cape, u, .16 + row * .16, () => { vane(f, cloth(own ? [0x54806a, 0x93ab94, 0xd6d3bd][row] : [d.low, d.main, d.pale][row]), [0, .03, 0], [.02, -.18 - row * .02, u * .03], .062, [1, 0, 0]); f.fine(() => f.blade(own ? cloth(d.edge) : glow, [.02, -.1, 0], [.03, -.17 - row * .02, u * .03], .012, .5)) }, .014) } }); t.on(bird, falcon) })
    // Wings of leaves at the hood, and leaves in the wind around her.
    t.rank(3, () => {
      t.on(HEAD, f => f.both(() => { for (let k = 0; k < 3; k++) f.at([.02 - k * .035, .3 - k * .035, .15], [-.5 - k * .22, 0, .35 + k * .42], () => { cut(f, k === 1 ? gold : own ? cloth(0x4f8a70, 0x86b894) : cloth(d.main, d.pale), [0, 0, 0], leafy(.4 - k * .08, .075 - k * .012, .02), .02); f.plate(gold, [.018, .02, 0], [[-.005, 0], [.005, 0], [.001, .3 - k * .07], [-.001, .3 - k * .07]], .006, { turn: [Math.PI / 2, 0, 0] }) }) }))
      t.on(leaves, f => f.around(6, .48, ([x, , z], a, k) => cut(f, k % 2 ? glow : gold, [x, k % 2 ? .1 : -.04, z], leafy(.09, .026, .02), .012, { turn: [a + .6, .4, .9] })))
    })
  })
}
