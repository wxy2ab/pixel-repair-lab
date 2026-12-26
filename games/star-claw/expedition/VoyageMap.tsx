import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../src/shared/types'
import { raceById } from '../../../src/web/minigames/star-claw/content'
import { seeded } from '../../../src/web/minigames/star-claw/dice'
import { Glyph, raceGlyph } from '../../../src/web/minigames/star-claw/glyphs'
import { words } from '../route'
import { TINT, useTurns } from '../ui'
import { eliteById } from './foes'
import { makeRoute, stopById, type Route, type Stop } from './route'
import { visits, walked, type Log, type Mark, type Standing } from './run'
import { glyphOf, KINDS, quiet } from './words'

/** Room for a column, the height of the picture, and the margins at both ends. */
const COL = 148, H = 430, LEFT = 120, RIGHT = 150
const SIZE: Record<Stop['kind'], number> = { battle: 17, elite: 22, sky: 19, finale: 44, planet: 17, repair: 17, ruins: 16, neutral: 16 }
const spotOf = ({ x, y }: Pick<Stop, 'x' | 'y'>) => [LEFT + x * COL, 26 + y * (H - 66)] as const
const curve = (a: Pick<Stop, 'x' | 'y'>, b: Pick<Stop, 'x' | 'y'>, arc = 0) => { const [x, y] = spotOf(a), [u, v] = spotOf(b), d = (u - x) * .42; return `M${x.toFixed(1)} ${y.toFixed(1)}C${(x + d).toFixed(1)} ${(y + arc).toFixed(1)} ${(u - d).toFixed(1)} ${(v + arc).toFixed(1)} ${u.toFixed(1)} ${v.toFixed(1)}` }

/** What a stop looks like from afar. The light comes from the upper left, as everywhere. */
function Body({ stop, id }: { stop: Stop; id: string }) {
  const r = SIZE[stop.kind], random = seeded(stop.seed), tilt = -28 + random() * 40, tone = TINT[stop.foe], hue = 195 + Math.floor(random() * 195)
  if (stop.kind === 'planet') return <g strokeLinejoin="round"><path d={`M0 ${-r * 1.25}L${r * .62} ${-r * .3} ${r * .34} ${r * .95} ${-r * .3} ${r} ${-r * .66} ${-r * .2}Z`} fill="#33607c" stroke="#a9dbee" strokeWidth="1" /><path d={`M0 ${-r * 1.25} ${-r * .08} ${r * .1} ${-r * .3} ${r}M${-r * .08} ${r * .1}L${r * .62} ${-r * .3}M${-r * .08} ${r * .1}L${-r * .66} ${-r * .2}`} fill="none" stroke="#d5f1fb" strokeOpacity=".7" strokeWidth=".9" /><path d={`M${r * .7} ${-r * .75}l${r * .42} ${r * .5}-${r * .2} ${r * .75}-${r * .4}-${r * .5}Z`} fill="#25465f" stroke="#7fb6cf" strokeWidth=".9" /><path d={`M${-r} ${-r * .55}l${r * .24}-${r * .3} ${r * .16} ${r * .62}-${r * .26} ${r * .2}Z`} fill="#25465f" stroke="#7fb6cf" strokeWidth=".9" /></g>
  if (stop.kind === 'repair') return <g transform={`rotate(${tilt})`} fill="none" stroke="#c3d2ea"><ellipse rx={r * 1.2} ry={r * .52} strokeWidth="3.4" stroke="#54688f" /><ellipse rx={r * 1.2} ry={r * .52} strokeWidth="1" /><path d={`M${-r * 1.2} 0H${r * 1.2}M0 ${-r * 1.15}V${r * 1.15}`} strokeWidth="1.6" /><rect x={-r * .34} y={-r * .6} width={r * .68} height={r * 1.2} rx="3" fill="#7c90b6" /><path d={`M${-r * .34} ${-r * .15}h${r * .68}M${-r * .34} ${r * .2}h${r * .68}`} stroke="#ffdf9a" strokeWidth="1.3" /></g>
  if (stop.kind === 'ruins') return <g fill="none" strokeLinecap="round"><path d={`M${-r * 1.05} ${r * .55}A${r * 1.18} ${r * 1.18} 0 1 1 ${r * .5} ${r * .98}`} stroke="#8f7a55" strokeWidth="5" /><path d={`M${-r * 1.05} ${r * .55}A${r * 1.18} ${r * 1.18} 0 1 1 ${r * .5} ${r * .98}`} stroke="#e2cb98" strokeWidth="1.1" /><path d={`M${-r * .25} ${r}l${r * .16}-${r * 1.5} ${r * .22}-${r * .3} ${r * .2} ${r * .34} ${r * .05} ${r * 1.4}Z`} fill="#6c5b40" stroke="#d6bd88" /><path d={`M${-r * .9} ${r * 1.15}l4 3M${-r * .5} ${r * 1.4}l3-1`} stroke="#b59c6c" strokeWidth="2.4" /></g>
  if (stop.kind === 'neutral') return <g strokeLinejoin="round">{[[0, 0, 1], [-r * .95, r * .62, .62], [-r * .8, -r * .66, .55], [r * .5, r * .95, .5]].map(([x, y, k], n) => <g key={n} transform={`translate(${x} ${y}) scale(${k}) rotate(${tilt * .3})`}><path d={`M${r} 0L${-r * .3} ${-r * .5} ${-r * .75} ${-r * .3} ${-r * .55} 0 ${-r * .75} ${r * .3} ${-r * .3} ${r * .5}Z`} fill="#55617b" stroke="#c9d4e8" strokeWidth="1.2" /><path d={`M${-r * .8} 0h${-r * .5}`} stroke="#ffd68a" strokeWidth="2" /></g>)}</g>
  const star = stop.kind === 'sky', end = stop.kind === 'finale'
  return <g>
    <defs><radialGradient id={id + 'b'} cx=".32" cy=".28" r=".85">{star ? <><stop stopColor="#fffbe8" /><stop offset=".4" stopColor="#ffd9a0" /><stop offset="1" stopColor="#a8563f" /></> : end ? <><stop stopColor={tone} stopOpacity=".95" /><stop offset=".34" stopColor="#3a3350" /><stop offset="1" stopColor="#0a0a18" /></> : <><stop stopColor={`hsl(${hue} 32% 70%)`} /><stop offset=".45" stopColor={`hsl(${hue} 30% 42%)`} /><stop offset="1" stopColor={`hsl(${hue + 20} 36% 12%)`} /></>}</radialGradient><clipPath id={id + 'c'}><circle r={r} /></clipPath><radialGradient id={id + 'g'}><stop offset=".45" stopColor={star ? '#ffce8a' : tone} stopOpacity={star ? .55 : .34} /><stop offset="1" stopColor={star ? '#ffce8a' : tone} stopOpacity="0" /></radialGradient></defs>
    <circle r={r * (star ? 2.5 : end ? 2 : 1.75)} fill={`url(#${id}g)`} />
    {star && <g stroke="#ffe0ac" strokeLinecap="round" strokeOpacity=".8">{Array.from({ length: 9 }, (_, k) => { const a = k * .698 + tilt, d = 1.3 + random() * .5; return <path key={k} d={`M${Math.cos(a) * r * 1.16} ${Math.sin(a) * r * 1.16}L${Math.cos(a) * r * d} ${Math.sin(a) * r * d}`} /> })}</g>}
    <circle r={r} fill={`url(#${id}b)`} />
    {!star && <g clipPath={`url(#${id}c)`} transform={`rotate(${tilt})`} fill="none" stroke="#fff" strokeOpacity={end ? .07 : .15}>{Array.from({ length: end ? 7 : 4 }, (_, k) => <path key={k} d={`M${-r} ${-r * .7 + k * r * (end ? .24 : .42)}q${r} ${r * .22} ${r * 2} 0`} strokeWidth={1.5 + random() * r * .2} />)}</g>}
    {end && <><circle r={r} fill="none" stroke={tone} strokeOpacity=".75" strokeWidth="1.3" /><g transform={`rotate(${tilt})`} fill="none"><ellipse rx={r * 1.62} ry={r * .36} stroke={tone} strokeOpacity=".22" strokeWidth="8" /><ellipse rx={r * 1.62} ry={r * .36} stroke={tone} strokeWidth="1.2" strokeDasharray="16 5 3 5" /><path d={`M${-r * .82} ${-r * .57}A${r} ${r} 0 0 1 ${r * .82} ${-r * .57}`} strokeWidth="0" /></g><circle r={r * .2} fill={tone} /><circle r={r * .1} fill="#fff" /></>}
    {stop.kind === 'elite' && <g transform={`rotate(${tilt})`} fill="none"><ellipse rx={r * 1.62} ry={r * .4} stroke="#f0a48f" strokeWidth="4" strokeOpacity=".28" /><ellipse rx={r * 1.62} ry={r * .4} stroke="#f7c3b0" strokeWidth="1.3" /></g>}
  </g>
}
/** Clouds, stars and dust behind the route; always the same ones for the same voyage. */
function Heaven({ seed, width, route }: { seed: number; width: number; route: Route }) {
  const { stars, clouds, dust } = useMemo(() => {
    const random = seeded(seed * 7 + 5), tones = ['#2c3f86', '#3a2b6e', '#1b5672', '#5b3554', '#29457e'], middle = (col: number) => { const row = route.stops.filter(o => o.col === col); return 26 + row.reduce((s, o) => s + o.y, 0) / row.length * (H - 66) }
    return { stars: Array.from({ length: Math.round(width / 5) }, () => ({ x: random() * width, y: random() * H, r: .4 + random() ** 5 * 1.7, o: .25 + random() * .6, warm: random() < .18 })),
      clouds: Array.from({ length: Math.ceil(width / 190) }, (_, k) => ({ x: k * 200 + random() * 140, y: H * (.12 + random() * .76), rx: 130 + random() * 190, ry: 60 + random() * 90, a: random() * 80 - 40, tone: tones[Math.floor(random() * tones.length)], o: .32 + random() * .3 })),
      // The river of dust the route follows.
      dust: Array.from({ length: Math.round(width / 4) }, () => { const at = random() * (route.columns - 1), k = Math.floor(at), y = middle(k) + (middle(Math.min(route.columns - 1, k + 1)) - middle(k)) * (at - k); return { x: LEFT + at * COL, y: y + (random() + random() + random() - 1.5) * 120, r: .3 + random() * .7 } }) }
  }, [seed, width, route])
  return <g><defs>{clouds.map((c, k) => <radialGradient key={k} id={`se-cloud${k}`}><stop stopColor={c.tone} stopOpacity={c.o} /><stop offset=".55" stopColor={c.tone} stopOpacity={c.o * .36} /><stop offset="1" stopColor={c.tone} stopOpacity="0" /></radialGradient>)}</defs>
    {clouds.map((c, k) => <ellipse key={k} rx={c.rx} ry={c.ry} transform={`translate(${c.x.toFixed(0)} ${c.y.toFixed(0)}) rotate(${c.a.toFixed(0)})`} fill={`url(#se-cloud${k})`} />)}
    <g fill="#a9c4ee" fillOpacity=".34">{dust.map((o, k) => <circle key={k} cx={o.x.toFixed(1)} cy={o.y.toFixed(1)} r={o.r.toFixed(2)} />)}</g>
    {stars.map((o, k) => <circle key={k} cx={o.x.toFixed(1)} cy={o.y.toFixed(1)} r={o.r.toFixed(2)} fill={o.warm ? '#ffe2b8' : '#dbe8ff'} fillOpacity={o.o.toFixed(2)} />)}</g>
}

export function VoyageMap({ route, seed, at, goal, path, standing, picked, onPick, locale, children }: { route: Route; seed: number; at: string | null; /** Under way to. */ goal?: string | null; path: readonly Mark[]; /** Left out before the voyage has begun: then it is only a chart to look at. */ standing?: (id: string) => Standing; picked: string | null; onPick?: (id: string) => void; locale: Locale; children?: ReactNode }) {
  const s = words(locale), view = useRef<HTMLDivElement>(null), turns = useTurns(), [whole, setWhole] = useState(false), width = LEFT + (route.columns - 1) * COL + RIGHT, preview = !standing, how = (id: string): Standing => standing?.(id) ?? 'open', alive = (id: string) => how(id) === 'open' || how(id) === 'next', here = stopById(route, goal ?? at)
  const trail = walked(path).map(o => o.id)
  // Keeps the present stop a third from the left.
  const look = here ? spotOf(here)[0] : 0
  useEffect(() => { const box = view.current; if (box) box.scrollTo({ left: look * box.scrollWidth / width - box.clientWidth * .34, behavior: 'instant' as ScrollBehavior }) }, [look, width, whole, turns])
  useEffect(() => { const box = view.current, spot = picked && box?.querySelector<HTMLElement>(`[data-stop="${picked}"]`); if (!box || !spot) return; const from = spot.offsetLeft - box.scrollLeft; if (from < 70 || from > box.clientWidth - 70) box.scrollTo({ left: spot.offsetLeft - box.clientWidth / 2, behavior: 'smooth' }) }, [picked, turns])
  const drag = useRef<{ x: number; left: number; far: boolean } | null>(null)
  const down = (event: PointerEvent) => { if (event.pointerType === 'mouse' && event.button === 0) drag.current = { x: event.clientX, left: view.current!.scrollLeft, far: false } }
  const move = (event: PointerEvent) => { const d = drag.current; if (!d) return; if (!(event.buttons & 1)) { drag.current = null; return } if (Math.abs(event.clientX - d.x) > 6) d.far = true; if (d.far) view.current!.scrollLeft = d.left - event.clientX + d.x }
  const lane = (a: Stop, b: Stop, leap?: boolean) => {
    const gone = trail.some((id, k) => id === a.id && (trail[k + 1] ?? goal) === b.id), ways = !gone && how(b.id) === 'next' && a.id === at, open = alive(a.id) && alive(b.id) || ways || a.id === at && alive(b.id) && !goal
    const d = curve(a, b, leap ? (a.y + b.y < 1 ? -86 : 86) : 0)
    return <path key={a.id + b.id} d={d} data-lane={gone ? 'walked' : ways ? 'next' : open || preview ? 'open' : 'lost'} data-leap={leap || undefined} />
  }
  const starts = route.stops.filter(o => o.col === 0), port = { x: -.55, y: starts.reduce((sum, o) => sum + o.y, 0) / starts.length }
  return <div className="se-chart" data-whole={whole || undefined}><div className="se-sky" ref={view} onPointerDown={down} onPointerMove={move} onPointerUp={() => { setTimeout(() => { drag.current = null }) }} role="group" aria-label={s('航线图', 'Map of the route')}>
    <div className="se-space" inert={preview} style={{ '--ratio': width / H } as CSSProperties}>
      <svg viewBox={`0 0 ${width} ${H}`} aria-hidden="true" preserveAspectRatio="none"><Heaven seed={seed} width={width} route={route} />
        <g fill="none" strokeLinecap="round">{starts.map(o => <path key={o.id} d={curve(port, o)} data-lane={trail[0] === o.id || !trail.length && goal === o.id ? 'walked' : preview ? 'open' : !at && alive(o.id) ? how(o.id) : 'lost'} />)}{route.stops.flatMap(a => [...a.to.map(id => lane(a, stopById(route, id)!)), ...a.leap ? [lane(a, stopById(route, a.leap)!, true)] : []])}</g>
        {(() => { const [x, y] = spotOf(port); return <g transform={`translate(${x} ${y})`} fill="none" stroke="#9fc3e6"><path d="M-9 0 0-9 9 0 0 9Z" fill="#17304f" /><path d="M-15 0h6M9 0h6M0-15v6M0 9v6" /></g> })()}
        {route.stops.map(stop => { const [x, y] = spotOf(stop), far = SIZE[stop.kind] + 9, state = how(stop.id)
          return <g key={stop.id} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} data-body={state} data-picked={picked === stop.id || undefined}>
            {picked === stop.id && <circle className="se-ring" r={far + 4} />}{state === 'next' && <circle className="se-call" r={far} />}
            <Body stop={stop} id={`se-${stop.id}`} />
            {(state === 'next' || picked === stop.id || stop.kind === 'finale') && <text y={far + 14}>{stop.name[locale]}</text>}
          </g> })}
        {!preview && (() => { const [x, y] = here ? spotOf(here) : spotOf(port), r = here ? SIZE[here.kind] : 12; return <g className="se-ship" transform={`translate(${x} ${y - r - 15})`}><path d="M0 9-7-5 0-2 7-5Z" /></g> })()}
      </svg>
      {route.stops.map(stop => { const [x, y] = spotOf(stop), mark = path.findLast(o => o.id === stop.id), state = how(stop.id), foe = raceById.get(stop.foe)!.name[locale]
        const label = [s(`第 ${stop.col + 1} 站`, `Stop ${stop.col + 1}`), stop.name[locale], KINDS[stop.kind].name[locale], stop.kind === 'elite' ? eliteById.get(stop.what!)!.name[locale] : '', quiet(stop) ? '' : s(`对手${foe}`, `against ${foe}`), mark?.won === false ? s('在这里输过', 'a battle was lost here') : '', here?.id === stop.id && !preview ? s('你在这里', 'you are here') : state === 'next' ? s('可以前往', 'within reach') : state === 'passed' ? s('已经过', 'passed') : state === 'lost' ? s('已经错过', 'left behind') : ''].filter(Boolean).join(s('，', ', '))
        return <button type="button" key={stop.id} data-stop={stop.id} data-state={state} data-kind={stop.kind} aria-pressed={picked === stop.id} aria-label={label} style={{ left: x / width * 100 + '%', top: y / H * 100 + '%', '--r': SIZE[stop.kind] } as CSSProperties} onClick={() => { if (!drag.current?.far) onPick?.(stop.id) }}>
          <i><Glyph name={glyphOf(stop)} size={15} /></i>{!quiet(stop) && <em style={{ color: TINT[stop.foe] }}><Glyph name={raceGlyph(stop.foe)} size={14} /></em>}
        </button> })}
      {children}
    </div>
  </div>{!preview && <button type="button" className="se-fit" aria-pressed={whole} title={whole ? s('放大', 'Closer') : s('看全程', 'Whole route')} onClick={() => setWhole(o => !o)}><Glyph name="map" size={17} /><span>{whole ? s('放大', 'Closer') : s('看全程', 'Whole route')}</span></button>}</div>
}
/** The way that was really taken, for voyages that are over, before the whole route it was a part of. */
export function Trail({ log, locale }: { log: Pick<Log, 'nodes' | 'columns' | 'seed' | 'race'>; locale: Locale }) {
  const { nodes, columns, seed, race } = log, s = words(locale), route = useMemo(() => makeRoute(seed, columns, race), [seed, columns, race]), all = visits(nodes), way = walked(nodes), high = 300, width = 70 + (columns - 1) * COL + 90, random = seeded(seed)
  const at = (o: Pick<Mark, 'x' | 'y'>) => [70 + o.x * COL, 42 + o.y * (high - 100)] as const, bend = (a: Pick<Mark, 'x' | 'y'>, b: Pick<Mark, 'x' | 'y'>) => { const [x, y] = at(a), [u, v] = at(b), d = (u - x) * .42; return `M${x} ${y}C${x + d} ${y} ${u - d} ${v} ${u} ${v}` }
  // A later edition may draw another route from the same seed; then only what was noted on the way is shown.
  const known = nodes.every(o => { const stop = stopById(route, o.id); return stop?.x === o.x && stop.y === o.y }), end = route.stops[route.stops.length - 1]
  const tell = (o: ReturnType<typeof visits>[number]) => { const core = s(`核心 ${Math.round(o.core * 100)}%`, `core ${Math.round(o.core * 100)}%`), often = o.losses > 1 ? s(`输 ${o.losses} 次`, `lost ${o.losses} times`) : s('输 1 次', 'lost once'); return !o.losses ? core : o.won === false && !o.gentle ? often : `${often}${s('，', ', ')}${core}` }
  return <div className="se-trail" tabIndex={0} role="img" aria-label={all.map(o => `${o.name[locale]} ${KINDS[o.kind].name[locale]} ${tell(o)}`).join(s('；', '; '))}><svg viewBox={`0 0 ${width} ${high}`} style={{ minWidth: width * .62 }}>
    {Array.from({ length: Math.round(width / 9) }, (_, k) => <circle key={k} cx={(random() * width).toFixed(1)} cy={(random() * high).toFixed(1)} r={(.4 + random() ** 4 * 1.3).toFixed(2)} fill="#dbe8ff" fillOpacity={(.15 + random() * .45).toFixed(2)} />)}
    {known && <g className="se-faint">{route.stops.flatMap(a => [...a.to, ...a.leap ? [a.leap] : []].map(id => <path key={a.id + id} d={bend(a, stopById(route, id)!)} />))}{route.stops.filter(o => !all.some(v => v.id === o.id)).map(o => { const [x, y] = at(o); return <circle key={o.id} cx={x} cy={y} r={o === end ? 13 : 4.5} /> })}{!all.some(v => v.id === end.id) && <text x={at(end)[0]} y={at(end)[1] + 32}>{end.name[locale]}</text>}</g>}
    {way.slice(1).map((o, k) => <path key={k} className="se-way" d={bend(way[k], o)} />)}
    {all.map(o => { const [x, y] = at(o), big = o.kind === 'finale' ? 6 : 0, rivals = all.filter(v => v !== o && v.id.split('-')[0] === o.id.split('-')[0]), over = rivals.length > 0 && rivals.every(v => v.y > o.y), beside = !over && rivals.some(v => v.y > o.y)
      // Two attempts in the same column would write across each other: the upper one is labelled above, one between two others to the right.
      const [tx, ty, tz] = beside ? [23, -2, 13] : over ? [0, -36, -22] : [0, 32 + big, 47 + big]
      return <g key={o.id} transform={`translate(${x} ${y})`} data-won={o.won ?? 'quiet'}><circle r={15 + big} /><g transform="translate(-9 -9)"><Glyph name={o.won === false ? 'cancel' : KINDS[o.kind].glyph} size={18} /></g><text x={tx} y={ty} data-beside={beside || undefined}>{o.name[locale]}</text><text x={tx} y={tz} data-dim data-beside={beside || undefined}>{tell(o)}</text></g> })}
  </svg></div>
}
