import assert from 'node:assert/strict'
import test from 'node:test'
import { bite } from '../scripts/hero-towers-counters'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel, endlessWave } from '../src/web/minigames/hero-towers/endless'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { rivalStance } from '../src/web/minigames/hero-towers/enemyGlyphs'
import { Engine, projectOnPath, STEP, type Enemy, type Tower } from '../src/web/minigames/hero-towers/engine'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import type { RivalEvent, RivalShow } from '../src/web/minigames/hero-towers/rivalArts'
import { isRival, matchup, NEMESES, RIVAL_FILES, RIVAL_ORDER, RIVAL_UNLOCK, RIVALS, type RivalArt, type RivalKind } from '../src/web/minigames/hero-towers/rivals'
import { armiesOf, countersTo, dispatch, lean, lineup, patience, RIVAL_START, riposte, SCOUTING } from '../src/web/minigames/hero-towers/rivalWaves'
import { squadThreat } from '../src/web/minigames/hero-towers/threat'
import { TOWER_ORDER, TOWERS } from '../src/web/minigames/hero-towers/towers'
import type { LevelDef, TowerKind } from '../src/web/minigames/hero-towers/types'

/** The campaign as it was released with the rivals. From level 21 on, a battle now has acts and every act its own companies: hero-towers-acts.test.ts. */
const released = (n: number) => getLevel(n, 'normal', false, true, true, true, true, true, true, false)
/** An empty road under today's rules: one goblin far down the line, all towers on offer and gold to spare. The hero stays home. */
const field = (n = 44, tune: Partial<LevelDef> = {}) => {
  const e = new Engine({ ...getLevel(n), waves: [{ groups: [{ kind: 'grunt', count: 1, gap: 1, delay: 900, path: 0 }] }], events: [], cameos: [], airdrops: false,
    towers: TOWER_ORDER, gold: 1e6, ...tune }, 5)
  e.callWave()
  e.lives = 1e9
  e.hero.unit.dead = true
  e.hero.respawnT = 1e9
  return e
}
const run = (e: Engine, seconds: number, each?: () => void) => { for (let i = 0; i < Math.ceil(seconds / STEP); i++) { e.step(); each?.() } }
const shows = (e: Engine, show: RivalShow) => e.events.filter((ev): ev is RivalEvent => ev.t === 'rival' && ev.show === show)
const art = <K extends RivalArt['kind']>(kind: RivalKind, _: K) => RIVALS[kind].art as Extract<RivalArt, { kind: K }>
/** A tower that belongs to the battle but never fires: the tests strike for it. */
const idle = (e: Engine, kind: TowerKind, spec?: string): Tower => {
  const pad = e.level.map.pads.findIndex((_, i) => e.padState[i] === 'open' && !e.towers[i])
  assert.ok(e.build(pad, kind))
  const t = e.towers[pad]!
  if (spec) { for (let i = 0; i < 3; i++) e.upgrade(t.id); assert.ok(e.chooseSpec(t.id, spec)) }
  t.disabledT = 1e9
  return t
}
const near = (a: number, b: number, why: string, by = .02) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${why}: ${a} is not ${b}`)

test('every level after the last new tower has companies of its own, and neighbours never share one', () => {
  const all = new Set<RivalKind>()
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const def = released(n), sent = new Set(def.waves.flatMap(w => w.groups.map(g => g.kind)).filter(isRival))
    if (n < RIVAL_START) {
      assert.equal(sent.size, 0, `level ${n} still introduces towers`)
      assert.ok(!def.rivals && !def.armies?.length)
      continue
    }
    const armies = armiesOf(n)
    assert.ok(armies.length > 0, `level ${n}`)
    assert.deepEqual(def.armies, armies)
    // Whoever the start card announces does come, and nobody else.
    assert.deepEqual([...sent].sort(), [...armies].sort(), `level ${n} sends its companies`)
    for (const kind of armies) {
      all.add(kind)
      assert.ok(RIVAL_UNLOCK[kind] <= n, `${kind} marches too early on level ${n}`)
      assert.ok(!armiesOf(n - 1).includes(kind), `levels ${n - 1} and ${n} share ${kind}`)
    }
    // There is always more than one way to build a defence nobody here is trained against.
    const free = def.towers.filter(t => !matchup(t, armies).down.length)
    assert.ok(free.length >= 5, `level ${n} leaves only ${free.join(', ')}`)
    // Part of the troops are ordinary ones, and one regular wave in three is.
    const regular = def.waves.filter(w => !w.boss && !w.elite)
    assert.ok(regular.some(w => !w.armies?.length), `level ${n} has a plain wave`)
  }
  assert.equal(all.size, RIVAL_ORDER.length, 'every kind marches somewhere')
  for (const kind of RIVAL_ORDER) assert.ok(armiesOf(RIVAL_UNLOCK[kind]).includes(kind), `${kind} appears on the level it is announced for`)
})

test('rivals take the places of troops as strong as they are, and battles under older rules never meet them', () => {
  for (let n = RIVAL_START; n <= LEVEL_COUNT; n++) {
    const now = released(n), old = getLevel(n, 'normal', false, true, true, true, true, true, false)
    assert.ok(!old.rivals && !old.armies && old.waves.every(w => !w.armies && w.groups.every(g => !isRival(g.kind))), `level ${n} before the rivals`)
    const worth = (def: LevelDef) => def.waves.flatMap(w => w.groups).reduce((sum, g) => sum + (ENEMIES[g.kind].boss ? 0 : squadThreat(g)), 0)
    near(worth(now) / worth(old), 1, `level ${n} is about as strong as before`, .16)
    assert.equal(now.waves.length, old.waves.length)
  }
})

test('no tower is universal: at least three rivals blunt each kind, and one of them marches early', () => {
  for (const kind of TOWER_ORDER) {
    const foes = NEMESES[kind] ?? []
    assert.ok(foes.length >= 3, `${kind} has ${foes.length} nemeses`)
    assert.ok(Math.min(...foes.map(f => RIVAL_UNLOCK[f])) <= 30, `${kind} goes unchallenged for too long`)
    // The strategist has an answer to it by the end of the campaign, on any level's own troops.
    assert.ok(countersTo(kind, LEVEL_COUNT, armiesOf(LEVEL_COUNT)).length >= 2)
  }
  for (const kind of RIVAL_ORDER) {
    const file = RIVAL_FILES[kind]
    assert.ok(!file.blunts.some(t => file.answers.includes(t)), `${kind} cannot fear and blunt the same tower`)
    // Nearly flawless enemies are allowed, but only the two that change their stance in the open.
    if (!file.blunts.length) assert.ok(['temper', 'flawless'].includes(RIVALS[kind].art!.kind), kind)
    else assert.ok(file.answers.length >= 3, `${kind} has too few answers`)
  }
})

test('the marks on the start card and build menu are true: whoever is blunted achieves less than whoever answers', () => {
  for (const kind of RIVAL_ORDER) {
    const { blunts, answers } = RIVAL_FILES[kind]
    if (!blunts.length) continue
    const weak = blunts.map(tower => [bite({ kind: tower }, kind), tower] as const), strong = answers.map(tower => [bite({ kind: tower }, kind), tower] as const)
    const best = weak.reduce((a, b) => (b[0] > a[0] ? b : a)), worst = strong.reduce((a, b) => (b[0] < a[0] ? b : a))
    assert.ok(best[0] < worst[0], `${kind}: ${best[1]} (${best[0].toFixed(2)}) is said to be blunted, ${worst[1]} (${worst[0].toFixed(2)}) to answer it`)
    assert.ok(best[0] <= .7, `${kind} hardly bothers ${best[1]}: ${best[0].toFixed(2)}`)
  }
})

// Two rivals each for all 55 last forms, as the simulation measured them. A specialised tower with every skill at its last
// rank must still lose at least a third of its work to both and half of it to one.
const FLAWS: Record<string, [RivalKind, RivalKind]> = {
  'archer:marksman': ['pavise', 'softfist'], 'archer:ranger': ['pavise', 'ironhide'], 'archer:venom': ['ironhide', 'sapper'], 'barracks:berserker': ['titan', 'sapper'],
  'barracks:guardian': ['ironhide', 'sapper'], 'barracks:paladin': ['ironhide', 'sapper'], 'mage:arcane': ['softfist', 'kite'], 'mage:chrono': ['mirrormage', 'ironhide'],
  'mage:shadow': ['salamander', 'mirrormage'], 'cannon:cluster': ['testudo', 'sapper'], 'cannon:gatling': ['salamander', 'testudo'],
  'cannon:siege': ['softfist', 'testudo'], 'binding:chains': ['copperman', 'mirrormage'], 'binding:gravity': ['copperman', 'mirrormage'],
  'binding:thorns': ['mirrormage', 'ironhide'], 'bomb:concussion': ['testudo', 'sapper'], 'bomb:dynamite': ['salamander', 'softfist'],
  'bomb:minefield': ['softfist', 'testudo'], 'lightning:static': ['copperman', 'mirrormage'], 'lightning:storm': ['copperman', 'mirrormage'],
  'lightning:thunderlord': ['copperman', 'mirrormage'], 'ballista:breaker': ['pavise', 'softfist'], 'ballista:repeater': ['pavise', 'sapper'],
  'ballista:sniper': ['softfist', 'kite'], 'fire:inferno': ['salamander', 'mirrormage'], 'fire:magma': ['salamander', 'mirrormage'],
  'fire:phoenix': ['salamander', 'mirrormage'], 'quake:aftershockSpec': ['testudo', 'softfist'], 'quake:fissure': ['testudo', 'softfist'],
  'elves:druid': ['exorcist', 'ironhide'], 'elves:shadowblade': ['exorcist', 'sapper'], 'elves:warden': ['exorcist', 'sapper'],
  'cavalry:horsearcher': ['sapper', 'titan'], 'cavalry:lancer': ['softfist', 'sapper'], 'cavalry:templar': ['sapper', 'titan'], 'necro:bonegolem': ['exorcist', 'sapper'],
  'necro:bonemage': ['exorcist', 'sapper'], 'necro:raise': ['sapper', 'testudo'], 'elemental:cryo': ['mirrormage', 'softfist'],
  'elemental:geo': ['softfist', 'mirrormage'], 'elemental:pyro': ['salamander', 'mirrormage'], 'elemental:tempest': ['copperman', 'mirrormage'],
  'elemental:void': ['softfist', 'kite'], 'rocket:doomsday': ['softfist', 'nightwalker'], 'rocket:seeker': ['kite', 'softfist'], 'rocket:swarm': ['salamander', 'sapper'],
  'balloon:bombers': ['harpooner', 'salamander'], 'balloon:fleet': ['harpooner', 'testudo'], 'balloon:storm': ['harpooner', 'testudo'],
  'ratnest:blockbuster': ['badger', 'testudo'], 'ratnest:plague': ['badger', 'nightwalker'], 'ratnest:tide': ['badger', 'testudo'],
  'outriders:falconer': ['harpooner', 'pavise'], 'outriders:firebow': ['harpooner', 'ironhide'], 'outriders:steppe': ['harpooner', 'pavise'],
}

test('not even a master tower with all its skills is without a flaw', () => {
  for (const kind of TOWER_ORDER) for (const spec of TOWERS[kind].specs) {
    const id = kind + ':' + spec.id, foes = FLAWS[id]
    assert.ok(foes, id)
    const left = foes.map(foe => bite({ kind, spec: spec.id, ranks: 3 }, foe))
    assert.ok(Math.max(...left) <= .68 && Math.min(...left) <= .52, `${id} keeps ${foes.map((f, i) => f + ' ' + left[i].toFixed(2)).join(' and ')}`)
  }
})

// Whoever guards the sky with one sort of harm alone, however well trained, meets wings it hardly scratches.
test('two wings share out the sky: iron feathers turn weapons, moths eat spells', () => {
  const last: Partial<Record<TowerKind, string>> = { archer: 'venom', mage: 'arcane', ballista: 'repeater', fire: 'inferno', rocket: 'doomsday', lightning: 'thunderlord' }
  for (const kind of TOWER_ORDER) {
    if (TOWERS[kind].targets === 'ground') continue
    const spec = last[kind], arms = spec ? { kind, spec, ranks: 3 } : { kind }
    const hawk = bite(arms, 'ironwing'), moth = bite(arms, 'spellmoth')
    assert.ok(Math.min(hawk, moth) <= .25, `${kind} deals with both: ${hawk.toFixed(2)} and ${moth.toFixed(2)}`)
    // The other one falls to it as fast as any flyer without training would.
    assert.ok(Math.max(hawk, moth) >= .9, `${kind} deals with neither: ${hawk.toFixed(2)} and ${moth.toFixed(2)}`)
    assert.ok(NEMESES[kind].includes(hawk < moth ? 'ironwing' : 'spellmoth'), kind)
  }
  const e = field(), hawk = e.spawnEnemy('ironwing', 0, 20, 0), moth = e.spawnEnemy('spellmoth', 0, 30, 0), iron = art('ironwing', 'ironwing'), dust = art('spellmoth', 'spellmoth')
  near(e.damage(hawk, 10, 'physical', idle(e, 'archer'), 1), 10 * iron.share, 'an arrow at iron feathers')
  near(e.damage(hawk, 10, 'physical', null, 1), 10 * iron.share, 'an elf’s arrow, which no tower signs for')
  near(e.damage(hawk, 10, 'magic', idle(e, 'mage'), 0), 10, 'a spell')
  near(e.damage(hawk, 10, 'physical', null, 1, true), 10, 'the hero')
  near(e.damage(moth, 10, 'magic', idle(e, 'fire'), 0), 10 * dust.share, 'a flame at a moth')
  near(e.damage(moth, 10, 'magic', null, 0, false, false, undefined, true), 10 * dust.share, 'and what goes on burning')
  near(e.damage(moth, 10, 'physical', idle(e, 'ballista'), 1), 10, 'a bolt')
})

// The point of mixing towers: each sort finds somebody to deal with, and leaves its nemesis to the others.
test('a crew aims at those it can hurt, and at its nemesis only when nobody else is in range', () => {
  const meet = (tower: TowerKind, rival: RivalKind, other: string) => {
    const e = field(), t = idle(e, tower)
    const [path, along] = e.paths.map((road, i) => [i, projectOnPath(road, t.x, t.z)] as const).sort((a, b) => a[1].away - b[1].away).map(([i, at]) => [i, at.along] as const)[0]
    const foe = e.spawnEnemy(rival, path, along + .6, 0), soldier = e.spawnEnemy(other, path, along - .6, 0)
    const aim = () => (e as unknown as { first(t: Tower): Enemy | null }).first(t)
    return { e, t, foe, soldier, aim }
  }
  for (const [tower, rival, other] of [['archer', 'ironwing', 'gargoyle'], ['ballista', 'ironwing', 'gargoyle'], ['mage', 'spellmoth', 'gargoyle'], ['lightning', 'spellmoth', 'bat'],
    ['fire', 'salamander', 'orc'], ['cannon', 'testudo', 'orc'], ['archer', 'ironhide', 'orc'], ['ballista', 'swordsaint', 'orc']] as const) {
    const { e, t, foe, soldier, aim } = meet(tower, rival, other), why = `${tower} against ${rival} and ${other}`
    assert.equal(aim(), soldier, why + ': the one behind it is worth the shot')
    assert.deepEqual(e.inRange(t).map(x => x.id), [soldier.id, foe.id], why + ': the same for towers with several targets')
    soldier.dead = true
    assert.equal(aim(), foe, why + ': better than nothing')
  }
  // Whoever deals with a rival takes it first, as it walks in front.
  for (const [tower, rival, other] of [['mage', 'ironwing', 'gargoyle'], ['archer', 'spellmoth', 'gargoyle'], ['archer', 'testudo', 'orc']] as const) {
    const { foe, aim } = meet(tower, rival, other)
    assert.equal(aim(), foe, `${tower} takes the ${rival}`)
  }
  // Blasts and heavy bolts are wasted on paper, light arrows are not.
  const sky = field(), paper = sky.spawnEnemy('kite', 0, 20, 0), wasted = (kind: TowerKind, spec?: string) => sky.arts.futile(paper, idle(sky, kind, spec))
  assert.deepEqual([wasted('rocket', 'doomsday'), wasted('ballista', 'sniper'), wasted('archer'), wasted('fire'), wasted('lightning', 'storm')], [true, true, false, false, false])
  // What draws a shot on purpose cannot be passed over, and a stance counts only while it lasts.
  assert.equal(meet('lightning', 'copperman', 'orc').aim()?.kind, 'copperman')
  assert.equal(meet('archer', 'pavise', 'orc').aim()?.kind, 'pavise')
  const duel = meet('ballista', 'swordsaint', 'orc')
  duel.foe.rival!.on = false
  assert.equal(duel.aim(), duel.foe, 'now it is open')
  const glass = meet('mage', 'mirrormage', 'grunt')
  glass.foe.rival!.on = true
  assert.equal(glass.aim(), glass.soldier, 'not into a lit mirror')
  glass.foe.rival!.on = false
  assert.equal(glass.aim(), glass.foe, 'a dark one is only a man with a mirror')
})

test('a pavise takes the arrows meant for its neighbours, until it is stunned', () => {
  const e = field(), archer = idle(e, 'archer')
  const shield = e.spawnEnemy('pavise', 0, 20, 0), ally = e.spawnEnemy('grunt', 0, 20.8, 0)
  assert.equal(e.arts.catcher(ally), shield)
  shield.stunT = 1
  assert.equal(e.arts.catcher(ally), null)
  shield.stunT = 0
  const share = art('pavise', 'pavise').share, plain = e.damage(e.spawnEnemy('grunt', 0, 40, 0), 5, 'true', archer, 0)
  near(e.damage(shield, 5, 'true', archer, 0), plain * share, 'an arrow at the shield')
  // An orb goes over the top.
  near(e.damage(shield, 5, 'true', idle(e, 'mage'), 0), 5, 'a spell')
})

test('a vaulter leaps the first line, and a second one close behind catches it', () => {
  const e = field(), foe = e.spawnEnemy('vaulter', 0, 20, 0), leap = art('vaulter', 'vault')
  assert.equal(rivalStance(foe)?.ring, 1, 'it starts with its pole ready')
  assert.equal(e.arts.vault(foe, null), true)
  assert.equal(e.arts.slips(foe), true, 'nobody holds it in the air')
  assert.equal(e.damage(foe, 50, 'physical', idle(e, 'cannon'), 0, false, true), 0, 'a blast on the ground misses it')
  run(e, leap.dur + STEP)
  near(foe.dist, 20 + leap.leap, 'where it lands', .01)
  assert.equal(shows(e, 'land').length, 1)
  assert.equal(e.arts.slips(foe), true, 'it rushes on when it lands')
  run(e, leap.dash + STEP)
  assert.equal(e.arts.slips(foe), false)
  assert.equal(e.arts.vault(foe, null), false, 'no second leap without a run-up')
  assert.ok(rivalStance(foe)!.ring < 1)
  while (!foe.rival!.on) e.step()
  near(foe.dist - 20 - leap.leap, leap.run, 'the run-up', .02)
  foe.rootT = 1
  assert.equal(e.arts.vault(foe, null), false, 'a snared vaulter stays put')
})

test('an iron hide laughs at small blows, soft fists at big ones', () => {
  const e = field(), tower = idle(e, 'cannon'), hide = art('ironhide', 'ironhide'), cap = art('softfist', 'softfist').cap
  const rhino = () => e.spawnEnemy('ironhide', 0, 20, 0), monk = () => e.spawnEnemy('softfist', 0, 20, 0)
  near(e.damage(rhino(), 100, 'true', tower, 0), 100 - hide.flat, 'a heavy shell')
  near(e.damage(rhino(), 10, 'true', tower, 0), 10 * hide.floor, 'a light arrow')
  near(e.damage(rhino(), 10, 'true', tower, 0, false, false, undefined, true), 10 * hide.tick, 'a burn')
  near(e.damage(monk(), 100, 'true', tower, 0), cap, 'a heavy shell')
  near(e.damage(monk(), 10, 'true', tower, 0), 10, 'a light arrow')
  near(e.damage(monk(), 100, 'true', null, 0, true), 100, 'the hero knows the trick')
})

test('towers lose a night walker in the dark, and a soldier beside it gives it away', () => {
  const e = field(), t = idle(e, 'archer'), veil = art('nightwalker', 'veil')
  const foe = e.spawnEnemy('nightwalker', 0, 20, 0)
  e.step()
  assert.equal(foe.veiled, true)
  assert.equal(e.arts.glimpse(foe, foe.x + veil.near - .1, foe.z), true)
  assert.equal(e.arts.glimpse(foe, foe.x + veil.near + .1, foe.z), false)
  const hero = e.hero.unit
  hero.dead = false; hero.stunT = 9
  hero.x = foe.x + 1; hero.z = foe.z
  e.step()
  assert.equal(foe.veiled, false, 'the hero stands beside it')
  hero.dead = true
  run(e, .1)
  assert.equal(foe.veiled, true)
  e.damage(foe, 5, 'true', t, 0)
  e.step()
  assert.equal(foe.veiled, false, 'a hit shows it')
  run(e, veil.shown + .1)
  assert.equal(foe.veiled, true)
  foe.burnT = 2
  e.step()
  assert.equal(foe.veiled, false, 'so does fire')
})

test('a copper sentinel draws the lightning around it and hands the sixth bolt back', () => {
  const e = field(), t = idle(e, 'lightning'), rod = art('copperman', 'rod')
  const foe = e.spawnEnemy('copperman', 0, 20, 0)
  assert.equal(e.arts.rod(foe.x + rod.r - .1, foe.z), foe)
  assert.equal(e.arts.rod(foe.x + rod.r + .1, foe.z), null)
  t.disabledT = 0
  t.x = foe.x + 2; t.z = foe.z
  for (let i = 1; i <= rod.load; i++) {
    near(e.damage(foe, 10, 'true', t, 0), 10 * rod.share, `bolt ${i}`)
    if (i < rod.load) near(rivalStance(foe)!.ring, i / rod.load, 'its charge')
  }
  assert.equal(shows(e, 'discharge').length, 1)
  near(t.disabledT, rod.daze, 'the tower stands still')
  assert.equal(foe.rival!.n, 0)
})

test('a badger snuffs rats and digs up mines; a harpooner pulls down balloons', () => {
  const e = field(), bombs = idle(e, 'bomb', 'minefield')
  const badger = e.spawnEnemy('badger', 0, 20, 0)
  e.mines.push({ id: 9001, x: badger.x + 1, z: badger.z, dmg: 50, r: 1.5, tower: bombs })
  bombs.mines = 1
  badger.rival!.t = 0
  run(e, .2)
  assert.equal(e.mines.length, 0)
  assert.equal(shows(e, 'defuse').length, 1)
  assert.equal(badger.hp, badger.maxHp, 'it did not go off')
  const e2 = field(), harpooner = e2.spawnEnemy('harpooner', 0, 20, 0), balloon = { id: 9002, tower: -1, slot: 0, x: harpooner.x + 3, y: 3, z: harpooner.z, heading: 0, target: -1, dropT: 99, carpetT: 99, dead: false }
  harpooner.rival!.t = 0
  e2.balloons.push(balloon)
  e2.arts.update(harpooner, STEP)
  assert.equal(shows(e2, 'harpoon').length, 1)
  assert.equal(balloon.dead, true)
})

test('a sapper is out of reach under the ground, except for a quake', () => {
  const e = field(), quake = idle(e, 'quake'), dig = art('sapper', 'burrow')
  const foe = e.spawnEnemy('sapper', 0, 12, 0)
  while (!foe.rival!.on) e.step()
  assert.equal(e.arts.slips(foe), true)
  assert.equal(foe.veiled, true)
  assert.equal(e.damage(foe, 40, 'true', idle(e, 'cannon'), 0, false, true), 0)
  near(e.damage(foe, 20, 'true', quake, 0, false, true), 20 * dig.quake, 'the quake finds it')
  assert.equal(foe.rival!.on, false)
  assert.ok(foe.stunT > 0, 'and it comes up dazed')
  assert.equal(shows(e, 'unearth').length, 1)
})

test('fire heals a salamander, and a bell sends only the summoned home', () => {
  const e = field(), foe = e.spawnEnemy('salamander', 0, 20, 0), bath = art('salamander', 'firebath')
  foe.hp = foe.maxHp * .5
  foe.burnT = 3; foe.burnDps = 30
  const before = foe.hp
  run(e, 1)
  near(foe.hp - before, foe.maxHp * bath.heal, 'a second in the fire', .1)
  assert.equal(e.arts.pace(foe), bath.haste)
  const barracks = idle(e, 'barracks'), grave = idle(e, 'necro')
  run(e, 2)
  const priest = e.spawnEnemy('exorcist', 0, 60, 0)
  const men = e.units.filter(u => u.tower === barracks.id), dead = e.units.filter(u => u.tower === grave.id)
  assert.ok(men.length > 0 && dead.length > 0)
  for (const u of [...men, ...dead]) { u.x = priest.x + 1; u.z = priest.z; u.stunT = 1e9 }
  for (let i = 0; i < dead.length; i++) { priest.rival!.t = 0; e.arts.update(priest, STEP) }
  assert.ok(dead.every(u => u.dead), 'the bell found the skeletons')
  assert.ok(men.every(u => !u.dead), 'and left the footmen alone')
})

test('silenced, a rival is a soldier like any other', () => {
  const e = field(), leaper = e.spawnEnemy('vaulter', 0, 30, 0), hot = e.spawnEnemy('salamander', 0, 20, 0)
  // One has just landed and dashes on, the other bathes in the flames.
  leaper.rival!.on = false
  leaper.rival!.t = art('vaulter', 'vault').dash
  hot.hp = hot.maxHp * .5
  e.burn(hot, hot.maxHp * .05, 9, null)
  assert.ok(e.arts.slips(leaper) && e.arts.pace(leaper) > 1 && e.arts.pace(hot) > 1)
  e.arts.bare(3)
  assert.equal(e.arts.slips(leaper), false, 'soldiers can hold it at once')
  assert.equal(e.arts.pace(leaper), 1)
  assert.equal(e.arts.pace(hot), 1)
  const before = hot.hp
  run(e, 1)
  assert.ok(hot.hp < before - hot.maxHp * .03, 'fire burns it like everybody else')
  run(e, 2.1)
  assert.equal(e.arts.slips(leaper), false, 'the dash is not kept for later')
  const after = hot.hp
  run(e, 1)
  assert.ok(hot.hp > after, 'then it enjoys the fire again')
})

test('a puppet learns one sort of damage and forgets it under another', () => {
  const e = field(), t = idle(e, 'archer'), skin = art('puppet', 'temper')
  const foe = e.spawnEnemy('puppet', 0, 20, 0), blow = foe.maxHp * .05
  // Its armour takes the edge off the very first touch.
  e.damage(foe, .01, 'physical', t, 1)
  near(e.damage(foe, blow, 'physical', t, 1), blow, 'the first arrow')
  while (!foe.rival!.n) e.damage(foe, blow, 'physical', t, 1)
  assert.ok(foe.maxHp - foe.hp >= foe.maxHp * skin.learn)
  assert.equal(rivalStance(foe)!.glyph, 'proofWeapon')
  near(e.damage(foe, blow, 'physical', t, 1), blow * (1 - skin.cut), 'an arrow against the skin')
  e.damage(foe, foe.maxHp * skin.forget * 1.3, 'magic', t, 0)
  assert.equal(foe.rival!.n, 0)
  assert.equal(shows(e, 'crack').length, 1)
  assert.equal(rivalStance(foe), null)
})

test('a lit mirror throws the spell back at the tower, a dark one does not', () => {
  const e = field(), mage = idle(e, 'mage'), bow = idle(e, 'archer'), mirror = art('mirrormage', 'mirror')
  const foe = e.spawnEnemy('mirrormage', 0, 20, 0), friend = e.spawnEnemy('grunt', 0, 20.5, 0)
  mage.disabledT = 0
  assert.equal(foe.rival!.on, true)
  assert.equal(e.damage(foe, 30, 'magic', mage, 0), 0)
  near(mage.disabledT, mirror.daze, 'the tower is dazzled')
  assert.ok(e.damage(foe, 5, 'physical', bow, 1) > 4, 'an arrow goes through')
  near(e.damage(friend, 4, 'magic', mage, 0), 4 * mirror.share, 'the friend beside it is half covered')
  while (foe.rival!.on) e.step()
  mage.disabledT = 0
  assert.ok(e.damage(foe, 5, 'magic', mage, 0) > 2)
  assert.equal(mage.disabledT, 0)
})

test('a kite loses one layer a hit, and a testudo lets six men out when it breaks', () => {
  const e = field(), t = idle(e, 'archer'), kite = e.spawnEnemy('kite', 0, 20, 0)
  const layers = kite.rival!.n
  assert.ok(layers >= 4)
  for (let i = 1; i < layers; i++) {
    e.damage(kite, i % 2 ? 1 : 900, 'physical', t, 0)
    assert.equal(kite.dead, false, `${i} of ${layers}`)
    near(kite.hp, kite.maxHp * (1 - i / layers), 'its health shows the layers left')
  }
  assert.equal(e.damage(kite, 900, 'physical', idle(e, 'cannon'), 0, false, true), 0, 'a blast only lifts it')
  e.damage(kite, 1, 'physical', t, 0)
  assert.equal(kite.dead, true)
  const cart = e.spawnEnemy('testudo', 0, 30, 0), before = e.enemies.length
  near(e.damage(cart, 100, 'true', idle(e, 'bomb'), 0, false, true), 100 * art('testudo', 'testudo').share, 'a bomb on the roof')
  cart.lateral = .7
  e.damage(cart, 1e6, 'true', null, 0, true)
  assert.equal(e.enemies.length - before, 6)
  for (const man of e.enemies.slice(before)) assert.ok(Math.abs(man.lateral) <= .9, `${man.lateral} beside the middle of the road`)
})

test('the flawless one parries for six seconds and is open for three', () => {
  const e = field(), t = idle(e, 'ballista'), foe = e.spawnEnemy('swordsaint', 0, 20, 0), sword = art('swordsaint', 'flawless')
  near(e.damage(foe, 100, 'true', t, 0), 100 * sword.share, 'parried')
  e.stun(foe, 2)
  e.slow(foe, .5, 2)
  assert.equal(foe.stunT, 0)
  assert.equal(rivalStance(foe)!.glyph, 'guard')
  run(e, sword.guard + STEP)
  assert.equal(rivalStance(foe)!.glyph, 'opening')
  near(e.damage(foe, 100, 'true', t, 0), 100 * sword.wound, 'open')
  e.stun(foe, .5)
  assert.ok(foe.stunT > 0, 'now it can be held')
  run(e, sword.open + .6)
  assert.equal(rivalStance(foe)!.glyph, 'guard')
  // The hero in its way draws half of the sword.
  const hero = e.hero.unit
  hero.dead = false
  foe.blockUnit = hero.id
  near(e.damage(foe, 100, 'true', t, 0), 100 * sword.held, 'while the hero fights it')
})

test('a titan shrugs off all control and throws the soldier who blocks it', () => {
  const e = field(), foe: Enemy = e.spawnEnemy('titan', 0, 20, 0), men = idle(e, 'barracks')
  e.stun(foe, 2); e.root(foe, 2); e.slow(foe, .4, 2)
  assert.equal(foe.stunT, 0)
  assert.equal(foe.rootT, 0)
  run(e, 1.5)
  const soldier = e.units.find(u => u.tower === men.id)!
  soldier.x = foe.x; soldier.z = foe.z
  foe.blockUnit = soldier.id
  soldier.engaged.push(foe.id)
  foe.rival!.t = 0
  const hp = soldier.hp
  e.arts.update(foe, STEP)
  assert.equal(foe.blockUnit, -1)
  assert.ok(soldier.stunT > 0 && soldier.hp < hp)
})

test('the strategist answers a one-sided defence and pays for a mixed one', () => {
  const scouted = (kinds: TowerKind[], rivals = true) => {
    const e = new Engine({ ...getLevel(44), ...(rivals ? {} : { rivals: undefined }), gold: 1e6, towers: TOWER_ORDER, events: [], cameos: [] }, 3)
    const pads = e.level.map.pads.map((_, i) => i).filter(i => e.padState[i] === 'open' && !e.towers[i])
    kinds.forEach((kind, i) => assert.ok(e.build(pads[i], kind)))
    // Nobody gets hurt: only the orders matter here.
    for (let i = 0; i < SCOUTING.first + SCOUTING.every; i++) {
      const purse = e.gold
      e.callWave()
      for (const ev of e.events) if (ev.t === 'scout') return { e, ev, purse }
      for (const foe of [...e.enemies]) foe.dead = true
      e.enemies.length = 0
      ;(e as unknown as { queue: unknown[] }).queue.length = 0
      run(e, .2)
    }
    return { e, ev: null, purse: 0 }
  }
  const plain = scouted(['ballista', 'ballista', 'ballista', 'ballista', 'mage'])
  assert.ok(plain.ev && plain.ev.rival)
  assert.equal(plain.ev.tower, 'ballista')
  assert.ok(NEMESES.ballista.includes(plain.ev.rival))
  // The change stands in the plan of the coming wave, a wave ahead.
  assert.ok(plain.e.upcoming()!.groups.some(g => g.kind === plain.ev!.rival))
  assert.equal(plain.e.upcoming()!.orders?.tower, 'ballista')
  assert.ok(plain.e.companies().includes(plain.ev.rival))
  const mixed = scouted(['ballista', 'mage', 'fire', 'archer', 'cannon', 'lightning'])
  assert.ok(mixed.ev && !mixed.ev.rival && mixed.ev.gold > 0)
  assert.equal(scouted(['ballista', 'ballista', 'ballista', 'ballista'], false).ev, null, 'older battles have no strategist')
})

test('the more one kind of tower is all there is, the harder he strikes, by road and by air in turn', () => {
  assert.equal(lean(SCOUTING.heavy), 0)
  assert.equal(lean(1), 1)
  // A defence that merely leans one way meets a detachment now and then, and nobody extra.
  const mild = riposte(SCOUTING.heavy, 'normal', 'ironhide', 9), full = riposte(1, 'normal', 'ironhide', 9)
  assert.equal(mild.reserves, 0)
  assert.equal(mild.crowd, 1)
  assert.ok(mild.part <= .3 && full.part >= mild.part * 2 && full.reserves >= 1)
  assert.equal(patience(SCOUTING.heavy), SCOUTING.every)
  assert.ok(patience(1) < SCOUTING.every)
  // He feels his way first, and goes easier on beginners.
  assert.ok(riposte(1, 'normal', 'ironhide', 0).part < full.part)
  assert.ok(riposte(1, 'easy', 'ironhide', 9).part < full.part)
  for (const kind of TOWER_ORDER) {
    const known = countersTo(kind, LEVEL_COUNT), sky = known.some(k => ENEMIES[k].flying)
    const first = Array.from({ length: 6 }, (_, i) => lineup(kind, LEVEL_COUNT, [], i))
    for (const line of first) assert.deepEqual([...line].sort(), [...known].sort(), `${kind}: whoever this wave has no room for, the next one goes`)
    assert.ok(new Set(first.map(line => line[0])).size > 1, `${kind} does not meet the same company every time`)
    if (sky && known.some(k => !ENEMIES[k].flying)) first.forEach((line, i) => assert.equal(!!ENEMIES[line[0]].flying, i % 2 === 1, `${kind}, order ${i}`))
  }
  // Even a wave of drilled blocks finds the numbers, and nobody is sent home without a replacement.
  for (const n of [24, 44, 58, 70]) for (const wave of getLevel(n).waves.slice(4)) {
    if (wave.boss || wave.elite) continue
    for (const kind of ['ironhide', 'spellmoth'] as const) {
      const next = { ...wave, groups: wave.groups.map(g => ({ ...g })) }, worth = (w: typeof next) => w.groups.reduce((sum, g) => sum + (ENEMIES[g.kind].boss ? 0 : squadThreat(g)), 0)
      const was = next.groups.filter(g => g.kind === kind).reduce((sum, g) => sum + g.count, 0), came = dispatch(next, kind, riposte(1, 'normal', kind, 9))
      const now = next.groups.filter(g => g.kind === kind).reduce((sum, g) => sum + g.count, 0)
      assert.ok(Math.abs(now - was - came) <= 1 && came >= 3, `level ${n}: ${came} ${kind} announced, ${now - was} came`)
      assert.ok(worth(next) >= worth(wave) * .85 && worth(next) <= worth(wave) * (SCOUTING.flood + .1), `level ${n}: ${(worth(next) / worth(wave)).toFixed(2)} times as strong`)
      assert.ok(next.groups.every(g => g.count > 0 && g.gap >= 0 && g.delay >= 0 && Number.isInteger(g.count)))
    }
  }
})

test('where a company of the kind marches already, the strategist sends as many as he says and no flood', () => {
  const heads = (groups: { kind: string; count: number }[], kind: string) => groups.reduce((sum, g) => sum + (g.kind === kind ? g.count : 0), 0)
  let orders = 0, hordes = 0
  for (let n = RIVAL_START; n <= LEVEL_COUNT; n++) for (const [i, wave] of getLevel(n).waves.entries()) {
    if (i < 4 || wave.boss || wave.elite) continue
    const worth = (groups: typeof wave.groups) => groups.reduce((sum, g) => sum + (ENEMIES[g.kind].boss ? 0 : squadThreat(g)), 0)
    for (const kind of new Set([...wave.armies ?? [], 'pavise', 'ironwing'] as RivalKind[])) for (const share of [.5, 1]) {
      const next = { ...wave, groups: wave.groups.map(g => ({ ...g })) }, said = dispatch(next, kind, riposte(share, 'normal', kind, 9))
      const why = `level ${n}, wave ${i + 1}, ${kind}`
      assert.equal(heads(next.groups, kind) - heads(wave.groups, kind), said, `${why}: as many as announced`)
      assert.ok(worth(next.groups) <= worth(wave.groups) * (SCOUTING.flood + .05), `${why}: ${(worth(next.groups) / worth(wave.groups)).toFixed(2)} times as strong`)
      assert.ok(next.groups.every(g => !isRival(g.kind) || !g.horde), `${why}: a rival is no weakling out of a horde`)
      orders++
      if (wave.groups.some(g => g.horde)) hordes++
    }
  }
  assert.ok(orders > 1000 && hordes > 50, `${orders} orders, ${hordes} of them to hordes`)
})

test('a battle with rivals and orders is resumed to the same step', () => {
  const def = getLevel(30, 'easy', false, true, true, true, true, true, true, false)
  const e = new CheckpointEngine(def, 11, { hero: { id: 'ranger', xp: 30000 }, tech: { archery: 4, command: 4 } })
  // Half a dozen archers and nothing else: just what the strategist waits for.
  const pads = def.map.pads.map((_, i) => i).filter(i => e.padState[i] === 'open' && !e.towers[i]).slice(0, 6)
  const orders: string[] = []
  while (e.time < 400 && e.phase !== 'lost' && e.phase !== 'won' && !(orders.length && e.enemies.some(x => x.rival))) {
    const pad = pads.find(i => !e.towers[i])
    if (pad !== undefined && e.gold >= e.buildCost('archer')) e.build(pad, 'archer')
    else if (pad === undefined) for (const t of e.towers) if (t && t.level < 3 && e.gold > 600) e.upgrade(t.id)
    if (!e.enemies.length && e.phase !== 'play') e.callWave()
    e.step()
    for (const ev of e.drainEvents()) if (ev.t === 'scout' && ev.rival) orders.push(ev.rival)
  }
  assert.ok(orders.length > 0 && NEMESES.archer.includes(orders[0] as RivalKind), 'the crow has been round')
  const saved = saveCheckpoint(e)
  assert.equal(saved.rivals, true)
  assert.ok(isCheckpoint(saved))
  const loaded = restoreCheckpoint(def, saved)
  assert.ok(loaded)
  for (let i = 0; i < 120; i++) { loaded.step(); e.step() }
  assert.deepEqual(loaded.drainEvents(), e.drainEvents())
  assert.deepEqual(loaded.enemies.map(x => x.rival), e.enemies.map(x => x.rival))
  // A battle saved before the rivals came is played on without them.
  const old = { ...saved }
  delete old.rivals
  const before = restoreCheckpoint(def, old)
  assert.ok(!before || (!before.level.rivals && before.enemies.every(x => !x.rival)))
})

test('endless battles learn the rivals one after another', () => {
  const met = new Set<string>()
  for (let wave = 1; wave <= 60; wave++) {
    const now = endlessWave(77, 2, 'normal', wave, true, true, true, true, true, true), old = endlessWave(77, 2, 'normal', wave)
    assert.ok(old.groups.every(g => !isRival(g.kind)))
    const sent = now.groups.filter(g => isRival(g.kind))
    if (wave < 12) assert.equal(sent.length, 0)
    for (const g of sent) met.add(g.kind)
  }
  assert.ok(met.size >= 10, `${met.size} kinds in sixty waves`)
  assert.ok(endlessLevel({ seed: 77, lanes: 2, biome: 'meadow' }).rivals)
})
