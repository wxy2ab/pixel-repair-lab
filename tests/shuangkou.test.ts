import assert from 'node:assert/strict'
import { test } from 'node:test'
import shuangkou, { beatsShuangkou, shuangkouPattern, type ShuangkouState } from '../src/web/minigames/cards/shuangkou'
import { makeDeck, shuffled, type Card } from '../src/web/minigames/cards/table'

function cards(...ranks: number[]): Card[] {
  return ranks.map((rank, id) => ({ rank, id, suit: rank > 15 ? 'J' : 'D' }))
}
function deal(ranks: number[][], turn = 0): ShuangkouState {
  let id = 0
  return { ...shuangkou.start(), hands: ranks.map(r => cards(...r).map(c => ({ ...c, id: id++ }))), turn }
}
function play(state: ShuangkouState, ids: number[]) {
  const next = shuangkou.act(state, 'play', ids)
  assert.ok(next)
  return next
}
function goOut(state: ShuangkouState) { return play(state, state.hands[state.turn].map(card => card.id)) }
function pass(state: ShuangkouState) {
  const next = shuangkou.act(state, 'pass', [])
  assert.ok(next)
  return next
}
test('fixed partners share a table with 108 distinct physical cards; jokers keep their ranks', () => {
  const state = shuangkou.start(), all = state.hands.flat()
  assert.deepEqual(state.hands.map(h => h.length), [27, 27, 27, 27])
  assert.equal(new Set(all.map(c => c.id)).size, 108)
  assert.equal(all.filter(c => c.rank === 17).length, 2)
  assert.equal(shuangkouPattern(cards(16, 17)), undefined)
  assert.equal(shuangkouPattern(cards(16, 16, 17)), undefined)
  assert.equal(shuangkouPattern(cards(16, 16))?.kind, 'pair')
  assert.equal(shuangkouPattern(cards(4, 4, 4, 7, 7)), undefined)
})
test('straights, pair runs and triple runs have their own minima, multiplicities and ace ceiling', () => {
  const pattern = (...ranks: number[]) => shuangkouPattern(cards(...ranks))
  assert.equal(pattern(10, 11, 12, 13, 14)?.kind, 'straight')
  assert.equal(pattern(3, 4, 5, 6), undefined)
  assert.equal(pattern(11, 12, 13, 14, 15), undefined)
  assert.equal(pattern(3, 3, 4, 4, 5, 5)?.kind, 'pairs')
  assert.equal(pattern(3, 3, 4, 4), undefined)
  assert.equal(pattern(3, 3, 5, 5, 6, 6), undefined)
  assert.equal(pattern(3, 3, 3, 4, 4, 4, 5, 5, 5)?.kind, 'triples')
  assert.equal(pattern(3, 3, 3, 4, 4, 4, 5, 5), undefined)
  assert.equal(beatsShuangkou(pattern(4, 5, 6, 7, 8)!, pattern(3, 4, 5, 6, 7)!), true)
  assert.equal(beatsShuangkou(pattern(4, 5, 6, 7, 8, 9)!, pattern(3, 4, 5, 6, 7)!), false)
  assert.equal(beatsShuangkou(pattern(4, 4, 5, 5, 6, 6)!, pattern(3, 4, 5, 6, 7, 8)!), false)
})
test('bombs compare by length then rank, and only the four-joker crown beats eight twos', () => {
  const bomb = (rank: number, n: number) => shuangkouPattern(cards(...Array(n).fill(rank)))!
  const small = bomb(4, 4), large = bomb(3, 5), twos = bomb(15, 8), crown = shuangkouPattern(cards(17, 16, 17, 16))!
  assert.ok(beatsShuangkou(small, shuangkouPattern(cards(17))!))
  assert.ok(beatsShuangkou(large, small))
  assert.ok(beatsShuangkou(bomb(5, 4), small))
  assert.ok(beatsShuangkou(crown, twos))
  assert.equal(beatsShuangkou(twos, crown), false)
  assert.equal(beatsShuangkou(crown, crown), false)
  assert.equal(beatsShuangkou(small, small), false)
})
test('an unbeatable last play passes the lead to the finished player’s partner after everyone passes', () => {
  const opening = deal([[4], [3], [3, 6], [3]])
  const led = goOut(opening)
  assert.equal(led.turn, 1); assert.deepEqual(led.order, [0])
  assert.equal(shuangkou.act(led, 'play', [led.hands[1][0].id]), undefined)
  const relay = pass(pass(pass(led)))
  assert.equal(relay.turn, 2); assert.equal(relay.target, null)
  assert.match(relay.message.zh, /接风/)
  assert.equal(shuangkou.act(relay, 'pass', []), undefined)
  const first = play(relay, [relay.hands[2][0].id])
  const again = pass(pass(first))
  assert.equal(again.turn, 2); assert.equal(again.target, null)
})
test('a fresh overcall invites earlier passers back and stops the previous team receiving the lead', () => {
  const opening = deal([[4, 8], [5, 10], [6, 7], [3, 9]])
  let s = play(opening, [opening.hands[0][0].id])
  s = pass(s)
  s = play(s, [s.hands[2][0].id])
  s = pass(pass(s))
  assert.equal(s.turn, 1)
  s = play(s, [s.hands[1][1].id])
  s = pass(pass(pass(s)))
  assert.equal(s.turn, 1); assert.equal(s.target, null)
  assert.equal(opening.hands[0].length, 2)
})
test('double, single and tied ranks settle and carry zero-sum points, with the correct new-round leader', () => {
  const first = goOut(deal([[3], [4], [5], [6]]))
  const double = goOut(pass(first))
  assert.equal(double.result, 'double'); assert.deepEqual(double.order, [0, 2])
  assert.deepEqual(double.scores, [4, -4, 4, -4])
  const second = goOut(first)
  const single = goOut(second)
  assert.equal(single.result, 'single'); assert.deepEqual(single.order, [0, 1, 2, 3])
  assert.deepEqual(single.scores, [2, -2, 2, -2])
  const tied = goOut(pass(second))
  assert.equal(tied.result, 'tie'); assert.deepEqual(tied.order, [0, 1, 3, 2])
  assert.deepEqual(tied.scores, [0, 0, 0, 0])
  const next = shuangkou.start(single)
  assert.equal(next.turn, 0); assert.equal(next.round, 2)
  assert.deepEqual(next.scores, single.scores); assert.deepEqual(next.order, [])
  assert.deepEqual(next.teamBonus, [1, 1])
  assert.deepEqual(shuangkou.start(double).scores, double.scores)
  assert.equal(shuangkou.act(tied, 'pass', []), undefined)
})
test('only the largest winning-side bomb bonus counts, including a crown', () => {
  let s = deal([[3, 3, 3, 3, 3], [4], [16, 16, 17, 17], [4]])
  s = goOut(s); assert.deepEqual(s.teamBonus, [2, 1])
  s = pass(s); s = goOut(s)
  assert.deepEqual(s.teamBonus, [5, 1])
  assert.deepEqual(s.scores, [20, -20, 20, -20])
  let loserBomb = deal([[3], [4, 4, 4, 4, 4, 4, 7], [5], [6]])
  loserBomb = goOut(loserBomb)
  loserBomb = play(loserBomb, loserBomb.hands[1].slice(0, 6).map(c => c.id))
  loserBomb = pass(pass(loserBomb)); loserBomb = goOut(loserBomb)
  loserBomb = pass(pass(loserBomb))
  loserBomb = goOut(loserBomb)
  assert.equal(loserBomb.result, 'tie'); assert.deepEqual(loserBomb.scores, [0, 0, 0, 0])
})
test('all hints use owned card IDs and complete many full deals without a stalled turn or mutation', () => {
  for (let seed = 1; seed <= 24; seed++) {
    let x = seed
    const deck = shuffled(makeDeck(2), () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 2 ** 32 })
    let s = shuangkou.start()
    s.hands = [0, 1, 2, 3].map(seat => deck.slice(seat * 27, seat * 27 + 27))
    s.turn = seed % 4
    for (let moves = 0; moves < 500 && s.phase === 'play'; moves++) {
      const ids = shuangkou.hint(s), before = s.hands.flat().length
      assert.ok(ids.every(id => s.hands[s.turn].some(card => card.id === id)))
      const expected = shuangkou.act(s, ids.length ? 'play' : 'pass', ids)
      assert.ok(expected)
      const next = shuangkou.bot(s)
      assert.deepEqual(next, expected)
      assert.equal(s.hands.flat().length, before)
      assert.equal(next.hands.flat().length, before - ids.length)
      s = next
    }
    assert.equal(s.phase, 'finished', 'stalled deal ' + seed)
    assert.equal(s.scores.reduce((a, b) => a + b, 0), 0)
  }
})
