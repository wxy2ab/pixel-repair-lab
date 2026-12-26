// The ground under the small scenes by the wayside: ponds to dive into, and bare earth where somebody works day in, day out.
import type { MapDef, Patch, Pool, Vignette, VignetteKind } from '../../hero-towers/types'

const { sin, cos, hypot, PI } = Math
/** Half the width and half the depth of a pond, in the scene's own metres. */
const POND: Partial<Record<VignetteKind, readonly [number, number]>> = { penguins: [1.45, 1.1], frogs: [1.6, 1.12] }
const TRODDEN: Partial<Record<VignetteKind, readonly (readonly [kind: Patch['kind'], x: number, z: number, rx: number, rz: number])[]>> = {
  goblins: [['dirt', 0, .45, 2.1, 1.45]], prospector: [['dirt', .35, .15, 1.35, 1]], woodcutter: [['dirt', .35, .05, 1.05, .75]], goats: [['dirt', -.65, 1.15, 1.25, .5]], rockspirits: [['moss', 0, .3, 1.9, 1.5]],
}
/** From the scene's own metres to the map's. */
export const placed = (v: Vignette, x: number, z: number): [x: number, z: number] => { const c = cos(v.rot), s = sin(v.rot); return [v.x + (x * c + z * s) * v.size, v.z + (z * c - x * s) * v.size] }
/** How far the shore is from the middle of a scene's pond, by the angle: 0 is towards the camera, a quarter turn to the right. */
export function shoreline(v: Vignette): (a: number) => number {
  const [rx, rz] = POND[v.kind] ?? [1, 1], s = v.x * .31 + v.z * .17
  return a => 1 / hypot(sin(a) / rx, cos(a) / rz) * (1 + .09 * sin(a * 2 + s) + .07 * sin(a * 3 + s * 1.7) + .035 * sin(a * 5 + s * 2.3))
}
export function ponds(map: MapDef): Pool[] {
  return map.vignettes.filter(v => POND[v.kind]).map(v => {
    const shore = shoreline(v), points = Array.from({ length: 32 }, (_, k) => { const a = k / 32 * PI * 2, d = shore(a), [x, z] = placed(v, sin(a) * d, cos(a) * d); return { x, z } })
    return { fluid: v.kind === 'frogs' && map.biome === 'swamp' ? 'swamp' as const : 'water' as const, x: v.x, z: v.z, points }
  })
}
export const yards = (map: MapDef): Patch[] => map.vignettes.flatMap(v => (TRODDEN[v.kind] ?? []).map(([kind, x, z, rx, rz]): Patch => { const [px, pz] = placed(v, x, z); return { kind, x: px, z: pz, rx: rx * v.size, rz: rz * v.size, rot: v.rot } }))
