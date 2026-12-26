// A clearing where one can look at things in peace: a road that runs in a ring, a footing for a tower in its middle, a castle beside it.
import { distanceToPaths } from '../../hero-towers/geo'
import { getLevel } from '../../hero-towers/levels'
import { buildMap } from '../../hero-towers/maps'
import { type LevelDef, type Point, tx } from '../../hero-towers/types'

const { cos, sin, PI, hypot } = Math
export const MIDDLE: Point = { x: 24, z: 17 }
/** Half the width and half the depth of the ring. */
const WIDE = 8.4, DEEP = 6
export const at = (turn: number, by = 1): Point => ({ x: MIDDLE.x + sin(turn) * WIDE * by, z: MIDDLE.z + cos(turn) * DEEP * by })
/** The footing for a tower, close enough to the near road for the shortest reach. */
export const PAD: Point = { x: 24, z: 19.4 }
/** Where the hero stands: on the near side of the ring, looking along the road. */
export const STAND: Point = at(0)
export const CASTLE: Point = { x: 24, z: -1 }
export function plazaLevel(): LevelDef {
  const map = buildMap({
    level: 12, template: 0, routes: [Array.from({ length: 25 }, (_, k) => { const p = at(PI - k / 24 * PI * 2 * .985); return [p.x / 48 * 100, p.z / 32 * 100] as [number, number] })], mirrorX: false, mirrorZ: false, biome: 'meadow', pads: 1, seed: 90210,
    site: { key: 'plaza', mood: 'golden', weather: [], story: tx('', ''), castle: 'keep', groves: 1.4, vignettes: [], plan: () => {} },
  })
  return {
    ...getLevel(12), title: tx('', ''), waves: [{ groups: [] }], events: [], cameos: [], airdrops: false, acts: undefined, rivals: false, armies: undefined, lives: 1e9, gold: 0, duels: true,
    map: {
      ...map, pads: [PAD], ruined: [], late: [], neutral: [], raise: [], sink: [], hidden: [], caves: [], detours: [], nodes: [], vignettes: [], wonder: undefined, entrances: [],
      // Whoever walks around the ring with his eye finds nothing in front of it.
      decor: map.decor.filter(d => distanceToPaths(d, map.paths) > 2 && !(Math.abs(d.x - CASTLE.x) < 9 && d.z < 11) && (d.z < MIDDLE.z - 5 && hypot((d.x - MIDDLE.x) / 1.25, d.z - MIDDLE.z) > 13.5 || Math.abs(d.x - MIDDLE.x) > 19 || d.scale < .7 && hypot(d.x - MIDDLE.x, d.z - MIDDLE.z) > 3)), scene: { ...map.scene, castle: { ...map.scene.castle, ...CASTLE, rot: 0 } },
    },
  }
}
