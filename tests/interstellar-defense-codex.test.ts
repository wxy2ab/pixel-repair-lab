// The book of Interstellar Defense: fifty soldiers who really do on their stage what the page says of them, answers that are the radar's own,
// reasons that name the battle which brings a thing, and notebooks that keep quiet about whatever has not happened yet.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { IS_AIR, raceById, RACES, UNITS, unitById, unitIndex } from '../src/web/minigames/interstellar-defense/content'
import { BEATS, edge } from '../src/web/minigames/interstellar-defense/counters'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { setupOf } from '../src/web/minigames/interstellar-defense/lab'
import { castOf as fielded } from '../src/web/minigames/interstellar-defense/radar'
import { ACTS, actOf, type Fact } from '../src/web/minigames/interstellar-defense/shell/codex/acts'
import { advice, answersTo, battleAgainst, battleOf, battleWith, drillLock, fieldedIn, leastBad, lockOf, metIn, openersOf, stagesOf, type Answer, type Lock } from '../src/web/minigames/interstellar-defense/shell/codex/answers'
import { DIARIES, keyOf, opened, untilText } from '../src/web/minigames/interstellar-defense/shell/codex/diaries'
import { berthsOf, broodOf, FIFTY, headsOf, isMain, known, matches, numbersOf, OTHERS, PEOPLES, postsOf, secondsOf, SEEN_IN, SENT_BY, troopsOf } from '../src/web/minigames/interstellar-defense/shell/codex/facts'
import { GIFTS, KEYS, RULES } from '../src/web/minigames/interstellar-defense/shell/codex/rules'
import { castOf, Show, worded, type How } from '../src/web/minigames/interstellar-defense/shell/codex/show'
import { lockText, titleOf, wayTo, weaponText } from '../src/web/minigames/interstellar-defense/shell/codex/words'
import { HIRED } from '../src/web/minigames/interstellar-defense/sites'
import { VOICES } from '../src/web/minigames/interstellar-defense/story/voices'
import { firstOf, storyOf, taskOf, TASK_COUNT, TASKS, type Won } from '../src/web/minigames/interstellar-defense/tasks'
import type { RaceId, SkillKind, Text } from '../src/web/minigames/interstellar-defense/types'

const sound = (text: Text, where: string) => { for (const words of [text.zh, text.en]) { assert.ok(words.trim(), where + ' is empty'); assert.doesNotMatch(words, /NaN|undefined|null|Infinity|\[object|玩具/, where + ': ' + words) } assert.doesNotMatch(text.en, /[\u4e00-\u9fff]/, where + ' is not translated') }
const wins = (...list: readonly number[]): Won => Object.fromEntries(list.map(n => [n, { stars: 1 }]))
const main = (unit: string) => unitById.get(unit)!

test('fifty soldiers count, ten of every people, and nobody else does', () => {
  assert.equal(FIFTY.length, 50); assert.equal(new Set(FIFTY).size, 50); assert.equal(PEOPLES.length, RACES.length)
  for (const race of PEOPLES) assert.equal(troopsOf(race).length, 10, race)
  for (const unit of FIFTY) { assert.ok(!unit.minor && unit.race !== 'neutral', unit.id); assert.ok(postsOf(unit).length, unit.id + ' marches out of a camp') }
  assert.deepEqual(new Set([...FIFTY, ...OTHERS]), new Set(UNITS)); assert.ok(OTHERS.every(unit => !isMain(unit)))
  assert.equal(known(OTHERS.map(unit => unit.id)), 0); assert.equal(known([...FIFTY, ...OTHERS].map(unit => unit.id)), 50); assert.equal(known(['aegis', 'aegis', 'larva', 'nobody']), 1)
  for (const unit of OTHERS) { const n = numbersOf(unit); assert.ok(n.health > 0 && Number.isFinite(n.damage) && Number.isFinite(n.range), unit.id); sound(weaponText(unit), unit.id); if (unit.race !== 'neutral') assert.ok(broodOf(unit).length, unit.id + ' comes from somebody') }
})

test('the page of a soldier says what the tables of the battle say', () => {
  for (const unit of FIFTY) {
    const all = [0, 1, 2, 3].map(gear => numbersOf(unit, gear))
    for (let gear = 1; gear < 4; gear++) assert.ok(all[gear].health > all[gear - 1].health && all[gear].damage >= all[gear - 1].damage, unit.id + ' gains by better gear')
    for (const { def, crew, count } of postsOf(unit)) { assert.ok(count > 0 && headsOf(crew) >= count && berthsOf(crew) > 0, crew.id); assert.ok(secondsOf({ def, crew }, 4) < secondsOf({ def, crew }, 1), crew.id) }
    const { good, bad } = matches(unit), k = unitIndex.get(unit.id)!
    assert.ok(good.every(o => o.edge > 0 && o.edge === edge(k, unitIndex.get(o.unit.id)!)) && bad.every(o => o.edge < 0), unit.id); assert.ok(good.length && bad.length, unit.id + ' beats somebody and fears somebody')
    for (const gear of [0, 3]) sound(weaponText(unit, gear), unit.id)
    unit.skill.gives.forEach((gives, rank) => sound(gives, `${unit.id}, rank ${rank}`))
  }
})

// ---- the stage -------------------------------------------------------------------------------------
test('every one of the fifty has a battle of his own for the plain attack and for the trick, among known people', () => {
  assert.deepEqual(new Set(Object.keys(ACTS)), new Set(FIFTY.map(unit => unit.id)))
  for (const [id, { blow, trick, ranks = {} }] of Object.entries(ACTS)) {
    sound(trick.says!, id); assert.ok(Object.keys(blow.needs).length && Object.keys(trick.needs).length, id)
    for (const act of [blow, trick, ...Object.values(ranks)]) {
      assert.ok(act!.seconds > 3 && act!.seconds <= 8, id + ' keeps nobody waiting')
      for (const { unit } of [...act!.foes, ...act!.own]) { assert.ok(isMain(main(unit)) || unit === 'larva' || unit === 'shard', `${id} meets ${unit}`); assert.ok(castOf(id).includes(unitIndex.get(unit)!), `${id}: the figure of ${unit} is there`) }
      for (const { unit } of act!.own) assert.equal(main(unit).race, main(id).race, id + ' stands beside his own people')
    }
  }
})
/** By what a trick is known that works all by itself. All the others are announced when they are used. */
const QUIET: Partial<Record<SkillKind, readonly Fact[]>> = {
  bulwark: ['blocked'], salvo: ['hits'], plough: ['thrown'], venom: ['burnt'], burst: ['burst'], bomb: ['burst'], ricochet: ['hits'], scorch: ['burnt'], cluster: ['thrown'], trail: ['burnt'], pierce: ['hits'],
  refract: ['row'], pin: ['pinned'], siege: ['thrown'], snipe: ['hits'], split: ['split'], thorns: ['spiked'], sunray: ['met'],
}
/** Plays a show until one of these facts turns up, and says when that was. */
const first = (show: Show, facts: readonly Fact[]) => { do if (facts.some(fact => show.tally.facts[fact] > 0)) return show.battle.time; while (show.step()); return Infinity }
const short = (show: Show) => Object.entries(show.act.needs).filter(([fact, least]) => show.tally.facts[fact as Fact] < least!).map(([fact, least]) => `${fact} ${show.tally.facts[fact as Fact].toFixed(1)} of ${least}`).join(', ')
for (const race of PEOPLES) test(`${race}: each of the ten strikes, and his trick works, by the facts of the battle`, () => {
  for (const { id } of troopsOf(race)) for (const how of ['blow', 'trick'] as How[]) {
    const show = new Show(id, how), facts = show.run()
    assert.equal(short(show), '', `${id}, ${how}`); assert.ok(show.battle.time <= show.act.seconds + .1, id)
    if (how === 'blow') assert.ok(facts.hits + facts.burst > 0, id + ' has hit somebody')
    assert.ok(worded(facts).length, `${id}, ${how}: there is something to say about it`); worded(facts).forEach(text => sound(text, id))
    assert.equal(show.session.plan.purpose, 'drill')
  }
})
test('at every lower rank the trick shows what one has by then', () => {
  for (const { id, skill } of FIFTY) for (const rank of [0, 1, 2]) {
    const show = new Show(id, 'trick', rank), told = skill.kind !== 'bomb' && (skill.cool?.[rank] ?? 0) > 0, signs = told ? ['tricks'] as const : QUIET[skill.kind]
    assert.equal(show.act, actOf(id, 'trick', rank)); assert.ok(signs, `${id}: ${skill.kind}`)
    // It has to come early enough for somebody to see it.
    const at = first(show, signs!); assert.ok(at <= show.act.seconds - 1, `${id} at rank ${rank}: the first sign of it after ${at.toFixed(1)} of ${show.act.seconds} s`)
    if (show.act !== ACTS[id].trick) { while (show.step()); assert.equal(short(show), '', `${id} at rank ${rank}`) }
  }
})
test('a show is the same every time and writes nothing down', () => {
  const written: string[] = [], before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null, setItem: (key: string) => { written.push(key) }, removeItem: (key: string) => { written.push(key) } } })
  try { for (const id of ['stag', 'brood', 'kindler']) assert.deepEqual(new Show(id, 'trick').run(), new Show(id, 'trick', 3, 0, undefined, 5).run(), id) }
  finally { if (before) Object.defineProperty(globalThis, 'localStorage', before); else delete (globalThis as { localStorage?: unknown }).localStorage }
  assert.deepEqual(written, [])
})

// ---- whom to send ----------------------------------------------------------------------------------
const troops = ({ crew }: Answer) => (crew?.troops ?? []).map(({ unit }) => unitIndex.get(unit)!)
test('whom have I met: everybody who beats him is on the list, nobody without a reason, and the radar says the same', () => {
  for (const foe of FIFTY) for (const race of PEOPLES) {
    const k = unitIndex.get(foe.id)!, list = answersTo(k, race, 'all'), sent = new Set(list.flatMap(troops)), where = `${race} against ${foe.id}`, told = advice(k, race, 'all')
    assert.ok(list.length, where); assert.equal(new Set(list.map(o => o.def.id + o.at)).size, list.length, where)
    for (const unit of troopsOf(race)) { const j = unitIndex.get(unit.id)!; if (edge(j, k) >= BEATS) assert.ok(sent.has(j), `${where}: ${unit.id} beats him`) }
    for (const o of list) {
      sound(o.why, where); assert.equal(o.lock, null, where)
      if (o.unit < 0) { assert.equal(o.def.role, 'flak', where); assert.ok(IS_AIR[k], where); continue }
      assert.ok(troops(o).includes(o.unit), where); assert.equal(o.edge, edge(o.unit, k), where); assert.ok(o.value > .08 || o.edge >= BEATS, `${where}: ${o.crew!.id}`)
    }
    // The two lists of the page never name the same soldier: whom he beats clearly is not recommended for beating him.
    const losers = new Set(matches(foe).good.filter(o => o.unit.race === race && o.edge >= BEATS).map(o => unitIndex.get(o.unit.id)!))
    assert.ok(list.every(o => o.edge < BEATS || !losers.has(o.unit)), where)
    assert.deepEqual(new Set(list.filter(o => o.told).map(o => o.def.id + o.at)), new Set(told.filter(o => o.def.crews || o.def.role === 'flak').map(o => o.def.id + o.crew)), where)
  }
})
const names = (lock: Lock, race: RaceId, stage: number, lacks: (n: number) => boolean, where: string) => {
  const { zh, en } = titleOf(lock.n), text = lockText(lock)
  sound(text, where); assert.ok(text.zh.includes(zh) && text.en.includes(en), where); assert.equal(taskOf(lock.n).config.sides[0].race, race, where)
  assert.ok(!lacks(lock.n), `${where}: it is there in ${lock.n}`)
  for (const n of storyOf(race)) if (n < lock.n) assert.ok(lacks(n), `${where}: it is there in ${n} already`)
  assert.notEqual(lock.n, stage, where)
}
test('whatever is missing in a battle names the first one that brings it, and it is there then', () => {
  let locks = 0
  for (const race of PEOPLES) for (const stage of stagesOf(race)) {
    const closed = (n: number) => taskOf(n).config.closed ?? []
    for (const def of raceById.get(race)!.builds.filter(o => o.crews || o.role === 'flak')) for (const at of def.crews ? def.crews.keys() : [-1]) {
      const lock = lockOf(race, def, at, stage), where = `${def.id} ${at} in ${stage}`
      if (!lock) continue
      locks++; names(lock, race, stage, n => closed(n).includes(lock.what === 'camp' ? def.role : 'crews'), where)
      // It may take one more step: first the camp, then the right to change its squads.
      const next = lockOf(race, def, at, lock.n); assert.ok(!next || lock.what === 'camp' && next.what === 'crews' && next.n > lock.n, where)
    }
    const drill = drillLock(race, stage); if (drill) { locks++; names(drill, race, stage, n => closed(n).includes('drill'), `drills in ${stage}`) }
  }
  assert.ok(locks > 100, `${locks} locks`)
})
test('in a battle the unlocked answers are squads one can really send there, and all of the radar’s are among them', () => {
  // Whom one can send depends on what is closed and on what stands there from the start. The ground does not matter, so one battle does for all tasks alike in that.
  const casts = new Map<string, ReadonlySet<number>>()
  for (const race of PEOPLES) for (const stage of stagesOf(race)) {
    const { config } = taskOf(stage), { closed = [], sides: [own, foe] } = config, alike = JSON.stringify([race, closed, own.ready]), rivals = troopsOf(foe.race)
    if (!casts.has(alike)) casts.set(alike, fielded(new Battle({ map: 'crater', layout: 0, calm: true, closed, sides: [{ ...own }, { race: foe.race, gold: 0, eco: 0 }] }, 1), 0))
    const cast = casts.get(alike)!
    for (const unit of troopsOf(race)) assert.equal(fieldedIn(stage, unit), cast.has(unitIndex.get(unit.id)!), `${unit.id} in ${stage}`)
    for (const rival of rivals) {
      const k = unitIndex.get(rival.id)!, list = answersTo(k, race, stage), open = list.filter(o => !o.lock), where = `${rival.id} in ${stage}`
      assert.deepEqual(list, [...open, ...list.filter(o => o.lock)], where); assert.ok(list.every(o => !o.told || !o.lock), where)
      for (const o of open) assert.ok(troops(o).every(j => cast.has(j)), `${where}: ${o.crew?.id}`)
      for (const o of advice(k, race, stage)) if (o.def.crews) assert.ok(open.some(a => a.told && a.def === o.def && a.at === o.crew), `${where}: ${o.def.id}`)
      if (!open.length) { const spare = leastBad(k, race, stage); assert.ok(spare && !spare.lock && troops(spare).every(j => cast.has(j)), where) }
    }
    assert.ok(openersOf(stage).every(unit => metIn(stage, unit) === 'sure'), `the openers of ${stage}`)
  }
})
test('every way into a battle leads to one where one has him, or meets him', () => {
  for (const unit of FIFTY) {
    const own = battleWith(unit), foe = battleAgainst(unit)
    assert.ok(own && fieldedIn(own.n, unit), unit.id); assert.ok(foe && metIn(foe.n, unit) === (foe.sure ? 'sure' : 'maybe'), unit.id)
    for (const { n } of [own!, foe!]) sound(wayTo(n), unit.id)
    const again = battleWith(unit, wins(own!.n)); assert.ok(again && fieldedIn(again.n, unit), unit.id)
  }
  for (const foe of FIFTY) for (const race of PEOPLES) for (const o of answersTo(unitIndex.get(foe.id)!, race, 'all')) {
    const fit = battleOf(o.def, o.at, foe); if (!fit) continue
    assert.equal(taskOf(fit.n).config.sides[0].race, race); assert.equal(lockOf(race, o.def, o.at, fit.n), null, `${o.def.id} in ${fit.n}`); assert.ok(metIn(fit.n, foe), `${foe.id} in ${fit.n}`)
  }
})
test('the laboratory understands whom it is asked to compare', () => {
  for (const own of FIFTY) { const foe = matches(own).good[0].unit, { a, foe: rival } = setupOf(`${own.id}.${foe.id}`, 5), has = (crew: string, unit: string) => RACES.some(({ builds }) => builds.some(def => def.crews?.some(o => o.id === crew && o.troops.some(squad => squad.unit === unit)))); assert.ok(has(a.crew, own.id) && has(rival.crew, foe.id), `${own.id} against ${foe.id}`) }
})

// ---- the rest of the book --------------------------------------------------------------------------
test('rules, gifts and keys are complete, and whoever does not count comes from where the page says', () => {
  for (const { name, text } of [...RULES, ...GIFTS]) { sound(name, name.en); sound(text, name.en) }
  assert.equal(GIFTS.length, PEOPLES.length); for (const [key, what] of KEYS) { sound(key, key.en); sound(what, what.en) }
  for (const { unit } of HIRED.squads.flat()) assert.equal(SENT_BY[unit], 'mercs', unit)
  const source = (name: string) => readFileSync(new URL('../src/web/minigames/interstellar-defense/' + name, import.meta.url), 'utf8')
  assert.match(source('contest.ts'), /id === 'drones' \? \[\{ unit: 'drone'/); assert.match(source('contest.ts'), /'ancient'/)
  for (const [unit, n] of Object.entries(SEEN_IN)) { assert.ok(unitById.has(unit) && TASKS.includes(n), unit); assert.ok(source(`missions/${taskOf(n).race}.ts`).includes(`'${unit}'`), `${unit} turns up in ${n}`) }
})
test('five notebooks, in both languages, of the length of a page', () => {
  assert.deepEqual(DIARIES.map(o => o.race), PEOPLES); assert.equal(new Set(DIARIES.map(o => o.who)).size, 5)
  for (const { who, race, book, pages } of DIARIES) {
    assert.equal(VOICES[who].race, race); sound(book, who); assert.ok(pages.length >= 6, who); assert.equal(new Set(pages.map(o => o.title.zh)).size, pages.length)
    for (const { title, text } of pages) {
      const where = `${who}, “${title.en}”`, signs = text.zh.replace(/\s/g, '').length, han = text.zh.match(/[\u4e00-\u9fff]/g)!.length
      sound(title, where); sound(text, where); assert.ok(han >= 60 && signs <= 140, `${where}: ${han} characters, ${signs} with the points`); assert.ok(text.en.length > 200, where)
      assert.equal(text.zh.split('\n').length, text.en.split('\n').length, where + ' has as many paragraphs'); assert.doesNotMatch(text.en, /["']/, where + ' uses the quotes of the book')
    }
  }
})
test('a page opens with the battle it names, not before, and gives no ending away', () => {
  const order = ['start', 1, 3, 5, 7, 10, 'lamp', 'end'], everything = wins(...TASKS), last = 'Leave when the next shift is here'
  /** What only the tenth battle of a campaign, or the last watch of all, brings to light. */
  const ending: Record<RaceId, RegExp> = { human: /五个手印|five handprints/i, swarm: /四千颗都睡|All four thousand are asleep/, radiant: /赠予|a gift/, dark: /第四十一条|Rule forty-one/i, meteor: /排班表|roster/ }
  for (const { who, race, pages } of DIARIES) {
    assert.deepEqual(pages.map(o => o.until), [...pages].sort((a, b) => order.indexOf(a.until) - order.indexOf(b.until)).map(o => o.until), who)
    assert.equal(pages.filter(o => opened(race, o.until, {})).length, 1, who + ' has one page for everybody'); assert.ok(pages.every(o => opened(race, o.until, everything)), who)
    for (const { until, title, text } of pages) {
      const where = `${who}, “${title.en}”`, both = text.zh + text.en, key = keyOf(race, until)
      if (key === null) { assert.equal(until, 'start'); continue }
      const needed = until === 'lamp' ? storyOf(race) : [key], without = TASKS.filter(n => !needed.includes(n) && !(until === 'lamp'))
      assert.ok(opened(race, until, wins(...needed)), where); assert.ok(!opened(race, until, wins(...without)), where)
      const { zh, en } = untilText(race, until); sound({ zh, en }, where)
      if (until === 'lamp') { const won = wins(...storyOf(race).filter(n => n !== firstOf(race) + 3)); assert.ok(!opened(race, until, won)); assert.equal(keyOf(race, until, won), firstOf(race) + 3) }
      else assert.ok(zh.includes(titleOf(key).zh) && en.includes(titleOf(key).en), where)
      if (until === 'end') assert.equal(key, TASK_COUNT)
      if (until !== 'end') assert.doesNotMatch(both, new RegExp(`下一班到了再走|${last}|三点十三|3:13`, 'i'), where + ' gives the finale away')
      if (until !== 'end' && until !== 'lamp' && until !== 10) assert.doesNotMatch(both, ending[race], where + ' gives the tenth battle away')
    }
  }
  const all = DIARIES.flatMap(o => o.pages.map(page => page.text)); assert.ok(all.some(text => text.zh.includes('下一班到了再走') && text.en.includes(last)), 'somebody has read the line')
})
