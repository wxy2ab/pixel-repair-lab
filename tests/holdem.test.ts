import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { evaluate, handName } from '../src/web/minigames/holdem/hands'
import { bot } from '../src/web/minigames/holdem/opponent'
import { readSession, saveSession } from '../src/web/minigames/holdem/session'
import {
  alive, choices, deal, distribute, nextHand, opening, play, potsFor, profit, randomStream, totalPot, won,
  type Table,
} from '../src/web/minigames/holdem/table'

function cards(text: string) {
  return text.split(' ').map(([r, s]) => '23456789TJQKA'.indexOf(r) + 13 * 'shcd'.indexOf(s))
}
const score = (s: string) => evaluate(cards(s)).score
const call = (s: Table) => play(s, { type: 'call' })
const fold = (s: Table) => play(s, { type: 'fold' })
const raise = (s: Table, to: number) => play(s, { type: 'raise', to })
function checkTotal(s: Table) {
  const all = s.players.reduce((sum, p) => sum + p.chips, 0)
  assert.equal(all + (s.phase === 'finished' ? 0 : totalPot(s)), s.opening.stacks.reduce((a, b) => a + b, 0))
  for (const p of s.players) assert.ok(Number.isInteger(p.chips) && p.chips >= 0)
  if (s.phase === 'finished') {
    assert.equal(s.pots.reduce((n, p) => n + p.amount, 0), totalPot(s))
    for (const pot of s.pots) {
      assert.equal(pot.awards.reduce((n, item) => n + item.chips, 0), pot.amount)
      assert.ok(pot.awards.every(item => !s.players[item.seat].folded && pot.eligible.includes(item.seat)))
    }
  }
}

test('best five includes every kicker, a wheel, two trips, three pairs and a shared board', () => {
  const examples = ['As Qh 8d 6c 2s', '2h 2d As Qc 6d', '2d 2c 3s 3h 5s', '2h 2c 2s 4s 5h',
    'As 2h 3s 4c 5s', '2s 4s 5s 8s Qs', '2h 2c 2s 4s 4h', '2s 2h 2d 2c 3h', 'As 2s 3s 4s 5s']
  examples.forEach((text, i) => {
    assert.equal(evaluate(cards(text)).category, i)
    if (i > 0) assert.ok(score(text) > score(examples[i - 1]))
  })
  assert.ok(score('2h 3s 4h 5d 6s') > score('Ad 2h 3s 4c 5s'))
  assert.ok(score('Ac Ad Qh 8s 7h 5d 3c') > score('As Ah Qc 8h 6d 5s 4s'))
  assert.equal(score('Ad Ac 9s 9d 4c 4h Qs'), score('Ad Ac 9s 9d Qs'))
  assert.equal(score('2h 2s 2d 3h 3s 3d Ah'), score('3h 3s 3d 2h 2s'))
  assert.equal(score('2h 3c Ts Js Qs Ks As'), score('Ac Ah Ts Js Qs Ks As'))
  assert.equal(handName(evaluate(cards('As Ts Js Qs Ks 8s 7d')), true), '皇家同花顺')
  assert.equal(score('Ac Qc Jc 8c 2c 5c Kc'), score('As Ks Qs Js 8s'))
})

test('blinds, the big blind option and all four betting rounds follow the button', () => {
  let state = deal(opening(12))
  assert.deepEqual([state.small, state.big, state.turn, totalPot(state)], [2, 3, 0, 15])
  assert.deepEqual(choices(state), { call: 10, min: 20, max: 500, raise: true, reopened: true })
  assert.equal(raise(state, 19), state)
  assert.equal(raise(state, 501), state)
  assert.equal(raise(state, 21.5), state)
  state = call(call(call(state)))
  assert.equal(state.turn, state.big)
  assert.equal(choices(state)?.call, 0)
  state = call(state)
  for (const n of [3, 4, 5]) {
    assert.equal(state.board.length, n)
    assert.equal(state.turn, 2)
    assert.equal(choices(state)?.min, 10)
    state = call(call(call(call(state))))
  }
  assert.equal(state.phase, 'finished')
  assert.equal(call(state), state)
  checkTotal(state)
})

test('folds protect hidden cards, refund uncalled wagers and preserve chip totals', () => {
  const state = fold(fold(fold(raise(deal(opening(31)), 100))))
  assert.equal(state.phase, 'finished')
  assert.equal(state.board.length, 0)
  assert.equal(profit(state), 15)
  assert.equal(totalPot(state), 25)
  assert.equal(state.log.at(-1)?.amount, 90)
  assert.equal(state.pots.length, 1)
  checkTotal(state)
})

test('short all-ins only reopen action when their cumulative rise equals a full raise', () => {
  const start = (stacks: number[]) => deal({ ...opening(42), stacks })
  const short = call(call(raise(raise(start([500, 29, 500, 500]), 20), 29)))
  assert.equal(short.turn, 0)
  assert.equal(choices(short)?.call, 9)
  assert.equal(choices(short)?.raise, false)
  assert.equal(raise(short, 39), short)
  const enough = call(raise(raise(raise(start([500, 26, 30, 500]), 20), 26), 30))
  assert.equal(enough.turn, 0)
  assert.equal(choices(enough)?.min, 40)
  assert.equal(choices(enough)?.raise, true)
  const raised = raise(enough, 55)
  assert.equal(choices(raised)?.min, 80)
})

test('unequal all-ins run out to showdown, never bet into a dry side pot and split odd chips in seat order', () => {
  const allIn = call(raise(deal({ ...opening(13), stacks: [150, 60, 200, 40] }), 150))
  assert.equal(choices(allIn)?.raise, true)
  const state = call(call(allIn))
  assert.equal(state.phase, 'finished')
  assert.equal(state.board.length, 5)
  assert.deepEqual(state.pots.map(p => p.amount), [160, 60, 180])
  assert.deepEqual(state.pots[2].eligible, [0, 2])
  checkTotal(state)
  const dry = raise(deal({ ...opening(14), stacks: [500, 20, 0, 0], dealer: 0 }), 500)
  assert.equal(choices(dry)?.raise, false)
  checkTotal(call(dry))
  const tied = distribute(potsFor([25, 25, 25, 0].map((paid, i) => ({ paid, folded: i > 1 }))), [4, 4, 5, 1], 0)
  assert.deepEqual(tied[0].awards, [{ seat: 1, chips: 38 }, { seat: 0, chips: 37 }])
})

test('heads up has the button post small and act first preflop, with stacks carried to the next hand', () => {
  const s = deal({ ...opening(53), stacks: [800, 0, 1200, 0], dealer: 0, hand: 6 })
  assert.deepEqual([s.small, s.big, s.turn], [0, 2, 0])
  assert.equal(call(call(s)).turn, 2)
  const finished = fold(s)
  const next = nextHand(finished, 54)
  assert.deepEqual([next.small, next.big, next.turn, next.blind], [2, 0, 2, 20])
  assert.deepEqual(next.opening.stacks, [795, 0, 1205, 0])
  const short = deal({ ...opening(9), stacks: [100, 0, 4, 0], dealer: 0 })
  assert.equal(short.phase, 'finished')
  assert.equal(totalPot(short), 8)
  checkTotal(short)
})

test('computer decisions cannot see other hands or unrevealed community cards', () => {
  const s = deal(opening(555))
  const other = deal(opening(888))
  other.players[0].hole = s.players[0].hole
  assert.deepEqual(bot(s), bot(other))
})

test('free and numbered saves replay legal actions, reject damaged saves and do not leak between seeds', () => {
  const store = new Map<string, string>()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    setItem: (k: string, v: string) => store.set(k, v), getItem: (k: string) => store.get(k), removeItem: (k: string) => store.delete(k),
  } })
  try {
    const free = call(raise(deal(opening(133)), 45))
    const stage = call(deal(opening(777, 14)))
    saveSession(free)
    saveSession(stage)
    assert.deepEqual(readSession(), free)
    assert.deepEqual(readSession(14, 777), stage)
    assert.equal(readSession(14, 999), undefined)
    const [key, raw] = [...store][0]
    store.set(key, raw.replace('"to":45', '"to":5000'))
    assert.equal(readSession(), undefined)
    assert.deepEqual(readSession(14, 777), stage)
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('mixed random betting, folds and shoves always conserve chips and reach settlement', () => {
  const random = randomStream(39)
  for (let trial = 1; trial <= 400; trial++) {
    let s = deal({ ...opening(trial), stacks: Array.from({ length: 4 }, () => 1 + Math.floor(random() * 200)) })
    while (s.phase !== 'finished') {
      checkTotal(s)
      const option = choices(s)!
      s = option.raise && random() < .36 ? raise(s, Math.floor(option.min + (option.max - option.min + 1) * random())) :
        option.call && random() < .23 ? fold(s) : call(s)
      assert.ok(s.moves.length < 100)
    }
    checkTotal(s)
  }
})

test('all 50 published openings win with real legal decisions through at least two streets and showdown', () => {
  const dir = new URL('../levels/minigames/holdem/', import.meta.url)
  const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort()
  const seeds = new Set<number>(), hands = new Set<string>()
  assert.equal(files.length, 50)
  let sidePots = 0
  for (const [index, file] of files.entries()) {
    const level = JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
    assert.equal(level.scenario, index + 1)
    assert.equal(level.order, index + 1)
    assert.equal(level.game, 'holdem')
    assert.ok(level.title.zh && level.title.en && Number.isInteger(level.seed))
    seeds.add(level.seed)
    let s = deal(opening(level.seed, level.scenario))
    hands.add(JSON.stringify(s.players.map(p => p.hole)))
    assert.equal(new Set([...s.runout, ...s.players.flatMap(p => p.hole)]).size, 13)
    const streets = new Set<string>()
    while (s.phase !== 'finished') {
      if (s.turn === 0) streets.add(s.phase)
      const next = play(s, bot(s))
      assert.notEqual(next, s, file)
      checkTotal(next)
      s = next
    }
    assert.ok(won(s) && alive(s).length > 1 && streets.size >= 2, file)
    if (s.pots.length > 1) sidePots++
  }
  assert.equal(seeds.size, 50)
  assert.equal(hands.size, 50)
  assert.ok(sidePots > 0)
})
