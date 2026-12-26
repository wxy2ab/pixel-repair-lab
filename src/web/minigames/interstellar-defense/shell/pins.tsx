// The badges: small enamelled pins in a metal rim, with the light from the top left. Each of them tells what its reward says about it.
import type { ReactNode } from 'react'
import type { Reward, SHAPES, Slot } from '../honours/types'
import { disc, dusk, line, lit, many, mix, print, RAD, star, type Vec } from './pencil'

export type Shape<S extends Slot> = (typeof SHAPES)[S][number]
/** What a drawing gets: the two colours of the reward, names for its gradients that nobody else on the page has, and whether only the outline is wanted. Everything is drawn on a square of 96. */
export interface Ink { main: string; second: string; dim: boolean; reward: Reward; id: (name: string) => string; url: (name: string) => string }
export type Draw = (o: Ink) => ReactNode

// ---- badges: enamel in a metal rim, light from the top left ---------------------------------------------------------
const METAL = { brass: ['#fff0c6', '#d9b26d', '#8b6432', '#dcb87c'], steel: ['#f7fafd', '#aeb9c6', '#606c7b', '#bac6d2'], copper: ['#ffe3cb', '#cf9872', '#80513a', '#d8a888'] } as const
const GOLD = '#f3dfb3', PALE = '#e6edf3', INK = '#1a2140'
/** `cut` is the outline of the enamel, the rim lies around it. What sticks out of the rim belongs into `behind` or is drawn with a rim of its own. */
const pin = (cut: string, metal: keyof typeof METAL, field: (o: Ink) => string, art: Draw, behind?: Draw): Draw => o => <>
  {!o.dim && <defs><linearGradient id={o.id('m')} x1="0" y1="0" x2="1" y2="1">{METAL[metal].map((c, k) => <stop key={k} offset={[0, .36, .72, 1][k]} stopColor={c} />)}</linearGradient>
    <linearGradient id={o.id('l')} x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".36" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#060a22" stopOpacity=".36" /></linearGradient></defs>}
  {!o.dim && <path className="em-shade" d={cut} strokeWidth="6" />}
  {behind?.(o)}
  <path className="em-rim" d={cut} fill={o.url('m')} stroke={o.url('m')} strokeWidth="6" strokeLinejoin="round" />
  {!o.dim && <path d={cut} fill={field(o)} stroke="#0a1030" strokeOpacity=".5" />}
  {art(o)}
  {!o.dim && <path d={cut} fill={o.url('l')} />}
</>
const HEATER = 'M12 13C25 15 38 13 48 8 58 13 71 15 84 13V45C84 67 68 82 48 90 28 82 12 67 12 45Z', HEXAGON = 'M48 8 83 28V68L48 88 13 68V28Z'
/** The ring of a planet, once behind it as a whole and once the piece that passes in front. */
const hoop = (o: Ink, d: string) => <><path d={d} fill="none" stroke={o.dim ? undefined : INK} strokeWidth={o.dim ? undefined : 6.4} />{!o.dim && <path d={d} fill="none" stroke={o.url('m')} strokeWidth="4" />}</>
export const BADGES: Record<Shape<'badge'>, Draw> = {
  // Two leaves with hinges of their own, and light behind them. When somebody points at it, it opens.
  gate: pin('M21 90V60A27 27 0 0 1 75 60V90Z', 'brass', o => dusk(o.second, .45), o => <>
    {!o.dim && <><radialGradient id={o.id('g')} cy=".45"><stop offset="0" stopColor="#fffbe8" /><stop offset=".6" stopColor="#ffe2a0" /><stop offset="1" stopColor="#d99a4e" /></radialGradient><path d="M26 90V60A22 22 0 0 1 70 60V90Z" fill={o.url('g')} /><path d={star(48, 60, 7, .42)} fill="#fff" /></>}
    {[1, -1].map(side => <g key={side} transform={side < 0 ? 'matrix(-1 0 0 1 96 0)' : undefined}><g className="em-leaf"><path d="M25 90V60A23 23 0 0 1 43 38.500V85.500Z" fill={o.main} stroke={lit(o.main, .55)} strokeWidth="1.400" strokeLinejoin="round" />
      {!o.dim && <><path d="M29 84V61Q29.500 52 39 46.500V60.500L29 62.500M39 80.500V65L29 67.500" fill="none" stroke={dusk(o.main, .5)} strokeWidth="1.500" /><path d="M24 66h5.500M24 80h5.500" stroke="#fff0c6" strokeWidth="2.600" /><circle cx="40" cy="64" r="2.300" fill="none" stroke="#5b3d18" strokeWidth="1.500" /></>}</g></g>)}
  </>, o => <><path d="M32 6H64V25L48 33 32 25Z" fill={o.second} stroke={dusk(o.second)} />{!o.dim && <path d="M38 6V28.500M58 6V28.500" stroke={lit(o.second, .55)} strokeWidth="3" />}<path d="M29 3H67V9H29Z" fill={o.url('m')} stroke="#6d4b20" strokeWidth=".8" /></>),
  lamp: pin('M34 24H62L74 40 68 84H28L22 40Z', 'brass', o => dusk(o.second, .5), o => <>
    {!o.dim && <><radialGradient id={o.id('g')}><stop offset="0" stopColor="#fff6d8" /><stop offset=".35" stopColor={lit(o.main, .2)} stopOpacity=".9" /><stop offset="1" stopColor={o.main} stopOpacity="0" /></radialGradient><circle cx="48" cy="57" r="27" fill={o.url('g')} /></>}
    <path d="M48 40Q59 54 55.500 64 53 71 48 71 43 71 40.500 64 37 54 48 40Z" fill="#fff1c4" />
    {!o.dim && <path d="M36 25 30 83M60 25 66 83M22.500 41H73.500M28 78H68" fill="none" stroke={GOLD} strokeWidth="2.200" />}
  </>, o => <path d="M36 22C36 4 60 4 60 22" fill="none" stroke={o.dim ? undefined : o.url('m')} strokeWidth="4" />),
  // Somebody who was only passing by reaches in from outside and takes hold, wrist to wrist.
  hand: pin(disc(37, 48, 50), 'steel', o => o.second, o => <g transform="translate(47.500 50.500) rotate(-45)">
    <path d="M-60 -9H16V9H-60Z" fill={PALE} stroke={o.dim ? undefined : INK} strokeWidth="1.300" />{!o.dim && <path d="M-59 5.500H-14" stroke="#8fa0ba" strokeWidth="5" />}
    <path d="M-39 -11.500H-29V11.500H-39Z" fill="#6f9bd0" stroke={o.dim ? undefined : INK} strokeWidth="1.300" />
    <path d="M10 -9H34V9H10Z" fill={lit(o.main, .3)} stroke={o.dim ? undefined : INK} strokeWidth="1.300" /><path d="M31 -12H64V12H31Q28 0 31 -12Z" fill={o.main} stroke={o.dim ? undefined : INK} strokeWidth="1.300" />
    {!o.dim && <path d="M38 -12Q35 0 38 12M45.500 -12Q42.500 0 45.500 12M53 -12Q50 0 53 12" fill="none" stroke={dusk(o.main, .4)} strokeWidth="1.800" />}
    <path d="M15 4.500a3 3 0 0 1 6 0V13a3 3 0 0 1-6 0ZM21.500 4.500a3 3 0 0 1 6 0V13a3 3 0 0 1-6 0ZM8.500 5.500a3 3 0 0 1 6 0V13a3 3 0 0 1-6 0Z" fill={PALE} stroke={o.dim ? undefined : INK} strokeWidth="1.200" />
    <path d="M18 -9.500C8 -13 2 -12.500 -3 -11.500L-19 -10.500a3.300 3.300 0 0 0 0 6.300 3.300 3.300 0 0 0-2.500 5.600 3.300 3.300 0 0 0 1.500 5.800 3.200 3.200 0 0 0 3 5.300L0 11.500C7 11.500 12 10 17 7.500Z" fill={lit(o.main, .3)} stroke={o.dim ? undefined : INK} strokeWidth="1.400" strokeLinejoin="round" />
    {!o.dim && <path d="M-19 -4.200H-5M-21.500 1.400H-6M-19.500 7H-5" stroke={INK} strokeWidth="1.300" strokeLinecap="round" />}
    <path d="M9 -11C4 -18 -4 -20 -9 -19a3.300 3.300 0 0 0 .5 6.500C-4 -12.500 -1 -10 1 -6" fill={lit(o.main, .3)} stroke={o.dim ? undefined : INK} strokeWidth="1.400" strokeLinejoin="round" />
  </g>),
  egg: pin('M48 8C66 8 79 36 79 56A31 31 0 0 1 17 56C17 36 30 8 48 8Z', 'brass', o => o.main, o => <>
    <path d="M17 52 27 45 35 53 44 43 53 53 62 44 70 52 79 46" fill="none" stroke={dusk(o.main, .75)} strokeWidth="2.600" strokeLinejoin="round" />
    {!o.dim && <><circle cx="39" cy="62" r="4" fill={INK} /><circle cx="57" cy="62" r="4" fill={INK} /><circle cx="40.300" cy="60.600" r="1.300" fill="#fff" /><circle cx="58.300" cy="60.600" r="1.300" fill="#fff" /><path d="M31 29h.1M43 24h.1M58 33h.1" stroke={o.second} strokeWidth="5" strokeLinecap="round" /></>}
  </>),
  note: pin(disc(38), 'brass', o => o.main, o => <><path d="M40 63V27L68 21V56" fill="none" stroke={GOLD} strokeWidth="5" strokeLinejoin="round" /><path d="M41 63C41 70 36 74 31 73 25 72 25 65 30 62 36 59 41 58 41 63ZM69 56C69 63 64 67 59 66 53 65 53 58 58 55 64 52 69 51 69 56Z" fill={GOLD} stroke={dusk(o.main, .6)} />{!o.dim && <path d="M42 34 67 28" stroke={GOLD} strokeWidth="3" />}</>),
  sun: pin(line(many(32, k => { const a = (k * 11.25 - 90) * RAD, r = [42, 34, 27, 34][k % 4]; return [48 + Math.cos(a) * r, 48 + Math.sin(a) * r] }), true), 'brass', o => o.main, o => <><circle cx="48" cy="48" r="17" fill={lit(o.main, .65)} stroke={GOLD} strokeWidth="2" />{!o.dim && <path d={many(8, k => { const a = (k * 45 - 90) * RAD; return line([[48 + Math.cos(a) * 21, 48 + Math.sin(a) * 21], [48 + Math.cos(a) * 38, 48 + Math.sin(a) * 38]]) }).join('')} stroke={GOLD} strokeWidth="2" />}</>),
  // Ten of them under one staple, and somebody has signed every one.
  iou: pin('M17 11 67 8 84.500 10 79 85.500 20.500 86.500Z', 'copper', o => dusk(o.main, .22), o => <>
    {!o.dim && <path d={many(9, k => line([[67.5 + k * 1.900, 8.300 + k * .2], [71 + k * .95, 82 + k * .45]])).join('')} stroke={dusk(o.second, .35)} strokeWidth=".9" />}
    <path d="M17 11 67 8 71 80 66 83.500 60.500 79.500 55 84 49.500 80 44 84.500 38 80.500 32.500 85 26.500 81 20.500 85.500Z" fill={lit(o.main, .25)} stroke={o.second} strokeWidth="1.200" strokeLinejoin="round" />
    {!o.dim && <><path d="M36 20 59 18.600M26 30 60 28M26.500 37 46 35.800" stroke={o.second} strokeWidth="2.800" strokeLinecap="round" /><circle cx="56" cy="45" r="10" fill="none" stroke="#b0705a" strokeWidth="1.900" /><path d="M51 45.500 55 49.500 61.500 40.500" fill="none" stroke="#b0705a" strokeWidth="2.400" strokeLinecap="round" /><path d="M20 21 30 14.500" stroke={INK} strokeOpacity=".4" strokeWidth="4.600" strokeLinecap="round" transform="translate(.6 1)" /><path d="M20 21 30 14.500" stroke="#d5dee8" strokeWidth="3.200" strokeLinecap="round" /></>}
    <path d="M25 66C28 52 35 49 35 55 35 62 28 69 30 70 34 71 36 59 40 60 42 61 38 68 41 68 45 68 46 60 49 61 51 63 47 68 51 68 56 68 58 63 66 62" fill="none" stroke={o.dim ? undefined : '#33447a'} strokeWidth="2.400" strokeLinecap="round" />
  </>),
  gear: pin(line(many(32, k => { const a = (k * 11.25 - 90 - 16.9) * RAD, r = k % 4 === 1 || k % 4 === 2 ? 42 : 33; return [48 + Math.cos(a) * r, 48 + Math.sin(a) * r] }), true), 'steel', o => o.main, o => <><circle cx="48" cy="48" r="13" fill={o.dim ? undefined : INK} stroke={PALE} strokeWidth="2.600" /><path d={many(6, k => disc(3.4, 48 + Math.cos(k * 60 * RAD) * 23, 48 + Math.sin(k * 60 * RAD) * 23)).join('')} fill={dusk(o.main, .55)} />{!o.dim && <path d="M43 6H53V15H43Z" fill={o.second} stroke={INK} strokeWidth=".8" />}</>),
  // Three stamps on the paper, the last one on the wrench itself.
  wrench: pin('M16 13 70 9 78 82 23 87Z', 'steel', o => lit(o.main, .55), o => <>
    {!o.dim && <><path d="M18.500 24 71 20.500M20 38 72.500 34.500M21.500 52 74 48.500M22.500 66 75.500 62.500M30 13 36 86M43 12 50 85M57 11 64 83.500" stroke={o.main} strokeWidth=".9" /><path d={disc(8, 28, 25) + disc(8, 47, 21) + disc(8, 66, 70)} fill="none" stroke="#5c6f8f" strokeWidth="2.100" /><path d="M28 22.500v5M45 18.500v5M49 18.500v5M62.500 67.500v5M66 67.500v5M69.500 67.500v5" stroke="#5c6f8f" strokeWidth="2.200" /></>}
    <path d="M8 88Q3 80 9 74L52 40C48 29 55 18 67 17L62 27 69 35 80 31C81 42 71 50 60 48L20 88Q14 93 8 88Z" fill={o.second} stroke={o.dim ? undefined : dusk(o.second, .65)} strokeWidth="1.600" strokeLinejoin="round" />
    {!o.dim && <><path d="M11 77 54 42.500C51 32 56 23 63 20" fill="none" stroke="#ffeccb" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round" /><circle cx="33.500" cy="66" r="8.200" fill={lit(o.second, .3)} stroke="#40517a" strokeWidth="2.100" /><path d="M29 63.500v5M32 63.500v5M35 63.500v5M38 63.500v5" stroke="#40517a" strokeWidth="1.800" /></>}
  </>),
  // Straight up on one side, and down on the other as slowly as one likes.
  peak: pin('M48 9Q52 8 55 13L88 78Q91 86 82 87H14Q5 86 8 78L41 13Q44 8 48 9Z', 'steel', o => o.second, o => <>
    <path d="M48 11 66.500 46 60 52 53 43 47 53 40 45 34 52 29.500 47Z" fill={lit(o.main, .6)} />
    {!o.dim && <><path d="M48 11 53 43 47 53 58 87H84Q89 86 86 78Z" fill="#0d1433" fillOpacity=".24" /><path d="M20 84 27 72 24 64M12 78 19 66M40 87 36 74" fill="none" stroke={dusk(o.second, .45)} strokeWidth="1.600" /></>}
    <path d="M27 84 45 22" fill="none" stroke={o.dim ? undefined : '#ffdf9f'} strokeWidth="2.600" strokeDasharray="4 3.200" />
    <path d="M51 23C60 28 47 33 55 38 66 43 49 48 58 54 74 59 51 64 62 70 82 74 60 79 72 85" fill="none" stroke={o.dim ? undefined : '#ffdf9f'} strokeWidth="2.400" strokeLinecap="round" />
  </>, o => <><path d="M48 12V-3" stroke={o.dim ? undefined : PALE} strokeWidth="2.200" strokeLinecap="round" /><path d="M48.500 -3 63 1 48.500 5.500Z" fill={o.dim ? undefined : '#dd9f62'} stroke={o.dim ? undefined : INK} strokeWidth=".8" /></>),
  stone: pin('M26 24 52 17 76 27 86 52 77 78 50 87 23 80 11 55Z', 'steel', o => o.main, o => <>{!o.dim && <path d="M26 24 52 17 76 27 66 36 36 34 22 56 23 80 11 55Z" fill="#fff" fillOpacity=".2" />}<path d="M22 56 36 34 66 36M66 36 76 27M74 60 86 52M22 56 11 55" fill="none" stroke={dusk(o.main, .35)} strokeWidth="1.500" /><circle cx="39" cy="54" r="6" fill={o.dim ? undefined : '#ffb469'} /><circle cx="61" cy="54" r="6" fill={o.dim ? undefined : '#ffb469'} />{!o.dim && <><path d="M37.500 52.500h.1M59.500 52.500h.1" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><path d="M43 67Q50 72 57 67" fill="none" stroke="#ffb469" strokeWidth="2.600" strokeLinecap="round" /></>}</>, o => <path d="M50 22C50 12 42 7 32 8 33 17 40 21 50 22 51 13 58 6 69 7 68 16 60 21 50 22Z" fill={o.second} stroke={o.dim ? undefined : dusk(o.second)} />),
  // The first dot, traced from the glass with a pencil.
  radar: pin(disc(38), 'steel', o => o.second, o => <>
    {!o.dim && <><path d={disc(12) + disc(25)} fill="none" stroke={o.main} strokeOpacity=".55" strokeWidth="1.300" /><path d="M48 10V86M10 48H86" stroke={o.main} strokeOpacity=".4" strokeWidth="1.200" /><path d="M48 48 48 10A38 38 0 0 1 84.700 38Z" fill={o.main} fillOpacity=".34" /><path d={many(24, k => { const a = k * 15 * RAD, r = k % 6 ? 34.5 : 31; return line([[48 + Math.cos(a) * 38, 48 + Math.sin(a) * 38], [48 + Math.cos(a) * r, 48 + Math.sin(a) * r]]) }).join('')} stroke={o.main} strokeWidth="1.400" /></>}
    <path d="M48 48 84.700 38" stroke={lit(o.main, .5)} strokeWidth="2" /><circle cx="63" cy="29" r="5" fill="#f4fff6" />
    <path d="M55 21C62 14 76 20 75 30 74 41 58 43 53 34 49 26 57 17 68 18" fill="none" stroke="#ffd58a" strokeWidth="2.400" strokeLinecap="round" />
  </>),
  // Something in there does not want to be seen.
  eye: pin('M5 50C20 26 34 17 48 17S76 26 91 50C76 72 62 80 48 80S20 72 5 50Z', 'brass', o => o.second, o => <>
    {!o.dim && <path d="M16 47h.1M23 56h.1M24 38h.1M77 41h.1M81 52h.1M71 60h.1" stroke="#dfe3ff" strokeWidth="2.200" strokeLinecap="round" />}
    <circle cx="48" cy="49" r="25" fill={o.main} stroke={lit(o.main, .5)} strokeWidth="1.600" />
    {!o.dim && <path d={many(20, k => { const a = k * 18 * RAD; return line([[48 + Math.cos(a) * 17, 49 + Math.sin(a) * 17], [48 + Math.cos(a) * (k % 2 ? 21 : 23.5), 49 + Math.sin(a) * (k % 2 ? 21 : 23.5)]]) }).join('')} stroke={dusk(o.main, .45)} strokeWidth="1.500" />}
    <circle cx="48" cy="49" r="15.500" fill="#12162f" /><path d="M41 62C41 53 43 50 45 48.500 42 44 44 38 48 38S54 44 51 48.500C53 50 55 53 55 62" fill={o.dim ? 'none' : '#4a4f80'} stroke={lit(o.main, .45)} strokeWidth="1.700" strokeDasharray="3.200 2" />
    {!o.dim && <><path d="M45.800 44h.1M50.200 44h.1" stroke="#ffe9b0" strokeWidth="2.200" strokeLinecap="round" /><path d="M34 35Q39 30 46 29" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="3" strokeLinecap="round" /></>}
  </>),
  // The arrow points somewhere, and somebody really went.
  arrow: pin('M8 32 61 25 59 12 91 38 69 69 66 56 13 63ZM35 60 46 58.500 47 90H37Z', 'brass', o => o.main, o => <>
    {!o.dim && <><path d="M8 32 61 25 59 12 91 38 69 69 66 56 13 63Z" fill={o.main} stroke="#0a1030" strokeOpacity=".35" /><path d="M11 42 64 35M12 53 66 46" stroke={dusk(o.main, .14)} strokeWidth="1.300" /><path d="M16 36.500h.1M18.500 57h.1" stroke={GOLD} strokeWidth="3" strokeLinecap="round" /></>}
    <path d={print(20, 50, -8, 1.25) + print(31, 41.5, -8, 1.25) + print(42, 47.5, -8, 1.25) + print(53, 38.5, -8, 1.25) + print(64, 45, -8, 1.25) + print(76, 35.5, -8, 1.25)} fill={o.second} />
  </>),
  // One goes out while the other comes in: half of a stop-watch each.
  swap: pin(disc(35, 48, 50), 'steel', o => dusk(o.second, .35), o => <>
    {!o.dim && <><path d="M13 50A35 35 0 0 0 83 50Z" fill={dusk(o.main, .55)} /><path d={many(12, k => { const a = k * 30 * RAD; return line([[48 + Math.cos(a) * 34, 50 + Math.sin(a) * 34], [48 + Math.cos(a) * 30, 50 + Math.sin(a) * 30]]) }).join('')} stroke={PALE} strokeOpacity=".7" strokeWidth="1.600" /></>}
    <path d="M18 31H61V22L88 38.500 61 55V46H18Z" fill={o.main} stroke={INK} strokeWidth="1.600" strokeLinejoin="round" />
    <path d="M78 54H35V45L8 61.500 35 78V69H78Z" fill={mix(o.second, '#cfdcec', .45)} stroke={INK} strokeWidth="1.600" strokeLinejoin="round" />
    {!o.dim && <path d="M20 33H63V26M76 56H37" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.600" />}
  </>, o => <path d="M43 4H53V14H43ZM71 17 78 11 83 16 77 23Z" fill={o.url('m')} stroke="#515d6b" strokeWidth=".8" />),
  // The crack begins exactly in the middle.
  shield: pin(HEATER, 'steel', o => o.main, o => <>
    {!o.dim && <><path d="M48 12V86C66 78 80 65 80 45V17C69 18 58 16 48 12Z" fill="#0d1433" fillOpacity=".16" /><path d="M18 19C29 20 39 18 48 14 57 18 67 20 78 19V45C78 63 65 76 48 83.500 31 76 18 63 18 45Z" fill="none" stroke={o.second} strokeWidth="2.600" /><path d={disc(1.6, 23, 26) + disc(1.6, 73, 26) + disc(1.6, 23, 48) + disc(1.6, 73, 48) + disc(1.6, 48, 76)} fill={lit(o.second, .5)} /></>}
    <path d="M48 46 57 41 55 34 66 27M48 46 40 38 42 30 33 24M48 46 45 56 51 63 44 73 47 81M48 46 59 52 65 61 72 61M48 46 36 50 30 59 24 58" fill="none" stroke={o.dim ? undefined : '#17203f'} strokeWidth="2.800" strokeLinejoin="round" />
    {!o.dim && <><path d="M49 47.500 58.500 42.500 56.500 35M39 39 41 31M46.500 56 52.500 63 45.500 73.500M49 47.500 58.500 53.500 64.500 62.500M37 51.500 31 60.500" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1" /><path d="M48 40.500 50.500 44 54.500 46 51 48.500 48 52.500 45 48.500 41.500 46 45.500 44Z" fill="#17203f" /></>}
  </>),
  // Every brick has a tick of chalk on it.
  wall: pin('M9 87V22H28V34H38V22H58V34H68V22H87V87Z', 'copper', o => lit(o.second, .2), o => { const full: readonly Vec[] = [[11.2, 24.2], [40.7, 24.2], [70.2, 24.2], ...[37, 62.6].flatMap(y => [0, 1, 2, 3].map(k => [11.2 + k * 19, y] as Vec)), ...[49.8, 75.4].flatMap(y => [0, 1, 2].map(k => [20.7 + k * 19, y] as Vec))], brick = ([x, y]: Vec, w = 16.6) => `M${x} ${y}h${w}v10.200h-${w}Z`, wide = (k: number) => k < 3 ? 14.6 : 16.6
    return <><path d={full.map((b, k) => brick(b, wide(k))).join('') + [49.8, 75.4].map(y => brick([11.2, y], 7.1) + brick([77.7, y], 7.1)).join('')} fill={o.main} />
      {!o.dim && <><path d={[1, 5, 8, 12, 14].map(k => brick(full[k], wide(k))).join('')} fill={dusk(o.main, .2)} /><path d={[3, 9, 10, 15].map(k => brick(full[k])).join('')} fill={lit(o.main, .2)} /><path d={full.map(([x, y]) => `M${x + 4.500} ${y + 5}l3 2.800 5.500-5.600`).join('')} fill="none" stroke="#fffaf0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>}</> }),
  // The hand has been round once, and the little figure with the lamp is still there.
  clock: pin(disc(35, 48, 54), 'steel', o => lit(o.main, .2), o => { const coat = dusk(o.second, .55)
    return <>
      {!o.dim && <path d={many(12, k => { const a = k * 30 * RAD, r = k % 3 ? 31 : 28; return line([[48 + Math.cos(a) * 34, 54 + Math.sin(a) * 34], [48 + Math.cos(a) * r, 54 + Math.sin(a) * r]]) }).join('')} stroke={coat} strokeWidth="2.200" />}
      <path d="M52.500 30.500A24 24 0 1 1 39 31.800" fill="none" stroke={o.second} strokeWidth="3.800" /><path d="M34.500 26 46 29.500 38.500 39Z" fill={o.second} />
      <path d="M48 51V25" stroke={o.dim ? undefined : INK} strokeWidth="3.600" strokeLinecap="round" /><circle cx="48" cy="50.500" r="3.800" fill={o.dim ? undefined : INK} />
      <g transform="translate(-1 5.500)"><path d="M41 78 43.500 67Q44 63 48 63T52.500 67L55 78Z" fill={coat} /><circle cx="48" cy="60.500" r="3.800" fill={o.dim ? undefined : '#e2b08a'} /><path d="M42.500 59.500 43.500 55.800Q48 53.500 52.500 55.800L53.500 59.500Z" fill={coat} />
      {!o.dim && <><circle cx="61" cy="73" r="8.500" fill="#ffcf7a" fillOpacity=".5" /><path d="M52 67 61 68" stroke={coat} strokeWidth="3" strokeLinecap="round" /><path d="M58 69H64V77H58Z" fill="#fff2c4" stroke="#8a5c24" strokeWidth="1.400" /></>}</g></> }, o => <><circle cx="48" cy="9" r="6" fill="none" stroke={o.dim ? undefined : o.url('m')} strokeWidth="3" /><path d="M43 13H53V18H43Z" fill={o.url('m')} stroke={o.dim ? undefined : '#515d6b'} strokeWidth=".8" /></>),
  // It stands a little crooked, but it stands.
  flag: pin('M50.500 5 54 6 53.200 10C62 4 70 14 78 10 83 8 87 6 93 7L85.500 46C78 48 71 51 63 47 56 43 51 48 45 48L38.500 74C46 72 50 77 54 78 64 77 72 83 75 91H7C10 80 20 77 27 76 30 74 32 73 34 73Z', 'copper', () => '#6b5c55', o => <>
    <path d="M53 10C62 4 70 14 78 10 83 8 87 6 93 7L85.500 46C78 48 71 51 63 47 56 43 51 48 44.500 48Z" fill={o.main} stroke={o.dim ? undefined : dusk(o.main, .45)} />
    {!o.dim && <path d="M62 8.500C60 21 57 34 55 45.500M80 10C78 22 75 36 72 49" stroke="#0d1433" strokeOpacity=".17" strokeWidth="6" fill="none" />}
    <circle cx="69.500" cy="28.500" r="9.500" fill="none" stroke={o.second} strokeWidth="3.400" /><circle cx="69.500" cy="28.500" r="3.200" fill={o.second} />
    <path d="M50.500 5 54 6 37 78 33.500 77Z" fill={o.dim ? undefined : '#ead9b6'} stroke={o.dim ? undefined : INK} strokeWidth="1" />
    {!o.dim && <><path d="M7 91C10 80 20 77 27 76 30 83 40 84 44 74 49 75 51 77 54 78 64 77 72 83 75 91Z" fill="#82726a" /><path d="M9 88 14 82 22 82 26 88 23 91H10ZM45 91 47 83 57 80.500 64 85 63 91ZM29 86 34 83.500 39 86.500 37 91H30Z" fill="#a08f83" stroke="#4d423e" strokeWidth="1" strokeLinejoin="round" /><path d="M31 78 25 74M42 76 47 71M37 74 39 67" stroke="#4d423e" strokeWidth="1.600" /></>}
  </>),
  crystal: pin('M48 6 62 26 60 50 74 38 84 52 76 86H20L10 58 24 44 36 56 34 26Z', 'steel', o => o.main, o => <><path d="M48 6 48 86M34 26 48 32 62 26M10 58 24 62 36 56M24 62 26 86M60 50 72 56 84 52M72 56 70 86" fill="none" stroke={lit(o.main, .6)} strokeWidth="1.800" />{!o.dim && <path d="M48 6 62 26 60 50 58 86H48ZM24 62 36 56 38 86H26ZM72 56 84 52 76 86H70Z" fill="#0d1433" fillOpacity=".22" />}</>),
  // The first-aid box is a cloud. It has a lid, two clasps and a handle, and it drifts.
  cross: pin('M23 77C11 77 5 69 7 60 9 52 15 48 22 48 20 37 28 28 39 29 45 20 61 19 67 30 78 28 87 37 84 47 92 50 94 61 88 69 85 75 79 77 73 77Z', 'steel', o => o.main, o => <>
    {!o.dim && <><path d="M7 60C20 63 30 58 48 58S76 62 90.500 58C94 66 86 77 73 77H23C12 77 5.500 69 7 60Z" fill={o.second} fillOpacity=".34" /><path d="M7 60C20 63 30 58 48 58S76 62 90.500 58" fill="none" stroke={dusk(o.second, .3)} strokeWidth="1.600" /><path d="M19 55H28V65H19ZM68 55H77V65H68Z" fill="#e9c98c" stroke={INK} strokeWidth="1" /><path d="M24 40Q26 33 35 33.500M45 30Q51 24.500 59 28" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="2.600" strokeLinecap="round" /></>}
    <path d="M42 36H54V46H64V58H54V68H42V58H32V46H42Z" fill={o.second} stroke={o.dim ? undefined : '#fff'} strokeWidth="2.200" strokeLinejoin="round" />
  </>, o => <><path d="M35 32C34 9 62 7 62 30" fill="none" stroke={o.dim ? undefined : o.url('m')} strokeWidth="5.500" />{!o.dim && <path d="M24 87H37M45 91H61M68 87H76" stroke={o.main} strokeOpacity=".75" strokeWidth="2.800" strokeLinecap="round" />}</>),
  // A key whose bow is a gate, with a shoelace tied round it.
  portal: pin(disc(24, 32, 32) + 'M44 53 53 44 91 82 84 89 78.500 83.500 74 88 67 81 72 76.500 67.500 72 63 76.500 56.500 70 61 65.500Z', 'brass', o => o.second, o => { const lace = 'M57 57C49 45 55 34 64 37 72 40 68 52 57 57ZM57 57C69 49 81 53 79 62 77 71 65 69 57 57ZM57 57C50 59 45 66 45 77M57 57C59 67 55 75 58 87'
    return <>
      <path d={disc(18, 32, 32)} fill={dusk(o.main, .35)} stroke={o.dim ? undefined : INK} strokeWidth="1.500" />
      {!o.dim && <path d="M32 32C34 27 40 30 39 35 37 42 27 42 24 35 21 25 31 18 40 21 46 24 48 30 47 35M32 32C30 37 24 34 25 29 27 22 37 22 40 29 43 39 33 46 24 43 18 40 16 34 17 29" fill="none" stroke={lit(o.main, .5)} strokeWidth="2.300" strokeLinecap="round" />}
      <circle cx="32" cy="32" r="3.400" fill={o.dim ? undefined : '#fff'} />
      <path d={lace} fill="none" stroke={o.dim ? undefined : INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />{!o.dim && <><path d={lace} fill="none" stroke="#f7eed8" strokeWidth="3.500" strokeLinecap="round" strokeLinejoin="round" /><path d="M45 73.500V77M57.500 83.500 58 87" stroke="#7fa3d0" strokeWidth="3.700" strokeLinecap="round" /><circle cx="57" cy="57" r="4" fill="#f7eed8" stroke={INK} strokeWidth="1.200" /></>}</> }),
  star: pin(star(48, 51, 42, .5), 'brass', o => o.main, o => <>{<path d={star(48, 51, 25, .5)} fill={lit(o.main, .45)} stroke={GOLD} strokeWidth="1.600" />}{!o.dim && <path d="M48 51V9M48 51 88 38M48 51 72.700 85M48 51 23.300 85M48 51 8 38" stroke={GOLD} strokeOpacity=".6" strokeWidth="1.400" />}</>),
  // Each came its own way, and they are there at the same time.
  stars: pin(star(27, 29, 23, .5, -12) + star(69, 29, 23, .5, 12), 'brass', o => o.main, o => <>
    {!o.dim && <path d={star(69, 29, 23, .5, 12)} fill={lit(o.main, .45)} stroke="#0a1030" strokeOpacity=".4" />}
    <path d={star(27, 29, 11, .5, -12) + star(69, 29, 11, .5, 12)} fill={lit(o.main, .8)} />
  </>, o => <>{!o.dim && <linearGradient id={o.id('t')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={lit(o.second, .5)} /><stop offset=".5" stopColor={o.second} stopOpacity=".85" /><stop offset="1" stopColor={o.second} stopOpacity="0" /></linearGradient>}
    <path d="M20 40C28 62 52 82 84 94 62 76 46 58 40 36Z" fill={o.dim ? undefined : o.url('t')} /><path d="M76 40C68 62 44 82 12 94 34 76 50 58 56 36Z" fill={o.dim ? undefined : o.url('t')} />
    {!o.dim && <path d="M27 42C35 60 48 73 66 84M69 42C61 60 48 73 30 84" fill="none" stroke="#fff6dc" strokeOpacity=".7" strokeWidth="1.600" strokeLinecap="round" />}</>),
  // Smaller than the spoon that stands in it.
  cup: pin('M24 34H68C68 54 60 64 50 66V74H60V84H32V74H42V66C32 64 24 54 24 34Z', 'brass', o => o.main, o => <>
    <path d="M24 34H68C68 37 67.500 40 67 42 53 46 39 46 25 42 24.300 39 24 37 24 34Z" fill={o.second} />
    {!o.dim && <><path d="M31 48C32 55 36 60 41 62" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.600" strokeLinecap="round" /><path d="M35 79H57" stroke={dusk(o.main, .5)} strokeWidth="2" /><path d={star(46, 53, 5.5)} fill={lit(o.main, .7)} /></>}
  </>, o => <><path d="M26 39C10 36 11 56 30 57M66 39C82 36 81 56 62 57" fill="none" stroke={o.dim ? undefined : o.url('m')} strokeWidth="4" /><path d="M50 40 76 9" stroke={o.dim ? undefined : '#c3ccd6'} strokeWidth="4" strokeLinecap="round" /><path d="M72 12C73 5 81 0 85 4S82 15 75 15Z" fill="#dfe6ec" stroke="#6f7b89" strokeWidth="1" />{!o.dim && <path d="M33 26C28 20 38 17 33 9M46 25C41 18 51 15 46 6" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="2.400" strokeLinecap="round" />}</>),
  // The chair right in front of the blackboard, on which fifteen lessons have been counted.
  chair: pin('M10 14H86V72H10Z', 'copper', o => o.second, o => <>
    {!o.dim && <path d={[18, 41, 64].map(x => many(4, k => `M${x + k * 3.6} 21v11`).join('') + `M${x - 2} 31l14.800-8`).join('')} stroke="#eef3f1" strokeWidth="1.700" strokeLinecap="round" />}
    <path d="M34 62 31 92M62 62 65 92M38 60V80M58 60V80" stroke={o.dim ? undefined : dusk(o.main, .45)} strokeWidth="4" strokeLinecap="round" />
    <path d="M32 36C40 33.500 56 33.500 64 36L63 45C55 43 41 43 33 45ZM33.500 48C41 46 55 46 62.500 48L62 54C54 52 42 52 34 54Z" fill={lit(o.main, .15)} stroke={o.dim ? undefined : dusk(o.main, .5)} strokeWidth="1.300" />
    <path d="M30 60H66L70 70H26Z" fill={o.main} stroke={o.dim ? undefined : dusk(o.main, .5)} strokeWidth="1.300" strokeLinejoin="round" />
    {!o.dim && <path d="M34 36 35.500 60M62 36 60.500 60" stroke={dusk(o.main, .4)} strokeWidth="2.600" />}
  </>),
  // Written up to the middle, and dog-eared at every corner.
  book: pin('M48 27C39 20 22 19 8 23V75C22 71 39 72 48 79 57 72 74 71 88 75V23C74 19 57 20 48 27Z', 'brass', o => o.main, o => <>
    <path d="M48 32C40 26 25 25 13 28V69C25 66 40 67 48 74ZM48 32C56 26 71 25 83 28V69C71 66 56 67 48 74Z" fill={o.second} stroke={o.dim ? undefined : dusk(o.main, .45)} strokeWidth="1.200" />
    {!o.dim && <><path d="M18 35.500C27 34 37 35 43.500 38.500M18 41.500C27 40 37 41 43.500 44.500M18 47.500C27 46 37 47 43.500 50.500M18 53.500C27 52 37 53 43.500 56.500M18 59.500C26 58 33 58.500 38 60.500M53 38.500C59 35 68 34 78 35.500M53 44.500C58 42 63 41 67 41" fill="none" stroke="#5a5f86" strokeWidth="2" strokeLinecap="round" strokeDasharray="9 2.200 5 2 12 2.400" />
      <path d="M13 28 23 26.500 13 38ZM83 28 73 26.500 83 38ZM13 69 22 66.500 13 58ZM83 69 74 66.500 83 58Z" fill={dusk(o.second, .22)} stroke={dusk(o.main, .3)} strokeWidth=".8" /><path d="M48 32V74" stroke={dusk(o.main, .5)} strokeWidth="1.600" /></>}
    <path d="M45 74 45 92 48.500 87.500 52 92V74Z" fill="#7d8fb5" stroke={o.dim ? undefined : INK} strokeWidth=".8" />
  </>),
  // One size too large, as the tag says.
  boots: pin(disc(39), 'steel', o => o.main, o => { const shaft = 'M39 21C40.500 34 40.500 46 39 57L38 71H80C81.500 63 77 57.500 69.500 55.500 62 53.500 58.500 49 58.500 43L60 21Z', top = 'M39 21a10.500 3.400 0 1 0 21 0a10.500 3.400 0 1 0-21 0Z', sole = 'M36.500 70H81V75.500H62L60 73.500H51.500L49 76.500H36.500Z'
    return <>{!o.dim && <path d="M12.800 65H83.200A39 39 0 0 1 12.800 65Z" fill={dusk(o.main, .3)} />}
      {[[-16, -4.5, .3], [0, 0, 0]].map(([x, y, by]) => <g key={x} transform={`translate(${x} ${y})`}><path d={shaft} fill={dusk(o.second, by)} stroke={o.dim ? undefined : INK} strokeWidth="1.300" strokeLinejoin="round" /><path d={top} fill={o.dim ? undefined : INK} stroke={o.dim ? undefined : dusk('#e6e2c8', by * .7)} strokeWidth="2.200" />
        {!o.dim && <><path d={sole} fill={dusk('#dcd8bd', by * .8)} stroke={INK} strokeWidth="1" strokeLinejoin="round" /><path d="M40 30.500Q50 34.500 59.300 30.500" fill="none" stroke={dusk('#dcd8bd', by * .7)} strokeWidth="2" /><path d="M45 38C46 46 45.500 54 44.500 63M66 59.500Q73.500 61 75 66" fill="none" stroke="#fff" strokeOpacity={.55 - by} strokeWidth="2.600" strokeLinecap="round" /></>}</g>)}
      <path d="M59 25Q64 20 66.500 27" fill="none" stroke="#f3e7c9" strokeWidth="1.500" /><path d="M65 25 86 20.500 90 36.500 69.500 41 63.500 34Z" fill="#f6ebcf" stroke={o.dim ? undefined : INK} strokeWidth="1.200" strokeLinejoin="round" />
      {!o.dim && <path d="M70 33.300 77 31.800M72.800 29 74.200 36M79.500 28.500 82.500 26.300 84.500 35" fill="none" stroke="#96523a" strokeWidth="2.300" strokeLinecap="round" />}</> }),
  // The handle is worn smooth where the hand goes. Four marks on the head.
  hammer: pin(HEXAGON, 'steel', o => o.main, o => { const worn = mix(o.second, '#c98f56', .62)
    return <g transform="rotate(40 48 50)">
      <path d="M42 24H54L55.500 103Q48 108.500 40.500 103Z" fill={o.second} stroke={o.dim ? undefined : INK} strokeWidth="1.300" />
      {!o.dim && <><path d="M45 34V60M50 32V54M47.500 42V66" stroke={dusk(o.second, .5)} strokeWidth="1.300" /><path d="M41.600 62Q48 68 54.700 62L55.500 103Q48 108.500 40.500 103Z" fill={lit(worn, .12)} /><path d="M44.700 72V99" stroke="#fff" strokeOpacity=".85" strokeWidth="2.800" strokeLinecap="round" /><path d="M52.500 72 53 101" stroke={dusk(worn, .35)} strokeWidth="1.800" /></>}
      <path d="M22 9H66L75 15V25L66 31H22L19 27V13Z" fill={o.dim ? undefined : '#c6cfd9'} stroke={o.dim ? undefined : INK} strokeWidth="1.400" strokeLinejoin="round" />
      {!o.dim && <><path d="M19.500 23.500H74.500V25L66 31H22L19 27Z" fill="#7c8896" /><path d="M22 12H66L72.500 16.500" fill="none" stroke="#fff" strokeWidth="2.200" /><path d="M28 9V31M66 9V31" stroke="#8a96a4" strokeWidth="1.200" /><path d="M35 18.500h.1M43 18.500h.1M51 18.500h.1M59 18.500h.1" stroke="#38435a" strokeWidth="4.600" strokeLinecap="round" /></>}
    </g> }),
  // Only the way out is printed on it. The other half has stayed empty.
  rocket: pin('M4 32 13 30.800A6 6 0 0 0 25 29.200L88 21 93 60 83.500 61.200A6 6 0 0 0 71.500 62.800L9 71Z', 'brass', o => o.second, o => <>
    <path d="M7 34 61.500 27 66 61.500 11.500 68.500Z" fill={o.main} />
    {!o.dim && <><path d="M64.500 25 69 62" stroke="#6f5d42" strokeWidth="1.800" strokeDasharray="1.800 2.800" /><path d="M7 34 61.500 27M11.500 68.500 66 61.500" stroke={dusk(o.main, .35)} strokeWidth="1.600" /></>}
    <path d="M17 62C22 47 28 44 34 45" fill="none" stroke={o.dim ? undefined : '#fff5da'} strokeWidth="2.800" strokeDasharray=".1 5" strokeLinecap="round" /><circle cx="17" cy="62" r="3.200" fill={o.dim ? undefined : '#fff5da'} />
    <g transform="rotate(-14 48 44)"><path d="M39 49.500 33 57.500 46 52ZM39 38.500 33 30.500 46 36Z" fill={dusk(o.main, .55)} stroke={o.dim ? undefined : INK} strokeWidth="1" /><path d="M36 36.500H51Q61 38.500 65 44 61 49.500 51 51.500H36Z" fill={o.dim ? undefined : '#f8f3e8'} stroke={o.dim ? undefined : INK} strokeWidth="1.400" strokeLinejoin="round" />{!o.dim && <><circle cx="51" cy="44" r="3.200" fill={o.main} stroke={INK} strokeWidth="1.200" /><path d="M35 38.500 21 44 35 49.500Z" fill="#ffc873" /><path d="M35 41 28 44 35 47Z" fill="#fff6da" /></>}</g>
  </>),
  // Whoever stands here all night looking up gets a stiff neck.
  wing: pin(disc(36, 48, 53), 'steel', o => o.second, o => { const cloth = dusk(o.second, .62)
    return <>
      {!o.dim && <path d="M20 45h.1M76 60h.1M70 74h.1M24 56h.1" stroke="#fff" strokeOpacity=".75" strokeWidth="2.200" strokeLinecap="round" />}
      <g transform="translate(0 4.500)">
    <path d="M21 77C23 71 31 68 40 68 52 68 61 73 64 85A36 36 0 0 1 21 77Z" fill={cloth} stroke={o.dim ? undefined : INK} strokeWidth="1" />
      <path d="M38 72 35 60" stroke={o.dim ? undefined : '#d99f78'} strokeWidth="8" /><circle cx="38" cy="54" r="9" fill={o.dim ? undefined : '#e8b792'} />
      <path d="M44 46.500A10.300 10.300 0 1 0 33 64L36 57.500Z" fill={PALE} stroke={o.dim ? undefined : INK} strokeWidth="1.200" strokeLinejoin="round" />
      <path d="M59 78 63 60 53 47" fill="none" stroke={o.dim ? undefined : cloth} strokeWidth="6.500" strokeLinejoin="round" strokeLinecap="round" /><path d="M24 76 15.500 66 30 66" fill="none" stroke={o.dim ? undefined : cloth} strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />{!o.dim && <path d="M30 66h3.500M53 47l-1.500-1.500" stroke="#e8b792" strokeWidth="5" strokeLinecap="round" />}
      <path d="M42 48.500 51 36.500 57 41 48 53Z" fill={GOLD} stroke={o.dim ? undefined : INK} strokeWidth="1.200" strokeLinejoin="round" />
      </g>
    <path d="M95 30C83 10 55 -1 4 2 12 10 19 13 26 14.500 24 18 22 20 19.500 21.500 28 26 36 26.500 43 25.500 42 29 40.500 31 38.500 33 48 36 56 35 62 31.500 61.500 35 60.500 37 59 39 72 42 86 38.500 95 30Z" fill={o.main} stroke={o.dim ? undefined : INK} strokeWidth="1.400" strokeLinejoin="round" />
      {!o.dim && <><path d="M36 4C33 8 30 11.500 26 14.500M58 9C54 16 49 21 43 25.500M77 18C73 24 68 28 62 31.500" fill="none" stroke={o.second} strokeWidth="1.800" /><path d="M14 5.500C48 3 76 11 91 28" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="2.200" strokeLinecap="round" /></>}</> }),
  // Six kinds of sand from six planets, one on top of the other.
  planet: pin(disc(29), 'steel', o => o.main, o => { const layers = ['#d9e2e8', '#a7b7ce', '#8f86ad', '#a3a27a', '#c99f7e', '#8a6a5c'], edge = (k: number) => 27 + k * 8.2, wavy = (k: number) => `C30 ${edge(k) - 4 + k % 2 * 7} 40 ${edge(k) + 5 - k % 3 * 4} 50 ${edge(k)}S68 ${edge(k) - 3 + k % 2 * 5} 78 ${edge(k)}`
    return <>{!o.dim && <><clipPath id={o.id('c')}><path d={disc(28.5)} /></clipPath><g clipPath={o.url('c')}><path d="M16 16H80V80H16Z" fill={layers[0]} />{layers.slice(1).map((c, k) => <path key={k} d={`M18 ${edge(k)}${wavy(k)}V80H18Z`} fill={c} />)}<path d="M34 34h.1M58 42h.1M40 50h.1M62 57h.1M36 66h.1M54 70h.1M50 30h.1" stroke="#fff" strokeOpacity=".5" strokeWidth="1.800" strokeLinecap="round" /></g></>}
      {o.dim && <path d={many(5, k => `M${[30, 23, 20, 20, 23][k]} ${edge(k)}${wavy(k).replace(/78/, String([66, 73, 76, 76, 73][k]))}`).join('')} fill="none" />}
      {hoop(o, 'M8 76C20 80 58 62 76 45 90 31 93 20 86 19')}</> }, o => hoop(o, 'M30 51C8 63 1 74 8 76 20 80 58 62 76 45 90 31 93 20 86 19 80 18 72 22 62 28')),
}
