// The renderer only needs this small, read-only part of the standalone game's collection.
import type { Text } from './types'

export type Slot = 'banner' | 'badge' | 'title' | 'armor' | 'dragon' | 'fort' | 'strike' | 'kill'
export interface Award {
  id: string
  name: Text
  slot: Slot
  color: string
  hue: readonly [number, number]
  element: 'gold' | 'frost' | 'dark' | 'fire' | 'soul' | 'storm'
  cut: number
}
export type Regalia = Partial<Record<Slot, Award>>
export const TROPHY_KEY = 'pixel-repair-lab:flying-dragon-legion:honors:1'
let fallback: Regalia = {}
export function wearForSession(regalia: Regalia) { fallback = regalia }
export function readRegalia(): Regalia {
  try {
    const current = JSON.parse(localStorage.getItem(TROPHY_KEY) ?? 'null')?.regalia
    if (!current) return fallback
    const valid: Regalia = {}
    for (const item of Object.values(current) as Award[]) {
      if (Array.isArray(item?.hue) && item.hue.length === 2 && item.hue.every(Number.isFinite)
          && typeof item.color === 'string' && /^#[0-9a-f]{6}$/i.test(item.color) && item.name?.zh && item.name?.en
          && ['fire', 'gold', 'frost', 'storm', 'soul', 'dark'].includes(item.element)) valid[item.slot] = item
    }
    return valid
  } catch { return fallback }
}
