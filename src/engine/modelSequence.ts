import type { ModelExperiment, ModelFrame } from '../shared/modelLab'
import type { Localized } from '../shared/types'

const label = (zh: string, en: string): Localized => ({ zh, en })
const rounded = (value: number) => Number(value.toFixed(4))
const cell = (name: Localized, value: string | number, active = false) => ({ label: name, value: String(value), active })
const frame = (caption: Localized, formula: string, cells: ModelFrame['cells'], columns: number): ModelFrame => ({ caption, formula, cells, columns })
const memory = label('记忆值', 'Hidden state')
const sample = label('当前读数', 'Sample')
const previous = label('上一次记忆', 'Previous state')

function remember(readings: number[], carry: number) {
  let state = 0
  const states = [state]
  const frames = [frame(label('新的一条记录从零开始。', 'A new sequence starts at zero.'), 'h₀ = 0',
    readings.map((n, i) => cell(label(`第 ${i + 1} 拍`, `Tick ${i + 1}`), n)), readings.length)]
  for (const [i, reading] of readings.entries()) {
    const old = state
    state = Math.max(0, carry * old + reading)
    states.push(state)
    const step = frame(label(`第 ${i + 1} 拍把旧记忆和新读数一起送进同一个单元。`, `Tick ${i + 1} feeds the old state and new sample into the same cell.`),
      `h = max(0, ${carry} × ${old} + ${reading}) = ${state}`,
      [cell(previous, old), cell(sample, reading), cell(memory, state, true)], 3)
    step.figure = { kind: 'network', layers: [[cell(previous, old), cell(sample, reading)], [cell(memory, state, true)]] }
    frames.push(step)
  }
  return { states, frames }
}

// Three camera exposures: a vertical edge, a horizontal edge and an isolated bright pixel.
const images = [
  [0, 0, 4, 0, 0, 4, 0, 0, 4],
  [0, 0, 0, 0, 0, 0, 4, 4, 4],
  [0, 0, 0, 0, 4, 0, 0, 0, 0],
]
const kernels = [[-1, 1, -1, 1], [-1, -1, 1, 1], [1, 1, 1, 1]]
export { images as edgeImages }
const corners = [label('左上', 'Top left'), label('右上', 'Top right'), label('左下', 'Bottom left'), label('右下', 'Bottom right')]

function squareCells(values: number[], width: number, active: number[] = [], tone: 'input' | 'weight' | 'output' = 'input') {
  const scale = Math.max(1, ...values.map(Math.abs))
  return values.map((v, i) => {
    const pos = `(${Math.floor(i / width) + 1}, ${i % width + 1})`
    return { ...cell(label(pos, pos), v, active.includes(i)), tone, height: 100 * Math.abs(v) / scale }
  })
}

function windowIndices(origin: number, width: number) {
  return [origin, origin + 1, origin + width, origin + width + 1]
}

function convolve(imageIndex: number, kernelIndex: number, brightness: number) {
  const pixels = images[imageIndex].map(value => value * brightness)
  const kernel = kernels[kernelIndex]
  const values: number[] = []
  const frames = [frame(label('同一枚卷积核会滑过整张底片。', 'The same kernel will slide across the image.'), 'K (2 × 2)', squareCells(kernel, 2, [], 'weight'), 2)]
  for (const origin of [0, 1, 3, 4]) {
    const indices = windowIndices(origin, 3)
    const terms = indices.map((index, k) => kernel[k] * pixels[index])
    const total = terms.reduce((sum, n) => sum + n, 0)
    values.push(total)
    frames.push(frame(label(`第 ${values.length} 个窗口：对应像素乘权重，再相加。`, `Window ${values.length}: multiply matching pixels and weights, then add.`),
      indices.map((index, k) => `(${pixels[index]} × ${kernel[k]})`).join(' + ') + ' = ' + total, squareCells(pixels, 3, indices), 3))
  }
  frames.push(frame(label('四次响应排成一张特征图。', 'The four responses form a feature map.'), '3 × 3 → 2 × 2',
    squareCells(values, 2, [], 'output'), 2))
  return { values, frames }
}

const featureTiles = [
  [0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 2, 2],
  [0, 0, 0, 4, 0, 0, 0, 0, 2, 2, 0, 0, 2, 2, 0, 0],
  [0, 0, 4, 4, 0, 0, 4, 4, 0, 0, 0, 0, 0, 0, 0, 8],
]
const pool = (values: number[], mean: number) => mean ? values.reduce((a, b) => a + b, 0) / values.length : Math.max(...values)

const routeName = label('位置 (列, 行)', 'Position (column, row)')
const reward = label('本步奖励', 'Step reward')
const sumReward = label('累计奖励', 'Total reward')
const future = label('下站最好 Q', 'Best Q at next stop')
const target = label('更新目标', 'Update target')
const near = label('近料箱', 'Near tray')
const far = label('远料箱', 'Far tray')
const moves = [[1, 0], [0, 1], [0, -1], [-1, 0]]
const arrows = ['→', '↓', '↑', '←']

function yardFrame(x: number, y: number) {
  const positions = [label('起点', 'Start'), label('分岔', 'Fork'), label('快递柜', 'Quick dock'), label('转角', 'Corner'), label('坡道', 'Ramp'), label('大货仓', 'Cargo dock')]
  return positions.map((name, i) => cell(name, i === y * 3 + x ? '●' : i === 2 ? '+4' : i === 5 ? '+8' : '·', i === y * 3 + x))
}

export const sequenceExperiments: Record<string, ModelExperiment> = {
  'seq-recurrence': {
    inputs: { first: [-4, 4], middle: [-4, 4], last: [-4, 4], carry: [0, 2], reverse: [0, 1] },
    metrics: { middleState: label('第二拍记忆', 'State at tick two'), finalState: label('最后的记忆', 'Final state') },
    run({ first, middle, last, carry, reverse }) {
      const { frames, states } = remember(reverse ? [last, middle, first] : [first, middle, last], carry)
      return { frames, outputs: { middleState: states[2], finalState: states[3] } }
    },
  },
  'seq-convolution': {
    inputs: { image: [0, 2], kernel: [0, 2], brightness: [1, 3] },
    metrics: { topLeft: corners[0], topRight: corners[1], bottomLeft: corners[2], bottomRight: corners[3] },
    run({ image, kernel, brightness }) {
      const { frames, values: [topLeft, topRight, bottomLeft, bottomRight] } = convolve(image, kernel, brightness)
      return { frames, outputs: { topLeft, topRight, bottomLeft, bottomRight } }
    },
  },
  'seq-pooling': {
    inputs: { tile: [0, 2], mean: [0, 1] },
    metrics: { topLeft: corners[0], topRight: corners[1], bottomLeft: corners[2], bottomRight: corners[3] },
    run({ tile, mean }) {
      const pixels = featureTiles[tile]
      const values: number[] = []
      const frames = [frame(label('每个不重叠的小区各给出一个数。', 'Each non-overlapping patch will contribute one number.'), '4 × 4 → 2 × 2', squareCells(pixels, 4), 4)]
      for (const origin of [0, 2, 8, 10]) {
        const indices = windowIndices(origin, 4)
        const patch = indices.map(i => pixels[i])
        const result = pool(patch, mean)
        values.push(result)
        frames.push(frame(label(`汇总第 ${values.length} 个小区。`, `Pool patch ${values.length}.`),
          mean ? `(${patch.join(' + ')}) ÷ 4 = ${result}` : `max(${patch.join(', ')}) = ${result}`, squareCells(pixels, 4, indices), 4))
      }
      frames.push(frame(label('每个数留下自己的区域，但区域内的精确位置消失了。', 'The pooled values keep their regions but lose the exact positions within a region.'),
        '4 × 4 → 2 × 2', squareCells(values, 2, [], 'output'), 2))
      const [topLeft, topRight, bottomLeft, bottomRight] = values
      return { frames, outputs: { topLeft, topRight, bottomLeft, bottomRight } }
    },
  },
  'seq-inspection': {
    inputs: { reverse: [0, 1], kernel: [0, 2], mean: [0, 1], carry: [0, 2] },
    metrics: { firstFeature: label('第一张的特征', 'First image feature'), finalState: label('序列末记忆', 'Final sequence state') },
    run({ reverse, kernel, mean, carry }) {
      const order = reverse ? [2, 1, 0] : [0, 1, 2]
      const readings: number[] = []
      const frames: ModelFrame[] = []
      for (const [i, image] of order.entries()) {
        const { values } = convolve(image, kernel, 1)
        const reading = pool(values, mean)
        readings.push(reading)
        frames.push(frame(label(`第 ${i + 1} 张底片进入同一台相机。`, `Exposure ${i + 1} enters the same camera.`), 'K (2 × 2) → 4', squareCells(images[image], 3), 3),
          frame(label('池化把四个卷积响应变成一拍读数。', 'Pooling turns four filter responses into one sample.'),
            `${mean ? 'mean' : 'max'}(${values.join(', ')}) = ${reading}`, squareCells(values, 2, [], 'output'), 2))
      }
      const traced = remember(readings, carry)
      return { frames: [...frames, ...traced.frames], outputs: { firstFeature: readings[0], finalState: traced.states[3] } }
    },
  },
  'rl-route': {
    inputs: { first: [0, 3], second: [0, 3], third: [0, 3] },
    metrics: { total: sumReward, steps: label('实际步数', 'Steps taken'), dock: label('到站奖励', 'Dock payout') },
    run({ first, second, third }) {
      let x = 0, y = 0, total = 0, steps = 0, dock = 0
      const frames = [frame(label('检修车从左上角出发。', 'The cart starts in the top-left cell.'), '(1, 1)', yardFrame(x, y), 3)]
      for (const choice of [first, second, third]) {
        const [dx, dy] = moves[choice]
        const nx = x + dx, ny = y + dy
        const bumped = nx < 0 || nx > 2 || ny < 0 || ny > 1
        if (!bumped) { x = nx; y = ny }
        dock = x === 2 ? (y === 0 ? 4 : 8) : 0
        const gain = bumped ? -2 : dock || -1
        steps++
        total += gain
        frames.push(frame(bumped ? label('撞到围栏，停在原格。', 'The fence keeps the cart in its cell.') :
          dock ? label('到站，收到奖励，这一趟结束。', 'The dock pays out and the episode ends.') : label('前进一步，花掉一点电。', 'One move costs one energy point.'),
          `${arrows[choice]}  (${x + 1}, ${y + 1})    r = ${gain}    Σr = ${total}`, yardFrame(x, y), 3))
        if (dock) break
      }
      frames.push(frame(label('检修车交回行程单。', 'The cart returns its trip record.'), `Σr = ${total}`,
        [cell(routeName, `(${x + 1}, ${y + 1})`), cell(sumReward, total, true)], 2))
      return { frames, outputs: { total, steps, dock } }
    },
  },
  'rl-return': {
    inputs: { route: [0, 1], discount: [0, 100], cargo: [4, 12] },
    metrics: { total: sumReward, discounted: label('起点的折扣回报', 'Discounted return at start') },
    run({ route, discount, cargo }) {
      const rewards = route === 0 ? [-1, 4] : [-1, -1, cargo]
      const gamma = discount / 100
      let total = 0, discounted = 0
      const frames = [frame(label('把这一趟的奖励按到手顺序排好。', 'Lay out the rewards in the order they arrive.'), `γ = ${gamma}`,
        rewards.map((r, i) => cell(label(`第 ${i + 1} 步`, `Step ${i + 1}`), r)), rewards.length)]
      for (const [i, r] of rewards.entries()) {
        const factor = gamma ** i
        total += r
        discounted += r * factor
        frames.push(frame(label('越晚到手，折扣因子乘得越多。', 'Each additional step adds one more discount factor.'),
          `γ^${i} × (${r}) = ${rounded(factor * r)}`, [cell(reward, r), cell(label('折扣因子', 'Multiplier'), rounded(factor)), cell(label('已累计的回报', 'Return so far'), rounded(discounted), true)], 3))
      }
      return { frames, outputs: { total, discounted: rounded(discounted) } }
    },
  },
  'rl-update': {
    inputs: { estimate: [0, 12], gain: [-4, 8], next: [0, 12], terminal: [0, 1], rate: [0, 100], discount: [0, 100] },
    metrics: { target, updated: label('新 Q 值', 'Updated Q') },
    run({ estimate, gain, next, terminal, rate, discount }) {
      const bootstrap = terminal ? 0 : discount / 100 * next
      const td = gain + bootstrap
      const updated = estimate + rate / 100 * (td - estimate)
      const frames = [
        frame(label('检修车记下这次动作的旧估计和实际奖励。', 'The cart records its old estimate and the reward it received.'), `Q = ${estimate}, r = ${gain}`,
          [cell(label('旧 Q 值', 'Old Q'), estimate), cell(reward, gain, true)], 2),
        frame(terminal ? label('已经到终点，后面的回报是零。', 'At a terminal state the future return is zero.') :
          label('取下站动作中的最高估计，再乘折扣。', 'Take the best next-action estimate and discount it.'), `y = ${gain} + ${rounded(bootstrap)} = ${rounded(td)}`,
          [cell(future, terminal ? '—' : next), cell(target, rounded(td), true)], 2),
        frame(label('朝本次目标走一个学习率的比例。', 'Move a learning-rate fraction toward the target.'),
          `Q′ = ${estimate} + ${rate / 100} × (${rounded(td)} − ${estimate}) = ${rounded(updated)}`,
          [cell(label('旧 Q 值', 'Old Q'), estimate), cell(target, rounded(td)), cell(label('新 Q 值', 'Updated Q'), rounded(updated), true)], 3),
      ]
      return { frames, outputs: { target: rounded(td), updated: rounded(updated) } }
    },
  },
  'rl-explore': {
    inputs: { explore: [0, 100], rate: [0, 100], episodes: [1, 4], farReward: [1, 8] },
    metrics: { total: sumReward, farTrials: label('尝试远箱的次数', 'Far tray trials'), farQ: label('远箱的 Q 值', 'Far tray Q') },
    run({ explore, rate, episodes, farReward }) {
      const chances = [20, 70, 40, 10]
      const exploratoryChoices = [1, 0, 1, 0]
      const q = [3, 0]
      let total = 0, farTrials = 0
      const frames = [frame(label('每趟拿一箱就结束；新一趟从同一处分岔。', 'Each pickup ends an episode. The next one starts at the same fork.'), 'Q = [3, 0]',
        [cell(near, q[0]), cell(far, q[1])], 2)]
      for (let i = 0; i < episodes; i++) {
        const exploring = chances[i] < explore
        const choice = exploring ? exploratoryChoices[i] : Number(q[1] > q[0])
        const old = q[choice]
        const gain = choice ? farReward : 3
        total += gain
        farTrials += choice
        frames.push(frame(exploring ? label('抽到探索牌，按这一轮的试选牌选箱。', 'Explore: use this episode’s sampled action.') :
          label('抽到利用牌，选估计较高的箱；同分选近箱。', 'Exploit: pick the higher estimate. Ties go to the near tray.'),
          `u = ${chances[i]}%, ε = ${explore}%`, [cell(near, q[0], choice === 0), cell(far, q[1], choice === 1)], 2))
        q[choice] += rate / 100 * (gain - old)
        frames.push(frame(label(`第 ${i + 1} 趟结束，只更新刚选的箱。`, `Episode ${i + 1} ends. Only the selected tray is updated.`),
          `Q′ = ${rounded(old)} + ${rate / 100} × (${gain} − ${rounded(old)}) = ${rounded(q[choice])}`,
          [cell(near, rounded(q[0]), choice === 0), cell(far, rounded(q[1]), choice === 1), cell(sumReward, total)], 3))
      }
      return { frames, outputs: { total, farTrials, farQ: rounded(q[1]) } }
    },
  },
}
