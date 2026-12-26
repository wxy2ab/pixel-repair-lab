// The league and the cup on paper: the terms of a new one, how far it is, every result with its reason, and the races over all contests.
import { useState } from 'react'
import type { Locale } from '../../../src/shared/types'
import { BANDS } from '../../../src/web/minigames/star-claw/bands'
import { raceById } from '../../../src/web/minigames/star-claw/content'
import { Glyph } from '../../../src/web/minigames/star-claw/glyphs'
import { clock } from '../../../src/web/minigames/star-claw/text'
import { words } from '../route'
import { Button, Choice, Panel, RaceMark, Switch } from '../ui'
import { RACE_IDS } from '../war'
import { anySeed, bandOf } from './bout'
import { bookPart, careerOf, type Book } from './book'
import { championOf, doneOf, FINAL, legsOf, makeCup, makeLeague, margin, nextOf, pairOf, playedOf, tableOf, totalOf, winnerOf, type Contest, type Entrant, type Fixture } from './contest'
import { briefWhy, cornerLine, groundName, raceName } from './words'

export interface Work { kind: Contest['kind']; /** The match that is being worked out, and how far it is in seconds of battle. */ id: string; time: number }
interface Handlers { onWatch: (fixture: Fixture) => void; /** Works out the next match, or `all` that are left. */ onWork: (all: boolean) => void; onStop: () => void }
const signed = (v: number) => { const n = Math.round(v * 100); return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + '%' }
export const entrantName = ({ race, doctrine, wild }: Entrant, locale: Locale, long = false) => raceName(race, locale) + (doctrine === 'any' || !long && !wild ? '' : ' · ' + cornerLine(doctrine, locale))
export function roundName(contest: Contest, { round, leg }: Pick<Fixture, 'round' | 'leg'>, locale: Locale) {
  const s = words(locale)
  return contest.kind === 'league' ? s(`联赛第 ${round + 1} 轮`, `League round ${round + 1}`) : [s('四分之一决赛', 'Quarter-final'), s('半决赛', 'Semi-final'), s('决赛', 'Final')][round] + (contest.full ? s(leg ? ' · 次回合' : ' · 首回合', leg ? ' · second leg' : ' · first leg') : '')
}

export function ContestPage({ kind, contest, work, locale, onNew, ...handlers }: { kind: Contest['kind']; contest: Contest | null; work: Work | null; locale: Locale; onNew: (contest: Contest | null) => void } & Handlers) {
  return contest ? <Running key={contest.seed} contest={contest} work={work} locale={locale} onNew={onNew} {...handlers} /> : <Terms kind={kind} locale={locale} onNew={onNew} />
}
function Terms({ kind, locale, onNew }: { kind: Contest['kind']; locale: Locale; onNew: (contest: Contest) => void }) {
  const s = words(locale), league = kind === 'league', [band, setBand] = useState('captain'), [full, setFull] = useState(false), [skies, setSkies] = useState(true), step = bandOf(band)
  return <div className="sw-terms"><div><p>{league ? s('五个种族两两交手，胜一场积 3 分。积分相同，看核心剩余差。每队每次对阵换一种打法。', 'All five races meet each other. A win earns 3 points; level on points, the cores decide. Every race changes its doctrine from meeting to meeting.') : s('五个种族各派一军，再抽三个种族加派一支打法不同的外卡队，八强捉对淘汰。同族两军分在上下半区，只会在决赛碰面。', 'Each race sends one army, and three races drawn by lot send a second one with another doctrine. Eight armies, and whoever loses is out. Two armies of one race can only meet in the final.')}</p>
    <Choice label={s('赛制', 'Format')} value={full ? 'full' : 'short'} onChange={v => setFull(v === 'full')} options={[['short', league ? s('单循环，10 场', 'Once, 10 matches') : s('一场定胜负，7 场', 'One match each, 7 in all')] as const, ['full', league ? s('双循环，20 场', 'Twice, 20 matches') : s('两回合，14 场', 'Two legs, 14 in all')] as const]}
      tip={full ? s('同一片战场打两回，第二回换边，左右两侧的地利就抵消了', 'Both meet twice on the same field and change sides, so neither gains from the ground') + (league ? '' : s('。各胜一场，先比剩下的核心，再比谁赢得快', '. With a win each, the core left decides, then the quicker win')) : league ? s('每队两场在左，两场在右', 'Every race has the left side twice and the right side twice') : s('每轮左右两侧轮流分配', 'The sides alternate from match to match')} />
    <Choice label={s('全员实力', 'Strength of all')} value={band} onChange={setBand} options={BANDS.map(b => [b.id, b.name[locale]] as const)} tip={s(`所有队伍判断力 ${step.wit * 100}，采矿效率 ${Math.round(step.eco * 100)}%`, `Judgement ${step.wit * 100} and mining at ${Math.round(step.eco * 100)}% for everybody`)} />
    <Switch label={s('天象', 'Skies')} tip={s('约六成场次会遇上陨石带、耀斑等天象', 'About six matches in ten have an asteroid belt, flares or the like')} on={skies} onChange={setSkies} />
    <Button kind="gold" glyph="flag" onClick={() => { const terms = { seed: anySeed(), band, full, skies }; onNew(league ? makeLeague(terms) : makeCup(terms)) }}>{s('抽签开赛', league ? 'Draw the league' : 'Draw the cup')}</Button></div><Entries league={league} locale={locale} /></div>
}
/** Who is going to take part, and how they have done so far. */
function Entries({ league, locale }: { league: boolean; locale: Locale }) {
  const s = words(locale), [book] = useState<Book>(bookPart.read)
  return <Panel className="sw-entries" title={league ? s('参赛的五族', 'The five races') : s('参赛的八支军队', 'The eight armies')} aside={RACE_IDS.some(race => careerOf(book, race).played) && s('历届战绩', 'So far')}><ul>
    {RACE_IDS.map(race => { const { played, won, titles } = careerOf(book, race), { name, tip } = raceById.get(race)!; return <li key={race}><RaceMark race={race} size={34} /><p><b>{name[locale]}</b><small>{tip[locale]}</small></p>{played > 0 && <span>{s(`${played} 场 ${won} 胜`, `${won} of ${played} won`)}{titles > 0 && <em>{s(`${titles} 次夺冠`, titles > 1 ? `${titles} titles` : '1 title')}</em>}</span>}</li> })}
    {!league && <li><Glyph name="dice" size={34} /><p><b>{s('三支外卡队', 'Three wild cards')}</b><small>{s('抽签决定哪三族多派一支，打法和本族主队不同', 'Lots decide which races send a second army, with another doctrine than the first')}</small></p></li>}</ul></Panel>
}
function Running({ contest, work, locale, onNew, onWatch, onWork, onStop }: { contest: Contest; work: Work | null; locale: Locale; onNew: (contest: Contest | null) => void } & Handlers) {
  const s = words(locale), done = doneOf(contest), next = nextOf(contest), played = playedOf(contest), total = totalOf(contest), first = championOf(contest), [sure, setSure] = useState(false), sides = next?.sides.map(n => contest.entrants[n])
  return <>
    <section className="sw-now" data-done={done || undefined}>
      {done ? <div className="sw-champion"><RaceMark race={contest.entrants[first!].race} size={58} /><p><small>{contest.kind === 'league' ? s('联赛冠军', 'League champion') : s('杯赛冠军', 'Cup winner')}</small><strong>{entrantName(contest.entrants[first!], locale, true)}</strong></p></div>
        : <div><small>{roundName(contest, next!, locale)} · {groundName(next!.bout.ground, locale)}</small><h2><span data-side="0"><RaceMark race={sides![0].race} size={26} />{entrantName(sides![0], locale)}</span><i>{s('对', 'v')}</i><span data-side="1"><RaceMark race={sides![1].race} size={26} />{entrantName(sides![1], locale)}</span></h2></div>}
      <div className="sw-does">{done ? <Button kind="gold" glyph="flag" onClick={() => onNew(null)}>{s('再办一届', 'Hold another')}</Button> : work ? <Button onClick={onStop}>{s('停止推演', 'Stop')}</Button> : <><Button kind="gold" glyph="eye" onClick={() => onWatch(next!)}>{s('观看这一场', 'Watch this match')}</Button><Button onClick={() => onWork(false)}>{s('推演这一场', 'Just the result')}</Button><Button onClick={() => onWork(true)}>{s('推演全部', 'All the results')}</Button></>}</div>
      <div className="sw-progress" role="progressbar" aria-label={s('赛程进度', 'Matches played')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={played}><i style={{ width: played / total * 100 + '%' }} /></div>
      <p><span role="status">{s(`已赛 ${played} / ${total} 场`, `${played} of ${total} played`)}</span>{work && <span>{s(`正在推演，战局时间 ${clock(work.time)}`, `Working it out, ${clock(work.time)} into the battle`)}</span>}<span>{bandOf(contest.band).name[locale]} · {contest.full ? s('两回合换边', 'both sides') : s('单回合', 'single matches')}</span></p>
    </section>
    {contest.kind === 'league' ? <Table contest={contest} locale={locale} /> : <Bracket contest={contest} locale={locale} work={work} />}
    <Results contest={contest} locale={locale} work={work} onWatch={onWatch} />
    {!done && <div className="sw-drop"><Button kind={sure ? 'risk' : 'ghost'} onClick={() => { if (sure) onNew(null); else setSure(true) }}>{sure ? s('这一届的赛程会清空，再点一次确认', 'This draw will be gone. Press again') : s('放弃这一届', 'Give this one up')}</Button></div>}
  </>
}
const Form = ({ form, locale }: { form: string; locale: Locale }) => <span className="sw-form">{[...form].map((o, n) => <i key={n} data-won={o === 'W' || undefined}>{o === 'W' ? locale === 'zh' ? '胜' : 'W' : locale === 'zh' ? '负' : 'L'}</i>)}</span>
function Table({ contest, locale }: { contest: Contest; locale: Locale }) {
  const s = words(locale)
  return <Panel title={s('积分榜', 'Table')} aside={s('积分相同看核心差，再相同看谁赢得快', 'Level on points: the cores, then the quicker wins')}><div className="sw-scroll"><table className="sl-table sw-table sw-ranks"><thead><tr><th /><th>{s('种族', 'Race')}</th><th>{s('场次', 'Played')}</th><th>{s('胜', 'Won')}</th><th>{s('负', 'Lost')}</th><th>{s('核心差', 'Cores')}</th><th>{s('积分', 'Points')}</th><th>{s('走势', 'Form')}</th></tr></thead>
    <tbody>{tableOf(contest).map((row, n) => <tr key={row.entrant} data-first={n === 0 && doneOf(contest) || undefined}><td>{n + 1}</td><th scope="row"><RaceMark race={contest.entrants[row.entrant].race} size={22} />{raceName(contest.entrants[row.entrant].race, locale)}</th><td>{row.played}</td><td>{row.won}</td><td>{row.played - row.won}</td><td>{signed(row.diff)}</td><td><b>{row.points}</b></td><td><Form form={row.form} locale={locale} /></td></tr>)}</tbody></table></div></Panel>
}
function Bracket({ contest, locale, work }: { contest: Contest; locale: Locale; work: Work | null }) {
  const s = words(locale)
  const tie = (n: number) => {
    const pair = pairOf(contest, n), winner = winnerOf(contest, n), legs = legsOf(contest, n)
    return <li key={n} data-now={legs.some(f => f.id === work?.id) || undefined}>{pair.map((who, k) => {
      const entrant = who === null ? null : contest.entrants[who], shares = legs.filter(f => f.score).map(f => Math.round(f.score!.cores[f.sides.indexOf(who!)] * 100) + '%')
      return <p key={k} data-won={winner !== null && winner === who || undefined} data-lost={winner !== null && winner !== who || undefined}>{entrant ? <><RaceMark race={entrant.race} size={20} /><b>{raceName(entrant.race, locale)}</b><small>{cornerLine(entrant.doctrine, locale)}{entrant.wild && s(' · 外卡', ' · wild card')}</small><span>{shares.join('  ')}</span></> : <small>{n < FINAL ? s(`第 ${(n - 4) * 2 + k + 1} 场胜者`, `Winner of match ${(n - 4) * 2 + k + 1}`) : s(`半决赛 ${k + 1} 胜者`, `Winner of semi-final ${k + 1}`)}</small>}</p>
    })}</li>
  }
  return <Panel title={s('对阵', 'Bracket')} aside={contest.full ? s('百分比是终局时剩下的核心。各胜一场，先比两回合剩下的核心，再比谁赢得快', 'Figures: core left at the end. With a win each, the core left over both legs decides, then the quicker win') : s('百分比是终局时剩下的核心', 'Figures: core left at the end')}><div className="sw-bracket"><section><h3>{s('四分之一决赛', 'Quarter-finals')}</h3><ol>{[0, 1, 2, 3].map(tie)}</ol></section><section><h3>{s('半决赛', 'Semi-finals')}</h3><ol>{[4, 5].map(tie)}</ol></section><section><h3>{s('决赛', 'Final')}</h3><ol>{tie(FINAL)}</ol></section></div></Panel>
}
function Results({ contest, locale, work, onWatch }: { contest: Contest; locale: Locale; work: Work | null; onWatch: (fixture: Fixture) => void }) {
  const s = words(locale), who = ({ sides }: Fixture, k: 0 | 1) => contest.entrants[sides[k]]
  return <Panel title={s('赛程与结果', 'Matches')}><ol className="sw-results">{contest.fixtures.map(f => <li key={f.id} data-now={f.id === work?.id || undefined} data-open={!f.score || undefined}>
    <small>{roundName(contest, f, locale)}<span>{groundName(f.bout.ground, locale)}</span></small>
    <p>{([0, 1] as const).map(k => <span key={k} data-won={f.score?.winner === k || undefined}><RaceMark race={who(f, k).race} size={20} /><b>{raceName(who(f, k).race, locale)}</b><em>{cornerLine(f.bout.corners[k].doctrine, locale)}</em>{f.score && <i>{Math.round(f.score.cores[k] * 100)}%</i>}</span>)}</p>
    <div>{f.score ? <><b>{s(`${raceName(who(f, f.score.winner).race, locale)}胜`, `${raceName(who(f, f.score.winner).race, locale)} won`)} {signed(margin(f.score))} · {clock(f.score.time)}</b><small>{briefWhy(f.score, who(f, f.score.winner).race, locale)}</small></> : <small>{f.id === work?.id ? s('正在推演', 'Being worked out') : s('未开赛', 'Still to come')}</small>}</div>
    <button type="button" disabled={!!work} onClick={() => onWatch(f)} aria-label={f.score ? s('重看', 'Watch again') : s('观看', 'Watch')} title={f.score ? s('重看，结果不变', 'Watch again; the result stays') : s('观看', 'Watch')}><Glyph name={f.score ? 'eye' : 'play'} size={18} /></button></li>)}</ol></Panel>
}

/** The five races over all contests so far. */
export function Careers({ locale, onGo }: { locale: Locale; onGo: (kind: Contest['kind']) => void }) {
  const s = words(locale), [book] = useState<Book>(bookPart.read), all = RACE_IDS.map(race => ({ race, ...careerOf(book, race) })).sort((a, b) => b.won / (b.played || 1) - a.won / (a.played || 1) || b.played - a.played)
  if (!all.some(o => o.played)) return <><p className="sl-empty">{s('还没有比赛结果。办一届联赛或杯赛，各族的胜率和近况会记在这里。', 'No results yet. Hold a league or a cup, and how the races do will be kept here.')}</p><p className="sl-ways"><Button glyph="flag" onClick={() => onGo('league')}>{s('去办联赛', 'To the league')}</Button><Button glyph="flag" onClick={() => onGo('cup')}>{s('去办杯赛', 'To the cup')}</Button></p></>
  return <><Panel title={s('各族战绩', 'The five races')} aside={s('只计联赛和杯赛，同族内战不计', 'League and cup only, no matches within one race')}><div className="sw-scroll"><table className="sl-table sw-table"><thead><tr><th>{s('种族', 'Race')}</th><th>{s('场次', 'Played')}</th><th>{s('胜', 'Won')}</th><th>{s('胜率', 'Share')}</th><th>{s('平均时长', 'Average length')}</th><th>{s('冠军', 'Titles')}</th><th>{s('近况', 'Form')}</th></tr></thead>
    <tbody>{all.map(o => <tr key={o.race}><th scope="row"><RaceMark race={o.race} size={22} />{raceName(o.race, locale)}</th><td>{o.played}</td><td>{o.won}</td><td>{o.played ? Math.round(o.won / o.played * 100) + '%' : '—'}</td><td>{o.played ? clock(o.seconds / o.played) : '—'}</td><td><b>{o.titles}</b></td><td><Form form={o.form} locale={locale} /></td></tr>)}</tbody></table></div></Panel>
    <Panel title={s('交锋记录', 'Against each other')} aside={s('横行对纵列的胜负', 'Wins and losses of the row against the column')}><div className="sw-scroll"><table className="sl-table sw-table sw-duels"><thead><tr><th />{RACE_IDS.map(id => <th key={id} aria-label={raceName(id, locale)}><RaceMark race={id} size={20} /></th>)}</tr></thead>
      <tbody>{RACE_IDS.map(a => <tr key={a}><th scope="row"><RaceMark race={a} size={22} />{raceName(a, locale)}</th>{RACE_IDS.map(b => { const won = book.duels[a + ':' + b] ?? 0, lost = book.duels[b + ':' + a] ?? 0; return <td key={b} data-self={a === b || undefined} data-up={won > lost || undefined}>{a === b ? '' : won + lost ? `${won} : ${lost}` : '—'}</td> })}</tr>)}</tbody></table></div></Panel></>
}
