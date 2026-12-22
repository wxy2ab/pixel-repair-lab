// Horde Rush: thousands of runners storm the magic core, and everything the defenders train runs out to meet them. This file
// ties the battle, the picture, the hands and the sound together; the rules live in engine.ts, the drawing in render.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import { playGameSound } from '../../challengeSound'
import { gamePoint, gameRect } from '../gameGeometry'
import { AUTO_MODES, Autopilot, type AutoMode } from './autopilot'
import { NEWS, STRUCK, cues, type Cue } from './cues'
import { Din } from './din'
import { Battle, DT } from './engine'
import type { Point } from './ground'
import { Glyph } from './icons'
import { LESSONS, nothingSeen, pointAt } from './lessons'
import { FIELDS, TIERS, endlessDef, headcount, lasts, levelDef } from './levels'
import { MiniMap } from './minimap'
import type { Shapes } from './models'
import { AutoButton, AutoPanel, BuildingPanel, Dock, Face, Forces, TABS, WallPanel, clock, look, sameTool, wares, type Acts, type Tab, type Tool, type Ui, type Ware } from './panels'
import { COLUMNS, ROWS, lookOf } from './portraits'
import { View } from './render'
import { clamp } from './rng'
import { dropBattle, keepBattle, keptBattle, noteRecord, readAuto, readPrefs, readRecords, writeAuto, writePrefs, type Best } from './save'
import shapes from './sculpts.generated.json'
import type { Noise } from './sounds'
import { MINE_PLANS, RESEARCH_BY_ID, WALLS, WALL_PLANS, isTower, planOf, towerStats } from './tech'
import { COUNTER, FINGERS, HOW, KEYS, SAY, TEXT } from './text'
import type { FoeKind, Text } from './types'
import { UNITS, worth } from './units'
import { doomed } from './wrath'
import './horde-rush.css'

type Overlay = 'start' | 'pause' | 'won' | 'lost' | null
type Pick = { do: 'building' | 'wall'; id: number } | { do: 'auto' } | null
/** Where a tool is held over the field. `set` means a finger has put it down and it waits for the tick; a to b is a drawn line. */
interface Hold { x: number; z: number; set: boolean; a?: Point; b?: Point }
interface Aim { text: Text; extra?: Text; tone: 'idle' | 'clear' | 'detour' | 'crushed' | 'no'; ok: boolean; set: boolean }
interface Banner { id: number; title: Text; sub?: string; tone?: 'boss' }

const STEP_CAP = 14, SECRET_TAPS = 11, HERO_KEYS: { [key: string]: [number, number] } = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] }
const PAN_KEYS: { [key: string]: [number, number] } = { arrowup: [0, 1], arrowleft: [1, 0], arrowdown: [0, -1], arrowright: [-1, 0] }
const SHEET = { '--hr-sheet': `${COLUMNS * 100}% ${ROWS * 100}%` } as CSSProperties

export default function HordeRush({ locale, level, onComplete, nextHref }: { locale: Locale; level?: number; onComplete?: () => void; nextHref?: string }) {
  const zh = locale === 'zh', L = useCallback((t: Text) => t[locale], [locale])
  const [field, setField] = useState(() => readPrefs().field), [session, setSession] = useState(0)
  const def = useMemo(() => (level ? levelDef(level) : endlessDef(field)), [level, field])
  const place = level ? String(level) : 'free-' + field, lesson = level && def.tier === 0 ? LESSONS[level - 1] : null

  const canvasRef = useRef<HTMLCanvasElement>(null), mapRef = useRef<HTMLCanvasElement>(null), pinRef = useRef<HTMLDivElement>(null), hurtRef = useRef<HTMLDivElement>(null)
  const battleRef = useRef<Battle | null>(null), viewRef = useRef<View | null>(null), dinRef = useRef<Din | null>(null), pilotRef = useRef<Autopilot | null>(null)
  const completed = useRef(onComplete), tongue = useRef(locale)
  useEffect(() => { completed.current = onComplete; tongue.current = locale }, [onComplete, locale])

  const [overlay, setOverlayState] = useState<Overlay>('start'), overlayRef = useRef<Overlay>('start')
  const setOverlay = useCallback((o: Overlay) => { overlayRef.current = o; setOverlayState(o) }, [])
  const [ui, setUi] = useState<Ui | null>(null), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [sheet, setSheet] = useState(''), [resumed, setResumed] = useState(false)
  const [tab, setTab] = useState<Tab>('towers'), [hint, setHint] = useState<Ware | null>(null), [folded, setFolded] = useState(() => readPrefs().fold)
  const [tool, setToolState] = useState<Tool | null>(null), toolRef = useRef<Tool | null>(null), holdRef = useRef<Hold | null>(null)
  const [aim, setAimState] = useState<Aim | null>(null), aimKey = useRef('')
  const [pick, setPickState] = useState<Pick>(null), pickRef = useRef<Pick>(null)
  const [speed, setSpeedState] = useState(() => readPrefs().speed), speedRef = useRef(speed)
  const [roads, setRoads] = useState(false), roadsRef = useRef(false), [follow, setFollow] = useState(false), [mapOn, setMapOn] = useState(() => readPrefs().map)
  const [auto, setAutoState] = useState<AutoMode>(readAuto), autoRef = useRef(auto)
  const [banner, setBanner] = useState<Banner | null>(null), [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [step, setStep] = useState(0), stepRef = useRef(-1), leapRef = useRef(0), seenRef = useRef(nothingSeen()), [record, setRecord] = useState<Best | undefined>(() => readRecords()[place])
  const [best, setBest] = useState(false), crystalTaps = useRef(0)

  const setTool = useCallback((t: Tool | null) => { toolRef.current = t; holdRef.current = null; setToolState(t); if (t) { pickRef.current = null; setPickState(null) } }, [])
  const setPick = useCallback((p: Pick) => { pickRef.current = p; setPickState(p) }, [])
  const say = useCallback((t: Text | string, long = false) => setToast({ id: performance.now() + (long ? .5 : 0), text: typeof t === 'string' ? t : t[tongue.current] }), [])
  const refresh = useCallback(() => { const b = battleRef.current; if (b) setUi(look(b)) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.text.length > 24 ? 4200 : 1900); return () => clearTimeout(t) }, [toast])
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2600); return () => clearTimeout(t) }, [banner])

  // ---- one battle ------------------------------------------------------------------------------------------------------

  useEffect(() => {
    const canvas = canvasRef.current!, kept = lesson ? null : keptBattle(place, def)
    let battle: Battle, view: View, map: MiniMap | null = null
    try { battle = kept ? Battle.unpack(def, kept) : new Battle(def) } catch { dropBattle(place); battle = new Battle(def) }
    const din = dinRef.current = new Din()
    try {
      view = new View(canvas, battle, shapes as unknown as Shapes)
      void view.portraits().then(url => setSheet(url))
      view.warm()
      if (mapRef.current) map = new MiniMap(mapRef.current, battle, view.land)
    } catch { setFailed(true); return }
    battleRef.current = battle
    viewRef.current = view
    const pilot = pilotRef.current = new Autopilot(battle, { taste: session })
    pilot.lead(autoRef.current)
    setResumed(battle.phase === 'playing'); setReady(true); setTool(null); setPick(null); setBanner(null); setToast(null); setStep(0); setBest(false); setRecord(readRecords()[place])
    setTab('towers')
    setUi(look(battle))
    stepRef.current = -1
    leapRef.current = lesson && autoRef.current === 'all' ? lesson.steps.length : 0
    crystalTaps.current = 0
    seenRef.current = nothingSeen()
    const size = () => view.resize(canvas.clientWidth, canvas.clientHeight), observer = new ResizeObserver(size)
    size()
    observer.observe(canvas)
    const { core, gates } = battle.map, tall = canvas.clientHeight > canvas.clientWidth
    view.jump(core.x, core.z - (tall ? 12 : 9), tall ? 66 : 54)

    let raf = 0, last = performance.now(), acc = 0, told = 0, mapped = 0, pinned = 0, ended = 0, entered = 0, pin: Point | null = null, hurtAt = 0, warnedAt = -1e9, walkX = 0, walkZ = 0
    const keep = () => { if (!lesson && battle.phase === 'playing' && battle.wave > 0) keepBattle(place, battle) }

    /** How hard the fighting is, and ruins that burn on. Both are only for the ear. */
    let fray = 0
    const embers: { x: number; z: number; left: number }[] = []
    /** Turns what has just happened into sound, banners and messages, before the picture takes the events. */
    const hear = (now: number, dt: number) => {
      const { centre } = view, near = (x: number, z: number) => clamp(1.3 - Math.hypot(x - centre.x, z - centre.z) / (centre.dist * .85), .1, 1)
      // Of each sound only the loudest is played: nobody can tell two of them apart that come with the same picture.
      const due = new Map<Noise, { loud: number; x: number; pitch: number }>(), side = (x: number) => clamp((x - centre.x) / (centre.dist * .6), -.8, .8)
      const call = ([noise, loud = 1, pitch = 1, wait = 0]: Cue, k: number, x: number) => {
        if (wait) din.play(noise, loud * k, side(x), pitch, wait)
        else if (!(due.get(noise)?.loud! >= loud * k)) due.set(noise, { loud: loud * k, x, pitch })
      }
      let clashes = 0
      for (const e of battle.fx) {
        const loud = near(e.x, e.z), pace = e.k === 'won' ? 1 : speedRef.current
        for (const [noise, much, pitch, wait = 0] of cues(e)) call([noise, much, pitch, wait / pace], NEWS.has(e.k) ? Math.max(.75, loud) : loud, e.x)
        switch (e.k) {
          case 'die': if (e.n === 0) { clashes += loud; call(['clash'], loud, e.x) } else if (e.n === 2) call(['sizzle'], loud, e.x); break
          case 'boom': if (e.kind?.startsWith('mine')) seenRef.current.events.add('mineboom'); break
          case 'sell': playGameSound('coin'); break
          case 'study': playGameSound('scan'); break
          case 'mine': playGameSound('activate'); break
          case 'learnt': { const r = RESEARCH_BY_ID.get(e.kind ?? ''); if (r) say(r.unlocks ? SAY.opened(r.name) : SAY.learnt(r.name)); break }
          case 'wreck': embers.push({ x: e.x, z: e.z, left: 5 }); break
          case 'ruin': { const { name } = planOf(e.kind as never); say(e.by ? SAY.razed(name, UNITS[e.by].name) : SAY.ruin(name)); embers.push({ x: e.x, z: e.z, left: 7 }); break }
          case 'herofall': say(TEXT.heroFell); playGameSound('lose'); break
          case 'heroback': if (battle.clock > 1) say(TEXT.heroBack); break
          case 'poor': if (!pilot.leadsHero) { say(TEXT.poor); playGameSound('blocked') } break
          case 'corehit': if (now - hurtAt > 420) { hurtAt = now; playGameSound('leak'); hurtRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }) } break
          case 'wave': {
            const kinds = battle.coming(battle.wave - 1), boss = kinds[0] && worth(UNITS[kinds[0].kind]) > 500, final = battle.wave === def.waves.length
            setBanner({ id: now, title: final ? TEXT.lastWave : SAY.wave(battle.wave), sub: kinds.slice(0, 3).map(k => `${UNITS[k.kind].name[tongue.current]} ×${k.count}`).join(' · '), tone: boss || final ? 'boss' : undefined })
            if (boss) call(['roar', 1.1, .8, 1.5], 1, e.x)
            if (battle.wave > 1) keep()
            break
          }
          case 'won': case 'lost': {
            ended = now
            const won = e.k === 'won', was = readRecords()[place], now2 = { stars: battle.stars, slain: battle.tally.slain, wave: battle.wave }
            dropBattle(place)
            if (won || def.endless) { const all = noteRecord(place, now2); setRecord(all); setBest(!was || (def.endless ? battle.wave > was.wave : battle.stars > was.stars)) }
            playGameSound(won ? 'win' : 'lose')
            setTool(null); setPick(null)
            if (won) completed.current?.()
            setTimeout(() => { if (battleRef.current === battle) setOverlay(won ? 'won' : 'lost') }, won ? 1500 : 2100)
          }
        }
        if (e.k !== 'die' && e.k !== 'shoot') seenRef.current.events.add(e.k)
      }
      // Not while the game is held: then nobody strikes, and nothing burns.
      const on = overlayRef.current === null, playing = on && battle.phase === 'playing'
      let hack = 0, fire = 0
      if (playing) for (const w of battle.walls) if (w.hurt < .1) { const loud = near(w.x, w.z); hack = Math.max(hack, loud); call([STRUCK[w.grade]], loud, w.x) }
      for (const [noise, { loud, x, pitch }] of due) din.play(noise, loud, side(x), pitch)
      for (const p of battle.pools) if (p.kind === 'fire') fire += near(p.x, p.z) * p.r * .16
      for (let i = embers.length - 1; i >= 0; i--) { const o = embers[i]; if (on) o.left -= dt * speedRef.current; if (o.left <= 0) embers.splice(i, 1); else fire += near(o.x, o.z) * .3 }
      fray = fray * Math.exp(-dt * 2.2) + clashes
      const { count } = battle.crowd, all = Math.max(1, count[0] + count[1] + count[2] + count[3]), seen = view.crowd.seen / all
      // The fireworks and the last crash are heard to the end, although the battle is over.
      if (ended) din.frame(now - ended < 9000)
      else din.frame(on, { feet: playing ? (seen * (count[0] + count[1]) / 700) ** .6 : 0, wings: seen * (count[2] + count[3]) / 120, fire: Math.sqrt(fire), fray: clamp(fray / 16, 0, 1) ** .7 + hack * .2 })
    }

    /** Shows what the tool in hand would do where it is held. */
    const hold = () => {
      const t = toolRef.current, h = holdRef.current, w = view.works
      w.ghost = null; w.planned = []; w.trap = null
      if (!t) { if (aimKey.current) { aimKey.current = ''; setAimState(null) } return }
      let next: Aim
      if (t.do === 'build') {
        next = { text: TEXT.aimBuild, tone: 'idle', ok: false, set: false }
        if (h) {
          const p = battle.snap(h.x, h.z), can = battle.canPlace(t.kind, p.x, p.z), way = can.ok ? battle.foresee(t.kind, p.x, p.z) : 'no'
          w.ghost = { kind: t.kind, ...p, state: way, turn: battle.doorSide({ ...p, half: planOf(t.kind).size / 2 }), range: isTower(t.kind) ? towerStats(t.kind, 1, 0, [], battle.studies).range : 0 }
          seenRef.current.ghosts.add(way)
          next = { text: way === 'no' ? TEXT.why[can.why!] : TEXT[way], tone: way, ok: can.ok && battle.gold >= planOf(t.kind).cost, set: h.set }
          if (can.ok && !next.ok) next.extra = TEXT.noGold
        }
      } else if (t.do === 'wall') {
        const grade = WALLS.indexOf(t.wall), price = battle.wallPrice(grade)
        next = { text: TEXT.aimWall, tone: 'idle', ok: false, set: false }
        if (h) {
          const [a, b] = h.a && h.b ? [h.a, h.b] : battle.spanWall(h.x, h.z), work = battle.planWall(a, b, grade)
          const dam = battle.dams(a, b), tone = dam.ways && !dam.gaps ? 'clear' : 'detour'
          w.planned = work.map((p, i) => ({ ...(p as { x: number; z: number; c: number; s: number }), state: battle.gold < price * (i + 1) ? 'no' : tone }))
          w.plannedGrade = grade
          next = work.length ? { text: SAY.pieces(work.length, work.length * price), extra: SAY.dams(dam, battle.roads.length), tone: battle.gold < price ? 'no' : tone, ok: battle.gold >= price && battle.hero.i >= 0, set: h.set } : { text: battle.walls.length >= battle.wallLimit ? TEXT.wallLimit : TEXT.wallBad, tone: 'no', ok: false, set: h.set }
          if (battle.gold < price) next.extra = TEXT.noGold
          if (battle.hero.i < 0) next.extra = TEXT.heroAway
        }
      } else {
        const left = battle.mineLimit - battle.mines.length - battle.hero.work.filter(k => k.do === 'mine').length
        next = { text: TEXT.aimMine, extra: SAY.minesLeft(Math.max(0, left)), tone: 'idle', ok: false, set: false }
        if (h) {
          const g = battle.map.ground, fits = g.inside(h.x, h.z) && g.clearAt(h.x, h.z) >= .3 && !g.occ[g.cell(h.x, h.z)], rich = battle.gold >= MINE_PLANS[t.mine].cost, ok = fits && left > 0 && rich && battle.hero.i >= 0
          w.trap = { kind: t.mine, x: h.x, z: h.z, ok }
          next = { text: !fits ? TEXT.mineBad : left <= 0 ? TEXT.mineLimit : !rich ? TEXT.noGold : battle.hero.i < 0 ? TEXT.heroAway : MINE_PLANS[t.mine].about, extra: SAY.minesLeft(Math.max(0, left)), tone: ok ? 'clear' : 'no', ok, set: h.set }
        }
      }
      const key = JSON.stringify(next)
      if (key !== aimKey.current) { aimKey.current = key; setAimState(next) }
    }

    /** Moves the lesson on and points at what it is about. */
    const teach = (now: number) => {
      if (!lesson || overlayRef.current) { if (pinRef.current) pinRef.current.hidden = true; return }
      const { steps } = lesson
      let i = Math.max(0, stepRef.current, leapRef.current)
      while (i < steps.length && steps[i].until?.(battle, seenRef.current) && (i !== stepRef.current || now - entered > 900)) i++
      if (i !== stepRef.current) {
        stepRef.current = i
        entered = now
        setStep(i)
        const s = steps[i]
        if (!s?.hold) battle.start()
        pin = s?.pin?.(battle) ?? null
        pinned = now
        if (i === 0) { const at = pointAt(s, battle), home = TABS.find(t => wares(battle, t).some(w => w.id === at)); if (home) { setTab(home); setFolded(false) } }
        if (s?.look === 'gate') view.focus(gates[0].x, 5, 50)
        else if (s?.look === 'core') view.focus(core.x, core.z - 8, 50)
        else if (s?.look === 'hero' && battle.hero.i >= 0) view.focus(battle.crowd.x[battle.hero.i], battle.crowd.z[battle.hero.i] - 3, 38)
        else if (s?.look === 'pin' && pin) view.focus(pin.x, pin.z, 46)
        else if (pin) {
          // The arrow must not end up under the coach's card or the buttons.
          const at = view.spot(pin.x, 0, pin.z), w = canvas.clientWidth, h = canvas.clientHeight
          if (at.x < w * .16 || at.x > w * .84 || at.y < h * .3 || at.y > h * .72) view.focus(pin.x, pin.z, view.centre.dist)
        }
      }
      const s = steps[i]
      if (s?.pin && now - pinned > 450) { pinned = now; pin = s.pin(battle) }
      const el = pinRef.current
      if (!el) return
      // A place to build on is marked on the ground itself, so that a tap on the mark lands right; anything standing there from above.
      const at = s?.pin && pin ? view.spot(pin.x, pointAt(s, battle) ? 0 : 2.6, pin.z) : null
      el.hidden = !at?.seen
      if (at?.seen) el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(.1, Math.max(0, now - last) / 1000), running = overlayRef.current === null && (battle.phase === 'playing' || battle.phase === 'ready')
      last = now
      const k = keysRef.current
      if (!overlayRef.current) {
        let px = 0, pz = 0, cx = 0, cy = 0
        for (const key of k) { const h = HERO_KEYS[key], c = PAN_KEYS[key]; if (h) { px += h[0]; pz += h[1] } if (c) { cx += c[0]; cy += c[1] } }
        battle.hero.px = px; battle.hero.pz = pz
        if (cx || cy) { view.pan(cx * dt * 900, cy * dt * 900); seenRef.current.panned = true; setFollow(false) }
      }
      if (running) {
        acc += dt * speedRef.current
        let n = 0
        pilot.busy = !!toolRef.current
        for (; acc >= DT && n < STEP_CAP; n++) { pilot.step(DT); battle.step(); acc -= DT }
        if (acc >= DT) acc = 0
        const i = battle.hero.i
        if (i >= 0) { const x = battle.crowd.x[i], z = battle.crowd.z[i]; if (walkX) seenRef.current.walked += Math.min(1, Math.hypot(x - walkX, z - walkZ)); walkX = x; walkZ = z }
        if (i >= 0 && !pilot.leadsHero && now - warnedAt > 12_000 && doomed(battle, battle.crowd.x[i], battle.crowd.z[i], 0)) { warnedAt = now; say(TEXT.duck) }
      }
      hear(now, dt)
      hold()
      const p = pickRef.current, t = toolRef.current
      if (p?.do === 'building' && !battle.byId(p.id) || p?.do === 'wall' && !battle.walls.some(w => w.id === p.id)) setPick(null)
      view.works.selected = p?.do === 'building' ? p.id : 0
      view.showRoads = roadsRef.current || t && t.do !== 'mine' || lesson?.steps[stepRef.current]?.roads && !overlayRef.current ? 1 : 0
      view.frame(dt, running ? speedRef.current : 0, clamp(acc / DT, 0, 1), DT)
      teach(now)
      if (now - mapped > 160 && map) { mapped = now; map.draw(view.frameOnGround) }
      if (now - told > 110) { told = now; setUi(look(battle)) }
    }
    raf = requestAnimationFrame(frame)

    const pause = () => { keysRef.current.clear(); if (overlayRef.current === null && !ended) { setOverlay('pause'); keep() } }
    // With everything handed over the battle goes on while the player looks elsewhere. Out of sight the browser holds it by itself.
    const blur = () => { if (autoRef.current === 'all') keysRef.current.clear(); else pause() }
    const hidden = () => { if (document.hidden) { blur(); din.frame(false); keep() } }
    const wheel = (e: WheelEvent) => { e.preventDefault(); const at = local(canvas, e); view.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? .05 : .0016)), at.x, at.y) }
    const lift = (e: KeyboardEvent) => { keysRef.current.delete(e.key.toLowerCase()) }
    window.addEventListener('blur', blur)
    window.addEventListener('pagehide', keep)
    window.addEventListener('keyup', lift)
    document.addEventListener('visibilitychange', hidden)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      keep()
      cancelAnimationFrame(raf)
      observer.disconnect()
      window.removeEventListener('blur', blur)
      window.removeEventListener('pagehide', keep)
      window.removeEventListener('keyup', lift)
      document.removeEventListener('visibilitychange', hidden)
      canvas.removeEventListener('wheel', wheel)
      din.dispose()
      view.dispose()
      battleRef.current = null
      viewRef.current = null
      pilotRef.current = null
      setReady(false)
    }
  }, [def, lesson, place, say, session, setOverlay, setPick, setTool])

  // ---- commands --------------------------------------------------------------------------------------------------------

  const battle = battleRef.current
  const deny = (t: Text) => { say(t); playGameSound('blocked') }
  const begin = () => {
    const b = battleRef.current
    if (!b) return
    dinRef.current?.wake()
    if (!lesson) b.start()
    setOverlay(null)
    if (autoRef.current !== 'off') say(SAY.auto(autoRef.current))
    canvasRef.current?.focus({ preventScroll: true })
    // Inside a page the buttons at the bottom of the stage may lie below the fold.
    canvasRef.current?.parentElement?.scrollIntoView({ block: 'nearest' })
  }
  const restart = () => { dropBattle(place); const b = battleRef.current; if (b) b.phase = 'lost'; setOverlay('start'); setSession(n => n + 1) }
  const togglePause = () => { if (overlayRef.current === 'pause') { setOverlay(null); dinRef.current?.wake() } else if (overlayRef.current === null && battle && battle.phase !== 'won' && battle.phase !== 'lost') setOverlay('pause') }
  const callWave = () => {
    const b = battleRef.current
    if (!b || overlayRef.current) return
    if (b.phase === 'ready') { b.start(); return }
    const more = b.callWave()
    if (more) { say(SAY.bonus(more)); playGameSound('coin') }
    refresh()
  }
  /** A secret: every eleventh tap on the crystal in the corner fills the purse. */
  const tapCrystal = (e: ReactPointerEvent<HTMLElement>) => {
    const b = battleRef.current
    if (!b || e.button) return
    e.currentTarget.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.2)', offset: .55 }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })
    if (++crystalTaps.current < SECRET_TAPS) return
    crystalTaps.current = 0
    const more = b.windfall()
    if (more) { say(SAY.windfall(more)); playGameSound('coin'); refresh() }
  }
  const cycleSpeed = () => { const s = speedRef.current >= 3 ? 1 : speedRef.current + 1; speedRef.current = s; setSpeedState(s); writePrefs({ speed: s }) }
  const toggleRoads = () => { roadsRef.current = !roadsRef.current; setRoads(roadsRef.current) }
  const toggleFollow = () => { const v = viewRef.current; if (v) { v.follow = !v.follow; setFollow(v.follow) } }
  const toggleMap = () => { setMapOn(!mapOn); writePrefs({ map: !mapOn }) }
  const toggleFold = () => { setFolded(!folded); setHint(null); writePrefs({ fold: !folded }) }
  /** Hands the battle over, or a part of it. A lesson has nothing left to teach once everything is in other hands. */
  const chooseAuto = (m: AutoMode) => {
    autoRef.current = m
    setAutoState(m)
    writeAuto(m)
    pilotRef.current?.lead(m)
    if (lesson && m === 'all') leapRef.current = lesson.steps.length
    setPick(null)
    say(SAY.auto(m))
    playGameSound(m === 'off' ? 'action' : 'activate')
    canvasRef.current?.focus({ preventScroll: true })
  }
  const openAuto = () => { if (pickRef.current?.do === 'auto') setPick(null); else { setTool(null); setPick({ do: 'auto' }) } playGameSound('action') }
  const seeFront = () => {
    const b = battleRef.current, v = viewRef.current
    if (!b || !v) return
    let x = b.map.gates[0].x, z = 16, rem = Infinity
    for (const q of b.squads.list) if (!q.side && q.count && q.rem < rem) { rem = q.rem; x = q.x; z = q.z }
    v.follow = false; setFollow(false)
    v.focus(x, z, Math.min(v.centre.dist, 52))
  }
  const seeHero = () => { const b = battleRef.current, v = viewRef.current; if (b && v && b.hero.i >= 0) v.focus(b.crowd.x[b.hero.i], b.crowd.z[b.hero.i], Math.min(v.centre.dist, 40)); else say(TEXT.heroAway) }
  const takeWare = (w: Ware) => {
    if (!w.open) { deny(TEXT.locked); return }
    if (w.left !== undefined && w.left <= 0) { deny(w.tool.do === 'wall' ? TEXT.wallLimit : TEXT.mineLimit); return }
    playGameSound('pick')
    setTool(sameTool(toolRef.current, w.tool) ? null : w.tool)
  }
  /** Carries out what the tool in hand shows. */
  const commit = (again: boolean) => {
    const b = battleRef.current, t = toolRef.current, h = holdRef.current
    if (!b || !t || !h) return
    let done = false
    if (t.do === 'build') {
      const p = b.snap(h.x, h.z), can = b.canPlace(t.kind, p.x, p.z)
      if (!can.ok) { deny(TEXT.why[can.why!]); return }
      if (b.gold < planOf(t.kind).cost) { deny(TEXT.noGold); return }
      done = !!b.build(t.kind, p.x, p.z)
    } else if (t.do === 'wall') {
      const grade = WALLS.indexOf(t.wall), [a, c] = h.a && h.b ? [h.a, h.b] : b.spanWall(h.x, h.z)
      if (b.hero.i < 0) { deny(TEXT.heroAway); return }
      if (b.gold < b.wallPrice(grade)) { deny(TEXT.noGold); return }
      done = b.orderWall(a, c, grade) > 0
      if (!done) { deny(b.walls.length >= b.wallLimit ? TEXT.wallLimit : TEXT.wallBad); return }
      pilotRef.current?.yield()
      playGameSound('action')
    } else {
      if (b.hero.i < 0) { deny(TEXT.heroAway); return }
      if (b.gold < MINE_PLANS[t.mine].cost) { deny(TEXT.noGold); return }
      done = b.orderMine(h.x, h.z, t.mine)
      if (!done) { deny(b.mines.length >= b.mineLimit ? TEXT.mineLimit : TEXT.mineBad); return }
      pilotRef.current?.yield()
      playGameSound('action')
    }
    // Mines go on until the player has had enough of them; anything else is put away once it has been placed.
    if (!done) return
    if (t.do === 'mine' && b.mines.length + b.hero.work.length < b.mineLimit || again) holdRef.current = h.set ? null : h
    else setTool(null)
    refresh()
  }
  const acts: Acts = {
    upgrade: (id, calling = 0) => { const b = battleRef.current, o = b?.byId(id); if (!b || !o) return; if (b.gold < b.upgradePrice(o)) deny(TEXT.noGold); else b.upgrade(id, calling); refresh() },
    train: (id, skill) => { const b = battleRef.current; if (b && !b.train(id, skill)) deny(TEXT.noGold); refresh() },
    sell: id => { const b = battleRef.current, o = b?.byId(id); if (o) pilotRef.current?.clear(o); b?.sell(id); setPick(null); refresh() },
    study: (id, topic) => { const b = battleRef.current; if (b && !b.study(id, topic)) deny(TEXT.noGold); refresh() },
    callOff: (id, place) => { const back = battleRef.current?.callOff(id, place); if (back) { say(SAY.calledOff(back)); playGameSound('coin') } refresh() },
    raze: id => { const b = battleRef.current, w = b?.walls.find(o => o.id === id); if (w) pilotRef.current?.clear(w); b?.razeWall(id); setPick(null); playGameSound('push'); refresh() },
    close: () => setPick(null),
  }

  // ---- hands -----------------------------------------------------------------------------------------------------------

  const keysRef = useRef(new Set<string>()), pointers = useRef(new Map<number, { x: number; y: number; sx: number; sy: number; button: number; mouse: boolean }>())
  const gesture = useRef({ moved: false, pinch: 0, drag: 'pan' as 'pan' | 'ghost' | 'line', from: null as Point | null })
  const tap = (x: number, y: number, button: number, mouse: boolean, again: boolean) => {
    const b = battleRef.current, v = viewRef.current
    if (!b || !v || overlayRef.current) return
    const g = v.ground(x, y), t = toolRef.current
    if (button === 2 && t) { setTool(null); return }
    if (t) {
      if (!g) return
      const was = holdRef.current
      // A finger puts the outline down first; the tick or a second tap on the same spot carries it out.
      if (mouse || was?.set && Math.hypot(was.x - g.x, was.z - g.z) < (t.do === 'build' ? planOf(t.kind).size / 2 : 1.6)) { if (mouse) holdRef.current = { x: g.x, z: g.z, set: false }; commit(again) }
      else holdRef.current = { x: g.x, z: g.z, set: true }
      return
    }
    if (button !== 2) {
      const house = v.building(x, y)
      if (house) { setPick({ do: 'building', id: house.id }); playGameSound('action'); return }
      const wall = v.wall(x, y)
      if (wall) { setPick({ do: 'wall', id: wall.id }); playGameSound('action'); return }
      if (pickRef.current) { setPick(null); return }
    }
    if (!g) return
    if (b.hero.i < 0) { say(TEXT.heroAway); return }
    v.ping(g.x, g.z, b.moveHero(g.x, g.z))
    pilotRef.current?.yield()
    playGameSound('walk')
  }
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = local(e.currentTarget, e), v = viewRef.current, list = pointers.current, g = gesture.current, mouse = e.pointerType === 'mouse', t = toolRef.current
    dinRef.current?.wake()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.focus({ preventScroll: true })
    list.set(e.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y, button: e.button, mouse })
    if (!v) return
    if (list.size === 1) {
      g.moved = false; g.pinch = 0; g.drag = 'pan'; g.from = v.ground(p.x, p.y)
      const h = holdRef.current
      if (t?.do === 'wall' && e.button === 0) g.drag = 'line'
      else if (t && !mouse && h) { const s = v.spot(h.x, .5, h.z); if (Math.hypot(s.x - p.x, s.y - p.y) < 64) g.drag = 'ghost' }
    } else if (list.size === 2) {
      const [a, b] = [...list.values()]
      g.pinch = Math.hypot(a.x - b.x, a.y - b.y); g.moved = true; g.drag = 'pan'
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = local(e.currentTarget, e), v = viewRef.current, list = pointers.current, g = gesture.current, own = list.get(e.pointerId)
    if (!v) return
    if (!own) { if (e.pointerType === 'mouse' && toolRef.current) { const at = v.ground(p.x, p.y); holdRef.current = at && { ...at, set: false } } return }
    const dx = p.x - own.x, dy = p.y - own.y
    own.x = p.x; own.y = p.y
    if (list.size >= 2) {
      const [a, b] = [...list.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
      if (g.pinch > 0 && d > 10) { v.zoom(g.pinch / d, (a.x + b.x) / 2, (a.y + b.y) / 2); v.pan(dx / 2, dy / 2); g.pinch = d }
      return
    }
    if (!g.moved && Math.hypot(p.x - own.sx, p.y - own.sy) > (own.mouse ? 5 : 10)) {
      g.moved = true
      if (g.drag === 'pan') { v.pan(p.x - own.sx, p.y - own.sy); seenRef.current.panned = true; setFollow(false); return }
    }
    if (!g.moved) return
    const at = v.ground(p.x, p.y)
    if (g.drag === 'pan') v.pan(dx, dy)
    else if (g.drag === 'ghost' && at) holdRef.current = { ...at, set: true }
    else if (g.drag === 'line' && at && g.from) holdRef.current = { ...at, set: false, a: g.from, b: at }
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const list = pointers.current, own = list.get(e.pointerId), g = gesture.current, last = list.size === 1
    list.delete(e.pointerId)
    if (!own) return
    if (!g.moved && last) { const p = local(e.currentTarget, e); tap(p.x, p.y, own.button, own.mouse, e.shiftKey) }
    else if (g.drag === 'line' && last && holdRef.current?.a) { if (own.mouse) commit(e.shiftKey); else holdRef.current = { ...holdRef.current, set: true } }
    if (list.size < 2) g.pinch = 0
  }
  const onPointerCancel = (e: ReactPointerEvent<HTMLCanvasElement>) => { pointers.current.delete(e.pointerId); if (pointers.current.size < 2) gesture.current.pinch = 0 }
  const onKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    const target = e.target as HTMLElement, key = e.key.toLowerCase(), b = battleRef.current
    if (e.altKey || e.metaKey || e.ctrlKey || !b || target.tagName === 'SELECT') return
    if (HERO_KEYS[key] || PAN_KEYS[key]) { if (!overlayRef.current) { e.preventDefault(); keysRef.current.add(key) } return }
    const stop = () => { e.preventDefault(); e.stopPropagation() }
    if (key === ' ' || key === 'enter') {
      if (target.closest('button, a, summary')) return
      stop()
      if (e.repeat) return
      if (overlayRef.current === 'start') begin()
      else if (overlayRef.current === 'pause') togglePause()
      else if (toolRef.current && holdRef.current?.set) commit(e.shiftKey)
      else callWave()
      return
    }
    if (key === 'escape') {
      if (toolRef.current) { stop(); setTool(null) } else if (pickRef.current) { stop(); setPick(null) } else if (overlayRef.current === null || overlayRef.current === 'pause') { stop(); togglePause() }
      return
    }
    if (e.repeat || overlayRef.current && key !== 'p') return
    const tabs = TABS.filter(t => wares(b, t).length), i = tabs.indexOf(tab), p = pickRef.current
    if (key === 'p') { stop(); togglePause() }
    else if (key === 'q' || key === 'e') { stop(); setTab(tabs[(i + (key === 'q' ? tabs.length - 1 : 1)) % tabs.length]); if (folded) toggleFold() }
    else if (key === 'b') { stop(); toggleFold() }
    else if (key === 't') { stop(); openAuto() }
    else if (p?.do === 'auto' && AUTO_MODES[Number(key) - 1]) { stop(); chooseAuto(AUTO_MODES[Number(key) - 1]) }
    else if (key >= '1' && key <= '9') { const w = wares(b, tab)[Number(key) - 1]; if (w) { stop(); takeWare(w) } }
    else if (key === 'f') seeFront()
    else if (key === 'h') seeHero()
    else if (key === 'r') toggleRoads()
    else if (key === 'm') toggleMap()
    else if (key === 'g') toggleFollow()
    else if (key === '+' || key === '=') viewRef.current?.zoom(.85)
    else if (key === '-' || key === '_') viewRef.current?.zoom(1 / .85)
    else if (key === 'u' && p?.do === 'building') { const o = b.byId(p.id); if (o && b.upgradePrice(o) < Infinity && !(o.level === 4 && !o.kind.startsWith('univ') && !o.kind.startsWith('work'))) acts.upgrade(p.id) }
    else if ((key === 'x' || key === 'delete') && p && p.do !== 'auto') { if (p.do === 'building') acts.sell(p.id); else acts.raze(p.id) }
  }
  const mapGo = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const b = battleRef.current, v = viewRef.current
    if (!b || !v || e.type === 'pointermove' && !e.buttons) return
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId)
    const r = gameRect(e.currentTarget), p = gamePoint(e.currentTarget, e.clientX, e.clientY)
    setFollow(false); v.follow = false
    v.focus((p.x - r.left) / r.width * b.map.w, (p.y - r.top) / r.height * b.map.h)
  }

  // ---- picture ---------------------------------------------------------------------------------------------------------

  const house = pick?.do === 'building' ? battle?.byId(pick.id) : undefined, wall = pick?.do === 'wall' ? battle?.walls.find(w => w.id === pick.id) : undefined
  const now = lesson && step >= 0 && step < lesson.steps.length ? lesson.steps[step] : null, point = battle ? pointAt(now, battle) : undefined
  const roster = useMemo(() => { const n = new Map<FoeKind, number>(); for (const w of def.waves) for (const g of w) { n.set(g.kind, (n.get(g.kind) ?? 0) + g.count); if (g.vehicle) n.set(g.vehicle, (n.get(g.vehicle) ?? 0) + 1) } return [...n].sort((a, b) => worth(UNITS[a[0]]) - worth(UNITS[b[0]])) }, [def])
  const next = battle && ui && !ended(ui) ? battle.coming(ui.wave) : []
  const quiet = overlay !== null, total = def.waves.length
  const brief = useMemo(() => new Intl.NumberFormat(zh ? 'zh-CN' : 'en', { notation: 'compact', maximumSignificantDigits: 3 }), [zh])
  const shownHint = hint && !tool ? hint : null
  const leaks = overlay === 'lost' && battle ? Object.entries(battle.tally.leaks).sort((a, b) => b[1] * UNITS[b[0] as FoeKind].core - a[1] * UNITS[a[0] as FoeKind].core)[0] : undefined

  return <section className="horde-rush" style={{ ...SHEET, ...(sheet ? { '--hr-faces': `url("${sheet}")` } : {}) } as CSSProperties} data-testid="horde-rush" data-phase={ui?.phase ?? 'loading'} data-overlay={overlay ?? 'none'}
    data-tool={tool ? tool.do : undefined} data-wave={ui?.wave} data-gold={ui?.gold} data-core={ui?.core} data-buildings={battle?.buildings.length} data-walls={ui?.walls} data-mines={ui?.mines} data-foes={ui?.foes} data-allies={ui?.allies}
    data-step={lesson ? step : undefined} data-panel={house || wall ? '' : undefined} data-folded={folded || undefined} onKeyDown={onKeyDown} onContextMenu={e => e.preventDefault()}
    onClick={e => { if (e.detail > 0 && (e.target as HTMLElement).closest('button, .hr-crystal') && !quiet) canvasRef.current?.focus({ preventScroll: true }) }}>
    <canvas ref={canvasRef} key={place + session} className="hr-field" tabIndex={0} aria-label={L(TEXT.field)} data-holding={tool ? '' : undefined}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onLostPointerCapture={onPointerCancel}
      onPointerLeave={e => { if (e.pointerType === 'mouse' && !pointers.current.size) holdRef.current = null }} />
    <div className="hr-hurt" ref={hurtRef} aria-hidden="true" />
    <div className="hr-pin" ref={pinRef} data-testid="hr-pin" aria-hidden="true" hidden><i /></div>
    {!ready && <p className="hr-loading" role="status">{L(failed ? TEXT.noGl : TEXT.loading)}</p>}

    {ui && <header className="hr-top">
      <div className="hr-stat hr-core" title={L(TEXT.core)} aria-label={`${L(TEXT.core)} ${ui.core} / ${ui.coreMax}`} data-low={ui.core < ui.coreMax * .3 || undefined}><i className="hr-crystal" data-act="crystal" onPointerDown={tapCrystal}><Glyph name="core" size={18} fill /></i>
        <span><i style={{ width: `${ui.core / ui.coreMax * 100}%` }} /></span><b>{Math.ceil(ui.core / ui.coreMax * 100)}%</b></div>
      <div className="hr-stat hr-gold" title={L(TEXT.gold)} aria-label={`${L(TEXT.gold)} ${ui.gold}`}><Glyph name="coin" size={18} fill /><b>{ui.gold}</b>{ui.gold >= 1e5 && <b>{brief.format(ui.gold)}</b>}</div>
      <div className="hr-stat hr-wave" title={L(TEXT.wave)}><Glyph name="flag" size={18} /><b>{ui.wave}</b>{!def.endless && <small>/{total}</small>}</div>
      {!quiet && ui.phase === 'ready' && !now?.hold && <button type="button" className="hr-call" data-act="call" onClick={callWave}><Glyph name="horn" size={18} />{L(TEXT.startWaves)}</button>}
      {!quiet && ui.phase === 'playing' && ui.wave < total && <button type="button" className="hr-call" data-act="call" onClick={callWave} title={L(TEXT.callWave)} aria-label={`${L(ui.wave ? TEXT.callWave : TEXT.firstWave)} · ${Math.ceil(ui.nextIn)}${L(TEXT.seconds)}`}>
        <Glyph name="horn" size={18} /><span>{L(ui.wave ? TEXT.callWave : TEXT.firstWave)}</span><small>{Math.ceil(ui.nextIn)}{L(TEXT.seconds)}{ui.bonus ? ` · +${ui.bonus}` : ''}</small></button>}
      <Forces ui={ui} L={L} />
      <div className="hr-tools">
        <button type="button" className="hr-round hr-wide" data-point={point === 'speed' || undefined} onClick={cycleSpeed} aria-label={`${L(TEXT.speed)} ${speed}×`} title={L(TEXT.speed)}><Glyph name={speed > 1 ? 'fast' : 'play'} size={15} fill />{speed}×</button>
        <button type="button" className="hr-round" onClick={togglePause} aria-label={L(TEXT.pause)} title={L(TEXT.pause) + ' (P)'} disabled={quiet && overlay !== 'pause'}><Glyph name="pause" size={18} /></button>
        <ChallengeSoundControl locale={locale} className="hr-sound" label={L(TEXT.sound)} />
      </div>
    </header>}

    {next.length > 0 && !quiet && !now?.hold && <div className="hr-next"><span>{L(TEXT.coming)}</span>{next.map(k => <button key={k.kind} type="button" title={`${L(UNITS[k.kind].name)} · ${L(UNITS[k.kind].about)}`} aria-label={`${L(UNITS[k.kind].name)} ×${k.count}`}
      onClick={() => say(`${L(UNITS[k.kind].name)}${zh ? '：' : ': '}${L(COUNTER[k.kind])}`, true)}><Face name={k.kind} />{k.count}</button>)}</div>}

    {now && !quiet && <div className="hr-coach" role="status"><Face name="hero" /><div><p>{L(now.say)}</p>
      <span><i className="hr-pips">{lesson!.steps.map((s, i) => <i key={s.say.zh} data-on={i <= step || undefined} />)}</i>
        {!now.until && <button type="button" data-act="got-it" onClick={() => { leapRef.current = step + 1 }}>{L(TEXT.gotIt)}</button>}
        <button type="button" className="hr-skip" data-act="skip" onClick={() => { leapRef.current = lesson!.steps.length }}>{L(TEXT.skip)}</button></span></div></div>}

    {banner && !quiet && <div className="hr-banner" key={banner.id} data-tone={banner.tone} role="status"><strong>{L(banner.title)}</strong>{banner.sub && <span>{banner.sub}</span>}</div>}

    {ui && !quiet && <div className="hr-bottom">
      {toast && <div className="hr-toast" key={toast.id} role="status">{toast.text}</div>}
      {aim && tool && <div className="hr-aim" data-tone={aim.tone} role="status"><Face name={tool.do === 'build' ? tool.kind : tool.do === 'wall' ? 'wall-' + tool.wall : 'mine-' + tool.mine} />
        <span><strong>{L(tool.do === 'build' ? planOf(tool.kind).name : tool.do === 'wall' ? WALL_PLANS[tool.wall].name : MINE_PLANS[tool.mine].name)}</strong>{L(aim.text)}{aim.extra && <em>{L(aim.extra)}</em>}</span>
        {aim.set && <button type="button" className="hr-yes" data-act="place" disabled={!aim.ok} onClick={() => commit(false)}><Glyph name="check" size={20} />{L(tool.do === 'build' ? TEXT.build : TEXT.order)}</button>}
        <button type="button" className="hr-round" data-act="cancel" onClick={() => setTool(null)} aria-label={L(TEXT.cancel)} title={L(TEXT.cancel) + ' (Esc)'}><Glyph name="close" size={16} /></button></div>}
      {shownHint && <div className="hr-hint"><strong>{L(shownHint.name)}</strong>{L(shownHint.about)}{!shownHint.open && <em>{L(TEXT.locked)}</em>}{shownHint.left !== undefined && <em>{shownHint.tool.do === 'wall' ? `${ui.walls} / ${battle!.wallLimit}` : `${ui.mines} / ${battle!.mineLimit}`}</em>}</div>}
      <div className="hr-deck">
        <button type="button" className="hr-hero" data-auto={auto === 'all' || auto === 'hero' || undefined} data-away={ui.hero.away > 0 && !ui.hero.hp || undefined} onClick={seeHero} aria-label={`${L(TEXT.hero)} ${Math.ceil(ui.hero.hp / ui.hero.max * 100)}%`} title={L(TEXT.hero) + ' (H)'} style={{ '--hp': clamp(ui.hero.hp / ui.hero.max, 0, 1) } as CSSProperties}>
          <Face name={lookOf('hero', ui.hero.kit)} />{!ui.hero.hp && <b>{Math.ceil(ui.hero.away)}</b>}{ui.hero.busy > 0 && <small>{ui.hero.busy}</small>}</button>
        {battle && <Dock battle={battle} ui={ui} tab={tab} tool={tool} point={point} folded={folded} L={L} onTab={setTab} onTool={takeWare} onHint={setHint} onFold={toggleFold} />}
      </div>
    </div>}

    <div className="hr-side" hidden={quiet || !ui}>
      <div className="hr-looks">
        <AutoButton mode={auto} open={pick?.do === 'auto'} L={L} onClick={openAuto} />
        <button type="button" className="hr-round" onClick={seeFront} aria-label={L(TEXT.front)} title={L(TEXT.front) + ' (F)'}><Glyph name="front" size={18} /></button>
        <button type="button" className="hr-round" onClick={toggleRoads} aria-pressed={roads} aria-label={L(TEXT.roads)} title={L(TEXT.roads) + ' (R)'}><Glyph name="road" size={18} /></button>
        <button type="button" className="hr-round hr-follow" onClick={toggleFollow} aria-pressed={follow} aria-label={L(TEXT.follow)} title={L(TEXT.follow) + ' (G)'}><Glyph name="follow" size={18} /></button>
        <button type="button" className="hr-round hr-zoom" onClick={() => viewRef.current?.zoom(.8)} aria-label={L(TEXT.zoomIn)} title={L(TEXT.zoomIn)}><Glyph name="plus" size={18} /></button>
        <button type="button" className="hr-round hr-zoom" onClick={() => viewRef.current?.zoom(1.25)} aria-label={L(TEXT.zoomOut)} title={L(TEXT.zoomOut)}><Glyph name="minus" size={18} /></button>
        <button type="button" className="hr-round" onClick={toggleMap} aria-pressed={mapOn} aria-label={L(TEXT.map)} title={L(TEXT.map) + ' (M)'}><Glyph name="map" size={18} /></button>
      </div>
      <canvas ref={mapRef} key={place + session} className="hr-map" hidden={!mapOn} aria-label={L(TEXT.map)} onPointerDown={mapGo} onPointerMove={mapGo} />
    </div>

    {battle && ui && !quiet && house && <BuildingPanel key={house.id} battle={battle} ui={ui} building={house} L={L} acts={acts} />}
    {battle && !quiet && wall && <WallPanel battle={battle} wall={wall} L={L} acts={acts} />}
    {battle && !quiet && pick?.do === 'auto' && <AutoPanel mode={auto} L={L} onMode={chooseAuto} onClose={() => setPick(null)} />}

    {overlay && battle && ui && <div className="hr-veil"><div className="hr-sheet" role="dialog" aria-modal="false" aria-label={L(def.title)}>
      {overlay === 'start' && <>
        <small className="hr-brow">{level ? `${L(SAY.level(level))} · ${L(TIERS[def.tier].name)}` : L(TEXT.free)}</small>
        <h2>{L(def.title)}</h2>
        {lesson ? <p className="hr-lead">{L(lesson.aim)}</p> : def.endless ? <p className="hr-lead">{L(TEXT.freeAbout)}</p> : null}
        {!level && <label className="hr-pick">{L(TEXT.pick)}<select value={field} onChange={e => { const f = Number(e.target.value); setField(f); writePrefs({ field: f }) }}>{FIELDS.map((f, i) => <option key={f.zh} value={i + 1}>{L(f)}</option>)}</select></label>}
        <dl className="hr-brief">
          {!def.endless && <div><dt><Glyph name="clock" size={16} />{L(TEXT.time)}</dt><dd>{L(TEXT.about)} {def.tier ? TIERS[def.tier].minutes : Math.round(lasts(def) / 60)} {L(TEXT.minutes)}</dd></div>}
          {!def.endless && <div><dt><Glyph name="horde" size={16} />{L(TEXT.foes)}</dt><dd>{headcount(def).toLocaleString('en')}</dd></div>}
          {!def.endless && <div><dt><Glyph name="flag" size={16} />{L(TEXT.wave)}</dt><dd>{total}</dd></div>}
          <div><dt><Glyph name="star" size={16} />{L(TEXT.best)}</dt><dd>{def.endless ? (record ? L(SAY.wave(record.wave)) : '—') : <Stars n={record?.stars ?? 0} />}</dd></div>
        </dl>
        <div className="hr-roster" aria-label={L(TEXT.roster)}>{roster.map(([k]) => <button key={k} type="button" title={`${L(UNITS[k].name)} · ${L(COUNTER[k])}`} aria-label={L(UNITS[k].name)} onClick={() => say(`${L(UNITS[k].name)}${zh ? '：' : ': '}${L(UNITS[k].about)}`, true)}><Face name={k} /></button>)}</div>
        {toast && <p className="hr-note" role="status">{toast.text}</p>}
        <div className="hr-choices"><button type="button" className="hr-main" data-act="begin" onClick={begin}>{L(resumed ? SAY.goOn(ui.wave, def.endless ? null : total) : TEXT.begin)}</button>
          {resumed && <button type="button" data-act="restart" onClick={restart}>{L(TEXT.again)}</button>}</div>
        <Help L={L} />
      </>}
      {overlay === 'pause' && <>
        <small className="hr-brow">{L(def.title)}</small><h2>{L(TEXT.paused)}</h2>
        <div className="hr-choices"><button type="button" className="hr-main" data-act="resume" onClick={togglePause}>{L(TEXT.resume)}</button><button type="button" data-act="restart" onClick={restart}>{L(TEXT.again)}</button>
          <ChallengeSoundControl locale={locale} className="hr-sound" label={L(TEXT.sound)} /></div>
        <Help L={L} open />
      </>}
      {(overlay === 'won' || overlay === 'lost') && <>
        <small className="hr-brow">{L(def.title)}</small><h2 data-tone={overlay}>{L(overlay === 'won' ? TEXT.won : def.endless ? TEXT.endlessOver : TEXT.lost)}</h2>
        {overlay === 'won' && !def.endless && <Stars n={battle.stars} big />}
        {def.endless && best && <p className="hr-lead">{L(TEXT.best)} · {L(SAY.wave(battle.wave))}</p>}
        <dl className="hr-brief">
          {overlay === 'lost' && <div><dt>{L(TEXT.heldTo)}</dt><dd>{battle.wave}{def.endless ? '' : ` / ${total}`}</dd></div>}
          <div><dt>{L(TEXT.slain)}</dt><dd>{battle.tally.slain.toLocaleString('en')}</dd></div>
          <div><dt>{L(TEXT.slainBy)}</dt><dd>{battle.tally.byTroops.toLocaleString('en')} / {battle.tally.byTowers.toLocaleString('en')}</dd></div>
          <div><dt>{L(TEXT.trained)}</dt><dd>{battle.tally.trained.toLocaleString('en')}</dd></div>
          <div><dt>{L(TEXT.peak)}</dt><dd>{battle.tally.most.toLocaleString('en')}</dd></div>
          <div><dt>{L(TEXT.time)}</dt><dd>{clock(battle.clock)}</dd></div>
        </dl>
        {overlay === 'lost' && leaks && <div className="hr-tip"><Face name={leaks[0]} /><p><strong>{L(TEXT.tip)}</strong>{L(COUNTER[leaks[0] as FoeKind])}</p></div>}
        <div className="hr-choices">{overlay === 'won' && level ? <a className="hr-main" href={nextHref ?? '#minigames'}>{L(nextHref ? TEXT.next : TEXT.all)}</a> : null}
          <button type="button" className={overlay === 'won' && level ? '' : 'hr-main'} data-act="restart" onClick={restart}>{L(TEXT.replay)}</button></div>
      </>}
    </div></div>}
  </section>
}

const ended = (ui: Ui) => ui.phase === 'won' || ui.phase === 'lost'
/** A point of the screen in the field's own pixels, also when the stage lies on its side. */
function local(el: Element, e: { clientX: number; clientY: number }) { const r = gameRect(el), p = gamePoint(el, e.clientX, e.clientY); return { x: p.x - r.left, y: p.y - r.top } }

function Stars({ n, big = false }: { n: number; big?: boolean }) {
  return <span className={big ? 'hr-stars hr-stars-big' : 'hr-stars'} role="img" aria-label={`${n} / 3`}>{[1, 2, 3].map(i => <i key={i} data-on={i <= n || undefined}><Glyph name="star" size={big ? 44 : 17} fill={i <= n} /></i>)}</span>
}
function Help({ L, open = false }: { L(t: Text): string; open?: boolean }) {
  return <details className="hr-help" open={open}><summary><Glyph name="help" size={16} />{L(TEXT.how)}</summary>
    <ul>{HOW.map(t => <li key={t.zh}>{L(t)}</li>)}<li className="hr-fingers">{L(FINGERS)}</li></ul>
    <dl>{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{L(t)}</dd></div>)}</dl></details>
}
