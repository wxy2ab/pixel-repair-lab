// The parts of the voyage beside the map: a stop, a choice at a quiet one, three boosts, what one owns, and the end.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Locale } from '../../../src/shared/types'
import { raceById } from '../../../src/web/minigames/star-claw/content'
import { Glyph } from '../../../src/web/minigames/star-claw/glyphs'
import { Terrain } from '../../../src/web/minigames/star-claw/panels'
import { clock, count } from '../../../src/web/minigames/star-claw/text'
import { MAPS } from '../../../src/web/minigames/star-claw/maps'
import type { RaceId } from '../../../src/web/minigames/star-claw/types'
import { dateOf } from '../names'
import { words } from '../route'
import { Ask, Button, RaceMark } from '../ui'
import { bondsOf, boostById, PAIRS, SCHOOLS, schoolsOf } from './boosts'
import type { Option } from './events'
import { FINALES, ownGains, STEPS } from './foes'
import { lines, type Line } from './gains'
import type { Stop } from './route'
import { affordable, arrive, bestBefore, fieldOf, happeningOf, INSTEAD, jumpCost, standings, type Log, type Run } from './run'
import { bondText, compare, dealLines, factsOf, KINDS, nameOfHelper, percent, perkLines, prizeOf, quiet, whyOf } from './words'
import { Trail } from './VoyageMap'

export const Lines = ({ all, locale }: { all: readonly Line[]; locale: Locale }) => <ul className="se-lines">{all.map(({ text, bad }, k) => <li key={k} data-bad={bad}>{text[locale]}</li>)}</ul>
/** What waits at a stop. */
export function StopSheet({ run, stop, near, foot, locale }: { run: Run; stop: Stop; near: boolean; foot?: ReactNode; locale: Locale }) {
  const s = words(locale), mark = run.path.filter(o => o.id === stop.id).pop(), calm = quiet(stop), under = run.goal === stop.id, field = calm && !(under && run.phase === 'fight') ? null : fieldOf(run, stop), foe = field && raceById.get(field.config.sides[1].race)!, cost = jumpCost(run, stop), after = arrive(run, stop), map = field && MAPS.find(m => m.id === field.config.map)!
  return <section className="se-sheet" aria-live="polite" key={stop.id}>
    <header>{foe ? <RaceMark race={foe.id} size={34} /> : <span className="sl-race"><Glyph name={KINDS[stop.kind].glyph} size={32} /></span>}<div><small>{s(`第 ${stop.col + 1} 站`, `Stop ${stop.col + 1}`)} · {KINDS[stop.kind].name[locale]}</small><h2>{field ? field.title[locale] : stop.name[locale]}</h2>{foe && <p>{s('对手：', 'Against: ')}{foe.name[locale]}</p>}</div></header>
    {field?.tale && <blockquote>{field.tale[locale]}</blockquote>}
    {mark && !under ? <p className="se-note">{mark.gentle ? s('友谊赛输了，对方让出了航道。', 'The friendly was lost, and they cleared the lane.') : mark.won === false ? near ? s('在这里输过一仗，可以再打一次。', 'A battle was lost here. You can try again.') : s('在这里输过一仗。', 'A battle was lost here.') : mark.won ? s(`已经打下来，用时 ${clock(mark.seconds!)}，离开时核心 ${percent(mark.core)}。`, `Won in ${clock(mark.seconds!)}, left with ${percent(mark.core)} of the core.`) : s(`已经停靠过，离开时核心 ${percent(mark.core)}。`, `Visited; left with ${percent(mark.core)} of the core.`)}</p> : null}
    {!mark && !under && !near && <p className="se-note">{standings(run)(stop.id) === 'open' ? s('还没到这里，沿亮着的航线走才能抵达。', 'Not within reach yet; the bright lanes lead there.') : s('从现在的位置已经去不了这里。', 'This stop can no longer be reached from here.')}</p>}
    {calm && !field && <p className="se-note">{KINDS[stop.kind].tip?.[locale]}</p>}
    {(near || under) && foot}
    {near && <dl className="se-toll"><div><dt>{s('航行磨损', 'Wear of the jump')}</dt><dd data-bad>−{percent(cost)}</dd></div><div><dt>{s('到达时核心', 'Core on arrival')}</dt><dd>{percent(after)}</dd></div>{!calm && <div><dt>{s('打赢', 'If won')}</dt><dd>{prizeOf(stop.kind)[locale]}</dd></div>}</dl>}
    {near && cost > STEPS[run.step].jump && <p className="se-note">{s('穿过虫洞直接跳过一站，磨损加倍，也少一份收获。', 'The wormhole skips a stop: twice the wear, and one reward less.')}</p>}
    {field && <ul className="se-facts">{factsOf(stop, field).map((o, k) => <li key={k} data-tone={o.tone}><Glyph name={o.glyph} size={19} /><p><b>{o.head[locale]}</b>{o.text[locale]}</p></li>)}
      <li><Glyph name="map" size={19} /><p><b>{map!.name[locale]}</b>{map!.tip[locale]}</p></li></ul>}
    {field && <figure className="se-land"><Terrain map={field.config.map} layout={field.config.layout!} /></figure>}
  </section>
}
function Choice({ option, run, onPick, locale }: { option: Option; run: Run; onPick: () => void; locale: Locale }) {
  const s = words(locale), able = affordable(run, option.deal), { brawl, odds } = option
  return <button type="button" className="se-option" disabled={!able} onClick={onPick}><b>{option.name[locale]}</b>
    {odds !== undefined ? <><span className="se-odds">{s(`${Math.round(odds * 100)}% 把握`, `${Math.round(odds * 100)}% chance`)}</span><Lines all={dealLines(option.deal, run.race)} locale={locale} /><span className="se-odds" data-bad>{s('失手', 'If it fails')}</span><Lines all={dealLines(option.slip, run.race).map(o => ({ ...o, bad: true as const }))} locale={locale} /></> : <Lines all={dealLines(option.deal, run.race)} locale={locale} />}
    {brawl && <Lines all={[{ text: { zh: '开战，打赢有强化三选一', en: 'A battle; a win brings one of three boosts' } }, { text: brawl.tip }]} locale={locale} />}
    {!able && <small>{s(`货舱里只有 ${run.cargo} 晶矿，不够`, `Only ${run.cargo} crystals in the hold`)}</small>}</button>
}
/** A quiet stop: the story, the choices, and what came of it. */
export function EventSheet({ run, stop, onDecide, onProceed, locale }: { run: Run; stop: Stop; onDecide: (option: number) => void; onProceed: () => void; locale: Locale }) {
  const s = words(locale), event = happeningOf(stop)!, { choice } = run, picked = choice && event.options[choice.option], node = useRef<HTMLHeadingElement>(null)
  useEffect(() => { node.current?.focus({ preventScroll: true }) }, [choice, stop.id])
  const gain = choice?.gain ? boostById.get(choice.gain) : undefined
  return <section className="se-sheet se-event"><header><span className="sl-race"><Glyph name={KINDS[stop.kind].glyph} size={32} /></span><div><small>{stop.name[locale]} · {KINDS[stop.kind].name[locale]}</small><h2 ref={node} tabIndex={-1}>{event.name[locale]}</h2></div></header>
    {!picked ? <><p className="se-tale">{event.tale[locale]}</p><div className="se-options">{event.options.map((o, k) => <Choice key={k} option={o} run={run} onPick={() => onDecide(k)} locale={locale} />)}</div></>
      : <><p className="se-tale" role="status">{(choice.luck ? picked.say : picked.sorry ?? picked.say)[locale]}</p><Lines all={dealLines(choice.luck ? picked.deal : picked.slip, run.race)} locale={locale} />
        {gain && <div className="se-gain"><Glyph name={SCHOOLS[gain.school].glyph} size={26} /><div><b>{gain.name[locale]}</b><p>{gain.tip[locale]}</p><Lines all={lines(gain.gains, run.race)} locale={locale} /></div></div>}
        <div className="sl-ways"><Button kind="gold" glyph={picked.brawl ? 'swords' : 'route'} onClick={onProceed}>{picked.brawl ? s('准备战斗', 'Prepare for battle') : run.offer.length ? s('挑选强化', 'Choose a boost') : s('回到航线', 'Back to the route')}</Button></div></>}
  </section>
}
/** One of three, and it says what it would do with those one has already. */
export function BoostChoice({ run, onTake, locale }: { run: Run; onTake: (id: string | null) => void; locale: Locale }) {
  const s = words(locale), [picked, setPicked] = useState<string | null>(null), node = useRef<HTMLHeadingElement>(null), last = run.path[run.path.length - 1], chosen = picked && boostById.get(picked)
  useEffect(() => { node.current?.focus({ preventScroll: true }) }, [])
  return <section className="se-boosts"><header><h2 ref={node} tabIndex={-1}>{s('选一项强化', 'Choose a boost')}</h2><p>{last?.won ? s(`${last.name.zh}打下来了，用时 ${clock(last.seconds!)}。强化只在这趟远征里有效。`, `${last.name.en} is won, in ${clock(last.seconds!)}. Boosts last for this voyage.`) : s('只能带走一份。强化只在这趟远征里有效。', 'Only one of them comes along. Boosts last for this voyage.')}</p></header>
    <div className="se-three" role="group" aria-label={s('三项强化', 'Three boosts')}>{run.offer.map(id => { const boost = boostById.get(id)!, school = SCHOOLS[boost.school], bonds = bondsOf(id, run.boosts), again = run.boosts.filter(o => o === id).length
      return <button type="button" key={id} aria-pressed={picked === id} data-rare={boost.rare} onClick={() => setPicked(id)}>
        <span className="se-sigil"><Glyph name={school.glyph} size={34} /></span><small>{school.name[locale]}{boost.rare && s(' · 精锐', ' · rare')}{boost.race && ` · ${raceById.get(boost.race)!.name[locale]}`}{again > 0 && s(` · 已有 ${again} 份`, ` · ${again} owned`)}</small><b>{boost.name[locale]}</b><p>{boost.tip[locale]}</p>
        <Lines all={lines(boost.gains, run.race)} locale={locale} />
        {bonds.length > 0 && <ul className="se-bonds">{bonds.map((o, k) => <li key={k} data-on={o.ready || undefined}><span>{o.kind === 'pair' ? s(`与「${boostById.get(o.with)!.name.zh}」相配`, `Goes with ${boostById.get(o.with)!.name.en}`) : 'with' in o && o.with.length ? s(`已有：${o.with.map(x => boostById.get(x)!.name.zh).join('、')}`, `You own: ${o.with.map(x => boostById.get(x)!.name.en).join(', ')}`) : ''}</span>{bondText(o, run.race)[locale]}</li>)}</ul>}
      </button> })}</div>
    <div className="se-confirm"><Button onClick={() => onTake(null)}>{s(`都不要，换 ${INSTEAD} 晶矿`, `None of them: ${INSTEAD} crystals instead`)}</Button><Button kind="gold" glyph="plus" disabled={!chosen} onClick={() => onTake(picked)}>{chosen ? s(`装上「${chosen.name.zh}」`, `Take ${chosen.name.en}`) : s('先选一项', 'Pick one first')}</Button></div>
  </section>
}
/** The boosts one owns, by school, with what sets and pairs add. */
export function Kit({ boosts, race, over, locale }: { boosts: readonly string[]; race: RaceId; /** The voyage is behind us. */ over?: boolean; locale: Locale }) {
  const s = words(locale), schools = schoolsOf(boosts), pairs = PAIRS.filter(p => p.of.every(id => boosts.includes(id)))
  if (!boosts.length) return <p className="se-note">{over ? s('这一趟没有拿到强化。', 'No boosts came along on this voyage.') : s('还没有强化。每打赢一场，可以三选一。', 'No boosts yet. Every won battle offers three to choose from.')}</p>
  return <div className="se-kit">{schools.map(({ school, n, next }) => <section key={school}><h3><Glyph name={SCHOOLS[school].glyph} size={20} />{SCHOOLS[school].name[locale]}<span>{n}{next ? ` / ${next}` : ''}</span></h3>
    <ul>{[...new Set(boosts.filter(id => boostById.get(id)?.school === school))].map(id => { const boost = boostById.get(id)!, times = boosts.filter(o => o === id).length; return <li key={id} data-rare={boost.rare}><b>{boost.name[locale]}{times > 1 && ` ×${times}`}</b><span>{[...lines(boost.gains, race), ...boost.per ? lines(boost.per.gains, race).map(o => ({ text: { zh: `每项${SCHOOLS[boost.per!.school].name.zh}强化：${o.text.zh}`, en: `For each ${SCHOOLS[boost.per!.school].name.en} boost: ${o.text.en}` } })) : []].map(o => o.text[locale]).join(s('，', ', '))}</span></li> })}</ul>
    <p data-on={n >= 2 || undefined}>{s('两项：', 'Two: ')}{lines(SCHOOLS[school].two, race).map(o => o.text[locale]).join(s('，', ', '))}</p><p data-on={n >= 4 || undefined}>{s('四项：', 'Four: ')}{lines(SCHOOLS[school].four, race).map(o => o.text[locale]).join(s('，', ', '))}</p></section>)}
    {pairs.length > 0 && <section><h3><Glyph name="star" size={20} />{s('相配', 'Pairs')}</h3><ul>{pairs.map(p => <li key={p.id}><b>{p.name[locale]}</b><span>{p.of.map(id => boostById.get(id)!.name[locale]).join(' + ')}{s('：', ': ')}{lines(p.gains, race).map(o => o.text[locale]).join(s('，', ', '))}</span></li>)}</ul></section>}</div>
}
export function Cabin({ run, onClose, locale }: { run: Run; onClose: () => void; locale: Locale }) {
  const s = words(locale), all = lines(ownGains(run), run.race)
  return <Ask title={s('船上的强化', 'Boosts on board')} onClose={onClose}><div className="se-cabin">{all.length > 0 && <><h3>{s('现在开战，你带着', 'If a battle began now, you would bring')}</h3><Lines all={all} locale={locale} /></>}
    {run.perks.length > 0 && <><h3>{s('暂时的', 'For a while')}</h3>{run.perks.map((o, k) => <div key={k} className="se-perk"><b>{o.name[locale]}</b><Lines all={perkLines(o, run.race)} locale={locale} /></div>)}</>}
    <Kit boosts={run.boosts} race={run.race} locale={locale} /></div><div className="sl-ways"><Button autoFocus onClick={onClose}>{s('关上', 'Close')}</Button></div></Ask>
}
export const RESULTS = { won: { zh: '抵达终点', en: 'The end of the route' }, lost: { zh: '远征结束', en: 'The voyage is over' }, left: { zh: '提前收队', en: 'Called off' } } as const
/** A voyage that is over: the way, the boosts, the numbers, and why. */
export function Ending({ log, all, foot, locale }: { log: Log; all: readonly Log[]; foot?: ReactNode; locale: Locale }) {
  const s = words(locale), { tally } = log, best = bestBefore(log, all), units = Object.entries(tally.units).sort((a, b) => b[1] - a[1]).slice(0, 6), top = units[0]?.[1] ?? 1, race = raceById.get(log.race)!, step = STEPS[log.step]
  const stats: [string, string][] = [[s('战斗', 'Battles'), String(tally.battles)], [s('战斗总时长', 'Time in battle'), clock(tally.seconds)], [s('出兵', 'Troops sent'), count(tally.made)], [s('阵亡', 'Fallen'), count(tally.lost)], [s('击败', 'Defeated'), count(tally.felled)], [s('摧毁建筑', 'Buildings razed'), String(tally.razed)], [s('夺下资源点', 'Places taken'), String(tally.taken)], [s('施放战术', 'Tactics used'), String(tally.tactics)], [s('挣得晶矿', 'Crystals earned'), count(tally.earned)]]
  return <div className="se-ending"><div className="se-close" data-result={log.result}><RaceMark race={log.race} size={52} /><div><small>{race.name[locale]} · {step.name[locale]} · {dateOf(log.at, locale)}</small><h2>{RESULTS[log.result][locale]}</h2><p>{log.result === 'won' ? s(`${log.columns} 站全部走完，终点的${FINALES[log.finale].name.zh}倒下了。`, `All ${log.columns} stops, and ${FINALES[log.finale].name.en} at the end is beaten.`) : s(`走过 ${log.reached} / ${log.columns} 站。`, `${log.reached} of ${log.columns} stops behind you.`)}</p></div></div>
    <p className="se-why">{whyOf(log)[locale]}</p><p className="se-note">{log.official ? compare(log, best)[locale] : s('途中打开过隐藏宝箱，这趟不计入远征纪录。', 'The hidden chest was opened on the way, so this voyage does not count for the records.')}</p>
    {foot}
    {log.nodes.length > 0 && <section><h3>{s('走过的路', 'The way taken')}</h3><Trail log={log} locale={locale} /></section>}
    <div className="se-sums">{tally.battles > 0 && <section><h3>{s('战斗合计', 'All battles')}</h3><dl>{stats.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></section>}
      {units.length > 0 && <section><h3>{s('出力最多', 'Who did most')}</h3><ol className="se-aces">{units.map(([id, harm]) => <li key={id}><b>{nameOfHelper(id, log.race)[locale]}</b><span>{count(harm)}</span><i style={{ width: harm / top * 100 + '%' }} /></li>)}</ol><p className="se-note">{s('按对部队和建筑的伤害合计', 'By damage to troops and buildings')}</p></section>}
      <section><h3>{s('带着的强化', 'Boosts on board')}</h3><Kit boosts={log.boosts} race={log.race} over locale={locale} /></section></div>
    <p className="se-note">{s(`航线种子 ${log.seed}`, `Route seed ${log.seed}`)}</p></div>
}
