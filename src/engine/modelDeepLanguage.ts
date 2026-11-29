import type { ModelExperiment, ModelFrame } from '../shared/modelLab'
import type { Localized } from '../shared/types'

const t = (zh: string, en: string): Localized => ({ zh, en })
const same = (text: string) => t(text, text)
const n = (value: number) => Number(value.toFixed(3))
const vector = (values: readonly number[]) => '[' + values.map(n).join(', ') + ']'
type Cell = ModelFrame['cells'][number]
function cell(label: Localized, value: number | string, active = false): Cell {
  return { label, value: String(value), active }
}
function frame(zh: string, en: string, formula: string, ...cells: Cell[]): ModelFrame {
  return { caption: t(zh, en), formula, cells }
}
function shares(scores: readonly number[]): number[] {
  const maximum = Math.max(...scores)
  const exps = scores.map(score => Math.exp(score - maximum))
  const sum = exps.reduce((total, value) => total + value, 0)
  return exps.map(value => value / sum)
}
function bar(label: Localized, probability: number, active?: boolean): Cell {
  return { ...cell(label, n(100 * probability) + '%', active), tone: 'weight', height: probability * 100 }
}

const corpora: [string, number][][] = [
  [['pin', 3], ['pit', 2], ['spin', 1]],
  [['tin', 4], ['pin', 1], ['tip', 2]],
]
const unseenWords = ['spin', 'tip', 'pine']
function mergePair(pieces: string[], pair: string): string[] {
  const merged: string[] = []
  for (let i = 0; i < pieces.length; i++) {
    if (i + 1 < pieces.length && pieces[i] + '|' + pieces[i + 1] === pair) {
      merged.push(pieces[i] + pieces[i + 1])
      i++
    } else merged.push(pieces[i])
  }
  return merged
}
const bpe: ModelExperiment = {
  inputs: { corpus: [0, 1], merges: [0, 3], word: [0, 2] },
  metrics: { pieces: t('新标签的词元数', 'Pieces in the new label'), longest: t('最长词元的字母数', 'Letters in the longest piece'), rules: t('学到的合并条数', 'Merge rules learned') },
  run({ corpus, merges, word }) {
    let training = corpora[corpus].map(([label, count]) => ({ label, count, pieces: [...label] }))
    let probe = [...unseenWords[word]]
    const showTraining = () => training.map(row => cell(same(row.label + ' × ' + row.count), row.pieces.join(' · ')))
    const frames = [frame('每个标签从单个字母开始。标签右侧的倍数是印刷份数。', 'Begin with single letters. The multiplier is the number of printed labels.', 'pieces = list(word)', ...showTraining())]
    let rules = 0
    for (let step = 0; step < merges; step++) {
      const pairs = new Map<string, number>()
      for (const row of training) {
        for (let i = 1; i < row.pieces.length; i++) {
          const pair = row.pieces[i - 1] + '|' + row.pieces[i]
          pairs.set(pair, (pairs.get(pair) ?? 0) + row.count)
        }
      }
      const ranked = [...pairs].sort(([left, a], [right, b]) => b - a || left.localeCompare(right, 'en'))
      if (!ranked.length) break
      const [winner] = ranked[0]
      frames.push(frame('数相邻词元出现几次，选最多的一对。同分沿用按字母排列的次序。', 'Count adjacent pairs and choose the most frequent. Break ties in alphabetical pair order.', 'count(pair) += copies',
        ...ranked.map(([key, count]) => cell(same(key.replace('|', ' + ')), count, key === winner))))
      training = training.map(row => ({ ...row, pieces: mergePair(row.pieces, winner) }))
      probe = mergePair(probe, winner)
      rules++
      frames.push(frame('从左到右合并选中的相邻片段，新标签也按这条规则合并。', 'Merge matching neighbours left to right. Apply this rule to the new label as well.', winner.replace('|', ' + ') + ' → ' + winner.replace('|', ''),
        ...showTraining(), cell(same(unseenWords[word]), probe.join(' · '), true)))
    }
    frames.push(frame('读出新标签的边界，把片段连起来依旧能拼回原词。', 'Read the piece boundaries. Joining the pieces spells the original label.', 'decode = pieces.join("")',
      cell(t('片段', 'Pieces'), probe.join(' · '), true), cell(t('还原', 'Reconstructed'), probe.join(''))))
    return { frames, outputs: { pieces: probe.length, longest: Math.max(...probe.map(piece => piece.length)), rules } }
  },
}

type SymbolCard = { name: string; role: 'part' | 'status' | 'read' | 'action'; value: number }
const battery: SymbolCard = { name: 'BAT', role: 'part', value: 1 }
const fan: SymbolCard = { name: 'FAN', role: 'part', value: -1 }
const hot: SymbolCard = { name: 'HOT', role: 'status', value: 1 }
const cool: SymbolCard = { name: 'COOL', role: 'status', value: -1 }
const read: SymbolCard = { name: 'READ', role: 'read', value: 0 }
const tickets = [[battery, cool, read], [hot, fan, read], [battery, hot, read], [cool, fan, read]]
type KeysAndValue = { keys: number[]; value: number }
function project(card: SymbolCard, first: number, second: number): KeysAndValue {
  return { keys: [first, second].map(role => card.role === (role === 0 ? 'part' : 'status') ? Math.log(4) : 0), value: card.value }
}
function headRead(rows: KeysAndValue[], head: number) {
  const weights = shares(rows.map(r => r.keys[head]))
  return { weights, context: rows.reduce((sum, row, i) => sum + weights[i] * row.value, 0) }
}
const heads: ModelExperiment = {
  inputs: { ticket: [0, 3], first: [0, 1], second: [0, 1] },
  metrics: { partRead: t('第一头读数 × 100', 'Head A reading × 100'), statusRead: t('第二头读数 × 100', 'Head B reading × 100'), independent: t('读到的不同类别数', 'Distinct roles selected') },
  run({ ticket, first, second }) {
    const cards = tickets[ticket]
    const rows = cards.map(card => project(card, first, second))
    const frames = [frame('最后的 READ 卡可以回看整个工单。两个头分别投影出自己的键。', 'The final READ card can see the whole ticket. Each head makes its own keys.', 'Q = 1; K = ln(4) × match; dₖ = 1',
      ...cards.map((card, i) => cell(same(card.name), 'K ' + vector(rows[i].keys) + ' · V ' + card.value)))]
    const contexts = [0, 1].map(h => {
      const { weights, context } = headRead(rows, h)
      frames.push(frame('同一头的份额加起来是 100%。与目标类别相配的卡分到四份，其余各一份。', 'Shares within this head sum to 100%. The matching card gets four shares and each other card gets one.', 'head ' + (h ? 'B' : 'A') + ' = Σ softmax(QK) × V',
        ...cards.map((card, i) => bar(same(card.name), weights[i], weights[i] > .5)), cell(t('带权读数', 'Weighted reading'), n(context), true)))
      return context
    })
    frames.push(frame('把两个读数并排交给下一层。两个头看同一类别时，两个格子会重复。', 'Pass both readings to the next layer side by side. A repeated role produces repeated coordinates.', 'concat(A, B) = ' + vector(contexts),
      cell(same('A'), n(contexts[0])), cell(same('B'), n(contexts[1])), cell(t('输出向量', 'Output vector'), vector(contexts), true)))
    return { frames, outputs: { partRead: Math.round(100 * contexts[0]), statusRead: Math.round(100 * contexts[1]), independent: first === second ? 1 : 2 } }
  },
}

const profiles = [[3, 1], [1, 3], [2, 2]]
const block: ModelExperiment = {
  inputs: { profile: [0, 2], delta: [-2, 2], residual: [0, 1], gain: [0, 2] },
  metrics: { residualFirst: t('合流后第一格', 'First coordinate after addition'), hidden100: t('ReLU 输出 × 100', 'ReLU output × 100'), output100: t('末端第一格 × 100', 'Final first coordinate × 100') },
  run({ profile, delta, residual, gain }) {
    const x = profiles[profile]
    const stream = [residual * x[0] + delta, residual * x[1] - delta]
    const mean = (stream[0] + stream[1]) / 2
    const variance = stream.reduce((sum, value) => sum + (value - mean) ** 2, 0) / 2
    const norm = stream.map(value => (value - mean) / Math.sqrt(variance + 0.00001))
    const hidden = Math.max(0, norm[0] - norm[1])
    const final = [stream[0] + gain * hidden, stream[1] - gain * hidden]
    const frames = [
      frame('上一步的注意力写入一个修正向量。接通直达线时，原来的数一起留下。', 'The attention branch writes a correction. With the bypass connected, the original signal is added back.', 'u = bypass × x + Δ',
        cell(same('x'), vector(x)), cell(same('Δ'), vector([delta, -delta])), cell(same('u'), vector(stream), true)),
      frame('只在这一张词卡内部取均值和方差，给前馈支路换上统一的刻度。', 'Compute the mean and variance across this token’s features to scale the feed-forward input.', 'z = (u − μ) / √(variance + 0.00001)',
        cell(same('μ'), n(mean)), cell(t('方差', 'Variance'), n(variance)), cell(same('z'), vector(norm), true)),
      frame('前馈单元把两格相减。正差通过 ReLU，负差和零都输出零。', 'The feed-forward unit subtracts the two coordinates. ReLU passes positive differences and outputs zero otherwise.', 'h = max(0, z₁ − z₂)',
        cell(same('z₁ − z₂'), n(norm[0] - norm[1])), cell(same('h'), n(hidden), true)),
      frame('第二条直达线始终接通，把前馈修正加回主线上的两格。', 'The second bypass stays connected. Add the feed-forward correction to the residual stream.', 'out = u + [g × h, −g × h]',
        cell(same('u'), vector(stream)), cell(t('前馈修正', 'FFN correction'), vector([gain * hidden, -gain * hidden])), cell(same('out'), vector(final), true)),
    ]
    return { frames, outputs: { residualFirst: stream[0], hidden100: Math.round(100 * hidden), output100: Math.round(100 * final[0]) } }
  },
}

function sample(logits: number[], temperature: number, topK: number, draw: number) {
  const rank = logits.map((value, index) => ({ value, index })).sort((a, b) => b.value - a.value || a.index - b.index)
  const kept = new Set(rank.slice(0, topK).map(entry => entry.index))
  const probabilities = shares(logits.map((value, i) => kept.has(i) ? value / temperature : -Infinity))
  let end = 0
  const selected = probabilities.findIndex(p => { end += p; return draw < end })
  return { probabilities, kept, selected }
}
const logitsSets = [[2, 1, 0], [0, 2, 1], [1, 1, 0]]
const candidateNames = ['FIX', 'TEST', 'WAIT']
const sampling: ModelExperiment = {
  inputs: { row: [0, 2], temperature: [50, 200], keep: [1, 3], draw: [0, 99] },
  metrics: { choice: t('抽到编号（1 修，2 测，3 等）', 'Drawn ID (1 fix, 2 test, 3 wait)'), firstPct: t('FIX 概率（%，取整）', 'FIX probability (rounded %)'), candidates: t('可抽到的词数', 'Eligible tokens') },
  run({ row, temperature, keep, draw }) {
    const logits = logitsSets[row]
    const result = sample(logits, temperature / 100, keep, draw / 100)
    const { probabilities, kept, selected } = result
    let end = 0
    const ranges = probabilities.map((p, i) => {
      const start = end
      end += 100 * p
      return cell(same(candidateNames[i]), p ? '[' + n(start) + ', ' + n(end) + ')' : '∅', i === selected)
    })
    return { frames: [
      frame('把原始分数除以温度。温度越低，分数差被拉得越开。', 'Divide the raw scores by temperature. A low temperature increases the gaps.', 's = logits / ' + temperature / 100,
        ...logits.map((s, i) => cell(same(candidateNames[i]), s + ' → ' + n(100 * s / temperature)))),
      frame('保留最高的 k 个分数。同分时先保留编号小的。剩余候选一起归一化。', 'Keep the top k scores with lower IDs first on ties. Normalize the retained candidates together.', 'p = softmax(mask_top_k(s, k))',
        ...probabilities.map((p, i) => bar(same(candidateNames[i]), p, kept.has(i)))),
      frame('按编号给候选划出抽签区间。找到包含固定签号的区间即可重放这次选择。', 'Lay the intervals out in ID order. The interval containing the fixed draw gives the repeatable choice.', 'u = ' + draw + ' / 100',
        ...ranges, cell(t('抽到', 'Drawn'), candidateNames[selected], true)),
    ], outputs: { choice: selected + 1, firstPct: Math.round(probabilities[0] * 100), candidates: kept.size } }
  },
}

// The cache holds projections for the prefix actually consumed by the last query.
function projectedPrefix<T, R>(prefix: T[], saved: R[], enabled: boolean, projection: (value: T) => R) {
  const retained = enabled ? saved : []
  return [...retained, ...prefix.slice(retained.length).map(projection)]
}
const signals = [[1, 1, -1], [-1, -1, 1], [1, -1, 1, -1]]
const cache: ModelExperiment = {
  inputs: { tape: [0, 2], steps: [1, 4], cache: [0, 1] },
  metrics: { projections: t('计算的 K/V 行数', 'K/V rows projected'), comparisons: t('查询匹配次数', 'Query–key comparisons'), last100: t('末轮上下文 × 100', 'Last context × 100'), stored: t('保存的 K/V 行数', 'Stored K/V rows') },
  run({ tape, steps, cache: enabled }) {
    const prefix = [...signals[tape]]
    let saved: { k: number; v: number }[] = []
    let projections = 0, comparisons = 0, context = 0
    const frames = [frame('词卡用 +1 和 −1 表示。每个位置的键和值都等于卡上的数字。', 'Cards carry +1 or −1. Each position uses that number as both key and value.', 'Kᵢ = Vᵢ = xᵢ', cell(t('开场卡带', 'Starting tape'), vector(prefix)))]
    for (let i = 0; i < steps; i++) {
      const previous = saved.length
      const rows = projectedPrefix(prefix, saved, Boolean(enabled), k => { projections++; return { k, v: k } })
      const q = prefix.at(-1)!
      const weights = shares(rows.map(row => q * row.k))
      comparisons += weights.length
      context = rows.reduce((sum, row, idx) => sum + weights[idx] * row.v, 0)
      frames.push(frame('亮起的格子是本轮新算的行。接通缓存后，下轮可以接着使用已算的行。', 'Highlighted rows are projected on this round. Enabling the cache preserves them for the next call.', 'Kᵢ = Vᵢ = xᵢ',
        ...rows.map((row, idx) => cell(same('#' + idx), vector([row.k, row.v]), idx >= previous))))
      const next = context >= 0 ? 1 : -1
      frames.push(frame('末位置仍要和每个键比较。用上下文的正负号接下一张卡。', 'The last position still compares against every key. Append a card using the sign of its context.', 'z = softmax(qK) · V',
        cell(same('q'), q), cell(t('本轮匹配次数', 'Comparisons this round'), rows.length), cell(same('z'), n(context)), cell(t('续写', 'Next card'), next, true)))
      saved = enabled ? rows : []
      prefix.push(next)
    }
    return { frames, outputs: { projections, comparisons, last100: Math.round(context * 100), stored: saved.length } }
  },
}

const actionNames = ['CHARGE', 'COOL_BAT', 'SPIN', 'COOL_FAN', 'END']
const dispatcher: ModelExperiment = {
  inputs: { ticket: [0, 3], second: [0, 1], keep: [1, 5], cache: [0, 1], draw: [0, 99] },
  metrics: { action: t('动作编号（1 充，2 冷电池，3 转，4 冷风扇）', 'Action ID (1 charge, 2 cool battery, 3 spin, 4 cool fan)'), finalId: t('末词编号（5 为 END）', 'Last ID (5 is END)'), projections: t('两轮共投影的词卡行数', 'Token rows projected over both calls') },
  run({ ticket, second, keep, cache: enabled, draw }) {
    const prefix = [...tickets[ticket]]
    let saved: KeysAndValue[] = []
    let projections = 0
    const generated: number[] = []
    const frames = [frame('把三张工单卡放进双头读卡机，每轮从当前前缀预测一张新卡。', 'Load the three ticket cards into the two-head reader and predict one new card from the current prefix each round.', 'prefix = ticket',
      ...prefix.map((card, i) => cell(same('#' + i), card.name)))]
    for (let i = 0; i < 2; i++) {
      const reused = saved.length
      const rows = projectedPrefix(prefix, saved, Boolean(enabled), card => { projections++; return project(card, 0, second) })
      const a = headRead(rows, 0).context, b = headRead(rows, 1).context
      // Each action head reads the signed part and temperature evidence on its own axis.
      const done = prefix.at(-1)!.role === 'action'
      const logits = [a - b, a + b, -a - b, -a + b, done ? 6 : -6]
      const { probabilities, selected } = sample(logits, 1, keep, draw / 100)
      frames.push(frame('先补齐本轮缺少的键和值，再让两个头分别读完整前缀。', 'Project any missing keys and values. Each head then reads the current prefix.', 'z = concat(head_A, head_B)',
        cell(t('复用行', 'Reused rows'), reused), cell(t('新投影行', 'New rows'), rows.length - reused), cell(same('A'), n(a)), cell(same('B'), n(b), true)))
      frames.push(frame('四个维修动作分别组合 A、B 的正负号。读到动作后，结束卡获得高分。', 'Each repair action combines a different pair of signs of A and B. After an action, the end card gets a high score.', 'logits = [A−B, A+B, −A−B, −A+B, stop]',
        ...logits.map((logit, j) => cell(same(actionNames[j]), n(logit)))))
      frames.push(frame('用同一张抽签卡从保留的候选中选词，再把它接到工单末尾。', 'Use the fixed draw to select from eligible tokens and append the result to the ticket.', 'top_k = ' + keep + ' · u = ' + draw + '/100',
        ...probabilities.map((p, j) => bar(same(actionNames[j]), p, j === selected))))
      generated.push(selected + 1)
      if (selected === 4) break
      saved = enabled ? rows : []
      prefix.push({ name: actionNames[selected], role: 'action', value: 0 })
    }
    return { frames, outputs: { action: generated[0], finalId: generated.at(-1)!, projections } }
  },
}

type Instruction = { prompt: Localized; x: [number, number]; target: number }
const answerTokens = ['CHARGE', 'SPIN', 'TWO']
// The frozen feature table substitutes for an already-trained encoder.
const templates: Instruction[] = [
  { prompt: t('维修这块电池。', 'Repair this battery.'), x: [1, 2], target: 0 },
  { prompt: t('维修这台风扇。', 'Repair this fan.'), x: [-1, -2], target: 1 },
]
const alternateTraining: Instruction[] = [
  { prompt: t('让电池恢复供电。', 'Restore power to the battery.'), x: [1, -2], target: 0 },
  { prompt: t('让风扇重新转动。', 'Get the fan turning again.'), x: [-1, 2], target: 1 },
]
const heldOut: Instruction[] = [
  { prompt: t('电池要上岗该做什么？', 'Which action gets the battery ready for service?'), x: [1, -1], target: 0 },
  { prompt: t('风扇要上岗该做什么？', 'Which action gets the fan ready for service?'), x: [-1, 1], target: 1 },
]
const outside: Instruction[] = [
  { prompt: t('两块电池，一共几件？', 'A pair of batteries. How many items?'), x: [0, 0], target: 2 },
  { prompt: t('一台风扇加一块电池，共几件？', 'A fan and a battery. How many items?'), x: [0, 0], target: 2 },
]

function readInstruction(example: Instruction, weights: number[]) {
  const score = example.x[0] * weights[0] + example.x[1] * weights[1]
  return shares([score, -score, 0])
}

const tuning: ModelExperiment = {
  inputs: { batch: [0, 1], steps: [0, 4], probe: [0, 2] },
  metrics: {
    templateHits: t('模板答对数（共 2 题）', 'Template answers correct (of 2)'),
    heldHits: t('留出改写答对数（共 2 题）', 'Held-out paraphrases correct (of 2)'),
    outsideHits: t('留出计数答对数（共 2 题）', 'Held-out counting answers correct (of 2)'),
    goldPct: t('所选样例正确答案的概率（%）', 'Expected token probability on the selected example (%)'),
  },
  run({ batch, steps, probe }) {
    const training = batch === 0 ? templates : [...templates, ...alternateTraining]
    let weights = [0, 0]
    const frames = [frame('底座固定为每句产生两格特征。用带标准答案的指令更新输出权重，两组留出题始终放在一旁。',
      'The frozen backbone supplies two features per sentence. Update the readout on labelled instructions and set both holdouts aside.',
      'x = frozen_encoder(prompt); logits = [w·x, −w·x, 0]',
      ...training.map(example => cell(example.prompt, vector(example.x) + ' → ' + answerTokens[example.target])))]
    for (let i = 0; i < steps; i++) {
      const gradient = [0, 0]
      let loss = 0
      for (const example of training) {
        const p = readInstruction(example, weights)
        loss -= Math.log(p[example.target]) / training.length
        const targetSign = example.target === 0 ? 1 : -1
        const error = p[0] - p[1] - targetSign
        gradient[0] += error * example.x[0] / training.length
        gradient[1] += error * example.x[1] / training.length
      }
      const next = weights.map((weight, j) => weight - 0.5 * gradient[j])
      frames.push(frame('先在同一套权重下读完整批训练指令，再用平均交叉熵的梯度更新两个数。',
        'Read every training instruction with the same weights, then update two numbers using the gradient of mean cross-entropy.',
        'w ← w − 0.5 × mean_gradient',
        cell(t('轮次', 'Update'), i + 1), cell(t('更新前的损失', 'Loss before update'), n(loss)), cell(t('平均梯度', 'Mean gradient'), vector(gradient)),
        cell(same('w'), vector(weights) + ' → ' + vector(next), true)))
      weights = next
    }
    const groups = [templates, heldOut, outside]
    const labels = [t('训练模板', 'Training template'), t('未见改写', 'Unseen paraphrase'), t('未训练的计数题', 'Untrained counting task')]
    const hits = groups.map((examples, i) => {
      let correct = 0
      const reports = examples.map(example => {
        const p = readInstruction(example, weights)
        const predicted = p.indexOf(Math.max(...p))
        if (predicted === example.target) correct++
        return cell(example.prompt, answerTokens[predicted] + ' / ' + answerTokens[example.target] + (predicted === example.target ? ' ✓' : ' ×'))
      })
      frames.push(frame('锁定权重。每行左侧是模型回答，右侧是标准答案。同分时取编号最小的词。',
        'Freeze the weights. Each row shows the model answer on the left and the expected answer on the right. Ties favour the lowest token ID.',
        'predict = argmax(softmax([w·x, −w·x, 0]))', ...reports, cell(labels[i], correct + '/2', true)))
      return correct
    })
    const inspected = groups[probe][0]
    const p = readInstruction(inspected, weights)
    frames.push(frame('放大所选组中的第一条。查看正确答案所占的概率，两组留出样例的答案都没有参加更新。',
      'Inspect the first example in the selected group. Read the probability of its expected answer. Neither holdout group supplied training labels.',
      'p(gold) = softmax(logits)[gold]', cell(inspected.prompt, vector(inspected.x)),
      ...p.map((value, j) => bar(same(answerTokens[j]), value, j === inspected.target))))
    return { frames, outputs: { templateHits: hits[0], heldHits: hits[1], outsideHits: hits[2], goldPct: Math.round(100 * p[inspected.target]) } }
  },
}

export const deepLanguageExperiments: Record<string, ModelExperiment> = {
  'deep-lm-bpe': bpe, 'deep-lm-heads': heads, 'deep-lm-block': block,
  'deep-lm-sample': sampling, 'deep-lm-cache': cache, 'deep-lm-tuning': tuning, 'deep-lm-dispatch': dispatcher,
}
