// Vesper, the Shadow Commander: a hood with nothing in it but two eyes, rags that hang in the air, a scythe, and a stone in which
// something is locked up.
import { biped, type Build, CHEST, HAND, HEAD, HIPS, PROP, STRIKE, turn } from '../moves'
import { cloth, gem, ghost, lamp, leather, metal, plain, polished, type Smith, type Vec } from '../wear'
import type { Skin } from '../kin'
import { crest, type Dress, dressed, mantle } from './dress'
import { gown, Loom, pin, sail, skirt, solids, tongues } from './loom'
import { burst, cut, falls, halo, hero, orbit, rim, shard, starry, winged } from './regalia'

const B: Build = { carry: 'great', gait: 'glide', hip: .62, thigh: .29, shin: .27, ankle: .07, waist: .1, shoulder: [0, .3, .17], neck: [.04, .355, 0], arm: .215, fore: .23, hunch: .08 }
const base = biped(B), S = solids(B), caster = biped({ ...B, carry: 'staff' })
/** The air around him always rises a little. */
const wind = (t: number): Vec => [-.55 + .3 * Math.sin(t * Math.PI * 2), .5, .5 * Math.sin(t * Math.PI * 2 + 1)]
const loom = new Loom({ ...base, clips: { ...base.clips, cast: caster.clips.cast! } }, { idle: wind, guard: wind, channel: wind, walk: t => [-1.3, .4, .4 * Math.sin(t * Math.PI * 2)] })
const robe = loom.net({ on: HIPS, across: 12, down: 5, ring: true, stiff: [.12, .01], over: S.legs, off: .03, drag: 3.2, at: skirt(.122, .25, .72, { top: .03, wide: 1.1, back: .1 }) })
const cape = loom.net({ on: CHEST, across: 6, down: 6, stiff: [.03, .002], way: [-1, 0, 0], over: [...S.body, ...S.legs, ...gown(.122, .25, .72, { top: .03, wide: 1.1, back: .1 })], off: .05, drag: 3.4, at: mantle({ long: .98, hem: .36, top: .32, back: .15 }) })
const sleeve = (hand: number) => loom.net({ on: hand, across: 6, down: 3, ring: true, stiff: [.12, .02], drag: 3, at: (u, v) => { const a = u * Math.PI * 2, r = .05 + .07 * v; return [Math.cos(a) * r - .03 * v, -.04 - .2 * v, Math.sin(a) * r] } })
const sleeves = HAND.map(sleeve)
/** The stone hangs before his chest and rises when he calls. */
const soul = loom.mover(1, true, (pose, first, t, clip) => { const k = clip === 'cast' ? burst(t, STRIKE, .4, .5) : clip === 'channel' ? 1 : 0; pose.hang(first, CHEST, [.27 + k * .05, .06 + .02 * Math.sin(t * Math.PI * 2) + k * .34, -.2 + k * .06], turn(t * Math.PI * 2)); pose.s[first] = falls(clip) ? Math.max(.001, 1 - t * 1.6) : 1 + k * .7 })
const wings = loom.mover(4, true, winged([-.18, .28, .05], .3, { rest: .3 })), wisps = loom.mover(1, false, orbit(HIPS, [0, .4, 0], 3, { upright: true, bob: .06 })), star = loom.mover(1, true, (pose, first, t, clip) => { pose.hang(first, HEAD, [-.02, .56 + .015 * Math.sin(t * Math.PI * 2), 0], turn(t * Math.PI * 2 / 4 * 2)); if (falls(clip)) pose.s[first] = Math.max(.001, 1 - t * 2) })
const rig = loom.rig()

const SHADOWLORD: Dress = { main: 0x6a5b86, low: 0x40365a, edge: 0xaeb4c6, light: 0xd0b2ff, v: -1 }
export const shadowlord = (worn?: Skin) => {
  const d = dressed(SHADOWLORD, worn), silver = polished(d.edge), violet = cloth(d.low, d.main), night = cloth(0x2b2538, 0x40384f), black = plain(0x100d16), hem = cloth(d.v < 0 ? 0x8d7ab0 : d.edge), glow = lamp(d.light), stone = gem(d.v < 0 ? 0xa07be0 : d.light), steel = metal(0x7e8294, 0xb4b8c8), hide = leather(0x2f2938), spook = ghost(d.light), web = leather(0x352c4a, 0x5c4c7c)
  const rags = { folds: 6, deep: .018, across: 32, down: 8 }
  return hero('shadowlord' + d.v, B, rig, t => {
    t.trunk(night, { chest: .122, waist: .092, hips: .108, neck: black }).limbs(night, night, { r: .043, q: .06, hand: steel, fore: hide })
    // A face of darkness.
    t.on(HEAD, f => { f.ball(black, [.0, .178, 0], [.142, .155, .138], { round: 12 }); f.both(() => { f.bent(glow, [[.128, .182, .024], [.134, .19, .05], [.116, .205, .082]], [.008, .0165, .005], { round: 6, flat: .75 }) }) })
    // Breast armour, a silver chain, a belt with a stone.
    t.on(CHEST, f => { f.both(() => { cut(f, steel, [.105, .19, .06], [[-.052, .06], [.05, .07], [.062, -.01], [.03, -.09], [-.045, -.11]], .03, { behind: 0, turn: [.35, 0, 0] }); f.bent(silver, [[.142, .265, .012], [.145, .2, .02], [.12, .08, .03]], .008, { round: 5 }) }); cut(f, silver, [.13, .13, 0], shard(.13, .038, .7), .026); f.ball(stone, [.156, .14, 0], [.013, .024, .017], { round: 7 }); f.fine(() => f.both(() => { for (let k = 0; k < 3; k++) f.bent(silver, [[.115, .07 - k * .035, .02], [.108, .06 - k * .035, .075], [.06, .05 - k * .035, .11]], .0055, { round: 4 }) })) })
    t.on(HIPS, f => {
      sail(f, violet, robe, { ...rags, lining: night, hem: tongues(9, .2, true, .16) }); for (const u of [-.052, .034]) sail(f, hem, robe, { ...rags, across: 1, left: u, right: u + .018, lift: .006, to: .8 }); sail(f, night, robe, { ...rags, across: 2, left: -.034, right: .034, lift: .008, to: .86 })
      f.middle(() => { for (let k = 0; k < 3; k++) pin(f, robe, 0, .2 + k * .19, () => cut(f, silver, [0, 0, 0], shard(.05 - k * .006, .022, .8), .012, { behind: 0 }), .016) }); f.turned(hide, [0, .0, 0], [[.12, 0], [.131, .01], [.131, .05], [.118, .06]], { round: 13, wide: 1.18 }); cut(f, silver, [.132, .03, 0], shard(.07, .05, .8), .024); f.ball(stone, [.156, .032, 0], [.012, .018, .018], { round: 7 })
    })
    HAND.forEach((hand, k) => t.on(hand, f => { sail(f, violet, sleeves[k], { folds: 0, deep: 0, across: 14, down: 4, lining: night, hem: tongues(5, .3, true) }); f.turned(silver, [0, 0, 0], [[.036, -.2], [.046, -.13], [.056, -.06], [.05, -.05]], { round: 9 }); f.fine(() => { for (let i = 0; i < 4; i++) f.horn(steel, [[.045, -.235, -.03 + i * .02], [.06, -.265, -.032 + i * .021], [.035, -.29, -.03 + i * .02]], .011, { round: 5 }) }) }))
    // Hood, brow piece, a mantle of thorns, the torn cloak.
    t.cowl(violet, hem, { lining: black, peak: .2, open: .008, deep: .02 }).shawl(violet, hem, { r: .185, high: .37, low: .24, leaves: 11, long: .1 }).on(HEAD, f => { cut(f, silver, [.158, .327, 0], [[0, .09], [.032, .02], [.085, .035], [.045, -.022], [0, -.07], [-.045, -.022], [-.085, .035], [-.032, .02]], .03, { turn: [0, .35, 0] }); f.ball(stone, [.19, .337, 0], [.013, .02, .016], { round: 7 }) })
    t.on(CHEST, f => { sail(f, night, cape, { folds: 5, deep: .024, across: 20, down: 9, lining: violet, hem: tongues(6, .16, false, .16) }); f.both(() => f.middle(() => { for (let k = 0; k < 4; k++) f.horn(hide, [[-.04 - k * .035, .3, .15 - k * .02], [-.07 - k * .045, .39 + k * .012, .2 - k * .02], [-.13 - k * .05, .43 + k * .02, .21 - k * .03]], .026, { round: 5 }) })) })
    t.pair([3, 5], f => f.at([0, .012, .01], [0, 0, .3], () => { f.ball(steel, [0, 0, 0], [.08, .068, .08], { round: 10, from: .48 }); rim(f, silver, [0, -.006, 0], .08, .009, { round: 10 }) }))
    // The scythe.
    t.on(PROP, f => {
      f.mark('base', [.62, -.1, 0]).mark('tip', [.42, -.5, 0]).mark('glow', [.66, 0, 0]); f.bent(metal(0x39323f, 0x5a5164), [[-.5, .02, 0], [-.2, -.012, 0], [.2, .014, 0], [.7, 0, 0]], [.017, .019, .018, .016], { round: 7 }); for (const x of [-.36, -.1, .22, .46]) f.at([x, .004, 0], [0, -Math.PI / 2, 0], () => rim(f, silver, [0, 0, 0], .019, .01, { round: 8, tall: 1.6 })); f.horn(silver, [[-.5, .02, 0], [-.58, .03, 0], [-.64, .0, 0]], .024, { round: 6 })
      const sweep = (s: number, look: ReturnType<typeof polished>, w: number, thick: number) => f.bent(look, [[.68, .02, 0], [.7, -.1 * s, 0], [.66, -.26 * s, 0], [.56, -.41 * s, 0], [.4, -.52 * s, 0]], [w * .7, w, w * .9, w * .6, .003], { round: 6, flat: thick, up: [0, 0, 1] })
      sweep(1, polished(0x7f6ca8, 0x8a7ab4), .062, .2); sweep(.97, glow, .022, .72); f.ball(silver, [.68, .01, 0], [.05, .05, .042], { round: 9 }); f.both(() => f.ball(stone, [.68, .01, .036], [.024, .024, .016], { round: 7 })); f.horn(silver, [[.68, .03, 0], [.71, .11, 0], [.66, .2, 0]], .032, { round: 6 }); f.at([.7, 0, 0], [0, -Math.PI / 2, 0], () => f.horn(silver, [[0, 0, 0], [0, .1, 0], [.01, .16, 0]], .024, { round: 6 }))
      t.rank(1, () => { sweep(1.24, polished(0x7f6ca8, 0x8a7ab4), .086, .15); f.horn(silver, [[.68, .03, 0], [.76, .13, 0], [.7, .27, 0]], .04, { round: 6 }) }); t.rank(3, () => { sweep(1.22, glow, .03, .7); for (let k = 0; k < 3; k++) f.horn(spook, [[.69 - k * .05, -.16 - k * .12, 0], [.77 - k * .06, -.2 - k * .14, 0], [.82 - k * .1, -.3 - k * .15, 0]], .034, { round: 5, flat: .5 }) })
    })
    t.on(soul, f => { f.gem(stone, [0, -.06, 0], .034, .13, { sides: 6, tip: .4, foot: .3 }); f.gem(glow, [0, -.035, 0], .02, .08, { sides: 5, tip: .4, foot: .3 }); halo(f, silver, [0, 0, 0], .06, .005, { round: 14, turn: [0, .3, .2] }) })
    if (d.v >= 0) crest(t, d, { r: .19, y: .3, head: false, back: -.22, high: .28, size: .85 })
    // Blades on the shoulders, wings in rags, horns under a dark star.
    t.rank(1, () => t.perch(f => { f.at([0, .05, .02], [0, 0, .3], () => { f.ball(steel, [0, -.02, .01], [.11, .07, .11], { round: 11, from: .5 }); rim(f, silver, [0, -.02, .01], .11, .011, { round: 11 }); for (let k = 0; k < 3; k++) f.at([.05 - k * .055, .03, .04], [Math.PI / 2 + .5 - k * .5, .55 + k * .1, 0], () => cut(f, k === 1 ? glow : silver, [0, 0, 0], shard(k === 1 ? .2 : .26, .04, .25), .024)) }) }))
    t.rank(2, () => { for (const k of [0, 1]) { const s = k ? -1 : 1, on = (list: readonly (readonly [Vec, Vec, Vec])[]) => (f: Smith) => { f.sheet(web, list.map(row => row.map(([x, y, z]): Vec => [x, y, z * s])), .006); for (const row of f.far > 1 ? list.slice(-1) : list) f.bent(silver, row.map(([x, y, z]): Vec => [x, y, z * s]), [.012, .009, .003], { round: 5 }) }; t.on(wings + k * 2, f => { f.bent(silver, [[0, 0, 0], [.01, .03, .15 * s], [0, 0, .3 * s]], [.022, .017, .016], { round: 6 }); on([[[0, 0, .02], [-.02, -.14, .02], [-.03, -.24, .03]], [[0, .025, .1], [-.03, -.26, .08], [-.05, -.56, .06]], [[0, .02, .19], [-.03, -.14, .18], [-.04, -.3, .17]], [[0, 0, .3], [-.03, -.3, .28], [-.05, -.62, .25]]])(f) }); t.on(wings + k * 2 + 1, f => { f.horn(silver, [[0, .0, 0], [.02, .09, .01 * s], [.0, .19, .04 * s]], .024, { round: 6 }); on([[[0, 0, 0], [-.03, -.3, -.02], [-.05, -.62, -.05]], [[0, 0, .02], [-.02, -.13, .08], [-.03, -.26, .13]], [[0, 0, .03], [-.02, -.24, .2], [-.04, -.48, .32]], [[0, .01, .04], [-.01, -.07, .19], [-.02, -.13, .3]], [[0, .02, .04], [0, .05, .28], [-.01, .02, .54]]])(f) }) } })
    t.rank(3, () => {
      t.on(HEAD, f => f.both(() => { f.horn(silver, [[.02, .3, .14], [-.02, .4, .25], [-.0, .55, .28], [.06, .68, .2]], .05, { round: 8 }); f.middle(() => { f.horn(silver, [[-.01, .4, .24], [-.07, .47, .33], [-.06, .55, .35]], .026, { round: 6 }); f.bent(glow, [[.045, .37, .215], [.03, .47, .255], [.045, .56, .255]], [.008, .008, .003], { round: 4 }) }) }))
      t.on(star, f => { for (const a of [0, Math.PI / 2]) cut(f, glow, [0, 0, 0], starry(4, .12, .24), .03, { turn: [a, 0, 0] }); f.ball(stone, [0, 0, 0], [.036, .036, .036], { round: 8 }) })
      t.on(wisps, f => f.around(3, .5, ([x, , z], a, k) => f.at([x, k * .1 - .05, z], [a - Math.PI / 2, 0, 0], () => { f.ball(spook, [0, 0, 0], [.066, .072, .06], { round: 9 }); f.block(spook, [.03, -.06, 0], [.055, .04, .055], { edge: .3 }); f.both(() => f.ball(glow, [.052, .006, .025], [.012, .016, .013], { round: 6 })); f.horn(spook, [[-.03, .0, 0], [-.13, .02, 0], [-.24, -.02, 0]], .05, { round: 6 }) })))
    })
  })
}
