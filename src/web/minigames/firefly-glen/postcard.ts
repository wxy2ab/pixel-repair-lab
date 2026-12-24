// Turns a picture from the album into a postcard to keep.
import { tellEntry } from './glen'
import type { Photo } from './save'
import { fill, SEASONS, UI, VIEWS, type Locale } from './words'

export const clock = (hour: number) => { const m = Math.floor(hour * 60 + .001) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }
export const dateOf = (p: Pick<Photo, 'season' | 'day' | 'hour'>, locale: Locale) => `${SEASONS[p.season][locale]} · ${fill(UI.day, locale, { n: p.day })} · ${clock(p.hour)}`
export const captionOf = (p: Photo, locale: Locale) => p.words ? tellEntry(p.words, locale) : VIEWS[p.season * 2 + (p.hour >= 19 || p.hour < 5.5 ? 1 : 0)][locale]
const load = (src: string) => new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = fail; i.src = src })

export async function postcard(p: Photo, src: string, locale: Locale, town = UI.title[locale], inscription = '', ink = '#26346a'): Promise<string> {
  const picture = await load(src), c = document.createElement('canvas'), W = c.width = 1280, H = c.height = 1010, k = c.getContext('2d')!, pad = 44, h = (W - pad * 2) / 3 * 2
  k.fillStyle = '#fff8e6'; k.fillRect(0, 0, W, H); k.fillStyle = '#e9d8b6'; for (let i = 0; i < 700; i++) k.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5)
  k.imageSmoothingQuality = 'high'; k.drawImage(picture, pad, pad, W - pad * 2, h); k.strokeStyle = '#d8c295'; k.lineWidth = 3; k.strokeRect(pad, pad, W - pad * 2, h)
  const serif = `"Songti SC", "Noto Serif SC", "Source Han Serif SC", Georgia, "Times New Roman", serif`, top = pad + h
  k.fillStyle = '#4a3423'; k.textBaseline = 'alphabetic'; k.font = `600 34px ${serif}`
  // The line of the chronicle, broken where it has to be.
  const words = inscription.trim() || captionOf(p, locale), wide = W - pad * 2 - 170, lines = ['']; for (const w of locale === 'zh' ? [...words] : words.split(/(?<= )/)) { if (k.measureText(lines[lines.length - 1] + w).width > wide && lines.length < 2) lines.push(''); lines[lines.length - 1] += w }
  lines.forEach((l, i) => k.fillText(l.trim(), pad + 4, top + 58 + i * 42, wide)); k.fillStyle = '#9a8061'; k.font = `24px ${serif}`; k.fillText(`${town} · ${dateOf(p, locale)}`, pad + 4, H - 34)
  // A stamp with a firefly.
  const sx = W - pad - 118, sy = top + 22, s = 112; k.fillStyle = '#fffdf6'; k.fillRect(sx, sy, s, s); k.fillStyle = '#fff8e6'; for (let i = 0; i <= 8; i++) for (const [x, y] of [[sx + i * s / 8, sy], [sx + i * s / 8, sy + s], [sx, sy + i * s / 8], [sx + s, sy + i * s / 8]]) { k.beginPath(); k.arc(x, y, 4.6, 0, 7); k.fill() }
  k.fillStyle = ink; k.fillRect(sx + 11, sy + 11, s - 22, s - 22); const light = k.createRadialGradient(sx + 56, sy + 62, 2, sx + 56, sy + 62, 40); light.addColorStop(0, '#fff3a8'); light.addColorStop(.35, '#ffd95a'); light.addColorStop(1, '#ffd95a00'); k.fillStyle = light; k.fillRect(sx + 11, sy + 11, s - 22, s - 22)
  k.fillStyle = '#3f8a4a'; k.beginPath(); k.ellipse(sx + 56, sy + 98, 44, 14, 0, Math.PI, 0); k.fill(); return c.toDataURL('image/jpeg', .9)
}
export function download(src: string, name: string) { const a = document.createElement('a'); a.href = src; a.download = name; document.body.append(a); a.click(); a.remove() }
