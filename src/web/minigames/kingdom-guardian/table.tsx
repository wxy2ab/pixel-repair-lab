// The command table, and everything that is told in the thick of the battle: how the two armies weigh against each other, who is
// on the way and what beats him, a raid, a chief, and the chain of feats that is running.
import { useMemo, useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { Face, LONG, Meter, SLIP, tinted, type Say, type Spot } from './bits'
import { barred, counterForms } from './counsel'
import type { Battle } from './engine'
import { FORM_PLANS } from './formations'
import { Glyph } from './icons'
import type { Ui } from './look'
import type { Deed } from './maneuvers'
import type { Tool } from './panels'
import { COMMAND_PLANS, commandLast, isGrand, type Command } from './tactics'
import { CALLED, LINKS, SAY, TEXT } from './text'
import type { FoeKind } from './types'
import { UNITS, worth } from './units'

export const ORDER_KEYS: Record<Command, string> = { wedge: 'q', snake: 'e', vee: 'r', moon: 'f', focus: 'z', drums: 'x', militia: 'c' }
/** What the player does with a button of the table. */
export interface Hands {
  /** A tap gives the command where it does most. */
  tap(k: Command): void
  /** A long press takes it up, to be placed by hand. */
  hold(k: Command): void
  /** Drawn off the table. Tells whether it can be given now. */
  lift(k: Command): boolean
  drag(e: Spot): void
  drop(e: Spot): void
  /** The browser has taken the finger away. */
  lose(): void
  about(k: Command | null): void
}

function Order({ o, lasts, tool, point, beck, L, hands }: { o: Ui['orders'][number]; lasts: number; tool: Tool | null; point: boolean; /** The one that would do most right now. */ beck: boolean; L: Say; hands: Hands }) {
  const { k, ready, wait, live } = o, plan = COMMAND_PLANS[k], full = ready >= 1, press = useRef<{ id: number; x: number; y: number; how: 'down' | 'held' | 'drawn'; timer: ReturnType<typeof setTimeout> } | null>(null)
  const end = (e: ReactPointerEvent) => { const p = press.current; if (!p || p.id !== e.pointerId) return null; clearTimeout(p.timer); press.current = null; return p }
  const lost = (e: ReactPointerEvent) => { if (end(e)?.how === 'drawn') hands.lose() }
  return <button type="button" className="kg-order" data-cmd={k} data-grand={isGrand(k) || undefined} data-ready={full || undefined} data-live={live > 0 || undefined} data-beck={(beck && full) || undefined} data-point={point || undefined} aria-pressed={tool?.do === 'order' && tool.command === k}
    style={{ ...tinted(plan.tint), '--ready': ready, '--live': isGrand(k) ? 1 : Math.min(1, live / lasts) } as CSSProperties} aria-label={`${L(plan.name)}${full ? '' : ` · ${Math.ceil(wait)}${L(TEXT.seconds)}`}`} aria-keyshortcuts={ORDER_KEYS[k].toUpperCase()}
    onPointerDown={e => {
      if (e.button === 2) { hands.hold(k); return }
      if (e.button || press.current) return
      e.currentTarget.setPointerCapture(e.pointerId)
      const p = press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, how: 'down' as 'down' | 'held' | 'drawn', timer: setTimeout(() => { if (p.how === 'down') { p.how = 'held'; hands.hold(k) } }, LONG) }
    }}
    onPointerMove={e => {
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      if (p.how !== 'drawn') {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < (e.pointerType === 'mouse' ? SLIP.mouse : SLIP.finger)) return
        clearTimeout(p.timer)
        if (!hands.lift(k)) { p.how = 'held'; return }
        p.how = 'drawn'
      }
      hands.drag(e)
    }}
    onPointerUp={e => { const p = end(e); if (p?.how === 'drawn') hands.drop(e); else if (p?.how === 'down') hands.tap(k) }} onPointerCancel={lost} onLostPointerCapture={lost}
    // Taps come through the pointer. What is left are the keyboard and whoever has the page read to him.
    onClick={e => { if (!e.detail) hands.tap(k) }} onPointerEnter={e => { if (e.pointerType === 'mouse') hands.about(k) }} onPointerLeave={() => hands.about(null)}>
    <i className="kg-beck" /><Glyph name={k} size={isGrand(k) ? 30 : 23} />{full ? <span>{L(CALLED[k])}</span> : <b>{Math.ceil(wait)}</b>}<kbd>{ORDER_KEYS[k].toUpperCase()}</kbd></button>
}
/** What the player calls out in the thick of it: the four manoeuvres on shields, the other commands on seals. A button fills up again while its command rests. */
export function Table({ battle: b, ui, tool, point, beck, L, hands }: { battle: Battle; ui: Ui; tool: Tool | null; point?: string; beck: Command | null; L: Say; hands: Hands }) {
  const row = (list: Ui['orders'], name: string) => list.length > 0 && <div className={name}>{list.map(o => <Order key={o.k} o={o} lasts={commandLast(o.k, b.studies)} tool={tool} point={point === 'order-' + o.k && !tool} beck={beck === o.k && !tool} L={L} hands={hands} />)}</div>
  return <div className="kg-table" role="group" aria-label={L(TEXT.orders)}>{row(ui.orders.filter(o => isGrand(o.k)), 'kg-grand')}{row(ui.orders.filter(o => !isGrand(o.k)), 'kg-seals')}</div>
}

// ---- the news of the battle --------------------------------------------------------------------------------------------

/** One feat after another. The rim burns down until the next one has to follow. */
export function Chain({ ui, links, L }: { ui: Ui; links: readonly Deed[]; L: Say }) {
  const { n, left } = ui.chain
  if (!n || left <= 0) return null
  return <div className="kg-chain" data-n={Math.min(n, 6)} data-testid="kg-chain" role="status" aria-label={`${L(TEXT.chain)} ${n}`} style={{ '--left': left } as CSSProperties}>
    <span className="kg-links" key={n}><b>{n}</b></span><div><strong>{L(TEXT.chain)}</strong><small>{n > 1 ? links.slice(-3).map((d, k, l) => <i key={k} data-stale={l.indexOf(d) < k || undefined}>{L(LINKS[d])}</i>) : L(TEXT.followUp)}</small></div></div>
}
/** A raid that the scouts have seen: where it will come through, and how soon. */
export function RaidBell({ ui, L, onLook }: { ui: Ui; L: Say; onLook(gate: number): void }) {
  const r = ui.raids[0]
  return r ? <button type="button" className="kg-raid" data-act="raid" onClick={() => onLook(r.gate)}><Glyph name="bolt" size={18} fill />{L(SAY.raidChip(r.place, Math.ceil(r.left)))}</button> : null
}
export function BossBar({ ui, L, onLook }: { ui: Ui; L: Say; onLook(): void }) {
  const o = ui.boss
  return o ? <button type="button" className="kg-boss" data-act="boss" onClick={onLook} title={L(o.hint)}><Face name={o.kind} /><span><strong>{L(o.name)}{o.more > 0 && <small> +{o.more}</small>}</strong><Meter share={o.share} kind="boss" /></span></button> : null
}

/** What the next wave brings, how it is drawn up, and which manoeuvres are the answer to most of it. */
export function Scouts({ battle: b, wave, L, onAsk, shown }: { battle: Battle; wave: number; L: Say; onAsk(kind: FoeKind): void; /** The coach is talking about it. */ shown?: boolean }) {
  const list = useMemo(() => b.coming(wave), [b, wave])
  const answers = useMemo(() => {
    const lead = list.filter(o => counterForms(o.kind).length).sort((p, q) => q.count * worth(UNITS[q.kind]) - p.count * worth(UNITS[p.kind]))[0]
    return lead ? counterForms(lead.kind).filter(k => b.can(k) && !barred(k, lead)).slice(0, 2) : []
  }, [b, list])
  if (!list.length) return null
  return <section className="kg-scouts" data-shown={shown || undefined} aria-label={L(TEXT.scouts)}><header><Glyph name="scout" size={16} /><span>{L(TEXT.scouts)}</span><b>{L(SAY.wave(wave + 1))}</b></header>
    <ul>{list.slice(0, 6).map(({ kind, count, form, trio }) => {
      const { name } = UNITS[kind], shape = form && form !== 'block' ? form : null
      return <li key={kind}><button type="button" title={`${L(name)}${shape ? ` · ${L(FORM_PLANS[shape].name)}` : ''}`} aria-label={`${L(name)} ×${count}${shape ? `, ${L(FORM_PLANS[shape].name)}` : ''}`} onClick={() => onAsk(kind)}><Face name={kind} /><b>{count}</b>{shape && <i><Glyph name={shape} size={14} /></i>}{trio && <i><Glyph name="trio" size={14} /></i>}</button></li>
    })}</ul>
    {answers.length > 0 && <p><b>{L(TEXT.answer)}</b>{answers.map(k => <span key={k} style={tinted(COMMAND_PLANS[k].tint)}><Glyph name={k} size={15} />{L(CALLED[k])}</span>)}</p>}
  </section>
}

// ---- numbers on top ----------------------------------------------------------------------------------------------------

/** How the two armies in the field weigh against each other. The pale end are those of the horde who are shut in: there, but of no use. */
export function Forces({ ui, L }: { ui: Ui; L: Say }) {
  const { foes, allies, shut } = ui, all = foes + allies, own = all ? allies / all : .5, ratio = foes / Math.max(1, allies), odds = allies > 4 && ratio >= 1.25 ? ratio < 9.95 ? ratio.toFixed(1) : String(Math.round(ratio)) : ''
  return <div className="kg-forces" data-odds={ratio >= 5 ? 'grim' : ratio >= 2.5 ? 'long' : undefined} role="img" title={shut > 2 ? L(SAY.helpless(shut)) : undefined} aria-label={`${L(TEXT.allies)} ${allies}, ${L(TEXT.foes)} ${foes}${shut > 2 ? `, ${L(SAY.helpless(shut))}` : ''}`}>
    <b data-side="ally"><Glyph name="shield" size={16} />{allies}</b>
    <i className="kg-scale"><i data-part="shut" style={{ transform: `scaleX(${all ? shut / all : 0})` }} /><i data-part="ours" style={{ transform: `scaleX(${own})` }} /><i data-part="edge" style={{ transform: `translateX(${own * 100}%)` }} />{odds && <em>1 : {odds}</em>}</i>
    <b data-side="foe">{foes}<Glyph name="horde" size={16} /></b>
  </div>
}
