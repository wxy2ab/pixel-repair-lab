import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import * as THREE from 'three'

const source = ['00-util', '59-upgrades', '60-towers', '60-paths', '61-monsters', '62-game', '64-siege', '65-commander', '71-zh'].map(name =>
  readFileSync(new URL('../public/minigames/cinderwatch/game/' + name + '.js', import.meta.url), 'utf8')
).join('\n')

// Keep the real tower constructor, upgrades, combat updates and footmen.
// Substitute the meshes, effects and an empty stretch of road for the WebGL scene.
function battle() {
  const noop = () => {}
  const storage = new Map<string, string>()
  return runInNewContext(source + `
    G.B = { bio: {}, cave: { s: 1.8 }, L: 10, py: [0], heightAt: () => 0 }
    G.mons = [{ x: 0, y: 0, z: 4, s: 4, lat: 0, spdNow: 0, hitH: 1, def: {}, hp: 10000, vis: true, prog: 1 }]
    class TestTower extends Tower {
      begin() {
        this.state = 'active'
        this.cool = 0
        this.mounts = { lightAt: [0, 1, 0], door: [0,0,0], crystal: [0,1,0], gunLen: 1 }
        this.archers = [{ l: [0,1,0], cool: 0, draw: 1, yaw: 0, e: {} }]
        this.carriage = this.barrel = this.core = new THREE.Group()
        this.shards = []
        this.cmat = { color: new THREE.Color() }
        this.charge = 1
      }
    }
    Tower.prototype.begin = TestTower.prototype.begin
    ;({
      deck: TOWER_KINDS, ai: AI, spawnMonster, updateUnits, base: TOWER, preview: buildingStats, upgrades: WatchUpgrades, G, footmanThink, path: TowerPath, upgradeTower,
      build: kind => new TestTower({ x: 0, y: 0, z: 0, s: 0, face: 0 }, kind, 0)
    })
  `, {
    THREE, URLSearchParams, location: { search: '' }, document: { documentElement: {} },
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
    R: { scene: new THREE.Group() }, LT: { emitters: [] }, FX: { add: [], shake: 0 }, KIT: {}, SPEC: {},
    rigRat: noop, rigSlime: noop, rigSpider: noop, rigWolf: noop, rigWraith: noop, rigToad: noop, rigWisp: noop,
    PATH_STEP: .25, UI: { sawMonster: noop, playerActive: () => false, ping: noop, banner: noop, goldShown: 0 }, fxDust: noop, rigHuman: noop, sfx: noop, lightFlash: noop, fxTimed: noop, fxSmoke: noop, fxSparks: noop, fxBolt: noop, addFlame: noop,
    ROAD_HALF: 1, pathNear: () => ({ s: 0, lat: 0, i: 0 }),
    pathAt: (_board: unknown, s: number, out: object) => Object.assign(out, { x: 0, y: 0, z: s, tx: 0, tz: 1 }),
  })
}

test('building ranks apply once to every combat tier and preview without modifying base stats', () => {
  const arena = battle()
  const upgrades = arena.upgrades
  for (let n = 1; n <= 20; n++) upgrades.award(n, 20, 20)
  assert.ok(upgrades.buy('reinforce'))
  assert.ok(upgrades.buy('lightning'))
  const original = JSON.stringify(arena.base)
  for (const rank of [0, 1, 2, 3, 4, 5, 5, 0]) {
    if (!rank && upgrades.rank('building')) upgrades.refund()
    if (rank > upgrades.rank('building')) assert.ok(upgrades.buy('building'))
    assert.equal(upgrades.rank('building'), rank)
    for (const kind of ['archer', 'bombard', 'spire', 'guard']) {
      const base = arena.base[kind]
      const tower = arena.build(kind)
      for (let tier = 0; tier < 4; tier++) {
        if (tier > 0) assert.equal(tower.upgrade(), true)
        const preview = arena.preview(kind)
        assert.equal(tower.range, base.range[tier])
        assert.equal(tower.spent, base.cost.slice(0, tier + 1).reduce((a: number, b: number) => a + b))
        const damage = base.dmg[tier] * (100 + rank * 10) / 100
        assert.equal(preview.dmg[tier], damage)
        assert.equal(tower.def.dmg[tier], damage)
        tower.update(.01)
        if (kind === 'guard') {
          const soldier = tower.men[0]
          arena.footmanThink(soldier, .01)
          const hp = base.hp[tier] * (100 + rank * 10) / 100
          assert.equal(preview.hp[tier], hp)
          assert.equal(soldier.maxHp, hp)
          assert.equal(soldier.hp, hp)
          assert.equal(soldier.dmg, damage)
        } else if (kind === 'spire') {
          assert.equal(tower.dealt, damage)
          tower.dealt = 0
        } else {
          const projectiles = kind === 'archer' ? arena.G.arrows : arena.G.shells
          assert.equal(projectiles.pop().dmg, damage)
        }
      }
      assert.equal(tower.upgrade(), false)
    }
  }
  assert.equal(JSON.stringify(arena.base), original)
})


test('seven families charge for three common upgrades, one fork, speed and two evolutions', () => {
  const { base, build, G, upgradeTower } = battle()
  assert.equal(Object.keys(base).length, 7)
  const original = JSON.stringify(base)
  for (const kind of Object.keys(base)) {
    const def = base[kind]
    for (const branch of ['power', 'range']) {
      G.gold = 0
      const tower = build(kind)
      assert.equal(upgradeTower(tower, true), false)
      for (let i = 1; i <= 7; i++) {
        G.gold = def.cost[i]
        assert.equal(upgradeTower(tower, false, i === 4 ? undefined : branch), false)
        assert.equal(upgradeTower(tower, false, 'unknown'), false)
        assert.equal(G.gold, def.cost[i])
        assert.equal(upgradeTower(tower, false, i === 4 ? branch : undefined), true)
        assert.equal(G.gold, 0)
        assert.equal(tower.lvl, i)
        assert.equal(tower.branch, i < 4 ? null : branch)
        assert.ok(tower.range > 0 && tower.def.dmg[i] > 0 && tower.def.rate[i] > 0)
      }
      assert.equal(tower.spent, def.cost.reduce((a: number, b: number) => a + b))
      assert.ok(tower.def.rate[5] < tower.def.rate[4])
      G.gold = 9999
      assert.equal(upgradeTower(tower, false), false)
      assert.equal(G.gold, 9999)
      if (kind === 'archer') {
        assert.equal(tower.def.dmg[7] > def.dmg[7], branch === 'power')
        assert.equal(tower.range > def.range[7], branch === 'range')
      }
    }
  }
  assert.equal(JSON.stringify(base), original)
})

test('quake excludes air, eagle prioritizes air, starfall shares a cooldown across players and AI', () => {
  const { build, G, path } = battle()
  const target = (fly: boolean, z: number) => ({
    ...G.mons[0], hp: 10000, fly, z, slowF: 0, slowT: 0, mass: 1,
  })
  const ground = target(false, 3), air = target(true, 3), distant = target(true, 30)
  G.mons = [ground, air, distant]
  const quake = build('quake')
  quake.update(.05)
  assert.equal(air.hp, 10000)
  assert.equal(ground.hp, 10000 - quake.def.dmg[0])
  assert.ok(ground.slowF > 0)
  const eagle = build('eagle')
  const hp = ground.hp
  eagle.update(.05)
  assert.equal(air.hp, 10000 - eagle.def.dmg[0])
  assert.equal(ground.hp, hp)
  air.vis = false
  eagle.cool = 0
  eagle.update(.05)
  assert.equal(ground.hp, hp - eagle.def.dmg[0] * .2)

  const rocket = build('rocket')
  assert.equal(path.salvo(rocket), false)
  for (let i = 1; i <= 7; i++) rocket.upgrade(i === 4 ? 'power' : undefined)
  G.paused = true
  assert.equal(path.salvo(rocket), false)
  G.paused = false
  const hiddenHP = air.hp
  rocket.siege = { threat: 'freeze', left: 2 }
  assert.equal(path.salvo(rocket), false)
  rocket.siege = null
  assert.equal(path.salvo(rocket), true)
  assert.ok(distant.hp < 10000)
  assert.equal(air.hp, hiddenHP)
  assert.equal(path.salvo(rocket), false)
  assert.equal(rocket.skillCD, 38)
  rocket.update(1)
  assert.equal(rocket.skillCD, 37)
})

test('recall releases melee, respects immunity and cannot loop the same victim', () => {
  const { build, G, path } = battle()
  G.B.L = 50
  G.B.cave = { s: 0 }
  const tower = build('spire')
  tower.z = 14
  for (let i = 1; i <= 4; i++) tower.upgrade(i === 4 ? 'range' : undefined)
  const foe = { ...G.mons[0], z: 15, s: 15, men: 1, atk: .2 }
  const guard = { target: foe }
  foe.foe = guard
  const boss = { ...foe, def: { boss: true }, s: 18 }
  const air = { ...foe, fly: true, s: 16 }
  G.mons = [boss, air, foe]
  G.men = [guard]
  path.spell(tower)
  assert.equal(guard.target, null)
  assert.equal(foe.foe, null)
  assert.equal(foe.men, 0)
  assert.equal(foe.s, 7)
  assert.equal(foe.z, 7)
  assert.equal(boss.s, 18)
  assert.equal(air.s, 16)
  assert.equal(tower.skillCD, 9)
  tower.skillCD = 0
  foe.z = foe.s = 13
  path.spell(tower)
  assert.equal(foe.s, 13)
  assert.equal(tower.skillCD, 0)
})

test('commander can complete every loadout, spending exactly the build and upgrade prices', () => {
  const names = Object.keys(battle().base)
  const built = new Set<string>()
  let tested = 0
  for (let mask = 0; mask < 1 << names.length; mask++) {
    const selection = names.filter((_, i) => mask & (1 << i))
    if (selection.length !== 4) continue
    const { G, deck, ai } = battle()
    deck.splice(0, 4, ...selection)
    G.mons = []
    G.gold = 12000
    const line = Array.from({ length: 160 }, (_, i) => i * .25)
    const zeros = line.map(() => 0)
    const pads = [5, 11, 17, 24, 29, 36].map(s => ({ s, face: 0, x: 3, y: 0, z: s }))
    Object.assign(G.B, { pads, n: 160, L: 40, px: zeros, ax: zeros, pz: line, az: line })
    ai.reset()
    for (let i = 0; i < 60; i++) ai.tick(.6)
    assert.equal(G.towers.length, pads.length)
    for (const tower of G.towers) {
      assert.ok(selection.includes(tower.kind))
      assert.equal(tower.lvl, 7)
      assert.ok(['range', 'power'].includes(tower.branch))
      built.add(tower.kind)
    }
    assert.equal(12000 - G.gold, G.towers.reduce((sum: number, t: { spent: number }) => sum + t.spent, 0))
    tested++
  }
  assert.equal(tested, 35)
  assert.deepEqual(built, new Set(names))
})

test('the last enemy cannot be trapped by a distant guard or blocked inside the cave', () => {
  const { G, spawnMonster, updateUnits } = battle()
  for (const visible of [false, true]) {
    G.mons = []
    const enemy = spawnMonster('brute', { s: visible ? 5 : 2, lat: 0 })
    enemy.vis = visible
    enemy.foe = { rad: .26, x: 0, z: visible ? 9 : 2, hp: 100, dead: false, gone: false }
    const before = enemy.s
    updateUnits(.05)
    assert.equal(enemy.foe, null)
    assert.ok(enemy.s > before)
  }
})
