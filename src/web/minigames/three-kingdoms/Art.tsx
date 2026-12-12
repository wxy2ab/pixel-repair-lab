import type { Tactic } from './council'

export function Portrait({ hero }: { hero: number }) {
  const robe = ['#52578f','#297762','#b6513e','#6591a0','#a14755','#8c6442','#3d8492','#5e638b'][hero]
  const beard = [0,1,2,3,5,7].includes(hero)
  const official = [0,1,5].includes(hero)
  return <svg viewBox="0 0 72 76" aria-hidden="true" className="sg-face">
    <circle cx="36" cy="37" r="33" fill="#151d29" />
    <circle cx="36" cy="37" r="30" fill={robe} />
    <circle cx="36" cy="37" r="29" fill="none" stroke="#edc680" strokeWidth="1.4"/>
    <path d="M14 59Q13 10 36 12T59 58L42 68H24Z" fill="#16202b"/>
    <path d="M6 74L11 58L28 51H44L61 58L66 74Z" fill={robe} stroke="#18202e" strokeWidth="2"/>
    <path d="M11 61L24 55L33 74H9ZM61 61L48 55L39 74H63Z" fill="#182335" opacity=".58"/>
    <path d="M27 54L39 68L45 54" fill="#dfad6c" stroke="#fae4af" strokeWidth="4"/>
    <path d="M18 29L21 44L29 54L38 58L50 49L55 32L42 19Z" fill="#eaac78"/>
    <path d="M21 32L24 44L31 51L38 54L45 49L49 31L35 24Z" fill="#ffcf94"/>
    <path d={hero===6 || hero===4 ? 'M25 34L31 34M41 34L47 34' : 'M24 32L32 35M40 35L48 32'}
      stroke="#3d262a" strokeWidth="2.6" strokeLinecap="round"/>
    <path d="M29 37V39M43 37V39" stroke="#171d27" strokeWidth="3.2" strokeLinecap="round"/>
    <path d="M36 39L34 43H38M33 47H39" stroke="#a05c3e" strokeWidth="1.5" fill="none"/>
    {beard && <path d={hero===3||hero===0?'M21 42L31 48L36 46L41 48L51 42L46 54L36 68L27 56Z':'M22 44L31 48L36 46L41 48L50 44L44 54L36 59L28 54Z'} fill={hero===2?'#763c2f':'#20202a'}/>}
    {official ? <>
      <path d={hero===1?'M19 28L21 15L31 14L31 6H41L42 14L51 15L53 28Z':'M20 27L17 10L31 10L33 4H40L42 10H55L52 27Z'} fill="#192334" stroke="#9e764d" strokeWidth="1.5"/>
      <path d="M18 24H54M22 18H50" stroke="#d6a35c" strokeWidth="2"/>
      <path d="M36 13L42 20L36 27L30 20Z" fill="#f2c575"/><circle cx="36" cy="20" r="2.5" fill={robe}/>
    </> : hero===6 ? <>
      <circle cx="17" cy="22" r="9" fill="#182330"/><circle cx="55" cy="22" r="9" fill="#182330"/>
      <path d="M17 37Q14 9 36 10Q56 11 55 40L43 23Q37 31 17 37Z" fill="#1c2530"/>
      <path d="M11 27L17 19L24 27L17 31ZM49 27L55 19L62 27L55 31Z" fill="#eac46f"/>
    </> : hero===7 ? <>
      <path d="M15 31Q18 8 36 10Q54 8 57 31L36 26Z" fill="#8693a6" stroke="#27354a" strokeWidth="2"/>
      <path d="M30 24L33 9L40 9L42 24L36 33Z" fill="#f2cb7e"/>
      <path d="M34 10L30 2L49 1L55 7L40 6L39 10Z" fill="#bf5340"/>
    </> : <>
      <path d="M16 30L19 17L38 6L54 13L56 26L36 23Z" fill={hero===2?'#d96344':'#e0ded4'}/>
      <path d="M17 27L46 14L34 23L55 19L54 27L36 25Z" fill={robe}/>
      <path d="M49 14L62 6L58 21L53 25Z" fill="#f5cf78"/>
    </>}
    <path d="M14 62L20 60L24 67L19 71ZM58 62L52 60L48 67L53 71Z" fill="#dbb06b"/>
  </svg>
}

export function Town({ index }: { index: number }) {
  return <svg viewBox="0 0 300 75" className="sg-town" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <circle cx={[202,108,235][index]} cy="31" r="21" fill="#ffdf9c" />
    <path d="M0 37L20 19L31 21L57 3L83 30L92 26L127 42L182 21L209 45L243 10L261 3L300 33V75H0Z" fill="#263847" opacity=".38"/>
    <path d="M0 40L40 28L51 34L68 22L114 51L170 33L201 45L243 25L300 48V75H0Z" fill="#1e2d3d" opacity=".54"/>
    <path d="M0 49L70 58L135 44L228 42L300 52V75H0Z" fill="#273345"/>
    <g fill="#111d2c">
      {[40,80,150,220,260].map((x, i) => <g key={x} transform={'translate('+x+' 66) scale('+(i === 2 ? 1.15 : i === index ? .73 : .55)+')'}>
        <path d="M-19 0V-26L0 -33L19 -26V0ZM-33 -31L-21 -30L0 -41L21 -30L33 -31L25 -25H-25Z"/>
        <path d="M-15 -30V-43L0 -48L15 -43V-30ZM-24 -44L-16 -43L0 -53L16 -43L24 -44L20 -39H-20Z"/>
        <path d="M-10 -34H-6M-2 -34H2M6 -34H10M-13 -19H-7M-3 -19H3M7 -19H13" stroke="#efbe71" strokeWidth="2.75"/>
        <path d="M0 -51V-56" stroke="#121929" strokeWidth="2"/>
      </g>)}
      <rect x="0" y="59" width="300" height="16"/>
      <path d="M0 58H300" stroke="#111d2c" strokeWidth="7" strokeDasharray="6 4"/>
    </g>
    <path d="M140 70V61Q150 45 160 61V70Z" fill="#f3b264"/>
    <path d="M0 67Q88 70 160 65T300 65V75H0Z" fill="#111d2c"/>
    <path d="M23 16L30 19L37 15M41 11L45 13L50 10" fill="none" stroke="#263847" strokeWidth="1.7"/>
  </svg>
}

const icons: Record<Tactic,string> = {
  recruit: 'M16 6L24 2L32 6V14L24 18L16 14ZM4 40L8 26L17 21L24 32L31 21L40 26L44 40ZM24 32V43M8 10V20M3 15H13',
  rally: 'M8 44V5L25 3L40 9L35 17L41 24L26 20L8 23M3 44H17M24 8V16M19 12H29M28 36L34 42L44 30',
  scout: 'M2 24Q24 0 46 24Q24 48 2 24ZM31 24A7 7 0 1 1 17 24A7 7 0 1 1 31 24ZM24 7V2M9 12L5 7M39 12L43 7',
  network: 'M4 31L12 40H36L44 31ZM23 30V4L37 25H23M19 9L5 25H19ZM4 45Q9 42 14 45T24 45T34 45T44 45',
  rumor: 'M9 5L28 10L26 22L12 36L5 21ZM14 15L19 18M36 8L44 17L42 33L30 43L22 33M31 28L38 24M24 3L32 13L20 27L28 44',
  reverse: 'M16 3L3 16L16 29M4 16H33L42 24M32 20L45 33L32 46M44 33H15L6 25',
}
export function Emblem({ card }: { card: Tactic }) {
  return <svg viewBox="0 0 48 48" width="35" height="35" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={icons[card]}/></svg>
}
