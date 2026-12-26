// The sign of the army in its frame, as it stands beside the title of the player.
import type { Locale } from '../../../src/shared/types'
import '../honours.css'
import { wornItem, type Worn, worn } from '../regalia'
import { words } from '../route'
import { EMBLEMS, type EmblemId } from './emblems'
import { hexagon } from './Medal'

const INK = { iron: ['#8a93a4', '#454d5c'], silver: ['#f1f6fd', '#7889a3'], wing: ['#dce8f6', '#6d85a6'], claw: ['#d3deee', '#58709a'], ray: ['#fff0c0', '#c08a30'], crystal: ['#e2f8ff', '#6aa8d6'] } as const
type FrameId = keyof typeof INK
const WING = 'M13 34 1 27 5 38 0 38 6 48 2 50 10 58 13 60Z', TALON = 'M50 0C44 6 42 13 43 20L50 15.500 57 20C58 13 56 6 50 0Z'
/** `outfit` shows something other than what is worn. Without emblem and frame there is nothing to see. */
export function Insignia({ locale, size = 64, outfit }: { locale: Locale; size?: number; outfit?: Worn }) {
  const s = words(locale), all = outfit ?? worn(), emblem = wornItem('emblem', all), frame = wornItem('frame', all)
  if (!emblem && !frame) return null
  const kind = frame?.id.split('/')[1] as FrameId | undefined, [light, dark] = kind ? INK[kind] : ['#7fdcf5', '#2f6f93'], ink = 'sh-f-' + (kind ?? 'none'), fill = `url(#${ink})`, paint = wornItem('paint', all)
  return <svg className="sh-insignia" viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={[s('军团徽记', 'Legion emblem'), emblem?.name[locale], frame?.name[locale]].filter(Boolean).join(s('，', ', '))}>
    <defs><linearGradient id={ink} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={light} /><stop offset=".5" stopColor={dark} /><stop offset="1" stopColor={light} /></linearGradient></defs>
    <g fill={fill}>
      {kind === 'wing' && <><path d={WING} /><path d={WING} transform="matrix(-1 0 0 1 100 0)" /></>}
      {kind === 'claw' && [0, 120, 240].map(a => <path key={a} d={TALON} transform={`rotate(${a} 50 50)`} />)}
      {kind === 'ray' && Array.from({ length: 12 }, (_, k) => <path key={k} d={k % 2 ? 'M48.200 12 50 5 51.800 12Z' : 'M47 14 50 0 53 14Z'} transform={`rotate(${k * 30} 50 50)`} />)}
      {kind === 'crystal' && Array.from({ length: 6 }, (_, k) => <path key={k} d="M50 0 55 9 50 20 45 9Z" transform={`rotate(${k * 60} 50 50)`} />)}
    </g>
    {kind ? <path d={hexagon(40)} fill={fill} /> : <path d={hexagon(38)} fill="none" stroke={fill} strokeWidth="1.500" />}
    {kind && kind !== 'iron' && <path d={hexagon(36.500)} fill="#0a1020" />}{kind && kind !== 'iron' && <path d={hexagon(35)} fill={fill} />}
    <path d={hexagon(kind === 'iron' ? 35 : kind ? 32.500 : 36)} fill="#0b1830" />
    {kind === 'crystal' && <path d="M50 17.500 78.100 33.750 50 50ZM21.900 66.250V33.750L50 50ZM50 82.500 78.100 66.250 50 50Z" fill="#8fe0ff" opacity=".12" />}
    {emblem && <path d={EMBLEMS[emblem.id.split('/')[1] as EmblemId].path} transform="translate(29 29) scale(1.750)" fill={paint?.lamp ?? '#cfeeff'} fillRule="evenodd" />}
  </svg>
}
