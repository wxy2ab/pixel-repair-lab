import assert from 'node:assert/strict'
import test from 'node:test'
import { Commander, playOut } from '../src/web/minigames/star-claw/commander'
import { RACES, unitById, UNITS } from '../src/web/minigames/star-claw/content'
import { FRONT, GUARD, HOLD } from '../src/web/minigames/star-claw/crowd'
import { Battle, BURNING, STEP, STORM } from '../src/web/minigames/star-claw/engine'
import { MAPS } from '../src/web/minigames/star-claw/maps'
import { zoneOf } from '../src/web/minigames/star-claw/placement'
import { GARRISON } from '../src/web/minigames/star-claw/sites'
import { SKIES } from '../src/web/minigames/star-claw/sky'
import { NEUTRAL, type BattleConfig, type RaceId, type Side, type SideSetup, type SkyId } from '../src/web/minigames/star-claw/types'

function field(sky?: SkyId, a: Partial<SideSetup> = {}, b: Partial<SideSetup> = {}, change: Partial<BattleConfig> = {}, seed = 7) {
  const side = (race: RaceId, extra: Partial<SideSetup>): SideSetup => ({ race, gold: 0, eco: 0, ...extra })
  return new Battle({ map: 'rift', sides: [side('human', a), side('swarm', b)], sky, ...change }, seed)
}
const troop = (battle: Battle, side: Side, unit: string, n: number, x: number, y: number) => { for (let k = 0; k < n; k++) battle.crowd.spawn(unit, side, x + Math.cos(k * 2.4) * Math.sqrt(k) * .6, y + Math.sin(k * 2.4) * Math.sqrt(k) * .6, FRONT, -1) }
const strength = (battle: Battle, side: number, duty?: number, post?: number) => { const { crowd } = battle; let sum = 0; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side && (duty === undefined || crowd.duty[i] === duty) && (post === undefined || crowd.post[i] === post)) sum += crowd.strength(i); return sum }
/** Everything the sky says while so many seconds go by. */
function listen(battle: Battle, seconds: number, each?: () => void) {
  const heard: { at: number; k: string; id: string; x: number; y: number; side: number; n: number }[] = []
  battle.drawing = true
  for (let i = 0; i < seconds / STEP && battle.winner === null; i++) { battle.step(); each?.(); for (const e of battle.fx) if (e.k === 'omen' || e.k === 'crate' || e.k === 'strike') heard.push({ at: battle.time, k: e.k, id: e.id ?? '', x: e.x, y: e.y, side: e.side, n: e.a ?? 0 }); battle.fx.length = 0 }
  return heard
}
/** Two armies that face each other in the middle and do not die. */
function standoff(battle: Battle, mine = 40, theirs = 40) {
  troop(battle, 0, 'rifle', mine, ...battle.field.at(.47)); troop(battle, 1, 'spit', theirs, ...battle.field.at(.53))
  const { crowd } = battle
  for (let i = 0; i < crowd.top; i++) if (crowd.side[i] < 2) crowd.hp[i] = crowd.max[i] = 1e6
}
const wounds = (battle: Battle, side: number) => { const { crowd } = battle; let sum = 0; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side) sum += crowd.max[i] - crowd.hp[i]; return sum }

test('every sky has a name, a word about it, and a rhythm one can follow', () => {
  for (const sky of SKIES) {
    assert.ok(sky.name.zh.length >= 2 && sky.tip.zh.length >= 14 && sky.tip.en.length >= 30, sky.id)
    const battle = field(sky.id)
    assert.equal(battle.sky.def, sky)
    if (!sky.beat) { assert.equal(battle.sky.next, Infinity); assert.equal(battle.sky.clock, 0); continue }
    let last = 0
    const [first, , lasts] = sky.beat
    while (battle.time < first - .2) { battle.step(); assert.ok(battle.sky.clock >= last - 1e-9); last = battle.sky.clock }
    assert.ok(last > .95 && !battle.sky.on && battle.sky.left < .3, sky.id)
    for (let k = 0; k < 8; k++) battle.step()
    assert.equal(battle.sky.on, lasts > 0, sky.id)
  }
  assert.equal(field().sky.def, null)
})

test('stones fall on both armies alike, and only after a warning', () => {
  const battle = field('belt')
  standoff(battle)
  const heard = listen(battle, 90), warned = heard.filter(e => e.k === 'omen'), hits = heard.filter(e => e.k === 'strike')
  assert.ok(warned.length >= 5 && hits.length >= 5)
  hits.forEach((hit, k) => { assert.ok(hit.at - warned[k].at > 1.4 && Math.hypot(hit.x - warned[k].x, hit.y - warned[k].y) < .1); assert.equal(hit.side, NEUTRAL) })
  // Near the line, wherever it is.
  for (const { x, y } of hits) { const { field: f } = battle, c = Math.floor(y) * 196 + Math.floor(x); assert.ok(Math.abs(f.way[c] - battle.front) < .2, `${x} ${y}`) }
})

test('a flare speeds both armies up, dust takes their sight', () => {
  const fire = (sky: SkyId | undefined) => { const battle = field(sky); standoff(battle); if (sky) battle.sky.next = 0; listen(battle, 10); return [wounds(battle, 0), wounds(battle, 1)] }
  const [calm, hot] = [fire(undefined), fire('flare')]
  for (const side of [0, 1]) assert.ok(hot[side] > calm[side] * 1.2, `side ${side}: ${hot[side].toFixed(0)} against ${calm[side].toFixed(0)}`)
  const battle = field('dust')
  battle.sky.next = 0
  battle.step()
  assert.ok(battle.sky.sight < .8 && battle.sky.on)
  battle.sky.until = 0
  assert.equal(battle.sky.sight, 1)
})

test('an ion storm only strikes what flies', () => {
  const battle = field('ion')
  battle.sky.next = 0
  for (const { side, race } of battle.sides) for (const role of ['wings', 'infantry']) troop(battle, side, race.builds.find(b => b.role === role)!.troops![0].unit, 12, ...battle.field.at(side ? .9 : .1))
  const { crowd } = battle, whole = [...crowd.hp.slice(0, crowd.top)]
  const heard = listen(battle, 5)
  assert.ok(heard.filter(e => e.id === 'bolt').length >= 6)
  assert.deepEqual([...new Set(heard.filter(e => e.id === 'bolt').map(e => e.side))].sort(), [0, 1])
  let struck = 0
  for (let i = 0; i < whole.length; i++) if (crowd.side[i] < 2) { if (UNITS[crowd.type[i]].armor === 'air') struck += Number(!crowd.alive[i] || crowd.hp[i] < whole[i]); else assert.equal(crowd.hp[i], whole[i]) }
  assert.ok(struck >= 5)
})

test('a capsule goes to whoever pushes past it, and there are three kinds of them', () => {
  const battle = field('cargo', { eco: 1 }, { eco: 1 })
  standoff(battle, 120, 6)
  const heard = listen(battle, 170, () => { for (const pod of battle.sky.pods) if (pod.at < battle.time) assert.ok(pod.progress >= 0 && pod.progress <= 1) }), opened = heard.filter(e => e.k === 'crate')
  assert.ok(opened.length >= 2, `${opened.length} opened`)
  assert.ok(opened.every(e => e.side === 0), 'the stronger side takes them')
  assert.equal(opened[0].id, 'gold')
  assert.ok(opened[0].n > 80)
  // Where nobody has the upper hand it stays closed.
  const even = field('cargo')
  standoff(even, 60, 60)
  assert.equal(listen(even, 80).filter(e => e.k === 'crate').length, 0)
  assert.ok(even.sky.pods.length >= 1)
})

test('rich and lean worlds change what everybody earns, a dying star hurries', () => {
  const plain = field(undefined, { eco: 1 }), rich = field('rich', { eco: 1 }), lean = field('lean', { eco: 1 }), nova = field('nova')
  assert.ok(Math.abs(rich.income(0) / plain.income(0) - 1.25) < .01 && Math.abs(lean.income(0) / plain.income(0) - .55) < .01)
  assert.deepEqual([plain.sky.storm, plain.sky.burning], [STORM, BURNING])
  assert.ok(nova.sky.storm < STORM && nova.sky.burning < BURNING)
  nova.time = nova.sky.burning + 1
  for (let k = 0; k < 60; k++) nova.step()
  assert.ok(nova.sides.every(own => own.core.hp < own.core.max))
  // For lessons nothing burns, however long somebody takes to read.
  const calm = field(undefined, {}, {}, { calm: true })
  calm.time = 2000
  for (let k = 0; k < 60; k++) calm.step()
  assert.ok(calm.winner === null && calm.sides.every(own => own.core.hp === own.core.max))
})

test('waking relics: more guards, and a place taken from them starts at level 2', () => {
  const plain = field(), awake = field('relics')
  assert.ok(strength(awake, NEUTRAL, GUARD) > strength(plain, NEUTRAL, GUARD) * 1.4)
  const site = awake.contest.sites[0], { crowd } = awake
  for (let i = 0; i < crowd.top; i++) if (crowd.side[i] === NEUTRAL && crowd.post[i] === 0) crowd.hp[i] = -1
  for (const turret of [...site.turrets]) awake.batter(turret, 1e9, 0)
  crowd.spawn('titan', 0, site.x + 4, site.y, 2, 0)
  for (let k = 0; k < 15 * 15 && site.owner !== 0; k++) awake.step()
  assert.equal(site.owner, 0); assert.equal(site.level, 2); assert.equal(site.turrets.length, 2)
})

test('a side can start with buildings and places of its own', () => {
  for (const { id: map } of MAPS) for (const { id: race } of RACES) {
    const kind = new Battle({ map, layout: 3, sides: [{ race, gold: 0, eco: 1 }, { race, gold: 0, eco: 1 }] }, 1).contest.sites[0].def.id
    const battle = new Battle({ map, layout: 3, sides: [{ race, gold: 0, eco: 1 }, { race, gold: 0, eco: 1, core: 3, ready: [{ role: 'infantry', level: 2 }, { role: 'infantry', special: true }, { role: 'missile', level: 3 }, { role: 'fleet' }, { role: 'arms' }], holds: [{ kind, level: 2 }] }] }, 1), [, foe] = battle.sides
    const own = battle.structs.filter(s => s.side === 1 && s.def)
    assert.deepEqual(own.map(s => [s.def!.role, s.level, s.special]), [['infantry', 2, false], ['infantry', 1, true], ['missile', 3, false], ['fleet', 1, false], ['arms', 1, false]], `${map} ${race}`)
    assert.equal(foe.given, 5)
    for (const s of own) assert.ok(Math.hypot(s.x - foe.core.x, s.y - foe.core.y) <= zoneOf(battle, 1))
    const site = battle.contest.sites.find(s => s.owner === 1)!
    assert.equal(battle.contest.sites.filter(s => s.owner === 1).length, 1)
    assert.ok(site.def.id === kind && site.level === 2 && site.turrets.length === 2 && site.turrets.every(t => t.side === 1))
    assert.ok(site.force > GARRISON[1] * .4 && site.force <= GARRISON[1] * .6 + 3, `${site.force} in the garrison`)
    assert.equal(strength(battle, NEUTRAL, GUARD, site.index), 0)
    // It is the nearest one of its kind, and nothing of all that is the other side's.
    for (const other of battle.contest.sites) if (other.def.id === kind) assert.ok(battle.field.far(1, site.index) <= battle.field.far(1, other.index) + .01)
    assert.equal(battle.structs.filter(s => s.side === 0 && s.def).length, 0)
  }
})

test('the garrison of a place held from the start defends it', () => {
  const battle = field(undefined, {}, { holds: [{ kind: 'ore' }] }), site = battle.contest.sites.find(s => s.owner === 1)!
  for (let k = 0; k < 6; k++) battle.crowd.spawn('rifle', 0, site.x + 14, site.y + k, 2, site.index)
  for (let k = 0; k < 40; k++) battle.step()
  assert.ok(strength(battle, 1, HOLD, site.index) > 10)
})

test('what a battle does without cannot be built, cast or bought by anybody, and generals cope with it', () => {
  const closed = ['wings', 'fleet', 'beam', 'siege', 'doom', 'mend', 'resort'] as const, battle = field(undefined, { gold: 1e5, eco: 1, core: 6 }, { gold: 1e5, eco: 1, core: 6 }, { closed })
  for (const own of battle.sides) {
    for (const def of own.race.builds) assert.equal(battle.build(own.side, def.id), (closed as readonly string[]).includes(def.role) ? 'closed' : null, def.id)
    assert.deepEqual(own.tactics.map(o => o.def.effect), ['strike', 'drop', 'frenzy'])
    assert.equal(battle.cast(own.side, own.race.tactics[3].id), 'unknown')
    assert.equal(battle.resortState(own.side), 'closed')
  }
  const fight = new Battle({ map: 'ice', layout: 4, closed, sides: [{ race: 'dark', gold: 320, eco: 1 }, { race: 'radiant', gold: 320, eco: 1 }] }, 3)
  const result = playOut(fight, [new Commander(fight, 0, { seed: 1 }), new Commander(fight, 1, { seed: 2 })], 120)
  assert.ok(result.made.every(n => n > 200))
  assert.ok(fight.structs.every(s => !s.def || !(closed as readonly string[]).includes(s.def.role)))
})

test('the same seed gives the same sky', () => {
  const play = () => { const battle = field('cargo', { eco: 1 }, { eco: 1 }); standoff(battle, 80, 20); return listen(battle, 60).map(e => `${e.at.toFixed(2)} ${e.k} ${e.id} ${e.x.toFixed(3)} ${e.y.toFixed(3)}`) }
  assert.deepEqual(play(), play())
  assert.ok(unitById.get('drone')!.armor === 'air')
})
