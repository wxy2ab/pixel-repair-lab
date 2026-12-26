// The battles behind the menu. They are real ones, fought live by two aides from a moment on that has been put away beforehand, with a camera
// on rails. Nothing about them is ever written down.
import type { Battle } from '../engine'
import { rail, type Eye, type Film, type Key } from '../lens'
import { getLevel } from '../levels'
import { ALL, planOfLevel, type Plan } from '../plan'
import { Session } from '../session'
import { fits, restore, unpack } from '../snapshot'

/** `from` and `till` in seconds of the battle; `still` is the moment that is shown to whoever does not want anything to move. */
export interface Reel { level: number; from: number; till: number; still: number; keys: readonly Key[] }
/** Always as the table of levels has it: the camera has been laid out for these battles, so what is corrected for players, `TRIM`, must not change them. */
export const demoOf = (level: number): Plan => ({ ...planOfLevel(level, 1, ALL), config: getLevel(level).config, purpose: 'demo' })
export const REELS: readonly Reel[] = [
  // Beside the shield bearers as they leave their dome, through the acid rain, on to the dome that opens over the front and in under it while they fire, back for the
  // capsules, into the breach, and up past the trails to the great gate.
  { level: 15, from: 28, till: 46.5, still: 32.3, keys: [
    { t: 28, x: 54, y: 97, high: 2, span: 12.5, pitch: .16, yaw: 1.28, roll: 0, fov: .8 }, { t: 30, x: 56, y: 95, span: 18, pitch: .18, yaw: 1.12 }, { t: 32.4, y: 91, span: 23, pitch: .22, yaw: 1 },
    { t: 35.2, x: 74, y: 76, span: 23, pitch: .2, yaw: .95 }, { t: 37.4, x: 79, y: 72, span: 19, pitch: .17, yaw: 1.05 }, { t: 39.2, y: 71, span: 18, pitch: .16, yaw: 1.1 },
    { t: 40.9, x: 76, y: 74, span: 22, pitch: .18, yaw: 1 }, { t: 43.2, x: 82, y: 72, span: 20, pitch: .14, yaw: 1.12 }, { t: 45, x: 84, y: 71, high: 5, span: 18, pitch: -.03, yaw: 1.2, fov: .56 }, { t: 46.5, x: 85, y: 70.5, high: 5.6, span: 17, pitch: -.05, fov: .53 }] },
  // Machines cross the ice towards the light, the light comes down on them out of the ships, and what is left of both holds the middle.
  { level: 38, from: 27.5, till: 45, still: 30.6, keys: [
    { t: 27.5, x: 102, y: 65, high: 2, span: 20, pitch: .13, yaw: 1, roll: 0, fov: .8 }, { t: 30.5, x: 104, y: 62, span: 21, pitch: .16, yaw: 1.05 }, { t: 32, x: 107, y: 61, span: 17, pitch: .14, yaw: 1.25 },
    { t: 34.4, x: 119, y: 51, span: 26, pitch: .2, yaw: 1.15 }, { t: 36.8, x: 101, y: 64.5, span: 18, pitch: .16 }, { t: 38.8, x: 98, y: 66, pitch: .15, yaw: .85 },
    { t: 40.4, x: 97, span: 23, pitch: .18, yaw: .95 }, { t: 42.5, x: 94, span: 20, pitch: .17 }, { t: 45, x: 100, y: 65, high: 5, span: 21, pitch: -.02, yaw: .86, fov: .64 }] },
]
const DATA: Record<number, () => Promise<{ default: string }>> = { 15: () => import('./reel-15'), 38: () => import('./reel-38') }
/** A battle as it was put away. When the rules have changed since then it is fought from the start, a little at a time so that the page never stops. */
export async function openReel({ level, from }: Reel, wanted: () => boolean): Promise<Session | null> {
  const shot = await unpack((await DATA[level]()).default).catch(() => null)
  if (fits(shot)) return wanted() ? restore(shot) : null
  const session = new Session(demoOf(level), 'reel-' + level)
  while (session.battle.time < from && wanted()) { const until = performance.now() + 6; while (session.battle.time < from && performance.now() < until) session.step(); await new Promise(next => setTimeout(next, 10)) }
  return wanted() ? session : null
}
/** On an upright screen the battle fills the upper half, so the camera stands farther back and looks down a little more; a narrow lens would cut the gate off there. */
export const framed = (eye: Eye, aspect: number): Eye => aspect < .8 ? { ...eye, span: eye.span * Math.min(1.7, .8 / aspect), pitch: eye.pitch + .06 - (.8 - eye.fov) * .36, fov: .8 } : eye
/** Where the camera is while the battle goes on. */
export function filmOf({ keys }: Reel, battle: Battle): Film { const way = rail(keys); return (aspect, share) => framed(way(battle.time - (1 - share) / 30), aspect) }
