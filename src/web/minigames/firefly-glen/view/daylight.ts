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
  sky.uShow.value = 0; look.uHush.value = 0; if (moon) sky.uDisc.value.setRGB(3.2, 3.5, 4.2); else blend(sky.uDisc.value, a.sun, b.sun, s, 4)
  sky.uDisc.value.multiplyScalar(1 - air.grey * .85)
  cool.copy(sky.uEdge.value); look.uHaze.value.set(cool.r, cool.g, cool.b, .38 + air.mist * 1.5 + air.grey * .25)
}

// ---- The light a god brings along ---------------------------------------------------------------------------------------
type Mood = Omit<Moment, 'h'> & { /** Stars and northern lights. */ stars: number; aurora: number; /** How thick the air is. */ haze: number }
/** A pink morning, an emerald night, an hour of gold and a blue dusk under northern lights: whatever the time of day, a visit looks its best. */
const MOODS: readonly Mood[] = [
  { sun: [2.75, 2.12, 1.62], dir: [-.56, .5, .58], sky: [.36, .47, .7], bounce: [.3, .22, .2], top: [.06, .33, .95], edge: [.86, .9, 1.02], lit: [1.2, .88, .92], dark: [.66, .48, .74], night: 0, exposure: .6, stars: 0, aurora: 0, haze: .1 },
  { sun: [.22, .42, .5], dir: [-.42, .74, .46], sky: [.07, .165, .2], bounce: [.045, .095, .07], top: [.008, .028, .07], edge: [.055, .17, .2], lit: [.16, .34, .36], dark: [.028, .07, .1], night: .94, exposure: 1, stars: 1.5, aurora: 0, haze: .42 },
  { sun: [2.9, 1.72, .66], dir: [-.76, .44, .34], sky: [.38, .4, .5], bounce: [.36, .22, .1], top: [.06, .3, .62], edge: [1.18, .82, .46], lit: [1.24, .82, .42], dark: [.52, .34, .36], night: 0, exposure: .6, stars: 0, aurora: 0, haze: .13 },
  { sun: [.27, .4, .8], dir: [-.42, .74, .46], sky: [.088, .15, .35], bounce: [.08, .11, .22], top: [.012, .026, .14], edge: [.17, .28, .58], lit: [.42, .56, .9], dark: [.1, .14, .34], night: .8, exposure: .94, stars: 1.1, aurora: 1.7, haze: .3 },
]
const toward = (c: THREE.Color, to: RGB, k: number, by = 1) => { c.r += (to[0] * by - c.r) * k; c.g += (to[1] * by - c.g) * k; c.b += (to[2] * by - c.b) * k }, bent = new THREE.Vector3()
/** Bends the light of the hour towards that of a god, `k` 0 to 1. Call right after `setDaylight`. */
export function setMood(look: Look, sky: SkyLook, god: number, k: number) {
  if (k <= 0) return; const m = MOODS[god]
  toward(look.uSunCol.value, m.sun, k); toward(look.uSky.value, m.sky, k); toward(look.uBounce.value, m.bounce, k); toward(sky.uTop.value, m.top, k); toward(sky.uEdge.value, m.edge, k); toward(sky.uCloudLit.value, m.lit, k); toward(sky.uCloudDark.value, m.dark, k)
  look.uSun.value.lerp(bent.set(...m.dir).normalize(), k).normalize(); const to = (u: { value: number }, v: number) => { u.value += (v - u.value) * k }; to(look.uNight, m.night); to(look.uExposure, m.exposure); to(look.uWet, 0); look.uCloud.value.z += (.12 - look.uCloud.value.z) * k
  sky.uShow.value = k; look.uHush.value = k * [0, .26, 0, .42][god]; to(sky.uStars, m.stars); to(sky.uAurora, m.aurora); if (m.night > .5) toward(sky.uDisc.value, [3.2, 3.5, 4.2], k); else toward(sky.uDisc.value, m.sun, k, 4); if (k > .5) sky.uMoon.value = m.night > .5 ? 1 : 0
  const h = look.uHaze.value; h.x += (m.edge[0] - h.x) * k; h.y += (m.edge[1] - h.y) * k; h.z += (m.edge[2] - h.z) * k; h.w += (m.haze - h.w) * k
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
type Pair = readonly [RGB, RGB]
/** What the gods of the four seasons turn the leaves into for a while: a sea of blossom, deep emerald, gold leaf, and hoarfrost like glass. */
const BLESSED: readonly Record<Leaf, Pair>[] = [
  { oak: [c(.6, .13, .25), c(.84, .33, .46)], birch: [c(.8, .46, .54), c(.93, .74, .77)], blossom: [c(.72, .2, .34), c(.9, .47, .57)], violet: [c(.46, .2, .6), c(.7, .42, .8)], maple: [c(.6, .06, .17), c(.8, .2, .32)], pine: [c(.05, .15, .1), c(.42, .2, .27)], willow: [c(.78, .33, .43), c(.93, .62, .67)], great: [c(.55, .1, .23), c(.9, .38, .5)], bush: [c(.66, .2, .34), c(.88, .5, .6)], reed: [c(.42, .42, .16), c(.62, .5, .3)] },
  { oak: [c(.04, .23, .06), c(.12, .37, .08)], birch: [c(.1, .34, .08), c(.23, .46, .12)], blossom: [c(.06, .28, .085), c(.17, .42, .1)], violet: [c(.1, .26, .36), c(.22, .46, .56)], maple: [c(.07, .28, .07), c(.17, .4, .09)], pine: [c(.018, .15, .085), c(.05, .23, .11)], willow: [c(.12, .36, .1), c(.24, .48, .14)], great: [c(.03, .24, .07), c(.12, .43, .1)], bush: [c(.05, .24, .06), c(.13, .34, .09)], reed: [c(.12, .34, .09), c(.24, .42, .12)] },
  { oak: [c(.74, .34, .03), c(.92, .52, .06)], birch: [c(.94, .56, .05), c(1, .74, .15)], blossom: [c(.82, .3, .05), c(.94, .5, .09)], violet: [c(.66, .2, .26), c(.84, .4, .3)], maple: [c(.78, .13, .03), c(.92, .33, .05)], pine: [c(.16, .18, .05), c(.34, .3, .07)], willow: [c(.86, .62, .09), c(.96, .77, .19)], great: [c(.72, .3, .02), c(.97, .53, .05)], bush: [c(.7, .34, .045), c(.88, .52, .09)], reed: [c(.7, .52, .15), c(.84, .66, .24)] },
  { oak: [c(.4, .56, .76), c(.68, .8, .92)], birch: [c(.42, .58, .8), c(.66, .78, .94)], blossom: [c(.42, .5, .8), c(.68, .74, .95)], violet: [c(.5, .5, .82), c(.76, .74, .96)], maple: [c(.48, .58, .8), c(.76, .82, .95)], pine: [c(.16, .36, .46), c(.46, .66, .78)], willow: [c(.42, .6, .8), c(.68, .82, .95)], great: [c(.19, .36, .72), c(.46, .68, .98)], bush: [c(.38, .56, .72), c(.66, .8, .9)], reed: [c(.5, .62, .72), c(.72, .82, .9)] },
]
/** The flowering boughs of the great tree keep apart from its leaves: nearly white, like small lamps, red, and like fresh snow. */
const BLOOM: readonly Pair[] = [[c(.96, .7, .78), c(1, .9, .92)], [c(1, .78, .26), c(1, .93, .56)], [c(.86, .2, .04), c(.98, .42, .07)], [c(.82, .92, 1), c(.96, .98, 1)]]
/** Garden flowers keep their own colours, seen through that of the season. */
const GRACE: readonly Pair[] = [[c(.86, .58, .68), c(1.08, .84, .94)], [c(.46, .74, .46), c(.7, .98, .62)], [c(.9, .58, .2), c(1.1, .82, .36)], [c(.36, .5, .76), c(.54, .67, .9)]]
export type SeasonLook = GroundTints & { leaves: Record<Leaf, [THREE.Color, THREE.Color]>; /** The same leaves under a blessing, and the blossom of the great tree. */ blessed: Record<Leaf | 'bloom' | 'grace', [THREE.Color, THREE.Color]>; bare: number }
export function setBlessing(into: SeasonLook, season: number) { for (const n of [0, 1] as const) { into.blessed.bloom[n].setRGB(...BLOOM[season][n]); into.blessed.grace[n].setRGB(...GRACE[season][n]) } for (const [k, pair] of Object.entries(BLESSED[season])) for (const n of [0, 1] as const) into.blessed[k as Leaf][n].setRGB(...pair[n]) }
const pairs = () => Object.fromEntries(Object.keys(SEASONS[0].leaves).map(k => [k, [new THREE.Color(), new THREE.Color()]])) as SeasonLook['leaves']
export const seasonLook = (): SeasonLook => ({ grassA: new THREE.Color(), grassB: new THREE.Color(), grassC: new THREE.Color(), flowers: new THREE.Color(), soil: new THREE.Color(), crops: new THREE.Color(), bare: 0,
  leaves: pairs(), blessed: { ...pairs(), bloom: [new THREE.Color(), new THREE.Color()], grace: [new THREE.Color(), new THREE.Color()] } })
/** `year` runs from 0 to 4: the whole number is the season, and the change happens around its start and end. */
export function setSeason(into: SeasonLook, year: number) {
  const at = ((year % 4) + 4) % 4, i = Math.floor(at), t = at - i, turn = t < .16 ? .5 + t / .32 : t > .84 ? (t - .84) / .32 : -1
  const from = SEASONS[t < .16 ? (i + 3) % 4 : i], to = SEASONS[t > .84 ? (i + 1) % 4 : i], k = turn < 0 ? 1 : turn, s = k * k * (3 - 2 * k)
  for (const key of ['grassA', 'grassB', 'grassC', 'flowers', 'soil', 'crops'] as const) blend(into[key], from[key], to[key], s)
  for (const key of Object.keys(into.leaves) as Leaf[]) for (const n of [0, 1] as const) blend(into.leaves[key][n], from.leaves[key][n], to.leaves[key][n], s)
  into.bare = mix(from.bare, to.bare, s)
}
