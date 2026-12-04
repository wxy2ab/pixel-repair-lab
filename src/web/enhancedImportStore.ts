import { buildEnhancedWarehouseLevel } from '../shared/enhancedWarehouseImport'
import type { GridLevel, Localized } from '../shared/types'
import { challengeDirectory, type HomeCatalog } from '../shared/challengeDirectory'

export const enhancedImportsKey = 'pixel-repair-lab:enhanced-imports'
type ImportedBoard = { id: string; order: number; title: Localized; design: string; solution?: string }
function readRows(): ImportedBoard[] {
  const raw = localStorage.getItem(enhancedImportsKey)
  if (!raw) return []
  const rows: unknown = JSON.parse(raw)
  return Array.isArray(rows) ? rows : []
}
export function readEnhancedImports(): GridLevel[] {
  try {
    return readRows().flatMap(row => {
      try {
        if (!/^(sokoban-online-\d+|enhanced-layout-[a-z0-9-]+)$/.test(row.id) ||
            !Number.isSafeInteger(row.order) || typeof row.title.zh !== 'string' || typeof row.title.en !== 'string') return []
        return [buildEnhancedWarehouseLevel(row.design, row.solution, row)]
      } catch { return [] }
    })
  } catch { return [] }
}
export async function saveEnhancedImports(levels: GridLevel[]) {
  const save = () => {
    const rows = new Map(readRows().map(row => [row.id, row]))
    for (const { id, order, title, warehouse } of levels) {
      if (warehouse?.enhanced) rows.set(id, { id, order, title, ...warehouse.enhanced })
    }
    localStorage.setItem(enhancedImportsKey, JSON.stringify([...rows.values()]))
    window.dispatchEvent(new Event(enhancedImportsKey))
  }
  if (navigator.locks) await navigator.locks.request(enhancedImportsKey, save)
  else save()
}
export function withEnhancedImports(catalog: HomeCatalog, imports: GridLevel[]): HomeCatalog {
  if (!imports.length) return catalog
  const levels = new Map(catalog.levels.map(level => [level.id, level]))
  const listings = new Map(catalog.challengeIndex.map(entry => [entry.id, entry]))
  const known = new Set([...listings.keys(), ...levels.keys()])
  for (const level of imports) {
    const builtIn = levels.get(level.id)
    if (builtIn?.kind === 'grid' && builtIn.warehouse?.enhanced?.design === level.warehouse?.enhanced?.design) continue
    levels.set(level.id, level)
    listings.set(level.id, challengeDirectory([level])[0])
  }
  return { ...catalog, levels: [...levels.values()].sort((a,b) => a.order-b.order || a.id.localeCompare(b.id)),
    challengeIndex: [...listings.values()], challengeCount: catalog.challengeCount + imports.filter(level => !known.has(level.id)).length }
}
