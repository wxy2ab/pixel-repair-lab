import type { CreativeLevel } from './creatorTemplates'

export type SavedCreation = { id: string; level: CreativeLevel; updated: number }

async function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('pixel-repair-lab-creations', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('works', { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveCreation(level: CreativeLevel) {
  const db = await openStore()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('works', 'readwrite')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
      tx.objectStore('works').put({ id: level.id, updated: Date.now(), level } satisfies SavedCreation)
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
