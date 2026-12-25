import assert from 'node:assert/strict'
import test from 'node:test'
import { readAchievements } from '../games/horde-rush/achievements'
import { BOSS_COUNT, BOSS_ENTRIES, discovered, matchesBoss, observeBosses, seenBosses } from '../games/horde-rush/bossRecords'
import { endless, upcomingOrders, upcomingTactics, storyDef } from '../games/horde-rush/campaign'
import { Battle } from '../src/web/minigames/horde-rush/engine'
import { waveAt } from '../src/web/minigames/horde-rush/levels'
import { volleySize, WRATH } from '../src/web/minigames/horde-rush/wrath'

test('nine records correspond to real bosses, moves, stages and wounded volleys', () => {
  assert.equal(BOSS_COUNT, 9)
  const siege = endless({seed:723,difficulty:'easy'})
  const counts: Record<string, number> = {rock:2, boulder:5, meteor:11, bomb:4}
  for (const e of BOSS_ENTRIES) {
    const def = e.level ? storyDef(e.level) : siege
    const boss = waveAt(def,e.wave-1).find(g => g.chief)!.chief!
    assert.equal(boss.kind, e.kind)
    assert.deepEqual(boss.name,e.name)
    assert.equal(e.skills.length, WRATH[e.kind]!.length)
    for (const s of e.skills) {
      assert.ok(s.name.zh && s.name.en && s.detail.zh && s.detail.en)
      if (s.fly) assert.equal(volleySize(s,true), counts[s.k])
    }
    assert.ok(matchesBoss(e,false,String(e.level || e.wave)))
    assert.equal(matchesBoss(e,false,e.name.zh),false)
    assert.equal(matchesBoss(e,true,e.skills[0].name.en),true)
  }
})

test('an old completion proves a sighting, a preview or an ordinary monster does not', () => {
  const book = readAchievements()
  book.stars = { 6:2, 31:3, 51:3 }
  book.records.auto.endless = 14
  assert.deepEqual([...discovered(book)],['story-6','endless-5','endless-10'])
  const def = storyDef(12), b = new Battle(def)
  b.start()
  b.wave = def.waves.length - 1
  b.nextIn = 0
  b.step()
  assert.ok(b.queue.some(g => g.chief))
  assert.equal(observeBosses(book,b), false)
  while (b.clock < 7 && !b.bosses.length) b.step()
  assert.equal(observeBosses(book,b), true)
  assert.equal(observeBosses(book,b), false)
  assert.equal(seenBosses(book),4)
  assert.equal(b.tally.major,0)
  assert.equal(observeBosses(book, new Battle(storyDef(8))), false)
  const s = new Battle(endless({seed:44,difficulty:'normal'}))
  s.start()
  s.wave = 34
  s.nextIn = 0
  while (s.clock < 7 && !s.bosses.length) s.step()
  assert.equal(observeBosses(book,s),true)
  assert.equal(seenBosses(book),5)
  assert.ok(discovered(book).has('endless-15'))
  assert.equal(seenBosses(readAchievements()),5)
})

test('formations retain their budget and match the exact warning, path and delay through wave 1000', () => {
  for (const gates of [1,2,3] as const) for (const rules of [2,3] as const) {
    const config = {seed:8764,difficulty:'normal' as const,gates}
    const def = endless({...config,rules}), old = endless({...config,rules:1})
    assert.deepEqual(def.map, old.map)
    const seen = new Set<string>()
    for (let w = 0; w < 1000; w++) {
      const n = w+1
      const wave = waveAt(def,w), legacy = waveAt(old,w), orders = upcomingOrders(def,w)
      const headcount = (v:typeof wave) => v.reduce((sum,g) => sum + g.count + Number(!!g.vehicle),0)
      // The newest rules size a wave by how dangerous its kind is, but never below what it used to be.
      if (rules === 2) assert.equal(headcount(wave),headcount(legacy))
      else assert.ok(headcount(wave) >= headcount(legacy) * .98, `wave ${n} has ${headcount(wave)} instead of ${headcount(legacy)}`)
      const { power: worth = 0, ...boss } = def.chief!(w) ?? {}, { power: before = 0, ...was } = old.chief!(w) ?? {}
      assert.deepEqual(boss,was)
      // The newest rules make the crowd stronger to keep the defence busy. The boss has no part in that, and is still worth no less than he was.
      if (rules === 2) assert.equal(worth,before)
      else assert.ok(worth <= before && worth * def.power(w) >= before * old.power(w) * .999, `boss of wave ${n}`)
      assert.equal(upcomingOrders(old,w).length,0)
      assert.equal(orders.length, n < 21 ? 0 : n < 36 ? 1 : n < 61 ? 2 : n < 86 ? 3 : n < 111 ? 4 : 5)
      if (n < 21) { if (rules === 2) assert.deepEqual(wave,legacy) }
      else {
        assert.ok(upcomingTactics(def,w)!.zh.includes(orders[0].name.zh))
        if (def.chief!(w)) assert.equal(orders[0].gate,def.chief!(w)!.gate)
      }
      for (const o of orders) {
        seen.add(o.name.en)
        for (const [kind,count,delay,cover] of o.blocks) {
          assert.ok(wave.some(g => g.kind === kind && g.gate === o.gate && g.at === o.at + delay && g.count === count && g.cover === cover))
        }
      }
    }
    assert.equal(seen.size,15)
  }
  assert.equal(upcomingTactics(storyDef(24),100),undefined)
})
