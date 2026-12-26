// Kingdom Guardian: a small army holds a magic crystal against thousands, and it does so by its formations. This file ties the
// battle, the picture, the hands and the sound together; the rules live in engine.ts and maneuvers.ts, the drawing in scene/.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import { playGameSound } from '../../challengeSound'
import type { Quality } from '../interstellar-defense/scene/stage'
import { AUTO_MODES, Autopilot, type AutoMode } from './autopilot'
import { Emblem, Face, tinted, type Spot } from './bits'
import { advice, counsel } from './counsel'
import { NEWS, STRUCK, cues, type Cue } from './cues'
import { Din } from './din'
import { BRINK, Battle, DT, WARNING, type Fx } from './engine'
import { FORM_PLANS } from './formations'
import type { Point } from './ground'
import { Glyph, type GlyphName } from './icons'
import { LESSONS, nothingSeen, pointAt } from './lessons'
import { endlessDef, levelDef } from './levels'
import { ended, look, placeOf, type Ui } from './look'
import { against, foresee, type Deed } from './maneuvers'
import { MiniMap } from './minimap'
import { AutoButton, AutoPanel, BuildingPanel, Dock, FoePanel, TABS, WallPanel, sameTool, wares, type Acts, type Trade, type Tab, type Tool, type Ware } from './panels'
import { ROWS, lookOf, portraits } from './portraits'
import { clamp } from './rng'
import { dropBattle, keepBattle, keptBattle, noteRecord, readAuto, readPrefs, readRecords, writeAuto, writePrefs, type Best } from './save'
import { View } from './scene/view'
import { EndSheet, PauseSheet, StartSheet } from './sheets'
import type { Noise } from './sounds'
import SoundWorker from './sounds.worker?worker&inline'
import { BossBar, Chain, Forces, ORDER_KEYS, RaidBell, Scouts, Table, type Hands } from './table'
import { COMMANDS, COMMAND_PLANS, STANCE_PLANS, commandLast, isGrand, militia, type Command } from './tactics'
import { MINE_PLANS, RESEARCH_BY_ID, WALLS, WALL_PLANS, isCamp, isTower, planOf, towerStats } from './tech'
import { COUNTER, FEATS, SAY, TEXT } from './text'
import type { FoeKind, Text } from './types'
import { UNITS, worth } from './units'
import { doomed } from './wrath'
import './kingdom-guardian.css'

type Overlay = 'start' | 'pause' | 'won' | 'lost' | null
type Pick = { do: 'building' | 'wall' | 'foe'; id: number } | { do: 'auto' } | null
/** Where a tool is held over the field. `set`: put down, and waiting for the tick. a to b is a drawn line, `aim` lies the way a manoeuvre is to strike, and `best` is a place the old campaigner has picked. */
interface Hold { x: number; z: number; set: boolean; a?: Point; b?: Point; aim?: Point; best?: boolean }
interface Aim { text: Text; extra?: Text; tone: 'idle' | 'clear' | 'detour' | 'crushed' | 'no'; ok: boolean; set: boolean }
interface Banner { id: number; title: Text; sub?: string; tone?: 'boss' | 'raid' | 'rift' | 'feat' | 'warn'; tint?: string }
interface Tick { id: number; icon: GlyphName; text: string }
/** What outlives a change of the picture's quality. */
interface Carry { key: string; battle: Battle; pilot: Autopilot; at?: { x: number; z: number; dist: number } }
/** A key that is being held, and whether its plan is on show already. */
interface Cast { k: Command; timer: ReturnType<typeof setTimeout>; open: boolean }

const STEP_CAP = 14, SECRET_TAPS = 11
/** Seconds between two banners, so that nobody has to read two at once, and how long one stays. */
const APART = 1.15, STAYS = 2.5
/** Milliseconds after which a key that is held shows its plan. */
const HELD = 240
/** Pixels between a finger and the place it points at while it draws a command over the field: otherwise it would cover its own target. */
const ABOVE = 46
const HERO_KEYS: { [key: string]: [number, number] } = { w: [0, 1], a: [-1, 0], s: [0, -1], d: [1, 0] }
const PAN_KEYS: { [key: string]: [number, number] } = { arrowup: [0, 1], arrowleft: [1, 0], arrowdown: [0, -1], arrowright: [-1, 0] }
const VIEWS = ['chief', 'hero', 'front'] as const
const VIEW_ICONS: Record<(typeof VIEWS)[number], GlyphName> = { chief: 'follow', hero: 'hero', front: 'front' }
const SHEET = { '--kg-sheet': `800% ${ROWS * 100}%` } as CSSProperties
const quiet = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
/** Tells the style sheet how much room something takes, for whatever has to keep clear of it. */
const tells = (name: string, room: (el: HTMLElement) => number) => (el: HTMLElement | null) => {
  const all = el?.closest<HTMLElement>('.kingdom-guardian')
  if (!el || !all) return
  const seen = new ResizeObserver(() => all.style.setProperty(name, `${room(el)}px`))
  seen.observe(el)
  return () => { seen.disconnect(); all.style.removeProperty(name) }
}
/** On a narrow screen the small map stands on the card about the aim, and banners come below the news. */
const cardRoom = tells('--kg-card', el => el.offsetHeight), newsRoom = tells('--kg-news', el => el.offsetTop + el.offsetHeight)

export interface Props { locale: Locale; /** No level means free play. */ level?: number; onComplete?: () => void; /** Back to the list of battles, where there is one. */ onLeave?: () => void; next?: { more: boolean; go(): void } }

export default function KingdomGuardian({ locale, level, onComplete, onLeave, next: ahead }: Props) {
  const zh = locale === 'zh', L = useCallback((t: Text) => t[locale], [locale])
  const [prefs] = useState(readPrefs), [field, setField] = useState(prefs.field), [session, setSession] = useState(0), [quality, setQuality] = useState<Quality>(prefs.quality)
  const def = useMemo(() => (level ? levelDef(level) : endlessDef(field)), [level, field]), place = level ? String(level) : 'free-' + field, lesson = level && def.tier === 0 ? LESSONS[level - 1] : null

  const root = useRef<HTMLElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), mapRef = useRef<HTMLCanvasElement>(null), pinRef = useRef<HTMLDivElement>(null), hurtRef = useRef<HTMLDivElement>(null), perilRef = useRef<HTMLDivElement>(null)
  const battleRef = useRef<Battle | null>(null), viewRef = useRef<View | null>(null), dinRef = useRef<Din | null>(null), pilotRef = useRef<Autopilot | null>(null), carry = useRef<Carry | null>(null), sizeRef = useRef(() => {})
  const completed = useRef(onComplete), tongue = useRef(locale)
  useEffect(() => { completed.current = onComplete; tongue.current = locale }, [onComplete, locale])

  const [overlay, setOverlayState] = useState<Overlay>('start'), overlayRef = useRef<Overlay>('start'), setOverlay = useCallback((o: Overlay) => { overlayRef.current = o; setOverlayState(o) }, [])
  const [ui, setUi] = useState<Ui | null>(null), [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [faces, setFaces] = useState(''), [resumed, setResumed] = useState(false)
  const [tab, setTab] = useState<Tab>('towers'), [hint, setHint] = useState<Ware | null>(null), [about, setAbout] = useState<Command | null>(null), peek = useRef<Command | null>(null), [folded, setFolded] = useState(prefs.fold)
  const [tool, setToolState] = useState<Tool | null>(null), toolRef = useRef<Tool | null>(null), holdRef = useRef<Hold | null>(null), [aim, setAim] = useState<Aim | null>(null), aimKey = useRef('')
  const [pick, setPickState] = useState<Pick>(null), pickRef = useRef<Pick>(null)
  const [speed, setSpeed] = useState(prefs.speed), speedRef = useRef(speed), [roads, setRoads] = useState(false), roadsRef = useRef(false), [mapOn, setMapOn] = useState(prefs.map), [watch, setWatch] = useState<(typeof VIEWS)[number]>('chief'), [turned, setTurned] = useState(false)
  const [auto, setAutoState] = useState<AutoMode>(readAuto), autoRef = useRef(auto), [beck, setBeck] = useState<Command | null>(null)
  const [banner, setBanner] = useState<Banner | null>(null), [toast, setToast] = useState<{ id: number; text: string } | null>(null), [ticks, setTicks] = useState<Tick[]>([]), links = useRef<Deed[]>([])
  const [step, setStep] = useState(0), stepRef = useRef(-1), leapRef = useRef(0), seenRef = useRef(nothingSeen()), [record, setRecord] = useState<Best | undefined>(() => readRecords()[place]), [best, setBest] = useState(false), crystalTaps = useRef(0)

  const setTool = useCallback((t: Tool | null) => { toolRef.current = t; holdRef.current = null; setToolState(t); if (t) { pickRef.current = null; setPickState(null) } }, [])
  const setPick = useCallback((p: Pick) => { pickRef.current = p; setPickState(p) }, [])
  const say = useCallback((t: Text | string, long = false) => setToast({ id: performance.now() + (long ? .5 : 0), text: typeof t === 'string' ? t : t[tongue.current] }), [])
  const refresh = useCallback(() => { const b = battleRef.current; if (b) setUi(look(b)) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.text.length > 24 ? 4200 : 1900); return () => clearTimeout(t) }, [toast])
  useEffect(() => { let gone = false; void portraits(roster, url => { if (!gone) setFaces(old => old || url) }).then(url => { if (!gone) setFaces(url) }); return () => { gone = true } }, [])
  const foldRef = useRef(folded)
  useEffect(() => { foldRef.current = folded; sizeRef.current() }, [folded])

  // ---- one battle ------------------------------------------------------------------------------------------------------

  useEffect(() => {
    const open = () => {
      const canvas = canvasRef.current!, key = place + '/' + session, old = carry.current?.key === key ? carry.current : null
      let battle: Battle, view: View, map: MiniMap | null = null
      if (old) battle = old.battle
      else {
        const saved = lesson ? null : keptBattle(place, def)
        try { battle = saved ? Battle.unpack(def, saved) : new Battle(def) } catch { dropBattle(place); battle = new Battle(def) }
      }
      try {
        view = new View(canvas, battle, quality, !!quiet?.matches)
        if (mapRef.current) map = new MiniMap(mapRef.current, battle, view.land.lay)
      } catch (error) { console.error(error); setFailed(true); return () => {} }
      const pilot = old?.pilot ?? new Autopilot(battle, { taste: session }), din = new Din(() => new SoundWorker()), mine: Carry = carry.current = { key, battle, pilot, at: old?.at }
      battleRef.current = battle; viewRef.current = view; pilotRef.current = pilot; dinRef.current = din
      pilot.lead(autoRef.current)
      if (!old) {
        setResumed(battle.phase === 'playing'); setTab('towers'); setTool(null); setPick(null); setStep(0); setBest(false); setRecord(readRecords()[place])
        stepRef.current = -1; leapRef.current = lesson && autoRef.current === 'all' ? lesson.steps.length : 0; crystalTaps.current = 0; seenRef.current = nothingSeen(); links.current = []
      }
      setReady(true); setBanner(null); setToast(null); setTicks([]); setBeck(null); setWatch('chief'); setTurned(false); setUi(look(battle))

      const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; view.resize(w, h, { top: Math.min(52, h * .12), bottom: Math.min(foldRef.current ? 62 : 138, h * .26), left: 0, right: 0 }) }, observer = new ResizeObserver(size)
      sizeRef.current = size
      size(); observer.observe(canvas)
      const { core, gates } = battle.map, tall = canvas.clientHeight > canvas.clientWidth
      if (mine.at) view.jump(mine.at.x, mine.at.z, mine.at.dist)
      else view.jump(core.x, core.z - (tall ? 17 : 21), clamp(canvas.clientHeight / 17, 34, 58))

      let raf = 0, last = performance.now(), acc = 0, share = 1, told = 0, mapped = 0, counselled = 0, pinned = 0, over = 0, entered = 0, settled = -1e9, glanced = 0, inHand: Tool | null = null, pin: Point | null = null, marked: Point | null = null, hurtAt = 0, warnedAt = -1e9, walkX = 0, walkZ = 0, peril = 0, beatT = 0, alarmed = -1, shownAt = -1e9, lines = 0
      let shown: Banner | null = null, awake = true
      const waiting: Banner[] = []
      const keep = () => { if (!lesson && battle.phase === 'playing' && battle.wave > 0) keepBattle(place, battle) }
      let settlement: ReturnType<typeof setTimeout> | undefined
      const settle = (won: boolean, now: number) => {
        if (over) return
        over = now
        dropBattle(place)
        const was = readRecords()[place]
        if (won || def.endless) {
          setRecord(noteRecord(place, { stars: battle.stars, slain: battle.tally.slain, wave: battle.wave, chain: battle.tally.chain, odds: battle.tally.odds }))
          setBest(!was || (def.endless ? battle.wave > was.wave : battle.stars > was.stars))
        }
        if (won) completed.current?.()
        playGameSound(won ? 'win' : 'lose'); setTool(null); setPick(null); setBeck(null)
        settlement = setTimeout(() => { if (battleRef.current === battle) setOverlay(won ? 'won' : 'lost') }, won ? 3200 : 2600)
      }

      // ---- what has happened: words
      const show = (b: Banner, now: number) => { shown = b; shownAt = now; setBanner(b) }
      /** A banner never tears another one away before it could be read. Those that cannot wait have a tone of danger. */
      const announce = (b: Banner, now: number) => {
        if (now - shownAt > APART * 1000 || b.tone !== 'feat' && b.tone !== undefined) show(b, now)
        else { waiting.push(b); if (waiting.length > 2) waiting.splice(0, waiting.length - 2) }
      }
      const jot = (icon: GlyphName, text: Text, now: number) => { const line = { id: now + ++lines / 1e3, icon, text: text[tongue.current] }; setTicks(list => [...list.slice(-2), line]) }
      const feat = (deed: Deed | 'yield', sub: Text, kind: Command | null, now: number) => announce({ id: now + ++lines / 1e3, title: FEATS[deed], sub: sub[tongue.current], tone: 'feat', tint: kind ? COMMAND_PLANS[kind].tint : '#e8c26a' }, now)
      /** Turns what has just happened into banners and messages. */
      const notice = (e: Fx, now: number) => {
        const seen = seenRef.current.events, n = e.n ?? 0
        if (e.k !== 'die' && e.k !== 'shoot') seen.add(e.k)
        switch (e.k) {
          case 'order': seen.add('order-' + e.kind); break
          case 'boom': if (e.kind?.startsWith('mine')) seen.add('mineboom'); break
          // ---- feats of arms
          case 'split': feat('split', SAY.split(n), 'wedge', now); break
          case 'ring':
            if (!e.side) { say(TEXT.ringed, true); break }
            seen.add('ring-' + e.kind)
            if (e.kind === 'vee') feat('wings', SAY.wings(n), 'vee', now); else if (e.kind === 'moon') feat('moon', SAY.stood(n), 'moon', now); else feat('ring', SAY.block(n, T_INSIDE), 'snake', now)
            break
          // Who is shut in is known a moment after the ring has closed: it belongs under the same headline.
          case 'shut': {
            const of = [...waiting, shown].find(b => b?.title === FEATS.ring || b?.title === FEATS.wings)
            if (of) { of.sub = SAY.shut(n, e.m ?? 0)[tongue.current]; if (of === shown && now - shownAt < 1200) setBanner({ ...of }) }
            break
          }
          // Several of them may go down at once: one headline is enough.
          case 'topple': if (![...waiting, shown].some(b => b?.title === FEATS.topple && now - b.id < 1500)) feat('topple', SAY.felled(n, UNITS[e.kind as FoeKind].name), 'snake', now); break
          case 'breakout': if (e.side) say(TEXT.brokeOut, true); break
          case 'chain': if (n <= 1) links.current = []; links.current.push(e.kind as Deed); break
          case 'fervour': announce({ id: now + ++lines / 1e3, title: SAY.fervour(n), tone: 'feat', tint: '#f0c667' }, now); break
          case 'rout': if (n >= 26) feat('rout', SAY.rout(n, UNITS[e.kind as FoeKind].name), null, now); else if (n >= 6) jot('rout', SAY.rout(n, UNITS[e.kind as FoeKind].name), now); break
          case 'yield': if (n >= 16) feat('yield', SAY.yield(n), null, now); else if (n >= 4) jot('leader', SAY.yield(n), now); break
          // ---- buildings and studies
          case 'sell': playGameSound('coin'); break
          case 'study': playGameSound('scan'); break
          case 'mine': playGameSound('activate'); break
          case 'learnt': { const r = RESEARCH_BY_ID.get(e.kind ?? ''); if (r) say(r.unlocks ? SAY.opened(r.name) : SAY.learnt(r.name)); break }
          case 'ruin': { const { name } = planOf(e.kind as never); say(e.by ? SAY.razed(name, UNITS[e.by].name) : SAY.ruin(name)); break }
          // ---- hero and core
          case 'herofall': say(TEXT.heroFell); playGameSound('lose'); break
          case 'heroback': if (battle.clock > 1) say(TEXT.heroBack); break
          case 'poor': if (!pilot.leadsHero) { say(TEXT.poor); playGameSound('blocked') } break
          case 'corehit': if (now - hurtAt > 420) { hurtAt = now; playGameSound('leak'); hurtRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }) } break
          case 'rift': announce({ id: now, title: TEXT.rift, sub: SAY.rift(2 - (e.n ?? 1))[tongue.current], tone: 'rift' }, now); break
          // ---- the horde
          case 'wave': {
            const kinds = battle.coming(battle.wave - 1), chief = def.chief?.(battle.wave - 1), final = !def.loop && battle.wave === def.waves.length, boss = !!chief || kinds[0] && worth(UNITS[kinds[0].kind]) > 500
            announce({ id: now, title: chief?.name ?? (final ? TEXT.lastWave : SAY.wave(battle.wave)), sub: chief ? SAY.wave(battle.wave)[tongue.current] : kinds.slice(0, 3).map(k => `${UNITS[k.kind].name[tongue.current]} ×${k.count}`).join(' · '), tone: boss || final ? 'boss' : undefined }, now)
            if (battle.wave > 1) keep()
            break
          }
          case 'horn': if (n) say(SAY.bounty(n)); break
          case 'purse': say(SAY.purse(n)); playGameSound('coin'); break
          case 'raid': announce({ id: now, title: TEXT.raid, sub: SAY.raid(n, UNITS[e.kind as FoeKind].name, placeOf(battle, e.a ?? 0), WARNING)[tongue.current], tone: 'raid' }, now); break
          case 'won': case 'lost': settle(e.k === 'won', now); break
        }
      }

      // ---- what has happened: sounds
      /** How hard the fighting is, and ruins that burn on. Both are only for the ear. */
      let fray = 0, seenShare = 0, looked = 0
      const embers: { x: number; z: number; left: number }[] = []
      const hear = (now: number, dt: number) => {
        const { ear } = view, near = (x: number, z: number) => clamp(1.3 - Math.hypot(x - ear.x, z - ear.z) / ear.far, .1, 1), side = (x: number, z: number) => clamp(((x - ear.x) * ear.c + (z - ear.z) * ear.s) / (ear.far * .7), -.8, .8)
        // Of each sound only the loudest is played: nobody can tell two of them apart that come with the same picture.
        const due = new Map<Noise, { loud: number; at: number; pitch: number }>()
        const call = ([noise, loud = 1, pitch = 1, wait = 0]: Cue, k: number, at: number) => { if (wait) din.play(noise, loud * k, at, pitch, wait); else if (!(due.get(noise)?.loud! >= loud * k)) due.set(noise, { loud: loud * k, at, pitch }) }
        let clashes = 0
        for (const e of battle.fx) {
          const loud = near(e.x, e.z), at = side(e.x, e.z), pace = e.k === 'won' ? 1 : speedRef.current
          for (const [noise, much, pitch, wait = 0] of cues(e)) call([noise, much, pitch, wait / pace], NEWS.has(e.k) ? Math.max(.75, loud) : loud, at)
          if (e.k === 'die') { if (e.n === 0) { clashes += loud; call(['clash'], loud, at) } else if (e.n === 2) call(['sizzle'], loud, at) }
          else if (e.k === 'wreck' || e.k === 'ruin') embers.push({ x: e.x, z: e.z, left: e.k === 'ruin' ? 7 : 5 })
          else if (e.k === 'wave' && def.chief?.(battle.wave - 1)) call(['roar', 1.1, .8, 1.5], 1, at)
          notice(e, now)
        }
        // Not while the game is held: then nobody strikes, and nothing burns.
        const on = overlayRef.current === null, playing = on && battle.phase === 'playing'
        let hack = 0, fire = 0
        if (playing) for (const w of battle.walls) if (w.hurt < .1) { const loud = near(w.x, w.z); hack = Math.max(hack, loud); call([STRUCK[w.grade]], loud, side(w.x, w.z)) }
        for (const [noise, { loud, at, pitch }] of due) din.play(noise, loud, at, pitch)
        for (const p of battle.pools) if (p.kind === 'fire') fire += near(p.x, p.z) * p.r * .16
        for (let i = embers.length - 1; i >= 0; i--) { const o = embers[i]; if (on) o.left -= dt * speedRef.current; if (o.left <= 0) embers.splice(i, 1); else fire += near(o.x, o.z) * .3 }
        fray = fray * Math.exp(-dt * 2.2) + clashes
        const { crowd: c } = battle, { count } = c
        // How much of the crowd is in the picture: a sample tells it well enough.
        if (now - looked > 200) { looked = now; let all = 0, here = 0; for (let i = 0, by = Math.max(1, Math.floor(c.n / 90)); i < c.n; i += by) if (c.alive[i]) { all++; if (view.near(c.x[i], c.z[i]) > 0) here++ } seenShare = all ? here / all : 0 }
        // The fireworks and the last crash are heard to the end, although the battle is over.
        if (over) din.frame(now - over < 9000)
        else din.frame(on, { feet: playing ? (seenShare * (count[0] + count[1]) / 360) ** .55 : 0, wings: seenShare * (count[2] + count[3]) / 120, fire: Math.sqrt(fire), fray: clamp(fray / 16, 0, 1) ** .7 + hack * .2 })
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

      // ---- what is about to happen
      let peeked: { k: Command; at: number; plan: ReturnType<typeof foresee> | null } | null = null
      /** Shows what the tool in hand would do where it is held, or what a tap on the button under the mouse would do. */
      const hold = (now: number) => {
        const t = toolRef.current, h = holdRef.current, hint = view.marks.hint, k = peek.current
        hint.ghost = null; hint.planned = []; hint.trap = null; hint.sign = null; hint.plan = null
        if (!t) {
          if (k && isGrand(k) && !overlayRef.current && battle.can(k) && !battle.wait[k]) {
            if (peeked?.k !== k || now - peeked.at > 300) { const o = counsel(battle, k); peeked = { k, at: now, plan: o ? foresee(battle, k, o.x, o.z) : null } }
            hint.plan = peeked.plan
          } else peeked = null
          if (aimKey.current) { aimKey.current = ''; setAim(null) }
          return
        }
        let next: Aim
        if (t.do === 'build') {
          next = { text: TEXT.aimBuild, tone: 'idle', ok: false, set: false }
          if (h) {
            const p = battle.snap(h.x, h.z), can = battle.canPlace(t.kind, p.x, p.z), way = can.ok ? battle.foresee(t.kind, p.x, p.z) : 'no'
            hint.ghost = { kind: t.kind, ...p, state: way, turn: battle.doorSide({ ...p, half: planOf(t.kind).size / 2 }), range: isTower(t.kind) ? towerStats(t.kind, 1, 0, [], battle.studies).range : 0 }
            seenRef.current.ghosts.add(way)
            next = { text: way === 'no' ? TEXT.why[can.why!] : TEXT[way], tone: way, ok: can.ok && battle.gold >= planOf(t.kind).cost, set: h.set }
            if (can.ok && !next.ok) next.extra = TEXT.noGold
          }
          if (isCamp(t.kind) && battle.mouths >= battle.fed && !next.extra) next.extra = SAY.oneTooMany(battle.fed)
        } else if (t.do === 'wall') {
          const grade = WALLS.indexOf(t.wall), price = battle.wallPrice(grade)
          next = { text: TEXT.aimWall, tone: 'idle', ok: false, set: false }
          if (h) {
            const [a, b] = h.a && h.b ? [h.a, h.b] : battle.spanWall(h.x, h.z), work = battle.planWall(a, b, grade), dam = battle.dams(a, b), tone = dam.ways && !dam.gaps ? 'clear' : 'detour'
            hint.planned = work.map((p, i) => ({ ...(p as { x: number; z: number; c: number; s: number }), state: battle.gold < price * (i + 1) ? 'no' : tone })); hint.grade = grade
            next = work.length ? { text: SAY.pieces(work.length, work.length * price), extra: SAY.dams(dam, battle.roads.length), tone: battle.gold < price ? 'no' : tone, ok: battle.gold >= price && battle.hero.i >= 0, set: h.set } : { text: battle.walls.length >= battle.wallLimit ? TEXT.wallLimit : TEXT.wallBad, tone: 'no', ok: false, set: h.set }
            if (battle.gold < price) next.extra = TEXT.noGold
            if (battle.hero.i < 0) next.extra = TEXT.heroAway
          }
        } else if (t.do === 'order') {
          const { command: c, by } = t, how = by === 'drag' ? TEXT.letGo : by === 'key' ? TEXT.keyGo : h?.best ? TEXT.bestPlace : undefined
          if (isGrand(c)) {
            next = { text: by === 'hand' ? TEXT.aimFeat : COMMAND_PLANS[c].about, tone: 'idle', ok: false, set: false }
            if (h) { const o = hint.plan = foresee(battle, c, h.x, h.z, h.aim); next = { text: SAY.feat(o, o.target?.def.name), extra: o.powder > 5 && !o.why ? SAY.powder(o.powder) : how, tone: o.why ? 'no' : o.powder > 5 || o.need && o.heads < o.need ? 'detour' : 'clear', ok: !o.why, set: h.set } }
          } else {
            const men = militia(Math.max(0, battle.wave - 1), battle.studies).count, sum = SAY.sally(men, commandLast('militia', battle.studies))
            next = { text: c === 'drums' ? COMMAND_PLANS.drums.about : TEXT.aimOrder, extra: c === 'militia' ? sum : undefined, tone: 'idle', ok: false, set: false }
            if (h) {
              const towers = battle.guns(h.x, h.z), ok = c === 'drums' || (c === 'militia' ? !!battle.tunnel(h.x, h.z) : towers > 0)
              hint.sign = { kind: c, x: h.x, z: h.z, r: COMMAND_PLANS[c].radius, ok }
              next = { text: c === 'drums' ? COMMAND_PLANS.drums.about : c === 'militia' ? ok ? sum : TEXT.noSally : SAY.aims(towers), extra: c === 'drums' ? undefined : how, tone: ok ? 'clear' : 'no', ok, set: h.set }
            }
          }
        } else if (t.do === 'flag') {
          const camp = battle.byId(t.id)
          if (!camp?.camp) { setTool(null); return }
          const how = battle.stanceOf(camp), tip = how === 'flank' || how === 'ambush' ? TEXT.aimVerge : TEXT.aimFlag
          next = { text: tip, tone: 'idle', ok: false, set: false }
          if (h) { const ok = battle.canPlant(h.x, h.z); hint.sign = { kind: 'flag', x: h.x, z: h.z, r: 2.4, ok, from: { x: camp.x, z: camp.z } }; next = { text: ok ? tip : TEXT.flagBad, tone: ok ? 'clear' : 'no', ok, set: h.set } }
        } else {
          const left = battle.mineLimit - battle.mines.length - battle.hero.work.filter(o => o.do === 'mine').length
          next = { text: TEXT.aimMine, extra: SAY.minesLeft(Math.max(0, left)), tone: 'idle', ok: false, set: false }
          if (h) {
            const g = battle.map.ground, fits = g.inside(h.x, h.z) && g.clearAt(h.x, h.z) >= .3 && !g.occ[g.cell(h.x, h.z)], rich = battle.gold >= MINE_PLANS[t.mine].cost, ok = fits && left > 0 && rich && battle.hero.i >= 0
            hint.trap = { kind: t.mine, x: h.x, z: h.z, ok }
            next = { text: !fits ? TEXT.mineBad : left <= 0 ? TEXT.mineLimit : !rich ? TEXT.noGold : battle.hero.i < 0 ? TEXT.heroAway : MINE_PLANS[t.mine].about, extra: SAY.minesLeft(Math.max(0, left)), tone: ok ? 'clear' : 'no', ok, set: h.set }
          }
        }
        const key = JSON.stringify(next)
        if (key !== aimKey.current) { aimKey.current = key; setAim(next) }
      }

      /** The part of the field that neither the coach's card nor the buttons cover, from top to bottom. What stands at the right edge is not in the way of a mark, which comes to the middle. */
      const strip = (h: number): [number, number] => {
        const all = root.current!, at = all.getBoundingClientRect(), k = h / Math.max(1, at.height), edge = (s: string, end: 'top' | 'bottom', none: number) => { const r = all.querySelector(s)?.getBoundingClientRect(); return r?.height && r.left < at.left + at.width * .6 ? (r[end] - at.top) * k : none }
        const upright = canvas.clientWidth < 620 && h >= 480, top = Math.max(edge('.kg-coach', 'bottom', 0), edge('.kg-top', 'bottom', 0), upright ? edge('.kg-scouts[data-shown]', 'bottom', 0) : 0), bottom = Math.min(edge('.kg-deck', 'top', h), edge('.kg-aim', 'top', h), upright ? edge('.kg-table', 'top', h) : h)
        return bottom - top > 24 ? [top, bottom] : [h * .3, h * .72]
      }
      /** The arrow must not end up under the coach's card or the buttons. */
      const reveal = (w: number, h: number, span?: number) => {
        if (!pin || !span && view.watch !== 'chief') return
        const p = view.spot(pin.x, 0, pin.z), [top, bottom] = strip(h), room = Math.min(40, (bottom - top) / 3)
        if (span || p.x < w * .16 || p.x > w * .8 || p.y < top + room || p.y > bottom - room / 2) view.present(pin.x, pin.z, top, bottom, span)
      }
      /** Moves the lesson on and points at what it is about. */
      const teach = (now: number) => {
        const el = pinRef.current
        if (!lesson || overlayRef.current) { if (el) el.hidden = true; return }
        const { steps } = lesson
        let i = Math.max(0, stepRef.current, leapRef.current)
        while (i < steps.length && steps[i].until?.(battle, seenRef.current) && (i !== stepRef.current || now - entered > 900)) i++
        const w = canvas.clientWidth, h = canvas.clientHeight
        if (i !== stepRef.current) {
          stepRef.current = i; entered = pinned = now
          setStep(i)
          const s = steps[i], { hero: { i: who }, crowd: c } = battle
          if (!s?.hold) battle.start()
          pin = s?.pin?.(battle) ?? null
          const at = pointAt(s, battle), home = TABS.find(t => wares(battle, t).some(o => o.id === at)), held = toolRef.current
          if (home) {
            setTab(home); setFolded(false)
            // Whatever the step before was about is put away. Otherwise a tap on the new mark would put down the old thing once more.
            if (held && !sameTool(held, wares(battle, home).find(o => o.id === at)!.tool)) setTool(null)
          }
          if (s?.look === 'gate') view.focus(gates[0].x, 8, 36)
          else if (s?.look === 'core') view.focus(core.x, core.z - 9, 36)
          else if (s?.look === 'hero' && who >= 0) view.focus(c.x[who], c.z[who] - 3, 26)
          else reveal(w, h, s?.look === 'pin' ? 34 : undefined)
          marked = pin; settled = now
        }
        // The new card has another height, and on a small screen it steps aside for whatever is in hand. For a moment the mark is kept clear of them all, unless a finger is on the map.
        if (toolRef.current !== inHand) { inHand = toolRef.current; settled = now }
        if (now - settled < 1400 && now - glanced > 170) { glanced = now; if (pointers.current.size) settled = -1e9; else reveal(w, h) }
        const s = steps[i]
        if (s?.pin && now - pinned > 450) {
          pinned = now
          pin = s.pin(battle)
          // The next place on the list, or a block that has only just come up. What merely walks along is left to the player's own eyes.
          if (pin && (!marked || Math.hypot(pin.x - marked.x, pin.z - marked.z) > 5)) reveal(w, h, !marked && s.look === 'pin' ? 30 : undefined)
          marked = pin
        }
        if (!el) return
        // A place to build on is marked on the ground itself, so that a tap on the mark lands right; anything standing there from above.
        const at = s?.pin && pin ? view.spot(pin.x, pointAt(s, battle) && !pointAt(s, battle)!.includes('-') ? 0 : 2.6, pin.z) : null, seen = !!at && at.x > 0 && at.x < w && at.y > 0 && at.y < h
        el.hidden = !seen
        if (seen) el.style.transform = `translate(${at!.x.toFixed(1)}px, ${at!.y.toFixed(1)}px)`
      }

      // ---- the loop
      const steer = (dt: number) => {
        const { hero } = battle, { ear: { c, s } } = view
        let right = 0, up = 0, cx = 0, cy = 0
        if (!overlayRef.current) for (const k of keysRef.current) { const h = HERO_KEYS[k], p = PAN_KEYS[k]; if (h) { right += h[0]; up += h[1] } if (p) { cx += p[0]; cy += p[1] } }
        // Forward is where the player looks, also behind the hero.
        hero.px = right * c + up * s; hero.pz = right * s - up * c
        if (cx || cy) { view.pan(cx * dt * 900, cy * dt * 900); seenRef.current.panned = true }
      }
      const frame = (now: number) => {
        raf = requestAnimationFrame(frame)
        const real = Math.min(.25, Math.max(0, now - last) / 1000), dt = Math.min(.1, real), held = overlayRef.current, running = held === null && (battle.phase === 'ready' || battle.phase === 'playing'), pace = speedRef.current * view.tempo
        last = now
        steer(dt)
        if (running) {
          acc += dt * pace
          pilot.busy = !!toolRef.current
          let n = 0
          for (; acc >= DT && n < STEP_CAP; n++) { acc -= DT; pilot.step(DT); battle.step() }
          if (acc >= DT) acc = 0
          share = clamp(acc / DT, 0, 1)
          const { hero: { i }, crowd: c } = battle
          if (i >= 0) {
            if (walkX) seenRef.current.walked += Math.min(1, Math.hypot(c.x[i] - walkX, c.z[i] - walkZ))
            walkX = c.x[i]; walkZ = c.z[i]
            if (!pilot.leadsHero && now - warnedAt > 12_000 && doomed(battle, walkX, walkZ, 0)) { warnedAt = now; say(TEXT.duck) }
          }
        }
        hear(now, real)
        view.handle(battle.fx); battle.fx.length = 0
        dread(now, dt, running)
        hold(now)
        const p = pickRef.current, t = toolRef.current, hint = view.marks.hint, foe = p?.do === 'foe' ? battle.squads.list.find(q => q.id === p.id && q.count) ?? null : null
        if (p?.do === 'building' && !battle.byId(p.id) || p?.do === 'wall' && !battle.walls.some(w => w.id === p.id) || p?.do === 'foe' && !foe) setPick(null)
        hint.eye = foe; view.works.selected = p?.do === 'building' ? p.id : 0
        hint.roads = roadsRef.current || !!t && (t.do === 'build' || t.do === 'wall' || t.do === 'flag') || !!lesson?.steps[stepRef.current]?.roads && !overlayRef.current
        // Held by the player everything stands still. Before the battle and after it the field lives on.
        view.frame(running ? dt * pace : held === 'pause' ? 0 : dt, real, share)
        teach(now)
        if (waiting.length && now - shownAt > APART * 1000) show(waiting.shift()!, now)
        else if (shown && now - shownAt > STAYS * 1000) { shown = null; setBanner(null) }
        if (now - mapped > 160 && map) { mapped = now; map.draw(view.frameOnGround) }
        if (now - told > 110) {
          told = now; setUi(look(battle))
          setTicks(list => (list.length && now - list[0].id > 3600 ? list.slice(1) : list))
          if (watchRef.current !== view.watch) { watchRef.current = view.watch; setWatch(view.watch) }
          setTurned(Math.abs(view.turned) > .06)
        }
        if (now - counselled > 420) {
          counselled = now
          const taught = lesson?.steps[stepRef.current]
          setBeck(running && !t && autoRef.current !== 'all' && !taught?.point ? advice(battle)?.kind ?? null : null)
        }
        if (awake) { awake = false; root.current?.setAttribute('data-drawn', '') }
      }
      raf = requestAnimationFrame(frame)
      // Checks look at the battle through its element, and get on with it faster than anybody could watch.
      Object.assign(root.current!, { battle, view, pilot, skip: (seconds: number) => {
        for (const until = battle.clock + seconds; battle.clock < until && battle.phase === 'playing';) { pilot.step(DT); battle.step(); for (const e of battle.fx) notice(e, performance.now()); battle.fx.length = 0 }
        setUi(look(battle))
      } })

      const pause = () => { keysRef.current.clear(); if (overlayRef.current === null && !over) { keep(); setOverlay('pause') } }
      // With everything handed over the battle goes on while the player looks elsewhere. Out of sight the browser holds it by itself.
      const blur = () => { if (autoRef.current === 'all') keysRef.current.clear(); else pause() }
      const hidden = () => { if (document.hidden) { blur(); din.frame(false); keep() } }
      const wheel = (e: WheelEvent) => { e.preventDefault(); const at = local(canvas, e); view.zoom(Math.exp(-e.deltaY * (e.deltaMode === 1 ? .05 : .0016)), at.x, at.y) }
      const lift = (e: KeyboardEvent) => { const k = e.key.toLowerCase(); keysRef.current.delete(k); release.current(k) }
      const calm = () => { view.calm = !!quiet?.matches }
      window.addEventListener('blur', blur); window.addEventListener('pagehide', keep); window.addEventListener('keyup', lift); document.addEventListener('visibilitychange', hidden)
      canvas.addEventListener('wheel', wheel, { passive: false }); quiet?.addEventListener('change', calm)
      return () => {
        clearTimeout(settlement); keep(); cancelAnimationFrame(raf); observer.disconnect(); mine.at = view.centre; sizeRef.current = () => {}
        window.removeEventListener('blur', blur); window.removeEventListener('pagehide', keep); window.removeEventListener('keyup', lift); document.removeEventListener('visibilitychange', hidden)
        canvas.removeEventListener('wheel', wheel); quiet?.removeEventListener('change', calm)
        din.dispose(); view.dispose()
        battleRef.current = null; viewRef.current = null; pilotRef.current = null; dinRef.current = null; setReady(false)
      }
    }
    // The page is painted first: laying out a battlefield takes a moment.
    let close = () => {}
    const opening = setTimeout(() => { close = open() }, 30)
    return () => { clearTimeout(opening); close() }
  }, [def, lesson, place, say, session, quality, setOverlay, setPick, setTool])

  // ---- commands --------------------------------------------------------------------------------------------------------

  const battle = battleRef.current, keysRef = useRef(new Set<string>()), watchRef = useRef<(typeof VIEWS)[number]>('chief')
  const deny = (t: Text) => { say(t); playGameSound('blocked') }
  const handOver = () => canvasRef.current?.focus({ preventScroll: true })
  const begin = () => {
    const b = battleRef.current
    if (!b) return
    dinRef.current?.wake()
    if (!lesson) b.start()
    setOverlay(null)
    if (!resumed) viewRef.current?.arrive()
    if (autoRef.current !== 'off') say(SAY.auto(autoRef.current))
    handOver()
  }
  const restart = () => { dropBattle(place); if (battleRef.current) battleRef.current.phase = 'lost'; setOverlay('start'); setSession(n => n + 1) }
  const resume = () => { setOverlay(null); dinRef.current?.wake(); handOver() }
  const togglePause = () => {
    if (overlayRef.current === 'pause') resume()
    else if (overlayRef.current === null && battle && battle.phase !== 'won' && battle.phase !== 'lost') { keysRef.current.clear(); setTool(null); refresh(); setOverlay('pause') }
  }
  const chooseQuality = (q: Quality) => { if (q === quality) return; writePrefs({ quality: q }); setFailed(false); setQuality(q) }
  const callWave = () => {
    const b = battleRef.current
    if (!b || overlayRef.current) return
    if (b.phase === 'ready') { b.start(); return }
    if (b.wave && b.horn < 1) { deny(TEXT.winded); return }
    seenRef.current.events.add('call'); b.callWave(); refresh()
  }

  /** Gives a command at a place. If that lies outside the picture, the camera glides there. */
  const send = (k: Command, at: Point, way?: Point) => {
    const b = battleRef.current, v = viewRef.current
    if (!b || !v) return false
    if (!b.give(k, at.x, at.z, way)) { deny(k === 'focus' ? SAY.aims(0) : k === 'militia' ? TEXT.noSally : b.crowd.count[0] ? TEXT.nobody : TEXT.nothing); return false }
    const p = v.spot(at.x, 0, at.z), w = v.canvas.clientWidth, h = v.canvas.clientHeight
    if (k !== 'drums' && v.watch === 'chief' && (p.x < w * .1 || p.x > w * .9 || p.y < h * .14 || p.y > h * .76)) v.focus(at.x, at.z)
    refresh()
    return true
  }
  const resting = (k: Command) => { const b = battleRef.current!; if (b.wait[k] <= 0) return false; deny(SAY.rests(COMMAND_PLANS[k].name, Math.ceil(b.wait[k]))); return true }
  const allowed = (k: Command) => { const b = battleRef.current; return !!b && !overlayRef.current && b.phase === 'playing' && b.can(k) }
  /** One tap: where it does most, as an old campaigner sees it. */
  const strike = (k: Command) => {
    const b = battleRef.current
    if (!b || !allowed(k) || resting(k)) return
    if (toolRef.current?.do === 'order') setTool(null)
    const o = counsel(b, k)
    if (o) send(k, o); else deny(k === 'focus' ? SAY.aims(0) : k === 'militia' ? TEXT.noSally : b.crowd.count[0] ? TEXT.nobody : TEXT.nothing)
  }
  const inside = (e: Spot): Hold | null => {
    const v = viewRef.current, el = canvasRef.current
    if (!v || !el || document.elementFromPoint(e.clientX, e.clientY)?.closest('.kg-table, .kg-dock')) return null
    const p = local(el, e), g = v.ground(p.x, p.y - (e.pointerType === 'mouse' ? 0 : ABOVE))
    return g && { ...g, set: false }
  }
  const hands: Hands = {
    tap: strike,
    hold: k => {
      const b = battleRef.current, v = viewRef.current, t = toolRef.current
      if (!b || !v || !allowed(k) || resting(k)) return
      if (t?.do === 'order' && t.command === k) { setTool(null); return }
      playGameSound('pick'); setTool({ do: 'order', command: k, by: 'hand' })
      const o = counsel(b, k)
      if (o) { holdRef.current = { x: o.x, z: o.z, set: true, best: true }; if (k !== 'drums' && v.watch === 'chief' && !(v.near(o.x, o.z) > 0)) v.focus(o.x, o.z) }
    },
    lift: k => {
      if (!allowed(k) || resting(k) || k === 'drums') return false
      playGameSound('pick'); setTool({ do: 'order', command: k, by: 'drag' })
      return true
    },
    drag: e => { const t = toolRef.current; if (t?.do === 'order' && t.by === 'drag') holdRef.current = inside(e) },
    drop: e => {
      const t = toolRef.current
      if (t?.do !== 'order' || t.by !== 'drag') return
      const h = inside(e)
      setTool(null)
      if (h && send(t.command, h)) seenRef.current.events.add('aimed')
    },
    lose: () => { if (toolRef.current?.do === 'order') setTool(null) },
    about: k => { peek.current = k; setAbout(k) },
  }
  // A key works like its button: struck it goes where it does most, held it shows the plan under the mouse and strikes there once it is let go.
  const cast = useRef<Cast | null>(null)
  const pressKey = (k: Command) => {
    if (!allowed(k) || cast.current || resting(k)) return
    const o: Cast = cast.current = { k, open: false, timer: setTimeout(() => {
      o.open = true
      if (!allowed(k)) return
      setTool({ do: 'order', command: k, by: 'key' })
      const b = battleRef.current!, at = cursor.current && viewRef.current?.ground(cursor.current.x, cursor.current.y), c = at ? null : counsel(b, k)
      if (at) holdRef.current = { ...at, set: false }; else if (c) holdRef.current = { x: c.x, z: c.z, set: false }
    }, HELD) }
  }
  const release = useRef((_: string) => {})
  release.current = key => {
    const o = cast.current
    if (!o || ORDER_KEYS[o.k] !== key) return
    clearTimeout(o.timer); cast.current = null
    if (!o.open) { strike(o.k); return }
    const t = toolRef.current, h = holdRef.current
    if (t?.do !== 'order' || t.by !== 'key') return
    setTool(null)
    if (h && send(t.command, h)) seenRef.current.events.add('aimed')
  }

  const glide = (x: number, z: number, span: number) => { const v = viewRef.current; if (!v) return; if (v.watch !== 'chief') v.look('chief'); v.focus(x, z, Math.min(v.centre.dist, span)) }
  const seeGate = (gate: number) => { const g = battleRef.current?.door(gate); if (g) glide(g.x + g.dx * 10, g.z + g.dz * 10, 36) }
  const seeBoss = () => { const b = battleRef.current, o = ui?.boss; if (b && o) { glide(b.crowd.x[o.i], b.crowd.z[o.i], 30); say(o.hint, true) } }
  const seeHero = () => { const b = battleRef.current; if (b && b.hero.i >= 0) glide(b.crowd.x[b.hero.i], b.crowd.z[b.hero.i], 28); else say(TEXT.heroAway) }
  const nextView = () => {
    const v = viewRef.current, b = battleRef.current
    if (!v || !b) return
    let to = VIEWS[(VIEWS.indexOf(v.watch) + 1) % VIEWS.length]
    if (to === 'hero' && b.hero.i < 0) to = 'front'
    v.look(to); watchRef.current = to; setWatch(to); say(TEXT.views[to]); playGameSound('action')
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
  const cycleSpeed = () => { const s = speedRef.current >= 3 ? 1 : speedRef.current + 1; speedRef.current = s; setSpeed(s); writePrefs({ speed: s }) }
  const toggleRoads = () => { roadsRef.current = !roadsRef.current; setRoads(roadsRef.current) }
  const toggleMap = () => { setMapOn(!mapOn); writePrefs({ map: !mapOn }) }
  const toggleFold = () => { setFolded(!folded); setHint(null); writePrefs({ fold: !folded }) }
  /** Hands the battle over, or a part of it. A lesson has nothing left to teach once everything is in other hands. */
  const chooseAuto = (m: AutoMode) => {
    autoRef.current = m; setAutoState(m); writeAuto(m); pilotRef.current?.lead(m)
    if (lesson && m === 'all') leapRef.current = lesson.steps.length
    setPick(null); setBeck(null); say(SAY.auto(m)); playGameSound(m === 'off' ? 'action' : 'activate'); handOver()
  }
  const openAuto = () => { if (pickRef.current?.do === 'auto') setPick(null); else { setTool(null); setPick({ do: 'auto' }) } playGameSound('action') }
  const inStock = (w: Ware) => {
    if (!w.open) { deny(TEXT.locked); return false }
    if (w.left !== undefined && w.left <= 0) { deny(w.tool.do === 'wall' ? TEXT.wallLimit : TEXT.mineLimit); return false }
    return true
  }
  const takeWare = (w: Ware) => { if (!inStock(w)) return; playGameSound('pick'); setTool(sameTool(toolRef.current, w.tool) ? null : w.tool) }
  const trade: Trade = {
    lift: w => { if (overlayRef.current || !inStock(w)) return false; playGameSound('pick'); setTool(w.tool); return true },
    drag: e => { if (toolRef.current) holdRef.current = inside(e) },
    drop: e => {
      const h = inside(e), t = toolRef.current
      if (!t || !h) { setTool(null); return }
      // Where it cannot stand the outline stays, so that the player can move it a little.
      holdRef.current = { ...h, set: e.pointerType !== 'mouse' }; commit(false)
    },
    lose: () => setTool(null),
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
      pilotRef.current?.yield(); playGameSound('action')
    } else if (t.do === 'order') {
      if (!send(t.command, h, h.aim)) return
      if (!h.best) seenRef.current.events.add('aimed')
      setTool(null)
      return
    } else if (t.do === 'flag') {
      if (!b.plant(t.id, h)) { deny(TEXT.flagBad); return }
      say(b.bare(t.id) ? TEXT.bare : TEXT.flagged); setTool(null); setPick({ do: 'building', id: t.id }); refresh()
      return
    } else {
      if (b.hero.i < 0) { deny(TEXT.heroAway); return }
      if (b.gold < MINE_PLANS[t.mine].cost) { deny(TEXT.noGold); return }
      done = b.orderMine(h.x, h.z, t.mine)
      if (!done) { deny(b.mines.length >= b.mineLimit ? TEXT.mineLimit : TEXT.mineBad); return }
      pilotRef.current?.yield(); playGameSound('action')
    }
    if (!done) return
    // Mines go on until the player has had enough of them; anything else is put away once it has been placed.
    if (t.do === 'mine' && b.mines.length + b.hero.work.length < b.mineLimit || again) holdRef.current = h.set ? null : h
    else setTool(null)
    refresh()
  }
  const acts: Acts = {
    upgrade: (id, calling = 0) => { const b = battleRef.current, o = b?.byId(id); if (!b || !o) return; if (b.gold < b.upgradePrice(o)) deny(TEXT.noGold); else b.upgrade(id, calling); refresh() },
    train: (id, skill) => { const b = battleRef.current; if (b && !b.train(id, skill)) deny(TEXT.noGold); refresh() },
    sell: id => { const b = battleRef.current, o = b?.byId(id); if (o) pilotRef.current?.clear(o); b?.sell(id); setPick(null); refresh() },
    study: (id, topic) => { const b = battleRef.current; if (b && !b.study(id, topic)) deny(TEXT.noGold); refresh() },
    callOff: (id, at) => { const back = battleRef.current?.callOff(id, at); if (back) { say(SAY.calledOff(back)); playGameSound('coin') } refresh() },
    raze: id => { const b = battleRef.current, w = b?.walls.find(o => o.id === id); if (w) pilotRef.current?.clear(w); b?.razeWall(id); setPick(null); playGameSound('push'); refresh() },
    order: (id, stance) => { battleRef.current?.order(id, stance); playGameSound('activate'); refresh() },
    orderAll: stance => { const n = battleRef.current?.orderAll(stance) ?? 0; say(SAY.ordered(STANCE_PLANS[stance].name, n)); playGameSound('activate'); refresh() },
    flag: (id, on) => { if (on) setTool({ do: 'flag', id }); else { battleRef.current?.plant(id, null); say(TEXT.unflagged) } playGameSound('action'); refresh() },
    arrange: (id, form) => { battleRef.current?.arrange(id, form); say(form ? SAY.arranged(FORM_PLANS[form].name) : TEXT.formAutoAbout); refresh() },
    gang: (id, on) => { const b = battleRef.current; if (!b) return; if (!b.studies['tac-trio']) { deny(TEXT.lesson); return } b.gang(id, on); playGameSound('activate'); refresh() },
    feat: (k, id) => { const b = battleRef.current, q = b?.squads.list.find(o => o.id === id && o.count); if (b && q && allowed(k) && !resting(k) && send(k, against(b, k, q))) setPick(null) },
    close: () => setPick(null),
  }

  // ---- hands -----------------------------------------------------------------------------------------------------------

  const pointers = useRef(new Map<number, { x: number; y: number; sx: number; sy: number; button: number; mouse: boolean }>())
  /** Where the mouse is over the field, for commands given by a key. */
  const cursor = useRef<{ x: number; y: number } | null>(null)
  const gesture = useRef({ moved: false, pinch: 0, twist: 0, bent: 0, drag: 'pan' as 'pan' | 'ghost' | 'line' | 'aim' | 'turn', from: null as Point | null })
  const tap = (x: number, y: number, button: number, mouse: boolean, again: boolean) => {
    const b = battleRef.current, v = viewRef.current
    if (!b || !v || overlayRef.current) return
    const g = v.ground(x, y), t = toolRef.current
    if (button === 2 && t) { setTool(null); return }
    if (t) {
      if (!g) return
      const was = holdRef.current
      // A finger puts the outline down first; the tick or a second tap on the same spot carries it out. Where it cannot stay, the next tap moves it.
      if (mouse || t.do === 'flag' || was?.set && aim?.ok && Math.hypot(was.x - g.x, was.z - g.z) < (t.do === 'build' ? planOf(t.kind).size / 2 : 1.6)) { if (mouse || t.do === 'flag') holdRef.current = { x: g.x, z: g.z, set: false }; commit(again) }
      else holdRef.current = { x: g.x, z: g.z, set: true }
      return
    }
    if (button !== 2) {
      const badge = v.badge(x, y), house = badge?.side && b.byId(badge.home) || v.building(x, y)
      if (house) { setPick({ do: 'building', id: house.id }); playGameSound('action'); return }
      const wall = badge ? null : v.wall(x, y)
      if (wall) { setPick({ do: 'wall', id: wall.id }); playGameSound('action'); return }
      const foe = badge && !badge.side ? badge : v.squad(x, y, 0)
      if (foe && b.entered(foe)) { setPick({ do: 'foe', id: foe.id }); seenRef.current.events.add('inspect'); playGameSound('action'); return }
      if (pickRef.current) { setPick(null); return }
    }
    if (!g) return
    if (b.hero.i < 0) { say(TEXT.heroAway); return }
    if (b.moveHero(g.x, g.z)) v.ping(g.x, g.z)
    pilotRef.current?.yield(); playGameSound('walk')
  }
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = local(e.currentTarget, e), v = viewRef.current, list = pointers.current, g = gesture.current, mouse = e.pointerType === 'mouse', t = toolRef.current
    dinRef.current?.wake()
    e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus({ preventScroll: true })
    list.set(e.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y, button: e.button, mouse })
    if (!v) return
    v.settle()
    if (list.size === 1) {
      g.moved = false; g.pinch = 0; g.drag = e.button === 2 || e.button === 1 ? 'turn' : 'pan'; g.from = v.ground(p.x, p.y)
      const h = holdRef.current
      if (t && e.button === 0) {
        if (t.do === 'wall') g.drag = 'line'
        else if (t.do === 'order') { g.drag = 'aim'; if (g.from) holdRef.current = { ...g.from, set: false } }
        else if (!mouse && h) { const s = v.spot(h.x, .5, h.z); if (Math.hypot(s.x - p.x, s.y - p.y) < 64) g.drag = 'ghost' }
      }
    } else if (list.size === 2) {
      const [a, b] = [...list.values()]
      // A second finger means the map, and takes back what the first one was about to order.
      if (g.drag === 'aim') holdRef.current = null
      g.pinch = Math.hypot(a.x - b.x, a.y - b.y); g.twist = Math.atan2(b.y - a.y, b.x - a.x); g.bent = 0; g.moved = true; g.drag = 'pan'
    }
  }
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = local(e.currentTarget, e), v = viewRef.current, list = pointers.current, g = gesture.current, own = list.get(e.pointerId)
    if (e.pointerType === 'mouse') cursor.current = p
    if (!v) return
    if (!own) { if (e.pointerType === 'mouse' && toolRef.current && !holdRef.current?.best) { const at = v.ground(p.x, p.y); holdRef.current = at && { ...at, set: false } } else if (e.pointerType === 'mouse' && holdRef.current?.best && Math.hypot(e.movementX, e.movementY) > 2) holdRef.current = null; return }
    const dx = p.x - own.x, dy = p.y - own.y
    own.x = p.x; own.y = p.y
    if (list.size >= 2) {
      const [a, b] = [...list.values()], d = Math.hypot(a.x - b.x, a.y - b.y), way = Math.atan2(b.y - a.y, b.x - a.x)
      if (g.pinch > 0 && d > 10) {
        v.zoom(d / g.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); v.pan(dx / 2, dy / 2); g.pinch = d; seenRef.current.panned = true
        // The view only turns once two fingers clearly mean it.
        const by = way - g.twist - Math.round((way - g.twist) / Math.PI / 2) * Math.PI * 2; g.twist = way; g.bent += by
        if (Math.abs(g.bent) > .22) v.swing(-by)
      }
      return
    }
    if (!g.moved && Math.hypot(p.x - own.sx, p.y - own.sy) > (own.mouse ? 5 : 10)) {
      g.moved = true
      if (g.drag === 'pan') { v.pan(p.x - own.sx, p.y - own.sy); seenRef.current.panned = true; return }
    }
    if (!g.moved) return
    const at = v.ground(p.x, p.y)
    if (g.drag === 'pan') v.pan(dx, dy)
    else if (g.drag === 'turn') v.swing(dx * .006, dy * .004)
    else if (g.drag === 'ghost' && at) holdRef.current = { ...at, set: true }
    else if (g.drag === 'aim' && at && g.from) holdRef.current = { ...g.from, set: false, aim: at }
    else if (g.drag === 'line' && at && g.from) holdRef.current = { ...at, set: false, a: g.from, b: at }
  }
  const onPointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const list = pointers.current, own = list.get(e.pointerId), g = gesture.current, last = list.size === 1
    list.delete(e.pointerId)
    if (!own) return
    if (g.drag === 'aim') { if (last && holdRef.current) commit(false) }
    else if (!g.moved && last) { const p = local(e.currentTarget, e); tap(p.x, p.y, own.button, own.mouse, e.shiftKey) }
    else if (g.drag === 'line' && last && holdRef.current?.a) { if (own.mouse) commit(e.shiftKey); else holdRef.current = { ...holdRef.current, set: true } }
    if (list.size < 2) g.pinch = 0
  }
  const onPointerCancel = (e: ReactPointerEvent<HTMLCanvasElement>) => { if (!pointers.current.delete(e.pointerId)) return; if (gesture.current.drag === 'aim') holdRef.current = null; if (pointers.current.size < 2) gesture.current.pinch = 0 }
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
      else if (overlayRef.current) return
      else if (toolRef.current && holdRef.current?.set) commit(e.shiftKey)
      else callWave()
      return
    }
    if (key === 'escape') {
      if (cast.current) { clearTimeout(cast.current.timer); cast.current = null }
      if (toolRef.current) { stop(); setTool(null) } else if (pickRef.current) { stop(); setPick(null) } else if (overlayRef.current === null || overlayRef.current === 'pause') { stop(); togglePause() }
      return
    }
    if (e.repeat || overlayRef.current && key !== 'p') return
    const tabs = TABS.filter(t => wares(b, t).length), p = pickRef.current, command = COMMANDS.find(k => ORDER_KEYS[k] === key)
    if (key === 'p') { stop(); togglePause() }
    else if (command) { stop(); pressKey(command) }
    else if (key === 'v') { stop(); setTab(tabs[(tabs.indexOf(tab) + 1) % tabs.length]); if (folded) toggleFold() }
    else if (key === 'b') { stop(); toggleFold() }
    else if (key === 't') { stop(); openAuto() }
    else if (p?.do === 'auto' && AUTO_MODES[Number(key) - 1]) { stop(); chooseAuto(AUTO_MODES[Number(key) - 1]) }
    else if (key >= '1' && key <= '9') { const w = wares(b, tab)[Number(key) - 1]; if (w) { stop(); takeWare(w) } }
    else if (key === 'g') nextView()
    else if (key === 'h') seeHero()
    else if (key === 'n') toggleRoads()
    else if (key === 'm') toggleMap()
    else if (key === '+' || key === '=') viewRef.current?.zoom(1.2)
    else if (key === '-' || key === '_') viewRef.current?.zoom(1 / 1.2)
    else if (key === 'u' && p?.do === 'building') { const o = b.byId(p.id); if (o && b.upgradePrice(o) < Infinity && !(o.level === 4 && !o.kind.startsWith('univ') && !o.kind.startsWith('work'))) acts.upgrade(p.id) }
    else if ((key === 'delete' || key === 'backspace') && p) { if (p.do === 'building') acts.sell(p.id); else if (p.do === 'wall') acts.raze(p.id) }
  }
  const mapGo = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const b = battleRef.current, v = viewRef.current
    if (!b || !v || e.type === 'pointermove' && !e.buttons) return
    if (e.type === 'pointerdown') { e.currentTarget.setPointerCapture(e.pointerId); v.settle() }
    const p = local(e.currentTarget, e)
    if (v.watch !== 'chief') v.look('chief')
    v.focus(p.x / e.currentTarget.clientWidth * b.map.w, p.y / e.currentTarget.clientHeight * b.map.h)
  }

  // ---- picture ---------------------------------------------------------------------------------------------------------

  const house = pick?.do === 'building' ? battle?.byId(pick.id) : undefined, wall = pick?.do === 'wall' ? battle?.walls.find(w => w.id === pick.id) : undefined, foe = pick?.do === 'foe' ? battle?.squads.list.find(q => q.id === pick.id && q.count) : undefined
  const now = lesson && step >= 0 && step < lesson.steps.length ? lesson.steps[step] : null, point = battle ? pointAt(now, battle) : undefined, still = overlay !== null, total = def.waves.length
  const roster = useMemo(() => { const kinds = new Set<FoeKind>(); for (const w of def.waves) for (const g of w) { kinds.add(g.kind); if (g.vehicle) kinds.add(g.vehicle) } return [...kinds].sort((a, b) => worth(UNITS[a]) - worth(UNITS[b])) }, [def])
  const shownHint = hint && !tool ? hint : null, crowded = !!def.loop && !!battle?.queue.some(g => g.wave < battle.wave - 1), ask = (k: FoeKind) => say(`${L(UNITS[k].name)}${zh ? '：' : ': '}${L(COUNTER[k])}`, true)
  const more = ui && !ended(ui) && (def.loop || ui.wave < total)

  return <section ref={root} className="kingdom-guardian" style={{ ...SHEET, ...(faces ? { '--kg-faces': `url("${faces}")` } : {}), ...(battle ? { '--kg-tall': battle.map.h / battle.map.w } : {}) } as CSSProperties} data-testid="kingdom-guardian" data-phase={ui?.phase ?? 'loading'} data-overlay={overlay ?? 'none'}
    data-tool={tool ? tool.do === 'order' ? 'order-' + tool.command : tool.do : undefined} data-wave={ui?.wave} data-gold={ui?.gold} data-core={ui?.core} data-buildings={battle?.buildings.length} data-walls={ui?.walls} data-mines={ui?.mines} data-foes={ui?.foes} data-allies={ui?.allies} data-chain={ui?.chain.n || undefined}
    data-watch={watch} data-quality={quality} data-step={lesson ? step : undefined} data-panel={house || wall || foe ? '' : undefined} data-folded={folded || undefined} data-orders={ui?.orders.length ? '' : undefined} onKeyDown={onKeyDown} onContextMenu={e => e.preventDefault()}
    onClick={e => { if (e.detail > 0 && (e.target as HTMLElement).closest('button, .kg-crystal') && !still) handOver() }}>
    <canvas ref={canvasRef} key={`${place}/${session}/${quality}`} className="kg-field" tabIndex={0} aria-label={L(TEXT.field)} data-holding={tool ? '' : undefined}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onLostPointerCapture={onPointerCancel}
      onPointerLeave={e => { if (e.pointerType !== 'mouse') return; cursor.current = null; if (!pointers.current.size && !holdRef.current?.best) holdRef.current = null }} />
    <div className="kg-peril" ref={perilRef} aria-hidden="true" /><div className="kg-hurt" ref={hurtRef} aria-hidden="true" />
    <div className="kg-pin" ref={pinRef} data-testid="kg-pin" aria-hidden="true" hidden><i /></div>
    {!ready && <p className="kg-loading" role="status"><Glyph name={failed ? 'close' : 'shield'} size={34} />{L(failed ? TEXT.noGl : TEXT.loading)}</p>}

    {ui && <header className="kg-top" inert={still && overlay !== 'pause'}>
      <div className="kg-stat kg-core" title={L(TEXT.core)} aria-label={`${L(TEXT.core)} ${ui.core} / ${ui.coreMax}`} data-low={ui.core < ui.coreMax * .3 || undefined} data-cracks={ui.cracks || undefined}><i className="kg-crystal" data-act="crystal" onPointerDown={tapCrystal}><Glyph name={ui.cracks ? 'cracked' : 'core'} size={19} fill /></i>
        <span><i style={{ transform: `scaleX(${ui.core / ui.coreMax})` }} /></span><b>{Math.ceil(ui.core / ui.coreMax * 100)}%</b></div>
      <div className="kg-stat kg-gold" title={L(TEXT.gold)} aria-label={`${L(TEXT.gold)} ${ui.gold}`}><Glyph name="coin" size={18} fill /><b>{ui.gold}</b></div>
      <div className="kg-stat kg-wave" title={L(TEXT.wave)}><Glyph name="flag" size={18} /><b>{ui.wave}</b>{!def.endless && <small>/{total}</small>}</div>
      {!still && ui.phase === 'ready' && !now?.hold && <button type="button" className="kg-call" data-act="call" onClick={callWave}><Glyph name="horn" size={18} />{L(TEXT.startWaves)}</button>}
      {!still && ui.phase === 'playing' && more && <button type="button" className="kg-call" data-act="call" data-point={point === 'call' || undefined} onClick={callWave} disabled={crowded} data-winded={ui.horn < 1 || undefined} style={{ '--breath': ui.horn } as CSSProperties}
        title={L(ui.horn < 1 ? TEXT.winded : TEXT.callWave)} aria-label={`${L(ui.wave ? TEXT.callWave : TEXT.firstWave)} · ${Math.ceil(ui.nextIn)}${L(TEXT.seconds)}${ui.horn < 1 ? ` · ${L(TEXT.breath)} ${Math.floor(ui.horn * 100)}%` : ''}`}>
        <Glyph name="horn" size={18} />{crowded ? <small>{L(TEXT.jammed)}</small> : <><span>{ui.horn < 1 ? `${L(TEXT.breath)} ${Math.floor(ui.horn * 100)}%` : L(ui.wave ? TEXT.callWave : TEXT.firstWave)}</span><small>{Math.ceil(ui.nextIn)}{L(TEXT.seconds)}{ui.bonus && ui.horn >= 1 ? ` · ${L(TEXT.bounty)} ${ui.bonus}` : ''}</small></>}</button>}
      <Forces ui={ui} L={L} />
      <div className="kg-tools">
        <button type="button" className="kg-round kg-wide" data-act="speed" data-point={point === 'speed' || undefined} onClick={cycleSpeed} aria-label={`${L(TEXT.speed)} ${speed}×`} title={L(TEXT.speed)}><Glyph name={speed > 1 ? 'fast' : 'play'} size={15} fill />{speed}×</button>
        <button type="button" className="kg-round" data-act="pause" onClick={togglePause} aria-label={L(TEXT.pause)} title={L(TEXT.pause) + ' (P)'}><Glyph name="pause" size={18} /></button>
        <ChallengeSoundControl locale={locale} className="kg-sound" label={L(TEXT.sound)} />
      </div>
    </header>}

    {ui && battle && !still && <div className="kg-news" ref={newsRoom}>
      {now && <div className="kg-coach" role="status"><Face name="hero" /><div><p>{L(now.say)}</p>
        <span><i className="kg-pips">{lesson!.steps.map((s, i) => <i key={s.say.zh} data-on={i <= step || undefined} />)}</i>
          {!now.until && <button type="button" data-act="got-it" onClick={() => { leapRef.current = step + 1 }}>{L(TEXT.gotIt)}</button>}
          <button type="button" className="kg-skip" data-act="skip" onClick={() => { leapRef.current = lesson!.steps.length }}>{L(TEXT.skip)}</button></span></div></div>}
      <BossBar ui={ui} L={L} onLook={seeBoss} />
      <RaidBell ui={ui} L={L} onLook={seeGate} />
      <Chain ui={ui} links={links.current} L={L} />
    </div>}
    {ui && battle && !still && more && (!now?.hold || now.scouts) && <Scouts battle={battle} wave={ui.wave} L={L} onAsk={ask} shown={now?.scouts} />}
    {banner && !still && <div className="kg-banner" key={banner.id} data-tone={banner.tone} role="status" style={banner.tint ? tinted(banner.tint) : undefined}><strong>{L(banner.title)}</strong>{banner.sub && <span>{banner.sub}</span>}</div>}

    {ui && !still && <div className="kg-bottom">
      {toast && <div className="kg-toast" key={toast.id} role="status">{toast.text}</div>}
      {aim && tool && <div className="kg-aim" ref={cardRoom} data-tone={aim.tone} role="status" style={tool.do === 'order' ? tinted(COMMAND_PLANS[tool.command].tint) : undefined}>{tool.do === 'order' || tool.do === 'flag' ? <Emblem name={tool.do === 'flag' ? 'pennant' : tool.command} /> : <Face name={tool.do === 'build' ? tool.kind : tool.do === 'wall' ? 'wall-' + tool.wall : 'mine-' + tool.mine} />}
        <span><strong>{L(tool.do === 'build' ? planOf(tool.kind).name : tool.do === 'wall' ? WALL_PLANS[tool.wall].name : tool.do === 'mine' ? MINE_PLANS[tool.mine].name : tool.do === 'order' ? COMMAND_PLANS[tool.command].name : TEXT.flag)}</strong>{L(aim.text)}{aim.extra && <em>{L(aim.extra)}</em>}</span>
        {aim.set && <button type="button" className="kg-yes" data-act="place" disabled={!aim.ok} onClick={() => commit(false)}><Glyph name="check" size={20} />{L(tool.do === 'build' ? TEXT.build : tool.do === 'order' ? TEXT.order2 : TEXT.order)}</button>}
        <button type="button" className="kg-round" data-act="cancel" onClick={() => setTool(null)} aria-label={L(TEXT.cancel)} title={L(TEXT.cancel) + ' (Esc)'}><Glyph name="close" size={16} /></button></div>}
      {shownHint && <div className="kg-hint"><strong>{L(shownHint.name)}</strong>{L(shownHint.about)}{!shownHint.open && <em>{L(TEXT.locked)}</em>}{shownHint.left !== undefined && <em>{shownHint.tool.do === 'wall' ? `${ui.walls} / ${battle!.wallLimit}` : `${ui.mines} / ${battle!.mineLimit}`}</em>}</div>}
      {about && !tool && !shownHint && <div className="kg-hint"><strong>{L(COMMAND_PLANS[about].name)}</strong>{L(COMMAND_PLANS[about].about)}</div>}
      <div className="kg-deck">
        <button type="button" className="kg-hero" data-auto={auto === 'all' || auto === 'hero' || undefined} data-away={ui.hero.away > 0 && !ui.hero.hp || undefined} onClick={seeHero} aria-label={`${L(TEXT.hero)} ${Math.ceil(ui.hero.hp / ui.hero.max * 100)}%`} title={L(TEXT.hero) + ' (H)'} style={{ '--hp': clamp(ui.hero.hp / ui.hero.max, 0, 1) } as CSSProperties}>
          <Face name={lookOf('hero', ui.hero.kit)} />{!ui.hero.hp && <b>{Math.ceil(ui.hero.away)}</b>}{ui.hero.busy > 0 && <small>{ui.hero.busy}</small>}</button>
        {battle && <Dock battle={battle} ui={ui} tab={tab} tool={tool} point={point} folded={folded} trade={trade} L={L} onTab={setTab} onTool={takeWare} onHint={setHint} onFold={toggleFold} />}
      </div>
    </div>}
    {battle && ui && !still && <div className="kg-right">
      <ul className="kg-ticker" aria-live="polite">{ticks.map(t => <li key={t.id}><Glyph name={t.icon} size={15} />{t.text}</li>)}</ul>
      {ui.orders.length > 0 && <Table battle={battle} ui={ui} tool={tool} point={point} beck={beck} L={L} hands={hands} />}
    </div>}
    <div className="kg-side" hidden={still || !ui}>
      <div className="kg-looks">
        <AutoButton mode={auto} open={pick?.do === 'auto'} L={L} onClick={openAuto} />
        <button type="button" className="kg-round" data-act="view" onClick={nextView} aria-label={`${L(TEXT.view)} · ${L(TEXT.views[watch])}`} title={`${L(TEXT.view)} (G)`} aria-pressed={watch !== 'chief'}><Glyph name={VIEW_ICONS[watch]} size={18} /></button>
        {turned && watch === 'chief' && <button type="button" className="kg-round" data-act="north" onClick={() => viewRef.current?.north()} aria-label={L(TEXT.north)} title={L(TEXT.north)}><Glyph name="north" size={18} /></button>}
        <button type="button" className="kg-round" onClick={toggleRoads} aria-pressed={roads} aria-label={L(TEXT.roads)} title={L(TEXT.roads) + ' (N)'}><Glyph name="road" size={18} /></button>
        <button type="button" className="kg-round kg-zoom" onClick={() => viewRef.current?.zoom(1.25)} aria-label={L(TEXT.zoomIn)} title={L(TEXT.zoomIn)}><Glyph name="plus" size={18} /></button>
        <button type="button" className="kg-round kg-zoom" onClick={() => viewRef.current?.zoom(.8)} aria-label={L(TEXT.zoomOut)} title={L(TEXT.zoomOut)}><Glyph name="minus" size={18} /></button>
        <button type="button" className="kg-round" onClick={toggleMap} aria-pressed={mapOn} aria-label={L(TEXT.map)} title={L(TEXT.map) + ' (M)'}><Glyph name="map" size={18} /></button>
      </div>
      <canvas ref={mapRef} key={`${place}/${session}/${quality}`} className="kg-map" hidden={!mapOn} aria-label={L(TEXT.map)} onPointerDown={mapGo} onPointerMove={mapGo} />
    </div>

    {battle && ui && !still && house && <BuildingPanel key={house.id} battle={battle} ui={ui} building={house} point={point} L={L} acts={acts} />}
    {battle && !still && wall && <WallPanel battle={battle} wall={wall} L={L} acts={acts} />}
    {battle && ui && !still && foe && <FoePanel key={foe.id} battle={battle} ui={ui} squad={foe} L={L} acts={acts} />}
    {battle && !still && pick?.do === 'auto' && <AutoPanel mode={auto} L={L} onMode={chooseAuto} onClose={() => setPick(null)} />}

    {overlay && battle && ui && <div className="kg-veil" data-for={overlay}><div className="kg-sheet" role="dialog" aria-label={L(def.title)}>
      {overlay === 'start' && <StartSheet def={def} level={level} lesson={lesson} record={record} field={field} wave={ui.wave} resumed={resumed} roster={roster} note={toast?.text} L={L} onField={f => { setField(f); writePrefs({ field: f }) }} onBegin={begin} onRestart={restart} onAsk={ask} onLeave={onLeave} />}
      {overlay === 'pause' && <PauseSheet def={def} locale={locale} quality={quality} L={L} onResume={resume} onRestart={restart} onQuality={chooseQuality} onLeave={onLeave} />}
      {(overlay === 'won' || overlay === 'lost') && <EndSheet battle={battle} def={def} won={overlay === 'won'} best={best} zh={zh} L={L} next={!!ahead?.more} last={!!onLeave && !ahead?.more} onNext={ahead?.go} onRestart={restart} onLeave={onLeave} />}
    </div></div>}
  </section>
}

/** Stands in the headline of a ring until it is known how many are inside. */
const T_INSIDE: Text = { zh: '敌人被围在里面', en: 'foes shut in' }
/** A point of the page in an element's own pixels. */
function local(el: Element, e: { clientX: number; clientY: number }) { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) * (el.clientWidth / (r.width || 1)), y: (e.clientY - r.top) * (el.clientHeight / (r.height || 1)) } }
