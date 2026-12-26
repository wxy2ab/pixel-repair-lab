// The hundred achievements and their rewards as data: complete, each its own, in both languages, and each with a scene that earns it and one that does not.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { RACES } from '../src/web/minigames/interstellar-defense/content'
import { BY_STARS, COLLECTED, WORDS } from '../src/web/minigames/interstellar-defense/honours/laurels'
import { HONOURS, honourById, isRace } from '../src/web/minigames/interstellar-defense/honours/list'
import { REWARDS, rewardById } from '../src/web/minigames/interstellar-defense/honours/rewards'
import { SHAPES, type Slot } from '../src/web/minigames/interstellar-defense/honours/types'
import type { Text } from '../src/web/minigames/interstellar-defense/types'

const ids = Array.from({ length: 100 }, (_, k) => 'A' + String(k + 1).padStart(2, '0'))
const slots = Object.keys(SHAPES) as Slot[]
const each = <T,>(list: readonly T[], say: string) => assert.equal(new Set(list).size, list.length, `${say}: ${list.filter((o, k) => list.indexOf(o) !== k).join(', ')}`)
const filled = ({ zh, en }: Text, where: string) => {
  assert.ok(/\p{Script=Han}/u.test(zh) || /^\d+$/.test(zh), `${where}: ${zh}`); assert.ok(/[a-z\d]/i.test(en) && !/\p{Script=Han}/u.test(en), `${where}: ${en}`)
  for (const line of [zh, en]) { assert.equal(line, line.trim(), where); assert.ok(!/玩具|undefined|NaN|TODO|\p{Extended_Pictographic}/u.test(line), `${where}: ${line}`) }
}

test('there are a hundred achievements in their chapters, A01 to A100', () => {
  assert.deepEqual(HONOURS.map(o => o.id), ids); assert.equal(honourById.size, 100)
  const chapters: [string, number][] = []
  for (const { series } of HONOURS) if (chapters.at(-1)?.[0] === series) chapters.at(-1)![1]++; else chapters.push([series, 1])
  assert.deepEqual(chapters, [['campaign', 20], ['radar', 15], ['gate', 15], ['human', 5], ['swarm', 5], ['radiant', 5], ['dark', 5], ['meteor', 5], ['command', 15], ['free', 10]])
  assert.deepEqual([...new Set(HONOURS.map(o => o.series).filter(isRace))].sort(), RACES.map(race => race.id).sort())
})
test('every one says in both languages what has to be done, in one sentence of its own', () => {
  for (const { id, name, how, hidden, of } of HONOURS) {
    filled(name, id); filled(how, id); if (hidden) filled(hidden, id)
    assert.ok(name.zh.length <= 8 && name.en.length <= 34, `${id} has a short name`)
    for (const line of [how, ...hidden ? [hidden] : []]) { assert.ok(/^[^。]+。$/.test(line.zh), `${id}: ${line.zh}`); assert.ok(/[.”]$/.test(line.en), `${id}: ${line.en}`); assert.ok(line.zh.length <= 60 && line.en.length <= 170, `${id} is short`) }
    if (of !== undefined) assert.ok(Number.isInteger(of) && of > 1, id)
  }
  for (const lang of ['zh', 'en'] as const) { each(HONOURS.map(o => o.name[lang]), 'names'); each(HONOURS.map(o => o.how[lang]), 'conditions') }
  assert.deepEqual(HONOURS.filter(o => o.hidden).map(o => o.id), ['A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A11'])
})
test('what is counted is counted up to the same number everywhere', () => {
  for (const [id, shelf] of Object.entries(COLLECTED)) assert.equal(honourById.get(id)!.of, WORDS[shelf].length, id)
  for (const [id, [what, tasks]] of Object.entries(BY_STARS)) { const { of } = honourById.get(id)!; if (what === 'won') assert.equal(of ?? 1, tasks.length, id); else assert.ok(of! <= tasks.length * 3, id) }
})
test('every achievement has one reward, and no reward belongs to two', () => {
  assert.equal(REWARDS.length, 100); assert.equal(rewardById.size, 100)
  assert.deepEqual(HONOURS.map(o => o.reward), REWARDS.map(o => o.id))
  for (const lang of ['zh', 'en'] as const) { each(REWARDS.map(o => o.name[lang]), 'names'); each(REWARDS.map(o => o.about[lang]), 'descriptions') }
  for (const { id, slot, name, about, look, text, race } of REWARDS) {
    filled(name, id); filled(about, id); assert.ok(slots.includes(slot), id); assert.ok((SHAPES[slot] as readonly string[]).includes(look.shape), `${id}: ${look.shape}`)
    for (const color of [look.color, look.second]) if (color !== undefined) assert.match(color, /^#[\da-f]{6}$/, id)
    if (race) assert.ok(RACES.some(o => o.id === race), id)
    if (slot === 'letter' || slot === 'page') { assert.ok(text, `${id} has something to read`); for (const [k, line] of text.zh.split('\n').entries()) if (line) filled({ zh: line, en: text.en.split('\n')[k] ?? '' }, id); assert.equal(text.zh.split('\n').length, text.en.split('\n').length, id) } else assert.equal(text, undefined, id)
  }
  // No two things that look the same in one place.
  each(REWARDS.filter(o => o.slot !== 'title').map(o => [o.slot, o.race, o.look.shape, o.look.color, o.look.second].join(' ')), 'looks')
})
test('there is something for every place, and every people has a set of its own that shows on the field', () => {
  for (const slot of slots) assert.ok(REWARDS.filter(o => o.slot === slot).length >= 5, slot)
  for (const { id } of RACES) {
    const own = REWARDS.filter(o => o.race === id), shown = new Set(own.map(o => o.slot))
    assert.ok(shown.has('paint') && ['banner', 'halo', 'lamp'].some(slot => shown.has(slot as Slot)), id)
    // The chapter of a people brings its own things.
    for (const o of HONOURS) if (o.series === id) { const { race } = rewardById.get(o.reward)!; assert.ok(!race || race === id, o.id) }
  }
  for (const o of REWARDS) if (o.slot === 'paint') assert.ok(o.race, `${o.id} belongs to somebody`)
})
test('colours stay muted: no neon green, no hot pink, nothing that shouts', () => {
  for (const { id, look } of REWARDS) for (const color of [look.color, look.second]) if (color) {
    const [r, g, b] = [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, light = (max + min) / 2
    const hue = d ? (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, strength = d ? d / (1 - Math.abs(2 * light - 1)) : 0
    assert.ok(strength <= .75, `${id} ${color}`); assert.ok(!(hue > 290 && hue < 350 && strength > .3), `${id} ${color} is pink`); assert.ok(!(hue > 75 && hue < 165 && strength > .35), `${id} ${color} is green`)
  }
})
test('each of the hundred has scenes of its own among the tests, one that earns it and others that fall short', () => {
  const here = new URL('.', import.meta.url), found = new Map<string, number>()
  for (const file of readdirSync(here)) if (/^interstellar-defense-honours-.*\.test\.ts$/.test(file) && !file.includes('-lists')) for (const [, id] of readFileSync(new URL(file, here), 'utf8').matchAll(/\b(?:pair|wins|shines|collects)\('(A\d+)'/g)) found.set(id, (found.get(id) ?? 0) + 1)
  // Those that gather their pieces in several battles may have scenes for one piece, and others for all of them together.
  for (const [id, n] of found) assert.ok(n === 1 || n === 2 && COLLECTED[id], id)
  assert.deepEqual([...found.keys()].sort(), [...ids].sort())
})
