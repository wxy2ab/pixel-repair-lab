import assert from 'node:assert/strict'
import test from 'node:test'
import { ACT_START, actIndex, actsOf, CROWD, GRIT, LATE_START, REFIT, TRUCE_WAIT, truceOf, type Act } from '../src/web/minigames/hero-towers/acts'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, projectOnPath, STEP, type Enemy, type Tower } from '../src/web/minigames/hero-towers/engine'
import { Hands } from '../src/web/minigames/hero-towers/hands'
import { drillOf, FITTED, HOST_ORDER, HOSTS, LEADER, standing, STRIKES, TRAITS, type HostKind } from '../src/web/minigames/hero-towers/hosts'
import { DIFFICULTIES, DIFFICULTY_ORDER, getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel } from '../src/web/minigames/hero-towers/quests'
import { goodAgainst } from '../src/web/minigames/hero-towers/RivalPanels'
import { isRival, RIVAL_FILES, RIVAL_UNLOCK } from '../src/web/minigames/hero-towers/rivals'
import { TECH_MAX, techRefund } from '../src/web/minigames/hero-towers/tech'
import { squadThreat } from '../src/web/minigames/hero-towers/threat'
import { TOWER_ORDER, TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { Difficulty, LevelDef, TowerKind } from '../src/web/minigames/hero-towers/types'
import { WAR_ORDERS } from '../src/web/minigames/hero-towers/warOrders'
import { planner, seasoned } from '../scripts/hero-towers-planner'

const levels = Array.from({ length: LEVEL_COUNT - ACT_START + 1 }, (_, i) => ACT_START + i)
/** The campaign as it was released, before its battles had acts. */
const released = (n: number, difficulty: Difficulty = 'normal') => getLevel(n, difficulty, false, true, true, true, true, true, true, false)
const run = (e: Engine, seconds: number, each?: () => void) => { for (let i = 0; i < Math.ceil(seconds / STEP); i++) { e.step(); each?.() } }
const near = (a: number, b: number, why: string, by = .02) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${why}: ${a} is not ${b}`)

/** A battle in acts with an empty road: every wave is one goblin far down the line. The hero stays home. */
function field(n: number, tune: Partial<LevelDef> = {}) {
  const base = getLevel(n), waves = base.waves.map(w => ({ host: w.host, groups: [{ kind: 'grunt', count: 1, gap: 1, delay: .1, path: 0 }] }))
  const e = new Engine({ ...base, waves, events: [], cameos: [], airdrops: false, towers: TOWER_ORDER, gold: 1e6, ...tune }, 5)
  e.hero.unit.dead = true
  e.hero.respawnT = 1e9
  e.lives = 1e9
  return e
}
const openPad = (e: Engine) => e.level.map.pads.findIndex((_, i) => e.padState[i] === 'open' && !e.towers[i])
function put(e: Engine, kind: TowerKind): Tower {
  const pad = openPad(e)
  assert.ok(e.build(pad, kind), 'build ' + kind)
  return e.towers[pad]!
}
/** Plays on until the guard changes before act `at`. */
function toTruce(e: Engine, at: number) {
  for (let t = 0; t < 1200 && e.truce?.act !== at; t += STEP) {
    if (e.canCallWave() && e.level.acts![at].from !== e.wave) e.callWave()
    for (const foe of e.enemies) foe.hp = Math.min(foe.hp, .01), e.damage(foe, 1e9, 'true', null, 0, true)
    e.step()
  }
  assert.equal(e.truce?.act, at, 'the guard changes')
}
const blunts = (host: HostKind) => TOWER_ORDER.filter(kind => standing(host, kind) === 'blunt')
const answers = (host: HostKind) => TOWER_ORDER.filter(kind => standing(host, kind) === 'answer')

test('ten hosts come in five pairs of opposites, and every tower is good against one of a pair', () => {
  assert.equal(HOST_ORDER.length, 10)
  for (const [kind, traits] of Object.entries(STRIKES)) {
    for (const pair of [['steel', 'magic'], ['heavy', 'light'], ['single', 'area'], ['near', 'far']] as const)
      assert.equal(traits!.filter(t => (pair as readonly string[]).includes(t)).length, 1, `${kind} strikes in one of two ways: ${pair}`)
  }
  assert.deepEqual(Object.keys(STRIKES).sort(), [...TOWER_ORDER].sort())
  for (const host of HOST_ORDER) {
    const other = HOST_ORDER.find(o => o !== host && !!HOSTS[o].sky === !!HOSTS[host].sky && HOSTS[o].against === TRAITS[HOSTS[host].against].other)!
    assert.ok(other, host + ' has an opposite')
    for (const kind of TOWER_ORDER) {
      if (HOSTS[host].sky && TOWERS[kind].targets === 'ground') { assert.equal(standing(host, kind), 'blunt', `${kind} cannot reach ${host}`); continue }
      assert.notEqual(standing(host, kind), standing(other, kind), `${kind} is good against either ${host} or ${other}`)
    }
    assert.ok(blunts(host).length >= 5 && answers(host).length >= 5, `${host}: ${blunts(host).length} blunted, ${answers(host).length} answers`)
  }
  for (const kind of ['sentinel', 'watchtower'] as TowerKind[]) for (const host of HOST_ORDER) assert.equal(standing(host, kind), 'plain', 'towers of the place know no host')
})

test('every battle from level 21 on has acts, and no kind of tower is good for all of one from level 29 on', () => {
  assert.equal(getLevel(ACT_START - 1).acts, undefined)
  for (const n of levels) {
    const def = getLevel(n), acts = def.acts!
    assert.ok(acts.length >= 2 && acts.length <= 4, `level ${n} has ${acts.length} acts`)
    assert.equal(GRIT[n].length, acts.length, `level ${n} has a strength for every act`)
    assert.equal(new Set(acts.map(a => a.host)).size, acts.length, `level ${n} meets every host once`)
    assert.equal(acts[0].from, 0)
    assert.equal(acts.at(-1)!.to, def.waves.length - 1)
    acts.forEach((act, i) => {
      if (i) assert.equal(act.from, acts[i - 1].to + 1, `level ${n}: act ${i + 1} follows the one before`)
      assert.ok(HOSTS[act.host].rivals.includes(act.rival) && RIVAL_UNLOCK[act.rival] <= n, `level ${n}: ${act.rival} belongs to ${act.host}`)
      if (i < acts.length - 1) assert.ok(def.waves[act.to].boss, `level ${n}: act ${i + 1} ends with a boss`)
    })
    def.waves.forEach((w, i) => assert.equal(w.host, acts[actIndex(acts, i)].host))
    if (n < 29) continue
    for (const kind of TOWER_ORDER) {
      const how = acts.map(a => standing(a.host, kind))
      assert.ok(how.includes('blunt'), `level ${n}: ${kind} would do for the whole battle`)
      assert.ok(how.includes('answer'), `level ${n}: ${kind} is never of use`)
    }
  }
})

test('most of every wave marches under the banner of its act, and nobody asks for yet another tower', () => {
  const thin: string[] = []
  for (const n of levels) {
    const { waves, acts } = getLevel(n), tough = waves.map(w => w.vigor!).sort((a, b) => a - b)[Math.floor(waves.length / 2)]
    waves.forEach((wave, i) => {
      const act = acts![actIndex(acts!, i)], host = HOSTS[act.host], troops = wave.groups.filter(g => !ENEMIES[g.kind].boss)
      const all = troops.reduce((t, g) => t + squadThreat(g), 0), under = troops.filter(g => g.host).reduce((t, g) => t + squadThreat(g), 0)
      for (const g of troops) assert.ok(!g.host || g.host === act.host, `level ${n} wave ${i + 1}: ${g.kind} follows ${g.host}`)
      if (i > act.from && under / all <= (host.sky ? .3 : wave.boss ? .28 : .36)) thin.push(`level ${n} wave ${i + 1}: ${Math.round(under / all * 100)}% under the banner`)
      for (const g of troops) if (isRival(g.kind)) assert.ok(act.rival === g.kind || g.kind === 'swordsaint', `level ${n} wave ${i + 1} brings ${g.kind}`)
      const heads = wave.groups.reduce((t, g) => t + g.count, 0)
      assert.ok(heads <= 430, `level ${n} wave ${i + 1} has ${heads} heads`)
      assert.ok(wave.vigor! <= tough * 2, `level ${n} wave ${i + 1}: every man is ${(wave.vigor! / tough).toFixed(1)} times as tough as elsewhere`)
      assert.ok(wave.pay! > 0)
    })
  }
  // Newcomers do not multiply. Where a wave is made many times as large, plain men now and then make up more of it.
  assert.ok(thin.length <= 6, thin.join(', '))
})

test('there is more gold from level to level, and a tenth more for every further road that has to be held', () => {
  let before = 0
  for (const n of levels) {
    const { gold, acts, map } = getLevel(n), each = gold / { 2: .38, 3: .34, 4: .3 }[acts!.length as 2 | 3 | 4] / (1 + .1 * (map.lanes - 1))
    assert.ok(each > before * .999, `level ${n}: ${Math.round(each)} after ${Math.round(before)}`)
    before = each
  }
})

test('the harder the difficulty, the more health marches in, and the shorter the change of guard', () => {
  for (const n of [21, 28, 36, 50, 57, 66, 80]) {
    const total = (d: Difficulty) => { const e = new Engine(getLevel(n, d), 1); return e.level.waves.reduce((t, w, i) => t + w.groups.reduce((s, g) => s + g.count * e.healthIn(i, g.kind) * (g.horde ? .4 : 1), 0), 0) }
    const health = DIFFICULTY_ORDER.map(total), truce = DIFFICULTY_ORDER.map(d => truceOf(n, d).t)
    for (let i = 1; i < 4; i++) {
      assert.ok(health[i] > health[i - 1], `level ${n}: ${DIFFICULTY_ORDER[i]} sends more than ${DIFFICULTY_ORDER[i - 1]}: ${health.map(Math.round)}`)
      assert.ok(truce[i] < truce[i - 1], `level ${n}: ${truce}`)
      assert.ok(drillOf(n, DIFFICULTY_ORDER[i]).blunt < drillOf(n, DIFFICULTY_ORDER[i - 1]).blunt)
    }
  }
  // In the middle there is time to think, late in the campaign there is not.
  assert.ok(truceOf(LATE_START - 1, 'normal').waits && !truceOf(LATE_START, 'normal').waits)
  assert.ok(truceOf(LATE_START, 'normal').t < truceOf(LATE_START - 1, 'normal').t / 2)
})

/** What a blow of 100 takes from a soldier under this banner, on average over many. Goblins wear nothing, so nothing else gets in the way. */
function bite(e: Engine, t: Tower, host: HostKind | undefined, foe = 'grunt', blows = 600) {
  let sum = 0
  for (let i = 0; i < blows; i++) {
    const enemy = e.spawnEnemy(foe, 0, 5, 0, false, host)
    enemy.hp = enemy.maxHp = 1e6
    sum += e.damage(enemy, 100, t.stats.type, t, 0)
    enemy.dead = true
  }
  return sum / blows
}
test('a drill takes most of what it is good against, and the gap in it lets more through', () => {
  const e = field(60), { blunt, answer } = drillOf(60, 'normal')
  e.callWave()
  const { host } = e.level.acts![0], weak = put(e, blunts(host)[0]), strong = put(e, answers(host)[0])
  near(bite(e, weak, host) / 100, blunt, 'a blunted tower', .06)
  near(bite(e, strong, host) / 100, answer, 'one that finds the gap')
  // Most blows go to waste altogether, so a shell that kills a rat ten times over is no way around the drill. A burn fades evenly.
  const foe = e.spawnEnemy('grunt', 0, 5, 0, false, host)
  foe.hp = foe.maxHp = 1e9
  const blow = () => e.damage(foe, 100, weak.stats.type, weak, 0), burn = () => e.damage(foe, 100, weak.stats.type, weak, 0, false, false, undefined, true)
  const seen = new Set(Array.from({ length: 200 }, blow))
  assert.deepEqual([...seen].sort((a, b) => a - b), [0, 100])
  near(burn(), 100 * blunt, 'a burn')
  // Thick plate and the drill are one obstacle, not two: whoever hardly scratches a knight does no worse against a drilled one.
  const knight = e.spawnEnemy('knight', 0, 5, 0, false, host), armor = 1 - ENEMIES.knight.armor
  knight.hp = knight.maxHp = 1e9
  let sum = 0
  for (let i = 0; i < 3000; i++) sum += e.damage(knight, 100, 'physical', { ...weak, kind: 'archer' } as Tower, 0)
  if (standing(host, 'archer') === 'blunt') near(sum / 3000 / 100, HOSTS[host].way === 'hide' ? Math.min(armor, blunt) : armor * blunt, 'an arrow on a knight', .05)
  // Every host keeps to it, the dodging ones by missing more often.
  for (const kind of HOST_ORDER) {
    const flyer = HOSTS[kind].sky ? 'bat' : 'grunt'
    for (const tower of TOWER_ORDER) {
      if (HOSTS[kind].sky && TOWERS[tower].targets === 'ground') continue
      const t = { ...strong, kind: tower, stats: { ...strong.stats, type: 'true' } } as Tower, share = bite(e, t, kind, flyer, 300) / 100
      if (standing(kind, tower) === 'blunt') near(share, blunt, `${tower} against ${kind}`, .1)
      else near(share, answer, `${tower} against ${kind}`)
    }
  }
  // A leader is too big to hide behind it altogether.
  const boss = e.spawnEnemy('goblinChief' in ENEMIES ? 'goblinChief' : Object.values(ENEMIES).find(d => d.boss === 1)!.id, 0, 5, 0, false, host)
  boss.hp = boss.maxHp = 1e6
  const free = e.spawnEnemy(boss.kind, 0, 5, 0)
  free.hp = free.maxHp = 1e6
  near(e.damage(boss, 100, strong.stats.type, strong, 0) / e.damage(free, 100, strong.stats.type, strong, 0), 1 + (answer - 1) * LEADER, 'a leader')
})

test('the guard changes between two acts: the clock waits for the road in the middle of the campaign and not late in it', () => {
  for (const n of [40, 60]) {
    const e = field(n), acts = e.level.acts!, { t, waits } = truceOf(n, 'normal')
    toTruce(e, 1)
    assert.ok(e.events.some(ev => ev.t === 'truce' && ev.act === 1 && ev.host === acts[1].host), 'the change is announced')
    assert.equal(e.act(), 1, 'the towers serve the next act now')
    e.enemies.length = 0
    const late = e.spawnEnemy('grunt', 0, 1)
    late.stunT = 1e9
    late.hp = 1e9
    e.nextWaveT = t
    if (e.truce) e.truce.wait = waits ? TRUCE_WAIT : 0
    run(e, 5)
    if (waits) assert.equal(e.nextWaveT, t, 'the clock stands still while somebody is on the road')
    else near(e.nextWaveT, t - 5, 'the clock runs')
    late.dead = true
    const wave = e.wave
    run(e, t + 1)
    assert.equal(e.wave, wave + 1, 'the next act begins')
    assert.equal(e.truce, null)
    assert.equal(e.act(), 1)
  }
})
test('stragglers cannot hold up the change of guard forever, and calling the wave ends it', () => {
  const e = field(40)
  toTruce(e, 1)
  const late = e.spawnEnemy('grunt', 0, 1)
  late.stunT = 1e9
  late.hp = 1e9
  run(e, TRUCE_WAIT + truceOf(40, 'normal').t + 2)
  assert.equal(e.truce, null)
  toTruce(e, 2)
  const gold = e.gold
  assert.ok(e.callWave())
  assert.ok(e.gold > gold, 'an early call still pays')
  assert.equal(e.truce, null)
})

test('a refit keeps the worth of a tower, and the workshop raises it to all of it', () => {
  for (const rank of [0, 2, TECH_MAX]) {
    const e = new Engine({ ...getLevel(40), gold: 1e6 }, 3, { tech: { salvage: rank } }), t = put(e, 'ballista')
    assert.equal(e.sellValue(t), t.paid, 'before the first wave everything can be taken back')
    e.callWave()
    for (let i = 0; i < 3; i++) assert.ok(e.upgrade(t.id))
    const worth = e.sellValue(t), before = e.gold, plan = e.refitPlan(t, 'mage')!
    near(worth / t.paid, techRefund({ salvage: rank }), 'worth', .01)
    assert.equal(plan.fee, t.paid - worth)
    assert.ok(e.refit(t.id, 'mage'))
    const next = e.towers[t.pad]!
    assert.equal(next.kind, 'mage')
    assert.equal(next.level, plan.level)
    assert.ok(next.level >= 3, 'it comes back about as tall')
    assert.equal(e.gold, before + plan.back - plan.short)
    assert.equal(e.gold - before + next.paid, worth, 'nothing is lost but the fee')
  }
  assert.equal(techRefund({ salvage: TECH_MAX }), 1, 'never more than all of it')
  assert.equal(techRefund({}), .6)
})
test('a refit takes a moment, longer under fire, and a tower comes back the way the player last specialised its kind', () => {
  const e = field(60)
  e.callWave()
  const t = put(e, 'ballista'), model = put(e, 'mage')
  for (let i = 0; i < 3; i++) { e.upgrade(t.id); e.upgrade(model.id) }
  const spec = TOWERS.mage.specs[1].id
  assert.ok(e.chooseSpec(model.id, spec))
  for (const s of TOWERS.ballista.specs[0].skills) { if (!t.spec) e.chooseSpec(t.id, TOWERS.ballista.specs[0].id); for (let r = 0; r < 3; r++) e.upgradeSkill(t.id, s.id) }
  assert.ok(e.refit(t.id, 'mage'))
  const fresh = e.towers[t.pad]!
  assert.equal(fresh.spec, spec)
  assert.equal(fresh.buildT, REFIT.fire)
  toTruce(e, 1)
  assert.ok(e.refit(fresh.id, 'ballista'))
  assert.equal(e.towers[t.pad]!.buildT, REFIT.truce)
  assert.equal(e.refits, 2)
  assert.ok(!e.refit(e.towers[t.pad]!.id, 'ballista'), 'never into itself')
  assert.ok(!e.refitPlan(e.towers[t.pad]!, 'sentinel' as TowerKind), 'nor into something the level does not offer')
})
test('from the third of a kind on work costs more, but only where battles have acts', () => {
  const e = field(40), plain = new Engine({ ...released(40), gold: 1e6, towers: TOWER_ORDER }, 5), first = e.buildCost('archer')
  for (let i = 0; i < 5; i++) {
    const by = 1 + CROWD.step * Math.max(0, i + 1 - CROWD.free)
    near(e.buildCost('archer') / first, by, `archer number ${i + 1}`, .06)
    near(e.crowding('archer', 1), by, 'the note on the panel says the same')
    put(e, 'archer')
    const cost = plain.buildCost('archer')
    put(plain, 'archer')
    assert.equal(plain.buildCost('archer'), cost)
  }
  assert.ok(e.buildCost('mage') < e.buildCost('archer') * 1.2, 'other kinds keep their price')
})

test('a tower the host shrugs off, refitted into one it fears, is made to measure for that act alone', () => {
  const e = field(60), [one, two] = e.level.acts!.map(a => a.host)
  const useless = TOWER_ORDER.find(k => standing(two, k) === 'blunt')!, good = TOWER_ORDER.filter(k => standing(two, k) === 'answer')
  const old = put(e, useless), fine = put(e, good[0])
  e.callWave()
  assert.ok(!e.refitPlan(old, good[1])!.fits, 'nobody knows the next host yet')
  toTruce(e, 1)
  assert.ok(e.refitPlan(old, good[1])!.fits)
  assert.ok(!e.refitPlan(old, TOWER_ORDER.find(k => k !== useless && standing(two, k) === 'blunt')!)!.fits, 'from bad to bad')
  assert.ok(!e.refitPlan(fine, good[1])!.fits, 'a tower that was fine teaches nothing')
  // Tearing a good tower down twice does not count either.
  assert.ok(e.refit(fine.id, useless))
  assert.ok(!e.refitPlan(e.towers[fine.pad]!, good[1])!.fits)
  assert.ok(e.refit(e.towers[fine.pad]!.id, good[1]))
  assert.ok(e.refit(old.id, good[2]))
  const fitted = e.towers[old.pad]!, stock = e.towers[fine.pad]!, { answer } = drillOf(60, 'normal')
  assert.equal(fitted.fitted, 1)
  assert.equal(stock.fitted, -1)
  const share = (t: Tower, host: HostKind) => { const foe = HOSTS[host].sky ? 'bat' : 'grunt'; return bite(e, t, host, foe, 50) / bite(e, t, undefined, foe, 1) }
  near(share(fitted, two), answer * FITTED, 'against the host it was made for')
  near(share(stock, two), answer, 'a tower that was only moved')
  if (standing(one, fitted.kind) === 'answer' && !HOSTS[one].sky) near(share(fitted, one), answer, 'against stragglers of the last host')
})

test('late in the campaign every kind of tower gathers strength for a war order', () => {
  assert.deepEqual(Object.keys(WAR_ORDERS).sort(), [...TOWER_ORDER].sort())
  assert.equal(new Set(Object.values(WAR_ORDERS).map(o => o.name.zh)).size, TOWER_ORDER.length)
  assert.equal(field(LATE_START - 1).drums, null)
  for (const kind of TOWER_ORDER) {
    const e = field(LATE_START), road = e.paths[0], pads = e.level.map.pads.map((p, i) => ({ i, ...projectOnPath(road, p.x, p.z) })).filter(p => e.padState[p.i] === 'open').sort((a, b) => a.away - b.away)
    e.callWave()
    assert.ok(e.build(pads[0].i, kind))
    const t = e.towers[pads[0].i]!
    for (let i = 0; i < 3; i++) e.upgrade(t.id)
    run(e, 1)
    assert.ok(e.drums!.get(kind)! > 0, 'it starts half ready')
    assert.ok(!e.warOrder(kind), `${kind} is still gathering strength`)
    run(e, WAR_ORDERS[kind].cd / 2 + 1)
    assert.equal(e.drums!.get(kind), 0)
    e.enemies.length = 0
    assert.ok(!e.warOrder(kind), 'nobody to hit, nothing spent')
    t.disabledT = 0
    const foes: Enemy[] = [0, 1, 2, 3, 4, 5].map(i => { const f = e.spawnEnemy('orc', 0, Math.max(1, pads[0].along - 1 + i * .4)); f.hp = f.maxHp = 1e5; return f })
    e.step()
    const health = () => foes.reduce((s, f) => s + f.hp, 0), before = health()
    assert.ok(e.warOrder(kind), kind + ' gives its order')
    assert.ok(e.events.some(ev => ev.t === 'order' && ev.kind === kind))
    assert.equal(e.drums!.get(kind), WAR_ORDERS[kind].cd)
    const quiet = { ...t.stats }
    t.cooldown = 1e9
    run(e, 6)
    assert.ok(health() < before || e.units.some(u => u.summoned), `${kind}: the order does something`)
    assert.ok(quiet)
    assert.ok(!e.warOrder(kind), 'and has to be gathered again')
  }
})

test('released battles stay what they were', () => {
  for (const n of [21, 40, 57, 80]) for (const difficulty of DIFFICULTY_ORDER) {
    const old = released(n, difficulty), e = new Engine(old, 1)
    assert.equal(old.acts, undefined)
    assert.ok(old.waves.every(w => w.host === undefined && w.pay === undefined && w.groups.every(g => g.host === undefined)))
    assert.equal(e.drums, null)
    assert.equal(e.act(), -1)
    assert.deepEqual(e.misfits(), [])
    assert.equal(e.crowding('archer', 9), 1)
  }
  for (const q of QUESTS) assert.equal(questLevel(q).acts, undefined, 'side battles have no acts')
})
test('a battle in acts is saved and goes on exactly as it would have', () => {
  for (const n of [24, 58]) {
    const e = new CheckpointEngine(getLevel(n), 11, seasoned(n)), bot = planner(e)
    // Into the second act, with towers refitted and, late in the campaign, a few war orders given.
    for (let i = 0; i < 600 / STEP && (e.wave < 7 || e.nextWaveT < 0); i++) { bot.think(STEP); e.step(); e.events.length = 0 }
    assert.ok(e.phase === 'play' && e.refits > 0, `level ${n}: ${e.phase}, ${e.refits} refits`)
    const save = saveCheckpoint(e), copy = JSON.parse(JSON.stringify(save))
    assert.ok(isCheckpoint(copy))
    assert.equal(copy.veterans, true)
    const back = restoreCheckpoint(getLevel(n), copy)!
    const look = (x: Engine) => JSON.stringify([x.time, x.wave, x.gold, x.lives, x.refits, x.truce, x.drums && [...x.drums], x.enemies.map(f => [f.kind, f.hp, f.x, f.z, f.host]),
      x.towers.map(t => t && [t.kind, t.level, t.spec, t.ranks, t.paid, t.since, t.fitted, t.damage])])
    assert.equal(look(back), look(e))
    run(e, 20)
    run(back, 20)
    assert.equal(look(back), look(e), 'twenty seconds later')
  }
})

test('the start card and the panels never send a player to a tower the host shrugs off', () => {
  for (const n of levels) for (const difficulty of ['normal'] as Difficulty[]) {
    const { acts, towers } = getLevel(n, difficulty)
    for (const act of acts!) {
      const list = goodAgainst(act.rival, act.host, towers)
      assert.ok(list.length, `level ${n}: somebody can deal with ${act.rival} of ${act.host}`)
      for (const kind of list) {
        assert.notEqual(standing(act.host, kind), 'blunt', `level ${n}: ${kind} against ${act.host}`)
        assert.ok(!RIVAL_FILES[act.rival].blunts.includes(kind), `level ${n}: ${kind} against ${act.rival}`)
      }
    }
  }
})

test('hands are counted by the minute', () => {
  const h = new Hands()
  for (let i = 0; i < 90; i++) { h.tap(); h.clock += 1 }
  assert.equal(h.total, 90)
  assert.equal(h.apm(), 60 - 1)
  assert.equal(h.best, 60)
  h.clock += 120
  assert.equal(h.apm(), 0)
  assert.equal(h.average(), Math.round(90 / 210 * 60))
})
test('every act of every level can be named', () => {
  for (const n of levels) for (const act of actsOf(n, getLevel(n).waves.length) as Act[]) assert.ok(HOSTS[act.host].name.zh && HOSTS[act.host].name.en && HOSTS[act.host].drill.zh)
  assert.ok(Object.keys(DIFFICULTIES).length === 4)
})
