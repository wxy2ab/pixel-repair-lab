import { createEnhancedState, encodeEnhancedDesign, enhancedProgramMoves, enhancedProjection, isEnhancedSolved, stepEnhanced, type EnhancedAction } from './enhancedWarehouse'
import { threeStepTemplate } from './cards'
import { maxGridActions, maxProgramCards } from './gridLimits'
import type { CardDefinition, CardInstance, ChallengeDifficulty, GridLevel, Localized } from './types'

type WarehouseWork = { id: string; order: number; title: Localized }
const directions = [
  ['up', '向上', 'Move up'], ['right', '向右', 'Move right'],
  ['down', '向下', 'Move down'], ['left', '向左', 'Move left'],
  ['swap', '切换角色', 'Switch workers'],
  ['nudge_up', '向上拨机关', 'Nudge up'], ['nudge_right', '向右拨机关', 'Nudge right'],
  ['nudge_down', '向下拨机关', 'Nudge down'], ['nudge_left', '向左拨机关', 'Nudge left'],
] as const
const actionCards = Object.fromEntries(Object.entries(enhancedProgramMoves).map(([name, action]) => [action, name]))

function enhancedCards(solution: string | undefined) {
  const cards: CardDefinition[] = directions.map(([id, zh, en]) => ({ id, label: { zh, en }, template: 'move("' + id + '")' }))
  const solutionCards: CardInstance[] = []
  if (!solution || solution.length > maxGridActions) return { cards, solutionCards }
  const moves = Array.from(solution, action => actionCards[action as EnhancedAction])
  if (moves.length <= maxProgramCards) return { cards, solutionCards: moves.map(cardId => ({ cardId })) }
  const choices = cards.map(({ id, label }) => ({ id, label, code: '"' + id + '"' }))
  cards.push({
    id: 'three-steps', label: { zh: '做三步', en: 'Three actions' }, template: threeStepTemplate,
    parameters: ['first', 'second', 'third'].map((name, index) => ({
      name, label: { zh: '第 ' + (index + 1) + ' 步', en: 'Step ' + (index + 1) }, choices,
    })),
  })
  for (let i = 0; i < moves.length; i += 3) {
    if (i + 2 < moves.length) solutionCards.push({ cardId: 'three-steps', values: { first: moves[i], second: moves[i + 1], third: moves[i + 2] } })
    else solutionCards.push(...moves.slice(i).map(cardId => ({ cardId })))
  }
  return { cards, solutionCards }
}

export function buildEnhancedWarehouseLevel(design: string, solution: string | undefined, work: WarehouseWork,
  difficulty: ChallengeDifficulty = 'advanced'): GridLevel {
  const state = createEnhancedState(design)
  const { tiles, start, boxes, targets } = enhancedProjection(state)
  if (!boxes.length || boxes.length > 32 || !targets.length || targets.length > 32) throw Error('每关需要 1–32 只箱子和 1–32 个货位。 Each board needs 1–32 crates and 1–32 bays.')
  if (solution !== undefined) {
    if (solution.length > 16000) throw Error('参考路线最多 16000 个操作。 The solution can contain up to 16000 actions.')
    let current = state
    for (const [i, action] of Array.from(solution).entries()) {
      if (!/^[UDLRSudlr]$/.test(action)) throw Error('未知路线指令 / Unknown action #' + (i + 1))
      const step = stepEnhanced(current, action as EnhancedAction)
      if (!step.ok || step.state.fallen) throw Error('无效的参考路线 / Invalid route #' + (i + 1))
      current = step.state
    }
    if (!isEnhancedSolved(current)) throw Error('参考路线未完成关卡。 The route does not solve this board.')
  }
  return {
    id: work.id, order: work.order, title: work.title, kind: 'grid', version: 1, stage: 'challenge', difficulty,
    unit: { id: 'challenge-zone', order: 90, title: { zh: '挑战场', en: 'Challenge Arena' } },
    prerequisites: [{ unit: 'foundations', topic: 'sequence' }],
    brief: {
      zh: '把货箱推到花色相同的货位。' + (state.objects.includes('@2') ? '可以在两名角色之间切换。' : '')
        + (state.objects.includes('$X') ? '灰箱可以停在任何位置。' : ''),
      en: 'Park the cargo on bays with matching symbols.' + (state.objects.includes('@2') ? ' Switch between the two workers as needed.' : '')
        + (state.objects.includes('$X') ? ' Gray crates can finish anywhere.' : ''),
    },
    concept: { zh: '增强型推箱子', en: 'Enhanced Sokoban' }, hints: [], tiles, start,
    warehouse: { collection: 'enhanced', boxes, targets, enhanced: {
      design: encodeEnhancedDesign(state), ...(solution !== undefined && { solution }),
    } },
    allowedApi: ['move', 'read_map'], objectives: [{ type: 'parkBoxes' }],
    ...enhancedCards(solution),
  }
}

export type ImportedSokoban = { levels: GridLevel[]; issues: string[] }
type PuzzleData = { name?: unknown; puzzleid?: unknown; position?: unknown; puzzletype?: unknown; design?: unknown; solution?: unknown }

function classicToModern(rows: string[]) {
  const tokens: Record<string, string> = { '#': '##__', '_': '____', ' ': '____', '@': '__@1', '$': '__$H', '.': '.H__', '*': '.H$H', '+': '.H@1' }
  const width = Math.max(...rows.map(line => line.length))
  return rows.map(line => [...line.padEnd(width, '#')].map(char => {
    if (!Object.hasOwn(tokens, char)) throw Error('未知经典图块 / Unknown classic tile ' + char)
    return tokens[char]
  }).join('')).join('\n')
}

function designId(text: string) {
  let hash = 2166136261
  for (const c of text) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619)
  return (hash >>> 0).toString(36)
}

function importPuzzle(input: PuzzleData): GridLevel {
  const { puzzleid, name, position, solution } = input
  if (typeof input.design !== 'string' || !input.design.trim()) throw Error('没有布局，需用网站书签导出。 No layout. Export it on the site.')
  const rows = input.design.replace(/\r\n?/g, '\n').replace(/^\n+|\n+$/g, '').split('\n')
  if (rows.length > 20 || rows.some(row => row.length > 80)) throw Error('地图最大为 20 × 20。 Boards may be up to 20 × 20.')
  const classic = input.puzzletype === 'classic' || (input.puzzletype !== 'modern' && rows.every(row => /^[ #_$@.+*]+$/.test(row)))
  const design = classic ? classicToModern(rows) : rows.join('\n')
  const id = typeof puzzleid === 'number' && Number.isSafeInteger(puzzleid) && puzzleid > 0 ? puzzleid : undefined
  const title = typeof name === 'string' && name.trim() ? name.trim().slice(0, 240) : ''
  const room = /^Room (\d+-\d+)$/i.exec(title)
  const offset = typeof position === 'number' && Number.isInteger(position) && position >= 0 && position <= 1399 ? position : 0
  return buildEnhancedWarehouseLevel(design, typeof solution === 'string' ? solution : undefined, {
    id: id ? 'sokoban-online-' + id : 'enhanced-layout-' + designId(design),
    order: 8600 + offset,
    title: { zh: room ? '房间 ' + room[1] : title || '导入的仓库', en: title || 'Imported warehouse' },
  })
}

export function importSokobanLayouts(text: string): ImportedSokoban {
  const clean = text.trimStart().replace(/^\uFEFF/, '')
  if (!clean || text.length > 2_000_000) throw Error('请输入布局或不超过 2 MB 的 JSON。 Enter a layout or JSON file up to 2 MB.')
  let input: unknown
  if (/^[{\[]/.test(clean)) {
    try { input = JSON.parse(clean) } catch { throw Error('JSON 格式有误。 Invalid JSON.') }
  } else input = { design: text.replace(/^\uFEFF/, '') }
  const data = input && typeof input === 'object' && 'data' in input ? input.data : input
  const result: ImportedSokoban = { levels: [], issues: [] }
  if (data && typeof data === 'object' && 'skipped' in data && Array.isArray(data.skipped)) {
    for (const row of data.skipped.slice(0, 1000)) {
      if (row && typeof row === 'object') result.issues.push(String(row.name || row.puzzleid || '?') + ' — ' + String(row.reason || '没有布局 / No layout'))
    }
  }
  const rows = Array.isArray(data) ? data : data && typeof data === 'object' && 'puzzles' in data ? data.puzzles
    : [data && typeof data === 'object' && 'puzzle' in data ? data.puzzle : data]
  if (!Array.isArray(rows) || rows.length > 1000) throw Error('无法识别关卡清单。 Unrecognized puzzle list.')
  const ids = new Set<string>()
  for (const [i, row] of rows.entries()) {
    try {
      if (!row || typeof row !== 'object') throw Error('无效关卡 / Invalid puzzle')
      const level = importPuzzle(row)
      if (!ids.has(level.id)) result.levels.push(level)
      ids.add(level.id)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      result.issues.push(String(row?.name || row?.puzzleid || '#' + (i + 1)) + ' — ' + reason)
    }
  }
  return result
}
