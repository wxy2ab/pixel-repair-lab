import { Glyph, type GlyphName } from '../../src/web/minigames/horde-rush/icons'
import type { Category } from './achievements'

const engravings = {
  story: 'M12 6Q8 3 2 4V19Q8 18 12 21Q16 18 22 19V4Q16 3 12 6V21M5 8L9 9M5 12L9 13M15 9L19 8M15 13L19 12',
  endless: 'M12 12C10 9 8 6 6 6C.5 6 .5 18 6 18C10 18 14 6 18 6C23.5 6 23.5 18 18 18C15.5 18 14 15 12 12Z',
  saves: 'M5 4H20L22 7H7V17H3V6Q3 4 5 4ZM7 17H19V20Q19 22 17 22H5Q3 22 3 20V17M19 7V17M10 10H16M10 13H14',
  hall: 'M6 3H18L17 11Q16 15 12 15Q8 15 7 11L6 3ZM6 5H2Q2 12 7 12M18 5H22Q22 12 17 12M12 15V19M8 21L10 19H14L16 21ZM12 6L13.6 8.4L12 11L10.4 8.4Z',
  next: 'M6 5L13 12L6 19M12 5L19 12L12 19',
  menu: 'M4 6H20M4 12H20M4 18H20M8 3V9M16 9V15M10 15V21',
  expand: 'M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15',
  music: 'M9 17V6L21 3V15M9 10L21 7M9 17A3.5 3 0 1 1 8.9 16.8M21 15A3.5 3 0 1 1 20.9 14.8',
  sound: 'M3 9H7L12 4V20L7 15H3ZM16 8Q20 12 16 16M19 5Q25 12 19 19',
  convoy: 'M2 16V10Q3 3 10 3H13Q19 3 19 10V16ZM2 12H19M7 12V9Q7 5 10 3M19 13L23 11M8 18A2.5 2.5 0 1 1 7.9 17.7M19 18A2.5 2.5 0 1 1 18.9 17.7',
  reroll: 'M3 9Q6 1 15 4L21 8M21 2V8H15M21 15Q18 23 9 20L3 16M3 22V16H9',
}
export function Icon({ name, size = 24 }: {name: keyof typeof engravings; size?: number}) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={engravings[name]} /></svg>
}

const insignia = [
  'M3 14 7 5 10 12 14 2 15 12 21 5 20 17 12 22 5 17Z',
  'M2 19V9Q12 3 22 9V19H17V16Q12 8 7 16V19ZM1 7L4 3 7 7M17 7L20 3 23 7',
  'M5 16Q-2 9 6 8Q6 1 12 5Q18 1 19 8Q26 11 19 16Q18 21 12 19Q5 21 5 16ZM8 12Q12 8 16 12L12 16Z',
  'M12 22V6L10 4 12 1 14 4 12 6M12 18Q4 18 4 13Q9 13 12 18Q20 18 20 13Q16 13 12 18M12 12Q6 12 6 7Q10 7 12 12Q18 12 18 7Q14 7 12 12',
  'M12 12 5 4H12L12 12 20 5V12L12 12 19 20H12L12 12 4 19V12Z',
  'M2 18 7 12 3 4Q13 6 14 12Q17 6 20 11L23 12 19 13Q16 21 8 17L3 21Z',
  'M5 21 17 9 20 8 22 3 17 4 16 7 3 19ZM19 21 7 9 4 8 2 3 7 4 8 7 21 19Z',
  'M12 10Q5 1 12 2Q18 1 13 10Q22 2 22 11Q22 17 14 12Q22 22 13 21L12 14Q5 25 3 17L10 12Q-2 14 3 7Q7 3 12 10Z',
  'M4 4Q12 9 20 4L16 20H8ZM9 7V20M12 7V20M15 7V20',
  'M8 3H16L15 7Q25 16 14 21H10Q-1 16 9 7ZM8 8H16M9 15Q12 11 15 15L12 18Z',
  'M12 1 14 9 21 5 16 11 23 12 16 14 20 20 14 16 12 23 10 16 4 20 8 14 1 12 8 11 3 5 10 9Z',
  'M5 4H21V7H18V20H3V16H6V6ZM9 9H15M9 12H15M5 16H14L15 20',
  'M3 21 18 6M7 17 6 12 11 6 12 9 14 4 22 2 20 11 16 12 18 14 12 18Z',
  'M12 2 18 9 12 14 6 9ZM2 10 10 16 6 20 2 16ZM22 10 14 16 18 20 22 16ZM9 19 12 16 15 19 12 22Z',
  'M2 6H22V19H2ZM2 6 12 14 22 6M12 1V7M9 4H15',
  'M11 22Q12 8 20 3M13 14Q1 14 3 5Q11 4 13 14Q21 8 22 13Q21 20 12 18',
  'M2 17Q15 17 17 4L22 5Q20 24 2 20ZM12 14 17 18M15 10 20 13',
  'M2 8H21Q21 12 15 13L14 17 18 20H6L9 17 8 13Q3 13 2 8ZM6 5V3H15V5M11 5 14 8',
  'M3 3H21V21L15 18Q14 11 19 5Q12 10 5 5Q10 11 9 18L3 21Z',
  'M8 13A5 5 0 1 1 11 10L21 20 19 22 16 19 14 21 12 19 14 17ZM6 7H8',
  'M2 10H22V14H2ZM5 14V21M19 14V21M6 10V5H10L9 8H6M16 10V4L19 6 16 7',
]
const cloth = ['#ae2925','#24548d','#854e8a','#b94423','#256064','#245501','#225a95','#b42650','#34547a','#af3c26','#213576','#942553','#166263','#4467a4','#974649','#26723f','#69389a','#b0301f','#711539','#244068','#987024']
export function Banner({ id }: { id: number }) {
  const n = id >= 31 && id <= 50 ? id - 30 : 0
  return <svg aria-hidden="true" className="rush-banner" viewBox="0 0 36 48" width="36" height="48">
    <path d="M4 4H32V35L18 45 4 35Z" fill={cloth[n]} stroke="#ffdb8a" strokeWidth="2" />
    <path d="M7 5V33L18 41 29 33V5M1 3H35" fill="none" stroke="#ffcf75" strokeWidth="1.3"/>
    <path d="M7 6H29V30L7 20Z" fill="#fff" opacity=".1"/>
    <path d={insignia[n]} transform="translate(6 9)" stroke="#ffe39b" fill="#ffd069" fillOpacity=".25" strokeWidth="1.65" strokeLinejoin="round" />
  </svg>
}
const symbols: Record<Category, GlyphName> = {story:'flag', explore:'map', build:'tower', army:'hero', boss:'horde', endless:'core'}
export function Medal({ category, earned }: {category: Category; earned: boolean}) {
  return <span aria-hidden="true" className={'rush-medal' + (earned ? ' earned' : '')}><Glyph name={symbols[category]} size={30} fill /></span>
}
