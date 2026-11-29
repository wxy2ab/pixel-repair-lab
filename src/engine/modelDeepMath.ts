import type { ModelExperiment, ModelFrame } from '../shared/modelLab'
import type { Localized } from '../shared/types'

const text = (zh: string, en: string): Localized => ({ zh, en })
const round = (n: number) => Number(n.toFixed(3))
const cell = (zh: string, en: string, value: string | number, active = false) =>
  ({ label: text(zh, en), value: String(typeof value === 'number' ? round(value) : value), active })
const step = (zh: string, en: string, formula: string, ...cells: ModelFrame['cells']): ModelFrame =>
  ({ caption: text(zh, en), formula, cells, columns: cells.length > 4 ? 3 : 2 })
const squared = (n: number) => n * n
const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
const series = (list: number[]) => '[' + list.map(round).join(', ') + ']'
const prototypeLabel = text('最近档案（A=1，B=2）', 'Nearest profile (A=1, B=2)')
const posteriorLabel = text('亮灯件中故障占比（%）', 'Fault share among alerts (%)')
const mseLabel = text('均方误差', 'Mean squared error')

function compareProfiles(speed: number, current: number, scaled: number) {
  // Subtracting two z-scores cancels the shared training mean in each channel.
  const sigma = scaled ? 10 : 1
  const speedA = (speed - 20) / sigma, currentA = current - 2
  const speedB = (speed - 50) / sigma, currentB = current - 6
  const a = squared(speedA) + squared(currentA), b = squared(speedB) + squared(currentB)
  return { a, b, profile: a <= b ? 1 : 2, speedA, currentA, speedB, currentB }
}

const distance: ModelExperiment = {
  inputs: { speed: [20, 50], current: [1, 7], scaled: [0, 1] },
  metrics: { a: text('到 A 的平方距离', 'Squared distance to A'), b: text('到 B 的平方距离', 'Squared distance to B'), profile: prototypeLabel },
  run({ speed, current, scaled }) {
    const { a, b, profile, speedA, currentA, speedB, currentB } = compareProfiles(speed, current, scaled)
    return { frames: [
      step('把新读数放在两张旧档案旁。', 'Place the new reading beside both reference profiles.', 'x = [speed, current]',
        cell('新读数', 'New reading', series([speed, current]), true), cell('档案 A', 'Profile A', '[20, 2]'), cell('档案 B', 'Profile B', '[50, 6]')),
      step('两列各减各的参考值，再除以所选刻度。历史转速的标准差为 10，电流的标准差为 1。', 'Subtract each reference coordinate and divide by its selected scale. Historical speed has standard deviation 10 and current has standard deviation 1.', 'Δ = (x − reference) / scale',
        cell('每格刻度', 'Scale per axis', series([scaled ? 10 : 1, 1])), cell('相对 A 的格数', 'Offset from A', series([speedA, currentA]), true), cell('相对 B 的格数', 'Offset from B', series([speedB, currentB]), true)),
      step('平方后相加。较短的条指向更近的档案，平手时取 A。', 'Square and add. The shorter bar marks the nearer profile. A wins ties.', 'd² = Δspeed² + Δcurrent²',
        { ...cell('A 的平方距离', 'Squared distance to A', a), height: 100 * a / Math.max(a, b) },
        { ...cell('B 的平方距离', 'Squared distance to B', b), height: 100 * b / Math.max(a, b) },
        cell('归入档案', 'Selected profile', profile === 1 ? 'A' : 'B', true)),
    ], outputs: { a: round(a), b: round(b), profile } }
  },
}

function alarmCounts(prior: number, sensitivity: number, falseRate: number) {
  const faults = 10 * prior
  const trueAlerts = faults * sensitivity / 100
  const falseAlerts = (1000 - faults) * falseRate / 100
  return { faults, trueAlerts, falseAlerts, posterior: 100 * trueAlerts / (trueAlerts + falseAlerts) }
}

const diagnosis: ModelExperiment = {
  inputs: { prior: [1, 90], sensitivity: [10, 100], falseRate: [1, 60] },
  metrics: { trueAlerts: text('预计真报警数', 'Expected true alerts'), falseAlerts: text('预计误报警数', 'Expected false alerts'), posterior: posteriorLabel },
  run({ prior, sensitivity, falseRate }) {
    const { faults, trueAlerts, falseAlerts, posterior } = alarmCounts(prior, sensitivity, falseRate)
    return { frames: [
      step('先把一千件来货按历史故障比例分成两组。', 'Use the prior fault rate to split a forecast of 1,000 arrivals into two groups.', 'N(fault) = 1000 × prior',
        cell('预计故障', 'Expected faulty', faults, true), cell('预计正常', 'Expected healthy', 1000 - faults), cell('原先故障率', 'Prior fault rate', prior + '%')),
      step('同一盏红灯可能来自两个组。分别算每组会亮几盏。', 'Alerts can come from either group. Calculate the expected alert count separately in each group.', 'T = faults × sensitivity    F = healthy × false alarm rate',
        cell('检出率', 'Sensitivity', sensitivity + '%'), cell('误报率', 'False alarm rate', falseRate + '%'), cell('真报警 T', 'True alerts T', trueAlerts, true), cell('误报警 F', 'False alerts F', falseAlerts, true)),
      step('只在亮灯组内重新数比例。把真报警的条与整架的条对齐比较。', 'Count within the alert group. Compare the true-alert bar against the full alert shelf.', 'P(fault | alert) = T / (T + F)',
        { ...cell('故障且亮灯', 'Fault and alert', trueAlerts), height: posterior },
        { ...cell('全部亮灯件', 'All alerts', trueAlerts + falseAlerts), height: 100 },
        cell('后验概率', 'Posterior', round(posterior) + '%', true)),
    ], outputs: { trueAlerts: round(trueAlerts), falseAlerts: round(falseAlerts), posterior: round(posterior) } }
  },
}

const lineFit: ModelExperiment = {
  inputs: { slope: [0, 5], bias: [0, 5], bump: [0, 6], probe: [0, 5] },
  metrics: { mse: mseLabel, prediction: text('新读数的预测', 'Prediction on the probe'), residualSum: text('残差和（预测减实测）', 'Residual sum (prediction minus label)') },
  run({ slope, bias, bump, probe }) {
    const observed = [1, 3 + bump, 5]
    const predicted = [bias, slope + bias, 2 * slope + bias]
    const errors = predicted.map((value, i) => value - observed[i])
    const mse = mean(errors.map(squared))
    const prediction = slope * probe + bias
    const lossFrame = step('用每一张记录投票。残差平方后求平均，大偏差占得更多。', 'Let every record contribute. Average the squared residuals so larger misses count more.', 'MSE = Σ (ŷ − y)² / 3',
      cell('三项平方', 'Squared residuals', series(errors.map(squared))), cell('均方误差', 'Mean squared error', mse, true))
    lossFrame.figure = { kind: 'curve', points: Array.from({ length: 11 }, (_, i) => {
      const b = i / 2
      return [b, round(mean(observed.map((y, x) => squared(slope * x + b - y))))]
    }), markers: [{ x: bias, y: round(mse), label: text('当前截距 b', 'Current intercept b') }] }
    return { frames: [
      step('横排是负载 0、1、2。中间记录可能带有偏差。', 'Loads are 0, 1 and 2. The middle label can carry an offset.', 'ŷ = w × x + b',
        cell('实测工时', 'Observed times', series(observed)), cell('斜率 w', 'Slope w', slope), cell('截距 b', 'Intercept b', bias)),
      step('同一条直线预测三次。把每个预测减去它对应的实测值。', 'Use the same line three times and subtract each observed label from its prediction.', 'eᵢ = ŷᵢ − yᵢ',
        cell('预测', 'Predictions', series(predicted)), cell('残差', 'Residuals', series(errors), true)),
      lossFrame,
      step('固定直线参数，把一张新工单的负载代进去。', 'Freeze both line parameters and read a new job.', 'ŷ(probe) = w × probe + b',
        cell('新工单负载', 'Probe load', probe), cell('预测工时', 'Predicted time', prediction, true)),
    ], outputs: { mse: round(mse), prediction, residualSum: errors.reduce((a, b) => a + b, 0) } }
  },
}

const dispatch: ModelExperiment = {
  inputs: { speed: [20, 50], current: [1, 7], scaled: [0, 1], cutoff: [20, 90], load: [0, 5], slope: [1, 3], bias: [0, 3] },
  metrics: { profile: prototypeLabel, posterior: posteriorLabel, inspect: text('复检工单（1=开单）', 'Inspection order (1=open)'), minutes: text('安排的复检分钟', 'Scheduled inspection minutes') },
  run({ speed, current, scaled, cutoff, load, slope, bias }) {
    const { a, b, profile } = compareProfiles(speed, current, scaled)
    const prior = profile === 1 ? 10 : 40
    const { trueAlerts, falseAlerts, posterior } = alarmCounts(prior, 80, 10)
    const inspect = Number(posterior >= cutoff)
    const minutes = inspect * (slope * load + bias)
    return { frames: [
      step('用读数找到参考档案。A 批原先有 10% 故障，B 批有 40%。', 'Match the reading to its reference. Prior fault rates are 10% for A and 40% for B.', 'profile = nearest([speed, current])',
        cell('转速与电流', 'Speed and current', series([speed, current])), cell('A / B 平方距离', 'A / B squared distances', series([a, b])), cell('选中档案', 'Selected profile', profile === 1 ? 'A' : 'B', true)),
      step('此件已经亮灯。两组的检出率都是 80%，误报率都是 10%。', 'This item raised an alert. Both profiles detect 80% of faults and flag 10% of healthy items.', 'p = T / (T + F)',
        cell('原先故障率', 'Prior', prior + '%'), cell('预计真 / 误报警', 'Expected true / false alerts', series([trueAlerts, falseAlerts])), cell('亮灯后故障率', 'Posterior', round(posterior) + '%', true)),
      step('达到门槛才开复检工单，并用工时线估算占台时间。', 'Open an order at or above the threshold, then estimate its time on the bench.', 'minutes = inspect × (w × load + b)',
        cell('门槛', 'Threshold', cutoff + '%'), cell('负载 / 斜率 / 截距', 'Load / slope / intercept', series([load, slope, bias])), cell('复检工单', 'Inspection order', inspect), cell('占用分钟', 'Minutes scheduled', minutes, true)),
    ], outputs: { profile, posterior: round(posterior), inspect, minutes } }
  },
}

function probabilities(logits: number[]) {
  const peak = Math.max(...logits)
  const exps = logits.map(x => Math.exp(x - peak))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map(x => x / sum)
}

const softmaxHead: ModelExperiment = {
  inputs: { a: [-3, 4], b: [-3, 4], c: [-3, 4], target: [1, 3] },
  metrics: { winner: text('预测料盒（A=1，B=2，C=3）', 'Predicted tray (A=1, B=2, C=3)'), targetPct: text('正确料盒的概率（%）', 'Correct tray probability (%)'), ce: text('交叉熵损失', 'Cross-entropy loss') },
  run({ a, b, c, target }) {
    const logits = [a, b, c], p = probabilities(logits)
    const winner = p.indexOf(Math.max(...p)) + 1, targetP = p[target - 1], ce = -Math.log(targetP)
    const shares = p.map((v, i) => ({ ...cell('料盒 ' + 'ABC'[i], 'Tray ' + 'ABC'[i], round(v * 100) + '%', i + 1 === target), height: v * 100 }))
    return { frames: [
      step('读出层给每个料盒一个分数。标签是实际应该投递的料盒。', 'The readout scores each tray. The label names the correct tray.', 'z = [zA, zB, zC]',
        cell('原始分数', 'Logits', series(logits)), cell('标签', 'Label', 'ABC'[target - 1], true)),
      step('取指数再分份额。计算时可同时减去最高分，比例保持相同。', 'Exponentiate the scores and divide into shares. Subtracting the same maximum keeps their proportions.', 'pᵢ = exp(zᵢ − max z) / Σ exp(zⱼ − max z)', ...shares),
      step('只取标签那一格的概率。越不相信正确料盒，这次损失越大。', 'Read the probability assigned to the labelled tray. Less probability on the correct tray yields greater loss.', 'L = −ln p[label]',
        cell('预测料盒（平手取靠前者）', 'Prediction (first on ties)', 'ABC'[winner - 1]), cell('标签概率', 'Label probability', round(targetP)), cell('交叉熵', 'Cross-entropy', ce, true)),
    ], outputs: { winner, targetPct: round(targetP * 100), ce: round(ce) } }
  },
}

const minibatch: ModelExperiment = {
  inputs: { w: [0, 4], rate: [0, 1], batch: [1, 3], labelA: [0, 6], labelB: [0, 6] }, fractionalInputs: ['rate'],
  metrics: { gradient: text('批次平均梯度', 'Batch mean gradient'), next: text('新权重', 'Updated weight'), loss: text('两件平均半平方损失', 'Mean half-squared loss on both') },
  run({ w, rate, batch, labelA, labelB }) {
    const signals = [1, 2], labels = [labelA, labelB]
    const gradients = signals.map((h, i) => (w * h - labels[i]) * h)
    const active = batch === 3 ? [0, 1] : [batch - 1]
    const gradient = mean(active.map(i => gradients[i])), next = w - rate * gradient
    const loss = mean(signals.map((h, i) => squared(next * h - labels[i]) / 2))
    return { frames: [
      step('冻结旧权重，同一次读出分别处理两只电池的隐藏信号。', 'Freeze the old weight and apply the same readout to both hidden signals.', 'ŷᵢ = w × hᵢ',
        cell('隐藏信号 A / B', 'Hidden signals A / B', series(signals)), cell('标签 A / B', 'Labels A / B', series(labels)), cell('预测 A / B', 'Predictions A / B', series(signals.map(h => h * w)))),
      step('每件分别给出半平方损失的梯度。亮起的工单被选入当前批次。', 'Each item contributes its own half-squared loss gradient. Lit orders belong to this batch.', 'gᵢ = (ŷᵢ − yᵢ) × hᵢ',
        cell('A 梯度', 'A gradient', gradients[0], active.includes(0)), cell('B 梯度', 'B gradient', gradients[1], active.includes(1))),
      step('先平均被选中的梯度，再更新一次。用同一把新尺重新读两件。', 'Average the selected gradients and make one update. Recheck both items with the new weight.', 'w′ = w − η × mean(g)',
        cell('平均梯度', 'Mean gradient', gradient), cell('步长 η', 'Learning rate η', rate), cell('新权重', 'Updated weight', next, true), cell('两件平均损失', 'Mean loss on both', loss)),
    ], outputs: { gradient: round(gradient), next: round(next), loss: round(loss) } }
  },
}

const validation: ModelExperiment = {
  inputs: { trainLabel: [2, 8], validLabel: [1, 6], rate: [0.25, 1], epochs: [1, 6], keepBest: [0, 1] }, fractionalInputs: ['rate'],
  metrics: { epoch: text('交付轮次', 'Selected epoch'), weight: text('交付权重', 'Selected weight'), trainLoss: text('交付模型的训练损失', 'Training loss of selected model'), validLoss: text('交付模型的验证损失', 'Validation loss of selected model') },
  run({ trainLabel, validLabel, rate, epochs, keepBest }) {
    const loss = (weight: number, label: number) => squared(weight - label) / 2
    let w = 0, bestW = 0, bestEpoch = 0
    const trainingPoints: [number, number][] = [[0, loss(w, trainLabel)]]
    const validationPoints: [number, number][] = [[0, loss(w, validLabel)]]
    const lossHistory = (cursorX: number): ModelFrame['figure'] => ({
      kind: 'series', cursorX, xLabel: text('轮次', 'Epoch'), yLabel: text('半平方损失', 'Half-squared loss'),
      series: [
        { label: text('训练', 'Training'), points: [...trainingPoints] },
        { label: text('验证', 'Validation'), points: [...validationPoints] },
      ],
    })
    const frames = [step('固定单元输出 h=1。旧批次参与学习，新班次留作验证。先保存第 0 轮。', 'The hidden output is fixed at h=1. Train on the old batch and keep the next shift for validation. Save epoch zero.', 'ŷ = w × 1',
      cell('训练标签', 'Training label', trainLabel), cell('验证标签', 'Validation label', validLabel), cell('初始权重', 'Initial weight', w))]
    for (let i = 1; i <= epochs; i++) {
      w -= rate * (w - trainLabel)
      if (loss(w, validLabel) < loss(bestW, validLabel)) { bestW = w; bestEpoch = i }
      trainingPoints.push([i, loss(w, trainLabel)])
      validationPoints.push([i, loss(w, validLabel)])
      const checkpoint = step('只用训练误差改权重，再用验证件给这轮打分。沿两条线对照同一轮的损失。', 'Update using the training error, then score this epoch on the validation item. Compare both losses at the same epoch.', 'w ← w − η(w − y_train)',
        cell('轮次 / 权重', 'Epoch / weight', series([i, w])), cell('训练损失', 'Training loss', loss(w, trainLabel)), cell('验证损失', 'Validation loss', loss(w, validLabel), true), cell('目前最佳轮', 'Best epoch so far', bestEpoch))
      checkpoint.figure = lossHistory(i)
      frames.push(checkpoint)
    }
    const chosen = keepBest ? bestW : w
    const epoch = keepBest ? bestEpoch : epochs
    const delivery = step('竖线停在交付的那一轮。沿竖线找到当时的训练损失和验证损失。', 'The cursor marks the checkpoint for delivery. Read both the training loss and the validation loss at that epoch.', 'deploy(checkpoint)',
      cell('交付轮次', 'Selected epoch', epoch), cell('冻结的权重', 'Frozen weight', chosen, true), cell('验证损失', 'Validation loss', loss(chosen, validLabel)))
    delivery.figure = lossHistory(epoch)
    frames.push(delivery)
    return { frames, outputs: { epoch, weight: round(chosen), trainLoss: round(loss(chosen, trainLabel)), validLoss: round(loss(chosen, validLabel)) } }
  },
}

const classifier: ModelExperiment = {
  inputs: { batch: [0, 1], rate: [0.5, 2], keepBest: [0, 1], shift: [0, 1], probe: [0, 1] }, fractionalInputs: ['rate'],
  metrics: { epoch: text('选中检查点', 'Selected checkpoint'), routePct: text('送往 B 盒概率（%）', 'Probability of tray B (%)'), validCE: text('验证交叉熵', 'Validation cross-entropy') },
  run({ batch, rate, keepBest, shift, probe }) {
    // The sign of the tape is the difference of two fixed ReLU features.
    // A concordant label agrees with the tape. Alternating signs balance bright and dark tape.
    const samples = (concordant: number, total: number) => Array.from({ length: total }, (_, i) => {
      const x = i % 2 === 0 ? 1 : -1
      return { x, y: Number(i < concordant ? x === 1 : x === -1) }
    })
    const train = batch === 0 ? samples(4, 4) : samples(6, 8)
    const valid = samples(shift === 0 ? 5 : 6, 8)
    const prob = (w: number, x: number) => probabilities([0, w * x])[1]
    const error = (w: number, pairs: typeof train) => mean(pairs.map(({ x, y }) => -Math.log(y ? prob(w, x) : 1 - prob(w, x))))
    let w = 0, best = 0, bestEpoch = 0
    const frames = [step('亮纹给 +1，暗纹给 −1。两组隐藏单元分别读亮和暗，输出差交给分类头。', 'Bright tape gives +1 and dark tape gives −1. Separate hidden units read bright and dark, then pass their difference to the classifier.', 'h = ReLU(x) − ReLU(−x)    logits = [0, w × h]',
      cell('训练中花纹与料盒相符', 'Tape agrees in training', batch === 0 ? '4/4' : '6/8'), cell('验证中花纹与料盒相符', 'Tape agrees in validation', shift === 0 ? '5/8' : '6/8'), cell('起始权重', 'Initial weight', w))]
    for (let i = 1; i <= 5; i++) {
      const gradient = mean(train.map(({ x, y }) => (prob(w, x) - y) * x))
      w -= rate * gradient
      const ce = error(w, valid)
      if (ce < error(best, valid)) { best = w; bestEpoch = i }
      frames.push(step('平均本批的分类梯度并训练一次。验证批只给保存的检查点打分。', 'Average this batch’s classification gradients for one update. The validation batch only scores the checkpoint.', 'w ← w − η × mean[(pB − y) × h]',
        cell('轮次', 'Epoch', i), cell('批梯度', 'Batch gradient', gradient), cell('新权重', 'New weight', w, true), cell('验证交叉熵', 'Validation cross-entropy', ce)))
    }
    const selected = keepBest ? best : w, epoch = keepBest ? bestEpoch : 5
    const x = probe === 1 ? 1 : -1, p = prob(selected, x)
    frames.push(step('取回检查点，用冻结的分类头读一件新货。', 'Restore the chosen checkpoint and score an unseen item with the frozen readout.', 'pB = softmax([0, w × h])[1]',
      cell('隐藏信号', 'Hidden signal', x), cell('检查点', 'Checkpoint', epoch), cell('送 B 盒', 'Tray B', round(p * 100) + '%', true)))
    return { frames, outputs: { epoch, routePct: round(p * 100), validCE: round(error(selected, valid)) } }
  },
}

const invoices: ModelExperiment = {
  inputs: { partA: [1, 6], partB: [1, 6], m: [1, 3], n: [1, 3], misprint: [0, 1], guessA: [1, 8], guessB: [1, 8], verdict: [0, 2] },
  metrics: {
    rank: text('独立的配方行数', 'Independent recipe rows'), recipeSize: text('第二单零件数', 'Parts on second invoice'),
    bothFit: text('试价符合两单（1=是）', 'Prices fit both invoices (1=yes)'), verdictRight: text('解的判断正确（1=是）', 'Correct solution count (1=yes)'),
  },
  run({ partA, partB, m, n, misprint, guessA, guessB, verdict }) {
    const first = partA + partB, second = m * partA + n * partB + misprint
    const coefficient = n - m, difference = second - m * first
    const rank = coefficient === 0 ? 1 : 2
    const solutions = coefficient !== 0 ? 1 : difference === 0 ? 2 : 0
    const lastX = Math.max(first, guessA)
    const xs = Array.from({ length: lastX + 1 }, (_, i) => i)
    const lines = step('横轴试线圈价格。每条线给出要凑够该单总额，灯泡应有的价格。', 'Try a coil price on the horizontal axis. Each line shows the lamp price needed to balance its invoice.', 'y₁ = S₁ − x    y₂ = (S₂ − mx) / n',
      cell('试线圈价 x', 'Trial coil price x', guessA), cell('第一单要求 y', 'Lamp price on invoice 1', first - guessA), cell('第二单要求 y', 'Lamp price on invoice 2', (second - m * guessA) / n))
    lines.figure = {
      kind: 'series', cursorX: guessA, xLabel: text('线圈价 x', 'Coil price x'), yLabel: text('灯泡价 y', 'Lamp price y'),
      series: [
        { label: text('第一单', 'Invoice 1'), points: xs.map(x => [x, first - x]) },
        { label: text('第二单', 'Invoice 2'), points: xs.map(x => [x, round((second - m * x) / n)]) },
      ],
    }
    const result = coefficient !== 0
      ? step('两条线在这里相交。先分出灯泡的价格，再用第一单算线圈。', 'The lines intersect here. Recover the lamp price and use the first invoice to recover the coil price.', 'y = ΔS / (n − m)    x = S₁ − y',
        cell('交点 x', 'Intersection x', first - difference / coefficient, true), cell('交点 y', 'Intersection y', difference / coefficient, true))
      : step(difference === 0 ? '消去后两边都是零，两单描述同一条线。线上有许多组可行价格。' : '消去后零等于一个非零数。配方成倍，收据总额却没有成倍，两条线平行。',
        difference === 0 ? 'Elimination leaves zero on both sides. The invoices describe one line with many candidate prices.' : 'Elimination equates zero with a nonzero number. The recipes are proportional but the totals disagree, producing parallel lines.',
        '0 × y = ' + difference, cell('独立配方行数', 'Independent recipe rows', rank), cell('相容（1=是）', 'Consistent (1=yes)', Number(difference === 0), true))
    const bothFit = Number(guessA + guessB === first && m * guessA + n * guessB === second)
    return { frames: [
      step('遮住两个单价。账单留下每种零件的数量和实付总额。', 'Cover the unit prices. Keep the part counts and the amount paid on each invoice.', 'x + y = S₁    mx + ny = S₂',
        cell('第一单 [线圈, 灯泡]', 'Invoice 1 [coils, lamps]', '[1, 1]'), cell('第一单总额 S₁', 'First total S₁', first),
        cell('第二单 [线圈, 灯泡]', 'Invoice 2 [coils, lamps]', series([m, n])), cell('第二单总额 S₂', 'Second total S₂', second)),
      lines,
      step('第二单减去 m 份第一单，线圈项互相抵消。剩下的式子能否给灯泡定价？', 'Subtract m copies of the first invoice from the second to cancel coils. Does the remainder determine the lamp price?', '(n − m)y = S₂ − mS₁',
        cell('剩余灯泡系数', 'Remaining lamp coefficient', coefficient, true), cell('剩余总额', 'Remaining total', difference, true)),
      result,
      step('把自己选的两个单价分别代回两单，核对两个实付总额。', 'Plug your two chosen prices into both invoices and compare both totals.', 'check(x + y, mx + ny)',
        cell('试价 [x,y]', 'Trial [x,y]', series([guessA, guessB])), cell('试算总额', 'Trial totals', series([guessA + guessB, m * guessA + n * guessB])),
        cell('实付总额', 'Receipt totals', series([first, second])), cell('两单都符合', 'Both match', bothFit, true)),
    ], outputs: { rank, recipeSize: m + n, bothFit, verdictRight: Number(verdict === solutions) } }
  },
}

const xorSwitch: ModelExperiment = {
  inputs: { hidden: [0, 1], firstGain: [-2, 2], secondGain: [-2, 2], bias: [-2, 2], probe: [0, 3] },
  metrics: {
    matches: text('符合工单的组合（共 4 种）', 'Matching patterns (out of 4)'), singleLeft: text('只开左灯输出', 'Left-only output'),
    singleRight: text('只开右灯输出', 'Right-only output'), doubleOn: text('双开时的输出', 'Both-on output'),
  },
  run({ hidden, firstGain, secondGain, bias, probe }) {
    const truth = [0, 1, 1, 0]
    const rows = truth.map((target, i) => {
      const left = Math.floor(i / 2), right = i % 2, sum = left + right
      const first = hidden ? Math.max(0, sum) : left, second = hidden ? Math.max(0, sum - 1) : right
      const score = firstGain * first + secondGain * second + bias
      return { left, right, first, second, score, output: Number(score > 0), target }
    })
    const selected = rows[probe], matches = rows.filter(row => row.output === row.target).length
    const signals = step(hidden ? '隐藏层分别检测总开关数和超过一只的部分。两只都开时，第二个特征才出现。' : '直连模式把左右开关原样送给最后一个单元。',
      hidden ? 'The hidden units detect the switch count and the excess above one. The second feature appears only with both on.' : 'Direct mode sends the left and right switch values straight to the readout.',
      hidden ? 'h₁ = ReLU(L + R)    h₂ = ReLU(L + R − 1)' : 'h₁ = L    h₂ = R',
      cell('左开关 L', 'Left switch L', selected.left), cell('右开关 R', 'Right switch R', selected.right),
      cell('送到第一路', 'First feature', selected.first, true), cell('送到第二路', 'Second feature', selected.second, true))
    const inputs = [cell('左', 'Left', selected.left), cell('右', 'Right', selected.right)]
    const features = [cell('总数', 'Count', selected.first, true), cell('超过一只', 'Over one', selected.second, true)]
    const output = [cell('输出', 'Output', selected.output)]
    signals.figure = { kind: 'network', layers: hidden ? [inputs, features, output] : [inputs, output] }
    return { frames: [
      step('验收灯应只在两只开关状态不同时点亮。先选一组查看，再对照整张表。', 'The lamp should light only when the two switches differ. Inspect a pattern, then compare all four.', 'target = L XOR R',
        cell('选中 [L,R]', 'Selected [L,R]', series([selected.left, selected.right])), cell('要求的灯态', 'Target lamp', selected.target, true)),
      signals,
      step('给两个信号乘读出权重并加偏置。总分严格大于零才亮灯。', 'Weight both features and add the bias. The lamp lights only for a strictly positive score.', 'score = u × h₁ + v × h₂ + b',
        cell('两项贡献', 'Contributions', series([firstGain * selected.first, secondGain * selected.second])), cell('偏置', 'Bias', bias), cell('总分', 'Score', selected.score), cell('输出灯', 'Lamp output', selected.output, true)),
      step('横向改变左开关，纵向改变右开关。每格从实际灯态指向目标灯态，实心表示亮。', 'Left changes across columns and right changes down rows. Each tile shows actual → target, with a filled lamp for on.', 'actual → target',
        ...[rows[0], rows[2], rows[1], rows[3]].map(row => cell('开关 ' + row.left + row.right, 'Switches ' + row.left + row.right,
          (row.output ? '1 ●' : '0 ○') + ' → ' + (row.target ? '1 ●' : '0 ○'), row.output !== row.target))),
    ], outputs: { matches, singleLeft: rows[2].output, singleRight: rows[1].output, doubleOn: rows[3].output } }
  },
}

export const deepMathExperiments: Record<string, ModelExperiment> = {
  'deep-math-equations': invoices,
  'deep-nn-xor': xorSwitch,
  'deep-math-distance': distance,
  'deep-math-diagnosis': diagnosis,
  'deep-math-line': lineFit,
  'deep-math-dispatch': dispatch,
  'deep-nn-softmax': softmaxHead,
  'deep-nn-batch': minibatch,
  'deep-nn-validation': validation,
  'deep-nn-sorter': classifier,
}
