const paths = {
  settings: <><path d="m8 3 .5-1h3l.5 1 .3 1.2 1.4.8 1.6-.4 1.5 2.6-1.1 1.2v1.8l1.1 1.2-1.5 2.6-1.6-.4-1.4.8-.4 1.6H8.1l-.4-1.6-1.4-.8-1.6.4-1.5-2.6 1.1-1.2V8.4L3.2 7.2l1.5-2.6 1.6.4 1.4-.8Z" /><circle cx="10" cy="9.4" r="2.6" /></>,
  gamepad: <><path d="M5.5 5.5h9c2.1 0 3.3 2.6 3.8 7 .4 3.4-1.7 3.7-4.5.7H6.2c-2.8 3-4.9 2.7-4.5-.7.5-4.4 1.7-7 3.8-7Z" /><path d="M4.6 9.1h4m-2-2v4m6.7-1h.1m1.7-2h.1" /></>,
  sound: <><path d="M3 8h3l4-3.5v11L6 12H3z"/><path d="M13 7a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10"/></>,
  mute: <><path d="M3 8h3l4-3.5v11L6 12H3z"/><path d="m13 8 4 4m0-4-4 4"/></>,
  touch: <><path d="M7.5 10V4.7a1.4 1.4 0 0 1 2.8 0v4.5l.8-.2a1.7 1.7 0 0 1 2 .6 1.9 1.9 0 0 1 2.5.9c1.6-.3 2.4.8 2.1 2.4l-.7 3.3a3 3 0 0 1-3 2.3h-2.5a4 4 0 0 1-3-1.4l-4.4-5a1.4 1.4 0 0 1 1.9-2Z" /></>,
  sliders: <><path d="M3 6h6m4 0h4M3 14h2m4 0h8" /><circle cx="11" cy="6" r="2" /><circle cx="7" cy="14" r="2" /></>,
  modules: <><rect x="2.5" y="2.5" width="6" height="6" rx="1.6" /><rect x="11.5" y="2.5" width="6" height="6" rx="1.6" /><rect x="2.5" y="11.5" width="6" height="6" rx="1.6" /><rect x="11.5" y="11.5" width="6" height="6" rx="1.6" /></>,
  challenge: <><path d="M4.5 17.5v-15" /><path d="M4.5 3.5h9.8l-2 3.4 2 3.4H4.5" /></>,
  record: <><path d="M4 5h12M4 10h12M4 15h7" /><path d="m13.2 15 1.6 1.6 3-3.4" /></>,
  algorithms: <><path d="m6.5 6-4 4 4 4" /><path d="m13.5 6 4 4-4 4" /><path d="m11.4 3.6-2.8 12.8" /></>,
  preview: <><path d="M1.8 10S4.8 4.4 10 4.4 18.2 10 18.2 10 15.2 15.6 10 15.6 1.8 10 1.8 10Z" /><circle cx="10" cy="10" r="2.5" /></>,
  collapse: <><rect x="2.5" y="3.5" width="15" height="13" rx="2.4" /><path d="M7.5 3.5v13" /><path d="m13 8-2 2 2 2" /></>,
  expand: <><rect x="2.5" y="3.5" width="15" height="13" rx="2.4" /><path d="M7.5 3.5v13" /><path d="m11.4 8 2 2-2 2" /></>,
  compact: <><rect x="2.5" y="3" width="15" height="14" rx="2" /><path d="M8.5 3v14M5.5 6.5v.6m0 2.6v.6m0 2.6v.6" /></>,
  pin: <><path d="m6.5 3.5 7 0-1.3 2.1v3.2l2.4 2.9H5.4l2.4-2.9V5.6Z" /><path d="M10 12v5" /></>,
  previous: <path d="m12.5 4.5-5.5 5.5 5.5 5.5" />,
  next: <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  fullscreen: <path d="M3 8V3h5m4 0h5v5M3 12v5h5m4 0h5v-5" />,
  landscape: <><rect x="1.5" y="5" width="17" height="10" rx="2" /><path d="M15.5 9v2" /></>,
  refresh: <><path d="M16.2 8.2A6.4 6.4 0 1 0 16.4 12" /><path d="M16.6 3.8v4.6H12" /></>,
} as const

export type IconName = keyof typeof paths

/** Line icons drawn on a 20 by 20 grid. They are decorative; the button text carries the name. */
export function Icon({ name, size = 17 }: { name: IconName; size?: number }) {
  return <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]}</svg>
}

export function FerryDockIcon() {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 32 28" className="ferry-dock-icon">
    <path fill="#ffe0a5" d="M7 15V7h5V4h8v3h4v8z" />
    <path fill="#206882" d="M9 9h4v4H9zm6 0h4v4h-4z" />
    <path fill="#ffac5e" d="M2 15h28l-6 8H8z" />
    <path fill="none" stroke="#8ee4ea" strokeWidth="2" d="M2 24q4 3 8 0 4 3 8 0 4 3 10 0" />
  </svg>
}
