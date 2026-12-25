// Small line icons for the Hero Towers HUD (24 × 24, drawn with currentColor).
import type { ReactNode } from 'react'

const glyphs: Record<string, ReactNode> = {
  castle: <><path d="M3 21V9h3v3h3V6h6v6h3V9h3v12Z" fill="currentColor" fillOpacity=".19" />
    <path d="M12 6V1.8l5 1.5L12 5M9 21v-3a3 3 0 0 1 6 0v3M12 9v2" /></>,
  absorbguard: <><path d="M12 2 21 6v6l-3 6-6 4-6-4-3-6V6Z" /><path d="M6 8l6 3 6-3M7 12l5 3 5-3M12 15v3" /></>,
  wardweaver: <><circle cx="12" cy="12" r="9.5" /><path d="m12 6 3.5 6-3.5 6-3.5-6ZM2 12h3m14 0h3M12 2v2m0 16v2" /></>,
  archer: <><path d="M6 3c7 2 10 8 9 18" /><path d="M6 3 15 21" /><path d="m4 13 13-7" /><path d="m15 4 2 2-3 1" /></>,
  barracks: <><path d="M12 2.5 20 6v6c0 5-3.6 8-8 9.5C7.6 20 4 17 4 12V6Z" /><path d="M9 11h6M12 8v8" /></>,
  mage: <><path d="m12 2 2.4 6.2L21 9l-5 4.3 1.6 6.7L12 16.5 6.4 20 8 13.3 3 9l6.6-.8Z" /></>,
  cannon: <><circle cx="8" cy="16" r="4" /><path d="M10.5 13 20 6.5l1.5 2.5-9.6 6.4" /><path d="M3 21h10" /></>,
  binding: <><path d="M8 4a4 4 0 0 0 0 8h2" /><path d="M16 20a4 4 0 0 0 0-8h-2" /><path d="M9 12h6" /><path d="m5 18 2-2m10-8 2-2" /></>,
  bomb: <><circle cx="11" cy="14" r="7" /><path d="m15.5 8.5 2-2" /><path d="M18 3v2m3 1h-2m.5-2.5-1.5 1.5" /></>,
  quake: <><path d="M2 20h20" /><path d="m4 20 3-6 3 3 3-8 3 6 2-3 2 8" /><path d="M10 4h4M12 2v4" /></>,
  fire: <><path d="M12 21c-4 0-6.5-2.6-6.5-6 0-4 3.5-5.8 4-10 3 2 4 4.5 3.6 7 1.4-.6 2.2-2 2.4-3 2.2 2 3 4.3 3 6 0 3.4-2.5 6-6.5 6Z" /></>,
  lightning: <><path d="M13 2 5 13h6l-2 9 9-12h-6Z" /></>,
  necro: <><path d="M12 3c-4.4 0-7.5 3-7.5 7 0 2.4 1.2 4 2.8 5v3.5h9.4V15c1.6-1 2.8-2.6 2.8-5 0-4-3.1-7-7.5-7Z" /><circle cx="9" cy="10.5" r="1.6" /><circle cx="15" cy="10.5" r="1.6" /><path d="M10 18.5v2m4-2v2" /></>,
  cavalry: <><path d="M6 21v-6l-2-2 3-6 3-1 3-3 1 3 3 1 2 4-2 2-3-2-2 3v7" /><path d="M16 3 21 1" /></>,
  ballista: <><path d="M3 9c6-4 12-4 18 0" /><path d="M3 9 12 21 21 9" /><path d="M12 3v18" /><path d="m10 5 2-2 2 2" /></>,
  elves: <><path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15Z" /><path d="M5 19 14 10" /></>,
  elemental: <><circle cx="12" cy="12" r="8" /><path d="M12 4v16M4 12h16" /><circle cx="12" cy="12" r="3" /></>,
  rocket: <><path d="M12 2c3 2 4.5 5.5 4.5 9.5V16h-9v-4.5C7.5 7.5 9 4 12 2Z" /><path d="M7.5 13 4 17v3l3.5-2M16.5 13l3.5 4v3l-3.5-2" /><path d="M10 19.5 12 22l2-2.5" /><circle cx="12" cy="9" r="1.6" /></>,
  balloon: <><path d="M12 2.5c3.9 0 6.5 2.9 6.5 6.4 0 3.7-3.2 6.6-6.5 8.1-3.3-1.5-6.5-4.4-6.5-8.1 0-3.5 2.6-6.4 6.5-6.4Z" /><path d="M12 2.5v14.5M8.4 4.5c-1 3.2-.6 7.5 3.6 12.5M15.6 4.5c1 3.2.6 7.5-3.6 12.5" /><path d="M10 19h4v2.5h-4Z" /></>,
  ratnest: <><path d="M3 17c0-4.5 3.5-8 8-8 3 0 5 1.2 6.5 3L21 15l-3.5 2Z" /><circle cx="10" cy="8" r="2.4" /><circle cx="16.4" cy="14.2" r=".7" /><path d="M3 17c-1.5 0-1.5 3 .5 3H8M8 17v2M14 17v2" /><path d="M17 8.5V6l2-1.5M18.5 2.5l.5 2 2-.5" /></>,
  outriders: <><path d="M4 21v-5l-2-2 2-4 5-1 3-3 1 2 3 1 1 3-2 1-2-1-1 4v5" /><path d="M8 16v5" /><path d="M16 3c4 2 5.5 6 4 11M16 3l4 11" /><path d="m14 10 8-3" /></>,
  sentinel: <><path d="M12 2 18 6v5c0 5-2.7 8.4-6 10-3.3-1.6-6-5-6-10V6Z" /><circle cx="12" cy="10.5" r="2.5" /><path d="M12 13v4" /></>,
  watchtower: <><path d="M6 21 8 9h8l2 12" /><path d="M5 9h14l-2-4H7Z" /><path d="M12 2v3M9 13h6M8.5 17h7" /></>,
  dragon: <><path d="M3 14c3-1 5-4 6-8 1 3 2.5 4.5 4.5 5 2-3 5-4 8-4-2 2-3 4.5-3 7.5-2-1-4-1-5.5 0 0 2-1 4.5-3 6.5 0-2.5-1-4-3-5-1.5.5-3 .2-4-2Z" /><circle cx="15.5" cy="10" r=".8" /></>,
  axe: <><path d="M14 4 4 20" /><path d="M13 3.5c3 0 6.5 2.5 7.5 6.5-2.6.4-5.2-.4-7-2.2" /><path d="M13.5 7.8 16.8 5" /></>,
  ice: <><path d="M12 2v20M4 7l16 10M20 7 4 17" /><path d="m9.5 3.5 2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2" /></>,
  seal: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><circle cx="12" cy="15.5" r="1.6" /></>,
  rubble: <><path d="M3 20h18" /><path d="m4 20 2.5-5 4 1.5L9 20M10.5 16.5 13 11l4 2.5 1 6.5M14 20l-1-3.5" /></>,
  whirlwind: <><path d="M4 8c2-4 13-4 15 0" /><path d="M6 12c2-3 10-3 12 0" /><path d="M9 16c1.5-2 5-2 6 0" /><path d="M11.5 19.5h1" /></>,
  meteor: <><circle cx="15" cy="15" r="5" /><path d="m3 3 8 8M7 2l5.5 5.5M2 7l5.5 5.5" /></>,
  reinforce: <><path d="M6 21V3" /><path d="M6 4h11l-2.5 3.5L17 11H6" /><path d="M10 21h6" /></>,
  rally: <><path d="M4 10v4h3l7 5V5L7 10Z" /><path d="M18 8.5a5 5 0 0 1 0 7" /></>,
  barricade: <><path d="M3 9h18M3 15h18" /><path d="M6 5v16M12 5v16M18 5v16" /></>,
  spikes: <><path d="m2 20 3-9 3 9 4-14 4 14 3-9 3 9" /></>,
  stonewall: <><rect x="3" y="5" width="18" height="15" rx="1" /><path d="M3 10h18M3 15h18M9 5v5M15 5v5M6 10v5M12 10v5M18 10v5M9 15v5M15 15v5" /></>,
  archwall: <><path d="M2 21v-7h20v7" /><path d="M2 17h20" /><path d="M8 14V6h8v8" /><path d="M7 6V3h2v1.5h2V3h2v1.5h2V3h2v3" /><path d="M12 8.5v3" /></>,
  cannonwall: <><path d="M2 21v-8h20v8" /><path d="M2 17h20M7 13v4M12 17v4M17 13v4" /><path d="m7 10 9-4.5 1.5 3L9 13" /><circle cx="9" cy="11" r="1.5" /></>,
  fortress: <><path d="M3 21V8h4v3h3V8h4v3h3V8h4v13" /><path d="M3 8V5h1.5v1.5H6V5h1v3M17 8V5h1.5v1.5H20V5h1v3" /><path d="M10 21v-5a2 2 0 0 1 4 0v5" /></>,
  repair: <><path d="M14.5 4.5a4 4 0 0 0 5 5L12 17l-2.5 2.5a2.1 2.1 0 0 1-3-3L9 14l7.5-7.5" /><path d="m3 7 4 4M5 5 9 9" /></>,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />,
  coin: <><circle cx="12" cy="12" r="8" /><path d="M9.5 9.5c.4-1 1.4-1.5 2.5-1.5 1.4 0 2.5.8 2.5 2s-1 1.7-2.5 2-2.5.8-2.5 2 1.1 2 2.5 2c1.1 0 2.1-.5 2.5-1.5M12 6.5v11" /></>,
  skull: <><path d="M12 3c-4.4 0-7.5 3-7.5 7 0 2.4 1.2 4 2.8 5v3.5h9.4V15c1.6-1 2.8-2.6 2.8-5 0-4-3.1-7-7.5-7Z" /><circle cx="9" cy="10.5" r="1.6" /><circle cx="15" cy="10.5" r="1.6" /></>,
  pause: <path d="M8 5v14M16 5v14" />,
  play: <path d="M7 4.5v15l12-7.5Z" />,
  fast: <><path d="M3 5.5v13l8.5-6.5Z" /><path d="M12 5.5v13l8.5-6.5Z" /></>,
  follow: <><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="2.5" /><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  grip: <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" strokeWidth={3.2} />,
  fold: <path d="m6 15 6-6 6 6" />,
  unfold: <path d="m6 9 6 6 6-6" />,
  minus: <path d="M5 12h14" />,
  sword: <><path d="M19 3 9 13" /><path d="M19 3v4l-9 9" /><path d="m5 15 4 4M7 17l-3 3" /></>,
  star: <path d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6-4.9-4.6 6.6-.8Z" />,
  flag: <><path d="M5 21V3" /><path d="M5 4h12l-2.5 3.5L17 11H5" /></>,
  wave: <><path d="M3 12h3l2-6 4 12 2-6h7" /></>,
  // Hero portraits.
  bow: <><path d="M7 3c6 2 9 6 9 9s-3 7-9 9" /><path d="M7 3v18" /><path d="M5 12h14l-3-2.5M19 12l-3 2.5" /></>,
  wand: <><path d="m4 20 11-11" /><path d="m15 9 2-2" /><path d="M18 2v3M21 5h-3M16.5 3.5l3 3" /><path d="M9 4v2M8 5h2M20 13v2M19 14h2" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /><circle cx="12" cy="12" r="6.5" /></>,
  halo: <><ellipse cx="12" cy="5" rx="5" ry="1.8" /><circle cx="12" cy="11" r="3" /><path d="M6 21c0-4 2.7-6.5 6-6.5s6 2.5 6 6.5" /></>,
  paw: <><ellipse cx="12" cy="16" rx="4.5" ry="3.8" /><circle cx="6" cy="10" r="1.8" /><circle cx="9.5" cy="6.5" r="1.8" /><circle cx="14.5" cy="6.5" r="1.8" /><circle cx="18" cy="10" r="1.8" /></>,
  robot: <><rect x="5" y="8" width="14" height="11" rx="2.5" /><path d="M12 8V4.5M10 4.5h4" /><circle cx="9.5" cy="13" r="1.2" /><circle cx="14.5" cy="13" r="1.2" /><path d="M9.5 16.5h5M3 12v3M21 12v3" /></>,
  // Ranger.
  arrowRain: <><path d="M6 3v10M12 2v12M18 3v10" /><path d="m4 11 2 3 2-3M10 12l2 3 2-3M16 11l2 3 2-3" /><path d="M3 20h18" /></>,
  snare: <><path d="M4 20c2-6 6-6 8-2s6 4 8-2" /><path d="M8 17c-1-4 1-8 4-10M16 15c1-4-1-7-4-8" /><path d="M12 7c1-2 3-3 5-3" /></>,
  piercing: <><path d="M2 12h17" /><path d="m15 8 5 4-5 4" /><path d="M4 9v6M8 8v8" /></>,
  eagleEye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /><path d="M12 2v2M12 20v2" /></>,
  // Sorceress.
  frostNova: <><path d="M12 2v20M3.5 7l17 10M20.5 7l-17 10" /><circle cx="12" cy="12" r="3" /></>,
  firestorm: <><path d="M8 20c-3 0-5-2-5-4.5 0-3 2.6-4.3 3-7.5 2.2 1.5 3 3.4 2.7 5.2" /><path d="M16 21c-3.4 0-5.5-2.2-5.5-5 0-3.4 3-4.9 3.4-8.5 2.6 1.7 3.4 3.8 3 6 1.2-.5 1.8-1.7 2-2.5 1.8 1.7 2.6 3.6 2.6 5 0 2.8-2.1 5-5.5 5Z" /></>,
  chainLightning: <><path d="M4 3 9 10H5l5 7" /><path d="M14 4l4 6h-3l4 6" /><path d="M10 17l2 4M19 16l1 4" /></>,
  timeWarp: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /><path d="M3 4l3 2M21 4l-3 2" /></>,
  // Engineer.
  dynamite: <><rect x="6" y="9" width="4" height="12" rx="1" /><rect x="10" y="9" width="4" height="12" rx="1" /><path d="M12 9V6c0-2 2-3 4-3" /><path d="M18 2l1 2M20 5l2 0M19.5 7l1.5 1" /></>,
  turret: <><path d="M5 21h14l-2-6H7Z" /><rect x="8" y="9" width="8" height="6" rx="1.5" /><path d="M16 11h6M16 13h5" /></>,
  ironGuard: <><path d="M12 2.5 20 6v6c0 5-3.6 8-8 9.5C7.6 20 4 17 4 12V6Z" /><path d="M8 9h8M8 13h8M12 9v8" /></>,
  overclock: <><circle cx="10" cy="14" r="4" /><path d="M10 8.5v1.5M10 18v1.5M4.5 14H6M14 14h1.5" /><path d="M15 3l-2 5h4l-2 5" /></>,
  // Priestess.
  smite: <><path d="M12 2v6" /><path d="m8 4 4 4 4-4" /><path d="M5 21l7-12 7 12Z" /><path d="M12 14v3" /></>,
  sanctuary: <><circle cx="12" cy="12" r="8.5" /><path d="M12 6v12M6 12h12" /></>,
  angels: <><circle cx="12" cy="7" r="2.5" /><path d="M12 10v7M9 21l3-4 3 4" /><path d="M10 12c-3 0-6-2-7-5 3 0 5 1 7 3M14 12c3 0 6-2 7-5-3 0-5 1-7 3" /></>,
  blessing: <><path d="M12 21C7 17 4 14 4 10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 4-3 7-8 11Z" /><path d="M12 3v3M9.5 4.5h5" /></>,
  // Beastcaller.
  wolfPack: <><path d="M4 14 6 6l3 4h6l3-4 2 8-3 5H7Z" /><circle cx="9.5" cy="13" r="1" /><circle cx="14.5" cy="13" r="1" /><path d="M11 17h2" /></>,
  bear: <><circle cx="6.5" cy="6.5" r="2.5" /><circle cx="17.5" cy="6.5" r="2.5" /><path d="M5 13a7 7 0 0 1 14 0c0 4-3 7-7 7s-7-3-7-7Z" /><circle cx="12" cy="15" r="1.5" /><circle cx="9.5" cy="11.5" r=".8" /><circle cx="14.5" cy="11.5" r=".8" /></>,
  roar: <><path d="M3 9c2 0 4 1 5 3-1 2-3 3-5 3" /><path d="M8 12h3" /><path d="M14 7a6 6 0 0 1 0 10M17 4.5a10 10 0 0 1 0 15" /></>,
  wildCall: <><path d="M4 20c4-1 6-4 7-8" /><path d="M11 12 9 4l4 5 3-6v8l4-2-4 6" /><path d="M15 21l2-3" /></>,
}

glyphs.twinFire = <><path d="M5 20 18 7l2-5-5 2L2 17l4 4m-3-9 7 7M4 2l2 5 3 3m6 5 5 5m1-8-7 7"/><path d="M10 6q-1-2 2-5l1 4"/></>
glyphs.shadeCrown = <><path d="M3 6l5 4 4-7 4 7 5-4-2 12-7 3-7-3zm4 7 3 2m4 0 3-2"/></>
glyphs.emberCut = glyphs.twinFire
glyphs.fireDance = glyphs.whirlwind
glyphs.cinderfall = <><path d="m4 4 16 16M20 4 4 20M13 2q-5 5-3 10M3 9q-1 8 9 13 7-2 9-12"/></>
glyphs.bloodOath = glyphs.eagleEye
glyphs.wingRush = <><path d="M3 20 18 5m-5 1 8-4-4 8M5 14l5 5M2 9l7-5m3 17 8-8"/></>
glyphs.skyDive = <><path d="m2 4 7 3 3 10 3-10 7-3-4 9-6 8-6-8zm4 9 3-1m6 0 3 1"/></>
glyphs.wyrmFire = glyphs.firestorm
glyphs.stormCry = glyphs.roar
glyphs.soulLink = glyphs.chainLightning
glyphs.nightGuard = glyphs.shadeCrown
glyphs.darkSeal = <><path d="M2 12q10-16 20 0-10 16-20 0Zm10-4-2 4 2 4 2-4Z"/></>
glyphs.eclipse = <><path d="M20 16A9 9 0 0 1 9 3a9 9 0 1 0 11 13ZM17 2v9m-4-4h8"/></>

// Skills that only one hero has.
glyphs.gearUp = <><circle cx="11" cy="13" r="3"/><path d="M11 6v2.200M11 17.800V20M4 13h2.200M15.800 13H18M6 8l1.600 1.600M14.400 16.400 16 18M6 18l1.600-1.600"/><path d="M19 11V2.500m-3 3 3-3 3 3"/></>
glyphs.starCharge = <><path d="m15 3.500 2 6 5.500 2.500-5.500 2.500-2 6-2-6L7.500 12 13 9.500Z"/><path d="M2 7h7M1 12h4M2 17h7"/></>
glyphs.oathwall = <><path d="M12 2.300 20 5.200v6.600c0 5-3.400 8.200-8 9.900-4.600-1.700-8-4.900-8-9.900V5.200Z"/><circle cx="12" cy="11" r="2.500"/><path d="M12 5.700v1.500M12 14.800v1.700M6.900 11h1.500M15.600 11h1.500"/></>
glyphs.flashfire = <><path d="M3 21 9.500 5l2 4.500M9 21.500 16 4l2.200 5M15.500 21 21 7.500"/><path d="M4 9c-1.800-2-.8-4.200.6-6 .3 1.800 2.400 2.500 1.700 4.800"/></>
glyphs.emberburst = <><path d="M12 18.500c-2.900 0-4.700-1.900-4.700-4.300 0-2.700 2.400-3.800 2.900-6.700 2 1.400 2.800 3.100 2.600 4.700 1-.4 1.500-1.300 1.600-2.100 1.500 1.400 2.300 2.700 2.300 4.100 0 2.400-1.800 4.300-4.700 4.300Z"/><path d="M12 1.500V4M3.700 4.700l1.900 1.900M20.300 4.700l-1.900 1.900M1.500 13.500H4M20 13.500h2.500M5 21.500 6.400 19.600M19 21.500l-1.400-1.900"/></>
glyphs.galeVolley = <><path d="M5 6h13M14.500 2.800 18 6l-3.500 3.200M3 13h16M15.500 9.800 19 13l-3.500 3.200"/><path d="M2 20c2.700-1.800 4.600 1.500 7.600 0s4.700-1.500 7.400 0"/></>
glyphs.falcon = <><path d="M2.500 4.500c4.200.3 7 2.300 8.500 5.500L12 7l1 3c1.500-3.200 4.300-5.200 8.500-5.500-.8 4.400-3.300 7.300-7 8.600L12 21l-2.500-7.900c-3.700-1.300-6.200-4.200-7-8.600Z"/><path d="M10 17.500 8 20.500M14 17.500l2 3"/></>
glyphs.icelock = <><path d="M12 2.300 20 7v10l-8 4.700L4 17V7Z"/><path d="m12 2.300-1.600 6 4.300 3-3.800 4 1.100 6.400M14.700 11.300 20 8.800M10.400 8.300 4 9.800M10.900 15.300 4 14.600"/></>
glyphs.starGate = <><path d="M5 21v-9a7 7 0 0 1 14 0v9M2.500 21H8M16 21h5.500"/><path d="m12 8.200 1.300 2.700 3 .4-2.200 2.100.5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.200-2.100 3-.4Z"/></>
glyphs.minefield = <><circle cx="5.500" cy="15.500" r="3"/><circle cx="18.500" cy="15.500" r="3"/><circle cx="12" cy="8.500" r="3"/><path d="M12 3v2.500M8 5.500l1.700 1M16 5.500l-1.700 1M5.500 10.500v2M18.500 10.500v2M2 21.500h20"/></>
glyphs.conversion = <><path d="M12 16.800s-4.700-2.800-4.700-6.200a2.700 2.700 0 0 1 4.700-1.700 2.700 2.700 0 0 1 4.700 1.700c0 3.400-4.700 6.200-4.700 6.200Z"/><path d="M3.700 8.500A9 9 0 0 1 19 5.400M20.300 15.500A9 9 0 0 1 5 18.600"/><path d="M19.300 1.800v3.800h-3.800M4.700 22.200v-3.800h3.800"/></>
glyphs.dawnHymn = <><path d="M2.500 17h19M6 17a6 6 0 0 1 12 0M8.500 21h7"/><path d="M12 3v4.500M4.600 8.200l2.600 2.600M19.400 8.200l-2.600 2.600M1.800 13h2.500M19.700 13h2.500"/></>
glyphs.stampede = <><path d="M3 3c0 4.200 2 6.300 5.300 6.300h7.400C19 9.300 21 7.200 21 3"/><path d="M8 9.300C6.700 13.500 8.700 19 12 21.500c3.300-2.500 5.300-8 4-12.200"/><path d="M10 13.500h.01M14 13.500h.01M10.800 18h2.400" strokeWidth={2.200}/><path d="M1.500 14.500h3M1.500 18.500h4M19.500 14.500h3M18.500 18.500h4"/></>
glyphs.bearForm = <><path d="M4.500 13.500a7.500 7.500 0 0 1 15 0c0 4.200-3.300 7.500-7.500 7.500s-7.500-3.300-7.500-7.500Z"/><path d="M6.200 8.600A2.900 2.900 0 1 1 9.400 5.700M17.800 8.600a2.900 2.900 0 1 0-3.200-2.900"/><path d="M9.300 11.700h.01M14.700 11.700h.01" strokeWidth={2.600}/><path d="M10.300 15h3.400L12 17ZM12 17v1.500"/></>
glyphs.drakePatrol = <><path d="M1.500 8.500c4-4.500 8-3.700 10.500-.5 2.500-3.200 6.500-4 10.500.500-3.800-.6-6 .5-7.300 3L12 14l-3.200-2.500c-1.300-2.500-3.500-3.600-7.300-3Z"/><path d="M4.500 21c-1.300-2 .8-2.900.7-4.800 1.700 1.300 2.400 3.300 1 4.800M11.200 21.500c-1.300-2 .8-2.900.7-4.800 1.700 1.300 2.400 3.300 1 4.800M18 21c-1.300-2 .8-2.900.7-4.800 1.700 1.300 2.400 3.300 1 4.800"/></>
glyphs.skyLances = <><path d="M5.500 1.500V13M12 3.500V16M18.500 1.500V13"/><path d="M3.500 11.500h4l-2 5.500ZM10 14.500h4l-2 6ZM16.500 11.500h4l-2 5.500ZM3 4.500h5M9.500 6.500h5M16 4.500h5"/></>
glyphs.fateThreads = <><circle cx="4.700" cy="5.500" r="2.200"/><circle cx="19.300" cy="6" r="2.200"/><circle cx="12" cy="13" r="2.200"/><circle cx="5" cy="19" r="2.200"/><circle cx="19" cy="19" r="2.200"/><path d="m6.400 7 4 4.300M17.600 7.500l-3.900 4M10.300 14.500l-3.700 3.200M13.700 14.500l3.700 3.200M6.900 5.500l10.200.4M7.200 19h9.600"/></>
glyphs.deadMarch = <><path d="M2.500 20.500h19"/><path d="M8.700 20.500c-1.500-1.500-2.200-3.300-3-5.300-.4-1.100 1-1.800 1.600-.8l1.200 1.900V8.500c0-1.200 1.700-1.200 1.700 0V6.300c0-1.200 1.800-1.200 1.800 0v1.300c0-1.200 1.700-1.200 1.700 0v2c0-1.100 1.600-1.100 1.600 0v5.500c0 2.200-.6 3.900-1.500 5.400"/><path d="M4 7c.2-2 1.500-3 3-3.200M20 9.500c.4-2-.6-3.700-2-4.300"/></>

// Crests of the hosts of the later campaign.
glyphs['host-iron'] = <><path d="M5 20.5V11a7 7 0 0 1 14 0v9.5l-5-2.2V12h-4v6.3Z"/><path d="M12 4v4.5M5 11h5m4 0h5"/></>
glyphs['host-spellbane'] = <><circle cx="12" cy="12" r="9"/><path d="m12 6.5 1.6 3.9 3.9 1.6-3.9 1.6-1.6 3.9-1.6-3.9L6.5 12l3.9-1.6Z"/><path d="M5.6 18.4 18.4 5.6"/></>
glyphs['host-colossus'] = <><path d="M7 21v-6l-3-4 2.5-6L12 3l5.5 2L20 11l-3 4v6h-3.5v-4h-3v4Z"/><path d="M9.5 9h.01M14.5 9h.01" strokeWidth={2.8}/></>
glyphs['host-softhand'] = <><path d="M8 13V7a1.5 1.5 0 0 1 3 0v4M11 11V4.6a1.5 1.5 0 0 1 3 0V11M14 11V7a1.5 1.5 0 0 1 3 0v7.5c0 4-2.3 6.5-5.6 6.5-3 0-4.4-1.4-5.9-4.4L4 13.6c1.3-1.2 2.8-.8 4 1.2"/></>
glyphs['host-swarm'] = <path d="M12 12h.01M7 8h.01M16.5 7h.01M6 15h.01M17.5 14.5h.01M11 18.5h.01M11.5 5h.01M20 10.5h.01M3.5 11.5h.01M15 19.5h.01M7.5 20h.01" strokeWidth={3.4}/>
glyphs['host-gale'] = <path d="M3 8.5h11a2.8 2.8 0 1 0-2.8-2.8M3 12.5h15.5a2.8 2.8 0 1 1-2.8 2.8M3 16.5h7.5a2.4 2.4 0 1 1-2.4 2.4"/>
glyphs['host-shade'] = <><path d="M5 21V11a7 7 0 0 1 14 0v10l-2.6-2-2.2 2-2.2-2-2.2 2-2.2-2Z"/><path d="M9.5 11.5h.01M14.5 11.5h.01" strokeWidth={2.8}/></>
glyphs['host-pike'] = <><path d="M12 21V7M6 21V10.5M18 21V10.5M3.5 16.5h17"/><path d="m12 1.8 2 5.2h-4ZM6 5.3l1.9 5.2H4.1ZM18 5.3l1.9 5.2h-3.8Z"/></>
glyphs['host-ironwing'] = <><path d="M2.5 19C3 10 9.500 4.500 21.500 4.500c-.7 2.600-2.600 3.900-5 4.300 1.200.7.900 2.300-1.300 3.100.7 1.100-.9 2.700-3.200 2.900C10.500 17.600 7.200 19 2.500 19Z"/><path d="M6 15.500C8 11.500 11 9 15 7.500"/></>
glyphs['host-moth'] = <><path d="M12 8v11M12 10C9.500 4 3 3.500 3 8c0 4 4 6 9 5M12 10c2.500-6 9-6.500 9-2 0 4-4 6-9 5M12 13.500c-4.500-.3-6.500 2.500-4.800 4.700 1.500 1.800 4.500.3 4.800-3M12 13.500c4.500-.3 6.500 2.500 4.800 4.700-1.500 1.800-4.500.3-4.800-3M12 8 9.800 4.800M12 8l2.200-3.200"/></>
glyphs.truce = <><path d="M4 21V4M20 21V4"/><path d="M4 5h6l-2 2.800 2 2.700H4M20 5h-6l2 2.800-2 2.700h6"/><path d="M9 17h6m-2.200-2.200L15 17l-2.200 2.200"/></>
glyphs.refit = <><path d="M7 21V11l-3-3 2-3 3 1 1.500-2.500L13 5M7 21h5"/><path d="M14 9.500a5.500 5.500 0 0 1 6.500 5.400m0 0L18.500 13m2 1.900 1.700-2.200M20 18a5.500 5.500 0 0 1-6 2.300"/><path d="M4 8h9v4"/></>
glyphs.drum = <><ellipse cx="12" cy="8" rx="8" ry="3.200"/><path d="M4 8v8c0 1.800 3.600 3.200 8 3.200s8-1.400 8-3.200V8M8 11l3 8M16 11l-3 8M9 5 5 2M15 5l4-3"/></>

export function GameIcon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{glyphs[name] ?? glyphs.star}</svg>
}
