import { gridOffsets } from '../shared/gridDevices'
import type { FerryRaceLayout, GridHazard, GridMapRun, Item, Position } from '../shared/types'

export type FerryFrame = {
  mode: 'crossing' | 'observe' | 'edit' | 'race'
  dock: Position
  player: Position
  turn: number
  paused: boolean
  outcome?: 'board' | 'miss' | 'hit' | 'blocked'
  waiting?: boolean
  hazards?: readonly GridHazard[]
  layout?: FerryRaceLayout
  items?: readonly Item[]
  rival?: boolean
}

const colors = {
  step: '#67e6db', wait: '#9fddff', hit: '#ff6347', blocked: '#ff905c', board: '#66ffce',
  miss: '#ff9664', pick: '#ffcf57', place: '#ffcf57', wall: '#b0dbff',
}
const same = (a: Position, b: Position) => a.x === b.x && a.y === b.y
const batteryTint = (index: number) => index === 0 ? '#ffd45e' : '#74eaff'
const pulseMs = 230

export type FerryBurst = Position & { kind: keyof typeof colors; color: string; age: number; from?: Position }
export type FerryPulse = { from: Position; to: Position; progress: number }
export type FerrySample = {
  dock: Position; seconds: number; moving: boolean; boarded: boolean; departed: boolean
  pulses: FerryPulse[]; bursts: FerryBurst[]
}

export function crossingOutcome(run: GridMapRun | undefined, index: number): FerryFrame['outcome'] {
  if (!run || index < 0 || index !== run.frames.length - 1) return
  switch (run.issue?.code) {
    case 'cannonHit': return 'hit'
    case 'fixtureBlocked': case 'blocked': return 'blocked'
    case 'turnLimit': return 'miss'
    case undefined: return 'board'
  }
}

// Only light the cells the engine actually marked, in their firing order.
// A cannon's muzzle sits .32 cells in front of its centre.
function bridgePulses(hazards: readonly GridHazard[] = []) {
  const shots = new Map<string, FerryPulse>()
  for (const h of hazards) {
    if (h.kind !== 'cannon' || !h.direction) continue
    const d = gridOffsets[h.direction]
    const to = { x: h.x + d.x * .38, y: h.y + d.y * .38 }
    const shot = shots.get(h.sourceId)
    if (shot) shot.to = to
    else shots.set(h.sourceId, { from: { x: h.x - d.x * .68, y: h.y - d.y * .68 }, to, progress: 1 })
  }
  return [...shots.values()]
}

export function createFerryTimeline(travelMs: number) {
  let current: FerryFrame | undefined
  let elapsed = 0, last = 0, firedAt = -Infinity
  let pulses: FerryPulse[] = []
  let events: { burst: FerryBurst; start: number; duration: number }[] = []

  function clear() {
    current = undefined
    elapsed = 0
    firedAt = -Infinity
    pulses = []
    events = []
  }

  function clock(now: number) {
    if (current && !current.paused) elapsed += Math.max(0, now - last)
    last = now
  }

  function prepare(next: FerryFrame, now: number) {
    const prev = current
    const step = next.turn - (prev?.turn ?? 0)
    const reset = !prev || next.mode !== prev.mode || step < 0 || step > 1
      || (step === 0 && prev.outcome !== undefined && !next.outcome)
    if (reset) clear()
    clock(now)
    current = next
    pulses = bridgePulses(next.hazards)
    if (reset) return true
    function burst(kind: FerryBurst['kind'], at: Position, color = colors[kind], delay = 0, from?: Position) {
      const duration = kind === 'step' ? 260 : kind === 'board' ? 680 : 435
      events.push({ burst: { kind, color, x: at.x, y: at.y, from, age: 0 }, start: now + delay, duration })
    }
    if (next.mode === 'edit' && next.layout && prev.layout && next.layout !== prev.layout) {
      events = []
      if (!same(next.layout.wall, prev.layout.wall)) burst('wall', next.layout.wall)
      for (const [i, cell] of next.layout.batteries.entries()) {
        if (!same(cell, prev.layout.batteries[i])) burst('place', cell, batteryTint(i))
      }
    }
    if (step === 1) {
      firedAt = now
      const moved = !same(prev.player, next.player)
      if (moved && next.outcome !== 'hit')
        burst('step', next.player, next.rival ? '#ffb875' : colors.step, 0, prev.player)
      else if (next.waiting && !next.outcome) burst('wait', next.player)
      if (next.layout && next.items) {
        for (const item of prev.items ?? []) {
          if (next.items.some(other => other.id === item.id)) continue
          const index = next.layout.batteries.findIndex(cell => same(cell, item))
          if (index >= 0) burst('pick', item, batteryTint(index))
        }
      }
      if (next.outcome === 'hit') {
        const shot = pulses.find(({ from, to }) => from.x === to.x ? from.x === next.player.x : from.y === next.player.y)
        const delay = shot ? pulseMs * Math.hypot(next.player.x - shot.from.x, next.player.y - shot.from.y)
          / Math.hypot(shot.to.x - shot.from.x, shot.to.y - shot.from.y) : 0
        burst('hit', next.player, colors.hit, delay)
      }
      // Each racer can finish early and hold its last pose on the shared clock.
      if (next.outcome === 'board' && prev.outcome !== 'board')
        burst('board', next.dock, colors.board, next.mode === 'crossing' && moved ? travelMs : 0)
      if (next.outcome === 'miss' && prev.outcome !== 'miss') burst('miss', next.dock)
    }
    if (next.outcome === 'blocked' && prev.outcome !== 'blocked') burst('blocked', next.player)
    return false
  }

  function sample(now: number): FerrySample {
    clock(now)
    const frame = current!
    const bursts: FerryBurst[] = []
    if (events.length) events = events.filter(({ burst, start, duration }) => {
      if (now < start) return true
      burst.age = (now - start) / duration
      if (burst.age >= 1) return false
      bursts.push(burst)
      return true
    })
    const progress = Math.max(0, Math.min(1, (now - firedAt) / pulseMs))
    for (const pulse of pulses) pulse.progress = progress
    const boarded = frame.outcome === 'board', departed = frame.outcome === 'miss'
    const moving = events.length > 0 || (pulses.length > 0 && progress < 1) || (!frame.paused && !boarded && !departed)
    return { dock: frame.dock, seconds: elapsed / 1000, moving, boarded, departed, pulses, bursts }
  }
  return { prepare, sample, clear }
}
