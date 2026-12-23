import { folkById, often, SEASON_DAYS, tell, type Folk, type Glen, type Wish } from './core'
import { gain } from './growth'
import { wishById } from './wishes'

// One number for a thank-you and one for a letter, even if both happen in the same minute.
// Taking a normal number would change future residents' ids and the timing of their encounters.
export function thankKeeper(g: Glen, f: Folk, w: Wish) {
  if (g.chapter || w.def === 'travel' || often(g, 'keeperThanks', 1)) return
  const def = wishById.get(w.def)
  const reason = def?.ill ? 'healing' : def?.coat ? 'paint' : def?.deco ? 'corner' : def?.gift ? 'gift' : w.got.at(-1)
  tell(g, 'life:thanks' + reason, [f], 'life', { id: -2 * g.t - 1 })
  // The first time, then no more than once a season, somebody writes before going to bed.
  if (!often(g, 'keeperLetter', SEASON_DAYS)) g.told.keeperAuthor = f.id
}

export function deliverNote(g: Glen) {
  const author = g.told.keeperAuthor
  if (g.chapter || !author) return
  delete g.told.keeperAuthor
  const from = folkById(g, author) ?? g.gone.find(t => t.id === author)
  if (!from) return
  const light = gain(g, 1)
  if (!light) g.food++
  tell(g, light ? 'life:noteGlow' : 'life:noteFood', [from], 'life', {
    id: -2 * g.t - 2, big: true, mark: life => !life.some(m => m.key.startsWith('life:note'))
  })
}
