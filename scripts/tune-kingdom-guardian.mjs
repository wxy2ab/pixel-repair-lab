// Sets the horde of every level of Kingdom Guardian from the eleventh on: FORCE and ROOM in levels.ts.
//
// A battle that is won with a whole core bores, so what counts here is how much core a level costs. The core cannot fall while
// it is measured, and the loss is what it takes in all, in whole cores: that grows evenly with the size of the horde, while won
// or lost turns on a few per cent. The easy levels are measured with the novice, who gives a command now and then, everything
// after them with the tactician, who gives as many as a practised hand can. Both of them use formations, because the game is
// about formations: whoever only builds is meant to be in trouble from the first level after the lessons on. One battle says
// little, because other tastes in buildings or other dice may cost twice as much: every round adds three of them to all the
// earlier ones, and a line through the lot, as steep for all levels of a tier, tells the size that should cost the right amount.
// A bigger horde pays less a head, so the gold of a level stays the same.
// More runners than the roads can carry wait at the gates. That drags a battle out and scares nobody, so when a level lasts well
// beyond what it promises, its ROOM for heads shrinks, and the rest of its force makes every runner stronger instead. As long as
// there is room, more heads are better: a crowd that a good formation cuts to pieces is what the game is about, and a grunt who
// beats three soldiers is not.
//
// Last of all the core can fall again. The judge of a level must win it with one of three tastes, or the horde shrinks until he
// does. After that nothing is changed any more: strangers with tastes the tuning never saw take the levels, and so do those who
// leave out what the game is about: the plain player, who builds and charges, and two with one idea each, nothing but camps and
// nothing but towers.
//
//   node --import tsx scripts/tune-kingdom-guardian.mjs [rounds] [levels, such as 11-50 or 22 31-35]     0 rounds only reports
//   node --import tsx scripts/tune-kingdom-guardian.mjs check [levels]     changes nothing, only the players at the end
//   node --import tsx scripts/tune-kingdom-guardian.mjs auto [levels]     changes nothing, and shows how the player's stand-in does beside the others
//   node --import tsx scripts/tune-kingdom-guardian.mjs free [fields, such as f1-10 or f3 f7]     changes nothing, and shows in which wave of the free mode the core falls
//
// JOBS is the number of battles at a time, and SAMPLES a file in which the losses are kept, so that a later run can go on with them.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { battle, crew, spread } from './kingdom-guardian-players.mjs'
import { FIELDS, FORCE, headcount, lasts, PER_TIER, ROOM } from '../src/web/minigames/kingdom-guardian/levels.ts'

/** Whole cores a level costs, at the first and at the last one of each tier. */
const LOSS = [null, [.05, .22], [.22, .42], [.42, .68], [.6, .92]]
const TASTES = [0, 1, 2], STRANGERS = [3, 4, 5]
/** Losses are compared as logarithms, and what is lost by chance on a level that costs nothing must not count for much. */
const soft = loss => Math.log(loss + .05)
/** How small and how big a horde may get. */
const MIN = .5, MOST = 14
/** How long a battle of so many promised minutes may last. The last wave still has the whole road before it, which counts most in the short levels. Nobody needs more bodies in the field than this. */
const roomy = due => Math.max(due * 1.02, due + 1.8), endless = due => Math.max(due * 1.1, due + 3), CROWDED = 1500

const [first = '4', ...rest] = process.argv.slice(2), mode = ['check', 'auto', 'free'].includes(first) ? first : '', rounds = mode ? 0 : Number(first)
if (!Number.isInteger(rounds)) throw new Error('First the number of rounds, or check, auto or free, and then the levels.')
const levels = spread(rest.length ? rest : [mode === 'free' ? `f1-${FIELDS.length}` : mode === 'auto' ? '1-50' : '11-50'])
const { play, dismiss } = crew()
const pct = v => `${Math.round(v * 100)}%`, end = r => (r.won ? pct(r.core) : `lost at ${r.wave}`), list = (rs, f) => rs.map(f).join(' / ')
const name = id => `${id[0] === 'f' ? 'field' : 'level'} ${id} ${battle(id).title.en}`

/** Which row of LOSS a level belongs to, and where in it: 0 for the first of its kind, 1 for the last. */
const row = id => Math.floor((Number(id) - 1) / PER_TIER), at = id => ((Number(id) - 1) % PER_TIER) / (PER_TIER - 1)
const wants = id => { const [a, z] = LOSS[row(id)]; return a + (z - a) * at(id) }
const judge = id => (row(id) > 1 ? 'tactician' : 'novice')
const table = [...FORCE], space = [...ROOM], slot = id => Number(id) - PER_TIER - 1
const force = id => table[slot(id)], room = id => space[slot(id)], heads = id => Math.min(force(id), room(id))
const set = (id, to, t = table) => { t[slot(id)] = Math.round(Math.min(MOST, Math.max(MIN, to)) * 100) / 100 }
function write() {
  const file = new URL('../src/web/minigames/kingdom-guardian/levels.ts', import.meta.url)
  for (const [word, t] of [['FORCE', table], ['ROOM', space]]) {
    const rows = []
    for (let i = 0; i < t.length; i += PER_TIER) rows.push('  ' + t.slice(i, i + PER_TIER).join(', ') + ',')
    writeFileSync(file, readFileSync(file, 'utf8').replace(new RegExp(`(export const ${word} = \\[\\n)[^\\]]*(\\])`), `$1${rows.join('\n')}\n$2`))
  }
}

if (mode === 'auto') {
  const all = ['plain', 'novice', 'tactician', 'stand-in', 'build', 'hero'].map(who => ({ who, won: 0, kept: 0, battles: 0 }))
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
  const all = ['stand-in', 'tactician', 'novice', 'plain', 'careless', 'camps', 'towers'].map(who => ({ who, falls: [] }))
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
  const tuned = levels.filter(id => Number(id) > PER_TIER)
  const mean = (xs, w = xs.map(() => 1)) => xs.reduce((s, x, i) => s + x * w[i], 0) / w.reduce((s, v) => s + v, 0)
  /** How much steeper than the size of the horde the loss grows, from all levels of a kind. A few battles do not say much more than what is known from hundreds. */
  const slope = g => {
    let xy = .6, xx = .15
    for (const id of Object.keys(book)) if (row(id) === g) { const x = book[id].map(s => Math.log(s.force)), y = book[id].map(s => soft(s.loss)), mx = mean(x), my = mean(y); x.forEach((v, i) => { xy += (v - mx) * (y[i] - my); xx += (v - mx) ** 2 }) }
    return Math.min(8, Math.max(2, xy / xx))
  }
  for (let round = 0; round < Math.max(1, rounds) && !mode; round++) {
    await Promise.all(tuned.map(async id => {
      const now = force(id), held = heads(id), dice = Math.floor((book[id]?.length ?? 0) / TASTES.length)
      const rs = await Promise.all(TASTES.map(taste => play({ id, who: judge(id), taste, times: now, room: room(id), lasting: true, dice })))
      const level = battle(id, now, room(id)), due = lasts(level) / 60, minutes = mean(rs.map(r => r.seconds)) / 60
      ;(book[id] ??= []).push(...rs.map(r => ({ force: now, heads: held, loss: Math.round(r.loss * 1000) / 1000 })))
      if (rounds && minutes > endless(due)) set(id, held * Math.max(.72, (roomy(due) + .3) / minutes), space)
      else if (rounds && minutes < roomy(due) && held < now && Math.max(...rs.map(r => r.most)) < CROWDED) set(id, held * 1.1, space)
      console.log(`${round} ${name(id)} ×${now}${held < now ? ` with heads ×${held}` : ''}: costs ${list(rs, r => r.loss.toFixed(2))} cores, wants ${wants(id).toFixed(2)} | ${minutes.toFixed(1)} of ${due.toFixed(1)} min, ${headcount(level)} foes, at most ${Math.max(...rs.map(r => r.most))} in the field, up to ${mean(rs.map(r => r.odds)).toFixed(1)} to one, near the core in ${pct(mean(rs.map(r => r.near)))} of the time, ${pct(rs[0].share)} stopped by troops`)
    }))
    if (SAMPLES) writeFileSync(SAMPLES, JSON.stringify(book))
    if (!rounds) break
    const steep = Object.fromEntries([...new Set(tuned.map(row))].map(g => [g, slope(g)]))
    console.log('Steepness', Object.entries(steep).map(([g, s]) => `${g}: ${s.toFixed(1)}`).join(', '))
    for (const id of tuned) {
      const now = Math.log(force(id)), x = book[id].map(s => Math.log(s.force)), y = book[id].map(s => soft(s.loss))
      // What was measured with another horde says less about this one, and so does what was measured long ago: the game may have changed since.
      const w = x.map((v, i) => .75 ** Math.floor((x.length - 1 - i) / TASTES.length) / (1 + ((v - now) / .25) ** 2 + (Math.log(book[id][i].heads / heads(id)) / .2) ** 2))
      const to = mean(x, w) + (soft(wants(id)) - mean(y, w)) / steep[row(id)]
      set(id, Math.exp(now + Math.max(-.4, Math.min(.4, to - now))))
    }
    write()
  }
  // From here on the core can fall.
  const tally = {}, note = (id, who, rs) => { const t = (tally[`${who}, tier ${row(id) + 1}`] ??= [0, 0]); t[0] += rs.filter(r => r.won).length; t[1] += rs.length; return `${who} ${list(rs, end)}` }
  await Promise.all(levels.map(async id => {
    const hard = tuned.includes(id), take = (who, tastes) => Promise.all(tastes.map(taste => play({ id, who, taste, times: hard ? force(id) : undefined, room: hard ? room(id) : undefined })))
    let rs = await take(judge(id), TASTES), shrunk = ''
    for (let k = 0; k < 4 && rounds && hard && !rs.some(r => r.won); k++) { set(id, force(id) * .94); write(); shrunk = `, down to ×${force(id)}`; rs = await take(judge(id), TASTES) }
    const rows = [note(id, judge(id), rs), note(id, 'strangers', await take(judge(id), STRANGERS))]
    for (const who of ['plain', 'camps', 'towers']) rows.push(note(id, who, await take(who, [0, 1])))
    if (row(id) < 2) rows.push(note(id, 'careless', await take('careless', [0])))
    console.log(`${name(id)}${shrunk}: ${rows.join(' | ')}`)
  }))
  for (const [who, [won, of]] of Object.entries(tally).sort()) console.log(`${who}: won ${won} of ${of}`)
}
dismiss()
