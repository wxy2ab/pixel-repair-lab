import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { Commander, playOut } from '../src/web/minigames/dragon-claw/commander'
import { AIDS, BUILDS, buildById, CORE_INCOME, RESEARCH, researchById, SKILLS, skillById, unitById, UNITS } from '../src/web/minigames/dragon-claw/content'
import { Battle, STEP, type Struct } from '../src/web/minigames/dragon-claw/engine'
import { LESSON_STEPS, prepareLesson } from '../src/web/minigames/dragon-claw/lessons'
import { freeBattle, getLevel, LESSONS, LEVEL_COUNT, TWISTS } from '../src/web/minigames/dragon-claw/levels'
import { buildField, distanceToSegment, H, MAPS, W } from '../src/web/minigames/dragon-claw/maps'
import type { BattleConfig, Side, SideSetup } from '../src/web/minigames/dragon-claw/types'

const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i + 1))
const run = (battle: Battle, seconds: number) => { for (let i = 0; i < seconds / STEP && battle.winner === null; i++) battle.step() }
/** A quiet field: nobody earns or builds unless the test says so. */
function field(blue: Partial<SideSetup> = {}, red: Partial<SideSetup> = {}, change: Partial<BattleConfig> = {}) {
  const side = (extra: Partial<SideSetup>): SideSetup => ({ gold: 0, eco: 0, points: 0, slots: 6, ...extra })
  return new Battle({ map: 'meadow', sides: [side(blue), side(red)], ...change }, 7)
}
const put = (battle: Battle, side: Side, id: string, index = battle.slots[side].findIndex(s => !s.struct)): Struct => {
  assert.equal(battle.build(side, index, id), null, id)
  return battle.slots[side][index].struct!
}

test('fifty-five battles: five lessons on both sides, then five easy, five medium, five hard and ten expert for each army', () => {
  assert.equal(levels.length, 55)
  assert.equal(levels.filter(l => l.band === 'lesson').length, LESSONS)
  assert.deepEqual([...new Set(levels.slice(0, LESSONS).map(l => l.side))].sort(), [0, 1])
  for (const side of [0, 1]) {
    const campaign = levels.filter(l => l.side === side && l.band !== 'lesson')
    assert.deepEqual(campaign.map(l => l.band), [...Array(5).fill('easy'), ...Array(5).fill('medium'), ...Array(5).fill('hard'), ...Array(10).fill('expert')])
  }
  assert.equal(new Set(levels.map(l => l.name.zh)).size, 55)
  const folder = new URL('../levels/minigames/dragon-claw/', import.meta.url)
  const files = readdirSync(folder).map(name => JSON.parse(readFileSync(new URL(name, folder), 'utf8'))).sort((a, b) => a.scenario - b.scenario)
  assert.deepEqual(files.map(f => [f.scenario, f.title]), levels.map(l => [l.n, l.name]))
})

test('every map keeps its building sites apart on open ground and leads each road from core to core', () => {
  for (const map of MAPS) for (const mirror of [false, true]) {
    const f = buildField(map.id, mirror), open = (x: number, y: number) => !f.rock[Math.floor(y) * W + Math.floor(x)]
    const spots = [...f.cores, ...f.slots[0], ...f.slots[1]]
    assert.ok(f.slots[0].length === 10 && f.slots[1].length === 10, map.id)
    spots.forEach(([x, y], i) => {
      assert.ok(x > 2 && x < W - 2 && y > 2 && y < H - 2 && open(x, y), `${map.id}: site ${i} is blocked`)
      for (let j = 0; j < i; j++) assert.ok(Math.hypot(x - spots[j][0], y - spots[j][1]) > 4.4, `${map.id}: sites ${j} and ${i} overlap`)
      for (const wall of f.walls) assert.ok(distanceToSegment(x, y, [wall.ax, wall.ay], [wall.bx, wall.by]) > 2.2, `${map.id}: site ${i} stands in the wall`)
    })
    // The blue sites lie outside the wall and the red ones behind it: blue attacks a city.
    assert.ok(Math.max(...f.slots[0].map(p => p[0])) < Math.min(...f.walls.map(w => w.x)), map.id)
    for (const lane of f.lanes) {
      const way = [f.cores[0], ...lane.way, f.cores[1]]
      for (let i = 1; i < way.length; i++) for (let k = 0; k <= 1; k += .02) {
        const x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * k, y = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * k
        assert.ok(open(x, y), `${map.id}: ${lane.name.en} is blocked at ${x.toFixed(1)}, ${y.toFixed(1)}`)
      }
    }
  }
})

test('the two armies share no unit, building, project or skill, and each has dragons for every kind of prey', () => {
  const ids = [...UNITS, ...BUILDS, ...RESEARCH, ...SKILLS, ...AIDS].map(item => item.name.zh + '/' + item.id)
  assert.equal(new Set(BUILDS.map(b => b.id)).size, BUILDS.length)
  assert.equal(new Set(UNITS.map(u => u.id)).size, UNITS.length)
  assert.ok(ids.every(id => !id.startsWith('/')))
  const projects: Set<string>[] = []
  for (const side of [0, 1] as const) {
    const own = BUILDS.filter(b => b.side === side)
    assert.ok(own.filter(b => b.kind === 'camp').length >= 7)
    assert.ok(own.filter(b => b.kind === 'support').length >= 4)
    assert.deepEqual([...new Set(own.flatMap(b => b.weapon ? [b.weapon.prey] : []))].sort(), ['all', 'batteries', 'camps', 'units'])
    assert.deepEqual([...new Set(AIDS.filter(a => a.side === side).map(a => a.effect))].sort(), ['gold', 'jam', 'mend', 'shield', 'starve', 'strike', 'troops'])
    for (const b of own) {
      if (b.unit) assert.equal(unitById.get(b.unit)?.side, side, b.id)
      if (b.after) assert.equal(buildById.get(b.after)?.side, side, b.id)
      for (const id of b.research ?? []) {
        const project = researchById.get(id)
        assert.ok(project, id)
        if (project.after) assert.ok(b.research!.includes(project.after), id)
        if (project.skill) assert.equal(skillById.get(project.skill)?.side, side, id)
      }
    }
    projects.push(new Set(own.flatMap(b => b.research ?? [])))
  }
  assert.ok([...projects[0]].every(id => !projects[1].has(id)))
  assert.equal(projects[0].size + projects[1].size, RESEARCH.length)
})

test('the numbers in the tips are the numbers the battle uses', () => {
  const digits = (text: string) => [...text.matchAll(/\d+/g)].map(m => Number(m[0]))
  for (const r of RESEARCH) {
    const real = [...Object.values(r.mods ?? {}).map(v => Math.abs(Math.round(v! * 100))), ...(r.points ? [r.points] : [])]
    assert.deepEqual(digits(r.tip.zh), real, r.id)
    assert.deepEqual(digits(r.tip.en), real, r.id)
  }
  for (const a of AIDS) for (const lang of ['zh', 'en'] as const) {
    const real = a.count ?? a.seconds ?? (a.effect === 'mend' ? a.amount! * 100 : undefined)
    if (real) assert.ok(digits(a.tip[lang]).includes(real), a.id)
  }
  for (const skill of SKILLS) if (skill.seconds) assert.ok(digits(skill.tip.zh).includes(skill.seconds), skill.id)
})

test('armies that meet drain each other and vanish, and the winner is paid for it', () => {
  const battle = field({ eco: 1 }, { eco: 1 })
  for (let i = 0; i < 30; i++) { battle.spawn('talon', 0, 38, 15 + i * .5); battle.spawn('warden', 1, 44, 15 + i * .5) }
  run(battle, 14)
  const [blue, red] = battle.sides
  assert.ok(blue.stats.lost > 5 && red.stats.lost > 5)
  assert.equal(blue.count, 30 - blue.stats.lost)
  assert.ok(blue.gold > battle.income(0) * 14.1 && red.gold > battle.income(1) * 14.1, 'kills pay crystals on top of the income')
})

test('camps spawn for free, slow down as they wear and turn into useless ruins without repairs', () => {
  const battle = field({ gold: 100 })
  battle.sides[0].auto = false
  const camp = put(battle, 0, 'talons')
  assert.equal(battle.sides[0].gold, 0)
  run(battle, 20)
  assert.ok(battle.sides[0].stats.made > 30, 'an empty purse does not stop the camp')
  assert.ok(camp.hp < camp.max)
  assert.equal(battle.efficiency(camp), 1)
  camp.hp = camp.max * .3
  assert.ok(battle.efficiency(camp) < .65)
  const before = battle.sides[0].stats.made
  run(battle, 20)
  assert.ok(battle.sides[0].stats.made - before < before * .75, 'a damaged camp sends fewer troops')
  camp.hp = 1
  run(battle, 2)
  const slot = battle.slots[0][camp.slot]
  assert.ok(!camp.alive && slot.struct === null && slot.ruin)
  const made = battle.sides[0].stats.made
  run(battle, 10)
  assert.equal(battle.sides[0].stats.made, made)
  battle.sides[0].gold = 100
  put(battle, 0, 'talons', slot.index)
  assert.equal(slot.ruin, false)
})

test('repairs: automatic while switched on, per building or for everyone, and cheaper by hand', () => {
  const battle = field({ gold: 1000 })
  const camp = put(battle, 0, 'talons'), other = put(battle, 0, 'galers'), side = battle.sides[0]
  camp.hp = camp.max * .5; other.hp = other.max * .5
  other.auto = false
  run(battle, 30)
  assert.ok(camp.hp > camp.max * .8, 'the automatic repair works')
  assert.ok(other.hp < other.max * .5, 'a building can opt out')
  side.auto = false
  camp.hp = camp.max * .5
  run(battle, 5)
  assert.ok(camp.hp < camp.max * .5)
  const price = battle.repairPrice(camp), gold = side.gold
  assert.equal(battle.repair(camp), null)
  assert.equal(side.gold, gold - price)
  assert.ok(camp.hp > camp.max * .85)
  assert.equal(battle.repair(camp), 'cooling')
  assert.equal(battle.repair(side.core), 'unknown', 'the core is only patched up by upgrading it')
})

test('finished research and skills outlive the building that found them', () => {
  const battle = field({ gold: 2000, slots: 6 })
  battle.sides[0].core.level = 2
  const smith = put(battle, 0, 'smith'), altar = put(battle, 0, 'altar')
  assert.equal(battle.research(smith, 'edge2'), 'after')
  assert.equal(battle.research(smith, 'edge1'), null)
  assert.equal(battle.research(smith, 'scale1'), 'busy')
  assert.equal(battle.research(altar, 'thunder'), null)
  const damage = battle.sides[0].mods.damage
  run(battle, 24)
  assert.equal(battle.demolish(smith), null)
  assert.equal(battle.demolish(altar), null)
  run(battle, 1)
  assert.ok(Math.abs(battle.sides[0].mods.damage - damage - .15) < 1e-9)
  assert.equal(battle.slots[0].filter(s => s.struct).length, 0)
  for (let i = 0; i < 20; i++) battle.spawn('warden', 1, 60 + i % 5 * .5, 20 + i * .1)
  battle.step()
  assert.equal(battle.cast(0, 'thunder', 61, 21), null)
  assert.equal(battle.cast(0, 'thunder', 61, 21), 'cooling')
  battle.step()
  assert.ok(battle.sides[1].stats.lost > 10)
})

test('sites are limited by the map and the core opens stronger buildings and pays more', () => {
  const battle = field({ gold: 9999, eco: 1, slots: 4 })
  for (let i = 0; i < 4; i++) put(battle, 0, 'talons')
  assert.equal(battle.build(0, 4, 'talons'), 'unknown')
  assert.equal(battle.build(0, 0, 'galers'), 'taken')
  battle.demolish(battle.slots[0][0].struct!)
  assert.equal(battle.build(0, 0, 'wolves') ?? battle.unlocked(0, 'rams'), 'core')
  const income = battle.income(0)
  for (let level = 2; level <= 5; level++) {
    assert.equal(battle.upgrade(battle.sides[0].core), null)
    assert.ok(battle.income(0) > income && Math.abs(battle.income(0) - CORE_INCOME[level - 1]) < 1e-6)
  }
  assert.equal(battle.upgrade(battle.sides[0].core), 'max')
  assert.equal(battle.unlocked(0, 'rams'), null)
})

test('strategy points are finite: summons need points and a cooldown, and research adds a fixed few', () => {
  const battle = field({ points: 5, gold: 2000 })
  const [blue] = battle.sides
  assert.equal(battle.summon(0, 'wolfpack'), null)
  assert.equal(blue.count, 22)
  assert.equal(battle.summon(0, 'wolfpack'), 'cooling')
  assert.equal(battle.summon(0, 'airdrop'), null)
  assert.equal(blue.points, 1)
  run(battle, 60)
  assert.equal(blue.points, 1, 'points never grow back')
  assert.equal(battle.summon(0, 'wolfpack'), 'points')
  const council = put(battle, 0, 'council')
  for (const id of ['orders1', 'orders2']) { assert.equal(battle.research(council, id), null); run(battle, 32) }
  assert.equal(blue.points, 6)
  assert.equal(battle.research(council, 'orders1'), 'done')
  const total = [0, 1].map(side => BUILDS.filter(b => b.side === side).flatMap(b => b.research ?? []).reduce((sum, id) => sum + (researchById.get(id)!.points ?? 0), 0))
  assert.deepEqual(total, [5, 5])
})

test('summons can shield an army, halt enemy camps and cut the enemy income', () => {
  const battle = field({ points: 12 }, { gold: 300, eco: 1 })
  const camp = put(battle, 1, 'wardens')
  run(battle, 5)
  assert.equal(battle.summon(0, 'blockade'), null)
  assert.equal(battle.summon(0, 'famine'), null)
  const made = battle.sides[1].stats.made
  assert.equal(battle.income(1), 0)
  run(battle, 9)
  assert.equal(battle.sides[1].stats.made, made)
  run(battle, 9)
  assert.ok(battle.sides[1].stats.made > made && battle.income(1) > 0 && camp.alive)
  const i = battle.spawn('talon', 0, 30, 23), hp = battle.hp[i]
  for (let k = 0; k < 8; k++) battle.spawn('warden', 1, 31, 21 + k * .5)
  assert.equal(battle.summon(0, 'aegis'), null)
  run(battle, 4)
  assert.equal(battle.hp[i], hp, 'nobody is hurt under the aegis')
})

test('the same seed and orders always give the same battle', () => {
  const play = () => {
    const level = getLevel(8), battle = new Battle(level.config, 21)
    const generals = [new Commander(battle, 0, { wit: .5, seed: 3 }), new Commander(battle, 1, { wit: level.wit, doctrine: level.doctrine, seed: 4 })]
    for (let i = 0; i < 90 / STEP; i++) { generals.forEach(g => g.update()); battle.step() }
    return [battle.sides.map(s => [s.count, s.gold, s.core.hp, s.stats]), battle.x.slice(0, battle.top).join()]
  }
  assert.deepEqual(play(), play())
})

/** Presses what a lesson lights up, then plays like a beginner: one troop type, one order every three seconds. */
function follow(n: number, seed: number) {
  const level = getLevel(n), side = level.side, battle = new Battle(level.config, seed), own = battle.sides[side]
  prepareLesson(n, battle)
  const rival = new Commander(battle, (1 - side) as Side, { wit: level.wit, doctrine: level.doctrine, seed }), steps = LESSON_STEPS[n]
  let step = 0, next = 0
  while (battle.winner === null && battle.time < 900) {
    const now = steps[step]
    while (step < steps.length - 1 && (steps[step].read || steps[step].done?.(battle, side))) step++
    if (steps[step] !== now) continue
    const [verb, id] = (now.mark ?? '').split(':'), at = now.at === 'core' ? own.core : battle.structs.find(s => s.side === side && s.def?.id === now.at)
    const free = battle.slots[side].find(s => s.ruin && !s.struct) ?? battle.slots[side].find(s => !s.struct)
    if (step < steps.length - 1) {
      if (verb === 'card' && free) battle.build(side, free.index, id)
      else if (verb === 'upgrade' && at) battle.upgrade(at)
      else if (verb === 'hand' && at) battle.repair(at)
      else if (verb === 'research' && at) battle.research(at, id)
      else if (verb === 'demolish' && at) battle.demolish(at)
      else if (verb === 'auto') own.auto = !own.auto
      else if (verb === 'aid') battle.summon(side, id)
      else if (verb === 'skills') { const spot = battle.densest(side, 0, W); if (spot) battle.cast(side, own.skills[0].id, spot[0], spot[1]) }
      if (now.done?.(battle, side)) continue
      assert.ok(!now.hold, `lesson ${n}: step ${step + 1} holds the battle but cannot be done`)
    } else if (battle.time >= next) {
      next = battle.time + 3
      if (!free || battle.build(side, free.index, side ? 'wardens' : 'talons')) {
        const low = battle.structs.filter(s => s.side === side && s.kind === 'camp' && battle.upgradePrice(s) !== null).sort((a, b) => a.level - b.level)[0]
        if (!low || battle.upgrade(low)) battle.upgrade(own.core)
      }
    }
    rival.update(); battle.step()
  }
  return { won: battle.winner === side, step, steps: steps.length, time: battle.time, par: level.par }
}
test('a beginner who follows the hints finishes every step and wins all five lessons', () => {
  for (let n = 1; n <= LESSONS; n++) for (const seed of [11, 12]) {
    const result = follow(n, seed)
    assert.equal(result.step, result.steps - 1, `lesson ${n} stopped at step ${result.step + 1}`)
    assert.ok(result.won && result.time < result.par, `lesson ${n}: ${JSON.stringify(result)}`)
  }
})

test('every level and every free battle opens with buildings the opponent can use and fights without trouble', () => {
  const setups = [...levels, ...Object.keys(TWISTS).map((twist, i) => freeBattle({ side: (i % 2) as Side, map: MAPS[i % MAPS.length].id, mirror: i % 3 === 0, twist: twist as keyof typeof TWISTS, band: 'hard' }, i))]
  for (const level of setups) {
    const battle = new Battle(level.config, level.seed), foe = (1 - level.side) as Side
    const generals = [new Commander(battle, level.side, { wit: .6, seed: 1 }), new Commander(battle, foe, { wit: level.wit, doctrine: level.doctrine, seed: 2 })]
    for (let i = 0; i < 45 / STEP; i++) { generals.forEach(g => g.update()); battle.step() }
    assert.ok(battle.sides.every(s => s.stats.made > 0), `level ${level.n}: an army never marched`)
    for (let i = 0; i < battle.top; i++) if (battle.alive[i]) assert.ok(Number.isFinite(battle.x[i] + battle.y[i] + battle.hp[i]), `level ${level.n}`)
  }
})

test('a stand-in general of matching skill can win on every difficulty for both armies', () => {
  const skill = { lesson: .4, easy: .35, medium: .6, hard: .85, expert: 1 }
  for (const n of [6, 12, 18, 25, 31, 37, 43, 52]) {
    const level = getLevel(n)
    const won = [1, 2, 3, 4, 5, 6, 7, 8].some(seed => {
      const battle = new Battle(level.config, seed * 131)
      return playOut(battle, [new Commander(battle, level.side, { wit: skill[level.band], seed: seed + 17 }), new Commander(battle, (1 - level.side) as Side, { wit: level.wit, doctrine: level.doctrine, seed })]).winner === level.side
    })
    assert.ok(won, `level ${n} looks unwinnable`)
  }
})
