// What shots are made of, for the eye: their colours, how they fly, what they trail behind them and what happens where they land.
import { ARMS, armNumber, MAKER_OF, RACES, UNITS } from '../content'
import type { Look, RaceId } from '../types'
import type { Body } from './bodies'
import { pack, type Rgb } from './sparks'
import { ARC_, CLAWED, COMET, CREST, DRAG, GLASSY, GLOB, LANCE, LASER, ORB, PRISM, RAIL, ROCKY, SHADOWY, SHINY, STEELY, STREAM, SUNBEAM, TRACER } from './traces'

export type Way = 'fire' | 'acid' | 'stone' | 'light' | 'void' | 'steel' | 'relic'
/** Colours come twice: as light, and packed for specks. */
export interface Stuff { way: Way; light: Rgb; hot: number; mid: number; dark: number; smoke: number; bits: number }
const stuff = (way: Way, light: Rgb, hot: Rgb, mid: Rgb, dark: Rgb, smoke: Rgb, bits: Rgb): Stuff => ({ way, light, hot: pack(hot), mid: pack(mid), dark: pack(dark), smoke: pack(smoke), bits: pack(bits) })
/** Every people has a matter of its own, told apart by colour as well as by what it does. The green of the Swarm is a loud one by the player's own wish; there is only little of it at a time. */
export const STUFF: Record<Way, Stuff> = {
  fire: stuff('fire', [2.3, 1.2, .45], [1, .9, .66], [1, .6, .24], [.55, .22, .1], [.34, .32, .32], [.42, .37, .33]),
  steel: stuff('steel', [2, 1.6, 1], [1, .94, .78], [1, .76, .42], [.5, .42, .36], [.38, .37, .38], [.55, .57, .62]),
  acid: stuff('acid', [.7, 1.9, .2], [.86, 1, .45], [.55, .95, .16], [.24, .5, .08], [.34, .46, .2], [.36, .26, .32]),
  stone: stuff('stone', [2, .95, .34], [1, .84, .55], [.98, .5, .2], [.42, .33, .3], [.46, .41, .37], [.5, .44, .4]),
  light: stuff('light', [2.1, 1.8, 1.05], [1, .97, .86], [1, .86, .54], [.85, .62, .34], [.66, .62, .54], [1, .84, .46]),
  void: stuff('void', [1.05, .74, 1.35], [.92, .87, .96], [.64, .5, .76], [.2, .15, .28], [.17, .14, .2], [.3, .28, .34]),
  relic: stuff('relic', [.72, 1.45, 1.3], [.88, 1, .96], [.5, .84, .77], [.2, .38, .37], [.42, .45, .45], [.5, .52, .5]),
}
export const OF_RACE: Record<RaceId, Stuff> = { human: STUFF.fire, swarm: STUFF.acid, meteor: STUFF.stone, radiant: STUFF.light, dark: STUFF.void }
/** What comes off somebody who is hit: sparks of steel, slime and bits of shell, splinters of stone, flakes of light. */
export const SKIN: Record<RaceId | 'neutral', Stuff> = { human: STUFF.steel, swarm: STUFF.acid, meteor: STUFF.stone, radiant: STUFF.light, dark: STUFF.steel, neutral: STUFF.steel }

export type Trail = 'smoke' | 'fire' | 'acid' | 'dust' | 'light' | 'void' | 'spark'
export interface Style {
  stuff: Stuff; hue: Rgb
  /** How much of its light is the colour of its side. Nothing for flames: orange and blue make pink, so they show it in their tail instead. */
  tint: number
  streak: number; long: number; wide: number; core: number; power: number
  body?: Body; size: number; mode: number; spin: number
  /** How far behind its middle the flame begins, and how far it sways to the sides, both in metres. */
  tail: number; sway: number
  trail?: Trail
  /** For what is there at once: how it is drawn and how wide. */
  beam: number; thick: number
  /** What a blade of it leaves in the air. */
  edge: number
}
const style = (kind: Stuff, hue: Rgb, part: Partial<Style> = {}): Style => ({ stuff: kind, hue, tint: .25, streak: TRACER, long: 1.8, wide: .12, core: .8, power: 1.5, size: .4, mode: 0, spin: 0, tail: 0, sway: 0, beam: LASER, thick: .16, edge: STEELY, ...part })
const { fire, steel, acid, stone, light, void: dark, relic } = STUFF
const STYLES: Record<Look, Style> = {
  tracer: style(steel, [1.5, 1.05, .5], { tint: .42, long: 2.4, wide: .075, core: .4 }),
  gatling: style(steel, [1.55, .95, .4], { tint: .34, long: 3, wide: .075, core: .45 }),
  shell: style(fire, [1.6, .85, .32], { tint: 0, streak: COMET, long: 1.9, wide: .24, body: 'shell', size: .42, tail: .2, trail: 'smoke', power: 1.1 }),
  missile: style(fire, [1.7, .95, .4], { tint: 0, streak: COMET, long: 1.25, wide: .19, body: 'missile', size: .6, tail: .46, sway: .16, trail: 'smoke', power: 1.5 }),
  grenade: style(fire, [1.5, .95, .4], { tint: .1, long: .8, wide: .12, body: 'grenade', size: .5, mode: 1, spin: 9, power: .5, trail: 'smoke' }),
  steel: style(steel, [1.35, 1.2, .95]),
  laser: style(steel, [.65, 1, 1.45], { tint: .5, thick: .1, power: 1.35 }),
  spine: style(acid, [.9, .6, 1.5], { long: 1.1, wide: .09, body: 'thorn', size: .52, spin: 16, power: .5 }),
  sting: style(acid, [.75, 1.4, .25], { long: 1.2, wide: .1, body: 'sting', size: .56, spin: 12, power: .65, trail: 'acid' }),
  acid: style(acid, [.36, .9, .11], { tint: .05, streak: GLOB, long: 1.3, wide: .3, trail: 'acid' }),
  claw: style(steel, [1, 1.3, .8], { edge: CLAWED }), horn: style(steel, [1.2, 1.1, .9], { edge: CLAWED }), jaw: style(acid, [.9, 1.4, .5], { edge: CLAWED }),
  stone: style(stone, [1, .8, .6], { long: 1, wide: .16, body: 'stone', size: .5, mode: 1, spin: 8, power: .22, trail: 'dust' }),
  rock: style(stone, [1.5, .72, .24], { tint: 0, streak: COMET, long: 1.7, wide: .42, body: 'boulder', size: 1.15, mode: 1, spin: 4, power: .55, trail: 'dust', edge: ROCKY }),
  lava: style(stone, [1.8, .8, .2], { tint: 0, streak: ORB, long: 1.4, wide: .3, body: 'magma', size: .45, mode: 1, spin: 5, trail: 'fire', beam: STREAM, thick: .3, power: 1.1 }),
  magma: style(stone, [1.8, .8, .2], { tint: 0, streak: COMET, long: 1.5, wide: .38, body: 'magma', size: .6, mode: 1, spin: 5, trail: 'fire', power: 1.1 }),
  comet: style(stone, [1.75, .92, .3], { tint: 0, streak: COMET, long: 3.2, wide: .4, body: 'magma', size: .46, mode: 1, spin: 7, trail: 'spark', power: 1.35 }),
  light: style(light, [1.55, 1.38, .85], { streak: LANCE, long: 1.5, wide: .1, core: 1, body: 'arrow', size: .5, beam: SUNBEAM, thick: .16, power: 1.15 }),
  blade: style(light, [1.5, 1.36, .88], { edge: SHINY }), wave: style(light, [1.5, 1.36, .85], { streak: CREST, long: .5, wide: .55, power: 1.1, trail: 'light' }),
  prism: style(light, [1.35, 1.35, 1.35], { beam: PRISM, thick: .24, tint: 0, power: 1.3 }),
  dawn: style(light, [1.75, 1.45, .8], { streak: COMET, long: 2, wide: .34, body: 'dawn', size: .7, mode: 1, spin: 4, trail: 'light', power: .9 }),
  feather: style(light, [1.55, 1.35, .8], { long: 1.3, wide: .1, body: 'feather', size: .58, spin: 9, sway: .1, trail: 'light', power: .8 }),
  nail: style(steel, [1.35, .9, .7], { long: 1.6, wide: .07, body: 'nail', size: .45, tint: .35, power: .95 }),
  saw: style(steel, [1.35, 1, .7]),
  dart: style(dark, [1.05, .8, 1.2], { long: 1.4, wide: .1, body: 'dart', size: .5, spin: 10, power: .9, trail: 'void' }),
  gravity: style(dark, [.9, .66, 1.15], { streak: ORB, long: .8, wide: .5, core: .2, body: 'void', size: .6, spin: 5, trail: 'void', beam: DRAG, thick: .34, power: .6 }),
  spark: style(dark, [1, .8, 1.45], { beam: ARC_, thick: .42, tint: .3, power: 1.2 }),
  relic: style(relic, [.65, 1.25, 1.12], { tint: .12, streak: LANCE, long: 1.4, wide: .12, power: 1.2 }),
  rail: style(steel, [.8, 1.1, 1.5], { tint: .4, streak: LANCE, long: 6, wide: .09, core: 1, beam: RAIL, thick: .2, power: 1.4 }),
  crystal: style(stone, [.85, 1.2, 1.3], { edge: GLASSY }), disc: style(light, [1.5, 1.3, .75], { streak: ORB, long: .9, wide: .4, core: .1, body: 'disc', size: .75, mode: -1, spin: 16, power: .4, trail: 'light' }),
  sun: style(light, [2, 1.65, .85], { beam: SUNBEAM, thick: .8, power: 1.5 }),
}
/** The same thing in the hands of another people: rockets of the Radiant are feathers, shells of the Dark are bars of black iron, and lightning out of a stalk is no machine's. */
const OTHERWISE: Partial<Record<string, Partial<Style>>> = {
  'radiant/missile': STYLES.feather,
  'dark/shell': { stuff: dark, hue: [1, .85, 1.15], streak: TRACER, long: 2.6, wide: .16, core: .2, power: .6, body: 'ingot', size: .75, tail: 0, spin: 3, trail: 'void' },
  'dark/blade': { stuff: dark, hue: [.95, .75, 1.2], edge: SHADOWY }, 'dark/steel': { hue: [1.15, 1.05, 1.15], edge: CLAWED },
  'swarm/spark': { stuff: acid, hue: [1.2, 1.25, .62], tint: .2 },
  'meteor/spark': { stuff: stone, hue: [1.7, .9, .3], tint: 0 },
}
/** Who fights with each weapon. */
const RACE_OF: (RaceId | 'neutral' | undefined)[] = Array.from(ARMS, (_, arm) => MAKER_OF[arm] >= 0 ? UNITS[MAKER_OF[arm]].race : undefined)
for (const race of RACES) for (const gun of [race.core.gun, ...race.builds.flatMap(build => build.gun ?? [])]) RACE_OF[armNumber(gun)] = race.id
const OF_ARM = Array.from(ARMS, ({ look }, arm): Style => { const other = OTHERWISE[`${RACE_OF[arm]}/${look}`]; return other ? { ...STYLES[look], ...other } : STYLES[look] })
/** By number of the weapon. */
export const styleOf = (arm: number): Style => OF_ARM[arm] ?? STYLES[ARMS[arm]?.look ?? 'tracer']
export const raceOf = (arm: number) => RACE_OF[arm]
export const styleFor = (look: Look) => STYLES[look]
