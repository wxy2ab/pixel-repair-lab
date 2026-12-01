import { findDuplicateMap, isMapChallenge } from '../shared/mapIdentity'
import type { Level } from '../shared/types'
import type { CreativeLevel } from './creatorTemplates'

export type SavedCreation = { id: string; level: CreativeLevel; updated: number }
export type MapMatch = Pick<Level, 'id' | 'title'> & { source: 'catalog' | 'shelf' }

function mapMatch(level: Level, rows: SavedCreation[], catalogMatch?: Pick<Level, 'id' | 'title'>): MapMatch | undefined {
  if (catalogMatch) return { id: catalogMatch.id, title: catalogMatch.title, source: 'catalog' }
  const match = findDuplicateMap(level, rows.map(row => row.level))
  if (match) return { id: match.id, title: match.title, source: 'shelf' }
}

export async function importedMapMatch(level: Level, catalog: readonly Level[]): Promise<MapMatch | undefined> {
  if (!isMapChallenge(level)) return
  const builtIn = findDuplicateMap(level, catalog.filter(isMapChallenge))
  return mapMatch(level, builtIn ? [] : await listCreations(), builtIn)
}

export function creationMatch(level: CreativeLevel, rows: SavedCreation[], catalogMatch?: Pick<Level, 'id' | 'title'>): MapMatch | undefined {
  const previous = rows.find(row => row.id === level.id)
  // Existing works, including copies saved before map checking, can still be renamed.
  if (previous && findDuplicateMap(level, [previous.level])) return
  return mapMatch(level, rows, catalogMatch)
}

async function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('pixel-repair-lab-creations', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('works', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveCreation(level: CreativeLevel, catalog: readonly Level[]): Promise<MapMatch | undefined> {
  const catalogMatch = findDuplicateMap(level, catalog.filter(isMapChallenge))
  const db = await openStore()
  try {
    return await new Promise<MapMatch | undefined>((resolve, reject) => {
      let match: MapMatch | undefined
      const tx = db.transaction('works', 'readwrite')
      tx.oncomplete = () => resolve(match)
      tx.onabort = () => reject(tx.error)
      const store = tx.objectStore('works')
      // Other tabs must finish their writes before this check and insert can run.
      const read = store.getAll()
      read.onsuccess = () => {
        match = creationMatch(level, read.result, catalogMatch)
        if (!match) store.put({ id: level.id, updated: Date.now(), level } satisfies SavedCreation)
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
