import assert from 'node:assert/strict'
import test from 'node:test'
import { BANDS, Masher, Novice } from '../src/web/minigames/star-claw/bands'
import { TIPS } from '../src/web/minigames/star-claw/coach'
import { Commander, idle, playOut } from '../src/web/minigames/star-claw/commander'
import { baseMods, buildById, coreForLevel, DEARER, LEVEL_OUTPUT, MAX_CORE, MAX_LEVEL, powerOf, RACES, RANK_DAMAGE, RANK_HP, RANK_WORTH, researchById, squadsOf, unitById, UNITS, upgradeCost } from '../src/web/minigames/star-claw/content'
import { FORCES, RESERVE, type Raid, type Site } from '../src/web/minigames/star-claw/contest'
import { FRONT, GUARD, GUNS, HOLD, MUSTER, RAID, RELIEF } from '../src/web/minigames/star-claw/crowd'
import { Battle, BURNING, PERIL, STEP, STORM, type Struct } from '../src/web/minigames/star-claw/engine'
import { BASE, buildField, H, LAYOUTS, MAPS, sketch, W, type Field } from '../src/web/minigames/star-claw/maps'
import { GAP, zoneOf } from '../src/web/minigames/star-claw/placement'
import { CAPTURE_SECONDS, FLOCK, GARRISON, RING, SALVAGE, SITE_COST, SITES } from '../src/web/minigames/star-claw/sites'
import { NEUTRAL, type BattleConfig, type RaceId, type Side, type SideSetup, type SiteKind } from '../src/web/minigames/star-claw/types'

const LEVELS = [1, 2, 3, 4] as const
const run = (battle: Battle, seconds: number, until?: () => boolean) => { for (let i = 0; i < seconds / STEP && battle.winner === null && !until?.(); i++) battle.step() }
/** A quiet field: nobody earns or builds unless the test says so. */
function field(a: Partial<SideSetup> = {}, b: Partial<SideSetup> = {}, change: Partial<BattleConfig> = {}, seed = 7) {
  const side = (race: RaceId, extra: Partial<SideSetup>): SideSetup => ({ race, gold: 0, eco: 0, ...extra })
  return new Battle({ map: 'rift', sides: [side('human', a), side('swarm', b)], ...change }, seed)
}
const put = (battle: Battle, side: Side, id: string, level = 1): Struct => {
  const def = buildById.get(id)!, before = battle.sides[side].gold
  battle.sides[side].gold = 1e6
  assert.equal(battle.build(side, id), null, id)
  const struct = battle.structs.at(-1)!
  while (struct.level < level) assert.equal(battle.upgrade(struct), null, id)
  battle.sides[side].gold = before
  assert.equal(struct.def, def)
  return struct
}
/** Troops with a given duty, in riflemen. */
const strength = (battle: Battle, side: number, duty?: number, post?: number) => {
  const { crowd } = battle
  let sum = 0
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side && (duty === undefined || crowd.duty[i] === duty) && (post === undefined || crowd.post[i] === post)) sum += crowd.strength(i)
  return sum
}
/** How much the troops of a side can still take, all together. */
const health = (battle: Battle, side: number, post?: number) => { const { crowd } = battle; let sum = 0; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === side && (post === undefined || crowd.post[i] === post)) sum += crowd.hp[i]; return sum }
const closest = (battle: Battle, side: Side) => [...battle.contest.sites].filter(s => s.dear === 0).sort((a, b) => battle.field.far(side, a.index) - battle.field.far(side, b.index))[0]
/** Gives a place away without a fight. */
function hand(battle: Battle, site: Site, side: Side) {
  const { crowd } = battle
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] && crowd.side[i] === NEUTRAL && crowd.post[i] === site.index) crowd.hp[i] = -1
  for (const turret of [...site.turrets]) battle.batter(turret, 1e9, side)
  const scout = crowd.spawn('titan', side, site.x + 4, site.y, RAID, site.index)
  run(battle, CAPTURE_SECONDS + 3, () => site.owner === side)
  assert.equal(site.owner, side)
  run(battle, 2)
  return scout
}
const troop = (battle: Battle, side: Side, unit: string, n: number, x: number, y: number, duty = FRONT, post = -1) => { for (let k = 0; k < n; k++) battle.crowd.spawn(unit, side, x + Math.cos(k * 2.4) * Math.sqrt(k) * .6, y + Math.sin(k * 2.4) * Math.sqrt(k) * .6, duty, post) }

test('all five races fill the same plan: six camps, five towers, three halls, twelve kinds of troops and four tactics', () => {
  assert.deepEqual(RACES.map(r => r.id).sort(), ['dark', 'human', 'meteor', 'radiant', 'swarm'])
  const roles = RACES[0].builds.map(b => b.role)
  for (const race of RACES) {
    assert.deepEqual(race.builds.map(b => b.role), roles, race.id)
    assert.deepEqual(['camp', 'tower', 'hall'].map(kind => race.builds.filter(b => b.kind === kind).length), [6, 5, 3])
    assert.equal(race.units.length, 12); assert.equal(race.tactics.length, 4)
    assert.deepEqual(race.tactics.map(o => o.effect).sort(), ['drop', 'frenzy', 'mend', 'strike'])
    // The user asked for armies that shoot: two kinds at most fight hand to hand, and those are quick, strong or huge.
    const close = race.units.filter(u => u.guns[0].range < 5)
    assert.ok(close.length >= 1 && close.filter(u => u.armor !== 'air').length <= 2, race.id)
    assert.ok(race.units.filter(u => u.armor === 'air').length >= 4, race.id)
    for (const build of race.builds) {
      if (build.kind === 'camp') assert.ok(build.period && build.troops!.every(({ unit, count }) => unitById.get(unit)?.race === race.id && count > 0), build.id)
      if (build.kind === 'tower') assert.ok(build.gun && build.gun.damage > 0, build.id)
      if (build.kind === 'hall') assert.ok(build.research!.length === 4 && build.research!.every(id => researchById.has(id)), build.id)
    }
    // Every kind of troop comes out of a camp.
    assert.equal(new Set(race.builds.flatMap(b => b.troops ?? []).map(s => s.unit)).size, 12)
  }
  const ids = [...UNITS.map(u => u.id), ...RACES.flatMap(r => [...r.builds, ...r.research, ...r.tactics, r.resort]).map(o => o.id)]
  assert.equal(new Set(ids).size, ids.length)
})

// Blades that cut soldiers and walls alike once decided every siege: races of equal strength in the field met 73 to 27.
test('no race tears buildings down much faster than the others with the troops of its first two camps', () => {
  const razing = RACES.map(race => race.builds.filter(b => b.role === 'infantry' || b.role === 'veterans').reduce((sum, camp) => sum + squadsOf(camp, 4).reduce((all, squad) =>
    all + squad.count * unitById.get(squad.unit)!.guns.reduce((harm, gun) => harm + gun.damage * (gun.volley ?? 1) * (gun.vs?.building ?? 1) / gun.every, 0), 0) / camp.period!, 0))
  assert.ok(Math.max(...razing) < Math.min(...razing) * 2, razing.map(Math.round).join(' '))
})
test('a camp sends its second kind from level 3 on', () => {
  const pit = buildById.get('pit')!
  assert.deepEqual(squadsOf(pit, 2).map(s => s.unit), ['spit'])
  assert.deepEqual(squadsOf(pit, 3).map(s => s.unit), ['spit', 'claw'])
  const battle = field({ core: 6 })
  put(battle, 0, 'barracks', 3)
  run(battle, 9)
  const seen = new Set<string>()
  for (let i = 0; i < battle.crowd.top; i++) if (battle.crowd.side[i] === 0) seen.add(UNITS[battle.crowd.type[i]].id)
  assert.deepEqual([...seen].sort(), ['marks', 'rifle'])
})

test('all layouts of every map: diagonal or crooked, never the same twice, and every place can be reached from both bases', () => {
  const shapes = new Set<string>()
  for (const { id } of MAPS) for (let layout = 0; layout < LAYOUTS; layout++) {
    const name = `${id} ${layout}`, f: Field = buildField(id, layout), open = (x: number, y: number) => !f.rock[Math.floor(y) * W + Math.floor(x)], [a, b] = f.cores
    shapes.add(f.spots.map(s => s.kind + Math.round(s.x) + ':' + Math.round(s.y)).join())
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 110, name)
    for (const [x, y] of f.cores) assert.ok(x > 20 && x < W - 20 && y > 20 && y < H - 20 && open(x, y), name)
    // The armies' roads stay on land all the way.
    for (const { road, off } of f.lanes) for (let k = 0; k <= 60; k++) { const [x, y] = f.at(k / 60, off * Math.min(1, k / 12, (60 - k) / 12), road); assert.ok(open(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))) || f.rocks.some(o => Math.hypot(o.x - x, o.y - y) < o.r + 2), `${name}: lane ${road}/${off} is blocked at ${x.toFixed(0)}, ${y.toFixed(0)}`) }
    assert.ok(f.spots.length >= 8 && f.spots.length <= 15, `${name}: ${f.spots.length} places`)
    assert.ok(new Set(f.spots.map(s => s.kind)).size >= 5, `${name}: too few kinds`)
    f.spots.forEach((s, i) => {
      assert.ok(s.x > RING && s.x < W - RING && s.y > RING && s.y < H - RING && open(s.x, s.y), `${name}: ${s.kind} is off the land`)
      for (const other of f.spots.slice(0, i)) assert.ok(Math.hypot(other.x - s.x, other.y - s.y) > RING * 2 + 4, `${name}: ${other.kind} and ${s.kind} overlap`)
      // Whoever fights over a place is out of the way of the main battle.
      const c = Math.floor(s.y) * W + Math.floor(s.x)
      assert.ok(Math.abs(f.aside[c]) - f.half[f.road[c]] > RING && f.cores.every(([x, y]) => Math.hypot(x - s.x, y - s.y) > BASE - 2), `${name}: ${s.kind} stands on the battlefield`)
      assert.ok([0, 1].every(side => f.far(side, i) < 400), `${name}: no way to ${s.kind}`)
    })
    // Nobody has more places on the doorstep, and what lies in between is a fair race.
    const near = (side: number) => f.spots.map((_, i) => f.far(side, i)).sort((p, q) => p - q), [mine, theirs] = [near(0), near(1)]
    mine.forEach((d, k) => assert.ok(Math.abs(d - theirs[k]) < 16 + d * .16, `${name}: place ${k} is ${d.toFixed(0)} from one base and ${theirs[k].toFixed(0)} from the other`))
  }
  assert.ok(shapes.size > MAPS.length * LAYOUTS * .8, `only ${shapes.size} different layouts`)
  // A layout and its sketch are the same lines.
  assert.deepEqual(sketch('rift', 5).spots, buildField('rift', 5).spots)
  const { cores: [a, b] } = buildField('rift', 0)
  assert.ok(Math.abs(a[0] - b[0]) > 60 && Math.abs(a[1] - b[1]) > 40, 'the rift runs from corner to corner')
})

test('what lies near one base lies near the other one as well, and the way there is just as long', () => {
  for (const { id } of MAPS) for (let layout = 0; layout < LAYOUTS; layout += 2) {
    const f = buildField(id, layout), ways = f.spots.map((spot, k) => ({ ...spot, left: f.far(0, k), right: f.far(1, k) }))
    for (const { kind, dear, left, right } of ways) {
      const name = `${id} ${layout}: ${kind}, ${left.toFixed(0)} m from the left and ${right.toFixed(0)} m from the right`
      // A mirror that leans lies askew on the cells, so the count of steps differs a little although the way is the same.
      if (ways.some(o => o.kind === kind && Math.max(Math.abs(o.left - right), Math.abs(o.right - left)) < (f.mirrored ? 7 : 1))) continue
      // Only what lies halfway between the bases may be the one of its kind.
      assert.ok(dear > 1 && Math.abs(left - right) < 9, name)
    }
  }
})

test('neither side is better off: the same ground, the same base, and volleys that pick alike', () => {
  for (const { id } of MAPS) for (let layout = 0; layout < LAYOUTS; layout += 4) {
    const f = buildField(id, layout), [a, b] = f.cores, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, d = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d
    const twin = (x: number, y: number) => { const k = (x - mx) * ux + (y - my) * uy; return f.mirrored ? [x - 2 * k * ux, y - 2 * k * uy] : [2 * mx - x, 2 * my - y] }
    let rock = 0, odd = 0
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [tx, ty] = twin(x + .5, y + .5), i = y * W + x
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue
      rock += f.rock[i]; odd += Number(f.rock[i] !== f.rock[(ty | 0) * W + (tx | 0)])
    }
    // A mirror that leans does not go through the middle of the cells, so the rims of the rocks may differ a little.
    assert.ok(odd <= rock * (f.mirrored ? .07 : .004), `${id} ${layout}: ${odd} of ${rock} cells of rock differ from the other half`)
    const battle = new Battle({ map: id, layout, sides: [0, 1].map(() => ({ race: 'human', gold: 1e6, eco: 0, core: 6 })) as unknown as [SideSetup, SideSetup] }, layout)
    for (const unit of ['barracks', 'barracks', 'garage', 'gatling', 'sam', 'lab']) for (const side of [0, 1] as const) assert.equal(battle.build(side, unit), null)
    const [mine, theirs] = [0, 1].map(side => battle.structs.filter(s => s.side === side && s.def))
    mine.forEach((s, k) => { const own = Math.hypot(s.x - b[0], s.y - b[1]), other = Math.hypot(theirs[k].x - a[0], theirs[k].y - a[1]); assert.ok(Math.abs(own - other) < 9, `${id} ${layout}: ${s.def!.id} is ${own.toFixed(1)} from the enemy core, the other one ${other.toFixed(1)}`) })
  }
  // A salvo of missiles at a crowd: who gets hit must not depend on the side it comes from.
  const type = UNITS.findIndex(def => def.id === 'hive'), gun = GUNS.indexOf(UNITS[type].guns[0])
  assert.ok(UNITS[type].guns[0].volley)
  const depth = ([0, 1] as const).map(side => {
    const battle = field(), { crowd } = battle, line = Array.from({ length: 60 }, (_, k) => crowd.spawn('rifle', side ? 0 : 1, 98 + (k % 20 - 9.5) * .3, 66 + (Math.floor(k / 20) - 1) * .5))
    for (const i of line) crowd.hp[i] = 1e6
    crowd.index()
    for (let n = 0; n < 160; n++) crowd.fire(gun, side, FRONT, -1, side ? 118 : 78, 66, 1, type, line[30], null, 1)
    const at = line.map(i => crowd.x[i])
    for (let n = 0; n < 40; n++) { battle.ticks++; crowd.land() }
    const hurt = line.map(i => 1e6 - crowd.hp[i]), all = hurt.reduce((sum, v) => sum + v, 0)
    assert.ok(all > 0)
    return hurt.reduce((sum, v, k) => sum + v * (at[k] - 98) * (side ? -1 : 1), 0) / all
  })
  assert.ok(Math.abs(depth[0] - depth[1]) < .8, `missiles of one side go ${depth[0].toFixed(2)} m into the crowd, those of the other one ${depth[1].toFixed(2)} m`)
})

test('buildings stand anywhere in the circle around the core; a bad spot slides to a good one', () => {
  const battle = field({ gold: 9000 }), { core } = battle.sides[0]
  assert.equal(battle.canPlace(0, buildById.get('barracks')!, core.x, core.y), 'tight')
  assert.equal(battle.canPlace(0, buildById.get('barracks')!, core.x + 60, core.y), 'far')
  // Right on top of the core, then far outside: both end up inside the circle and apart from everything else.
  assert.equal(battle.build(0, 'barracks', core.x, core.y), null)
  assert.equal(battle.build(0, 'armory', core.x + 60, core.y), null)
  for (let k = 0; k < 6; k++) assert.equal(battle.build(0, 'gatling'), null)
  const own = battle.structs.filter(s => s.side === 0 && s.def)
  for (const s of own) {
    assert.ok(Math.hypot(s.x - core.x, s.y - core.y) <= zoneOf(battle, 0))
    for (const o of battle.structs) if (o !== s && o.side === 0) assert.ok(Math.hypot(s.x - o.x, s.y - o.y) >= s.r + o.r + GAP - .01)
  }
  assert.equal(battle.build(0, 'nothing'), 'unknown')
  assert.equal(battle.build(0, 'pit'), 'unknown', 'the other race')
  assert.equal(battle.build(0, 'shipyard'), 'core')
  battle.sides[0].gold = 10
  assert.equal(battle.build(0, 'barracks'), 'gold')
})

test('buildings get dearer, the core opens higher levels, and selling pays back half', () => {
  const battle = field({ gold: 5000 }), def = buildById.get('barracks')!, first = battle.buildPrice(0, def), camp = put(battle, 0, 'barracks')
  assert.ok(battle.buildPrice(0, def) > first)
  assert.equal(battle.upgrade(camp), null)
  assert.equal(battle.upgrade(camp), 'core', `level 3 needs a core of level ${coreForLevel(3)}`)
  assert.equal(battle.upgrade(battle.sides[0].core), null)
  assert.equal(battle.upgrade(camp), null)
  assert.equal(camp.level, 3)
  const { gold } = battle.sides[0], back = battle.refund(camp)
  assert.equal(battle.sell(camp), null)
  assert.equal(battle.sides[0].gold, gold + back)
  assert.ok(!battle.structs.includes(camp))
  assert.equal(MAX_CORE, 6); assert.equal(LEVEL_OUTPUT.length, MAX_LEVEL)
})

test('every level of a camp or a tower gives more for its crystals than another one of the same kind', () => {
  for (const { builds } of RACES) for (const def of builds) if (def.kind !== 'hall') for (const level of [1, 2, 3]) {
    const gain = (powerOf(def, level + 1) - powerOf(def, level)) * def.cost / upgradeCost(def, level)
    assert.ok(gain > 1 / DEARER, `${def.id}: level ${level + 1} gives ${gain.toFixed(2)} for the price of a new one, a second one ${(1 / DEARER).toFixed(2)}`)
  }
  // The build menu says so as long as one of them can be raised.
  const battle = field({ gold: 9000 }), def = buildById.get('barracks')!
  assert.equal(battle.wiser(0, def), undefined)
  const camp = put(battle, 0, 'barracks')
  assert.equal(battle.wiser(0, def), camp)
  assert.equal(battle.upgrade(camp), null)
  assert.equal(battle.wiser(0, def), undefined, 'level 3 waits for a better core')
  assert.equal(battle.upgrade(battle.sides[0].core), null)
  assert.equal(battle.wiser(0, def), camp)
  assert.equal(battle.wiser(0, buildById.get('lab')!), undefined)
})

test('research changes the whole army, one project per building at a time and in order', () => {
  const battle = field({ gold: 5000, core: 6 }), lab = put(battle, 0, 'lab')
  assert.equal(battle.research(lab, 'h-arms2'), 'after')
  assert.equal(battle.research(lab, 'h-arms1'), null)
  assert.equal(battle.research(lab, 'h-reach'), 'busy')
  run(battle, researchById.get('h-arms1')!.seconds + 1)
  assert.equal(battle.sides[0].mods.damage, baseMods().damage + .12)
  assert.equal(battle.research(lab, 'h-arms1'), 'done')
  assert.equal(battle.research(lab, 'h-arms2'), null)
})

test('the front goes its own way: the main army leaves places and their guards alone, and the other way round', () => {
  const battle = field(), site = battle.contest.sites[0], guards = site.guard
  troop(battle, 0, 'rifle', 40, site.x + 9, site.y)
  run(battle, 4)
  assert.equal(strength(battle, NEUTRAL, GUARD, 0), guards)
  assert.equal(strength(battle, 0, FRONT), 40)
})

test('sending for a place: the next troops gather, leave when enough have come, take it, and move in', () => {
  const battle = field({ core: 6 }), site = closest(battle, 0)
  for (let k = 0; k < 4; k++) put(battle, 0, 'barracks', 2)
  troop(battle, 0, 'rifle', 30, ...battle.field.at(.4))
  assert.equal(battle.contest.send(0, site.index, 100), null)
  const [raid] = battle.contest.raids
  run(battle, 4)
  assert.ok(raid.force > 0 && !raid.marching && Math.abs(strength(battle, 0, MUSTER) - raid.force) < .01)
  // Nobody is called back from the front for it.
  assert.equal(strength(battle, 0, FRONT), 30)
  run(battle, 40, () => raid.marching)
  assert.ok(raid.marching && raid.force >= 100)
  run(battle, 60, () => site.owner === 0)
  assert.equal(site.owner, 0)
  assert.equal(site.turrets.length, 1, 'one turret from the start')
  run(battle, 6)
  assert.ok(site.force > 0 && site.force <= GARRISON[0], 'whoever is left moves in')
  assert.equal(battle.contest.raids.length, 0)
})

test('an expedition can leave early or be called off, and a second order makes it bigger', () => {
  const battle = field({ core: 6 }), [one, two] = battle.contest.sites
  for (let k = 0; k < 3; k++) put(battle, 0, 'barracks')
  battle.contest.send(0, one.index, FORCES[1])
  battle.contest.send(0, one.index, FORCES[0])
  assert.equal(battle.contest.raids.length, 1)
  const [raid] = battle.contest.raids
  assert.equal(raid.wanted, FORCES[0] + FORCES[1])
  assert.equal(battle.contest.launch(raid), 'nobody')
  run(battle, 8)
  assert.ok(raid.force > 0 && raid.force < raid.wanted)
  assert.equal(battle.contest.launch(raid), null)
  assert.ok(strength(battle, 0, RAID, one.index) > 0)
  battle.contest.send(0, two.index, FORCES[0])
  run(battle, 5)
  const next = battle.contest.raids.find(r => r.site === two.index) as Raid
  assert.ok(next.force > 0)
  battle.contest.recall(next)
  assert.equal(strength(battle, 0, MUSTER), 0)
  assert.ok(strength(battle, 0, FRONT) > 0, 'whoever had gathered joins the front')
})

test('dedicated camps save up to 200 at home, send the rest forward, and march the moment they are called', () => {
  const battle = field({ core: 6 }), camps = Array.from({ length: 5 }, () => put(battle, 0, 'barracks', 3)), site = closest(battle, 0), { core } = battle.sides[1]
  // Nobody defends the other base here, and it has to last.
  core.hp = core.max = 1e9
  assert.equal(battle.contest.hunt(0, site.index), 'nobody')
  for (const camp of camps) assert.equal(battle.dedicate(camp, true), null)
  run(battle, 40)
  assert.ok(battle.contest.reserve[0] > RESERVE - 5 && battle.contest.reserve[0] <= RESERVE, `${battle.contest.reserve[0]} in reserve`)
  assert.ok(strength(battle, 0, FRONT) > 0)
  assert.equal(battle.contest.hunt(0, site.index), null)
  assert.ok(strength(battle, 0, RAID, site.index) > RESERVE - 5)
  run(battle, 60, () => site.owner === 0)
  assert.equal(site.owner, 0)
  assert.deepEqual(battle.contest.hunts[0], [], 'done with it')
  // From now on they refill the garrison by themselves.
  site.inside.fill(0); site.force = 0
  run(battle, 40)
  assert.ok(site.force > GARRISON[0] * .7, `${site.force} moved in`)
  assert.equal(battle.contest.hunt(0, site.index), 'owned')
})

test('calling the dedicated troops back sends them home', () => {
  const battle = field({ core: 6 }), camp = put(battle, 0, 'barracks', 2), site = battle.contest.sites.at(-1)!
  battle.dedicate(camp, true)
  run(battle, 12)
  battle.contest.hunt(0, site.index)
  run(battle, 4)
  assert.ok(strength(battle, 0, RAID) > 0)
  assert.equal(battle.contest.hunt(0, site.index), null)
  assert.equal(strength(battle, 0, RAID), 0)
  assert.ok(strength(battle, 0, MUSTER) > 0)
  // Whoever comes home and finds the base full joins the front.
  troop(battle, 0, 'rifle', 320, ...battle.field.at(.06), MUSTER)
  battle.crowd.special.fill(1)
  run(battle, 1)
  assert.ok(battle.contest.reserve[0] > RESERVE - 5 && battle.contest.reserve[0] <= RESERVE, `${battle.contest.reserve[0]} in reserve`)
  assert.ok(strength(battle, 0, FRONT) > 100)
  // Nobody left to go after anything once the last such camp fights at the front again.
  battle.contest.hunt(0, site.index)
  battle.dedicate(camp, false)
  assert.deepEqual(battle.contest.hunts[0], [])
})

test('a dedicated tower reaches any place while its side fights there, and keeps quiet otherwise', () => {
  const battle = field({ core: 6 }), tower = put(battle, 0, 'gatling', 4), site = battle.contest.sites.reduce((a, b) => battle.field.far(0, a.index) > battle.field.far(0, b.index) ? a : b)
  battle.dedicate(tower, true)
  troop(battle, 1, 'spit', 30, ...battle.field.at(.3))
  run(battle, 4)
  assert.ok(tower.firedAt < 0, 'the front is none of its business')
  battle.contest.hunt(0, site.index)
  troop(battle, 0, 'rifle', 12, site.x + 12, site.y, RAID, site.index)
  const guards = health(battle, NEUTRAL, site.index)
  run(battle, 3)
  assert.ok(tower.firedAt > 0)
  assert.ok(health(battle, NEUTRAL, site.index) < guards)
})

test('a garrison comes out when the enemy contests the place and goes back in afterwards', () => {
  const battle = field(), site = closest(battle, 0)
  hand(battle, site, 0)
  site.inside[UNITS.findIndex(u => u.id === 'rocket') * MAX_LEVEL] = 20; site.force = 34
  troop(battle, 1, 'spit', 8, site.x + 14, site.y, RAID, site.index)
  run(battle, 2)
  assert.ok(strength(battle, 0, HOLD, site.index) > 20, 'they are out')
  assert.equal(site.force, 0)
  run(battle, 40, () => strength(battle, 1) === 0)
  assert.equal(strength(battle, 1), 0)
  run(battle, 12)
  assert.equal(strength(battle, 0, HOLD), 0)
  assert.ok(site.force > 0, 'and in again')
  assert.equal(site.owner, 0)
})

test('a place can be taken back, and everybody counts it the same way', () => {
  const battle = field(), site = closest(battle, 0)
  hand(battle, site, 0)
  site.force = 0; site.inside.fill(0)
  for (let i = 0; i < battle.crowd.top; i++) if (battle.crowd.side[i] === 0) battle.crowd.hp[i] = -1
  troop(battle, 1, 'spit', 70, site.x + 14, site.y, RAID, site.index)
  run(battle, 60, () => site.owner === 1)
  assert.equal(site.owner, 1)
  assert.equal(site.flips, 2)
  assert.equal(battle.sides[0].stats.lostSites, 1); assert.equal(battle.sides[1].stats.taken, 1)
})

test('crystals buy a place more turrets, better yields and more room', () => {
  const battle = field({ gold: 5000 }), site = closest(battle, 0)
  assert.equal(battle.contest.fortify(0, site.index), 'foreign')
  hand(battle, site, 0)
  const before = battle.sides[0].gold
  for (let level = 2; level <= 4; level++) { assert.equal(battle.contest.fortify(0, site.index), null); assert.equal(site.turrets.length, level) }
  assert.equal(before - battle.sides[0].gold, SITE_COST.reduce((a, b) => a + b, 0))
  assert.equal(battle.contest.fortify(0, site.index), 'max')
  assert.equal(battle.contest.room(site), GARRISON[3])
  // Whoever closes the gate gets the garrison back.
  site.inside[0] = 10; site.force = 10
  battle.contest.setKeep(0, site.index, false)
  assert.equal(site.force, 0)
  assert.ok(strength(battle, 0, FRONT) >= 10)
})

test('twelve kinds of places in four families, and each one does something for its owner', () => {
  assert.equal(SITES.length, 12)
  for (const family of ['buff', 'resource', 'trait', 'troops']) assert.equal(SITES.filter(s => s.family === family).length, 3, family)
  const holding = (kind: SiteKind) => { const battle = field({ eco: 1 }), site = battle.contest.sites[0]; site.def = SITES.find(s => s.id === kind)!; hand(battle, site, 0); return { battle, site, own: battle.sides[0] } }
  { const { battle } = holding('ore'); assert.ok(battle.income(0) > battle.income(1) + 5 || battle.sides[1].eco === 0) }
  { const { battle, own } = holding('well'), [a] = own.tactics; a.charge = 0; run(battle, 5); assert.ok(a.charge > 5 / a.def.charge * 1.2) }
  { const { battle, own } = holding('arsenal'); run(battle, 1); assert.ok(own.edge > 0 && own.sightline > 0) }
  { const { battle, own, site } = holding('pulsar'); site.charge = .999; run(battle, 1); assert.ok(own.pulseUntil > battle.time) }
  { const { battle, site } = holding('nano'), i = battle.crowd.spawn('titan', 0, ...battle.field.at(.3)); battle.crowd.hp[i] *= .4; site.charge = .999; run(battle, 1); assert.ok(battle.crowd.hp[i] > battle.crowd.max[i] * .6) }
  { const { battle, site } = holding('mercs'), before = strength(battle, 0, FRONT); site.charge = .999; run(battle, 1); assert.ok(strength(battle, 0, FRONT) > before + 20) }
  { const { battle, site } = holding('wrecks'), before = strength(battle, 0, FRONT); site.charge = .999; run(battle, 1); assert.equal(strength(battle, 0, FRONT) - before, unitById.get('ancient')!.power) }
  { const { battle, site } = holding('drones'), before = strength(battle, 0, FRONT); site.charge = .999; run(battle, 1); assert.equal(strength(battle, 0, FRONT) - before, FLOCK.heads[0] * unitById.get('drone')!.power) }
  {
    const { battle, own, site } = holding('salvage'), { crowd } = battle
    const prize = () => { const { gold } = own; crowd.hp[crowd.spawn('titan', 1, ...battle.field.at(.4))] = -1; battle.step(); return own.gold - gold - battle.income(0) * STEP }, more = prize()
    site.owner = NEUTRAL
    battle.step()
    assert.ok(Math.abs(more / prize() - 1 - SALVAGE[0]) < .05, 'a yard pays for enemies')
  }
  { const { battle } = holding('aegis'), { crowd } = battle, [mine, theirs] = ([0, 1] as const).map(side => crowd.spawn('titan', side, ...battle.field.at(.5))); battle.step(); assert.ok(crowd.hurt(mine, 100) < crowd.hurt(theirs, 100) * .95, 'a dome takes part of every hit') }
  // The great gun waits, loaded, until there is a crowd worth a shell.
  {
    const { battle, site } = holding('skygun'), [x, y] = battle.field.at(.6)
    site.charge = .999
    run(battle, 3)
    assert.equal(site.charge, 1, 'nobody to shoot at')
    site.charge = .5
    troop(battle, 1, 'spit', 80, x, y)
    run(battle, 1)
    const before = strength(battle, 1)
    site.charge = 1
    run(battle, 3)
    // They are on the march, so it has to aim where they will be.
    assert.ok(site.charge < .2 && strength(battle, 1) < before - 24, `the shell takes ${before - strength(battle, 1)} of ${before}`)
    assert.ok(Math.hypot(site.aimX - x, site.aimY - y) < 12, 'it points where it shoots')
  }
  // New troops step out of the gate instead of the camp.
  const { battle, site } = holding('gate'), camp = put(battle, 0, 'barracks')
  camp.clock = 99
  battle.step()
  let there = 0
  for (let i = 0; i < battle.crowd.top; i++) if (battle.crowd.alive[i] && battle.crowd.side[i] === 0 && battle.crowd.duty[i] === FRONT && Math.hypot(battle.crowd.x[i] - site.x, battle.crowd.y[i] - site.y) < 8) there++
  assert.ok(there >= camp.def!.troops![0].count, `${there} at the gate`)
})

test('towers of the front reach the line wherever it is', () => {
  for (const [side, id, along] of [[0, 'gatling', .9], [1, 'quills', .1], [0, 'prism', .85], [1, 'pods', .5]] as const) {
    const battle = field({ core: 6 }, { core: 6 }), tower = put(battle, side, id, 4), foe = side ? 'rifle' : 'spit'
    troop(battle, (1 - side) as Side, foe, 60, ...battle.field.at(along))
    const before = health(battle, 1 - side)
    run(battle, 12)
    assert.ok(health(battle, 1 - side) < before - 100, `${id} hardly hits anybody at ${along}`)
    assert.ok(tower.firedAt > 0)
  }
})

test('nobody shoots at the troops who still wait in the other base', () => {
  const battle = field({ core: 6 }, { core: 6 })
  put(battle, 0, 'gatling', 4)
  const [x, y] = battle.field.rallyAt(1, -1)
  troop(battle, 1, 'spit', 50, x, y, MUSTER)
  run(battle, 8)
  assert.equal(strength(battle, 1), 50)
  assert.equal(battle.cast(0, 'orbital'), 'cooling')
  battle.sides[0].tactics[0].charge = 1
  assert.equal(battle.cast(0, 'orbital'), 'nobody')
})

test('tactics: aimed by themselves or by hand, and charged again afterwards', () => {
  const battle = field(), [x, y] = battle.field.at(.5)
  troop(battle, 1, 'spit', 80, x, y); troop(battle, 0, 'rifle', 80, ...battle.field.at(.42))
  battle.step()
  for (const { def } of battle.sides[0].tactics) {
    const state = battle.sides[0].tactics.find(o => o.def === def)!
    state.charge = 1
    const before = [strength(battle, 0), strength(battle, 1)]
    assert.equal(battle.cast(0, def.id), null, def.id)
    assert.equal(state.charge, 0)
    if (def.effect === 'drop') assert.ok(strength(battle, 0) > before[0])
    if (def.effect === 'strike') { run(battle, 2.5); assert.ok(strength(battle, 1) < before[1] - 15, 'a strike is felt') }
    if (def.effect === 'frenzy') assert.ok(battle.sides[0].frenzyUntil > battle.time)
  }
  assert.equal(battle.cast(0, 'acidrain'), 'unknown', 'a tactic of the other race')
})

test('the gifts work by themselves: volleys for the humans, another wave for the fallen of the swarm', () => {
  const battle = field()
  battle.drawing = true
  const heard: string[] = []
  troop(battle, 0, 'rifle', 60, ...battle.field.at(.45)); troop(battle, 1, 'spit', 60, ...battle.field.at(.55))
  battle.sides[1].eggs = 29.5
  for (let k = 0; k < 14 / STEP; k++) { battle.step(); for (const e of battle.fx) if (e.k === 'volley' || e.k === 'hatch') heard.push(e.k); battle.fx.length = 0 }
  assert.ok(heard.includes('volley') && heard.includes('hatch'), heard.join())
})

test('the gifts of the other three: beams that add up, a first shot out of the dark, and stars that fall', () => {
  // The same fight with and without the gift; everything else is equal down to the dice.
  const duel = (race: RaceId, unit: string, target: string, gifted: boolean) => {
    const battle = new Battle({ map: 'rift', sides: [{ race, gold: 0, eco: 0 }, { race: 'human', gold: 0, eco: 0 }] }, 7), [x, y] = battle.field.at(.5)
    battle.sides[0].gifted = gifted
    troop(battle, 0, unit, 40, x, y); troop(battle, 1, target, 3, x + 6, y)
    const before = health(battle, 1)
    run(battle, 3)
    return before - health(battle, 1)
  }
  const plain = duel('radiant', 'lumen', 'titan', false), lit = duel('radiant', 'lumen', 'titan', true)
  assert.ok(lit > plain * 1.05 && lit < plain * 1.21, `focus: ${plain.toFixed()} against ${lit.toFixed()}`)

  // What the first shot of one of the dark machines takes from somebody who has to come close before he can answer, unseen or not.
  const first = (gifted: boolean) => {
    const battle = new Battle({ map: 'rift', sides: [{ race: 'dark', gold: 0, eco: 0 }, { race: 'human', gold: 0, eco: 0 }] }, 7), { crowd } = battle, [x, y] = battle.field.at(.5), unit = RACES.find(r => r.id === 'dark')!.units[0]
    battle.sides[0].gifted = gifted
    const shade = crowd.spawn(unit.id, 0, x, y, FRONT, -1), foe = crowd.spawn('flamer', 1, x + unit.guns[0].range - 1.5, y, FRONT, -1), whole = crowd.hp[foe]
    assert.equal(crowd.veiled[shade], gifted ? 1 : 0)
    run(battle, 4, () => crowd.hp[foe] < whole)
    assert.equal(crowd.veiled[shade], 0, 'the shot gives it away')
    return whole - crowd.hp[foe]
  }
  assert.ok(Math.abs(first(true) / first(false) - 2.5) < .1, `the first shot takes ${first(true).toFixed(1)} instead of ${first(false).toFixed(1)}`)

  const sky = new Battle({ map: 'rift', sides: [{ race: 'meteor', gold: 0, eco: 0 }, { race: 'human', gold: 0, eco: 0 }] }, 7), spark = RACES.find(r => r.id === 'meteor')!.units[0].id, [u, v] = sky.field.at(.5)
  const star = sky.crowd.spawn(spark, 0, u, v, FRONT, -1)
  const near = sky.crowd.spawn('titan', 1, u + 7, v, FRONT, -1), full = sky.crowd.hp[near]
  sky.crowd.hp[star] = -1
  run(sky, 2.5)
  assert.equal(strength(sky, 0), 0)
  assert.ok(sky.crowd.hp[near] < full - 2, 'the fallen star hits whoever is near')
})

test('soldiers of a better camp are tougher and hit harder', () => {
  const seen = LEVELS.map(level => {
    const battle = field({ core: 6 })
    put(battle, 0, 'barracks', level)
    run(battle, 9, () => strength(battle, 0) > 0)
    const i = battle.crowd.alive.indexOf(1, 0)
    let k = i; while (UNITS[battle.crowd.type[k]].id !== 'rifle' || battle.crowd.side[k] !== 0) k++
    assert.equal(battle.crowd.rank[k], level - 1)
    return battle.crowd.max[k]
  })
  seen.forEach((hp, k) => assert.ok(Math.abs(hp / seen[0] - RANK_HP[k]) < .001, seen.join()))
  assert.ok(RANK_DAMAGE.every((value, k) => !k || value > RANK_DAMAGE[k - 1]))
})

test('strength counts with gear, in the army and inside a place, and nobody loses his gear there', () => {
  const battle = field({ core: 6 }), site = closest(battle, 0), { crowd } = battle, own = battle.sides[0], worth = RANK_WORTH[3]
  const veteran = crowd.spawn('rifle', 0, ...battle.field.at(.1), FRONT, -1, 0, 0, 3)
  assert.ok(worth > 1.2 && Math.abs(own.power - worth) < 1e-6)
  crowd.remove(veteran)
  assert.equal(own.power, 0)
  hand(battle, site, 0)
  site.inside.fill(0); site.force = 0
  for (let k = 0; k < 9; k++) crowd.spawn('rifle', 0, site.x + 2 + k * .3, site.y, RELIEF, site.index, 0, 0, k % 2 ? 3 : 0)
  run(battle, 4)
  assert.ok(Math.abs(site.force - 5 - 4 * worth) < .01, `${site.force} inside`)
  troop(battle, 1, 'spit', 12, site.x + 10, site.y, RAID, site.index)
  run(battle, 1.5, () => strength(battle, 0, HOLD) > 0)
  const ranks = Array.from({ length: crowd.top }, (_, i) => i).filter(i => crowd.alive[i] && crowd.side[i] === 0 && crowd.duty[i] === HOLD && UNITS[crowd.type[i]].id === 'rifle').map(i => crowd.rank[i])
  assert.deepEqual([ranks.filter(r => r === 0).length, ranks.filter(r => r === 3).length], [5, 4])
})

test('home ground: a shield that wears off until the storm breaks it, and towers that aim better at whoever is close', () => {
  const battle = field({ core: 6 }, { core: 6 }), { core } = battle.sides[0], home = battle.crowd.spawn('titan', 0, core.x + 8, core.y), away = battle.crowd.spawn('titan', 0, ...battle.field.at(.5)), seen: number[] = []
  for (const at of [1, STORM / 2, STORM, STORM + 60, STORM + 160]) { battle.time = at; battle.step(); seen.push(battle.shelter(home)); assert.equal(battle.shelter(away), 1) }
  assert.ok(seen[0] < .5 && seen.every((value, k) => !k || value > seen[k - 1]) && seen.at(-1) === 1, seen.join())
  assert.equal(battle.shield.left, 0)
  const hurt = (along: number) => {
    const range = field({ core: 6 }, { core: 6 }); put(range, 0, 'gatling')
    // Titans take it without falling, and they do not walk away in the time it takes.
    troop(range, 1, 'behemoth', 6, ...range.field.at(along))
    const before = health(range, 1); run(range, 5); return before - health(range, 1)
  }
  assert.ok(hurt(.12) > hurt(.8) * 1.4, `${hurt(.12)} close by, ${hurt(.8)} far away`)
})

test('the last resort charges for three minutes, opens on the brink, and only once', () => {
  assert.ok(PERIL.after >= 180)
  const battle = field({ core: 6 }, { core: 6 })
  for (let k = 0; k < 3; k++) put(battle, 1, 'pit')
  troop(battle, 1, 'spit', 200, ...battle.field.at(.6)); troop(battle, 0, 'rifle', 6, ...battle.field.at(.02))
  run(battle, 3)
  assert.equal(battle.resort(0), 'cooling')
  battle.time = PERIL.after + 1
  run(battle, 1)
  const before = strength(battle, 1), own = strength(battle, 0)
  assert.equal(battle.resort(0), null)
  battle.step()
  assert.ok(strength(battle, 1) < before && strength(battle, 0) > own + 60)
  assert.equal(battle.resort(0), 'spent')
})

test('a battle always ends: buildings give way in the storm and then both cores burn', () => {
  const battle = field()
  battle.time = STORM + 60
  const tower = put(battle, 1, 'quills')
  battle.batter(tower, 100, 0)
  assert.ok(tower.max - tower.hp > 150)
  battle.time = BURNING + 1
  run(battle, 240)
  assert.notEqual(battle.winner, null)
  const { time } = battle
  battle.step()
  assert.equal(battle.time, time, 'nothing happens after the end')
  assert.equal(battle.build(0, 'barracks'), 'over')
})

test('the same seed always gives the same battle, and two generals play it out without any help', () => {
  const play = (seed: number) => {
    const battle = new Battle({ map: MAPS[seed % MAPS.length].id, layout: seed, sides: [{ race: 'human', gold: 320, eco: 1 }, { race: 'swarm', gold: 320, eco: 1 }] }, seed), generals = [0, 1].map(side => new Commander(battle, side as Side, { seed: seed + side }))
    let stuck = 0, looks = 0
    const result = playOut(battle, [...generals, { update() { const all = battle.sides[0].count + battle.sides[1].count; if (battle.ticks % 60 === 0 && all > 300) { looks++; stuck += idle(battle) / all } } }], 150)
    return { result, stuck: stuck / looks, taken: battle.contest.sites.filter(s => s.owner !== NEUTRAL).length, mark: Array.from(battle.crowd.x.slice(0, battle.crowd.top)).reduce((sum, x) => sum + x, 0) }
  }
  const one = play(12), two = play(12), other = play(13)
  assert.deepEqual(one, two)
  assert.notEqual(one.mark, other.mark)
  for (const { result, stuck, taken } of [one, other]) {
    assert.ok(result.made[0] > 500 && result.made[1] > 500 && result.lost[0] > 200 && result.lost[1] > 200)
    assert.ok(stuck < .04, `${(stuck * 100).toFixed(1)}% of the troops stand around`)
    assert.ok(taken >= 3, `only ${taken} places taken`)
  }
})

test('the steward does only what it is asked to', () => {
  const deeds = (duties: { base: boolean; sites: boolean; tactics: boolean }) => {
    const battle = field({ gold: 900, eco: 2, core: 2 }, { core: 2 }), steward = new Commander(battle, 0, { duties }), done = new Set<string>()
    for (let k = 0; k < 4; k++) put(battle, 0, 'barracks', 3)
    troop(battle, 1, 'spit', 120, ...battle.field.at(.5))
    for (const o of battle.sides[0].tactics) o.charge = 1
    while (battle.time < 45) { steward.update(); if (steward.deed) { done.add(steward.deed.k); steward.deed = null } battle.step() }
    return done
  }
  const nothing = { base: false, sites: false, tactics: false }
  assert.deepEqual([...deeds(nothing)], [])
  const base = deeds({ ...nothing, base: true }), places = deeds({ ...nothing, sites: true }), tactics = deeds({ ...nothing, tactics: true })
  assert.ok(base.has('build') && !base.has('raid') && !base.has('cast'))
  assert.ok(places.has('raid') && !places.has('build') && !places.has('cast'))
  assert.deepEqual([...tactics], ['cast'])
})

test('a beginner who only builds and sends troops beats the lowest difficulty', () => {
  const band = BANDS[0], battle = new Battle({ map: 'dune', layout: 3, sides: [{ race: 'human', gold: 320, eco: 1 }, { race: 'swarm', gold: band.gold, eco: band.eco }] }, 3)
  const { winner, time } = playOut(battle, [new Novice(battle, 0), new Commander(battle, 1, { wit: band.wit, seed: 5 })])
  assert.equal(winner, 0)
  assert.ok(time > 90 && time < 600, `${time.toFixed(0)} s`)
})

test('camp after camp and never an upgrade loses, even at the lowest difficulty', () => {
  const [band] = BANDS, battle = new Battle({ map: 'dune', layout: 3, sides: [{ race: 'human', gold: 320, eco: 1 }, { race: 'swarm', gold: band.gold, eco: band.eco }] }, 3)
  const { winner } = playOut(battle, [new Masher(battle, 0), new Commander(battle, 1, { wit: band.wit, seed: 5 })])
  assert.equal(winner, 1)
  assert.ok(battle.sides[0].stats.made > 500, 'it did send a lot of them')
})

test('the opening hints lead through one battle and point at things that exist', () => {
  const battle = field({ gold: 2000, eco: 1 }), screen = { menu: false, choice: false, struct: null, site: null, helped: false }
  for (const tip of TIPS) { const { zh, en } = tip.text(battle, 0); assert.ok(zh.length > 8 && en.length > 8 && !/undefined|NaN/.test(zh + en)) }
  assert.equal(TIPS[0].done!(battle, 0), false)
  battle.build(0, 'barracks')
  assert.equal(TIPS[0].done!(battle, 0), true)
  assert.match(TIPS[2].mark(battle, 0, screen)!, /^site:\d+$/)
  battle.contest.send(0, 0, 50)
  assert.equal(TIPS[2].done!(battle, 0), true)
})

test('garrisons on their way change sides of the fight when the place falls before they arrive', () => {
  const battle = field(), site = closest(battle, 0)
  hand(battle, site, 0)
  const [x, y] = battle.field.rallyAt(0, site.index)
  troop(battle, 0, 'rifle', 12, x, y, RELIEF, site.index)
  site.owner = 1
  // Before the turret of the place, which now belongs to the enemy, gets its first shot off.
  run(battle, .3)
  assert.equal(strength(battle, 0, RELIEF), 0)
  assert.ok(strength(battle, 0, RAID, site.index) >= 12)
})
