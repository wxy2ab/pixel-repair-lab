import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import { annalsId, captureYear, readAnnals } from '../src/web/minigames/firefly-glen/annals'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { createGlen, HOUR, YEAR } from '../src/web/minigames/firefly-glen/glen'
import { dropValley, keepPhoto, keepValley, readAlbum, readValley } from '../src/web/minigames/firefly-glen/save'

// Model a single asynchronous IndexedDB store, including a failed transaction that leaves earlier writes intact.
let full = false
beforeEach(() => {
  full = false
  const records = new Map<string, unknown>(), local = new Map<string, string>()
  const storage = { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => local.set(k, v), removeItem: (k: string) => local.delete(k) }
  const db = { close() {}, transaction() {
    const tx = { oncomplete() {}, onabort() {}, objectStore: () => ({
      get(key: string) { queueMicrotask(() => tx.oncomplete()); return { result: structuredClone(records.get(key)) } },
      put(value: unknown, key: string) {
        queueMicrotask(() => { if (full) return tx.onabort(); records.set(key, structuredClone(value)); tx.oncomplete() })
        return { result: key }
      },
    }) }
    return tx
  } }
  Object.assign(globalThis, { localStorage: storage, indexedDB: { open() {
    const req = { result: db, onsuccess() {} }
    queueMicrotask(() => req.onsuccess()); return req
  } } })
})

const jpeg = 'data:image/jpeg;base64,'
const valley = 'pixel-repair-lab:firefly-glen:valley'
function camera() {
  const shots: unknown[][] = []
  return { shots, snap(...args: unknown[]) { shots.push(args); return jpeg + shots.length } }
}

test('one fixed daylight portrait per free-town year keeps the first view and eleven recent ones apart from the album', async () => {
  const g = createGlen(freeSetup(42)), stage = camera()
  keepPhoto({ day: 1, season: 0, hour: 10, words: null, src: jpeg + 'my-photo' })
  captureYear(createGlen(CHAPTERS[0].setup), stage)
  for (let i = 0; i < 15; i++) {
    g.t = g.t0 + i * YEAR - HOUR
    captureYear(g, stage)
    assert.equal(stage.shots.length, i)
    g.t += HOUR
    captureYear(g, stage); captureYear(g, stage)
    assert.equal(stage.shots.length, i + 1)
    assert.deepEqual(stage.shots.at(-1), stage.shots[0])
  }
  const saved = await readAnnals(g)
  assert.equal(saved.temporary, false)
  assert.deepEqual(saved.views.map(view => view.year), [1, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15])
  assert.equal(saved.views[0].homes, 2)
  keepValley(g)
  assert.ok(!localStorage.getItem(valley)!.includes(jpeg))
  assert.deepEqual(await readAnnals(readValley(0)!), saved)
  assert.deepEqual(readAlbum().map(photo => photo.src), [jpeg + 'my-photo'])
})

test('an old town starts in its actual year, resumes without duplicates and does not share pictures with a same-seed restart', async () => {
  const original = createGlen(freeSetup(12)), stage = camera()
  original.t += YEAR * 6
  localStorage.setItem(valley, JSON.stringify(original))
  const old = readValley(0)!
  captureYear(old, stage); keepValley(old)
  assert.deepEqual((await readAnnals(old)).views.map(view => view.year), [7])
  const resumed = readValley(0)!
  captureYear(resumed, stage)
  assert.equal(annalsId(old), annalsId(resumed))
  assert.deepEqual(await readAnnals(resumed), await readAnnals(old))
  captureYear(resumed, stage)
  assert.equal(stage.shots.length, 1)
  dropValley(0)
  const fresh = createGlen(freeSetup(original.seed))
  keepValley(fresh)
  assert.notEqual(annalsId(fresh), annalsId(old))
  assert.deepEqual((await readAnnals(readValley(0)!)).views, [])
  captureYear(fresh, stage)
  assert.deepEqual((await readAnnals(fresh)).views.map(view => view.src), [jpeg + '2'])
})

test('if storage fills, new views stay in memory and the previous saved picture survives', async () => {
  const g = createGlen(freeSetup(9)), stage = camera()
  captureYear(g, stage)
  const first = await readAnnals(g)
  full = true
  g.t += YEAR
  captureYear(g, stage); keepValley(g)
  const second = await readAnnals(g)
  assert.equal(second.temporary, true)
  assert.equal(second.views.length, 2)
  assert.deepEqual(await readAnnals(readValley(0)!), first)
})

test('a failed camera waits before retrying and a disabled database still allows review during the visit', async () => {
  const g = createGlen(freeSetup(4)), stage = camera()
  Object.assign(globalThis, { indexedDB: undefined })
  captureYear(g, { snap() { throw Error('canvas unavailable') } })
  captureYear(g, stage)
  assert.equal(stage.shots.length, 0)
  g.t += HOUR
  captureYear(g, stage)
  const album = await readAnnals(g)
  assert.equal(album.temporary, true)
  assert.equal(album.views.length, 1)
})
