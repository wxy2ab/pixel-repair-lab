// Line drawings for whatever has no model of its own, on a 24 by 24 grid. The common ones come from Dragon Claw.
import { Glyph as Shared, type GlyphName as SharedName } from '../dragon-claw/glyphs'
import type { BuildKind, RaceId, SiteKind, SkyId } from './types'

const paths = {
  camp: <><path d="M3 20V11l9-6 9 6v9ZM8.5 20v-6h7v6" /><path d="M8.5 17h7" /></>,
  turret: <><path d="M5 20.5h14M8 20.5V16h8v4.5M6.5 16a5.5 5.5 0 0 1 11 0Z" /><path d="m13.5 11 6.5-5.5" /></>,
  aim: <><circle cx="12" cy="12" r="6.5" /><path d="M12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6" /></>,
  sell: <><path d="M12 3.5V14M7.5 9.5 12 14l4.5-4.5M4.5 17.5v3h15v-3" /></>,
  cancel: <><path d="m6 6 12 12M18 6 6 18" /></>,
  march: <><path d="m4.5 6 6 6-6 6M12.5 6l6 6-6 6" /></>,
  wand: <><path d="M4.5 19.5 14 10M17 3v5M14.5 5.5h5M19.5 11.5v3.5M17.75 13.25h3.5M8 4v3.5M6.25 5.75h3.5" /></>,
  beam: <><path d="M12 2.5V15M7.5 11 12 15.5 16.5 11M4 20c2.5-3 13.5-3 16 0" /></>,
  pod: <><path d="M12 2.5c3 2.2 4 5.3 4 9.5v3H8v-3c0-4.2 1-7.3 4-9.5ZM8 15l-3 4.5M16 15l3 4.5M12 15v6" /></>,
  rain: <><path d="M7 11a3.8 3.8 0 0 1-.3-7.5 5.2 5.2 0 0 1 10 .9A3.4 3.4 0 0 1 17 11Z" /><path d="m8 14-1.5 4.5M12.5 14 11 18.5M17 14l-1.5 4.5" /></>,
  burst: <><path d="M3 20.5h18M6 20.5l3.5-7h5l3.5 7M12 10.5V4M8 9 5.5 5M16 9l2.5-4" /></>,
  mothership: <><path d="M2.5 9.5C5 6.5 19 6.5 21.5 9.5c-3 3-16 3-19 0ZM8 6.7C8.5 4 15.5 4 16 6.7" /><path d="M12 12v9M8 12l-2 6M16 12l2 6" /></>,
  tide: <><path d="M3 18c2.5 0 2.5-3 5-3s2.5 3 5 3 2.5-3 5-3 2 1 3 2" /><path d="M5 11.5C6 6.5 9.5 4 14 4c-2 1.5-2.5 3-2 5 3.5-.5 5.5 1 6 3.5" /></>,
  human: <><path d="M12 3.2 14.4 9l6.1.4-4.7 3.9 1.6 6L12 16l-5.4 3.3 1.6-6L3.5 9.4 9.6 9Z" /><path d="M12 9.2v4.2" /></>,
  swarm: <><path d="M12 21c-1.5-4-1.5-7 0-10 1.5 3 1.5 6 0 10ZM9.3 18.5C5 16.5 3.2 12 4.3 5.5 7.5 8 9.3 11 9.2 14.5M14.7 18.5c4.3-2 6.1-6.5 5-13-3.2 2.5-5 5.5-4.9 9" /><path d="M12 3.2v3.6" /></>,
  radiant: <><path d="M3 18.5h18M6.3 18.5a5.7 5.7 0 0 1 11.4 0M12 9V3.8M6 11.6 3.6 8.2M18 11.6l2.4-3.4" /><path d="M8.5 21.5h7" /></>,
  dark: <><path d="M3.2 5h17.6L12 20.8Z" /><path d="M8.4 9.6h7.2" strokeWidth="2.6" /></>,
  meteor: <><circle cx="16" cy="16" r="4.6" /><path d="M12 12 3.8 3.8M16.2 9.2 11 3.8M9.2 16.2 3.8 11" /></>,
  sunray: <><circle cx="12" cy="5" r="2.6" /><path d="M12 10v8M7.8 9.4 5.6 17M16.2 9.4l2.2 7.6M4 21h16" /></>,
  bridge: <><path d="M2.8 18.5C6 8 18 8 21.2 18.5M8 12.4v6M12 10.8v7.7M16 12.4v6M2 18.5h20" /></>,
  rails: <><path d="M6.5 3v11M12 3v15M17.5 3v11M4 17h5M15 17h5M9 21h6" /></>,
  rift: <><path d="M13.8 2.5 8.6 10l5.2 2.6-4.4 8.9M17.4 6.2l2.8 2.2M4.4 15.4l2.4 2.2M17.8 15.2l2.8 1.4M3.8 7l2.8 1.2" /></>,
  meteors: <><circle cx="7.5" cy="17" r="3.6" /><path d="M10.6 14 20.5 4.5M8 12 13 3.5M12.6 17.2 20.5 12" /></>,
  stars: <><path d="m15.5 2.8 1.5 3.7 3.7 1.5-3.7 1.5-1.5 3.7L14 9.5 10.3 8 14 6.500ZM6.5 11.500l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.100Z" /><path d="M14 17.500h6.500M12 21h6" /></>,
  secondsun: <><circle cx="12" cy="10.5" r="4.2" /><circle cx="12" cy="10.5" r="8" strokeDasharray="2.2 3" /><path d="M4 21.500h16" /></>,
  zerohour: <><circle cx="12" cy="12" r="8.2" /><circle cx="12" cy="12" r="3" fill="currentColor" /><path d="m4 4 2.2 2.200M20 4l-2.2 2.200M4 20l2.2-2.200M20 20l-2.2-2.2" /></>,
  lastcomet: <><circle cx="16.2" cy="16.2" r="5" /><path d="M12.6 12.6 2.8 2.800M16.5 10 10.5 3.500M10 16.5 3.5 10.5" /><path d="M14.8 16.200h2.800M16.2 14.800v2.8" /></>,
  eye: <><path d="M2.5 12C6 5.8 18 5.8 21.5 12 18 18.2 6 18.2 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  chief: <><path d="M3.5 5.5h17v13h-17ZM3.5 10h17M9.2 5.5v13" /><circle cx="15" cy="14.3" r="1.6" /></>,
  front: <><path d="M3 18.5h18M5.5 14.5 9 11M5.5 11l3.5 3.5M18.5 14.5 15 11M18.5 11 15 14.5M12 6v7" /></>,
  follow: <><circle cx="12" cy="8" r="3.4" /><path d="M6 20c.4-4 2.4-6 6-6s5.6 2 6 6M3 7V3.5h3.5M21 7V3.5h-3.5" /></>,
  free: <><path d="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" /></>,
  drone: <><path d="M9 12h6l1.5 3h-9ZM5.5 7.5 9.5 12M18.5 7.5 14.5 12" /><path d="M2.5 7.5h6M15.5 7.5h6" /><path d="M10 18.5h4" /></>,
  dock: <><path d="M4 20.5h16M7 20.5v-4h10v4M12 3v9M8.5 8.8 12 12.3l3.5-3.5" /></>,
  dice: <><path d="M4.5 4.5h15v15h-15Z" /><path d="M8.7 8.7h.1M15.3 8.7h.1M12 12h.1M8.7 15.3h.1M15.3 15.3h.1" strokeWidth="2.6" /></>,
  map: <><path d="m3 6.5 6-2.5 6 2.5 6-2.5v13.5L15 20l-6-2.5L3 20ZM9 4v13.5M15 6.5V20" /></>,
  ore: <><path d="M7.5 20.5 4 13l3.5-6 3.5 6ZM15.5 20.5 11 10.5l4.5-8 4.5 8Z" /></>,
  well: <><path d="M5 20.5h14M7.5 20.5c0-5 1.2-8 4.5-8s4.5 3 4.5 8M12 12.5V3M8 7l4-4 4 4" /></>,
  arsenal: <><path d="M4.5 20.5V9.5L6.5 5l2 4.5v11ZM10 20.5V7.5L12 3l2 4.5v13ZM15.5 20.5V9.5l2-4.5 2 4.5v11ZM3 20.5h18" /></>,
  gate: <><circle cx="12" cy="11.5" r="8.5" /><circle cx="12" cy="11.5" r="4.8" /><path d="M7 20.5h10" /></>,
  pulsar: <><circle cx="12" cy="12" r="3.6" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" /></>,
  nano: <><path d="M7 18.5a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.3 1.4 3.8 3.8 0 0 1-.4 7.6Z" /><path d="M12 10.5v5M9.5 13h5" /></>,
  mercs: <><path d="M5 14.5a7 7 0 0 1 14 0v2H5ZM3 16.5h18M8.5 20.5h7M12 7.5v4" /></>,
  wrecks: <><path d="M6 10a6 6 0 0 1 12 0v4l-2 2v4.5H8V16l-2-2ZM10.5 20.5V18M13.5 20.5V18" /><path d="M9.3 11.7h.1M14.6 11.7h.1" strokeWidth="2.8" /></>,
  salvage: <><path d="M12 2.500v4M6.5 14.500v-3a5.500 5.500 0 0 1 11 0v3h-3.600v-3a1.900 1.900 0 0 0-3.800 0v3Z" /><path d="M6.500 12.200h3.600M13.900 12.200h3.600M5 20.500l3-2.500 3 2.500 3-2.500 3 2.500h2" /></>,
  aegis: <><path d="M3 18.500a9 9 0 0 1 18 0Z" /><path d="M12 9.500v9M4.800 13.500h14.400M7.700 10.800 9.500 18.500M16.300 10.800 14.500 18.500M12 3v2.500M5 5.500l1.500 2M19 5.500l-1.500 2" /></>,
  skygun: <><path d="m6.500 13.200 9.700-9.700 4.300 4.300-9.700 9.700ZM13.600 6.100l4.300 4.300" /><path d="M4 20.500h12M6 20.500c0-3 1-5 3.200-5.600" /></>,
  drones: <><path d="m12 2.800 3.700 2.100v4.300L12 11.300 8.300 9.200V4.900ZM7.500 11.800l3.700 2.100v4.300l-3.700 2.100-3.700-2.100v-4.300ZM16.500 11.800l3.700 2.100v4.300l-3.700 2.100-3.700-2.100v-4.300Z" /></>,
  belt: <><circle cx="8" cy="16" r="4.500" /><path d="M11.500 12.500 20.500 3.500M8.500 9 13 4.500M15 15.500l4.500-4.500" /><path d="M7 15h.1M9.300 17.300h.1" strokeWidth="2.400" /></>,
  flare: <><circle cx="12" cy="12" r="4.200" /><path d="M12 2.500v2.800M12 18.700v2.800M2.500 12h2.800M18.700 12h2.800" /><path d="M16.500 7.500c1.500-2.500 3.500-2 3-4.500M7.500 16.500c-1.500 2.500-3.500 2-3 4.500" /></>,
  dust: <><path d="M3 8h11.500a2.700 2.700 0 1 0-2.600-3.500M3 12h15.500a2.700 2.700 0 1 1-2.600 3.500M3 16h8a2.500 2.500 0 1 1-2.400 3.200" /></>,
  ion: <><path d="M7 11.500a3.800 3.800 0 0 1-.3-7.500 5.200 5.200 0 0 1 10 .9 3.400 3.400 0 0 1 .3 6.600" /><path d="m13 9-3.500 5.500h4L10.500 21" /></>,
  cargo: <><path d="M4 9.500C4 5 8 3 12 3s8 2 8 6.500l-8-1.500ZM4 9.500l5 5.500M20 9.500 15 15M12 8v7" /><path d="M8.500 15h7v5.500h-7Z" /></>,
  rich: <><path d="M12 20.500 8 13l4-7 4 7ZM5.500 20.500 3 16l2.500-4.500M18.500 20.500 21 16l-2.500-4.500M3 20.500h18" /><path d="M12 2v1.500M8.500 3l.7 1.300M15.500 3l-.7 1.300" /></>,
  lean: <><path d="M4 12h5M15 12h5M7.500 8.500 4 12l3.500 3.500M16.500 8.500 20 12l-3.500 3.500" /><path d="M13.500 6.500l-3 11" /></>,
  nova: <><circle cx="12" cy="12" r="3.200" /><path d="m12 2 1.800 5.300L18.500 4.500l-2.300 5 5.300 1.600-5 2.400 2.800 4.800-5.300-2-1.300 5.700-2.200-5.300-4.900 2.800 1.800-5.300L2 12.500l5-1.800L4.500 5.500l5.200 2Z" /></>,
  relics: <><path d="M5 20.500h14M7 20.500V9l5-5.500L17 9v11.500" /><circle cx="12" cy="12" r="2.600" /><path d="M12 9.400V8M12 16v-1.400M3 6l1.500 1.500M21 6l-1.500 1.500" /></>,
} as const
type OwnName = keyof typeof paths
export type GlyphName = OwnName | SharedName
export function Glyph({ name, size = 20 }: { name: GlyphName; size?: number }) {
  if (!(name in paths)) return <Shared name={name as SharedName} size={size} />
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name as OwnName]}</svg>
}
export const KIND_GLYPH: Record<BuildKind, GlyphName> = { camp: 'camp', tower: 'turret', hall: 'flask' }
export const TACTIC_GLYPH: Record<string, GlyphName> = { orbital: 'beam', droppods: 'pod', overdrive: 'rage', repair: 'heart', acidrain: 'rain', eruption: 'burst', pheromone: 'rage', slime: 'heart', laststand: 'mothership', awakening: 'tide',
  sunstorm: 'sunray', lightbridge: 'bridge', highnoon: 'rage', morningdew: 'heart', secondsun: 'secondsun', railstorm: 'rails', shadowdrop: 'rift', overclock: 'rage', selfrepair: 'heart', zerohour: 'zerohour',
  meteorrain: 'meteors', shootingstars: 'stars', blazeup: 'rage', gatherdust: 'heart', lastcomet: 'lastcomet' }
export const siteGlyph = (kind: SiteKind): GlyphName => kind
export const skyGlyph = (sky: SkyId): GlyphName => sky
export const raceGlyph = (race: RaceId): GlyphName => race
