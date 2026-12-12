// Adapted from OpenGame's Sky Runner, fixed to the original arcade tuning.
import { arcadeRandom } from './arcadeRandom'

export const SKY_RUN_SECONDS = 60
export const SKY_SHIELDS = 3
export const SKY_REPAIR_STREAK = 5
export type Lane = 0 | 1 | 2
export type Pickup = 'barrier' | 'drone' | 'coin' | 'boost'
export type RunnerPhase = 'ready' | 'running' | 'paused' | 'won' | 'lost'
export type TrackObject = { lane: Lane; z: number; kind: Pickup; checked: boolean; touched?: boolean }
type TrackRow = { at: number; tiles: { lane: Lane; kind: Pickup }[] }
type SkyCourse = { rows: TrackRow[]; finish: number; coinGoal: number; speed: number }
export type SkyRun = {
  phase: RunnerPhase; lane: Lane; elapsed: number; distance: number; coins: number; hits: number
  boost: number; invulnerable: number; spawn: number; objects: TrackObject[]
  streak: number; longest: number; repairs: number; repairAt: number
  lastEvent: Pickup | null; eventAt: number; course?: SkyCourse; row: number
}
export function skyCourse(level: number): SkyCourse {
  const random = arcadeRandom(Math.imul(level, 1299709) + 7499)
  const tier = Math.floor((level - 1) / 10)
  const rows: TrackRow[] = []
  let at = 70, safe: Lane = 1, coinCount = 0
  const count = 12 + tier * 4 + (level - 1) % 5
  for (let i = 0; i < count; i++) {
    // Every row has a reward lane. Repeating turns, slaloms and straights
    // give each route a rhythm; later courses also close the second lane.
    if (i % 4 === 0 || random() < .58) safe = skyLane((safe + 1 + Math.floor(random() * 2)) % 3)
    const pickup: Pickup = i > 0 && (i + level) % 7 === 0 ? 'boost' : 'coin'
    const tiles: TrackRow['tiles'] = [{ lane: safe, kind: pickup }]
    if (pickup === 'coin') coinCount++
    const other = skyLane((safe + 1 + Math.floor(random() * 2)) % 3)
    if (i > 1 || tier) tiles.push({ lane: other, kind: random() < .3 ? 'drone' : 'barrier' })
    if (tier >= 2 && (i + level) % (6 - tier) === 0) tiles.push({ lane: skyLane(3 - safe - other), kind: 'drone' })
    at += 77 - tier * 5 + Math.floor(random() * 27)
    rows.push({ at, tiles })
  }
  return { rows, finish: at + 64, coinGoal: Math.ceil(coinCount * (.35 + .09 * tier)), speed: .34 + .025 * tier }
}
export function newSkyRun(level?: number): SkyRun {
  return { phase: 'ready', lane: 1, elapsed: 0, distance: 0, coins: 0, hits: 0, boost: 0,
    streak: 0, longest: 0, repairs: 0, repairAt: -10,
    invulnerable: 0, spawn: .5, objects: [], lastEvent: null, eventAt: -10, row: 0,
    course: level ? skyCourse(level) : undefined }
}
export const skyLane = (index: number): Lane => Math.max(0, Math.min(2, Math.floor(index))) as Lane
export const skyScore = (run: SkyRun) => Math.floor(run.distance) + 10 * run.coins
export const skyShields = (run: SkyRun) => SKY_SHIELDS - run.hits + run.repairs
export const skySpeed = (run: SkyRun) => (run.course?.speed ?? .31) + run.elapsed * .004 + (run.boost > 0 ? .15 : 0)

/** Use the nearest visible row only. Cleared objects behind the rider can still be on screen. */
export function skyApproach(run: SkyRun) {
  const lanes: (Pickup | null)[] = [null, null, null]
  let nearest = -Infinity
  for (const object of run.objects) {
    if (object.checked || object.z < nearest) continue
    if (object.z > nearest) lanes.fill(null)
    nearest = object.z
    lanes[object.lane] = object.kind
  }
  if (!Number.isFinite(nearest)) return null
  return { lanes, distance: Math.ceil((.88 - nearest) * 120) }
}

function spawnRow(run: SkyRun, random: () => number) {
  const block = skyLane(random() * 3)
  if (run.elapsed >= 5) {
    run.objects.push({ lane: block, z: 0, kind: random() < .35 ? 'drone' : 'barrier', checked: false })
  }
  const reward = skyLane((block + 1 + Math.floor(random() * 2)) % 3)
  run.objects.push({ lane: reward, z: 0, kind: random() < .16 ? 'boost' : 'coin', checked: false })
  run.spawn += run.elapsed < 5 ? 1 : run.elapsed < 15 ? .95 * 1.9 : .95 - Math.min(.28, (run.elapsed - 15) * .004)
}

/** Advance one frame. Objects meet the rider at z=.88 and each encounter resolves once. */
export function stepSkyRun(run: SkyRun, seconds: number, random = Math.random) {
  if (run.phase !== 'running' || seconds <= 0) return
  const course = run.course
  const dt = course ? seconds : Math.min(seconds, SKY_RUN_SECONDS - run.elapsed)
  run.elapsed += dt
  run.boost = Math.max(0, run.boost - dt)
  run.invulnerable = Math.max(0, run.invulnerable - dt)
  const step = Math.min(skySpeed(run) * dt, course ? (course.finish - run.distance) / 120 : Infinity)
  if (course) {
    while (run.row < course.rows.length && course.rows[run.row].at <= run.distance + (step + .88) * 120) {
      const row = course.rows[run.row++]
      const z = .88 + (run.distance - row.at) / 120
      for (const tile of row.tiles) run.objects.push({ ...tile, z, checked: false })
    }
  } else {
    run.spawn -= dt
    if (run.spawn <= 0) spawnRow(run, random)
  }
  run.distance += step * 120
  for (const object of run.objects) {
    object.z += step
    if (object.checked || object.z < .88) continue
    object.checked = true
    const reward = object.kind === 'coin' || object.kind === 'boost'
    if (reward && object.lane !== run.lane) run.streak = 0
    if (object.lane !== run.lane) continue
    object.touched = true
    if (reward) {
      if (object.kind === 'coin') run.coins++
      else run.boost = 4
      run.streak++
      run.longest = Math.max(run.longest, run.streak)
      if (run.streak % SKY_REPAIR_STREAK === 0 && skyShields(run) < SKY_SHIELDS) {
        run.repairs++
        run.repairAt = run.elapsed
      }
    } else {
      if (run.invulnerable > 0) continue
      run.hits++; run.streak = 0; run.boost = 0; run.invulnerable = 1.1
      if (skyShields(run) <= 0) run.phase = 'lost'
    }
    run.lastEvent = object.kind; run.eventAt = run.elapsed
    if (run.phase === 'lost') return
  }
  run.objects = run.objects.filter(object => object.z < 1.16)
  if (course) {
    if (run.distance >= course.finish) run.phase = run.coins >= course.coinGoal ? 'won' : 'lost'
  } else if (run.elapsed >= SKY_RUN_SECONDS) run.phase = 'won'
}
