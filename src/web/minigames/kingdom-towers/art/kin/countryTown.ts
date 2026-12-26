// The towns of the kingdom: houses in rows, towers, the cathedral, the town wall with its gates, and what stands in the streets.
import { band, barrel, bay, beams, beamwood, BLUE, box, chimney, crate, cut, dark, door, FIELD, faces, frame, hull, iron, logpile, matt, type Model, type Paint, panes, PI, PLANK, plain, plaster, quoins, ring, roof, RUST, several, shade, shadeOf, shingles, SLATE, slab, stick, type Smith, stones, TAU, TILE, stud, type Vec, wall, windows, wood, wrought } from './countryKit'

const flag = stones(FIELD, .3), foot = stones(0x857d6e, .34), light = plain(0xcfc4ad)
const leafgreen = wood(0x626a58), leafblue = wood(0x6b7278), leafred = wood(0x785449), leafbrown = wood(0x6b5644)
const tile = (c = TILE) => shingles(c, .15, true, shade(c, 1.14)), slate = (c = SLATE) => shingles(c, .16, true, shade(c, 1.12))
const trim = wood(0x665240), pale = plain(0xa89a82)

// ---- houses in a row: 2 metres of street, 1.8 deep, 3.2 high -------------------------------------------------------------------
/** Stone below, a framed storey that juts out, eaves to the street and one dormer. */
const jetty = (f: Smith) => {
  const d = 1.5, w = 1.84, lime = plaster(0xcbbfa6)
  faces(f, foot, hull(d - .12, w - .08, 0, 1.02, 0)); faces(f, beamwood, bay([.03, 1.0, 0], [d + .08, .09, w + .03])); faces(f, lime, hull(d, w, 1.09, 2.02, .86, 'z', [.05, 0]))
  roof(f, tile(), [.05, 2.02, 0], { long: w, wide: d, rise: .92, eave: .17, verge: .09, sag: .06, trim, seed: 2 })
  wall(f, 0, d, w, () => {
    beams(f, beamwood, [...frame([-.88, -.34, .3, .88], 1.09, 1.97, { rails: [1.34], braces: [[-.84, -.6], [.84, .56]] }), [-.02, 1.09, -.02, 1.34, .06]])
    windows(f, trim, [{ z: -.6, y: 1.62, w: .3, h: .36, flowers: 0xa8584a }, { z: -.02, y: 1.62, w: .34, h: .36 }, { z: .59, y: 1.62, w: .3, h: .36, flowers: 0xb98a4c }])
  }, [.05, 0])
  wall(f, 0, d - .12, w, () => { door(f, beamwood, leafgreen, .5, .32, .66, { low: .08, step: 2, stone: flag, light: true }); windows(f, trim, [{ z: -.38, y: .6, w: .5, h: .4, bars: 1 }], { lit: panes }); f.fine(() => faces(f, wood(PLANK), box([.02, .3, -.72], [.17, .36, -.04], 'xyzZY'))) })
  for (const k of [1, 3]) wall(f, k, d, w, () => { beams(f, beamwood, [[-.72, 1.12, -.72, 2.02], [.72, 1.12, .72, 2.02], [0, 1.12, 0, 2.7], [-.72, 1.5, .72, 1.5], [-.75, 2.0, .75, 2.0], [-.4, 2.05, -.36, 2.4], [.4, 2.05, .36, 2.4]]); windows(f, trim, [{ z: k === 1 ? .34 : -.34, y: 1.74, w: .22, h: .28 }]) }, [.05, 0])
  wall(f, 2, d - .1, w, () => { windows(f, trim, [{ z: .4, y: 1.6, w: .26, h: .32, shutters: leafgreen }, { z: -.4, y: .62, w: .24, h: .28 }]); if (!f.far) logpile(f, [.14, 0, .38], .5, 2) }, [.05, 0])
  chimney(f, stones(0x8a7a6c, .2), [-.28, 2.3, -.56], .86, [.24, .24], 2)
  f.middle(() => dormer(f, [.62, 2.2, .18], .46, .32, lime, tile(shade(TILE, .94))))
}
/** A small house on the slope of a roof, looking ahead. */
const dormer = (f: Smith, [x, y, z]: Vec, w: number, h: number, look: Paint, cover: Paint, deep = .6) => {
  faces(f, look, hull(deep, w, y, y + h, w * .42, 'x', [x - deep / 2, z]).slice(0, 1)); faces(f, look, hull(deep, w, y, y + h, 0, '', [x - deep / 2, z]).slice(2)); roof(f, cover, [x - deep / 2, y + h, z], { long: deep, wide: w, rise: w * .44, eave: .06, verge: .05, sag: 0, flare: 0, ridge: null, trim }, PI / 2)
  f.at([x, 0, z], () => windows(f, trim, [{ z: 0, y: y + h * .55, w: w * .48, h: h * .72 }]))
}
/** Gable to the street, tall and narrow, with a hoist under its beak and slates on top. */
const merchant = (f: Smith) => {
  const d = 1.6, w = 1.72, lime = plaster(0xb7a283)
  faces(f, foot, bay([0, 0, 0], [d + .06, .34, w + .06])); faces(f, lime, hull(d, w, .34, 1.98, 1.06, 'x')); faces(f, trim, [...bay([0, 1.02, 0], [d + .05, .07, w + .05]), ...bay([0, 1.88, 0], [d + .05, .07, w + .05])])
  roof(f, slate(), [0, 1.98, 0], { long: d, wide: w, rise: 1.12, eave: .13, verge: .13, sag: .05, flare: .1, trim, seed: 4 }, PI / 2)
  wall(f, 0, d, w, () => {
    door(f, trim, leafblue, -.42, .34, .72, { low: .1, step: 2, arch: true, stone: flag }); windows(f, pale, [{ z: .34, y: .66, w: .56, h: .42, flowers: 0xb06a50 }, { z: -.44, y: 1.48, w: .27, h: .46, shutters: leafblue }, { z: .44, y: 1.48, w: .27, h: .46, shutters: leafblue }, { z: 0, y: 2.36, w: .26, h: .36, arch: true }], { wide: .04 })
    f.middle(() => { faces(f, beamwood, box([0, 2.86, -.045], [.42, 2.94, .045])); f.fine(() => { f.bent(wrought, [[.36, 2.86, 0], [.36, 2.5, 0]], .008, { round: 3 }); crate(f, [.36, 2.3, 0], .17, .4) }) })
    f.fine(() => { f.bent(wrought, [[0, 1.12, -.02], [.3, 1.14, -.02]], .013, { round: 4 }); faces(f, wood(0x8a6a42), bay([.2, .88, -.02], [.24, .2, .025])); barrel(f, [.2, 0, .7], 1.05) })
  })
  wall(f, 1, d, w, () => { windows(f, pale, [{ z: .3, y: 1.46, w: .22, h: .34 }, { z: -.34, y: .7, w: .22, h: .3 }]) }); wall(f, 3, d, w, () => { windows(f, pale, [{ z: -.1, y: 1.46, w: .24, h: .34, shutters: leafblue }]) })
  wall(f, 2, d, w, () => { door(f, trim, leafbrown, .3, .28, .6, { stone: flag }); windows(f, pale, [{ z: -.36, y: 1.44, w: .24, h: .36 }, { z: .36, y: 1.44, w: .24, h: .36 }]) })
  chimney(f, stones(0x8a7364, .16), [-.42, 2.4, .44], .78, [.2, .26], 2)
}
/** Limewashed, hipped roof of tiles, and a window that leans out over the street on brackets. */
const bower = (f: Smith) => {
  const d = 1.58, w = 1.8, lime = plaster(0xb9ab95), cover = tile(RUST)
  faces(f, flag, bay([0, 0, 0], [d + .05, .2, w + .05])); faces(f, lime, hull(d, w, .2, 2.08, 0)); faces(f, light, [...[-1, 1].flatMap(s => bay([d / 2 - .05, .2, s * (w / 2 - .05)], [.14, 1.88, .14], 'xzZ')), ...bay([0, 1.87, 0], [d + .1, .09, w + .1])])
  roof(f, cover, [0, 2.06, 0], { long: w, wide: d, rise: .94, eave: .15, verge: .15, sag: .045, hip: .62, seed: 6 })
  wall(f, 0, d, w, () => {
    door(f, light, leafred, .46, .34, .7, { low: .12, step: 2, stone: flag, light: true }); windows(f, light, [{ z: -.4, y: .7, w: .32, h: .42, shutters: leafred }, { z: .5, y: 1.55, w: .28, h: .4, shutters: leafred, flowers: 0xb8894a }])
    // The oriel.
    f.middle(() => { faces(f, beamwood, [[[.02, .92, -.16], [.02, .92, -.62], [.3, 1.18, -.66], [.3, 1.18, -.12]], [[.02, .92, -.16], [.3, 1.18, -.12], [.02, 1.18, -.12]], [[.02, .92, -.62], [.02, 1.18, -.66], [.3, 1.18, -.66]]]); faces(f, wood(0x7a5c40), box([0, 1.18, -.68], [.32, 1.82, -.1], 'xzZY')); f.at([.32, 0, -.39], () => windows(f, beamwood, [{ z: .13, y: 1.52, w: .2, h: .38, sill: false }, { z: -.13, y: 1.52, w: .2, h: .38, sill: false }])); slab(f, cover, [[[.38, 1.8, -.74], [0, 2.02, -.7]], [[.38, 1.8, -.04], [0, 2.02, -.08]]], .04, { rim: beamwood }) })
  })
  for (const k of [1, 3]) wall(f, k, d, w, () => { windows(f, light, [{ z: .32, y: 1.5, w: .24, h: .36, shutters: k === 1 ? leafred : undefined }, { z: -.34, y: .74, w: .24, h: .34 }]) }); wall(f, 2, d, w, () => { windows(f, light, [{ z: -.42, y: 1.5, w: .26, h: .36 }, { z: .42, y: 1.5, w: .26, h: .36 }]); if (!f.far) { barrel(f, [.14, 0, .3], 1.1); crate(f, [.15, 0, .06], .2, .3) } })
  chimney(f, stones(0x8a8274, .18), [.1, 2.62, -.5], .56, [.22, .22]); f.middle(() => dormer(f, [.6, 2.24, .34], .38, .26, lime, cover, .5))
}
/** All timber above, crooked, with a gallery along the street and a lean-to at its side. */
const crooked = (f: Smith) => {
  const d = 1.42, w = 1.5, lime = plaster(0xc4a88c), board = wood(0x7b5f45, 0x8b6e50)
  faces(f, foot, hull(d, w, 0, .96, 0, '', [-.05, -.12])); faces(f, lime, hull(d + .12, w + .1, .96, 2.07, 1.03, 'z', [0, -.12]))
  roof(f, slate(0x5c5d60), [0, 2.12, -.12], { long: w + .1, wide: d + .12, rise: 1.04, eave: .18, verge: .12, sag: .11, flare: .1, trim, seed: 9 })
  // The lean-to, covered with boards.
  faces(f, board, box([-.62, 0, .6], [.44, .82, .96], 'xXz')); faces(f, board, [[[.44, .82, .96], [.44, .82, .6], [.44, 1.16, .6]], [[-.62, .82, .6], [-.62, .82, .96], [-.62, 1.16, .6]]]); slab(f, wood(0x6c5741), [[[-.7, .8, 1.03], [-.7, 1.22, .58]], [[.53, .8, 1.03], [.53, 1.22, .58]]], .04, { back: true })
  f.at([.44, 0, .78], () => door(f, trim, wood(0x5b4632), 0, .24, .6, { step: 0 }))
  wall(f, 0, d + .12, w, () => {
    beams(f, beamwood, frame([-.77, -.26, .26, .77], .98, 2.0, { rails: [1.3], braces: [[-.73, -.32], [.3, .73]] })); windows(f, trim, [{ z: 0, y: 1.62, w: .32, h: .44 }, { z: -.52, y: 1.66, w: .2, h: .3 }, { z: .52, y: 1.66, w: .2, h: .3 }])
    f.middle(() => { faces(f, board, box([0, 1.0, -.76], [.3, 1.06, .76], 'xyYzZ')); faces(f, beamwood, [...[-.72, 0, .72].flatMap(z => box([.24, 1.06, z - .025], [.29, 1.4, z + .025], 'xXzZ')), ...box([.235, 1.36, -.76], [.3, 1.41, .76], 'xXyY'), ...[-.7, .7].flatMap(z => box([.02, .72, z - .03], [.08, 1.0, z + .03]))]); f.fine(() => { faces(f, beamwood, Array.from({ length: 11 }, (_, k) => -.62 + k * .124).flatMap(z => box([.255, 1.06, z - .012], [.275, 1.36, z + .012], 'xXzZ'))); faces(f, matt(0xa2907a), [[[.305, 1.12, .52], [.305, 1.12, .16], [.31, 1.42, .16], [.31, 1.42, .52]]]) }) })
  }, [0, -.12])
  wall(f, 0, d, w, () => { door(f, beamwood, leafbrown, -.34, .32, .64, { low: .06, stone: flag, light: true }); windows(f, trim, [{ z: .3, y: .56, w: .42, h: .34 }]) }, [-.05, -.12])
  wall(f, 1, d, w + .1, () => { beams(f, beamwood, [[-.72, 1, -.72, 2.12], [.72, 1, .72, 2.12], [0, 1.3, 0, 2.95], [-.75, 1.56, .75, 1.56], [-.75, 2.08, .75, 2.08], [-.68, 1.6, -.06, 2.04, .06], [.68, 1.6, .06, 2.04, .06], [-.4, 2.12, -.02, 2.7, .06], [.4, 2.12, .02, 2.7, .06]]); windows(f, trim, [{ z: .3, y: 1.32, w: .2, h: .24, bars: 0 }]) }, [0, -.12])
  wall(f, 3, d, w + .1, () => { beams(f, beamwood, [[-.72, 1, -.72, 2.12], [.72, 1, .72, 2.12], [0, 1, 0, 2.9], [-.75, 1.5, .75, 1.5], [-.75, 2.1, .75, 2.1]]); windows(f, trim, [{ z: .36, y: 1.8, w: .22, h: .28 }]) }, [0, -.12]); wall(f, 2, d + .12, w, () => { beams(f, beamwood, frame([-.77, 0, .77], .98, 2.0)); windows(f, trim, [{ z: -.38, y: 1.6, w: .24, h: .32, shutters: leafbrown }]) }, [0, -.12])
  chimney(f, stones(0x857d70, .2), [-.36, 1.9, -.66], 1.26, [.26, .24], 2)
}

// ---- three doors under one roof line: 4.4 metres of street, 3.6 high ---------------------------------------------------------------
/** One house of such a row. `gable` looks to the street, otherwise the eaves do. */
const slice = (f: Smith, z: number, w: number, high: number, rise: number, look: Paint, cover: Paint, { d = 1.6, gable = true, leaf = leafbrown, framed = false, ground = foot, seed = 1, shutters, arch = false, out = 0 }: { d?: number; gable?: boolean; leaf?: Paint; framed?: boolean; ground?: Paint; seed?: number; shutters?: Paint; arch?: boolean; out?: number } = {}) => {
  const low = .92, x = out / 2; faces(f, ground, hull(d, w, 0, low, 0, '', [0, z])); faces(f, look, hull(d + out, w, low, high, rise, gable ? 'x' : 'z', [x, z])); if (out > 0) faces(f, beamwood, bay([x, low - .05, z], [d + out + .03, .09, w]))
  roof(f, cover, [x, high, z], { long: gable ? d + out : w, wide: gable ? w : d + out, rise: rise * 1.05, eave: gable ? .07 : .15, verge: gable ? .12 : .03, sag: .035, flare: .07, trim, seed }, gable ? PI / 2 : 0)
  const side = w > 1.6 ? .5 : w * .27, tall = high - low
  wall(f, 0, d, w, () => { door(f, trim, leaf, seed % 2 ? side : -side, .3, .64, { low: .07, arch, stone: flag }); windows(f, trim, [{ z: seed % 2 ? -side * .8 : side * .8, y: .56, w: w > 1.5 ? .5 : .36, h: .36 }]) }, [0, z])
  wall(f, 0, d + out, w, () => {
    if (framed) beams(f, beamwood, frame([-w / 2 + .05, 0, w / 2 - .05], low + .02, gable ? high : high - .04, { rails: tall > 1.3 ? [low + tall * .52] : [], braces: [[-w / 2 + .08, -.1], [w / 2 - .08, .1]] }))
    const rows = tall > 1.3 ? [low + tall * .29, low + tall * .76] : [low + tall * .52]; windows(f, framed ? trim : pale, rows.flatMap((y, k) => [-1, 1].map(s => ({ z: s * w * .24, y, w: .24, h: tall > 1.3 ? .32 : .42, shutters, flowers: k === 0 && seed % 3 === 0 ? 0xa85a48 : undefined })))); if (gable) { windows(f, framed ? trim : pale, [{ z: 0, y: high + rise * .34, w: .2, h: .28, arch: !framed }]); if (framed) beams(f, beamwood, [[-w * .3, high + rise * .1, 0, high + rise * .9, .06], [w * .3, high + rise * .1, 0, high + rise * .9, .06]]) }
  }, [x, z])
  wall(f, 2, d, w, () => windows(f, pale, [{ z: -w * .22, y: low + tall * .55, w: .22, h: .32, bars: 0 }, { z: w * .22, y: low + tall * .55, w: .22, h: .32, bars: 0 }]), [0, z])
  // The end of the row shows its side to the next street.
  if (Math.abs(z) > .5) wall(f, z > 0 ? 1 : 3, d, w, () => { const q = d / 2 - .06; if (framed && !gable) beams(f, beamwood, [[-q, low, -q, high, .08], [q, low, q, high, .08], [0, low, 0, high + rise * .9, .08], [-q, high - .1, q, high - .1, .08], [-q, low + tall * .5, q, low + tall * .5, .07], [-q, low + tall * .55, -.05, high - .14, .06], [q, low + tall * .55, .05, high - .14, .06]]); windows(f, framed ? trim : pale, [{ z: z > 0 ? .36 : -.36, y: low + tall * .26, w: .22, h: .3 }, ...(gable ? [{ z: -.3, y: low + tall * .7, w: .2, h: .28, bars: 0 as const }] : [])]) }, [x, z])
}
const threeGables = (f: Smith) => {
  slice(f, -1.46, 1.44, 2.24, .92, plaster(0xc8bca4), slate(BLUE), { seed: 1, leaf: leafblue, shutters: leafblue }); slice(f, 0, 1.48, 2.66, .94, plaster(0xb19872), tile(), { seed: 2, framed: true, leaf: leafgreen, d: 1.68, arch: true }); slice(f, 1.46, 1.44, 2.02, 1.0, plaster(0xb39d88), slate(), { seed: 3, leaf: leafred, out: .1 })
  chimney(f, stones(0x877366, .16), [-.3, 2.55, -.74], .8, [.24, .2], 2); chimney(f, stones(0x857d70, .18), [-.36, 2.3, 1.02], .9, [.24, .22]); f.fine(() => { barrel(f, [.92, 0, .72], 1); barrel(f, [.96, 0, .94], .8); f.bent(wrought, [[.8, 1.06, 1.46], [1.14, 1.08, 1.46]], .013, { round: 4 }); faces(f, wood(0x94714a), bay([1.02, .82, 1.46], [.22, .2, .025])) })
}
/** Two floors under one long roof, with an arch through to the yard. */
const longHouse = (f: Smith) => {
  const d = 1.56, w = 4.2, lime = plaster(0xc2b69c), cover = tile(0x7f6050)
  // The ground floor stands in two parts, the passage between them.
  for (const [z, l] of [[-1.24, 1.72], [1.24, 1.72]] as const) faces(f, foot, hull(d - .06, l, 0, 1.08, 0, '', [0, z])); faces(f, beamwood, box([-d / 2, 1.0, -.38], [d / 2 + .06, 1.1, .38], 'xXY')); f.middle(() => { for (const s of [-1, 1]) faces(f, foot, [[[d / 2 - .02, 1.0, s * .38], [d / 2 - .02, .72, s * .38], [d / 2 - .02, 1.0, s * .1]] as Vec[]].map(t => s > 0 ? t : [...t].reverse())) })
  faces(f, lime, hull(d + .08, w, 1.08, 2.24, 1.0, 'z')); faces(f, beamwood, bay([0, 1.04, 0], [d + .12, .08, w + .03], 'xXyzZ')); roof(f, cover, [0, 2.24, 0], { long: w, wide: d + .08, rise: 1.08, eave: .16, verge: .1, sag: .09, trim, seed: 5 })
  wall(f, 0, d + .08, w, () => { beams(f, beamwood, frame([-2.06, -1.38, -.7, 0, .7, 1.38, 2.06], 1.1, 2.17, { rails: [1.42], braces: [[-2.02, -1.44], [2.02, 1.44], [-.62, -.06], [.62, .06]] })); windows(f, trim, [-1.72, -1.04, 1.04, 1.72].map((z, k) => ({ z, y: 1.76, w: .28, h: .36, flowers: k % 2 ? undefined : 0xa85a48 }))) })
  wall(f, 0, d - .06, w, () => { door(f, trim, leafgreen, -.72, .3, .66, { low: .07, stone: flag }); door(f, trim, leafbrown, .78, .3, .66, { low: .07, stone: flag }); windows(f, trim, [{ z: -1.44, y: .6, w: .52, h: .38 }, { z: 1.5, y: .6, w: .52, h: .38 }]); f.fine(() => { slab(f, matt(0xb5a382), [[[.42, .86, 1.9], [0, 1.0, 1.9]], [[.42, .86, 1.12], [0, 1.0, 1.12]]], .015, { back: true }); faces(f, wood(PLANK), box([.05, .34, 1.16], [.34, .38, 1.86])); for (let k = 0; k < 6; k++) faces(f, matt([0x9a694a, 0xa8895a, 0x84604f, 0x8f8458][k % 4]), stud([.14 + (k % 2) * .11, .385, 1.26 + k * .1], .06, true, .07)) }) })
  wall(f, 2, d + .08, w, () => { beams(f, beamwood, frame([-2.06, -.7, .7, 2.06], 1.1, 2.17)); windows(f, trim, [-1.4, 0, 1.4].map(z => ({ z, y: 1.7, w: .26, h: .34 }))) }); for (const k of [1, 3]) wall(f, k, d, w, () => { beams(f, beamwood, [[-.76, 1.1, -.76, 2.22], [.76, 1.1, .76, 2.22], [0, 1.1, 0, 3.0], [-.8, 2.2, .8, 2.2], [-.8, 1.62, .8, 1.62]]); windows(f, trim, [{ z: .34, y: 1.9, w: .2, h: .28 }]) })
  f.middle(() => { for (const z of [-1.18, 1.18]) dormer(f, [.64, 2.42, z], .5, .32, lime, tile(shade(0x7f6050, .92))) }); chimney(f, stones(0x8a7a6c, .2), [-.3, 2.6, 0], .92, [.26, .34], 2); chimney(f, stones(0x8a7a6c, .2), [-.34, 2.5, 1.86], .8, [.22, .22])
}
/** A tall house with steps on its gable and a low one with a shop beside it. */
const corner = (f: Smith) => {
  const brick = stones(0x8d7263, .15), d = 1.6; slice(f, 1.04, 2.2, 1.98, .92, plaster(0xc6b48c), tile(0x7a5749), { seed: 3, gable: false, framed: true, leaf: leafbrown, out: .1 })
  faces(f, brick, hull(d, 2.0, 0, 2.5, 0, '', [0, -1.08])); roof(f, slate(), [-.06, 2.5, -1.08], { long: d - .12, wide: 2.0, rise: 1.0, eave: .05, verge: 0, sag: .02, flare: 0, seed: 8 }, PI / 2)
  // Steps up to the top of the gable, front and back.
  for (const x of [d / 2 - .06, -d / 2 + .06]) { const steps = [[1.02, .3], [.76, .56], [.5, .82], [.24, 1.1]]; faces(f, brick, steps.flatMap(([half, top], k) => box([x - .07, k ? 2.5 + steps[k - 1][1] - .02 : 2.36, -1.08 - half], [x + .07, 2.5 + top, -1.08 + half], 'xXzZ'))); f.middle(() => faces(f, light, steps.flatMap(([half, top]) => box([x - .1, 2.5 + top, -1.08 - half - .03], [x + .1, 2.55 + top, -1.08 + half + .03])))) }
  wall(f, 0, d, 2.0, () => { faces(f, light, [...box([0, 1.0, -1.02], [.05, 1.07, 1.02], 'xyY'), ...box([0, 2.36, -1.04], [.07, 2.44, 1.04], 'xyY')]); door(f, light, leafblue, 0, .4, .74, { low: .12, step: 2, arch: true, stone: flag, light: true }); windows(f, light, [{ z: -.62, y: .62, w: .32, h: .46, arch: true }, { z: .62, y: .62, w: .32, h: .46, arch: true }, ...[-.62, 0, .62].map(z => ({ z, y: 1.7, w: .3, h: .52, arch: true })), { z: -.24, y: 2.84, w: .2, h: .34, arch: true }, { z: .24, y: 2.84, w: .2, h: .34, arch: true }]) }, [0, -1.08])
  wall(f, 3, d, 2.0, () => { windows(f, light, [{ z: -.4, y: 1.7, w: .26, h: .44, arch: true }, { z: .4, y: 1.7, w: .26, h: .44, arch: true }, { z: 0, y: .7, w: .26, h: .4, arch: true }]) }, [0, -1.08]); wall(f, 2, d, 2.0, () => windows(f, light, [-.5, .5].map(z => ({ z, y: 1.7, w: .28, h: .44, arch: true }))), [0, -1.08])
  f.middle(() => { slab(f, matt(0xa99a7c), [[[1.24, .94, .2], [.8, 1.1, .2]], [[1.24, .94, 1.0], [.8, 1.1, 1.0]]], .02); faces(f, wood(PLANK), box([.84, .3, .26], [1.12, .36, .94])); f.fine(() => { for (const z of [.26, .94]) faces(f, beamwood, box([1.18, 0, z - .015], [1.21, .94, z + .015], 'xXzZ')); for (let k = 0; k < 6; k++) faces(f, matt([0x9a694a, 0xa8895a, 0x84604f][k % 3]), stud([.92 + (k % 2) * .11, .365, .34 + k * .1], .055, true, .065)) }) })
  chimney(f, stones(0x8a7a6c, .18), [-.38, 2.3, 1.74], .86, [.24, .24], 2); chimney(f, brick, [-.3, 2.9, -1.62], .66, [.2, .26])
}

// ---- towers -------------------------------------------------------------------------------------------------------------------------
const round = (c: number, size = .3) => stones(c, size, true, shade(c, 1.1)), cone = (c: number, size = .19) => shingles(c, size, false, shade(c, 1.16))
/** A round tower with a gallery of timber under its cone. 2.2 wide, 6 high. */
const roundTower = (f: Smith) => {
  const stone = round(0x9a9282), cover = cone(BLUE); f.turned(round(0x857d70, .36), [0, 0, 0], [[1.02, -.05], [.98, .3], [.88, .56]], { round: 16 }).turned(stone, [0, 0, 0], [[.86, .5], [.8, 2.2], [.79, 3.5]], { round: 16 }); f.middle(() => { f.hoop(plain(0xb1a692), [0, 2.06, 0], .82, .045, { round: 16 }) })
  f.turned(wood(0x7a5d42, 0x8c6e50), [0, 0, 0], [[.8, 3.36], [1.0, 3.56], [1.02, 4.16]], { round: 12 }); f.turned(cover, [0, 0, 0], [[1.2, 4.04], [.84, 4.62], [.42, 5.3], [.03, 5.86]], { round: 16 }); f.turned(shadeOf(cover, .5), [0, 0, 0], [[.96, 4.14], [1.2, 4.04]], { round: 16 })
  f.middle(() => { ring(12, 1.0, ([x, , z], a) => f.at([x, 0, z], [a, 0, 0], () => beams(f, beamwood, [[0, 3.56, 0, 4.14, .07]], .04)), .5); ring(8, .84, ([x, , z], a) => f.at([x, 0, z], [a, 0, 0], () => stick(f, beamwood, [-.04, 3.08, 0], [.15, 3.52, 0], .035, .035, 4, 0)), .5); f.rod(iron(0xa9894e), [0, 5.8, 0], .04, .008, .36, { round: 6 }); f.ball(iron(0xb8924e), [0, 5.96, 0], [.055, .055, .055], { round: 7 }) })
  for (const [a, y] of [[0, 2.75], [PI * .7, 2.5], [PI * 1.3, 2.9], [PI, 1.5]]) f.at([Math.cos(a) * .81, 0, Math.sin(a) * .81], [a, 0, 0], () => windows(f, light, [{ z: 0, y, w: .2, h: .38, arch: true, sill: false }])); ring(6, 1.02, ([x, , z], a) => f.at([x, 0, z], [a, 0, 0], () => windows(f, trim, [{ z: 0, y: 3.86, w: .24, h: .24, bars: 0, sill: false }], { lit: dark })))
  f.at([.93, 0, 0], () => { door(f, light, leafbrown, 0, .36, .74, { low: .14, step: 3, arch: true, stone: flag, light: true }) }); f.fine(() => { faces(f, matt(BLUE, shade(BLUE, 1.15)), [[[.88, 1.5, .2], [.9, 1.36, 0], [.88, 1.5, -.2], [.85, 2.34, -.2], [.85, 2.34, .2]]]); f.block(beamwood, [.87, 2.36, 0], [.05, .05, .5], { edge: 0 }) })
}
/** A square one of brick and stone, with corner turrets. */
const squareTower = (f: Smith) => {
  const stone = stones(0x9f9685, .28), cover = tile(0x78574a); faces(f, foot, bay([0, 0, 0], [1.92, .46, 1.92])); f.middle(() => faces(f, plain(0xb0a590), bay([0, .46, 0], [1.86, .06, 1.86]))); faces(f, stone, hull(1.68, 1.68, .46, 3.9, 0)); faces(f, plain(0xb0a590), [...bay([0, 2.12, 0], [1.76, .08, 1.76], 'xXyzZY'), ...bay([0, 3.84, 0], [1.94, .12, 1.94], 'xXyzZY')]); faces(f, stone, hull(1.88, 1.88, 3.96, 4.34, 0))
  roof(f, cover, [0, 4.32, 0], { long: 1.88, wide: 1.88, rise: 1.42, eave: .07, verge: .07, sag: 0, flare: .12, hip: .985, ridge: null })
  f.middle(() => { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) f.at([a * .92, 0, b * .92], () => { f.turned(stones(0x9a907e, .24), [0, 0, 0], [[.05, 3.3], [.2, 3.72], [.21, 4.5]], { round: 8 }); f.turned(shingles(BLUE, .14, true, shade(BLUE, 1.15)), [0, 0, 0], [[.28, 4.46], [.14, 4.86], [.01, 5.3]], { round: 8 }) }); f.rod(iron(0xa9894e), [0, 5.74, 0], .035, .008, .36, { round: 6 }) })
  for (let k = 0; k < 4; k++) wall(f, k, 1.68, 1.68, () => { windows(f, light, [{ z: 0, y: 3.0, w: .3, h: .58, arch: true }, ...(k ? [{ z: k % 2 ? .3 : -.3, y: 1.4, w: .2, h: .4, arch: true, sill: false }] : [])]); quoins(f, plain(0xb0a590), 1.7, .54, 3.82, 13, .2) })
  wall(f, 0, 1.7, 1.7, () => { door(f, light, leafblue, 0, .4, .82, { low: .14, step: 3, arch: true, stone: flag, light: true }); f.fine(() => { faces(f, matt(BLUE, shade(BLUE, 1.15)), [[[.06, 1.5, .18], [.07, 1.36, 0], [.06, 1.5, -.18], [.05, 2.08, -.18], [.05, 2.08, .18]]]) }) })
}
/** The belfry: 1.8 wide and 8 high, open where the bell hangs. */
const belfry = (f: Smith) => {
  const stone = stones(0xa09887, .27), edge = plain(0xb3a893), top = shingles(SLATE, .16, true, shade(SLATE, 1.14)); faces(f, foot, bay([0, 0, 0], [1.74, .5, 1.74])); faces(f, stone, hull(1.44, 1.44, .5, 5.0, 0)); faces(f, edge, [...bay([0, .5, 0], [1.62, .07, 1.62]), ...bay([0, 2.44, 0], [1.54, .08, 1.54], 'xXyzZY'), ...bay([0, 4.92, 0], [1.64, .12, 1.64], 'xXyzZY'), ...bay([0, 6.16, 0], [1.66, .12, 1.66], 'xXyzZY')])
  // Buttresses at the corners, four posts and round arches around the bell.
  f.middle(() => { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { f.at([a * .72, 0, b * .72], [Math.atan2(b, a), 0, 0], () => { cut(f, stone, [[-.1, 0], [.22, 0], [.22, 1.7], [0, 2.1], [-.1, 2.1]], -.13, .13, { open: [0, 3, 4] }); cut(f, stone, [[-.1, 1.7], [.1, 1.7], [.1, 3.7], [-.04, 4.0], [-.1, 4.0]], -.1, .1, { open: [0, 3, 4] }) }) } })
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { faces(f, stone, bay([a * .6, 5.0, b * .6], [.26, 1.2, .26], 'xXzZ')); f.middle(() => { f.at([a * .7, 0, b * .7], () => { f.turned(stone, [0, 0, 0], [[.12, 6.2], [.12, 6.42]], { round: 6 }); f.turned(top, [0, 0, 0], [[.15, 6.4], [.01, 6.92]], { round: 6 }) }) }) }
  if (f.far < 2) for (let k = 0; k < 4; k++) wall(f, k, 1.46, 1.46, () => { const n = f.far ? 3 : 6, p = Array.from({ length: n + 1 }, (_, q) => { const t = q / n * PI; return [Math.cos(t) * .47, 5.56 + Math.sin(t) * .46] as const }); faces(f, stone, p.slice(1).map((b, q): Vec[] => { const a = p[q]; return [[0, 6.18, a[0]], [0, a[1], a[0]], [0, b[1], b[0]], [0, 6.18, b[0]]] })) })
  roof(f, top, [0, 6.27, 0], { long: 1.66, wide: 1.66, rise: 1.58, eave: .04, verge: .04, sag: 0, flare: .16, hip: .985, ridge: null })
  f.turned(iron(0xa67f3e, 0xc09a52), [0, 0, 0], [[.33, 5.26], [.29, 5.34], [.2, 5.62], [.15, 5.84], [.05, 5.92]], { round: 11 }); f.middle(() => { f.block(beamwood, [0, 5.98, 0], [.12, .1, 1.2], { edge: 0 }); f.ball(wrought, [0, 5.22, 0], [.055, .07, .055], { round: 6 }); f.rod(iron(0xa9894e), [0, 7.74, 0], .035, .008, .34, { round: 6 }) })
  for (let k = 0; k < 4; k++) wall(f, k, 1.44, 1.44, () => { windows(f, edge, [{ z: 0, y: k ? 3.62 : 3.92, w: .24, h: k ? .72 : .6, arch: true, sill: false }, ...(k ? [{ z: 0, y: 1.6, w: .2, h: .5, arch: true, sill: false }] : [])]); if (k === 0) f.middle(() => { faces(f, plain(0xcfc6b0), [Array.from({ length: 14 }, (_, q): Vec => [.045, 2.98 + Math.sin(q / 14 * TAU) * .27, -Math.cos(q / 14 * TAU) * .27])]); f.fine(() => { band(f, brassy, 0, 2.98, .28, .025, .06, 14); faces(f, dark, [[[.052, 2.98, .012], [.052, 2.98, -.012], [.052, 3.17, -.006], [.052, 3.17, .006]], [[.052, 2.97, 0], [.052, 2.97, -.13], [.052, 2.99, -.13], [.052, 2.99, 0]]]) }) }) }, [0, 0])
  wall(f, 0, 1.44, 1.44, () => door(f, edge, leafbrown, 0, .42, .9, { low: .16, step: 3, arch: true, stone: flag }))
}
const brassy = iron(0xb08a48)

const stood: Record<string, readonly Model[]> = {
  townhouse: several('townhouse', [jetty, merchant, bower, crooked]), rowhouse: several('rowhouse', [threeGables, longHouse, corner]), citytower: several('citytower', [roundTower, squareTower], { fine: .8 }), belltower: several('belltower', [belfry], { fine: .8 }),
}
export const TOWN = stood
