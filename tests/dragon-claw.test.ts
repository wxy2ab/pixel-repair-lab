import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { Commander, playOut } from '../src/web/minigames/dragon-claw/commander'
import { AIDS, baseMods, BASTION, BASTIONS, BUILDS, buildById, CORE_INCOME, MAX_CORE, RELIEF, RESEARCH, researchById, RESORTS, resortsOf, SKILLS, skillById, unitById, UNITS, WRATH } from '../src/web/minigames/dragon-claw/content'
import { Battle, MUSTER_CAMPS, PERIL, STAND, STEP, towerX, type Struct } from '../src/web/minigames/dragon-claw/engine'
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
/** Camps that stand but do not train, so every soldier who turns up came from elsewhere. */
const camps = (battle: Battle, side: Side, count: number) => {
  for (let k = 0; k < count; k++) { battle.sides[side].gold += 200; put(battle, side, side ? 'wardens' : 'talons').jamUntil = Infinity }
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
  assert.equal(battle.research(smith, 'edge1'), 'busy')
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
  assert.equal(MAX_CORE, 6)
  for (let level = 2; level <= MAX_CORE; level++) {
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

/** Hands an army finished projects without the halls, the price and the wait. */
const learn = (battle: Battle, side: Side, ...ids: string[]) => {
  const { gold, eco } = battle.sides[side], level = battle.sides[side].core.level, core = battle.sides[side].core
  core.level = 5
  for (const id of ids) {
    const hall = put(battle, side, BUILDS.find(b => b.research?.includes(id))!.id)
    battle.sides[side].gold = 1e6
    assert.equal(battle.research(hall, id), null, id)
    hall.queue[0].left = 0
    battle.step()
    assert.ok(battle.sides[side].done.has(id), id)
    battle.demolish(hall); battle.step()
  }
  core.level = level
  Object.assign(battle.sides[side], { gold, eco })
}

test('ten per cent more troops means one extra soldier in every tenth squad', () => {
  for (const [side, camp, order] of [[0, 'titans', 'levy1'], [1, 'magmas', 'draft1']] as const) {
    const battle = field({ gold: 9999 }, { gold: 9999 })
    learn(battle, side, order)
    battle.sides[side].core.level = 5
    assert.equal(buildById.get(camp)!.squad, 1)
    const slot = battle.slots[side].findIndex(s => !s.struct), struct = put(battle, side, camp, slot), squads: number[] = []
    let made = battle.sides[side].stats.made
    while (squads.length < 20) {
      // Nobody defends the other side; keep the battle going.
      struct.hp = struct.max; battle.sides[1 - side].core.hp = battle.sides[1 - side].core.max
      assert.equal(battle.winner, null)
      battle.step()
      if (battle.sides[side].stats.made > made) { squads.push(battle.sides[side].stats.made - made); made = battle.sides[side].stats.made }
    }
    assert.deepEqual(squads, [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2])
  }
})

test('armour against attack buildings and skills works for troops and buildings, and leaves close combat alone', () => {
  const bolt = (...armour: string[]) => {
    const battle = field({ gold: 9999 }, { gold: 9999 })
    learn(battle, 0, 'thunder')
    learn(battle, 1, ...armour)
    const camp = put(battle, 1, 'wardens'), i = battle.spawn('magma', 1, camp.x, camp.y + 2)
    battle.step()
    const was = [battle.hp[i], camp.hp]
    assert.equal(battle.cast(0, 'thunder', camp.x, camp.y), null)
    return { troops: was[0] - battle.hp[i], camp: was[1] - camp.hp, mods: battle.sides[1].mods }
  }
  const plain = bolt(), ward = bolt('ember1'), dome = bolt('vault1'), near = (a: number, b: number) => assert.ok(Math.abs(a - b) < .03, `${a} is not ${b}`)
  assert.ok(plain.troops > 50 && plain.camp > 50)
  assert.ok(ward.mods.ward < 1 && dome.mods.dome < 1)
  near(ward.troops / plain.troops, ward.mods.ward); near(ward.camp / plain.camp, 1)
  near(dome.troops / plain.troops, 1); near(dome.camp / plain.camp, dome.mods.dome)
  // The same blow from a neighbour with a sword hurts just as much as before.
  const duel = (...armour: string[]) => {
    const battle = field({}, { gold: 9999 })
    learn(battle, 1, ...armour)
    const i = battle.spawn('magma', 1, 40, 20)
    battle.spawn('talon', 0, 39, 20)
    // Damage per second of fighting: when they meet differs a little from battle to battle.
    let hits = 0
    for (let k = 0, hp = battle.hp[i]; k < 3 / STEP; k++, hp = battle.hp[i]) { battle.step(); if (battle.hp[i] < hp) hits++ }
    return (battle.max[i] - battle.hp[i]) / hits
  }
  assert.ok(duel() > 0); near(duel('ember1') / duel(), 1)
})

test('every project changes something the battle reads, and the strong ones wait for a grown core', () => {
  const plain = baseMods()
  for (const r of RESEARCH) {
    assert.ok(r.skill || r.points || r.tower || Object.keys(r.mods ?? {}).length, r.id)
    for (const key of Object.keys(r.mods ?? {})) assert.ok(key in plain, `${r.id}: ${key}`)
    // A later step never asks for less than the one before it.
    if (r.after) assert.ok((r.core ?? 1) >= (researchById.get(r.after)!.core ?? 1), r.id)
  }
  const deep = RESEARCH.find(r => r.core === 3 && !r.after)!, hall = BUILDS.find(b => b.research?.includes(deep.id))!
  const battle = field({ gold: 9999 }, { gold: 9999 }), { core } = battle.sides[hall.side]
  core.level = 2
  const struct = put(battle, hall.side, hall.id)
  assert.equal(battle.research(struct, deep.id), 'core')
  core.level = 3
  assert.equal(battle.research(struct, deep.id), null)
})

test('richer spoils pay more for every enemy that falls, and thrift lowers every price', () => {
  const earned = [false, true].map(rich => {
    const battle = field({ gold: 9999 })
    if (rich) learn(battle, 0, 'hunt1')
    battle.sides[0].eco = 1
    const i = battle.spawn('warden', 1, 40, 20), { stats } = battle.sides[0]
    battle.spawn('colossus', 0, 41, 20)
    let before = 0
    for (let k = 0; k < 20 / STEP && battle.alive[i]; k++) { before = stats.earned; battle.step() }
    assert.ok(!battle.alive[i])
    return stats.earned - before - battle.income(0) * STEP
  })
  assert.ok(Math.abs(earned[0] - unitById.get('warden')!.bounty) < 1e-6, 'without research a kill pays what the unit is worth')
  assert.ok(Math.abs(earned[1] / earned[0] - 1 - researchById.get('hunt1')!.mods!.bounty!) < .02, earned.join())
  const battle = field({ gold: 99999 }), camp = put(battle, 0, 'talons'), core = battle.sides[0].core
  const prices = () => [battle.buildPrice(0, buildById.get('talons')!), battle.upgradePrice(camp)!, battle.upgradePrice(core)!]
  const before = prices()
  learn(battle, 0, 'ledger')
  prices().forEach((p, i) => assert.equal(p, Math.round(before[i] * battle.sides[0].mods.thrift)))
  assert.ok(battle.sides[0].mods.thrift < 1)
})

test('researched towers beside the buildings shoot at whoever comes near', () => {
  for (const [side, order] of [[0, 'sentry1'], [1, 'pyres1']] as const) {
    const battle = field({ gold: 9999 }, { gold: 9999 }), foe = (1 - side) as Side
    // The site furthest from the core, so that the core does not do the work.
    const { core } = battle.sides[side], far = [...battle.slots[side]].sort((a, b) => Math.hypot(b.x - core.x, b.y - core.y) - Math.hypot(a.x - core.x, a.y - core.y))[0]
    const camp = put(battle, side, side ? 'wardens' : 'talons', far.index)
    camp.jamUntil = 1e9
    const send = () => { for (let k = 0; k < 6; k++) battle.spawn(foe ? 'warden' : 'talon', foe, towerX(camp) + (side ? -5 : 5), camp.y + k * .3) }
    battle.drawing = true
    const shots = () => { battle.fx.length = 0; send(); for (let k = 0; k < 6 / STEP; k++) { camp.hp = camp.max; battle.step() } return battle.fx.filter(e => e.k === 'tower').length }
    assert.equal(shots(), 0, 'a building without a tower is defenceless')
    battle.sides[side].gold = 9999
    learn(battle, side, order)
    assert.ok(battle.sides[side].towers)
    const was = battle.sides[foe].stats.lost
    assert.ok(shots() > 2)
    assert.ok(battle.sides[foe].stats.lost > was)
  }
})

test('the core sends help when the army is nearly gone, and makes a stand when that is switched off', () => {
  const crisis = (relief: boolean) => {
    const battle = field()
    battle.sides[0].relief = relief
    camps(battle, 0, MUSTER_CAMPS)
    battle.time = PERIL.after
    for (let k = 0; k < 40; k++) battle.spawn('warden', 1, 90, 12 + k * .5)
    battle.spawn('talon', 0, 40, 20)
    battle.step(); battle.step()
    return battle
  }
  const helped = crisis(true)
  assert.equal(helped.sides[0].count, 1 + RELIEF[0][0].reduce((sum, [, n]) => sum + n, 0))
  assert.ok(helped.sides[0].reliefAt > helped.time)
  const alone = crisis(false)
  assert.equal(alone.sides[0].count, 1)
  // One tenth is the border: with more troops than that nobody is sent.
  const calm = field()
  camps(calm, 0, MUSTER_CAMPS)
  calm.time = PERIL.after
  for (let k = 0; k < 40; k++) calm.spawn('warden', 1, 90, 12 + k * .5)
  for (let k = 0; k < 8; k++) calm.spawn('talon', 0, 40, 20 + k)
  calm.step(); calm.step()
  assert.equal(calm.sides[0].count, 8)
  // The stand: the same siege costs less than half, and the besiegers fall faster.
  const siege = (relief: boolean) => {
    const battle = field(), { core } = battle.sides[0]
    battle.sides[0].relief = relief
    battle.time = PERIL.after
    // Enough own troops in the far corner that the core has no reason to send any.
    for (let k = 0; k < 30; k++) battle.spawn('colossus', 0, core.x + 40, 3 + k * .2)
    for (let k = 0; k < 24; k++) battle.spawn('warden', 1, core.x + 5 + k % 4, core.y - 4 + k * .35)
    const own = battle.sides[1].stats
    run(battle, 1.5)
    const fell = own.lost
    run(battle, 3.5)
    return { hurt: core.max - core.hp, fell }
  }
  const soft = siege(true), hard = siege(false)
  assert.ok(hard.fell > soft.fell, JSON.stringify([soft, hard]))
  assert.ok(hard.hurt < soft.hurt * (STAND.hurt + .05), JSON.stringify([soft, hard]))
})

test('help from the core and the last muster draw on the camps that stand, so defences alone get no soldiers', () => {
  for (const side of [0, 1] as const) {
    const foe = (1 - side) as Side, horde = resortsOf(side).find(r => r.effect === 'horde')!
    const crisis = (standing: number) => {
      const battle = field()
      camps(battle, side, standing)
      // An attack building is no camp.
      battle.sides[side].gold += 400; put(battle, side, side ? 'flames' : 'wyverns')
      battle.time = PERIL.after
      for (let k = 0; k < 40; k++) battle.spawn(foe ? 'warden' : 'talon', foe, battle.sides[foe].core.x, 12 + k * .5)
      return battle
    }
    const relief = (standing: number) => { const battle = crisis(standing); run(battle, .2); return battle.sides[side].stats.made }
    const muster = (standing: number) => {
      const battle = crisis(standing), own = battle.sides[side]
      own.relief = false; own.perilUntil = Infinity; own.gold = 500
      const why = battle.resort(side, horde.id)
      assert.equal(own.gold, why ? 500 : 500 - horde.cost, 'whoever gets nobody pays nothing')
      assert.equal(why, standing ? null : 'camps')
      return own.stats.made
    }
    for (const [name, sent, full] of [['relief', relief, RELIEF[side][0].reduce((sum, [, n]) => sum + n, 0)], ['muster', muster, horde.troops!.reduce((sum, [, n]) => sum + n, 0)]] as const) {
      const men = [0, 1, 2, 3, 4].map(sent)
      assert.equal(men[0], 0, `${name}: no camp, no soldiers`)
      assert.ok(Math.abs(men[1] - full / 3) <= 1 && Math.abs(men[2] - full * 2 / 3) <= 1, `${name}: ${men}`)
      assert.deepEqual(men.slice(3), [full, full], `${name}: ${MUSTER_CAMPS} camps send everybody, more add nothing`)
    }
    // The camps of the other army do not count, and neither do those that fell.
    const battle = crisis(1)
    camps(battle, foe, 2)
    assert.deepEqual([battle.camps(side), battle.camps(foe)], [1, 2])
    assert.equal(battle.demolish(battle.structs.find(s => s.side === side && s.kind === 'camp')!), null)
    assert.equal(battle.camps(side), 0)
  }
})

test('help from the core and its stand charge for three minutes at least, so camps cannot be skipped', () => {
  assert.ok(PERIL.after >= 180 && PERIL.after <= 300)
  for (const side of [0, 1] as const) {
    const foe = (1 - side) as Side
    // An opening whose camps train nobody, against an enemy that has soldiers.
    const opening = (relief: boolean, time: number) => {
      const battle = field(), { core } = battle.sides[side]
      battle.sides[side].relief = relief
      camps(battle, side, MUSTER_CAMPS)
      battle.time = time
      for (let k = 0; k < 24; k++) battle.spawn(foe ? 'warden' : 'talon', foe, core.x + (side ? -5 - k % 4 : 5 + k % 4), core.y - 4 + k * .35)
      run(battle, 4)
      return { made: battle.sides[side].stats.made, hurt: core.max - core.hp, fell: battle.sides[foe].stats.lost }
    }
    const early = opening(true, 0), late = opening(true, PERIL.after)
    assert.equal(early.made, 0, 'no free troops')
    assert.ok(late.made > 0)
    assert.deepEqual(opening(false, 0), early, 'switching the help off early buys nothing')
    assert.ok(opening(false, PERIL.after).hurt < early.hurt * .7)
  }
  // It is ready by itself once charged, and the choice made before counts.
  const battle = field()
  battle.sides[1].relief = false
  assert.equal(battle.charge, 0)
  battle.time = PERIL.after / 2
  assert.deepEqual([battle.charge, battle.charged], [.5, false])
  battle.time = PERIL.after - .5
  for (const side of [0, 1] as const) for (let k = 0; k < 12; k++) battle.spawn(side ? 'warden' : 'talon', side, 60 + k * .3, 20)
  battle.step()
  assert.deepEqual([battle.stands(0), battle.stands(1)], [false, false])
  run(battle, 1)
  assert.deepEqual([battle.stands(0), battle.stands(1)], [false, true])
  assert.deepEqual([battle.charge, battle.charged], [1, true])
})

test('from level 4 on the core raises towers that reach the whole field and spare only the enemy core', () => {
  const towers = (battle: Battle, side: Side) => battle.structs.filter(s => s.kind === 'bastion' && s.side === side)
  for (const map of MAPS) for (const mirror of [false, true]) {
    const battle = field({ gold: 99999, eco: 1 }, { gold: 99999, eco: 1 }, { map: map.id, mirror })
    for (const side of [0, 1] as const) for (let level = 2; level <= MAX_CORE; level++) {
      assert.equal(battle.upgrade(battle.sides[side].core), null)
      const own = towers(battle, side)
      assert.equal(own.length, BASTIONS[level - 1], `${map.id}: side ${side} at level ${level}`)
      assert.equal(own.length > 0, level >= 4)
      for (const tower of own) {
        assert.equal(tower.level, level - 3)
        for (const other of battle.structs) if (other !== tower) assert.ok(battle.gap(other, tower.x, tower.y) > .9, `${map.id}: a tower stands in ${other.def?.id ?? other.kind}`)
        for (const slot of battle.slots[side]) assert.ok(Math.hypot(slot.x - tower.x, slot.y - tower.y) > 3.6, `${map.id}: a tower stands on site ${slot.index}`)
      }
    }
  }
  for (const side of [0, 1] as const) {
    const battle = field({ gold: 99999 }, { gold: 99999 }), foe = (1 - side) as Side, enemy = battle.sides[foe].core
    // Late enough for the core to call help from its camps, which clears away the giants further down.
    // Nobody repairs them, so whatever is paid here would be for the towers.
    camps(battle, side, MUSTER_CAMPS)
    battle.sides[side].auto = false
    battle.time = PERIL.after
    // One enemy building far away, and enemies that stand right against their own core.
    const camp = put(battle, foe, foe ? 'wardens' : 'talons')
    for (let level = 2; level <= 4; level++) battle.upgrade(battle.sides[side].core)
    for (let k = 0; k < 12; k++) battle.spawn(foe ? 'warden' : 'talon', foe, enemy.x + (foe ? -3 : 3), enemy.y - 1 + k * .2)
    const before = battle.sides[foe].stats.lost
    run(battle, 30)
    assert.ok(battle.sides[foe].stats.lost > before, 'the towers hit troops')
    assert.ok(!camp.alive || camp.hp < camp.max, 'the towers hit buildings')
    assert.equal(enemy.hp, enemy.max, 'the towers never touch the core')
    // A tower that falls comes back by itself, free of charge.
    const [tower] = towers(battle, side), gold = battle.sides[side].gold
    tower.hp = 1
    battle.sides[foe].core.level = 1
    for (let k = 0; k < 3; k++) battle.spawn(foe ? 'magma' : 'colossus', foe, tower.x + (side ? -2.6 : 2.6), tower.y - 1 + k)
    for (let i = 0; i < 20 / STEP && tower.alive; i++) { tower.hp = Math.min(tower.hp, 1); battle.step() }
    assert.ok(!tower.alive)
    const fell = battle.time
    run(battle, BASTION.again - 3)
    assert.equal(towers(battle, side).length, 1, `still down ${battle.time - fell} s later`)
    run(battle, 5)
    assert.equal(towers(battle, side).length, 2)
    assert.equal(battle.sides[side].gold, gold)
  }
})

test('charges: from a set camp level the first blow, and only that one, throws the enemy back and hurts everyone near', () => {
  const chargers = UNITS.filter(u => u.charge)
  assert.ok([0, 1].every(side => chargers.filter(u => u.side === side).length >= 3))
  for (const unit of chargers) {
    const { level, radius } = unit.charge!, side = unit.side, foe = (1 - side) as Side, dir = side ? -1 : 1
    const clash = (rank: number) => {
      const battle = field(), victim = foe ? 'warden' : 'talon'
      battle.drawing = true; battle.sides[0].relief = battle.sides[1].relief = false
      battle.spawn(unit.id, side, 40, 30, -1, rank)
      for (let k = 0; k < 5; k++) battle.spawn(victim, foe, 40 + dir * (unit.r + 1.4), 29.4 + k * .3)
      const others = Array.from({ length: battle.top }, (_, i) => i).filter(i => battle.side[i] === foe), from: number[] = []
      let slams = 0, thrown = 0
      for (let i = 0; i < 6 / STEP; i++) {
        battle.step()
        for (const fx of battle.fx) if (fx.k === 'slam') slams++
        battle.fx.length = 0
        others.forEach((j, k) => { if (battle.flung[j] > battle.time) thrown = Math.max(thrown, (battle.x[j] - (from[k] ??= battle.x[j])) * dir) })
      }
      return { slams, thrown, hurt: others.filter(i => !battle.alive[i] || battle.hp[i] < battle.max[i]).length }
    }
    assert.equal(clash(level - 1).slams, 0, unit.id + ' must not charge below level ' + level)
    const hit = clash(level)
    assert.equal(hit.slams, 1, unit.id)
    assert.ok(hit.thrown > .4, unit.id + ' ' + JSON.stringify(hit))
    if (radius > 1) assert.ok(hit.hurt >= 2, unit.id + ' ' + JSON.stringify(hit))
  }
})

test('last resorts charge for three minutes, then open to an army under a fifth of all troops', () => {
  const brink = (side: Side, after = true, own = 4) => {
    const battle = field({ gold: 500 }, { gold: 500 }), foe = (1 - side) as Side
    battle.sides[0].relief = battle.sides[1].relief = false
    if (after) battle.time = PERIL.after
    for (let k = 0; k < 40; k++) battle.spawn(foe ? 'warden' : 'talon', foe, foe ? 110 : 18, 12 + k * .8)
    for (let k = 0; k < own; k++) battle.spawn(side ? 'magma' : 'colossus', side, side ? 110 : 18, 20 + k * 3)
    battle.step()
    return battle
  }
  for (const side of [0, 1] as const) {
    const foe = (1 - side) as Side, id = (effect: string) => resortsOf(side).find(r => r.effect === effect)!.id
    assert.deepEqual(resortsOf(side).map(r => r.effect), ['horde', 'wrath', 'soul'])
    for (const def of RESORTS) if (def.side === side) {
      assert.equal(brink(side, false).resort(side, def.id), 'calm', 'too early')
      assert.equal(brink(side, true, 20).resort(side, def.id), 'calm', 'too many troops')
      assert.equal(brink(foe).resort(foe, def.id), 'unknown', 'it belongs to the other army')
    }
    // A cheap crowd.
    const crowd = brink(side)
    camps(crowd, side, MUSTER_CAMPS)
    crowd.sides[side].gold = 500
    const many = resortsOf(side)[0].troops!.reduce((sum, [, n]) => sum + n, 0), count = crowd.sides[side].count
    assert.equal(crowd.resort(side, id('horde')), null)
    assert.ok(crowd.sides[side].count === count + many && many >= 70)
    assert.equal(crowd.sides[side].gold, 500 - resortsOf(side)[0].cost)
    assert.equal(crowd.resort(side, id('horde')), 'cooling')
    // A strike on every enemy soldier, and on nothing else.
    const storm = brink(side), camp = storm.build(foe, 0, foe ? 'wardens' : 'talons')
    assert.equal(camp, null)
    const giant = storm.spawn(foe ? 'magma' : 'colossus', foe, 44, 30), built = storm.structs.map(s => s.hp), mine = storm.sides[side].count
    assert.equal(storm.resort(side, id('wrath')), null)
    assert.equal(storm.sides[side].count, mine)
    assert.deepEqual(storm.structs.map(s => s.hp), built)
    assert.ok(giant === undefined || Math.abs(storm.max[giant] * (1 - WRATH.share) - WRATH.flat - storm.hp[giant]) < 1, `${storm.max[giant]} -> ${storm.hp[giant]}`)
    assert.equal(storm.resort(side, id('wrath')), 'spent')
    storm.step()
    assert.ok(storm.sides[foe].count <= 2, 'foot soldiers do not survive it')
    // Fresh strength for whoever is left.
    const soul = brink(side)
    for (let i = 0; i < soul.top; i++) if (soul.side[i] === side) soul.hp[i] = 5
    assert.equal(soul.resort(side, id('soul')), null)
    for (let i = 0; i < soul.top; i++) if (soul.alive[i] && soul.side[i] === side) assert.equal(soul.hp[i], soul.max[i])
    assert.ok(soul.sides[side].rageUntil > soul.time && soul.sides[side].guardUntil > soul.time)
  }
})

test('a sharp general uses the last resorts, a clumsy one forgets them', () => {
  const tries = (wit: number) => {
    const battle = field({ gold: 0 }, { gold: 400 })
    battle.drawing = true
    battle.time = PERIL.after
    for (let k = 0; k < 60; k++) battle.spawn('talon', 0, 40, 12 + k * .5)
    const general = new Commander(battle, 1, { wit, seed: 2 })
    let used = 0
    for (let i = 0; i < 40 / STEP; i++) { general.update(); battle.step(); used += battle.fx.filter(fx => fx.k === 'resort').length; battle.fx.length = 0 }
    return used
  }
  assert.ok(tries(1) > 0)
  assert.equal(tries(.1), 0)
})

test('a chest adds crystals and strategy points at once', () => {
  const battle = field({ gold: 10, points: 3 })
  battle.gift(0, 99999, 9999)
  assert.deepEqual([battle.sides[0].gold, battle.sides[0].points, battle.sides[0].pointsTotal, battle.sides[1].gold], [100009, 10002, 10002, 0])
  assert.equal(battle.summon(0, 'wolfpack'), null)
})

test('the AI pilot runs the army, reports what it did and leaves the switches of the player alone', () => {
  const level = getLevel(8), battle = new Battle(level.config, 5), own = battle.sides[level.side]
  // Switched on in the middle of a battle, it starts at once.
  run(battle, 20)
  own.auto = false; own.relief = false
  const aide = new Commander(battle, level.side, { wit: 1, seed: 9, steward: true }), built = battle.structs.filter(s => s.side === level.side && s.def).length
  assert.equal(aide.deed, null)
  for (let i = 0; i < 60 / STEP; i++) { aide.update(); battle.step() }
  assert.ok(battle.structs.filter(s => s.side === level.side && s.def).length > built)
  assert.ok(aide.deed)
  assert.deepEqual([own.auto, own.relief], [false, false])
})

test('a general never tears down a hall only to build it again', () => {
  for (const side of [0, 1] as const) {
    const battle = field({ gold: 1e6, points: 0, slots: 10 }, { gold: 1e6, points: 0, slots: 10 })
    battle.sides[side].core.level = 3
    const general = new Commander(battle, side, { wit: 1, seed: 4 }), halls = new Map<number, string>(), raised: Record<string, number> = {}
    for (let i = 0; i < 300 / STEP; i++) {
      battle.sides[side].gold = 1e6
      for (const { core } of battle.sides) core.hp = core.max
      general.update(); battle.step()
      for (const s of battle.structs) if (s.side === side && s.def?.research && !halls.has(s.id)) { halls.set(s.id, s.def.id); raised[s.def.id] = (raised[s.def.id] ?? 0) + 1 }
    }
    assert.ok(Object.values(raised).length > 0 && Object.values(raised).every(n => n <= 4), JSON.stringify(raised))
    assert.ok(battle.sides[side].done.size > 12, 'with money to burn it researches the dear projects too')
  }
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
