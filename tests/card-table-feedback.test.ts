import assert from 'node:assert/strict'
import test from 'node:test'
import shuangkou from '../src/web/minigames/cards/shuangkou'
import tractor, { type TractorState } from '../src/web/minigames/cards/tractor'
import { makeDeck, previewPlay } from '../src/web/minigames/cards/table'

test('Shuang Kou judges each hand independently of the score carried into it', () => {
  const table = { ...shuangkou.stage(1, 1), phase: 'finished' as const, scores: [8, -8, 8, -8] }
  assert.equal(shuangkou.won({ ...table, result: 'tie', order: [0, 1, 3, 2] }), false)
  assert.equal(shuangkou.won({ ...table, result: 'single', order: [1, 2, 3, 0] }), false)
  assert.equal(shuangkou.won({ ...table, result: 'double', order: [2, 0], scores: [-4, 4, -4, 4] }), true)
})

test('a Tractor throw is previewed without revealing a potential challenge from concealed cards', () => {
  const diamonds = makeDeck(2).filter(card => card.suit === 'D')
  const pair = (rank: number) => diamonds.filter(card => card.rank === rank)
  const lead = [pair(14)[0], ...pair(11)]
  const ids = lead.map(card => card.id)
  const table: TractorState = {
    ...tractor.stage(41, 1), phase: 'play', turn: 0, trump: 'S', level: 7,
    hands: [lead, pair(12), pair(3), pair(4)],
  }
  const unopposed = { ...table, hands: [lead, pair(6), ...table.hands.slice(2)] }
  const preview = previewPlay(tractor, table, ids)
  assert.equal(preview?.label.zh, '甩牌')
  assert.deepEqual(preview, previewPlay(tractor, unopposed, ids))
  assert.equal(tractor.act(table, 'play', ids)?.trick[0].cards.length, 2)
  assert.equal(tractor.act(unopposed, 'play', ids)?.trick[0].cards.length, 3)
})

test('Tractor follow guide distinguishes void, ruff, forced suit, level and point cards', () => {
  const deck = makeDeck(2)
  const diamonds = deck.filter(c => c.suit === 'D')
  const lead = { cards: diamonds.filter(c => c.rank === 10), seat: 3, label: { zh: '对子', en: 'Pair' } }
  const table: TractorState = { ...tractor.stage(41, 1), phase: 'play', turn: 0, trump: 'S', level: 7,
    target: lead, trick: [lead] }
  const follow = (hand: typeof deck) => tractor.handGuide!({ ...table, hands: [hand] }, [])!
  const trump = diamonds.filter(c => c.rank === 7)
  const plain = diamonds.filter(c => c.rank === 9)
  assert.match(follow(trump).message!.zh, /同型主牌毙.*左家暂大.*20 分/)
  assert.doesNotMatch(follow([trump[0], deck.find(c => c.suit === 'S' && c.rank === 7)!]).message!.zh, /毙/)
  assert.deepEqual(follow([...plain, ...trump]).unavailable, trump.map(c => c.id))
  assert.deepEqual(follow([plain[0], ...trump]).required, [plain[0].id])
  assert.match(tractor.handGuide!({ ...table, phase: 'exchange' }, [...lead.cards, ...trump])!.message!.zh, /底分 20 · 主牌 2 张/)
})
