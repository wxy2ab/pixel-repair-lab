import type { StemMode } from '../shared/workshops/types'

// Tiny illustrations for the six experiments. Each sits on the same 96 × 64 grid.
export function StemIllustration({ mode }: { mode: StemMode }) {
  return <svg viewBox="0 0 96 64" className="stem-illustration" aria-hidden="true" fill="none">
    <rect width="96" height="64" rx="7" fill="#0d2033" />
    {mode === 'bridge' && <>
      <path d="M0 48h96v10H0z" fill="#1e546e" />
      <path d="M8 57h23m15-5h19m9 5h16" stroke="#4c9db9" strokeWidth="3" />
      <path d="M11 59V39h10v20m54 0V39h10v20" fill="#7f96a4" />
      <path d="M15 38 32 14h32l17 24M32 14l16 24 16-24M32 14v24m32-24v24" stroke="#f1a86b" strokeWidth="3" />
      <path d="M4 40h88" stroke="#ffdf93" strokeWidth="5" />
      <rect x="38" y="27" width="13" height="8" fill="#7ee8c8" />
      <path d="M51 30h5v5h-5z" fill="#acd1e7" /><path d="M40 36h4m7 0h4" stroke="#122539" strokeWidth="4" />
    </>}
    {mode === 'orbit' && <>
      <g transform="rotate(-24 48 32)">
        <ellipse cx="48" cy="32" rx="42" ry="19" stroke="#659ac5" strokeWidth="1.5" strokeDasharray="4 3" />
        <circle cx="43" cy="32" r="14" fill="#5aa5d0" />
        <path d="M34 22h12v6h-5v7H31v-9zm12 13h10v5h-4v3h-6z" fill="#85d8be" />
        <path d="M63 21h26" stroke="#8fbafa" strokeWidth="7" />
        <rect x="72" y="15" width="8" height="12" fill="#ffcf72" />
      </g>
      <path d="M11 15h6m-3-3v6m57 30h6m-3-3v6" stroke="#e4f2ff" strokeWidth="2" />
    </>}
    {mode === 'glider' && <>
      <path d="M1 47 19 29l19 19L52 37l21 19 22-21v24H1z" fill="#2f6377" />
      <path d="M1 51 19 40l23 16 22-10 31 11v5H1z" fill="#397b71" />
      <path d="m24 25 31-4L76 7h9L71 21h14l-4 5-21 1-22 15h-8l10-15H24Z" fill="#d3e9f2" />
      <path d="m29 25 50-2" stroke="#ffb463" strokeWidth="3" />
      <path d="M16 28V11l-5 5m5-5 5 5m53 31V33l-5 5m5-5 5 5" stroke="#89ecc9" strokeWidth="2.5" />
    </>}
    {mode === 'ecology' && <g shapeRendering="crispEdges">
      <path d="M6 48h84v8H6z" fill="#76c7a0" />
      <path d="M12 49V27h6v22m53 0V19h6v30" fill="#bb9070" />
      <path d="M3 37 15 13l12 24zm55 0L74 5l16 32z" fill="#379480" />
      <path d="M8 27 15 13l6 14zm58-6 8-16 8 16z" fill="#d3eff2" />
      <path d="M29 47V30h20V19h13v9h-6v19h-5v-8H34v8zm0-15-6-6h6z" fill="#efa669" />
      <path d="M51 19V9m0 6h-6V9m13 10V9m0 6h5V9" stroke="#ffdd90" strokeWidth="2" />
      <rect x="57" y="21" width="3" height="3" fill="#152138" />
    </g>}
    {mode === 'reaction' && <>
      <path d="m20 40 27-19 28 19" stroke="#b0cfdb" strokeWidth="6" />
      <circle cx="47" cy="22" r="14" fill="#e4766a" />
      <circle cx="20" cy="42" r="10" fill="#99d5fb" />
      <circle cx="75" cy="42" r="10" fill="#99d5fb" />
      <g fill="#142d3e" fontSize="12" fontWeight="800" textAnchor="middle">
        <text x="47" y="26">O</text><text x="20" y="46">H</text><text x="75" y="46">H</text>
      </g>
    </>}
    {mode === 'harmony' && <>
      <path d="M9 38h78v19H9z" fill="#d0e5f3" />
      {[18,28,38,48,58,68,78].map(x => <path key={x} d={'M' + x + ' 38v19'} stroke="#1b3148" strokeWidth="2" />)}
      {[18,28,48,58,68].map(x => <rect key={x} x={x-3} y="38" width="6" height="12" fill="#102033" />)}
      <path d="M30 29V13l30-5v16" stroke="#f3c982" strokeWidth="4" />
      <ellipse cx="25" cy="29" rx="7" ry="5" fill="#f3c982" />
      <ellipse cx="55" cy="24" rx="7" ry="5" fill="#f3c982" />
      <path d="M74 20v9m6-15v15m6-10v10" stroke="#79e4ce" strokeWidth="3" />
    </>}
  </svg>
}
