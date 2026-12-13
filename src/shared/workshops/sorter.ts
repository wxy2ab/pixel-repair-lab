import type { Localized } from '../types'
import type { Settings, WorkshopRun } from './types'

export const methodNames: Localized[] = [
  { zh: '选择排序', en: 'Selection sort' },
  { zh: '插入排序', en: 'Insertion sort' },
  { zh: '归并排序', en: 'Merge sort' },
  { zh: '快速排序', en: 'Quicksort' },
  { zh: '计数排序', en: 'Counting sort' },
]

const loads = [
  [1, 2, 4, 3, 5, 6], [6, 5, 4, 3, 2, 1], [2, 4, 6, 3, 7, 8], [1, 2, 3, 4, 5, 6, 7, 8],
  [6, 1, 7, 4, 3, 8, 5, 2], [8, 7, 6, 5, 4, 3, 2, 1], [1, 3, 2, 6, 7, 5, 4],
  [3, 1, 2, 3, 2, 1, 1, 3], [1, 2, 4, 1, 2, 1, 4],
  [1, 3, 2, 4, 5, 6, 7], [9, 8, 7, 6, 5, 4, 3, 2], [2, 3, 3, 1, 1, 3, 2],
  [9, 8, 7, 6, 5, 4, 3], [2, 2, 3, 1, 1, 1],
]

export type SortFrame = {
  batches: { values: number[]; method: number }[]
  index: number
  values: number[]
  focus: number[]
  comparisons: number
  budget: number
  bins: number[]
  caption: Localized
  done: boolean
}

export function runSorter(s: Settings): WorkshopRun<SortFrame> {
  const { budget, bins, guess } = s
  const keys = ['batch', 'method', 'budget', 'bins', 'guess', 'batch2', 'method2', 'batch3', 'method3']
  if (Object.keys(s).some(k => !keys.includes(k)) || !Number.isInteger(budget) || budget < 0 || budget > 100 ||
      !Number.isInteger(bins) || bins < 0 || bins > 9 || (guess !== undefined && (!Number.isInteger(guess) || guess < 0 || guess > 100)) ||
      (s.batch3 !== undefined && s.batch2 === undefined)) throw new Error('Invalid sorting settings.')
  const batches: SortFrame['batches'] = []
  for (const suffix of ['', '2', '3']) {
    const batch = s['batch' + suffix]
    const method = s['method' + suffix]
    if (suffix && batch === undefined && method === undefined) continue
    if (!Number.isInteger(batch) || !loads[batch] || !Number.isInteger(method) || !methodNames[method]) throw new Error('Invalid load or sorting method.')
    batches.push({ values: loads[batch], method })
  }
  const frames: SortFrame[] = []
  let comparisons = 0
  for (const [index, { values, method }] of batches.entries()) {
    const row = values.slice()
    const counts = Array<number>(bins).fill(0)
    function record(focus: number[], zh: string, en: string, done = false) {
      frames.push({ batches, index, values: row.slice(), focus, comparisons, budget, bins: counts.slice(), caption: { zh, en }, done })
    }
    function swap(i: number, j: number) {
      const held = row[i]
      row[i] = row[j]
      row[j] = held
    }
    function compare(i: number, j: number, zh: string, en: string) {
      comparisons++
      const sign = row[i] < row[j] ? ' < ' : row[i] > row[j] ? ' > ' : ' = '
      const pair = row[i] + sign + row[j]
      record([i, j], pair + '。' + zh, pair + '. ' + en)
      return row[i] - row[j]
    }
    // Merge into a separate buffer so the unconsumed heads stay visible until the write-back.
    function merge(start: number, end: number) {
      if (end - start <= 1) return
      const mid = Math.floor((start + end) / 2)
      merge(start, mid)
      merge(mid, end)
      const output: number[] = []
      let a = start
      let b = mid
      while (a < mid && b < end) {
        const delta = compare(a, b, '取两队排头中较小的一块。相等时先取左边。', 'Take the smaller front value, left first on ties.')
        output.push(delta <= 0 ? row[a++] : row[b++])
      }
      output.push(...row.slice(a, mid), ...row.slice(b, end))
      row.splice(start, output.length, ...output)
      record(output.map((_, i) => start + i), '把余下的接到队尾，写回合并好的这一段。', 'Append the leftovers and write back the merged run.')
    }
    function quick(lo: number, hi: number) {
      if (lo >= hi) return
      let cut = lo
      for (let j = lo; j < hi; j++) {
        const delta = compare(j, hi, '比末尾基准 ' + row[hi] + ' 小的送到左侧。', 'Move values below the last pivot ' + row[hi] + ' to the left.')
        if (delta < 0) swap(cut++, j)
      }
      swap(cut, hi)
      record([cut], '基准 ' + row[cut] + ' 归位，再分别整理两边。', 'Pivot ' + row[cut] + ' is in place. Sort each side separately.')
      quick(lo, cut - 1)
      quick(cut + 1, hi)
    }

    record([], '先看这批电池的顺序。每比较两块，耗电一格。', 'Inspect the row. Each comparison costs one charge.')
    if (method === 0) {
      for (let i = 0; i < row.length - 1; i++) {
        let best = i
        for (let j = i + 1; j < row.length; j++) {
          if (compare(j, best, '保留较小值，继续找本轮最小的一块。', 'Keep the smaller candidate and continue scanning.') < 0) best = j
        }
        swap(i, best)
        record([i], '本轮最小值 ' + row[i] + ' 归位。', 'Place this pass’s minimum, ' + row[i] + '.')
      }
    } else if (method === 1) {
      for (let i = 1; i < row.length; i++) {
        let j = i
        while (j > 0) {
          if (compare(j - 1, j, '左边更大才交换，否则就停。', 'Swap only if the left value is larger. Otherwise stop.') <= 0) break
          swap(j - 1, j)
          j--
        }
        record([j], '前 ' + (i + 1) + ' 块已经有序。', 'The first ' + (i + 1) + ' are now in order.')
      }
    } else if (method === 2) merge(0, row.length)
    else if (method === 3) quick(0, row.length - 1)
    else {
      for (const [i, value] of row.entries()) {
        if (value > bins) {
          const zh = '没有编号 ' + value + ' 的计数格。换一种方法或增加格子。'
          const en = 'No bin for ' + value + '. Choose a different sort or add bins.'
          record([i], zh, en)
          return { frames, passed: false, feedback: { zh, en } }
        }
        counts[value - 1]++
        record([i], '给 ' + value + ' 号格加一，不用比较两块电池。', 'Add one to bin ' + value + ' without comparing two batteries.')
      }
      let pos = 0
      for (const [i, count] of counts.entries()) {
        if (!count) continue
        row.fill(i + 1, pos, pos + count)
        pos += count
        record(Array.from({ length: count }, (_, k) => pos - k - 1), '按格号写出 ' + count + ' 块电量为 ' + (i + 1) + ' 的电池。',
          'Write ' + count + ' batteries from bin ' + (i + 1) + ' in order.')
      }
    }
    record([], '这批已排好。累计比较 ' + comparisons + ' 次。', 'Batch sorted. Total comparisons so far: ' + comparisons + '.', true)
  }
  const passed = comparisons <= budget && (guess === undefined || guess === comparisons)
  const actual = { zh: '共比较 ' + comparisons + ' 次。', en: comparisons + ' comparisons. ' }
  const note = comparisons > budget
    ? { zh: '超出预算 ' + (comparisons - budget) + ' 格。留意原来的顺序和可用的计数格。', en: 'Over budget by ' + (comparisons - budget) + '. Consider the order and bin capacity.' }
    : !passed
      ? { zh: '预测与实测不同。回看有两块高亮的比较步骤。', en: 'The prediction differs. Replay the comparisons with two highlighted values.' }
      : { zh: '还剩 ' + (budget - comparisons) + ' 格电。这里只计算比较，搬动和写入也需要时间。', en: budget - comparisons + ' charge left. Only comparisons cost charge here. Moves and writes still take time.' }
  return { frames, passed, feedback: { zh: actual.zh + note.zh, en: actual.en + note.en } }
}
