// What the player has met, put up and used so far. Nothing in the codex depends on it: the list only marks it.
import type { Witness } from '../afterwards'
import type { Report } from '../chronicle'
import { part } from '../store'
import { ENTRIES, entryBy, type Shelf } from './entries'

/** Moments are kept below zero: joining two histories keeps the larger number of each, and that is then the earlier day. */
type Log = Record<string, number>
export interface Collection { met: Log; built: Log; used: Log }
export type Deed = keyof Collection
export const collection = part<Collection>('codex', () => ({ met: {}, built: {}, used: {} }))
export const since = (log: Log, key: string): number | null => key in log ? -log[key] : null

/** What a battle adds: everything seen on either side is met, own buildings are built, own troops, places and tactics used. */
export function gleaned({ sides, raised, moments }: Pick<Report, 'sides' | 'raised' | 'moments'>, places: readonly string[] = [], sky?: string): Record<Deed, Set<string>> {
  const out = { met: new Set<string>(), built: new Set<string>(), used: new Set<string>() }
  const note = (key: string, deed?: Deed) => { if (entryBy.has(key)) { out.met.add(key); if (deed) out[deed].add(key) } }
  sides.forEach(({ race, units }, side) => {
    note('core:' + race, side ? undefined : 'built')
    for (const { id, made } of units) if (made > 0) note('unit:' + id, side ? undefined : 'used')
  })
  for (const line of raised) { const [side, id] = line.split(':'); note('build:' + id, side === '0' ? 'built' : undefined) }
  for (const { k, side, id } of moments) if (k === 'cast' || k === 'resort') note('tactic:' + id, side ? undefined : 'used')
    else if (k === 'giant') note('unit:' + id, side ? undefined : 'used')
    else if (k === 'capture') note('site:' + id, side ? undefined : 'used')
  for (const id of places) note('site:' + id)
  // Every place has its guards and its turret.
  if (places.length) for (const key of ['site:outpost', 'unit:sentry', 'unit:warder']) note(key)
  if (sky) note('sky:' + sky)
  return out
}
/** The same with whatever is new written into it. */
export function added(kept: Collection, fresh: Record<Deed, Set<string>>, at: number): Collection {
  const grow = (log: Log, keys: Set<string>) => { const out = { ...log }; for (const key of keys) if (!(key in out)) out[key] = -at; return out }
  return { met: grow(kept.met, fresh.met), built: grow(kept.built, fresh.built), used: grow(kept.used, fresh.used) }
}
export const collect: Witness = (report, front) => { collection.write(added(collection.read(), gleaned(report, front.battle.contest.sites.map(site => site.def.id), front.plan.config.sky), report.at)) }

export interface Tally { all: number; met: number; own: number }
/** How much of a shelf has been met, and how much of it the player has had in hand. */
export function tallyOf(shelf: Shelf, { met, built, used }: Collection): Tally {
  const own = ENTRIES.filter(entry => entry.shelf === shelf)
  return { all: own.length, met: own.filter(({ key }) => key in met).length, own: own.filter(({ key }) => key in built || key in used).length }
}
