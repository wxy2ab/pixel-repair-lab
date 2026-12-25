import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../challengeSound'
import { miniGameWasCleared } from '../../progressGeneration'
import { chapterBy, freeSetup } from './chapters'
import { act, blessRoom, canCall, canCast, canForm, canGrow, canPray, canRaise, costOf, createGlen, DAY, dayOf, festive, folkById, freeSlots, giftOpen, glowCap, hallReady, hourOf, isBuilt, mainNeeds, mostTier, nameOf, nextLevel, offers, pays, raisePrice, seasonOf, siteRoom, stands, starsOf, STEP, step, tellEntry, tierOf, uncarved, visited, yearAt, type Entry, type Folk, type Glen } from './glen'
import { AltarCard } from './altar'
import { captureYear } from './annals'
import { Book } from './book'
import { BoardCard, BoatCard, HouseCard, LAND_ICONS, LandsCard, MainCard, news, SlotCard, SpanCard, step as stageStep, TowerCard, TownCard, TreeCard } from './grand'
import { Hands, within } from './hands'
import { GODS, type GiftId } from './gods'
import { drawing, Icon } from './icons'
import { FORMS, omenById, OMENS, type OmenId } from './omens'
import { doing, Ending, FieldCard, FolkCard, giftWords, GoalsCard, GuestCard, HallCard, Jar, MarkCard, Opening, SkyCard, Stats, WishCard, type Card, type Desk, type Tab } from './panels'
import { clock, download, postcard } from './postcard'
import { replayVisit } from './replay'
import * as original from './save'
import type { Finish, Photo } from './save'
import type { Edition, WindowTools } from './notebook'
import { CornerBook } from './CornerBook'
import sculpts from './sculpts.generated.json'
import { Sounds, type Cue } from './sounds'
import type { MiracleId, StoryId } from './tales'
import type { Shapes } from './view/kit'
import { Marks, missing, type Tap } from './view/marks'
import { SLOWLY } from './view/seasons'
import { guessQuality, openStage, type Quality, type Stage } from './view/stage'
import { siteSpot } from './view/town'
import { expectVisit, nextResident } from './watch'
import { OmenCard } from './wonders'
import { fill, MIRACLE_WORDS, SEASONS, UI, WORK_WORDS, type Text } from './words'
import { BOUGHS, FLOOR, isMain, isSpan, MAIN_IDS, PAINT_PRICE, stageOf, STAGES, topTier } from './works'
import { landAt, LAND_NAMES, LANDMARKS, plotById, roomById, slotById, SQUARE, TOWER, TREE, type LandId, type RoomId, type SpanId, type XZ } from './world'
import './firefly-glen.css'
import './annals.css'

const shapes = sculpts as unknown as Shapes
/** Models of the isles, the boughs and everything pretty: they come on their own, so that a young valley can begin without them. */
let later: Promise<Shapes> | undefined
const laterShapes = () => later ??= import('./isles.generated.json').then(m => m.default as unknown as Shapes, error => { later = undefined; throw error })
type Aim = { kind: MiracleId; first: number }
type Snap = { wait: number; at: XZ & { y?: number; az?: number }; d: number; tilt: number; entry: Entry }
type Props = { edition?: Edition; locale: Locale; level?: number; onComplete?: () => void; nextHref?: string }
/** Pictures for the album and for keeping, three to two. */
const SMALL = [540, 360] as const, FINE = [1440, 960] as const
/** Cards that belong to a spot in the valley: the picture keeps that spot beside the card. */
const PLACED = new Set<Card['kind']>(['corner', 'wish', 'folk', 'house', 'guest', 'hall', 'field', 'mark', 'main', 'slot', 'boat', 'span', 'omen'])

export default function FireflyGlen({ edition, locale, level, onComplete, nextHref }: Props) {
  const [round, setRound] = useState(0), [sounds] = useState(() => new Sounds())
  useEffect(() => sounds.attach(), [sounds])
  useEffect(() => { if (edition) sounds.setMix(edition.mix) }, [edition?.mix, sounds])
  return <Valley edition={edition} key={`${level ?? 0}:${round}`} locale={locale} level={level} onComplete={onComplete} nextHref={nextHref} sounds={sounds} hurried={round > 0} onAgain={() => { if (edition) { edition.restart(); return } original.dropValley(level ?? 0); setRound(n => n + 1) }} />
}

function Valley({ edition, locale, level, onComplete, nextHref, sounds, hurried, onAgain }: Props & { sounds: Sounds; hurried: boolean; onAgain: () => void }) {
  const { dropPhoto, keep, keepPhoto, keepValley, readAlbum, readKept, readValley, record } = edition?.saves ?? original
  const chapter = useMemo(() => level ? chapterBy(level) : undefined, [level])
  const [{ g, kept }] = useState((): { g: Glen; kept: boolean } => { const was = edition?.g ?? readValley(level ?? 0); return { g: was ?? createGlen(chapter ? chapter.setup : freeSetup(Math.floor(Math.random() * 1e6))), kept: !!was } })
  const [prefs] = useState(readKept)
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  const [phase, setPhase] = useState<'title' | 'play' | 'end'>(edition ? g.won && !edition.visiting ? 'end' : 'play' : hurried ? 'play' : 'title')
  const [share, setShare] = useState(0), [broken, setBroken] = useState(false), [epoch, setEpoch] = useState(0)
  const [finish, setFinish] = useState<Finish>(prefs.finish), [settled, setSettled] = useState<Quality | ''>(prefs.settled)
  const [speed, setSpeed] = useState(prefs.speed), [paused, setPaused] = useState(false), [asleep, setAsleep] = useState(false)
  const [autoVisits, setAutoVisits] = useState(prefs.autoVisits), [autoWatch, setAutoWatch] = useState(prefs.autoWatch)
  const [card, setCard] = useState<Card | null>(null), [tab, setTab] = useState<Tab | null>(null), [aim, setAim] = useState<Aim | null>(null)
  const [watch, setWatch] = useState(false), [gathering, setGathering] = useState(true), [below, setBelow] = useState(false), [corners, setCorners] = useState(false), [who, setWho] = useState(0)
  const [line, setLine] = useState<{ entry: Entry; until: number } | null>(null), [note, setNote] = useState<{ id: number; text: Text; good?: boolean } | null>(null)
  const [photos, setPhotos] = useState<Photo[]>(readAlbum), [fresh, setFresh] = useState<Tab | ''>(''), [flash, setFlash] = useState(0)
  const [banner, setBanner] = useState<{ id: number; title: Text; sub: Text } | null>(null), [got, setGot] = useState<{ id: number; list: Partial<Record<'food' | 'wood' | 'crafts' | 'glow', number>> } | null>(null)
  const [sound, setSound] = useState(gameSoundEnabled)
  /** The god who is here while the whole picture belongs to the visit. */
  const [show, setShow] = useState<number | null>(null)
  const root = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), view = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null), marks = useRef<Marks | null>(null)
  const lines = useRef<Entry[]>([]), snaps = useRef<Snap[]>([]), seen = useRef(new Set(prefs.seen)), fine = useRef(new Map<number, string>()), noteId = useRef(0), subject = useRef(0)
  const winter = yearAt(g) >= 3, say = (text: Text, more?: Record<string, string | number>) => fill(text, locale, more)
  useEffect(() => subscribeChallengeSound(() => setSound(gameSoundEnabled())), [])

  /** Remembers that something has been tried, so its hint stays away from then on. */
  const learn = (what: string) => { if (!seen.current.has(what)) { seen.current.add(what); keep({ seen: [...seen.current] }) } }
  const remark = (text: Text, cue: Cue | '' = 'no', good = false) => { const id = ++noteId.current; setNote({ id, text, good }); if (cue) sounds.play(cue); setTimeout(() => setNote(n => n?.id === id ? null : n), good ? 4200 : 2600) }
  /** A sentence with gaps, filled in both languages at once. */
  const both = (text: Text, gaps: (locale: Locale) => Record<string, string | number>): Text => ({ zh: fill(text, 'zh', gaps('zh')), en: fill(text, 'en', gaps('en')) })
  const herald = (title: Text, sub: Text) => { const id = ++noteId.current; setBanner({ id, title, sub }); setTimeout(() => setBanner(b => b?.id === id ? null : b), 6200) }

  // ---- What the valley reports ---------------------------------------------------------------------------------------
  const ending = useRef(0), remeasure = useRef(() => {}), calling = useRef<LandId | ''>(''), soon = useRef<{ wait: number; run(s: Stage): void }[]>([])
  /** Something to do in the picture a moment from now, once the town looks the way it should. */
  const later = (wait: number, run: (s: Stage) => void) => { soon.current.push({ wait, run }) }
  function notice() {
    const s = stage.current, m = marks.current, list = g.events.splice(0); let entry: Entry | null = null
    const snap = (at: Snap['at'], d: number, tilt = 34, wait = 1) => { if (entry && s && !s.soft && snaps.current.length < 3) snaps.current.push({ wait, at, d, tilt, entry }) }
    /** The great tree from its roots to its top, however high it stands by now. */
    const portrait = (wait: number) => { if (!s) return; const { full } = s.town.tree; snap({ ...TREE, y: s.heightAt(TREE.x, TREE.z) + full * .5 }, 14 + full * 2.2, 18, wait) }
    if (list.length) edition?.observe(list)
    for (const e of list) {
      s?.tell(e, g)
      if (e.type === 'log') { entry = e.entry; if (e.entry.big || e.entry.kind !== 'day' || !lines.current.length) lines.current.push(e.entry); if (e.entry.key.startsWith('life:love')) { const f = g.folk.find(q => q.name === e.entry.who[0]); if (f && !f.inside) snap(f, 15) } }
      else if (e.type === 'cast') sounds.play(e.cast.kind)
      else if (e.type === 'granted') { const f = folkById(g, e.who), y = s ? Math.max(0, s.heightAt(e.x, e.z)) + 2 : 2; m?.float({ x: f?.x ?? e.x, y, z: f?.z ?? e.z }, `+${e.glow}${drawing('glow', 18)}`); setTimeout(() => sounds.play('grant'), 260) }
      else if (e.type === 'feel') m?.feel(e.who, e.icon)
      else if (e.type === 'gather') { sounds.play('gather'); const at = sweeping.current; if (at && e.bonus) m?.float(at, `+${e.bonus}${drawing('star', 16)}`) }
      else if (e.type === 'site') sounds.play('build')
      else if (e.type === 'built') { sounds.play(e.tier > 1 ? 'raise' : 'built'); const main = isMain(e.work), tall = s?.town.tall(e.plot) ?? 4; if (e.work === 'tower') { if (s && (e.tier === 1 || e.tier % FLOOR === 0)) snap({ x: TOWER.x, z: TOWER.z, y: s!.heightAt(TOWER.x, TOWER.z) + tall * .5 }, 18 + tall * 1.5, 16, 1.4) } else if (e.tier === 1 || e.tier === 3 && e.work !== 'home' || e.tier > 3 && e.tier === mostTier(e.plot)) snap(e.tier > 3 && s ? { ...siteSpot(e), y: Math.max(0, s.heightAt(siteSpot(e).x, siteSpot(e).z)) + tall * .5 } : siteSpot(e), main ? 34 : e.tier > 3 ? 16 + tall * 1.6 : 24, main ? 26 : e.tier > 3 ? 18 : 36) }
      else if (e.type === 'level') { sounds.play('level'); portrait(1.3) }
      else if (e.type === 'mark') { sounds.play('built'); snap(LANDMARKS[e.id], 15, 32) }
      else if (e.type === 'hall') { sounds.play('hall'); const r = roomById.get(e.room)!; if (e.state === 3) snap({ x: r.x, y: r.y + r.h * .45, z: 20 }, 11, 8) }
      else if (e.type === 'guest') { sounds.play('open'); if (e.answer && s?.visitor.r) snap({ x: s.visitor.x, z: s.visitor.z }, 24, 32) }
      else if (e.type === 'rainbow') { if (entry?.key.startsWith('life:rainbow')) snap(e, 40, 24, 2.2) }
      else if (e.type === 'arrive') sounds.play('open')
      else if (e.type === 'main') { sounds.play('level'); const p = plotById.get(e.id)!, story = entry; if (e.level < 5) snap(p, 32, 24, 1.3); else { later(.1, s => s.behold(e.id)); later(4.5, s => { const tall = s.town.tall(e.id); if (story && !s.soft) snaps.current.push({ wait: 0, at: { x: p.x, z: p.z, y: s.heightAt(p.x, p.z) + tall * .5 }, d: 18 + tall * 1.6, tilt: 14, entry: story }) }) } }
      else if (e.type === 'form') { sounds.play('form', e.n); const f = FORMS[e.n]; herald(f.name, f.say); setCard(null); const story = entry; later(.1, s => s.admire()); later(5, s => { const { full } = s.town.tree; if (story && !s.soft) snaps.current.push({ wait: 0, at: { ...TREE, y: s.heightAt(TREE.x, TREE.z) + full * .5 }, d: 14 + full * 2.2, tilt: 14, entry: story }) }) }
      else if (e.type === 'omen') { sounds.play(e.id, e.level); const o = omenById.get(e.id)!; herald(o.name, o.motto); setCard(null); const story = entry; later(.3, s => s.watch(e.id, true)); later(3.2, s => { const at = s.framed(e.id, true); if (at && story && !s.soft) snaps.current.push({ wait: 0, at, d: at.d, tilt: at.tilt, entry: story }) }) }
      else if (e.type === 'bough' || e.type === 'ring') { sounds.play('level'); if (e.type === 'bough') portrait(1.3) }
      else if (e.type === 'stage') { sounds.play('stage'); const now = stageOf(e.n); herald(now.name, both(UI.stage, () => ({ n: e.n }))) }
      else if (e.type === 'land') { sounds.play('level'); calling.current = e.id; herald(LAND_NAMES[e.id], WORK_WORDS[STAGES.find(q => q.land === e.id)!.span!].name) }
      else if (e.type === 'near') { sounds.play('boat'); setFresh('works') }
      else if (e.type === 'deco') { if (e.id) sounds.play('raise') }
      else if (e.type === 'paint') sounds.play('paint')
      else if (e.type === 'carve') sounds.play('carve')
      else if (e.type === 'bless') sounds.play('bell')
      else if (e.type === 'boat') { if (e.here) sounds.play('boat') }
      else if (e.type === 'deal') sounds.play('grant')
      else if (e.type === 'star') sounds.play('star')
      else if (e.type === 'sign') { sounds.play('level'); snap(plotById.get('dome')!, 40, 14, 1.4) }
      else if (e.type === 'hope') remark(both(UI.hopeDone, l => ({ n: giftWords(e.gift, l) })), 'grant', true)
      else if (e.type === 'year') { sounds.play('bell'); setFresh('story') }
      else if (e.type === 'skill') m?.feel(e.who, 'star')
      else if (e.type === 'dream') { sounds.play(e.end ? 'level' : 'open'); const f = folkById(g, e.who); if (e.end && f && !f.inside) snap(f, 16) }
      else if (e.type === 'leave') { sounds.play('bell'); snap(e, 22, 22, 1.5) }
      else if (e.type === 'banquet') sounds.play('bell')
      else if (e.type === 'pray') summon(e.god, entry)
      else if (e.type === 'god') { if (e.state === 'near') sounds.play('gods', 0); else if (e.state === 'here') { setAsleep(false); visit.current = { gift: e.gift, entry } } else part(e.god) }
      else if (e.type === 'dawn') { setAsleep(false); store(); if (Object.keys(e.got).length) { const id = ++noteId.current; setGot({ id, list: e.got }); setTimeout(() => setGot(q => q?.id === id ? null : q), 7000) } }
      else if (e.type === 'goal') { if (!g.won) sounds.play('level'); else score() }
      else if (e.type === 'won') {
        sounds.play('won'); score(); ending.current = 2.8
        if (edition && s && g.journey && [12,20,28,36,43,50].includes(g.chapter)) {
          const line = g.journey.leaves.findLast(m=>m.chapter===g.chapter && m.key.startsWith('life:wind'))
          if (line) {
            const n = [12,20,28,36,43,50].indexOf(g.chapter)
            const p = n && n < 5 ? plotById.get(STAGES[n].main) : undefined
            if (p) s.behold(p.id); else s.admire()
            ending.current = 5.5
            later(2.5, scene => {
              const { key, who, more } = line
              const src = scene.shot(...SMALL)
              setPhotos(keepPhoto({ chapter: g.chapter, day:dayOf(g), season:seasonOf(g), hour:hourOf(g), words:{key,who,more}, land:scene.land, eye:scene.viewpoint(), src }).list)
            })
          }
        }
        store()
      }
    }
  }
  // ---- The gods of the seasons ---------------------------------------------------------------------------------------
  // While one of them is here, everything on the screen steps back. A tap brings it back at any time. The button for a pause is gone as well, so time has to be running.
  const visit = useRef<{ gift: GiftId | ''; entry: Entry | null }>({ gift: '', entry: null }), greeted = useRef(-1), pictured = useRef(-1)
  /** An offering has been laid on the altar and the flame leaps up. The picture stays there until whoever has been called is here. */
  const summoned = useRef(false)
  const [replay, setReplay] = useState<ReturnType<typeof replayVisit>>(null)
  const [music, setMusic] = useState<number | null>(null)
  function listen(god: number | null) {
    if (god === null) sounds.hush()
    else sounds.sing(god)
    setMusic(sounds.singing ? god : null)
  }
  useEffect(() => {
    if (music !== null && (tab !== 'album' || !sound)) { sounds.hush(); setMusic(null) }
  }, [music, tab, sound, sounds])
  function remember(god: number) {
    const s = stage.current, memory = replayVisit(g, god); if (!s || !memory) return
    setMusic(null); setReplay(memory); setShow(god); setCard(null); setAim(null); setCorners(false); setNote(null)
    s.peek(''); s.attend(true); sounds.sing(god, 2.6); herald(GODS[god].title, GODS[god].motto)
    root.current?.focus({ preventScroll: true })
  }
  function summon(god: number, entry: Entry | null) {
    const s = stage.current; sounds.play('pray'); if (!s) return; summoned.current = true; setPaused(false); setAsleep(false); setCard(null); setTab(null); setCorners(false); setNote(null); if (s.isBelow) setBelow(false); s.behold('altar'); setShow(god); if (entry) herald({ zh: '', en: '' }, { zh: tellEntry(entry, 'zh'), en: tellEntry(entry, 'en') })
  }
  function welcome(god: number) {
    const s = stage.current, here = visited(g); if (!s || here?.god !== god || here.from === greeted.current && show !== null) return
    greeted.current = here.from; summoned.current = false
    setPaused(false); setAsleep(false); setCard(null); setTab(null); setAim(null); setCorners(false); setNote(null); s.peek(''); if (s.isBelow) setBelow(false); s.attend(watch && !autoWatch); setShow(god); herald(GODS[god].title, GODS[god].motto); sounds.play('gods'); if (s.showing < .55) sounds.sing(god, 2.6)
  }
  function dismiss(home: boolean) {
    if (replay) {
      setReplay(null); setShow(null); setBanner(null); sounds.hush()
      if (!stage.current?.resumeWatch()) stage.current?.home()
      return
    }
    // Whoever turns away while the fire is still leaping up does not want to be called back a moment later.
    if (summoned.current) { summoned.current = false; greeted.current = g.gods.visit?.from ?? -1 } setShow(null); setBanner(null); sounds.hush(); if (home && !stage.current?.resumeWatch()) stage.current?.home(); root.current?.focus({ preventScroll: true }) }
  /** The god has gone. Whatever it left behind is named once more. */
  function part(god: number) {
    stage.current?.resumeWatch()
    const gift = GODS[god].gifts.find(q => q.id === visit.current.gift); setShow(null); store(); if (gift) { sounds.play('level'); herald(both(UI.visitGift, l => ({ n: gift.name[l] })), gift.boon) } else remark(GODS[god].brings, 'grant', true)
  }
  /** A picture for the album at the most beautiful moment, whatever the player is looking at. */
  function portray(s: Stage) {
    const { entry } = visit.current ?? {}, words = entry && { key: entry.key, who: entry.who, more: entry.more }; if (!words) return
    setPhotos(keepPhoto({ day: dayOf(g), season: seasonOf(g), hour: hourOf(g), words, src: s.attended ? s.shot(...SMALL) : s.keepsake(...SMALL) }).list); setFresh('album')
  }
  const score = () => { if (chapter && g.won) { record(chapter.n, starsOf(g, chapter.days), Math.floor(g.wonAt / DAY) - Math.floor(g.t0 / DAY) + 1); onComplete?.() } }
  // A valley that was given up must not save itself once more on its way out.
  const given = useRef(false)
  const store = () => { if (live.current.phase !== 'title' && !given.current && (edition || !miniGameWasCleared('firefly-glen'))) keepValley(g) }
  const again = () => { if (edition) store(); else given.current = true; onAgain() }

  // ---- What the player does ------------------------------------------------------------------------------------------
  const sweeping = useRef<{ x: number; y: number; z: number } | null>(null), brimmed = useRef(-9000)
  function open(next: Card | null) {
    const s = stage.current; setAim(null); setCard(next); if (next && tab && (narrow() || snug())) setTab(null)
    if (s && s.peeking !== (next?.kind === 'house' ? next.id : '')) s.peek(next?.kind === 'house' ? next.id : '')
    if (next) { if (next.kind === 'omen') sounds.play(next.id as OmenId, 0); else sounds.play('open') }
    if (!s || !next) return
    if (next.kind === 'wish') { learn('wish'); const w = g.wishes.find(q => q.id === +next.id); if (w && !centred(w)) s.look(w, { d: Math.min(s.distance, 40), who: true }) }
    // Buildings, corners, boats and bridges on another isle: the picture goes there first.
    const tall = next.kind === 'house' && (next.id === 'tower' || next.id === 'altar'), to = next.kind === 'main' || next.kind === 'house' && !tall && !s.peeking ? plotById.get(next.id) : next.kind === 'slot' ? slotById.get(next.id) : next.kind === 'boat' ? s.town.crossings.moored : undefined; if (to && !centred(to)) s.look(to, { d: Math.min(s.distance, next.kind === 'slot' ? 30 : next.kind === 'house' ? 36 : 52) })
    if (tall) s.behold(next.id)
    if (next.kind === 'span') { const land = STAGES.find(q => q.span === next.id)?.land; if (land && (g.near === land || s.lands.includes(land))) s.goTo(land) } if (next.kind === 'tree' && s.land !== 'glen') s.goTo('glen')
    if (next.kind === 'board' || next.kind === 'main' || next.kind === 'span' || next.kind === 'boat' || next.kind === 'tree') learn(next.kind === 'tree' ? 'canopy' : next.kind); if (next.kind === 'guest') { learn('guest'); if (s.visitor.r && !centred(s.visitor)) s.look(s.visitor, { d: Math.min(s.distance, 46), who: true }) }
    if (next.kind === 'hall') { learn('hall'); if (!s.isBelow) s.under(true, next.id as RoomId) } if (next.kind === 'folk' && tab) { const f = folkById(g, +next.id); if (f) s.follow(f.id) }
  }
  /** A phone that stands upright, by the same measure as in the style sheet. */
  const narrow = () => { const box = root.current; return !!box && box.clientWidth < (box.clientHeight < 480 ? 500 : 620) }
  /** Whether a card and the open book would cover the whole picture between them. */
  const snug = () => (root.current?.clientWidth ?? 999) < 1000
  /** Whether a place is already in plain view, so the camera can stay. */
  const centred = (p: XZ) => { const s = stage.current!, q = s.project(p.x, Math.max(0, s.heightAt(p.x, p.z)) + 1, p.z), r = s.room; return q.on && !s.isBelow && s.distance < 62 && q.x > r.x0 + 40 && q.x < r.x1 - 40 && q.y > r.y0 + 60 && q.y < r.y1 - (narrow() ? 200 : 40) }
  function cast(kind: MiracleId, at: { x: number; z: number; x2?: number; z2?: number; who?: number; other?: number; hall?: RoomId }): boolean {
    if (!canCast(g, kind)) { remark(g.known.includes(kind) ? UI.needGlow : UI.locks); return false }
    if (!act(g, { type: 'cast', kind, ...at })) return false
    learn('cast'); notice(); refresh(); return true
  }
  const desk: Desk = {
    saveNotebook: () => { store(); refresh() },
    focusCorner: p => {
      const at = p.story ? LANDMARKS[p.story] : p
      const seat = at === LANDMARKS.bench
      stage.current?.look(at, { d: seat ? 11.8 : 15, tilt: seat ? 26 : 32, az: seat ? -68 : at.face ?? 0, who: true })
    },
    revisitBench: edition?.revisitBench && (() => { const answer = edition.revisitBench!(); notice(); store(); refresh(); return answer }),
    g, locale, open, followed: stage.current?.followed ?? 0, face: f => stage.current?.face(f, winter) ?? '',
    cast: (kind, at) => { if (cast(kind, at) && !at.hall && !centred(at)) stage.current?.look(at, { d: Math.min(stage.current.distance, 40) }) },
    offer: () => { learn('tree'); const n = g.level; if (act(g, { type: 'offer' })) { sounds.play(g.level > n ? 'level' : 'lamp'); stage.current?.gathered([]); notice(); refresh() } },
    ask: what => {
      const light = g.glow; if (!act(g, what)) { remark(UI.short); return } learn(what.type); if (g.glow < light && what.type !== 'star') { sounds.play('lamp'); stage.current?.gathered([]) }
      if (what.type === 'build' && !tab || what.type === 'banquet' || what.type === 'deco' && what.id && corners) open(null); if (what.type === 'pray') setTab(null); notice(); refresh()
    },
    answer: pick => { if (act(g, { type: 'answer', pick })) { notice(); refresh() } }, picture: key => stage.current?.picture(key) ?? '',
    follow: id => { stage.current?.follow(id); sounds.play('tap'); refresh() }, visit: ({ room }) => { learn('gate'); stage.current?.under(true, room); if (narrow()) setTab(null) },
    lands: stage.current?.lands ?? ['glen'], land: stage.current?.whole ? 'all' : stage.current?.land ?? 'glen', go: to => { const s = stage.current; if (!s) return; learn('lands'); s.goTo(to); setBelow(false); sounds.play('page'); if (narrow() || s.size.h < 480) open(null); refresh() },
    tryCoat: trial => stage.current?.tryCoat(trial), see: id => { stage.current?.watch(id); setBelow(false); sounds.play('page'); if (narrow() || (stage.current?.size.h ?? 999) < 480) { setCard(null); setTab(null) } },
    read: id => { setCard(null); stage.current?.peek(''); setWho(id); setTab('people'); sounds.play('page') }, book: to => { setCard(null); stage.current?.peek(''); setWho(0); setTab(to); sounds.play('page') },
  }
  /** The card that belongs to something in the picture. */
  const cardOf = (kind: Tap['kind'] | 'corner' | 'house' | 'field' | 'mark', id: string): Card => kind === 'house' && isMain(id) ? { kind: 'main', id } : kind === 'site' ? g.sites.some(s => s.plot === id && s.tier > 1) ? { kind: 'house', id } : { kind: 'board', id: '' } : { kind, id } as Card
  function place(a: Aim, x: number, y: number, touch: boolean) {
    const s = stage.current!
    if (s.isBelow) { const hit = s.pick(x, y, g, touch); if (hit?.kind !== 'hall') return; setAim(null); if (hallReady(g, hit.id as RoomId, a.kind)) cast(a.kind, { x: hit.x, z: hit.z, hall: hit.id as RoomId }); open({ kind: 'hall', id: hit.id }); return }
    if (a.kind === 'spark' || a.kind === 'thread') {
      const who = s.nearestFolk(x, y, g, touch ? 48 : 34, a.first); if (!who) { remark(a.first ? UI.pickSecond : UI.pickFolk); return }
      if (a.kind === 'thread' && !a.first) { setAim({ ...a, first: who }); sounds.play('tap'); return }
      if (cast(a.kind, { x: 0, z: 0, who: a.first || who, other: a.first ? who : undefined })) setAim(null); return
    }
    const at = s.ground(x, y); if (!at) remark(UI.pickPlace); else if (cast(a.kind, { x: at.x, z: at.z })) setAim(null)
  }
  /** With a miracle in hand, a bubble stands for the people and the place of its wish. */
  function grant(id: number) {
    const w = g.wishes.find(q => q.id === id), a = aim; if (!w || !a) return
    if (a.kind === 'thread' && !w.other) { if (!a.first) { setAim({ ...a, first: w.who }); sounds.play('tap') } else if (a.first !== w.who && cast('thread', { x: w.x, z: w.z, who: a.first, other: w.who })) setAim(null); return }
    if (cast(a.kind, { x: w.x, z: w.z, who: w.who, other: w.other || undefined })) setAim(null)
  }
  function choose(kind: MiracleId) {
    if (aim?.kind === kind) { setAim(null); return }
    if (!canCast(g, kind)) { remark(UI.needGlow); return }
    // With a wish, a person or a hall open, the miracle goes straight there.
    const w = card?.kind === 'wish' ? g.wishes.find(q => q.id === +card.id) : undefined; if (w && missing(w).includes(kind)) { desk.cast(kind, { x: w.x, z: w.z, who: w.who, other: w.other || undefined }); return }
    if (card?.kind === 'hall' && hallReady(g, card.id as RoomId, kind)) { const r = roomById.get(card.id as RoomId)!; cast(kind, { x: r.x, z: 21, hall: r.id }); return }
    if (card?.kind === 'folk' && kind === 'spark') { const f = folkById(g, +card.id); if (f && !f.inside) { cast(kind, { x: f.x, z: f.z, who: f.id }); return } }
    const first = card?.kind === 'folk' && kind === 'thread' && !folkById(g, +card.id)?.inside ? +card.id : 0; sounds.play('tap'); setCard(null); stage.current?.peek(''); setAim({ kind, first })
  }
  function tap(x: number, y: number, touch: boolean) {
    const s = stage.current; if (!s || live.current.phase !== 'play' || asleep) return
    if (show !== null) { dismiss(true); return }
    if (watch) { const who = s.nearestFolk(x, y, g, 40); if (who) watchResident(who); return }
    if (aim) { place(aim, x, y, touch); return }
    const hit = s.pick(x, y, g, touch)
    // At a festival every tap lets a lantern go; only somebody seen from close by still answers.
    if (festive(g) && !s.isBelow && !(hit?.kind === 'folk' && s.distance < 15)) { if (card) open(null); release(x, y); return }
    if (!hit || hit.kind === 'ground') {
      if (card) open(null)
      else if (s.followed) { s.follow(0); refresh() }
      else if (hit) s.touchWater(hit)
      return
    }
    if (hit.kind === 'fly') sweep(x, y, x, y, touch)
    else if (hit.kind === 'folk') { const w = g.wishes.find(q => q.open && (q.who === hit.n || q.story && q.other === hit.n)); open(w ? { kind: 'wish', id: String(w.id) } : { kind: 'folk', id: String(hit.n) }) }
    else if (hit.kind === 'omen') { s.tickle(hit.id as OmenId, hit.n); open({ kind: 'omen', id: hit.id as OmenId }) }
    else if (hit.kind === 'isle') { const span = STAGES.find(q => q.land === hit.id)?.span; open(g.near === hit.id && span ? { kind: 'span', id: span } : { kind: 'town', id: '' }) }
    else if (hit.kind === 'gate') { if (g.gate) below$(true); else remark(UI.gateShut, 'tap') } else open(cardOf(hit.kind, hit.id))
  }
  function release(x: number, y: number) {
    const s = stage.current!, at = s.ground(x, y) ?? { x: SQUARE.x + (Math.random() - .5) * 6, z: SQUARE.z + (Math.random() - .5) * 5 }; if (!act(g, { type: 'lantern' })) return
    s.lantern(at); sounds.play('lantern'); const n = g.tally.lantern ?? 0, last = [...g.log].reverse().find(e => e.key.startsWith('life:fest')); if (n % 40 === 12 && last && !s.soft) snaps.current.push({ wait: 2.4, at: SQUARE, d: 34, tilt: 22, entry: last }); notice(); refresh()
  }
  function sweep(x0: number, y0: number, x1: number, y1: number, touch: boolean) {
    const s = stage.current!, ids = s.flies(x0, y0, x1, y1, touch ? 46 : 34); s.trail(x1, y1); if (!ids.length) return
    sweeping.current = s.ground(x1, y1); const full = g.glow >= glowCap(g); if (act(g, { type: 'gather', ids })) { s.gathered(ids); learn('sweep'); notice(); if (full && performance.now() - brimmed.current > 9000) { brimmed.current = performance.now(); remark(UI.brim, '') } }
  }
  function below$(on: boolean) { open(null); if (on) learn('gate'); stage.current?.under(on); setBelow(on); sounds.play('page') }
  const quality = finish !== 'auto' ? finish : settled

  // ---- The picture and the clock -------------------------------------------------------------------------------------
  // The loop outlives renders, so it reads the current state through one box.
  const tries = useRef(0), drew = useRef(false), live = useRef({ phase, blocked: !!edition?.blocked, replay, dismiss, music, moving: false, speed, asleep, aim, card, book: false, watch, autoWatch, autoVisits, wander, gathering, corners, locale, line, finish, quiet: false, notice, store, tap, sweep, grant, cast, open, cardOf, below$, hint: false, show, welcome, portray })
  useEffect(() => { live.current = { phase, blocked: !!edition?.blocked, replay, dismiss, music, moving: !edition?.blocked && !replay && phase === 'play' && !paused && !(tab && narrow()), speed, asleep, aim, card, book: !!tab, watch, autoWatch, autoVisits, wander, gathering, corners, locale, line, finish, quiet: phase !== 'play' || watch || show !== null || !!(tab && narrow()) || card?.kind === 'house' && !!stage.current?.peeking, notice, store, tap, sweep, grant, cast, open, cardOf, below$, hint: !seen.current.has('gate'), show, welcome, portray } })
  useEffect(() => {
    const node = canvas.current!, guess = guessQuality(), calm = edition?.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches; let gone = false, made: Stage | null = null
    // A graphics card that is busy elsewhere may drop the picture. The town goes on, and the picture comes back a moment later, a little simpler if it keeps happening.
    // A device that has never shown one is told so soon.
    const again = () => { const n = tries.current++, pause = (drew.current ? [400, 1200, 3500, 8000] : [400, 1200])[n]; setShare(0); if (pause === undefined) { setBroken(true); return } setTimeout(() => { if (gone) return; if (n && finish === 'auto') setSettled((quality || guess.quality) === 'high' ? 'mid' : 'low'); setEpoch(e => e + 1) }, pause) }
    setShare(0); const lost = (e: Event) => { e.preventDefault(); drew.current = true; if (!gone) again() }; node.addEventListener('webglcontextlost', lost)
    openStage(node, g, shapes, laterShapes(), { quality: quality || guess.quality, soft: guess.soft, calm, progress: n => { if (!gone) setShare(Math.min(.98, n)) }, stopped: () => gone }).then(s => { if (!s) return; if (gone) { s.dispose(); return } made = stage.current = s; drew.current = true; if (import.meta.env.DEV) Object.assign(window, { fireflyGlen: { g, stage: s } }); setShare(1); setTimeout(() => { if (!gone) tries.current = 0 }, 30000) }, error => { if (!gone) { console.warn(error); again() } })
    return () => { gone = true; node.removeEventListener('webglcontextlost', lost); stage.current = null; made?.dispose() }
  }, [g, quality, epoch, edition?.calm])
  const ready = share >= 1
  useEffect(() => {
    const s = stage.current, node = canvas.current!; if (!ready || !s) return
    const m = marks.current = new Marks(host.current!, s, (t: Tap) => { const at = live.current; if (at.aim && t.kind === 'wish') at.grant(+t.id); else if (t.kind === 'gate') at.below$(true); else if (t.kind === 'god') at.welcome(+t.id); else at.open(at.cardOf(t.kind, String(t.id))) })
    const spot = (x: number, y: number) => { const { aim } = live.current; if (!aim) return; const who = aim.kind === 'spark' || aim.kind === 'thread' ? s.nearestFolk(x, y, g, 48, aim.first) : 0; s.aim(aim.kind, s.ground(x, y), null, who || undefined) }
    let looked = 0, kite = 0; const hands = new Hands(view.current!, {
      stage: () => stage.current, grip: (x, y) => {
        const at = live.current
        kite = 0
        if (edition && g.chapter === 1 && !g.albumBook?.skip && at.phase === 'play' && !at.watch && !at.aim && !at.card && !at.book && !g.flies.length) {
          const w = g.wishes.find(q => q.open && q.def === 'kite')
          if (w) {
            const p = s.project(w.x + 1, s.heightAt(w.x,w.z) + .6, w.z)
            if (p.on && Math.hypot(x - p.x, y - p.y) < 105) { kite = w.id; return 'draw' }
          }
        }
        return at.phase !== 'play' || at.watch || s.isBelow ? 'look' : at.aim ? at.aim.kind === 'breeze' ? 'draw' : 'look' : at.gathering && g.flies.length ? 'sweep' : 'look' },
      tap: (x, y, touch) => live.current.tap(x, y, touch), leave: () => s.aim(null), grab: () => { const at = live.current; if (at.watch && at.show === null) at.wander(false) },
      hover: (x, y) => { if (live.current.aim) { spot(x, y); return } const now = performance.now(); if (now - looked < 90) return; looked = now; const hit = live.current.phase === 'play' ? s.pick(x, y, g, false) : null; node.style.cursor = hit && hit.kind !== 'ground' ? 'pointer' : live.current.gathering && g.flies.length && !s.isBelow ? 'crosshair' : 'grab' },
      sweep: (a, b, c, d, touch) => live.current.sweep(a, b, c, d, touch),
      draw: (a, b, c, d, done) => {
        if (kite) {
          const w = g.wishes.find(q => q.open && q.id === kite)
          if (!done) { s.aim('breeze', s.ground(c, d), s.ground(a, b)); return }
          s.aim(null)
          if (w && c - a > 32 && live.current.cast('breeze', { x: w.x, z: w.z, who: w.who })) live.current.store()
          return
        }
        const from = s.ground(a, b), to = s.ground(c, d); s.aim(done ? null : 'breeze', to, from); if (done && from && to) { const far = from.distanceTo(to); if (live.current.cast('breeze', far > 1.2 ? { x: from.x, z: from.z, x2: to.x, z2: to.z } : { x: from.x, z: from.z })) setAim(null) } },
    })
    const measure = () => {
      const box = root.current; if (!box) return; const W = box.clientWidth, H = box.clientHeight, e = { top: 0, right: 0, bottom: 0, left: 0 }; if (live.current.show !== null) { s.resize(W, H, e); return }
      for (const n of box.querySelectorAll<HTMLElement>(':scope > [data-edge]')) {
        const { offsetLeft: x, offsetWidth: w, offsetHeight: h } = n, y = n.offsetTop + (n.querySelector<HTMLElement>(':scope > .fg-tools')?.offsetTop ?? 0); if (!w || !h) continue; const side = n.dataset.edge === 'auto' ? w > W * (W > H ? .9 : .6) ? 'bottom' : x + w / 2 < W / 2 ? 'left' : 'right' : n.dataset.edge
        if (side === 'top') e.top = Math.max(e.top, y + h); else if (side === 'bottom') e.bottom = Math.max(e.bottom, Math.min(H - y, H * .66)); else if (side === 'left') e.left = Math.max(e.left, x + w); else e.right = Math.max(e.right, W - x)
      }
      s.resize(W, H, e); const jar = box.querySelector<HTMLElement>('.fg-jar'), bar = jar?.offsetParent as HTMLElement | null; if (jar && bar) s.setMeter(bar.offsetLeft + jar.offsetLeft + jar.offsetWidth / 2, bar.offsetTop + jar.offsetTop + jar.offsetHeight / 2)
    }
    remeasure.current = measure; measure()
    const observer = new ResizeObserver(() => {
      // Keep the selected card when a side-by-side book no longer fits. A full-width book also pauses play.
      if (live.current.book) { if (live.current.card && snug()) setTab(null); else refresh() }
      measure()
    }); observer.observe(root.current!)
    let raf = 0, last = performance.now(), rest = 0, told = 0, kept = last, shown = false, idle = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop); if (document.hidden) { last = now; return } if (s.soft && now - last < 70) return
      const at = live.current, dt = Math.min(s.soft ? .4 : .1, Math.max(0, (now - last) / 1000)); last = now; if (at.replay) {
        // Keep the normal clock, photo queue and reward handlers entirely outside this playback.
        const done = at.replay.advance(dt)
        s.frame(at.replay.scene, dt, 0, true)
        if (now - told > 190) {
          told = now; measure(); const l = s.nightfall
          sounds.update({ night: l.night, rain: 0, wind: l.wind, winter: at.show === 3, below: false, moving: true })
        }
        if (done) at.dismiss(true)
        return
      }
      if (at.blocked) return
      hands.tick(dt)
      if (at.moving) { rest += dt * (s.attended || expectVisit(g, at.autoVisits, greeted.current) ? SLOWLY : at.asleep ? 44 : at.speed); for (let n = 0; rest >= STEP; n++) { if (n > 80) { rest = 0; break } s.before(g); step(g); rest -= STEP; if (g.events.length) at.notice() } }
      if (g.events.length) at.notice()
      // On the first evening the whole valley comes into view, so that nobody misses the fireflies. It waits for a moment when the player is not busy with something else.
      idle = hands.busy ? 0 : idle + dt
      const here = s.showing >= 0 ? visited(g) : null, showing = at.show !== null
      // A god who has come waits until the player has a hand free and lets time run, and is not missed because of an open book. A bubble in the sky leads there at any time.
      if (here && expectVisit(g, at.autoVisits, greeted.current) && at.moving && (summoned.current || !showing && !at.aim && !at.card && !at.book && !hands.busy)) at.welcome(here.god)
      if (here && s.showing > .7 && pictured.current !== here.from && !s.soft) { pictured.current = here.from; at.portray(s) }
      if (!shown && g.flies.length > 5 && idle > 4 && !here && !showing && at.phase === 'play' && !at.card && !at.aim && !at.book && !at.watch && !s.isBelow && !s.followed && !s.watching && !festive(g)) { shown = true; if (!seen.current.has('sweep')) s.home() }
      const wandering = at.watch && at.autoWatch && !showing && !hands.busy
      s.drift(at.phase === 'title' || wandering && !s.followed)
      if (wandering) { subject.current -= dt; if (subject.current <= 0) { subject.current = 15 + Math.random() * 8; const out = g.folk.filter(f => !f.inside && f.deep < -90 && f.id !== s.followed && f.act !== 'sleep'), f = out[Math.floor(Math.random() * out.length)]; if (f && Math.random() < .8) s.follow(f.id); else s.home() } }
      s.frame(g, dt, rest, !at.moving); m.place(dt)
      for (const job of [...soon.current]) if ((job.wait -= dt) <= 0) { soon.current.splice(soon.current.indexOf(job), 1); job.run(s) }
      if (at.phase === 'play' && !here && !showing && !s.peeking && !hands.busy && !s.isBelow && !given.current) captureYear(g, s)
      const next = snaps.current[0]; if (next && !here && (next.wait -= dt) < 0 && !hands.busy) { snaps.current.shift(); const src = s.snap(next.at, next.d, next.tilt, ...SMALL), { key, who, more } = next.entry; setPhotos(keepPhoto({ day: dayOf(g), season: seasonOf(g), hour: hourOf(g), words: { key, who, more }, ...(edition ? { chapter: g.chapter, land: landAt(next.at.x,next.at.z), eye: { x:next.at.x, z:next.at.z, y:next.at.y ?? s.heightAt(next.at.x,next.at.z)+1, d:next.d, tilt:next.tilt, az:next.at.az ?? 0 } } : {}), src }).list); setFresh('album') }
      // A new isle calls: the picture goes there as soon as the player has a hand free.
      if (calling.current && idle > 1.4 && !here && !showing && at.phase === 'play' && !at.card && !at.aim && !at.book && !at.watch && !s.isBelow && !s.watching && s.lands.includes(calling.current)) { s.goTo(calling.current); calling.current = '' }
      if (ending.current > 0 && !at.blocked && (ending.current -= dt) <= 0) { setCard(null); setAim(null); setTab(null); setWatch(false); s.peek(''); setPhase('end') }
      if (s.struggling && at.finish === 'auto' && s.quality !== 'low') { const lower: Quality = s.quality === 'high' ? 'mid' : 'low'; keep({ settled: lower }); setSettled(lower); s.struggling = false }
      if (now - told > (s.soft ? 400 : 190)) {
        told = now; measure(); setBelow(s.isBelow); if (!at.aim) s.aim(null); else if (at.aim.first) s.aim('thread', null, null, at.aim.first)
        m.sync(g, { locale: at.locale, chosen: at.card?.kind === 'folk' ? +at.card.id : s.followed, wish: at.card?.kind === 'wish' ? +at.card.id : 0, quiet: at.quiet, sky: at.phase === 'play' && !showing && !(at.book && narrow()), hints: at.hint, corners: at.corners })
        // One line of the chronicle at a time; big news waits for its turn, small news does not.
        const queue = lines.current; if (queue.length > 4) { const i = queue.findIndex(e => !e.big); queue.splice(Math.max(0, i), 1) }
        if (queue.length && (!at.line || now > at.line.until - (queue[0].big && !at.line.entry.big ? 2600 : 0))) { const entry = queue.shift()!; setLine({ entry, until: now + (entry.big ? 6500 : 5000) }) } else if (at.line && now > at.line.until) setLine(null)
        const l = s.nightfall, eye = s.viewpoint()
        const close = (p: XZ) => eye.d < 34 && Math.hypot(eye.x - p.x, eye.z - p.z) < 8
        sounds.update({ nearby: s.followed && folkById(g, s.followed)?.way.length ? 'steps'
          : isBuilt(g, 'mill') && close(plotById.get('mill')!) ? 'mill'
          : g.marks.includes('chimes') && close(LANDMARKS.chimes) ? 'chime'
          : isBuilt(g, 'dock') && close(plotById.get('dock')!) ? 'dock' : '',
          bell: Math.abs(hourOf(g) - 18) < .08 || Math.abs(hourOf(g) - 7) < .08, night: l.night, rain: l.rain, wind: l.wind, winter: seasonOf(g) === 3, below: s.isBelow, moving: at.moving }); if (now - kept > 30000) { kept = now; at.store() } refresh()
        if (at.music !== null && !sounds.singing) setMusic(null)
      }
    }
    raf = requestAnimationFrame(loop)
    const away = () => { if (document.hidden) { live.current.store(); sounds.sleep(true) } else sounds.sleep(false) }, leave = () => live.current.store()
    document.addEventListener('visibilitychange', away); window.addEventListener('pagehide', leave)
    return () => { cancelAnimationFrame(raf); observer.disconnect(); hands.dispose(); m.dispose(); marks.current = null; document.removeEventListener('visibilitychange', away); window.removeEventListener('pagehide', leave) }
  }, [ready, g, sounds])
  // The bars differ from page to page, so the valley is framed anew once they are there.
  useEffect(() => { if (ready && phase !== 'title') { remeasure.current(); stage.current?.drift(false); stage.current?.home() } }, [ready, phase])
  useEffect(() => () => { live.current.store() }, [])
  // An open book takes the keyboard. A card or a book that closes takes the focus along; give the keyboard back to the valley.
  const reading = !!tab && !replay; useEffect(() => { if (reading) root.current?.querySelector<HTMLElement>('.fg-book [aria-selected="true"]')?.focus({ preventScroll: true }) }, [reading])
  useEffect(() => { if (phase === 'play' && (!document.activeElement || document.activeElement === document.body)) root.current?.focus({ preventScroll: true }) }, [phase, card, tab, watch, finish])

  // ---- Buttons -------------------------------------------------------------------------------------------------------
  const press = useRef<{ id: number; kind: MiracleId; x: number; y: number; on: boolean } | null>(null), dragged = useRef(false)
  const carried = (e: PointerEvent) => within(canvas.current!, e.clientX, e.clientY)
  function lift(e: PointerEvent, kind: MiracleId) { dragged.current = false; press.current = { id: e.pointerId, kind, x: e.clientX, y: e.clientY, on: false }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* The finger has already gone. */ } }
  /** A miracle can also be dragged from its button onto the valley. */
  function drag(e: PointerEvent) {
    const p = press.current, s = stage.current; if (!p || p.id !== e.pointerId || !s) return
    if (!p.on) { if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 18) return; if (!canCast(g, p.kind)) { press.current = null; return } p.on = dragged.current = true; open(null); setAim({ kind: p.kind, first: 0 }) }
    const q = carried(e), who = p.kind === 'spark' || p.kind === 'thread' ? s.nearestFolk(q.x, q.y, g, 48) : 0; s.aim(p.kind, s.ground(q.x, q.y), null, who || undefined)
  }
  function drop(e: PointerEvent) { const p = press.current, s = stage.current; press.current = null; if (!p?.on || !s) return; const q = carried(e), on = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.fg-wish'); s.aim(null); if (on) grant(+on.dataset.id!); else if (q.on && q.y < s.room.y1) place({ kind: p.kind, first: 0 }, q.x, q.y, e.pointerType !== 'mouse'); else setAim(null) }
  const begin = () => { sounds.start(); setPhase('play'); setTimeout(() => sounds.play('hall'), 120); root.current?.focus({ preventScroll: true }); root.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
  const pace = () => { const next = speed >= 4 ? 1 : speed * 2; setSpeed(next); setPaused(false); keep({ speed: next }); sounds.play('tap') }
  /** Shows every corner that can be decorated, or puts the signs away again. */
  const pretty = g.can.includes('deco') && (freeSlots(g).length > 0 || Object.keys(g.decos).length > 0), decorate = () => { open(null); setCorners(!corners); if (!corners) { learn('deco'); if (stage.current?.isBelow) below$(false) } sounds.play('page') }
  const former = useRef<ReturnType<Stage['viewpoint']> | null>(null)
  const look = (on: boolean) => {
    if (edition && on && !watch) former.current = stage.current?.viewpoint() ?? null
    open(null); setTab(null); setCorners(false); setWatch(on); setAim(null)
    if (on) { setPaused(false); setAsleep(false); subject.current = 6; if (!autoWatch) stage.current?.hold() }
    else { stage.current?.drift(false); if (former.current) stage.current?.returnTo(former.current); else stage.current?.home() }
  }
  function wander(on: boolean) {
    if (on === autoWatch) return
    if (on) subject.current = 6
    else stage.current?.hold()
    setAutoWatch(on); keep({ autoWatch: on })
  }
  function watchResident(id: number) {
    if (!id) return
    wander(false); stage.current?.follow(id); refresh()
  }
  function photograph() {
    const s = stage.current; if (!s) return; if (!replay) edition?.onPhoto(); const big = s.shot(...FINE), kept = keepPhoto({ day: dayOf(g), season: seasonOf(g), hour: hourOf(g), words: null, ...(edition && !replay ? { chapter: g.chapter, land: s.land, eye: s.viewpoint(), person: s.followed ? edition.person(s.followed) : undefined } : {}), src: s.shot(...SMALL) }); for (const id of fine.current.keys()) if (!kept.list.some(p => p.id === id)) fine.current.delete(id); fine.current.set(kept.id, big); setPhotos(kept.list); setFresh('album'); setFlash(n => n + 1); remark(UI.photoTaken, 'page')
  }
  const savePhoto = (p: Photo) => { void postcard(p, fine.current.get(p.id) ?? p.src, locale).then(src => download(src, `firefly-glen-${p.season + 1}-${p.day}-${p.id}.jpg`)).catch(() => {}) }
  function keys(e: KeyboardEvent) {
    if (edition?.blocked || e.altKey || e.ctrlKey || e.metaKey || phase !== 'play') return
    const s = stage.current, key = e.key.toLowerCase(), at = e.target as HTMLElement, onButton = at.tagName === 'BUTTON' || at.tagName === 'A'; if (!s) return
    if (show !== null) { if (key === 'escape' || !onButton && (key === ' ' || key === 'enter')) { dismiss(true); e.preventDefault(); e.stopPropagation() } else if (key === 'p') photograph(); return }
    const way = { arrowleft: [1, 0], a: [1, 0], arrowright: [-1, 0], d: [-1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] }[key]; let used = true
    if (watch && !tab && (way || ['+', '=', '-', 'q', 'e', 'h', 'u'].includes(key))) wander(false)
    if (key === 'escape') { if (aim) setAim(null); else if (tab) setTab(null); else if (watch) look(false); else if (card) open(null); else if (corners) setCorners(false); else used = false }
    else if (tab) used = false
    else if (way) s.pan(way[0] * 60, way[1] * 60, false); else if (key === '+' || key === '=') s.zoom(.84); else if (key === '-') s.zoom(1.19); else if (key === 'q') s.turn(-12, 0); else if (key === 'e') s.turn(12, 0)
    else if (key === ' ' && !onButton) setPaused(p => !p); else if (key === 'h') { s.home(); refresh() } else if (key === 'b') { open(null); setTab('story') } else if (key === 'p') photograph(); else if (key === 'v') look(!watch); else if (key === 'u' && g.gate) below$(!s.isBelow); else if (key === 'm' && s.lands.length > 1) open(card?.kind === 'lands' ? null : { kind: 'lands', id: '' }); else if (key === 'c' && pretty) decorate()
    else if (/^[1-8]$/.test(key) && g.known[+key - 1]) choose(g.known[+key - 1]); else used = false
    if (used) { e.preventDefault(); e.stopPropagation() }
  }
  /** After a tap the keyboard belongs to the valley again, so space pauses instead of pressing the same button twice. */
  const released = (e: MouseEvent) => { if (e.detail && (e.target as HTMLElement).closest('.fg-top button, .fg-side button, .fg-late button, .fg-bar button')) root.current?.focus({ preventScroll: true }) }

  // ---- What there is to say ------------------------------------------------------------------------------------------
  const hour = hourOf(g), late = hour >= 20.9 || hour < 5, flies = g.flies.length > 0, need = nextLevel(g), knows = (what: string) => seen.current.has(what)
  /** The next new thing worth pointing out, once the player knows the way round. */
  function advice(): Text | null {
    if (g.near && !knows('span')) return UI.hintNear; if (g.boat && !knows('boat')) return UI.hintBoat; if (blessRoom(g) > 0 && !knows('bless')) return UI.hintBless
    if (!knows('lift') && MAIN_IDS.some(id => stands(g, id) && mainNeeds(g, id) > 0) && g.glow >= 15) return UI.hintMain
    if (!knows('grow') && g.glow >= 15 && BOUGHS.some(b => canGrow(g, b.id))) return UI.hintBough
    const room = g.sites.length < siteRoom(g); if (room && !knows('raise') && g.crafts >= 5 && [...g.built, ...g.works].some(id => canRaise(g, id) && pays(g, raisePrice(g, id)))) return UI.hintTier
    if (room && !Object.keys(g.lofts).length && !g.sites.some(s => s.loft) && [...g.built, ...g.works].some(id => id !== 'tower' && tierOf(g, id) >= topTier(id) && canRaise(g, id) && pays(g, raisePrice(g, id)))) return UI.hintLoft
    if (!knows('form') && canForm(g) && g.glow >= 15) return UI.hintForm; if (!knows('call') && g.glow >= 15 && OMENS.some(o => canCall(g, o.id))) return UI.hintOmen
    if (!knows('carve') && stands(g, 'tower') && uncarved(g)) return UI.hintCarve
    if (!knows('pray') && stands(g, 'altar') && GODS.some((_, god) => giftOpen(g, god) && canPray(g, god) && offers(g, god))) return UI.hintPray
    return !knows('deco') && g.wood > 24 && freeSlots(g).length > 0 ? UI.hintDeco : !knows('paint') && !chapter && g.stage > 1 && hour > 9 && hour < 11 && g.crafts > 14 && pays(g, PAINT_PRICE) ? UI.hintPaint : null
  }
  const hint: Text | null = note ? note.text : aim ? aim.kind === 'breeze' ? UI.drawWind : aim.kind === 'thread' && aim.first ? UI.pickSecond : aim.kind === 'spark' || aim.kind === 'thread' ? UI.pickFolk : UI.pickPlace
    : asleep ? UI.sleeping : paused && !card && !tab ? UI.paused : card || tab ? card?.kind === 'wish' && !knows('cast') ? UI.hintCast : null : below ? knows('hall') ? null : UI.hintHall : festive(g) ? UI.festival : flies && !knows('sweep') ? UI.sweep : g.wishes.some(w => w.open) && !knows('wish') ? UI.tapWish
      : corners ? UI.cornerTip : g.offers.length && g.sites.length < siteRoom(g) && !knows('board') ? UI.hintBoard : need && g.glow >= need - g.fed && !knows('tree') ? UI.hintTree : g.guest && !g.guest.answer && !knows('guest') ? UI.hintGuest : g.gate && !knows('gate') ? UI.hintGate : chapter?.n === 1 && !flies && hour > 15 && hour < 20.5 && !knows('sweep') ? UI.hintWait : advice()
  const star = stage.current?.followed ? folkById(g, stage.current.followed) : undefined
  const nextFolk = watch ? nextResident(g.folk, star?.id ?? 0) : 0
  const wish = card?.kind === 'wish' ? g.wishes.find(w => w.id === +card.id && w.open) : undefined, person: Folk | undefined = card?.kind === 'folk' ? folkById(g, +card.id) : undefined
  const sheet = !card || !ready ? null : card.kind === 'corner' ? <CornerBook desk={desk} id={card.id} /> : card.kind === 'wish' ? wish && <WishCard desk={desk} w={wish} /> : card.kind === 'folk' ? person && <FolkCard desk={desk} f={person} /> : card.kind === 'house' ? card.id === 'tower' ? isBuilt(g, 'tower') && <TowerCard desk={desk} /> : card.id === 'altar' ? isBuilt(g, 'altar') && <AltarCard desk={desk} /> : <HouseCard desk={desk} id={card.id} /> : card.kind === 'tree' ? <TreeCard desk={desk} /> : card.kind === 'board' ? <BoardCard desk={desk} />
    : card.kind === 'guest' ? g.guest && <GuestCard desk={desk} guest={g.guest} /> : card.kind === 'hall' ? <HallCard desk={desk} id={card.id as RoomId} /> : card.kind === 'field' ? <FieldCard desk={desk} id={card.id} /> : card.kind === 'mark' ? <MarkCard desk={desk} id={card.id as StoryId} /> : card.kind === 'sky' ? <SkyCard desk={desk} /> : card.kind === 'main' ? stands(g, card.id) && isMain(card.id) && <MainCard desk={desk} id={card.id} /> : card.kind === 'span' ? <SpanCard desk={desk} id={card.id as SpanId} />
      : card.kind === 'slot' ? <SlotCard key={card.id} desk={desk} id={card.id} /> : card.kind === 'boat' ? g.boat && <BoatCard desk={desk} /> : card.kind === 'omen' ? <OmenCard desk={desk} id={card.id} /> : card.kind === 'lands' ? <LandsCard desk={desk} /> : card.kind === 'town' ? <TownCard desk={desk} /> : chapter && <GoalsCard desk={desk} chapter={chapter} />
  // A wish that came true or a guest who left takes the card along.
  const empty = !!card && ready && !sheet; useEffect(() => { if (empty) setCard(null) }, [empty])
  const lands = desk.lands, calls = lands.reduce((n, l) => n + news(g, l), 0), now = stageStep(g)
  const reached = chapter ? [...g.goals, ...g.extra].filter((_, i) => g.reached[i]).length : 0, total = g.goals.length + g.extra.length, sun = hour >= 6 && hour < 18.5, turn = (sun ? (hour - 6) / 12.5 : ((hour + 24 - 18.5) % 24) / 11.5) * Math.PI

  return <section className="firefly-glen" ref={root} data-testid="firefly-glen" tabIndex={-1} aria-label={say(UI.title)} data-phase={phase} data-replay={!!replay || undefined} data-ready={ready || undefined} data-card={sheet ? card!.kind : undefined} data-book={tab ? true : undefined} data-watch={watch || undefined} data-show={show === null ? undefined : GODS[show].id} data-night={!sun || undefined} data-below={below || undefined} data-many={g.known.length > 6 || undefined} data-six={g.known.length > 4 && g.known.length < 7 || undefined} data-aim={aim?.kind} onKeyDown={keys} onClickCapture={() => sounds.start()} onClick={released}>
    <div className="fg-view" ref={view}><canvas key={`${quality}:${epoch}:${edition?.calm}`} className="fg-canvas" ref={canvas} role="img" aria-label={say(UI.title)} /><div className="fg-marks" ref={host} /></div>
    {broken && <div className="fg-broken" role="alert"><p>{say(UI.offline)}</p><button type="button" className="fg-main" onClick={() => { tries.current = 0; setBroken(false); setEpoch(n => n + 1) }}>{say(UI.retry)}</button></div>}
    {phase === 'play' && !broken && !watch && <>
      <div className="fg-top" data-edge="top">
        <button type="button" className="fg-clock" onClick={() => open(card?.kind === 'sky' ? null : { kind: 'sky', id: '' })} aria-label={`${say(SEASONS[seasonOf(g)])} · ${say(UI.day, { n: dayOf(g) })} · ${clock(hour)}`}>
          <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><circle cx="18" cy="18" r="17" fill={sun ? hour < 7.5 || hour > 17 ? '#f6b98a' : '#9ad7f7' : '#2b3672'} />{!sun && <path d="M9 11h.1M26 8h.1M15 6h.1M28 15h.1" stroke="#fff6c9" strokeWidth="1.7" strokeLinecap="round" />}<circle cx={18 - Math.cos(turn) * 11} cy={21 - Math.sin(turn) * 12} r="4.2" fill={sun ? '#ffd34d' : '#f4f1df'} /><path d="M1.5 21.5C9 17.5 25 17.5 34.5 21.5A17 17 0 0 1 1.5 21.5z" fill={sun ? '#7db45b' : '#3d6a55'} /></svg>
          <span><b>{clock(hour)}</b><small><i>{say(SEASONS[seasonOf(g)])} · </i>{say(UI.day, { n: dayOf(g) })}</small></span></button>
        <button type="button" className="fg-stats" onClick={() => { open(null); setWho(0); setTab('people'); sounds.play('page') }} aria-label={say(UI.people)}><Stats g={g} locale={locale} /></button>
        {chapter ? <button type="button" className="fg-aims" onClick={() => open(card?.kind === 'goals' ? null : { kind: 'goals', id: '' })} aria-label={`${say(UI.goals)} ${reached} / ${total}`}><Icon name="goal" size={19} /><b>{reached}/{total}</b></button>
          : <button type="button" className="fg-aims" data-call={now.kind === 'near' && !g.sites.some(s => isSpan(s.work)) || now.kind === 'main' && !now.share || undefined} style={{ '--share': now.share } as CSSProperties} onClick={() => open(card?.kind === 'town' ? null : { kind: 'town', id: '' })} aria-label={`${say(stageOf(g.stage).name)} · ${say(UI.stage, { n: g.stage })} · ${Math.round(now.share * 100)}%`}><Icon name={LAND_ICONS[stageOf(g.stage).land]} size={19} /><b>{say(stageOf(g.stage).name)}</b><u /></button>}
        <div className="fg-pace"><button type="button" aria-pressed={paused} aria-label={say(paused ? UI.play : UI.pause)} title={say(paused ? UI.play : UI.pause)} onClick={() => setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} size={20} /></button><button type="button" aria-label={say(UI.speed, { n: speed })} title={say(UI.speed, { n: speed })} onClick={pace}>{speed}×</button></div>
        <button type="button" className="fg-booked" aria-label={say(UI.book)} title={say(UI.book)} aria-expanded={!!tab} data-fresh={fresh || undefined} onClick={() => { open(null); setTab(tab ? null : fresh || 'story'); setWho(0); setFresh(''); sounds.play('page') }}><Icon name="book" size={24} /></button>
      </div>
      <div className="fg-side">
        <button type="button" aria-label={say(UI.home)} title={say(UI.home)} onClick={() => { const s = stage.current; open(null); if (s) if (s.lands.length > 1 && s.atHome && !s.whole) s.goTo('all'); else s.home(); setBelow(false) }}><Icon name="home" size={23} /></button>
        {lands.length > 1 && <button type="button" aria-label={say(UI.lands)} title={say(UI.lands)} aria-pressed={card?.kind === 'lands'} data-n={calls || undefined} onClick={() => open(card?.kind === 'lands' ? null : { kind: 'lands', id: '' })}><Icon name="map" size={23} /></button>}
        {pretty && <button type="button" aria-label={say(UI.corners)} title={say(UI.corners)} aria-pressed={corners} onClick={decorate}><Icon name="deco" size={23} /></button>}
        {g.gate && <button type="button" aria-label={say(below ? UI.over : UI.under)} title={say(below ? UI.over : UI.under)} aria-pressed={below} data-glow={!knows('gate') || undefined} onClick={() => below$(!below)}><Icon name={below ? 'over' : 'under'} size={23} /></button>}
        <button type="button" aria-label={say(UI.watch)} title={say(UI.watch)} onClick={() => look(true)}><Icon name="watch" size={23} /></button>
      </div>
      {got && <ul className="fg-got" key={got.id} role="status" aria-label={say(UI.morning)}>{(['food', 'wood', 'crafts', 'glow'] as const).filter(k => got.list[k]).map(k => <li key={k}><Icon name={k} size={18} />+{got.list[k]}</li>)}</ul>}
      {line && !banner && <p className="fg-line" key={line.entry.id} role="status" data-big={line.entry.big || undefined}>{tellEntry(line.entry, locale)}</p>}
      <div className="fg-bar" data-edge="bottom">
        {hint && <p className="fg-hint" data-note={note ? note.good ? 'good' : 'no' : undefined} role="status">{aim && !note && <Icon name={aim.kind} size={19} />}<span>{say(hint)}</span>{aim ? <button type="button" onClick={() => setAim(null)}>{say(UI.cancel)}</button> : corners && !note && !card ? <button type="button" onClick={() => setCorners(false)}>{say(UI.finishedCorners)}</button> : null}</p>}
        <div className="fg-tools"><Jar g={g} locale={locale} onOpen={() => open({ kind: 'tree', id: '' })} />
          <div className="fg-miracles" role="group" aria-label={say(UI.miracles)}>{g.known.map(kind => <button type="button" key={kind} data-kind={kind} data-short={!canCast(g, kind) || undefined} data-glow={wish && missing(wish).includes(kind) || undefined} aria-pressed={aim?.kind === kind} aria-label={`${say(MIRACLE_WORDS[kind].name)} · ${UI.glow[locale]} ${costOf(g, kind)}`} title={`${say(MIRACLE_WORDS[kind].name)}${locale === 'zh' ? '：' : ': '}${say(MIRACLE_WORDS[kind].how)}`}
            onPointerDown={e => lift(e, kind)} onPointerMove={drag} onPointerUp={drop} onPointerCancel={() => { press.current = null; stage.current?.aim(null) }} onClick={() => { if (!dragged.current) choose(kind); dragged.current = false }}><Icon name={kind} size={27} /><small>{costOf(g, kind)}</small><span>{say(MIRACLE_WORDS[kind].name)}</span></button>)}</div>
        </div>
      </div>
      <div className="fg-late">
        {late && !asleep ? <button type="button" aria-label={say(UI.dawn)} title={say(UI.dawn)} onClick={() => { open(null); setPaused(false); setAsleep(true); stage.current?.home() }}><Icon name="dawn" size={25} /></button> : null}
        {flies && !below ? <button type="button" aria-pressed={gathering} aria-label={say(gathering ? UI.gather : UI.move)} title={say(gathering ? UI.gather : UI.move)} onClick={() => { setGathering(!gathering); sounds.play('tap') }}><Icon name={gathering ? 'net' : 'move'} size={25} /></button> : null}
      </div>
      {asleep && <div className="fg-sleep" />}
    </>}
    {phase === 'play' && !watch && sheet && <div className="fg-cards" data-edge={PLACED.has(card!.kind) ? 'auto' : undefined} key={card!.kind + card!.id}>{sheet}</div>}
    {phase === 'play' && tab && <div className="fg-books" hidden={!!replay} data-edge="auto"><Book desk={desk} tab={tab} who={who} onWho={setWho} onTab={t => { setTab(t); sounds.play('page') }} onClose={() => setTab(null)} photos={photos} onSave={savePhoto} onRemove={id => setPhotos(dropPhoto(id))} finish={finish} onFinish={f => { setFinish(f); setSettled(''); keep({ finish: f, settled: '' }) }} autoVisits={autoVisits} onAutoVisits={on => { setAutoVisits(on); keep({ autoVisits: on }) }} music={music} onMusic={listen} onReplay={remember} sound={sound} onSound={toggleChallengeSound} onRestart={again} /></div>}
    {phase === 'title' && !broken && <div className="fg-pages" data-edge="auto"><Opening g={g} chapter={chapter} locale={locale} kept={kept} share={share} best={chapter ? prefs.levels[chapter.n]?.stars ?? 0 : 0} onBegin={begin} onFresh={again} /></div>}
    {phase === 'end' && chapter && <div className="fg-pages" data-edge="auto"><Ending next={edition?.next} coda={edition?.coda()} g={g} chapter={chapter} locale={locale} stars={starsOf(g, chapter.days)} nextHref={nextHref} onStay={() => setPhase('play')} onAgain={again} /></div>}
    {phase === 'play' && !broken && (!watch || show !== null) && banner && <p className="fg-banner" key={banner.id} role="status"><b>{say(banner.title)}</b><small>{say(banner.sub)}</small></p>}
    {phase === 'play' && show !== null && <div className="fg-visit"><button type="button" className="fg-shutter" aria-label={say(UI.photo)} title={say(UI.photo)} onClick={photograph}><Icon name="photo" size={26} /></button><button type="button" onClick={() => dismiss(true)}>{say(replay ? UI.backToBook : UI.visitBack)}</button></div>}
    {watch && show === null && <>
      <div className="fg-choice fg-watch-mode" role="group" aria-label={say(UI.watch)}>
        <button type="button" aria-pressed={autoWatch} onClick={() => wander(true)}>{say(UI.watchAuto)}</button>
        <button type="button" aria-pressed={!autoWatch} onClick={() => wander(false)}>{say(star ? UI.watchStay : UI.watchHold)}</button>
      </div>
      <div className="fg-watch">
        <p key={star?.id ?? 0}>{star ? <><b>{nameOf(star, locale)}</b>{doing(star, locale)}</> : say(autoWatch ? UI.wander : UI.watchHint)}</p>
        <div>
          <button type="button" aria-label={say(UI.back)} title={say(UI.back)} onClick={() => look(false)}><Icon name="close" size={24} /></button>
          <button type="button" className="fg-shutter" aria-label={say(UI.photo)} title={say(UI.photo)} onClick={photograph}><Icon name="photo" size={28} /></button>
          <button type="button" aria-label={say(UI.watchNext)} title={say(UI.watchNext)} disabled={!nextFolk} onClick={() => watchResident(nextFolk)}><Icon name="next" size={24} /></button>
        </div>
      </div>
    </>}
    {edition && show === null && edition.render({
      desk, stage: stage.current, ready, photos, card, tab, watch, phase, aiming: !!aim, paused,
      pause: setPaused, save: store, hold: () => { wander(false); stage.current?.hold() }, startWatch: look,
      shoot: photograph, handleEvents: () => { notice(); refresh() },
      recall: (p, town, text, ink) => { void postcard(p, fine.current.get(p.id) ?? p.src, locale, town, text, ink).then(src => download(src, 'firefly-glen-' + p.id + '.jpg')).catch(() => remark(UI.offline)) },
      sweep: () => {
        const ids = g.flies.slice(0, 6).map(f => f.id)
        if (ids.length && act(g, { type: 'gather', ids })) { stage.current?.gathered(ids); learn('sweep'); notice(); refresh() }
      },
      jump: to => {
        if (g.chapter !== 1 || g.won) return
        // Wait on the normal simulation clock. No spawning, no free light.
        for (let i = 0; i < DAY && !g.won; i++) {
          if (to === 'night' ? g.flies.length >= 10 : g.wishes.some(w => w.open)) break
          stage.current?.before(g); step(g); if (g.events.length) notice()
        }
        if (to === 'night') stage.current?.home()
        refresh()
      }
    } satisfies WindowTools)}
    {flash > 0 && <i className="fg-flash" key={flash} />}
    {phase !== 'title' && !ready && !broken && <p className="fg-veil" role="status"><span className="fg-load" style={{ '--share': share } as CSSProperties} />{say(UI.loading)} {edition && Math.round(share * 100) + "%"}</p>}
  </section>
}
