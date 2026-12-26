// The report of a battle and the way back into it. The battles are fought by script, with orders that somebody at the screen could give, and
// whatever the report says is held against the books and the field.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { aide, camps, helped, nobody, once, type Player as Hands } from '../scripts/interstellar-players/player'
import { missed, ranOut, reasonsOf, shortOf } from '../src/web/minigames/interstellar-defense/after'
import { buildById, MAX_LEVEL, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { ESCORT, LIVING } from '../src/web/minigames/interstellar-defense/crowd'
import { BY_GUNS, BY_REST, BY_SPELL, CURVE, type Answer } from '../src/web/minigames/interstellar-defense/ledger'
import { planOfWatch } from '../src/web/minigames/interstellar-defense/plan'
import { Projector } from '../src/web/minigames/interstellar-defense/projector'
import { advise } from '../src/web/minigames/interstellar-defense/radar'
import { decisionsOf, momentsOf, PROOF, reportOf, SECOND, starsOf, weigh, weighty, type Report } from '../src/web/minigames/interstellar-defense/report'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { restore, seal } from '../src/web/minigames/interstellar-defense/snapshot'
import * as store from '../src/web/minigames/interstellar-defense/store'
import { Player, Recorder, type Tape } from '../src/web/minigames/interstellar-defense/tape'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import { TURNS } from '../src/web/minigames/interstellar-defense/turns'
import type { Side } from '../src/web/minigames/interstellar-defense/types'

const drawer = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { get length() { return drawer.size }, key: (k: number) => [...drawer.keys()][k] ?? null, getItem: (key: string) => drawer.get(key) ?? null, setItem: (key: string, value: string) => { drawer.set(key, String(value)) }, removeItem: (key: string) => { drawer.delete(key) } } })
store.useShelf(store.memoryShelf())

/** Fights a task to the end and puts its tape into the store, as the game does. */
async function fight(n: number, seed: number, player: Hands): Promise<{ session: Session; tape: Tape; report: Report }> {
  const session = new Session(planOf(n, seed), `report-${n}-${seed}`), recorder = new Recorder(session)
  while (!session.over && session.battle.time < 600) { player(session); session.step(); recorder.step() }
  assert.ok(session.over, 'the battle has an end')
  assert.ok(await store.keepTape(recorder.tape(1), session))
  return { session, tape: (await store.tapeOf(session.id))!, report: reportOf(session) }
}
/** Does what the radar recommends, by himself; the aide looks after the rest. */
const follower = helped({ base: true, sites: true, tactics: true }, session => {
  const { battle } = session, [radar] = camps(session, 'radar'), { report } = battle.sides[0]
  once(session, !!radar, () => battle.time > 5 ? { k: 'build', id: 'radar' } : null)
  const tip = report && battle.ticks % 90 === 0 ? advise(battle, 0, report.mix).find(o => o.k === 'crew') : undefined
  if (tip?.k === 'crew') session.give({ k: 'retool', s: tip.struct, crew: tip.crew }, 'advice')
})
/** Has a radar, and answers it when it is nearly over. */
const sleeper: Hands = session => {
  const { battle } = session, [radar] = camps(session, 'radar'), late = battle.structs.find(s => s.side === 0 && s.def?.id === 'nightbay')
  once(session, !!radar, () => battle.time > 5 ? { k: 'build', id: battle.sides[0].race.builds.find(def => def.role === 'radar')!.id } : null)
  once(session, !!late, () => battle.time > 30 && battle.sides[0].report ? { k: 'build', id: 'nightbay', crew: 1 } : null)
}

/** Chinese numbers and their measure words are tied together by a space that does not break. */
const plain = (text: string) => text.replaceAll('\u00a0', ' ')
/** Every sentence of a report, wherever it stands. */
function words(value: unknown, found: { zh: string; en: string }[] = []): { zh: string; en: string }[] {
  if (value && typeof value === 'object') { if ('zh' in value && 'en' in value) { const { zh, en } = value as { zh: string; en: string }; found.push({ zh: plain(zh), en: plain(en) }) } else for (const part of Object.values(value)) words(part, found) }
  return found
}
/** Whatever holds for the report of any battle at all. */
function sound({ session, report }: { session: Session; report: Report }) {
  const { battle, ledger } = session
  for (const { zh, en } of words(report)) {
    for (const text of [zh, en]) { assert.ok(text.trim(), 'nothing is left blank'); assert.doesNotMatch(text, /undefined|null|NaN|Infinity|\[object|\s\s/, text) }
    assert.doesNotMatch(en, /[\u4e00-\u9fff]/, en); assert.ok(zh.length <= 90 && en.length <= 230, zh + ' / ' + en)
  }
  // ---- the time line is in order, and everything on it lies within the battle
  report.moments.forEach((moment, k) => {
    assert.ok(Number.isInteger(moment.t) && moment.t >= 0 && moment.till >= moment.t && moment.till <= battle.ticks, JSON.stringify(moment))
    if (k) assert.ok(moment.t >= report.moments[k - 1].t)
  })
  const shown = weighty(report.moments)
  assert.ok(shown.length <= 14 && shown.every((moment, k) => report.moments.includes(moment) && (!k || moment.t >= shown[k - 1].t)))
  assert.equal(report.moments.at(-1)!.k, 'end'); assert.ok(shown.includes(report.moments.at(-1)!), 'the end is always told')
  // ---- the curve has all entries of the books and ends with the battle
  assert.equal(report.curve.time.length, new Set(report.curve.time).size)
  assert.ok(report.curve.time.length - ledger.curve.length / CURVE <= 1); assert.ok(Math.abs(report.curve.time.at(-1)! - battle.time) <= .1); for (const k of [0, 1]) assert.equal(report.curve.core[k].at(-1), Math.max(0, battle.sides[k].core.hp / battle.sides[k].core.max))
  // ---- tables
  const sum = (list: ArrayLike<number>, from = 0, to = UNITS.length) => Array.from(list).slice(from, to).reduce((all, n) => all + n, 0)
  for (const side of [0, 1] as const) {
    const party = report.sides[side], { turned } = party, total = (key: 'sent' | 'fallen' | 'risen' | 'stolen' | 'felled') => party.rows.reduce((all, row) => all + row[key], 0)
    for (const row of party.rows) {
      assert.deepEqual([row.sent, row.fallen, row.risen, row.stolen, row.felled], [ledger.sent, ledger.fallen, ledger.risen, ledger.stolen, ledger.downed].map((book, k) => book[side][row.unit] + (k ? 0 : ledger.posted[side][row.unit])), UNITS[row.unit].id)
      assert.deepEqual([row.harm, row.razed], [Math.round(ledger.harm[side][row.unit]), Math.round(battle.ledger[side][row.unit * 3 + 2])])
    }
    assert.deepEqual([party.sent, party.fallen, party.risen, party.stolen], [total('sent'), total('fallen'), total('risen'), total('stolen')], 'nobody is missing in the rows')
    assert.equal(party.felled, total('felled') + turned.felled + party.towers.felled + party.tactics.felled + party.rest.felled)
    // Whoever has come has fallen, stands in the field, or stands inside a place.
    const { crowd } = battle, left = new Int32Array(UNITS.length), places = battle.contest.sites.filter(site => site.owner === side)
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.home[i] === side && crowd.duty[i] !== ESCORT) left[crowd.type[i]]++
    for (const { inside } of places) inside.forEach((n, kind) => { left[Math.floor(kind / MAX_LEVEL)] += n })
    for (const [unit, { id }] of UNITS.entries()) assert.equal(ledger.sent[side][unit] + ledger.posted[side][unit] + ledger.risen[side][unit], ledger.fallen[side][unit] + left[unit], `${side} ${id}`)
    assert.equal(party.inside, places.reduce((all, { inside }) => all + sum(inside, 0, inside.length), 0)); assert.equal(party.gone, 0, 'only projections go out by themselves')
    // Kinds that have never fought here stand in no row, and what their shots have done is told apart.
    assert.ok(Math.abs(party.rows.reduce((all, row) => all + row.razed, 0) + turned.razed - UNITS.reduce((all, _, unit) => all + battle.ledger[side][unit * 3 + 2], 0)) <= UNITS.length)
    assert.equal(party.towers.felled, party.towers.list.reduce((all, row) => all + row.felled, 0)); assert.equal(party.towers.felled, ledger.downed[side][BY_GUNS])
    assert.equal(party.fallen, party.fates.troops + party.fates.towers + party.fates.tactics + party.fates.other)
    assert.equal(party.last, battle.sides[side].count); assert.ok(party.peak >= party.last && party.peak <= party.sent, 'the most at once is not everybody who has ever come')
    assert.equal(party.tactics.list.reduce((all, row) => all + row.times, 0), battle.sides[side].stats.tactics)
    assert.equal(battle.sides[side].stats.lost, ledger.fallen[side].reduce((all, n, k) => all + (UNITS[k].minor ? 0 : n), 0), 'the engine has counted the same')
  }
  // Whoever has fallen to an enemy was felled by somebody.
  const fates = (k: number) => ledger.fates[0][k] + ledger.fates[1][k], downed = (from: number, to = from + 1) => sum(ledger.downed[0], from, to) + sum(ledger.downed[1], from, to)
  assert.deepEqual([downed(0, UNITS.length), downed(BY_GUNS), downed(BY_SPELL)], [fates(0), fates(1), fates(2)]); assert.ok(downed(BY_REST) <= fates(3))
}

let radar: Awaited<ReturnType<typeof fight>>
test('a battle that was won: the answer to the radar shows what it has done, and nothing more', async () => {
  radar = await fight(8, 2, follower)
  const { session, report } = radar, { ledger, battle } = session
  sound(radar)
  assert.ok(report.end!.won); assert.equal(report.title.zh, '敌方核心已攻下！'); assert.equal(report.missing, null); assert.deepEqual(report.stars.map(star => star.got), [true, true, true])
  const chain = report.chains.find(o => o.proof === 'clear' && o.by === 'advice')
  assert.ok(chain, 'one of the changes has clearly worked')
  const answer = ledger.answers.find(a => a.asked === chain.t && a.by === 'advice')!, scan = ledger.marks.findLast(mark => mark.k === 'scan' && mark.side === 0 && mark.t <= answer.asked)!
  assert.ok(answer.right >= answer.all * PROOF.share && answer.mine >= PROOF.strength)
  const [knew, did, ...then] = [chain.knew, chain.did, ...chain.then].map(o => plain(o.zh))
  assert.ok(knew.includes(`${scan.n} 名敌军`) && knew.includes(scan.m + '%'), 'it says what the radar had shown: ' + knew)
  assert.ok(did.startsWith('你照雷达的建议') && did.includes(buildById.get(answer.def)!.crews![answer.crew].name.zh), did)
  assert.ok(then[0].includes(`一共派出 ${answer.sent} 人`) && then[1].includes(`${answer.right} 个`), then.join())
  assert.deepEqual([chain.ready, chain.out, chain.right], [answer.ready, answer.out, answer.rightAt])
  assert.ok(battle.ticks > chain.right && chain.right > chain.out && chain.out >= chain.ready && chain.ready > chain.t)
  // The change, the first ones out and the first enemy who fell to them stand on the time line as well.
  for (const [k, t] of [['swap', chain.t], ['out', chain.out], ['right', chain.right]] as const) assert.ok(report.moments.some(o => o.k === k && o.t === t), k)
  // Nobody claims that one order has decided it.
  for (const { zh, en } of words(report.chains)) { assert.doesNotMatch(zh, /决定|因此|所以|多亏|靠/); assert.doesNotMatch(en, /because|decid|thanks|therefore/i) }
  assert.ok(report.chains.every(o => o.proof !== 'late'), 'what came too late to matter is no story of a victory')
})

test('the report of a tape is the one of the battle', () => {
  const { session, tape, report } = radar, again = restore(tape.keys.at(-1)!)
  assert.equal(again.battle.ticks, session.battle.ticks)
  assert.deepEqual(reportOf(again), report)
  assert.deepEqual(reportOf(session), report, 'reading it changes nothing')
  assert.doesNotThrow(() => structuredClone(report), 'it is plain data')
})

test('somebody else decides everything, and the report says so', async () => {
  const fought = await fight(5, 1, aide), { report } = fought
  sound(fought)
  assert.ok(report.end!.won); assert.ok(report.moments.some(o => o.k === 'duty' && o.t === 0 && o.text.zh === '你把指挥全交给了副官'))
  assert.ok(report.chains.length); assert.ok(report.chains.every(o => o.by === 'aide' && o.did.zh.startsWith('副官') && o.did.en.startsWith('Your aide')))
  for (const { k, side, text } of report.moments) if (side === 0 && ['build', 'raise', 'cast', 'swap'].includes(k)) assert.ok(text.zh.startsWith('副官'), text.zh)
})

test('a lost core is what the report speaks of when the core was lost', async () => {
  const fought = await fight(12, 2, nobody), { session, report } = fought
  sound(fought)
  assert.deepEqual([report.end!.won, report.end!.why, session.ledger.ending], [false, 'core', 'core']); assert.equal(report.title.zh, '核心失守')
  assert.match(report.reasons[0].zh, /^你的核心：.+打掉\s\d+%/); assert.match(report.missing!.zh, /^差在哪：敌方核心还剩\s\d+%$/)
  assert.deepEqual(report.stars.map(star => [star.got, !!star.short]), [[false, true], [false, false], [false, false]], 'the other two stars were never in question')
  assert.ok(report.tips.length); assert.equal(report.chains.length, 0)
  const notches = report.moments.filter(o => o.k === 'core' && o.side === 0); assert.ok(notches.length && notches.every(o => o.mood === -1))
})

let lighthouse: Awaited<ReturnType<typeof fight>>
test('lost for another reason than the core, with an answer that came too late', async () => {
  lighthouse = await fight(63, 9, sleeper)
  const { session, report } = lighthouse, { ledger, battle } = session
  sound(lighthouse)
  assert.deepEqual([report.end!.won, report.end!.why, ledger.ending], [false, 'lighthouse', 'task']); assert.equal(battle.sides[0].core.hp, battle.sides[0].core.max)
  const wreck = ledger.marks.find(mark => mark.k === 'razed' && mark.side === 0 && mark.id === 'lighthouse')!
  assert.ok(report.reasons[0].zh.startsWith('旧灯塔在') && report.reasons[0].zh.includes(UNITS[wreck.m!].name.zh), report.reasons[0].zh)
  for (const line of [...report.reasons, report.title]) assert.doesNotMatch(line.zh, /核心/, 'nothing had happened to the core')
  assert.match(report.missing!.zh, /^差在哪：还要守\s\d:\d\d$/); assert.equal(ranOut(session, 'lighthouse'), false)
  const [chain] = report.chains, [answer] = ledger.answers
  assert.equal(report.chains.length, 1); assert.equal(chain.proof, 'late'); assert.equal(chain.by, 'player'); assert.equal(answer.right, 0)
  assert.match(chain.then.at(-1)!.zh, /战斗就结束了/); assert.doesNotMatch(chain.then.map(o => o.zh).join(), /占同期/)
})

test('a tape played back reaches the same end, also after jumping to and fro', () => {
  const { session, tape } = lighthouse, last = seal(session), player = new Player(tape)
  const play = (until: number) => { while (!player.over && player.session.battle.ticks < until) player.step() }
  play(Infinity)
  assert.ok(player.true); assert.equal(player.session.battle.ticks, session.battle.ticks); assert.deepEqual(player.session.end(), session.end()); assert.equal(seal(player.session), last)
  // Every moment of the report is a place one can go to, beginning a few seconds before it.
  for (const { t } of [...lighthouse.report.moments].reverse()) { const from = Math.max(0, t - 5 * SECOND); player.seek(from); play(from); assert.equal(player.session.battle.ticks, from) }
  for (const to of [700, 200, 1000, 0, 450]) { player.seek(to); play(to); assert.equal(player.session.battle.ticks, to); assert.ok(player.true) }
  play(Infinity)
  assert.ok(player.true); assert.equal(seal(player.session), last); assert.deepEqual(reportOf(player.session), lighthouse.report, 'whoever has watched it all gets the same report')
})

test('a replay is wound in slices, to and fro, and leaves the tape as it is', () => {
  const { session, tape } = lighthouse, { ticks } = tape, keys = tape.keys.map(key => key.t), film = new Projector(tape)
  /** Goes somewhere the way the page does it: a little at a time. */
  const go = (to: number) => { film.jump(to); let slices = 0; while (!film.wind(1)) assert.ok(++slices < 1e5, 'it arrives some time'); return slices }
  assert.ok(go(ticks - 1) > 1, 'the page can breathe in between'); assert.equal(film.over, false); assert.equal(film.step(), false, 'the last step is the last one'); assert.ok(film.over); assert.deepEqual([film.tick, film.broken, film.goal], [ticks, -1, -1])
  assert.equal(seal(film.session), seal(session)); assert.deepEqual(reportOf(film.session), lighthouse.report)
  for (const to of [ticks - 70, 100, ticks - 40, 901, 899, 0, ticks]) { go(to); assert.deepEqual([film.tick, film.broken], [to, -1]) }
  assert.equal(seal(film.session), seal(session))
  // Where it has been once it gets to quickly: there are more snapshots than on the tape, and none of them on the tape itself.
  assert.ok(film.tape.keys.length > keys.length); assert.deepEqual(film.tape.keys.map(key => key.t), [...new Set(film.tape.keys.map(key => key.t))].sort((a, b) => a - b)); assert.deepEqual(tape.keys.map(key => key.t), keys)
  go(-50); assert.equal(film.tick, 0); go(ticks + 999); assert.equal(film.tick, ticks); assert.equal(film.step(), false, 'there is nothing behind the end')
})
test('a replay that is no longer the battle says so and stops', () => {
  const { tape } = lighthouse, { ticks } = tape, at = Math.floor(tape.seals.length / 2), fault = (at + 1) * 300
  const run = (film: Projector, to = ticks) => { film.jump(to); while (!film.wind(50)); return film.broken }
  // Another seal: whoever watches it from the start stops right where it stands, and nothing goes on from there.
  const other = new Projector({ ...tape, seals: tape.seals.map((word, k) => k === at ? 'x' + word : word) })
  while (other.step()); assert.deepEqual([other.broken, other.tick], [fault, fault]); assert.equal(other.step(), false); assert.equal(other.tick, fault)
  // From the next snapshot of the tape on it is the battle again, and before the fault it is as well.
  const next = tape.keys.find(key => key.t > other.broken)
  assert.ok(next); assert.equal(run(other, next.t + 10), -1); assert.equal(other.tick, Math.min(next.t + 10, ticks))
  assert.equal(run(other, fault - 295), -1); assert.equal(other.tick, fault - 295); assert.equal(run(other, fault + 5), fault, 'nobody gets past it the way it went')
  // An order that was never given: the battle takes another way, and the seals tell.
  const [first] = tape.given
  assert.ok(first, 'somebody has ordered something')
  const changed = new Projector({ ...tape, given: [{ ...first, t: 2, o: { k: 'chest' } }, ...tape.given], keys: tape.keys.slice(0, 1) })
  assert.ok(run(changed) > 0)
  // Another end than the one written down.
  assert.equal(run(new Projector({ ...tape, seals: [], keys: tape.keys.slice(0, 1), end: { ...tape.end!, won: true } })), ticks)
})

// ---- rules -------------------------------------------------------------------------------------------
const blank: Answer = { s: 1, def: 'armory', crew: 1, before: 0, by: 'player', advised: false, asked: 300, ready: 450, out: 480, foes: [10], main: 'shooter', sky: false, sent: 12, felled: 0, right: 0, rightAt: -1, all: 0, mine: 0 }
test('enough evidence is one rule with two sides', () => {
  const end = 3000, rate = (change: Partial<Answer>, till = end) => weigh({ ...blank, ...change }, till)
  assert.equal(rate({ foes: [] }), 'none', 'the radar had shown nobody it beats')
  assert.equal(rate({ right: 5, mine: PROOF.strength, all: 5 / PROOF.share }), 'clear')
  assert.equal(rate({ right: 5, mine: PROOF.strength - .1, all: 5 }), 'some', 'too little of them')
  assert.equal(rate({ right: 5, mine: 99, all: 5 / PROOF.share + 1 }), 'some', 'others have felled most of them')
  assert.equal(rate({}), 'quiet', 'long enough in the field, and nothing to show for it')
  assert.equal(rate({}, blank.out + PROOF.time * SECOND), 'quiet'); assert.equal(rate({}, blank.out + PROOF.time * SECOND - 1), 'late')
  assert.equal(rate({ out: -1 }), 'late', 'nobody has ever marched out'); assert.equal(rate({ crew: -1, ready: 300, out: -1 }), 'quiet', 'a tower has nobody to send')
  assert.equal(rate({ right: 1, mine: 2, all: 1 }, blank.out + 30), 'some', 'one is more than none, however late it was')
})
test('the same order for several camps is one decision', () => {
  const list = decisionsOf([blank, { ...blank, s: 2, asked: 360, out: 510, sent: 9, right: 3, rightAt: 700, all: 8, mine: 9, foes: [10, 11] }, { ...blank, s: 3, asked: 390, by: 'aide' }, { ...blank, s: 4, asked: 2000 }])
  assert.deepEqual(list.map(o => [o.n, o.by, o.asked]), [[2, 'player', 300], [1, 'aide', 390], [1, 'player', 2000]])
  assert.deepEqual([list[0].sent, list[0].right, list[0].rightAt, list[0].out, list[0].all, list[0].foes, list[0].of], [21, 3, 700, 480, 8, [10, 11], [1, 2]])
  assert.equal(blank.foes.length, 1, 'the books stay as they are')
})
test('a goal says how far it has got', () => {
  const text = { zh: '车', en: 'Cars' }
  assert.equal(shortOf({ text, state: 'open', done: 1, of: 3 }).zh, '「车」没做完：1 / 3'); assert.equal(shortOf({ text, state: 'lost', done: 1, of: 3 }).zh, '「车」没守住：1 / 3'); assert.equal(shortOf({ text, state: 'lost', done: 3, of: 3 }).zh, '「车」到了上限：3 / 3')
  assert.equal(shortOf({ text, state: 'open', share: .62 }).en, '“Cars” stopped at 62%'); assert.equal(shortOf({ text, state: 'open', left: 47.2 }).zh, '「车」还差 0:48')
})
test('what still stands at the end is not what the task was lost for', () => {
  const session = new Session(planOf(63, 1), 'report-kept'), { mission } = session
  for (let k = 0; k < 20 * SECOND; k++) session.step()
  const goals = mission!.goals(), names = (list: readonly { text: { zh: string } }[]) => list.map(goal => goal.text.zh)
  assert.ok(names(goals).includes('旧灯塔别让人拆了')); assert.deepEqual(names(missed(goals)), ['造监听节点，做两项研究'], 'the tower stands, the studies are missing')
  assert.ok(names(missed(goals.map(goal => goal.keep ? { ...goal, state: 'lost' as const } : goal))).includes('旧灯塔别让人拆了'), 'a tower that fell is a reason')
  // Whatever has to be kept is told from what has to be done in every task that has such a thing.
  const kept = [58, 63, 64, 67, 68, 70, 72, 75]
  for (let n = 56; n <= 80; n++) { const other = new Session(planOf(n, 1), 'kept-' + n); other.step(); assert.equal(other.mission!.goals().some(goal => goal.keep), kept.includes(n), `task ${n}`) }
})
test('every turning point a task can tell has words of its own', () => {
  const folder = new URL('../src/web/minigames/interstellar-defense/missions/', import.meta.url)
  // Every task has a heading of its own in its file, with its number.
  const parts = readdirSync(folder).flatMap(name => { const [, ...rest] = readFileSync(new URL(name, folder), 'utf8').split(/^\/\/ -+ (\d\d): /m); return rest.flatMap((text, k) => k % 2 ? [] : [[Number(text), rest[k + 1]] as const]) })
  assert.deepEqual(parts.map(([n]) => n).sort(), Array.from({ length: 25 }, (_, k) => 56 + k))
  for (const [n, text] of parts) {
    const told = [/\.tell\((?:[^'()]*\? )?'([a-z-]+)'(?: : '([a-z-]+)')?/g, /\b(?:tell|call): '([a-z-]+)'/g, /\bdue: '([a-z-]+)', done: '([a-z-]+)', down: '([a-z-]*)'/g].flatMap(rule => [...text.matchAll(rule)].flatMap(([, ...ids]) => ids.filter(Boolean)))
    assert.ok(told.length, `task ${n} tells something`); assert.deepEqual([...new Set(told)].filter(id => !TURNS[n]?.[id]), [], `task ${n}`)
  }
  for (const [task, turns] of Object.entries(TURNS)) for (const [id, [weight, text]] of Object.entries(turns)) for (const n of [1, 2]) { const { zh, en } = text(n); assert.ok(weight > 0 && weight <= 100 && zh && en && !/undefined|NaN/.test(zh + en), task + ' ' + id) }
})
test('whoever has only looked on has no side of his own', () => {
  const session = new Session(planOfWatch({ race: 'human', foe: 'swarm', map: 'causeway', layout: null, band: 'cadet', sky: 'none', doctrine: 'any' }, 3), 'watch'), { battle } = session
  for (let k = 0; k < 45 * SECOND; k++) session.step()
  battle.plunge(battle.sides[1].core.x, battle.sides[1].core.y, 4, 0, 1e9, 0, 'test', 0)
  for (let k = 0; k < 90 && !session.over; k++) session.step()
  const report = reportOf(session), side = battle.winner as Side
  assert.ok(report.watched); assert.equal(side, 0); assert.match(report.title.zh, /^蓝方（星环卫队）赢了$/); assert.equal(report.chains.length + report.stars.length + report.tips.length, 0); assert.equal(starsOf(session).length, 0)
  for (const { zh, en } of [...reasonsOf(session), ...momentsOf(session).flatMap(o => o.note ? [o.text, o.note] : [o.text])]) { assert.doesNotMatch(zh, /你|敌军|敌方|副官/, zh); assert.doesNotMatch(en, /\b[Yy]ou|enemy/, en) }
})
