// Horde Rush: thousands of runners storm the magic core, and everything the defenders train runs out to meet them. This file
// ties the battle, the picture, the hands and the sound together; the rules live in engine.ts, the drawing in render.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import { playGameSound } from '../../challengeSound'
import { miniGameWasCleared } from '../../progressGeneration'
import { gamePoint, gameRect } from '../gameGeometry'
import { ACE_PLANS } from './aces'
import { AUTO_MODES, Autopilot, type AutoMode } from './autopilot'
import { NEWS, STRUCK, cues, type Cue } from './cues'
import { Din } from './din'
import SoundWorker from './sounds.worker?worker&inline'
import type { Adventure } from '../../../../games/horde-rush/battle'
import { BRINK, Battle, DT, WARNING } from './engine'
import { GRADES, asGrade, marksOf, type Grade } from './grades'
import type { Point } from './ground'
import { Glyph } from './icons'
import { LESSONS, nothingSeen, pointAt } from './lessons'
import { FIELDS, TIERS, endlessDef, forays, headcount, lasts, levelDef } from './levels'
import { MiniMap } from './minimap'
import type { Shapes } from './models'
import { ACE_KEYS, ACE_SIGNS, AceCard, Aces, AutoButton, AutoPanel, BuildingPanel, Dock, Face, Forces, ORDER_KEYS, Orders, RaidBell, TABS, WallPanel, clock, look, placeOf, sameTool, wares, type Acts, type Tab, type Tool, type Ui, type Ware } from './panels'
import { COLUMNS, ROWS, lookOf } from './portraits'
import { View } from './render'
import { clamp } from './rng'
import { dropBattle, keepBattle, keptBattle, keptGrade, noteRecord, readAuto, readPrefs, readRecords, writeAuto, writePrefs } from './save'
import shapes from './sculpts.generated.json'
import type { Noise } from './sounds'
import { GradePicker, Stars } from './stars'
import { COMMANDS, COMMAND_PLANS, STANCE_PLANS, commandLast, militia, type Command } from './tactics'
import { MINE_PLANS, RESEARCH_BY_ID, TOWERS, WALLS, WALL_PLANS, isCamp, isTower, planOf, towerStats } from './tech'
import { COUNTER, FINGERS, HOW, KEYS, SAY, TEXT } from './text'
import type { AceKind, FoeKind, Text } from './types'
import { UNITS, worth } from './units'
import { remedies, worst } from './verdict'
import { doomed } from './wrath'
import './horde-rush.css'

type Overlay = 'start' | 'pause' | 'won' | 'lost' | 'windfall' | 'restart' | 'leave' | 'intel' | null
type Pick = { do: 'building' | 'wall'; id: number } | { do: 'auto' } | { do: 'ace'; kind: AceKind } | null
/** Where a tool is held over the field. `set` means a finger has put it down and it waits for the tick; a to b is a drawn line. */
interface Hold { x: number; z: number; set: boolean; a?: Point; b?: Point }
interface Aim { text: Text; extra?: Text; tone: 'idle' | 'clear' | 'detour' | 'crushed' | 'no'; ok: boolean; set: boolean }
interface Banner { id: number; title: Text; sub?: string; tone?: 'boss' | 'raid' | 'rift' | 'golden' }

const STEP_CAP = 14, SECRET_TAPS = 11, HERO_KEYS: { [key: string]: [number, number] } = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] }
const OFFLINE_SAVE = { zh: '离线进度已保存。下次请用同一浏览器，从原位置打开游戏文件。', en: 'Offline progress saved. Reopen this file in the same browser and at the same location.' }
const PAN_KEYS: { [key: string]: [number, number] } = { arrowup: [0, 1], arrowleft: [1, 0], arrowdown: [0, -1], arrowright: [-1, 0] }
const SHEET = { '--hr-sheet': `${COLUMNS * 100}% ${ROWS * 100}%` } as CSSProperties

export default function HordeRush({ locale, level, onComplete, nextHref, adventure }: { locale: Locale; level?: number; onComplete?: () => void; nextHref?: string; adventure?: Adventure }) {
  const zh = locale === 'zh', L = useCallback((t: Text) => t[locale], [locale])
  const run = adventure?.run
  const [defaults] = useState(() => run ? { speed: run.controls?.speed ?? 1, map: run.controls?.map ?? true, fold: run.controls?.folded ?? false, field: 1, grade: asGrade(run.battle.level.grade) } : readPrefs())
  // A battle left halfway comes before the difficulty chosen last.
  const [grade, setGrade] = useState<Grade>(() => (!run && level ? keptGrade(level) : undefined) ?? defaults.grade)
  const [field, setField] = useState(defaults.field), [session, setSession] = useState(0)
  const def = useMemo(() => run?.battle.level ?? (level ? levelDef(level, grade) : endlessDef(field)), [run, level, field, grade])
  const place = run ? run.slot : level ? level + GRADES[grade].mark : 'free-' + field
  const rank = def.grade === undefined ? '' : ' · ' + L(GRADES[def.grade].name)
  const lesson = run ? run.lesson : level && def.tier === 0 ? LESSONS[level - 1] : null
  const [saving, setSaving] = useState<'idle'|'busy'|'saved'|'error'>('idle')
  const saveSerial = useRef(0)
  const campaign = useRef(adventure)
  useEffect(() => { campaign.current = adventure }, [adventure])

  const canvasRef = useRef<HTMLCanvasElement>(null), mapRef = useRef<HTMLCanvasElement>(null), pinRef = useRef<HTMLDivElement>(null), hurtRef = useRef<HTMLDivElement>(null), perilRef = useRef<HTMLDivElement>(null)
  const battleRef = useRef<Battle | null>(null), viewRef = useRef<View | null>(null), dinRef = useRef<Din | null>(null), pilotRef = useRef<Autopilot | null>(null)
  const completed = useRef(onComplete), tongue = useRef(locale)
  useEffect(() => { completed.current = onComplete; tongue.current = locale }, [onComplete, locale])

  const [overlay, setOverlayState] = useState<Overlay>(run ? run.controls ? 'pause' : null : 'start'), overlayRef = useRef<Overlay>(overlay)
  const setOverlay = useCallback((o: Overlay) => { overlayRef.current = o; setOverlayState(o) }, [])
  const [ui, setUi] = useState<Ui | null>(null), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [sheet, setSheet] = useState(''), [resumed, setResumed] = useState(false)
  const [tab, setTab] = useState<Tab>('towers'), [hint, setHint] = useState<Ware | null>(null), [about, setAbout] = useState<{ name: Text; about: Text } | null>(null), [folded, setFolded] = useState(defaults.fold)
  const [tool, setToolState] = useState<Tool | null>(null), toolRef = useRef<Tool | null>(null), holdRef = useRef<Hold | null>(null)
  const [aim, setAimState] = useState<Aim | null>(null), aimKey = useRef('')
  const [pick, setPickState] = useState<Pick>(null), pickRef = useRef<Pick>(null)
  const [speed, setSpeedState] = useState(defaults.speed), speedRef = useRef(speed)
  const [roads, setRoads] = useState(run?.controls?.roads ?? false), roadsRef = useRef(roads), [follow, setFollow] = useState(run?.controls?.follow ?? false), [mapOn, setMapOn] = useState(defaults.map)
  const [auto, setAutoState] = useState<AutoMode>(() => run?.pilot.mode ?? readAuto()), autoRef = useRef(auto)
  const [banner, setBanner] = useState<Banner | null>(null), [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [step, setStep] = useState(0), stepRef = useRef(-1), leapRef = useRef(0), seenRef = useRef(nothingSeen()), [records, setRecords] = useState(() => run ? {} : readRecords()), record = records[place]
  const [best, setBest] = useState(false), crystalTaps = useRef(0)

  const setTool = useCallback((t: Tool | null) => { toolRef.current = t; holdRef.current = null; setToolState(t); if (t) { pickRef.current = null; setPickState(null) } }, [])
  const setPick = useCallback((p: Pick) => { pickRef.current = p; setPickState(p) }, [])
  const say = useCallback((t: Text | string, long = false) => setToast({ id: performance.now() + (long ? .5 : 0), text: typeof t === 'string' ? t : t[tongue.current] }), [])
  const refresh = useCallback(() => { const b = battleRef.current; if (b) setUi(look(b)) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.text.length > 24 ? 4200 : 1900); return () => clearTimeout(t) }, [toast])
  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2600); return () => clearTimeout(t) }, [banner])
  const hud = useRef({ mapOn, folded, tab }), dialog = useRef<HTMLDivElement>(null)
  useEffect(() => { hud.current = { mapOn, folded, tab } }, [mapOn, folded, tab])
  useEffect(() => { if (run && ready && overlay) dialog.current?.focus({ preventScroll: true }) }, [run, ready, overlay])
  useEffect(() => { campaign.current?.onPause?.(overlay !== null) }, [overlay])
  useEffect(() => () => { campaign.current?.onPause?.(false); campaign.current?.onBoss?.(false) }, [])
  const save = useCallback(async (exit = false) => {
    const view = viewRef.current
    if (!run || !view) return
    const id = ++saveSerial.current
    setSaving('busy')
    try {
      await run.save({ camera: view.centre, speed: speedRef.current, map: hud.current.mapOn, tab: hud.current.tab,
        follow: view.follow, roads: roadsRef.current, tool: toolRef.current, hold: holdRef.current, pick: pickRef.current,
        folded: hud.current.folded, tutorial: Math.max(0, stepRef.current, leapRef.current) })
      if (id !== saveSerial.current) return
      setSaving('saved')
      if (location.protocol === 'file:') {
        try {
          const key = 'horde-rush:offline:save-advice'
          if (!localStorage.getItem(key) && !overlayRef.current) { say(OFFLINE_SAVE, true); localStorage.setItem(key, '1') }
        } catch { /* The battle can still be stored in IndexedDB. */ }
      }
      if (exit) campaign.current?.onExit()
    } catch {
      if (id === saveSerial.current) setSaving('error')
    }
  }, [run, say])

  // ---- one battle ------------------------------------------------------------------------------------------------------

  useEffect(() => {
    const canvas = canvasRef.current!, kept = run || lesson ? null : keptBattle(place, def)
    let battle: Battle, view: View, map: MiniMap | null = null
    try { battle = run?.battle ?? (kept ? Battle.unpack(def, kept) : new Battle(def)) } catch { dropBattle(place); battle = new Battle(def) }
    const din = dinRef.current = new Din(() => new SoundWorker())
    try {
      view = new View(canvas, battle, shapes as unknown as Shapes)
      void view.portraits().then(url => setSheet(url))
      view.warm()
      if (mapRef.current) map = new MiniMap(mapRef.current, battle, view.land)
    } catch { setFailed(true); return }
    battleRef.current = battle
    viewRef.current = view
    const pilot = pilotRef.current = run?.pilot ?? new Autopilot(battle, { taste: session })
    pilot.lead(autoRef.current)
    setResumed(battle.phase === 'playing'); setReady(true); setBanner(null); setToast(null); setBest(false); setRecords(run ? {} : readRecords())
    const controls = run?.controls
    setStep(controls?.tutorial ?? 0)
    setTab(controls?.tab ?? 'towers')
    setTool(controls?.tool ?? null)
    holdRef.current = controls?.hold ?? null
    setPick(controls?.pick ?? null)
    view.follow = controls?.follow ?? false
    setUi(look(battle))
    stepRef.current = -1
    leapRef.current = lesson && autoRef.current === 'all' ? lesson.steps.length : run?.controls?.tutorial ?? 0
    crystalTaps.current = 0
    seenRef.current = nothingSeen()
    const size = () => view.resize(canvas.clientWidth, canvas.clientHeight), observer = new ResizeObserver(size)
    size()
    observer.observe(canvas)
    const { core, gates } = battle.map, tall = canvas.clientHeight > canvas.clientWidth
    const camera = run?.controls?.camera
    if (camera) view.jump(camera.x, camera.z, camera.dist)
    else view.jump(core.x, core.z - (tall ? 12 : 9), tall ? 66 : 54)
    if (run && !run.controls) {
      din.wake()
      if (!lesson) battle.start()
      canvas.focus({ preventScroll: true })
      void save()
    }

    let raf = 0, shone = false, last = performance.now(), acc = 0, told = 0, mapped = 0, pinned = 0, ended = 0, entered = 0, pin: Point | null = null, hurtAt = 0, warnedAt = -1e9, walkX = 0, walkZ = 0, peril = 0, beatT = 0, alarmed = -1
    const keep = () => {
      if (run) { if (!ended && !overlayRef.current) void save(); return }
      if (!lesson && battle.phase === 'playing' && battle.wave > 0 && !miniGameWasCleared('horde-rush')) keepBattle(place, battle)
    }
    let settlement: ReturnType<typeof setTimeout> | undefined
    const settle = (won: boolean, now: number) => {
      if (ended) return
      ended = now
      if (run) {
        void run.close(true).catch(() => setSaving('error'))
        campaign.current?.onBoss?.(false)
      } else {
        const was = readRecords()[place], result = { stars: battle.stars, slain: battle.tally.slain, wave: battle.wave }
        dropBattle(place)
        if (won || def.endless) {
          noteRecord(place, result)
          setRecords(readRecords())
          setBest(!was || (def.endless ? battle.wave > was.wave : battle.stars > was.stars))
        }
        if (won) completed.current?.()
      }
      playGameSound(won ? 'win' : 'lose')
      setTool(null); setPick(null)
      settlement = setTimeout(() => { if (battleRef.current === battle) setOverlay(won ? 'won' : 'lost') }, won ? 1500 : 2100)
    }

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
            const kinds = battle.coming(battle.wave - 1), chief = def.chief?.(battle.wave - 1)
            const boss = run ? !!chief : kinds[0] && worth(UNITS[kinds[0].kind]) > 500, final = !def.loop && battle.wave === def.waves.length
            setBanner({ id: now, title: chief?.name ?? (final ? TEXT.lastWave : SAY.wave(battle.wave)), sub: chief ? SAY.wave(battle.wave)[tongue.current] :
              kinds.slice(0, 3).map(k => `${UNITS[k.kind].name[tongue.current]} ×${k.count}`).join(' · '), tone: boss || final ? 'boss' : undefined })
            if (boss) call(['roar', 1.1, .8, 1.5], 1, e.x)
            if (!run && battle.wave > 1) keep()
            break
          }
          case 'horn': if (e.n) say(pilot.blown === battle.tally.early ? SAY.dared(e.n) : SAY.bounty(e.n)); break
          case 'aceback': { const kind = e.kind as AceKind; say(SAY.joins(UNITS[kind].name, ACE_PLANS[kind].skill)); break }
          case 'acefall': { const kind = e.kind as AceKind; say(battle.tent ? SAY.fell(UNITS[kind].name, Math.ceil(battle.ace(kind).away)) : SAY.gone(UNITS[kind].name)); break }
          // The first golden age of a battle is announced; after that the towers speak for themselves.
          case 'feat': if (e.kind === 'engineer' && !shone) { shone = true; setBanner({ id: now, title: ACE_PLANS.engineer.skill, sub: ACE_PLANS.engineer.about[tongue.current], tone: 'golden' }) } break
          case 'purse': say(SAY.purse(e.n ?? 0)); playGameSound('coin'); break
          case 'raid': setBanner({ id: now, title: TEXT.raid, sub: SAY.raid(e.n ?? 0, UNITS[e.kind as FoeKind].name, placeOf(battle, e.a ?? 0), WARNING)[tongue.current], tone: 'raid' }); break
          case 'rift': setBanner({ id: now, title: TEXT.rift, sub: SAY.rift(2 - (e.n ?? 1))[tongue.current], tone: 'rift' }); break
          case 'won': case 'lost': settle(e.k === 'won', now); break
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

    /** The nearer the horde is to the crystal, the redder the edge of the picture and the faster the heart beats. */
    const dread = (now: number, dt: number, running: boolean) => {
      const near = battle.phase === 'playing' && battle.closest < BRINK ? clamp((BRINK - battle.closest) / (BRINK - 7), .12, 1) : 0
      peril += (near - peril) * Math.min(1, dt * (near > peril ? 4 : 1.6))
      if (perilRef.current) perilRef.current.style.opacity = peril < .02 ? '0' : (peril * (.62 + .38 * Math.abs(Math.sin(now / 1000 * (2 + peril * 1.8))))).toFixed(3)
      if (!near || !running) return
      if (battle.wave !== alarmed && near > .3) { alarmed = battle.wave; say(TEXT.brink) }
      if ((beatT -= dt) <= 0) { beatT = 1.15 - .55 * near; din.play('heart', .45 + .55 * near, 0, 1) }
    }

    /** Shows what the tool in hand would do where it is held. */
    const hold = () => {
      const t = toolRef.current, h = holdRef.current, w = view.works
      w.ghost = null; w.planned = []; w.trap = null; w.sign = null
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
        if (isCamp(t.kind) && battle.mouths >= battle.fed && !next.extra) next.extra = SAY.oneTooMany(battle.fed)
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
      } else if (t.do === 'order') {
        const plan = COMMAND_PLANS[t.command], men = militia(Math.max(0, battle.wave - 1), battle.studies).count
        next = { text: TEXT.aimOrder, extra: t.command === 'militia' ? SAY.sally(men, commandLast('militia', battle.studies)) : undefined, tone: 'idle', ok: false, set: false }
        if (h) {
          const towers = battle.guns(h.x, h.z), ok = t.command === 'militia' ? !!battle.tunnel(h.x, h.z) : towers > 0
          w.sign = { kind: t.command, x: h.x, z: h.z, r: plan.radius, ok }
          next = { text: t.command === 'militia' ? ok ? SAY.sally(men, commandLast('militia', battle.studies)) : TEXT.noSally : SAY.aims(towers), tone: ok ? 'clear' : 'no', ok, set: h.set }
        }
      } else if (t.do === 'feat') {
        const a = battle.ace(t.kind), bar = battle.aceBar(t.kind), { name } = UNITS[t.kind]
        const held = bar === 'away' ? SAY.away(name, Math.ceil(a.away)) : bar === 'rest' ? SAY.rests(name, Math.ceil(a.wait)) : bar === 'busy' ? TEXT.digging : null
        next = { text: held ?? TEXT.aimPit, tone: held ? 'no' : 'idle', ok: false, set: false }
        if (h) { const fits = battle.pitGround(h.x, h.z), ok = fits && !held; w.sign = { kind: 'pit', x: h.x, z: h.z, r: battle.aceStats(t.kind).reach, ok }; next = { text: held ?? (fits ? TEXT.pitGood : TEXT.pitBad), tone: ok ? 'clear' : 'no', ok, set: h.set } }
      } else if (t.do === 'flag') {
        const camp = battle.byId(t.id)
        if (!camp?.camp) { setTool(null); return }
        const how = battle.stanceOf(camp), tip = how === 'flank' || how === 'ambush' ? TEXT.aimVerge : TEXT.aimFlag
        next = { text: tip, tone: 'idle', ok: false, set: false }
        if (h) { const ok = battle.canPlant(h.x, h.z); w.sign = { kind: 'flag', x: h.x, z: h.z, r: 2.4, ok, from: { x: camp.x, z: camp.z } }; next = { text: ok ? tip : TEXT.flagBad, tone: ok ? 'clear' : 'no', ok, set: h.set } }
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
        if (i === 0 || run && s?.point) { const at = pointAt(s, battle), home = TABS.find(t => wares(battle, t).some(w => w.id === at)); if (home) { setTab(home); setFolded(false) } }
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
        for (; acc >= DT && n < STEP_CAP; n++) {
          acc -= DT
          if (!run) { pilot.step(DT); battle.step(); continue }
          const wave = battle.wave
          run.step()
          // Capture the boundary itself, even at 3x speed and when the FX queue is full.
          if (battle.phase === 'won' || battle.phase === 'lost') { settle(battle.phase === 'won', now); break }
          if (wave !== battle.wave) void save()
        }
        if (acc >= DT) acc = 0
        const i = battle.hero.i
        if (i >= 0) { const x = battle.crowd.x[i], z = battle.crowd.z[i]; if (walkX) seenRef.current.walked += Math.min(1, Math.hypot(x - walkX, z - walkZ)); walkX = x; walkZ = z }
        if (i >= 0 && !pilot.leadsHero && now - warnedAt > 12_000 && doomed(battle, battle.crowd.x[i], battle.crowd.z[i], 0)) { warnedAt = now; say(TEXT.duck) }
        // Those who are left to themselves get out of the way alone.
        if (now - warnedAt > 12_000 && battle.aces.some(a => a.i >= 0 && a.manual && doomed(battle, battle.crowd.x[a.i], battle.crowd.z[a.i], 0))) { warnedAt = now; say(TEXT.duckAce) }
      }
      hear(now, dt)
      dread(now, dt, running)
      hold()
      const p = pickRef.current, t = toolRef.current
      if (p?.do === 'building' && !battle.byId(p.id) || p?.do === 'wall' && !battle.walls.some(w => w.id === p.id) || p?.do === 'ace' && !battle.ace(p.kind).hired) setPick(null)
      view.picked = p?.do === 'ace' ? p.kind : null
      view.works.selected = p?.do === 'building' ? p.id : 0
      view.showRoads = roadsRef.current || t && (t.do === 'build' || t.do === 'wall' || t.do === 'flag') || lesson?.steps[stepRef.current]?.roads && !overlayRef.current ? 1 : 0
      view.frame(dt, running ? speedRef.current : 0, clamp(acc / DT, 0, 1), DT)
      teach(now)
      if (now - mapped > 160 && map) { mapped = now; map.draw(view.frameOnGround) }
      if (now - told > 110) { told = now; setUi(look(battle)) }
    }
    raf = requestAnimationFrame(frame)

    const pause = () => { keysRef.current.clear(); if (overlayRef.current === null && !ended) { keep(); setOverlay('pause') } }
    // With everything handed over the battle goes on while the player looks elsewhere. Out of sight the browser holds it by itself.
    const blur = () => { if (!run && autoRef.current === 'all') keysRef.current.clear(); else pause() }
    const hidden = () => { if (document.hidden) { blur(); din.frame(false); keep() } }
    const wheel = (e: WheelEvent) => { e.preventDefault(); const at = local(canvas, e); view.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? .05 : .0016)), at.x, at.y) }
    const lift = (e: KeyboardEvent) => { keysRef.current.delete(e.key.toLowerCase()) }
    window.addEventListener('blur', blur)
    window.addEventListener('pagehide', keep)
    window.addEventListener('keyup', lift)
    document.addEventListener('visibilitychange', hidden)
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      clearTimeout(settlement)
      if (!run) keep()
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
  }, [def, lesson, place, say, session, setOverlay, setPick, setTool, run, save])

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
  const restart = () => {
    if (adventure) {
      if (overlayRef.current === 'pause') setOverlay('restart')
      else void adventure.run.close(false).catch(() => setSaving('error')).then(adventure.retry)
      return
    }
    dropBattle(place)
    if (battleRef.current) battleRef.current.phase = 'lost'
    setOverlay('start')
    setSession(n => n + 1)
  }
  const resume = () => {
    setOverlay(null)
    dinRef.current?.wake()
    canvasRef.current?.focus({ preventScroll: true })
  }
  const togglePause = () => {
    if (overlayRef.current === 'pause') resume()
    else if (overlayRef.current === null && battle && battle.phase !== 'won' && battle.phase !== 'lost') {
      keysRef.current.clear()
      refresh()
      setOverlay('pause')
      if (run) void save()
    }
  }
  const fromPause = useRef(false)
  const toggleIntel = () => {
    if (!run || !battle || battle.phase === 'won' || battle.phase === 'lost') return
    if (overlayRef.current === 'intel') {
      if (fromPause.current) setOverlay('pause')
      else resume()
      return
    }
    if (overlayRef.current && overlayRef.current !== 'pause') return
    fromPause.current = overlayRef.current === 'pause'
    keysRef.current.clear()
    refresh()
    setOverlay('intel')
    if (!fromPause.current) void save()
  }
  const callWave = () => {
    const b = battleRef.current
    if (!b || overlayRef.current) return
    if (b.phase === 'ready') {
      if (!run || !lesson?.steps[stepRef.current]?.hold) b.start()
      return
    }
    if (b.wave && b.horn < 1) { deny(TEXT.winded); return }
    b.callWave()
    refresh()
  }
  /** Gives a command. With a key it goes straight to where the mouse is; a button takes it in hand first, unless it needs no place. */
  const giveOrder = (k: Command, byKey = false) => {
    const b = battleRef.current, at = byKey && cursor.current ? viewRef.current?.ground(cursor.current.x, cursor.current.y) : null
    if (!b || overlayRef.current || b.phase !== 'playing' || !b.can(k)) return
    if (b.wait[k] > 0) { deny(SAY.rests(COMMAND_PLANS[k].name, Math.ceil(b.wait[k]))); return }
    if (COMMAND_PLANS[k].aimed && !at) { playGameSound('pick'); setTool(sameTool(toolRef.current, { do: 'order', command: k }) ? null : { do: 'order', command: k }); return }
    if (!b.give(k, at?.x, at?.z)) { deny(k === 'focus' ? SAY.aims(0) : TEXT.noSally); return }
    if (toolRef.current?.do === 'order') setTool(null)
    refresh()
  }
  /** Lets a specialist use the skill. A pit needs a place: with a key it is where the mouse is, otherwise the player points at one. */
  const perform = (k: AceKind, byKey = false) => {
    const b = battleRef.current, at = byKey && cursor.current ? viewRef.current?.ground(cursor.current.x, cursor.current.y) : null
    if (!b || overlayRef.current || b.phase !== 'playing' || !b.ace(k).hired) return
    const a = b.ace(k), bar = b.aceBar(k), { name } = UNITS[k], tool: Tool = { do: 'feat', kind: k }
    if (bar) { deny(bar === 'away' ? SAY.away(name, Math.ceil(a.away)) : bar === 'rest' ? SAY.rests(name, Math.ceil(a.wait)) : TEXT.digging); return }
    if (ACE_PLANS[k].aimed && !at) { playGameSound('pick'); setTool(sameTool(toolRef.current, tool) ? null : tool); return }
    if (!b.useAce(k, at?.x, at?.z)) { deny(TEXT.pitBad); return }
    if (toolRef.current?.do === 'feat') setTool(null)
    refresh()
  }
  /** A portrait: the first tap picks somebody, the next one uses the skill. */
  const tapAce = (k: AceKind) => {
    const t = toolRef.current, p = pickRef.current
    if (t?.do === 'feat' && t.kind === k) { setTool(null); setPick({ do: 'ace', kind: k }) }
    else if (p?.do === 'ace' && p.kind === k) perform(k)
    else { setTool(null); setPick({ do: 'ace', kind: k }); playGameSound('pick') }
  }
  const seeGate = (gate: number) => {
    const b = battleRef.current, v = viewRef.current, g = b?.door(gate)
    if (!v || !g) return
    v.follow = false; setFollow(false)
    v.focus(g.x + g.dx * 12, g.z + g.dz * 12, Math.min(v.centre.dist, 48))
  }
  /** A secret: every eleventh tap on the crystal in the corner fills the purse. */
  const tapCrystal = (e: ReactPointerEvent<HTMLElement>) => {
    const b = battleRef.current
    if (!b || e.button || run && (overlayRef.current || b.phase === 'lost' || b.phase === 'won')) return
    e.currentTarget.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.2)', offset: .55 }, { transform: 'none' }], { duration: 200, easing: 'ease-out' })
    if (++crystalTaps.current < SECRET_TAPS) return
    crystalTaps.current = 0
    if (run && !run.tracker.goldUsed) { keysRef.current.clear(); setOverlay('windfall'); return }
    takeGift()
  }
  const takeGift = () => {
    const b = battleRef.current
    if (!b) return
    const more = b.windfall()
    if (!more) return
    if (run) { run.tracker.markGold(); void save(); resume() }
    say(SAY.windfall(more))
    playGameSound('coin')
    refresh()
  }
  const cycleSpeed = () => { const s = speedRef.current >= 3 ? 1 : speedRef.current + 1; speedRef.current = s; setSpeedState(s); if (!run) writePrefs({ speed: s }) }
  const toggleRoads = () => { roadsRef.current = !roadsRef.current; setRoads(roadsRef.current) }
  const toggleFollow = () => { const v = viewRef.current; if (v) { v.follow = !v.follow; setFollow(v.follow) } }
  const toggleMap = () => { setMapOn(!mapOn); if (!run) writePrefs({ map: !mapOn }) }
  const toggleFold = () => { setFolded(!folded); setHint(null); if (!run) writePrefs({ fold: !folded }) }
  /** Hands the battle over, or a part of it. A lesson has nothing left to teach once everything is in other hands. */
  const chooseAuto = (m: AutoMode) => {
    autoRef.current = m
    setAutoState(m)
    if (!run) writeAuto(m)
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
    } else if (t.do === 'order') {
      if (!b.give(t.command, h.x, h.z)) { deny(t.command === 'focus' ? SAY.aims(0) : TEXT.noSally); return }
      setTool(null)
      refresh()
      return
    } else if (t.do === 'feat') {
      const bar = b.aceBar(t.kind)
      if (bar === 'away' || bar === 'rest') { deny(bar === 'away' ? SAY.away(UNITS[t.kind].name, Math.ceil(b.ace(t.kind).away)) : SAY.rests(UNITS[t.kind].name, Math.ceil(b.ace(t.kind).wait))); return }
      if (!b.useAce(t.kind, h.x, h.z)) { deny(bar === 'busy' ? TEXT.digging : TEXT.pitBad); return }
      playGameSound('action')
      setTool(null)
      setPick({ do: 'ace', kind: t.kind })
      refresh()
      return
    } else if (t.do === 'flag') {
      if (!b.plant(t.id, h)) { deny(TEXT.flagBad); return }
      say(b.bare(t.id) ? TEXT.bare : TEXT.flagged)
      setTool(null)
      setPick({ do: 'building', id: t.id })
      refresh()
      return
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
    order: (id, stance) => { battleRef.current?.order(id, stance); playGameSound('activate'); refresh() },
    orderAll: stance => { const n = battleRef.current?.orderAll(stance) ?? 0; say(SAY.ordered(STANCE_PLANS[stance].name, n)); playGameSound('activate'); refresh() },
    flag: (id, on) => { if (on) setTool({ do: 'flag', id }); else { battleRef.current?.plant(id, null); say(TEXT.unflagged) } playGameSound('action'); refresh() },
    hire: kind => { const b = battleRef.current; if (!b) return; if (b.hire(kind)) say(SAY.hired(UNITS[kind].name, Math.ceil(b.ace(kind).away))); else deny(TEXT.noGold); refresh() },
    lead: (kind, manual) => { battleRef.current?.leadAce(kind, manual); say(SAY.led(UNITS[kind].name, manual)); playGameSound(manual ? 'activate' : 'action'); refresh() },
    close: () => setPick(null),
  }

  // ---- hands -----------------------------------------------------------------------------------------------------------

  const keysRef = useRef(new Set<string>()), pointers = useRef(new Map<number, { x: number; y: number; sx: number; sy: number; button: number; mouse: boolean }>())
  /** Where the mouse is over the field, for commands given by a key. */
  const cursor = useRef<{ x: number; y: number } | null>(null)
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
      const swift = mouse || t.do === 'order' || t.do === 'flag' || t.do === 'feat'
      if (swift || was?.set && Math.hypot(was.x - g.x, was.z - g.z) < (t.do === 'build' ? planOf(t.kind).size / 2 : 1.6)) { if (swift) holdRef.current = { x: g.x, z: g.z, set: false }; commit(again) }
      else holdRef.current = { x: g.x, z: g.z, set: true }
      return
    }
    const p = pickRef.current, led = p?.do === 'ace' && b.ace(p.kind).manual ? b.ace(p.kind) : null
    if (button !== 2) {
      const house = v.building(x, y), who = v.ace(x, y, mouse ? 1 : 1.5)
      // Whoever stands behind a house is hidden by it.
      if (who && !(house && b.crowd.z[b.ace(who).i] < house.z - house.half)) { setPick({ do: 'ace', kind: who }); playGameSound('action'); return }
      if (house) { setPick({ do: 'building', id: house.id }); playGameSound('action'); return }
      const wall = v.wall(x, y)
      if (wall) { setPick({ do: 'wall', id: wall.id }); playGameSound('action'); return }
      if (p && !led) { setPick(null); return }
    }
    if (!g) return
    if (led) {
      if (led.i < 0) { say(SAY.away(UNITS[led.kind].name, Math.ceil(led.away))); return }
      v.ping(g.x, g.z, b.moveAce(led.kind, g.x, g.z), false)
      playGameSound('walk')
      return
    }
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
    if (e.pointerType === 'mouse') cursor.current = p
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
    if (e.altKey || e.metaKey || e.ctrlKey || !b) return
    if (run && (key === 'i' || overlayRef.current === 'intel' && key === 'escape')) {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) toggleIntel()
      return
    }
    if (target.tagName === 'SELECT') return
    if (HERO_KEYS[key] || PAN_KEYS[key]) { if (!overlayRef.current) { e.preventDefault(); keysRef.current.add(key) } return }
    const stop = () => { e.preventDefault(); e.stopPropagation() }
    if (key === ' ' || key === 'enter') {
      if (target.closest('button, a, summary')) return
      stop()
      if (e.repeat) return
      if (overlayRef.current === 'start') begin()
      else if (overlayRef.current === 'pause') togglePause()
      else if (overlayRef.current) return
      else if (toolRef.current && holdRef.current?.set) commit(e.shiftKey)
      else callWave()
      return
    }
    if (key === 'escape') {
      if (overlayRef.current === 'windfall') { stop(); resume(); return }
      if (overlayRef.current === 'restart' || overlayRef.current === 'leave') { stop(); setOverlay('pause'); return }
      if (run && overlayRef.current === 'pause') { stop(); resume(); return }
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
    else if (COMMANDS.some(k => ORDER_KEYS[k] === key)) { stop(); giveOrder(COMMANDS.find(k => ORDER_KEYS[k] === key)!, true) }
    else if (b.aces.some(a => a.hired && ACE_KEYS[a.kind] === key)) { stop(); perform(b.aces.find(a => ACE_KEYS[a.kind] === key)!.kind, true) }
    else if (key === 'f') seeFront()
    else if (key === 'h') seeHero()
    else if (key === 'r') toggleRoads()
    else if (key === 'm') toggleMap()
    else if (key === 'g') toggleFollow()
    else if (key === '+' || key === '=') viewRef.current?.zoom(.85)
    else if (key === '-' || key === '_') viewRef.current?.zoom(1 / .85)
    else if (key === 'u' && p?.do === 'building') { const o = b.byId(p.id); if (o && b.upgradePrice(o) < Infinity && !(o.level === 4 && !o.kind.startsWith('univ') && !o.kind.startsWith('work'))) acts.upgrade(p.id) }
    else if ((key === 'x' || key === 'delete') && p) { if (p.do === 'building') acts.sell(p.id); else if (p.do === 'wall') acts.raze(p.id) }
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
  const live = run && battle && ui && !ended(ui) ? battle : null
  const tactics = run && live ? run.tactics(live.wave) : undefined
  const guideName = zh ? '敌情与策略' : 'Battle intelligence'
  const bosses = live?.bosses ?? [], boss = bosses[0]
  const due = live?.queue.find(g => g.chief)
  const warning = boss ?? due?.chief ?? (live ? def.chief?.(live.wave) : null)
  const enraged = boss && (boss.kind === 'titan' || boss.kind === 'overlord') && boss.hp < boss.max / 2
  const inDanger = !!warning
  useEffect(() => { campaign.current?.onBoss?.(inDanger) }, [inDanger])
  const focusBoss = () => {
    const view = viewRef.current
    if (!live || !view || !warning) return
    const at = boss ? { x: live.crowd.x[boss.i], z: live.crowd.z[boss.i] } : live.map.gates[warning.gate]
    view.follow = false
    setFollow(false)
    if (at) view.focus(at.x, at.z, Math.min(view.centre.dist, 45))
    say(warning.hint, true)
  }
  const congested = !!def.loop && battle?.queue.some(g => g.wave < battle.wave - 1)
  const quiet = overlay !== null, total = def.waves.length
  const brief = useMemo(() => new Intl.NumberFormat(zh ? 'zh-CN' : 'en', { notation: 'compact', maximumSignificantDigits: 3 }), [zh])
  const shownHint = hint && !tool ? hint : null
  const leaks = overlay === 'lost' && battle ? worst(battle) : undefined, tips = overlay === 'lost' && battle ? remedies(battle) : []
  const breach = overlay === 'lost' && battle && battle.roads.length + battle.sides.length > 1 ? Object.entries(battle.tally.breaches).sort((a, b) => b[1] - a[1])[0] : undefined
  const rifts = overlay === 'won' && battle ? battle.tally.rifts ?? [] : [], tricks = battle && overlay && ui && ended(ui) ? [battle.tally.guarded, battle.tally.flanked, battle.tally.behind, battle.tally.sprung] : []
  const sources = run && ui && ended(ui) ? run.battle.tally.sources : null

  return <section className="horde-rush" style={{ ...SHEET, ...(sheet ? { '--hr-faces': `url("${sheet}")` } : {}), ...(battle ? { '--hr-tall': battle.map.h / battle.map.w } : {}) } as CSSProperties} data-testid="horde-rush" data-phase={ui?.phase ?? 'loading'} data-overlay={overlay ?? 'none'}
    data-slot={run?.slot} data-cleared={run?.battle.cleared} data-save={run ? saving : undefined} data-auto-used={run?.tracker.autoUsed} data-gold-used={run?.tracker.goldUsed}
    data-tool={tool ? tool.do : undefined} data-wave={ui?.wave} data-gold={ui?.gold} data-core={ui?.core} data-buildings={battle?.buildings.length} data-walls={ui?.walls} data-mines={ui?.mines} data-foes={ui?.foes} data-allies={ui?.allies} data-pits={battle?.pits.length} data-early={battle?.tally.early}
    data-step={lesson ? step : undefined} data-panel={house || wall ? '' : undefined} data-folded={folded || undefined} onKeyDown={onKeyDown} onContextMenu={e => e.preventDefault()}
    onClick={e => { if (e.detail > 0 && (e.target as HTMLElement).closest('button, .hr-crystal') && !quiet) canvasRef.current?.focus({ preventScroll: true }) }}>
    <canvas ref={canvasRef} key={place + session} className="hr-field" tabIndex={0} aria-label={L(TEXT.field)} data-holding={tool ? '' : undefined}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onLostPointerCapture={onPointerCancel}
      onPointerLeave={e => { if (e.pointerType !== 'mouse') return; cursor.current = null; if (!pointers.current.size) holdRef.current = null }} />
    <div className="hr-peril" ref={perilRef} aria-hidden="true" />
    <div className="hr-hurt" ref={hurtRef} aria-hidden="true" />
    <div className="hr-pin" ref={pinRef} data-testid="hr-pin" aria-hidden="true" hidden><i /></div>
    {!ready && <p className="hr-loading" role="status">{L(failed ? TEXT.noGl : TEXT.loading)}
      {failed && adventure && <button onClick={adventure.onExit}>{zh ? '返回' : 'Go back'}</button>}</p>}

    {ui && <header className="hr-top" inert={run && quiet}>
      <div className="hr-stat hr-core" title={L(TEXT.core)} aria-label={`${L(TEXT.core)} ${ui.core} / ${ui.coreMax}`} data-low={ui.core < ui.coreMax * .3 || undefined} data-cracks={ui.cracks || undefined}><i className="hr-crystal" data-act="crystal" onPointerDown={tapCrystal}><Glyph name={ui.cracks ? 'cracked' : 'core'} size={18} fill /></i>
        <span><i style={{ width: `${ui.core / ui.coreMax * 100}%` }} /></span><b>{Math.ceil(ui.core / ui.coreMax * 100)}%</b></div>
      <div className="hr-stat hr-gold" title={L(TEXT.gold)} aria-label={`${L(TEXT.gold)} ${ui.gold}`}><Glyph name="coin" size={18} fill /><b>{ui.gold}</b>{ui.gold >= 1e5 && <b>{brief.format(ui.gold)}</b>}</div>
      <div className="hr-stat hr-wave" title={L(TEXT.wave)}><Glyph name="flag" size={18} /><b>{ui.wave}</b>{!def.endless && <small>/{total}</small>}</div>
      {!quiet && ui.phase === 'ready' && !now?.hold && <button type="button" className="hr-call" data-act="call" onClick={callWave}><Glyph name="horn" size={18} />{L(TEXT.startWaves)}</button>}
      {!quiet && ui.phase === 'playing' && (def.loop || ui.wave < total) && <button type="button" className="hr-call" data-act="call" data-point={point === 'call' || undefined} onClick={callWave} disabled={congested} data-winded={ui.horn < 1 || undefined} style={{ '--breath': ui.horn } as CSSProperties}
        title={L(ui.horn < 1 ? TEXT.winded : TEXT.callWave)} aria-label={`${L(ui.wave ? TEXT.callWave : TEXT.firstWave)} · ${Math.ceil(ui.nextIn)}${L(TEXT.seconds)}${ui.horn < 1 ? ` · ${L(TEXT.breath)} ${Math.floor(ui.horn * 100)}%` : ''}`}>
        <Glyph name="horn" size={18} />{congested ? <small>{L(TEXT.jammed)}</small> :
        <><span>{ui.horn < 1 ? `${L(TEXT.breath)} ${Math.floor(ui.horn * 100)}%` : L(ui.wave ? TEXT.callWave : TEXT.firstWave)}</span><small>{Math.ceil(ui.nextIn)}{L(TEXT.seconds)}{ui.bonus && ui.horn >= 1 ? ` · ${L(TEXT.bounty)} ${ui.bonus}` : ''}</small></>}</button>}
      <Forces ui={ui} L={L} />
      <div className="hr-tools">
        <button type="button" className="hr-round hr-wide" data-point={point === 'speed' || undefined} onClick={cycleSpeed} aria-label={`${L(TEXT.speed)} ${speed}×`} title={L(TEXT.speed)}><Glyph name={speed > 1 ? 'fast' : 'play'} size={15} fill />{speed}×</button>
        <button type="button" className="hr-round" onClick={togglePause} aria-label={L(TEXT.pause)} title={L(TEXT.pause) + ' (P)'} disabled={quiet && overlay !== 'pause'}><Glyph name="pause" size={18} /></button>
        <ChallengeSoundControl locale={locale} className="hr-sound" label={L(TEXT.sound)} />
      </div>
    </header>}

    {warning && !quiet && ui && <button className="hr-chief" data-rank={warning.rank} data-act="locate-boss" onClick={focusBoss} title={L(warning.hint)}>
      <Face name={warning.kind} />
      <span>
        <small>{boss ? L(SAY.wave(boss.wave)) : zh ? '即将来袭' : 'Incoming'} · {warning.rank === 'major' ? zh ? '大首领' : 'Boss' : zh ? '小首领' : 'Captain'} · {zh ? '入口' : 'Gate '}{warning.gate + 1}{enraged && (zh ? ' · 狂暴' : ' · Enraged')}</small>
        <strong>{L(warning.name)}{bosses.length > 1 && ' +' + (bosses.length - 1)}
          {boss && <b>{Math.ceil(boss.hp / boss.max * 100)}%</b>}</strong>
        {boss ? <meter min={0} max={boss.max} value={boss.hp} aria-label={L(warning.name)} /> : <em>{L(warning.hint)}</em>}
      </span>
    </button>}
    {run && !quiet && saving === 'error' && <button className="hr-save-error" onClick={togglePause}>{zh ? '未保存 · 暂停重试' : 'Not saved · Pause to retry'}</button>}
    {live && !quiet && <button className="hr-intel" data-act="intel" aria-label={guideName} aria-keyshortcuts="I" onClick={toggleIntel}
      title={tactics ? L(tactics) : guideName + ' (I)'}>
      <Glyph name="horde" size={19}/><strong>{zh ? '敌情' : 'Intel'}</strong><kbd>I</kbd>
      {tactics && <span>{L(tactics)}</span>}
    </button>}
    {ui && !quiet && <RaidBell ui={ui} L={L} onLook={seeGate} />}
    {next.length > 0 && !warning && !quiet && !now?.hold && <div className="hr-next"><span>{L(TEXT.coming)}</span>{next.map(k => <button key={k.kind} type="button" title={`${L(UNITS[k.kind].name)} · ${L(UNITS[k.kind].about)}`} aria-label={`${L(UNITS[k.kind].name)} ×${k.count}`}
      onClick={() => say(`${L(UNITS[k.kind].name)}${zh ? '：' : ': '}${L(COUNTER[k.kind])}`, true)}><Face name={k.kind} />{k.count}</button>)}</div>}

    {now && !quiet && <div className="hr-coach" role="status"><Face name="hero" /><div><p>{L(now.say)}</p>
      <span><i className="hr-pips">{lesson!.steps.map((s, i) => <i key={s.say.zh} data-on={i <= step || undefined} />)}</i>
        {!now.until && <button type="button" data-act="got-it" onClick={() => { leapRef.current = step + 1 }}>{L(TEXT.gotIt)}</button>}
        <button type="button" className="hr-skip" data-act="skip" onClick={() => { leapRef.current = lesson!.steps.length }}>{L(TEXT.skip)}</button></span></div></div>}

    {banner && !quiet && <div className="hr-banner" key={banner.id} data-tone={banner.tone} role="status"><strong>{L(banner.title)}</strong>{banner.sub && <span>{banner.sub}</span>}</div>}

    {ui && !quiet && <div className="hr-bottom">
      {toast && <div className="hr-toast" key={toast.id} role="status">{toast.text}</div>}
      {aim && tool && <div className="hr-aim" data-tone={aim.tone} role="status">{tool.do === 'order' || tool.do === 'flag' || tool.do === 'feat' ? <i className="hr-face hr-emblem" style={{ '--tint': tool.do === 'flag' ? '#a9f0ff' : tool.do === 'feat' ? ACE_PLANS[tool.kind].tint : COMMAND_PLANS[tool.command].tint } as CSSProperties}><Glyph name={tool.do === 'flag' ? 'pennant' : tool.do === 'feat' ? ACE_SIGNS[tool.kind] : tool.command} size={28} /></i>
        : <Face name={tool.do === 'build' ? tool.kind : tool.do === 'wall' ? 'wall-' + tool.wall : 'mine-' + tool.mine} />}
        <span><strong>{L(tool.do === 'build' ? planOf(tool.kind).name : tool.do === 'wall' ? WALL_PLANS[tool.wall].name : tool.do === 'mine' ? MINE_PLANS[tool.mine].name : tool.do === 'order' ? COMMAND_PLANS[tool.command].name : tool.do === 'feat' ? ACE_PLANS[tool.kind].skill : TEXT.flag)}</strong>{L(aim.text)}{aim.extra && <em>{L(aim.extra)}</em>}</span>
        {aim.set && <button type="button" className="hr-yes" data-act="place" disabled={!aim.ok} onClick={() => commit(false)}><Glyph name="check" size={20} />{L(tool.do === 'build' ? TEXT.build : TEXT.order)}</button>}
        <button type="button" className="hr-round" data-act="cancel" onClick={() => setTool(null)} aria-label={L(TEXT.cancel)} title={L(TEXT.cancel) + ' (Esc)'}><Glyph name="close" size={16} /></button></div>}
      {shownHint && <div className="hr-hint"><strong>{L(shownHint.name)}</strong>{L(shownHint.about)}{!shownHint.open && <em>{L(TEXT.locked)}</em>}{shownHint.left !== undefined && <em>{shownHint.tool.do === 'wall' ? `${ui.walls} / ${battle!.wallLimit}` : `${ui.mines} / ${battle!.mineLimit}`}</em>}</div>}
      {battle && pick?.do === 'ace' && !tool && <AceCard battle={battle} ui={ui} kind={pick.kind} L={L} onLead={acts.lead} onFeat={k => perform(k)} onClose={() => setPick(null)} />}
      {about && !tool && !shownHint && pick?.do !== 'ace' && <div className="hr-hint"><strong>{L(about.name)}</strong>{L(about.about)}</div>}
      <div className="hr-deck">
        <button type="button" className="hr-hero" data-auto={auto === 'all' || auto === 'hero' || undefined} data-away={ui.hero.away > 0 && !ui.hero.hp || undefined} onClick={seeHero} aria-label={`${L(TEXT.hero)} ${Math.ceil(ui.hero.hp / ui.hero.max * 100)}%`} title={L(TEXT.hero) + ' (H)'} style={{ '--hp': clamp(ui.hero.hp / ui.hero.max, 0, 1) } as CSSProperties}>
          <Face name={lookOf('hero', ui.hero.kit)} />{!ui.hero.hp && <b>{Math.ceil(ui.hero.away)}</b>}{ui.hero.busy > 0 && <small>{ui.hero.busy}</small>}</button>
        {battle && <Dock battle={battle} ui={ui} tab={tab} tool={tool} point={point} folded={folded} L={L} onTab={setTab} onTool={takeWare} onHint={setHint} onFold={toggleFold} />}
      </div>
    </div>}

    {battle && ui && !quiet && ui.orders.length > 0 && <Orders battle={battle} ui={ui} tool={tool} point={point} L={L} onOrder={giveOrder} onHint={k => setAbout(k && COMMAND_PLANS[k])} />}
    {battle && ui && !quiet && ui.aces.length > 0 && <Aces battle={battle} ui={ui} picked={pick?.do === 'ace' ? pick.kind : undefined} tool={tool} L={L} onAce={tapAce}
      onHint={k => setAbout(k && { name: { zh: `${UNITS[k].name.zh} · ${ACE_PLANS[k].skill.zh}`, en: `${UNITS[k].name.en} · ${ACE_PLANS[k].skill.en}` }, about: ACE_PLANS[k].about })} />}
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

    {battle && ui && !quiet && house && <BuildingPanel key={house.id} battle={battle} ui={ui} building={house} point={point} L={L} acts={acts} />}
    {battle && !quiet && wall && <WallPanel battle={battle} wall={wall} L={L} acts={acts} />}
    {battle && !quiet && pick?.do === 'auto' && <AutoPanel mode={auto} L={L} onMode={chooseAuto} onClose={() => setPick(null)} />}

    {overlay && battle && ui && <div className="hr-veil"><div className="hr-sheet" ref={dialog} tabIndex={run ? -1 : undefined} role="dialog" aria-modal={!!run} aria-label={overlay === 'intel' ? guideName : L(def.title)}>
      {adventure && overlay === 'intel' && <>
        <div className="hr-intel-bar">
          <strong>{guideName}</strong>
          <small>{zh ? '已暂停' : 'Paused'} · {clock(battle.clock)}</small>
          <button data-act="close-intel" onClick={toggleIntel}>{fromPause.current ? zh ? '返回暂停' : 'Back' : L(TEXT.resume)} <Glyph name="close" size={16}/></button>
        </div>
        {adventure.guide}
      </>}
      {adventure?.banner && (overlay === 'pause' || ended(ui)) && <div className="hr-standard">{adventure.banner}</div>}
      {adventure && overlay === 'windfall' && <>
        <small className="hr-brow">{zh ? '核心的秘密' : 'Secret of the core'}</small>
        <h2>{zh ? '领取隐藏金币？' : 'Claim hidden gold?'}</h2>
        <p className="hr-lead">{zh ? '领取后，本局仍可推进剧情，但后续战斗不再计入成就与纪录。读档也会保留这个标记。' : 'You can still advance the story. Further combat in this run will no longer count towards achievements or records, even after loading a save.'}</p>
        <div className="hr-choices"><button className="hr-main" data-act="cancel-gift" onClick={resume}>{zh ? '不领取' : 'No thanks'}</button>
          <button data-act="claim-gift" onClick={takeGift}>{zh ? '领取金币' : 'Claim gold'}</button></div>
      </>}
      {adventure && (overlay === 'restart' || overlay === 'leave') && <>
        <small className="hr-brow">{L(def.title)}</small>
        <h2>{overlay === 'restart' ? zh ? '重新开始本局？' : 'Restart this battle?' : zh ? '不保存就离开？' : 'Leave without saving?'}</h2>
        <p className="hr-lead">{overlay === 'restart' ? zh ? '本局存档将被替换，地图和难度不变。' : 'This save will be replaced. The map and difficulty stay the same.' :
          zh ? '上次成功保存后的进度会丢失。' : 'Progress since the last successful save will be lost.'}</p>
        <div className="hr-choices"><button className="hr-main" data-act="back" onClick={() => setOverlay('pause')}>{L(TEXT.cancel)}</button>
          <button data-act="confirm" onClick={overlay === 'restart' ? restart : adventure.onExit}>{overlay === 'restart' ? L(TEXT.again) : zh ? '离开' : 'Leave'}</button></div>
      </>}
      {overlay === 'start' && <>
        <small className="hr-brow">{level ? `${L(SAY.level(level))} · ${L(TIERS[def.tier].name)}` : L(TEXT.free)}</small>
        <h2>{L(def.title)}</h2>
        {lesson ? <p className="hr-lead">{L(lesson.aim)}</p> : def.endless ? <p className="hr-lead">{L(TEXT.freeAbout)}</p> : null}
        {level && <GradePicker grade={grade} marks={marksOf(records, level)} raids={forays(def) > 0} locale={locale} onPick={g => { setGrade(g); writePrefs({ grade: g }) }} />}
        {!level && <label className="hr-pick">{L(TEXT.pick)}<select value={field} onChange={e => { const f = Number(e.target.value); setField(f); writePrefs({ field: f }) }}>{FIELDS.map((f, i) => <option key={f.zh} value={i + 1}>{L(f)}</option>)}</select></label>}
        <dl className="hr-brief">
          {!def.endless && <div><dt><Glyph name="clock" size={16} />{L(TEXT.time)}</dt><dd>{L(TEXT.about)} {def.tier ? TIERS[def.tier].minutes : Math.round(lasts(def) / 60)} {L(TEXT.minutes)}</dd></div>}
          {!def.endless && <div><dt><Glyph name="horde" size={16} />{L(TEXT.foes)}</dt><dd>{headcount(def).toLocaleString('en')}</dd></div>}
          {!def.endless && <div><dt><Glyph name="flag" size={16} />{L(TEXT.wave)}</dt><dd>{total}</dd></div>}
          {!def.endless && forays(def) > 0 && <div><dt><Glyph name="bolt" size={16} />{L(TEXT.raids)}</dt><dd>{forays(def)}</dd></div>}
          {def.endless && <div><dt><Glyph name="star" size={16} />{L(TEXT.best)}</dt><dd>{record ? L(SAY.wave(record.wave)) : '—'}</dd></div>}
        </dl>
        <div className="hr-roster" aria-label={L(TEXT.roster)}>{roster.map(([k]) => <button key={k} type="button" title={`${L(UNITS[k].name)} · ${L(COUNTER[k])}`} aria-label={L(UNITS[k].name)} onClick={() => say(`${L(UNITS[k].name)}${zh ? '：' : ': '}${L(UNITS[k].about)}`, true)}><Face name={k} /></button>)}</div>
        {toast && <p className="hr-note" role="status">{toast.text}</p>}
        <div className="hr-choices"><button type="button" className="hr-main" data-act="begin" onClick={begin}>{L(resumed ? SAY.goOn(ui.wave, def.endless ? null : total) : TEXT.begin)}</button>
          {resumed && <button type="button" data-act="restart" onClick={restart}>{L(TEXT.again)}</button>}</div>
        <Help L={L} />
      </>}
      {overlay === 'pause' && <>
        <small className="hr-brow">{L(def.title)}{rank}</small><h2>{L(TEXT.paused)}</h2>
        {run && <>
          <dl className="hr-brief">
            <div><dt>{L(TEXT.wave)}</dt><dd>{battle.wave}{!def.loop && ' / ' + total}</dd></div>
            <div><dt>{zh ? '已守住' : 'Cleared'}</dt><dd>{battle.cleared}</dd></div>
            <div><dt>{L(TEXT.time)}</dt><dd>{clock(battle.clock)}</dd></div>
          </dl>
          <p className="hr-save" role="status">{saving === 'busy' ? zh ? '保存中…' : 'Saving…' : saving === 'error'
            ? zh ? '未能保存。请检查浏览器存储权限和剩余空间。' : 'Save failed. Check storage permissions and available space.'
            : saving === 'idle' ? zh ? '战场已恢复' : 'Battle restored' : location.protocol === 'file:' ? L(OFFLINE_SAVE) : zh ? '已自动保存到此浏览器' : 'Saved in this browser'}</p>
        </>}
        <div className="hr-choices"><button type="button" className="hr-main" data-act="resume" onClick={togglePause}>{L(TEXT.resume)}</button>
          {run && <button data-act="save-exit" disabled={saving === 'busy'} onClick={() => void save(true)}>{zh ? '保存并返回' : 'Save & leave'}</button>}
          {run && <button data-act="intel" onClick={toggleIntel}>{guideName} · I</button>}
          <button type="button" data-act="restart" onClick={restart}>{L(TEXT.again)}</button>
          {adventure && <button data-act="music" aria-pressed={adventure.music} onClick={adventure.onMusic}>{zh ? '音乐' : 'Music'} · {adventure.music ? zh ? '开' : 'On' : zh ? '关' : 'Off'}</button>}
          <ChallengeSoundControl locale={locale} className="hr-sound" label={L(TEXT.sound)} />
          {run && saving === 'error' && <button data-act="leave" onClick={() => setOverlay('leave')}>{zh ? '不保存离开' : 'Leave unsaved'}</button>}
        </div>
        <Help L={L} open={!run} />
      </>}
      {(overlay === 'won' || overlay === 'lost') && <>
        <small className="hr-brow">{L(def.title)}{rank}</small><h2 data-tone={overlay}>{L(overlay === 'won' ? TEXT.won : def.endless ? TEXT.endlessOver : TEXT.lost)}</h2>
        {overlay === 'won' && !def.endless && <Stars n={battle.stars} grade={def.grade} locale={locale} big />}
        {def.endless && best && <p className="hr-lead">{L(TEXT.best)} · {L(SAY.wave(battle.wave))}</p>}
        <dl className="hr-brief">
          {overlay === 'lost' && (run ? <div><dt>{zh ? '已守住' : 'Cleared'}</dt><dd>{battle.cleared}{!def.loop && ' / ' + total}</dd></div>
            : <div><dt>{L(TEXT.heldTo)}</dt><dd>{battle.wave}{def.endless ? '' : ` / ${total}`}</dd></div>)}
          <div><dt>{L(TEXT.slain)}</dt><dd>{battle.tally.slain.toLocaleString('en')}</dd></div>
          <div><dt>{L(TEXT.slainBy)}</dt><dd>{sources ? <>{(sources.troops ?? 0).toLocaleString('en')} / {TOWERS.reduce((n, kind) => n + (sources[kind] ?? 0), 0).toLocaleString('en')}</> : <>{battle.tally.byTroops.toLocaleString('en')} / {battle.tally.byTowers.toLocaleString('en')}</>}</dd></div>
          {sources && <div><dt>{zh ? '英雄 / 地雷 / 陷阱 / 核心' : 'Hero / mines / pits / core'}</dt><dd>{['hero', 'mines', 'pits', 'core'].map(k => (sources[k] ?? 0).toLocaleString('en')).join(' / ')}</dd></div>}
          <div><dt>{L(TEXT.trained)}</dt><dd>{battle.tally.trained.toLocaleString('en')}</dd></div>
          <div><dt>{L(TEXT.peak)}</dt><dd>{battle.tally.most.toLocaleString('en')}</dd></div>
          <div><dt>{L(TEXT.time)}</dt><dd>{clock(battle.clock)}</dd></div>
          {tricks.some(n => n > 0) && <div><dt>{L(TEXT.tricks)}</dt><dd>{tricks.map(n => n.toLocaleString('en')).join(' / ')}</dd></div>}
        </dl>
        {leaks && <div className="hr-tip" data-testid="hr-verdict"><Face name={leaks[0]} /><p><strong>{L(UNITS[leaks[0]].name)} ×{leaks[1]} · {zh ? '突破防线' : 'broke through'}</strong>
          {breach && L(SAY.breach(placeOf(battle, Number(breach[0])), breach[1]))}
          {L(COUNTER[leaks[0]])}</p></div>}
        {tips.length > 0 && <div className="hr-tip"><i className="hr-face hr-emblem" style={{ '--tint': '#ffd166' } as CSSProperties}><Glyph name="help" size={30} /></i><p><strong>{L(TEXT.tip)}</strong>{tips.map(L).join(zh ? '' : ' ')}</p></div>}
        {overlay === 'won' && !def.endless && battle.stars === 3 && <p className="hr-lead">{L(TEXT.wholeCore)}</p>}
        {rifts.length > 0 && <div className="hr-tip"><Face name={rifts[rifts.length - 1].kind} /><p><strong>{L(SAY.cracks(rifts.map(o => ({ wave: o.wave, name: UNITS[o.kind].name }))))}</strong>{L(COUNTER[rifts[rifts.length - 1].kind])}</p></div>}
        {adventure?.report}
        {adventure ? <div className="hr-choices">
          {overlay === 'won' ? <button className="hr-main" data-act="finish" onClick={() => adventure.onFinish(adventure.run.result())}>{zh ? '继续剧情' : 'Continue story'}</button>
          : <><button className="hr-main" data-act="restart" onClick={restart}>{def.loop ? zh ? '原图再战' : 'Retry this map' : L(TEXT.replay)}</button>
            <button data-act="exit" onClick={adventure.onExit}>{def.loop ? zh ? '返回主菜单' : 'Main menu' : zh ? '返回大地图' : 'Campaign map'}</button></>}
        </div> : <div className="hr-choices">{overlay === 'won' && level ? <a className="hr-main" href={nextHref ?? '#minigames'}>{L(nextHref ? TEXT.next : TEXT.all)}</a> : null}
          <button type="button" className={overlay === 'won' && level ? '' : 'hr-main'} data-act="restart" onClick={restart}>{L(TEXT.replay)}</button>
          {overlay === 'won' && level && grade < 2 ? <button type="button" data-act="harder" onClick={() => { const next = (grade + 1) as Grade; setGrade(next); writePrefs({ grade: next }); setOverlay('start') }}>{L(SAY.harder(GRADES[grade + 1].name))}</button> : null}</div>}
      </>}
      {run && (overlay === 'pause' || ended(ui)) && <p className="hr-command">{run.tracker.autoUsed ? zh ? '使用过托管' : 'Assisted' : zh ? '手动指挥' : 'Manual'}
        {run.tracker.goldUsed && (zh ? ' · 隐藏金币已领取，后续战斗不计成就与纪录' : ' · Hidden gold claimed. Further combat is unranked.')}</p>}
    </div></div>}
  </section>
}

const ended = (ui: Ui) => ui.phase === 'won' || ui.phase === 'lost'
/** A point of the screen in the field's own pixels, also when the stage lies on its side. */
function local(el: Element, e: { clientX: number; clientY: number }) { const r = gameRect(el), p = gamePoint(el, e.clientX, e.clientY); return { x: p.x - r.left, y: p.y - r.top } }

function Help({ L, open = false }: { L(t: Text): string; open?: boolean }) {
  return <details className="hr-help" open={open}><summary><Glyph name="help" size={16} />{L(TEXT.how)}</summary>
    <ul>{HOW.map(t => <li key={t.zh}>{L(t)}</li>)}<li className="hr-fingers">{L(FINGERS)}</li></ul>
    <dl>{KEYS.map(([k, t]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{L(t)}</dd></div>)}</dl></details>
}
