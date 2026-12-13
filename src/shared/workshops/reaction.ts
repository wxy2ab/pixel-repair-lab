import type { Locale, Localized } from '../types'
import type { Settings, WorkshopRun } from './types'

export const reactionControls = ['left', 'oxygen', 'product', 'stock', 'gas']

// Count atoms per formula unit. The diagrams show composition, not molecular geometry.
const recipes = [
  { element: 'H', reactant: 'H₂', oxide: 'H₂O', sourceAtoms: 2, productAtoms: 2, productO: 1 },
  { element: 'Mg', reactant: 'Mg', oxide: 'MgO', sourceAtoms: 1, productAtoms: 1, productO: 1 },
  { element: 'Fe', reactant: 'Fe', oxide: 'Fe₂O₃', sourceAtoms: 1, productAtoms: 2, productO: 3 },
  { element: 'Al', reactant: 'Al', oxide: 'Al₂O₃', sourceAtoms: 1, productAtoms: 2, productO: 3 },
]
type Supply = { stock: number; gas: number; target: number; yieldPct: number }
type Output = { theory: number; collected: number; stockLeft: number; gasLeft: number }
export type ReactionFrame = typeof recipes[number] & {
  left: number
  oxygen: number
  product: number
  counts: [number, number][]
  supply?: Supply
  output?: Output
  stage: 'setup' | 'element' | 'oxygen' | 'balance' | 'limit' | 'yield'
  caption: Localized
}

export function amount(n: number) {
  return Number(n.toFixed(3))
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}

export function runReaction(s: Settings): WorkshopRun<ReactionFrame> {
  const { recipe, left, oxygen, product, stock, gas, target, yieldPct } = s
  const hasSupply = ['stock', 'gas', 'target', 'yieldPct'].some(key => Object.hasOwn(s, key))
  const valid = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max
  if (!valid(recipe + 1, recipes.length) || ![left, oxygen, product].every(n => valid(n, 6)) ||
    (hasSupply && (!valid(stock, 60) || !valid(gas, 60) || !valid(target, 60) || !valid(yieldPct, 100))) ||
    Object.keys(s).length !== (hasSupply ? 8 : 4)) {
    throw new Error('Invalid reaction settings.')
  }
  const formula = recipes[recipe]
  const { element, reactant, oxide, sourceAtoms, productAtoms, productO } = formula
  const counts: ReactionFrame['counts'] = [[left * sourceAtoms, product * productAtoms], [oxygen * 2, product * productO]]
  const supply = hasSupply ? { stock, gas, target, yieldPct } : undefined
  const frames: ReactionFrame[] = []
  function frame(stage: ReactionFrame['stage'], zh: string, en: string, output?: Output) {
    frames.push({ ...formula, left, oxygen, product, counts, supply, output, stage, caption: { zh, en } })
  }
  function result(passed: boolean) {
    return { frames, passed, feedback: frames[frames.length - 1].caption }
  }

  frame('setup', '每组圆片代表一份化学式里的原子。只改前面的份数，保留右下角的小数字。',
    'Each cluster shows the atoms in one formula. Change the number of copies and keep the subscripts fixed.')
  frame('element', `数 ${element} 原子。左边 ${left} × ${sourceAtoms}，右边 ${product} × ${productAtoms}。`,
    `Count ${element} atoms. Compare ${left} × ${sourceAtoms} on the left with ${product} × ${productAtoms} on the right.`)
  frame('oxygen', `数 O 原子。每份 O₂ 有 2 个，每份 ${oxide} 有 ${productO} 个。`,
    `Count O atoms. Each O₂ has 2 and each ${oxide} has ${productO}.`)
  const mismatch = counts.findIndex(([a, b]) => a !== b)
  if (mismatch >= 0) {
    const symbol = mismatch ? 'O' : element
    const [a, b] = counts[mismatch]
    frame('balance', `${symbol} 原子左边 ${a} 个，右边 ${b} 个。调整含 ${symbol} 的化学式前的系数，再核对两行。`,
      `There are ${a} ${symbol} atoms on the left and ${b} on the right. Adjust coefficients of formulas containing ${symbol}, then check both rows.`)
    return result(false)
  }
  const divisor = gcd(left, gcd(oxygen, product))
  if (divisor > 1) {
    frame('balance', `原子已配平。三个系数还能同时除以 ${divisor}，化成最简整数比。`,
      `The equation balances. Divide all three coefficients by ${divisor} for the simplest whole-number ratio.`)
    return result(false)
  }
  frame('balance', `每种原子左右数量相同。最简整数比为 ${left} ∶ ${oxygen} ∶ ${product}。`,
    `Both elements balance in the simplest whole-number ratio of ${left} ∶ ${oxygen} ∶ ${product}.`)
  if (!supply) return result(true)

  // In this model the reaction goes to completion and only product recovery varies.
  const scale = Math.min(stock / left, gas / oxygen)
  const theory = scale * product
  const collected = theory * yieldPct / 100
  const stockLeft = stock - scale * left
  const gasLeft = gas - scale * oxygen
  const output = { theory, collected, stockLeft, gasLeft }
  const limiting = stockLeft ? 'O₂' : reactant
  const excess = gasLeft ? 'O₂' : reactant
  const matched = !stockLeft && !gasLeft
  frame('limit', (matched ? '两种原料恰好同时用完。' : limiting + ' 先用完。') +
    `取 ${stock} ÷ ${left} 和 ${gas} ÷ ${oxygen} 中较小的数，乘 ${product}，理论产量为 ${amount(theory)} mol。`,
    (matched ? 'Both supplies run out together. ' : limiting + ' runs out first. ') +
    `Take the smaller of ${stock} ÷ ${left} and ${gas} ÷ ${oxygen}, then multiply by ${product} for ${amount(theory)} mol.`, output)
  const onTarget = Math.abs(collected - target) < 1e-8
  frame('yield', `收集到 ${amount(theory)} × ${yieldPct}% = ${amount(collected)} mol。` +
    (!matched ? `${excess} 还剩 ${amount(stockLeft + gasLeft)} mol。按系数比调整原料。` :
      onTarget ? '原料刚好用完，订单完成！' : `目标是 ${target} mol。试着按同一倍数调整两种原料。`),
    `Collected ${amount(theory)} × ${yieldPct}% = ${amount(collected)} mol. ` +
    (!matched ? `${amount(stockLeft + gasLeft)} mol of ${excess} remains. Match the input ratio.` :
      onTarget ? 'No leftover inputs. Order filled!' : `Aim for ${target} mol. Scale both inputs together.`), output)
  return result(matched && onTarget)
}

export function reactionExample(f: ReactionFrame, locale: Locale) {
  const zh = locale === 'zh'
  if (f.supply && f.output) {
    const { stock, gas, yieldPct } = f.supply
    return {
      note: zh ? '分别计算两种原料能支持的份数，较小的数决定理论产量。' : 'The smaller input-to-coefficient ratio determines the theoretical yield.',
      code: `stock, gas = ${stock}, ${gas}
scale = min(stock / ${f.left}, gas / ${f.oxygen})
theory = scale * ${f.product}
collected = theory * ${yieldPct} / 100
print(theory, collected)
print(stock - scale * ${f.left}, gas - scale * ${f.oxygen})`,
    }
  }
  return {
    note: zh ? '用两个列表依次记录两种原子的个数，再比较列表。' : 'Compare two lists of atom counts in the same element order.',
    code: `from math import gcd
a, b, c = ${f.left}, ${f.oxygen}, ${f.product}
before = [a * ${f.sourceAtoms}, b * 2]
after = [c * ${f.productAtoms}, c * ${f.productO}]
print(before, after)
print(before == after and gcd(a, gcd(b, c)) == 1)`,
  }
}
