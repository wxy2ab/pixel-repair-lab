// What time of day it is, what the weather does, and how that colours a region.
import type { Biome, Mood, Weather } from '../../hero-towers/types'
import { hex, mix, type Rgb, rgb } from './chart'
import type { Finish, Stage } from './stage'

/** The air over a region at noon: sun, sky from above, light thrown back by the soil, and what the distance fades into. */
const AIR: Record<Biome, readonly [sun: number, sky: number, soil: number, haze: number]> = {
  meadow: [0xfff0d4, 0xc4dcf6, 0x66743c, 0xc6dcd2], desert: [0xffe9c2, 0xd9dff0, 0xa8824e, 0xecd6ac], snow: [0xf6f4f0, 0xc2d8f4, 0x9cb0c4, 0xd2e0ee], swamp: [0xf2ecd0, 0xb2c6b8, 0x55603a, 0x9aa68a],
  volcano: [0xffdcbc, 0xc09a90, 0x6a3a2c, 0x70504a], shadow: [0xe4daff, 0xa49cd8, 0x423a5e, 0x4c4668], crystal: [0xf4ecff, 0xb8b4ec, 0x5a5488, 0x74729e], storm: [0xeef2fa, 0xb2c2d4, 0x5c6850, 0x98a6b2],
}
interface Hour { sun: readonly [number, number]; sky: readonly [number, number]; soil: readonly [number, number]; haze: readonly [number, number]; way: readonly [number, number, number]; strength: number; air: number; dark: number; finish: Finish }
const HOURS: Record<Mood, Hour> = {
  morning: { sun: [0xffcf9e, .55], sky: [0xd6dcf4, .3], soil: [0x8a6a50, .2], haze: [0xf6e0cc, .45], way: [-30, 24, 16], strength: 1.12, air: 1, dark: .12, finish: { exposure: 1.04, contrast: 1.13, bloom: .42, vignette: [1.3, .14, .08, .04] } },
  day: { sun: [0xffffff, 0], sky: [0xffffff, 0], soil: [0, 0], haze: [0xffffff, 0], way: [-18, 32, 22], strength: 1.18, air: 1, dark: 0, finish: { exposure: 1, contrast: 1.14, bloom: .36, vignette: [1.1, .05, .05, .06] } },
  golden: { sun: [0xffa650, .66], sky: [0xbcc0ec, .34], soil: [0x8a5a34, .3], haze: [0xf4c890, .5], way: [26, 17, 12], strength: 1.3, air: .9, dark: .22, finish: { exposure: 1.03, contrast: 1.16, bloom: .5, vignette: [1.7, .2, .09, .02] } },
  dusk: { sun: [0xffa674, .62], sky: [0x9c98cc, .45], soil: [0x5a4a50, .42], haze: [0x9a8494, .52], way: [30, 14, -4], strength: 1.12, air: .82, dark: .6, finish: { exposure: 1.02, contrast: 1.16, bloom: .6, vignette: [2, .12, .05, .18] } },
  night: { sun: [0xc2ceea, .66], sky: [0x8a99c0, .52], soil: [0x3e4858, .5], haze: [0x2a344a, .72], way: [-14, 26, -10], strength: 1.04, air: .92, dark: 1, finish: { exposure: 1.16, contrast: 1.18, bloom: .75, vignette: [2.3, .01, .02, .07] } },
}
/** How pale the ground is, from 0 to 1: what glows has to be drawn otherwise on snow than on grass. */
const PALE: Partial<Record<Biome, number>> = { snow: .75, desert: .45 }
/** Cloth of the kingdom and of those who come for it: a deep blue, and the red of old bricks. */
export const sides = (light: Stage['light']) => { light.side(0, '#315490', '#8fd0f0'); light.side(1, '#74301f', '#f0a868') }
export interface Climate { dark: number; rain: boolean; snow: boolean; mist: boolean; storm: boolean }
const css = (c: Rgb) => '#' + hex(c).toString(16).padStart(6, '0')
export function climate(stage: Stage, biome: Biome, mood: Mood, weather: readonly Weather[]): Climate {
  const { light } = stage, air = AIR[biome], hour = HOURS[mood], rain = weather.includes('rain'), snow = weather.includes('snow'), mist = weather.includes('mist'), blend = (k: 0 | 1 | 2 | 3, [to, much]: readonly [number, number]) => mix(rgb(air[k]), rgb(to), much), dim = (c: Rgb, by: number): Rgb => [c[0] * by, c[1] * by, c[2] * by]
  let sun = blend(0, hour.sun), sky = dim(blend(1, hour.sky), hour.air), haze = blend(3, hour.haze); const soil = dim(blend(2, hour.soil), hour.air)
  if (rain) { sun = mix(sun, [.72, .78, .88], .5); sky = mix(sky, [.55, .62, .72], .35); haze = mix(haze, [.5, .56, .64], .35) }
  sides(light); light.mood({ sun: css(sun), sky: css(sky), ground: css(soil), haze: css(haze), way: [...hour.way], strength: hour.strength * (rain ? .72 + .16 * hour.dark : mist ? .84 : 1) })
  // Snow lies thinly wherever it falls, rain darkens everything, ash dulls it.
  light.weather.set(biome === 'snow' ? snow ? .5 : .28 : snow ? .3 : 0, rain ? .85 : mist ? .15 : 0, weather.includes('ash') ? .5 : 0, hour.dark); light.wind.set(.8, .45, biome === 'storm' ? 1.9 : rain ? 1.5 : biome === 'desert' ? 1.2 : .9, rain || mist ? 0 : { morning: .3, day: .42, golden: .34, dusk: .16, night: 0 }[mood] * (biome === 'desert' ? .5 : biome === 'volcano' || biome === 'shadow' ? .6 : 1))
  light.mist.set(mist ? .4 : weather.includes('steam') ? .24 : weather.includes('sand') ? .18 : 0, weather.includes('sand') ? 1.2 : 1, 0, 0)
  stage.clear = mist ? 32 : rain ? 40 : 52; light.air.y = mist ? .013 : rain ? .011 : .0085; light.air.z = (PALE[biome] ?? 0) * (1 - hour.dark); stage.finish(hour.finish)
  return { dark: hour.dark, rain, snow: snow || biome === 'snow', mist, storm: biome === 'storm' }
}
