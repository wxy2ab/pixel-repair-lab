// A ship that passes so close to the camera that nothing else is to be seen for a while: one battle goes and the next one comes behind it.
import { useEffect, useRef } from 'react'
import { RACES } from '../content'
import { seeded } from '../../star-claw/dice'
import { RACE_TONE } from './parts'

/** It is three screens long: the bow takes up the first sixty hundredths of one, the stern the last seventy. In between it covers everything. */
const COVERS = -62, UNTIL = -128
/** Seconds: until everything is covered, how long it can stay like that, and until it is gone. */
export const COMING = 1.3
const DRIFTING = 9, GOING = 1.25
const at = (y: number) => ({ transform: `translate3d(0, ${y}vh, 0)` })

/** `onLate` is called when nobody has sent it on in time. */
export function Hull({ going, onCovered, onLate, onGone }: { going: boolean; onCovered: () => void; onLate: () => void; onGone: () => void }) {
  const node = useRef<SVGSVGElement>(null), calls = useRef({ onCovered, onLate, onGone })
  useEffect(() => { calls.current = { onCovered, onLate, onGone } })
  useEffect(() => {
    const ship = node.current!, coming = ship.animate([at(102), at(COVERS)], { duration: COMING * 1000, easing: 'cubic-bezier(.35, .1, .5, 1)', fill: 'forwards' }), drift = ship.animate([at(COVERS), at(UNTIL)], { delay: COMING * 1000, duration: DRIFTING * 1000, fill: 'forwards' })
    coming.onfinish = () => calls.current.onCovered(); drift.onfinish = () => calls.current.onLate()
    return () => { coming.cancel(); drift.cancel() }
  }, [])
  useEffect(() => {
    if (!going) return
    const ship = node.current!, leaving = ship.animate([{ transform: getComputedStyle(ship).transform }, at(-302)], { duration: GOING * 1000, easing: 'cubic-bezier(.45, .02, .75, .6)', fill: 'forwards' })
    leaving.onfinish = () => calls.current.onGone()
    return () => leaving.cancel()
  }, [going])
  return <svg ref={node} className="fl-hull" viewBox="0 0 1600 3000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <linearGradient id="fl-hull-side" x1="0" x2="1"><stop offset="0" stopColor="#0a1028" /><stop offset=".38" stopColor="#1b2751" /><stop offset=".7" stopColor="#141d42" /><stop offset="1" stopColor="#080d20" /></linearGradient>
    <linearGradient id="fl-hull-fire" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#d9f6ff" /><stop offset=".25" stopColor="#7fe6ff" stopOpacity=".8" /><stop offset="1" stopColor="#2f8fff" stopOpacity="0" /></linearGradient>
    {[170, 520, 1010, 1360].map(x => <rect key={x} x={x - 62} y="2560" width="124" height="420" fill="url(#fl-hull-fire)" />)}
    <path d={OUTLINE} fill="url(#fl-hull-side)" />
    {PLATES.map(([x, y, w, h, light], k) => <rect key={k} x={x} y={y} width={w} height={h} rx="5" fill={light > 0 ? '#6f8fdc' : '#02040c'} opacity={Math.abs(light)} />)}
    {SEAMS.map((d, k) => <path key={k} d={d} className="fl-hull-seam" />)}
    <path className="fl-hull-stripe" d="M-20 1120 1620 900V1000L-20 1220Z" /><path className="fl-hull-stripe" data-thin d="M-20 1246 1620 1026V1042L-20 1262Z" />
    {WINDOWS.map(([x, y, lit], k) => <rect key={k} x={x} y={y} width="22" height="34" rx="6" fill={lit ? '#ffd992' : '#0a1130'} opacity={lit ? .55 + lit * .45 : 1} />)}
    {RACES.map(({ id }, k) => <g key={id} transform={`translate(${520 + k * 140} 1590)`}><circle r="44" className="fl-hull-port" /><circle r="31" fill={RACE_TONE[id]} /><circle r="31" fill="#fff" opacity=".35" /><circle r="70" fill={RACE_TONE[id]} opacity=".2" /></g>)}
    <path d={EDGE} className="fl-hull-edge" />
  </svg>
}
const OUTLINE = 'M-40 640 210 500 330 470 420 300 610 262 690 96 760 40H1010L1090 150 1240 176 1330 330 1450 372 1640 560V2380L1480 2470 1440 2590H1290L1240 2500 1130 2520 1090 2640H930L880 2540 660 2560 620 2660H430L380 2540 270 2520 230 2600H90L40 2470-40 2430Z'
const EDGE = 'M-40 640 210 500 330 470 420 300 610 262 690 96 760 40H1010L1090 150 1240 176 1330 330 1450 372 1640 560'
/** Rows of plates of unequal length, some a shade lighter or darker than their neighbours; windows in the rows where people live. */
const [PLATES, SEAMS, WINDOWS] = (() => {
  const roll = seeded(12), plates: [number, number, number, number, number][] = [], seams: string[] = [], windows: [number, number, number][] = []
  for (let y = 700, n = 0; y < 2360; n++) {
    const high = 92 + Math.floor(roll() * 5) * 26, live = n % 3 === 1
    seams.push(`M-20 ${y}H1620`)
    for (let x = -Math.floor(roll() * 160); x < 1600;) { const w = 130 + Math.floor(roll() * 6) * 46; seams.push(`M${x + w} ${y}V${y + high}`); if (roll() < .42) plates.push([x + 4, y + 4, w - 8, high - 8, (roll() - .45) * .22]); if (live && roll() < .8) for (let k = 0, many = Math.floor((w - 40) / 42); k < many; k++) windows.push([x + 26 + k * 42, y + high / 2 - 17, roll() < .68 ? roll() : 0]); x += w }
    y += high
  }
  return [plates, seams, windows]
})()
