// Medals, drawn from one idea: a hexagon held by claws. Iron is a bare plate, silver has a second rim and two claws, gold has
// three claws and a cut stone. So the grade shows in the shape as well as in the metal.
import type { Locale } from '../../../src/shared/types'
import { Glyph } from '../../../src/web/minigames/star-claw/glyphs'
import { t, type Text } from '../../../src/web/minigames/star-claw/types'
import { metalOf, type Deed, type Metal } from './deeds'

export const METALS: Record<Metal, Text> = { 1: t('铁', 'Iron'), 2: t('银', 'Silver'), 3: t('金', 'Gold') }
/** A hexagon that stands on its corner, around the middle of a 100 by 100 square. */
export const hexagon = (r: number, cy = 50) => 'M' + Array.from({ length: 6 }, (_, k) => { const a = k / 6 * Math.PI * 2 - Math.PI / 2; return `${(50 + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}` }).join('L') + 'Z'
/** A claw that grips the plate from outside; drawn for the left side. */
const CLAW = 'M21 88C5 76 1 53 11 31 9 52 14 66 27 76Z', LOWER = 'M50 99C44 95 40 89 39.500 82L50 87 60.500 82C60 89 56 95 50 99Z', TOP = 'M50 1C46 6 44 11 43.500 17L50 13.500 56.500 17C56 11 54 6 50 1Z'
/** Put this once on every page that shows medals: the metals they are made of. */
export function MedalInk() {
  const ramp = (id: string, stops: readonly [number, string][], x = 1) => <linearGradient id={id} x1="0" y1="0" x2={x} y2="1">{stops.map(([at, color]) => <stop key={at} offset={at} stopColor={color} />)}</linearGradient>
  return <svg className="sh-ink" width="0" height="0" aria-hidden="true"><defs>
    {ramp('sh-m1', [[0, '#7d8697'], [.45, '#4b5363'], [.55, '#3b4250'], [1, '#68707f']])}{ramp('sh-m2', [[0, '#f3f8ff'], [.42, '#9fb0c8'], [.56, '#72839e'], [1, '#d5e1f1']])}{ramp('sh-m3', [[0, '#fff1c0'], [.42, '#e9b850'], [.56, '#b47b22'], [1, '#ffdf8c']])}
    {ramp('sh-p1', [[0, '#2a3140'], [1, '#171c28']], 0)}{ramp('sh-p2', [[0, '#26405f'], [1, '#101d33']], 0)}{ramp('sh-p3', [[0, '#1d4a66'], [.55, '#12283f'], [1, '#0b1626']], 0)}
  </defs></svg>
}
/** `metal` is left out for one that has not been won yet. */
export function Medal({ deed, metal, size = 72, next = 1, title }: { deed: Deed; metal?: Metal; size?: number; /** Metal of the medal that comes next, for the outline of an open place. */ next?: Metal; title?: string }) {
  const m = metal ?? next, metalFill = metal ? `url(#sh-m${m})` : 'none', open = !metal, line = open ? { stroke: 'currentColor', strokeWidth: 1.4, strokeDasharray: '3.500 3' } : {}, secret = open && !!deed.hint
  return <span className="sh-medal" data-metal={metal ?? 0} style={{ width: size, height: size }} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
    <svg viewBox="0 0 100 100" width={size} height={size}>
      {m > 1 && <g fill={metalFill} {...line}><path d={CLAW} /><path d={CLAW} transform="matrix(-1 0 0 1 100 0)" />{m > 2 && <><path d={TOP} /><path d={LOWER} /></>}</g>}
      <path d={hexagon(38)} fill={metalFill} {...line} />
      {!open && <><path d={hexagon(m === 1 ? 32 : 33.500)} fill="#0a1020" />{m > 1 && <path d={hexagon(31.500)} fill={metalFill} />}<path d={hexagon(m === 1 ? 31 : 28.500)} fill={`url(#sh-p${m})`} />
        {m === 1 && <path d="M24 39 38 31M24 46 50 31M24 53 62 31" stroke="#ffffff12" strokeWidth="2.500" />}
        {m === 3 && <path d="M50 21.500 74.700 35.750 50 50ZM25.300 64.250V35.750L50 50ZM50 78.500 74.700 64.250 50 50Z" fill="#8fe0ff" opacity=".13" />}
        <path d="M22 34.500 50 18.200 58 22.800" fill="none" stroke="#fff" strokeOpacity={m === 1 ? .22 : .75} strokeWidth="1.300" strokeLinecap="round" /></>}
    </svg>
    <span style={{ '--glyph': `${size * .38}px` } as React.CSSProperties}><Glyph name={secret ? 'eye' : deed.glyph} size={Math.round(size * .38)} /></span>
  </span>
}
export const gradeName = (deed: Deed, tier: number, locale: Locale) => METALS[metalOf(deed, tier)][locale]
