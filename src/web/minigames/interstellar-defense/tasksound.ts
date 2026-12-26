// What one hears of a task while it runs: every fact it reports, and its places. An egg knocks from inside now and then, a quarry
// machine takes its bite, the echo tower whose turn it is hums its note. It only listens; the battle does not know that it is here.
import type { Place } from '../star-claw/mixer'
import type { Spot } from './missions/kit'
import type { Session } from './session'
import { isSign, play, type SignId } from './signs'

/** Facts, by the sign that is heard for them. */
type Groups = Partial<Record<SignId | 'nothing' | 'seal:n', string>>
type Heard = readonly (SignId | 'seal:n')[]
const byFact = (groups: Groups): ReadonlyMap<string, Heard> => new Map((Object.entries(groups) as [keyof Groups, string][]).flatMap(([sign, facts]) => facts.split(' ').map(id => [id, sign === 'nothing' ? [] : [sign]] as const)))
/** What means the same in every task. */
const FACTS = byFact({
  warning: 'wave gang party column caller claim nails flicker crews rack heavy clouds tight left right visit-one visit-two', repelled: 'beaten dry hush silent machine down', loss: 'lost over pit touched', arrived: 'home passed docked',
  crack: 'half hit', lit: 'full course bench', unlit: 'dark snuffed', 'beam:off': 'cut', known: 'study marked kind held',
})
/** And what means something else in one of them. Nothing is heard where the battle makes a sound of its own. */
const OWN: Readonly<Record<number, ReadonlyMap<string, Heard>>> = {
  56: byFact({ shuttle: 'depart' }), 57: byFact({ relay: 'answer', unlit: 'cut' }), 58: byFact({ warning: 'turn' }), 59: byFact({ nothing: 'right' }), 60: byFact({ ship: 'sail go' }), 61: byFact({ beam: 'light', known: 'load' }),
  62: byFact({ stir: 'rumble', known: 'yard loading', 'repair:light': 'fixed' }), 64: byFact({ nothing: 'bite' }), 65: byFact({ known: 'glow', child: 'landed', loss: 'hurt taken', lit: 'found all' }), 66: byFact({ nothing: 'hit' }), 67: byFact({ unlit: 'soaked' }),
  69: byFact({ known: 'stinger rhino', lit: 'cloud charge' }), 70: byFact({ known: 'mirror' }), 71: byFact({ ship: 'launch' }), 72: byFact({ paper: 'loan', lit: 'helped' }), 74: byFact({ lit: 'dozen' }), 75: byFact({ stir: 'step' }),
  78: byFact({ stir: 'moths' }), 79: byFact({ 'beam:off': 'held', unlit: 'flicker', 'repair:wire': 'wire', 'repair:light': 'test' }),
  // Every shift is announced and sets its seal, and whoever has handed over comes when somebody calls.
  80: byFact({ shift: 'scan nest light bench line', 'seal:n': 'scan-done nest-done light-done bench-done line-done', loss: 'nest-down bench-down', unlit: 'wick-down', known: 'heard', wrong: 'echo slip', caught: 'answered', lit: 'glow cured', again: 'unfinished', arrived: 'ally-guard ally-swarm ally-light ally-crew', repelled: 'quiet' }),
}
/** The watch without an end: a breath, and three sheets on the table; then it is quiet for a moment. */
const ENDLESS: ReadonlyMap<string, Heard> = new Map([['held', ['repelled', 'choice']], ['take', ['chosen', 'rest']]])
/** What a fact of a task sounds like, `n` being the so-manieth of its kind. A fact that is called like a sign, or like one of a row of them (`seal:3`), needs no entry above. */
export function signsOf(task: number | undefined, id: string, n = 1): readonly SignId[] {
  if (!task && id === 'held' && n % 10 === 0) return ['milestone', 'choice']
  const known = (task ? OWN[task] : ENDLESS)?.get(id) ?? FACTS.get(id)
  return known ? known.map(sign => sign === 'seal:n' ? `seal:${n}` : sign).filter(isSign) : [`${id}:${n}`, id].filter(isSign).slice(0, 1)
}

type Watched = Pick<Session, 'battle' | 'ledger' | 'mission'> & { plan: { task?: number } }
const between = (from: number, to: number) => from + Math.random() * (to - from)
/** Seconds between two signs of the same moment, so that each of them can be understood. */
const APART = .7
/** The task in which one sings along, the one in which light travels with the song, so many seconds from beat to beat, and the last one, in which there is a little of everything. */
const SONG = 77, LIGHT = 78, PULSE = 4, LAST = 80
const SHAPES = ['circle', 'triangle', 'square'] as const, MARKS = '●▲■'
/** What announces a landing is heard from where it lands. */
const LANDS: ReadonlySet<string> = new Set(['caller', 'left', 'right', 'visit-one', 'visit-two', 'moths', 'glow', 'landed'])
/** What goes on at a bench: the stages of the work, by the fact that begins them. */
const STAGES: ReadonlyMap<string, SignId> = new Map([['wire', 'repair:wire'], ['test', 'repair:light']]), REPAIRS = ['repair:tune', 'repair:wire', 'repair:light'] as const
export class TaskSound {
  /** Entries of the time line already heard. */
  private read: number
  private wait = 0
  /** When a place is heard again, by the seconds of the battle. */
  private readonly due = new Map<string, number>()
  private readonly bitten = new Map<number, number>(); private readonly rung = new Set<string>(); private readonly stage = new Map<string, SignId>()
  private fresh = true
  /** The beat that is on, if any: seconds left of it, whether it still wants its note, and how many have been caught. */
  private lit = false; private left = 0; private open = false; private caught = 0
  /** What was going on at the places of the last task. */
  private readonly busy = new Set<string>()
  private pulse = 0
  constructor(private readonly session: Watched, private readonly place: (x: number, y: number) => Place, private readonly sign: typeof play = play) { this.read = session.ledger.marks.length; this.pulse = Math.floor(session.battle.time / PULSE) }
  /** Once a frame, also while the sound is off: nobody wants to hear afterwards what he has missed. */
  tick(dt: number, moving: boolean) {
    const { ledger: { marks }, plan: { task }, battle: { time }, mission } = this.session, heard: { id: SignId; pan: number }[] = []
    for (; this.read < marks.length; this.read++) {
      const { k, id, n = 1 } = marks[this.read]
      if (k !== 'task' || !id) continue
      const spot = LANDS.has(id) ? mission?.spots().findLast(o => o.look === 'landing') : undefined, pan = spot ? this.place(spot.x, spot.y).pan : 0, stage = STAGES.get(id)
      heard.push(...signsOf(task, id, n).map(sign => ({ id: sign, pan })))
      if (id === 'step') this.due.set('bed', time + 6)
      if (stage) this.stage.set('bench' + (n - 1), stage)
    }
    heard.slice(-3).forEach(({ id, pan }, i) => { this.sign(id, { after: i * APART, pan }) })
    if (!moving || !mission) return
    if (task === SONG || task === LAST) this.song()
    this.wait -= dt
    if (this.wait <= 0) { this.wait = .2; this.around(task); this.fresh = false }
  }
  private at(id: SignId, { x, y }: { x: number; y: number }, by = 1) { const { pan, gain } = this.place(x, y); this.sign(id, { pan, gain: gain * by }) }
  private again(key: string, from: number, to: number) { const { battle: { time } } = this.session, due = this.due.get(key); if (due !== undefined && time < due) return false; this.due.set(key, time + between(from, to)); return due !== undefined }
  /** Whatever stands on the field and has a sound of its own. */
  private around(task: number | undefined) {
    const { battle: { structs, time }, mission } = this.session, beat = Math.floor(time / PULSE), pulse = task === LIGHT && beat > this.pulse
    this.pulse = beat
    const spots = mission!.spots(), nests = structs.filter(s => s.alive && s.thing === 'nest'), sought = nests.filter(s => spots.some(o => o.struct === s.id && o.state === 'active'))
    // One clutch at a time, and above all the one that somebody is after.
    if (nests.length && task !== LAST && this.again('nest', 8, 14)) { const list = sought.length ? sought : nests; this.at('knock:egg', list[Math.floor(Math.random() * list.length)], sought.length ? 1 : .7) }
    for (const s of structs) if (s.thing === 'quarry') { const last = this.bitten.get(s.id); this.bitten.set(s.id, s.firedAt); if (last !== undefined && s.firedAt > last) this.at('quarry', s) }
    for (const spot of spots) {
      const { key, look, state } = spot, active = state === 'active'
      if (look === 'bed' && this.again('bed', 7, 10)) this.at('snore', spot)
      if (look === 'echo' && task !== SONG) this.ring(spot)
      if (pulse && active && spot.kind === 'lamp') this.at('pulse', spot)
      // Somebody is at work there.
      if (active && /^(bench|machine)\d/.test(key) && this.again(key, 6, 10)) this.at(this.stage.get(key) ?? 'repair:tune', spot, .7)
      if (task === LAST) this.shift(spot, active)
    }
  }
  /** The last task tells little and shows more: a mast the radar has heard, a beam that arrives, a repair that has begun. */
  private shift(spot: Spot, active: boolean) {
    const { key } = spot, begun = active && !this.busy.has(key)
    if (active) this.busy.add(key); else this.busy.delete(key)
    if (this.fresh) return
    if (begun && /^mast\d/.test(key)) this.at('relay', spot, .8)
    if (begun && /^lamp\d/.test(key)) this.at('beam', spot)
    if (key === 'desk' && active && (this.again(key, 3.5, 5) || begun)) this.at(REPAIRS[this.session.mission!.choices().find(o => o.act === 'work' && o.chosen)?.a ?? 0], spot, begun ? 1 : .6)
  }
  /** An echo tower sings when it is rung. The one whose turn it is hums to itself, so one can also find it with closed eyes. */
  private ring(spot: Spot) {
    const { key, state, form = 1 } = spot, tone = `echo:${SHAPES[form - 1]}` as const
    if (state === 'done') { if (!this.rung.has(key)) { this.rung.add(key); if (!this.fresh) this.at(tone, spot) } }
    else if (state === 'active' && this.again(key, 9, 14)) this.at(tone, spot, .45)
  }
  /** The song: a tower lights up at every beat, and that must be heard as well, even when it is the same one twice in a row. In the last task it is the eggs that ask. Whoever presses gets an answer at once. */
  private song() {
    const mission = this.session.mission!, spot = mission.spots().find(o => o.state === 'active' && (o.look === 'echo' || o.key === 'nest')), goal = spot && mission.goals().find(o => o.spot === spot.key), left = goal?.left ?? 0, open = !!spot && mission.choices().some(o => o.glyph && o.ready), caught = goal?.done ?? 0
    if (spot) {
      const shape = spot.look === 'echo' ? (spot.form ?? 1) - 1 : [...MARKS].findIndex(mark => spot.note?.zh.includes(mark))
      if ((!this.lit || left > this.left + .5) && SHAPES[shape]) this.at(`beat:${SHAPES[shape]}`, spot, open ? 1 : .5)
      else if (this.open && !open) this.sign(caught > this.caught ? 'caught' : 'wrong')
    }
    this.lit = !!spot; this.left = left; this.open = open; this.caught = caught
  }
}
