// The stars of the three difficulties: polished gold for the first, a cut gem with a colour to each point for the second, and for
// the third the same gem set in gold on a velvet rosette. Each look is drawn once as a small picture, so that a list of fifty
// levels costs no more than a few images, and stays sharp at any size.
import type { CSSProperties } from 'react'
import type { Locale } from '../../../shared/types'
import { GRADES, looks, type Grade, type Marks } from './grades'
import './stars.css'

const at = (i: number, r: number): [number, number] => { const a = (i * 36 - 90) * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r] }
const put = (points: readonly (readonly [number, number])[]) => 'M' + points.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L') + 'Z'
/** Five points as long as `r`, and the notches between them at `waist` of it. */
const star = (r: number, waist = .53) => put(Array.from({ length: 10 }, (_, i) => at(i, i % 2 ? r * waist : r)))
const shade = (from: string, to: string, k: number) => '#' + [1, 3, 5].map(i => { const a = parseInt(from.slice(i, i + 2), 16), b = parseInt(to.slice(i, i + 2), 16); return Math.round(a + (b - a) * k).toString(16).padStart(2, '0') }).join('')

/** Dark, plain and light: one metal, or a jewel for each point. */
type Tone = readonly [string, string, string]
const GOLD: Tone = ['#c06a12', '#ffb52c', '#fff2b0']
const RUBY: Tone = ['#9c1f45', '#e8486b', '#ffc0c6'], AMBER: Tone = ['#b8641a', '#f7a63b', '#ffe6ad'], TOPAZ: Tone = ['#14736b', '#35b5a2', '#c3f4e4'], SAPPHIRE: Tone = ['#1f4fae', '#4a9cf2', '#cfe9ff'], AMETHYST: Tone = ['#5a2fa5', '#9a6cf0', '#e6d6ff']

/** A star with bevelled edges that catch the light from the upper left, and a raised face. */
function cut(r: number, tones: readonly Tone[]) {
  const face = r * .6, parts: string[] = []
  for (let i = 0; i < 10; i++) {
    const edge = (k: number, much: number) => at(k, (k % 2 ? .53 : 1) * much), [ax, ay] = edge(i, r), [bx, by] = edge(i + 1, r)
    // Which way the edge looks: straight up and to the left is bright.
    const tone = tones[Math.ceil(i / 2) % 5 % tones.length], nx = by - ay, ny = ax - bx, lit = .5 + .5 * (-nx * .55 - ny * .83) / Math.hypot(nx, ny)
    const tint = lit > .5 ? shade(tone[1], tone[2], (lit - .5) * 1.7) : shade(tone[0], tone[1], lit * 2)
    parts.push(`<path d="${put([edge(i, r), edge(i + 1, r), edge(i + 1, face), edge(i, face)])}" fill="${tint}" stroke="${tint}" stroke-width=".7"/>`)
    const flat = shade(tone[1], tone[2], i % 2 ? .1 : .46)
    parts.push(`<path d="${put([[0, 0], edge(i, face), edge(i + 1, face)])}" fill="${flat}" stroke="${flat}" stroke-width=".5"/>`)
  }
  return parts.join('') + `<path d="${put([at(9, face * .5), at(0, face * .9), at(0, face * .3)])}" fill="#fff" opacity=".62"/>`
}
const edging = (r: number, color: string, width: number) => `<path d="${star(r)}" fill="${color}" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`
/** A glint with four points. */
const glint = (x: number, y: number, r: number) => { const q = r * .2; return `<path d="${put([[x, y - r], [x + q, y - q], [x + r, y], [x + q, y + q], [x, y + r], [x - q, y + q], [x - r, y], [x - q, y - q]])}" fill="#fff"/>` }
const ring = (n: number, r: number, size: number, fill: string, from = 0) => Array.from({ length: n }, (_, i) => { const a = (from + i * 360 / n - 90) * Math.PI / 180; return `<circle cx="${(Math.cos(a) * r).toFixed(1)}" cy="${(Math.sin(a) * r).toFixed(1)}" r="${size}" fill="${fill}"/>` }).join('')

const picture = (body: string, box = '-60 -60 120 120') => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`)}")`
const JEWELS = [RUBY, AMBER, TOPAZ, SAPPHIRE, AMETHYST]
const NONE = picture(`<path d="${star(43)}" fill="#0d1732" fill-opacity=".16" stroke="#8b9dcc" stroke-opacity=".7" stroke-width="6" stroke-linejoin="round"/>`)
const PLAIN = picture(edging(46, '#7c3f0a', 9) + cut(46, [GOLD]))
const GEM = picture(edging(46, '#241545', 10) + edging(46, '#fff', 3.4) + cut(46, JEWELS) + glint(33, -31, 13))
const METAL = '<defs><linearGradient id="m" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".38" stop-color="#f3b63c"/><stop offset=".68" stop-color="#b06a17"/><stop offset="1" stop-color="#ffdf86"/></linearGradient>' +
  '<radialGradient id="v" cx=".42" cy=".34" r=".75"><stop offset="0" stop-color="#7a43c4"/><stop offset=".6" stop-color="#43207f"/><stop offset="1" stop-color="#1c0b42"/></radialGradient></defs>'
/** A rosette of gold with a border of pearls, velvet inside, and the gem in a golden setting. */
const ROYAL = picture(METAL + `<circle r="58" fill="#2a1003"/>` + ring(20, 51, 8.2, 'url(#m)') + '<circle r="51" fill="url(#m)"/><circle r="46.5" fill="#3a1606"/><circle r="45" fill="url(#v)"/>' +
  Array.from({ length: 20 }, (_, i) => { const a = i * 18 * Math.PI / 180; return `<path d="M0 0L${(Math.cos(a) * 45).toFixed(1)} ${(Math.sin(a) * 45).toFixed(1)}" stroke="#b98cf7" stroke-opacity=".3" stroke-width="1.6"/>` }).join('') +
  ring(20, 51.4, 3, '#fffaf0', 9) + edging(42, '#2a1003', 11) + edging(42, 'url(#m)', 7) + cut(41, JEWELS) + glint(31, -30, 12))
const ART: { [look: number]: string } = { [-1]: NONE, 0: PLAIN, 1: GEM, 2: ROYAL }

function Row({ of, label, big }: { of: readonly (Grade | -1)[]; label: string; big?: Grade }) {
  const stars = of.map((look, i) => <i key={i} data-look={look} style={{ backgroundImage: ART[look], '--i': i } as CSSProperties} />)
  return <span className="hr-stars" data-big={big === undefined ? undefined : big} role="img" aria-label={label}>{big === 2 && <Regalia />}{stars}</span>
}
/** What the stars of the third difficulty lie on when they are handed over: a beam of light, velvet framed in gold, laurels and a crown. */
function Regalia() {
  return <span className="hr-regalia" aria-hidden="true"><b className="hr-beams" /><b className="hr-plaque" style={{ backgroundImage: PLAQUE }} />{[0, 1, 2, 3, 4, 5].map(i => <b key={i} className="hr-glint" style={{ backgroundImage: SPARK }} />)}</span>
}
const SPARK = picture(glint(0, 0, 56) + '<circle r="9" fill="#fff"/>')
/** One side; the other is its mirror image. Leaves grow in pairs along a bent twig, smaller towards its tip. */
function laurel() {
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, a = (112 + t * 98) * Math.PI / 180, x = -118 + Math.cos(a) * 74, y = 6 + Math.sin(a) * 66 * 1.02, turn = a * 180 / Math.PI + 90, s = 1.12 - t * .42
    return [38, -38].map(lean => `<path d="M0 0C6 -6 20 -8 27 0C20 7 6 6 0 0Z" fill="url(#m)" stroke="#6b3a08" stroke-width="1" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(turn + lean).toFixed(1)}) scale(${s.toFixed(2)})"/>`).join('')
  })
  const twig = Array.from({ length: 12 }, (_, i) => { const a = (106 + i * 9.6) * Math.PI / 180; return `${(-118 + Math.cos(a) * 74).toFixed(1)} ${(6 + Math.sin(a) * 67).toFixed(1)}` })
  return `<path d="M${twig.join('L')}" fill="none" stroke="#b06a17" stroke-width="3" stroke-linecap="round"/>` + leaves.join('')
}
const PLAQUE = picture(METAL + `<g>${laurel()}</g><g transform="scale(-1 1)">${laurel()}</g>` +
  // The cushion: a wide octagon with hollow corners, in a double frame.
  ['<g transform="translate(0 6)">', ...([[150, 60, '#2a1003'], [146, 56, 'url(#m)'], [140, 50, '#2a1003'], [138.5, 48.5, 'url(#v)']] as const).map(([w, h, fill]) => `<path d="M${-w + 22} ${-h}H${w - 22}Q${w - 20} ${-h + 20} ${w} ${-h + 22}V${h - 22}Q${w - 20} ${h - 20} ${w - 22} ${h}H${-w + 22}Q${-w + 20} ${h - 20} ${-w} ${h - 22}V${-h + 22}Q${-w + 20} ${-h + 20} ${-w + 22} ${-h}Z" fill="${fill}"/>`),
    '<path d="M-126 -38H126M-126 38H126" stroke="#f3b63c" stroke-opacity=".5" stroke-width="1.4"/>', ...[-1, 1].map(s => `<path d="M${s * 143} -13L${s * 152} 0L${s * 143} 13L${s * 134} 0Z" fill="#4a9cf2" stroke="url(#m)" stroke-width="4" stroke-linejoin="round"/><path d="M${s * 143} -10L${s * 149} 0H${s * 137}Z" fill="#cfe9ff" opacity=".75"/>`), '</g>'].join('') +
  // The crown sits on its upper edge, and a jewel hangs from the lower one.
  '<g transform="translate(0 -56)"><path d="M-34 10L-40 -22L-21 -8L0 -34L21 -8L40 -22L34 10Z" fill="url(#m)" stroke="#5a2c05" stroke-width="3" stroke-linejoin="round"/><path d="M-34 10Q0 18 34 10V3Q0 11 -34 3Z" fill="#b06a17"/>' +
  '<circle cx="-40" cy="-24" r="5" fill="#fffaf0"/><circle cx="40" cy="-24" r="5" fill="#fffaf0"/><circle cy="-37" r="6" fill="#fffaf0"/><circle cy="-6" r="6.5" fill="#e8486b" stroke="#5a2c05" stroke-width="1.6"/><circle cx="-19" cy="-1" r="4.2" fill="#4a9cf2" stroke="#5a2c05" stroke-width="1.3"/><circle cx="19" cy="-1" r="4.2" fill="#35b5a2" stroke="#5a2c05" stroke-width="1.3"/></g>' +
  '<path d="M0 54L11 66L0 82L-11 66Z" fill="#e8486b" stroke="url(#m)" stroke-width="4" stroke-linejoin="round"/><path d="M0 57L8 66L0 68L-8 66Z" fill="#ffc0c6" opacity=".8"/>', '-210 -104 420 192')

const words = (zh: boolean, grade: Grade, n: number) => GRADES[grade].name[zh ? 'zh' : 'en'] + (zh ? ` ${n} 星` : ` ${n} of 3 stars`)
/** In words, one difficulty after the other. */
export const starText = (marks: Marks, locale: Locale) => marks.flatMap((n, g) => (n ? [words(locale === 'zh', g as Grade, n)] : [])).join(locale === 'zh' ? '，' : ', ')
/** The three stars of a level, each in the look of the hardest difficulty that won it. */
export const LevelStars = ({ marks, locale }: { marks: Marks; locale: Locale }) => <Row of={looks(marks)} label={starText(marks, locale) || (locale === 'zh' ? '未通关' : 'Not cleared')} />
/** So many stars on one difficulty; `big` when they have just been won. */
export const Stars = ({ n, grade = 0, big, locale }: { n: number; grade?: Grade; big?: boolean; locale: Locale }) => <Row of={[1, 2, 3].map(i => (i <= n ? grade : -1))} label={words(locale === 'zh', grade, n)} big={big ? grade : undefined} />
/** One star that stands for all of its kind, in front of a number. */
export const StarSign = ({ grade }: { grade: Grade }) => <i className="hr-star" style={{ backgroundImage: ART[grade] }} aria-hidden="true" />

/** Which of the three difficulties to play. All of them are open from the start. `raids` tells whether there are any on the one that is chosen. */
export function GradePicker({ grade, marks, raids, locale, onPick }: { grade: Grade; marks: Marks; raids: boolean; locale: Locale; onPick(g: Grade): void }) {
  const zh = locale === 'zh', { about, calm } = GRADES[grade]
  return <div className="hr-grades" role="group" aria-label={zh ? '难度' : 'Difficulty'}>
    {GRADES.map((g, i) => <button key={g.mark} type="button" data-grade={i} data-act={'grade-' + i} aria-pressed={i === grade} aria-label={g.name[locale] + (marks[i] ? zh ? `，最好 ${marks[i]} 星` : `, best ${marks[i]} of 3 stars` : '')} onClick={() => { if (i !== grade) onPick(i as Grade) }}>
      <strong>{g.name[locale]}</strong><Stars n={marks[i]} grade={i as Grade} locale={locale} /></button>)}
    <p>{(raids ? about : calm ?? about)[locale]}</p>
  </div>
}
