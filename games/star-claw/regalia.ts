// What the player's army wears. Colours and ornaments only: nothing here changes a battle.
import type { Battle } from '../../src/web/minigames/star-claw/engine'
import type { BattleView } from '../../src/web/minigames/star-claw/render'
import type { EmblemId } from './honours/emblems'
import { readLedger } from './honours/judge'
import { Finery, type Spot } from './honours/ornaments'
import { ITEMS, itemById, type FlagId, type Item, type OrnamentId, type Slot, type VictoryId } from './honours/wardrobe'
import { part } from './store'

/** Colours of armour, lamps and shots. Left out, they are the ones the army always has. The rest stands around the core. */
export interface Look { paint?: string; lamp?: string; beam?: string; ornament?: OrnamentId; flag?: FlagId; emblem?: EmblemId; victory?: VictoryId }
/** The colours of an army that wears nothing special. */
export const PLAIN = { paint: '#2f86ff', lamp: '#9fdcff', beam: '#9fdcff' }
export type Worn = Partial<Record<Slot, string>>
const kept = part<{ worn: Worn }>('regalia', () => ({ worn: {} }))
/** What is worn, by id of the item. Only what has been fetched can be worn. */
export function worn(): Worn {
  const { worn: raw } = kept.read(), { got } = readLedger()
  return raw && typeof raw === 'object' ? Object.fromEntries(Object.entries(raw).filter(([slot, id]) => typeof id === 'string' && itemById.get(id)?.slot === slot && got.includes(id))) : {}
}
export const wear = (slot: Slot, id: string | null): Worn => { const next = { ...worn() }; if (id) next[slot] = id; else delete next[slot]; kept.write({ worn: next }); return next }
export const wornItem = (slot: Slot, all = worn()): Item | undefined => all[slot] ? itemById.get(all[slot]) : undefined
const nameOf = <T extends string>(id?: string) => id?.split('/')[1] as T | undefined
export function lookOf(all: Worn): Look {
  const paint = wornItem('paint', all), beam = wornItem('beam', all)
  return { paint: paint?.paint, lamp: paint?.lamp, beam: beam?.beam, ornament: nameOf(all.ornament), flag: nameOf(all.flag), emblem: nameOf(all.emblem), victory: nameOf(all.victory) }
}
export const regalia = (): Look => lookOf(worn())
export const itemsOf = (slot: Slot) => ITEMS.filter(o => o.slot === slot)

/** Puts ornaments on the field. Returns what takes them off again. */
export function adorn(view: BattleView, battle: Battle, look: Look): (() => void) | void {
  if (!look.ornament && !look.flag && !look.emblem && !look.victory) return
  const spot = (side: 0 | 1): Spot => { const { core } = battle.sides[side]; return { x: core.x, y: core.y, r: core.r, top: view.heightOf(core.id) } }
  let level = 0, finery: Finery | null = null, sung = false
  // The core grows with its level, and so does whatever stands around it.
  const dress = () => { level = battle.sides[0].core.level; finery?.dispose(); finery = new Finery(look, spot(0), look.paint ?? PLAIN.paint, look.lamp ?? PLAIN.lamp, view.calm); view.extra.add(finery.group) }
  dress()
  view.onFrame = (dt, real) => {
    const { core } = battle.sides[0]
    if (core.level !== level && battle.winner === null) dress()
    if (battle.winner === 0 && !sung) { sung = true; finery!.celebrate(spot(1), 2.3) }
    // The show keeps its own time: the field itself slows down once it is over, and the report opens a little under two seconds later.
    finery!.group.visible = core.alive; finery!.update(battle.winner === null ? Math.min(dt, .1) : Math.min(real, .1) * 1.4, view.turn)
  }
  return () => { view.onFrame = undefined; finery?.dispose() }
}
