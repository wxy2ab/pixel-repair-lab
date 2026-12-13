import type { Settings, WorkshopRun } from './types'

type Shift = {
  duration: number
  travel: number
  // One tick number per van. Repeated numbers mean simultaneous arrivals.
  main: number[]
  sideA: number[]
  sideB: number[]
  waitLimit?: number
}

const shifts: Shift[] = [
  { duration: 8, travel: 0, main: [1, 1, 2, 5, 5, 6], sideA: [1, 5], sideB: [] },
  { duration: 10, travel: 0, main: [1, 1, 2, 6, 6, 7], sideA: [1, 2, 6, 7], sideB: [], waitLimit: 16 },
  { duration: 12, travel: 0, main: [1, 1, 5, 5, 9, 9], sideA: [2, 2, 6, 6, 10, 10], sideB: [], waitLimit: 12 },
  { duration: 11, travel: 2, main: [1, 2, 5, 6], sideA: [1, 2, 5, 6], sideB: [] },
  { duration: 12, travel: 3, main: [1, 2, 3, 6, 7, 8], sideA: [3, 4, 8], sideB: [1, 2, 6], waitLimit: 6 },
  { duration: 13, travel: 2, main: [1, 1, 2, 6, 6, 7], sideA: [1, 1, 6, 6], sideB: [1, 1, 6, 6], waitLimit: 20 },
  { duration: 16, travel: 3, main: [2, 3, 8, 9, 13], sideA: [1, 2, 3, 7, 8, 9], sideB: [4, 5, 6, 10, 11, 12], waitLimit: 32 },
]

type Junction = {
  mainGreen: boolean
  main: string[]
  side: string[]
  mainWait: number
  sideWait: number
  crossing?: string
}

export type TrafficFrame = {
  tick: number
  shift: Shift
  cycle: number
  green: number
  offset: number
  a: Junction
  b: Junction
  road: { van: string; arrives: number }[]
  delivered: number
  total: number
  wait: number
}

export function mainIsGreen(tick: number, cycle: number, green: number, offset: number) {
  return (tick - 1 + cycle - offset) % cycle < green
}

function arrivals(times: number[], tick: number, prefix: string) {
  return times.flatMap((time, index) => time === tick ? [prefix + (index + 1)] : [])
}

function advance(last: Junction, mainGreen: boolean, incoming: string[], local: string[]): Junction {
  const main = last.main.concat(incoming)
  const side = last.side.concat(local)
  const crossing = (mainGreen ? main : side).shift()
  // Each van still queued after service adds one van-tick. Moving vans never pay.
  return { mainGreen, main, side, crossing, mainWait: last.mainWait + main.length, sideWait: last.sideWait + side.length }
}

export function runTraffic(settings: Settings): WorkshopRun<TrafficFrame> {
  const { scenario, cycle, green, offset } = settings
  const shift = shifts[scenario - 1]
  if (![scenario, cycle, green, offset].every(Number.isSafeInteger) || !shift ||
    cycle < 3 || cycle > 6 || green < 1 || green >= cycle || offset < 0 || offset >= cycle ||
    (!shift.travel && offset !== 0) || Object.keys(settings).length !== 4) {
    throw new Error('Invalid traffic shift, cycle, green duration or offset.')
  }
  const { main, sideA, sideB, travel, duration, waitLimit } = shift
  const total = main.length + sideA.length + sideB.length
  // The preview shows the line-up just before tick 1 releases its first vans.
  const frames: TrafficFrame[] = [{
    tick: 0, shift, cycle, green, offset, total,
    a: { mainGreen: true, main: arrivals(main, 1, 'M'), side: arrivals(sideA, 1, 'A'), mainWait: 0, sideWait: 0 },
    b: { mainGreen: mainIsGreen(1, cycle, green, offset), main: [], side: arrivals(sideB, 1, 'B'), mainWait: 0, sideWait: 0 },
    road: [], delivered: 0, wait: 0,
  }]
  for (let tick = 1; tick <= duration; tick++) {
    const last = frames[tick - 1]
    const a = advance(last.a, mainIsGreen(tick, cycle, green, 0),
      tick === 1 ? [] : arrivals(main, tick, 'M'), tick === 1 ? [] : arrivals(sideA, tick, 'A'))
    const road = last.road.filter(trip => trip.arrives > tick)
    const reachingB = last.road.filter(trip => trip.arrives === tick).map(trip => trip.van)
    const b = advance(last.b, mainIsGreen(tick, cycle, green, offset), reachingB, tick === 1 ? [] : arrivals(sideB, tick, 'B'))
    let delivered = last.delivered
    if (a.crossing) {
      if (a.mainGreen && travel) road.push({ van: a.crossing, arrives: tick + travel })
      else delivered++
    }
    if (b.crossing) delivered++
    const wait = a.mainWait + a.sideWait + b.mainWait + b.sideWait
    frames.push({ tick, shift, cycle, green, offset, total, a, b, road, wait, delivered })
  }
  const { delivered, wait, b } = frames[duration]
  const result = {
    zh: `送达 ${delivered}/${total} 辆，所有车累计等候 ${wait} 拍。`,
    en: `Delivered ${delivered}/${total} vans with ${wait} ticks of total waiting.`,
  }
  const passed = waitLimit === undefined || (delivered === total && wait <= waitLimit)
  const hint = waitLimit === undefined
    ? travel ? { zh: '改动 B 灯延后拍数，对比主路在 B 的等候。', en: 'Change the offset and compare waits on the main road at B.' }
      : { zh: '改变主路绿灯时长，比较两支队伍。', en: 'Change the main green and compare both queues.' }
    : passed ? { zh: '全部准时送达，等候也没超限。', en: 'All vans made it on time within the wait limit.' }
      : b.mainWait > 0 ? { zh: '回看车队到达 B 时的灯色，也记得给支路留时间。', en: 'Check the lights when vans reach B. Leave time for side traffic too.' }
        : { zh: '对照到车节奏，看看哪个方向的车排得更久。', en: 'Compare the arrivals with the signals. Which lane waits longest?' }
  return { frames, passed, feedback: { zh: result.zh + hint.zh, en: result.en + ' ' + hint.en } }
}
