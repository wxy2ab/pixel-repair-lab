import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Bot, runLevel, type BotMode } from '../src/web/minigames/hero-towers/bot'
import { CHEAT_GOLD, Engine, ICE_MELT, ICE_TAPS, PREP_HARVEST_CAP, projectOnPath, RUBBLE_TAPS, samplePath, SELF_MENDS, type GameEvent } from '../src/web/minigames/hero-towers/engine'
import * as THREE from 'three'
import { bossPlanFor, BOSSES, FINAL_BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { bossBody, chisel, crestAt, extentOf, WING_MOUNT } from '../src/web/minigames/hero-towers/bosslook'
import { CHAPTERS, chapterLevel, chapterOf } from '../src/web/minigames/hero-towers/chapters'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { DRESSED, planBackdrop, runOn } from '../src/web/minigames/hero-towers/backdrop'
import { BARRIERS, dragonCost, dragonDuration, HERO_SKILLS, heroLevelFor, HEROES, heroXpFor, type HeroId } from '../src/web/minigames/hero-towers/hero'
import { DIFFICULTIES, DIFFICULTY_ORDER, DIFFICULTY_TUNE, getLevel, groupSpan, LEVEL_COUNT, LEVEL_TUNE, laneSpread, marchTime, roadFactor, roleOf } from '../src/web/minigames/hero-towers/levels'
import { distanceToPaths, PAD_RADIUS, pathLength, ROAD_HALF } from '../src/web/minigames/hero-towers/maps'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { PAVED, planRoads, ROAD_KINDS, ROAD_WIDE, type RoadKind, type RoadReason } from '../src/web/minigames/hero-towers/roads'
import { CASTLES, GIANTS, WALL } from '../src/web/minigames/hero-towers/scenery'
import { ModelLibrary, type Shapes } from '../src/web/minigames/hero-towers/models'
import { TECH, TECH_COSTS, TECH_ORDER, techFor, techSpent } from '../src/web/minigames/hero-towers/tech'
import { tauntFor } from '../src/web/minigames/hero-towers/text'
import { keptTowers, MIN_TOWERS, NEUTRAL_TOWERS, TOWER_ORDER, TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { JamMode, LevelDef } from '../src/web/minigames/hero-towers/types'

const levels = Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i + 1))
/** The same battles without acts, whose hosts change who marches in the later ones. See hero-towers-acts.test.ts for those. */
const unstaged = Array.from({ length: LEVEL_COUNT }, (_, i) => getLevel(i + 1, 'normal', false, true, true, true, true, true, true, false))
const battlefields = [...levels, ...QUESTS.map(q => questLevel(q))]

/** Steps the engine for up to `seconds`, collecting its events, and stops early once `done` says so. */
function play(engine: Engine, seconds: number, done?: (events: GameEvent[]) => boolean) {
  const seen: GameEvent[] = []
  for (let i = 0; i < seconds * 30; i++) {
    engine.step()
    seen.push(...engine.drainEvents())
    if (done?.(seen)) break
  }
  return seen
}
/** Calls waves back to back until `wave` has started. The castle gets endless lives so nothing ends early. */
function reachWave(engine: Engine, wave: number) {
  engine.lives = 1e6
  const seen: GameEvent[] = []
  for (let i = 0; i < 30 * 3000 && engine.wave < wave; i++) {
    if (engine.canCallWave()) engine.callWave()
    engine.step()
    seen.push(...engine.drainEvents())
  }
  assert.equal(engine.wave, wave)
  return seen
}

test('eighty bilingual levels put a mini boss every 5 waves, a big boss every 10 and a final boss last', () => {
  assert.equal(levels.length, 80)
  assert.equal(new Set(levels.map(l => l.title.zh)).size, 80)
  assert.equal(new Set(levels.map(l => l.title.en)).size, 80)
  for (const level of levels) {
    const last = level.waves.length
    assert.ok(last >= 6, `level ${level.number} has ${last} waves`)
    level.waves.forEach((wave, i) => {
      const w = i + 1
      // Elite waves bring several mini bosses between the usual boss waves.
      assert.equal(wave.boss, w === last ? 3 : w % 10 === 0 ? 2 : w % 5 === 0 || wave.elite ? 1 : undefined, `level ${level.number} wave ${w}`)
      if (wave.boss && !wave.elite) assert.ok(wave.groups.some(g => ENEMIES[g.kind].boss === wave.boss), `level ${level.number} wave ${w} brings its own boss`)
      for (const group of wave.groups) {
        assert.ok(ENEMIES[group.kind], group.kind)
        assert.ok(group.path < level.map.paths.length)
      }
    })
    assert.ok(level.waves[last - 1].groups.some(g => g.kind === FINAL_BOSSES[level.number - 1]), `level ${level.number} brings its own final boss`)
  }
  assert.ok(levels.some(l => l.waves.length >= 20), 'late levels reach 20 waves with two big bosses')
})

test('towers can only stand on fixed pads that keep clear of the roads and of each other', () => {
  for (const level of levels) {
    const { pads, paths } = level.map
    assert.ok(pads.length >= 9)
    for (const [i, pad] of pads.entries()) {
      assert.ok(distanceToPaths(pad, paths) >= ROAD_HALF + PAD_RADIUS * .9, `level ${level.number} pad ${i} sits on the road`)
      for (const other of pads.slice(i + 1)) assert.ok(Math.hypot(pad.x - other.x, pad.z - other.z) >= PAD_RADIUS * 2)
    }
  }
  const engine = new Engine(getLevel(1))
  assert.equal(engine.build(-1, 'archer'), false)
  assert.equal(engine.build(levels[0].map.pads.length, 'archer'), false)
  assert.equal(engine.build(0, 'lightning'), false, 'locked on level 1')
  assert.equal(engine.build(0, 'archer'), true)
  assert.equal(engine.build(0, 'mage'), false, 'pad already taken')
})

test('eighteen tower types mix damage, targets and speeds, with four base levels and two to five specializations of three to five skills', () => {
  assert.deepEqual([...TOWER_ORDER].sort(), ['archer', 'ballista', 'balloon', 'barracks', 'binding', 'bomb', 'cannon', 'cavalry', 'elemental',
    'elves', 'fire', 'lightning', 'mage', 'necro', 'outriders', 'quake', 'ratnest', 'rocket'])
  const kinds = TOWER_ORDER.map(kind => TOWERS[kind])
  for (const type of ['physical', 'magic']) assert.ok(kinds.some(t => t.type === type), type)
  for (const target of ['ground', 'both']) assert.ok(kinds.some(t => t.targets === target), target)
  for (const speed of ['fast', 'medium', 'slow']) assert.ok(kinds.some(t => t.speed === speed), speed)
  for (const tower of kinds) {
    assert.ok(tower.name.zh && tower.name.en && tower.role.zh && tower.role.en)
    assert.equal(tower.levels.length, 4)
    for (let i = 1; i < 4; i++) assert.ok(tower.levels[i].cost > 0 && tower.levels[i].dmg[1] >= tower.levels[i - 1].dmg[1], `${tower.kind} level ${i + 1}`)
    assert.ok(tower.specs.length >= 2 && tower.specs.length <= 5, `${tower.kind} has ${tower.specs.length} specs`)
    for (const spec of tower.specs) {
      assert.ok(spec.name.zh && spec.name.en && spec.desc.zh && spec.desc.en)
      assert.ok(spec.skills.length >= 3 && spec.skills.length <= 5, `${tower.kind}/${spec.id} has ${spec.skills.length} skills`)
      assert.equal(new Set(spec.skills.map(k => k.id)).size, spec.skills.length, `${tower.kind}/${spec.id} repeats a skill`)
      for (const skill of spec.skills) {
        assert.ok(skill.cost.every(c => c > 0) && skill.desc(3).zh && skill.desc(3).en)
        assert.ok(skill.name.zh && skill.name.en, `${tower.kind}/${spec.id}/${skill.id} needs a name`)
      }
    }
  }
  assert.deepEqual(levels[0].towers, ['archer', 'barracks', 'mage', 'cannon'])
  assert.equal(levels[59].towers.length, 18)
  assert.equal(levels[79].towers.length, 18)
  // Neutral towers come with the map: they level up but have no specializations and never appear in the build menu.
  for (const kind of NEUTRAL_TOWERS) {
    assert.equal(TOWERS[kind].neutral, true)
    assert.equal(TOWERS[kind].specs.length, 0)
    assert.equal(TOWERS[kind].levels.length, 4)
    assert.ok(levels.every(l => !l.towers.includes(kind)))
  }
})

test('enemies cover air, heavy armor, magic resistance, speed and three boss tiers', () => {
  const all = Object.values(ENEMIES)
  assert.ok(all.some(e => e.flying && !e.boss))
  assert.ok(all.some(e => e.armor >= .5 && !e.boss))
  assert.ok(all.some(e => e.mr >= .6 && !e.boss))
  assert.ok(all.some(e => e.speed >= 1.9 && !e.boss))
  for (const tier of [1, 2, 3]) assert.ok(all.some(e => e.boss === tier), 'boss tier ' + tier)
  assert.ok(all.some(e => e.boss === 3 && e.flying), 'a flying final boss')
  // Only some bosses block pads or freeze towers, and each kind of jam exists.
  const jammers = all.filter(e => e.jam)
  assert.ok(jammers.every(e => e.boss), 'only bosses jam pads')
  assert.ok(jammers.length < all.filter(e => e.boss).length, 'not every boss jams')
  for (const mode of ['rubble', 'seal', 'ice']) assert.ok(jammers.some(e => e.jam!.mode === mode), mode)
})

test('level 1–4 upgrades come first, the fifth step picks a specialization, then its skills train and selling refunds', () => {
  const engine = new Engine(getLevel(1))
  engine.gold = 5000
  assert.ok(engine.build(0, 'archer'))
  const tower = engine.towers[0]!
  assert.equal(engine.chooseSpec(tower.id, TOWERS.archer.specs[0].id), false, 'needs level 4')
  for (let level = 2; level <= 4; level++) assert.ok(engine.upgrade(tower.id))
  assert.equal(tower.level, 4)
  assert.equal(engine.upgradeCost(tower), null)
  assert.equal(engine.upgrade(tower.id), false)
  const before = tower.stats.dmg[1]
  const spec = TOWERS.archer.specs[1]
  assert.ok(engine.chooseSpec(tower.id, spec.id))
  assert.equal(engine.chooseSpec(tower.id, TOWERS.archer.specs[0].id), false, 'a specialization is final')
  const skill = spec.skills[0].id
  for (let rank = 1; rank <= 3; rank++) assert.ok(engine.upgradeSkill(tower.id, skill))
  assert.equal(engine.skillCost(tower, skill), null)
  assert.equal(tower.ranks[skill], 3)
  assert.ok(tower.stats.dmg[1] >= before)
  const gold = engine.gold, refund = engine.sellValue(tower)
  assert.ok(engine.sell(tower.id))
  assert.equal(engine.gold, gold + refund)
  assert.equal(engine.towers[0], null)
})

test('ground-only towers ignore flyers and armor or magic resistance blunts the matching damage', () => {
  const engine = new Engine(getLevel(60))
  engine.gold = 5000
  const pad = engine.level.map.pads[0]
  assert.ok(engine.build(0, 'cannon'))
  assert.ok(engine.build(1, 'archer'))
  const cannon = engine.towers[0]!, archer = engine.towers[1]!
  const bat = engine.spawnEnemy('bat', 0, 4)
  Object.assign(bat, { x: pad.x + 1, z: pad.z })
  Object.assign(engine.towers[1]!, { x: pad.x, z: pad.z + 1 })
  assert.equal(engine.inRange(cannon).includes(bat), false)
  assert.equal(engine.inRange(archer).includes(bat), true)
  const knight = engine.spawnEnemy('knight', 0, 4), warlock = engine.spawnEnemy('warlock', 0, 4)
  const hit = (e: typeof knight, type: 'physical' | 'magic' | 'true') => {
    const hp = e.hp
    engine.damage(e, 50, type, null, 0)
    const dealt = hp - e.hp
    e.hp = hp
    return dealt
  }
  assert.ok(hit(knight, 'physical') < hit(knight, 'magic'))
  assert.ok(hit(warlock, 'magic') < hit(warlock, 'physical'))
  assert.equal(hit(knight, 'true'), 50)
})

test('the hero walks, casts skills with cooldowns, learns the last one later and builds walls only on the road', () => {
  const engine = new Engine(getLevel(1))
  const hero = engine.hero
  assert.deepEqual(hero.ranks, { whirlwind: 1, meteor: 1, starCharge: 1, oathwall: 0, dragon: 0 })
  assert.ok(HERO_SKILLS.oathwall.unlock > 1)
  assert.equal(engine.castSkill('oathwall'), false)
  const road = engine.paths[0].pts[Math.floor(engine.paths[0].pts.length / 2)]
  assert.ok(engine.castSkill('meteor', road.x, road.z))
  assert.ok(hero.cds.meteor > 0)
  assert.equal(engine.castSkill('meteor', road.x, road.z), false)
  // Battles from before the heroes had skills of their own still call for reinforcements.
  const before = new Engine(getLevel(1, 'normal', false, true, true, true, true, true, true, false)), units = before.units.length
  assert.deepEqual(before.hero.ranks, { whirlwind: 1, meteor: 1, reinforce: 1, rally: 0, dragon: 0 })
  assert.ok(before.castSkill('reinforce', road.x, road.z))
  assert.ok(before.units.length > units, 'reinforcements arrive')
  const target = engine.level.map.pads[3]
  assert.ok(engine.moveHero(target.x + 2, target.z))
  for (let i = 0; i < 30 * 8; i++) engine.step()
  assert.ok(Math.hypot(hero.unit.x - target.x - 2, hero.unit.z - target.z) < .6, 'hero reached the spot')
  assert.equal(engine.barrierProblem('barricade', target.x, target.z), 'road')
  const spot = engine.paths[0].pts[Math.floor(engine.paths[0].pts.length * .45)]
  assert.equal(engine.orderBarrier('barricade', spot.x, spot.z), null)
  for (let i = 0; i < 30 * 20 && !engine.barriers.length; i++) engine.step()
  assert.equal(engine.barriers.length, 1)
})

test('maps carry harvestable trees and rocks, little NPC scenes, hidden caves, detours and neutral towers', () => {
  let caves = 0, detours = 0, quakes = 0, neutral = 0, cameos = 0
  for (const level of levels) {
    const { map } = level
    assert.ok(map.nodes.length >= 6, `level ${level.number} has ${map.nodes.length} nodes`)
    for (const node of map.nodes) {
      assert.ok(node.gold > 0 && node.hits > 0)
      assert.ok(distanceToPaths(node, map.paths) >= ROAD_HALF + 1.05, `level ${level.number}: a node sits on a road`)
      assert.ok(map.pads.every(p => Math.hypot(p.x - node.x, p.z - node.z) >= PAD_RADIUS + 1.05), `level ${level.number}: a node sits on a pad`)
    }
    assert.ok(map.vignettes.length >= 2 && map.vignettes.length <= 4, `level ${level.number} has ${map.vignettes.length} scenes`)
    for (const v of map.vignettes) assert.ok(distanceToPaths(v, map.paths) >= ROAD_HALF + 2.4, `level ${level.number}: ${v.kind} is on a road`)
    // Hidden routes are listed and each one is opened by exactly one event.
    for (const cave of map.caves) {
      assert.ok(map.hidden.includes(cave.path))
      assert.equal(level.events.filter(ev => ev.kind === 'cave' && map.caves[ev.cave] === cave).length, 1)
    }
    for (const d of map.detours) {
      assert.ok(map.hidden.includes(d.alt) && !map.hidden.includes(d.base))
      // The detour keeps the road before and after the closed stretch.
      assert.deepEqual(map.paths[d.alt].slice(0, d.from), map.paths[d.base].slice(0, d.from))
      assert.deepEqual(map.paths[d.alt].slice(d.altTo + 1), map.paths[d.base].slice(d.to + 1))
    }
    const last = level.waves.length
    for (const ev of level.events) assert.ok(ev.wave >= 3 && ev.wave < last, `level ${level.number} event on wave ${ev.wave}`)
    for (const wave of level.cameos) assert.ok(wave > 1 && wave < last && wave % 5 !== 0)
    for (const n of map.neutral) assert.ok(NEUTRAL_TOWERS.includes(n.kind) && n.pad < map.pads.length)
    caves += map.caves.length
    detours += map.detours.length
    quakes += level.events.filter(ev => ev.kind === 'quake' && ev.detour === undefined).length
    neutral += map.neutral.length ? 1 : 0
    cameos += level.cameos.length ? 1 : 0
  }
  assert.ok(caves >= 15 && detours >= 15 && quakes >= 8 && neutral >= 15, `${caves} caves, ${detours} detours, ${quakes} quakes, ${neutral} neutral maps`)
  assert.ok(cameos >= 60, `${cameos} levels with a final boss visit`)
  const kinds = new Set(levels.flatMap(l => l.map.vignettes.map(v => v.kind)))
  assert.deepEqual([...kinds].sort(), ['frogs', 'goats', 'goblins', 'herbalist', 'hunter', 'monkeys', 'penguins', 'prospector', 'rockspirits', 'woodcutter'])
})

test('every level is one composed picture: a story, a landmark, and scenery, water and bridges that keep clear of the game', () => {
  const shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8')) as Record<string, unknown>
  const stories = new Set<string>()
  for (const level of battlefields) {
    const { map } = level
    const scene = map.scene
    const where = `level ${level.number} (${scene.site})`
    assert.ok(level.story.zh.length >= 12 && level.story.en.length >= 30, `${where} needs a story`)
    stories.add(level.story.en)
    assert.ok(scene.focus.r >= 1, `${where} has no landmark`)
    for (const d of map.decor) {
      assert.ok(shapes[d.model], `${where} uses a missing model: ${d.model}`)
      // Scenery never stands on a road or a tower pad, apart from the gates and walkways roads pass through.
      if (!ROAD_PIECES.has(d.model)) assert.ok(distanceToPaths(d, map.paths) >= ROAD_HALF + .2, `${where}: ${d.model} at ${d.x},${d.z} is on a road`)
      assert.ok(map.pads.every(p => Math.hypot(p.x - d.x, p.z - d.z) >= PAD_RADIUS + .2), `${where}: ${d.model} is on a pad`)
    }
    // Water keeps off the pads, and meets a road only under a bridge.
    for (const pool of scene.pools) {
      for (const p of map.pads) assert.ok(!inside(pool.points, p.x, p.z) && edgeDistance(pool.points, p) >= PAD_RADIUS - .05, `${where}: a pad is in a pool`)
      for (const path of map.paths) for (const p of path) assert.ok(!inside(pool.points, p.x, p.z), `${where}: a road runs through a pool`)
    }
    for (const river of scene.rivers) {
      for (const p of map.pads) assert.ok(lineDistance(river.points, p) >= river.half + PAD_RADIUS, `${where}: a pad is in the river`)
      for (const path of map.paths.slice(0, map.lanes)) for (const p of path) {
        if (lineDistance(river.points, p) >= river.half + ROAD_HALF * .5) continue
        assert.ok(scene.bridges.some(b => Math.hypot(b.x - p.x, b.z - p.z) <= b.length / 2 + 1.2), `${where}: a road fords the river at ${p.x},${p.z}`)
      }
    }
    // The level's own name, after its chapter's, promises what the map shows.
    const name = level.title.en.split(' · ')[1]
    if (/Bridge/.test(name)) assert.ok(scene.bridges.length >= 1, `${where} is named for a bridge but has none`)
    if (/Lake|Oasis|Springs|Shallows/.test(name)) assert.ok(scene.pools.length >= 1 || scene.sea, `${where} is named for water but has none`)
    if (/River|Ford|Brook|Crossing/.test(name)) assert.ok(scene.rivers.length >= 1, `${where} is named for a river but has none`)
  }
  assert.equal(stories.size, battlefields.length, 'each level tells its own story')
})

const ROAD_PIECES = new Set(['gatehouse', 'wallbreach', 'plankway'])
function inside(pts: { x: number; z: number }[], x: number, z: number) {
  let c = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j]
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c
  }
  return c
}
function segment(a: { x: number; z: number }, b: { x: number; z: number }, p: { x: number; z: number }) {
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l))
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t)
}
function edgeDistance(pts: { x: number; z: number }[], p: { x: number; z: number }) {
  let best = Infinity
  for (let i = 0; i < pts.length; i++) best = Math.min(best, segment(pts[i], pts[(i + 1) % pts.length], p))
  return best
}
function lineDistance(pts: { x: number; z: number }[], p: { x: number; z: number }) {
  let best = Infinity
  for (let i = 1; i < pts.length; i++) best = Math.min(best, segment(pts[i - 1], pts[i], p))
  return best
}

test('eleven taps on the lives counter grant 999999 gold, and the hero chops trees for gold', () => {
  const engine = new Engine(getLevel(1))
  const gold = engine.gold
  assert.ok(engine.grant())
  assert.equal(engine.gold, gold + CHEAT_GOLD)
  assert.equal(CHEAT_GOLD, 999999)
  assert.deepEqual(engine.drainEvents().find(ev => ev.t === 'grant'), { t: 'grant', amount: 999999 })

  const u = engine.hero.unit
  const node = engine.nearestNode(u.x, u.z, 99)!
  assert.ok(node, 'a tree or rock to harvest')
  const before = engine.gold
  assert.ok(engine.harvestNode(node.id))
  const events = play(engine, 40, seen => seen.some(ev => ev.t === 'harvest'))
  assert.equal(node.alive, false)
  assert.equal(engine.gold, before + node.gold)
  assert.equal(events.filter(ev => ev.t === 'chop').length, node.maxHits - 1, 'one chop per hit before it falls')
  assert.equal(engine.harvestNode(node.id), false, 'a felled tree is gone')
  assert.ok(Math.hypot(u.x - node.x, u.z - node.z) < node.r + 1.2, 'the hero walked over to it')
})

test('caves burst open and quakes reroute roads, each announced a wave ahead', () => {
  const caveLevel = levels.find(l => l.map.caves.length)!
  const cave = caveLevel.map.caves[0]
  const caveEvent = caveLevel.events.find(ev => ev.kind === 'cave')!
  const engine = new Engine(caveLevel)
  assert.equal(engine.live[cave.path], false, 'the cave route starts sealed')
  const before = reachWave(engine, caveEvent.wave - 1)
  assert.ok(before.some(ev => ev.t === 'rumble' && ev.kind === 'cave'), 'a rumble warns one wave early')
  assert.equal(engine.live[cave.path], false)
  const opened = reachWave(engine, caveEvent.wave)
  assert.ok(opened.some(ev => ev.t === 'cave'))
  assert.equal(engine.live[cave.path], true)
  play(engine, 20)
  assert.ok(engine.enemies.some(e => e.path === cave.path), 'monsters come out of the cave')

  const detourLevel = levels.find(l => l.map.detours.length)!
  const d = detourLevel.map.detours[0]
  const quake = detourLevel.events.find(ev => ev.kind === 'quake' && ev.detour === 0)!
  const shaken = new Engine(detourLevel)
  assert.equal(shaken.live[d.alt], false)
  assert.ok(reachWave(shaken, quake.wave - 1).some(ev => ev.t === 'rumble' && ev.kind === 'quake'))
  const events = reachWave(shaken, quake.wave)
  assert.ok(events.some(ev => ev.t === 'quake' && ev.detour === 0))
  assert.equal(shaken.live[d.base], false, 'the old road is closed')
  assert.equal(shaken.live[d.alt], true, 'the new road is open')
  assert.ok(shaken.lane.includes(d.alt) && !shaken.lane.includes(d.base), 'new enemies take the new road')
  assert.ok(shaken.nodes.some(n => n.decor < 0), 'quakes leave rocks to quarry')
})

/** Puts a boss of `kind` in the middle of the road with towers on every pad nearby, then waits for its jam. */
function bossJam(kind: string) {
  const engine = new Engine(getLevel(60))
  engine.gold = 1e6
  engine.lives = 1e6
  engine.callWave()
  const path = engine.paths[0]
  const boss = engine.spawnEnemy(kind, 0, path.length * .45)
  boss.hp = boss.maxHp = 1e9
  const pads = engine.level.map.pads
  pads.forEach((p, i) => { if (Math.hypot(p.x - boss.x, p.z - boss.z) < 10) engine.build(i, 'archer') })
  const events = play(engine, 40, seen => seen.some(ev => ev.t === 'jam'))
  const jam = events.find(ev => ev.t === 'jam') as Extract<GameEvent, { t: 'jam' }> | undefined
  assert.ok(jam, kind + ' jams a pad')
  return { engine, events, boss, pad: jam.pad, mode: jam.mode as JamMode }
}

test('bosses stop to roar, bury pads in rubble, seal them or freeze towers, and the player clears them', () => {
  const byMode = (mode: JamMode) => Object.entries(ENEMIES).find(([, e]) => e.jam?.mode === mode)![0]

  const rubble = bossJam(byMode('rubble'))
  assert.ok(rubble.events.some(ev => ev.t === 'roar' && ev.enemy === rubble.boss.id), 'the boss roars')
  assert.equal(rubble.mode, 'rubble')
  const jam = rubble.engine.jamOf(rubble.pad)!
  assert.deepEqual([jam.mode, jam.left], ['rubble', RUBBLE_TAPS])
  const buried = rubble.engine.towers[rubble.pad]
  if (buried) assert.ok(rubble.engine.jammed(buried))
  else assert.equal(rubble.engine.build(rubble.pad, 'archer'), false, 'nothing can be built on rubble')
  for (let i = 0; i < RUBBLE_TAPS - 1; i++) assert.ok(rubble.engine.tapPad(rubble.pad))
  assert.ok(rubble.engine.jamOf(rubble.pad), 'one more tap needed')
  assert.ok(rubble.engine.tapPad(rubble.pad))
  assert.equal(rubble.engine.jamOf(rubble.pad), null)

  const seal = bossJam(byMode('seal'))
  const sealed = seal.engine.jamOf(seal.pad)!
  assert.equal(sealed.mode, 'seal')
  assert.equal(sealed.cost, Math.round(40 + 60 * 2))
  assert.equal(seal.engine.tapPad(seal.pad), false, 'taps do not break a seal')
  seal.engine.gold = sealed.cost - 1
  assert.equal(seal.engine.clearSeal(seal.pad), false)
  seal.engine.gold = sealed.cost
  assert.ok(seal.engine.clearSeal(seal.pad))
  assert.equal(seal.engine.gold, 0)
  assert.equal(seal.engine.jamOf(seal.pad), null)

  const ice = bossJam(byMode('ice'))
  const frozen = ice.engine.towers[ice.pad]!
  assert.ok(frozen && ice.engine.jammed(frozen), 'ice only lands on towers')
  assert.equal(frozen.ice, ICE_TAPS)
  assert.equal(ice.engine.sell(frozen.id), false, 'a frozen tower cannot be sold')
  ice.boss.hp = 0
  play(ice.engine, ICE_MELT + .2)
  assert.equal(frozen.ice, ICE_TAPS - 1, 'the ice melts slowly')
  while (frozen.ice > 0) assert.ok(ice.engine.tapPad(ice.pad))
  assert.equal(ice.engine.jammed(frozen), false)
})

test('the final boss visits mid-level, summons minions, cannot be hit and walks back', () => {
  const level = levels.find(l => l.cameos.length && l.number >= 20)!
  const engine = new Engine(level)
  reachWave(engine, level.cameos[0])
  const before = new Set(engine.enemies.map(e => e.id))
  const events = play(engine, 30, seen => seen.some(ev => ev.t === 'cameo' && ev.action === 'leave'))
  const arrive = events.find(ev => ev.t === 'cameo' && ev.action === 'arrive') as Extract<GameEvent, { t: 'cameo' }>
  assert.ok(arrive, 'the final boss arrives')
  assert.equal(arrive.kind, FINAL_BOSSES[level.number - 1], 'the level\'s own final boss')
  assert.ok(events.some(ev => ev.t === 'roar' && ev.cameo === 'arrive') && events.some(ev => ev.t === 'roar' && ev.cameo === 'leave'), 'it taunts')
  assert.ok(events.some(ev => ev.t === 'cameo' && ev.action === 'leave'), 'and leaves again')
  assert.equal(engine.cameo, null)
  const summoned = engine.enemies.filter(e => !before.has(e.id) && !e.def.boss)
  assert.ok(summoned.length >= 4 + Math.floor(level.number / 15) - 1, `${summoned.length} minions`)
  assert.ok(engine.enemies.every(e => e.kind !== arrive.kind), 'the visitor is never a target')
})

test('neutral towers start on the map, level up with gold and cannot be sold', () => {
  const level = levels.find(l => l.map.neutral.length)!
  const engine = new Engine(level)
  engine.gold = 1e6
  const { pad, kind } = level.map.neutral[0]
  const tower = engine.towers[pad]!
  assert.ok(tower && tower.neutral && tower.kind === kind)
  assert.equal(engine.sellValue(tower), 0)
  assert.equal(engine.sell(tower.id), false)
  for (let lv = 2; lv <= 4; lv++) assert.ok(engine.upgrade(tower.id))
  assert.equal(tower.level, 4)
  assert.equal(engine.upgradeCost(tower), null)
  assert.equal(engine.towers[pad], tower)
})

test('rocket silos can lock distant enemies, and balloon bombers cross the whole map', () => {
  // Both towers are tried before the first wave, so only the test's own target is on the map.
  const engine = new Engine(getLevel(20))
  engine.gold = 1e6
  assert.ok(engine.build(0, 'rocket'))
  const silo = engine.towers[0]!
  for (let lv = 2; lv <= 4; lv++) assert.ok(engine.upgrade(silo.id))
  assert.ok(engine.chooseSpec(silo.id, TOWERS.rocket.specs[0].id))
  assert.ok(silo.stats.actives.some(a => a.kind === 'barrage'))
  const pad = engine.level.map.pads[0]
  const path = engine.paths[0]
  // Pick the stretch of road farthest from the silo, well out of its range.
  let far = 0, farD = 0
  path.pts.forEach((p, i) => {
    const dd = Math.hypot(p.x - pad.x, p.z - pad.z)
    if (dd > farD && path.cum[i] < path.length - 2) { far = path.cum[i]; farD = dd }
  })
  assert.ok(farD > silo.stats.range + 2)
  const target = engine.spawnEnemy('golem', 0, far)
  target.hp = target.maxHp = 1e7
  target.pauseT = 1e9
  const events = play(engine, 40, seen => seen.some(ev => ev.t === 'skyfall'))
  assert.ok(events.some(ev => ev.t === 'barrage'))
  assert.ok(target.hp < 1e7, 'the barrage reaches the far end of the map')

  const air = new Engine(getLevel(20))
  air.gold = 1e6
  assert.ok(air.build(0, 'balloon'))
  const hangar = air.towers[0]!
  assert.ok(hangar.stats.balloons && hangar.stats.balloons.count >= 1)
  const bat = air.spawnEnemy('bat', 0, far)
  bat.hp = bat.maxHp = 1e7
  bat.pauseT = 1e9
  const launched = play(air, 60, () => bat.hp < 1e7)
  assert.ok(launched.some(ev => ev.t === 'balloon' && ev.action === 'launch'))
  assert.ok(air.balloons.some(b => !b.dead), 'balloons are aloft')
  assert.ok(bat.hp < 1e7, 'balloon bombs hit flyers far from the tower')
  assert.ok(air.sell(hangar.id))
  assert.ok(air.balloons.every(b => b.dead), 'selling the tower pops its balloons')
})

test('at hero level 4 the hero can pay gold to ride a dragon for a while, then it cools down', () => {
  const engine = new Engine(getLevel(1))
  const hero = engine.hero
  assert.equal(engine.castSkill('dragon'), false, 'locked at first')
  assert.equal(HERO_SKILLS.dragon.unlock, 4)
  ;(engine as unknown as { gainXp(xp: number): void }).gainXp(heroXpFor(4))
  assert.equal(hero.ranks.dragon, 1)
  assert.ok(engine.drainEvents().some(ev => ev.t === 'unlock' && ev.skill === 'dragon'))
  engine.gold = dragonCost(1) - 1
  assert.equal(engine.castSkill('dragon'), false, 'needs gold')
  engine.gold = dragonCost(1) + 10
  engine.callWave()
  assert.ok(engine.castSkill('dragon'))
  assert.equal(engine.gold, 10)
  assert.equal(hero.dragonT, dragonDuration(1))
  assert.equal(engine.castSkill('dragon'), false, 'already flying')
  const node = engine.nearestNode(hero.unit.x, hero.unit.z, 99)!
  assert.equal(engine.harvestNode(node.id), false, 'no chopping from the saddle')
  engine.lives = 1e6
  const events = play(engine, dragonDuration(1) + 1)
  assert.equal(hero.dragonT, 0)
  assert.ok(events.some(ev => ev.t === 'dragon' && ev.action === 'end'))
  assert.ok(hero.cds.dragon > 0, 'then a long cooldown')
})

const unitsIn = (level: LevelDef) => level.waves.reduce((t, w) => t + w.groups.reduce((s, g) => s + g.count, 0), 0)

test('four difficulties change health, numbers, damage, gold and lives, and the harder ones ease in over the first waves', () => {
  assert.deepEqual(DIFFICULTY_ORDER, ['easy', 'normal', 'hard', 'expert'])
  for (const d of DIFFICULTY_ORDER) assert.ok(DIFFICULTIES[d].name.zh && DIFFICULTIES[d].name.en)
  for (const n of [1, 12, 25, 47, 60, 80]) {
    const [easy, normal, hard, expert] = DIFFICULTY_ORDER.map(d => getLevel(n, d))
    assert.equal(getLevel(n), normal, 'normal is the default')
    assert.deepEqual([easy, normal, hard, expert].map(l => l.difficulty), DIFFICULTY_ORDER)
    assert.ok(easy.lives > normal.lives && normal.lives > hard.lives && hard.lives > expert.lives, `level ${n} lives`)
    assert.ok(easy.gold > normal.gold && normal.gold >= hard.gold && hard.gold >= expert.gold, `level ${n} gold`)
    assert.ok(easy.dmgMul < 1 && normal.dmgMul === 1 && expert.dmgMul > hard.dmgMul, `level ${n} damage`)
    // With acts a wave that is full already gets tougher men instead of more.
    assert.ok(unitsIn(easy) < unitsIn(normal) && unitsIn(expert) > unitsIn(normal) * (expert.acts ? .88 : 1), `level ${n} numbers`)
    assert.deepEqual(normal.waves.map(w => w.hp ?? 1), normal.waves.map(() => 1))
    // With acts the purse sets the health of every wave.
    if (expert.acts) continue
    // Extra health builds up over the first waves instead of hitting the first one in full.
    const hp = expert.waves.map(w => w.hp ?? 1)
    assert.ok(hp[0] > 1 && hp[0] < hp[hp.length - 1], `level ${n} eases in`)
    assert.ok(hp.every((v, i) => !i || v >= hp[i - 1]))
    assert.ok(easy.waves.every(w => (w.hp ?? 1) < 1))
  }
  // A harder wave really is tougher in the engine.
  const tough = new Engine(getLevel(30, 'expert')), soft = new Engine(getLevel(30, 'easy'))
  tough.callWave()
  soft.callWave()
  assert.ok(tough.spawnEnemy('knight', 0, 4).maxHp > soft.spawnEnemy('knight', 0, 4).maxHp)
})

test('waves start small, grow with the gold banked from earlier waves, change make-up, and late levels send elite waves of mini bosses', () => {
  const health = (w: LevelDef['waves'][number]) => w.groups.reduce((t, g) => t + ENEMIES[g.kind].hp * g.count, 0)
  for (const level of unstaged) {
    const where = `level ${level.number}`
    const opener = (health(level.waves[0]) + health(level.waves[1])) / 2
    const strongest = Math.max(...level.waves.slice(Math.floor(level.waves.length / 2)).map(health))
    assert.ok(strongest > opener * 3, `${where}: the second half is not much tougher than the opening`)
    // The first two waves keep to light units, before heavies or bosses turn up.
    for (const w of level.waves.slice(0, 2)) for (const g of w.groups) assert.ok(!ENEMIES[g.kind].boss && ENEMIES[g.kind].hp <= 120, `${where}: ${g.kind} opens`)
    // No two waves in a row are the same kind, and a level mixes several kinds.
    level.waves.forEach((w, i) => assert.ok(w.theme && (!i || w.theme !== level.waves[i - 1].theme), `${where} wave ${i + 1} theme`))
    assert.ok(new Set(level.waves.map(w => w.theme)).size >= Math.min(4, level.waves.length - 1), `${where} has few kinds of wave`)
  }
  assert.ok(levels.slice(0, 25).every(l => l.waves.every(w => !w.elite)), 'no elite waves early on normal')
  for (const level of [getLevel(80), getLevel(70, 'hard'), getLevel(40, 'expert')]) {
    const elite = level.waves.filter(w => w.elite)
    assert.ok(elite.length >= 1, `level ${level.number} on ${level.difficulty} has elite waves`)
    for (const w of elite) assert.ok(w.groups.filter(g => ENEMIES[g.kind].boss === 1).reduce((t, g) => t + g.count, 0) >= 3)
  }
  // Late levels stack several bosses into the boss waves; the hardest difficulty stacks the most.
  const bosses = (level: LevelDef) => level.waves.reduce((t, w) => t + w.groups.filter(g => ENEMIES[g.kind].boss).reduce((s, g) => s + g.count, 0), 0)
  assert.ok(bosses(getLevel(80, 'expert')) > bosses(getLevel(80)) && bosses(getLevel(80)) > bosses(getLevel(10)))
})

test('healers mend, summoners raise skeletons, boars throw riders, pairs fuse, hurlers throw imps, shield bearers guard and crossbows shoot', () => {
  const fresh = () => new Engine(getLevel(40))
  const at = (engine: Engine, f: number) => engine.paths[0].length * f
  // A medic pours a heal into the most wounded ally near it.
  let engine = fresh()
  const hurt = engine.spawnEnemy('golem', 0, at(engine, .3))
  hurt.hp = hurt.maxHp * .3
  engine.spawnEnemy('medic', 0, at(engine, .3) - .5)
  let seen = play(engine, 8, ev => ev.some(x => x.t === 'mend'))
  assert.ok(seen.some(x => x.t === 'mend'), 'the medic mends')
  assert.ok(hurt.hp > hurt.maxHp * .3)
  // A summoner raises skeletons behind itself.
  engine = fresh()
  engine.spawnEnemy('summoner', 0, at(engine, .3))
  play(engine, 10, () => engine.enemies.filter(e => e.kind === 'skeleton').length >= 2)
  assert.ok(engine.enemies.filter(e => e.kind === 'skeleton').length >= 2, 'skeletons rise')
  // The boar falls first; its rider gets up and fights on from the same spot.
  engine = fresh()
  const boar = engine.spawnEnemy('boarrider', 0, at(engine, .4))
  engine.damage(boar, 1e6, 'true', null, 0)
  seen = engine.drainEvents()
  assert.ok(seen.some(x => x.t === 'dismount'))
  const rider = engine.enemies.find(e => e.kind === 'raider' && !e.dead)
  assert.ok(rider && Math.abs(rider.dist - boar.dist) < .01, 'the rider carries on')
  // Mudlings and emberlings that meet fuse into a magma brute.
  engine = fresh()
  engine.spawnEnemy('mudling', 0, at(engine, .3))
  engine.spawnEnemy('emberling', 0, at(engine, .3) - .4)
  seen = play(engine, 4, ev => ev.some(x => x.t === 'fuse'))
  assert.ok(seen.some(x => x.t === 'fuse'), 'the pair fuses')
  assert.deepEqual(engine.enemies.filter(e => !e.dead).map(e => e.kind), ['magmabrute'])
  // A hurler throws an imp further down the road once the battle is on.
  engine = fresh()
  engine.lives = 1e6
  engine.callWave()
  const hurler = engine.spawnEnemy('hurler', 0, at(engine, .2))
  const ahead = () => engine.enemies.some(e => e.kind === 'imp' && e.dist > hurler.dist + 2)
  seen = play(engine, 12, ahead)
  assert.ok(seen.some(x => x.t === 'hurl'))
  assert.ok(ahead(), 'the imp lands ahead')
  // A shield bearer takes a share of the damage off everyone near it.
  engine = fresh()
  const guarded = engine.spawnEnemy('knight', 0, at(engine, .3)), alone = engine.spawnEnemy('knight', 0, at(engine, .7))
  engine.spawnEnemy('aegis', 0, at(engine, .3) - .3)
  engine.step()
  assert.ok(engine.damage(guarded, 100, 'magic', null, 0) < engine.damage(alone, 100, 'magic', null, 0) * .8)
  // Crossbowmen stop to shoot soldiers in reach.
  engine = fresh()
  engine.gold = 1e5
  const road = engine.paths[0]
  const near = engine.level.map.pads.map((p, i) => ({ i, d: Math.hypot(p.x - samplePath(road, road.length * .5).x, p.z - samplePath(road, road.length * .5).z) }))
    .sort((a, b) => a.d - b.d)[0].i
  assert.ok(engine.build(near, 'barracks'))
  engine.spawnEnemy('crossbow', 0, at(engine, .42))
  seen = play(engine, 20, ev => ev.some(x => x.t === 'enemyShot'))
  assert.ok(seen.some(x => x.t === 'enemyShot'), 'the crossbow shoots')
})

test('a levelled hero raises archer walls, cannon walls and one field fort whose guns fire by themselves; walls are paid when ordered', () => {
  const engine = new Engine(getLevel(30))
  engine.gold = 5000
  const hero = engine.hero
  const path = engine.paths[0]
  const spotFor = (kind: 'archwall' | 'cannonwall' | 'fortress') => {
    for (let f = .3; f < .95; f += .01) {
      const p = samplePath(path, path.length * f)
      if (!engine.barrierProblem(kind, p.x, p.z)) return { x: p.x, z: p.z }
    }
    throw new Error('no room for ' + kind)
  }
  hero.level = 4
  let p: { x: number; z: number } = samplePath(path, path.length * .5)
  assert.equal(engine.barrierProblem('archwall', p.x, p.z), 'locked')
  hero.level = 7
  assert.equal(engine.barrierProblem('cannonwall', p.x, p.z), 'locked')
  hero.level = 12
  p = spotFor('archwall')
  const gold = engine.gold
  assert.equal(engine.orderBarrier('archwall', p.x, p.z), null)
  assert.equal(engine.gold, gold - BARRIERS.archwall.cost, 'paid when ordered')
  assert.ok(engine.moveHero(hero.unit.x, hero.unit.z))
  assert.equal(engine.gold, gold, 'refunded when the order is dropped')
  for (const kind of ['archwall', 'cannonwall', 'fortress'] as const) {
    const spot = spotFor(kind)
    assert.equal(engine.orderBarrier(kind, spot.x, spot.z), null)
    play(engine, 40, ev => ev.some(x => x.t === 'barrier' && x.kind === kind))
    assert.ok(engine.barriers.some(b => b.kind === kind), kind + ' stands')
  }
  assert.equal(engine.gold, gold - BARRIERS.archwall.cost - BARRIERS.cannonwall.cost - BARRIERS.fortress.cost)
  assert.equal(engine.barrierProblem('fortress', 0, 0), 'unique', 'only one fort at a time')
  // Their guns pick targets by themselves: arrows for flyers too, shells for the ground.
  const fort = engine.barriers.find(b => b.kind === 'fortress')!
  const along = path.pts.reduce((best, q, i) => (Math.hypot(q.x - fort.x, q.z - fort.z) < Math.hypot(path.pts[best].x - fort.x, path.pts[best].z - fort.z) ? i : best), 0)
  const dist = samplePathDistance(path, along)
  for (const kind of ['bat', 'troll']) {
    const foe = engine.spawnEnemy(kind, 0, Math.max(0, dist - 3))
    foe.hp = foe.maxHp = 1e6
  }
  const shots = play(engine, 6).filter(x => x.t === 'shot' && Math.hypot(x.x - fort.x, x.z - fort.z) < 2.2) as Extract<GameEvent, { t: 'shot' }>[]
  assert.ok(shots.some(x => x.style === 'arrow') && shots.some(x => x.style === 'cannon'), 'the fort shoots arrows and shells')
})

/** Distance along a path to its point `i`. */
function samplePathDistance(path: { pts: { x: number; z: number }[] }, i: number) {
  let d = 0
  for (let k = 1; k <= i; k++) d += Math.hypot(path.pts[k].x - path.pts[k - 1].x, path.pts[k].z - path.pts[k - 1].z)
  return d
}

test('ruined pads are rebuilt for gold, and mid-level changes raise new pads or swallow old ones with a full refund', () => {
  assert.ok(levels.slice(0, 4).every(l => !l.map.ruined.length), 'the first levels start whole')
  assert.ok(levels.filter(l => l.map.ruined.length).length >= 40)
  const ruinedLevel = levels.find(l => l.map.ruined.length)!
  let engine = new Engine(ruinedLevel)
  const pad = ruinedLevel.map.ruined[0]
  assert.equal(engine.padState[pad], 'ruined')
  assert.equal(engine.build(pad, 'archer'), false, 'nothing stands on a ruin')
  engine.gold = ruinedLevel.repairCost - 1
  assert.equal(engine.repairPad(pad), false)
  engine.gold = ruinedLevel.repairCost + 100
  assert.ok(engine.repairPad(pad))
  assert.deepEqual([engine.padState[pad], engine.gold], ['open', 100])
  assert.ok(engine.build(pad, 'archer'))
  // Engineers raise pads, announced a wave ahead.
  const raising = levels.find(l => l.events.some(e => e.kind === 'rise'))!
  const rise = raising.events.find(e => e.kind === 'rise') as Extract<LevelDef['events'][number], { kind: 'rise' }>
  engine = new Engine(raising)
  for (const p of rise.pads) assert.equal(engine.padState[p], 'hidden')
  assert.equal(engine.build(rise.pads[0], 'archer'), false)
  reachWave(engine, rise.wave - 1)
  assert.deepEqual(engine.doomedPads().rise, rise.pads, 'the new pads are marked a wave ahead')
  const raised = reachWave(engine, rise.wave)
  assert.ok(raised.some(ev => ev.t === 'pad' && ev.action === 'rise'))
  for (const p of rise.pads) assert.equal(engine.padState[p], 'open')
  // A sinkhole swallows pads; a tower standing there is refunded in full.
  const sinking = levels.find(l => l.events.some(e => e.kind === 'collapse'))!
  const sink = sinking.events.find(e => e.kind === 'collapse') as Extract<LevelDef['events'][number], { kind: 'collapse' }>
  engine = new Engine(sinking)
  engine.gold = 1e5
  const doomed = sink.pads.find(p => engine.padState[p] === 'open')!
  assert.ok(engine.build(doomed, 'cannon'))
  const tower = engine.towers[doomed]!
  assert.ok(engine.upgrade(tower.id))
  const before = engine.gold
  const swallowed = reachWave(engine, sink.wave)
  const ev = swallowed.find(x => x.t === 'pad' && x.action === 'collapse' && x.pad === doomed) as Extract<GameEvent, { t: 'pad' }>
  assert.ok(ev && ev.refund === TOWERS.cannon.levels[0].cost + TOWERS.cannon.levels[1].cost)
  assert.equal(engine.padState[doomed], 'gone')
  assert.equal(engine.towers[doomed], null)
  assert.ok(engine.gold >= before + ev.refund)
  assert.equal(engine.build(doomed, 'archer'), false)
})

test('before the first wave the hero can harvest at most 20 gold; afterwards there is no cap', () => {
  const engine = new Engine(getLevel(12))
  const start = engine.gold
  let capped = false
  for (let guard = 0; guard < 40 && !capped; guard++) {
    const node = engine.nodes.findIndex(n => n.alive)
    if (node < 0) break
    if (!engine.harvestNode(node)) { capped = true; break }
    play(engine, 30, () => !engine.nodes[node].alive || engine.harvestCapped())
  }
  assert.ok(engine.harvestCapped(), 'the cap is reached')
  assert.equal(engine.gold - start, PREP_HARVEST_CAP)
  assert.equal(engine.harvestNode(engine.nodes.findIndex(n => n.alive)), false)
  assert.ok(engine.drainEvents().some(ev => ev.t === 'harvestCap'))
  engine.lives = 1e6
  engine.callWave()
  assert.equal(engine.harvestCapped(), false)
  assert.ok(engine.harvestNode(engine.nodes.findIndex(n => n.alive)))
})

test('each level dresses its castle in a style that fits and stands giant set pieces beyond the battlefield', () => {
  const styles = new Map<string, number>()
  const giants = new Set<string>()
  const local = (c: { x: number; z: number; rot: number }, p: { x: number; z: number }) => {
    const dx = p.x - c.x, dz = p.z - c.z
    return { x: dx * Math.cos(c.rot) - dz * Math.sin(c.rot), z: dx * Math.sin(c.rot) + dz * Math.cos(c.rot) }
  }
  for (const level of levels) {
    const { map } = level
    const castle = map.scene.castle
    const where = `level ${level.number} (${castle.style})`
    styles.set(castle.style, (styles.get(castle.style) ?? 0) + 1)
    // Neither the castle nor its walls cover a pad.
    const { hw, hd } = CASTLES[castle.style]
    for (const pad of map.pads) {
      const q = local(castle, pad)
      assert.ok(Math.abs(q.x) > hw + PAD_RADIUS * .5 || Math.abs(q.z) > hd + PAD_RADIUS * .5, `${where} covers a pad`)
      for (const w of castle.walls) {
        const r = local(w, pad)
        assert.ok(Math.abs(r.x) > WALL.hw + PAD_RADIUS * .5 || Math.abs(r.z) > WALL.hd + PAD_RADIUS * .5, `${where}: a wall covers a pad`)
      }
    }
    if (castle.style === 'greatgate') assert.ok(castle.walls.length >= 2, `${where} needs its wall`)
    else assert.equal(castle.walls.length, 0)
    // The giants stand outside the battlefield, behind its far edge or beside it.
    const big = map.decor.filter(d => GIANTS[d.model] && d.model !== 'volcano')
    for (const d of big) {
      giants.add(d.model)
      assert.ok(d.z < 0 || d.x < 0 || d.x > map.width, `${where}: ${d.model} stands on the battlefield`)
    }
    assert.ok(big.length >= 1 || map.biome === 'volcano', `${where} has no giant`)
  }
  for (const style of ['keep', 'citadel', 'palace', 'greatgate']) assert.ok((styles.get(style) ?? 0) >= 5, `${style} is rare`)
  assert.equal(giants.size, Object.keys(GIANTS).length - 1, 'every giant appears somewhere')
})

test('with no defenders the castle falls; the autopilot holds the first chapter the same way twice', () => {
  const idle = new Engine(getLevel(5))
  idle.moveHero(0, 0)
  idle.hero.unit.hp = 0
  idle.callWave()
  for (let i = 0; i < 30 * 900 && idle.phase === 'play'; i++) {
    if (idle.canCallWave()) idle.callWave()
    idle.step()
  }
  assert.equal(idle.phase, 'lost')
  // Later levels ask for a hero who has grown and towers that answer the forecast: see hero-towers-campaign.test.ts.
  const results = levels.slice(0, 4).map(l => runLevel(l))
  assert.deepEqual(results.filter(r => !r.won).map(r => r.level), [])
  assert.ok(results.every(r => r.stars >= 1 && r.waves === getLevel(r.level).waves.length))
  assert.deepEqual(runLevel(3), results[2])
})

test('each level brings its own final boss, each chapter its own mini and big bosses, all with their own battle cries', () => {
  assert.equal(FINAL_BOSSES.length, LEVEL_COUNT)
  assert.equal(new Set(FINAL_BOSSES).size, LEVEL_COUNT, 'no final boss is used twice')
  const tricks = (kind: string) => ENEMIES[kind].traits.filter(t => !['boss', 'air', 'armored', 'magicResist'].includes(t)).length
  const lead = (level: LevelDef, w: number, tier: 1 | 2) => level.waves[w - 1].groups.find(g => ENEMIES[g.kind].boss === tier)?.kind
  const marched = new Set<string>()
  for (const level of levels) {
    const final = ENEMIES[FINAL_BOSSES[level.number - 1]]
    const where = `level ${level.number} (${final.id})`
    assert.equal(final.boss, 3, where)
    assert.ok(final.name.zh && final.name.en && final.taunts?.length, `${where} needs a name and battle cries`)
    for (const line of final.taunts!) assert.ok(line.zh && line.en, `${where}: a battle cry in both languages`)
    assert.ok(tricks(final.id) >= 1, `${where} has no ability`)
    for (const w of level.waves) for (const g of w.groups) if (ENEMIES[g.kind].boss) marched.add(g.kind)
    // Waves 5 and 15 bring the chapter's two mini bosses in turn; wave 10 one of its big bosses.
    const plan = bossPlanFor(level.number)
    if (level.waves.length > 15) assert.notEqual(lead(level, 5, 1), lead(level, 15, 1), `${where}: the same mini boss twice`)
    if (level.waves.length > 10) assert.ok(plan.bigs.includes(lead(level, 10, 2)!), `${where}: wave 10 has the chapter's big boss`)
  }
  for (const def of Object.values(ENEMIES)) if (def.boss) {
    assert.ok(def.taunts?.length, `${def.id} has no battle cry`)
    assert.ok(marched.has(def.id), `${def.id} never marches`)
  }
  // The first chapter's bosses know one or two tricks; the last chapter's many more.
  const average = (list: string[]) => list.reduce((t, k) => t + tricks(k), 0) / list.length
  assert.ok(FINAL_BOSSES.slice(0, 4).every(k => tricks(k) <= 2))
  assert.ok(average(FINAL_BOSSES.slice(-4)) >= average(FINAL_BOSSES.slice(0, 4)) + 2)
  assert.equal(CHAPTERS.length * 4, LEVEL_COUNT)
  // A boss shouts its own lines, with a stock line now and then.
  const own = ENEMIES.millcrusher.taunts!
  assert.deepEqual(tauntFor(3, 0, undefined, own), own[0])
  assert.ok(!own.includes(tauntFor(3, 3, undefined, own)))
  assert.ok(!own.includes(tauntFor(3, 0, 'arrive', own)), 'cameos keep to the stock lines')
})

test('rules 4 bosses charge, rage, revive and blink immediately without a windup', () => {
  const fresh = () => new Engine(getLevel(30, 'normal', false, true, true, false))
  const at = (engine: Engine, f: number) => engine.paths[0].length * f
  const shows = (seen: GameEvent[], kind: string) => seen.some(ev => ev.t === 'ability' && ev.kind === kind)
  // A charge shakes off the soldier holding the boss, and no soldier can hold it until the charge ends.
  let engine = fresh()
  const hog = engine.spawnEnemy('hogBoss', 0, at(engine, .3))
  hog.blockUnit = engine.hero.unit.id
  engine.hero.unit.engaged.push(hog.id)
  hog.cds.charge = 0
  let seen = play(engine, .2)
  assert.ok(shows(seen, 'charge') && hog.chargeT > 0, 'the boss charges')
  assert.equal(hog.blockUnit, -1, 'and breaks free')
  const from = hog.dist
  seen = play(engine, .8)
  assert.equal(hog.blockUnit, -1, 'nobody holds a charging boss')
  assert.ok(hog.dist - from > hog.def.speed * .8 * 1.5, 'it runs much faster than it walks')
  // Below a third of its health a raging boss bellows once, then moves and hits harder.
  engine = fresh()
  const wolf = engine.spawnEnemy('whiteWolf', 0, at(engine, .3))
  const hits = wolf.dmgMul
  wolf.hp = wolf.maxHp * .3
  seen = play(engine, .2)
  assert.ok(shows(seen, 'rage') && wolf.raged && wolf.dmgMul > hits)
  assert.ok(seen.some(ev => ev.t === 'roar'), 'it roars')
  seen = play(engine, 2)
  assert.equal(seen.filter(ev => ev.t === 'ability' && ev.kind === 'rage').length, 0, 'only once')
  // The first fall does not count: the boss gets back up, and pays out only after the second.
  engine = fresh()
  const pharaoh = engine.spawnEnemy('redsandPharaoh', 0, at(engine, .3))
  const gold = engine.gold
  engine.damage(pharaoh, pharaoh.hp + 10, 'true', null, 0)
  assert.ok(!pharaoh.dead && pharaoh.revived && Math.abs(pharaoh.hp - pharaoh.maxHp * ENEMIES.redsandPharaoh.revive!.hp) < 1)
  assert.ok(shows(engine.drainEvents(), 'revive'))
  assert.equal(engine.gold, gold, 'no bounty yet')
  engine.damage(pharaoh, pharaoh.hp + 10, 'true', null, 0)
  assert.ok(pharaoh.dead && engine.gold === gold + pharaoh.bounty, 'down for good')
  // A burrowing boss dives and comes up further down its road; a blinking one jumps ahead.
  for (const [kind, start, end] of [['oasisStinger', 'burrow', 'surface'], ['redtail', 'blink', 'blink']] as const) {
    engine = fresh()
    const boss = engine.spawnEnemy(kind, 0, at(engine, .3))
    const before = boss.dist
    boss.cds.dash = 0
    seen = play(engine, .1)
    assert.ok(boss.dist - before >= ENEMIES[kind].dash!.dist - .2, `${kind} moves ahead`)
    assert.ok(shows(seen, start) && shows(seen, end), `${kind} shows where it left and where it came up`)
  }
})

test('long roads bring more enemies, roads that run apart ease the waves and bosses, and the tuning tables keep each level within bounds', () => {
  for (const level of levels) {
    const spread = laneSpread(level.map)
    if (level.map.lanes === 1) assert.ok(Math.abs(spread - 1) < 1e-9, `level ${level.number}: one road`)
    else assert.ok(spread > 1.3 && spread <= level.map.lanes + 1e-9, `level ${level.number}: ${level.map.lanes} roads, spread ${spread}`)
    const tune = LEVEL_TUNE[level.number - 1]
    assert.ok(tune >= .3 && tune <= 2.5, `level ${level.number} tune ${tune}`)
    assert.ok(Math.abs(level.crowd - tune * roadFactor(level.map)) < 1e-9, `level ${level.number}: crowd ${level.crowd}`)
    // Since bosses follow the level number, only the released rules tie their health to the numbers of a level.
    const ease = getLevel(level.number, 'normal', false, true, true, true, true, true, true, false).bossHpMul / level.crowd
    assert.ok(level.map.lanes === 1 ? Math.abs(ease - 1) < 1e-9 : ease < .9, `level ${level.number}: bosses weaken where the roads part`)
    // Battles saved before the campaign was paced put the square root of hard's and expert's own factor into the numbers
    // and the other into every enemy's health, and never go below their base settings.
    const saved = (difficulty: LevelDef['difficulty']) => getLevel(level.number, difficulty, false, true, true, true, true, false)
    for (const difficulty of ['hard', 'expert'] as const) {
      const extra = DIFFICULTY_TUNE[difficulty][level.number - 1]
      assert.ok(extra >= 1 && extra <= 6, `level ${level.number} ${difficulty} tune ${extra}`)
      const harder = saved(difficulty)
      assert.ok(Math.abs(harder.crowd - level.crowd * Math.sqrt(extra)) < 1e-9, `level ${level.number} ${difficulty} crowd`)
      assert.ok(Math.abs(harder.hpMul - level.hpMul * Math.sqrt(extra)) < 1e-9, `level ${level.number} ${difficulty} health`)
    }
    // Hard never outdoes expert: once both settings apply in full, expert sends at least as many enemies, each at least
    // as tough, and bosses at least as strong.
    const [hard, expert] = [saved('hard'), saved('expert')]
    const [h, e] = [DIFFICULTIES.hard, DIFFICULTIES.expert]
    assert.ok(hard.crowd * h.count <= expert.crowd * e.count + 1e-9, `level ${level.number}: hard sends more enemies than expert`)
    assert.ok(hard.hpMul * h.hp <= expert.hpMul * e.hp + 1e-9, `level ${level.number}: hard's enemies outlast expert's`)
    assert.ok(hard.hpMul * hard.bossHpMul * h.hp <= expert.hpMul * expert.bossHpMul * e.hp + 1e-9,
      `level ${level.number}: hard's bosses outlast expert's`)
    // New battles are normal's on every difficulty, see strength.ts for what the harder ones add.
    for (const difficulty of DIFFICULTY_ORDER) {
      const now = getLevel(level.number, difficulty)
      assert.deepEqual([now.crowd, now.hpMul, now.bossHpMul], [level.crowd, level.hpMul, level.bossHpMul], `level ${level.number} ${difficulty}`)
    }
  }
  assert.equal(LEVEL_TUNE.length, LEVEL_COUNT)
  for (const row of Object.values(DIFFICULTY_TUNE)) assert.equal(row.length, LEVEL_COUNT)
})

test('waves change size, pour in swarms of fragile units, send heavies ahead and keep healers and tower-breakers in small teams', () => {
  const fragile = (kind: string) => !ENEMIES[kind].boss && ENEMIES[kind].hp <= 20
  const formations = new Set<string>()
  let hordes = 0
  for (const level of unstaged) {
    const where = `level ${level.number}`
    const sizes = level.waves.map(w => w.groups.reduce((t, g) => t + g.count, 0))
    assert.ok(new Set(sizes).size >= sizes.length * .6, `${where}: waves keep the same size`)
    sizes.forEach((size, i) => assert.ok(!i || size !== sizes[i - 1], `${where}: waves ${i} and ${i + 1} are the same size`))
    // After the first chapter some wave sends a crowd of units that one splash can wipe out, and later levels send hordes.
    const swarm = Math.max(...level.waves.map(w => w.groups.filter(g => fragile(g.kind)).reduce((t, g) => t + g.count, 0)))
    if (level.number > 4) assert.ok(swarm >= (level.number >= 20 ? 25 : 15), `${where}: the biggest swarm is ${swarm}`)
    if (level.number >= 20 && swarm >= 100) hordes++
    level.waves.forEach((w, i) => {
      const wave = i + 1
      formations.add(w.formation!)
      // Units that heal, raise the dead or shut towers down come in small teams that grow slowly with the waves.
      const team = new Map<string, number>()
      for (const g of w.groups) {
        const d = ENEMIES[g.kind]
        if (!d.boss && (d.disable || d.summon || d.heal)) team.set(g.kind, (team.get(g.kind) ?? 0) + g.count)
      }
      for (const [kind, count] of team) {
        const d = ENEMIES[kind]
        assert.ok(count <= (d.disable || d.summon ? 2 + Math.floor(wave / 5) : 3 + Math.floor(wave / 4)), `${where} wave ${wave}: ${count} ${kind}`)
      }
      // In a vanguard the heavies set off before whoever marches in behind them (paratroops land where they like), so the front towers and the back towers fight at once.
      const army = w.groups.filter(g => !ENEMIES[g.kind].boss)
      const heavy = army.filter(g => roleOf(g.kind) === 'heavy'), body = army.filter(g => roleOf(g.kind) !== 'heavy' && roleOf(g.kind) !== 'escort' && !g.drop)
      if (w.formation === 'vanguard' && heavy.length && body.length) {
        assert.ok(Math.max(...heavy.map(g => g.delay)) < Math.min(...body.map(g => g.delay)), `${where} wave ${wave}: the vanguard is not in front`)
      }
      // However big, the army marches in within the wave's time: a big crowd comes thick and fast, not as a trickle.
      const last = Math.max(...army.map(g => g.delay + groupSpan(g)))
      assert.ok(last <= marchTime(wave) + Math.max(...army.map(g => g.gap)) + 1e-6, `${where} wave ${wave}: the army takes ${last.toFixed(1)}s to march in`)
    })
  }
  for (const f of ['column', 'vanguard', 'escort', 'flood']) assert.ok(formations.has(f), `no ${f} waves`)
  assert.ok(hordes >= 30, `only ${hordes} late levels send a hundred fragile units at once`)
})

test('a level that sends more enemies pays less for each, carrying fractions of a coin to the next kill; bosses pay in full', () => {
  for (const n of [3, 30, 67]) {
    const level = getLevel(n)
    const engine = new Engine(level)
    const gold = engine.gold, xp = engine.hero.xp
    const each = ENEMIES.rat.bounty * level.bountyMul / level.crowd
    for (let i = 0; i < 9; i++) engine.damage(engine.spawnEnemy('rat', 0, 6), 1e6, 'true', null, 0)
    assert.equal(engine.gold - gold, Math.floor(each * 9 + 1e-9), `level ${n}: nine rats`)
    assert.ok(Number.isInteger(engine.gold), `level ${n}: gold is paid in whole coins`)
    const xpEach = (engine.hero.xp - xp) / 9
    const big = getLevel(n)
    const boss = new Engine(big).spawnEnemy(FINAL_BOSSES[n - 1], 0, 6)
    assert.equal(boss.bounty, Math.round(ENEMIES[FINAL_BOSSES[n - 1]].bounty * big.bountyMul), `level ${n}: the boss pays in full`)
    // Experience per kill follows the same share as gold.
    const plain = new Engine({ ...level, crowd: 1 })
    const plainXp = plain.hero.xp
    for (let i = 0; i < 9; i++) plain.damage(plain.spawnEnemy('rat', 0, 6), 1e6, 'true', null, 0)
    assert.ok(Math.abs(xpEach * level.crowd - (plain.hero.xp - plainXp) / 9) < 1e-6, `level ${n}: experience per kill`)
  }
})

test('autoplay runs the whole game, only the towers or only the hero, and leaves the rest to the player', () => {
  const towerCalls = ['build', 'upgrade', 'chooseSpec', 'upgradeSkill', 'repairPad', 'tapPad', 'clearSeal']
  const heroCalls = ['moveHero', 'castSkill', 'orderBarrier', 'upgradeHeroSkill']
  const watch = (mode: BotMode) => {
    const engine = new Engine(getLevel(9), 1)
    const callWave = engine.callWave.bind(engine)
    const calls: Record<string, number> = {}
    const target = engine as unknown as Record<string, (...args: unknown[]) => unknown>
    for (const name of [...towerCalls, ...heroCalls, 'callWave']) {
      const own = target[name].bind(engine)
      target[name] = (...args: unknown[]) => { calls[name] = (calls[name] ?? 0) + 1; return own(...args) }
    }
    const bot = new Bot(engine, mode)
    engine.lives = 1e6
    for (let i = 0; i < 30 * 400 && engine.wave < 5; i++) {
      bot.think(1 / 30)
      // Outside full autoplay the player calls the waves.
      if (mode !== 'all' && engine.canCallWave() && !engine.enemies.length) callWave()
      engine.step()
      engine.drainEvents()
    }
    const sum = (names: string[]) => names.reduce((t, k) => t + (calls[k] ?? 0), 0)
    return { towers: sum(towerCalls), hero: sum(heroCalls), waves: calls.callWave ?? 0, built: engine.towers.filter(Boolean).length }
  }
  const all = watch('all'), towers = watch('towers'), hero = watch('hero')
  assert.ok(all.towers > 0 && all.hero > 0 && all.waves > 0, 'full autoplay does everything')
  assert.ok(towers.built > 0 && towers.hero === 0 && towers.waves === 0, 'towers only: the hero and the waves stay with the player')
  assert.ok(hero.hero > 0 && hero.towers === 0 && hero.built === 0 && hero.waves === 0, 'hero only: towers and waves stay with the player')
})

test('stars buy lasting workshop upgrades for every tower family, the treasury, the dismantlers and the hero', () => {
  assert.equal(TECH_ORDER.length, 9)
  assert.equal(TECH_COSTS.reduce((a, b) => a + b, 0), 26, 'a full track costs 26 stars')
  assert.equal(techSpent({ archery: 5, heroics: 2 }), 26 + 5)
  for (const id of TECH_ORDER) assert.ok(TECH[id].name.zh && TECH[id].name.en && TECH[id].desc(1).zh && TECH[id].desc(5).en, id)
  for (const kind of TOWER_ORDER) assert.ok(techFor(kind), `${kind} has no workshop track`)
  const level = getLevel(14)
  const full = { archery: 5, arcane: 5, artillery: 5, control: 5, garrison: 5, engineering: 5, command: 5, heroics: 5 }
  const plain = new Engine(level, 1), rich = new Engine(level, 1, { tech: full })
  assert.ok(rich.gold > plain.gold, 'command adds starting gold')
  assert.equal(rich.lives, plain.lives + 2, 'and two lives at its last rank')
  assert.ok(rich.buildCost('archer') < plain.buildCost('archer'), 'engineering cuts prices')
  assert.ok(rich.hero.unit.maxHp > plain.hero.unit.maxHp, 'heroics toughens the hero')
  for (const kind of ['archer', 'mage', 'cannon', 'bomb'] as const) {
    plain.gold = rich.gold = 1e6
    const pad = level.map.pads.findIndex((_, i) => !plain.towers[i] && plain.padState[i] === 'open')
    assert.ok(plain.build(pad, kind) && rich.build(pad, kind), kind)
    assert.ok(rich.towers[pad]!.stats.dmg[0] > plain.towers[pad]!.stats.dmg[0], `${kind} hits harder with stars`)
  }
})

test('nine heroes take turns between levels, each keeping the experience it earned', () => {
  const ids = Object.keys(HEROES) as HeroId[]
  assert.equal(ids.length, 9)
  assert.deepEqual(ids.map(id => HEROES[id].unlock), [0, 5, 12, 20, 30, 40, 3, 8, 16])
  assert.equal(new Set(ids.map(id => HEROES[id].model)).size, 9, 'each hero has its own look')
  for (const id of ids) {
    const def = HEROES[id]
    assert.ok(def.name.zh && def.name.en && def.title.zh && def.title.en && def.role.en, id)
    assert.ok(def.skills.length >= 4 && def.skills.every(sk => HERO_SKILLS[sk]), `${id} skills`)
    const engine = new Engine(getLevel(3), 1, { hero: { id, xp: heroXpFor(7) } })
    assert.equal(engine.hero.id, id)
    assert.equal(engine.hero.level, 7, `${id} starts at the level its experience earns`)
  }
  // The experience a hero earns on one level comes with it to the next.
  const first = runLevel(2, { hero: { id: 'ranger', xp: 0 } })
  assert.ok(first.won && first.heroXp > 0)
  const next = new Engine(getLevel(3), 1, { hero: { id: 'ranger', xp: first.heroXp } })
  assert.equal(next.hero.xp, first.heroXp)
  assert.equal(next.hero.level, heroLevelFor(first.heroXp))
  // A hero that has fallen behind the others learns half again as fast.
  const boosted = new Engine(getLevel(3), 1, { hero: { id: 'knight', xp: 0, xpBoost: 1.5 } })
  ;(boosted as unknown as { gainXp(xp: number): void }).gainXp(100)
  assert.equal(boosted.hero.xp, 150)
})

test('all 100 battlefields have distinct road silhouettes even after reflection and minor lane shifts', () => {
  const fields = battlefields.map(l => l.map)
  assert.equal(fields.length, 100)
  assert.equal(new Set(fields.map(m => m.scene.site)).size, fields.length)
  // A new name or a prop in front of the campaign's landscape is not a new battlefield.
  // Compare the actual terrain and horizon without relying on IDs, lighting or random positions.
  const scenery = (m: LevelDef['map']) => {
    const s = m.scene
    return JSON.stringify([s.road, s.street, !!s.massif, !!s.wall, s.sea?.fluid, s.rivers[0]?.fluid,
      m.decor.filter(d => GIANTS[d.model]).map(d => d.model).sort()])
  }
  const landscapes = new Set(fields.slice(0, LEVEL_COUNT).map(scenery))
  const towerSites = new Set(fields.slice(0, LEVEL_COUNT).map(m => JSON.stringify(m.pads)))
  for (const map of fields.slice(LEVEL_COUNT)) {
    const view = scenery(map), pads = JSON.stringify(map.pads)
    assert.ok(!landscapes.has(view), map.scene.site + ' repeats a landscape')
    assert.ok(!towerSites.has(pads), map.scene.site + ' repeats a tower layout')
    landscapes.add(view)
    towerSites.add(pads)
  }
  // Compare road footprints at roughly one metre per cell. Ignore path order,
  // temporary detours and cave branches, and thicken the lines to absorb jitter.
  function footprint(map: LevelDef['map'], flip: number) {
    const cells = new Set<number>()
    for (const path of map.paths.slice(0, map.lanes)) for (const point of path) {
      const x = Math.round(48 * point.x / map.width), z = Math.round(32 * point.z / map.height)
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        cells.add(((flip & 1 ? 48 - x : x) + dx) * 64 + (flip & 2 ? 32 - z : z) + dz)
      }
    }
    return cells
  }
  const originals = fields.map(map => footprint(map, 0))
  fields.forEach((map, i) => {
    const gate = map.paths[0].at(-1)!
    for (const road of map.paths.slice(0, map.lanes)) {
      const end = road.at(-1)!
      assert.ok(Math.hypot(end.x - gate.x, end.z - gate.z) < .1, map.scene.site)
      assert.ok(map.pads.some(pad => distanceToPaths(pad, [road]) < 6), map.scene.site)
    }
    for (let flip = 0; flip < 4; flip++) {
      const cells = footprint(map, flip)
      for (let j = 0; j < i; j++) {
        let shared = 0
        for (const cell of cells) if (originals[j].has(cell)) shared++
        assert.ok(2 * shared / (cells.size + originals[j].size) < .75,
          `${map.scene.site} and ${fields[j].scene.site} follow the same roads`)
      }
    }
  })
})

test('the atlas cache shares maps between difficulties but preserves pre-duel roads for replays', () => {
  const current = getLevel(47)
  const old = getLevel(47, 'normal', false, true, true, false)
  assert.notDeepEqual(old.map.paths, current.map.paths)
  assert.equal(getLevel(47, 'hard').map, current.map)
  assert.equal(getLevel(47, 'normal', true).map, old.map)
  const q = QUESTS.find(quest => quest.id === 'reed-sluice')!
  const previous = questLevel(q, false, true, true, false)
  assert.notDeepEqual(questLevel(q).map.paths, previous.map.paths)
  assert.deepEqual(questLevel(q, true).map, previous.map)
})

test('twenty themed chapters shape their maps: winding roads, mountainsides, rivers, coasts, town walls and city streets', () => {
  assert.equal(CHAPTERS.length, 20)
  assert.equal(new Set(CHAPTERS.map(c => c.key)).size, 20)
  for (const c of CHAPTERS) assert.ok(c.name.zh && c.name.en && c.blurb.zh && c.blurb.en && c.levels.length === 4, c.key)
  const city = new Set(['townhouse', 'rowhouse', 'citytower', 'belltower', 'cathedral'])
  const seen = { massif: 0, coast: 0, river: 0, wall: 0, skyline: 0, walkways: 0 }
  for (const level of levels) {
    const plan = chapterLevel(level.number), chapter = chapterOf(level.number)
    const { map } = level, scene = map.scene
    const where = `level ${level.number} (${plan.site})`
    assert.ok(level.title.zh.startsWith(chapter.name.zh) && level.title.en.startsWith(chapter.name.en), `${where} is titled after its chapter`)
    // Every road bends: none runs straight at the castle, and together they wind well beyond a straight line.
    const roads = map.paths.slice(0, map.lanes)
    const bend = (path: typeof roads[number]) => pathLength(path) / Math.hypot(path[0].x - path.at(-1)!.x, path[0].z - path.at(-1)!.z)
    for (const road of roads) assert.ok(bend(road) >= 1.04, `${where}: a road runs straight`)
    assert.ok(Math.max(...roads.map(bend)) >= 1.2, `${where}: the roads hardly bend`)
    if (plan.features.includes('massif')) { assert.ok(scene.massif && map.reach, `${where}: no mountainside`); seen.massif++ }
    if (plan.features.includes('coast')) { assert.ok(scene.sea && map.reach, `${where}: no sea`); seen.coast++ }
    if (plan.features.includes('river')) { assert.ok(scene.rivers.length >= 1, `${where}: no river`); seen.river++ }
    // Nobody walks into the mountain or the sea: every route keeps to the near side of the line where they begin.
    if (map.reach) {
      const r = map.reach
      for (const path of map.paths) for (const p of path) {
        const i = Math.max(0, Math.min(r.z.length - 1, Math.round((p.x - r.x0) / r.step)))
        assert.ok(p.z >= r.z[i] - .05, `${where}: a road runs into the mountain or the sea at ${p.x.toFixed(1)},${p.z.toFixed(1)}`)
      }
    }
    if (map.decor.some(d => d.model === 'plankway')) seen.walkways++
    // The town wall splits the field into the land outside and the outer town; every route enters through a gate.
    if (plan.features.includes('wall')) {
      const wall = scene.wall
      assert.ok(wall && wall.gates.length >= 1, `${where}: no town wall`)
      seen.wall++
      for (const path of map.paths) {
        const crossings: { x: number; z: number }[] = []
        for (let i = 1; i < path.length; i++) {
          const a = Math.hypot(path[i - 1].x - wall.x, path[i - 1].z - wall.z) - wall.r, b = Math.hypot(path[i].x - wall.x, path[i].z - wall.z) - wall.r
          if ((a < 0) !== (b < 0)) crossings.push(path[i])
        }
        assert.equal(crossings.length, 1, `${where}: a route crosses the town wall ${crossings.length} times`)
        assert.ok(wall.gates.some(g => Math.hypot(g.x - crossings[0].x, g.z - crossings[0].z) <= (g.span ?? 0) + 1), `${where}: a route climbs over the wall`)
      }
    }
    // Behind a city skyline, or a great gate, stand streets of houses rather than trees.
    if (plan.features.includes('skyline') || scene.castle.style === 'greatgate') {
      assert.ok(map.decor.filter(d => city.has(d.model)).length >= 6, `${where}: no city behind the castle`)
      seen.skyline++
    }
  }
  for (const [feature, count] of Object.entries(seen)) assert.ok(count >= 6, `only ${count} levels with ${feature}`)
})

test('roads are drawn wider where there is room, keep off the pads, and have planks on every bridge', () => {
  let width = 0, samples = 0
  for (const level of levels) {
    const map = level.map
    const layout = planRoads(map)
    if (level.number % 10 === 1) assert.deepEqual(planRoads(map), layout, `level ${level.number} plans the same roads twice`)
    assert.equal(layout.roads.length, map.paths.length)
    for (const r of layout.roads) {
      const pts = map.paths[r.path]
      for (let s = r.from; s <= r.to; s++) {
        const half = r.half[s]
        assert.ok(half >= ROAD_HALF - 1e-9 && half <= ROAD_WIDE + 1e-9, `level ${level.number} road ${r.path} half width ${half}`)
        width += half
        samples++
        // Only the width the game itself uses may come near a pad; anything wider stops short of its rim.
        if (half > ROAD_HALF + 1e-9) {
          map.pads.forEach((pad, i) => {
            assert.ok(Math.hypot(pad.x - pts[s].x, pad.z - pts[s].z) - PAD_RADIUS >= half + .05, `level ${level.number}: road ${r.path} reaches pad ${i}`)
          })
        }
      }
    }
    map.scene.bridges.forEach((b, i) => {
      let best = Infinity, kind: RoadKind | null = null, half = 0
      for (const r of layout.roads) {
        const pts = map.paths[r.path]
        for (let s = r.from; s <= r.to; s++) {
          const d = Math.hypot(pts[s].x - b.x, pts[s].z - b.z)
          if (d < best) { best = d; kind = r.kind[s]; half = r.half[s] }
        }
      }
      assert.equal(kind, 'planks', `level ${level.number} bridge ${i}`)
      assert.ok(layout.bridges[i] >= half, `level ${level.number} bridge ${i} parapets stand outside the road`)
    })
  }
  assert.ok(width / samples > ROAD_HALF + .3, `roads average ${(width / samples).toFixed(2)} half width`)
})

test('a road changes surface only where the place does: one country road a level, paving in town and before the castle, planks over water and marsh', () => {
  const used = new Set<RoadKind>()
  for (const level of levels) {
    const { map } = level, { scene } = map
    const surface: Record<RoadReason, RoadKind> = { country: scene.road, town: scene.street, court: scene.street, bridge: 'planks', walkway: 'planks',
      marsh: 'planks', beach: 'sand', cave: 'rock' }
    assert.ok(PAVED.has(scene.street), `level ${level.number}: ${scene.street} is no paving`)
    for (const r of planRoads(map).roads) {
      const pts = map.paths[r.path], where = `level ${level.number} road ${r.path}`
      let changes = 0
      for (let s = r.from; s <= r.to; s++) {
        const why = r.why[s], p = pts[s]
        assert.ok(ROAD_KINDS.includes(r.kind[s]))
        assert.equal(r.kind[s], surface[why], `${where} is ${r.kind[s]} for ${why}`)
        used.add(r.kind[s])
        if (s > r.from && r.kind[s] !== r.kind[s - 1] && r.kind[s] !== 'planks' && r.kind[s - 1] !== 'planks') changes++
        const inTown = !!scene.wall && Math.hypot(p.x - scene.wall.x, p.z - scene.wall.z) < scene.wall.r
        if (inTown) assert.ok(PAVED.has(r.kind[s]) || r.kind[s] === 'planks', `${where}: ${r.kind[s]} inside the town wall`)
        if (why === 'town') assert.ok(scene.wall && Math.hypot(p.x - scene.wall.x, p.z - scene.wall.z) < scene.wall.r + 7, `${where}: a street outside any town`)
        if (why === 'court') assert.ok(map.paths.slice(0, map.lanes).some(l => Math.hypot(p.x - l[l.length - 1].x, p.z - l[l.length - 1].z) < 11), `${where}: a forecourt far from the castle`)
        if (why === 'bridge') assert.ok(scene.bridges.some(b => Math.hypot(p.x - b.x, p.z - b.z) < b.length / 2 + 2.6), `${where}: a bridge over nothing`)
        if (why === 'walkway') assert.ok(map.decor.some(d => d.model === 'plankway' && Math.hypot(p.x - d.x, p.z - d.z) < 1.5), `${where}: a walkway without boards`)
        if (why === 'beach') assert.ok(scene.sea, `${where}: a beach without a sea`)
        if (why === 'marsh') assert.ok(scene.sea || scene.pools.some(q => q.fluid === 'swamp' || q.fluid === 'toxic'), `${where}: a boardwalk without a marsh`)
        if (why === 'cave') assert.ok(map.caves.some(c => Math.hypot(p.x - c.x, p.z - c.z) < 14), `${where}: broken rock without a cave`)
      }
      assert.ok(changes <= 3, `${where} changes surface ${changes} times apart from its bridges`)
    }
  }
  // Different lands still have different roads.
  assert.ok(used.size >= 10, [...used].join(', '))
})

test('the player may switch off towers a level offers down to three, and the build menu and autopilot keep to the rest', () => {
  assert.equal(MIN_TOWERS, 3)
  assert.deepEqual(keptTowers(['archer', 'barracks', 'mage', 'cannon'], ['cannon']), ['archer', 'barracks', 'mage'])
  // Switching off one more would leave two: the choice is refused as a whole.
  assert.deepEqual(keptTowers(['archer', 'barracks', 'mage', 'cannon'], ['cannon', 'mage']), ['archer', 'barracks', 'mage', 'cannon'])
  assert.deepEqual(keptTowers(['archer', 'mage'], ['mage']), ['archer', 'mage'])
  assert.deepEqual(keptTowers(['archer', 'barracks', 'mage'], ['frost' as never]), ['archer', 'barracks', 'mage'])

  const level = levels.find(l => l.towers.length >= 5)!
  const off = level.towers.slice(0, level.towers.length - MIN_TOWERS)
  const kept = level.towers.filter(k => !off.includes(k))
  const engine = new Engine(level, 1, { towersOff: off })
  assert.deepEqual(engine.level.towers, kept)
  assert.equal(engine.level.map, level.map)
  engine.gold = 1e6
  const pad = engine.towers.findIndex((_, i) => engine.padState[i] === 'open')
  assert.equal(engine.build(pad, off[0]), false)
  // Before anything is built the choice can still change; afterwards it is fixed for the level.
  assert.equal(engine.setTowersOff([]), true)
  assert.deepEqual(engine.level.towers, level.towers)
  assert.equal(engine.setTowersOff(off), true)
  assert.equal(engine.build(pad, kept[0]), true)
  assert.equal(engine.setTowersOff([]), false)
  assert.deepEqual(engine.level.towers, kept)

  const fresh = new Engine(level, 1)
  const bot = new Bot(fresh)
  assert.ok(bot.replan().some(k => off.includes(k)))
  fresh.setTowersOff(off)
  assert.ok(bot.replan().every(k => kept.includes(k)))

  const auto = new Engine(level, 1, { towersOff: off })
  const pilot = new Bot(auto)
  auto.lives = 1e6
  for (let i = 0; i < 30 * 240 && auto.phase !== 'won'; i++) {
    pilot.think(1 / 30)
    auto.step()
    auto.drainEvents()
  }
  const built = auto.towers.filter(Boolean).map(t => t!.kind)
  assert.ok(built.length >= 3, `the autopilot built ${built.length} towers`)
  assert.ok(built.every(k => kept.includes(k)), `the autopilot built ${built.join(', ')}`)
})

test('drilled troops march in full ranks from kerb to kerb, on many levels, and one shell clears a whole block', () => {
  const drilled = (kind: string) => ENEMIES[kind].traits.includes('formation')
  const kinds = Object.keys(ENEMIES).filter(drilled)
  assert.ok(kinds.length >= 3, 'several kinds march in step')
  let parades = 0
  for (const level of levels) {
    let seen = 0
    for (const w of level.waves) for (const g of w.groups) {
      if (!drilled(g.kind) || g.drop) continue
      seen += g.count
      assert.ok((g.ranks ?? 0) >= 4, `level ${level.number}: ${g.kind} come out of step`)
      assert.ok(g.count >= g.ranks! * 2, `level ${level.number}: a block of ${g.count} ${g.kind} is not a block`)
    }
    if (seen >= 40) parades++
  }
  assert.ok(parades >= 50, `${parades} levels hold a parade`)
  // They are brittle for how they look: far less health than a plain orc.
  for (const kind of kinds) assert.ok(ENEMIES[kind].hp * 2 < ENEMIES.orc.hp, `${kind} is brittle`)
  // A rank steps off together and spreads evenly over the road.
  const level = levels.find(l => l.waves[0].groups.some(g => g.ranks))!
  const engine = new Engine(level)
  engine.callWave()
  const g = level.waves[0].groups.find(x => x.ranks)!
  play(engine, 60, () => engine.enemies.filter(e => e.kind === g.kind).length >= g.ranks! * 2)
  const ranks = new Map<string, number[]>()
  for (const e of engine.enemies) if (e.kind === g.kind) ranks.set(e.dist.toFixed(2), [...ranks.get(e.dist.toFixed(2)) ?? [], e.lateral])
  const [front] = [...ranks.values()]
  assert.equal(front.length, g.ranks)
  front.sort((a, b) => a - b)
  const gaps = front.slice(1).map((v, i) => v - front[i])
  assert.ok(Math.max(...gaps) - Math.min(...gaps) < 1e-6, 'evenly spaced')
  assert.ok(front[0] < -ROAD_HALF * .6 && front.at(-1)! > ROAD_HALF * .6, 'from kerb to kerb')
})

test('some strong enemies slowly regrow health until fire or poison stops them', () => {
  const mending = Object.values(ENEMIES).filter(d => d.regen && !d.boss)
  assert.ok(mending.length >= 3)
  for (const id of ['mosshulk', 'bloodlord']) assert.ok(levels.some(l => l.waves.some(w => w.groups.some(g => g.kind === id))), `${id} turns up`)
  const engine = new Engine(getLevel(40))
  const hulk = engine.spawnEnemy('mosshulk', 0, engine.paths[0].length * .2)
  hulk.hp = hulk.maxHp * .5
  let from = hulk.hp
  play(engine, 2)
  const gained = hulk.hp - from
  assert.ok(gained > 0 && gained < hulk.maxHp * .1, 'slowly')
  hulk.poisonT = 5
  from = hulk.hp
  play(engine, 2)
  assert.ok(hulk.hp <= from, 'poison keeps the wound open')
})

test('bosses heal themselves a few times, harden their allies and call in airdrops', () => {
  const shows = (seen: GameEvent[], kind: string) => seen.filter(ev => ev.t === 'ability' && ev.kind === kind)
  const bosses = Object.values(ENEMIES).filter(d => d.boss)
  for (const skill of ['selfHeal', 'fortify', 'drop', 'summon', 'disable', 'hurl'] as const)
    assert.ok(bosses.filter(d => d[skill]).length >= 5, `at least five bosses know ${skill}`)
  // The cure works, a stun breaks it, and each one is weaker than the last until none are left.
  // Check the original uninterrupted heal schedule independently of the new phase change.
  let engine = new Engine(getLevel(30, 'normal', false, true, true, false))
  engine.lives = 1e6
  engine.callWave()
  engine.hero.unit.hp = 0
  const healer = bosses.find(d => d.selfHeal && !d.flying && !d.regen && !d.revive)!
  const boss = engine.spawnEnemy(healer.id, 0, 4)
  const cures: number[] = []
  for (let k = 0; k < SELF_MENDS; k++) {
    boss.hp = boss.maxHp * .4
    boss.cds.selfHeal = 0
    const before = boss.hp
    play(engine, healer.selfHeal!.dur + .3)
    cures.push(boss.hp - before)
  }
  assert.ok(cures[0] > boss.maxHp * healer.selfHeal!.pct * .8, `the first cure is a big one: ${cures[0]}`)
  assert.ok(cures[1] < cures[0] * .75 && cures[2] < cures[1] * .75, `each is weaker: ${cures}`)
  boss.hp = boss.maxHp * .4
  boss.cds.selfHeal = 0
  assert.equal(shows(play(engine, 2), 'selfHeal').length, 0, 'then it has none left')
  // Hardened allies take less damage for a while.
  engine = new Engine(getLevel(30))
  const guard = bosses.find(d => d.fortify && !d.flying)!
  const lord = engine.spawnEnemy(guard.id, 0, 20)
  const pack = Array.from({ length: 6 }, (_, i) => engine.spawnEnemy('orc', 0, 19 - i * .3))
  lord.cds.fortify = 0
  assert.equal(shows(play(engine, .2), 'fortify').length, 1)
  assert.ok(pack.every(e => e.wardT > 0 && e.ward > 0))
  const full = pack[0].hp
  engine.damage(pack[0], 20, 'physical', null, 0)
  const warded = full - pack[0].hp
  pack[1].ward = 0
  const bare = pack[1].hp
  engine.damage(pack[1], 20, 'physical', null, 0)
  assert.ok(warded < bare - pack[1].hp, 'the ward takes part of the blow')
  // A boss's own airdrop lands on the road ahead of it.
  engine = new Engine(getLevel(30))
  engine.lives = 1e6
  engine.callWave()
  const caller = bosses.find(d => d.drop && !d.flying)!
  const chief = engine.spawnEnemy(caller.id, 0, 10)
  chief.cds.drop = 0
  const seen = play(engine, 6)
  assert.ok(seen.some(ev => ev.t === 'dropship' && ev.boss))
  assert.equal(seen.filter(ev => ev.t === 'landed').length, caller.drop!.count)
})

test('on some levels paratroops drop at random spots along a stretch of road, and the wave waits for them', () => {
  const dropping = levels.filter(l => l.airdrops)
  assert.ok(dropping.length >= 15 && dropping.length <= 40, `${dropping.length} levels with airdrops`)
  for (const l of levels) assert.equal(l.waves.some(w => w.groups.some(g => g.drop)), l.airdrops, `level ${l.number}`)
  const spots = [1, 2].map(seed => {
    const level = dropping[2], wave = level.waves.findIndex(w => w.groups.some(g => g.drop))
    const group = level.waves[wave].groups.find(g => g.drop)!
    const engine = new Engine(level, seed)
    reachWave(engine, wave + 1)
    const falls: { x: number; z: number }[] = [], downs: { x: number; z: number }[] = []
    for (const ev of play(engine, 40, seen => seen.filter(e => e.t === 'landed').length >= group.count)) {
      if (ev.t === 'airdrop') falls.push(ev)
      if (ev.t === 'landed') downs.push(ev)
    }
    assert.equal(downs.length, group.count, 'everyone who jumps lands')
    for (const d of downs) {
      assert.ok(falls.some(f => Math.hypot(f.x - d.x, f.z - d.z) < .05), 'where the shadow showed')
      assert.ok(distanceToPaths(d, level.map.paths) <= ROAD_HALF, 'on the road')
    }
    return downs.map(d => d.x.toFixed(1) + ',' + d.z.toFixed(1)).join(' ')
  })
  assert.notEqual(spots[0], spots[1], 'never the same spots twice')
})

/** The enemies of the current wave still to march in. */
const marching = (engine: Engine) => (engine as unknown as { queue: { t: number; kind: string; path: number }[] }).queue

test('bomb rats run down the road into the enemy, and horse archers ride out, shoot on the move and leave at the far end', () => {
  // A den far from the enemy still reaches it: rats have no range.
  const engine = new Engine(getLevel(20))
  engine.gold = 1e5
  engine.lives = 1e6
  const path = engine.paths[0]
  const pads = engine.level.map.pads.map((p, i) => i).filter(i => engine.padState[i] === 'open' && !engine.towers[i])
  assert.ok(engine.build(pads[0], 'ratnest'))
  assert.equal(engine.runners.length, 0, 'nobody runs before the battle')
  engine.callWave()
  marching(engine).length = 0
  engine.hero.unit.hp = 0
  const crowd = Array.from({ length: 8 }, (_, i) => engine.spawnEnemy('orc', 0, 6 - i * .3))
  for (const e of crowd) { e.stunT = 1e6; e.hp = e.maxHp = 1e5 }
  const seen = play(engine, 40, ev => ev.some(x => x.t === 'impact' && x.style === 'rat'))
  assert.ok(seen.some(ev => ev.t === 'runner' && ev.model === 'bombrat' && ev.action === 'out'))
  const bang = seen.find(ev => ev.t === 'impact' && ev.style === 'rat')
  assert.ok(bang && bang.t === 'impact' && Math.hypot(bang.x - crowd[0].x, bang.z - crowd[0].z) < 4, 'it goes off among them')
  assert.ok(crowd.filter(e => e.hp < e.maxHp).length >= 2, 'and hurts several at once')
  assert.ok(engine.runners.filter(r => !r.dead).length <= engine.towers[pads[0]]!.stats.runners!.count)
  assert.ok(engine.towers[pads[0]]!.damage > 0, 'the den gets the credit')
  // Horse archers shoot what they meet; with nobody about they ride to the enemy's gate and are gone.
  const camp = new Engine(getLevel(20))
  camp.gold = 1e5
  camp.lives = 1e6
  camp.hero.unit.hp = 0
  assert.ok(camp.build(pads[0], 'outriders'))
  camp.callWave()
  marching(camp).length = 0
  const target = camp.spawnEnemy('orc', 0, path.length * .3)
  target.stunT = 1e6
  target.hp = target.maxHp = 1e5
  const shots = play(camp, 60, ev => ev.filter(x => x.t === 'shot' && x.style === 'rider').length >= 3)
  assert.ok(shots.filter(ev => ev.t === 'shot' && ev.style === 'rider').length >= 3, 'they shoot')
  assert.ok(target.hp < target.maxHp)
  // Keep the battle going with one enemy they cannot reach.
  target.dist = 0
  target.hp = 0
  camp.damage(target, 1e9, 'true', null, 0)
  marching(camp).push({ t: camp.time + 300, kind: 'orc', path: 0 })
  const rode = play(camp, 90, ev => ev.some(x => x.t === 'runner' && x.action === 'leave'))
  assert.ok(rode.some(ev => ev.t === 'runner' && ev.model === 'horsearcher' && ev.action === 'leave'), 'and leave at the end of the road')
})

test('bomb rats waiting by their den go for enemies on every road that passes it, and an earthquake leaves no runner on the closed road', () => {
  let dens = 0
  for (const level of levels.filter(l => l.number >= 14 && l.map.lanes > 1)) {
    const engine = new Engine(level)
    const near = (pad: { x: number; z: number }) => Array.from({ length: level.map.lanes }, (_, i) => ({ i, ...projectOnPath(engine.paths[i], pad.x, pad.z) }))
      .filter(h => h.away <= 6).sort((a, b) => a.away - b.away)
    // A pad between two roads that are apart from each other there.
    const pad = level.map.pads.findIndex((p, i) => {
      const [a, b] = near(p)
      if (!b || engine.padState[i] !== 'open' || engine.towers[i]) return false
      const s = samplePath(engine.paths[b.i], b.along)
      return projectOnPath(engine.paths[a.i], s.x, s.z).away > 3
    })
    if (pad < 0) continue
    const other = near(level.map.pads[pad])[1]
    engine.gold = 1e5
    engine.lives = 1e6
    engine.build(pad, 'ratnest')
    engine.callWave()
    marching(engine).length = 0
    marching(engine).push({ t: engine.time + 300, kind: 'orc', path: 0 })
    engine.hero.unit.hp = 0
    play(engine, 6)
    assert.ok(engine.runners.length > 0 && engine.runners.every(r => r.path !== other.i && r.out < .6), `level ${level.number}: the litter waits by the den`)
    const orc = engine.spawnEnemy('orc', other.i, other.along)
    orc.stunT = 1e6
    orc.hp = orc.maxHp = 1e5
    play(engine, 8, ev => ev.some(x => x.t === 'impact' && x.style === 'rat'))
    assert.ok(orc.hp < orc.maxHp, `level ${level.number}: the rats ignore the other road`)
    if (++dens >= 3) break
  }
  assert.ok(dens >= 2, `${dens} dens between two roads`)

  const level = levels.find(l => l.number >= 15 && l.map.detours.length)!
  const d = level.map.detours[0], quake = level.events.find(ev => ev.kind === 'quake' && ev.detour === 0)!
  const engine = new Engine(level)
  engine.gold = 1e6
  engine.lives = 1e6
  level.map.pads.forEach((_, i) => engine.build(i, i % 2 ? 'outriders' : 'ratnest'))
  reachWave(engine, quake.wave - 1)
  for (let t = 0; t < 40 && !engine.runners.some(r => r.path === d.base && r.out >= 1); t++) play(engine, .5)
  assert.ok(engine.runners.some(r => r.path === d.base), 'some are out on the road that will close')
  reachWave(engine, quake.wave)
  assert.equal(engine.live[d.base], false)
  assert.ok(engine.runners.length > 0 && engine.runners.every(r => r.dead || engine.live[r.path]), 'nobody runs on over the gap')
})

test('armies come out of caves, burrows, hollow trees, crypts, lakes, ships, airships and portals', () => {
  const count = new Map<string, number>()
  for (const level of levels) {
    const { entrances, paths, lanes } = level.map
    // Every road that is open from the start has its way in, right where the road begins.
    const roads = entrances.flatMap(e => e.paths).sort((a, b) => a - b)
    assert.deepEqual(roads, Array.from({ length: lanes }, (_, i) => i), `level ${level.number}`)
    for (const e of entrances) {
      count.set(e.kind, (count.get(e.kind) ?? 0) + 1)
      for (const p of e.paths) assert.ok(Math.hypot(paths[p][0].x - e.x, paths[p][0].z - e.z) < 1.2, `level ${level.number}: the ${e.kind} is off its road`)
    }
    assert.equal(new Set(entrances.map(e => e.kind)).size, entrances.length, `level ${level.number} repeats a kind of entrance`)
  }
  assert.deepEqual([...count.keys()].sort(), ['burrow', 'cave', 'crypt', 'lake', 'portal', 'ship', 'sky', 'tree'])
  for (const [kind, n] of count) assert.ok(n >= 4, `only ${n} ${kind}`)
})

test('the country carries on past every map edge, and nothing beyond it stands on the battlefield', () => {
  for (const level of levels) {
    const { map } = level
    const { scene } = runOn(map)
    const far = planBackdrop(map, scene, () => 2)
    assert.ok(far.length >= 40 || scene.sea, `level ${level.number} has bare surroundings: ${far.length}`)
    for (const d of far) {
      assert.ok(d.x < 0 || d.z < 0 || d.x > map.width || d.z > map.height, `level ${level.number}: ${d.model} stands inside the map`)
      assert.ok(d.x > -DRESSED.side - 4 && d.x < map.width + DRESSED.side + 4 && d.z > -DRESSED.far - 4 && d.z < map.height + DRESSED.near + 4)
    }
  }
})

test('bosses tower over the battlefield by rank, and the last one over all of them', () => {
  const lib = new ModelLibrary(JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8')) as Shapes)
  // A tower at its highest level, all its joints up.
  const tower = Math.max(...lib.joints('archer').map(joint => {
    const g = lib.get('archer', joint).solid
    g?.computeBoundingBox()
    return g?.boundingBox?.max.y ?? 0
  }))
  const grunt = extentOf(lib, 'grunt')
  assert.ok(tower > 2.5 && tower < 4, `an archer tower is ${tower} high`)
  const bodies = Object.values(BOSSES).map(def => ({ def, body: bossBody(def, extentOf(lib, def.model)) }))
  const bulk = (b: { w: number; h: number; l: number }) => Math.cbrt(b.w * b.h * b.l)
  for (const { def, body } of bodies) {
    const { w, h, l } = body, size = `${def.id}: ${w.toFixed(1)} x ${h.toFixed(1)} x ${l.toFixed(1)}`
    assert.equal(body.tier, def.boss, def.id)
    // On the ground its front reaches the spot it fights from, never beyond the soldiers around it.
    if (!def.flying) assert.ok(body.front - body.back < 2.6 && body.front - body.back > -.2, `${size}, front ${body.front.toFixed(1)}, back ${body.back.toFixed(1)}`)
    if (def.boss === 1) continue
    assert.ok(Math.max(w, h, l) >= (def.boss === 3 ? 7 : 6), size)
    assert.ok(def.flying ? w > tower * 2.5 : Math.max(h, l) > tower * 1.5, size)
    assert.ok(bulk(body) > bulk(grunt) * 4, size)
    if (def.flying) {
      assert.ok(WING_MOUNT[def.model], def.id)
      assert.ok(body.lift + body.low >= 2.5, `${def.id} flies among the towers`)
    }
    // Wherever it faces, its crest is a point of the body, no higher than its top.
    for (let a = -7; a < 7; a += .5) {
      const [y, z] = crestAt(body, a)
      assert.ok(y >= body.low - 1e-6 && y <= h + 1e-6 && Math.abs(z) <= Math.hypot(w, l), `${size}, crest ${y}, ${z}`)
    }
  }
  // The same model is larger at every higher rank.
  for (const a of bodies) for (const b of bodies) {
    if (a.def.model === b.def.model && a.def.boss! < b.def.boss!) assert.ok(a.body.scale < b.body.scale, `${a.def.id} is not smaller than ${b.def.id}`)
  }
  const king = bodies.find(b => b.def.id === 'demonKing')!
  for (const b of bodies) if (b !== king && !b.def.flying) assert.ok(b.body.h < king.body.h, `${b.def.id} is taller than the Demon King`)
})

test('cutting a giant into finer facets leaves its shape closed and inside the original', () => {
  const box = new THREE.BoxGeometry(2, 3, 1).toNonIndexed()
  box.setAttribute('color', new THREE.Float32BufferAttribute(new Array(box.getAttribute('position').count * 3).fill(.5), 3))
  const fine = chisel(box, .5), at = fine.getAttribute('position'), rgb = fine.getAttribute('color')
  assert.ok(at.count / 3 > 60)
  const edges = new Map<string, number>(), name = (i: number) => [at.getX(i), at.getY(i), at.getZ(i)].map(v => v.toFixed(3).replace('-0.000', '0.000')).join(',')
  let volume = 0
  const p = [0, 1, 2].map(() => new THREE.Vector3())
  for (let i = 0; i < at.count; i += 3) {
    for (let k = 0; k < 3; k++) {
      p[k].fromBufferAttribute(at, i + k)
      assert.ok(Math.abs(p[k].x) <= 1.0001 && Math.abs(p[k].y) <= 1.5001 && Math.abs(p[k].z) <= .5001, 'a corner sticks out')
      const id = [name(i + k), name(i + (k + 1) % 3)].sort().join(' ')
      edges.set(id, (edges.get(id) ?? 0) + 1)
    }
    for (let k = 0; k < 3; k++) assert.ok(p[k].distanceTo(p[(k + 1) % 3]) < .62, 'a facet stayed large')
    volume += p[0].dot(p[1].clone().cross(p[2])) / 6
  }
  for (const [id, n] of edges) assert.equal(n, 2, `a gap at ${id}`)
  assert.ok(volume > 6 * .8 && volume < 6, `volume ${volume}`)
  for (let i = 0; i < rgb.count * 3; i++) assert.ok(rgb.array[i] > .25 && rgb.array[i] < .75)
})
