import type { ModelExperiment, ModelFrame } from '../shared/modelLab'
import type { Localized } from '../shared/types'

const name = (zh: string, en: string): Localized => ({ zh, en })
const tidy = (n: number) => Number(n.toFixed(4))
function cell(label: Localized, value: string | number, active = false): ModelFrame['cells'][number] {
  return { label, value: typeof value === 'number' ? String(tidy(value)) : value, active }
}
function frame(zh: string, en: string, formula: string, cells: ModelFrame['cells'], columns = cells.length): ModelFrame {
  return { caption: name(zh, en), formula, cells, columns }
}

const retained = name('保留下的旧值', 'Retained memory')
const written = name('写入的新值', 'Written input')
const memory = name('记忆槽 C', 'Memory C')
const lastMemory = name('最后的记忆', 'Final memory')
const signals = [[8, 0, 0], [4, 6, 0], [2, 0, 6]]
const updateMemory = (old: number, f: number, candidate: number, i: number) => f * old + i * candidate

const gate: ModelExperiment = {
  inputs: { tape: [0, 2], keep: [0, 100], write: [0, 100] },
  metrics: { middle: name('第二拍记忆', 'Memory after tick two'), final: lastMemory },
  run({ tape, keep, write }) {
    const values = signals[tape]
    const f = keep / 100, i = write / 100
    const frames = [frame('把三拍读数送到同一个记忆槽。两只旋钮在这三拍保持不变。',
      'Send three readings to one memory cell. Its two gates keep their settings for all three ticks.',
      'C₀ = 0', values.map((v, t) => cell(name('第 ' + (t + 1) + ' 拍', 'Tick ' + (t + 1)), v)))]
    let state = 0, middle = 0
    for (const [t, value] of values.entries()) {
      const old = state
      state = updateMemory(old, f, value, i)
      const step = frame('第 ' + (t + 1) + ' 拍，两扇门分别控制旧记忆和新读数。',
        'Tick ' + (t + 1) + ' gates the old memory and the new reading separately.',
        'C = ' + f + ' × ' + tidy(old) + ' + ' + i + ' × ' + value + ' = ' + tidy(state),
        [cell(retained, old * f), cell(written, i * value), cell(memory, state, true)])
      step.figure = { kind: 'network', layers: [step.cells.slice(0, 2), step.cells.slice(2)] }
      frames.push(step)
      if (t === 1) middle = state
    }
    return { frames, outputs: { middle: tidy(middle), final: tidy(state) } }
  },
}

const strips = [[4, 1, 0, 2, 3], [0, 2, 4, 1, 0], [5, 0, 1, 0, 2]]
const field = name('窗口数', 'Window count')
function scanStrip(values: number[], pad: number, stride: number) {
  const padded = [...Array<number>(pad).fill(0), ...values, ...Array<number>(pad).fill(0)]
  const windows: { start: number; sum: number }[] = []
  for (let start = 0; start + 3 <= padded.length; start += stride) {
    windows.push({ start, sum: padded[start] + padded[start + 1] + padded[start + 2] })
  }
  return { padded, windows }
}
const sampling: ModelExperiment = {
  inputs: { strip: [0, 2], pad: [0, 1], stride: [1, 2] },
  metrics: { count: field, first: name('第一窗的和', 'First window sum'), last: name('最后一窗的和', 'Last window sum') },
  run({ strip, pad, stride }) {
    const { padded, windows } = scanStrip(strips[strip], pad, stride)
    const pixels = (start: number) => padded.map((v, x) => {
      const outside = x < pad || x >= padded.length - pad
      return cell(outside ? name('补零', 'Padding') : name('像素 ' + (x - pad + 1), 'Pixel ' + (x - pad + 1)), v, start >= 0 && x >= start && x < start + 3)
    })
    const frames = [frame('在灯带两端摆好边框，再放下三格宽的探头。', 'Set the strip borders, then lower the three-pixel probe.',
      'K = [1, 1, 1]   N = 5   P = ' + pad + '   S = ' + stride, pixels(-1))]
    for (const [i, w] of windows.entries()) {
      const terms = padded.slice(w.start, w.start + 3)
      frames.push(frame('第 ' + (i + 1) + ' 窗只读取亮起的三格。', 'Window ' + (i + 1) + ' reads the three highlighted cells.',
        terms.join(' + ') + ' = ' + w.sum, pixels(w.start)))
    }
    frames.push(frame('下一窗已经放不下。每个完整窗口留下一个特征值。', 'The next full window will not fit. Each complete window left one feature.',
      'floor((5 + 2 × ' + pad + ' − 3) / ' + stride + ') + 1 = ' + windows.length,
      windows.map((w, i) => cell(name('输出 ' + (i + 1), 'Output ' + (i + 1)), w.sum, true))))
    return { frames, outputs: { count: windows.length, first: windows[0].sum, last: windows[windows.length - 1].sum } }
  },
}

const mixWeights = [[1, 0], [1, -1], [1, 1]]
const exposures = [[[5, 5], [5, 1], [1, 3]], [[4, 1], [2, 2], [7, 3]], [[2, 4], [6, 2], [1, 1]]]
const response = (pixel: number[], mix: number) => Math.max(0, pixel[0] * mixWeights[mix][0] + pixel[1] * mixWeights[mix][1])
const peak = name('最大响应', 'Peak response')
const channels: ModelExperiment = {
  inputs: { photo: [0, 2], mix: [0, 2], threshold: [1, 8] },
  metrics: { peak, count: name('过线像素数', 'Pixels reaching threshold'), first: name('首格响应', 'First pixel response') },
  run({ photo, mix, threshold }) {
    const pixels = exposures[photo]
    const [r, g] = mixWeights[mix]
    const values = pixels.map(p => response(p, mix))
    const frames = [frame('同一格有红、绿两张读数卡。三格共用同一组通道权重。',
      'Each location has a red and green reading. All locations share the same channel weights.',
      '1 × 1 × 2   W = [' + r + ', ' + g + ']', pixels.map((p, i) => cell(name('像素 ' + (i + 1), 'Pixel ' + (i + 1)), p.join(' / '))))]
    for (const [i, p] of pixels.entries()) {
      frames.push(frame('将同一位置的两个读数加权合成，再把负响应压到零。',
        'Mix the two readings at this location, then clip negative responses to zero.',
        'ReLU(' + r + ' × ' + p[0] + ' + (' + g + ') × ' + p[1] + ') = ' + values[i],
        [cell(name('红通道', 'Red channel'), p[0]), cell(name('绿通道', 'Green channel'), p[1]), cell(name('像素 ' + (i + 1), 'Pixel ' + (i + 1)), values[i], true)]))
    }
    const hits = values.filter(v => v >= threshold).length
    frames.push(frame('用同一门槛检查整张特征图。亮起的是达到门槛的位置。',
      'Check all features against one threshold. Highlight each location that reaches it.',
      'feature ≥ ' + threshold, values.map((v, i) => cell(name('响应 ' + (i + 1), 'Feature ' + (i + 1)), v, v >= threshold))))
    return { frames, outputs: { peak: Math.max(...values), count: hits, first: values[0] } }
  },
}

// Each frame is a short two-channel line. Most pixels are neutral reflections.
const films = [
  [[[6, 2], [2, 2], [1, 1], [2, 2], [0, 0]], [[1, 1], [4, 4], [2, 2], [1, 1], [4, 2]]],
  [[[0, 0], [5, 5], [1, 1], [3, 1], [1, 1]], [[4, 4], [6, 2], [2, 2], [6, 4], [1, 1]]],
  [[[1, 1], [2, 2], [4, 4], [1, 1], [2, 2]], [[4, 2], [6, 2], [1, 1], [1, 1], [1, 1]]],
]
const lineInspection: ModelExperiment = {
  inputs: { film: [0, 2], mix: [0, 2], stride: [1, 2], keep: [0, 100] },
  metrics: { first: name('第一帧探头峰值', 'First frame peak'), second: name('第二帧探头峰值', 'Second frame peak'), final: lastMemory },
  run({ film, mix, stride, keep }) {
    const frames: ModelFrame[] = []
    const peaks: number[] = []
    let state = 0
    for (const [t, pixels] of films[film].entries()) {
      const values = pixels.map(p => response(p, mix))
      frames.push(frame('第 ' + (t + 1) + ' 帧，颜色探头把每格的红绿读数合成一个响应。',
        'Frame ' + (t + 1) + ' combines each red–green pair into one feature.', 'ReLU([R,G] · [' + mixWeights[mix].join(',') + '])',
        pixels.map((p, x) => cell(name('像素 ' + (x + 1), 'Pixel ' + (x + 1)), p.join('/') + ' → ' + values[x], true))))
      const sums = scanStrip(values, 0, stride).windows.map(w => w.sum)
      const strongest = Math.max(...sums)
      peaks.push(strongest)
      frames.push(frame('三格探头滑过特征带，把最强的一窗交给记忆槽。',
        'The three-cell probe sends its strongest window to memory.', 'S = ' + stride + '   max = ' + strongest,
        sums.map((v, i) => cell(name('窗 ' + (i + 1), 'Window ' + (i + 1)), v, v === strongest))))
      const old = state
      state = updateMemory(old, keep / 100, strongest, 1)
      frames.push(frame('把上帧保留的记忆与本帧特征合在一起。', 'Combine the retained previous memory with this frame’s feature.',
        'C = ' + keep / 100 + ' × ' + tidy(old) + ' + ' + strongest + ' = ' + tidy(state),
        [cell(retained, old * keep / 100), cell(written, strongest), cell(memory, state, true)]))
    }
    return { frames, outputs: { first: peaks[0], second: peaks[1], final: tidy(state) } }
  },
}

const expected = (p: number, good: number, bad: number) => p * good + (1 - p) * bad
const bypass = name('稳道', 'Bypass'), ramp = name('坡道', 'Ramp')
const preferred = name('走坡道记 1，稳道记 0', 'Ramp = 1, bypass = 0')
const transition: ModelExperiment = {
  inputs: { grip: [0, 4], gain: [2, 12], safe: [0, 6], rule: [0, 2] },
  metrics: { expected: name('坡道期望分', 'Expected ramp reward'), action: preferred, selected: name('所选路线期望分', 'Selected expected reward') },
  run({ grip, gain, safe, rule }) {
    const p = grip / 4, mean = expected(p, gain, -4)
    const action = rule === 2 ? Number(mean > safe) : rule
    const frames = [frame('转盘有四块面积相同的扇区。指针停在哪一块，就采用那一块的结果。',
      'A spinner has four equal sectors. The sector it stops on determines the outcome.', 'P(grip) = ' + grip + '/4',
      Array.from({ length: 4 }, (_, i) => cell(name('扇区 ' + (i + 1), 'Sector ' + (i + 1)), i < grip ? '+' + gain : '−4', i < grip))),
      frame('先按扇区所占的比例折算两种结局，再合计。', 'Weight both outcomes by their shares of the spinner, then add.',
        'E = ' + p + ' × ' + gain + ' + ' + (1 - p) + ' × (−4) = ' + mean,
        [cell(name('抓稳贡献', 'Grip contribution'), p * gain), cell(name('打滑贡献', 'Slip contribution'), (1 - p) * -4), cell(name('坡道期望', 'Ramp expectation'), mean, true)]),
      frame('稳道每次给固定分。若用比较器，两道同分时走稳道。', 'The bypass pays a fixed reward. The comparator breaks ties in favour of the bypass.',
        'E(chosen) = ' + (action ? mean : safe), [cell(bypass, safe, !action), cell(ramp, mean, !!action)])]
    return { frames, outputs: { expected: mean, action, selected: action ? mean : safe } }
  },
}

const A = name('起点 A', 'Start A'), B = name('分岔 B', 'Fork B'), C = name('仓台 C', 'Dock C')
const startValue = name('A 的价值', 'Value at A'), forkValue = name('B 的价值', 'Value at B'), dockValue = name('C 的价值', 'Value at C')
const states = (values: number[]) => [A, B, C].map((station, i) => cell(station, values[i]))

function compareStationValues(stations: Localized[], old: number[], next: number[]): ModelFrame['cells'] {
  const before = stations.map((station, i) => ({
    ...cell(name('旧 · ' + station.zh, 'Old · ' + station.en), old[i]), tone: 'input' as const,
  }))
  const after = stations.map((station, i) => ({
    ...cell(name('新 · ' + station.zh, 'New · ' + station.en), next[i], old[i] !== next[i]), tone: 'output' as const,
  }))
  return [...before, ...after]
}
const evaluation: ModelExperiment = {
  inputs: { payout: [4, 16], sweeps: [1, 3], discount: [0, 100], stop: [0, 1] },
  metrics: { a: startValue, b: forkValue, c: dockValue },
  run({ payout, sweeps, discount, stop }) {
    const g = discount / 100
    let values = [0, 0, 0]
    const frames = [frame('先钉牢路线牌。A 到 B 要花一分；B 可以按牌领取两分或继续；C 结单。',
      'Fix the route signs. A spends one point to reach B. B either cashes out for two or continues. C pays out and ends the run.',
      'V₀ = [0, 0, 0]', states(values))]
    for (let t = 1; t <= sweeps; t++) {
      const old = values
      values = [-1 + g * old[1], stop ? 2 : g * old[2], payout]
      frames.push(frame('第 ' + t + ' 轮只读上一张表，让奖励最多向前传一站。',
        'Sweep ' + t + ' reads only the old table. Reward can travel back at most one station.',
        'A = −1 + ' + g + ' × ' + tidy(old[1]) + '   B = ' + (stop ? '2' : g + ' × ' + tidy(old[2])) + '   C = ' + payout,
        compareStationValues([A, B, C], old, values), 3))
    }
    return { frames, outputs: { a: tidy(values[0]), b: tidy(values[1]), c: payout } }
  },
}

const policy: ModelExperiment = {
  inputs: { grip: [0, 4], gain: [2, 12], passes: [0, 2], discount: [0, 100] },
  metrics: { aAction: name('A 去分岔记 1，结单记 0', 'A visits fork = 1, cashes out = 0'), bAction: preferred, a: startValue, b: forkValue },
  run({ grip, gain, passes, discount }) {
    const gamble = expected(grip / 4, gain, -2), g = discount / 100
    let aAction = 0, bAction = 0
    let b = 1, a = 2
    const frames = [frame('先评估旧策略。A 就地领两分，B 就地领一分，两块牌都指向结单。',
      'Evaluate the initial policy. A cashes out for two, B for one, and both signs end the run.',
      'π₀ = [0, 0]', [cell(A, a), cell(B, b)])]
    for (let step = 1; step <= passes; step++) {
      const old = [a, b]
      const visit = g * b
      frames.push(frame('保留旧价值，同时比较两个站的候选动作。A 的计算使用旧的 B。',
        'Keep the old values while comparing actions at both stations. A reads the old value of B.',
        'Q(A,→) = ' + g + ' × ' + tidy(b) + '   Q(B,↗) = ' + grip + '/4 × ' + gain + ' + ' + (4 - grip) + '/4 × (−2)',
        [cell(name('A 就地结单', 'A cash out'), 2), cell(name('A 去 B', 'A visit B'), visit), cell(bypass, 1), cell(ramp, gamble)], 2))
      aAction = Number(visit > 2)
      bAction = Number(gamble > 1)
      b = bAction ? gamble : 1
      a = aAction ? g * b : 2
      frames.push(frame('第 ' + step + ' 次换牌后，沿新路线重新算起点的价值。', 'After improvement ' + step + ', evaluate the new route from its start.',
        'π = [' + aAction + ', ' + bAction + ']   V(A) = ' + tidy(a), compareStationValues([A, B], old, [a, b]), 2))
    }
    return { frames, outputs: { aAction, bAction, a: tidy(a), b: tidy(b) } }
  },
}

const dispatch: ModelExperiment = {
  inputs: { grip: [0, 4], payout: [4, 16], model: [0, 1], discount: [0, 100], sweeps: [1, 3] },
  metrics: { a: startValue, b: forkValue, aAction: name('A 继续记 1，结单记 0', 'A continues = 1, cashes out = 0'), bAction: preferred },
  run({ grip, payout, model, discount, sweeps }) {
    const p = model ? grip / 4 : 1, g = discount / 100
    let v = [0, 0, 0], aAction = 0, bAction = 0
    const frames = [frame('装好当前班次的转盘。规划器可以读扇区，也可以假设每次都抓稳。',
      'Install this shift’s spinner. The planner can read its sectors or assume perfect grip.',
      'P(grip) = ' + p + '   γ = ' + g, [cell(name('抓稳扇区', 'Grip sectors'), grip + '/4'), cell(name('规划器采用的概率', 'Modeled grip'), p), cell(name('仓台结单奖励', 'Dock payout'), payout)])]
    for (let step = 1; step <= sweeps; step++) {
      const old = v
      const visit = g * old[1], gamble = expected(p, g * old[2], -4)
      aAction = Number(visit > 2)
      bAction = Number(gamble > 3)
      frames.push(frame('A 可直接领两分，B 可直接领三分。继续行驶的两项价值都从旧表推算。',
        'A can bank two points, B can bank three. Both alternatives use the previous table.',
        'Q(A,→) = ' + g + ' × ' + tidy(old[1]) + '   Q(B,↗) = ' + p + ' × ' + g + ' × ' + tidy(old[2]) + ' + ' + (1 - p) + ' × (−4)',
        [cell(A, visit, !!aAction), cell(B, gamble, !!bAction), cell(C, payout)]))
      v = [Math.max(2, visit), Math.max(3, gamble), payout]
      frames.push(frame('第 ' + step + ' 轮，每站存回较高的价值；同分就地结单。',
        'Sweep ' + step + ' stores the larger value at each station. Ties cash out locally.',
        'V = [' + v.map(tidy).join(', ') + ']   π(A,B) = [' + aAction + ', ' + bAction + ']',
        compareStationValues([A, B, C], old, v), 3))
    }
    return { frames, outputs: { a: tidy(v[0]), b: tidy(v[1]), aAction, bAction } }
  },
}

const timeTapes = [[2, 0, 0, 0], [1, 1, 1, 1], [0, 2, 0, 2]]
const earlyInfluence = name('首拍多 1 时末拍的增量', 'Output change for +1 at the first tick')
const sharedSlope = name('末拍对共享权重的斜率', 'Final slope with respect to shared weight')
const throughTime: ModelExperiment = {
  inputs: { tape: [0, 2], ticks: [2, 4], weight: [50, 200] },
  metrics: { output: lastMemory, early: earlyInfluence, slope: sharedSlope },
  run({ tape, ticks, weight }) {
    const w = weight / 100
    const readings = timeTapes[tape].slice(0, ticks)
    const hidden = [0], shifted = [0]
    for (const [t, x] of readings.entries()) {
      hidden.push(w * hidden[t] + x)
      shifted.push(w * shifted[t] + x + Number(t === 0))
    }
    const tickLabel = (t: number) => name('第 ' + t + ' 拍', 'Tick ' + t)
    const frames: ModelFrame[] = [frame('两条带子只差首拍的一格。每个箭头使用同一只权重旋钮。',
      'Two tapes differ by one unit on the first tick. One weight dial controls every arrow.',
      'h₀ = 0   hₜ = w hₜ₋₁ + xₜ   w = ' + w,
      readings.map((v, t) => cell(tickLabel(t + 1), v + ' / ' + (v + Number(t === 0)), t === 0)))]
    for (let t = 1; t <= ticks; t++) {
      frames.push(frame('并排运行原带和首拍加一的带子，读出这一拍实际相差多少。',
        'Run the original tape beside the perturbed tape and read the gap at this tick.',
        'h' + t + ' = ' + w + ' × ' + tidy(hidden[t - 1]) + ' + ' + readings[t - 1] + ' = ' + tidy(hidden[t]),
        [cell(name('原带记忆', 'Original memory'), hidden[t]), cell(name('对照带记忆', 'Perturbed memory'), shifted[t]),
          cell(name('当前差值', 'Current gap'), shifted[t] - hidden[t], true)]))
    }
    let downstream = 1, slope = 0
    for (let t = ticks; t >= 1; t--) {
      const contribution = downstream * hidden[t - 1]
      slope += contribution
      const step = frame('从末拍往回。共享旋钮在这一拍的贡献，是旧记忆乘上通向末拍的倍率。',
        'Work back from the output. This use of the shared dial contributes its input memory times the remaining multiplier.',
        '∂y/∂w += ' + tidy(downstream) + ' × ' + tidy(hidden[t - 1]) + ' = ' + tidy(contribution),
        [cell(name('通向末拍的倍率', 'Multiplier to output'), downstream), cell(name('该拍旧记忆', 'Previous memory'), hidden[t - 1]),
          cell(name('至今累加的斜率', 'Accumulated slope'), slope, true)])
      step.figure = { kind: 'network', direction: 'backward', layers: hidden.slice(1).map((h, j) => [cell(tickLabel(j + 1), h, j + 1 === t)]) }
      frames.push(step)
      downstream *= w
    }
    const early = shifted[ticks] - hidden[ticks]
    return { frames, outputs: { output: tidy(hidden[ticks]), early: tidy(early), slope: tidy(slope) } }
  },
}

const estimateA = name('旧 A 估计', 'Old A estimate'), estimateB = name('旧 B 估计', 'Old B estimate')
const episodeEstimate: ModelExperiment = {
  inputs: { payout: [-4, 12], priorB: [0, 8], rate: [25, 100], discount: [0, 100] },
  metrics: {
    mcA: name('整趟更新后的 A', 'A after Monte Carlo'), tdA: name('一步更新后的 A', 'A after TD(0)'),
    terminalB: name('两种方法更新后的 B', 'B after either update'),
  },
  run({ payout, priorB, rate, discount }) {
    const alpha = rate / 100, gamma = discount / 100, priorA = 2
    const update = (old: number, target: number) => old + alpha * (target - old)
    const tdTarget = -1 + gamma * priorB, fullReturn = -1 + gamma * payout
    const tdA = update(priorA, tdTarget), mcA = update(priorA, fullReturn), terminalB = update(priorB, payout)
    const frames = [frame('两台记录器各自复制同一张旧表，同看一辆车从 A 经 B 到终点的一趟。',
      'Give both recorders copies of the same estimates. Both watch one cart travel from A through B to the terminal.',
      'A → B → ●   γ = ' + gamma + '   α = ' + alpha,
      [cell(estimateA, priorA), cell(estimateB, priorB), cell(name('终点以后的价值', 'Value beyond terminal'), 0)]),
      frame('刚到 B，已经付了一分路费。一步更新用 B 的旧估计补上未知的后半程；整趟更新继续等待。',
        'Arrival at B costs one. TD fills in the unknown future with the old estimate at B. Monte Carlo waits.',
        'yTD(A) = −1 + ' + gamma + ' × ' + priorB + ' = ' + tidy(tdTarget),
        [cell(name('MC · A', 'MC · A'), priorA), cell(name('TD · A', 'TD · A'), tdA, true), cell(estimateB, priorB)]),
      frame('B 领到结单奖励，后面没有下一步。两种方法在 B 都用这笔实际奖励作目标。',
        'B receives the final reward. With no future step both recorders use the observed payout as B’s target.',
        'V′(B) = ' + priorB + ' + ' + alpha + ' × (' + payout + ' − ' + priorB + ') = ' + tidy(terminalB),
        [cell(name('结单奖励', 'Terminal reward'), payout), cell(name('MC · B', 'MC · B'), terminalB, true), cell(name('TD · B', 'TD · B'), terminalB, true)]),
      frame('整趟记录器现在能更新 A。并排比较两张表在同一次派送后写进了什么。',
        'Monte Carlo can now update A. Compare what the two tables stored after this same delivery.',
        'G(A) = −1 + ' + gamma + ' × ' + payout + ' = ' + tidy(fullReturn) + '   V′MC(A) = ' + tidy(priorA) + ' + ' + alpha + ' × (' + tidy(fullReturn) + ' − ' + priorA + ')',
        [cell(name('MC · A', 'MC · A'), mcA, true), cell(name('MC · B', 'MC · B'), terminalB),
          cell(name('TD · A', 'TD · A'), tdA, true), cell(name('TD · B', 'TD · B'), terminalB)], 2)]
    return { frames, outputs: { mcA: tidy(mcA), tdA: tidy(tdA), terminalB: tidy(terminalB) } }
  },
}

export const deepSequenceExperiments: Record<string, ModelExperiment> = {
  'deep-seq-through-time': throughTime,
  'deep-rl-episode': episodeEstimate,
  'deep-seq-gate': gate,
  'deep-seq-sampling': sampling,
  'deep-seq-channels': channels,
  'deep-seq-inspection': lineInspection,
  'deep-rl-transition': transition,
  'deep-rl-evaluation': evaluation,
  'deep-rl-policy': policy,
  'deep-rl-dispatch': dispatch,
}
