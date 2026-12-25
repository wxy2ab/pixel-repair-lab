// Sets the horde of every Horde Rush level: FORCE and ROOM in levels.ts for the campaign from the eleventh level on, STRENGTH
// and ROOM in games/horde-rush/campaign.ts for the story, and STRENGTH in games/horde-rush/trials.ts for its trials. HARD and
// EXTREME say how many times as strong it is on the two harder difficulties. All three files have such tables of their own.
//
// A battle that is won with a whole core bores, so what counts here is how much core a level costs. The core cannot fall while
// it is measured, and the loss is what it takes in all, in whole cores: that grows evenly with the size of the horde, while won
// or lost turns on a few per cent. The easy levels and the first chapter are measured with the plain player, everything after
// them with the tactician, who knows the tactics and gives commands about as often as a person can. So the later levels ask for
// more than towers and camps in turn, and the harder difficulties do from the first level on. One battle says little, because
// other tastes in buildings may cost twice as much: every round adds some of them to all the earlier ones, and a line through the
// lot, as steep for all levels of a tier, tells the size that should cost the right amount. A bigger horde pays less a head, so the
// gold of a level stays the same.
// On the harder difficulties chance has an even bigger say, because the last cores go all at once. There the levels of a tier are
// fitted together, with all that is known of them on every difficulty, and each of them only gets a small part of its own.
// More runners than the roads can carry wait at the gates. That drags a battle out and scares nobody, so when a level lasts more
// than a tenth longer than it promises, its ROOM for heads shrinks, and the rest of its force makes every runner stronger instead.
//
// Last of all, in a run of its own with `settle`, the core can fall again. The tactician must win every level with one of three
// tastes, or the horde shrinks until somebody does. After that nothing is changed any more: strangers with tastes the tuning never
// saw take the levels, and so do two players with one idea each, nothing but camps and nothing but towers, who should not get far
// beyond the easy ones.
// On the harder difficulties the stand-in tries as well, which blows the horn and never rests, and one of the two has to win.
// Its other tastes are only asked for where nobody has.
//
//   node --import tsx scripts/tune-horde-rush.mjs [rounds] [levels, such as 11-50 s1-60 or 22 s30]     0 rounds only reports. Levels with an s are missions of the story, s51 to s60 its trials. An h behind them stands for the hard difficulty and an x for the extreme one: 1-50h s1-60x
//   node --import tsx scripts/tune-horde-rush.mjs fit [levels]     plays nothing, only works out the tables again from the losses in SAMPLES
//   node --import tsx scripts/tune-horde-rush.mjs settle [levels]     only the players at the end, and smaller hordes where nobody wins
//   node --import tsx scripts/tune-horde-rush.mjs check [levels]     changes nothing, only the players at the end
//   node --import tsx scripts/tune-horde-rush.mjs auto [levels]     changes nothing, and shows how the player's stand-in does beside the plain player
//   node --import tsx scripts/tune-horde-rush.mjs free [fields, such as f1-10 or f3 f7]     changes nothing, and shows in which wave of the free mode the core falls
//
// JOBS is the number of battles at a time, and SAMPLES a file in which the losses are kept, so that a later run can go on with them.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { battle, crew, spread } from './horde-rush-players.mjs'
import * as story from '../games/horde-rush/campaign.ts'
import * as trials from '../games/horde-rush/trials.ts'
import * as classic from '../src/web/minigames/horde-rush/levels.ts'

const { crowd, FIELDS, forays, headcount, lasts, PER_TIER } = classic
/** Whole cores a level costs, at the first and at the last one of each tier, of each chapter and of the trials, on each of the three difficulties. The ordinary lessons are made by hand. */
const LOSS = [
  { '': [null, [.05, .25], [.25, .45], [.45, .7], [.6, .95]], s: [[.02, .1], [.15, .3], [.25, .4], [.35, .55], [.5, .8]], t: [[.08, .5]] },
  { '': [[.02, .15], [.15, .5], [.55, .8], [.75, 1], [.95, 1.25]], s: [[.05, .25], [.25, .5], [.45, .7], [.65, .9], [.85, 1.15]], t: [[.3, .75]] },
  { '': [[.1, .35], [.4, .8], [.85, 1.1], [1.1, 1.35], [1.35, 1.7]], s: [[.2, .55], [.55, .85], [.85, 1.1], [1.05, 1.35], [1.3, 1.6]], t: [[.65, 1.15]] },
]
const TASTES = [0, 1, 2], STRANGERS = [3, 4, 5]
/** A battle that has cost this many cores is lost whatever comes. Once the defence is overrun the rest of the horde walks in, and how many those are says nothing about the level. */
const ENOUGH = 3
/** Losses are compared as logarithms, and what is lost by chance on a level that costs nothing must not count for much. */
const soft = (loss, chance = .05) => Math.log(Math.min(loss, ENOUGH) + chance)
/** How small and how big a horde may get. The first tier and the first chapter stay gentle, even where the plain player loses nothing at all. */
const MIN = .5, MOST = { plain: 4, tactician: 8 }
/** The second and the third difficulty have at least so many times the horde of the one before, and more raids besides. Where no raids come the horde alone must make the difference. The lessons are so gentle that it takes several times theirs to scare anybody. */
const MORE = [0, 1.02, 1.02], ALONE = [0, 1.1, 1.04], LIMIT = [0, 10, 12]

const [first = '4', ...rest] = process.argv.slice(2), mode = ['fit', 'settle', 'check', 'auto', 'free'].includes(first) ? first : '', rounds = mode ? 0 : Number(first)
if (!Number.isInteger(rounds)) throw new Error('First the number of rounds, or fit, settle, check, auto or free, and then the levels.')
const levels = spread(rest.length ? rest : [mode === 'free' ? `f1-${FIELDS.length}` : mode === 'auto' ? '1-50' : '11-50', ...(mode === 'free' || mode === 'auto' ? [] : ['s1-60'])])
const { play, dismiss } = crew()
const pct = v => `${Math.round(v * 100)}%`, end = r => (r.won ? pct(r.core) : `lost at ${r.wave}`), list = (rs, f) => rs.map(f).join(' / ')
const name = id => `${id[0] === 's' ? 'mission' : id[0] === 'f' ? 'field' : 'level'} ${id} ${battle(id).title.en}`

/** What an id stands for: its number, its difficulty, whether it belongs to the campaign, the story or the trials, which row of LOSS that is, and where in it: 0 for the first of its kind, 1 for the last. */
function place(id) {
  const [, s, digits, mark] = /^(s?)(\d+)([hx]?)$/.exec(id), n = Number(digits), grade = ' hx'.indexOf(mark || ' ')
  if (!s) return { n, grade, mark, kind: '', row: Math.floor((n - 1) / PER_TIER), at: ((n - 1) % PER_TIER) / (PER_TIER - 1) }
  if (n > 50) return { n, grade, mark, kind: 't', row: 0, at: (n - 51) / 9 }
  return { n, grade, mark, kind: 's', row: story.mission(n).chapter - 1, at: n <= 30 ? ((n - 1) % 6) / 5 : ((n - 31) % 4) / 3 }
}
const wants = id => { const { grade, kind, row, at } = place(id), [a, z] = LOSS[grade][kind][row]; return a + (z - a) * at }
const judge = id => { const { grade, kind, row } = place(id); return grade || kind === 't' || row > (kind ? 0 : 1) ? 'tactician' : 'plain' }
/** The tables: where each of them stands, what it said when the players read it, what it says now, and the number of the level it begins with. */
const page = (path, book, word, from = 1) => ({ path, word, from, was: book[word], now: [...book[word]] })
const [LEVELS, STORY, TRIALS] = ['../src/web/minigames/horde-rush/levels.ts', '../games/horde-rush/campaign.ts', '../games/horde-rush/trials.ts']
const pages = {
  '': page(LEVELS, classic, 'FORCE', PER_TIER + 1), s: page(STORY, story, 'STRENGTH'), room: page(LEVELS, classic, 'ROOM', PER_TIER + 1), sroom: page(STORY, story, 'ROOM'),
  t: page(TRIALS, trials, 'STRENGTH', 51), h: page(LEVELS, classic, 'HARD'), sh: page(STORY, story, 'HARD'), th: page(TRIALS, trials, 'HARD', 51), x: page(LEVELS, classic, 'EXTREME'), sx: page(STORY, story, 'EXTREME'), tx: page(TRIALS, trials, 'EXTREME', 51),
}
/** The ordinary lessons are in none of them. */
const slot = (id, room) => { const { n, kind, mark } = place(id), p = pages[kind + (room ? 'room' : mark)]; return p && n >= p.from ? [p.now, n - p.from, p.was] : [[], 0, []] }
const read = (id, room) => { const [now, k] = slot(id, room); return now[k] }
const usual = id => id.replace(/[hx]$/, ''), force = id => read(id)
/** How much of the horde comes as more heads is only looked for on the ordinary difficulty. The harder ones follow from it, just as the levels do it themselves. */
const heads = id => Math.min(force(id), read(id, true) ?? (place(id).kind === 't' ? trials.CROWD : Infinity)), room = id => { const { grade } = place(id); return !grade ? read(id, true) : slot(usual(id))[0].length ? heads(usual(id)) * crowd(force(id)) : undefined }
function set(id, to, room) {
  const [now, k] = slot(id, room), { grade } = place(id), least = grade ? (forays(battle(id)) ? MORE : ALONE)[grade] * (grade > 1 ? force(id.replace(/x$/, 'h')) : 1) : MIN
  now[k] = Math.max(Math.ceil(least * 100 - .01), Math.round(Math.min(grade ? LIMIT[grade] : MOST[judge(id)], to) * 100)) / 100
}
/** The horde to ask a player for. The story and its trials count in multiples of what stands in the file, the campaign does not. */
function times(id) {
  const [now, k, was] = slot(id), { n, grade, kind } = place(id)
  if (!now.length) return
  if (!kind) return grade && n > PER_TIER ? now[k] * force(usual(id)) : now[k]
  return now[k] / was[k] * (grade ? times(usual(id)) ?? 1 : 1)
}
function write() {
  for (const { path, word, now, was } of Object.values(pages)) {
    if (now.every((v, i) => v === was[i])) continue
    const file = new URL(path, import.meta.url), rows = []
    for (let i = 0; i < now.length; i += PER_TIER) rows.push('  ' + now.slice(i, i + PER_TIER).join(', ') + ',')
    writeFileSync(file, readFileSync(file, 'utf8').replace(new RegExp(`(export const ${word} = \\[\\n)[^\\]]*(\\])`), `$1${rows.join('\n')}\n$2`))
  }
}

if (mode === 'auto') {
  const all = ['plain', 'tactician', 'stand-in', 'build', 'hero'].map(who => ({ who, won: 0, kept: 0, battles: 0 }))
  await Promise.all(levels.map(async id => {
    const rows = await Promise.all(all.map(async w => {
      const rs = await Promise.all(TASTES.map(taste => play({ id, who: w.who, taste })))
      for (const r of rs) { w.battles++; w.kept += r.core; if (r.won) w.won++ }
      return `${w.who} ${list(rs, end)}`
    }))
    console.log(`${name(id)}: ${rows.join(' | ')}`)
  }))
  for (const w of all) console.log(`${w.who}: won ${w.won} of ${w.battles}, keeps ${pct(w.kept / w.battles)}`)
} else if (mode === 'free') {
  const all = ['stand-in', 'tactician', 'plain', 'careless', 'camps', 'towers'].map(who => ({ who, falls: [] }))
  await Promise.all(levels.map(async id => {
    const rows = await Promise.all(all.map(async w => {
      const rs = await Promise.all(TASTES.map(taste => play({ id, who: w.who, taste, cap: 6000 })))
      w.falls.push(...rs.map(r => (r.phase === 'lost' ? r.wave : Infinity)))
      return `${w.who} ${list(rs, r => (r.phase === 'lost' ? r.wave : 'never'))}`
    }))
    console.log(`${name(id)}: the core falls in wave: ${rows.join(' | ')}`)
  }))
  for (const { who, falls } of all) { falls.sort((a, c) => a - c); console.log(`${who}: earliest ${falls[0]}, middle ${falls[falls.length >> 1]}, latest ${falls.at(-1)}`) }
} else {
  const { SAMPLES } = process.env, book = SAMPLES && existsSync(SAMPLES) ? JSON.parse(readFileSync(SAMPLES, 'utf8')) : {}
  const tuned = levels.filter(id => LOSS[place(id).grade][place(id).kind]?.[place(id).row]), group = id => { const { kind, row, mark } = place(id); return kind + row + mark }
  /** The ordinary horde that the harder difficulties of a level are multiples of. Where that one is made by hand it never changes. */
  const base = id => force(usual(id)) ?? 1
  const mean = (xs, w = xs.map(() => 1)) => xs.reduce((s, x, i) => s + x * w[i], 0) / w.reduce((s, v) => s + v, 0)
  /** The harder difficulties are twice as many levels again, so a round has two of the tastes for each of them and the next round the other one. */
  const tastes = id => (place(id).grade ? [0, 1].map(i => ((book[id]?.length ?? 0) + i) % TASTES.length) : TASTES)
  /** How much steeper than the size of the horde the loss grows, from all levels of a kind. A few battles do not say much more than what is known from hundreds. */
  const slope = g => {
    let xy = .6, xx = .15
    for (const id of Object.keys(book)) if (group(id) === g) { const x = book[id].map(s => Math.log(s.force)), y = book[id].map(s => soft(s.loss)), mx = mean(x), my = mean(y); x.forEach((v, i) => { xy += (v - mx) * (y[i] - my); xx += (v - mx) ** 2 }) }
    return Math.min(8, Math.max(4, xy / xx))
  }
  /**
   * The size of the horde for the levels of a tier on the harder difficulties. As a logarithm, the loss is what the tier costs on that difficulty,
   * a little more or less for each of its levels, the same on all three, and so many times the logarithm of the multiple. The lessons and the
   * missions of the first chapter have little in common but also little left to chance, so there each level speaks more for itself.
   */
  function graded(tier) {
    const ids = [...new Set(tier.map(usual))], points = [], cost = [0, 0, 0], own = Object.fromEntries(ids.map(id => [id, 0])), rough = loss => soft(loss, .1)
    const { kind, row } = place(tier[0]), [LEVEL, PRIOR, SURE] = [row || kind === 't' ? 4 : .5, 4.5, 2], sum = (list, f) => list.reduce((s, p) => s + p.w * f(p), 0)
    for (const level of ids) ['', 'h', 'x'].forEach((mark, grade) => {
      const all = book[level + mark] ?? []
      all.forEach(({ force: f, heads: h, usual: then = 1, loss }, i) => {
        const x = Math.log(f * (grade ? then : 1) / base(level))
        // What was measured with another horde than that of today says less about it, and so does an ordinary battle, because other players may have fought it.
        const far = grade ? x - Math.log(read(level + mark)) : x, old = grade ? Math.log((h ?? 1) / f) : 0
        if (grade || Math.abs(x) < .25) points.push({ level, grade, x, y: rough(loss), w: (grade ? 1 : .5) * .9 ** Math.floor((all.length - 1 - i) / 2) / (1 + (far / .25) ** 2 + (old / .2) ** 2) })
      })
    })
    let steep = PRIOR
    for (let k = 0; k < 500; k++) {
      for (const id of ids) { const p = points.filter(p => p.level === id); own[id] = sum(p, p => p.y - cost[p.grade] - steep * p.x) / (sum(p, () => 1) + LEVEL) }
      cost.forEach((_, g) => { const p = points.filter(p => p.grade === g); if (p.length) cost[g] = sum(p, p => p.y - own[p.level] - steep * p.x) / sum(p, () => 1) })
      steep = (sum(points, p => p.x * (p.y - cost[p.grade] - own[p.level])) + SURE * PRIOR) / (sum(points, p => p.x ** 2) + SURE)
    }
    // Extreme comes after hard, because it has to be the harder one.
    for (const id of tier.toSorted((a, b) => place(a).grade - place(b).grade)) if (book[id]) set(id, Math.exp((rough(wants(id)) - cost[place(id).grade] - own[usual(id)]) / steep))
    return steep
  }
  for (let round = 0; round < Math.max(1, rounds) && (!mode || mode === 'fit'); round++) {
    if (!mode) await Promise.all(tuned.map(async id => {
      const { grade } = place(id), at = force(id), held = grade ? at : heads(id), rs = await Promise.all(tastes(id).map(taste => play({ id, who: judge(id), taste, times: times(id), room: room(id), lasting: true, enough: grade ? ENOUGH : Infinity })))
      const level = battle(id, times(id), room(id)), due = lasts(level) / 60, minutes = mean(rs.map(r => r.seconds)) / 60
      ;(book[id] ??= []).push(...rs.map(r => ({ force: at, heads: held, ...(grade && { usual: base(id) }), loss: Math.round(r.loss * 1000) / 1000 })))
      if (rounds && !grade && minutes > due * 1.1) set(id, held * Math.max(.72, due * 1.04 / minutes), true)
      else if (rounds && !grade && minutes < due * 1.02 && held < at) set(id, held * 1.06, true)
      if (SAMPLES) writeFileSync(SAMPLES, JSON.stringify(book))
      console.log(`${round} ${name(id)} ×${at}${held < at ? ` with heads ×${held}` : ''}: costs ${list(rs, r => r.loss.toFixed(2))} cores, wants ${wants(id).toFixed(2)} | ${minutes.toFixed(1)} of ${due.toFixed(1)} min, ${headcount(level)} foes, at most ${Math.max(...rs.map(r => r.most))} in the field, near the core in ${pct(mean(rs.map(r => r.near)))} of the time, ${pct(rs[0].share)} stopped by troops`)
    }))
    if (!rounds && !mode) break
    const plain = tuned.filter(id => !place(id).grade && book[id]), tiers = Object.groupBy(tuned.filter(id => place(id).grade), id => place(id).kind + place(id).row)
    const steep = Object.fromEntries([...new Set(plain.map(group))].map(g => [g, slope(g)]))
    for (const id of plain) {
      const at = Math.log(force(id)), x = book[id].map(s => Math.log(s.force)), y = book[id].map(s => soft(s.loss))
      // What was measured with another horde says less about this one, and so does what was measured long ago: the game may have changed since.
      const w = x.map((v, i) => .75 ** Math.floor((x.length - 1 - i) / tastes(id).length) / (1 + ((v - at) / .25) ** 2 + (Math.log((book[id][i].heads ?? 1) / heads(id)) / .2) ** 2))
      // Where a lot is known already there is little left to put right, and who takes big steps only runs after chance.
      const to = mean(x, w) + (soft(wants(id)) - mean(y, w)) / steep[group(id)], leap = x.length > 6 ? .1 : .4
      set(id, Math.exp(at + Math.max(-leap, Math.min(leap, to - at))))
    }
    for (const [g, tier] of Object.entries(tiers)) steep[g + ' harder'] = graded(tier)
    console.log('Steepness', Object.entries(steep).map(([g, s]) => `${g}: ${s.toFixed(1)}`).join(', '))
    write()
  }
  // From here on the core can fall. After the rounds this takes a run of its own, because players who are at work already only know the old tables.
  const tally = {}, note = (id, who, rs) => { const t = (tally[`${who}, ${group(id)}`] ??= [0, 0, 0]); for (const r of rs) { t[0] += r.won; t[1]++; t[2] += r.core } return `${who} ${list(rs, end)}` }
  if (mode !== 'fit' && !rounds) await Promise.all(levels.map(async id => {
    const { grade, kind, row } = place(id), able = tuned.includes(id), take = (who, tastes) => Promise.all(tastes.map(taste => play({ id, who, taste, times: able ? times(id) : undefined, room: able ? room(id) : undefined })))
    const lost = rs => !rs.some(r => r.won), rows = []
    const attempt = async () => { const rs = await take(judge(id), TASTES), others = grade ? await take('stand-in', [0]) : []; if (grade && lost([...rs, ...others])) others.push(...await take('stand-in', [1, 2])); return [rs, others] }
    let shrunk = '', [rs, others] = await attempt()
    for (let k = 0; k < 4 && mode === 'settle' && able && lost([...rs, ...others]); k++) {
      const was = force(id)
      set(id, was * .94)
      if (force(id) === was) break
      write()
      shrunk = `, down to ×${force(id)}`
      ;[rs, others] = await attempt()
    }
    rows.push(note(id, judge(id), rs))
    if (grade) {
      rows.push(note(id, 'stand-in', others))
      if (lost([...rs, ...others])) for (const who of [judge(id), 'stand-in']) rows.push(note(id, who, await take(who, STRANGERS)))
    } else {
      rows.push(note(id, 'strangers', await take(judge(id), STRANGERS)))
      for (const who of ['camps', 'towers']) rows.push(note(id, who, await take(who, [0, 1])))
      if (!kind && row < 2) rows.push(note(id, 'careless', await take('careless', [0])))
    }
    console.log(`${name(id)}${shrunk}: ${rows.join(' | ')}`)
  }))
  for (const [who, [won, of, kept]] of Object.entries(tally).sort()) console.log(`${who}: won ${won} of ${of}, keeps ${pct(kept / of)}`)
}
dismiss()
