// Line drawings for actions that have no model of their own, on a 24 by 24 grid.
const paths = {
  crystal: <><path d="M12 2.5 18.5 9 12 21.5 5.5 9Z" /><path d="M5.5 9h13M9 9l3 12 3-12-3-6.2Z" /></>,
  order: <><path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4Z" /><path d="m12 7.6 1.4 2.9 3.2.4-2.4 2.2.6 3.2-2.8-1.6-2.8 1.6.6-3.2-2.4-2.2 3.2-.4Z" /></>,
  hammer: <><path d="m13.5 6.5 4 4M4 20l9.5-9.5M10.5 3.5l3 3-3.2 3.2-3-3a5 5 0 0 1 3.2-3.2ZM17.5 10.5l2.7 2.7" /></>,
  auto: <><path d="M20 12a8 8 0 0 1-14.2 5M4 12a8 8 0 0 1 14.2-5" /><path d="M18.6 3v4.2h-4.2M5.4 21v-4.2h4.2" /><path d="m12.6 9-2.2 3.2h3.2L11.4 15.4" /></>,
  up: <><path d="m5 13 7-7 7 7M5 19l7-7 7 7" /></>,
  wreck: <><path d="M4 20h16M6 20v-6l3-3 2 2 3-5 4 5v7" /><path d="m9 4 1.5 3M15 3l-1 2.6" /></>,
  pause: <><path d="M8 5v14M16 5v14" /></>,
  play: <><path d="m7 4.5 12 7.5-12 7.5Z" /></>,
  book: <><path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.500-.4 6.500 0 8.500 1.500 2-1.500 5-1.900 8.500-1.500V5C17 4.600 14 5 12 6.500Zm0 0v13" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  swords: <><path d="m4 4 11 11M20 4 9 15M13.500 17.500l4-4M6.500 13.500l4 4M16 16l4 4M8 16l-4 4" /></>,
  tent: <><path d="M12 4 3 19h18ZM12 4v2M9.200 19 12 12l2.800 7" /></>,
  dragon: <><path d="M4 19c1-5 3-7 6-7-1-3 0-6 3-8 0 2 1 3 3 4l4 2-1.500 2.500L15 13c1 3 0 5-3 6-3 .800-5.500.500-8 0Z" /><path d="M15.200 9.200h.1" /></>,
  flask: <><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.800 3h10.400a2 2 0 0 0 1.800-3l-5-9V3M7.500 15h9" /></>,
  horn: <><path d="M4 10v4l10 4V6ZM14 8.500a4 4 0 0 1 0 7M6.500 15l1 5h3l-1-3.800" /></>,
  rage: <><path d="M12 21c-4 0-6.500-2.500-6.500-6C5.500 11 9 9.500 9 5c3 1 4 3.500 4 5.500 1-.500 1.500-1.500 1.500-3 2.500 1.500 4 4.500 4 7.500 0 3.500-2.500 6-6.500 6Z" /></>,
  bolt: <><path d="M13.500 2.500 5 13.500h6l-1 8 8.500-11h-6Z" /></>,
  heart: <><path d="M12 20.500C5 15.500 3.500 12 3.500 9A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8.500 2c0 3-1.500 6.500-8.500 11.500Z" /><path d="M12 10v5M9.500 12.500h5" /></>,
  fire: <><path d="M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .300 1.500 1 2 1.700 2C10.200 8.500 10.500 5.500 12 3Z" /><path d="M4 21.500h16" /></>,
  shield: <><path d="M12 3 4.500 5.800v5.700c0 4.500 3 7.800 7.500 9.500 4.500-1.700 7.500-5 7.500-9.500V5.800Z" /><path d="M12 7v10M8 11.500h8" /></>,
  halt: <><path d="M12 5 4 19h16ZM4 5l16 15" /></>,
  drought: <><path d="M12 4 17.500 9.500 12 20 6.500 9.500ZM4 4l16 16" /></>,
  sweep: <><path d="M3 15c3-6 6-6 9-3s6 3 9-3M3 19.500c3-4 6-4 9-1.500s6 2 9-2M17 5l4 1-2 3.500" /></>,
  flag: <><path d="M6 21V3M6 4h11l-2.500 4L17 12H6" /></>,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></>,
  star: <><path d="m12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8Z" /></>,
  route: <><circle cx="5.500" cy="18" r="2.500" /><circle cx="18.500" cy="6" r="2.500" /><path d="M8 18h7a3.500 3.500 0 0 0 0-7H9.500a3 3 0 0 1 0-5H16" /></>,
  robot: <><rect x="4.500" y="8" width="15" height="11.500" rx="3" /><path d="M12 8V4.500M10.500 3.500h3M2.500 12.500v3M21.500 12.500v3M9 12.500v1.500M15 12.500v1.500M9.500 16.800h5" /></>,
  tower: <><path d="M7 21 8.500 9h7L17 21ZM7 9V4h2.500v2h5V4H17v5ZM11 21v-4h2v4" /></>,
  lock: <><rect x="5" y="10.500" width="14" height="10" rx="2" /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></>,
} as const
export type GlyphName = keyof typeof paths
export function Glyph({ name, size = 20 }: { name: GlyphName; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>
}
export const SKILL_GLYPH: Record<string, GlyphName> = { muster: 'horn', drumroll: 'horn', howl: 'rage', rage: 'rage', thunder: 'bolt', firestorm: 'fire', renewal: 'heart', bulwark: 'shield' }
export const AID_GLYPH: Record<string, GlyphName> = { gold: 'crystal', shield: 'shield', jam: 'halt', starve: 'drought', mend: 'hammer', strike: 'sweep', troops: 'swords' }
export const RESORT_GLYPH: Record<string, GlyphName> = { horde: 'horn', wrath: 'bolt', soul: 'dragon' }
export const KIND_GLYPH: Record<string, GlyphName> = { camp: 'tent', battery: 'dragon', support: 'flask' }
