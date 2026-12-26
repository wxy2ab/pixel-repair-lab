// The errands and the trials of the stone people: 64, 65, 74 and 75. Most of it happens on an empty stage, without a general, without camps
// on the other side and without anybody who comes by himself, so that every fact is one the test has set up. That the tasks can be won,
// lost and won with three stars against real armies is shown by the stored proofs, see `scripts/interstellar-records.ts`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { Escort } from '../src/web/minigames/interstellar-defense/escorts'
import type { Mission } from '../src/web/minigames/interstellar-defense/missions/kit'
import type { Drops, Waves } from '../src/web/minigames/interstellar-defense/missions/waves'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { capture, read, restore, write } from '../src/web/minigames/interstellar-defense/snapshot'
import { SCRIPTS } from '../src/web/minigames/interstellar-defense/story'
import { missionOf, planOf } from '../src/web/minigames/interstellar-defense/tasks'

const STEP = 1 / 30
type Stage<M> = ReturnType<typeof stage<M>>
/** A task on an empty stage: whoever comes with a wave stays at home, unless it is `busy`. Nobody of ours is there either when we are `alone`. */
function stage<M>(n: number, { busy = false, alone = false } = {}) {
  const session = new Session({ ...planOf(n, 1), leads: [] }, 'test'), { battle } = session, mission = session.mission as unknown as M & Pick<Mission, 'goals' | 'spots' | 'third' | 'state'>
  for (const s of battle.structs.filter(s => s.def && (s.side === 1 || alone))) battle.clear(s)
  const { waves, pods } = mission as unknown as { waves?: Waves; pods?: Drops }
  if (!busy && waves) waves.list = waves.list.map(wave => ({ ...wave, troops: [] }))
  if (!busy && pods) pods.list = pods.list.map(pod => ({ ...pod, troops: [] }))
  return { session, battle, mission, crowd: battle.crowd }
}
const run = (session: Session, seconds: number) => { for (const until = session.battle.time + seconds; session.battle.time < until && !session.over;) session.step() }
const until = (session: Session, seconds: number, done: () => boolean) => { while (session.battle.time < seconds && !session.over && !done()) session.step(); assert.ok(done(), 'it has not come about in time') }
/** Moves the hands of the clock and nothing else. */
const leap = ({ battle }: Session, to: number) => { battle.time = to; battle.ticks = Math.round(to * 30) }
/** Half a step before a moment: whatever is set up now is judged together with it. */
const brink = (session: Session, moment: number) => leap(session, moment - STEP / 2)
/** What the task has reported so far. */
const told = ({ ledger }: Session) => ledger.marks.flatMap(mark => mark.k === 'task' ? [mark.id! + mark.n] : [])
const kill = ({ battle: { crowd } }: Session, i: number) => crowd.strike(i, 1e6, 0, 0, 1 - crowd.side[i], -1, 1, 0)
/** A building goes down in the very next step. */
const smash = ({ battle }: Session, { x, y, side }: { x: number; y: number; side: number }) => battle.plunge(x, y, 1, 0, 1e9, side ? 0 : 1, 'test', 0, 0)
const doom = (session: Session) => smash(session, session.battle.sides[0].core)
const ends = (session: Session, won: boolean, why: string, stars = 0) => { const end = session.end(); assert.ok(end, 'it is not over yet'); assert.deepEqual([end.won, end.why, end.stars], [won, why, stars]) }

// ---- 64 ---------------------------------------------------------------------------------------------
interface Shoulder { rock: number; left: number; machines: { id: number; bites: number; next: number }[] }
const structs = ({ battle, mission }: Stage<Shoulder>) => ({ rock: battle.structById(mission.rock)!, quarries: mission.machines.map(({ id }) => battle.structById(id)!) })
/** Nobody bites any more. */
const muzzle = ({ mission }: Stage<Shoulder>) => { for (const machine of mission.machines) machine.next = 999 }

test('64: whoever marches past breaks the machines without being told to, soon enough for the third star', () => {
  const all = stage<Shoulder>(64), { session } = all
  // They do not mend. Most of the work is done already, so the test need not wait for all of it.
  for (const quarry of structs(all).quarries) quarry.hp = 600
  until(session, 150, () => session.over)
  assert.deepEqual(told(session).filter(word => !word.startsWith('gang')), ['bite1', 'machine1', 'machine2', 'machine3'])
  ends(session, true, 'done', 3)
})
test('64: left alone the machines are through in some three minutes, and every bite goes deeper than the last', () => {
  const all = stage<Shoulder>(64, { alone: true }), { session, battle, mission } = all, bites: number[] = []
  let left = mission.left
  while (!session.over && battle.time < 240) { session.step(); if (mission.left < left && mission.machines[0].next - battle.time > 7.9) bites.push(left - mission.left); left = mission.left }
  assert.ok(bites.length > 20 && bites.every((bite, k) => k === 0 || k === bites.length - 1 || bite > bites[k - 1]))
  assert.deepEqual(told(session).filter(word => !word.startsWith('gang')), ['bite1', 'crack1', 'crack2', 'crack3'])
  ends(session, false, 'mountain')
  assert.ok(battle.time > 170 && battle.time < 200, `it took ${battle.time} s`)
})
test('64: nobody but the machines can harm the mountain', () => {
  const all = stage<Shoulder>(64, { alone: true }), { session, battle, mission } = all, { rock } = structs(all)
  muzzle(all)
  for (const side of [0, 1] as const) battle.plunge(rock.x, rock.y, 6, 500, 5e5, side, 'test', 0)
  run(session, 1)
  assert.deepEqual([mission.left, rock.hp, rock.max === rock.hp], [1, 1e6, true])
})
test('64: exactly three quarters of the shoulder are enough for the third star, a crumb less is not', () => {
  for (const [left, stars] of [[.75, 3], [.7499, 2]] as const) {
    const all = stage<Shoulder>(64, { alone: true }), { session, mission } = all
    muzzle(all); mission.left = left
    for (const quarry of structs(all).quarries) smash(session, quarry)
    session.step()
    ends(session, true, 'done', stars)
  }
})
test('64: the last machine may stop with the very last step, but not together with the own core', () => {
  const night = (last: (all: Stage<Shoulder>) => void) => {
    const all = stage<Shoulder>(64, { alone: true }), { session } = all, [one, two] = structs(all).quarries
    muzzle(all); smash(session, one); smash(session, two); session.step(); brink(session, 240)
    last(all); session.step()
    return session
  }
  ends(night(() => {}), false, 'late')
  ends(night(all => smash(all.session, structs(all).quarries[2] ?? structs(all).quarries.find(Boolean)!)), true, 'done', 3)
  ends(night(all => { smash(all.session, structs(all).quarries.find(Boolean)!); doom(all.session) }), false, 'core')
})

// ---- 65 ---------------------------------------------------------------------------------------------
interface Stars { children: { state: string; x: number; y: number; at: number; escort: Escort | null }[] }
/** The next child comes down right now. */
const drop = ({ session, mission }: Stage<Stars>) => {
  const child = mission.children.find(o => o.state === 'far')!
  leap(session, child.at - 25); session.step(); assert.equal(child.state, 'seen')
  leap(session, child.at); session.step(); assert.equal(child.state, 'down')
  return child
}
/** Somebody of ours happens to stand next to it. */
const meet = ({ session, crowd }: Stage<Stars>, child: Stars['children'][number]) => { crowd.spawn('slinger', 0, child.x - 2, child.y); run(session, .2); assert.equal(child.state, 'walking') }
/** Lets it be at the door at once. */
const arrive = ({ battle, crowd }: Stage<Stars>, { escort }: Stars['children'][number]) => { [crowd.x[escort!.i], crowd.y[escort!.i]] = battle.field.rallyAt(0, -1) }

test('65: a child lands beside its place, waits, and walks home by itself once somebody of ours is next to it', () => {
  const all = stage<Stars>(65, { alone: true }), { session, battle, mission } = all
  for (const [k, child] of mission.children.entries()) {
    until(session, child.at + 1, () => child.state === 'down')
    const [cx, cy] = battle.field.cores[0], site = battle.contest.sites[[1, 3, 4][k]]
    assert.ok(Math.hypot(site.x - child.x, site.y - child.y) < 10 && Math.hypot(cx - child.x, cy - child.y) < Math.hypot(cx - site.x, cy - site.y))
    run(session, 3); assert.equal(child.state, 'down')
    meet(all, child); until(session, child.at + 40, () => child.state === 'home')
  }
  assert.deepEqual(told(session), ['glow1', 'landed1', 'found1', 'home1', 'glow2', 'landed2', 'found2', 'home2', 'glow3', 'landed3', 'found3', 'home3', 'all1'])
  ends(session, true, 'done', 3)
})
test('65: a place in own hands is as good as somebody next to the child', () => {
  const all = stage<Stars>(65, { alone: true }), { session, battle } = all, child = drop(all), site = battle.contest.sites[1]
  run(session, 1); assert.equal(child.state, 'down')
  site.owner = 0; site.force = 5; session.step()
  assert.equal(child.state, 'walking')
})
test('65: a child waits for a minute and not a step longer, and with two of them lost it is over', () => {
  const all = stage<Stars>(65, { alone: true }), { session, mission: { children: [one, two] } } = all
  drop(all)
  leap(session, one.at + 60 - 2 * STEP); session.step(); assert.equal(one.state, 'down')
  session.step(); assert.equal(one.state, 'taken')
  // The second one has come down in the meantime.
  assert.equal(two.state, 'down'); meet(all, two)
  assert.equal(session.over, false)
  kill(session, two.escort!.i); session.step()
  assert.equal(two.state, 'hurt')
  assert.deepEqual(told(session).filter(word => /taken|hurt/.test(word)), ['taken1', 'hurt2'])
  ends(session, false, 'children')
})
test('65: with two of them home the third one is waited for, whatever becomes of it', () => {
  for (const comes of [true, false]) {
    const all = stage<Stars>(65, { alone: true }), { session, mission } = all
    for (let k = 0; k < 2; k++) { const child = drop(all); meet(all, child); arrive(all, child); session.step(); assert.equal(child.state, 'home') }
    assert.equal(session.over, false)
    const last = drop(all); meet(all, last)
    if (comes) arrive(all, last); else kill(session, last.escort!.i)
    session.step()
    ends(session, true, 'done', comes ? 3 : 2)
    assert.deepEqual([mission.third, mission.goals().at(-1)!.state], [comes, comes ? 'done' : 'lost'])
  }
})
test('65: the second child may come in with the very last step, but not together with the end of the core', () => {
  const night = (last: (all: Stage<Stars>, child: Stars['children'][number]) => void) => {
    const all = stage<Stars>(65, { alone: true }), { session } = all, one = drop(all)
    meet(all, one); arrive(all, one); session.step()
    const two = drop(all); meet(all, two); drop(all)
    // The third one still stands there and waits when the time is up.
    all.mission.children[2].at = 230; brink(session, 270)
    last(all, two); session.step()
    return session
  }
  ends(night(() => {}), false, 'late')
  ends(night(arrive), true, 'done', 2)
  ends(night((all, child) => { arrive(all, child); doom(all.session) }), false, 'core')
})

// ---- 74 ---------------------------------------------------------------------------------------------
interface NoRail { fallen: number[]; gaps: number[]; third: boolean }
/** Somebody of the others stands at the edge of a bridge and gets a push outwards, from us, from his own people or from nobody. */
const tip = ({ battle: { field }, mission, crowd }: Stage<NoRail>, by: 0 | 1 | 2, k = 0) => {
  const { x, y } = mission.spots().find(spot => spot.key === 'gap' + k)!, [mx, my] = field.at(k % 2 ? .41 : .27, 0, k < 2 ? 0 : 1), d = Math.hypot(x - mx, y - my), i = crowd.spawn('archer', 1, x, y)
  crowd.strike(i, 1, 40, .2, by, -1, (x - mx) / d, (y - my) / d)
  return i
}
/** So many have gone over already. */
const already = ({ mission }: Stage<NoRail>, n: number) => { for (let k = 0; k < n; k++) mission.fallen.push(-1 - k) }

test('74: whoever our own push sends over the edge counts, and nobody else', () => {
  const all = stage<NoRail>(74, { alone: true }), { session, mission, crowd } = all
  for (const k of [0, 1, 2, 3]) { tip(all, 0, k); run(session, 1.5); assert.equal(mission.fallen.length, k + 1, 'gap ' + k) }
  assert.deepEqual(mission.gaps, [1, 1, 1, 1])
  const before = crowd.feats.brink
  tip(all, 1); tip(all, 2); run(session, 1.5)
  assert.equal(crowd.feats.brink, before + 2, 'they do go over')
  assert.deepEqual([mission.fallen.length, told(session)], [4, ['edge1', 'edge2', 'edge3', 'edge4']])
})
test('74: a push counts for four seconds, and everybody only once', () => {
  const all = stage<NoRail>(74, { alone: true }), { session, battle, mission, crowd } = all, { ledger } = session, fall = (i: number) => battle.witness!.brink(i)
  const one = crowd.spawn('archer', 1, 80, 60), two = crowd.spawn('archer', 1, 82, 60), ours = crowd.spawn('slinger', 0, 84, 60)
  leap(session, 50)
  for (const i of [one, two, ours]) ledger.pushSide[i] = 0
  ledger.pushAt[one] = 46; ledger.pushAt[two] = 45.9; ledger.pushAt[ours] = 50
  for (const i of [one, one, two, ours]) fall(i)
  assert.deepEqual(mission.fallen, [crowd.idOf(one)])
})
test('74: six are enough once the time is up, five are not, and the sixth may fall with the last step', () => {
  const night = (n: number, last: (all: Stage<NoRail>) => void = () => {}) => {
    const all = stage<NoRail>(74, { alone: true }), { session, battle, crowd } = all, i = crowd.spawn('archer', 1, 80, 60)
    already(all, n); brink(session, 210)
    session.ledger.pushSide[i] = 0; session.ledger.pushAt[i] = battle.time
    last(all); session.step()
    return session
  }
  const sixth = ({ battle, crowd }: Stage<NoRail>) => battle.witness!.brink([...crowd.alive.keys()].find(i => crowd.alive[i] === 1 && crowd.side[i] === 1)!)
  ends(night(5), false, 'few')
  ends(night(5, sixth), true, 'done', 2)
  ends(night(6), true, 'done', 2)
  ends(night(6, all => doom(all.session)), false, 'core')
  ends(night(11), true, 'done', 2)
  ends(night(11, sixth), true, 'done', 3)
})
test('74: with six of them over the edge the bridges still have to be held to the end', () => {
  const all = stage<NoRail>(74, { alone: true }), { session, mission } = all
  already(all, 12); leap(session, 209); session.step()
  assert.deepEqual([session.over, mission.goals().map(goal => goal.state)], [false, ['open', 'done', 'done']])
})

// ---- 75 ---------------------------------------------------------------------------------------------
interface Asleep { heard: number[]; lair: number; pods: Drops }
/** So many troopers have just set foot in the circle, or stand right outside it. */
const enter = ({ battle: { sides: [{ core }] }, crowd }: Stage<Asleep>, n: number, far = 14, unit = 'trooper') => Array.from({ length: n }, (_, k) => { const a = -.6 + k * .12; return crowd.spawn(unit, 1, core.x + Math.cos(a) * far, core.y + Math.sin(a) * far) })

test('75: everybody who walks into the circle counts once, whoever flies does not', () => {
  const all = stage<Asleep>(75, { alone: true }), { session, mission, crowd } = all, { core } = session.battle.sides[0]
  enter(all, 2, 24); enter(all, 1, 10, 'swift'); session.step()
  assert.equal(mission.heard.length, 0)
  const [i] = enter(all, 1); session.step(); assert.equal(mission.heard.length, 1)
  // He leaves and comes back.
  crowd.x[i] = core.x + 40; session.step(); crowd.x[i] = core.x + 12; crowd.y[i] = core.y; run(session, .5)
  assert.ok(crowd.alive[i] === 1 && Math.hypot(crowd.x[i] - core.x, crowd.y[i] - core.y) < 20)
  assert.deepEqual([mission.heard, told(session)], [[crowd.idOf(i)], ['step1']])
})
test('75: the twelfth wakes it, up to three do not cost the third star', () => {
  for (const [n, won, why, stars] of [[3, true, 'done', 3], [4, true, 'done', 2], [11, true, 'done', 2], [12, false, 'awake', 0]] as const) {
    const all = stage<Asleep>(75, { alone: true }), { session } = all
    leap(session, 239); enter(all, n); run(session, 1.5)
    ends(session, won, why, stars)
  }
})
test('75: with the last step the twelfth one still wakes it, and the core comes before everything else', () => {
  const night = (last: (all: Stage<Asleep>) => void) => { const all = stage<Asleep>(75, { alone: true }); enter(all, 11); all.session.step(); brink(all.session, 240); last(all); all.session.step(); return all.session }
  ends(night(() => {}), true, 'done', 2)
  ends(night(all => { enter(all, 1) }), false, 'awake')
  ends(night(all => { enter(all, 1); doom(all.session) }), false, 'core')
})
test('75: whoever comes out of the sky is announced eight seconds ahead and lands where the mark is, outside the circle', () => {
  const all = stage<Asleep>(75, { busy: true, alone: true }), { session, mission, crowd } = all, { core } = session.battle.sides[0]
  until(session, 43, () => mission.pods.coming.length === 1)
  const [{ x, y, at }] = mission.pods.coming, mark = mission.spots().find(spot => spot.key === 'pod0')!
  assert.ok(Math.abs(at - session.battle.time - 8) < .1 && mark.x === x && mark.y === y && Math.hypot(x - core.x, y - core.y) > 20)
  until(session, at + .5, () => !mission.pods.coming.length); run(session, .2)
  const near = [...crowd.alive.keys()].filter(i => crowd.alive[i] === 1 && crowd.side[i] === 1 && Math.hypot(crowd.x[i] - x, crowd.y[i] - y) < 9)
  assert.ok(near.length >= 8, `${near.length} have landed`)
})

// ---- all four -----------------------------------------------------------------------------------------
test('a mission that is stored in the middle goes on as if nothing had happened', () => {
  const middles: [n: number, set: (all: Stage<object>) => void, more: number][] = [
    // Three bites into the mountain, with a gang on its way.
    [64, ({ session }) => { leap(session, 38); run(session, 6) }, 25],
    // One child on its way home, the next one has just come down between a patrol and our own people.
    [65, all => { const one = drop(all as Stage<Stars>); meet(all as Stage<Stars>, one); run(all.session, 1); leap(all.session, 99); run(all.session, 3) }, 25],
    // Somebody is over the edge and falling, and the next one is about to go.
    [74, all => { run(all.session, 14); tip(all as Stage<NoRail>, 0); run(all.session, .4); tip(all as Stage<NoRail>, 0, 2) }, 25],
    // A drop pod is in the air, and somebody has been heard.
    [75, all => { enter(all as Stage<Asleep>, 2); leap(all.session, 47); run(all.session, 2.4) }, 25],
  ]
  for (const [n, set, more] of middles) {
    const all = stage<object>(n, { busy: true }), a = all.session
    set(all)
    const text = write(capture(a)), b = restore(read(text) as never)
    assert.equal(write(capture(b)), text, `${n} comes out of the file as it went in`)
    assert.deepEqual(b.mission!.goals(), a.mission!.goals()); assert.deepEqual(b.mission!.spots(), a.mission!.spots())
    run(a, more); run(b, more)
    assert.equal(write(capture(b)), write(capture(a)), `${n} goes on as it would have`)
    assert.ok(told(a).length > 0)
  }
})
test('names, reasons and lines belong together', () => {
  const source = readFileSync(new URL('../src/web/minigames/interstellar-defense/missions/meteor.ts', import.meta.url), 'utf8')
  for (const n of [64, 65, 74, 75]) {
    const def = missionOf(n), script = SCRIPTS.get(n)!, { title } = JSON.parse(readFileSync(new URL(`../levels/minigames/interstellar-defense/${n}.json`, import.meta.url), 'utf8')) as { title: object }
    assert.deepEqual(title, def.name)
    for (const why of [...Object.keys(def.ends).filter(why => why !== 'done'), 'core', 'any']) assert.ok(script.lost[why]?.length, `${n} has something to say about ${why}`)
    for (const { id, when } of script.calls) if (when.on === 'task') assert.ok(source.includes(`'${when.id}'`), `${n}: nobody ever reports ${when.id} for ${id}`)
    for (const { look } of [...script.brief, ...script.calls.flatMap(call => call.lines)]) if (typeof look === 'object' && 'spot' in look) assert.ok(source.includes(`key: '${look.spot.replace(/\d+$/, '')}'`), `${n}: there is no spot ${look.spot} to look at`)
    for (const { text } of new Session(planOf(n, 1), 'test').mission!.goals()) assert.ok(text.zh && text.en)
  }
})
