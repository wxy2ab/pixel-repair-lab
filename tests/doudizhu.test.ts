import assert from 'node:assert/strict'
import test from 'node:test'
import engine, { beatsLandlordPattern, landlordPattern, type DoudizhuState } from '../src/web/minigames/cards/doudizhu'
import { makeDeck, shuffled } from '../src/web/minigames/cards/table'

const pattern = (ranks: number[]) => {
  const result = landlordPattern(ranks)
  assert.ok(result, 'expected legal cards: ' + ranks.join(','))
  return result
}
const move = (state: DoudizhuState, action: string, ids: number[] = []) => {
  const result = engine.act(state, action, ids)
  assert.ok(result, 'expected legal action: ' + action)
  return result
}
function fixture(ranks: number[][], highBid = 2): DoudizhuState {
  const deck = makeDeck(1)
  const hands = ranks.map(hand => hand.map(rank => {
    const i = deck.findIndex(card => card.rank === rank)
    assert.notEqual(i, -1)
    return deck.splice(i, 1)[0]
  }))
  return { ...engine.start(), turn: 0, phase: 'play', landlord: 0, bidder: 0, highBid, hands }
}

test('the auction hides three kitty cards, permits raises only, and settles a 3 immediately or the highest bid after three seats', () => {
  const state = engine.start()
  const first = state.turn, second = (first + 1) % 3
  assert.deepEqual(state.hands.map(hand => hand.length), [17, 17, 17])
  assert.equal(new Set([...state.hands.flat(), ...state.bottom].map(c => c.id)).size, 54)
  assert.equal(state.exposed?.length, 0)
  assert.deepEqual(engine.actions(state).map(a => a.id), ['bid-0','bid-1','bid-2','bid-3'])
  const raised = move(move(state, 'bid-1'), 'bid-2')
  assert.equal(engine.act(raised, 'bid-2', []), undefined)
  assert.equal(engine.act(raised, 'play', []), undefined)
  const play = move(raised, 'bid-0')
  assert.equal(play.turn, second)
  assert.equal(play.highBid, 2)
  assert.equal(play.landlord, second)
  assert.equal(play.hands[second].length, 20)
  assert.equal(play.badges?.[first]?.en, 'Farmer')
  assert.deepEqual(play.exposed, state.bottom)
  assert.ok(state.bottom.every(c => play.hands[second].some(x => c.id === x.id)))
  const immediate = move(state, 'bid-3')
  assert.equal(immediate.landlord, first)
  assert.equal(immediate.phase, 'play')
  assert.equal(engine.act(immediate, 'bid-0', []), undefined)
  const redeal = move(move(move(state, 'bid-0'), 'bid-0'), 'bid-0')
  assert.equal(redeal.firstBidder, second)
  assert.equal(redeal.round, state.round)
  assert.deepEqual(redeal.scores, state.scores)
  assert.deepEqual([redeal.bidsMade, redeal.highBid, redeal.exposed?.length], [0, 0, 0])
  assert.equal(redeal.phase, 'bid')
  assert.deepEqual(state.hands.map(hand => hand.length), [17, 17, 17])
})

test('recognizes singles, pairs, triples, attachments, equal-rank runs, bombs and the rocket', () => {
  const cases = [
    [[17], 'single', 17], [[15,15], 'pair', 15], [[4,4,4], 'triple', 4],
    [[15,5,5,5], 'tripleSingle', 5], [[15,5,15,5,5], 'triplePair', 5],
    [[14,11,12,10,13], 'straight', 14], [[7,7,8,8,9,9], 'pairRun', 9],
    [[3,3,3,4,4,4], 'plane', 4], [[3,3,3,4,4,4,8,8], 'planeSingles', 4],
    [[3,3,3,4,4,4,7,7,15,15], 'planePairs', 4], [[6,6,6,6,8,9], 'quadSingles', 6],
    [[6,6,6,6,8,8,9,9], 'quadPairs', 6], [[3,3,3,3], 'bomb', 3], [[17,16], 'rocket', 17],
  ] as const
  for (const [ranks, kind, rank] of cases) assert.deepEqual(pattern([...ranks]), { kind, rank, length: ranks.length })
  for (const bad of [[], [16,16], [11,12,13,14,15], [13,13,14,14,15,15], [14,14,14,15,15,15],
    [3,3,3,4,4,4,5,5,5,5], [3,3,3,4,4,4,16,17], [4,4,4,4,7,7], [4,4,4,4,16,17]]) {
    assert.equal(landlordPattern(bad), undefined, bad.join(','))
  }
  const tripleA = pattern([8,8,8,3]), tripleB = pattern([7,7,7,17])
  assert.ok(beatsLandlordPattern(tripleA, tripleB))
  assert.ok(!beatsLandlordPattern(tripleB, tripleA))
  assert.ok(!beatsLandlordPattern(pattern([4,5,6,7,8,9]), pattern([3,4,5,6,7])))
  assert.ok(!beatsLandlordPattern(pattern([13,13,13,13,3,4]), pattern([3,3,3,3])))
  assert.ok(beatsLandlordPattern(pattern([4,4,4,4]), pattern([3,3,3,3])))
  assert.ok(beatsLandlordPattern(pattern([3,3,3,3]), pattern([14,14,14,14,5,7])))
  assert.ok(beatsLandlordPattern(pattern([16,17]), pattern([15,15,15,15])))
  assert.ok(!beatsLandlordPattern(pattern([16,17]), pattern([16,17])))
})

test('trick ownership resets after two passes; foreign, repeated and non-beating cards are rejected', () => {
  const initial = fixture([[3,4], [7,8], [9,10]])
  const [three] = initial.hands[0]
  assert.equal(engine.act(initial, 'pass', []), undefined)
  assert.equal(engine.act(initial, 'play', [three.id,three.id]), undefined)
  assert.equal(engine.act(initial, 'play', [initial.hands[1][0].id]), undefined)
  const first = move(initial,'play',[three.id])
  const higher = move(move(first,'pass'),'play',[initial.hands[2][0].id])
  assert.equal(engine.act(higher, 'play', [initial.hands[0][1].id]), undefined)
  const reset = move(move(higher,'pass'),'pass')
  assert.equal(reset.turn, 2)
  assert.equal(reset.target, null)
  assert.equal(engine.act(reset, 'pass', []), undefined)
  assert.equal(initial.hands[0].length, 2)
})

test('bomb, rocket, spring and anti-spring settle both sides and carry scores into the next deal', () => {
  let s = fixture([[4,4,4,4,16,17], [5,6], [7,8]], 3)
  s = move(s, 'play', s.hands[0].filter(c => c.rank === 4).map(c => c.id))
  assert.equal(s.multiplier, 2)
  s = move(move(s,'pass'),'pass')
  s = move(s,'play',s.hands[0].map(c => c.id))
  assert.equal(s.phase, 'finished')
  assert.equal(s.spring, 'spring')
  assert.equal(s.multiplier, 8)
  assert.deepEqual(s.roundDelta, [48,-24,-24])
  assert.deepEqual(engine.start(s).scores, s.scores)
  assert.equal(engine.start(s).round, s.round + 1)
  let farmers = fixture([[3,4], [5], [6,7]])
  farmers = move(farmers,'play',[farmers.hands[0][0].id])
  farmers = move(farmers,'play',[farmers.hands[1][0].id])
  assert.equal(farmers.spring, 'antiSpring')
  assert.deepEqual(farmers.roundDelta, [-8,4,4])
  let ordinary = fixture([[15,3], [4,4], [5,5]])
  ordinary = move(ordinary,'play',[ordinary.hands[0][1].id])
  ordinary = move(ordinary,'play',[ordinary.hands[1][0].id])
  ordinary = move(ordinary,'pass')
  ordinary = move(ordinary,'play',[ordinary.hands[0][0].id])
  assert.equal(ordinary.spring, null)
  assert.deepEqual(ordinary.roundDelta, [4,-2,-2])
})

test('hints find an airplane with wings over another airplane, and a finishing farmer can overtake a partner', () => {
  const s = fixture([[3,3,3,4,4,4,8,9,13], [5,5,5,6,6,6,10,10,12], [11,14]])
  const lead = move(s, 'play', s.hands[0].slice(0,8).map(c => c.id))
  const ids = engine.hint(lead)
  const reply = move(lead,'play',ids)
  assert.equal(reply.target?.label.en, 'Airplane with singles')
  assert.equal(ids.length, 8)
  const alternate = fixture([[3,15], [4,7], [8]])
  const farmerLead = move(move(alternate, 'play', [alternate.hands[0][0].id]), 'play', [alternate.hands[1][0].id])
  assert.equal(engine.bot(farmerLead).phase, 'finished')
})

test('all three seats can complete seeded legal robot games with zero-sum scores and consistent hints', () => {
  for (let seed = 1; seed <= 18; seed++) {
    let randomState = seed
    const deck = shuffled(makeDeck(1), () => {
      randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0
      return randomState / 4294967296
    })
    let s = { ...engine.start(), hands: [deck.slice(0,17),deck.slice(17,34),deck.slice(34,51)], bottom: deck.slice(51), turn: 0, firstBidder: 0 }
    for (let tick = 0; s.phase !== 'finished' && tick < 250; tick++) {
      const before = structuredClone(s)
      if (s.phase === 'play') {
        const ids = engine.hint(s)
        assert.ok(engine.act(s, ids.length ? 'play' : 'pass', ids))
      }
      const next = engine.bot(s)
      assert.ok(next)
      assert.deepEqual(s, before)
      s = next
    }
    assert.equal(s.phase, 'finished', 'seed ' + seed)
    assert.equal(s.hands[s.order[0]].length, 0)
    assert.equal(s.scores.reduce((sum, n) => sum + n), 0)
  }
})
