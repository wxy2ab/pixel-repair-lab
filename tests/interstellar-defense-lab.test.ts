// The training ground of Interstellar Defense: honest trials, books that add up, questions that teach what they claim, sentences that say no more
// than the books do, and addresses that survive everything people do to them.
import assert from 'node:assert/strict'
import test from 'node:test'
import { MOST_SEED } from '../src/web/minigames/interstellar-defense/codes'
import { IS_AIR, RACES, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { BEATS } from '../src/web/minigames/interstellar-defense/counters'
import { LIVING } from '../src/web/minigames/interstellar-defense/crowd'
import { better, CAMPS, campOf, causesOf, codeOf, crewsOf, crewWith, DRILLS, fairer, flowOf, forces, jobsOf, LEVELS, LIMIT, mainOf, margin, measured, PLACES, planOfTrial, POINT, PRESETS, ranking, rivalOf, run, seedsAfter, setupOf, spreadOf, SQUADS, stageOf, THROWS, Trial, workOut, type Cause, type CauseKind, type Outcome, type Setup, type Team, type Who } from '../src/web/minigames/interstellar-defense/lab'
import { AGAINST, castOf, castText, DUEL, endOf, giftOf, killsOf, nameOf, numbersOf, RULES, sentenceOf, shortOf, tableOf, tricksOf, verdictOf, type Pair } from '../src/web/minigames/interstellar-defense/shell/lab/words'
import { capture } from '../src/web/minigames/interstellar-defense/snapshot'
import { mostOf, sentIn } from '../src/web/minigames/interstellar-defense/shell/lab/last'
import { autoOf } from '../src/web/minigames/interstellar-defense/store'
import type { Text } from '../src/web/minigames/interstellar-defense/types'
import { Relay, Witness } from '../src/web/minigames/interstellar-defense/witness'

const CREWS = [...CAMPS.keys()], team = (crew: string, rank = 0, level = 1): Team => ({ crew, level, rank })
const setupWith = (a: Team, b: Team, foe: Team, more: Partial<Setup> = {}): Setup => ({ a, b, foe, match: 'time', squads: 3, place: 'road', seed: 77, ...more })
const both = (setup: Setup): Pair => ({ setup, a: run(setup, 'a'), b: run(setup, 'b') })
const sound = (text: Text, where: string) => { for (const words of [text.zh, text.en]) { assert.ok(words.trim(), where + ' is empty'); assert.doesNotMatch(words, /NaN|undefined|null|Infinity|\[object|(^|[^\d.,])1\s(heads|enemies|times|seeds|squads)/, where + ': ' + words) } }

/** Everything a trial has been told has to add up. */
function audit({ sides, kills, curve, seconds, contact, winner, end }: Outcome, where: string) {
  assert.ok(seconds >= 0 && seconds <= LIMIT + .1, `${where} took ${seconds} s`)
  assert.ok(contact <= seconds + 13, where)
  assert.equal(winner === null, end !== 'gone', where)
  for (const side of [0, 1] as const) {
    const own = sides[side], foe = sides[1 - side], near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) <= 1e-3 * Math.max(1, Math.abs(a), Math.abs(b)), `${where}, side ${side}, ${what}: ${a} is not ${b}`)
    for (const [key, value] of Object.entries(own)) if (typeof value === 'number') assert.ok(Number.isFinite(value) && (value >= 0 || key === 'first'), `${where}: ${key} ${value}`)
    near(own.dealt, own.through + own.guard + own.halo + own.dome + own.armour + own.wasted, 'damage dealt = what got through + what was swallowed')
    assert.equal(own.lost, own.heads + own.born - own.left, `${where}: fallen = at the start + joined - left`)
    assert.equal(own.kinds.reduce((sum, o) => sum + o.start, 0), own.heads, where); assert.equal(own.kinds.reduce((sum, o) => sum + o.lost, 0), own.lost, where)
    assert.equal(kills.filter(o => o.side !== side).reduce((sum, o) => sum + o.heads, 0), own.lost, `${where}: everybody who has fallen is on the list of the other side`)
    near(own.kinds.reduce((sum, o) => sum + o.took, 0), own.through, 'health taken, by kind')
    assert.ok(own.brink <= own.lost && own.sunk <= own.bled + 1e-3 && own.brink > 0 === own.sunk > 0, `${where}: whoever went over the edge has fallen: ${own.brink} of ${own.lost}, ${own.sunk} of ${own.bled}`)
    // Falls are a part of the health no blow explains. What else there is, is bombers who have gone off and hatchlings who have withered. Whoever has been talked over is hurt by his own side, so it does not work out then.
    const loyal = !sides.some(o => o.tricks.some(trick => trick.turned))
    assert.ok(own.dashed >= 0 && (!loyal || own.dashed <= foe.spent + .5), `${where}, side ${side}: ${own.dashed} health lost in falls, and ${foe.spent} without a blow`)
    if (loyal && !foe.kinds.some(o => ['larva', 'popper', 'shard'].includes(UNITS[o.type].id)) && !kills.some(o => o.by < 0)) assert.ok(foe.spent - own.dashed < 1 + foe.strength * .02, `${where}, side ${side}: ${foe.spent - own.dashed} health of the enemy is missing without a reason`)
    assert.ok(foe.first >= 0 || own.through + own.kinds.length > 0, where)
    // Nobody can lose more health than he had: at the start, what came later, and what was given back.
    assert.ok(own.health <= own.rest + 1e-6 && own.rest <= own.strength + own.born * 40 + 1e-6, where)
    assert.ok(winner !== side || own.left > 0 && !foe.left, where)
    const { fit, kept, spilt } = flowOf(own); assert.ok([fit, kept, spilt].every(Number.isFinite) && kept <= 1 && spilt <= 1, where)
  }
  for (let k = POINT; k < curve.length; k += POINT) assert.ok(curve[k] > curve[k - POINT], where + ': the curve goes back in time')
  assert.ok(Math.abs(curve[1] - sides[0].strength) < .01 && Math.abs(curve[2] - sides[1].strength) < .01 && Math.abs(curve[curve.length - 2] - sides[0].rest) < .01, where + ': the curve begins and ends with the books')
}

const LESS: readonly CauseKind[] = ['kept', 'spilt', 'armour'], FLAT: readonly CauseKind[] = ['reach', 'late', 'safe', 'key']
/** What is said about whoever did better has to be true, and a share is the one the bars on the page show unless the sentence says otherwise. */
function claims({ kind, best, other, rest, unit }: Cause, pair: Pair, who: Who, where: string) {
  if (!FLAT.includes(kind)) assert.ok(LESS.includes(kind) ? best < other : best > other, `${where}, ${kind}: ${best} against ${other}`)
  if (kind === 'key') assert.ok(unit >= 0 && best > 0 && (other < 0 || other > best), `${where}, ${kind}: ${best} against ${other}`)
  if (kind === 'size') assert.ok(best === pair[who].sides[0].strength && other === pair[who === 'a' ? 'b' : 'a'].sides[0].strength, `${where}, ${kind}: ${best} against ${other}`)
  if (rest || !['kept', 'spilt', 'cover'].includes(kind)) return
  for (const [value, one] of [[best, who], [other, who === 'a' ? 'b' : 'a']] as const) { const { dealt, guard, halo, dome, wasted } = pair[one].sides[kind === 'cover' ? 1 : 0]; assert.ok(Math.abs(value - (kind === 'spilt' ? wasted : guard + halo + dome) / dealt) < 1e-9, `${where}, ${kind}`) }
}

test('watched step by step, worked out in slices or in one go: the same numbers, every time', async () => {
  const list: Setup[] = [{ ...PRESETS[0].setup, seed: 5 }, setupWith(team('broods', 1), team('wasps'), team('beacons', 2), { squads: 2, seed: 41 }), setupWith(team('hackers', 2), team('stases', 1), team('volcanoes'), { place: 'bridge', squads: 1, seed: 9 })]
  const jobs = list.flatMap(setup => jobsOf(setup)), whole = jobs.map(({ setup, who }) => run(setup, who)), shares: number[] = [], each: number[] = []
  const sliced = await new Promise<Outcome[]>((done, failed) => { workOut(jobs, { progress: share => shares.push(share), each: (_, k) => each.push(k), done, failed }, 3) })
  assert.deepEqual(sliced, whole)
  assert.deepEqual(each, jobs.map((_, k) => k))
  assert.ok(shares.length > jobs.length && shares.every((share, k) => share >= 0 && share <= 1 && (!k || share >= shares[k - 1] - 1e-9)) && shares[shares.length - 1] === 1, 'the progress only ever grows, up to the end')
  for (const [k, { setup, who }] of jobs.entries()) {
    // The picture goes on for a moment after the end, and reads whatever it likes in between.
    const trial = new Trial(setup, who)
    while (trial.step()) { const [own, foe, first, second] = trial.standing; assert.ok(own >= 0 && foe >= 0 && first > 0 && second > 0 && trial.share >= 0 && (trial.outcome ? trial.share === 1 : trial.share < 1)) }
    assert.deepEqual(trial.outcome, whole[k])
  }
})

test('working out can be called off, and says so when it fails', async () => {
  let told = 0
  const stop = workOut(jobsOf({ ...PRESETS[0].setup, seed: 5 }), { progress: () => { if (++told === 5) stop() }, done: () => assert.fail('it was called off') }, 1)
  workOut(jobsOf({ ...PRESETS[0].setup, seed: 6 }), { progress: () => assert.fail('it was called off before it had begun'), done: () => {} }, 1)()
  await new Promise(done => setTimeout(done, 60))
  assert.equal(told, 5)
  const error = await new Promise(failed => { workOut([{ setup: { ...PRESETS[0].setup, seed: 5, a: team('nobody') }, who: 'a' }], { done: () => failed(null), failed }) })
  assert.ok(error instanceof Error)
})

test('the enemy comes along in exactly the same way in both trials until somebody is seen', () => {
  for (const setup of [{ ...PRESETS[0].setup, seed: 12 }, { ...PRESETS[1].setup, seed: 12 }, setupWith(team('sunships'), team('poppers'), team('slingers', 2, 3), { place: 'bridge', squads: 6 }), setupWith(team('medics'), team('guns', 1, 2), team('archers'), { match: 'heads' })] satisfies Setup[]) {
    const a = new Trial(setup, 'a'), b = new Trial(setup, 'b'), marks = ({ session: { battle: { crowd } } }: Trial) => { const list: number[] = []; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1) list.push(crowd.type[i], crowd.rank[i], crowd.x[i], crowd.y[i], crowd.z[i], crowd.hp[i], crowd.halo[i]); return list }
    let steps = 0
    for (; a.contact < 0 && b.contact < 0; steps++) { assert.deepEqual(marks(a), marks(b), `${codeOf(setup)}, step ${steps}`); a.step(); b.step() }
    assert.ok(steps > 10 && marks(a).length, 'they march for a while')
  }
})

test('equal time means an equal price, equal heads mean equal heads, and the enemy always sends whole squads', () => {
  for (const [k, crew] of CREWS.entries()) for (const squads of SQUADS) {
    const { race } = CAMPS.get(crew)!, own = crewsOf(race.id), rival = own[(k + 1) % own.length].crew.id, foe = CREWS[(k * 7 + squads) % CREWS.length]
    const setup = setupWith(team(crew, 0, 1 + k % 4), team(rival, 2, 1 + squads % 4), team(foe, 0, 1 + (k + squads) % 4), { squads }), { a, b, foe: enemy } = forces(setup), size = campOf(setup.foe).crew.troops.reduce((sum, o) => sum + o.count, 0)
    assert.equal(enemy.heads, size * squads); assert.ok(Math.abs(enemy.off) < 1e-6)
    for (const force of [a, b]) { assert.ok(force.heads > 0 && force.troops.every(({ count }) => count >= 0) && Number.isFinite(force.off)); if (force.heads > 6) assert.ok(Math.abs(force.off) < .13, `${codeOf(setup)}: ${force.off}`) }
    const other = fairer(setup)
    if (other) { const off = (n: number) => { const { a: x, b: y } = forces({ ...setup, squads: n }); return Math.max(Math.abs(x.off), Math.abs(y.off), Math.abs(x.off - y.off)) }; assert.ok(off(other) < off(squads)) }
    const even = forces({ ...setup, match: 'heads' }); assert.equal(even.a.heads, even.foe.heads); assert.equal(even.b.heads, even.foe.heads)
  }
})

test('every squad can be put against every other one: it ends in time, the books add up, and about one clear case in four contradicts the table', () => {
  // A stroll through all 2025 pairs that meets every squad equally often on both sides.
  let clear = 0, against = 0, open = 0
  const n = CREWS.length, trials = n * 3
  for (let k = 0; k < trials; k++) {
    const own = team(CREWS[k % n]), foe = team(CREWS[(k * 11 + Math.floor(k / n) * 17 + 5) % n]), setup = setupWith(own, own, foe, { seed: 300 + k }), outcome = run(setup, 'a'), value = measured(own, foe), where = codeOf(setup)
    audit(outcome, where)
    if (outcome.end !== 'gone') open++
    if (Math.abs(value) > BEATS) { clear++; if (margin(outcome) > 0 !== value > 0) against++ }
  }
  assert.ok(open < trials * .1, `${open} of ${trials} trials have no winner`)
  assert.ok(clear > 80 && Math.abs(against / clear - AGAINST) < .1, `${against} of ${clear} clear cases contradict the table, and the page says ${AGAINST}`)
  assert.match(DUEL.zh, /每四对就有一对/)
})

test('drilled squads, better camps, many squads and the bridge: no crash, no endless trial, no hole in the books, no broken sentence', () => {
  for (let k = 0; k < 70; k++) {
    const crew = CREWS[(k * 7) % CREWS.length], own = crewsOf(CAMPS.get(crew)!.race.id), rival = own[(k * 5 + 1) % own.length].crew.id, foe = CREWS[(k * 13 + 8) % CREWS.length]
    const setup: Setup = { a: team(crew, k % 4, 1 + (k >> 1) % 4), b: team(rival, (k >> 2) % 4, 1 + (k >> 3) % 4), foe: team(foe, (k >> 1) % 4, 1 + (k >> 2) % 4), match: k % 3 ? 'time' : 'heads', squads: SQUADS[k % 4], place: PLACES[k % 2], seed: 900 + k }, where = codeOf(setup), pair = both(setup)
    audit(pair.a, where + ' a'); audit(pair.b, where + ' b')
    const verdict = verdictOf(pair)
    assert.equal(verdict.who, verdict.head.zh.startsWith('A 和 B 是同一支') ? null : better(pair.a, pair.b), where)
    sound(sentenceOf(verdict), where); if (verdict.more) sound(verdict.more, where)
    for (const cause of verdict.causes) claims(cause, pair, verdict.who!, where)
    for (const who of ['a', 'b'] as const) {
      const { word, line } = endOf(pair[who]); sound(word, where); sound(line, where); sound(nameOf(setup, who), where)
      for (const side of [0, 1] as const) { for (const { name, gives, facts } of tricksOf(pair[who].sides[side], pair[who].sides[1 - side], setup[side ? 'foe' : who].rank)) for (const text of [name, gives, ...facts]) { sound(text, where); assert.ok(facts.length, where) } const gift = giftOf(pair[who].sides[side], pair[who].sides[1 - side], campOf(setup[side ? 'foe' : who]).race); if (gift) for (const text of [gift.name, gift.gives, ...gift.facts]) sound(text, where); for (const { heads, foes } of killsOf(pair[who], side)) assert.equal(foes.reduce((sum, o) => sum + o.heads, 0), heads) }
    }
    for (const { title, rows } of numbersOf(pair)) { sound(title, where); for (const { name, a, b } of rows) for (const text of [name, a, b]) sound(text, where) }
    for (const gap of [null, -.9, -.1, .1, .9]) { const { text, why } = tableOf(setup, gap); for (const words of [text, ...why]) sound(words, where) }
  }
})

test('two squads of the same kind are told apart by what is different about them', () => {
  const foe = team('archers', 3, 4), names = (a: Team, b: Team) => { const setup = setupWith(a, b, foe); return [nameOf(setup, 'a').zh, nameOf(setup, 'b').en, shortOf(setup, 'a').zh, shortOf(setup, 'b').en].map(o => o.replace(/\s/g, ' ')) }
  assert.deepEqual(names(team('nailers', 3), team('nailers')), ['练过 3 级的钉盾队', 'Nailers and magnets (no drill)', '练过 3 级', 'No drill'])
  assert.deepEqual(names(team('nailers', 1, 2), team('nailers', 1, 4)), ['2 级兵营的钉盾队', 'Nailers and magnets (camp level 4)', '2 级兵营', 'Camp level 4'])
  assert.deepEqual(names(team('nailers', 3, 4), team('nailers')), ['4 级兵营、练过 3 级的钉盾队', 'Nailers and magnets (camp level 1, no drill)', '4 级兵营、练过 3 级', 'Camp level 1, no drill'])
  // As long as they are of different kinds, or do not differ at all, the plain name says it.
  assert.deepEqual(names(team('nailers', 3, 4), team('rifles')), ['钉盾队', 'Rifles and shields', '钉盾队', 'Rifles and shields'])
  assert.deepEqual(names(team('nailers', 2, 2), team('nailers', 2, 2)), ['钉盾队', 'Nailers and magnets', '钉盾队', 'Nailers and magnets'])
  // Two differences make a name nobody wants to read four times in one sentence.
  const { head, why } = verdictOf(both(setupWith(team('nailers', 3, 4), team('nailers'), foe, { place: 'bridge' })))
  assert.match(head.zh, /A.队（4.级兵营、练过.3.级）.*B.队（1.级兵营、没练过）/); assert.match(head.en, /A \(camp level.4, drill.3\).*B \(camp level.1, no drill\)/)
  assert.doesNotMatch(why!.zh + why!.en, /钉盾队|Nailers|（|camp level/)
})

test('a trial ends by itself and never touches a building, however far the last ones are hunted', () => {
  // In the first of these the medics once hunted the last larvae up to a core. The core fell, the battle was over, and the trial never was.
  for (const [setup, who] of [[setupWith(team('rifles', 3, 4), team('medics', 3, 4), team('broods', 3, 4), { squads: 8, place: 'bridge', seed: 79 }), 'b'], [setupWith(team('hammers', 3, 4), team('titans', 3, 4), team('broods', 3, 4), { squads: 8, place: 'bridge', seed: 4 }), 'b'], [setupWith(team('titans', 3, 4), team('swifts', 3, 4), team('raisers', 3, 4), { squads: 8, seed: 21 }), 'a']] satisfies [Setup, Who][]) {
    const trial = new Trial(setup, who), { battle } = trial.session, where = codeOf(setup) + ' ' + who, before = battle.structs.map(s => s.hp)
    for (let k = 0; !trial.done; k++) { assert.ok(k <= LIMIT * 30 + 30, where + ' has no end'); trial.step() }
    assert.ok(!trial.session.over, where); assert.deepEqual(battle.structs.map(s => s.hp), before, where)
  }
})

/** Fights a trial with one more listener. */
function heard(setup: Setup, who: Who, parts: (battle: Trial['session']['battle']) => Partial<Witness>, each?: (battle: Trial['session']['battle']) => void) {
  const trial = new Trial(setup, who), { battle } = trial.session; (battle.witness as Relay).ears.push(Object.assign(new Witness(), parts(battle))); while (trial.step()) each?.(battle)
}
test('the hints beside the picture say what there is to see', () => {
  const at = (id: string, seed: number): Setup => ({ ...PRESETS.find(o => o.id === id)!.setup, seed }), aegis = UNITS.findIndex(o => o.id === 'aegis')
  let over = 0, flung = 0
  for (const seed of [77, 40_000, 424_242]) {
    let hits = 0, stopped = 0
    heard(at('wall', seed), 'a', ({ crowd }) => ({ hurt(j, _by, side, _weapon, _met, _flesh, _halo, guard) { if (side === 0 && crowd.side[j] === 1) { hits++; if (guard > 0) stopped++ } } }))
    assert.ok(Math.abs(stopped / hits - .5) < .1, `about half of the bullets end on the shields: ${stopped} of ${hits}`)
    const last = (['a', 'b'] as const).map(who => { let up = 0; heard(at('drill', seed), who, () => ({}), ({ crowd, time }) => { for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 0 && crowd.type[i] === aegis && crowd.guard[i] > 0) up = time }); return up })
    assert.ok(last[1] > last[0] * 1.4, `the shields of the drilled ones hold much longer: ${last}`)
    const thrown = new Map<number, number>()
    heard(at('bridge', seed), 'b', battle => ({ thrown(j) { thrown.set(j, battle.time) }, brink(i) { if (battle.crowd.side[i] !== 1) return; over++; if (battle.time - (thrown.get(i) ?? -9) < 2.5) flung++ } }))
  }
  assert.ok(over >= 6 && flung >= over * .6, `whoever goes over the edge has mostly been sent flying: ${flung} of ${over}`)
})

test('the questions on the list are answered the way they claim', () => {
  const cause: Record<string, CauseKind> = { wall: 'kept', sky: 'reach', tanks: 'fit', horde: 'fit', guns: 'safe', drill: 'cover', medics: 'mend', hooks: 'reach', bridge: 'edge', honest: 'cover' }, seeds = [2, 1037, 40_000, 7_654_321, MOST_SEED]
  assert.deepEqual(PRESETS.map(o => o.id), Object.keys(cause))
  for (const { id, setup, name, ask, look } of PRESETS) {
    for (const text of [name, ask, look]) sound(text, id)
    const pairs = seeds.map(seed => both({ ...setup, seed })), told = pairs.filter(({ a, b }) => causesOf(b, a, { best: setup.b.rank, other: setup.a.rank, foe: setup.foe.rank })[0].kind === cause[id]).length
    // B answers the question, whatever the dice say, and mostly for the reason that is given.
    assert.deepEqual(pairs.map(({ a, b }) => better(a, b)), seeds.map(() => 'b'), id)
    assert.ok(pairs.filter(({ a, b }) => a.winner === 1 && b.winner === 0).length >= 4, `${id}: ${pairs.map(({ a, b }) => a.end + a.winner + b.end + b.winner)}`)
    assert.ok(told >= 4, `${id}: only ${told} of ${seeds.length} for the reason that is given`)
    for (const { a, b } of pairs) {
      if (id === 'sky' || id === 'hooks') assert.equal(a.sides[0].first, -1, `${id}: they cannot reach anybody up there`)
      if (id === 'guns') assert.equal(b.sides[1].first, -1, 'nothing the guns have reaches a swift')
      if (id === 'wall') assert.ok(flowOf(a.sides[0]).kept > .5 && flowOf(b.sides[0]).kept < .3, 'half of what the bullets could do ends on the shields, little of what the hammers do')
      if (id === 'tanks') assert.ok(flowOf(a.sides[0]).fit < .75 && flowOf(b.sides[0]).fit > 3)
      if (id === 'horde') assert.ok(Math.abs(flowOf(a.sides[0]).fit - .4) < .1 && flowOf(b.sides[0]).fit > 3.3, 'four tenths for the missiles, about four times for the bullets')
      if (id === 'medics') assert.ok(b.sides[0].tricks.some(o => o.mended > 800))
      if (id === 'hooks') { const hook = b.sides[0].tricks.find(o => o.thrown); assert.ok(hook && Math.abs(hook.used - hook.thrown) <= 3 && hook.used <= 25, 'one throw, one wasp') }
      if (id === 'drill') assert.ok(b.sides[1].guard < b.sides[1].dealt && flowOf(b.sides[1]).kept > flowOf(a.sides[1]).kept + .3)
    }
    if (id === 'bridge') assert.ok(pairs.every(({ a, b }) => b.sides[1].brink >= a.sides[1].brink + 2), 'the abyss takes its share')
    if (id === 'honest') { const { a, b, foe } = setup; assert.equal(Math.max(...CREWS.map(crew => measured(team(crew), foe))), measured(a, foe), 'nobody does better against comets in whole battles'); assert.ok(measured(a, foe) > measured(b, foe) + .3); assert.equal(tableOf({ ...setup, seed: 2 }, .9).how, 'against') }
  }
})

test('several seeds are counted and spoken about without claiming too much', () => {
  const setup: Setup = { ...PRESETS[0].setup, seed: MOST_SEED - 3 }, seeds = seedsAfter(setup.seed)
  assert.equal(seeds.length, THROWS); assert.equal(new Set(seeds).size, THROWS); assert.ok(seeds.every(seed => seed >= 1 && seed <= MOST_SEED && seed !== setup.seed))
  const jobs = jobsOf(setup, seeds); assert.deepEqual(jobs.map(o => o.who), seeds.flatMap(() => ['a', 'b'])); assert.deepEqual(jobs.filter(o => o.who === 'a').map(o => o.setup.seed), seeds)
  const pairs = seeds.slice(0, 4).map(seed => both({ ...setup, seed })), spread = spreadOf(pairs.map(o => o.b)), cast = castOf(pairs)
  assert.equal(spread.won + spread.lost + spread.even, 4); assert.ok(spread.least <= spread.middle && spread.middle <= spread.most && spread.most <= 1.01); assert.deepEqual(cast, { a: 0, b: 4, none: 0 })
  for (let a = 0; a <= THROWS; a++) for (let b = 0; a + b <= THROWS; b++) {
    const text = castText(setup, { a, b, none: THROWS - a - b }); sound(text, `${a}:${b}`)
    // Only seven or eight of eight are called more than luck.
    assert.equal(/碰运气/.test(text.zh), Math.max(a, b) >= THROWS - 1 && !Math.min(a, b), text.zh); assert.equal(/luck/.test(text.en), /碰运气/.test(text.zh))
  }
  for (const text of RULES) sound(text, 'rules')
})

test('a setup survives the way through the address, links from the codex are understood, and nonsense is survived', () => {
  for (let k = 0; k < 400; k++) {
    const own = crewsOf(RACES[k % 5].id), pick = (n: number): Team => team(own[n % own.length].crew.id, (n >> 2) % 4, 1 + (n >> 1) % 4), setup: Setup = { a: pick(k * 3), b: pick(k * 5 + 1), foe: team(CREWS[(k * 17) % CREWS.length], DRILLS[(k >> 1) % 4], LEVELS[(k >> 3) % 4]), match: k % 2 ? 'time' : 'heads', squads: SQUADS[k % SQUADS.length], place: PLACES[(k >> 1) % 2], seed: 1 + (k * 7919 * 131) % MOST_SEED }
    for (const stage of ['set', 'look', 'sum'] as const) { const code = codeOf(setup, stage); assert.match(code, /^[a-z0-9.-]+$/); assert.ok(code.length < 80); assert.deepEqual(setupOf(code, 4), setup); assert.equal(stageOf(code), stage); assert.equal(encodeURIComponent(code), code) }
  }
  for (const { id, setup } of PRESETS) { assert.deepEqual(setupOf(id, 8), { ...setup, seed: 8 }); assert.equal(stageOf(id), 'set') }
  // Whoever comes from the codex brings two kinds of soldiers along.
  const ids = UNITS.filter(u => u.race !== 'neutral').map(u => u.id)
  assert.ok(!ids.some(id => CAMPS.has(id)), 'no squad is called like a kind of soldier')
  for (const [k, own] of ids.entries()) {
    const foe = ids[(k * 5 + 2) % ids.length], setup = setupOf(`${own}.${foe}`, 3), camp = crewWith(own)!, against = crewWith(foe)!, [best] = ranking(camp.race.id, setup.foe).filter(o => o.camp.crew.id !== camp.crew.id)
    assert.equal(setup.a.crew, camp.crew.id); assert.equal(setup.foe.crew, against.crew.id); assert.equal(campOf(setup.b).race.id, camp.race.id); assert.notEqual(setup.b.crew, setup.a.crew)
    assert.equal(setup.b.crew, rivalOf(setup.a.crew, setup.foe)); if (best.value > 0) assert.equal(setup.b.crew, best.camp.crew.id)
    assert.ok(camp.crew.troops.some(o => o.unit === own) || own === 'larva' || own === 'shard', `${own} comes with ${camp.crew.id}`)
  }
  const sane = (setup: Setup) => { for (const who of ['a', 'b', 'foe'] as const) { const { crew, level, rank } = setup[who]; assert.ok(CAMPS.has(crew) && LEVELS.includes(level as 1) && DRILLS.includes(rank as 0)) } assert.equal(campOf(setup.a).race, campOf(setup.b).race); assert.ok(PLACES.includes(setup.place) && SQUADS.includes(setup.squads as 1) && ['time', 'heads'].includes(setup.match) && Number.isInteger(setup.seed) && setup.seed >= 1 && setup.seed <= MOST_SEED) }
  for (const id of [undefined, '', '.', '..', '......', 'x', 'constructor', '__proto__.toString', 'rifles', 'trooper.', '.trooper', 'larva.shard', 'rifles.stingers.tanks', 'rifles-9.hammers--1.tanks-4-7.t9.moon.0', 'rifles.hammers.tanks.h3.bridge.1e9', 'rifles.hammers.tanks.t3.road.-5', 'rifles.hammers.tanks.t3.road.99999999999', '%E0%A4%A', 'a'.repeat(5000), 'rifles.hammers.tanks.t3.road.5.look.sum.more', '兵.种', 'ghost.wolf']) { sane(setupOf(id, 6)); assert.ok(['set', 'look', 'sum'].includes(stageOf(id))) }
  assert.deepEqual(setupOf('rifles.stingers.tanks.t2.road.5', 6).b, team(rivalOf('rifles', team('tanks'))), 'both squads come from the same people')
})

test('nothing on the training ground counts for anything', () => {
  const setup: Setup = { ...PRESETS[0].setup, seed: 3 }
  for (const who of ['a', 'b'] as Who[]) { const plan = planOfTrial(setup, who), { session } = new Trial(setup, who); assert.equal(plan.purpose, 'drill'); assert.equal(session.counts, false); assert.equal(autoOf(plan), null); assert.deepEqual(plan.leads, []); assert.equal(session.mission ?? null, null) }
})

test('the two grounds are what they are called: only the bridge has an abyss to throw people into', () => {
  const lost = (place: Setup['place']) => { let sum = 0; for (let k = 0; k < 12; k++) { const { sides } = run(setupWith(team(['volcanoes', 'poppers', 'hammers', 'gravities'][k % 4], 2), team('rifles'), team('rifles'), { place, seed: 60 + k }), 'a'); sum += sides[0].brink + sides[1].brink } return sum }, road = lost('road'), bridge = lost('bridge')
  assert.ok(bridge >= 12 && road <= bridge / 8, `${road} on the road, ${bridge} on the bridge`)
  assert.ok(CREWS.every(crew => mainOf(CAMPS.get(crew)!.crew)) && IS_AIR.length === UNITS.length)
})

test('whom the last opponent sent most is read out of the end of a tape', () => {
  // A trial has nobody who sends out soldiers, so both lists are filled in here: the way through the snapshot is what matters.
  const { session } = new Trial({ ...PRESETS[0].setup, seed: 3 }, 'a'), { sent } = session.ledger, at = (id: string) => { const type = UNITS.findIndex(u => u.id === id); assert.ok(type >= 0, id); return type }
  sent[0].fill(0); sent[1].fill(0); sent[0][at('trooper')] = 40; sent[0][at('lynx')] = 9; sent[1][at('sniper')] = 6; sent[1][at('larva')] = 900
  const shot = capture(session), read = sentIn(shot)
  assert.deepEqual(read, sent.map(o => [...o])); assert.equal(sentIn({ parts: {}, nodes: [] }), null)
  for (const [side, race] of [[0, 'human'], [1, 'human']] as const) {
    const type = mostOf(read![side], race), worth = (k: number) => read![side][k] * UNITS[k].power
    assert.ok(type >= 0 && UNITS[type].race === race && UNITS.every((u, k) => u.race !== race || worth(k) <= worth(type)), `${UNITS[type]?.id} is what most strength went into`)
    assert.ok(crewWith(UNITS[type].id)!.crew.troops.some(o => o.unit === UNITS[type].id))
  }
  // Hatchlings come by themselves, and nobody can be asked to send them.
  assert.equal(mostOf(read![1], 'swarm'), -1)
})
