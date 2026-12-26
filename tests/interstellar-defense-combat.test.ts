// The bodies of Interstellar Defense: who is pushed, who falls, who flies, and what a shield keeps off.
import assert from 'node:assert/strict'
import test from 'node:test'
import { DOWN, FALLEN, FLY, FRONT, HELD, LIVING, PLUNGE, RUSH, STAGGER, STAND, STEP, STUN } from '../src/web/minigames/interstellar-defense/crowd'
import { ARMS, armNumber, MAIN_ARM, MASS, unitById, unitIndex, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { fightOn } from '../src/web/minigames/interstellar-defense/lens'
import { H, W } from '../src/web/minigames/interstellar-defense/maps'
import type { RaceId, Side } from '../src/web/minigames/interstellar-defense/types'

/** An empty field without anybody at the bases. */
function field(map = 'causeway', drills: readonly { unit: string; rank: number }[] = [], races: readonly [RaceId, RaceId] = ['human', 'swarm']) {
  const setup = (race: RaceId, side: number) => ({ race, gold: 0, eco: 0, drills: drills.filter(d => unitById.get(d.unit)!.race === races[side]) })
  const battle = new Battle({ map, layout: 0, sides: [setup(races[0], 0), setup(races[1], 1)], calm: true }, 7)
  for (const site of battle.contest.sites) site.turrets.forEach(turret => { turret.gun = -1 })
  for (let i = 0; i < battle.crowd.top; i++) battle.crowd.remove(i)
  const [cx, cy] = battle.field.at(.5, 0)
  const put = (unit: string, side: Side, dx: number, dy = 0) => battle.crowd.spawn(unit, side, cx + dx, cy + dy)
  /** Only the bodies move; nobody thinks. */
  const drift = (seconds: number, watch?: () => void) => { for (let t = 0; t < seconds; t += STEP) { battle.time += STEP; battle.ticks++; battle.crowd.index(); battle.fields.step(); battle.skills.step(); battle.crowd.move(); battle.crowd.sweep(); watch?.() } }
  const run = (seconds: number, watch?: () => void) => { for (let t = 0; t < seconds; t += STEP) { battle.step(); watch?.() } }
  return { battle, crowd: battle.crowd, put, drift, run, cx, cy }
}

test('the same push makes a soldier fly, a shield guard stumble and a tank shrug', () => {
  const { crowd, put, drift, battle } = field(), ids = [put('trooper', 0, 0), put('aegis', 0, 0, 6), put('lynx', 0, 0, 12), put('titan', 0, 0, -8)]
  battle.crowd.index()
  for (const i of ids) crowd.shove(i, 1, 0, 8, .5)
  assert.deepEqual(ids.map(i => crowd.act[i]), [FLY, FLY, STAND, STAND].map((act, k) => k === 1 ? crowd.act[ids[1]] : act))
  assert.notEqual(crowd.act[ids[1]], STAND)
  const from = ids.map(i => crowd.x[i])
  drift(2.4)
  const way = ids.map((i, k) => crowd.x[i] - from[k])
  assert.ok(way[0] > 3.5 && way[0] > way[1] * 1.4, `a soldier flies farther: ${way.map(v => v.toFixed(2))}`)
  assert.ok(way[2] < .5 && way[3] < .1, 'vehicles and giants hardly move')
})
test('whoever is thrown lands, slides, gets up and fights on', () => {
  const { crowd, put, drift, battle } = field(), i = put('trooper', 0, 0), seen = new Set<number>()
  let high = 0
  battle.crowd.index(); crowd.shove(i, 1, 0, 10, .6)
  drift(4, () => { seen.add(crowd.act[i]); high = Math.max(high, crowd.z[i]) })
  assert.ok(high > .9 && high < 5, `it leaves the ground by ${high.toFixed(2)} m`)
  for (const act of [FLY, DOWN, 4, STAND]) assert.ok(seen.has(act), 'state ' + act)
  assert.equal(crowd.act[i], STAND)
  assert.equal(crowd.alive[i], LIVING)
})
test('nobody is juggled for ever', () => {
  const { crowd, put, drift, battle } = field(), i = put('trooper', 0, 0)
  crowd.hp[i] = crowd.max[i] = 1e6
  let up = 0, n = 0
  for (let k = 0; k < 60; k++) { battle.crowd.index(); crowd.shove(i, k & 1 ? 1 : -1, 0, 6, .5); drift(.25, () => { n++; if (crowd.act[i] === STAND || crowd.act[i] === STAGGER) up++ }) }
  assert.ok(up / n > .15, `on his feet for ${(up / n * 100).toFixed(0)} % of the time`)
})
test('a thrown body knocks over whoever it hits', () => {
  const { crowd, put, drift, battle } = field(), i = put('trooper', 0, 0), row = [0, .9, -.9].map(dy => put('trooper', 0, 3.4, dy))
  battle.crowd.index(); crowd.bySide[i] = 1; crowd.shove(i, 1, 0, 13, .16)
  let fell = false
  drift(1.2, () => { fell ||= row.some(j => crowd.act[j] === FLY || crowd.act[j] === DOWN) })
  assert.ok(fell && crowd.feats.bowled > 0)
})
test('over the brink there is no way back', () => {
  const { battle, crowd, drift } = field(), { field: land } = battle
  // A spot close to the edge of the land, with nothing but space for a good distance beyond it.
  let spot: [number, number, number, number] | null = null
  for (let way = .1; way < .9 && !spot; way += .01) for (let off = -40; off < 40 && !spot; off += .5) {
    const [x, y] = land.at(way, off), [ix, iy] = land.at(way, off - 2.4 * Math.sign(off))
    if (x > 2 && y > 2 && x < W - 2 && y < H - 2 && !land.rock[(iy | 0) * W + (ix | 0)] && [0, 2, 4, 6, 8, 10, 12].every(far => { const [fx, fy] = land.at(way, off + far * Math.sign(off)); return land.shore(fx, fy) > .2 })) spot = [ix, iy, x - ix, y - iy]
  }
  assert.ok(spot)
  const [x, y, dx, dy] = spot!, d = Math.hypot(dx, dy), i = crowd.spawn('trooper', 0, x, y)
  battle.crowd.index(); crowd.shove(i, dx / d, dy / d, 13, .4)
  let plunged = false
  drift(5, () => { plunged ||= crowd.act[i] === PLUNGE })
  assert.ok(plunged); assert.equal(crowd.alive[i], 0); assert.equal(battle.sides[0].stats.lost, 1)
})
test('a shield stops what comes from the front and nothing from behind', () => {
  const { crowd, put, battle } = field(), i = put('aegis', 0, 0), w = unitById.get('stinger')!.arms[0]
  crowd.face[i] = 0; battle.crowd.index()
  const { hp } = { hp: crowd.hp[i] }
  crowd.harm(i, 40, w, 1, -1, -1, 0)
  assert.equal(crowd.hp[i], hp); assert.ok(crowd.guard[i] < crowd.guardMax[i])
  const guard = crowd.guard[i]
  crowd.harm(i, 40, w, 1, -1, 1, 0)
  assert.equal(crowd.guard[i], guard); assert.ok(crowd.hp[i] < hp)
})
test('the shot meant for a rifleman ends in the shield of the guard before him', () => {
  const { battle, crowd, put } = field(), guard = put('aegis', 0, 0), rifle = put('trooper', 0, -1.6), enemy = put('stinger', 1, 9)
  crowd.face[guard] = 0; crowd.index()
  const { hp } = { hp: crowd.hp[rifle] }, from = battle.fight.from(enemy)
  crowd.face[enemy] = Math.PI
  for (let k = 0; k < 6; k++) battle.shots.fire(MAIN_ARM[unitIndex.get('stinger')!][0], { ...from, z: 1 }, rifle, null)
  for (let k = 0; k < 20; k++) { battle.time += STEP; battle.shots.step() }
  assert.equal(crowd.hp[rifle], hp); assert.ok(crowd.guard[guard] < crowd.guardMax[guard]); assert.ok(crowd.feats.blocked > 0)
})
test('drills make a shield stronger and wider, for those on the field as well', () => {
  const plain = field(), drilled = field('causeway', [{ unit: 'aegis', rank: 2 }]), a = plain.put('aegis', 0, 0), b = drilled.put('aegis', 0, 0)
  assert.ok(drilled.crowd.guardMax[b] > plain.crowd.guardMax[a] * 1.8)
  assert.ok(drilled.crowd.shieldWidth(b) > plain.crowd.shieldWidth(a) * 1.5)
})
test('guards who have learned it lock their shields, and a stampede breaks on them', () => {
  const charge = (rank: number) => {
    const { crowd, put, run } = field('causeway', [{ unit: 'aegis', rank }]), guards = [-1.8, -.6, .6, 1.8].map(dy => put('aegis', 0, -3, dy)), rhino = put('rhino', 1, 7)
    for (const i of guards) { crowd.face[i] = 0; crowd.hp[i] = crowd.max[i] = 1e5 }
    crowd.readyAt[rhino] = 0; crowd.hp[rhino] = crowd.max[rhino] = 1e5
    let rushed = false, stunned = false, thrown = 0
    const down = new Set<number>()
    run(4, () => { rushed ||= crowd.act[rhino] === RUSH; stunned ||= crowd.act[rhino] === STUN; for (const i of guards) if (crowd.act[i] === FLY && !down.has(i)) { down.add(i); thrown++ } })
    return { rushed, stunned, thrown }
  }
  const loose = charge(0), locked = charge(2)
  assert.ok(loose.rushed && locked.rushed)
  assert.ok(loose.thrown > 0, 'a loose row is broken'); assert.equal(loose.stunned, false)
  assert.ok(locked.stunned, 'the wall stands and the beetle reels')
})
test('a stampede throws a row of riflemen into the air', () => {
  const { crowd, put, run } = field(), row = [-2, -1, 0, 1, 2].map(dy => put('trooper', 0, -4, dy)), rhino = put('rhino', 1, 7), thrown = new Set<number>()
  crowd.readyAt[rhino] = 0; crowd.hp[rhino] = crowd.max[rhino] = 1e5
  run(3, () => { for (const i of row) if (crowd.act[i] === FLY) thrown.add(i) })
  assert.ok(thrown.size >= 2, `${thrown.size} in the air`)
})
test('a rocket hammer leaps into the crowd and scatters it', () => {
  const { crowd, put, run } = field('causeway', [{ unit: 'hammer', rank: 1 }]), hammer = put('hammer', 0, -7), crowdOf = [[0, 0], [.9, .4], [.3, -.9], [-.6, .7], [1.2, -.6]].map(([dx, dy]) => put('stinger', 1, dx, dy)), thrown = new Set<number>()
  crowd.readyAt[hammer] = 0; crowd.hp[hammer] = crowd.max[hammer] = 1e5
  let high = 0
  run(3, () => { high = Math.max(high, crowd.z[hammer]); for (const i of crowdOf) if (crowd.act[i] === FLY) thrown.add(i) })
  assert.ok(high > .8, 'it leaps'); assert.ok(thrown.size >= 2, `${thrown.size} thrown`)
})
test('a stag king picks somebody up and throws him', () => {
  const { crowd, put, run } = field(), stag = put('stag', 1, 0), prey = [-3, -3.4, -4].map((dx, k) => put('trooper', 0, dx, k - 1)), states = new Set<number>()
  crowd.readyAt[stag] = 0
  for (const i of prey) crowd.hp[i] = crowd.max[i] = 1e5
  let far = 0
  run(4, () => { for (const i of prey) { states.add(crowd.act[i]); if (crowd.act[i] === FLY) far = Math.max(far, Math.hypot(crowd.kx[i], crowd.ky[i])) } })
  assert.ok(states.has(HELD)); assert.ok(far > 6)
})
test('a dome stops shells from outside and lets its own fire out', () => {
  const { battle, crowd, put, cx, cy } = field(), inside = put('trooper', 0, 0), dome = battle.fields.raise({ side: 0, x: cx, y: cy, r: 6, hp: 1000 })
  crowd.index()
  const shell = armNumber({ kind: 'lob', look: 'shell', range: 200, every: 1, damage: 100, prey: 'both', splash: 3, speed: 30, push: 9 }), from = { side: 1, duty: FRONT, post: -1, by: -1, x: cx + 40, y: cy, z: 3, might: 1, force: 1, grade: 0, raze: 1 }
  battle.shots.fire(shell, from, -1, null, cx, cy)
  for (let k = 0; k < 90; k++) { battle.time += STEP; battle.shots.step() }
  assert.ok(dome.hp < 1000); assert.equal(crowd.hp[inside], crowd.max[inside])
  battle.shots.fire(shell, { ...from, side: 0, x: cx, y: cy }, -1, null, cx + 30, cy)
  const before = dome.hp
  for (let k = 0; k < 90; k++) { battle.time += STEP; battle.shots.step() }
  assert.equal(dome.hp, before)
})
test('the fallen stay for a while, are thrown about by blasts, and then make room', () => {
  const { battle, crowd, put, drift, cx, cy } = field(), i = put('trooper', 0, 0)
  crowd.hp[i] = 0; drift(.6)
  assert.equal(crowd.alive[i], FALLEN); assert.equal(battle.sides[0].count, 0)
  const from = crowd.x[i]
  battle.shots.quake(1, cx - 1, cy, 3, 50, 12, .6, null); drift(1.5)
  assert.ok(crowd.x[i] - from > 1, 'the blast carries it along')
  drift(8)
  assert.equal(crowd.alive[i], 0)
})
test('a flier that has been shot down goes up in flames once, however often its scrap is thrown about', () => {
  for (const [unit, race] of [['wasp', 'swarm'], ['dart', 'dark']] as const) {
    const { battle, crowd, put, drift } = field('causeway', [{ unit, rank: 3 }], ['human', race]), i = put(unit, 1, 0), crashed = battle.skills.crashed.bind(battle.skills)
    let bursts = 0
    battle.skills.crashed = j => { bursts++; crashed(j) }
    crowd.rank[i] = 3; crowd.hp[i] = 0; crowd.bySide[i] = 0
    drift(4)
    assert.equal(bursts, 1, unit)
    battle.crowd.index(); crowd.shove(i, 1, 0, 9, .6); assert.equal(crowd.act[i], FLY, unit + ' is thrown about like all the fallen'); drift(3)
    assert.equal(bursts, 1, unit); assert.equal(crowd.alive[i], FALLEN); drift(6); assert.equal(crowd.alive[i], 0, unit + ' makes room')
  }
})
test('whoever drives turns round on the spot when the way leads backwards', () => {
  for (const unit of ['lynx', 'titan']) {
    const { crowd, put, run, battle } = field(), i = put(unit, 0, 0), [ax, ay] = battle.field.ahead[0], back = Math.atan2(-ay, -ax), x = crowd.x[i], y = crowd.y[i]
    crowd.heading[i] = crowd.face[i] = back
    run(9)
    assert.ok((crowd.x[i] - x) * ax + (crowd.y[i] - y) * ay > 4, `${unit} has come ${((crowd.x[i] - x) * ax + (crowd.y[i] - y) * ay).toFixed(1)} m`)
  }
})
test('one can look across a chasm, but nobody walks over it', () => {
  let chasms = 0
  for (const map of ['causeway', 'crater', 'canopy', 'shards']) {
    const { battle: { crowd, field: { rock } } } = field(map)
    for (let y = 2; y < H - 2; y += 3) for (let x = 2; x < W - 12; x++) {
      const row = Array.from({ length: 9 }, (_, k) => y * W + x + k)
      if (rock[row[0]] || rock[row[8]] || !row.slice(2, 7).every(c => rock[c] && !crowd.wall[c]) || row.some(c => crowd.wall[c])) continue
      chasms++
      assert.ok(crowd.sees(x + .5, y + .5, x + 8.5, y + .5)); assert.ok(!crowd.walks(x + .5, y + .5, x + 8.5, y + .5))
    }
  }
  assert.ok(chasms > 5, `${chasms} chasms`)
})

test('a free place promises what its taker gets, however strong it was before', () => {
  for (const sky of [undefined, 'relics'] as const) {
    const battle = new Battle({ map: 'crater', layout: 0, ...sky && { sky }, sides: [{ race: 'human', gold: 0, eco: 0 }, { race: 'swarm', gold: 0, eco: 0 }] }, 3), { contest } = battle, take = (contest as unknown as { capture(site: typeof contest.sites[number], side: Side): void }).capture.bind(contest)
    for (const site of contest.sites) {
      site.level = 3; const promised = contest.gives(site)
      take(site, 0); assert.equal(contest.gives(site), promised, `${site.def.id} under the sky ${sky}`); assert.equal(site.level, sky === 'relics' ? 2 : 1)
    }
  }
})
test('a battle runs the same way twice, watched or not', () => {
  const play = (drawing: boolean) => {
    const battle = new Battle({ map: 'shards', layout: 3, sides: [{ race: 'human', gold: 900, eco: 1, ready: [{ role: 'line' }, { role: 'assault' }] }, { race: 'swarm', gold: 900, eco: 1, ready: [{ role: 'line' }, { role: 'assault' }] }] }, 11)
    battle.drawing = drawing
    for (let k = 0; k < 1500; k++) battle.step()
    let sum = 0
    for (let i = 0; i < battle.crowd.top; i++) sum += battle.crowd.x[i] * (i + 1) + battle.crowd.hp[i] + battle.crowd.act[i]
    return [sum, battle.sides[0].stats.lost, battle.sides[1].stats.lost, battle.front]
  }
  assert.deepEqual(play(false), play(true))
})
test('every kind of unit has a skill with four descriptions, a weight and a weapon that reaches', () => {
  for (const unit of UNITS) {
    assert.ok(unit.arms.length && MASS[unitIndex.get(unit.id)!] > 0, unit.id)
    if (unit.race === 'neutral' || unit.minor) continue
    assert.notEqual(unit.skill.kind, 'none', unit.id); assert.equal(unit.skill.gives.length, 4)
    for (const text of [unit.name, unit.tip, unit.skill.name, ...unit.skill.gives]) assert.ok(text.zh && text.en, unit.id)
  }
  assert.ok(ARMS.length > UNITS.length)
})
test('the camera at the front looks at a fight, not at the empty ground between two of them', () => {
  const { battle, crowd, cx, cy } = field(), brawl = (at: number, many: number) => { for (let k = 0; k < many; k++) for (const side of [0, 1] as const) crowd.aiming[crowd.spawn(side ? 'stinger' : 'trooper', side, cx + at + side * 3, cy + k - many / 2)] = 1 }
  brawl(-50, 8); brawl(50, 10)
  const big = fightOn(battle, 0)
  assert.ok(Math.abs(big.x - (cx + 51.5)) < 3 && Math.abs(big.y - cy) < 3, `it looks at the bigger one, not at ${big.x.toFixed(0)}`)
  const small = fightOn(battle, 0, { x: cx - 50, y: cy })
  assert.ok(Math.abs(small.x - (cx - 48.5)) < 3, 'and stays with the one it has been watching, unless much more goes on elsewhere')
  brawl(50, 14)
  assert.ok(fightOn(battle, 0, { x: cx - 50, y: cy }).x > cx)
})
