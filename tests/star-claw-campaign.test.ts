import assert from 'node:assert/strict'
import test from 'node:test'
import { closeUp, EVERYTHING, fit, hold, LINKS, NEAREST, REGIONS, scaleOf, STOPS, stopOf, waysOf, type Frame } from '../games/star-claw/campaign/chart'
import { range, recommended, tally, type Levels } from '../games/star-claw/campaign/journey'
import { Sight } from '../games/star-claw/campaign/sight'
import { CHAPTERS, chapterOf, endingOf, openingOf, storyFor } from '../games/star-claw/campaign/stories'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/star-claw/levels'
import { MAPS } from '../src/web/minigames/star-claw/maps'
import type { Text } from '../src/web/minigames/star-claw/types'

const all = range({ from: 1, to: LEVEL_COUNT }), record = (stars: number) => ({ stars, seconds: 200 }) as Levels[number]
const SCREENS: Frame[] = [{ width: 1440, height: 810, left: 160, right: 370, top: 60, bottom: 0 }, { width: 1024, height: 768, left: 150, right: 370, top: 60, bottom: 0 }, { width: 390, height: 844, left: 0, right: 0, top: 120, bottom: 270 }, { width: 844, height: 390, left: 90, right: 320, top: 46, bottom: 0 }, { width: 320, height: 568, left: 0, right: 0, top: 112, bottom: 230 }]

test('every battle has one place on the chart, in the region of its own campaign and with its own land and sky', () => {
  assert.deepEqual(STOPS.map(stop => stop.n), all)
  for (const stop of STOPS) {
    const { config, race, grade } = getLevel(stop.n), chapter = chapterOf(stop.n)
    assert.equal(stop.chapter, chapter.id); if (grade !== 'lesson') assert.equal(chapter.race, race)
    assert.equal(stop.theme, MAPS.find(map => map.id === config.map)!.theme); assert.equal(stop.sky, config.sky)
    const { at, reach } = REGIONS[stop.chapter]; assert.ok(Math.abs(stop.x - at[0]) <= reach[0] + 1 && Math.abs(stop.z - at[1]) <= reach[1] + 1, `battle ${stop.n} lies outside its region`)
  }
})
test('no two worlds touch, and no region is laid out in rows and columns', () => {
  for (const a of STOPS) for (const b of STOPS) if (a.n < b.n) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + 1.2, `battles ${a.n} and ${b.n} are too close`)
  for (const { id } of CHAPTERS.slice(1)) for (const axis of ['x', 'z'] as const) assert.ok(new Set(STOPS.filter(stop => stop.chapter === id).map(stop => stop[axis].toFixed(1))).size >= 8, `${id} stands in line`)
})
test('ways lead from each battle to the next, and from the yard to every campaign', () => {
  for (const { id, from } of CHAPTERS) waysOf(id).forEach((line, k) => { for (const [point, n] of [[line[0], from + k], [line.at(-1)!, from + k + 1]] as const) { const { x, z, r } = stopOf(n); assert.ok(Math.hypot(point[0] - x, point[2] - z) <= r + 1, `the way at battle ${n} ends in empty space`) } })
  assert.deepEqual(LINKS.map(link => link.to).sort(), CHAPTERS.slice(1).map(chapter => chapter.id).sort())
})
test('the camera keeps a chosen battle in the free part of every screen and shows the whole chart from afar', () => {
  for (const frame of SCREENS) {
    const sight = new Sight({ x: 0, z: 0, d: 60 }, () => true); sight.setFrame(frame)
    const inside = ([x, y]: readonly number[], slack = 1) => x >= frame.left - slack && x <= frame.width - frame.right + slack && y >= frame.top - slack && y <= frame.height - frame.bottom + slack
    for (const { n, x, y, z } of STOPS) { sight.fly(closeUp(n, frame), true); assert.ok(inside(sight.project(x, y, z)), `battle ${n} hides at ${frame.width}x${frame.height}`); assert.ok(scaleOf(sight.look.d, frame.height) > 9, 'too small to read') }
    // The plate is closed for the view of everything.
    const open = { ...frame, right: 0, bottom: 0 }; sight.setFrame(open); sight.fly(fit(EVERYTHING.at, EVERYTHING.reach, open), true)
    for (const { n, x, y, z } of STOPS) { const [sx, sy] = sight.project(x, y, z); assert.ok(sx > open.left - 10 && sx < open.width + 10 && sy > open.top - 10 && sy < open.height + 10, `battle ${n} is off the chart at ${frame.width}x${frame.height}: ${sx.toFixed()}, ${sy.toFixed()}`) }
  }
})
test('a turned phone goes on showing the same battle at the same size', () => {
  const upright: Frame = { width: 390, height: 844, left: 0, right: 0, top: 120, bottom: 270 }, sideways: Frame = { width: 844, height: 390, left: 90, right: 320, top: 46, bottom: 0 }
  for (const { n, x, y, z } of STOPS) {
    const sight = new Sight({ x: 0, z: 0, d: 60 }, () => true); sight.setFrame(upright); sight.fly(closeUp(n, upright), true)
    const before = scaleOf(sight.look.d, upright.height); sight.setFrame(sideways)
    assert.ok(Math.abs(scaleOf(sight.look.d, sideways.height) / before - 1) < .02, `battle ${n} changes its size`)
    const [sx, sy] = sight.project(x, y, z); assert.ok(sx > sideways.left && sx < sideways.width - sideways.right && sy > sideways.top && sy < sideways.height, `battle ${n} is gone after turning: ${sx.toFixed()}, ${sy.toFixed()}`)
  }
})
test('what lies under a finger is found again, and nobody can fly out of the chart', () => {
  const [frame] = SCREENS, sight = new Sight({ x: 0, z: 0, d: 60 }, () => true); sight.setFrame(frame); sight.fly(closeUp(30, frame), true)
  for (const [sx, sy] of [[300, 200], [700, 500], [1000, 700]]) { const [x, z] = sight.under(sx, sy), [bx, by] = sight.project(x, 0, z); assert.ok(Math.hypot(bx - sx, by - sy) < .01) }
  const lost = hold({ x: 9999, z: -9999, d: 1 }, frame); assert.ok(lost.d >= NEAREST && Math.abs(lost.x) < 200 && Math.abs(lost.z) < 200)
})
test('the next battle: the lost one again, then on along the chapter, then elsewhere, then missing stars, then none', () => {
  assert.equal(recommended({}), 1)
  assert.equal(recommended({}, 23), 23); assert.equal(recommended({ 23: record(2) }, 23), 24)
  const chapter = Object.fromEntries(range({ from: 16, to: 25 }).map(n => [n, record(3)])) as Levels
  const after = recommended(chapter, 25)!; assert.ok(after < 16 || after > 25)
  const won = Object.fromEntries(all.map(n => [n, record(n === 40 ? 2 : 3)])) as Levels; assert.equal(recommended(won, 55), 40)
  won[40] = record(3); assert.equal(recommended(won, 55), null); assert.deepEqual(tally(won), { stars: 165, most: 165, won: 55, battles: 55 })
  assert.deepEqual(tally({ 6: record(2), 16: record(3) }, chapterOf(6)), { stars: 2, most: 30, won: 1, battles: 10 })
})
test('all stories are told in both languages, briefly, and none twice', () => {
  const texts: Text[] = [...all.flatMap(n => { const { before, after } = storyFor(n); assert.ok(before && after, `battle ${n} has no story`); return [before, after] }), ...CHAPTERS.flatMap(({ id }) => { assert.ok(openingOf(id).length >= 2 && endingOf(id).length >= 2); return [...openingOf(id), ...endingOf(id)] })]
  for (const { zh, en } of texts) { assert.match(zh, /[一-龥]/); assert.doesNotMatch(en, /[一-龥]/); assert.ok(en.trim().length > 20 && zh.length <= 170, zh) }
  assert.equal(new Set(texts.map(text => text.zh)).size, texts.length)
})
