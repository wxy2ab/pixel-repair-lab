import { buildEnhancedWarehouseLevel, importSokobanLayouts } from '../shared/enhancedWarehouseImport'
import { createEnhancedState, encodeEnhancedDesign, stepEnhanced } from '../shared/enhancedWarehouse'
import type { ChallengeDifficulty, GridLevel } from '../shared/types'

// Each cell keeps its terrain and occupant separate, including goals and rails under crates.
export function enhancedCells(design: string): string[][] {
  const lines = design.trim().split(/\r?\n/)
  if (!lines[0] || lines[0].length % 4 || lines.some(line => line.length !== lines[0].length)) {
    throw new Error('shape')
  }
  return lines.map(line => line.match(/.{4}/g)!)
}

export function joinEnhancedCells(rows: string[][]) {
  return rows.map(row => row.join('')).join('\n')
}

export type EnhancedLayout = { design: string; solution?: string }

export function readEnhancedDrawing(raw: string): EnhancedLayout {
  const text = raw.trim()
  if (text.length > 256 * 1024) throw new Error('文件超过 256 KiB。 The file exceeds 256 KiB.')
  if (text.startsWith('{') || text.startsWith('[')) {
    const json = JSON.parse(text)
    if (!json?.warehouse?.enhanced) {
      const result = importSokobanLayouts(text)
      if (result.levels.length !== 1 || result.issues.length) {
        throw new Error(result.issues[0] || '请一次导入一张地图。 Choose one puzzle at a time.')
      }
      return result.levels[0].warehouse!.enhanced!
    }
    const { design, solution } = json.warehouse.enhanced
    if (typeof design !== 'string') throw new Error('缺少布局。 Missing design.')
    const normalized = joinEnhancedCells(enhancedCells(design))
    createEnhancedState(normalized)
    return { design: normalized, solution: typeof solution === 'string' ? solution : undefined }
  }
  const design = joinEnhancedCells(enhancedCells(text))
  createEnhancedState(design)
  return { design }
}

export function paintEnhancedCell(rows: string[][], x: number, y: number, layer: 'terrain' | 'object', token: string) {
  if (rows[y][x].slice(layer === 'terrain' ? 0 : 2, layer === 'terrain' ? 2 : 4) === token) return rows
  return rows.map((row, yy) => row.map((cell, xx) => {
    if (xx === x && yy === y) return layer === 'terrain' ? token + cell.slice(2) : cell.slice(0, 2) + token
    if (layer === 'object' && (token === '@1' || token === '@2') && cell.slice(2) === token) return cell.slice(0, 2) + '__'
    return cell
  }))
}

const sampleCell: Record<string, string> = {
  '#': '##__', ' ': '____', '@': '__@1', H: '--$H', h: '.H__', c: '.C__', C: '__$C', T: 'tR__',
}
function sample(rows: string[]) {
  return joinEnhancedCells(rows.map(row => Array.from(row, mark => sampleCell[mark])))
}

export function enhancedStartingDesigns(difficulty: ChallengeDifficulty): GridLevel[] {
  return [
    buildEnhancedWarehouseLevel(sample(['#######', '#     #', '# @Hh #', '#     #', '#######']), 'R',
      { id: 'template-enhanced-rail', order: 1, title: { zh: '轨道货台', en: 'Rail loading bay' } }, difficulty),
    buildEnhancedWarehouseLevel(sample(['########', '# @CT  #', '########', '#   Tc #', '########']), 'R',
      { id: 'template-enhanced-portal', order: 2, title: { zh: '传送分拣站', en: 'Portal sorting station' } }, difficulty),
  ]
}

export function enhancedEntrance(design: string) {
  const rows = enhancedCells(design)
  const initial = createEnhancedState(design)
  for (let y = 0; y < rows.length; y++) {
    const x = rows[y].indexOf('__@1')
    if (x === -1) continue
    for (const [dx, dy, back] of [[-1, 0, 'R'], [0, -1, 'D'], [1, 0, 'L'], [0, 1, 'U']] as const) {
      if (rows[y + dy]?.[x + dx] !== '____') continue
      const moved = joinEnhancedCells(paintEnhancedCell(rows, x + dx, y + dy, 'object', '@1'))
      const returned = stepEnhanced(createEnhancedState(moved), back, false)
      // A waiting portal can wake when someone moves nearby. Only reuse the route
      // if the first step restores both the pieces and the mechanisms.
      if (returned.ok && !returned.state.fallen && returned.state.active === initial.active
        && encodeEnhancedDesign(returned.state) === encodeEnhancedDesign(initial)
        && returned.state.states.every((state, i) => state === initial.states[i])) return { design: moved, back }
    }
  }
}
