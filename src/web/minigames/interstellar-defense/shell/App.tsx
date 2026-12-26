// The whole game on a page of its own: the title over a battle that is really going on, the map of the campaign, and everything around it.
// This file knows how one gets from one page to the next; what is on the pages stands in the files beside it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Locale } from '../../../../shared/types'
import type { Outcome } from '../conclude'
import { say } from '../desk'
import { newSession, planOfEndless, planOfFree, planOfWatch, type FreeRules, type Plan } from '../plan'
import { RACES } from '../content'
import { CAMPAIGN } from '../levels'
import { fittingQuality } from '../quality'
import { Round, type Start } from '../Round'
import { roundNow, rulesOfShift, shiftsOf, stampKey } from '../rota'
import { readSave, tellGallery, writeSave } from '../save'
import type { Quality } from '../scene/stage'
import { handOver } from '../practice'
import { Session } from '../session'
import type { Snapshot } from '../snapshot'
import { autoOf, battleIn, current, options, records, tale, type Save } from '../store'
import { SCENES } from '../story'
import { VOICES } from '../story/voices'
import type { SceneId } from '../story/types'
import { lit, TASK_COUNT, taskOf } from '../tasks'
import { Theatre } from '../theatre/Theatre'
import { accompany } from '../scenesound'
import { reading } from '../talk'
import { useSoundHouse, useTheme, utter } from '../tunes'
import type { RaceId } from '../types'
import { againOf, duties, tried } from './again'
import { Archive } from './Archive'
import { EndlessPage } from './Endless'
import { FreePage, rulesOf } from './free'
import { Fresh } from './fresh'
import { Home } from './Home'
import { useStill } from './hooks'
import { Options } from './Options'
import { progress, suggested } from './progress'
import { Rematch } from './rematch'
import { AfterReport } from './Reports'
import { read, useRoute, type Chapter, type Route } from './router'
import { Displaced, Saves } from './Saves'
import { StarMap } from './StarMap'
import { WatchPage, type Watching } from './Watch'

/** What the pages need to know, and what they may ask for. */
export interface Desk {
  locale: Locale; onLocale: (locale: Locale) => void
  /** Whether the page was opened from the hall of the repair station. */
  hall: boolean
  still: boolean; quality: Quality
  go: (route: Route) => void; back: () => void
  /** The same page about something else: the back button does not come back to what it showed before. */
  swap: (route: Route) => void
  /** Into a task, with the scenes that belong before it. */
  fight: (n: number) => void
  begin: (plan: Plan) => void
  resume: (save: Save) => void
  /** Shows scenes one after the other, then goes on. `left` is where the back button leads out of them; without it, back to the page they were opened on. */
  play: (scenes: readonly SceneId[], then?: () => void, left?: () => void) => void
  /** Two aides under these rules. */
  watch: (plan: Plan) => void
  /** Goes on with somebody else's battle, for practice. */
  takeOver: (from: Session | Snapshot) => void
}
/** A fixed seed is for one battle and never comes back by itself. */
const keepRules = ({ seed: _seed, ...rules }: FreeRules) => writeSave({ free: rules })
const fromAddress = (n: number): Start => ({ first: tried(n), again: () => tried(n) })

export function App({ locale, onLocale, asked, hall }: { locale: Locale; onLocale: (locale: Locale) => void; /** The battle the address asks for; 0 is a free one. */ asked?: number; hall: boolean }) {
  const s = say(locale), { route, go, swap, back } = useRoute(), [start, setStart] = useState<Start | null>(null), [watching, setWatching] = useState<Watching | null>(null), [show, setShow] = useState<{ /** Which showing this is. */ key: number; scenes: readonly SceneId[]; then: () => void; left?: () => void } | null>(null)
  const { still: wished } = options.read(), still = useStill(wished), quality = (readSave().quality ?? fittingQuality()) as Quality

  // The more lamps burn, the more of the band plays the title. A battle brings its own music.
  useSoundHouse()
  useEffect(tellGallery, [])
  useTheme(show ? 'scene' : 'front', show ? 0 : RACES.filter(({ id }) => lit(readSave().levels, id)).length / RACES.length)

  /** Who spoke last in a scene: only a new voice is announced. */
  const spoke = useRef<string | null>(null)

  /** Only what is written, and only what nobody has seen yet: every scene plays once by itself. */
  const fresh = (scenes: readonly SceneId[]) => options.read().scenes ? scenes.filter(id => SCENES.has(id) && !tale.read().scenes.includes(id)) : []
  const play = useCallback((scenes: readonly SceneId[], then: () => void = () => {}, left?: () => void) => { const list = scenes.filter(id => SCENES.has(id)); if (list.length) setShow({ key: ++showings, scenes: list, then, left }); else then() }, [])
  /** Battles that follow one another are one page, so the back button leads out of all of them at once. */
  const enter = useCallback((next: Start) => { setStart(next); (read(location.hash).at === 'battle' ? swap : go)({ at: 'battle' }) }, [go, swap])
  const begin = useCallback((plan: Plan) => enter({ first: plan, again: () => againOf(plan) }), [enter])
  const fight = useCallback((n: number) => {
    const task = taskOf(n), before: SceneId[] = task.kind === 'lesson' ? [] : task.kind === 'finale' ? ['prologue'] : ['prologue', `open-${task.race}`]
    // Behind a scene that follows a result there is only the battle that is over.
    play(fresh(before), () => begin(tried(n)), read(location.hash).at === 'battle' ? () => go({ at: 'map', task: n }) : undefined)
  }, [play, begin, go])
  const resume = useCallback((save: Save) => { const { plan } = save.shot; enter({ first: save, again: () => againOf(plan) }) }, [enter])
  const watch = useCallback((plan: Plan) => { setWatching({ session: new Session(plan) }); go({ at: 'watch' }) }, [go])
  const takeOver = useCallback((from: Session | Snapshot) => { const next = handOver(from, duties()); enter({ first: next(), again: next }) }, [enter])
  const desk = useMemo((): Desk => ({ locale, onLocale, hall, still, quality, go, back, swap, fight, begin, resume, play, watch, takeOver }), [locale, onLocale, hall, still, quality, go, back, swap, fight, begin, resume, play, watch, takeOver])

  // The address may ask for a battle, as the pages around the game always did. Whoever loads the page anew in the middle of a battle finds
  // that one where it was put away, and a battle that was left does not come back by itself.
  const first = useRef(true)
  useEffect(() => { if (route.at !== 'battle' && !first.current) setStart(null) }, [route.at])
  useEffect(() => {
    if (!first.current) return
    first.current = false
    if (asked === undefined || route.at === 'battle') return
    if (asked) { setStart(fromAddress(asked)); swap({ at: 'battle' }) } else swap({ at: 'free' })
  }, [asked, route.at, swap])
  const lost = route.at === 'battle' && !start
  useEffect(() => {
    if (!lost) return
    let gone = false
    void Promise.all([battleIn('auto'), battleIn('endless')]).then(all => {
      const there = all.filter(o => !!o).sort((a, b) => b.at - a.at), save = there.find(current)
      if (gone) return
      // One that comes from another version of the game stands on the page of the saves, with the reason why it cannot go on.
      if (save) setStart({ first: save, again: () => againOf(save.shot.plan) }); else if (asked) setStart(fromAddress(asked)); else swap({ at: there.length ? 'saves' : 'home' })
    })
    return () => { gone = true }
  }, [lost, asked, swap])

  // The back button of a phone ends a scene and leaves the page as it was. What comes after a scene only comes when it has been left by its own door.
  const showing = show?.key, after = useRef<(() => void) | null>(null), aside = useRef<(() => void) | undefined>(undefined)
  useEffect(() => { aside.current = show?.left })
  useEffect(() => {
    if (!showing) return
    history.pushState({ inside: true, scene: true }, '')
    const close = () => { const then = after.current ?? aside.current; after.current = null; setShow(null); then?.() }
    window.addEventListener('popstate', close)
    return () => window.removeEventListener('popstate', close)
  }, [showing])

  if (show) {
    const [id, ...rest] = show.scenes, scene = SCENES.get(id)!
    return <Theatre key={id} scene={scene} locale={locale} quality={quality} calm={still} onLine={line => { if (line) utter(line, line.who !== spoke.current, reading(line.say[locale])); spoke.current = line?.who ?? spoke.current }}
      onOpen={(_, run) => accompany(run)} onDone={() => { const { scenes } = tale.read(); if (!scenes.includes(id)) tale.write({ scenes: [...scenes, id] }); if (rest.length) setShow({ ...show, scenes: rest }); else if (!after.current) { after.current = show.then; history.back() } }} />
  }
  const home = { label: s('首页', 'Title page'), go: () => go({ at: 'home' }) }
  switch (route.at) {
    case 'battle': return start && <Fight key={idOf(start)} desk={desk} start={start} />
    case 'map': return <StarMap desk={desk} chapter={route.chapter} task={route.task} onTurn={next => swap({ at: 'map', ...next })} />
    case 'free': return <FreePage locale={locale} first={rulesOf(readSave().free)} back={home} note={<Displaced locale={locale} slot="auto" />} onStart={rules => { keepRules(rules); begin(planOfFree(rules, newSession(), duties())) }}
      onWatch={(rules, own) => { keepRules({ ...rules, band: readSave().free.band }); watch(planOfWatch(rules, newSession(), { doctrine: own === 'any' ? undefined : own })) }}
      onUnit={(id, rules) => { keepRules(rules); go({ at: 'archive', shelf: 'codex', id }) }} />
    case 'watch': return watching ? <WatchPage key={watching.session.id} desk={desk} watching={watching} onTakeOver={takeOver} onPlay={() => { const { free, session } = watching.session.plan; if (free) begin(planOfFree(free, session, duties())) }}
      onAgain={same => { const { plan } = watching.session, { doctrine } = plan.aide; setWatching({ session: new Session(same || !plan.free ? plan : planOfWatch({ ...plan.free, seed: undefined }, newSession(), { doctrine })) }) }} /> : <Gone to={() => swap({ at: 'free' })} />
    case 'endless': return <EndlessPage desk={desk} />
    case 'archive': return <Archive desk={desk} shelf={route.shelf} id={route.id} />
    case 'options': return <Options desk={desk} />
    case 'saves': return <Saves desk={desk} />
    case 'scene': return <Gone to={() => { swap({ at: 'archive', shelf: 'story' }); play([route.id]) }} />
    default: return <Home desk={desk} />
  }
}
/** An address that leads nowhere by itself. */
function Gone({ to }: { to: () => void }) { const go = useRef(to); useEffect(() => { go.current() }, []); return null }
const names = new WeakMap<Start, number>()
let count = 0, showings = 0
const idOf = (start: Start) => { let n = names.get(start); if (!n) names.set(start, n = ++count); return n }

/** A battle, and where it leads to. */
function Fight({ desk, start }: { desk: Desk; start: Start }) {
  const { locale, go, fight, begin, back } = desk, s = say(locale), plan = 'shot' in start.first ? start.first.shot.plan : start.first instanceof Session ? start.first.plan : start.first, { task: n } = plan, task = n ? taskOf(n) : null
  const chapter: Chapter = !task ? 'lessons' : task.kind === 'lesson' ? 'lessons' : task.kind === 'finale' ? 'gate' : task.race, map = () => go({ at: 'map', chapter })
  /** After the last lesson the map opens at the first battle. */
  const onward = () => { const next = suggested(progress().won); go(next === null ? { at: 'map', chapter } : { at: 'map', task: next }) }
  const practising = start.first instanceof Session
  /** The battle is over, so there is only one way out of what is shown after it. */
  const play = (scenes: readonly SceneId[], then: () => void) => desk.play(scenes, then, then)
  const away = () => { if (practising) back(); else if (task) map(); else if (plan.free) go({ at: 'free' }); else if (plan.endless) go({ at: 'endless' }); else back() }
  /** The next step after a victory, with the scenes it has earned. */
  const next = ({ lamp, finished, counted, shift }: Outcome) => {
    // With a stamp on the sheet somebody else is due.
    if (shift?.done) { const { rota } = records.read(), due = shiftsOf(roundNow(rota)).find(o => !rota[stampKey(o)]); return due && { label: s(`下一班：${VOICES[due.who].name.zh}`, `Next: ${VOICES[due.who].name.en}`), go: () => begin(planOfEndless(rulesOfShift(due), newSession(), duties())) } }
    if (!task || !n) return undefined
    const { scenes } = options.read(), seen = tale.read().scenes, race = task.race as RaceId, ended = task.kind === 'story' && task.index === CAMPAIGN, due = (counted && scenes ? [...ended ? [`end-${race}` as const] : [], ...lamp ? [`after-${lamp}` as const] : [], ...finished || n === TASK_COUNT ? ['finale' as const] : [], ...n === 5 ? ['prologue' as const] : []] : []).filter(id => SCENES.has(id) && !seen.includes(id))
    if (n === TASK_COUNT) return { label: due.length ? s('最后一幕', 'The last scene') : s('回到首页', 'Title page'), go: () => play(due, () => go({ at: 'home' })) }
    if (task.kind === 'finale') return counted ? { label: s('下一班', 'Next shift'), go: () => fight(n + 1) } : undefined
    if (task.kind === 'lesson') return n < 5 ? { label: s('下一课', 'Next lesson'), go: () => fight(n + 1) } : { label: due.length ? s('值夜开始', 'The night begins') : s('打开星图', 'To the star map'), go: () => play(due, onward) }
    if (task.kind === 'story' && !ended && !lamp) return { label: s('下一关', 'Next battle'), go: () => fight(n + 1) }
    return { label: due.length ? lamp ? s('点灯', 'Light the lamp') : s('看结尾', 'See how it ends') : s('回到星图', 'To the star map'), go: () => play(due, map), home: !due.length }
  }
  return <Round locale={locale} start={start} told back={task && !practising ? s('星图', 'Star map') : s('返回', 'Back')} next={next} onLeave={away} more={(outcome, session) => <><Fresh ids={outcome.honours} locale={locale} onAll={() => go({ at: 'archive', shelf: 'honours' })} /><AfterReport desk={desk} session={session} outcome={outcome} /></>} foot={(_, session) => <Rematch desk={desk} session={session} />} onSetup={plan.purpose === 'free' ? () => go({ at: 'free' }) : undefined}
    warning={<Displaced locale={locale} slot={autoOf(plan)} />} />
}
