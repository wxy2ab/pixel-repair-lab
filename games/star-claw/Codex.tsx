import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as Press, type PointerEvent } from 'react'
import type { Locale } from '../../src/shared/types'
import { raceById } from '../../src/web/minigames/star-claw/content'
import { Glyph } from '../../src/web/minigames/star-claw/glyphs'
import type { Library } from '../../src/web/minigames/star-claw/kit'
import { librariesOf } from '../../src/web/minigames/star-claw/models'
import type { Owner, RaceId } from '../../src/web/minigames/star-claw/types'
import { roll } from '../../src/web/minigames/star-claw/whole'
import { collection, since, tallyOf } from './codex/collection'
import { CLASSES, ENTRIES, entryBy, KIND_NAMES, SHELVES, sift, type ClassId, type Entry, type Shelf } from './codex/entries'
import { Facts, glyphOf, raceGlyph, tintOf, Versuses } from './codex/Facts'
import { actsOf, partsOf, racesFor, shown, Stage, type Act } from './codex/stage'
import { dateOf } from './names'
import { options } from './options'
import { words, type PageProps } from './route'
import { Page, useTurns } from './ui'
import './codex.css'

const shelfName = (shelf: Shelf, locale: Locale) => shelf === 'neutral' ? words(locale)('中立', 'Neutral') : shelf === 'sky' ? words(locale)('天象', 'Skies') : raceById.get(shelf)!.name[locale]
/** Where the reader left off, and the small pictures taken so far. Both last for this visit. */
let mark = { key: 'unit:rifle', side: 0 as Owner }
const pictures = new Map<string, string>()
const tone = (shelf: Shelf) => ({ '--tint': tintOf(shelf) }) as CSSProperties
/** Upright, or nearly square and too narrow for three columns. The style sheet asks the same. */
const TALL = '(max-aspect-ratio: 4/5), (max-aspect-ratio: 1/1) and (max-width: 860px), (max-width: 459px)'

export default function Codex({ locale, back }: PageProps) {
  const s = words(locale), turns = useTurns(), [entry, setEntry] = useState<Entry>(() => entryBy.get(mark.key)!), [level, setLevel] = useState(entry.from), [side, setSide] = useState<Owner>(mark.side), [act, setAct] = useState<Act>('idle')
  const [rival, setRival] = useState<Entry | null>(null), [picking, setPicking] = useState(false)
  const [shelf, setShelf] = useState<Shelf>(entry.shelf), [only, setOnly] = useState<ClassId | null>(null), [state, setState] = useState<'all' | 'met' | 'unmet'>('all'), [text, setText] = useState('')
  const [kept] = useState(collection.read), [stage, setStage] = useState<Stage | null>(null), [trouble, setTrouble] = useState<'' | 'gl' | 'load'>(''), [dark, setDark] = useState(false), [loading, setLoading] = useState(false), [, setTaken] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), aside = useRef<HTMLElement>(null), acts = useRef<HTMLDivElement>(null)
  const met = useCallback((key: string) => key in kept.met, [kept]), found = useMemo(() => sift({ shelf, only, state, text }, met), [shelf, only, state, text, met])
  const pair = rival && entry.unit ? rival : null, can = pair ? ['idle', 'move', 'fire'] as const : actsOf(entry), now: Act = can.includes(act) ? act : can[0] ?? 'idle', rows = picking ? found.filter(o => o.unit && o !== entry) : found, neutral = entry.shelf === 'neutral', paints: readonly Owner[] = neutral && !pair ? [2, 0, 1] : [0, 1], /* A place works for whoever holds it, so it needs an owner to be seen at work. */ paint = entry.site && now === 'fire' && side === 2 ? 0 : paints.includes(side) ? side : paints[0]

  const open = useCallback((next: Entry) => {
    setEntry(next); setLevel(next.from); setRival(null); setPicking(false); setSide(old => next.shelf === 'neutral' ? 2 : old === 2 ? 0 : old); mark = { key: next.key, side: next.shelf === 'neutral' ? 2 : 0 }
    setShelf(next.shelf)
  }, [])
  const choose = (next: Entry) => { if (picking) { setRival(next); setPicking(false); setAct('idle'); if (matchMedia(TALL).matches) scrollTo({ top: 0, behavior: options().calm ? 'auto' : 'smooth' }) } else { const word = text; open(next); if (word) setShelf(next.shelf) } }
  /** From a link inside the facts: the list has to show where one has gone. */
  const visit = (next: Entry) => { setText(''); setOnly(null); setState('all'); open(next); aside.current?.scrollTo(0, 0) }

  // ---- the stage
  useEffect(() => {
    if (!canvas.current || !box.current) return
    const { calm, glow, dust, sharp } = options(), node = box.current
    let made: Stage
    try { made = new Stage(canvas.current, { calm, glow, dust, sharp }) } catch { setTrouble('gl'); return }
    const fit = () => {
      const all = node.getBoundingClientRect(), tall = matchMedia(TALL).matches, left = list.current?.getBoundingClientRect(), right = aside.current?.getBoundingClientRect(), low = acts.current?.getBoundingClientRect()
      made.resize(all.width, all.height, tall || !left || !right || !low ? { top: 8, bottom: 8, left: 0, right: 0 } : { left: left.right - all.left, right: all.right - right.left, top: all.height > 520 ? 64 : 48, bottom: all.bottom - low.top })
    }
    const watch = new ResizeObserver(fit)
    watch.observe(node); if (aside.current) watch.observe(aside.current); if (acts.current) watch.observe(acts.current); fit(); setStage(made)
    // Rolling the wheel over the stage must not scroll the page, which only a listener of this kind can prevent.
    const wheel = (event: WheelEvent) => { made.closer(roll(event, .0014)) }, lost = (event: Event) => { event.preventDefault(); setDark(true) }, again = () => setDark(false)
    const picture = canvas.current; picture.addEventListener('wheel', wheel, { passive: false }); picture.addEventListener('webglcontextlost', lost); picture.addEventListener('webglcontextrestored', again)
    return () => { watch.disconnect(); picture.removeEventListener('wheel', wheel); picture.removeEventListener('webglcontextlost', lost); picture.removeEventListener('webglcontextrestored', again); setDark(false); made.dispose(); setStage(null) }
  }, [])
  const wish = useRef(now); wish.current = now
  useEffect(() => {
    if (!stage || !shown(entry)) return
    let gone = false
    const cast = { entry, level, side: paint, ...pair && { rival: { entry: pair, level: 1 } } }
    setLoading(true)
    librariesOf(racesFor(cast)).then(libraries => { if (gone) return; stage.show(cast, libraries, wish.current); setLoading(false); setTrouble('') }, () => { if (!gone) { setLoading(false); setTrouble('load') } })
    return () => { gone = true }
  }, [stage, entry, level, paint, pair])
  useEffect(() => { if (stage && !loading) stage.perform(now) /* a new exhibit starts by itself */ }, [now]) // eslint-disable-line react-hooks/exhaustive-deps
  // Small pictures for whoever is in the list, a race at a time.
  useEffect(() => {
    if (!stage) return
    let gone = false
    const missing = found.filter(o => !pictures.has(o.key) && partsOf(o, o.from).length), races = [...new Set(missing.map(o => o.shelf))]
    void (async () => { for (const id of races) { const libraries: Library[] = await librariesOf(id === 'neutral' || id === 'sky' ? [] : [id as RaceId]).catch(() => []); if (gone || !libraries.length) return; for (const o of missing) if (o.shelf === id) stage.want(o, libraries, url => { pictures.set(o.key, url); setTaken(n => n + 1) }) } })()
    return () => { gone = true; stage.forget() }
  }, [stage, found])

  // ---- fingers, mouse and keys
  const fingers = useRef(new Map<number, [number, number]>())
  const down = (event: PointerEvent) => { event.currentTarget.setPointerCapture(event.pointerId); fingers.current.set(event.pointerId, [event.clientX, event.clientY]); stage?.hold(true) }
  const move = (event: PointerEvent) => {
    const all = fingers.current, before = all.get(event.pointerId)
    if (!before || !stage) return
    const gap = () => { const [a, b] = [...all.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }, wide = all.size > 1 ? gap() : 0, high = event.currentTarget.clientHeight || 1
    all.set(event.pointerId, [event.clientX, event.clientY])
    if (all.size > 1) stage.closer(gap() / Math.max(1, wide)); else stage.turn((event.clientX - before[0]) / high, (event.clientY - before[1]) / high)
  }
  const up = (event: PointerEvent) => { fingers.current.delete(event.pointerId); if (!fingers.current.size) stage?.hold(false) }
  const steer = (event: Press) => {
    const { key } = event, turn = { a: [-.06, 0], d: [.06, 0], w: [0, .05], s: [0, -.05] }[key.toLowerCase()]
    if (turn) stage?.turn(turn[0], turn[1]); else if (key === '+' || key === '=') stage?.closer(1.15); else if (key === '-') stage?.closer(1 / 1.15); else return
    event.preventDefault()
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement, by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key], sideways = event.key === 'ArrowLeft' || event.key === 'ArrowRight'
      if (event.key === 'Escape' && (picking || rival)) { event.preventDefault(); setPicking(false); if (!picking) setRival(null); return }
      // Sideways moves the caret while one is searching; up and down scroll what there is to read.
      if (!by || event.altKey || event.ctrlKey || event.metaKey || !rows.length || target.tagName === 'INPUT' && sideways || target.closest('.sx-facts') && !sideways && !target.closest('button')) return
      event.preventDefault()
      const at = rows.indexOf(picking ? rival ?? entry : entry), next = rows[at < 0 ? by > 0 ? 0 : rows.length - 1 : (at + by + rows.length) % rows.length]
      if (picking) { const row = list.current?.querySelector<HTMLElement>(`[data-key='${next.key}']`), held = document.activeElement?.closest<HTMLElement>('[data-key]'), all = [...list.current?.querySelectorAll<HTMLElement>('[data-key]') ?? []]; (held ? all[(all.indexOf(held) + by + all.length) % all.length] : row)?.focus(); return }
      open(next); if (document.activeElement?.closest('[data-key]')) requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-key='${next.key}']`)?.focus({ preventScroll: true }))
    }
    addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true)
  })
  useEffect(() => {
    // On low screens the whole column scrolls, filters and all, not only the rows.
    const node = list.current?.querySelector<HTMLElement>('[aria-current]'), rows = node?.closest<HTMLElement>('.sx-rows'), room = rows && getComputedStyle(rows).overflowY === 'visible' ? list.current : rows
    if (!node || !room) return
    // Only the list itself moves, never the page.
    const a = node.getBoundingClientRect(), b = room.getBoundingClientRect()
    if (room.scrollWidth > room.clientWidth + 4) room.scrollLeft += a.left - b.left - (b.width - a.width) / 2; else if (a.top < b.top + 30 || a.bottom > b.bottom) room.scrollTop += a.top - b.top - (b.height - a.height) / 2
  }, [entry, shelf, found, turns])

  // ---- the page
  const { met: seen, own, all } = tallyOf(shelf, kept), stamps = [['met', '见过', 'Met'], ['built', '建过', 'Built'], ['used', '用过', 'Used']] as const, stamp = (o: Entry) => o.key in kept.used ? s('用过', 'Used') : o.key in kept.built ? s('建过', 'Built') : met(o.key) ? s('见过', 'Met') : ''
  const sides = [s('己方', 'Own'), s('敌方', 'Enemy'), s('无主', 'Nobody’s')]
  const actName = (id: Act) => id === 'idle' ? s('站定', 'Idle') : id === 'move' ? entry.unit?.armor === 'air' && !pair ? s('飞行', 'Fly') : s('行进', 'Walk') : pair ? s('对射', 'Duel') : entry.build?.troops ? s('出兵', 'Send troops') : entry.site && entry.id !== 'skygun' ? s('启动', 'At work') : entry.tactic || entry.resort ? s('施放', 'Cast') : entry.sky ? s('降临', 'Strike') : s('攻击', 'Attack')
  const levelName = (n: number) => entry.kind === 'hall' ? [s('刚建成', 'New'), s('研发 1 项', '1 done'), s('研发 2 项', '2 done'), s('全部完成', 'All done')][n - 1] : s(`${n} 级`, `Lv ${n}`)
  return <Page className="sx-page" title={s('军团图鉴', 'Legion codex')} locale={locale} onBack={back} tools={<p className="sx-total"><span>{s('见过', 'Met')} <b>{ENTRIES.filter(o => met(o.key)).length}</b> / {ENTRIES.length}</span></p>}>
    <div className="sx-stage" ref={box}><canvas ref={canvas} tabIndex={0} role="img" aria-label={s(`${entry.name.zh}的立体展示。拖动或按 W、A、S、D 转动，滚轮或加减键缩放`, `${entry.name.en} in 3D. Drag or press W, A, S, D to turn, wheel or plus and minus to zoom`)} data-off={!shown(entry) || dark || trouble === 'gl' || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={steer} />
      {!shown(entry) && <div className="sx-sign" style={tone(entry.shelf)}><Glyph name={glyphOf(entry)} size={210} /></div>}
      {(dark || trouble) && shown(entry) && <p className="sx-trouble" role="status">{dark || trouble === 'gl' ? s('这台设备现在画不出立体模型，资料照常可看。', 'This device cannot draw the models right now. The facts are all here.') : s('模型没有载入成功，换一项或稍后再试。', 'The models did not load. Pick another entry or try again later.')}</p>}
      {loading && !dark && !trouble && <p className="sx-wait" role="status">{s('正在搬上展台…', 'Being brought in…')}</p>}</div>
    <div className="sx-list" ref={list}>
      <div className="sx-shelves" role="group" aria-label={s('种族', 'Race')}>{SHELVES.map(id => <button type="button" key={id} aria-pressed={id === shelf && !text} aria-label={shelfName(id, locale)} title={shelfName(id, locale)} style={tone(id)} onClick={() => { setShelf(id); setText(''); if (id === 'neutral' || id === 'sky') setOnly(null) }}><Glyph name={id === 'neutral' ? 'relics' : id === 'sky' ? 'flare' : raceGlyph(id)} size={24} /></button>)}</div>
      <div className="sx-shelf" style={tone(shelf)}><h2>{text ? s('搜索结果', 'Search results') : shelfName(shelf, locale)}</h2>{!text && <p><span>{s(`见过 ${seen}/${all}`, `Met ${seen}/${all}`)}</span><span>{s(`亲手用过 ${own}`, `In your hands ${own}`)}</span></p>}{!text && <i style={{ '--at': seen / all, '--own': own / all } as CSSProperties} />}</div>
      <label className="sx-search"><Glyph name="eye" size={16} /><input type="search" value={text} placeholder={s('搜名字', 'Find a name')} aria-label={s('搜名字', 'Find a name')} onChange={event => setText(event.target.value)} /></label>
      <div className="sx-chips"><div role="group" aria-label={s('类别', 'Class')}>{(shelf === 'sky' && !text ? [] : CLASSES).map(({ id, name }) => <button type="button" key={id} aria-pressed={id === only} onClick={() => setOnly(only === id ? null : id)}>{name[locale]}</button>)}</div>
        <div role="group" aria-label={s('收集', 'Collection')}>{([['met', s('见过', 'Met')], ['unmet', s('没见过', 'Not yet met')]] as const).map(([id, name]) => <button type="button" key={id} aria-pressed={id === state} onClick={() => setState(state === id ? 'all' : id)}>{name}</button>)}</div></div>
      {picking && <p className="sx-picking" role="status"><span>{s(`选一个兵种和${entry.name.zh}对比`, `Pick a unit to put beside ${entry.name.en}`)}</span><button type="button" onClick={() => setPicking(false)}>{s('取消', 'Cancel')}</button></p>}
      <div className="sx-rows">{rows.map((o, k) => <div key={o.key}>{(k === 0 || rows[k - 1].kind !== o.kind || rows[k - 1].shelf !== o.shelf) && <h3>{KIND_NAMES[o.kind][locale]}</h3>}
        <button type="button" data-key={o.key} aria-current={o === entry || o === pair || undefined} data-met={met(o.key) || undefined} style={tone(o.shelf)} onClick={() => choose(o)}><i style={pictures.has(o.key) ? { backgroundImage: `url(${pictures.get(o.key)})` } : undefined}>{!pictures.has(o.key) && <Glyph name={glyphOf(o)} size={24} />}</i><b>{o.name[locale]}</b><small>{stamp(o)}</small></button></div>)}
        {!rows.length && <p className="sl-empty">{s('没有符合的条目', 'Nothing fits')}</p>}</div>
    </div>
    <div className="sx-acts" ref={acts}>
      {can.length > 1 || can[0] === 'fire' ? <div role="group" aria-label={s('动作', 'Action')}>{can.map(id => <button type="button" key={id} aria-pressed={id === now && can.length > 1} onClick={() => { if (id === now) stage?.perform(id); setAct(id) }}>{actName(id)}</button>)}</div> : null}
      {entry.levels > 1 && !pair && <div data-levels role="group" aria-label={s('外观等级', 'Look by level')}>{Array.from({ length: entry.levels - entry.from + 1 }, (_, k) => k + entry.from).map(n => <button type="button" key={n} aria-pressed={n === level} onClick={() => setLevel(n)}>{levelName(n)}</button>)}</div>}
      {entry.kind !== 'sky' && !pair && <div role="group" aria-label={s('阵营颜色', 'Army colour')}>{paints.map(id => <button type="button" key={id} data-side={id} aria-pressed={id === paint} aria-label={sides[id]} onClick={() => { setSide(id); mark.side = id; if (id === 2 && entry.site) setAct('idle') }}><u /><span>{sides[id]}</span></button>)}</div>}
      {shown(entry) && <div data-zoom role="group" aria-label={s('缩放', 'Zoom')}><button type="button" aria-label={s('拉远', 'Farther')} onClick={() => stage?.closer(1 / 1.25)}>−</button><button type="button" aria-label={s('拉近', 'Closer')} onClick={() => stage?.closer(1.25)}>+</button></div>}
    </div>
    <aside className="sx-facts" ref={aside} style={tone(entry.shelf)} aria-live="polite">
      <header><small>{pair ? s('并排对比', 'Side by side') : [entry.shelf === 'sky' ? '' : shelfName(entry.shelf, locale), KIND_NAMES[entry.kind][locale]].filter(Boolean).join(' · ')}</small><h2>{pair ? `${entry.name[locale]} ${s('对', 'v')} ${pair.name[locale]}` : entry.name[locale]}</h2>{!pair && <p>{entry.tip[locale]}</p>}</header>
      {entry.unit && <p className="sx-tools">{pair ? <><button type="button" onClick={() => setPicking(true)}>{s('换一个对手', 'Another one')}</button><button type="button" onClick={() => setRival(null)}>{s('结束对比', 'Stop comparing')}</button></> : <button type="button" aria-pressed={picking} onClick={() => setPicking(!picking)}><Glyph name="swords" size={16} />{s('对比另一个兵种', 'Compare with another')}</button>}</p>}
      {pair ? <Versuses a={entry} b={pair} locale={locale} /> : <><Facts entry={entry} level={level} locale={locale} open={visit} />
        {entry.unit && entry.race && <section><h3>{s('种族天赋', 'Gift of the race')}</h3><p><b>{entry.race.gift.name[locale]}</b> {entry.race.gift.tip[locale]}</p></section>}
        <section className="sx-record"><h3>{s('你的记录', 'Your record')}</h3>{met(entry.key) ? <ul>{stamps.map(([id, zh, en]) => { const at = since(kept[id], entry.key); return at !== null && <li key={id}><span>{s('首次' + { met: '遇见', built: '建造', used: '使用' }[id], en + ' first')}</span><time>{dateOf(at, locale)}</time></li> })}</ul> : <p>{s('还没在战场上见过', 'Not met in battle yet')}</p>}</section></>}
    </aside>
  </Page>
}
