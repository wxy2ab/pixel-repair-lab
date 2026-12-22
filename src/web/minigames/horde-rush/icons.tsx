// Line pictures for the buttons of the game, drawn on a 24 by 24 grid.
import type { ReactNode } from 'react'

const SHAPES = {
  core: <><path d="M12 2.5 18 9l-6 12.5L6 9Z" /><path d="M6 9h12M12 2.5 9.4 9 12 21.5 14.6 9Z" /></>,
  coin: <><circle cx="12" cy="12" r="8.5" /><path d="m12 7.6 3.2 4.4-3.2 4.4L8.8 12Z" /></>,
  flag: <><path d="M5.5 21V3.5" /><path d="M5.5 4.5h12l-3 4 3 4h-12" /></>,
  horde: <><path d="M5 9 3 4l5 2.4M19 9l2-5-5 2.4" /><path d="M12 5.5c4.4 0 7 2.7 7 6.8 0 4.6-3 7.2-7 7.2s-7-2.6-7-7.2c0-4.1 2.6-6.8 7-6.8Z" /><path d="M9 11.6v.8m6-.8v.8M9 16c2 1 4 1 6 0" /></>,
  shield: <path d="M12 3 5 5.5V11c0 4.8 2.9 8 7 10 4.1-2 7-5.2 7-10V5.5Z" />,
  tower: <><path d="M7 21 8.4 10h7.2L17 21Z" /><path d="M6 10V4.5h2.6V7h2.1V4.5h2.6V7h2.1V4.5H18V10Z" /><path d="M12 14v3" /></>,
  camp: <><path d="M3 20 12 6l9 14Z" /><path d="M12 20v-6m0-8V2.5l4.5 1.6L12 5.6M9.6 20 12 14l2.4 6" /></>,
  wing: <><path d="M3 6c4.5 0 8.6 1.6 11 5.4 1.5 2.4 3.6 3.4 7 3.6-2.6 2.8-6.6 3.9-10 2.4" /><path d="M3 6c.6 3.2 2 5.4 4.6 6.6M5 11.4c.8 2.6 2.6 4.2 5 5" /></>,
  lab: <><path d="M9 3h6M10 3v6l-5.4 9A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-3L14 9V3" /><path d="M7.6 15h8.8" /></>,
  hero: <><path d="m14 4 6-1-1 6-9 9-3-3Z" /><path d="m5 13 6 6M7.6 16.4 4 20" /></>,
  wall: <><path d="M3 20V7h3v2.5h3V7h6v2.5h3V7h3v13Z" /><path d="M3 14.5h18M9 9.5v5m6-5v5M6.5 14.5V20M12 14.5V20m5.5-5.5V20" /></>,
  mine: <><circle cx="12" cy="13.5" r="6" /><path d="M12 7.5V4M6.3 9.3 4 7m13.7 2.3L20 7M3 14.5h3m12 0h3M10.2 13.5h3.6" /></>,
  play: <path d="M7 4.5v15l12-7.5Z" />,
  fast: <path d="M4 5v14l8-7ZM12.5 5v14l8-7Z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  up: <path d="M12 20V5m-6 6 6-6 6 6" />,
  sell: <><path d="M4 7h16M9 7V4.5h6V7" /><path d="m6 7 1 13.5h10L18 7M10 11v6m4-6v6" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  road: <><path d="M8 21 10.5 3h3L16 21" /><path d="M12 6v2m0 3v2.4m0 3.2V20" /></>,
  front: <><circle cx="12" cy="12" r="7" /><path d="M12 2v5m0 10v5M2 12h5m10 0h5" /></>,
  follow: <><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5" /><circle cx="12" cy="12" r="2.6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3.4 2" /></>,
  star: <path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.3L12 17l-5.6 3.2 1.2-6.3L3 9.6l6.3-.8Z" />,
  horn: <><path d="M4 10.5v3.2c5 .4 9.5 2 13.5 5.3V5.2C13.5 8.5 9 10.1 4 10.5Z" /><path d="M7.5 14.2 8.6 19h2.6l-.8-4M20.5 9.8v4.6" /></>,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.7 9.5a2.4 2.4 0 1 1 3.5 2.2c-.9.5-1.2 1-1.2 1.9M12 16.6v.1" /></>,
  map: <><path d="m3.5 6 5.5-2 6 2 5.5-2v14l-5.5 2-6-2-5.5 2Z" /><path d="M9 4v14m6-12v14" /></>,
  robot: <><path d="M12 8V4.6M2.6 12.2v3.2m18.8-3.2v3.2M9 12.6v1.2m6-1.2v1.2M9.6 16.6h4.8" /><rect x="5" y="8" width="14" height="11.5" rx="3.6" /><circle cx="12" cy="3.4" r="1.1" /></>,
  back: <path d="M9 6 4 11l5 5M4 11h10a6 6 0 0 1 6 6v1" />,
  hammer: <><path d="m12.6 4.2 7.2 7.2-3 3-7.2-7.2Z" /><path d="M12 9.6 4 17.6a1.7 1.7 0 0 0 2.4 2.4l8-8" /></>,
  chevron: <path d="m5.5 9 6.5 6.5L18.5 9" />,
} satisfies { [name: string]: ReactNode }
export type GlyphName = keyof typeof SHAPES

export function Glyph({ name, size = 20, fill = false }: { name: GlyphName; size?: number; fill?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} fillOpacity={fill ? .28 : undefined} stroke="currentColor" strokeWidth="1.9"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{SHAPES[name]}</svg>
}
