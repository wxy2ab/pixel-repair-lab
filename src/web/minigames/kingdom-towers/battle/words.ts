// Everything that is written over the battlefield: gold that rises from a fallen enemy, names of skills, what a boss shouts, and the
// tags on whatever wants to be tapped. The page draws the letters; this only tells them where to be.
import type { Eye, Spot } from '../scene/eye'

interface Word { el: HTMLSpanElement; x: number; y: number; z: number; from: number; seconds: number; rise: number; pop: number; gold: number }
interface Bubble { el: HTMLDivElement; from: number; who: () => { x: number; y: number; z: number } | null }
const SECONDS = 2.9
export class Words {
  private readonly pool: Word[] = []; private readonly bubbles = new Map<number, Bubble>(); private readonly tags = new Map<string, { el: HTMLDivElement; used: boolean; said: string }>()
  private now = 0; private readonly at: Spot = { x: 0, y: 0, visible: false, far: 0 }
  constructor(readonly overlay: HTMLElement | null, private readonly eye: Eye) {}
  /** A word that rises from a spot. `kind` is its style on the page; `pop` lets it jump out large first. */
  say(text: string, kind: string, x: number, y: number, z: number, seconds = 1, { rise = 1.1, pop = 0, gold = 0 }: { rise?: number; pop?: number; gold?: number } = {}) {
    if (!this.overlay || !text) return
    let word = this.pool.find(w => w.seconds <= 0)
    if (!word) {
      if (this.pool.length < 40) { const el = document.createElement('span'); this.overlay.appendChild(el); this.pool.push(word = { el, x: 0, y: 0, z: 0, from: 0, seconds: 0, rise: 0, pop: 0, gold: 0 }) }
      else word = this.pool.reduce((a, b) => a.from + a.seconds < b.from + b.seconds ? a : b)
    }
    word.el.className = 'ht-float ' + kind; word.el.textContent = text; Object.assign(word, { x, y, z, from: this.now, seconds, rise, pop, gold })
  }
  /** Gold for a fallen enemy. What falls close by at nearly the same time is added up instead of piling words upon words. */
  gold(amount: number, x: number, y: number, z: number, boss = false) {
    if (!boss) for (const w of this.pool) if (w.seconds > 0 && w.gold && this.now - w.from < .35 && (w.x - x) ** 2 + (w.z - z) ** 2 < 2.9) { w.gold += amount; w.el.textContent = '+' + w.gold; w.pop = .35; w.from = Math.max(w.from, this.now - .12); return }
    this.say('+' + amount, boss ? 'ht-gold ht-big' : 'ht-gold', x, y, z, boss ? 1.6 : .9, { gold: boss ? 0 : amount, pop: boss ? .8 : 0 })
  }
  /** What a boss says. It stays over his head while he walks on. */
  speak(id: number, text: string, last: boolean, who: Bubble['who']) {
    if (!this.overlay || !text) return
    this.bubbles.get(id)?.el.remove(); const el = document.createElement('div'); el.className = 'ht-bubble' + (last ? ' ht-bubble-final' : ''); el.textContent = text; this.overlay.appendChild(el); this.bubbles.set(id, { el, from: this.now, who })
  }
  /** A tag that stands over something for as long as it is asked for in every frame. */
  tag(key: string, kind: string, text: string, x: number, y: number, z: number) {
    if (!this.overlay) return
    let tag = this.tags.get(key); if (!tag) { const el = document.createElement('div'); this.overlay.appendChild(el); this.tags.set(key, tag = { el, used: true, said: '' }) }
    tag.used = true; const said = kind + '|' + text; if (tag.said !== said) { tag.said = said; tag.el.className = kind; tag.el.textContent = text }
    const s = this.eye.screenOf(x, y, z, this.at); tag.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%)`; tag.el.style.display = s.visible ? '' : 'none'
  }
  frame(now: number) {
    this.now = now
    for (const w of this.pool) {
      if (w.seconds <= 0) continue
      const t = (now - w.from) / w.seconds; if (t >= 1 || t < 0) { w.seconds = 0; w.gold = 0; w.el.style.opacity = '0'; continue }
      const s = this.eye.screenOf(w.x, w.y + w.rise * (now - w.from) * (1 - t * .35), w.z, this.at), grow = 1 + w.pop * Math.max(0, 1 - (now - w.from) / .16) ** 2
      w.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -50%) scale(${grow.toFixed(3)})`; w.el.style.opacity = s.visible ? String(Math.min(1, (1 - t) * 2.6, (now - w.from) * 14 + .2)) : '0'
    }
    for (const [id, b] of this.bubbles) {
      const t = now - b.from, at = b.who(); if (t > SECONDS || !at) { b.el.remove(); this.bubbles.delete(id); continue }
      const s = this.eye.screenOf(at.x, at.y, at.z, this.at), grow = Math.min(1, .6 + t * 3); b.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -100%) scale(${grow.toFixed(3)})`; b.el.style.opacity = s.visible ? String(Math.min(1, t / .2, (SECONDS - t) / .4)) : '0'
    }
    for (const [key, tag] of this.tags) if (tag.used) tag.used = false; else { tag.el.remove(); this.tags.delete(key) }
  }
  dispose() { for (const w of this.pool) w.el.remove(); for (const b of this.bubbles.values()) b.el.remove(); for (const t of this.tags.values()) t.el.remove(); this.pool.length = 0; this.bubbles.clear(); this.tags.clear() }
}
