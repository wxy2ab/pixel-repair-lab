// "I have met somebody": pick him, one's own people and the battle, and read what the radar would say about it.
import { useMemo, useState } from 'react'
import type { Locale } from '../../../../../shared/types'
import { raceById, RETOOL, unitById, UNITS, unitIndex } from '../../content'
import { Balance, hush, Price, Role, say } from '../../desk'
import { buildGlyph, Glyph, raceGlyph } from '../../glyphs'
import { answerText } from '../../intel'
import { readSave } from '../../save'
import { tale } from '../../store'
import { open, taskOf, TASKS, type TaskKind } from '../../tasks'
import { folds } from '../../text'
import type { RaceId, UnitDef } from '../../types'
import type { Desk } from '../App'
import { RACE_TONE } from '../parts'
import { answersTo, battleOf, changeable, drillLock, leastBad, metIn, openersOf, stagesOf, type Answer, type Stage } from './answers'
import { Model, Portrait } from './faces'
import { berthsOf, drillsOf, headsOf, matches, PEOPLES, secondsOf, troopsOf } from './facts'
import { labId } from './Soldier'
import { capital, lockText, titleOf, wayTo } from './words'

export interface Question { foe: UnitDef; own: RaceId; stage: Stage }
export const write = ({ foe, own, stage }: Question) => ['met', foe.id, own, stage].join('.')
/** Reads the address. What is missing or makes no sense comes from the task that was played last. */
export function questionOf(id = ''): Question {
  const [, unit = '', race = '', at = ''] = id.split('.'), { last } = tale.read(), known = TASKS.includes(last), asked = unitById.get(unit), named = PEOPLES.includes(race as RaceId) ? race as RaceId : null
  const own = named ?? (known ? taskOf(last).config.sides[0].race : 'human'), n = at === 'all' ? null : TASKS.includes(Number(at)) ? Number(at) : known && !unit ? last : null, stage: Stage = n !== null && stagesOf(own).includes(n) ? n : 'all'
  return { own, stage, foe: asked && !asked.minor && asked.race !== 'neutral' ? asked : (stage === 'all' ? undefined : openersOf(stage)[0]) ?? troopsOf(own === 'swarm' ? 'human' : 'swarm')[0] }
}
const GROUPS: readonly [kind: TaskKind, zh: string, en: string][] = [['lesson', '新兵训练', 'Lessons'], ['story', '主线', 'Story'], ['side', '支线', 'Side missions'], ['trial', '挑战', 'Challenges'], ['finale', '终章', 'Finale']]

export function Met({ desk, first, onTurn }: { desk: Desk; first: Question; onTurn: (id: string) => void }) {
  const { locale } = desk, s = say(locale), [question, setQuestion] = useState(first), { foe, own, stage } = question, won = readSave().levels, k = unitIndex.get(foe.id)!, [people, setPeople] = useState(foe.race as RaceId)
  const ask = (change: Partial<Question>) => { const next = { ...question, ...change }; if (next.stage !== 'all' && !stagesOf(next.own).includes(next.stage)) next.stage = 'all'; setQuestion(next); onTurn(write(next)) }
  const answers = useMemo(() => answersTo(k, own, stage), [k, own, stage]), here = answers.filter(o => !o.lock), later = answers.filter(o => o.lock), spare = here.length ? null : leastBad(k, own, stage)
  const tasks = stagesOf(own), rival = stage === 'all' ? null : raceById.get(taskOf(stage).config.sides[1].race)!, comes = stage === 'all' ? null : metIn(stage, foe)
  const card = (answer: Answer) => <AnswerCard key={answer.def.id + answer.at} {...{ answer, foe, desk, stage, won }} />
  return <div className="cx-met"><section className="cx-ask">
    <div className="cx-step"><h3>{s('碰上了谁', 'Whom have you met?')}</h3><div className="fl-chapters" role="group" aria-label={s('他是哪一族的', 'His people')}>{PEOPLES.map(race => <button type="button" key={race} aria-pressed={people === race} onClick={() => setPeople(race)}><Glyph name={raceGlyph(race)} size={18} />{raceById.get(race)!.name[locale]}</button>)}</div>
      <ul className="cx-mug" style={hush({ '--race': RACE_TONE[people] })}>{troopsOf(people).map(unit => <li key={unit.id}><button type="button" aria-pressed={unit === foe} onClick={() => ask({ foe: unit })}><Portrait unit={unit} side={1} />{unit.name[locale]}</button></li>)}</ul></div>
    <div className="cx-step"><h3>{s('你带哪一族', 'Whom do you lead?')}</h3><div className="fl-chapters" role="group" aria-label={s('你带哪一族', 'Whom do you lead?')}>{PEOPLES.map(race => <button type="button" key={race} aria-pressed={own === race} onClick={() => ask({ own: race })}><Glyph name={raceGlyph(race)} size={18} />{raceById.get(race)!.name[locale]}</button>)}</div></div>
    <label className="cx-step cx-pick"><h3>{s('在哪一关', 'In which battle?')}</h3><select value={String(stage)} onChange={event => ask({ stage: event.target.value === 'all' ? 'all' : Number(event.target.value) })}><option value="all">{s('全部开放', 'Everything open')}</option>
      {GROUPS.map(([kind, zh, en]) => { const list = tasks.filter(n => taskOf(n).kind === kind); return list.length > 0 && <optgroup key={kind} label={s(zh, en)}>{list.map(n => <option key={n} value={n}>{capital(titleOf(n)[locale])}</option>)}</optgroup> })}</select></label>
  </section>
    <section className="cx-said" aria-live="polite" style={hush({ '--race': RACE_TONE[foe.race as RaceId] })}>
      <header><Portrait unit={foe} side={1} /><div><h2>{foe.name[locale]}</h2><p><Role klass={foe.klass} locale={locale} />{folds(foe.tip[locale])}</p></div><button type="button" className="df-plain" onClick={() => desk.go({ at: 'archive', shelf: 'codex', id: foe.id })}>{s('看他的档案', 'His page')}</button></header>
      {stage !== 'all' && rival && <p className="cx-here" data-off={!comes || undefined}><Glyph name={comes ? 'radar' : 'warning'} size={18} /><span>{comes === 'sure' ? s(`${titleOf(stage).zh}的对手是${rival.name.zh}，一开场就派他。`, `In ${titleOf(stage).en} you face ${rival.name.en}, and he is there from the start.`) : comes ? s(`${titleOf(stage).zh}的对手是${rival.name.zh}，造得出他，来不来看雷达。`, `In ${titleOf(stage).en} you face ${rival.name.en}, and he may turn up. The radar will tell.`) : rival.id === foe.race ? s(`${titleOf(stage).zh}里还没有他。`, `He is not in ${titleOf(stage).en} yet.`) : s(`${titleOf(stage).zh}的对手是${rival.name.zh}，碰不上他。`, `In ${titleOf(stage).en} you face ${rival.name.en}, so he will not turn up.`)}</span>
        {!comes && openersOf(stage)[0] && <button type="button" onClick={() => { const [one] = openersOf(stage); setPeople(one.race as RaceId); ask({ foe: one }) }}>{s(`换成${openersOf(stage)[0].name.zh}`, `Switch to ${openersOf(stage)[0].name.en}`)}</button>}</p>}
      {here.length > 0 && <><h3>{s(stage === 'all' ? '派谁去' : '这一关里派谁去', stage === 'all' ? 'Whom to send' : 'Whom to send in this battle')}</h3><ul className="cx-answers">{here.map(card)}</ul></>}
      {spare && <><p className="df-note">{s('这一关里没有谁明显克他。最不吃亏的是这一队。', 'Nobody in this battle clearly beats him. This squad comes off least badly.')}</p><ul className="cx-answers">{card(spare)}</ul></>}
      {later.length > 0 && <><h3>{s('这一关还派不出的', 'Not in this battle yet')}</h3><ul className="cx-answers">{later.map(card)}</ul></>}
      <Careful foe={foe} own={own} locale={locale} />
      <p className="df-note">{s('和战斗里雷达给的对策是同一张表：几百场完整大战里双方的得失。单挑的结果不能代替它。', 'This is the table behind the answers of the radar: what both sides took and lost in hundreds of whole battles. A duel cannot stand in for it.')}</p>
    </section></div>
}
/** Whom of the own people had better stay at home. */
function Careful({ foe, own, locale }: { foe: UnitDef; own: RaceId; locale: Locale }) {
  const s = say(locale), prey = matches(foe).good.map(o => o.unit).filter(unit => unit.race === own)
  return prey.length > 0 ? <p className="cx-prey"><b>{s('别派', 'Do not send')}</b>{prey.map(unit => <span key={unit.id}><Portrait unit={unit} />{unit.name[locale]}</span>)}</p> : null
}
function AnswerCard({ answer, foe, desk, stage, won }: { answer: Answer; foe: UnitDef; desk: Desk; stage: Stage; won: Readonly<Record<number, { stars: number }>> }) {
  const { locale, go, fight } = desk, s = say(locale), { def, crew, at, unit, value, told, why, lock } = answer, own = unit < 0 ? null : UNITS[unit], drills = own ? drillsOf(own) : [], training = drillLock(def.race, stage), fit = battleOf(def, at, foe, won, stage)
  const [what, reason] = answerText({ k: 'build', def, struct: -1, crew: at, gain: 0, unit, against: unitIndex.get(foe.id)!, why }, locale)
  return <li data-lock={lock?.what} data-told={told || undefined} data-camp={def.id} data-crew={crew?.id}>{own ? <Portrait unit={own} /> : <Model race={def.race} id={def.id} fallback={buildGlyph(def)} />}
    <div><p className="cx-what"><b>{what}</b>{crew && <Balance value={value} locale={locale} />}</p><p>{folds(reason)}</p>
      <ul className="cx-terms"><li><Price value={def.cost} />{def.core > 1 ? s(`核心 ${def.core} 级`, `core level ${def.core}`) : s('一开场就能造', 'from the start')}</li>
        {crew && <li>{s(`${secondsOf({ def, crew }).toFixed(1)} 秒一队，${headsOf(crew)} 人占 ${Math.round(berthsOf(crew))} 兵力`, `a squad every ${secondsOf({ def, crew }).toFixed(1)} s, ${headsOf(crew)} soldier${headsOf(crew) > 1 ? 's' : ''}, ${Math.round(berthsOf(crew))} strength`)}</li>}
        {crew && def.crews!.length > 1 && changeable(stage) && <li>{s(`已有这座兵营的话，换编制 ${RETOOL} 秒，不花晶矿`, `if the camp stands already, changing over takes ${RETOOL} s and no crystals`)}</li>}
        {own && drills.length > 0 && <li>{s(`练「${own.skill.name.zh}」`, `drills “${own.skill.name.en}”`)}{training ? <em>{lockText(training)[locale]}</em> : drills.map((drill, k) => <span key={drill.id}><Price value={drill.cost} />{s(`${drill.seconds} 秒`, `${drill.seconds} s`)}{k < drills.length - 1 && s('，', ', ')}</span>)}</li>}</ul>
      {told && <p className="cx-told-so"><Glyph name="radar" size={15} />{s('雷达也会推荐', 'The radar would say so too')}</p>}
      {lock && <p className="cx-lock"><Glyph name="warning" size={16} />{folds(lockText(lock)[locale])}</p>}</div>
    <p className="cx-go">{own && <button type="button" className="df-plain" onClick={() => go({ at: 'archive', shelf: 'lab', id: labId(own, foe) })}><Glyph name="flask" size={18} />{s('去实验室比', 'Compare in the lab')}</button>}
      {fit && <button type="button" className="df-plain" onClick={() => fight(fit.n)} title={wayTo(fit.n)[locale]}><Glyph name="flag" size={18} /><span>{fit.n === stage ? s('就打这一关', 'Fight this battle') : s(`去${titleOf(fit.n).zh}`, `Go to ${titleOf(fit.n).en}`)}{!open(won, fit.n) && <small>{s('还没解锁，只能试玩', 'Still locked: only a try')}</small>}</span></button>}</p></li>
}
