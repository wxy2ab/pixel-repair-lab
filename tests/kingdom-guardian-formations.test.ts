// What the game is about: a wedge splits a block, a snake and a flying wing shut it in, a half moon makes the many wait their turn,
// bands of three find the gap, and every weapon has one that answers it. All of that has to come out of where people stand.
import assert from 'node:assert/strict'
import test from 'node:test'
import { ARMS, MATCH, matchups, versus } from '../src/web/minigames/kingdom-guardian/arms'
import { answer, counsel } from '../src/web/minigames/kingdom-guardian/counsel'
import { ALLY, DOWN, FOE, REEL } from '../src/web/minigames/kingdom-guardian/crowd'
import type { Battle, Fx } from '../src/web/minigames/kingdom-guardian/engine'
import { banded, BLADE, FORM_PLANS, FORMS, formsOf, filesOf, partOf, SHADOW, SHIELD, type Form } from '../src/web/minigames/kingdom-guardian/formations'
import { waveAt, levelDef } from '../src/web/minigames/kingdom-guardian/levels'
import { begin, chain, foresee, handsFor, JAMMED, LINK, linkTime } from '../src/web/minigames/kingdom-guardian/maneuvers'
import { shake, STEEL } from '../src/web/minigames/kingdom-guardian/nerve'
import type { Squad } from '../src/web/minigames/kingdom-guardian/squads'
import { COMMANDS, commandWait, GRANDS, isGrand, ROPES, type Grand } from '../src/web/minigames/kingdom-guardian/tactics'
import { SAY } from '../src/web/minigames/kingdom-guardian/text'
import { ALLY_KINDS, FOE_KINDS, UNITS } from '../src/web/minigames/kingdom-guardian/units'
import { bodies, draw, field, plain, PLAIN, raise, run, strength } from './kingdom-guardian-field'

const { x: X, z: Z } = PLAIN
type Foe = 'grunt' | 'pikeman' | 'legion' | 'rider'
/** One square of the horde after another comes down the meadow at three blocks of ours, who wait until a command is given. */
function meeting(foes: number, o: { seed?: number; ours?: number; kind?: Foe; from?: number; block?: number } = {}) {
  const b = plain(o.seed), many = o.ours ?? 20, block = o.block ?? 50, prey: Squad[] = []
  for (let left = foes, z = o.from ?? 20; left > 0; left -= block) { const q = draw(b, o.kind ?? 'grunt', Math.min(left, block), X, z); prey.push(q); z -= q.len + 5 }
  const ours = [draw(b, 'footman', many, X - 5, Z), draw(b, 'footman', many, X, Z), draw(b, 'warrior', Math.ceil(many / 2), X + 5, Z)]
  return { b, prey, ours, target: prey[0] }
}
/** Lets our people wait until the enemy is this near, and then gives the command. */
function give(b: Battle, ours: Squad[], target: Squad, kind: Grand, near: number, hear?: (e: Fx) => void) {
  const gap = () => Math.min(...ours.map(q => Math.hypot(q.x - target.x, q.z - target.z)))
  assert.ok(run(b, 30, () => { for (const q of ours) { q.target = 0; q.v = 0; q.think = 9 } return gap() < near }, hear), 'the horde comes within reach')
  const at = b.squads.centre(target), ahead = kind === 'vee' || kind === 'moon'
  assert.ok(begin(b, kind, ahead ? X : at.x, ahead ? Z - 3 : at.z), `${kind} is taken up`)
}
/** How near they let the enemy come before each of the commands is given. */
const NEAR: Record<Grand, number> = { wedge: 15, snake: 13, vee: 22, moon: 19 }
/** Whole skirmishes of thirty-three against a crowd, with these commands one after another, and what is left of ours in the end on average. */
function clash(foes: number, block: number, kinds: Grand[], o: { kind?: Foe; seeds?: number } = {}) {
  let left = 0
  const seeds = o.seeds ?? 3
  for (let seed = 1; seed <= seeds; seed++) {
    const { b, ours, target } = meeting(foes, { seed, ours: 13, block, kind: o.kind }), was = strength(b, 1)
    let next = 0
    if (kinds.length) give(b, ours, target, kinds[next], NEAR[kinds[next++]])
    run(b, 70, () => {
      // Whatever comes next is called for as soon as the last one is over and the enemy is near enough again.
      if (next < kinds.length && !b.feats.length && b.tick % 3 === 0) {
        const foe = b.squads.list.filter(q => !q.side && q.count && !q.flee).sort((p, q) => q.z - p.z)[0], kind = kinds[next], at = foe && b.squads.centre(foe)
        if (foe && b.squads.list.some(q => q.side && q.count && Math.hypot(q.x - foe.x, q.z - foe.z) < NEAR[kind]) && begin(b, kind, kind === 'vee' || kind === 'moon' ? X : at.x, kind === 'vee' || kind === 'moon' ? Z - 3 : at.z)) next++
      }
      return !b.crowd.count[ALLY] || !b.crowd.count[FOE]
    })
    left += strength(b, 1) / was
  }
  return left / seeds
}

// ---- the four manoeuvres -----------------------------------------------------------------------------------------------

test('a wedge goes right through a square and leaves two blocks, one on each side of the gap', () => {
  const { b, ours, target } = meeting(50), news: Fx[] = []
  give(b, ours, target, 'wedge', 15, e => news.push(e))
  assert.ok(run(b, 14, () => b.tally.splits > 0, e => news.push(e)), 'they come out on the other side')
  const halves = b.squads.list.filter(q => !q.side && q.count)
  assert.equal(halves.length, 2)
  assert.ok(halves.every(q => q.count >= 4 && q.dazed > b.clock), 'neither knows what has hit it')
  // The gap between them is where the wedge has gone.
  const [p, q] = halves.map(h => b.squads.centre(h)), lead = ours.map(o => b.squads.centre(o)), mid = { x: lead.reduce((n, o) => n + o.x, 0) / 3, z: lead.reduce((n, o) => n + o.z, 0) / 3 }
  assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 2, 'they stand apart')
  assert.ok((p.x - mid.x) * (q.x - mid.x) < 0 || Math.abs(p.x - q.x) > 2, 'one to the left and one to the right')
  assert.ok(['charge', 'crash', 'split', 'chain'].every(k => news.some(e => e.k === k)), 'the picture hears about all of it')
  assert.ok(b.squads.list.filter(o => !o.side).some(o => o.nerve < .8), 'and it has cost them heart')
})

test('inside a ring hardly anybody can raise an arm, while those outside have several of ours at them', () => {
  const { b, ours, target } = meeting(80, { ours: 14, block: 80 })
  let shut: Fx | undefined
  give(b, ours, target, 'snake', 13)
  assert.ok(run(b, 14, () => !!shut, e => { if (e.k === 'shut') shut = e }), 'the ring closes')
  assert.equal(b.tally.rings, 1)
  assert.ok(shut!.m! < shut!.n! * .72, `${shut!.m} of ${shut!.n} can reach somebody`)
  assert.ok(target.halt, 'it gets no further')
  const c = b.crowd, { x, z } = b.squads.centre(target), alive = target.slots.filter(i => i >= 0), inner = alive.filter(i => Math.hypot(c.x[i] - x, c.z[i] - z) < 1.6)
  assert.ok(inner.length > 0 && inner.some(i => c.jam[i] > JAMMED), 'those in the middle are wedged in')
  // Ours stand on every side of it.
  const sides = new Set(ours.flatMap(q => q.slots.filter(i => i >= 0)).filter(i => Math.hypot(c.x[i] - x, c.z[i] - z) < 9).map(i => Math.floor((Math.atan2(c.x[i] - x, c.z[i] - z) + Math.PI) / (Math.PI / 2)) % 4))
  assert.equal(sides.size, 4, 'ours are all round it')
})

test('a flying wing opens in a V and closes on the first block that runs into it', () => {
  const { b, ours, target } = meeting(50, { from: 8 }), news: string[] = []
  give(b, ours, target, 'vee', 33, e => news.push(e.k))
  const f = b.feats[0], wing = f.spots.map(s => (s.x - f.x) * f.dx + (s.z - f.z) * f.dz)
  assert.ok(Math.max(...wing) > Math.min(...wing) + 2.5, 'the arms reach ahead of the middle')
  assert.ok(run(b, 20, () => b.tally.wings > 0, e => news.push(e.k)), 'the wings close')
  assert.ok(target.upset > b.clock, 'for a while it has no front any more')
  assert.ok(news.includes('wings') && news.includes('ring'))
  assert.ok(ours.some(q => q.drive), 'the arms come in at a run')
})

test('wings that are still on their way close on nobody, and whoever points at a block has them wait before it', () => {
  for (const off of [12, 20]) {
    const b = plain(), foe = draw(b, 'grunt', 45, X, Z - off), ours = [draw(b, 'footman', 14, X - 3, Z + 10), draw(b, 'footman', 14, X + 3, Z + 10)]
    run(b, 1)
    const at = b.squads.centre(foe), plan = foresee(b, 'vee', at.x, at.z)
    assert.ok(plan.spots.every(p => p.z > foe.z + 3 && p.z < Z + 12), 'their places lie between the two armies')
    assert.ok(begin(b, 'vee', at.x, at.z))
    let round = -1
    run(b, 20, () => round >= 0, e => {
      if (e.k !== 'ring') return
      const c = b.squads.centre(foe)
      round = ours.flatMap(q => q.slots).filter(i => i >= 0 && Math.hypot(b.crowd.x[i] - c.x, b.crowd.z[i] - c.z) < foe.len / 2 + foe.hw + 7).length
    })
    assert.ok(round >= 14, `most of ours are there when the wings close: ${round} of 28`)
  }
})

test('before a half moon the crowd gets in its own way, and those who stand fight all the harder', () => {
  const { b, ours, target } = meeting(150, { ours: 12 })
  let jam = 0, resolve = 0
  give(b, ours, target, 'moon', 19)
  run(b, 16, () => { for (const i of bodies(b, FOE)) jam = Math.max(jam, b.crowd.jam[i]); for (const q of ours) resolve = Math.max(resolve, q.resolve); return false })
  assert.equal(b.tally.moons, 1, 'the stand has paid off')
  assert.ok(jam > JAMMED, `crowded up to ${jam.toFixed(2)}`)
  assert.ok(resolve > .15, `${(resolve * 100).toFixed(0)}% harder`)
})

test('thirty-three beat ninety with any of the manoeuvres, and lose without them', () => {
  const bare = clash(90, 90, [])
  assert.ok(bare < .15, `${bare.toFixed(2)} of ours is left without a command`)
  for (const kind of Object.keys(GRANDS) as Grand[]) { const left = clash(90, 90, [kind]); assert.ok(left > .22, `${kind}: ${left.toFixed(2)} of ours is left`) }
})

test('one manoeuvre after another beats five times as many', () => {
  const ways: Grand[][] = [['moon', 'wedge'], ['moon', 'vee']]
  for (const way of ways) { const left = clash(160, 80, way, { seeds: 4 }); assert.ok(left > .12, `${way.join(' and ')}: ${left.toFixed(2)} of ours is left`) }
  const bare = clash(160, 80, [], { seeds: 4 })
  assert.ok(bare < .02, `${bare.toFixed(2)} without a command`)
})

test('none of the manoeuvres is the answer to everything', () => {
  // Points stop a wedge, and whoever comes round them has the better of it.
  const pikes = Object.fromEntries((['wedge', 'snake', 'vee', 'moon'] as Grand[]).map(k => [k, clash(50, 50, [k], { kind: 'pikeman' })])) as Record<Grand, number>
  assert.ok(pikes.wedge < .15 && Math.min(pikes.snake, pikes.vee) > pikes.wedge + .25, Object.entries(pikes).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '))
  // One ring holds one block, and the next one falls on its back. A wedge goes on into the next, and wings close on it as well.
  const [ring, point, wings] = (['snake', 'wedge', 'vee'] as Grand[]).map(k => clash(100, 50, [k], { seeds: 4 }))
  assert.ok(Math.min(point, wings) > ring + .15, `ring ${ring.toFixed(2)}, wedge ${point.toFixed(2)}, wing ${wings.toFixed(2)}`)
  // A single big square is what the ring is for.
  const one = clash(90, 90, ['snake']), open = clash(90, 90, ['vee'])
  assert.ok(one > open + .1, `ring ${one.toFixed(2)}, wing ${open.toFixed(2)}`)
})

/** One of the big ones comes down the meadow at so many footmen in three blocks, who wind a snake round it at once. */
function hunt(kind: 'ogre' | 'golem' | 'titan' | 'catapult', men: number, seed = 1) {
  const b = plain(seed), prey = draw(b, kind, 1, X, Z - 12), news: Fx[] = []
  for (let k = 0; k < 3; k++) draw(b, 'footman', men / 3, X + (k - 1) * 6, Z + 8)
  const hear = (e: Fx) => { news.push(e) }
  run(b, 1, undefined, hear)
  const at = b.squads.centre(prey)
  assert.ok(begin(b, 'snake', at.x, at.z), 'the snake is taken up')
  return { b, prey, news, hear, big: bodies(b, FOE)[0], heard: (k: string) => news.filter(e => e.k === k) }
}

test('a snake round a giant throws ropes, and enough hands pull it down before its blow lands', () => {
  const { b, prey, big, hear, heard } = hunt('ogre', 15), c = b.crowd
  assert.equal(handsFor(prey), ROPES.hands.ogre)
  assert.ok(run(b, 6, () => bodies(b, ALLY).some(i => c.rope[i] === big), hear), 'the ropes fly')
  // It lifts its club over those who hold them, and gets no further.
  c.raise[big] = .4
  assert.ok(run(b, 6, () => c.act[big] === DOWN, hear), 'down it comes')
  assert.equal(b.tally.felled, 1)
  assert.equal(c.raise[big], 0, 'the club never came down')
  assert.ok(heard('heave').length === 1 && heard('topple').length === 1 && heard('topple')[0].n! >= ROPES.hands.ogre!, 'the picture hears how many hands were on the ropes')
  assert.ok(run(b, 1, () => heard('felled').length > 0, hear), 'the ground shakes')
  assert.ok(bodies(b, ALLY).every(i => c.rope[i] < 0), 'nobody holds on to a rope any longer: they need both hands')
  assert.ok(run(b, 5, () => !c.count[FOE], hear), 'fifteen are upon an ogre before it is back on its feet')
  assert.ok(c.count[ALLY] >= 13, `${c.count[ALLY]} of fifteen are left`)
  // The same fifteen without a rope are swept away.
  const plainly = plain(1)
  draw(plainly, 'ogre', 1, X, Z - 12)
  for (let k = 0; k < 3; k++) draw(plainly, 'footman', 5, X + (k - 1) * 6, Z + 8)
  run(plainly, 40, () => !plainly.crowd.count[ALLY] || !plainly.crowd.count[FOE])
  assert.ok(plainly.crowd.count[FOE], 'head on it beats them')
})

test('too few hands pull in vain, a giant that has been down once is harder to bring down again, and nobody ropes an engine', () => {
  const few = hunt('golem', 12)
  run(few.b, 14, () => !few.b.crowd.count[ALLY], few.hear)
  assert.equal(few.b.tally.felled, 0, 'twelve are not enough for a golem')
  const { b, prey, big, hear, heard } = hunt('golem', 24), c = b.crowd, need = handsFor(prey)
  assert.ok(run(b, 9, () => heard('felled').length > 0, hear), 'twenty-four are')
  assert.ok(handsFor(prey) > need, 'it has learnt')
  const had = c.hp[big]
  assert.ok(run(b, ROPES.lies + ROPES.rises + 1, () => c.act[big] < REEL, hear), 'it gets up again')
  assert.ok(had - c.hp[big] > c.maxHp[big] * .4, 'and has lost much of its strength on the ground')
  const engine = hunt('catapult', 24)
  assert.equal(handsFor(engine.prey), 0)
  run(engine.b, 9, () => !engine.b.crowd.count[ALLY], engine.hear)
  assert.ok(!engine.b.tally.felled && !engine.heard('heave').length)
})

test('blocks that are drawn up as a snake pull a giant down on their own account, but only when there are enough of them', () => {
  const meet = (men: number) => {
    const b = plain(1), prey = draw(b, 'ogre', 1, X, Z - 12)
    b.shapeFor = () => 'snake'
    draw(b, 'footman', men, X, Z + 6, { form: 'snake' })
    run(b, 12, () => !b.crowd.count[ALLY] || !b.crowd.count[FOE] || b.tally.felled > 0)
    return { felled: b.tally.felled, prey }
  }
  assert.equal(meet(14).felled, 1)
  assert.equal(meet(6).felled, 0)
})

test('the picture tells beforehand how many hands a giant takes, and the counsel does not send too few', () => {
  const b = plain(1), prey = draw(b, 'titan', 1, X, Z - 10), at = b.squads.centre(prey)
  draw(b, 'footman', 12, X, Z + 2)
  b.phase = 'playing'
  const o = foresee(b, 'snake', at.x, at.z), sum = SAY.feat(o, prey.def.name)
  assert.ok(!o.why && o.need === ROPES.hands.titan && o.heads < o.need!)
  assert.ok(sum.zh.includes(String(o.need)) && sum.zh.includes(String(o.heads)) && sum.en.includes(String(o.need)))
  const lone = counsel(b, 'snake')
  for (const x of [-7, 7]) draw(b, 'footman', 12, X + x, Z + 2)
  const many = counsel(b, 'snake')
  assert.ok(many && many.worth > (lone?.worth ?? 0) * 3, `${lone?.worth} with twelve, ${many?.worth} with thirty-six`)
  assert.notEqual(SAY.feat(foresee(b, 'snake', at.x, at.z), prey.def.name).zh, sum.zh)
})

test('nobody takes up a manoeuvre without people or without an enemy, and the picture shows beforehand who takes part', () => {
  const { b, target } = meeting(50)
  assert.equal(foresee(b, 'wedge', target.x, target.z).why, undefined)
  const o = foresee(b, 'snake', target.x, target.z)
  assert.equal(o.target, target)
  assert.ok(o.heads >= 20 && o.squads.every(q => q.side === 1))
  const none = plain()
  draw(none, 'grunt', 40, X, 20)
  assert.equal(foresee(none, 'wedge', X, 20).why, 'nobody')
  assert.equal(begin(none, 'wedge', X, 20), false)
  const calm = plain()
  draw(calm, 'footman', 20, X, Z)
  assert.equal(foresee(calm, 'snake', X, 20).why, 'nothing')
  // Archers stay where they are: they have no business in a wedge.
  const bows = plain()
  draw(bows, 'archer', 20, X, Z); draw(bows, 'grunt', 40, X, 25)
  assert.equal(foresee(bows, 'wedge', X, 25).why, 'nobody')
})

test('a command given in a real battle is carried out by the troops nearby, has to rest, and rests less with practice', () => {
  const b = field([{ kind: 'grunt', count: 90, files: 9 }], { gap: 400 }, 4)
  for (const at of [.6, .66, .72]) raise(b, 'barracks', at, 7)
  assert.equal(b.give('wedge', 20, 40), false, 'nobody is out yet')
  const near = () => { const foe = b.squads.list.find(q => !q.side && q.count && b.entered(q)); return foe && b.squads.list.some(q => q.side && q.count > 7 && Math.hypot(q.x - foe.x, q.z - foe.z) < 20) ? foe : null }
  assert.ok(run(b, 60, () => !!near()))
  const foe = near()!, at = b.squads.centre(foe)
  assert.ok(b.give('snake', at.x, at.z))
  assert.equal(b.tally.commands, 1)
  assert.ok(b.wait.snake > 1 && b.readiness('snake') < 1 && b.readiness('vee') === 1, 'only the one that was given rests')
  assert.equal(b.give('snake', at.x, at.z), false)
  for (const k of COMMANDS) assert.ok(commandWait(k, { 'tac-orders': 2 }) < commandWait(k, {}), k)
})

// ---- heart and chains --------------------------------------------------------------------------------------------------

test('a block that has lost heart runs, takes others along, comes to its senses, and has less heart from then on', () => {
  const b = plain(), first = draw(b, 'grunt', 40, X, 18), second = draw(b, 'grunt', 40, X, 9)
  run(b, 5)
  const where = () => { const l = first.slots.filter(i => i >= 0); return l.reduce((n, i) => n + b.crowd.z[i], 0) / l.length }, calm = second.nerve, from = where()
  shake(b, first, 2)
  assert.ok(first.flee && b.tally.routs >= 1 && b.tally.routed >= 40)
  assert.ok(second.nerve < calm || second.flee, 'fear is catching')
  run(b, 2.5)
  assert.ok(where() < from - 6, 'they run back where they came from')
  assert.ok(run(b, 12, () => !first.flee && first.count > 0), 'it rallies')
  assert.ok(first.nerve < .9)
})

test('whoever is shut in and breaks lays down his arms, and nobody has to fight him any more', () => {
  const { b, ours, target } = meeting(60, { ours: 14, block: 60 })
  give(b, ours, target, 'snake', 13)
  assert.ok(run(b, 14, () => b.tally.rings > 0))
  shake(b, target, 3)
  assert.ok(run(b, 9, () => b.tally.yielded > 0), 'they surrender')
  assert.equal(target.count, 0)
})

test('giants, bones and berserkers know no fear, and a shield wall and a drum steady everybody else', () => {
  for (const kind of ['ogre', 'golem', 'titan', 'berserker', 'skeleton', 'bomber'] as const) assert.equal(STEEL[kind], undefined, kind)
  const loss = (cover: boolean, drum: boolean) => { const b = plain(), q = draw(b, 'legion', 30, X, 20, cover ? { cover: 'shields' } : {}); if (drum) draw(b, 'drummer', 1, X, 17, { files: 1 }); run(b, .2); const was = q.nerve; shake(b, q, .5); return was - q.nerve }
  assert.ok(loss(true, false) < loss(false, false) * .6)
  assert.ok(loss(false, true) < loss(false, false) * .8)
})

test('one feat after another makes a chain: a new trick gets the commands ready sooner than the same one again, and every third link rolls the drums', () => {
  const b = plain(), rested = (kind: Parameters<typeof chain>[1]) => { for (const k of COMMANDS) b.wait[k] = commandWait(k, b.studies); chain(b, kind, X, Z); return 1 - b.wait.wedge / commandWait('wedge', b.studies) }
  const first = rested('split'), again = rested('split'), fresh = rested('ring')
  assert.equal(b.links.n, 3)
  assert.ok(b.drums > 0, 'the third link carries the army away')
  assert.ok(Math.abs(again - LINK.stale) < 1e-6 && first > again * 2 && fresh > first, `${first.toFixed(2)}, ${again.toFixed(2)}, ${fresh.toFixed(2)}`)
  run(b, linkTime(3) + 1)
  chain(b, 'rout', X, Z)
  assert.equal(b.links.n, 1, 'whoever waits too long starts again')
  assert.ok(linkTime(20) < linkTime(1), 'a long chain leaves less time')
})

// ---- bands of three ----------------------------------------------------------------------------------------------------

test('a band is a shield, a blade and somebody who waits for the gap, whatever shape its block is in', () => {
  for (const form of ['block', 'line', 'snake', 'vee', 'wedge'] as Form[]) for (const n of [18, 27, 36]) {
    const files = filesOf(form, n, UNITS.footman, 24, true), parts = Array.from({ length: files }, (_, f) => partOf(files, f))
    if (form !== 'wedge') assert.equal(files % 3, 0, `${form} of ${n}: ${files} files`)
    const count = (p: number) => parts.filter(q => q === p).length
    assert.ok(Math.max(count(1), count(2), count(3)) - Math.min(count(1), count(2), count(3)) <= 1, `${form}: ${parts}`)
  }
  // They walk with the shields a step ahead, and once there is somebody to fight everybody knows his part.
  const b = plain(), q = draw(b, 'footman', 27, X, Z, { trio: true }), c = b.crowd, ahead = (part: number) => { const l = q.slots.filter((i, k) => i >= 0 && partOf(q.files, k % q.files) === part); return l.reduce((n, i) => n - c.z[i], 0) / l.length }
  draw(b, 'grunt', 40, X, 22)
  assert.ok(ahead(SHIELD) > Math.max(ahead(BLADE), ahead(SHADOW)) + .1, 'the shields walk a step ahead')
  assert.ok(run(b, 20, () => q.eager))
  const of = (part: number) => q.slots.filter(i => i >= 0 && c.role[i] === part).length
  assert.ok(of(SHIELD) === 9 && of(BLADE) === 9 && of(SHADOW) === 9, `${of(SHIELD)}, ${of(BLADE)}, ${of(SHADOW)}`)
  assert.ok(ALLY_KINDS.filter(k => banded(UNITS[k])).length >= 3 && !banded(UNITS.knight) && !banded(UNITS.archer) && !banded(UNITS.mech))
})

test('bands of three find many more gaps than soldiers who fight each for himself, and come out of it stronger', () => {
  const fight = (trio: boolean, form: Form) => { let left = 0, theirs = 0, crits = 0; for (const seed of [1, 2, 3, 4]) { const b = plain(seed); draw(b, 'grunt', 60, X, 26); draw(b, 'footman', 27, X, 40, { trio, form }); run(b, 60, () => !b.crowd.count[ALLY] || !b.crowd.count[FOE]); left += strength(b, 1); theirs += strength(b, 0); crits += b.tally.crits } return { left, theirs, crits } }
  for (const form of ['block', 'line', 'snake'] as Form[]) {
    const bands = fight(true, form), each = fight(false, form)
    assert.ok(bands.crits > each.crits * 1.5, `${form}: ${bands.crits} against ${each.crits} blows that go home`)
    assert.ok(bands.left - bands.theirs > each.left - each.theirs, `${form}: ${(bands.left - bands.theirs).toFixed(0)} against ${(each.left - each.theirs).toFixed(0)}`)
  }
})

// ---- weapon against weapon ---------------------------------------------------------------------------------------------

test('every weapon has the better of some and the worse of others, and there is an answer to everybody', () => {
  const all = [...ALLY_KINDS, ...FOE_KINDS]
  for (const a of all) for (const d of all) assert.ok(versus(a, d) + versus(d, a) === 0, `${a} and ${d}`)
  assert.ok(MATCH.better > 1 && MATCH.worse < 1)
  assert.equal(versus('warrior', 'pikeman'), 1, 'axes hew the shafts')
  assert.equal(versus('knight', 'pikeman'), -1, 'and points stop horses')
  assert.equal(versus('knight', 'grunt'), 1, 'a lance rides down swords')
  // No soldier is good against everybody.
  for (const k of ALLY_KINDS.filter(k => !UNITS[k].air && k !== 'archer')) { const m = matchups(k, FOE_KINDS); assert.ok(m.good.length < FOE_KINDS.length / 2, k) }
  // Nobody goes near a keg of powder, giants are for the towers and the heavy pieces, and flyers for whatever shoots upwards.
  for (const k of FOE_KINDS) { const a = answer(k); assert.ok(UNITS[k].powder || UNITS[k].big || UNITS[k].air || a.arms.length || a.feats.length, `what to do about ${k}`); assert.ok(a.arms.every(o => !a.not.includes(o)), k) }
  for (const k of all) { const s = ARMS[k]; assert.ok(s.moves.length && s.reach > 0 && s.beat >= s.time * .9, k) }
})

test('what the table says about weapons shows in the field', () => {
  const duel = (kind: 'warrior' | 'footman', n: number) => { let left = 0; for (const seed of [1, 2, 3]) { const b = plain(seed); draw(b, 'pikeman', 45, X, 26); draw(b, kind, n, X, 40); run(b, 60, () => !b.crowd.count[ALLY] || !b.crowd.count[FOE]); left += strength(b, 1) - strength(b, 0) } return left }
  // Axes and swords for about the same worth, both of them head on against points.
  assert.ok(duel('warrior', 15) > duel('footman', 27), 'axes do better against pikes')
})

test('riders who run onto points from the front are stopped, and break the same block from behind', () => {
  const ride = (behind: boolean) => { let left = 0; for (const seed of [1, 2, 3]) { const b = plain(seed); draw(b, 'pikeman', 40, X, 30); const q = draw(b, 'knight', 10, X, behind ? 14 : 46); if (behind) { b.squads.rally(q, 0, 1); q.route = { ...q.route, x: q.route.x.map(() => X), z: q.route.z.map((_, k) => 14 + k) }; q.dz = 1; b.squads.settle(q) } run(b, 9); left += strength(b, 1) - strength(b, 0) } return left }
  assert.ok(ride(true) > ride(false), 'the same riders, the same pikes')
})

// ---- the shapes themselves ---------------------------------------------------------------------------------------------

test('each formation has a name, what it is good for and what beats it, and every soldier on foot knows several', () => {
  for (const f of FORMS) { const p = FORM_PLANS[f]; for (const t of [p.name, p.about, p.good, p.bad]) assert.ok(t.zh && t.en, f) }
  for (const k of ALLY_KINDS) { const n = formsOf(UNITS[k]).length; assert.ok(UNITS[k].air ? !n : n >= 3, `${k} knows ${n}`) }
  assert.ok(FORM_PLANS.wedge.shock > 1.2 && FORM_PLANS.circle.brace > 1.5 && FORM_PLANS.turtle.missiles < .6 && FORM_PLANS.loose.gapF > 1.4)
})

test('a shape keeps its lines on the march and closes its ranks when somebody falls', () => {
  for (const form of ['wedge', 'vee', 'line', 'snake', 'circle'] as Form[]) {
    const b = plain(), q = draw(b, 'footman', 30, X, 50, { form }), c = b.crowd, march = (s: number) => run(b, s, () => { q.think = 9; return false })
    march(3)
    const lag = () => { let worst = 0; for (const i of q.slots) if (i >= 0) worst = Math.max(worst, Math.min(...q.slots.filter(j => j >= 0 && j !== i).map(j => Math.hypot(c.x[i] - c.x[j], c.z[i] - c.z[j])))); return worst }
    assert.ok(lag() < 2.4, `${form}: nobody is on his own (${lag().toFixed(1)} m)`)
    for (const i of q.slots.filter(i => i >= 0).slice(0, 9)) { b.squads.leave(i); c.remove(i) }
    march(3)
    assert.ok(q.count === 21 && lag() < 2.4, `${form} after losses: ${lag().toFixed(1)} m`)
  }
})

test('the horde learns formations as well, more of them the harder the level', () => {
  const share = (from: number, to: number) => { let n = 0, all = 0; for (let id = from; id <= to; id++) { const l = levelDef(id); for (let w = 0; w < l.waves.length; w++) for (const g of waveAt(l, w)) { all++; if (g.form && g.form !== 'block' || g.trio) n++ } } return n / all }
  const tiers = [share(11, 20), share(21, 30), share(31, 40), share(41, 50)]
  assert.ok(tiers[0] > 0 && tiers.every((v, k) => !k || v > tiers[k - 1] * .95) && tiers[3] > tiers[0] * 1.5, tiers.map(v => v.toFixed(2)).join(', '))
})

test('the four manoeuvres are commands like the others, and each has a key and a place of its own', () => {
  assert.deepEqual(COMMANDS.filter(isGrand), Object.keys(GRANDS))
  for (const k of COMMANDS) assert.ok(commandWait(k, {}) >= 10, k)
})
