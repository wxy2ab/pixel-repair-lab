// What floats over the town as part of the page: wishes, plans, small feelings, names and numbers.
import { drawing, SEASON_ICONS, type IconName } from '../icons'
import { blessRoom, canCall, canForm, canPray, folkById, giftOpen, hallNeeds, hallOpen, mainNeeds, nameOf, nextLevel, offers, opens, siteRoom, slotOpen, starPrice, stands, uncarved, workName, type Feel, type Glen, type Wish } from '../glen'
import { GODS } from '../gods'
import { isleById } from '../isles'
import { isLoft } from '../lofts'
import { FORMS, omenLevel, omenLight, OMENS } from '../omens'
import type { MiracleId } from '../tales'
import { wishById } from '../wishes'
import { fill, GUESTS, MAIN_WORDS, MIRACLE_WORDS, UI, WORK_WORDS, type Locale } from '../words'
import { COATS, decoById, isSpan, MAIN_IDS } from '../works'
import { BOARD, plotById, ROOMS, ROOT_GATE, SLOTS, TREE, type LandId, type MainId, type XZ } from '../world'
import type { Stage } from './stage'
import { siteSpot } from './town'

export type Tap = { kind: 'house' | 'wish' | 'board' | 'site' | 'guest' | 'tree' | 'gate' | 'hall' | 'main' | 'span' | 'boat' | 'slot' | 'omen' | 'god'; id: string | number }
type Place = { x: number; y: number; z: number; /** The ground below something tall: the mark comes down as far as it must to stay in the picture. */ foot?: number }
type Mark = { node: HTMLElement; at(): Place | null; /** Stays at the edge of the picture and points the way. */ edge: boolean; below: boolean; /** Half its width, and how far it reaches up from its place. */ half: number; tall: number; x: number; y: number; inner: string; label: string }
type Mood = { node: HTMLElement; who: number; at: Place; age: number; life: number }
/** Half the width of the bar that shows how far a building is; it is shorter where little room is left for it. */
const BAR = 43
const FEEL: Readonly<Record<Feel, IconName>> = { heart: 'heart', note: 'note', idea: 'idea', sweat: 'sweat', cross: 'cross', zzz: 'zzz', star: 'star', food: 'food', leaf: 'leaf' }

/** Whether two marks are at the same height, so that one of them has to step aside. */
const meet = (a: Mark, b: Mark) => b.y - a.y < b.tall && a.y - b.y < a.tall

export class Marks {
  private readonly marks = new Map<string, Mark>(); private readonly moods: Mood[] = []; private hidden = false
  constructor(private readonly host: HTMLElement, private readonly stage: Stage, private readonly tap: (tap: Tap) => void) {}
  private put(key: string, tag: 'button' | 'span', kind: string, tap: Tap | null, at: Mark['at'], look: { inner: string; label: string; data?: Record<string, string>; style?: Record<string, string> }, options: { edge?: boolean; below?: boolean; half?: number; tall?: number } = {}) {
    let m = this.marks.get(key)
    if (!m) {
      const node = document.createElement(tag); node.className = 'fg-mark fg-' + kind; if (node instanceof HTMLButtonElement) node.type = 'button'; if (tap) node.addEventListener('click', () => this.tap(tap)); else node.setAttribute('aria-hidden', 'true'); node.style.visibility = 'hidden'; this.host.append(node)
      m = { node, at, edge: !!options.edge, below: !!options.below, half: options.half ?? 24, tall: options.tall ?? 44, x: 0, y: 0, inner: '', label: '' }; this.marks.set(key, m)
    }
    m.at = at; if (m.inner !== look.inner) { m.inner = look.inner; m.node.innerHTML = look.inner; if (kind === 'hall' || kind === 'name') m.half = m.node.offsetWidth / 2 + (kind === 'hall' ? 3 : 1) } if (tap && m.label !== look.label) { m.label = look.label; m.node.setAttribute('aria-label', look.label); m.node.title = look.label }
    for (const [k, v] of Object.entries(look.data ?? {})) if (m.node.dataset[k] !== v) m.node.dataset[k] = v
    for (const [k, v] of Object.entries(look.style ?? {})) if (m.node.style.getPropertyValue(k) !== v) m.node.style.setProperty(k, v)
    this.seen.add(key)
  }
  private readonly seen = new Set<string>()
  /** The round buttons at the right. A bubble that points beyond the edge stays clear of them. */
  private wall: { x0: number; y0: number; y1: number } | null = null
  /** The line of advice over the miracles, which bubbles at the lower edge stay above. */
  private sill: { x0: number; x1: number; y: number } | null = null
  /** Brings the marks up to date; a few times a second is enough. */
  sync(g: Glen, view: { locale: Locale; chosen: number; wish: number; quiet: boolean; sky: boolean; hints: boolean; /** Shows every corner that can be decorated. */ corners: boolean }) {
    const { stage } = this, { locale } = view, ground = (p: XZ, y: number) => ({ x: p.x, y: Math.max(0, stage.heightAt(p.x, p.z)) + y, z: p.z }); this.seen.clear(); this.hidden = view.quiet; for (const m of this.marks.values()) if (m.tall < 44) m.half = m.node.offsetWidth / 2 + 1; this.host.toggleAttribute('data-whole', stage.whole)
    const box = this.host.closest('.firefly-glen'), side = box?.querySelector<HTMLElement>('.fg-side'), tip = box?.querySelector<HTMLElement>('.fg-hint, .fg-watch > p'), bar = tip?.offsetParent as HTMLElement | null; this.sill = tip && bar && tip.offsetHeight ? { x0: bar.offsetLeft + tip.offsetLeft, x1: bar.offsetLeft + tip.offsetLeft + tip.offsetWidth, y: bar.offsetTop + tip.offsetTop } : null; this.wall = side?.offsetHeight ? { x0: side.offsetLeft, y0: side.offsetTop, y1: side.offsetTop + side.offsetHeight } : null
    // The invitation stays available throughout the visit, even when just watching or underground.
    const here = view.sky && stage.showing >= 0 ? g.gods.visit : null
    if (here) this.put(stage.isBelow ? 'god-below' : 'god', 'button', 'call', { kind: 'god', id: here.god }, () => ({ x: TREE.x, y: stage.town.tree.full + 14, z: TREE.z }), { inner: drawing(SEASON_ICONS[here.god], 27), label: fill(UI.visitSee, locale, { n: GODS[here.god].name[locale] }), data: { tone: 'god', season: String(here.god) } }, { edge: true, below: stage.isBelow })
    if (!view.quiet) {
      for (const w of g.wishes) if (w.open) {
        const f = folkById(g, w.who), left = w.needs.filter(n => !w.got.includes(n)), def = wishById.get(w.def), asks: readonly IconName[] = left.length ? left : def?.gift ? [def.gift[0]] : [def?.coat ? 'paint' : 'deco'], names = left.length ? left.map(n => MIRACLE_WORDS[n].name[locale]).join(' + ') : def?.gift ? UI[def.gift[0]][locale] : def?.deco ? decoById.get(def.deco)!.name[locale] : def?.coat ? COATS[def.coat - 1].name[locale] : ''; if (!f) continue
        this.put('w' + w.id, 'button', 'wish', { kind: 'wish', id: w.id }, () => this.over(w), { inner: `<i></i><b>${asks.map(n => `<s data-kind="${n}">${drawing(n, asks.length > 1 ? 19 : 25)}</s>`).join('')}</b>${w.story || w.dream ? `<em>${drawing(w.dream ? 'star' : 'heart', 13)}</em>` : ''}`, label: `${nameOf(f, locale)} · ${UI[w.dream ? 'dream' : w.story ? 'promise' : 'wish'][locale]} · ${names}`, data: { kind: asks[0], id: String(w.id), story: String(!!w.story || !!w.dream), open: String(view.wish === w.id) }, style: { '--left': Math.max(0, Math.min(1, (w.until - g.t) / 480)).toFixed(2) } }, { edge: true, half: asks.length > 1 ? 32 : 26 })
      }
      if (g.guest && !g.guest.answer) { const at = stage.visitor; if (at.r) this.put('guest', 'button', 'call', { kind: 'guest', id: g.guest.id }, () => { const v = stage.visitor; return v.r ? { x: v.x, y: v.y + v.r + .5, z: v.z } : null }, { inner: drawing('guest', 25), label: GUESTS[g.guest.id].name[locale], data: { tone: 'guest' } }, { edge: true }) }
      for (const s of g.sites) { const p = siteSpot(s), up = s.tier > 1, floor = !!s.loft && isLoft(s.loft); this.put('s' + s.plot, 'button', 'site', { kind: 'site', id: s.plot }, () => floor ? this.roof(s.plot) : ground(p, isSpan(s.work) ? 1.6 : 3.6), { inner: `${drawing(up ? 'up' : 'build', 17)}<u></u>`, label: fill(up ? UI.raising : UI.site, locale, { n: workName(s.work)[locale] }), style: { '--done': Math.min(1, s.done / s.need).toFixed(2) } }, { half: BAR, tall: 32 }) }
      if (g.offers.length && g.sites.length < siteRoom(g)) this.put('board', 'button', 'call', { kind: 'board', id: '' }, () => ground(BOARD, 2.5), { inner: drawing('build', 23), label: UI.board[locale], data: { tone: 'board' } })
      // An isle that has come close waits for its bridge.
      const isle = g.near && isleById.get(g.near as Exclude<LandId, 'glen'>); if (isle && g.near && !opens(g, g.near) && !g.sites.some(s => s.work === isle.span)) this.put('span', 'button', 'call', { kind: 'span', id: isle.span }, () => ground(isle.from, 2.4), { inner: drawing('span', 25), label: WORK_WORDS[isle.span].name[locale], data: { tone: 'span' } }, { edge: true })
      for (const id of MAIN_IDS) { const left = mainNeeds(g, id) - (g.given[id] ?? 0); if (stands(g, id) && left > 0 && g.glow >= left) this.main(id, 'glow', fill(UI.mainReady, locale, { n: MAIN_WORDS[id].name[locale] })) }
      if (stands(g, 'temple') && blessRoom(g) > 0) this.main('temple', 'ribbon', UI.blessWait[locale])
      if (stands(g, 'dome') && !mainNeeds(g, 'dome') && g.glow >= starPrice(g)) this.main('dome', 'star', UI.lightStar[locale])
      if (stands(g, 'tower') && uncarved(g)) this.main('tower', 'carve', UI.carveWait[locale])
      if (stands(g, 'altar') && GODS.some((_, god) => giftOpen(g, god) && canPray(g, god) && offers(g, god))) this.main('altar', 'flame', UI.altarReady[locale])
      const boat = g.boat && stage.town.crossings.moored; if (boat) this.put('boat', 'button', 'call', { kind: 'boat', id: '' }, () => { const at = stage.town.crossings.moored; return at && { x: at.x, y: at.y + 4.2, z: at.z } }, { inner: drawing('boat', 24), label: UI.boatHere[locale], data: { tone: 'boat' } })
      if (nextLevel(g) && g.glow >= nextLevel(g) - g.fed) this.put('tree', 'button', 'call', { kind: 'tree', id: '' }, () => ground(TREE, 6.4), { inner: drawing('glow', 25), label: UI.give[locale], data: { tone: 'tree' } })
      // The tree is about to outgrow itself, and good omens wait for the light that lets them stay.
      if (canForm(g) && g.glow >= FORMS[g.form + 1].light - (g.given.form ?? 0)) this.put('form', 'button', 'call', { kind: 'tree', id: '' }, () => ground(TREE, stage.town.tree.full * .55), { inner: drawing('tree', 26), label: fill(UI.formReady, locale, { n: FORMS[g.form + 1].name[locale] }), data: { tone: 'form' } }, { edge: true })
      let waiting = 0; for (const o of OMENS) if (waiting < 2 && canCall(g, o.id) && g.glow >= omenLight(o.id, omenLevel(g, o.id) + 1) - (g.given['omen' + o.id] ?? 0)) { waiting++; this.put('o' + o.id, 'button', 'call', { kind: 'omen', id: o.id }, () => stage.perch(o.id), { inner: drawing(o.id, 27), label: fill(UI.omenReady, locale, { n: o.name[locale] }), data: { tone: o.id } }, { edge: true }) }
      if (view.corners) for (const c of SLOTS) if (slotOpen(g, c.id)) { const id = g.decos[c.id]; this.put('c' + c.id, 'button', 'corner', { kind: 'slot', id: c.id }, () => ground(c, id ? 2.2 : .5), { inner: drawing(id ? 'deco' : 'plus', c.big ? 23 : 18), label: id ? decoById.get(id)!.name[locale] : UI[c.big ? 'cornerBig' : 'corner'][locale], data: { big: String(!!c.big), full: String(!!id) } }, { half: c.big ? 22 : 18 }) }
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
  /** Over the roof of something tall. */
  private roof(id: string): Place { const { stage } = this, p = plotById.get(id)!, foot = Math.max(0, stage.heightAt(p.x, p.z)); return { x: p.x, y: foot + stage.town.tall(id) + .8, z: p.z, foot: foot + 1.5 } }
  private main(id: MainId | 'tower' | 'altar', icon: IconName, label: string) { const plain = id === 'tower' || id === 'altar'; this.put('m' + id, 'button', 'call', { kind: plain ? 'house' : 'main', id }, () => this.roof(id), { inner: drawing(icon, 25), label, data: { tone: id === 'altar' ? id : 'tree' } }) }
  private over(w: Wish): Place | null { const a = this.stage.above(w.who); return a?.shown ? { x: a.x, y: a.y + .28, z: a.z } : { x: w.x, y: Math.max(0, this.stage.heightAt(w.x, w.z)) + 2, z: w.z } }
  /** Puts everything where it belongs in the picture that has just been drawn. */
  place(dt: number) {
    const { stage } = this, room = stage.room, cx = (room.x0 + room.x1) / 2, cy = (room.y0 + room.y1) / 2, live: Mark[] = [], w = this.wall, tip = this.sill
    const left = (m: Mark) => (m.edge ? room.x0 : 0) + m.half + 4, right = (m: Mark, y: number) => Math.min(m.edge ? room.x1 : stage.size.w, w && y > w.y0 - 4 && y - 54 < w.y1 + 4 ? w.x0 : 1e9) - m.half - 4
    const hide = (m: Mark) => { if (m.node.style.visibility !== 'hidden') m.node.style.visibility = 'hidden' }
    for (const m of this.marks.values()) {
      const at = m.below === stage.isBelow || !m.edge && m.node.tagName === 'SPAN' ? m.at() : null, p = at && stage.project(at.x, at.y, at.z); if (!p || !m.edge && (!p.on || (m.node.tagName === 'SPAN' ? p.x < -60 || p.x > stage.size.w + 60 : p.x < -4 || p.x > stage.size.w + 4) || p.y < -40 && at.foot === undefined || p.y > stage.size.h + 40)) { hide(m); continue }
      let x = p.on ? p.x : stage.size.w - p.x, y = p.on ? p.y : stage.size.h * 2
      if (at.foot !== undefined && y < room.y0 + 56) y = Math.min(room.y0 + 56, Math.max(y, stage.project(at.x, at.foot, at.z).y - 30))
      if (m.edge) {
        // The newest line of the chronicle appears in the middle at the top.
        const x0 = left(m), y0 = room.y0 + (this.hidden ? 126 : Math.abs(x - cx) < Math.min(240, (room.x1 - room.x0) * .4) ? 100 : 54), y1 = Math.min(room.y1, tip && x > tip.x0 - m.half && x < tip.x1 + m.half ? tip.y : 1e9) - 10, x1 = right(m, Math.max(y0, Math.min(y1, y))), out = x < x0 - 14 || x > x1 + 14 || y < y0 - 20 || y > y1 + 14
        if (out) { const dx = x - cx, dy = y - cy, k = Math.min(1, dx ? ((dx > 0 ? x1 : x0) - cx) / dx : 9, dy ? ((dy > 0 ? y1 : y0) - cy) / dy : 9); m.node.style.setProperty('--turn', Math.atan2(dy, dx).toFixed(2) + 'rad'); x = cx + dx * k; y = cy + dy * k } else { x = Math.max(x0, Math.min(x1, x)); y = Math.max(y0, Math.min(y1, y)) }
        if ((m.node.dataset.away === 'true') !== out) m.node.dataset.away = String(out)
      } else if (m.node.tagName === 'SPAN') { if (!m.below && y < room.y0 + 6) { hide(m); continue } } else { const x1 = right(m, y); if (!m.below && (x > x1 + 26 || y < room.y0 + 12)) { hide(m); continue } x = Math.max(left(m), Math.min(x1, x)) }
      m.x = x; m.y = y; live.push(m)
    }
    // Bubbles make room for each other. Where three or more meet, one step aside leads into the next, so they go round a few times.
    for (let round = 0, moved = true; moved && round < 5; round++) { moved = false; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.node.tagName === 'SPAN' || b.node.tagName === 'SPAN') continue; const dx = b.x - a.x, need = (a.half + b.half) * .94; if (Math.abs(dx) < need && meet(a, b)) { const push = (need - Math.abs(dx)) / 2 * (dx < 0 ? -1 : 1); a.x -= push; b.x += push; if (need - Math.abs(dx) > 1) moved = true } } }
    // What has been pushed over the edge comes back, and its neighbour gives way instead.
    for (const m of live) if (m.node.tagName !== 'SPAN') { const x = Math.max(left(m), Math.min(right(m, m.y), m.x)); if (x === m.x) continue; m.x = x; for (const o of live) if (o !== m && o.node.tagName !== 'SPAN' && meet(o, m)) { const need = (o.half + m.half) * .94; if (Math.abs(o.x - x) < need) o.x = x + (x > cx ? -need : need) } }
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
