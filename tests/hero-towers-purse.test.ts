import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { actIndex } from '../src/web/minigames/hero-towers/acts'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { isTiny } from '../src/web/minigames/hero-towers/threat'
import { TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { Difficulty, LevelDef } from '../src/web/minigames/hero-towers/types'
import { planner, seasoned } from '../scripts/hero-towers-planner'

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard', 'expert']
/** The campaign as it was released before every wave paid about the same. */
const released = (n: number, difficulty: Difficulty = 'normal') => getLevel(n, difficulty, false, true, true, true, true, true, true, true, false)
/** Gold a wave brings when everybody in it falls. */
const paysOf = (level: LevelDef) => level.waves.map(w => (w.pay ?? 1) * w.groups.reduce((t, g) => {
  const d = ENEMIES[g.kind]
  return t + (d.boss ? Math.round(d.bounty * level.bountyMul) * g.count : g.count * d.bounty * level.bountyMul / level.crowd * (g.horde ? .1 : 1))
}, 0))
/** What a player can spend before the last wave, on one road. */
const purse = (level: LevelDef) => (level.gold + paysOf(level).slice(0, -1).reduce((a, b) => a + b, 0)) / (1 + .1 * (level.map.lanes - 1))
const archer = TOWERS.archer.levels[0].cost

test('from the first wave on, every wave pays for a tower or an upgrade', () => {
  for (const difficulty of DIFFICULTIES) for (let n = 1; n <= LEVEL_COUNT; n++) {
    const level = getLevel(n, difficulty), pays = paysOf(level), plain = pays.filter((_, i) => !level.waves[i].boss && !level.waves[i].elite)
    assert.ok(Math.min(...pays) > archer * 1.2, `level ${n} ${difficulty}: a wave pays ${Math.round(Math.min(...pays))}`)
    assert.ok(Math.max(...plain) < Math.min(...plain) * 1.03, `level ${n} ${difficulty}: from ${Math.min(...plain)} to ${Math.max(...plain)}`)
    // A chief is worth a little more, and the last one no longer carries half of the treasure into a battle that is over.
    assert.ok(pays.at(-1)! < purse(level) * .3, `level ${n} ${difficulty}: the last wave pays ${Math.round(pays.at(-1)!)}`)
    assert.ok(level.gold >= archer * 4, `level ${n} ${difficulty} starts with ${level.gold}`)
  }
})

test('the purse grows a little on every level, so there is no poor one after a rich one', () => {
  for (const difficulty of DIFFICULTIES) {
    let last = 0
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const now = purse(getLevel(n, difficulty))
      if (last) assert.ok(now > last * .995 && now < last * 1.3, `level ${n} ${difficulty}: ${Math.round(now)} after ${Math.round(last)}`)
      last = now
    }
  }
})

test('by the third chapter there is gold for a tower on every pad and for some of them to grow up', () => {
  const { levels, specs } = TOWERS.archer, grown = levels.slice(1).reduce((t, l) => t + l.cost, 0) + Math.min(...specs.map(s => s.cost))
  for (let n = 9; n <= LEVEL_COUNT; n++) {
    const level = getLevel(n), left = purse(level) * (1 + .1 * (level.map.lanes - 1)) - level.map.pads.length * 110
    assert.ok(left > grown * 1.5, `level ${n}: ${Math.round(left)} for upgrades`)
  }
  // Early on there is clearly more to spend than before, late in the campaign about as much.
  for (let n = 1; n <= LEVEL_COUNT; n++) assert.ok(purse(getLevel(n)) > purse(released(n)) * (n <= 40 ? 1.05 : .97), `level ${n}`)
})

test('no wave of the later campaign is a stroll between two hard ones', () => {
  // A road holds so many men and no more. A wave that was full of rats used to end there, however far it fell short of its neighbours.
  // Only waves of one act are compared: forty trolls of the Colossus Host are as hard to hold as four hundred pikemen.
  const weakest = (level: LevelDef) => {
    const e = new Engine(level), acts = level.acts!
    const health = level.waves.map((w, i) => (w.boss || w.elite ? 0 : w.groups.reduce((t, g) => {
      const d = ENEMIES[g.kind]
      return t + (d.boss ? 0 : g.count * e.healthIn(i, g.kind) * (g.horde ? .4 : 1) * (d.flying || d.ethereal ? 1.6 : 1))
    }, 0)))
    let first = 1, later = 1
    acts.forEach((act, k) => {
      const own = health.slice(act.from, acts[k + 1]?.from), middle = own.filter(hp => hp).sort((a, b) => a - b), half = middle[middle.length >> 1]
      own.forEach((hp, i) => {
        if (!hp) return
        if (act.from + i) later = Math.min(later, hp / half)
        else first = hp / half
      })
    })
    return { first, later }
  }
  const levels = Array.from({ length: LEVEL_COUNT - 20 }, (_, i) => i + 21)
  for (const n of levels) {
    const { first, later } = weakest(getLevel(n))
    assert.ok(later > .55, `level ${n}: a wave of ${later.toFixed(2)} times its neighbours`)
    assert.ok(first > .35, `level ${n}: a battle may begin gently, but not with ${first.toFixed(2)} of what follows`)
  }
  assert.ok(levels.filter(n => weakest(released(n)).later < .46).length >= 5, 'there were some before')
})

test('soldiers take the places of the vermin in waves that are full, and every host still brings its own', () => {
  const men = (level: LevelDef, who: (kind: string) => boolean) => level.waves.flatMap(w => w.groups).reduce((t, g) => t + (!ENEMIES[g.kind].boss && !ENEMIES[g.kind].flying && who(g.kind) ? g.count : 0), 0)
  let traded = 0
  for (let n = 21; n <= LEVEL_COUNT; n++) {
    const now = getLevel(n), old = released(n), share = (level: LevelDef) => men(level, isTiny) / men(level, () => true)
    if (share(now) < share(old) - .05) traded++
    now.waves.forEach((wave, i) => {
      const host = now.acts![actIndex(now.acts!, i)].host
      assert.ok(wave.groups.some(g => g.host === host), `level ${n} wave ${i + 1} without anybody of ${host}`)
      assert.ok(wave.groups.reduce((t, g) => t + g.count, 0) <= 450, `level ${n} wave ${i + 1}`)
    })
  }
  assert.ok(traded >= 12, `${traded} levels`)
})

test('side quests and endless play keep their own purse', () => {
  for (const q of QUESTS) assert.equal(questLevel(q).brisk, undefined, q.id)
  assert.equal(endlessLevel({ seed: 5, biome: 'random', lanes: 2 }).brisk, undefined)
  for (let n = 1; n <= LEVEL_COUNT; n++) assert.equal(getLevel(n).brisk, true)
})

test('battles saved before go on by the old numbers', () => {
  // The fingerprint of all eighty levels as they were released. It must never change: whoever left in the middle of a battle comes back to it.
  const print = (rules: boolean[]) => {
    const h = createHash('sha1')
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const { waves, gold, lives, hpMul, bossHpMul, finalHpMul, bountyMul, crowd, dmgMul } = (getLevel as (n: number, d: Difficulty, ...rules: boolean[]) => LevelDef)(n, 'normal', ...rules)
      h.update(JSON.stringify([waves, gold, lives, hpMul, bossHpMul, finalHpMul, bountyMul, crowd, dmgMul]))
    }
    return h.digest('hex').slice(0, 12)
  }
  assert.equal(print([false, true, true, true, true, true, true, true, false]), '5b9e975d5688')
  assert.equal(print([false, true, true, true, true, true, true, false]), '68e754aef355')
  const e = new CheckpointEngine(released(12), 4, seasoned(12)), bot = planner(e)
  while (e.wave < 4 && e.time < 400) { bot.think(STEP); e.step(); e.events.length = 0 }
  const save = JSON.parse(JSON.stringify(saveCheckpoint(e)))
  assert.equal(save.brisk, undefined)
  assert.ok(isCheckpoint(save))
  // The page asks for today's level. The save brings its own.
  const back = restoreCheckpoint(getLevel(12), save)!
  assert.equal(back.level.brisk, undefined)
  assert.deepEqual([back.gold, back.wave, back.lives, back.enemies.length], [e.gold, e.wave, e.lives, e.enemies.length])
})

test('a new battle remembers its purse, and nobody can slip one into a quest', () => {
  const e = new CheckpointEngine(getLevel(30), 4, seasoned(30)), bot = planner(e)
  while (e.wave < 3 && e.time < 400) { bot.think(STEP); e.step(); e.events.length = 0 }
  const save = JSON.parse(JSON.stringify(saveCheckpoint(e)))
  assert.equal(save.brisk, true)
  assert.ok(isCheckpoint(save))
  const back = restoreCheckpoint(released(30), save)!
  assert.equal(back.level.brisk, true)
  assert.deepEqual([back.gold, back.wave, back.lives, back.enemies.length], [e.gold, e.wave, e.lives, e.enemies.length])
  assert.ok(!isCheckpoint({ ...save, brisk: 1 }))
  assert.ok(!isCheckpoint({ ...save, veterans: undefined }))
  assert.ok(!isCheckpoint({ ...save, rivals: undefined, endless: { seed: 1, biome: 'random', lanes: 1 } }))
})

test('gold lands in the chest as planned: a wave that falls to the last man pays its share', () => {
  const level = getLevel(6), e = new Engine({ ...level, waves: level.waves.map(w => ({ ...w })) }, 1), pays = paysOf(level)
  const before = e.gold
  e.callWave()
  for (let t = 0; t < 60 && (e.wave < 1 || e.enemies.length || t < 25); t += STEP) {
    e.step()
    for (const foe of [...e.enemies]) if (!foe.dead) e.damage(foe, 1e9, 'true', null, 0)
    e.events.length = 0
    if (e.wave > 1) break
  }
  assert.ok(Math.abs(e.gold - before - pays[0]) < pays[0] * .35 + 25, `${e.gold - before} for ${Math.round(pays[0])}`)
})
