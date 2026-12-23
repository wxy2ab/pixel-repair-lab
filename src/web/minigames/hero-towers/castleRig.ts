import type { CastleLayout, CastleStyle } from './types'

// Socket above the doorway, in local coordinates, with the road facing +Z.
// A larger keep can sit further back from the road than the old map.castle.
export const CASTLE_SOCKET: Record<CastleStyle, { z: number; y: number }> = {
  keep: { z: 1.18, y: 3.23 },
  citadel: { z: 1.98, y: 3.93 },
  palace: { z: 1.4, y: 4.67 },
  greatgate: { z: 1.03, y: 5.9 },
}

export function castleAim(layout: CastleLayout) {
  const { z, y } = CASTLE_SOCKET[layout.style]
  return { x: layout.x + z * Math.sin(layout.rot), y, z: layout.z + z * Math.cos(layout.rot) }
}
