// Everything the codex has a page for, in the order it is leafed through. All of it is read from the rules of the battle.
import { RACES, squadsOf } from '../../../src/web/minigames/star-claw/content'
import { NEUTRALS, SITES, TURRET } from '../../../src/web/minigames/star-claw/sites'
import { SKIES, type SkyDef } from '../../../src/web/minigames/star-claw/sky'
import { t, type BuildDef, type RaceDef, type RaceId, type ResortDef, type SiteDef, type TacticDef, type Text, type UnitDef } from '../../../src/web/minigames/star-claw/types'

export type Shelf = RaceId | 'neutral' | 'sky'
export const SHELVES: readonly Shelf[] = [...RACES.map(race => race.id), 'neutral', 'sky']
export type Kind = 'light' | 'heavy' | 'air' | 'giant' | 'camp' | 'tower' | 'hall' | 'core' | 'site' | 'tactic' | 'resort' | 'sky'
export const KIND_NAMES: Record<Kind, Text> = {
  light: t('轻装兵', 'Light troops'), heavy: t('重甲部队', 'Heavy troops'), air: t('空军', 'Air force'), giant: t('巨兵', 'Giants'), camp: t('兵营', 'Camps'), tower: t('炮塔', 'Towers'), hall: t('研发建筑', 'Research halls'), core: t('核心', 'Core'),
  site: t('资源点', 'Places'), tactic: t('战术', 'Tactics'), resort: t('绝境反击', 'Last resort'), sky: t('天象', 'Skies'),
}
/** What the list can be narrowed down to. */
export const CLASSES: readonly { id: 'troops' | 'air' | 'giant' | 'builds' | 'powers'; name: Text; kinds: readonly Kind[] }[] = [
  { id: 'troops', name: t('地面', 'Ground'), kinds: ['light', 'heavy'] }, { id: 'air', name: t('空军', 'Air'), kinds: ['air'] }, { id: 'giant', name: t('巨兵', 'Giants'), kinds: ['giant'] },
  { id: 'builds', name: t('建筑', 'Buildings'), kinds: ['camp', 'tower', 'hall', 'core', 'site'] }, { id: 'powers', name: t('战术', 'Tactics'), kinds: ['tactic', 'resort'] },
]
export type ClassId = typeof CLASSES[number]['id']

export interface Entry {
  /** `unit:rifle`, `build:lab`, `core:human`, `site:ore`, `tactic:orbital`, `sky:belt`. */
  key: string; id: string; kind: Kind; shelf: Shelf; name: Text; tip: Text
  /** How many looks it has, and the first of them that can be met in a battle. */
  levels: number; from: number
  unit?: UnitDef; build?: BuildDef; site?: SiteDef; tactic?: TacticDef; resort?: ResortDef; sky?: SkyDef; race?: RaceDef
  /** The turret that guards a place. */
  turret?: true
}
const kindOf = (unit: UnitDef): Kind => unit.giant ? 'giant' : unit.armor
const ofRace = (race: RaceDef): Entry[] => {
  const late = new Set(race.builds.flatMap(build => build.troops ? [build.troops[1].unit] : [])), shelf = race.id
  return [
    ...race.units.map((unit): Entry => ({ key: 'unit:' + unit.id, id: unit.id, kind: kindOf(unit), shelf, name: unit.name, tip: unit.tip, levels: 4, from: late.has(unit.id) ? 3 : 1, unit, race })),
    ...race.builds.map((build): Entry => ({ key: 'build:' + build.id, id: build.id, kind: build.kind, shelf, name: build.name, tip: build.tip, levels: 4, from: 1, build, race })),
    { key: 'core:' + race.id, id: 'core-' + race.id, kind: 'core', shelf, name: race.core.name, tip: t('整座基地都靠它供能，它倒下就输了', 'The whole base draws its power from it. When it falls, the battle is lost'), levels: 6, from: 1, race },
    ...race.tactics.map((tactic): Entry => ({ key: 'tactic:' + tactic.id, id: tactic.id, kind: 'tactic', shelf, name: tactic.name, tip: tactic.tip, levels: 1, from: 1, tactic, race })),
    { key: 'tactic:' + race.resort.id, id: race.resort.id, kind: 'resort', shelf, name: race.resort.name, tip: race.resort.tip, levels: 1, from: 1, resort: race.resort, race },
  ]
}
const ORDER: readonly Kind[] = ['light', 'heavy', 'air', 'giant', 'camp', 'tower', 'hall', 'core', 'site', 'tactic', 'resort', 'sky']
const sorted = (list: Entry[]) => list.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
export const ENTRIES: readonly Entry[] = [
  ...RACES.flatMap(race => sorted(ofRace(race))),
  ...sorted([
    ...NEUTRALS.map((unit): Entry => ({ key: 'unit:' + unit.id, id: unit.id, kind: kindOf(unit), shelf: 'neutral', name: unit.name, tip: unit.tip, levels: 1, from: 1, unit })),
    ...SITES.map((site): Entry => ({ key: 'site:' + site.id, id: site.id, kind: 'site', shelf: 'neutral', name: site.name, tip: site.tip, levels: 4, from: 1, site })),
    { key: 'site:outpost', id: 'outpost', kind: 'site', shelf: 'neutral', name: t('资源点炮塔', 'Outpost turret'), tip: t('守在资源点四周，资源点每升一级多立一座', 'Stands guard around a place. Every level of the place adds one more'), levels: 4, from: 1, turret: true },
  ]),
  ...SKIES.map((sky): Entry => ({ key: 'sky:' + sky.id, id: sky.id, kind: 'sky', shelf: 'sky', name: sky.name, tip: sky.tip, levels: 1, from: 1, sky })),
]
export const entryBy: ReadonlyMap<string, Entry> = new Map(ENTRIES.map(entry => [entry.key, entry]))
/** The guns of whatever has some. */
export const gunsOf = ({ unit, build, kind, race, turret }: Entry) => unit ? unit.guns : build?.gun ? [build.gun] : kind === 'core' ? [race!.core.gun] : turret ? [TURRET] : []

/** Where a soldier comes from: camps, tactics and places. */
export function sourcesOf(id: string): { entry: Entry; from: 1 | 3 }[] {
  return ENTRIES.flatMap(entry => {
    const { build, tactic, resort, site } = entry
    if (build?.troops) { const from = squadsOf(build, 1).some(o => o.unit === id) ? 1 : squadsOf(build, 3).some(o => o.unit === id) ? 3 : 0; return from ? [{ entry, from }] : [] }
    if ((tactic?.troops ?? resort?.troops)?.some(o => o.unit === id)) return [{ entry, from: 1 as const }]
    return site && (SITE_TROOPS[site.id] ?? []).includes(id) ? [{ entry, from: 1 as const }] : []
  })
}
/** Who a place sends to the front. */
export const SITE_TROOPS: Partial<Record<SiteDef['id'], readonly string[]>> = { mercs: ['merc', 'raider'], wrecks: ['ancient'], drones: ['drone'] }

export interface Sieve { shelf: Shelf; only: ClassId | null; state: 'all' | 'met' | 'unmet'; text: string }
/** What the list shows. Words are looked for on every shelf, in both languages. */
export function sift({ shelf, only, state, text }: Sieve, met: (key: string) => boolean): Entry[] {
  const word = text.trim().toLowerCase(), kinds = only && CLASSES.find(o => o.id === only)!.kinds
  return ENTRIES.filter(entry => (word ? entry.name.zh.includes(word) || entry.name.en.toLowerCase().includes(word) : entry.shelf === shelf) && (!kinds || kinds.includes(entry.kind)) && (state === 'all' || met(entry.key) === (state === 'met')))
}
