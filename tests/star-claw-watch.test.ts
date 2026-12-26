import assert from 'node:assert/strict'
import test from 'node:test'
import { Battle } from '../src/web/minigames/star-claw/engine'
import { DOCTRINES } from '../src/web/minigames/star-claw/commander'
import { seeded } from '../src/web/minigames/star-claw/dice'
import { MAPS } from '../src/web/minigames/star-claw/maps'
import { anyBout, configOf, drawn, Fight, following, PAIRS, scoreOf, type Bout, type Score } from '../games/star-claw/watch/bout'
import { crown, emptyBook, enter, FORM, habits, keepHabits } from '../games/star-claw/watch/book'
import { championOf, doneOf, FINAL, makeCup, makeLeague, nextOf, pairOf, playedOf, settle, sound, tableOf, totalOf, winnerOf, type Contest, type Terms } from '../games/star-claw/watch/contest'
import { briefWhy, callsOf, fullWhy } from '../games/star-claw/watch/words'
import { RACE_IDS } from '../games/star-claw/war'

const terms = (seed: number, full = false): Terms => ({ seed, band: 'captain', full, skies: true })
const score = (winner: 0 | 1, left = .5, time = 300): Score => ({ winner, time, cores: winner ? [0, left] : [left, 0], cause: 'core', ace: 'rifle', ram: 'rifle' })
/** Plays a contest to its end; `who` picks the winner of a match by entrant. */
function finish(contest: Contest, who: (a: number, b: number) => number) { for (let f = nextOf(contest); f; f = nextOf(contest)) contest = settle(contest, f.id, score(who(...f.sides) === f.sides[0] ? 0 : 1)); return contest }

test('a league lets every pair meet once, on fair sides and on all the maps', () => {
  for (let seed = 1; seed < 60; seed++) {
    const { fixtures, entrants } = makeLeague(terms(seed)), left = [0, 0, 0, 0, 0], pairs = new Set<string>()
    assert.equal(fixtures.length, 10); assert.deepEqual(entrants.map(e => e.race).sort(), [...RACE_IDS].sort())
    for (const { sides: [a, b], bout } of fixtures) { left[a]++; pairs.add([a, b].sort().join()); assert.equal(bout.corners[0].race, entrants[a].race); assert.equal(bout.corners[1].race, entrants[b].race); assert.ok(bout.corners.every(c => DOCTRINES.some(d => d.id === c.doctrine))) }
    assert.equal(pairs.size, 10); assert.deepEqual(left, [2, 2, 2, 2, 2])
    for (let round = 0; round < 5; round++) assert.equal(new Set(fixtures.filter(f => f.round === round).flatMap(f => f.sides)).size, 4, 'nobody plays twice in a round')
    assert.equal(new Set(fixtures.map(f => f.bout.ground.map)).size, MAPS.length)
  }
})
test('in the full version both legs share the field and change sides', () => {
  for (const contest of [makeLeague(terms(7, true)), finish(makeCup(terms(7, true)), Math.min)]) {
    assert.equal(contest.fixtures.length, totalOf(contest))
    for (const first of contest.fixtures.filter(f => f.leg === 0)) {
      const back = contest.fixtures.find(f => f.tie === first.tie && f.leg === 1)!
      assert.deepEqual(back.sides, [...first.sides].reverse()); assert.deepEqual(back.bout.corners, [...first.bout.corners].reverse()); assert.deepEqual([back.bout.ground, back.bout.seed], [first.bout.ground, first.bout.seed])
    }
  }
  const left = [0, 0, 0, 0, 0]; for (const { sides } of makeLeague(terms(7, true)).fixtures) left[sides[0]]++
  assert.deepEqual(left, [4, 4, 4, 4, 4])
})
test('the table goes by points, then by the cores, then by the quicker wins', () => {
  let contest = makeLeague(terms(3))
  for (const f of contest.fixtures) contest = settle(contest, f.id, score(f.sides[0] < f.sides[1] ? 0 : 1))
  const rows = tableOf(contest)
  assert.deepEqual(rows.map(r => r.entrant), [0, 1, 2, 3, 4]); assert.deepEqual(rows.map(r => r.points), [12, 9, 6, 3, 0]); assert.equal(rows[0].form, 'WWWW'); assert.equal(championOf(contest), 0)
  assert.ok(Math.abs(rows.reduce((sum, r) => sum + r.diff, 0)) < 1e-9, 'what one gains the other loses')
  // Two winners with a win each: the larger margin leads, and on equal margins the quicker one.
  const fresh = makeLeague(terms(3)), [x, y] = fresh.fixtures.filter(f => f.round === 0)
  const lead = (a: Score, b: Score) => tableOf(settle(settle(fresh, x.id, a), y.id, b))[0].entrant
  assert.equal(lead(score(0, .3), score(0, .9)), y.sides[0]); assert.equal(lead(score(0, .9), score(0, .3)), x.sides[0]); assert.equal(lead(score(0, .5, 400), score(0, .5, 200)), y.sides[0]); assert.equal(lead(score(0, .5, 200), score(0, .5, 400)), x.sides[0])
})
test('the cup draws eight armies, keeps those of one race apart and goes on round by round', () => {
  for (let seed = 1; seed < 60; seed++) {
    let cup = makeCup(terms(seed)); const { entrants } = cup
    assert.equal(entrants.length, 8); assert.equal(new Set(entrants.filter(e => !e.wild).map(e => e.race)).size, 5); assert.equal(entrants.filter(e => e.wild).length, 3); assert.equal(cup.fixtures.length, 4)
    for (const half of [entrants.slice(0, 4), entrants.slice(4)]) assert.equal(new Set(half.map(e => e.race)).size, 4)
    for (const e of entrants.filter(e => e.wild)) assert.notEqual(e.doctrine, entrants.find(o => o.race === e.race && !o.wild)!.doctrine)
    assert.deepEqual(pairOf(cup, 4), [null, null]); assert.equal(championOf(cup), null)
    // The two later quarter-finals first: only their semi-final is drawn up then.
    for (const tie of [2, 3]) { const f = cup.fixtures.find(f => f.tie === tie)!; cup = settle(cup, f.id, score(0)) }
    assert.ok(cup.fixtures.some(f => f.tie === 5)); assert.ok(!cup.fixtures.some(f => f.tie === 4))
    cup = finish(cup, Math.max)
    assert.ok(doneOf(cup)); assert.equal(cup.fixtures.length, 7); assert.equal(championOf(cup), winnerOf(cup, FINAL)); assert.equal(cup.fixtures.find(f => f.tie === FINAL)!.sides.length, 2)
  }
})
test('with a win each, the core that was left decides a meeting', () => {
  const cup = makeCup(terms(5, true)), [one, two] = cup.fixtures.filter(f => f.tie === 0)
  assert.equal(winnerOf(settle(cup, one.id, score(0, .8)), 0), null)
  assert.equal(winnerOf(settle(settle(cup, one.id, score(0, .8)), two.id, score(0, .3)), 0), one.sides[0])
  assert.equal(winnerOf(settle(settle(cup, one.id, score(0, .2)), two.id, score(0, .3)), 0), two.sides[0])
})
test('a contest survives being written down, and a result that is there stays', () => {
  let cup = makeCup(terms(11))
  cup = settle(cup, cup.fixtures[0].id, score(1, .4))
  const again = JSON.parse(JSON.stringify(cup)) as Contest
  assert.deepEqual(again, cup); assert.ok(sound(again)); assert.deepEqual(finish(again, Math.max), finish(cup, Math.max))
  assert.equal(settle(cup, cup.fixtures[0].id, score(0)), cup); assert.equal(settle(cup, 'nothing', score(0)), cup); assert.equal(playedOf(cup), 1)
  for (const broken of [null, {}, { ...cup, fixtures: [] }, { ...cup, entrants: cup.entrants.slice(1) }]) assert.equal(sound(broken), false)
})
test('the book counts matches between races and leaves out those within one', () => {
  let book = enter(enter(emptyBook(), ['human', 'swarm'], score(0, .5, 100)), ['swarm', 'human'], score(0, .5, 300))
  assert.deepEqual(book.races.human, { played: 2, won: 1, seconds: 400, form: 'WL', titles: 0 }); assert.deepEqual(book.duels, { 'human:swarm': 1, 'swarm:human': 1 })
  assert.equal(enter(book, ['dark', 'dark'], score(0)), book)
  for (let i = 0; i < 20; i++) book = enter(book, ['human', 'dark'], score(1))
  assert.equal(book.races.human!.form.length, FORM); assert.equal(crown(book, 'dark').races.dark!.titles, 1)
})
test('what follows: ten pairs in turn, then with the sides changed', () => {
  const roll = seeded(4); let now: Pick<Bout, 'corners' | 'ground'> = anyBout(roll)
  now = { ...now, corners: [{ ...now.corners[0], race: 'human' }, { ...now.corners[1], race: 'human' }] }
  const seen: string[] = []
  for (let i = 0; i < 20; i++) { const last = now.ground.map; now = following('races', now, roll); seen.push(now.corners.map(c => c.race).join()); assert.notEqual(now.ground.map, last) }
  assert.deepEqual(seen.slice(0, 10), PAIRS.map(p => p.join())); assert.equal(new Set(seen).size, 20); assert.equal(following('races', now, roll).corners.map(c => c.race).join(), seen[0])
  assert.deepEqual(following('same', now, roll).corners, now.corners)
})
test('what nobody has set up yet is drawn once and not anew at every look', () => {
  const cell = new Map<string, string>(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => cell.get(k) ?? null, setItem: (k: string, v: string) => { cell.set(k, v) }, removeItem: (k: string) => { cell.delete(k) } } })
  const first = habits(); for (let n = 0; n < 6; n++) assert.deepEqual(habits(), first)
  keepHabits({ speed: 4 }); assert.deepEqual(habits(), { ...first, speed: 4 })
})
test('the same seed has the same winner, seen or unseen, and the reason names no "you"', () => {
  const bout: Bout = { corners: [{ race: 'swarm', band: 'admiral', doctrine: 'any', purse: 'flood' }, { race: 'radiant', band: 'cadet', doctrine: 'any', purse: 'lean' }], ground: { map: 'rift', layout: 3, sky: 'none', places: true, storm: true }, seed: 4242 }
  assert.deepEqual(drawn(bout), drawn(drawn(bout)))
  const run = (seen: boolean) => { const fight = new Fight(bout); let events = 0; while (!fight.over) fight.step(seen ? () => { events += fight.battle.fx.length; fight.battle.fx.length = 0 } : undefined); if (seen) assert.ok(events > 100); return fight }
  const a = run(true), b = run(false), one = a.report(), two = b.report()
  assert.deepEqual(scoreOf(one), scoreOf(two)); assert.deepEqual(a.battle.sides.map(s => s.stats), b.battle.sides.map(s => s.stats)); assert.deepEqual(one.moments, two.moments); assert.ok(one.moments.some(m => m.k === 'fire') && one.moments.some(m => m.k === 'coreDown'))
  const { winner } = scoreOf(one), race = one.sides[winner].race
  for (const text of [fullWhy(one, 'zh'), briefWhy(scoreOf(one), race, 'zh')]) { assert.ok(text.length > 6); assert.ok(!/你|敌方|我方|undefined/.test(text), text) }
  assert.ok(!/\byou\b|undefined/i.test(fullWhy(one, 'en')))
  assert.notEqual(...callsOf(['dark', 'dark'], 'zh'))
  assert.equal(new Battle(configOf(bout), 1).sides[0].gold, 2600)
})
