// What each building looks like: a handful of models put together, growing with its level.
import type { Dye, Idle, Part } from './kit'
import { CROWN, SCHOOLS } from './schools'
import type { School } from './types'

type Vec = readonly [number, number, number]
/** Where the moving top of a tower model sits, in model units. */
const HEAD: Record<string, Vec> = { archer: [0, 1.95, 0], cannon: [0, 1.25, 0], bomb: [0, 1.15, 0], quake: [0, 1.8, 0], fire: [0, 2, 0], ballista: [0, 1.6, 0],
  elemental: [0, 2.4, 0], lightning: [0, 2.7, 0], outriders: [0, 1.66, -.1], sentinel: [0, 2.35, 0], watchtower: [0, 1.9, 0], mage: [0, 2.6, 0] }
/** Tops look around, except for the drum's hammer and the altar's orb. */
const HEAD_IDLE: Record<string, Idle> = { quake: 'pound', elemental: 'float', lightning: 'float', mage: 'float' }
/** A tower-defense tower grown to a building of the given level. */
function tower(m: string, level: number, s: number, dye: Dye, r: number, at: Vec = [0, 0, 0]): Part[] {
  const parts: Part[] = [{ m, s, dye, r, at, j: ['base', 'trim', ...['tier2', 'tier3', 'tier4'].slice(0, level - 1), ...(level >= 4 ? ['master'] : [])] }]
  const head = HEAD[m]
  if (head) parts.push({ m, s, dye, r, at: [at[0] + head[0] * s, at[1] + head[1] * s, at[2] + head[2] * s], j: ['head'], idle: HEAD_IDLE[m] ?? 'scan' })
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
/** Every level makes a building bigger and sets it on a richer base. */
export const GROWTH = [1, 1.06, 1.13, 1.2, 1.26] as const
export const terrace = (side: number, level: number, school?: School): Part[] => {
  const dye: Dye = side ? 'red' : 'none', on = (joint: string, idle?: Idle): Part => ({ m: 'terrace', j: [joint], dye, idle })
  return [...(level > 1 ? [on('tier2')] : []), ...(level > 2 ? [on('tier3', 'flicker')] : []), ...(level === 4 ? [on('tier4')] : []),
    ...(level > 4 ? (['base', 'spires'] as const).map((joint): Part => ({ m: 'summit', j: [joint], dye, hue: school && SCHOOLS[school].hue })) : [])]
}
/** Gems turning above the roof of a building at the last level. */
export const crown = (school: School): Part[] => [{ m: 'summit', j: ['halo'], at: [0, CROWN, 0], s: 1.1, hue: SCHOOLS[school].hue, idle: 'float' }]
/** A building of a level as it stands on its site: raised onto its base, in finer materials and with the ornaments of its direction. */
export const dressed = (id: string, side: number, level: number, school?: School): Part[] => [...terrace(side, level, school).map(p => ({ ...p, grade: level, crimson: side === 1 })), ...(school ? SCHOOLS[school].crest(side) : []),
  ...PREFABS[id](level).map(p => ({ ...p, grade: level, crimson: side === 1, at: [p.at?.[0] ?? 0, (p.at?.[1] ?? 0) + STEP_UP(level), p.at?.[2] ?? 0] as const }))]
/** Height of the base: the floor of a cave has to lie on top of the paving. */
export const STEP_UP = (level: number) => level > 3 ? .31 : level > 1 ? .25 : 0

// ---- who and what is busy around a building
/** Models whose striking arm is a piece of its own, and where it is fixed. */
const ARM: Record<string, Vec> = { worker: [.2, .72, 0], hero: [.36, .8, .04], ranger: [.34, .8, .04], priestess: [.34, .8, .04], engineer: [.34, .8, .04], sorceress: [.3, .74, .05] }
export const figure = (m: string, s: number, dye: Dye, at: Vec = [0, 0, 0], more: Partial<Part> = {}): Part[] => ARM[m]
  ? [{ m, j: ['body'], s, dye, at, ...more }, { m, j: ['arm'], s, dye, at: [at[0] + ARM[m][0] * s, at[1] + ARM[m][1] * s, at[2] + ARM[m][2] * s], ...more }] : [{ m, s, dye, at, ...more }]
/** Sentries walking a circle around the building, evenly spaced. */
const patrol = (m: string, s: number, dye: Dye, n: number, level: number, r = level > 1 ? 2.95 : 2.45, from = .4): Part[] => Array.from({ length: n }, (_, i) => {
  const a = from + i / n * Math.PI * 2, at: Vec = [Math.cos(a) * r, 0, -Math.sin(a) * r]
  return { m, s, dye, at, r: 180 + a * 180 / Math.PI, idle: 'patrol' as const }
})
/** Birds and bats circling above the roof. */
const flock = (m: string, s: number, dye: Dye, n: number, r: number, y: number, mount: Vec): Part[] => Array.from({ length: n }, (_, i): Part[] => {
  const a = i / n * Math.PI * 2, pivot: Vec = [Math.cos(a) * r, y + i % 2 * .5, -Math.sin(a) * r], turn = 180 + a * 180 / Math.PI, more = { dye, r: turn, idle: 'orbit' as const, pivot }
  const side = (k: number): Vec => { const x = mount[0] * s * k, z = mount[2] * s, t = turn * Math.PI / 180; return [pivot[0] + x * Math.cos(t) + z * Math.sin(t), pivot[1] + mount[1] * s, pivot[2] - x * Math.sin(t) + z * Math.cos(t)] }
  return [{ m, j: ['body'], s, at: pivot, ...more }, { m, j: ['wing'], s, at: side(1), tilt: [0, 16], ...more }, { m, j: ['wing'], s: [-s, s, s], at: side(-1), tilt: [0, -16], ...more }]
}).flat()
const shards = (side: number, n: number, r: number, y: number, s = .55): Part[] => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2
  return { m: 'shard', s, dye: side ? 'red' : 'none', at: [Math.cos(a) * r, y, Math.sin(a) * r], idle: 'orbit' }
})
/** A smith at an anvil who never puts the hammer down. */
const smithy = (side: number, x: number, z: number, y = 0): Part[] => {
  const dye: Dye = side ? 'redtroop' : 'bluetroop', s = 1.15, at: Vec = [x, y, z]
  return [{ m: 'worker', j: ['body'], s, dye, at, r: 0 }, { m: 'worker', j: ['arm'], s, dye, at: [x + ARM.worker[0] * s, y + ARM.worker[1] * s, z], idle: 'swing' }]
}
const cog = (x: number, y: number, z: number, s = 1): Part => ({ m: 'gear', s, at: [x, y, z] })
const crews = (level: number) => Math.min(3, 1 + Math.floor(level / 2))
/** Everything that moves about while a building simply stands there. */
export const LIFE: Record<string, (level: number) => Part[]> = {
  talons: level => patrol('footman', .95, 'bluetroop', crews(level), level),
  galers: level => patrol('elf', .95, 'bluetroop', crews(level), level),
  wolves: level => patrol('wolf', 1.4, 'bluetroop', crews(level), level),
  rams: level => [cog(-1.5, 1.25, .5, 1 + level * .08), cog(-.85, .72, .72, .6), ...smithy(0, .35, 1.75, STEP_UP(level))],
  tides: level => shards(0, 2 + level, 1.35, 2.5 + level * .1),
  falcons: level => flock('crow', 2, 'bluetroop', 1 + crews(level), 1.9, 4.6, [.06, .03, 0]),
  titans: level => [cog(-1.6, 1.4, .55, 1.1), ...smithy(0, .2, 1.8, STEP_UP(level)), ...shards(0, level, 1.5, 3.7, .5)],
  wyverns: level => patrol('elf', .95, 'bluetroop', crews(level) - 1, level),
  frosts: level => shards(0, 3 + level, 2.3, 1.7, .5),
  blacks: level => flock('bat', 1.2, 'black', 1 + crews(level), 2.1, 2.7, [.1, .04, 0]),
  storms: level => [cog(1.15, .85, .95, .95), cog(.55, .5, 1.25, .55), ...shards(0, level - 1, 1.7, 3.9, .5)],
  loongs: level => [...patrol('footman', .95, 'bluetroop', 2, 1, 2.8), ...shards(0, 3 + level, 2.2, 2.6, .5)],
  smith: () => [...smithy(0, .95, 1.55), cog(-1.35, 1.35, .75, .9)],
  guild: () => [...smithy(0, -.9, 1.7), ...patrol('worker', 1, 'bluetroop', 1, 1), cog(1.2, .8, .9, .8)],
  altar: () => shards(0, 6, 2, 2.9, .6),
  council: () => patrol('footman', .95, 'bluetroop', 2, 1),
  wardens: level => patrol('legionary', .95, 'redtroop', crews(level), level),
  gunners: level => patrol('crossbow', .95, 'redtroop', crews(level), level),
  bombers: level => Array.from({ length: 1 + level }, (_, i): Part => ({ m: 'imp', s: 1.1, dye: 'redtroop', at: [-1.7 + i * .85, STEP_UP(level), 1.75 + i % 2 * .2], r: i * 40 - 50, idle: 'hop' })),
  boars: level => patrol('boarrider', 1.05, 'redtroop', crews(level), level),
  drums: level => [{ m: 'drummer', s: 1.1, dye: 'redtroop', at: [-1.6, STEP_UP(level), 1.35], r: 20, idle: 'hop' }, ...patrol('drummer', .95, 'redtroop', crews(level) - 1, level)],
  bats: level => flock('bat', 1.3, 'redtroop', 2 + crews(level), 2, 2.9, [.1, .04, 0]),
  magmas: level => Array.from({ length: 2 + level }, (_, i): Part => ({ m: 'lavarock', s: .32, at: [Math.cos(i * 2.1) * .75, 2.7, Math.sin(i * 2.1) * .75], idle: 'hop' })),
  flames: level => patrol('imp', 1.05, 'redtroop', crews(level), level),
  drakes: level => patrol('crossbow', .95, 'redtroop', crews(level) - 1, level),
  bones: level => flock('bat', 1.2, 'bone', 1 + crews(level), 2.1, 2.7, [.1, .04, 0]),
  meteors: level => [cog(1.15, .8, .95, .95), ...smithy(1, -1.3, 1.55, STEP_UP(level))],
  emperors: level => [...patrol('legionary', .95, 'redtroop', 2, 1, 2.8), ...shards(1, 3 + level, 2.2, 3.1, .5)],
  furnace: () => [...smithy(1, -.95, 1.6), cog(1.35, 1.35, .75, .9)],
  bureau: () => patrol('legionary', .95, 'redtroop', 2, 1),
  pyre: () => [...shards(1, 6, 2, 2.9, .6), { m: 'drummer', s: 1.05, dye: 'redtroop', at: [1.1, 0, 1.55], r: -25, idle: 'hop' }, { m: 'drummer', s: 1.05, dye: 'redtroop', at: [-1.1, 0, 1.55], r: 25, idle: 'hop' }],
  court: () => patrol('legionary', .95, 'redtroop', 2, 1, 2.7),
  core0: level => patrol(level > 3 ? 'aegis' : 'footman', .95 + level * .02, 'bluetroop', 1 + level, 2, 4.35 + level * .07),
  core1: level => patrol(level > 3 ? 'knight' : 'legionary', .95 + level * .02, 'redtroop', 1 + level, 2, 4.35 + level * .07),
}
/** The towers a high core raises around itself. */
export const bastionParts = (side: number, level: number): Part[] => [{ m: 'terrace', j: ['tier2'], dye: side ? 'red' : 'none', s: [.62, .8, .62], grade: level + 1 },
  ...tower(side ? 'mage' : 'lightning', level + 1, 1.1 + level * .06, side ? 'red' : 'blue', 0, [0, .12, 0]).map(p => ({ ...p, grade: level + 1 }))]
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
export const MUZZLE: Record<string, number> = { flames: 4.1, storms: 3.4, meteors: 2.9, bastion: 3.5 }

export function coreParts(side: number, level: number): Part[] {
  const dye: Dye = side ? 'red' : 'blue', s = coreSize(level), grade = level > 4 ? 4 : level > 2 ? 3 : 1
  const parts: Part[] = [{ m: 'claw', j: ['root', 'trim'], s, dye, grade }]
  // The last three levels wall the claw in and crown the wall.
  for (const [tier, from] of [['tier2', 3], ['tier3', 5], ['tier4', 6]] as const) if (level >= from) parts.push({ m: 'terrace', j: [tier], s: [1.52, tier === 'tier2' ? .8 : 1.35, 1.52], dye: side ? 'red' : 'none', grade, idle: tier === 'tier3' ? 'flicker' : 'none' })
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, x = Math.cos(a) * 3.1, z = Math.sin(a) * 3.1
    parts.push({ m: 'citywalltower', dye, s: .48 + level * .05, at: [x, 0, z], grade })
    if (level > 3) parts.push({ m: 'obelisk', dye, s: .42 + level * .05, at: [Math.cos(a - .4) * 2.8, .1, Math.sin(a - .4) * 2.8], grade })
    if (level > 1) parts.push({ m: 'standard', dye, s: .9 + level * .05, at: [Math.cos(a + .785) * 3.35, 0, Math.sin(a + .785) * 3.35] })
    if (level > 2) parts.push({ m: 'crystal', dye, s: .8 + level * .1, at: [Math.cos(a + .4) * 2.75, 0, Math.sin(a + .4) * 2.75] })
  }
  return parts
}
export const ORB = (side: number, level: number): Part[] => [{ m: 'claw', j: ['orb'], s: 1.12 + level * .12, dye: side ? 'red' : 'none' }]
/** Crystals adrift around the orb: a wide ring at its height and a small crown above the talons. */
export const HALO = {
  ring: (level: number) => ({ n: 3 + level, r: 2.55 + level * .08, y: orbHeight(level) + .75, s: .78 + level * .045 }),
  crown: (level: number) => ({ n: 2 + Math.ceil(level / 2), r: 1.05 + level * .04, y: orbHeight(level) + 2.35, s: .5 + level * .03 }),
} as const
export const haloParts = (side: number, { n, r, s }: { n: number; r: number; s: number }): Part[] => Array.from({ length: n }, (_, i) => {
  const a = i / n * Math.PI * 2
  return { m: 'shard', s, dye: side ? 'red' : 'none', at: [Math.cos(a) * r, 0, Math.sin(a) * r] }
})
/** The small tower that research puts beside a building. */
export const guardParts = (side: number, level: number): Part[] => side ? tower('fire', level, .82, 'none', -62) : tower('archer', level, .82, 'blue', 40)
export const GUARD_AT = { z: 1.5, y: 2.15 } as const

/** What drifts out of a building while it stands: smoke, embers, frost. `at` is where, `r` how wide, `rate` per second. */
export interface Drift { k: 'smoke' | 'glow' | 'motes'; at: Vec; r?: number; tone: readonly [number, number, number]; rate: number; size: number }
const EMBER = [1, .5, .14] as const, SKY = [.45, .8, 1] as const, SOOT = [.36, .33, .35] as const
export const DRIFTS: Record<string, readonly Drift[]> = {
  talons: [{ k: 'glow', at: [0, .5, 1.75], tone: EMBER, rate: 5, size: .7 }, { k: 'smoke', at: [0, .9, 1.75], tone: [.5, .5, .52], rate: 1.2, size: .8 }],
  tides: [{ k: 'glow', at: [0, 2, .75], tone: SKY, rate: 9, size: .55 }],
  wyverns: [{ k: 'motes', at: [0, 0, 0], r: 1.8, tone: SKY, rate: 1.5, size: .4 }],
  frosts: [{ k: 'smoke', at: [0, 1.4, .4], tone: [.72, .86, .95], rate: 1.6, size: 1.5 }, { k: 'motes', at: [0, 0, 0], r: 2, tone: [.75, .95, 1], rate: 3, size: .35 }],
  blacks: [{ k: 'smoke', at: [0, .7, 1.6], tone: [.34, .18, .46], rate: 2.2, size: 1.2 }, { k: 'glow', at: [0, .8, 1.4], tone: [.7, .3, 1], rate: 3, size: .6 }],
  storms: [{ k: 'glow', at: [0, 3.2, 0], tone: SKY, rate: 4, size: .6 }],
  loongs: [{ k: 'motes', at: [0, 0, 0], r: 2.4, tone: SKY, rate: 5, size: .5 }],
  smith: [{ k: 'smoke', at: [.44, 3.3, -.44], tone: SOOT, rate: 2.4, size: 1 }, { k: 'glow', at: [.29, .8, 1.1], tone: EMBER, rate: 5, size: .5 }],
  altar: [{ k: 'motes', at: [0, 0, 0], r: 1.7, tone: SKY, rate: 5, size: .5 }],
  bombers: [{ k: 'glow', at: [0, 2.9, 0], tone: EMBER, rate: 6, size: .5 }],
  bats: [{ k: 'smoke', at: [0, .6, 1.4], tone: [.3, .2, .24], rate: 1.8, size: 1 }, { k: 'glow', at: [-1.7, .7, 1.3], tone: EMBER, rate: 3, size: .5 }],
  magmas: [{ k: 'smoke', at: [0, 2.2, 0], tone: SOOT, rate: 3, size: 1.3 }, { k: 'glow', at: [0, 2.1, 0], tone: EMBER, rate: 11, size: .9 }],
  flames: [{ k: 'glow', at: [0, 4.4, 0], tone: EMBER, rate: 12, size: .8 }],
  drakes: [{ k: 'motes', at: [0, 0, 0], r: 1.8, tone: EMBER, rate: 3, size: .4 }],
  bones: [{ k: 'smoke', at: [0, .5, 1.2], tone: [.3, .44, .26], rate: 2, size: 1.2 }, { k: 'motes', at: [0, 0, .6], r: 1.8, tone: [.45, 1, .4], rate: 2.5, size: .4 }],
  meteors: [{ k: 'smoke', at: [0, 3, 0], tone: SOOT, rate: 1.4, size: .8 }],
  emperors: [{ k: 'motes', at: [0, 0, 0], r: 2.4, tone: EMBER, rate: 6, size: .55 }],
  furnace: [{ k: 'smoke', at: [.6, 3.3, -.16], tone: SOOT, rate: 2.4, size: 1 }, { k: 'glow', at: [-.29, .8, 1.1], tone: EMBER, rate: 5, size: .5 }],
  pyre: [{ k: 'glow', at: [0, 1.1, .5], tone: EMBER, rate: 14, size: 1 }, { k: 'smoke', at: [0, 1.8, .4], tone: SOOT, rate: 1.4, size: 1 }],
}
export const coreSize = (level: number) => 1.22 + level * .085
export const orbHeight = (level: number) => 1.95 * coreSize(level)
