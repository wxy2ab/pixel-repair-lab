import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { distanceToPaths, PAD_RADIUS, ROAD_HALF, seeded } from '../src/web/minigames/hero-towers/geo'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { questLevel, QUESTS } from '../src/web/minigames/hero-towers/quests'
import { TOWER_ORDER, TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { LevelDef, Text } from '../src/web/minigames/hero-towers/types'
import { BEAMS, BREWS, chestRiddle, HATCH_TIME, lampsToTouch, RESCUE_TIME, RULES, SPELLS, WINDS } from '../src/web/minigames/hero-towers/wonderPlay'
import { foremost, signOf, standing, venue, wonderSound, type SignState } from '../src/web/minigames/hero-towers/wonderStatus'
import type { WonderEvent, WonderWorks } from '../src/web/minigames/hero-towers/wonderWorks'
import { actsOf, endlessWonder, FAMILY_TEXT, MARKS, ROAMING, WONDER_START, WONDERS, wonderGold, type Deed, type Mark } from '../src/web/minigames/hero-towers/wonders'

const LEVELS = Array.from({ length: LEVEL_COUNT - WONDER_START + 1 }, (_, i) => WONDER_START + i)
/** An empty road on a level's own map: one goblin far down the line, gold and lives to spare, and a hero nobody can hurt. */
const field = (n: number, tune: Partial<LevelDef> = {}, waves = 1, seed = 5) => {
  const quiet = { groups: [{ kind: 'grunt', count: 1, gap: 1, delay: 900, path: 0 }] }
  const e = new Engine({ ...getLevel(n), waves: Array.from({ length: waves }, () => quiet), events: [], cameos: [], airdrops: false, towers: TOWER_ORDER, gold: 1e6, ...tune }, seed)
  e.callWave()
  e.lives = 1e4
  e.hero.unit.armor = 1
  e.hero.unit.dmg = [0, 0]
  return e
}
/** The next wave steps off at once, whoever is still on the way. */
const next = (e: Engine) => { (Reflect.get(e, 'queue') as unknown[]).length = 0; assert.ok(e.callWave()) }
const run = (e: Engine, seconds: number, each?: () => void) => { for (let i = 0; i < Math.ceil(seconds / STEP); i++) { e.step(); each?.() } }
const works = (e: Engine): WonderWorks => { assert.ok(e.wonder); return e.wonder }
const told = <K extends WonderEvent['on']>(e: Engine, on: K) => e.events.filter((ev): ev is Extract<WonderEvent, { on: K }> => ev.t === 'wonder' && ev.on === on)
const actAt = (w: WonderWorks, spot: number, id: string) => { const a = w.spots[spot].acts.findIndex(x => x.id === id); assert.ok(a >= 0, `${w.def.id} offers ${id}`); return a }
/** Tells the hero to do this and waits until it is done. */
function act(e: Engine, spot: number, id: string, wait = 60) {
  const w = works(e), a = actAt(w, spot, id), why = e.useWonder(spot, a)
  assert.equal(why, null, `${w.def.id}: ${id} at ${spot}: ${(why as Text | null)?.en}`)
  for (let t = 0; w.job && t < wait; t += STEP) e.step()
  assert.equal(w.job, null, `${w.def.id}: ${id} gets done`)
}
const foe = (e: Engine, spot: number, off = 0, kind = 'golem') => {
  const s = works(e).spots[spot], x = e.spawnEnemy(kind, s.path, s.along + off, 0)
  x.pauseT = 1e9
  return x
}
const near = (a: number, b: number, why: string, by = .02) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${why}: ${a} is not ${b}`)
const wholesome = (t: Text | undefined, why: string) => {
  assert.ok(t && t.zh.trim() && t.en.trim(), `${why} in both languages`)
  assert.ok(/[一-鿿]/.test(t.zh) && !/[一-鿿]/.test(t.en), why)
}

test('every level after the last new tower has a wonder nobody else has, told in both languages', () => {
  const ids = new Set<string>(), names = new Set<string>(), families = new Set<string>()
  for (const n of LEVELS) {
    const def = WONDERS[n], site = getLevel(n).map.wonder
    assert.ok(def && site && site.of === n, `level ${n} has its wonder`)
    assert.equal(site.spots.length, def.spots.length)
    assert.ok(!ids.has(def.id) && !names.has(def.name.zh), `${def.id} is unique`)
    ids.add(def.id)
    names.add(def.name.zh)
    families.add(def.family)
    for (const [t, why] of [[def.name, 'name'], [def.story, 'story'], [def.how, 'how']] as const) wholesome(t, `${def.id} ${why}`)
    assert.ok(Object.hasOwn(RULES, def.play.kind))
    def.spots.forEach((spot, i) => {
      const acts = actsOf(def, i)
      assert.ok(acts.length > 0 && acts.length <= 4, `${def.id} offers something at ${i}`)
      assert.equal(new Set(acts.map(a => a.id)).size, acts.length)
      for (const a of acts) { wholesome(a.name, `${def.id} ${a.id}`); wholesome(a.note, `${def.id} ${a.id} note`) }
      if (spot.name) wholesome(spot.name, `${def.id} spot ${i}`)
      if (spot.mark) assert.ok(Object.hasOwn(MARKS, spot.mark))
      // Whoever sells a tower names one that exists, with a mastery that exists.
      for (const a of acts) for (const d of a.deeds ?? []) if (d.do === 'guard') {
        assert.ok(spot.pad, `${def.id} has room for its ally`)
        const mastery = TOWERS[d.tower].specs.find(s => s.id === d.spec)
        assert.ok(!d.spec || mastery, `${d.tower} ${d.spec}`)
        // And calls it what the build menu calls it.
        for (const lang of ['zh', 'en'] as const) for (const name of [TOWERS[d.tower].name, mastery?.name]) assert.ok(!name || a.note[lang].includes(name[lang]), `${def.id}: ${a.note[lang]}`)
      }
    })
    // Next door they play differently.
    const next = WONDERS[n + 1]
    const face = (d: typeof def) => d.play.kind + ':' + ((d.acts[0]?.deeds ?? d.spots[0].acts?.[0].deeds)?.[0]?.do ?? '')
    if (next) assert.notEqual(face(def), face(next), `levels ${n} and ${n + 1} feel alike`)
  }
  assert.deepEqual([...families].sort(), Object.keys(FAMILY_TEXT).sort(), 'every family is met')
  for (const n of [1, 8, 15]) assert.ok(!getLevel(n).map.wonder, `level ${n} still introduces towers`)
  assert.ok(!getLevel(30, 'normal', false, true, true, true, true, true, false).map.wonder, 'battles saved before keep their map')
  assert.ok(QUESTS.every(q => !questLevel(q).map.wonder), 'quests have their own twists')
})

test('each spot has room beside the road: clear of pads, water, gates and the castle, and the hero can stand there', () => {
  for (const n of LEVELS) {
    const { map } = getLevel(n), site = map.wonder!, allies = new Set(site.spots.map(s => s.pad).filter(p => p >= 0))
    site.spots.forEach((s, i) => {
      const why = `level ${n}, spot ${i}`, road = distanceToPaths(s, map.paths.slice(0, map.lanes)), want = WONDERS[n].spots[i]
      assert.ok(s.r >= want.r * .6 && s.r <= want.r + .01, `${why} is big enough`)
      assert.ok(road >= ROAD_HALF + s.r * .85, `${why} leaves the road free: ${road.toFixed(2)}`)
      assert.ok(road <= ROAD_HALF + s.r + 3, `${why} is at the road: ${road.toFixed(2)}`)
      map.pads.forEach((p, k) => assert.ok(Math.hypot(p.x - s.x, p.z - s.z) >= PAD_RADIUS + s.r - (allies.has(k) ? .05 : .15), `${why} and pad ${k}`))
      site.spots.forEach((o, k) => { if (k !== i) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) > s.r + o.r, `${why} and spot ${k}`) })
      assert.ok(Math.hypot(map.castle.x - s.x, map.castle.z - s.z) > 3, `${why} and the castle`)
      assert.ok(s.x > .5 && s.z > .5 && s.x < map.width - .5 && s.z < map.height - .5, `${why} is on the map`)
      // The hero works from the side of the road.
      const reach = Math.hypot(s.stand.x - s.x, s.stand.z - s.z)
      assert.ok(reach > .5 && reach < s.r + .6 && distanceToPaths(s.stand, map.paths.slice(0, map.lanes)) < road, `${why} can be reached`)
      assert.ok(s.path >= 0 && s.path < map.lanes && s.along > 0)
      if (want.pad) {
        assert.ok(s.pad >= 0 && map.late.includes(s.pad), `${why} keeps a pad for its ally`)
        assert.ok(distanceToPaths(map.pads[s.pad], map.paths) >= ROAD_HALF + PAD_RADIUS, `${why}: the ally stays off the road`)
      } else assert.equal(s.pad, -1)
    })
    for (const d of map.decor) if (d.x > 0 && d.z > 0) for (const s of site.spots) {
      if (['bush', 'reeds', 'flowers', 'wheat', 'coral'].includes(d.model)) continue
      assert.ok(Math.hypot(d.x - s.x, d.z - s.z) > s.r * .6, `level ${n}: a ${d.model} stands in the middle of the wonder`)
    }
  }
  for (let seed = 1; seed <= 12; seed++) {
    const { map } = endlessLevel({ seed: seed * 7919, biome: 'random', lanes: 'random' })
    assert.ok(map.wonder && ROAMING.includes(map.wonder.of) && map.wonder.of === endlessWonder(seed * 7919))
  }
  // Crowded maps, where the first choice of a place leaves no room for the crew's tower.
  for (const [seed, biome, lanes] of [[517932, 'shadow', 4], [289949, 'crystal', 3], [379850, 'crystal', 2], [708039, 'meadow', 2]] as const) {
    const { map } = endlessLevel({ seed, biome, lanes })
    assert.ok(map.wonder!.of === 61 && map.wonder!.spots.every(s => s.pad >= 0), `every crossbow post of map ${seed} has its pad`)
  }
})

test('after an earthquake every place stands beside a road that is walked', () => {
  let moved = 0
  for (const n of LEVELS) {
    const def = getLevel(n), quake = def.events.find(ev => ev.kind === 'quake' && ev.detour !== undefined)
    if (!quake || quake.kind !== 'quake') continue
    const e = new Engine(def, 3), w = works(e), gap = def.map.detours[quake.detour!], was = w.spots.map(s => w.place(s))
    ;(Reflect.get(e, 'fireEvent') as (ev: unknown) => void).call(e, quake)
    assert.equal(e.live[gap.base], false)
    w.spots.forEach((s, i) => {
      const why = `level ${n}, spot ${i}`, now = w.place(s)
      assert.ok(e.live[s.path], `${why}: somebody walks there`)
      assert.ok(Math.hypot(now.x - was[i].x, now.z - was[i].z) < .1, `${why} has not moved`)
      if (s.path !== was[i].path) moved++
      // Whoever comes along the road passes through all of its reach.
      for (const p of w.stretch(now, -8, 8)) assert.ok(distanceToPaths(p, [def.map.paths[s.path]]) < .1, `${why}: its reach follows the bypass`)
    })
  }
  assert.ok(moved >= 10, `${moved} places stand beside a road that broke`)
})

test('everything a wonder is built from exists', () => {
  const shapes = JSON.parse(readFileSync('src/web/minigames/hero-towers/sculpts.generated.json', 'utf8')) as Record<string, Record<string, unknown>>
  for (const n of LEVELS) for (const spot of WONDERS[n].spots) for (const p of [...spot.props, ...(spot.over ?? [])]) {
    assert.ok(shapes[p.m], `${WONDERS[n].id}: ${p.m}`)
    for (const j of p.j ?? []) assert.ok(shapes[p.m][j], `${WONDERS[n].id}: ${p.m} has ${j}`)
  }
})

test('prices and rewards grow with what a battle earns', () => {
  assert.equal(wonderGold(100, 16), 100)
  assert.ok(wonderGold(100, 60) >= 300 && wonderGold(100, 60) === wonderGold(100, 80))
  const e = field(22), w = works(e), before = e.gold, first = w.price(w.spots[0], 0)
  act(e, 0, 'feed')
  assert.equal(before - e.gold, first)
  assert.ok(w.price(w.spots[0], 0) > first, 'and the crocodile gets pickier')
  e.gold = first - 1
  run(e, 30)
  assert.match(String((e.useWonder(0, 0) as Text).en), /more gold/)
})

test('mechanisms: a share of full health past all armour, a road that is shut for a while, and a rest until the next time', () => {
  // The crag of level 16: three boulders, the first of them stays on the road.
  const e = field(16), w = works(e), brute = foe(e, 0), boss = foe(e, 0, .4, 'rebelWarlord'), flyer = foe(e, 0, 0, 'bat')
  assert.match((e.useWonder(0, 0) === null ? 'ok' : 'no'), /ok/)
  const start = e.time
  assert.ok(w.job)
  run(e, .5)
  e.moveHero(e.hero.unit.x + 3, e.hero.unit.z)
  assert.equal(w.job, null, 'he drops everything when he is sent elsewhere')
  act(e, 0, 'pry')
  assert.ok(e.time - start > 1.3)
  run(e, 2)
  assert.ok(brute.dead || brute.hp <= brute.maxHp * .36, 'the boulder hit')
  assert.ok(boss.hp > boss.maxHp * .8 && boss.hp < boss.maxHp, 'a boss is only bruised')
  assert.equal(flyer.hp, flyer.maxHp, 'whoever flies is not there')
  const rock = e.barriers.find(b => b.wonder === 'boulder')
  assert.ok(rock && e.barrierCount() === 0, 'it does not count as a wall of the player')
  const walker = e.spawnEnemy('grunt', w.spots[0].path, w.spots[0].along - 8, 0)
  while (walker.blockBarrier < 0 && e.time < start + 60) e.step()
  assert.equal(walker.blockBarrier, rock.id)
  while (e.barriers.length && e.time < start + 60) e.step()
  assert.equal(told(e, 'open').length, 1)
  assert.equal(walker.blockBarrier, -1)
  assert.match((e.useWonder(0, 0) as Text).en, /Ready in/)
  run(e, 70)
  assert.equal(told(e, 'ready').length, 1)
  assert.equal(e.useWonder(0, 0), null)
})

test('what rolls, sweeps, floods and falls does what its card says', () => {
  const logs = field(25), column = Array.from({ length: 8 }, (_, i) => foe(logs, 0, -3 - i * 1.4))
  act(logs, 0, 'loose')
  run(logs, 5)
  assert.ok(column.filter(x => x.dead).length >= 5, `logs: ${column.map(x => (x.dead ? 'x' : Math.round(x.hp / x.maxHp * 100))).join(' ')}`)
  assert.equal(works(logs).rollers.length, 0)

  const pier = field(23), wet = foe(pier, 0, 1), far = foe(pier, 0, -12), weak = foe(pier, 0, -1)
  weak.hp = weak.maxHp * .5
  const at = wet.dist
  act(pier, 0, 'cut')
  assert.ok(weak.dead, 'the badly hurt do not get out')
  assert.ok(wet.dist < at - 4 && wet.stunT > 0 && far.hp === far.maxHp)
  assert.ok(pier.barriers.some(b => b.wonder === 'gap'))

  const lava = field(43), burnt = foe(lava, 0), bathing = foe(lava, 0, 1, 'salamander')
  bathing.hp = bathing.maxHp * .5
  act(lava, 0, 'open')
  run(lava, 7.5)
  assert.ok(burnt.hp < burnt.maxHp * .5)
  assert.ok(bathing.hp > bathing.maxHp * .5, 'a salamander enjoys it')

  const iron = field(78), knight = foe(iron, 0, 0, 'ironhide')
  act(iron, 0, 'pour')
  iron.step()
  assert.ok(knight.shred >= 1 && knight.rootT > 0)

  const gate = field(20), under = foe(gate, 0)
  act(gate, 0, 'drop')
  run(gate, .6)
  assert.ok(under.dead || under.hp < under.maxHp * .45)
  assert.ok(gate.barriers.some(b => b.wonder === 'portcullis' && b.lifeT! > 13))

  const row = field(31), pillars = works(row)
  act(row, 0, 'push')
  assert.ok(pillars.spots.every(s => s.cool > 0), 'one topples the next')
  run(row, 4)
  assert.equal(told(row, 'land').length, 3)

  const chains = field(75), pair = works(chains)
  const between = foe(chains, 0, (pair.spots[1].along - pair.spots[0].along) / 2)
  chains.hero.unit.speed = 12
  act(chains, 0, 'pull')
  assert.equal(between.hp, between.maxHp)
  act(chains, 1, 'pull')
  assert.ok(between.hp < between.maxHp, 'both ends pulled: the middle falls too')
})

test('bells and moonstones want their order, crystals their tune, lamps their neighbours', () => {
  const e = field(19), w = works(e), spotOf = (m: Mark) => w.spots.findIndex(s => s.mark === m)
  assert.deepEqual([...w.spots.map(s => s.mark)].sort(), ['dawn', 'dusk', 'noon'])
  act(e, spotOf('noon'), 'ring')
  assert.equal(told(e, 'wrong').length, 1)
  act(e, spotOf('dawn'), 'ring')
  act(e, spotOf('dusk'), 'ring')
  assert.equal(w.step, 0, 'out of order: all silent')
  for (const m of ['dawn', 'noon', 'dusk'] as const) act(e, spotOf(m), 'ring')
  assert.ok(w.solved)
  const x = foe(e, 1, 3), wing = foe(e, 1, 0, 'bat')
  act(e, 1, 'toll')
  assert.ok(x.stunT > 2 && wing.stunT > 2)

  const moon = field(58), m = works(moon)
  for (const phase of ['newmoon', 'crescent', 'halfmoon', 'fullmoon'] as const) act(moon, m.spots.findIndex(s => s.mark === phase), 'touch')
  assert.equal(told(moon, 'daze').length, 1)
  assert.equal(m.marks[0], 'fullmoon', 'the next time it wanes')
  assert.match((moon.useWonder(0, 0) as Text).en, /Ready in/)

  const song = field(38), s = works(song)
  assert.match((song.useWonder(0, 0) as Text).en, /Listen/)
  act(song, 0, 'listen')
  const heard: number[] = []
  let lit = -1
  run(song, 4, () => { const now = s.spots.findIndex(o => o.lit); if (now >= 0 && now !== lit) heard.push(now); lit = now })
  assert.deepEqual(heard, s.picks, 'the crystals light up in the order of the tune')
  const guard = foe(song, 0, 0, 'mirrormage')
  for (const i of heard) act(song, i, 'strike')
  assert.equal(told(song, 'bare').length, 1)
  near(guard.hp, guard.maxHp * .82, 'the whole vein joins in')
  assert.equal(song.arts.mitigate(guard, 10, 'magic', null, false, false, false, false), 10, 'and its mirror is dark')

  for (const start of [[0, 1, 0], [1, 1, 0], [0, 1, 1], [1, 0, 1]]) {
    const now = start.map(Boolean)
    for (const i of lampsToTouch(now)) for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < 3) now[j] = !now[j]
    assert.deepEqual(now, [true, true, true])
  }
  const lamps = field(27), l = works(lamps)
  for (const i of lampsToTouch(l.spots.map(o => o.lit))) act(lamps, i, 'touch')
  lamps.step()
  near(l.haste, 1.35, 'under the aurora every tower fires faster', .001)
  run(lamps, 43)
  assert.equal(l.haste, 1)
})

test('one line on the chests is true, and it always points to a single chest', () => {
  for (const n of [3, 4]) for (let seed = 1; seed <= 150; seed++) {
    const { gold, lines } = chestRiddle(seeded(seed), n)
    assert.equal(lines.length, n)
    const holds = (line: Text, i: number, g: number) => {
      const said = /chest (\d)/.exec(line.en), about = said ? +said[1] - 1 : i
      return / no gold/.test(line.en) ? g !== about : g === about
    }
    const fits = [...Array(n).keys()].filter(g => lines.filter((l, i) => holds(l, i, g)).length === 1)
    assert.deepEqual(fits, [gold], lines.map(l => l.en).join(' / '))
  }
  const e = field(35, {}, 9), w = works(e), right = w.picks.indexOf(1), before = e.gold
  act(e, right, 'open')
  near(e.gold - before, wonderGold(320, 35), 'the gold')
  assert.match((e.useWonder((right + 1) % 3, 0) as Text).en, /Locked/)
  for (let i = 0; i < 4; i++) next(e)
  assert.equal(w.value, 0, 'new chests after four waves')
  const cursed = w.picks.indexOf(2), many = e.enemies.length
  act(e, cursed, 'open')
  assert.ok(e.enemies.length >= many + 5, 'the guards climb out')
})

test('statues, reeds and fireflies', () => {
  const e = field(29), w = works(e), before = e.gold
  for (const s of w.spots) while (s.turn) act(e, s.i, 'turn')
  assert.ok(w.solved && e.gold > before)
  const x = foe(e, 1)
  act(e, 1, 'beam')
  run(e, 5.2)
  assert.ok(x.hp < x.maxHp * .65)

  const reeds = field(21), r = works(reeds)
  const wrong = r.spots.findIndex(s => s.i !== r.picks[0])
  act(reeds, wrong, 'part')
  assert.ok(r.spots[wrong].line)
  act(reeds, r.picks[0], 'part')
  assert.ok(r.solved)
  const lives = reeds.lives
  act(reeds, r.picks[0], 'life')
  assert.equal(reeds.lives, lives + 2)

  const flies = field(49), f = works(flies)
  flies.hero.unit.speed = 12
  run(flies, 8)
  const gold = flies.gold
  for (let i = 0; i < 3; i++) act(flies, f.spots.findIndex(s => s.lit), 'follow')
  assert.ok(flies.gold > gold)
})

test('whoever comes too late finds neither fireflies nor deer, and whoever has reached them is not left standing', () => {
  for (const [n, id] of [[49, 'follow'], [57, 'wealth']] as const) {
    const e = field(n), w = works(e), u = e.hero.unit
    const lit = () => { for (let i = 0; i < 6000 && !w.spots.some(s => s.lit); i++) e.step(); return w.spots.find(s => s.lit)! }
    const s = lit()
    u.x = s.x > e.level.map.width / 2 ? 1 : e.level.map.width - 1
    u.z = s.z
    while (w.clock > .5) e.step()
    const gold = e.gold, step = w.step
    assert.equal(e.useWonder(s.i, actAt(w, s.i, id)), null)
    e.events.length = 0
    for (let t = 0; w.job && t < 60; t += STEP) e.step()
    assert.equal(e.gold, gold, `${w.def.id}: no gift from an empty place`)
    assert.equal(w.step, step)
    assert.ok(told(e, 'news').some(ev => ev.tone === 'bad'), 'the player hears why')
    // The next time he stands beside it and sets to work in the very last moment.
    let there = lit()
    while (there.i === s.i || w.clock < 1) { e.step(); there = lit() }
    while (w.clock > STEP * 4) e.step()
    u.x = there.stand.x
    u.z = there.stand.z
    act(e, there.i, id)
    assert.ok(e.gold > gold || w.step === 1, `${w.def.id} waits for a hero at work`)
  }
})

test('timing: a sleeping tortoise, steam, the swell, the tide, the core, the wind and the thunder', () => {
  const isle = field(24), i = works(isle), knock = actAt(i, 0, 'knock')
  assert.equal(isle.useWonder(0, knock), null)
  while (i.job) isle.step()
  assert.equal(told(isle, 'act').length + told(isle, 'wrong').length, 0, 'at first he only takes his place')
  const far = foe(isle, 0, 6), at = far.dist
  for (let k = 0; k < 3; k++) {
    while (!i.spots[0].lit) isle.step()
    assert.equal(isle.useWonder(0, knock), null)
    while (i.job) isle.step()
  }
  assert.ok(i.solved && far.dist < at - 5)

  const vent = field(41), v = works(vent), hot = foe(vent, 0)
  vent.hero.unit.speed = 12
  assert.match((vent.useWonder(0, 0) as Text).en, /Not enough pressure/)
  while (v.spots[0].gauge < 1) vent.step()
  act(vent, 0, 'vent')
  run(vent, .3)
  near(hot.hp / hot.maxHp, .38, 'steam at full pressure', .05)
  assert.ok(v.spots[0].gauge < .05)

  const sea = field(64), wave = works(sea), splash = foe(sea, 0)
  while (wave.spots[0].gauge < .99) sea.step()
  const from = splash.dist
  act(sea, 0, 'open')
  assert.ok(from - splash.dist > 8 && splash.hp < splash.maxHp * .7)

  const tide = field(32), t = works(tide)
  tide.hero.unit.speed = 12
  assert.match((tide.useWonder(0, 1) as Text).en, /no charge/)
  act(tide, 0, 'charge')
  act(tide, 0, 'charge')
  const four = Array.from({ length: 6 }, (_, k) => foe(tide, 0, k))
  act(tide, 0, 'fire')
  run(tide, .5)
  assert.equal(four.filter(x => x.hp < x.maxHp).length, 4, 'two rays for each charge')
  while (t.spots[0].lit) tide.step()
  assert.match((tide.useWonder(0, 0) as Text).en, /High tide/)

  const core = field(56), c = works(core), all = foe(core, 0)
  assert.equal(core.useWonder(0, actAt(c, 0, 'gather')), null)
  while (c.spots[0].gauge < 1) core.step()
  act(core, 0, 'burst')
  near(all.hp / all.maxHp, .58, 'the core at full charge', .03)
  run(core, 61)
  assert.equal(core.useWonder(0, actAt(c, 0, 'gather')), null)
  while (c.job) core.step()
  assert.ok(core.hero.unit.stunT > 2, 'greed stuns the hero')

  const fumes = field(45), u = works(fumes)
  run(fumes, 1)
  const down = foe(fumes, 0, WINDS[u.step])
  act(fumes, 0, 'open')
  if (u.step === u.spots[0].turn) { run(fumes, 3); assert.ok(down.hp < down.maxHp * .9, 'the cloud drifts where the vane points') }

  const rods = field(62), z = works(rods)
  rods.hero.unit.speed = 12
  act(rods, 2, 'raise')
  const hit = foe(rods, 2), spared = foe(rods, 1)
  run(rods, 24)
  assert.ok(hit.hp < hit.maxHp * .5 && spared.hp === spared.maxHp)
  assert.equal(z.spots.filter(s => s.lit).length, 1)
})

test('brews, spells and spores: every pair is a different potion', () => {
  assert.equal(Object.keys(BREWS).length, 6)
  assert.equal(Object.keys(SPELLS).length, 6)
  for (const r of [...Object.values(BREWS), ...Object.values(SPELLS)]) { wholesome(r.name, 'recipe'); wholesome(r.note, 'recipe note'); assert.ok(r.deeds.length) }
  const pot = field(51), p = works(pot), before = pot.gold
  act(pot, 0, 'moongrass')
  assert.match((pot.useWonder(0, actAt(p, 0, 'moongrass')) as Text).en, /Already in the pot/)
  act(pot, 0, 'scale')
  near(pot.gold - before, wonderGold(130, 51), 'Midas drops')
  assert.ok(p.known.has('moongrass+scale') && p.spots[0].cool > 40)
  const books = field(74), b = works(books), x = foe(books, 1)
  books.hero.unit.speed = 12
  act(books, 1, 'open')
  act(books, 2, 'open')
  assert.ok(b.known.has('frost+thunder') && b.cool > 0)
  assert.ok(x.stunT > 3 || told(books, 'daze').length === 1)
  const spores = field(50), s = works(spores)
  act(spores, 0, 'gold')
  spores.step()
  assert.equal(s.bounty, 2)
  assert.match((spores.useWonder(0, 0) as Text).en, /Ready in/, 'one kind at a time')
})

test('allies: a hired crew stands beside its stall and cannot be sold, a reflection fades, soldiers go home', () => {
  const e = field(18, {}), w = works(e), pad = w.spots[0].pad
  assert.equal(e.padState[pad], 'hidden')
  assert.equal(e.build(pad, 'archer'), false, 'nobody builds on the crew\'s ground')
  const fresh = new Engine(getLevel(18), 3)
  fresh.gold = 1e4
  assert.equal(fresh.useWonder(0, 1), null, 'hiring is for a quiet hour, before the first wave')
  assert.equal(fresh.towers[fresh.wonder!.spots[0].pad]?.kind, 'mage')
  act(e, 0, 'gunners')
  const gun = e.towers[pad]!
  assert.ok(gun.neutral && gun.kind === 'cannon' && gun.level === 4 && gun.spec === 'gatling')
  assert.equal(e.sell(gun.id), false)
  assert.deepEqual(w.offers(w.spots[0]), [], 'the other crews go on')

  const lake = field(54), l = works(lake)
  const own = lake.level.map.pads.findIndex((_, i) => lake.padState[i] === 'open')
  assert.ok(lake.build(own, 'fire'))
  for (let i = 0; i < 3; i++) lake.upgrade(lake.towers[own]!.id)
  act(lake, 0, 'mirror')
  const twin = lake.towers[l.spots[0].pad]!
  assert.ok(twin.kind === 'fire' && twin.level === 4 && twin.neutral)
  // What the player puts into it comes back when it fades, and nobody has sold a tower.
  const purse = lake.gold
  assert.ok(lake.chooseSpec(twin.id, TOWERS.fire.specs[0].id) && lake.gold < purse)
  lake.padJams[twin.pad] = { mode: 'seal', left: 1, total: 1, cost: 1 }
  lake.events.length = 0
  run(lake, 37)
  assert.equal(lake.towers[l.spots[0].pad], null)
  assert.equal(lake.padState[l.spots[0].pad], 'hidden')
  assert.equal(lake.padJams[l.spots[0].pad], null, 'a boss\'s seal does not wait for the next one')
  assert.equal(lake.gold, purse)
  assert.ok(!lake.events.some(ev => ev.t === 'tower' && ev.action === 'sell'))

  const crowded = field(61), c = works(crowded)
  c.spots[1].pad = -1
  assert.deepEqual(c.offers(c.spots[1]), [], 'a post without room for a tower asks for no money')
  act(crowded, 0, 'man')
  act(crowded, 2, 'man')
  assert.ok(c.solved, 'and the others do not wait for it')

  const posts = field(61), p = works(posts)
  for (let i = 0; i < 3; i++) act(posts, i, 'man')
  assert.ok(p.solved)
  const x = foe(posts, 0)
  act(posts, 1, 'volley')
  run(posts, .5)
  assert.ok(x.hp <= x.maxHp * .71)

  const forge = field(44), f = works(forge)
  for (let i = 0; i < 3; i++) { act(forge, 0, 'pour'); if (i < 2) run(forge, 6) }
  const golem = forge.units.find(u => u.model === 'golem')
  assert.ok(golem && golem.maxHp > 2000 && golem.capacity === 5)
  assert.match((forge.useWonder(0, 0) as Text).en, /golem/)
  run(forge, 62)
  assert.ok(!forge.units.some(u => u.model === 'golem' && !u.dead))
  assert.equal(f.step, 0)
  assert.equal(forge.useWonder(0, 0), null)
})

test('beasts: whoever is fed, met or found keeps the bargain', () => {
  const nest = field(48), n = works(nest), x = foe(nest, 0)
  for (let i = 0; i < 3; i++) { act(nest, 0, 'stoke'); if (i < 2) run(nest, 16) }
  run(nest, 6)
  assert.ok(n.solved && x.hp < x.maxHp, 'the phoenix looks for the crowd by itself')
  assert.deepEqual(n.offers(n.spots[0]), [])

  const den = field(60), d = works(den)
  assert.deepEqual(d.offers(d.spots[0]).map(a => d.spots[0].acts[a].id), ['meet'])
  act(den, 0, 'meet')
  const gold = den.gold, lives = den.lives
  act(den, 0, 'sell')
  assert.ok(den.lives === lives - 2 && den.gold > gold)
  run(den, 27)
  den.lives = 2
  assert.match((den.useWonder(0, actAt(d, 0, 'sell')) as Text).en, /Too few lives/)

  const glade = field(57), g = works(glade)
  glade.hero.unit.speed = 12
  run(glade, 10)
  const deer = g.spots.findIndex(s => s.lit)
  assert.ok(deer >= 0)
  act(glade, deer, 'might')
  glade.step()
  near(g.might, 1.3, 'the deer\'s blessing', .001)
  assert.ok(!g.spots.some(s => s.lit))

  const tower = field(77), crows = works(tower)
  act(tower, 0, 'coins')
  assert.ok(crows.quiet, 'no crow scouts for the strategist')

  const last = field(80), four = works(last), some = Array.from({ length: 5 }, (_, i) => foe(last, 1, i))
  last.hero.unit.speed = 12
  for (let i = 0; i < 4; i++) act(last, i, 'wake')
  run(last, 1)
  assert.ok(some.every(o => o.dead || o.hp < o.maxHp))
  assert.equal(last.units.filter(u => u.model === 'whitetiger').length, 4)
  assert.match((last.useWonder(0, 0) as Text).en, /Already used/)
  assert.ok(four.spots.every(s => s.used[0] === 1))
})

test('rescues and seals come with certain waves and do not wait for ever', () => {
  const e = field(46, {}, 14), w = works(e)
  e.hero.unit.speed = 12
  const to = (n: number) => { while (e.wave < n) next(e) }
  to(5)
  const first = w.spots.findIndex(s => s.lit)
  assert.ok(first >= 0)
  act(e, first, 'save')
  assert.equal(w.spots[first].stage, 1)
  to(9)
  run(e, RESCUE_TIME + 1)
  assert.equal(w.spots.filter(s => s.stage === -1).length, 1, 'too late for the second house')

  const tomb = field(79, {}, 18), t = works(tomb)
  while (tomb.wave < 5) next(tomb)
  const egg = t.spots.findIndex(s => s.lit), before = tomb.enemies.length
  assert.ok(egg >= 0)
  run(tomb, HATCH_TIME + 1)
  assert.ok(tomb.enemies.length >= before + 5, 'the egg hatches')
  assert.equal(t.spots[egg].stage, -1)
})

test('works of many hands: windmills, the old tree, lamps, the gate, the caster, the cart and the prism', () => {
  const mills = field(63), m = works(mills), bat = foe(mills, 0, 0, 'bat')
  const first = m.price(m.spots[0], 0)
  act(mills, 0, 'mend')
  assert.ok(m.price(m.spots[1], 0) > first)
  run(mills, 2)
  assert.ok(bat.hp < bat.maxHp, 'the wind finds the flyer')
  act(mills, 1, 'mend')
  act(mills, 2, 'mend')
  assert.ok(m.spots.every(s => s.stage === 1))

  const tree = field(68, {}, 8), t = works(tree)
  for (let k = 0; k < 3; k++) { act(tree, 0, 'water'); assert.match((tree.useWonder(0, 0) as Text).en, /Watered/); next(tree) }
  tree.step()
  near(t.might, 1.06, 'three rings', .001)

  const hall = field(76), h = works(hall)
  hall.step()
  near(h.might, 1.3, 'four lamps', .001)
  run(hall, 80)
  assert.equal(h.spots.filter(s => s.lit).length, 0)
  near(h.might, 1, 'and none', .001)
  act(hall, 2, 'oil')
  hall.step()
  near(h.might, 1.05, 'one lamp', .001)

  const gate = field(73), g = works(gate)
  for (let k = 0; k < 3; k++) { act(gate, 0, 'build'); run(gate, 9) }
  const wall = gate.barriers.find(b => b.wonder === 'rampart')
  assert.ok(wall?.kind === 'archwall' && gate.barriers.length === 1 && gate.barrierCount() === 0)
  assert.match((gate.useWonder(0, 0) as Text).en, /as high as it gets/)
  wall.hp = 1
  gate.hero.unit.dead = true
  gate.hero.respawnT = 1e9
  foe(gate, 0, -2).pauseT = 0
  run(gate, 9)
  assert.equal(g.step, 0, 'torn down, it can be built again')

  const melt = field(47, {}, 9), c = works(melt), before = melt.gold, paid = c.price(c.spots[0], 0)
  act(melt, 0, 'put')
  assert.equal(melt.gold, before - paid)
  for (let k = 0; k < 2; k++) next(melt)
  assert.equal(melt.gold, before - paid + Math.round(paid * 1.65 / 5) * 5)
  act(melt, 0, 'put')
  melt.stats.leaked++
  const left = melt.gold
  melt.step()
  assert.equal(melt.gold, left + c.clock, 'frightened, he pays back what went in')

  const mine = field(28), cart = works(mine), column = Array.from({ length: 6 }, (_, i) => foe(mine, 0, -3 - i * 1.5))
  for (let k = 0; k < 3; k++) act(mine, 0, 'load')
  assert.equal(cart.step, 3)
  act(mine, 0, 'go')
  run(mine, 5)
  assert.ok(column.some(x => x.hp < x.maxHp))
  assert.equal(cart.step, 0)

  const beam = field(52), b = works(beam), lit = foe(beam, 0, BEAMS[1])
  run(beam, 4)
  assert.ok(lit.hp < lit.maxHp * .8, 'the light never stops')
  act(beam, 0, 'turn')
  assert.equal(b.step, 2)
})

test('echoes, foxfire, sabotage and a dragon put together', () => {
  const hall = field(53, { }), w = works(hall)
  hall.hero.points = 6
  const id = hall.hero.def.skills[0]
  // A horn without a sound to repeat and a mirror with nothing to show refuse, instead of resting for nothing.
  assert.match(String(w.why(0, 0)?.en), /hero skill first/)
  assert.equal(hall.useWonder(0, 0) === null, false)
  assert.ok(hall.upgradeHeroSkill(id))
  const x = foe(hall, 0), pack = Array.from({ length: 4 }, (_, i) => foe(hall, 0, i * .5))
  hall.hero.unit.x = x.x
  hall.hero.unit.z = x.z
  assert.ok(hall.castSkill(id, x.x, x.z))
  const cd = hall.hero.cds[id]
  act(hall, 0, 'blow')
  assert.ok(hall.hero.cds[id] <= cd && hall.hero.cds[id] > 0, 'the cooldown stays as it was')
  assert.ok(told(hall, 'act').length === 1 && pack.length === 4)
  // Even a dragon comes for nothing, whether or not there is gold for one.
  const den = field(53), wings = den.hero
  wings.ranks = { ...wings.ranks, dragon: 1 }
  wings.def = { ...wings.def, skills: [...wings.def.skills.slice(0, -1), 'dragon'] }
  assert.ok(den.castSkill('dragon'))
  run(den, wings.dragonT + .1)
  den.gold = 0
  act(den, 0, 'blow')
  assert.ok(wings.dragonT > 0 && den.gold === 0)

  const arcade = field(59), lost = foe(arcade, 0)
  lost.pauseT = 0
  act(arcade, 0, 'light')
  const from = lost.dist
  run(arcade, 2)
  assert.ok(lost.dist < from - 1, 'it walks back the way it came')
  arcade.hero.unit.dead = true
  arcade.hero.respawnT = 1e9
  run(arcade, 4)
  const turned = lost.dist
  run(arcade, 1)
  assert.ok(lost.dist > turned, 'and comes to its senses')

  const camp = field(39, {}, 4), plain = camp.healthIn(1, 'grunt')
  act(camp, 0, 'mischief')
  near(camp.healthIn(1, 'grunt'), plain * .72, 'the next wave has a bad stomach')
  next(camp)
  near(camp.healthIn(2, 'grunt'), plain, 'the one after it is well again')
  next(camp)
  next(camp)
  run(camp, 60)
  assert.match((camp.useWonder(0, actAt(works(camp), 0, 'mischief')) as Text).en, /last wave/)

  const ridge = field(69), r = works(ridge)
  ridge.hero.unit.speed = 12
  for (const i of [1, 2, 3]) act(ridge, i, 'fetch')
  assert.ok(r.solved && r.spots[0].stage === 3)
  const y = foe(ridge, 0)
  act(ridge, 0, 'breathe')
  run(ridge, 4.2)
  assert.ok(y.hp < y.maxHp * .65)
})

/** What the signs over the field may say at any moment, and that the button points where it matters most. */
function signs(w: WonderWorks, seen: Set<SignState>) {
  const open = w.spots.filter(s => !s.gone && !w.spent(s)), states = open.map(s => standing(w, s).state)
  for (const s of w.spots) {
    const at = standing(w, s), why = `${w.def.id}, spot ${s.i}: ${JSON.stringify(at)}`
    assert.ok(at.ring >= 0 && at.ring <= 1.001, why)
    assert.match(at.text, /^(\d{1,3}|\d{1,2}\/\d{1,2})?$/, why)
    if (at.text.includes('/')) assert.ok(at.text.split('/').map(Number).reduce((a, b) => b - a) >= 0, why)
    assert.equal(at.state === 'work', w.job?.spot === s.i, why)
    assert.ok(signOf(w, s), why)
    seen.add(at.state)
  }
  const lead = foremost(w)
  assert.equal(!!lead, open.length > 0, w.def.id)
  for (const urgent of ['alarm', 'ripe'] as const) if (states.includes(urgent)) { assert.equal(lead!.at.state, urgent, w.def.id); break }
}

test('every wonder can be played by whoever knows it, from the first wave on', () => {
  const idle: string[] = [], seen = new Set<SignState>(), heard = new Set<string>()
  for (const n of LEVELS) {
    const def = getLevel(n)
    const crowd = { groups: Array.from({ length: def.map.lanes }, (_, path) => [{ kind: 'grunt', count: 60, gap: .5, delay: 0, path }, { kind: 'troll', count: 14, gap: 2, delay: 2, path }]).flat() }
    const e = new Engine({ ...def, waves: Array.from({ length: 10 }, () => crowd), events: [], cameos: [], airdrops: false, gold: 1e5 }, 3)
    e.callWave()
    e.hero.unit.armor = 1
    // One tower for a lake to mirror and one skill for a horn to repeat.
    const skill = e.hero.def.skills[0]
    e.build(e.level.map.pads.findIndex((_, i) => e.padState[i] === 'open' && !e.towers[i]), 'archer')
    e.hero.points = 1
    e.upgradeHeroSkill(skill)
    let used = 0
    // What burns or hatches comes with a later wave.
    for (let i = 0; i < 4 && WONDERS[n].family === 'rescue'; i++) next(e)
    signs(e.wonder!, seen)
    for (let t = 0; t < 130 && used < 2; t += STEP) {
      e.lives = 20
      const first = e.enemies[0]
      if (first && !e.wonder!.act.lastSkill()) e.castSkill(skill, first.x, first.z)
      const tip = Math.round(t / STEP) % 15 ? null : e.wonder!.advice()
      if (tip && e.useWonder(tip[0], tip[1]) === null) used++
      e.step()
      if (Math.round(t / STEP) % 10 === 0) signs(e.wonder!, seen)
      for (const ev of e.events) if (ev.t === 'wonder') heard.add(wonderSound(ev, e.wonder!) ?? '')
      e.events.length = 0
    }
    if (!used) idle.push(`${n} ${WONDERS[n].id}`)
  }
  assert.deepEqual(idle, [])
  assert.deepEqual([...seen].sort(), ['alarm', 'dark', 'lit', 'ready', 'rest', 'ripe', 'work'], 'every state of a sign comes up somewhere')
  assert.ok(heard.size >= 12, `${heard.size} sounds`)
})

test('the panel can follow whoever comes and goes: the place that is lit, and none while nobody is there', () => {
  for (const n of [46, 49, 57, 79]) {
    const e = field(n, {}, 20), w = works(e), places = new Set<number>()
    // A house burns and an egg stirs with some of the waves, a deer and fireflies move on by themselves.
    for (let k = 0; k < 14; k++) {
      if (w.def.family === 'rescue') next(e)
      run(e, 12, () => {
        const at = venue(w)
        assert.equal(at >= 0, w.spots.some(s => s.lit), w.def.id)
        if (at >= 0) { assert.ok(w.spots[at].lit, w.def.id); places.add(at) }
      })
    }
    assert.ok(places.size >= 2, `${w.def.id} is met in ${places.size} places`)
  }
  // Pillars that stay lit are no reason to move the panel away from the one a player looks at.
  for (const n of LEVELS.filter(k => WONDERS[k].play.kind === 'lamps')) {
    const e = field(n), w = works(e)
    w.spots[1].lit = true
    assert.equal(venue(w), -1, w.def.id)
  }
})

test('a battle with a wonder is resumed to the same step', () => {
  for (const [n, seed] of [[25, 4], [38, 6], [51, 9]] as const) {
    const def = getLevel(n, 'easy', false, true, true, true, true, true, true, false), e = new CheckpointEngine(def, seed, { hero: { id: 'knight', xp: 20000 } })
    const pads = def.map.pads.map((_, i) => i).filter(i => e.padState[i] === 'open' && !e.towers[i])
    e.grant(4000)
    e.callWave()
    let used = 0
    for (let i = 0; i < 200 / STEP && e.phase === 'play' && used < 3; i++) {
      if (i % 40 === 0 && pads.length && e.gold > 400) e.build(pads.shift()!, i % 80 ? 'mage' : 'archer')
      const tip = i % 15 ? null : e.wonder!.advice()
      if (tip && e.useWonder(tip[0], tip[1]) === null) used++
      e.step()
    }
    assert.ok(used > 0, `level ${n}`)
    const saved = saveCheckpoint(e)
    assert.ok(isCheckpoint(saved))
    assert.equal(saved.actions.filter(a => a[1] === 'useWonder').length, used)
    assert.ok(!saved.actions.some(a => a[1] === 'moveHero'), 'the walk to the spot is part of the command')
    const loaded = restoreCheckpoint(def, JSON.parse(JSON.stringify(saved)))
    assert.ok(loaded)
    const state = (x: CheckpointEngine) => { const w = x.wonder!; return { spots: w.spots, job: w.job, cool: w.cool, clock: w.clock, value: w.value, step: w.step, picks: w.picks, gold: x.gold, lives: x.lives } }
    e.drainEvents()
    loaded.drainEvents()
    for (let i = 0; i < 90; i++) { e.step(); loaded.step() }
    assert.deepEqual(state(loaded), state(e))
    assert.deepEqual(loaded.enemies, e.enemies)
    assert.deepEqual(loaded.drainEvents(), e.drainEvents())
  }
})

test('a skill the horn repeats is no order of the player\'s, so the battle can still be resumed', () => {
  const def = getLevel(53, 'easy'), e = new CheckpointEngine(def, 4, { hero: { id: 'knight', xp: 60000 } }), w = works(e)
  const skill = e.hero.def.skills[0]
  while (e.upgradeHeroSkill(skill)) { /* as far as it goes */ }
  e.callWave()
  run(e, 12)
  const first = e.enemies[0]
  assert.ok(e.castSkill(skill, first.x, first.z))
  assert.equal(e.useWonder(0, 0), null)
  for (let i = 0; w.job && i < 60 / STEP; i++) e.step()
  assert.equal(told(e, 'act').length, 1)
  run(e, 3)
  const saved = saveCheckpoint(e)
  assert.equal(saved.actions.filter(a => a[1] === 'castSkill').length, 1)
  const loaded = restoreCheckpoint(def, JSON.parse(JSON.stringify(saved)))
  assert.ok(loaded)
  assert.deepEqual(loaded.enemies, e.enemies)
  assert.deepEqual(loaded.hero, e.hero)
})

test('a wonder respects what cannot be moved, tears paper and lights no old fire', () => {
  const e = field(66), w = works(e), titan = foe(e, 0, 0, 'titan'), golem = foe(e, 0), at = titan.dist
  w.act.shove(titan, 5)
  w.act.shove(golem, 5)
  assert.ok(titan.dist === at && golem.dist < at, 'a titan stays where it stands')
  titan.hp = titan.maxHp = golem.maxHp * 9
  w.run([{ do: 'back', n: 1, from: -9, to: 9 }], w.place(w.spots[0]))
  assert.ok(titan.dist === at && golem.dist === 0, 'and nobody wastes a lift on it')

  const kite = e.spawnEnemy('kite', 0, 20, 0), layers = kite.rival!.n
  w.act.crush(kite, kite.maxHp / 2)
  assert.equal(kite.rival!.n, Math.ceil(layers / 2), 'half of its health is half of its paper')
  let hits = 0
  while (!kite.dead) { e.damage(kite, 60, 'physical', null, 0); hits++ }
  assert.equal(hits, Math.ceil(layers / 2))

  const hill = field(17), h = works(hill), burnt = foe(hill, 0), fresh = foe(hill, 0, .5)
  for (const x of [burnt, fresh]) x.hp = x.maxHp = 1e5
  hill.burn(burnt, 2000, 1, null)
  run(hill, 2)
  burnt.hp = burnt.maxHp
  h.run([{ do: 'fall', what: 'fireball', at: [0], r: 4, hit: 0, burn: .1 }], h.place(h.spots[0]))
  run(hill, 5)
  assert.ok(fresh.hp < fresh.maxHp * .92, 'the new fire burns')
  near(burnt.hp, fresh.hp, 'and the old one stays out', .01)

  const forge = field(78), f = works(forge), knight = foe(forge, 0)
  act(forge, 0, 'pour')
  run(forge, 120)
  assert.ok(knight.shred === 1 && knight.mrShred === 1, 'molten armour does not grow back')
  assert.ok(f.def.how.en.includes('for good'))
})

test('deeds stay within what the cards promise', () => {
  const all: Deed[] = [...LEVELS.flatMap(n => WONDERS[n].spots.flatMap((_, i) => actsOf(WONDERS[n], i).flatMap(a => a.deeds ?? [])))]
  for (const d of all) {
    if ('hit' in d && d.hit !== undefined) assert.ok(d.hit >= 0 && d.hit <= 1)
    if (d.do === 'flood') assert.ok((d.burn ?? 0) * d.dur <= .75, `${d.what} alone does not clear a road`)
    if (d.do === 'daze') assert.ok((d.stun ?? 0) <= 4)
  }
})
