import assert from 'node:assert/strict'
import test from 'node:test'
import { biomes, chapters, defensible, endless, entrances, missions, storyDef, terrains } from '../games/horde-rush/campaign'
import { catalog } from '../games/horde-rush/catalog'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine'
import { levelDef, waveAt, type Group } from '../src/web/minigames/horde-rush/levels'
import { buildMap } from '../src/web/minigames/horde-rush/maps'
import type { Text } from '../src/web/minigames/horde-rush/types'
import { UNITS } from '../src/web/minigames/horde-rush/units'

function bilingual(text: Text) {
  assert.match(text.zh, /[\u4E00-\u9FFF]/)
  assert.match(text.en, /[a-zA-Z]/)
}

test('the new catalogue tells a complete story without taking any branch or using a classic save', () => {
  assert.equal(chapters.length, 5)
  assert.equal(missions.length, 50)
  const main = new Set<number>(), flags = new Set<string>(), bosses = new Set<string>()
  for (const c of chapters) {
    for (const text of [c.title, c.intro, c.ending, c.boss]) bilingual(text)
    const stops = missions.filter(m => m.chapter === c.id)
    assert.equal(stops.filter(m => m.side).length, 4)
    assert.equal(stops.filter(m => !m.side).length, 6)
    for (const m of stops) {
      for (const text of [m.title, m.intro, m.victory, m.hint]) bilingual(text)
      const record = catalog[m.id - 1]
      assert.equal(record.scenario, m.id)
      assert.equal(record.order, m.id)
      assert.equal(record.game, 'horde-rush-story')
      assert.match(m.catalogId, /^mini-horde-rush-story-\d\d$/)
      assert.ok(m.requires.every(id => main.has(id)))
      assert.equal(m.side, m.id > 30)
      if (m.side) {
        assert.equal(m.requires.length, 1)
        bilingual(m.reward!)
        flags.add(m.reward!.zh)
      } else {
        assert.deepEqual(m.requires, m.id === 1 ? [] : [m.id - 1])
        assert.equal(m.reward, undefined)
        main.add(m.id)
      }
      const def = storyDef(m.id)
      assert.equal(def.map.biome, c.biome)
      assert.equal(def.map.seed, record.seed)
      assert.deepEqual(def.title, record.title)
      assert.notDeepEqual(def.title, levelDef(m.id).title)
      const chiefs = def.waves.flat().filter(g => g.chief)
      assert.equal(chiefs.length, m.boss ? 1 : 0)
      if (m.boss) {
        assert.equal(m.id, c.id * 6)
        assert.deepEqual(m.boss, c.boss)
        assert.equal(chiefs[0].chief!.rank, 'major')
        assert.deepEqual(def.chief!(def.waves.length - 1), chiefs[0].chief)
        bosses.add(chiefs[0].kind)
      }
    }
  }
  assert.equal(bosses.size, 5)
  assert.equal(flags.size, 20)
  assert.equal(main.size, 30)
  assert.throws(() => storyDef(0))
  assert.throws(() => storyDef(51))
})

test('all fifty layouts have roads with room to defend and reachable wave schedules', () => {
  let seconds = 0
  for (const { id, side } of missions) {
    const def = storyDef(id), map = buildMap(def.map)
    assert.ok(defensible(map), 'mission ' + id)
    assert.equal(map.gates.length, def.map.gates)
    assert.deepEqual(def.waves, storyDef(id).waves)
    for (const wave of def.waves) {
      assert.ok(wave.length > 0)
      assert.ok(wave.every((g, i) => g.count > 0 && g.gate < map.gates.length && g.at >= (wave[i-1]?.at ?? 0)))
    }
    if (!side) seconds += def.prep + def.gap * (def.waves.length - 1)
  }
  // The separate simulation script times the actual last kill. This catches schedule drift.
  assert.ok(seconds / 60 >= 300 && seconds / 60 < 390)
})

test('endless map selection respects biome, entrances and terrain, and reproduces the battlefield', () => {
  let index = 0
  for (const topology of terrains) for (const gates of [1, 2, 3] as const) {
    if (gates > entrances(topology)) continue
    const biome = biomes[index % 5], seed = 721 + index++ * 47
    const options = { topology, gates, biome, seed, difficulty: 'normal' as const }
    const a = endless(options), b = endless(options)
    assert.deepEqual(a.map, b.map)
    assert.deepEqual([a.map.topology, a.map.biome, a.map.gates], [topology, biome, gates])
    assert.ok(defensible(buildMap(a.map)))
    assert.deepEqual(waveAt(a, 22), waveAt(b, 22))
  }
  assert.throws(() => endless({ seed: 0, difficulty: 'normal' }))
  assert.throws(() => endless({ seed: 1e6, difficulty: 'normal' }))
  const a = endless({seed: 1, difficulty: 'easy'}), b = endless({seed: 999999, difficulty: 'easy'})
  assert.notDeepEqual(a.map, b.map)
  assert.notDeepEqual(waveAt(a, 19), waveAt(b, 19))
})

const heads = (wave: Group[]) => wave.reduce((n, g) => n + g.count + Number(!!g.vehicle), 0)
test('through wave 1000 the horde grows, with exactly one captain or one warlord every five waves', () => {
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    const a = endless({ seed: 281, gates: 3, difficulty }), old = endless({ seed: 281, gates: 3, difficulty, rules: 1 })
    const start = waveAt(a, 0)
    let count = 0
    const seen = new Set<string>()
    for (let n = 1; n <= 1000; n++) {
      const wave = waveAt(a, n - 1), chief = a.chief!(n - 1), next = heads(wave)
      const chiefs = wave.filter(g => g.chief)
      assert.equal(chiefs.length, n % 5 === 0 ? 1 : 0)
      assert.equal(chief?.rank, n % 10 === 0 ? 'major' : n % 5 === 0 ? 'mini' : undefined)
      if (chief) {
        assert.deepEqual(chiefs[0].chief, chief)
        assert.equal(chiefs[0].count, 1)
        assert.equal(chiefs[0].gate, chief.gate)
        assert.equal(chiefs[0].kind, chief.kind)
        bilingual(chief.name)
        bilingual(chief.hint)
        if (chief.rank === 'major') assert.ok(wave.some(g => g.cover === 'shields'))
      }
      // Under the first rules every wave is at least as big as the one before. Now floods are bigger still.
      const least = heads(waveAt(old, n - 1))
      assert.ok(least >= count && next >= least * .98, difficulty + ' wave ' + n + ' has ' + next + ' instead of ' + least + ' after ' + count)
      if (n > 1) assert.ok(a.power(n - 1) > a.power(n - 2))
      count = least
      for (const g of wave) {
        assert.ok(g.gate >= 0 && g.gate < 3 && g.count > 0 && g.count < 250)
        seen.add(g.kind)
      }
    }
    assert.ok(seen.size >= 18)
    assert.equal(a.waves.length, 0)
    assert.deepEqual(waveAt(a, 0), start)
    assert.ok(waveAt(a, 1000).length > 0)
    assert.ok(Number.isFinite(a.power(1000)))
  }
})

test('a new endless run outgrows its towers, the faster the harder it is, and an old one goes on as it began', () => {
  const lead = (['easy', 'normal', 'hard'] as const).map(difficulty => {
    const [first, second, now] = ([1, 2, 3] as const).map(rules => endless({ seed: 281, gates: 3, difficulty, rules })), ratio = (w: number) => now.power(w) / first.power(w)
    assert.equal(ratio(0), 1, 'nobody is any stronger at the start')
    for (let w = 1; w < 200; w++) {
      assert.equal(second.power(w), first.power(w))
      assert.ok(ratio(w) > ratio(w - 1), `${difficulty}, wave ${w + 1}`)
    }
    return ratio(60)
  })
  assert.ok(lead[0] > 2 && lead[1] > lead[0] * 2 && lead[2] > lead[1] * 1.2, lead.join(' '))
})

test('rushing overlapping waves earns no record until all earlier troops are gone', () => {
  const group: Group = { kind: 'grunt', at: 0, count: 1, files: 1, lane: 0, gate: 0 }
  const def = endless({seed: 83, difficulty: 'normal'})
  const battle = new Battle({ ...def, prep: DT, loop: w => [{ ...group, at: w === 0 ? 2 : 0 }] })
  battle.start()
  battle.step()
  battle.nextIn = 0
  battle.step()
  assert.equal(battle.wave, 2)
  assert.equal(battle.cleared, 0)
  const enemy = () => battle.squads.list.find(q => !q.side)!.slots[0]
  battle.slay(enemy(), 'blast', 0, 0, 'mines')
  battle.step()
  assert.equal(battle.cleared, 0)
  while (battle.clock < 3) battle.step()
  battle.slay(enemy(), 'fire', 0, 0, 'flame')
  battle.step()
  assert.equal(battle.cleared, 2)
  assert.deepEqual(battle.tally.sources, { mines: 1, flame: 1 })
  assert.equal(battle.tally.kinds.grunt, 2)
  battle.nextIn = 0
  battle.step()
  const i = enemy()
  battle.core.hp = .01
  battle.core.cracks = 2
  battle.crowd.x[i] = battle.map.core.x
  battle.crowd.z[i] = battle.map.core.z
  battle.step()
  assert.equal(battle.phase, 'lost')
  assert.equal(battle.cleared, 2)
})

test('only an actual chief kill counts, and early calls cannot grow the queue indefinitely', () => {
  const def = endless({ seed: 414, difficulty: 'hard', gates: 1 })
  const b = new Battle(def)
  b.wave = 99
  b.start()
  for (let k = 0; k < 120; k++) { b.callWave(); b.step() }
  assert.ok(b.wave <= 101)
  const boss = b.bosses[0]
  assert.equal(boss.wave, 100)
  assert.equal(boss.rank, 'major')
  assert.equal(b.tally.major, 0)
  b.slay(boss.i, 'blast', 0, 0, 'hero')
  b.slay(boss.i, 'blast', 0, 0, 'hero')
  assert.equal(b.tally.major, 1)
  assert.equal(b.tally.mini, 0)
  assert.equal(b.tally.sources.hero, 1)
  assert.equal(b.cleared, 99)
})

test('a full sky leaves one place for a chief even with an older block waiting at its gate', () => {
  const def = endless({ seed: 414, difficulty: 'hard', gates: 1, topology: 'pass' })
  const b = new Battle(def), chief = def.chief!(9)!
  b.wave = 10
  b.start()
  // Fill all ordinary places, without clogging the gate or approaching the core.
  for (let i = 0; i < 2799; i++) b.crowd.add(UNITS.bat, i % 50 + 2, Math.floor(i / 50) + 1, 0, 0)
  const group = { kind: 'necromancer' as const, count: 1, files: 1, lane: 0, gate: 0, at: 0, due: 0, wave: 8 }
  b.queue.push(group, { ...group, chief, kind: chief.kind, due: 2 * DT, wave: 9 })
  b.step()
  assert.equal(b.queue.length, 2)
  b.step()
  assert.equal(b.bosses[0].wave, 10)
  assert.deepEqual(b.queue, [group])
  b.crowd.remove(1)
  b.crowd.remove(2)
  b.step()
  assert.equal(b.queue.length, 0)
  // A summoner cannot bypass that reserve by raising a new block on the road.
  const i = b.squads.list.find(q => q.def === UNITS.necromancer)!.slots[0]
  b.crowd.x[i] = b.roads[0].x[20]
  b.crowd.z[i] = b.roads[0].z[20]
  b.crowd.rest[i] = 0
  b.step()
  assert.equal(b.crowd.mark[i], 0)
  for (let k = 3; k < 450; k++) b.crowd.remove(k)
  b.crowd.rest[i] = 0
  b.step()
  assert.equal(b.crowd.mark[i], 1)
})
