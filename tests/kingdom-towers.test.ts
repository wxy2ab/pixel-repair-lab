// Kingdom Towers draws the rules of Hero Towers with models of its own. Whatever the rules can send, build or put on a map must have
// been forged, every model must hold together at every distance and in every motion, and the page must not carry a second 3D engine.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import test from 'node:test'
import { projectDirectory } from '../src/projectDirectory'
import { planBackdrop } from '../src/web/minigames/hero-towers/backdrop'
import { BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { ENDLESS_BIOMES, endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { BARRIER_ORDER, HERO_ORDER } from '../src/web/minigames/hero-towers/hero'
import { getLevel, LEVEL_COUNT } from '../src/web/minigames/hero-towers/levels'
import { enterRealm, mine } from '../src/web/minigames/hero-towers/realm'
import { RIVALS } from '../src/web/minigames/hero-towers/rivals'
import { NEUTRAL_TOWERS, TOWER_ORDER, TOWERS } from '../src/web/minigames/hero-towers/towers'
import { TRICKS } from '../src/web/minigames/hero-towers/tricks'
import type { Biome, MapDef } from '../src/web/minigames/hero-towers/types'
import { WONDERS } from '../src/web/minigames/hero-towers/wonders'
import { FAMILIES, SHELF } from '../src/web/minigames/kingdom-towers/art/families'
import type { ClipName } from '../src/web/minigames/kingdom-towers/art/moves'
import { Smith } from '../src/web/minigames/kingdom-towers/art/smith'
import { WILD } from '../src/web/minigames/kingdom-towers/art/wild'
import type { Model } from '../src/web/minigames/kingdom-towers/scene/cast'

const { foes, troops, things, towers, heroes, castles } = FAMILIES, none: string[] = []
/** Every tower at every level and with every specialisation, every hero and every castle, with whoever works there. */
function built() {
  const list: [name: string, model: Model][] = [], kin = (name: string, made: { model: Model; crew: readonly { model: Model }[] } | undefined) => { assert.ok(made, name); list.push([name, made.model]); made.crew.forEach(({ model }, k) => list.push([`${name}, crew ${k + 1}`, model])) }
  for (const kind of [...TOWER_ORDER, ...NEUTRAL_TOWERS]) for (const level of [1, 2, 3, 4, 5] as const) for (const spec of level < 5 ? [null] : TOWERS[kind].specs.map(s => s.id)) kin(`${kind} ${level} ${spec}`, towers[kind]?.(level, spec as never))
  for (const id of HERO_ORDER) list.push([id, heroes[id]!()])
  for (const style of ['keep', 'citadel', 'palace', 'greatgate'] as const) for (const level of [1, 2, 3, 4] as const) kin(`${style} ${level}`, castles![style]!(level))
  return list
}
const all = (): [name: string, model: Model][] => [...Object.entries(foes), ...Object.entries(troops), ...Object.entries(things), ...Object.entries({ ...WILD, ...SHELF }).flatMap(([name, list]) => list.map((m, k): [string, Model] => [`${name} ${k + 1}`, m])), ...built()]

test('everybody the rules can send has a body of their own', () => {
  const asked = new Set<string>()
  for (const def of Object.values({ ...ENEMIES, ...RIVALS, ...TRICKS, ...BOSSES })) for (const name of def.chapterModels ?? [def.model]) asked.add(name)
  assert.ok(asked.size > 100, `only ${asked.size} names`)
  assert.deepEqual([...asked].filter(name => !foes[name]), none)
})

test('everything that stands on a map or at one of its wonders has been forged', () => {
  const missing = new Set<string>(), known = (name: string) => !!(SHELF[name] ?? WILD[name])
  const look = (map: MapDef) => { for (const { model } of [...map.decor, ...planBackdrop(map, map.scene, () => 2)]) if (model !== 'plankway' && !known(model)) missing.add(model) }
  for (let n = 1; n <= LEVEL_COUNT; n++) look(getLevel(n).map)
  for (const biome of Object.keys(ENDLESS_BIOMES) as Biome[]) for (const lanes of [1, 3]) look(endlessLevel({ seed: 719 + lanes, lanes, biome } as Parameters<typeof endlessLevel>[0]).map)
  const walk = (o: unknown) => { if (!o || typeof o !== 'object') return; const { m } = o as { m?: unknown }; if (typeof m === 'string' && !things[m] && !known(m) && !troops[m] && !foes[m]) missing.add(m); Object.values(o).forEach(walk) }
  walk(WONDERS); for (const kind of BARRIER_ORDER) if (!things[kind]) missing.add(kind)
  assert.deepEqual([...missing].sort(), none)
})

test('every model holds together at every distance', () => {
  const faults: string[] = []
  for (const [name, model] of all()) {
    let before = Infinity; const { bones } = model.rig
    for (const far of [0, 1, 2] as const) {
      const f = new Smith(far); model.build(f); const { p } = f, count = p.length / 3
      if (!count) { faults.push(`${name}: nothing to see at distance ${far}`); continue }
      if (p.some(v => !Number.isFinite(v))) faults.push(`${name}: a corner that is nowhere at distance ${far}`)
      for (let k = 0; k < count; k++) if (f.meta[k * 4] >= bones) { faults.push(`${name}: hangs on bone ${f.meta[k * 4]} of ${bones}`); break }
      if (count > before * 1.02) faults.push(`${name}: finer from afar (${before} corners, then ${count})`); before = count
    }
  }
  assert.deepEqual(faults, none)
})

test('every motion stays in one piece from its first frame to its last', () => {
  const faults: string[] = [], seen = new Set<unknown>()
  for (const [name, { rig }] of all()) {
    if (seen.has(rig)) continue; seen.add(rig)
    for (const [clip, made] of Object.entries(rig.clips) as [ClipName, NonNullable<(typeof rig.clips)[ClipName]>][]) for (const t of [0, .25, .45, .5, .75, 1]) { const pose = made.at(t) as unknown as Record<string, ArrayLike<number>>; if (Object.values(pose).some(list => typeof list === 'object' && list && 'length' in list && Array.from(list).some(v => typeof v === 'number' && !Number.isFinite(v)))) { faults.push(`${name}: ${clip} at ${t}`); break } }
  }
  assert.deepEqual(faults, none)
})

test('the page reaches neither three nor the music of Hero Towers', () => {
  const start = join(projectDirectory, 'games/kingdom-towers/main.tsx'), from = new Map<string, string>([[start, '']]), queue = [start], faults: string[] = []
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (!/\.tsx?$/.test(file)) continue
    // Types vanish from the bundle, so only what is imported for its value counts.
    for (const [, what, path] of readFileSync(file, 'utf8').matchAll(/^\s*(?:import|export)\s+(?!type\b)([^'"]*?)(?:\bfrom\s+)?['"]([^'"]+)['"]/gm)) {
      if (/^\{\s*(?:type\s+\w+(?:\s+as\s+\w+)?\s*,?\s*)+\}\s*$/.test(what)) continue
      if (path === 'three' || path.startsWith('three/')) { const way = [relative(projectDirectory, file)]; for (let f = from.get(file); f; f = from.get(f)) way.unshift(relative(projectDirectory, f)); faults.push(way.join(' > ')); continue }
      if (!path.startsWith('.')) continue
      const base = join(dirname(file), path), next = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find(p => existsSync(p) && /\.\w+$/.test(p)); if (next && !from.has(next)) { from.set(next, file); queue.push(next) }
    }
  }
  assert.ok(from.size > 100, `only ${from.size} files`); assert.deepEqual(faults, none)
  assert.deepEqual([...from.keys()].map(f => relative(projectDirectory, f)).filter(f => /\.(?:mp3|ogg)$/.test(f)).sort(), ['games/hero-towers/art/horn.mp3', ...['boss', 'early', 'last', 'middle', 'plan', 'siege', 'title'].map(n => `games/kingdom-towers/music/${n}.ogg`)])
})

test('both games keep their own progress in the same browser', () => {
  try { enterRealm('kingdom-towers'); assert.equal(mine('hero-towers:campaign'), 'kingdom-towers:campaign') } finally { enterRealm('hero-towers') }
  assert.equal(mine('hero-towers:campaign'), 'hero-towers:campaign')
})
