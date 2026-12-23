// Kites of paper and bamboo, painted here: a swallow, a carp, a butterfly, a peacock, a moon with its hare, and a dragon
// with a body of twenty discs. They climb on their strings, sway in the wind and trail their ribbons behind them.
import * as THREE from 'three'
import { dice, TREE } from '../world'
import { loose, sharp } from './loose'
import type { Look } from './look'

type Pen = CanvasRenderingContext2D
type Dot = readonly [x: number, y: number]
/** Cells of the painted sheet, four in a row and three rows. */
const [SWALLOW, CARP, BUTTERFLY, RAINBOW, PEACOCK, MOON, LUCK, HEAD, DISC, DRAGONFLY, WING, OCTOPUS] = Array.from({ length: 12 }, (_, i) => i)
const CELL = 256

function paint(): THREE.Texture {
  const canvas = document.createElement('canvas'); canvas.width = CELL * 4; canvas.height = CELL * 3; const c = canvas.getContext('2d')!; c.lineJoin = c.lineCap = 'round'
  /** Every kite is painted between -1 and 1, with its head at -1. */
  const cell = (n: number, draw: () => void) => { c.save(); c.beginPath(); c.rect(n % 4 * CELL, Math.floor(n / 4) * CELL, CELL, CELL); c.clip(); c.translate((n % 4 + .5) * CELL, (Math.floor(n / 4) + .5) * CELL); c.scale(CELL * .475, CELL * .475); draw(); c.restore() }
  const twice = (draw: () => void) => { draw(); c.save(); c.scale(-1, 1); draw(); c.restore() }
  const fill = (color: string | CanvasGradient, line = '', wide = .03) => { c.fillStyle = color; c.fill(); if (line) { c.strokeStyle = line; c.lineWidth = wide; c.stroke() } }
  const oval = (x: number, y: number, rx: number, ry: number, color: string | CanvasGradient, turn = 0, line = '', wide = .03) => { c.beginPath(); c.ellipse(x, y, rx, ry, turn, 0, 7); fill(color, line, wide) }
  /** A closed outline through these places, rounded at each of them. */
  const blob = (dots: readonly Dot[], color: string | CanvasGradient, line = '', wide = .03) => { const n = dots.length, half = (i: number): Dot => [(dots[i % n][0] + dots[(i + 1) % n][0]) / 2, (dots[i % n][1] + dots[(i + 1) % n][1]) / 2]; c.beginPath(); c.moveTo(...half(0)); for (let i = 1; i <= n; i++) c.quadraticCurveTo(...dots[i % n], ...half(i)); c.closePath(); fill(color, line, wide) }
  const angular = (dots: readonly Dot[], color: string | CanvasGradient, line = '', wide = .03) => { c.beginPath(); for (const [i, d] of dots.entries()) if (i) c.lineTo(...d); else c.moveTo(...d); c.closePath(); fill(color, line, wide) }
  const stroke = (dots: readonly Dot[], color: string, wide: number) => { c.beginPath(); c.moveTo(...dots[0]); if (dots.length === 3) c.quadraticCurveTo(...dots[1], ...dots[2]); else for (const d of dots.slice(1)) c.lineTo(...d); c.strokeStyle = color; c.lineWidth = wide; c.stroke() }
  const round = (x: number, y: number, r: number, inner: string, outer: string) => { const g = c.createRadialGradient(x, y, r * .1, x, y, r); g.addColorStop(0, inner); g.addColorStop(1, outer); return g }, down = (a: string, b: string, y0 = -1, y1 = 1) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g }
  const eye = (x: number, y: number, r: number, white = '#fff') => { oval(x, y, r, r, white, 0, '#1b1a2c', r * .22); oval(x, y + r * .1, r * .52, r * .56, '#17152a'); oval(x - r * .16, y - r * .2, r * .2, r * .2, '#fff') }

  cell(SWALLOW, () => {
    twice(() => { angular([[.03, .3], [.2, .28], [.52, .98], [.24, .9], [.03, .5]], '#1f3a93', '#0f1c4d'); stroke([[.14, .42], [.3, .88]], '#ffffff', .05); stroke([[.22, .4], [.42, .92]], '#f2425a', .045)
      blob([[0, -.5], [.3, -.62], [.74, -.62], [1.06, -.2], [.9, -.1], [.62, -.22], [.3, .02], [0, .16]], '#23409f', '#0f1c4d', .035); blob([[.24, -.42], [.5, -.5], [.8, -.42], [.9, -.26], [.62, -.32], [.36, -.16]], '#f2425a'); oval(.52, -.38, .15, .07, '#ffd84d', .12); oval(.52, -.38, .07, .035, '#fff', .12); oval(.76, -.35, .07, .045, '#7fd6ff', .4) })
    blob([[-.24, -.4], [.24, -.4], [.27, .1], [.1, .44], [-.1, .44], [-.27, .1]], '#fff8e8', '#0f1c4d'); oval(0, -.02, .13, .15, '#ff7a94'); oval(0, .02, .06, .08, '#ffe27a'); for (const y of [.2, .28, .35]) stroke([[-.13 + y * .1, y], [.13 - y * .1, y]], '#23409f', .025)
    oval(0, -.68, .26, .25, '#23409f', 0, '#0f1c4d'); twice(() => { oval(.11, -.72, .11, .1, '#fff'); oval(.1, -.71, .055, .06, '#131a3d'); stroke([[.03, -.84], [.13, -.9], [.21, -.82]], '#ffd84d', .03); oval(.16, -.58, .05, .035, '#ff8fa3') }); angular([[-.06, -.6], [.06, -.6], [0, -.48]], '#ffb52e', '#a45a08', .015)
  })
  cell(CARP, () => {
    twice(() => { blob([[.0, .5], [.16, .5], [.56, .86], [.5, 1.04], [.22, .92], [0, .74]], '#ff7a3c', '#a3300c'); stroke([[.08, .62], [.24, .74], [.42, .92]], '#ffd9b8', .035); blob([[.22, -.42], [.52, -.4], [.66, -.06], [.5, -.02], [.24, -.18]], '#ffa35e', '#a3300c'); stroke([[.28, -.32], [.44, -.24], [.54, -.12]], '#fff0dd', .03) })
    blob([[0, -1.04], [.3, -.88], [.36, -.4], [.32, .14], [.1, .6], [-.1, .6], [-.32, .14], [-.36, -.4], [-.3, -.88]], '#fff6ea', '#a3300c', .04); c.save(); c.clip()
    oval(-.16, -.56, .26, .2, '#ff4f2a', .4); oval(.18, -.12, .24, .24, '#ff4f2a', -.4); oval(-.12, .22, .2, .16, '#ff7a3c', .2); c.lineWidth = .016; c.strokeStyle = '#d9561f88'; for (let y = -.5; y < .56; y += .12) for (let x = -.4 + (Math.round(y / .12) % 2 ? .07 : 0); x < .44; x += .14) { c.beginPath(); c.arc(x, y, .075, .2, 2.94); c.stroke() } c.restore()
    twice(() => eye(.16, -.8, .09)); stroke([[-.07, -.95], [0, -.92], [.07, -.95]], '#a3300c', .025)
  })
  cell(BUTTERFLY, () => {
    twice(() => { blob([[.02, .1], [.3, .06], [.72, .3], [.66, .78], [.4, .9], [.14, .6], [.02, .3]], down('#ff9ad0', '#8b3fd6', 0, .9), '#3b1666', .05); blob([[.02, .06], [.1, -.5], [.52, -.98], [1.02, -.84], [.96, -.24], [.56, .1]], down('#ff5fa8', '#a24be0', -1, .1), '#3b1666', .055)
      oval(.66, -.56, .19, .2, '#ffe066', .5, '#fff', .03); oval(.66, -.56, .09, .1, '#2ec4d6', .5); oval(.36, -.3, .1, .13, '#ffffffcc', .6); oval(.44, .5, .14, .15, '#ffe066', 0, '#fff', .025); oval(.44, .5, .06, .07, '#ff5fa8'); for (const [x, y] of [[.9, -.36], [.94, -.56], [.84, -.76], [.62, .7], [.36, .78]] as const) oval(x, y, .035, .035, '#fff'); stroke([[.03, -.36], [.12, -.72], [.3, -.86]], '#3b1666', .028); oval(.3, -.86, .04, .04, '#ffe066') })
    oval(0, 0, .07, .42, '#3b1666'); oval(0, -.36, .09, .1, '#3b1666'); for (const y of [-.12, .04, .2]) stroke([[-.05, y], [.05, y]], '#ffe066', .03)
  })
  cell(RAINBOW, () => {
    const colors = ['#ff4d5a', '#ff9d2e', '#ffe14a', '#4fcf6b', '#33b5f0', '#8a63ea']; c.save(); c.beginPath(); c.moveTo(0, -1); c.lineTo(.8, -.2); c.lineTo(0, 1); c.lineTo(-.8, -.2); c.closePath(); c.clip(); for (const [i, color] of colors.entries()) { c.fillStyle = color; c.beginPath(); c.moveTo(-1, -1 + i * .34 + .3); c.lineTo(0, -1.3 + i * .34 + .3); c.lineTo(1, -1 + i * .34 + .3); c.lineTo(1, 1.2); c.lineTo(-1, 1.2); c.fill() } c.restore()
    angular([[0, -1], [.8, -.2], [0, 1], [-.8, -.2]], '#ffffff00', '#ffffff', .05); stroke([[0, -1], [0, 1]], '#ffffffb0', .025); stroke([[-.8, -.2], [.8, -.2]], '#ffffffb0', .025); c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? .11 : .26; c.lineTo(Math.cos(a) * r, -.2 + Math.sin(a) * r) } c.closePath(); fill('#fffbe6', '#ffffff', .02)
  })
  cell(PEACOCK, () => {
    for (const [n, long, wide] of [[13, 1.28, .13], [11, .98, .12], [8, .68, .11]] as const) for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 3.05, x = Math.sin(a), y = -Math.cos(a), k = Math.min(long, .97 / Math.max(.01, Math.abs(x)), 1.3), px = x * k, py = .34 + y * k; stroke([[0, .4], [px, py]], '#0f7f6e', .035); oval(px * .93, .34 + (py - .34) * .93, wide, wide * 1.35, '#15a38b', a, '#0b5a52', .018); oval(px * .93, .34 + (py - .34) * .93, wide * .66, wide * .86, '#ffcf3f', a); oval(px * .93, .34 + (py - .34) * .93, wide * .38, wide * .46, '#1c55c9', a) }
    blob([[-.1, -.28], [.1, -.28], [.2, .2], [.3, .62], [0, .86], [-.3, .62], [-.2, .2]], down('#2f7ff0', '#1746b0', -.3, .8), '#0e2f7a'); oval(0, -.32, .13, .14, '#2f7ff0', 0, '#0e2f7a', .025); twice(() => { oval(.05, -.35, .035, .04, '#fff'); oval(.05, -.345, .02, .022, '#101a3a'); stroke([[.02, -.45], [.09, -.62]], '#ffcf3f', .02); oval(.09, -.63, .03, .03, '#15a38b') }); angular([[-.035, -.29], [.035, -.29], [0, -.22]], '#ffb52e'); for (const y of [.12, .28, .44, .6]) for (let x = -.12 + (Math.round(y / .16) % 2) * .06; x < .16; x += .12) { c.beginPath(); c.arc(x, y, .055, .2, 2.94); c.strokeStyle = '#8fc4ff'; c.lineWidth = .016; c.stroke() }
  })
  cell(MOON, () => {
    oval(0, 0, .98, .98, '#f7a824'); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; oval(Math.cos(a) * .89, Math.sin(a) * .89, .05, .05, '#fff4c4') } oval(0, 0, .82, .82, round(-.2, -.25, 1.1, '#fffbe0', '#ffd95c'), 0, '#fff', .03)
    twice(() => { oval(.5, .56, .16, .1, '#ffffffd8'); oval(.62, .5, .11, .09, '#ffffffd8') }); oval(-.03, .3, .36, .29, '#fff', 0, '#d9a441', .022); oval(-.36, .42, .09, .09, '#fff', 0, '#d9a441', .02); oval(.18, -.42, .075, .27, '#fff', .28, '#d9a441', .022); oval(.03, -.42, .075, .27, '#fff', -.12, '#d9a441', .022); oval(.18, -.4, .035, .18, '#ffb3c1', .28); oval(.04, -.4, .035, .18, '#ffb3c1', -.12); oval(.12, -.04, .23, .21, '#fff', 0, '#d9a441', .022); oval(.18, -.06, .035, .045, '#e2405f'); oval(.03, -.06, .03, .042, '#e2405f'); oval(.22, .04, .045, .03, '#ffb3c1'); oval(.12, .02, .025, .018, '#e2405f'); oval(.17, .52, .11, .06, '#fff', 0, '#d9a441', .02)
    for (const [x, y] of [[-.5, -.36], [-.38, -.5], [-.56, -.16], [.56, -.2], [.5, -.4]] as const) for (let i = 0; i < 4; i++) oval(x + Math.cos(i * 1.57 + .5) * .038, y + Math.sin(i * 1.57 + .5) * .038, .03, .03, '#ff9d2e')
  })
  cell(LUCK, () => {
    angular([[0, -1], [.98, 0], [0, 1], [-.98, 0]], '#d5182c', '#ffcf4a', .06); angular([[0, -.8], [.78, 0], [0, .8], [-.78, 0]], '#ffffff00', '#ffcf4a', .025); twice(() => { oval(.66, 0, .06, .06, '#ffcf4a'); stroke([[.3, -.58], [.44, -.6], [.42, -.46]], '#ffcf4a', .025); stroke([[.3, .58], [.44, .6], [.42, .46]], '#ffcf4a', .025) }); c.fillStyle = '#ffd966'; c.font = '700 .92px "Kaiti SC", STKaiti, KaiTi, "Songti SC", "Noto Serif SC", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', 0, .03)
  })
  cell(HEAD, () => {
    twice(() => { for (const [a, r] of [[.3, .98], [.75, 1], [1.2, .98], [1.7, .92], [2.2, .86]] as const) blob([[Math.sin(a - .26) * .5, -Math.cos(a - .26) * .5], [Math.sin(a) * r, -Math.cos(a) * r], [Math.sin(a + .26) * .5, -Math.cos(a + .26) * .5]], a > 1 ? '#ff5a36' : '#ff8a2e', '#9e1f12', .025); blob([[.12, -.56], [.26, -1.02], [.5, -1.02], [.44, -.78], [.34, -.5]], '#ffd34f', '#9a5a08', .03); oval(.62, -.14, .16, .2, '#2fae5c', .4, '#0d5a35', .03) })
    blob([[-.5, -.56], [0, -.74], [.5, -.56], [.62, -.1], [.52, .34], [.3, .66], [-.3, .66], [-.52, .34], [-.62, -.1]], down('#4fd07a', '#1f9550', -.7, .7), '#0d5a35', .04); oval(0, -.5, .13, .1, '#ffd34f', 0, '#9a5a08', .025); blob([[-.4, .3], [0, .2], [.4, .3], [.36, .62], [0, .78], [-.36, .62]], '#b51224', '#6d0a16', .03); oval(0, .62, .18, .09, '#ff8a9c')
    twice(() => { for (const x of [.08, .2, .31]) angular([[x - .05, .3 + x * .08], [x + .05, .3 + x * .1], [x, .43]], '#fff'); oval(.28, -.2, .2, .2, '#fff', 0, '#0d5a35', .035); oval(.26, -.17, .1, .11, '#16122a'); oval(.23, -.21, .035, .035, '#fff'); blob([[.06, -.36], [.3, -.5], [.52, -.36], [.3, -.4]], '#ff5a36'); oval(.13, .1, .12, .1, '#ffd34f', 0, '#9a5a08', .025); oval(.13, .11, .05, .035, '#7a3b05'); stroke([[.36, .16], [.8, .1], [.94, .4]], '#ffd34f', .035) })
  })
  cell(DISC, () => {
    // A disc on a rod, with a feather at either end.
    stroke([[-.94, 0], [.94, 0]], '#8a5a2a', .028); twice(() => { for (const [a, color] of [[-.5, '#ff5a36'], [0, '#ffd34f'], [.5, '#ff5a36']] as const) oval(.84 + Math.cos(a) * .06, Math.sin(a) * .13, .11, .04, color, a) }); oval(0, 0, .6, .6, '#1a8a49', 0, '#0d5a35', .035); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; oval(Math.cos(a) * .49, Math.sin(a) * .49, .11, .085, i % 2 ? '#ffd34f' : '#58c97a', a) } oval(0, 0, .37, .37, '#ffd34f', 0, '#c9780a', .02); oval(0, 0, .3, .3, '#e8303c'); for (let i = 0; i < 5; i++) { const a = i * 1.2566 - 1.57; oval(Math.cos(a) * .11, Math.sin(a) * .11, .075, .06, '#fff2c4', a) } oval(0, 0, .05, .05, '#ff9d2e')
  })
  cell(DRAGONFLY, () => {
    twice(() => { for (const [y, turn, color] of [[-.42, -.2, '#6fe3e1'], [-.12, .16, '#a7f07c']] as const) { c.save(); c.translate(.05, y); c.rotate(turn); blob([[0, -.04], [.4, -.17], [.94, -.12], [.96, .06], [.5, .15], [0, .06]], color, '#0a6c78', .03); for (let i = 1; i < 6; i++) stroke([[i * .15, -.1], [i * .15 + .04, .09]], '#ffffffb0', .014); oval(.84, -.04, .06, .05, '#ff7b54'); c.restore() } })
    blob([[-.09, -.3], [.09, -.3], [.06, .3], [.05, .98], [-.05, .98], [-.06, .3]], '#0f8fa3', '#064d5a', .02); for (let y = 0; y < .95; y += .13) stroke([[-.05, y], [.05, y]], '#e9ff9c', .03); oval(0, -.36, .14, .18, '#13aebf', 0, '#064d5a', .025); twice(() => oval(.12, -.6, .13, .13, '#ff7b54', 0, '#8a2c10', .025)); oval(0, -.56, .1, .09, '#13aebf'); twice(() => oval(.13, -.63, .04, .04, '#fff'))
  })
  cell(WING, () => {
    const colors = ['#ff5e7a', '#ffb347', '#fff07a', '#66e08f', '#54b8ff', '#9d7bff']; for (const [i, color] of colors.entries()) { const k = 1 - i * .15; angular([[0, -.72 + i * .1], [k, .46 - i * .02], [.32 * k, .5 - i * .02], [0, .72 - i * .08], [-.32 * k, .5 - i * .02], [-k, .46 - i * .02]], color) } angular([[0, -.72], [1, .46], [.32, .5], [0, .72], [-.32, .5], [-1, .46]], '#ffffff00', '#ffffff', .035); stroke([[0, -.72], [0, .7]], '#ffffffc0', .025)
  })
  cell(OCTOPUS, () => {
    twice(() => { for (const [x, long, color] of [[.12, .98, '#ff6fa3'], [.36, .92, '#ff9ac0'], [.6, .8, '#ff6fa3']] as const) { blob([[x - .12, .1], [x + .12, .1], [x + .16, .5], [x + .05, long], [x - .05, long], [x - .08, .5]], color, '#a82a63', .022); for (let y = .3; y < long - .12; y += .13) oval(x + .03, y, .04, .04, '#ffe6f0') } }); oval(0, -.3, .7, .66, round(-.2, -.6, 1.1, '#ffb3d1', '#f24a8c'), 0, '#a82a63', .035); twice(() => { eye(.25, -.22, .17); oval(.45, .05, .1, .06, '#ff8fb8') }); stroke([[-.1, .06], [0, .14], [.1, .06]], '#8a1c4c', .035); for (const [x, y, r] of [[-.34, -.7, .07], [-.18, -.82, .045], [.3, -.72, .06], [.08, -.86, .04]] as const) oval(x, y, r, r, '#ffe6f0')
  })
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t
}

type Flight = readonly [cell: number, x: number, y: number, z: number, size: number, tail: number]
/** Where each of them stands in the sky once it is up, seen from the front; those further back come first. */
const FLIGHTS: readonly Flight[] = [
  [WING, -58, 46, -48, 7, 1.5], [RAINBOW, 58, 44, -46, 6.6, 2.2], [BUTTERFLY, -40, 58, -40, 6.4, 1.2], [SWALLOW, 68, 60, -38, 7, 1], [DRAGONFLY, 74, 32, -36, 6, 1.1], [CARP, -72, 30, -34, 6, 1.4], [MOON, -20, 64, -34, 6, 1.6], [LUCK, -13, 50, -30, 5.4, 2],
  [PEACOCK, -36, 26, -26, 7, 1.3], [OCTOPUS, 48, 36, -24, 6.4, 1.6], [SWALLOW, -60, 38, -20, 5.6, 1.1], [RAINBOW, -4, 42, -20, 4.6, 2.4], [WING, 56, 56, -20, 5.4, 1.7], [BUTTERFLY, 58, 22, -14, 5, 1.2], [LUCK, 42, 24, -8, 4.4, 2.1], [CARP, -25, 27, -6, 4.8, 1.5],
  [DRAGONFLY, -38, 17, 0, 4.4, 1.1], [MOON, 44, 15, 3, 4, 1.7], [BUTTERFLY, -14, 20, 8, 3.8, 1.3], [OCTOPUS, 25, 19, 8, 4, 1.6], [SWALLOW, 8, 16, 14, 3.6, 1], [WING, -28, 12.5, 14, 3.2, 1.8],
]
/** Those that stay all year round, once the town has the kites of autumn for good. */
const STAYING = [2, 8, 12, 15, 17]
const BODY = 6, TAIL = 11, LINE = 14, DISCS = 22

const FLY = /* glsl */`
  uniform float uP, uShare, uScale; varying vec2 vUv; varying vec4 vPart; varying vec3 vNorm;
  vec3 middle(vec3 p) { return vec3(${TREE.x.toFixed(1)}, 0., -8.) + (p - vec3(${TREE.x.toFixed(1)}, 0., -8.)) * uScale; }`
const PAPER = /* glsl */`
  uniform sampler2D uPaper; varying vec2 vUv; varying vec4 vPart; varying vec3 vNorm;
  void main() {
    vec4 c; float a = vPart.w; if (a < .01) discard;
    if (vPart.x < .5) { c = texture2D(uPaper, vUv, -.6); if (c.a < .03) discard; c.rgb /= max(c.a, .2); a *= c.a; }
    else if (vPart.x < 1.5) { vec3 warm = .5 + .5 * cos(6.2832 * (vPart.z * .9 + vec3(0., .33, .67))); c = vec4(mix(mix(vec3(1., .3, .25), vec3(1., .8, .25), step(.5, fract(vPart.y * 6.))), warm, .35), 1.); a *= smoothstep(1., .82, vPart.y) * smoothstep(1., .8, abs(vUv.x)); }
    else { c = vec4(1., .97, .86, 1.); a *= .6 * smoothstep(1., .35, vPart.y); }
    // Thin paper: the sun shines through it, and at night a small lamp hangs behind it.
    vec3 n = normalize(vNorm); float sun = abs(dot(n, uSun)); lay(c.rgb * (uSky * .82 + uSunCol * (.16 + .46 * sun) + .1 + uNight * .55), a, 1.);
  }`

/** A whole sky full of them, or the few that stay. */
export class Kites {
  readonly group = new THREE.Group(); private readonly p = { value: 0 }; private readonly share = { value: 1 }; private readonly scale = { value: 1 }; private readonly paper: THREE.Texture; private readonly parts: THREE.Mesh[] = []
  constructor(look: Look, direct: boolean, some: 'all' | 'few' = 'all') {
    this.paper = paint(); const extra = { uP: this.p, uShare: this.share, uScale: this.scale, uPaper: { value: this.paper } }, list = some === 'all' ? FLIGHTS : STAYING.map(i => FLIGHTS[i]), roll = dice(505)
    // Paper, two ribbons and a string.
    const part: number[] = [], index: number[] = [], grid = (kind: number, across: number, along: number, side = 0) => { const at = part.length / 4; for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) part.push(kind, i / across * 2 - 1, j / along, side); for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) { const q = at + j * (across + 1) + i; index.push(q, q + 1, q + across + 2, q, q + across + 2, q + across + 1) } }; grid(2, 1, LINE); grid(1, 1, TAIL, -1); grid(1, 1, TAIL, 1); grid(0, BODY, BODY)
    const g = new THREE.InstancedBufferGeometry(), own = (name: string, size: number, of: (f: Flight, i: number) => number[]) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(of)), size)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(part.length / 4 * 3), 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 4)); g.setIndex(index)
    own('home', 4, ([, x, y, z, size]) => [x, y, z, size]); own('kind', 4, ([cell, , , , , tail], i) => [cell, roll(), .07 + (i * 7 % list.length) / list.length * .27, tail]); own('tie', 2, ([, x, , z]) => [x * .5 + (roll() - .5) * 9, Math.min(20, z + 17 + roll() * 9)]); g.instanceCount = list.length
    const kites = loose(look, { direct, extra, vertex: /* glsl */`
      attribute vec4 part, home, kind; attribute vec2 tie; ${FLY}
      vec3 foot() { return vec3(tie.x, 1.4, tie.y); }
      /** Where the kite is at any time: it climbs from the hand that holds it and then sways about its place. */
      vec3 soar(float t) {
        float ph = kind.y * 6.2832, a = t * (.24 + .13 * kind.y) + ph, up = smoothstep(kind.z, kind.z + .2, uP), off = smoothstep(.9, 1.02, uP) * (.7 + .6 * kind.y);
        return mix(foot(), middle(home.xyz), up) + (vec3(sin(a) * 2.5 + sin(a * 2.3 + 1.) * .8, sin(a * 2.) * .9 + sin(t * .7 + ph) * .5, cos(a * .9) * 1.1) * uScale + vec3(sin(up * 9. + ph) * 2., 0., 0.) * (1. - up)) * smoothstep(0., .3, up) + vec3(46., 30., -30.) * off * off;
      }
      void main() {
        float t = uTime, ph = kind.y * 6.2832, a = t * (.24 + .13 * kind.y) + ph, wide = home.w * .5 * mix(.62, 1., uScale), there = smoothstep(kind.z + .015, kind.z + .05, uP) * smoothstep(1.02, .95, uP) * uShare; vPart = vec4(part.x, part.z, kind.y, there); vUv = vec2(0.); vNorm = vec3(0., 0., 1.); if (there < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec3 c = soar(t); float yaw = sin(a * .7 + ph) * .3, pitch = .3 + .08 * sin(t * 1.3 + ph), roll = cos(a) * .2 + sin(t * 1.9 + ph) * .06; vec3 r0 = vec3(cos(yaw), 0., -sin(yaw)), n = normalize(vec3(sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch))), u0 = cross(n, r0), r = r0 * cos(roll) + u0 * sin(roll), u = u0 * cos(roll) - r0 * sin(roll), p; vNorm = n;
        if (part.x < .5) {
          float x = part.y, y = 1. - part.z * 2.; p = c + (r * x + u * y - n * (x * x * .24 + .045 * sin(t * 8.5 + ph * 3. + x * 3.) * abs(x))) * wide; vNorm = normalize(n + r * x * .45); float col = mod(kind.x, 4.), row = floor(kind.x / 4.); vUv = vec2((col + .5 + x * .5) / 4., 1. - (row + .5 - y * .5) / 3.);
        } else if (part.x < 1.5) {
          // Each ribbon goes where the kite was a moment ago.
          float s = part.z, long_ = kind.w * wide * 2.; vec3 tail = c + (r * part.w * .2 - u * .82) * wide + (soar(t - s * 1.1) - c) * s + normalize(vec3(-.4 - uWind.x * .3, -1., -.4)) * s * long_ + (r * sin(t * 3.2 - s * 6.5 + part.w * 1.4 + ph) * .3 + n * cos(t * 2.7 - s * 5. + ph) * .2) * s * wide; p = tail + r * part.y * wide * .075 * (1. - .4 * s); vUv = vec2(part.y, 0.);
        } else {
          float s = part.z; vec3 to = foot(); float far = distance(c, to); p = mix(c, to, s); p.y -= 4. * s * (1. - s) * .07 * far; vec3 eye = cameraPosition - p; p += normalize(cross(to - c, eye)) * part.y * max(.01, length(eye) * .00042);
        }
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, fragment: PAPER }); sharp(kites, direct); this.parts.push(new THREE.Mesh(g, kites))
    if (some === 'all') {
      const d = new THREE.InstancedBufferGeometry(); d.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); d.setIndex([0, 1, 2, 0, 2, 3]); d.setAttribute('link', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: DISCS }, (_, i) => DISCS - 1 - i)), 1)); d.instanceCount = DISCS
      const dragon = loose(look, { direct, extra, vertex: /* glsl */`
        attribute float link; ${FLY}
        /** Its head leads, and every disc of its body follows a little later along a long wave. */
        vec3 chain(float i, float t) {
          float s = i / ${DISCS.toFixed(1)}, up = smoothstep(.1, .4, uP - s * .07), off = smoothstep(.9, 1.02, uP - s * .03); vec3 head = middle(vec3(-19., 47., -14.)) + vec3(sin(t * .31) * 3.2, sin(t * .47) * 1.4, cos(t * .27) * 2.) * uScale;
          return mix(vec3(-46., 3., 4.), head + (vec3(-1.08, -.42, -.2) * i * 1.26 + vec3(sin(i * .3 - t * .9) * .9, sin(i * .5 - t * 1.6) * 2.1 * min(1., i * .16), cos(i * .38 - t * 1.1) * 1.4)) * uScale, up) + vec3(58., 34., -30.) * off * off;
        }
        void main() {
          float i = link, there = smoothstep(.1, .15, uP - i * .003) * smoothstep(1.02, .95, uP) * uShare, first = step(i, .5); vPart = vec4(0., 0., 0., there); vUv = vec2(0.); vNorm = vec3(0., 0., 1.); if (there < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec3 c = chain(i, uTime), ahead = normalize(chain(i - 1., uTime) - c), eye = normalize(cameraPosition - c), n = normalize(mix(ahead, eye, mix(.6, .82, first))), r = normalize(cross(vec3(0., 1., 0.), n)), u = cross(n, r); float size = mix(mix(2.15, 1., i / ${DISCS.toFixed(1)}), 3., first) * uScale, tip = sin(uTime * 2.1 - i * .7) * .12; r = r * cos(tip) + u * sin(tip); u = cross(n, r); vNorm = n;
          float cell = mix(${DISC}., ${HEAD}., first), col = mod(cell, 4.), row = floor(cell / 4.); vUv = vec2((col + .5 + position.x * .5) / 4., 1. - (row + .5 - position.y * .5) / 3.); gl_Position = projectionMatrix * viewMatrix * vec4(c + (r * position.x + u * position.y) * size, 1.);
        }`, fragment: PAPER }); sharp(dragon, direct); this.parts.push(new THREE.Mesh(d, dragon))
    }
    for (const o of this.parts) { o.frustumCulled = false; o.renderOrder = 60; this.group.add(o) } this.group.visible = false
  }
  /** How far the visit has gone; the kites that stay hang at .7. `tall` is the height of the great tree: over a small town they fly lower. */
  set(p: number, share: number, tall: number) { this.p.value = p; this.share.value = share; this.scale.value = Math.min(1, Math.max(.46, (tall + 9) / 38)); this.group.visible = share > .01 && p > .05 && p < 1.02 }
  dispose() { this.paper.dispose(); for (const o of this.parts) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } }
}
