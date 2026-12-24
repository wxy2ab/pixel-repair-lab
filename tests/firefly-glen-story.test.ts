import assert from 'node:assert/strict'
import { test } from 'node:test'
import { restoreGlen } from '../games/firefly-glen/archiveFormat'
import { adoptStory, afterStory, continueStory, memories, observeStory, personId, personName, resident, revisitBench, startStory, validJourney } from '../games/firefly-glen/story'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { act, createGlen, DAY, dayOf, folkById, homesIn, progress, starsOf, step, tellEntry, type Glen } from '../src/web/minigames/firefly-glen/glen'
import { help } from '../src/web/minigames/firefly-glen/helper'
import { depart } from '../src/web/minigames/firefly-glen/lives'
import { LANDMARKS } from '../src/web/minigames/firefly-glen/world'

const consume = (g: Glen) => { if (g.events.length) observeStory(g, g.events.splice(0)) }
const reopen = (g: Glen) => {
  const raw = JSON.parse(JSON.stringify(g))
  assert.ok(validJourney(raw.journey))
  return restoreGlen(raw)
}

/** Wait for the first bubble and fly the kite by hand. Left to its own devices
 * the helper puts the whole jar into the tree before that first wish opens. */
function play(g: Glen, quick: boolean) {
  let kite = g.chapter !== 1
  const pace = quick ? 30 : 90
  for (let i = 0; i < DAY * (quick ? 8 : 12) && !(g.won && (!quick || g.reached[g.goals.length])); i++) {
    step(g)
    if (!kite) {
      const w = g.wishes.find(w => w.def === 'kite' && w.open)
      if (w) kite = act(g, { type: 'cast', kind: 'breeze', x: w.x, z: w.z, who: w.who })
    } else if (g.t % pace === 0) help(g, { sweep: quick ? 6 : 4, focus: quick })
    consume(g)
  }
  assert.ok(kite)
  assert.ok(g.won, 'page ' + g.chapter + ', day ' + dayOf(g))
  if (quick) assert.equal(starsOf(g, CHAPTERS[g.chapter - 1].days), 3, 'page ' + g.chapter)
  return g
}

test('a signed bench outlasts a chapter, a different classic town, a reload and a departure', () => {
  const g = startStory(5)
  g.corners = {}
  play(g, true)
  const last = memories(g).find(m => m.key === 'story:bench:end')!
  assert.equal(last.people.length, 2)
  const [one, two] = last.people
  const a = resident(g, one)!, b = resident(g, two)!
  assert.equal(a.name, last.who[0])
  assert.equal(b.name, last.who[1])
  const before = JSON.stringify(g)
  const classic = play(createGlen(CHAPTERS[4].setup), true)
  assert.equal(classic.journey, undefined)
  assert.throws(() => continueStory(classic))
  const imported = adoptStory(structuredClone(classic))
  assert.ok(imported.corners?.bench)
  assert.deepEqual(imported.corners.bench.map(s => s.person), memories(imported).find(m => m.key === 'story:bench:end')?.people)
  const next = reopen(continueStory(g))
  assert.equal(JSON.stringify(g), before)
  assert.deepEqual(next.corners?.bench?.map(p => p.person), last.people)
  assert.ok(next.marks.includes('bench'))
  const first = resident(next, one)!, second = resident(next, two)!
  assert.equal(a.look, first.look)
  assert.equal(b.name, second.name)
  assert.equal(a.bonds[b.id], first.bonds[second.id])
  assert.equal(personName(next, two, 'zh'), personName(g, two, 'zh'))
  assert.equal(memories(next, one).filter(e => e.key.startsWith('story:bench:')).length, 4)
  // A missing resident, even with an unrelated namesake still in town, cannot come back by mistake.
  const absent = structuredClone(next)
  absent.folk = absent.folk.filter(f => personId(absent, f) !== one)
  absent.folk.find(f => personId(absent, f) !== two)!.name = a.name
  assert.equal(revisitBench(absent), 'away')
  assert.equal(resident(absent, one), undefined)
  // Controlled absence branch. The normal travel wish is first offered much later.
  const gone = structuredClone(next)
  depart(gone, resident(gone, one)!)
  assert.equal(revisitBench(gone), 'letter')
  consume(gone)
  assert.equal(revisitBench(gone), 'letter')
  assert.equal(gone.log.filter(e => e.key === 'life:benchPost').length, 1)
  assert.equal(memories(gone, one).at(-1)?.key, 'life:benchPost')
  assert.equal(gone.tally.letter, undefined)
  for (let i = 0; i < 25; i++) step(next)
  assert.equal(revisitBench(next), 'together')
  assert.equal(revisitBench(next), 'busy')
  for (let i = 0; i < 200 && (!first.sit || !second.sit); i++) step(next)
  for (const f of [first, second]) {
    assert.ok(f.sit)
    assert.ok(Math.hypot(f.x - LANDMARKS.bench.x, f.z - LANDMARKS.bench.z) < .5)
  }
  consume(next)
  assert.ok(memories(next, two).some(m => m.key === 'life:benchAgain'))
})

test('late starts inherit no choices and a classic game never advances or overwrites a book', () => {
  const g = startStory(44)
  assert.equal(g.journey?.first, 44)
  assert.deepEqual(memories(g), [])
  assert.equal(revisitBench(g), 'unknown')
  assert.throws(() => continueStory(g))
  assert.throws(() => afterStory(g))
  assert.throws(() => startStory(51))
  const bad = structuredClone(g.journey!)
  bad.here[1] = 'invalid'
  assert.equal(validJourney(bad), false)
  assert.equal(validJourney({ ...g.journey, v: 2 }), false)
  const legacy = createGlen(freeSetup(41))
  const before = JSON.stringify(legacy)
  adoptStory(legacy)
  observeStory(legacy, [])
  memories(legacy)
  const { journey, ...same } = legacy
  assert.equal(journey?.first, 0)
  assert.equal(JSON.stringify(same), before)
})

test('a missed invitation survives a reload, even when nobody has the preferred temperament', () => {
  for (const n of [5, 35]) {
    const g = startStory(n)
    const at = g.plan[0].t
    for (const f of g.folk) f.trait = 'warm'
    while (g.t < at - 1) step(g)
    // Controlled case. Make every neighbour busy for exactly the appointed
    // minute, then restore all the wishes that actually exist before saving.
    const wishes = g.folk.map(f => f.wish)
    for (const f of g.folk) f.wish = 1
    step(g)
    g.folk.forEach((f, i) => { f.wish = wishes[i] })
    consume(g)
    assert.ok(!g.story && !g.dream && g.plan[0].t > at)
    const resumed = reopen(g)
    for (let i = 0; i < 180 && !resumed.story && !resumed.dream; i++) step(resumed)
    if (n === 5) assert.equal(resumed.story?.id, 'bench')
    else assert.equal(resumed.dream?.id, 'spotlight')
    play(resumed, false)
  }
})

for (const quick of [true, false]) test('six connected years, every page reopened, ' + (quick ? 'three stars' : 'unhurried'), () => {
  let g = startStory()
  g.corners = {}
  const keeper = personId(g, g.folk[0])
  g.albumBook = { favourites: [keeper], views: [], stamps: {}, counts: {} }
  const pairs = new Map<string, [number, number]>()
  for (const c of CHAPTERS) {
    assert.equal(g.chapter, c.n)
    assert.equal(g.food, c.setup.food)
    assert.equal(g.wood, c.setup.wood)
    assert.equal(g.glow, c.setup.glow)
    assert.ok([...g.goals, ...g.extra].every(goal => progress(g, goal) < goal.n), 'already done on page ' + c.n)
    const people = [...g.folk, ...g.gone]
    assert.equal(new Set(people.map(f => personId(g, f))).size, people.length)
    assert.equal(new Set(g.folk.map(f => f.name)).size, g.folk.length)
    for (const f of people) {
      const key = personId(g, f)
      const portrait = [f.name, f.look] as [number, number]
      if (pairs.has(key)) assert.deepEqual(portrait, pairs.get(key))
      pairs.set(key, portrait)
    }
    for (const f of g.folk) {
      if (f.love) assert.equal(folkById(g, f.love)?.love, f.id)
      assert.ok(f.up.every(id => people.some(p => p.id === id)))
    }
    assert.deepEqual(g.albumBook?.favourites, [keeper])
    play(g, quick)
    assert.equal(g.gods.met.reduce((a, b) => a + b), 0)
    g = reopen(g)
    if (c.n === 50) break
    const next = continueStory(g)
    if ([12, 20, 28, 36, 43].includes(c.n)) {
      assert.ok(memories(next).some(m => m.chapter === c.n && m.key.startsWith('life:wind')))
      assert.equal(next.won, false)
      assert.ok(next.marks.includes('bench'))
      assert.deepEqual(continueStory(g), next)
    }
    g = next
  }
  assert.ok(memories(g, keeper).some(m => m.key === 'wish:kite'))
  assert.ok(g.corners?.chart && g.corners.bench && g.corners.sunring)
  for (const key of ['story:bench:end', 'story:sunring:end', 'dream:starmap:end']) assert.ok(memories(g).some(m => m.key === key), key)
  const last = memories(g).find(m => m.chapter === 50 && m.key.startsWith('life:wind'))!
  assert.equal(last.key, resident(g, keeper) ? 'life:windKite' : 'life:windYear6')
  for (const m of memories(g)) for (const locale of ['zh', 'en'] as const) {
    assert.doesNotMatch(tellEntry(m, locale), /[{}]|undefined/)
    for (const id of m.people) assert.ok(personName(g, id, locale), id)
  }
  const before = JSON.stringify(g)
  const town = reopen(afterStory(g))
  assert.equal(town.chapter, 0)
  assert.equal(town.allow, null)
  assert.equal(town.goals.length, 0)
  assert.equal(town.form, 3)
  assert.equal(homesIn(town).length, 25)
  assert.deepEqual(town.marks, g.marks)
  assert.deepEqual(town.corners, g.corners)
  assert.deepEqual(memories(town), memories(g))
  assert.deepEqual(town.folk.map(f => personId(town, f)), g.folk.map(f => personId(g, f)))
  // Both outcomes also occur naturally in these two six-year runs. Nobody is
  // moved, supplied or told to leave by this test.
  const pair = town.corners!.bench!.map(s => s.person)
  let invitation = revisitBench(town)
  for (let i = 0; invitation === 'busy' && i < DAY * 3; i++) {
    step(town); consume(town)
    invitation = revisitBench(town)
  }
  consume(town)
  if (quick) {
    assert.equal(invitation, 'letter')
    assert.ok(memories(town).some(m => m.key === 'life:benchPost' && pair.includes(m.people[0])))
  } else {
    assert.equal(invitation, 'together')
    const seated = () => pair.every(id => {
      const f = resident(town, id)
      return f?.sit && Math.hypot(f.x - LANDMARKS.bench.x, f.z - LANDMARKS.bench.z) < .5
    })
    for (let i = 0; !seated() && i < 500; i++) { step(town); consume(town) }
    assert.ok(seated())
  }
  for (let i = 0; i < DAY * 3; i++) { step(town); consume(town) }
  assert.ok(town.gods.met.some(n => n > 0))
  assert.ok(town.hopes.length)
  assert.equal(JSON.stringify(g), before)
})
