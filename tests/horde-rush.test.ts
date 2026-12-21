import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { AUTO_MODES, Autopilot, type AutoMode } from '../src/web/minigames/horde-rush/autopilot'
import { Bot } from '../src/web/minigames/horde-rush/bot'
import { hurt } from '../src/web/minigames/horde-rush/combat'
import { ALLY, ALLY_AIR, FOE, FOE_AIR } from '../src/web/minigames/horde-rush/crowd'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine'
import { nearestOn } from '../src/web/minigames/horde-rush/ground'
import { LESSONS, nothingSeen, pointAt, siteFor, type Lesson } from '../src/web/minigames/horde-rush/lessons'
import { endlessDef, FIELDS, FORCE, headcount, lasts, LEVEL_COUNT, levelDef, PER_TIER, TIERS, type Group, type LevelDef } from '../src/web/minigames/horde-rush/levels'
import { shapeDistance } from '../src/web/minigames/horde-rush/maps'
import { ModelLibrary, type Shapes } from '../src/web/minigames/horde-rush/models'
import { BUILDS, CAMP_PLANS, CAMPS, campStats, CORE, HERO, isCamp, isTower, MINES, RESEARCH, SKILL_RANKS, TOWER_PLANS, TOWERS, towerStats, WALL_PLANS, WALLS, type BuildKind } from '../src/web/minigames/horde-rush/tech'
import { UNITS, worth } from '../src/web/minigames/horde-rush/units'

const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => levelDef(i + 1))
const fields = FIELDS.map((_, i) => endlessDef(i + 1))

type Block = Partial<Group> & Pick<Group, 'kind' | 'count'>
/** A rich player on the map of a level who faces just these blocks, all in one wave after `prep` seconds. */
function field(groups: Block[], o: Partial<LevelDef> = {}, level = 2) {
  return new Battle({
    ...levelDef(level), prep: .5, gold: 1e5, open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true,
    waves: [groups.map(g => ({ at: 0, files: 10, gate: 0, lane: 0, ...g }))], ...o,
  })
}
/** Lets a battle run until something is true or the time is up. */
function run(b: Battle, seconds: number, done?: () => boolean) {
  if (b.phase === 'ready') b.start()
  for (let i = 0; i < seconds / DT && b.phase === 'playing'; i++) { b.step(); b.fx.length = 0; if (done?.()) return true }
  return !done
}
/** Takes the hero out of the picture, so that only what a test puts there does any harm. */
function alone(b: Battle) { if (b.hero.i >= 0) { b.crowd.remove(b.hero.i); b.hero.i = -1 } b.hero.away = 1e9; return b }
const roadside = (b: Battle, x: number, z: number) => Math.min(...b.roads.map(r => nearestOn(r, x, z).distance))
/** Puts up a building at the free spot closest to a point of the road, at least so far from its middle. */
function raise(b: Battle, kind: BuildKind, along: number, off: number) {
  const road = b.roads[0], i = Math.round(road.n * along), spots: { x: number; z: number; d: number }[] = []
  for (let z = 6; z < b.map.h - 3; z++) for (let x = 3; x < b.map.w - 3; x++) {
    const p = b.snap(x, z)
    if (roadside(b, p.x, p.z) >= off && b.canPlace(kind, p.x, p.z).ok) spots.push({ ...p, d: Math.hypot(p.x - road.x[i], p.z - road.z[i]) })
  }
  spots.sort((p, q) => p.d - q.d)
  const made = b.build(kind, spots[0].x, spots[0].z)!
  assert.ok(made, kind)
  return made
}
const bodies = (b: Battle, layer: number, kind?: string) => Array.from({ length: b.crowd.n }, (_, i) => i).filter(i => b.crowd.alive[i] && b.crowd.layer[i] === layer && (!kind || b.crowd.def[i].kind === kind))

// ---- the fifty levels --------------------------------------------------------------------------------------------------

test('ten lessons are followed by ten easy, medium, hard and extreme levels, each longer and more crowded than the last', () => {
  assert.equal(LEVEL_COUNT, 50)
  assert.deepEqual(TIERS.map(t => t.minutes), [5, 10, 20, 30, 40])
  assert.equal(FORCE.length, 40)
  assert.equal(new Set(levels.map(l => l.title.zh)).size, 50)
  assert.equal(new Set(levels.map(l => l.title.en)).size, 50)
  let before = 0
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
    const mean = foes.reduce((s, n) => s + n, 0) / foes.length
    assert.ok(mean > before * 1.4, `${tier.name.en} sends ${Math.round(mean)} runners`)
    before = mean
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
    if (l.tier > 1) assert.ok(kinds.has('titan'), `level ${l.id} ends with a titan`)
    // Nobody meets a giant or a siege engine in the opening waves.
    for (const g of l.waves.slice(0, 2).flat()) assert.ok(!UNITS[g.kind].big && !g.vehicle && !g.cover, `level ${l.id} opens gently`)
  }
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
  const plain = levelDef(35, 1), big = levelDef(35, 1.4), sum = (l: LevelDef, w: number) => l.waves[w].reduce((s, g) => s + g.count, 0)
  assert.equal(sum(plain, 0), sum(big, 0))
  assert.ok(headcount(big) > headcount(plain) * 1.25)
  assert.equal(big.bounty(0), plain.bounty(0))
  assert.ok(Math.abs(big.bounty(24) * 1.4 - plain.bounty(24)) < 1e-9)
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

test('anything can be built on any free ground, and only what blocks the way is trampled', () => {
  const b = alone(field([{ kind: 'grunt', count: 240, files: 12 }], {}, 3))
  const road = b.roads[0]
  let spot = null as { x: number; z: number } | null
  for (let i = Math.round(road.n * .3); i < road.n * .8 && !spot; i++) for (const d of [0, -1, 1, -2, 2]) { const p = b.snap(road.x[i] + d, road.z[i]); if (b.canPlace('arrow', p.x, p.z).ok && b.foresee('arrow', p.x, p.z) === 'crushed') spot = p }
  assert.ok(spot, 'the third lesson has a spot that closes the only way')
  const doomed = b.build('arrow', spot.x, spot.z)!, away = raise(b, 'barracks', .55, 12)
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
  for (const k of BUILDS) assert.ok(levelDef(11).open.includes(k) || topics.includes(`open-${k}`), `${k} can be opened`)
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
    assert.ok(b.roads[0].walls.length, 'there is no way round')
    let reached = 0
    assert.ok(run(b, 900, () => { if (!reached && b.walls.some(w => w.hp < w.max * .999)) reached = b.clock; return b.walls.length < built }), `the ${WALLS[grade]} wall gives way`)
    assert.equal(b.tally.slain, 0, 'the wall kills nobody')
    assert.equal(b.tally.leaked, 0, 'nobody slips through')
    const t = b.clock - reached
    assert.ok(run(b, 120, () => b.tally.leaked > 0), 'then they run on to the core')
    return t
  })
  held.reduce((least, t, i) => { assert.ok(t > least * 1.25, `${WALLS[i]} held ${t.toFixed(0)} s, the one before ${least.toFixed(0)} s`); return t }, 1)
  assert.deepEqual(WALLS, ['wood', 'stone', 'iron', 'mithril'])
  assert.ok(WALL_PLANS.mithril.hp > WALL_PLANS.wood.hp * 10)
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

test('calling a wave early pays, and the last runner decides the level', () => {
  const b = new Battle(levelDef(11))
  b.start()
  assert.equal(b.callBonus(), 0, 'nothing for the first')
  assert.equal(b.callWave(), 0)
  run(b, 1)
  assert.equal(b.wave, 1)
  const gold = b.gold, bonus = b.callWave()
  assert.ok(bonus > 0)
  assert.equal(b.gold, gold + bonus)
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

test('a wall is judged by whether the horde would run into it, and the stand-in builds only such walls', () => {
  let stopped = 0, passed = 0
  for (const level of [7, 13, 16]) {
    const spots = new Battle(levelDef(level)).roads[0]
    for (const along of [.4, .55, .7, .85]) {
      const b = field([{ kind: 'grunt', count: 1 }], { prep: 1e4 }, level), i = Math.round(spots.n * along), [p, q] = b.spanWall(spots.x[i], spots.z[i], 12), said = b.dams(p, q, 0)
      assert.equal(b.foreseeWall(p, q, 0), said, 'the player is told the same')
      for (const w of b.planWall(p, q, 0)) assert.ok(b.finish(w))
      run(b, .5)
      const seen = b.roads.filter(r => r.walls.length).length
      // A way that just brushes past the end of the wall counts as going round it.
      assert.ok(said <= seen, `level ${level} at ${along}: ${said} ways were to be stopped, ${seen} run into it`)
      if (said) stopped++; else passed++
    }
  }
  assert.ok(stopped > 2 && passed > 2, `${stopped} places hold, ${passed} do not`)
  const open = new Battle(levelDef(14)), aside = { x: 4, z: open.map.core.z }
  assert.ok(open.roads.every(r => nearestOn(r, aside.x, aside.z).distance > 12))
  assert.equal(open.foreseeWall(aside, { x: 8, z: aside.z }, 0), null, 'a wall beside the road stops and turns nobody')

  let walls = 0, mines = 0, held = 0
  for (const level of [14, 17]) {
    const b = new Battle(levelDef(level)), pilot = new Autopilot(b)
    pilot.lead('all')
    watch(b, pilot, 620, () => { if (b.roads.some(r => r.walls.length)) held += DT })
    walls += b.tally.walls
    mines += b.tally.mines
  }
  assert.ok(walls > 5 && held > 20, `${walls} pieces of wall, in the way of the horde for ${Math.round(held)} s`)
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

// ---- models ------------------------------------------------------------------------------------------------------------

test('every unit, building, wall and mine has a model with the joints the game asks for', () => {
  const shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/horde-rush/sculpts.generated.json', import.meta.url), 'utf8')) as Shapes, lib = new ModelLibrary(shapes)
  for (const kind of Object.keys(UNITS)) {
    assert.ok(lib.has(kind), kind)
    const far = lib.body(kind, .12), close = lib.body(kind)
    assert.ok(close.attributes.aLimb && far.attributes.position.count > 0, kind)
    assert.ok(far.index!.count < close.index!.count, `${kind} is simpler from afar`)
  }
  for (const kind of BUILDS) {
    for (const joint of ['base', 'l2', 'l3', 'l4']) assert.ok(lib.has(kind, joint), `${kind} ${joint}`)
    if (isTower(kind) || isCamp(kind)) for (const joint of ['a', 'b']) assert.ok(lib.has(kind, joint), `${kind} ${joint}`)
    if (isTower(kind)) for (const joint of ['head', 'heada', 'headb']) assert.ok(lib.has(kind, joint), `${kind} ${joint}`)
  }
  for (const name of [...WALLS.map(w => `wall-${w}`), ...MINES.map(m => `mine-${m}`), 'core', 'gate', 'porch', 'legionshield']) assert.ok(lib.has(name), name)
  lib.dispose()
})
