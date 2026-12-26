// The pencil case of the drawn pictures: mixing colours, writing paths, and a few shapes that turn up everywhere.
export type Vec = readonly [x: number, y: number]
export const RAD = Math.PI / 180, TAU = Math.PI * 2
/** Both as #rrggbb; `by` is how much of the second one is in it. */
export const mix = (a: string, b: string, by: number) => { const [p, q] = [a, b].map(c => parseInt(c.slice(1), 16)); return '#' + [16, 8, 0].map(k => { const v = p >> k & 255; return Math.round(v + ((q >> k & 255) - v) * by).toString(16).padStart(2, '0') }).join('') }
/** Towards the light of a lamp, and towards the night. */
export const lit = (c: string, by = .3) => mix(c, '#fff7e4', by), dusk = (c: string, by = .3) => mix(c, '#0d1433', by)
export const n = (v: number) => String(Math.round(v * 100) / 100)
export const line = (points: readonly Vec[], closed = false) => 'M' + points.map(([x, y]) => n(x) + ' ' + n(y)).join('L') + (closed ? 'Z' : '')
export const many = <T,>(count: number, make: (k: number) => T) => Array.from({ length: count }, (_, k) => make(k))
export const disc = (r: number, x = 48, y = 48) => `M${n(x)} ${n(y - r)}a${n(r)} ${n(r)} 0 1 1 0 ${n(2 * r)}a${n(r)} ${n(r)} 0 1 1 0-${n(2 * r)}Z`
export const oval = (x: number, y: number, rx: number, ry: number) => `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0-${n(2 * rx)} 0Z`
export const star = (x: number, y: number, r: number, inner = .46, turn = 0, points = 5) => line(many(points * 2, k => { const a = (turn - 90 + k * 180 / points) * RAD, d = k % 2 ? r * inner : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d] as Vec }), true)
/** The print of a boot: sole and heel, the toe pointing along `turn`. `flat` is how much of its depth one still sees, for prints on the ground. */
export const print = (x: number, y: number, turn: number, size = 1, flat = 1) => { const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), part = (d: number, long: number, wide: number) => line(many(10, k => { const a = k * 36 * RAD, u = d + Math.cos(a) * long, v = Math.sin(a) * wide; return [x + (c * u - s * v) * size, y + (s * u + c * v) * size * flat] as Vec }), true); return part(1.4, 3.2, 1.9) + part(-3.8, 1.5, 1.4) }
/** Always the same dice for the same number, so that a picture never changes. */
export const dice = (seed: number) => () => (seed = seed * 16807 % 2147483647) / 2147483647
/** A soft line through points. */
export const curve = (p: readonly Vec[], closed = false) => { const at = (k: number) => closed ? p[(k + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, k))]; let d = `M${n(p[0][0])} ${n(p[0][1])}`; for (let k = 0; k < (closed ? p.length : p.length - 1); k++) { const [a, b, c, e] = [at(k - 1), at(k), at(k + 1), at(k + 2)]; d += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}` } return d + (closed ? 'Z' : '') }
