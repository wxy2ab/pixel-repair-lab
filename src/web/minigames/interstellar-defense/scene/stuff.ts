// What shots are made of, for the eye: their colours, how they fly, what they trail behind them and what happens where they land.
import { ARMS } from '../content'
import type { Look, RaceId } from '../types'
import type { Body } from './bodies'
import { pack, type Rgb } from './sparks'
import { ARC_, COMET, LANCE, LASER, ORB, PRISM, RAIL, SUNBEAM, TRACER } from './traces'

export type Way = 'fire' | 'acid' | 'stone' | 'light' | 'void' | 'steel'
/** Colours come twice: as light, and packed for specks. */
export interface Stuff { way: Way; light: Rgb; hot: number; mid: number; dark: number; smoke: number; bits: number }
const stuff = (way: Way, light: Rgb, hot: Rgb, mid: Rgb, dark: Rgb, smoke: Rgb, bits: Rgb): Stuff => ({ way, light, hot: pack(hot), mid: pack(mid), dark: pack(dark), smoke: pack(smoke), bits: pack(bits) })
export const STUFF: Record<Way, Stuff> = {
  fire: stuff('fire', [2.6, 1.25, .35], [1, .88, .55], [1, .55, .16], [.62, .2, .08], [.3, .27, .27], [.42, .37, .33]),
  steel: stuff('steel', [2.2, 1.7, .9], [1, .95, .75], [1, .78, .36], [.5, .42, .36], [.36, .35, .36], [.55, .57, .62]),
  acid: stuff('acid', [.7, 1.9, .2], [.86, 1, .45], [.55, .95, .16], [.24, .5, .08], [.34, .46, .2], [.36, .62, .12]),
  stone: stuff('stone', [2.3, .95, .25], [1, .8, .42], [1, .48, .14], [.46, .36, .32], [.44, .38, .34], [.5, .44, .4]),
  light: stuff('light', [2.4, 2.05, 1.15], [1, .98, .86], [1, .86, .48], [.95, .66, .3], [.6, .56, .46], [1, .84, .46]),
  void: stuff('void', [2.1, .3, .55], [1, .72, .8], [1, .2, .32], [.42, .06, .3], [.2, .15, .23], [.3, .28, .34]),
}
export const OF_RACE: Record<RaceId, Stuff> = { human: STUFF.fire, swarm: STUFF.acid, meteor: STUFF.stone, radiant: STUFF.light, dark: STUFF.void }
/** What comes off somebody who is hit: sparks of steel, green goo, splinters of stone, flakes of light. */
export const SKIN: Record<RaceId | 'neutral', Stuff> = { human: STUFF.steel, swarm: STUFF.acid, meteor: STUFF.stone, radiant: STUFF.light, dark: STUFF.steel, neutral: STUFF.steel }

export type Trail = 'smoke' | 'fire' | 'acid' | 'dust' | 'light' | 'void' | 'spark'
export interface Style {
  stuff: Stuff; hue: Rgb
  /** How much of its light is the colour of its side. */
  tint: number
  streak: number; long: number; wide: number; core: number; power: number
  body?: Body; size: number; mode: number; spin: number
  trail?: Trail
  /** For what is there at once: how it is drawn and how wide. */
  beam: number; thick: number
}
const style = (kind: Stuff, hue: Rgb, part: Partial<Style> = {}): Style => ({ stuff: kind, hue, tint: .25, streak: TRACER, long: 1.8, wide: .12, core: .8, power: 1.6, size: .4, mode: 0, spin: 0, beam: LASER, thick: .16, ...part })
const { fire, steel, acid, stone, light, void: dark } = STUFF
const STYLES: Record<Look, Style> = {
  tracer: style(steel, [1.5, .95, .32], { tint: .4, long: 2.3, wide: .075, core: .4, power: 1.5 }),
  gatling: style(steel, [1.6, .85, .24], { tint: .3, long: 2.8, wide: .08, core: .45, power: 1.6 }),
  shell: style(fire, [1.7, .8, .22], { streak: COMET, long: 2.2, wide: .32, body: 'shell', size: .42, trail: 'smoke', power: 1.3 }),
  missile: style(fire, [1.8, .85, .25], { streak: COMET, long: 1.7, wide: .3, body: 'missile', size: .62, trail: 'smoke', power: 1.6 }),
  grenade: style(fire, [1.5, .9, .3], { streak: TRACER, long: .9, wide: .16, body: 'grenade', size: .5, mode: 1, spin: 9, power: .8 }),
  steel: style(steel, [1.4, 1.2, .9]), flame: style(fire, [1.8, .8, .2], { trail: 'fire' }),
  laser: style(steel, [.45, .95, 1.7], { tint: .55, thick: .15, power: 1.7 }),
  spine: style(acid, [.9, .6, 1.5], { long: 1.3, wide: .11, body: 'thorn', size: .5, power: .8 }),
  sting: style(acid, [.75, 1.4, .25], { long: 1.4, wide: .13, body: 'sting', size: .55, power: 1, trail: 'acid' }),
  acid: style(acid, [.6, 1.5, .18], { streak: ORB, long: 1.3, wide: .42, core: .35, power: 1.2, trail: 'acid' }),
  claw: style(steel, [1, 1.3, .8]), horn: style(steel, [1.2, 1.1, .9]), jaw: style(acid, [.9, 1.4, .5]),
  stone: style(stone, [1, .75, .5], { long: 1.2, wide: .2, body: 'stone', size: .5, mode: 1, spin: 8, power: .35, trail: 'dust' }),
  rock: style(stone, [1.5, .7, .25], { streak: COMET, long: 2, wide: .5, body: 'boulder', size: 1.15, mode: 1, spin: 4, power: .7, trail: 'dust' }),
  lava: style(stone, [1.9, .7, .14], { streak: ORB, long: 1.4, wide: .4, body: 'magma', size: .45, mode: 1, spin: 5, trail: 'fire', beam: SUNBEAM, thick: .32, power: 1.4 }),
  magma: style(stone, [1.9, .75, .16], { streak: COMET, long: 1.7, wide: .46, body: 'magma', size: .62, mode: 1, spin: 5, trail: 'fire', power: 1.4 }),
  comet: style(stone, [1.7, .85, .5], { streak: COMET, long: 3.4, wide: .55, body: 'magma', size: .5, mode: 1, spin: 7, trail: 'spark', power: 1.7 }),
  light: style(light, [1.7, 1.45, .8], { streak: LANCE, long: 2.2, wide: .17, core: 1, beam: SUNBEAM, thick: .24, power: 1.5 }),
  blade: style(light, [1.6, 1.4, .8]), wave: style(light, [1.6, 1.4, .8], { streak: ORB, long: 1, wide: .5, power: 1.5, trail: 'light' }),
  prism: style(light, [1.4, 1.4, 1.4], { beam: PRISM, thick: .3, tint: 0, power: 1.6 }),
  dawn: style(light, [1.9, 1.5, .7], { streak: COMET, long: 2.2, wide: .5, body: 'dawn', size: .7, mode: 1, spin: 4, trail: 'light', power: 1.5 }),
  feather: style(light, [1.7, 1.4, .7], { long: 1.6, wide: .13, body: 'feather', size: .55, spin: 9, trail: 'light', power: 1.2 }),
  nail: style(steel, [1.5, .5, .35], { long: 1.9, wide: .08, body: 'nail', size: .45, tint: .3, power: 1.2 }),
  saw: style(steel, [1.5, .8, .5]), hook: style(steel, [1.3, .8, .7]),
  dart: style(dark, [1.7, .35, .3], { long: 1.7, wide: .12, body: 'dart', size: .5, power: 1.3, trail: 'void' }),
  gravity: style(dark, [1.6, .2, .5], { streak: ORB, long: .8, wide: .55, core: .2, body: 'void', size: .6, spin: 5, trail: 'void', beam: ARC_, thick: .22, power: 1.4 }),
  spark: style(dark, [1.3, .55, 1.8], { beam: ARC_, thick: .3, tint: .3, power: 1.7 }),
  relic: style(steel, [.5, 1.6, 1.3], { tint: .1, streak: LANCE, long: 1.6, wide: .15, power: 1.5 }),
  rail: style(steel, [.6, 1.1, 1.9], { tint: .4, streak: LANCE, long: 7, wide: .15, core: 1, beam: RAIL, thick: .3, power: 1.8 }),
  crystal: style(stone, [.7, 1.5, 1.7]), disc: style(light, [1.6, 1.4, .7], { streak: ORB, long: .5, wide: .7, core: .2, body: 'disc', size: .75, mode: -1, spin: 16, power: .55, trail: 'light' }),
  sun: style(light, [2.2, 1.7, .7], { beam: SUNBEAM, thick: .9, power: 1.8 }),
}
/** By number of the weapon. */
export const styleOf = (arm: number): Style => STYLES[ARMS[arm]?.look ?? 'tracer']
export const styleFor = (look: Look) => STYLES[look]
