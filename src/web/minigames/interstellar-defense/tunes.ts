// The one music player of the page and how loud everything is. Whoever is on the screen says what should be playing; the player itself is
// there as long as the page is, starts with the first touch, and is quiet while the page is hidden or the sound is off.
import { useEffect } from 'react'
import { setGameEffectsVolume } from '../../challengeSound'
import { Music, type Hush, type Phrase, type Theme } from './music'
import { dismiss, listen, speak } from './signs'
import { options } from './store'
import type { Line } from './story/types'

let player: Music | null = null, guests = 0
/** What the page wants to hear, and what a battle on it wants instead; null is silence. */
const page: { theme: Theme | null; tension: number } = { theme: null, tension: 0 }, battle: { theme: Theme | null | undefined; tension: number } = { theme: undefined, tension: 0 }
let due = false
/** A moment later: when one battle takes the place of another, nothing starts to play in between. */
function turn() {
  if (due) return
  due = true
  queueMicrotask(() => { due = false; const now = battle.theme === undefined ? page : battle; if (player) { player.tension = now.tension; player.play(now.theme!) } })
}
/** Takes over what the sliders say. */
export function volumes() {
  const { music, effects } = options.read()
  if (player) player.volume = music
  if (guests) setGameEffectsVolume(effects)
}
/** How hot the battle is, from 0 to 1. It brings in the second half of the band. */
export function lean(tension: number) { battle.tension = tension; if (player && battle.theme !== undefined) player.tension = tension }
/** The last notes of a battle. Nothing plays after them until something else is on the screen. */
export function sting(phrase: Phrase) { battle.theme = null; player?.sting(phrase) }
/** Steps back for a while; `Infinity` until it is called with 0. */
export const hush = (why: Hush, seconds?: number) => { player?.hush(why, seconds) }
/** Somebody says a line that takes so many seconds to read. */
export function utter({ who, mood }: Pick<Line, 'who' | 'mood'>, first: boolean, seconds: number) { speak(who, { mood, first }); if (who !== 'narrator') hush('speech', seconds) }

/** For whatever is the whole page. Every button of the game below it sounds, except where the battle has its own sounds. */
export function useSoundHouse() {
  useEffect(() => {
    guests++
    player ??= new Music()
    volumes(); turn()
    const off = listen(document.body, '.interstellar, .th-root')
    return () => { off(); if (--guests) return; player?.close(); player = null; dismiss(); setGameEffectsVolume(1) }
  }, [])
}
/** What the pages play. For the title `tension` is how many of the lamps burn. */
export function useTheme(id: Theme | null, tension = 0) { useEffect(() => { page.theme = id; page.tension = tension; turn() }, [id, tension]) }
/** What a battle plays as long as it is on the screen, and how quiet it is while it stands still. */
export function useAir(id: Theme, resting: boolean, on = true) {
  useEffect(() => { if (!on) return; battle.theme = id; battle.tension = 0; turn(); return () => { battle.theme = undefined; turn() } }, [id, on])
  useEffect(() => { if (!on || !resting) return; hush('pause', Infinity); return () => hush('pause', 0) }, [resting, on])
}
