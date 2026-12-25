// What makes the five races of Interstellar Defense different: the tricks that only one of them has, and whether they do what their descriptions say.
import assert from 'node:assert/strict'
import test from 'node:test'
import { DIG, DOWN, FLY, LIVING, STAND, STEP, STUN } from '../src/web/minigames/interstellar-defense/crowd'
import { ARMS, MAIN_ARM, RACES, unitById, unitIndex, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import type { RaceId, Side } from '../src/web/minigames/interstellar-defense/types'

/** A quiet field with nobody at the bases. The first race stands on the left. */
function field(races: readonly [RaceId, RaceId], drills: Readonly<Record<string, number>> = {}, radar = false, seed = 7) {
  const setup = (race: RaceId) => ({ race, gold: 0, eco: 0, drills: Object.entries(drills).filter(([unit]) => unitById.get(unit)!.race === race).map(([unit, rank]) => ({ unit, rank })) })
  const battle = new Battle({ map: 'causeway', layout: 0, sides: [setup(races[0]), { ...setup(races[1]), ready: radar ? [{ role: 'radar' }] : [] }], calm: true }, seed), { crowd } = battle
  for (const site of battle.contest.sites) site.turrets.forEach(turret => { turret.gun = -1 })
  for (let i = 0; i < crowd.top; i++) crowd.remove(i)
  // Gifts are for whole armies; here everybody shows only what he can do himself.
  for (const own of battle.sides) own.gifted = false
  const [cx, cy] = battle.field.at(.5, 0)
  const put = (unit: string, side: Side, dx: number, dy = 0, tough = false) => { const i = crowd.spawn(unit, side, cx + dx, cy + dy); crowd.readyAt[i] = 0; if (tough) crowd.hp[i] = crowd.max[i] = 1e5; return i }
  const run = (seconds: number, watch?: () => void) => { for (let t = 0; t < seconds; t += STEP) { battle.step(); watch?.() } }
  return { battle, crowd, put, run, cx, cy }
}
const row = (n: number, gap = 1) => Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * gap)

test('poppers mixed into an exchange of fire send a good part of a platoon flying, and do not survive it', () => {
  // Three fights each; out of 48 riflemen in all.
  const rush = (rank: number, poppers: number) => {
    let flown = 0, left = 0
    for (const seed of [7, 8, 9]) {
      const { crowd, put, run } = field(['swarm', 'human'], { popper: rank }, false, seed), men = Array.from({ length: 16 }, (_, k) => put('trooper', 1, 6 + (k >> 3) * 1.2, (k % 8 - 3.5) * 1.1)), thrown = new Set<number>(), kind = unitIndex.get('popper')!
      for (let k = 0; k < 14; k++) put('stinger', 0, -6 - (k >> 3) * 1.2, (k % 8 - 3.5) * 1.1)
      for (let k = 0; k < poppers; k++) put('popper', 0, -4, (k - 3.5) * 1.1)
      run(8, () => { for (const i of men) if (crowd.act[i] === FLY) thrown.add(i) })
      flown += thrown.size
      for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.type[i] === kind) left++
    }
    return { flown, left }
  }
  const none = rush(0, 0), plain = rush(0, 8), drilled = rush(3, 8)
  assert.equal(none.flown, 0); assert.ok(plain.flown >= 14, `${plain.flown} thrown`); assert.ok(drilled.flown >= 30 && drilled.flown > plain.flown, `${drilled.flown} with all drills, ${plain.flown} without`)
  assert.equal(plain.left + drilled.left, 0)
})
test('a digger goes below the front row and comes up under whoever stands behind it', () => {
  const { crowd, put, run, cx } = field(['swarm', 'human'], { digger: 2 }), digger = put('digger', 0, -9, 0, true), wall = row(5, 1.2).map(dy => put('aegis', 1, 0, dy, true)), gun = put('cannon', 1, 6, 0, true)
  let dug = false, up = 0
  run(6, () => { dug ||= crowd.act[digger] === DIG; if (dug && !up && crowd.act[digger] === STAND) up = crowd.x[digger] })
  assert.ok(dug, 'it digs in'); assert.ok(up > cx + 2.5, `it comes up behind the shields, ${(up - cx).toFixed(1)} m beyond them`)
  assert.ok(crowd.hp[gun] < crowd.max[gun], 'and under the gun')
  assert.equal(wall.length, 5)
})
test('a brood mother keeps sending out hatchlings, who do not live long', () => {
  const { battle, crowd, put, run } = field(['swarm', 'human']), mother = put('brood', 0, -8, 0, true), larva = unitIndex.get('larva')!
  put('titan', 1, 6, 0, true)
  let most = 0
  run(12, () => { let n = 0; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.type[i] === larva) n++; most = Math.max(most, n) })
  assert.ok(most >= 4, `${most} at once`); assert.equal(crowd.alive[mother], LIVING); assert.ok(battle.sides[0].count >= 1)
})
test('a splitter breaks into little ones who go on fighting', () => {
  const { battle, crowd, put, run } = field(['meteor', 'human'], { splitter: 3 }), splitter = put('splitter', 0, 0), shard = unitIndex.get('shard')!
  run(.3); crowd.harm(splitter, 1e5, null, 1, -1, -1, 0); run(.6)
  let shards = 0
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.type[i] === shard && crowd.side[i] === 0) shards++
  assert.equal(shards, 5); assert.equal(battle.sides[0].count, 5)
})
test('a raiser throws up a wall of pillars that stops whoever follows', () => {
  const { battle, crowd, put, run } = field(['meteor', 'human'], { raiser: 3 }), thrown = new Set<number>()
  put('raiser', 0, -8, 0, true)
  const men = row(6, 1.1).map(dy => put('hammer', 1, 4, dy, true))
  let most = 0, inside = 0
  run(6, () => {
    const { pillars } = battle.fields
    most = Math.max(most, pillars.length)
    for (const i of men) { if (crowd.act[i] === FLY) thrown.add(i); else if (crowd.act[i] === STAND && pillars.some(p => battle.time > p.born + .5 && Math.hypot(crowd.x[i] - p.x, crowd.y[i] - p.y) < p.r * .6)) inside++ }
  })
  assert.ok(most >= 5, `${most} pillars`); assert.ok(thrown.size >= 1, 'somebody was standing on them'); assert.equal(inside, 0, 'nobody walks through a pillar')
  // Without anybody to raise new ones they crumble again.
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i)
  run(10)
  assert.equal(battle.fields.pillars.length, 0)
})
test('pillars lift a tank off its tracks, hold it and pierce its belly; a giant shakes them off sooner', () => {
  const caged = (unit: string) => {
    const { battle, crowd, put, run } = field(['meteor', 'human'], { raiser: 1 }), one = put(unit, 1, 5, 0, true), before = crowd.hp[one]
    put('raiser', 0, -7, 0, true)
    let held = 0, stones = 0, lost = 0
    run(6, () => { if (crowd.act[one] === STUN) held += STEP; stones = Math.max(stones, battle.fields.pillars.length); lost = Math.max(lost, before - crowd.hp[one]) })
    return { held, stones, lost }
  }
  const tank = caged('lynx'), giant = caged('titan')
  assert.ok(tank.stones >= 6, `${tank.stones} pillars around it`); assert.ok(tank.held > 2 && tank.held < 3, `held for ${tank.held.toFixed(1)} s`); assert.ok(tank.lost > giant.lost * 1.5, `${tank.lost.toFixed(0)} against ${giant.lost.toFixed(0)}`)
  assert.ok(giant.held > 1 && giant.held < tank.held * .8, `the giant for ${giant.held.toFixed(1)} s`)
})
test('no dome of light stops a sniper, and missiles crack one much sooner than bullets do', () => {
  const shot = (unit: string) => {
    const { battle, crowd, put, run, cx, cy } = field(['human', 'radiant']), prey = put('archer', 1, 12), dome = battle.fields.raise({ side: 1, x: cx + 12, y: cy, r: 5, hp: 4000 })
    crowd.cool[prey] = 99; put(unit, 0, -4, 0, true)
    run(8, () => { crowd.cool[prey] = 99 })
    return { dead: crowd.alive[prey] !== LIVING, dome: 4000 - dome.hp }
  }
  const sniper = shot('sniper'), rifle = shot('trooper'), missile = shot('rocketeer')
  assert.ok(sniper.dead, 'the bullet goes right through'); assert.equal(sniper.dome, 0)
  assert.ok(rifle.dome > 0, 'the bullets end at the dome'); assert.ok(missile.dome > rifle.dome * 2, `${missile.dome.toFixed(0)} against ${rifle.dome.toFixed(0)}`)
})
test('the wave of a monk pushes a whole row back and mends friends on its way', () => {
  const { crowd, put, run, cx } = field(['radiant', 'human'], { monk: 2 }), friend = put('archer', 0, -4.5, .3), men = row(5, .8).map(dy => put('trooper', 1, 0, dy, true))
  put('monk', 0, -6, 0, true); crowd.hp[friend] = crowd.max[friend] * .3
  let back = 0, healed = 0
  run(4, () => { back = Math.max(back, men.reduce((sum, i) => sum + crowd.x[i] - cx, 0) / men.length); healed = Math.max(healed, crowd.hp[friend] / crowd.max[friend]) })
  assert.ok(back > 1.5, `pushed back by ${back.toFixed(1)} m`); assert.ok(healed > .4, `the friend is at ${(healed * 100).toFixed(0)} %`)
})
test('a clear mirror sends bullets back to whoever fired them', () => {
  const { crowd, put, run } = field(['radiant', 'human'], { mirror: 3 }), mirror = put('mirror', 0, 0, 0, true), men = row(6, .9).map(dy => put('trooper', 1, 10, dy, true))
  crowd.guard[mirror] = crowd.guardMax[mirror] = 1e6
  run(8)
  // The mirror itself carries a short blade: whatever hurts them from ten metres away is their own fire.
  assert.ok(men.some(i => crowd.hp[i] < crowd.max[i]), 'some of it comes back')
  assert.ok(crowd.feats.deflected > 0)
})
test('a kindler sets the fallen back on their feet', () => {
  const { battle, crowd, put, run } = field(['radiant', 'human'], { kindler: 3 }), fallen = put('archer', 0, -2)
  put('kindler', 0, -6, 0, true); run(.2)
  crowd.harm(fallen, 1e5, null, 1, -1, -1, 0)
  let down = false
  run(6, () => { down ||= crowd.alive[fallen] !== LIVING })
  assert.ok(down); assert.equal(crowd.alive[fallen], LIVING); assert.equal(battle.sides[0].count, 2)
})
test('a hijacked soldier fights for the other side for a while and then remembers who he is', () => {
  const { battle, crowd, put, run } = field(['dark', 'human'], { hacker: 3 }), man = put('titan', 1, 6, 0, true)
  // A guard in front, or the hook would never get a hold.
  put('magnet', 0, -2, 0, true); put('hacker', 0, -5, 0, true)
  let turned = 0
  run(6, () => { if (crowd.side[man] === 0) turned += STEP })
  assert.ok(turned > 1, 'even a giant changes sides'); assert.equal(crowd.home[man], 1)
  for (let i = 0; i < crowd.top; i++) if (i !== man && crowd.alive[i] === LIVING) crowd.remove(i)
  run(12)
  assert.equal(crowd.side[man], 1); assert.equal(battle.sides[1].count, 1)
})
test('the hook of a hijacker needs a second, and whoever hits him hard meanwhile breaks the line', () => {
  const turned = (blow: number) => {
    const { crowd, put, run } = field(['dark', 'human']), man = put('trooper', 1, 6), hacker = put('hacker', 0, -5)
    // Nobody fights here: this is only about the hook.
    crowd.cool[man] = crowd.cool[hacker] = 99
    let since = -1, at = -1, time = 0
    run(2, () => { time += STEP; crowd.cool[man] = crowd.cool[hacker] = 99; if (since < 0 && crowd.skillAt[hacker] > 0) { since = time; if (blow) crowd.hp[hacker] -= crowd.max[hacker] * blow } if (at < 0 && crowd.side[man] === 0) at = time })
    assert.ok(since > 0, 'he throws it at once')
    return at < 0 ? -1 : at - since
  }
  const plain = turned(0)
  assert.ok(plain > .8 && plain < 1.2, `the line stands after ${plain.toFixed(2)} s`)
  assert.ok(turned(.05) > 0, 'a scratch does not matter'); assert.equal(turned(.25), -1, 'a real blow does')
})
test('a field of stasis holds a whole squad', () => {
  const { crowd, put, run } = field(['dark', 'human'], { stasis: 3 }), men = row(6, .9).map(dy => put('trooper', 1, 6, dy, true)), held = new Set<number>()
  put('stasis', 0, -6, 0, true)
  run(3, () => { for (const i of men) if (crowd.act[i] === STUN) held.add(i) })
  assert.ok(held.size >= 5, `${held.size} held`)
})
test('a grappler pulls somebody out of the back row', () => {
  const { crowd, put, run, cx } = field(['dark', 'human'], { grappler: 2 }), sniper = put('sniper', 1, 4, 0, true), grappler = put('grappler', 0, -5, 0, true)
  let near = 99
  run(3, () => { near = Math.min(near, crowd.x[sniper] - cx) })
  assert.ok(near < 1, `the sniper ends up ${near.toFixed(1)} m from the middle`); assert.equal(crowd.alive[grappler], LIVING)
})
test('a pocket black hole gathers a crowd before it lets go', () => {
  const gathered = (rank: number) => {
    const { battle, crowd, put, run } = field(['dark', 'human'], { gravity: rank }), men = Array.from({ length: 24 }, (_, k) => put('trooper', 1, 5 + k % 6 * 1.3, ((k / 6 | 0) - 1.5) * 1.6, true))
    put('gravity', 0, -7, 0, true)
    let first = -1, most = 0
    run(5, () => { const [hole] = battle.fields.holes; if (!hole) return; const near = men.filter(i => Math.hypot(crowd.x[i] - hole.x, crowd.y[i] - hole.y) < 2).length; if (first < 0) first = near; most = Math.max(most, near) })
    return { first, most }
  }
  const plain = gathered(0), drilled = gathered(3)
  assert.ok(plain.most >= plain.first + 8, `from ${plain.first} to ${plain.most} people within two metres`)
  assert.ok(drilled.most >= 22, `a big one swallows the whole squad: ${drilled.most} of 24`)
})
test('a shade walks unseen until its first blow, and a radar with the right research sees it', () => {
  const lit = (scan: boolean) => {
    const { battle, crowd, put, run } = field(['dark', 'human'], {}, true), shade = put('shade', 0, -9, 0, true); let seen = 0, cloaked = 0
    if (scan) battle.sides[1].sees.add('sweep')
    run(7.5, () => { cloaked += STEP * crowd.cloak[shade]; if (!crowd.unseen(shade) && crowd.cloak[shade]) seen += STEP })
    assert.ok(cloaked > 6, `cloaked for ${cloaked.toFixed(1)} s`)
    return seen
  }
  assert.equal(lit(false), 0, 'nobody sees it coming')
  assert.ok(lit(true) > 4, 'until the ring of the radar passes over it')
})
test('two races shell the field from the ground, one from the sky, and every race has something of its own', () => {
  const has = (race: RaceId, klass: string) => RACES.find(r => r.id === race)!.units.some(unit => unit.klass === klass && !unit.minor)
  assert.ok(has('human', 'siege') && has('swarm', 'siege') && has('meteor', 'siege') && !has('radiant', 'siege') && !has('dark', 'siege'))
  // Every trick belongs to one race, apart from the shield walls everybody has.
  const homes = new Map<string, Set<string>>()
  for (const race of RACES) for (const { skill, minor } of race.units) if (!minor) homes.set(skill.kind, (homes.get(skill.kind) ?? new Set()).add(race.id))
  for (const race of RACES) assert.ok([...homes].filter(([, who]) => who.size === 1 && who.has(race.id)).length >= 4, race.name.en + ' has tricks nobody else has')
  // What costs most and blasts whole crowds breaks at a touch.
  for (const id of ['cannon', 'sunship']) { const unit = unitById.get(id)!; assert.ok(unit.hp / unit.power < 45, `${id} has ${(unit.hp / unit.power).toFixed(0)} points of health for each point of strength`) }
  assert.equal(MAIN_ARM.length, UNITS.length); assert.ok(ARMS.length > UNITS.length); assert.ok(DOWN > 0)
})
