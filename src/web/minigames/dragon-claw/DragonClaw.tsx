import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import type { Locale } from '../../../shared/types'
import { playGameSound, whenAudible } from '../../challengeSound'
import { Commander } from './commander'
import { aidById, buildById, coreForLevel, researchById, resortById, resortsOf, skillById } from './content'
import { Battle, BURNING, DECISIVE, DISRUPTION, OVERRUN, SIEGE, SOUND, STEP, type Fx, type Outcome, type Struct } from './engine'
import { Glyph } from './glyphs'
import type { Shapes } from './kit'
import { LESSON_STEPS, prepareLesson } from './lessons'
import { getLevel, type FreeSetup, type LevelSpec } from './levels'
import { aidKey, Brink, BuildSheet, Codex, deedText, Dock, FreeForm, freeLevel, Orders, PauseBar, resortKey, ResultCard, Score, StartCard, StructSheet, type Desk, type Verdict } from './panels'
import { portraits, type Portraits } from './portraits'
import { artById } from './paths'
import { BattleView, weaponReach } from './render'
import { readSave, record, writeSave } from './save'
import sculpts from './sculpts.generated.json'
import { placeOn, Soundscape } from './sound'
import { REFUSED } from './text'
import './dragon-claw.css'

const shapes = sculpts as unknown as Shapes
type Pick = { kind: 'site'; index: number } | { kind: 'struct'; id: number } | null
/** The secret of the core in the top left corner. */
const KNOCKS = 11, CHEST = { gold: 99999, points: 9999 }
interface Toast { id: number; text: string; tone: 'good' | 'bad' | 'plain' }

export default function DragonClaw({ locale, level, onComplete, nextHref }: { locale: Locale; level?: number; onComplete?: () => void; nextHref?: string }) {
  const [session, setSession] = useState(0)
  const [setup, setSetup] = useState<FreeSetup>(() => readSave().free)
  const spec = useMemo(() => level ? getLevel(level) : freeLevel(setup, session), [level, setup, session])
  // A rematch skips the briefing; new settings for a free battle bring it back.
  const [ready, setReady] = useState(false)
  const change = (next: FreeSetup) => { setSetup(next); writeSave({ free: next }) }
  return <Match key={(level ?? JSON.stringify(setup)) + ':' + session} locale={locale} spec={spec} seed={spec.seed + session} nextHref={nextHref} onComplete={onComplete} started={ready} onStart={() => setReady(true)}
    onAgain={() => { setReady(true); setSession(n => n + 1) }} setup={level ? undefined : { value: setup, change, reopen: () => { setReady(false); setSession(n => n + 1) } }} />
}

/** The full game owns the running armies, objective and save slots. Classic play keeps its quick setup. */
export interface MatchLink {
  battle: Battle; general: Commander; aide: Commander
  piloted: boolean; step: number; assisted: boolean; resumed: boolean
  calm: boolean; lowQuality: boolean
  observe(events: readonly Fx[]): void
  save(): void
  notice(locale: Locale): string | undefined
  status(locale: Locale): ReactNode
  finish(verdict: Verdict): void
  pause(resume: () => void): ReactNode
}
export function Match({ locale, spec, seed, nextHref, onComplete, onAgain, started, onStart, setup, link }: {
  locale: Locale; spec: LevelSpec; seed: number; nextHref?: string; onComplete?: () => void; onAgain: () => void; started: boolean; onStart: () => void
  setup?: { value: FreeSetup; change: (setup: FreeSetup) => void; reopen: () => void }
  link?: MatchLink
}) {
  const zh = locale === 'zh', { side } = spec, foe = (1 - side) as 0 | 1
  const [battle] = useState(() => { if (link) return link.battle; const made = new Battle(spec.config, seed); prepareLesson(spec.n, made); return made })
  const [general] = useState(() => link?.general ?? new Commander(battle, foe, { wit: spec.wit, doctrine: spec.doctrine, seed }))
  /** Leads the player's own army while the AI pilot is on. */
  const [aide] = useState(() => link?.aide ?? new Commander(battle, side, { wit: 1, seed: seed + 17, steward: true }))
  const [piloted, setPiloted] = useState(link?.piloted ?? false)
  const [assisted, setAssisted] = useState(link?.assisted ?? false)
  const [best] = useState(() => readSave().levels[spec.n])
  const [sheet, setSheet] = useState<Portraits | null>(null)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const [broken, setBroken] = useState(false)
  const [speed, setSpeed] = useState(() => readSave().speed)
  const [paused, setPaused] = useState(link?.resumed ?? false)
  const [codex, setCodex] = useState(false)
  const [pick, setPick] = useState<Pick>(null)
  const [aim, setAim] = useState<string | null>(null)
  const [peek, setPeek] = useState<string | null>(null)
  const [step, setStep] = useState(link?.step ?? 0)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [zoomed, setZoomed] = useState(false)
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), floats = useRef<HTMLDivElement>(null), sites = useRef<HTMLDivElement>(null)
  const view = useRef<BattleView | null>(null)
  /** Where a skill is being aimed, in metres. */
  const spot = useRef<[number, number] | null>(null)
  const ear = useRef<Soundscape | null>(null)
  /** Turns what happened in the battle into words and sounds. */
  const heard = useRef<(events: readonly Fx[]) => void>(() => {})
  const linger = useRef(0), toastId = useRef(0), knocks = useRef(0)
  const signal = useRef<HTMLDivElement>(null)
  const flags = useRef<HTMLDivElement>(null)

  const steps = LESSON_STEPS[spec.n], lesson = steps?.[Math.min(step, steps.length - 1)]
  const holding = !!lesson?.hold
  const struct = pick?.kind === 'struct' ? battle.structById(pick.id) ?? null : pick?.kind === 'site' ? battle.slots[side][pick.index].struct : null
  const site = pick?.kind === 'site' && !battle.slots[side][pick.index].struct ? pick.index : null

  const say = useCallback((text: string, tone: Toast['tone'] = 'plain') => {
    const id = ++toastId.current
    setToasts(list => [...list.filter(t => t.text !== text), { id, text, tone }].slice(-3))
    setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), 3200)
  }, [])

  // ---------------------------------------------------------------- game loop
  // The loop outlives renders, so it reads the current state through one box.
  const live = useRef({ moving: false, piloted, speed, aim, peek, struct, site, locale, nextStep: () => {}, finish: (_: boolean) => {} })
  useEffect(() => {
    if (!link) return
    const save = () => { if (battle.winner === null) link.save() }
    save()
    const timer = window.setInterval(save, 12000)
    window.addEventListener('pagehide', save)
    root.current?.focus({ preventScroll: true })
    return () => { clearInterval(timer); window.removeEventListener('pagehide', save) }
  }, [link, battle])
  useEffect(() => {
    if (!link) return
    link.step = step; link.piloted = piloted; link.assisted = assisted
    if (paused && battle.winner === null) link.save()
  }, [link, battle, step, piloted, paused, assisted])
  useEffect(() => {
    live.current = { moving: started && !paused && !holding && !codex && !verdict, piloted, speed, aim, peek, struct, site, locale,
      nextStep: () => { if (lesson?.done?.(battle, side) && step < steps!.length - 1) { setStep(step + 1); playGameSound('scan') } },
      finish: won => {
        const share = battle.sides[side].core.hp / battle.sides[side].core.max, core = share >= .7, fast = battle.time <= spec.par
        const stars = won ? 1 + Number(core) + Number(fast) : 0
        const kept = won && spec.n ? record(spec.n, stars, battle.time) : undefined
        const result = { won, stars, core, fast, best: kept?.best, record: !!kept?.before && battle.time < kept.before.seconds }
        setVerdict(result)
        ear.current?.play(won ? 'victory' : 'defeat')
        link?.finish(result)
      } }
  })
  useEffect(() => {
    const node = canvas.current!
    let made: BattleView
    try { made = new BattleView(node, battle, shapes, side, seed, link?.lowQuality) } catch { setBroken(true); return }
    view.current = made
    const sound = ear.current = new Soundscape(battle, side, (x, y) => { const [sx, sy] = made.project(x, y); return placeOn(sx, sy, node.clientWidth || 1, node.clientHeight || 1) })
    if (link && !link.resumed) whenAudible(() => sound.play('start'))
    const quiet = matchMedia('(prefers-reduced-motion: reduce)')
    const calm = () => { made.calm = link?.calm ?? quiet.matches }
    calm()
    quiet.addEventListener('change', calm)
    void portraits(shapes).then(setSheet)
    const resize = () => {
      const box = root.current
      if (!box || !node.isConnected) return
      const size = (name: string, side: 'offsetWidth' | 'offsetHeight') => box.querySelector<HTMLElement>(name)?.[side] ?? 0
      // On a phone held sideways the stylesheet moves the purse and the summons to the flanks, and the field gets the height.
      const flank = getComputedStyle(box.querySelector('.dc-dock')!).getPropertyValue('--dc-flank').trim() === '1'
      const top = size('.dc-top', 'offsetHeight'), under = flank ? 0 : size('.dc-dock', 'offsetHeight')
      const left = flank ? size('.dc-purse', 'offsetWidth') + 12 : 4, right = flank && box.querySelector('.dc-aids') ? size('.dc-aids', 'offsetWidth') + 12 : 4
      made.resize(node.clientWidth, node.clientHeight, { top: top + 8, right, bottom: under + 6, left })
      box.dataset.tall = String(made.tall)
      // Upright, the panel hangs over the far half and ends above the foremost own site.
      const front = Math.min(...battle.slots[side].map(slot => made.project(slot.x, slot.y)[1])) - made.metre * 3
      box.style.setProperty('--dc-room', Math.round(front - top - 8) + 'px')
      for (const [name, value] of [['over', top], ['under', under], ['left', Math.max(8, left)], ['right', Math.max(8, right)]] as const) box.style.setProperty('--dc-' + name, value + 'px')
    }
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    for (const bar of root.current!.querySelectorAll('.dc-top, .dc-dock')) observer.observe(bar)
    resize()

    const float = (x: number, y: number, text: string) => {
      const box = floats.current
      if (!box || box.childElementCount > 14) return
      const [sx, sy] = made.project(x, y, 3), label = document.createElement('span')
      label.textContent = text; label.style.left = sx + 'px'; label.style.top = sy + 'px'
      label.addEventListener('animationend', () => label.remove(), { once:true })
      box.append(label)
    }
    let helped = -99, warned = -99
    const notice = (events: readonly Fx[]) => {
      const { locale } = live.current, zh = locale === 'zh'
      if (link) {
        link.observe(events)
        const warning = link.notice(locale)
        if (warning) { say(warning, 'bad'); playGameSound('horn') }
      }
      sound.hear(events, live.current.speed)
      for (const e of events) {
        const own = e.side === side
        if (e.k === 'gold') { if (own) float(e.x, e.y, '+' + Math.round(e.a)) }
        else if (e.k === 'bastion') { if (own) say(zh ? '核心升起了护核塔' : 'The core has raised a tower of its own', 'good') }
        else if (e.k === 'resort') {
          const def = resortById.get(e.id)!
          say((own ? (zh ? '绝境反击：' : 'Last resort: ') : zh ? '敌方绝境反击：' : 'The enemy fights back: ') + def.name[locale], own ? 'good' : 'bad')
        } else if (e.k === 'cast') {
          if (!own) say((zh ? '敌方施放' : 'The enemy casts ') + skillById.get(e.id)!.name[locale], 'bad')
        } else if (e.k === 'aid') {
          const def = aidById.get(e.id)!
          if (!own) say((zh ? '敌方召唤' : 'The enemy calls ') + def.name[locale], 'bad')
          else if (def.effect === 'gold') float(e.x, e.y, '+' + battle.aidAmount(side, e.id))
        } else if ((e.k as string) === 'research') {
          if (own) say(researchById.get(e.id)!.name[locale] + (zh ? '研发完成，永久有效' : ' is finished and permanent'), 'good')
        } else if (e.k === 'art') {
          const { art } = artById.get(e.id)!
          if (own) say(art.name[locale] + (art.ranks > 1 ? (zh ? ` ${e.a} 级练成了` : ` reached rank ${e.a}`) : zh ? '练成了' : ' is mastered'), 'good')
        } else if (e.k === 'upgrade') {
          const grown = own && battle.structById(e.n)
          if (grown && grown.path) say(zh ? `${grown.def!.name.zh}升到顶级：${grown.path.name.zh}` : `${grown.def!.name.en}, top level: ${grown.path.name.en}`, 'good')
        } else if (e.k === 'relief') {
          // One word per crisis, not one per squad.
          if (own && battle.time > helped + 15) say(zh ? '兵力不足一成，核心派出援兵' : 'The army is nearly gone. The core sends help', 'good')
          if (own) helped = battle.time
        } else if ((e.k as string) === 'moon') say(zh ? '血月升起，双方出兵加快' : 'Blood moon: camps on both sides surge')
        else if (e.k === 'raze' || (e.k as string) === 'ruin') {
          const name = buildById.get(e.id)?.name[locale]
          if (e.id === 'gate') say(own ? (zh ? '城门被攻破了！' : 'A gate has fallen!') : zh ? '城门撞开了！' : 'The gate is open!', own ? 'bad' : 'good')
          else if (name && e.b > 0) say(zh
            ? `${own ? '我方' : '敌方'}${name}被摧毁，附近 ${e.b} 座设施停工 ${DISRUPTION.duration} 秒`
            : `${own ? 'Our' : 'Enemy'} ${name} destroyed. Nearby facilities halted for ${DISRUPTION.duration}s (${e.b}).`, own ? 'bad' : 'good')
          else if (own && name) say(name + (e.k === 'raze' ? (zh ? '被摧毁了' : ' was destroyed') : zh ? '年久失修，垮成了废墟' : ' fell to ruin from wear'), 'bad')
        }
      }
    }

    heard.current = notice
    let raf = 0, last = performance.now(), acc = 0, drawn = 0, seen = -1, over = 0, told = 0
    let introduced = battle.time >= SIEGE.after
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      // Without a graphics card a picture can take half a second; the battle should not crawl along with it.
      const dt = Math.min(.4, Math.max(0, (now - last) / 1000)), at = live.current
      last = now
      const moving = at.moving && battle.winner === null
      if (moving) {
        acc += dt * at.speed
        for (let n = 0; acc >= STEP && battle.winner === null; n++) {
          if (n > (link ? 18 : 5)) { acc = 0; break }
          general.update(); if (at.piloted) aide.update(); battle.step(); notice(battle.fx); made.stepped(); acc -= STEP
        }
        if (battle.time >= SIEGE.after && !introduced) {
          introduced = true
          say(at.locale === 'zh' ? '攻坚令已开放。选兵营和路线，夺桥引导集火。' : 'Assault ready. Choose a camp and road, then hold the crossing to focus fire.')
        }
        if (battle.time > DECISIVE && told < 1) { told = 1; say(at.locale === 'zh' ? '进入决战，建筑和核心承受的攻击逐渐增强' : 'Decisive hour. Hits on structures and cores grow stronger.') }
        if (battle.time >= OVERRUN.after && told < 2) {
          told = 2
          const lead = OVERRUN.lead
          const extra = battle.openApproach
            ? at.locale === 'zh' ? `。击毁兵营或炮台可让附近敌营与炮台停工 ${DISRUPTION.duration} 秒` : ` Destroy a camp or battery to halt nearby enemy camps and batteries for ${DISRUPTION.duration}s.`
            : ''
          say((at.locale === 'zh' ? `战线越过中线 ${lead} 格或前哨引导攻坚时，拆城伤害翻倍，核心除外` : `Push ${lead} tiles past midfield or spot for an assault to double damage to non-core structures.`) + extra)
        }
        if (battle.time > BURNING && told < 3) { told = 3; say(at.locale === 'zh' ? '两座核心烧起来了，战线靠后的一方烧得更快' : 'Both cores burn, faster for the side that was pushed back', 'bad') }
      }
      if (battle.time < battle.sides[side].perilUntil) {
        // One word per crisis.
        if (battle.time > warned + 25) { sound.play('alarm'); say(battle.camps(side) ? at.locale === 'zh' ? '陷入绝境！绝境技能已经开放' : 'On the brink! The last resorts are open' : at.locale === 'zh' ? '陷入绝境！没有兵营，没人能来支援' : 'On the brink! Without a camp no help comes', 'bad') }
        warned = battle.time
      }
      at.nextStep()
      if (battle.winner !== null && !over) over = now
      const chosen = at.struct ?? (at.site !== null ? battle.slots[side][at.site] : null)
      made.showChosen(chosen ? { x: chosen.x, y: chosen.y, r: at.struct?.kind === 'core' ? 5 : at.struct?.kind === 'bastion' ? 2.4 : at.struct?.wall ? 3.4 : 3.3 } : null)
      const reach = at.struct?.arms?.range ?? at.struct?.def?.weapon?.range ?? (at.peek ? weaponReach(at.peek) : 0)
      made.showReach(chosen && reach ? { x: chosen.x, y: chosen.y, r: reach } : null)
      made.showTarget(at.aim && spot.current ? { x: spot.current[0], y: spot.current[1], r: skillById.get(at.aim)!.area! } : null)
      linger.current = Math.max(0, linger.current - dt)
      sound.tick(dt, moving)
      made.frame(moving ? dt * at.speed : over ? dt * .5 : linger.current ? dt : 0, Math.min(1, acc / STEP))
      if (flags.current && battle.time >= SIEGE.after) {
        const attack = battle.assault(side), danger = battle.assault(foe), enemy = battle.sides[foe].siege
        const target = attack?.spotted && battle.structById(attack.target)
        const camp = enemy && !enemy.broken && battle.time < enemy.until && battle.structById(enemy.camp)
        const marks = [camp, target !== camp && target, danger?.spotted && battle.structById(danger.target)]
        for (let i = 0; i < marks.length; i++) {
          const marker = flags.current.children[i] as HTMLElement, building = marks[i]
          marker.hidden = !building
          if (building) {
            const [x,y] = made.project(building.x,building.y,3)
            marker.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-115%)'
          }
        }
      }
      if (signal.current && link) {
        const report = general.reports.at(-1)
        const point = report && battle.field.lanes[report.lane]?.way[report.gate === 'inner' ? 1 : 0]
        const phase = report?.phase
        const operation = battle.sides[foe].siege
        const attacking = operation && !operation.broken && battle.time < operation.until && (phase === 'siege' || phase === 'push')
        signal.current.hidden = !point || (!attacking && phase !== 'prepare' && phase !== 'watch' && phase !== 'counter')
        if (!signal.current.hidden && point && report) {
          if (signal.current.dataset.phase !== phase || signal.current.getAttribute('aria-label') !== report.text[at.locale]) {
            signal.current.dataset.phase = phase
            if (report.gate) signal.current.dataset.gate = report.gate
            else delete signal.current.dataset.gate
            signal.current.setAttribute('aria-label', report.text[at.locale])
          }
          const [x,y] = made.project(point[0],point[1],1)
          signal.current.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-120%)'
        }
      }
      if (seen !== made.revision) {
        seen = made.revision
        const box = sites.current
        if (box) {
          box.style.setProperty('--metre', made.metre + 'px')
          for (const item of box.querySelectorAll<HTMLElement>('[data-x]')) {
            const [x, y] = made.project(Number(item.dataset.x), Number(item.dataset.y), .4)
            item.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
          }
        }
        setZoomed(made.zoomed > 1.01)
      }
      if (now - drawn > 120) { drawn = now; refresh() }
      if (over && now - over > 1500 && over > 0) { over = -1; at.finish(battle.winner === side) }
    }
    raf = requestAnimationFrame(frame)
    const wheel = (event: WheelEvent) => { event.preventDefault(); made.zoomTo(made.zoomed * Math.exp(-event.deltaY * (event.deltaMode === 1 ? .05 : .0016)), event.offsetX, event.offsetY) }
    node.addEventListener('wheel', wheel, { passive: false })
    const away = () => { if (document.hidden) { sound.dispose(); setPaused(true) } }
    document.addEventListener('visibilitychange', away)
    return () => {
      cancelAnimationFrame(raf); observer.disconnect(); node.removeEventListener('wheel', wheel)
      document.removeEventListener('visibilitychange', away); quiet.removeEventListener('change', calm)
      sound.dispose(); ear.current = null
      made.dispose(); view.current = null
    }
  }, [battle, general, aide, side, seed, say, link])
  const won = verdict?.won
  const told = useRef(onComplete)
  useEffect(() => { told.current = onComplete }, [onComplete])
  useEffect(() => { if (won) told.current?.() }, [won])

  // ---------------------------------------------------------------- orders
  /** Reports a refused order, or shows an accepted one even while the armies stand still. */
  function order(outcome: Outcome): boolean {
    if (outcome) { say(REFUSED[outcome][locale]); playGameSound('blocked'); refresh(); return false }
    // The words and sounds the loop would have given it; the picture takes the events away.
    heard.current(battle.fx); view.current?.stepped(); linger.current = .8
    refresh()
    return true
  }
  const close = () => { setPick(null); setPeek(null) }
  const select = (next: Pick) => { setPeek(null); setAim(null); setPick(next); playGameSound('action') }
  function skill(id: string) {
    const state = battle.sides[side].skills.find(s => s.id === id)
    if (!state || battle.time < state.readyAt) { order('cooling'); return }
    if (!skillById.get(id)!.area) { order(battle.cast(side, id)); return }
    close()
    const crowd = battle.densest(side, 0, 84)
    spot.current = crowd ? [crowd[0], crowd[1]] : [42, 23]
    setAim(aim === id ? null : id)
  }
  function strike() {
    if (!aim || !spot.current) return
    if (order(battle.cast(side, aim, spot.current[0], spot.current[1]))) setAim(null)
  }
  const summon = (id: string) => { order(battle.summon(side, id)) }
  const resort = (id: string) => { if (order(battle.resort(side, id))) { linger.current = 1.6; root.current?.focus({ preventScroll: true }) } }
  const toggleAuto = () => { const own = battle.sides[side]; own.auto = !own.auto; playGameSound('activate'); refresh() }
  const togglePilot = () => { setPiloted(!piloted); playGameSound(piloted ? 'activate' : 'horn') }
  function knock() {
    if (!started || verdict || ++knocks.current % KNOCKS) return
    setAssisted(true)
    if (link) link.assisted = true
    battle.gift(side, CHEST.gold, CHEST.points)
    order(null); linger.current = 2
    say(zh ? `藏宝打开了：龙晶 +${CHEST.gold}，战略点 +${CHEST.points}` : `A hidden chest: +${CHEST.gold} crystals, +${CHEST.points} strategy points`, 'good')
  }
  const cycleSpeed = () => { const next = speed >= 3 ? 1 : speed + 1; setSpeed(next); writeSave({ speed: next }) }
  const begin = () => { onStart(); root.current?.focus({ preventScroll: true }); whenAudible(() => ear.current?.play('start')) }

  // ---------------------------------------------------------------- canvas input
  const pointers = useRef(new Map<number, { x: number; y: number }>()), drag = useRef({ moved: false, pinch: 0, zoom: 1 })
  const ground = (event: PointerEvent) => view.current!.unproject(event.nativeEvent.offsetX, event.nativeEvent.offsetY)
  function tap(event: PointerEvent) {
    const [x, y] = ground(event)
    if (aim) { spot.current = [x, y]; strike(); return }
    let hit: Struct | null = null, near = 1.6
    for (const s of battle.structs) { const d = battle.gap(s, x, y) - (s.wall ? 0 : .4); if (d < near) { near = d; hit = s } }
    // Tall roofs are easy to hit a little above their feet.
    if (!hit) for (const s of battle.structs) if (!s.wall && battle.gap(s, x, y + 1.8) < .6) hit = s
    if (hit) select({ kind: 'struct', id: hit.id }); else if (pick) close()
  }
  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (!view.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY })
    if (pointers.current.size === 1) drag.current.moved = false
    else { const [a, b] = [...pointers.current.values()]; drag.current = { moved: true, pinch: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.current.zoomed } }
    if (aim) spot.current = ground(event)
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!view.current) return
    const { offsetX: x, offsetY: y } = event.nativeEvent, at = pointers.current.get(event.pointerId), d = drag.current
    if (aim && (at || event.pointerType === 'mouse') && pointers.current.size < 2) { spot.current = ground(event); if (at) d.moved = false; return }
    if (!at) return
    if (pointers.current.size > 1 && d.pinch) {
      at.x = x; at.y = y
      const [a, b] = [...pointers.current.values()]
      view.current.zoomTo(d.zoom * Math.hypot(a.x - b.x, a.y - b.y) / d.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2)
      return
    }
    if (!d.moved && Math.hypot(x - at.x, y - at.y) < (event.pointerType === 'mouse' ? 5 : 10)) return
    d.moved = true
    view.current.pan(x - at.x, y - at.y); at.x = x; at.y = y
  }
  function up(event: PointerEvent<HTMLCanvasElement>) {
    const had = pointers.current.delete(event.pointerId)
    if (had && !drag.current.moved && !pointers.current.size && started && !verdict) tap(event)
    if (pointers.current.size < 2) drag.current.pinch = 0
  }
  /** After a mouse or a finger the keyboard belongs to the battle again, so space pauses instead of pressing the same button twice. */
  function released(event: MouseEvent) {
    const target = event.target as HTMLElement
    if (target.closest('.dc-siege') || (event.detail && target.closest('.dc-orders button, .dc-dock button'))) root.current?.focus({ preventScroll: true })
  }
  function keys(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || !started || verdict) return
    const target = event.target as HTMLElement, key = event.key.toLowerCase(), press = target.tagName === 'BUTTON' || target.tagName === 'A'
    if (target.tagName === 'SELECT') return
    const arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key], own = battle.sides[side]
    let used = true
    if (key === 'escape') { if (aim) setAim(null); else if (pick) { close(); root.current?.focus({ preventScroll: true }) } else setPaused(p => !p) }
    else if (key === ' ' && !press) setPaused(p => !p)
    else if (key === 'enter' && aim) strike()
    else if (arrow && aim) {
      // Arrows follow the picture, whichever way the field is turned.
      const v = view.current!, [sx, sy] = v.project(...spot.current!)
      spot.current = v.unproject(sx + arrow[0] * v.metre * 2, sy + arrow[1] * v.metre * 2)
    } else if (arrow && zoomed) view.current!.pan(-arrow[0] * 60, -arrow[1] * 60)
    else if (key === '+' || key === '=') view.current!.zoomTo(view.current!.zoomed * 1.25)
    else if (key === '-') view.current!.zoomTo(view.current!.zoomed / 1.25)
    else if (event.repeat) used = false
    else if (key >= '1' && key <= '9' && own.skills[Number(key) - 1]) skill(own.skills[Number(key) - 1].id)
    else if (key.length === 1 && own.aids[aidKey(key)]) summon(own.aids[aidKey(key)])
    else if (key.length === 1 && resortKey(key) >= 0 && battle.time <= own.perilUntil) resort(resortsOf(side)[resortKey(key)].id)
    else if (key === 'a') toggleAuto()
    else if (key === 'g') togglePilot()
    else if (key === 'f') cycleSpeed()
    else if (key === 'c') setCodex(true)
    else used = false
    if (used) event.preventDefault()
  }

  // ---------------------------------------------------------------- what the lesson points at
  const mark = started && !verdict ? lesson?.mark : undefined
  const atHand = !lesson?.at || (lesson.at === 'core' ? struct?.kind === 'core' : struct?.def?.id === lesson.at)
  const glow = (key: string): true | undefined => mark === key && atHand || undefined
  const seekSite = mark?.startsWith('card:') && site === null, rubble = battle.slots[side].some(s => s.ruin && !s.struct)
  const desk: Desk = { battle, side, locale, sheet, glow }
  const own = battle.sides[side], sending = started && !verdict

  return <section ref={root} className="dragon-claw" data-testid="dragon-claw" tabIndex={-1} data-side={side} data-aiming={aim ? true : undefined} aria-label={zh ? '龙爪军团战场' : 'Dragon Claw Legion battlefield'} onKeyDown={keys} onClick={released}>
    <canvas ref={canvas} className="dc-canvas" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={event => { pointers.current.delete(event.pointerId); drag.current.pinch = 0 }} aria-hidden="true" />
    {broken && <p className="dc-broken" role="alert">{zh ? '此设备无法启动 3D 画面' : 'This device could not start 3D graphics'}</p>}
    <div className="dc-floats" ref={floats} aria-hidden="true" />
    {link && <div className="dl-signal" ref={signal} role="img" hidden><Glyph name="flag" size={16}/>
      <span data-for="prepare">{zh?'敌军集结':'Muster'}</span>
      <span data-for="watch">{zh?'敌哨警戒':'Scouts alert'}</span>
      <span data-for="counter">{zh?'敌军拦截':'Intercept'}</span>
      <span data-for="siege">{zh?'敌军备战':'Forming up'}</span>
      <span data-for="push">{zh?'敌军主攻':'Enemy assault'}</span>
    </div>}
    <div ref={flags} className="dc-siege-flags" aria-hidden="true" hidden={!sending || !!aim}>
      <span hidden data-mark="staging"><Glyph name="flag" size={13}/>{zh?'敌主攻营':'Staging camp'}</span>
      <span hidden data-mark="focus"><Glyph name="swords" size={13}/>{zh?'我军集火':'Focus fire'}</span>
      <span hidden data-mark="danger"><Glyph name="shield" size={13}/>{zh?'遭集火':'Under fire'}</span>
    </div>
    <div className="dc-sites" ref={sites} hidden={!sending || !!aim}>
      {battle.slots[side].map(slot => {
        const s = slot.struct, share = s ? s.hp / s.max : 0, worn = s && share < SOUND && !s.mending
        const price = s && battle.upgradePrice(s), able = !!price && own.gold >= price && own.core.level >= coreForLevel(s.level + 1)
        const name = s ? s.def!.name[locale] + (zh ? ` ${s.level} 级，耐久 ${Math.round(share * 100)}%` : `, level ${s.level}, durability ${Math.round(share * 100)}%`)
          : (slot.ruin ? (zh ? '废墟 ' : 'Ruin ') : zh ? '空地 ' : 'Empty site ') + (slot.index + 1)
        const lit = seekSite ? !s && (!rubble || slot.ruin) : !atHand && !!s && s.def?.id === lesson?.at && !!mark
        return <button type="button" key={slot.index} className="dc-site" data-x={slot.x} data-y={slot.y} aria-label={name} data-empty={!s || undefined} data-glow={lit || undefined}
          data-open={(s ? struct === s : site === slot.index) || undefined} onClick={() => select({ kind: 'site', index: slot.index })}>
          {!s && <Glyph name={slot.ruin ? 'hammer' : 'plus'} />}
          {s && own.siege?.camp === s.id && battle.time < own.siege.until && <em className="dc-banner"><Glyph name="flag" size={16}/></em>}
          {s?.queue.length ? <i className="dc-ring" style={{ '--done': 1 - s.queue[0].left / s.queue[0].total } as CSSProperties} /> : null}
          {worn ? <em className="dc-worn"><Glyph name="hammer" size={16} /></em> : able && <em className="dc-able"><Glyph name="up" size={16} /></em>}
        </button>
      })}
      <button type="button" className="dc-site dc-site-core" data-x={own.core.x} data-y={own.core.y} data-glow={lesson?.at === 'core' && !!mark && !atHand || undefined} data-open={struct === own.core || undefined}
        aria-label={(side ? zh ? '赤城核心 ' : 'Red City core, level ' : zh ? '龙爪核心 ' : 'Dragon claw core, level ') + own.core.level + (zh ? ' 级' : '')} onClick={() => select({ kind: 'struct', id: own.core.id })}>
        {battle.upgradePrice(own.core) !== null && own.gold >= battle.upgradePrice(own.core)! && <em className="dc-able"><Glyph name="up" size={16} /></em>}</button>
    </div>
    <div className="dc-top"><Score {...desk} onKnock={knock} /><Orders {...desk} speed={speed} paused={paused} piloted={piloted} onAuto={toggleAuto} onPilot={togglePilot} onSpeed={cycleSpeed} onPause={() => setPaused(p => !p)} onCodex={() => setCodex(true)} /></div>
    {sending && !aim && <Brink battle={battle} side={side} locale={locale} onResort={resort} />}
    <Dock {...desk} aim={aim} onSkill={skill} onAid={summon} />
    <div className="dc-side">
      {sending && lesson && <div className="dc-coach" role="status"><small>{zh ? `第 ${step + 1} 步，共 ${steps.length} 步` : `Step ${step + 1} of ${steps.length}`}</small><p>{lesson.text[locale]}</p>
        {lesson.read && <button type="button" onClick={() => { setStep(step + 1); root.current?.focus({ preventScroll: true }) }}>{zh ? '知道了' : 'Got it'}</button>}</div>}
      <div className="dc-toasts" role="status">{sending && piloted && <p className="dc-deed" aria-live="off"><Glyph name="robot" size={16} /><b>{zh ? 'AI 托管中' : 'AI pilot'}</b>{deedText(aide.deed, locale)}</p>}
        {toasts.map(t => <p key={t.id} data-tone={t.tone}>{t.text}</p>)}</div>
    </div>
    {sending && link?.status(locale)}
    {sending && assisted && <small className="dc-assisted">{zh ? '已使用宝箱' : 'Chest used'}</small>}
    {sending && (paused || broken) && !codex && (link ? link.pause(() => { setPaused(false); root.current?.focus({ preventScroll: true }) }) :
      <PauseBar locale={locale} onResume={() => { setPaused(false); root.current?.focus({ preventScroll: true }) }} onAgain={onAgain} onSetup={setup?.reopen} />)}
    {aim && <div className="dc-aim"><span>{zh ? '点选「' + skillById.get(aim)!.name.zh + '」的落点' : 'Pick a spot for ' + skillById.get(aim)!.name.en}</span><button type="button" onClick={() => setAim(null)}>{zh ? '取消' : 'Cancel'}</button></div>}
    {zoomed && <button type="button" className="dc-wide" onClick={() => view.current?.zoomTo(1)}>{zh ? '看全图' : 'Whole field'}</button>}
    {sending && site !== null && <BuildSheet key={'site' + site} {...desk} index={site} onPeek={setPeek} onClose={close} onBuild={id => { if (order(battle.build(side, site, id))) { close(); root.current?.focus({ preventScroll: true }) } }} />}
    {sending && struct && <StructSheet key={struct.id} {...desk} struct={struct} onClose={close} onChange={() => { playGameSound('activate'); refresh() }} onUpgrade={path => { if (order(battle.upgrade(struct, path))) root.current?.focus({ preventScroll: true }) }} onStudy={id => { if (order(battle.study(struct, id))) playGameSound('activate') }} onRepair={() => { order(battle.repair(struct)) }}
      onResearch={id => { if (order(battle.research(struct, id))) playGameSound('activate') }} onDemolish={() => { if (order(battle.demolish(struct))) close() }} />}
    {!started && <StartCard key={spec.config.map} level={spec} locale={locale} sheet={sheet} best={best} onStart={begin}>{setup && <FreeForm setup={setup.value} locale={locale} onChange={setup.change} />}</StartCard>}
    {verdict && !link && <ResultCard battle={battle} side={side} level={spec} locale={locale} verdict={verdict} nextHref={nextHref} onAgain={onAgain} onSetup={setup?.reopen} />}
    {codex && <Codex battle={battle} side={side} locale={locale} sheet={sheet} onClose={() => setCodex(false)} />}
  </section>
}
