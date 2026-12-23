/** Seconds on the battle clock. All action envelopes are 0..1, walk is a phase in radians. */
export interface LordPose {
  time: number
  walk: number
  stride: number
  wind: number
  attack: number
  cast: number
  release: number
  phase: 1 | 2
}

/** Pivot, XYZ Euler angles in radians, then optional translation in Sculta space (+Z up, -Y forward). */
export type JointMotion = readonly [pivotX: number, pivotY: number, pivotZ: number,
  rx: number, ry: number, rz: number, dx?: number, dy?: number, dz?: number]
export type LordMoves = Record<string, (joint: string, pose: LordPose) => JointMotion | undefined>
