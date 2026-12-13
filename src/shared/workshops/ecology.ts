import type { Locale } from '../types'
import type { Settings, WorkshopRun } from './types'

export const ecologyControls = ['capacity', 'wolves', 'deer']
type Counts = { deer: number; wolves: number }
export type EcologyFrame = Counts & {
  year: number
  capacity: number
  floor: number
  history: Counts[]
  change: { growth: number; eaten: number; wolfDelta: number }
}

// These coefficients describe the fictional reserve. Both species use the same
// beginning-of-year census. The logistic net gain rounds ties toward +infinity.
function changes({ deer, wolves }: Counts, capacity: number) {
  const growth = Math.floor((deer * (capacity - deer) + capacity) / (2 * capacity))
  const eaten = Math.min(deer, 2 * wolves)
  const wolfDelta = !wolves ? 0 : deer >= 14 * wolves ? 1 : deer < 8 * wolves ? -1 : 0
  return { growth, eaten, wolfDelta }
}

export function runEcology(s: Settings): WorkshopRun<EcologyFrame> {
  const bounds: Record<string, [number, number]> = {
    deer: [1, 100], wolves: [0, 12], capacity: [40, 100], floor: [0, 100],
    minDeer: [0, 100], maxDeer: [0, 100], minWolves: [0, 12],
  }
  if (Object.keys(s).length !== Object.keys(bounds).length || s.minDeer > s.maxDeer ||
      Object.entries(bounds).some(([key, [low, high]]) => !Number.isSafeInteger(s[key]) || s[key] < low || s[key] > high)) {
    throw new Error('Invalid reserve conditions or population goals.')
  }
  const { capacity, floor } = s
  let current: Counts = { deer: s.deer, wolves: s.wolves }
  const history = [current]
  const frames: EcologyFrame[] = [{ ...current, year: 0, capacity, floor, history: history.slice(),
    change: { growth: 0, eaten: 0, wolfDelta: 0 } }]
  for (let year = 1; year <= 10; year++) {
    const change = changes(current, capacity)
    current = {
      deer: Math.max(0, current.deer + change.growth - change.eaten),
      wolves: current.wolves + change.wolfDelta,
    }
    history.push(current)
    frames.push({ ...current, year, capacity, floor, history: history.slice(), change })
  }
  const { deer, wolves } = current
  const low = frames.find(f => f.year && f.deer < floor)
  const passed = !low && deer >= s.minDeer && deer <= s.maxDeer && wolves >= s.minWolves
  const result = { zh: `第 10 冬有 ${deer} 只鹿、${wolves} 只狼。`, en: `Winter 10 ends with ${deer} deer and ${wolves} wolves. ` }
  const note = low
    ? { zh: `第 ${low.year} 冬只有 ${low.deer} 只鹿，已低于 ${floor} 只。回看那一年的增长和捕食。`,
      en: `Winter ${low.year} had only ${low.deer} deer, below ${floor}. Compare growth and predation that year.` }
    : wolves < s.minWolves
      ? { zh: '狼群太小。没有狼时不会自己出现新狼，狼太多时又可能吃光猎物。', en: 'Too few wolves remain. A pack cannot grow from zero, and a large pack may run out of prey.' }
      : deer < s.minDeer
        ? { zh: '鹿群偏小。检查栖地承载量和每年被捕食的数量。', en: 'Too few deer remain. Check carrying capacity and losses each winter.' }
        : deer > s.maxDeer
          ? { zh: '鹿群偏大。看看没有狼或草场很大时的增长曲线。', en: 'Too many deer remain. Check how a large habitat or absent predators affect growth.' }
          : { zh: '看看哪几年增长变慢，试着用当时的数量解释。', en: 'Find a year when growth slowed and use the counts to explain why.' }
  return { frames, passed, feedback: { zh: result.zh + note.zh, en: result.en + note.en } }
}

export function ecologyExample(frame: EcologyFrame, locale: Locale) {
  const { deer, wolves } = frame.history[Math.max(0, frame.year - 1)]
  const year = Math.max(1, frame.year)
  return {
    note: locale === 'zh'
      ? `用年初的数量算第 ${year} 冬。K 是鹿的承载量，// 表示向下取整。两群都算完才更新。`
      : `Use the starting counts for winter ${year}. K is deer capacity and // rounds down. Update both populations together.`,
    code: `d, w = ${deer}, ${wolves}
K = ${frame.capacity}
growth = (d * (K - d) + K) // (2 * K)
lost = min(d, 2 * w)
change = 0
if w > 0 and d >= 14 * w:
    change = 1
elif d < 8 * w:
    change = -1
print(max(0, d + growth - lost), w + change)`,
  }
}
