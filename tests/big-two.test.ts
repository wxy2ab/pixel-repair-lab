import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { beatsBigTwo, bigTwo, bigTwoPattern, type BigTwoState } from '../src/web/minigames/cards/bigTwo'
import { makeDeck, type Suit } from '../src/web/minigames/cards/table'

const deck = makeDeck(1)
function card(rank: number, suit: Suit) { return deck.find(c => c.rank === rank && c.suit === suit)! }
const ranks = (rank: number) => deck.filter(c => c.rank === rank)
function pattern(...faces: [number, Suit][]) {
  const result = bigTwoPattern(faces.map(([rank, suit]) => card(rank, suit)))
  assert.ok(result)
  return result
}

test('Big Two ranks five-card plays, aces and twos in straights, and tied ranks by suit', () => {
  const low = pattern([14,'S'],[15,'D'],[3,'D'],[4,'C'],[5,'H'])
  const six = pattern([15,'D'],[3,'S'],[4,'C'],[5,'H'],[6,'D'])
  const top = pattern([10,'D'],[11,'C'],[12,'S'],[13,'H'],[14,'S'])
  const flush = pattern([3,'D'],[5,'D'],[7,'D'],[9,'D'],[11,'D'])
  const house = pattern([3,'C'],[3,'H'],[3,'D'],[6,'C'],[6,'H'])
  const quads = bigTwoPattern([...ranks(4), card(3,'C')])!
  const straightFlush = pattern([3,'D'],[4,'D'],[5,'D'],[6,'D'],[7,'D'])
  const hands = [low,six,top,flush,house,quads,straightFlush]
  for (let i=1; i<hands.length; i++) {
    assert.ok(beatsBigTwo(hands[i], hands[i-1]))
    assert.ok(!beatsBigTwo(hands[i-1], hands[i]))
  }
  assert.equal(bigTwoPattern([card(11,'D'),card(12,'C'),card(13,'S'),card(14,'H'),card(15,'S')]), undefined)
  assert.equal(bigTwoPattern(ranks(7)), undefined)
  assert.equal(bigTwoPattern([card(3,'D'),card(3,'D')]), undefined)
  assert.ok(beatsBigTwo(pattern([6,'S'],[6,'D']), pattern([6,'H'],[6,'C'])))
  assert.ok(beatsBigTwo(pattern([3,'H'],[5,'H'],[7,'H'],[9,'H'],[11,'H']), flush))
  assert.ok(!beatsBigTwo(quads, pattern([15,'S'])))
})

test('the opening needs 3♦, a player may rejoin after passing, and three consecutive passes clear the lead', () => {
  const hands = [[card(3,'D'),card(9,'D')], [card(6,'S'),card(13,'D')], [card(7,'H'),card(10,'S')], [card(5,'C'),card(8,'C')]]
  let state: BigTwoState = {...bigTwo.start(), hands, turn: 0}
  const play = (rank: number, suit: Suit) => bigTwo.act(state, 'play', [card(rank, suit).id])
  const pass = () => bigTwo.act(state, 'pass', [])
  assert.equal(pass(), undefined)
  assert.equal(play(9,'D'), undefined)
  assert.equal(play(6,'S'), undefined)
  assert.equal(bigTwo.act(state, 'play', [card(3,'D').id,card(3,'D').id]), undefined)
  state = play(3,'D')!
  state = pass()!
  state = play(7,'H')!
  state = pass()!
  state = pass()!
  state = play(13,'D')!
  for (let i=0; i<3; i++) state = pass()!
  assert.equal(state.turn, 1)
  assert.equal(state.target, null)
  state = play(6,'S')!
  assert.equal(state.phase, 'finished')
  assert.equal(state.order[0], 1)
  assert.deepEqual(state.scores, [-1,4,-1,-2])
  assert.equal(bigTwo.bot(state), state)
  const nextRound = bigTwo.start(state)
  assert.deepEqual(nextRound.scores,state.scores)
  assert.equal(nextRound.round,2)
  assert.deepEqual(nextRound.hands.map(h => h.length),[13,13,13,13])
  assert.equal(new Set(nextRound.hands.flat().map(c => c.id)).size,52)
  assert.ok(nextRound.hands[nextRound.turn].some(c => c.id === card(3,'D').id))
})

test('all fifty fixed deals have distinct hands and a legal winning replay covering every shape', () => {
  const openings = new Set<string>(), shapes = new Set<string>()
  for (let n=1; n<=50; n++) {
    const filename = '../levels/minigames/big-two/' + String(n).padStart(2,'0') + '.json'
    const level = JSON.parse(readFileSync(new URL(filename, import.meta.url),'utf8'))
    assert.equal(level.scenario, n)
    let state = bigTwo.stage(n,level.seed)
    assert.deepEqual(state,bigTwo.stage(n,level.seed))
    openings.add(JSON.stringify(state.hands))
    assert.ok(state.hands[state.turn].some(c => c.id === card(3,'D').id))
    for (let turn=0; turn<240 && state.phase==='play'; turn++) {
      const seat = state.turn
      if (seat === 0) {
        const selection = bigTwo.hint(state)
        const next = bigTwo.act(state, selection.length ? 'play' : 'pass', selection)
        assert.ok(next, 'suggestion is legal on level ' + n)
        if (next.target?.seat === 0) shapes.add(next.target.pattern.kind)
        state = next
      } else {
        const next = bigTwo.bot(state)
        assert.notEqual(next, state)
        state = next
      }
    }
    assert.ok(bigTwo.won(state), 'win at level ' + n)
  }
  assert.equal(openings.size,50)
  assert.equal(shapes.size,8)
})
