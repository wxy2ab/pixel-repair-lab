import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../public/minigames/cinderwatch/game/59-upgrades.js', import.meta.url), 'utf8')
const key = 'pixel-repair-lab:cinderwatch:upgrades'
const prices = [1, 3, 6, 10, 15]
const tracks = ['building', 'lightning', 'reinforce']
const lives = 20

// Re-enter the game in a fresh script context using only the browser's saved strings.
function load(data = new Map<string, string>(), mode: 'normal' | 'blocked' | 'full' = 'normal') {
  const localStorage = {
    getItem(name: string) {
      if (mode === 'blocked') throw new Error('Storage disabled')
      return data.get(name) ?? null
    },
    setItem(name: string, value: string) {
      if (mode !== 'normal') throw new Error('Storage unavailable')
      data.set(name, value)
    },
  }
  const wallet = runInNewContext(source + '\nWatchUpgrades', { localStorage })
  wallet.init(lives)
  return wallet
}

test('Cinderwatch recovers the best numbered results and old clear flags only once', () => {
  const records = new Map([
    ['pixel-repair-lab:mini-best:mini-cinderwatch-01', '20'],
    ['pixel-repair-lab:mini-campaign:won:mini-cinderwatch-01', '1'],
    ['pixel-repair-lab:mini-best:mini-cinderwatch-02', '10'],
    ['pixel-repair-lab:mini-best:mini-cinderwatch-03', '9'],
    ['pixel-repair-lab:mini-best:mini-cinderwatch-04', '21'],
    ['pixel-repair-lab:mini-campaign:won:mini-cinderwatch-50', '1'],
    ['pixel-repair-lab:mini-best:cinderwatch:free', '84'],
    ['pixel-repair-lab:mini-best:mini-sudoku-01', '20'],
  ])
  const first = load(records)
  assert.deepEqual([1, 2, 3, 4, 50].map(i => first.best(i)), [3, 2, 1, 0, 1])
  assert.equal(first.balance(), 7)
  assert.ok(first.buy('lightning'))
  assert.equal(first.award(50, 20, lives), 2)
  records.set('pixel-repair-lab:mini-best:mini-cinderwatch-02', '20')
  const second = load(records)
  assert.equal(second.best(50), 3)
  assert.equal(second.best(2), 3)
  assert.equal(second.spent(), 1)
  assert.equal(second.balance(), 9)
  second.init(lives)
  assert.equal(load(records).balance(), 9)
})

test('numbered victories award only the increase across one, two and three stars', () => {
  const records = new Map<string, string>()
  const wallet = load(records)
  assert.deepEqual([0, 1, 9, 10, 19, 20].map(n => wallet.rating(n, lives)), [0, 1, 1, 2, 2, 3])
  for (const level of [0, -1, 1.5, 51]) assert.equal(wallet.award(level, 20, lives), 0)
  for (const hp of [-1, 0, 2.1, 21, NaN]) assert.equal(wallet.award(1, hp, lives), 0)
  assert.equal(wallet.balance(), 0)
  assert.equal(wallet.award(1, 1, lives), 1)
  assert.equal(wallet.award(1, 9, lives), 0)
  assert.equal(load(records).award(1, 10, lives), 1)
  assert.equal(wallet.award(1, 19, lives), 0)
  assert.equal(wallet.award(1, 20, lives), 1)
  assert.equal(wallet.award(1, 10, lives), 0)
  assert.equal(wallet.award(1, 20, lives), 0)
  assert.equal(wallet.award(2, 20, lives), 3)
  assert.equal(load(records).balance(), 6)
})

test('endless milestones award one star per new battlefield across restarts and reloads', () => {
  const records = new Map<string, string>()
  const first = load(records)
  assert.equal(first.advance(0), false)
  assert.equal(first.advance(1), true)
  assert.equal(first.balance(), 1)
  assert.equal(first.advance(2), true)
  assert.equal(first.balance(), 2)
  assert.ok(first.buy('reinforce'))
  const next = load(records)
  for (const n of [1, 2, -1, 2.5, Infinity]) assert.equal(next.advance(n), false)
  assert.equal(next.balance(), 1)
  assert.equal(next.advance(3), true)
  assert.equal(next.balance(), 2)
  assert.equal(first.advance(3), false)
  assert.equal(first.award(3, 10, lives), 2)
  assert.equal(load(records).balance(), 4)
})

test('each track charges its own next price, caps at five and refunds without losing records', () => {
  const records = new Map<string, string>()
  const wallet = load(records)
  assert.equal(wallet.buy('building'), false)
  wallet.award(1, 10, lives)
  assert.equal(wallet.buy('building'), true)
  assert.equal(wallet.buy('building'), false)
  assert.equal(wallet.buy('other'), false)
  assert.equal(wallet.spent(), 1)
  assert.equal(wallet.balance(), 1)
  wallet.refund()
  for (let level = 2; level <= 40; level++) wallet.award(level, 20, lives)
  wallet.advance(1)
  const earned = wallet.balance()
  assert.equal(wallet.maxRank, 5)
  let spent = 0
  for (const kind of tracks) {
    for (const [rank, price] of prices.entries()) {
      assert.equal(wallet.price(kind), price)
      assert.equal(wallet.buy(kind), true)
      spent += price
      const saved = load(records)
      assert.equal(saved.rank(kind), rank + 1)
      assert.equal(saved.spent(), spent)
      assert.equal(saved.balance(), earned - spent)
    }
    assert.equal(wallet.price(kind), 0)
    assert.equal(wallet.buy(kind), false)
    assert.equal(wallet.spent(), spent)
  }
  assert.equal(spent, 105)
  wallet.refund()
  const fresh = load(records)
  assert.equal(fresh.balance(), earned)
  assert.equal(fresh.spent(), 0)
  for (const kind of tracks) assert.equal(fresh.rank(kind), 0)
  assert.equal(fresh.advance(1), false)
  assert.equal(fresh.award(1, 10, lives), 0)
  fresh.refund()
  assert.equal(load(records).balance(), earned)
})

test('invalid saves cannot create extra stars, impossible ranks or a negative balance', () => {
  const records = new Map([[key, '{broken']])
  const blank = load(records)
  assert.equal(blank.balance(), 0)
  assert.equal(blank.award(2, 20, lives), 3)
  assert.equal(load(records).best(2), 3)
  records.set(key, JSON.stringify({
    stars: { 0: 2, 1: 4, 2: '3', 3: 2, 4: -1, 5: 1.5, 51: 1 },
    ranks: { lightning: -1, reinforce: 12, building: '2' }, frontier: -3,
  }))
  const repaired = load(records)
  assert.equal(repaired.balance(), 2)
  assert.equal(repaired.best(3), 2)
  assert.equal(repaired.spent(), 0)
  records.set(key, JSON.stringify({ stars: { 1: 2 }, ranks: { building: 5 }, frontier: 1 }))
  const insolvent = load(records)
  assert.equal(insolvent.rank('building'), 0)
  assert.equal(insolvent.balance(), 3)
  assert.equal(insolvent.buy('building'), true)
  assert.equal(load(records).balance(), 2)
})

test('denied reads or full storage keep progress for the visit without restoring stale data', () => {
  const records = new Map<string, string>()
  load(records).award(1, 20, lives)
  const blocked = load(records, 'blocked')
  assert.equal(blocked.localOnly(), true)
  assert.equal(blocked.balance(), 0)
  assert.equal(blocked.advance(1), true)
  assert.ok(blocked.buy('reinforce'))
  assert.equal(blocked.advance(1), false)
  assert.equal(blocked.balance(), 0)
  blocked.refund()
  assert.equal(blocked.balance(), 1)
  const full = load(records, 'full')
  assert.equal(full.balance(), 3)
  assert.ok(full.buy('building'))
  assert.equal(full.localOnly(), true)
  assert.equal(full.award(2, 20, lives), 3)
  assert.equal(full.award(2, 20, lives), 0)
  assert.equal(full.balance(), 5)
  assert.equal(full.rank('building'), 1)
  const restored = load(records)
  assert.equal(restored.localOnly(), false)
  assert.equal(restored.balance(), 3)
  assert.equal(restored.rank('building'), 0)
})
