// Sun, moon and sky through the day and the colours of the four seasons. Everything is mixed between a few set moments.
import * as THREE from 'three'
import type { GroundTints } from './ground'
import type { Look } from './look'
import type { SkyLook } from './sky'

type RGB = readonly [number, number, number]
type Moment = { h: number; sun: RGB; dir: RGB; sky: RGB; bounce: RGB; top: RGB; edge: RGB; lit: RGB; dark: RGB; night: number; exposure: number }
const NIGHT: Omit<Moment, 'h'> = { sun: [.17, .27, .56], dir: [-.42, .74, .46], sky: [.062, .1, .25], bounce: [.04, .05, .11], top: [.008, .016, .055], edge: [.05, .075, .17], lit: [.17, .23, .42], dark: [.03, .042, .11], night: 1, exposure: .92 }
const DAY: readonly Moment[] = [
  { h: 0, ...NIGHT }, { h: 4.3, ...NIGHT },
  { h: 5.4, sun: [.95, .46, .34], dir: [.95, .15, .22], sky: [.25, .27, .46], bounce: [.15, .12, .14], top: [.09, .15, .37], edge: [.9, .5, .44], lit: [.86, .55, .52], dark: [.2, .2, .4], night: .35, exposure: .78 },
  { h: 6.6, sun: [2.05, 1.2, .68], dir: [.9, .32, .3], sky: [.38, .43, .6], bounce: [.24, .19, .16], top: [.17, .32, .63], edge: [1, .76, .6], lit: [1.05, .82, .68], dark: [.44, .48, .7], night: 0, exposure: .68 },
  { h: 9, sun: [2.35, 1.86, 1.32], dir: [.66, .6, .42], sky: [.42, .53, .72], bounce: [.26, .22, .16], top: [.15, .36, .72], edge: [.68, .82, .92], lit: [.98, .95, .9], dark: [.5, .63, .84], night: 0, exposure: .62 },
  { h: 12.5, sun: [2.4, 2.08, 1.66], dir: [.12, .86, .5], sky: [.44, .56, .76], bounce: [.27, .23, .16], top: [.13, .35, .74], edge: [.66, .82, .94], lit: [1, .98, .95], dark: [.52, .66, .87], night: 0, exposure: .6 },
  { h: 15.8, sun: [2.4, 1.88, 1.28], dir: [-.62, .58, .4], sky: [.43, .53, .7], bounce: [.28, .22, .15], top: [.16, .36, .7], edge: [.76, .84, .88], lit: [1.02, .94, .85], dark: [.52, .62, .82], night: 0, exposure: .62 },
  { h: 17.7, sun: [2.3, 1.2, .56], dir: [-.9, .3, .16], sky: [.38, .39, .56], bounce: [.3, .2, .14], top: [.2, .32, .6], edge: [1.12, .72, .45], lit: [1.14, .76, .54], dark: [.42, .38, .6], night: .06, exposure: .66 },
  { h: 19, sun: [1.05, .42, .33], dir: [-.95, .13, .06], sky: [.24, .24, .46], bounce: [.17, .12, .14], top: [.08, .12, .34], edge: [.82, .38, .4], lit: [.76, .42, .5], dark: [.17, .16, .38], night: .55, exposure: .76 },
  { h: 20.4, ...NIGHT, sun: [.17, .24, .5], edge: [.12, .11, .25] }, { h: 24, ...NIGHT },
]
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const blend = (into: THREE.Color, a: RGB, b: RGB, t: number, k = 1) => into.setRGB(mix(a[0], b[0], t) * k, mix(a[1], b[1], t) * k, mix(a[2], b[2], t) * k)

export type Air = { /** 0 clear, 1 heavy cloud. */ grey: number; mist: number; snow: number; wet: number; aurora: number }
const cool = new THREE.Color(), grey = new THREE.Color()
export function setDaylight(look: Look, sky: SkyLook, hour: number, air: Air) {
  let i = 0; while (i < DAY.length - 2 && DAY[i + 1].h <= hour) i++
  const a = DAY[i], b = DAY[i + 1], t = Math.max(0, Math.min(1, (hour - a.h) / (b.h - a.h))), s = t * t * (3 - 2 * t), dull = (1 - air.grey * .72) * (1 - air.snow * .16)
  blend(look.uSunCol.value, a.sun, b.sun, s, dull); blend(look.uSky.value, a.sky, b.sky, s, 1 + air.grey * .22); blend(look.uBounce.value, a.bounce, b.bounce, s, 1 + air.snow * .5)
  // The sun crosses the sky; at the change to moonlight the light is weak enough to jump.
  const moon = hour < 4.9 || hour > 19.75, dir = look.uSun.value
  if (moon) dir.set(...NIGHT.dir)
  else dir.set(mix(a.dir[0], b.dir[0], a.night === 1 ? 1 : b.night === 1 ? 0 : t), mix(a.dir[1], b.dir[1], a.night === 1 ? 1 : b.night === 1 ? 0 : t), mix(a.dir[2], b.dir[2], a.night === 1 ? 1 : b.night === 1 ? 0 : t))
  dir.normalize()
  blend(sky.uTop.value, a.top, b.top, s); blend(sky.uEdge.value, a.edge, b.edge, s); blend(sky.uCloudLit.value, a.lit, b.lit, s); blend(sky.uCloudDark.value, a.dark, b.dark, s)
  const l = sky.uEdge.value.r * .3 + sky.uEdge.value.g * .5 + sky.uEdge.value.b * .2; grey.setRGB(l * .78, l * .84, l * .92)
  for (const c of [sky.uTop.value, sky.uEdge.value, sky.uCloudLit.value]) c.lerp(grey, air.grey * .7)
  look.uNight.value = mix(a.night, b.night, s); look.uExposure.value = mix(a.exposure, b.exposure, s) * (1 + air.grey * .1) * (1 - air.snow * .14)
  look.uSnow.value = air.snow; look.uWet.value = air.wet; look.uCloud.value.z = .16 + air.grey * .5
  sky.uMoon.value = moon ? 1 : 0; sky.uStars.value = Math.max(0, look.uNight.value - .4) / .6 * (1 - air.grey * .9); sky.uAurora.value = air.aurora * look.uNight.value
  if (moon) sky.uDisc.value.setRGB(3.2, 3.5, 4.2); else blend(sky.uDisc.value, a.sun, b.sun, s, 4)
  sky.uDisc.value.multiplyScalar(1 - air.grey * .85)
  cool.copy(sky.uEdge.value); look.uHaze.value.set(cool.r, cool.g, cool.b, .38 + air.mist * 1.5 + air.grey * .25)
}

// ---- Seasons ---------------------------------------------------------------------------------------------------------
const c = (r: number, g: number, b: number): RGB => [r, g, b]
/** Colours of ground and leaves in the middle of spring, summer, autumn and winter. */
export type Leaf = 'oak' | 'birch' | 'blossom' | 'violet' | 'maple' | 'pine' | 'willow' | 'great' | 'bush' | 'reed'
type Season = Record<keyof GroundTints, RGB> & { leaves: Record<Leaf, readonly [RGB, RGB]>; bare: number }
const SEASONS: readonly Season[] = [
  { grassA: c(.185, .265, .082), grassB: c(.105, .2, .068), grassC: c(.32, .34, .125), flowers: c(.95, .62, .72), soil: c(.2, .115, .065), crops: c(.24, .42, .08), bare: 0,
    leaves: { oak: [c(.105, .215, .055), c(.185, .29, .08)], birch: [c(.2, .3, .08), c(.29, .36, .12)], blossom: [c(.74, .29, .39), c(.86, .52, .57)], violet: [c(.3, .2, .62), c(.54, .42, .84)], maple: [c(.24, .28, .08), c(.34, .27, .1)], pine: [c(.05, .14, .078), c(.08, .18, .09)], willow: [c(.2, .3, .09), c(.28, .36, .12)], great: [c(.17, .3, .075), c(.29, .38, .11)], bush: [c(.115, .215, .06), c(.18, .27, .085)], reed: [c(.24, .36, .09), c(.33, .4, .13)] } },
  { grassA: c(.14, .228, .068), grassB: c(.072, .163, .058), grassC: c(.3, .295, .11), flowers: c(.95, .72, .2), soil: c(.21, .125, .07), crops: c(.5, .42, .08), bare: 0,
    leaves: { oak: [c(.075, .18, .05), c(.135, .24, .07)], birch: [c(.15, .26, .075), c(.23, .32, .1)], blossom: [c(.1, .215, .065), c(.17, .27, .085)], violet: [c(.15, .19, .42), c(.29, .35, .58)], maple: [c(.115, .215, .065), c(.19, .26, .08)], pine: [c(.035, .115, .066), c(.06, .15, .077)], willow: [c(.15, .265, .085), c(.22, .32, .105)], great: [c(.1, .24, .08), c(.19, .33, .105)], bush: [c(.08, .185, .055), c(.145, .245, .075)], reed: [c(.16, .3, .08), c(.26, .34, .1)] } },
  { grassA: c(.29, .265, .06), grassB: c(.19, .22, .05), grassC: c(.46, .34, .1), flowers: c(.78, .42, .62), soil: c(.2, .11, .06), crops: c(.62, .33, .06), bare: .12,
    leaves: { oak: [c(.5, .22, .04), c(.6, .34, .07)], birch: [c(.74, .5, .08), c(.8, .6, .16)], blossom: [c(.62, .16, .07), c(.7, .3, .1)], violet: [c(.4, .08, .26), c(.6, .2, .4)], maple: [c(.62, .085, .035), c(.72, .2, .05)], pine: [c(.045, .13, .06), c(.075, .17, .07)], willow: [c(.6, .46, .1), c(.68, .54, .16)], great: [c(.62, .42, .07), c(.76, .56, .13)], bush: [c(.36, .2, .05), c(.5, .28, .07)], reed: [c(.5, .38, .15), c(.6, .46, .2)] } },
  { grassA: c(.24, .235, .12), grassB: c(.17, .19, .1), grassC: c(.36, .31, .17), flowers: c(.86, .9, .95), soil: c(.17, .11, .075), crops: c(.3, .3, .16), bare: 1,
    leaves: { oak: [c(.3, .18, .09), c(.36, .24, .12)], birch: [c(.4, .32, .2), c(.46, .38, .24)], blossom: [c(.34, .22, .18), c(.4, .28, .22)], violet: [c(.3, .23, .33), c(.37, .3, .42)], maple: [c(.32, .16, .1), c(.38, .22, .13)], pine: [c(.035, .115, .07), c(.06, .15, .085)], willow: [c(.42, .36, .2), c(.5, .43, .26)], great: [c(.36, .32, .2), c(.52, .47, .32)], bush: [c(.2, .19, .1), c(.28, .24, .13)], reed: [c(.44, .37, .22), c(.5, .43, .28)] } },
]
export type SeasonLook = GroundTints & { leaves: Record<Leaf, [THREE.Color, THREE.Color]>; bare: number }
export const seasonLook = (): SeasonLook => ({ grassA: new THREE.Color(), grassB: new THREE.Color(), grassC: new THREE.Color(), flowers: new THREE.Color(), soil: new THREE.Color(), crops: new THREE.Color(), bare: 0,
  leaves: Object.fromEntries(Object.keys(SEASONS[0].leaves).map(k => [k, [new THREE.Color(), new THREE.Color()]])) as SeasonLook['leaves'] })
/** `year` runs from 0 to 4: the whole number is the season, and the change happens around its start and end. */
export function setSeason(into: SeasonLook, year: number) {
  const at = ((year % 4) + 4) % 4, i = Math.floor(at), t = at - i, turn = t < .16 ? .5 + t / .32 : t > .84 ? (t - .84) / .32 : -1
  const from = SEASONS[t < .16 ? (i + 3) % 4 : i], to = SEASONS[t > .84 ? (i + 1) % 4 : i], k = turn < 0 ? 1 : turn, s = k * k * (3 - 2 * k)
  for (const key of ['grassA', 'grassB', 'grassC', 'flowers', 'soil', 'crops'] as const) blend(into[key], from[key], to[key], s)
  for (const key of Object.keys(into.leaves) as Leaf[]) for (const n of [0, 1] as const) blend(into.leaves[key][n], from.leaves[key][n], to.leaves[key][n], s)
  into.bare = mix(from.bare, to.bare, s)
}
