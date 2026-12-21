// What each building looks like: a handful of models put together, growing with its level.
import type { Dye, Part } from './kit'

type Vec = readonly [number, number, number]
/** Where the moving top of a tower model sits, in model units. */
const HEAD: Record<string, Vec> = { archer: [0, 1.95, 0], cannon: [0, 1.25, 0], bomb: [0, 1.15, 0], quake: [0, 1.8, 0], fire: [0, 2, 0], ballista: [0, 1.6, 0],
  elemental: [0, 2.4, 0], outriders: [0, 1.66, -.1], sentinel: [0, 2.35, 0], watchtower: [0, 1.9, 0], mage: [0, 2.6, 0] }
/** A tower-defense tower grown to a building of the given level. */
function tower(m: string, level: number, s: number, dye: Dye, r: number, at: Vec = [0, 0, 0]): Part[] {
  const parts: Part[] = [{ m, s, dye, r, at, j: ['base', 'trim', ...['tier2', 'tier3', 'tier4'].slice(0, level - 1), ...(level >= 4 ? ['master'] : [])] }]
  const head = HEAD[m]
  if (head) parts.push({ m, s, dye, r, at: [at[0] + head[0] * s, at[1] + head[1] * s, at[2] + head[2] * s], j: ['head'] })
  return parts
}
const banners = (dye: Dye, level: number, x = 1.75, z = -1.1, s = .95): Part[] => [
  { m: 'standard', dye, s, at: [x, 0, z] }, ...(level > 1 ? [{ m: 'standard', dye, s, at: [-x, 0, z] } as Part] : []), ...(level > 3 ? [{ m: 'standard', dye, s: s * 1.2, at: [0, 0, z - .8] } as Part] : [])]

export const PREFABS: Record<string, (level: number) => Part[]> = {
  // ---- the blue camp
  talons: level => [
    { m: 'tent', s: 1.3, dye: 'bluecloth', at: [-.95, 0, .1], r: 14 }, { m: 'tent', s: 1.3, dye: 'bluecloth', at: [.95, 0, .25], r: -12 },
    ...(level > 1 ? [{ m: 'tent', s: 1.12, dye: 'bluecloth', at: [0, 0, -1.5], r: 90 } as Part] : []),
    ...(level > 2 ? tower('barracks', level - 1, 1.15, 'blue', 0, [0, 0, -1.5]) : []),
    { m: 'campfire', s: .8, at: [0, 0, 1.75] }, ...banners('blue', level, 2.0, -.6)],
  galers: level => [...tower('archer', level, 1.65, 'blue', 20), ...banners('blue', level, 1.8, .5, .8)],
  wolves: level => [...tower('outriders', level, 1.65, 'blue', 24), { m: 'wolf', s: 1.7, at: [1.7, 0, 1.4], r: 60 }, ...(level > 2 ? [{ m: 'wolf', s: 1.7, at: [-1.7, 0, 1.5], r: -30 } as Part] : [])],
  rams: level => [...tower('stable', level, 1.6, 'blue', 18, [-.35, 0, -.5]), { m: 'ram', s: 1.15, dye: 'blue', at: [1.35, 0, 1.0], r: 70 }, { m: 'logs', s: 1.5, at: [-1.5, 0, 1.3], r: 20 }],
  tides: level => [{ m: 'fountain', s: 1.35 + level * .08, at: [0, 0, .75] }, { m: 'shrine', s: 1.45, dye: 'blue', at: [0, 0, -1.15] },
    ...(level > 1 ? [{ m: 'crystal', s: 1.1, dye: 'blue', at: [1.75, 0, -.4] } as Part] : []), ...(level > 2 ? [{ m: 'crystal', s: 1.1, dye: 'blue', at: [-1.75, 0, -.4] } as Part] : [])],
  falcons: level => [...tower('watchtower', level, 1.6, 'blue', 18), ...banners('blue', level, 1.75, -.7, .8)],
  titans: level => [...tower('sentinel', level, 1.7, 'blue', 0, [-.5, 0, -.5]), { m: 'golem', s: 1.3, dye: 'blue', at: [1.35, 0, .9], r: 40 }],
  wyverns: level => [{ m: 'perch', s: 1.2, dye: 'blue', r: 24 }, ...extra('blue', level)],
  frosts: level => [{ m: 'crag', s: 1.35, dye: 'snowy', at: [0, 0, -.1], r: 12 }, { m: 'icepeak', s: .19, at: [-1.6, 0, -.6] }, { m: 'icepeak', s: .15, at: [1.55, 0, .7], r: 80 }, ...extra('blue', level)],
  blacks: level => [{ m: 'cave', s: .95, dye: 'basalt', at: [0, 0, 1.0] }, { m: 'crystal', s: 1, at: [1.9, 0, .9] }, ...extra('blue', level)],
  storms: level => tower('ballista', level, 1.85, 'blue', 62),
  loongs: level => [{ m: 'palace', s: .62, dye: 'blue' }, ...extra('blue', level + 1)],
  smith: () => [{ m: 'forge', s: .92, dye: 'blue', r: 15 }, { m: 'logs', s: 1.2, at: [-1.9, 0, 1.2] }],
  guild: () => [{ m: 'windmill', s: .82, dye: 'blue', j: ['root'], r: 20 }, { m: 'cart', s: 1.5, at: [1.7, 0, 1.2], r: 40 }],
  altar: () => [...tower('elemental', 3, 1.6, 'blue', 0), { m: 'crystal', s: 1, dye: 'blue', at: [1.7, 0, 1] }, { m: 'crystal', s: .8, dye: 'blue', at: [-1.7, 0, 1.1] }],
  council: () => [{ m: 'tent', s: 1.95, dye: 'bluecloth', at: [0, 0, -.1], r: 20 }, ...banners('blue', 2, 1.9, .5, .9)],
  // ---- the red city
  wardens: level => [...tower('barracks', level, 1.8, 'red', -14), ...banners('red', level, 1.85, .2, .85)],
  gunners: level => [...tower('archer', level, 1.65, 'red', -20), ...banners('red', level, 1.8, .5, .8)],
  bombers: level => [...tower('bomb', level, 1.75, 'red', -18), { m: 'imp', s: 1.3, dye: 'red', at: [1.75, 0, 1.3], r: -30 }],
  boars: level => [{ m: 'burrow', s: .85, dye: 'red', at: [0, 0, 1.2] }, { m: 'boarrider', s: 1.3, dye: 'red', at: [-1.5, 0, 1.5], r: -50 }, ...(level > 1 ? [{ m: 'boarrider', s: 1.3, dye: 'red', at: [1.6, 0, 1.4], r: 30 } as Part] : []), ...banners('red', level, 1.9, -.7, .85)],
  drums: level => [...tower('quake', level, 1.75, 'red', 0), { m: 'drummer', s: 1.25, dye: 'red', at: [1.75, 0, 1.2], r: -20 }],
  bats: level => [{ m: 'mine', s: 1.1, dye: 'ash', at: [0, 0, -.3] }, { m: 'lavarock', s: 1.1, at: [-1.7, 0, 1.3] }, ...banners('red', level, 1.9, -.4, .85)],
  magmas: level => [{ m: 'volcano', s: .52 + level * .02 }, { m: 'magmabrute', s: 1.1, at: [1.7, 0, 1.4], r: 20 }, ...banners('red', level - 1, 1.9, -1.1, .85).slice(0, level > 1 ? 9 : 0)],
  flames: level => tower('fire', level, 1.75, 'none', -62),
  drakes: level => [{ m: 'perch', s: 1.2, dye: 'red', r: -24 }, ...extra('red', level)],
  bones: level => [{ m: 'boneyard', s: .82, at: [0, 0, 1.1] }, ...extra('red', level)],
  meteors: level => tower('cannon', level, 1.85, 'red', -62),
  emperors: level => [{ m: 'temple', s: .82, dye: 'red', at: [0, 0, -.2] }, { m: 'lavarock', s: 1.2, at: [-1.9, 0, 1.6] }, { m: 'lavarock', s: 1, at: [1.95, 0, 1.6] }, ...extra('red', level + 1)],
  furnace: () => [{ m: 'forge', s: .92, dye: 'red', r: -15 }, { m: 'lavarock', s: 1.1, at: [1.9, 0, 1.2] }],
  bureau: () => [{ m: 'citytower', s: .66, dye: 'red', at: [-1.25, 0, -.4] }, { m: 'citytower', s: .66, dye: 'red', at: [1.25, 0, -.4] }, { m: 'citywall', s: [.5, .85, .9], dye: 'red', at: [0, 0, -.4] }, { m: 'cart', s: 1.4, at: [.3, 0, 1.4], r: 70 }],
  pyre: () => [{ m: 'obelisk', s: .95, dye: 'red', at: [-1.35, 0, -.9] }, { m: 'obelisk', s: .95, dye: 'red', at: [1.35, 0, -.9] }, { m: 'obelisk', s: 1.2, dye: 'red', at: [0, 0, -1.5] }, { m: 'campfire', s: 2.2, at: [0, 0, .5] }, ...banners('red', 2, 1.95, .6, .75)],
  court: () => [{ m: 'palace', s: .55, dye: 'red' }, ...banners('red', 2, 1.95, 1.2, .75)],
}
function extra(dye: Dye, level: number): Part[] {
  return [...(level > 1 ? [{ m: 'standard', dye, s: .9, at: [1.95, 0, .8] } as Part] : []), ...(level > 2 ? [{ m: 'standard', dye, s: .9, at: [-1.95, 0, .8] } as Part] : []),
    ...(level > 3 ? [{ m: 'statue', dye, s: .9, at: [0, 0, 2.0] } as Part] : [])]
}

/** Who sits on a nest: model, colours, size and seat height. */
export const RIDERS: Record<string, { m: string; dye: Dye; s: number; seat: Vec; wing: Vec }> = {
  wyverns: { m: 'wyvern', dye: 'sapphire', s: 2.5, seat: [0, 2.55, .1], wing: [.18, .18, 0] },
  frosts: { m: 'dragon', dye: 'ice', s: .92, seat: [0, 3.5, 0], wing: [.45, .35, -.1] },
  blacks: { m: 'dragon', dye: 'black', s: 1, seat: [0, 2.7, .1], wing: [.45, .35, -.1] },
  drakes: { m: 'wyvern', dye: 'crimson', s: 2.5, seat: [0, 2.55, .1], wing: [.18, .18, 0] },
  bones: { m: 'dragon', dye: 'bone', s: .96, seat: [0, 2.5, .1], wing: [.45, .35, -.1] },
}
/** Height a tower fires from. */
export const MUZZLE: Record<string, number> = { flames: 4.1, storms: 3.4, meteors: 2.9 }

export function coreParts(side: number, level: number): Part[] {
  const dye: Dye = side ? 'red' : 'blue', s = 1.28 + level * .045
  const parts: Part[] = [{ m: 'claw', j: ['root', 'trim'], s, dye }]
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * 3.1, z = Math.sin(a) * 3.1
    parts.push({ m: 'citywalltower', dye, s: .5 + level * .035, at: [x, 0, z] })
    if (level > 1) parts.push({ m: 'standard', dye, s: .9 + level * .05, at: [Math.cos(a + .785) * 3.35, 0, Math.sin(a + .785) * 3.35] })
    if (level > 2) parts.push({ m: 'crystal', dye, s: .8 + level * .1, at: [Math.cos(a + .4) * 2.75, 0, Math.sin(a + .4) * 2.75] })
  }
  return parts
}
export const ORB = (side: number, level: number): Part[] => [{ m: 'claw', j: ['orb'], s: 1.2 + level * .07, dye: side ? 'red' : 'none' }]
export const orbHeight = (level: number) => 1.95 * (1.28 + level * .045)
