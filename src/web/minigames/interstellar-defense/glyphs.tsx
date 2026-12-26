// Line drawings on a 24 by 24 grid: what every kind of unit is for, the radar, and the orders only this battle has. All others
// come from Star Claw Legion.
import { Glyph as Shared, type GlyphName as SharedName } from '../star-claw/glyphs'
import type { BuildDef, BuildKind, Klass, RaceId, SiteKind, SkyId } from './types'

const paths = {
  'k-shield': <><path d="M12 2.8 4.8 5.4v6.2c0 4.700 3 7.900 7.200 9.700 4.200-1.800 7.200-5 7.200-9.700V5.400Z" /><path d="M12 7v9.500M8.200 11.200h7.600" /></>,
  'k-shooter': <><path d="M3 7h8.500M6 12h8.500M3 17h8.500" /><path d="M15.500 7h1.700M18.500 12h1.700M15.500 17h1.700" strokeWidth="3.200" /></>,
  'k-breaker': <><path d="M3 12h9.500M8.500 7l5 5-5 5" /><path d="M17.200 4.200v3.300M20.800 8l-2.600 1.500M17.200 19.800v-3.300M20.800 16l-2.600-1.500M18.500 12h3" /></>,
  'k-diver': <><path d="M20 4 18.600 9.300 12 15.900 8.100 12l6.600-6.600Z" /><path d="m5.700 12.200 6.100 6.100M8.300 15.700 4 20" /></>,
  'k-burner': <><path d="M12.200 2.800c.6 3.700 5.600 5.700 5.600 10.900a5.800 5.800 0 0 1-11.600 0c0-2.600 1.400-4.200 2.700-5.400.2 1.700.9 2.500 1.700 2.900-.3-2.900 0-5.800 1.600-8.400Z" /><path d="M12 19c-1.400-.3-2-1.300-2-2.300 0-1.200.9-1.800 2-3 1.100 1.200 2 1.800 2 3 0 1-.6 2-2 2.300Z" /></>,
  'k-bomber': <><circle cx="10" cy="14.500" r="6.500" /><path d="m14.700 9.800 2.500-2.500" /><path d="M17.500 6.700 19 5.200M20 8h1.600M16 4V2.400M20.500 3.800l.9-.9" /></>,
  'k-siege': <><path d="M3 20.500h9M5 20.500v-3.200l5.600-5.600 3.200 3.200-5.600 5.600" /><path d="M14.200 10.200C16 7 18.600 7 20 11.500" strokeDasharray="2.200 2.400" /><path d="M20.200 14.500v2M17.300 20.500l1-2.600M23 20.500l-1-2.600M20.200 18.700v1.800" /></>,
  'k-sniper': <><circle cx="12" cy="12" r="7.300" /><path d="M12 2v6.500M12 15.500V22M2 12h6.500M15.500 12H22" /><path d="M12 12h.1" strokeWidth="2.800" /></>,
  'k-hunter': <><path d="M20.800 3.200c-4.600-.2-8 1.300-10.800 4.800l-2.300 5.300 3 3L16 14c3.500-2.800 5-6.200 4.800-10.800Z" /><path d="M10 8 6 8.400 3.500 12l4.200 1.300M16 14l-.4 4-3.600 2.500-1.300-4.200M6.500 17.500 3.500 20.500" /></>,
  'k-armour': <><path d="M2.800 14h18.400l-2 5.500H4.800ZM6.500 14v-3.800h8.200V14M14.700 11.300h6.800" /><path d="M7.500 16.800h.1M12 16.800h.1M16.500 16.800h.1" strokeWidth="2.600" /></>,
  'k-giant': <><path d="M9 3h6v4.500H9ZM5.500 7.500h13v6.500h-13ZM7 14v7h3.500v-4.500h3V21H17v-7M5.500 8.500H3v7.500M18.500 8.500H21v7.500" /></>,
  'k-air': <><path d="M12 2.800c1 1.600 1.300 3.700 1.300 6.200l8.200 5v2.200L13.300 14l-.5 4.200 2.200 1.700v1.300L12 20.300l-3 .9v-1.300l2.200-1.700-.5-4.200-8.200 2.200V14l8.200-5c0-2.500.3-4.600 1.300-6.200Z" /></>,
  'k-control': <><path d="M12.600 11.800c0-1-1.700-1-2 .3-.4 2 2 3.500 4 2.400 2.800-1.500 2.800-5.800-.2-7.500C10.600 4.900 5.700 7.600 5.300 12c-.4 5 4 8.900 9 8.200 4.200-.6 6.900-4 7.200-8" /></>,
  'k-support': <><path d="M9.200 3.500h5.600v5.700h5.700v5.600h-5.700v5.700H9.200v-5.700H3.500V9.200h5.700Z" /></>,
  'k-summoner': <><circle cx="12" cy="8.300" r="5.300" /><circle cx="4.800" cy="18" r="2.100" /><circle cx="12" cy="19.700" r="2.100" /><circle cx="19.200" cy="18" r="2.100" /></>,
  'k-small': <><circle cx="7" cy="8" r="2.500" /><circle cx="16.500" cy="7" r="2.500" /><circle cx="12" cy="14" r="2.500" /><circle cx="5.500" cy="18" r="2.500" /><circle cx="18.500" cy="17.500" r="2.500" /></>,
  radar: <><path d="M20.500 12A8.500 8.500 0 1 1 12 3.500" /><path d="M16.300 12A4.300 4.300 0 1 1 12 7.700" /><path d="m12 12 7-7" /><path d="M12 12h.1" strokeWidth="2.800" /></>,
  swap: <><path d="M3.500 8.300h14M13.800 4.500l3.800 3.800-3.800 3.800M20.500 15.700h-14M10.200 12l-3.800 3.700 3.800 3.800" /></>,
  gravity: <><circle cx="12" cy="12" r="2.600" fill="currentColor" /><path d="M12 5.800a6.200 6.200 0 0 1 6.200 6.200M12 18.200A6.200 6.200 0 0 1 5.800 12M12 2.200A9.800 9.800 0 0 0 2.200 12M21.800 12a9.800 9.800 0 0 1-9.800 9.800" /></>,
  dome: <><path d="M3 18.500a9 9 0 0 1 18 0Z" /><path d="M7.700 10.800 9.500 18.500M16.300 10.800l-1.800 7.700M4.800 13.500h14.400" /><path d="M12 6.500V3M6 4l1.300 1.700M18 4l-1.300 1.700" /></>,
  lamp: <><path d="M12 2.500v3M9 5.500h6l2.500 5.500v7.500h-11V11ZM5 18.500h14M7.500 21.500h9" /><path d="M12 10.500c1.500 1.600 1.500 3.900 0 4.700-1.500-.8-1.500-3.100 0-4.700Z" fill="currentColor" /></>,
  warning: <><path d="M12 3.500 21.500 20h-19Z" /><path d="M12 10v4.500" /><path d="M12 17.200h.1" strokeWidth="2.800" /></>,
  scale: <><path d="M12 3.500v17M7.500 20.500h9M4.500 7.500h15M4.500 7.500 2 13.500h5ZM19.500 7.500 17 13.500h5Z" /></>,
  check: <><path d="M4.500 12.800 10 18.200 19.800 6.500" strokeWidth="2.600" /></>,
  hourglass: <><path d="M6 3.500h12M6 20.500h12M7.500 3.500c0 5 9 5.500 9 8.500s-9 3.500-9 8.500M16.500 3.500c0 5-9 5.500-9 8.500s9 3.500 9 8.500" /></>,
} as const
type OwnName = keyof typeof paths
export type GlyphName = OwnName | SharedName
export function Glyph({ name, size = 20 }: { name: GlyphName; size?: number }) {
  if (!(name in paths)) return <Shared name={name as SharedName} size={size} />
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name as OwnName]}</svg>
}
export const klassGlyph = (klass: Klass): GlyphName => `k-${klass}`
export const KIND_GLYPH: Record<BuildKind, GlyphName> = { camp: 'camp', tower: 'turret', hall: 'flask' }
export const buildGlyph = ({ kind, role }: BuildDef): GlyphName => role === 'radar' || role === 'dome' ? role : KIND_GLYPH[kind]
export const TACTIC_GLYPH: Record<string, GlyphName> = { orbital: 'beam', droppods: 'pod', bastion: 'dome', stims: 'rage', acidrain: 'rain', erupt: 'burst', frenzy: 'rage', regrow: 'heart',
  meteorrain: 'meteors', shootingstars: 'stars', gravitywell: 'gravity', blazeup: 'rage', sunstorm: 'sunray', lightbridge: 'bridge', sanctuary: 'dome', morningdew: 'heart',
  railstorm: 'rails', blackhole: 'gravity', shadowdrop: 'rift', overclock: 'rage' }
export const siteGlyph = (kind: SiteKind): GlyphName => kind
export const skyGlyph = (sky: SkyId): GlyphName => sky
export const raceGlyph = (race: RaceId): GlyphName => race
