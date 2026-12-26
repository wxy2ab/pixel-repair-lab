// The cards that lie over the field: the word before a task, and what is said afterwards.
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { Icon } from '../../icons'
import { advice, heroes, reasonsOf } from './after'
import type { Outcome } from './conclude'
import { raceById, unitById, UNITS } from './content'
import { hush, Pic, Role, say, type Desk } from './desk'
import { Endless } from './endless'
import { buildGlyph, Glyph, klassGlyph, raceGlyph, skyGlyph, type GlyphName } from './glyphs'
import { getLevel, GRADES, LESSONS, LEVEL_COUNT, newcomers, scouted, TALES, WHOLE, type LevelSpec } from './levels'
import { BASE, H, halfOf, MAPS, sketch, W, type Point, type Theme } from './maps'
import { face, faceOf, type Portraits } from './portraits'
import type { LevelRecord } from './save'
import type { Session } from './session'
import { Portrait } from './shell/codex/faces'
import { siteById } from './sites'
import { skyById } from './sky'
import type { Line, Script } from './story/types'
import { SHIFTS, WORDS } from './rota'
import { Seal } from './shell/Rota'
import { Lines } from './talk'
import { FINALE, missionOf, taskOf, type Task } from './tasks'
import { clock, count, folds } from './text'
import { t, type Side, type Text } from './types'

const SOIL: Record<Theme, readonly [land: string, road: string]> = { ice: ['#3f5f80', '#8fb4cc'], grove: ['#33492c', '#7d8a54'], port: ['#363c46', '#868a90'], rift: ['#4b4672', '#6d6496'], reef: ['#27646a', '#439187'], dune: ['#6d4f43', '#a37d5d'] }
/** The lie of the land in a few strokes: roads for the armies, trails, both cores and the places. */
export function Terrain({ map, layout }: { map: string; layout: number }) {
  const { theme, roads, trails, cores, spots, narrow } = useMemo(() => sketch(map, layout), [map, layout]), [land, road] = SOIL[theme]
  const line = (points: readonly Point[]) => points.map(([x, y], n) => `${n ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
  return <svg viewBox={`-6 -6 ${W + 12} ${H + 12}`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g stroke={land}>{trails.map((way, n) => <path key={n} d={line(way)} strokeWidth={narrow * 2} />)}{roads.map(({ way, lanes }, n) => <path key={'r' + n} d={line(way)} strokeWidth={halfOf(lanes) * 2 + 7} />)}</g>
    <g fill={land}>{cores.map(([x, y]) => <circle key={x} cx={x} cy={y} r={BASE} />)}{spots.map(({ x, y }) => <circle key={x + ':' + y} cx={x} cy={y} r={12} />)}</g>
    <g stroke={road} strokeOpacity=".75">{roads.map(({ way, lanes }, n) => <path key={n} d={line(way)} strokeWidth={halfOf(lanes) * 1.5} />)}{trails.map((way, n) => <path key={'t' + n} d={line(way)} strokeWidth="2.4" strokeDasharray="1 5" />)}</g>
    <g fill="#ffd277" stroke="#241a10" strokeWidth="2">{spots.map(({ x, y, dear }) => <circle key={x + ':' + y} cx={x} cy={y} r={5 + dear * 1.2} />)}</g>
    <g stroke="#0c1020" strokeWidth="2.5">{cores.map(([x, y], n) => <rect key={x} x={x - 9} y={y - 9} width="18" height="18" rx="4" fill={n ? '#ff5a4d' : '#4aa8ff'} />)}</g>
  </svg>
}
/** A quiet way back to where one came from. */
export const Leave = ({ children, onLeave }: { children: ReactNode; onLeave?: () => void }) => onLeave ? <button type="button" className="df-leave" onClick={onLeave}><Icon name="previous" size={16} />{children}</button> : null

export const Stars = ({ n, locale }: { n: number; locale: Locale }) => <span className="df-stars" role="img" aria-label={locale === 'zh' ? `${n} 颗星，共 3 颗` : `${n} of 3 stars`}>{[1, 2, 3].map(k => <i key={k} data-on={k <= n || undefined}><Glyph name="star" size={22} /></i>)}</span>
/** What opens with a level: soldiers for a camp, the building itself otherwise. */
function Fresh({ level, sheet, locale }: { level: LevelSpec; sheet: Portraits | null; locale: Locale }) {
  const all = newcomers(level)
  if (!all.length) return null
  return <div className="df-fresh"><h3>{locale === 'zh' ? '这一关新开放' : 'New in this battle'}</h3><ul>{all.map(def => {
    const units = def.crews && [...new Set(def.crews.map(crew => [...crew.troops].sort((a, b) => b.count * unitById.get(b.unit)!.power - a.count * unitById.get(a.unit)!.power)[0].unit))].map(id => unitById.get(id)!)
    return <li key={def.id}>{units ? units.map(unit => <Pic key={unit.id} sheet={sheet} id={face(0, unit.id)} fallback={klassGlyph(unit.klass)} />) : <Pic sheet={sheet} id={face(0, def.id)} fallback={buildGlyph(def)} />}<span><b>{def.name[locale]}</b><small>{units ? units.map(unit => unit.name[locale]).join(locale === 'zh' ? '、' : ', ') : def.tip[locale]}</small></span></li>
  })}</ul></div>
}
/** Whom the opponent opens with, and who of the own people is good against them. */
function Scouts({ level, sheet, locale }: { level: LevelSpec; sheet: Portraits | null; locale: Locale }) {
  const s = say(locale), all = scouted(level).slice(0, 3)
  if (!all.length) return null
  return <div className="df-scouts"><h3>{s('敌军阵容', 'What you are up against')}</h3><ul>{all.map(({ unit, answers }) => <li key={unit}><Pic sheet={sheet} id={face(1, UNITS[unit].id)} fallback={klassGlyph(UNITS[unit].klass)} /><p><b>{UNITS[unit].name[locale]}</b><Role klass={UNITS[unit].klass} locale={locale} /><small>{UNITS[unit].tip[locale]}</small></p>
    {answers.length > 0 && <span className="df-answered"><small>{s('怕你的', 'Fears your')}</small>{answers.map(k => <span key={k}><Pic sheet={sheet} id={face(0, UNITS[k].id)} fallback={klassGlyph(UNITS[k].klass)} />{UNITS[k].name[locale]}</span>)}</span>}</li>)}</ul></div>
}
/** What a task is called on its card: a lesson, a battle of somebody's story, an errand on the side, a trial of tactics, or a watch of the finale. */
export function kickerOf({ kind, index, race }: Task, locale: Locale): string {
  const s = say(locale), name = raceById.get(race)!.name[locale], tale = TALES.find(o => o.race === race)!.name[locale]
  switch (kind) {
    case 'lesson': return s(`教学 ${index} / ${LESSONS}`, `Lesson ${index} of ${LESSONS}`)
    case 'story': return `${name} · ${tale} ${index}`
    case 'side': return s(`${name} · 支线`, `${name} · side mission`)
    case 'trial': return s(`${name} · 战术挑战`, `${name} · tactical challenge`)
    case 'finale': return s(`共同终章 ${index} / 5`, `The shared finale, ${index} of 5`)
  }
}
/** The word before a task: where, against whom, under which sky, what it asks for, and what is new. */
export function TaskCard({ n, trial, locale, sheet, best, ready, warning, back, onStart, onLeave, onListen }: { n: number; trial?: boolean; locale: Locale; sheet: Portraits | null; best?: LevelRecord; ready: boolean; /** What gets lost when this battle begins. */ warning?: ReactNode
  back: string; onStart: () => void; onLeave?: () => void; /** The briefing once more. */ onListen?: () => void }) {
  const s = say(locale), start = useRef<HTMLButtonElement>(null), task = taskOf(n), { config, grade, kind } = task, level = n <= LEVEL_COUNT ? getLevel(n) : undefined, def = level ? undefined : missionOf(n), { hold } = config, map = MAPS.find(m => m.id === config.map)!, sky = config.sky && skyById.get(config.sky), lesson = kind === 'lesson', [, rival] = config.sides
  useEffect(() => { if (ready) start.current?.focus({ preventScroll: true }) }, [ready])
  const races = [task.race, task.foe].map(id => raceById.get(id)!), standing = rival.ready?.length ?? 0, held = rival.holds?.map(({ kind }) => siteById.get(kind)!.name[locale]).join(s('、', ', '))
  const head = [standing > 0 && s(`${standing} 座建筑`, `${standing} building${standing > 1 ? 's' : ''}`), held && s(`占着${held}`, `holds: ${held}`)].filter(Boolean).join(s('，', ', '))
  const fact = (glyph: GlyphName, title: string, text: string, mark?: Record<string, string | true>) => <li {...mark}><Glyph name={glyph} size={20} /><span><b>{folds(title)}</b>{folds(text)}</span></li>
  return <div className="df-veil" data-sign="usual"><section className="df-card-big df-brief" aria-label={task.name[locale]}>
    <Leave onLeave={onLeave}>{back}</Leave><p className="df-kicker"><b>{kickerOf(task, locale)}</b>{!lesson && <em data-grade={grade}>{GRADES[grade][locale]}</em>}{trial && <em data-grade="trial">{s('试玩，不计成绩', 'Only a try, nothing counts')}</em>}{best && <Stars n={best.stars} locale={locale} />}</p>
    <h2>{task.name[locale]}</h2><p className="df-tale">{task.story[locale]}</p>
    <div className="df-meet">
      <figure><Terrain map={config.map} layout={config.layout!} /><figcaption>{races.map((race, k) => <span key={k} data-side={k}><Glyph name={raceGlyph(race.id)} size={18} />{race.name[locale]}</span>)}</figcaption></figure>
      <ul className="df-facts">
        {level ? hold ? fact('gate', s(`守到星门亮起：${clock(hold)}`, `Hold until the gate lights up: ${clock(hold)}`), s('核心撑到充能结束就赢，提前攻下敌方核心也算', 'Your core has to last until it is charged. Taking the enemy core earlier counts as well'), { 'data-hold': true }) : null
          : fact('flag', def!.goal[locale], def!.rule[locale], { 'data-hold': true })}
        {fact('map', map.name[locale], map.tip[locale])}
        {sky && fact(skyGlyph(sky.id), sky.name[locale], sky.tip[locale], { 'data-sky': sky.id })}
        {level && !lesson && fact('swords', s('对手：', 'Opponent: ') + level.doctrine.name[locale], level.doctrine.tip[locale] + (head && s(`。开局就有 ${head}`, `. Starts with ${head}`)))}
        {fact('star', s('三颗星', 'Three stars'), s(`${hold ? '守住' : level ? '攻下敌方核心' : '完成任务'}、自己的核心保住 ${WHOLE * 100}%、${task.third.zh}`, `${hold ? 'Hold the gate' : level ? 'Take the enemy core' : 'Do the task'}, keep ${WHOLE * 100}% of your core, ${task.third.en.charAt(0).toLowerCase() + task.third.en.slice(1)}`) + (best && !best.chest && !hold && level ? s(`。最快 ${clock(best.seconds)}`, `. Best ${clock(best.seconds)}`) : ''))}
      </ul>
    </div>
    {level && !lesson && <Scouts level={level} sheet={sheet} locale={locale} />}
    {level && <Fresh level={level} sheet={sheet} locale={locale} />}
    {warning}
    <div className="df-ways"><button type="button" ref={start} className="df-go" disabled={!ready} onClick={onStart}><Glyph name="swords" size={22} />{ready ? s('开战', 'To battle') : s('正在布置战场', 'Setting up the field')}</button>
      {onListen && <button type="button" className="df-plain" onClick={onListen}><Glyph name="flag" size={18} />{s('再听一遍简报', 'Hear the briefing again')}</button>}</div>
  </section></div>
}

/** Who did the most on both sides, with a bar for how much of it. */
export function Honours({ battle, side, locale, sheet }: Pick<Desk, 'battle' | 'side' | 'locale' | 'sheet'>) {
  const s = say(locale)
  return <div className="df-honours">{[side, (1 - side) as Side].map(who => { const list = heroes(battle, who).sort((a, b) => b.felled - a.felled), top = list[0]?.felled || 1; return <section key={who} data-side={who}><h3>{who === side ? s('你的功臣', 'Your best') : s('敌军主力', 'Their best')}<small>{s('放倒的兵力', 'strength felled')}</small></h3>
    {list.length ? <ol>{list.map(({ unit, felled, made }) => <li key={unit} style={hush({ '--share': felled / top })}>{UNITS[unit].race === 'neutral' || UNITS[unit].race === battle.sides[who].race.id ? <Pic sheet={sheet} id={faceOf(who, unit)} fallback={klassGlyph(UNITS[unit].klass)} /> : <Portrait unit={UNITS[unit]} side={who} />}<span><b>{UNITS[unit].name[locale]}<small>×{count(made)}</small></b><i aria-hidden="true" /></span><em>{count(felled)}</em></li>)}</ol> : <p className="df-note">{s('没有放倒谁', 'Nobody felled anyone')}</p>}</section> })}</div>
}
/** Where to go after a battle that has been won. */
export interface Onwards { label: string; go: () => void; /** It leads where the way back leads as well, so one button is enough. */ home?: boolean }
/** What the result says first: that it is over, and why. */
function headline({ end }: Outcome, { battle, plan }: Session): Text {
  const { won, why } = end, def = plan.task && plan.task > LEVEL_COUNT ? missionOf(plan.task) : undefined, own = def?.ends[why]
  if (own) return own
  if (why === 'burnt') return won ? t('恒星风暴先烧垮了敌方核心', 'The star storm broke the enemy core first') : t('恒星风暴烧垮了你的核心', 'The star storm burnt down your core')
  if (won) return battle.config.hold && battle.sides[1].core.hp > 0 ? t('星门亮了，守住了！', 'The gate is lit. You held it!') : t('敌方核心已攻下！', 'The enemy core has fallen!')
  return t('核心失守', 'Your core has fallen')
}
/** What the people of the story say to it: the first answer whose conditions hold, and whatever they could not say during the battle. */
export function answerOf(script: Script | undefined, { end }: Outcome, { radio, ledger }: Session) {
  if (!script) return []
  const reply = end.won ? script.won.find(o => (!o.heard || radio.has(o.heard)) && (!o.unheard || !radio.has(o.unheard)) && (!o.stars || end.stars >= o.stars) && (!o.mark || ledger.marks.some(m => m.k === o.mark!.k && (o.mark!.side === undefined || m.side === o.mark!.side) && (!o.mark!.id || m.id === o.mark!.id))))?.lines ?? []
    : script.lost[end.why] ?? script.lost.any ?? []
  return [...reply, ...end.won ? Object.entries(script.missed ?? {}).flatMap(([id, lines]) => radio.has(id) ? [] : lines) : []]
}
export function ResultCard({ session, outcome, locale, sheet, title, script, next, back, children, foot, onAgain, onSetup, onLeave }: {
  session: Session; outcome: Outcome; locale: Locale; sheet: Portraits | null; title: string; script?: Script; next?: Onwards; back?: string; /** The report, and what has been earned. */ children?: ReactNode; /** Right above the ways out. */ foot?: ReactNode; onAgain: () => void; onSetup?: () => void; onLeave?: () => void
}) {
  const s = say(locale), { battle, plan: { task: n, trial, purpose } } = session, side: Side = 0, { end, before, quickest, held, longest, lamp, shift } = outcome, own = battle.sides[0], foe = battle.sides[1], { stats } = own, main = useRef<HTMLButtonElement | null>(null), task = n ? taskOf(n) : undefined, level = n && n <= LEVEL_COUNT ? getLevel(n) : undefined, onwards = (end.won || !!shift?.done) && !!next
  /** A watch at the gate always ends some time: it says how far it came instead of who has won. */
  const watch = useMemo(() => session.mission instanceof Endless ? session.mission.summary() : null, [session])
  const reasons = useMemo(() => watch ? watch.lines.slice(1) : reasonsOf(session), [session, watch]), tips = useMemo(() => watch ? watch.advice : end.won ? [] : advice(battle, side), [battle, side, end.won, watch]), said = useMemo((): readonly Line[] => outcome.shift && !outcome.shift.done && (outcome.held ?? 0) >= outcome.shift.on.goal ? /* Held, but with the chest. The line about the stamp says all of it. */ [] : outcome.shift ? [{ who: outcome.shift.on.who, mood: outcome.shift.done ? 'glad' : 'warm', say: WORDS[outcome.shift.on.race][outcome.shift.done ? 'done' : 'missed'] }] : answerOf(script, outcome, session), [script, outcome, session])
  useEffect(() => { main.current?.focus({ preventScroll: true }) }, [])
  const rows: [string, string][] = [[s('用时', 'Time'), clock(battle.time)], [s('累计派出', 'Troops sent'), count(stats.made)], [s('击败敌军', 'Enemies defeated'), count(foe.stats.lost)], [s('占下资源点', 'Places taken'), String(stats.taken)], [s('摧毁建筑', 'Buildings razed'), String(stats.razed)], [s('换过编制', 'Squads changed'), String(stats.retools)]]
  const record = end.won && !battle.config.hold && !session.chest && !before?.chest && (before?.seconds ?? quickest), checks: [on: boolean, text: string][] = task ? [[end.won, task.goal[locale]], [end.core, s(`核心保住 ${WHOLE * 100}%`, `${WHOLE * 100}% of your core left`)], [end.third, task.third[locale]]] : []
  return <div className="df-veil df-after" data-sign="usual"><section className="df-card-big df-result" data-won={end.won || undefined} data-watch={!!watch || undefined} role="status" aria-label={watch ? watch.title[locale] : end.won ? s('胜利', 'Victory') : s('战败', 'Defeat')}>
    <h2>{(watch?.title ?? headline(outcome, session))[locale]}</h2>
    <p className="df-kicker">{own.race.name[locale]}{!watch && <>{s(' 对 ', ' against ')}{foe.race.name[locale]}</>} · {title}{watch && <> · {MAPS.find(m => m.id === session.plan.endless!.map)?.name[locale]} · {s('种子', 'seed')} {session.plan.endless!.seed}</>}{session.chest && session.counts ? <em data-grade="trial">{task ? s('开过藏宝，只记星星', 'Chest opened, only the stars count') : s('开过藏宝，不计纪录', 'Chest opened, no record')}</em> : !outcome.counted && purpose !== 'watch' && <em data-grade="trial">{trial ? s('试玩，不计成绩', 'Only a try, nothing counts') : s('练习，不计成绩', 'Practice, nothing counts')}</em>}</p>
    {watch && <p className="df-held"><b>{s(`守住 ${watch.held} 波`, `${watch.held} wave${watch.held === 1 ? '' : 's'} held`)}</b>{watch.elites > 0 && <em>{s(`打掉 ${watch.elites} 次精英`, `${watch.elites} elite wave${watch.elites === 1 ? '' : 's'} beaten`)}</em>}</p>}
    {held !== undefined && held > 0 && (!session.chest || !!longest) && <p className="df-held"><span>{held > (longest ?? 0) && !session.chest ? longest ? s(`新纪录！之前是 ${longest} 波`, `A new best! It was ${longest} before`) : s('你的第一个纪录', 'Your first record') : s(`最好成绩 ${longest} 波`, `Best so far: ${longest}`)}</span></p>}
    {shift && <p className="df-stamp" data-fresh={shift.fresh || undefined}>{shift.done ? <Seal shift={shift.on} locale={locale} /> : <span className="fl-seal" data-empty="true"><Glyph name={raceGlyph(shift.on.race)} size={24} /></span>}<span><b>{shift.done ? shift.fresh ? shift.stamps === SHIFTS ? s(`第 ${shift.on.round} 轮五个章盖齐了`, `All five stamps of round ${shift.on.round}`) : s(`盖章了，这一轮有 ${shift.stamps} / ${SHIFTS} 个`, `Stamped: ${shift.stamps} of ${SHIFTS} this round`) : s('这一班以前盖过章了', 'This one had its stamp already') : session.chest ? s('开过藏宝，这一班不盖章', 'The chest was opened, so there is no stamp') : s(`再守 ${shift.on.goal - (held ?? 0)} 波就能盖章`, `${shift.on.goal - (held ?? 0)} more for the stamp`)}</b><small>{shift.fresh && shift.stamps === SHIFTS ? s('新一轮贴出来了，更难一点', 'The next round is up, and a little harder') : s(`目标 ${shift.on.goal} 波，夜令：${shift.on.order.name.zh}`, `Goal: ${shift.on.goal} waves. ${shift.on.order.name.en}`)}</small></span></p>}
    {task && <><Stars n={end.stars} locale={locale} /><ul className="df-checks">{checks.map(([on, text]) => <li key={text} data-on={end.won && on || undefined}>{folds(text)}</li>)}</ul></>}
    {!!record && battle.time < record && clock(battle.time) !== clock(record) && <p className="df-record">{s(`新的最快纪录！之前是 ${clock(record)}`, `A new best time! It was ${clock(record)} before`)}</p>}
    {reasons.length > 0 && <ul className="df-reasons">{reasons.map(({ zh, en }) => <li key={en}>{folds(s(zh, en))}</li>)}</ul>}
    {said.length > 0 && <Lines lines={said} home={own.race.id} locale={locale} />}
    {end.won && level?.end && <p className="df-ending">{level.end[locale]}</p>}
    {end.won && script && <p className="df-page"><Glyph name="book" size={20} /><span><b>{script.page.item[locale]}</b>{folds(script.page.note[locale])}</span></p>}
    {lamp && <p className="df-lit" data-race={lamp}><Glyph name={raceGlyph(lamp)} size={24} />{s(`${raceById.get(lamp)!.name.zh}的灯亮了`, `One more lamp is lit: ${raceById.get(lamp)!.name.en}`)}</p>}
    {outcome.opened !== null && <p className="df-lit"><Glyph name="gate" size={24} />{outcome.opened === FINALE ? s('五盏灯都亮了，共同终章打开了', 'All five lamps are lit. The shared finale is open') : s(`下一班：${taskOf(outcome.opened).name.zh}`, `Next shift: ${taskOf(outcome.opened).name.en}`)}</p>}
    {children}
    <Honours battle={battle} side={side} locale={locale} sheet={sheet} />
    {tips.length > 0 && <div className="df-tips"><h3>{s('下一局试试', 'Try this next time')}</h3><ul>{tips.slice(0, 3).map(({ zh, en }) => <li key={en}>{s(zh, en)}</li>)}</ul></div>}
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {foot}
    <div className="df-ways">{onwards && <button type="button" className="df-go" ref={node => { main.current = node }} onClick={next.go}>{next.label}<Icon name="next" /></button>}
      <button type="button" ref={node => { if (!onwards) main.current = node }} className={onwards ? 'df-plain' : 'df-go'} onClick={onAgain}><Icon name="refresh" />{watch ? s('再守一班', 'Another watch') : s('再战一次', 'Fight again')}</button>
      {onSetup && <button type="button" className="df-plain" onClick={onSetup}>{s('更换设置', 'Change settings')}</button>}{onLeave && !(onwards && next.home) && <button type="button" className="df-plain" onClick={onLeave}>{back ?? s('返回', 'Back')}</button>}</div>
  </section></div>
}
