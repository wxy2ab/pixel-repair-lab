import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { storyDef } from '../games/horde-rush/campaign'
import { ACES } from '../src/web/minigames/horde-rush/aces'
import { AUTO_MODES, Autopilot, type AutoMode } from '../src/web/minigames/horde-rush/autopilot'
import { Bot } from '../src/web/minigames/horde-rush/bot'
import { blast, hurt, muzzleOf } from '../src/web/minigames/horde-rush/combat'
import { ASIDE, Critters, homesOn, NATURE, type Beast, type Critter } from '../src/web/minigames/horde-rush/critters'
import { ALLY, ALLY_AIR, FOE, FOE_AIR, type Crowd } from '../src/web/minigames/horde-rush/crowd'
import { Battle, DT, type Fx, type Saved } from '../src/web/minigames/horde-rush/engine'
import { nearestOn } from '../src/web/minigames/horde-rush/ground'
import { layOf } from '../src/web/minigames/horde-rush/land'
import { LESSONS, nothingSeen, pointAt, siteFor, type Lesson } from '../src/web/minigames/horde-rush/lessons'
import { endlessDef, FIELDS, FORCE, headcount, lasts, LEVEL_COUNT, levelDef, PER_TIER, ROOM, TIERS, type Group, type LevelDef } from '../src/web/minigames/horde-rush/levels'
import { buildMap, shapeDistance } from '../src/web/minigames/horde-rush/maps'
import { courtOf, kitted, ModelLibrary, partsOf, triangles, type Shapes } from '../src/web/minigames/horde-rush/models'
import { BUILDS, CAMP_PLANS, CAMPS, campStats, CORE, HERO, heroKit, HOUSES, isCamp, isTower, LIMITS, MINES, RESEARCH, researchCost, researchTime, SKILL_RANKS, TOWER_PLANS, TOWERS, towerStats, WALL_PLANS, WALLS, type BuildKind } from '../src/web/minigames/horde-rush/tech'
import { Rng } from '../src/web/minigames/horde-rush/rng'
import { goesOn } from '../src/web/minigames/horde-rush/save'
import type { Command, Stance } from '../src/web/minigames/horde-rush/tactics'
import type { AceKind } from '../src/web/minigames/horde-rush/types'
import { ALLY_KINDS, FOE_KINDS, UNITS, worth } from '../src/web/minigames/horde-rush/units'
import { doomed, escape, WRATH } from '../src/web/minigames/horde-rush/wrath'
import { alone, bodies, field, raise, roadside, run, type Block } from './horde-rush-field'

const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => levelDef(i + 1))
const fields = FIELDS.map((_, i) => endlessDef(i + 1))

// ---- the fifty levels --------------------------------------------------------------------------------------------------

test('ten lessons are followed by ten easy, medium, hard and extreme levels, each longer, more crowded and tougher than the last', () => {
  assert.equal(LEVEL_COUNT, 50)
  assert.deepEqual(TIERS.map(t => t.minutes), [5, 10, 20, 30, 40])
  assert.deepEqual([FORCE.length, ROOM.length], [40, 40])
  assert.equal(new Set(levels.map(l => l.title.zh)).size, 50)
  assert.equal(new Set(levels.map(l => l.title.en)).size, 50)
  let before = 0, weaker = 0
  TIERS.forEach((tier, t) => {
    const all = levels.slice(t * PER_TIER, (t + 1) * PER_TIER), foes = all.map(headcount)
    for (const l of all) {
      assert.equal(l.tier, t)
      const minutes = lasts(l) / 60
      assert.ok(minutes > tier.minutes * .85 && minutes < tier.minutes * 1.15, `level ${l.id} lasts ${minutes.toFixed(1)} minutes`)
      assert.equal(l.waves.length, [5, 10, 18, 25, 32][t])
      for (const [w, wave] of l.waves.entries()) {
        assert.ok(wave.length, `level ${l.id} wave ${w + 1} is not empty`)
        for (const g of wave) {
          assert.ok(UNITS[g.kind].side === 0 && g.count > 0 && g.files > 0 && g.at >= 0)
          assert.ok(!UNITS[g.kind].air || !g.cover && !g.vehicle)
        }
      }
    }
    // The roads only hold so many, so in the late tiers every runner grows stronger where more of them would just queue at the gates.
    const mean = foes.reduce((s, n) => s + n, 0) / foes.length, power = all.reduce((s, l) => s + l.power(l.waves.length - 1), 0) / all.length
    assert.ok(mean > before * 1.2, `${tier.name.en} sends ${Math.round(mean)} runners`)
    assert.ok(power > weaker * 1.05, `${tier.name.en} ends with runners of ${power.toFixed(2)} times the usual strength`)
    before = mean; weaker = power
  })
  assert.ok(headcount(levels[49]) > 20_000)
})

test('every campaign level after the lessons brings shields, wards, siege engines, flyers and giants', () => {
  for (const l of levels.slice(PER_TIER)) {
    const groups = l.waves.flat(), kinds = new Set(groups.map(g => g.kind))
    assert.ok(groups.some(g => g.cover === 'shields') && groups.some(g => g.cover === 'ward'), `level ${l.id} covers`)
    assert.ok(groups.some(g => g.vehicle === 'ram'), `level ${l.id} rams`)
    if (l.tier > 1) assert.ok(groups.some(g => g.vehicle === 'wagon'), `level ${l.id} wagons`)
    for (const kind of ['grunt', 'runner', 'rider', 'ogre', 'bat'] as const) assert.ok(kinds.has(kind), `level ${l.id} ${kind}`)
    if (l.tier > 1) assert.ok(l.waves.at(-1)!.some(g => g.kind === 'titan' || g.kind === 'overlord'), `level ${l.id} ends with a boss`)
    // Nobody meets a giant or a siege engine in the opening waves.
    for (const g of l.waves.slice(0, 2).flat()) assert.ok(!UNITS[g.kind].big && !g.vehicle && !g.cover, `level ${l.id} opens gently`)
  }
})

test('special troops join soon after the lessons, and later levels field every kind of foe there is', () => {
  const met = levels.map(l => new Set<string>(l.waves.flat().flatMap(g => [g.kind, ...(g.vehicle ? [g.vehicle] : [])])))
  const share = (tier: number, kind: string) => met.slice(tier * PER_TIER, (tier + 1) * PER_TIER).filter(s => s.has(kind)).length
  for (const kind of ['bomber', 'hurler', 'berserker', 'drummer', 'necromancer', 'catapult']) {
    assert.equal(share(0, kind), 0, `no ${kind} in the lessons`)
    assert.ok(share(1, kind) >= 3, `${share(1, kind)} easy levels have a ${kind}`)
  }
  for (const [i, kinds] of met.entries()) if (i >= PER_TIER) assert.ok(kinds.size >= [0, 12, 19, 20, 20][levels[i].tier], `level ${i + 1} has ${kinds.size} kinds`)
  // Whoever raises skeletons brings them along; they are never sent for.
  for (const kind of FOE_KINDS) assert.equal(met.some(s => s.has(kind)), kind !== 'skeleton', kind)
  assert.ok(share(2, 'titan') && share(2, 'overlord') && share(4, 'airship') > 5 && share(4, 'drake') === PER_TIER)
})

test('the level files carry the titles of the game', () => {
  const folder = new URL('../levels/minigames/horde-rush/', import.meta.url), files = readdirSync(folder).sort()
  assert.equal(files.length, LEVEL_COUNT)
  files.forEach((file, i) => {
    const o = JSON.parse(readFileSync(new URL(file, folder), 'utf8')), l = levels[i], tier = TIERS[l.tier].name
    assert.deepEqual([o.game, o.order, o.scenario], ['horde-rush', l.id, l.id])
    assert.deepEqual(o.title, { zh: `${tier.zh} · ${l.title.zh}`, en: `${tier.en} · ${l.title.en}` })
  })
})

test('the horde finds a way from every gate to the core that keeps out of water, rock and woods', () => {
  for (const l of [...levels, ...fields]) {
    const b = new Battle(l)
    assert.equal(b.roads.length, b.map.gates.length)
    assert.ok(b.roads.length >= 1)
    for (const r of b.roads) {
      assert.ok(Math.hypot(r.x[r.n - 1] - b.map.core.x, r.z[r.n - 1] - b.map.core.z) < 6, `level ${l.id} reaches the core`)
      for (let i = 4; i < r.n; i++) assert.ok(b.map.ground.clearAt(r.x[i], r.z[i]) > .3, `level ${l.id} walks through something at ${r.x[i].toFixed(1)}, ${r.z[i].toFixed(1)}`)
    }
  }
})

test('water ends at the kerb of a causeway, so that nobody wades beside the paving', () => {
  let decks = 0
  for (const l of [...levels, ...fields]) {
    const { crossings, ground, shapes, spec } = new Battle(l).map
    for (const c of crossings) {
      decks++
      let wet = 0
      for (let x = -c.w / 2 + .5; x <= c.w / 2 - .5; x += .5) for (let z = -c.len / 2; z <= c.len / 2; z += .5) {
        assert.ok(ground.clearAt(c.x + x, c.z + z) > 0, `level ${l.id} is flooded ${x.toFixed(1)}, ${z.toFixed(1)} from the middle of a causeway`)
      }
      for (const side of [-1, 1]) for (let z = -c.len / 2; z <= c.len / 2; z += .5) if (shapes.some(s => s.kind === 'lake' && shapeDistance(s, c.x + side * (c.w / 2 + 1), c.z + z, spec.seed) < 0)) wet++
      assert.ok(wet > 4, `level ${l.id} has a causeway with no water beside it`)
    }
  }
  assert.ok(decks >= 19)
})

test('the size of a horde can be tuned without touching the opening waves or what a level is worth', () => {
  const plain = levelDef(35, 0, 1, 4), big = levelDef(35, 0, 1.4, 4), sum = (l: LevelDef, w: number) => l.waves[w].reduce((s, g) => s + g.count, 0)
  const pays = (l: LevelDef, w: number) => l.waves[w].reduce((s, g) => s + g.count * UNITS[g.kind].bounty + (g.vehicle ? UNITS[g.vehicle].bounty : 0), 0) * l.bounty(w)
  assert.equal(sum(plain, 0), sum(big, 0))
  assert.ok(headcount(big) > headcount(plain) * 1.25)
  assert.equal(big.bounty(0), plain.bounty(0))
  assert.ok(big.bounty(24) < plain.bounty(24) * .8)
  // One giant more or less makes a difference in a single wave, but not in the whole level.
  const all = (l: LevelDef) => l.waves.reduce((s, _, w) => s + pays(l, w), 0)
  for (let w = 0; w < 25; w++) assert.ok(Math.abs(pays(big, w) / pays(plain, w) - 1) < .16, `wave ${w + 1} is worth ${pays(plain, w).toFixed(0)} and ${pays(big, w).toFixed(0)} gold`)
  assert.ok(Math.abs(all(big) / all(plain) - 1) < .05, `the level is worth ${all(plain).toFixed(0)} and ${all(big).toFixed(0)} gold`)
})

test('a horde that is larger than the roads allow comes with stronger runners instead of a longer queue', () => {
  const big = levelDef(35, 0, 1.4, 4), stout = levelDef(35, 0, 2.2, 1.4), mission = storyDef(20, 0, 1, 4), dense = storyDef(20, 0, 1, .8)
  assert.deepEqual(stout.waves, big.waves)
  assert.deepEqual([big, stout].map(l => l.waves.map((_, w) => l.bounty(w))).map(String), Array(2).fill(String(big.waves.map((_, w) => big.bounty(w)))), 'and pays the same')
  assert.equal(stout.power(0), big.power(0), 'nobody is any stronger at the start')
  for (let w = 1; w < 25; w++) assert.ok(stout.power(w) / big.power(w) > stout.power(w - 1) / big.power(w - 1), `wave ${w + 1}`)
  assert.ok(stout.power(24) > big.power(24) * 1.2)
  assert.ok(headcount(dense) < headcount(mission) && dense.power(12) > mission.power(12) && dense.power(0) === mission.power(0))
})

test('the free mode outgrows any defence: from its twenty-fifth wave on strength compounds, and giants lead every fifth wave', () => {
  const giants = (l: LevelDef, w: number) => l.waves[w].reduce((s, g) => s + (g.kind === 'titan' || g.kind === 'overlord' ? g.count : 0), 0)
  for (const l of fields) {
    assert.ok(l.power(23) > 2 && l.power(23) < levels[49].power(31), 'after twenty minutes it is as hard as the last levels, but no harder')
    for (let w = 25; w < l.waves.length; w++) assert.ok(l.power(w) > l.power(w - 1) * 1.05)
    for (let w = 24; w < l.waves.length; w += 5) assert.ok(giants(l, w), `${l.title.en}, wave ${w + 1}`)
    assert.ok(giants(l, 94) > giants(l, 24) + 2)
  }
})

test('late in the free mode a broken line costs the core a part of its strength at a time, not all of it at once', () => {
  // A titan walks up to a core that nobody defends.
  const harm = (l: LevelDef, wave: number) => {
    const b = alone(field([{ kind: 'titan', count: 1, files: 1 }], { bite: () => l.bite(wave) }))
    assert.ok(run(b, 200, () => b.tally.leaked > 0))
    return b.core.max - b.core.hp
  }
  const [free] = fields, early = harm(free, 10)
  assert.equal(harm(levels[49], 31), early, 'levels are as hard on the core as the first waves here')
  assert.ok(harm(free, 50) < early * .5 && harm(free, 50) > early * .3)
})

test('whoever has to wait at a gate of the free mode comes in as strong as the wave that is running by then', () => {
  // The block belongs to the first wave and gets in when the fourth has been called.
  const late = (endless: boolean) => {
    const b = alone(field([], { endless, power: w => 1 + w, gap: .5, waves: [[{ at: 3, kind: 'grunt', count: 20, files: 10, gate: 0, lane: 0 }], [], [], []] }))
    assert.ok(run(b, 9, () => bodies(b, FOE).length > 0))
    return b.crowd.hp[bodies(b, FOE)[0]] / UNITS.grunt.hp
  }
  assert.equal(late(true), 4)
  assert.equal(late(false), 1, 'in a level a wave stays what it is')
})

test('siege engines toughen with the square of the strength at first, and later on like everybody else', () => {
  const tough = (k: number) => {
    const b = alone(field([{ kind: 'grunt', count: 16, files: 2, vehicle: 'ram' }], { power: () => k }))
    assert.ok(run(b, 9, () => bodies(b, FOE, 'ram').length > 0))
    return b.crowd.maxHp[bodies(b, FOE, 'ram')[0]] / UNITS.ram.hp
  }
  for (const k of [1.2, 1.6]) assert.ok(Math.abs(tough(k) - k ** 2) < 1e-3, `at ${k}`)
  assert.ok(Math.abs(tough(20) / tough(10) - 2) < 1e-3, 'or nothing would bring them down late in the free mode')
})

// ---- meeting -----------------------------------------------------------------------------------------------------------

test('small bodies wipe each other out one for one, and a giant takes dozens of them', () => {
  const b = alone(field([{ kind: 'grunt', count: 200 }], { prep: 25 }))
  for (const at of [.4, .5, .6]) raise(b, 'barracks', at, 7)
  assert.ok(run(b, 200, () => b.tally.slain + b.tally.leaked >= 200))
  assert.ok(b.tally.byTroops > 150, `${b.tally.byTroops} were met by footmen`)
  assert.equal(b.tally.fallen, b.tally.byTroops)

  const g = alone(field([{ kind: 'ogre', count: 1, files: 1 }], { prep: 60 }))
  for (const at of [.3, .4, .5, .6]) raise(g, 'barracks', at, 7)
  assert.ok(run(g, 200, () => g.tally.byTroops === 1))
  assert.ok(g.tally.fallen >= 60 && g.tally.fallen <= 130, `an ogre took ${g.tally.fallen} footmen`)
  assert.ok(worth(UNITS.titan) > 20 * worth(UNITS.ogre))
})

test('each of the six camps hits harder than the one before it, at every level', () => {
  for (const row of [['barracks', 'warriors', 'knights', 'mechs', 'spellblades', 'arcknights'], ['balloons', 'eagles', 'griffins']] as const) for (const level of [1, 2, 3, 4]) {
    row.reduce((least, kind) => {
      const s = campStats(kind, level, 0, [], {}), power = worth(s) * s.batch / s.interval
      assert.ok(power > least, `${kind} at level ${level}: ${power.toFixed(1)} against ${least.toFixed(1)}`)
      assert.ok(CAMP_PLANS[kind].cost >= 100)
      return power
    }, 0)
    row.reduce((least, kind) => { assert.ok(CAMP_PLANS[kind].cost > least); return CAMP_PLANS[kind].cost }, 0)
  }
})

test('troops charge at the enemy by themselves, wherever their camp stands, and go for the leaders', () => {
  for (const along of [.35, .85]) {
    const b = alone(field([{ kind: 'grunt', count: 60 }], { prep: 20 }))
    const camp = raise(b, 'barracks', along, 9)
    run(b, 20)
    // Nothing to fight yet: they stand in ranks beside their camp.
    const waiting = bodies(b, ALLY)
    assert.ok(waiting.length >= 20)
    assert.ok(waiting.every(i => Math.hypot(b.crowd.x[i] - camp.x, b.crowd.z[i] - camp.z) < 18))
    assert.ok(run(b, 90, () => b.tally.byTroops > 20), `the camp at ${along} joined in`)
  }
  const b = alone(field([{ kind: 'grunt', count: 60 }, { kind: 'runner', count: 60, at: 14 }], { prep: 12 }))
  raise(b, 'barracks', .7, 7)
  run(b, 12 + 12)
  const q = b.squads.list.find(s => s.side && s.mode === 'charge')!
  assert.ok(q, 'a block is on its way')
  const goal = b.squads.byId.get(q.target)!
  assert.ok(b.squads.list.filter(s => !s.side && s.count).every(s => s.rem >= goal.rem - 6), 'it heads for the block closest to the core')
})

test('both sides keep their ranks: bodies hardly ever overlap, and a column that was squeezed forms up again', () => {
  const b = alone(field([{ kind: 'grunt', count: 180, files: 12 }, { kind: 'grunt', count: 120, files: 12, at: 9 }], {}, 13))
  const { crowd: c } = b
  let pairs = 0, deep = 0, offs: number[] = []
  for (let s = 0; s < 24; s++) {
    run(b, 1)
    for (const i of bodies(b, FOE)) {
      const near = [...c.found.slice(0, c.around(FOE, c.x[i], c.z[i], 1))]
      for (const j of near) if (j !== i) { pairs++; if (Math.hypot(c.x[i] - c.x[j], c.z[i] - c.z[j]) < (c.r[i] + c.r[j]) * .55) deep++ }
    }
    // How far runners are from their places in the block, on average.
    for (const q of b.squads.list) if (!q.side && q.count > 20) {
      const at = q.slots.map((i, k) => ({ i, row: Math.floor(k / q.files), file: k % q.files })).filter(s => s.i >= 0)
      const spots = at.map(s => ({ i: s.i, ...b.squads.place(q, s.row * q.gapR, (s.file - (q.files - 1) / 2) * q.gapF) }))
      offs.push(spots.reduce((s, p) => s + Math.hypot(c.x[p.i] - p.x, c.z[p.i] - p.z), 0) / spots.length)
    }
  }
  assert.ok(pairs > 1000 && deep <= pairs * .02 + 6, `${deep} of ${pairs} neighbours stand inside each other`)
  offs = offs.sort((x, y) => x - y)
  assert.ok(offs[offs.length >> 1] < .6, `most of the time the ranks are straight: ${offs[offs.length >> 1].toFixed(2)} m`)
})

test('a shield block or a warded block takes no loss until its cover is used up', () => {
  for (const [kind, cover] of [['legion', 'shields'], ['acolyte', 'ward']] as const) {
    const b = alone(field([{ kind, count: 60, cover }]))
    for (const at of [.45, .5, .55, .6]) raise(b, 'arrow', at, 5)
    run(b, 6)
    const q = b.squads.list.find(s => s.cover)!, full = q.cover!.max
    assert.equal(q.cover!.kind, cover)
    // A blow at one of them lands on the cover.
    const i = q.slots.find(s => s >= 0)!, hp = b.crowd.hp[i], left = q.cover!.hp
    hurt(b, i, 20, 'magic')
    assert.equal(b.crowd.hp[i], hp)
    assert.ok(q.cover!.hp < left)
    let whole = true
    assert.ok(run(b, 120, () => { if (q.cover && (b.tally.slain || q.count < 60)) whole = false; return !q.cover }), `${cover} breaks in the end`)
    assert.ok(whole, 'nobody inside died first')
    assert.ok(full > 60 * UNITS[kind].hp * .8)
    assert.ok(run(b, 60, () => b.tally.slain > 0), 'then the towers bite')
  }
})

test('the crew of a ram or a wagon is safe until the vehicle is wrecked, and it rolls at the front', () => {
  for (const vehicle of ['ram', 'wagon'] as const) {
    const b = alone(field([{ kind: 'grunt', count: 24, files: 6, vehicle }]))
    for (const at of [.4, .5, .6]) { raise(b, 'cannon', at, 5); raise(b, 'arrow', at, 5) }
    run(b, 5)
    const q = b.squads.list.find(s => s.vehicle >= 0)!, v = q.vehicle
    const crew = q.slots.filter(i => i >= 0)
    assert.equal(crew.length, 24)
    const left = (i: number) => b.left(i)
    if (vehicle === 'wagon') assert.ok(crew.every(i => left(i) > left(v)), 'the wagon leads')
    let safe = true
    assert.ok(run(b, 150, () => { if (b.crowd.alive[v] && b.crowd.def[v].kind === vehicle && q.count < 24) safe = false; return q.vehicle < 0 }), `the ${vehicle} is wrecked`)
    assert.ok(safe)
  }
})

// ---- building ----------------------------------------------------------------------------------------------------------

/** A tower that closes the only way on the map of the third lesson. */
function plug(b: Battle) {
  const road = b.roads[0]
  for (let i = Math.round(road.n * .3); i < road.n * .8; i++) for (const d of [2, -2, 1, -1, 0]) {
    const p = b.snap(road.x[i] + d, road.z[i])
    if (b.canPlace('arrow', p.x, p.z).ok && b.foresee('arrow', p.x, p.z) === 'crushed') return b.build('arrow', p.x, p.z)!
  }
  throw new Error('the third lesson has a spot that closes the only way')
}

test('anything can be built on any free ground, and only what blocks the way is trampled', () => {
  const b = alone(field([{ kind: 'grunt', count: 240, files: 12 }], {}, 3))
  const road = b.roads[0], doomed = plug(b), away = raise(b, 'barracks', .55, 12)
  let by = null as ReturnType<Battle['build']>
  for (let z = 14; z < b.map.h - 14 && !by; z++) for (let x = 6; x < b.map.w - 6 && !by; x++) {
    const p = b.snap(x, z), d = roadside(b, p.x, p.z)
    if (d > 3 && d < 5 && b.canPlace('arrow', p.x, p.z).ok && b.foresee('arrow', p.x, p.z) === 'clear') by = b.build('arrow', p.x, p.z)
  }
  assert.ok(by, 'one tower is right beside the road')
  assert.equal(b.canPlace('arrow', by.x, by.z).why, 'taken')
  assert.equal(b.canPlace('arrow', b.map.core.x, b.map.core.z).why, 'core')
  assert.ok(road.n > 20)
  assert.ok(run(b, 160, () => !b.byId(doomed.id)), 'the horde runs it over')
  run(b, 160)
  for (const o of [by, away]) assert.equal(b.byId(o.id)?.hp, o.max, 'nobody touches the others')
})

test('a building beside the road pushes the runners aside instead of stopping them', () => {
  const b = alone(field([{ kind: 'grunt', count: 60 }], {}, 13))
  const road = b.roads[0]
  let made = null as ReturnType<Battle['build']>
  for (let i = Math.round(road.n * .3); i < road.n * .7 && !made; i++) { const p = b.snap(road.x[i], road.z[i]); if (b.canPlace('arrow', p.x, p.z).ok && b.foresee('arrow', p.x, p.z) === 'detour') made = b.build('arrow', p.x, p.z) }
  assert.ok(made)
  assert.ok(roadside(b, made.x, made.z) > made.half * .9, 'the road leads round it')
  run(b, 90)
  assert.equal(made.hp, made.max)
  assert.ok(b.tally.leaked + b.tally.slain > 40, 'the horde got past')
})

test('troops leave by an open side of their camp, also after it has been built in', () => {
  const b = field([{ kind: 'grunt', count: 60 }], {}, 13)
  const camp = b.build('barracks', 56.5, 35.5)!, dx = Math.round(Math.sin(camp.turn)), dz = Math.round(Math.cos(camp.turn)), was = camp.turn
  assert.ok(b.build('workshop', camp.x + dx * 5, camp.z + dz * 5))
  run(b, 40)
  assert.notEqual(camp.turn, was)
  assert.ok(b.tally.trained >= 48)
  assert.ok(bodies(b, ALLY).every(i => b.buildings.every(o => Math.abs(b.crowd.x[i] - o.x) > o.half - .4 || Math.abs(b.crowd.z[i] - o.z) > o.half - .4)), 'nobody stands inside a building')
})

test('six towers and nine camps grow for four levels, choose one of two callings and then learn three to five skills', () => {
  assert.deepEqual([...TOWERS], ['arrow', 'flame', 'magic', 'cannon', 'bomb', 'holy'])
  assert.equal(CAMPS.length, 9)
  for (const kind of [...TOWERS, ...CAMPS]) {
    const plan = isTower(kind) ? TOWER_PLANS[kind] : CAMP_PLANS[kind as (typeof CAMPS)[number]], stats = (level: number, spec: number, skills: number[]) => JSON.stringify(isTower(kind) ? towerStats(kind, level, spec, skills, {}) : campStats(kind as (typeof CAMPS)[number], level, spec, skills, {}))
    const grown = [1, 2, 3, 4].map(l => stats(l, 0, []))
    assert.equal(new Set(grown).size, 4, `${kind} improves with every level`)
    assert.equal(plan.callings.length, 2)
    plan.callings.forEach((c, i) => {
      assert.ok(c.skills.length >= 3 && c.skills.length <= 5, `${kind} ${c.name.en} teaches ${c.skills.length} skills`)
      const none = c.skills.map(() => 0), plain = stats(5, i + 1, none)
      c.skills.forEach((s, k) => { for (let r = 1; r <= SKILL_RANKS; r++) assert.notEqual(stats(5, i + 1, none.map((_, j) => (j === k ? r : 0))), plain, `${kind} ${s.name.en}`) })
    })
  }
  const b = field([{ kind: 'grunt', count: 1 }]), t = raise(b, 'arrow', .5, 5)
  run(b, 2)
  for (let l = 2; l <= 4; l++) assert.ok(b.upgrade(t.id))
  assert.equal(b.upgrade(t.id), false, 'the fifth level needs a calling')
  assert.ok(b.upgrade(t.id, 2))
  assert.deepEqual([t.level, t.spec], [5, 2])
  assert.equal(b.upgrade(t.id, 1), false, 'there is no sixth')
  for (let r = 0; r < SKILL_RANKS; r++) assert.ok(b.train(t.id, 0))
  assert.equal(b.train(t.id, 0), false)
})

test('the workshop sharpens weapons and armour; the university strengthens the core and opens new buildings', () => {
  const b = field([{ kind: 'grunt', count: 1 }], { open: ['workshop', 'university', 'arrow', 'barracks'], walls: ['wood'], mines: ['blast'], prep: 1e6 })
  const shop = raise(b, 'workshop', .7, 9), uni = raise(b, 'university', .4, 9), camp = raise(b, 'barracks', .55, 9)
  run(b, 2)
  const learn = (lab: number, id: string) => { assert.ok(b.study(lab, id), id); assert.ok(run(b, 400, () => !b.byId(lab)!.study)) }
  const grow = (o: { id: number }) => { while (b.upgrade(o.id)) run(b, 2) }
  const before = { atk: camp.camp!.atk, hp: camp.camp!.hp, core: b.core.max }
  learn(shop.id, 'weapon'); learn(shop.id, 'armour')
  assert.ok(camp.camp!.atk > before.atk && camp.camp!.hp > before.hp)
  learn(uni.id, 'core-hp')
  assert.ok(b.core.max > before.core)
  assert.equal(b.has('cannon'), false)
  assert.equal(b.build('cannon', 20.5, 40.5), null)
  grow(uni)
  learn(uni.id, 'open-cannon')
  assert.ok(b.has('cannon'))
  for (const [id, check] of [['wall-stone', () => b.hasWall('stone')], ['mine-frost', () => b.hasMine('frost')]] as const) { assert.ok(!check()); learn(uni.id, id); assert.ok(check(), id) }
  // Core attack and defence, mine strength and every kind of camp have studies of their own.
  const topics = RESEARCH.map(r => r.id)
  for (const id of ['core-hp', 'core-power', 'core-guard', 'mine-power', ...CAMPS.map(k => `way-${k}`)]) assert.ok(topics.includes(id), id)
  for (const k of HOUSES) assert.ok(levelDef(11).open.includes(k) || topics.includes(`open-${k}`), `${k} can be opened`)
})

test('studies line up in a lab: each is paid for at once, follows by itself, and is paid back when it is called off', () => {
  const b = field([{ kind: 'grunt', count: 1 }], { open: ['workshop', 'university'], prep: 1e6 }), shop = raise(b, 'workshop', .7, 9), other = raise(b, 'workshop', .4, 9)
  run(b, 2)
  const weapon = RESEARCH.find(r => r.id === 'weapon')!, armour = RESEARCH.find(r => r.id === 'armour')!, start = b.gold
  assert.ok(b.study(shop.id, 'weapon') && b.study(shop.id, 'armour') && b.study(shop.id, 'weapon'))
  assert.deepEqual([shop.study!.id, ...shop.next], ['weapon', 'armour', 'weapon'])
  assert.deepEqual([b.pending('weapon'), b.studies.weapon ?? 0], [2, 0])
  assert.equal(start - b.gold, researchCost(weapon, 1) + researchCost(armour, 1) + researchCost(weapon, 2), 'every rank costs what it would cost on its own')
  // The third rank needs a better lab, and the other workshop keeps its hands off what is under way here.
  assert.deepEqual([b.studyBar(shop, weapon), b.studyBar(other, weapon)], ['level', 'elsewhere'])
  assert.equal(b.study(shop.id, 'weapon') || b.study(other.id, 'weapon'), false)
  // The next one starts in the very step in which the last is done, so that a line takes no longer than its parts.
  const all = [researchTime(weapon, 1), researchTime(armour, 1), researchTime(weapon, 2)].reduce((p, q) => p + q), from = b.clock
  assert.ok(run(b, 400, () => { assert.ok(shop.study || !shop.next.length, 'never idle with something in the line'); return !shop.study }))
  assert.ok(Math.abs(b.clock - from - all) < .1, `${(b.clock - from).toFixed(2)} of ${all.toFixed(2)} seconds`)
  assert.deepEqual([b.studies.weapon, b.studies.armour], [2, 1])
  // Whatever is called off comes back in full, wherever it stood.
  const rich = b.gold
  b.upgrade(shop.id)
  const paid = rich - b.gold
  assert.ok(b.study(shop.id, 'weapon') && b.study(shop.id, 'weapon') && b.study(shop.id, 'armour'))
  run(b, 3)
  assert.equal(b.callOff(shop.id, 5), 0)
  assert.equal(b.callOff(shop.id, 0), researchCost(weapon, 4), 'the later rank is what is given up')
  assert.equal(b.callOff(shop.id, -1), researchCost(weapon, 3))
  assert.deepEqual([shop.study!.id, shop.next.length], ['armour', 0], 'the next one takes its place')
  // A lab that is taken down pays back what it had not finished, and a kept battle keeps the line.
  assert.ok(b.study(shop.id, 'armour'))
  const again = Battle.unpack(b.level, JSON.parse(JSON.stringify(b.pack())))
  assert.deepEqual(again.byId(shop.id)!.next, ['armour'])
  const old = JSON.parse(JSON.stringify(b.pack()))
  for (const o of old.buildings) delete o.next
  assert.deepEqual(Battle.unpack(b.level, old).byId(shop.id)!.next, [], 'battles kept before there was a line can still be taken up')
  const plain = Math.round(shop.spent * .7), back = b.sell(shop.id)
  assert.equal(back, plain + researchCost(armour, 2) + researchCost(armour, 3))
  assert.equal(b.gold, rich - paid + plain)
  // There is an end to every line.
  const uni = raise(b, 'university', .6, 9)
  run(b, 2)
  while (b.upgrade(uni.id)) run(b, 2)
  let n = 0
  for (const r of b.studiesFor('university')) while (b.study(uni.id, r.id)) n++
  assert.deepEqual([n, uni.next.length], [LIMITS.studies + 1, LIMITS.studies])
  assert.ok(b.studiesFor('university').every(r => b.studyBar(uni, r)))
})

test('the core shoots harder and suffers less once it has been studied', () => {
  const siege = (studies: Record<string, number>) => {
    const b = alone(field([{ kind: 'grunt', count: 90 }]))
    b.studies = studies
    run(b, 90, () => b.tally.slain + b.tally.leaked >= 90)
    return { lost: CORE.hp - b.core.hp, slain: b.tally.slain, leaked: b.tally.leaked }
  }
  const plain = siege({}), armed = siege({ 'core-power': 3 }), hard = siege({ 'core-guard': 3 })
  assert.ok(armed.slain > plain.slain * 1.3, `${plain.slain} against ${armed.slain}`)
  assert.equal(hard.leaked, plain.leaked)
  assert.ok(hard.lost < plain.lost * .8)
})

// ---- the hero ----------------------------------------------------------------------------------------------------------

/** A pass closed by a wall across it, with nobody to defend it. */
function barred(grade: number, groups: Block[]) {
  const b = field(groups, {}, 4), road = b.roads[0]
  // The narrowest part of the road.
  let at = 20, least = 99
  for (let i = 16; i < road.n - 16; i++) { const r = b.map.ground.roomAt(road.x[i], road.z[i]); if (r < least) { least = r; at = i } }
  const [p, q] = b.spanWall(road.x[at], road.z[at])
  for (const w of b.planWall(p, q, grade)) assert.ok(b.finish(w))
  b.step()
  return { b: alone(b), x: road.x[at], z: road.z[at] }
}

test('a wall stops the horde without harming it, wears away under the crush and holds longer the better it is', () => {
  const held = WALLS.map((_, grade) => {
    const { b } = barred(grade, [{ kind: 'grunt', count: 150, files: 10 }]), built = b.walls.length
    assert.ok(built >= 2)
    let reached = 0
    assert.ok(run(b, 900, () => { if (!reached && b.walls.some(w => w.hp < w.max * .999)) reached = b.clock; return b.walls.length < built }), `the ${WALLS[grade]} wall gives way`)
    assert.equal(b.tally.slain, 0, 'the wall kills nobody')
    assert.equal(b.tally.leaked, 0, 'nobody slips through')
    const t = b.clock - reached
    assert.ok(run(b, 120, () => b.tally.leaked > 0), 'then they run on to the core')
    assert.ok(b.walls.length <= 2, `${b.walls.length} of ${built} pieces are still standing: nobody came by there`)
    return t
  })
  held.reduce((least, t, i) => { assert.ok(t > least * 1.25, `${WALLS[i]} held ${t.toFixed(0)} s, the one before ${least.toFixed(0)} s`); return t }, 1)
  assert.deepEqual(WALLS, ['wood', 'stone', 'iron', 'mithril'])
  assert.ok(WALL_PLANS.mithril.hp > WALL_PLANS.wood.hp * 10)
})

/** A wall across the first road of a level, as wide as the horde or only a few pieces of it, and the mark on the road where it stands. */
function across(b: Battle, along: number, grade = 0, pieces = 12) {
  const road = b.roads[0], i = Math.round(road.n * along), [p, q] = b.spanWall(road.x[i], road.z[i], pieces)
  for (const w of b.planWall(p, q, grade)) assert.ok(b.finish(w))
  b.step()
  return { built: b.walls.length, line: b.toCore.at(road.x[i], road.z[i]), ...b.dams(p, q) }
}

test('the horde never runs round a wall, however open the ground: it keeps to its road and tears down what stands there', () => {
  const abreast: Block[] = [0, 3].flatMap(at => [-4.9, 4.9].map(lane => ({ kind: 'grunt' as const, count: 72, files: 12, lane, at })))
  for (const [level, along] of [[6, .62], [15, .8], [19, .45], [26, .62], [32, .62], [45, .8]]) {
    const b = alone(field(abreast, {}, level)), before = b.roads.map(r => [...r.x, ...r.z]), { built, line } = across(b, along)
    assert.deepEqual(b.roads.map(r => [...r.x, ...r.z]), before, 'no road changes because of a wall')
    let past = 0
    assert.ok(run(b, 120, () => { past = Math.max(past, bodies(b, FOE).filter(i => b.left(i) < line - 4).length); return b.walls.length < built }), `level ${level}: a piece falls`)
    assert.ok(past < 5, `level ${level}: ${past} got past the wall while all of it stood`)
    run(b, 120, () => bodies(b, FOE).every(i => b.left(i) < line - 4))
    assert.ok(b.walls.length <= 2, `level ${level}: ${b.walls.length} of ${built} pieces are still standing`)
  }
})

test('a short wall holds up everybody who runs into it, and those behind wait their turn instead of slipping past its end', () => {
  const b = alone(field([0, 3, 6].map(at => ({ kind: 'grunt', count: 72, files: 12, at })), {}, 15)), { built, line, gaps } = across(b, .45, 0, 3)
  assert.equal(built, 3)
  assert.ok(gaps > 0, 'the player is told of the room beside it')
  let past = 0
  assert.ok(run(b, 120, () => { past = Math.max(past, bodies(b, FOE).filter(i => b.left(i) < line - 4).length); return b.walls.length < built }))
  assert.ok(past < 5, `${past} slipped past`)
})

test('blocks that meet at a neck behind a wall sort themselves out, instead of all waiting for one another', () => {
  const wave: Block[] = [-4.9, 4.9].map(lane => ({ kind: 'grunt' as const, count: 72, files: 12, lane }))
  wave.push({ kind: 'grunt', count: 72, files: 12, lane: -4.9, at: 3 }, { kind: 'rider', count: 24, files: 6, at: 5 }, { kind: 'grunt', count: 16, files: 2, vehicle: 'ram', at: 8 }, { kind: 'ogre', count: 4, files: 2, at: 11 })
  // A wall at a slant gives way at one end first, which mixes them up. Who gets in whose way there hangs on the moment they set out.
  for (const [level, slant, starts] of [[4, 1, [0, 1, 2]], [5, -1, [4, 5, 6, 7]]] as const) for (const start of starts) {
    const b = alone(field(wave, {}, level)), r = b.roads[0], i = Math.round(r.n / 2), dx = r.x[i + 2] - r.x[i - 2], dz = r.z[i + 2] - r.z[i - 2], k = 11 / Math.hypot(dx, dz) * Math.SQRT1_2
    const ux = (dz + dx * slant) * k, uz = (dz * slant - dx) * k
    for (const w of b.planWall({ x: r.x[i] - ux, z: r.z[i] - uz }, { x: r.x[i] + ux, z: r.z[i] + uz }, 0)) assert.ok(b.finish(w))
    for (let n = 0; n < start; n++) b.step()
    let longest = 0
    assert.ok(run(b, 150, () => { b.core.hp = b.core.max; for (const q of b.squads.list) if (!q.side && q.rem > 8) longest = Math.max(longest, q.stuck); return b.phase === 'won' }), `level ${level}: all of them arrive`)
    assert.ok(longest < 12, `level ${level}, start ${start}: a block stood still for ${longest.toFixed(0)} s`)
  }
})

test('a long column that moves in fits and starts keeps its ranks, and whoever is on his own finds his way out of any corner', () => {
  // Two late waves at once on the longest switchback, with rams and wagons at the head of them.
  const l = levelDef(46, 0, 1.55), wave = l.waves.slice(20, 22).flatMap((w, k) => w.filter(g => !UNITS[g.kind].air).map(g => ({ ...g, at: g.at + k * 20 }))), b = alone(field(wave, {}, 46))
  let most = 0
  run(b, 220, () => {
    b.core.hp = b.core.max
    most = Math.max(most, b.crowd.count[FOE])
    // Skeletons rise in the middle of the crowd, so a few have to find their own way.
    for (const q of b.squads.list) if (!q.side && q.rem > 20 && q.def.kind !== 'skeleton') assert.ok(!q.rush, `a block of ${q.count} broke up ${q.rem.toFixed(0)} m from the core at ${b.clock.toFixed(0)} s`)
    return b.phase === 'won'
  })
  assert.ok(most > 1500, `${most} in the column`)

  // Right up against the rock no way is marked, and the core may lie on the other side of it.
  for (const level of [16, 46, 9]) {
    const b = alone(field([{ kind: 'grunt', count: 1 }], {}, level)), { ground: g, core } = b.map, c = b.crowd
    assert.ok(run(b, 60, () => bodies(b, FOE).length > 0 && b.squads.list[0].ri > 9))
    const q = b.squads.list.find(o => !o.side)!, [i] = bodies(b, FOE)
    let tried = 0
    for (let z = 12; z < g.h - 30; z += .5) for (let x = 6; x < g.w - 6; x += .5) {
      const cell = g.cell(x, z), dx = core.x - x, dz = core.z - z, m = Math.hypot(dx, dz)
      if (b.toCore.next[cell] >= 0 || g.clearAt(x, z) < c.r[i] || g.clearAt(x + dx / m, z + dz / m) > 0 || (tried + Math.floor(x * 7 + z * 13)) % 9) continue
      tried++
      c.x[i] = x; c.z[i] = z; c.vx[i] = c.vz[i] = 0
      assert.ok(run(b, 9, () => { q.rush = true; q.stuck = 20; q.goalX = core.x; q.goalZ = core.z; return b.toCore.next[g.cell(c.x[i], c.z[i])] >= 0 }), `level ${level}: still in the corner at ${x}, ${z}`)
    }
    assert.ok(tried > 3, `level ${level}: ${tried} corners`)
  }
})

test('a spot that is called clear is one: no building there sends the horde another way', () => {
  // Round a lake, over fords and between three roads two ways are often about as long, and a little less room on one of them tips the scales.
  for (const level of [6, 10, 20, 45]) {
    const b = alone(field([{ kind: 'grunt', count: 1 }], {}, level))
    let seed = level * 7919, clear = 0
    const some = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    for (let k = 0; k < 300 && clear < 24; k++) {
      const r = b.roads[Math.floor(some() * b.roads.length)], i = Math.floor(r.n * (.25 + .6 * some())), dx = r.x[i + 1] - r.x[i - 1], dz = r.z[i + 1] - r.z[i - 1], aside = (some() < .5 ? -1 : 1) * (4 + some() * 6) / Math.hypot(dx, dz)
      const kind = (['arrow', 'cannon', 'barracks', 'magic', 'warriors', 'flame'] as const)[clear % 6], p = b.snap(r.x[i] + dz * aside, r.z[i] - dx * aside), was = b.roads
      if (!b.canPlace(kind, p.x, p.z).ok || b.foresee(kind, p.x, p.z) !== 'clear') continue
      assert.ok(b.build(kind, p.x, p.z))
      clear++
      for (const [gate, now] of b.roads.entries()) for (let m = 0; m < now.n; m += 2) assert.ok(nearestOn(was[gate], now.x[m], now.z[m]).distance < 6, `level ${level}: ${kind} number ${clear} at ${p.x}, ${p.z} moved the road`)
    }
    assert.ok(clear > 15, `level ${level}: ${clear} buildings found room`)
  }
})

test('a ram or a wagon that comes in beside the middle of the road is hurled at the core like its crew', () => {
  for (const vehicle of ['ram', 'wagon'] as const) for (const lane of [-5, 5]) {
    const b = alone(field([{ kind: 'grunt', count: 16, files: 2, vehicle, lane }]))
    let left = 0
    assert.ok(run(b, 150, () => { b.core.hp = b.core.max; for (const q of b.squads.list) if (q.vehicle >= 0 && !q.count) left += DT; return b.phase === 'won' }))
    assert.equal(b.tally.leaks[vehicle], 1, `the ${vehicle} hits the core`)
    assert.ok(left < 6, `the ${vehicle} stood about without its crew for ${left.toFixed(0)} s`)
  }
})

test('a crowd is through a wall much sooner than a handful, and shows the player every blow', () => {
  const until = (count: number) => {
    const { b } = barred(1, [{ kind: 'grunt', count, files: 10 }]), built = b.walls.length
    let reached = 0, slams = 0, falls = 0
    b.start()
    while (b.walls.length === built && b.clock < 400) { b.step(); for (const e of b.fx) if (e.k === 'slam') { slams++; reached ||= b.clock } else if (e.k === 'wallfall') falls++; b.fx.length = 0 }
    assert.ok(slams > 0 && slams <= built * 2, `${slams} slams at ${built} pieces`)
    assert.equal(falls, built - b.walls.length)
    return b.clock - reached
  }
  const few = until(24), many = until(120)
  assert.ok(few > many * 1.8, `${few.toFixed(0)} s against ${many.toFixed(0)} s`)
})

test('giants shoulder their way to the front of a blocked horde and tear the wall down much faster', () => {
  const until = (groups: Block[]) => {
    const { b } = barred(1, groups), built = b.walls.length
    let reached = 0, front = 99
    run(b, 400, () => {
      if (!reached && b.walls.some(w => w.hp < w.max * .999)) reached = b.clock
      const gap = (i: number) => Math.min(...b.walls.map(w => Math.hypot(w.x - b.crowd.x[i], w.z - b.crowd.z[i])))
      const ogres = bodies(b, FOE, 'ogre')
      if (ogres.length && b.walls.length) front = Math.min(front, ...ogres.map(i => { const d = gap(i); return bodies(b, FOE, 'grunt').filter(j => gap(j) < d - 1).length }))
      return b.walls.length < built
    })
    return { held: b.clock - reached, front, slain: b.tally.slain }
  }
  const small = until([{ kind: 'grunt', count: 120, files: 10 }]), led = until([{ kind: 'grunt', count: 120, files: 10 }, { kind: 'ogre', count: 2, files: 2, at: 6 }])
  assert.ok(led.held < small.held * .75, `${led.held.toFixed(0)} s against ${small.held.toFixed(0)} s`)
  assert.ok(led.front < 25, `only ${led.front} small ones are left in front of the ogre`)
  assert.equal(led.slain, 0)
})

test('mithril mends itself once it is left alone', () => {
  const { b } = barred(3, [{ kind: 'grunt', count: 1 }])
  for (const w of b.walls) w.hp = w.max * .5
  run(b, 6)
  assert.ok(b.walls.every(w => w.hp > w.max * .55))
  const wood = barred(0, [{ kind: 'grunt', count: 1 }]).b
  for (const w of wood.walls) w.hp = w.max * .5
  run(wood, 6)
  assert.ok(wood.walls.every(w => w.hp === w.max * .5))
})

test('the hero walks over to lay mines and raise walls, which are paid for as they are finished', () => {
  const b = field([{ kind: 'grunt', count: 120, files: 10 }], { prep: 60 }), road = b.roads[0], at = Math.round(road.n * .6), gold = b.gold
  assert.ok(b.orderMine(road.x[at], road.z[at], 'blast'))
  assert.equal(b.gold, gold)
  assert.ok(run(b, 40, () => b.mines.length === 1))
  assert.ok(b.gold < gold)
  const wall = Math.round(road.n * .75), [p, q] = b.spanWall(road.x[wall], road.z[wall])
  assert.ok(b.orderWall(p, q, 0) > 0)
  assert.ok(run(b, 60, () => b.walls.length > 1))
  alone(b)
  assert.ok(run(b, 120, () => !b.mines.length), 'the mine goes off under the horde')
  assert.ok(b.tally.slain > 12, `it took ${b.tally.slain} runners with it`)
  // Each kind of mine does something of its own.
  for (const kind of MINES) {
    const m = alone(field([{ kind: 'grunt', count: 120, files: 10 }]))
    m.mines.push({ id: 900, kind, x: m.roads[0].x[at], z: m.roads[0].z[at], arm: 0, fuse: -1 })
    assert.ok(run(m, 60, () => !m.mines.length), kind)
    if (kind === 'frost') { assert.ok(bodies(m, FOE).filter(i => m.crowd.slowT[i] > 0 || m.crowd.stunT[i] > 0).length > 10); continue }
    run(m, 1.5)
    assert.ok(m.tally.slain > 4, `${kind} slew ${m.tally.slain}`)
  }
})

test('the hero shoots flyers, is left alone off the road, falls in the way of a charge and comes back', () => {
  const sky = field([{ kind: 'bat', count: 20, files: 5 }])
  run(sky, 60, () => sky.tally.slain > 3)
  assert.ok(sky.tally.slain > 3)

  const safe = field([{ kind: 'grunt', count: 200, files: 10 }], {}, 13), spot = raise(safe, 'arrow', .5, 9)
  safe.sell(spot.id)
  safe.crowd.x[safe.hero.i] = spot.x; safe.crowd.z[safe.hero.i] = spot.z
  run(safe, 70)
  assert.ok(safe.hero.i >= 0)
  assert.equal(safe.crowd.hp[safe.hero.i], safe.hero.max, 'nobody turns aside for the hero')

  const b = field([{ kind: 'grunt', count: 300, files: 12 }]), road = b.roads[0], at = Math.round(road.n * .4)
  b.crowd.x[b.hero.i] = road.x[at]; b.crowd.z[b.hero.i] = road.z[at]
  assert.ok(run(b, 60, () => b.hero.i < 0), 'the hero is run down')
  assert.ok(Math.abs(b.hero.away - HERO.respawn) < 1)
  assert.equal(b.moveHero(20, 40), false)
  assert.ok(run(b, HERO.respawn + 2, () => b.hero.i >= 0))
  assert.ok(Math.hypot(b.crowd.x[b.hero.i] - b.map.core.x, b.crowd.z[b.hero.i] - b.map.core.z) < 8, 'beside the core')
})

test('the hero walks round whatever is built across his way, and stops where he can get no nearer', () => {
  const b = field([], { prep: 1e4 }), { hero, crowd: c } = b, road = b.roads[0], far = Math.round(road.n * .5), goal = { x: road.x[far], z: road.z[far] }, off = () => Math.hypot(c.x[hero.i] - goal.x, c.z[hero.i] - goal.z)
  assert.ok(b.moveHero(goal.x, goal.z))
  run(b, 1)
  // A camp right across the way he is on.
  const way = hero.route!, ahead = b.snap(way.x[hero.ri + 7], way.z[hero.ri + 7])
  assert.ok(b.build('barracks', ahead.x, ahead.z), 'there is room for it')
  assert.ok(run(b, 20, () => !hero.route))
  assert.ok(off() < 1.5, `he ends ${off().toFixed(1)} m from where he was sent`)
  // Up against a wall of that camp he cannot reach the very spot. He does not run on the spot for ever.
  const camp = b.buildings[0]
  assert.ok(b.moveHero(camp.x + camp.half + .1, camp.z))
  assert.ok(run(b, 20, () => !hero.route))
  assert.ok(Math.hypot(c.x[hero.i] - camp.x - camp.half, c.z[hero.i] - camp.z) < 1.6)
})

test('flying troops are trained beforehand and wait until something flies in', () => {
  const b = alone(field([{ kind: 'grunt', count: 120, files: 10 }, { kind: 'bat', count: 40, files: 8, at: 12 }], { prep: 18 }))
  const camps = (['balloons', 'eagles', 'griffins'] as const).map((k, i) => raise(b, k, .45 + i * .12, 9))
  run(b, 18 + 11)
  assert.ok(b.crowd.count[FOE] > 0 && !b.crowd.count[FOE_AIR])
  assert.ok(b.squads.list.every(q => !q.air || !q.side || q.mode !== 'charge'), 'none of them leaves for runners on the ground')
  assert.ok(b.crowd.count[ALLY_AIR] + camps.reduce((s, c) => s + c.stock, 0) > 12, 'but they are ready')
  assert.ok(run(b, 60, () => b.squads.list.some(q => q.side && q.air && q.mode === 'charge')), 'bats bring them out')
  assert.ok(run(b, 60, () => b.tally.byTroops > 0))
  for (const k of ['balloons', 'eagles', 'griffins'] as const) assert.ok(UNITS[campStats(k, 1, 0, [], {}).unit].air)
})

test('flyers ignore walls and roads and fly straight at the core', () => {
  const b = alone(field([{ kind: 'bat', count: 30, files: 6 }], {}, 16)), start = b.map.gates[0], { core } = b.map
  run(b, 9)
  const line = Math.hypot(core.x - start.x, core.z - start.z)
  for (const i of bodies(b, FOE_AIR)) {
    const off = Math.abs((b.crowd.x[i] - start.x) * (core.z - start.z) - (b.crowd.z[i] - start.z) * (core.x - start.x)) / line
    assert.ok(off < 6, `a bat is ${off.toFixed(1)} m off the straight line`)
  }
  assert.ok(run(b, 60, () => b.tally.leaked > 0))
})

// ---- the whole game ----------------------------------------------------------------------------------------------------

test('the same level always plays out the same, and a kept battle goes on where it was left', () => {
  const play = (b: Battle, bot: Bot, until: number) => { while (b.phase === 'playing' && b.clock < until) { bot.step(DT); b.step(); b.fx.length = 0 } return [b.wave, Math.round(b.gold * 100), b.core.hp, b.tally.slain, b.tally.fallen, b.buildings.length] }
  const a = new Battle(levelDef(12)), c = new Battle(levelDef(12))
  a.start(); c.start()
  assert.deepEqual(play(a, new Bot(a), 200), play(c, new Bot(c), 200))
  const kept = JSON.parse(JSON.stringify(a.pack())), d = Battle.unpack(levelDef(12), kept)
  assert.deepEqual([d.wave, Math.round(d.gold), d.buildings.length, d.walls.length], [a.wave, Math.round(a.gold), a.buildings.length, a.walls.length])
  assert.deepEqual(d.buildings.map(o => [o.kind, o.level, o.spec, Math.round(o.hp)]), a.buildings.map(o => [o.kind, o.level, o.spec, Math.round(o.hp)]))
  // Runners in the field form up again at the gates, soldiers are back in their camps.
  const foes = (b: Battle) => b.crowd.count[FOE] + b.crowd.count[FOE_AIR] + b.queue.reduce((s, g) => s + g.count + (g.vehicle ? 1 : 0), 0)
  assert.equal(foes(d), foes(a))
  d.step()
  assert.equal(d.phase, 'playing')
})

test('a kept battle is not taken up again once its level has moved to another map', () => {
  const kept = (level: number) => { const b = new Battle(levelDef(level)); b.start(); b.callWave(); run(b, 2); return JSON.parse(JSON.stringify(b.pack())) as Saved }
  const a = kept(21), b = kept(22)
  assert.ok(goesOn(a, levelDef(21)) && goesOn(b, levelDef(22)))
  assert.ok(!goesOn({ ...a, map: a.map! + 1 }, levelDef(21)))
  // The first version did not write down the map. Some of its levels have another one by now.
  delete a.map; delete b.map
  assert.ok(goesOn(a, levelDef(21)) && !goesOn(b, levelDef(22)))
})

test('the crystal in the corner fills the purse for as long as a battle lasts, and a kept battle keeps the gold', () => {
  const b = new Battle(levelDef(12)), gold = b.gold
  b.start()
  assert.equal(b.windfall(), 999_999)
  assert.equal(b.gold, gold + 999_999)
  assert.equal(Battle.unpack(levelDef(12), JSON.parse(JSON.stringify(b.pack()))).gold, b.gold)
  b.phase = 'won'
  assert.equal(b.windfall(), 0)
  assert.equal(b.gold, gold + 999_999)
})

test('a map built full of camps keeps its order: a few of them at a time look for a new parade ground, and no two share one', () => {
  const b = alone(new Battle(endlessDef(1)))
  b.start()
  for (let z = 3, k = 0; z < b.map.h - 2; z++) for (let x = 2; x < b.map.w - 1; x++) {
    const kind = CAMPS[k % CAMPS.length], p = b.snap(x, z)
    if (!b.canPlace(kind, p.x, p.z).ok || b.foresee(kind, p.x, p.z) !== 'clear') continue
    if (b.gold < 1e5) b.windfall()
    assert.ok(b.build(kind, p.x, p.z), kind)
    k++
  }
  const camps = () => b.buildings.filter(o => o.camp)
  assert.ok(camps().length > 100, `${camps().length} camps`)
  // Count the searches of every step while all of them settle.
  const inside = b as unknown as { findPost(o: unknown): unknown }, search = inside.findPost
  let now = 0, most = 0
  inside.findPost = function (o) { now++; return search.call(this, o) }
  const settle = () => { for (let i = 0; i < 60; i++) { now = 0; b.step(); b.fx.length = 0; most = Math.max(most, now) } return camps().every(o => o.raise > 0 || o.posted === b.map.ground.version) }
  while (camps().some(o => o.raise > 0)) assert.ok(settle(), 'every camp has looked at the ground')
  assert.ok(b.sell(camps()[40].id))
  assert.ok(settle(), 'a gap in the rows is noticed by everyone')
  assert.ok(most > 0 && most <= 20, `${most} searches in one step`)
  const ranks = camps().filter(o => o.post).map(o => {
    const p = o.post!, d = UNITS[o.camp!.unit], places: [number, number][] = []
    for (let f = 0; f < p.files; f++) for (let r = 0; r < p.rows; r++) { const lat = (f - (p.files - 1) / 2) * d.gapF, back = r * d.gapR; places.push([p.x - p.dx * back + p.dz * lat, p.z - p.dz * back - p.dx * lat]) }
    return { o, d, places }
  })
  assert.ok(ranks.length > 20, `${ranks.length} parades`)
  for (const [i, p] of ranks.entries()) for (const q of ranks.slice(i + 1)) if (!!p.d.air === !!q.d.air && Math.hypot(p.o.post!.x - q.o.post!.x, p.o.post!.z - q.o.post!.z) < 24)
    for (const [x, z] of p.places) for (const [u, v] of q.places) assert.ok(Math.hypot(x - u, z - v) > p.d.r + q.d.r, `${p.o.kind} and ${q.o.kind} stand in each other`)
})

test('the last runner decides the level', () => {
  const lost = alone(field([{ kind: 'golem', count: 12, files: 2 }]))
  run(lost, 200)
  assert.deepEqual([lost.phase, lost.core.hp, lost.stars], ['lost', 0, 0])
  const won = alone(field([{ kind: 'grunt', count: 20 }]))
  raise(won, 'arrow', .8, 5); raise(won, 'arrow', .7, 5)
  run(won, 200)
  assert.deepEqual([won.phase, won.stars], ['won', 3])
})

/** A pupil who does what the coach says, one thing a second, and nothing else. Tells how many steps were finished. */
function follow(b: Battle, lesson: Lesson) {
  const seen = nothingSeen(), road = b.roads[0], spot = (k: number) => ({ x: road.x[k], z: road.z[k] })
  let i = 0, since = 0
  for (let t = 0; i < lesson.steps.length && b.phase !== 'won' && b.phase !== 'lost' && t < 600 / DT; t++) {
    const s = lesson.steps[i]
    if (!s.hold) b.start()
    if (s.until ? s.until(b, seen) : since > 3) { i++; since = 0; continue }
    if (t % 30 === 0) {
      const point = pointAt(s, b), pin = s.pin?.(b), house = pin && b.buildings.find(o => o.x === pin.x && o.z === pin.z)
      if (point?.startsWith('wall-')) { const at = pin ?? spot(Math.round(road.n * .52)), [p, q] = b.spanWall(at.x, at.z); if (!b.hero.work.length) b.orderWall(p, q, WALLS.indexOf(point.slice(5) as never)) }
      else if (point?.startsWith('mine-')) { const at = pin ?? spot(Math.round(road.n * (.42 + .05 * (b.tally.mines % 4)))); b.orderMine(at.x, at.z, point.slice(5) as never) }
      else if (point?.startsWith('stance-')) { for (const o of b.buildings) if (o.camp) b.order(o.id, point.slice(7) as Stance) }
      else if (point?.startsWith('order-')) { const foe = b.squads.list.find(q => !q.side && q.count); if (foe || point === 'order-drums') b.give(point.slice(6) as Command, foe?.x, foe?.z) }
      else if (point === 'call') b.callWave()
      else if (point && point !== 'speed') {
        const at = pin ?? siteFor(b, point as BuildKind)!, p = b.snap(at.x, at.z), way = b.foresee(point as BuildKind, p.x, p.z)
        seen.ghosts.add(way)
        assert.ok(pin || b.has(point as BuildKind), `${point} can be built`)
        if (way !== 'crushed') b.build(point as BuildKind, p.x, p.z)
      } else if (house) {
        if (house.kind === 'university' || house.kind === 'workshop') { const topic = b.studiesFor(house.kind).find(r => b.study(house.id, r.id)); assert.ok(topic || house.study || house.raise > 0, `something to study in the ${house.kind}`) }
        else if (house.spec) b.train(house.id, 0)
        else b.upgrade(house.id, 1)
      } else if (!point) { seen.panned = true; seen.walked += 1 }
    }
    since += DT
    b.step()
    for (const e of b.fx) { if (e.k !== 'die' && e.k !== 'shoot') seen.events.add(e.k); if (e.k === 'boom' && e.kind?.startsWith('mine')) seen.events.add('mineboom') }
    b.fx.length = 0
  }
  return i
}
test('every lesson can be learnt by doing just what it says, and is won even by a careless player', () => {
  assert.equal(LESSONS.length, PER_TIER)
  for (const [i, lesson] of LESSONS.entries()) {
    assert.ok(lesson.aim.zh && lesson.aim.en && lesson.steps.length >= 2, `lesson ${i + 1}`)
    const pupil = new Battle(levelDef(i + 1)), done = follow(pupil, lesson)
    assert.equal(done, lesson.steps.length, `lesson ${i + 1} stops at step ${done + 1}: ${lesson.steps[done]?.say.en} (wave ${pupil.wave}, gold ${Math.floor(pupil.gold)}, ${pupil.phase})`)
    const b = new Battle(levelDef(i + 1)), bot = new Bot(b, { skill: .1, walls: false, labs: false })
    b.start()
    while (b.phase === 'playing' && b.clock < 900) { bot.step(DT); b.step(); b.fx.length = 0 }
    assert.equal(b.phase, 'won', `lesson ${i + 1} ${b.level.title.en}`)
  }
})

test('hundreds clash at once in an ordinary level, and an automatic player holds it', () => {
  const b = new Battle(levelDef(12)), bot = new Bot(b)
  b.start()
  while (b.phase === 'playing' && b.clock < 900) { bot.step(DT); b.step(); b.fx.length = 0 }
  assert.equal(b.phase, 'won')
  assert.ok(b.tally.most > 700, `${b.tally.most} in the field at once`)
  assert.ok(b.tally.byTroops > b.tally.slain * .4, 'most of the horde is met by troops')
  assert.ok(b.clock > 540 && b.clock < 660)
})

// ---- the stand-in ------------------------------------------------------------------------------------------------------

/** Plays on with the stand-in, and with a plain player beside it if there is one. */
function watch(b: Battle, pilot: Autopilot, until: number, each?: () => void, player?: Bot) {
  if (b.phase === 'ready') b.start()
  while (b.phase === 'playing' && b.clock < until) { pilot.step(DT); player?.step(DT); b.step(); b.fx.length = 0; each?.() }
}
const heroAt = (b: Battle) => ({ x: b.crowd.x[b.hero.i], z: b.crowd.z[b.hero.i] })

test('the stand-in takes over everything, only the building or only the hero, and leaves the rest to the player', () => {
  const tried = (mode: AutoMode) => {
    const b = new Battle(levelDef(14)), pilot = new Autopilot(b), home = heroAt(b)
    let walked = 0
    pilot.lead(mode)
    watch(b, pilot, 150, () => { if (b.hero.i >= 0) walked = Math.max(walked, Math.hypot(heroAt(b).x - home.x, heroAt(b).z - home.z)) })
    return { builds: b.buildings.length > 3, leads: walked > 8 }
  }
  assert.deepEqual(AUTO_MODES.map(m => [m, tried(m)]), [
    ['off', { builds: false, leads: false }], ['all', { builds: true, leads: true }], ['build', { builds: true, leads: false }], ['hero', { builds: false, leads: true }],
  ])
})

test('the player can step in at any time: a tool in hand stops the spending, and the hero stays where he was sent for a while', () => {
  const b = new Battle(levelDef(14)), pilot = new Autopilot(b), { core } = b.map
  pilot.lead('all')
  pilot.busy = true
  watch(b, pilot, 10)
  assert.equal(b.buildings.length, 0, 'the gold may be meant for what the player holds')
  pilot.busy = false
  watch(b, pilot, 14)
  assert.ok(b.buildings.length > 0)
  // What the player takes down stays down, and the gold for it is not gone at once.
  const [old] = b.buildings
  pilot.clear(old)
  b.sell(old.id)
  const { gold } = b
  watch(b, pilot, b.clock + 3)
  assert.ok(b.gold >= gold)
  watch(b, pilot, 60)
  assert.ok(b.buildings.length > 1 && b.buildings.every(o => Math.max(Math.abs(o.x - old.x), Math.abs(o.z - old.z)) > o.half + old.half - .2))
  // Sent somewhere, he goes there and waits. Later he is led again.
  const spot = { x: core.x + 12, z: core.z - 6 }, off = () => Math.hypot(heroAt(b).x - spot.x, heroAt(b).z - spot.z)
  assert.ok(b.moveHero(spot.x, spot.z))
  pilot.yield()
  watch(b, pilot, b.clock + 9)
  assert.ok(off() < 2, `${off().toFixed(1)} m from where he was sent`)
  let gone = false
  watch(b, pilot, b.clock + 40, () => { gone ||= off() > 6 })
  assert.ok(gone, 'he goes back to work')
  // With the keys held he is the player's as well.
  b.hero.px = 1
  watch(b, pilot, b.clock + 2)
  assert.equal(b.hero.route, null)
})

test('a wall is judged by how many of the roads it bars, and the stand-in puts his own where the towers reach', () => {
  let some = 0, all = 0
  for (const [level, along] of [[7, .5], [12, .3], [14, .6], [16, .5], [22, .3], [25, .4], [32, .7], [47, .3]]) {
    const gates = levelDef(level).map.gates ?? 1
    let barred = 0, met = 0
    for (let gate = 0; gate < gates; gate++) {
      const b = alone(field([{ kind: 'grunt', count: 24, files: 8, gate }], {}, level)), { ways, gaps } = across(b, along, 3)
      assert.equal(gaps, 0, `level ${level}: a wall laid with one tap leaves no room beside it`)
      barred = ways
      if (run(b, 60, () => b.squads.list.some(q => q.leaning))) met++
    }
    assert.equal(met, barred, `level ${level} at ${along}: ${barred} of ${gates} roads were to be barred, and on ${met} the horde runs into the wall`)
    if (barred < gates) some++; else all++
  }
  assert.ok(some > 1 && all > 1, `${all} walls bar every road, ${some} only a part`)
  const open = new Battle(levelDef(14)), aside = { x: 4, z: open.map.core.z }
  assert.ok(open.roads.every(r => nearestOn(r, aside.x, aside.z).distance > 12))
  assert.equal(open.dams(aside, { x: 8, z: aside.z }).ways, 0, 'a wall beside the road stops nobody')

  let walls = 0, mines = 0, held = 0
  for (const level of [18, 19]) {
    const b = new Battle(levelDef(level)), pilot = new Autopilot(b)
    pilot.lead('all')
    watch(b, pilot, 620, () => { if (b.walls.some(w => w.hurt < .1)) held += DT })
    walls += b.tally.walls
    mines += b.tally.mines
  }
  assert.ok(walls > 5 && held > 5, `${walls} pieces of wall, which kept the horde busy for ${Math.round(held)} s`)
  assert.ok(mines > 5, `${mines} mines`)
})

test('the stand-in holds an ordinary level, also when it takes over half-way or only leads the hero of a plain player', () => {
  const whole = new Battle(levelDef(12)), pilot = new Autopilot(whole)
  pilot.lead('all')
  watch(whole, pilot, 900)
  assert.equal(whole.phase, 'won')
  assert.ok(whole.core.hp > whole.core.max * .5, `${Math.round(whole.core.hp)} left`)

  const b = new Battle(levelDef(13)), player = new Bot(b, { walls: false }), helper = new Autopilot(b)
  helper.lead('hero')
  watch(b, helper, 300, undefined, player)
  helper.lead('all')
  watch(b, helper, 900)
  assert.equal(b.phase, 'won')

  // With more gold than it could ever need it keeps its head.
  const rich = new Battle(levelDef(11)), spender = new Autopilot(rich)
  rich.windfall()
  spender.lead('all')
  watch(rich, spender, 200)
  assert.ok(rich.buildings.length > 40 && rich.buildings.length <= 66, `${rich.buildings.length} buildings`)
  assert.ok(rich.buildings.some(o => o.kind === 'university' && o.level > 1))
})

test('the stand-in saves up for a camp of flyers when an airship or a drake is on its way', () => {
  const begin = (kind: 'airship' | 'drake' | 'runner') => {
    const group = { at: 0, files: 2, gate: 0, lane: 0 }, waves = [[{ ...group, kind: 'grunt' as const, count: 10 }], [{ ...group, kind, count: 2 }]]
    // Enough for a tower, but not for the cheapest of those camps, as a little is left aside for the hero.
    const b = new Battle({ ...levelDef(21), gold: 110, prep: 60, waves }), pilot = new Autopilot(b), first: string[] = []
    pilot.lead('build')
    watch(b, pilot, 8)
    first.push(...b.buildings.map(o => o.kind))
    b.gold += 90
    watch(b, pilot, 12)
    return [first, b.buildings.map(o => o.kind)]
  }
  for (const kind of ['airship', 'drake'] as const) assert.deepEqual(begin(kind), [[], ['balloons']], kind)
  assert.ok(begin('runner')[0].length > 0, 'otherwise it builds at once')
})

// ---- models ------------------------------------------------------------------------------------------------------------

test('every unit, building, wall and mine has a model with the joints the game asks for', () => {
  const shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/horde-rush/sculpts.generated.json', import.meta.url), 'utf8')) as Shapes, lib = new ModelLibrary(shapes)
  for (const kind of Object.keys(UNITS)) {
    assert.ok(lib.has(kind), kind)
    const far = lib.body(kind, .12), close = lib.body(kind)
    assert.ok(close.attributes.aLimb && far.attributes.position.count > 0, kind)
    assert.ok(far.index!.count < close.index!.count, `${kind} is simpler from afar`)
  }
  for (const name of [...WALLS.map(w => `wall-${w}`), ...MINES.map(m => `mine-${m}`), 'core', 'gate', 'porch', 'gem', 'legionshield']) assert.ok(lib.has(name), name)
  lib.dispose()
})

test('a building gets a look of its own at every level and in either calling, and grows with it', () => {
  const lib = new ModelLibrary(JSON.parse(readFileSync(new URL('../src/web/minigames/horde-rush/sculpts.generated.json', import.meta.url), 'utf8')) as Shapes)
  const height = (kind: string, joints: string[]) => { const g = lib.still(kind, joints); g.computeBoundingBox(); return g.boundingBox!.max.y }
  for (const kind of HOUSES) {
    const grows = isTower(kind) || isCamp(kind), steps: [number, number][] = [[1, 0], [2, 0], [3, 0], [4, 0], ...(grows ? [[5, 1], [5, 2]] as [number, number][] : [])]
    const looks = steps.map(([level, spec]) => partsOf(kind, level, spec, lib)), tall = looks.map(l => Math.max(height(kind, l.base), l.head ? height(kind, l.head) : 0))
    looks.forEach((l, i) => {
      const name = `${kind} at ${steps[i].join(':')}`
      assert.ok(l.base.length > 0, name)
      assert.equal(!!l.head, isTower(kind), `${name}: only towers have a head`)
      const faces = triangles(lib.still(kind, l.base)) + (l.head ? triangles(lib.still(kind, l.head)) : 0)
      assert.ok(faces <= 1500, `${name} has ${faces} faces`)
    })
    assert.equal(new Set(looks.map(l => [...l.base, ...(l.head ?? [])].join())).size, looks.length, `${kind} looks different each time`)
    assert.ok(tall[0] < tall[1] && tall[1] < tall[2] && tall[2] < tall[3], `${kind} grows: ${tall.map(t => t.toFixed(1)).join(', ')}`)
  }
  // The gate through which soldiers leave is dressed like the camp, and the court of the core shows what has been studied.
  assert.ok([1, 2, 3, 4].every(level => partsOf('porch', level, 0, lib).base.length > 0) && partsOf('porch', 5, 2, lib).base.length > 0)
  assert.deepEqual(courtOf({}), ['base'])
  assert.deepEqual(courtOf({ 'core-hp': 5, 'core-power': 3 }), ['base', 'hp1', 'hp2', 'hp3', 'power1', 'power2'])
  for (const joint of courtOf({ 'core-hp': 5, 'core-guard': 5, 'core-power': 5 })) assert.ok(lib.has('core', joint), joint)
  // Every level of a camp puts something on its soldiers, and the hero's studies do so for the hero.
  for (const kind of ALLY_KINDS) for (const level of ACES.includes(kind as AceKind) ? [2, 3, 4] : [2, 3, 4, 5]) {
    const joints = lib.joints(kind)
    assert.ok(kitted(joints, level).length > kitted(joints, level - 1).length, `${kind} at ${level}`)
  }
  assert.equal(heroKit({}), 1)
  assert.equal(heroKit({ 'hero-power': 4, 'hero-life': 4 }), 5)
  lib.dispose()
})

test('animals live on every map, each kind where it belongs and none of them near a road', () => {
  const lib = new ModelLibrary(JSON.parse(readFileSync(new URL('../src/web/minigames/horde-rush/sculpts.generated.json', import.meta.url), 'utf8')) as Shapes)
  for (let id = 1; id <= LEVEL_COUNT; id += 1) {
    const { map: spec } = levelDef(id), map = buildMap(spec), lay = layOf(map), homes = homesOn(map, lay), life = new Critters(map, lay, homes, [], new Rng(id))
    assert.ok(homes.length >= 4, `level ${id} has ${homes.length} homes`)
    homes.forEach((o, i) => {
      const road = Math.min(...map.roads.map(r => nearestOn(r, o.x, o.z).distance)) - o.r
      assert.ok(road >= ASIDE - .01, `level ${id}: the ${o.place} is ${road.toFixed(1)} m from a road`)
      assert.equal(lay.lakeAt(o.x, o.z) < 0, o.place === 'pond', `level ${id}: ${o.place}`)
      for (const p of homes.slice(i + 1)) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > o.r + p.r, `level ${id}: two homes in one place`)
    })
    const kinds = new Set(life.all.map(a => a.kind))
    for (const kind of kinds) assert.ok(lib.has(kind) && ['body', 'head'].every(j => lib.has(kind, j)), kind)
    for (const kind of ['hen', 'dog', 'cat', 'bird', 'sheep', 'cow'] as Beast[]) assert.ok(kinds.has(kind) || map.biome === 'volcano' || map.biome === 'desert' || homes.filter(o => o.place === 'pasture').length < 2, `level ${id} has no ${kind}`)
    if (homes.some(o => o.place === 'pond')) assert.ok(kinds.has(map.biome === 'snow' ? 'penguin' : 'duck'), `level ${id} has an empty pond`)
    assert.ok(kinds.size >= 6 && life.all.length <= 46, `level ${id}: ${life.all.length} animals of ${kinds.size} kinds`)
  }
  lib.dispose()
})

test('animals play at home, run from the horde and from buildings, and come back when it is quiet', () => {
  const map = buildMap(levelDef(11).map), lay = layOf(map), homes = homesOn(map, lay), life = new Critters(map, lay, homes, homes.map(o => ({ x: o.x + o.r, z: o.z, r: .6 })), new Rng(5))
  const seen = new Map<Beast, Set<string>>(), went = new Map<Critter, number>(), last = new Map<Critter, { x: number; z: number }>()
  const wet = (a: Critter) => lay.lakeAt(a.x, a.z) < 0, away = (a: Critter) => { const c = life.companies.find(o => o.all.includes(a))!; return Math.hypot(a.x - c.x, a.z - c.z) - c.r }
  for (let t = 0; t < 90 * 30; t++) {
    life.live(DT, null)
    for (const a of life.all) {
      const p = last.get(a) ?? { x: a.x, z: a.z }
      went.set(a, (went.get(a) ?? 0) + Math.hypot(a.x - p.x, a.z - p.z)); last.set(a, { x: a.x, z: a.z })
      assert.ok(Number.isFinite(a.x + a.y + a.z + a.yaw + a.phase))
      if (!seen.has(a.kind)) seen.set(a.kind, new Set())
      seen.get(a.kind)!.add(a.act)
      assert.ok(away(a) < (a.act === 'fly' ? 6 : 2.5), `a ${a.kind} is ${away(a).toFixed(1)} m from home (${a.act})`)
      if (a.act !== 'fly') assert.equal(wet(a), a.kind === 'duck', `a ${a.kind} in the wrong element`)
    }
  }
  for (const [a, d] of went) assert.ok(d > 4, `a ${a.kind} only went ${d.toFixed(1)} m in a minute and a half`)
  for (const [kind, acts] of seen) assert.ok(acts.size >= 4 || NATURE[kind].habits.length < 4, `a ${kind} only does ${[...acts]}`)
  assert.ok(seen.get('peacock')!.has('show') && seen.get('duck')!.has('dive') && seen.get('squirrel')!.has('hide') && seen.get('bird')!.has('fly') && seen.get('cat')!.has('sit'))

  // A block of the horde comes by the sheep. Everybody makes off, and is home again when it has passed.
  const c = life.companies.find(o => o.place === 'pasture')!, foe = { x: c.x + 2, z: c.z }, none = new Int32Array(4)
  const crowd = { found: none, x: [foe.x], z: [foe.z], r: [.4], around: (layer: number, x: number, z: number, reach: number) => layer === FOE && Math.hypot(foe.x - x, foe.z - z) < reach + .4 ? 1 : 0 } as unknown as Crowd
  const near = () => Math.min(...c.all.filter(a => a.act !== 'fly').map(a => Math.hypot(a.x - foe.x, a.z - foe.z))), before = near()
  for (let t = 0; t < 4 * 30; t++) life.live(DT, crowd)
  assert.ok(c.all.every(a => a.fear > 0), 'everybody is afraid')
  assert.ok(near() > Math.max(before, 3), `the nearest is ${near().toFixed(1)} m from the horde, before it was ${before.toFixed(1)}`)
  assert.ok(c.all.every(a => a.kind !== 'bird' || (a.act === 'fly' && a.y > 2)), 'the birds are in the air')
  for (let t = 0; t < 40 * 30; t++) life.live(DT, null)
  assert.ok(c.all.every(a => a.fear <= 0 || a.act === 'hide' || a.act === 'run') && c.all.every(a => away(a) < 2.5 || a.act === 'fly'), 'and back again')
  // A blast frightens those who are near it and nobody else.
  for (const a of life.all) a.fear = 0
  life.scare(c.x, c.z, 4)
  assert.ok(c.all.some(a => a.fear > 0) && life.companies.every(o => o === c || o.all.every(a => a.fear <= 0)))

  // A house goes up in the middle of their home.
  const box = { id: 999, x: c.x, z: c.z, hx: 2.5, hz: 2.5 }
  map.ground.addBox(box)
  for (let t = 0; t < 8 * 30; t++) life.live(DT, null)
  assert.ok(c.all.every(a => a.act === 'fly' || Math.abs(a.x - box.x) > box.hx || Math.abs(a.z - box.z) > box.hz), 'nobody is left inside the house')
})

// ---- the wrath of the giants, and the horde's special troops ---------------------------------------------------------------

/** Lets a battle run and tells what happens, until something is true or the time is up. */
function observe(b: Battle, seconds: number, see: (e: Fx) => void, done?: () => boolean) {
  if (b.phase === 'ready') b.start()
  for (let i = 0; i < seconds / DT && b.phase === 'playing'; i++) { b.fx.length = 0; b.step(); for (const e of b.fx) see(e); if (done?.()) return true }
  return !done
}
const within = (b: Battle, layer: number, x: number, z: number, r: number) => bodies(b, layer).filter(i => Math.hypot(b.crowd.x[i] - x, b.crowd.z[i] - z) < r)

test('giants strike on their own account: the ground shows where, and then everybody in the circle suffers', () => {
  for (const [kind, blow] of [['ogre', 'sweep'], ['golem', 'slam'], ['titan', 'stomp'], ['overlord', 'blaze']] as const) {
    const plan = WRATH[kind]!.find(s => s.k === blow)!, b = alone(field([{ kind, count: 1 }], {}, 6)), { crowd: c } = b
    for (const at of [.42, .5, .58]) { const camp = raise(b, 'barracks', at, 5); b.upgrade(camp.id); b.upgrade(camp.id) }
    b.start()
    let warned = 0, struck = 0, spared = 0
    for (let s = 0; s < 120 / DT && !struck && b.phase === 'playing'; s++) {
      const o = b.omens.find(p => p.k === blow && p.by >= 0)
      if (o) warned = Math.max(warned, o.left)
      const inside = o && o.left <= DT ? within(b, ALLY, o.x, o.z, o.r * .9).map(i => ({ i, hp: c.hp[i], gen: c.gen[i] })) : []
      b.fx.length = 0
      b.step()
      if (!b.fx.some(e => e.k === 'blow' && e.kind === blow)) continue
      if (inside.length < 3) continue
      struck = inside.length
      spared = inside.filter(p => c.alive[p.i] && c.gen[p.i] === p.gen && c.hp[p.i] >= p.hp).length
    }
    assert.ok(struck >= 3, `the ${kind} hits ${struck} soldiers at once`)
    assert.equal(spared, 0, `nobody in the circle of a ${blow} gets away with it`)
    assert.ok(warned > plan.wind - .1 && warned <= plan.wind + DT, `a ${blow} is announced ${warned.toFixed(2)} s ahead`)
  }
  // The bigger the giant, the bigger the circle.
  const reach = (kind: 'ogre' | 'golem' | 'titan') => Math.max(...WRATH[kind]!.map(s => s.r))
  assert.ok(reach('ogre') < reach('golem') && reach('golem') < reach('titan'))
})

test('a giant that falls or reels while it winds up does not strike, but what has left its hand lands all the same', () => {
  const late: Block = { kind: 'grunt', count: 1, at: 600 }, b = alone(field([{ kind: 'golem', count: 1 }, late], {}, 6)), { crowd: c } = b
  for (const at of [.35, .45, .55, .65]) raise(b, 'balloons', at, 6)
  const rock = (flying: boolean) => b.omens.find(o => o.k === 'rock' && o.by >= 0 !== flying)
  assert.ok(observe(b, 90, () => {}, () => !!rock(false)), 'it takes a rock in its hands')
  c.stunT[rock(false)!.by] = 1
  let blows = 0
  observe(b, .9, e => { if (e.k === 'blow') blows++ })
  assert.equal(blows, 0, 'a stunned golem lets its rock drop')
  assert.ok(observe(b, 60, () => {}, () => !!rock(true)), 'the next one flies')
  const { x, z } = rock(true)!
  hurt(b, bodies(b, FOE)[0], 1e6, 'blast')
  assert.equal(bodies(b, FOE).length, 0)
  const falls: Fx[] = []
  while (b.omens.length) { b.fx.length = 0; b.step(); falls.push(...b.fx.filter(e => e.k === 'blow')) }
  assert.ok(falls.some(e => e.kind === 'rock' && Math.hypot(e.x - x, e.z - z) < .01), 'and comes down where the ground was marked')
})

test('giants go for the buildings they pass, small foes leave them alone, and what still stands is patched up afterwards', () => {
  const pass = (group: Block, off = 7) => {
    const b = alone(field([group, { kind: 'grunt', count: 1, at: 600 }], {}, 6)), camp = raise(b, 'university', .5, off)
    let least = 1, reached = 0, by: string | undefined
    observe(b, 150, e => { if (e.k === 'crack') reached++; if (e.k === 'ruin') by = e.by }, () => { least = Math.min(least, (b.byId(camp.id)?.hp ?? 0) / camp.max); return !!b.tally.leaked || !b.byId(camp.id) })
    return { b, camp, least, reached, by }
  }
  const crowd = pass({ kind: 'grunt', count: 300, files: 12 })
  assert.equal(crowd.least, 1, 'three hundred grunts run past it')
  const golem = pass({ kind: 'golem', count: 1 })
  assert.ok(golem.reached > 0 && golem.least < .95, `a golem leaves ${(golem.least * 100).toFixed(0)}% of it`)
  assert.ok(golem.b.byId(golem.camp.id), 'one golem on its way past does not bring a university down')
  const titan = pass({ kind: 'titan', count: 1 })
  assert.ok(titan.least < golem.least, 'a titan is worse')
  const pack = pass({ kind: 'golem', count: 6, files: 3 })
  assert.ok(!pack.b.byId(pack.camp.id), 'six golems raze it')
  assert.equal(pack.by, 'golem', 'and the player is told who did it')
  // Beyond the reach of its arm a building is safe from a giant, too.
  assert.equal(pass({ kind: 'ogre', count: 3 }, 12).least, 1)
  const o = golem.camp, hp = o.hp
  for (const i of bodies(golem.b, FOE)) golem.b.crowd.remove(i)
  run(golem.b, 20)
  assert.ok(o.hp > hp, 'left alone, it is mended')
})

test('powder imps go up one after the other, hurt friend and foe alike, and blow holes into walls', () => {
  const b = alone(field([{ kind: 'bomber', count: 24, files: 6 }], {}, 6))
  run(b, 3)
  const row = bodies(b, FOE), { x, z } = b.crowd, bangs: number[] = [], listen = (e: Fx) => { if (e.k === 'blow' && e.kind === 'powder') bangs.push(b.clock) }
  hurt(b, row[0], 1e3, 'pierce')
  observe(b, 1, listen)
  assert.deepEqual([bangs.length, bodies(b, FOE).length], [1, 23], 'one arrow, one keg')
  const mid = row[9]
  blast(b, x[mid], z[mid], 2.2, 20, 'blast')
  observe(b, 1.5, listen)
  assert.ok(bangs.length > 7, `a shell sets off ${bangs.length - 1} of 23`)
  assert.ok(new Set(bangs).size > 2, 'like a fuse, not all at once')
  // Whoever is touched by one is gone, and so are those beside him.
  const c = alone(field([{ kind: 'bomber', count: 24, files: 6 }], {}, 6))
  raise(c, 'barracks', .6, 5); raise(c, 'barracks', .66, 5)
  run(c, 60, () => !bodies(c, FOE).length && !c.queue.length && c.wave > 0 && c.clock > 9)
  assert.ok(c.tally.fallen >= 20, `24 imps take ${c.tally.fallen} soldiers with them`)
  // Against a wall each of them is worth many grunts.
  const seconds = (kind: 'grunt' | 'bomber') => {
    const { b } = barred(0, [{ kind, count: 60, files: 10 }]), built = b.walls.length
    let first = 0
    assert.ok(run(b, 300, () => { if (!first && b.walls.some(w => w.hp < w.max)) first = b.clock; return b.walls.length < built }), kind)
    return b.clock - first
  }
  const kegs = seconds('bomber'), fists = seconds('grunt')
  assert.ok(kegs < fists * .5, `${kegs.toFixed(1)} s with powder, ${fists.toFixed(1)} s without`)
})

test('axes fly further than any blade reaches, and a berserker fells whoever stands around it', () => {
  const b = alone(field([{ kind: 'hurler', count: 40, files: 10 }], {}, 6)), camp = raise(b, 'barracks', .6, 5)
  let far = 0, thrown = 0
  assert.ok(camp && observe(b, 90, e => {
    if (e.k === 'die' && e.side) { const d = Math.min(...bodies(b, FOE).map(i => Math.hypot(b.crowd.x[i] - e.x, b.crowd.z[i] - e.z))); if (d > 1.6) far++ }
  }, () => { thrown = Math.max(thrown, b.shots.filter(s => s.k === 'axe').length); return far > 4 }), `${far} soldiers fell to an axe`)
  assert.ok(thrown > 1)

  // One against a dozen: how many are hurt by a single exchange.
  const hurtBy = (kind: 'berserker' | 'brute') => {
    const f = alone(field([{ kind, count: 1 }], {}, 6)), { crowd: c } = f
    raise(f, 'barracks', .6, 5); raise(f, 'barracks', .66, 5)
    let most = 0, before = new Map<number, number>()
    assert.ok(run(f, 90, () => {
      const now = bodies(f, ALLY), touched = [...before].filter(([i, hp]) => !c.alive[i] || c.hp[i] < hp).length
      most = Math.max(most, touched)
      before = new Map(now.map(i => [i, c.hp[i]]))
      return !!f.tally.slain || !!f.tally.leaked
    }))
    return most
  }
  assert.ok(hurtBy('berserker') >= 4 && hurtBy('brute') < 4, 'two axes reach further than the one in front')
})

test('a drum drives on everyone who hears it, and frost silences it', () => {
  const pace = (kind: 'drummer' | 'brute') => {
    const b = alone(field([{ kind: 'grunt', count: 60, files: 10 }, { kind, count: 2, at: .6 }], {}, 6))
    run(b, 7)
    const q = b.squads.list.find(s => s.def.kind === 'grunt')!, from = q.rem
    run(b, 5)
    return (from - q.rem) / 5
  }
  assert.ok(pace('drummer') > pace('brute') * 1.08, `${pace('drummer').toFixed(2)} m/s with a drum, ${pace('brute').toFixed(2)} without`)
  // Whoever is slowed down does not hear it until that has worn off.
  const b = alone(field([{ kind: 'grunt', count: 30, files: 10 }, { kind: 'drummer', count: 2, at: .6 }], {}, 6)), c = b.crowd
  run(b, 9)
  const all = bodies(b, FOE, 'grunt'), driven = () => all.filter(i => c.slowT[i] > 0 && c.slowK[i] > 1).length
  assert.ok(driven() > 20, `${driven()} of 30 are driven on`)
  for (const i of all) { c.slowK[i] = .6; c.slowT[i] = 1.6 }
  run(b, 1.4)
  assert.equal(driven(), 0)
  run(b, 1.2)
  assert.ok(driven() > 20, `${driven()} of 30 hear it again`)
})

test('a necromancer raises blocks of skeletons on the way, and no more once it has fallen', () => {
  const b = alone(field([{ kind: 'necromancer', count: 2, files: 2 }, { kind: 'grunt', count: 1, at: 200 }], {}, 6))
  assert.ok(run(b, 60, () => bodies(b, FOE, 'skeleton').length >= 20), 'they come out of the ground')
  const block = b.squads.list.find(q => q.def.kind === 'skeleton')!
  assert.ok(block.count >= 7 && block.files === 5, 'and fall in as a block of their own')
  // A kept battle starts the wave over, so the dead that were raised in it are not kept.
  const kept = Battle.unpack(b.level, b.pack())
  assert.equal(bodies(kept, FOE, 'skeleton').length, 0)
  for (const i of bodies(b, FOE, 'necromancer')) hurt(b, i, 1e6, 'holy')
  const left = bodies(b, FOE, 'skeleton').length
  run(b, 12)
  assert.ok(bodies(b, FOE, 'skeleton').length <= left)
})

test('an airship drifts from one building to the next and bombs what lies below, until somebody shoots it down', () => {
  const b = alone(field([{ kind: 'airship', count: 1 }], {}, 13)), camps = [.35, .55].map(at => raise(b, 'university', at, 9))
  const bombed = new Set<number>()
  observe(b, 90, e => { if (e.k === 'crack') for (const o of camps) if (Math.hypot(o.x - e.x, o.z - e.z) < .1) bombed.add(o.id) }, () => bombed.size === 2 || !!b.tally.leaked)
  assert.equal(bombed.size, 2, 'it visits both of them')
  const armed = alone(field([{ kind: 'airship', count: 1 }], {}, 13))
  for (const at of [.3, .4, .5, .6]) for (const kind of ['arrow', 'magic'] as const) { const t = raise(armed, kind, at, 5); armed.upgrade(t.id); armed.upgrade(t.id) }
  assert.ok(run(armed, 120, () => armed.tally.slain > 0), 'towers bring it down')
})

test('whoever leads the hero for the player keeps him out of the circles', () => {
  const b = field([{ kind: 'golem', count: 1 }], { studies: () => false }, 6)
  b.start()
  const { crowd: c } = b, h = b.hero.i, o = { k: 'boulder', from: 'titan', by: -1, gen: 0, x: c.x[h], z: c.z[h], r: 3, left: 1.2, total: 1.2, fly: 1.2, x0: 0, y0: 9, z0: 0, arc: 5, ahead: 0, harm: 1e4, smash: 0, push: 0, stun: 0, fire: 0, air: false } as const
  assert.equal(escape(b, c.x[h], c.z[h]), null, 'nothing to run from')
  b.omens.push({ ...o })
  assert.ok(doomed(b, c.x[h], c.z[h]))
  const out = escape(b, c.x[h], c.z[h])!
  assert.ok(Math.hypot(out.x - o.x, out.z - o.z) > o.r + .5 && !doomed(b, out.x, out.z))
  const pilot = new Autopilot(b, { taste: 0 })
  pilot.lead('hero')
  for (let s = 0; s < 1.4 / DT; s++) { pilot.step(DT); b.step() }
  assert.ok(!b.omens.some(p => p.k === 'boulder') && b.hero.i >= 0, 'the boulder has landed beside him')
  // The same boulder would have been the end of him.
  const still = field([{ kind: 'golem', count: 1 }], {}, 6)
  still.start()
  still.omens.push({ ...o })
  run(still, 1.4)
  assert.equal(still.hero.i, -1)
})

test('a fire of the foe burns defenders and leaves its own side alone', () => {
  const b = alone(field([{ kind: 'grunt', count: 40, files: 8 }], {}, 6)), camp = raise(b, 'barracks', .6, 6)
  run(b, 6)
  const mine = bodies(b, ALLY), at = { x: b.crowd.x[mine[0]], z: b.crowd.z[mine[0]] }, foes = bodies(b, FOE), there = { x: b.crowd.x[foes[0]], z: b.crowd.z[foes[0]] }
  assert.ok(camp && mine.length > 5)
  for (const p of [at, there]) b.pools.push({ kind: 'fire', ...p, r: 3, left: 2, total: 2, dps: 30, type: 'fire', slow: 0, slowT: 0, tick: .2, against: 1 })
  const slain = b.tally.slain, near = within(b, ALLY, at.x, at.z, 2).length
  run(b, 1)
  assert.equal(b.tally.slain, slain)
  assert.ok(near >= 2 && b.tally.fallen >= near * .5, `${b.tally.fallen} of ${near} burnt`)
})

test('shots leave a tower where its muzzle is at that level', () => {
  for (const kind of ['arrow', 'flame', 'magic', 'cannon', 'bomb', 'holy'] as const) {
    const at = [1, 2, 3, 4].map(level => muzzleOf({ kind, level, spec: 0 })), callings = [1, 2].map(spec => muzzleOf({ kind, level: 5, spec }))
    assert.deepEqual(at, [...at].sort((p, q) => p - q), `${kind} shoots from higher up at every level`)
    assert.ok(callings.every(y => y > at[0]), kind)
  }
})
