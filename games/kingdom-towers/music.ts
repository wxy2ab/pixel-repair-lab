// The music of Kingdom Towers: seven pieces from music-library/, cut into loops by scripts/build-kingdom-towers-music.mjs.
import { useEffect, useSyncExternalStore } from 'react'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../src/web/challengeSound'
import { Band, type Track } from '../../src/web/minigames/kingdom-towers/band'
import type { Extra } from '../../src/web/minigames/kingdom-towers/battle/extra'
import type { World } from '../../src/web/minigames/kingdom-towers/battle/world'
import { type Cause, causeOf, Conductor, cueOf, nextOf, type Piece } from '../../src/web/minigames/kingdom-towers/score'
import type { Page, Scene } from '../hero-towers/edition'
import { useMusicSwitch } from '../hero-towers/sound'
import boss from './music/boss.ogg'
import early from './music/early.ogg'
import last from './music/last.ogg'
import middle from './music/middle.ogg'
import plan from './music/plan.ogg'
import siege from './music/siege.ogg'
import title from './music/title.ogg'
import tracks from './music/tracks.json'

const track = (piece: Piece, url: string): Track => ({ url, ...tracks[piece] })
const band = new Band({
  title: track('title', title), plan: track('plan', plan), early: track('early', early), middle: track('middle', middle), siege: track('siege', siege), boss: track('boss', boss), last: track('last', last),
}), conductor = new Conductor()
const PAGES: Record<Page, Piece> = { home: 'title', intro: 'title', ending: 'title', saves: 'title', hall: 'title', bosses: 'title', map: 'plan', endless: 'plan' }

function follow(wish: Piece, cause: Cause) {
  const change = conductor.ask(wish, performance.now() / 1000, cause); if (!change) return
  document.documentElement.dataset.music = wish; band.play(change)
}
/** Sits in every battle and listens for what the music has to follow. */
class Ear implements Extra {
  private due = 0; private still = 0
  constructor(private readonly w: World) {}
  frame() {
    const { engine, dt } = this.w, t = performance.now()
    this.still = dt ? 0 : this.still + 1; band.hushed = engine.phase === 'play' && this.still > 2
    if (t < this.due) return
    this.due = t + 250; follow(cueOf(engine, conductor.now), causeOf(engine))
    const next = nextOf(engine, conductor.now); if (next) void band.ready(next)
  }
  dispose() { band.hushed = false }
}
export const EARS = [Ear] as const

/** For the page with its menus. During a battle the ear takes over. */
export function useScore({ page, battle }: Scene) {
  const music = useMusicSwitch(), fighting = !!battle
  useEffect(() => { band.on = music.enabled }, [music.enabled])
  useEffect(() => { if (!fighting) follow(PAGES[page], 'page') }, [page, fighting])
  return music
}
/** For a single battle on the game shelf, whose sound switch silences everything. */
export function useFramedScore() {
  const music = useMusicSwitch(), sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled), enabled = music.enabled && sound
  useEffect(() => { band.on = enabled }, [enabled])
  return { enabled, toggle: () => { if (sound || !music.enabled) music.toggle(); if (!sound) toggleChallengeSound() } }
}
