import type { Locale } from '../types'
import type { Settings, WorkshopRun } from './types'

export const orbitControls = ['radius', 'ticks', 'reach', 'wait']

type Point = { x: number; y: number }
export type OrbitFrame = {
  time: number
  angle: number
  targetAngle: number
  targetRadius: number
  ship: Point
  station: Point
  path: Point[]
  phase: 'circle' | 'wait' | 'transfer' | 'arrival'
  transfer?: { wait: number; reach: number; flight: number; initialAngle: number }
}

// Scale time and distance so that T² = a³. All angles on the dashboard are degrees.
const rad = Math.PI / 180
const period = (r: number) => r ** 1.5
const wrap = (angle: number) => ((angle % 360) + 360) % 360
const bearing = (r: number, t: number) => wrap(360 * t / period(r))
const polar = (r: number, angle: number): Point => ({ x: r * Math.cos(angle * rad), y: r * Math.sin(angle * rad) })

// The parcel starts at periapsis over the inner ring. Equal time steps cover
// unequal angles, so solve Kepler's equation for eccentric anomaly at each step.
function coast(reach: number, launch: number, fraction: number): Point {
  const a = (4 + reach) / 2
  const e = (reach - 4) / (2 * a)
  const mean = Math.PI * fraction
  let E = mean
  for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E))
  const x = a * (Math.cos(E) - e)
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E)
  const axis = polar(1, launch)
  return { x: x * axis.x - y * axis.y, y: x * axis.y + y * axis.x }
}

export function runOrbit(s: Settings): WorkshopRun<OrbitFrame> {
  const transfer = Object.hasOwn(s, 'station')
  const limits: Record<string, [number, number]> = transfer
    ? { station: [5, 9], phase: [0, 359], wait: [0, 8], reach: [5, 9] }
    : { radius: [4, 9], ticks: [1, 27], goal: [0, 359] }
  if (Object.keys(s).length !== Object.keys(limits).length || Object.entries(limits).some(
    ([key, [min, max]]) => !Number.isSafeInteger(s[key]) || s[key] < min || s[key] > max
  )) throw new Error('Invalid orbit settings.')

  const frames: OrbitFrame[] = []
  if (!transfer) {
    const { radius, ticks, goal } = s
    // Keep at least four points between consecutive quarter turns.
    const steps = Math.ceil(16 * ticks / period(radius))
    for (let i = 0; i <= steps; i++) {
      const time = i * ticks / steps
      const angle = bearing(radius, time)
      frames.push({ time, angle, targetRadius: radius, targetAngle: goal, ship: polar(radius, angle),
        station: polar(radius, goal), phase: 'circle', path: [] })
    }
  } else {
    const { wait, reach, station, phase } = s
    const launch = bearing(4, wait)
    const flight = period((4 + reach) / 2) / 2
    const path = Array.from({ length: 33 }, (_, i) => coast(reach, launch, i / 32))
    for (let i = -2 * wait; i <= 16; i++) {
      const time = wait + (i < 0 ? i / 2 : flight * i / 16)
      const ship = i < 0 ? polar(4, bearing(4, time)) : path[i * 2]
      const angle = wrap(Math.atan2(ship.y, ship.x) / rad)
      const targetAngle = wrap(phase + bearing(station, time))
      frames.push({ time, angle, ship, station: polar(station, targetAngle), path,
        phase: i < 0 ? 'wait' : i < 16 ? 'transfer' : 'arrival', targetRadius: station, targetAngle,
        transfer: { wait, reach, flight, initialAngle: phase } })
    }
  }
  const end = frames.at(-1)!
  const difference = wrap(end.targetAngle - end.angle + 180) - 180
  if (transfer && s.reach !== s.station) {
    return { frames, passed: false, feedback: {
      zh: `快递船到达半径 ${s.reach}，货站在半径 ${s.station}。先让远点落到货站的圆轨道上。`,
      en: `The ship reaches radius ${s.reach}, but the station is at ${s.station}. Match the outer radius first.`,
    } }
  }
  const gap = Number(Math.abs(difference).toFixed(2))
  const passed = Math.abs(difference) <= 1 + 1e-9
  const feedback = passed
    ? { zh: `角度只差 ${gap}°，进入接收区。` + (transfer ? '接驳车接走了包裹。' : '快递船准时经过标记。'),
      en: `Within the receiving zone by a gap of ${gap}°. ` + (transfer ? 'The shuttle picked up the parcel.' : 'The ship passed the marker on time.') }
    : { zh: `还差 ${gap}°。` + (transfer
      ? (difference > 0 ? '货站在船前面，试试在内轨多等一会儿再出发。' : '快递船跑到了货站前面，试试早点出发。')
      : '用经过的拍数除以周期，看看走了几圈。'),
      en: `The gap is ${gap}°. ` + (transfer
        ? (difference > 0 ? 'The station is ahead. Wait longer on the inner orbit.' : 'The ship is ahead. Try an earlier departure.')
        : 'Divide elapsed ticks by the period to find the number of turns.') }
  return { frames, passed, feedback }
}

export function orbitExample(frame: OrbitFrame, locale: Locale) {
  const { targetRadius, transfer, time } = frame
  if (!transfer) return {
    note: locale === 'zh' ? '先算绕一圈的拍数。用走过的圈数乘 360°，再保留不足一圈的角度。' : 'Compute the period, convert elapsed turns into degrees, then remove full turns.',
    code: `radius = ${targetRadius}
ticks = ${time}
period = radius ** 1.5
angle = (360 * ticks / period) % 360
print(round(period, 2), round(angle, 2))`,
  }
  return {
    note: locale === 'zh' ? '用半个椭圆周期算飞行时间。下面两行输出分别是抵达时船和货站的角度。' : 'Fly for half an ellipse period. The outputs are the ship and station angles at arrival.',
    code: `wait = ${transfer.wait}
a = (4 + ${transfer.reach}) / 2
arrival = wait + a ** 1.5 / 2
ship = (45 * wait + 180) % 360
period = ${targetRadius} ** 1.5
station = (${transfer.initialAngle} + 360 * arrival / period) % 360
print(round(ship, 2))
print(round(station, 2))`,
  }
}
