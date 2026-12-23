// The Tower of Years. Every course keeps the season it was laid in and one thing that happened in the town around that
// time. Four courses make a floor, and there is no last one.
import { cheer, DAY, seasonOf, tell, type Course, type Entry, type Folk, type Glen } from './core'
import { FLOOR } from './works'

/** The season of every course as one digit each, the lowest first. */
export const seasonsOf = (g: Pick<Glen, 'tower'>) => g.tower.map(c => c.s).join('')
export type Storey = { n: number; /** All four seasons are in it. */ year: boolean }
/** Floors that are finished, the lowest first. */
export const storeys = (g: Pick<Glen, 'tower'>): Storey[] => Array.from({ length: Math.floor(g.tower.length / FLOOR) }, (_, i) => ({ n: i + 1, year: new Set(g.tower.slice(i * FLOOR, (i + 1) * FLOOR).map(c => c.s)).size > 3 }))
/** Light the lamps of the galleries send over every morning: a floor with a whole year in it shines for three. */
export const towerLight = (g: Pick<Glen, 'tower'>) => storeys(g).reduce((sum, f) => sum + (f.year ? 3 : 1), 0)

// ---- Carving ---------------------------------------------------------------------------------------------------------
/** What people would want to remember, and how much. Whatever is not listed here is news for a day. */
const WORTH: Readonly<Record<string, number>> = {
  wed: 9, child: 9, love: 8, leave: 8, leave2: 8, rank3: 8, signOf: 8, dear: 5, moveout: 6, grown: 6, rank2: 6, hallFound: 6, sign: 6, older: 4, peace: 5, arrive: 4, arrive2: 4, kin: 5, friend: 3, hallWoken: 4, shrine: 4, banquet: 5, fest0: 5, fest1: 5, fest2: 5, fest3: 5, year: 3, ring: 2, hungry: 3, healed: 2, rainbow: 2, petals: 2, boat: 1, grew: 9, grewTree: 9, grewUp: 7, omens: 10,
  // Only the page of a person has these.
  saw: 5, word: 2, steps: 2, school: 3, count: 2, tooth: 2, helper: 2, taller: 2, trade: 4, mentor: 5, anniversary: 3, elder: 3,
}
export function worth(e: Pick<Entry, 'key'> & { big?: boolean }): number {
  const [kind, id, part] = e.key.split(':')
  switch (kind) {
    // The tree has a new shape, an omen has come or grown, a house has something new.
    case 'life': return WORTH[id] ?? (/^form\d$/.test(id) ? 10 : /^o[a-z]+\d$/.test(id) ? 9 : /^x[a-z]+$/.test(id) ? 2 : 0)
    case 'story': case 'dream': return part === 'end' ? 10 : part === 'say' ? 0 : 3
    case 'stage': return 10
    case 'guest': return part && part !== 'back' ? 5 : 0
    case 'letter': return 4
    case 'make': return 3
    case 'wish': return e.big ? 4 : 2
    case 'solo': case 'pair': return 1
  }
  return 0
}
const noteOf = (e: Entry): Course['note'] => ({ t: e.t, key: e.key, who: e.who, ...e.more ? { more: e.more } : {} }), sameNote = (a: Course['note'], b: Pick<Entry, 't' | 'key'>) => a.t === b.t && a.key === b.key
/** Nobody has said yet what goes on the newest course. */
export const uncarved = (g: Glen) => g.tower.length > (g.told.carved ?? 0)
/** What could go on the newest course: the three most memorable things since the one before, and one of the small ones. */
export function carvings(g: Glen): Entry[] {
  const n = g.tower.length, last = g.tower[n - 1]; if (!last) return []
  // Whatever the courses just below are about has to be more special to come up again, so the tower tells of many things.
  const from = Math.min(g.tower[n - 2]?.t ?? last.t, last.t - DAY * 4), kindOf = (e: Pick<Entry, 'key'>) => { const [a, b] = e.key.split(':'); return a === 'life' ? a + b : a }, value = (e: Entry) => worth(e) - 4 * g.tower.slice(-5, -1).filter(c => kindOf(c.note) === kindOf(e)).length
  const list = g.log.filter(e => e.t > from && e.t <= last.t && worth(e) > 0 && !g.tower.some((c, i) => i < n - 1 && sameNote(c.note, e))), out: Entry[] = []
  for (const e of [...list].sort((a, b) => value(b) - value(a) || b.t - a.t)) if (out.length < 3 && worth(e) > 1 && !out.some(o => kindOf(o) === kindOf(e))) out.push(e)
  const small = [...list].reverse().filter(e => worth(e) === 1); return [...out, ...small.slice(0, 4 - out.length)]
}
/** The chisel has stopped: whoever is named on the course will find out. */
function finish(g: Glen) {
  const n = g.told.carved = g.tower.length, { s, note } = g.tower[n - 1], who = note.who.map(name => g.folk.find(f => f.name === name)).filter((f): f is Folk => !!f), more = `course:${n}:${s}`
  for (const f of who) cheer(f, 10)
  if (who.length) tell(g, 'life:carve', who.slice(0, 1), 'life', { more, mark: true }); else tell(g, 'life:carveTown', [], 'town', { more })
  // Everybody else on the same line has it in their own story as well.
  for (const f of who.slice(1)) tell(g, 'life:carve', [f], 'life', { more, mark: true, quiet: true })
  g.events.push({ type: 'carve', n })
}
export function carve(g: Glen, id: number): boolean {
  const e = uncarved(g) ? carvings(g).find(q => q.id === id) : undefined; if (!e) return false
  g.tower[g.tower.length - 1].note = noteOf(e); finish(g); return true
}
/** If nobody chooses, the town carves what most people are still talking about. */
export const carveAnyway = (g: Glen) => { if (uncarved(g) && g.t - g.tower[g.tower.length - 1].t > DAY) finish(g) }

// ---- Laying a course -------------------------------------------------------------------------------------------------
export function layCourse(g: Glen) {
  if (uncarved(g)) finish(g)
  const s = seasonOf(g); g.tower.push({ t: g.t, s, note: { t: g.t, key: 'life:quietdays', who: [] } }); const n = g.tiers.tower = g.tower.length, best = carvings(g)[0]; if (best) g.tower[n - 1].note = noteOf(best)
  if (n > 1) tell(g, 'life:tower', [], 'town', { big: true, more: `course:${n}:${s}` })
  if (n % FLOOR === 0) { const f = storeys(g)[n / FLOOR - 1]; for (const q of g.folk) cheer(q, f.year ? 8 : 5); tell(g, f.year ? 'life:floorYear' : 'life:floor', [], 'town', { big: true, more: 'num:' + f.n }) }
}
