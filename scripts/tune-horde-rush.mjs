// Sets the horde of every Horde Rush level: FORCE and ROOM in levels.ts for the campaign from the eleventh level on, and
// STRENGTH and ROOM in games/horde-rush/campaign.ts for the story.
//
// A battle that is won with a whole core bores, so what counts here is how much core a level costs. The core cannot fall while
// it is measured, and the loss is what it takes in all, in whole cores: that grows evenly with the size of the horde, while won
// or lost turns on a few per cent. The easy levels and the first chapter are measured with the plain player, everything after
// them with the tactician, who knows the tactics and gives commands about as often as a person can. So the later levels ask for
// more than towers and camps in turn. One battle says little, because other tastes in buildings may cost twice as much: every
// round adds three of them to all the earlier ones, and a line through the lot, as steep for all levels of a tier, tells the
// size that should cost the right amount. A bigger horde pays less a head, so the gold of a level stays the same.
// More runners than the roads can carry wait at the gates. That drags a battle out and scares nobody, so when a level lasts more
// than a tenth longer than it promises, its ROOM for heads shrinks, and the rest of its force makes every runner stronger instead.
//
// Last of all the core can fall again. The tactician must win every level with one of three tastes, or the horde shrinks until
// somebody does. After that nothing is changed any more: strangers with tastes the tuning never saw take the levels, and so do
// two players with one idea each, nothing but camps and nothing but towers, who should not get far beyond the easy ones.
//
//   node --import tsx scripts/tune-horde-rush.mjs [rounds] [levels, such as 11-50 s1-50 or 22 s30]     0 rounds only reports. Levels with an s are missions of the story
//   node --import tsx scripts/tune-horde-rush.mjs check [levels]     changes nothing, only the players at the end
//   node --import tsx scripts/tune-horde-rush.mjs auto [levels]     changes nothing, and shows how the player's stand-in does beside the plain player
//   node --import tsx scripts/tune-horde-rush.mjs free [fields, such as f1-10 or f3 f7]     changes nothing, and shows in which wave of the free mode the core falls
//
// JOBS is the number of battles at a time, and SAMPLES a file in which the losses are kept, so that a later run can go on with them.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { battle, crew, spread } from './horde-rush-players.mjs'
import { mission, ROOM as PLACES, STRENGTH } from '../games/horde-rush/campaign.ts'
import { FIELDS, FORCE, headcount, lasts, PER_TIER, ROOM } from '../src/web/minigames/horde-rush/levels.ts'

/** Whole cores a level costs, at the first and at the last one of each tier and of each chapter. */
const LOSS = { '': [null, [.05, .25], [.25, .45], [.45, .7], [.6, .95]], s: [[.02, .1], [.15, .3], [.25, .4], [.35, .55], [.5, .8]] }
const TASTES = [0, 1, 2], STRANGERS = [3, 4, 5]
/** Losses are compared as logarithms, and what is lost by chance on a level that costs nothing must not count for much. */
const soft = loss => Math.log(loss + .05)
/** How small and how big a horde may get. The first tier and the first chapter stay gentle, even where the plain player loses nothing at all. */
const MIN = .5, MOST = { plain: 4, tactician: 8 }

const [first = '4', ...rest] = process.argv.slice(2), mode = ['check', 'auto', 'free'].includes(first) ? first : '', rounds = mode ? 0 : Number(first)
if (!Number.isInteger(rounds)) throw new Error('First the number of rounds, or check, auto or free, and then the levels.')
const levels = spread(rest.length ? rest : [mode === 'free' ? `f1-${FIELDS.length}` : mode === 'auto' ? '1-50' : '11-50', ...(mode === 'free' || mode === 'auto' ? [] : ['s1-50'])])
const { play, dismiss } = crew()
const pct = v => `${Math.round(v * 100)}%`, end = r => (r.won ? pct(r.core) : `lost at ${r.wave}`), list = (rs, f) => rs.map(f).join(' / ')
const name = id => `${id[0] === 's' ? 'mission' : id[0] === 'f' ? 'field' : 'level'} ${id} ${battle(id).title.en}`

/** Which row of LOSS a level belongs to, and where in it: 0 for the first of its kind, 1 for the last. */
function place(id) {
  const n = Number(id.replace('s', ''))
  if (id[0] !== 's') return { row: Math.floor((n - 1) / PER_TIER), at: ((n - 1) % PER_TIER) / (PER_TIER - 1) }
  return { row: mission(n).chapter - 1, at: n <= 30 ? ((n - 1) % 6) / 5 : ((n - 31) % 4) / 3 }
}
const wants = id => { const { row, at } = place(id), [a, z] = LOSS[id[0] === 's' ? 's' : ''][row]; return a + (z - a) * at }
const judge = id => (place(id).row > (id[0] === 's' ? 0 : 1) ? 'tactician' : 'plain')
const table = { '': [...FORCE], s: [...STRENGTH] }, space = { '': [...ROOM], s: [...PLACES] }
const slot = (id, from = table) => (id[0] === 's' ? [from.s, Number(id.slice(1)) - 1] : [from[''], Number(id) - PER_TIER - 1])
const read = (id, from) => { const [t, k] = slot(id, from); return t[k] }
const force = id => read(id), room = id => read(id, space), heads = id => Math.min(force(id), room(id))
const set = (id, to, from) => { const [t, k] = slot(id, from); t[k] = Math.round(Math.min(MOST[judge(id)], Math.max(MIN, to)) * 100) / 100 }
/** How many times the size the level has at the moment. The story counts in multiples of what stands in the file. */
const times = id => (id[0] === 's' ? force(id) / STRENGTH[Number(id.slice(1)) - 1] : force(id))
function write() {
  const put = (path, word, t) => { const file = new URL(path, import.meta.url), rows = []; for (let i = 0; i < t.length; i += PER_TIER) rows.push('  ' + t.slice(i, i + PER_TIER).join(', ') + ','); writeFileSync(file, readFileSync(file, 'utf8').replace(new RegExp(`(export const ${word} = \\[\\n)[^\\]]*(\\])`), `$1${rows.join('\n')}\n$2`)) }
  for (const [word, from] of [['FORCE', table], ['ROOM', space]]) {
    put('../src/web/minigames/horde-rush/levels.ts', word, from[''])
    put('../games/horde-rush/campaign.ts', word === 'FORCE' ? 'STRENGTH' : word, from.s)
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
  const tuned = levels.filter(id => id[0] === 's' || Number(id) > PER_TIER), group = id => (id[0] === 's' ? 's' : '') + place(id).row
  const mean = (xs, w = xs.map(() => 1)) => xs.reduce((s, x, i) => s + x * w[i], 0) / w.reduce((s, v) => s + v, 0)
  /** How much steeper than the size of the horde the loss grows, from all levels of a kind. A few battles do not say much more than what is known from hundreds. */
  const slope = g => {
    let xy = .6, xx = .15
    for (const id of Object.keys(book)) if (group(id) === g) { const x = book[id].map(s => Math.log(s.force)), y = book[id].map(s => soft(s.loss)), mx = mean(x), my = mean(y); x.forEach((v, i) => { xy += (v - mx) * (y[i] - my); xx += (v - mx) ** 2 }) }
    return Math.min(8, Math.max(2, xy / xx))
  }
  for (let round = 0; round < Math.max(1, rounds) && !mode; round++) {
    await Promise.all(tuned.map(async id => {
      const at = force(id), held = heads(id), rs = await Promise.all(TASTES.map(taste => play({ id, who: judge(id), taste, times: times(id), room: room(id), lasting: true })))
      const level = battle(id, times(id), room(id)), due = lasts(level) / 60, minutes = mean(rs.map(r => r.seconds)) / 60
      ;(book[id] ??= []).push(...rs.map(r => ({ force: at, heads: held, loss: Math.round(r.loss * 1000) / 1000 })))
      if (rounds && minutes > due * 1.1) set(id, held * Math.max(.72, due * 1.04 / minutes), space)
      else if (rounds && minutes < due * 1.02 && held < at) set(id, held * 1.06, space)
      console.log(`${round} ${name(id)} ×${at}${held < at ? ` with heads ×${held}` : ''}: costs ${list(rs, r => r.loss.toFixed(2))} cores, wants ${wants(id).toFixed(2)} | ${minutes.toFixed(1)} of ${due.toFixed(1)} min, ${headcount(level)} foes, at most ${Math.max(...rs.map(r => r.most))} in the field, near the core in ${pct(mean(rs.map(r => r.near)))} of the time, ${pct(rs[0].share)} stopped by troops`)
    }))
    if (SAMPLES) writeFileSync(SAMPLES, JSON.stringify(book))
    if (!rounds) break
    const steep = Object.fromEntries([...new Set(tuned.map(group))].map(g => [g, slope(g)]))
    console.log('Steepness', Object.entries(steep).map(([g, s]) => `${g}: ${s.toFixed(1)}`).join(', '))
    for (const id of tuned) {
      const at = Math.log(force(id)), x = book[id].map(s => Math.log(s.force)), y = book[id].map(s => soft(s.loss))
      // What was measured with another horde says less about this one, and so does what was measured long ago: the game may have changed since.
      const w = x.map((v, i) => .75 ** Math.floor((x.length - 1 - i) / TASTES.length) / (1 + ((v - at) / .25) ** 2 + (Math.log(book[id][i].heads / heads(id)) / .2) ** 2))
      const to = mean(x, w) + (soft(wants(id)) - mean(y, w)) / steep[group(id)]
      set(id, Math.exp(at + Math.max(-.4, Math.min(.4, to - at))))
    }
    write()
  }
  // From here on the core can fall.
  const tally = {}, note = (id, who, rs) => { const t = (tally[`${who}, ${group(id)}`] ??= [0, 0]); t[0] += rs.filter(r => r.won).length; t[1] += rs.length; return `${who} ${list(rs, end)}` }
  await Promise.all(levels.map(async id => {
    const hard = tuned.includes(id), at = () => (hard ? times(id) : undefined), take = (who, tastes) => Promise.all(tastes.map(taste => play({ id, who, taste, times: at(), room: hard ? room(id) : undefined })))
    let rs = await take(judge(id), TASTES), shrunk = ''
    for (let k = 0; k < 4 && rounds && hard && !rs.some(r => r.won); k++) { set(id, force(id) * .94); write(); shrunk = `, down to ×${force(id)}`; rs = await take(judge(id), TASTES) }
    const rows = [note(id, judge(id), rs), note(id, 'strangers', await take(judge(id), STRANGERS))]
    for (const who of ['camps', 'towers']) rows.push(note(id, who, await take(who, [0, 1])))
    if (id[0] !== 's' && place(id).row < 2) rows.push(note(id, 'careless', await take('careless', [0])))
    console.log(`${name(id)}${shrunk}: ${rows.join(' | ')}`)
  }))
  for (const [who, [won, of]] of Object.entries(tally).sort()) console.log(`${who}: won ${won} of ${of}`)
}
dismiss()
