// The photographer: takes the small portraits for the radio and the briefings from the figures of the stage. Open `theatre.html?faces`
// to look at all of them; `node games/interstellar-defense/dev/take-faces.mjs` stores them in `src/…/theatre/faces/`. Take them again after
// a face has been changed.
import type { Vec } from '../../../src/web/minigames/interstellar-defense/art/forge'
import { LAMP } from '../../../src/web/minigames/interstellar-defense/art/forge'
import type { Mood } from '../../../src/web/minigames/interstellar-defense/story/types'
import { CREWS, VOICES } from '../../../src/web/minigames/interstellar-defense/story/voices'
import { doing, MOODS } from '../../../src/web/minigames/interstellar-defense/theatre/body'
import { CAST, crew, type Figure } from '../../../src/web/minigames/interstellar-defense/theatre/cast'
import { propOf } from '../../../src/web/minigames/interstellar-defense/theatre/props'
import { finished, Tailor } from '../../../src/web/minigames/interstellar-defense/theatre/tailor'
import { View } from '../../../src/web/minigames/interstellar-defense/theatre/view'
import type { RaceId } from '../../../src/web/minigames/interstellar-defense/types'

const SIZE = 192, FINE = 4, LENS = .36, HALF = .25
interface Sitter { name: string; tone: string; figure: Figure; /** Half the height of the picture in metres, and where its middle is, seen from the middle of the face. */ half: number; up?: number; aside?: number; /** How far the body is turned away, and how much of that the head turns back. */ turn?: number; back?: number; /** From how far above we look, in radians, and how bright it is. */ rise?: number; light?: number; moods?: readonly Mood[] }
const crewOf = (race: RaceId, seed: number, half: number, up: number, more: Partial<Sitter> = {}): Sitter => ({ name: `crew-${race}`, tone: CREWS[race].tone, figure: crew(seed, race), half, up, ...more })
const sitters = (): Sitter[] => [
  { name: 'cendeng', tone: VOICES.cendeng.tone, figure: CAST.cendeng!(), half: .235, up: .0 }, { name: 'xiaohui', tone: VOICES.xiaohui.tone, figure: CAST.xiaohui!(), half: .262, up: .045 }, { name: 'xianzhao', tone: VOICES.xianzhao.tone, figure: CAST.xianzhao!(), half: .27, up: .04, light: .5 },
  { name: 'lingqi', tone: VOICES.lingqi.tone, figure: CAST.lingqi!(), half: .25, up: .0 }, { name: 'shanya', tone: VOICES.shanya.tone, figure: CAST.shanya!(), half: .35, up: .08, light: .55 }, { name: 'laoshan', tone: VOICES.laoshan.tone, figure: CAST.laoshan!(), half: 2.6, up: -.05, turn: .2, rise: .1, light: .85 },
  { name: 'muhou', tone: VOICES.muhou.tone, figure: CAST.muhou!(), half: .55, up: .1 }, { name: 'recruit', tone: VOICES.recruit.tone, figure: CAST.recruit!(), half: .235, up: .0 },
  crewOf('human', 3, .235, .0), crewOf('swarm', 2, .28, .045), crewOf('radiant', 1, .25, .05, { light: .5 }), crewOf('dark', 2, .26, .0), crewOf('meteor', 2, .345, .06, { light: .6 }),
  { name: 'tape', tone: VOICES.tape.tone, figure: propOf('recorder')!, half: .34, up: .06, turn: .36, back: 0, rise: .22, moods: ['calm'] }, { name: 'narrator', tone: VOICES.narrator.tone, figure: propOf('logbook')!, half: .24, turn: .3, back: 0, rise: .7, moods: ['calm'] },
]
const mixed = (a: number, b: number, t: number) => [16, 8, 0].reduce((sum, s) => sum + (Math.round((a >> s & 255) * (1 - t) + (b >> s & 255) * t) << s), 0)

/** Takes all pictures and shows them, large and as small as they are on the radio. */
export async function studio(root: HTMLElement, ask: URLSearchParams) {
  const canvas = document.createElement('canvas'), only = ask.get('faces')?.split(',').filter(Boolean) ?? [], faces: Record<string, string> = {}
  const view = new View(canvas, 3, { key: { at: [-1.5, 1.7, 2.7], to: [0, 0, 0], wide: 1.1, reach: 14, color: 0xffecd2, power: 5.2 }, sky: [0xa9bbe0, .78], ground: [0x7a6a62, .5], haze: [0x101a33, 1], glow: [0, 0], glowWay: [1, 0, 0], air: [60, .001], rim: [0xc4d6ff, 1.5], rimWay: [.6, .45, -1], dark: 0, bloom: .3 })
  view.engine.setSize(SIZE * FINE, SIZE * FINE); view.air()
  for (const { name, tone, figure, half, up = 0, aside = 0, turn = .36, back = .8, rise = .04, light = 1, moods = MOODS } of sitters()) {
    if (only.length && !only.some(q => name.startsWith(q))) continue
    // Everybody is brought to the same size, so that the light and the cloth behind him are the same for a stone and for a mountain.
    const size = HALF / half, far = HALF / Math.tan(LENS / 2), color = parseInt(tone.slice(1), 16), puppet = view.puppet(figure, 'face.' + name, figure.colors ?? [0x5d8bbd, 0x9fd4ff], 5)
    // The cloth is in the colour of his words, bright in the middle.
    const f = new Tailor(), steps = Array.from({ length: 33 }, (_, k) => (k / 16 - 1) * 1.1)
    f.shaped((x, _y, z) => { const y = -z, c = Math.cos(rise), s = Math.sin(rise); return [x, y * c - .95 * s, -y * s - .95 * c] }, () => f.sheet(LAMP, .1, steps, steps, () => 0, (x, z) => mixed(mixed(0x0b1226, color, .52), 0x0a1020, Math.min(1, Math.hypot(x, z + .1) / .52) ** 1.2)))
    const cloth = view.scenery('cloth', finished(f, null, { cell: 9, ground: false }), { shadows: false, rim: 0 })
    for (const mood of moods) {
      // A little more than on the stage: these pictures are small. Only a grave face would look angry.
      const d = doing(5), much = mood === 'grave' ? .78 : 1.28; d.now = 2.1; d.mood = MOODS.map(m => (m === mood ? much : 0) + (m === 'calm' ? 1 - much : 0)); d.yaw = -turn * back; d.pitch = .02; if (mood === 'glad') d.mouth = .34
      const shot = () => {
        // First where the face is when it holds itself like this, then the picture of it.
        const yaw = Math.PI / 2 + turn, c = Math.cos(yaw), s = Math.sin(yaw); puppet.show(d, 0, 0, 0, yaw, size)
        const a = figure.face ? puppet.body.spot(figure.face.bone, figure.face.at) : [0, puppet.top * .5, 0] as Vec
        puppet.show(d, -(c * a[0] - s * a[2]) * size, -a[1] * size, -(s * a[0] + c * a[2]) * size, yaw, size)
        view.look([aside * size, up * size + Math.sin(rise) * far, Math.cos(rise) * far], [aside * size, up * size, 0]); view.lens(LENS, 1); view.light(light); view.begin(); view.finish(2.1, []); view.render()
      }
      for (let k = 0; k < 400; k++) { shot(); if (view.ready && k > 3) break; await new Promise(done => setTimeout(done, 16)) }
      shot()
      // Made four times too large and brought down in two steps, so that every line is clean.
      const small = [2, 1].reduce<HTMLCanvasElement>((from, n) => { const to = document.createElement('canvas'); to.width = to.height = SIZE * n; const g = to.getContext('2d')!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, SIZE * n, SIZE * n); return to }, canvas)
      faces[`${name}-${mood}`] = small.toDataURL('image/webp', .88)
    }
    cloth.dispose(); puppet.dispose()
  }
  root.innerHTML = `<main style="padding:12px;display:grid;gap:6px;font:12px system-ui;height:100%;overflow:auto;box-sizing:border-box">${[...new Set(Object.keys(faces).map(k => k.replace(/-[a-z]+$/, '')))].map(name => `<div style="display:flex;gap:6px;align-items:end"><b style="width:86px">${name}</b>${[120, 44].map(px => Object.entries(faces).filter(([k]) => k.replace(/-[a-z]+$/, '') === name).map(([k, src]) => `<img src="${src}" title="${k}" width="${px}" height="${px}" style="border-radius:${px > 50 ? 10 : 8}px">`).join('')).join('')}</div>`).join('')}</main>`
  Object.assign(window, { faces }); document.body.dataset.ready = 'faces'
}
