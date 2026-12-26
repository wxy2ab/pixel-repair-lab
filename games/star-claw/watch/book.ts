// What lasts beyond one contest: how the five races have done against each other in all of them.
import type { RaceId } from '../../../src/web/minigames/star-claw/types'
import { part } from '../store'
import { PURSES, RACE_IDS } from '../war'
import { anyBout, bandOf, doctrineOf, type Corner, type Ground, type Mode, type Score } from './bout'
import { sound, type Contest } from './contest'

export interface Career { played: number; won: number; /** Seconds of all its battles. */ seconds: number; /** The last ones, `W` or `L`, the latest at the end. */ form: string; titles: number }
export interface Book { races: Partial<Record<RaceId, Career>>; /** Wins by pair: `human:swarm` counts those of the humans. */ duels: Record<string, number> }
export const FORM = 10
export const emptyBook = (): Book => ({ races: {}, duels: {} })
export const careerOf = (book: Book, race: RaceId): Career => ({ played: 0, won: 0, seconds: 0, form: '', titles: 0, ...book.races[race] })
/** Enters one match. A race that has fought itself has shown nothing. */
export function enter(book: Book, races: readonly [RaceId, RaceId], { winner, time }: Score): Book {
  if (races[0] === races[1]) return book
  const next: Book = { races: { ...book.races }, duels: { ...book.duels } }, duel = races[winner] + ':' + races[1 - winner]
  races.forEach((race, side) => { const old = careerOf(book, race), won = side === winner; next.races[race] = { ...old, played: old.played + 1, won: old.won + Number(won), seconds: Math.round((old.seconds + time) * 10) / 10, form: (old.form + (won ? 'W' : 'L')).slice(-FORM) } })
  next.duels[duel] = (next.duels[duel] ?? 0) + 1
  return next
}
export const crown = (book: Book, race: RaceId): Book => { const old = careerOf(book, race); return { ...book, races: { ...book.races, [race]: { ...old, titles: old.titles + 1 } } } }
export const bookPart = part<Book>('league-book', emptyBook)

/** The contests that are on. */
export const contestPart = part<{ league: Contest | null; cup: Contest | null }>('league', () => ({ league: null, cup: null }))
export const contests = () => { const { league, cup } = contestPart.read(); return { league: sound(league) ? league : null, cup: sound(cup) ? cup : null } }

/** What was set up last for watching. No lists in here: a parcel that is unpacked would join them. */
export interface Habits { left: Corner; right: Corner; ground: Ground; mode: Mode; auto: boolean; speed: 1 | 2 | 4 }
const fresh = (): Habits => { const { corners: [left, right], ground } = anyBout(); return { left: { ...left, doctrine: 'any' }, right: { ...right, doctrine: 'any' }, ground: { ...ground, sky: 'none' }, mode: 'same', auto: true, speed: 1 } }
const habitPart = part<Habits>('watch', fresh)
const mended = (corner: Corner, plain: Corner): Corner => !corner || !RACE_IDS.includes(corner.race) ? plain : { race: corner.race, band: bandOf(corner.band).id, doctrine: corner.doctrine === 'any' ? 'any' : doctrineOf(corner.doctrine).id, purse: PURSES.some(p => p.id === corner.purse) ? corner.purse : 'plain' }
let settled = false
export function habits(): Habits {
  const own = habitPart.read(), plain = fresh(), whole: Habits = { ...own, left: mended(own.left, plain.left), right: mended(own.right, plain.right), ground: { ...plain.ground, ...own.ground }, speed: ([1, 2, 4] as const).find(n => n === own.speed) ?? 1 }
  // Written down at the first look. What nobody has set up yet would be drawn anew every time otherwise.
  if (!settled) { settled = true; habitPart.write(whole) }
  return whole
}
export const keepHabits = (change: Partial<Habits>) => { habitPart.write(change) }
