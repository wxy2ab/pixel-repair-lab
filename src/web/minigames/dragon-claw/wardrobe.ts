// The renderer only needs this small, read-only part of the standalone game's collection.
import type { Part } from './kit'
import type { School, Text } from './types'
import { SCHOOLS } from './schools'
import type { Element } from './vfx'

export type Slot = 'banner' | 'badge' | 'title' | 'armor' | 'dragon' | 'fort' | 'strike' | 'kill'
export interface Award {
  id: string
  name: Text
  slot: Slot
  color: string
  hue: readonly [number, number]
  element: Element
  cut: number
}
export type Regalia = Partial<Record<Slot, Award>>
export const TROPHY_KEY = 'pixel-repair-lab:dragon-claw:honors:1'
let fallback: Regalia = {}
export function wearForSession(regalia: Regalia) { fallback = regalia }
export function readRegalia(): Regalia {
  try {
    const current = JSON.parse(localStorage.getItem(TROPHY_KEY) ?? 'null')?.regalia
    if (!current) return fallback
    const valid: Regalia = {}
    for (const item of Object.values(current) as Award[]) {
      if (Array.isArray(item?.hue) && item.hue.length === 2 && item.name?.zh && item.name?.en
          && ['fire', 'gold', 'frost', 'storm', 'soul', 'dark'].includes(item.element)) valid[item.slot] = item
    }
    return valid
  } catch { return fallback }
}

/** Keep the banner cloth, army dye and any direction marks. Decorations take the enamel of their own award. */
export function regaliaParts(wear: Regalia, side: number, core: boolean): Part[] {
  const parts: Part[] = [], dye = side ? 'red' : 'blue'
  const { fort, banner, badge } = wear
  if (fort) for (const sign of [-1, 1]) {
    const at = [sign * (core ? 2.9 : 1.84), 0, core ? 1.95 : 1.28] as const
    parts.push({ m: 'regalia', j: ['pillar'], s: core ? 1.6 : 1, dye, hue: fort.hue, at })
    if (fort.cut) parts.push({ m: 'regalia', j: ['corona'], at: [at[0], core ? 3.7 : 2.33, at[2]], s: core ? 1.2 : .72, hue: fort.hue, idle: 'float' })
  }
  if (banner) {
    const x = (side ? 1 : -1) * (core ? 2.5 : 1.65), z = core ? -2.6 : -1.32
    const s = core ? 2 : 1.38
    parts.push({ m: 'standard', dye, s, at: [x, 0, z] },
      { m: 'regalia', j: [banner.cut ? 'corona' : 'sigil'], hue: banner.hue, s: s * .75, at: [x, 2.3 * s, z], idle: 'float' })
  }
  if (badge && core) parts.push({ m: 'regalia', j: ['sigil'], hue: badge.hue, s: 1.7, at: [0, 1.3, 3.72], idle: 'scan' })
  return parts
}

/** Photographed at the same time as the base soldier, with no extra per-soldier draw calls. */
export function uniform(award: Award | undefined, id: string, size: number, swing: boolean): Part[] {
  if (!award) return []
  const s = size / 2, hue = award.hue
  const rider = id === 'wolf' || id === 'boar', foot = id === 'talon' || id === 'warden'
  const parts: Part[] = [{ m: 'regalia', j: [award.cut ? 'corona' : 'sigil'], s: s * .65, hue,
    at: [0, s * (id === 'falcon' || id === 'bat' ? .18 : rider ? 1.17 : .88), -s * .25] }]
  if (rider || foot) parts.push({ m: 'regalia', j: [award.cut ? 'glaive' : 'pike'], hue, s,
    at: [s * .43, s * (rider ? .94 : .58), s * .2], tilt: [swing ? 75 : 18, -12] })
  return parts
}

/** The three mounts have different native sizes. The crown rides the head, even during a dive. */
export function dragonFin(award: Award | undefined, model: string, rank = 1, school?: School, red = false): Part[] {
  const small = model === 'wyvern', big = model === 'loong'
  const fins: Part[] = [], k = small ? .39 : big ? 1.2 : 1
  if (award) fins.push({ m: 'regalia', j: [award.cut ? 'corona' : 'sigil'], hue: award.hue,
    s: k * 1.25, at: small ? [0, .27, .22] : big ? [0, .42, .14] : [0, .75, .43] })
  // Successive pairs of swept-back crystal blades grow from the spine, with a crest in the school's color.
  const hue = school && SCHOOLS[school].hue
  for (const sign of [-1,1]) for (let i = 0; i < Math.floor(rank / 2); i++) {
    fins.push({ m:'shard', at:[sign * k * (.29 + .08*i), k * (.4 - .12*i), k * (-.02 - .37*i)],
      tilt:[-29, -sign * (47 + 22*i)], s:k * (.32 + rank*.077), hue, dye:red?'red':'blue' })
  }
  if (rank === 5) fins.push({ m:'shard', s:k*.93, at:[0,k*.46,-k*.34], tilt:[-49,0], hue, dye:red?'red':'blue' })
  return fins
}
