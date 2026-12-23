// When the gods of the four seasons come by, and what the town gets from it. Each of them passes once in its own season; the
// flame on the altar can call any of them at any time, and whoever has been called leaves something behind for good.
import { awaited, calendar, cheer, DAY, FORETOLD, growsNow, HOUR, hourOf, isBuilt, SEASON_DAYS, seasonCount, seasonOf, tally, tell, visited, type Glen } from './core'
import { recall } from './going'
import { gain, type Cost } from './growth'
import { GODS } from './gods'

/** Minutes a god stays: one that comes by itself, and one that has been called. */
export const STAY = 120, ANSWER = 84
/** Minutes between the lighting of the flame and the first sign in the sky. The clock runs slowly by then, so this is long enough to see the fire leap up. */
const SPARK = 12
/** The day of a season on which its god comes by, counted from 0. */
export const GOD_DAY = 1
/** Every lasting gift there is to give. */
export const TOP_GIFT = 3
export const giftSum = (g: Glen) => g.gods.gifts.reduce((n, l) => n + l, 0)

// ---- The altar -------------------------------------------------------------------------------------------------------
/** On its own day a god is close by, and half an offering will do. */
export const nearby = (g: Glen, god: number) => seasonOf(g) === god && Math.floor(calendar(g)) % SEASON_DAYS === GOD_DAY
/** The stage a town has to reach before a god gives it so much. */
export const giftStage = (level: number) => [1, 1, 3, 5][level] ?? 1
export const giftOpen = (g: Glen, god: number) => { const next = g.gods.gifts[god] + 1; return next <= TOP_GIFT && g.stage >= giftStage(next) }
/** What is laid on the altar: a good deal of what the god likes best, and light for the flame. Every gift the town already has makes the next one dearer. */
export function offeringFor(g: Glen, god: number): Cost & { glow: number } {
  const next = g.gods.gifts[god] + 1, k = (giftOpen(g, god) ? [0, 1, 2.4, 4.4][next] * (1 + .06 * giftSum(g)) : 1.4 + .25 * g.stage) * (nearby(g, god) ? .5 : 1), { likes } = GODS[god], cost = { wood: 0, food: 0, crafts: 0, glow: 16 }
  if (likes === 'glow') cost.glow = 34; else cost[likes] = { food: 26, wood: 22, crafts: 14 }[likes]
  for (const key of ['wood', 'food', 'crafts', 'glow'] as const) cost[key] = Math.round(cost[key] * k); return cost
}
/** The flame has to burn down before it can be lit again. */
export const burning = (g: Glen) => Math.max(0, g.gods.flame - g.t)
export const canPray = (g: Glen, god: number) => isBuilt(g, 'altar') && !burning(g) && !awaited(g) && !!GODS[god]
export const offers = (g: Glen, god: number) => { const c = offeringFor(g, god); return g.wood >= c.wood && g.food >= c.food && g.crafts >= c.crafts && g.glow >= c.glow }
/** How long one offering burns. */
export const FLAME = 30 * HOUR
export function pray(g: Glen, god: number): boolean {
  if (!canPray(g, god) || !offers(g, god)) return false
  const c = offeringFor(g, god); g.wood -= c.wood; g.food -= c.food; g.crafts -= c.crafts; g.glow -= c.glow; tally(g, 'pray'); tally(g, 'offered', c.glow)
  g.gods.flame = g.t + FLAME; g.gods.asked = god; g.gods.visit = { god, from: g.t + SPARK, until: g.t + SPARK + ANSWER, called: true }; for (const f of g.folk) recall(g, f)
  tell(g, 'life:pray' + god, [], 'town', {}); g.events.push({ type: 'pray', god }); return true
}

// ---- Visits ----------------------------------------------------------------------------------------------------------
/** What everybody has of a visit at once. */
function bring(g: Glen, god: number) {
  const s = g.stage; for (const f of g.folk) { cheer(f, 8); if (!f.next && f.act !== 'wish' && f.act !== 'sleep' && f.act !== 'explore') f.until = g.t }
  if (god === 0) for (const f of g.fields) { f.wet = 1; if (growsNow(g)) f.grow = Math.min(1, f.grow + .35) }
  if (god === 1) { g.swarm = Math.max(g.swarm, g.t + DAY); gain(g, 10 + 4 * s) }
  if (god === 2) { g.food += 8 + 5 * s; g.wood += 6 + 4 * s }
  if (god === 3) { g.crafts += 4 + 3 * s; tally(g, 'crafts', 4 + 3 * s) }
}
/** Once a minute. Returns the god who has arrived just now. */
export function visits(g: Glen): number | null {
  if (g.chapter) return null
  const v = g.gods.visit; let came: number | null = null
  if (v && g.t === v.from) {
    const { god, called } = v, level = called && giftOpen(g, god) ? ++g.gods.gifts[god] : 0, gift = level ? GODS[god].gifts[level - 1].id : ''; g.gods.met[god]++; tally(g, 'god'); came = god; bring(g, god); g.sky.now = 'clear'
    tell(g, 'life:god' + god, [], 'town', { big: true }); if (gift) tell(g, 'life:godgift', [], 'town', { big: true, more: 'gift:' + gift }); g.events.push({ type: 'god', god, state: 'here', called, gift })
  }
  if (v && g.t === v.until) { g.events.push({ type: 'god', god: v.god, state: 'gone', called: v.called, gift: '' }); if (g.tally.god === 1 && !isBuilt(g, 'altar')) tell(g, 'life:headland', [], 'town', { big: true }); for (const f of g.folk) if (!f.next && f.act !== 'wish' && f.act !== 'sleep' && f.act !== 'explore') f.until = g.t }
  const god = seasonOf(g); if (!awaited(g) && Math.floor(calendar(g)) % SEASON_DAYS === GOD_DAY && g.gods.came !== seasonCount(g) && hourOf(g) >= GODS[god].hour - FORETOLD / HOUR && hourOf(g) < 21) {
    g.gods.came = seasonCount(g); g.gods.visit = { god, from: g.t + FORETOLD, until: g.t + FORETOLD + STAY, called: false }; g.sky.now = 'clear'; for (const f of g.folk) recall(g, f)
    tell(g, 'life:godnear' + god, [], 'town', {}); g.events.push({ type: 'god', god, state: 'near', called: false, gift: '' })
  }
  return came
}
export { visited }
