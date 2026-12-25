import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { hardest, readCleared, readMedals, readStars, saveClear, showcase, type Medal } from '../src/web/minigames/hero-towers/ratings'
import { ChapterStars, LevelStars, medalText, Star } from '../src/web/minigames/hero-towers/Stars'
import { DIFFICULTIES } from '../src/web/minigames/hero-towers/levels'
import type { Difficulty } from '../src/web/minigames/hero-towers/types'

const prefix = 'pixel-repair-lab:minigames:hero-towers:'
/** A browser's storage, which can be made to refuse. */
function storage(t: TestContext, start: Record<string, unknown> = {}) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), box = new Map(Object.entries(start).map(([k, v]) => [prefix + k, typeof v === 'string' ? v : JSON.stringify(v)]))
  const own = { full: false, get: (key: string) => JSON.parse(box.get(prefix + key) ?? 'null') as unknown }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k: string) => box.get(k) ?? null,
    setItem: (k: string, v: string) => { if (own.full) throw new Error('full'); box.set(k, v) },
  } })
  t.after(() => prior ? Object.defineProperty(globalThis, 'localStorage', prior) : Reflect.deleteProperty(globalThis, 'localStorage'))
  return own
}
const none = [-1, -1, -1, -1]

test('every difficulty keeps its own best rating, and winning again never takes a star away', t => {
  const box = storage(t)
  saveClear(3, 'normal', 2)
  saveClear(3, 'expert', 1)
  saveClear(3, 'normal', 1)
  saveClear(3, 'easy', 3)
  assert.deepEqual(readMedals(), { 3: [3, 2, -1, 1] })
  assert.deepEqual(readStars(), { 3: 3 }, 'the workshop still counts the best of them')
  assert.deepEqual(readCleared(), { 3: 3 })
  assert.deepEqual(box.get('medals'), { 3: [3, 2, -1, 1] })
  // A castle that barely held is a clear all the same.
  saveClear(4, 'hard', 0)
  assert.deepEqual(readMedals()[4], [-1, -1, 0, -1])
})
test('a save from before counts its stars for the hardest clear, and a new win does not wipe them', t => {
  storage(t, { stars: { 1: 3, 2: 1, 5: 2 }, cleared: { 1: 2, 2: 0, 6: 1 } })
  assert.deepEqual(readMedals(), { 1: [-1, -1, 3, -1], 2: [1, -1, -1, -1], 6: [-1, 0, -1, -1] })
  saveClear(1, 'easy', 2)
  assert.deepEqual(readMedals()[1], [2, -1, 3, -1])
  saveClear(2, 'normal', 2)
  assert.deepEqual(readMedals()[2], [1, 2, -1, -1])
  assert.deepEqual(readStars()[1], 3)
})
test('damaged records are left out, and a full disk only costs the next visit', t => {
  const box = storage(t, { medals: { 1: [3, 2], 2: 'x', 3: [0, 1, 2, 4], 99: none, 7: [1, 1, -1, -1] } })
  assert.deepEqual(readMedals(), { 7: [1, 1, -1, -1] })
  box.full = true
  saveClear(8, 'hard', 3)
  assert.deepEqual(readMedals()[8], [-1, -1, 3, -1])
  box.full = false
  saveClear(9, 'normal', 1)
  assert.deepEqual(box.get('medals'), { 7: [1, 1, -1, -1], 8: [-1, -1, 3, -1], 9: [-1, 1, -1, -1] })
  storage(t, { medals: '{oops' })
  assert.deepEqual(readMedals(), {})
})

test('the three stars of a level each show the hardest difficulty that earned as many', () => {
  const show = (m: Medal | undefined) => showcase(m)
  assert.deepEqual(show(undefined), [null, null, null])
  assert.deepEqual(show([2, -1, -1, -1]), ['easy', 'easy', null])
  assert.deepEqual(show([-1, 3, 1, -1]), ['hard', 'normal', 'normal'])
  assert.deepEqual(show([3, 3, 2, 1]), ['expert', 'hard', 'normal'])
  assert.equal(hardest([-1, 3, 0, -1]), 'hard', 'a clear without a star still is one')
  assert.equal(hardest(none), null)
})
test('the four kinds of star are told apart by shape and by words, not by colour alone', () => {
  const draw = (tier: Difficulty | null) => renderToStaticMarkup(createElement(Star, { tier }))
  const looks = ([null, 'easy', 'normal', 'hard', 'expert'] as const).map(draw)
  assert.equal(new Set(looks).size, 5)
  const fills = (svg: string) => new Set([...svg.matchAll(/fill="(#[0-9a-f]+)"/g)].map(m => m[1])).size
  assert.equal(fills(looks[1]), 0, 'easy is hollow')
  assert.equal(fills(looks[2]), 2, 'normal is gold, lit and shaded')
  assert.ok(fills(looks[3]) >= 8, 'hard has many colours')
  assert.ok(fills(looks[4]) >= 8 && looks[4].includes('ht-star-setting') && looks[4].includes('ht-star-pearl'), 'expert adds a setting with pearls')
  const name = (tier: Difficulty) => DIFFICULTIES[tier].name.zh
  assert.equal(medalText([3, 2, -1, 1], 'zh'), `${name('easy')} 3 星 · ${name('normal')} 2 星 · ${name('expert')} 1 星`)
  assert.match(medalText([-1, 1, -1, -1], 'en'), /1 star$/)
  const row = renderToStaticMarkup(createElement(LevelStars, { medal: [-1, 3, 1, -1], locale: 'en' }))
  assert.deepEqual([...row.matchAll(/data-tier="(\w+)"/g)].map(m => m[1]), ['hard', 'normal', 'normal'])
  assert.match(row, /role="img" aria-label="[^"]*3 stars[^"]*1 star/)
})
test('a chapter hangs its stars on a plate once every level is cleared, as plain as the plainest of them', () => {
  const plate = (medals: (Medal | undefined)[]) => renderToStaticMarkup(createElement(ChapterStars, { medals }))
  assert.equal(plate([undefined, undefined]), '')
  assert.ok(!plate([[-1, 3, -1, -1], undefined]).includes('data-plate'))
  assert.match(plate([[-1, 3, -1, -1], [-1, -1, -1, 2]]), /data-plate="normal"/)
  assert.match(plate([[1, -1, 2, -1], [-1, -1, -1, 2]]), /data-plate="hard"/)
})
