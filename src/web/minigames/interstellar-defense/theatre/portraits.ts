// The faces beside the words on the radio and before a battle: small pictures of the figures on the stage, taken beforehand by
// `games/interstellar-defense/dev/take-faces.mjs`. Taking them while the game runs would mean a second picture engine, its shaders and
// every figure, about a second just when the first call comes in; stored, all of them together are smaller than one piece of music, and
// each is only fetched when somebody speaks.
import type { Mood, Voice } from '../story/types'
import type { RaceId } from '../types'

/** Which picture belongs to somebody in a mood. Whoever has no name takes after his people, and a machine or a book has only one face. */
export const fileOf = (voice: Voice, mood: Mood = 'calm', race: RaceId = 'human') => voice === 'crew' ? `crew-${race}-${mood}` : voice === 'tape' || voice === 'narrator' ? `${voice}-calm` : `${voice}-${mood}`

let files: Readonly<Record<string, string>> = {}
// Outside of a browser build, as in the tests, there are no pictures.
try { files = import.meta.glob<string>('./faces/*.webp', { eager: true, query: '?url', import: 'default' }) } catch { /* Then a letter of the name stands there. */ }

/** The picture of somebody in a mood, as an address for an `<img>`; empty if there is none. */
export const portraitOf = (voice: Voice, mood: Mood = 'calm', race?: RaceId): string => files[`./faces/${fileOf(voice, mood, race)}.webp`] ?? ''
