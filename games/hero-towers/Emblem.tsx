// Small gilded menu emblems share the shield and star from Aileen's armour.
export function Emblem({ kind }: { kind: 'story' | 'endless' | 'saves' }) {
  const gold = 'url(#metal-' + kind + ')'
  return <svg className="emblem" aria-hidden="true" viewBox="0 0 48 48" stroke="#58270d" strokeLinejoin="round" strokeWidth="1.4">
    <defs>
      <linearGradient id={'metal-' + kind} x2="0" y2="1">
        <stop stopColor="#fffde5"/><stop offset=".45" stopColor="#ffdb6d"/><stop offset="1" stopColor="#df8123"/>
      </linearGradient>
    </defs>
    {kind === 'story' ? <>
      <path fill="#83331d" stroke="#f59b37" d="M3 11q10-4 21 2 9-6 21-2v27q-11-3-21 2-9-5-21-2Z"/>
      <path fill={gold} d="M6 7q11-2 18 4 9-6 18-4v27q-11-2-18 4-8-6-18-4Z"/>
      <path fill="none" stroke="#ae6321" d="M24 11v26M10 15q5-1 10 2M10 20q5-1 10 2M10 25q5-1 10 2M28 17q6-3 10-2M28 22q6-3 10-2M28 27q6-3 10-2"/>
      <path fill="#db3920" d="M30 9q3-2 6-2v14l-3-2-3 4Z"/>
    </> : kind === 'endless' ? <>
      {[false,true].map(mirror => <g key={String(mirror)} transform={mirror ? 'translate(48 0) scale(-1 1)' : undefined}>
        <path fill="#8f4725" stroke="#ffd171" d="m5 39 11-11 4 4L9 43Z"/>
        <path fill="#e4f5ff" d="M14 29 35 6l9-2-2 9-23 21Z"/>
        <path fill="#80a7dc" stroke="none" d="M44 4 16 32l3 1 22-20Z"/>
        <path fill={gold} d="m9 24 4-3 14 14-3 4-6-7ZM5 37l6 6-5 2-3-3Z"/>
      </g>)}
      <path fill={gold} d="m24 14 4 7 7 3-7 3-4 7-4-7-7-3 7-3Z"/>
    </> : <>
      <path fill="#9d4227" stroke="#ffcf67" d="M4 16 9 8h30l5 8v22q0 2-3 2H7q-3 0-3-2Z"/>
      <path fill={gold} d="M3 16 9 8h30l6 8v4H3Zm1 19h40v5H4Zm6-18h5v21h-5Zm23 0h5v21h-5Z"/>
      <path fill="none" stroke="#58270d" strokeWidth="2.6" d="M4 23h40"/>
      <path fill={gold} d="M18 19h12v11l-6 4-6-4Z"/>
      <path d="M23 25a2 2 0 1 1 2 0v3h-2Z" fill="#58270d"/>
    </>}
  </svg>
}
