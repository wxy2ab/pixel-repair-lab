import type { Draft } from './creatorDraft'
import { buildEnhancedWarehouseLevel } from './enhancedWarehouseImport'
import { solveEnhancedWarehouse } from './enhancedWarehouseSolver'
import type { ChallengeDifficulty, GridLevel } from './types'

export function prepareEnhancedDraft(proposal: unknown, base: GridLevel, difficulty: ChallengeDifficulty): Draft {
  const fail = (message: string, messageZh: string): Draft => ({ issues: [{ path: '/warehouse/enhanced/design', code: 'enhanced-design', message, messageZh }] })
  if (!proposal || typeof proposal !== 'object') return fail('Return an enhanced map design.', '请生成增强仓库的地图布局。')
  const proposed = proposal as { design?: unknown; solution?: unknown; warehouse?: { enhanced?: { design?: unknown; solution?: unknown } }; title?: { zh?: unknown; en?: unknown } }
  const layout = proposed.warehouse?.enhanced ?? proposed
  if (typeof layout.design !== 'string') return fail('Include the four-character cells in design.', 'design 中每格应有四个字符。')
  try {
    const reference = typeof layout.solution === 'string' ? layout.solution : undefined
    const result = solveEnhancedWarehouse(layout.design, { reference, maxStates: 300_000, maxMs: 8_000 })
    if (result.status !== 'solved') return result.status === 'limit'
      ? fail('Search reached its limit. Try a smaller map or supply a winning route.', '搜索已达上限。请缩小地图或提供可通关的路线。')
      : fail('The generated map has no winning route.', '生成的地图没有通关路线。')
    if (!result.actions.length) return fail('Start with an undelivered crate.', '请至少留一只货箱待交付。')
    const title = proposed.title
    const work = { id: base.id, order: base.order, title: title && typeof title.zh === 'string' && typeof title.en === 'string'
      ? { zh: title.zh, en: title.en } : base.title }
    return { level: buildEnhancedWarehouseLevel(layout.design, result.actions, work, difficulty), issues: [] }
  } catch (cause) {
    return fail(cause instanceof Error ? cause.message : 'Invalid enhanced layout.', '请检查地形、起点、货箱与同色货位。')
  }
}
