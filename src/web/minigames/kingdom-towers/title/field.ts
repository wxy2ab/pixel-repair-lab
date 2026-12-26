// The ground of the title page: a broad valley with a road that comes down at the eye, tall towers on both sides of it and the castle
// on its hill behind. Nobody plays here, so it is laid out for one single view.
import { distanceToPaths } from '../../hero-towers/geo'
import { getLevel } from '../../hero-towers/levels'
import { buildMap } from '../../hero-towers/maps'
import { type LevelDef, type Point, type TowerKind, tx } from '../../hero-towers/types'

/** Where the eye stands and what it looks at. */
export const VIEW = { from: { x: 19, y: 2.05, z: 25 }, to: { x: 27, y: 3.15, z: 13 }, fov: .72 } as const
/** The heroine holds this spot. */
export const POST: Point = { x: 23.9, z: 19.5 }
export interface Post extends Point { kind: TowerKind; spec?: string; level: 1 | 2 | 3 | 4; /** Where its soldiers stand. */ line?: Point }
export const POSTS: readonly Post[] = [
  // The gun that speaks loudest comes first; then the others from the front to the back.
  { x: 31, z: 14.4, kind: 'cannon', spec: 'siege', level: 4 }, { x: 22.3, z: 11.2, kind: 'mage', spec: 'arcane', level: 4 }, { x: 33.6, z: 8.8, kind: 'archer', spec: 'marksman', level: 4 },
  { x: 26.6, z: 3.2, kind: 'lightning', level: 4 }, { x: 37.4, z: 3, kind: 'rocket', level: 4 },
  // Out of sight: these only send their men.
  { x: 15.6, z: 19.4, kind: 'barracks', spec: 'paladin', level: 4, line: { x: 21.9, z: 19.2 } }, { x: 31.4, z: 21.4, kind: 'barracks', spec: 'paladin', level: 4, line: { x: 25.9, z: 20.2 } },
]
export function titleLevel(): LevelDef {
  const map = buildMap({
    level: 12, template: 0, routes: [[[70, 1], [64, 13], [60, 26], [55, 42], [52, 56], [50, 70], [49, 84], [48, 97]]], mirrorX: false, mirrorZ: false, biome: 'meadow', pads: 1, seed: 4711,
    site: { key: 'title', mood: 'golden', weather: [], story: tx('', ''), castle: 'keep', groves: 1.2, vignettes: [], plan: () => {} },
  })
  const dx = VIEW.to.x - VIEW.from.x, dz = VIEW.to.z - VIEW.from.z, l = Math.hypot(dx, dz)
  const free = (x: number, z: number, r: number) => {
    // Nothing stands in the road, on a footing, or between the eye and the fight.
    if (distanceToPaths({ x, z }, map.paths) < 4.6 + r || POSTS.some(p => Math.hypot(p.x - x, p.z - z) < 2.9 + r)) return false
    const ax = x - VIEW.from.x, az = z - VIEW.from.z, along = (ax * dx + az * dz) / l, aside = Math.abs(ax * dz - az * dx) / l; return along < -5 || along > 24 || aside > 3 + Math.max(0, along) * .7 + r
  }
  return {
    ...getLevel(12), title: tx('', ''), waves: [{ groups: [] }], events: [], cameos: [], airdrops: false, acts: undefined, rivals: false, armies: undefined, lives: 1e9, gold: 0,
    map: {
      ...map, pads: POSTS.map(({ x, z }) => ({ x, z })), ruined: [], late: [], neutral: [], raise: [], sink: [], hidden: [], caves: [], detours: [], nodes: [], vignettes: [], wonder: undefined, entrances: [],
      decor: map.decor.filter(d => free(d.x, d.z, d.scale * .5)), scene: { ...map.scene, castle: { ...map.scene.castle, x: 41.5, z: -13.5, rot: -.42, style: 'palace' } },
    },
  }
}
