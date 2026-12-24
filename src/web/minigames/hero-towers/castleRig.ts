import type { CastleLayout, CastleStyle } from './types'

// Socket above the doorway, in local coordinates, with the road facing +Z.
// A larger keep can sit further back from the road than the old map.castle.
export const CASTLE_SOCKET: Record<CastleStyle, { z: number; y: number }> = {
  keep: { z: 1.18, y: 3.23 },
  citadel: { z: 1.98, y: 3.93 },
  palace: { z: 1.4, y: 4.67 },
  greatgate: { z: 1.03, y: 5.9 },
}

// Surveyed on the four shipped Sculta meshes. Keep the stair or arch open, leave
// the original fire bowls on the great gate clear and build within the footings.
export const CASTLE_FIT = {
  keep:      { front: [1.72, .95, 2.55], rear: [2.05, -1.3, 2.35], hall: [-.85, 2.75], radius: 2.8 },
  citadel:   { front: [2.72, 1.55, 3.38], rear: [2.72, -1.75, 3.72], hall: [-.7, 4.29], radius: 3.6 },
  palace:    { front: [3.32, 1.1, 3.35], rear: [3.32, -2.3, 4.05], hall: [-.65, 5.2], radius: 3.8 },
  greatgate: { front: [2.27, 1, 5.4], rear: [2.27, -1.05, 5.88], hall: [-.66, 5.08], radius: 3.2 },
} satisfies Record<CastleStyle, object>

export function castleAim(layout: CastleLayout) {
  const { z, y } = CASTLE_SOCKET[layout.style]
  return { x: layout.x + z * Math.sin(layout.rot), y, z: layout.z + z * Math.cos(layout.rot) }
}
