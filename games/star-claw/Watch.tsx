// AI spectating: battles between two generals of the machine, and the contests of the five races. Nothing in here touches the
// player's own records; the only things written are the habits of watching, the contests and the book of the races.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Report } from './chronicle'
import { words, type PageProps } from './route'
import { Page } from './ui'
import Aftermath, { type Onward } from './watch/Aftermath'
import { bookPart, contestPart, contests, crown, enter, habits, keepHabits } from './watch/book'
import { anySeed, drawn, following, scoreOf, type Bout, type Score } from './watch/bout'
import { Careers, ContestPage, entrantName, roundName, type Work } from './watch/Contests'
import { championOf, nextOf, settle, type Contest, type Fixture } from './watch/contest'
import { MODES, Prepare } from './watch/Prepare'
import { Reckoning } from './watch/reckon'
import Stage, { useEar } from './watch/Stage'
import { callsOf, groundName, racesOf } from './watch/words'
import './watch.css'

type Tab = 'watch' | 'league' | 'cup' | 'book'
/** What is on the stage: a battle of one's own, or a match of a contest. `turn` tells two showings apart; `then` is what follows a battle of one's own. */
interface Show { bout: Bout; turn: number; match?: { kind: Contest['kind']; id: string }; replay?: boolean; report?: Report; then?: Bout }
const TABS: readonly (readonly [Tab, string, string])[] = [['watch', '观战', 'Watch'], ['league', '五族联赛', 'League'], ['cup', '淘汰杯赛', 'Cup'], ['book', '各族战绩', 'Records']]

export default function Watch({ locale, back }: PageProps) {
  const s = words(locale), [tab, setTab] = useState<Tab>('watch'), [show, setShow] = useState<Show | null>(null), [all, setAll] = useState(contests), [work, setWork] = useState<Work | null>(null), [auto, setAuto] = useState(() => habits().auto)
  // The first press on this page already wakes the sound for the stage.
  useEar()
  const latest = useRef(all), reckoning = useRef<Reckoning | null>(null)
  const keep = useCallback((kind: Contest['kind'], contest: Contest | null) => { latest.current = { ...latest.current, [kind]: contest }; contestPart.write({ [kind]: contest }); setAll(latest.current) }, [])
  /** Enters a result, once. */
  const enterScore = useCallback((kind: Contest['kind'], id: string, score: Score) => {
    const before = latest.current[kind], match = before?.fixtures.find(f => f.id === id)
    if (!before || !match || match.score) return
    const after = settle(before, id, score), first = championOf(after), book = enter(bookPart.read(), racesOf(match.bout), score)
    keep(kind, after); bookPart.write(first === null ? book : crown(book, after.entrants[first].race))
  }, [keep])
  const stop = useCallback(() => { reckoning.current?.cancel(); reckoning.current = null; setWork(null) }, [])
  const reckon = (kind: Contest['kind'], onward: boolean) => {
    const begin = () => {
      const contest = latest.current[kind], match = contest && nextOf(contest)
      if (!match) { stop(); return }
      setWork({ kind, id: match.id, time: 0 })
      reckoning.current = new Reckoning(match.bout, score => { enterScore(kind, match.id, score); if (onward) begin(); else stop() }, time => setWork({ kind, id: match.id, time }))
    }
    stop(); begin()
  }
  useEffect(() => () => reckoning.current?.cancel(), [])

  const stage = (bout: Bout, match?: Show['match'], replay = false) => { stop(); setShow(old => ({ bout, match, replay, turn: (old?.turn ?? 0) + 1 })); scrollTo(0, 0) }
  const play = (kind: Contest['kind'], fixture: Fixture) => stage(fixture.bout, { kind, id: fixture.id }, !!fixture.score)
  const over = (report: Report) => {
    if (!show) return
    if (show.match) enterScore(show.match.kind, show.match.id, scoreOf(report))
    // Drawn right now, so what is announced is what will come.
    const { mode, left, right } = habits(), [a, b] = show.bout.corners
    // Whoever is left to chance is drawn again for every battle, so it starts from what was set up and not from what was drawn.
    const last = { corners: mode === 'races' ? [{ ...left, race: a.race }, { ...right, race: b.race }] as const : [left, right] as const, ground: show.bout.ground }
    setShow({ ...show, report, then: show.match ? undefined : drawn({ ...following(mode, last), seed: anySeed() }) })
  }

  if (show) {
    const { bout, match, report, turn, then, replay } = show, contest = match ? all[match.kind] : null, fixture = contest?.fixtures.find(f => f.id === match!.id), next = contest && nextOf(contest)
    const says = (o: Bout) => `${callsOf(racesOf(o), locale).join(s(' 对 ', ' v '))} · ${groundName(o.ground, locale)}`
    const onward: Onward | null = match ? next ? { name: s('下一场', 'Next match'), what: `${roundName(contest!, next, locale)} · ${says(next.bout)}`, go: () => play(match.kind, next) } : null : then ? { name: s('下一局', 'Next battle'), what: says(then), go: () => stage(then) } : null
    const first = contest ? championOf(contest) : null, leave = () => { setShow(null); if (match) setTab(match.kind) }, mode = MODES.find(o => o[0] === habits().mode) ?? MODES[0]
    return <Stage bout={bout} locale={locale} label={fixture ? roundName(contest!, fixture, locale) + (replay ? s(' · 重看', ' · again') : '') : s(mode[1], mode[2])} note={match && !replay && !report ? s('现在离开，这一场不计。下次从头打，结果不变', 'If you leave now, this match does not count. It starts over next time and ends the same way') : undefined} onOver={over} onLeave={leave}>
      {report && <Aftermath key={turn} report={report} locale={locale} next={onward} auto={auto} onAuto={on => { setAuto(on); keepHabits({ auto: on }) }} onAgain={() => stage({ ...bout }, match, !!match)} onLeave={leave} leave={match ? s('回到赛程', 'Back to the matches') : s('更换设置', 'Change the rules')}
        note={first !== null && !replay ? s(`${entrantName(contest!.entrants[first], locale)}夺冠`, `${entrantName(contest!.entrants[first], locale)} won it all`) : undefined} />}
    </Stage>
  }
  return <Page title={s('AI 观战', 'AI battles')} locale={locale} onBack={back} wide className="sw-page">
    <nav className="sw-tabs" aria-label={s('观战与赛事', 'Watching and contests')}>{TABS.map(([id, zh, en]) => <button type="button" key={id} aria-current={id === tab ? 'page' : undefined} onClick={() => setTab(id)}>{s(zh, en)}</button>)}</nav>
    {tab === 'watch' && <Prepare locale={locale} onStart={bout => stage(drawn(bout))} />}
    {(tab === 'league' || tab === 'cup') && <ContestPage key={tab} kind={tab} contest={all[tab]} work={work?.kind === tab ? work : null} locale={locale} onNew={contest => { if (work?.kind === tab) stop(); keep(tab, contest) }} onWatch={fixture => play(tab, fixture)} onWork={onward => reckon(tab, onward)} onStop={stop} />}
    {tab === 'book' && <Careers key={work?.id} locale={locale} onGo={setTab} />}
  </Page>
}
