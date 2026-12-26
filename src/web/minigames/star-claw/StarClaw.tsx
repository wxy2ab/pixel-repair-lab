import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { playGameSound, whenAudible } from '../../challengeSound'
import { useAwake } from './awake'
import { BANDS, STARTING_GOLD } from './bands'
import { TIPS, type Screen } from './coach'
import { Commander, DOCTRINES, type Duties } from './commander'
import { buildById, researchById, tacticById } from './content'
import type { Raid } from './contest'
import { Battle, STEP, type Fx, type Outcome, type Struct } from './engine'
import { Glyph, siteGlyph } from './glyphs'
import type { Library } from './kit'
import { LESSON_STEPS, prepareLesson } from './lessons'
import { getLevel, WHOLE, type LevelSpec } from './levels'
import { LAYOUTS } from './maps'
import { useHold } from './hold'
import { VIEWS, type View } from './lens'
import { MAP_SIZE, Minimap } from './minimap'
import { librariesOf } from './models'
import { Brink, BuildMenu, deedText, Dock, Flying, Guide, LevelCard, Orders, PauseBar, ResultCard, Score, SiteSheet, StartCard, strengthOf, Star, StructSheet, Views, type Desk, type Verdict } from './panels'
import { settle, suggest, zoneOf } from './placement'
import { portraits, type Portraits } from './portraits'
import { BattleView, type Quality } from './render'
import { readSave, record, recordLevel, writeSave, type FreeSetup } from './save'
import { RING, siteById } from './sites'
import { placeAround, placeOn, Soundscape } from './sound'
import { REFUSED } from './text'
import { H } from './terrain'
import { NEUTRAL, type BuildDef, type RaceId, type Side, type SiteKind } from './types'
import { roll, useWhole } from './whole'
import './star-claw.css'

type Pick = { kind: 'site'; index: number } | { kind: 'struct'; id: number } | null
interface Toast { id: number; text: string; tone: 'good' | 'bad' | 'plain' }
/** The secret of the own core in the top bar. */
const KNOCKS = 11, CHEST = 99999
/** Farther than this from the base, a tap is no longer meant as a building site. */
const LEEWAY = 5

/** What a house around the battle may bring and wants to know: the full game does, the mini game has none of it. */
export interface MatchLink {
  /** The battle and both generals, new or out of a save. */
  battle: Battle; general: Commander; aide: Commander
  /** Taken up again: it stands still until the player says so. */
  resumed: boolean
  /** Which hint is on, or -1; left out the battle decides. */
  tip?: number; onTip: (tip: number) => void
  hear: (events: readonly Fx[]) => void
  /** After every step. */
  stepped: () => void
  quality: Quality; fine: boolean; calm: boolean
  /** Colour of the shots of the player's army. */
  beam?: string
  /** The picture is ready; whatever comes back is called before it goes. */
  onView?: (view: BattleView) => (() => void) | void
  onPause: () => void
  pause: (resume: () => void) => ReactNode
  /** What the battle is about besides the core, on top of the field. */
  goal?: () => ReactNode
  /** The show is over. The house keeps the records then. */
  finish: (won: boolean) => void
}

export default function StarClaw({ locale, level, onComplete, nextHref }: { locale: Locale; level?: number; onComplete?: () => void; nextHref?: string }) {
  const [session, setSession] = useState(() => 1 + Math.floor(Math.random() * 1e6)), spec = useMemo(() => level ? getLevel(level) : undefined, [level])
  const [setup, setSetup] = useState<FreeSetup>(() => readSave().free)
  // A rematch skips the opening card; new settings bring it back.
  const [ready, setReady] = useState(false)
  const change = (next: FreeSetup) => { setSetup(next); writeSave({ free: next }) }
  return <Match key={[spec?.n ?? [setup.map, setup.race, setup.foe], session].join()} locale={locale} spec={spec} setup={setup} seed={session} started={ready} onStart={() => setReady(true)} onChange={change} nextHref={nextHref} onComplete={onComplete}
    onAgain={() => { setReady(true); setSession(n => n + 5) }} onSetup={() => { setReady(false); setSession(n => n + 5) }} />
}

/** One battle: a level of the campaign, or a free one with the player's own settings when there is no `spec`. */
export function Match({ locale, spec, setup, seed, started, onStart, onChange, onAgain, onSetup, onComplete, nextHref, link }: {
  link?: MatchLink; locale: Locale; spec?: LevelSpec; setup: FreeSetup; seed: number; started: boolean; onStart: () => void; onChange: (setup: FreeSetup) => void; onAgain: () => void; onSetup: () => void; onComplete?: () => void; nextHref?: string
}) {
  const zh = locale === 'zh', side: Side = 0, foe: Side = 1, band = BANDS.find(b => b.id === setup.band) ?? BANDS[0]
  useHold()
  const [battle] = useState(() => {
    if (link) return link.battle
    if (!spec) return new Battle({ map: setup.map, layout: seed % LAYOUTS, sides: [{ race: setup.race, gold: STARTING_GOLD, eco: 1 }, { race: setup.foe, gold: band.gold, eco: band.eco }] }, seed)
    const made = new Battle(spec.config, spec.seed * 1000 + seed)
    prepareLesson(spec.n, made, side)
    return made
  })
  /** Whether the own base would be on the right of an upright field. */
  const southern = battle.sides[side].core.y > battle.field.at(.5)[1]
  const [mine, theirs] = battle.sides.map(own => own.race.id), steps = spec && LESSON_STEPS[spec.n] || TIPS
  const general = useRef<Commander | null>(link?.general ?? null)
  const [duties, setDuties] = useState<Duties>(() => readSave().duties)
  /** Works for the player wherever the switches allow it. */
  const [aide] = useState(() => link?.aide ?? new Commander(battle, side, { wit: 1, seed: seed + 17, duties: { ...readSave().duties } }))
  const [libraries, setLibraries] = useState<Library[] | null>(null)
  const [sheet, setSheet] = useState<Portraits | null>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const [ready, setReady] = useState(false), [broken, setBroken] = useState(false)
  const [speed, setSpeed] = useState(() => readSave().speed)
  const [paused, setPaused] = useState(!!link?.resumed), [guide, setGuide] = useState(false)
  const [pick, setPick] = useState<Pick>(null), [menu, setMenu] = useState(false), [choice, setChoice] = useState<BuildDef | null>(null)
  const [aim, setAim] = useState<string | null>(null)
  /** Which hint is on, or -1 when there are none. Lessons always have some. */
  const [tip, setTip] = useState(() => link?.tip ?? (steps === TIPS && readSave().taught ? -1 : 0))
  const [toasts, setToasts] = useState<Toast[]>([])
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), floats = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null), small = useRef<HTMLCanvasElement>(null)
  const view = useRef<BattleView | null>(null)
  /** How far the bars reach in from the top and from the bottom. */
  const bars = useRef({ over: 66, under: 80, left: 4 })
  /** Which end of the screen the present hint sits at. */
  const perch = useRef<{ hint?: object; low: boolean }>({ low: false })
  /** Where a tactic is being aimed, and where the next building would go. */
  const spot = useRef<[number, number] | null>(null), ghost = useRef<[number, number] | null>(null)
  const ear = useRef<Soundscape | null>(null)
  /** Turns what happened in the battle into words and sounds. */
  const heard = useRef<(events: readonly Fx[]) => void>(() => {})
  const linger = useRef(0), toastId = useRef(0), knocks = useRef(0)
  /** The place under the mouse, which shows its name. */
  const [hover, setHover] = useState(-1)

  const own = battle.sides[side], struct = pick?.kind === 'struct' ? battle.structById(pick.id) ?? null : null, site = pick?.kind === 'site' ? battle.contest.sites[pick.index] : null
  // Whoever only wants to watch needs no hints; they are back once the player takes over.
  const watching = duties.base && duties.sites && duties.tactics, lesson = tip >= 0 && !watching ? steps[tip] : undefined, sending = started && ready && !verdict
  const screen: Screen = { menu, choice: !!choice, struct, site, helped: duties.base || duties.sites || duties.tactics }

  const say = useCallback((text: string, tone: Toast['tone'] = 'plain') => {
    const id = ++toastId.current
    setToasts(list => [...list.filter(t => t.text !== text), { id, text, tone }].slice(-3))
    setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), 3400)
  }, [])

  useEffect(() => { let gone = false; librariesOf([mine, theirs]).then(all => { if (!gone) setLibraries(all) }, () => { if (!gone) setBroken(true) }); return () => { gone = true } }, [mine, theirs])
  const told = useRef(onComplete)
  useEffect(() => { told.current = onComplete }, [onComplete])

  // ---------------------------------------------------------------- game loop
  // The loop outlives renders, so it reads the current state through one box.
  const live = useRef({ moving: false, helped: false, speed, aim, choice, struct, site, locale, nextTip: () => {}, finish: (_: boolean) => {} })
  useEffect(() => {
    live.current = { moving: sending && !paused && !(lesson?.hold && !duties.base) && !guide, helped: screen.helped, speed, aim, choice, struct, site, locale,
      nextTip: () => { if (sending && lesson?.done?.(battle, side, screen)) { goOn(); playGameSound('scan') } },
      finish: won => {
        const cue = won ? 'victory' : 'defeat'
        // The house turns the page at once.
        if (link) { ear.current?.farewell(cue); link.finish(won); return }
        ear.current?.play(cue)
        if (!won || !spec) { setVerdict({ won, before: won ? record(setup.band, battle.time) : undefined }); return }
        const core = own.core.hp >= own.core.max * WHOLE, fast = battle.time <= spec.par, stars = 1 + Number(core) + Number(fast)
        setVerdict({ won, core, fast, stars, before: recordLevel(spec.n, stars, battle.time)?.seconds })
        told.current?.()
      } }
  })
  const house = useRef(link)
  useEffect(() => { house.current = link })
  useEffect(() => { house.current?.onTip(tip) }, [tip])
  useEffect(() => { if (paused) house.current?.onPause() }, [paused])
  useAwake(sending && !paused && battle.winner === null); useWhole()
  // Settings may change in the middle of a battle.
  const tuned = link?.quality, still = link?.calm
  useEffect(() => { if (tuned) view.current?.tune(tuned) }, [tuned])
  useEffect(() => { const v = view.current; if (v && still !== undefined) v.calm = v.pilot.calm = still }, [still])
  useEffect(() => {
    if (!libraries) return
    const node = canvas.current!
    let made: BattleView
    try { made = new BattleView(node, battle, libraries, side, seed, house.current?.fine ?? !matchMedia('(pointer: coarse)').matches, house.current?.quality, house.current?.beam) } catch { setBroken(true); return }
    view.current = made
    const undo = house.current?.onView?.(made)
    setReady(true)
    const sound = ear.current = new Soundscape(battle, side, (x, y) => {
      const { course } = made
      if (course.deep) return placeAround(x - course.x, y - course.y, course.yaw)
      const [sx, sy] = made.project(x, y); return placeOn(sx, sy, node.clientWidth || 1, node.clientHeight || 1)
    })
    const quiet = matchMedia('(prefers-reduced-motion: reduce)'), calm = () => { made.calm = made.pilot.calm = house.current?.calm ?? quiet.matches }
    calm(); quiet.addEventListener('change', calm)
    void portraits(libraries, [mine, theirs]).then(setSheet)
    const resize = () => {
      // The observer can still speak up once after the battle has left the page.
      const box = root.current
      if (!box) return
      const size = (name: string, edge: 'offsetWidth' | 'offsetHeight') => box.querySelector<HTMLElement>(name)?.[edge] ?? 0
      // On a phone held sideways the stylesheet moves the dock to the left edge, and the field gets the height.
      const told = getComputedStyle(box.querySelector('.sc-dock')!), flank = told.getPropertyValue('--sc-flank').trim() === '1'
      const over = size('.sc-top', 'offsetHeight'), under = flank ? parseFloat(told.getPropertyValue('--sc-safe')) || 0 : size('.sc-dock', 'offsetHeight'), left = flank ? size('.sc-dock', 'offsetWidth') + 4 : 4
      bars.current = { over, under, left }
      const room = { top: over + 6, right: 4, bottom: under + 4, left }
      const lay = () => { made.resize(node.clientWidth, node.clientHeight, room); const [wide, high] = made.extent; return [(node.clientWidth - room.left - room.right - wide) / 2, (node.clientHeight - room.top - room.bottom - high) / 2] }
      // What lies under the buttons of the views can neither be seen nor touched. They keep to the empty land below the field, or stand one above the other beside it, and if need be the field leaves them a strip.
      const [beside, below] = lay()
      if (below < 44 && beside < 46) { room[made.tall && southern ? 'left' : 'right'] += 46; lay() }
      box.dataset.tall = String(made.tall); box.dataset.views = below >= 44 ? 'row' : beside >= 114 ? 'column' : 'icons'
      for (const [name, value] of [['over', over], ['under', under], ['left', Math.max(8, left)]] as const) box.style.setProperty('--sc-' + name, value + 'px')
    }
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    for (const bar of root.current!.querySelectorAll('.sc-top, .sc-dock')) observer.observe(bar)
    resize()

    /** The prizes on the screen, oldest first: the number, its place on the field and when it goes. */
    const prizes: { label: HTMLElement; x: number; y: number; till: number }[] = []
    const float = (x: number, y: number, text: string) => {
      const box = floats.current
      if (!box || prizes.length > 14 || made.pilot.flight || !made.metreAt(x, y, 3)) return
      const label = document.createElement('span')
      label.textContent = text; box.append(label)
      prizes.push({ label, x, y, till: performance.now() + 1300 })
    }
    /** Keeps the numbers over their places. The clock takes them away, because with motion switched off there is no animation that could end. */
    const drift = (now: number) => {
      while (prizes.length && now >= prizes[0].till) prizes.shift()!.label.remove()
      for (const { label, x, y } of prizes) { const [sx, sy] = made.project(x, y, 3); label.style.translate = `calc(${sx.toFixed(1)}px - 50%) calc(${sy.toFixed(1)}px - 50%)` }
    }
    let warned = -99
    /** Things that are explained the first time only, and when a place last cried for help. */
    const once = new Set<string>(), alarm = new Map<number, number>()
    const first = (key: string) => !once.has(key) && !!once.add(key)
    const notice = (events: readonly Fx[], from = 0, till = 0) => {
      const { locale } = live.current, zh = locale === 'zh'
      sound.hear(events, live.current.speed, from, till); house.current?.hear(events)
      for (const e of events) {
        const mine = e.side === side, place = () => battle.contest.sites[e.n].def.name[locale]
        if (e.k === 'gold') { if (mine) float(e.x, e.y, '+' + Math.round(e.a)) }
        else if (e.k === 'resort') { const { resort } = battle.sides[e.side as Side].race; say((mine ? (zh ? '绝境反击：' : 'Last resort: ') : zh ? '敌方绝境反击：' : 'The enemy fights back: ') + resort.name[locale], mine ? 'good' : 'bad') }
        else if (e.k === 'cast') { if (!mine) say((zh ? '敌方施放' : 'The enemy casts ') + tacticById.get(e.id)!.name[locale], 'bad') }
        else if (e.k === 'learn') { if (mine) say(researchById.get(e.id)!.name[locale] + (zh ? '研发完成，永久有效' : ' is finished and permanent'), 'good') }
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
        } else if (e.k === 'raze' && mine) { const name = buildById.get(e.id)?.name[locale]; if (name) say(name + (zh ? '被摧毁了' : ' was destroyed'), 'bad') }
      }
    }
    heard.current = notice
    const map = new Minimap(battle)
    // The ways across the field take a moment each. They are worked out one by one while the opening card is up.
    const { field } = battle, chores = [0, 1].flatMap(who => field.lanes.map((_, k) => () => field.lane(who, k)))
    const chore = setInterval(() => { const next = chores.shift(); if (next) next(); else clearInterval(chore) }, 24)
    let raf = 0, last = performance.now(), acc = 0, drawn = 0, seen = -1, over = 0, told = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      // Without a graphics card a picture can take half a second; the battle should not crawl along with it.
      const real = Math.max(0, (now - last) / 1000), dt = Math.min(.4, real), at = live.current
      last = now
      const moving = at.moving && battle.winner === null
      if (moving) {
        acc += dt * at.speed
        // A machine that cannot keep up fights the battle slower and keeps the picture moving. No step is ever left out. A picture that
        // is slow by itself, for want of a graphics card, leaves more time for the battle.
        const begun = performance.now(), work = Math.max(28, real * 350)
        let steps = 0
        for (; acc >= STEP && battle.winner === null; steps++) {
          if (steps > 5 || steps && performance.now() - begun > work) { acc %= STEP; break }
          general.current?.update()
          const from = battle.fx.length
          if (at.helped) aide.update()
          const till = battle.fx.length
          battle.step(); notice(battle.fx, from, till); house.current?.stepped(); made.stepped(); acc -= STEP
        }
        if (steps) made.settle()
        if (battle.time > battle.sky.storm && told < 1) { told = 1; say(at.locale === 'zh' ? '恒星风暴逼近：建筑越来越脆' : 'The star storm closes in: buildings grow brittle') }
        if (battle.time > battle.sky.burning && told < 2) { told = 2; say(at.locale === 'zh' ? '核心被风暴灼烧，战线靠后的一方烧得更快' : 'Both cores burn, faster for whoever was pushed back', 'bad') }
      }
      if (battle.resortState(side) === null) {
        // One word per crisis.
        if (battle.time > warned + 25) { sound.play('alarm'); say(at.locale === 'zh' ? '陷入绝境！绝境技能可以用了' : 'On the brink! The last resort is ready', 'bad') }
        warned = battle.time
      }
      // What the own race does all by itself is told once there is an army to see it on.
      if (moving && battle.sides[side].count > 40 && first('gift')) { const { gift } = battle.sides[side].race; say(gift.name[at.locale] + (at.locale === 'zh' ? '：' : ': ') + gift.tip[at.locale], 'good') }
      at.nextTip()
      if (battle.winner !== null && !over) { over = now; made.land() }
      const chosen = at.struct ? { x: at.struct.x, y: at.struct.y, r: at.struct.r + 1.2 } : at.site ? { x: at.site.x, y: at.site.y, r: RING + .7 } : null, range = at.struct?.def?.gun?.range ?? 999
      made.hint = {
        zone: !!at.choice, ghost: at.choice && ghost.current ? { def: at.choice, x: ghost.current[0], y: ghost.current[1], ok: battle.sides[side].gold >= battle.buildPrice(side, at.choice) } : null,
        aim: at.aim && spot.current ? { x: spot.current[0], y: spot.current[1], r: tacticById.get(at.aim)!.area! } : null, chosen, reach: chosen && range < 100 ? { x: chosen.x, y: chosen.y, r: range } : null,
      }
      linger.current = Math.max(0, linger.current - dt)
      sound.tick(dt, moving)
      made.frame(moving ? dt * at.speed : over ? dt * .5 : linger.current ? dt : 0, real, moving ? Math.min(1, acc / STEP) : 1)
      drift(now)
      if (seen !== made.revision) {
        seen = made.revision
        root.current?.style.setProperty('--metre', made.metre + 'px')
        setZoomed(made.zoomed > 1.01); pin.current()
      }
      if (now - drawn > 120) { drawn = now; refresh(); if (small.current) map.draw(small.current, made) }
      if (over > 0 && now - over > 1800) { over = -1; at.finish(battle.winner === side) }
    }
    raf = requestAnimationFrame(frame)
    const wheel = (event: WheelEvent) => { const by = roll(event); if (by !== 1) made.zoomBy(by, event.offsetX, event.offsetY) }, menuless = (event: Event) => event.preventDefault()
    node.addEventListener('wheel', wheel, { passive: false }); node.addEventListener('contextmenu', menuless)
    const away = () => { if (document.hidden) { sound.dispose(); setPaused(true) } }
    document.addEventListener('visibilitychange', away)
    return () => {
      cancelAnimationFrame(raf); clearInterval(chore); observer.disconnect(); node.removeEventListener('wheel', wheel); node.removeEventListener('contextmenu', menuless)
      document.removeEventListener('visibilitychange', away); quiet.removeEventListener('change', calm)
      sound.dispose(); ear.current = null
      for (const { label } of prizes) label.remove()
      if (undo) undo()
      made.dispose(); view.current = null
      if (house.current) made.renderer.forceContextLoss()
    }
  }, [libraries, battle, aide, side, seed, say, mine, theirs])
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
        style.transform = `translate(${x.toFixed(1)}px, ${(y + Number(item.dataset.low) * metre * (deep ? .3 : 1)).toFixed(1)}px) translate(-50%, -50%)`
      }
    }
    pin.current()
  })

  // ---------------------------------------------------------------- orders
  /** Reports a refused order, or shows an accepted one even while the armies stand still. */
  function order(outcome: Outcome): boolean {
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
  const close = () => { setPick(null); setMenu(false); setChoice(null); ghost.current = null }
  const select = (next: Pick) => { close(); setAim(null); setPick(next); playGameSound('action') }
  const toggleMenu = () => { const open = !menu; close(); setAim(null); setMenu(open); playGameSound('action') }
  function choose(def: BuildDef | null) { if (def) look('chief'); setChoice(def); ghost.current = def && suggest(battle, side, def); if (def) playGameSound('action') }
  // A building goes into the own base, so the field shows the base next to the menu.
  useLayoutEffect(() => {
    const v = view.current, node = canvas.current, panel = root.current?.querySelector<HTMLElement>('.sc-sheet')
    if (!choice || !v || !node || !panel) return
    const { over, under, left } = bars.current, right = node.clientWidth, bottom = node.clientHeight - under, { offsetLeft: x, offsetTop: y, offsetWidth: wide, offsetHeight: high } = panel
    v.seek(own.core.x, own.core.y, zoneOf(battle, side), [[left, over, x, bottom], [x + wide, over, right, bottom], [left, over, right, y], [left, y + high, right, bottom]])
  }, [choice])
  function raise(x?: number, y?: number) {
    if (choice && order(battle.build(side, choice.id, x, y))) ghost.current = suggest(battle, side, choice)
  }
  /** Right away at the thickest crowd, or at a spot of one's own when `careful`. */
  function tactic(id: string, careful = false) {
    const state = own.tactics.find(o => o.def.id === id)
    if (!state) return
    if (state.charge < 1 || !careful || !state.def.area) { if (order(battle.cast(side, id))) linger.current = 1.4; return }
    close()
    const crowd = battle.crowd.densest(side, own.core.x, own.core.y, 999)
    spot.current = crowd ? [crowd[0], crowd[1]] : battle.field.at(battle.front)
    setAim(aim === id ? null : id)
  }
  function strike() {
    if (!aim || !spot.current) return
    if (order(battle.cast(side, aim, spot.current[0], spot.current[1]))) { linger.current = 1.4; setAim(null) }
  }
  /** A finger that slides from a tactic onto the field picks the spot itself. */
  function drawTactic(id: string, event: PointerEvent<HTMLElement>) {
    const state = own.tactics.find(o => o.def.id === id), node = canvas.current
    if (!state?.def.area || state.charge < 1 || !node || !sending) return
    const from = [event.clientX, event.clientY]
    let drawing = false
    const at = (e: globalThis.PointerEvent) => { const box = node.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top] as const }
    const onField = (e: globalThis.PointerEvent) => !document.elementFromPoint(e.clientX, e.clientY)?.closest('.sc-dock, .sc-top')
    const move = (e: globalThis.PointerEvent) => {
      if (!drawing && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 16) return
      if (!drawing) { drawing = true; close(); setAim(id) }
      spot.current = view.current?.unproject(...at(e)) ?? null
    }
    const end = (e: globalThis.PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end)
      if (!drawing) return
      setAim(null)
      if (e.type === 'pointerup' && onField(e) && spot.current && order(battle.cast(side, id, spot.current[0], spot.current[1]))) linger.current = 1.4
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end)
  }
  const resort = () => { if (order(battle.resort(side))) { linger.current = 1.6; home() } }
  function hand(which: keyof Duties | 'all') {
    const next = which === 'all' ? { base: !watching, sites: !watching, tactics: !watching } : { ...duties, [which]: !duties[which] }
    Object.assign(aide.duties, next); setDuties(next); writeSave({ duties: next }); playGameSound(which === 'all' && !watching ? 'horn' : 'activate')
    if (lesson && !lesson.done && steps === TIPS) endTips()
  }
  function endTips() { setTip(-1); writeSave({ taught: true }) }
  function goOn() { if (tip < steps.length - 1) setTip(tip + 1); else endTips() }
  function knock() {
    if (!sending || ++knocks.current % KNOCKS) return
    battle.chest(side, CHEST); order(null); linger.current = 2
    say(zh ? `藏宝打开了：晶矿 +${CHEST}` : `A hidden chest: +${CHEST} crystals`, 'good')
  }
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
  /** Looks at the spot on the small map that is under the finger. */
  function glance(event: PointerEvent<HTMLCanvasElement>) {
    const v = view.current!, box = event.currentTarget.getBoundingClientRect(), share = (at: number, size: number) => Math.max(0, Math.min(1, at / size))
    if (!flight) v.lookAt(...new Minimap(battle).where(share(event.clientX - box.left, box.width), share(event.clientY - box.top, box.height), v.turn))
  }
  const cycleSpeed = () => { const next = speed >= 3 ? 1 : speed + 1; setSpeed(next); writeSave({ speed: next }) }
  function begin() {
    // The difficulty can change up to this moment, the field behind the card stays the same.
    const rival = battle.sides[foe], doctrine = link?.general.doctrine ?? spec?.doctrine ?? DOCTRINES[seed % DOCTRINES.length]
    begun.current = true
    if (!spec && !link) { rival.gold = band.gold; rival.eco = band.eco }
    general.current ??= new Commander(battle, foe, { wit: spec?.wit ?? band.wit, doctrine, seed })
    onStart(); home(); whenAudible(() => ear.current?.play('start'))
    // The orders sit at the bottom of the field, so all of it has to be in sight.
    if (root.current!.getBoundingClientRect().bottom > innerHeight) root.current!.scrollIntoView({ block: 'end', behavior: 'smooth' })
    if (tip < 0 && !spec) say((zh ? '对手打法：' : 'The enemy plays ') + doctrine.name[locale] + (zh ? '。' : '. ') + doctrine.tip[locale])
  }
  // A rematch starts without the card.
  const beginNow = useRef(begin)
  useEffect(() => { beginNow.current = begin })
  const begun = useRef(!!link?.resumed)
  useEffect(() => { if (started && ready && !begun.current) { begun.current = true; beginNow.current() } }, [started, ready])

  // ---------------------------------------------------------------- canvas input
  const pointers = useRef(new Map<number, { x: number; y: number }>()), drag = useRef({ moved: false, pinch: 0, zoom: 1, turning: false, angle: 0, mid: [0, 0] })
  const ground = (event: PointerEvent) => view.current!.unproject(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
  function under(x: number, y: number): Pick {
    let hit: Struct | null = null, near = 1.1
    for (const s of battle.structs) if (s.kind !== 'turret') { const d = battle.gap(s, x, y); if (d < near) { near = d; hit = s } }
    if (hit) return { kind: 'struct', id: hit.id }
    const place = battle.contest.sites.find(o => Math.hypot(o.x - x, o.y - y) < RING + 1)
    if (place) return { kind: 'site', index: place.index }
    // Tall roofs are easy to hit a little above their feet.
    const [bx, by] = view.current!.behind(x, y, 3)
    for (const s of battle.structs) if (s.kind !== 'turret' && battle.gap(s, bx, by) < .4) hit = s
    return hit && { kind: 'struct', id: hit.id }
  }
  function tap(event: PointerEvent) {
    const [x, y] = ground(event)
    if (aim) { spot.current = [x, y]; strike(); return }
    if (choice) {
      if (Math.hypot(x - own.core.x, y - own.core.y) < zoneOf(battle, side) + LEEWAY) { raise(x, y); return }
      // Somewhere else on the field: the player has moved on.
      if (!under(x, y)) { order('far'); return }
    }
    const next = under(x, y)
    if (next) select(next); else if (pick || menu) close()
  }
  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!view.current) return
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
      const [gx, gy] = ground(event), near = choice && Math.hypot(gx - own.core.x, gy - own.core.y) < zoneOf(battle, side) + LEEWAY
      if (near) ghost.current = settle(battle, side, choice.r, gx, gy)
      const thing = near ? null : under(gx, gy)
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
  function released(event: MouseEvent) { if (event.detail && (event.target as HTMLElement).closest('.sc-orders button, .sc-dock button')) home() }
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
      else if (key === 'z' && battle.resortState(side) === null) resort()
      else used = false
      if (used) event.preventDefault()
      return
    }
    if (key === 'escape') { if (aim) setAim(null); else if (choice) choose(null); else if (pick || menu) { close(); home() } else setPaused(p => !p) }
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
    else if (key === 'z' && battle.resortState(side) === null) resort()
    else if (key === 'g') hand('all')
    else if (key === 'f') cycleSpeed()
    else if (key === 'c') setGuide(true)
    else if (key === 'v') look(VIEWS[(VIEWS.indexOf(watched) + 1) % VIEWS.length])
    else if (key === 'o') fly()
    else used = false
    if (used) event.preventDefault()
  }

  // ---------------------------------------------------------------- what is on screen
  const mark = sending ? lesson?.mark(battle, side, screen) : undefined
  const glow = (key: string): true | undefined => mark === key || undefined
  const desk: Desk = { battle, side, locale, sheet, glow }
  /** Panels open on the half of the screen the chosen thing is not in. */
  const away = (() => {
    const at = struct ?? site, v = view.current, node = canvas.current
    if (!at || !v || !node) return false
    const [sx, sy] = v.project(at.x, at.y)
    return v.tall ? sy < node.clientHeight * .47 : sx > node.clientWidth * .5
  })()
  /** On an upright screen the own base may lie at the bottom right, where the small map and the buttons of the views usually are. */
  const aside = !!view.current?.tall && southern
  /** Hints and messages keep to the other end of the screen from what they are about, and hints leave the own core in sight as well. */
  const below = (() => {
    const v = view.current, node = canvas.current, column = root.current?.querySelector<HTMLElement>('.sc-side'), about = lesson?.at?.(battle, side) ?? own.core, usual = about.y < H * .56
    if (v?.tall) return false
    if (!v || !node || !column || !lesson) return usual
    const card = column.querySelector<HTMLElement>('.sc-coach'), reach = (card?.offsetHeight ?? 64) + 34, left = column.offsetLeft - 26, right = left + column.offsetWidth + 52
    // What the card would hide at either end; what the hint speaks of weighs more than the core.
    const hidden = (low: boolean) => [about, own.core].reduce((sum, at, k) => { const [x, y] = v.project(at.x, at.y); return sum + (x > left && x < right && (low ? y > node.clientHeight - bars.current.under - reach : y < bars.current.over + reach) ? 2 - k : 0) }, 0)
    const above = hidden(false), under = hidden(true), stay = perch.current.hint === lesson ? perch.current.low : usual, low = above === under ? stay : under < above
    perch.current = { hint: lesson, low }
    return low
  })()
  /** Whether a spot lies in the lower part of the screen. */
  const low = (x: number, y: number) => (view.current?.project(x, y)[1] ?? 0) > (canvas.current?.clientHeight ?? 0) * .52
  const wake = (key: string, name: string) => ({ type: 'button' as const, 'aria-label': name, 'data-glow': glow(key) })
  const sent = (index: number) => battle.contest.raids.filter(raid => raid.side === side && raid.site === index)

  return <section ref={root} className="star-claw" data-testid="star-claw" tabIndex={-1} data-side={side} data-aiming={aim ? true : undefined} data-flying={flight ? true : undefined} aria-label={zh ? '星爪军团战场' : 'Star Claw Legion battlefield'} onKeyDown={keys} onKeyUp={event => { if (event.key.startsWith('Arrow')) steer(event) }} onClick={released} onFocus={event => { held.current = event.target as HTMLElement as HTMLButtonElement }} onBlur={left}>
    <canvas ref={canvas} className="sc-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setHover(-1)} onPointerCancel={event => { pointers.current.delete(event.pointerId); drag.current.pinch = 0 }} aria-hidden="true" />
    {broken && <p className="sc-broken" role="alert">{zh ? '3D 画面没能启动。请刷新页面，或换一台设备试试。' : 'The 3D picture could not start. Reload the page or try another device.'}</p>}
    <div className="sc-floats" ref={floats} aria-hidden="true" />
    {/* The canvas does the hit tests, so dragging works everywhere; these are for the eye and the keyboard. */}
    <div className="sc-marks" ref={marks} hidden={!sending || !!aim}>
      {battle.contest.sites.map(o => {
        const mine = o.owner === side, raids = sent(o.index), gathering = raids.find(raid => !raid.marching), marching = raids.filter(raid => raid.marching).reduce((sum, raid) => sum + raid.force, 0), hunted = battle.contest.hunts[side].includes(o.index)
        // Yields of a place nobody holds are those of its first level: that is what the next owner gets.
        const gives = o.def.gives[(o.owner === NEUTRAL ? 1 : o.level) - 1][locale]
        const status = gathering ? `${Math.round(gathering.force)}/${gathering.wanted}` : marching >= 3 ? String(Math.round(marching)) : ''
        return <button key={'site' + o.index} {...wake('site:' + o.index, `${o.def.name[locale]}${zh ? '，兵力 ' : ', strength '}${strengthOf(o)}`)} className="sc-mark" data-x={o.x} data-y={o.y} data-low={4.6} data-owner={o.owner === NEUTRAL ? 'nobody' : mine ? 'mine' : 'foe'} data-open={site === o || undefined} data-hot={mine && battle.time < o.hotAt + 1.5 || undefined}
          onClick={() => select({ kind: 'site', index: o.index })}>
          <span><Glyph name={siteGlyph(o.def.id)} size={14} /><b>{strengthOf(o)}</b>{o.level > 1 && <i aria-hidden="true">{'▴'.repeat(o.level - 1)}</i>}</span>
          {hover === o.index && site !== o && <small data-above={low(o.x, o.y) || undefined}><b>{o.def.name[locale]}</b>{gives}</small>}
          {(status || hunted) && <em data-marching={!gathering && !!marching || undefined}><Glyph name={gathering ? 'flag' : 'march'} size={12} />{status || (zh ? '争夺中' : 'Fighting')}</em>}
        </button>
      })}
      {battle.structs.filter(s => s.side === side && s.kind !== 'turret').map(s => {
        const price = battle.upgradePrice(s), able = price !== null && own.gold >= price && (!s.def || own.core.level >= s.level)
        return <button key={s.id} {...wake(!s.def ? 'core' : s.def.troops ? 'camps' : s.def.research ? 'halls' : 'towers', `${s.def?.name[locale] ?? own.race.core.name[locale]}${zh ? `，${s.level} 级` : `, level ${s.level}`}`)} className="sc-mark sc-own" data-x={s.x} data-y={s.y} data-low={0} data-open={struct === s || undefined} style={{ '--r': s.r } as CSSProperties} onClick={() => select({ kind: 'struct', id: s.id })}>
          {s.project && <i className="sc-ring" style={{ '--done': 1 - s.project.left / s.project.total } as CSSProperties} />}
          {able && <em className="sc-able"><Glyph name="up" size={14} /></em>}
        </button>
      })}
    </div>
    <div className="sc-top"><Score {...desk} onKnock={knock} /><Orders locale={locale} glow={glow} speed={speed} paused={paused} duties={duties} onDuty={hand} onSpeed={cycleSpeed} onPause={() => setPaused(p => !p)} onGuide={() => setGuide(true)} /></div>
    {sending && !aim && <Brink battle={battle} side={side} locale={locale} onResort={resort} />}
    <Dock {...desk} building={menu} aiming={aim} onBuild={toggleMenu} onTactic={tactic} onAim={drawTactic} />
    <div className="sc-side" data-below={below || undefined}>
      {sending && lesson && <div className="sc-coach" role="status"><small>{tip + 1} / {steps.length}</small><p>{lesson.text(battle, side)[locale]}</p>
        <div>{!lesson.done && <button type="button" onClick={() => { goOn(); home() }}>{zh ? '知道了' : 'Got it'}</button>}<button type="button" className="sc-skip" onClick={() => { endTips(); home() }} hidden={!lesson.done && tip === steps.length - 1}>{zh ? '跳过提示' : 'Skip the hints'}</button></div></div>}
      <div className="sc-toasts" role="status">{sending && (duties.base || duties.sites || duties.tactics) && <p className="sc-deed" aria-live="off"><Glyph name="robot" size={16} /><b>{zh ? 'AI 托管' : 'AI steward'}</b>{deedText(aide.deed, locale)}</p>}
        {toasts.map(t => <p key={t.id} data-tone={t.tone}>{t.text}</p>)}</div>
    </div>
    {sending && link?.goal?.()}
    {sending && paused && !guide && battle.winner === null && link?.pause(() => { setPaused(false); home() })}
    {sending && paused && !guide && !link && <PauseBar locale={locale} onResume={() => { setPaused(false); home() }} onAgain={onAgain} onSetup={spec ? undefined : onSetup} />}
    {aim && <div className="sc-aim"><span>{zh ? '点选「' + tacticById.get(aim)!.name.zh + '」的落点' : 'Pick a spot for ' + tacticById.get(aim)!.name.en}</span><button type="button" onClick={() => setAim(null)}>{zh ? '取消' : 'Cancel'}</button></div>}
    {sending && <div className="sc-corner" data-aside={aside || undefined}>
      {(zoomed || watched !== 'chief' || flight) && <div className="sc-wide"><canvas ref={small} width={MAP_SIZE[0]} height={MAP_SIZE[1]} aria-hidden="true" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); glance(event) }} onPointerMove={event => { if (event.buttons) glance(event) }} />
        <button type="button" title={watched === 'chief' ? zh ? '看全图' : 'Whole field' : zh ? '回指挥视角' : 'Command view'} onClick={() => { if (watched === 'chief') view.current?.zoomTo(1); else look('chief') }}><Glyph name={watched === 'chief' ? 'map' : 'chief'} size={16} />{watched === 'chief' ? zh ? '看全图' : 'Whole field' : zh ? '回指挥视角' : 'Command view'}</button></div>}
      <Views locale={locale} glow={glow} view={watched} onView={look} onFly={fly} /></div>}
    {watched === 'follow' && !flight && sending && <Star battle={battle} index={view.current!.pilot.following ? view.current!.pilot.star : -1} locale={locale} onNext={() => look('follow')} />}
    {flight && <Flying battle={battle} side={side} locale={locale} sight={view.current!.pilot.sight} done={view.current!.pilot.done} sights={flight.round.sights.map(o => ({ at: o.at / (flight.round.x.length - 1), what: o.what }))} swift={flight.swift} onLand={land} onSwift={factor => { view.current!.pilot.hurry(factor); refresh() }} />}
    {sending && menu && <BuildMenu {...desk} away={false} choice={choice} onChoose={choose} onAuto={() => raise()} onClose={close} />}
    {sending && struct && <StructSheet key={struct.id} {...desk} struct={struct} away={away} onClose={close} onUpgrade={() => { order(battle.upgrade(struct)) }} onDedicate={special => { if (order(battle.dedicate(struct, special))) playGameSound('activate') }}
      onResearch={id => { if (order(battle.research(struct, id))) playGameSound('activate') }} onSell={() => { if (order(battle.sell(struct))) close() }} />}
    {sending && site && <SiteSheet key={'site' + site.index} {...desk} site={site} away={away} onClose={close} onSend={force => { order(battle.contest.send(side, site.index, force)) }} onLaunch={(raid: Raid) => { order(battle.contest.launch(raid)) }} onRecall={raid => { order(battle.contest.recall(raid)) }}
      onHunt={() => { order(battle.contest.hunt(side, site.index)) }} onFortify={() => { order(battle.contest.fortify(side, site.index)) }} onKeep={keep => { if (order(battle.contest.setKeep(side, site.index, keep))) playGameSound('activate') }} />}
    {!started && spec && <LevelCard level={spec} locale={locale} sheet={sheet} best={readSave().levels[spec.n]} ready={ready} onStart={begin} />}
    {!started && !spec && <StartCard setup={setup} locale={locale} best={readSave().best[setup.band]} ready={ready} layout={seed % LAYOUTS} onChange={onChange} onStart={begin} onShuffle={onSetup} />}
    {link && !ready && !broken && <p className="sc-broken" role="status">{zh ? '正在布置战场' : 'Setting up the field'}</p>}
    {verdict && <ResultCard battle={battle} side={side} locale={locale} level={spec} title={spec?.name[locale] ?? band.name[locale]} verdict={verdict} nextHref={nextHref} onAgain={onAgain} onSetup={spec ? undefined : onSetup} />}
    {guide && <Guide battle={battle} side={side} locale={locale} sheet={sheet} onClose={() => setGuide(false)} />}
  </section>
}
