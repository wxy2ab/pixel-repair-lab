// The opposing general. It plays by the player's rules through the same commands. The player can hand their own army to
// one, and the level checks use it to play the human side, so `wit` runs from a beginner (0) to a sharp general (1).
import { aidById, buildById, BUILDS, coreForLevel, CORE_COST, MAX_LEVEL, researchById, resortsOf, skillById, UNITS } from './content'
import { BREACH, BURNING, DECISIVE, HAND_REPAIR_DELAY, SIEGE, type Battle, type SideState, type Struct } from './engine'
import { GENERALS, type General, type Style } from './generals'
import { W } from './maps'
import { pathsOf, PATHS } from './paths'
import type { BuildDef, PathDef, Perk, Side, Text } from './types'

/** Preferences on top of the plain plan: a weight per building, 1 when left out. */
export type Doctrine = Readonly<Record<string, number>>
export interface CommanderOptions {
  wit?: number; doctrine?: Doctrine; seed?: number
  /** Works for the player: leaves the switches the player set alone. */
  steward?: boolean
  general?: string
  grand?: boolean
}
export interface Dispatch { time: number; text: Text; lane: number; gate?: 'outer' | 'inner'; phase: 'opening' | 'prepare' | 'advance' | 'abort' | 'watch' | 'counter' | 'release' | 'siege' | 'push' | 'refit' }
interface CampaignRead { at:number; x:number; lost:number; razed:number; next:number; active?:number; waiting?:number; batteryUntil?:number }
interface Muster { start: number; lane: number; key: number; order: string; site: number; price: number }
interface Screen {
  rams?: boolean
  escort?: boolean
  relief?: boolean
  inner?: number
  lane: number; ready: number; until: number; lastSeen: number
  active: boolean; reserve: boolean; previous: [number, number][]
}
export interface CommanderState {
  seed: number; wake: number; saving: number; chosen: [number, string][]; deed: Deed | null
  reports: Dispatch[]; transitions: number; recon: number; focus: number; muster: Muster | null; setbacks: number
  screen?: Screen | null
  recoveryUntil?: number
  foughtConvoy?: boolean
  siege?: CampaignRead
}
export type Deed = { k: 'art' | 'build' | 'upgrade' | 'research' | 'demolish' | 'cast' | 'aid' | 'resort' | 'siege'; id: string }

const RESEARCH_VALUE: Record<string, number> = {
  edge1: 1.25, edge2: 1.1, edge3: .9, scale1: 1.2, scale2: 1.05, scale3: .9, march: .5, breaker: 1,
  beam1: .5, beam2: .3, grease: .55, drill1: 1.15, drill2: 1.05, drill3: .9, saddle1: .6, saddle2: .5,
  muster: 1, howl: 1.1, thunder: 1, renewal: .7, orders1: .7, orders2: .5, relay: .25, tribute1: 1.2, tribute2: 1, spoils: .8,
  blade1: 1.25, blade2: 1.1, blade3: .9, shield1: 1.25, shield2: 1.1, shield3: .9, powder: .5, homeland: .9,
  rampart1: .7, rampart2: .5, brick1: .5, brick2: .4, cast1: 1.15, cast2: 1.05, cast3: .9, bellows1: .6, bellows2: .5,
  drumroll: 1, rage: 1.1, firestorm: 1, bulwark: .9, decree1: .7, decree2: .5, beacon: .25, tax1: 1.2, tax2: 1, reward: .8,
  // ---- the dear ones
  pierce: .5, skybow: .4, reach: .75, thirst: .85, ward1: .65, ward2: .5, ward3: .4, hunt1: .8, hunt2: .7, hunt3: .55,
  levy1: .8, levy2: .75, levy3: .7, sentry1: .65, sentry2: .45, sentry3: .35, dome1: .5, dome2: .4, heart1: .5, heart2: .4, ledger: .65, shifts: .4, surge: .5,
  anvil: .5, quarrel: .45, longbow: .75, thorns: .85, ember1: .65, ember2: .5, ember3: .4, booty1: .8, booty2: .7, booty3: .55,
  draft1: .8, draft2: .75, draft3: .7, pyres1: .65, pyres2: .45, pyres3: .35, vault1: .5, vault2: .4, keep1: .5, keep2: .4, quota: .65, nightwork: .4, blaze: .5,
}
/** A hall is kept, or built again, only for projects worth at least this much. */
const WORTHWHILE = .6
/** How soon a general wants a first building of each kind; siege craft and dragons follow the first camps. */
const BUILD_VALUE: Record<string, number> = {
  talons: 1.15, galers: 1.05, wolves: 1.1, rams: .85, tides: .75, falcons: .8, titans: 1.05,
  wyverns: 1, frosts: .85, blacks: .85, storms: .6, loongs: 1.2,
  wardens: 1.15, gunners: 1.1, bombers: .9, boars: 1.05, drums: .7, bats: .75, magmas: 1.05,
  flames: .8, drakes: 1, bones: .85, meteors: .6, emperors: 1.2,
  smith: .85, guild: .75, altar: .9, council: .8, furnace: .85, bureau: .75, pyre: .9, court: .8,
}
interface Plan { score: number; price: number; run: () => unknown; reserve?: boolean }

// Preferred opening, development and research. These multiply the local garrison's existing doctrine.
const EMPHASIS: Record<Style, Doctrine> = {
  rush: { talons: 1.55, wolves: 1.6, rams: 1.3, wardens: 1.5, bombers: 1.6, boars: 1.45, edge1: 1.6, blade1: 1.6 },
  fort: { talons: 1.4, galers: 1.35, wardens: 1.5, gunners: 1.4, flames: 2, guild: 1.6, bureau: 1.6, drill1: 1.8, cast1: 1.8 },
  sky: { galers: 1.8, gunners: 1.8, wyverns: 2.2, drakes: 2.2, falcons: 1.9, bats: 1.9, blacks: 1.5, bones: 1.5, skybow: 2.5, quarrel: 2.5 },
  trade: { galers: 1.5, gunners: 1.5, council: 2, court: 2, tribute1: 1.8, tax1: 1.8, spoils: 2, reward: 2 },
  feint: { wardens: 1.8, talons: 1.8, altar: 1.7, pyre: 1.7, wolves: 1.35, boars: 1.35, howl: 1.7, rage: 1.7 },
}

export class Commander {
  private readonly own: SideState
  private readonly foe: SideState
  private readonly wit: number
  private readonly doctrine: Doctrine
  private seed: number
  private wake: number
  /** The direction picked for a building, so saving up for it does not end in second thoughts. */
  private readonly chosen = new Map<number, PathDef>()
  /** What the general is saving up for, and until when. */
  private saving = 0
  private readonly steward: boolean
  readonly general?: General
  readonly grand: boolean
  readonly reports: Dispatch[] = []
  private muster: Muster | null = null
  private transitions = 0
  private focus = -1
  private recon = 0
  private setbacks = 0
  private screen: Screen | null = null
  private recoveryUntil = 0
  private foughtConvoy = false
  private campaign?: CampaignRead
  /** The latest order that was carried out. */
  deed: Deed | null = null
  constructor(private readonly battle: Battle, readonly side: Side, options: CommanderOptions = {}) {
    this.own = battle.sides[side]
    this.foe = battle.sides[1 - side]
    this.wit = options.wit ?? 1
    this.doctrine = options.doctrine ?? {}
    this.steward = options.steward ?? false
    this.general = GENERALS.find(g => g.id === options.general && g.side === side)
    this.grand = !!options.grand
    if (this.general) {
      this.focus = (options.seed ?? 1) >>> 0
      this.focus %= battle.field.lanes.length
      this.report('opening', this.general.opening, this.focus)
    }
    this.seed = (options.seed ?? 1) * 7919 + side * 31
    this.wake = battle.time + .5 + this.random() * .5
  }
  state(): CommanderState {
    const { seed, wake, saving, deed, transitions, recon, focus, setbacks } = this
    return { seed, wake, saving, deed, transitions, recon, focus, setbacks, reports: this.reports.slice(), screen: structuredClone(this.screen),
      ...(this.campaign && { siege: { ...this.campaign } }),
      ...(this.recoveryUntil && { recoveryUntil: this.recoveryUntil }),
      ...(this.foughtConvoy && { foughtConvoy: true }),
      muster: this.muster && { ...this.muster }, chosen: [...this.chosen].map(([id, p]) => [id, p.build + '.' + p.id]) }
  }
  restore(state: CommanderState) {
    this.seed = state.seed; this.wake = state.wake; this.saving = state.saving; this.deed = state.deed
    this.transitions = state.transitions; this.recon = state.recon; this.focus = state.focus; this.muster = state.muster; this.setbacks = state.setbacks
    this.reports.splice(0, this.reports.length, ...state.reports)
    this.screen = structuredClone(state.screen ?? null)
    this.recoveryUntil = state.recoveryUntil ?? 0
    this.foughtConvoy = state.foughtConvoy ?? false
    this.campaign = state.siege && { ...state.siege }
    this.chosen.clear()
    for (const [id, path] of state.chosen) {
      const def = PATHS.find(p => p.build + '.' + p.id === path)
      if (def) this.chosen.set(id, def)
    }
  }
  private report(phase: Dispatch['phase'], text: Text, lane: number) {
    const gate = this.innerCity && (phase === 'watch' || phase === 'counter')
      ? this.screen?.inner === undefined ? 'outer' : 'inner' : undefined
    this.reports.push({ time: this.battle.time, phase, text, lane, ...(gate && {gate}) })
    if (this.reports.length > 16) this.reports.shift()
  }
  // Its own dice, so its whims never change the battle's.
  private random() {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff
    return this.seed / 0x7fffffff
  }
  update() {
    if (this.battle.winner !== null || this.battle.time < this.wake) return
    this.wake = this.battle.time + 4.2 - 3.4 * this.wit + this.random() * (1.6 - this.wit)
    this.desperate()
    if (this.general && this.wit >= .55) this.scoutRush(this.general.style)
    this.emergencies()
    this.skills()
    this.summons()
    this.upkeep()
    // Keep the purse free during the short warning. Otherwise a planned hall
    // can consume all the crystals needed for a screen before the scouts return.
    if (this.screen?.escort && !this.screen.active) return
    if (this.recoveryUntil > this.battle.time && this.rebuildIncome()) return
    if (this.wit >= .55 && this.battle.time >= SIEGE.after - 15 && this.breakthrough()) return
    // Keep the treasury on the counterattack instead of financing another
    // short-range garrison. Finish any muster already announced to the player.
    if (!this.muster && this.mixedConvoy()) {
      if (!this.fundCounterattack()) this.spend()
    } else if (this.screen || !this.general || !this.operation(this.general.style)) this.spend()
  }
  /** A screen alone is inconclusive. Redirect investment only while the
   * invader still has both the siege yard and the riders to escort it. */
  private mixedConvoy() {
    if (this.general?.style !== 'trade' || !this.splitGates ||
        !(this.foughtConvoy || (this.screen?.escort && this.screen.active))) return false
    const enemy = this.battle.structs
    return enemy.some(s => !s.side && s.alive && s.def?.unit === 'wolf') &&
      enemy.some(s => !s.side && s.alive && s.def?.unit === 'ram')
  }
  private fundCounterattack() {
    const { battle:b, own, side } = this
    if (b.time >= 240 || b.front >= W / 2 - 4 || own.count < 80 || b.camps(side) < 5 ||
        own.core.hp < own.core.max * .7 || own.jamUntil > b.time || own.starveUntil > b.time) return false
    // A level-three core and a bureau unlock giants. Spend normal prices
    // from the current purse, one purchase per decision. Never displace a camp.
    if (own.core.level < 3) {
      if (own.gold < b.upgradePrice(own.core)!) return true
      return this.did('upgrade', 'core', b.upgrade(own.core))
    }
    const open = b.slots[side].filter(site => !site.struct)
    if (open.length) for (const id of ['bureau','magmas']) {
      if (own.built.has(id) || b.unlocked(side,id)) continue
      const def = buildById.get(id)!
      if (own.gold < b.buildPrice(side,def)) return true
      const slot = this.site(def, open)
      if (!this.did('build',id,b.build(side,slot.index,id))) return false
      const lane = this.frontage('trade')
      if (slot.struct?.kind === 'camp') slot.struct.lane = lane
      this.report('refit', id === 'bureau'
        ? {zh:'金穗趁反推建起城防司，正为熔岩炉攒钱。可断粮拖慢增援。',en:'Jin Sui builds a bureau to field magma giants. Cut his income to delay reinforcements.'}
        : {zh:'金穗建成熔岩炉，巨人将迎击车队。可转攻另一道城门。',en:'Jin Sui fields magma giants against the convoy. Attack another gate.'}, lane)
      return true
    }
    return false
  }
  // A repelled column gives the defender a short window to invest before
  // another muster. Never cut off recruitment during a siege of the core.
  private rebuildIncome() {
    const { battle, own, side } = this
    if (own.core.level >= 3 || own.core.hp < own.core.max * .7 || own.jamUntil > battle.time) return false
    const camps = battle.camps(side)
    const aggressive = this.general?.style === 'rush' || this.general?.style === 'feint'
    const cavalry = battle.openApproach && !battle.structs.some(s => !s.side && s.alive && s.def?.unit === 'ram')
    if (cavalry) {
      // Aggressive officers take the early counterattack rather than funding
      // a second upgrade under pressure from a massed cavalry force.
      if (own.core.level === 2 && aggressive) return false
      if (camps < 3 || battle.front > W / 2 + (own.core.level === 1 ? 12 : 5)) return false
    } else if (this.foughtConvoy && !this.innerCity && aggressive && battle.front < W / 2 - 4) {
      // Raiders can use a successful countercharge to finance reinforcements
      // before adding a fourth camp. Keep the reserves at a shared gate.
      if (camps < 3 || own.count < 50) return false
    } else {
      const advancing = battle.front < W / 2 - 8 && own.count >= 120
      if (camps < (own.core.level === 1 || advancing ? 4 : 5) || own.count < 80 ||
          battle.front > W / 2 + (own.core.level === 1 ? 3 : 0)) return false
    }
    const price = battle.upgradePrice(own.core)!
    if (own.gold < price) return price - own.gold <= battle.income(side) * (own.core.level === 1 ? 18 : 45)
    return this.did('upgrade', 'core', battle.upgrade(own.core))
  }
  private get innerCity() {
    const { map, lanes } = this.battle.field
    return this.side === 1 && map.walls?.[0]?.gates.length === 1 && map.walls.length > 1 &&
      lanes.length > 1 && lanes.every(lane => lane.way.length > 1)
  }
  // Split gates expose more than one route. A lone siege yard with both
  // troop types behind it can break through before riders even leave camp.
  private get splitGates() { return this.side === 1 && !this.battle.bottleneck }
  private siegeTrain(tracking = false) {
    if (!this.splitGates) return false
    const camps = this.battle.structs.filter(s => !s.side && s.alive && s.kind === 'camp')
    const yards = camps.filter(s => s.def?.unit === 'ram').length
    // A second yard can trigger its own warning. It cannot erase contact
    // with an escort that the guards are already watching.
    return (tracking ? yards > 0 : yards === 1) &&
      camps.some(s => s.def?.unit === 'talon') && camps.some(s => s.def?.unit === 'galer')
  }
  /** The first waypoint is shared by both roads. Wait for the column to
   * actually turn inside the city before concentrating the guards. */
  private innerRoad() {
    const b = this.battle, lanes = b.field.lanes
    const [x, y] = lanes[0].way[0]
    const pressure = lanes.map(() => 0)
    for (let i = 0; i < b.top; i++) {
      if (!b.alive[i] || b.side[i] === this.side || b.x[i] < x + 2 || Math.abs(b.y[i] - y) < 2) continue
      const unit = UNITS[b.type[i]]
      if (unit.armor === 'air') continue
      let road = 0
      for (let j = 1; j < lanes.length; j++) {
        if (Math.abs(lanes[j].way[1][1] - b.y[i]) < Math.abs(lanes[road].way[1][1] - b.y[i])) road = j
      }
      pressure[road] += unit.bounty
    }
    const peak = Math.max(...pressure)
    return peak >= 2 ? pressure.indexOf(peak) : undefined
  }
  /** Scouts see buildings and soldiers on the field. A single summon or empty camp is
   * insufficient evidence. Never use an enemy barracks' selected road or its queue. */
  private column(threat: 'ram' | 'wolf' | 'bomber' | 'escort') {
    const { battle, side } = this
    const escort = threat === 'escort'
    const yards = (unit: string) => battle.structs.filter(s => s.side !== side && s.alive && s.def?.unit === unit).length
    const supported = escort && this.siegeTrain(this.screen?.escort)
    const works = supported ? 1 : escort ? Math.min(yards('ram'), yards('wolf')) : yards(threat)
    const required = escort || (threat === 'ram' && this.innerCity) ? 1 : side ? 2 : 3
    if (works < required) return { works, lane: 0, seen: false }
    let force = 0
    const roads = battle.field.lanes, pressure = roads.map(() => 0)
    const riders = roads.map(() => 0)
    const infantry = roads.map(() => 0)
    for (let i = 0; i < battle.top; i++) {
      if (!battle.alive[i] || battle.side[i] === side) continue
      const unit = UNITS[battle.type[i]].id
      const foot = supported && (unit === 'talon' || unit === 'galer')
      if (escort ? unit !== 'ram' && unit !== 'wolf' && !foot : unit !== threat) continue
      force++
      if (Math.abs(battle.x[i] - W / 2) > 21) continue
      let lane = 0
      for (let j = 1; j < roads.length; j++) {
        if (Math.abs(roads[j].way[0][1]-battle.y[i]) < Math.abs(roads[lane].way[0][1]-battle.y[i])) lane = j
      }
      if (foot) infantry[lane]++
      else if (escort && unit === 'wolf') riders[lane]++
      else pressure[lane]++
    }
    if (escort) {
      const lane = pressure.findIndex((n, j) => n >= 2 && (riders[j] >= 3 || infantry[j] >= 8))
      return { works, lane, seen: lane >= 0, foot: infantry[lane] >= 8 && riders[lane] < 3 }
    }
    const lane = pressure.indexOf(Math.max(...pressure))
    const seen = threat === 'ram' ? pressure[lane] >= 2 : force >= (side ? 8 : 10) && pressure[lane] >= 4
    return { works, lane, seen }
  }
  private scoutRush(style: Style) {
    const { battle, side, screen } = this, now = battle.time
    if (!screen && (now > 75 || this.reports.some(r => r.phase === 'release'))) return
    // Empty yards must not mask a visible cavalry rush. Once committed, the
    // screen keeps tracking its original threat until it withdraws.
    const convoy = side && (!screen || screen.rams) ? this.column('ram') : undefined
    const rams = screen ? screen.rams : convoy?.seen
    const mixed = side && (screen ? screen.escort : !rams) ? this.column('escort') : undefined
    const escort = screen ? screen.escort : mixed?.seen
    if (!screen && !rams && !escort && (this.muster || this.transitions)) return
    const column = (rams && convoy) || (escort && mixed) || this.column(side ? 'wolf' : 'bomber')
    const { works, lane, seen } = column
    if (!screen) {
      if (!seen) return
      const ready = now + (escort ? 3 - 1.5 * this.wit : 6 - 3 * this.wit)
      if (this.muster) {
        this.muster = null
        this.report('abort', { zh:'敌军暂停集结，物资转回守备。', en:'Enemy muster called off to fund the defence.' }, lane)
      }
      this.screen = { ...(rams && { rams }), ...(escort && { escort }), lane, ready, until: ready + 33, lastSeen:now, active:false, reserve:false, previous:[] }
      this.report('watch', this.innerCity && rams
        ? { zh:'敌哨发现车队，守军正抢修外门、分守内门。', en:'Scouts spotted rams. The defenders will repair the outer gate and cover both inner roads.' }
        : escort && mixed?.foot
        ? { zh:'敌哨发现步弩护车，正调兵守门。可让狼骑改走另一条路。', en:'Scouts spotted infantry escorting rams. Send riders down another road while the guards respond.' }
        : escort
        ? { zh:'敌哨发现狼骑护车，正调爆弹截击。可分路或延后增援。', en:'Scouts spotted riders escorting rams. Split up or stagger reinforcements to avoid the bomb screen.' }
        : rams
        ? { zh:'敌哨发现破城车队，火弩手将赶来截击。可分路牵制。', en:'Scouts spotted the ram column. Crossbows are coming. Try another road.' }
        : side
        ? { zh:'敌哨发现狼骑集结，正调集拦截部队。可分路牵制。', en:'Scouts spotted massed riders. A screen is forming. Try another road.' }
        : { zh:'敌哨发现爆弹纵队，正调集重甲和远程火力。可分路牵制。', en:'Scouts spotted the bomb column. Heavy and ranged troops are gathering. Try another road.' }, lane)
      return
    }
    if (seen) screen.lastSeen = now
    // A visible stable can keep supplying the same convoy. Keep covering
    // that gate briefly, but never renew a screen after the opening.
    if (this.splitGates && screen.escort && screen.active && seen && lane === screen.lane &&
        now < 90 && battle.structs.some(s => !s.side && s.alive && s.def?.unit === 'wolf')) {
      screen.until = Math.max(screen.until, now + 12)
    }
    if (this.innerCity && screen.active && screen.inner === undefined) {
      const road = this.innerRoad()
      if (road !== undefined) {
        screen.inner = screen.lane = road
        for (const [id] of screen.previous) {
          const camp = battle.structById(id)
          if (camp) camp.lane = road
        }
        this.report('counter', {zh:'敌军看清进城路线，新兵转守内门。',en:'Scouts saw the turn. Fresh guards are moving to the inner gate.'}, road)
      }
    }
    // Pull the guard off the road after losing sight of the column. Time and money
    // spent on the detour are not returned. A feint can leave the other road exposed.
    if (now >= screen.until || !works || now - screen.lastSeen >= (screen.active ? 9 : 4)) {
      for (const [id, previous] of screen.previous) {
        const camp = battle.structById(id)
        if (camp) camp.lane = previous
      }
      if (side && screen.active && (screen.escort || (screen.rams ? this.innerCity : battle.openApproach))) {
        this.foughtConvoy = !!(screen.escort || screen.rams)
        this.recoveryUntil = Math.min(now + 95, SIEGE.after - 15)
      }
      this.screen = null
      this.recon = Math.max(this.recon, now + 4)
      this.report('release', this.recoveryUntil > now
        ? { zh:'敌方撤防，恢复原路线。战线一稳就会攒钱升级核心。', en:'The guards return to their roads. A stable line lets the enemy save for a core upgrade.' }
        : { zh:'敌方结束拦截，兵营恢复原路线。', en:'The screen withdraws. Camps return to their former roads.' }, screen.lane)
      return
    }
    if (screen.active || now < screen.ready || !seen) return
    screen.active = true
    screen.lane = lane
    this.saving = 0
    for (const camp of this.camps) this.screenRoad(camp)
    const action = escort ? 'bombers' : rams ? 'gunners' : side ? (style === 'sky' ? 'drakes' : style === 'fort' ? 'flames' : 'bombers') : battle.unlocked(side, 'wyverns') ? 'galers' : 'wyverns'
    const unit = battle.unlocked(side, action) ? null : buildById.get(action)!.name
    this.report('counter', {
      zh: '敌方调新兵拦截。' + (unit ? '优先投资' + unit.zh + '。' : ''),
      en: 'Enemy troops ordered to intercept.' + (unit ? ' Priority goes to ' + unit.en + '.' : ''),
    }, lane)
  }
  private screenRoad(camp: Struct) {
    const guard = this.screen!
    const hold = guard.escort && this.splitGates
    if (camp.kind !== 'camp' || guard.previous.length >= (hold ? 5 : 3)) return
    const flank = !hold && this.general?.style === 'feint' && guard.previous.length === 2 && this.battle.field.lanes.length > 1
    guard.previous.push([camp.id, camp.lane])
    if (this.innerCity) {
      camp.lane = guard.inner ?? (guard.previous.length - 1) % this.battle.field.lanes.length
      return
    }
    camp.lane = flank ? (guard.lane + 1) % this.battle.field.lanes.length : guard.lane
  }
  private get camps() { return this.battle.structs.filter(s => s.side === this.side && s.kind === 'camp') }
  /** Enemy strength within reach of the core, against what stands there to meet it. */
  private siege() {
    const { battle, side } = this, core = this.own.core
    let foes = 0, friends = 0
    for (let i = 0; i < battle.top; i++) {
      if (!battle.alive[i] || Math.hypot(battle.x[i] - core.x, battle.y[i] - core.y) > 17) continue
      if (battle.side[i] === side) friends += UNITS[battle.type[i]].bounty
      else foes += UNITS[battle.type[i]].bounty
    }
    return { foes, friends }
  }
  private did(k: Deed['k'], id: string, refused: string | null) {
    if (refused === null) this.deed = { k, id }
    return refused === null
  }
  private summon(id: string) {
    // Do not send a pack of light riders into an explosive column, even in a siege.
    if (!this.side && this.screen && id === 'wolfpack') return false
    return this.did('aid', id, this.battle.summon(this.side, id))
  }
  private cast(id: string, x?: number, y?: number) { return this.did('cast', id, this.battle.cast(this.side, id, x, y)) }
  /** The summon with the given effect, whatever this side calls it. */
  private aid(effect: string, unit?: string) {
    return this.own.aids.find(id => { const def = aidById.get(id)!; return def.effect === effect && (!unit || def.unit === unit) })
  }
  /** On the brink a general who knows the last resorts uses them, the most telling one first. */
  private desperate() {
    const { battle, own, foe, side } = this
    if (this.wit < .45 || battle.time > own.perilUntil || this.random() > .3 + this.wit * .5) return
    for (const { id, effect } of resortsOf(side)) {
      if (effect === 'wrath' && foe.count < 70 || effect === 'soul' && own.count < 30) continue
      if (this.did('resort', id, battle.resort(side, id))) return
    }
  }
  private emergencies() {
    if (this.random() > .35 + this.wit * .65) return
    const { foes, friends } = this.siege(), health = this.own.core.hp / this.own.core.max
    if (foes < 8 || (foes < friends * 1.1 && health > .5)) return
    const troops = this.own.aids.filter(id => aidById.get(id)!.effect === 'troops')
    for (const id of [this.aid('strike'), ...troops, health < .55 ? this.aid('shield') : undefined, this.aid('jam')]) if (id && this.summon(id)) return
  }
  private skills() {
    const { battle, own, side } = this
    for (const skill of own.skills) {
      if (battle.time < skill.readyAt || this.random() > .3 + this.wit * .7) continue
      const def = skillById.get(skill.id)!
      if (def.area) {
        const spot = battle.densest(side, 0, W)
        if (spot && spot[2] > 9 + this.wit * 5) this.cast(skill.id, spot[0], spot[1])
      } else if (skill.id === 'muster' || skill.id === 'drumroll') { if (this.camps.length >= 3) this.cast(skill.id) }
      else {
        let engaged = 0, hurt = 0
        for (let i = 0; i < battle.top; i++) if (battle.alive[i] && battle.side[i] === side) {
          if (battle.fighting[i]) engaged++
          if (battle.hp[i] < battle.max[i] * .6) hurt++
        }
        if (skill.id === 'renewal' ? hurt > 25 : engaged > 24) this.cast(skill.id)
      }
    }
  }
  private summons() {
    const { battle, own, side, foe } = this
    // Stop the next wave while our camps are blocked. The treasury scales
    // with core level, so buy the upgrade before claiming it when possible.
    if (this.general && this.wit >= .55 && battle.time < 18 &&
        (own.jamUntil > battle.time || this.screen?.escort) && this.siegeTrain()) {
      if (this.summon('sabotage')) {
        if (own.core.level === 1 && !battle.aidState(side, 'treasury')) {
          if (own.gold >= battle.upgradePrice(own.core)!) this.did('upgrade', 'core', battle.upgrade(own.core))
          this.summon('treasury')
        }
        return
      }
      if (this.summon('raid')) return
    }
    // Against an established shield line with crossbow support, buy time to
    // deploy, then cut its income before the camps can resume training.
    if (!side && this.wit >= .8 && battle.time < 8 &&
        battle.structs.some(s => s.side && s.alive && s.def?.id === 'wardens' && s.level >= 2) &&
        battle.structs.some(s => s.side && s.alive && s.def?.id === 'gunners')) {
      if (battle.time < 2 && !own.stats.aids && this.summon('blockade')) return
      if (battle.time >= 2 && own.stats.aids === 1 && own.aidReady.blockade &&
          foe.jamUntil > battle.time && this.summon('famine')) return
    }
    if (!side && this.screen) {
      if (!own.stats.aids && this.summon('statues')) return
      if (!this.screen.active) return
      if (!this.screen.reserve) {
        this.screen.reserve = true
        if (this.summon('blockade')) return
      }
      if (own.gold < 200 && this.summon('airdrop')) return
    } else if (this.screen?.active && !this.screen.reserve) {
      const order = this.screen.rams || this.screen.escort ? this.aid('troops','magma') : this.aid(this.general!.style === 'trade' ? 'starve' : 'jam')
      this.screen.reserve = true
      if (order && this.summon(order)) return
      if (this.reinforce()) return
    }
    if (side && this.screen) {
      // Commit the last reserve only when the column is still advancing at
      // the gate. A feint leaves these points available for the next threat.
      if (this.screen.escort && this.screen.active && !this.screen.relief &&
          battle.time >= this.screen.ready + 3 && this.screen.lastSeen === battle.time &&
          battle.front > W / 2 + 5) {
        this.screen.relief = true
        if (this.summon('sabotage') || this.summon('tuskers')) return
      }
      // A stationary battery and a relief column still work when the camps are blocked.
      if (battle.time >= 2.5 && own.jamUntil > battle.time && !own.stats.aids) {
        if (this.reinforce()) return
      }
      if (this.screen.active && battle.time < 15 && own.gold < 140) {
        const treasury = this.aid('gold')
        if (treasury && this.summon(treasury)) return
      }
    }
    // A massed opening raid is visible even before it reaches our core. A general who has
    // actually lost production for several seconds may spend a reserve instead of banking it.
    if (this.general && this.wit >= .55 && battle.time >= 3 && battle.time < 15 && own.jamUntil > battle.time && foe.power >= 26) {
      if (!own.stats.aids) {
        const counter = { rush: 'jam', fort: 'troops', sky: 'strike', trade: 'starve', feint: 'jam' }[this.general.style]
        const order = this.aid(counter)
        if (order && this.summon(order)) return
      } else if (this.wit === 1 && battle.time >= 6 && own.stats.aids === 1) {
        // Veteran commanders commit a second reserve only if the opening army survived.
        const jam = this.aid('jam'), relief = this.aid('troops', side ? 'magma' : 'colossus')
        if (jam && this.summon(jam) || relief && this.summon(relief)) return
      }
    }
    if (!own.points || this.random() > .25 + this.wit * .5) return
    // Sharp generals keep something for a siege until the battle nears its end.
    const reserve = this.wit > .55 && battle.time < 270 ? 3 : 0
    const spare = own.points - reserve
    const push = side ? W / 2 - battle.front : battle.front - W / 2
    const use = (effect: string) => {
      const id = this.aid(effect)
      return Boolean(id && aidById.get(id)!.points <= spare && this.summon(id))
    }
    if (battle.time > 12 && battle.time < 110 && use('gold')) return
    const worn = battle.structs.filter(s => s.side === side && s.def)
    const state = worn.reduce((n, s) => n + s.hp / s.max, 0) / (worn.length || 1)
    if (state < .52 && worn.length > 3 && use('mend')) return
    const crowd = battle.densest(side, 0, W)
    if (crowd && crowd[2] > 26 && use('strike')) return
    if (battle.time < 60) return
    if (push > 14 || foe.core.hp < foe.core.max * .5) {
      if (use('jam') || use('troops') || use('starve')) return
    } else if (push < -10 && use('troops')) return
    if (battle.time > 150 && own.power < foe.power * 1.2 && (use('starve') || use('troops'))) return
  }
  private reinforce() {
    const order = this.aid('troops', 'magma') ?? this.aid('troops')
    return order && this.summon(order)
  }
  private upkeep() {
    const { battle, own, side } = this
    if (!this.steward) own.auto = this.wit > .15 || battle.time < 60
    if (this.wit < .5) return
    // A hammer blow is cheaper than automatic repairs, so shaken buildings get one.
    const defend = (this.screen?.rams && this.innerCity) || (this.screen?.escort && this.splitGates)
    for (const s of battle.structs) {
      const gate = s.kind === 'gate' && defend && battle.time < 90 && s.mendedAt < 0
      if (s.side !== side || (!s.def && !gate) || s.hp > s.max * .6 || battle.time < s.mendedAt + HAND_REPAIR_DELAY) continue
      if (own.gold > battle.repairPrice(s) * 1.5) battle.repair(s)
    }
  }
  /** Measure progress over a whole reinforcement cycle. A stalled line can change
   * composition even when all sites are full. No orders are given to deployed troops. */
  private breakthrough() {
    const { own, side, battle: b } = this, now = b.time
    const style = this.general?.style ?? 'rush', { siege, stats } = own
    const x = (b.front - W / 2) * (side ? -1 : 1)
    const read: CampaignRead = this.campaign ??= { at:now, x, lost:stats.lost, razed:stats.razed, next:now+18 }
    if (siege && read.active === siege.starts) {
      if (siege.broken || now >= siege.until) {
        if (siege.broken) this.report('abort', {zh:'主攻营被毁，攻坚令中断。',en:'The staging camp fell. The offensive is over.'}, siege.lane)
        read.active = undefined
      } else if (now >= siege.starts && this.reports.at(-1)?.phase === 'siege' && b.assault(side)) {
        this.report('push', {zh:'攻坚开始。截住桥头部队，切断后方集火。',en:'Assault underway. Clear the crossing to disrupt their fire.'}, siege.lane)
      }
    }
    // If the line holds but no battery can reach the opposing camps, trade
    // surplus production for a long-range weapon. Never scrap the staging camp.
    // On an open approach the attackers have no side road around the gate.
    // Buy covering fire while the first assault is assembling.
    const exposed = !side && b.openApproach &&
      now < BREACH.after && x > -7 && stats.lost >= 100 && b.structs.some(s => s.side && s.alive && s.wall)
    const blocked = b.bottleneck && now >= BREACH.after && stats.lost - read.lost >= 70 &&
      x < read.x + 5 && stats.razed === read.razed
    if ((exposed || blocked || now >= 420) && now < BURNING && !this.muster && !this.screen && (read.batteryUntil ?? Infinity) > now &&
        (!siege || siege.broken || now >= siege.until) && (exposed || Math.abs(x) <= 16) && own.count >= 40 &&
        own.core.hp >= own.core.max * .5 && own.jamUntil <= now && b.camps(side) >= (exposed ? 4 : 5) &&
        !b.structs.some(s => s.side === side && s.def?.weapon?.raze && s.def.weapon.range >= W)) {
      const id = side ? 'meteors' : 'storms'
      if (!b.unlocked(side,id)) {
        const result = this.refit(id,style,true)
        if (result === 'built') { read.batteryUntil = 0; return true }
        if (result === 'saving') { read.batteryUntil ??= now+22; return true }
      }
    }
    // Once the column is driven back, a second short-range tower sits idle.
    // Convert it once to silence camps while the cannon duels enemy batteries.
    if (this.foughtConvoy && now >= DECISIVE && now < BURNING && x > 4 && own.count >= 80 &&
        own.core.hp >= own.core.max * .7 && own.jamUntil <= now && !this.muster &&
        !own.built.has('bones') && !b.unlocked(side, 'bones') &&
        b.structs.some(s => s.side === side && s.def?.id === 'meteors')) {
      const towers = b.structs.filter(s => s.side === side && s.def?.id === 'flames').sort((a,b) => a.invested - b.invested)
      if (towers.length > 1 && towers[0].level <= 3 && !towers[0].path) {
        const result = this.refit('bones', style, false, towers[0])
        if (result === 'built' || (result === 'saving' && own.gold >= SIEGE.price)) return true
      }
    }
    if (this.muster || this.screen || now < read.next || (siege && now < siege.ready)) return false
    const camps = this.camps
    const stalled = now - read.at >= 15 && stats.lost - read.lost >= 35 && x < read.x + 5 && stats.razed === read.razed
    const beachhead = x > 4 && x < 26 && own.count > 30
    if (camps.length < 2 || x < -13 || own.core.hp < own.core.max * .4 || own.jamUntil > now ||
        (!beachhead && !stalled && now < 285)) {
      Object.assign(read, { at:now, x, lost:stats.lost, razed:stats.razed, next:now+17, waiting:undefined })
      return false
    }
    const breakthrough = side ? 'magmas' : 'rams'
    const antiCamp = side ? 'bones' : 'blacks'
    const priority = style === 'sky' && !this.grounded() ? [antiCamp, side ? 'drakes' : 'wyverns', breakthrough] :
      [breakthrough, antiCamp, side ? 'boars' : 'titans']
    const desired = priority.find(id => !b.unlocked(side, id) && !b.structs.some(s => s.side === side && s.def?.id === id))
    if (stalled && desired && !read.waiting && camps.length >= 4 && this.refit(desired,style,false) === 'built') {
      read.next = now + 6
      read.waiting = now
      return true
    }
    // Save briefly rather than starving the home front for an unaffordable push.
    if (own.gold < SIEGE.price) {
      read.waiting ??= now
      if (now - read.waiting < 15) return true
      read.waiting = undefined; read.next = now + 12
      return false
    }
    // If the last assault cost a full column without breaking the line, turn
    // the flank. A garrison on a single crossing has to change arms instead.
    let lane = this.frontage(style)
    const turn = stalled && siege && b.field.lanes.length > 1 && siege.lane === lane
    if (turn) lane = (lane + 1) % b.field.lanes.length
    const group = camps.filter(s => s.jamUntil <= now).sort((a,b) =>
      Number(b.def?.id === breakthrough) - Number(a.def?.id === breakthrough) || b.hp - a.hp)
    const key = group[0]
    if (!key || !this.did('siege',key.def!.id,b.besiege(side,key.slot,lane))) return false
    this.focus = lane
    const reserve = style === 'feint' || style === 'fort' ? 2 : 1
    group.slice(1,Math.max(2,group.length-reserve)).forEach(camp => { camp.lane = lane })
    Object.assign(read, { at:now, x, lost:stats.lost, razed:stats.razed, next:now+SIEGE.cooldown,
      active:own.siege!.starts, waiting:undefined })
    this.report('siege', {
      zh: (turn ? '受阻换路。' : '') + '敌军投入' + SIEGE.price + '龙晶，' + SIEGE.prepare + '秒后攻坚。可摧毁' + key.def!.name.zh + '中断。',
      en: (turn ? 'Enemy changes roads. ' : '') + 'Assault in ' + SIEGE.prepare + 's, costing ' + SIEGE.price + ' crystals. Destroy the ' + key.def!.name.en + ' to stop it.',
    }, lane)
    return true
  }
  private refit(id:string, style:Style, late:boolean, surplus?:Struct) {
    const {battle:b,side,own,camps} = this, unit = buildById.get(id)!
    const open = b.slots[side].filter(site => !site.struct)
    // Only trade in a duplicate on the same road. Keep trained specialists,
    // research queues and the last camp serving a road.
    const replace = open.length ? undefined : surplus ?? camps.filter(s => s.level <= (late ? 4 : 3) && !s.path && !s.queue.length &&
      camps.some(other => other !== s && other.def === s.def && other.lane === s.lane))
      .sort((a,b) => a.invested - b.invested)[0]
    const site = open.length ? this.site(unit, open).index : replace?.slot
    if (site === undefined) return
    if (own.gold + (replace ? b.refund(replace) : 0) < b.buildPrice(side,unit)) return 'saving'
    const road = replace?.lane ?? this.frontage(style)
    if (replace && b.demolish(replace)) return
    if (!this.did('build',id,b.build(side,site,id))) return
    const built = b.slots[side][site].struct!
    if (built.kind === 'camp') built.lane = road
    this.report('refit', { zh:'战线受阻，敌军改建' + unit.name.zh + '。', en:'Stalled advance. Enemy invests in ' + unit.name.en + '.' }, road < 0 ? this.frontage(style) : road)
    return 'built'
  }
  /** Projects of a hall that are open now and worth keeping it for. */
  private wanted(def: BuildDef) {
    return def.research!.filter(id => !this.own.done.has(id) && this.own.core.level >= (researchById.get(id)!.core ?? 1) && (RESEARCH_VALUE[id] ?? .5) >= WORTHWHILE).length
  }
  private emphasis(id: string) {
    if (!this.general) return 1
    const style = this.general.style
    if (style === 'sky' && this.transitions && this.grounded()) {
      if (['bats', 'falcons', 'drakes', 'wyverns', 'blacks', 'bones'].includes(id)) return .55
      if (['talons', 'wolves', 'wardens', 'boars'].includes(id)) return 1.5
    }
    return EMPHASIS[style][id] ?? 1
  }
  private taste(id: string) { return (BUILD_VALUE[id] ?? .8) * (this.doctrine[id] ?? 1) * this.emphasis(id) }
  private grounded() {
    const flak = this.battle.structs.filter(s => s.side !== this.side && ['galers', 'gunners', 'meteors', 'storms'].includes(s.def?.id ?? ''))
    return flak.length > 1 || this.own.stats.ruined > 0
  }
  /** Recon samples visible troops near crossings, never the opponent's queued orders or savings. */
  private frontage(style: Style) {
    const { battle, side } = this
    const roads = battle.field.lanes.map(lane => ({ y: lane.way[0][1], weight: 0 }))
    for (let i = 0; i < battle.top; i++) {
      if (!battle.alive[i] || battle.side[i] === side || Math.abs(battle.x[i] - W / 2) > 18) continue
      const nearest = roads.reduce((a, b) => Math.abs(a.y - battle.y[i]) < Math.abs(b.y - battle.y[i]) ? a : b)
      nearest.weight += UNITS[battle.type[i]].bounty
    }
    if (style === 'feint' && roads.length > 1) roads[this.focus].weight = Infinity
    const intercept = style === 'fort' || this.mixedConvoy()
    const rank = roads.map(r => r.weight * (intercept ? -1 : 1))
    return rank.indexOf(Math.min(...rank))
  }
  /** A column must hold a real camp and pay for a new building or upgrade. The budget it sets aside
   * leaves the rest of the army exposed. Break the column or force emergency spending to foil it. */
  private operation(style: Style) {
    const { battle, side, own, transitions, muster } = this
    if (muster) {
      const { start, lane, key, order, site, price } = muster
      const gate = battle.structById(key), slot = battle.slots[side][site]
      const ready = start + (this.grand ? 11 : 15)
      if (!gate || battle.time > ready + 19 || own.core.hp < own.core.max * .42 || (style === 'sky' && ['bats', 'falcons'].includes(order) && this.grounded())) {
        this.muster = null
        this.recon = battle.time + 32
        this.setbacks++
        this.report('abort', { zh: '敌军取消集结，物资转回守备。', en: 'Enemy muster abandoned. Stores return to defence.' }, lane)
        return false
      }
      if (battle.time < ready || own.gold < price) return own.gold < price + 160
      const raised = order === 'upgrade'
      const paid = raised ? this.did('upgrade', gate.def!.id, battle.upgrade(gate, gate.level === MAX_LEVEL - 1 ? this.direction(gate).id : undefined))
        : this.did('build', order, battle.build(side, site, order))
      if (!paid) return true
      this.muster = null
      this.transitions++
      this.focus = lane
      const line = battle.field.lanes[lane].name
      // New squads use these roads. Soldiers already marching stay where they are.
      const camps = this.camps
      camps.forEach((s, i) => { s.lane = this.transitions >= 2 && camps.length > 2 && i === 0 ? (lane + 1) % battle.field.lanes.length : lane })
      if (slot?.struct?.kind === 'camp') slot.struct.lane = lane
      this.report('advance', { zh: line.zh + '集结完成，新兵正赶往前线。', en: line.en + ' muster complete. New squads are marching.' }, lane)
      return false
    }
    if ((own.siege && battle.time < own.siege.until) || transitions >= (this.grand ? 3 : 1) || this.setbacks >= 2 || battle.time < this.recon) return false
    this.recon = battle.time + 10 - 6 * this.wit
    const camps = this.camps, losses = own.stats.lost, push = (battle.front - W / 2) * (side ? -1 : 1)
    if (camps.length < 2 || battle.time < 22 + transitions * 54 || own.core.hp < own.core.max * .58) return false
    if (transitions === 0 && losses < 28 && push < 4 && !own.done.size) return false
    if (transitions === 1 && (own.core.level < 2 || (own.done.size < 1 && losses < 145 && push < 10))) return false
    if (transitions === 2 && (own.core.level < 3 || (own.done.size < 2 && losses < 260))) return false
    const options = style === 'sky' && !this.grounded() ? ['falcons', 'bats', 'wyverns', 'drakes']
      : style === 'trade' || style === 'fort' ? ['titans', 'magmas', 'flames', 'galers', 'gunners']
      : style === 'rush' ? ['rams', 'boars', 'wolves', 'bombers'] : ['wolves', 'boars', 'talons', 'wardens']
    if (transitions === 2) options.unshift('emperors', 'loongs', 'magmas', 'titans')
    if (transitions === 1 && !this.grounded()) options.unshift('blacks', 'bones', 'wyverns', 'drakes')
    const open = battle.slots[side].filter(s => !s.struct)
    const recruit = open.length ? options.find(id => !battle.unlocked(side, id)) : undefined
    const key = camps.find(c => options.includes(c.def!.id) && (!recruit ? this.canRaise(c) : true))
      ?? camps.find(c => recruit || this.canRaise(c))
    if (!key) return false
    const def = recruit ? buildById.get(recruit)! : key.def!
    const price = recruit ? battle.buildPrice(side, def) : battle.upgradePrice(key)!
    if (own.gold + battle.income(side) * 16 < price) return false
    const lane = this.frontage(style), line = battle.field.lanes[lane].name
    this.muster = { start: battle.time, lane, key: key.id, order: recruit ?? 'upgrade', site: recruit ? this.site(def, open).index : key.slot, price }
    this.report('prepare', {
      zh: line.zh + '筹集 ' + price + ' 龙晶' + (recruit ? '新建' : '升级') + def.name.zh + '，可先拆' + key.def!.name.zh + '。',
      en: line.en + ' saving ' + price + ' to ' + (recruit ? 'build ' : 'upgrade ') + def.name.en + '. Hit ' + key.def!.name.en + ' first.',
    }, lane)
    return true
  }
  private canRaise(s: Struct) {
    return this.battle.upgradePrice(s) !== null && this.own.core.level >= coreForLevel(s.level + 1)
  }
  private spend() {
    for (let n = 0; n < 4; n++) {
      const plans = this.plans()
      if (!plans.length) return
      for (const plan of plans) plan.score *= 1 + (this.random() - .5) * (1.7 - 1.5 * this.wit)
      plans.sort((a, b) => b.score - a.score)
      const best = plans[0]
      if (this.own.gold >= best.price) { best.run(); this.saving = 0; continue }
      // Hold out for the better buy for a while, then take what the purse allows.
      this.saving += this.battle.time > 5 ? 1 : 0
      const patience = 4 + this.wit * 14
      const now = plans.find(plan => this.own.gold >= plan.price)
      if (best.reserve && best.price - this.own.gold <= this.battle.income(this.side) * 14) return
      if (!now || (this.saving < patience && best.score > now.score * 1.15 && this.wit > .3)) return
      now.run()
    }
  }
  private needsAirCover(built: Struct[]) {
    const { battle, own } = this
    if (!battle.openApproach || this.wit < .55 || battle.time < 60 || battle.time >= 150 ||
        own.built.has('wyverns') || built.filter(s => s.def?.id === 'talons').length < 3) return false
    // After a breach riders can reach the back line themselves. Pure infantry
    // still need a dive to disrupt defenders instead of a fourth infantry camp.
    const stables = built.filter(s => s.def?.id === 'wolves').length
    return stables === 0 || (stables === 1 && battle.structs.some(s => s.side === 1 && s.alive && s.kind === 'gate'))
  }
  private plans(): Plan[] {
    const { battle, own, side } = this, plans: Plan[] = []
    const slots = battle.slots[side], built = battle.structs.filter(s => s.side === side && s.def)
    const style = this.general?.style
    const count = (kind: string) => built.filter(s => s.kind === kind).length
    const camps = count('camp'), batteries = count('battery'), supports = count('support')
    const { foes, friends } = this.siege(), pressed = foes > friends * .8 + 5
    // ---- the core pays for everything else
    if (own.core.level <= CORE_COST.length) {
      const price = battle.upgradePrice(own.core)!
      const ready = camps >= Math.min(slots.length - 1, 1 + own.core.level)
      const priority = style === 'trade' && camps >= 2 ? 1.55 : style === 'rush' && camps < 3 ? .55 : 1
      plans.push({ price, score: (ready ? 2.3 : .9) * (pressed ? .6 : 1) * (.45 + .55 * this.wit) * priority, run: () => this.did('upgrade', 'core', battle.upgrade(own.core)) })
    }
    // ---- empty sites
    const open = slots.filter(slot => !slot.struct && this.muster?.site !== slot.index)
    if (open.length) {
      for (const def of BUILDS) {
        if (def.side !== side || battle.unlocked(side, def.id) !== null) continue
        const same = built.filter(s => s.def === def).length
        let score = this.taste(def.id) / (1 + same * 1.2)
        if (def.kind === 'camp') score *= camps < 2 ? 2.6 : camps < slots.length * .5 ? 1.5 : .8
        else if (def.kind === 'battery') {
          score *= camps < 2 ? .3 : batteries < slots.length * .25 ? 1.15 : .55
          if (def.weapon!.prey === 'batteries' && !battle.structs.some(s => s.side !== side && s.kind === 'battery')) score *= .15
        } else {
          if (same || !this.wanted(def)) continue
          // One hall while the first camps go up, a second one once the line holds.
          const wanted = camps < 3 ? 0 : slots.length > 6 && camps > 3 ? 2 : 1
          score *= supports < wanted ? 1.9 : .3
        }
        if (def.kind === 'camp' && def.unit) score *= this.counter(def)
        if (style === 'sky' && camps && !batteries && ['wyverns', 'drakes'].includes(def.id)) score = 5
        const cover = !side && def.id === 'wyverns' && this.needsAirCover(built)
        if (cover) score = 5
        if (def.id === 'bombers' && same < 2 && this.general && this.wit >= .55 &&
            battle.time < 16 && own.starveUntil > battle.time && this.siegeTrain()) score = 12
        if (this.screen?.active) {
          if (!side && def.id === 'wyverns' && !same) score = 9
          if (!side && def.id === 'wolves') score *= .2
          // Funding a screen delays income, tech and siege. Keep the specialised
          // investment bounded so an opponent who switches arms can exploit it.
          if (this.screen.rams && def.id === 'gunners' && same < 2) score = same ? 4 : 9
          if (def.id === (side ? 'bombers' : 'galers') && same < 2 && (!this.screen.rams || !same)) score *= same ? 2.3 : 4
          if (this.screen.escort) {
            if (def.id === 'bombers' && same < 2) score = same ? 3 : 10
            // One mobile screen stops the front. The next purchase should
            // reach the ranged support advancing behind the siege engines.
            if (def.id === 'drakes' && !same && built.some(s => s.def?.unit === 'bomber')) score = 7
          }
          if (side && !same && (def.id === 'flames' && style !== 'rush' && style !== 'feint' || (style === 'sky' && def.id === 'drakes'))) score *= 3
          if (def.kind === 'support') score *= .4
          // Hold the threatened gate with a ground column before paying
          // for a nest or a research hall.
          if (this.screen.escort && this.splitGates) {
            if (def.id === 'bombers' && same < 2) score = 12
            if (def.id === 'wardens' && same < 2) score = same ? 5 : 10
            if (def.id === 'gunners' && !same) score = 6
            if (def.kind !== 'camp' && camps < 5) score *= .15
          }
        }
        const slot = this.site(def, open)
        plans.push({ price: battle.buildPrice(side, def), score, reserve: cover, run: () => {
          this.did('build', def.id, battle.build(side, slot.index, def.id))
          if (slot.struct) {
            this.route(slot.struct)
            if (this.screen?.active) this.screenRoad(slot.struct)
          }
        } })
      }
    }
    // ---- raise what stands
    for (const s of built) {
      const price = battle.upgradePrice(s)
      if (price !== null && own.core.level >= coreForLevel(s.level + 1) && this.muster?.key !== s.id) {
        const worth = this.taste(s.def!.id) * (s.kind === 'camp' ? 1.05 : .8) * (open.length ? .62 : 1.25)
        plans.push({ price, score: worth * (1.15 - s.level * .12), run: () => this.did('upgrade', s.def!.id, battle.upgrade(s, s.level === MAX_LEVEL - 1 ? this.direction(s).id : undefined)) })
      }
      // The skills of a grown building, one at a time.
      if (s.path && !s.queue.length) for (const art of s.path.arts) {
        const cost = battle.artPrice(s, art.id)
        if (cost !== null) plans.push({ price: cost, score: this.taste(s.def!.id) * .72 * (open.length ? .62 : 1), run: () => this.did('art', art.id, battle.study(s, art.id)) })
      }
      if (s.kind === 'support' && !s.queue.length) {
        for (const project of battle.projects(s)) {
          if (project.after && !own.done.has(project.after) || own.core.level < (project.core ?? 1)) continue
          plans.push({ price: project.cost, score: (RESEARCH_VALUE[project.id] ?? .5) * (camps >= 3 ? 1.35 : .5) * this.emphasis(project.id), run: () => this.did('research', project.id, battle.research(s, project.id)) })
        }
        // Finished halls make room for more troops; what they taught stays.
        if (!this.wanted(s.def!) && !open.length) plans.push({ price: 0, score: .9 * this.wit + .2, run: () => this.did('demolish', s.def!.id, battle.demolish(s)) })
      }
    }
    return plans
  }
  /** Picks what a building becomes at the last level: mostly what hurts the enemy's mix, with a whim of its own. */
  private direction(s: Struct): PathDef {
    const known = this.chosen.get(s.id)
    if (known) return known
    const { battle } = this
    let air = 0, heavy = 0, light = 0, dragons = 0
    for (const o of battle.structs) {
      if (o.side === this.side || !o.def) continue
      if (o.kind === 'battery') dragons++
      if (o.kind !== 'camp') continue
      const { armor } = UNITS.find(u => u.id === o.def!.unit)!
      if (armor === 'air') air++
      else if (armor === 'heavy') heavy++
      else light++
    }
    const lean: Partial<Record<keyof Perk, number>> = { flak: air * .25 - .2, pierce: heavy * .2 - .2, sweep: light * .06, area: light * .05, chain: light * .06, blast: light * .05, burn: light * .04, screen: dragons * .15 - .25 }
    let best = pathsOf(s.def!.id)[0], top = -Infinity
    for (const path of pathsOf(s.def!.id)) {
      const keys = new Set([path.perk, ...path.arts.map(a => a.perk)].flatMap(perk => Object.keys(perk) as (keyof Perk)[]))
      const score = [...keys].reduce((sum, key) => sum + (lean[key] ?? 0) * this.wit, 0) + this.random()
      if (score > top) { top = score; best = path }
    }
    this.chosen.set(s.id, best)
    return best
  }
  /** Leans towards what beats the enemy's current mix. */
  private counter(def: BuildDef) {
    if (this.wit < .5) return 1
    const { battle } = this
    let air = 0, crowd = 0, heavy = 0
    for (const s of battle.structs) {
      if (s.side === this.side || s.kind !== 'camp') continue
      const unit = UNITS.find(u => u.id === s.def!.unit)!
      if (unit.armor === 'air') air++
      else if (unit.armor === 'heavy') heavy++
      else crowd++
    }
    if (def.unit === 'galer' || def.unit === 'gunner') return 1 + air * .3
    if (def.unit === 'bomber' || def.unit === 'colossus' || def.unit === 'magma') return .85 + crowd * .07
    if (def.unit === 'ram') return battle.structs.some(s => s.wall && s.side !== this.side) ? 1.1 : .7
    return 1 + heavy * .03
  }
  /** Short-range towers and camps go near the front, halls and nests behind them. */
  private site(def: BuildDef, open: readonly { index: number; x: number; y: number; struct: Struct | null }[]) {
    const forward = (slot: { x: number }) => this.side ? -slot.x : slot.x
    const sorted = [...open].sort((a, b) => forward(b) - forward(a))
    return def.kind === 'camp' || def.weapon?.look === 'flame' ? sorted[0] : sorted[sorted.length - 1]
  }
  private route(s: Struct) {
    const lanes = this.battle.field.lanes.length
    if (lanes < 2 || s.kind !== 'camp') return
    if (this.general && (this.transitions || this.general.style === 'feint' || this.general.style === 'rush')) { s.lane = this.focus; return }
    // Mostly the nearest road, now and then a joint thrust along one of them.
    if (this.wit > .6 && this.random() < .3) s.lane = Math.floor(this.random() * lanes)
  }
}

export interface RunResult { winner: Side | null; time: number; core: [number, number]; made: [number, number]; peak: number }
/** Plays a whole battle without drawing it. */
export function playOut(battle: Battle, generals: readonly { update(): void }[], limit = 1000, stop?: (battle: Battle) => boolean): RunResult {
  let peak = 0
  while (battle.winner === null && battle.time < limit) {
    for (const general of generals) general.update()
    battle.step()
    peak = Math.max(peak, battle.sides[0].count + battle.sides[1].count)
    if (stop?.(battle)) break
  }
  const share = (side: Side) => Math.max(0, battle.sides[side].core.hp / battle.sides[side].core.max)
  return { winner: battle.winner, time: battle.time, core: [share(0), share(1)], made: [battle.sides[0].stats.made, battle.sides[1].stats.made], peak }
}
export const researchCost = (id: string) => researchById.get(id)!.cost
