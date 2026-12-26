import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import type { Locale } from '../../../shared/types'
import { ChallengeSoundControl } from '../../ChallengeSoundControl'
import { playGameSound, type GameSoundCue } from '../../challengeSound'
import { miniGameWasCleared } from '../../progressGeneration'
import { gamePoint, gameRect } from '../gameGeometry'
import { ENEMIES, ENEMY_UNLOCK, TRAIT_TEXT } from './enemies'
import { ActLine, ActLines, ActMarks, ActPlan, actText, HostBanner, OrderBar, RefitGrid, refitKinds, ReserveNote, TruceCard } from './ActPanels'
import { Bot } from './bot'
import { Hands } from './hands'
import { CASTLE_TIERS } from './castle'
import { CheckpointEngine } from './checkpoint'
import { ACHIEVEMENTS, BattleRecord, readJournal, type Achievement } from './achievements'
import { REWARD_BY_ID } from './rewards'
import { strangeTree } from './orchard'
import type { BattleView, MakeView, Selection } from './battleView'
import { mine, realmNow } from './realm'
import { AUTO_CYCLE, clearSlot, endlessRecord, questUnlocked, readQuestStars, saveQuestStars, writeSlot, type AutoMode } from './campaign'
import { endlessLevel, type EndlessOptions } from './endless'
import { QUESTS, questLevel, type Quest } from './quests'
import { towerSpecs } from './legacyTowers'
import { STORY, storyFor } from './story'
import { Engine, HERO_CROWD, HERO_PACE, STEP, type GameEvent, type Tower } from './engine'
import type { SignatureEffect } from './signatures'
import { artWord, DODGE_WORD, HeroKit, OWN_SKILL, refunded } from './HeroSkills'
import {
  BARRIER_ORDER, BARRIERS, dragonCost, HERO_MAX_LEVEL, HERO_ORDER, HERO_SKILLS, heroFullName, heroLevelFor, HEROES, heroXpFor,
  landsOnCrowd, MAX_BARRIERS, validRanks,
  type BarrierKind, type HeroId, type HeroSave, type HeroSkillId,
} from './hero'
import { TECH, TECH_COSTS, TECH_MAX, TECH_ORDER, techNextCost, techRank, techRefund, techSpent, type TechId, type TechLevels } from './tech'
import { GameIcon } from './icons'
import { DIFFICULTIES, DIFFICULTY_ORDER, freePlayLevel, getLevel, LEVEL_COUNT, towerUnlockLevel } from './levels'
import { CHAPTERS, chapterIndex } from './chapters'
import { DefeatReport } from './DefeatReport'
import { Forecast } from './Forecast'
import { NextWave } from './NextWave'
import { WonderButton, WonderCard, WonderPanel } from './WonderPanel'
import { priced } from './wonders'
import { foremost, venue, wonderSound } from './wonderStatus'
import type { WonderWorks } from './wonderWorks'
import { promoted } from './grades'
import type { TrickShow } from './trickArts'
import { Newcomers, Promotions, towerWord, trickWord } from './TrickPanels'
import { DispatchCard, MatchLines, MatchMark, matchText, RivalMatch, RivalRoster, rivalWord, type Dispatch } from './RivalPanels'
import { isRival, type RivalKind } from './rivals'
import { battleEvents, waveLooks } from './outlook'
import { readCleared, readDifficulty, readMedals, readStars, saveClear, saveDifficulty } from './ratings'
import { LevelStars, medalText, StarRow } from './Stars'
import { EnemyGuide, EnemyStatus, GuideButton, type GuidePage } from './EnemyGuide'
import { BossHud, bossSnapshot, warningSpeed } from './BossHud'
import { bossProfile } from './bossDuels'
import { tacticName, type TacticKind } from './enemyTactics'
import { ABILITY_TEXT, AREA_TEXT, DAMAGE_TEXT, SPEED_TEXT, T, TARGET_TEXT, tauntFor } from './text'
import { keptTowers, MIN_TOWERS, TOWER_ORDER, TOWERS } from './towers'
import { WAR_ORDERS } from './warOrders'
import { TOWER_GUIDE, towerRole } from './towerRoles'
import type { Difficulty, JamMode, Point, Text, TowerKind } from './types'
import { heroGrowthStage } from './heroGrowth'
import './acts.css'
import './stars.css'
import './hero-towers.css'
import './signatures.css'
import './tricks.css'

type Sel = { kind: 'none' } | { kind: 'pad'; pad: number; choice?: TowerKind } | { kind: 'tower'; id: number; refit?: boolean; pick?: TowerKind } | { kind: 'enemy'; id: number } | { kind: 'hero' } | { kind: 'castle' } | { kind: 'wonder'; spot: number; act?: number }
type Aim = null | { kind: 'skill'; id: HeroSkillId } | { kind: 'barrier'; barrier: BarrierKind } | { kind: 'rally'; tower: number }
type Overlay = 'start' | 'pause' | 'won' | 'lost' | null

// Heroes keep their experience and skill ranks between levels; the star workshop's ranks are bought with campaign stars.
const heroesKey = 'pixel-repair-lab:minigames:hero-towers:heroes'
const heroKey = 'pixel-repair-lab:minigames:hero-towers:hero'
const techKey = 'pixel-repair-lab:minigames:hero-towers:tech'
function readHeroes(): Partial<Record<HeroId, HeroSave>> {
  try { return JSON.parse(localStorage.getItem(mine(heroesKey)) ?? '{}') ?? {} } catch { return {} }
}
function writeHeroes(all: Partial<Record<HeroId, HeroSave>>) {
  try { localStorage.setItem(mine(heroesKey), JSON.stringify(all)) } catch { /* Progress still counts this visit. */ }
}
function readHero(): HeroId {
  try {
    const value = localStorage.getItem(mine(heroKey)) as HeroId | null
    return value && HEROES[value] ? value : 'knight'
  } catch { return 'knight' }
}
export function readTech(): TechLevels {
  try { return JSON.parse(localStorage.getItem(mine(techKey)) ?? '{}') ?? {} } catch { return {} }
}
// Towers switched off on the start card, per campaign level ('free' for free play).
const towersOffKey = 'pixel-repair-lab:minigames:hero-towers:towers-off'
function readTowersOff(): Record<string, TowerKind[]> {
  try {
    const all = JSON.parse(localStorage.getItem(mine(towersOffKey)) ?? '{}')
    if (!all || typeof all !== 'object') return {}
    const out: Record<string, TowerKind[]> = {}
    for (const [k, v] of Object.entries(all)) if (Array.isArray(v)) out[k] = v.filter((kind): kind is TowerKind => TOWER_ORDER.includes(kind))
    return out
  } catch { return {} }
}
/** Highest level among the heroes already played. */
const topHeroLevel = (all: Partial<Record<HeroId, HeroSave>>, except?: HeroId) =>
  Math.max(1, ...HERO_ORDER.filter(id => id !== except && all[id]).map(id => heroLevelFor(all[id]!.xp)))
/** A hero's saved progress; one joining late starts two levels below the strongest hero so it is not left behind. */
function heroProgress(all: Partial<Record<HeroId, HeroSave>>, id: HeroId): HeroSave {
  return all[id] ?? { xp: heroXpFor(Math.max(1, topHeroLevel(all) - 2)), ranks: {} }
}
/** Campaign stars: the best rating of every level, plus one for a hard clear and one more for an expert clear. */
function campaignStars(best: Record<string, number>, cleared: Record<string, number>) {
  let total = 0
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    total += Math.max(0, Math.min(3, best[n] ?? 0))
    const rank = cleared[n] ?? -1
    if (rank >= 2) total++
    if (rank >= 3) total++
  }
  return total
}
/** Heroes join as the campaign goes on: a hero is ready once its level has been cleared on any difficulty. */
const heroUnlocked = (id: HeroId, cleared: Record<string, number>) => HEROES[id].unlock === 0 || (cleared[HEROES[id].unlock] ?? -1) >= 0

export function campaignProof() {
  return {cleared:readCleared(), stars:readStars(), quests:readQuestStars(), endless:endlessRecord(), heroLevel:topHeroLevel(readHeroes())}
}

function snap(e: Engine) {
  const h = e.hero, u = h.unit
  const prev = heroXpFor(h.level), next = h.level >= HERO_MAX_LEVEL ? prev : heroXpFor(h.level + 1)
  return {
    phase: e.phase, gold: Math.floor(e.gold), lives: e.lives, maxLives: e.maxLives, castleLevel: e.castleLevel, wave: e.wave, waves: e.waveCount,
    nextWaveT: e.nextWaveT, canCall: e.canCallWave(), spawning: e.spawning, enemies: e.enemies.length, time: e.time,
    hero: {
      id: h.id, skills: e.kit, ready: e.kit.filter(id => e.skillReady(id)), level: h.level,
      rests: Object.fromEntries(e.kit.map(id => [id, e.skillCooldown(id)])) as Partial<Record<HeroSkillId, number>>,
      lasting: Object.fromEntries(e.kit.map(id => [id, id === 'dragon' ? h.dragonT : e.heroArts?.lasting(id) ?? 0])) as Partial<Record<HeroSkillId, number>>, xp: h.xp, startXp: h.startXp, prev, next, hp: u.hp, maxHp: u.maxHp, dead: u.dead,
      respawnT: h.respawnT, points: h.points,
      ranks: { ...h.ranks }, cds: { ...h.cds }, building: !!h.build, dragonT: h.dragonT, harvesting: h.harvest >= 0,
    },
    boss: bossSnapshot(e.enemies),
    crowd: (e.level.veterans ? HERO_CROWD : HERO_PACE).crowd,
    barriers: e.barrierCount(), stats: { ...e.stats }, rallyT: e.rallyT, streak: e.record?.streak ?? 0,
    towers: e.towers.reduce((n, t) => n + (t ? 1 : 0), 0), refits: e.refits,
    act: e.act(), truce: e.truce && { act: e.truce.act, waiting: e.truce.wait > 0, left: e.enemies.length, weak: e.misfits().length },
    drums: e.drums && TOWER_ORDER.filter(kind => e.drums!.has(kind)).map(kind => ({ kind, left: e.drums!.get(kind)! })), order: e.drums ? bestOrder(e) : undefined,
  }
}
/** The war order that would hit most enemies now. */
function bestOrder(e: Engine): TowerKind | undefined {
  let best: TowerKind | undefined, most = 0
  for (const [kind, left] of e.drums!) {
    const load = left > 0 ? 0 : e.captain(kind)?.load ?? 0
    if (load > most) { best = kind; most = load }
  }
  return best
}
type Ui = ReturnType<typeof snap>

/** Why a skill that has rested does nothing just now. While it still rests the clock on the button says enough. */
function whyNot(e: Engine, id: HeroSkillId): Text | undefined {
  const h = e.hero, kind = HERO_SKILLS[id].effect.kind
  if ((h.cds[id] ?? 0) > 0) return
  if (h.unit.dead) return T.skillDead
  if (h.dragonT > 0) return id === 'dragon' ? undefined : T.skillRiding
  return kind === 'detonate' ? T.skillNoFire : T.skillNoFoe
}
/** The same for a spot the player has pointed at. */
const whyNotThere = (id: HeroSkillId): Text => {
  const kind = HERO_SKILLS[id].effect.kind
  return kind === 'convert' ? T.skillNobody : kind === 'fate' ? T.skillPair : kind === 'summon' ? T.reinforceBad : T.skillRoad
}

const SOUND: Partial<Record<string, GameSoundCue>> = {
  arrow: 'shoot', elfArrow: 'shoot', bolt: 'shoot', magic: 'prism', element: 'prism', boneBolt: 'prism', chain: 'zap', rocket: 'shoot', rider: 'shoot',
}
/** The skills only one hero has: how each one sounds when it is cast, and what follows. */
const ART_SOUND: Record<SignatureEffect['kind'], GameSoundCue> = {
  charge: 'hooves', bulwark: 'guard', flash: 'slash', detonate: 'activate', gale: 'action', falcon: 'wings', freeze: 'scan', gate: 'portal', mines: 'build',
  convert: 'choir', hymn: 'choir', stampede: 'hooves', patrol: 'wings', bear: 'roar', lances: 'horn', fate: 'pluck', risen: 'grave',
}
const BEAT_SOUND: Partial<Record<string, GameSoundCue>> = {
  'starCharge hit': 'hit', 'starCharge end': 'guard', 'flashfire step': 'slash', 'oathwall burst': 'boom', 'emberburst burst': 'boom', 'icelock hit': 'frost',
  'icelock burst': 'shatter', 'starGate send': 'portal', 'minefield burst': 'boom', 'dawnHymn rise': 'choir', 'stampede hit': 'hit', 'bearForm hit': 'boom',
  'skyLances hit': 'hit', 'fateThreads hit': 'pluck', 'deadMarch rise': 'grave', 'falcon hit': 'slash', 'falcon fall': 'push', 'falcon step': 'burst',
}
/** Only what the player should look up for. Shields and hides are hit many times a second and stay silent. */
const RIVAL_SOUND: Partial<Record<string, GameSoundCue>> = {
  vault: 'action', discharge: 'zap', snatch: 'blocked', defuse: 'blocked', throw: 'push', harpoon: 'push', dive: 'push', unearth: 'burst',
  temper: 'guard', crack: 'hit', reflect: 'prism', toll: 'scan', sheathe: 'activate', draw: 'guard',
}
/** The newcomers' tricks. What a blow sets off many times a second stays silent: shells that ring, thorns, slippery slime. */
const TRICK_SOUND: Partial<Record<TrickShow, GameSoundCue>> = {
  fuse: 'hiss', boom: 'boom', bowl: 'hit', halt: 'blocked', chip: 'hit', spur: 'hooves', leap: 'jump', land: 'push', shut: 'snap', open: 'snap',
  steal: 'thief', return: 'coin', coins: 'coin', decoy: 'action', appear: 'portal', mirage: 'portal', burst: 'shatter', sway: 'action', gulp: 'gulp', eat: 'gulp', feed: 'gulp',
  shed: 'hit', lay: 'squelch', hatch: 'squelch', split: 'squelch', fall: 'stuck', rise: 'grave', raise: 'grave', up: 'grave', umbrella: 'guard', guard: 'guard', ram: 'hit',
  vow: 'shout', gather: 'shout', rewind: 'rewind', stele: 'burst', flag: 'horn', drop: 'push', bees: 'buzz', stoop: 'wings', takeoff: 'wings', moth: 'wings',
  skate: 'frost', hook: 'push', magnet: 'activate', scape: 'pluck', share: 'pluck', spin: 'slash', sweep: 'slash', topple: 'burst', bell: 'chime2', bellbreak: 'bell',
  wrench: 'rivet', rivet: 'rivet', crack: 'rivet', clang: 'rivet', ash: 'hiss', reborn: 'roar', lost: 'undo', swap: 'portal', roll: 'hooves', gust: 'steam', baton: 'action',
  null: 'blocked', echo: 'chime1', ring: 'choir', windup: 'scan', phase: 'frost',
}
/** Skills that only work on a road; the picture snaps onto it. */
const ROAD_SKILLS = new Set(['summon', 'gate', 'mines', 'stampede', 'patrol'])
/** Towers whose fighters leave the pad: a range ring would only mislead. */
const ROAMING = new Set(['balloon', 'rat', 'rider'])
function soundFor(ev: GameEvent, wonder: WonderWorks | null): GameSoundCue | undefined {
  switch (ev.t) {
    case 'wonder': return wonder ? wonderSound(ev, wonder) : undefined
    case 'shot': return SOUND[ev.style]
    case 'chain': return 'zap'
    case 'pulse': return 'burst'
    case 'bind': return 'frost'
    case 'impact': return ev.style === 'cannon' || ev.style === 'bomb' || ev.style === 'mine' || ev.style === 'blast' || ev.style === 'meteor' || ev.style === 'rat' ? 'boom' : undefined
    case 'fx': return ev.name === 'explosion' ? 'boom' : ev.name === 'lightning' ? 'zap' : ev.name === 'frostnova' ? 'frost' : ev.name === 'quake' ? 'burst' : undefined
    case 'kill': return 'coin'
    case 'hit': return ev.crit ? 'hit' : undefined
    case 'leak': return 'leak'
    case 'truce': return 'bell'
    case 'rout': return 'shout'
    case 'order': return 'drum'
    case 'tower': return ev.action === 'build' || ev.action === 'refit' ? 'build' : ev.action === 'sell' ? 'undo' : 'upgrade'
    case 'melee': return ev.hero ? 'slash' : undefined
    case 'heroLevel': return 'park'
    case 'heroDeath': return 'stuck'
    case 'heroRespawn': return 'activate'
    case 'skill': {
      const kind = HERO_SKILLS[ev.id].effect.kind
      return kind in ART_SOUND ? ART_SOUND[kind as SignatureEffect['kind']] : kind === 'nova' ? (ev.id === 'frostNova' ? 'frost' : ev.id === 'roar' ? 'roar' : 'slash') : kind === 'chain' ? 'zap'
        : kind === 'strike' || kind === 'line' || kind === 'zone' || kind === 'mark' ? 'activate' : kind === 'warp' ? 'frost' : 'horn'
    }
    case 'art': return BEAT_SOUND[ev.id + ' ' + ev.on]
    case 'evade': return ev.out >= 3 ? 'shout' : 'scatter'
    case 'wave': return 'horn'
    case 'boss': return 'roar'
    case 'duel': return ev.stage === 'windup' ? 'scan' : ev.stage === 'interrupt' ? 'blocked' : ev.stage === 'transform' ? 'roar' : undefined
    case 'spoil': return 'blocked'
    case 'tactic': return ev.stage === 'interrupt' ? 'blocked' : ev.stage === 'release' ? 'guard' : undefined
    case 'ability': return ev.kind === 'disable' ? 'blocked' : ev.kind === 'stomp' || ev.kind === 'surface' ? 'burst' : ev.kind === 'summon' ? 'scan'
      : ev.kind === 'selfHeal' ? 'activate' : ev.kind === 'drop' ? 'horn' : ev.kind === 'haste' ? 'drum'
      : ev.kind === 'rage' || ev.kind === 'charge' ? 'roar' : ev.kind === 'revive' ? 'horn' : ev.kind === 'burrow' ? 'push' : ev.kind === 'blink' ? 'frost' : 'guard'
    case 'barrier': return 'build'
    case 'barrierBreak': return 'push'
    case 'victory': return 'win'
    case 'defeat': return 'lose'
    case 'grant': return 'coin'
    case 'barrage': return 'boom'
    case 'balloon': return ev.action === 'launch' ? 'action' : 'push'
    case 'chop': return 'hit'
    case 'harvest': return 'coin'
    case 'rumble': return 'burst'
    case 'cave': case 'quake': return 'boom'
    case 'roar': return 'roar'
    case 'cameo': return ev.action === 'arrive' ? 'roar' : 'scan'
    case 'jamThrow': return 'push'
    case 'jam': return ev.mode === 'ice' ? 'frost' : 'blocked'
    case 'chip': return 'hit'
    case 'unjam': return 'activate'
    case 'dragon': return ev.action === 'start' ? 'roar' : 'undo'
    case 'unlock': return 'park'
    case 'pad': return ev.action === 'repair' ? 'build' : ev.action === 'rise' ? 'activate' : 'boom'
    case 'padWarn': return ev.action === 'rise' ? 'scan' : undefined
    case 'dismount': return 'push'
    case 'dropship': return 'horn'
    case 'landed': return 'push'
    case 'runner': return ev.model === 'horsearcher' && ev.action === 'out' ? 'action' : undefined
    case 'fuse': return 'burst'
    case 'harvestCap': return 'blocked'
    case 'scout': return ev.gold ? 'coin' : 'scan'
    case 'castle': return 'upgrade'
    case 'rival': return RIVAL_SOUND[ev.show]
    case 'trick': return TRICK_SOUND[ev.show]
    default: return undefined
  }
}

const towerDps = (t: Tower) => {
  const s = t.stats
  if (s.soldiers) return (s.soldiers.dmg[0] + s.soldiers.dmg[1]) / 2 / s.soldiers.interval * s.soldiers.count
  // Horse archers each shoot at their own pace; bomb rats go off one at a time as they are sent.
  if (s.runners?.reload) return (s.dmg[0] + s.dmg[1]) / 2 / s.runners.reload * s.runners.count * (1 + ((s.runners.volley ?? 1) - 1) * (s.secondaryMul ?? 1))
  const hits = 1 + Math.max(0, s.targetsCount - 1) * (s.secondaryMul ?? 1)
  return (s.dmg[0] + s.dmg[1]) / 2 / s.interval * hits
}
const fmt = (n: number) => (n >= 100 ? Math.round(n).toString() : n >= 10 ? n.toFixed(0) : n.toFixed(1))
const KEYMAP: Record<string, string> = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(any-pointer: coarse)').matches

export interface Adventure {
  endless?: EndlessOptions
  quest?: Quest
  difficulty?: Difficulty
  resume?: CheckpointEngine
  auto?: AutoMode
  exit: (to: 'home' | 'map' | 'endless' | 'ending') => void
  /** Straight on to the next battle of the same chapter. A new chapter opens on the map. */
  next?: () => void
  /** A wave marches out, with the rank of its boss if it brings one. */
  onWave: (boss?: 1 | 2 | 3) => void
  onPause: (paused: boolean) => void
  musicButton: React.ReactNode
}

function HeroPortrait({id,level}: {id:HeroId;level:number}) {
  const stage = heroGrowthStage(level)
  const row = HERO_ORDER.indexOf(id)
  return <i className="ht-hero-art" data-stage={stage} aria-hidden="true"
    style={{backgroundPosition: (stage*100/3)+'% '+(row*100/(HERO_ORDER.length-1))+'%'}}/>
}

function GrowthStrip({id,level,zh}: {id:HeroId;level:number;zh:boolean}) {
  return <div className="ht-growth" style={{'--hc':HEROES[id].color} as CSSProperties}>
    {([1,5,10,15] as const).map((at,i)=><div key={at} data-current={heroGrowthStage(level)===i}>
      <HeroPortrait id={id} level={at}/>
      <small>{zh ? at+' 级' : 'Lv. '+at}</small>
    </div>)}
  </div>
}

export interface BattleProps { locale: Locale; level?: number; onComplete?: () => void; nextHref?: string; adventure?: Adventure
  /** For a page inside a frame, whose own address does not lead to the next level. */
  onNext?: () => void
  /** The switch for the music, where there is music but no adventure. */
  musicButton?: React.ReactNode }
/** The battle and everything around it. `makeView` draws the field; it must not change while the screen is open. */
export default function BattleScreen({ locale, level, onComplete, nextHref, onNext, adventure, musicButton, makeView }: BattleProps & { makeView: MakeView }) {
  const zh = locale === 'zh'
  const L = useCallback((text: Text) => text[locale], [locale])
  const localeRef = useRef(locale)
  useEffect(() => { localeRef.current = locale }, [locale])
  const [freeMap, setFreeMap] = useState(1)
  const endless = adventure?.endless
  const quest = adventure?.quest
  const recruit = !quest && level ? HERO_ORDER.find(id=>HEROES[id].unlock===level) : undefined
  const mode = quest ? 'quest' : endless ? 'endless' : 'story'
  const [difficulty, setDifficultyState] = useState<Difficulty>(() => quest?.difficulty ?? adventure?.difficulty ?? readDifficulty())
  const chooseDifficulty = (value: Difficulty) => {
    setDifficultyState(value)
    if (!endless) saveDifficulty(value)
  }
  const [session, setSession] = useState(0)
  // A resumed battle keeps the rules it began under. Starting over uses today's.
  const resumed = session === 0 ? adventure?.resume?.def : undefined
  const def = useMemo(() => resumed ?? (quest ? questLevel(quest) : endless ? endlessLevel(endless, difficulty)
    : level ? getLevel(level, difficulty) : freePlayLevel(freeMap, difficulty)), [resumed, level, freeMap, difficulty, endless, quest])
  // The engine's own rule for blows that weaken in a crowd.
  const campaign = !!def.paced && !quest && !endless
  const orchard = useMemo(() => strangeTree(def), [def])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const floatRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const viewRef = useRef<BattleView | null>(null)
  const [ui, setUi] = useState<Ui | null>(null)
  const [overlay, setOverlayState] = useState<Overlay>(adventure?.resume ? 'pause' : 'start')
  const overlayRef = useRef<Overlay>(overlay)
  const setOverlay = useCallback((value: Overlay) => { overlayRef.current = value; setOverlayState(value) }, [])
  const [guide, setGuide] = useState<GuidePage | null>(null)
  const guideRef = useRef<GuidePage | null>(null)
  const [saveError, setSaveError] = useState(false)
  const [renderError, setRenderError] = useState(false)
  const [speed, setSpeedState] = useState(1)
  const speedRef = useRef(1)
  const [follow, setFollowState] = useState(false)
  const [sel, setSelState] = useState<Sel>({ kind: 'none' })
  const selRef = useRef<Sel>(sel)
  const setSel = useCallback((value: Sel) => { selRef.current = value; setSelState(value) }, [])
  const [aim, setAimState] = useState<Aim>(null)
  const aimRef = useRef<Aim>(null)
  const setAim = useCallback((value: Aim) => { aimRef.current = value; setAimState(value) }, [])
  const [wallMenu, setWallMenu] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ id: number; text: string; tone: string; sub?: string } | null>(null)
  /** News of the map's wonder run to a whole sentence, so they may stay longer and wear its colour. */
  const [toast, setToast] = useState<{ id: number; text: string; ms?: number; tone?: 'good' | 'bad' | 'plain' } | null>(null)
  const [news, setNews] = useState<Dispatch | null>(null)
  const [result, setResult] = useState<{ stars: number; best: number } | null>(null)
  const [best, setBest] = useState(() => readStars())
  const [cleared, setCleared] = useState(() => readCleared())
  const [medals, setMedals] = useState(() => readMedals())
  const [newQuests, setNewQuests] = useState<Quest[]>([])
  const [heroId, setHeroIdState] = useState<HeroId>(() => {
    const id = readHero()
    return adventure?.resume?.hero.id ?? (heroUnlocked(id, readCleared()) ? id : 'knight')
  })
  const [heroSaves, setHeroSaves] = useState(() => readHeroes())
  const [tech, setTechState] = useState<TechLevels>(() => quest ? {} : readTech())
  const [panel, setPanel] = useState<'heroes' | 'workshop' | null>(null)
  const [towersOffAll, setTowersOffAll] = useState(() => readTowersOff())
  const offKey = quest ? 'quest-' + quest.id : level ? String(level) : endless ? 'endless' : 'free'
  const kept = useMemo(() => keptTowers(def.towers, towersOffAll[offKey]), [def, towersOffAll, offKey])
  // The engine starts with whatever the start card shows; a change made there reaches the live engine directly.
  const towersOff = useMemo(() => def.towers.filter(k => !kept.includes(k)), [def, kept])
  const towersOffRef = useRef(towersOff)
  // Declared before the game loop's effect, so a new engine reads the current choice.
  useEffect(() => { towersOffRef.current = towersOff }, [towersOff])
  const [auto, setAutoState] = useState<AutoMode>(adventure?.auto ?? 'off')
  const autoRef = useRef<AutoMode>(auto)
  const [earned, setEarned] = useState<Achievement[]>([])
  const [notice, setNotice] = useState<Achievement[]>([])
  const settle = useCallback((e: Engine, victory = false) => {
    const awards = e.record?.commit(victory ? campaignProof() : undefined)
    if (!awards?.length) return
    setEarned(prev => [...prev, ...awards])
    setNotice(awards)
    if (e.phase !== 'won' && e.phase !== 'lost') playGameSound('upgrade')
  }, [])
  useEffect(() => {
    if (!notice.length) return
    const id = setTimeout(() => setNotice([]), 3000)
    return () => clearTimeout(id)
  }, [notice])
  const storeBattle = useCallback(() => {
    const e = engineRef.current
    if (!e || e.phase === 'lost' || e.phase === 'won' || overlayRef.current === 'start') return false
    settle(e)
    const saved = writeSlot(e, autoRef.current)
    setSaveError(!saved)
    return saved
  }, [settle])
  const standalone = !!adventure
  useEffect(() => {
    if (standalone && overlay === 'pause') storeBattle()
  }, [overlay, standalone, storeBattle])
  useEffect(() => {
    adventure?.onPause(overlay === 'pause' || !!guide)
  }, [overlay, guide, adventure?.onPause])
  const botRef = useRef<Bot | null>(null)
  const [gained, setGained] = useState<{ xp: number; level: number; from: number } | null>(null)
  const chooseHero = (id: HeroId) => {
    setHeroIdState(id)
    if (quest) return
    try { localStorage.setItem(mine(heroKey), id) } catch { /* The choice still holds this visit. */ }
  }
  const setTech = (next: TechLevels) => {
    setTechState(next)
    try { localStorage.setItem(mine(techKey), JSON.stringify(next)) } catch { /* The upgrades still hold this visit. */ }
  }
  const hover = useRef<Point | null>(null)
  const keys = useRef(new Set<string>())
  const showGuide = (page: GuidePage | null) => {
    const e = engineRef.current
    if (page && (!e || e.phase === 'won' || e.phase === 'lost')) return
    keys.current.clear()
    guideRef.current = page
    setGuide(page)
  }
  const hands = useRef(new Hands())
  const completed = useRef(onComplete)
  useEffect(() => { completed.current = onComplete }, [onComplete])
  /** After a command that went through: shows what it changed, and counts it. */
  const refresh = useCallback(() => { const e = engineRef.current; if (e) { hands.current.tap(); setUi(snap(e)) } }, [])
  const say = useCallback((text: Text) => setToast({ id: Date.now(), text: text[locale] }), [locale])

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), toast.ms ?? 1800)
    return () => clearTimeout(id)
  }, [toast])
  useEffect(() => {
    if (!banner) return
    const id = setTimeout(() => setBanner(null), 2600)
    return () => clearTimeout(id)
  }, [banner])
  // Long enough to read two sentences, and the panel of the next wave repeats what matters.
  useEffect(() => {
    if (!news) return
    const id = setTimeout(() => setNews(null), news.gold ? 6000 : 9000)
    return () => clearTimeout(id)
  }, [news])

  // ------------------------------------------------------------ game loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const saves = readHeroes()
    const progress = heroProgress(saves, heroId)
    // A hero behind the strongest one catches up faster.
    const xpBoost = heroLevelFor(progress.xp) < topHeroLevel(saves, heroId) - 1 ? 1.5 : 1
    const Simulation = standalone ? CheckpointEngine : Engine
    const engine = session === 0 && adventure?.resume ? adventure.resume
      : new Simulation(def, session + 1, { hero: { id: heroId, xp: progress.xp, ranks: progress.ranks, xpBoost }, tech, towersOff: towersOffRef.current })
    engine.record ??= new BattleRecord(engine, undefined, !level && !quest && !endless)
    let lastCommit = 0
    const bot = new Bot(engine, autoRef.current === 'off' ? 'all' : autoRef.current)
    botRef.current = bot
    // Experience and ranks go back into the save whenever they change hands: at the end of the level and on leaving it.
    const persist = () => {
      if (endless || quest) return
      const h = engine.hero
      const all = readHeroes()
      const before = all[h.id]
      if (before && before.xp > h.xp) return
      all[h.id] = { xp: Math.round(h.xp), ranks: { ...h.ranks } }
      writeHeroes(all)
      setHeroSaves(all)
    }
    const zh = localeRef.current === 'zh'
    const L = (text: Text) => text[localeRef.current]
    let view: BattleView
    try {
      view = makeView(canvas, floatRef.current, engine)
    } catch {
      setRenderError(true)
      setToast({ id: Date.now(), text: zh ? '此设备无法启动 3D 画面' : 'This device could not start 3D graphics' })
      return
    }
    view.lvText = zh ? '等级 ' : 'LV '
    view.dismountText = zh ? '落马！' : 'Unhorsed!'
    view.abilityText = kind => {
      const order = tacticName(kind as TacticKind)
      return ABILITY_TEXT[kind] ? L(ABILITY_TEXT[kind]) : order ? L(order) + (zh ? '！' : '!') : ''
    }
    view.bubbleText = ev => L(tauntFor(ev.tier, ev.line, ev.cameo, ENEMIES[ev.kind]?.taunts))
    view.rivalText = (ev, by) => rivalWord(ev, by, localeRef.current)
    view.artText = ev => artWord(ev, localeRef.current)
    view.trickText = ev => trickWord(ev, localeRef.current)
    view.towerText = how => towerWord(how, localeRef.current)
    view.dodgeText = L(DODGE_WORD)
    view.actText = ev => ev.t === 'order' ? L(WAR_ORDERS[ev.kind].name) + (localeRef.current === 'zh' ? '！' : '!') : ev.way === 'hide' ? (localeRef.current === 'zh' ? '挡住了' : 'Blocked') : localeRef.current === 'zh' ? '闪开了' : 'Dodged'
    const { width, height } = engine.level.map
    view.focus(width / 2, height / 2)
    engineRef.current = engine
    viewRef.current = view
    setSel({ kind: 'none' })
    setAim(null)
    setResult(null)
    setEarned([])
    setNotice([])
    setNews(null)
    setUi(snap(engine))
    hands.current = new Hands()
    let raf = 0, last = performance.now(), acc = 0, lastUi = 0, hitstop = 0, ended = false, resultTimer = 0, calls = -1
    // Mounted riders and fusing pairs are explained the first time they happen.
    const seen = new Set<string>()
    let lastInterrupt = -Infinity
    const resize = () => {
      view.resize(canvas.clientWidth, canvas.clientHeight)
      view.frame(0)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()

    const walk = () => {
      const k = keys.current
      if (!k.size) return
      let dx = 0, dz = 0
      if (k.has('up')) dz -= 1
      if (k.has('down')) dz += 1
      if (k.has('left')) dx -= 1
      if (k.has('right')) dx += 1
      const u = engine.hero.unit
      if ((dx || dz) && !u.dead) {
        const l = Math.hypot(dx, dz)
        engine.moveHero(u.x + dx / l * 1.4, u.z + dz / l * 1.4)
      }
    }
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(.1, Math.max(0, (now - last) / 1000))
      last = now
      const running = !guideRef.current && overlayRef.current === null && engine.phase !== 'won' && engine.phase !== 'lost'
      if (running) {
        if (engine.phase === 'play') hands.current.clock += dt
        if (hitstop > 0) hitstop -= dt
        else {
          const rate = engine.level.duels ? warningSpeed(engine.enemies, speedRef.current) : speedRef.current
          acc += dt * rate
          let steps = 0
          while (acc >= STEP && steps < 14) {
            walk()
            if (autoRef.current !== 'off') { bot.mode = autoRef.current; bot.think(STEP) }
            engine.step()
            acc -= STEP
            steps++
            // Never spend an accelerated frame's remaining ticks on a windup the player hasn't seen.
            if (rate > 1 && engine.level.duels && warningSpeed(engine.enemies, rate) < rate) { acc = 0; break }
          }
          if (steps >= 14) acc = 0
        }
      } else if (engine.phase === 'won' || engine.phase === 'lost') {
        // Let the last effects and fireworks play out.
        acc = 0
      }
      const events = engine.drainEvents()
      if (events.length) {
        view.handle(events)
        let risen = 0, sunk = 0, refund = 0, quaked = false, solved = false
        // Many at once hit the ground together.
        if (events.reduce((n, ev) => n + (ev.t === 'kill' ? 1 : 0), 0) >= 4) playGameSound('thud')
        for (const ev of events) {
          // Persist the actual arrival immediately, even if the player exits before the next wave.
          if (ev.t === 'boss' || (ev.t === 'cameo' && ev.action === 'arrive')) settle(engine)
          if (ev.t === 'wave') adventure?.onWave(ev.boss)
          // The standalone game blows its own horn for a boss.
          if (!(adventure && ev.t === 'wave' && ev.boss)) playGameSound(soundFor(ev, engine.wonder))
          if (ev.t === 'wave') {
            if (standalone) storeBattle()
            if (endless) endlessRecord(ev.index + 1)
            const boss = ev.boss
            const wave = engine.upcoming(ev.index)
            const label = boss ? L(wave?.encounter?.name ?? (wave?.elite ? T.eliteWave : boss === 3 ? T.bossFinal : boss === 2 ? T.bossBig : T.bossMini)) : ''
            const horde = wave?.horde ? (zh ? '军团来袭' : 'Horde') + ' ×' + wave.groups.reduce((n, g) => n + g.count, 0) : ''
            const sub = [label, horde, ev.bonus ? L(T.early) + ' +' + ev.bonus : ''].filter(Boolean).join(' · ')
            setBanner({ id: now + ev.index, text: L(T.waveStart(ev.index + 1)), tone: boss ? 'boss' : 'wave', sub })
            // Each company introduces itself once, the first time it marches.
            const stranger = wave?.armies?.find(kind => !seen.has(kind))
            for (const kind of wave?.armies ?? []) seen.add(kind)
            if (stranger) setNews({ id: now + ev.index, wave: ev.index, rival: stranger, share: 0, gold: 0 })
          } else if (ev.t === 'scout') {
            if (ev.rival) seen.add(ev.rival)
            setNews({ id: now + ev.wave + 500, wave: ev.wave, rival: ev.rival, tower: ev.tower, count: ev.count, share: ev.share, gold: ev.gold })
          } else if (ev.t === 'tactic' && ev.stage === 'interrupt' && now - lastInterrupt > 4000) {
            lastInterrupt = now
            setToast({ id: now + 15, text: (zh ? '成功打断 · ' : 'Interrupted · ') + L(tacticName(ev.kind)) })
          } else if (ev.t === 'spoil' && now - lastInterrupt > 4000) {
            lastInterrupt = now
            setToast({ id: now + 15, text: (zh ? '成功打断 · ' : 'Interrupted · ') + L(ABILITY_TEXT[ev.kind]!).replace(/[！!]$/, '') })
          } else if (ev.t === 'weary') {
            if (!seen.has('weary')) { seen.add('weary'); setToast({ id: now + 16, text: zh ? L(ENEMIES[ev.kind].name) + '喘不过气了：拖得越久，他挨打越疼' : L(ENEMIES[ev.kind].name) + ' is out of breath: the longer it lasts, the harder your blows land' }) }
          } else if (ev.t === 'rout') {
            setBanner({ id: now + 9000, tone: 'event', text: L(T.rout), sub: L(T.routSub) })
          } else if (ev.t === 'duel') {
            lastUi = -Infinity
            const profile = bossProfile(ev.kind)
            if (!profile) continue
            const name = L(ENEMIES[ev.kind].name)
            if (ev.stage === 'transform') {
              setBanner({ id: now + ev.by, tone: 'boss', text: L(profile.form), sub: name + ' · Ⅱ · ' + L(profile.second.name) })
            } else if (ev.stage === 'interrupt') {
              lastInterrupt = now
              setToast({ id: now + ev.by, text: (zh ? '打断成功 · ' : 'Interrupted · ') + name })
            }
          } else if (ev.t === 'boss') {
            const profile = engine.level.duels && bossProfile(ev.kind)
            const name = L(ENEMIES[ev.kind].name)
            const team = engine.level.bossTeams && engine.upcoming(engine.wave - 1)?.encounter
            if (team) {
              // Keep one stable introduction while the companions march in.
              if (ev.kind === team.members[0].kind) setBanner({ id: now + 1000, tone:'boss',
                text: L(team.name) + ' · ' + name, sub: L(team.counter) })
            } else setBanner({ id: now + 1000, text: profile ? name : L(T.bossArrives), tone: 'boss',
              sub: profile ? 'Ⅰ · ' + L(profile.first.name) + ' · ' + L(profile.first.counter) : name })
          } else if (ev.t === 'heroLevel') {
            setToast({ id: now, text: (zh ? '英雄升到 ' : 'Hero reached level ') + ev.level + (zh ? ' 级，获得技能点' : ' · skill point earned') })
          } else if (ev.t === 'grant') setToast({ id: now, text: L(T.cheat) })
          else if (ev.t === 'rumble') setToast({ id: now + 1, text: L(ev.kind === 'cave' ? T.rumbleCave : T.rumbleQuake) })
          else if (ev.t === 'cave') setBanner({ id: now + 2000, text: L(T.caveOpen), tone: 'event', sub: L(T.caveSub) })
          else if (ev.t === 'quake') { quaked = true; setBanner({ id: now + 3000, text: L(T.quake), tone: 'event', sub: L(ev.detour >= 0 ? T.detourSub : T.quakeSub) }) }
          else if (ev.t === 'pad') {
            // A tower that comes with a crew is no work of the sappers: say who has taken up their post.
            const crew = ev.action === 'rise' && engine.wonder?.spots.some(s => s.manned && s.pad === ev.pad) ? engine.towers[ev.pad] : null
            if (crew) {
              const mastery = crew.spec && towerSpecs(TOWERS[crew.kind], engine.classicTowers).find(s => s.id === crew.spec)
              setBanner({ id: now + 7000, tone: 'event', text: L(engine.wonder!.def.name), sub: zh
                ? `${crew.level} 级${L(TOWERS[crew.kind].name)}${mastery ? `，${L(mastery.name)}专精` : ''}，已经上岗`
                : `Level ${crew.level} ${L(TOWERS[crew.kind].name)}${mastery ? `, ${L(mastery.name)}` : ''}, now on duty` })
            } else if (ev.action === 'rise') risen++
            else if (ev.action === 'collapse') { sunk++; refund += ev.refund }
            else setToast({ id: now + 10, text: L(T.padRepaired) })
          } else if (ev.t === 'padWarn') setToast({ id: now + 9, text: L(ev.action === 'rise' ? T.padWarnRise : T.padWarnCollapse) })
          else if (ev.t === 'harvestCap') setToast({ id: now + 8, text: L(T.harvestCap(ev.cap)) })
          else if (ev.t === 'dropship' && !ev.boss) setBanner({ id: now + 5000, text: L(T.airdrop), tone: 'event', sub: L(T.airdropSub(ev.count)) })
          else if (ev.t === 'dropship' && !seen.has('bossDrop')) { seen.add('bossDrop'); setToast({ id: now + 13, text: L(T.bossDrop) }) }
          else if ((ev.t === 'dismount' || ev.t === 'fuse') && !seen.has(ev.t)) {
            seen.add(ev.t)
            setToast({ id: now + 11, text: L(ev.t === 'dismount' ? T.dismount : T.fuse) })
          }
          else if (ev.t === 'cameo' && ev.action === 'arrive') setBanner({ id: now + 4000, text: L(T.cameo), tone: 'boss', sub: L(ENEMIES[ev.kind].name) })
          else if (ev.t === 'cameo') setToast({ id: now + 5, text: L(T.cameoLeave) })
          else if (ev.t === 'jam') setToast({ id: now + 6, text: L(ev.mode === 'rubble' ? T.jamRubble : ev.mode === 'seal' ? T.jamSeal : T.jamIce) })
          else if (ev.t === 'unlock') setToast({ id: now + 7, text: L(T.dragonUnlocked) })
          else if (ev.t === 'wonder') {
            if (ev.on === 'solved') solved = true
            else if (ev.on === 'news') {
              const works = engine.wonder!, text = L(ev.text)
              // What a solved riddle has opened up is worth a banner: it changes what the player can do from now on.
              const act = solved && ev.tone === 'good' && works.spots[ev.spot].acts.find(a => a.when === 'solved')
              if (solved && ev.tone === 'good') setBanner({ id: now + 8000, text, tone: 'event', sub: act ? L(act.name) + ' · ' + L(priced(act.note, n => works.worth(n))) : L(works.def.name) })
              else setToast({ id: now + 20, text, tone: ev.tone, ms: Math.min(5200, 1300 + text.length * (zh ? 105 : 42)) })
              // Work called off on the way leaves the panel with nothing to stop.
              lastUi = -Infinity
            }
          }
          else if (ev.t === 'kill' && ev.boss >= 2) hitstop = .14
          else if (ev.t === 'victory' && !ended) {
            ended = true
            if (standalone) clearSlot(mode)
            persist()
            setGained({ xp: Math.round(engine.hero.xp - engine.hero.startXp), level: engine.hero.level, from: heroLevelFor(engine.hero.startXp) })
            const stars = ev.stars
            if (quest) saveQuestStars(quest.id, stars)
            if (level) {
              const before = readCleared()
              saveClear(level, def.difficulty, stars)
              const after = readCleared()
              if (standalone) setNewQuests(QUESTS.filter(q => !questUnlocked(q, before) && questUnlocked(q, after)))
            }
            const record = readStars()
            setBest(record)
            setCleared(readCleared())
            setMedals(readMedals())
            settle(engine, true)
            setResult({ stars, best: quest ? readQuestStars()[quest.id] : level ? record[level] ?? stars : stars })
            resultTimer = window.setTimeout(() => setOverlay('won'), 1300)
            if (level) completed.current?.()
          } else if (ev.t === 'defeat' && !ended) {
            ended = true
            if (standalone) clearSlot(mode)
            persist()
            settle(engine)
            setGained({ xp: Math.round(engine.hero.xp - engine.hero.startXp), level: engine.hero.level, from: heroLevelFor(engine.hero.startXp) })
            setResult({ stars: 0, best: 0 })
            resultTimer = window.setTimeout(() => setOverlay('lost'), 900)
          }
        }
        if (risen || sunk) {
          // A quake already has its banner; the pad news then goes in a toast.
          const text = L(sunk ? T.padCollapse : T.padRise)
          const sub = [risen ? L(T.padRiseSub(risen)) : '', sunk ? L(refund ? T.padRefund(refund) : T.padCollapseSub) : ''].filter(Boolean).join(' · ')
          if (quaked) setToast({ id: now + 12, text: (sunk ? text + ' ' : '') + sub })
          else setBanner({ id: now + 7000, text, tone: 'event', sub })
        }
      }
      if (engine.record?.dirty && now - lastCommit >= 650) { settle(engine); lastCommit = now }
      // Selection helpers follow the live engine state.
      const s = selRef.current, a = aimRef.current
      const selection: Selection = {}
      if (s.kind === 'wonder') selection.wonder = { spot: s.spot, act: s.act }
      if (s.kind === 'pad') {
        selection.pad = s.pad
        // Balloons, bomb rats and horse archers go wherever the enemy is, so their towers get no range ring.
        if (s.choice && !ROAMING.has(TOWERS[s.choice].style)) {
          const p = engine.level.map.pads[s.pad]
          selection.range = { x: p.x, z: p.z, r: TOWERS[s.choice].levels[0].range, color: TOWERS[s.choice].color }
        }
      } else if (s.kind === 'castle') {
        const { x, z } = engine.level.map.castle
        const range = CASTLE_TIERS[engine.castleLevel - 1].range
        // Before the first purchase, preview where the gate's crossbow will reach.
        selection.range = { x, z, r: range || CASTLE_TIERS[1].range, color: range ? '#ffd166' : '#93c8ff' }
      } else if (s.kind === 'tower') {
        const t = engine.towerById(s.id)
        if (t) {
          selection.pad = t.pad
          if (!t.stats.balloons && !t.stats.runners) selection.range = { x: t.x, z: t.z, r: t.stats.range, color: TOWERS[t.kind].color }
          if (t.stats.soldiers) selection.rally = { x: t.rallyX, z: t.rallyZ }
        }
      }
      if (a && hover.current) {
        const g = hover.current
        if (a.kind === 'skill') {
          const skill = HERO_SKILLS[a.id], fx = skill.effect
          const seen = skill.own && fx.kind !== 'turret' ? engine.heroArts?.foresee(fx as SignatureEffect, engine.hero.ranks[a.id] ?? 1, g.x, g.z) : undefined
          const road = fx.kind === 'summon'
          const ok = !road || !!engine.roadPoint(g.x, g.z)
          const r = fx.kind === 'strike' || fx.kind === 'zone' || fx.kind === 'mark' || fx.kind === 'overclock' ? fx.r : fx.kind === 'turret' ? .8 : fx.kind === 'line' ? fx.width : 1.4
          const { x, z } = engine.hero.unit
          selection.cursor = seen ? { ...seen, own: true } : { x: g.x, z: g.z, r, ok, own: skill.own, line: fx.kind === 'line' ? { x, z, len: fx.len } : undefined }
        } else if (a.kind === 'barrier') {
          selection.cursor = { x: g.x, z: g.z, r: 1.2, ok: !engine.barrierProblem(a.barrier, g.x, g.z) }
        } else {
          const t = engine.towerById(a.tower)
          selection.cursor = { x: g.x, z: g.z, r: .9, ok: !!t && engine.rallyValid(t, g.x, g.z) }
        }
      }
      view.setSelection(selection)
      view.frame(running || ended ? dt : 0)
      if (now - lastUi > 110) {
        lastUi = now
        setUi(snap(engine))
        // Deer and fireflies move on, and so does the open panel. Whoever wants to see another place meanwhile still can.
        const place = engine.wonder ? venue(engine.wonder) : -1
        if (place !== calls) {
          calls = place
          if (place >= 0 && s.kind === 'wonder' && !engine.wonder!.spots[s.spot].lit) setSel({ kind: 'wonder', spot: place })
        }
        // The first good moment of a battle is pointed out once, unless the player has found the wonder already.
        if (running && engine.wonder && !seen.has('wonder')) {
          if (engine.wonder.spots.some(w => w.used.some(Boolean)) || s.kind === 'wonder') seen.add('wonder')
          else if (engine.wave > 0 && foremost(engine.wonder)?.at.state === 'ripe') {
            seen.add('wonder')
            const name = L(engine.wonder.def.name)
            setToast({ id: now + 21, tone: 'good', ms: 4200, text: (zh ? `「${name}」正是时候，点路边的标记` : `${name}: now is the moment. Tap its sign`) + (coarse() ? '' : zh ? '或按 M' : ' or press M') })
          }
        }
      }
    }
    raf = requestAnimationFrame(frame)
    const blur = () => { keys.current.clear(); if (overlayRef.current === null && engine.phase !== 'won' && engine.phase !== 'lost') setOverlay('pause') }
    const hidden = () => { if (document.hidden) blur() }
    window.addEventListener('blur', blur)
    const leaving = () => { if (standalone) storeBattle(); else if (!miniGameWasCleared(realmNow())) engine.record?.commit() }
    window.addEventListener('pagehide', leaving)
    document.addEventListener('visibilitychange', hidden)
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      view.zoom(Math.exp(event.deltaY * (event.deltaMode === 1 ? .05 : .0016)))
    }
    canvas.addEventListener('wheel', wheel, { passive: false })
    return () => {
      if (standalone || !miniGameWasCleared(realmNow())) {
        if (!ended && (engine.wave > 0 || engine.hero.xp > engine.hero.startXp)) persist()
        engine.record?.commit()
      }
      cancelAnimationFrame(raf)
      clearTimeout(resultTimer)
      window.removeEventListener('pagehide', leaving)
      observer.disconnect()
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', hidden)
      canvas.removeEventListener('wheel', wheel)
      view.dispose()
      engineRef.current = null
      viewRef.current = null
      botRef.current = null
    }
  }, [def, session, level, setAim, setOverlay, setSel, heroId, tech, standalone, storeBattle, settle, adventure?.resume, adventure?.onWave, endless, quest, mode])

  // -------------------------------------------------------------- commands
  const engine = engineRef.current
  const restart = () => {
    if (standalone) clearSlot(mode)
    setOverlay('start'); setSession(n => n + 1); setWallMenu(false); setConfirm(null); setGained(null); setPanel(null)
    setSaveError(false)
  }
  const cycleAuto = () => {
    const next = AUTO_CYCLE[(AUTO_CYCLE.indexOf(autoRef.current) + 1) % AUTO_CYCLE.length]
    autoRef.current = next
    setAutoState(next)
    if (botRef.current && next !== 'off') botRef.current.mode = next
    say(T.autoModes[next])
  }
  const totalStars = campaignStars(best, cleared)
  const starsLeft = totalStars - techSpent(tech)
  const buyTech = (id: TechId) => {
    const cost = techNextCost(tech, id)
    if (cost === null || cost > starsLeft) { playGameSound('blocked'); return }
    setTech({ ...tech, [id]: techRank(tech, id) + 1 })
    playGameSound('upgrade')
  }
  const resetHeroRanks = (id: HeroId) => {
    const all = readHeroes()
    const save = heroProgress(all, id)
    all[id] = { xp: save.xp, ranks: {} }
    writeHeroes(all)
    setHeroSaves(all)
    setSession(n => n + 1)
    say(T.heroResetDone)
  }
  /** Switches a tower off for this level, or back on. At least MIN_TOWERS stay; the choice is kept for next time. */
  const toggleTower = (kind: TowerKind) => {
    const on = kept.includes(kind)
    if (on && kept.length <= Math.min(MIN_TOWERS, def.towers.length)) { playGameSound('blocked'); say(T.towerPickMin(MIN_TOWERS)); return }
    const off = on ? [...towersOff, kind] : towersOff.filter(k => k !== kind)
    const all = { ...readTowersOff(), [offKey]: off }
    if (!off.length) delete all[offKey]
    try { localStorage.setItem(mine(towersOffKey), JSON.stringify(all)) } catch { /* The choice still holds this visit. */ }
    setTowersOffAll(all)
    playGameSound('pick')
    const e = engineRef.current
    if (e?.setTowersOff(off)) { botRef.current?.replan(); refresh() }
  }
  const begin = () => {
    if (!engineRef.current) return
    setOverlay(null)
    if (standalone) storeBattle()
    canvasRef.current?.focus({ preventScroll: true })
  }
  const togglePause = () => {
    const e = engineRef.current
    if (!e || e.phase === 'won' || e.phase === 'lost') return
    if (overlayRef.current === 'pause') setOverlay(null)
    else if (overlayRef.current === null) setOverlay('pause')
  }
  const callWave = () => {
    const e = engineRef.current
    if (!e || overlayRef.current) return
    if (e.callWave()) refresh()
  }
  const cycleSpeed = () => {
    const next = speedRef.current >= 3 ? 1 : speedRef.current + 1
    speedRef.current = next
    setSpeedState(next)
  }
  const toggleFollow = () => {
    const v = viewRef.current
    if (!v) return
    v.follow = !v.follow
    setFollowState(v.follow)
  }
  const zoom = (factor: number) => viewRef.current?.zoom(factor)
  const closeMenus = () => { setSel({ kind: 'none' }); setWallMenu(false); setConfirm(null) }
  const openCastle = (focus: boolean) => {
    const e = engineRef.current, v = viewRef.current
    if (!e || !v || overlayRef.current || guideRef.current) return
    setAim(null)
    setWallMenu(false)
    setConfirm(null)
    if (focus && selRef.current.kind === 'castle') { setSel({ kind: 'none' }); return }
    v.follow = false
    setFollowState(false)
    if (focus) v.focus(e.level.map.castle.x, e.level.map.castle.z)
    setSel({ kind: 'castle' })
    playGameSound('action')
  }
  /** Opens the panel of the map's wonder. Without a place it goes to the one that most deserves a look, and on from there. */
  const openWonder = (spot?: number, step = 1) => {
    const e = engineRef.current, v = viewRef.current, works = e?.wonder
    if (!e || !v || !works || overlayRef.current || guideRef.current) return
    const now = selRef.current, many = works.spots.length
    // The key leads from place to place. Where there is only one, it closes the panel again.
    if (spot === undefined && many === 1 && now.kind === 'wonder') { setSel({ kind: 'none' }); return }
    const next = spot ?? (now.kind === 'wonder' ? (now.spot + step + many) % many : foremost(works)?.spot.i ?? 0)
    setAim(null)
    setWallMenu(false)
    setConfirm(null)
    // A sign that was tapped is in sight already.
    if (spot === undefined || now.kind === 'wonder') {
      v.follow = false
      setFollowState(false)
      v.focus(works.spots[next].x, works.spots[next].z)
    }
    setSel({ kind: 'wonder', spot: next })
    playGameSound('action')
  }
  const useWonder = (act: number) => {
    const e = engineRef.current, s = selRef.current
    if (!e?.wonder || s.kind !== 'wonder' || overlayRef.current || guideRef.current) return
    const why = e.useWonder(s.spot, act)
    if (why) { say(why); playGameSound('blocked') }
    else if (e.wonder.job) { const { stand } = e.wonder.spots[s.spot]; viewRef.current?.markMove(stand.x, stand.z) }
    refresh()
  }
  /** Calling the hero off gives the price back. */
  const stopWonder = () => {
    const e = engineRef.current
    if (e?.wonder?.job && e.moveHero(e.hero.unit.x, e.hero.unit.z)) refresh()
  }
  const upgradeCastle = () => {
    const e = engineRef.current
    if (!e || overlayRef.current || guideRef.current || !CASTLE_TIERS[e.castleLevel]) return
    if (!e.upgradeCastle()) { say(T.noGold); playGameSound('blocked'); return }
    refresh()
  }
  // Eleven quick taps on the lives counter grant a mountain of gold.
  const heartTaps = useRef({ count: 0, at: 0 })
  const tapHeart = () => {
    const e = engineRef.current
    if (!e) return
    const now = performance.now()
    const taps = heartTaps.current
    taps.count = now - taps.at < 2000 ? taps.count + 1 : 1
    taps.at = now
    if (taps.count < 11) return
    taps.count = 0
    if (e.grant()) refresh()
  }
  const harvestNear = () => {
    const e = engineRef.current
    if (!e || overlayRef.current) return
    const u = e.hero.unit
    const node = e.nearestNode(u.x, u.z, 9)
    if (node && e.harvestNode(node.id)) { viewRef.current?.markMove(node.x, node.z); refresh(); return }
    say(T.noNode)
  }
  const strikeJam = (pad: number) => {
    const e = engineRef.current
    if (e?.tapPad(pad)) refresh()
  }
  const repairPad = (pad: number) => {
    const e = engineRef.current
    if (!e) return
    if (e.gold < e.level.repairCost) { say(T.noGold); playGameSound('blocked'); return }
    if (e.repairPad(pad)) { setSel({ kind: 'pad', pad }); refresh() }
  }
  const paySeal = (pad: number) => {
    const e = engineRef.current
    if (!e) return
    const jam = e.jamOf(pad)
    if (!jam || jam.mode !== 'seal') return
    if (e.gold < jam.cost) { say(T.noGold); playGameSound('blocked'); return }
    if (e.clearSeal(pad)) refresh()
  }

  const castSkill = (id: HeroSkillId) => {
    const e = engineRef.current
    if (!e || overlayRef.current) return
    const def = HERO_SKILLS[id]
    if ((e.hero.ranks[id] ?? 0) <= 0) { say(T.heroLocked(def.unlock)); return }
    if (id === 'dragon' && e.hero.dragonT <= 0 && (e.hero.cds.dragon ?? 0) <= 0 && e.gold < dragonCost(e.hero.ranks.dragon ?? 1)) {
      say(T.dragonGold(dragonCost(e.hero.ranks.dragon ?? 1)))
      playGameSound('blocked')
      return
    }
    if (!e.skillReady(id)) {
      const why = whyNot(e, id)
      if (why) { say(why); playGameSound('blocked') }
      return
    }
    if (def.targeted) {
      if (aimRef.current?.kind === 'skill' && aimRef.current.id === id) { setAim(null); return }
      setAim({ kind: 'skill', id })
      setWallMenu(false)
      return
    }
    if (e.castSkill(id)) refresh()
  }
  const learn = (id: HeroSkillId) => {
    const e = engineRef.current
    if (e?.upgradeHeroSkill(id)) { playGameSound('upgrade'); refresh() }
  }
  const pickBarrier = (kind: BarrierKind) => {
    const e = engineRef.current
    if (!e) return
    const def = BARRIERS[kind]
    if (e.hero.level < def.unlock) { say(T.heroLocked(def.unlock)); return }
    if (e.barrierCount() >= MAX_BARRIERS) { say(T.barrierProblem.limit); return }
    if (def.limit && e.barriers.filter(b => b.kind === kind && !b.wonder).length >= def.limit) { say(T.barrierProblem.unique); return }
    if (e.gold < e.barrierCost(kind)) { say(T.noGold); return }
    setWallMenu(false)
    setSel({ kind: 'none' })
    setAim({ kind: 'barrier', barrier: kind })
  }
  const build = (pad: number, kind: TowerKind) => {
    const e = engineRef.current
    if (!e) return
    const s = selRef.current
    if (s.kind !== 'pad' || s.choice !== kind) { setSel({ kind: 'pad', pad, choice: kind }); return }
    if (e.gold < e.buildCost(kind)) { say(T.noGold); playGameSound('blocked'); return }
    if (e.build(pad, kind)) {
      const t = e.towers[pad]
      setSel(t ? { kind: 'tower', id: t.id } : { kind: 'none' })
      refresh()
    }
  }
  const upgrade = (t: Tower) => {
    const e = engineRef.current
    if (!e) return
    const cost = e.upgradeCost(t)
    if (cost !== null && e.gold < cost) { say(T.noGold); playGameSound('blocked'); return }
    if (e.upgrade(t.id)) refresh()
  }
  const chooseSpec = (t: Tower, specId: string) => {
    const e = engineRef.current
    if (!e) return
    const spec = TOWERS[t.kind].specs.find(s => s.id === specId)
    if (!spec) return
    if (confirm !== 'spec:' + specId) { setConfirm('spec:' + specId); return }
    if (e.gold < (e.specCost(t.kind, specId) ?? spec.cost)) { say(T.noGold); playGameSound('blocked'); return }
    if (e.chooseSpec(t.id, specId)) { setConfirm(null); refresh() }
  }
  const trainSkill = (t: Tower, skillId: string) => {
    const e = engineRef.current
    if (!e) return
    const cost = e.skillCost(t, skillId)
    if (cost !== null && e.gold < cost) { say(T.noGold); playGameSound('blocked'); return }
    if (e.upgradeSkill(t.id, skillId)) refresh()
  }
  /** Two taps, like every purchase: the first shows what the tower would become, the second does it. */
  const refitTo = (t: Tower, kind: TowerKind) => {
    const e = engineRef.current, s = selRef.current, plan = e?.refitPlan(t, kind)
    if (!e || !plan) return
    if (s.kind !== 'tower' || s.pick !== kind) { setSel({ kind: 'tower', id: t.id, refit: true, pick: kind }); playGameSound('action'); return }
    if (e.gold < plan.short) { say(T.noGold); playGameSound('blocked'); return }
    if (!e.refit(t.id, kind)) return
    const fresh = e.towers[t.pad]
    setSel(fresh ? { kind: 'tower', id: fresh.id } : { kind: 'none' })
    refresh()
  }
  /** Opens the refit grid of the chosen tower, or goes on to the next one that is of little use against this host. */
  const tour = () => {
    const e = engineRef.current, v = viewRef.current, s = selRef.current
    if (!e || !v || overlayRef.current || guideRef.current) return
    const here = s.kind === 'tower' ? e.towerById(s.id) : null, weak = e.misfits()
    const mine = here && !here.neutral && !(s.kind === 'tower' && s.refit) && (!weak.length || weak.includes(here))
    const next = mine ? here : weak[(here ? weak.indexOf(here) + 1 : 0) % Math.max(1, weak.length)]
    if (!next) { say(e.level.acts ? T.allFit : T.refitHint); playGameSound('blocked'); return }
    setAim(null)
    setWallMenu(false)
    setConfirm(null)
    if (next !== here) { v.follow = false; setFollowState(false); v.focus(next.x, next.z) }
    setSel({ kind: 'tower', id: next.id, refit: true })
    playGameSound('action')
  }
  const giveOrder = (kind?: TowerKind) => {
    const e = engineRef.current
    if (!e?.drums || overlayRef.current || guideRef.current) return
    const pick = kind ?? bestOrder(e)
    if (pick && e.warOrder(pick)) { refresh(); return }
    say(!pick || !e.drums.get(pick) ? T.orderNobody : T.orderWait)
    playGameSound('blocked')
  }
  const sell = (t: Tower) => {
    const e = engineRef.current
    if (!e) return
    if (confirm !== 'sell') { setConfirm('sell'); return }
    if (e.sell(t.id)) { setConfirm(null); setSel({ kind: 'pad', pad: t.pad }); refresh() }
  }

  // ----------------------------------------------------------------- input
  const pointers = useRef(new Map<number, { x: number; y: number; sx: number; sy: number; button: number }>())
  const gesture = useRef<{ moved: boolean; pinch: number; startDistance: number; panned: boolean }>({ moved: false, pinch: 0, startDistance: 0, panned: false })
  const local = (event: { clientX: number; clientY: number }) => {
    const canvas = canvasRef.current!
    const rect = gameRect(canvas)
    const p = gamePoint(canvas, event.clientX, event.clientY)
    return { x: p.x - rect.left, y: p.y - rect.top }
  }
  const tap = (x: number, y: number, button: number) => {
    const e = engineRef.current, v = viewRef.current
    if (!e || !v || overlayRef.current) return
    const p = v.pick(x, y)
    const a = aimRef.current
    const node = !a && button === 0 && p.pad < 0 && p.enemy < 0 && p.wonder < 0 && !p.castle ? e.nodes[p.node] : undefined
    e.record?.tap(node?.id ?? -1, node?.kind, orchard, performance.now())
    if (node?.id === orchard) v.wakeTree()
    if (button === 2) {
      if (a) { setAim(null); return }
      if (p.ground && e.moveHero(p.ground.x, p.ground.z)) { hands.current.tap(); v.markMove(p.ground.x, p.ground.z); setConfirm(null) }
      return
    }
    if (a) {
      const g = p.ground
      if (!g) return
      if (a.kind === 'skill') {
        if (e.castSkill(a.id, g.x, g.z)) { setAim(null); refresh() }
        else { say(whyNot(e, a.id) ?? whyNotThere(a.id)); playGameSound('blocked') }
      } else if (a.kind === 'barrier') {
        const problem = e.orderBarrier(a.barrier, g.x, g.z)
        if (problem) { say(T.barrierProblem[problem]); playGameSound('blocked'); return }
        v.markMove(g.x, g.z)
        setAim(null)
        refresh()
      } else {
        if (!e.setRally(a.tower, g.x, g.z)) { say(T.rallyBad); playGameSound('blocked'); return }
        v.markMove(g.x, g.z)
        playGameSound('guard')
        setAim(null)
      }
      return
    }
    setConfirm(null)
    setWallMenu(false)
    if (p.wonder >= 0) { openWonder(p.wonder); return }
    if (p.pad >= 0) {
      // Rubble and ice break under repeated taps; a sealed pad opens its panel so the player can pay.
      const jam = e.jamOf(p.pad)
      if (jam && jam.mode !== 'seal') { strikeJam(p.pad); return }
      const t = e.towers[p.pad]
      setSel(t ? { kind: 'tower', id: t.id } : { kind: 'pad', pad: p.pad })
      playGameSound('action')
      return
    }
    if (p.enemy >= 0) { e.record?.inspect(p.enemy); setSel({ kind: 'enemy', id: p.enemy }); return }
    if (p.hero) { setSel({ kind: 'hero' }); return }
    if (p.castle) { openCastle(false); return }
    if (selRef.current.kind !== 'none' && selRef.current.kind !== 'hero') { setSel({ kind: 'none' }); return }
    if (p.node >= 0 && e.harvestNode(p.node)) {
      const node = e.nodes[p.node]
      v.markMove(node.x, node.z)
      setSel({ kind: 'none' })
      return
    }
    if (p.ground && e.moveHero(p.ground.x, p.ground.z)) {
      hands.current.tap()
      v.markMove(p.ground.x, p.ground.z)
      setSel({ kind: 'none' })
    }
  }
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = local(event)
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.focus({ preventScroll: true })
    pointers.current.set(event.pointerId, { x: p.x, y: p.y, sx: p.x, sy: p.y, button: event.button })
    const g = gesture.current
    if (pointers.current.size === 1) { g.moved = false; g.panned = false; g.pinch = 0 }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      g.pinch = Math.hypot(a.x - b.x, a.y - b.y)
      g.startDistance = viewRef.current?.distance ?? 26
      g.moved = true
    }
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const p = local(event)
    const v = viewRef.current
    if (event.pointerType === 'mouse' && v) hover.current = v.groundAt(p.x, p.y)
    const entry = pointers.current.get(event.pointerId)
    if (!entry || !v) return
    const g = gesture.current
    if (pointers.current.size >= 2 && g.pinch > 0) {
      entry.x = p.x
      entry.y = p.y
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (d > 10) {
        v.distance = Math.min(v.maxDistance, Math.max(v.minDistance, g.startDistance * g.pinch / d))
      }
      return
    }
    const threshold = event.pointerType === 'mouse' ? 5 : 10
    if (!g.moved && Math.hypot(p.x - entry.sx, p.y - entry.sy) > threshold) g.moved = true
    if (g.moved) {
      v.pan(p.x - entry.x, p.y - entry.y)
      g.panned = true
      if (follow) setFollowState(false)
    }
    if (event.pointerType !== 'mouse' && aimRef.current) hover.current = v.groundAt(p.x, p.y)
    entry.x = p.x
    entry.y = p.y
  }
  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const entry = pointers.current.get(event.pointerId)
    pointers.current.delete(event.pointerId)
    if (!entry) return
    const g = gesture.current
    if (!g.moved && pointers.current.size === 0) {
      const p = local(event)
      if (event.pointerType !== 'mouse') hover.current = viewRef.current?.groundAt(p.x, p.y) ?? null
      tap(p.x, p.y, entry.button)
    }
    if (pointers.current.size < 2) g.pinch = 0
  }
  const onPointerCancel = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) gesture.current.pinch = 0
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (guideRef.current || event.altKey || event.metaKey || event.ctrlKey) return
    const target = event.target as HTMLElement
    if (target.tagName === 'SELECT' || target.tagName === 'INPUT') return
    const key = event.key.toLowerCase()
    const e = engineRef.current
    if (!e) return
    const dir = KEYMAP[key]
    if (key === 'i' && !event.repeat) {
      event.preventDefault()
      showGuide(e.enemies.length ? 'field' : 'next')
      return
    }
    if (dir) {
      if (overlayRef.current) return
      event.preventDefault()
      if (!event.repeat) hands.current.tap()
      keys.current.add(dir)
      return
    }
    if (key === ' ' || key === 'enter') {
      if (target.tagName === 'BUTTON' || target.tagName === 'A') return
      event.preventDefault()
      if (overlayRef.current === 'start') begin()
      else if (overlayRef.current === 'pause') setOverlay(null)
      else if (!event.repeat) callWave()
      return
    }
    if (key === 'escape') {
      if (aimRef.current) { event.preventDefault(); setAim(null); return }
      if (selRef.current.kind !== 'none' || wallMenu) { event.preventDefault(); closeMenus(); return }
      event.preventDefault()
      togglePause()
      return
    }
    if (event.repeat) return
    if (key === 'p') { event.preventDefault(); togglePause() }
    else if (overlayRef.current) return
    else if (key === 'r' && !event.shiftKey) { event.preventDefault(); tour() }
    else if (key === 'q') { event.preventDefault(); giveOrder() }
    else if (/^[0-9]$/.test(key) && selRef.current.kind === 'tower' && selRef.current.refit) {
      // While the refit grid is open the digits pick what the tower becomes.
      event.preventDefault()
      const t = e.towerById(selRef.current.id), kind = t && refitKinds(e, t)[(Number(key) + 9) % 10]
      if (t && kind) refitTo(t, kind)
    }
    else if (e.drums && /^[06-9]$/.test(key)) {
      event.preventDefault()
      const kind = TOWER_ORDER.filter(k => e.drums!.has(k))[(Number(key) + 4) % 10]
      if (kind) giveOrder(kind)
    }
    else if (key >= '1' && key <= String(e.kit.length)) { event.preventDefault(); castSkill(e.kit[Number(key) - 1]) }
    else if (key === 'e') { event.preventDefault(); harvestNear() }
    else if (key === 'f') toggleFollow()
    else if (key === 'h') { const u = e.hero.unit; viewRef.current?.focus(u.x, u.z) }
    else if (key === '+' || key === '=') zoom(.85)
    else if (key === '-' || key === '_') zoom(1 / .85)
    else if (key === 'b') { setWallMenu(m => !m); setSel({ kind: 'none' }); setAim(null) }
    else if (key === 'c') openCastle(true)
    else if (key === 'm') openWonder(undefined, event.shiftKey ? -1 : 1)
    else if (key === 't') {
      // Keyboard players step through the tower pads (Shift+T goes back); the build menu or tower panel opens.
      event.preventDefault()
      const s = selRef.current
      // Pads still hidden or already swallowed are skipped.
      const pads = e.level.map.pads.map((_, i) => i).filter(i => e.padState[i] === 'open' || e.padState[i] === 'ruined')
      if (!pads.length) return
      const current = pads.indexOf(s.kind === 'pad' ? s.pad : s.kind === 'tower' ? e.towerById(s.id)?.pad ?? -1 : -1)
      const next = pads[current < 0 ? (event.shiftKey ? pads.length - 1 : 0) : (current + (event.shiftKey ? pads.length - 1 : 1)) % pads.length]
      const t = e.towers[next]
      setConfirm(null)
      setWallMenu(false)
      setAim(null)
      setSel(t ? { kind: 'tower', id: t.id } : { kind: 'pad', pad: next })
      const v = viewRef.current
      const spot = e.level.map.pads[next]
      if (v) { v.follow = false; v.focus(spot.x, spot.z) }
      setFollowState(false)
    }
    else if (key === 'u' && selRef.current.kind === 'castle') upgradeCastle()
    else if (key === 'u' && selRef.current.kind === 'wonder' && e.wonder) {
      const spot = e.wonder.spots[selRef.current.spot], offers = e.wonder.offers(spot), act = offers.find(a => !e.wonder!.why(spot.i, a)) ?? offers[0]
      if (act !== undefined) useWonder(act)
    }
    else if (key === 'u' && selRef.current.kind === 'tower') { const t = e.towerById(selRef.current.id); if (t && t.level < 4) upgrade(t) }
    else if ((key === 'x' || key === 'delete') && selRef.current.kind === 'tower') { const t = e.towerById(selRef.current.id); if (t) sell(t) }
  }
  useEffect(() => {
    const up = (event: KeyboardEvent) => {
      const dir = KEYMAP[event.key.toLowerCase()]
      if (!dir || !keys.current.has(dir)) return
      keys.current.delete(dir)
      const e = engineRef.current
      if (e && !keys.current.size && !e.hero.unit.dead) e.moveHero(e.hero.unit.x, e.hero.unit.z)
    }
    window.addEventListener('keyup', up)
    return () => window.removeEventListener('keyup', up)
  }, [])

  // ---------------------------------------------------------------- render
  const selTower = sel.kind === 'tower' && engine ? engine.towerById(sel.id) : null
  const selEnemy = sel.kind === 'enemy' && engine ? engine.enemy(sel.id) : null
  useEffect(() => {
    if (sel.kind === 'tower' && engine && !engine.towerById(sel.id)) setSel({ kind: 'none' })
    if (sel.kind === 'enemy' && engine && !engine.enemy(sel.id)) setSel({ kind: 'none' })
  }, [ui, sel, engine, setSel])
  const upcoming = engine && ui && ui.phase !== 'won' && ui.phase !== 'lost' ? engine.upcoming(ui.wave) : null
  const looks = useMemo(() => waveLooks(def.waves), [def])
  // The bars under the next wave: the whole battle, or the next ten waves of an endless one.
  const ahead = useMemo(() => {
    if (!def.endless || !engine) return looks
    const from = ui?.wave ?? 0
    return waveLooks(Array.from({ length: 10 }, (_, i) => engine.upcoming(from + i)).filter(w => w !== null), from)
  }, [def, engine, looks, ui?.wave])
  const aimKind = aim?.kind === 'skill' ? HERO_SKILLS[aim.id].effect.kind : null
  const aimText = aim ? (aim.kind === 'skill'
    ? L(aimKind && ROAD_SKILLS.has(aimKind) ? T.aimRoad(L(HERO_SKILLS[aim.id].name)) : aimKind === 'line' || aimKind === 'charge' ? T.aimLine(L(HERO_SKILLS[aim.id].name)) : T.aimSkill(L(HERO_SKILLS[aim.id].name)))
    : L(aim.kind === 'barrier' ? T.aimBarrier : T.aimRally)) : null
  const heroDef = HEROES[ui?.hero.id ?? heroId]
  const regionName = CHAPTERS[def.region].name
  const questKind = (q: Quest) => q.kind === 'side' ? (zh ? '支线' : 'Side quest') : (zh ? '挑战' : 'Trial')
  const nextLocked = quest ? undefined : TOWER_ORDER.find(k => !def.towers.includes(k))
  const mapEvents = useMemo(() => battleEvents(def), [def])
  const promotions = useMemo(() => (level && def.veterans ? promoted(level, def.waves.flatMap(w => w.groups.map(g => g.kind))) : []), [level, def])
  const newcomers = useMemo(() => (level ? Object.keys(ENEMY_UNLOCK).filter(k => ENEMY_UNLOCK[k] === level && ENEMIES[k].blurb && !isRival(k)) : []), [level])
  const padJam = sel.kind === 'pad' && engine ? engine.jamOf(sel.pad) : null
  const padRuined = sel.kind === 'pad' && !!engine && engine.padState[sel.pad] === 'ruined'
  const clearedRank = level ? cleared[level] : undefined
  const home = adventure && <button type="button" className="ht-home" onClick={() => adventure.exit('home')}>{zh ? '主菜单' : 'Main menu'}</button>
  const awards = earned.length > 0 && <div className="ht-awards">
    <strong><GameIcon name="star" size={16}/>{zh ? '本局解锁' : 'New achievements'} · {earned.length}</strong>
    <span>{earned.map(a => L(a.title)).join(' · ')}</span>
  </div>

  const currentSpeed = Math.min(speed, ui?.boss?.cap ?? speed)
  const speedTitle = L(T.speed) + ' ' + currentSpeed + '×' + (currentSpeed === speed ? ''
    : (zh ? ' · 首领蓄力结束后恢复 ' : ' · After the windup ') + speed + '×')

  return <section className="hero-towers" ref={rootRef} data-testid="hero-towers" data-phase={ui?.phase ?? 'prep'} data-overlay={overlay ?? 'none'}
    data-aiming={aim ? aim.kind : undefined} data-gold={ui?.gold} data-lives={ui?.lives} data-wave={ui?.wave} data-towers={ui?.towers}
    data-hero-level={ui?.hero.level} data-castle-level={ui?.castleLevel} onKeyDown={onKeyDown} onContextMenu={event => event.preventDefault()}
    onClick={event => {
      // Hotkeys listen on this section. A mouse or touch press on a HUD button hands focus straight back to the
      // battlefield; a button pressed from the keyboard keeps focus unless it closes with its own panel.
      if (event.detail > 0 && (event.target as HTMLElement).closest('button')) canvasRef.current?.focus({ preventScroll: true })
      else requestAnimationFrame(() => {
        if (document.activeElement === document.body && rootRef.current?.isConnected) canvasRef.current?.focus({ preventScroll: true })
      })
    }}>
    <canvas ref={canvasRef} className="ht-canvas" tabIndex={0}
      aria-label={zh ? '3D 战场。点塔基建塔，点城堡升级，点地面移动英雄，拖动平移，滚轮或双指缩放。' : '3D battlefield. Tap pads to build, the castle to upgrade, or the ground to move the hero. Drag to pan, wheel or pinch to zoom.'}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
      onLostPointerCapture={onPointerCancel} onPointerLeave={event => { if (event.pointerType === 'mouse') hover.current = null }} />
    <div className="ht-floats" ref={floatRef} aria-hidden="true" />

    {ui && <div className="ht-command"><header className="ht-top">
      <button type="button" className="ht-stat ht-lives" onClick={tapHeart} title={L(T.lives)} aria-label={L(T.lives) + ' ' + ui.lives}>
        <GameIcon name="heart" size={18} />{ui.lives}</button>
      <button type="button" className="ht-stat ht-castle-toggle" onClick={() => openCastle(true)} disabled={!!overlay || !!guide}
        aria-haspopup="dialog" aria-expanded={sel.kind === 'castle' && !overlay} aria-keyshortcuts="c"
        title={L(T.castle) + ' · ' + L(CASTLE_TIERS[ui.castleLevel - 1].name) + ' (C)'}
        aria-label={L(T.castle) + ' · ' + L(T.level) + ' ' + ui.castleLevel}
        data-ready={ui.gold >= CASTLE_TIERS[ui.castleLevel]?.cost || undefined}>
        <GameIcon name="castle" size={20} /><span>{L(T.castle)}</span><b>{ui.castleLevel}</b>
      </button>
      <span className="ht-stat ht-gold" title={L(T.gold)} aria-label={L(T.gold) + ' ' + ui.gold}><GameIcon name="coin" size={18} />{ui.gold}</span>
      <button type="button" className="ht-stat ht-wave" aria-haspopup="dialog" onClick={() => showGuide('field')}
        aria-label={L(T.wave) + ' ' + ui.wave + (zh ? ' · 敌情手册' : ' · Enemy intel')} aria-keyshortcuts="i"
        title={L(T.wave) + (zh ? ' · 敌情手册 (I)' : ' · Enemy intel (I)')}><GameIcon name="skull" size={18} />{Math.min(ui.wave, ui.waves)}<small>/{endless ? '∞' : ui.waves}</small></button>
      {ui.canCall && overlay === null && <button type="button" className="ht-call" onClick={callWave}
        data-timer={(ui.phase === 'play' && ui.nextWaveT > 0) || undefined} aria-label={ui.phase === 'prep' ? L(T.firstWave) : L(T.callWave)}>
        <GameIcon name="wave" size={18} /><span className="ht-call-label">{ui.phase === 'prep' ? L(T.firstWave) : L(T.callWave)}</span>
        <span className="ht-call-short">{zh ? (ui.phase === 'prep' ? '出发' : '召唤') : 'Send'}</span>
        {ui.phase === 'play' && ui.nextWaveT > 0 && <small>{Math.ceil(ui.nextWaveT)}{L(T.seconds)} · +{Math.round(ui.nextWaveT * 1.6)}</small>}
      </button>}
      <span className="ht-spacer" />
      <button type="button" className="ht-icon-button" onClick={() => zoom(1 / .8)} aria-label={L(T.zoomOut)} title={L(T.zoomOut)}><GameIcon name="minus" /></button>
      <button type="button" className="ht-icon-button" onClick={() => zoom(.8)} aria-label={L(T.zoomIn)} title={L(T.zoomIn)}><GameIcon name="plus" /></button>
      <button type="button" className="ht-icon-button" aria-pressed={follow} onClick={toggleFollow} aria-label={L(T.follow)} title={L(T.follow) + ' (F)'}><GameIcon name="follow" /></button>
      <button type="button" className="ht-icon-button ht-auto" onClick={cycleAuto} data-mode={auto} aria-pressed={auto !== 'off'}
        aria-label={L(T.auto) + ' · ' + L(T.autoModes[auto])} title={L(T.autoModes[auto]) + ' · ' + L(T.autoHint[auto])}>
        <GameIcon name="robot" size={16} /><span className="ht-auto-label">{auto === 'off' ? L(T.auto) : L(T.autoModes[auto])}</span></button>
      <button type="button" className="ht-icon-button ht-speed" onClick={cycleSpeed} data-limited={currentSpeed < speed || undefined} aria-label={speedTitle} title={speedTitle}>
        <GameIcon name={currentSpeed > 1 ? 'fast' : 'play'} size={16} />{currentSpeed}×</button>
      <button type="button" className="ht-icon-button" onClick={togglePause} aria-label={L(T.pause)} title={L(T.pause) + ' (P)'} disabled={!!overlay && overlay !== 'pause'}>
        <GameIcon name="pause" /></button>
      <ChallengeSoundControl locale={locale} className="ht-sound" label={zh ? '游戏音效' : 'Game sound'} />
    </header>
    {ui.truce && engine && overlay === null && <TruceCard engine={engine} act={ui.truce.act} secs={ui.nextWaveT} waiting={ui.truce.waiting} left={ui.truce.left} weak={ui.truce.weak} locale={locale}
      onTour={tour} onOpen={() => showGuide('next')} />}
    {ui.boss && <BossHud boss={ui.boss} locale={locale} requested={speed} inspect={() => showGuide({ selected: ui.boss!.id })} />}
    </div>}

    {banner && <div className="ht-banner" key={'banner' + banner.id} data-tone={banner.tone} role="status"><strong>{banner.text}</strong>{banner.sub && <span>{banner.sub}</span>}</div>}
    {toast && <div className="ht-toast" key={'toast' + toast.id} data-tone={toast.tone} role="status">{toast.text}</div>}
    {!overlay && notice.length > 0 && <div className="ht-medal" role="status" key={notice[0].id}>
      <GameIcon name="star" size={28}/><div><small>{zh ? '成就解锁' : 'Achievement unlocked'}</small>
      <strong>{L(notice[0].title)}{notice.length > 1 && ' +' + (notice.length - 1)}</strong></div>
    </div>}
    {!overlay && ui && ui.streak >= 6 && <div className="ht-streak" data-large={ui.streak >= 20 || undefined}>
      <strong key={ui.streak}>{ui.streak}</strong>{zh ? '连斩' : 'KO streak'}
    </div>}
    {aimText && <div className="ht-aim" role="status"><span>{aimText}</span><button type="button" onClick={() => setAim(null)}>{L(T.cancel)}</button></div>}

    {ui && overlay === null && <HeroBar ui={ui} L={L} zh={zh} campaign={campaign} aim={aim} onCast={castSkill} onLearn={learn}
      wonder={engine?.wonder && <WonderButton works={engine.wonder} locale={locale} open={sel.kind === 'wonder'} onClick={() => (sel.kind === 'wonder' ? setSel({ kind: 'none' }) : openWonder())} />}
      onWalls={() => { setWallMenu(m => !m); setSel({ kind: 'none' }); setAim(null) }} wallMenu={wallMenu}
      onFocus={() => {
        const e = engineRef.current
        if (e) viewRef.current?.focus(e.hero.unit.x, e.hero.unit.z)
        setSel(selRef.current.kind === 'hero' ? { kind: 'none' } : { kind: 'hero' })
      }} />}

    {ui?.drums && overlay === null && <OrderBar drums={ui.drums} best={ui.order} apm={hands.current.apm()} locale={locale} onOrder={giveOrder} />}

    {news && overlay === null && <DispatchCard key={news.id} news={news} locale={locale} onOpen={() => { setNews(null); showGuide({ wave: news.wave }) }} />}
    {/* After the hero bar, so its title bar can always be reached; before the panels, which cover it. */}
    {upcoming && ui && overlay === null && <NextWave wave={upcoming} locale={locale} duels={!!def.duels} looks={ahead} onIntel={() => showGuide('next')}
      offered={def.towers} act={def.acts && <ActLine acts={def.acts} wave={upcoming.index} locale={locale} />} />}

    {ui && overlay === null && wallMenu && <div className="ht-panel ht-walls" role="dialog" aria-label={L(T.walls)}>
      <header><strong>{L(T.walls)}</strong><small>{L(T.wallsLeft)} {MAX_BARRIERS - ui.barriers}/{MAX_BARRIERS}</small>
        <button type="button" className="ht-close" onClick={() => setWallMenu(false)} aria-label={L(T.close)}><GameIcon name="minus" /></button></header>
      <div className="ht-wall-list">{BARRIER_ORDER.map(kind => {
        const b = BARRIERS[kind]
        const locked = ui.hero.level < b.unlock
        const cost = engine?.barrierCost(kind) ?? b.cost
        return <button type="button" key={kind} onClick={() => pickBarrier(kind)} data-locked={locked || undefined} disabled={ui.gold < cost && !locked}>
          <GameIcon name={kind} size={24} /><span><strong>{L(b.name)}</strong><small>{locked ? L(T.heroLocked(b.unlock)) : L(b.desc)}</small></span>
          <b className="ht-cost"><GameIcon name="coin" size={14} />{cost}</b></button>
      })}</div>
    </div>}

    {ui && overlay === null && sel.kind === 'pad' && engine && padJam && <div className="ht-panel ht-jam-panel" role="dialog" aria-label={L(T.jammed[padJam.mode])}>
      <header><strong>{L(T.jammed[padJam.mode])}</strong>
        <button type="button" className="ht-close" onClick={() => setSel({ kind: 'none' })} aria-label={L(T.close)}><GameIcon name="minus" /></button></header>
      <JamActions jam={padJam} gold={ui.gold} L={L} onStrike={() => strikeJam(sel.pad)} onPay={() => paySeal(sel.pad)} />
    </div>}

    {ui && overlay === null && sel.kind === 'pad' && engine && padRuined && <div className="ht-panel ht-jam-panel ht-ruined-panel" role="dialog" aria-label={L(T.ruinedTitle)}>
      <header><strong>{L(T.ruinedTitle)}</strong>
        <button type="button" className="ht-close" onClick={() => setSel({ kind: 'none' })} aria-label={L(T.close)}><GameIcon name="minus" /></button></header>
      <div className="ht-jammed" data-mode="ruined"><GameIcon name="repair" size={22} /><span>{L(T.ruinedDesc)}</span>
        <button type="button" className="ht-action" onClick={() => repairPad(sel.pad)} data-poor={ui.gold < engine.level.repairCost || undefined}>
          {L(T.repair)}<b className="ht-cost"><GameIcon name="coin" size={14} />{engine.level.repairCost}</b></button></div>
    </div>}

    {ui && overlay === null && sel.kind === 'pad' && engine && !padJam && engine.padState[sel.pad] === 'open' && <BuildMenu engine={engine} choice={sel.choice} gold={ui.gold} L={L} zh={zh}
      onChoose={kind => build(sel.pad, kind)} onHover={kind => { if (!coarse()) setSel({ kind: 'pad', pad: sel.pad, choice: kind }) }}
      onClose={() => setSel({ kind: 'none' })} nextLocked={nextLocked} />}

    {ui && overlay === null && sel.kind === 'castle' && <CastlePanel level={ui.castleLevel} gold={ui.gold} L={L}
      left={def.map.castle.x >= def.map.width / 2} onUpgrade={upgradeCastle} onClose={closeMenus} />}

    {ui && overlay === null && sel.kind === 'wonder' && engine?.wonder && <WonderPanel engine={engine} spot={sel.spot} locale={locale} onUse={useWonder} onStop={stopWonder}
      onCover={(right, bottom) => { if (viewRef.current) viewRef.current.cover = { right, bottom } }}
      onSpot={openWonder} onHover={act => { const s = selRef.current; if (s.kind === 'wonder') setSel({ kind: 'wonder', spot: s.spot, act: act ?? undefined }) }} onClose={() => setSel({ kind: 'none' })} />}

    {ui && overlay === null && selTower && engine && <TowerPanel engine={engine} tower={selTower} gold={ui.gold} L={L} zh={zh} confirm={confirm}
      refit={sel.kind === 'tower' && sel.refit ? { pick: sel.pick } : undefined} onRefit={kind => refitTo(selTower, kind)}
      onGrid={open => { setConfirm(null); setSel({ kind: 'tower', id: selTower.id, refit: open }) }}
      onUpgrade={() => upgrade(selTower)} onSpec={id => chooseSpec(selTower, id)} onSkill={id => trainSkill(selTower, id)}
      onSell={() => sell(selTower)} onRally={() => setAim({ kind: 'rally', tower: selTower.id })} onClose={() => { setSel({ kind: 'none' }); setConfirm(null) }}
      onStrike={() => strikeJam(selTower.pad)} onPay={() => paySeal(selTower.pad)} />}

    {ui && overlay === null && selEnemy && <div className="ht-panel ht-enemy" role="dialog" aria-label={L(selEnemy.def.name)}>
      <header><strong>{L(selEnemy.def.name)}</strong>
        <button type="button" className="ht-close" onClick={() => setSel({ kind: 'none' })} aria-label={L(T.close)}><GameIcon name="minus" /></button></header>
      <div className="ht-hp"><i style={{ width: selEnemy.hp / selEnemy.maxHp * 100 + '%' }} /><span>{Math.ceil(selEnemy.hp)} / {Math.ceil(selEnemy.maxHp)}</span></div>
      <EnemyStatus enemy={selEnemy} locale={locale} brews={!!def.veterans} />
      <GuideButton locale={locale} onClick={() => showGuide({ selected: selEnemy.id })} />
      <dl className="ht-facts">
        <div><dt>{zh ? '基础护甲' : 'Base armor'}</dt><dd>{Math.round(selEnemy.def.armor * 100)}%</dd></div>
        <div><dt>{zh ? '基础魔抗' : 'Base magic resist'}</dt><dd>{Math.round(selEnemy.def.mr * 100)}%</dd></div>
        <div><dt>{zh ? '基础速度' : 'Base speed'}</dt><dd>{selEnemy.def.speed.toFixed(2)}</dd></div>
        <div><dt>{zh ? '扣除生命' : 'Lives'}</dt><dd>{selEnemy.def.lives}</dd></div>
      </dl>
      <p className="ht-tags">{(selEnemy.def.flying ? ['air', ...selEnemy.def.traits.filter(t => t !== 'air')] : selEnemy.def.traits)
        .filter(t => !selEnemy.duel || !['stomp', 'charge', 'blink', 'disabler'].includes(t)).map(t =>
        <span key={t} className="ht-tag">{L(TRAIT_TEXT[t])}</span>)}</p>
      {selEnemy.def.blurb && <p className="ht-blurb">{L(selEnemy.def.blurb)}</p>}
      {selEnemy.host && <HostBanner host={selEnemy.host} n={def.number} difficulty={def.difficulty} boss={!!selEnemy.def.boss} locale={locale} />}
      {isRival(selEnemy.kind) && <RivalMatch kind={selEnemy.kind} offered={def.towers} locale={locale} />}
    </div>}

    {ui && overlay === null && sel.kind === 'hero' && <div className="ht-panel ht-hero-card" role="dialog" aria-label={L(heroFullName(heroDef.id))}>
      <header><strong>{L(heroFullName(heroDef.id))}</strong>
        <button type="button" className="ht-close" onClick={() => setSel({ kind: 'none' })} aria-label={L(T.close)}><GameIcon name="minus" /></button></header>
      <p className="ht-hero-role">{L(heroDef.role)}</p>
      <dl className="ht-facts">
        <div><dt>{L(T.level)}</dt><dd>{ui.hero.level}</dd></div>
        <div><dt>{zh ? '生命' : 'Health'}</dt><dd>{Math.ceil(ui.hero.hp)} / {Math.ceil(ui.hero.maxHp)}</dd></div>
        <div><dt>{L(T.points)}</dt><dd>{ui.hero.points}</dd></div>
      </dl>
      {def.veterans && <HeroKit id={heroDef.id} ranks={ui.hero.ranks} points={ui.hero.points} level={ui.hero.level} rest={ui.hero.rests} zh={zh} onLearn={learn} />}
      <GrowthStrip id={heroDef.id} level={ui.hero.level} zh={zh}/>
      <p>{L(heroDef.blurb)} {zh ? '拦住地面敌人时最多同时缠住两名，远程攻击可以打到空中单位。点地面移动，或用 WASD 走位。点树木、石头或晶石可以采集金币。4 级起可以花金币变身飞龙。5 级起能修箭楼墙，8 级起能修炮墙，12 级能修小型堡垒。'
        : 'Holds up to two ground foes at once, and the ranged attack reaches flyers. Tap the ground or use WASD to move. Tap trees, rocks or crystals to harvest gold. From level 4 the hero can spend gold to ride a dragon. Archer walls come at level 5, cannon walls at 8 and a field fort at 12.'}</p>
    </div>}

    {overlay && !renderError && <div className="ht-overlay" data-kind={overlay}>
      <div className="ht-card" role="dialog" aria-modal="false" aria-label={overlay === 'won' ? L(T.victory) : overlay === 'lost' ? L(T.defeat) : L(def.title)}>
        {overlay === 'start' && <>
          <div className="ht-brief">
            <div className="ht-brief-head">
              <small className="ht-eyebrow">{quest ? questKind(quest) + ' · ' + L(DIFFICULTIES[difficulty].name) + ' · '
                : level ? (zh ? `第 ${level} 关 · ` : `Level ${level} · `) : endless ? '#' + endless.seed + ' · ' + L(DIFFICULTIES[difficulty].name) + ' · ' : L(T.freePlay) + ' · '}{!(standalone && level) ? L(regionName)
                : (zh ? `第 ${chapterIndex(level) + 1} 章 ` : `Chapter ${chapterIndex(level) + 1}: `) + L(STORY[chapterIndex(level)].title)}</small>
              <h2>{L(def.title)}</h2>
              {standalone && level ? <p className="ht-story">{L(storyFor(level).before)}</p> : def.story && <p className="ht-story">{L(def.story)}</p>}
            </div>
            <div className="ht-brief-column">
              {!endless && !quest && <div className="ht-difficulty" role="radiogroup" aria-label={L(T.difficulty)}>
                <span>{L(T.difficulty)}</span>
                <div>{DIFFICULTY_ORDER.map((d, i) => <button type="button" key={d} role="radio" aria-checked={difficulty === d} data-level={d}
                  onClick={() => chooseDifficulty(d)}>{L(DIFFICULTIES[d].name)}{level && <StarRow count={Math.max(0, medals[level]?.[i] ?? 0)} tier={d} locale={locale} />}</button>)}</div>
                <small>{L(T.difficultyHint[difficulty])}</small>
              </div>}
              {!level && !endless && !quest && <label className="ht-map-pick">{L(T.map)}
                <select value={freeMap} onChange={event => setFreeMap(Number(event.target.value))}>
                  {Array.from({ length: LEVEL_COUNT }, (_, i) => <option key={i} value={i + 1}>{i + 1}. {L(getLevel(i + 1).title)}</option>)}
                </select></label>}
              <dl className="ht-facts">
                <div><dt>{L(T.wave)}</dt><dd>{endless ? '∞' : def.waves.length}</dd></div>
                <div><dt>{L(T.lives)}</dt><dd>{ui?.lives ?? def.lives}</dd></div>
                <div><dt>{L(T.gold)}</dt><dd>{ui?.gold ?? def.gold}</dd></div>
                {level ? <div><dt>{L(T.stars)}</dt><dd title={clearedRank !== undefined ? L(T.bestDifficulty) : undefined}>
                  <LevelStars medal={medals[level]} locale={locale} />
                  {clearedRank !== undefined && <small className="ht-cleared">{L(DIFFICULTIES[DIFFICULTY_ORDER[clearedRank]].name)}</small>}</dd></div> : null}
              </dl>
              {def.tip && <p className="ht-tip">{L(def.tip)}</p>}
              {def.acts && <ActPlan key={def.number + difficulty} n={def.number} difficulty={def.difficulty} acts={def.acts} offered={def.towers} kept={kept} locale={locale} refund={techRefund(tech)} />}
              <WonderCard map={def.map} locale={locale} />
              <Forecast key={def.waves.length + ':' + difficulty + ':' + (level ?? freeMap)} looks={looks} events={mapEvents} offered={def.towers} kept={kept}
                locale={locale} endless={!!endless} onIntel={wave => showGuide({ wave })} />
            </div>
            <div className="ht-brief-column">
              <TowerPicker offered={def.towers} kept={kept} label={level || quest ? L(T.towersHere) : L(T.allTowers)} L={L} locale={locale} armies={def.armies}
                onToggle={toggleTower} classic={!!def.legacy || def.antiSplash === false} />
              {newcomers.length > 0 && <Newcomers kinds={newcomers} label={L(T.newEnemies)} locale={locale} />}
              {!!def.armies?.length && <RivalRoster level={level} armies={def.armies} offered={def.towers} kept={kept} locale={locale} />}
              {level && <Promotions kinds={promotions} level={level} locale={locale} />}
              <div className="ht-loadout" data-quest={!!quest || undefined}>
                <button type="button" className="ht-loadout-hero" onClick={() => setPanel(panel === 'heroes' ? null : 'heroes')} aria-expanded={panel === 'heroes'}
                  style={{ '--hc': HEROES[heroId].color } as CSSProperties}>
                  <HeroPortrait id={heroId} level={heroLevelFor(heroProgress(heroSaves,heroId).xp)}/>
                  <span><small>{L(T.heroPick)}</small><strong>{L(heroFullName(heroId))}</strong>
                    <em>{L(T.level)} {heroLevelFor(heroProgress(heroSaves, heroId).xp)} · {L(HEROES[heroId].role)}</em></span>
                </button>
                {quest ? <small>{zh ? '工坊加成停用，经验与技能加点仅本场有效。' :
                  'No workshop bonuses. New XP and skill upgrades last one battle.'}</small>
                : <button type="button" className="ht-loadout-tech" onClick={() => setPanel(panel === 'workshop' ? null : 'workshop')} aria-expanded={panel === 'workshop'}>
                  <GameIcon name="star" size={24} /><span><small>{L(T.workshop)}</small><strong>{starsLeft} / {totalStars}</strong></span>
                </button>}
              </div>
              {!quest && refunded(heroId, heroSaves[heroId]) > 0 && <p className="ht-kit-note">{L(T.skillsChanged(refunded(heroId, heroSaves[heroId])))}</p>}
              {panel === 'heroes' && <HeroPicker L={L} zh={zh} campaign={campaign} current={heroId} saves={heroSaves} cleared={cleared}
                onPick={id => { chooseHero(id); setPanel(null) }} onReset={quest ? undefined : resetHeroRanks} />}
              {panel === 'workshop' && <Workshop L={L} tech={tech} left={starsLeft} total={totalStars} onBuy={buyTech} onReset={() => setTech({})} />}
              <p className="ht-help">{coarse() ? L(T.controlsTouch) : L(T.controlsDesk)}</p>
            </div>
          </div>
          <footer className="ht-deploy" data-single={!adventure || undefined}>
            {adventure && <button type="button" onClick={() => adventure.exit(endless ? 'endless' : 'map')}>{endless ?
              (zh ? '无尽设置' : 'Settings') : (zh ? '大地图' : 'World map')}</button>}
            <button type="button" className="ht-primary" onClick={begin} disabled={!ui} autoFocus={!adventure}>{L(T.start)}</button>
            {adventure && <button type="button" onClick={() => adventure.exit('home')}>{zh ? '主菜单' : 'Main menu'}</button>}
          </footer>
        </>}
        {overlay === 'pause' && <><div className="ht-scroll">
          <h2>{L(T.paused)}</h2>
          {awards}
          <GuideButton locale={locale} onClick={() => showGuide('field')} />
          {adventure && <>
            <p className="ht-story">{L(def.title)} · {!ui?.wave ? (zh ? '尚未开战' : 'Before the first wave') : zh ? `第 ${ui.wave} 波` : `Wave ${ui.wave}`}</p>
            <div className="ht-audio-row">{adventure.musicButton}<ChallengeSoundControl locale={locale} className="ht-sound" /></div>
            {saveError && <p role="alert">{zh ? '无法保存，请检查浏览器的本地存储空间或权限。' : 'Could not save. Check browser storage space and permissions.'}</p>}
          </>}
          {!adventure && musicButton && <div className="ht-audio-row">{musicButton}<ChallengeSoundControl locale={locale} className="ht-sound" /></div>}
          <p className="ht-help">{coarse() ? L(T.controlsTouch) : L(T.controlsDesk)}</p>
        </div><footer className="ht-end">
          <button type="button" className="ht-primary" onClick={() => setOverlay(null)} autoFocus>{L(T.resume)}</button>
          {adventure && <button type="button" onClick={() => { if (storeBattle()) adventure.exit('home') }}>
            {zh ? '保存并返回主菜单' : 'Save and quit to menu'}</button>}
          <button type="button" onClick={restart}>{L(T.restart)}</button>
          {adventure && saveError && <button type="button" onClick={() => adventure.exit('home')}>{zh ? '不保存，返回主菜单' : 'Exit without saving'}</button>}
        </footer></>}
        {overlay === 'won' && ui && <><div className="ht-scroll">
          <h2 className="ht-win-title">{L(T.victory)}</h2>
          <StarRow count={result?.stars ?? 0} tier={def.difficulty} locale={locale} pop />
          {level && <p className="ht-record"><span>{L(T.onTheMap)}</span><LevelStars medal={medals[level]} locale={locale} /><small>{medalText(medals[level], locale)}</small></p>}
          <dl className="ht-facts">
            <div><dt>{L(T.lives)}</dt><dd>{ui.lives} / {ui.maxLives}</dd></div>
            <div><dt>{L(T.kills)}</dt><dd>{ui.stats.kills}</dd></div>
            <div><dt>{L(T.heroLevel)}</dt><dd>{ui.hero.level}{gained && gained.level > gained.from ? ` (+${gained.level - gained.from})` : ''}</dd></div>
            <div><dt>{L(T.time)}</dt><dd>{Math.floor(ui.time / 60)}:{String(Math.floor(ui.time % 60)).padStart(2, '0')}</dd></div>
            {def.acts && <div><dt>{L(T.refits)}</dt><dd>{ui.refits}</dd></div>}
            {ui.drums && <div><dt>{L(T.apm)}</dt><dd>{hands.current.average()}<small> · {zh ? '最高' : 'best'} {hands.current.best}</small></dd></div>}
          </dl>
          {recruit && <div className="ht-recruit"><HeroPortrait id={recruit} level={1}/>
            <span><strong>{L(heroFullName(recruit))}</strong>
              <small>{zh?'已加入队伍，可在战前选择出战。':'Recruited. Choose this hero before battle.'}</small>
            </span></div>}
          {!quest && gained && gained.xp > 0 && <p className="ht-gained">{L(heroFullName(heroDef.id))} · {L(T.xpGained(gained.xp))}</p>}
          {awards}
          {adventure && (level || quest) && <>
            <p className="ht-story">{quest ? L(quest.after) : level && L(storyFor(level).after)}</p>
            {quest && result && result.best > result.stars && <p className="ht-gained">{zh ? '历史最佳' : 'Best'} · <StarRow count={result.best} tier={quest.difficulty} locale={locale} /></p>}
            {newQuests.map(q => <p key={q.id} className="ht-gained">
              {zh ? '已解锁' + questKind(q) : questKind(q) + ' unlocked'} · {L(q.title)}</p>)}
          </>}
        </div><footer className="ht-end">
          {adventure && (level || quest) ? <>
            {adventure.next && <button type="button" className="ht-primary" onClick={adventure.next} autoFocus>
              {L(T.nextLevel)}{level ? ' · ' + L(getLevel(level + 1).title) : ''}</button>}
            <button type="button" className={adventure.next ? '' : 'ht-primary'} onClick={() => adventure.exit(level === LEVEL_COUNT ? 'ending' : 'map')}>
              {level === LEVEL_COUNT ? (zh ? '阅读终章' : 'Read epilogue') : (zh ? '返回大地图' : 'World map')}</button>
          </> : level ? <a className="ht-primary" href={nextHref ?? '#minigames'} onClick={onNext && (e => { e.preventDefault(); onNext() })}>{nextHref ? L(T.nextLevel) : L(T.allGames)}</a> : null}
          <button type="button" className={level || quest ? '' : 'ht-primary'} onClick={restart}>{L(T.replay)}</button>
          {home}
        </footer></>}
        {overlay === 'lost' && ui && <><div className="ht-scroll">
          <h2 className="ht-lose-title">{L(T.defeat)}</h2>
          {awards}
          <p>{endless ? (zh ? `坚持到第 ${ui.wave} 波，击退 ${ui.stats.kills} 名敌军。最高纪录为第 ${endlessRecord()} 波。` :
            `Reached wave ${ui.wave} with ${ui.stats.kills} kills. Best wave reached is ${endlessRecord()}.`) : zh ? `坚持到第 ${ui.wave} / ${ui.waves} 波。`
            : `You held until wave ${ui.wave} of ${ui.waves}.`}</p>
          {engine && <DefeatReport engine={engine} locale={locale} stars={quest || endless ? 0 : starsLeft} lower={!quest && !endless && difficulty !== 'easy'} />}
          {!endless && !quest && gained && gained.xp > 0 && <p className="ht-gained">{L(heroFullName(heroDef.id))} · {L(T.xpGained(gained.xp))} · {L(T.heroCarry)}</p>}
        </div><footer className="ht-end">
          <button type="button" className="ht-primary" onClick={restart} autoFocus>{L(T.retry)}</button>
          {adventure && <button type="button" onClick={() => adventure.exit(endless ? 'endless' : 'map')}>
            {endless ? (zh ? '返回无尽设置' : 'Endless settings') : (zh ? '返回大地图' : 'World map')}</button>}
          {home}
        </footer></>}
      </div>
    </div>}
    {renderError ? <div className="ht-overlay"><div className="ht-card" role="alert">
      <p>{zh ? '无法启动 3D 战场，请在支持 WebGL 2 的浏览器中打开并启用硬件加速。' : 'Enable hardware acceleration in a browser with WebGL 2 to load the battlefield.'}</p>
      {adventure && <button type="button" onClick={() => adventure.exit('home')}>{zh ? '主菜单' : 'Main menu'}</button>}
    </div></div> : !ui && <p className="ht-loading" role="status">{zh ? '正在搭建战场…' : 'Preparing the battlefield…'}</p>}
    {guide && engine && <EnemyGuide engine={engine} initial={guide} locale={locale} rate={currentSpeed} onClose={() => showGuide(null)} />}
  </section>
}

// ---------------------------------------------------------------- start card
function TowerRole({ kind, L, classic }: { kind: TowerKind; L: (t: Text) => string; classic: boolean }) {
  const role = towerRole(kind, classic)
  return <dl className="ht-role">
    <dt>{L(TOWER_GUIDE.use)}</dt><dd>{L(role.use)}</dd>
    <dt>{L(TOWER_GUIDE.limit)}</dt><dd>{L(role.limit)}</dd>
  </dl>
}

/** The level's towers on the start card. Each one can be switched off for this level, down to MIN_TOWERS. */
function TowerPicker({ offered, kept, label, L, locale, armies = [], onToggle, classic }: {
  offered: TowerKind[]; kept: TowerKind[]; label: string; L: (t: Text) => string; locale: Locale; armies?: RivalKind[]; onToggle: (kind: TowerKind) => void; classic: boolean
}) {
  const [preview, setPreview] = useState<TowerKind>()
  if (!offered.length) return null
  const current = preview && offered.includes(preview) ? preview : offered[0]
  const browse = (step: number) => setPreview(offered[(offered.indexOf(current) + step + offered.length) % offered.length])
  const canToggle = offered.length > MIN_TOWERS
  const atMin = canToggle && kept.length <= MIN_TOWERS
  return <div className="ht-roster ht-tower-pick" data-at-min={atMin || undefined}>
    <span>{label}{canToggle && <small className="ht-pick-count">{L(T.towerPickCount(kept.length, offered.length))}</small>}</span>
    <div role="group" aria-label={label}>{offered.map(kind => {
      const on = kept.includes(kind)
      const locked = on && atMin
      const name = L(TOWERS[kind].name)
      const help = locked ? L(T.towerPickMin(MIN_TOWERS)) : !on ? L(T.towerLeftOut) : classic ? '' : L(TOWERS[kind].role)
      return <button type="button" key={kind} className="ht-tower-dot" style={{ color: TOWERS[kind].color }} data-off={on ? undefined : true}
        aria-pressed={canToggle ? on : undefined} aria-disabled={locked || undefined} aria-current={kind === current || undefined}
        aria-label={[name, ...matchText(kind, armies, locale)].join(' · ')} title={[name, help, ...matchText(kind, armies, locale)].filter(Boolean).join(' · ')}
        onPointerEnter={event => { if (event.pointerType === 'mouse') setPreview(kind) }} onFocus={() => setPreview(kind)}
        onClick={() => { setPreview(kind); if (canToggle) onToggle(kind) }}><GameIcon name={kind} size={18} /><MatchMark tower={kind} armies={armies} /></button>
    })}</div>
    {canToggle && <small className="ht-pick-hint">{L(T.towerPickHint(MIN_TOWERS))}</small>}
    <div className="ht-guide">
      {canToggle && <button type="button" aria-label={L(TOWER_GUIDE.previous)} onClick={() => browse(-1)}>‹</button>}
      <div aria-live="polite" aria-atomic="true">
        <span><strong>{L(TOWERS[current].name)}</strong> · {L(TARGET_TEXT[TOWERS[current].targets])}</span>
        <TowerRole kind={current} L={L} classic={classic} />
        <MatchLines tower={current} armies={armies} locale={locale} />
      </div>
      {canToggle && <button type="button" aria-label={L(TOWER_GUIDE.next)} onClick={() => browse(1)}>›</button>}
    </div>
  </div>
}

// ---------------------------------------------------------------- hero bar
function HeroBar({ ui, L, zh, campaign, aim, onCast, onLearn, onWalls, wallMenu, wonder, onFocus }: {
  ui: Ui; L: (t: Text) => string; zh: boolean; campaign: boolean; aim: Aim; onCast: (id: HeroSkillId) => void; onLearn: (id: HeroSkillId) => void
  onWalls: () => void; wallMenu: boolean; wonder?: React.ReactNode; onFocus: () => void
}) {
  const h = ui.hero
  const hero = HEROES[h.id]
  const xp = h.next > h.prev ? (h.xp - h.prev) / (h.next - h.prev) : 1
  return <div className="ht-herobar" style={{ '--hc': hero.color } as CSSProperties}>
    <button type="button" className="ht-portrait" onClick={onFocus} data-dead={h.dead || undefined}
      aria-label={L(heroFullName(h.id)) + ' · ' + L(T.level) + ' ' + h.level} title={zh ? '看向英雄，打开技能卡' : 'Look at the hero and open the skill card'}>
      <HeroPortrait id={h.id} level={h.level}/><b>{h.level}</b>
      {h.dead && <span className="ht-revive">{Math.ceil(h.respawnT)}</span>}
      <i className="ht-bar ht-hpbar"><b style={{ width: (h.dead ? 0 : h.hp / h.maxHp * 100) + '%' }} /></i>
      <i className="ht-bar ht-xpbar"><b style={{ width: xp * 100 + '%' }} /></i>
    </button>
    {h.skills.map((id, i) => {
      const def = HERO_SKILLS[id]
      const rank = h.ranks[id] ?? 0
      const cd = h.cds[id] ?? 0
      const total = rank > 0 ? Math.max(cd, h.rests[id] ?? cd) : 1, left = h.lasting[id] ?? 0
      const canLearn = h.points > 0 && rank < def.maxRank && h.level >= def.unlock
      const price = def.gold && rank > 0 ? def.gold(rank) : 0
      // While it still goes on, the button counts that down and only then the rest it needs.
      const flying = left > 0
      const ready = h.ready.includes(id)
      return <div className="ht-skill" key={id}>
        <button type="button" onClick={() => onCast(id)} data-ready={ready || undefined} data-locked={rank === 0 || undefined}
          data-cooling={(cd > 0 && rank > 0 && !flying) || undefined} data-active={flying || undefined}
          data-own={def.own || undefined} data-idle={(rank > 0 && cd <= 0 && !ready && !flying) || undefined}
          aria-pressed={aim?.kind === 'skill' && aim.id === id}
          title={L(def.name) + ' (' + (i + 1) + ') · ' + (def.own ? L(OWN_SKILL) + ' · ' : '') + L(def.desc(Math.max(1, rank)))
            + (campaign && landsOnCrowd(id) ? ' · ' + L(T.crowdShield(ui.crowd)) : '')
            + (price ? ' · ' + L(T.dragonGold(price)) : '')}
          aria-label={L(def.name) + (rank ? '' : ' · ' + L(T.heroLocked(def.unlock))) + (flying ? ' · ' + L(id === 'dragon' ? T.dragonLeft : T.skillLeft) + ' ' + Math.ceil(left) : '')}
          style={{ '--cd': rank > 0 && cd > 0 && !flying ? cd / total : 0 } as CSSProperties}>
          <GameIcon name={id} size={24} />
          <kbd>{i + 1}</kbd>
          {flying ? <span className="ht-cd ht-flying">{Math.ceil(left)}</span>
            : cd > 0 && rank > 0 && <span className="ht-cd">{Math.ceil(cd)}</span>}
          {price > 0 && !flying && cd <= 0 && <b className="ht-skill-cost">{price}</b>}
          <span className="ht-pips" aria-hidden="true">{Array.from({ length: def.maxRank }, (_, k) => <i key={k} data-on={k < rank || undefined} />)}</span>
        </button>
        {canLearn && <button type="button" className="ht-learn" onClick={() => onLearn(id)} aria-label={L(T.learn) + ' ' + L(def.name)}
          title={L(T.learn) + ' · ' + L(def.desc(rank + 1))}><GameIcon name="plus" size={14} /></button>}
      </div>
    })}
    <button type="button" className="ht-walls-button" aria-pressed={wallMenu || aim?.kind === 'barrier'} onClick={onWalls}
      title={L(T.walls) + ' (B)'} aria-label={L(T.walls)}>
      <GameIcon name="barricade" size={24} /><span>{zh ? '工事' : 'Walls'}</span>
    </button>
    {wonder}
    {h.points > 0 && <button type="button" className="ht-points" onClick={onFocus}>{L(T.points)} +{h.points}</button>}
  </div>
}

// ------------------------------------------------------------ hero picker
function HeroPicker({ L, zh, campaign, current, saves, cleared, onPick, onReset }: {
  L: (t: Text) => string; zh: boolean; campaign: boolean; current: HeroId; saves: Partial<Record<HeroId, HeroSave>>; cleared: Record<string, number>
  onPick: (id: HeroId) => void; onReset?: (id: HeroId) => void
}) {
  const top = topHeroLevel(saves)
  return <div className="ht-picker" role="radiogroup" aria-label={L(T.heroes)}>
    <GrowthStrip id={current} level={heroLevelFor(heroProgress(saves,current).xp)} zh={zh}/>
    <p className="ht-picker-note">{zh?'英雄在 5、10、15 级获得新装饰。':'New gear appears at levels 5, 10 and 15.'}</p>
    {onReset && <p className="ht-picker-note">{L(T.heroCarry)} {L(T.heroCatchUp)}</p>}
    {campaign && <p className="ht-picker-note">{L(T.crowdNote(HERO_CROWD.crowd))}</p>}
    <HeroKit id={current} {...validRanks(current, heroLevelFor(heroProgress(saves, current).xp), saves[current]?.ranks)}
      level={heroLevelFor(heroProgress(saves, current).xp)} zh={zh} />
    <p className="ht-picker-note">{zh ? '每名英雄单独加点，专属技能只有自己会用。' : 'Every hero has points of his own to spend, and the golden skills belong to him alone.'}</p>
    {HERO_ORDER.map(id => {
      const hero = HEROES[id]
      const open = heroUnlocked(id, cleared)
      const save = heroProgress(saves, id)
      const lv = heroLevelFor(save.xp)
      const next = lv >= HERO_MAX_LEVEL ? 1 : (save.xp - heroXpFor(lv)) / (heroXpFor(lv + 1) - heroXpFor(lv))
      return <div key={id} className="ht-hero-option" data-hero={id} data-locked={!open || undefined} style={{ '--hc': hero.color } as CSSProperties}>
        <button type="button" role="radio" aria-checked={current === id} disabled={!open} onClick={() => onPick(id)}>
          <HeroPortrait id={id} level={lv}/>
          <span><strong>{L(heroFullName(id))}</strong>
            <small>{open ? `${L(T.level)} ${lv}${lv < top - 1 ? ' · ×1.5' : ''} · ${L(hero.role)}` : L(T.heroJoin(hero.unlock))}</small>
            {open && <i className="ht-bar ht-xpbar" aria-hidden="true"><b style={{ width: next * 100 + '%' }} /></i>}
            {open && <span className="ht-own-names">{hero.skills.filter(sk => HERO_SKILLS[sk].own).map(sk =>
              <b key={sk}><GameIcon name={sk} size={15} />{L(HERO_SKILLS[sk].name)}</b>)}</span>}
            {open && <em>{hero.skills.filter(sk => !HERO_SKILLS[sk].own).map(sk => L(HERO_SKILLS[sk].name)).join(' · ')}</em>}</span>
        </button>
        {onReset && open && saves[id] && Object.keys(saves[id]!.ranks).length > 0 && <button type="button" className="ht-hero-reset" onClick={() => onReset(id)}
          title={L(T.heroReset)} aria-label={L(T.heroReset) + ' · ' + L(hero.name)}>{zh ? '洗点' : 'Reset'}</button>}
      </div>
    })}
  </div>
}

// --------------------------------------------------------------- workshop
function Workshop({ L, tech, left, total, onBuy, onReset }: {
  L: (t: Text) => string; tech: TechLevels; left: number; total: number; onBuy: (id: TechId) => void; onReset: () => void
}) {
  return <div className="ht-workshop" aria-label={L(T.workshop)}>
    <header><strong>{L(T.starsLeft(left, total))}</strong>
      <button type="button" onClick={onReset} disabled={total === left}>{L(T.techReset)}</button></header>
    <p className="ht-picker-note">{L(T.workshopHint)}</p>
    <div className="ht-tech-list">{TECH_ORDER.map(id => {
      const def = TECH[id]
      const rank = techRank(tech, id)
      const cost = rank >= TECH_MAX ? null : TECH_COSTS[rank]
      return <div key={id} className="ht-tech">
        <GameIcon name={def.icon} size={22} />
        <span><strong>{L(def.name)}</strong><small>{L(def.desc(Math.max(1, rank)))}</small>
          <span className="ht-pips" aria-hidden="true">{Array.from({ length: TECH_MAX }, (_, k) => <i key={k} data-on={k < rank || undefined} />)}</span></span>
        {cost === null ? <em>{L(T.techMax)}</em> : <button type="button" onClick={() => onBuy(id)} data-poor={cost > left || undefined}
          aria-label={L(T.techBuy) + ' ' + L(def.name) + ' · ' + cost}><GameIcon name="star" size={14} /><b>{cost}</b></button>}
      </div>
    })}</div>
  </div>
}

// -------------------------------------------------------------- build menu
function attackPattern(kind: TowerKind, targets: number, classic: boolean): Text {
  if (kind === 'rocket' && classic) return AREA_TEXT.splash
  if (targets > 1) return { zh: targets + ' 个目标', en: targets + ' targets' }
  return AREA_TEXT[TOWERS[kind].area]
}

function BuildMenu({ engine, choice, gold, L, zh, onChoose, onHover, onClose, nextLocked }: {
  engine: Engine; choice?: TowerKind; gold: number; L: (t: Text) => string; zh: boolean
  onChoose: (kind: TowerKind) => void; onHover: (kind: TowerKind) => void; onClose: () => void; nextLocked?: TowerKind
}) {
  const preview = choice ?? engine.level.towers[0]
  const locale: Locale = zh ? 'zh' : 'en', foes = engine.companies(), { acts } = engine.level, from = engine.act()
  const shown = TOWERS[preview]
  const targets = shown?.levels[0].targets ?? 1
  return <div className="ht-panel ht-build" role="dialog" aria-label={L(T.build)}>
    <header><strong>{L(T.build)}</strong>{choice && <small>{L(T.confirmBuild)}</small>}
      <button type="button" className="ht-close" onClick={onClose} aria-label={L(T.close)}><GameIcon name="minus" /></button></header>
    <div className="ht-tower-grid">{engine.level.towers.map(kind => {
      const t = TOWERS[kind]
      const cost = engine.buildCost(kind)
      return <button type="button" key={kind} onClick={() => onChoose(kind)} onPointerEnter={event => { if (event.pointerType === 'mouse') onHover(kind) }}
        title={engine.classicTowers ? undefined : [L(t.role), ...(acts ? actText(kind, acts, locale, from) : []), ...matchText(kind, foes, locale)].join(' · ')}
        onFocus={event => { if (event.currentTarget.matches(':focus-visible')) onHover(kind) }}
        aria-pressed={choice === kind} data-poor={gold < cost || undefined} style={{ '--tc': t.color } as CSSProperties} aria-label={[L(t.name), cost, ...(acts ? actText(kind, acts, locale, from) : []), ...matchText(kind, foes, locale)].join(' · ')} data-dear={engine.crowding(kind, 1) > 1 || undefined}>
        <GameIcon name={kind} size={24} /><span>{L(t.name)}</span><b className="ht-cost"><GameIcon name="coin" size={12} />{cost}</b>
        {acts ? <ActMarks tower={kind} acts={acts} from={from} /> : <MatchMark tower={kind} armies={foes} />}
      </button>
    })}</div>
    {shown && <div className="ht-info" aria-live="polite" aria-atomic="true">
      <div className="ht-info-name"><strong>{L(shown.name)}</strong>
        <small>{zh ? `5 级可选 ${shown.specs.length} 种专精` : `${shown.specs.length} paths at level 5`}</small></div>
      <TowerRole kind={preview} L={L} classic={engine.classicTowers} />
      {acts && <ActLines tower={preview} acts={acts} from={from} locale={locale} />}
      <MatchLines tower={preview} armies={foes} locale={locale} />
      <ReserveNote engine={engine} kind={preview} more={1} locale={locale} />
      <p className="ht-tags">
        <span className="ht-tag" data-type={shown.type}>{L(DAMAGE_TEXT[shown.type])}</span>
        <span className="ht-tag">{L(TARGET_TEXT[shown.targets])}</span>
        <span className="ht-tag">{L(SPEED_TEXT[shown.speed])}</span>
        <span className="ht-tag">{L(attackPattern(preview, targets, engine.classicTowers))}</span>
      </p>
    </div>}
    {nextLocked && <p className="ht-locked">{L(TOWERS[nextLocked].name)} · {L(T.locked(towerUnlockLevel(nextLocked)))}</p>}
  </div>
}

function CastlePanel({ level, gold, L, left, onUpgrade, onClose }: {
  level: number; gold: number; L: (t: Text) => string; left: boolean; onUpgrade: () => void; onClose: () => void
}) {
  const current = CASTLE_TIERS[level - 1], next = CASTLE_TIERS[level]
  // What raising it for the first time earns.
  const medal = useMemo(() => {
    const a = ACHIEVEMENTS.find(a => a.metric === 'castle' && a.target === level)
    return a && !Object.hasOwn(readJournal().unlocked, a.id) ? a : undefined
  }, [level])
  const stats = [
    [T.range, current.range, next?.range],
    [T.castleShot, current.damage, next?.damage],
    [T.castleRate, current.interval && (1 / current.interval).toFixed(2), next?.interval && (1 / next.interval).toFixed(2)],
  ] as const
  return <div className="ht-panel ht-castle-panel" role="dialog" aria-label={L(T.castle)} data-left={left || undefined}>
    <header>
      <GameIcon name="castle" size={32} />
      <span aria-live="polite"><small>{L(T.castle)} · {L(T.level)} {level} / {CASTLE_TIERS.length}</small>
        <strong>{L(current.name)}</strong></span>
      <button type="button" className="ht-close" onClick={onClose} aria-label={L(T.close)}><GameIcon name="minus" /></button>
    </header>
    <dl className="ht-facts ht-castle-stats">
      {stats.map(([label, value, after]) => <div key={label.en}>
        <dt>{L(label)}</dt>
        <dd>{value || '—'}{next && <span> → {after}</span>}</dd>
      </div>)}
    </dl>
    <p className="ht-castle-aim">{L(current.damage ? T.castleAim : T.castleUnarmed)}</p>
    {next ? <>
      <div className="ht-castle-next">
        <span>{L(T.castleNext)} · {L(next.name)}</span>
        <small data-poor={gold < next.cost || undefined}>{L(gold < next.cost ? T.castleShort(next.cost - gold) : T.castleBalance(gold - next.cost))}</small>
      </div>
      {medal && <p className="ht-castle-medal"><GameIcon name="star" size={16} />{L(T.castleMedal(medal.title, REWARD_BY_ID.get(medal.id)!.name))}</p>}
      <button type="button" className="ht-action ht-upgrade ht-castle-upgrade" aria-keyshortcuts="u" disabled={gold < next.cost}
        data-poor={gold < next.cost || undefined} onClick={onUpgrade} title={L(T.castleUpgrade) + ' (U)'}>
        <GameIcon name="plus" size={16} />{L(T.castleUpgrade)}
        <b className="ht-cost"><GameIcon name="coin" size={16} />{next.cost}</b>
      </button>
    </> : <strong className="ht-castle-max">{L(T.maxed)}</strong>}
  </div>
}

// ------------------------------------------------------------- tower panel
function JamActions({ jam, gold, L, onStrike, onPay }: {
  jam: { mode: JamMode; left: number; cost: number }; gold: number; L: (t: Text) => string; onStrike: () => void; onPay: () => void
}) {
  return <div className="ht-jammed" data-mode={jam.mode}>
    <GameIcon name={jam.mode} size={22} />
    {jam.mode === 'seal'
      ? <button type="button" className="ht-action" onClick={onPay} data-poor={gold < jam.cost || undefined}>
        {L(T.paySeal)}<b className="ht-cost"><GameIcon name="coin" size={14} />{jam.cost}</b></button>
      : <button type="button" className="ht-action" onClick={onStrike}><GameIcon name="axe" size={18} />{L(T.tapJam(jam.left))}</button>}
  </div>
}

function TowerPanel({ engine, tower, gold, L, zh, confirm, refit, onUpgrade, onSpec, onSkill, onSell, onRally, onClose, onStrike, onPay, onRefit, onGrid }: {
  engine: Engine; tower: Tower; gold: number; L: (t: Text) => string; zh: boolean; confirm: string | null
  onUpgrade: () => void; onSpec: (id: string) => void; onSkill: (id: string) => void; onSell: () => void; onRally: () => void; onClose: () => void
  onStrike: () => void; onPay: () => void; refit?: { pick?: TowerKind }; onRefit: (kind: TowerKind) => void; onGrid: (open: boolean) => void
}) {
  const def = TOWERS[tower.kind], locale: Locale = zh ? 'zh' : 'en', { acts } = engine.level
  const s = tower.stats
  const targets = s.runners?.volley ?? s.targetsCount
  const damageType = s.soldiers?.ranged?.type ?? s.type
  const specs = towerSpecs(def, engine.classicTowers)
  const spec = tower.spec ? specs.find(item => item.id === tower.spec) : null
  const cost = engine.upgradeCost(tower)
  const value = engine.sellValue(tower)
  const jam = engine.jamOf(tower.pad)
  const levelLabel = spec ? (zh ? '专精 · ' : 'Mastery · ') + L(spec.name) : (zh ? `${tower.level} 级` : `Level ${tower.level}`)
  return <div className="ht-panel ht-tower" role="dialog" aria-label={L(def.name)} style={{ '--tc': spec?.color ?? def.color } as CSSProperties}>
    <header><span className="ht-tower-badge"><GameIcon name={tower.kind} size={22} /></span>
      <span><strong>{L(def.name)}</strong><small>{levelLabel}</small></span>
      <button type="button" className="ht-close" onClick={onClose} aria-label={L(T.close)}><GameIcon name="minus" /></button></header>
    {acts && <ActLines tower={tower.kind} acts={acts} from={engine.act()} fitted={tower.fitted} locale={locale} />}
    {refit && !jam ? <RefitGrid engine={engine} tower={tower} gold={gold} picked={refit.pick} locale={locale} onPick={onRefit} onBack={() => onGrid(false)} /> : <>
    <TowerRole kind={tower.kind} L={L} classic={engine.classicTowers} />
    <MatchLines tower={tower.kind} armies={engine.companies()} locale={locale} />
    <p className="ht-tags">
      <span className="ht-tag" data-type={damageType}>{L(DAMAGE_TEXT[damageType])}</span>
      <span className="ht-tag">{L(TARGET_TEXT[s.soldiers?.ranged?.air ? 'both' : s.targets])}</span>
      <span className="ht-tag">{L(attackPattern(tower.kind, targets, engine.classicTowers))}</span>
      {targets > 1 && s.secondaryMul !== undefined && <span className="ht-tag">
        {zh ? '副弹伤害 ' : 'Secondary damage '}{Math.round(s.secondaryMul * 100)}%
      </span>}
      {!engine.classicTowers && tower.kind === 'archer' && <span className="ht-tag">{zh ? '护甲 ≤15% 时伤害 +25%' : '+25% vs armor ≤15%'}</span>}
      {!engine.classicTowers && tower.kind === 'rocket' && <span className="ht-tag">{zh ? '对空穿甲 70%' : '70% air armor penetration'}</span>}
      {s.airMul !== 1 && <span className="ht-tag">{zh ? '对空伤害 ' : 'Air damage '}{Math.round(s.airMul * 100)}%</span>}
      {tower.kind === 'lightning' && <span className="ht-tag">{zh ? '每跳保留 ' : 'Retains '}{Math.round(s.chainFalloff * 100)}%{zh ? '' : ' per jump'}</span>}
    </p>
    {tower.neutral && <p className="ht-neutral">{L(T.neutral)}</p>}
    {jam && <><p className="ht-neutral">{L(T.jammed[jam.mode])}</p><JamActions jam={jam} gold={gold} L={L} onStrike={onStrike} onPay={onPay} /></>}
    <dl className="ht-facts">
      {s.soldiers ? <>
        <div><dt>{L(T.soldiers)}</dt><dd>{s.soldiers.count} × {Math.round(s.soldiers.hp)}</dd></div>
        <div><dt>{L(T.damage)}</dt><dd>{fmt(s.soldiers.dmg[0])}–{fmt(s.soldiers.dmg[1])}</dd></div>
      </> : <>
        <div><dt>{L(T.damage)}</dt><dd>{fmt(s.dmg[0])}–{fmt(s.dmg[1])}</dd></div>
        <div><dt>{L(s.runners ? T.sends : T.rate)}</dt><dd>{s.interval.toFixed(s.runners ? 1 : 2)}{L(T.seconds)}</dd></div>
      </>}
      {s.runners && <div><dt>{L(s.runners.reload ? T.riders : T.rats)}</dt><dd>{s.runners.count}{s.runners.hp ? ' × ' + Math.round(s.runners.hp) : ''}</dd></div>}
      {s.runners?.reload && <div><dt>{L(T.rate)}</dt><dd>{s.runners.reload.toFixed(2)}{L(T.seconds)}</dd></div>}
      <div><dt>{L(T.range)}</dt><dd>{s.runners ? L(T.allRoads) : s.balloons ? L(T.wholeMap) : s.range.toFixed(1)}</dd></div>
      <div><dt>{L(T.dps)}</dt><dd>{fmt(towerDps(tower))}</dd></div>
      <div><dt>{L(T.kills2)}</dt><dd>{tower.kills}</dd></div>
    </dl>
    <div className="ht-tier" aria-label={L(T.level) + ' ' + tower.level}>{[1, 2, 3, 4, 5].map(n =>
      <i key={n} data-on={(n <= tower.level || (n === 5 && !!spec)) || undefined} data-master={n === 5 || undefined} />)}</div>
    {cost !== null && <button type="button" className="ht-action ht-upgrade" onClick={onUpgrade} data-poor={gold < cost || undefined} disabled={!!jam}>
      <GameIcon name="plus" size={18} />{L(T.upgrade)} → {tower.level + 1}<b className="ht-cost"><GameIcon name="coin" size={14} />{cost}</b></button>}
    {tower.level >= 4 && !spec && def.specs.length > 0 && <div className="ht-specs"><span className="ht-section">{L(T.choose)}</span>
      {specs.map(item => <button type="button" key={item.id} className="ht-spec" onClick={() => onSpec(item.id)} style={{ '--sc': item.color } as CSSProperties}
        aria-pressed={confirm === 'spec:' + item.id} data-poor={gold < (engine.specCost(tower.kind, item.id) ?? item.cost) || undefined} disabled={!!jam}>
        <strong>{L(item.name)}</strong><span>{L(item.desc)}</span>
        <small>{item.skills.map(sk => L(sk.name)).join(' · ')}</small>
        <b className="ht-cost"><GameIcon name="coin" size={14} />{engine.specCost(tower.kind, item.id) ?? item.cost}</b>
        {confirm === 'spec:' + item.id && <em>{zh ? '再点一次确认' : 'Tap again to confirm'}</em>}
      </button>)}
    </div>}
    {spec && <div className="ht-skills"><span className="ht-section">{L(T.skills)}</span>
      {spec.skills.map(sk => {
        const rank = tower.ranks[sk.id] ?? 0
        const price = engine.skillCost(tower, sk.id)
        return <div className="ht-skill-row" key={sk.id}>
          <span><strong>{L(sk.name)}</strong><small>{L(sk.desc(Math.min(3, rank + (price === null ? 0 : 1)) || 1))}</small>
            <span className="ht-pips">{[0, 1, 2].map(k => <i key={k} data-on={k < rank || undefined} />)}</span></span>
          {price === null ? <em>{L(T.maxed)}</em> : <button type="button" onClick={() => onSkill(sk.id)} data-poor={gold < price || undefined} disabled={!!jam}
            aria-label={L(T.learn) + ' ' + L(sk.name) + ' · ' + price}><GameIcon name="plus" size={14} /><b className="ht-cost">{price}</b></button>}
        </div>
      })}
    </div>}
    <ReserveNote engine={engine} kind={tower.kind} more={0} locale={locale} />
    <div className="ht-row">
      {s.soldiers && <button type="button" className="ht-action" onClick={onRally}><GameIcon name="flag" size={18} />{L(T.rally)}</button>}
      {!tower.neutral && <button type="button" className="ht-action ht-refit-open" onClick={() => onGrid(true)} disabled={!!jam} aria-keyshortcuts="r" title={L(T.refitHint) + ' (R)'}>
        <GameIcon name="refit" size={18} />{L(T.refit)}</button>}
      {!tower.neutral && <button type="button" className="ht-action ht-sell" onClick={onSell} aria-pressed={confirm === 'sell'} disabled={!!jam}>
        <GameIcon name="coin" size={18} />{confirm === 'sell' ? (zh ? '确认拆除' : 'Confirm') : L(T.sell)} +{value}</button>}
    </div></>}
  </div>
}
