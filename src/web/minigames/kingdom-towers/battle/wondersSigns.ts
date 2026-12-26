// The sign over each place of a wonder: what it is, whether it can be used, how far it is with getting ready, or how long it will still
// wait. The page draws it, so that it stays sharp and as large as a finger from every height; its looks are those of the older game.
import { signOf, standing, type SignState } from '../../hero-towers/wonderStatus'
import type { WonderWorks } from '../../hero-towers/wonderWorks'
import type { Spot as Seen } from '../scene/eye'
import { hue } from './wondersKit'
import type { Site } from './wondersProps'
import { hypot, min, type World } from './world'

const SVG = 'http://www.w3.org/2000/svg', STAR = 'M12 3l2.600 5.700 6.200.700-4.600 4.200 1.300 6.100L12 16.600l-5.500 3.100 1.300-6.100L3.200 9.400l6.200-.700z'
interface Sign { el: HTMLDivElement; path: SVGPathElement; count: HTMLSpanElement; state: SignState; ring: number; text: string; x: number; y: number; on: boolean; star: boolean; chosen: boolean }
export class WonderSigns {
  private readonly signs: (Sign | null)[]; private next = 0; private readonly at: Seen = { x: 0, y: 0, visible: false, far: 0 }
  constructor(private readonly w: World, private readonly works: WonderWorks, private readonly sites: readonly Site[]) {
    const overlay = w.fx.domes.plain ? null : w.words.overlay, tone = '#' + hue(works.def).toString(16).padStart(6, '0')
    this.signs = sites.map(({ spot }) => {
      if (!overlay) return null; const el = document.createElement('div'), svg = document.createElementNS(SVG, 'svg'), path = document.createElementNS(SVG, 'path'), count = document.createElement('span')
      el.className = 'ht-wonder'; el.style.setProperty('--w', tone); svg.setAttribute('viewBox', '0 0 24 24'); path.setAttribute('d', signOf(works, spot)); svg.append(path); el.append(svg, count); el.style.display = 'none'; overlay.append(el)
      return { el, path, count, state: 'ready', ring: 1, text: '', x: 0, y: 0, on: false, star: false, chosen: false }
    })
  }
  state(k: number): SignState { return this.signs[k]?.state ?? standing(this.works, this.sites[k].spot).state }
  frame(chosen: number) {
    const { w, works } = this, fresh = w.now >= this.next; if (fresh) this.next = w.now + .12
    this.sites.forEach(({ spot, top }, k) => {
      const sign = this.signs[k]; if (!sign) return; const { el } = sign, on = k === chosen
      if (on !== sign.chosen) { sign.chosen = on; el.toggleAttribute('data-on', on) }
      if (fresh) {
        const { state, ring, text } = standing(works, spot); if (state !== sign.state || !el.dataset.state) el.dataset.state = sign.state = state
        if (!spot.mark && works.solved && !sign.star) { sign.star = true; sign.path.setAttribute('d', STAR) }
        if (Math.abs(ring - sign.ring) > .008) { sign.ring = ring; el.style.setProperty('--k', ring.toFixed(3)) } if (text !== sign.text) sign.count.textContent = sign.text = text
      }
      const at = w.eye.screenOf(spot.x, min(3.3, top) + .85, spot.z, this.at), seen = at.visible && !spot.gone && !works.spent(spot); sign.x = at.x; sign.y = at.y
      if (seen !== sign.on) { sign.on = seen; el.style.display = seen ? '' : 'none' }
      // `translate`, not `transform`: the pulse of a sign scales it, and would scale its place along.
      if (seen) el.style.translate = `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px`
    })
  }
  /** The sign under the pointer, or -1. */
  hit(x: number, y: number, reach: number) { let best = -1, near = reach; this.signs.forEach((s, k) => { if (!s?.on) return; const d = hypot(s.x - x, s.y - y); if (d < near) { near = d; best = k } }); return best }
  dispose() { for (const s of this.signs) s?.el.remove() }
}
