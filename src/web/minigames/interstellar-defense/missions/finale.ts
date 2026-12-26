// The first night shift. All five lamps burn, but before the first shift can take over, the old gate runs through five orders of a
// thousand years ago that contradict each other: no ship may dock, nobody may make a sound, all lights out, whatever is not on the list
// is to be taken apart, and lock up, for nobody is coming. What marches along are projections of those orders and no people at all. No
// battle takes anything over from the one before: every one of them starts with the same strength for everybody.
import { RADIUS } from '../content'
import { LIVING, REVEALED, STEP } from '../crowd'
import type { Battle, Outcome, Struct } from '../engine'
import type { Escort } from '../escorts'
import { H, W } from '../maps'
import { FAST_SWEEP, SWEEP } from '../radar'
import { t, type Side, type Text } from '../types'
import { hyp } from '../vec'
import { Mission, type Choice, type Goal, type MissionDef, type Spot } from './kit'
import { budget, cellOf, Drops, onRoad, Rearguard, Waves, type Wave } from './waves'

/** Columns at even intervals, each of them bigger than the last by the same amount. */
const columns = (from: number, every: number, n: number, first: number, more: number, mix: Record<string, number>): Wave[] => Array.from({ length: n }, (_, k) => ({ at: from + every * k, troops: budget(first + more * k, mix) }))
/** Three shapes for lights and notes: nobody needs an ear or an eye for colours to tell them apart. */
const SHAPES = ['circle', 'triangle', 'square'] as const, SIGNS = ['●', '▲', '■'] as const
const FAR = hyp(W, H)
/** Whether there is a radar of ours, and whether its ring has just passed over a spot: it runs across the whole map and then starts again at the mast. */
const masts = (battle: Battle) => battle.structs.filter(s => s.alive && s.side === 0 && s.def?.role === 'radar')
const swept = (battle: Battle, x: number, y: number) => {
  const period = battle.sides[0].sees.has('sweep') ? FAST_SWEEP : SWEEP
  return masts(battle).some(s => { const far = hyp(s.x - x, s.y - y), ring = s.clock / period * FAR; return far < ring && far >= ring - STEP / period * FAR })
}

// ---- 76: the night shift opens up -------------------------------------------------------------------
const FIRST_WATCH = 240
/** The two relief ships: when they turn up, and at which edge of the causeway. */
const SHIPS = [{ at: 40, side: -1 }, { at: 125, side: 1 }] as const
/** Where they wait and where they tie up, as a share of the way; where a ship drifts to after a wrong light; and how far beside the middle of the road all that is. */
const ROADS = .42, PIER = .14, ADRIFT = .5, KERB = 15.8
/** How much more a relief ship stands than a hospital ship: it is under way for some twenty seconds, and nobody shall lose it before he has seen what is happening. */
const PLATED = 1.8
/** How long a ship waits for a light, and how long after a wrong one it can still be called back. */
const PATIENCE = 75, SECOND_THOUGHTS = 22
/** Whose ship it is, by the shape of the light that calls it in, and what the radar hears inside. */
const GUESTS = [
  { call: 'knock', light: t('蜂巢灯', 'Hive light'), tip: t('圆的，给虫群', 'Round, for the swarm'), sound: t('舱里有人在敲：咚、咚咚', 'Somebody is at it inside: knock, knock-knock') },
  { call: 'paper', light: t('光辉灯', 'Radiant light'), tip: t('三角的，给光辉族', 'Three corners, for the Radiants'), sound: t('帆是一叠旧借条，在算利息', 'The sail is a stack of old IOUs, adding up interest') },
  { call: 'snore', light: t('山石灯', 'Stone light'), tip: t('方的，给陨岩族', 'Four corners, for the Meteor Kin'), sound: t('船压得很低，舱里在打呼噜', 'It lies very low, and something inside is snoring') },
] as const
const LAMPS = [[.2, -.86], [.24, .86], [.29, -.86]] as const
interface Ship { who: number; state: 'far' | 'waiting' | 'adrift' | 'coming' | 'home' | 'lost'; since: number; known: boolean; escort: Escort | null }
class OpensUp extends Mission {
  readonly waves = new Waves(this.battle, columns(28, 26, 8, 24, 8, { nailer: 4, magnet: 2, saw: 2, grappler: 1 }))
  readonly ships: Ship[] = SHIPS.map(() => ({ who: 0, state: 'far', since: 0, known: false, escort: null }))
  /** The light that burns, or -1, and how often it was the wrong one. */
  lit = -1; mistakes = 0
  private get docked() { return this.ships.filter(ship => ship.state === 'home').length }
  /** Whoever is still out there without the right light. */
  private get asking() { return this.ships.filter(ship => ship.state === 'waiting' || ship.state === 'adrift') }
  private leaves(ship: Ship) { return Math.max(0, ship.since + (ship.state === 'adrift' ? SECOND_THOUGHTS : PATIENCE) - this.battle.time) }

  /** Two different guests out of three, so the second ship is a question as well. */
  override open() {
    const { battle: { random }, ships: [one, two] } = this
    one.who = Math.floor(random() * GUESTS.length)
    two.who = (one.who + 1 + Math.floor(random() * (GUESTS.length - 1))) % GUESTS.length
    this.third = true
  }
  override before() {
    const { battle } = this
    if (this.waves.step() >= 0) this.tell('column', this.waves.next)
    this.ships.forEach((ship, k) => {
      if (ship.state !== 'far' || battle.time < SHIPS[k].at) return
      ship.escort = battle.escorts.send('ferry', 0, ROADS + .035, ROADS, { aside: SHIPS[k].side * KERB })
      if (ship.escort) { battle.crowd.hp[ship.escort.i] = battle.crowd.max[ship.escort.i] *= PLATED; ship.state = 'waiting'; ship.since = battle.time; this.dark(ship, true); this.tell('ship', k + 1) }
    })
  }
  /** As long as a ship waits outside, its own lights are out, and the projections do not see it: nobody shall lose one before it has been its turn to do something. */
  private dark({ escort }: Ship, on: boolean) { const { crowd } = this.battle; crowd.cloak[escort!.i] = Number(on); crowd.seenUntil[escort!.i] = -99 }
  override act(act: string, a = -1): Outcome {
    if (act !== 'light' || !GUESTS[a]) return 'unknown'
    const { asking, battle: { time } } = this, right = asking.find(ship => ship.who === a), wrong = asking.find(ship => ship.state === 'waiting')
    if (!asking.length) return 'nobody'
    this.lit = a
    if (right) { right.state = 'coming'; right.since = time; right.escort!.to = PIER; right.escort!.pace = 3; this.dark(right, false); this.tell('course', this.ships.filter(ship => ship.state === 'coming' || ship.state === 'home').length) }
    // Whoever is drifting already does not get more time for a second mistake.
    else if (wrong) { wrong.state = 'adrift'; wrong.since = time; wrong.escort!.to = ADRIFT; wrong.escort!.pace = 1; this.mistakes++; this.tell('wrong', this.mistakes) }
    return null
  }
  protected override judge() {
    const { battle } = this, { escorts, time } = battle
    this.third = !this.mistakes
    for (const [k, ship] of this.ships.entries()) {
      const { escort } = ship
      if (!escort || ship.state === 'home') continue
      if (!escorts.alive(escort)) { ship.state = 'lost'; return this.fail('sunk') }
      if (ship.state === 'coming') { if (Math.abs(escorts.way(escort) - PIER) < .012) { ship.state = 'home'; escort.halt = true; this.tell('docked', this.docked) } continue }
      if (!ship.known && swept(battle, ...this.spotOf(escort))) { ship.known = true; this.tell(GUESTS[ship.who].call, k + 1) }
      if (!this.leaves(ship)) { ship.state = 'lost'; escorts.take(escort); return this.fail('gone') }
    }
    if (this.docked === SHIPS.length) this.win()
    else if (time >= FIRST_WATCH) this.fail('late')
  }
  goals(): Goal[] {
    const { battle, ships } = this
    return [
      { text: t('接班船靠岸', 'Relief ships at the pier'), state: this.docked === 2 ? 'done' : 'open', done: this.docked, of: 2, left: this.until(FIRST_WATCH) },
      ...ships.flatMap((ship, k): Goal[] => {
        const spot = 'ship' + k
        if (ship.state === 'adrift') return [{ text: ship.known ? t(`灯点错了。${GUESTS[ship.who].sound.zh}`, `Wrong lamp. ${GUESTS[ship.who].sound.en}`) : t('灯点错了，船在往外漂', 'Wrong lamp, the ship is drifting off'), state: 'open', left: this.leaves(ship), spot }]
        if (ship.state === 'waiting') return [ship.known ? { text: GUESTS[ship.who].sound, state: 'open', left: this.leaves(ship), spot } : { text: masts(battle).length ? t('来船等着灯，雷达还没扫到它', 'A ship waits for a light, the radar has not reached it yet') : t('没有雷达，听不出船上是谁', 'Without a radar nobody can tell who is on board'), state: masts(battle).length ? 'open' : 'paused', left: this.leaves(ship), spot }]
        if (ship.state === 'coming' && ship.escort) return [{ keep: true, text: t('船正往码头开', 'The ship is on its way to the pier'), state: 'open', share: battle.escorts.health(ship.escort), spot }]
        return []
      }),
      { text: t('一次也没点错灯', 'Never a wrong lamp'), state: this.mistakes ? 'lost' : 'open', extra: true },
    ]
  }
  private lamp(k: number) { const { field } = this.battle, [way, side] = LAMPS[k]; return field.at(way, side * field.half[0]) }
  override spots(): Spot[] {
    const { battle: { escorts, field }, asking } = this, open = asking.length > 0
    return [
      ...this.ships.flatMap((ship, k): Spot[] => {
        if (!ship.escort || ship.state === 'far' || ship.state === 'lost' || !escorts.alive(ship.escort)) return []
        const [x, y] = this.spotOf(ship.escort), who = ship.known ? GUESTS[ship.who].sound : t('还不知道船上是谁', 'Nobody knows yet who is on board'), left = Math.ceil(this.leaves(ship)), note = ship.state === 'waiting' ? who : ship.state === 'adrift' ? t(`${who.zh}。${left} 秒内开对灯，它还会回来`, `${who.en}. It still comes back if the right light goes on within ${left} s`) : ship.state === 'home' ? t('靠好了', 'Tied up') : t('看见灯了，正往码头开', 'It has seen the light and is heading for the pier')
        return [{ key: 'ship' + k, x, y, r: 3, kind: 'guard', name: t(`接班船 ${k + 1} 号`, `Relief ship ${k + 1}`), note, state: ship.state === 'home' ? 'done' : 'active', share: escorts.health(ship.escort), body: ship.escort.i }]
      }),
      ...GUESTS.map(({ light, tip }, k): Spot => { const [x, y] = this.lamp(k); return { key: 'light' + k, x, y, r: 2, look: 'marker', form: k + 1, glyph: SHAPES[k], kind: 'lamp', name: light, note: tip, state: this.lit === k ? 'active' : 'idle', ...open && { act: { act: 'light', a: k, name: t('点亮', 'Light it'), ready: true } } } }),
      ...SHIPS.map(({ side }, k): Spot => { const [x, y] = field.at(PIER - .02, side * KERB); return { key: 'pier' + k, x, y, r: 3.4, look: 'pier', kind: 'way', name: t(`${k + 1} 号码头`, `Pier ${k + 1}`), state: this.ships[k].state === 'home' ? 'done' : this.ships[k].state === 'coming' ? 'active' : 'idle' } }),
    ]
  }
  override choices(): Choice[] { return this.asking.length ? GUESTS.map(({ light, tip }, a) => ({ act: 'light', a, name: light, tip, ready: true, chosen: this.lit === a, glyph: SHAPES[a] })) : [] }
}

// ---- 77: catch the next beat ------------------------------------------------------------------------
const SECOND_WATCH = 240
/** Seconds a note is lit, notes of a phrase, and the breath before a bar is sung once more. */
const BEAT = 3, NOTES = 4, BREATH = 4
/** When the three phrases begin at the earliest, how long ahead they are announced, and for how long the projections stand still when one has been answered. */
const VERSES = [32, 96, 160] as const, HERALD = 8, HUSH = 4
const SOUNDS = [t('咚', 'knock'), t('叮', 'ting'), t('嗡', 'hum')] as const
const TOWERS = [[.17, -.6], [.21, 0], [.17, .6]] as const
class NextBeat extends Mission {
  readonly waves = new Waves(this.battle, columns(26, 26, 8, 24, 8, { trooper: 4, aegis: 2, hammer: 2, rocketeer: 1 }))
  /** The notes of the three phrases, and which of them have been answered. */
  readonly notes: number[][] = VERSES.map(() => []); readonly caught: boolean[][] = VERSES.map(() => Array.from({ length: NOTES }, () => false))
  /** The phrase that is on, when its bar begins, how many bars have gone by, the beat somebody has got wrong in this one, and how many phrases needed only one. */
  verse = 0; from: number = VERSES[0]; bars = 0; spoilt = -1; clean = 0; heralded = 0
  /** The note that is lit, or -1 between two bars. */
  private get beat() { const { battle: { time }, from, verse } = this, at = Math.floor((time - from) / BEAT + 1e-6); return verse < VERSES.length && at >= 0 && at < NOTES ? at : -1 }

  override open() {
    const { battle: { random } } = this
    // Never the same note three times in a row: that would be a doorbell.
    for (const phrase of this.notes) while (phrase.length < NOTES) { const note = Math.floor(random() * SIGNS.length); if (phrase.length < 2 || note !== phrase.at(-1) || note !== phrase.at(-2)) phrase.push(note) }
    this.third = true
  }
  override before() {
    if (this.waves.step() >= 0) this.tell('column', this.waves.next)
    if (this.verse < VERSES.length && this.heralded <= this.verse && this.battle.time >= this.from - HERALD) { this.heralded = this.verse + 1; this.tell('verse', this.heralded) }
  }
  override act(act: string, a = -1): Outcome {
    if (act !== 'sing' || !SIGNS[a]) return 'unknown'
    const { beat, verse } = this, caught = this.caught[verse]
    if (beat < 0) return 'cooling'
    if (caught[beat]) return 'done'
    if (this.spoilt === beat) return 'busy'
    if (this.notes[verse][beat] !== a) { this.spoilt = beat; return null }
    caught[beat] = true
    if (caught.every(Boolean)) this.answered()
    return null
  }
  private answered() {
    const { battle: { crowd, skills, time } } = this
    if (!this.bars) this.clean++
    this.verse++; this.bars = 0; this.spoilt = -1
    this.from = Math.max(VERSES[this.verse] ?? 0, time + HERALD + 2)
    // The old order has not been answered for a thousand years, and loses its place.
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1) skills.freeze(i, HUSH)
    this.tell('sung', this.verse)
  }
  /** When the last note could be caught at the earliest. */
  private get soonest() {
    const { battle: { time }, verse, from, spoilt } = this
    if (verse >= VERSES.length) return time
    // A note that has gone by comes round again in the next bar; those after it can still be caught in this one.
    const at = Math.floor((time - from) / BEAT + 1e-6)
    let end = Math.max(time, ...this.caught[verse].map((done, k) => done ? 0 : from + k * BEAT + (k < at || k === at && spoilt === at ? NOTES * BEAT + BREATH : 0)))
    for (let v = verse + 1; v < VERSES.length; v++) end = Math.max(VERSES[v], end + HERALD + 2) + (NOTES - 1) * BEAT
    return end
  }
  protected override judge() {
    const { battle: { time } } = this
    if (this.verse < VERSES.length && time >= this.from + NOTES * BEAT) { this.bars++; this.spoilt = -1; this.from = time + BREATH; this.tell('again', this.bars) }
    this.third = this.clean === this.verse && !this.bars
    if (this.verse < VERSES.length && this.soonest > SECOND_WATCH) this.fail('silent')
    else if (time >= SECOND_WATCH) if (this.verse === VERSES.length) this.win(); else this.fail('silent')
  }
  private signs(all: boolean) { const { verse } = this; return this.notes[verse].map((note, k) => all || !this.caught[verse][k] ? SIGNS[note] : '·').join(' ') }
  goals(): Goal[] {
    const { battle: { time }, verse, beat, from, bars } = this, sung = verse >= VERSES.length, note = beat < 0 || sung ? -1 : this.notes[verse][beat], caught = sung ? NOTES : this.caught[verse].filter(Boolean).length
    return [
      { text: t('守住母巢之心', 'Keep the hive heart safe'), state: 'open', left: this.until(SECOND_WATCH) },
      ...sung ? [] : beat >= 0 ? [{ name: t(`第 ${verse + 1} 段`, `Phrase ${verse + 1}`), text: this.caught[verse][beat] ? t('这一拍接住了', 'Got this one') : this.spoilt === beat ? t('这一拍错了，下一小节补上', 'Wrong note. It comes round again in the next bar') : t(`现在接：${SIGNS[note]} ${SOUNDS[note].zh}`, `Now: ${SIGNS[note]} ${SOUNDS[note].en}`), state: 'open' as const, done: caught, of: NOTES, left: from + (beat + 1) * BEAT - time, spot: 'tower' + note, now: true as const }]
        : time >= from - HERALD ? [{ text: bars ? t(`再来一遍，还差：${this.signs(false)}`, `Once more, still open: ${this.signs(false)}`) : t(`第 ${verse + 1} 段快来了：${this.signs(true)}`, `Phrase ${verse + 1} is coming: ${this.signs(true)}`), state: 'open' as const, left: (time < from ? from : from + NOTES * BEAT + BREATH) - time, now: true as const }] : [],
      { text: t('接上三段', 'Phrases answered'), state: sung ? 'done' : 'open', done: verse, of: VERSES.length },
      { text: t('每段都在第一小节接完', 'Every phrase in its first bar'), state: this.third ? sung ? 'done' : 'open' : 'lost', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { field }, beat, verse } = this, note = beat < 0 ? -1 : this.notes[verse][beat], open = beat >= 0 && !this.caught[verse][beat] && this.spoilt !== beat
    return TOWERS.map(([way, side], k): Spot => { const [x, y] = field.at(way, side * field.half[0]); return { key: 'tower' + k, x, y, r: 2.6, look: 'echo', form: k + 1, glyph: SHAPES[k], kind: 'lamp', name: t(`${SIGNS[k]} ${SOUNDS[k].zh}`, `${SIGNS[k]} ${SOUNDS[k].en}`), note: note === k ? t('亮着，现在接', 'Lit. Answer now') : t('等它亮起来再接', 'Answer when it lights up'), state: note === k ? 'active' : verse >= VERSES.length ? 'done' : 'idle', ...open && { act: { act: 'sing', a: k, name: SOUNDS[k], ready: true } } } })
  }
  override choices(): Choice[] {
    const { battle: { time }, beat, verse, from } = this
    if (verse >= VERSES.length || time < from - HERALD) return []
    return SOUNDS.map((name, a) => ({ act: 'sing', a, name, tip: t(`跟着 ${SIGNS[a]} 的灯`, `When ${SIGNS[a]} lights up`), ready: beat >= 0 && !this.caught[verse][beat] && this.spoilt !== beat, glyph: SHAPES[a] }))
  }
}

// ---- 78: lend you a beam ----------------------------------------------------------------------------
const THIRD_WATCH = 260, FULL = 30, BEAMS = 2
/** Light travels with the beat of the song, which begins after so many seconds: a beam that has been moved arrives with the next one. Every wick
 * takes a breath on every third beat, each of them on another one, and drinks no light as long as it does. */
const PULSE = 4, OVERTURE = 36
/** The three wicks: a share of the way, how far to the side as a share of the half width. The last of them stands where the lines meet, and is on the wrong side of them for some part of the night. */
const WICKS = [[.17, -.4], [.28, .5], [.4, -.15]] as const
/** Strength of a wick, seconds until a broken one is up again, and how close somebody has to stand to be in its light. */
const TALLOW = 18000, REPLANT = 20, SHADE = 7
/** Whatever is lit draws them out of the ground: when, how many seconds ahead the ground trembles, and how far from the wick they come up. */
const MOTHS = [54, 76, 98, 120, 140, 160, 180, 200, 220, 240] as const, TREMOR = 7, BURROW = 10, MOTH = { popper: 2, mantis: 3, digger: 2 }
interface Wick { id: number; x: number; y: number; light: number; from: number; back: number; broken: number }
class BorrowedLight extends Mission {
  readonly waves = new Waves(this.battle, columns(28, 26, 9, 32, 20, { shellback: 3, rhino: 2, popper: 2, mantis: 2, bloater: 1 }))
  readonly moths = new Drops(this.battle, [], 'erupt', TREMOR)
  /** How often the ground has trembled. */
  stirred = 0
  readonly wicks: Wick[] = WICKS.map(([way, side]) => { const [x, y] = this.battle.field.at(way, side * this.battle.field.half[0]); return { id: 0, x, y, light: 0, from: -1, back: -1, broken: 0 } })
  /** Which wicks the two beams go to, the older one first. */
  beams: number[] = []
  private get full() { return this.wicks.filter(wick => wick.light >= FULL).length }

  private plant(wick: Wick) { wick.id = this.battle.erect(0, 'wick', wick.x, wick.y, 2.4, TALLOW).id; wick.back = -1 }
  override open() { this.wicks.forEach(wick => this.plant(wick)); this.third = true }
  override before() {
    if (this.waves.step() >= 0) this.tell('column', this.waves.next)
    for (const wick of this.wicks) if (wick.back >= 0 && this.battle.time >= wick.back) this.plant(wick)
    const { moths, battle: { time, field } } = this
    if (this.stirred < MOTHS.length && time >= MOTHS[this.stirred] - TREMOR) {
      // They go for every light there is: the wicks with a beam, or whatever still has to be filled.
      const at = MOTHS[this.stirred], troops = budget(40 + 14 * this.stirred++, MOTH), lit = this.beams.length ? this.beams : [Math.max(0, this.wicks.findIndex(wick => wick.light < FULL))]
      moths.list = [...moths.list, ...lit.map(k => {
        const { x, y } = this.wicks[k], [cx, cy] = field.cores[1], d = hyp(cx - x, cy - y), [px, py] = ([1, .7, .4] as const).map(share => [x + (cx - x) / d * BURROW * share, y + (cy - y) / d * BURROW * share] as const).find(([px, py]) => !field.rock[(py | 0) * W + (px | 0)]) ?? [x, y]
        return { at, x: px, y: py, troops }
      })]
      this.tell('moths', this.stirred)
    }
    moths.step()
  }
  override razed(s: Struct) {
    const k = this.wicks.findIndex(wick => wick.id === s.id), wick = this.wicks[k]
    if (!wick) return
    wick.id = 0; wick.broken++; wick.back = this.battle.time + REPLANT; this.drop(k)
    this.tell('snuffed', this.wicks.reduce((n, o) => n + o.broken, 0))
  }
  private drop(k: number) { this.beams = this.beams.filter(o => o !== k); this.wicks[k].from = -1 }
  /** Whether one of the projections stands in the light: it stays on, but nothing reaches the wick. */
  private shaded(wick: Wick) { return this.within(1, wick.x, wick.y, SHADE) > 0 }
  /** Whether a wick is taking a breath, and how long that goes on. */
  private breath(k: number) { const { time } = this.battle, beat = Math.floor(time / PULSE + 1e-6); return (beat + k) % 3 === 2 ? (beat + 1) * PULSE - time : 0 }
  override act(act: string, a = -1): Outcome {
    const wick = this.wicks[a]
    if (act !== 'link' || !wick) return 'unknown'
    if (wick.light >= FULL) return 'done'
    if (!wick.id) return 'busy'
    if (this.beams.includes(a)) { this.drop(a); return null }
    if (this.beams.length === BEAMS) this.drop(this.beams[0])
    this.beams.push(a)
    wick.from = Math.max(OVERTURE, (Math.floor(this.battle.time / PULSE) + 1) * PULSE)
    this.tell('beam', a + 1)
    return null
  }
  protected override judge() {
    const { battle: { time }, wicks } = this
    for (const k of [...this.beams]) {
      const wick = wicks[k]
      if (time < wick.from || this.breath(k) || this.shaded(wick)) continue
      wick.light = Math.min(FULL, wick.light + STEP)
      if (wick.light > FULL - 1e-6) { wick.light = FULL; this.drop(k); this.tell('full', this.full) }
    }
    this.third = wicks.every(wick => !wick.broken)
    // Whoever waits for a wick to stand up again can give both beams to the others in the meantime, so the wait counts for that wick alone.
    const need = wicks.map(wick => FULL - wick.light + (wick.light < FULL && wick.back >= 0 ? wick.back - time : 0)), least = Math.max(...need, wicks.reduce((sum, { light }) => sum + FULL - light, 0) / BEAMS)
    if (this.full === WICKS.length) this.win()
    else if (time >= THIRD_WATCH) this.fail('late')
    else if (least > this.until(THIRD_WATCH) + 1e-6) this.fail('short')
  }
  private standing(k: number): Text {
    const wick = this.wicks[k], { time } = this.battle
    return wick.light >= FULL ? t('满了，自己亮着', 'Full, and burning by itself') : !wick.id ? t(`被踩灭了，${Math.ceil(wick.back - time)} 秒后重新立好，充进去的光还在`, `Trampled out. Up again in ${Math.ceil(wick.back - time)} s, and the light in it is not lost`) : wick.from < 0 ? t('没接光，充进去的不会少', 'No beam. What is in it stays in it') : time < OVERTURE ? t(`歌还没起头，${Math.ceil(OVERTURE - time)} 秒后光才走`, `The song has not begun. Light travels in ${Math.ceil(OVERTURE - time)} s`) : time < wick.from ? t('光在下一拍接上', 'The beam arrives with the next beat') : this.shaded(wick) ? t('有投影挡着光，先停着', 'A projection stands in the light, so it waits') : this.breath(k) ? t(`在换气，${Math.ceil(this.breath(k))} 秒后接着收光`, `Taking a breath, goes on in ${Math.ceil(this.breath(k))} s`) : t('正在充', 'Filling')
  }
  private readonly names = [t('近处的灯芯', 'Near wick'), t('半路的灯芯', 'Middle wick'), t('远处的灯芯', 'Far wick')]
  goals(): Goal[] {
    const { wicks, battle: { time } } = this
    return [
      ...wicks.map((wick, k): Goal => ({ text: this.names[k], state: wick.light >= FULL ? 'done' : !wick.id || wick.from >= 0 && (time < wick.from || this.shaded(wick) || this.breath(k)) ? 'paused' : 'open', share: wick.light / FULL, ...!k || k === wicks.findIndex(o => o.light < FULL) ? { left: this.until(THIRD_WATCH) } : {}, spot: 'wick' + k })),
      { text: t('没有一处灯芯被踩灭', 'No wick is ever trampled out'), state: this.third ? 'open' : 'lost', extra: true },
    ]
  }
  private order(k: number) { return this.beams.includes(k) ? t('收回光束', 'Take the beam back') : t('接上光束', 'Send a beam') }
  override spots(): Spot[] {
    return this.wicks.map((wick, k): Spot => {
      const full = wick.light >= FULL, on = wick.from >= 0 && this.battle.time >= wick.from && !this.breath(k) && !this.shaded(wick)
      return { key: 'wick' + k, x: wick.x, y: wick.y, r: 2.4, ...wick.id ? { struct: wick.id } : { look: 'wick' as const }, kind: 'lamp', name: this.names[k], note: this.standing(k), state: full ? 'done' : !wick.id ? 'lost' : on ? 'active' : 'idle', share: wick.light / FULL, ...!full && wick.id && { act: { act: 'link', a: k, name: this.order(k), ready: true } } }
    }).concat(this.moths.coming.map(({ k, x, y, at }): Spot => ({ key: 'moth' + k, x, y, r: 4, look: 'landing', kind: 'danger', name: t('地在抖', 'The ground trembles'), note: t(`${Math.ceil(at - this.battle.time)} 秒后钻出来，它们朝着光去`, `They come up in ${Math.ceil(at - this.battle.time)} s and make for the light`), state: 'active' })))
  }
  override choices(): Choice[] { return this.wicks.map((wick, a) => { const { zh, en } = this.names[a], light = this.beams.includes(a) || wick.light >= FULL; return { act: 'link', a, name: light ? this.names[a] : t('光接到' + zh, 'Light for the ' + en.toLowerCase()), tip: this.standing(a), ready: !!wick.id && wick.light < FULL, chosen: this.beams.includes(a), done: wick.light >= FULL } }) }
}

// ---- 79: put the last page back ---------------------------------------------------------------------
const FOURTH_WATCH = 270
/** Seconds of work in each of the three stages. The first two only wait when somebody gets in the way; a lamp has to burn through its test in one go. */
const STAGES = [42, 56, 18] as const, TEST = 2
const LABOUR = [t('校准', 'Calibrating'), t('接线', 'Wiring'), t('试灯', 'Testing the lamp')] as const
const BENCHES = [[.145, 0], [.145, 0]] as const, OAK = 34000
/** Whoever has more people this close to a bench for a second and a half decides whether anybody works there. */
const ELBOW = 11, GRIP = 1.5, TOGETHER = 20
/** How fast the work goes at the bench that comes first and at the other one, or at both of them when neither does. A bench whose neighbour is done has all hands. */
const AHEAD = 1, BEHIND = .4, ALIKE = .7
/** Squads that step out of the light just behind our line, each after one of the benches: seconds, and which one. Whoever has an army there meets them halfway, and
 * whoever does nothing has nobody to stop them. */
const SQUADS = [[36, 0], [58, 1], [80, 0], [100, 1], [118, 1], [128, 0], [146, 0], [164, 1], [184, 0], [186, 1], [206, 1], [226, 0], [246, 1]] as const, DOORSTEP = .3
interface Bench { id: number; x: number; y: number; stage: number; work: number; grip: number; held: boolean; done: number; restarts: number }
class LastPage extends Mission {
  readonly waves = new Waves(this.battle, columns(28, 26, 9, 75, 38, { archer: 4, mirror: 2, dancer: 2, monk: 1 }))
  readonly squads = new Drops(this.battle, SQUADS.map(([at, road], k) => { const [x, y] = this.battle.field.at(DOORSTEP, BENCHES[road][1] * this.battle.field.half[road], road); return { at, x, y, troops: budget(40 + 17 * k, { dancer: 3, archer: 2, mirror: 1 }) } }), 'lightbridge')
  readonly benches: Bench[] = BENCHES.map(([way, side], road) => { const [x, y] = this.battle.field.at(way, side * this.battle.field.half[road], road); return { id: 0, x, y, stage: 0, work: 0, grip: 0, held: false, done: -1, restarts: 0 } })
  /** Whoever works at a bench that is held calls for help. */
  readonly rear = new Rearguard(this.battle)
  /** Which bench comes first, or -1. */
  first = -1
  override open() { for (const bench of this.benches) bench.id = this.battle.erect(0, 'bench', bench.x, bench.y, 2.8, OAK).id; this.third = true }
  override before() {
    if (this.waves.step() >= 0) this.tell('column', this.waves.next)
    const squad = this.squads.step()
    if (squad >= 0) this.tell(SQUADS[squad][1] ? 'visit-two' : 'visit-one', squad + 1)
    this.rear.step(road => this.benches[road].held ? 0 : null)
  }
  override act(act: string, a = -1): Outcome {
    if (act !== 'first' || a !== -1 && !this.benches[a]) return 'unknown'
    if (a >= 0 && this.benches[a].done >= 0) return 'done'
    if (this.first === a) return 'busy'
    this.first = a; this.tell('first', a + 1)
    return null
  }
  private pace(k: number) { return this.benches[1 - k].done >= 0 || this.first === k ? AHEAD : this.first < 0 ? ALIKE : BEHIND }
  /** Seconds of work that are left at a bench. */
  private left({ stage, work, done }: Bench) { return done >= 0 ? 0 : STAGES.slice(stage).reduce((a: number, b) => a + b, 0) - work }
  protected override judge() {
    const { battle: { time }, benches } = this
    if (benches.some(({ id }) => !this.struct(id))) return this.fail('bench')
    benches.forEach((bench, k) => {
      if (bench.done >= 0) return
      bench.grip = Math.max(0, Math.min(1, bench.grip + (this.within(1, bench.x, bench.y, ELBOW) > this.within(0, bench.x, bench.y, ELBOW) ? STEP : -STEP) / GRIP))
      const held = bench.held ? bench.grip > 0 : bench.grip === 1
      if (held && !bench.held) { if (bench.stage === TEST && bench.work > 0) { bench.work = 0; bench.restarts++; this.tell('flicker', k + 1) } else this.tell('held', k + 1) }
      bench.held = held
      if (held) return
      bench.work += STEP * this.pace(k)
      if (bench.work < STAGES[bench.stage] - 1e-6) return
      bench.work = 0; bench.stage++
      if (bench.stage < STAGES.length) { this.tell(bench.stage === TEST ? 'test' : 'wire', k + 1); return }
      bench.done = time; if (this.first === k) this.first = -1
      this.tell('bench', benches.filter(o => o.done >= 0).length)
    })
    const [a, b] = benches, sooner = Math.min(...benches.filter(o => o.done >= 0).map(o => o.done)), both = a.done >= 0 && b.done >= 0, rest = [this.left(a), this.left(b)]
    this.third = both ? Math.abs(a.done - b.done) <= TOGETHER : sooner === Infinity || time - sooner <= TOGETHER
    if (both) this.win()
    else if (time >= FOURTH_WATCH) this.fail('late')
    else if (Math.max(...rest, (rest[0] + rest[1]) / (ALIKE * 2)) > this.until(FOURTH_WATCH) + 1e-6) this.fail('short')
  }
  private readonly names = [t('一号检修台', 'Workbench one'), t('二号检修台', 'Workbench two')]
  private doing(bench: Bench): Text {
    if (bench.done >= 0) return t('装好了，灯亮着', 'Done, and the lamp burns')
    const { zh, en } = LABOUR[bench.stage]
    return bench.held ? bench.stage === TEST ? t(`${zh}：桌边是投影，等下从头试`, `${en}: projections at the bench, the test starts over`) : t(`${zh}：桌边是投影，先停着`, `${en}: projections at the bench, work waits`) : t(zh, en)
  }
  goals(): Goal[] {
    const { benches } = this, both = benches.every(o => o.done >= 0), sooner = Math.max(...benches.map(o => o.done))
    return [
      ...benches.map((bench, k): Goal => ({ name: this.names[k], text: t(`${this.names[k].zh}　${this.doing(bench).zh}`, `${this.names[k].en}: ${this.doing(bench).en.toLowerCase()}`), state: bench.done >= 0 ? 'done' : bench.held ? 'paused' : 'open', share: bench.done >= 0 ? 1 : bench.work / STAGES[bench.stage], ...bench.done < 0 && (!k || benches[0].done >= 0) ? { left: this.until(FOURTH_WATCH) } : {}, spot: 'bench' + k })),
      { text: t('两台前后不差 20 秒', 'Both within 20 seconds'), state: both && this.third ? 'done' : this.third ? 'open' : 'lost', ...!both && sooner >= 0 && this.third ? { left: sooner + TOGETHER - this.battle.time } : {}, extra: true },
    ]
  }
  override spots(): Spot[] {
    return this.benches.map((bench, k): Spot => ({ key: 'bench' + k, x: bench.x, y: bench.y, r: 2.8, kind: 'guard', name: this.names[k], note: this.doing(bench), state: bench.done >= 0 ? 'done' : bench.held ? 'idle' : 'active', share: this.health(bench.id), work: bench.done >= 0 ? 1 : (bench.stage + bench.work / STAGES[bench.stage]) / STAGES.length, struct: bench.id, ...bench.done < 0 && this.benches[1 - k].done < 0 && { act: { act: 'first', a: k, name: t('先修这台', 'This one first'), ready: this.first !== k } } }))
      .concat(this.squads.coming.map(({ k, x, y, at }): Spot => ({ key: 'squad' + k, x, y, r: 4, look: 'landing', kind: 'danger', name: t('拆除组', 'Wrecking crew'), note: t(`${Math.ceil(at - this.battle.time)} 秒后从光里走出来，冲着检修台去`, `Step out of the light in ${Math.ceil(at - this.battle.time)} s, bound for the bench`), state: 'active' })))
  }
  override choices(): Choice[] {
    if (this.benches.some(o => o.done >= 0)) return []
    return [{ act: 'first', a: 0, name: t('先修一号台', 'Bench one first'), tip: t('人手先去那边，另一台慢慢来', 'Most hands go there, the other one goes slowly'), ready: true, chosen: this.first === 0 }, { act: 'first', a: -1, name: t('两台一起修', 'Both alike'), tip: t('人手对半分', 'Half the hands for each'), ready: true, chosen: this.first < 0 }, { act: 'first', a: 1, name: t('先修二号台', 'Bench two first'), tip: t('人手先去那边，另一台慢慢来', 'Most hands go there, the other one goes slowly'), ready: true, chosen: this.first === 1 }]
  }
}

// ---- 80: who is on duty tonight ---------------------------------------------------------------------
/** Five shifts of a minute each, every one of them announced a few seconds ahead. What is not finished in its own minute stays open to the end. */
const LAST_WATCH = 300, SHIFT = 60, NOTICE = 8
/** With five seals set, the projections stop this many seconds before the end, and the last of them has gone out a moment before it. */
const QUIET = 10, EMPTY = 1.5
/** The old gate behind our core, and the seals in a half circle before it. Nobody can hurt them, they only take up ground. */
const GATE = [10, 54] as const, ARC = 9, STILL = 1e6
/** Strength of whatever a shift puts up out there, seconds until it stands again after somebody has knocked it down, and how close a projection has to be to stop the work. */
const FRAME = 9000, AGAIN = 12, CROWDED = 9
/** First shift: three masts that all read out the same order, two of them a little late. The radar hears one of them clearly with every sweep; once it knows
 * the voice, after a wrong guess, one sweep is enough for all three. */
const MASTS = [[57, 44], [62, 55], [57, 66]] as const
/** Second shift: how long a knock of the eggs is lit, how long they are silent after it, and how many answers calm them. */
const KNOCK = 5, SILENT = 8, KNOCKS = 3, NEST = [.12, 1] as const
/** Third shift: seconds of light for each of the two wicks, and how long the only beam takes to swing over. */
const GLOW = 14, SWING = 2, LEFT_OVER = [[.16, 0], [.16, 1]] as const
/** Fourth shift: seconds for each of the three repairs, and what a wrong one costs. */
const REPAIR = 10, SLIP = 4, DESK = [.12, 0] as const
const FAULTS = [
  { shows: t('代码 1：指针不在零位', 'Code 1: the needle is off zero'), cure: t('校准', 'Calibrate'), doing: t('正在校准', 'Calibrating') },
  { shows: t('代码 2：有根线头露在外面', 'Code 2: a loose end of wire'), cure: t('接线', 'Connect the wire'), doing: t('正在接线', 'Connecting the wire') },
  { shows: t('代码 3：灯座是空的', 'Code 3: the lamp socket is empty'), cure: t('装灯', 'Put a lamp in'), doing: t('正在装灯', 'Putting a lamp in') },
] as const
/** Fifth shift: where the line runs, how many may be behind it, for how many seconds all in all, and how long the mountain needs to lift a foot again. */
const RAIL = .28, FEW = 10, STEADY = 20, LIFT = 14
const FEET = [t('右脚', 'right foot'), t('左脚', 'left foot')] as const
/** The five shifts: what each of them reports when it is announced, when it has set its seal, and when somebody has knocked down what it has put up. */
const SHIFTS = [
  { due: 'scan', done: 'scan-done', down: '', name: t('岑灯的班', 'Cen Deng’s shift'), seal: t('岑灯的印', 'Cen Deng’s seal') },
  { due: 'nest', done: 'nest-done', down: 'nest-down', name: t('小回的班', 'Echo’s shift'), seal: t('小回的印', 'Echo’s seal') },
  { due: 'light', done: 'light-done', down: 'wick-down', name: t('弦照的班', 'Xianzhao’s shift'), seal: t('弦照的印', 'Xianzhao’s seal') },
  { due: 'bench', done: 'bench-done', down: 'bench-down', name: t('零七的班', 'Zero-Seven’s shift'), seal: t('零七的印', 'Zero-Seven’s seal') },
  { due: 'line', done: 'line-done', down: '', name: t('山芽的班', 'Sprout’s shift'), seal: t('山芽的印', 'Sprout’s seal') },
] as const
/** Whoever has handed over does not go to bed yet and comes when somebody calls: who, how they arrive, and how long they have to catch their breath afterwards. */
const HELPERS = [
  { tell: 'ally-guard', name: t('叫岑灯的人', 'Call Cen Deng’s people'), tip: t('步枪手、盾卫、鹰眼狙击手', 'Riflemen, shield guards, hawkeyes'), look: 'droppods', troops: [{ unit: 'trooper', count: 8 }, { unit: 'aegis', count: 6 }, { unit: 'sniper', count: 4 }, { unit: 'medic', count: 2 }] },
  { tell: 'ally-swarm', name: t('叫小回的姐姐', 'Call Echo’s sisters'), tip: t('刺虫、刀螳、犀角虫', 'Stingers, mantises, rhinos'), look: 'erupt', troops: [{ unit: 'stinger', count: 14 }, { unit: 'mantis', count: 6 }, { unit: 'rhino', count: 2 }] },
  { tell: 'ally-light', name: t('叫弦照的同事', 'Call Xianzhao’s colleagues'), tip: t('晶弓手、镜盾卫、推波僧', 'Archers, mirror guards, monks'), look: 'lightbridge', troops: [{ unit: 'archer', count: 8 }, { unit: 'mirror', count: 7 }, { unit: 'monk', count: 6 }] },
  { tell: 'ally-crew', name: t('叫零七的工友', 'Call Zero-Seven’s crew'), tip: t('射钉机、磁盾机、引力炮车', 'Nailers, magnet guards, a gravity gun'), look: 'shadowdrop', troops: [{ unit: 'nailer', count: 8 }, { unit: 'magnet', count: 6 }, { unit: 'saw', count: 3 }, { unit: 'gravity', count: 1 }] },
] as const
const BREATHER = 70
/** The five old orders, by the projections that carry them out. The last one, lock up, takes everybody. */
const ORDERS: readonly Record<string, number>[] = [{ nailer: 4, magnet: 2, saw: 2, grappler: 1 }, { trooper: 4, aegis: 2, hammer: 2, rocketeer: 1 }, { stinger: 4, mantis: 2, shellback: 2, popper: 1 }, { archer: 4, mirror: 2, dancer: 2, monk: 1 }, { trooper: 2, stinger: 2, archer: 2, nailer: 2, aegis: 1, shellback: 1, mirror: 1, magnet: 1 }]
/** The columns: when, and by which of the orders. The last one comes early enough for the field to grow quiet before the end. */
const LAST_COLUMNS = [[28, 0], [54, 0], [78, 1], [104, 1], [130, 2], [156, 2], [182, 3], [208, 3], [234, 4], [256, 4]] as const
/** Squads that turn up behind the front, close to whatever the shift is about: when, by which order, at which share of the way, on which road, and how strong.
 * The last two land right behind the line that has to be held, so they are small: the last shift shall not be lost by them alone. */
const CALLERS = [[44, 0, .26, 1, 44], [80, 1, .2, 1, 56], [100, 1, .24, 0, 68], [138, 2, .24, 0, 80], [158, 2, .24, 1, 92], [198, 3, .2, 0, 104], [220, 3, .24, 1, 116], [250, 0, .24, 0, 60], [264, 1, .24, 1, 60]] as const
/** How the squads of the first four orders turn up, and what announces them on the ground: flares, flares, a burrow, a ring of light. */
const LOOKS = ['shadowdrop', 'droppods', 'erupt', 'lightbridge'] as const, ARRIVALS = [3, 3, 2, 4] as const
interface Stand { id: number; x: number; y: number; back: number }
class FirstShift extends Mission {
  readonly waves = new Waves(this.battle, LAST_COLUMNS.map(([at, order], k) => ({ at, troops: budget(60 + 30 * k, ORDERS[order]) })))
  readonly callers = LOOKS.map((look, who) => new Drops(this.battle, CALLERS.flatMap(([at, order, way, road, power]) => { const { x, y } = this.stand(way, road); return order === who ? [{ at, x, y, troops: budget(power, ORDERS[order]) }] : [] }), look))
  gate = 0; marks: number[] = []
  /** When each of the five seals was set, or -1, how many shifts have been announced, and how many minutes are over. */
  seals = [-1, -1, -1, -1, -1]; told = 0; minutes = 0
  /** First shift: which mast it comes from, which of them the radar has heard, whether this sweep has heard one already, and whether it knows the voice. */
  source = 0; heard = [false, false, false]; caught = false; known = false
  /** Second: when the next knock lights up, which one it is, whether it has been answered wrongly, and how many have been answered. */
  nest = this.stand(...NEST); knock = SHIFT + 3; sign = 0; spoilt = false; answers = 0
  /** Third: the two wicks, how much light each of them has, where the beam goes, or -1, and from when on it is there. */
  wicks = LEFT_OVER.map(([way, road]) => this.stand(way, road)); lights = [0, 0]; beam = -1; from = 0
  /** Fourth: the faults in the order in which they show, how many are cured, for how long somebody has been at the next one, or -1, and until when a wrong repair is being undone. */
  desk = this.stand(...DESK); faults = [0, 1, 2]; cured = 0; work = -1; slip = 0
  /** Fifth: how many projections are behind the line on each of the bridges, for how many seconds it has held, and from when on each foot can come down again. */
  past = [0, 0]; steady = 0; feet = [0, 0]
  /** From when on each of the four can be called. */
  rested = [0, 0, 0, 0]

  private stand(way: number, road: number): Stand { const [x, y] = this.battle.field.at(way, 0, road); return { id: 0, x, y, back: -1 } }
  private get sealed() { return this.seals.filter(at => at >= 0).length }
  /** Which shift it is, from 0 to 4. */
  private get now() { return Math.min(SHIFTS.length - 1, Math.floor(this.battle.time / SHIFT + 1e-6)) }
  /** Whether a shift has begun and has not set its seal yet. */
  private due(k: number) { return this.seals[k] < 0 && this.now >= k }
  /** Whatever still has to stand out there, and for which shift. */
  private get stands(): [shift: number, stand: Stand, thing: 'nest' | 'wick' | 'bench', r: number][] { return [[1, this.nest, 'nest', 3], ...this.wicks.flatMap((wick, k): [number, Stand, 'wick', number][] => this.lights[k] < GLOW ? [[2, wick, 'wick', 2.4]] : []), [3, this.desk, 'bench', 2.8]] }
  /** Whether a projection stands so close that nothing goes on there. */
  private barred({ x, y }: Stand) { return this.within(1, x, y, CROWDED) > 0 }
  /** Counts the projections behind the line of the last shift, once a step: the texts on the screen only read the result. Whoever is after a place beside the road does not count. */
  private count() {
    const { battle, battle: { crowd }, past } = this
    past.fill(0)
    for (let i = 0; i < crowd.top; i++) {
      const at = crowd.alive[i] === LIVING && crowd.side[i] === 1 ? onRoad(battle, i) : null
      if (at && at.way < RAIL) past[at.road]++
    }
  }
  private get behind() { return this.past[0] + this.past[1] }

  override open() {
    const { battle, faults } = this, { random } = battle, [gx, gy] = GATE
    this.gate = battle.erect(2, 'gate', gx, gy, 5, STILL).id
    this.marks = SHIFTS.map((_, k) => { const a = (k - 2) * .87; return battle.erect(2, 'seal', gx + Math.cos(a) * ARC, gy + Math.sin(a) * ARC, 1.6, STILL).id })
    this.source = Math.floor(random() * MASTS.length); this.sign = Math.floor(random() * SIGNS.length)
    for (let k = faults.length - 1; k > 0; k--) { const j = Math.floor(random() * (k + 1)); [faults[k], faults[j]] = [faults[j], faults[k]] }
    this.third = true
  }
  override before() {
    const { battle } = this, { time } = battle
    if (this.waves.step() >= 0) this.tell('column', this.waves.next)
    for (const callers of this.callers) if (callers.step() >= 0) this.tell('caller', this.callers.reduce((n, { told }) => n + told, 0))
    // The things a shift needs are up as soon as it is announced.
    if (this.told < SHIFTS.length && time >= this.told * SHIFT - NOTICE) this.tell(SHIFTS[this.told++].due)
    for (const [k, stand, thing, r] of this.stands) {
      if (this.told <= k || this.seals[k] >= 0 || stand.id || time < stand.back) continue
      stand.id = battle.erect(0, thing, stand.x, stand.y, r, FRAME).id
      if (k === 1) this.knock = Math.max(this.knock, time + 3)
    }
    if (time >= LAST_WATCH - QUIET && this.sealed === SHIFTS.length) this.fade()
  }
  /** Nobody is left who would have to carry out the old orders: whoever is marching stops, and then they go out one by one, those closest to us first. */
  private fade() {
    const { crowd, field, skills, random, time, ticks } = this.battle, list: number[] = []
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.side[i] === 1) { list.push(i); if (ticks % 15 === 0) skills.freeze(i, 1) }
    const steps = (LAST_WATCH - EMPTY - time) / STEP, n = steps <= 1 ? list.length : time < LAST_WATCH - QUIET + 1.5 ? 0 : Math.floor(list.length / steps + random()), way = (i: number) => field.way[cellOf(this.battle, i)]
    if (n) for (const i of list.sort((a, b) => way(a) - way(b)).slice(0, n)) { crowd.note(REVEALED, crowd.x[i], crowd.y[i], 0, 0, 0, RADIUS[crowd.type[i]], 1, -1, crowd.type[i], 0, i); crowd.remove(i) }
  }
  override scanned(_s: Struct, side: Side) { if (side === 0) this.caught = false }
  override razed(s: Struct) {
    const hit = this.stands.find(([, stand]) => stand.id === s.id)
    if (!hit) return
    const [k, stand] = hit
    stand.id = 0; stand.back = this.battle.time + AGAIN
    if (k === 1) this.answers = 0
    else if (k === 3) this.work = -1
    else if (this.wicks[this.beam] === stand) this.beam = -1
    this.tell(SHIFTS[k].down)
  }

  override act(act: string, a = -1): Outcome {
    const { battle: { time }, nest, wicks, desk } = this
    switch (act) {
      case 'real':
        if (!MASTS[a]) return 'unknown'
        if (!this.due(0)) return this.seals[0] < 0 ? 'cooling' : 'done'
        // Who speaks first shows only when all three have been heard.
        if (!this.heard.every(Boolean)) return 'cooling'
        if (a === this.source) this.stamp(0)
        else { this.source = (this.source + 1 + Math.floor(this.battle.random() * (MASTS.length - 1))) % MASTS.length; this.heard = [false, false, false]; this.known = true; this.tell('echo') }
        return null
      case 'answer':
        if (!SIGNS[a]) return 'unknown'
        if (!this.due(1)) return this.seals[1] < 0 ? 'cooling' : 'done'
        if (!nest.id || time < this.knock) return 'cooling'
        if (this.spoilt) return 'busy'
        if (a !== this.sign) { this.spoilt = true; return null }
        this.answers++; this.silence()
        if (this.answers === KNOCKS) this.stamp(1); else this.tell('answered', this.answers)
        return null
      case 'link':
        if (!wicks[a]) return 'unknown'
        if (!this.due(2)) return this.seals[2] < 0 ? 'cooling' : 'done'
        if (this.lights[a] >= GLOW) return 'done'
        if (!wicks[a].id || this.beam === a) return 'busy'
        this.beam = a; this.from = time + SWING
        return null
      case 'work':
        if (!FAULTS[a]) return 'unknown'
        if (!this.due(3)) return this.seals[3] < 0 ? 'cooling' : 'done'
        if (!desk.id || this.work >= 0 || time < this.slip) return 'busy'
        if (a === this.faults[this.cured]) this.work = 0; else { this.slip = time + SLIP; this.tell('slip') }
        return null
      case 'stomp': return this.stomp(a)
      case 'ally': return this.call(a)
      default: return 'unknown'
    }
  }
  /** The eggs are silent for a while, and then another of the three knocks. */
  private silence() { this.knock = this.battle.time + SILENT; this.sign = Math.floor(this.battle.random() * SIGNS.length); this.spoilt = false }
  /** Old Mountain puts a foot down on one of the bridges: whoever stands there flies back where he came from. */
  private stomp(a: number): Outcome {
    const { battle } = this, { field, time } = battle
    if (a !== 0 && a !== 1) return 'unknown'
    if (time < (SHIFTS.length - 1) * SHIFT || time < this.feet[a]) return 'cooling'
    for (const [k, way] of [RAIL - .07, RAIL].entries()) { const [x, y] = field.at(way, 0, a); battle.plunge(x, y, 11, 90, 0, 0, 'erupt', .5 + k * .3, 24) }
    this.feet[a] = time + LIFT; this.tell('stomp')
    return null
  }
  /** Where somebody is wanted most: right before the projection that has come closest along one of the roads. */
  private get wanted(): [number, number] {
    const { battle, battle: { crowd, field } } = this
    let least = .5, bridge = 0
    for (let i = 0; i < crowd.top; i++) {
      const at = crowd.alive[i] === LIVING && crowd.side[i] === 1 ? onRoad(battle, i) : null
      if (at && at.way < least) { least = at.way; bridge = at.road }
    }
    return field.at(Math.max(.1, least - .04), 0, bridge)
  }
  private call(k: number): Outcome {
    const { battle } = this, { falling, time, sides: [own] } = battle, who = HELPERS[k]
    if (!who) return 'unknown'
    if (this.seals[k] < 0 || time < this.rested[k]) return 'cooling'
    if (own.count + who.troops.reduce((n, { count }) => n + count, 0) > own.most) return 'full'
    const [x, y] = this.wanted
    falling.push({ at: time + .9, x, y, r: 4, damage: 0, raze: 0, push: 8, side: 0, id: who.look, troops: who.troops })
    this.rested[k] = time + BREATHER; this.tell(who.tell)
    return null
  }
  private stamp(k: number) {
    const { battle } = this
    this.seals[k] = battle.time
    // Whatever the shift has put up goes home with it.
    for (const [shift, stand] of this.stands) if (shift === k && stand.id) { const s = this.struct(stand.id); stand.id = 0; if (s) battle.clear(s) }
    if (k < HELPERS.length) this.rested[k] = battle.time
    this.tell(SHIFTS[k].done, this.sealed)
  }
  /** Seconds a shift still needs at the very least. */
  private least(k: number) {
    const { battle: { time }, nest, knock } = this
    if (this.seals[k] >= 0) return 0
    if (k === 1) return (nest.id ? time < knock ? knock - time : this.spoilt ? knock + KNOCK + SILENT - time : 0 : Math.max(0, nest.back - time) + 3) + (KNOCKS - this.answers - 1) * SILENT
    return k === 2 ? this.lights.reduce((n, light) => n + GLOW - light, 0) : k === 3 ? (FAULTS.length - this.cured) * REPAIR - Math.max(0, this.work) : k === 4 ? STEADY - this.steady : 0
  }

  protected override judge() {
    const { battle, nest, wicks, desk } = this, { time } = battle
    if (this.due(0) && !this.heard.every(Boolean)) {
      MASTS.forEach(([x, y], k) => { if (!this.heard[k] && (this.known || !this.caught) && swept(battle, x, y)) this.heard[k] = this.caught = true })
      if (this.heard.every(Boolean)) this.tell('heard')
    }
    // A knock nobody has answered comes again after a while, in another shape.
    if (this.due(1) && nest.id && time >= this.knock + KNOCK) this.silence()
    if (this.due(2) && this.beam >= 0 && time >= this.from && !this.barred(wicks[this.beam])) {
      const k = this.beam
      if ((this.lights[k] += STEP) > GLOW - 1e-6) {
        const s = this.struct(wicks[k].id)
        this.lights[k] = GLOW; this.beam = -1; wicks[k].id = 0
        if (s) battle.clear(s)
        if (this.lights.every(light => light >= GLOW)) this.stamp(2); else this.tell('glow')
      }
    }
    if (this.due(3) && desk.id && this.work >= 0 && !this.barred(desk) && (this.work += STEP) > REPAIR - 1e-6) {
      this.work = -1
      if (++this.cured === FAULTS.length) this.stamp(3); else this.tell('cured', this.cured)
    }
    if (this.now === 4) this.count()
    if (this.due(4) && this.behind <= FEW && (this.steady += STEP) > STEADY - 1e-6) this.stamp(4)
    if (this.minutes < SHIFTS.length - 1 && time >= (this.minutes + 1) * SHIFT && this.seals[this.minutes++] < 0) this.tell('unfinished', this.minutes)
    this.third = this.run.ledger.lowest[0] >= .5 && this.seals.every((at, k) => at < 0 ? time < (k + 1) * SHIFT : at <= (k + 1) * SHIFT + 1e-6)
    if (time >= LAST_WATCH) if (this.sealed === SHIFTS.length) this.win(); else this.fail('seals')
    else if (Math.max(...SHIFTS.map((_, k) => this.least(k))) > this.until(LAST_WATCH) + 1e-6) this.fail('short')
    else if (this.sealed === SHIFTS.length && time >= LAST_WATCH - QUIET && time < LAST_WATCH - QUIET + STEP) this.tell('quiet')
  }

  /** The line on the list for a shift that is on or has been left unfinished. */
  private task(k: number): Goal {
    const { battle, battle: { time }, nest, desk } = this, left = k === this.now ? { left: (k + 1) * SHIFT - time } : {}
    if (k === 0) {
      const heard = this.heard.filter(Boolean).length
      return !masts(battle).length ? { text: t('没有雷达，三座塔听着都一样', 'Without a radar all three masts sound the same'), state: 'paused', ...left } : heard < MASTS.length ? { text: t('雷达每扫一圈，听清一座旧塔', 'With every sweep the radar hears one of the old masts'), state: 'open', done: heard, of: MASTS.length, ...left, spot: 'mast1' } : { text: t('找出最先念的那座塔，另外两座是回声', 'Find the mast that reads first. The other two are echoes'), state: 'open', ...left, spot: 'mast1' }
    }
    if (k === 1) {
      const lit = nest.id && time >= this.knock
      return !nest.id ? { text: t('卵室塌了，重新搭好以后从头数', 'The egg chamber is down. It is set up again and counts from the start'), state: 'paused', left: Math.max(0, nest.back - time), spot: 'nest' } : { text: lit ? this.spoilt ? t('敲错了，等下一声', 'Wrong knock. Wait for the next one') : t(`卵在敲 ${SIGNS[this.sign]}，照着回一下`, `The eggs knock ${SIGNS[this.sign]}. Knock back the same`) : t('等卵再敲一下', 'Wait for the eggs to knock'), state: 'open', done: this.answers, of: KNOCKS, left: lit ? this.knock + KNOCK - time : k === this.now ? (k + 1) * SHIFT - time : this.knock - time, spot: 'nest' }
    }
    if (k === 2) return { text: this.beam < 0 ? t('把光接到一处灯芯上', 'Send the beam to one of the wicks') : time < this.from ? t('光正在转过去', 'The beam is swinging over') : this.barred(this.wicks[this.beam]) ? t('有投影挡着光，先停着', 'A projection stands in the light, so it waits') : t('灯芯正在充', 'The wick is filling'), state: this.beam >= 0 && time >= this.from && this.barred(this.wicks[this.beam]) ? 'paused' : 'open', share: (this.lights[0] + this.lights[1]) / GLOW / 2, ...left, spot: 'lamp' + (this.beam < 0 ? this.lights[0] < GLOW ? 0 : 1 : this.beam) }
    if (k === 3) return { text: this.repair, state: desk.id && !(this.work >= 0 && this.barred(desk)) ? 'open' : 'paused', done: this.cured, of: FAULTS.length, ...this.work >= 0 && { share: this.work / REPAIR }, ...left, spot: 'desk' }
    const { behind } = this
    return { text: t(`桥这头不超过 ${FEW} 个投影，现在 ${behind} 个`, `No more than ${FEW} projections on this side of the line, ${behind} right now`), state: behind > FEW ? 'paused' : 'open', share: this.steady / STEADY, ...left, spot: 'rail0' }
  }
  private get repair(): Text {
    const { battle: { time }, desk, work, slip } = this, { shows, doing } = FAULTS[this.faults[Math.min(this.cured, FAULTS.length - 1)]]
    return !desk.id ? t('检修台倒了，正在重新支好', 'The bench is down and is being set up again') : time < slip ? t('装错了，正在拆下来', 'Wrong part. Taking it out again') : work < 0 ? shows : this.barred(desk) ? t('桌边有投影，先停着', 'A projection at the bench, work waits') : doing
  }
  /** Whether a shift wants somebody to press something at this very moment. */
  private asks(k: number): boolean {
    const { battle: { time }, nest, wicks, desk } = this
    return this.due(k) && (k === 0 ? this.heard.every(Boolean) : k === 1 ? !!nest.id && time >= this.knock && !this.spoilt : k === 2 ? this.beam < 0 && wicks.some(({ id }, a) => id && this.lights[a] < GLOW) : k === 3 && !!desk.id && this.work < 0 && time >= this.slip)
  }
  /** An earlier shift that has not set its seal: the oldest one that waits for a hand, or else simply the oldest. -1 if nothing is left over. */
  private get late() { const open = SHIFTS.flatMap((_, k) => k < this.now && this.due(k) ? [k] : []); return open.find(k => this.asks(k)) ?? open[0] ?? -1 }
  /** The shift whose buttons are shown: the one that is on, and once it has set its seal, one that is left over. */
  private get focus() { return this.due(this.now) ? this.now : this.late }
  goals(): Goal[] {
    const { battle: { time }, now, told, sealed, late } = this, quiet = sealed === SHIFTS.length
    return [
      ...this.due(now) ? [{ name: SHIFTS[now].name, ...this.task(now) }] : told > now + 1 ? [{ text: t(`下一班：${SHIFTS[now + 1].name.zh}`, `Next: ${SHIFTS[now + 1].name.en}`), state: 'open' as const, left: (now + 1) * SHIFT - time }] : [],
      ...late >= 0 ? [{ name: SHIFTS[late].name, ...this.task(late) }] : [],
      { text: quiet ? t('五枚印都在，守到交班', 'All five seals are set. Hold on until the handover') : t('交班印', 'Handover seals'), state: 'open', done: sealed, of: SHIFTS.length, left: this.until(LAST_WATCH), spot: 'gate' },
      { text: t('每一班都在自己的 60 秒里做完，核心不低于 50%', 'Every shift done in its own 60 s, and the core never below 50%'), state: this.third ? 'open' : 'lost', extra: true },
    ]
  }
  /** What the radar hears at a mast. Two of them only repeat it. */
  private voice(k: number): Text { return !this.heard.every(Boolean) ? this.heard[k] ? t('听见了，还得和另外几座比一比', 'Heard. It has to be compared with the others') : t('雷达还没扫到', 'The radar has not reached it yet') : k === this.source ? t('它先开口', 'It speaks first') : (k - this.source + 3) % 3 === 1 ? t('跟着念，慢半拍', 'Repeats it, half a beat late') : t('也跟着念，慢一拍', 'Repeats it too, a whole beat late') }
  private lamp(k: number): Text { return this.lights[k] >= GLOW ? t('满了，自己亮着', 'Full, and burning by itself') : !this.wicks[k].id ? t('被踩倒了，充进去的光还在', 'Knocked over, but the light in it is not lost') : this.beam !== k ? t('没接光', 'No beam') : this.battle.time < this.from ? t('光正在转过来', 'The beam is swinging over') : this.barred(this.wicks[k]) ? t('有投影挡着光', 'A projection stands in the light') : t('正在充', 'Filling') }
  override spots(): Spot[] {
    const { battle: { field, time }, seals, told, nest, desk, wicks, now, sealed } = this, quiet = sealed === SHIFTS.length
    const on = (k: number) => told > k && seals[k] < 0, wait = (k: number) => k * SHIFT - time, soon = (k: number) => t(`${Math.ceil(wait(k))} 秒后开始`, `Begins in ${Math.ceil(wait(k))} s`), again = ({ back }: Stand) => t(`${Math.ceil(Math.max(0, back - time))} 秒后重新支好`, `Up again in ${Math.ceil(Math.max(0, back - time))} s`)
    const place = (stand: Stand, look: 'nest' | 'wick' | 'bench', r: number) => ({ x: stand.x, y: stand.y, r, ...stand.id ? { struct: stand.id } : { look } })
    const knocking = !!nest.id && time >= this.knock && time >= SHIFT
    return [
      { key: 'gate', x: GATE[0], y: GATE[1], r: 5, struct: this.gate, kind: 'way', name: t('旧星门', 'The old gate'), note: quiet ? t('五枚印都盖好了，它不再念旧命令', 'All five seals are set, and it has stopped reading out old orders') : t('还在念一千年前的命令', 'Still reading out orders that are a thousand years old'), state: quiet ? 'done' : 'active', share: sealed / SHIFTS.length },
      ...SHIFTS.map(({ seal }, k): Spot => {
        const a = (k - 2) * .87, rest = Math.ceil(this.rested[k] - time), helper = HELPERS[k]
        return { key: 'seal' + k, x: GATE[0] + Math.cos(a) * ARC, y: GATE[1] + Math.sin(a) * ARC, r: 1.6, struct: this.marks[k], form: k + 1, kind: 'lamp', name: seal, note: seals[k] < 0 ? k > now ? t('还没轮到这一班', 'Not this shift’s turn yet') : t('还没盖上', 'Not set yet') : !helper ? t('盖好了，占了两格', 'Set, and it takes up two boxes') : rest > 0 ? t(`盖好了。他们刚来过，再歇 ${rest} 秒`, `Set. They have just been here and rest for another ${rest} s`) : t('盖好了。交了班的人还没走，可以叫', 'Set. Whoever has handed over is still around and can be called'), state: seals[k] < 0 ? 'idle' : 'done', ...helper && seals[k] >= 0 && !quiet && { act: { act: 'ally', a: k, name: helper.name, ready: rest <= 0 } } }
      }),
      ...on(0) ? MASTS.map(([x, y], k): Spot => ({ key: 'mast' + k, x, y, r: 2.4, look: 'relay', kind: 'lamp', name: t(`旧塔 ${k + 1} 号`, `Old mast ${k + 1}`), note: this.voice(k), state: this.heard[k] ? 'active' : 'idle', act: { act: 'real', a: k, name: t('就是这座', 'This is the one'), ready: this.heard.every(Boolean) } })) : [],
      ...on(1) ? [{ key: 'nest', ...place(nest, 'nest', 3), kind: 'guard' as const, name: t('卵室', 'Egg chamber'), note: wait(1) > 0 ? soon(1) : !nest.id ? again(nest) : knocking ? t(`在敲 ${SIGNS[this.sign]} ${SOUNDS[this.sign].zh}`, `Knocking ${SIGNS[this.sign]} ${SOUNDS[this.sign].en}`) : t('安静着，等下一声', 'Quiet, until the next knock'), state: !nest.id && wait(1) <= 0 ? 'lost' as const : knocking ? 'active' as const : 'idle' as const, share: nest.id ? this.health(nest.id) : 0 }] : [],
      ...on(2) ? wicks.map((wick, k): Spot => ({ key: 'lamp' + k, ...place(wick, 'wick', 2.4), kind: 'lamp', name: k ? t('左桥头的灯芯', 'Wick at the left bridge') : t('右桥头的灯芯', 'Wick at the right bridge'), note: wait(2) > 0 ? soon(2) : !wick.id && this.lights[k] < GLOW ? again(wick) : this.lamp(k), state: this.lights[k] >= GLOW ? 'done' : !wick.id && wait(2) <= 0 ? 'lost' : this.beam === k && time >= this.from && !this.barred(wick) ? 'active' : 'idle', share: this.lights[k] / GLOW, ...wait(2) <= 0 && wick.id && { act: { act: 'link', a: k, name: t('接上光束', 'Send the beam'), ready: this.beam !== k } } })) : [],
      ...on(3) ? [{ key: 'desk', ...place(desk, 'bench', 2.8), kind: 'guard' as const, name: t('检修台', 'The workbench'), note: wait(3) > 0 ? soon(3) : !desk.id ? again(desk) : this.repair, state: !desk.id && wait(3) <= 0 ? 'lost' as const : this.work >= 0 && !this.barred(desk) ? 'active' as const : 'idle' as const, share: desk.id ? this.health(desk.id) : 0, work: (this.cured + Math.max(0, this.work) / REPAIR) / FAULTS.length }] : [],
      ...told > 4 && !quiet ? FEET.map((foot, k): Spot => {
        const [x, y] = field.at(RAIL, 0, k), [ax, ay] = field.at(RAIL + .02, 0, k), [bx, by] = field.at(RAIL - .02, 0, k), rest = Math.ceil(this.feet[k] - time), past = this.past[k]
        return { key: 'rail' + k, x, y, r: field.half[k], line: Math.atan2(by - ay, bx - ax), kind: 'danger', name: k ? t('左桥的线', 'The line on the left bridge') : t('右桥的线', 'The line on the right bridge'), note: wait(4) > 0 ? soon(4) : rest > 0 ? t(`线后 ${past} 个投影。老山的${foot.zh}还要抬 ${rest} 秒`, `${past} projections behind it. Old Mountain needs another ${rest} s to lift the ${foot.en}`) : t(`线后 ${past} 个投影。老山的${foot.zh}抬好了`, `${past} projections behind it. Old Mountain has lifted the ${foot.en}`), state: wait(4) > 0 ? 'idle' : 'active', ...wait(4) <= 0 && { act: { act: 'stomp', a: k, name: t(`踩${foot.zh}`, `Stamp the ${foot.en}`), ready: rest <= 0 } } }
      }) : [],
      ...this.callers.flatMap((callers, who) => callers.coming.map(({ k, x, y, at }): Spot => ({ key: 'caller' + who + k, x, y, r: 4, look: 'landing', form: ARRIVALS[who], kind: 'danger', name: t('有投影要从这儿出来', 'Projections are about to turn up here'), note: t(`还有 ${Math.ceil(at - time)} 秒`, `In ${Math.ceil(at - time)} s`), state: 'active' }))),
    ]
  }
  /** What can be pressed for a shift. */
  private orders(k: number): Choice[] {
    const { battle: { time }, heard, nest, wicks, desk } = this, all = heard.every(Boolean)
    return [
      ...k === 0 ? MASTS.map((_, a): Choice => ({ act: 'real', a, name: t(`旧塔 ${a + 1} 号`, `Old mast ${a + 1}`), tip: this.voice(a), ready: all })) : [],
      ...k === 1 ? SOUNDS.map((name, a): Choice => ({ act: 'answer', a, name, tip: t(`卵敲 ${SIGNS[a]} 的时候回`, `When the eggs knock ${SIGNS[a]}`), ready: !!nest.id && time >= this.knock && !this.spoilt, glyph: SHAPES[a] })) : [],
      ...k === 2 ? wicks.map((wick, a): Choice => ({ act: 'link', a, name: a ? t('左桥头的灯芯', 'Wick at the left bridge') : t('右桥头的灯芯', 'Wick at the right bridge'), tip: this.lamp(a), ready: !!wick.id && this.lights[a] < GLOW && this.beam !== a, chosen: this.beam === a })) : [],
      ...k === 3 ? FAULTS.map(({ cure }, a): Choice => ({ act: 'work', a, name: cure, tip: this.work >= 0 && this.faults[this.cured] === a ? this.repair : t(`治代码 ${a + 1}`, `Cures code ${a + 1}`), ready: !!desk.id && this.work < 0 && time >= this.slip, chosen: this.work >= 0 && this.faults[this.cured] === a })) : [],
    ]
  }
  override choices(): Choice[] {
    const { battle: { time }, now, sealed, focus, late } = this
    if (sealed === SHIFTS.length && time >= LAST_WATCH - QUIET) return []
    return [
      ...late !== focus && this.asks(late) ? this.orders(late).map(choice => ({ ...choice, late: true, about: this.task(late).text })) : [],
      ...this.orders(focus),
      // The mountain keeps its feet ready for as long as its shift lasts, with or without the seal.
      ...now === 4 ? [1, 0].map((a): Choice => { const rest = Math.ceil(this.feet[a] - time); return { act: 'stomp', a, name: t(`踩${FEET[a].zh}`, `Stamp the ${FEET[a].en}`), tip: rest > 0 ? t(`还要抬 ${rest} 秒`, `Lifting it takes another ${rest} s`) : a ? t('把左桥上的投影震回去', 'Throws them back over the left bridge') : t('把右桥上的投影震回去', 'Throws them back over the right bridge'), ready: rest <= 0 } }) : [],
      ...HELPERS.flatMap(({ name, tip }, a): Choice[] => this.seals[a] >= 0 && time >= this.rested[a] ? [{ act: 'ally', a, name, tip, ready: true }] : []),
    ]
  }
}

export const FINALE: readonly MissionDef[] = [
  { n: 76, kind: 'finale', race: 'human', foe: 'dark', name: t('夜班开门', 'The Night Shift Opens Up'), limit: FIRST_WATCH, seed: 7676,
    story: t('旧星门半夜自己念起一千年前的命令，头一条是「不准来船靠岸」。命令的投影正沿着长堤走来，偏偏有两艘接班船要进港。', 'In the middle of the night the old gate begins to read out orders that are a thousand years old. The first one says that no ship may dock. Its projections come marching up the causeway, and two relief ships are due.'),
    goal: t('4:00 内让两艘接班船靠上码头', 'Both relief ships tie up at the pier within 4:00'), rule: t('雷达扫到船，才听得出舱里是谁，再点亮形状对得上的灯。船熄着灯等在外面，投影看不见它；进港的一路要护着。点错了它会往外漂，22 秒内换成对的还来得及。敌军一波比一波多，听清了就早点点灯，等太久船会自己走。船沉了或者走了都算失败。对面的裂隙打不坏。', 'Once the radar has passed a ship you know who is on board, and which lamp it is looking for. It waits outside with its own lights out, where no projection can see it, and needs cover on its way in. After a wrong lamp it drifts off, and there are 22 seconds to light the right one. Every wave is larger than the last, so do not keep it waiting. In the end it leaves. A ship that sinks or leaves loses the task. The rift on the far side cannot be destroyed.'), third: t('一次也没点错灯', 'Never a wrong lamp'),
    config: { map: 'causeway', layout: 0, rift: true, line: .54, briefed: true, sides: [
      { race: 'human', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'radar' }] },
      { race: 'dark', gold: 330, eco: 1.15, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'assault', crew: 'saws' }] }] },
    leads: [{ side: 1, wit: .82, doctrine: 'steel', fond: ['nailers', 'saws'] }],
    make: run => new OpensUp(run),
    ends: { done: t('两艘船都靠好了，夜班有人了', 'Both ships are in, and the night shift has its people'), gone: t('有一艘船没等到灯，走了', 'One ship waited for a light that never came, and left'), sunk: t('一艘接班船沉了', 'One of the relief ships went down'), late: t('时间到了，船还在外面', 'Time was up, and a ship was still outside') } },
  { n: 77, kind: 'finale', race: 'swarm', foe: 'human', name: t('接住下一拍', 'Catch the Next Beat'), limit: SECOND_WATCH, seed: 7777,
    story: t('录音带一转，旧星门念出第二条命令：「全域静默」。谁出声，投影就朝谁走过去。母后唱到一半停下来，等人接。', 'The tape begins to turn, and the old gate reads out its second order: silence everywhere. The projections make for whoever makes a sound. The queen stops in the middle of her song and waits for somebody to join in.'),
    goal: t('守住母巢之心 4:00，接上三段歌', 'Keep the hive heart safe for 4:00 and answer all three phrases'), rule: t('回声台亮哪个形状，就接哪一拍，一段四拍。漏了或者接错了，下一小节补上。每接完一段，投影会愣住几秒。对面的裂隙打不坏。', 'Answer with the shape that lights up on the echo towers. A phrase has four beats. Whatever you miss or get wrong comes round again in the next bar. After every finished phrase the projections stand still for a few seconds. The rift on the far side cannot be destroyed.'), third: t('三段都在第一小节接完', 'All three phrases in their first bar'),
    config: { map: 'canopy', layout: 0, rift: true, line: .5, briefed: true, sides: [
      { race: 'swarm', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'stingers' }] },
      { race: 'human', gold: 330, eco: 1.27, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'hammers' }] }] },
    leads: [{ side: 1, wit: .9, doctrine: 'guns', fond: ['rifles', 'hammers'] }],
    make: run => new NextBeat(run),
    ends: { done: t('三段都接上了，歌没有断', 'All three phrases were answered, and the song never broke off'), silent: t('歌没接完，时间就不够了', 'There was no time left to finish the song') } },
  { n: 78, kind: 'finale', race: 'radiant', foe: 'swarm', name: t('借你一束光', 'Lend You a Beam'), limit: THIRD_WATCH, seed: 7878,
    story: t('第三条命令是「灯火管制」。冰川上哪里一亮，虫子的投影就从冰底下往哪里钻。弦照手里有两束光，要照三处灯芯。', 'The third order says lights out. Wherever something glows on the glacier, projections of the swarm come up through the ice. Xianzhao has two beams to lend, and three wicks to lend them to.'),
    goal: t('4:20 内把三处灯芯都充满', 'Fill all three wicks within 4:20'), rule: t('每处要收 30 秒光，同时只能接两处，光跟着拍子走。旁边有投影时光被挡住，先停着。灯芯被踩灭，20 秒后重新立好，充进去的不会少。对面的裂隙打不坏。', 'Each of them takes 30 seconds of light, only two can be connected at a time, and the light keeps to the beat. A projection that stands close blocks it, and it waits. A wick that is trampled out is up again after 20 seconds, with all its light. The rift on the far side cannot be destroyed.'), third: t('没有一处灯芯被踩灭', 'No wick is ever trampled out'),
    config: { map: 'glacier', layout: 0, rift: true, line: .6, briefed: true, sides: [
      { race: 'radiant', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'archers' }] },
      // They are poor, because the columns and whatever comes out of the ground are on their side. Without anybody to lead them they would leave all the places on the map to us.
      { race: 'swarm', gold: 180, eco: .43, core: 2, ready: [{ role: 'line', crew: 'stingers' }, { role: 'assault', crew: 'rhinos' }] }] },
    leads: [{ side: 1, wit: .5, doctrine: 'even', fond: ['stingers', 'rhinos'] }],
    make: run => new BorrowedLight(run),
    ends: { done: t('三处都满了，自己亮着', 'All three are full and burn by themselves'), late: t('时间到了，还有灯芯没充满', 'Time was up, and a wick was still not full'), short: t('剩下的时间不够把灯芯充满', 'There was no time left to fill the wicks') } },
  { n: 79, kind: 'finale', race: 'dark', foe: 'radiant', name: t('把末页装回去', 'Put the Last Page Back'), limit: FOURTH_WATCH, seed: 7979,
    story: t('第四条命令是「未登记设备，一律拆除」。交班装置拆成两半摆在陨坑里，哪张单子上都没有它。零七带着手册的末页去装。', 'The fourth order says that whatever is not on the list is to be taken apart. The handover device lies in two halves in the crater, and it is on no list at all. Zero-Seven goes there with the last page of the manual.'),
    goal: t('4:30 内修好两处检修台', 'Finish the work at both benches within 4:30'), rule: t('每台依次校准、接线、试灯。桌边的投影比自己人多，活就停下，试灯停了要从头来；活一停，防线上最近的兵就回头去救。可以让人手先去一台。检修台被拆了就失败。对面的裂隙打不坏。', 'Each bench needs calibrating, wiring and a test of its lamp. Work stops while there are more projections than friends around it, and a test that stops starts over; the closest men of the line then turn back to help. You can send most hands to one bench first. If a bench is taken apart, the task is lost. The rift on the far side cannot be destroyed.'), third: t('两台试灯完成的时间相差不超过 20 秒', 'Both lamps pass their test within 20 seconds of each other'),
    config: { map: 'crater', layout: 0, rift: true, line: .45, briefed: true, sides: [
      { race: 'dark', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'nailers' }] },
      { race: 'radiant', gold: 0, eco: 1, core: 2 }] },
    leads: [],
    make: run => new LastPage(run),
    ends: { done: t('两台都修好了，灯亮着', 'Both benches are done, and their lamps burn'), bench: t('一处检修台被拆了', 'One of the benches was taken apart'), late: t('时间到了，还有一台没修完', 'Time was up, and one bench was not done'), short: t('剩下的时间不够修完', 'There was no time left to finish the work') } },
  { n: 80, kind: 'finale', race: 'meteor', foe: 'human', name: t('今夜谁值班', 'Who Is on Duty Tonight'), limit: LAST_WATCH, seed: 8080,
    story: t('旧星门念到最后一条：「无人值守，关门」。五族轮流上班，一家守一分钟，把五枚交班印盖在它面前。', 'The old gate has got to its last order: nobody on duty, lock up. The five peoples take turns, a minute each, and set their five seals right in front of it.'),
    goal: t('守住核心 5:00，盖齐五枚交班印', 'Hold the core for 5:00 and set all five handover seals'), rule: t('每分钟换一班：认旧塔，哄卵，送光，修台子，守最后一条线。没做完的随时能接着做，到时候缺一枚就失败。交了班的人还没走，叫一声就来，来过一趟要歇 70 秒。对面的裂隙打不坏。', 'A new shift every minute: find the old mast, calm the eggs, send light, mend the bench, hold the last line. What is not finished can be finished later, but one seal missing at the end loses the task. Whoever has handed over is still around, comes when called, and then rests for 70 seconds. The rift on the far side cannot be destroyed.'), third: t('每一班都在自己的 60 秒里做完，核心从未低于 50%', 'Every shift is done in its own 60 seconds, and the core never drops below 50%'),
    config: { map: 'shards', layout: 0, rift: true, line: .5, briefed: true, sides: [
      { race: 'meteor', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'slingers' }, { role: 'radar' }] },
      { race: 'human', gold: 330, eco: .84, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'hammers' }] }] },
    leads: [{ side: 1, wit: .72, doctrine: 'even', fond: ['rifles', 'hammers'] }],
    make: run => new FirstShift(run),
    ends: { done: t('五枚印都在，门开着', 'All five seals are set, and the gate stays open'), seals: t('时间到了，交班印还缺着', 'Time was up, and a seal was still missing'), short: t('剩下的时间不够把印盖齐', 'There was no time left to set the missing seals') } },
]
