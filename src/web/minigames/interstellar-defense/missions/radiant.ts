// What the lenders of light have to settle: two errands and two trials.
import type { Escort } from '../escorts'
import { buildById, IS_MELEE, unitIndex, UNITS } from '../content'
import { LIVING, RISE, STAND } from '../crowd'
import type { Outcome, Struct } from '../engine'
import { H, W } from '../maps'
import { t } from '../types'
import { hyp } from '../vec'
import { Mission, type Choice, type Goal, type MissionDef, type Spot } from './kit'
import { budget, Rearguard, Waves, type Wave } from './waves'

// ---- 60: guided by the lighthouse -----------------------------------------------------------------
/** The way of the ship along the southern bridge, as shares of it. It starts beyond the last spot for a building and keeps to the outer
 * side, where no rock lies in its way. It is in no hurry. */
const PIER = .17, SHORE = .7, ASIDE = 6, SAILS = 60, PACE = .9, DAWN = 270, HULL = .75
/** The two broken spans, and the place whose old switchboard lights the buoy beside each of them. */
const SPANS = [{ from: .24, to: .35, place: 2 }, { from: .53, to: .64, place: 5 }] as const
/** So many seconds after a buoy has been lit the machines call up a party to put it out again, as long as the ship still needs it. */
const SEALED = 20, SEALERS = 100
/** Once a ship that waits has less than so many seconds to spare, somebody says so. */
const TIGHT = 35
const PATROLS: readonly Wave[] = [{ at: 80, road: 0, troops: budget(24, { nailer: 3, magnet: 1, shade: 2 }) }, { at: 130, road: 0, troops: budget(34, { nailer: 3, magnet: 2, saw: 3 }) }, { at: 180, road: 0, troops: budget(44, { nailer: 3, magnet: 2, saw: 2, shade: 3 }) }]
/** A hospital ship crosses two broken spans, each of them only while its buoy is lit. Whoever holds the place beside it has the light. */
class Pilotage extends Mission {
  ship: Escort | null = null
  /** The span whose dark buoy the ship is waiting for, or -1. */
  waits = -1
  readonly passed = SPANS.map(() => false)
  readonly lit = SPANS.map(() => false)
  readonly litAt = SPANS.map(() => 0)
  holed = false
  tight = false
  readonly waves = new Waves(this.battle, PATROLS)
  private get way() { return this.ship ? this.battle.escorts.way(this.ship) : PIER }
  private get hull() { return this.ship ? this.battle.escorts.health(this.ship) : 1 }
  /** Metres from where the ship is to the far pier. */
  private get metres() {
    const { field } = this.battle, { way } = this
    let sum = 0, [x, y] = field.at(way, ASIDE)
    for (let k = 1; k <= 24; k++) { const [nx, ny] = field.at(way + (SHORE - way) * k / 24, ASIDE); sum += Math.hypot(nx - x, ny - y); x = nx; y = ny }
    return sum
  }

  override before() {
    const { battle, ship } = this
    if (this.waves.step() >= 0) this.tell('wave', this.waves.next)
    SPANS.forEach(({ place }, k) => { if (this.lit[k] && !this.passed[k] && this.litAt[k] && battle.time > this.litAt[k] + SEALED) { this.litAt[k] = 0; battle.contest.send(1, place, SEALERS) } })
    if (!ship) { if (battle.time >= SAILS) { this.ship = battle.escorts.send('ferry', 0, PIER, SHORE + .02, { pace: PACE, aside: ASIDE }); if (this.ship) this.tell('sail') } return }
    if (!battle.escorts.alive(ship)) return
    // Once moored it stays where it is until the buoy is lit, however much people push past it.
    const { way } = this, k = this.waits >= 0 ? this.waits : SPANS.findIndex(({ from, to }) => way >= from && way < to), waits = k >= 0 && !this.lit[k] ? k : -1
    if (waits >= 0 && this.waits < 0) this.tell('moor', waits + 1)
    if (waits < 0 && this.waits >= 0) this.tell('go', this.waits + 1)
    this.waits = waits; ship.halt = waits >= 0
  }
  protected override judge() {
    const { battle, ship, passed } = this
    SPANS.forEach(({ place }, k) => {
      const lit = battle.contest.sites[place].owner === 0
      if (lit !== this.lit[k]) { this.lit[k] = lit; this.litAt[k] = lit ? battle.time : 0; if (!passed[k]) this.tell(lit ? 'lit' : 'dark', k + 1) }
    })
    if (ship) {
      if (!battle.escorts.alive(ship)) { this.fail('ship'); return }
      const { way, hull } = this
      SPANS.forEach(({ to }, k) => { if (!passed[k] && way >= to) { passed[k] = true; this.tell('passed', k + 1) } })
      if (!this.holed && hull < HULL) { this.holed = true; this.tell('hurt') }
      this.third = hull >= HULL
      if (way >= SHORE) { battle.escorts.take(ship); this.tell('home'); this.win(); return }
    }
    if (battle.time >= DAWN) { this.fail('late'); return }
    if (battle.ticks % 30) return
    // Once not even a free run would do, nobody has to watch the clock run out.
    const spare = this.until(DAWN) - this.metres / PACE * .96
    if (spare < 0) this.fail('late')
    else if (spare < TIGHT && this.waits >= 0 && !this.tight) { this.tight = true; this.tell('tight') }
  }
  goals(): Goal[] {
    const { ship, way, hull, waits, passed, lit } = this
    return [
      { name: t('医疗船的航程', 'The crossing of the hospital ship'), text: waits >= 0 ? t('船停着等灯，亮了接着走', 'The ship is moored and goes on once there is light') : t('医疗船驶到彼岸', 'The ship reaches the far shore'), state: waits >= 0 ? 'paused' : 'open', share: Math.max(0, Math.min(1, (way - PIER) / (SHORE - PIER))), left: this.until(DAWN), spot: ship ? 'ship' : 'pier' },
      ...SPANS.map((_, k): Goal => ({ text: passed[k] ? t(`第 ${k + 1} 段断桥已过`, `Broken span ${k + 1} is behind it`) : lit[k] ? t(`${k + 1} 号航标亮着`, `Buoy ${k + 1} is lit`) : waits === k ? t(`点亮 ${k + 1} 号航标，船在等`, `Light buoy ${k + 1}, the ship is waiting`) : t(`点亮 ${k + 1} 号航标`, `Light buoy ${k + 1}`), state: passed[k] || lit[k] ? 'done' : 'open', ...waits === k && { left: this.until(DAWN) }, spot: 'buoy' + k })),
      { text: t('到岸时船体剩 75%', 'It arrives with 75% of its hull'), state: this.state === 'achieved' ? this.third ? 'done' : 'lost' : ship && hull < HULL ? 'lost' : 'open', ...this.state === 'running' && { share: hull }, extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { field, contest, escorts }, ship, waits, passed, lit } = this, [px, py] = field.at(PIER, ASIDE + 4), [sx, sy] = field.at(SHORE, ASIDE)
    const list: Spot[] = [
      { key: 'pier', x: px, y: py, r: 3.4, look: 'pier', kind: 'way', name: t('近岸码头', 'The near pier'), note: ship ? t('船已经离港', 'The ship has left') : t(`${Math.ceil(this.until(SAILS))} 秒后离港`, `It leaves in ${Math.ceil(this.until(SAILS))} s`), state: ship ? 'done' : 'active' },
      { key: 'shore', x: sx, y: sy, r: 3.4, look: 'pier', kind: 'way', name: t('彼岸码头', 'The far pier'), note: t('船开到这里就算到岸', 'This is where the ship has to come'), state: 'active' },
    ]
    SPANS.forEach(({ from, to, place }, k) => {
      const { def } = contest.sites[place], [bx, by] = field.at(from, -9), [dx, dy] = field.at((from + to) / 2, ASIDE)
      list.push(
        { key: 'span' + k, x: dx, y: dy, r: 9, kind: 'danger', name: t(`第 ${k + 1} 段断桥`, `Broken span ${k + 1}`), note: passed[k] ? t('船已经过去了', 'The ship is past it') : lit[k] ? t('航标亮着，船可以过', 'Its buoy is lit, the ship can cross') : t('航标不亮，船到这里就停下来等', 'Without its buoy the ship stops here and waits'), state: passed[k] ? 'done' : waits === k ? 'active' : 'idle' },
        { key: 'buoy' + k, x: bx, y: by, r: 2, look: 'buoy', kind: 'lamp', site: place, name: t(`${k + 1} 号航标`, `Buoy ${k + 1}`), note: t(`占着旁边的${def.name.zh}，它就亮`, `Lit as long as we hold the ${def.name.en.toLowerCase()} beside it`), state: !lit[k] ? 'idle' : passed[k] ? 'done' : 'active' })
    })
    if (ship && escorts.alive(ship)) {
      const [x, y] = this.spotOf(ship), seconds = Math.ceil(this.metres / PACE)
      list.push({ key: 'ship', x, y, r: 3, kind: 'guard', name: t('医疗船', 'Hospital ship'), note: waits >= 0 ? t(`停着等 ${waits + 1} 号航标，之后还要走 ${seconds} 秒`, `Moored until buoy ${waits + 1} is lit, then ${seconds} s to go`) : t(`顺利的话 ${seconds} 秒后到岸`, `${seconds} s to the far shore if nothing stops it`), share: this.hull, state: waits >= 0 ? 'idle' : 'active', body: ship.i })
    }
    return list
  }
}

// ---- 61: the zero on the IOU ----------------------------------------------------------------------
/** The star well on our side of the causeway, by its number on this layout. */
const WELL = 1, SECOND = 30
/** In steps of the battle, so not a single one is lost to rounding: how long the well has to be ours in all, and what one delivery of light takes. */
const FILL = 60 * SECOND, LOAD = 20 * SECOND
const CLOSING = 240, EARLY = 180
/** Everybody within this many metres of a shelter gets this share of his health back when it is lit, so it matters who gets the light first. */
const GLOW = 14, SOLACE = .5
const SHELTERS = [
  { way: .22, aside: -13, name: t('堤头避难站', 'Near shelter'), at: t('堤头', 'near') },
  { way: .4, aside: -13, name: t('堤中避难站', 'Middle shelter'), at: t('堤中', 'middle') },
  { way: .55, aside: 12, name: t('堤尾避难站', 'Far shelter'), at: t('堤尾', 'far') },
] as const
/** When the keepers call up a party to take their well back, in seconds, and how strong it is. */
const CLAIMS = [{ at: 25, force: 100 }, { at: 80, force: 100 }, { at: 135, force: 200 }] as const
/** Three shelters on the causeway need light. The well gives one load for every twenty seconds it is ours, and the player says who gets it. */
class Repayment extends Mission {
  /** Steps the well has been ours, all in all, up to what is needed. */
  filled = 0
  ours = false
  claims = 0
  /** Step at which each shelter got its light, or 0. */
  readonly lamps = SHELTERS.map(() => 0)
  private get sent() { return this.lamps.filter(Boolean).length }
  private get loads() { return Math.floor(this.filled / LOAD) - this.sent }

  override before() {
    const { battle } = this, claim = CLAIMS[this.claims]
    if (claim && battle.time >= claim.at) { this.claims++; battle.contest.send(1, WELL, claim.force) }
  }
  override act(act: string, a = -1): Outcome {
    const shelter = SHELTERS[a]
    if (act !== 'light' || !shelter) return 'unknown'
    if (this.lamps[a]) return 'done'
    if (this.loads < 1) return 'cooling'
    const { crowd, field, ticks } = this.battle, [x, y] = field.at(shelter.way, shelter.aside)
    this.lamps[a] = Math.max(1, ticks)
    for (const j of [...crowd.friends(0, x, y, GLOW)]) if (crowd.hp[j] < crowd.max[j]) crowd.mend(j, crowd.max[j] * SOLACE)
    this.tell('light', this.sent)
    return null
  }
  protected override judge() {
    const { battle } = this, ours = battle.contest.sites[WELL].owner === 0
    if (ours !== this.ours) { this.ours = ours; this.tell(ours ? 'well' : 'cut') }
    if (ours && this.filled < FILL) { this.filled++; if (this.filled % LOAD === 0) this.tell('load', this.filled / LOAD) }
    if (this.sent === SHELTERS.length) { this.third = battle.time <= EARLY; this.win(); return }
    if (battle.time >= CLOSING || (FILL - this.filled) / SECOND > this.until(CLOSING)) this.fail(this.filled < FILL ? 'late' : 'unsent')
  }
  goals(): Goal[] {
    const { battle: { time }, filled, ours, sent, loads } = this
    return [
      { name: t('占住星能井，累计 60 秒', 'Hold the star well for 60 s in all'), text: filled >= FILL ? t('井里的光已经攒够', 'The well has given enough light') : ours || !filled ? t('占住星能井，累计 60 秒', 'Hold the star well for 60 s in all') : t(`夺回星能井，攒下的 ${Math.floor(filled / SECOND)} 秒还算数`, `Take the star well back. The ${Math.floor(filled / SECOND)} s so far still count`), state: filled >= FILL ? 'done' : 'open', share: filled / FILL, left: this.until(CLOSING), spot: 'well' },
      { name: t('避难站亮灯', 'Light the shelters'), text: loads > 0 ? t(`避难站亮灯，手里有 ${loads} 份光`, `Light the shelters, ${loads} load${loads > 1 ? 's' : ''} in hand`) : t('避难站亮灯', 'Light the shelters'), state: 'open', done: sent, of: SHELTERS.length, ...filled >= FILL && { left: this.until(CLOSING) } },
      { text: t('3:00 前三站都亮', 'All three are lit before 3:00'), state: time > EARLY ? 'lost' : 'open', left: this.until(EARLY), extra: true },
    ]
  }
  override choices(): Choice[] {
    const ready = this.loads > 0
    return SHELTERS.map((shelter, a) => ({ act: 'light', a, name: t(`送往${shelter.at.zh}`, `Light the ${shelter.at.en} one`), tip: this.lamps[a] ? t('这一站已经亮了', 'This one is lit already') : t('把一份光送到这一站。附近的伤员立刻恢复一半生命。', 'Sends one load of light there. Every wounded soldier near it gets half his health back at once.'), ready: ready && !this.lamps[a], done: !!this.lamps[a] }))
  }
  override spots(): Spot[] {
    const { battle: { field, contest }, ours, filled, lamps, loads } = this, { x, y } = contest.sites[WELL]
    return [
      { key: 'well', x, y, r: 6.5, kind: 'take', site: WELL, name: t('星能井', 'Star well'), note: filled >= FILL ? t('三份光都攒够了', 'All three loads are filled') : ours ? t(`再占 ${Math.ceil((LOAD - filled % LOAD) / SECOND)} 秒，又攒满一份光`, `${Math.ceil((LOAD - filled % LOAD) / SECOND)} s more for the next load of light`) : t('占住它才会出光，丢了只是暂停', 'It gives light while it is ours. Losing it only pauses that'), share: filled / FILL, state: filled >= FILL ? 'done' : ours ? 'active' : 'idle' },
      ...SHELTERS.map(({ way, aside, name }, a): Spot => { const [sx, sy] = field.at(way, aside), lit = lamps[a] > 0; return { key: 'shelter' + a, x: sx, y: sy, r: 2.8, look: 'refuge', kind: 'lamp', name, note: lit ? t('灯亮着', 'Its lamp is lit') : t('里面还黑着', 'Still dark inside'), state: lit ? 'done' : loads > 0 ? 'active' : 'idle', act: { act: 'light', a, name: t('送光', 'Send light'), ready: loads > 0 && !lit } } }),
    ]
  }
}

// ---- 70: mirrors have a back ----------------------------------------------------------------------
/** The old lighthouse stands on the first bridge, right in front of the base, and has to do so until the end of the watch. */
const LIGHT = { way: .17, hp: 9000, r: 2.8 } as const, WATCHED = 210, MIRRORS = 10
/** Enemies this close to it, in metres, call the men of the line back. */
const NEAR = 16
/** Nailers come over the bridges, and in between shades drop out of the dark beside the lighthouse: first on one side of the bridge, then on the other. */
const NAILS: readonly Wave[] = [{ at: 16, road: 0, troops: budget(30, { nailer: 5, magnet: 1 }) }, { at: 76, road: 0, troops: budget(80, { nailer: 5, magnet: 2 }) }, { at: 136, road: 0, troops: budget(125, { nailer: 5, magnet: 2 }) }]
const BLADES = [{ at: 50, aside: 9, heads: 5 }, { at: 110, aside: -9, heads: 9 }, { at: 170, aside: 9, heads: 15 }] as const
/** The brink flickers so many seconds before they are there. */
const FLICKER = 7, KNEEL = 1.8
const MIRROR = unitIndex.get('mirror')!, SHADE = unitIndex.get('shade')!
class SecondWatch extends Mission {
  tower = -1
  sentBack = 0
  /** Whether a hand, a blade or a saw has ever touched the lighthouse. */
  touched = false
  half = false
  readonly nails = new Waves(this.battle, NAILS)
  readonly rear = new Rearguard(this.battle)
  blades = 0
  warned = 0
  /** Where the next shades will land. */
  private landing(k: number): [number, number] { const { field } = this.battle; return field.at(LIGHT.way, BLADES[k].aside) }
  override open() { const { battle } = this, [x, y] = battle.field.at(LIGHT.way); this.tower = battle.erect(0, 'lighthouse', x, y, LIGHT.r, LIGHT.hp, { frail: true }).id }
  override before() {
    const { battle } = this, blade = BLADES[this.blades]
    if (this.nails.step() >= 0) this.tell('nails', this.nails.next)
    // Some men come back as soon as the brink flickers, and later whenever somebody gets near the lighthouse.
    this.rear.step(road => { const tower = this.struct(this.tower); return road || !tower ? null : blade && this.warned > this.blades ? blade.heads * UNITS[SHADE].power : this.within(1, tower.x, tower.y, NEAR) ? 0 : null })
    if (!blade) return
    if (this.warned === this.blades && battle.time >= blade.at - FLICKER) { this.warned++; this.tell('flicker', this.warned) }
    if (battle.time < blade.at) return
    const [x, y] = this.landing(this.blades++)
    battle.deploy(1, [{ unit: 'shade', count: blade.heads }], x, y, 2, 'task', 'flank')
    // They land on one knee and need a moment to get up: time for whoever has been waiting for them.
    const { crowd } = battle
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1 && crowd.type[i] === SHADE && hyp(crowd.x[i] - x, crowd.y[i] - y) < 3 && crowd.act[i] === STAND) crowd.enter(i, RISE, KNEEL)
    this.tell('blades', this.blades)
  }
  override reflected(j: number) {
    const { crowd } = this.battle
    if (crowd.side[j] || crowd.type[j] !== MIRROR) return
    this.sentBack++
    if (this.sentBack === 1 || this.sentBack === MIRRORS) this.tell('mirror', this.sentBack)
  }
  override struck(s: Struct, _amount: number, by: number, type: number) {
    if (s.id !== this.tower || by !== 1) return
    if (!this.touched && type >= 0 && IS_MELEE[type]) { this.touched = true; this.tell('touched') }
    if (!this.half && s.hp < s.max / 2) { this.half = true; this.tell('half') }
  }
  protected override judge() {
    this.third = !this.touched
    if (!this.struct(this.tower)) this.fail('lighthouse')
    else if (this.battle.time >= WATCHED) if (this.sentBack >= MIRRORS) this.win(); else this.fail('mirrors')
  }
  goals(): Goal[] {
    const { sentBack, touched, tower, nails: { coming } } = this
    return [
      { text: t('守住旧灯塔', 'Keep the old lighthouse standing'), state: 'open', share: this.health(tower), left: this.until(WATCHED), keep: true, spot: 'tower' },
      { text: t('镜盾卫弹回射来的钢钉', 'Mirror guards send nails back'), state: sentBack >= MIRRORS ? 'done' : 'open', done: Math.min(sentBack, MIRRORS), of: MIRRORS },
      ...coming ? [{ text: t('下一队射钉机出发', 'More nailers set out'), state: 'open' as const, left: this.until(coming.at) }] : [],
      { text: t('灯塔没挨过近身一击', 'No blow at close quarters reaches it'), state: touched ? 'lost' : 'open', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle, tower, blades, warned } = this, [x, y] = battle.field.at(LIGHT.way), blade = BLADES[blades]
    const list: Spot[] = [{ key: 'tower', x, y, r: LIGHT.r, kind: 'guard', name: t('旧灯塔', 'The old lighthouse'), note: this.touched ? t('墙上已经有一道刀口', 'There is a cut in its wall by now') : t('重新盖的不算，只有这一座', 'Only this one counts, no other can take its place'), share: this.health(tower), state: 'active', struct: tower }]
    if (blade && warned > blades) { const [fx, fy] = this.landing(blades), left = this.until(blade.at); list.push({ key: 'flank', x: fx, y: fy, r: 4, kind: 'danger', name: t('桥边在闪', 'The brink flickers'), note: t(`${Math.ceil(left)} 秒后有影刃落在这里`, `Shades land here in ${Math.ceil(left)} s`), share: 1 - left / FLICKER, state: 'active' }) }
    return list
  }
}

// ---- 71: the sunships come home -------------------------------------------------------------------
/** Where the pier is at which the two marked ships lie, one on each side of it, and the line behind which they are home, as shares of the way. It lies beside the base at the
 * very edge: any further up the road, and rockets of the first skirmish reach a ship before anybody can do something about it. */
const PIERHEAD = { way: .09, aside: -19 } as const, BERTHS = [{ way: .055, aside: -19 }, { way: .125, aside: -19 }] as const, HOME = .62, CURFEW = 240
/** They leave when the player gives the word, or by themselves at the latest. Years on patrol have made them sturdier than the ships our hangars build: such a share of an
 * ordinary one's strength, or the first volley of a rack would settle it. */
const LEAVES = [130, 170] as const, STURDY = 2.5
/** The two marked racks and when they stand: the second comes with fresh crews once the first has had its say. */
const RACKS = [{ at: 0, way: .52, aside: -11, level: 1 }, { at: 85, way: .66, aside: 11, level: 2 }] as const
const CREWS: readonly Wave[] = [{ at: 20, troops: budget(20, { rocketeer: 3, aegis: 1 }) }, { at: 85, troops: budget(40, { rocketeer: 4, aegis: 2 }) }, { at: 150, troops: budget(60, { rocketeer: 3, aegis: 2, trooper: 2 }) }]
const FLAK = buildById.get('flak')!
class Homecoming extends Mission {
  /** The marked racks by their numbers as buildings: 0 before they stand, -1 once they are gone. */
  readonly racks = RACKS.map(() => 0)
  /** The marked ships: their bodies, for good. As long as they are moored they do nothing, and can be shot at like everybody else. */
  readonly ships: { i: number; id: number; state: 'moored' | 'flying' | 'home' | 'lost' }[] = LEAVES.map(() => ({ i: -1, id: 0, state: 'moored' }))
  readonly crews = new Waves(this.battle, CREWS)
  /** The player does not want to wait for the other ship. */
  leaving = false
  private get down() { return this.racks.filter(id => id < 0).length }
  private count(state: string) { return this.ships.filter(ship => ship.state === state).length }
  /** Whether the task is done, whatever becomes of the other ship. */
  private get enough() { return this.down === 2 && this.count('home') > 0 }
  private whole({ i, id }: { i: number; id: number }) { const { crowd } = this.battle; return i >= 0 && crowd.alive[i] === LIVING && crowd.idOf(i) === id }

  override open() {
    const { battle: { crowd, escorts, field } } = this
    BERTHS.forEach(({ way, aside }, k) => {
      const moored = escorts.send('sunship', 0, field.at(way, aside), way, { halt: true })
      if (!moored) return
      const { i, id } = moored
      crowd.hp[i] = crowd.max[i] *= STURDY
      Object.assign(this.ships[k], { i, id })
    })
  }
  override before() {
    const { battle } = this
    if (this.crews.step() >= 0) this.tell('crews', this.crews.next)
    RACKS.forEach(({ at, way, aside, level }, k) => {
      if (this.racks[k] || battle.time < at) return
      const [x, y] = battle.field.at(way, aside)
      this.racks[k] = battle.place(1, FLAK, x, y, level).id
      this.tell('rack', k + 1)
    })
    LEAVES.forEach((at, k) => { if (this.ships[k].state === 'moored' && battle.time >= at) this.launch(k) })
  }
  /** From now on it is a ship of the army like any other. */
  private launch(k: number) {
    const { battle, battle: { crowd, escorts } } = this, ship = this.ships[k]
    if (!this.whole(ship)) return
    escorts.list = escorts.list.filter(o => o.i !== ship.i); crowd.toFront(ship.i)
    ship.state = 'flying'
    battle.sides[0].stats.made++; battle.witness?.group('task', 0, [ship.i], -1, 'ship')
    this.tell('launch', k + 1)
  }
  override act(act: string, a = -1): Outcome {
    if (act === 'leave') { if (!this.enough) return 'after'; this.leaving = true; return null }
    if (act !== 'launch' || !this.ships[a]) return 'unknown'
    if (this.ships[a].state !== 'moored') return 'done'
    this.launch(a)
    return null
  }
  protected override judge() {
    const { battle } = this, { crowd, field } = battle
    this.racks.forEach((id, k) => { if (id > 0 && !battle.structById(id)) { this.racks[k] = -1; this.tell('silent', this.down) } })
    for (const ship of this.ships) if (ship.state === 'moored' || ship.state === 'flying') {
      if (!this.whole(ship)) { ship.state = 'lost'; this.tell('lost', this.count('lost')) }
      else if (ship.state === 'flying' && field.way[Math.max(0, Math.min(H - 1, crowd.y[ship.i] | 0)) * W + Math.max(0, Math.min(W - 1, crowd.x[ship.i] | 0))] >= HOME) { ship.state = 'home'; this.tell('home', this.count('home')) }
    }
    const home = this.count('home'), lost = this.count('lost')
    this.third = home === 2
    if (lost === 2) this.fail('ships')
    // Whoever has one of them home may wait for the other as long as it is on its way, or leave it at that.
    else if (this.enough && (home + lost === 2 || this.leaving)) this.win()
    else if (battle.time >= CURFEW) if (this.enough) this.win(); else this.fail(home ? 'racks' : 'late')
  }
  goals(): Goal[] {
    const { down, racks, crews: { coming } } = this, home = this.count('home'), lost = this.count('lost')
    return [
      { text: t('拆掉带标记的防空架', 'Destroy the marked missile racks'), state: down === 2 ? 'done' : 'open', done: down, of: 2, left: this.until(CURFEW), spot: 'rack' + (racks[0] < 0 ? 1 : 0) },
      { text: t('带标记的日轮舰归港', 'Marked sunships come home'), state: home ? 'done' : 'open', done: Math.min(1, home), of: 1, left: this.until(CURFEW), spot: 'home' },
      ...coming && !this.enough ? [{ text: t('下一批卫队出发', 'More keepers set out'), state: 'open' as const, left: this.until(coming.at) }] : [],
      { text: this.enough && !lost && home < 2 ? t('等另一艘归港，或者现在收工', 'Wait for the other one, or leave it at that') : t('两艘都归港', 'Both of them come home'), state: lost ? 'lost' : home === 2 ? 'done' : 'open', ...this.enough && { left: this.until(CURFEW) }, extra: true },
    ]
  }
  override choices(): Choice[] {
    const leave: Choice[] = this.enough ? [{ act: 'leave', name: t('收工', 'Leave it at that'), tip: t('一艘到家，防空架也拆了，任务已经完成。不等另一艘的话，就没有第三颗星。', 'One of them is home and the racks are gone, so the task is done. Without the other one there is no third star.'), ready: !this.leaving }] : []
    return [...leave, ...this.ships.map(({ state }, a): Choice => ({ act: 'launch', a, name: t(`${a + 1} 号舰起航`, `Launch ship ${a + 1}`), tip: state === 'lost' ? t('它已经坠毁了', 'It has been shot down') : state === 'moored' ? t(`现在就让它起航。不下令的话，${Math.ceil(this.until(LEAVES[a]))} 秒后它自己走。`, `Lets it cast off now. Without an order it leaves by itself in ${Math.ceil(this.until(LEAVES[a]))} s.`) : t('它已经走了', 'It has left'), ready: state === 'moored', done: state !== 'moored' }))]
  }
  override spots(): Spot[] {
    const { battle, racks, ships } = this, { field, crowd } = battle, [hx, hy] = field.at(HOME), [ax, ay] = field.at(HOME - .03), [bx, by] = field.at(HOME + .03), [mx, my] = field.at(PIERHEAD.way, PIERHEAD.aside)
    const list: Spot[] = [
      { key: 'harbour', x: mx, y: my, r: 3.4, look: 'pier', kind: 'way', name: t('锚地', 'The mooring'), note: t('两艘日轮舰停在这里等着起航', 'The two sunships wait here for the word'), state: ships.some(ship => ship.state === 'moored') ? 'active' : 'done' },
      { key: 'home', x: hx, y: hy, r: field.half[0], line: Math.atan2(by - ay, bx - ax), kind: 'way', name: t('归港线', 'The harbour line'), note: t('飞过这条线就算归港', 'Whoever flies past it is home'), state: this.count('home') ? 'done' : 'active' },
    ]
    RACKS.forEach(({ at, way, aside }, k) => {
      const s = racks[k] > 0 ? battle.structById(racks[k]) : undefined, [x, y] = s ? [s.x, s.y] : field.at(way, aside)
      if (racks[k] >= 0) list.push({ key: 'rack' + k, x, y, r: 2, kind: s ? 'target' : 'danger', name: t(`${k + 1} 号防空架`, `Missile rack ${k + 1}`), note: s ? t('专打天上的，先把它拆掉', 'It only shoots at the sky. It has to go first') : t(`${Math.ceil(this.until(at))} 秒后架到这里`, `Goes up here in ${Math.ceil(this.until(at))} s`), share: s ? s.hp / s.max : 0, state: s ? 'active' : 'idle', struct: s?.id })
    })
    ships.forEach((ship, k) => {
      const moored = ship.state === 'moored'
      if (!moored && ship.state !== 'flying' || !this.whole(ship)) return
      list.push({ key: 'ship' + k, x: crowd.x[ship.i], y: crowd.y[ship.i], r: 2.4, kind: 'guard', name: t(`${k + 1} 号日轮舰`, `Sunship ${k + 1}`), note: moored ? t(`停着等起航，${Math.ceil(this.until(LEAVES[k]))} 秒后自己走`, `Waits for the word and leaves by itself in ${Math.ceil(this.until(LEAVES[k]))} s`) : t('跟着大军往归港线飞', 'Flies with the army towards the harbour line'), share: crowd.hp[ship.i] / crowd.max[ship.i], state: moored ? 'idle' : 'active', body: ship.i, ...moored && { act: { act: 'launch', a: k, name: t('起航', 'Cast off'), ready: true } } })
    })
    return list
  }
}

export const RADIANT: readonly MissionDef[] = [
  { n: 60, kind: 'side', race: 'radiant', foe: 'dark', name: t('灯塔引航', 'Guided by the Lighthouse'), limit: DAWN, seed: 6060,
    story: t('一艘医疗船要穿过碎环群岛。两段断桥上的航标都黑着，配电箱在桥边的旧据点里，暗械正挨个给它们贴封条。', 'A hospital ship has to cross the shattered ring. The buoys on two broken spans are dark, their fuse boxes sit in old outposts beside the bridge, and the machines are busy sealing them one by one.'),
    goal: t('4:30 内让医疗船驶到彼岸', 'The hospital ship reaches the far shore within 4:30'), rule: t('占下前线传送门，一号航标就亮；占下回收场，二号就亮。航标一灭，船就停在桥边等。船沉了就失败。对面的裂隙打不坏。', 'Holding the front gate lights buoy one, holding the salvage yard lights buoy two. When a buoy goes dark the ship moors and waits. If it sinks, the task is lost. The rift on the far side cannot be destroyed.'), third: t('到岸时船体至少剩 75%', 'It arrives with at least 75% of its hull'),
    config: { map: 'shards', layout: 18, rift: true, line: .74, briefed: true, closed: ['giants', 'beam', 'dome', 'doom', 'bastion', 'vortex'], sides: [
      { race: 'radiant', gold: 460, eco: 1, core: 2, ready: [{ role: 'line', crew: 'archers' }, { role: 'assault', crew: 'dancers' }, { role: 'rapid' }] },
      { race: 'dark', gold: 300, eco: .5, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'assault', crew: 'saws' }] }] },
    leads: [{ side: 1, wit: .45, doctrine: 'reach', fond: ['nailers', 'shades'] }],
    make: run => new Pilotage(run),
    ends: { done: t('医疗船到岸，十九位病人一位不少', 'The hospital ship is in, and all nineteen patients with it'), ship: t('医疗船沉在断桥边', 'The hospital ship went down beside the broken bridge'), late: t('天亮前船来不及到岸了', 'The ship could no longer make it before dawn') } },
  { n: 61, kind: 'side', race: 'radiant', foe: 'human', name: t('借条上的零', 'The Zero on the IOU'), limit: CLOSING, seed: 6161,
    story: t('长堤上有三座避难站，停电以后一直黑着。隔壁的星能井归卫队管，他们说得先补齐手续才能送电。', 'Three shelters on the causeway have been dark since the power went. The star well next door belongs to the keepers, who say that nothing flows before the paperwork is complete.'),
    goal: t('4:00 内占住星能井累计 60 秒，给三座避难站各送一次光', 'Within 4:00, hold the star well for 60 s in all and light each of the three shelters once'), rule: t('井每占 20 秒攒一份光，送给谁由你选，附近的伤员也跟着恢复。井丢了只是暂停，攒下的光还在。对面的裂隙打不坏。', 'Every 20 s at the well fill one load of light. You choose who gets it, and the wounded nearby recover with it. Losing the well only pauses that, the light stays. The rift on the far side cannot be destroyed.'), third: t('3:00 前三站都亮', 'All three are lit before 3:00'),
    config: { map: 'causeway', layout: 8, rift: true, line: .74, briefed: true, closed: ['doom'], sides: [
      { race: 'radiant', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'archers' }, { role: 'assault', crew: 'dancers' }] },
      { race: 'human', gold: 340, eco: .6, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'hammers' }] }] },
    leads: [{ side: 1, wit: .48, doctrine: 'steel', fond: ['rifles', 'tanks'] }],
    make: run => new Repayment(run),
    ends: { done: t('三座避难站都亮了，利息是零', 'All three shelters are lit, and the interest is zero'), late: t('时间不够攒满三份光了', 'There was not enough time left for three loads of light'), unsent: t('光攒够了，还有避难站没送到', 'There was enough light, but a shelter never got its share') } },
  { n: 70, kind: 'trial', race: 'radiant', foe: 'dark', name: t('镜子有背面', 'Mirrors Have a Back'), limit: WATCHED, seed: 7070,
    story: t('群岛的桥头立着一座旧灯塔。暗械说它没有检修记录，得拆。射钉机从桥上来，影刃从桥边来。', 'An old lighthouse stands at the head of the bridge. It has no service record, say the machines, so down it must come. The nailers take the bridge, the shades take the brink.'),
    goal: t('守住旧灯塔 3:30，镜盾卫弹回至少 10 发', 'Keep the old lighthouse for 3:30, and have mirror guards send at least 10 shots back'), rule: t('灯塔倒了就失败，重新盖的不算。只有带镜盾卫的编队能把钢钉弹回去。影刃落地前，桥边会闪几秒。对面的裂隙打不坏。', 'If the lighthouse falls, the task is lost, and no other can take its place. Only squads with mirror guards send nails back. The brink flickers for some seconds before shades land. The rift on the far side cannot be destroyed.'), third: t('灯塔没挨过近身一击', 'No blow at close quarters ever reaches the lighthouse'),
    config: { map: 'shards', layout: 23, rift: true, line: .7, briefed: true, sides: [
      { race: 'radiant', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'archers' }, { role: 'rapid' }] },
      { race: 'dark', gold: 180, eco: .76, core: 2, ready: [{ role: 'line', crew: 'nailers' }] }] },
    // No ambush of its own: whoever turns up behind the line has made the brink flicker first.
    leads: [{ side: 1, wit: .75, doctrine: 'even', fond: ['nailers', 'shades'], duties: { base: true, sites: true, tactics: false, crews: true } }],
    make: run => new SecondWatch(run),
    ends: { done: t('灯塔还亮着，背后也有人站岗了', 'The lighthouse still burns, and somebody watches its back'), lighthouse: t('旧灯塔倒了', 'The old lighthouse has fallen'), mirrors: t('灯塔还在，弹回去的钢钉却不够十发', 'The lighthouse stands, but fewer than ten nails were sent back') } },
  { n: 71, kind: 'trial', race: 'radiant', foe: 'human', name: t('日轮归港', 'The Sunships Come Home'), limit: CURFEW, seed: 7171,
    story: t('两艘巡航多年的日轮舰要回港，航线正好从长堤上空过。卫队不认得它们，把防空架一批批推上了堤。', 'Two sunships are coming home after years on patrol, and their course leads right over the causeway. The keepers do not know them and roll out one rack of missiles after the other.'),
    goal: t('4:00 内拆掉两座带标记的防空架，至少让一艘带标记的日轮舰飞过归港线', 'Within 4:00, destroy both marked missile racks and bring at least one marked sunship past the harbour line'), rule: t('什么时候起航由你下令，不下令到点自己走。起航以后它们跟着大军飞，不听单独指挥。两艘都坠毁就失败，停在锚地时也会挨打。对面的裂隙打不坏。', 'You give the word to cast off; without it they leave when their time has come. From then on they fly with the army and take no orders of their own. If both are shot down, the task is lost, and they can be hit at the mooring as well. The rift on the far side cannot be destroyed.'), third: t('两艘都归港', 'Both of them come home'),
    config: { map: 'causeway', layout: 9, rift: true, line: .74, briefed: true, sides: [
      { race: 'radiant', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'archers' }, { role: 'assault', crew: 'discs' }, { role: 'rapid' }] },
      { race: 'human', gold: 320, eco: .95, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'rockets' }] }] },
    leads: [{ side: 1, wit: .65, doctrine: 'steel', fond: ['rockets', 'swifts'] }],
    make: run => new Homecoming(run),
    ends: { done: t('日轮舰归港，防空架都拆了', 'The sunships are home, and the racks are gone'), ships: t('两艘日轮舰都坠毁了', 'Both sunships were shot down'), racks: t('日轮舰归港了，防空架还立着', 'A sunship came home, but a rack was still standing'), late: t('宵禁前没有一艘归港', 'No ship was home before the curfew') } },
]
