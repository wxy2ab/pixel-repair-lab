import assert from 'node:assert/strict'
import test from 'node:test'
import guandan, { dealGuandan, guanBeats, guanInterpret, type GuanPlay, type GuandanState } from '../src/web/minigames/cards/guandan'
import type { Card, Suit } from '../src/web/minigames/cards/table'

let nextId = 1000
function cards(list: string): Card[] {
  if (!list) return []
  return list.split(' ').map(s => {
    const pip = s.slice(1), ranks: Record<string, number> = { A: 14, K: 13, Q: 12, J: 11, '2': 15, L: 16, H: 17 }
    return { id: nextId++, rank: ranks[pip] ?? Number(pip), suit: s[0] as Suit }
  })
}
function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}
const ids = (cards: Card[]) => cards.map(c => c.id)
const base = () => dealGuandan(undefined, seeded(415))
const shape = (list: string, kind: GuanPlay['kind'], rank?: number) =>
  guanInterpret(cards(list), 2).find(p => p.kind === kind && (rank === undefined || rank === p.rank))
function playState(...hands: string[]): GuandanState {
  return { ...base(), hands: hands.map(cards), turn: 0 }
}

test('Guandan validates all ordinary patterns, natural sequence ranks and low/high aces', () => {
  assert.ok(shape('S2', 'single', 2))
  assert.ok(shape('JL JL', 'pair', 16))
  assert.deepEqual(guanInterpret(cards('JH JL'), 2), [])
  assert.ok(shape('SA DA CA', 'triple', 14))
  assert.ok(shape('S7 D7 C7 JH JH', 'house', 7))
  assert.ok(shape('SA D2 C3 H4 S5', 'straight', 5))
  assert.ok(shape('H10 HJ HQ HK HA', 'flush', 14))
  assert.ok(!shape('SK DA C2 H3 S4', 'straight'))
  assert.ok(shape('SA DA S2 C2 S3 C3', 'tube', 3))
  assert.ok(shape('SK CK HK SA CA HA', 'plate', 14))
  assert.ok(shape('SA CA HA S2 C2 D2', 'plate', 2))
  assert.equal(guanBeats(shape('S2', 'single')!, shape('SA', 'single')!, 2), true)
  assert.equal(guanBeats(shape('S2', 'single')!, shape('JL', 'single')!, 2), false)
  assert.equal(guanBeats(shape('SA DA C2 D2 S3 H3', 'tube')!, shape('C3 D3 H4 C4 D5 C5', 'tube')!, 2), false)
})

test('Guandan wilds support declared interpretations, never replace a joker, and cannot legitimize foreign or repeated IDs', () => {
  assert.deepEqual(guanInterpret(cards('H2'), 2), [{ kind: 'single', rank: 2, count: 1 }])
  assert.deepEqual(guanInterpret(cards('H2 H2'), 2), [{ kind: 'pair', rank: 2, count: 2 }])
  assert.deepEqual(guanInterpret(cards('H2 JL'), 2), [])
  const state = playState('S4 C4 S5 C5 H2', 'DA', 'SK', 'C2')
  const all = ids(state.hands[0]), choices = guandan.moves!(state, all)
  assert.ok(choices.some(c => c.id === 'play-house-4-5') && choices.some(c => c.id === 'play-house-5-5'))
  assert.equal(guandan.act(state, 'play-house-4-5', all)!.topPlay!.rank, 4)
  assert.equal(guandan.act(state, 'play-house-5-5', all)!.topPlay!.rank, 5)
  assert.equal(guandan.act(state, 'play', [all[0], all[0]]), undefined)
  assert.equal(guandan.act(state, 'play', [state.hands[1][0].id]), undefined)
  assert.equal(guandan.act(state, 'play-house-8-5', all), undefined)
  const wildRun = guanInterpret(cards('S3 S4 S5 S6 H2'), 2)
  assert.deepEqual(wildRun.filter(p => p.kind === 'flush').map(p => p.rank), [6, 7])
  assert.ok(!guanInterpret(cards('S3 D4 S5 S6 H2'), 2).some(p => p.kind === 'flush'))
})

test('Guandan honors every bomb tier, the ten-card bomb, and four actual jokers', () => {
  const ladder = [
    shape('SA DA HA', 'triple'), shape('S6 D6 C6 H6', 'bomb'), shape('S5 D5 C5 H5 S5', 'bomb'),
    shape('C3 C4 C5 C6 C7', 'flush'), shape('S3 D3 C3 H3 S3 D3', 'bomb'),
    shape('S9 D9 C9 H9 S9 D9 C9 H9 H2 H2', 'bomb'), shape('JL JH JL JH', 'jokers'),
  ]
  for (let i = 1; i < ladder.length; i++) {
    assert.ok(ladder[i] && ladder[i-1])
    assert.equal(guanBeats(ladder[i]!, ladder[i-1]!, 2), true)
    assert.equal(guanBeats(ladder[i-1]!, ladder[i]!, 2), false)
  }
  assert.ok(!shape('JL JH H2 H2', 'jokers'))
  assert.equal(guanBeats(shape('S3 C3', 'pair')!, shape('S2', 'single')!, 2), false)
})

test('passing rotates live seats, permits re-entry, and an out player hands an uncontested lead to their partner', () => {
  const first = playState('S3', 'S5 C7', 'H6 D8', 'D4 S7')
  assert.equal(guandan.act(first, 'pass', []), undefined)
  const played = guandan.act(first, 'play', ids(first.hands[0]))!
  assert.equal(played.turn, 1)
  assert.deepEqual(played.order, [0])
  let round = played
  for (let i = 0; i < 3; i++) round = guandan.act(round, 'pass', [])!
  assert.equal(round.turn, 2)
  assert.equal(round.target, null)
  assert.match(round.message.zh, /接风/)
  let reentry = guandan.act(played, 'pass', [])!
  reentry = guandan.act(reentry, 'play', [first.hands[2][0].id])!
  reentry = guandan.act(reentry, 'pass', [])!
  assert.equal(reentry.turn, 1)
  assert.equal(guandan.act(reentry, 'play', [first.hands[1][0].id]), undefined)
  assert.ok(guandan.act(reentry, 'play', [first.hands[1][1].id]))
  assert.equal(first.hands[0].length, 1)
})

test('finish order raises 1/2/3 levels, requires playing ace, and first plus last cannot pass aces', () => {
  const end = (order: number[], turn: number, level: number, banker = 0) => {
    const state = playState('S5', 'S6', 'S7', 'S8')
    state.order = order
    for (const out of order) state.hands[out] = []
    Object.assign(state, { turn, level, banker, scores: [level, 2, level, 2] })
    return guandan.act(state, 'play', ids(state.hands[turn]))!
  }
  const double = end([0], 2, 2)
  assert.equal(double.phase, 'finished')
  assert.deepEqual(double.scores, [5, 2, 5, 2])
  assert.equal(double.badges![1]!.zh, '双下')
  assert.equal(end([0, 1], 2, 2).scores[0], 4)
  assert.equal(end([0, 1], 3, 2).scores[0], 3)
  assert.equal(end([0], 2, 13).champion, undefined)
  assert.equal(end([0, 1], 2, 14).champion, 0)
  assert.equal(end([0, 1], 3, 14).champion, undefined)
  assert.equal(end([0], 2, 14, 1).champion, undefined)
})

test('double tribute ranks both gifts, returns eligible cards to their givers and immutable steps preserve all IDs', () => {
  const prev: GuandanState = { ...base(), phase: 'finished', order: [0, 2, 1, 3], scores: [5, 2, 5, 2] }
  const state = dealGuandan(prev, seeded(0))
  assert.equal(state.phase, 'exchange')
  state.hands = ['SA D4', 'H5 DQ S7', 'D8 DK', 'JL D9'].map(cards)
  const held = ids(state.hands.flat()).sort((a, b) => a - b)
  const act = (s: GuandanState, action: string, index: number) => guandan.act(s, action, [s.hands[s.turn][index].id])
  assert.equal(state.turn, 1)
  assert.equal(act(state, 'tribute', 0), undefined)
  assert.equal(act(state, 'tribute', 2), undefined)
  const gift1 = act(state, 'tribute', 1)!
  const gift2 = act(gift1, 'tribute', 0)!
  assert.equal(gift2.turn, 0)
  assert.equal(gift2.hands[0].at(-1)!.rank, 16)
  assert.equal(gift2.hands[2].at(-1)!.rank, 12)
  assert.equal(act(gift2, 'return', 0), undefined)
  const return1 = act(gift2, 'return', 1)!
  const return2 = act(return1, 'return', 0)!
  assert.equal(return2.phase, 'play')
  assert.equal(return2.turn, 3)
  assert.equal(return2.hands[1].at(-1)!.rank, 8)
  assert.equal(return2.hands[3].at(-1)!.rank, 4)
  assert.deepEqual(ids(return2.hands.flat()).sort((a, b) => a - b), held)
  assert.deepEqual(state.hands.map(h => h.length), [2, 3, 2, 2])
  // Identical tributes go to first place in table order. A hand with no low card returns its lowest.
  state.hands = ['DA DK', 'JL D3', 'C6 C7', 'JL D9'].map(cards)
  const tied = act(act(state, 'tribute', 0)!, 'tribute', 0)!
  assert.equal(tied.hands[0].at(-1)!.id, state.hands[1][0].id)
  assert.equal(act(tied, 'return', 0), undefined)
  assert.equal(act(act(tied, 'return', 1)!, 'return', 0)!.turn, 1)
})

test('single and double anti-tribute apply only to the liable seats and restore first place to lead', () => {
  for (const order of [[0, 1, 2, 3], [0, 2, 1, 3]]) {
    const prev: GuandanState = { ...base(), phase: 'finished', order, scores: [4, 2, 4, 2] }
    const seen = new Set<string>()
    for (let seed = 0; seed < 300 && seen.size < 2; seed++) {
      const next = dealGuandan(prev, seeded(seed))
      const liable = order[1] === 2 ? [1, 3] : [3]
      const immune = liable.flatMap(s => next.hands[s]).filter(c => c.rank === 17).length === 2
      assert.equal(next.phase, immune ? 'play' : 'exchange')
      if (immune) { assert.equal(next.turn, 0); assert.equal(next.exposed?.length, 2) }
      seen.add(next.phase)
    }
    assert.equal(seen.size, 2)
  }
})

test('deterministic four-seat play completes an entire match, including exchange, and starts a fresh match after aces', () => {
  const random = seeded(52)
  let s = dealGuandan(undefined, random), turns = 0, tributeHands = 0
  for (let round = 1; round <= 35; round++) {
    assert.deepEqual(s.hands.map(h => h.length), [27, 27, 27, 27])
    assert.equal(new Set(ids(s.hands.flat())).size, 108)
    assert.equal(s.round, round)
    if (s.phase === 'exchange') tributeHands++
    let actions = 0
    while (s.phase !== 'finished') {
      const hint = guandan.hint(s)
      const suggestedAction = s.phase === 'exchange' ? guandan.actions(s)[0].id : hint.length ? 'play' : 'pass'
      assert.ok(guandan.act(s, suggestedAction, hint))
      const next = guandan.bot(s)
      assert.notEqual(next, s)
      s = next
      assert.ok(++actions < 440, 'all four seats progress')
    }
    turns += actions
    if (s.champion !== undefined) break
    s = dealGuandan(s, random)
  }
  assert.ok(turns > 200 && tributeHands > 0)
  assert.notEqual(s.champion, undefined)
  const restart = dealGuandan(s, random)
  assert.equal(restart.round, 1)
  assert.deepEqual(restart.scores, [2, 2, 2, 2])
})
