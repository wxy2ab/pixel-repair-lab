// What achievements and their rewards look like as data.
import type { RaceId, Text } from '../types'

/** The eight chapters of the list: A01-20, A21-35, A36-50, A51-75 by race, A76-90, A91-100. */
export type Series = 'campaign' | 'radar' | 'gate' | RaceId | 'command' | 'free'
/** Where a reward is worn, one at a time in each place.
 * Seen in battle: `banner` flies over the own core, `halo` lies on the ground around it, `lamp` stands beside it, `sweep` is the way the own radar draws its round,
 * and `paint` tints the accent lights of one race, kept apart for each of them.
 * Seen in the menus: `title` and `badge` on the shift card, `page` is a picture in the shift book, `letter` is a message from one of the five to read again. */
export type Slot = 'banner' | 'halo' | 'lamp' | 'sweep' | 'paint' | 'title' | 'badge' | 'page' | 'letter'
/** The shapes that can be drawn, by slot. The figures for the battle are in `scene/regalia.ts`, the badges and pictures in the shell. */
export const SHAPES = {
  banner: ['swallow', 'long', 'square', 'pennant', 'gate', 'egg', 'sun', 'gear', 'peak'],
  halo: ['ring', 'dashes', 'twelve', 'petals', 'orbit', 'steps', 'waves', 'teeth', 'strata'],
  lamp: ['lantern', 'candle', 'egg', 'prism', 'gear', 'ember', 'beacon', 'five'],
  sweep: ['ring', 'double', 'spokes', 'dots', 'waves', 'ticks', 'petals'],
  paint: ['plain'],
  title: ['plain'],
  badge: ['gate', 'lamp', 'hand', 'egg', 'note', 'sun', 'iou', 'gear', 'wrench', 'peak', 'stone', 'radar', 'eye', 'arrow', 'swap', 'shield', 'wall', 'clock', 'flag', 'crystal', 'cross', 'portal', 'star', 'stars', 'cup', 'chair', 'book', 'boots', 'hammer', 'rocket', 'wing', 'planet'],
  page: ['gate', 'gatehouse', 'nest', 'lanterns', 'dock', 'mountain', 'breakfast', 'radar', 'bridge', 'stars'],
  letter: ['cendeng', 'xiaohui', 'xianzhao', 'lingqi', 'shanya', 'laoshan'],
} as const satisfies Record<Slot, readonly string[]>
export interface Reward {
  id: string; slot: Slot
  /** Only this race can wear it. */
  race?: RaceId
  name: Text; about: Text
  /** `shape` is one of `SHAPES[slot]`; colours as #rrggbb. */
  look: { shape: string; color: string; second?: string }
  /** What a letter says, or the lines under a picture. */
  text?: Text
}
export interface Honour {
  /** A01 … A100. */
  id: string
  series: Series
  name: Text
  /** What has to be done, in one sentence. */
  how: Text
  /** Shown in place of the name and the condition until it is earned or the story has come that far. */
  hidden?: Text
  /** How much there is to do, for those that count something. */
  of?: number
  reward: string
}
