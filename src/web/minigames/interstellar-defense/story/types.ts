// How a story is written down. Every task has a script of its own: what is said before the battle, which facts of the battle somebody
// remarks on, what is said when it is lost or won, and what goes into the shift book. The scripts are plain data in two languages,
// `radio.ts` listens for the facts, `games/interstellar-defense/` shows them.
import type { MarkKind } from '../ledger'
import type { RaceId, SiteKind, Text } from '../types'

/** Who speaks. The five of the night shift, and whoever else turns up now and then. */
export type Voice = 'cendeng' | 'xiaohui' | 'xianzhao' | 'lingqi' | 'shanya' | 'laoshan' | 'muhou' | 'recruit' | 'tape' | 'crew' | 'narrator'
/** How it is said: decides the look on the face, the light, and the tone of the call sign. */
export type Mood = 'calm' | 'warm' | 'worried' | 'amused' | 'grave' | 'glad'
export interface Line {
  who: Voice
  say: Text
  mood?: Mood
  /** Where the picture turns while this is said: a core, the front, a place, one of the things the task is about, or the whole field. */
  look?: 'own' | 'foe' | 'front' | 'field' | { site: SiteKind } | { spot: string }
  /** For `crew`: whose people somebody belongs to who is not one of the player's own. */
  race?: RaceId
}

/** A fact of the battle that somebody remarks on. `side` 0 is the player. Left out, it does not matter. Units, buildings, research and tactics by their ids in `races/`. */
export type Cue =
  /** So many seconds into the battle. */
  | { on: 'time'; at: number }
  /** The own radar has finished a round; `foe` must be in its report. `n` waits for the so-many-th round. */
  | { on: 'scan'; foe?: string; n?: number }
  /** The first of a kind steps onto the field. */
  | { on: 'came'; unit: string; side: 0 | 1 }
  /** Somebody has fallen: how many of these, felled by whom. `unit` is the one who falls, `side` his side. */
  | { on: 'fell'; side: 0 | 1; unit?: string; by?: string; n?: number }
  /** A camp of the player has changed over, or its new squad marches out for the first time (`out`), or one of those has felled somebody it was meant for (`right`). */
  | { on: 'changed'; step: 'ready' | 'out' | 'right' }
  | { on: 'built' | 'raised'; id?: string; side?: 0 | 1; level?: number }
  | { on: 'razed'; side: 0 | 1; id?: string }
  | { on: 'learned'; id?: string; side?: 0 | 1 }
  /** Somebody uses what he has been drilled in, at least of this rank. */
  | { on: 'skill'; unit: string; side: 0 | 1; rank?: number }
  | { on: 'cast'; side: 0 | 1; id?: string }
  | { on: 'captured' | 'repelled'; side: 0 | 1; site?: SiteKind }
  | { on: 'lost'; site?: SiteKind }
  /** The core of a side has less than this share left. */
  | { on: 'core'; side: 0 | 1; below: number }
  /** The gate has been charged to this share. Only for battles that are won by holding out. */
  | { on: 'charge'; at: number }
  /** The front has moved beyond this share of the way from the own core (0) to the other one (1), or behind it. */
  | { on: 'front'; beyond?: number; behind?: number }
  /** The gift of a race: a volley, eggs that hatch. */
  | { on: 'gift'; side: 0 | 1 }
  /** Bodies: revived, taken over, thrown over the edge, sent back by a mirror, frozen, lifted by pillars, healed. `n` counts them. */
  | { on: 'revived' | 'turned' | 'brink' | 'reflected' | 'frozen' | 'caged' | 'thrown' | 'mended'; side: 0 | 1; n?: number }
  /** Something the sky does: `pod`, `storm`, `flare`, `ion` … as in `sky.ts`. */
  | { on: 'sky'; id: string }
  /** What the task itself reports, see the `tell` calls of its mission in `missions/`. */
  | { on: 'task'; id: string; n?: number }
export type CueKind = Cue['on']
/** The cues of one kind. */
export type CueOf<K extends CueKind, C = Cue> = C extends { on: infer O } ? K extends O ? C : never : never

/** A short exchange during the battle: one to three lines, each short enough to be read in passing. */
export interface Call { id: string; when: Cue; lines: readonly Line[]; /** It is told even if it comes late. */ must?: true }
/** An answer after the battle. The first one whose conditions hold is told. */
export interface Reply {
  /** Calls that have been heard, or have not. */
  heard?: string; unheard?: string
  /** Something that is on the books: an entry of this kind, of this side, with this id. */
  mark?: { k: MarkKind; side?: 0 | 1; id?: string }
  stars?: 3
  lines: readonly Line[]
}
/** Why a battle was lost: the core broke, the star burnt it, or a word of the mission (see `why` there). */
export type Loss = 'core' | 'burnt' | (string & {})
export interface Script {
  n: number
  /** What it is about, in one sentence, for the star map. */
  about: Text
  /** Before the battle, over the resting field. Three to seven lines. */
  brief: readonly Line[]
  calls: readonly Call[]
  /** After a defeat: what went wrong as far as the books show it, in the words of whoever is there, by reason. `any` when nothing fits. */
  lost: Readonly<Partial<Record<Loss | 'any', readonly Line[]>>>
  /** After a victory. The last one must have no conditions. */
  won: readonly Reply[]
  /** Said in addition when these calls were never heard: what one has to know for the next battle. By the id of the call. */
  missed?: Readonly<Record<string, readonly Line[]>>
  /** What is put into the shift book. */
  page: { item: Text; note: Text }
}

// ---- the long scenes ------------------------------------------------------------------------------
/** The five homes, the gate in the evening, and the long table on the morning after. */
export type Place = 'gatehouse' | 'nest' | 'lanternhall' | 'dock' | 'mountain' | 'stargate' | 'table'
/** Things that stand or lie about. */
export type Prop = 'logbook' | 'desk' | 'chair' | 'stool' | 'table' | 'lamp' | 'lampstand' | 'lantern' | 'candle' | 'stove' | 'kettle' | 'cup' | 'bowl' | 'plate' | 'bread' | 'egg' | 'eggs' | 'cradle' | 'iou' | 'paper' | 'ledger' | 'manual' | 'toolbox' | 'wrench' | 'console' | 'recorder' | 'tape' | 'bell' | 'clock' | 'locker' | 'coat' | 'crate' | 'barrel' | 'ladder' | 'stone' | 'quartz' | 'blanket' | 'pillow' | 'flower' | 'banner' | 'gate' | 'shuttle' | 'ship' | 'window' | 'door' | 'seal'
/** Somebody or something in the picture: one of the voices, a unit of the game by its id, or a prop. The ground is measured in metres: x to the right, y away from
 * the viewer, 0 0 in the middle; a place is about 24 by 16 metres. `turn` in degrees: 0 looks to the right, 90 away from the viewer, 270 at him. */
export interface Actor { id: string; figure: Voice | Prop | (string & {}); at: readonly [x: number, y: number]; turn?: number; size?: number; race?: RaceId; /** Not there until it `enter`s. */ off?: true; /** A lamp, or the gate, that does not burn until somebody `light`s it. */ dark?: true; /** For small things: in whose hand it is from the beginning. With `enter` and `to` he puts it down there. */ held?: string }
export interface Shot {
  /** The camera: what it looks at, from how many metres, how high in metres, and from which side in degrees: 270 stands where the viewer sits, 0 on the right. It drifts there
   * over the length of the shot, or cuts to it with `cut`. */
  at: readonly [x: number, y: number]; far: number; up: number; from: number
  cut?: true
  /** 0 is night, 1 is as bright as it gets. */
  light?: number
  /** Who comes, goes, turns or does something: `walk` to a spot, `wave`, `sit`, `work`, `nod`, `leave`, `light` a lamp, `drop` something; a lamp that goes out by itself does `dim`. Whoever does `sleep` has shut eyes and looks at nobody, until
   * something else is to be done or said. */
  acts?: readonly { who: string; does: 'walk' | 'wave' | 'sit' | 'work' | 'nod' | 'leave' | 'light' | 'dim' | 'drop' | 'sleep' | 'turn' | 'enter'; to?: readonly [x: number, y: number]; turn?: number }[]
  lines: readonly Line[]
  /** Seconds it lasts if nobody says anything. */
  seconds?: number
}
/** `prologue` before everything else, `open-…` before the first battle of a race, `end-…` right after its tenth, `after-…` once its lamp is lit, and `finale` after the last watch. */
export type SceneId = 'prologue' | `open-${RaceId}` | `end-${RaceId}` | `after-${RaceId}` | 'finale'
export interface Scene { id: SceneId; title: Text; place: Place; actors: readonly Actor[]; shots: readonly Shot[]; /** One sentence for whoever sees it again and has no time. */ brief: Text }
