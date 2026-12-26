// Two aides against each other, each with nothing but its own radar, watched from wherever one likes. Both armies and what both of
// them know stand side by side. Whoever has seen enough takes the left side over, in the very step the battle is in.
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { Icon } from '../../../icons'
import { BANDS } from '../bands'
import { buildById, researchById, tacticById, UNITS, unitIndex } from '../content'
import { hush, Pic, say } from '../desk'
import { Glyph, klassGlyph, raceGlyph, TACTIC_GLYPH, type GlyphName } from '../glyphs'
import { answers, answerText } from '../intel'
import { KLASSES } from '../klass'
import type { Mark } from '../ledger'
import { VIEWS, type View } from '../lens'
import { Flying, Score, Star, viewName } from '../panels'
import { Picture } from '../picture'
import { face, faceOf, portraits, type Portraits } from '../portraits'
import type { BattleView } from '../scene/view'
import { doctrineById } from '../plan'
import type { Session } from '../session'
import { current } from '../store'
import { siteById } from '../sites'
import { clock } from '../text'
import type { Side, SiteKind } from '../types'
import type { Desk } from './App'
import { useBattles, useMedia } from './hooks'
import { Displaced } from './Saves'

export interface Watching { session: Session }
const SPEEDS = [1, 2, 4, 8] as const, SIDES = [0, 1] as const
/** What a general has just decided, in a few words. What merely happened to him is not listed. */
function decision({ k, id = '', n = 0 }: Mark, locale: Desk['locale']): [GlyphName, string] | null {
  const s = say(locale), def = buildById.get(id), squad = def?.crews?.[n]?.name[locale]
  switch (k) {
    case 'asked': return def ? ['swap', s(`${def.name.zh}换成「${squad}」`, `${def.name.en}: change to ${squad}`)] : null
    case 'built': return def ? [def.role === 'radar' ? 'radar' : 'flag', s('造了', 'Built: ') + def.name[locale] + (squad ? s(`，出「${squad}」`, `, sending ${squad}`) : '')] : null
    case 'raised': return ['up', s(`${def?.name.zh ?? '核心'}升到 ${n} 级`, `${def?.name.en ?? 'Core'} raised to level ${n}`)]
    case 'learned': return ['flask', s('练成', 'Learned: ') + (researchById.get(id)?.name[locale] ?? id)]
    case 'cast': return [TACTIC_GLYPH[id] ?? 'aim', s('施放', 'Cast: ') + (tacticById.get(id)?.name[locale] ?? id)]
    case 'captured': return ['flag', s('占下', 'Took the ') + (siteById.get(id as SiteKind)?.name[locale] ?? '')]
    default: return null
  }
}
/** Everything one of the two knows and does. The colour and the name on top say whose it is. */
export function Party({ session, side, who, locale, sheet, followed, onFollow }: { session: Session; side: Side; /** What this side is called where it is not just a colour. */ who?: string; locale: Desk['locale']; sheet: Portraits | null; followed: boolean; onFollow: () => void }) {
  const s = say(locale), { battle, ledger, plan } = session, own = battle.sides[side], foe = (1 - side) as Side, { report } = own, manner = doctrineById(side ? plan.leads.find(o => o.side === 1)?.doctrine : plan.aide.doctrine)
  const camps = new Map<string, { unit: number; name: string; n: number; level: number; changing: boolean }>()
  for (const struct of battle.structs) if (struct.side === side && struct.alive && struct.def?.crews) {
    const crew = struct.def.crews[struct.retool?.crew ?? struct.crew], key = struct.def.id + crew.id, there = camps.get(key), unit = unitIndex.get(crew.troops.reduce((a, b) => UNITS[unitIndex.get(b.unit)!].power * b.count > UNITS[unitIndex.get(a.unit)!].power * a.count ? b : a).unit)!
    camps.set(key, { unit, name: crew.name[locale], n: (there?.n ?? 0) + 1, level: Math.max(there?.level ?? 0, struct.level), changing: !!there?.changing || !!struct.retool })
  }
  const guns = battle.structs.filter(o => o.side === side && o.alive && o.def?.gun).length, post = battle.structs.some(o => o.side === side && o.alive && o.def?.role === 'radar'), held = battle.contest.held(side).length
  // Several camps of one kind that change at the same moment are one decision.
  const latest: { t: number; told: [GlyphName, string]; n: number }[] = []
  for (let k = ledger.marks.length - 1; k >= 0; k--) { const mark = ledger.marks[k], told = mark.side === side && decision(mark, locale), same = told && latest.find(o => o.t === mark.t && o.told[1] === told[1]); if (same) same.n++; else if (told) { if (latest.length === 4) break; latest.push({ t: mark.t, told, n: 1 }) } }
  // The list of answers only changes with a new report.
  const advice = useMemo(() => answers(battle, side)[0], [battle, side, report]) // eslint-disable-line react-hooks/exhaustive-deps
  return <section className="fl-party" data-side={side} aria-label={own.race.name[locale]}>
    <header><Glyph name={raceGlyph(own.race.id)} size={26} /><p><b>{own.race.name[locale]}</b><small>{who ?? (side ? s('红方', 'Red') : s('蓝方', 'Blue'))}{manner && ' · ' + manner.name[locale]}</small></p>
      <button type="button" aria-pressed={followed} onClick={onFollow} title={s('镜头跟着这一方的主力', 'The camera follows the strongest of this side')}><Glyph name="follow" size={18} />{s('跟拍', 'Follow')}</button></header>
    <dl className="fl-party-sum"><div><dt>{s('兵力', 'Strength')}</dt><dd>{Math.round(own.power)}</dd></div><div><dt>{s('晶矿', 'Crystals')}</dt><dd>{Math.floor(own.gold)}<small> +{battle.income(side).toFixed(1)}</small></dd></div><div><dt>{s('资源点', 'Places')}</dt><dd>{held}</dd></div><div><dt>{s('炮塔', 'Towers')}</dt><dd>{guns}</dd></div></dl>
    <h2><Glyph name="radar" size={16} />{s('它的雷达看到的敌军', 'What its radar sees of the enemy')}</h2>
    {!post ? <p className="df-note">{s('还没造雷达，只能凭印象猜', 'No radar yet: it can only guess')}</p> : !report || report.power < 1 ? <p className="df-note">{s(`第一圈扫描 ${Math.round(own.sweep * 100)}%`, `First sweep, ${Math.round(own.sweep * 100)}%`)}</p> : <>
      <ul className="fl-party-mix">{report.seen.slice(0, 4).map(({ klass, share, unit }) => <li key={klass} style={hush({ '--share': share })}><Pic sheet={sheet} id={faceOf(foe, unit)} fallback={klassGlyph(klass)} /><span>{KLASSES[klass].name[locale]}</span><b>{Math.round(share * 100)}%</b></li>)}</ul>
      {report.threat && <p className="fl-party-threat"><Glyph name="warning" size={15} />{s(`最怕${UNITS[report.threat.unit].name.zh}：克制它的${UNITS[report.threat.victim].name.zh}`, `Fears the ${UNITS[report.threat.unit].name.en}, which beats its ${UNITS[report.threat.victim].name.en}`)}</p>}
      {advice && <p className="df-note">{s('雷达建议：', 'The radar suggests: ')}{answerText(advice, locale)[0]}</p>}</>}
    <h2><Glyph name="flag" size={16} />{s('兵营在出什么', 'What its camps send')}</h2>
    {camps.size ? <ul className="fl-party-camps">{[...camps].map(([key, { unit, name, n, level, changing }]) => <li key={key} data-changing={changing || undefined}><Pic sheet={sheet} id={face(side, UNITS[unit].id)} fallback={klassGlyph(UNITS[unit].klass)} /><span><b>{name}</b><small>{changing ? s('换编中', 'Changing') : s(`${level} 级`, `Level ${level}`)}</small></span>{n > 1 && <em>×{n}</em>}</li>)}</ul> : <p className="df-note">{s('一座兵营都没有', 'Not a single camp')}</p>}
    <h2><Glyph name="hourglass" size={16} />{s('刚做的决定', 'Latest decisions')}</h2>
    {latest.length ? <ol className="fl-party-told">{latest.map(({ t, told: [glyph, text], n }) => <li key={t + text}><time>{clock(t / 30)}</time><Glyph name={glyph} size={15} /><span>{text}{n > 1 && ` ×${n}`}</span></li>)}</ol> : <p className="df-note">{s('还没动手', 'Nothing yet')}</p>}
  </section>
}
export function WatchPage({ desk, watching, onAgain, onTakeOver, onPlay }: { desk: Desk; watching: Watching; /** The same setup once more, from the same seed or from another one. */ onAgain: (same: boolean) => void; onTakeOver: (session: Session) => void; onPlay: () => void }) {
  const { locale, go, quality, still } = desk, { session } = watching, { battle, plan } = session, s = say(locale), narrow = useMedia('(max-width: 1023px)'), low = useMedia('(max-height: 560px)'), small = narrow || low
  const [, again] = useReducer((n: number) => n + 1, 0), [speed, setSpeed] = useState<number>(1), [moving, setMoving] = useState(true), [bare, setBare] = useState(false), [shown, setShown] = useState<Side | null>(null), [sheet, setSheet] = useState<Portraits | null>(null), [broken, setBroken] = useState(false), [word, setWord] = useState(true), view = useRef<BattleView | null>(null), root = useRef<HTMLElement>(null)
  const [mine, theirs] = battle.sides.map(o => o.race.id), pilot = view.current?.pilot, flight = pilot?.flight ?? null, watched: View = pilot?.view ?? 'chief', over = session.over, band = BANDS.find(b => b.id === plan.free?.band)
  useEffect(() => { let gone = false; void portraits([mine, theirs]).then(made => { if (!gone) setSheet(made) }); return () => { gone = true } }, [mine, theirs])
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [bare])
  // A battle of one’s own takes the place of the one that has been put away.
  const saves = useBattles(), kept = saves?.some(o => o.slot === 'auto' && current(o)), [sure, setSure] = useState(false)
  useEffect(() => { if (!bare) return; setWord(true); const id = setTimeout(() => setWord(false), 2800); return () => clearTimeout(id) }, [bare])
  const look = (next: View) => { const v = view.current; if (!v) return; if (v.pilot.flight) v.land(); v.look(next); again() }
  const follow = (side: Side) => { const v = view.current; if (!v) return; if (v.pilot.flight) v.land(); v.pilot.join(side); v.look('follow'); again() }
  const fly = () => { const v = view.current; if (!v) return; if (v.pilot.flight) v.land(); else v.survey(); again() }
  const faster = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed as 1) + 1) % SPEEDS.length])
  const press = (event: React.KeyboardEvent) => {
    const key = event.key.toLowerCase(), v = view.current, there = event.target instanceof HTMLElement && event.target.closest('button, input')
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (key === 'escape') { if (bare) setBare(false); else if (flight) fly(); else if (shown !== null) setShown(null); else go({ at: 'free' }) }
    else if (key === ' ' && !there) setMoving(!moving)
    else if (key === 'f') faster()
    else if (key === 'h') setBare(!bare)
    else if (key === 'o') fly()
    else if (key === 'v') look(VIEWS[(VIEWS.indexOf(watched) + 1) % VIEWS.length])
    else if (key === '+' || key === '=') v?.zoomBy(1.2); else if (key === '-') v?.zoomBy(1 / 1.2)
    else if (key.startsWith('arrow') && v) { const by = ({ arrowleft: [70, 0], arrowright: [-70, 0], arrowup: [0, 70], arrowdown: [0, -70] } as Record<string, [number, number]>)[key]; if (flight) v.pilot.steer(key === 'arrowleft' ? -1 : key === 'arrowright' ? 1 : 0, key === 'arrowup' ? 1 : key === 'arrowdown' ? -1 : 0); else v.pan(...by) }
    else return
    event.preventDefault()
  }
  const insets = useMemo(() => bare ? { top: 0, right: 0, bottom: 0, left: 0 } : small ? { top: low ? 48 : 92, right: 4, bottom: low ? 62 : 112, left: 4 } : { top: 74, right: 316, bottom: 78, left: 316 }, [bare, small, low])
  const party = (side: Side) => <Party key={side} session={session} side={side} locale={locale} sheet={sheet} followed={watched === 'follow' && !flight && pilot?.beside === side} onFollow={() => follow(side)} />
  const winner = battle.winner === null ? null : battle.sides[battle.winner].race.name[locale]
  return <main ref={root} tabIndex={-1} className="interstellar fl-watch" data-testid="interstellar-watch" data-bare={bare || undefined} data-small={small || undefined} onKeyDown={press} onKeyUp={event => { if (event.key.startsWith('Arrow')) view.current?.pilot.steer(0, 0) }}
    /* After a click the keys belong to the battle again: space stops it and does not press the same button once more. */ onClick={event => { if (event.detail) root.current?.focus({ preventScroll: true }) }}>
    <Picture session={session} quality={quality} calm={still} moving={moving && !over} speed={speed} step={() => { session.step(); return !session.over }} hands sound insets={insets} label={s('两位副官正在交战', 'Two aides fighting')}
      onOpen={made => { view.current = made; made.showAll(); Object.assign(root.current!, { session, battle, view: made }); again(); return () => { view.current = null } }} onTick={again} onBroken={() => setBroken(true)} onTap={() => bare && setBare(false)} />
    {broken && <p className="df-broken" role="alert">{s('这台设备画不出战场。换一个浏览器，或者打开硬件加速再试', 'This device cannot draw the battlefield. Try another browser, or switch on hardware acceleration')}</p>}
    {bare ? word && <p className="fl-watch-word" role="status">{s('点一下画面或按 Esc，界面就回来', 'Tap the picture or press Esc to bring everything back')}</p> : <>
      <div className="fl-watch-top"><Score battle={battle} side={0} locale={locale} sheet={sheet} watched /></div>
      {small ? shown !== null && <div className="fl-watch-sheet"><div className="fl-tabs" role="tablist">{SIDES.map(side => <button type="button" role="tab" key={side} aria-selected={shown === side} aria-pressed={shown === side} data-side={side} onClick={() => setShown(side)}><Glyph name={raceGlyph(battle.sides[side].race.id)} size={18} />{battle.sides[side].race.name[locale]}</button>)}
        <button type="button" className="fl-notch" onClick={() => setShown(null)} aria-label={s('收起', 'Close')}><Icon name="close" size={18} /></button></div>{party(shown)}</div> : SIDES.map(party)}
      {watched === 'follow' && !flight && pilot && !over && <Star battle={battle} index={pilot.following ? pilot.star : -1} locale={locale} onNext={() => look('follow')} />}
      {flight && pilot && <Flying battle={battle} side={0} locale={locale} watched sight={pilot.sight} done={pilot.done} sights={flight.round.sights.map(o => ({ at: o.at / (flight.round.x.length - 1), what: o.what }))} swift={flight.swift} onLand={fly} onSwift={factor => { pilot.hurry(factor); again() }} />}
      <nav className="fl-watch-bar" aria-label={s('观战', 'Watching')}>
        <button type="button" onClick={() => go({ at: 'free' })} aria-label={s('返回', 'Back')} title={s('返回（Esc）', 'Back (Esc)')}><Icon name="previous" size={20} /></button>
        <button type="button" className="fl-watch-play" onClick={() => setMoving(!moving)} disabled={over} aria-pressed={!moving} title={s('暂停（空格）', 'Pause (space)')}><Glyph name={moving ? 'pause' : 'play'} size={20} /><span>{moving ? s('暂停', 'Pause') : s('继续', 'Resume')}</span></button>
        <button type="button" onClick={faster} disabled={over} title={s('速度（F）', 'Speed (F)')} aria-label={s('速度 ', 'Speed ') + speed + '×'}>{speed}×</button>
        <span className="fl-watch-views" role="group" aria-label={s('视角', 'Views')}>{VIEWS.map(id => <button type="button" key={id} aria-pressed={!flight && watched === id} onClick={() => look(id)} title={viewName(id, locale)}><Glyph name={id === 'chief' ? 'eye' : id} size={19} /><span>{viewName(id, locale)}</span></button>)}
          <button type="button" aria-pressed={!!flight} onClick={fly} title={s('侦察机（O）', 'Drone (O)')}><Glyph name="drone" size={19} /><span>{s('侦察机', 'Drone')}</span></button></span>
        {small && <button type="button" aria-pressed={shown !== null} onClick={() => setShown(shown === null ? 0 : null)} title={s('双方情报', 'What both know')}><Glyph name="radar" size={19} /><span>{s('双方情报', 'Both sides')}</span></button>}
        <button type="button" onClick={() => setBare(true)} title={s('隐藏界面（H）', 'Hide everything (H)')}><Icon name="collapse" size={19} /><span>{s('隐藏界面', 'Hide')}</span></button>
        <button type="button" className="fl-watch-take" disabled={over} onClick={() => onTakeOver(session)} title={s(`从这一步起由你指挥${battle.sides[0].race.name.zh}，不计成绩`, `Take command of ${battle.sides[0].race.name.en} from this step on. It does not count`)}><Glyph name="swords" size={19} /><span>{small ? s('接手', 'Take over') : s('接手蓝方练习', 'Take over blue')}</span></button></nav>
      {winner && <section className="fl-watch-end" role="status"><small>{clock(battle.time)}{band && ' · ' + band.name[locale]}</small><h1>{s(`${winner}赢了`, `Winner: ${winner}`)}</h1>
        <p>{({ core: s('打掉了对方的核心', 'The other core has fallen'), burnt: s('两座核心都被风暴灼烧，对方先撑不住', 'The storm burnt both cores, and the other one gave in first'), hold: s('核心撑到了最后', 'The core held to the end') } as Record<string, string>)[session.ledger.ending ?? 'core']}{s('。这是旁观的战斗，不记战绩', '. You only watched, so nothing has been recorded')}</p>
        {sure && <Displaced locale={locale} slot="auto" />}
        <div><button type="button" className="df-go" disabled={saves === null} onClick={() => { if (kept && !sure) setSure(true); else onPlay() }}><Glyph name="swords" size={20} />{sure ? s('确定，我来打', 'Yes, I’ll lead') : s('同样的开局，我来打', 'The same start, led by me')}</button><button type="button" className="df-plain" onClick={() => onAgain(false)}><Glyph name="dice" size={18} />{s('换个种子再看', 'Another one')}</button><button type="button" className="df-plain" onClick={() => onAgain(true)}><Glyph name="swap" size={18} />{s('这场从头再看', 'Watch it again')}</button><button type="button" className="df-plain" onClick={() => go({ at: 'free' })}>{s('返回', 'Back')}</button></div></section>}
    </>}
  </main>
}
