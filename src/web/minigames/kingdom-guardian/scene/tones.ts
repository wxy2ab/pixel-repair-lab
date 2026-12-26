// Colours of everything that glows or flies about. Fire is orange, steel throws pale gold, frost is a grey blue, the horde's magic a
// cold violet, holy light warm ivory. Nothing is neon, and no two things that have to be told apart are red and green.
import { colorOf } from '../../interstellar-defense/scene/shade'
import type { Rgb } from '../../interstellar-defense/scene/sparks'
import { WALLS } from '../tech'

const cache = new Map<string, Rgb>()
/** A colour as light: `by` more than 1 makes it burn. */
export const rgb = (hex: string, by = 1): Rgb => { const key = hex + by; let c = cache.get(key); if (!c) { const v = colorOf(hex, by); cache.set(key, c = [v.x, v.y, v.z]) } return c }
/** The same as one number, the way the sparks want it. */
export const tone = (hex: string) => parseInt(hex.slice(1), 16)
/** One colour of the sparks a little darker or lighter. */
export const shade = (c: number, by: number) => [16, 8, 0].reduce((n, s) => n | Math.min(255, Math.round((c >> s & 255) * by)) << s, 0)

export const STEEL = 0xffe2ad, WHITE = 0xfff6e2, GOLD = 0xffc65a, FIRE_ = 0xff8a34, EMBER_ = 0xff6424, BLOOM = 0xffdca4, FROST_ = 0xb4d8ea, VIOLET = 0xa57ddf, HOLY = 0xffe9b4, BLUE = 0x86b8ee, STORM = 0xbcc6ff, SMOKE_ = 0x57524f, DARK = 0x302c2a, STEAM = 0xd2d6da, STRAW = 0xb39a68, BONE_ = 0xd9cba8, IRON_ = 0x9a9ea8, RAG = 0x7c4434, ROYAL = 0x3f68b8, TIMBER = 0x9a6d44, ROCK_ = 0xa8a196, LEAF_ = 0x7d8f52
export const L_STEEL = rgb('#ffe2ad', 1.4), L_GOLD = rgb('#ffc65a', 1.5), L_FIRE = rgb('#ff8232', 1.6), L_FROST = rgb('#9fd0ec', 1.3), L_VIOLET = rgb('#9f74de', 1.5), L_HOLY = rgb('#ffe5a8', 1.5), L_BLUE = rgb('#6faaf0', 1.4), L_STORM = rgb('#aebcff', 1.7), L_ALARM = rgb('#e2583c', 1.5), L_WHITE = rgb('#fff4dc', 1.4), L_EARTH = rgb('#c9a878', .9), L_HORDE = rgb('#ff8a4a', 1.2), L_CREAM = rgb('#ffe6b0', 1.1)
export const WALL_TONES = { wood: 0xa57a4c, stone: 0xb4afa4, iron: 0x8e95a3, mithril: 0xb3cfd2 }
export const wallTone = (grade: number) => WALL_TONES[WALLS[grade] ?? 'wood']
