import { findDuplicateMap, inspectMap, isMapChallenge, type MapInspection } from '../shared/mapIdentity'
import type { Issue, Level } from '../shared/types'
import { compareWarehouseMatches, findSimilarWarehouse, type WarehouseSimilarity } from '../shared/warehouseSimilarity'
import type { CreativeLevel } from './creatorTemplates'

export type SavedCreation = { id: string; level: CreativeLevel; updated: number; handDrawn?: boolean }
export type MapMatch = Pick<Level, 'id' | 'title'> & { source: 'catalog' | 'shelf' }
export type SimilarMapMatch = { source: MapMatch['source']; comparison: WarehouseSimilarity }
export type MapReview = MapMatch | SimilarMapMatch

export class InvalidWarehouseSolution extends Error {
  constructor(readonly issues: Issue[]) { super('invalid-warehouse-solution') }
}

function catalogInspection(level: Level, catalog: readonly Level[]) {
  const challenges = catalog.filter(isMapChallenge)
  return inspectMap(level, challenges, findDuplicateMap(level, challenges))
}

function mapReview(level: Level, rows: SavedCreation[], inspection: MapInspection): MapReview | undefined {
  if (inspection.duplicateMap) return { ...inspection.duplicateMap, source: 'catalog' }
  const works = rows.map(row => row.level)
  const exact = findDuplicateMap(level, works)
  if (exact) return { id: exact.id, title: exact.title, source: 'shelf' }
  const local = findSimilarWarehouse(level, works)
  const builtIn = inspection.similarMap
  if (local && (!builtIn || compareWarehouseMatches(local, builtIn) < 0)) return { source: 'shelf', comparison: local }
  if (builtIn) return { source: 'catalog', comparison: builtIn }
}

export async function importedMapMatch(level: Level, catalog: readonly Level[]): Promise<MapReview | undefined> {
  if (!isMapChallenge(level)) return
  const inspection = catalogInspection(level, catalog)
  const rows = inspection.duplicateMap ? [] : await listCreations().catch(() => [])
  return mapReview(level, rows, inspection)
}

export function creationMatch(level: CreativeLevel, rows: SavedCreation[], inspection: MapInspection): MapReview | undefined {
  const previous = rows.find(row => row.id === level.id)
  // Existing works, including copies saved before map checking, can still be renamed.
  if (previous && findDuplicateMap(level, [previous.level])) return
  return mapReview(level, rows.filter(row => row.id !== level.id), inspection)
}

function sameComparison(a: SimilarMapMatch, b: SimilarMapMatch) {
  const first = a.comparison, second = b.comparison
  return a.source === b.source && first.id === second.id && first.scenarioIndex === second.scenarioIndex
    && first.original.join('\n') === second.original.join('\n') && first.draft.join('\n') === second.draft.join('\n')
}

async function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('pixel-repair-lab-creations', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('works', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveCreation(level: CreativeLevel, catalog: readonly Level[], accepted?: SimilarMapMatch, handDrawn = false): Promise<MapReview | undefined> {
  if (level.kind === 'grid' && level.warehouse) {
    // The shelf accepts saved edits as well as freshly verified drafts. Check the actual
    // snapshot being written before opening a write transaction or replacing an older work.
    const { checkGameReference } = await import('../server/challengeReference')
    const failures = checkGameReference(level, { path: '' }, [...catalog])
    if (failures.length) throw new InvalidWarehouseSolution(failures)
  }
  const inspection = catalogInspection(level, catalog)
  const db = await openStore()
  try {
    return await new Promise<MapReview | undefined>((resolve, reject) => {
      let pendingReview: MapReview | undefined
      const tx = db.transaction('works', 'readwrite')
      tx.oncomplete = () => resolve(pendingReview)
      tx.onabort = () => reject(tx.error)
      const store = tx.objectStore('works')
      // Other tabs must finish their writes before this check and insert can run.
      const read = store.getAll()
      read.onsuccess = () => {
        const match = creationMatch(level, read.result, inspection)
        if (match && !('comparison' in match && accepted && sameComparison(match, accepted))) {
          pendingReview = match
          return
        }
        store.put({ id: level.id, updated: Date.now(), level, ...(handDrawn && { handDrawn: true }) } satisfies SavedCreation)
      }
    })
  } finally { db.close() }
}

export async function listCreations(): Promise<SavedCreation[]> {
  const db = await openStore()
  try {
    const rows = await new Promise<SavedCreation[]>((resolve, reject) => {
      const read = db.transaction('works').objectStore('works').getAll()
      read.onsuccess = () => resolve(read.result)
      read.onerror = () => reject(read.error)
    })
    return rows.sort((a, b) => b.updated - a.updated)
  } finally { db.close() }
}

export function exportCreation(level: CreativeLevel) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(level, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = level.id + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
