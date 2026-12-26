// One battle from the words before it to the word about it, and as many rematches as the player likes: a task of the campaign, a free
// battle, a watch at the gate, or a practice game taken over from somebody else.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { BANDS } from './bands'
import { ResultCard, TaskCard, type Onwards } from './cards'
import { Glyph } from './glyphs'
import type { Outcome } from './conclude'
import { raceById } from './content'
import { say } from './desk'
import { Arena, type After, type Before } from './Interstellar'
import type { Plan } from './plan'
import { readSave } from './save'
import { Session } from './session'
import { Head } from './shell/parts'
import { TROUBLE } from './shell/Saves'
import { dropBattle, resume, tale, troubleOf, type Save, type Slot } from './store'
import { SCRIPTS } from './story'
import { Briefing } from './talk'
import { taskOf } from './tasks'
import './arena.css'

export interface Start {
  /** What it begins with: a plan, a battle that was put away, or one that somebody else has begun. */
  first: Plan | Save | Session
  /** The plan of the so-many-th rematch, from 1 on, or the point a practice begins at. */
  again: (turn: number) => Plan | Session
}
export interface RoundProps {
  locale: Locale
  start: Start
  /** Whether somebody tells the player before the battle what it is about. */
  told?: boolean
  back: string
  /** Where a won battle leads to. */
  next?: (outcome: Outcome) => Onwards | undefined
  warning?: ReactNode
  /** What else the card after the battle shows. */
  more?: (outcome: Outcome, session: Session) => ReactNode
  /** And what stands right above the ways out. */
  foot?: (outcome: Outcome, session: Session) => ReactNode
  onOver?: (outcome: Outcome, session: Session) => void
  onSetup?: () => void
  onLeave?: () => void
}
const isSave = (first: Start['first']): first is Save => 'shot' in first
export const titleOf = ({ task, free, endless, purpose }: Plan, locale: Locale) => { const s = say(locale), band = BANDS.find(b => b.id === (free ?? endless)?.band); return task ? taskOf(task).name[locale] : (purpose === 'endless' ? endless?.shift ? s(`轮值第 ${endless.shift} 轮`, `Night rota, round ${endless.shift}`) : s('无尽守门', 'Endless watch') : purpose === 'drill' ? s('练习', 'Practice') : s('自由对战', 'Free battle')) + (band ? ' · ' + band.name[locale] : '') }

export function Round(props: RoundProps) {
  const [turn, setTurn] = useState(0)
  return <Turn key={turn} {...props} turn={turn} onAgain={() => setTurn(turn + 1)} />
}
type Turned = RoundProps & { turn: number; onAgain: () => void }
interface Field { session: Session; resumed?: { seals: readonly string[]; tip: number; slot?: Slot } }
/** The battle of this turn. One that was put away may be damaged, or come from another version of the game. */
function field({ first, again }: Start, turn: number): Field | { save: Save; why: 'foreign' | 'broken' } {
  const next = turn ? again(turn) : first
  if (next instanceof Session) return { session: next, resumed: { seals: [], tip: -1 } }
  if (!isSave(next)) return { session: new Session(next) }
  try { return { session: resume(next), resumed: { seals: next.seals, tip: next.tip, slot: next.slot } } } catch (error) { console.error(error); return { save: next, why: troubleOf(next) ?? 'broken' } }
}
function Turn(props: Turned) {
  const [here] = useState(() => field(props.start, props.turn))
  return 'why' in here ? <Lost {...props} {...here} /> : <Fought {...props} {...here} />
}
function Lost({ locale, back, onLeave, save, why }: Turned & { save: Save; why: keyof typeof TROUBLE }) {
  const s = say(locale), away = onLeave ?? (() => location.reload())
  return <main className="interstellar fl-page" data-testid="interstellar-lost"><Head title={titleOf(save.shot.plan, locale)} back={{ label: back, go: away }} />
    <section className="rp-empty" role="alert"><Glyph name="warning" size={32} /><h2>{s('接不上这一局', 'This battle cannot go on')}</h2><p>{TROUBLE[why][locale]}{s('。星级、成就和其他战局不受影响。', '. Stars, honours and other battles are not touched.')}</p>
      <div className="df-ways"><button type="button" className="df-go" onClick={away}>{back}</button><button type="button" className="df-plain" onClick={() => { void dropBattle(save.slot, save.shot.id).then(away) }}>{s('删掉这一局', 'Delete this battle')}</button></div></section></main>
}
function Fought({ locale, start: _start, turn, told = false, back, next, warning, more, foot, onOver, onSetup, onLeave, onAgain, session, resumed }: Turned & Field) {
  const { plan } = session, { task, trial } = plan, script = task ? SCRIPTS.get(task) : undefined, brief = script?.brief ?? []
  // Tasks have a card of their own; everything else has been chosen on a page of its own before.
  const [started, setStarted] = useState(turn > 0 || !!resumed || !task)
  const [talking, setTalking] = useState(() => !started && told && brief.length > 0 && !tale.read().briefs.includes(String(task)))
  const title = useMemo(() => titleOf(plan, locale), [plan, locale])
  useEffect(() => { if (task) tale.write({ last: task }) }, [task])
  const before = ({ ready, sheet, begin, look, speak }: Before) => {
    if (talking) return <Briefing lines={brief} home={plan.config.sides[0].race} locale={locale} onLook={look} onSpeak={speak} onDone={() => { setTalking(false); look('field'); const { briefs } = tale.read(); if (!briefs.includes(String(task))) tale.write({ briefs: [...briefs, String(task)] }) }} />
    return task ? <TaskCard n={task} trial={trial} locale={locale} sheet={sheet} best={readSave().levels[task]} ready={ready} warning={warning} back={back} onStart={begin} onLeave={onLeave} onListen={brief.length ? () => setTalking(true) : undefined} /> : null
  }
  const after = ({ verdict, session, sheet }: After) => <ResultCard session={session} outcome={verdict} locale={locale} sheet={sheet} title={title} script={script} next={next?.(verdict)} back={back} onAgain={onAgain} onSetup={onSetup} onLeave={onLeave} foot={foot?.(verdict, session)}>{more?.(verdict, session)}</ResultCard>
  const over = useCallback((outcome: Outcome) => onOver?.(outcome, session), [onOver, session])
  return <Arena locale={locale} session={session} resumed={resumed} started={started} onStart={() => setStarted(true)} before={before} after={after} onOver={over} onAgain={onAgain} onSetup={onSetup} onLeave={onLeave} slots={told} />
}
export const racesOf = (plan: Plan, locale: Locale) => plan.config.sides.map(({ race }) => raceById.get(race)!.name[locale])
