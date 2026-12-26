// Looks at every finished battle and hands out medals. Judging is a pure function of the ledger and a report; the rest of this
// file fetches and keeps what it needs.
import { DOCTRINES } from '../../../src/web/minigames/star-claw/commander'
import { getLevel } from '../../../src/web/minigames/star-claw/levels'
import { unitById } from '../../../src/web/minigames/star-claw/content'
import { readSave } from '../../../src/web/minigames/star-claw/save'
import type { Witness } from '../afterwards'
import type { Report } from '../chronicle'
import { under } from '../expedition/run'
import { NO_TIME, part } from '../store'
import type { Order } from '../war'
import { caseOf, DEEDS, SETS, SUMS, type Book, type Ledger, type World } from './deeds'
import { due } from './wardrobe'
import { codexShare } from './sources'

export const blankLedger = (): Ledger => ({ sum: Object.fromEntries(SUMS.map(id => [id, 0])) as Ledger['sum'], seen: Object.fromEntries(SETS.map(id => [id, []])) as unknown as Ledger['seen'], best: {}, led: {}, won: {}, got: [], counted: [] })
const numbers = (raw: unknown): Record<string, number> => raw && typeof raw === 'object' ? Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'number' && Number.isFinite(v))) : {}
const names = (raw: unknown): string[] => Array.isArray(raw) ? [...new Set(raw.filter(o => typeof o === 'string'))] : []
/** Something whole out of whatever was kept. */
export function mend(raw: Partial<Ledger>): Ledger {
  const plain = blankLedger(), seen = (raw.seen ?? {}) as Record<string, unknown>
  return { sum: { ...plain.sum, ...numbers(raw.sum) }, seen: Object.fromEntries(SETS.map(id => [id, names(seen[id])])) as unknown as Ledger['seen'], best: numbers(raw.best), led: numbers(raw.led), won: numbers(raw.won), got: names(raw.got), counted: names(raw.counted) }
}

const COUNTED = 300
/** The formations of an expedition have ways of their own, which are not among those one can choose. */
const styleOf = (order: Order) => order.kind === 'level' ? getLevel(order.n).doctrine.id : order.kind === 'expedition' ? order.doctrine : (DOCTRINES.find(d => d.id === order.rules.doctrine) ?? DOCTRINES[order.seed % DOCTRINES.length]).id
const groundOf = (order: Order) => { const { map, sky } = order.kind === 'free' ? order.rules : order.kind === 'level' ? getLevel(order.n).config : order.config; return { map: map.split(' ')[0], sky: sky && sky !== 'none' ? sky : null } }
/** The ledger after one more battle. */
export function judge(ledger: Ledger, report: Report): Ledger {
  // A battle can be taken up again out of a save and end once more. Then it may still show something new, but it does not add up twice.
  const { counted } = ledger, key = report.battle ?? report.id, victory = key + '!', again = counted.includes(key), first = report.won && !counted.includes(victory)
  const c = caseOf(report), { own, foe } = c, { won, order, moments } = report, out: Ledger = { ...ledger, counted: [...counted, ...again ? [] : [key], ...first ? [victory] : []].slice(-COUNTED), sum: { ...ledger.sum }, seen: { ...ledger.seen }, best: { ...ledger.best }, led: { ...ledger.led } }
  const note = (id: string, value: number | boolean) => { const n = Number(value); if (n > (out.best[id] ?? 0)) out.best[id] = n }
  // Gold out of the hidden chest decides a battle, so it counts for the chest alone.
  if (report.chest) { note('chest', 1); return out }
  for (const deed of DEEDS) if (deed.feat && (won || deed.anyway) && (!deed.led || c.led) && (!deed.tough || c.tough)) note(deed.id, deed.feat(c))
  const see = (set: keyof Ledger['seen'], ids: Iterable<string>) => { out.seen[set] = [...new Set([...out.seen[set], ...ids])] }, mine = (k: string) => moments.filter(m => m.k === k && m.side === 0)
  const add: Ledger['sum'] = { battles: 1, wins: Number(won), made: own.made, kills: [...own.units, ...own.towers].reduce((all, u) => all + u.kills, 0), razed: own.razed, taken: own.taken, tactics: own.tactics,
    giants: own.units.reduce((all, u) => all + (unitById.get(u.id)?.giant ? u.made : 0), 0), crates: mine('crate').length, records: Number(!!report.record) }
  for (const id of SUMS) if (id === 'wins' || id === 'records' ? first : !again) out.sum[id] += add[id]
  see('raised', report.raised.filter(key => key.startsWith('0:')).map(key => key.slice(2))); see('cast', mine('cast').map(m => m.id)); see('sites', mine('capture').map(m => m.id)); see('fielded', own.units.filter(u => u.made).map(u => u.id))
  if (won) {
    const { map, sky } = groundOf(order)
    see('maps', [map]); see('styles', DOCTRINES.filter(d => d.id === styleOf(order)).map(d => d.id)); see('pairs', [own.race + ':' + foe.race]); if (sky) see('skies', [sky])
    if (c.led && first) out.led[own.race] = (out.led[own.race] ?? 0) + 1
  }
  return out
}
/** Hands out what is due. */
export function settle(world: World, at: number): { world: World; fresh: string[] } {
  const fresh = due(world)
  return fresh.length ? { fresh, world: { ...world, ledger: { ...world.ledger, won: { ...world.ledger.won, ...Object.fromEntries(fresh.map(id => [id, at])) } } } } : { world, fresh }
}

// ---- on this device -------------------------------------------------------------------------------
const kept = part<Partial<Ledger>>('honours', () => ({})), logbook = part<Book>('expedition-book', () => ({}))
export const readLedger = () => mend(kept.read())
export const writeLedger = (ledger: Ledger) => { kept.write(ledger) }
/** Levels that were won fairly. The hidden chest opens the way through the campaign and earns nothing else. */
const fair = (levels: World['levels']): World['levels'] => Object.fromEntries(Object.entries(levels).filter(([, o]) => o.seconds < NO_TIME))
/** The logbook knows the voyages that are over. One that is under way has set out as well. */
const voyages = (): Book => { const own = logbook.read(); return under() ? { ...own, runs: (own.runs ?? 0) + 1 } : own }
export const worldOf = (ledger = readLedger()): World => ({ ledger, levels: fair(readSave().levels), book: voyages(), codex: codexShare() })
/** Brings everything up to date, for progress that was made elsewhere: in the mini game, on an expedition, in the codex. */
export function refresh(): { world: World; fresh: string[] } {
  const result = settle(worldOf(), Date.now())
  if (result.fresh.length) writeLedger(result.world.ledger)
  return result
}
/** Hang it in after everybody else who keeps a book, so their latest entries count at once. */
export const honour: Witness = report => {
  const { world, fresh } = settle(worldOf(judge(readLedger(), report)), report.at)
  writeLedger(world.ledger); report.honours.push(...fresh.filter(id => !report.honours.includes(id)))
}
