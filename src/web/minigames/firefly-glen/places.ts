// Where exactly people stand and sit in and around every building: metres to its right (u) and towards its front (v).
import { plotById, SQUARE, type Plot, type XZ } from './world'

/** `face` is measured from the building's own front; `y` lifts somebody onto a deck or down into a pool. */
export type Stand = { u: number; v: number; y?: number; face?: number; sit?: boolean }
type Use = { work: readonly Stand[]; guest: readonly Stand[] }
const yard: readonly Stand[] = [{ u: -1.6, v: 3, face: 20 }, { u: 1.7, v: 3.1, face: -20 }, { u: .2, v: 3.7, face: 180 }]
export const STANDS: Readonly<Record<string, Use>> = {
  home: { work: [], guest: yard },
  bakery: { work: [], guest: [{ u: .3, v: 2.9, face: 180 }, { u: 1.1, v: 3, face: 180 }, { u: 1.9, v: 2.9, face: 200 }, { u: -2.4, v: 3.1, face: 30 }] },
  teahouse: { work: [{ u: 0, v: 1.35, y: .43, face: 0 }], guest: [{ u: -1.98, v: 1.5, y: .43, face: 80, sit: true }, { u: -1.1, v: 1.55, y: .43, face: -80, sit: true }, { u: 1.98, v: 1.5, y: .43, face: -80, sit: true }, { u: 1.1, v: 1.55, y: .43, face: 80, sit: true }, { u: 0, v: 3.2, face: 180 }] },
  school: { work: [], guest: [{ u: -1.6, v: 3, face: 30 }, { u: 1.7, v: 3, face: -30 }] },
  mill: { work: [], guest: [{ u: 1.9, v: 2.4, face: 0 }, { u: -1.6, v: 2.8, face: 20 }] },
  sawmill: { work: [{ u: .2, v: .85, y: .37, face: 180 }, { u: -1.1, v: 1.1, y: .37, face: 120 }], guest: [{ u: -.8, v: 3.2, face: 180 }] },
  smithy: { work: [{ u: -1, v: 1.62, y: .34, face: 0 }, { u: .3, v: 1.3, y: .34, face: 20 }], guest: [{ u: .2, v: 3.1, face: 180 }] },
  kiln: { work: [], guest: [{ u: 1.5, v: 2.6, face: 180 }, { u: .4, v: 3, face: 160 }] },
  library: { work: [], guest: [{ u: 1.7, v: 3, face: 180 }, { u: -1.8, v: 2.9, face: 200 }] },
  greenhouse: { work: [], guest: [{ u: -.9, v: 2.7, face: 180 }, { u: 1, v: 2.6, face: 180 }] },
  apiary: { work: [{ u: -.5, v: -.05, face: 180 }, { u: .9, v: 1.6, face: 200 }], guest: [{ u: .1, v: 2.4, face: 180 }] },
  bath: { work: [{ u: 1.5, v: -1.5, y: .46, face: 0 }], guest: [{ u: -.8, v: .1, y: -.16, face: 40, sit: true }, { u: .7, v: 0, y: -.16, face: -40, sit: true }, { u: 0, v: 1.1, y: -.16, face: 180, sit: true }, { u: .1, v: -.5, y: -.16, face: 0, sit: true }] },
  stage: { work: [{ u: -.8, v: .1, y: .59, face: 20 }, { u: .8, v: .2, y: .59, face: -20 }], guest: [{ u: -1.35, v: 2.35, y: .08, face: 180, sit: true }, { u: -.8, v: 2.35, y: .08, face: 180, sit: true }, { u: .8, v: 2.35, y: .08, face: 180, sit: true }, { u: 1.35, v: 2.35, y: .08, face: 180, sit: true }, { u: -.4, v: 3.4, face: 180 }, { u: .7, v: 3.5, face: 180 }, { u: 1.9, v: 3.3, face: 200 }, { u: -1.8, v: 3.4, face: 160 }] },
  dock: { work: [{ u: -.3, v: -3.6, y: .47, face: 180 }, { u: .3, v: -2.6, y: .47, face: 120 }], guest: [{ u: .4, v: -1.6, y: .47, face: 100 }] },
  market: { work: [{ u: -.85, v: -.55, face: 0 }, { u: .85, v: -.8, face: 0 }], guest: [{ u: -1.2, v: 1.2, face: 180 }, { u: -.4, v: 1.3, face: 180 }, { u: .6, v: 1.1, face: 180 }, { u: 1.4, v: 1, face: 200 }] },
  loom: { work: [{ u: 1.5, v: 2.5, face: 180 }], guest: [{ u: -1.4, v: 3, face: 180 }, { u: .4, v: 3.3, face: 180 }] }, lanterns: { work: [{ u: -1.3, v: 2.5, face: 0 }], guest: [{ u: -1.3, v: 3.6, face: 180 }, { u: .9, v: 3, face: 200 }] },
  inn: { work: [{ u: 1.2, v: 2.8, face: 0 }], guest: [{ u: -2, v: 3.1, face: 80 }, { u: -.5, v: 3.3, face: -80 }, { u: 2.2, v: 3.2, face: 200 }] }, post: { work: [{ u: 1.2, v: 2.4, face: 0 }], guest: [{ u: 1.2, v: 3.3, face: 180 }, { u: -.7, v: 3, face: 170 }] },
  herbalist: { work: [{ u: -1.4, v: 2.6, face: 0 }], guest: [{ u: -1.3, v: 3.6, face: 180 }, { u: .8, v: 3.1, face: 190 }] }, orchard: { work: [{ u: -1.2, v: 1.4, face: 200 }, { u: 1.4, v: 1.1, face: 150 }], guest: [{ u: 0, v: 2.7, face: 180 }, { u: 1.8, v: 2.6, face: 200 }] },
  jam: { work: [{ u: 1.5, v: 2.5, face: 0 }], guest: [{ u: 1.4, v: 3.6, face: 180 }, { u: -.8, v: 3.1, face: 170 }] }, dairy: { work: [{ u: -1.5, v: 2.5, face: 20 }], guest: [{ u: -.3, v: 3.2, face: 180 }, { u: 1.5, v: 3, face: 200 }] },
  teagarden: { work: [{ u: -1.8, v: 2.6, face: 90 }, { u: 1.7, v: 2.7, face: -90 }], guest: [{ u: -.5, v: 3.2, face: 80 }, { u: .6, v: 3.2, face: -80 }] }, mason: { work: [{ u: 1.3, v: 2.4, face: -60 }, { u: -1.4, v: 2.5, face: 60 }], guest: [{ u: 0, v: 3.4, face: 180 }] },
  music: { work: [{ u: -1.2, v: 2.6, face: 10 }], guest: [{ u: -1.5, v: 3.3, face: 170 }, { u: -.6, v: 3.8, face: 180 }, { u: .7, v: 3.5, face: 200 }] }, museum: { work: [{ u: .9, v: 3, face: 0 }], guest: [{ u: -.8, v: 3.4, face: 160 }, { u: .2, v: 3.8, face: 180 }] },
  boatyard: { work: [{ u: -1.8, v: 2.6, face: 90 }, { u: 1.9, v: 2.5, face: -90 }], guest: [{ u: 0, v: 3.7, face: 180 }] }, glass: { work: [{ u: 1.5, v: 2.4, face: -30 }], guest: [{ u: 1.2, v: 3.5, face: 180 }, { u: -.8, v: 3, face: 170 }] },
  bazaar: { work: [{ u: -1.5, v: 1.9, face: 0 }, { u: 1.5, v: 1.9, face: 0 }], guest: [{ u: -1.7, v: 3.2, face: 180 }, { u: -.6, v: 3.5, face: 190 }, { u: .6, v: 3.4, face: 170 }, { u: 1.8, v: 3.2, face: 180 }] }, noodle: { work: [{ u: .2, v: 2.1, face: 0 }], guest: [{ u: -1.4, v: 3.2, face: 180 }, { u: -.3, v: 3.3, face: 180 }, { u: .8, v: 3.3, face: 180 }, { u: 1.8, v: 3.1, face: 200 }] },
  clock: { work: [{ u: 1.1, v: 2.5, face: -20 }], guest: [{ u: -.6, v: 3.2, face: 180 }, { u: 1.4, v: 3.4, face: 200 }] }, theatre: { work: [{ u: -.8, v: 2.9, y: .12, face: 20 }, { u: .8, v: 2.9, y: .12, face: -20 }], guest: [{ u: -1.8, v: 4.2, face: 160 }, { u: -.6, v: 4.5, face: 175 }, { u: .6, v: 4.5, face: 185 }, { u: 1.8, v: 4.2, face: 200 }] },
  academy: { work: [{ u: .9, v: 2.8, face: 0 }], guest: [{ u: -.6, v: 3.5, face: 170 }, { u: .6, v: 3.7, face: 180 }] }, moongarden: { work: [{ u: -1.1, v: 2.3, face: 30 }, { u: 1.2, v: 2.2, face: -40 }], guest: [{ u: 0, v: 3, face: 180 }, { u: 1.8, v: 2.9, face: 200 }] },
  tower: { work: [{ u: 1.7, v: 2.2, face: 205 }], guest: [{ u: -1.6, v: 3, face: 160 }, { u: -.4, v: 3.5, face: 175 }, { u: .9, v: 3.6, face: 190 }] },
  altar: { work: [], guest: [{ u: -.78, v: 1.72, y: .86, face: 155 }, { u: 0, v: 1.95, y: .86, face: 180 }, { u: .78, v: 1.72, y: .86, face: 205 }, { u: -1.6, v: 4.8, face: 165 }, { u: .2, v: 5.2, face: 180 }, { u: 1.5, v: 4.9, face: 195 }] },
  shrine: { work: [{ u: 1.5, v: 3.4, face: 0 }], guest: [{ u: -1.2, v: 4, face: 175 }, { u: .2, v: 4.2, face: 180 }] }, healtree: { work: [{ u: -1.8, v: 3.2, face: 160 }], guest: [{ u: -.8, v: 4, face: 175 }, { u: .9, v: 4, face: 185 }] }, temple: { work: [{ u: 1.6, v: 3.9, face: 0 }], guest: [{ u: -1.2, v: 4.6, face: 175 }, { u: .4, v: 4.7, face: 180 }] },
  beacon: { work: [{ u: -1.3, v: 3, face: 10 }], guest: [{ u: .4, v: 3.7, face: 180 }, { u: 1.6, v: 3.4, face: 200 }] }, dome: { work: [{ u: 1.4, v: 3.9, face: 0 }], guest: [{ u: -1.2, v: 4.4, face: 175 }, { u: .3, v: 4.6, face: 180 }] },
}
export const standsOf = (work: string): Use => STANDS[work === 'cottage' ? 'home' : work] ?? { work: [], guest: yard }
/** A stand in metres of the valley, with the way the person looks (0 is towards the viewer). */
export function standAt(plot: Pick<Plot, 'x' | 'z' | 'face'> | string, s: Stand): XZ & { y: number; face: number } {
  const p = typeof plot === 'string' ? plotById.get(plot)! : plot, a = p.face * Math.PI / 180, c = Math.cos(a), n = Math.sin(a)
  return { x: p.x + s.u * c + s.v * n, z: p.z - s.u * n + s.v * c, y: s.y ?? 0, face: p.face + (s.face ?? 0) }
}

/** The tables of the Harvest Feast run along the front edge of the square and leave the south road open. The seats look out over the food. */
export const TABLES: readonly (XZ & { face: number })[] = [42, 76, 130].map(a => ({ x: SQUARE.x + Math.cos(a * Math.PI / 180) * 3.95, z: SQUARE.z + Math.sin(a * Math.PI / 180) * 3.95, face: 90 - a }))
export const SEATS = TABLES.flatMap(t => [-.72, 0, .72].map(u => standAt(t, { u, v: -.62, y: .02 })))

/** Rooms seen when a roof is lifted: a bed or two, a chair, somewhere to stand. Heights are above the building's ground. */
export type Nook = { u: number; v: number; y: number; face: number; pose: 'lie' | 'sit' | 'stand' }
export const INDOORS: Readonly<Record<string, readonly Nook[]>> = {
  'cottage-a': [{ u: -1.22, v: -.36, y: .84, face: 0, pose: 'lie' }, { u: -.05, v: .05, y: .5, face: 60, pose: 'sit' }, { u: 1, v: .42, y: .5, face: -70, pose: 'sit' }, { u: .35, v: -.8, y: .47, face: 40, pose: 'stand' }],
  'cottage-b': [{ u: -.5, v: -1.1, y: 2.42, face: 90, pose: 'lie' }, { u: .85, v: -.6, y: 2.05, face: 180, pose: 'sit' }, { u: .2, v: .4, y: 2.05, face: 20, pose: 'stand' }, { u: .9, v: .7, y: 2.05, face: -40, pose: 'stand' }],
  'cottage-c': [{ u: -.5, v: -.5, y: .84, face: -38, pose: 'lie' }, { u: .2, v: .72, y: .5, face: 60, pose: 'sit' }, { u: 1.2, v: -.2, y: .5, face: -90, pose: 'sit' }, { u: -.3, v: .5, y: .47, face: 10, pose: 'stand' }],
  bakery: [{ u: -.4, v: -.35, y: .41, face: 180, pose: 'stand' }, { u: .9, v: .1, y: .41, face: 90, pose: 'stand' }], teahouse: [{ u: -.6, v: -1.1, y: .4, face: 0, pose: 'sit' }, { u: 0, v: -.2, y: .4, face: -140, pose: 'sit' }],
  school: [{ u: .2, v: -.95, y: .41, face: 0, pose: 'stand' }, { u: -1.1, v: .22, y: .5, face: 180, pose: 'sit' }, { u: .1, v: .22, y: .5, face: 180, pose: 'sit' }, { u: -1.1, v: 1.1, y: .5, face: 180, pose: 'sit' }, { u: .1, v: 1.1, y: .5, face: 180, pose: 'sit' }, { u: 1.2, v: 1.1, y: .5, face: 180, pose: 'sit' }],
  mill: [{ u: .3, v: .75, y: .47, face: 160, pose: 'stand' }, { u: -.8, v: .1, y: .47, face: 110, pose: 'stand' }], smithy: [{ u: .5, v: -.1, y: .39, face: 180, pose: 'stand' }], kiln: [{ u: -.6, v: .85, y: .4, face: 180, pose: 'sit' }, { u: -.1, v: -.5, y: .37, face: 90, pose: 'stand' }],
  library: [{ u: .2, v: -.2, y: 3.65, face: 180, pose: 'stand' }, { u: -.5, v: .2, y: 3.65, face: 40, pose: 'stand' }],
}
