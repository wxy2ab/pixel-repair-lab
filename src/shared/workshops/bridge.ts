import type { Locale, Localized } from '../types'
import type { Settings, WorkshopRun } from './types'

export const bridgeControls = ['rise', 'brace', 'tie', 'prediction']

export type BridgeFrame = {
  stage: 'ready' | 'load' | 'supports' | 'members' | 'test'
  load: number
  rise: number
  brace: number
  tie: number
  support: number
  compression: number
  tension: number
  budget?: number
  cost: number
  caption: Localized
}

export function bridgeReading(value: number) {
  return Number(value.toFixed(2)).toString()
}

// Ideal pin joints, negligible member weight and a single load at the lower centre joint.
// See https://engineeringstatics.org/Chapter_06-trusses.html for the method of joints.
export function runBridge(s: Settings): WorkshopRun<BridgeFrame> {
  const { load, rise, brace, tie, prediction, budget } = s
  const bounds: Record<string, [number, number]> = {
    load: [2, 24], rise: [2, 5], brace: [1, 30], tie: [1, 30], prediction: [0, 24], budget: [1, 70],
  }
  if (['load', 'rise', 'brace', 'tie'].some(k => !Object.hasOwn(s, k)) ||
    Object.entries(s).some(([k, v]) => !Object.hasOwn(bounds, k) || !Number.isInteger(v) || v < bounds[k][0] || v > bounds[k][1])) {
    throw new Error('Invalid bridge settings.')
  }
  const support = load / 2
  const tension = support * 4 / rise
  const compression = Math.hypot(support, tension)
  const cost = 2 * rise + brace + tie
  const frames: BridgeFrame[] = []
  function frame(stage: BridgeFrame['stage'], zh: string, en: string) {
    frames.push({ stage, load, rise, brace, tie, support, tension, compression, budget, cost, caption: { zh, en } })
  }
  frame('ready', '理想模型只算桥中央的静载。全桥跨 8 格，每半跨 4 格，中央吊杆足够强。', 'Only the static centre load counts. Each half spans 4 squares. The central hanger can carry the load.')
  frame('load', '吊杆把中央的 ' + load + ' N 载荷传到顶点。顶点压向两根斜杆。', 'The hanger transfers ' + load + ' N to the apex. Both diagonals are compressed.')
  frame('supports', '左右对称，每端支座向上托住 ' + load + ' ÷ 2 = ' + support + ' N。', 'Symmetry splits the reaction. Each support pushes up with ' + load + ' ÷ 2 = ' + support + ' N.')
  frame('members', '斜杆的水平分力和竖直分力之比是 4 ÷ ' + rise + '。每段底杆要拉住 ' +
    support + ' × 4 ÷ ' + rise + ' ≈ ' + bridgeReading(tension) + ' N。',
    'The horizontal to vertical ratio is 4 ÷ ' + rise + '. Each tie carries ' + support + ' × 4 ÷ ' + rise + ' ≈ ' + bridgeReading(tension) + ' N.')
  const force = bridgeReading(compression)
  frame('test', '把竖直和水平两个分力按勾股定理合成，每根斜杆受压约 ' + force + ' N。按未取整的数核对上限。',
    'Combine the vertical and horizontal components with Pythagoras. Each diagonal carries about ' + force + ' N. Checks use unrounded values.')
  const failure: Localized | undefined = prediction !== undefined && prediction !== support
    ? { zh: '每端实际托住 ' + support + ' N。两个支座向上的力加起来，才是整箱的重量。', en: 'Each support carries ' + support + ' N. Both upward reactions together balance the load.' }
    : compression > brace
      ? { zh: '每根斜杆约需承受 ' + force + ' N，超过 ' + brace + ' N 上限。留意桁架高度和斜杆等级。', en: 'Each diagonal needs about ' + force + ' N, above its ' + brace + ' N limit. Check the height and diagonal rating.' }
      : tension > tie
        ? { zh: '底杆受拉约 ' + bridgeReading(tension) + ' N，超过 ' + tie + ' N 上限。看看怎样减小水平分力或提高上限。', en: 'Each tie needs about ' + bridgeReading(tension) + ' N, above its ' + tie + ' N limit. Reduce the horizontal force or increase the rating.' }
        : budget !== undefined && cost > budget
          ? { zh: '杆件都够强，材料还超出 ' + (cost - budget) + ' 点。找找余量大的杆件。', en: 'Both ratings work, but the bridge costs ' + (cost - budget) + ' extra points. Look for an oversized member.' }
          : undefined
  return { frames, passed: !failure, feedback: failure ?? {
    zh: '模型通过 ' + load + ' N 静载测试。' + (budget === undefined ? '再观察斜杆和底杆分别承担了什么力。' : '材料还剩 ' + (budget - cost) + ' 点。'),
    en: 'The model supports ' + load + ' N. ' + (budget === undefined ? 'Compare the two kinds of member force.' : budget - cost + ' material points remain.'),
  } }
}

export function bridgeExample(frame: BridgeFrame, locale: Locale) {
  const { load, rise, brace, tie, budget } = frame
  const check = budget === undefined ? 'print(strong)' : `cost = 2 * rise + ${brace} + ${tie}
print(cost, strong and cost <= ${budget})`
  return {
    note: locale === 'zh' ? '先算每端向上的力，再求底杆拉力和斜杆压力。' + (budget === undefined ? '最后核对两种杆件的上限。' : '两种杆件都够强且费用在预算内，才输出 True。')
      : 'Find each reaction, tie tension and diagonal compression. ' + (budget === undefined ? 'Check both ratings.' : 'True means both ratings and the budget work.'),
    code: `from math import hypot
load = ${load}
rise = ${rise}
up = load / 2
pull = up * 4 / rise
push = hypot(up, pull)
print(up, round(pull, 2), round(push, 2))
strong = pull <= ${tie} and push <= ${brace}
${check}`,
  }
}
