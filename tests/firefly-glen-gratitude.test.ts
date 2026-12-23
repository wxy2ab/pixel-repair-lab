import assert from 'node:assert/strict'
import test from 'node:test'
import { freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { act, createGlen, DAY, folkById, glowCap, HOUR, makeWish, nameOf, revive, run, SEASON_DAYS, step, tellEntry, type Glen, type Setup } from '../src/web/minigames/firefly-glen/glen'
import { wishById } from '../src/web/minigames/firefly-glen/wishes'

const valley = (change: Partial<Setup> = {}) => createGlen({
  ...freeSetup(21), calm: true, plan: [{ day: 10, hour: 8, wish: 'kite' }], ...change
})
function open(g: Glen, id: string, person = 0) {
  const w = makeWish(g, wishById.get(id)!, g.folk[person])
  assert.ok(w)
  for (let i = 0; !w.open && i < DAY; i++) step(g)
  assert.ok(w.open)
  return w
}
const thanks = (g: Glen) => g.log.filter(e => e.key.startsWith('life:thanks'))
const notes = (g: Glen) => g.log.filter(e => e.key.startsWith('life:note'))
const reload = (g: Glen) => revive(JSON.parse(JSON.stringify(g)))!

test('a neighbour answers the miracle in both languages and leaves one signed gift after saving overnight', () => {
  const g = valley(), kite = open(g, 'kite'), author = folkById(g, kite.who)!
  const cast = { type: 'cast', kind: 'breeze', x: kite.x, z: kite.z } as const
  const silent = reload(g)
  silent.told['o:keeperThanks'] = silent.t
  assert.ok(act(g, cast) && act(silent, cast))
  const [line] = thanks(g)
  assert.ok(line && author.memories.some(m => m.key === line.key))
  assert.match(tellEntry(line, 'zh'), /风.*谢谢你，守谷精灵/)
  assert.match(tellEntry(line, 'en'), /Thank you, little spirit.*breeze/)
  assert.equal(notes(g).length, 0)
  const saved = reload(g), until = DAY + 7 * HOUR - g.t
  run(saved, until - 1); run(silent, until)
  assert.equal(notes(saved).length, 0)
  saved.glow = 0
  step(saved)
  assert.deepEqual([saved.rng, saved.count], [silent.rng, silent.count])
  assert.equal(saved.glow, 1)
  assert.equal(saved.tally.letter, undefined, 'letters from travellers are counted separately')
  const [note] = notes(saved)
  assert.ok(note.big && folkById(saved, author.id)!.life.some(m => m.key === note.key))
  for (const locale of ['zh', 'en'] as const) {
    const text = tellEntry(note, locale)
    assert.ok(text.includes(nameOf(author, locale)) && text.includes('+1'))
    assert.doesNotMatch(text, /[{}]/)
  }
  const later = reload(saved)
  run(later, DAY)
  assert.deepEqual(notes(later), [note])
})

test('thanks are limited across the town, with a single seasonal gift and breakfast if the jar is full', () => {
  const g = valley({ wood: 100 })
  const give = (who: number) => {
    const w = open(g, 'fence', who), wood = g.wood
    assert.ok(act(g, { type: 'give', id: w.id }))
    assert.equal(g.wood, wood - 4)
  }
  give(0); give(1)
  assert.equal(thanks(g).length, 1)
  run(g, DAY + 7 * HOUR - g.t - 1)
  const food = g.food
  g.glow = glowCap(g)
  step(g)
  assert.equal(g.food, food + 1)
  assert.equal(g.glow, glowCap(g))
  const [note] = notes(g)
  assert.deepEqual(note.who, [g.folk[0].name])
  assert.match(tellEntry(note, 'zh'), /粮食 \+1/)
  assert.match(tellEntry(note, 'en'), /\+1 food/)
  run(g, HOUR * 4); give(1)
  assert.equal(thanks(g).length, 2)
  run(g, DAY * (SEASON_DAYS - 1))
  assert.equal(notes(g).length, 1)
  give(1); run(g, DAY)
  assert.equal(notes(g).length, 2)
  assert.equal(new Set(g.log.map(e => e.id)).size, g.log.length)
})

test('chapter wishes and unassisted rain keep their original outcomes', () => {
  const page = valley({ chapter: 1 }), w = open(page, 'fence')
  assert.ok(act(page, { type: 'give', id: w.id }))
  const rainy = valley({ hour: 10, next: ['rain'] })
  open(rainy, 'thirst')
  run(rainy, 14 * HOUR - rainy.t)
  for (const g of [page, rainy]) {
    assert.equal(g.tally.grant, 1)
    run(g, DAY)
    assert.deepEqual([...thanks(g), ...notes(g)], [])
    assert.equal(g.told.keeperAuthor, undefined)
  }
})

test('changing steps at a festival keeps a dancer in place instead of repeating the trip to the square', () => {
  const g = valley({ day: SEASON_DAYS - 1, hour: 19 }), f = g.folk[0]
  const dancing = () => f.act === 'dance' || f.act === 'cheer'
  for (let i = 0; i < HOUR && !dancing(); i++) step(g)
  assert.ok(dancing())
  const { x, z, until } = f
  run(g, Math.ceil(until - g.t))
  assert.ok(dancing() && f.until > until)
  assert.deepEqual([f.x, f.z, f.way], [x, z, []])
})
