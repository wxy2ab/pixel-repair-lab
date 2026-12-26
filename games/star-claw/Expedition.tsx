import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../../src/web/icons'
import { raceById } from '../../src/web/minigames/star-claw/content'
import { Glyph } from '../../src/web/minigames/star-claw/glyphs'
import { readSave } from '../../src/web/minigames/star-claw/save'
import { clock } from '../../src/web/minigames/star-claw/text'
import type { RaceId } from '../../src/web/minigames/star-claw/types'
import { schoolsOf, SCHOOLS } from './expedition/boosts'
import { FINALES, STEPS } from './expedition/foes'
import { BoostChoice, Cabin, Ending, EventSheet, RESULTS, StopSheet } from './expedition/Panels'
import { makeRoute, nextStops, stopById } from './expedition/route'
import { abandon, AFTER_SPARE, begin, belongs, book, commit, current, decide, forget, goalOf, logOf, orderOf, proceed, reached, stale, standings, take, travelTo, type Log, type Run } from './expedition/run'
import { VoyageMap } from './expedition/VoyageMap'
import { KINDS, percent } from './expedition/words'
import { RacePick } from './FreeSetup'
import { dateOf } from './names'
import { words, type PageProps } from './route'
import { listSaves, removeSave, trouble, type Save } from './store'
import { Button, Page, Panel, RaceMark } from './ui'
import { newSeed } from './war'
import { useDeeper } from './wayback'
import './expedition.css'

export default function Expedition(props: PageProps) {
  const [run, setRun] = useState(current), [log, setLog] = useState<Log | null>(null), { locale, back } = props, s = words(locale)
  // Escape closes an old voyage first and leaves the page only then.
  useEffect(() => { if (!log) return; const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); setLog(null) } }; addEventListener('keydown', key, true); return () => removeEventListener('keydown', key, true) }, [log])
  useDeeper(!!log)
  if (log) return <Page key={log.id} title={s('过往远征', 'An earlier voyage')} locale={locale} onBack={() => setLog(null)} wide><Ending log={log} all={book.read().log} locale={locale} /></Page>
  if (!run) return <Setup {...props} onBegin={(race, step, seed) => { setRun(begin(race, step, seed)); scrollTo(0, 0) }} onLog={next => { setLog(next); scrollTo(0, 0) }} />
  if (run.phase === 'over') return <Page title={s('星际远征', 'Expedition')} locale={locale} onBack={back} wide><Ending log={logOf(run)} all={book.read().log} locale={locale} foot={<div className="sl-ways"><Button kind="gold" glyph="route" onClick={() => { forget(); setRun(null); scrollTo(0, 0) }}>{s('准备下一趟', 'Prepare the next voyage')}</Button><Button onClick={() => { setRun(begin(run.race, run.step, run.seed)); scrollTo(0, 0) }}>{s('同一条航线再走一遍', 'The same route again')}</Button></div>} /></Page>
  return <Voyage {...props} run={run} onChange={next => { commit(next); setRun(next) }} />
}

function Setup({ locale, back, onBegin, onLog }: PageProps & { onBegin: (race: RaceId, step: number, seed: number) => void; onLog: (log: Log) => void }) {
  const s = words(locale), [past] = useState(book.read), [old] = useState(stale), latest = past.log[0], [race, setRace] = useState<RaceId>(latest?.race ?? readSave().free.race), [step, setStep] = useState(latest?.step ?? Math.min(STEPS.length - 1, past.hardest)), [seed, setSeed] = useState(newSeed)
  const route = useMemo(() => makeRoute(seed, STEPS[step].columns, race), [seed, step, race]), end = FINALES[route.finale]
  return <Page title={s('星际远征', 'Expedition')} locale={locale} onBack={back} wide className="se-setup">
    <p className="se-lead">{s('一座核心，一条航线，一仗接一仗。核心的损伤会带到下一站，打赢一场就挑一项强化，走到尽头的人才知道那里有什么。', 'One core, one route, one battle after another. Damage to the core travels along, every win brings a boost, and at the end something is waiting.')}</p>
    {old && <p className="se-news" role="status">{s('上一趟远征来自旧版本，已经接不上了。过往记录都还在。', 'The last voyage is from an older edition and cannot be carried on. The records are all still here.')}</p>}
    <VoyageMap route={route} seed={seed} at={null} path={[]} picked={null} locale={locale} />
    <div className="se-under"><p><Glyph name="skygun" size={18} /> {s(`终点：${end.name.zh}（${raceById.get(route.finale)!.name.zh}）`, `At the end: ${end.name.en} (${raceById.get(route.finale)!.name.en})`)}</p><label className="sl-seed"><span>{s('航线种子', 'Route seed')}</span><input type="number" min={1} max={999999} value={seed} onChange={event => { const next = Math.floor(Number(event.target.value)); if (next > 0 && next < 1e6) setSeed(next) }} /><button type="button" aria-label={s('换一条航线', 'Another route')} onClick={() => setSeed(newSeed())}><Glyph name="dice" size={18} /></button></label></div>
    <div className="se-plan"><Panel><RacePick label={s('你的种族', 'Your race')} value={race} onChange={setRace} locale={locale} /></Panel>
      <Panel title={s('难度', 'Difficulty')}><div className="se-steps" role="group" aria-label={s('难度', 'Difficulty')}>{STEPS.map((o, k) => <button type="button" key={o.id} aria-pressed={k === step} onClick={() => setStep(k)}><b>{o.name[locale]}{past.hardest > k && <Glyph name="star" size={14} />}</b><span>{o.tip[locale]}</span><small>{s(`${o.columns} 站 · ${o.spare ? `备用核心 ${o.spare} 座` : '没有备用核心'} · 每次航行磨损 ${percent(o.jump)}`, `${o.columns} stops · ${o.spare ? `${o.spare} spare core${o.spare > 1 ? 's' : ''}` : 'no spare core'} · ${percent(o.jump)} wear per jump`)}</small></button>)}</div>
        <p className="se-note">{STEPS[step].spare ? s('输掉一场会用掉一座备用核心，用完再输，远征就结束。', 'A lost battle costs a spare core. Without one left, the next loss ends the voyage.') : s('没有备用核心，输掉一场远征就结束。', 'No spare core: a single lost battle ends the voyage.')}</p></Panel></div>
    {past.log.length > 0 && <Panel title={s('过往远征', 'Earlier voyages')} aside={s(`${past.runs} 趟，走完 ${past.wins} 趟`, `${past.runs} begun, ${past.wins} completed`)}><ul className="se-logs">{past.log.map(o => <li key={o.id}><button type="button" onClick={() => onLog(o)} data-result={o.result}><RaceMark race={o.race} size={26} /><b>{RESULTS[o.result][locale]}</b><span>{STEPS[o.step]?.name[locale]} · {o.reached} / {o.columns} · {s(`${o.boosts.length} 项强化`, `${o.boosts.length} boosts`)} · {clock(o.seconds)}</span><small>{dateOf(o.at, locale)}</small></button></li>)}</ul></Panel>}
    <div className="sl-launch"><p>{s(`${raceById.get(race)!.name.zh} · ${STEPS[step].name.zh}，可以随时离开，回来接着走`, `${raceById.get(race)!.name.en} · ${STEPS[step].name.en}. Leave whenever you like and carry on later`)}</p><Button kind="gold" glyph="route" onClick={() => onBegin(race, step, seed)}>{s('启航', 'Set out')}</Button></div>
  </Page>
}

const NEWS = {
  spare: { zh: `这一仗输了。备用核心已经顶上，装甲只有 ${percent(AFTER_SPARE)}。`, en: `The battle is lost. The spare core has taken over with ${percent(AFTER_SPARE)} of its plates.` },
  friendly: { zh: '友谊赛输了，核心没有损失。对方拍拍肩膀，让出了航道。', en: 'The friendly is lost, the core is not. They pat us on the shoulder and clear the lane.' },
} as const
function Voyage({ run, onChange, locale, back, start, load }: PageProps & { run: Run; onChange: (run: Run) => void }) {
  const s = words(locale), goal = goalOf(run), ways = nextStops(run.route, run.at), [picked, setPicked] = useState<string | null>(null), [cabin, setCabin] = useState(false), [sure, setSure] = useState(false), step = STEPS[run.step]
  // undefined while nobody has looked yet
  const [save, setSave] = useState<Save | null | undefined>(undefined)
  useEffect(() => { if (run.phase !== 'fight') return; let gone = false; void listSaves().catch(() => [] as Save[]).then(all => { if (!gone) setSave(all.find(o => o.slot === 'auto:expedition' && belongs(run, o)) ?? null) }); return () => { gone = true } }, [run])
  const shown = stopById(run.route, picked ?? run.goal) ?? null, near = !!shown && run.phase === 'map' && ways.includes(shown.id), bad = save ? trouble(save) : null
  const fight = (from: Run) => { const order = orderOf(from); if (order) start(order) }
  const go = () => { if (!shown) return; const next = travelTo(run, shown.id); onChange(next); setPicked(null); if (next.phase === 'fight') fight(next) }
  const foot = run.phase === 'fight' ? save === undefined ? <p className="se-note" role="status">{s('正在查看战局存档', 'Looking for a saved battle')}</p> : save && !bad
    ? <><div className="sl-ways"><Button kind="gold" glyph="play" onClick={() => load(save)}>{s('接着打', 'Take it up again')}</Button></div><p className="se-note">{s(`战局停在 ${clock(save.face.time)}，你的核心 ${percent(save.face.cores[0])}，对方 ${percent(save.face.cores[1])}。`, `The battle stands at ${clock(save.face.time)}: your core ${percent(save.face.cores[0])}, theirs ${percent(save.face.cores[1])}.`)}</p></>
    : <><div className="sl-ways"><Button kind="gold" glyph="swords" onClick={() => fight(run)}>{s('开战', 'To battle')}</Button></div>{bad && <p className="se-note">{bad === 'foreign' ? s('这场的存档来自其他版本，只能从头打。', 'The save of this battle is from another edition, so it begins anew.') : s('这场的存档损坏了，只能从头打。', 'The save of this battle is damaged, so it begins anew.')}</p>}</>
    : near ? <div className="sl-ways"><Button kind="gold" glyph={KINDS[shown!.kind].glyph} onClick={go}>{['battle', 'elite', 'sky', 'finale'].includes(shown!.kind) ? s('前往并开战', 'Go there and fight') : s('前往', 'Go there')}</Button></div> : null
  const schools = schoolsOf(run.boosts), aside = useRef<HTMLElement>(null), stage = `${run.phase} ${run.path.length} ${run.at}`, before = useRef(stage)
  // Whoever uses the keyboard goes on reading where something new stands. The other sheets do this themselves.
  useEffect(() => { if (before.current === stage) return; before.current = stage; if (run.phase === 'map') aside.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }) }, [stage, run.phase])
  // A battle without its voyage must not wait among the saves, or the title screen would offer to go on with it.
  const leave = () => { if (save) void removeSave(save.slot).catch(() => {}); onChange(abandon(run)) }
  return <div className="se-voyage" data-phase={run.phase}>
    <header className="se-top"><button type="button" className="sl-back" onClick={back}><Icon name="previous" size={20} /><span>{s('首页', 'Title')}</span></button><h1>{s('星际远征', 'Expedition')}<small><RaceMark race={run.race} size={17} /> {step.name[locale]} · {s(`已过 ${reached(run)} / ${run.route.columns} 站`, `${reached(run)} of ${run.route.columns} stops behind`)}</small></h1>
      <Button kind={sure ? 'risk' : 'ghost'} onBlur={() => setSure(false)} onClick={() => { if (sure) leave(); else setSure(true) }}>{sure ? s('真的放弃？再点一次', 'Give up? Press again') : s('放弃远征', 'Give up')}</Button></header>
    <dl className="se-state">
      <div className="se-core" style={{ '--at': run.wear } as React.CSSProperties} data-low={run.wear < .4 || undefined}><dt>{s('核心', 'Core')}</dt><dd>{percent(run.wear)}{run.hull !== 0 && <small>{s(`耐久 +${percent(run.hull)}`, `+${percent(run.hull)} durability`)}</small>}</dd><i aria-hidden="true" /></div>
      <div><dt>{s('备用核心', 'Spare cores')}</dt><dd>{run.spare}</dd></div>
      <div className="se-hold" title={s('每场开局都能动用，战后如数收回', 'Yours to spend at the start of every battle, and back in the hold afterwards')}><dt>{s('货舱晶矿', 'Hold')}</dt><dd><Glyph name="ore" size={16} />{run.cargo}<small>{s('每场开局可用', 'at every start')}</small></dd></div>
      <div className="se-own"><dt>{s('强化', 'Boosts')}</dt><dd><button type="button" onClick={() => setCabin(true)} aria-label={s(`查看 ${run.boosts.length} 项强化`, `Look at ${run.boosts.length} boosts`)}>{run.boosts.length}{schools.slice(0, 5).map(o => <span key={o.school} title={SCHOOLS[o.school].name[locale]}><Glyph name={SCHOOLS[o.school].glyph} size={16} />{o.n}</span>)}<em>{s('查看', 'View')}</em></button></dd></div></dl>
    {run.news && <p className="se-news" role="status">{NEWS[run.news][locale]}{run.news === 'spare' && (ways.length > 1 ? s('可以再打一次，也可以换条路。', ' Try again, or take another way.') : s('往前只有这一条路，得再打一次。', ' There is only this one way on, so it has to be fought again.'))}</p>}
    {!run.official && <p className="se-news" data-dim>{s('途中打开过隐藏宝箱，这趟不计入远征纪录。', 'The hidden chest was opened on the way, so this voyage does not count for the records.')}</p>}
    {run.phase === 'boost' ? <BoostChoice key={run.path.length} run={run} onTake={id => { onChange(take(run, id)); scrollTo(0, 0) }} locale={locale} />
      : <div className="se-main"><VoyageMap route={run.route} seed={run.seed} at={run.at} goal={run.phase === 'map' ? null : run.goal} path={run.path} standing={standings(run)} picked={shown?.id ?? null} onPick={run.phase === 'event' ? undefined : setPicked} locale={locale} />
        <aside ref={aside}>{run.phase === 'event' && goal ? <EventSheet run={run} stop={goal} onDecide={k => onChange(decide(run, k))} onProceed={() => { const next = proceed(run); onChange(next); setPicked(null) }} locale={locale} />
          : shown ? <StopSheet run={run} stop={shown} near={near} foot={foot} locale={locale} />
            : <div className="se-sheet se-idle"><h2 tabIndex={-1}>{run.at ? s('下一站去哪儿？', 'Where to next?') : s('从哪里出发？', 'Where to begin?')}</h2><p className="se-note">{s('亮着的星点可以前往。点任何一站，看看那里有什么。', 'The bright stops are within reach. Pick any stop to see what lies there.')}</p>
              <ul className="se-ways">{ways.map(id => { const stop = stopById(run.route, id)!; return <li key={id}><button type="button" onClick={() => setPicked(id)}><Glyph name={KINDS[stop.kind].glyph} size={20} /><b>{stop.name[locale]}</b><span>{KINDS[stop.kind].name[locale]}{['battle', 'elite', 'sky', 'finale'].includes(stop.kind) && ` · ${raceById.get(stop.foe)!.name[locale]}`}{stopById(run.route, run.at)?.leap === id && s(' · 虫洞', ' · wormhole')}</span></button></li> })}</ul></div>}</aside></div>}
    {cabin && <Cabin run={run} onClose={() => setCabin(false)} locale={locale} />}
  </div>
}
