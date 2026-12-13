import type { Settings, WorkshopRun } from './types'

// A ring routes to the upper rail, a diamond to the lower one. The other
// rail pays a small parking bonus but ends the episode without a delivery.
type Rail = 0 | 1
type Pair = [number, number]
type Policy = 0 | 1 | 2 // random, largest immediate reward, frozen Q
type Move = {
  action: Rail
  reward: number
  estimates: Pair
  update?: { explore: boolean; next: number; value: number }
}
type Trip = { route: Rail[]; moves: Move[] }
export type TrainingFrame = Trip & {
  phase: 'ready' | 'train' | 'test'
  policy: Policy
  rounds: number
  discount: number
  quota: number
  trained: number
  deliveries: number
  total: number
  testIndex?: number
  scores?: [number, number, number]
}

function sampler(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Every position sees both signals across the training set. Holding out
// entire sequences tests whether the local rule transfers to new orders.
function splitRoutes(gates: number) {
  const practice: Rail[][] = []
  const tests: Rail[][] = []
  for (let id = 0; id < 2 ** gates; id++) {
    const route = Array.from({ length: gates }, (_, i): Rail => id & (1 << (gates - 1 - i)) ? 1 : 0)
    const batch = route.filter(Boolean).length % 2 ? practice : tests
    batch.push(route)
  }
  return { practice, tests }
}

function shipped(trip: Trip) {
  return trip.moves.at(-1)?.reward === 12
}

function checkSettings(s: Settings) {
  const limits: Record<string, Pair> = {
    gates: [2, 5], policy: [0, 2], rounds: [0, 2048],
    explore: [0, 100], discount: [0, 100], quota: [0, 100],
  }
  if (Object.keys(s).length !== Object.keys(limits).length) throw new Error('Invalid training settings')
  for (const [key, [min, max]] of Object.entries(limits)) {
    if (!Number.isInteger(s[key]) || s[key] < min || s[key] > max) throw new Error(`Invalid training parameter: ${key}`)
  }
}

export function runTraining(s: Settings): WorkshopRun<TrainingFrame> {
  checkSettings(s)
  const { gates, rounds, explore, discount, quota } = s
  const policy = s.policy as Policy
  const { practice, tests } = splitRoutes(gates)
  const q = Array.from({ length: 2 * gates }, (): Pair => [0, 0])
  const trainDraw = sampler(37)
  const testDraw = sampler(7)

  function drive(route: Rail[], driver: Policy | 'learn'): Trip {
    const moves: Move[] = []
    for (const [i, signal] of route.entries()) {
      const estimates = q[2 * i + signal]
      const last = i === gates - 1
      const trying = driver === 'learn' && trainDraw() < explore / 100
      const immediate: Pair = signal === 0 ? [last ? 12 : -1, 2] : [2, last ? 12 : -1]
      let action: Rail
      if (trying || driver === 0) {
        action = (trying ? trainDraw() : testDraw()) < 0.5 ? 0 : 1
      } else {
        const values = driver === 1 ? immediate : estimates
        action = values[1] > values[0] ? 1 : 0
      }
      const reward = immediate[action]
      const terminal = last || action !== signal
      const move: Move = { action, reward, estimates: [...estimates] }
      if (driver === 'learn') {
        const next = terminal ? 0 : Math.max(...q[2 * (i + 1) + route[i + 1]])
        const target = reward + discount / 100 * next
        estimates[action] += 0.5 * (target - estimates[action])
        move.update = { explore: trying, next, value: estimates[action] }
      }
      moves.push(move)
      if (terminal) break
    }
    return { route, moves }
  }

  const setup = { rounds, policy, discount, quota, total: tests.length }
  const frames: TrainingFrame[] = [{
    ...setup, phase: 'ready', route: practice[0], moves: [], trained: 0, deliveries: 0,
  }]
  let deliveries = 0
  for (let i = 0; i < rounds; i++) {
    const trip = drive(practice[i % practice.length], 'learn')
    const win = shipped(trip)
    // Replay real turns at three checkpoints. The unseen turns still update Q.
    if (i === 0 || i === rounds - 1 || (win && !deliveries)) {
      trip.moves.forEach((_, step) => {
        const done = step === trip.moves.length - 1
        frames.push({
          ...setup, phase: 'train', route: trip.route, moves: trip.moves.slice(0, step + 1),
          trained: i + 1, deliveries: deliveries + Number(win && done),
        })
      })
    }
    if (win) deliveries++
  }

  // Evaluate all three policies on identical held-out routes. No exploration
  // or weight updates are performed by the Q policy in this pass.
  const trials = ([0, 1, 2] as const).map(driver => tests.map(route => drive(route, driver)))
  const scores = trials.map(batch => batch.filter(shipped).length) as [number, number, number]
  const failure = trials[policy].findIndex(trip => !shipped(trip))
  const sample = failure < 0 ? tests.length - 1 : failure
  const trip = trials[policy][sample]
  for (let i = 0; i <= trip.moves.length; i++) {
    frames.push({
      ...setup, phase: 'test', route: trip.route, moves: trip.moves.slice(0, i), testIndex: sample + 1,
      trained: rounds, deliveries, scores: i === trip.moves.length ? scores : undefined,
    })
  }

  const passed = failure < 0 && (!quota || (rounds > 0 && deliveries * 100 >= rounds * quota))
  const result = `${scores[policy]}/${tests.length}`
  function feedback() {
    if (passed) return {
      zh: `新路线送达 ${result}。测试时 Q 表保持不变，机器人学会了根据路口和信号选路。`,
      en: `Delivered on ${result} new routes. With the Q-table frozen, the robot used each junction and signal to choose its lane.`,
    }
    if (failure < 0) return {
      zh: `新路线全通，训练却只送达 ${deliveries}/${rounds}。要达到 ${quota}%，试着多用学到的路线，或增加训练趟数。`,
      en: `All test routes passed, but only ${deliveries}/${rounds} practice deliveries succeeded. To reach ${quota}%, use learned routes more often or train longer.`,
    }
    if (policy !== 2) return {
      zh: `送达 ${result}。第 ${sample + 1} 条测试路线在第 ${trip.moves.length} 站提前停靠。看看哪种策略把终点的 12 分也算进来了。`,
      en: `Delivered on ${result}. Test ${sample + 1} parked at junction ${trip.moves.length}. Which policy accounts for the 12 points at the end?`,
    }
    let value = 12
    for (let i = 1; i < gates; i++) value = -1 + value * discount / 100
    if (value <= 2) return {
      zh: `送达 ${result}。按当前折扣算，走完全程在起点只值 ${value.toFixed(2)} 分，停靠就有 2 分。试着提高折扣。`,
      en: `Delivered on ${result}. The full trip is worth ${value.toFixed(2)} at the start, versus 2 for parking. Try a higher discount.`,
    }
    return {
      zh: `送达 ${result}。第 ${trip.moves.length} 站还会选停靠。训练中跑完全程 ${deliveries} 次，增加训练趟数或探索机会，让终点奖励传回前几站。`,
      en: `Delivered on ${result}. The robot still parks at junction ${trip.moves.length}. It completed ${deliveries} training trips. Try more trips or exploration to carry the final reward back.`,
    }
  }
  return { frames, passed, feedback: feedback() }
}
