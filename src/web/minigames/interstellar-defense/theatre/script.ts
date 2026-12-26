// How long a scene takes, line by line, and where one is in it. Nothing in here knows about pictures, so every scene can be played
// through without a screen.
import type { Locale } from '../../../../shared/types'
import type { Line, Scene } from '../story/types'

/** Chinese characters and English letters somebody reads in a second without hurrying, the pause after a line, and the least a line stays. */
export const SIGNS = 7, LETTERS = 16, PAUSE = .9, LEAST = 1.7
/** A picture without words, and the moment a new picture is there before somebody speaks. */
const SILENT = 3, SETTLE = .55
/** How much faster everything goes while somebody holds on to the fast lane. */
export const FAST = 3.5

const HAN = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/g
/** Seconds a line stays to be read. */
export function reading(text: string): number {
  const signs = text.match(HAN)?.length ?? 0, letters = text.replace(HAN, '').replace(/\s+/g, ' ').trim().length
  return text.trim() ? Math.max(LEAST, signs / SIGNS + letters / LETTERS + PAUSE) : 0
}
/** Seconds somebody moves his mouth for it: people speak faster than others read. */
export const speaking = (text: string) => Math.max(.5, (reading(text) - PAUSE) * .84)

/** One line of a shot, or a shot in which nobody says anything (`line` is -1 and `words` null). The words appear at `from`, the next beat begins at `till`. */
export interface Beat { shot: number; line: number; words: Line | null; at: number; from: number; till: number }
export interface Course { beats: readonly Beat[]; shots: readonly { at: number; till: number }[]; seconds: number }
export function courseOf(scene: Scene, locale: Locale): Course {
  const beats: Beat[] = [], shots: { at: number; till: number }[] = []
  let now = 0
  scene.shots.forEach(({ lines, seconds }, shot) => {
    const at = now
    if (!lines.length) { const till = now + (seconds ?? SILENT); beats.push({ shot, line: -1, words: null, at: now, from: now, till }); now = till }
    lines.forEach((words, line) => { const from = now + (line ? 0 : SETTLE), till = from + reading(words.say[locale]); beats.push({ shot, line, words, at: now, from, till }); now = till })
    shots.push({ at, till: now })
  })
  return { beats, shots, seconds: now }
}

/** A scene that is being played: the clock, and the beat it has come to. */
export class Play {
  course: Course; time = 0
  /** Number of the beat, or as many as there are once it is over. */
  k = 0; fast = false; paused = false
  constructor(readonly scene: Scene, locale: Locale) { this.course = courseOf(scene, locale); if (!this.course.beats.length) this.k = 0 }
  get beat(): Beat | null { return this.course.beats[this.k] ?? null }
  get over() { return this.k >= this.course.beats.length }
  /** From 0 to 1. */
  get done() { return this.course.seconds ? Math.min(1, this.time / this.course.seconds) : 1 }
  /** Whether the words of the beat are there already. */
  get spoken() { const { beat } = this; return !!beat?.words && this.time >= beat.from }
  /** Goes on by some seconds and says how many of them the scene has seen, which is more in the fast lane and none while it is paused. */
  tick(dt: number): number {
    if (this.paused || this.over) return 0
    const gone = dt * (this.fast ? FAST : 1)
    this.time = Math.min(this.course.seconds, this.time + gone)
    while (this.beat && this.time >= this.beat.till) this.k++
    return gone
  }
  /** The next line at once. Whoever is still waiting for the first word of a picture gets that. */
  next() {
    const { beat } = this
    if (!beat) return
    if (beat.words && this.time < beat.from) { this.time = beat.from; return }
    this.time = beat.till; this.k++
  }
  skip() { this.time = this.course.seconds; this.k = this.course.beats.length }
  /** The same moment in another language: the line begins anew, everything before it is over. */
  speak(locale: Locale) { this.course = courseOf(this.scene, locale); const { beat } = this; this.time = beat ? beat.from : this.course.seconds }
}
