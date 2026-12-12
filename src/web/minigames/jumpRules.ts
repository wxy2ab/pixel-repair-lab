import { arcadeRandom } from './arcadeRandom'

export type JumpPoint = { x: number; y: number }
export type JumpPad = JumpPoint & { radius: number; index: number }
export const maxHoldMs = 1100
export const maxDistance = 218
export const firstJumpPad: JumpPad = { x: 0, y: 0, index: 0, radius: 38 }

export function jumpRoute(level: number): JumpPad[] {
  const random = arcadeRandom(Math.imul(level, 7919) + 12041)
  const tier = Math.floor((level - 1) / 10)
  const count = 4 + tier * 2 + (level - 1) % 3
  const pads = [firstJumpPad]
  let right = random() < .5
  for (let index = 1; index <= count; index++) {
    const prior = pads[index - 1]
    // Alternate long crossings with groups of short hops in the later routes.
    const long = tier > 0 && (level + index) % 3 === 0
    const gap = (long ? 138 : 84) + Math.floor(random() * 33) + tier * 3
    const radius = 33 - 3 * tier - Math.floor(random() * 6)
    if ((index + level) % 4 === 0 || random() < .45) right = !right
    pads.push({ index, x: prior.x + (right ? gap : 0), y: prior.y + (right ? 0 : gap), radius })
  }
  return pads
}

export function nextJumpPad(from: JumpPad, random = Math.random): JumpPad {
  const index = from.index + 1
  const gap = index === 1 ? 115 : 87 + random() * Math.min(101, 55 + index * 4)
  const right = index === 1 || random() >= .5
  return { index, x: from.x + (right ? gap : 0), y: from.y + (right ? 0 : gap),
    radius: Math.max(18, 34 - index * 1.2) }
}

const centerScale = .32

/** Distances along the actual jump heading. After an off-center landing it may cut diagonally across the next square. */
export function jumpWindow(start: JumpPoint, target: JumpPad) {
  const dx = Math.abs(target.x - start.x), dy = Math.abs(target.y - start.y)
  const gap = Math.hypot(dx, dy)
  const reach = target.radius * gap / Math.max(dx, dy)
  const perfect = target.radius * centerScale
  return { near: gap - reach, far: gap + reach, centerNear: gap - perfect, centerFar: gap + perfect }
}

export function planJump(start: JumpPoint, pad: JumpPad, target: JumpPad, heldMs: number) {
  const aimX = target.x - start.x, aimY = target.y - start.y
  const gap = Math.hypot(aimX, aimY)
  const distance = maxDistance * Math.max(0, Math.min(1, heldMs / maxHoldMs))
  const end = { x: start.x + distance * aimX / gap, y: start.y + distance * aimY / gap }
  const on = (p: JumpPad) => Math.max(Math.abs(end.x - p.x), Math.abs(end.y - p.y)) <= p.radius
  const landed = on(target) ? 'next' : on(pad) ? 'same' : 'miss'
  const points = landed === 'next' ? (Math.hypot(end.x - target.x, end.y - target.y) <= target.radius * centerScale ? 2 : 1) : 0
  return { start, end, distance, landed, points, duration: 300 + distance * 1.9 } as const
}
