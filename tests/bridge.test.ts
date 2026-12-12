import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import type { MiniGameLevel } from '../src/shared/miniGameLevel'
import { advice } from '../src/web/minigames/bridge/advice'
import { bid, bridgeMove, canCall, dealBridge, DOUBLE, EAST, isPlayerTurn, legalCards, makeCall, NORTH, NT, PASS,
  playCard, points, REDOUBLE, result, scoreContract, SOUTH, suit, vulnerable, WEST, winningPlay,
  type BridgeState, type Contract } from '../src/web/minigames/bridge/bridge'
import { readSession, saveSession } from '../src/web/minigames/bridge/session'

const auction = (...calls: number[]) => calls.reduce(makeCall, dealBridge(912))
const close = (...calls: number[]) => auction(...calls, PASS, PASS, PASS)

test('the auction must ascend by level and strain, preserving the first bidder as declarer', () => {
  const first = bid(1, 2)
  const after = auction(first)
  for (const b of [bid(1, 1), first, REDOUBLE, 35, 0.5]) assert.equal(makeCall(after, b), after)
  assert.equal(canCall(after, bid(1, 3)), true)
  assert.equal(canCall(after, bid(2, 0)), true)
  assert.equal(canCall(after, DOUBLE), true)
  const doubled = auction(first, DOUBLE)
  assert.equal(canCall(doubled, DOUBLE), false)
  assert.equal(canCall(doubled, REDOUBLE), true)
  assert.equal(canCall(auction(first, PASS), DOUBLE), false)
  assert.equal(canCall(auction(first, PASS, PASS), DOUBLE), true)
  assert.equal(canCall(auction(first, DOUBLE, PASS, PASS), REDOUBLE), true)
  const s = close(first, DOUBLE, REDOUBLE, bid(1, NT), bid(4, 2))
  assert.deepEqual(s.contract, { level: 4, strain: 2, declarer: NORTH, multiplier: 1 })
  assert.equal(s.phase, 'play')
  assert.equal(s.turn, EAST)
  assert.equal(isPlayerTurn(s), false)
  const lead = playCard(s, legalCards(s)[0])
  assert.equal(lead.turn, SOUTH)
  assert.ok(isPlayerTurn(lead))
  assert.ok(isPlayerTurn({ ...lead, turn: NORTH }))
  assert.equal(makeCall(s, PASS), s)
  const pass = close(PASS)
  assert.equal(pass.phase, 'finished')
  assert.equal(result(pass), undefined)
  assert.equal(bridgeMove(pass, 0), pass)
})

test('the player defends as South and must follow suit, but may discard or trump when void', () => {
  const s = close(PASS, bid(1, 2))
  assert.equal(s.turn, SOUTH)
  assert.ok(isPlayerTurn(s))
  assert.ok(!isPlayerTurn({ ...s, turn: NORTH }))
  const card = s.hands[SOUTH].find(c => s.hands[WEST].some(d => suit(d) === suit(c)))!
  const follow = playCard(s, card)
  assert.ok(legalCards(follow).every(c => suit(c) === suit(card)))
  const offSuit = follow.hands[WEST].filter(c => suit(c) !== suit(card))
  assert.ok(offSuit.length)
  assert.equal(playCard(follow, offSuit[0]), follow)
  const hands = follow.hands.slice()
  hands[WEST] = offSuit
  assert.deepEqual(legalCards({ ...follow, hands }), offSuit)
  const plays = [11, 12, 51, 26].map((c, seat) => ({ seat, card: c }))
  assert.equal(winningPlay(plays, NT).seat, EAST)
  assert.equal(winningPlay(plays, 2).seat, WEST)
  assert.equal(winningPlay(plays, 3).seat, SOUTH)
})

test('standard vulnerability, partscore, game, overtrick, slam and doubled penalty scoring', () => {
  assert.deepEqual(Array.from({ length: 16 }, (_, i) => Number(vulnerable(i + 1, NORTH)) + 2 * Number(vulnerable(i + 1, EAST))),
    [0, 1, 2, 3, 1, 2, 3, 0, 2, 3, 0, 1, 3, 0, 1, 2])
  const score = (level: number, strain: number, tricks: number, vul = false, multiplier: Contract['multiplier'] = 1) =>
    scoreContract({ level, strain, declarer: SOUTH, multiplier }, tricks, vul).total
  assert.equal(score(2, 3, 10), 170)
  assert.equal(score(4, 2, 10), 420)
  assert.equal(score(3, NT, 10, true), 630)
  assert.equal(score(5, 0, 11), 400)
  assert.equal(score(6, NT, 12), 990)
  assert.equal(score(7, 1, 13, true), 2140)
  assert.equal(score(2, 2, 9, false, 2), 570)
  assert.equal(score(1, NT, 8, true, 4), 1160)
  assert.equal(score(3, 1, 7, true), -200)
  assert.equal(score(4, 2, 6, false, 2), -800)
  assert.equal(score(3, NT, 6, true, 4), -1600)
})

function bot(state: BridgeState) {
  const move = advice(state)
  assert.ok(move)
  const next = bridgeMove(state, move.action)
  assert.notEqual(next, state)
  return next
}

test('all fifty seeded bridge boards can be won through a full legal auction and thirteen tricks', () => {
  const folder = new URL('../levels/minigames/bridge/', import.meta.url)
  const files = readdirSync(folder).filter(f => f.endsWith('.json')).sort()
  const deals = new Set<string>(), seeds = new Set<number>(), strains = new Set<number>(), declarers = new Set<number>()
  let doubles = 0, slams = 0
  assert.equal(files.length, 50)
  for (const [i, file] of files.entries()) {
    const level: MiniGameLevel = JSON.parse(readFileSync(new URL(file, folder), 'utf8'))
    assert.equal(level.scenario, i + 1)
    assert.equal(level.order, i + 1)
    assert.equal(level.id, 'mini-bridge-' + String(i + 1).padStart(2, '0'))
    assert.ok(level.title.zh.startsWith('桥牌 · ') && level.title.en.startsWith('Bridge · '))
    assert.ok(level.seed && Number.isInteger(level.seed) && level.seed > 0)
    seeds.add(level.seed)
    let s = dealBridge(level.seed, level.scenario)
    assert.deepEqual(s, dealBridge(level.seed, level.scenario))
    assert.equal(points(s.hands.flat()), 40)
    assert.ok(s.hands.every(h => h.length === 13))
    deals.add(JSON.stringify(s.hands))
    while (s.phase !== 'finished') {
      const next = bot(s)
      if (next.history.length > s.history.length) assert.equal(next.turn, next.history.at(-1)!.winner)
      s = next
    }
    assert.equal(s.history.length, 13, file)
    assert.equal(new Set(s.history.flatMap(trick => trick.plays.map(p => p.card))).size, 52)
    assert.equal(s.hands.flat().length, 0)
    assert.ok(result(s)!.nsScore > 0, level.id)
    declarers.add(s.contract!.declarer)
    strains.add(s.contract!.strain)
    if (s.contract!.multiplier > 1) doubles++
    if (s.contract!.level >= 6) slams++
  }
  assert.equal(deals.size, 50)
  assert.equal(seeds.size, 50)
  assert.equal(declarers.size, 4)
  assert.equal(strains.size, 5)
  assert.ok(doubles > 0 && slams > 0)
})

test('resuming replays only legal moves, preserves the selected card and keeps free play separate', () => {
  const storage = new Map<string, string>()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key) ?? null,
  } })
  try {
    let state = dealBridge(470130)
    while (state.history.length < 5 || !isPlayerTurn(state)) state = bot(state)
    const session = { state, carried: 0, selected: legalCards(state)[0] }
    saveSession(session, 1)
    saveSession({ ...session, carried: 110 })
    assert.deepEqual(readSession(1, state.seed), session)
    assert.equal(readSession(1, state.seed + 1), undefined)
    assert.equal(readSession()?.carried, 110)
    while (state.phase !== 'finished') state = bot(state)
    saveSession({ state, carried: 0 }, 1)
    assert.deepEqual(readSession(1, state.seed)?.state, state)
    for (const [key, data] of storage) {
      const saved = JSON.parse(data)
      saved.actions[0] = 99
      storage.set(key, JSON.stringify(saved))
    }
    assert.equal(readSession(1, state.seed), undefined)
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
