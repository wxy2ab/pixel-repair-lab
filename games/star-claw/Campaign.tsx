// The star chart of the five campaigns: one map to drag, zoom and fly over, with every battle on it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Icon } from '../../src/web/icons'
import { raceById } from '../../src/web/minigames/star-claw/content'
import { Glyph, raceGlyph, skyGlyph } from '../../src/web/minigames/star-claw/glyphs'
import { getLevel, GRADES, LESSONS, LEVEL_COUNT } from '../../src/web/minigames/star-claw/levels'
import { MAPS } from '../../src/web/minigames/star-claw/maps'
import { readSave } from '../../src/web/minigames/star-claw/save'
import { skyById } from '../../src/web/minigames/star-claw/sky'
import { clock } from '../../src/web/minigames/star-claw/text'
import type { RaceId } from '../../src/web/minigames/star-claw/types'
import { roll, useWhole } from '../../src/web/minigames/star-claw/whole'
import type { Locale } from '../../src/shared/types'
import { closeUp, EVERYTHING, fit, REGIONS, regionAt, scaleOf, STOPS, stopOf, waysOf, type Frame, type Look } from './campaign/chart'
import { hear, heard, journey, lastPlayed, range, recommended, tally, type Levels } from './campaign/journey'
import { Scenery } from './campaign/scenery'
import { Sight } from './campaign/sight'
import { CHAPTERS, chapterOf, type ChapterId } from './campaign/stories'
import { Tale } from './campaign/Tale'
import { fineScreen, options, useOptions } from './options'
import { words, type PageProps } from './route'
import { NO_TIME } from './store'
import { Button, RaceMark, StarRow, TINT } from './ui'
import './campaign.css'

/** Below this many pixels per unit the regions speak for their battles. */
const FAR = 7.4, NAMED = 11.5
const chapterById = (id: ChapterId) => CHAPTERS.find(c => c.id === id)!
/** What the chart shows when there are no 3D graphics: the ways and the worlds, as plain lines and discs. */
function plainly(canvas: HTMLCanvasElement, sight: Sight, levels: Levels) {
  const { width, height } = sight.frame, ratio = Math.min(2, devicePixelRatio || 1), ctx = canvas.getContext('2d')
  if (!ctx) return
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio) }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height); ctx.lineWidth = 1.5
  for (const { id, race, from } of CHAPTERS) waysOf(id).forEach((line, k) => { ctx.beginPath(); for (const p of line) { const [x, y] = sight.project(...p); ctx.lineTo(x, y) } ctx.strokeStyle = TINT[race]; ctx.globalAlpha = levels[from + k] ? .8 : .3; ctx.stroke() })
  for (const { n, x, y, z, r, chapter } of STOPS) { const [sx, sy, k] = sight.project(x, y, z); ctx.beginPath(); ctx.arc(sx, sy, r * k, 0, 7); ctx.globalAlpha = levels[n] ? .75 : .35; ctx.fillStyle = TINT[chapterById(chapter).race]; ctx.fill() }
  ctx.globalAlpha = 1
}

export default function Campaign({ locale, back, go, race, n: wanted }: PageProps & { race?: RaceId; n?: number }) {
  const s = words(locale), { calm } = useOptions(), levels = useMemo(() => readSave().levels as Levels, []), last = useMemo(lastPlayed, []), next = useMemo(() => recommended(levels, last), [levels, last]), all = tally(levels)
  // Whoever comes for a race sees what is next over there.
  const first = useMemo(() => {
    if (wanted && wanted >= 1 && wanted <= LEVEL_COUNT) return wanted
    if (!race) return next ?? (last || 1)
    const own = range(chapterById(race)); return (next && own.includes(next) ? next : own.find(k => !levels[k])) ?? own[0]
  }, [wanted, race, next, last, levels])
  const [chosen, setChosen] = useState<number | null>(first), [region, setRegion] = useState<ChapterId>(chapterOf(first).id), [far, setFar] = useState(false), [ready, setReady] = useState(false), [told, setTold] = useState<ChapterId | null>(() => heard(chapterOf(first).id) ? null : chapterOf(first).id)
  const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), plate = useRef<HTMLElement>(null), bar = useRef<HTMLElement>(null), rail = useRef<HTMLElement>(null), title = useRef<HTMLHeadingElement>(null)
  const nodes = useRef(new Map<number, HTMLButtonElement>()), signs = useRef(new Map<ChapterId, HTMLButtonElement>()), sight = useRef<Sight | null>(null), held = useRef(false), wake = useRef<() => void>(() => {}), lid = useRef<DOMRect | undefined>(undefined), whole = useRef<Look | null>(null)
  sight.current ??= new Sight({ x: stopOf(first).x, z: stopOf(first).z, d: 60 }, () => options().calm)
  useWhole()

  /** Which part of the screen is free for the chart. */
  const measure = useCallback((): Frame => {
    const box = stage.current!, width = box.clientWidth, height = box.clientHeight, sheet = plate.current?.getBoundingClientRect(), side = rail.current!.getBoundingClientRect(), head = bar.current!.getBoundingClientRect(), across = side.width > side.height
    lid.current = sheet
    return { width, height, top: across ? side.bottom : head.bottom, left: across ? 0 : side.right, right: sheet && sheet.width < width * .8 ? width - sheet.left : 0, bottom: sheet && sheet.width >= width * .8 ? height - sheet.top : 0 }
  }, [])
  const look = useCallback((n: number): Look => closeUp(n, sight.current!.frame), [])
  const pick = useCallback((n: number, quick = false) => { setChosen(n); const eyes = sight.current!, there = look(n); eyes.fly({ ...there, d: Math.min(there.d, eyes.goal.d) }, quick); wake.current() }, [look])
  const visit = (id: ChapterId) => {
    const { from, to } = chapterById(id), own = range({ from, to }), n = next && own.includes(next) ? next : own.find(k => !levels[k]) ?? own[0], { at, reach } = REGIONS[id]
    setChosen(sight.current!.frame.width > 1000 ? n : null)
    requestAnimationFrame(() => {
      const eyes = sight.current!, frame = measure(); eyes.setFrame(frame)
      // On a narrow screen a whole region would be too small to touch, so it goes to the battle that is next.
      const whole = fit(at, [reach[0] + 3, reach[1] + 1.5], frame); eyes.fly(scaleOf(whole.d, frame.height) < NAMED * .8 ? closeUp(n, frame) : whole); wake.current()
    })
    if (!heard(id)) setTold(id)
  }
  const overview = () => { setChosen(null); requestAnimationFrame(() => { const eyes = sight.current!; eyes.setFrame(measure()); eyes.fly(fit(EVERYTHING.at, EVERYTHING.reach, eyes.frame)); whole.current = eyes.goal; wake.current() }) }
  const close = () => { const n = chosen; setChosen(null); if (n && plate.current?.contains(document.activeElement)) nodes.current.get(n)?.focus({ preventScroll: true }) }

  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
  // The frame is measured again whenever something opens or the window changes.
  useLayoutEffect(() => {
    const eyes = sight.current!, fresh = eyes.frame.width <= 1
    eyes.setFrame(measure()); if (fresh) eyes.fly(look(first), true); wake.current()
  }, [chosen, measure, look, first, locale])
  useEffect(() => {
    const eyes = sight.current!, sheet = canvas.current!, box = stage.current!, { grade, sharp, glow } = options()
    let scenery: Scenery | null = null, raf = 0, before = 0, seen = -1, now = 40, size = ''
    try { scenery = new Scenery(sheet, { levels, next }, { sharp, glow, auto: grade === 'auto', fine: fineScreen() }, chapterOf(first).id) } catch { /* Lines have to do. */ }
    setReady(true)
    const frame = (at: number) => {
      raf = 0
      const real = before ? (at - before) / 1000 : 1 / 60, dt = Math.min(.05, real), still = options().calm; before = at
      // A slow machine draws few pictures of a flight, but the flight takes no longer.
      eyes.step(Math.min(.5, real), held.current); if (!still) now += dt
      const { width, height } = eyes.frame
      if (size !== width + 'x' + height && width > 1) { size = width + 'x' + height; scenery?.resize(width, height) }
      const moved = seen !== eyes.revision
      if (moved) {
        seen = eyes.revision
        const middle = scaleOf(eyes.look.d, height), distant = middle < FAR, halves = new Map([...signs.current].map(([id, sign]) => [id, sign.offsetWidth / 2]))
        const named = middle >= NAMED; box.toggleAttribute('data-named', named)
        for (const { n, x, y, z, r } of STOPS) {
          const node = nodes.current.get(n); if (!node) continue
          const [sx, sy, k] = eyes.project(x, y, z), out = sx < -90 || sy < -90 || sx > width + 90 || sy > height + 90
          node.toggleAttribute('data-out', out)
          const over = lid.current, low = sy + r * k + 24
          node.toggleAttribute('data-hid', sx < eyes.frame.left - 20 || sy < eyes.frame.top - 12 || !!over && sx > over.left - 36 && sx < over.right + 36 && low > over.top - 10 && low < over.bottom + 20)
          if (!out) { node.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`; node.style.setProperty('--r', (r * k).toFixed(1) + 'px') }
        }
        // The name of a campaign stays whole: it stops at the plate, the rail and the edge, and is gone once its middle is behind them.
        for (const [id, sign] of signs.current) {
          const { at: [x, z], reach } = REGIONS[id], [sx, sy] = eyes.project(x, 0, z - reach[1] - (id === 'training' ? 0 : 1)), half = halves.get(id)!, over = lid.current, high = eyes.frame.top + 24
          const covered = !!over && sy > over.top - 24 && sy < over.bottom + 28, from = eyes.frame.left, to = covered ? over.left : width
          sign.style.transform = `translate(${(Math.max(from + half, Math.min(to - half, sx)) - half).toFixed(1)}px, ${Math.max(high, sy).toFixed(1)}px)`
          // Close up it would lie on the battles themselves, so there it leaves with the edge of its region.
          sign.toggleAttribute('data-hid', sx < from + 8 || sx > to - 8 || (named ? sy < high : eyes.project(x, 0, z)[1] < high + 16) || to - from < half * 2)
        }
        setFar(distant); setRegion(regionAt(eyes.look.x, eyes.look.z))
      }
      if (scenery ? !still || moved || scenery.stale : moved) if (scenery) scenery.draw(eyes, now, real, still); else plainly(sheet, eyes, levels)
      raf = requestAnimationFrame(frame)
    }
    const go = () => { if (!raf && !document.hidden) { before = 0; raf = requestAnimationFrame(frame) } }, hidden = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0 } else go() }
    wake.current = go; go()
    // Whoever is looking at the whole chart goes on seeing the whole of it when the phone is turned.
    const watch = new ResizeObserver(() => { const all = eyes.goal === whole.current; eyes.setFrame(measure()); if (all) { eyes.fly(fit(EVERYTHING.at, EVERYTHING.reach, eyes.frame), true); whole.current = eyes.goal } go() }); watch.observe(box)
    document.addEventListener('visibilitychange', hidden)
    return () => { cancelAnimationFrame(raf); watch.disconnect(); document.removeEventListener('visibilitychange', hidden); wake.current = () => {}; scenery?.dispose() }
  }, [levels, next, first, measure])

  // One finger or the mouse drags, two fingers zoom, the wheel zooms where it points.
  useEffect(() => {
    const box = stage.current!, eyes = sight.current!, fingers = new Map<number, [number, number]>()
    let gone = 0, at = 0, tapped = false
    const spot = (event: PointerEvent | WheelEvent): [number, number] => { const { left, top } = box.getBoundingClientRect(); return [event.clientX - left, event.clientY - top] }
    const down = (event: PointerEvent) => { if (event.button) return; if (!fingers.size) { gone = 0; tapped = !(event.target as Element).closest('button') } fingers.set(event.pointerId, spot(event)); eyes.halt(); held.current = true; at = event.timeStamp }
    const move = (event: PointerEvent) => {
      const was = fingers.get(event.pointerId); if (!was) return
      const is = spot(event), step = Math.hypot(is[0] - was[0], is[1] - was[1]); gone += step
      // A press that has not moved yet may still become a click on a battle.
      if (gone < 6) return
      if (!box.hasPointerCapture(event.pointerId)) box.setPointerCapture(event.pointerId)
      const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1]
      if (other) { const a = Math.hypot(was[0] - other[0], was[1] - other[1]), b = Math.hypot(is[0] - other[0], is[1] - other[1]); eyes.drag((was[0] + other[0]) / 2, (was[1] + other[1]) / 2, (is[0] + other[0]) / 2, (is[1] + other[1]) / 2, 0); if (a > 20 && b > 20) eyes.zoom(b / a, (is[0] + other[0]) / 2, (is[1] + other[1]) / 2) }
      else eyes.drag(...was, ...is, (event.timeStamp - at) / 1000)
      at = event.timeStamp; fingers.set(event.pointerId, is)
    }
    const up = (event: PointerEvent) => { if (!fingers.delete(event.pointerId)) return; if (!fingers.size) { held.current = false; eyes.release(); if (tapped && gone < 6 && event.type === 'pointerup') setChosen(null) } }
    const wheel = (event: WheelEvent) => { const by = roll(event, .0022); if (by !== 1) eyes.zoom(by, ...spot(event)) }
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); box.addEventListener('wheel', wheel, { passive: false }); for (const name of ['pointerup', 'pointercancel'] as const) box.addEventListener(name, up)
    return () => { box.removeEventListener('pointerdown', down); box.removeEventListener('pointermove', move); box.removeEventListener('wheel', wheel); for (const name of ['pointerup', 'pointercancel'] as const) box.removeEventListener(name, up) }
  }, [])
  const keys = (event: KeyboardEvent) => {
    const target = event.target instanceof HTMLElement ? event.target : document.body
    if (target.closest('dialog') || document.querySelector('dialog[open]') || event.altKey || event.ctrlKey || event.metaKey) return
    const eyes = sight.current!, on = target === document.body ? chosen ?? 0 : Number(target.dataset.n), step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (event.key === 'Escape' && chosen) { event.preventDefault(); close() }
    else if (on && step) { event.preventDefault(); const to = Math.max(1, Math.min(LEVEL_COUNT, on + step)); pick(to); nodes.current.get(to)?.focus({ preventScroll: true }) }
    else if (event.key === '+' || event.key === '=') eyes.zoom(1.25); else if (event.key === '-') eyes.zoom(.8); else if (event.key === '0') overview()
  }
  // On the window, because dragging the chart leaves nothing in focus; and first, so that Escape closes the plate before it closes the page.
  useEffect(() => { addEventListener('keydown', keys, true); return () => removeEventListener('keydown', keys, true) })
  const here = chapterById(region), title_ = here.name[locale], ended = !!levels[here.to]
  return <div className="sm-root" ref={root} data-far={far || undefined} data-ready={ready || undefined}>
    <div className="sm-stage" ref={stage}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="sm-signs">{CHAPTERS.map(({ id, race, name, from, to }) => { const { stars, most } = tally(levels, { from, to }); return <button type="button" key={id} ref={node => { if (node) signs.current.set(id, node); else signs.current.delete(id) }} className="sm-sign" style={{ '--tint': TINT[race] } as CSSProperties} tabIndex={far ? 0 : -1} aria-hidden={!far || undefined} onClick={() => visit(id)}><b>{name[locale]}</b><small>{id === 'training' ? '' : raceById.get(race)!.name[locale] + ' '}<span>{stars}/{most}</span></small></button> })}</div>
      <ul className="sm-stops" aria-label={s('战场', 'Battles')}>{STOPS.map(({ n, chapter, last: finale }) => <li key={n}><Stop n={n} locale={locale} stars={levels[n]?.stars} tint={TINT[chapterById(chapter).race]} finale={finale} next={n === next} last={n === last} chosen={n === chosen} reachable={!far && chapter === region} hold={node => { if (node) nodes.current.set(n, node); else nodes.current.delete(n) }} onPick={() => { if (n === chosen) go({ page: 'brief', n }); else pick(n) }} onFocus={node => { if (node.matches(':focus-visible') && chosen !== n) pick(n) }} /></li>)}</ul>
    </div>
    <header className="sm-bar" ref={bar}>
      <button type="button" className="sl-back" onClick={back} aria-label={s('返回', 'Back')}><Icon name="previous" size={20} /><span>{s('返回', 'Back')}</span></button>
      <h1 ref={title} tabIndex={-1}>{s('五族战役', 'Five campaigns')}</h1>
      <p className="sm-total" role="img" aria-label={s(`共 ${all.stars} 颗星，满分 ${all.most}`, `${all.stars} of ${all.most} stars`)}><Glyph name="star" size={18} /><b>{all.stars}</b><span>/ {all.most}</span></p><i />
      <div className="sm-tools">
        <button type="button" onClick={() => setTold(region)} aria-label={s(`读故事：${here.name.zh}`, `Read the story: ${here.name.en}`)}><Glyph name="book" size={19} /><span>{title_}{ended ? s('：开场与结局', ': start and end') : s('：开场', ': the beginning')}</span></button>
        <button type="button" onClick={overview} aria-label={s('看整张星图', 'See the whole chart')}><Glyph name="map" size={19} /><span>{s('全图', 'Whole chart')}</span></button>
      </div>
    </header>
    <nav className="sm-rail" ref={rail} aria-label={s('选择战役', 'Choose a campaign')}>{CHAPTERS.map(({ id, race, name, from, to }) => { const { stars, most } = tally(levels, { from, to }); return <button type="button" key={id} aria-current={!far && id === region || undefined} style={{ '--tint': TINT[race], '--done': stars / most } as CSSProperties} onClick={() => visit(id)} aria-label={`${name[locale]}${id === 'training' ? '' : s('，', ', ') + raceById.get(race)!.name[locale]}${s('，', ', ')}${s(`${stars} 颗星，共 ${most} 颗`, `${stars} of ${most} stars`)}`}>
      {id === 'training' ? <span className="sl-race" style={{ color: TINT.human }}><Glyph name="flag" size={24} /></span> : <RaceMark race={race} size={24} />}<span><b>{name[locale]}</b><small>{stars}/{most}</small></span><u /></button> })}</nav>
    <div className="sm-zoom"><button type="button" aria-label={s('放大', 'Zoom in')} onClick={() => sight.current!.zoom(1.4)}><Glyph name="plus" size={20} /></button><button type="button" aria-label={s('缩小', 'Zoom out')} onClick={() => sight.current!.zoom(1 / 1.4)}><svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg></button></div>
    {chosen && <Plate key={chosen} hold={plate} n={chosen} locale={locale} levels={levels} last={last} next={next} onClose={close} onPick={n => { pick(n) }} onOpen={() => go({ page: 'brief', n: chosen })} />}
    {told && <Tale chapter={told} locale={locale} ended={!!levels[chapterById(told).to]} calm={calm} onClose={() => { hear(told); setTold(null) }} />}
  </div>
}

function Stop({ n, locale, stars, tint, finale, next, last, chosen, reachable, hold, onPick, onFocus }: { n: number; locale: Locale; stars?: number; tint: string; finale: boolean; next: boolean; last: boolean; chosen: boolean; reachable: boolean; hold: (node: HTMLButtonElement | null) => void; onPick: () => void; onFocus: (node: HTMLButtonElement) => void }) {
  const s = words(locale), spec = getLevel(n), won = stars !== undefined
  const tags = [won ? s(`已得 ${stars} 颗星`, `${stars} of 3 stars`) : s('还没打过', 'not won yet'), finale && s('本章最后一战', 'last battle of the chapter'), next && s('推荐下一场', 'recommended next'), last && s('最近打的', 'played last')].filter(Boolean).join(s('，', ', '))
  return <button type="button" ref={hold} className="sm-stop" data-n={n} data-won={won || undefined} data-next={next || undefined} data-finale={finale || undefined} aria-pressed={chosen} tabIndex={reachable ? 0 : -1} style={{ '--tint': tint } as CSSProperties} onClick={onPick} onFocus={event => onFocus(event.currentTarget)} aria-label={`${spec.index} ${spec.name[locale]}${s('，对手', ', against ')}${raceById.get(spec.foe)!.name[locale]}${s('，', ', ')}${tags}`}>
    <i className="sm-ring" /><span className="sm-label">{(next || last) && <em data-kind={next ? 'next' : 'last'}>{next ? s('下一场', 'Next') : s('最近', 'Last')}</em>}<b><u>{spec.index}</u>{spec.name[locale]}</b><span className="sm-pips">{[1, 2, 3].map(k => <i key={k} data-on={k <= (stars ?? 0) || undefined} />)}</span></span>
  </button>
}

function Plate({ n, locale, levels, last, next, hold, onClose, onPick, onOpen }: { n: number; locale: Locale; levels: Levels; last: number; next: number | null; hold: React.RefObject<HTMLElement | null>; onClose: () => void; onPick: (n: number) => void; onOpen: () => void }) {
  const s = words(locale), spec = getLevel(n), { config } = spec, chapter = chapterOf(n), best = levels[n], sky = config.sky && skyById.get(config.sky), map = MAPS.find(m => m.id === config.map)!, foe = raceById.get(spec.foe)!
  return <aside className="sm-plate" ref={hold} aria-label={spec.name[locale]} aria-live="polite" style={{ '--tint': TINT[spec.race] } as CSSProperties}>
    <p className="sm-kicker"><span>{chapter.name[locale]} {spec.index}/{n <= LESSONS ? LESSONS : chapter.to - chapter.from + 1}</span><span>{GRADES[spec.grade][locale]}</span>{n === next && <em>{s('推荐下一场', 'Play this next')}</em>}{n === last && n !== next && <em data-dim>{s('最近打的', 'Played last')}</em>}</p>
    <h2>{spec.name[locale]}</h2>
    <p className="sm-story">{spec.story[locale]}</p>
    <ul className="sm-facts"><li><span style={{ color: TINT[spec.foe] }}><Glyph name={raceGlyph(spec.foe)} size={20} /></span>{s('对手', 'Against')} <b>{foe.name[locale]}</b></li><li><Glyph name="map" size={20} />{map.name[locale]}</li><li><Glyph name={sky ? skyGlyph(sky.id) : 'stars'} size={20} />{sky ? sky.name[locale] : s('晴空', 'Clear sky')}</li></ul>
    <div className="sm-best"><StarRow n={best?.stars ?? 0} locale={locale} />{best ? best.seconds < NO_TIME ? <span>{s('最快', 'Best')} <b>{clock(best.seconds)}</b></span> : <span>{s('没有正式时间', 'No official time')}</span> : <span>{s('还没打过', 'Not won yet')}</span>}</div>
    <div className="sm-ways"><button type="button" aria-label={s('上一场', 'Previous battle')} disabled={n <= 1} onClick={() => onPick(n - 1)}><Icon name="previous" size={20} /></button><Button kind="gold" glyph="swords" onClick={onOpen}>{s('任务简报', 'Briefing')}</Button><button type="button" aria-label={s('下一场', 'Next battle')} disabled={n >= LEVEL_COUNT} onClick={() => onPick(n + 1)}><Icon name="next" size={20} /></button></div>
    <button type="button" className="sm-close" aria-label={s('收起', 'Close')} onClick={onClose}><Glyph name="cancel" size={18} /></button>
  </aside>
}
