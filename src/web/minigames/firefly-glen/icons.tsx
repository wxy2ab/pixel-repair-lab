// Small drawings for buttons, bubbles and lists, all on a grid of 24 by 24.
const ART = {
  rain: '<path d="M6.8 14.2a3.9 3.9 0 0 1 .2-7.8 5.4 5.4 0 0 1 10.3 1.3 3.3 3.3 0 0 1 .2 6.5z"/><path d="M8.4 17.4l-1 2.8M12.4 17.4l-1 2.8M16.4 17.4l-1 2.8"/>',
  sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2.6v2.5M12 18.9v2.5M2.6 12h2.5M18.9 12h2.5M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M5.4 18.6l1.7-1.7M16.9 7.1l1.7-1.7"/>',
  breeze: '<path d="M3 8.8h10.4a2.7 2.7 0 1 0-2.6-3.5M3 12.6h15a2.8 2.8 0 1 1-2.7 3.6M3 16.4h7.2a2.2 2.2 0 1 1-2 3.1"/>',
  spark: '<path d="M11 3.2c.7 4.8 3 7.1 7.8 7.8-4.8.7-7.1 3-7.8 7.8-.7-4.8-3-7.1-7.8-7.8 4.8-.7 7.1-3 7.8-7.8z"/><path d="M19 16.2v4.6M16.7 18.5h4.6"/>',
  thread: '<circle cx="5" cy="17" r="2.4"/><circle cx="19" cy="17" r="2.4"/><path d="M6.9 15.4C9.4 13 10 10 12 10s2.6 3 5.1 5.4"/><path d="M12 10C9.6 9.8 7 8.2 7.6 6.2 8.3 4 11.4 5.8 12 10zM12 10c2.4-.2 5-1.8 4.4-3.8C15.7 4 12.6 5.8 12 10z"/>',
  lamp: '<path d="M9.2 7.2h5.6l2.2 3.4v5.2l-2.2 3.4H9.2L7 15.8v-5.2z"/><path d="M12 7.2V4.4M9.8 4.4h4.4M10.4 21.6h3.2M12 10.2c1.7 1.7 1.9 3.2 0 5-1.9-1.8-1.7-3.3 0-5z"/>',
  folk: '<circle cx="9" cy="8" r="3.3"/><path d="M3 19.5c.3-4 2.6-6 6-6s5.7 2 6 6z"/><path d="M15.3 5.2a3 3 0 0 1 0 5.7M17.3 13.9c2.2.7 3.4 2.5 3.7 5.6"/>',
  food: '<path d="M12 21.5V9M12 9c-2.3-.7-3-2.7-2-5.5C12.8 4.2 13.5 6.5 12 9zM12 13.5c-3 .3-4.8-1-5-3.7 3-.4 4.7 1 5 3.7zM12 13.5c3 .3 4.8-1 5-3.7-3-.4-4.7 1-5 3.7zM12 18.2c-3 .3-4.8-1-5-3.7 3-.4 4.7 1 5 3.7zM12 18.2c3 .3 4.8-1 5-3.7-3-.4-4.7 1-5 3.7z"/>',
  wood: '<path d="M6.5 7.5h11.2c1.6 0 2.8 2 2.8 4.5s-1.2 4.5-2.8 4.5H6.5"/><ellipse cx="6.5" cy="12" rx="3" ry="4.5"/><path d="M6.5 10.6c.9.7.9 2.1 0 2.8M12 10.5h3.5M11 13.7h5"/>',
  joy: '<path d="M12 20C5.5 15.8 3 12.6 3 9.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 9 2.2c0 3.4-2.5 6.6-9 10.8z"/>',
  glow: '<ellipse cx="12" cy="14" rx="3.4" ry="5"/><path d="M9 15h6M12 9V6.8M10.6 6 9.2 4M13.4 6l1.4-2M8.6 11.5C5.5 9 3.5 9.3 3 11.5c1.8 2 3.7 2.3 5.6 1.5M15.4 11.5c3.1-2.5 5.1-2.2 5.6 0-1.8 2-3.7 2.3-5.6 1.5"/>',
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3"/>',
  play: '<path d="M8 5.2 18.5 12 8 18.8z" fill="currentColor"/>',
  dawn: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/><path d="M15 4h4l-4 4.5h4"/>',
  night: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  book: '<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V4.8C17 4.5 14 5 12 6.5zM12 6.5v13.4"/>',
  watch: '<path d="M2.5 12C5 7.7 8.2 5.7 12 5.7s7 2 9.5 6.3c-2.5 4.3-5.7 6.3-9.5 6.3S5 16.3 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  photo: '<path d="M3.5 8h4l1.7-2.8h5.6L16.5 8h4v11h-17z"/><circle cx="12" cy="13.2" r="3.4"/>',
  home: '<path d="M3 18.5 8.5 9l3.2 5 2.8-4.2 6.5 8.7z"/><circle cx="16.8" cy="6.3" r="1.9"/>',
  under: '<path d="M3 6.5h18M6 6.5c0 2-1 3-1 5.5 0 4.5 3 7.5 7 7.5s7-3 7-7.5c0-2.5-1-3.5-1-5.5"/><path d="M12 9.5v5M9.8 12.5l2.2 2.2 2.2-2.2"/>',
  over: '<path d="M3 17.5h18M12 14V5M8.5 8.3 12 4.8l3.5 3.5"/>',
  build: '<path d="M13.2 8.8 5 17a2 2 0 0 0 2.8 2.8L16 11.6"/><path d="M11.5 5.5c2.3-1.8 5-1.7 7 0l2.2 2.2-3.5 3.5-2-2-1.8.2-1.5-1.5.2-1.8z"/>',
  tree: '<path d="M12 21v-7M12 17l-3-2.5M8 14.5A4.5 4.5 0 0 1 6 6.3 5.9 5.9 0 0 1 12 3a5.9 5.9 0 0 1 6 3.3 4.5 4.5 0 0 1-2 8.2z"/>',
  star: '<path d="m12 3.3 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.7l6-.9z" fill="currentColor"/>',
  unstar: '<path d="m12 3.3 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6L3.3 9.7l6-.9z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', next: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>', check: '<path d="m4.5 12.5 5 5 10-11"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14v2.5"/>',
  goal: '<path d="M6 21V4M6 4.5c4-2 7 2 12 0v8.5c-5 2-8-2-12 0"/>',
  clear: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2.6v2.5M12 18.9v2.5M2.6 12h2.5M18.9 12h2.5M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M5.4 18.6l1.7-1.7M16.9 7.1l1.7-1.7"/>',
  cloud: '<path d="M6.8 18a4.2 4.2 0 0 1 .2-8.4 5.8 5.8 0 0 1 11 1.4 3.5 3.5 0 0 1 .2 7z"/>', mist: '<path d="M4 8h11M18 8h2M4 12h4M11 12h9M4 16h9M16 16h4"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  guest: '<ellipse cx="12" cy="16" rx="4.6" ry="3.9"/><circle cx="6" cy="11" r="1.9"/><circle cx="9.8" cy="6.8" r="1.9"/><circle cx="14.2" cy="6.8" r="1.9"/><circle cx="18" cy="11" r="1.9"/>',
  net: '<ellipse cx="9.5" cy="9" rx="6" ry="5.5"/><path d="m14 13 6.5 7.5M4 10.5C5 15 7.5 18 10.5 19c.5-1.5.8-3 .5-4.5M7 4v9.5M12 4v9.5M3.7 8h11.6"/>',
  move: '<path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5"/>',
  promise: '<rect x="3.5" y="6" width="17" height="12.5" rx="2"/><path d="m4 7.5 8 6 8-6"/>', help: '<path d="M8.8 9a3.3 3.3 0 1 1 4.7 3c-1 .5-1.5 1.2-1.5 2.5M12 18.5v.1" stroke-width="2.3"/>', gear: '<path d="M4 7h8.5M16.5 7H20M4 12h3M11 12h9M4 17h10M18 17h2"/><circle cx="14.5" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="17" r="2"/>',
  save: '<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 19.5h15"/>', bin: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>', gate: '<path d="M5 20.5V11a7 7 0 0 1 14 0v9.5M9 20.5V12a3 3 0 0 1 6 0v8.5M3 20.5h18"/>',
  walk: '<circle cx="13" cy="4.8" r="1.9"/><path d="m9 21 2.5-6 -1-3.5 1.5-4 3 2.5h3M11.5 15l3.5 2 .5 4M12 7.5 8.5 9.5 8 12.5"/>',
  heart: '<path d="M12 20C5.5 15.8 3 12.6 3 9.2A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 9 2.2c0 3.4-2.5 6.6-9 10.8z" fill="currentColor"/>', note: '<path d="M9 17.5V6l9-2v11.5" /><circle cx="6.8" cy="17.7" r="2.5" fill="currentColor"/><circle cx="15.8" cy="15.7" r="2.5" fill="currentColor"/>',
  idea: '<path d="M9 16.5c0-2-3-3.2-3-6.8a6 6 0 0 1 12 0c0 3.6-3 4.8-3 6.8zM9.5 20h5"/>', sweat: '<path d="M12 4c3.5 5 5 7.6 5 10a5 5 0 0 1-10 0c0-2.4 1.5-5 5-10z" fill="currentColor"/>',
  cross: '<path d="M4 9c4 0 5-1 5-5M15 4c0 4 1 5 5 5M20 15c-4 0-5 1-5 5M9 20c0-4-1-5-5-5"/>', zzz: '<path d="M4 13h6l-6 7h6M13 4h7l-7 8h7"/>', leaf: '<path d="M5 19C4 10 9 4.5 19.5 4.5 20 14.5 14.5 20 6.5 17.5M5 19c2.5-5 5.5-7.5 9.5-9.5"/>',
} as const
export type IconName = keyof typeof ART
/** The same drawing for nodes made without React. */
export const drawing = (name: IconName, size = 24) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[name]}</svg>`
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg className="fg-icon" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ART[name] }} />
}
