// The last battles and the ones the player wants to keep: what became of each, its whole report, and the replay. And the report that
// unfolds on the card after a battle, with the same replay behind it.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../../icons'
import { Stars } from '../cards'
import type { Outcome } from '../conclude'
import { raceById } from '../content'
import { say } from '../desk'
import { Glyph, raceGlyph } from '../glyphs'
import { MAPS } from '../maps'
import { portraits, type Portraits } from '../portraits'
import { reportOf } from '../report'
import type { Session } from '../session'
import { readSave } from '../save'
import { fits, restore, unpack } from '../snapshot'
import { DEAR, dropTape, holdDear, KEPT, openShelf, records, tapeOf, type Reel } from '../store'
import type { Tape } from '../tape'
import { clock } from '../text'
import type { RaceId } from '../types'
import type { Desk } from './App'
import { useReels } from './hooks'
import { when } from './parts'
import { watched } from './progress'
import { battleName, Replay } from './Replay'
import { Report } from './Report'

type Trouble = 'gone' | 'damaged' | 'foreign'
interface Found { tape: Tape; /** As it stood at the end, with the books of the whole battle. */ session: Session }
/** A battle from the shelf, or the reason why it cannot be read. */
async function find(id: string): Promise<Found | Trouble> {
  const tape = await tapeOf(id)
  // A task may have changed without the edition noticing: whatever cannot be told now would break the page later.
  if (tape) try { const session = restore(tape.keys[tape.keys.length - 1]); reportOf(session); return { tape, session } } catch { return 'foreign' }
  try {
    const packed = await (await openShelf()).get<string>('tapes', id)
    if (!packed) return 'gone'
    const { keys } = await unpack(packed) as Partial<Tape>
    return Array.isArray(keys) && keys.some(key => !fits(key)) ? 'foreign' : 'damaged'
  } catch { return 'damaged' }
}
function useSheet([own, foe]: readonly [RaceId, RaceId] | readonly [], guests: boolean): Portraits | null {
  const [sheet, setSheet] = useState<Portraits | null>(null)
  useEffect(() => { if (!own || !foe) return; let gone = false; void portraits([own, foe], guests).then(made => { if (!gone) setSheet(made) }); return () => { gone = true } }, [own, foe, guests])
  return sheet
}

export function Reports({ desk, id }: { desk: Desk; id?: string }) {
  // Behind the point stands the step a replay begins at.
  const [, battle, step] = /^(.+?)(?:\.(\d+))?$/.exec(id ?? '') ?? []
  return battle ? <BattlePage key={battle} desk={desk} id={battle} step={step === undefined ? null : Number(step)} /> : <Shelf desk={desk} />
}

// ---------------------------------------------------------------- the list
/** How it went, in one or two words. */
function resultOf({ end, face: { held, purpose } }: Reel, locale: Desk['locale']) {
  const s = say(locale)
  return end && (purpose === 'watch' || purpose === 'demo') ? end.won ? s('蓝方胜', 'Blue won') : s('红方胜', 'Red won')
    : held !== undefined ? s(`守住 ${held} 波`, `${held} wave${held === 1 ? '' : 's'} held`)
    : !end ? s('没打完', 'Not finished') : end.won ? s('胜利', 'Won') : s('战败', 'Lost')
}
function Against({ races, locale }: { races: Reel['face']['races']; locale: Desk['locale'] }) {
  const [own, foe] = races.map((id, k) => <i key={k}><Glyph name={raceGlyph(id)} size={17} />{raceById.get(id)?.name[locale]}</i>)
  return <span>{own}<small>{say(locale)('对', 'against')}</small>{foe}</span>
}
/** Where, for how long and when. Each of them stays in one piece where the line has to break. */
const placed = ({ at, face: { map, seconds } }: Reel, locale: Desk['locale']) => [MAPS.find(o => o.id === map)?.name[locale], clock(seconds), when(at, locale)].flatMap((text, k) => text ? <i key={k} data-day={k === 2 || undefined}>{text}</i> : [])
/** Keep it or let it go. Whatever cannot be had back takes a second press. */
function Acts({ reel, locale, full, onFull, onGone, onKeys, words = false }: { reel: Reel; locale: Desk['locale']; full: boolean; onFull: () => void; onGone?: () => void; /** It was done with the keys: whether the battle is gone or only stands elsewhere now. */ onKeys?: (gone: boolean) => void; words?: boolean }) {
  const s = say(locale), [sure, setSure] = useState(false), { id, dear } = reel
  useEffect(() => { if (!sure) return; const timer = setTimeout(() => setSure(false), 5000); return () => clearTimeout(timer) }, [sure])
  return <><button type="button" aria-pressed={dear} aria-label={s('收藏', 'Favourite')}
      title={dear ? s(`取消收藏。之后它只在最近 ${KEPT} 局里才会留着`, `Let it go. It then stays only as long as it is one of the last ${KEPT}`) : s('收藏，一直留着', 'Keep it for good')}
      onClick={event => { if (!event.detail) onKeys?.(false); if (!dear && full) onFull(); else void holdDear(id, !dear).then(done => { if (!done) onFull() }) }}>
      <Glyph name="star" size={19} />{words && <span>{dear ? s('已收藏', 'Kept') : s('收藏', 'Keep')}</span>}</button>
    <button type="button" className={sure ? 'fl-danger' : undefined} aria-label={sure ? s('确定删掉', 'Yes, delete it') : s('删掉', 'Delete')} title={s('删掉战报和回放', 'Delete the report and the replay')}
      onClick={event => { if (!sure) setSure(true); else { if (!event.detail) onKeys?.(true); onGone?.(); void dropTape(id) } }}>
      {sure ? <span>{s('确定删掉', 'Delete it')}</span> : words ? <><Glyph name="cancel" size={18} /><span>{s('删掉', 'Delete')}</span></> : <Glyph name="cancel" size={19} />}</button></>
}
function ReelCard({ reel, desk, full, onFull, onKeys }: { reel: Reel; desk: Desk; full: boolean; onFull: () => void; onKeys: (gone: boolean) => void }) {
  const { locale, go } = desk, s = say(locale), { id, end, face } = reel
  // Whoever has only looked on has neither won nor lost, and an endless watch has no other end.
  const plain = face.purpose === 'watch' || face.purpose === 'demo' || face.held !== undefined
  return <li className="rp-reel" data-reel={id} data-won={plain ? undefined : end?.won}>
    <button type="button" className="rp-open" onClick={() => go({ at: 'archive', shelf: 'reports', id })}><b>{battleName(face, locale)}<em>{resultOf(reel, locale)}</em>{!!end?.won && !!face.task && <Stars n={end.stars} locale={locale} />}</b>
      <Against races={face.races} locale={locale} /><small>{placed(reel, locale)}{(face.trial || face.purpose === 'drill') && <i>{s('不计成绩', 'did not count')}</i>}{face.chest && <i>{s('开过藏宝', 'chest opened')}</i>}</small></button>
    <div className="rp-acts"><Acts reel={reel} locale={locale} full={full} onFull={onFull} onKeys={onKeys} /></div></li>
}
/** How often the player has fought, by kind. Battles with rules of one's own stand by themselves, as the page for free battles promises. */
function Tallies({ locale }: { locale: Desk['locale'] }) {
  const s = say(locale), { task, free, custom, endless } = records.read(), best = watched()
  const kinds = ([[s('任务', 'Missions'), task], [s('自由对战', 'Free battles'), free], [s('自定义局', 'Custom battles'), custom]] as const).filter(([, { fought }]) => fought)
  if (!kinds.length && !endless) return null
  // The edition before this one kept the stars, but not how many battles they had taken.
  const older = Object.keys(readSave().levels).length > task.won
  return <section data-testid="interstellar-tallies"><h2><Glyph name="scale" size={20} />{s('战绩', 'The record')}<small>{s('试玩、练习和观战不算', 'Not counted: tries, practice and battles you only watched')}{older && s('。旧版没记场次，从这一版算起', '. The old version kept no count, so it starts with this one')}</small></h2>
    <dl className="rp-tally">{kinds.map(([name, { fought, won }]) => <div key={name}><dt>{name}</dt><dd><b>{won}</b>{s(` 胜，共 ${fought} 局`, ` won of ${fought}`)}</dd></div>)}
      {!!endless && <div><dt>{s('无尽守门', 'Endless watch')}</dt><dd><b>{endless}</b>{s(` 局，最多守住 ${best} 波`, ` fought, ${best} wave${best === 1 ? '' : 's'} at best`)}</dd></div>}</dl></section>
}
function Shelf({ desk }: { desk: Desk }) {
  const { locale, go } = desk, s = say(locale), reels = useReels(), [full, setFull] = useState(false), dear = reels?.filter(o => o.dear) ?? [], last = reels?.filter(o => !o.dear) ?? []
  useEffect(() => { if (dear.length < DEAR) setFull(false) }, [dear.length])
  // Whoever works with the keys goes along with the battle to its new place, or on to the one beside it.
  const root = useRef<HTMLDivElement>(null), next = useRef('')
  useEffect(() => { if (next.current) root.current?.querySelector<HTMLElement>(next.current)?.focus(); next.current = '' }, [reels])
  if (!reels) return <p className="df-note" role="status">{s('正在翻找战报', 'Looking for reports')}</p>
  if (!reels.length) return <div className="rp-shelf" data-testid="interstellar-reports"><section className="rp-empty"><Glyph name="map" size={34} /><h2>{s('还没有战报', 'No reports yet')}</h2>
    <p>{s(`打完一局，不管输赢，战报和回放都会自动留在这里。最近 ${KEPT} 局一直都在，想留更久的可以收藏，最多 ${DEAR} 局。它们只存在这台设备上`, `When a battle is over, won or lost, its report and its replay are put here. The last ${KEPT} are always there; up to ${DEAR} others stay if you mark them as favourites. They are kept on this device only`)}</p>
    <div className="df-ways"><button type="button" className="df-go" onClick={() => go({ at: 'map' })}>{s('打开星图', 'Open the star map')}</button><button type="button" className="df-plain" onClick={() => go({ at: 'free' })}>{s('自由对战', 'Free battle')}</button></div></section><Tallies locale={locale} /></div>
  const part = (title: ReactNode, sub: string, list: readonly Reel[], none: string) => <section><h2>{title}<small>{sub}</small></h2>
    {list.length ? <ul className="rp-reels">{list.map((reel, k) => <ReelCard key={reel.id} reel={reel} desk={desk} full={dear.length >= DEAR} onFull={() => setFull(true)}
      onKeys={gone => { next.current = gone ? `[data-reel="${(list[k + 1] ?? list[k - 1])?.id}"] .rp-open` : `[data-reel="${reel.id}"] .rp-acts button` }} />)}</ul>
      : <p className="df-note">{none}</p>}</section>
  return <div className="rp-shelf" ref={root} data-testid="interstellar-reports">
    {full && <p className="fl-word" role="alert">{s(`收藏满了 ${DEAR} 局。先放掉一局，再收藏新的`, `There are already ${DEAR} favourites. Let one of them go first`)}</p>}
    <Tallies locale={locale} />
    {part(<><Glyph name="hourglass" size={20} />{s('最近的战局', 'The last battles')}</>, s(`自动留下最近 ${KEPT} 局`, `The last ${KEPT} stay by themselves`), last, s('最近的几局都收藏了', 'All of the last ones are favourites'))}
    {part(<><Glyph name="star" size={20} />{s('收藏', 'Favourites')}</>, `${dear.length} / ${DEAR}`, dear, s('点一下战局旁边的星，它就一直留着', 'Press the star beside a battle to keep it for good'))}
  </div>
}

// ---------------------------------------------------------------- one battle
function BattlePage({ desk, id, step }: { desk: Desk; id: string; step: number | null }) {
  const { locale, go, swap, back, quality, still, takeOver } = desk, s = say(locale), reels = useReels(), reel = reels?.find(o => o.id === id), [found, setFound] = useState<Found | Trouble | null>(null), [full, setFull] = useState(false), list = () => go({ at: 'archive', shelf: 'reports' })
  useEffect(() => { let gone = false; void find(id).then(o => { if (!gone) setFound(o) }); return () => { gone = true } }, [id])
  const whole = found && typeof found === 'object' ? found : null, sheet = useSheet(whole ? [whole.session.battle.sides[0].race.id, whole.session.battle.sides[1].race.id] : [], !!whole?.session.mission)
  const play = (tick: number) => go({ at: 'archive', shelf: 'reports', id: `${id}.${tick}` }), report = () => { if ((history.state as { inside?: boolean } | null)?.inside) back(); else swap({ at: 'archive', shelf: 'reports', id }) }
  const why: Record<Trouble, [string, string, string, string]> = {
    gone: ['这份战报不在了', 'This report is gone', `没有收藏的战局只留最近 ${KEPT} 局，它可能已经被后来的顶掉，也可能是在别的设备上打的`, `Battles that are not favourites stay only as long as they are among the last ${KEPT}. It may have made room for a later one, or it was fought on another device`],
    foreign: ['这份战报是另一个版本的游戏存下的', 'This report comes from another version of the game', '兵种和规则已经变了，照原样重演会走样，所以读不出来', 'Troops and rules have changed since. Played back it would go differently, so it cannot be read any more'],
    damaged: ['这份战报读不出来', 'This report cannot be read', '存下的数据不完整，可能是存的时候浏览器被关掉了', 'The stored data is incomplete. The browser may have been closed while it was written'],
  }
  return <div className="rp-page" data-testid="interstellar-report-page">
    <header><button type="button" onClick={list}><Icon name="previous" size={18} />{s('全部战报', 'All reports')}</button>
      {reel ? <p><b>{battleName(reel.face, locale)}</b><span className="rp-facts"><i>{raceById.get(reel.face.races[0])?.name[locale]}{s(' 对 ', ' against ')}{raceById.get(reel.face.races[1])?.name[locale]}</i>{placed(reel, locale)}{(reel.face.trial || reel.face.purpose === 'drill') && <i>{s('不计成绩', 'did not count')}</i>}{reel.face.chest && <i>{s('开过藏宝', 'chest opened')}</i>}</span></p> : <p />}
      {reel && <nav><Acts reel={reel} locale={locale} full={(reels?.filter(o => o.dear).length ?? 0) >= DEAR} onFull={() => setFull(true)} onGone={() => swap({ at: 'archive', shelf: 'reports' })} words /></nav>}</header>
    {full && <p className="fl-word" role="alert">{s(`收藏满了 ${DEAR} 局。先放掉一局，再收藏新的`, `There are already ${DEAR} favourites. Let one of them go first`)}</p>}
    {!found && <p className="df-note" role="status">{s('正在读战报', 'Reading the report')}</p>}
    {typeof found === 'string' && <section className="rp-empty" role="alert"><Glyph name="warning" size={32} /><h2>{s(why[found][0], why[found][1])}</h2><p>{s(why[found][2], why[found][3])}</p>{reel && <p>{s('记得的只有结果：', 'All that is known is the result: ')}{resultOf(reel, locale)}</p>}<div className="df-ways"><button type="button" className="df-go" onClick={list}>{s('看别的战报', 'Other reports')}</button></div></section>}
    {whole && <Report session={whole.session} locale={locale} sheet={sheet} onJump={play} onReplay={() => play(0)} />}
    {whole && step !== null && <Replay tape={whole.tape} locale={locale} quality={quality} calm={still} from={step} onLeave={report} onTakeOver={takeOver} />}
  </div>
}

// ---------------------------------------------------------------- on the card after a battle
/** The report where it is wanted first. The tape is still being put away when the card comes up; the report does not need it, the replay does. */
export function AfterReport({ desk, session, outcome }: { desk: Pick<Desk, 'locale' | 'quality' | 'still'> & Partial<Pick<Desk, 'takeOver'>>; session: Session; outcome: Outcome }) {
  const { locale, quality, still, takeOver } = desk, s = say(locale), { sides } = session.battle, sheet = useSheet([sides[0].race.id, sides[1].race.id], !!session.mission), [reel, setReel] = useState<Reel | null | undefined>(undefined), [replay, setReplay] = useState<{ tape: Tape; from: number } | null>(null), [lost, setLost] = useState(false), after = useRef<(() => void) | null>(null)
  useEffect(() => { let gone = false; void outcome.reel.then(made => { if (!gone) setReel(made) }); return () => { gone = true } }, [outcome])
  const open = (from: number) => { if (reel) void tapeOf(reel.id).then(tape => { if (tape) setReplay({ tape, from }); else setLost(true) }) }
  // The back button of a phone closes the replay and leaves the card where it is.
  const on = !!replay
  useEffect(() => {
    if (!on) return
    history.pushState({ inside: true, replay: true }, '')
    const close = () => { setReplay(null); after.current?.(); after.current = null }
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [on])
  return <><Report card session={session} locale={locale} sheet={sheet} onJump={reel ? open : undefined} onReplay={reel ? () => open(0) : undefined} />
    {(reel === null || lost) && <p className="df-note">{s('这台设备没能存下这一局，所以没有回放', 'This device could not keep the battle, so there is no replay')}</p>}
    {replay && <Replay tape={replay.tape} from={replay.from} locale={locale} quality={quality} calm={still} onLeave={() => history.back()} onTakeOver={takeOver && (from => { after.current = () => takeOver(from); history.back() })} />}</>
}
