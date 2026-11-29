import type { Localized } from '../shared/types'
import type { ModelExperiment, ModelFrame } from '../shared/modelLab'

const label = (zh: string, en: string): Localized => ({ zh, en })
type Cell = ModelFrame['cells'][number]
const cell = (name: Localized, value: string | number, active = false): Cell => ({ label: name, value: String(value), active })
const frame = (zh: string, en: string, formula: string, cells: Cell[]): ModelFrame =>
  ({ caption: label(zh, en), formula, cells })
const rounded = (n: number) => Number(n.toFixed(2))
const percent = (n: number) => Math.round(n * 100)

// The five coordinates encode part value, part/check/action flags, and position.
// All weights are visible constants in this miniature decoder.
const dictionary = [
  { text: 'BAT', id: 1, embedding: [1, 1, 0, 0, 0] },
  { text: 'FAN', id: 2, embedding: [-1, 1, 0, 0, 0] },
  { text: 'CHECK', id: 3, embedding: [0, 0, 1, 0, 0] },
  { text: 'CHARGE', id: 4, embedding: [0, 0, 0, 1, 0] },
  { text: 'SPIN', id: 5, embedding: [0, 0, 0, 1, 0] },
  { text: 'END', id: 6, embedding: [0, 0, 0, 0, 0] },
]
const vocabulary = new Map(dictionary.map(token => [token.text, token]))
export const tickets = ['BAT FAN CHECK', 'FAN BAT CHECK', 'BAT BAT CHECK', 'FAN FAN CHECK']
type Token = (typeof dictionary)[number]
const tokenize = (text: string) => text.split(' ').map(word => vocabulary.get(word)!)
const vector = (token: Token, index: number, positionOn: number) => [...token.embedding.slice(0, 4), index * positionOn]
const tuple = (n: number[]) => '[' + n.map(rounded).join(', ') + ']'
const wordLabel = (text: string, pos: number) => label(`${pos} · ${text}`, `${pos} · ${text}`)
const softmax = (scores: number[]) => {
  const maximum = Math.max(...scores)
  const exps = scores.map(score => Math.exp(score - maximum))
  const total = exps.reduce((sum, x) => sum + x, 0)
  return exps.map(x => x / total)
}

function readAttention(tokens: Token[], cursor: number, causal: number, recency: number, window: number) {
  const inputs = tokens.map((token, i) => vector(token, i, 1))
  const query = [1, inputs[cursor][2] + inputs[cursor][3]]
  const keys = inputs.map(x => [2 * x[1], x[4] * recency])
  const values = inputs.map(x => x[0])
  const scores = keys.map((key, i) => {
    if (i < cursor - window + 1 || (causal && i > cursor)) return -Infinity
    return (query[0] * key[0] + query[1] * key[1]) / Math.sqrt(2)
  })
  const weights = softmax(scores)
  const context = weights.reduce((sum, weight, i) => sum + weight * values[i], 0)
  return { query, keys, values, scores, weights, context }
}

const tokenExperiment: ModelExperiment = {
  inputs: { ticket: [0, 3], cursor: [0, 2], positionOn: [0, 1] },
  metrics: {
    tokenId: label('所选词元 ID', 'Selected token ID'),
    partValue: label('部件特征', 'Part feature'),
    positionValue: label('位置特征', 'Position feature'),
  },
  run({ ticket, cursor, positionOn }) {
    const tokens = tokenize(tickets[ticket])
    const token = tokens[cursor]
    const embedded = vector(token, cursor, positionOn)
    const frames = [
      frame('按空格把维修工单切成词元。', 'Split this ticket at its spaces.', 'tokens = ticket.split(" ")',
        tokens.map((t, i) => cell(wordLabel(t.text, i), t.text, i === cursor))),
      frame('用词表查编号，同一词元始终拿同一张号码牌。', 'Look up each token in the same vocabulary.', 'ids = [vocab[t] for t in tokens]',
        tokens.map((t, i) => cell(wordLabel(t.text, i), t.id, i === cursor))),
      frame('用编号取一行嵌入向量。第一格记录部件特征。', 'Use the ID to look up an embedding. The first coordinate represents the part.', 'e = embedding[id]',
        [cell(wordLabel(token.text, cursor), tuple(token.embedding), true)]),
      frame('把位置向量加上去，观察最后一格。', 'Add the position vector and inspect the final coordinate.', 'x = e + p',
        [cell(label('词元 e', 'Token e'), tuple(token.embedding)), cell(label('位置 p', 'Position p'), tuple([0, 0, 0, 0, cursor * positionOn])), cell(label('输入 x', 'Input x'), tuple(embedded), true)]),
    ]
    return { frames, outputs: { tokenId: token.id, partValue: embedded[0], positionValue: embedded[4] } }
  },
}

const attentionExperiment: ModelExperiment = {
  inputs: { ticket: [0, 3], cursor: [0, 2], causal: [0, 1], recency: [-1, 1] },
  metrics: {
    visible: label('可见词元数', 'Visible tokens'), futurePct: label('给未来位置的权重（%）', 'Weight on future tokens (%)'),
    context100: label('上下文读数 × 100（取整）', 'Context × 100 (rounded)'),
  },
  run({ ticket, cursor, causal, recency }) {
    const tokens = tokenize(tickets[ticket])
    const { query, keys, values, scores, weights, context } = readAttention(tokens, cursor, causal, recency, tokens.length)
    const frames = [
      frame('选中词元发出查询 Q。每张词卡提供键 K 和内容 V。', 'The selected token supplies a query Q. Each card supplies a key K and a value V.', 'Q = ' + tuple(query),
        tokens.map((token, i) => cell(wordLabel(token.text, i), `K ${tuple(keys[i])} · V ${values[i]}`, i === cursor))),
      frame('两维键的匹配分要除以 √2。遮住的位置记为负无穷。', 'Scale each two-dimensional match by √2. Masked positions get minus infinity.', 'scores = Q @ K.T / √2 + mask',
        scores.map((score, i) => cell(wordLabel(tokens[i].text, i), Number.isFinite(score) ? rounded(score) : '−∞', Number.isFinite(score)))),
      frame('归一化后，遮住的位置分到零份。', 'Softmax turns the scores into shares. Masked slots get zero.', 'a = softmax(scores)',
        weights.map((w, i) => ({ ...cell(wordLabel(tokens[i].text, i), percent(w) + '%', w > 0), height: percent(w), tone: 'weight' } as Cell))),
      frame('每张卡的内容先乘自己的份额，再相加。', 'Multiply each value by its share, then add the contributions.', 'z = Σ aᵢ Vᵢ',
        [...values.map((v, i) => cell(wordLabel(tokens[i].text, i), rounded(weights[i] * v))), cell(label('上下文 z', 'Context z'), rounded(context), true)]),
    ]
    return { frames, outputs: { visible: scores.filter(Number.isFinite).length, futurePct: percent(weights.slice(cursor + 1).reduce((a, b) => a + b, 0)), context100: percent(context) } }
  },
}

const trainingExperiment: ModelExperiment = {
  inputs: { initialWeight: [-1, 1], steps: [0, 4], probe: [0, 1] },
  metrics: {
    updates: label('权重更新次数', 'Weight updates'), chargePct: label('检验工单的 CHARGE 概率（%）', 'CHARGE probability on the test ticket (%)'),
    correctPct: label('检验工单正确词元的概率（%）', 'Probability of the correct test token (%)'),
  },
  run({ initialWeight, steps, probe }) {
    let w = initialWeight
    const frames: ModelFrame[] = [frame('从历史工单中遮住最后一个词，用它作训练标签。', 'Hide the final token in each archived ticket and keep it as the training label.', 'inputs → targets',
      [cell(label('工单 A', 'Ticket A'), 'BAT CHECK → CHARGE'), cell(label('工单 B', 'Ticket B'), 'FAN CHECK → SPIN'), cell(label('起始权重 w', 'Starting weight w'), w, true)])]
    for (let step = 0; step < steps; step++) {
      const battery = step % 2 === 0
      const x = battery ? 1 : -1
      const y = battery ? 1 : 0
      const probability = softmax([w * x, -w * x])[0]
      const gradient = 2 * (probability - y) * x
      const next = w - 0.5 * gradient
      frames.push(frame('比较预测和历史标签，用交叉熵的梯度调整输出权重。', 'Compare the prediction with the archived target and update the output weight using the cross-entropy gradient.', 'w ← w − 0.5 × 2(p − y)x',
        [cell(label('样本', 'Example'), battery ? 'BAT → CHARGE' : 'FAN → SPIN'), cell(label('预测 CHARGE', 'Predicted CHARGE'), percent(probability) + '%'), cell(label('标签 y', 'Label y'), y), cell(label('权重更新', 'Weight update'), `${rounded(w)} → ${rounded(next)}`, true)]))
      w = next
    }
    const x = probe === 0 ? 1 : -1
    const p = softmax([w * x, -w * x])[0]
    frames.push(frame('冻结权重再预测，读取概率，不再写入参数。', 'Freeze the weight and read the prediction probabilities.', 'p = softmax([wx, −wx])',
      [cell(label('检验工单', 'Test ticket'), probe === 0 ? 'BAT CHECK' : 'FAN CHECK'), cell(label('固定权重 w', 'Frozen weight w'), rounded(w)), cell(label('充电', 'CHARGE'), percent(p) + '%', p > 0.5), cell(label('转动', 'SPIN'), percent(1 - p) + '%', p < 0.5)]))
    return { frames, outputs: { updates: steps, chargePct: percent(p), correctPct: percent(probe === 0 ? p : 1 - p) } }
  },
}

const generationExperiment: ModelExperiment = {
  inputs: { ticket: [0, 3], window: [1, 3], polarity: [-1, 1], steps: [1, 2] },
  metrics: {
    firstId: label('首个新词 ID（4 充电，5 转动）', 'First new ID (4 charge, 5 spin)'),
    finalId: label('末尾 ID（6 结束）', 'Final ID (6 end)'), generated: label('新增词元数', 'Tokens generated'),
  },
  run({ ticket, window, polarity, steps }) {
    const tokens = tokenize(tickets[ticket])
    const frames: ModelFrame[] = [frame('将原始工单切成词元，查编号、嵌入并加上位置。', 'Split the ticket. Look up each ID and embedding, then add its position.', 'xᵢ = embedding[idᵢ] + positionᵢ',
      tokens.map((t, i) => cell(wordLabel(t.text, i), `#${t.id} · ${tuple(vector(t, i, 1))}`)))]
    const generated: number[] = []
    for (let i = 0; i < steps; i++) {
      const cursor = tokens.length - 1
      const { context, weights } = readAttention(tokens, cursor, 1, 1, window)
      frames.push(frame('末词在可见窗口内汇集部件线索。', 'The final token gathers part signals inside its visible window.', `z = Σ aᵢ Vᵢ = ${rounded(context)}`,
        tokens.map((t, j) => ({ ...cell(wordLabel(t.text, j), percent(weights[j]) + '%', weights[j] > 0), height: percent(weights[j]), tone: 'weight' } as Cell))))
      const stop = tokens[cursor].embedding[3]
      const logits = [4 * polarity * context, -4 * polarity * context, 8 * stop - 4]
      const probabilities = softmax(logits)
      const winner = logits.indexOf(Math.max(...logits))
      const next = dictionary[3 + winner]
      frames.push(frame('读出头给三个候选打分。取概率最高者，同分取较小编号。', 'The output head scores three candidates. Take the highest probability, breaking ties by lower ID.', `logits = [4wz, −4wz, 8a − 4] = ${tuple(logits)}`,
        probabilities.map((p, j) => ({ ...cell(label(dictionary[j + 3].text, dictionary[j + 3].text), percent(p) + '%', j === winner), height: percent(p), tone: 'output' } as Cell))))
      generated.push(next.id)
      tokens.push(next)
      frames.push(frame(next.text === 'END' ? '读到结束词，关闭工单。' : '接上新词，下一轮从整段新前缀出发。', next.text === 'END' ? 'The end token closes the ticket.' : 'Append the new token. The next step reads this longer prefix.', 'prefix.append(next_token)',
        tokens.map((t, j) => cell(wordLabel(t.text, j), t.id, j === tokens.length - 1))))
      if (next.text === 'END') break
    }
    return { frames, outputs: { firstId: generated[0], finalId: generated.at(-1)!, generated: generated.length } }
  },
}

export const languageExperiments: Record<string, ModelExperiment> = {
  'lm-tokens': tokenExperiment, 'lm-attention': attentionExperiment,
  'lm-pretrain': trainingExperiment, 'lm-generate': generationExperiment,
}
