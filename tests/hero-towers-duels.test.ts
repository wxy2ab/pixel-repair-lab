import assert from 'node:assert/strict'
import test from 'node:test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { BOSSES, FINAL_BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { bossProfile, type BossEvent } from '../src/web/minigames/hero-towers/bossDuels'
import { CheckpointEngine, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'

const steps = (e: Engine, t: number) => {
  for (let i = 0; i < Math.ceil(t/STEP); i++) e.step()
}
const signals = (e: Engine) => e.drainEvents().filter((ev): ev is BossEvent => ev.t === 'duel')
const field = (kind: string) => {
  const game = new Engine(getLevel(4))
  const boss = game.spawnEnemy(kind,0,5)
  const duel = boss.duel!
  duel.cooldown = 0
  return { game, boss, duel }
}

test('every boss has its own combat sequence and every chapter finale has a named second form', () => {
  const sequences = new Set<string>(), chapters = new Set<string>(), signatures = new Set<string>()
  for (const id of Object.keys(BOSSES)) {
    const p = bossProfile(id)!
    assert.ok(p, id)
    assert.notEqual(p.first.art,p.second.art)
    const signature = [p.aspect,p.first.art,p.second.art].join('/')
    assert.ok(!sequences.has(signature), id)
    sequences.add(signature)
    for (const s of [p.first,p.second,...(p.siege ? [p.siege] : [])]) {
      assert.ok(s.windup >= 2)
      for (const l of ['zh','en'] as const) assert.ok(s.name[l] && s.detail[l] && s.counter[l])
    }
    assert.equal(!!p.siege, !!BOSSES[id].jam)
    assert.equal(p.chapter,FINAL_BOSSES.indexOf(id)%4 === 3,id)
    if (p.chapter) {
      assert.ok(p.second.windup >= 3)
      chapters.add(p.form.zh)
      signatures.add(p.second.name.en)
    }
  }
  for (const locale of ['zh','en'] as const) {
    const names = new Set(Object.keys(BOSSES).map(k=>bossProfile(k)!.second.name[locale]))
    assert.equal(names.size,sequences.size)
  }
  assert.equal(chapters.size,20)
  assert.equal(signatures.size,20)
})

test('all twenty chapter bosses transform only once and telegraph their actual second-phase targets', () => {
  for (let n = 4; n <= 80; n += 4) {
    const id = FINAL_BOSSES[n-1]
    const {game,boss,duel} = field(id)
    game.gold = 10000
    game.level.map.pads.forEach((p,i) => {
      if (Math.hypot(p.x-boss.x,p.z-boss.z) < 11 && game.build(i,'archer')) game.towers[i]!.disabledT = 60
    })
    game.damage(boss,boss.maxHp*.51,'true',null,0)
    assert.equal(duel.phase,2,id)
    assert.ok(duel.ascendT > 1)
    boss.hp = boss.maxHp*.65
    steps(game,1.7)
    const cast = duel.cast
    assert.ok(cast,id)
    assert.equal(cast.skill,duel.profile.second)
    assert.ok(cast.zones.length > 0 && cast.zones.every(z=>z.r > 0 && Number.isFinite(z.x+z.z)))
    const locked = structuredClone(cast.zones)
    const before = signals(game)
    assert.deepEqual(before.map(ev=>ev.stage),['enter','transform','windup'],id)
    assert.deepEqual(before.at(-1)!.zones,locked)
    steps(game,cast.remaining-.08)
    assert.ok(duel.cast,id)
    steps(game,.2)
    const release = signals(game).find(ev=>ev.stage==='release')
    assert.deepEqual(release?.zones,locked,id)
    game.damage(boss,boss.maxHp*.2,'true',null,0)
    assert.equal(duel.phase,2)
    assert.ok(!signals(game).some(ev=>ev.stage==='transform'))
  }
})

test('the warning area stays put as the hero retreats, and overlapping marks hit at most once', () => {
  const {game,boss,duel} = field('abyssSpawn')
  game.damage(boss,boss.maxHp*.52,'true',null,0)
  const hero = game.hero.unit
  steps(game,1.8)
  const original = structuredClone(duel.cast!.zones)
  const hp = boss.hp
  hero.x = hero.z = -100
  hero.anchorX = hero.anchorZ = -100
  steps(game,3.3)
  assert.deepEqual(signals(game).find(ev=>ev.stage==='release')?.zones, original)
  assert.ok(hero.stunT <= 0)
  // Natural regeneration can heal during the windup, but the missed siphon cannot.
  assert.ok(boss.hp - hp < boss.maxHp*.02)
  const other = field('lanternBrood')
  other.game.damage(other.boss,other.boss.maxHp*.51,'true',null,0)
  steps(other.game,1.8)
  const victim = other.game.hero.unit
  const circle = {x:victim.x,z:victim.z,r:2}
  other.duel.cast!.zones = [circle,circle,circle]
  other.duel.cast!.remaining = STEP
  const before = victim.hp
  other.game.step()
  assert.ok(victim.hp < before && victim.stunT > 0)
  assert.equal(other.game.enemies.filter(o=>o.kind==='spiderling').length,2)
})

test('sustained fire interrupts a windup, a charge lands after its tell, and a revive never produces a death burst', () => {
  const {game,duel,boss} = field('bridgeTroll')
  game.step()
  const threshold = duel.cast!.threshold
  game.damage(boss,threshold*.55,'true',null,0)
  assert.ok(duel.cast)
  game.damage(boss,threshold*.46,'true',null,0)
  assert.ok(!duel.cast)
  steps(game,3)
  assert.deepEqual(signals(game).map(ev=>ev.stage),['enter','windup','interrupt'])
  const hog = field('hogBoss')
  const from = hog.boss.dist
  steps(hog.game,2)
  assert.equal(hog.boss.dist,from)
  const land = hog.duel.cast!.land!
  steps(hog.game,.3)
  assert.ok(hog.boss.dist > from && hog.boss.dist < land)
  steps(hog.game,.5)
  assert.ok(hog.boss.dist >= land)
  assert.deepEqual(signals(hog.game).map(ev=>ev.stage),['enter','windup','release','impact'])

  const phoenix = field('blazePhoenix')
  phoenix.game.step()
  phoenix.game.damage(phoenix.boss,phoenix.boss.maxHp,'true',null,0)
  assert.ok(phoenix.boss.revived && !phoenix.duel.cast)
  assert.deepEqual(signals(phoenix.game).map(ev=>ev.stage),['enter','windup','transform'])
  phoenix.game.damage(phoenix.boss,phoenix.boss.maxHp,'true',null,0)
  assert.deepEqual(signals(phoenix.game).map(ev=>ev.stage),['death'])
  assert.equal(phoenix.game.stats.bossKills,1)
})

test('old roads and windups replay on the correct rules, with the next impact on the same tick', () => {
  for (const duels of [false,true]) {
    const e = new CheckpointEngine(getLevel(4,'normal',false,true,true,duels),1)
    const bot = new Bot(e)
    while (e.time < 500 && !e.enemies.some(o=>o.def.boss===3 && (!duels || o.duel?.cast))) {
      bot.think(STEP)
      e.step()
      e.drainEvents()
    }
    assert.ok(e.enemies.some(o=>o.def.boss===3))
    const saved = JSON.parse(JSON.stringify(saveCheckpoint(e)))
    assert.equal(saved.rules,duels ? 5 : 4)
    const copy = restoreCheckpoint(getLevel(4),saved)
    assert.ok(copy)
    assert.equal(copy.level.duels,duels)
    assert.deepEqual(copy.level.map.paths,e.level.map.paths)
    assert.deepEqual(copy.enemies,e.enemies)
    steps(e,3.6)
    steps(copy,3.6)
    assert.deepEqual(copy.drainEvents(),e.drainEvents())
    assert.deepEqual(copy.enemies,e.enemies)
  }
})
