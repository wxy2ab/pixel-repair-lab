// The name of the game, drawn stroke by stroke: 王 wears a crown, 国 stands on the point of a shield, the grass over 塔 has turned into two
// turrets, and the long stroke of 防 is a sword.
type Knot = readonly [x: number, y: number, half: number]
/** A stroke through some points, each with half its width there. `from` and `to` slant its ends, as a chisel would leave them. */
function stroke(knots: readonly Knot[], from = 0, to = 0) {
  const left: string[] = [], right: string[] = [], last = knots.length - 1
  knots.forEach(([x, y, half], k) => {
    const a = knots[Math.max(0, k - 1)], b = knots[Math.min(last, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l, cut = k === 0 ? from : k === last ? to : 0
    // At a bend the corner is longer than the stroke is wide.
    let long = half; if (k > 0 && k < last) { const p = knots[k - 1], q = knots[k + 1], u = Math.hypot(x - p[0], y - p[1]) || 1, v = Math.hypot(q[0] - x, q[1] - y) || 1, turn = ((x - p[0]) * (q[0] - x) + (y - p[1]) * (q[1] - y)) / (u * v); long = half / Math.max(.55, Math.sqrt((1 + turn) / 2)) }
    left.push(`${(x + dy * long + dx * cut).toFixed(1)} ${(y - dx * long + dy * cut).toFixed(1)}`); right.unshift(`${(x - dy * long - dx * cut).toFixed(1)} ${(y + dx * long - dy * cut).toFixed(1)}`)
  })
  return `M${left.join('L')}L${right.join('L')}Z`
}
const across = (x1: number, x2: number, y: number, h = 11) => stroke([[x1, y + 1, h * 1.3], [x1 + 13, y, h], [x2 - 22, y - 1, h], [x2, y - 3, h * 1.5]], 5, -7)
const down = (x: number, y1: number, y2: number, h = 15) => stroke([[x, y1, h * 1.22], [x, y1 + 14, h], [x, y2 - 12, h], [x, y2, h * 1.16]], -5, 4)
const shape = (...points: number[]) => { const out: string[] = []; for (let k = 0; k < points.length; k += 2) out.push(points[k] + ' ' + points[k + 1]); return `M${out.join('L')}Z` }
const orb = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`
/** A turret with three merlons. */
const turret = (x: number, y1: number, y2: number, h: number) => shape(x - h * 1.5, y1, x - h * .75, y1, x - h * .75, y1 + 7, x - h * .38, y1 + 7, x - h * .38, y1, x + h * .38, y1, x + h * .38, y1 + 7, x + h * .75, y1 + 7, x + h * .75, y1, x + h * 1.5, y1, x + h * 1.5, y1 + 15, x + h, y1 + 21, x + h, y2, x - h, y2, x - h, y1 + 21, x - h * 1.5, y1 + 15)
const SIGNS: readonly (readonly [x: number, paths: readonly string[]])[] = [
  [0, [across(26, 178, 46), across(38, 164, 104), across(8, 196, 172, 14), down(100, 44, 172, 17), shape(48, 33, 40, 2, 68, 19, 82, -8, 101, 13, 120, -8, 134, 19, 162, 2, 154, 33), orb(39, -4, 7), orb(82, -14, 7), orb(120, -14, 7), orb(163, -4, 7)]],
  [204, [shape(14, 26, 20, 20, 178, 20, 186, 26, 186, 178, 100, 210, 14, 178) + shape(41, 45, 41, 164, 100, 184, 159, 164, 159, 45), across(58, 143, 74, 7.5), across(63, 137, 105, 7.5), across(54, 147, 140, 8), down(100, 70, 142, 10.5), stroke([[116, 113, 4], [125, 119, 7], [131, 127, 6]], 2, 2)]],
  [410, [across(4, 68, 86, 10), down(37, 38, 156, 13), stroke([[0, 172, 11], [34, 161, 11], [74, 143, 5]], 3, 0), across(78, 202, 48, 10), turret(113, 10, 64, 10), turret(163, 10, 64, 10), stroke([[139, 60, 8], [130, 78, 12], [108, 102, 11], [74, 124, 3]], -4, 0), stroke([[136, 64, 8], [150, 82, 12], [174, 104, 14], [204, 118, 5]], 4, 0), across(110, 168, 116, 7.5), shape(88, 136, 94, 131, 184, 131, 190, 136, 188, 198, 91, 198) + shape(113, 150, 114, 179, 165, 179, 166, 150)]],
  [622, [shape(14, 26, 46, 26, 46, 160, 30, 206, 14, 160), stroke([[8, 36, 12], [58, 35, 11], [76, 36, 11], [68, 62, 11], [54, 84, 10], [72, 102, 12], [76, 122, 13], [64, 140, 11], [44, 142, 5]], 4, 0), stroke([[124, 8, 6], [134, 20, 11], [142, 38, 9]], 2, 2), across(86, 204, 62, 11), stroke([[128, 62, 14], [124, 104, 14], [108, 148, 13], [76, 190, 4]], 0, 0), stroke([[122, 106, 10], [168, 105, 10], [182, 106, 12], [178, 150, 14], [166, 182, 13], [134, 176, 4]], 3, 0)]],
]
const STEP = 2
export function Logo() {
  const word = (key: string, extra: object) => <g key={key} {...extra}>{SIGNS.map(([x, paths], k) => <path key={k} d={paths.join('')} transform={`translate(${x} ${[10, -3, -3, 10][k]}) rotate(${[-2.4, -.8, .8, 2.4][k]} 100 100)`}/>)}</g>
  return <svg className="kt-logo" viewBox="-26 -46 880 300" role="img" aria-label="王国塔防">
    <defs>
      <linearGradient id="kt-gold" x1="0" y1="-10" x2="0" y2="205" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fffbe0"/><stop offset=".3" stopColor="#ffe08a"/><stop offset=".5" stopColor="#f7ac3a"/><stop offset=".53" stopColor="#d9741d"/><stop offset=".78" stopColor="#f9a83c"/><stop offset="1" stopColor="#ffe9a4"/></linearGradient>
      <linearGradient id="kt-rim" x1="0" y1="-10" x2="0" y2="205" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#8a4a1c"/><stop offset="1" stopColor="#4a1e0c"/></linearGradient>
    </defs>
    {word('deep', { fill: '#1a0c0a', stroke: '#1a0c0a', strokeWidth: 25, strokeLinejoin: 'round', transform: 'translate(0 9)' })}
    {word('rim', { fill: 'url(#kt-rim)', stroke: 'url(#kt-rim)', strokeWidth: 15, strokeLinejoin: 'round' })}
    {word('edge', { fill: '#fff3c0', stroke: '#fff3c0', strokeWidth: STEP * 2, strokeLinejoin: 'round', transform: 'translate(0 -1.5)' })}
    {word('gold', { fill: 'url(#kt-gold)', transform: 'translate(0 1)' })}
  </svg>
}
