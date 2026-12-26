// The name of the game in letters of its own: strokes with sharp ends, cut by three claws.
import type { Locale } from '../../src/shared/types'

/** Strokes of the four signs on squares of 100. The claws stand apart, they are drawn in gold. */
const SIGNS = [
  'M27 8H73V43H27ZM27 25.500H73M33 49L20 68M29 59H82M27 75H76M9 93H91M52 47V93',
  'M22 21L86 9',
  'M12 34V13H88V34M28 31H76M46 17L31 53H82M8 71H92M56 38V97',
  'M12 11H88V92H12ZM26 36H75M58 22V78H45M54 39L28 68',
]
const CLAWS = 'M23 22V58L7 95M49 18V92M68 15L73 58L94 95'
export function Title({ locale }: { locale: Locale }) {
  return <h1 className="sl-title" aria-label={locale === 'zh' ? '星爪军团' : 'Star Claw Legion'}>
    {locale === 'zh' ? <svg viewBox="-6 -4 462 112" aria-hidden="true">
      <defs>
        <linearGradient id="sl-steel" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stopColor="#fff" /><stop offset=".48" stopColor="#d5ecff" /><stop offset=".52" stopColor="#86c3ee" /><stop offset="1" stopColor="#e9f7ff" /></linearGradient>
        <linearGradient id="sl-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff3c4" /><stop offset=".5" stopColor="#ffc95e" /><stop offset="1" stopColor="#d98a2b" /></linearGradient>
        <mask id="sl-cut"><rect x="-10" y="-10" width="480" height="130" fill="#fff" /><path d="M-10 66L470 40" stroke="#000" strokeWidth="1.6" /></mask>
      </defs>
      <g fill="none" strokeWidth="9.500" strokeLinejoin="miter" strokeMiterlimit="6" mask="url(#sl-cut)">
        {SIGNS.map((d, n) => <g key={n} transform={`translate(${n * 116} 0) skewX(-5)`}><path d={d} stroke="#04091a" strokeWidth="15" opacity=".55" /><path d={d} stroke="url(#sl-steel)" />{n === 1 && <><path d={CLAWS} stroke="#04091a" strokeWidth="15" opacity=".55" /><path d={CLAWS} stroke="url(#sl-gold)" /></>}</g>)}
      </g>
    </svg> : <span className="sl-latin"><b>STAR <i>CLAW</i></b><b>LEGION</b></span>}
    <small>{locale === 'zh' ? 'STAR CLAW LEGION' : 'FIVE RACES · ONE LONG WAY HOME'}</small>
  </h1>
}
