import type { Localized } from '../shared/types'
import type { ModelExperiment, ModelFrame } from '../shared/modelLab'

function label(zh: string, en: string): Localized {
  return { zh, en }
}

function cell(zh: string, en: string, value: string | number, active = false) {
  return { label: label(zh, en), value: String(value), active }
}

function frame(zh: string, en: string, formula: string, cells: ModelFrame['cells'], columns = 2): ModelFrame {
  return { caption: label(zh, en), formula, cells, columns }
}

const scoreLabel = label('总分', 'Total score')
const lossLabel = label('更新后损失', 'Loss after update')
const relayLabel = label('接线包', 'Wiring kits')
const lampLabel = label('灯包', 'Lamp kits')
const gradientLabel = label('斜率', 'Slope')
const outputLabel = label('输出', 'Output')

export const mathExperiments: Record<string, ModelExperiment> = {
  'math-dot': {
    inputs: { blue: [0, 8], amber: [0, 8], blueWeight: [-4, 4], amberWeight: [-4, 4] },
    metrics: { score: scoreLabel },
    run({ blue, amber, blueWeight, amberWeight }) {
      const first = blue * blueWeight
      const second = amber * amberWeight
      const score = first + second
      return { frames: [
        frame('按蓝、黄顺序排好件数和权重。', 'Line up the counts and weights in blue–amber order.', 'x = [' + blue + ', ' + amber + ']', [
          cell('蓝件数', 'Blue count', blue), cell('黄件数', 'Amber count', amber),
          cell('每件蓝分', 'Points per blue', blueWeight), cell('每件黄分', 'Points per amber', amberWeight),
        ]),
        frame('各列相乘，保留正负号。', 'Multiply within each column, keeping the signs.', 'contributions = [' + first + ', ' + second + ']', [
          cell('蓝件贡献', 'Blue contribution', blue + ' × ' + blueWeight + ' = ' + first, true),
          cell('黄件贡献', 'Amber contribution', amber + ' × ' + amberWeight + ' = ' + second, true),
        ]),
        frame('两项贡献相加，得到点积。', 'Add the contributions to get the dot product.', 'score = ' + first + ' + (' + second + ')', [
          cell('贡献', 'Contributions', '[' + first + ', ' + second + ']'), cell('工单总分', 'Order score', score, true),
        ]),
      ], outputs: { score } }
    },
  },
  'math-matrix': {
    inputs: { small: [0, 6], large: [0, 6], a: [0, 4], b: [0, 4], c: [0, 4], d: [0, 4] },
    metrics: { wires: relayLabel, lamps: lampLabel },
    run({ small, large, a, b, c, d }) {
      const wires = a * small + b * large
      const lamps = c * small + d * large
      return { frames: [
        frame('两列对应小修和大修。两行给出每种工单的用料。', 'Columns refer to small and large jobs. Each row lists one supply.', 'M = [[' + a + ', ' + b + '], [' + c + ', ' + d + ']]', [
          cell('小修 · 接线包', 'Small · wiring', a), cell('大修 · 接线包', 'Large · wiring', b),
          cell('小修 · 灯包', 'Small · lamps', c), cell('大修 · 灯包', 'Large · lamps', d),
        ]),
        frame('第一行和工单向量做点积，装好接线包。', 'Dot the first row with the job counts to pack the wiring kits.', 'wires = ' + a + ' × ' + small + ' + ' + b + ' × ' + large, [
          cell('小修工单', 'Small jobs', small), cell('大修工单', 'Large jobs', large), cell('接线包', 'Wiring kits', wires, true),
        ]),
        frame('第二行使用同一批工单。两行结果组成输出向量。', 'Apply the second row to the same jobs. The two totals form an output vector.', 'lamps = ' + c + ' × ' + small + ' + ' + d + ' × ' + large, [
          cell('接线包', 'Wiring kits', wires), cell('灯包', 'Lamp kits', lamps, true),
        ]),
      ], outputs: { wires, lamps } }
    },
  },
  'math-probability': {
    inputs: { blue: [1, 12], amber: [1, 12] },
    metrics: { total: label('全部签数', 'Total tickets'), bluePct: label('抽中蓝签（%）', 'Blue ticket chance (%)') },
    run({ blue, amber }) {
      const total = blue + amber
      const bluePct = Number((100 * blue / total).toFixed(2))
      return { frames: [
        frame('盒中每张签被抽中的机会都一样。', 'Each ticket in the box has the same chance of being drawn.', 'counts = [' + blue + ', ' + amber + ']', [
          cell('蓝签', 'Blue tickets', blue, true), cell('黄签', 'Amber tickets', amber),
        ]),
        frame('把两色签都算入分母。', 'Include both colors in the denominator.', 'total = ' + blue + ' + ' + amber, [
          cell('蓝签', 'Blue tickets', blue), cell('全部签', 'All tickets', total, true),
        ]),
        frame('蓝签占全部签的份额，就是一次抽中蓝签的概率。', 'The fraction of tickets that are blue gives the probability for one draw.', 'P(blue) = ' + blue + ' / ' + total, [
          cell('蓝签占比', 'Blue share', blue + '/' + total), cell('百分比', 'Percent', bluePct + '%', true),
        ]),
      ], outputs: { total, bluePct } }
    },
  },
  'math-gradient': {
    inputs: { weight: [-4, 8], target: [0, 8], rate: [0, 2] }, fractionalInputs: ['rate'],
    metrics: { gradient: gradientLabel, newWeight: label('更新后刻度', 'Updated setting'), loss: lossLabel },
    run({ weight, target, rate }) {
      const gradient = weight - target
      const newWeight = weight - rate * gradient
      const loss = (newWeight - target) ** 2 / 2
      const left = Math.min(weight, target, newWeight) - 1
      const right = Math.max(weight, target, newWeight) + 1
      const points: [number, number][] = Array.from({ length: 49 }, (_, index) => {
        const x = left + (right - left) * index / 48
        return [x, (x - target) ** 2 / 2]
      })
      const start = { x: weight, y: gradient ** 2 / 2, label: label('起点', 'Start') }
      const finish = { x: newWeight, y: loss, label: label('更新后', 'After') }
      const minimum = { x: target, y: 0, label: label('目标', 'Target') }
      return { frames: [
        frame('读出偏差，把偏差平方后除以二。', 'Read the error, then take half its square.', 'L(w) = (w − t)² / 2', [
          cell('当前刻度 w', 'Setting w', weight), cell('目标 t', 'Target t', target), cell('当前损失', 'Current loss', gradient ** 2 / 2, true),
        ]),
        frame('这条碗形曲线在当前刻度的斜率等于偏差。', 'For this bowl-shaped curve, the slope here equals the error.', 'g = w − t = ' + gradient, [
          cell('斜率 g', 'Slope g', gradient, true), cell('学习率 η', 'Learning rate η', rate),
        ]),
        frame('沿斜率的反方向走一步，重新量损失。', 'Step opposite the slope, then measure the loss again.', 'w′ = ' + weight + ' − ' + rate + ' × (' + gradient + ')', [
          cell('更新后刻度', 'New setting', newWeight, true), cell('更新后损失', 'New loss', loss, true),
        ]),
      ].map((step, i): ModelFrame => ({ ...step, figure: { kind: 'curve', points, markers: i === 2 ? [minimum, start, finish] : [minimum, start] } })), outputs: { gradient, newWeight, loss } }
    },
  },
  'nn-neuron': {
    inputs: { heat: [0, 5], load: [0, 5], heatWeight: [-3, 3], loadWeight: [-3, 3], bias: [-8, 4] },
    metrics: { sum: label('激活前 z', 'Pre-activation z'), signal: outputLabel },
    run({ heat, load, heatWeight, loadWeight, bias }) {
      const sum = heat * heatWeight + load * loadWeight + bias
      const signal = Math.max(0, sum)
      return { frames: [
        frame('两路输入各乘自己的权重。', 'Multiply each input by its own weight.', 'weighted = [' + heat * heatWeight + ', ' + load * loadWeight + ']', [
          cell('温升 × 权重', 'Heat × weight', heat + ' × ' + heatWeight), cell('负载 × 权重', 'Load × weight', load + ' × ' + loadWeight),
        ]),
        frame('相加后加偏置，得到激活前读数。', 'Add both contributions and the bias to get the pre-activation.', 'z = ' + heat * heatWeight + ' + (' + load * loadWeight + ') + (' + bias + ')', [
          cell('偏置 b', 'Bias b', bias), cell('激活前 z', 'Pre-activation z', sum, true),
        ]),
        frame('ReLU 让正数通过，把零和负数变为零。', 'ReLU passes positive values and maps zero and negative values to zero.', 'signal = max(0, ' + sum + ')', [
          cell('输入 z', 'Input z', sum), cell('输出', 'Output', signal, true),
        ]),
      ], outputs: { sum, signal } }
    },
  },
  'nn-hidden': {
    inputs: { left: [0, 8], right: [0, 8], leftGain: [-2, 3], rightGain: [-2, 3] },
    metrics: { leftExtra: label('左侧差值信号', 'Left excess'), rightExtra: label('右侧差值信号', 'Right excess'), signal: outputLabel },
    run({ left, right, leftGain, rightGain }) {
      const leftExtra = Math.max(0, left - right)
      const rightExtra = Math.max(0, right - left)
      const signal = leftExtra * leftGain + rightExtra * rightGain
      return { frames: [
        frame('把同一对电池读数送到两个隐藏单元。', 'Send the same battery pair to both hidden units.', 'x = [' + left + ', ' + right + ']', [
          cell('左电池', 'Left cell', left), cell('右电池', 'Right cell', right),
        ]),
        frame('两个隐藏单元各看一种方向的差，多出来的一侧会发出信号。', 'Each hidden unit detects excess on one side of the pair.', 'hL = ReLU(L − R)    hR = ReLU(R − L)', [
          cell('左多 hL', 'Left excess hL', leftExtra, leftExtra > 0), cell('右多 hR', 'Right excess hR', rightExtra, rightExtra > 0),
        ]),
        frame('读出层给两路信号配权重，再把它们加起来。', 'The readout weights the two signals and adds them.', 'out = ' + leftExtra + ' × ' + leftGain + ' + ' + rightExtra + ' × ' + rightGain, [
          cell('左路贡献', 'Left contribution', leftExtra * leftGain), cell('右路贡献', 'Right contribution', rightExtra * rightGain),
          cell('输出', 'Output', signal, true),
        ]),
      ].map((step, i): ModelFrame => ({ ...step, figure: { kind: 'network', layers: [
        [cell('左电池 L', 'Left L', left, i === 0), cell('右电池 R', 'Right R', right, i === 0)],
        [cell('左多 hL', 'Left excess hL', i >= 1 ? leftExtra : '…', i === 1), cell('右多 hR', 'Right excess hR', i >= 1 ? rightExtra : '…', i === 1)],
        [cell('输出', 'Output', i === 2 ? signal : '…', i === 2)],
      ] } })), outputs: { leftExtra, rightExtra, signal } }
    },
  },
  'nn-backprop': {
    inputs: { x: [1, 4], target: [0, 12], w: [-2, 3], v: [-2, 3], rate: [0, 1], probe: [0, 5] }, fractionalInputs: ['rate'],
    metrics: { before: label('训练前预测', 'Initial prediction'), gradW: label('输入权重梯度', 'Input weight gradient'), gradV: label('输出权重梯度', 'Output weight gradient'),
      newW: label('新输入权重', 'New input weight'), newV: label('新输出权重', 'New output weight'), after: label('训练后预测', 'Updated prediction'), loss: lossLabel, probeOutput: label('复测输出', 'Test prediction') },
    run({ x, target, w, v, rate, probe }) {
      const z = w * x
      const hidden = Math.max(0, z)
      const before = v * hidden
      const error = before - target
      const gradV = error * hidden
      const gradW = error * v * (z > 0 ? 1 : 0) * x
      const newW = w - rate * gradW
      const newV = v - rate * gradV
      const after = newV * Math.max(0, newW * x)
      const loss = (after - target) ** 2 / 2
      const probeOutput = newV * Math.max(0, newW * probe)
      return { frames: [
        frame('输入向前经过隐藏单元和读出权重，得到预测。', 'Pass the input through the hidden unit and readout weight to predict.', 'h = ReLU(w × x)    ŷ = v × h', [
          cell('输入 x', 'Input x', x), cell('输入权重 w', 'Input weight w', w), cell('隐藏值 h', 'Hidden h', hidden), cell('输出权重 v', 'Output weight v', v), cell('预测 ŷ', 'Prediction ŷ', before, true),
        ]),
        frame('比较预测和标签。平方损失对预测的梯度就是这个带符号的偏差。', 'Compare prediction and label. For half-squared loss, the prediction gradient is this signed error.', 'L = (ŷ − t)² / 2    e = ŷ − t', [
          cell('标签 t', 'Label t', target), cell('偏差 e', 'Error e', error, true), cell('损失', 'Loss', error ** 2 / 2),
        ]),
        frame('从输出往回乘。ReLU 的输入为正时传回梯度；此处在零点也取梯度为零。', 'Multiply backward from the output. ReLU passes gradients at positive inputs. This lab uses zero slope at zero.', 'gᵥ = e × h    g𝓌 = e × v × ReLU′(w × x) × x', [
          cell('输出权重梯度', 'Output weight gradient', gradV, true), cell('ReLU 斜率', 'ReLU slope', z > 0 ? 1 : 0), cell('输入权重梯度', 'Input weight gradient', gradW, true),
        ]),
        frame('用同一次反传得到的两个梯度，一起更新权重。', 'Update both weights together using gradients from this backward pass.', 'w′ = w − η × g𝓌    v′ = v − η × gᵥ', [
          cell('学习率 η', 'Learning rate η', rate), cell('新输入权重', 'New input weight', newW, true), cell('新输出权重', 'New output weight', newV, true),
        ]),
        frame('固定更新后的权重，分别预测训练读数和复测读数。', 'Freeze the updated weights and predict both the training input and the test input.', 'predict(u) = v′ × ReLU(w′ × u)', [
          cell('训练输入', 'Training input', x), cell('新预测', 'New prediction', after), cell('新损失', 'New loss', loss), cell('复测输入', 'Test input', probe), cell('复测输出', 'Test output', probeOutput, true),
        ]),
      ].map((step, i): ModelFrame => ({ ...step, figure: { kind: 'network', direction: i === 2 ? 'backward' : 'forward', layers: [
        [cell('输入 x', 'Input x', i === 4 ? probe : x, i === 0)],
        [cell('隐藏单元 h', 'Hidden unit h', i === 4 ? Math.max(0, newW * probe) : hidden, i === 2 || i === 3)],
        [cell('预测 ŷ', 'Prediction ŷ', i === 4 ? probeOutput : before, i === 1 || i === 4)],
      ] } })), outputs: { before, gradW, gradV, newW, newV, after, loss, probeOutput } }
    },
  },
}
