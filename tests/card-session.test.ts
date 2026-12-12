import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import bigTwo from '../src/web/minigames/cards/bigTwo'
import doudizhu from '../src/web/minigames/cards/doudizhu'
import guandan from '../src/web/minigames/cards/guandan'
import shuangkou from '../src/web/minigames/cards/shuangkou'
import tractor, { type TractorState } from '../src/web/minigames/cards/tractor'
import { readCardSession, saveCardSession, type CardSession } from '../src/web/minigames/cards/cardSession'
import type { LayoutGame } from '../src/web/minigames/cards/handLayout'
import { makeDeck, words, type CardEngine, type TableState } from '../src/web/minigames/cards/table'

const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
const values = new Map<string, string>()
const store = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => values.set(key, value),
  removeItem: (key: string) => values.delete(key),
}
Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true })
beforeEach(() => values.clear())
after(() => {
  if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
  else Reflect.deleteProperty(globalThis, 'localStorage')
})

function session<S extends TableState>(initial: S): CardSession<S> {
  return { initial, state: initial, history: [], selected: [] }
}
function advance<S extends TableState>(s: CardSession<S>, next: S) {
  const before = s.state, seat = before.turn
  if (before.phase === 'play') {
    const cards = before.hands[seat].filter(c => !next.hands[seat].includes(c)).sort((a, b) => a.rank - b.rank)
    const lead = (next.trick?.length ? next.trick : next.lastTrick)?.find(p => p.seat === seat) ?? next.target
    const label = cards.length ? lead!.label : words('过牌', 'Pass')
    s.history.push({ before, seat, cards, label })
  }
  s.state = next
}

function checkTable<S extends TableState>(game: LayoutGame, engine: CardEngine<S>) {
  const hand = session(engine.stage(50, 1241))
  for (let i = 0; i < 430 && hand.state.phase !== 'finished'; i++) {
    advance(hand, engine.bot(hand.state))
    if (i % 11 !== 0 && hand.state.phase === 'play') continue
    hand.selected = hand.state.hands[0].slice(0, 2).map(c => c.id)
    saveCardSession(game, undefined, undefined, hand)
    const restored = readCardSession<S>(game)
    assert.ok(restored, game + ' turn ' + i)
    assert.deepEqual(restored.selected, hand.selected)
    assert.deepEqual(restored.state, hand.state)
    assert.equal(restored.history.length, hand.history.length)
    const registry = new Map(restored.initial.hands.flat().map(c => [c.id, c]))
    for (const play of restored.history) for (const card of play.cards) {
      assert.ok(play.before.hands[play.seat].includes(card))
      if (registry.has(card.id)) assert.equal(registry.get(card.id), card)
    }
    assert.ok([...values.values()].every(text => text.length < 24_000))
  }
  assert.equal(hand.state.phase, 'finished')
  const restored = readCardSession<S>(game)!
  assert.deepEqual(restored.history, hand.history)
  assert.deepEqual(engine.start(restored.state).scores, engine.start(hand.state).scores)
}

test('all five games restore the physical deal, full review, selected cards and free-play result compactly', () => {
  checkTable('big-two', bigTwo)
  checkTable('shuangkou', shuangkou)
  checkTable('guandan', guandan)
  checkTable('doudizhu', doudizhu)
  checkTable('tractor', tractor)
  assert.equal(values.size, 5)
})

test('a fresh visit or a different seed cannot clear another deal, while restarting or finishing its own level clears it', () => {
  const hand = session(doudizhu.stage(1, 1)), other = session(doudizhu.stage(2, 2))
  advance(hand, doudizhu.bot(hand.state))
  saveCardSession('doudizhu', 1, 1, hand)
  saveCardSession('doudizhu', 2, 2, other)
  saveCardSession('doudizhu', undefined, undefined, other)
  assert.ok(readCardSession('doudizhu', 1, 1))
  assert.equal(readCardSession('doudizhu', 1, 2), undefined)
  assert.equal(readCardSession('doudizhu', 2, 2), undefined)
  saveCardSession('doudizhu', 1, 1, session(hand.initial))
  assert.equal(readCardSession('doudizhu', 1, 1), undefined)
  other.selected = [other.state.hands[0][0].id]
  saveCardSession('doudizhu', 2, 2, other)
  assert.deepEqual(readCardSession('doudizhu', 2, 2)?.selected, other.selected)
  while (other.state.phase !== 'finished') advance(other, doudizhu.bot(other.state))
  saveCardSession('doudizhu', 2, 3, other)
  assert.ok(readCardSession('doudizhu', 2, 2))
  saveCardSession('doudizhu', 2, 2, other)
  assert.equal(readCardSession('doudizhu', 2, 2), undefined)
  assert.ok(readCardSession('doudizhu'))
})

test('a failed Tractor throw restores the challenged label and the reduced lead without losing unplayed cards', () => {
  const diamonds = makeDeck(2).filter(card => card.suit === 'D')
  const pair = (rank: number) => diamonds.filter(card => card.rank === rank)
  const initial: TractorState = {
    ...tractor.stage(41, 1), phase: 'play', turn: 0, trump: 'S', level: 7,
    hands: [[pair(14)[0], ...pair(11)], pair(12), pair(3), pair(4)],
  }
  const hand = session(initial)
  advance(hand, tractor.act(initial, 'play', initial.hands[0].map(c => c.id))!)
  saveCardSession('tractor', undefined, undefined, hand)
  const restored = readCardSession<TractorState>('tractor')!
  assert.deepEqual(restored, hand)
  assert.equal(restored.state.target, restored.state.trick[0])
  assert.equal(restored.state.hands[0][0], restored.initial.hands[0][0])
})

test('manual groups keep their numbers, lose spent cards and cannot reuse cards across rows', () => {
  const hand = session(shuangkou.stage(49, 15))
  const [a, b, c, d, e, f] = hand.state.hands[0].map(card => card.id)
  hand.groups = [{ number: 4, ids: [a, b, c] }, { number: 7, ids: [c, d, e, e] },
    { number: 4, ids: [f, d] }, { number: 8, ids: [f, hand.state.hands[1][0].id] }]
  saveCardSession('shuangkou', 49, 15, hand)
  assert.deepEqual(readCardSession('shuangkou', 49, 15)?.groups, [{ number: 4, ids: [a, b, c] }, { number: 7, ids: [d, e] }])
  advance(hand, shuangkou.act(hand.state, 'play', [b])!)
  saveCardSession('shuangkou', 49, 15, hand)
  assert.deepEqual(readCardSession('shuangkou', 49, 15)?.groups, [{ number: 4, ids: [a, c] }, { number: 7, ids: [d, e] }])
})

test('a declared Guan Dan straight flush survives a replay when the wild can also make an ordinary straight', () => {
  const deck = makeDeck(2)
  const run = deck.filter(c => c.id < 54 && ((c.suit === 'S' && c.rank < 7) || (c.suit === 'H' && c.rank === 7)))
  const hand = session({ ...guandan.stage(1, 1), level: 7, hands: [[...run, deck[30]], [deck[31]], [deck[32]], [deck[33]]] })
  const ids = run.map(c => c.id)
  assert.ok(guandan.moves!(hand.state, ids).length > 1)
  advance(hand, guandan.act(hand.state, 'play-flush-7-5', ids)!)
  saveCardSession('guandan', undefined, undefined, hand)
  assert.deepEqual(readCardSession('guandan'), hand)
})

test('unreadable storage, invalid selections, missing cards and altered scores are ignored', () => {
  const hand = session(bigTwo.stage(3, 2))
  hand.selected = [hand.state.hands[1][0].id]
  saveCardSession('big-two', 3, 2, hand)
  assert.equal(readCardSession('big-two', 3, 2), undefined)
  hand.selected = [hand.state.hands[0][0].id]
  saveCardSession('big-two', 3, 2, hand)
  const [[key, text]] = values
  for (const value of ['{', '{}', text.replace(/@\d+/, '@345'), text.replace('"scores":[0', '"scores":[1')]) {
    values.set(key, value)
    assert.equal(readCardSession('big-two', 3, 2), undefined)
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Unavailable') } })
  try {
    assert.doesNotThrow(() => saveCardSession('big-two', 3, 2, hand))
    assert.equal(readCardSession('big-two', 3, 2), undefined)
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { value: store, configurable: true })
  }
})
