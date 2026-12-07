export type JumpPoint = { x: number; y: number }
export type JumpPad = JumpPoint & { radius: number; index: number }
export const maxHoldMs = 1100
export const maxDistance = 218

export function nextJumpPad(from: JumpPad, random = Math.random): JumpPad {
  const index = from.index + 1
  const gap = index === 1 ? 115 : 87 + random() * Math.min(101, 55 + index * 4)
  const right = index === 1 || random() >= .5
  return { index, x: from.x + (right ? gap : 0), y: from.y + (right ? 0 : gap),
    radius: Math.max(18, 34 - index * 1.2) }
}

export function planJump(start: JumpPoint, pad: JumpPad, target: JumpPad, heldMs: number) {
  const aimX = target.x - start.x, aimY = target.y - start.y
  const gap = Math.hypot(aimX, aimY)
  const distance = maxDistance * Math.max(0, Math.min(1, heldMs / maxHoldMs))
  const end = { x: start.x + distance * aimX / gap, y: start.y + distance * aimY / gap }
  const on = (p: JumpPad) => Math.max(Math.abs(end.x - p.x), Math.abs(end.y - p.y)) <= p.radius
  const landed = on(target) ? 'next' : on(pad) ? 'same' : 'miss'
  const points = landed === 'next' ? (Math.hypot(end.x - target.x, end.y - target.y) <= target.radius * .32 ? 2 : 1) : 0
  return { start, end, distance, landed, points, duration: 300 + distance * 1.9 } as const
}
