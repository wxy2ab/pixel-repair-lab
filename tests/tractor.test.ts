import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import tractor, { followsTractor, tractorShape, tractorTrump, type TractorState } from '../src/web/minigames/cards/tractor'
import { makeDeck, type Card, type Suit } from '../src/web/minigames/cards/table'

const deck = makeDeck(2)
const pair = (suit: Suit, rank: number) => deck.filter(c => c.suit === suit && c.rank === rank)
const one = (suit: Suit, rank: number) => pair(suit,rank)[0]
const ids = (cards: Card[]) => cards.map(c => c.id)
const base = () => tractor.stage(41, 87712)
const contract = { level: 7, trump: 'S' } as const
function trick(hands: Card[][], attackPoints = 0): TractorState {
  return { ...base(), ...contract, phase: 'play', dealer: 0, turn: 0, hands, buried: [], attackPoints, scores: [7,5,7,5] }
}
function use(s: TractorState, action: string, cards: Card[] = []) {
  const next = tractor.act(s,action,ids(cards))
  assert.ok(next, action + ' must be legal')
  return next
}

test('declaration can be overcalled by an identical pair, then matching jokers; dealer buries exactly eight', () => {
  const s = { ...base(), level: 7, dealer: 0, turn: 0, freeDealer: true,
    hands: [[one('H',7)],pair('S',7),pair('J',16),pair('J',17)], kitty: deck.filter(c => c.suit === 'C').slice(0,8) }
  let state = use(s,'declare-H-7-1')
  assert.equal(tractor.act(state,'declare-S-7-1',[]), undefined)
  state = use(state,'declare-S-7-2')
  state = use(state,'declare-J-16-3')
  state = use(state,'declare-J-17-4')
  for (let i=0; i<3; i++) state = use(state,'decline')
  assert.equal(state.dealer,3)
  assert.equal(state.phase,'exchange')
  assert.equal(state.trump,null)
  assert.equal(state.exposed?.length,0)
  assert.equal(tractor.act(state,'bury',Array(8).fill(s.kitty[0].id)),undefined)
  state = use(state,'bury',s.kitty)
  assert.deepEqual(state.buried,s.kitty)
  assert.equal(state.turn,3)
  assert.equal(state.phase,'play')
  assert.equal(tractorTrump(state,one('H',7)),true)
  assert.equal(tractorTrump(state,one('H',8)),false)
})

test('effective suits skip the level rank, respect exact pairs and require a matching tractor when available', () => {
  const lead = [...pair('D',6), ...pair('D',8)]
  assert.equal(tractorShape(contract,lead)?.kind,'tractor')
  assert.equal(tractorShape(contract,[...pair('H',7), ...pair('S',7)])?.kind,'tractor')
  assert.equal(tractorShape(contract,[...pair('H',7), ...pair('D',7)])?.kind,'throw')
  const hand = [...pair('D',9), ...pair('D',10), ...pair('D',13), one('D',14), one('H',8)]
  assert.equal(followsTractor(contract,lead,hand,[...pair('D',9),...pair('D',13)]), false)
  assert.equal(followsTractor(contract,lead,hand,[...pair('D',9),...pair('D',10)]), true)
  assert.equal(followsTractor(contract,pair('D',8),hand,[one('D',9),one('D',14)]), false)
  const short = [one('D',14),one('H',8),one('H',9),one('D',7)]
  assert.equal(followsTractor(contract,pair('D',8),short,[one('D',14),one('H',8)]), true)
  assert.equal(followsTractor(contract,pair('D',8),short,[one('H',9),one('D',7)]), false)
})

test('a failed throw leads only its vulnerable component; an unbeaten throw can be ruffed by void players', () => {
  const lead = [one('D',14), ...pair('D',11)]
  const state = trick([lead,pair('D',12),[one('D',3)],[one('C',4)]])
  const reduced = use(state,'play',lead)
  assert.deepEqual(reduced.trick[0].cards, pair('D',11))
  assert.deepEqual(reduced.hands[0],[one('D',14)])
  let full = trick([lead,[...pair('S',5),one('S',8)],[one('D',3),one('D',6),one('H',5)],[one('C',3),one('C',5),one('S',14)]])
  for (const cards of full.hands) full = use(full,'play',cards)
  assert.equal(full.turn,1)
  assert.equal(full.phase,'finished')
})

test('opponents taking the final pair earn four times the kitty and rotate the dealer at eighty', () => {
  let s = trick([pair('C',3),pair('C',4),pair('D',8),pair('S',5)],65)
  s.buried = [one('H',5)]
  for (const cards of s.hands) s = use(s,'play',cards)
  assert.equal(s.attackPoints,95)
  assert.equal(s.bottomBonus,20)
  assert.equal(s.winningTeam,1)
  assert.equal(tractor.won(s),false)
  const next = tractor.start(s)
  assert.equal(next.dealer,1)
  assert.equal(next.level,5)
  assert.equal(next.hands.flat().length+next.kitty.length,108)
  assert.equal(next.attackPoints,0)
})

test('a tractor inside a mixed throw stays intact when challenging, following and ruffing', () => {
  const lead = [...pair('D',8),...pair('D',9),one('D',14)]
  const highPair = [...pair('D',13),one('D',3),one('D',4),one('D',5)]
  const mismatchedTrump = [...pair('S',10),...pair('S',12),one('S',13)]
  const goodTrump = [...pair('S',5),...pair('S',6),one('S',3)]
  let s = trick([lead,highPair,mismatchedTrump,goodTrump])
  s = use(s,'play',lead)
  assert.equal(s.trick[0].cards.length,5)
  s = use(use(use(s,'play',highPair),'play',mismatchedTrump),'play',goodTrump)
  assert.equal(s.turn,3,'only a trump tractor and spare single can ruff')

  const highRun = [...pair('D',10),...pair('D',11),one('C',3)]
  const blocked = use(trick([lead,highRun,mismatchedTrump,goodTrump]),'play',lead)
  assert.deepEqual(blocked.trick[0].cards,lead.slice(0,4))
  const pool = [...highPair,...pair('D',10),...pair('D',11)]
  assert.equal(followsTractor(contract,lead,pool,[...pair('D',10),...pair('D',13),one('D',3)]),false)
  assert.equal(followsTractor(contract,lead,pool,[...pair('D',10),...pair('D',11),one('D',3)]),true)
})

test('zero points gains three ranks and winning again on aces closes the match', () => {
  let state = trick([[one('C',14)],[one('C',3)],[one('C',4)],[one('C',6)]])
  for (const cards of state.hands) state = use(state,'play',cards)
  assert.deepEqual(state.scores,[10,5,10,5])
  assert.equal(tractor.start(state).dealer,2)
  let aces = trick([[one('C',14)],[one('C',3)],[one('C',4)],[one('C',6)]])
  aces.scores = [14,5,14,5]
  for (const cards of aces.hands) aces = use(aces,'play',cards)
  assert.equal(aces.champion,0)
  assert.deepEqual(tractor.start(aces).scores,[2,2,2,2])
})

test('every published Tractor deal is distinct, reproducible and winnable via normal table actions', () => {
  const setups = new Set<string>()
  for (let number=1;number<=50;number++) {
    const filename = String(number).padStart(2,'0') + '.json'
    const { seed } = JSON.parse(readFileSync(new URL('../levels/minigames/tractor/'+filename,import.meta.url),'utf8'))
    let state = tractor.stage(number,seed)
    assert.deepEqual(state,tractor.stage(number,seed))
    setups.add(JSON.stringify(state.hands.map(ids)))
    assert.ok(state.attackPoints < 80)
    for (let move=0; move<155 && state.phase!=='finished'; move++) {
      const next = tractor.bot(state)
      assert.ok(next)
      assert.notEqual(next,state)
      state = next
    }
    assert.equal(tractor.won(state),true,filename)
  }
  assert.equal(setups.size,50)
})
