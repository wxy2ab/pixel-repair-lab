import test from 'node:test'
import assert from 'node:assert/strict'
import { activateSlot, exportSlot, restoreSlot, newSlot, listSlots, currentWarning, copySlot, deleteSlot, advanceSlot, readSlot, readKept, readLegacy, renameSlot } from '../games/firefly-glen/archive'
import { unpack, pack, preferences, restoreGlen, type Bundle } from '../games/firefly-glen/archiveFormat'
import { observeStory, startStory } from '../games/firefly-glen/story'
import { events, notebook } from '../games/firefly-glen/stamps'
import { annalsId, captureYear, readAnnals } from '../src/web/minigames/firefly-glen/annals'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { createGlen, step, YEAR } from '../src/web/minigames/firefly-glen/glen'
import type { Photo } from '../src/web/minigames/firefly-glen/save'

// An environment without IndexedDB must still be able to save, transfer and restore, up to the actual quota.
const files = new Map<string, string>()
let full = false
Object.assign(globalThis, { indexedDB: undefined, localStorage: {
  get length() { return files.size },
  key: (i: number) => [...files.keys()][i],
  getItem: (key: string) => files.get(key) ?? null,
  setItem: (key: string, text: string) => { if (full) throw Error('quota'); files.set(key, text) },
  removeItem: (key: string) => files.delete(key),
} })
const old = 'pixel-repair-lab:firefly-glen', image = 'data:image/jpeg;base64,/9j/2Q=='
const shot: Omit<Photo, 'id'> = { src: image, season: 0, day: 1, hour: 9, words: null, land: 'glen', person: '0:1', eye: { x: -5, y: 2, z: 0, az: 4, d: 32, tilt: 6 } }
const fresh = (seed = 8) => createGlen(freeSetup(seed))

test('same-seed towns keep separate residents, albums, portraits, camera and chronicle through copy and transfer', async () => {
  const a = await newSlot('endless', fresh(), '萤石'), b = await newSlot('endless', fresh())
  assert.notEqual(a.id, b.id)
  assert.equal(annalsId(a.g), a.id)
  assert.notEqual(annalsId(a.g), annalsId(b.g))
  const before = a.g.rng
  a.saves.keepPhoto(shot)
  notebook(a.g).favourites.push('0:1')
  captureYear(a.g, { snap: () => image })
  assert.equal((await readAnnals(a.g)).views.length, 1)
  assert.equal((await readAnnals(b.g)).views.length, 0)
  assert.equal(b.saves.readAlbum().length, 0)
  const backup = await copySlot(a, 'Before the rain')
  const portable = exportSlot(backup)
  const c = await restoreSlot(unpack(portable))
  assert.notEqual(c.id, backup.id)
  assert.equal(exportSlot(c), portable)
  assert.deepEqual(c.saves.readAlbum()[0], { ...shot, id: 1 })
  assert.deepEqual(await readAnnals(c.g), await readAnnals(backup.g))
  assert.equal(c.g.rng, before)
  a.saves.dropPhoto(1)
  notebook(a.g).favourites.length = 0
  a.g.t += YEAR
  captureYear(a.g, { snap: () => image })
  a.g.folk[0].look++
  a.g.log.length = 0
  assert.equal(exportSlot(backup), portable)
  assert.deepEqual(notebook(c.g).favourites, ['0:1'])
  assert.equal((await readAnnals(c.g)).views.length, 1)
  assert.equal((await readAnnals(a.g)).views.length, 2)
  assert.equal(currentWarning(), 'fallback')
  await deleteSlot(a)
  a.saves.keepValley(a.g)
  assert.equal(await readSlot(a.id), null)
  assert.equal(files.has('firefly-glen-standalone:save:' + a.id), false)
})

test('late callbacks cannot reverse a page turn, and classic scores alone can improve across slots', async () => {
  const page = await newSlot('story', startStory(12))
  page.saves.keepPhoto({ ...shot, chapter: 12 })
  const classic = await newSlot('classic', createGlen(CHAPTERS[11].setup))
  classic.saves.record(12, 3, 4)
  page.saves.record(12, 1, 6)
  const next = await advanceSlot(page, startStory(13))
  const oldSave = exportSlot(next)
  page.g.glow++
  page.saves.keepValley(page.g)
  page.saves.keepPhoto(shot)
  classic.saves.keepPhoto(shot)
  assert.equal(exportSlot(next), oldSave)
  assert.equal((await readSlot(page.id))?.g.chapter, 13)
  assert.equal(next.saves.readAlbum().length, 1)
  assert.equal(next.saves.readAlbum()[0].chapter, 12)
  assert.equal(readKept().levels[12].stars, 3)
  assert.equal(readKept().levels[12].days, 4)
  assert.equal(files.has(old), false)
  const branch = await newSlot('endless', fresh(33), '星光城', next)
  activateSlot(next)
  activateSlot(branch)
  const time = next.at
  next.saves.keepValley(next.g)
  assert.equal(next.at, time)
  branch.saves.dropPhoto(1)
  assert.equal(exportSlot(next), oldSave)
  assert.equal((await readSlot(classic.id))?.g.chapter, 12)
})

test('legacy preview never changes the original; import merges stars, confirms preferences and migrates old engine state', async () => {
  const legacy = { ...fresh(), v: 1, site: { work: 'cottage', plot: 'h4', done: 1, need: 15 } }
  const original = new Map([
    [old, JSON.stringify({ speed: 4, autoWatch: false, levels: { 1: { stars: 2, days: 3 }, 12: { stars: 1, days: 5 } } })],
    [old + ':valley', JSON.stringify(legacy)],
    [old + ':chapter', JSON.stringify(createGlen(CHAPTERS[5].setup))],
    [old + ':album', JSON.stringify([{ ...shot, id: 1 }])],
  ])
  for (const [key, text] of original) files.set(key, text)
  const count = (await listSlots()).length
  const { kept, candidates } = await readLegacy()
  assert.equal((await listSlots()).length, count)
  assert.equal(candidates[0].g.chapter, 6)
  assert.equal(candidates[0].g.journey, undefined)
  const game = await restoreSlot({ ...candidates[1], kept })
  assert.equal(game.g.v, 2)
  assert.equal(game.g.sites[0].tier, 1)
  assert.equal(game.saves.readAlbum()[0].src, image)
  assert.equal(readKept().speed, 1)
  assert.equal(readKept().levels[12].stars, 3)
  assert.equal(readKept().levels[1].stars, 2)
  const page = await restoreSlot({ ...candidates[0], kept }, true)
  assert.equal(page.saves.readKept().speed, 4)
  assert.equal(readKept().autoWatch, false)
  assert.equal(readKept().levels[12].stars, 3)
  for (const [key, text] of original) assert.equal(files.get(key), text)
  files.set(old + ':chapter', '{"v":3}')
  files.set(old + ':album', 'no album')
  const fallback = await readLegacy()
  assert.equal(fallback.candidates.length, 1)
  assert.ok(fallback.errors.includes('newer') && fallback.errors.includes('album'))
})

test('truncation, unsupported versions, altered payloads and invalid scene or book fields leave existing towns intact', async () => {
  const raw: Bundle = { g: startStory(1), name: '', mode: 'story', views: [], album: [], kept: preferences() }
  const before = await listSlots()
  const portable = pack(raw)
  assert.throws(() => unpack(portable.slice(0, -8)))
  assert.throws(() => unpack(portable.replace('"version":1', '"version":2')), /newer/)
  assert.throws(() => unpack(portable.replace('story', 'st0ry')), /damaged/)
  assert.throws(() => restoreGlen({ ...raw.g, v: 4 }), /newer/)
  assert.throws(() => unpack(pack({ ...raw, mode: 'endless' })))
  assert.throws(() => unpack(pack({ ...raw, album: [{ ...shot, id: 1, src: 'https://example.org' }] })))
  assert.throws(() => unpack(pack({ ...raw, g: { ...raw.g, folk: [] } })))
  raw.g.journey!.here[1] = 'broken'
  assert.throws(() => unpack(pack(raw)))
  delete raw.g.journey
  notebook(raw.g).favourites.push(5 as unknown as string)
  assert.throws(() => unpack(pack(raw)))
  assert.deepEqual(await listSlots(), before)
})

test('a full store leaves the prior save intact and the current in-memory game remains exportable', async () => {
  const game = await newSlot('endless', fresh(340))
  const key = 'firefly-glen-standalone:save:' + game.id
  const initial = files.get(key)
  assert.ok(initial)
  full = true
  try {
    for (let i = 0; i < 1500; i++) {
      step(game.g)
      const list = game.g.events.splice(0)
      observeStory(game.g, list)
      events(game.g, list)
    }
    game.saves.keepValley(game.g)
    assert.equal(currentWarning(), 'temporary')
    assert.equal(files.get(key), initial)
    assert.equal(unpack(exportSlot(game)).g.t, game.g.t)
  } finally { full = false }
  await renameSlot(game, '拂晓')
  assert.notEqual(files.get(key), initial)
  assert.equal(JSON.parse(files.get(key)!).name, '拂晓')
})
