// What the player has set up for this device.
import { useSyncExternalStore } from 'react'
import type { Locale } from '../../src/shared/types'
import type { Quality } from '../../src/web/minigames/star-claw/render'
import { part } from './store'

export type Grade = 'auto' | 'low' | 'medium' | 'high' | 'ultra' | 'own'
export interface Options {
  locale: Locale; grade: Grade
  /** Used as they are when `grade` is `own`, and shown for every other grade. */
  sharp: number; shadows: Quality['shadows']; glow: number; dust: number; shake: number
  /** Less motion everywhere; a still picture instead of the battle behind the title. */
  calm: boolean; still: boolean
  /** Whether the title screen may be heard. */
  overture: boolean
  volume: number
}
type Look = Pick<Options, 'sharp' | 'shadows' | 'glow' | 'dust' | 'shake'>
export const GRADES: Record<Exclude<Grade, 'own'>, Look> = {
  auto: { sharp: 1, shadows: 2048, glow: 1, dust: 1, shake: 1 }, low: { sharp: .55, shadows: 0, glow: 0, dust: .35, shake: .6 }, medium: { sharp: .75, shadows: 1024, glow: .7, dust: .65, shake: 1 },
  high: { sharp: 1, shadows: 2048, glow: 1, dust: 1, shake: 1 }, ultra: { sharp: 1, shadows: 3072, glow: 1.12, dust: 1.35, shake: 1 },
}
const asked = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const store = part<Options>('options', () => ({ locale: 'zh', grade: 'auto', ...GRADES.auto, calm: asked, still: false, overture: true, volume: .8 }))
const listeners = new Set<() => void>()
let now = store.read()
{ const lang = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null; if (lang === 'zh' || lang === 'en') now = store.write({ locale: lang }) }
export const options = () => now
export function setOptions(change: Partial<Options>) {
  now = store.write({ ...change.grade && change.grade !== 'own' ? GRADES[change.grade] : {}, ...change })
  for (const tell of listeners) tell()
}
/** Reads the options again after a parcel has been unpacked. */
export const reloadOptions = () => { now = store.read(); for (const tell of listeners) tell() }
export const useOptions = () => useSyncExternalStore(tell => { listeners.add(tell); return () => listeners.delete(tell) }, options)
/** Never touches troops or results: only what the picture may cost. */
export const qualityOf = ({ grade, sharp, shadows, glow, dust, shake }: Options): Quality => ({ auto: grade === 'auto', sharp, shadows, glow, dust, shake })
/** Whether the pages are laid out for a screen wider than high. The stylesheets ask the very same. */
export const sideways = () => matchMedia('(min-aspect-ratio: 1001/1000) and (min-width: 460px)').matches
export const fineScreen = () => !matchMedia('(pointer: coarse)').matches
