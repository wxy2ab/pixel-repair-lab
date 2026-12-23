import { STEP, type Glen } from './core'
import { GODS } from './gods'
import { STAY } from './visits'
import { SLOWLY } from './view/seasons'

/** Some towns, including chapter setups, already have a gift but no counter for the visit. */
export const metSpirit = (g: Glen, god: number) => !!GODS[god] && (g.gods.met[god] > 0 || g.gods.gifts[god] > 0)

/** Only the visit moves relative to the town clock. This view is drawn, never stepped or saved. */
export function replayVisit(g: Glen, god: number) {
  if (!metSpirit(g, god)) return null
  const visit = { god, from: g.t, until: g.t + STAY, called: false }
  const scene: Glen = { ...g, gods: { ...g.gods, visit }, sky: { ...g.sky, now: 'clear' }, events: [] }
  return {
    scene,
    advance(seconds: number) {
      visit.from -= seconds * SLOWLY / STEP
      visit.until = visit.from + STAY
      return visit.until <= scene.t
    },
  }
}
