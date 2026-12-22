// A patient keeper who plays by the rules. Tests use it to make sure every chapter can be finished.
import { act, affords, canCast, festive, hallNeeds, hallOpen, hallReady, nextLevel, progress, type Glen, type Goal } from './glen'
import { ROOMS } from './world'

export type Habit = { /** Fireflies one sweep can reach. */ sweep?: number; /** Also works on the extra goal. */ extra?: boolean }
/** A few taps, no more than somebody could make in a couple of seconds. */
export function help(g: Glen, habit: Habit = {}) {
  const { sweep = 6, extra = true } = habit, open = [...g.goals, ...(extra ? g.extra : [])].filter(goal => progress(g, goal) < goal.n), wants = (kind: Goal['kind']) => open.some(goal => goal.kind === kind)
  if (g.flies.length > 4) act(g, { type: 'gather', ids: g.flies.slice(0, sweep).map(f => f.id) })
  if (festive(g) && wants('lantern')) for (let i = 0; i < 3; i++) act(g, { type: 'lantern' })
  if (g.guest && !g.guest.answer) { act(g, { type: 'answer', pick: 'a' }); return }
  if (!g.site && g.offers.length) {
    const wish = open.find(goal => goal.kind === 'build' && goal.id && g.offers.includes(goal.id as never))?.id, home = (wants('homes') || wants('folk')) && g.offers.includes('cottage') ? 'cottage' : '', first = wish ?? home
    const work = first ? affords(g, first as never) ? first : '' : g.offers.find(w => affords(g, w)); if (work) { act(g, { type: 'build', work: work as never }); return }
  }
  for (const w of g.wishes) if (w.open) for (const kind of w.needs) if (!w.got.includes(kind) && canCast(g, kind)) { act(g, { type: 'cast', kind, x: w.x, z: w.z, who: w.who, other: w.other }); return }
  const spare = g.glow - 9
  if (spare > 0 && (wants('lit') || wants('keep') || wants('wake'))) for (const room of ROOMS) if (hallOpen(g, room.id)) for (const kind of g.halls[room.id] ? hallNeeds(g, room.id) : ['lamp' as const]) if (hallReady(g, room.id, kind) && canCast(g, kind)) { act(g, { type: 'cast', kind, x: room.x, z: 23, hall: room.id }); return }
  if (spare > 0 && wants('rainbow') && canCast(g, 'rain') && g.sky.now !== 'rain') { const rain = g.casts.find(c => c.kind === 'rain' && !c.hall); act(g, { type: 'cast', kind: rain ? 'sun' : 'rain', x: rain?.x ?? -20.9, z: rain?.z ?? 9.4 }); return }
  if (spare > 0 && wants('harvest')) { const dry = g.fields.find(f => f.wet < .45 && f.grow < 1); if (dry && canCast(g, 'rain')) { act(g, { type: 'cast', kind: 'rain', x: dry.id === 'field1' ? -20.9 : dry.id === 'field2' ? -29.1 : -25, z: dry.id === 'field3' ? 17.4 : 9.2 }); return } }
  if (spare > 4 && (wants('friends') || wants('dear')) && canCast(g, 'thread')) { const near = pairFor(g); if (near) { act(g, { type: 'cast', kind: 'thread', x: 0, z: 0, who: near[0], other: near[1] }); return } }
  if (spare > 0 && wants('joy') && canCast(g, 'sun') && g.t % 240 < 30) { const out = g.folk.find(f => !f.inside && !f.way.length); if (out) { act(g, { type: 'cast', kind: 'sun', x: out.x, z: out.z }); return } }
  if (nextLevel(g) && spare > (wants('level') ? 0 : 12)) act(g, { type: 'offer' })
}
/** The two people who are nearest to becoming friends. */
function pairFor(g: Glen): [number, number] | null {
  let best: [number, number] | null = null, most = -1
  for (const a of g.folk) for (const b of g.folk) if (a.id < b.id && a.home !== b.home && a.act !== 'sleep' && b.act !== 'sleep') { const v = a.bonds[b.id] ?? 0; if (v >= -5 && (v < 25 || v >= 25 && v < 55) && v > most) { most = v; best = [a.id, b.id] } }
  return best
}
