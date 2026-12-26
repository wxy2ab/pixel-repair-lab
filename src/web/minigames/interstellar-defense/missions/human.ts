// What the keepers of the gate have found and lost: two errands and two trials.
import { LIVING } from '../crowd'
import type { Struct } from '../engine'
import type { Escort } from '../escorts'
import type { Dome } from '../fields'
import { FAST_SWEEP, SWEEP } from '../radar'
import { THINGS } from '../things'
import { t, type Owner, type Side } from '../types'
import { TACTIC, type Coming } from '../witness'
import { Mission, type Goal, type MissionDef, type Spot } from './kit'
import { budget, Waves, type Wave } from './waves'

// ---- 56: the late shuttles ------------------------------------------------------------------------
const DEPOT = .5, STATION = .1, DEPARTS = [50, 100, 150] as const, NIGHT = 240
/** Whoever leaves the road to itself loses the shuttles to these: each of them is on the causeway when a shuttle is. */
const RUSH: readonly Wave[] = [{ at: 34, troops: budget(24, { stinger: 3, mantis: 2 }) }, { at: 84, troops: budget(56, { stinger: 3, mantis: 2, shellback: 2 }) }, { at: 134, troops: budget(110, { stinger: 3, mantis: 3, popper: 2 }) }]
/** Three shuttles with the next shift leave a siding on the causeway one after the other. At least two of them have to reach the station in time. */
class LateShuttles extends Mission {
  readonly cars: { escort: Escort | null; state: 'waiting' | 'driving' | 'home' | 'lost'; hurt: boolean }[] = DEPARTS.map(() => ({ escort: null, state: 'waiting', hurt: false }))
  readonly waves = new Waves(this.battle, RUSH)
  private get home() { return this.cars.filter(car => car.state === 'home').length }
  private get lost() { return this.cars.filter(car => car.state === 'lost').length }

  override before() {
    if (this.waves.step() >= 0) this.tell('wave', this.waves.next)
    this.cars.forEach((car, k) => {
      if (car.state !== 'waiting' || this.battle.time < DEPARTS[k]) return
      car.escort = this.battle.escorts.send('shuttle', 0, DEPOT, STATION, { aside: [-2, 2, 0][k], pace: 1.9 })
      if (car.escort) { car.state = 'driving'; this.tell('depart', k + 1) }
    })
  }
  protected override judge() {
    const { escorts } = this.battle
    for (const car of this.cars) {
      if (car.state !== 'driving' || !car.escort) continue
      if (!escorts.alive(car.escort)) { car.state = 'lost'; this.tell('lost', this.lost); continue }
      if (!car.hurt && escorts.health(car.escort) < .6) { car.hurt = true; this.tell('hurt') }
      if (escorts.way(car.escort) <= STATION + .02) { escorts.take(car.escort); car.state = 'home'; this.tell('home', this.home) }
    }
    this.third = this.home === 3
    if (this.lost > 1) this.fail('shuttles')
    // Whoever has two of them home waits for the last one: it may still make it.
    else if (this.home > 1 && this.home + this.lost === 3) this.win()
    else if (this.battle.time >= NIGHT) if (this.home > 1) this.win(); else this.fail('late')
  }
  goals(): Goal[] {
    const { battle: { time }, home, lost } = this, next = DEPARTS.findIndex((at, k) => this.cars[k].state === 'waiting' && at > time)
    return [
      { text: t('接班车抵站', 'Shuttles at the station'), state: home > 1 ? 'done' : 'open', done: home, of: 2, left: this.until(NIGHT), spot: 'station' },
      ...next >= 0 ? [{ text: t(`第 ${next + 1} 辆发车`, `Shuttle ${next + 1} departs`), state: 'open' as const, left: this.until(DEPARTS[next]), spot: 'depot' }] : [],
      { text: t('三辆全到', 'All three arrive'), state: lost ? 'lost' : home === 3 ? 'done' : 'open', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { field, escorts }, cars, home } = this, [dx, dy] = field.at(DEPOT), [sx, sy] = field.at(STATION)
    return [
      { key: 'depot', x: dx, y: dy, r: 3, look: 'siding', kind: 'way', name: t('岔道口', 'The siding'), note: t('接班车从这里开出来', 'The shuttles come out here'), state: this.cars.some(car => car.state === 'waiting') ? 'active' : 'done' },
      { key: 'station', x: sx, y: sy, r: 3, look: 'station', kind: 'way', name: t('岗亭站', 'Gatehouse station'), note: home ? t(`已经到了 ${home} 辆`, `${home} of ${cars.length} are here`) : t('开到这里就算抵站', 'This is as far as they have to come'), share: home / cars.length, state: 'active' },
      ...this.cars.flatMap((car, k): Spot[] => {
        if (car.state !== 'driving' || !car.escort) return []
        const [x, y] = this.spotOf(car.escort)
        return [{ key: 'car' + k, x, y, r: 2.4, kind: 'guard', name: t(`接班车 ${k + 1} 号`, `Shuttle ${k + 1}`), share: escorts.health(car.escort), state: 'active', body: car.escort.i }]
      }),
    ]
  }
}

// ---- 57: a letter from the blind spot --------------------------------------------------------------
/** The places beside the two masts that have fallen silent, in the order in which the signal has to travel. */
const MASTS = [3, 2] as const, SILENCE = 210
/** The place in the corner that no radar sees. Everybody with pliers comes out of there: from their own gate they would only run into the armies. */
const BLIND = 0
/** Whoever is about to take a mast has a gang with pliers after him. Once the first mast works again, one more comes to cut it off for good. If that one is any stronger, it mostly stops the party for the second mast, which crosses its way. */
const GANGS: readonly Wave[] = [{ at: 0, site: MASTS[0], troops: budget(30, { nailer: 3, saw: 1 }) }, { at: 0, site: MASTS[1], troops: budget(40, { nailer: 3, magnet: 1, saw: 1 }) }, { at: 0, site: MASTS[0], troops: budget(60, { nailer: 2, magnet: 1, saw: 2 }) }]
/** Seconds between the moment the first mast answers and the last gang. */
const GRUDGE = 8
/** Two relays have to be taken one after the other, and each held until the radar has gone round once from beginning to end. */
class BlindSpot extends Mission {
  /** Since when each of them has been in own hands without a break, or -1; whether the signal has gone through it; whether its gang has set out. */
  readonly masts = MASTS.map(site => ({ site, since: -1, through: false, chased: false }))
  /** When the last mast answered, whether the first one has been lost after that, and how often a round has been broken off. */
  passed = 0; cut = false; broken = 0
  /** When the last gang sets out, or -1. */
  grudge = -1
  readonly waves = new Waves(this.battle, [])
  /** Everybody with pliers, for good (`crowd.idOf`), by their number in `GANGS`, and which mast they are after. */
  readonly gangs: { gang: number; mast: number; who: number[] }[] = []
  /** When every radar began the round it is on, and the latest beginning among the rounds that have been completed in this step. */
  private readonly began = new Map<number, number>()
  private swept = -1
  private get at() { return this.masts.findIndex(mast => !mast.through) }
  private start(s: Struct) { return this.began.get(s.id) ?? s.born }
  /** From when on a round counts for the mast it is about, or -1 while that is not in own hands. */
  private get from() { const mast = this.masts[this.at]; return !mast || mast.since < 0 ? -1 : Math.max(mast.since, this.passed) }
  /** The round that will do it first: how far it is, how long it takes, and whether it counts already. Null without a radar. */
  private get round() {
    const { battle, from } = this, period = battle.sides[0].sees.has('sweep') ? FAST_SWEEP : SWEEP
    let best: { counts: boolean; share: number; left: number; /** The same if the study of the quick sweep were done this very moment. */ least: number } | null = null
    for (const s of battle.structs) if (s.side === 0 && s.alive && s.def?.role === 'radar') {
      const counts = from >= 0 && this.start(s) >= from, share = Math.min(1, s.clock / period), left = period - s.clock
      if (!best || (counts === best.counts ? left < best.left : counts)) best = { counts, share, left, least: Math.max(0, FAST_SWEEP - s.clock) }
    }
    return best
  }

  override scanned(s: Struct, side: Side) { if (side === 0) { this.swept = Math.max(this.swept, this.start(s)); this.began.set(s.id, this.battle.time) } }
  private chase(gang: number) {
    const { x, y } = this.battle.contest.sites[BLIND]
    this.gangs.push({ gang, mast: MASTS.findIndex(site => site === GANGS[gang].site), who: this.waves.release({ ...GANGS[gang], start: [x, y] }) })
    this.tell('gang', gang + 1)
  }
  /** Somebody of a gang who is still on his feet, or -1. */
  private scout(gang: { who: number[] }) { for (const id of gang.who) { const i = this.run.ledger.slot(id); if (i >= 0 && this.battle.crowd.alive[i] === LIVING) return i } return -1 }
  override before() {
    const { battle: { contest, time }, masts } = this
    masts.forEach((mast, k) => { if (!mast.chased && contest.sites[mast.site].by === 0) { mast.chased = true; this.chase(k) } })
    if (this.grudge >= 0 && time >= this.grudge) { this.grudge = -1; this.chase(2) }
  }
  protected override judge() {
    const { battle: { contest, time }, masts } = this
    masts.forEach((mast, k) => {
      const held = contest.sites[mast.site].owner === 0
      if (held === mast.since >= 0) return
      mast.since = held ? time : -1
      if (held) { if (!mast.through) this.tell('taken', k + 1); return }
      if (!mast.through) { this.broken++; this.tell('cut', k + 1) } else if (!k) { this.cut = true; this.tell('dark') }
    })
    const { at, from } = this
    if (from >= 0 && this.swept >= from) {
      masts[at].through = true; this.passed = time
      if (!at) this.grudge = time + GRUDGE
      this.tell('answer', at + 1)
    }
    this.swept = -1
    this.third = masts[0].through && !this.cut
    const open = masts.filter(mast => !mast.through).length, { round } = this
    if (!open) this.win()
    else if (time >= SILENCE) this.fail('late')
    // Not even the quickest radar could make it any more, so nobody has to watch the clock run out.
    else if (this.until(SILENCE) + 1e-6 < (round?.counts ? round.least : FAST_SWEEP) + (open - 1) * FAST_SWEEP) this.fail('short')
  }
  private place(k: number) { return this.battle.contest.sites[MASTS[k]].def.name }
  goals(): Goal[] {
    const { masts, at, round, cut } = this, hunted = masts[0].through && !cut && this.gangs.some(gang => !gang.mast && this.scout(gang) >= 0)
    return [
      ...masts.map((mast, k): Goal => {
        const { zh, en } = this.place(k), held = mast.since >= 0
        return { text: mast.through ? t(`${zh}的中继通了`, `The relay at the ${en.toLowerCase()} answers`) : t(`接通${zh}的中继`, `Reconnect the ${en.toLowerCase()}`), state: mast.through ? 'done' : k === at && held && !round ? 'paused' : 'open', ...k === at && { left: this.until(SILENCE), share: held && round?.counts ? round.share : 0 }, spot: 'mast' + k }
      }),
      ...at >= 0 && masts[at].since >= 0 ? [round ? round.counts ? { text: t('守住据点，等雷达扫完这一圈', 'Hold the place until this sweep is round'), state: 'open' as const, left: round.left } : { text: t('雷达下一圈从头扫起', 'The next sweep is the one that counts'), state: 'open' as const, left: round.left } : { text: t('没有雷达，信号接不上', 'Without a radar there is no signal'), state: 'paused' as const }]
        : at >= 0 && this.broken ? [{ text: t('据点丢了，扫描要从头来', 'The place was lost, so the sweep starts over'), state: 'paused' as const }] : [],
      { text: hunted ? t('守住第一处，剪线队来了', 'Hold the first relay, the wire cutters are coming') : t('第一处中继没再丢过', 'The first relay is never lost again'), state: cut ? 'lost' : 'open', ...hunted && { spot: 'mast0' }, extra: true },
    ]
  }
  override spots(): Spot[] {
    const { masts, at, round, battle: { contest, crowd } } = this, corner = contest.sites[BLIND]
    return [{ key: 'blind', x: corner.x, y: corner.y, r: 7, kind: 'danger', name: t('盲区', 'The blind spot'), note: t('雷达照不到，剪线队从这里出来', 'No radar sees in there. This is where the wire cutters come from'), state: 'idle' }, ...masts.map((mast, k): Spot => {
      const [x, y] = this.beside(mast.site, THINGS.relay.r), { zh, en } = this.place(k), held = mast.since >= 0, taking = contest.sites[mast.site].by === 0 && contest.sites[mast.site].progress > 0
      return {
        key: 'mast' + k, x, y, r: THINGS.relay.r, look: 'relay', site: mast.site, kind: mast.through ? 'lamp' : held ? 'guard' : 'take', name: t(`${zh}的中继`, `Relay at the ${en.toLowerCase()}`),
        note: mast.through ? held ? t('通了，灯亮着', 'It answers, and its lamp is lit') : t('通过一次，据点又丢了', 'It has answered once, but the place is lost again') : k > at ? t('要等前一处先通', 'The one before it has to answer first')
          : held ? !round ? t('等一座雷达', 'Waiting for a radar') : round.counts ? t(`雷达正在扫，还要 ${Math.ceil(round.left)} 秒`, `The radar is on its way round, ${Math.ceil(round.left)} s to go`) : t(`${Math.ceil(round.left)} 秒后雷达从头扫`, `The radar starts over in ${Math.ceil(round.left)} s`) : taking ? t('争夺队正在占领', 'The raiding party is taking it') : t('派争夺队来占下据点', 'A raiding party has to take the place'),
        share: mast.through ? 1 : k === at && held && round?.counts ? round.share : 0, state: mast.through ? held ? 'done' : 'lost' : k === at ? 'active' : 'idle',
      }
    }), ...this.gangs.flatMap((gang): Spot[] => { const i = this.scout(gang), { zh, en } = this.place(gang.mast); return i < 0 ? [] : [{ key: 'gang' + gang.gang, x: crowd.x[i], y: crowd.y[i], r: 3, kind: 'danger', name: t('剪线队', 'Wire cutters'), note: t(`冲着${zh}的中继去的`, `After the relay at the ${en.toLowerCase()}`), state: 'active', body: i }] })]
  }
}

// ---- 66: out of the hammers' reach -----------------------------------------------------------------
const WATCH = 210
/** They come on foot until somebody up there has had enough of it. Each of the two waves in `MARKED` is led by a ship that wears the mark. */
const COLUMNS: readonly Wave[] = [
  { at: 30, troops: budget(26, { archer: 3, dancer: 2 }) }, { at: 66, troops: budget(38, { archer: 2, mirror: 1, dancer: 3 }) },
  { at: 100, troops: [{ unit: 'sunship', count: 2 }, ...budget(16, { archer: 1 })] }, { at: 128, troops: budget(90, { seraph: 3, dancer: 1 }) },
  { at: 150, troops: [{ unit: 'sunship', count: 5 }, ...budget(30, { archer: 2, mirror: 1 })] }, { at: 178, troops: [{ unit: 'sunship', count: 5 }, ...budget(140, { seraph: 3, dancer: 1 })] },
]
const MARKED: readonly number[] = [2, 4]
/** The one that leads, sent on its own so that it cannot be left out on a crowded field, and how much more it can take than any other ship. */
const LEADER: Wave = { at: 0, troops: [{ unit: 'sunship', count: 1 }] }, STURDY = 1.4
/** Hold out while the enemy leaves the ground, find out about it with a sweep of the radar, and bring down the two ships that lead. */
class OutOfReach extends Mission {
  /** The camp that stood there from the start with its hammers. */
  camp = -1
  readonly ships: { i: number; id: number; down: boolean }[] = []
  /** Marked ships whose wave has set out. On a field that is full they follow as soon as there is room. */
  private due = 0
  scans = 0
  /** Whoever has come out of that camp with rockets because the player himself has changed it over, for good (`crowd.idOf`). */
  readonly ours = new Set<number>()
  /** Whether one of them has brought down a marked ship. */
  hit = false
  readonly waves = new Waves(this.battle, COLUMNS)
  private get down() { return this.ships.filter(ship => ship.down).length }
  /** How far the best radar has got with its round, and how many seconds that still takes. Whoever has none may still build one. */
  private get round() {
    const { battle } = this, period = battle.sides[0].sees.has('sweep') ? FAST_SWEEP : SWEEP, clock = battle.structs.reduce((best, s) => s.side === 0 && s.alive && s.def?.role === 'radar' ? Math.max(best, s.clock) : best, -1)
    return clock < 0 ? { share: 0, left: FAST_SWEEP } : { share: clock / period, left: Math.max(0, FAST_SWEEP - clock) }
  }

  override open() { this.camp = this.battle.structs.find(s => s.side === 0 && s.def?.role === 'assault')!.id }
  override before() {
    const wave = this.waves.step()
    if (wave >= 0) { this.tell('wave', wave + 1); if (MARKED.includes(wave)) this.due++ }
    if (this.ships.length >= this.due) return
    const [id] = this.waves.release(LEADER)
    if (!id) return
    const { crowd } = this.battle, i = this.run.ledger.slot(id)
    crowd.max[i] = crowd.hp[i] *= STURDY
    this.ships.push({ i, id, down: false })
    this.tell('marked', this.ships.length)
  }
  override scanned(_s: Struct, side: Side) { if (side === 0 && !this.scans++) this.tell('scan') }
  override group(how: Coming, side: Owner, list: readonly number[], from: number, id: string) {
    if (how !== 'camp' && how !== 'gate' || side !== 0 || from !== this.camp || id !== 'rockets') return
    const { crowd } = this.battle, { answers, part } = this.run.ledger
    for (const i of list) {
      const order = part[i] ? answers[part[i] - 1] : null
      if (order && order.before === 0 && order.crew === 1 && (order.by === 'player' || order.by === 'advice')) this.ours.add(crowd.idOf(i))
    }
  }
  override fell(i: number) {
    const { crowd } = this.battle, id = crowd.idOf(i), ship = this.ships.find(o => o.id === id && !o.down)
    if (!ship) return
    ship.down = true
    const ours = this.ours.has(this.run.ledger.who[i])
    if (ours) this.hit = true
    this.tell('down', this.down)
    if (ours) this.tell('hit')
  }
  protected override judge() {
    const { battle: { time }, ships } = this
    // Whatever else may take a ship off the field, it does not fly any more.
    for (const ship of ships) if (!ship.down && this.run.ledger.slot(ship.id) < 0) { ship.down = true; this.tell('down', this.down) }
    this.third = this.hit
    // As soon as not even the quickest radar could make it any more, there is nothing left to wait for.
    if (!this.scans && this.until(WATCH) + 1e-6 < this.round.left) this.fail('blind')
    else if (time >= WATCH) if (this.down < MARKED.length) this.fail('ships'); else this.win()
  }
  goals(): Goal[] {
    const { ships, down, scans, hit, waves: { next } } = this, coming = MARKED.find(wave => wave >= next), camp = this.struct(this.camp), flying = ships.findIndex(ship => !ship.down)
    return [
      { text: t('守到日轮舰退走', 'Hold until the sunships leave'), state: 'open', left: this.until(WATCH) },
      { text: t('击落标记的日轮舰', 'Marked sunships brought down'), state: down === MARKED.length ? 'done' : 'open', done: down, of: MARKED.length, ...flying >= 0 ? { spot: 'ship' + flying } : coming !== undefined ? { left: this.until(COLUMNS[coming].at) } : {} },
      { text: t('雷达扫描一圈', 'One full sweep of the radar'), state: scans ? 'done' : 'open', ...!scans && { share: this.round.share } },
      { text: t('突击营换出的导弹手打下一艘', 'Rocketeers of the changed camp get one'), state: hit ? 'done' : down === MARKED.length || !camp && !this.ours.size ? 'lost' : 'open', spot: 'camp', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { crowd }, ships, waves: { next } } = this, camp = this.struct(this.camp), list: Spot[] = []
    if (camp) list.push({ key: 'camp', x: camp.x, y: camp.y, r: camp.r, kind: 'way', name: t('开局的突击营', 'The assault camp from the start'), note: camp.crew === 0 ? t('锤兵打不到天上的船', 'Hammers cannot reach a ship in the air') : t('导弹手从这里出发', 'The rocketeers set out from here'), state: this.hit ? 'done' : 'active', struct: camp.id })
    ships.forEach((ship, k) => { if (!ship.down) list.push({ key: 'ship' + k, x: crowd.x[ship.i], y: crowd.y[ship.i], r: 3, kind: 'target', name: t(`标记舰 ${k + 1} 号`, `Marked sunship ${k + 1}`), note: t('挂着一圈白灯，打它', 'It carries a ring of white lamps. This is the one'), share: Math.max(0, crowd.hp[ship.i] / crowd.max[ship.i]), state: 'active', body: ship.i, lamps: 9 }) })
    const coming = MARKED.find(wave => wave >= next)
    if (coming !== undefined && this.until(COLUMNS[coming].at) < 30) { const { x, y } = this.battle.sides[1].core; list.push({ key: 'gate', x, y, r: 5, kind: 'danger', name: t('裂隙', 'The rift'), note: t(`${Math.ceil(this.until(COLUMNS[coming].at))} 秒后有标记舰出来`, `A marked sunship comes out in ${Math.ceil(this.until(COLUMNS[coming].at))} s`), state: 'active' }) }
    return list
  }
}
// ---- 67: the last dome -------------------------------------------------------------------------------
const RELIEVED = 210
/** Three positions in a row across the causeway, close enough together for one dome. */
const ROW = { way: .33, asides: [-8, 0, 8], strength: 5000 } as const
/** When the rain comes down on them, and how long before that somebody can see the clouds. One dome just about holds a shower off. */
const SHOWERS = [80, 155] as const, CLOUDS = 20, SHOWER = { wide: 13, damage: 250, blows: 19, push: 8, lasts: 3 } as const
const SURGE: readonly Wave[] = [{ at: 30, troops: budget(24, { stinger: 3, mantis: 2 }) }, { at: 64, troops: budget(50, { stinger: 3, shellback: 1, mantis: 2 }) }, { at: 104, troops: budget(130, { stinger: 2, mantis: 2, popper: 2 }) }, { at: 138, troops: budget(400, { stinger: 3, mantis: 3, bloater: 2 }) }, { at: 172, troops: budget(700, { stinger: 2, mantis: 3, rhino: 2 }) }]
/** Three positions, two showers of acid that everybody can see coming, and one dome that takes its time between them. */
class LastDome extends Mission {
  readonly posts: { id: number; lost: boolean }[] = []
  /** How much of each shower a dome that somebody has called for has kept off. */
  readonly kept = SHOWERS.map(() => 0)
  /** Showers that have been seen, have begun and are over. */
  seen = 0; begun = 0; past = 0
  readonly waves = new Waves(this.battle, SURGE)
  private get lost() { return this.posts.filter(post => post.lost).length }

  override open() {
    const { battle } = this
    for (const aside of ROW.asides) { const [x, y] = battle.field.at(ROW.way, aside); this.posts.push({ id: battle.erect(0, 'post', x, y, THINGS.post.r, ROW.strength, { frail: true }).id, lost: false }) }
  }
  override before() {
    const { battle } = this, { time } = battle, wave = this.waves.step()
    if (wave >= 0) this.tell('wave', wave + 1)
    if (this.seen < SHOWERS.length && time >= SHOWERS[this.seen] - CLOUDS) this.tell('clouds', ++this.seen)
    if (this.begun >= SHOWERS.length || time < SHOWERS[this.begun]) return
    const [x, y] = battle.field.at(ROW.way, 0)
    battle.strike(1, x, y, SHOWER.wide, SHOWER.damage, 'acidrain', .1, SHOWER.blows, SHOWER.push)
    this.tell('rain', ++this.begun)
  }
  /** Only a dome that has been called for counts: one with neither a generator nor a body to hold it up, and only what it keeps off from above. */
  override absorbed(dome: Dome, amount: number) { if (this.begun && dome.side === 0 && dome.struct < 0 && dome.body < 0 && this.battle.cause === TACTIC) this.kept[this.begun - 1] += amount }
  protected override judge() {
    const { battle: { time }, posts, kept } = this
    for (const post of posts) if (!post.lost && !this.struct(post.id)) { post.lost = true; this.tell('lost', this.lost) }
    if (this.past < this.begun && time >= SHOWERS[this.past] + SHOWER.lasts) { const dry = kept[this.past++] > 0; this.tell(dry ? 'dry' : 'soaked', this.past) }
    this.third = kept.every(amount => amount > 0)
    if (this.lost > 1) this.fail('posts'); else if (time >= RELIEVED) this.win()
  }
  goals(): Goal[] {
    const { posts, lost, kept, begun, past } = this, dry = kept.filter(amount => amount > 0).length
    return [
      { text: t('守到有人来接班', 'Hold until somebody takes over'), state: 'open', left: this.until(RELIEVED) },
      { text: t('还守着的阵地，至少留两组', 'Positions that hold, at least two'), state: lost > 1 ? 'lost' : 'open', done: posts.length - lost, of: posts.length, keep: true, spot: 'post' + Math.max(0, posts.findIndex(post => !post.lost)) },
      ...begun < SHOWERS.length ? [{ text: t(`第 ${begun + 1} 场酸雨`, `Acid shower ${begun + 1}`), state: 'open' as const, left: this.until(SHOWERS[begun]), spot: 'shower' }] : [],
      { text: t('两场雨都有应急穹顶挡着', 'An emergency dome takes both showers'), state: kept.some((amount, k) => k < past && !amount) ? 'lost' : dry === kept.length ? 'done' : 'open', done: dry, of: kept.length, extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { field, time }, begun, posts } = this, [x, y] = field.at(ROW.way, 0), next = SHOWERS[begun], falling = begun > this.past
    return [
      ...posts.map((post, k): Spot => { const [px, py] = field.at(ROW.way, ROW.asides[k]); return { key: 'post' + k, x: px, y: py, r: THINGS.post.r, kind: 'guard', name: t(`阵地 ${k + 1} 组`, `Position ${k + 1}`), note: post.lost ? t('没守住', 'It is gone') : t('这里还有人守着', 'There are people in there'), share: this.health(post.id), state: post.lost ? 'lost' : 'active', ...!post.lost && { struct: post.id } } }),
      ...falling || next !== undefined && time >= next - CLOUDS ? [{ key: 'shower', x, y, r: SHOWER.wide, kind: 'danger' as const, name: t('酸雨云', 'Acid clouds'), note: falling ? t('正在下', 'It is coming down') : t(`${Math.ceil(this.until(next))} 秒后落下来`, `It comes down in ${Math.ceil(this.until(next))} s`), state: 'active' as const }] : [],
    ]
  }
}

export const HUMAN: readonly MissionDef[] = [
  { n: 56, kind: 'side', race: 'human', foe: 'swarm', name: t('迟到的班车', 'The Late Shuttles'), limit: NIGHT, seed: 5656,
    story: t('三辆接班车堵在长堤中段的岔道里，虫群正沿着路往这边来。', 'Three shuttles with the next shift are stuck in a siding halfway down the causeway, and the swarm is coming up the road.'),
    goal: t('4:00 内至少两辆接班车开到岗亭站', 'At least two shuttles reach the gatehouse station within 4:00'), rule: t('毁掉两辆就失败。车自己开，路要靠大军清出来。对面的裂隙打不坏。', 'Two lost shuttles lose it. They drive by themselves, the army clears the road. The rift on the far side cannot be destroyed.'), third: t('三辆全到', 'All three arrive'),
    config: { map: 'causeway', layout: 16, rift: true, line: .74, briefed: true, closed: ['giants', 'beam', 'dome', 'doom', 'bastion', 'vortex'], sides: [
      { race: 'human', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'rapid' }] },
      { race: 'swarm', gold: 300, eco: .9, core: 2, ready: [{ role: 'line', crew: 'stingers' }, { role: 'assault', crew: 'mantises' }] }] },
    leads: [{ side: 1, wit: .3, doctrine: 'flood', fond: ['stingers', 'mantises'] }],
    make: run => new LateShuttles(run),
    ends: { done: t('班车到站，夜班上岗', 'The shuttles are in, the night shift is on duty'), shuttles: t('两辆接班车毁在路上', 'Two shuttles were lost on the road'), late: t('四分钟到了，夜班还堵在路上', 'Four minutes were up, and the night shift was still on the road') } },
  { n: 57, kind: 'side', race: 'human', foe: 'dark', name: t('盲区来信', 'A Letter from the Blind Spot'), limit: SILENCE, seed: 5757,
    story: t('冰川角落里有一片雷达照不到的盲区，两座中继塔都哑了。有人从那边寄过一封信，一直没送到。', 'There is a corner of the glacier that the radar no longer reaches. Both relay masts are silent. Somebody out there has sent a letter, and it never arrived.'),
    goal: t('3:30 内先后接通佣兵哨站和星能井的中继', 'Within 3:30, reconnect the relay at the mercenary post and then the one at the star well'), rule: t('争夺队占下据点，再守到雷达从头扫完一整圈，中继就通了。中途丢了据点，要从头扫。剪线队会从盲区里出来抢。对面的裂隙打不坏。', 'A raiding party takes the place, then it has to hold until the radar has gone round once from the start. Lose the place and the round starts over. Wire cutters come out of the blind spot. The rift on the far side cannot be destroyed.'), third: t('第一处接通的中继没再丢过', 'The first relay is never lost again'),
    config: { map: 'glacier', layout: 3, rift: true, line: .74, briefed: true, closed: ['giants', 'beam', 'dome', 'doom', 'bastion', 'vortex'], sides: [
      { race: 'human', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'line', crew: 'rifles' }, { role: 'rapid' }, { role: 'radar' }] },
      { race: 'dark', gold: 350, eco: .8, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'assault', crew: 'saws' }] }] },
    leads: [{ side: 1, wit: .3, doctrine: 'steel', fond: ['nailers', 'saws'], duties: { base: true, sites: false, tactics: true, crews: true } }],
    make: run => new BlindSpot(run),
    ends: { done: t('两处中继都通了，盲区有了回音', 'Both relays answer, and the blind spot is not blind any more'), late: t('时间到了，中继还没全部接通', 'Time ran out before both relays answered'), short: t('剩下的时间不够雷达再扫一圈', 'There was no time left for another sweep of the radar') } },
  { n: 66, kind: 'trial', race: 'human', foe: 'radiant', name: t('锤子够不到', 'Out of the Hammers’ Reach'), limit: WATCH, seed: 6666,
    story: t('光辉族在地面上走着走着，忽然都抬头看天。冰川上的锤兵也跟着抬头，够不着。', 'The Radiants are marching along when all of them look up at once. So do the hammers on the glacier. It is too high for them.'),
    goal: t('守住 3:30，其间完成一次雷达扫描，击落两艘标记的日轮舰', 'Hold for 3:30, finish one sweep of the radar, and bring down the two marked sunships'), rule: t('裂隙打不坏，只能守到时间。到时候还有标记舰在天上，或者雷达一圈也没扫完，都算没守住。', 'The rift cannot be destroyed, so this is about holding out. With a marked sunship still in the air when the time is up, or without one finished sweep, it is lost.'), third: t('亲手把开局的突击营从锤兵换成导弹手，由那里派出的导弹手击落一艘标记舰', 'Change the assault camp you start with from hammers to rocketeers yourself, and have one of its rocketeers bring down a marked sunship'),
    config: { map: 'glacier', layout: 9, rift: true, line: .7, briefed: true, closed: ['giants', 'doom', 'vortex'], sides: [
      { race: 'human', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'hammers' }, { role: 'rapid' }] },
      { race: 'radiant', gold: 350, eco: .9, core: 2, ready: [{ role: 'line', crew: 'archers' }, { role: 'assault', crew: 'dancers' }] }] },
    leads: [{ side: 1, wit: .45, doctrine: 'even', fond: ['archers', 'dancers'], duties: { base: true, sites: false, tactics: true, crews: true } }],
    make: run => new OutOfReach(run),
    ends: { done: t('两艘标记舰都落了，天又黑回来', 'Both marked sunships are down, and the sky is dark again'), ships: t('时间到了，标记舰还在天上', 'Time was up, and a marked sunship was still in the air'), blind: t('整晚没有扫完过一圈雷达', 'Not one sweep of the radar was finished all night') } },
  { n: 67, kind: 'trial', race: 'human', foe: 'swarm', name: t('最后一道穹顶', 'The Last Dome'), limit: RELIEVED, seed: 6767,
    story: t('长堤上有三组阵地，云从虫群那边压过来。穹顶只有一座，升起一次要歇好久。', 'Three positions hold the causeway, and clouds are coming over from the swarm. There is a single dome, and it needs a long rest every time.'),
    goal: t('守住 3:30，三组阵地至少留下两组', 'Hold for 3:30 with at least two of the three positions standing'), rule: t('毁掉两组阵地就失败，阵地修不回来。酸雨会提前 20 秒看见，两场都落在阵地上。应急穹顶在这里总是罩住三组阵地。裂隙打不坏。', 'Two positions gone and it is lost, and nobody can mend them. Acid clouds show 20 seconds ahead, and both showers come down on the positions. Here the emergency dome always goes up over all three. The rift cannot be destroyed.'), third: t('两场酸雨都有应急穹顶实打实地挡过', 'An emergency dome really takes part of both showers'),
    config: { map: 'causeway', layout: 3, rift: true, line: .44, dome: ROW.way, briefed: true, closed: ['giants', 'doom', 'vortex', 'dome'], sides: [
      { race: 'human', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'line', crew: 'rifles' }, { role: 'rapid' }] },
      { race: 'swarm', gold: 350, eco: .8, core: 2, ready: [{ role: 'line', crew: 'stingers' }, { role: 'assault', crew: 'mantises' }] }] },
    leads: [{ side: 1, wit: .45, doctrine: 'flood', fond: ['stingers', 'mantises'], duties: { base: true, sites: false, tactics: false, crews: true } }],
    make: run => new LastDome(run),
    ends: { done: t('接班的人到了，阵地还在', 'The next shift is here, and the positions still stand'), posts: t('两组阵地没守住', 'Two of the positions were lost') } },
]
