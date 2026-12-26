// A soldier on his stage, and what one can have him do. One finger or the mouse turns him, two fingers, the wheel, the keys and the
// buttons bring him closer; a finger that goes up or down still scrolls the page. Without 3D graphics his portrait stands there instead.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale } from '../../../../../shared/types'
import { Icon } from '../../../../icons'
import { hush, say } from '../../desk'
import type { GlyphName } from '../../glyphs'
import { Glyph } from '../../glyphs'
import type { Quality } from '../../scene/stage'
import type { UnitDef } from '../../types'
import { ACTS } from './acts'
import { Booth, type Deed } from './booth'
import { Portrait } from './faces'
import { worded } from './show'
import { weaponText } from './words'

/** What he is to do, and how often he has been told to: the same button starts it over. */
export interface Wish { deed: Deed; rank: number; again: number }
export const IDLE: Wish = { deed: 'idle', rank: 3, again: 0 }
interface Props { unit: UnitDef; tone: string; gear: number; wish: Wish; locale: Locale; quality: Quality; still: boolean; onWish: (wish: Wish) => void; /** Nothing can be played here. */ onFlat: () => void }

export function Figure({ unit, tone, gear, wish, locale, quality, still, onWish, onFlat }: Props) {
  const s = say(locale), canvas = useRef<HTMLCanvasElement>(null), booth = useRef<Booth | null>(null), [state, setState] = useState<'opening' | 'there' | 'flat'>('opening'), [ready, setReady] = useState(''), [told, setTold] = useState(''), [over, setOver] = useState(false)
  const now = useRef({ unit, tone, gear, wish, locale })
  useEffect(() => { now.current = { unit, tone, gear, wish, locale } })
  useEffect(() => { if (state === 'flat') onFlat() }, [state, onFlat])
  // One engine for as long as the page is open, whoever stands on the stage. A moment later, so that a canvas which is taken away at once never gets one.
  useEffect(() => {
    const node = canvas.current!
    let made: Booth | null = null, size: ResizeObserver | null = null, eye: IntersectionObserver | null = null
    const leave = () => { size?.disconnect(); eye?.disconnect(); made?.dispose(); made = null; booth.current = null }
    // The graphics can be taken away at any time, by a driver that starts over or a machine that runs out of memory.
    const lost = () => { leave(); setState('flat') }
    const wheel = (event: WheelEvent) => { event.preventDefault(); made?.zoom(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .05 : .0016))) }
    const opening = setTimeout(() => {
      try { made = new Booth(node, quality, still) } catch { setState('flat'); return }
      const own = made
      booth.current = own
      own.onReady = () => setReady(now.current.unit.id)
      own.onTell = ({ show, done }) => { setTold(show ? worded(show.tally.facts).map(text => text[now.current.locale]).join(' · ') : ''); setOver(done && !!show) }
      size = new ResizeObserver(() => own.resize(node.clientWidth, node.clientHeight)); size.observe(node)
      eye = new IntersectionObserver(all => { own.away = !all[all.length - 1].isIntersecting }); eye.observe(node)
      node.addEventListener('wheel', wheel, { passive: false }); node.addEventListener('webglcontextlost', lost)
      own.resize(node.clientWidth, node.clientHeight)
      const { unit, tone, gear, wish } = now.current
      own.put(unit.id, tone, gear)
      if (wish.deed !== 'idle') own.play(wish.deed, wish.rank)
      setState('there')
    })
    return () => { clearTimeout(opening); node.removeEventListener('wheel', wheel); node.removeEventListener('webglcontextlost', lost); leave() }
  }, [quality, still])
  const there = state === 'there', first = useRef(true)
  useEffect(() => { if (!there) return; if (first.current) { first.current = false; return } booth.current?.put(unit.id, tone, now.current.gear); setTold('') }, [there, unit, tone])
  const worn = useRef(gear)
  useEffect(() => { if (there && worn.current !== gear) booth.current?.dress(gear); worn.current = gear }, [there, gear])
  const done = useRef(wish)
  useEffect(() => { if (!there || done.current === wish) return; done.current = wish; setOver(false); if (wish.deed === 'idle' || wish.deed === 'walk') setTold(''); booth.current?.play(wish.deed, wish.rank) }, [there, wish])

  // ---- hands
  const fingers = useRef(new Map<number, [x: number, y: number]>()), pinch = useRef(0)
  const wide = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }
  const down = (event: PointerEvent<HTMLCanvasElement>) => { event.currentTarget.setPointerCapture(event.pointerId); fingers.current.set(event.pointerId, [event.clientX, event.clientY]); pinch.current = fingers.current.size > 1 ? wide() : 0 }
  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const from = fingers.current.get(event.pointerId), tall = event.currentTarget.clientHeight || 1
    if (!from) return
    const dx = event.clientX - from[0], dy = event.clientY - from[1]
    fingers.current.set(event.pointerId, [event.clientX, event.clientY])
    if (fingers.current.size > 1) { const next = wide(); if (pinch.current) booth.current?.zoom(next / pinch.current); pinch.current = next; return }
    booth.current?.turn(-dx / tall * 3.4, event.pointerType === 'touch' ? 0 : dy / tall * 1.7)
  }
  const up = (event: PointerEvent) => { fingers.current.delete(event.pointerId); pinch.current = 0 }
  const keys = (event: KeyboardEvent) => {
    const { current: o } = booth, act: Record<string, () => void> = { ArrowLeft: () => o?.turn(.16, 0), ArrowRight: () => o?.turn(-.16, 0), ArrowUp: () => o?.turn(0, .08), ArrowDown: () => o?.turn(0, -.08), '+': () => o?.zoom(1.15), '=': () => o?.zoom(1.15), '-': () => o?.zoom(1 / 1.15), Home: () => o?.reset() }
    if (event.ctrlKey || event.metaKey || event.altKey || !act[event.key]) return
    event.preventDefault(); act[event.key]()
  }
  const act = ACTS[unit.id], deeds: [deed: Deed, name: string, glyph: GlyphName][] = [['idle', s('待命', 'At ease'), 'eye'], ['walk', s('走', 'Walk'), 'march'], ...act ? [['blow', s('普通攻击', 'Attack'), 'swords'], ['trick', s('绝活', 'Trick'), 'star']] as [Deed, string, GlyphName][] : []]
  const showing = wish.deed === 'blow' || wish.deed === 'trick'
  return <div className="cx-figure" style={hush({ '--race': tone })} data-state={state} data-ready={ready === unit.id || undefined} data-deed={wish.deed} data-over={over || undefined}>
    <div className="cx-stage">
      {state !== 'flat' && <canvas key={quality + String(still)} ref={canvas} tabIndex={0} role="img" aria-label={s(`${unit.name.zh}的立体模型。左右键转动，加减键缩放`, `${unit.name.en}, a figure in the round. Arrow keys turn it, plus and minus zoom`)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys} />}
      {state !== 'there' && <span className="cx-stand"><Portrait unit={unit} level={gear + 1} /></span>}
      {state === 'there' && <div className="cx-zoom">{([['+', s('拉近', 'Closer'), () => booth.current?.zoom(1.25)], ['−', s('拉远', 'Further away'), () => booth.current?.zoom(.8)], ['refresh', s('摆正', 'As it was'), () => booth.current?.reset()]] as const).map(([sign, name, press]) => <button type="button" key={sign} title={name} aria-label={name} onClick={press}>{sign === 'refresh' ? <Icon name="refresh" size={17} /> : sign}</button>)}</div>}
      {showing && state === 'there' && <p className="cx-told" aria-hidden="true">{told}</p>}
    </div>
    {state === 'flat' ? <p className="df-note">{s('这台设备现在打不开立体画面，只能看文字。', 'This device cannot show the figure in the round just now. The words are all here.')}</p>
      : <div className="cx-deeds" role="group" aria-label={s('让他做点什么', 'Have him do something')}>{deeds.map(([deed, name, glyph]) => <button type="button" key={deed} aria-pressed={wish.deed === deed} onClick={() => onWish({ deed, rank: wish.rank, again: wish.again + 1 })}><Glyph name={glyph} size={18} />{name}</button>)}</div>}
    {act && <p className="cx-says">{wish.deed === 'trick' || state === 'flat' ? <><b>{unit.skill.name[locale]}</b>{wish.rank > 2 ? act.trick.says?.[locale] : (wish.rank ? s(`练兵 ${wish.rank} 级：`, `Drill ${wish.rank}: `) : s('天生就会：', 'From the start: ')) + unit.skill.gives[wish.rank][locale]}</> : wish.deed === 'blow' ? weaponText(unit, gear)[locale] : s('按「普通攻击」和「绝活」，看他真打一场。', 'Press Attack or Trick to see him in a real fight.')}</p>}
  </div>
}
