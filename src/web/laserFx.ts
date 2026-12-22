import { gridOffsets } from '../shared/gridDevices'
import type { Position } from '../shared/types'
import { rayArms } from './gridDeviceDisplay'
import type { StationFrame } from './station3d/types'

export type LaserPath = { points: (Position & { distance: number })[]; length: number }
const colors = {
  mirror: '#74e8ff', hit: '#ff427b', switch: '#61ffce', off: '#82eaff',
  key: '#ffbc43', door: '#70ffbf', exit: '#ffe075',
}
export type LaserBurst = Position & { kind: keyof typeof colors; color: string; age: number }
const same = (a: Position, b: Position) => a.x === b.x && a.y === b.y

// The engine already records each source's cells in ray order. Use the very
// same outgoing arm as the static hazard, even for a mirror next to a wall.
export function laserPaths({ devices = [], hazards = [] }: StationFrame) {
  const paths: LaserPath[] = []
  for (const source of devices) {
    if (source.kind !== 'laser' || source.status !== 'on') continue
    const cells = hazards.filter(h => h.kind === 'laser' && h.sourceId === source.id)
    if (!cells.at(-1)?.direction) continue
    const dir = gridOffsets[source.direction]
    const points = [{ x: source.x + dir.x * .32, y: source.y + dir.y * .32, distance: 0 }]
    for (const [i, cell] of cells.entries()) {
      const mirror = devices.find(d => d.kind === 'mirror' && same(d, cell))
      const distance = i + 1 - .32
      if (mirror) points.push({ x: cell.x, y: cell.y, distance })
      if (i === cells.length - 1) {
        const out = gridOffsets[rayArms(cell, mirror)[1]]
        points.push({ x: cell.x + out.x * .5, y: cell.y + out.y * .5, distance: distance + .5 })
      }
    }
    paths.push({ points, length: points.at(-1)!.distance })
  }
  return paths
}

export function laserPulse(seconds: number, path: LaserPath) {
  return (seconds * 3.6) % (path.length + 1.6)
}

export function createLaserTimeline(travelMs: number) {
  let previous: StationFrame | undefined
  let paths: LaserPath[] = []
  let events: { burst: LaserBurst; start: number }[] = []
  let elapsed = 0, last = 0

  function clear() {
    previous = undefined
    paths = []
    events = []
    elapsed = 0
  }

  function clock(now: number) {
    if (previous && !previous.laserTrial?.paused) elapsed += Math.max(0, now - last)
    last = now
  }

  function prepare(frame: StationFrame, now: number) {
    const before = previous, trial = frame.laserTrial
    const step = (frame.gridTurn ?? 0) - (before?.gridTurn ?? 0)
    const reset = !before || !trial || before.laserTrial?.mode !== trial.mode || step < 0 || step > 1
    if (reset) clear()
    clock(now)
    previous = frame
    paths = trial ? laserPaths(frame) : []
    if (reset) return true

    const arrival = trial.mode === 'crossing' && frame.activity?.action === 'move' && !frame.activity.failed
      ? travelMs * .8 : 0
    function burst(kind: LaserBurst['kind'], { x, y }: Position) {
      events.push({ burst: { kind, x, y, color: colors[kind], age: 0 }, start: now + arrival })
    }
    if (trial.mode === 'edit') {
      for (const d of frame.devices ?? []) {
        if (d.kind !== 'mirror') continue
        const old = before.devices?.find(other => other.id === d.id)
        if (old?.kind === 'mirror' && (!same(old, d) || old.orientation !== d.orientation)) {
          events = []
          burst('mirror', d)
          elapsed = 0
        }
      }
    } else if (step === 1) {
      for (const d of frame.devices ?? []) {
        const old = before.devices?.find(other => other.id === d.id)
        if (!old || old.status === d.status) continue
        if (d.kind === 'laser' && d.status === 'off') burst('off', d)
        if (d.kind === 'switch' && d.status === 'on') burst('switch', d)
        if (d.kind === 'key' && d.status === 'taken') burst('key', d)
        if (d.kind === 'door' && d.status === 'open') burst('door', d)
      }
      // A finished racer remains on its last cell while the other keeps playing.
      if (trial.hit && !before.laserTrial?.hit) burst('hit', frame.playerPosition)
      else if (!trial.hit && !frame.playerDown && frame.exit && same(frame.playerPosition, frame.exit)
        && !same(before.playerPosition, frame.exit)) burst('exit', frame.exit)
    }
    return false
  }

  function sample(now: number) {
    clock(now)
    const bursts: LaserBurst[] = []
    if (events.length) events = events.filter(({ burst, start }) => {
      if (now < start) return true
      burst.age = (now - start) / (burst.kind === 'exit' ? 650 : 480)
      if (burst.age >= 1) return false
      bursts.push(burst)
      return true
    })
    const moving = events.length > 0 || (paths.length > 0 && !previous?.laserTrial?.paused)
    return { paths, bursts, moving, seconds: elapsed / 1000 }
  }
  return { prepare, sample, clear }
}
