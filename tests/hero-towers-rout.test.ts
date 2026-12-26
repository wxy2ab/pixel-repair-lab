import assert from 'node:assert/strict'
import test from 'node:test'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP, type Enemy, type GameEvent } from '../src/web/minigames/hero-towers/engine'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { RIVALS, type RivalKind } from '../src/web/minigames/hero-towers/rivals'
import { dispatch, riposte, SCOUTING, slips, wingspan } from '../src/web/minigames/hero-towers/rivalWaves'
import { fleeing, outOfSight, ROUT } from '../src/web/minigames/hero-towers/rout'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'
import type { LevelDef, TowerKind } from '../src/web/minigames/hero-towers/types'

type Inside = { queue: unknown[]; damage(e: Enemy, dmg: number, type: 'true', tower: null, pierce: number): void; leak(e: Enemy): void }
const inside = (e: Engine) => e as unknown as Inside
/** The campaign as it was released before. */
const released = (n: number) => getLevel(n, 'normal', false, true, true, true, true, true, true, true, false)
const slay = (e: Engine, foe: Enemy) => { while (!foe.dead) inside(e).damage(foe, 1e9, 'true', null, 0) }
const alive = (e: Engine) => e.enemies.filter(foe => !foe.dead)

/** The last wave of a level, everybody on the road, and as many ordinary men left as asked for. */
function lastWave(level: LevelDef, left = 12, make: (level: LevelDef) => Engine = l => new Engine(l, 3)) {
  const waves = level.waves.slice(-1).map(w => ({ ...w, groups: w.groups.map(g => ({ ...g })) }))
  const e = make({ ...level, waves, acts: undefined, events: [], cameos: [], gold: 5000 } as LevelDef)
  e.callWave()
  for (let i = 0; i < 90 / STEP && (inside(e).queue.length || i < 30); i++) { e.lives = 20; e.step() }
  const men = alive(e).filter(foe => !foe.def.boss)
  for (const foe of men.slice(left)) slay(e, foe)
  e.events.length = 0
  return e
}
/** Goes on until the battle is over, or for so many seconds. */
function finish(e: Engine, secs: number) {
  const seen: (GameEvent & { at: number })[] = [], from = e.time
  while (e.phase === 'play' && e.time - from < secs) {
    e.step()
    for (const ev of e.events.splice(0)) seen.push({ ...ev, at: e.time - from })
  }
  return { seen, secs: e.time - from }
}

test('with their last boss down and nobody else on the way, those left run for it and the battle is over', () => {
  for (const n of [5, 11, 24, 47]) {
    const e = lastWave(getLevel(n)), men = alive(e).filter(foe => !foe.def.boss), at = new Map(men.map(foe => [foe.id, foe.dist])), kills = e.stats.kills, gold = e.gold
    assert.ok(men.length >= 3, `level ${n}: ${men.length} left`)
    for (const foe of alive(e)) if (foe.def.boss) slay(e, foe)
    const before = e.lives, { seen, secs } = finish(e, 20), rout = seen.find(ev => ev.t === 'rout')
    assert.equal(e.phase, 'won', `level ${n}`)
    assert.ok(rout && rout.count >= men.length && rout.at < .2, `level ${n}`)
    assert.ok(secs < ROUT.secs + 2, `level ${n}: ${secs.toFixed(1)} s`)
    assert.equal(e.lives, before, `level ${n}: nobody slips through on the run`)
    // They count as beaten, and nobody is cheated of the gold.
    assert.ok(e.stats.kills - kills > men.length && e.gold > gold, `level ${n}`)
    assert.ok(seen.filter(ev => ev.t === 'scatter').length > 0 && at.size === men.length)
  }
})

test('they turn round, soldiers let them go, and not all of them vanish at once', () => {
  const e = lastWave(getLevel(11), 40)
  for (let i = 0; i < 8 / STEP; i++) { e.lives = 20; e.step(); e.events.length = 0 }
  const men = alive(e).filter(foe => !foe.def.boss && foe.dist > 8), guard = e.units[0]
  assert.ok(men.length > 5, `${men.length} are well on their way`)
  for (const foe of men.slice(0, 2)) { foe.blockUnit = guard.id; guard.engaged.push(foe.id) }
  for (const foe of alive(e)) if (foe.def.boss) slay(e, foe)
  const from = men.map(foe => foe.dist)
  for (let i = 0; i < 1 / STEP; i++) { e.step(); e.events.length = 0 }
  const running = men.filter(foe => !foe.dead)
  assert.ok(running.length > 0)
  for (const foe of running) {
    assert.ok(foe.dist < from[men.indexOf(foe)] - 1, `${foe.kind} runs`)
    assert.equal(foe.blockUnit, -1)
    assert.ok(foe.moving)
  }
  assert.ok(!guard.engaged.some(id => running.some(foe => foe.id === id)), 'nobody is caught by the coat-tails')
  assert.ok(new Set(Array.from({ length: 7 }, (_, id) => outOfSight(id))).size === 7)
  assert.ok(fleeing(.6) >= 2 && fleeing(3) > 3, 'even a troll runs')
})

test('as long as somebody leads them or more men are coming, they stand and fight', () => {
  // Another boss is alive.
  const two = lastWave(getLevel(24)), [boss] = alive(two).filter(foe => foe.def.boss)
  const second = (two as unknown as { spawnEnemy(kind: string, path: number, dist: number, lateral: number): Enemy }).spawnEnemy(boss.kind, 0, 1, 0)
  slay(two, boss)
  assert.ok(!finish(two, 1).seen.some(ev => ev.t === 'rout') && !second.dead)
  slay(two, second)
  assert.ok(finish(two, 1).seen.some(ev => ev.t === 'rout'))
  // The boss gets through: they have won the gate, and nobody runs.
  const lost = lastWave(getLevel(24)), [winner] = alive(lost).filter(foe => foe.def.boss)
  lost.lives = 100
  inside(lost).leak(winner)
  assert.ok(!finish(lost, 2).seen.some(ev => ev.t === 'rout'))
  // A boss in the middle of the battle is not the last one.
  const level = getLevel(24), early = level.waves.findIndex(w => w.groups.some(g => ENEMIES[g.kind].boss))
  assert.ok(early >= 0 && early < level.waves.length - 1)
  const mid = new Engine({ ...level, waves: level.waves.slice(early, early + 2), acts: undefined, events: [], cameos: [] } as LevelDef, 3)
  mid.callWave()
  for (let i = 0; i < 60 / STEP && inside(mid).queue.length; i++) { mid.lives = 20; mid.step() }
  for (const foe of alive(mid)) if (foe.def.boss) slay(mid, foe)
  assert.ok(!finish(mid, 2).seen.some(ev => ev.t === 'rout'))
})

test('battles saved before end as they used to, and one that is saved during the rout goes on in it', () => {
  const old = lastWave(released(11))
  for (const foe of alive(old)) if (foe.def.boss) slay(old, foe)
  const { seen } = finish(old, 3)
  assert.ok(!seen.some(ev => ev.t === 'rout' || ev.t === 'scatter') && old.phase === 'play')
  // Played by hand up to the rout, saved in the middle of it. Sometimes the boss is the last to fall and nobody is left to run.
  const level = getLevel(1), pads = level.map.pads.map((_, i) => i)
  const played = (seed: number) => {
    const e = new CheckpointEngine(level, seed, { hero: { id: 'knight', xp: 60000 } })
    while (e.phase !== 'won' && e.phase !== 'lost' && e.time < 600) {
      const free = pads.find(i => !e.towers[i] && e.padState[i] === 'open')
      if (free !== undefined && e.gold >= e.buildCost('archer')) e.build(free, 'archer')
      if (e.phase === 'prep' || (e.canCallWave() && !e.enemies.length)) e.callWave()
      e.step()
      if (e.drainEvents().some(ev => ev.t === 'rout')) return e
    }
    return null
  }
  let e: CheckpointEngine | null = null
  for (let seed = 1; seed <= 20 && !e; seed++) e = played(seed)
  assert.ok(e, 'somebody was left to run in one of twenty battles')
  for (let i = 0; i < 10; i++) { e.step(); e.events.length = 0 }
  assert.ok(e.phase === 'play' && e.enemies.length > 0)
  const save = JSON.parse(JSON.stringify(saveCheckpoint(e)))
  assert.ok(isCheckpoint(save))
  const back = restoreCheckpoint(level, save)!
  assert.deepEqual(back.enemies.map(foe => [foe.id, foe.dist]), e.enemies.map(foe => [foe.id, foe.dist]))
  assert.equal(finish(back, 20).secs, finish(e, 20).secs)
})

test('the first wing of the strategist wounds a castle and does not take it', () => {
  const cost = (kind: RivalKind, lives: number, before: number) => wingspan(kind, lives, before) * ENEMIES[kind].lives
  for (const [kind, share] of [['ironwing', SCOUTING.talons], ['sapper', SCOUTING.picks]] as [RivalKind, number[]][]) {
    assert.equal(cost(kind, 20, 0), 20 * share[0])
    assert.equal(cost(kind, 20, 1), 20 * share[1])
    assert.equal(cost(kind, 20, 7), cost(kind, 20, 1))
    assert.ok(cost(kind, 20, 0) <= 10 && wingspan(kind, 5, 0) >= 3)
  }
  // Whatever his plan says, no more than that many are sent, and he says how many.
  const heads = (groups: { kind: string; count: number }[], kind: string) => groups.reduce((t, g) => t + (g.kind === kind ? g.count : 0), 0)
  let held = 0
  for (const n of [30, 46, 58, 69, 80]) for (const wave of getLevel(n).waves.slice(4)) {
    if (wave.boss || wave.elite) continue
    for (const kind of ['ironwing', 'spellmoth', 'sapper'] as RivalKind[]) {
      const plan = riposte(1, 'normal', kind, 9), free = { ...wave, groups: wave.groups.map(g => ({ ...g })) }, few = { ...wave, groups: wave.groups.map(g => ({ ...g })) }
      const all = dispatch(free, kind, plan), some = dispatch(few, kind, { ...plan, most: wingspan(kind, 20, 0) })
      assert.ok(some <= wingspan(kind, 20, 0) && some <= all, `level ${n}: ${some} of ${all} ${kind}`)
      assert.equal(heads(few.groups, kind) - heads(wave.groups, kind), some)
      if (some < all) held++
    }
  }
  assert.ok(held > 40, `${held} wings were too large`)
  assert.deepEqual((Object.keys(RIVALS) as RivalKind[]).filter(slips).sort(), ['ironwing', 'kite', 'sapper', 'spellmoth'], 'whom no soldier can hold')
})

test('in a battle he counts those orders, and only in new battles', () => {
  const orders = (level: LevelDef, tower: TowerKind) => {
    const e = new Engine({ ...level, gold: 1e6, towers: TOWER_ORDER, events: [], cameos: [] }, 3), sent: number[] = []
    const pads = e.level.map.pads.map((_, i) => i).filter(i => e.padState[i] === 'open' && !e.towers[i])
    for (const pad of pads.slice(0, 4)) assert.ok(e.build(pad, tower))
    while (e.wave < e.waveCount && sent.length < 3) {
      e.callWave()
      for (const ev of e.events.splice(0)) if (ev.t === 'scout' && ev.rival && slips(ev.rival)) sent.push(ev.count!)
      for (const foe of e.enemies) foe.dead = true
      e.enemies.length = 0
      inside(e).queue.length = 0
      for (let i = 0; i < 6; i++) e.step()
    }
    return sent
  }
  // Nothing but bolts brings hawks with iron feathers sooner or later, and nothing but bombs brings sappers.
  for (const [tower, rival] of [['ballista', 'ironwing'], ['bomb', 'sapper']] as [TowerKind, RivalKind][]) {
    let most = 0
    for (const n of [58, 64, 69, 74, LEVEL_COUNT]) {
      const now = orders(getLevel(n), tower), { lives } = getLevel(n)
      assert.ok(now.length > 0, `level ${n}: he found a way past the soldiers`)
      now.forEach((count, i) => assert.ok(count <= wingspan(rival, lives, i), `level ${n}, order ${i + 1}: ${count}`))
      most = Math.max(most, ...orders(released(n), tower).slice(0, 1))
    }
    assert.ok(most > wingspan(rival, 20, 0), `before, the first order against ${tower} could be larger`)
  }
})
