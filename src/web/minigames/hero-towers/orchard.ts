import type { LevelDef } from './types'

/** The back tree in the eastern orchard. Select by position so rearranging the decor list is harmless. */
export function strangeTree(level: LevelDef): number {
  if (level.number !== 2 || level.endless || level.questId) return -1
  const { decor, nodes, width } = level.map
  let best = -1
  nodes.forEach((n, i) => {
    if (n.x > width * .55 && decor[n.decor]?.model === 'appletree' && (best < 0 || n.z < nodes[best].z)) best = i
  })
  return best
}
