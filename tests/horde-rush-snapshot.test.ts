import assert from 'node:assert/strict'
import test from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import { endless, storyDef, type EndlessOptions } from '../games/horde-rush/campaign'
import { capture, restore } from '../games/horde-rush/snapshot'
import { Autopilot } from '../src/web/minigames/horde-rush/autopilot'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine'
import { siteFor } from '../src/web/minigames/horde-rush/lessons'
import { levelDef } from '../src/web/minigames/horde-rush/levels'
import { towerStats } from '../src/web/minigames/horde-rush/tech'
import { UNITS } from '../src/web/minigames/horde-rush/units'

function step(b: Battle, p: Autopilot, ticks: number) {
  for (let i = 0; i < ticks; i++) { p.step(DT); b.step(); b.fx.length = 0 }
}

// Compare every byte of the simulation, including cached routes, queued attacks and RNG.
function compare(b: Battle, p: Autopilot, copy: ReturnType<typeof restore>, ticks: number) {
  step(b, p, ticks)
  step(copy.battle, copy.pilot, ticks)
  assert.ok(isDeepStrictEqual(capture(b, p), capture(copy.battle, copy.pilot)), 'simulation diverged at ' + b.clock + ' seconds')
}

test('Endless snapshot preserves overlapping waves, a wounded chief, a live projectile and its damage attribution', () => {
  const options: EndlessOptions = { seed: 4321, difficulty: 'hard', gates: 2 }
  const b = new Battle(endless(options)), p = new Autopilot(b)
  p.lead('all')
  b.start()
  // Two waves on top of each other, as happens when the first one holds out until the next is due.
  b.wave = 18
  b.nextIn = 0
  step(b, p, 1)
  b.nextIn = 0
  for (let t = 0; !b.bosses.length && t < 300; t++) step(b, p, 1)
  const [boss] = b.bosses
  assert.equal(boss.wave, 20)
  assert.equal(b.cleared, 18)
  assert.ok(b.queue.some(g => g.wave === 18) && b.queue.some(g => g.wave === 19))
  const c = b.crowd, i = boss.i, x = c.x[i], z = c.z[i]
  c.hp[i] = boss.max * .33
  c.burnSource[i] = 'flame'
  c.burnD[i] = 1
  c.burnT[i] = 8
  b.pools.push({ kind: 'fire', source: 'mines', x, z, r: 4, left: 3, total: 5, dps: 5, type: 'fire', slow: 0, slowT: 0, tick: 0 })
  b.shots.push({ k: 'shell', x0: x + 5, y0: 2, z0: z - 3, x1: x, y1: 1, z1: z, t: .99, dur: 1, arc: 2,
    target: i, gen: c.gen[i], dmg: 25, type: 'blast', s: towerStats('cannon', 5, 1, [2, 2], b.studies), shards: 3, impact: true })
  const pending = capture(b, p)
  const restored = restore(endless(options), structuredClone(pending))
  assert.deepEqual(restored.battle.bosses, b.bosses)
  assert.equal(restored.battle.crowd.def[i], UNITS[boss.kind])
  assert.equal(restored.battle.shots[0].s?.level, 5)
  assert.equal(restored.pilot.mode, 'all')
  compare(b, p, restored, 0)
  compare(b, p, restored, 1)
  assert.ok(b.bosses[0].hp < pending.state.crowd.hp[i])
  assert.equal(pending.state.shots[0].t, .99)
  compare(b, p, restored, 115)
})

test('Campaign snapshot keeps an active research queue, training troops and partial autopilot in sync', () => {
  const b = new Battle(storyDef(17)), p = new Autopilot(b)
  b.gold = 8000
  const at = siteFor(b, 'workshop')!
  const lab = b.build('workshop', at.x, at.z)!
  const camp = siteFor(b, 'barracks')!
  assert.ok(b.build('barracks', camp.x, camp.z))
  step(b, p, 80)
  assert.ok(b.study(lab.id, 'weapon'))
  assert.ok(b.study(lab.id, 'armour'))
  assert.ok(b.study(lab.id, 'shot'))
  b.start()
  p.lead('hero')
  b.callWave()
  step(b, p, 120)
  assert.ok(b.tally.trained > 0)
  assert.ok(lab.study && lab.study.left < lab.study.total)
  const restored = restore(storyDef(17), capture(b, p))
  assert.equal(restored.pilot.mode, 'hero')
  assert.deepEqual(restored.battle.byId(lab.id)?.next, ['armour', 'shot'])
  compare(b, p, restored, 450)
  assert.equal(b.studies.weapon, 1)
  assert.equal(lab.study?.id, 'armour')
})

test('A battle saved before the horn drew breath and the troops learnt tactics goes on under the new rules', () => {
  const def = storyDef(12), b = new Battle(def), p = new Autopilot(b)
  p.lead('all')
  b.start()
  step(b, p, 2400)
  b.core.hp = b.core.max * .6
  const old = structuredClone(capture(b, p)) as unknown as { rules: number; state: Record<string, never>; pilot: Record<string, never> }
  old.rules = 1
  for (const k of ['purses', 'wait', 'focus', 'drums', 'closest', 'covered', 'games', 'ripe', 'lore', 'priced', 'harm', 'sides', 'raided']) { assert.ok(k in old.state, k); delete old.state[k] }
  delete (old.state.map as { trails?: unknown }).trails
  for (const k of ['rifts', 'guarded', 'flanked', 'behind', 'sprung', 'commands', 'raids']) { assert.ok(k in old.state.tally, k); delete old.state.tally[k] }
  delete (old.state.core as { cracks?: number }).cracks
  for (const q of (old.state.squads as { list: Record<string, unknown>[] }).list) for (const k of ['rest', 'tie', 'wing', 'lurks', 'raider', 'levy', 'fray', 'pin', 'dazed', 'foeId', 'foeSide', 'foeT']) { assert.ok(k in q, k); delete q[k] }
  for (const o of old.state.buildings as { stance?: unknown; flag?: unknown }[]) { delete o.stance; delete o.flag }
  for (const k of ['slack', 'saving', 'harried', 'turns', 'drawn', 'callT']) { assert.ok(k in old.pilot, k); delete old.pilot[k] }
  const { battle, pilot } = restore(def, old as never)
  assert.deepEqual([battle.core.cracks, battle.horn >= 0, battle.readiness('focus'), battle.tally.commands], [1, true, 1, 0])
  step(battle, pilot, 2400)
  assert.ok(battle.clock > b.clock + 79 && battle.tally.commands > 0)
  assert.ok(isDeepStrictEqual(Object.keys(capture(battle, pilot).state).sort(), Object.keys(capture(b, p).state).sort()))
})

test('A battle saved before the command tent goes on, and its troops on hold move behind their towers', () => {
  const def = levelDef(27), b = new Battle(def), p = new Autopilot(b)
  p.lead('all')
  b.start()
  step(b, p, 9000)
  const camps = b.buildings.filter(o => o.camp && o.stance === 'hold' && o.post)
  assert.ok(camps.length, 'somebody holds')
  const old = structuredClone(capture(b, p)) as unknown as { rules: number; state: Record<string, never>; pilot: Record<string, never> }
  old.rules = 2
  for (const k of ['aces', 'morale', 'drill', 'golden', 'pits']) { assert.ok(k in old.state, k); delete old.state[k] }
  for (const k of ['feats', 'aceFalls']) { assert.ok(k in old.state.tally, k); delete old.state.tally[k] }
  for (const o of old.state.buildings as { post?: { pass?: unknown } }[]) if (o.post) delete o.post.pass
  for (const k of ['horn', 'blown', 'log', 'tents', 'nextCall']) { assert.ok(k in old.pilot, k); delete old.pilot[k] }
  const { battle, pilot } = restore(def, old as never)
  assert.deepEqual(battle.aces.map(a => a.hired), [false, false, false, false])
  step(battle, pilot, 1800)
  assert.ok(battle.buildings.some(o => o.camp && o.stance === 'hold' && o.post?.pass), 'the tower that is held has a point the horde must pass')
  assert.ok(isDeepStrictEqual(Object.keys(capture(battle, pilot).state).sort(), Object.keys(capture(b, p).state).sort()))
})

test('A pre-wave save can be restored, but incompatible, corrupted and terminal state cannot', () => {
  const def = storyDef(1), b = new Battle(def), p = new Autopilot(b)
  const saved = capture(b, p)
  assert.equal(restore(def, structuredClone(saved)).battle.phase, 'ready')
  assert.throws(() => restore(storyDef(2), saved))
  assert.throws(() => restore(def, { ...saved, rules: -1 }))
  assert.throws(() => restore(def, { ...saved, state: { ...saved.state, phase: 'won' } }))
  assert.throws(() => restore(def, { ...saved, state: { ...saved.state, clock: NaN } }))
  assert.equal(saved.state.phase, 'ready')
})
