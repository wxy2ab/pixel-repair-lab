import { useRef, useState, type PointerEvent } from 'react'
import { MIRACLE_WORDS } from './words'
import { Icon } from './icons'
import type { Desk } from './panels'
import type { Wish } from './core'
const STARS = [[20,55],[65,23],[118,42],[151,18],[202,33]] as const
function Star({ x, y, r = 1 }: { x: number; y: number; r?: number }) {
  return <path fill="#ffeab6" transform={'translate('+x+' '+y+') scale('+r+')'} d="M0-8Q1-1 7 0Q1 1 0 8Q-1 1-7 0Q-1-1 0-8" />
}
function Stars({ count = STARS.length }: { count?: number }) {
  return <>
    {Array.from({ length: 22 }, (_, i) => <circle key={i} cx={i*93%213+5} cy={i*17%59+7} r=".8" fill="#b6d9e6" />)}
    <polyline points={STARS.join(' ')} fill="none" stroke="#aecad7" strokeDasharray="2,4" />
    {count > 1 && <polyline points={STARS.slice(0, count).join(' ')} fill="none" stroke="#fedd95" strokeWidth="2.2" />}
    {STARS.map(([x,y], i) => <g key={x}>
      {i === count && <circle cx={x} cy={y} r="13" fill="#fee6a022" stroke="#fff5c1" />}
      <Star x={x} y={y} r={i>count ? .6 : 1} />
    </g>)}
  </>
}
export function SkyMap() {
  return <svg viewBox="0 0 222 72" width="100%" aria-hidden="true">
    <rect width="222" height="72" rx="13" fill="#29456a" /><Stars />
  </svg>
}

function Cloud({ x, rain = false }: { x: number; rain?: boolean }) {
  return <g transform={'translate(' + x + ' 0)'}>
    <path fill={rain ? '#679fc4' : '#f7faf1'} d="M-20 32a9 9 0 0 1 0-18q13-21 27-4q12-4 14 6a8 8 0 0 1 0 16Z" />
    {rain && [-15,-5,5,15].map(i => <path key={i} stroke="#447ea6" strokeWidth="2.4" strokeLinecap="round" d={'M' + i + ' 37l-2 6'}/>)}
  </g>
}

/** Local previews only. Release a complete gesture to make the same request as the ordinary button.
 * Pointer cancellation, an unfinished stroke, or an already granted wish cannot spend any glow. */
export function WishStroke({ desk, w }: { desk: Desk; w: Wish }) {
  const [value, setValue] = useState(0), held = useRef(-1), line = useRef(0)
  const { g, locale } = desk, zh = locale === 'zh', map = w.dream === 'starmap', seeds = w.story === 'sunring'
  if (!g.corners || (!seeds && !map && w.story !== 'bench')) return null
  const kind = w.needs[0], match = map && w.part === 2, lamp = kind === 'lamp', reverse = seeds && w.part === 2
  const prompt = map ? [
    zh ? '向右吹开云，露出星星' : 'Sweep right to clear the sky',
    zh ? '调到星星和纸都看得清，再松手' : 'Release when you see stars and paper',
    zh ? '从左侧亮圈出发，沿虚线连星' : 'Trace the dotted line from the left',
  ] : seeds ? [
    zh ? '向右牵着雨云，浇透七个小坑' : 'Draw the rain cloud across all seven seeds',
    zh ? '向右拨开云，让小苗一起向阳' : 'Push the clouds right for the seedlings',
    zh ? '向左送一阵风，把花香送过河' : 'Carry the scent left across the river',
  ] : [
    zh ? '向右牵起一根金线' : 'Draw a golden thread to the right',
    zh ? '调亮河灯，看清两个半橘子' : 'Light the riverbank to see both halves',
    zh ? '向右划过椅背，刻下一颗心' : 'Carve a heart by sweeping to the right',
  ]
  const right = lamp ? value > .32 && value < .72 : match ? value === STARS.length : value > .91
  const hint = prompt[w.part]
  const reset = () => { held.current = -1; line.current = 0; setValue(0) }
  const move = (e: PointerEvent<SVGSVGElement>, start = false) => {
    if (held.current !== e.pointerId) return false
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) * 222 / rect.width, y = (e.clientY - rect.top) * 72 / rect.height
    if (match) {
      const next = STARS[line.current]
      if (next && Math.hypot(next[0] - x, next[1] - y) < 21) setValue(++line.current)
      return line.current === STARS.length
    }
    const fraction = Math.min(1, Math.max(0, ((reverse ? 222 - x : x) - 20) / 182))
    if (start && !lamp && fraction > .27) { reset(); return false }
    setValue(fraction)
    return lamp ? fraction > .32 && fraction < .72 : fraction > .91
  }
  const finish = (e: PointerEvent<SVGSVGElement>) => {
    if (held.current !== e.pointerId) return
    const r = e.currentTarget.getBoundingClientRect()
    const success = e.clientY >= r.top && e.clientY <= r.bottom && move(e)
    reset()
    if (success && g.wishes.includes(w) && w.open && !w.got.includes(kind)) {
      desk.cast(kind, target(w))
      if (!g.wishes.includes(w)) desk.focusCorner?.(w)
    }
  }
  const progress = value * 182, night = map || lamp
  return <>
    <div className="fg-row">
      <button type="button" className="fg-soft" onClick={() => desk.focusCorner?.(w)}><Icon name="watch" size={17} />{zh ? '凑近看' : 'Look closer'}</button>
      <small>{zh ? '也可直接点' : 'Or tap'} {MIRACLE_WORDS[kind].name[locale]}</small>
    </div>
    <p className="fg-quiet">{value > 0 ? right ? zh ? '松手送出，移出画面取消' : 'Release to send, move outside to cancel' : zh ? '继续划动，松手取消' : 'Keep moving or release to cancel' : hint}</p>
    <svg style={{ touchAction: 'none', borderRadius: 13, cursor: 'pointer', background: night ? '#29456a' : '#bfe2e3', width: '100%', display: 'block' }}
      data-stroke={kind} viewBox="0 0 222 72" aria-label={hint} role="img"
      onPointerDown={e => {
        if (e.button || held.current !== -1) return
        e.currentTarget.setPointerCapture(e.pointerId)
        held.current = e.pointerId
        move(e, true)
      }} onPointerMove={e => move(e)} onPointerUp={finish} onPointerCancel={reset} onLostPointerCapture={reset}>
      {map && <g opacity={lamp ? 1 - value ** 2 : 1}><Stars count={match ? value : 0} /></g>}
      {map && w.part === 0 && [26,72,117,164].map(x => <Cloud key={x} x={x+progress*1.28} />)}
      {lamp && <>
        <rect width="222" height="72" fill="#fff2a4" opacity={value ** 3} />
        <circle cx="111" cy="30" r={10 + value*44} fill="#ffdb83" opacity={value*.55} />
        {map ? <g transform="translate(85 18) rotate(-6)" opacity={Math.min(1,value*2.5)}>
          <rect width="48" height="30" fill="#fff4c9" rx="3" />
          <path stroke="#9b8065" strokeDasharray="2 2" fill="none" d="M6 25L12 12 24 17 33 8 41 12" />
        </g> : [92,130].map(x => <g transform={'translate('+x+' 28)'} key={x} opacity={value*2}>
          <path d="M-15-3a15 15 0 0 0 30 0Z" fill="#f89630" stroke="#ffde85" strokeWidth="2" />
          <path d="M0-3l-9 9m9-9v13m0-13l9 9" stroke="#ffde85"/>
        </g>)}
      </>}
      {seeds && <>
        {reverse && <path fill="#599cbc" d="M0 0H74C110 19 41 51 88 72H0Z"/>}
        <circle cx="114" cy="17" r="12" fill="#ffe57d" />
        {Array.from({ length: 7 }, (_, i) => {
          const x = reverse ? 119+14*i : 24+29*i, lit = x<=progress+24
          return <g key={i} transform={'translate('+x+' 49)'}>
            <ellipse rx="10" ry="3.5" fill={lit || w.part ? '#865f49' : '#ba9568'}/>
            {w.part > 0 && <g transform={'rotate('+(reverse || lit ? (3-i)*7 : (i%2 ? -44 : 42))+')'}>
              <path d="M0 0V-15" stroke="#487951" strokeWidth="2"/>
              <path d="M0-7Q-10-6-8-14Q0-13 0-7Q9-8 8-15Q1-15 0-7" fill="#638c47"/>
              {reverse && <circle cy="-16" r="5.5" fill="#a66534" stroke="#ffd54b" strokeWidth="3" />}
            </g>}
          </g>
        })}
        {w.part === 0 && <Cloud x={20+progress} rain />}
        {w.part === 1 && [74,122,166].map(x => <Cloud key={x} x={x+progress} />)}
        {reverse && [0,1,2,3].map(i => <Star key={i} x={190+i*7-progress} y={22+Math.sin(value*9+i)*10} r={.6} />)}
      </>}
      {w.story === 'bench' && !lamp && <>
        <rect x="20" y="14" width="182" height="32" rx="8" fill="#a36d47" />
        <path d="M20 30Q110 53 202 30" fill="none" stroke="#ffe77e" strokeWidth="3" pathLength="1" strokeDasharray={value+' 1'} />
        {[23,199].map(x => <circle key={x} cx={x} cy="30" r="5" fill="#ffe794"/>)}
        {w.part === 2 && <path d="M111 24C92 10 91 30 111 40C131 30 130 10 111 24" fill="#ff9275" opacity={value} />}
      </>}
      {!match && <>
        <path d="M20 61H202" stroke={night ? '#8b9fb5' : '#8ab7be'} strokeWidth="3" strokeLinecap="round" />
        {lamp && <path d="M78 61H151" stroke="#ffdf88" strokeWidth="4" />}
        <circle cx={reverse ? 202-progress : 20+progress} cy="61" r="7" fill={right ? '#ffe173' : '#fffbed'} stroke="#5c856d" strokeWidth="1.5"/>
      </>}
    </svg>
  </>
}

/** Use the wish's own location even when the partner arrives first. */
export function target(w: Wish) {
  const kind = w.needs[0], at = { x: w.x, z: w.z }
  if (kind === 'thread' || kind === 'spark') return { ...at, who: w.who, other: w.other || undefined }
  if (kind === 'breeze' && w.story === 'sunring') return { ...at, x2: -10.5, z2: 10.4 }
  return at
}
