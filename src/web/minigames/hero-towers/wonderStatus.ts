// How things stand at the places of a map's wonder, as a state, a ring and a short count. The signs over the field, the button
// beside the hero's skills and the panel all tell it the same way.
import { HATCH_TIME, RESCUE_TIME } from './wonderPlay'
import { FAMILY_ICON, MARKS } from './wonders'
import type { Spot, WonderEvent, WonderWorks } from './wonderWorks'
import type { GameSoundCue } from '../../challengeSound'

/** dark: nothing to do here now. rest: getting ready. ripe: this is the moment. alarm: it will not wait. */
export type SignState = 'dark' | 'rest' | 'ready' | 'ripe' | 'lit' | 'alarm' | 'work'
export interface Standing { state: SignState; ring: number; text: string }

export function standing(works: WonderWorks, s: Spot): Standing {
  const { play } = works.def, job = works.job
  if (job?.spot === s.i) return { state: 'work', ring: play.kind === 'channel' ? s.gauge : job.begun ? job.t / job.need : 0, text: '' }
  const count = (n: number, of: number) => `${n}/${of}`
  let text = ''
  switch (play.kind) {
    case 'rescue': return { state: s.lit ? 'alarm' : 'dark', ring: s.lit ? s.t / RESCUE_TIME : 0, text: s.lit ? String(Math.ceil(s.t)) : '' }
    case 'seal': return { state: s.lit ? 'alarm' : 'dark', ring: s.lit ? s.t / HATCH_TIME : 0, text: s.lit ? String(Math.ceil(s.t)) : '' }
    case 'pressure': return { state: s.gauge >= 1 ? 'ripe' : s.gauge >= .3 ? 'ready' : 'rest', ring: s.gauge, text: '' }
    case 'moment': if (s.cool <= 0) return { state: s.lit ? 'ripe' : 'ready', ring: s.gauge, text: works.solved ? '' : count(works.step, play.wants) }; break
    case 'swell': if (s.cool <= 0) return { state: s.gauge > .9 ? 'ripe' : 'ready', ring: s.gauge, text: '' }; break
    case 'channel': if (s.cool <= 0) return { state: s.gauge > .15 ? 'lit' : 'ready', ring: s.gauge, text: '' }; break
    case 'upkeep': return { state: s.gauge < .2 ? 'alarm' : 'lit', ring: s.gauge, text: '' }
    case 'tide': return { state: works.step >= play.max ? 'ripe' : s.lit ? 'ready' : 'rest', ring: works.step / play.max, text: count(works.step, play.max) }
    case 'storm': return { state: s.lit ? 'lit' : 'ready', ring: s.lit ? s.gauge : 0, text: s.lit ? String(Math.ceil(works.clock)) : '' }
    case 'trace': return { state: s.lit ? 'ripe' : 'dark', ring: s.lit ? works.clock / play.stay : 0, text: s.lit ? count(works.step, play.want) : '' }
    case 'wander': return { state: s.lit ? 'ripe' : 'dark', ring: s.lit ? works.clock / play.stay : 0, text: '' }
    case 'casket': return { state: s.stage ? 'lit' : works.value ? 'dark' : 'ready', ring: s.stage ? 1 : 0, text: '' }
    case 'light': if (s.lit) return { state: 'lit', ring: s.t / play.t, text: '' }; break
    case 'load': text = count(works.step, play.max); break
    case 'feed': text = works.solved ? '' : count(works.step, play.stages); break
    case 'grow': text = count(works.step, play.most); break
    case 'rampart': text = count(works.step, play.walls.length); break
    case 'gather': text = s.i || works.solved ? '' : count(s.stage, 3); break
    case 'rebuild': if (s.stage) return { state: 'lit', ring: 1 - s.t / play.every, text: '' }; break
    case 'order': case 'lamps': case 'tune':
      if (works.clock > 0) return { state: play.kind === 'lamps' ? 'lit' : 'rest', ring: play.kind === 'lamps' ? works.clock / play.keep : 1 - works.clock / play.keep, text: '' }
      break
    default: break
  }
  const charge = works.charge(s)
  if (charge < 1) return { state: 'rest', ring: charge, text }
  const offers = works.offers(s)
  if (!offers.length) return { state: s.manned ? 'lit' : 'dark', ring: 1, text }
  if (works.field.phase === 'play' && offers.some(a => s.acts[a].span && works.ripe(s, s.acts[a]) && !works.why(s.i, a))) return { state: 'ripe', ring: 1, text }
  return { state: s.lit ? 'lit' : 'ready', ring: 1, text }
}

const WEIGHT: Record<SignState, number> = { alarm: 6, ripe: 5, work: 4, ready: 3, rest: 2, lit: 1, dark: 0 }
/** The place that most deserves a look now. Null once every one of them has given all it had. */
export function foremost(works: WonderWorks): { spot: Spot; at: Standing } | null {
  let best: { spot: Spot; at: Standing } | null = null
  for (const spot of works.spots) {
    if (spot.gone || works.spent(spot)) continue
    const at = standing(works, spot), lead = best ? WEIGHT[at.state] - WEIGHT[best.at.state] : 1
    // Of two that rest, the one that is ready sooner; of two that will not wait, the one with less time left.
    if (lead > 0 || (lead === 0 && (at.state === 'alarm' ? at.ring < best!.at.ring : at.ring > best!.at.ring))) best = { spot, at }
  }
  return best
}

const COME_AND_GO = new Set(['wander', 'trace', 'rescue', 'seal'])
/** The place where it happens now, for those that come and go: a deer at rest, fireflies, a house on fire, an egg that stirs. */
export const venue = (works: WonderWorks) => (COME_AND_GO.has(works.def.play.kind) ? works.spots.findIndex(s => s.lit) : -1)

/** The path of the sign a place carries. */
export const signOf = (works: WonderWorks, spot: Spot) => (spot.mark ? MARKS[spot.mark] : works.def.icon ?? FAMILY_ICON[works.def.family])

/** Four notes for four crystals, so that their tune can be told by ear. */
const NOTES: GameSoundCue[] = ['chime1', 'chime2', 'chime3', 'chime4']
export function wonderSound(ev: WonderEvent, works: WonderWorks): GameSoundCue | undefined {
  const { play } = works.def
  switch (ev.on) {
    // Whoever rings a bell or strikes a crystal hears that very one; a wrong one is heard as well, and then the news say so.
    case 'note': return play.kind === 'tune' ? NOTES[ev.spot % 4] : play.kind === 'pressure' || play.kind === 'channel' ? 'steam' : 'scan'
    case 'act': return play.kind === 'tune' ? undefined : play.kind === 'order' || play.kind === 'lamps' ? NOTES[ev.spot % 4] : works.def.family === 'lever' ? 'push' : 'activate'
    case 'wrong': return play.kind === 'tune' ? undefined : 'blocked'
    case 'work': return play.kind === 'tune' || play.kind === 'moment' ? undefined : 'action'
    case 'solved': return 'park'
    case 'ready': return 'scan'
    case 'land': return ev.what === 'steam' ? 'steam' : ev.what === 'lightning' ? 'zap' : ev.what === 'icehole' ? 'frost' : 'boom'
    case 'gate': return ev.what === 'portcullis' ? 'boom' : 'push'
    case 'sweep': return ev.what === 'wave' || ev.what === 'water' || ev.what === 'collapse' ? 'splash' : 'boom'
    case 'daze': return ev.what === 'bell' ? 'bell' : ev.what === 'frog' ? 'jump' : ev.what === 'moon' || ev.what === 'fox' ? 'chime2' : 'frost'
    case 'bolt': return ev.what === 'dragon' || ev.what === 'azure' ? 'roar' : ev.what === 'bite' ? 'hit' : ev.what === 'volley' ? 'shoot' : 'zap'
    case 'drop': return ev.what === 'shell' ? 'burst' : ev.what === 'crow' ? 'slash' : 'hit'
    case 'gust': return 'slide'
    case 'crash': return ev.end ? undefined : 'hit'
    case 'gold': return 'coin'
    case 'lives': return ev.amount > 0 ? 'activate' : 'leak'
    case 'ally': return ev.tower ? 'build' : 'horn'
    case 'bless': return 'chime3'
    case 'back': case 'lure': return 'chime1'
    case 'bare': return 'prism'
    default: return undefined
  }
}
