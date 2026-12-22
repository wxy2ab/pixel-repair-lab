// What floats over the valley as part of the page: wishes, plans, small feelings, names and numbers.
import { drawing, type IconName } from '../icons'
import { folkById, hallNeeds, hallOpen, nameOf, nextLevel, type Feel, type Glen, type Wish } from '../glen'
import type { MiracleId } from '../tales'
import { fill, GUESTS, MIRACLE_WORDS, UI, WORK_WORDS, type Locale } from '../words'
import { BOARD, plotById, FIELDS, ROOMS, ROOT_GATE, TREE, type XZ } from '../world'
import type { Stage } from './stage'

export type Tap = { kind: 'wish' | 'board' | 'site' | 'guest' | 'tree' | 'gate' | 'hall'; id: string | number }
type Place = { x: number; y: number; z: number }
type Mark = { node: HTMLElement; at(): Place | null; /** Stays at the edge of the picture and points the way. */ edge: boolean; below: boolean; half: number; x: number; y: number; inner: string; label: string }
type Mood = { node: HTMLElement; who: number; at: Place; age: number; life: number }
const FEEL: Readonly<Record<Feel, IconName>> = { heart: 'heart', note: 'note', idea: 'idea', sweat: 'sweat', cross: 'cross', zzz: 'zzz', star: 'star', food: 'food', leaf: 'leaf' }

export class Marks {
  private readonly marks = new Map<string, Mark>(); private readonly moods: Mood[] = []; private hidden = false
  constructor(private readonly host: HTMLElement, private readonly stage: Stage, private readonly tap: (tap: Tap) => void) {}
  private put(key: string, tag: 'button' | 'span', kind: string, tap: Tap | null, at: Mark['at'], look: { inner: string; label: string; data?: Record<string, string>; style?: Record<string, string> }, options: { edge?: boolean; below?: boolean; half?: number } = {}) {
    let m = this.marks.get(key)
    if (!m) {
      const node = document.createElement(tag); node.className = 'fg-mark fg-' + kind; if (node instanceof HTMLButtonElement) node.type = 'button'; if (tap) node.addEventListener('click', () => this.tap(tap)); else node.setAttribute('aria-hidden', 'true'); node.style.visibility = 'hidden'; this.host.append(node)
      m = { node, at, edge: !!options.edge, below: !!options.below, half: options.half ?? 24, x: 0, y: 0, inner: '', label: '' }; this.marks.set(key, m)
    }
    m.at = at; if (m.inner !== look.inner) { m.inner = look.inner; m.node.innerHTML = look.inner; if (kind === 'hall' || kind === 'name') m.half = m.node.offsetWidth / 2 + (kind === 'hall' ? 3 : 1) } if (tap && m.label !== look.label) { m.label = look.label; m.node.setAttribute('aria-label', look.label); m.node.title = look.label }
    for (const [k, v] of Object.entries(look.data ?? {})) if (m.node.dataset[k] !== v) m.node.dataset[k] = v
    for (const [k, v] of Object.entries(look.style ?? {})) if (m.node.style.getPropertyValue(k) !== v) m.node.style.setProperty(k, v)
    this.seen.add(key)
  }
  private readonly seen = new Set<string>()
  /** Brings the marks up to date; a few times a second is enough. */
  sync(g: Glen, view: { locale: Locale; chosen: number; wish: number; quiet: boolean; hints: boolean }) {
    const { stage } = this, { locale } = view, ground = (p: XZ, y: number) => ({ x: p.x, y: Math.max(0, stage.heightAt(p.x, p.z)) + y, z: p.z }); this.seen.clear(); this.hidden = view.quiet
    if (!view.quiet) {
      for (const w of g.wishes) if (w.open) {
        const f = folkById(g, w.who), left = w.needs.filter(n => !w.got.includes(n)); if (!f) continue
        this.put('w' + w.id, 'button', 'wish', { kind: 'wish', id: w.id }, () => this.over(w), { inner: `<i></i><b>${left.map(n => `<s data-kind="${n}">${drawing(n, left.length > 1 ? 19 : 25)}</s>`).join('')}</b>${w.story ? `<em>${drawing('heart', 13)}</em>` : ''}`, label: `${nameOf(f, locale)} · ${UI[w.story ? 'promise' : 'wish'][locale]} · ${left.map(n => MIRACLE_WORDS[n].name[locale]).join(' + ')}`, data: { kind: left[0], id: String(w.id), story: String(!!w.story), open: String(view.wish === w.id) }, style: { '--left': Math.max(0, Math.min(1, (w.until - g.t) / 480)).toFixed(2) } }, { edge: true, half: left.length > 1 ? 32 : 26 })
      }
      if (g.guest && !g.guest.answer) { const at = stage.visitor; if (at.r) this.put('guest', 'button', 'call', { kind: 'guest', id: g.guest.id }, () => { const v = stage.visitor; return v.r ? { x: v.x, y: v.y + v.r + .5, z: v.z } : null }, { inner: drawing('guest', 25), label: GUESTS[g.guest.id].name[locale], data: { tone: 'guest' } }, { edge: true }) }
      if (g.site) { const s = g.site, p = plotById.get(s.plot) ?? FIELDS.find(f => f.id === s.plot) ?? BOARD; this.put('site', 'button', 'site', { kind: 'site', id: s.work }, () => ground(p, 3.6), { inner: `${drawing('build', 17)}<u></u>`, label: fill(UI.site, locale, { n: WORK_WORDS[s.work].name[locale] }), style: { '--done': Math.min(1, s.done / s.need).toFixed(2) } }, { half: 30 }) }
      else if (g.offers.length) this.put('board', 'button', 'call', { kind: 'board', id: '' }, () => ground(BOARD, 2.5), { inner: drawing('build', 23), label: UI.board[locale], data: { tone: 'board' } })
      if (nextLevel(g) && g.glow >= nextLevel(g) - g.fed) this.put('tree', 'button', 'call', { kind: 'tree', id: '' }, () => ground(TREE, 6.4), { inner: drawing('glow', 25), label: UI.give[locale], data: { tone: 'tree' } })
      if (g.gate) for (const r of ROOMS) {
        const open = hallOpen(g, r.id), state = g.halls[r.id], need: IconName = !open ? 'lock' : state === 0 ? 'lamp' : state === 1 ? hallNeeds(g, r.id)[0] ?? 'check' : state === 2 ? 'walk' : 'check'
        this.put('r' + r.id, 'button', 'hall', { kind: 'hall', id: r.id }, () => ({ x: r.x, y: r.y + r.h - .4, z: 21.4 }), { inner: `<s data-kind="${need}">${drawing(need, 18)}</s><span>${r.name[locale]}</span>`, label: r.name[locale] + (open && state < 2 ? ' · ' + (state ? hallNeeds(g, r.id) : ['lamp' as const]).map(n => MIRACLE_WORDS[n].name[locale]).join(' + ') : ''), data: { state: open ? String(state) : 'shut' } }, { below: true, half: 48 })
      }
      if (g.gate && g.known.includes('lamp') && ROOMS.some(r => hallOpen(g, r.id) && g.halls[r.id] < 2) && view.hints) this.put('gate', 'button', 'call', { kind: 'gate', id: '' }, () => ground(ROOT_GATE, 3), { inner: drawing('under', 23), label: UI.under[locale], data: { tone: 'gate' } })
    }
    const near = stage.distance < 25 && !view.quiet ? g.folk.filter(f => stage.above(f.id)?.shown).sort((a, b) => stage.awayFromCentre(a.id) - stage.awayFromCentre(b.id)).slice(0, 7).map(f => f.id) : []; if (view.chosen && !near.includes(view.chosen)) near.push(view.chosen)
    for (const id of near) { const f = folkById(g, id); if (f) this.put('n' + id, 'span', 'name', null, () => { const a = stage.above(id); return a?.shown ? { x: a.x, y: a.foot, z: a.z + .1 } : null }, { inner: nameOf(f, locale), label: '', data: { chosen: String(id === view.chosen) } }) }
    for (const [key, m] of this.marks) if (!this.seen.has(key)) { m.node.remove(); this.marks.delete(key) }
  }
  private over(w: Wish): Place | null { const a = this.stage.above(w.who); return a?.shown ? { x: a.x, y: a.y + .28, z: a.z } : { x: w.x, y: Math.max(0, this.stage.heightAt(w.x, w.z)) + 2, z: w.z } }
  /** Puts everything where it belongs in the picture that has just been drawn. */
  place(dt: number) {
    const { stage } = this, room = stage.room, cx = (room.x0 + room.x1) / 2, cy = (room.y0 + room.y1) / 2, live: Mark[] = []
    for (const m of this.marks.values()) {
      const at = m.below === stage.isBelow || !m.edge && m.node.tagName === 'SPAN' ? m.at() : null, p = at && stage.project(at.x, at.y, at.z); if (!p || !m.edge && (!p.on || p.x < -60 || p.y < -40 || p.x > stage.size.w + 60 || p.y > stage.size.h + 40)) { if (m.node.style.visibility !== 'hidden') m.node.style.visibility = 'hidden'; continue }
      let x = p.on ? p.x : stage.size.w - p.x, y = p.on ? p.y : stage.size.h * 2
      if (m.edge) {
        const x0 = room.x0 + m.half + 4, x1 = room.x1 - m.half - 4, y0 = room.y0 + 54, y1 = room.y1 - 10, out = x < x0 - 14 || x > x1 + 14 || y < y0 - 20 || y > y1 + 14
        if (out) { const dx = x - cx, dy = y - cy, k = Math.min(1, dx ? ((dx > 0 ? x1 : x0) - cx) / dx : 9, dy ? ((dy > 0 ? y1 : y0) - cy) / dy : 9); m.node.style.setProperty('--turn', Math.atan2(dy, dx).toFixed(2) + 'rad'); x = cx + dx * k; y = cy + dy * k } else { x = Math.max(x0, Math.min(x1, x)); y = Math.max(y0, Math.min(y1, y)) }
        if ((m.node.dataset.away === 'true') !== out) m.node.dataset.away = String(out)
      }
      m.x = x; m.y = y; live.push(m)
    }
    // Bubbles make room for each other.
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.node.tagName === 'SPAN' || b.node.tagName === 'SPAN') continue; const dx = b.x - a.x, need = (a.half + b.half) * .94; if (Math.abs(dx) < need && Math.abs(b.y - a.y) < 44) { const push = (need - Math.abs(dx)) / 2 * (dx < 0 || !dx && a.node.offsetLeft > b.node.offsetLeft ? -1 : 1); a.x -= push; b.x += push } }
    // Names of people who stand together move apart as well.
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.node.tagName !== 'SPAN' || b.node.tagName !== 'SPAN') continue; const dx = b.x - a.x, need = a.half + b.half; if (Math.abs(dx) < need && Math.abs(b.y - a.y) < 21) { const push = (need - Math.abs(dx)) / 2 * (dx < 0 ? -1 : 1); a.x -= push; b.x += push } }
    for (const m of live) { m.node.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`; if (m.node.style.visibility !== 'visible') m.node.style.visibility = 'visible' }
    for (let i = this.moods.length - 1; i >= 0; i--) {
      const m = this.moods[i]; m.age += dt; if (m.age > m.life) { m.node.remove(); this.moods.splice(i, 1); continue }
      const a = m.who ? stage.above(m.who) : null; if (a) m.at = a; const p = stage.project(m.at.x, m.at.y + .15, m.at.z); m.node.style.visibility = p.on && !this.hidden && (!a || a.shown && a.below === stage.isBelow) ? 'visible' : 'hidden'; m.node.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`
    }
  }
  /** A feeling that rises over somebody's head. */
  feel(who: number, icon: Feel) { if (this.moods.length > 13 || this.moods.some(m => m.who === who && m.age < .5)) return; const at = this.stage.above(who); if (at) this.rise('fg-mood', drawing(FEEL[icon], 20), who, at, 1.7).dataset.icon = icon }
  /** Words that rise from a place and fade, such as light coming back. */
  float(at: Place, inner: string) { if (this.moods.length < 18) this.rise('fg-float', inner, 0, at, 1.5) }
  private rise(kind: string, inner: string, who: number, at: Place, life: number) { const node = document.createElement('span'); node.className = 'fg-mark ' + kind; node.setAttribute('aria-hidden', 'true'); node.innerHTML = `<i>${inner}</i>`; this.host.append(node); this.moods.push({ node, who, at: { ...at }, age: 0, life }); return node }
  dispose() { this.host.replaceChildren(); this.marks.clear(); this.moods.length = 0 }
}
/** Which miracles a wish still needs. */
export const missing = (w: Wish): MiracleId[] => w.needs.filter(n => !w.got.includes(n))
