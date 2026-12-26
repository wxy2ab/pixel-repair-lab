// The name of the game, drawn stroke by stroke for this game, so that it looks the same on every device and needs no font. And the gate
// with its five lamps, which light up as the player gets on.
import type { Locale } from '../../../../shared/types'
import { raceById, RACES } from '../content'
import { hush } from '../desk'
import type { RaceId } from '../types'
import { RACE_TONE } from './parts'

/** Every sign on a square of 100: strokes as lines from point to point. */
const SIGNS: Record<string, string> = {
  星: 'M28 9H72V41H28ZM28 25H72M34 49 20 66M29 58H77M27 74H73M51 47V92M13 92H87',
  际: 'M15 10V93M15 11H37L27 32Q42 44 37 58L25 57M53 18H84M44 41H94M69 41V86Q69 92 57 88M56 56 45 77M82 56 93 77',
  保: 'M31 8 10 45M23 30V93M46 12H85V39H46ZM36 56H94M66 40V93M63 58 39 84M69 58 93 84',
  卫: 'M17 16H76V44Q76 54 60 50M46 16V88M8 88H92',
  战: 'M29 9V50M29 28H49M12 51H45V86H12ZM51 41 94 33M68 8Q69 62 84 82 90 90 93 76M89 51 53 90M81 12 90 23',
  五: 'M17 13H83M48 13 36 89M21 47H72L66 89M7 89H93',
  盏: 'M24 16 73 12M17 34 82 28M46 4Q50 38 84 49M77 34 22 56M64 3 73 9M19 64H81V90M19 64V90M40 64V90M60 64V90M6 90H94',
  灯: 'M12 32 18 48M46 26 37 43M30 9V44Q28 72 9 91M30 56 43 76M51 19H95M75 19V83Q75 92 61 87',
}
/** Letters 60 wide. */
const LETTERS: Record<string, string> = {
  I: 'M30 8V92', N: 'M8 92V8L52 92V8', T: 'M4 8H56M30 8V92', E: 'M52 8H10V92H52M10 49H45', R: 'M10 92V8H36Q52 8 52 28 52 50 34 50H10M30 50 53 92', S: 'M51 20Q46 7 30 7 10 7 10 27 10 44 30 49 52 54 52 72 52 93 30 93 13 93 8 79', L: 'M12 8V92H52', A: 'M5 92 30 8 55 92M14 64H46',
  D: 'M10 8V92H26Q54 92 54 50 54 8 26 8Z', F: 'M12 92V8H53M12 49H45', V: 'M5 8 30 92 55 8', G: 'M52 24Q46 7 31 7 8 7 8 50 8 93 32 93 52 93 52 70V54H33', H: 'M9 8V92M51 8V92M9 49H51',
}
const WIDTH: Record<string, number> = { I: 34, ' ': 40 }
/** `shine` names the light that falls on it from above, if any does. */
function Word({ text, gap = 14, className, shine }: { text: string; gap?: number; className: string; shine?: string }) {
  let x = 0
  const signs = [...text].map(sign => { const wide = sign in SIGNS ? 100 : WIDTH[sign] ?? 60, at = x; x += wide + gap; return { sign, at: sign === 'I' ? at - 13 : at } })
  return <svg className={className} viewBox={`-7 -4 ${x - gap + 14} 108`} fill="none" stroke={shine ? `url(#${shine})` : 'currentColor'} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shine && <linearGradient id={shine} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop offset=".25" stopColor="#ffffff" /><stop offset="1" stopColor="#a9ccff" /></linearGradient>}{signs.map(({ sign, at }, k) => <path key={k} d={SIGNS[sign] ?? LETTERS[sign] ?? ''} transform={`translate(${at} 0)`} />)}</svg>
}
export function Logo({ locale }: { locale: Locale }) {
  return <h1 className="fl-logo" lang={locale} aria-label={locale === 'zh' ? '星际保卫战：五盏灯' : 'Interstellar Defense: Five Lights'}>
    {locale === 'zh' ? <Word text="星际保卫战" gap={20} className="fl-logo-name" shine="fl-shine" /> : <><Word text="INTERSTELLAR" gap={20} className="fl-logo-name" shine="fl-shine" /><Word text="DEFENSE" gap={20} className="fl-logo-name" shine="fl-shine-2" /></>}
    <span><Word text={locale === 'zh' ? '五盏灯' : 'FIVE LIGHTS'} gap={locale === 'zh' ? 26 : 18} className="fl-logo-tale" /></span></h1>
}

/** The gate seen from the front: five lamps on its ring, one for each people. It opens when the last watch is done. */
export function Gate({ lamps, open, locale, share = 0 }: { lamps: ReadonlySet<RaceId>; open: boolean; locale: Locale; /** How far everything has got, from 0 to 1. */ share?: number }) {
  const names = RACES.filter(({ id }) => lamps.has(id)).map(({ name }) => name[locale]).join(locale === 'zh' ? '、' : ', '), round = 2 * Math.PI * 44
  return <svg className="fl-gate" viewBox="-60 -60 120 120" data-open={open || undefined} role="img" aria-label={locale === 'zh' ? `星门上的五盏灯${names ? `，亮着：${names}` : '，都还没亮'}` : `Five lamps on the gate${names ? `, lit: ${names}` : ', none lit yet'}`}>
    <radialGradient id="fl-well"><stop offset="0" stopColor={open ? '#ffffff' : '#24377f'} /><stop offset=".55" stopColor={open ? '#9fe6ff' : '#111c4d'} /><stop offset="1" stopColor={open ? '#2b6fd0' : '#070c26'} /></radialGradient>
    <circle className="fl-gate-well" r="39" fill="url(#fl-well)" />
    {STARS.map(([x, y, r], k) => <circle key={k} className="fl-gate-star" cx={x} cy={y} r={r} />)}
    <circle className="fl-gate-ring" r="44" /><circle className="fl-gate-rim" r="39.500" /><circle className="fl-gate-rim" r="48.500" />
    {Array.from({ length: 12 }, (_, k) => <path key={k} className="fl-gate-seam" d="M0 -40V-48" transform={`rotate(${k * 30 + 15})`} />)}
    <circle className="fl-gate-charge" r="44" transform="rotate(-90)" strokeDasharray={`${round * share} ${round}`} />
    {RACES.map(({ id }, k) => { const a = (k * 72 - 90) * Math.PI / 180; return <g key={id} transform={`translate(${(Math.cos(a) * 44).toFixed(2)} ${(Math.sin(a) * 44).toFixed(2)})`} className="fl-lamp" data-on={lamps.has(id) || undefined} style={hush({ '--race': RACE_TONE[id] })}>
      <circle className="fl-lamp-halo" r="17" /><path d="M-5.500 -8H5.500L8 -4V7L5 10H-5L-8 7V-4Z" /><path className="fl-lamp-cap" d="M-4 -8.500V-11H4V-8.500" /><path className="fl-wick" d="M0 -4.500Q4.600 1.200 3 4.200 1.800 6.500 0 6.500-1.800 6.500-3 4.200-4.600 1.200 0 -4.500Z" /></g> })}
  </svg>
}
/** What is to be seen behind the gate. */
const STARS: readonly (readonly [number, number, number])[] = [[-18, -14, 1], [9, -23, .8], [21, -4, 1.200], [-7, 7, .7], [12, 15, 1], [-23, 12, .8], [2, -8, .6], [-10, 25, .9], [26, 14, .6], [-28, -3, .6], [16, -15, .5], [3, 24, .5]]
export const lampName = (race: RaceId, locale: Locale) => locale === 'zh' ? raceById.get(race)!.name.zh + '的灯' : 'Lamp of the ' + raceById.get(race)!.name.en
