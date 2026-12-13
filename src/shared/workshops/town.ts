import type { Localized } from '../types'
import type { Settings, WorkshopRun } from './types'

const names: Localized[] = [
  { zh: '面包坊', en: 'Bakery' },
  { zh: '书屋', en: 'Bookshop' },
  { zh: '车站', en: 'Depot' },
]

// Each sign consists of two identical ideal resistive lamps. Currents are in mA.
type Sign = {
  name: Localized
  ohms: number
  target: number
  parallel: boolean
  line: number
  lampVolts: number
  lampCurrent: number
  demand: number
}

export type TownFrame = {
  volts: number
  signs: Sign[]
  active: number
  lines: { limit: number; demand: number }[]
  caption: Localized
}

export function runTown(s: Settings): WorkshopRun<TownFrame> {
  const fields = new Set<string>()
  function read(key: string, min: number, max: number) {
    const n = s[key]
    if (!Number.isInteger(n) || n < min || n > max) throw new Error('Invalid town setting: ' + key)
    fields.add(key)
    return n
  }
  const shops = read('shops', 1, names.length)
  const volts = read('volts', 1, 12)
  const limits = [read('north', 1, 2000)]
  if (shops > 1) limits.push(read('south', 1, 2000))
  const signs = names.slice(0, shops).map((name, index): Sign => {
    const i = index + 1
    const ohms = read('ohms' + i, 50, 1000)
    const target = read('target' + i, 1, 240)
    const parallel = read('parallel' + i, 0, 1) === 1
    const line = shops > 1 ? read('line' + i, 0, 1) : 0
    const lampVolts = parallel ? volts : volts / 2
    const lampCurrent = lampVolts * 1000 / ohms
    const demand = parallel ? 2 * lampCurrent : lampCurrent
    return { name, ohms, target, parallel, line, lampVolts, lampCurrent, demand }
  })
  for (const key of Object.keys(s)) if (!fields.has(key)) throw new Error('Unknown town setting: ' + key)

  const frames: TownFrame[] = []
  const demand = limits.map(() => 0)
  function record(active: number, caption: Localized) {
    const lines = limits.map((limit, index) => ({ limit, demand: demand[index] }))
    frames.push({ volts, signs, active, lines, caption })
  }
  record(0, {
    zh: shops === 1 ? '招牌里有两盏相同的灯。先猜猜每盏灯分到几伏，再试着点灯。' : '黄字标着每盏灯的目标电流。先分配线路，再看各店依次开灯。',
    en: shops === 1 ? 'The two lamps match. Predict the voltage across each before switching on.' : 'Check the target per lamp. Assign lines and watch the shops switch on in order.',
  })
  for (const [index, sign] of signs.entries()) {
    const { line, lampVolts, ohms, parallel, lampCurrent, name } = sign
    demand[line] += sign.demand
    const formula = lampVolts + ' V ÷ ' + ohms + ' Ω = ' + townReading(lampCurrent) + ' mA'
    record(index + 1, {
      zh: name.zh + (parallel ? '并联，两盏灯各得全电压。' : '串联，两盏灯平分电压。') + '每盏预计 ' + formula + '。',
      en: name.en + (parallel ? ' in parallel. Each gets full voltage.' : ' in series. Each gets half the voltage.') + ' Expected per lamp, ' + formula + '.',
    })
  }
  const overloaded = demand.findIndex((load, i) => load > limits[i])
  const miss = signs.find(sign => sign.lampCurrent !== sign.target)
  let feedback: Localized
  if (overloaded >= 0) {
    const line = shops === 1 ? { zh: '线路', en: 'The line' }
      : overloaded === 0 ? { zh: '北线', en: 'North' } : { zh: '南线', en: 'South' }
    const load = townReading(demand[overloaded])
    const limit = limits[overloaded]
    const hint = miss
      ? { zh: `先调好${miss.name.zh}的灯，每盏预计 ${townReading(miss.lampCurrent)} mA，目标是 ${miss.target} mA。`,
        en: `Check the ${miss.name.en} lamps first. Each would draw ${townReading(miss.lampCurrent)} mA instead of ${miss.target} mA.` }
      : shops === 1
        ? { zh: '串联时两灯共用一股电流。', en: 'In series, the same current flows through both lamps.' }
        : { zh: '把部分负载分给另一条线。', en: 'Move some demand to the other line.' }
    feedback = {
      zh: `${line.zh}需要 ${load} mA，超过 ${limit} mA，已暂停供电。` + hint.zh,
      en: `${line.en} needs ${load} mA, above its ${limit} mA limit. Power paused. ` + hint.en,
    }
  } else if (miss) {
    const actual = townReading(miss.lampCurrent)
    feedback = {
      zh: `${miss.name.zh}每盏灯是 ${actual} mA，目标是 ${miss.target} mA。` + (miss.lampCurrent < miss.target ? '每盏灯需要更大的电流。' : '每盏灯需要更小的电流。'),
      en: `${miss.name.en} draws ${actual} mA per lamp. Aim for ${miss.target} mA. ` + (miss.lampCurrent < miss.target ? 'Increase the current per lamp.' : 'Reduce the current per lamp.'),
    }
  } else {
    feedback = {
      zh: `${shops * 2} 盏灯都达到了目标电流，线路没有过载。`,
      en: `All ${shops * 2} lamps draw their target current. No line is overloaded.`,
    }
  }
  record(shops, {
    zh: shops === 1 ? (signs[0].parallel ? '并联时，线路供给两盏灯的电流之和。' : '串联只有一条路。流过两盏灯和线路的电流相同。') : '同一条线上的各家招牌并联。将它们需要的电流相加，再和这条线的上限比较。',
    en: shops === 1 ? (signs[0].parallel ? 'In parallel, add the two lamp currents to find the line demand.' : 'One path in series means the line and both lamps carry the same current.') : 'Signs on one line are in parallel. Add their demands and compare the sum with that line’s limit.',
  })
  return { frames, passed: overloaded === -1 && !miss, feedback }
}

export function townReading(value: number) {
  return Number(value.toFixed(2)).toString()
}
