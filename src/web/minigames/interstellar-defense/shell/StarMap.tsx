// The campaign on one map: five routes to the gate, what branches off from them, and the last watches at the gate itself. It can be pushed
// about and brought closer; whoever would rather read finds the same in a plain list.
import { useEffect, useMemo, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { Icon } from '../../../icons'
import { kickerOf, Stars, Terrain } from '../cards'
import { raceById, RACES } from '../content'
import { hush, say } from '../desk'
import { Glyph, raceGlyph, skyGlyph } from '../glyphs'
import { getLevel, GRADES, LEVEL_COUNT, TALES } from '../levels'
import { MAPS } from '../maps'
import { readSave } from '../save'
import { skyById } from '../sky'
import { tale } from '../store'
import { SCENES, SCRIPTS } from '../story'
import type { SceneId } from '../story/types'
import { FINALE, lit, open, STAR_COUNT, storyOf, TASK_COUNT, taskOf, TASKS, type Task, type TaskKind } from '../tasks'
import { clock, folds } from '../text'
import type { RaceId } from '../types'
import type { Desk } from './App'
import { CHART, CX, CY, DUST, lampAt, nameAt, namesAt, routeOf, TALL, threadUp, WIDE } from './chart'
import { useMedia } from './hooks'
import { unclaimed } from './laurels'
import { Head, RACE_TONE } from './parts'
import { progress, suggested } from './progress'
import type { Chapter } from './router'

const KINDS: readonly { id: TaskKind | 'any' | 'short'; zh: string; en: string }[] = [{ id: 'any', zh: '全部', en: 'All' }, { id: 'story', zh: '主线', en: 'Story' }, { id: 'side', zh: '支线', en: 'Side' }, { id: 'trial', zh: '挑战', en: 'Challenge' }, { id: 'short', zh: '未满三星', en: 'Stars missing' }]
export const chapterOf = ({ kind, race }: Task): Chapter => kind === 'lesson' ? 'lessons' : kind === 'finale' ? 'gate' : race
export const tasksOf = (chapter: Chapter) => TASKS.filter(n => chapterOf(taskOf(n)) === chapter)

export function StarMap({ desk, chapter, task, onTurn }: { desk: Desk; chapter?: Chapter; task?: number; onTurn: (next: { chapter?: Chapter; task?: number }) => void }) {
  const { locale, go } = desk, s = say(locale), { won, stars, done, lamps, finished } = progress(), next = suggested(won), last = tale.read().last, files = unclaimed(), narrow = useMedia('(max-width: 860px)'), [list, setList] = useState(false), [kind, setKind] = useState<typeof KINDS[number]['id']>('any')
  const picked = task && CHART.has(task) ? task : null, shown = chapter ?? (picked ? chapterOf(taskOf(picked)) : next ? chapterOf(taskOf(next)) : 'gate')
  const fits = (n: number) => kind === 'any' || (kind === 'short' ? (won[n]?.stars ?? 0) < 3 : taskOf(n).kind === kind)
  return <main className="interstellar fl-page fl-map" data-testid="interstellar-map" data-list={list || undefined}>
    <Head bare title={s('五族战役', 'Campaign')} sub={`${s(`${done} / ${TASK_COUNT} 个任务`, `${done} of ${TASK_COUNT} tasks`)} · ★ ${stars} / ${STAR_COUNT}`} back={{ label: s('首页', 'Title page'), go: () => go({ at: 'home' }) }}>
      <div className="fl-tabs" role="group" aria-label={s('筛选', 'Filter')}>{KINDS.map(o => <button type="button" key={o.id} aria-pressed={kind === o.id} onClick={() => setKind(o.id)}>{o[locale]}</button>)}</div>
      {last > 0 && <button type="button" className="fl-last" aria-label={s('上次玩的', 'Last played')} title={s('上次玩的', 'Last played')} onClick={() => onTurn({ task: last })}><Glyph name="aim" size={18} /><span>{s('上次玩的', 'Last played')}</span></button>}
      {files > 0 && <button type="button" className="fl-files" onClick={() => go({ at: 'archive', shelf: 'honours' })}><Glyph name="star" size={18} /><span>{s('待领取', 'To collect')}</span><em>{files}</em></button>}
      <button type="button" onClick={() => setList(!list)}><Glyph name={list ? 'map' : 'book'} size={18} /><span>{list ? s('看星图', 'Star map') : s('看列表', 'List')}</span></button></Head>
    {list ? <List desk={desk} shown={shown} fits={fits} next={next} picked={picked} onTurn={onTurn} /> : <Chart desk={desk} fits={fits} next={next} picked={picked} focus={picked ?? (chapter ? tasksOf(chapter).find(n => !won[n]) ?? tasksOf(chapter)[0] : next ?? FINALE)} lamps={lamps} finished={finished} onTurn={onTurn} />}
    <Panel key={picked ?? shown} desk={desk} chapter={shown} picked={picked} next={next} narrow={narrow} onTurn={onTurn} />
  </main>
}

interface Sight { x: number; y: number; zoom: number }
function Chart({ desk, fits, next, picked, focus, lamps, finished, onTurn }: { desk: Desk; fits: (n: number) => boolean; next: number | null; picked: number | null; focus: number; lamps: ReadonlySet<RaceId>; finished: boolean; onTurn: (next: { chapter?: Chapter; task?: number }) => void }) {
  const { locale } = desk, s = say(locale), { won } = progress(), box = useRef<SVGSVGElement>(null), [size, setSize] = useState<[number, number]>([1200, 700]), [sight, setSight] = useState<Sight>({ x: CX, y: CY, zoom: 1 })
  useEffect(() => { const node = box.current!, look = () => setSize([node.clientWidth || 1, node.clientHeight || 1]), eye = new ResizeObserver(look); eye.observe(node); look(); return () => eye.disconnect() }, [])
  // At one the whole map fits; whoever has a small screen begins closer.
  const whole = Math.min(size[0] / (WIDE + 40), size[1] / (TALL + 76)), base = Math.max(whole, .36), scale = base * sight.zoom, least = whole / base
  const clamp = (at: Sight): Sight => { const zoom = Math.max(least, Math.min(4.5, at.zoom)), k = base * zoom, spare = (long: number, whole: number) => Math.max(0, (whole - long / k) / 2 + 120); const sx = spare(size[0], WIDE), sy = spare(size[1], TALL); return { zoom, x: Math.max(WIDE / 2 - sx, Math.min(WIDE / 2 + sx, at.x)), y: Math.max(TALL / 2 - sy, Math.min(TALL / 2 + sy, at.y)) } }
  const look = useRef((n: number) => { void n })
  useEffect(() => { look.current = n => { const star = CHART.get(n); if (star) setSight(at => clamp({ zoom: Math.max(at.zoom, whole < base ? 1.15 : at.zoom), x: whole < base || at.zoom > 1.05 ? star.x : CX, y: whole < base || at.zoom > 1.05 ? star.y : CY })) } })
  useEffect(() => { look.current(focus) }, [focus, size])
  const at = clamp(sight), tx = size[0] / 2 - at.x * scale, ty = size[1] / 2 - at.y * scale
  // ---- hands on the map
  const fingers = useRef(new Map<number, [number, number]>()), moved = useRef(false), pinch = useRef(0)
  const zoomAt = (factor: number, px: number, py: number) => setSight(old => { const a = clamp(old), k = base * a.zoom, zoom = Math.max(least, Math.min(4.5, a.zoom * factor)), q = base * zoom, wx = a.x + (px - size[0] / 2) / k, wy = a.y + (py - size[1] / 2) / k; return clamp({ zoom, x: wx - (px - size[0] / 2) / q, y: wy - (py - size[1] / 2) / q }) })
  const wheel = useRef(zoomAt); useEffect(() => { wheel.current = zoomAt })
  useEffect(() => { const node = box.current!, roll = (event: WheelEvent) => { event.preventDefault(); const r = node.getBoundingClientRect(); wheel.current(Math.exp(-event.deltaY * .0016), event.clientX - r.left, event.clientY - r.top) }; node.addEventListener('wheel', roll, { passive: false }); return () => node.removeEventListener('wheel', roll) }, [])
  const down = (event: PointerEvent) => { if (event.button) return; fingers.current.set(event.pointerId, [event.clientX, event.clientY]); if (fingers.current.size === 1) moved.current = false; pinch.current = 0 }
  const move = (event: PointerEvent) => {
    const from = fingers.current.get(event.pointerId)
    if (!from) return
    // A mouse that let go outside the map has nothing in hand any more.
    if (!event.buttons) { up(event); return }
    const dx = event.clientX - from[0], dy = event.clientY - from[1]
    if (!moved.current && Math.hypot(dx, dy) < 7) return
    if (!moved.current) { moved.current = true; box.current!.setPointerCapture(event.pointerId) }
    fingers.current.set(event.pointerId, [event.clientX, event.clientY])
    if (fingers.current.size > 1) { const [a, b] = [...fingers.current.values()], wide = Math.hypot(a[0] - b[0], a[1] - b[1]), r = box.current!.getBoundingClientRect(); if (pinch.current) zoomAt(wide / pinch.current, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pinch.current = wide; return }
    setSight(old => { const a = clamp(old); return clamp({ ...a, x: a.x - dx / scale, y: a.y - dy / scale }) })
  }
  const up = (event: PointerEvent) => { fingers.current.delete(event.pointerId); pinch.current = 0 }
  const grow = Math.max(1, Math.min(1.22, .8 / scale)), letters = Math.max(13.5, 12.5 / scale), big = Math.max(25, 16 / scale), small = Math.max(17, 12 / scale)
  const titles = TALES.map(({ race, name }) => ({ race, ...nameAt(race, big, small, 17 * grow), lines: [[raceById.get(race)!.name[locale], big], [name[locale], small]] as [string, number][] })), school = { x: CHART.get(2)!.x, y: CHART.get(2)!.y + 74, anchor: 'middle' as const, lines: [[s('训练场', 'Training ground'), Math.max(18, 13 / scale)]] as [string, number][] }
  // Names that would lie over one another wait until the map is closer. Whoever points at a battle reads its name in any case.
  const names = namesAt(scale > .6 ? TASKS.filter(n => fits(n) && (taskOf(n).kind !== 'finale' || scale > 2)) : [], [picked, next].filter(n => n !== null), n => taskOf(n).name[locale], letters, grow, [...titles, school], at.zoom < 1.05 && whole === base ? [(8 - tx) / scale, -ty / scale, (size[0] - 20 - tx) / scale, (size[1] - ty) / scale] : undefined)
  const choose = (n: number) => { if (!moved.current) onTurn({ task: n }) }
  const press = (n: number) => (event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onTurn({ task: n }) } }
  const node = (n: number) => {
    const star = CHART.get(n)!, task = taskOf(n), record = won[n], locked = !open(won, n), tone = RACE_TONE[task.race], r = (task.kind === 'story' ? 17 : 14) * grow
    const shape = task.kind === 'side' ? <path className="fl-node" d={`M0 ${-r - 3}L${r + 3} 0 0 ${r + 3}${-r - 3} 0Z`} /> : task.kind === 'trial' ? <path className="fl-node" d={Array.from({ length: 6 }, (_, k) => `${k ? 'L' : 'M'}${(Math.cos(k * Math.PI / 3) * (r + 2)).toFixed(1)} ${(Math.sin(k * Math.PI / 3) * (r + 2)).toFixed(1)}`).join('') + 'Z'} /> : <circle className="fl-node" r={r} />
    return <g key={n} role="button" tabIndex={0} transform={`translate(${star.x} ${star.y})`} className="fl-star" data-sign={locked ? 'shut' : 'node'} data-kind={task.kind} data-done={!!record || undefined} data-full={record?.stars === 3 || undefined} data-next={n === next || undefined} data-picked={n === picked || undefined} data-locked={locked || undefined} data-dim={!fits(n) || undefined}
      style={hush({ '--race': tone })} aria-label={`${kickerOf(task, locale)}${s('：', ': ')}${task.name[locale]}${record ? s(`，${record.stars} 颗星`, `, ${record.stars} stars`) : ''}${locked ? s('，未解锁', ', locked') : ''}`} onClick={() => choose(n)} onKeyDown={press(n)}>
      <circle className="fl-touch" r={22} /><circle className="fl-halo" r={r + 7} />{shape}<text className="fl-number" dy=".36em" style={{ fontSize: 14 * grow }}>{task.kind === 'side' ? '+' : task.kind === 'trial' ? '!' : task.index}</text>
      {record && <g className="fl-pips" transform={`translate(0 ${r + 8})`}>{[-1, 0, 1].map(k => <circle key={k} cx={k * 7} r="2.300" data-on={record.stars > k + 1 || undefined} />)}</g>}
      <text className="fl-name" x={names.get(n)?.x ?? 0} y={names.get(n)?.y ?? -r - 10} style={{ fontSize: letters, textAnchor: names.get(n)?.anchor ?? 'middle' }} data-shown={names.has(n) || undefined}>{task.name[locale]}</text>
    </g>
  }
  const dust = useMemo(() => DUST.map(([x, y, r, light], k) => <circle key={k} cx={x} cy={y} r={r} opacity={light} />), [])
  return <div className="fl-chart"><svg ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={event => { if (moved.current) { event.stopPropagation(); moved.current = false } }} aria-label={s('星图', 'Star map')}>
    <defs><radialGradient id="fl-well"><stop offset="0" stopColor="#dff6ff" stopOpacity=".95" /><stop offset=".45" stopColor="#5fb7ff" stopOpacity=".5" /><stop offset="1" stopColor="#1a2a6a" stopOpacity="0" /></radialGradient>{RACES.map(({ id }) => <radialGradient key={id} id={'fl-cloud-' + id}><stop offset="0" stopColor={RACE_TONE[id]} stopOpacity=".2" /><stop offset="1" stopColor={RACE_TONE[id]} stopOpacity="0" /></radialGradient>)}</defs>
    <g transform={`translate(${tx} ${ty}) scale(${scale})`}>
      <g className="fl-dust">{dust}</g>
      {RACES.map(({ id }) => { const { x, y } = CHART.get(storyOf(id)[3])!; return <circle key={id} cx={x} cy={y} r="300" fill={`url(#fl-cloud-${id})`} /> })}
      {TALES.map(({ race }) => <g key={race} style={hush({ '--race': RACE_TONE[race] })}><path className="fl-route" d={routeOf(race)} /><path className="fl-route fl-route-lit" d={routeOf(race)} pathLength="100" strokeDasharray={`${storyOf(race).filter(n => won[n]).length * 10} 100`} data-on={lit(won, race) || undefined} /></g>)}
      <path className="fl-route fl-route-lessons" d={[1, 2, 3, 4, 5].map(n => { const { x, y } = CHART.get(n)!; return `${n > 1 ? 'L' : 'M'}${x} ${y}` }).join('') + threadUp()} />
      {TASKS.filter(n => ['side', 'trial'].includes(taskOf(n).kind)).map(n => { const a = CHART.get(n)!, b = CHART.get(a.from!)!; return <path key={n} className="fl-branch" d={`M${b.x} ${b.y}L${a.x} ${a.y}`} style={hush({ '--race': RACE_TONE[taskOf(n).race] })} /> })}
      <g className="fl-core" data-open={finished || undefined} data-ready={open(won, FINALE) || undefined} transform={`translate(${CX} ${CY})`}><circle r="150" fill="url(#fl-well)" className="fl-core-light" /><circle className="fl-core-ring" r="96" /><circle className="fl-core-ring fl-core-thin" r="84" />{Array.from({ length: 60 }, (_, k) => <path key={k} d="M0 -104V-109" transform={`rotate(${k * 6})`} className="fl-core-tooth" />)}</g>
      {TALES.map(({ race }) => { const [x, y] = lampAt(race); return <g key={race} className="fl-lamp" data-on={lamps.has(race) || undefined} transform={`translate(${x} ${y})`} style={hush({ '--race': RACE_TONE[race] })}><circle r="15" /><circle className="fl-wick" r="7" /></g> })}
      <path className="fl-relay" d={tasksOf('gate').map((n, k) => { const { x, y } = CHART.get(n)!; return `${k ? 'L' : 'M'}${x} ${y}` }).join('')} />
      {TASKS.map(node)}
      {titles.map(({ race, x, y, anchor, lines }) => <text key={race} className="fl-title" x={x} y={y} textAnchor={anchor} style={{ ...hush({ '--race': RACE_TONE[race] }), fontSize: big, textAnchor: anchor }}>{lines[0][0]}<tspan x={x} dy="1.35em" style={{ fontSize: small }}>{lines[1][0]}</tspan></text>)}
      <text className="fl-title fl-title-lessons" x={school.x} y={school.y} style={{ fontSize: school.lines[0][1] }}>{school.lines[0][0]}</text>
    </g></svg>
    <div className="fl-zoom"><button type="button" aria-label={s('放大', 'Zoom in')} onClick={() => zoomAt(1.4, size[0] / 2, size[1] / 2)}>+</button><button type="button" aria-label={s('缩小', 'Zoom out')} onClick={() => zoomAt(1 / 1.4, size[0] / 2, size[1] / 2)}>−</button><button type="button" aria-label={s('看全图', 'Whole map')} onClick={() => setSight({ x: CX, y: CY, zoom: least })}><Icon name="fullscreen" size={17} /></button></div>
  </div>
}

/** The same as a list, chapter by chapter. */
function List({ desk, shown, fits, next, picked, onTurn }: { desk: Desk; shown: Chapter; fits: (n: number) => boolean; next: number | null; picked: number | null; onTurn: (next: { chapter?: Chapter; task?: number }) => void }) {
  const { locale } = desk, s = say(locale), { won } = progress(), chapters: Chapter[] = ['lessons', ...TALES.map(o => o.race), 'gate'], here = useRef<HTMLButtonElement>(null)
  useEffect(() => { here.current?.scrollIntoView({ block: 'nearest' }) }, [picked])
  const tile = (n: number) => { const task = taskOf(n), record = won[n]; return <button type="button" key={n} ref={n === picked ? here : undefined} data-sign={open(won, n) ? 'node' : 'shut'} data-kind={task.kind} data-grade={task.grade} data-next={n === next || undefined} data-done={!!record || undefined} data-locked={!open(won, n) || undefined} aria-pressed={n === picked} onClick={() => onTurn({ task: n })}
    title={GRADES[task.grade][locale]} aria-label={`${task.name[locale]}${record ? s(`，${record.stars} 颗星`, `, ${record.stars} stars`) : ''}`}><i>{task.kind === 'side' ? s('支线', 'Side') : task.kind === 'trial' ? s('挑战', 'Challenge') : task.index}</i><b>{task.name[locale]}</b>{record && <span className="fl-got" aria-hidden="true">{[1, 2, 3].map(k => <svg key={k} viewBox="0 0 24 24" width="14" height="14" data-on={k <= record.stars || undefined}><path d="m12 2.6 2.9 6 6.500.9-4.700 4.600 1.100 6.500L12 17.500l-5.800 3.100 1.100-6.500L2.600 9.500l6.500-.9z" /></svg>)}</span>}</button> }
  return <div className="fl-list">{chapters.map(chapter => { const all = tasksOf(chapter).filter(fits), race = TALES.find(o => o.race === chapter); return all.length > 0 && <section key={chapter} data-race={race?.race} data-open={chapter === shown || undefined} style={race && hush({ '--race': RACE_TONE[race.race] })}>
    <h2><button type="button" onClick={() => onTurn({ chapter })}><Glyph name={race ? raceGlyph(race.race) : chapter === 'gate' ? 'gate' : 'flag'} size={22} />{chapterName(chapter, locale)}<em>{race ? race.name[locale] : ''}</em></button></h2><div className="df-shelf">{all.map(tile)}</div></section> })}</div>
}
export const chapterName = (chapter: Chapter, locale: 'zh' | 'en') => chapter === 'lessons' ? locale === 'zh' ? '训练场' : 'Training ground' : chapter === 'gate' ? locale === 'zh' ? '共同终章' : 'The shared finale' : raceById.get(chapter)!.name[locale]

/** What is known about the chosen task, or about the chapter as long as none is chosen. */
const PLACES = [['一', 'first'], ['二', 'second'], ['三', 'third'], ['四', 'fourth'], ['五', 'fifth']] as const
function Panel({ desk, chapter, picked, next, narrow, onTurn }: { desk: Desk; chapter: Chapter; picked: number | null; next: number | null; narrow: boolean; onTurn: (next: { chapter?: Chapter; task?: number }) => void }) {
  const { locale, fight, play } = desk, s = say(locale), { won, lamps, finished } = progress(), seen = tale.read().scenes, start = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (picked) start.current?.focus({ preventScroll: true }) }, [picked])
  if (picked) {
    const task = taskOf(picked), record = won[picked], locked = !open(won, picked), map = MAPS.find(m => m.id === task.config.map)!, sky = task.sky && skyById.get(task.sky), about = SCRIPTS.get(picked)?.about, secret = locked && picked === TASK_COUNT
    return <aside className="fl-panel" style={hush({ '--race': RACE_TONE[task.race] })} aria-label={task.name[locale]}>
      <p className="df-kicker"><b>{kickerOf(task, locale)}</b>{task.kind !== 'lesson' && <em data-grade={task.grade}>{GRADES[task.grade][locale]}</em>}{record && <Stars n={record.stars} locale={locale} />}</p>
      <h2>{task.name[locale]}</h2><Terrain map={task.config.map} layout={task.config.layout ?? 0} /><p className="fl-about">{folds((secret ? s('五个名字，一张值班表。前四班做完，再来看最后一班', 'Five names on one roster. Finish the first four shifts before you read the last') : about?.[locale] ?? task.story[locale]))}</p>
      <ul className="fl-facts"><li><Glyph name={raceGlyph(task.race)} size={18} />{raceById.get(task.race)!.name[locale]}<i>{s('对', 'against')}</i><Glyph name={raceGlyph(task.foe)} size={18} />{raceById.get(task.foe)!.name[locale]}</li>
        <li><Glyph name="map" size={18} />{map.name[locale]}{sky && <><Glyph name={skyGlyph(sky.id)} size={18} />{sky.name[locale]}</>}</li>
        <li><Glyph name="flag" size={18} /><span>{folds(task.goal[locale])}</span></li><li><Glyph name="star" size={18} /><span>{s('第三星：', 'Third star: ')}{folds(task.third[locale])}</span></li>
        {record && !task.limit && !readSave().levels[picked].chest && <li><Glyph name="hourglass" size={18} />{s('最快 ', 'Best ')}{clock(readSave().levels[picked].seconds)}</li>}</ul>
      {locked && <p className="df-note">{picked === FINALE ? s('五盏灯全亮才开始。现在可以先试玩，不记星、不推进剧情', 'It begins when all five lamps are lit. You may try it now, but it earns no stars and does not move the story on') : s('前一班还没交。现在可以先试玩，不记星、不推进剧情', 'The shift before it is not over yet. You may try it now, but it earns no stars and does not move the story on')}</p>}
      <div className="df-ways"><button type="button" ref={start} className="df-go" onClick={() => fight(picked)}><Glyph name="swords" size={22} />{locked ? s('试玩', 'Try it') : record ? s('再打一次', 'Fight again') : s('出战', 'To battle')}</button>
        <button type="button" className="df-plain" onClick={() => onTurn({ chapter })}>{s('看整章', 'The chapter')}</button></div>
    </aside>
  }
  const all = tasksOf(chapter), got = all.reduce((sum, n) => sum + (won[n]?.stars ?? 0), 0), beat = all.filter(n => won[n]).length, race = TALES.find(o => o.race === chapter), here = next && all.includes(next) ? next : all.find(n => !won[n] && open(won, n)) ?? null
  const place = PLACES[race ? TALES.indexOf(race) : 0], left = race ? storyOf(race.race).filter(n => !won[n]).length : 0
  const scenes: [SceneId, boolean][] = race ? [[`open-${race.race}`, true], [`end-${race.race}`, !!won[storyOf(race.race)[9]]], [`after-${race.race}`, lamps.has(race.race)]] : chapter === 'gate' ? [['finale', finished]] : [['prologue', true]]
  return <aside className="fl-panel" style={race && hush({ '--race': RACE_TONE[race.race] })}>
    <p className="df-kicker"><b>{race ? s('篇章', 'Chapter') : s('任务', 'Tasks')}</b><span>{beat} / {all.length}</span><span>★ {got} / {all.length * 3}</span></p>
    <h2>{chapterName(chapter, locale)}{race && <small>{race.name[locale]}</small>}</h2>
    <p className="fl-about">{race ? raceById.get(race.race)!.tip[locale] : chapter === 'gate' ? s('五族同在一座星门上值夜。一班接着一班，直到最后一行字', 'All five peoples keep the watch at one gate, one shift after the other, down to the last line') : s('五局学会：造兵营、看雷达、抢资源、练绝活、调全局', 'Five battles to learn it: camps, radar, places, drills and command')}</p>
    {race && <p className="fl-lit" data-on={lamps.has(race.race) || undefined}><Glyph name="star" size={18} />{lamps.has(race.race) ? s(`第${place[0]}盏灯亮着`, `The ${place[1]} lamp is lit`) : s(`再赢 ${left} 场主线，第${place[0]}盏灯就亮`, `Story battles to the ${place[1]} lamp: ${left}`)}</p>}
    {race && <p className="df-note">{s('五盏灯按事情发生的先后编号，从哪一族打起都行', 'The lamps are numbered in the order in which things happened. Start with any people you like')}</p>}
    <ul className="fl-scenes">{scenes.filter(([id]) => SCENES.has(id)).map(([id, ready]) => <li key={id}><button type="button" disabled={!ready} onClick={() => play([id])}><Icon name="preview" size={18} /><span>{ready ? SCENES.get(id)!.title[locale] : s('还没到这一幕', 'Not there yet')}</span>{ready && !seen.includes(id) && <em>{s('新', 'New')}</em>}</button></li>)}</ul>
    <ol className="fl-rows">{all.map(n => { const task = taskOf(n), record = won[n]; return <li key={n}><button type="button" data-sign={open(won, n) ? 'node' : 'shut'} data-next={n === next || undefined} data-locked={!open(won, n) || undefined} onClick={() => onTurn({ task: n })}><i data-kind={task.kind}>{task.kind === 'side' ? '+' : task.kind === 'trial' ? '!' : task.index}</i><span>{task.name[locale]}</span>{record ? <b>{'★'.repeat(record.stars)}<s>{'★'.repeat(3 - record.stars)}</s></b> : <small>{GRADES[task.grade][locale]}</small>}</button></li> })}</ol>
    {here !== null && <div className="df-ways"><button type="button" className="df-go" onClick={() => fight(here)}><Glyph name="swords" size={22} />{won[here] ? s('再打一次', 'Fight again') : s('接着打', 'Go on')}<small>{taskOf(here).name[locale]}</small></button></div>}
    {narrow && <p className="df-note">{s('点一颗星看任务', 'Tap a star to see its task')}</p>}
  </aside>
}
export { getLevel, LEVEL_COUNT }
