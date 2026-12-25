import assert from 'node:assert/strict'
import test from 'node:test'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP, type Enemy, type Tower, type Unit } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { TOWER_ORDER } from '../src/web/minigames/hero-towers/towers'
import type { TrickEvent, TrickShow } from '../src/web/minigames/hero-towers/trickArts'
import { LIFTED, SHED, TRICK_ORDER, TRICKS, type Trick, type TrickKind } from '../src/web/minigames/hero-towers/tricks'
import type { DamageType, LevelDef, TowerKind } from '../src/web/minigames/hero-towers/types'

/** An empty road under today's rules, with every tower on offer and gold to spare. The hero stays home. */
const field = (n = 80, tune: Partial<LevelDef> = {}) => {
  const e = new Engine({ ...getLevel(n), acts: undefined, waves: [{ groups: [{ kind: 'grunt', count: 1, gap: 1, delay: 900, path: 0 }] }], events: [], cameos: [], airdrops: false,
    towers: TOWER_ORDER, gold: 1e6, ...tune }, 5)
  e.callWave()
  e.lives = 1e9
  e.hero.unit.dead = true
  e.hero.respawnT = 1e9
  return e
}
const run = (e: Engine, seconds: number, each?: () => void) => { for (let i = 0; i < Math.round(seconds / STEP); i++) { e.step(); each?.() } }
const shows = (e: Engine, show: TrickShow) => e.events.filter((ev): ev is TrickEvent => ev.t === 'trick' && ev.show === show)
const trick = <K extends Trick['kind']>(kind: TrickKind, _: K) => TRICKS[kind].trick as Extract<Trick, { kind: K }>
/** A tower that belongs to the battle but never fires: the tests strike for it. */
const idle = (e: Engine, kind: TowerKind): Tower => {
  const pad = e.level.map.pads.findIndex((_, i) => e.padState[i] === 'open' && !e.towers[i])
  assert.ok(e.build(pad, kind))
  const t = e.towers[pad]!
  t.disabledT = 1e9
  return t
}
const near = (a: number, b: number, why: string, by = .02) => assert.ok(Math.abs(a - b) <= by * Math.max(1, Math.abs(b)), `${why}: ${a} is not ${b}`)
interface Inside { makeUnit(role: string, model: string, tower: number, slot: number, x: number, z: number, s: object): Unit; first(t: Tower): Enemy | null; kill(e: Enemy, t: Tower | null, byHero: boolean): void }
const inside = (e: Engine) => e as unknown as Inside
/** A soldier on the road, right in front of somebody. */
const man = (e: Engine, foe: Enemy, ahead = .7, hp = 1e6) => {
  const at = e.spawnEnemy('grunt', foe.path, foe.dist + ahead, foe.lateral)
  at.dead = true
  return inside(e).makeUnit('militia', 'footman', -1, 0, at.x, at.z, { hp, dmg: [0, 0], armor: 0, interval: 1e9, speed: 0 })
}
/** Somewhere on a road so far from a tower, at least and at most. */
const spot = (e: Engine, t: Tower, least: number, most: number) => {
  for (const [path, road] of e.paths.entries()) for (let d = 4; d < road.length - 4; d += .2) {
    const o = e.spawnEnemy('grunt', path, d, 0), away = Math.hypot(o.x - t.x, o.z - t.z)
    o.dead = true
    if (away >= least && away <= most) { e.step(); return { path, dist: d } }
  }
  return assert.fail(`no road between ${least} and ${most} m from the tower`)
}
const blow = (e: Engine, foe: Enemy, amount: number, type: DamageType = 'true', by: Tower | null = null, more: { splash?: boolean; steady?: boolean; hero?: boolean } = {}) =>
  e.damage(foe, amount, type, by, 0, !!more.hero, !!more.splash, undefined, !!more.steady)
const fall = (e: Engine, foe: Enemy) => inside(e).kill(foe, null, false)
/** Metres it makes in so many seconds. */
const walked = (e: Engine, foe: Enemy, seconds: number) => { const from = foe.dist; run(e, seconds); return foe.dist - from }
const done = new Set<TrickKind>()
const about = (kinds: TrickKind[], name: string, body: () => void) => { kinds.forEach(k => done.add(k)); test(name, body) }

about(['powderimp'], 'a powder imp goes up when it falls, takes its friends along and lights the fuse itself when a soldier holds it', () => {
  const e = field(), t = trick('powderimp', 'powder')
  const imp = e.spawnEnemy('powderimp', 0, 20, 0), pal = e.spawnEnemy('orc', 0, 21, 0), far = e.spawnEnemy('orc', 0, 24, 0)
  pal.stunT = far.stunT = 9
  const guard = man(e, imp, -1)
  fall(e, imp)
  run(e, .2)
  near(pal.maxHp - pal.hp, imp.maxHp * t.share, 'its friend')
  assert.equal(far.hp, far.maxHp, 'too far away')
  near(guard.maxHp - guard.hp, 4 * imp.dmgMul * t.hurt, 'the soldier')
  assert.equal(shows(e, 'boom').length, 1)
  const b = field(), next = b.spawnEnemy('powderimp', 0, 20, 0)
  man(b, next)
  run(b, .4)
  assert.ok(next.trick!.on && !next.dead, 'the fuse burns')
  run(b, t.fuse)
  assert.ok(next.dead)
  // One keg sets off the next.
  const c = field(), row = [0, 1, 2, 3].map(i => c.spawnEnemy('powderimp', 0, 20 + i * 1.2, 0))
  for (const k of row) { k.stunT = 9; k.hp = k.maxHp * .5 }
  fall(c, row[0])
  run(c, .6)
  assert.ok(row.every(k => k.dead), 'a chain of blasts')
})

about(['hyena'], 'a hyena runs faster for each of its kind beside it', () => {
  const e = field(), t = trick('hyena', 'pack'), alone = e.spawnEnemy('hyena', 0, 40, 0)
  const pack = Array.from({ length: 5 }, (_, i) => e.spawnEnemy('hyena', 0, 10 + i * .4, 0))
  run(e, .6)
  near(walked(e, alone, 1), alone.def.speed, 'alone')
  near(walked(e, pack[2], 1), alone.def.speed * (1 + t.step * 4), 'in a pack of five')
})

about(['boulderer', 'snowroll'], 'what rolls gathers speed, goes through soldiers and starts again after a stop', () => {
  const e = field(), t = trick('boulderer', 'roll'), rock = e.spawnEnemy('boulderer', 0, 5, 0)
  near(walked(e, rock, .5), rock.def.speed * .5, 'at first', .06)
  run(e, t.rise)
  near(walked(e, rock, .5), rock.def.speed * t.top * .5, 'at full tilt')
  const guard = man(e, rock, 1.4)
  run(e, .8)
  assert.ok(guard.hp < guard.maxHp && guard.stunT > 0 && rock.blockUnit < 0, 'he is bowled over')
  assert.ok(rock.trick!.a < .7, 'and costs it half of its momentum')
  rock.stunT = .2
  run(e, .3)
  assert.ok(rock.trick!.a < .05, 'a stun stops it')
  const snow = e.spawnEnemy('snowroll', 0, 5, 0), s = trick('snowroll', 'roll'), base = snow.maxHp
  run(e, 6)
  near(snow.maxHp, base * (1 + s.grow! * 6), 'the ball has grown', .03)
  const big = snow.maxHp
  blow(e, snow, big * .1)
  assert.ok(snow.maxHp < big, 'a heavy blow knocks some of it off')
  e.burn(snow, 1, 3, null)
  const held = snow.maxHp
  run(e, 2)
  assert.equal(snow.maxHp, held, 'and it does not grow while it burns')
  run(e, 30)
  assert.ok(snow.dead || snow.maxHp <= base * (1 + s.most!) + 1e-6)
})

about(['spurox', 'forceborrower'], 'a storm ox bolts from spells, a force borrower from heavy blows', () => {
  const e = field(), ox = e.spawnEnemy('spurox', 0, 20, 0), mage = idle(e, 'mage'), archer = idle(e, 'archer'), s = trick('spurox', 'spur')
  blow(e, ox, 5, 'physical', archer)
  near(walked(e, ox, .5), ox.def.speed * .5, 'an arrow does nothing')
  blow(e, ox, 5, 'magic', mage)
  near(walked(e, ox, .5), ox.def.speed * s.mul * .5, 'a spell makes it run')
  run(e, s.t)
  blow(e, ox, 5, 'magic', null, { steady: true })
  near(walked(e, ox, .5), ox.def.speed * .5, 'fire does not')
  const monk = e.spawnEnemy('forceborrower', 0, 40, 0), f = trick('forceborrower', 'spur'), limit = monk.maxHp * f.at!
  near(blow(e, monk, limit * .5), limit * .5, 'a light one')
  assert.ok(monk.trick!.t <= 0)
  near(blow(e, monk, limit * 2), limit * 1.5, 'half of what is beyond the limit')
  near(walked(e, monk, .5), monk.def.speed * f.mul * .5, 'goes into his legs')
})

about(['leaper', 'dragonfly'], 'a leaper is out of reach in mid-air, and shots miss a dragonfly while it darts', () => {
  const e = field(), t = trick('leaper', 'leap'), frog = e.spawnEnemy('leaper', 0, 10, 0), cannon = idle(e, 'cannon'), archer = idle(e, 'archer')
  while (frog.trick!.air <= 0) e.step()
  const from = frog.dist
  run(e, t.dur / 2)
  assert.ok(frog.y > .8, 'in the air')
  assert.equal(blow(e, frog, 5, 'physical', cannon, { splash: true }), 0, 'a shell bursts below it')
  assert.ok(blow(e, frog, 5, 'physical', archer) > 0, 'an arrow finds it')
  const guard = man(e, frog, .3)
  e.step()
  assert.equal(frog.blockUnit, -1, 'nobody holds it')
  guard.dead = true
  while (frog.trick!.air > 0) e.step()
  near(frog.dist - from, t.reach, 'how far it leaps', .03)
  frog.rootT = 5
  const at = frog.dist
  run(e, 4)
  assert.equal(frog.dist, at, 'a snared frog stays put')
  const fly = e.spawnEnemy('dragonfly', 0, 10, 0), d = trick('dragonfly', 'leap')
  while (fly.trick!.air <= 0) e.step()
  assert.equal(blow(e, fly, 5, 'physical', archer), 0, 'an arrow misses')
  assert.ok(blow(e, fly, 5, 'physical', idle(e, 'rocket'), { splash: true }) > 0, 'a blast does not')
  run(e, d.dur + STEP)
  assert.ok(blow(e, fly, 5, 'physical', archer) > 0)
  // Whoever aims ahead of them reckons with the leaps.
  near(walked(e, e.spawnEnemy('dragonfly', 0, 10, 0), 9.5) / 9.5, e.tricks!.drift(fly), 'speed on the whole', .12)
})

about(['fogbearer'], 'the fog of a lantern hides everybody around it from towers further away', () => {
  const e = field(), t = idle(e, 'ballista'), at = spot(e, t, trick('fogbearer', 'fog').sight + .4, t.stats.range - .6), foe = e.spawnEnemy('grunt', at.path, at.dist, 0)
  foe.stunT = 99
  assert.equal(inside(e).first(t), foe)
  const lamp = e.spawnEnemy('fogbearer', foe.path, foe.dist, .5)
  lamp.stunT = 99
  run(e, .3)
  assert.equal(inside(e).first(t), lamp, 'the lantern itself is plain to see')
  assert.deepEqual(e.inRange(t).map(o => o.kind), ['fogbearer'])
  foe.markT = 1; foe.mark = .1
  assert.ok(e.inRange(t).includes(foe), 'whoever is marked shines through')
  foe.markT = 0
  lamp.dead = true
  run(e, .6)
  assert.equal(inside(e).first(t), foe, 'without the lantern the fog lifts')
})

about(['shutshell'], 'a shutter turtle closes after every quarter of its health', () => {
  const e = field(), t = trick('shutshell', 'shut'), foe = e.spawnEnemy('shutshell', 0, 10, 0)
  blow(e, foe, foe.maxHp * .2)
  assert.ok(!foe.trick!.on)
  blow(e, foe, foe.maxHp * .1)
  assert.ok(foe.trick!.on)
  near(blow(e, foe, 100), 100 * t.cut, 'a blow at the shell')
  near(blow(e, foe, 1, 'true', null, { steady: true }), t.seep, 'fire gets in')
  assert.equal(walked(e, foe, t.t - .2), 0)
  run(e, .3)
  assert.ok(!foe.trick!.on)
  near(blow(e, foe, 5), 5, 'open again')
  // The same quarter does not count twice.
  assert.ok(!foe.trick!.on)
})

about(['coinsnatcher', 'mimic'], 'a coin snatcher robs towers and gives it back when he falls; a mimic sheds gold', () => {
  const e = field(), t = trick('coinsnatcher', 'thief'), loot = LIFTED(80)
  // A tower right beside the road.
  const pads = e.level.map.pads.map((_, i) => i).filter(i => e.padState[i] === 'open')
  for (const pad of pads) if (!e.towers[pad]) { e.build(pad, 'archer'); e.towers[pad]!.disabledT = 1e9 }
  const thief = e.spawnEnemy('coinsnatcher', 0, 1, 0), gold = e.gold
  let last = gold
  while (!thief.dead && thief.trick!.n < t.most) { e.step(); assert.ok(e.gold >= last - loot - 1e-6); last = e.gold }
  near(gold - e.gold, loot * t.most, 'three handfuls')
  const before = e.gold
  run(e, 2)
  assert.equal(e.gold, before, 'and no more')
  fall(e, thief)
  assert.ok(e.gold - before >= loot * t.most && e.gold - before < loot * t.most + thief.bounty + 2, 'everything comes back, and his own price')
  assert.equal(shows(e, 'return').length, 1)
  const chest = e.spawnEnemy('mimic', 0, 1, 0), g = e.gold, was = e.stats.earned
  blow(e, chest, chest.maxHp * .35)
  assert.equal(e.gold - g, SHED(80) * 3)
  fall(e, chest)
  assert.equal(e.gold - g, SHED(80) * 10)
  assert.equal(e.stats.earned - was, SHED(80) * 10, 'it counts as earned')
  const lives = e.lives, away = e.spawnEnemy('mimic', 0, e.paths[0].length - .5, 0)
  run(e, 1)
  assert.ok(away.dead && e.lives === lives, 'one that gets away costs nothing')
})

about(['strawcloak', 'phantom'], 'a straw man takes the shot, and images burst at a touch', () => {
  const e = field(), t = trick('strawcloak', 'decoy'), foe = e.spawnEnemy('strawcloak', 0, 20, 0), archer = idle(e, 'archer')
  assert.equal(blow(e, foe, 50, 'physical', archer), 0)
  const dummy = e.enemies.find(o => o.kind === 'strawman')!
  near(dummy.maxHp, foe.maxHp * t.share, 'the straw man')
  assert.ok(foe.veiled)
  near(walked(e, foe, 1), foe.def.speed * t.pace, 'he slips ahead')
  run(e, t.hide)
  assert.ok(!foe.veiled)
  assert.ok(blow(e, foe, 5, 'true', archer) > 0, 'only once')
  run(e, t.life)
  assert.ok(dummy.dead)
  const held = e.spawnEnemy('strawcloak', 0, 40, 0)
  held.rootT = 2
  assert.ok(blow(e, held, 5, 'true', archer) > 0 && !held.veiled, 'whoever is held cannot slip away')
  const ghost = e.spawnEnemy('phantom', 0, 30, 0)
  blow(e, ghost, 5, 'true', archer)
  const images = e.enemies.filter(o => o.kind === 'mirage')
  assert.equal(images.length, 2)
  const kills = e.stats.kills, gold = e.gold
  blow(e, images[0], 1, 'true', archer)
  assert.ok(images[0].dead && e.stats.kills === kills && e.gold === gold, 'an image is worth nothing')
  run(e, 8.2)
  assert.ok(images[1].dead && !ghost.dead, 'and fades by itself')
})

about(['towershield'], 'a tower shield turns what comes from ahead, not what comes from behind or bursts', () => {
  const e = field(), t = trick('towershield', 'front'), foe = e.spawnEnemy('towershield', 0, 20, 0)
  e.step()
  const front = idle(e, 'archer'), back = idle(e, 'archer'), dx = Math.sin(foe.heading), dz = Math.cos(foe.heading)
  front.x = foe.x + dx * 3; front.z = foe.z + dz * 3
  back.x = foe.x - dx * 3; back.z = foe.z - dz * 3
  near(blow(e, foe, 10, 'true', front), 10 * t.cut, 'from ahead')
  near(blow(e, foe, 10, 'true', back), 10, 'from behind')
  near(blow(e, foe, 10, 'true', front, { splash: true }), 10, 'a blast')
  foe.stunT = 1
  near(blow(e, foe, 10, 'true', front), 10, 'stunned, he drops his guard')
  assert.ok(e.tricks!.futile(foe, front) && !e.tricks!.futile(foe, back))
})

about(['drunkfist', 'spelltoad'], 'a drunkard sways out of one shot at a time, a toad swallows one spell', () => {
  const e = field(), foe = e.spawnEnemy('drunkfist', 0, 20, 0), archer = idle(e, 'archer'), mage = idle(e, 'mage'), t = trick('drunkfist', 'dodge')
  assert.equal(blow(e, foe, 5, 'true', archer), 0)
  assert.ok(blow(e, foe, 5, 'true', archer) > 0, 'the second one hits')
  run(e, t.cd + STEP)
  assert.ok(blow(e, foe, 5, 'true', idle(e, 'cannon'), { splash: true }) > 0, 'nobody sways out of a blast')
  assert.equal(blow(e, foe, 5, 'true', archer), 0)
  const toad = e.spawnEnemy('spelltoad', 0, 40, 0), s = trick('spelltoad', 'dodge')
  assert.ok(blow(e, toad, 5, 'physical', archer) > 0)
  assert.equal(blow(e, toad, 50, 'magic', mage), 0)
  assert.ok(blow(e, toad, 50, 'magic', mage) > 0)
  run(e, s.cd + STEP)
  toad.stunT = 1
  assert.ok(blow(e, toad, 5, 'magic', mage) > 0, 'stunned, it keeps its mouth shut')
})

about(['platebearer', 'chariot', 'twinhead'], 'plates, horses and heads are lost one by one', () => {
  const e = field(), knight = e.spawnEnemy('platebearer', 0, 5, 0), p = trick('platebearer', 'shed')
  blow(e, knight, 1, 'physical')
  near(blow(e, knight, 10, 'physical'), 10 * (1 - p.armor![0]), 'in full plate')
  for (const [i, at] of p.at.entries()) {
    blow(e, knight, knight.hp - knight.maxHp * at + 1e-6)
    near(walked(e, knight, .5), p.speed[i + 1] * .5, `speed after ${i + 1}`)
    near(knight.def.armor, p.armor![i + 1], 'armour')
  }
  const cart = e.spawnEnemy('chariot', 0, 5, 0), c = trick('chariot', 'shed')
  blow(e, cart, cart.maxHp * .8)
  near(walked(e, cart, .5), c.speed[3] * .5, 'without horses')
  const giant = e.spawnEnemy('twinhead', 0, 5, 0), g = trick('twinhead', 'shed')
  e.stun(giant, 1)
  near(giant.stunT, g.hold!, 'one head stays awake')
  run(e, 1)
  blow(e, giant, giant.maxHp * .55)
  near(walked(e, giant, .5), g.speed[1] * .5, 'the other one runs')
})

about(['eggmother'], 'a brood beetle lays eggs, and grubs hatch from those nobody breaks', () => {
  const e = field(), t = trick('eggmother', 'brood'), mum = e.spawnEnemy('eggmother', 0, 5, 0)
  while (!e.enemies.some(o => o.kind === 'broodegg')) e.step()
  const egg = e.enemies.find(o => o.kind === 'broodegg')!
  assert.ok(egg.dist < mum.dist)
  assert.equal(walked(e, egg, 1), 0)
  assert.ok(blow(e, egg, 1) > 0, 'it can be broken')
  run(e, 2.2)
  assert.ok(egg.dead)
  assert.equal(e.enemies.filter(o => o.kind === 'grublet').length, 2)
  let eggs = 1
  const seen = new Set([egg.id])
  run(e, 60, () => { for (const o of e.enemies) if (o.kind === 'broodegg' && !seen.has(o.id)) { seen.add(o.id); eggs++ } })
  assert.equal(eggs, t.most, 'there is an end to it')
})

about(['bladetwin'], 'a twin gets up again unless the other falls too', () => {
  const pair = () => { const e = field(), a = e.spawnEnemy('bladetwin', 0, 20), b = e.spawnEnemy('bladetwin', 0, 20); return { e, a, b } }
  const t = trick('bladetwin', 'twin')
  const { e, a, b } = pair()
  assert.deepEqual([a.trick!.by, b.trick!.by], [b.id, a.id])
  const kills = e.stats.kills
  blow(e, a, 1e9)
  assert.ok(!a.dead && a.veiled && a.trick!.on && e.stats.kills === kills, 'he lies there and counts for nothing')
  assert.equal(blow(e, a, 1e9), 0, 'nothing more happens to him')
  assert.equal(walked(e, a, 1), 0)
  run(e, t.t)
  assert.ok(!a.trick!.on && !a.veiled)
  near(a.hp, a.maxHp * t.hp, 'back on his feet')
  blow(e, a, 1e9)
  blow(e, b, 1e9)
  assert.ok(b.dead)
  run(e, .1)
  assert.ok(a.dead, 'nobody is left to hold out for him')
  assert.equal(e.stats.kills, kills + 2)
  const single = field(), odd = single.spawnEnemy('bladetwin', 0, 20)
  blow(single, odd, 1e9)
  assert.ok(odd.dead, 'one without a mate falls like anybody')
})

about(['chainmate'], 'chained convicts share an aimed blow, and stumble when one falls', () => {
  const e = field(), t = trick('chainmate', 'chained'), row = [0, 1, 2, 3, 4].map(i => e.spawnEnemy('chainmate', 0, 20 + i * .5, 0)), archer = idle(e, 'archer')
  run(e, .5)
  const [a, ...others] = row
  assert.equal(a.trick!.links.length, t.most)
  blow(e, a, 40, 'true', archer)
  near(a.maxHp - a.hp, 10, 'his part')
  near(others.reduce((s, o) => s + o.maxHp - o.hp, 0), 30, 'and theirs')
  const was = a.hp
  blow(e, a, 5, 'true', archer, { splash: true })
  near(was - a.hp, 5, 'a blast is not shared')
  fall(e, a)
  assert.ok(others.filter(o => o.stunT > 0).length >= t.most - 1)
})

about(['parasol'], 'an iron parasol keeps off what falls from the sky', () => {
  const e = field(), t = trick('parasol', 'umbrella'), guard = e.spawnEnemy('parasol', 0, 20, 0), pal = e.spawnEnemy('grunt', 0, 21, 0), far = e.spawnEnemy('grunt', 0, 25, 0)
  const cannon = idle(e, 'cannon'), archer = idle(e, 'archer')
  near(blow(e, pal, 10, 'true', cannon, { splash: true }), 10 * t.cut, 'a shell')
  near(blow(e, guard, 10, 'true', cannon, { splash: true }), 10 * t.own, 'on the parasol itself')
  near(blow(e, pal, 5, 'true', archer), 5, 'an arrow')
  near(blow(e, far, 10, 'true', cannon, { splash: true }), 10, 'too far away')
  guard.stunT = 1
  near(blow(e, pal, 10, 'true', cannon, { splash: true }), 10, 'stunned, he lowers it')
})

about(['waxrunner'], 'a wax courier burns down by himself', () => {
  const e = field(), t = trick('waxrunner', 'melt'), foe = e.spawnEnemy('waxrunner', 0, 1, 0)
  run(e, 5)
  near(foe.hp / foe.maxHp, 1 - t.rate * 5, 'after five seconds')
})

about(['ramcrew', 'halberdier', 'briarback'], 'a ram butts soldiers aside, a halberd sweeps, briars prick', () => {
  const e = field(), t = trick('ramcrew', 'ram'), ram = e.spawnEnemy('ramcrew', 0, 20, 0), guard = man(e, ram)
  run(e, .5)
  assert.equal(ram.blockUnit, guard.id)
  while (!shows(e, 'ram').length && e.time < 9) e.step()
  assert.ok(guard.stunT > t.stun - .1 && guard.hp < guard.maxHp && ram.blockUnit < 0, 'he is butted aside')
  assert.equal(e.tricks!.siege(ram), t.siege)
  const b = field(), foe = b.spawnEnemy('halberdier', 0, 20, 0), first = man(b, foe), second = man(b, foe, .9), s = trick('halberdier', 'sweep')
  second.capacity = 0
  run(b, 2)
  assert.ok(first.hp < first.maxHp && second.hp < second.maxHp, 'both are hit')
  near((second.maxHp - second.hp) / (first.maxHp - first.hp), s.share, 'the second one less')
  const c = field(), hog = c.spawnEnemy('briarback', 0, 20, 0), h = trick('briarback', 'thorns')
  const brave = man(c, hog, .7, 1000)
  brave.dmg = [100, 100]; brave.interval = .5; brave.attackT = 0
  hog.stunT = 99
  c.step()
  near(brave.maxHp - brave.hp, 100 * h.share, 'his own blow comes back')
})

about(['avenger', 'bonepicker', 'vulture'], 'some gain from every comrade who falls beside them', () => {
  const e = field(), a = trick('avenger', 'mourn'), foe = e.spawnEnemy('avenger', 0, 20, 0), bones = e.spawnEnemy('bonepicker', 0, 20, 0), bird = e.spawnEnemy('vulture', 0, 20, 0)
  const b = trick('bonepicker', 'mourn'), v = trick('vulture', 'mourn'), full = bones.maxHp
  bird.hp = bird.maxHp * .3
  for (let i = 0; i < 3; i++) fall(e, e.spawnEnemy('grunt', 0, 21, 0))
  fall(e, e.spawnEnemy('grunt', 0, 40, 0))
  near(walked(e, foe, .5), foe.def.speed * (1 + a.pace! * 3) * .5, 'faster')
  near(blow(e, foe, 10), 10 * (1 - a.cut! * 3), 'tougher')
  near(e.tricks!.might(foe), 1 + a.might! * 3, 'stronger')
  near(bones.maxHp, full * (1 + b.grow! * 3), 'bigger')
  near(bird.hp / bird.maxHp, .3 + v.heal! * 3, 'better fed')
  for (let i = 0; i < 20; i++) fall(e, e.spawnEnemy('grunt', 0, foe.dist, 0))
  assert.equal(foe.trick!.n, a.most)
  assert.equal(bones.trick!.n, b.most)
})

about(['hourmummy'], 'a mummy turns its hourglass once', () => {
  const e = field(), t = trick('hourmummy', 'rewind'), foe = e.spawnEnemy('hourmummy', 0, 20, 0)
  run(e, 6)
  const then = foe.dist - foe.def.speed * t.back
  e.burn(foe, 1, 5, null)
  blow(e, foe, foe.maxHp * .8)
  near(foe.dist, then, 'where it was', .03)
  near(foe.hp, foe.maxHp, 'and how it was')
  assert.equal(foe.burnT, 0)
  blow(e, foe, foe.maxHp * .8)
  near(foe.hp, foe.maxHp * .2, 'only once')
})

about(['stelebearer'], 'the slab of a fallen stele bearer blocks the road for a while', () => {
  const e = field(), t = trick('stelebearer', 'stele'), foe = e.spawnEnemy('stelebearer', 0, 20, 0), next = e.spawnEnemy('orc', 0, 15, 0)
  fall(e, foe)
  assert.equal(e.barriers.length, 1)
  run(e, t.t - .5)
  assert.ok(next.dist < 20 && next.blockBarrier >= 0, 'it holds those behind him')
  run(e, 1)
  assert.equal(e.barriers.length, 0)
  run(e, 1)
  assert.equal(next.blockBarrier, -1)
})

about(['flagheir'], 'the flag spurs everybody on and is passed to the next man', () => {
  const e = field(), t = trick('flagheir', 'flag'), a = e.spawnEnemy('flagheir', 0, 20, 0), b = e.spawnEnemy('flagheir', 0, 21, 0), pal = e.spawnEnemy('orc', 0, 21, 0), far = e.spawnEnemy('orc', 0, 40, 0)
  assert.deepEqual([a.trick!.on, b.trick!.on], [true, false])
  run(e, .5)
  near(walked(e, pal, .5), pal.def.speed * t.mul * .5, 'faster')
  near(walked(e, far, .5), far.def.speed * .5, 'not out there')
  near(blow(e, pal, 10), 10 * (1 - t.cut), 'tougher')
  fall(e, a)
  assert.ok(b.trick!.on)
  run(e, .3)
  near(walked(e, pal, .5), pal.def.speed * t.mul * .5, 'still faster')
  fall(e, b)
  run(e, .7)
  near(walked(e, pal, .5), pal.def.speed * .5, 'without a flag')
})

about(['slimesnail'], 'a snail makes the road slippery for those behind it', () => {
  const e = field(), t = trick('slimesnail', 'slime'), snail = e.spawnEnemy('slimesnail', 0, 20, 0)
  run(e, 4)
  const pal = e.spawnEnemy('orc', 0, 20.1, 0)
  near(walked(e, pal, .4), pal.def.speed * t.mul * .4, 'on the slime')
  near(walked(e, snail, 1), snail.def.speed, 'the snail itself')
  run(e, t.life)
  const late = e.spawnEnemy('orc', 0, 20.1, 0)
  near(walked(e, late, .4), late.def.speed * .4, 'when it has dried')
})

about(['soulbanner'], 'those who fall beside a soul banner walk on once more, and only once', () => {
  const e = field(), t = trick('soulbanner', 'raise'), banner = e.spawnEnemy('soulbanner', 0, 20, 0), pal = e.spawnEnemy('orc', 0, 21, 0)
  fall(e, pal)
  run(e, 1)
  const ghost = e.enemies.find(o => o.ghost)!
  assert.equal(ghost.kind, 'orc')
  near(ghost.maxHp, pal.maxHp * t.hp, 'weaker')
  assert.equal(ghost.bounty, 0)
  fall(e, ghost)
  run(e, 1)
  assert.ok(!e.enemies.some(o => o.ghost), 'no second time')
  banner.stunT = 9
  fall(e, e.spawnEnemy('orc', 0, 21, 0))
  run(e, 1)
  assert.ok(!e.enemies.some(o => o.ghost), 'nor while its bearer is stunned')
})

about(['airbarge', 'warwagon', 'nestdoll', 'cloudsheep'], 'whoever carries others sets them down', () => {
  const e = field(), t = trick('airbarge', 'barge'), ship = e.spawnEnemy('airbarge', 0, e.paths[0].length * t.at - 1, 0)
  run(e, 2.5)
  assert.equal(e.enemies.filter(o => o.kind === t.crew).length, t.count)
  fall(e, ship)
  assert.equal(e.enemies.filter(o => o.kind === t.crew && !o.dead).length, t.count, 'an empty ship has nobody left to drop')
  const b = field(), full = b.spawnEnemy('airbarge', 0, 10, 0)
  fall(b, full)
  assert.equal(b.enemies.filter(o => o.kind === t.crew).length, t.count, 'they get out where it falls')
  const c = field()
  for (const [kind, inside, count] of [['warwagon', 'crossbow', 2], ['nestdoll', 'nestdoll2', 1], ['nestdoll2', 'nestdoll3', 1], ['cloudsheep', 'cloudling', 3]] as const) {
    fall(c, c.spawnEnemy(kind, 0, 20, 0))
    assert.equal(c.enemies.filter(o => o.kind === inside && !o.dead).length, count, kind)
    c.enemies.forEach(o => { o.dead = true })
    c.step()
  }
})

about(['hivequeen'], 'bees circle their queen and drop when she dies', () => {
  const e = field(), t = trick('hivequeen', 'queen'), queen = e.spawnEnemy('hivequeen', 0, 20, 0), bees = () => e.enemies.filter(o => o.kind === 'bee' && !o.dead)
  run(e, .4)
  assert.equal(bees().length, t.start)
  run(e, t.cd * 5)
  assert.equal(bees().length, t.most)
  assert.ok(bees().every(b => Math.abs(b.dist - queen.dist) < 2.2), 'close to her')
  fall(e, queen)
  run(e, .1)
  assert.equal(bees().length, 0)
})

about(['swooper', 'emberchick'], 'a raptor comes down for soldiers, a phoenix chick falls as an egg', () => {
  const e = field(), t = trick('swooper', 'swoop'), bird = e.spawnEnemy('swooper', 0, 20, 0)
  e.step()
  assert.ok(bird.def.flying && bird.y > 1.5)
  const guard = man(e, bird, 1.5)
  run(e, .6)
  assert.ok(!bird.def.flying && bird.y < .3, 'on the ground')
  run(e, 1)
  assert.equal(bird.blockUnit, guard.id)
  guard.dead = true
  run(e, t.stay + .8)
  assert.ok(bird.def.flying && bird.y > 1.5, 'up again')
  const chick = e.spawnEnemy('emberchick', 0, 20, 0), p = trick('emberchick', 'phoenix')
  for (let i = 0; i < p.most; i++) {
    blow(e, chick, 1e9)
    assert.ok(!chick.dead && !chick.def.flying && chick.trick!.on)
    near(chick.hp, chick.maxHp * p.egg, 'an egg')
    run(e, p.t + .6)
    assert.ok(chick.def.flying && !chick.trick!.on && chick.y > 1.2)
    near(chick.hp, chick.maxHp * p.hp, 'hatched')
  }
  blow(e, chick, 1e9)
  assert.ok(chick.dead, 'not for ever')
  const egg = e.spawnEnemy('emberchick', 0, 20, 0)
  blow(e, egg, 1e9)
  blow(e, egg, 1e9)
  assert.ok(egg.dead, 'whoever breaks the egg is rid of it')
})

about(['lumenjelly', 'cloudray'], 'spells turn into light and into little rays', () => {
  const e = field(), t = trick('lumenjelly', 'glow'), jelly = e.spawnEnemy('lumenjelly', 0, 20, 0), pal = e.spawnEnemy('orc', 0, 21, 0), mage = idle(e, 'mage'), archer = idle(e, 'archer')
  pal.hp = pal.maxHp * .5
  const was = pal.hp
  blow(e, jelly, 20, 'physical', archer)
  assert.equal(pal.hp, was)
  blow(e, jelly, 20, 'magic', mage)
  near(pal.hp - was, 20 * t.share, 'light heals')
  const ray = e.spawnEnemy('cloudray', 0, 40, 0), s = trick('cloudray', 'split')
  for (let i = 0; i < s.spells * (s.most + 2); i++) blow(e, ray, 1, 'magic', mage)
  assert.equal(e.enemies.filter(o => o.kind === 'rayling').length, s.most)
  for (let i = 0; i < 9; i++) blow(e, ray, 1, 'physical', archer)
  assert.equal(e.enemies.filter(o => o.kind === 'rayling').length, s.most)
})

about(['frostskater', 'shieldroller', 'sailcart'], 'ice, shields and wind on the move', () => {
  const e = field(), t = trick('frostskater', 'skate'), foe = e.spawnEnemy('frostskater', 0, 5, 0)
  e.slow(foe, .5, 3)
  near(walked(e, foe, 1), foe.def.speed * t.mul, 'on ice')
  const w = trick('shieldroller', 'wheel'), roller = e.spawnEnemy('shieldroller', 0, 25, 0)
  e.stun(roller, 1)
  e.slow(roller, .5, 1)
  near(walked(e, roller, .5), roller.def.speed * w.mul * .5, 'nothing slows him')
  near(blow(e, roller, 10), 10 * (1 - w.cut) + 0, 'inside the shield', .7)
  const guard = man(e, roller)
  run(e, .3)
  assert.ok(!roller.trick!.on && roller.blockUnit === guard.id, 'a soldier stops him')
  near(blow(e, roller, 10), 10, 'and then he is a man like any other')
  guard.dead = true
  run(e, w.again + .3)
  assert.ok(roller.trick!.on)
  const cart = e.spawnEnemy('sailcart', 0, 5, 0), g = trick('sailcart', 'gust')
  while (cart.trick!.on) e.step()
  near(walked(e, cart, 1), cart.def.speed * g.slack, 'no wind')
  while (!cart.trick!.on) e.step()
  near(walked(e, cart, 1), cart.def.speed * g.fast, 'with the wind')
})

about(['hushstone', 'shadestitcher', 'dreadowl', 'wrecker'], 'some work on the towers they pass', () => {
  const at = (kind: TrickKind, tower: TowerKind) => {
    const e = field(), t = idle(e, tower)
    t.disabledT = 0
    const at = spot(e, t, 0, 2.8), foe = e.spawnEnemy(kind, at.path, at.dist, 0)
    foe.rootT = 99
    foe.maxHp = foe.hp = 1e9
    return { e, t, foe }
  }
  const hush = at('hushstone', 'mage')
  run(hush.e, .7)
  assert.ok(hush.t.hushT > 0)
  assert.equal(hush.t.hushF, trick('hushstone', 'hush').rate)
  const bow = at('hushstone', 'archer')
  run(bow.e, .7)
  assert.ok(bow.t.hushT <= 0, 'bows need no silence')
  const thread = at('shadestitcher', 'archer')
  run(thread.e, .7)
  assert.equal(thread.t.hushF, trick('shadestitcher', 'stitch').rate)
  thread.foe.dead = true
  run(thread.e, .7)
  assert.ok(thread.t.hushT <= 0)
  const owl = at('dreadowl', 'ballista')
  run(owl.e, .7)
  assert.equal(owl.t.dimF, trick('dreadowl', 'stare').sight)
  const far = owl.t.stats.range * .85, dummy = owl.e.spawnEnemy('orc', 0, 5, 0)
  dummy.x = owl.t.x + far; dummy.z = owl.t.z
  assert.ok(!owl.e.inRange(owl.t).includes(dummy), 'it does not see that far now')
  owl.t.dimT = 0
  assert.ok(owl.e.inRange(owl.t).includes(dummy))
  const smith = at('wrecker', 'archer'), w = trick('wrecker', 'wreck')
  while (!smith.foe.trick!.wind && smith.e.time < 60) smith.e.step()
  assert.ok(smith.foe.trick!.wind > 0, 'he raises his wrench')
  const held = smith.foe.trick!.wind
  run(smith.e, held + STEP)
  assert.ok(smith.t.disabledT > w.t - .2)
  const stopped = at('wrecker', 'archer')
  while (!stopped.foe.trick!.wind && stopped.e.time < 60) stopped.e.step()
  stopped.foe.stunT = 1
  run(stopped.e, 1)
  assert.ok(stopped.t.disabledT <= 0, 'a stun spoils it')
})

about(['twofold'], 'a Taoist is proof against weapons and spells by turns', () => {
  const e = field(), t = trick('twofold', 'phase'), foe = e.spawnEnemy('twofold', 0, 5, 0), mage = idle(e, 'mage'), archer = idle(e, 'archer')
  const check = () => {
    const gold = foe.trick!.on
    near(blow(e, foe, 1, 'physical', archer), (gold ? t.cut : 1) * (1 - foe.def.armor), 'an arrow')
    near(blow(e, foe, 1, 'magic', mage), gold ? 1 : t.cut, 'a spell')
    assert.deepEqual([e.tricks!.futile(foe, archer), e.tricks!.futile(foe, mage)], [gold, !gold])
    return gold
  }
  const first = check()
  run(e, t.t - .1)
  assert.equal(check(), first)
  run(e, .2)
  assert.equal(check(), !first)
})

about(['gorger'], 'a gorger swallows a small comrade, and pays for him in the end', () => {
  const e = field(), t = trick('gorger', 'devour'), foe = e.spawnEnemy('gorger', 0, 20, 0), base = foe.maxHp, pay = foe.bounty
  const prey = [0, 1].map(i => e.spawnEnemy('grunt', 0, 20.5 + i * .3, 0)), lives = e.lives
  prey.forEach(p => { p.rootT = 99 })
  foe.rootT = 99
  while (!prey.some(p => p.dead)) e.step()
  near(foe.maxHp, base * (1 + t.heal), 'bigger')
  near(foe.bounty, pay + prey[0].bounty, 'with his purse')
  assert.equal(e.lives, lives)
  const big = field(), alone = big.spawnEnemy('gorger', 0, 20, 0), troll = big.spawnEnemy('troll', 0, 20.5, 0)
  alone.rootT = troll.rootT = 99
  run(big, 6)
  assert.ok(!troll.dead, 'not somebody his own size')
})

about(['billhook'], 'a billhook pulls a soldier down and frees whoever he held', () => {
  const e = field(), foe = e.spawnEnemy('orc', 0, 20, 0), guard = man(e, foe)
  run(e, .3)
  assert.equal(foe.blockUnit, guard.id)
  const hook = e.spawnEnemy('billhook', 0, 18.4, 0)
  hook.rootT = 99
  while (!shows(e, 'hook').length && e.time < 30) e.step()
  assert.ok(guard.stunT > 0 && guard.hp < guard.maxHp)
  assert.equal(foe.blockUnit, -1)
})

about(['lodecrab'], 'shells swerve towards a lodestone crab', () => {
  const e = field(), t = trick('lodecrab', 'magnet'), crab = e.spawnEnemy('lodecrab', 0, 20, 0), pal = e.spawnEnemy('orc', 0, 22, 0), far = e.spawnEnemy('orc', 0, 30, 0)
  assert.equal(e.tricks!.magnet(pal, 'cannon'), crab)
  assert.equal(e.tricks!.magnet(pal, 'arrow'), pal)
  assert.equal(e.tricks!.magnet(far, 'cannon'), far)
  near(blow(e, crab, 10, 'true', idle(e, 'cannon')), 10 * t.own, 'a shell')
  near(blow(e, crab, 10, 'true', idle(e, 'archer')), 10, 'an arrow')
  crab.stunT = 1
  assert.equal(e.tricks!.magnet(pal, 'cannon'), pal)
})

about(['scapegoat', 'relayrunner'], 'a goat heals those it leaves behind, a runner throws his baton', () => {
  const e = field(), t = trick('scapegoat', 'scape'), goat = e.spawnEnemy('scapegoat', 0, 20, 0), pal = e.spawnEnemy('orc', 0, 21, 0)
  pal.hp = pal.maxHp * .4
  e.burn(pal, 1, 9, null)
  fall(e, goat)
  near(pal.hp / pal.maxHp, .4 + t.heal, 'better')
  assert.equal(pal.burnT, 0)
  const b = field(), r = trick('relayrunner', 'baton'), runner = b.spawnEnemy('relayrunner', 0, 20, 0), next = b.spawnEnemy('orc', 0, 17, 0)
  next.hp = next.maxHp * .5
  fall(b, runner)
  near(next.hp / next.maxHp, .5 + r.heal, 'he catches his breath')
  near(walked(b, next, 1), next.def.speed * r.mul, 'and runs')
  run(b, r.t)
  near(walked(b, next, 1), next.def.speed, 'for a while')
})

about(['silkworm'], 'a silkworm spins a cocoon, and a moth comes out', () => {
  const e = field(), t = trick('silkworm', 'cocoon'), worm = e.spawnEnemy('silkworm', 0, 20, 0), kills = e.stats.kills
  blow(e, worm, worm.maxHp * .55)
  assert.ok(worm.trick!.on)
  near(blow(e, worm, 10), 10 * t.cut, 'silk')
  assert.equal(walked(e, worm, 1), 0)
  run(e, t.t - .8)
  assert.ok(worm.dead && e.enemies.some(o => o.kind === 'silkmoth' && !o.dead))
  assert.equal(e.stats.kills, kills, 'the worm was not beaten')
  const old = e.spawnEnemy('silkworm', 0, e.paths[0].length * t.at - .3, 0)
  run(e, 1)
  assert.ok(old.trick!.on, 'far along it spins without being hurt')
  blow(e, old, 1e9)
  assert.ok(old.dead && e.stats.kills === kills + 1, 'whoever breaks the cocoon beats it')
})

about(['bodyguard'], 'a bodyguard takes part of the blows meant for a boss', () => {
  const e = field(), t = trick('bodyguard', 'guard'), guard = e.spawnEnemy('bodyguard', 0, 20, 0), lord = e.spawnEnemy('shaman', 0, 21, 0), pal = e.spawnEnemy('orc', 0, 21, 0)
  near(blow(e, lord, 20), 20 * (1 - t.share), 'the officer')
  near(guard.maxHp - guard.hp, 20 * t.share, 'the bodyguard')
  near(blow(e, pal, 20), 20, 'a common soldier')
})

about(['stiltman'], 'a stilt walker is above the ground until somebody brings him down', () => {
  const e = field(), t = trick('stiltman', 'stilts'), foe = e.spawnEnemy('stiltman', 0, 20, 0), quake = idle(e, 'quake'), archer = idle(e, 'archer')
  assert.equal(blow(e, foe, 10, 'true', quake, { splash: true }), 0)
  assert.equal(blow(e, foe, 10, 'true', idle(e, 'fire'), { steady: true }), 0, 'burning ground')
  assert.ok(blow(e, foe, 5, 'true', archer) > 0)
  assert.ok(e.tricks!.futile(foe, quake))
  e.stun(foe, .1)
  e.step()
  assert.ok(!foe.trick!.on && foe.stunT > t.stun - .1, 'he tumbles')
  assert.ok(blow(e, foe, 5, 'true', quake, { splash: true }) > 0)
})

about(['ninecat', 'bellmonk'], 'a cat has more lives than one, and a bell takes ten hits', () => {
  const e = field(), t = trick('ninecat', 'lives'), cat = e.spawnEnemy('ninecat', 0, 20, 0), kills = e.stats.kills
  for (let i = 0; i < t.count; i++) { blow(e, cat, 1e9); assert.ok(!cat.dead); near(cat.hp, cat.maxHp * t.hp, 'up again') }
  blow(e, cat, 1e9)
  assert.ok(cat.dead && e.stats.kills === kills + 1)
  const monk = e.spawnEnemy('bellmonk', 0, 20, 0), b = trick('bellmonk', 'bell')
  for (let i = 0; i < b.hits; i++) assert.equal(blow(e, monk, 1e9), 0)
  assert.ok(blow(e, monk, 5) > 0)
  assert.equal(shows(e, 'bellbreak').length, 1)
  const calm = e.spawnEnemy('bellmonk', 0, 20, 0)
  for (let i = 0; i < 30; i++) { blow(e, calm, 1, 'true', null, { steady: true }); e.step() }
  assert.equal(calm.trick!.n, b.hits - 2, 'fire counts as one hit every half second')
})

about(['stormpetrel'], 'petrels follow their leader and scatter without him', () => {
  const e = field(), t = trick('stormpetrel', 'flock'), flight = Array.from({ length: 6 }, (_, i) => e.spawnEnemy('stormpetrel', 0, 20 + i * .3, 0)), [lead, ...rest] = flight
  assert.ok(lead.trick!.on && rest.every(b => b.trick!.by === lead.id) && lead.maxHp > rest[0].maxHp * 2)
  near(walked(e, rest[0], .5), rest[0].def.speed * t.mul * .5, 'behind him')
  blow(e, lead, 1e9)
  run(e, .1)
  near(walked(e, rest[0], .5), rest[0].def.speed * t.lost * .5, 'without him')
  run(e, t.t + 1)
  assert.equal(rest.filter(b => b.trick!.on).length, 1, 'one of them takes his place')
  near(walked(e, rest[1], .5), rest[1].def.speed * t.mul * .5, 'and on they go')
})

about(['mountebank'], 'a mountebank trades places with somebody further back', () => {
  const e = field(), foe = e.spawnEnemy('mountebank', 0, 26, 0), pal = e.spawnEnemy('orc', 0, 20, 0)
  blow(e, foe, foe.maxHp * .6)
  near(foe.dist, 20, 'he is back there')
  near(pal.dist, 26, 'and the other one up front')
})

about(['anvilbrute', 'echomonk'], 'light hits harden an anvil, heavy ones reach a monk late', () => {
  const e = field(), t = trick('anvilbrute', 'anvil'), foe = e.spawnEnemy('anvilbrute', 0, 20, 0)
  for (let i = 0; i < 40; i++) blow(e, foe, 1)
  near(blow(e, foe, 1), 1 - t.most, 'as hard as it gets')
  const heavy = foe.maxHp * t.crack * 1.2
  near(blow(e, foe, heavy), heavy, 'a heavy blow lands in full')
  near(blow(e, foe, 1), 1, 'and cracks it')
  const monk = e.spawnEnemy('echomonk', 0, 20, 0), m = trick('echomonk', 'echo'), hit = monk.maxHp * .5
  blow(e, monk, hit)
  near(monk.maxHp - monk.hp, monk.maxHp * m.at, 'at once')
  run(e, m.t / 2)
  near(monk.maxHp - monk.hp, monk.maxHp * m.at + (hit - monk.maxHp * m.at) / 2, 'half way', .04)
  run(e, m.t / 2 + .1)
  near(monk.maxHp - monk.hp, hit, 'all of it')
})

about(['plaguedoctor'], 'a plague doctor wears soldiers down, whatever armour they have', () => {
  const e = field(), t = trick('plaguedoctor', 'plague'), foe = e.spawnEnemy('plaguedoctor', 0, 20, 0), guard = man(e, foe, 1.2, 1000), far = man(e, foe, 9, 1000)
  guard.armor = .5
  guard.capacity = 0
  foe.rootT = 99
  run(e, 4)
  near((guard.maxHp - guard.hp) / guard.maxHp, t.rate * 4, 'after four seconds', .2)
  assert.equal(far.hp, far.maxHp)
})

about(['rivetsmith'], 'a riveted plate stops one hit', () => {
  const e = field(), t = trick('rivetsmith', 'rivet'), smith = e.spawnEnemy('rivetsmith', 0, 20, 0), pals = [0, 1, 2, 3].map(i => e.spawnEnemy('orc', 0, 20.5 + i * .3, 0))
  smith.rootT = 99
  pals.forEach(p => { p.rootT = 99 })
  while (!pals.some(p => p.plate) && e.time < 30) e.step()
  const got = pals.filter(p => p.plate)
  assert.equal(got.length, t.count)
  near(blow(e, got[0], 1, 'true', null, { steady: true }), 1, 'fire runs round the edge')
  assert.equal(blow(e, got[0], 1e9), 0)
  assert.ok(blow(e, got[0], 5) > 0)
})

about(['armyant'], 'one ant in three climbs over whoever stands in its way', () => {
  const e = field(), ants = Array.from({ length: 9 }, (_, i) => e.spawnEnemy('armyant', 0, 20 + i * .1, 0))
  assert.equal(ants.filter(a => e.tricks!.slips(a)).length, 3)
})

about(['nullhound'], 'a nullhound puts out the fire it runs through', () => {
  const e = field(), foe = e.spawnEnemy('nullhound', 0, 20, 0)
  const zone: Engine['zones'][number] = { id: 1e6, x: foe.x, z: foe.z, r: 1.5, t: 0, dur: 10, dps: 0, type: 'magic', air: false, fx: 'fire', tower: null, center: e.paths.map(() => null) }
  e.zones.push(zone)
  run(e, .3)
  assert.ok(!e.zones.includes(zone))
  assert.equal(shows(e, 'null').length, 1)
})

about(['astralguard'], 'a starfall guard stops one great blow for everybody around him', () => {
  const e = field(), t = trick('astralguard', 'star'), guard = e.spawnEnemy('astralguard', 0, 20, 0), pal = e.spawnEnemy('orc', 0, 21, 0)
  e.tricks!.great = true
  near(blow(e, pal, 10), 10, 'nobody saw it coming')
  e.tricks!.warned(pal.x, pal.z, 2, .6)
  near(blow(e, pal, 10), 10 * t.cut, 'the ring stops it')
  e.tricks!.great = false
  near(blow(e, pal, 5), 5, 'a common blow goes through')
  run(e, 1)
  e.tricks!.warned(pal.x, pal.z, 2, .6)
  e.tricks!.great = true
  near(blow(e, pal, 10), 10, 'he has to rest')
  assert.ok(guard.trick!.t > 0)
})

test('every newcomer has been put to the test, and says so on its card', () => {
  assert.deepEqual(TRICK_ORDER.filter(k => !done.has(k)), [])
  for (const kind of TRICK_ORDER) {
    const def = ENEMIES[kind]
    assert.ok(def.blurb!.zh.length > 5 && def.blurb!.en.length > 10, kind)
    assert.ok(def.trick || def.ranged || def.spawnOnDeath, kind)
  }
})
