// Yearly views belong to one free town. Keep their JPEGs out of both the save and the player's photo album.
import { homesIn, HOUR, hourOf, seasonOf, warmth, yearOf, type Glen } from './glen'
import type { Stage } from './view/stage'

type View = { year: number; season: number; folk: number; homes: number; joy: number; src: string }
export type YearViews = { views: readonly View[]; temporary: boolean }
type Book = YearViews & { id: string; loading: boolean; retryAt: number; pending: Promise<unknown>; save?: (views: YearViews['views']) => Promise<boolean> }
const books = new WeakMap<Glen, Book>(), LIMIT = 12, STORE = 'annals'

// One record for the one free-town save slot. A new town replaces it on its first successful exposure.
function storage(id: string, views?: readonly View[]): Promise<View[]> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('pixel-repair-lab:firefly-glen:annals', 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onerror = () => reject(open.error)
    open.onblocked = () => { open.onsuccess = () => open.result.close(); reject() }
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction(STORE, views ? 'readwrite' : 'readonly'), shelf = tx.objectStore(STORE)
        const request = views ? shelf.put({ id, views }, 'valley') : shelf.get('valley')
        tx.onabort = () => reject(tx.error)
        tx.oncomplete = () => {
          const saved = request.result
          resolve(saved?.id === id && Array.isArray(saved.views) ? saved.views : [])
        }
      } catch (error) { reject(error) } finally { db.close() }
    }
  })
}

function bookFor(g: Glen): Book {
  const known = books.get(g)
  if (known) return known
  const key = (g as Glen & { annalsId?: string }).annalsId, saved = typeof key === 'string' ? key : ''
  // The simulation seed can be reused by a new town. Give each save an independent identity.
  const id = saved || globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36)
  const book: Book = { id, views: [], temporary: false, loading: !!saved, retryAt: 0, pending: Promise.resolve() }
  books.set(g, book)
  if (saved) {
    const year = yearOf(g)
    book.pending = storage(id).then(list => {
      book.views = list.slice(0, LIMIT).filter(v => v && Number.isInteger(v.year) && v.year > 0 && v.year <= year &&
        Number.isInteger(v.season) && v.season >= 0 && v.season < 4 && [v.folk, v.homes, v.joy].every(Number.isFinite) &&
        typeof v.src === 'string' && v.src.startsWith('data:image/jpeg;base64,'))
    }).catch(() => { book.temporary = true }).finally(() => { book.loading = false })
  }
  return book
}

export const annalsId = (g: Glen) => bookFor(g).id
/** Independent editions keep pictures and the simulation together, under the archive's own key. */
export function bindAnnals(g: Glen, id: string, views: YearViews['views'], save: NonNullable<Book['save']>) {
  books.set(g, { id, views, loading: false, temporary: false, pending: Promise.resolve(), retryAt: 0, save })
}
/** A freshly captured view can arrive while the album is open. */
export const lastPortraitYear = (g: Glen) => g.chapter ? 0 : bookFor(g).views.at(-1)?.year ?? 0

export async function readAnnals(g: Glen): Promise<YearViews> {
  const book = bookFor(g)
  await book.pending
  return { views: book.views, temporary: book.temporary }
}

/** First daylight after the turn of each year, or after an old save joins the album. */
export function captureYear(g: Glen, stage: Pick<Stage, 'snap'>) {
  if (g.chapter) return
  const book = bookFor(g), year = yearOf(g)
  if (book.loading || year <= (book.views.at(-1)?.year ?? 0) || g.t < book.retryAt || hourOf(g) < 7 || hourOf(g) >= 18) return
  // Give every town the same view of the home island, regardless of the camera the player is using.
  let src: string
  book.retryAt = g.t + HOUR // A temporarily unavailable canvas must not stall every frame.
  try { src = stage.snap({ x: 1, y: 3, z: 0, az: 0 }, 90, 37, 600, 400, .45) } catch { return }
  if (!src.startsWith('data:image/jpeg;base64,')) return
  const view = { year, season: seasonOf(g), folk: g.folk.length, homes: homesIn(g).length, joy: Math.round(warmth(g)), src }
  const views = [...book.views, view]
  if (views.length > LIMIT) views.splice(1, 1) // Keep the earliest view alongside the latest eleven.
  book.views = views
  // Never overwrite pictures we were unable to read. A full or unavailable store leaves this visit in memory.
  if (book.save) book.pending = book.save(views).then(saved => { book.temporary = !saved }).catch(() => { book.temporary = true })
  else if (!book.temporary) book.pending = book.pending.then(() => storage(book.id, views)).catch(() => { book.temporary = true })
}
