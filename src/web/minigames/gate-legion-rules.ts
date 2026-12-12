// Adapted from nexu-io/opengame, Gate Legion (Apache-2.0), revision 7d74b94.
import { arcadeRandom } from './arcadeRandom'
export const gateLegionCourse = [
  ['+10', '−5'], ['÷2', '×2'], ['−8', '+18'], ['×2', '÷3'],
  ['+22', '−15'], ['÷2', '×2'], ['−20', '+16'], ['×2', '÷2'],
] as const
export type GateOperation = `${'+' | '−' | '×' | '÷'}${number}`
type GatePair = readonly [GateOperation, GateOperation]
type Course = { pairs: readonly GatePair[]; initialArmy: number; garrison: number; finish: number }
export type LegionPhase = 'ready' | 'march' | 'battle' | 'won' | 'lost'
export const marchSpeed = 92
export const gateDistance = (index: number) => 630 + 410 * index
export const campDistance = gateDistance(gateLegionCourse.length - 1) + 170

export function passLegionGate(army: number, operation: GateOperation) {
  const quantity = Number(operation.slice(1))
  const result = operation.startsWith('+') ? army + quantity : operation.startsWith('−') ? army - quantity
    : operation.startsWith('×') ? army * quantity : Math.floor(army / quantity)
  return Math.max(0, Math.min(999, result))
}
const largestArmy = gateLegionCourse.reduce((n, gates) => Math.max(...gates.map(op => passLegionGate(n, op))), 12)
export const legionGarrison = Math.floor(largestArmy * .72)
const originalCourse: Course = { pairs: gateLegionCourse, initialArmy: 12, garrison: legionGarrison, finish: campDistance }

export function legionCourse(level: number): Course {
  const random = arcadeRandom(Math.imul(level, 104729) + 5017)
  const tier = Math.floor((level - 1) / 10)
  const count = 4 + tier + Math.floor((level - 1) % 10 / 3)
  const initialArmy = 6 + Math.floor(random() * 13)
  let strongest = initialArmy
  const pairs: GatePair[] = []
  for (let gate = 0; gate < count; gate++) {
    const amount = 4 + Math.floor(random() * (9 + level / 3))
    let pair: GatePair
    if (gate % 3 === 2) {
      // Two tolls. Which costs fewer troops depends on the army at this gate.
      pair = [`−${Math.max(2, Math.round(strongest * (.32 + random() * .34)))}`, '÷2']
    } else if (gate % 3 === 1) {
      pair = [`+${Math.round(strongest * (.6 + random() * .9))}`, '×2']
    } else {
      pair = [`+${amount}`, gate === 0 || tier < 2 ? `−${2 + Math.floor(random() * 7)}` : `+${Math.max(1, amount - 4)}`]
    }
    if (random() < .5) pair = [pair[1], pair[0]]
    pairs.push(pair)
    strongest = Math.max(...pair.map(op => passLegionGate(strongest, op)))
  }
  return { pairs, initialArmy, finish: gateDistance(count - 1) + 170,
    garrison: Math.min(strongest - 1, Math.floor(strongest * (.55 + .08 * tier + random() * .05))) }
}
export type LegionRun = {
  course: Course; phase: LegionPhase; x: number; army: number; enemies: number; gates: number; distance: number
  enteringArmy: number; battleSeconds: number
  crossings: { op: GateOperation; prior: number; army: number; x: number; other: GateOperation; alternate: number }[]
}
export function createLegionRun(level?: number): LegionRun {
  const course = level ? legionCourse(level) : originalCourse
  return { course, phase: 'ready', x: 180, army: course.initialArmy, enemies: course.garrison, gates: 0, distance: 0, enteringArmy: 0, battleSeconds: 0, crossings: [] }
}
export function steerLegion(run: LegionRun, x: number) {
  if (run.phase === 'march' || run.phase === 'ready') run.x = Math.max(62, Math.min(298, x))
}
export function stepLegion(run: LegionRun, seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return
  const { pairs, garrison, finish } = run.course
  if (run.phase === 'march') {
    const travel = seconds * marchSpeed
    const next = Math.min(finish, run.distance + travel)
    while (run.gates < pairs.length && gateDistance(run.gates) <= next) {
      const distance = gateDistance(run.gates)
      const prior = run.army, pair = pairs[run.gates]
      const op = pair[run.x < 180 ? 0 : 1], other = pair[run.x < 180 ? 1 : 0]
      run.army = passLegionGate(prior, op)
      run.crossings.push({ op, prior, army: run.army, x: run.x, other, alternate: passLegionGate(prior, other) })
      run.gates++
      if (!run.army) { run.distance = distance; run.phase = 'lost'; return }
    }
    seconds = Math.max(0, (run.distance + travel - next) / marchSpeed)
    run.distance = next
    if (next < finish) return
    run.enteringArmy = run.army
    run.phase = 'battle'
  }
  if (run.phase !== 'battle') return
  run.battleSeconds += seconds
  const casualties = Math.min(run.enteringArmy, garrison, Math.floor(Math.max(run.enteringArmy, garrison) * run.battleSeconds / 3))
  run.army = run.enteringArmy - casualties
  run.enemies = garrison - casualties
  if (!run.army || !run.enemies) run.phase = run.army > run.enemies ? 'won' : 'lost'
}
