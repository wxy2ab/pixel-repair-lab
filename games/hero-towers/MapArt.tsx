// Small silhouettes for the painted atlas. Keep the skyline open so the land shows between the towers.
const ink = '#251c30'
const roofs = ['#2363a6','#14806d','#43629b','#c16422','#294ead','#297873','#3c8dbe','#b4472b','#2a546e','#763fc1',
  '#bb3b20','#ad412c','#148357','#7945a4','#be3c26','#265899','#2a8b7a','#aa2e1c','#733790','#a22653']

function Turret({ roof, spire }: {roof:string; spire:boolean}) {
  return <>
    <path fill="#f1d39b" d="M7 38h12v18H6Z"/>
    <path fill="#987467" stroke="none" d="M14 39h5v16h-6Z"/>
    {spire ? <>
      <path fill={roof} d="m3 39 10-19 10 19Z"/>
      <path fill="#fff8ce" opacity=".7" stroke="none" d="m7 37 6-14-2 13Z"/>
      <path stroke="#ffcd63" d="M6 39h14"/>
    </> : <path fill="#ffdda3" d="M4 32h5v4h3v-4h4v4h3v-4h4v7l-4 3H7l-3-3Z"/>}
    <path strokeWidth="3" d="M12 45v4"/>
    <path d="M5 56h15" strokeWidth="3"/>
  </>
}

export function Castle({ chapter = 0, done }: {chapter?: number; done?:boolean}) {
  const roof = roofs[chapter]
  const spire = ![2,5,8,10,15,17].includes(chapter)
  return <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
    <ellipse fill="#25172b99" stroke="none" cx="32" cy="56" rx="31" ry="6"/>
    <path d="M31 22V4" strokeWidth="3.4"/>
    <path fill={done ? '#00be75' : roof} d="M31 4c10-6 12 6 25 1l-5 6 4 5c-11 5-14-6-24-1Z"/>
    <path stroke="#ffdb79" strokeWidth="1.8" d="M31 5c9-4 13 7 23 1"/>
    {done && <path d="m37 9 3 3 6-5" stroke="white" strokeWidth="2.5"/>}
    <path fill="#ffedbb" d="M21 27h22v23H21Z"/>
    <path fill="#aa8879" stroke="none" d="M34 28h8v13h-8Z"/>
    {spire ? <path fill={roof} d="M16 29 31 14l17 15Z"/> :
      <path fill="#ffd995" d="M18 18h6v5h5v-5h6v5h5v-5h6v8l-4 4H22l-4-4Z"/>}
    <path d="M26 33v4m11-4v4" strokeWidth="3"/>
    <path fill="#e4be84" d="M13 40h38v17H13z"/>
    <path fill="#f9eec8" d="M16 38h7v4h5v-4h8v4h5v-4h7v8H16Z"/>
    <path fill={ink} stroke="#be8350" d="M26 58v-6q6-10 12 0v6Z"/>
    <Turret roof={roof} spire={spire}/>
    <g transform="translate(64 0) scale(-1 1)"><Turret roof={roof} spire={spire}/></g>
  </svg>
}

export function Rider() {
  return <svg viewBox="0 0 80 80" aria-hidden="true" stroke={ink} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx="39" cy="73" rx="33" ry="5" fill="#301d22a6" stroke="#ffdc80"/>
    {/* Plume, pennon and lance */}
    <path fill="#d72d20" d="M38 23C25 12 22 25 4 20l9 6-11 9c20 4 26-4 36-4Z"/>
    <path fill="#f03c1f" d="M39 9C34-2 19 5 18 16q9-8 15 0Z"/>
    <path d="M40 37 67 9" strokeWidth="5"/>
    <path d="M40 37 67 9" stroke="#ffbe4c" strokeWidth="2"/>
    <path fill="#fffada" d="m60 11 15-9-9 15Z"/>
    {/* Far legs and tail */}
    <path fill="#8c9cba" d="m27 47 13 8-8 7 11 8-5 4-16-11Zm19 0 13 2 11 16-6 3-9-11-9 1Z"/>
    <path fill="#42334b" d="M23 42C11 32 15 48 2 53q9 3 15-4l-3 7q9-4 9-14Z"/>
    {/* White charger */}
    <path fill="#fff4d5" d="M25 39q11-1 17 2l10-15 8-2 2-8 5 8 9 12-4 7-12-5-2 8 12-1 6 11-5 4-6-8-12 5q-7 6-20-1l-11 9-9 8-6-4 13-13q-6-13 5-17Z"/>
    <path fill="#9aacc5" stroke="none" d="m29 55 11-4 9 1 9-16-2 11-6 9-8 2Z"/>
    <path fill="#302644" d="M41 37q3-12 15-15l5 2-8 4-3 9-6 3Z"/>
    <path fill="#51252a" d="m8 67 7 4-4 4-6-4Zm61-10 5-4 3 5-5 3Z"/>
    <path d="m65 31 1 1m1 8 6-7M45 30q7 14 19 10" fill="none"/>
    <path fill="#ba271c" stroke="#753117" d="m23 39 18 1 3 10-17 3Z"/>
    <path fill="#335d98" d="m30 37 15-1-7 15 6 3-2 4-11-2 2-11-4-1Z"/>
    {/* Armoured rider */}
    <path fill="#4885ce" d="m31 22 10 1 4 10 6-5 4 4-9 8-14-1Z"/>
    <path fill="#dbe7f7" d="M29 17q1-10 12-7l6 6-3 9-12-2Z"/>
    <path fill="#efab35" d="M30 17h17l-2 5-11-1Z"/>
    <path fill="#d73224" stroke="#ffcf57" strokeWidth="2.8" d="M20 27q9-6 18 0l-1 12-7 6-8-6Z"/>
    <path d="M29 29v10m-5-6h10" stroke="#fff6c4" strokeWidth="3.5"/>
  </svg>
}

export function Order({ trial }: { trial: boolean }) {
  return <svg viewBox="0 0 56 56" aria-hidden="true" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
    <path fill="#ffce65" d="M4 12 28 3l24 9-3 24q-3 8-21 17Q10 44 7 36Z"/>
    <path fill={trial ? '#962030' : '#006a75'} d="M9 15 28 8l19 7-3 19q-4 7-16 13Q16 41 12 34Z"/>
    {trial ? [0,1].map(side => <g key={side} transform={side ? 'translate(56 0) scale(-1 1)' : undefined}>
      <path fill="#ffc151" d="m7 45 13-14 5 5-13 13-5-1Z"/>
      <path fill="#edfaff" d="m17 32 23-25 13-4-3 13-25 23Z"/>
      <path fill="#82b4d4" stroke="none" d="M51 6 21 35l4 2 24-22Z"/>
      <path fill="#ffcb4b" d="m11 28 5-4 16 16-4 5-6-8Z"/>
    </g>) : <g transform="rotate(-16 28 28)">
      <path fill="#ffedb4" d="M13 13h30v25H13Z"/>
      <path fill="#f9be63" d="M10 12q0-3 3-3h29q4 0 3 7H11ZM10 35h34q1 6-3 6H12q-3-1-2-6Z"/>
      <path d="M18 22h18m-18 6h9" stroke="#955129"/>
      <path fill="#db2b26" d="m34 36-2 10 6-4 5 3-3-10Z"/>
      <circle fill="#c52919" cx="37" cy="32" r="6" stroke="#ffbc47"/>
    </g>}
  </svg>
}
