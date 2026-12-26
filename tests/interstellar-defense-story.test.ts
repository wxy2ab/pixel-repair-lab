// The whole story of the 80 tasks, whoever has written it: every task has a script, everything is there in two languages and short
// enough to be read, nobody remarks on something that cannot happen in that battle, and every long scene can really be played.
// A test collects all faults and names them, so one run shows everything there is to do.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { buildById, drillsAt, raceById, RACES, researchById, tacticById, unitById, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/interstellar-defense/levels'
import { sketch } from '../src/web/minigames/interstellar-defense/maps'
import { castOf } from '../src/web/minigames/interstellar-defense/radar'
import { HIRED } from '../src/web/minigames/interstellar-defense/sites'
import { BURNING, skyById } from '../src/web/minigames/interstellar-defense/sky'
import { SCENES, SCRIPTS } from '../src/web/minigames/interstellar-defense/story'
import type { Cue, Line, Reply, Scene, Script } from '../src/web/minigames/interstellar-defense/story/types'
import { VOICES } from '../src/web/minigames/interstellar-defense/story/voices'
import { missionOf, TASK_COUNT, taskOf, TASKS } from '../src/web/minigames/interstellar-defense/tasks'
import { PROPS } from '../src/web/minigames/interstellar-defense/theatre/props'
import { courseOf } from '../src/web/minigames/interstellar-defense/theatre/script'
import type { BattleConfig, Feature, Side, SkillKind, Text } from '../src/web/minigames/interstellar-defense/types'

const HOME = new URL('../src/web/minigames/interstellar-defense/', import.meta.url)
const none = (faults: readonly string[], what: string) => assert.ok(!faults.length, `${what} (${faults.length}):\n  ${faults.join('\n  ')}`)
const range = (from: number, till: number) => Array.from({ length: till - from + 1 }, (_, k) => from + k)
const scripts = [...SCRIPTS.values()].sort((a, b) => a.n - b.n), scenes = [...SCENES.values()]
/** Scripts of tasks that exist. The others are named by the first test. */
const played = scripts.filter(({ n }) => TASKS.includes(n))
const lessThan = (v: number | undefined, most: number) => v !== undefined && v > 0 && v < most

/** Everything somebody says in a script, and where. */
const spoken = ({ brief, calls, lost, won, missed = {} }: Script): [where: string, line: Line][] => [
  ...brief.map((line, k): [string, Line] => [`brief ${k + 1}`, line]), ...calls.flatMap(({ id, lines }) => lines.map((line): [string, Line] => [`call ${id}`, line])),
  ...Object.entries(lost).flatMap(([why, lines]) => (lines ?? []).map((line): [string, Line] => [`lost ${why}`, line])), ...won.flatMap(({ lines }, k) => lines.map((line): [string, Line] => [`won ${k + 1}`, line])),
  ...Object.entries(missed).flatMap(([id, lines]) => lines.map((line): [string, Line] => [`missed ${id}`, line])),
]
/** The same with everything else that is written in it. */
const written = (script: Script): [where: string, text: Text][] => [['about', script.about], ...spoken(script).map(([where, { say }]): [string, Text] => [where, say]), ['item', script.page.item], ['note', script.page.note]]
const shown = ({ title, brief, shots }: Scene): [where: string, text: Text][] => [['title', title], ['sum', brief], ...shots.flatMap(({ lines }, k) => lines.map(({ say }): [string, Text] => [`shot ${k + 1}`, say]))]
const everything = [...scripts.flatMap(script => written(script).map(([where, text]) => ({ of: String(script.n), where, text }))), ...scenes.flatMap(scene => shown(scene).map(([where, text]) => ({ of: scene.id as string, where, text })))]

// ---- is everything there? -------------------------------------------------------------------------------
test('every one of the 55 battles has a script', () => none(range(1, LEVEL_COUNT).filter(n => !SCRIPTS.has(n)).map(n => `${n} ${taskOf(n).name.zh}`), 'Battles without a script'))
test('every mission from 56 on has a script', () => none(range(LEVEL_COUNT + 1, TASK_COUNT).filter(n => !SCRIPTS.has(n) || !TASKS.includes(n)).map(n => TASKS.includes(n) ? `${n} ${taskOf(n).name.zh}: no script` : `${n}: ${SCRIPTS.has(n) ? 'a script, but ' : ''}no mission`), 'Missions that are not complete'))
test('all seventeen scenes are there', () => {
  const ids = ['prologue', ...RACES.flatMap(({ id }) => [`open-${id}`, `end-${id}`, `after-${id}`]), 'finale'], have = new Set<string>(SCENES.keys())
  none([...ids.filter(id => !have.has(id)).map(id => id + ' is missing'), ...[...have].filter(id => !ids.includes(id)).map(id => id + ' is never played')], 'Scenes')
})
test('whatever is written down is on the list, and nothing is there twice', async () => {
  const faults: string[] = [], seen = new Set<unknown>()
  for (const folder of ['story/', 'story/side/']) for (const file of readdirSync(new URL(folder, HOME)).filter(name => /^[a-z-]+\.ts$/.test(name) && !['index.ts', 'types.ts', 'voices.ts'].includes(name))) {
    for (const list of Object.values(await import(new URL(folder + file, HOME).href))) if (Array.isArray(list)) for (const one of list as (Script | Scene)[]) {
      const id = 'shots' in one ? one.id : one.n, listed = 'shots' in one ? SCENES.get(one.id) : SCRIPTS.get(one.n)
      if (listed !== one) faults.push(`${folder}${file}: ${id} ${listed ? 'is there twice' : 'is not on the list'}`)
      seen.add(one)
    }
  }
  assert.equal(seen.size, scripts.length + scenes.length)
  none(faults, 'Lost or doubled')
})

// ---- the form of a script --------------------------------------------------------------------------------
/** From when on both cores burn. */
const burnsAt = ({ sky, calm }: BattleConfig) => calm ? Infinity : sky === 'nova' ? 320 : BURNING
/** By what a task can be lost, in the words of the result. */
function losses(n: number): string[] {
  const { config } = taskOf(n)
  return ['core', ...burnsAt(config) < (config.hold ?? Infinity) ? ['burnt'] : [], ...n > LEVEL_COUNT ? Object.keys(missionOf(n).ends).filter(why => why !== 'done') : []]
}
test('a script has a brief, calls that hang on facts, an answer to every ending and a page for the shift book', () => {
  const faults: string[] = []
  for (const script of played) {
    const { n, brief, calls, lost, won, missed = {}, page } = script, fault = (text: string) => faults.push(`${n}: ${text}`), ids = calls.map(call => call.id), known = (id: string | undefined, where: string) => { if (id !== undefined && !ids.includes(id)) fault(`${where} speaks of a call “${id}” that does not exist`) }
    if (brief.length < 3 || brief.length > 7) fault(`${brief.length} lines in the brief`)
    if (calls.length < 2) fault('fewer than two calls')
    // The clock and the charge of a gate go on whatever happens. At least one call has to hang on something that somebody has done.
    if (!calls.some(({ when }) => when.on !== 'time' && when.on !== 'charge')) fault('no call hangs on a fact')
    if (new Set(ids).size !== ids.length) fault('two calls with the same name')
    for (const { id, lines } of calls) if (lines.length < 1 || lines.length > 3) fault(`call ${id} has ${lines.length} lines`)
    for (const why of losses(n)) if (!(lost[why] ?? lost.any)?.length) fault(`nobody says anything when it is lost by “${why}”`)
    for (const why of Object.keys(lost)) if (why !== 'any' && !losses(n).includes(why)) fault(`it cannot be lost by “${why}”`)
    const conditions = ({ lines: _, ...rest }: Reply) => Object.values(rest).filter(v => v !== undefined).length
    if (!won.length || conditions(won[won.length - 1])) fault('the last answer to a victory has a condition')
    won.slice(0, -1).forEach((reply, k) => { if (!conditions(reply)) fault(`nobody ever hears what comes after answer ${k + 1} to a victory`) })
    won.forEach(({ heard, unheard, lines }, k) => { known(heard, `answer ${k + 1}`); known(unheard, `answer ${k + 1}`); if (!lines.length) fault(`answer ${k + 1} is empty`) })
    for (const [id, lines] of Object.entries(missed)) { known(id, '`missed`'); if (!lines.length) fault(`“missed ${id}” is empty`) }
    if (!page?.item || !page.note) fault('no page for the shift book')
    for (const [where, { who }] of spoken(script)) if (who === 'narrator') fault(`${where}: the narrator only speaks in the long scenes`)
  }
  none(faults, 'Scripts')
})

// ---- the words -------------------------------------------------------------------------------------------
const HAN = /[\u3400-\u9fff]/, WIDE = /[\u3000-\u303f\uff00-\uffef]/
test('everything is there in Chinese and in English, each of them with its own signs', () => {
  const faults: string[] = []
  for (const { of, where, text: { zh, en } } of everything) {
    const fault = (what: string, text: string) => faults.push(`${of}, ${where}: ${what}: ${text}`)
    if (!HAN.test(zh)) fault('no Chinese', zh)
    if (!/[a-z]/i.test(en) || HAN.test(en) || WIDE.test(en)) fault('no English', en)
    if (/["'“”‘’]|\.\.|[\u3400-\u9fff][,.!?;:]/.test(zh)) fault('Chinese goes with 「」，。……', zh)
    if (/["'…]/.test(en)) fault('English goes with “ ” ’ ...', en)
  }
  none(faults, 'Words')
})

/** The most signs in Chinese and in English that can be read without falling behind. A call has to be read in passing, while the sum of
 * a scene is for somebody who has seen it before and has all the time in the world. */
const MOST = { about: [40, 130], brief: [40, 125], call: [26, 105], lost: [40, 125], won: [40, 125], missed: [40, 125], item: [24, 90], note: [72, 280], title: [10, 32], shot: [40, 125], sum: [60, 160] } as const
test('every line is short enough for the moment it is read in', () => {
  const faults: string[] = []
  for (const { of, where, text } of everything) {
    const [zh, en] = MOST[where.split(' ')[0] as keyof typeof MOST]
    if (text.zh.length > zh) faults.push(`${of}, ${where}: ${text.zh.length} signs instead of ${zh}: ${text.zh}`)
    if (text.en.length > en) faults.push(`${of}, ${where}: ${text.en.length} letters instead of ${en}: ${text.en}`)
  }
  none(faults, 'Too long')
})

test('no text is used twice', () => {
  const faults: string[] = [], bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
  // The tales of the original levels stay where they are, so nobody should say them once more.
  const old = (n: number): [string, Text | undefined][] => [['name', taskOf(n).name], ['story', taskOf(n).story], ['end', n > LEVEL_COUNT ? undefined : getLevel(n).end]]
  const pool = [...TASKS.flatMap(n => old(n).flatMap(([where, text]) => text ? [{ of: 'task ' + n, where, text }] : [])), ...everything]
  for (const locale of ['zh', 'en'] as const) {
    const seen = new Map<string, (typeof pool)[number]>()
    for (const one of pool) {
      const { of, where, text } = one, key = bare(text[locale])
      // A knock, a “yes” or the time may be heard more than once.
      if (bare(text.zh).length < 6) continue
      const other = seen.get(key), alike = (kind: string) => where.startsWith(kind) && other!.where.startsWith(kind)
      // Only one of several endings is ever told, so they may share a sentence.
      if (other && !(other.of === of && (alike('won') || alike('lost')))) faults.push(`${other.of}, ${other.where} and ${of}, ${where}: ${text[locale]}`)
      else seen.set(key, one)
    }
  }
  none(faults, 'Said twice')
})

// ---- can it happen? ----------------------------------------------------------------------------------------
/** What the camps of a side can send: `castOf` without a battle, which would take a third of a second for each of them. */
function camps({ sides, closed }: BattleConfig, side: Side): string[] {
  const { race, ready = [] } = sides[side], fixed = closed?.includes('crews')
  return raceById.get(race)!.builds.flatMap(({ role, crews = [] }) => [
    ...closed?.includes(role) ? [] : fixed ? crews.slice(0, 1) : crews,
    ...ready.filter(o => o.role === role).flatMap(o => fixed ? crews.find(crew => crew.id === o.crew) ?? crews[0] : crews),
  ]).flatMap(crew => crew.troops.map(squad => squad.unit))
}
/** Everybody who can turn up on a side, also without a camp. */
function troops(config: BattleConfig, side: Side, places: ReadonlySet<string>): Set<string> {
  const race = raceById.get(config.sides[side].race)!, all = new Set(camps(config, side)), add = (list: readonly { unit: string }[]) => list.forEach(({ unit }) => all.add(unit))
  for (const { effect, troops: list } of race.tactics) if (list && !config.closed?.includes(effect)) add(list)
  if (race.gift.kind === 'clutch') add(race.gift.troops)
  if (all.has('brood')) all.add('larva')
  if (all.has('splitter')) all.add('shard')
  if (places.has('mercs') || config.sky === 'cargo') add(HIRED.squads.flat())
  if (places.has('wrecks')) all.add('ancient')
  if (places.has('drones')) all.add('drone')
  return all
}
test('the test knows as well as the game who can be sent and when the cores burn', () => {
  for (const n of [5, 9, 22, 55]) {
    const { config } = taskOf(n), battle = new Battle(config, n)
    assert.equal(burnsAt(config), battle.sky.burning)
    for (const side of [0, 1] as const) assert.deepEqual([...new Set(camps(config, side))].sort(), [...castOf(battle, side)].map(k => UNITS[k].id).sort(), `${n}, side ${side}`)
    assert.deepEqual([...new Set(sketch(config.map, config.layout!).spots.map(spot => spot.kind))].sort(), [...new Set(battle.contest.sites.map(site => site.def.id))].sort())
  }
})

/** Whose skill it is when something happens to a body, and whether it happens to the other side. */
const DOERS: Partial<Record<Cue['on'], readonly [skills: readonly SkillKind[], other?: true]>> = { revived: [['revive']], turned: [['hack']], reflected: [['bulwark']], caged: [['raise']], frozen: [['stasis'], true], mended: [['mend', 'wave']] }
const sources = new Map<string, string>()
/** Whether a word stands in the rules of a mission: what it reports, and what it calls its spots. */
function names(n: number, word: string) {
  if (n <= LEVEL_COUNT) return false
  const { kind, race } = missionOf(n), file = kind === 'finale' ? 'finale' : race
  if (!sources.has(file)) sources.set(file, readFileSync(new URL(`missions/${file}.ts`, HOME), 'utf8'))
  return sources.get(file)!.includes(`'${word}'`)
}
/** Why something can never come true in this battle, or nothing. */
function flaw(n: number, cue: Cue, config: BattleConfig, places: ReadonlySet<string>, here: readonly [Set<string>, Set<string>]): string | false {
  const closed = (feature: Feature) => !!config.closed?.includes(feature), raceOf = (side: Side) => raceById.get(config.sides[side].race)!, drilled = (side: Side, unit: string) => config.sides[side].drills?.find(o => o.unit === unit)?.rank ?? 0
  // A mission sends whom it likes: anybody of the two peoples, and whoever belongs to nobody.
  const absent = (unit: string, side: Side) => { const def = unitById.get(unit); return !def ? `there is no unit “${unit}”` : here[side].has(unit) || n > LEVEL_COUNT && (def.race === 'neutral' || config.sides.some(o => o.race === def.race)) ? false : `no ${unit} on side ${side}` }
  const works = (id: string, side: Side) => { const def = buildById.get(id); return !def ? `there is no building “${id}”` : def.race !== config.sides[side].race ? `${id} belongs to the other people` : closed(def.role) && !config.sides[side].ready?.some(o => o.role === def.role) ? `${id} is closed` : false }
  switch (cue.on) {
    // Nobody holds out for more than a minute once the cores burn.
    case 'time': return !lessThan(cue.at, Math.min(config.hold ?? Infinity, taskOf(n).limit ?? Infinity, burnsAt(config) + 60)) && 'it is over by then'
    case 'charge': return !config.hold ? 'there is no gate to charge' : !lessThan(cue.at, 1) && 'no share between 0 and 1'
    case 'core': return !lessThan(cue.below, 1) && 'no share between 0 and 1'
    case 'front': return (cue.beyond === undefined) === (cue.behind === undefined) ? 'either beyond or behind' : !lessThan(cue.beyond ?? cue.behind, 1) && 'no share between 0 and 1'
    case 'scan': return closed('radar') ? 'nobody can build a radar' : !!cue.foe && absent(cue.foe, 1)
    case 'came': return absent(cue.unit, cue.side)
    case 'fell': return cue.unit && absent(cue.unit, cue.side) || !!cue.by && absent(cue.by, 1 - cue.side as Side)
    case 'changed': return closed('crews') && 'camps cannot change over'
    case 'built': return !!cue.id && (works(cue.id, cue.side ?? 0) || closed(buildById.get(cue.id)!.role) && `${cue.id} cannot be built`)
    case 'raised': return cue.level !== undefined && !(cue.level > 1 && cue.level <= (cue.id === 'core' ? 6 : 4)) ? `there is no level ${cue.level}` : !!cue.id && cue.id !== 'core' && works(cue.id, cue.side ?? 0)
    case 'razed': return cue.id === 'core' ? 'it is over by then' : !!cue.id && !names(n, cue.id) && works(cue.id, cue.side)
    case 'learned': {
      const { id, side = 0 } = cue
      if (!id) return false
      const home = raceOf(side).builds.find(def => def.research?.includes(id) || drillsAt(def).includes(id))
      return !researchById.has(id) ? `there is no research “${id}”` : !home ? `${id} belongs to the other people` : works(home.id, side) || id.startsWith('drill-') && closed('drill') && 'nobody can drill'
    }
    case 'skill': {
      const { unit, side, rank = 0 } = cue, { skill } = unitById.get(unit) ?? {}
      return absent(unit, side) || (!skill?.cool?.slice(rank).some(v => v > 0) && skill?.kind !== 'cloak' ? `nobody sees when ${unit} uses its skill` : rank > drilled(side, unit) && closed('drill') && 'nobody can drill')
    }
    case 'cast': { const def = cue.id === undefined ? raceOf(cue.side).tactics.find(o => !closed(o.effect)) : tacticById.get(cue.id); return !def ? `there is no tactic “${cue.id ?? 'at all'}”` : !raceOf(cue.side).tactics.includes(def) ? `${def.id} belongs to the other people` : closed(def.effect) && `${def.id} is closed` }
    case 'captured': case 'repelled': case 'lost': return cue.site ? !places.has(cue.site) && `there is no ${cue.site} on this map` : !places.size && 'there are no places on this map'
    case 'gift': return !['volley', 'clutch'].includes(raceOf(cue.side).gift.kind) && 'nobody sees the gift of this people'
    case 'sky': return cue.id !== config.sky ? `the sky is “${config.sky ?? 'quiet'}”` : !skyById.get(config.sky)!.beat && 'this sky never does anything'
    case 'task': return n <= LEVEL_COUNT ? 'only missions report something' : !names(n, cue.id) && `the mission never reports “${cue.id}”`
    default: {
      const [skills, other] = DOERS[cue.on] ?? [], doer = other ? 1 - cue.side as Side : cue.side
      return !!skills && n <= LEVEL_COUNT && ![...here[doer]].some(id => { const { skill } = unitById.get(id)!; return skills.includes(skill.kind) && (skill.kind !== 'bulwark' || !!skill.chance) }) && `nobody on side ${doer} can do that`
    }
  }
}
test('nobody remarks on something that cannot happen in that battle', () => {
  const faults: string[] = []
  for (const script of played) {
    const { n, calls, won } = script, { config } = taskOf(n), places = new Set<string>(sketch(config.map, config.layout ?? 0).spots.map(spot => spot.kind)), here = [troops(config, 0, places), troops(config, 1, places)] as const, fault = (text: string) => faults.push(`${n}: ${text}`)
    const wrong = (cue: Cue) => { const times = (cue as { n?: number }).n; return times !== undefined && !(Number.isInteger(times) && times > 0) ? 'it is counted from 1 on' : flaw(n, cue, config, places, here as [Set<string>, Set<string>]) }
    for (const { id, when } of calls) { const why = wrong(when); if (why) fault(`call ${id} ${JSON.stringify(when)}: ${why}`) }
    // The conditions of an answer read the same facts from the books, where only the heavy ones are named when they fall.
    won.forEach(({ mark }, k) => {
      if (!mark) return
      const { k: kind, side = 0, id } = mark, light = kind === 'fell' && !!id && !(unitById.get(id)?.giant || (unitById.get(id)?.power ?? 0) >= 12) && 'too light to be in the books'
      const why = light || (kind === 'over' ? id === 'hold' ? !config.hold && 'there is no gate to charge' : !['core', 'burnt', 'task'].includes(id ?? 'core') && `it never ends by “${id}”`
        : kind === 'fell' ? wrong({ on: 'fell', side, unit: id }) : kind === 'captured' || kind === 'repelled' ? wrong({ on: kind, side, site: id as never }) : kind === 'cast' || kind === 'learned' || kind === 'built' || kind === 'raised' || kind === 'razed' ? wrong({ on: kind, side, id }) : kind === 'task' ? wrong({ on: 'task', id: id! }) : false)
      if (why) fault(`answer ${k + 1} ${JSON.stringify(mark)}: ${why}`)
    })
    for (const [where, { look }] of spoken(script)) if (typeof look === 'object') {
      if ('site' in look) { if (!places.has(look.site)) fault(`${where}: there is no ${look.site} to look at`) } else if (!names(n, look.spot) && !names(n, look.spot.replace(/\d+$/, ''))) fault(`${where}: there is no spot “${look.spot}” to look at`)
    }
  }
  none(faults, 'Impossible')
})

// ---- the long scenes ---------------------------------------------------------------------------------------
/** What can be lit, how near to it somebody has to reach, and what can go dark by itself: a window does so with whatever shines outside. */
const BURNS = ['lamp', 'lampstand', 'lantern', 'candle', 'stove', 'gate'], REACH = 1.5, FADES = [...BURNS, 'window', 'console']
/** Ships wait outside the gate, and a mountain is so large that its middle may lie beyond the edge while its face is in the picture. */
const LARGE = ['ship', 'shuttle', 'laoshan']
test('whoever acts in a scene is there, and everything happens within the place', () => {
  const faults: string[] = [], inside = ([x, y]: readonly [number, number], figure = '') => { const more = LARGE.includes(figure) ? 2 : 0; return Math.abs(x) <= 12 + more && Math.abs(y) <= 8 + more }, angle = (turn: number | undefined) => turn === undefined || turn >= 0 && turn <= 360
  for (const { id: scene, actors, shots } of scenes) {
    const cast = new Map(actors.map(actor => [actor.id, actor])), here = new Set(actors.filter(actor => !actor.off).map(actor => actor.id)), seen = new Set(here)
    if (cast.size !== actors.length) faults.push(`${scene}: two actors with the same name`)
    for (const { id, figure, at, turn } of actors) {
      if (!(figure in VOICES) && !PROPS.includes(figure as never) && !unitById.has(figure) || figure === 'narrator' || figure === 'tape' && !PROPS.includes('tape')) faults.push(`${scene}, ${id}: nobody knows what “${figure}” looks like`)
      if (!inside(at, figure) || !angle(turn)) faults.push(`${scene}, ${id}: stands outside, or looks the wrong way`)
    }
    shots.forEach(({ at, far, up, from, light, acts = [], lines, seconds }, k) => {
      const fault = (text: string) => faults.push(`${scene}, shot ${k + 1}: ${text}`)
      if (!inside(at) || far < 1 || far > 30 || up <= 0 || up > 20 || !angle(from) || light !== undefined && (light < 0 || light > 1)) fault('the camera has lost its way')
      if (!lines.length && !((seconds ?? 0) >= 1 && seconds! <= 6)) fault('a silent picture lasts one to six seconds')
      for (const { who, does, to, turn } of acts) {
        const actor = cast.get(who)
        if (!actor) { fault(`there is no “${who}”`); continue }
        if (does === 'enter') { here.add(who); seen.add(who) } else if (!here.has(who)) fault(`${who} does “${does}” before coming in`)
        if (does === 'leave') here.delete(who)
        if (to && !inside(to, actor.figure) || !angle(turn)) fault(`${who} goes astray`)
        if (does === 'walk' && !to) fault(`${who} walks nowhere`)
        if (does === 'turn' && turn === undefined) fault(`${who} turns nowhere`)
        if (does === 'dim' && !FADES.includes(actor.figure)) fault(`${who} is no lamp and cannot go out`)
        if (does === 'light' && !BURNS.includes(actor.figure) && !(to && actors.some(o => BURNS.includes(o.figure) && Math.hypot(o.at[0] - to[0], o.at[1] - to[1]) <= REACH))) fault(`${who} has no lamp to light`)
      }
    })
    for (const { id } of actors) if (!seen.has(id)) faults.push(`${scene}: ${id} never comes in`)
  }
  none(faults, 'Scenes')
})
test('a long scene takes between forty seconds and a hundred, in both languages', () => none(scenes.flatMap(scene => (['zh', 'en'] as const).map(locale => [scene.id, locale, courseOf(scene, locale).seconds] as const)).filter(([, , seconds]) => seconds < 40 || seconds > 100).map(([id, locale, seconds]) => `${id} in ${locale}: ${seconds.toFixed(1)} s`), 'Too short or too long'))
