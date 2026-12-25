// Which sounds belong to what happens in the battle. HordeRush.tsx asks about every event and din.ts plays the answer.
import type { Fx } from './engine'
import { clamp } from './rng'
import type { Noise } from './sounds'
import type { AceKind, UnitKind } from './types'
import { UNITS } from './units'

/** A sound; how loud it is beside its usual loudness; its pitch, below 1 for anything large; and after how many seconds it comes. */
export type Cue = readonly [noise: Noise, loud?: number, pitch?: number, wait?: number]

/** What a wall sounds like when it is struck and when it falls, by its grade. */
export const STRUCK: readonly Noise[] = ['wood', 'stone', 'iron', 'mithril']
const FALLEN: readonly Noise[] = ['splinter', 'crumble', 'crash', 'glass']
/** Seconds until a giant that has been struck down lies on the ground, as in crowdview.ts, and between two fireworks, as in blasts.ts. */
const THUD = .5, FIREWORKS = 16, APART = .22
const NONE: readonly Cue[] = []
/** What a specialist's skill sounds like. A pit is dug without a flourish: the spade says enough. */
const FEATS: Record<AceKind, readonly Cue[]> = { sapper: [['rustle', .8, .85]], tambour: [['tattoo']], sergeant: [['pipe'], ['cry', .45, 1.25, .35]], engineer: [['golden']] }

/**
 * Events that make no sound of their own here. The buttons' clicks of this app go with some of them; clashes, burning runners and walls
 * that are being hacked at are far too many, so HordeRush.tsx turns each lot of them into one sound. The war horn is heard with the
 * wave that it calls, and the heart beats as long as the horde is near the crystal, which is no event.
 */
export const QUIET = ['spark', 'mend', 'poor', 'study', 'mine', 'horn', 'purse'] as const

/** What the player should hear wherever they are looking. */
export const NEWS: ReadonlySet<string> = new Set(['build', 'ready', 'upgrade', 'learnt', 'ruin', 'herofall', 'heroback', 'corehit', 'wave', 'won', 'lost', 'order', 'rested', 'raid', 'rift', 'spring', 'feat', 'aceback', 'acefall'])

export function cues(e: Fx): readonly Cue[] {
  const r = e.r ?? 1, n = e.n ?? 0
  // Keep a recognizable instrument for each family. Heavier shots sound lower,
  // with a second harmonic, release or detonation for the specialized weapon.
  const pitch = 1.14 - .085 * ((e.level ?? 3) - 1)
  switch (e.k) {
    // ---- who falls ----
    case 'die': {
      const kind = e.kind as UnitKind
      // The end of a ram or a wagon is reported as a wreck.
      if (!UNITS[kind]?.big || kind === 'ram' || kind === 'wagon') return NONE
      if (kind === 'catapult') return [['splinter', 1.1, .9]]
      if (kind === 'airship') return [['burst', 1], ['splinter', .9, .8, .1]]
      if (kind === 'mech') return [['crash', .6, 1.05]]
      const deep = clamp(1.3 - r * .22, .8, 1.15)
      return kind === 'griffin' ? [['fall', .5, 1.2]] : [['roar', .8, deep * 1.15], ['fall', clamp(.45 + r * .3, .6, 1.1), deep, THUD]]
    }
    case 'herofall': return [['fall', .8, 1.3, .2]]
    case 'heroback': return [['bless', 1.3]]
    case 'burst': return [e.kind === 'balloon' ? ['burst', .9, 1.15] : e.kind === 'mech' ? ['boom', .8, 1.1] : e.kind === 'griffin' ? ['zap', 1] : ['pop', 1.1]]
    case 'wreck': return [['splinter', 1.4, .85], ['fall', .7, 1.1, .25]]

    // ---- what the defenders shoot ----
    case 'shoot':
      switch (e.kind) {
        case 'arrow': return e.spec ? [['arrow', 1, 1.12], ['bow', .6, 1.3]] : [['arrow', Math.min(1.2, .7 + n * .08), pitch]]
        case 'heavy': return [['bow', 1.1, pitch]]
        case 'ball': return e.spec ? [['gun', 1.1, pitch], ['mortar', .65, .92]] : [['gun', 1, pitch]]
        case 'bomb': return n ? [['mortar', 1, 1.1], ['whistle', .5, 1.25]] : [['mortar', 1, pitch]]
        case 'pot': return [['toss', 1, .86]]
        default: return [['pew']]
      }
    case 'pin': return [['clang', e.spec === 2 ? .56 : .32, pitch * 1.17]]
    case 'jet': return [['whoosh', e.spec ? .46 : .32, pitch * 1.14]]
    case 'grape': return [['grape', 1, .89]]
    case 'bolt': return e.kind === 'core' ? [['surge']] : e.spec ? [['zap', 1, pitch], ['thunder', .44, 1.28]] : [['zap', 1, pitch]]
    case 'beam': return e.spec ? [['beam', 1, pitch], ['bless', .55, 1.2]] : [['beam', 1, pitch]]
    case 'nova': return [[e.kind === 'frost' ? 'frost' : 'bless']]
    case 'strike': return [['thunder']]
    case 'boom':
      switch (e.kind) {
        case 'ball': return [['burst', 1, pitch]]
        case 'bomb': return [['boom', 1, n ? 1.07 : pitch]]
        case 'shard': return [['pop']]
        case 'shell': return [['boom', .8, 1.15]]
        case 'quake': return [['quake']]
        case 'pot': return [['fireball', .8, 1.1]]
        case 'mine-fire': return [['fireball', 1.3, .85], ['boom', .6, 1.1]]
        case 'mine-frost': return [['freeze']]
        case 'mine-storm': return [['zap', 1.3, .8]]
        default: return [['boom']]
      }

    // ---- shields, walls and the horde's giants ----
    case 'shieldhit': return [['clang']]
    case 'wardhit': return [['ping']]
    case 'shieldbreak': return [['crash']]
    case 'wardbreak': return [['glass', .9, 1.1]]
    case 'slam': return [['slam'], [STRUCK[n], 1.2, .9]]
    case 'smite': return [[STRUCK[n], 1.5, .8]]
    case 'wallfall': return [[FALLEN[n]]]
    case 'crack': return [['crack']]
    case 'windup': {
      if (e.kind === 'blaze' || e.kind === 'meteor' || e.kind === 'breath') return [['charge']]
      return e.kind === 'slam' || e.kind === 'stomp' ? [['roar', .75, clamp(1.4 - r * .27, .8, 1.1)]] : NONE
    }
    case 'hurl':
      switch (e.kind) {
        case 'bomb': return [['whistle']]
        case 'meteor': return [['comet']]
        case 'pot': return [['toss', 1, .9]]
        default: return [['whoosh', 1, e.kind === 'boulder' ? .85 : 1]]
      }
    case 'blow':
      switch (e.kind) {
        case 'sweep': return [['swing']]
        case 'butt': return [['butt']]
        case 'slam': return [['stomp', .7, 1.15]]
        case 'stomp': return [['stomp', 1.1, .9]]
        case 'blaze': return [['fireball', 1.4, .75], ['boom', .8, .9]]
        case 'breath': return [['breath']]
        case 'meteor': return [['boom', .9, .95], ['fireball', 1, .85]]
        case 'boulder': return [['rock', 1.1, .85]]
        case 'stone': case 'rock': return [['rock', .85, 1.05]]
        case 'powder': return [['burst', .9, 1.1]]
        case 'pot': return [['fireball', .8, 1.1]]
        default: return [['boom', .85, 1.1]]
      }
    case 'drum': return [['drum']]
    case 'exhume': return [['grave']]

    // ---- the player's own works ----
    case 'build': return [['hammer']]
    case 'ready': return [['done']]
    case 'upgrade': return n >= 5 ? [['crown']] : [['rise', 1, 1 + (n - 2) * .125]]
    case 'sell': return [['crumble', .5, 1.2]]
    case 'wall': return [[STRUCK[n], 1.4]]
    case 'learnt': return [['learnt']]
    case 'ruin': return [['ruin']]

    // ---- orders and tactics ----
    case 'order': return [[e.kind === 'focus' ? 'bugle' : e.kind === 'drums' ? 'roll' : 'sally']]
    case 'rested': return [['done', .35, 1.3]]
    case 'feat': return FEATS[e.kind as AceKind]
    case 'aceback': return [['bless', .8, 1.12]]
    case 'acefall': return [['fall', .55, 1.35, .15]]
    case 'spade': return [['dig']]
    case 'pit': return [['splinter', .8, 1.1], ['fall', .5, 1.2, .1]]
    case 'pitfull': return [['crumble', .5, 1.1]]
    case 'snare': return [['crack', 1.1, .8], ['stomp', .5, 1.1, .08]]
    case 'flag': return [['toss', .6, 1.3], ['wood', 1.6, .8, .12]]
    case 'spring': return [['rustle'], ['cry', .5, 1.2]]
    case 'ambush': return [['crash', .5, 1.2]]
    case 'disband': return [['crumble', .35, 1.2]]
    case 'raid': return [['alarm']]
    case 'rift': return [['glass', 1.4, .8], ['quake'], ['crystal', 1.3, .85, .2]]

    // ---- the course of the battle ----
    case 'corehit': return [['crystal', clamp(.5 + r * .4, .6, 1.2), clamp(1.2 - r * .15, .85, 1.15)]]
    case 'wave': return [['horn'], ['cry', 1, 1, .9]]
    case 'won': return Array.from({ length: FIREWORKS }, (_, i) => ['cracker', .8 + i % 3 * .12, 1, i * APART] as const)
    case 'lost': return [['downfall']]
  }
  return NONE
}
