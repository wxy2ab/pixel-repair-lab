import type { Battle } from '../../src/web/minigames/horde-rush/engine'
import { waveAt, type Group, type LevelDef } from '../../src/web/minigames/horde-rush/levels'
import type { CoverKind, FoeKind } from '../../src/web/minigames/horde-rush/types'
import { UNITS } from '../../src/web/minigames/horde-rush/units'

export interface Arrival {
  gate: number
  wave: number
  /** Delay after the horn, or until a queued group is due. Undefined once on the field. */
  at?: number
  kind: FoeKind
  count: number
  cover?: CoverKind
  chief?: Group['chief']
}
function rows(g: Group & { raid?: boolean }, wave: number, gates: number, at: number): Arrival[] {
  // Raiders may come in beyond the gates, on a side path.
  const when = { wave, at, gate: g.raid ? g.gate : g.gate % gates }
  const unit = { ...when, kind: g.kind, count: g.count, cover: g.cover, chief: g.chief }
  return g.vehicle ? [{ ...when, kind: g.vehicle, count: 1 }, { ...unit, cover: 'vehicle' }] : [unit]
}

export function forecast(def: LevelDef, wave: number, gates = def.map.gates ?? 1) {
  return waveAt(def, wave).flatMap(g => rows(g, wave, gates, g.at)).sort((a, b) => a.at! - b.at!)
}
export function field(b: Battle) {
  const active: Arrival[] = []
  for (const q of b.squads.list) {
    if (q.side) continue
    const gate = q.entry, wave = q.wave
    if (q.vehicle >= 0 && b.crowd.alive[q.vehicle]) active.push({ gate, wave, kind: b.crowd.def[q.vehicle].kind as FoeKind, count: 1 })
    if (q.count > 0) active.push({ gate, wave, kind: q.def.kind as FoeKind, count: q.count, cover: q.cover?.kind, chief: q.chief })
  }
  // Nobody knows of a raid, or of the way it will take, before the scouts have seen it.
  const waiting = b.queue.flatMap(g => g.raid && !g.seen ? [] : rows(g, g.wave, b.map.gates.length, Math.max(0, g.due - b.clock)))
  return { active, waiting }
}
export function totals(rows: Arrival[]) {
  return rows.reduce((n, row) => {
    n.count += row.count
    if (UNITS[row.kind].air) n.air += row.count
    n.gates[row.gate] = (n.gates[row.gate] ?? 0) + row.count
    n.kinds[row.kind] = (n.kinds[row.kind] ?? 0) + row.count
    return n
  }, { count: 0, air: 0, gates: {} as Record<number, number>, kinds: {} as Partial<Record<FoeKind, number>> })
}
