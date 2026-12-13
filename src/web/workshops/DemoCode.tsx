import type { runWorkshop } from '../../shared/workshops'
import type { Locale } from '../../shared/types'
import { bridgeExample } from '../../shared/workshops/bridge'
import { orbitExample } from '../../shared/workshops/orbit'
import { gliderExample } from '../../shared/workshops/glider'
import { ecologyExample } from '../../shared/workshops/ecology'
import { reactionExample } from '../../shared/workshops/reaction'
import { harmonyExample } from '../../shared/workshops/harmony'
import { tr } from '../text'

const sorts = [
  `for i in range(len(row)):
    best = i
    for j in range(i + 1, len(row)):
        if row[j] < row[best]:
            best = j
    row[i], row[best] = row[best], row[i]`,
  `for i in range(1, len(row)):
    while i > 0 and row[i-1] > row[i]:
        row[i-1], row[i] = row[i], row[i-1]
        i -= 1`,
  `def sort(a):
    if len(a) < 2:
        return a
    mid = len(a) // 2
    left = sort(a[:mid])
    right = sort(a[mid:])
    result = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            result.append(left[i])
            i += 1
        else:
            result.append(right[j])
            j += 1
    return result + left[i:] + right[j:]

row = sort(row)`,
  `def sort(a):
    if len(a) < 2:
        return a
    pivot = a[-1]
    i = 0
    for j in range(len(a) - 1):
        if a[j] < pivot:
            a[i], a[j] = a[j], a[i]
            i += 1
    a[i], a[-1] = a[-1], a[i]
    return sort(a[:i]) + [pivot] + sort(a[i+1:])

row = sort(row)`,
  `counts = [0] * bins
for value in row:
    if value > bins:
        raise ValueError("Not enough bins")
    counts[value - 1] += 1
row = []
for i in range(bins):
    row += [i + 1] * counts[i]`,
]

type Props = { run: ReturnType<typeof runWorkshop>; step: number; locale: Locale }

function example({ run, step, locale }: Props) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  switch (run.mode) {
    case 'bridge': return bridgeExample(run.frames[step], locale)
    case 'orbit': return orbitExample(run.frames[step], locale)
    case 'glider': return gliderExample(run.frames[step], locale)
    case 'ecology': return ecologyExample(run.frames[step], locale)
    case 'reaction': return reactionExample(run.frames[step], locale)
    case 'harmony': return harmonyExample(run.frames[step], locale)
    case 'sorter': {
      const { batches, bins } = run.frames[0]
      const { values, method } = batches[0]
      return {
        note: t('对照高亮的两块电池，找出程序里比较电量的那一行。计数排序只按格号读写。', 'Find the line that compares the two highlighted values. Counting sort uses bin indices instead.'),
        code: 'row = [' + values.join(', ') + ']\n' + (method === 4 ? 'bins = ' + bins.length + '\n' : '') + sorts[method] + '\nprint(row)',
      }
    }
    case 'town': {
      const { signs, volts } = run.frames[0]
      return {
        note: t('按店铺顺序算每盏灯的毫安数，再把招牌的用电量加到对应线路。0 代表北线，1 代表南线。', 'Calculate milliamps per lamp, then add each sign’s demand to its line. North is 0 and south is 1.'),
        code: `volts = ${volts}
shops = [
${signs.map(sign => '    (' + sign.ohms + ', ' + (sign.parallel ? 'True' : 'False') + ', ' + sign.line + '),').join('\n')}
]
load = [0, 0]
for ohms, parallel, line in shops:
    v = volts if parallel else volts / 2
    ma = 1000 * v / ohms
    print(ma)
    load[line] += 2 * ma if parallel else ma
print(load)`,
      }
    }
    case 'traffic': {
      const { cycle, green, offset, shift } = run.frames[0]
      const dual = shift.travel > 0
      return {
        note: dual ? t('对照两行箭头。True 表示主路绿灯，False 表示支路绿灯。', 'Compare the two rows of arrows. True means main green, False means side green.')
          : t('主路每拍先把刚到的车放到队尾，绿灯再放行队头。看看还剩多少辆。', 'At each tick, add arrivals to the main queue, then release its first van on green. Check the queue length.'),
        code: `cycle = ${cycle}
green = ${green}
${dual ? 'offset = ' + offset : 'arrivals = [' + shift.main.join(', ') + ']\nqueue = []'}
for tick in range(1, ${shift.duration + 1}):
    a = (tick - 1) % cycle < green
    ${dual ? 'b = (tick - 1 - offset) % cycle < green\n    print(a, b)' : 'for van, time in enumerate(arrivals):\n        if time == tick:\n            queue.append(van)\n    if a and queue:\n        queue.pop(0)\n    print(len(queue))'}`,
      }
    }
    case 'training': {
      const training = run.frames.slice(0, step + 1).findLast(f => f.phase === 'train') ?? run.frames.find(f => f.phase === 'train')
      const move = training?.moves.at(-1)
      if (!training || !move?.update) return
      return {
        note: t('看训练第 ' + training.trained + ' 趟的这次更新。到终点或提前停靠时，下一站的贡献是 0。测试阶段不再更新。', 'One update from trip ' + training.trained + '. Delivery or parking sets the next contribution to zero. Testing leaves the table frozen.'),
        code: `old = ${move.estimates[move.action]}
reward = ${move.reward}
best_next = ${move.update.next}
discount = ${training.discount} / 100
target = reward + discount * best_next
new = old + 0.5 * (target - old)
print(round(new, 2))`,
      }
    }
  }
}

export function DemoCode(props: Props) {
  const sample = example(props)
  if (!sample) return null
  return <details className="workshop-code">
    <summary>{tr(props.locale, '对照 Python 示例', 'Compare with Python')}</summary>
    <p>{sample.note}</p>
    <pre><code>{sample.code}</code></pre>
  </details>
}
