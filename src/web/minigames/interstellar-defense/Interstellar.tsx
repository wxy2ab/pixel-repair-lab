// The battle screen: the field, everything along its edges, and the hands of the player. It works on a session (`session.ts`) that somebody
// else has set up, and says how it ended; what comes before and after a battle lies over the field and is brought along by whoever shows it.
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { playGameSound, whenAudible } from '../../challengeSound'
import { BuildMenu, StructSheet } from './base'
import { camps, hoards, TIPS, type Screen } from './coach'
import type { Duties } from './commander'
import { conclude, type Outcome as Verdict } from './conclude'
import { buildById, researchById, tacticById, UNITS } from './content'
import type { Raid } from './contest'
import type { Desk } from './desk'
import { Endless } from './endless'
import { STEP, type Fx, type Outcome, type Struct } from './engine'
import { Glyph, siteGlyph } from './glyphs'
import { Guide, type Page } from './guide'
import { regaliaOf } from './honours/laurels'
import { readLaurels } from './honours/shelf'
import { answers, Radar, radarOf, RadarSheet } from './intel'
import { KLASSES } from './klass'
import { LESSON_STEPS } from './lessons'
import { VIEWS, type View } from './lens'
import { H, W } from './maps'
import { MAP_SIZE, Minimap } from './minimap'
import { Aims, Choices, SpotMark, SpotSheet } from './mission'
import { Mission, type Spot } from './missions/kit'
import type { Hand, Order } from './orders'
import { BattleMenu } from './menu'
import { pictured } from './picture'
import { deedText, Dock, Flying, handedOver, Orders, PauseBar, Score, SiteSheet, Star, strengthOf, Views } from './panels'
import { settle, suggest, zoneOf } from './placement'
import { doctrineById } from './plan'
import { shiftOf } from './rota'
import { portraits, type Portraits } from './portraits'
import { fittingQuality } from './quality'
import { firstCrew, type Advice } from './radar'
import { readSave, writeSave } from './save'
import type { Quality } from './scene/stage'
import { BattleView } from './scene/view'
import { CHEST, type Session } from './session'
import { RING, siteById } from './sites'
import { placeAround, placeOn, Soundscape } from './sound'
import { autoOf, battleIn, keepBattle, options, type Slot } from './store'
import { tensionOf } from './music'
import { gateOf } from './shell/progress'
import { lampOf, play } from './signs'
import type { Line } from './story/types'
import { RadioBox, reading } from './talk'
import { FINALE, taskOf } from './tasks'
import { Recorder } from './tape'
import { folds, REFUSED } from './text'
import { hush as hushMusic, lean, sting, useAir, utter } from './tunes'
import { glued, NEUTRAL, type BuildDef, type Klass, type Side, type SiteKind } from './types'
import { RestPanel, WavePanel } from './wave'
import './interstellar.css'
import './wave.css'

type Look = NonNullable<Line['look']>
/** What a hint can point at that lies on a sheet. */
const INSIDE = /^(card:.*|auto|upgrade|crews|drills|special|research|send|hunt|fortify|answers)$/
type Pick = { kind: 'site'; index: number } | { kind: 'struct'; id: number } | { kind: 'radar' } | { kind: 'spot'; key: string } | null
interface Toast { id: number; text: string; tone: 'good' | 'bad' | 'plain' }
/** The secret of the own core in the top bar. */
const KNOCKS = 11
/** Farther than this from the base, a tap is no longer meant as a building site. */
const LEEWAY = 5
/** The enemy has changed its ways when another kind makes up this much of it. */
const TURN = .3
/** Seconds between the last blow and the word about it. */
const HUSH = 2.4

/** What lies over the field before a battle gets to work with. */
export interface Before { ready: boolean; sheet: Portraits | null; begin: () => void; /** Turns the picture to whatever is spoken of. */ look: (look: Look) => void; speak: (line: Line, first: boolean) => void }
export interface After { verdict: Verdict; session: Session; sheet: Portraits | null }
export interface ArenaProps {
  locale: Locale
  session: Session
  /** Of a battle that is taken up again: the words of its tape so far, and the hint it was left at. It rests until the player goes on. */
  resumed?: { seals: readonly string[]; tip: number; /** Where it has lain until now. */ slot?: Slot }
  /** Whether the card before the battle is gone. A rematch begins without it. */
  started: boolean
  onStart: () => void
  before?: (field: Before) => ReactNode
  after: (field: After) => ReactNode
  /** Called once, when the word about the battle is on the screen. */
  onOver?: (verdict: Verdict) => void
  onAgain: () => void
  /** Other settings, for a battle that has some. */
  onSetup?: () => void
  /** Away from here. The battle has been put away before. */
  onLeave?: () => void
  /** Whether battles can be kept in slots, that is, whether there is a page here that loads them again. */
  slots?: boolean
}
/** Whether the player has been told in this visit that battles cannot be stored. */
let adrift = false
/** One battle, from the first look at the field to the word about how it went. */
export function Arena({ locale, session, resumed, started, onStart, before, after, onOver, onAgain, onSetup, onLeave, slots = false }: ArenaProps) {
  const zh = locale === 'zh', side: Side = 0, { battle, aide, mission, plan } = session, watch = mission instanceof Endless ? mission : null
  const [mine, theirs] = battle.sides.map(own => own.race.id), steps = plan.task && LESSON_STEPS[plan.task] || TIPS
  const [recorder] = useState(() => new Recorder(session, resumed && { keys: [], seals: [...resumed.seals] }))
  const [duties, setDuties] = useState<Duties>(() => ({ ...aide.duties }))
  const [sheet, setSheet] = useState<Portraits | null>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const [ready, setReady] = useState(false), [broken, setBroken] = useState(false)
  const [quality, setQuality] = useState<Quality>(() => (readSave().quality ?? fittingQuality()) as Quality)
  const [speed, setSpeed] = useState(() => readSave().speed)
  const [paused, setPaused] = useState(!!resumed), [guide, setGuide] = useState<Page | null>(null)
  /** Whether the menu is open over the battle that rests, and the step this battle was taken up at. */
  const [rest, setRest] = useState(false), taken = useRef(battle.ticks)
  const [pick, setPick] = useState<Pick>(null), [menu, setMenu] = useState(false), [choice, setChoice] = useState<BuildDef | null>(null)
  const [aim, setAim] = useState<string | null>(null)
  /** The kind of enemies that is pointed out in the field. */
  const [marked, setMarked] = useState<Klass | null>(null)
  /** Which hint is on, or -1 when there are none. Lessons always have some. */
  const [tip, setTip] = useState(() => resumed ? Math.min(resumed.tip, steps.length - 1) : steps === TIPS && readSave().taught ? -1 : 0)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), floats = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null), small = useRef<HTMLCanvasElement>(null)
  const view = useRef<BattleView | null>(null)
  /** How far the bars reach in from the top and from the bottom. */
  const bars = useRef({ over: 66, under: 80 })
  /** Which end of the screen the present hint sits at. */
  const perch = useRef<{ hint?: object; low: boolean }>({ low: false })
  /** Where a tactic is being aimed, and where the next building would go. */
  const spot = useRef<[number, number] | null>(null), ghost = useRef<[number, number] | null>(null)
  const ear = useRef<Soundscape | null>(null)
  /** Turns what happened in the battle into words and sounds. */
  const heard = useRef<(events: readonly Fx[]) => void>(() => {})
  const linger = useRef(0), toastId = useRef(0), knocks = useRef(0), /** Whether a finger is taking a tactic from its button to the field. */ drawn = useRef(false)
  /** Things that are explained the first time only, when a place last cried for help, and what the radar last called the enemy's main force. */
  const memory = useRef({ once: new Set<string>(), alarm: new Map<number, number>(), chief: null as Klass | null, chiefAt: -99, told: 0, nudged: -45 })
  /** The place under the mouse, which shows its name. */
  const [hover, setHover] = useState(-1)

  const own = battle.sides[side], struct = pick?.kind === 'struct' ? battle.structById(pick.id) ?? null : null, spots = mission?.spots() ?? [], choices = mission && !watch ? mission.choices() : [], place = pick?.kind === 'spot' ? spots.find(o => o.key === pick.key) ?? null : null, site = pick?.kind === 'site' ? battle.contest.sites[pick.index] : null, intel = pick?.kind === 'radar'
  /** Whether this task has orders of its own at all. */
  const orders = !!mission && !watch && mission.choices !== Mission.prototype.choices
  // Whoever only wants to watch needs no hints; they are back once the player takes over.
  const watching = handedOver(duties), helped = duties.base || duties.sites || duties.tactics || duties.crews, lesson = tip >= 0 && !watching ? steps[tip] : undefined, sending = started && ready && !verdict
  // Nobody loses ground by looking around first: the battle begins with the first crystals the player spends, or as soon as the aide builds.
  const fresh = sending && !lesson && battle.ticks === 0 && !own.stats.spent && !duties.base
  const waiting = fresh || !!lesson && !duties.base && (typeof lesson.hold === 'function' ? lesson.hold(battle, side) : !!lesson.hold)
  const rich = sending && !lesson && !duties.base && hoards(battle, side)
  const screen: Screen = { menu, choice: choice?.role ?? null, struct, site, intel, helped }

  const say = useCallback((text: string, tone: Toast['tone'] = 'plain') => {
    const id = ++toastId.current
    text = glued(text)
    setToasts(list => [...list.filter(t => t.text !== text), { id, text, tone }].slice(-3))
    setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), 3600)
  }, [])

  useEffect(() => { let gone = false; void portraits([mine, theirs], !!mission).then(made => { if (!gone) setSheet(made) }); return () => { gone = true } }, [mine, theirs, mission])
  /** What came of it, for a picture that is opened anew after the last blow, and whether the word about it is out. */
  const outcome = useRef<Verdict | null>(null), done = useRef(false), leaving = useRef(false), told = useRef(onOver)
  useEffect(() => { leaving.current = false; return () => { leaving.current = true } }, [])
  useEffect(() => { told.current = onOver }, [onOver])

  // ---------------------------------------------------------------- putting it away
  /** How far the battle has come. Orders count as well, because they may also be given while it rests. */
  const stand = useCallback(() => battle.ticks + ':' + session.given.length, [session, battle])
  /** Where the battle stood when it was last put away by itself, and whether that worked: so nothing is written twice, and a battle that has only been looked at replaces no other. */
  const stowed = useRef({ at: stand(), kept: Promise.resolve(true) }), arrived = useRef(stowed.current.at), tipNow = useRef(tip)
  useEffect(() => { tipNow.current = tip }, [tip])
  const stow = useCallback((slot: Slot | null = autoOf(session.plan)): Promise<boolean> => {
    if (!slot || session.over || !battle.ticks) return Promise.resolve(false)
    const own = slot === autoOf(session.plan), at = stand()
    if (own && stowed.current.at === at) return stowed.current.kept
    const kept = keepBattle(slot, session, { seals: recorder.seals, tip: tipNow.current })
    // What could not be stored is tried again as soon as somebody asks.
    if (own) { const mine = stowed.current = { at, kept }; void kept.then(done => { if (!done && stowed.current === mine) mine.at = '' }) }
    return kept
  }, [session, battle, recorder, stand])

  const resume = () => { setRest(false); setPaused(false); home() }
  /** Away from here, but not before the battle has been put away. Whoever has been told that this does not work may go all the same. */
  const warned = useRef(false), leave = async () => {
    const slot = autoOf(session.plan), at = stand(), lies = async (place: Slot) => { const there = await battleIn(place); return there?.shot.id === session.id && there.shot.t >= battle.ticks }, safe = async () => {
      if (!slot || !battle.ticks || session.over) return true
      // It lies where it came from, or where it was put a moment ago, unless a battle in another window has taken the place.
      if (resumed?.slot && at === arrived.current && await lies(resumed.slot) || at === stowed.current.at && await stowed.current.kept && await lies(slot)) return true
      stowed.current.at = ''
      return stow()
    }
    if (warned.current || await safe()) { onLeave?.(); return true }
    warned.current = true; return false
  }

  // ---------------------------------------------------------------- what is spoken of
  const spotAt = useCallback((look: Look): { x: number; y: number } | null => {
    if (look === 'own' || look === 'foe') return battle.sides[look === 'own' ? 0 : 1].core
    if (look === 'front') { const [x, y] = battle.field.at(Math.max(.15, Math.min(.85, battle.front))); return { x, y } }
    return look === 'field' ? null : 'spot' in look ? mission?.spots().find(o => o.key === look.spot) ?? null : battle.contest.sites.find(o => o.def.id === look.site) ?? null
  }, [battle, mission])
  /** Before the battle the picture glides there on its own. */
  const glance = useCallback((look: Look) => {
    const v = view.current, at = spotAt(look), { cores: [home, away] } = battle.field
    if (!v) return
    if (!at) { v.look('chief'); return }
    // Whoever tells the story stands behind the own core and looks towards the enemy. What he means lies above his words.
    const yaw = Math.atan2(away[0] - home[0], home[1] - away[1]) + (look === 'foe' ? .35 : -.22), [wide, high] = v.size, span = 40 * Math.max(1, .8 * high / wide)
    v.glimpse({ x: at.x - Math.sin(yaw) * span * .2, y: at.y + Math.cos(yaw) * span * .2, high: 0, span, pitch: .46, yaw }, v.calm ? 0 : 2.8)
  }, [battle, spotAt])
  /** During the battle it only moves when somebody asks for it, and stays where orders can be given. */
  const visit = (look: Look) => { const v = view.current, at = spotAt(look); if (v && at && !v.pilot.flight) v.lookAt(at.x, at.y, Math.max(2, v.zoomed)) }
  const speak = useCallback((line: Line, first: boolean) => utter(line, first, reading(line.say[locale])), [locale])
  // The people whose battle it is have a theme of their own; the last watches belong to all of them.
  useAir(plan.task && plan.task >= FINALE ? 'finale' : mine, paused || rest || !!guide)

  // ---------------------------------------------------------------- game loop
  // The loop outlives renders, so it reads the current state through one box.
  const live = useRef({ moving: false, fresh: false, rich: false, speed, aim, choice, struct, site, marked, locale, nextTip: () => {}, finish: (_: Verdict | null) => {} })
  useEffect(() => {
    live.current = { moving: sending && !paused && !waiting && !guide, fresh: fresh && !paused && !guide, rich, speed, aim, choice, struct, site, marked, locale,
      nextTip: () => { if (sending && lesson?.done?.(battle, side, screen)) { goOn(); playGameSound('scan') } },
      finish: verdict => {
        if (!verdict) return
        // A watch at the gate that was handed over in good order is no defeat.
        const good = verdict.end.won || verdict.end.why === 'left' && !!verdict.held
        ear.current?.play(good ? 'victory' : 'defeat'); sting(good ? 'won' : 'lost')
        if (verdict.lamp) play(lampOf(verdict.lamp), { after: 2.4 }); else if (verdict.honours.length) play('earned', { after: 2.4 })
        setVerdict(verdict); told.current?.(verdict)
      } }
  })
  useEffect(() => {
    const node = canvas.current!, quiet = matchMedia('(prefers-reduced-motion: reduce)')
    let gone = false, stop = () => {}
    // It opens a moment later, so that a canvas which is taken away at once never gets two pictures.
    const opening = setTimeout(() => {
      // What marches along in the finale are pictures of old orders. What the player wears is only there to be looked at.
      const dress = { regalia: regaliaOf(readLaurels(), battle.sides[side].race.id), projected: !!session.plan.task && taskOf(session.plan.task).kind === 'finale' }
      BattleView.open(node, battle, side, quality, quiet.matches || options.read().still, undefined, dress, () => gone).then(made => { if (gone) made.dispose(); else stop = run(made) }, error => { if (gone) return; console.error(error); setBroken(true) })
    })
    function run(made: BattleView) {
      view.current = made; gateOf(made)
      setReady(true)
      const sound = ear.current = new Soundscape(battle, side, (x, y) => {
        const { course } = made
        if (course.deep) return placeAround(x - course.x, y - course.y, course.yaw)
        const [sx, sy] = made.project(x, y); return placeOn(sx, sy, node.clientWidth || 1, node.clientHeight || 1)
      })
      sound.attend(session); sound.stun = () => hushMusic('blast')
      const calm = () => { made.calm = made.pilot.calm = quiet.matches || options.read().still }
      calm(); quiet.addEventListener('change', calm)
      let sizes = ''
      const resize = () => {
        const box = root.current
        // One last word about sizes may still come after the page has gone.
        if (!box) return
        const size = (name: string, edge: 'offsetWidth' | 'offsetHeight') => box.querySelector<HTMLElement>(name)?.[edge] ?? 0
        // On a phone held sideways the stylesheet moves the dock to the left edge, and the field gets the height.
        const flank = getComputedStyle(box.querySelector('.df-dock')!).getPropertyValue('--df-flank').trim() === '1'
        // Upright a sheet begins below the hint, so whoever is told what to press there can still read it.
        const hint = size('.df-coach', 'offsetHeight'); box.style.setProperty('--df-hint', (hint && hint + 6) + 'px')
        const over = size('.df-top', 'offsetHeight'), under = flank ? 0 : size('.df-dock', 'offsetHeight'), flat = size('.df-dock', 'offsetWidth') + 4
        // The word about the next wave is as tall as the field. Where there is room for both, the field moves aside and no core lies behind it.
        const left = flank ? flat : node.clientWidth > 1160 ? Math.max(4, size('.df-wave[data-open]', 'offsetWidth') + 12) : 4, now = [node.clientWidth, node.clientHeight, over, under, left].join()
        if (now === sizes) return
        sizes = now
        bars.current = { over, under }
        // Where the orders of a task stand in a row of their own all the time, the field ends above them.
        const row = orders && node.clientWidth > 1000 && node.clientHeight > 620 ? 58 : 0
        made.resize(node.clientWidth, node.clientHeight, { top: over + 6, right: 4, bottom: under + 4 + row, left })
        box.dataset.tall = String(made.tall)
        for (const [name, value] of [['over', over], ['under', under], ['left', Math.max(8, left)]] as const) box.style.setProperty('--df-' + name, value + 'px')
      }
      const observer = new ResizeObserver(resize)
      observer.observe(node)
      for (const bar of root.current!.querySelectorAll('.df-top, .df-dock, .df-side')) observer.observe(bar)
      resize()

      const float = (x: number, y: number, text: string) => {
        const box = floats.current
        if (!box || box.childElementCount > 14 || made.pilot.flight || !made.metreAt(x, y, 3)) return
        const [sx, sy] = made.project(x, y, 3), label = document.createElement('span')
        label.textContent = text; label.style.left = sx + 'px'; label.style.top = sy + 'px'
        label.addEventListener('animationend', () => label.remove())
        box.append(label)
      }
      const { once, alarm } = memory.current, first = (key: string) => !once.has(key) && !!once.add(key)
      const notice = (events: readonly Fx[], from = 0, till = 0) => {
        const { locale } = live.current, zh = locale === 'zh'
        sound.hear(events, live.current.speed, from, till)
        for (const e of events) {
          const mine = e.side === side, place = () => battle.contest.sites[e.n].def.name[locale]
          if (e.k === 'gold') { if (mine) float(e.x, e.y, '+' + Math.round(e.a)) }
          else if (e.k === 'cast') { if (!mine) say((zh ? '敌方施放' : 'The enemy casts ') + tacticById.get(e.id)!.name[locale], 'bad') }
          else if (e.k === 'learn') {
            const project = researchById.get(e.id)!
            if (mine) say(project.drill ? project.name[locale] + (zh ? (/\w$/.test(project.name.zh) ? ' ' : '') + '练成了，场上的兵也都会了' : ' is drilled, and the troops in the field know it too') : project.name[locale] + (zh ? '研发完成，永久有效' : ' is finished and permanent'), 'good')
          } else if (e.k === 'sweep') { if (mine) report() }
          else if (e.k === 'retool') { const camp = buildById.get(e.id)!; if (!mine && battle.sides[side].sees.has('forecast')) say((zh ? '敌军换编：' : 'The enemy changes to ') + camp.crews![e.b].name[locale] + (zh ? '来了' : ''), 'bad') }
          else if (e.k === 'hatch') { if (mine && first('hatch')) say(zh ? '不灭：虫卵攒满，又冲出一波' : 'Undying: the clutch was full, another wave hatches', 'good') }
          else if (e.k === 'capture') {
            const def = siteById.get(e.id as SiteKind)!
            if (mine) say((zh ? '占下' : 'Taken: ') + def.name[locale] + (zh ? '：' : '. ') + def.gives[battle.contest.sites[e.n].level - 1][locale], 'good')
            else say(e.a === side ? place() + (zh ? '被夺走了' : ' was lost') : (zh ? '敌方占下' : 'The enemy took ') + place(), e.a === side ? 'bad' : 'plain')
          } else if (e.k === 'beaten') { if (mine) say((zh ? '派去' : 'The troops sent to ') + place() + (zh ? '的部队打光了' : ' are gone'), 'bad') }
          else if (e.k === 'sally') {
            if (mine && battle.time > (alarm.get(e.n) ?? -99) + 20) { alarm.set(e.n, battle.time); say(place() + (zh ? '遭到争夺，驻军冲出来了' : ' is under attack, the garrison comes out'), 'bad') }
          } else if (e.k === 'march') { if (mine) say(zh ? `${Math.round(e.a)} 兵力出发，去${place()}` : `${Math.round(e.a)} strength on the way to ${place()}`) }
          else if (e.k === 'gift') {
            if (mine && first('gift' + e.id)) say(place() + (zh ? '：' : ': ') + ({ pulsar: zh ? '全军加速射击' : 'the whole army fires faster', nano: zh ? '全军回血' : 'the whole army is healed', skygun: zh ? '轰向敌军最密的地方' : 'fires at the thickest crowd' }[e.id] ?? (zh ? '援军加入前线' : 'help joins the front')), 'good')
          } else if (e.k === 'omen') {
            const { def } = battle.sky
            // Whatever lasts for a while is called out every time, the rest is explained once.
            if (def && e.id === def.id) { if (def.call) say(def.call[locale]); else if (first('omen')) say(def.name[locale] + (zh ? '：' : ': ') + def.tip[locale]) }
          } else if (e.k === 'crate') {
            const what = { gold: zh ? `晶矿 +${e.a}` : `+${e.a} crystals`, troops: zh ? `${e.a} 名佣兵加入` : `${e.a} mercenaries join`, pulse: zh ? '全军加速射击' : 'the whole army fires faster' }[e.id]
            say((mine ? zh ? '补给舱归我们了：' : 'The capsule is ours: ' : zh ? '敌方抢到补给舱：' : 'The enemy took a capsule: ') + what, mine ? 'good' : 'bad')
          } else if (e.k === 'raze') {
            const def = buildById.get(e.id), blind = def?.role === 'radar'
            if (def && mine) say(def.name[locale] + (zh ? blind ? '被摧毁了，敌军的弱点又藏起来了' : '被摧毁了' : blind ? ' was destroyed, and the enemy’s weak points are hidden again' : ' was destroyed'), 'bad')
            else if (blind) say(zh ? '敌方雷达被毁，他们看不清我们的弱点了' : 'The enemy radar is gone: it no longer sees our weak points', 'good')
          }
        }
      }
      /** A sweep of the own radar is done: the first one is announced, later ones only when the enemy has changed its ways. */
      const report = () => {
        const { report: seen } = battle.sides[side], top = seen?.seen[0], m = memory.current, zh = live.current.locale === 'zh'
        if (!seen || !top || seen.power < 40) return
        const { name } = KLASSES[top.klass], n = answers(battle, side).length
        if (first('sweep')) say(zh ? `雷达报告：敌军主力是${name.zh}${n ? `，有 ${n} 条对策` : ''}` : `Radar: mostly ${name.en}${n ? `, ${n} answer${n > 1 ? 's' : ''} ready` : ''}`, 'good')
        else if (top.klass !== m.chief && top.share > TURN && battle.time > m.chiefAt + 30) say(zh ? `雷达：敌军换了主力，现在是${name.zh}` : `Radar: the enemy now leans on ${name.en}`, 'bad')
        else return
        m.chief = top.klass; m.chiefAt = battle.time
      }
      heard.current = notice
      const map = new Minimap(battle, side)
      // The ways across the field take a moment each. They are worked out one by one while the opening card is up.
      const { field } = battle, chores = [0, 1].flatMap(who => field.lanes.map((_, k) => () => field.lane(who, k)))
      const chore = setInterval(() => { const next = chores.shift(); if (next) next(); else clearInterval(chore) }, 24)
      let raf = 0, last = performance.now(), acc = 0, drawn = 0, seen = -1, over = done.current ? -1 : 0, wrote = battle.time, wanted: ReadonlySet<number> | null = null, wantedFor: Klass | null = null
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        // Without a graphics card a picture can take half a second; the battle should not crawl along with it.
        const real = Math.max(0, (now - last) / 1000), dt = Math.min(.4, real) * made.tempo, at = live.current, m = memory.current
        last = now
        if (over < 0 && pictured()) return
        const moving = at.moving && battle.winner === null
        if (moving) {
          acc += dt * at.speed
          let steps = 0
          for (; acc >= STEP && battle.winner === null; steps++) {
            if (steps > 5) { acc = 0; break }
            session.step(); recorder.step(); notice(battle.fx, ...session.span); made.stepped(); acc -= STEP
          }
          if (steps) made.settle()
          if (battle.time > battle.sky.storm && m.told < 1) { m.told = 1; sound.play('storm'); say(at.locale === 'zh' ? '恒星风暴逼近：建筑越来越脆' : 'The star storm closes in: buildings grow brittle') }
          if (battle.time > battle.sky.burning && m.told < 2) { m.told = 2; say(at.locale === 'zh' ? '核心被风暴灼烧，战线靠后的一方烧得更快' : 'Both cores burn, faster for whoever was pushed back', 'bad') }
        }
        // What the own race does all by itself is told once there is an army to see it on.
        if (moving && battle.sides[side].count > 40 && first('gift')) { const { gift } = battle.sides[side].race; say(gift.name[at.locale] + (at.locale === 'zh' ? '：' : ': ') + gift.tip[at.locale], 'good') }
        if (moving && at.rich && battle.time > m.nudged + 45) {
          m.nudged = battle.time
          const n = Math.floor(battle.sides[side].gold / 10) * 10
          say(at.locale === 'zh' ? `攒了 ${n} 晶矿没用。造兵营、升级都行，忙不过来就交给副官` : `${n} crystals lie idle. Build or upgrade, or let your aide do it`)
        }
        at.nextTip()
        // Whatever a battle brings is written down in the moment it is decided, not when somebody has read about it.
        if (battle.winner !== null && !over) { over = now; outcome.current ??= conclude(session, recorder); gateOf(made); made.land() }
        if (moving && battle.time > wrote + 30) {
          wrote = battle.time
          // Said once in a visit, while there is still time to do something about it.
          void stow().then(kept => { if (!kept && !adrift && autoOf(session.plan) && !session.over) { adrift = true; say(at.locale === 'zh' ? '这台设备没能存下这一局，关掉页面就没了' : 'This device could not store the battle: it is lost when the page is closed', 'bad') } })
        }
        if (at.marked !== wantedFor) { wantedFor = at.marked; wanted = at.marked && new Set(UNITS.flatMap((unit, k) => unit.klass === at.marked ? [k] : [])) }
        const chosen = at.struct ? { x: at.struct.x, y: at.struct.y, r: at.struct.r + 1.2 } : at.site ? { x: at.site.x, y: at.site.y, r: RING + .7 } : null, range = at.struct?.def?.gun?.range ?? 999
        made.hint = {
          zone: !!at.choice, ghost: at.choice && ghost.current ? { def: at.choice, x: ghost.current[0], y: ghost.current[1], ok: battle.sides[side].gold >= battle.buildPrice(side, at.choice) } : null, marked: wanted,
          aim: at.aim && spot.current ? { x: spot.current[0], y: spot.current[1], r: tacticById.get(at.aim)!.area! } : null, chosen, reach: chosen && range < 100 ? { x: chosen.x, y: chosen.y, r: range } : null,
        }
        linger.current = Math.max(0, linger.current - dt)
        sound.tick(dt, moving)
        made.frame(moving ? dt * at.speed : over ? dt * .5 : linger.current || at.fresh ? dt : 0, real, moving ? Math.min(1, acc / STEP) : 1)
        if (seen !== made.revision) {
          seen = made.revision
          root.current?.style.setProperty('--metre', made.metre + 'px')
          setZoomed(made.zoomed > 1.01); pin.current()
        }
        if (now - drawn > 120) { drawn = now; refresh(); if (mission) made.show(mission.spots()); if (small.current) map.draw(small.current, made); if (!over) lean(moving ? tensionOf(battle, side, sound.din) : 0) }
        if (over > 0 && now - over > HUSH * 1000) { over = -1; done.current = true; at.finish(outcome.current) }
      }
      raf = requestAnimationFrame(frame)
      // Checks look at the battle through its element, and get on with it faster than anybody could watch.
      Object.assign(root.current!, { session, battle, view: made, skip: (seconds: number) => {
        for (const until = battle.time + seconds; battle.time < until && battle.winner === null;) { session.step(); recorder.step(); notice(battle.fx); made.stepped() }
        made.settle()
      } })
      const wheel = (event: WheelEvent) => { event.preventDefault(); made.zoomBy(Math.exp(-event.deltaY * (event.deltaMode === 1 ? .05 : .0016)), event.offsetX, event.offsetY) }, menuless = (event: Event) => event.preventDefault()
      node.addEventListener('wheel', wheel, { passive: false }); node.addEventListener('contextmenu', menuless)
      const away = () => { if (document.hidden) { sound.dispose(); setPaused(true); void stow() } }, gone = () => { void stow() }
      // While a page is being closed there is hardly any time left to write; before it is there is.
      document.addEventListener('visibilitychange', away); window.addEventListener('beforeunload', gone); window.addEventListener('pagehide', gone)
      return () => {
        cancelAnimationFrame(raf); clearInterval(chore); observer.disconnect(); node.removeEventListener('wheel', wheel); node.removeEventListener('contextmenu', menuless)
        document.removeEventListener('visibilitychange', away); window.removeEventListener('beforeunload', gone); window.removeEventListener('pagehide', gone); quiet.removeEventListener('change', calm)
        // Whoever leaves in the short while before the word about it has still won.
        if (over > 0 && outcome.current && leaving.current) told.current?.(outcome.current)
        void stow()
        sound.dispose(); ear.current = null
        made.dispose(); view.current = null
      }
    }
    return () => { gone = true; clearTimeout(opening); stop() }
  }, [session, battle, recorder, side, say, quality, stow])
  // Whatever lies over the picture follows it, also right after a new mark has appeared.
  const pin = useRef(() => {})
  useEffect(() => {
    pin.current = () => {
      const made = view.current
      if (!made || made.pilot.flight) return
      const { deep } = made.course
      for (const item of marks.current?.children as HTMLCollectionOf<HTMLElement> ?? []) {
        const at = Number(item.dataset.x), to = Number(item.dataset.y), metre = made.metreAt(at, to), [x, y] = made.project(at, to), { style } = item
        // In a picture with depth, what is far away would only cover what is near.
        const gone = deep && metre < 7.5
        style.visibility = gone ? 'hidden' : ''
        if (gone) continue
        style.zIndex = deep ? String(Math.round(metre * 10)) : ''
        if (deep) style.setProperty('--metre', metre.toFixed(1) + 'px'); else style.removeProperty('--metre')
        style.transform = `translate(${x.toFixed(1)}px, ${(y + Number(item.dataset.low) * metre * (deep ? .3 : 1) + (deep ? 0 : Number(item.dataset.nudge ?? 0))).toFixed(1)}px) translate(-50%, -50%)`
      }
    }
    pin.current()
  })

  // ---------------------------------------------------------------- orders
  /** Reports a refused order, or shows an accepted one even while the armies stand still. */
  function order(what: Order | Outcome, by: Hand = 'player'): boolean {
    const outcome = what && typeof what === 'object' ? session.give(what, by) : what
    if (outcome) { say(REFUSED[outcome][locale]); playGameSound('blocked'); refresh(); return false }
    // During a pause the picture moves on until the show is over.
    const show = battle.fx.some(({ k }) => k === 'upgrade' || k === 'siteup') ? 2.6 : 1.3
    // The words and sounds the loop would have given it; the picture takes the events away.
    heard.current(battle.fx); view.current?.stepped(); view.current?.settle(); linger.current = show
    refresh()
    return true
  }
  const home = () => root.current?.focus({ preventScroll: true })
  // A button that vanishes or is switched off takes the keyboard with it, so the battle takes it back.
  const held = useRef<HTMLButtonElement | null>(null), gone = (node: HTMLButtonElement) => !node.isConnected || node.disabled
  useLayoutEffect(() => { const last = held.current, { activeElement: now, body } = document; if (last && gone(last) && (now === body || now === last)) home() })
  const left = (event: FocusEvent<HTMLElement>) => { if (!gone(event.target as HTMLButtonElement)) held.current = null }
  const close = () => { setPick(null); setMenu(false); setChoice(null); setMarked(null); ghost.current = null }
  const select = (next: Pick) => { close(); setAim(null); setPick(next); playGameSound('action') }
  const toggleMenu = () => { const open = !menu; close(); setAim(null); setMenu(open); playGameSound('action') }
  function choose(def: BuildDef | null) { if (def) look('chief'); setChoice(def); ghost.current = def && suggest(battle, side, def); if (def) playGameSound('action') }
  function raise(x?: number, y?: number) {
    if (choice && order({ k: 'build', id: choice.id, x, y, crew: firstCrew(battle, side, choice) })) ghost.current = suggest(battle, side, choice)
  }
  // ---- radar
  const toggleRadar = () => { if (battle.lacks('radar')) return; if (intel) { close(); home() } else select({ kind: 'radar' }) }
  /** Straight to the card of the radar in the build menu. */
  function wantRadar() { close(); setAim(null); setMenu(true); choose(radarOf(battle, side)) }
  /** Does what the radar advises. Several changes of squads make one sound. */
  function follow(list: readonly Advice[]) {
    let done = false
    for (const { k, def, struct: id, crew } of list) {
      if (order(k === 'crew' && battle.structById(id) ? { k: 'retool', s: id, crew } : { k: 'build', id: def.id, crew }, 'advice')) done = true; else break
    }
    if (done) playGameSound('activate')
  }
  /** Right away at the thickest crowd, or at a spot of one's own when `careful`. */
  function tactic(id: string, careful = false) {
    const state = own.tactics.find(o => o.def.id === id)
    if (!state) return
    if (state.charge < 1 || !careful || !state.def.area) { if (order({ k: 'cast', id })) linger.current = 1.4; return }
    close()
    const crowd = battle.crowd.densest(side, own.core.x, own.core.y, 999)
    spot.current = crowd ? [crowd[0], crowd[1]] : battle.field.at(battle.front)
    setAim(aim === id ? null : id)
  }
  function strike() {
    if (!aim || !spot.current) return
    if (order({ k: 'cast', id: aim, x: spot.current[0], y: spot.current[1] })) { linger.current = 1.4; setAim(null) }
  }
  /** A finger that slides from a tactic onto the field picks the spot itself. Other fingers do not interfere, and back on the button nothing happens. */
  function drawTactic(id: string, event: PointerEvent<HTMLElement>) {
    const state = own.tactics.find(o => o.def.id === id), node = canvas.current
    if (!state?.def.area || state.charge < 1 || !node || !sending || drawn.current) return
    const from = [event.clientX, event.clientY]
    let drawing = false
    const at = (e: globalThis.PointerEvent) => { const box = node.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top] as const }
    const onField = (e: globalThis.PointerEvent) => !document.elementFromPoint(e.clientX, e.clientY)?.closest('.df-dock, .df-top')
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== event.pointerId || !drawing && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 16) return
      if (!drawing) { drawing = drawn.current = true; close(); setAim(id) }
      spot.current = view.current?.unproject(...at(e)) ?? null
    }
    const end = (e: globalThis.PointerEvent) => {
      if (e.pointerId !== event.pointerId) return
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end)
      if (!drawing) return
      drawn.current = false; setAim(null)
      // The button would take the end of the drag for a press.
      const swallow = (click: Event) => { click.preventDefault(); click.stopPropagation() }
      window.addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', swallow, true))
      if (e.type === 'pointerup' && onField(e) && spot.current && order({ k: 'cast', id, x: spot.current[0], y: spot.current[1] })) linger.current = 1.4
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end)
  }
  /** Something only this task knows. */
  function act({ act, a, b }: { act: string; a?: number; b?: number }) { if (order({ k: 'mission', act, ...a !== undefined && { a }, ...b !== undefined && { b } }) && !watch) playGameSound('activate') }
  const minded = useRef(false)
  function hand(which: keyof Duties | 'all') {
    const next = which === 'all' ? { base: !watching, sites: !watching, tactics: !watching, crews: !watching } : { ...duties, [which]: !duties[which] }
    session.give({ k: 'duty', duties: next }); setDuties(next); if (steps === TIPS) writeSave({ duties: next }); playGameSound(which === 'all' && !watching ? 'horn' : 'activate')
    if (lesson && !lesson.done && steps === TIPS) endTips()
    // The aide fights the battle. What only this task asks for is not on its list.
    if (mission && !watching && Object.values(next).some(Boolean) && !minded.current && (mission.choices !== Mission.prototype.choices || mission.spots().some(o => o.act))) { minded.current = true; say(zh ? '副官管基地和部队，任务里的命令还得你来下' : 'The aide runs the base and the troops. What the task asks for is still up to you') }
  }
  function endTips() { setTip(-1); writeSave({ taught: true }) }
  function goOn() {
    const next = steps[tip + 1]
    if (!next) { endTips(); return }
    // An open sheet has done its job. What the next hint is about lies behind it, unless it goes on in there.
    const then = next.mark(battle, side, screen) ?? ''
    if (!INSIDE.test(then)) close(); else if (then.startsWith('card:')) choose(null)
    setTip(tip + 1)
  }
  function knock() {
    if (!sending || ++knocks.current % KNOCKS) return
    order({ k: 'chest' }); linger.current = 2
    say(zh ? `藏宝打开了：晶矿 +${CHEST}` : `A hidden chest: +${CHEST} crystals`, 'good')
  }
  /** A new picture of the same battle; everything on the field stays as it is. */
  function draw(next: Quality) { if (next === quality) return; setReady(false); setQuality(next); writeSave({ quality: next }) }
  // ---- views
  const watched: View = view.current?.pilot.view ?? 'chief', flight = view.current?.pilot.flight ?? null
  function look(next: View) { const v = view.current; if (!v || !v.pilot.flight && next === watched && next !== 'follow') return; v.look(next); if (next !== 'chief') setChoice(null); refresh(); playGameSound('scan') }
  function fly() { const v = view.current; if (!v || v.pilot.flight || !sending) return; close(); setAim(null); v.survey(); ear.current?.play('takeoff'); home(); refresh() }
  function land() { const v = view.current; if (!v?.pilot.flight) return; v.land(); ear.current?.play('touchdown'); home(); refresh() }
  /** Arrow keys that are down while the drone is up. */
  const down4 = useRef(new Set<string>())
  function steer(event: KeyboardEvent) {
    const key = event.key.toLowerCase(), { current: held } = down4
    if (event.type === 'keyup') held.delete(key); else held.add(key)
    const on = (name: string) => Number(held.has('arrow' + name))
    view.current?.pilot.steer(on('right') - on('left'), on('up') - on('down'))
  }
  const cycleSpeed = () => { const next = speed >= 3 ? 1 : speed + 1; setSpeed(next); writeSave({ speed: next }) }
  /** On a phone a battle opens with the own base in the picture. Lamps one has to watch to do the task get into it as well, above the small map. */
  function gather() {
    const box = root.current, node = canvas.current, v = view.current
    if (!mission || resumed || !box || !node || !v || !v.tall && node.clientHeight > 460) return
    // What stands far behind the core, like the seals of the old gate, is nothing to be watched.
    const { x, y } = own.core, foe = battle.sides[1 - side].core, far = Math.hypot(foe.x - x, foe.y - y), lamps = mission.spots().filter(o => o.kind === 'lamp' && Math.hypot(o.x - x, o.y - y) < 80 && ((o.x - x) * (foe.x - x) + (o.y - y) * (foe.y - y)) / far > -8), map = v.tall && box.querySelector('.df-wide')?.getBoundingClientRect(), floor = node.getBoundingClientRect().bottom - bars.current.under
    if (lamps.length) v.embrace([...[[-7, 0], [7, 0], [0, -7], [0, 7]].map(([a, b]) => ({ x: x + a, y: y + b })), ...lamps.map(o => ({ x: o.x, y: o.y, low: map ? Math.max(0, floor - map.top) : 0 }))], (box.querySelector<HTMLElement>('.df-aims')?.offsetHeight ?? 0) + 12)
  }
  function begin() {
    if (!resumed) setPaused(false)
    onStart(); home(); whenAudible(() => ear.current?.play('start')); view.current?.pilot.arrive()
    // The orders sit at the bottom of the field, so all of it has to be in sight.
    if (root.current!.getBoundingClientRect().bottom > innerHeight) root.current!.scrollIntoView({ block: 'end', behavior: 'smooth' })
    const doctrine = plan.purpose === 'free' && !resumed && tip < 0 && doctrineById(plan.leads[0]?.doctrine)
    if (doctrine) say((zh ? '对手打法：' : 'The enemy plays ') + doctrine.name[locale] + (zh ? '。' : '. ') + doctrine.tip[locale])
  }
  // A rematch starts without the card.
  const beginNow = useRef(begin), begun = useRef(false)
  useEffect(() => { beginNow.current = begin })
  useEffect(() => { if (started && ready && !begun.current) { begun.current = true; beginNow.current() } }, [started, ready])
  // As soon as everything has its place on the screen, while the picture still glides there.
  useEffect(() => { if (!sending) return; const timer = setTimeout(gather, 150); return () => clearTimeout(timer) }, [sending]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- canvas input
  const pointers = useRef(new Map<number, { x: number; y: number }>()), drag = useRef({ moved: false, pinch: 0, zoom: 1, turning: false, angle: 0, mid: [0, 0] })
  const ground = (event: PointerEvent) => view.current!.unproject(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
  /** Where the task is about one of the own buildings, its sheet is the one with something to press. */
  function opens({ key, struct }: Spot): Pick { const s = struct === undefined ? undefined : battle.structById(struct); return s?.def && s.side === side ? { kind: 'struct', id: s.id } : { kind: 'spot', key } }
  function under(x: number, y: number): Pick {
    let hit: Struct | null = null, near = 1.1
    for (const s of battle.structs) if (s.def || s.kind === 'core') { const d = battle.gap(s, x, y); if (d < near) { near = d; hit = s } }
    if (hit) return { kind: 'struct', id: hit.id }
    const place = battle.contest.sites.find(o => Math.hypot(o.x - x, o.y - y) < RING + 1)
    if (place) return { kind: 'site', index: place.index }
    const about = spots.find(o => Math.hypot(o.x - x, o.y - y) < o.r + .6)
    if (about) return opens(about)
    // Tall roofs are easy to hit a little above their feet.
    const [bx, by] = view.current!.behind(x, y, 3)
    for (const s of battle.structs) if ((s.def || s.kind === 'core') && battle.gap(s, bx, by) < .4) hit = s
    return hit && { kind: 'struct', id: hit.id }
  }
  function tap(event: PointerEvent) {
    const [x, y] = ground(event)
    if (aim) { spot.current = [x, y]; strike(); return }
    // Nothing can be put up on top of a building, so a tap on one means that one, even with the next building in hand.
    const next = under(x, y)
    if (choice && !next) {
      if (Math.hypot(x - own.core.x, y - own.core.y) < zoneOf(battle, side) + LEEWAY) raise(x, y); else order('far')
      return
    }
    if (next) select(next); else if (pick || menu) close()
  }
  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!view.current || drawn.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY })
    if (pointers.current.size === 1) { drag.current.moved = false; drag.current.turning = event.button === 2 || event.shiftKey }
    else { const [a, b] = [...pointers.current.values()]; drag.current = { moved: true, pinch: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.current.zoomed, turning: false, angle: Math.atan2(b.y - a.y, b.x - a.x), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] } }
    if (aim) spot.current = ground(event)
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!view.current) return
    const { offsetX: x, offsetY: y } = event.nativeEvent, at = pointers.current.get(event.pointerId), d = drag.current
    if (aim && (at || event.pointerType === 'mouse') && pointers.current.size < 2) { spot.current = ground(event); if (at) d.moved = false; return }
    if (!at) {
      if (event.pointerType !== 'mouse' || !sending || view.current.pilot.flight) return
      const [gx, gy] = ground(event), thing = under(gx, gy), near = !thing && choice && Math.hypot(gx - own.core.x, gy - own.core.y) < zoneOf(battle, side) + LEEWAY
      if (near) ghost.current = settle(battle, side, choice.r, gx, gy); else if (thing?.kind === 'struct') ghost.current = null
      event.currentTarget.style.cursor = near || thing ? 'pointer' : ''
      setHover(thing?.kind === 'site' ? thing.index : -1)
      return
    }
    if (pointers.current.size > 1 && d.pinch) {
      at.x = x; at.y = y
      const [a, b] = [...pointers.current.values()], wide = Math.hypot(a.x - b.x, a.y - b.y), mid = [(a.x + b.x) / 2, (a.y + b.y) / 2]
      if (view.current.pilot.deep) {
        // Two fingers spread, twist and push, all at once.
        const angle = Math.atan2(b.y - a.y, b.x - a.x), turn = angle - d.angle
        view.current.zoomBy(wide / d.pinch); view.current.swing(-(turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2), (mid[1] - d.mid[1]) / event.currentTarget.clientHeight * 1.6)
        d.pinch = wide; d.angle = angle
      } else { view.current.pan(mid[0] - d.mid[0], mid[1] - d.mid[1]); view.current.zoomTo(d.zoom * wide / d.pinch, mid[0], mid[1]) }
      d.mid = mid
      return
    }
    if (!d.moved && Math.hypot(x - at.x, y - at.y) < (event.pointerType === 'mouse' ? 5 : 10)) return
    d.moved = true
    if (d.turning && view.current.pilot.deep) { const share = event.currentTarget.clientHeight; view.current.swing((x - at.x) / share * 2.6, (y - at.y) / share * 1.6) } else view.current.pan(x - at.x, y - at.y)
    at.x = x; at.y = y
  }
  function up(event: PointerEvent<HTMLCanvasElement>) {
    const had = pointers.current.delete(event.pointerId)
    if (!pointers.current.size) view.current?.pilot.release()
    if (had && !drag.current.moved && !drag.current.turning && !pointers.current.size && sending && !flight) tap(event)
    if (pointers.current.size < 2) drag.current.pinch = 0
  }
  /** After a mouse or a finger the keyboard belongs to the battle again, so space pauses instead of pressing the same button twice. */
  function released(event: MouseEvent) { if (event.detail && (event.target as HTMLElement).closest('.df-orders button, .df-dock button, .df-intel')) home() }
  function keys(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || !sending) return
    const target = event.target as HTMLElement, key = event.key.toLowerCase(), press = target.tagName === 'BUTTON' || target.tagName === 'A'
    const arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key], digit = /^Digit([1-9])$/.exec(event.code)?.[1], v = view.current!
    let used = true
    if (flight) {
      // On the flight the keys belong to the drone; the battle can still be paused and sped up.
      if (arrow) steer(event)
      else if (key === 'escape' || key === 'o') { if (!event.repeat) land() }
      else if (key === '+' || key === '=') v.pilot.hurry(1.25)
      else if (key === '-') v.pilot.hurry(.8)
      else if (key === ' ' && !press) setPaused(p => !p)
      else if (key === 'f' && !event.repeat) cycleSpeed()
      else used = false
      if (used) event.preventDefault()
      return
    }
    if (key === 'escape') { if (aim) setAim(null); else if (choice) choose(null); else if (pick || menu) { close(); home() } else if (sending) { setPaused(true); setRest(true) } }
    else if (key === ' ' && !press) setPaused(p => !p)
    else if (key === 'enter' && aim) strike()
    else if (key === 'enter' && choice && !press && ghost.current) raise(...ghost.current)
    else if (arrow && (aim && spot.current || choice && ghost.current)) {
      // Arrows follow the picture, whichever way the field is turned.
      const at = aim ? spot.current! : ghost.current!, [sx, sy] = v.project(...at), next = v.unproject(sx + arrow[0] * v.metre * 2, sy + arrow[1] * v.metre * 2)
      if (aim) spot.current = next; else ghost.current = settle(battle, side, choice!.r, ...next)
    } else if (arrow && (zoomed || v.pilot.deep)) v.pan(-arrow[0] * 60, -arrow[1] * 60)
    else if (key === '+' || key === '=') v.zoomBy(1.25)
    else if (key === '-') v.zoomBy(1 / 1.25)
    else if ((key === 'q' || key === 'e') && v.pilot.deep) v.swing(key === 'q' ? -.14 : .14, 0)
    else if (event.repeat) used = false
    else if (digit && own.tactics[Number(digit) - 1]) tactic(own.tactics[Number(digit) - 1].def.id, event.shiftKey)
    else if (key === 'b') toggleMenu()
    else if (key === 'r') toggleRadar()
    else if (key === 'g') hand('all')
    else if (key === 'f') cycleSpeed()
    else if (key === 'c') setGuide('units')
    else if (key === 'v') look(VIEWS[(VIEWS.indexOf(watched) + 1) % VIEWS.length])
    else if (key === 'o') fly()
    else used = false
    if (used) event.preventDefault()
  }

  // ---------------------------------------------------------------- what is on screen
  const mark = sending ? lesson ? lesson.mark(battle, side, screen) : (fresh || rich && !struct && camps(battle, side).length < 8) && !menu ? 'build' : undefined : undefined
  const glow = (key: string): true | undefined => mark === key || undefined
  // A hint about a place is no use while the place lies outside the picture, as it may on a phone.
  const spoken = lesson && (lesson.at?.(battle, side) ?? (mark?.startsWith('site:') ? [battle.contest.sites[+mark.slice(5)]] : mark === 'core' || mark === 'camps' ? [own.core] : [])), where = ready && spoken?.length ? `${tip} ${spoken.map(o => o.x + ' ' + o.y).join(' ')}` : '', led = useRef({ tip: -1, hands: 0 })
  useEffect(() => {
    const box = root.current, node = canvas.current, v = view.current
    if (!where || !spoken || !box || !node || !v) return
    // Whoever has moved the picture himself since this hint came up keeps it as it is.
    if (led.current.tip !== tip) led.current = { tip, hands: v.hands }; else if (led.current.hands !== v.hands) return
    // On a phone the radar is a strip above the dock, and nobody sees what lies behind it.
    const strip = box.querySelector('.df-intel')?.getBoundingClientRect(), floor = node.getBoundingClientRect().bottom - bars.current.under
    const { x, y } = own.core, home = [[-7, 0], [7, 0], [0, -7], [0, 7]].map(([a, b]) => ({ x: x + a, y: y + b }))
    v.embrace([...home, ...spoken], box.querySelector<HTMLElement>('.df-coach')?.offsetHeight ?? 0, strip && Math.abs(floor - strip.bottom) < 24 ? strip.height + 8 : 0)
  }, [where]) // eslint-disable-line react-hooks/exhaustive-deps
  // In an open sheet, what a hint speaks of may lie further down than one can see.
  useEffect(() => {
    const open = root.current?.querySelector<HTMLElement>('.df-sheet'), lit = open?.querySelector<HTMLElement>('[data-glow]')
    if (!open || !lit) return
    const { top, bottom } = lit.getBoundingClientRect(), box = open.getBoundingClientRect(), above = top - box.top - 8, below = bottom - box.bottom + 14
    if (above < 0 || below > 0) open.scrollBy({ top: above < 0 ? above : Math.min(above, below), behavior: view.current?.calm ? 'auto' : 'smooth' })
  }, [mark, struct, site, intel])
  const desk: Desk = { battle, side, locale, sheet, glow }
  /** Panels open on the half of the screen the chosen thing is not in. */
  const away = (() => {
    const at = struct ?? site ?? place, v = view.current, node = canvas.current
    if (!at || !v || !node) return false
    const [sx, sy] = v.project(at.x, at.y)
    return v.tall ? sy < node.clientHeight * .47 : sx > node.clientWidth * .5
  })()
  /** On an upright screen the own base may lie at the bottom right, where the small map usually is. */
  const aside = !!view.current?.tall && own.core.y > battle.field.at(.5)[1]
  /** Hints and messages keep to the other end of the screen from what they are about, and hints leave the own core in sight as well. */
  const below = (() => {
    const v = view.current, node = canvas.current, column = root.current?.querySelector<HTMLElement>('.df-side'), about = lesson?.at?.(battle, side)[0] ?? own.core, usual = about.y < H * .56
    // On a flat phone the middle of the screen is the field: whatever is no hint of a lesson keeps to the top.
    if (v?.tall || (mission || !lesson) && (node?.clientHeight ?? 999) <= 460) return false
    // With a task the column is tall. It stands where it covers less, above all none of the places the task is about.
    if (mission && !lesson) {
      const under = (low: boolean) => [...spots.map(o => ({ ...o, weight: 3 })), { ...own.core, weight: 3 }, ...battle.field.spots.map(o => ({ ...o, weight: 1 }))].reduce((sum, { x, y, weight }) => sum + ((side ? W - x : x) < W * .2 && (low ? y > H * .52 : y < H * .48) ? weight : 0), 0), top = under(false), bottom = under(true)
      return top === bottom ? usual : bottom < top
    }
    if (!v || !node || !column || !lesson) return usual
    const card = column.querySelector<HTMLElement>('.df-coach'), reach = (card?.offsetHeight ?? 64) + 34, left = column.offsetLeft - 26, right = left + column.offsetWidth + 52
    // What the card would hide at either end; what the hint speaks of weighs more than the core.
    const hidden = (low: boolean) => [about, own.core].reduce((sum, at, k) => { const [x, y] = v.project(at.x, at.y); return sum + (x > left && x < right && (low ? y > node.clientHeight - bars.current.under - reach : y < bars.current.over + reach) ? 2 - k : 0) }, 0)
    const above = hidden(false), under = hidden(true), stay = perch.current.hint === lesson ? perch.current.low : usual, low = above === under ? stay : under < above
    perch.current = { hint: lesson, low }
    return low
  })()
  /** Where the names of places would lie on top of each other only the more important one is written out; the others keep their sign and can still be tapped. A name never covers the strength of a resource place either: it moves above its own sign or down below that strength, whichever is closer to what it names, by so many pixels. */
  const [quiet, nudge] = (() => {
    const v = view.current, out = new Set<string>(), down = new Map<string, number>(), taken: { x: number; y: number; wide: number }[] = []
    if (!v || !spots.length) return [out, down] as const
    const weight = (o: Spot) => (place === o ? 9 : 0) + (o.act?.ready ? 4 : 0) + (o.state === 'active' || !o.state ? 3 : 0) + (o.kind === 'danger' || o.kind === 'target' ? 1 : 0)
    const signs = battle.contest.sites.map(o => { const [x, y] = v.project(o.x, o.y + 4.6), rows = battle.contest.raids.some(raid => raid.side === side && raid.site === o.index) || battle.contest.hunts[side].includes(o.index) ? 2 : 1; return { x, top: y - 13, end: y + 13 + (rows - 1) * 21 } })
    for (const o of [...spots].sort((a, b) => weight(b) - weight(a))) {
      const [x, at] = v.project(o.x, o.y + o.r + 1.2), wide = 32 + o.name[locale].length * (zh ? 13 : 7), hides = (y: number) => signs.find(sign => Math.abs(sign.x - x) < (56 + wide) / 2 && y + 13 > sign.top && y - 13 < sign.end), under = hides(at)
      const near = (y: number, wide: number, high: number) => taken.find(other => Math.abs(other.x - x) < (other.wide + wide) / 2 - 4 && Math.abs(other.y - y) < high)
      const crest = under ? v.crest(o.key) : null, above = crest === null ? null : crest - 14, middle = v.project(o.x, o.y)[1]
      let y = !under ? at : above !== null && above > bars.current.over + 14 && middle - above < under.end + 15 - middle + 24 && !hides(above) && !near(above, wide, 25) ? above : under.end + 15
      // A sign without its name steps out of the way too, or it would lie on the name of the other.
      if (near(y, wide, 25)) { out.add(o.key); const other = near(y, 30, 28); if (other) y = other.y + (y < other.y ? -28 : 28); taken.push({ x, y, wide: 30 }) } else taken.push({ x, y, wide })
      if (y !== at) down.set(o.key, Math.round(y - at))
    }
    return [out, down] as const
  })()
  /** Resource places the task has something to do with, as long as it is still open; and the one the open sheet speaks of. */
  const wanted = new Map(spots.filter(o => o.site !== undefined && o.state !== 'done' && o.state !== 'lost').map(o => [o.site!, o])), hub = place?.site === undefined ? undefined : battle.contest.sites[place.site]
  /** Whether a spot lies in the lower part of the screen. */
  const low = (x: number, y: number) => (view.current?.project(x, y)[1] ?? 0) > (canvas.current?.clientHeight ?? 0) * .52
  const wake = (key: string, name: string) => ({ type: 'button' as const, 'aria-label': name, 'data-glow': glow(key) })
  const sent = (index: number) => battle.contest.raids.filter(raid => raid.side === side && raid.site === index)

  return <section ref={root} className="interstellar" data-testid="interstellar" data-sign="" tabIndex={-1} data-side={side} data-held={waiting || undefined} data-aiming={aim ? true : undefined} data-flying={flight ? true : undefined} aria-label={zh ? '星际保卫战战场' : 'Interstellar Defense battlefield'} onKeyDown={keys} onKeyUp={event => { if (event.key.startsWith('Arrow')) steer(event) }} onClick={released} onFocus={event => { held.current = event.target as HTMLElement as HTMLButtonElement }} onBlur={left}>
    <canvas key={quality} ref={canvas} className="df-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setHover(-1)} onPointerCancel={event => { pointers.current.delete(event.pointerId); drag.current.pinch = 0 }} aria-hidden="true" />
    {broken && <div className="df-broken" role="alert"><p>{zh ? '3D 画面没能启动。请刷新页面，或换一台设备试试。' : 'The 3D picture could not start. Reload the page or try another device.'}</p>
      <div className="df-ways"><button type="button" className="df-go" onClick={() => location.reload()}>{zh ? '刷新页面' : 'Reload the page'}</button>{onLeave && <button type="button" className="df-plain" onClick={() => void leave()}>{zh ? '返回' : 'Back'}</button>}</div></div>}
    <div className="df-floats" ref={floats} aria-hidden="true" />
    {/* The canvas does the hit tests, so dragging works everywhere; these are for the eye and the keyboard. */}
    <div className="df-marks" ref={marks} hidden={!sending || !!aim}>
      {battle.contest.sites.map(o => {
        const mine = o.owner === side, raids = sent(o.index), gathering = raids.find(raid => !raid.marching), marching = raids.filter(raid => raid.marching).reduce((sum, raid) => sum + raid.force, 0), hunted = battle.contest.hunts[side].includes(o.index)
        const gives = battle.contest.gives(o)[locale], task = wanted.get(o.index)
        const status = gathering ? `${Math.round(gathering.force)}/${gathering.wanted}` : marching >= 3 ? String(Math.round(marching)) : ''
        return <button key={'site' + o.index} {...wake('site:' + o.index, `${o.def.name[locale]}${zh ? '，兵力 ' : ', strength '}${strengthOf(o)}${wanted.has(o.index) ? zh ? '，任务要用到' : ', needed for the task' : ''}`)} className="df-mark" data-x={o.x} data-y={o.y} data-low={4.6} data-owner={o.owner === NEUTRAL ? 'nobody' : mine ? 'mine' : 'foe'} data-wanted={task ? true : undefined} data-open={site === o || undefined} data-hot={mine && battle.time < o.hotAt + 1.5 || undefined}
          onClick={() => select({ kind: 'site', index: o.index })}>
          <span>{task && <Glyph name="star" size={13} />}<Glyph name={siteGlyph(o.def.id)} size={14} /><b>{strengthOf(o)}</b>{o.level > 1 && <i aria-hidden="true">{'▴'.repeat(o.level - 1)}</i>}</span>
          {hover === o.index && site !== o && <small data-above={low(o.x, o.y) || undefined}><b>{o.def.name[locale]}</b>{gives}{task && task.name[locale] !== o.def.name[locale] && <i><Glyph name="star" size={13} />{task.name[locale]}</i>}</small>}
          {(status || hunted) && <em data-marching={!gathering && !!marching || undefined}><Glyph name={gathering ? 'flag' : 'march'} size={12} />{status || (zh ? '争夺中' : 'Fighting')}</em>}
        </button>
      })}
      {battle.structs.filter(s => s.side === side && (s.def || s.kind === 'core')).map(s => {
        const price = battle.upgradePrice(s), able = price !== null && own.gold >= price && (!s.def || own.core.level >= s.level)
        return <button key={s.id} {...wake(!s.def ? 'core' : s.def.crews ? 'camps' : s.def.research ? 'halls' : 'towers', `${s.def?.name[locale] ?? own.race.core.name[locale]}${zh ? `，${s.level} 级` : `, level ${s.level}`}`)} className="df-mark df-own" data-x={s.x} data-y={s.y} data-low={0} data-open={struct === s || undefined} style={{ '--r': s.r } as CSSProperties} onClick={() => select({ kind: 'struct', id: s.id })}>
          {s.project && <i className="df-ring" style={{ '--done': 1 - s.project.left / s.project.total } as CSSProperties} />}
          {able && <em className="df-able"><Glyph name="up" size={14} /></em>}
        </button>
      })}
      {spots.map(o => <SpotMark key={o.key} spot={o} quiet={quiet.has(o.key)} nudge={nudge.get(o.key) ?? 0} doubled={!!o.act && choices.some(c => c.act === o.act!.act && c.a === o.act!.a)} open={place === o} low={low(o.x, o.y)} locale={locale} onOpen={() => select(opens(o))} onAct={act} />)}
    </div>
    <div className="df-top"><Score {...desk} onKnock={knock} /><Orders battle={battle} side={side} locale={locale} glow={glow} speed={speed} paused={paused} duties={duties} onDuty={hand} onSpeed={cycleSpeed} onPause={() => setPaused(p => !p)} onGuide={() => setGuide('units')} /></div>
    {sending && !aim && !flight && <Radar {...desk} open={intel} helped={duties.crews} aside={aside} onOpen={toggleRadar} onBuild={wantRadar} />}
    <Dock {...desk} building={menu} aiming={aim} onBuild={toggleMenu} onTactic={tactic} onAim={drawTactic} />
    <div className="df-side" data-below={below || undefined}>
      {sending && !lesson && (watch ? <WavePanel endless={watch} shift={session.plan.endless ? shiftOf(session.plan.endless) : null} battle={battle} locale={locale} sheet={sheet} wide={innerWidth > 1100 && innerHeight > 620} onLook={spot => visit({ spot })} onAnswer={advice => follow([advice])} /> : <Aims session={session} locale={locale} there={spot => !!spotAt({ spot })} onLook={spot => visit({ spot })} />)}
      {sending && lesson && <div className="df-coach" role="status"><small>{tip + 1} / {steps.length}</small><p>{lesson.text(battle, side)[locale]}</p>
        <div>{!lesson.done && <button type="button" onClick={() => { goOn(); home() }}>{zh ? '知道了' : 'Got it'}</button>}<button type="button" className="df-skip" onClick={() => { endTips(); home() }} hidden={!lesson.done && tip === steps.length - 1}>{zh ? '跳过提示' : 'Skip the hints'}</button></div></div>}
      {sending && options.read().calls && <RadioBox session={session} locale={locale} still={paused || !!guide} onLook={visit} onSpeak={speak} />}
      <div className="df-toasts" role="status">{sending && helped && <p className="df-deed" aria-live="off"><Glyph name="robot" size={16} /><b>{zh ? 'AI 副官' : 'AI aide'}</b>{folds(deedText(aide.deed, locale))}</p>}
        {toasts.map(t => <p key={t.id} data-tone={t.tone}>{folds(t.text)}</p>)}</div>
    </div>
    {sending && paused && !guide && !rest && <PauseBar locale={locale} loaded={!!resumed && battle.ticks === taken.current && (session.plan.purpose === 'drill' || !!session.plan.trial ? 'yours' : 'loaded')} onResume={resume} onMenu={() => setRest(true)} />}
    {sending && paused && !guide && rest && <BattleMenu session={session} locale={locale} quality={quality} slots={!!onLeave && slots} onQuality={draw} onKeep={stow} onResume={resume} onAgain={onAgain} onSetup={onSetup} onLeave={onLeave && leave} onHandOver={watch ? () => { resume(); act({ act: 'leave' }) } : undefined} />}
    {fresh && !paused && !flight && !aim && <div className="df-wait" role="status">{zh ? '放下第一座建筑，战斗才开始' : 'Your first building starts the battle'}</div>}
    {aim && <div className="df-aim"><span>{zh ? '点选「' + tacticById.get(aim)!.name.zh + '」的落点' : 'Pick a spot for ' + tacticById.get(aim)!.name.en}</span><button type="button" onClick={() => setAim(null)}>{zh ? '取消' : 'Cancel'}</button></div>}
    {sending && <div className="df-corner" data-aside={aside || undefined}>
      {(zoomed || watched !== 'chief' || flight) && <div className="df-wide"><canvas ref={small} width={MAP_SIZE[0]} height={MAP_SIZE[1]} aria-hidden="true" onPointerDown={event => { const v = view.current!, box = event.currentTarget.getBoundingClientRect(); if (!flight) v.lookAt(...new Minimap(battle, side).where((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, v.turn)) }} />
        <button type="button" onClick={() => { if (watched === 'chief') view.current?.zoomTo(1); else look('chief') }}><Glyph name={watched === 'chief' ? 'map' : 'chief'} size={16} />{watched === 'chief' ? zh ? '看全图' : 'Whole field' : zh ? '回指挥视角' : 'Command view'}</button></div>}
      <Views locale={locale} glow={glow} view={watched} onView={look} onFly={fly} /></div>}
    {watched === 'follow' && !flight && sending && <Star battle={battle} index={view.current!.pilot.following ? view.current!.pilot.star : -1} locale={locale} onNext={() => look('follow')} />}
    {flight && <Flying battle={battle} side={side} locale={locale} sight={view.current!.pilot.sight} done={view.current!.pilot.done} sights={flight.round.sights.map(o => ({ at: o.at / (flight.round.x.length - 1), what: o.what }))} swift={flight.swift} onLand={land} onSwift={factor => { view.current!.pilot.hurry(factor); refresh() }} />}
    {sending && menu && <BuildMenu {...desk} away={false} choice={choice} onChoose={choose} onAuto={() => raise()} onClose={close} />}
    {sending && !aim && !flight && (watch ? <RestPanel endless={watch} locale={locale} onTake={k => act({ act: 'take', a: k })} onReady={() => act({ act: 'ready' })} /> : <Choices choices={choices} locale={locale} onChoose={act} />)}
    {sending && place && <SpotSheet spot={place} site={hub && { name: hub.def.name, ours: hub.owner === side, force: strengthOf(hub) }} away={away} locale={locale} onAct={act} onSite={() => hub && select({ kind: 'site', index: hub.index })} onClose={close} />}
    {sending && struct && <StructSheet key={struct.id} {...desk} struct={struct} tasks={spots.filter(o => o.struct === struct.id)} away={away} onClose={close} onUpgrade={() => { order({ k: 'upgrade', s: struct.id }) }} onDedicate={on => { if (order({ k: 'dedicate', s: struct.id, on })) playGameSound('activate') }} onRetool={crew => { if (order({ k: 'retool', s: struct.id, crew })) playGameSound('activate') }}
      onResearch={id => { if (order({ k: 'research', s: struct.id, id })) playGameSound('activate') }} onSell={() => { if (order({ k: 'sell', s: struct.id })) close() }} />}
    {sending && site && <SiteSheet key={'site' + site.index} {...desk} site={site} tasks={spots.filter(o => o.site === site.index)} away={away} onClose={close} onSend={force => { order({ k: 'send', site: site.index, force }) }} onLaunch={(raid: Raid) => { order({ k: 'launch', raid: raid.id }) }} onRecall={raid => { order({ k: 'recall', raid: raid.id }) }}
      onHunt={() => { order({ k: 'hunt', site: site.index }) }} onFortify={() => { order({ k: 'fortify', site: site.index }) }} onKeep={on => { if (order({ k: 'keep', site: site.index, on })) playGameSound('activate') }} />}
    {sending && intel && <RadarSheet {...desk} away={false} marked={marked} helped={duties.crews} onMark={klass => { setMarked(klass === marked ? null : klass); playGameSound('scan') }} onFind={id => { const v = view.current, camp = battle.structById(id); if (v && camp && !v.pilot.flight) v.lookAt(camp.x, camp.y, Math.max(2, v.zoomed)) }} onAnswer={advice => follow([advice])} onAll={follow} onHelp={() => hand('crews')} onBuild={wantRadar} onWheel={() => setGuide('wheel')} onClose={() => { close(); home() }} />}
    {!started && !broken && before?.({ ready, sheet, look: glance, speak, begin: () => { if (!begun.current) { begun.current = true; begin() } } })}
    {verdict && after({ verdict, session, sheet })}
    {guide && <Guide battle={battle} side={side} locale={locale} sheet={sheet} first={guide} onClose={() => { setGuide(null); home() }} />}
  </section>
}
