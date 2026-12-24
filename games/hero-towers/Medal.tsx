import { useId } from 'react'
import type { Group } from '../../src/web/minigames/hero-towers/achievements'
import { GameIcon } from '../../src/web/minigames/hero-towers/icons'

export function Trophy() {
  const metal = useId()
  const gold = 'url(#' + metal + ')'
  return <svg className="hall-trophy" width="1em" height="1em" aria-hidden="true" viewBox="0 0 72 72"
    stroke="#542812" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id={metal}>
        <stop stopColor="#d17418"/><stop offset=".22" stopColor="#ffda60"/><stop offset=".35" stopColor="#fff5bd"/>
        <stop offset=".6" stopColor="#ffbe30"/><stop offset=".85" stopColor="#c36616"/><stop offset="1" stopColor="#ffdf72"/>
      </linearGradient>
    </defs>
    {[false,true].map(right => <g key={String(right)} transform={right ? 'translate(72 0) scale(-1 1)' : undefined}>
      <path fill={gold} fillRule="evenodd" d="M23 14C10 7-1 14 6 29q5 11 21 13l1-6C9 34 3 11 22 23Z"/>
      <path fill="none" stroke="#fff2a9" strokeWidth="1.7" d="M19 15Q2 11 7 25"/>
    </g>)}
    <path fill="#522d24" d="M20 57h32l5 10H15Z"/>
    <path fill={gold} d="M31 39h10c0 11 1 12 10 15l2 4H19l2-4c9-3 10-4 10-15Z"/>
    <path fill={gold} d="M16 10h40C54 29 52 37 39 44h-6C20 37 18 29 16 10Z"/>
    <path fill="#bf6013" stroke="none" d="M18 13h36l-1 6q-16-3-34 1Z"/>
    <path fill="#ffce41" d="M14 7h44v8H14Zm14 35h16v5H28ZM14 64h44v4H14Z"/>
    <path fill="none" stroke="#fffcc9" d="M16 9h38M21 20q1 9 5 13m3 10h11M16 65h37"/>
    <path fill="#ba271c" stroke="#7e3416" d="m36 17 4 7 8 1-6 5 1 8-7-4-7 4 1-8-6-5 8-1Z"/>
    <path fill="#ff8460" stroke="none" d="m36 19 3 6-3 3-8-2 5-1Z"/>
    <path fill="#fffede" stroke="#ffc446" strokeWidth="1" d="m59 2 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM12 32l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
  </svg>
}

// Enamel colours remain visible on locked medals. The rim changes from iron to gold when earned.
const enamel = {
  hunt:'#923328', combat:'#be5d1b', craft:'#18659f', heroes:'#763b91',
  campaign:'#287548', endless:'#3148a1', secrets:'#136f6f', all:'#61432c',
}
type Crest = Group | 'all'
const crests = {
  all: <>
    <path fill="#ffca44" d="M10 16l11 9 7-14 7 14 11-9-5 23H15Z"/>
    <path fill="#fff3b9" d="M14 36h28v5H14Z"/>
    <path fill="#f04c23" d="m28 23 4 6-4 5-4-5Z"/>
  </>,
  hunt: <>
    <path fill="#faca67" d="M20 27Q6 28 10 11q1 8 13 9Zm16 0q14 1 10-16-1 8-13 9Z"/>
    <path fill="#ffefc3" d="M23 42v-5l-6-3v-6q-4-16 11-16t11 16v6l-6 3v5Z"/>
    <path fill="#592122" d="m20 23 6 3-1 4-5-1Zm16 0-6 3 1 4 5-1Zm-8 8-2 3h4Z"/>
    <path d="M28 38v4"/>
  </>,
  combat: [false,true].map(right => <g key={String(right)} transform={right ? 'translate(56 0) scale(-1 1)' : undefined}>
    <path fill="#ffb542" d="m10 42 10-12 5 5-11 11Z"/>
    <path fill="#f6fdff" d="m18 31 18-19 10-2-2 10-19 18Z"/>
    <path fill="#87b7df" stroke="none" d="m44 12-22 22 3 2 18-17Z"/>
    <path fill="#ffce62" d="m13 28 3-3 15 15-3 3Z"/>
  </g>),
  craft: <>
    <path fill="#f8e0b1" d="M14 11h6v6h5v-6h6v6h5v-6h6v10l-5 5 3 15H16l3-15-5-5Z"/>
    <path fill="#35557c" d="M24 41v-9q4-6 8 0v9Z"/>
    <path fill="#e49630" d="M18 23h20v4H18Zm-4 17h28v3H14Z"/>
  </>,
  heroes: <>
    <path fill="#ef5342" d="M24 21Q20 11 13 17q7-17 20 0Z"/>
    <path fill="#e0efff" d="M15 39q5-5 3-14-2-10 11-10 11 0 11 12l-16 2v13Z"/>
    <path fill="#ffce63" d="M24 29l19-6v13l-16 6Zm3-11 6-1-3 10-5 2Z"/>
    <path d="m30 31 1 6m3-7 1 5m3-6 1 5"/>
  </>,
  campaign: <>
    <path fill="#fff0b4" d="M11 19l11-4 12 4 10-4v23l-10 4-12-4-11 4Z"/>
    <path fill="none" stroke="#996038" d="M22 16v21m12-17v21M14 32l4-4 5 2"/>
    <path fill="#ef4125" d="M27 34V10l16 4-16 6Z"/>
  </>,
  endless: <>
    <path fill="none" strokeWidth="10" d="M28 28c-20-31-26 31 0 0 20-31 26 31 0 0"/>
    <path fill="none" stroke="#ffed92" strokeWidth="6" d="M28 28c-20-31-26 31 0 0 20-31 26 31 0 0"/>
    <path fill="#fffacd" d="m39 6 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>
  </>,
  secrets: <>
    <path fill="#8fdb76" d="M18 26Q5 23 14 10q2 6 11 9Zm8 12q8 9 18-2-8 1-11-6Z"/>
    <path fill="#ffcf4b" fillRule="evenodd" d="M26 21a10 10 0 1 1 9 9l-5-1-15 15-5-5 3-3 4 3 2-2-4-4 3-3 4 4 5-6Zm6-1a4 4 0 1 0 8 0 4 4 0 1 0-8 0Z"/>
  </>,
} satisfies Record<Crest, React.ReactNode>

// Equipment and spells carry the same insignia here as in a battle.
const emblems: Record<string,string> = {
  flying:'dragon', armor:'ironGuard', healer:'blessing', spiders:'snare', spirits:'necro', riders:'cavalry',
  summoners:'reinforce', kinds:'paw', mini:'flag', great:'axe', final:'roar', bossKinds:'rally', phoenix:'fire',
  dragonKing:'dragon', waveKills:'wave', critical:'follow', chain:'chainLightning', early:'fast', rush:'rally',
  flawless:'barracks', lastLife:'heart', noDeath:'halo', comeback:'blessing', bareHands:'sword',
  upgrades:'plus', specs:'gear', training:'star', repairs:'repair', walls:'barricade', wallKinds:'fortress',
  castle:'castle', siege:'cannon', launch:'balloon', rats:'ratnest', gathered:'coin', unjam:'ice', wood:'axe',
  casts:'wand', spellbook:'mage', whirlwind:'whirlwind', arrowRain:'arrowRain', timeWarp:'timeWarp',
  overclock:'overclock', angels:'angels', wildCall:'wildCall', dragon:'dragon', duelist:'sword', victors:'flag',
  stars:'star', hardWins:'archwall', expertWins:'fortress', sides:'reinforce', trials:'sword',
  endlessGreat:'skull', endlessExpert:'fortress', biomes:'quake', crystal:'elemental', stone:'rubble',
  inspect:'eagleEye', alchemy:'firestorm', skyDuel:'dragon', harvestSet:'elves', fortress:'fortress',
}

export function Medal({ group, earned, metric, rank }: {group: Crest; earned?: boolean; metric?: string; rank?: number}) {
  const icon = metric && emblems[metric]
  return <svg aria-hidden="true" className="hall-medal" viewBox="0 0 56 62" strokeLinejoin="round" strokeWidth="1.8" stroke="#332022">
    <path fill={enamel[group]} d="M14 33h28l4 27-9-6-6 6-3-17-3 17-6-6-9 6Z"/>
    <path fill={earned ? '#e6a42a' : '#728096'} d="m28 1 9 5 11 2 2 10 5 10-5 10-2 9-11 2-9 5-9-5-11-2-2-9-5-10 5-10L8 8l11-2Z"/>
    <circle cx="28" cy="27" r="22" fill={enamel[group]} stroke={earned ? '#fff1a2' : '#bbc6cc'} strokeWidth="3"/>
    <path d="M8 24q9-26 36-10L12 37Z" fill="#fff" opacity=".13" stroke="none"/>
    {icon ? <g color="#fff1c3" transform="translate(12 11)"><GameIcon name={icon} size={32}/></g> : crests[group]}
    {rank && <g>
      <path fill="#162137" stroke={earned ? '#ffcf55' : '#a8bed2'} strokeWidth="1.2" d="M10 42h36l-4 6 4 6H10l4-6Z"/>
      <text x="28" y="52" textAnchor="middle" fill="#ffedba" stroke="none" fontFamily="Georgia,serif" fontWeight="bold"
        fontSize="12">{['I','II','III','IV','V'][rank-1] ?? rank}</text>
    </g>}
  </svg>
}
