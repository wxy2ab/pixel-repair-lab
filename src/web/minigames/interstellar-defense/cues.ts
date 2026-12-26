// The cues of Interstellar Defense: what a blow sounds like depends on what it meets, and whoever is thrown, hooked, frozen
// or swallowed is heard as well. Yards, towers, tactics and places sound as they do in Star Claw.
import { bell, boom, chitter, chord, clank, crack, cue, CUES as STAR, glass, motor, rubble, splat, splinter, stone, thump, whoosh } from '../star-claw/cues'
import { air, tone, type Bed, type Cue } from '../star-claw/mixer'
import type { RaceId, Role } from './types'

/** What is taken over as it is. */
const shared = <Name extends keyof typeof STAR>(...names: Name[]) => Object.fromEntries(names.map(name => [name, STAR[name]])) as Record<Name, Cue>
const OWN = {
  // ---- weapons
  'gun:gatling': cue(0, { gap: .07, echo: .12, stray: .26 }, ...[0, .032, .066, .094].flatMap(at => [air('highpass', 2900, 1300, .7, .035, .06, at, { rise: .001 }), tone('triangle', 240, 85, .045, .05, at, { rise: .001 })])),
  'gun:grenade': cue(0, { gap: .2, echo: .2, stray: .16 }, tone('sine', 250, 88, .1, .09, 0, { rise: .002 }), air('bandpass', 900, 380, 1.6, .08, .07, 0, { rise: .002 })),
  'gun:sling': cue(0, { gap: .08, echo: .15, stray: .28 }, air('bandpass', 520, 1500, 1.6, .12, .05, 0, { rise: .07 }), tone('triangle', 640, 240, .055, .05, .07, { rise: .001 }), air('bandpass', 1700, 700, 2, .05, .04, .07, { rise: .001 })),
  'gun:magma': cue(1, { gap: .25, echo: .4, stray: .12 }, ...boom(.1, 0, .5, 70), air('bandpass', 520, 1700, .8, .5, .06, .02, { rise: .05, shake: [19, .5] })),
  'gun:palm': cue(0, { gap: .1, echo: .35, stray: .16 }, air('bandpass', 360, 920, 1, .18, .07, 0, { rise: .04 }), ...glass(.018, 659.3, .3, .02)),
  'gun:nail': cue(0, { gap: .045, echo: .08, stray: .24 }, air('bandpass', 2500, 1300, 2, .035, .07, 0, { rise: .001 }), tone('square', 420, 118, .045, .035, 0, { rise: .001, cut: 1800 }), air('highpass', 5200, 7000, .8, .09, .015, .03, { rise: .03 })),
  'gun:sting': cue(0, { gap: .08, echo: .1, stray: .24 }, tone('sawtooth', 270, 330, .09, .02, 0, { rise: .02, shake: [61, .8], cut: 2400 }), air('bandpass', 4200, 2600, 3, .04, .06, .05, { rise: .001 })),
  'gun:gravity': cue(1, { gap: .3, echo: .45, stray: .1 }, tone('sine', 66, 230, .3, .09, 0, { rise: .22 }), tone('sine', 470, 108, .4, .05, .24, { rise: .01, shake: [17, .5] }), air('bandpass', 300, 1200, 1.2, .3, .05, 0, { rise: .22 })),
  'gun:boulder': cue(2, { gap: .4, echo: .4, stray: .08 }, ...whoosh(.08, 230, 640, .45), ...rubble(.05, .1, 4, .3)),
  // ---- where shots come down
  pop: cue(0, { gap: .12, echo: .3, stray: .22 }, ...boom(.09, 0, .3, 128), air('highpass', 3600, 1500, .6, .06, .05, 0, { rise: .001 })),
  lava: cue(1, { gap: .16, echo: .35, stray: .16 }, ...boom(.12, 0, .6, 74), ...stone(.06, .02, .3), air('bandpass', 2600, 1100, 1.1, .9, .05, .06, { rise: .06, shake: [23, .7] })),
  implode: cue(1, { gap: .16, echo: .45, stray: .14 }, tone('sine', 58, 300, .16, .09, 0, { rise: .14 }), tone('sine', 240, 40, .4, .13, .16, { rise: .004 }), air('bandpass', 1900, 260, 1.2, .4, .08, .16, { rise: .004 })),
  burst: cue(1, { gap: .16, echo: .3, stray: .2 }, ...splat(.13, 0, .34), ...boom(.08, 0, .36, 118)),
  // ---- blows, and what they met
  'blow:steel': cue(0, { gap: .09, echo: .12, stray: .22 }, tone('sine', 170, 66, .1, .1, 0, { rise: .002 }), air('lowpass', 1100, 240, .6, .09, .08, 0, { rise: .001 }), ...clank(.022, .004, .7)),
  'blow:heavy': cue(1, { gap: .16, echo: .3, stray: .14 }, ...thump(.13), ...clank(.05, .006, .55), air('lowpass', 1500, 160, .6, .22, .08, 0, { rise: .001 })),
  'blow:blade': cue(0, { gap: .09, echo: .22, stray: .24 }, air('bandpass', 2300, 6200, 1.5, .1, .06, 0, { rise: .045 }), ...glass(.014, 2350, .22, .05)),
  'blow:claw': cue(0, { gap: .09, echo: .08, stray: .26 }, air('bandpass', 4200, 1200, 1.6, .06, .06, 0, { rise: .002 }), air('bandpass', 700, 300, 1.5, .07, .06, .02, { rise: .002 })),
  'blow:horn': cue(0, { gap: .12, echo: .15, stray: .2 }, tone('triangle', 210, 74, .11, .09, 0, { rise: .002 }), air('bandpass', 1250, 380, 1.6, .1, .08, 0, { rise: .002 }), ...chitter(.02, .16, .03)),
  'blow:stone': cue(0, { gap: .12, echo: .15, stray: .2 }, ...stone(.08, 0, .26)),
  'blow:crystal': cue(0, { gap: .12, echo: .3, stray: .2 }, tone('sine', 150, 60, .1, .07, 0, { rise: .002 }), ...splinter(.018, 4, .1)),
  /** Steel on a shield that holds. */
  'met:shield': cue(1, { gap: .08, echo: .35, stray: .2 }, air('bandpass', 2500, 1700, 4, .05, .1, 0, { rise: .001 }), ...bell(.024, 610, .34), tone('sine', 150, 70, .1, .07, 0, { rise: .002 })),
  /** A shield of energy takes the blow. */
  'met:halo': cue(0, { gap: .09, echo: .4, stray: .22 }, tone('sine', 1560, 1180, .16, .03, 0, { rise: .002, shake: [47, .5] }), air('highpass', 5600, 3600, .7, .07, .035, 0, { rise: .001 })),
  /** Right where it hurts: a small clear ping on top of the blow. */
  'met:weak': cue(0, { gap: .24, echo: .4, stray: .12 }, ...glass(.018, 1760, .24), tone('sine', 880, 1320, .07, .028, 0, { rise: .002 })),
  'met:wall': cue(0, { gap: .13, echo: .2, stray: .2 }, tone('sine', 112, 48, .14, .1, 0, { rise: .002 }), ...rubble(.045, .015, 3, .14)),
  ricochet: cue(0, { gap: .13, echo: .35, stray: .24 }, tone('sine', 2700, 1350, .2, .022, 0, { rise: .001 }), air('bandpass', 5200, 2600, 3, .05, .05, 0, { rise: .001 })),
  deflect: cue(1, { gap: .14, echo: .45, stray: .18 }, ...glass(.03, 1975, .3), air('bandpass', 3000, 7000, 1.6, .12, .05, .01, { rise: .05 })),
  boing: cue(2, { gap: .25, echo: .4, stray: .1 }, tone('sine', 180, 560, .16, .07, 0, { rise: .004 }), tone('sine', 560, 300, .2, .04, .14, { rise: .004, shake: [21, .7] }), ...glass(.02, 1320, .3, .02)),
  // ---- bodies in the air, and where they end up
  fling: cue(0, { gap: .14, echo: .15, stray: .22 }, air('bandpass', 420, 1250, 1, .26, .06, 0, { rise: .05 }), tone('sine', 190, 330, .16, .025, 0, { rise: .02 })),
  thud: cue(0, { gap: .1, echo: .12, stray: .24 }, tone('sine', 108, 40, .17, .12, 0, { rise: .003 }), air('lowpass', 620, 130, .7, .13, .1, 0, { rise: .002 })),
  /** One body bowls another over. */
  bowl: cue(1, { gap: .13, echo: .2, stray: .2 }, tone('triangle', 230, 96, .08, .09, 0, { rise: .002 }), air('bandpass', 1000, 420, 1.6, .06, .08, 0, { rise: .001 }), tone('triangle', 290, 130, .06, .055, .055, { rise: .002 }), air('bandpass', 1300, 600, 1.6, .05, .05, .055, { rise: .001 })),
  /** Against a wall. */
  smack: cue(1, { gap: .16, echo: .3, stray: .16 }, ...thump(.14), air('lowpass', 2100, 260, .6, .12, .11, 0, { rise: .001 }), ...rubble(.06, .04, 4, .25)),
  /** Over the edge: a whistle that gets lower and lower. */
  brink: cue(2, { gap: .5, echo: .55, stray: .14 }, tone('sine', 1250, 240, 1.15, .04, 0, { rise: .05, hold: .35 }), air('bandpass', 2300, 420, 2.4, 1.1, .035, 0, { rise: .08, hold: .3 })),
  // ---- skills
  leap: cue(0, { gap: .16, echo: .2, stray: .2 }, air('bandpass', 700, 2500, 1.1, .3, .07, 0, { rise: .09 }), tone('triangle', 130, 260, .12, .04, 0, { rise: .01 })),
  rush: cue(2, { gap: .7, echo: .3, stray: .12 }, ...[0, .11, .205, .285, .35].flatMap((at, i) => thump(.07 + i * .017, at)), air('bandpass', 320, 1150, .9, .55, .07, 0, { rise: .4 })),
  hurl: cue(2, { gap: .35, echo: .35, stray: .1 }, ...whoosh(.09, 280, 900, .5), ...thump(.09)),
  grab: cue(1, { gap: .25, echo: .2, stray: .14 }, ...clank(.05, 0, .6), tone('sine', 120, 210, .16, .06, 0, { rise: .01 })),
  quake: cue(2, { gap: .45, echo: .45, stray: .1 }, ...stone(.12, 0, .5), ...boom(.07, .01, .5, 70), ...rubble(.09, .06, 8, .65)),
  /** Feet that come down hard among the enemy. */
  stamp: cue(1, { gap: .16, echo: .25, stray: .18 }, tone('sine', 150, 62, .13, .09, 0, { rise: .002 }), air('bandpass', 1300, 380, 1.1, .12, .1, 0, { rise: .001 }), ...rubble(.05, .02, 3, .16)),
  /** The air itself hits everybody around. */
  pulse: cue(2, { gap: .4, echo: .45, stray: .12 }, tone('sine', 210, 62, .36, .13, 0, { rise: .004 }), air('bandpass', 260, 1500, .9, .32, .11, 0, { rise: .05 }), air('highpass', 5200, 2600, .7, .12, .03, 0, { rise: .002 })),
  /** The plates of a tank go off outwards. */
  plates: cue(1, { gap: .25, echo: .3, stray: .14 }, ...boom(.1, 0, .34, 96), ...clank(.05, .012, .62), air('highpass', 3200, 1400, .7, .09, .05, 0, { rise: .001 })),
  gust: cue(1, { gap: .2, echo: .5, stray: .12 }, air('bandpass', 320, 1700, .8, .5, .1, 0, { rise: .16, hold: .2 }), ...glass(.024, 440, .6, .03), ...glass(.018, 659.3, .5, .07)),
  hook: cue(2, { gap: .25, echo: .3, stray: .1 }, ...[0, .035, .07, .105, .14, .175].flatMap((at, i) => [air('bandpass', 2600 + i * 260, 2200 + i * 260, 6, .03, .07, at, { rise: .001 }), tone('triangle', 1050 + i * 90, 1000 + i * 90, .03, .025, at, { rise: .001 })]), ...clank(.09, .22, .85)),
  vortex: cue(3, { gap: .5, echo: .5, stray: .08 }, tone('sine', 46, 96, 1.3, .15, 0, { rise: .4, hold: .5, shake: [9, .5] }), air('bandpass', 2300, 210, 1.3, 1.25, .1, 0, { rise: .7, hold: .2 }), tone('sine', 720, 90, 1.1, .04, .05, { rise: .5, shake: [15, .6] })),
  dive: cue(1, { gap: .3, echo: .25, stray: .14 }, ...rubble(.09, 0, 7, .4), air('lowpass', 520, 120, .8, .5, .11, 0, { rise: .06, shake: [27, .6] })),
  surface: cue(2, { gap: .25, echo: .4, stray: .12 }, ...stone(.13, 0, .5), ...rubble(.09, .02, 9, .5), ...chitter(.05, .4, .08)),
  /** Time runs thick, then stands still. */
  stasis: cue(3, { gap: .5, echo: .7, stray: .06 }, tone('sine', 1240, 155, .85, .06, 0, { rise: .02, hold: .3, shake: [13, .6] }), tone('sine', 1860, 233, .8, .03, .02, { rise: .02, hold: .3, shake: [17, .6] }), ...glass(.035, 311, 1.2, .5), air('highpass', 7000, 2400, .7, .7, .03, 0, { rise: .1 })),
  pillar: cue(2, { gap: .3, echo: .4, stray: .1 }, air('lowpass', 170, 620, .9, .5, .13, 0, { rise: .4, shake: [31, .5] }), ...stone(.11, .4, .4), ...splinter(.016, 6, .35, .38, 1500)),
  hack: cue(2, { gap: .35, echo: .4, stray: .1 }, ...[1175, 660, 1480, 880, 1976, 740].map((hz, i) => tone('square', hz, hz, .04, .024, i * .05, { rise: .002, hold: .7, cut: 3600 })), tone('sawtooth', 110, 58, .4, .05, .3, { rise: .01, shake: [37, .8], cut: 900 })),
  cloak: cue(0, { gap: .5, echo: .4, stray: .16 }, tone('sine', 1250, 340, .24, .02, 0, { rise: .02 }), air('bandpass', 3600, 700, 1.4, .26, .035, 0, { rise: .03 })),
  reveal: cue(1, { gap: .3, echo: .35, stray: .14 }, tone('sine', 340, 1250, .09, .03, 0, { rise: .02 }), air('bandpass', 2600, 6600, 1.4, .12, .06, .04, { rise: .05 }), ...glass(.018, 2093, .25, .08)),
  mend: cue(0, { gap: .7, echo: .5, stray: .12 }, tone('sine', 880, 880, .3, .018, 0, { rise: .05, hold: .3 }), tone('sine', 1174.7, 1174.7, .36, .015, .1, { rise: .05, hold: .3 })),
  revive: cue(2, { gap: .5, echo: .65, stray: .06 }, ...chord(.026, [440, 587.3, 880, 1174.7], .6, .075), air('highpass', 5200, 8200, .7, .6, .014, .1, { rise: .35 })),
  split: cue(1, { gap: .16, echo: .35, stray: .2 }, ...stone(.07, 0, .24), ...splinter(.022, 6, .22, 0, 1700)),
  spark: cue(0, { gap: .1, echo: .25, stray: .2 }, tone('sawtooth', 1900, 260, .12, .03, 0, { rise: .001, shake: [70, .9], cut: 3600 }), air('highpass', 4800, 2400, .6, .1, .05, 0, { rise: .001, shake: [55, .8] })),
  setup: cue(1, { gap: .4, echo: .2, stray: .14 }, ...clank(.06, 0, .75), ...clank(.05, .12, .6), ...thump(.07, .13)),
  // ---- shields and domes that give way
  'halo:break': cue(1, { gap: .16, echo: .5, stray: .18 }, ...splinter(.02, 7, .18, 0, 2300), tone('sine', 1500, 240, .24, .045, 0, { rise: .002 })),
  'guard:break': cue(2, { gap: .35, echo: .4, stray: .12 }, air('highpass', 5200, 1500, .5, .07, .08, 0, { rise: .001 }), ...clank(.09, .01, .6), ...clank(.06, .13, .85), ...bell(.02, 420, .5)),
  'dome:hit': cue(0, { gap: .12, echo: .6, stray: .16 }, tone('sine', 392, 366, .5, .055, 0, { rise: .002, shake: [11, .5] }), tone('sine', 1174.7, 1100, .22, .018, 0, { rise: .002 }), air('highpass', 4600, 3000, .7, .08, .03, 0, { rise: .001 })),
  'dome:break': cue(3, { gap: .4, echo: .7 }, ...crack(.12, 0, .6), tone('sine', 520, 58, .9, .13, 0, { rise: .003 }), ...splinter(.026, 14, 1, .02, 1700), ...boom(.12, .02, 1, 60)),
  // ---- the yard and the radar
  retool: cue(3, { gap: .2, echo: .4 }, ...motor(.05, 190, 84, .4), ...clank(.08, .3, .8), ...motor(.05, 84, 240, .45, .4), ...clank(.09, .82, 1.1)),
  /** Out and back again. */
  radar: cue(2, { gap: 1.5, echo: .85 }, tone('sine', 1174.7, 1168, .8, .045, 0, { rise: .004 }), tone('sine', 2349.3, 2338, .3, .012, 0, { rise: .003 }), tone('sine', 1174.7, 1160, .5, .014, .55, { rise: .02 })),
  // ---- tactics of its own
  bastion: cue(3, { gap: .4, echo: .65 }, ...motor(.08, 55, 220, .6), tone('sine', 196, 392, .7, .08, .1, { rise: .5, hold: .3 }), ...chord(.045, [392, 587.3, 784, 1174.7], .9, .05, .55), ...thump(.18, .55)),
  gravitywell: cue(3, { gap: .4, echo: .6 }, tone('sine', 40, 110, 1.5, .2, 0, { rise: .5, hold: .5, shake: [8, .5] }), air('bandpass', 2600, 180, 1.2, 1.5, .12, 0, { rise: .9, hold: .1 }), ...splinter(.016, 12, 1, .1, 1900), ...stone(.16, 1.3, .5)),
  sanctuary: cue(3, { gap: .4, echo: .8 }, ...[293.7, 440, 587.3, 740, 880].map((hz, i) => tone('triangle', hz * .995, hz, 1.6, .04, i * .07, { rise: .4, hold: .5, shake: [5 + i * .4, .2] })), ...bell(.05, 880, 1.8, .4), air('highpass', 5600, 8400, .8, 1.1, .014, .2, { rise: .6 })),
  blackhole: cue(3, { gap: .4, echo: .65 }, ...motor(.1, 40, 120, 1.1), tone('sine', 660, 55, 1.2, .08, .1, { rise: .5, hold: .5, shake: [13, .5] }), air('bandpass', 2600, 240, 1.2, 1.2, .09, .1, { rise: .7 }), ...boom(.15, 1, .8, 48)),
} satisfies Record<string, Cue>
export const CUES = { ...OWN, ...shared(
  'gun:tracer', 'gun:snipe', 'gun:rocket', 'gun:flame', 'gun:shell', 'gun:laser', 'gun:acid', 'gun:spine', 'gun:spore', 'gun:gleam', 'gun:refract', 'gun:disc', 'gun:sunfall', 'gun:dartlet', 'gun:saw', 'gun:comet', 'gun:relic',
  'blast', 'splash', 'flash', 'crash', 'fall', 'squish', 'wreck', 'beast', 'dim', 'chip', 'shatter', 'crumble',
  'tower:gauss', 'tower:barrage', 'tower:lance', 'tower:shell', 'tower:nova', 'tower:spit', 'tower:gland', 'tower:lash', 'tower:boil', 'tower:plague', 'tower:pinray', 'tower:petal', 'tower:sunlance', 'tower:solar', 'tower:newsun',
  'tower:redhail', 'tower:quiver', 'tower:voidbeam', 'tower:longrail', 'tower:singularity', 'tower:starhail', 'tower:cometflock', 'tower:aurora', 'tower:gravity', 'tower:starfall',
  'hit:shell', 'hit:boil', 'hit:nova', 'hit:plague', 'hit:solar', 'hit:newsun', 'hit:longrail', 'hit:singularity', 'hit:gravity', 'hit:starfall',
  'volley', 'hatch', 'orbital', 'strike:orbital', 'droppods', 'overdrive', 'acidrain', 'strike:acidrain', 'eruption', 'pheromone', 'slime', 'sunstorm', 'strike:sunstorm', 'lightbridge', 'morningdew',
  'railstorm', 'strike:railstorm', 'shadowdrop', 'overclock', 'meteorrain', 'strike:meteorrain', 'shootingstars', 'blazeup',
  'order', 'march', 'capture', 'lost', 'taken', 'beaten', 'sally', 'siteup', 'gift:pulsar', 'gift:nano', 'gift:mercs', 'gift:wrecks', 'gift:skygun', 'gift:drones', 'gate',
  'build', 'upgrade', 'crown', 'coreup', 'sell', 'learn', 'omen:belt', 'strike:belt', 'strike:skygun', 'omen:flare', 'omen:dust', 'omen:ion', 'omen:bolt', 'omen:cargo', 'crate', 'coin', 'treasure', 'raze', 'rot', 'smash', 'cavein', 'turret', 'corefall',
  'takeoff', 'touchdown', 'start', 'alarm', 'storm', 'heart', 'victory', 'defeat') }
export type CueName = keyof typeof CUES

/** Brings the cues of this game to the loudness meant for them; measured, because filtered noise is far quieter than its gain says. */
const TRIM: Partial<Record<keyof typeof OWN, number>> = {
  // trim:begin
  'gun:gatling': 1.69, 'gun:grenade': 2.18, 'gun:sling': 4.51, 'gun:magma': 1.58, 'gun:palm': 4.1, 'gun:nail': 4.12, 'gun:sting': 8.54, 'gun:gravity': 1.41, 'gun:boulder': 9.84, pop: 1.66,
  lava: 1.34, implode: 1.29, burst: 1.52, 'blow:steel': 1.86, 'blow:heavy': 1.25, 'blow:blade': 3.64, 'blow:claw': 6.03, 'blow:horn': 2.22, 'blow:stone': 1.57, 'blow:crystal': 1.71,
  'met:shield': 2.83, 'met:halo': 2.71, 'met:weak': 3.03, 'met:wall': 1.65, ricochet: 3.55, deflect: 2.94, boing: 2.86, fling: 3.61, thud: 1.3, bowl: 3.29, smack: 1.31, brink: 1.28,
  leap: 4.09, rush: 1.13, hurl: 2.09, grab: 2.77, quake: 1.58, stamp: 2.37, pulse: 1.53, plates: 1.76, gust: 3.39, hook: 4.83, vortex: 1.12, dive: 8.71, surface: 1.63, stasis: 1.56, pillar: 1.83,
  hack: 2.23, cloak: 2.61, reveal: 3.17, mend: 1.32, revive: 1.96, split: 1.77, spark: 3.69, setup: 1.51, 'halo:break': 2.22, 'guard:break': 2.88, 'dome:hit': 1.74, 'dome:break': 1.12,
  retool: 3.03, radar: 1.52, bastion: 1.3, gravitywell: .97, sanctuary: 1.37, blackhole: 1.98,
  // trim:end
}
for (const name of Object.keys(OWN) as (keyof typeof OWN)[]) CUES[name].trim = TRIM[name] ?? 1

/** The towers of the five races, and what it is like where their shots land. */
export const TOWERS: Record<RaceId, Partial<Record<Role, readonly [shot: CueName, lands: CueName | null]>>> = {
  human: { rapid: ['tower:gauss', null], mortar: ['tower:shell', 'hit:shell'], beam: ['tower:lance', null], flak: ['tower:barrage', 'pop'], doom: ['tower:nova', 'hit:nova'] },
  swarm: { rapid: ['tower:spit', null], mortar: ['tower:boil', 'hit:boil'], beam: ['tower:lash', null], flak: ['tower:gland', 'splash'], doom: ['tower:plague', 'hit:plague'] },
  radiant: { rapid: ['tower:pinray', null], mortar: ['tower:solar', 'hit:solar'], beam: ['tower:sunlance', null], flak: ['tower:petal', 'flash'], doom: ['tower:newsun', 'hit:newsun'] },
  dark: { rapid: ['tower:redhail', null], mortar: ['tower:longrail', 'hit:longrail'], beam: ['tower:voidbeam', null], flak: ['tower:quiver', 'pop'], doom: ['tower:singularity', 'hit:singularity'] },
  meteor: { rapid: ['tower:starhail', null], mortar: ['tower:gravity', 'hit:gravity'], beam: ['tower:aurora', null], flak: ['tower:cometflock', 'crash'], doom: ['tower:starfall', 'hit:starfall'] },
}
export { BEDS, GALE, GRUMBLE } from '../star-claw/cues'
/** Hundreds of blows a second on armour, shells and stone. */
export const CLASH: Bed = [['bandpass', 1650, 3, .75, 11, .95], ['bandpass', 3300, 6, .5, 17, .95], ['bandpass', 520, 1.4, .5, 7.3, .85], ['lowpass', 260, .8, .4, 5.1, .7]]
/** What a place sounds like while nobody shoots: solar wind, dust, ice, fire, insects, crystals. */
export const PLACES: Readonly<Record<string, Bed>> = {
  causeway: [['lowpass', 130, .9, .7, .07, .5], ['bandpass', 640, 9, .3, .11, .9], ['bandpass', 1270, 14, .2, .17, .95]],
  crater: [['bandpass', 380, 1, .9, .13, .7], ['bandpass', 1500, 1.4, .25, .29, .9], ['lowpass', 150, .8, .45, .09, .5]],
  glacier: [['bandpass', 900, 5, .8, .11, .85], ['bandpass', 2100, 7, .35, .19, .95], ['lowpass', 180, .8, .4, .13, .6]],
  anvil: [['lowpass', 160, 1.1, .9, .21, .6], ['bandpass', 340, 1.6, .5, 1.7, .8], ['bandpass', 2600, 2, .12, 7.9, .95]],
  canopy: [['bandpass', 4300, 16, .7, 8.7, .95], ['bandpass', 3100, 14, .55, 6.1, .95], ['bandpass', 760, 2, .35, .23, .8], ['lowpass', 200, .8, .35, .17, .5]],
  shards: [['bandpass', 2350, 38, 1.1, .37, .95], ['bandpass', 3140, 42, .9, .53, .95], ['bandpass', 520, 1.2, .5, .12, .7], ['lowpass', 130, .9, .6, .08, .5]],
}
