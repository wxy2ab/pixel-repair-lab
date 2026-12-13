import type { Locale, Localized } from '../types'
import type { Settings, WorkshopRun } from './types'

export const gliderControls = ['speed', 'loops', 'returnSpeed']

// Fictional glider in still air. The sink curve and net thermal lift are classroom data.
// Glide geometry: https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-to-drag-l-d-ratio/
export const sinkRates: Record<number, number> = { 10: 1, 15: 1.75, 20: 3 }

type Point = { x: number; altitude: number }
export type GliderFrame = {
  stage: 'ready' | 'glide' | 'circle' | 'ground' | 'home'
  speed: number
  returnSpeed: number
  start: number
  lift: number
  loops: number
  distance: number
  deadline: number
  reserve: number
  seconds: number
  path: Point[]
  caption: Localized
}

export function runGlider(s: Settings): WorkshopRun<GliderFrame> {
  const { start, speed, legs, loops, lift, reserve, deadline, returnSpeed = speed } = s
  const bounds: Record<string, [number, number]> = {
    start: [10, 150], legs: [3, 8], speed: [10, 20], loops: [0, 5], lift: [0, 15],
    reserve: [1, 60], deadline: [1, 150], returnSpeed: [10, 20],
  }
  if (Object.keys(bounds).some(k => k !== 'returnSpeed' && !Object.hasOwn(s, k)) ||
    Object.entries(s).some(([k, v]) => !Object.hasOwn(bounds, k) || !Number.isInteger(v) || v < bounds[k][0] || v > bounds[k][1]) ||
    !Object.hasOwn(sinkRates, speed) || !Object.hasOwn(sinkRates, returnSpeed) ||
    (!lift && (loops || s.returnSpeed !== undefined))) throw new Error('Invalid glider settings.')

  const distance = legs * 120
  const path: Point[] = [{ x: 0, altitude: start }]
  let seconds = 0
  const frames: GliderFrame[] = []
  function record(stage: GliderFrame['stage'], zh: string, en: string) {
    frames.push({ stage, speed, returnSpeed, start, lift, loops, distance, reserve, deadline, seconds, path: path.slice(), caption: { zh, en } })
  }
  record('ready', '无水平风的虚拟航线，每段 120 米。' + (lift ? '过两段就到热气流，每圈用 5 秒，净升 ' + lift + ' 米。' : '看看不同水平速度每秒下沉多少。'),
    'No horizontal wind. Each leg is 120 m. ' + (lift ? 'Reach the thermal after two legs. Each 5 s circle gains ' + lift + ' m net.' : 'Compare the sink rates at different speeds.'))
  for (let i = 0; i < legs; i++) {
    if (i === 2) {
      for (let k = 1; k <= loops; k++) {
        seconds += 5
        path.push({ x: 240, altitude: path.at(-1)!.altitude + lift })
        record('circle', '盘旋第 ' + k + ' 圈。用掉 5 秒，净升 ' + lift + ' 米，没有沿航线前进。',
          'Circle ' + k + '. Spend 5 s and gain ' + lift + ' m without advancing along the course.')
      }
    }
    const v = i < 2 ? speed : returnSpeed
    const sink = sinkRates[v]
    const time = 120 / v
    const { x, altitude } = path.at(-1)!
    if (altitude <= sink * time) {
      const untilGround = altitude / sink
      seconds += untilGround
      path.push({ x: x + untilGround * v, altitude: 0 })
      record('ground', '第 ' + (i + 1) + ' 段高度降到零，模拟停止。', 'Height hit zero on leg ' + (i + 1) + '. Simulation stopped.')
      break
    }
    seconds += time
    path.push({ x: x + 120, altitude: altitude - sink * time })
    record(i + 1 === legs ? 'home' : 'glide', '第 ' + (i + 1) + ' 段。120 ÷ ' + v + ' = ' + time + ' 秒，下沉 ' + sink + ' × ' + time + ' = ' + sink * time + ' 米。',
      'Leg ' + (i + 1) + '. 120 ÷ ' + v + ' = ' + time + ' s. Height lost is ' + sink + ' × ' + time + ' = ' + sink * time + ' m.')
  }
  const { x, altitude } = path.at(-1)!
  const failure = !altitude
    ? { zh: '飞到 ' + Math.round(x) + ' 米时高度用完了。' + (lift && x > 240 ? '试着在热气流中多盘旋，或减少后半程的高度损失。' : '看看哪种速度飞完一段损失的高度更少。'),
      en: 'Height ran out at ' + Math.round(x) + ' m. ' + (lift && x > 240 ? 'Circle longer or lose less height after the thermal.' : 'Which speed loses less height per leg?') }
    : altitude < reserve
      ? { zh: '飞到了家门口，还缺 ' + (reserve - altitude) + ' 米备用高度。比较各档速度每段的高度损失。',
        en: 'Reached home but missed the reserve by ' + (reserve - altitude) + ' m. Compare the height lost per leg.' }
      : seconds > deadline
        ? { zh: '高度足够，迟到 ' + (seconds - deadline) + ' 秒。' + (lift ? '盘旋和前进都要花时间。' : '试着缩短每段用时。'),
          en: 'Enough height, but ' + (seconds - deadline) + ' s late. ' + (lift ? 'Both circling and gliding use time.' : 'Try a shorter time per leg.') }
        : undefined
  return { frames, passed: !failure, feedback: failure ?? {
    zh: '滑翔机准时飞过家门。用了 ' + seconds + ' 秒，剩余高度 ' + altitude + ' 米。',
    en: 'Crossed the finish on time in ' + seconds + ' s at a height of ' + altitude + ' m.',
  } }
}

export function gliderExample(frame: GliderFrame, locale: Locale) {
  const { start, speed, distance, loops, lift, returnSpeed } = frame
  const thermal = lift ? `    if i == 2:
        height += ${loops} * ${lift}
        seconds += ${loops} * 5
` : ''
  return {
    note: locale === 'zh' ? '每段用时等于距离除以水平速度。高度用完就停，最后输出总秒数和剩余高度。'
      : 'Divide distance by horizontal speed for each leg. Stop at zero height and print the total time and remaining height.',
    code: `height = ${start}
seconds = 0
sink = {10: 1, 15: 1.75, 20: 3}
for i in range(${distance / 120}):
${thermal}    v = ${speed === returnSpeed ? speed : speed + ' if i < 2 else ' + returnSpeed}
    dt = 120 / v
    if height <= sink[v] * dt:
        seconds += height / sink[v]
        height = 0
        break
    seconds += dt
    height -= sink[v] * dt
print(round(seconds, 1), height)`,
  }
}
