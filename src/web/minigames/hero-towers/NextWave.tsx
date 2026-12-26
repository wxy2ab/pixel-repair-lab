// The panel naming the enemies of the next wave. Its title bar folds it to one line when pressed and moves it when
// dragged; both choices are kept. Only the header takes the pointer, so the battlefield under the list stays playable.
import { useRef, useState, type CSSProperties, type ReactNode, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { ENEMIES, TRAIT_TEXT } from './enemies'
import { additionalSquads, NextThreat } from './EnemyGuide'
import { DemandTag, WaveStrip } from './Forecast'
import { chapterTitle, encounterTitle } from './BossHud'
import { RivalNotice } from './RivalPanels'
import type { Engine } from './engine'
import { GameIcon } from './icons'
import type { WaveLook } from './outlook'
import { mine } from './realm'
import { T, THEME_TEXT } from './text'
import { demandOf, fuses } from './threat'
import type { Point, Text, TowerKind } from './types'

const key = 'pixel-repair-lab:minigames:hero-towers:next-wave'
const COMPACT_GROUPS = 5
/** `at` is a share of the free room, 0 to 1 each way, so the panel stays on screen whatever its size or the window's. */
interface Layout { folded: boolean; at: Point | null }
/** The panel leaves the screen while the game is paused, so the choice also lives here for browsers that store nothing. */
let held: Layout | null = null
const share = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : null)
function readLayout(): Layout {
  if (held) return held
  // A phone has no room to spare: it starts folded.
  const folded = typeof matchMedia === 'function' && matchMedia('(max-width: 700px), (max-height: 460px)').matches
  try {
    const saved = JSON.parse(localStorage.getItem(mine(key)) ?? 'null')
    const x = share(saved?.at?.x), z = share(saved?.at?.z)
    return { folded: typeof saved?.folded === 'boolean' ? saved.folded : folded, at: x === null || z === null ? null : { x, z } }
  } catch { return { folded, at: null } }
}
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

export function NextWave({ wave, locale, looks = [], onIntel, duels = false, act, offered }: {
  wave: NonNullable<ReturnType<Engine['upcoming']>>; locale: Locale; looks?: WaveLook[]; onIntel: () => void; duels?: boolean; act?: ReactNode; offered?: readonly TowerKind[] }) {
  const L = (text: Text) => text[locale]
  const [layout, setLayout] = useState(readLayout)
  const [dragging, setDragging] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const grab = useRef<{ id: number; x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null)
  const dragged = useRef(false)
  const latest = useRef(layout)
  const change = (next: Layout, keep = true) => {
    latest.current = held = next
    setLayout(next)
    if (keep) try { localStorage.setItem(mine(key), JSON.stringify(next)) } catch { /* Kept in `held`. */ }
  }
  /** Puts the panel's top left corner at a point of the window, as far as the game's edges allow. */
  const place = (left: number, top: number, keep: boolean) => {
    const el = panel.current, box = el?.offsetParent?.getBoundingClientRect()
    if (!el || !box) return
    const own = el.getBoundingClientRect(), css = getComputedStyle(el)
    // Room the style sheet keeps free for the buttons along the top and bottom.
    const under = parseFloat(css.getPropertyValue('--ht-next-top')) || 0, foot = parseFloat(css.getPropertyValue('--ht-next-foot')) || 0
    const part = (v: number, room: number) => (room > 0 ? Math.max(0, Math.min(1, v / room)) : 0)
    change({ ...latest.current, at: { x: part(left - box.left, box.width - own.width), z: part(top - box.top - under, box.height - under - foot - own.height) } }, keep)
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    if (event.button !== 0 || !panel.current || grab.current) return
    const own = panel.current.getBoundingClientRect()
    grab.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: event.clientX - own.left, dy: event.clientY - own.top, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: ReactPointerEvent) => {
    const g = grab.current
    if (!g || g.id !== event.pointerId) return
    // A press that wobbles a little still folds the panel.
    if (!g.moved && Math.hypot(event.clientX - g.x, event.clientY - g.y) < 6) return
    if (!g.moved) { g.moved = true; setDragging(true) }
    place(event.clientX - g.dx, event.clientY - g.dy, false)
  }
  const release = (event: ReactPointerEvent) => {
    const g = grab.current
    if (!g || g.id !== event.pointerId) return
    grab.current = null
    if (!g.moved) return
    dragged.current = event.type === 'pointerup'
    setDragging(false)
    change(latest.current)
  }
  const onKeyDown = (event: ReactKeyboardEvent) => {
    const step = STEPS[event.key], own = panel.current?.getBoundingClientRect()
    if (!step || !own || event.altKey || event.metaKey || event.ctrlKey) return
    // While the bar has the focus the arrows move the panel, not the hero.
    event.preventDefault()
    event.stopPropagation()
    place(own.left + step[0] * 24, own.top + step[1] * 24, true)
  }

  const { folded, at } = layout, pairs = fuses(looks)
  const total = wave.groups.reduce((n, g) => n + g.count, 0)
  const { encounter, plan } = wave
  const boss = encounter ? encounterTitle(encounter, wave.boss, locale)
    : wave.boss ? L(wave.elite ? T.eliteWave : wave.boss === 3 ? T.bossFinal : wave.boss === 2 ? T.bossBig : T.bossMini) : ''
  const theme = wave.horde ? L(T.horde) : wave.theme && THEME_TEXT[wave.theme] ? L(THEME_TEXT[wave.theme]) : ''
  const more = additionalSquads(plan, locale)
  const title = [L(T.incoming) + ' ' + (wave.index + 1), encounter ? boss : plan ? L(plan.name) : theme, encounter ? L(encounter.name) : boss].filter(Boolean).join(' · ')
  // Keep the leader and escort count legible even when the intel bar starts folded.
  const escorts = encounter ? encounter.members.length - 1 : 0
  const compactBoss = wave.boss === 3 && escorts ? (locale === 'zh' ? L(chapterTitle) : 'Chapter') + ' +' + escorts : boss
  const badge = encounter && '#' + (wave.index + 1) + ' · ' + compactBoss
  // Keep every boss among the visible chips even in waves with many infantry groups.
  const groups = encounter ? [...wave.groups].sort((a,b) => (ENEMIES[b.kind].boss ?? 0) - (ENEMIES[a.kind].boss ?? 0)) : wave.groups
  return <aside className="ht-next" ref={panel} aria-label={L(T.incoming)} data-plan={!!plan || undefined}
    data-encounter={encounter?.members.length}
    data-folded={folded || undefined} data-placed={at ? true : undefined} data-dragging={dragging || undefined}
    style={at ? { '--x': at.x, '--y': at.z } as CSSProperties : undefined}>
    <header>
    <button type="button" className="ht-next-bar" aria-expanded={!folded} title={L(folded ? T.nextUnfold : T.nextFold)}
      aria-label={[title, more, L(T.nextTotal(total))].filter(Boolean).join(' · ')} aria-describedby="ht-next-hint"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onKeyDown={onKeyDown}
      onClick={event => {
        // Letting go after a drag also counts as a click; a key press never does.
        if (event.detail > 0 && dragged.current) { dragged.current = false; return }
        change({ ...latest.current, folded: !folded })
      }}>
      <GameIcon name="grip" size={14} /><span>{badge ?? title}</span>
      <small>{badge ?? (locale === 'zh' ? '第 ' + (wave.index + 1) + ' 波' : 'Wave ' + (wave.index + 1)) + (plan ? ' · ' + L(plan.name) : '')}</small>
      {!encounter && more && <strong className="ht-next-more">{more}</strong>}
      <b>×{total}</b><GameIcon name={folded ? 'unfold' : 'fold'} size={16} /></button>
    <button type="button" className="ht-next-guide" aria-haspopup="dialog" onClick={onIntel}
      title={locale === 'zh' ? '敌情手册 (I)' : 'Enemy intel (I)'}>{locale === 'zh' ? '敌情' : 'Intel'}</button>
    </header>
    <span id="ht-next-hint" hidden>{L(folded ? T.nextUnfold : T.nextFold)}</span>
    {!folded && act}
    {!folded && (encounter || wave.tactics || duels) && <NextThreat wave={wave} locale={locale} duels={duels} />}
    {!folded && wave.armies?.slice(0, 2).map(kind => <RivalNotice key={kind} kind={kind} host={wave.host} offered={offered} locale={locale}
      target={wave.orders?.rival === kind ? wave.orders.tower : undefined} />)}
    {!folded && plan && <p className="ht-next-plan"><GameIcon name="sword" size={16} /><span>
      {encounter && L(plan.name) + ' · '}{L(plan.counter)}</span></p>}
    {!folded && <div>{groups.map((g, i) => {
      const en = ENEMIES[g.kind]
      const counter = en.absorb ? T.pierceGuard : en.ward ? T.shootWeaver : undefined
      const hint = (counter || !en.traits.length) && en.blurb ? L(en.blurb) : en.traits.map(t => L(TRAIT_TEXT[t])).join(' · ')
      return <span key={g.kind} className="ht-chip" data-extra={i >= COMPACT_GROUPS || undefined} data-boss={en.boss ? true : undefined} title={hint ? L(en.name) + ' · ' + hint : L(en.name)}>
        {counter && <GameIcon name={g.kind} size={15} />}
        <span>{L(en.name)}</span><b>×{g.count}</b><DemandTag demand={demandOf(g.kind, pairs)} locale={locale} />
        {counter && <em>{L(counter)}</em>}</span>
    })}
      {wave.groups.length > COMPACT_GROUPS && <span className="ht-next-rest">
        +{wave.groups.length - COMPACT_GROUPS}{locale === 'zh' ? ' 种' : ' more'}
      </span>}
    </div>}
    {!folded && looks.length > 1 && <WaveStrip className="ht-next-strip" looks={looks} locale={locale} selected={wave.index} done={wave.index} />}
  </aside>
}
