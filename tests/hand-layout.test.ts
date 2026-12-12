import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import bigTwo, { bigTwoPattern } from '../src/web/minigames/cards/bigTwo'
import doudizhu, { landlordPattern } from '../src/web/minigames/cards/doudizhu'
import guandan, { guanInterpret, type GuandanState } from '../src/web/minigames/cards/guandan'
import { layoutHand, layoutModes, layoutNames, type LayoutGame } from '../src/web/minigames/cards/handLayout'
import shuangkou, { shuangkouPattern } from '../src/web/minigames/cards/shuangkou'
import tractor, { tractorShape, tractorTrump, type TractorState } from '../src/web/minigames/cards/tractor'
import { makeDeck, type Card, type Suit } from '../src/web/minigames/cards/table'

const deck = makeDeck(2)
const cards = (rank: number, n = 1, suit?: Suit) => deck.filter(c => c.rank === rank && (!suit || c.suit === suit)).slice(0, n)
const row = (...ranks: number[]) => ranks.flatMap(rank => cards(rank))
const engines = { doudizhu, guandan, shuangkou, 'big-two': bigTwo, tractor }
function hand(game: LayoutGame, cards: Card[]) {
  return { ...engines[game].stage(41, 97), level: 7, trump: 'S' as const, hands: [cards] }
}

test('every arrangement of the 250 published hands keeps the same physical cards and only groups valid leads', () => {
  for (const game of Object.keys(engines) as LayoutGame[]) {
    const modes = layoutModes(game)
    assert.equal(modes[0], game === 'tractor' ? 'trump' : 'smart')
    assert.equal(new Set(modes).size, modes.length)
    for (let n = 1; n <= 50; n++) {
      const file = new URL('../levels/minigames/' + game + '/' + String(n).padStart(2, '0') + '.json', import.meta.url)
      const state = engines[game].stage(n, JSON.parse(readFileSync(file, 'utf8')).seed)
      const original = [...state.hands[0]]
      for (const mode of [...modes, 'rank', 'suit'] as const) {
        assert.ok(layoutNames[mode].zh && layoutNames[mode].en)
        const layout = layoutHand(game, state, mode)
        assert.deepEqual(state.hands[0], original)
        assert.equal(layout.cards.length, original.length)
        assert.equal(new Set(layout.cards.map(c => c.id)).size, original.length)
        assert.ok(layout.cards.every(c => original.includes(c)))
        const reversed = layoutHand(game, { ...state, hands: [[...original].reverse()] }, mode)
        assert.deepEqual(reversed, layout)
        let from = 0
        for (const group of layout.groups) {
          assert.ok(group.label.zh && group.label.en)
          const play = layout.cards.slice(from, from + group.ids.length)
          from += group.ids.length
          assert.deepEqual(play.map(c => c.id), group.ids)
          assert.ok(play.length >= 2)
          const legal = game === 'doudizhu' ? landlordPattern(play.map(c => c.rank))
            : game === 'guandan' ? guanInterpret(play, (state as GuandanState).level).length
            : game === 'shuangkou' ? shuangkouPattern(play)
            : game === 'big-two' ? bigTwoPattern(play)
            : ['pair', 'tractor'].includes(tractorShape(state as TractorState, play)?.kind ?? '')
          assert.ok(legal, [game, n, mode, group.label.en].join(' '))
        }
      }
    }
  }
})

test('climbing games protect whole bombs, rocket and four jokers even when looking for runs', () => {
  for (const game of ['doudizhu', 'shuangkou', 'guandan'] as const) {
    const copies = game === 'doudizhu' ? 1 : 2
    const bomb = cards(6, 4 * copies), jokers = [...cards(16, copies), ...cards(17, copies)]
    const s = hand(game, [...bomb, ...jokers, ...row(3, 4, 5, 7, 8)])
    for (const mode of layoutModes(game)) {
      const { groups } = layoutHand(game, s, mode)
      for (const intact of [bomb, jokers]) assert.ok(groups.some(g => g.ids.length === intact.length && intact.every(c => g.ids.includes(c.id))))
    }
  }
  const s = hand('doudizhu', [...cards(3, 2), ...cards(4, 2), ...cards(5, 2), ...row(6, 7, 8, 9, 10), ...cards(12, 3), ...cards(14, 2)])
  assert.deepEqual(layoutHand('doudizhu', s, 'smart').groups.map(g => g.ids.length), [6, 5, 3, 2])
  const trios = hand('doudizhu', [...cards(5, 3), ...cards(6, 3)])
  assert.equal(layoutHand('doudizhu', trios, 'triples').groups[0].ids.length, 6)
  assert.equal(layoutHand('shuangkou', trios, 'triples').groups.length, 2)
})

test('a low ace is adjacent to two only in the tables that allow it, without wrapping K through A', () => {
  for (const game of ['doudizhu', 'shuangkou', 'guandan', 'big-two'] as const) {
    const s = hand(game, row(3, 5, 4, 15, 14))
    const layout = layoutHand(game, s, 'straight')
    if (game === 'guandan' || game === 'big-two') assert.deepEqual(layout.cards.map(c => c.rank), [5, 4, 3, 15, 14])
    else assert.equal(layout.groups.length, 0)
    assert.equal(layoutHand(game, hand(game, row(13, 14, 15, 3, 4)), 'straight').groups.length, 0)
    assert.deepEqual(layoutHand(game, hand(game, row(10, 11, 12, 13, 14)), 'straight').cards.map(c => c.rank), [14, 13, 12, 11, 10])
  }
})

test('Guan Dan spends a wild once at the missing rank, never as a joker', () => {
  const heart = cards(7, 1, 'H')
  const s = hand('guandan', [...heart, ...row(3, 4, 6, 7, 16)])
  const flush = layoutHand('guandan', s, 'flush')
  assert.equal(flush.groups[0].ids.length, 5)
  assert.equal(flush.cards[2], heart[0])
  assert.equal(layoutHand('guandan', hand('guandan', [...heart, ...cards(17)]), 'pairs').groups.length, 0)
  const bomb = hand('guandan', [...cards(4, 3), ...heart])
  assert.equal(layoutHand('guandan', bomb, 'bombs').groups[0].ids.length, 4)
  const steel = hand('guandan', [...cards(5, 3), ...cards(6, 2), ...heart])
  assert.equal(layoutHand('guandan', steel, 'triples').groups[0].ids.length, 6)
})

test('Big Two distinguishes flushes from straights and attaches a fifth card to quads', () => {
  const flush = hand('big-two', row(4, 6, 8, 10, 12))
  assert.equal(layoutHand('big-two', flush, 'flush').groups[0].label.zh, '同花')
  assert.equal(layoutHand('big-two', flush, 'straight').groups.length, 0)
  const s = hand('big-two', [...cards(9, 4), ...cards(14)])
  assert.equal(layoutHand('big-two', s, 'smart').groups[0].ids.length, 5)
})

test('Tractor sorts trumps first, skips the level in side suits and separates equal off-suit levels', () => {
  const s = hand('tractor', [...cards(6, 2, 'D'), ...cards(8, 2, 'D'), ...cards(7, 2, 'H'), ...cards(7, 2, 'C'), ...cards(4, 1, 'S')])
  const layout = layoutHand('tractor', s, 'trump')
  assert.ok(layout.cards.slice(0, 5).every(c => tractorTrump(s, c)))
  const groups = layoutHand('tractor', s, 'tractor').groups
  assert.deepEqual(groups.map(g => g.ids.length), [4, 2, 2])
  assert.equal(layoutHand('tractor', s, 'pairs').groups.length, 4)
})
