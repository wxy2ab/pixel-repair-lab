// What the campaign's troops have learned since the heroes have skills of their own: to step out of a blow they see coming, to
// grow old in the service, and to throw their spells only after a windup.
import assert from 'node:assert/strict'
import test from 'node:test'
import { BASKET, BREW, brewing, brews, callsAgain, HARD_BLOW, RETINUE } from '../src/web/minigames/hero-towers/brewing'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP, type Enemy, type GameEvent } from '../src/web/minigames/hero-towers/engine'
import { alertness, EVADE } from '../src/web/minigames/hero-towers/evade'
import { blowOf, burstsOf, deathStyle, NO_BLOW } from '../src/web/minigames/hero-towers/fallen'
import { gradeOf, GRADES, PERK, perkOf, PERK_TEXT, promoted, seasonedDef } from '../src/web/minigames/hero-towers/grades'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { bossHealth, lastStand, MASS, MIGHT, vigorOf } from '../src/web/minigames/hero-towers/strength'
import { isTiny } from '../src/web/minigames/hero-towers/threat'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'
import { isTrick, TRICK_ORDER, TRICK_UNLOCK } from '../src/web/minigames/hero-towers/tricks'
import type { LevelDef } from '../src/web/minigames/hero-towers/types'
import { WEARY, weariness } from '../src/web/minigames/hero-towers/weary'

const DIFFICULTIES = ['easy', 'normal', 'hard', 'expert'] as const
const field = (n = 60, tune: Partial<LevelDef> = {}) => {
  const e = new Engine({ ...getLevel(n), acts: undefined, waves: [{ groups: [{ kind: 'grunt', count: 1, gap: 1, delay: 900, path: 0 }] }], events: [], cameos: [], airdrops: false,
    towers: TOWER_ORDER, gold: 1e6, ...tune }, 5)
  e.callWave()
  e.lives = 1e9
  e.hero.unit.dead = true
  e.hero.respawnT = 1e9
  return e
}
const run = (e: Engine, seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds / STEP); i++) { e.step(); each?.() } }
const put = (e: Engine, kind: string, dist: number, { hp = 1e6, lateral = 0, ranked = false } = {}) => {
  const f = e.spawnEnemy(kind, 0, dist, lateral)
  f.hp = f.maxHp = hp
  f.ranked = ranked
  return f
}
const near = (a: number, b: number, why: string, by = .02) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${why}: ${a} is not ${b}`)
type Of<T extends GameEvent['t']> = Extract<GameEvent, { t: T }>

// ---------------------------------------------------------------- stepping out of a blow
/** A company of forty in ranks of five on its way, and whoever stands in its middle. */
const company = (n: number, tune: Partial<LevelDef> = {}) => {
  const e = field(n, { waves: [{ groups: [{ kind: 'orc', count: 40, gap: .55, delay: 0, path: 0, ranks: 5 }] }], ...tune })
  run(e, 11)
  for (const f of e.enemies) f.hp = f.maxHp = 1e7
  const men = e.enemies.filter(f => !f.dead).sort((a, b) => a.dist - b.dist)
  return { e, men, mid: men[Math.floor(men.length / 2)] }
}

test('a column leaps out of a circle it can see, takes less for it, and closes its ranks again', () => {
  const { e, men, mid } = company(60)
  const places = men.map(f => f.lateral), x = mid.x, z = mid.z
  e.evade!.warn(x, z, 2.4, .85)
  let far = 0
  run(e, .84, () => { far = Math.max(far, ...men.map(f => Math.hypot(f.aside, f.fore))) })
  const [ev] = e.events.filter((o): o is Of<'evade'> => o.t === 'evade')
  assert.ok(ev && ev.out >= 3, `${ev?.out} got out`)
  assert.ok(far > .3 && far <= EVADE.leap + .01, `${far} m`)
  const ducked = men.filter(f => e.evade!.ducking(f.id))
  assert.equal(ducked.length, ev.ducked)
  if (ducked.length) near(e.evade!.cover(ducked[0]), 1 - EVADE.duck, 'whoever ducks is spared a part')
  run(e, 2.5)
  for (const [i, f] of men.entries()) { near(f.aside, 0, 'beside his place'); near(f.fore, 0, 'ahead of his place'); assert.equal(f.lateral, places[i]) }
})

test('nobody dodges what comes without a warning, or twice in one breath, or while he is held', () => {
  const { e, men, mid } = company(80)
  const count = () => e.events.filter(o => o.t === 'evade').length
  e.evade!.warn(mid.x, mid.z, 2.4, EVADE.wits)
  run(e, .5)
  assert.equal(count(), 0, 'too quick for anybody')
  for (const f of men) f.stunT = .6
  e.evade!.warn(mid.x, mid.z, 1.2, .5)
  run(e, .45)
  assert.ok(men.every(f => f.aside === 0 && f.fore === 0), 'stunned men stay where they are')
  const again = company(80), { x, z } = again.mid
  again.e.evade!.warn(x, z, 2.4, .85)
  run(again.e, 1)
  const first = again.e.events.filter((o): o is Of<'evade'> => o.t === 'evade').reduce((t, o) => t + o.out + o.ducked, 0)
  const now = again.men.filter(f => (f.x - x) ** 2 + (f.z - z) ** 2 < 9)
  again.e.events.length = 0
  for (const f of now) again.e.evade!.warn(f.x, f.z, .5, .6)
  run(again.e, .5)
  const second = again.e.events.filter((o): o is Of<'evade'> => o.t === 'evade').reduce((t, o) => t + o.out + o.ducked, 0)
  assert.ok(first >= 5 && second < first, `${second} after ${first}: they are out of breath`)
})

test('bosses, flyers and the lone never dodge, the later chapters and harder settings are quicker to see it', () => {
  const e = field(80), ogre = put(e, 'orc', 12)
  assert.equal(e.evade!.watches(ogre), false, 'a man on his own')
  const bird = put(e, 'crow', 12, { ranked: true })
  assert.equal(e.evade!.watches(bird), false)
  const boss = put(e, 'orc', 12, { ranked: true })
  boss.def = { ...boss.def, boss: 1 }
  assert.equal(e.evade!.watches(boss), false)
  for (const d of DIFFICULTIES) for (let n = 2; n <= LEVEL_COUNT; n++) assert.ok(alertness(n, d) >= alertness(n - 1, d) && alertness(n, d) <= 1)
  assert.ok(alertness(1, 'normal') < .5 && alertness(LEVEL_COUNT, 'normal') === 1 && alertness(20, 'easy') < alertness(20, 'hard'))
  assert.equal(new Engine(getLevel(60, 'normal', false, true, true, true, true, true, true, false), 1).evade, null, 'released battles know nothing of it')
})

// ---------------------------------------------------------------- chevrons
test('whoever has marched for long wears chevrons: tougher, and better at one thing', () => {
  for (const kind of ['grunt', 'wolf', 'crow', 'shaman', 'knight', 'warlock', 'summoner', 'drummer']) {
    let last = 0
    for (let n = 1; n <= LEVEL_COUNT; n++) { const g = gradeOf(kind, n); assert.ok(g >= last && g - last <= 1); last = g }
    assert.equal(last, 3, `${kind} ends as an ace`)
  }
  assert.equal(gradeOf('grunt', 8), 0)
  assert.equal(gradeOf('grunt', 9), 1)
  const e = field(60), kind = 'grunt', def = seasonedDef(kind, 3), f = e.spawnEnemy(kind, 0, 5, 0)
  assert.equal(f.grade, 3)
  near(f.maxHp / new Engine({ ...e.level, veterans: undefined }, 5).spawnEnemy(kind, 0, 5, 0).maxHp, GRADES[3].hp, 'health', .01)
  assert.ok(def.armor > ENEMIES[kind].armor || def.speed > ENEMIES[kind].speed || (def.slowResist ?? 0) > (ENEMIES[kind].slowResist ?? 0))
  assert.equal(seasonedDef(kind, 0), ENEMIES[kind])
})

test('experience turns nobody into an enemy that asks for other towers, and casters cast better instead', () => {
  for (const [kind, def] of Object.entries(ENEMIES)) for (const grade of [1, 2, 3]) {
    const old = seasonedDef(kind, grade)
    if (def.armor < .4) assert.ok(old.armor < .4, `${kind} would ask for magic all of a sudden`)
    assert.equal(old.mr, def.mr, kind)
    assert.equal(!!old.flying, !!def.flying)
  }
  const heal = ENEMIES.shaman.heal!, hush = ENEMIES.warlock.disable!, call = ENEMIES.summoner.summon!
  assert.equal(perkOf('shaman'), 'craft')
  near(seasonedDef('shaman', 2).heal!.amount, heal.amount * (1 + 2 * PERK.craft), 'healing', .05)
  near(seasonedDef('warlock', 1).disable!.dur, hush.dur * (1 + PERK.craft), 'silence')
  near(seasonedDef('summoner', 3).summon!.cd, call.cd / (1 + 3 * PERK.craft), 'the next pair')
  assert.match(PERK_TEXT.craft(2)!.zh, /30%/)
})

test('a level names those who were promoted for it, once per chevron', () => {
  for (const kind of ['grunt', 'wolf', 'orc', 'bat']) {
    const at = Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1).filter(n => promoted(n, [kind, kind]).length)
    assert.equal(at.length, 3, `${kind} on ${at}`)
  }
  // Bosses, the pawns of an endless battle and side quests stay what they are.
  assert.ok(Object.entries(ENEMIES).filter(([, d]) => d.boss).every(([kind]) => gradeOf(kind, LEVEL_COUNT) === 0))
})

// ---------------------------------------------------------------- windups
const caster = (kind: string, seconds: number) => {
  const e = field(30), c = put(e, kind, 14, { hp: 1000 })
  c.rootT = 1e9
  const others = [13, 14.6, 15].map(d => { const o = put(e, 'grunt', d, { hp: 1000 }); o.hp = 500; o.rootT = 1e9; return o })
  let seen = 0
  run(e, seconds, () => { if (brewing(c)) seen += STEP })
  return { e, c, others, seen }
}
test('a healer gathers for a second before every wave, and only with somebody to heal', () => {
  const { e, c, others, seen } = caster('shaman', ENEMIES.shaman.heal!.cd + .5)
  assert.ok(others.some(o => o.hp > 500), 'the wave came')
  near(seen, BREW, 'seconds of windup', .15)
  for (const o of others) o.hp = o.maxHp
  c.hp = c.maxHp
  run(e, 12)
  const brew = brewing(c)
  assert.equal(brew, null, 'with everybody well it does not even begin')
  others[0].hp = 100
  run(e, .2)
  assert.equal(brewing(c)?.kind, 'heal')
})

test('one hard blow or a stun in that second spoils the spell and says which', () => {
  for (const how of ['blow', 'stun', 'scratch'] as const) {
    const e = field(30), c = put(e, 'shaman', 14, { hp: 1000 }), hurt = put(e, 'grunt', 14.5, { hp: 1000 })
    c.rootT = hurt.rootT = 1e9
    hurt.hp = 100
    for (let i = 0; i < 400 && !brewing(c); i++) e.step()
    assert.ok(brewing(c))
    run(e, .3)
    if (how === 'stun') e.stun(c, .2)
    else e.damage(c, c.maxHp * (how === 'blow' ? HARD_BLOW + .02 : .03), 'true', null, 0)
    const told = e.events.filter((o): o is Of<'spoil'> => o.t === 'spoil')
    run(e, .9)
    if (how === 'scratch') { assert.equal(told.length, 0); assert.ok(hurt.hp > 100, 'a scratch does not stop it') }
    else { assert.deepEqual(told.map(o => [o.kind, o.by]), [['heal', c.id]]); assert.equal(hurt.hp, 100, how) }
  }
})

test('released battles have no windups, and bosses keep the ones they had', () => {
  const e = field(30, { veterans: undefined }), c = put(e, 'shaman', 14, { hp: 1000 })
  c.rootT = 1e9
  run(e, 6)
  e.damage(c, 500, 'true', null, 0)
  assert.ok(!e.events.some(o => o.t === 'spoil'))
  assert.ok(brews(ENEMIES.shaman) && brews(ENEMIES.warlock) && brews(ENEMIES.summoner) && !brews(ENEMIES.medic))
  assert.ok(Object.values(ENEMIES).filter(d => d.boss).every(d => !brews(d)))
})

// ---------------------------------------------------------------- the dead
test('a body falls away from what struck it: a blast from its middle, an arrow from the archer, a spell in its place', () => {
  const kill = (more: object) => ({ t: 'kill', kind: 'grunt', x: 10, y: 0, z: 10, ...more }) as unknown as Of<'kill'>
  const blast = burstsOf([{ t: 'impact', x: 9, y: 0, z: 10, r: 2 } as unknown as GameEvent], { x: 0, z: 0 })
  const thrown = blowOf(kill({ towerKind: 'cannon', from: { x: 10, z: 0 } }), blast)
  assert.ok(thrown.blast && thrown.dx > .99 && Math.abs(thrown.dz) < .01, 'away from the blast, not from the tower')
  const shot = blowOf(kill({ towerKind: 'archer', from: { x: 10, z: 0 } }), [])
  assert.ok(!shot.blast && shot.dz > .99 && shot.force > 0)
  assert.equal(blowOf(kill({ towerKind: 'archer' }), []), NO_BLOW)
  const styles = new Set(Object.values(ENEMIES).filter(d => !d.boss).map(d => deathStyle(d)))
  assert.ok(styles.size >= 8, `${[...styles]}`)
})

test('the engine says where the blow came from that killed somebody', () => {
  const e = field(40), f = put(e, 'grunt', 14, { hp: 10 })
  const pad = e.level.map.pads.findIndex((_, i) => e.padState[i] === 'open')
  assert.ok(e.build(pad, 'archer'))
  const t = e.towers[pad]!
  e.damage(f, 100, 'true', t, 0)
  const ev = e.events.find((o): o is Of<'kill'> => o.t === 'kill')!
  assert.deepEqual(ev.from, { x: t.x, z: t.z })
})

// ---------------------------------------------------------------- something new on every level
test('every level of the campaign brings at least one kind of soldier nobody has met before, on every setting', () => {
  for (const d of DIFFICULTIES) {
    const met = new Set<string>()
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const kinds = new Set(getLevel(n, d).waves.flatMap(w => w.groups.map(g => g.kind))), fresh = [...kinds].filter(k => !met.has(k))
      assert.ok(fresh.some(k => !ENEMIES[k].boss), `level ${n} on ${d} brings nobody new`)
      for (const k of kinds) met.add(k)
    }
  }
})

test('the newcomers of a level stay in the army: they march again later, and from the middle of the campaign on no level goes without them', () => {
  const at = new Map<string, number[]>()
  for (let n = 1; n <= LEVEL_COUNT; n++) for (const k of new Set(getLevel(n).waves.flatMap(w => w.groups.map(g => g.kind)))) if (isTrick(k)) at.set(k, [...at.get(k) ?? [], n])
  for (const kind of TRICK_ORDER) {
    const levels = at.get(kind)
    assert.ok(levels, `${kind} never marches`)
    assert.equal(levels[0], TRICK_UNLOCK[kind], `${kind} marches first on ${levels[0]}`)
    if (TRICK_UNLOCK[kind] <= 70) assert.ok(levels.length >= 2, `${kind} marches only on ${levels}`)
  }
  for (let n = 29; n <= LEVEL_COUNT; n++) {
    const here = [...at.values()].filter(levels => levels.includes(n)).length
    assert.ok(here >= (n < 57 ? 2 : 10), `level ${n} has ${here} of them`)
  }
})

// ---------------------------------------------------------------- a difficulty that only rises
/** Health of a kind on a level: the middle one of all waves. */
const healthOn = (n: number, kind: string, difficulty: typeof DIFFICULTIES[number]) => {
  const e = new Engine(getLevel(n, difficulty)), all = e.level.waves.map((_, i) => e.healthIn(i, kind)).sort((a, b) => a - b)
  return all[all.length >> 1]
}

test('the same soldier is a little tougher on every level, on every setting, and never weaker again', () => {
  // How many of them come is measured. There is room for so many on a road, and some for the player to breathe.
  assert.equal(MASS.length, 20)
  for (const difficulty of DIFFICULTIES) for (let n = 1; n <= MASS.length; n++) {
    const men = getLevel(n, difficulty).waves.map(w => w.groups.reduce((t, g) => t + g.count, 0))
    assert.ok(Math.min(...men) >= 6 && Math.max(...men) <= 270, `level ${n} ${difficulty}: ${men}`)
  }
  for (let n = 2; n <= LEVEL_COUNT; n++) near(vigorOf(n, 'normal', true) - vigorOf(n - 1, 'normal', true), MIGHT, `the step to level ${n}`, 1e-9)
  for (const difficulty of DIFFICULTIES) {
    let most = 0
    const health = Array.from({ length: LEVEL_COUNT }, (_, i) => healthOn(i + 1, 'orc', difficulty))
    for (const [i, hp] of health.entries()) {
      // Where a wave is full or almost empty, its men make up for what numbers cannot do, but only by a few percent.
      assert.ok(hp > most * (difficulty === 'normal' ? .9 : .84), `level ${i + 1} ${difficulty}: ${hp} after ${most}`)
      if (i >= 10) assert.ok(hp > health[i - 10], `level ${i + 1} ${difficulty}: ${hp}, ten levels before ${health[i - 10]}`)
      most = Math.max(most, hp)
    }
    assert.ok(health[LEVEL_COUNT - 1] > health[0] * 5, difficulty)
  }
})

test('no soldier holds back what flies and a thousand rats are no harder than two hundred, so on the first levels the line grows fastest', () => {
  const men = (n: number, veterans: boolean, who: (kind: string) => boolean) => getLevel(n, 'normal', false, true, true, true, true, true, true, veterans).waves
    .flatMap(w => w.groups).reduce((t, g) => t + (!ENEMIES[g.kind].boss && who(g.kind) ? g.count : 0), 0)
  const flies = (kind: string) => !!ENEMIES[kind].flying, vermin = (kind: string) => !flies(kind) && isTiny(kind), line = (kind: string) => !flies(kind) && !isTiny(kind)
  let air = 0, small = 0
  for (let n = 1; n <= 20; n++) {
    const grown = (who: (kind: string) => boolean) => men(n, true, who) / men(n, false, who)
    if (men(n, false, line) < 20 || grown(line) < 1.4) continue
    if (men(n, false, flies) >= 12) { assert.ok(grown(flies) < grown(line) * .95, `level ${n}: ${grown(flies).toFixed(2)} times the flyers, ${grown(line).toFixed(2)} times the line`); air++ }
    if (men(n, false, vermin) >= 50) { assert.ok(grown(vermin) < grown(line) * .95, `level ${n}: ${grown(vermin).toFixed(2)} times the vermin, ${grown(line).toFixed(2)} times the line`); small++ }
  }
  assert.ok(air >= 3 && small >= 8, `${air} levels with flyers and ${small} with vermin compared`)
})

test('a boss who has fought for long runs out of breath: he bleeds more by the second and calls nobody', () => {
  const e = field(20), boss = put(e, 'rebelWarlord', 4)
  boss.rootT = 1e9
  const hurt = () => { const was = boss.hp; e.damage(boss, 100, 'true', null, 0); return was - boss.hp }
  const fresh = hurt(), calls = () => e.events.filter(ev => ev.t === 'ability' && ev.kind === 'summon').length
  boss.age = WEARY.after - 1
  boss.cds.summon = .5
  run(e, .9)
  assert.equal(boss.weary ?? 0, 0)
  assert.equal(calls(), 1, 'he still has the breath to shout')
  run(e, .3)
  assert.equal(e.events.filter(ev => ev.t === 'weary').length, 1, 'told once')
  boss.cds.summon = .1
  boss.age = WEARY.after + 50
  run(e, 1)
  assert.equal(calls(), 1, 'and now he has not')
  assert.equal(e.events.filter(ev => ev.t === 'weary').length, 1)
  near(hurt() / fresh, 1 + weariness(boss.age), 'every blow lands harder', .02)
  assert.equal(weariness(WEARY.after), 0)
  assert.equal(weariness(1e6), WEARY.most, 'up to a limit')
  // Troops do not tire, and neither did the bosses of released battles.
  const orc = put(e, 'orc', 4)
  orc.age = 1e4
  run(e, STEP)
  assert.equal(orc.weary, undefined)
  const old = field(20, { veterans: undefined }), then = put(old, 'rebelWarlord', 4)
  then.age = 1e4
  run(old, STEP)
  assert.equal(then.weary, undefined)
})

test('whoever calls for men waits until some of the last ones have fallen', () => {
  const e = field(40), caller = put(e, 'summoner', 6)
  caller.rootT = 1e9
  const own = () => e.enemies.filter(f => !f.dead && f.caller === caller.id)
  run(e, 60)
  while (callsAgain(caller, e.enemies)) e.step()
  const full = own().length
  assert.ok(full >= RETINUE && full < RETINUE + caller.def.summon!.count, `${full} men`)
  assert.ok(!callsAgain(caller, e.enemies))
  assert.equal(brewing(caller), null, 'no sign of a call that does not come')
  const calls = () => e.events.filter(ev => ev.t === 'ability' && ev.kind === 'summon').length, before = calls()
  for (const f of own().slice(0, full - RETINUE + 1)) e.damage(f, 1e9, 'true', null, 0)
  run(e, 2.5)
  assert.equal(calls(), before + 1, 'and then he calls again')
  // By the released rules there was no end to it.
  const old = field(40, { veterans: undefined }), then = put(old, 'summoner', 6)
  then.rootT = 1e9
  run(old, 60)
  assert.ok(old.enemies.filter(f => !f.dead && f.kind === then.def.summon!.kind).length > RETINUE + 4)
})

test('no castle is stormed by a handful: small fry run along where a few big ones would come alone', () => {
  for (let n = 4; n <= LEVEL_COUNT; n++) for (const difficulty of DIFFICULTIES) for (const [i, w] of getLevel(n, difficulty).waves.entries()) {
    const men = w.groups.reduce((t, g) => t + g.count, 0), least = Math.round(5 + n * .45)
    assert.ok(men >= least - Math.max(4, least * .25), `level ${n} ${difficulty} wave ${i + 1}: ${men} men, ${least} expected`)
  }
})

test('a thrower has only so many imps in his basket', () => {
  const thrown = (level: Parameters<typeof field>[1]) => {
    const e = field(40, level), thrower = put(e, 'hurler', 6)
    thrower.rootT = 1e9
    run(e, 60)
    const throws = e.events.filter((o): o is Of<'hurl'> => o.t === 'hurl')
    return [throws.length, throws.findIndex(o => o.last)]
  }
  assert.deepEqual(thrown({}), [BASKET, BASKET - 1], 'the last one says so')
  assert.ok(thrown({ veterans: undefined })[0] > BASKET, 'there was no end to them by the released rules')
})

test('nobody is thrown right in front of the gate, where no tower could stop him', () => {
  for (const [level, last] of [[{}, 10], [{ veterans: undefined }, 4]] as const) {
    const e = field(40, level), thrower = put(e, 'hurler', 6), end = e.paths[0].length
    thrower.rootT = 1e9
    const thrown = (from: number) => {
      thrower.dist = end - from
      thrower.cds.hurl = 0
      for (const f of e.enemies) if (f !== thrower) f.dead = true
      run(e, 1.2)
      return e.enemies.filter(f => !f.dead && f.kind === 'imp').map(f => end - f.dist)
    }
    assert.ok(thrown(30)[0] < 25, 'he throws ahead')
    const near = thrown(last + 3)
    assert.ok(near.length === 1 && near[0] > last - 2.5 && near[0] <= last + .01, `${near} from the gate, and no closer than ${last}`)
    assert.equal(thrown(last + 1).length, 0, 'and keeps them when he is there himself')
  }
})

test('bosses grow from level to level like their men, with no jumps that only a table knows of', () => {
  // What the same small and the same last boss would have on every level, without the part that comes from the map.
  const of = (n: number, last: boolean) => getLevel(n).hpMul * vigorOf(n, 'normal', true) * bossHealth(n, 1) * (last ? lastStand(n) : 1)
  for (const last of [false, true]) for (let n = 8; n <= 80; n++) {
    const step = of(n, last) / of(n - 1, last)
    assert.ok(step > 1 && step < 1.2, `level ${n}: a ${last ? 'last' : 'small'} boss has ${step.toFixed(2)} times the health of the one before`)
  }
  // The map adds to it or takes from it, but nobody meets a boss who takes four times the blows of yesterday's.
  for (let n = 2; n <= 80; n++) {
    const step = getLevel(n).bossHpMul / bossHealth(n, 1)
    assert.ok(step > .6 && step < 1.8, `level ${n}: the map makes it ${step.toFixed(2)}`)
    assert.equal(getLevel(n).finalHpMul, lastStand(n))
  }
  // The hero rests longer after each skill now, so on the whole a duel takes fewer blows than by the released rules.
  const mean = (f: (n: number) => number) => Math.exp(Array.from({ length: 80 }, (_, i) => Math.log(f(i + 1))).reduce((a, b) => a + b) / 80)
  const less = mean(n => getLevel(n).bossHpMul) / mean(n => getLevel(n, 'normal', false, true, true, true, true, true, true, false).bossHpMul)
  assert.ok(less > .6 && less < .9, `${less}`)
})
