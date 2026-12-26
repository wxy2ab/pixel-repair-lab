// What the maintenance machines find on the job list: two errands and two trials.
import { buildById, researchById, unitById, unitIndex } from '../content'
import { LIVING } from '../crowd'
import type { Outcome, Struct } from '../engine'
import type { Escort } from '../escorts'
import { W } from '../maps'
import { t, type Side } from '../types'
import { Mission, type Choice, type Goal, type MissionDef, type Spot } from './kit'
import { budget, Waves, type Wave } from './waves'

const SECOND = 30

// ---- 62: the rework order -------------------------------------------------------------------------
/** The salvage yard on our side of the highlands, by its number on this layout. */
const YARD = 0
/** In steps of the battle, so not a single one is lost to rounding: what one machine takes, how long the carrier needs once it has been called, and how long after the
 * second repair it sets out by itself. Whoever wants the third star may beat off an attack first and call it then. */
const REPAIR = 40 * SECOND, LOADING = 15 * SECOND, PATIENCE = 20 * SECOND, SHIFT = 270
/** The two machines beside the yard: on which side of it as seen from the road, and how much of the hull is left. A repair mends the hull as well, so the order matters. */
const IDLE = [{ turn: 1.5, hull: .4, name: t('一号机', 'Machine 1') }, { turn: -1.5, hull: .65, name: t('二号机', 'Machine 2') }] as const
const HULL = 12000, BESIDE = 8.4, MENDS = .6
/** The stone people roll up to the yard again and again: whatever has stood still for that long is part of the mountain to them. */
const CLAIMS: readonly Wave[] = [{ at: 62, site: YARD, troops: budget(34, { slinger: 3, slab: 1, roller: 2 }) }, { at: 112, site: YARD, troops: budget(52, { slinger: 3, slab: 2, ember: 2 }) }, { at: 165, site: YARD, troops: budget(72, { slinger: 3, slab: 2, roller: 3 }) }]
/** The last ones set out so many steps before the second machine is done, which brings them to the yard while the carrier is on its way. */
const RUMBLE = 22 * SECOND, ROLLING: Wave = { at: 0, site: YARD, troops: budget(46, { roller: 3, slab: 1, slinger: 2 }) }
class Rework extends Mission {
  readonly machines: { id: number; x: number; y: number; done: number }[] = []
  /** Which one is being worked on. */
  bench = 0
  held = false
  rumbled = false
  /** Steps since both of them were done, steps since the carrier was called, and whether anything has hit them since then. */
  waiting = 0
  loading = 0
  harmed = false
  readonly claims = new Waves(this.battle, CLAIMS)
  private get fixed() { return this.machines.filter(m => m.done >= REPAIR).length }
  /** Steps of work that are left on both. */
  private get todo() { return this.machines.reduce((sum, m) => sum + REPAIR - m.done, 0) }
  private call() { this.loading = 1; this.third = true; this.tell('loading') }

  /** A spot beside the yard without rocks, as close to the wished side as possible. */
  private berth(turn: number): [number, number] {
    const { field } = this.battle, { x, y } = field.spots[YARD], c = (y | 0) * W + (x | 0), [rx, ry] = field.at(field.way[c], 0, field.road[c]), to = Math.atan2(ry - y, rx - x) + turn
    for (let k = 0; k < 16; k++) {
      const a = to + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * .2, px = x + Math.cos(a) * BESIDE, py = y + Math.sin(a) * BESIDE
      let free = true
      for (let n = 0; n < 12 && free; n++) free = !field.rock[(py + Math.sin(n / 12 * Math.PI * 2) * 3 | 0) * W + (px + Math.cos(n / 12 * Math.PI * 2) * 3 | 0)]
      if (free) return [px, py]
    }
    return [x + Math.cos(to) * BESIDE, y + Math.sin(to) * BESIDE]
  }
  override open() {
    for (const { turn, hull } of IDLE) { const [x, y] = this.berth(turn); this.machines.push({ id: this.battle.erect(0, 'machine', x, y, 2.8, HULL, { frail: true, hp: HULL * hull, site: YARD }).id, x, y, done: 0 }) }
  }
  override before() {
    if (this.claims.step() >= 0) this.tell('claim', this.claims.next)
    if (!this.rumbled && this.todo <= RUMBLE) { this.rumbled = true; this.claims.release(ROLLING); this.tell('rumble') }
  }
  override act(act: string, a = -1): Outcome {
    const machine = this.machines[a]
    if (act === 'call') { if (this.loading) return 'done'; if (!this.waiting) return 'after'; this.call(); return null }
    if (act !== 'repair' || !machine) return 'unknown'
    if (machine.done >= REPAIR || a === this.bench) return 'done'
    this.bench = a
    return null
  }
  override struck(s: Struct, _amount: number, by: number) { if (by === 1 && this.loading && !this.harmed && this.machines.some(m => m.id === s.id)) { this.harmed = true; this.tell('hit') } }
  protected override judge() {
    const { battle, machines } = this, held = battle.contest.sites[YARD].owner === 0
    if (machines.some(m => !this.struct(m.id))) { this.fail('machine'); return }
    if (held !== this.held) { this.held = held; if (!this.waiting) this.tell(held ? 'yard' : 'cut') }
    if (this.loading) {
      this.third = !this.harmed
      if (++this.loading > LOADING) { this.win(); return }
    } else if (this.waiting) { if (++this.waiting > PATIENCE || this.until(SHIFT) * SECOND < LOADING + 2) this.call() } else if (held) {
      const machine = machines[this.bench], s = this.struct(machine.id)!
      machine.done++
      s.hp = Math.min(s.max, s.hp + s.max * MENDS / REPAIR)
      if (machine.done >= REPAIR) {
        this.tell('fixed', this.fixed)
        if (this.fixed === machines.length) this.waiting = 1; else this.bench = 1 - this.bench
      }
    }
    if (battle.time >= SHIFT || (this.loading ? LOADING - this.loading : this.todo + LOADING) / SECOND > this.until(SHIFT)) this.fail('late')
  }
  goals(): Goal[] {
    const { held, machines, bench, fixed, waiting, loading, harmed, claims: { coming } } = this, begun = machines.some(m => m.done > 0), all = fixed === machines.length
    return [
      { name: t('占住回收场', 'Hold the salvage yard'), text: all || held ? t('回收场在手里', 'The salvage yard is ours') : begun ? t('夺回回收场，修好的部分都在', 'Take the yard back. Nothing that was repaired is lost') : t('占住回收场', 'Hold the salvage yard'), state: all || held ? 'done' : 'open', ...!all && !held && { left: this.until(SHIFT) }, spot: 'yard' },
      { text: t('修好停机装置', 'Repair the idle machines'), state: all ? 'done' : begun && !held ? 'paused' : 'open', done: fixed, of: machines.length, share: all ? 1 : machines[bench].done / REPAIR, left: all ? undefined : this.until(SHIFT), spot: 'machine' + bench },
      ...loading ? [{ text: t('等拖车开到', 'Wait for the carrier'), state: 'open' as const, share: loading / LOADING, left: Math.max(0, (LOADING - loading) / SECOND), spot: 'machine0' }]
        : waiting ? [{ text: t('叫拖车，不叫它也会来', 'Call the carrier, or wait until it sets out'), state: 'open' as const, left: Math.max(0, (PATIENCE - waiting) / SECOND), spot: 'machine0' }]
        : coming ? [{ text: t('陨岩族来接亲戚', 'The Meteor Kin come for their cousins'), state: 'open' as const, left: this.until(coming.at) }] : [],
      { text: t('装车时没再挨一下', 'Not a scratch while they are loaded'), state: harmed ? 'lost' : 'open', extra: true },
    ]
  }
  override choices(): Choice[] {
    const { waiting, loading } = this
    if (waiting) return [{ act: 'call', name: t('叫拖车', 'Call the carrier'), tip: t('拖车 15 秒后开到。想拿第三颗星，这 15 秒里两台都不能挨打，可以先把来犯的打退再叫。', 'It takes 15 s to get here. For the third star neither machine may be hit in that time, so you may want to beat off an attack first.'), ready: !loading, chosen: loading > 0 }]
    return this.machines.map((machine, a) => {
      const { zh, en } = IDLE[a].name, done = machine.done >= REPAIR
      return { act: 'repair', a, name: t(`先修${zh}`, `Repair ${en.toLowerCase()} first`), tip: done ? t('这台已经修好了', 'This one is done') : t('修理时外壳也一起补。换一台修，已经修的部分不会白费。', 'The hull is mended along with it. Nothing is lost when you change to the other one.'), ready: !done && a !== this.bench, chosen: a === this.bench && !done }
    })
  }
  override spots(): Spot[] {
    const { battle: { contest }, held, machines, bench, loading } = this, yard = contest.sites[YARD], fixed = this.fixed === machines.length
    return [
      { key: 'yard', x: yard.x, y: yard.y, r: 6.5, kind: 'take', site: YARD, name: yard.def.name, note: fixed ? t('两台都修好了，它守不守都行', 'Both are done, it is no longer needed') : held ? t('占着它，修理就不停', 'Repairs go on as long as we hold it') : t('占住它才能修。丢了只是暂停', 'No repairs without it. Losing it only pauses them'), state: fixed ? 'done' : held ? 'active' : 'idle' },
      ...machines.map(({ id, x, y, done }, a): Spot => {
        const { zh, en } = IDLE[a].name, ready = done >= REPAIR, percent = Math.floor(done / REPAIR * 100)
        return { key: 'machine' + a, x, y, r: 2.8, kind: 'guard', name: t(zh, en), share: this.health(id), struct: id, state: ready ? 'done' : held && a === bench ? 'active' : 'idle',
          note: loading ? t(`拖车还有 ${Math.ceil((LOADING - loading) / SECOND)} 秒到`, `The carrier is here in ${Math.ceil((LOADING - loading) / SECOND)} s`) : ready ? fixed ? t('修好了，等着叫拖车', 'Done, and ready to be picked up') : t('修好了，等另一台', 'Done, waiting for the other one') : t(`修了 ${percent}%${a === bench ? held ? '，正在修' : '，暂停' : ''}`, `${percent}% repaired${a === bench ? held ? ', work is going on' : ', paused' : ''}`),
          act: { act: 'repair', a, name: t('先修这台', 'Repair this one first'), ready: !ready && a !== bench } }
      }),
    ]
  }
}

// ---- 63: do not dismantle -------------------------------------------------------------------------
const OLD = { way: .3, aside: 0, hp: 9000, r: 2.8 } as const, SHIELDED = 210, KEPT = .5, STUDIES = 2
const RADAR = ['d-forecast', 'd-sweep', 'd-mark'] as const
const COLLECTORS: readonly Wave[] = [{ at: 40, troops: budget(40, { archer: 3, mirror: 2 }) }, { at: 85, troops: budget(76, { dancer: 3, discus: 2 }) }, { at: 130, troops: budget(112, { archer: 3, mirror: 2, prism: 3 }) }, { at: 172, troops: budget(145, { dancer: 3, archer: 2, prism: 3 }) }]
class Protection extends Mission {
  tower = -1
  half = false
  studied = 0
  readonly collectors = new Waves(this.battle, COLLECTORS)
  private get known() { const { done } = this.battle.sides[0]; return RADAR.filter(id => done.has(id)).length }
  /** Seconds the missing studies take at least. The second one can only begin after the first. */
  private get needs() {
    const { known } = this, missing = STUDIES - known
    if (missing <= 0) return 0
    const running = this.battle.structs.find(s => s.side === 0 && s.project && (RADAR as readonly string[]).includes(s.project.id))?.project, next = researchById.get(RADAR[1])!.seconds
    return running ? running.left + (missing - 1) * next : known ? next : researchById.get(RADAR[0])!.seconds + next
  }
  override open() { const { battle } = this, [x, y] = battle.field.at(OLD.way, OLD.aside); this.tower = battle.erect(0, 'lighthouse', x, y, OLD.r, OLD.hp, { frail: true }).id }
  override before() { if (this.collectors.step() >= 0) this.tell('wave', this.collectors.next) }
  override struck(s: Struct, _amount: number, by: number) { if (s.id === this.tower && by === 1 && !this.half && s.hp < s.max * KEPT) { this.half = true; this.tell('half') } }
  protected override judge() {
    const { battle, known } = this
    if (known !== this.studied) { this.studied = known; if (known <= STUDIES) this.tell('study', known) }
    if (!this.struct(this.tower)) { this.fail('lighthouse'); return }
    this.third = this.health(this.tower) >= KEPT
    if (battle.time >= SHIELDED) { if (known >= STUDIES) this.win(); else this.fail('studies') }
    else if (this.needs > this.until(SHIELDED)) this.fail('studies')
  }
  goals(): Goal[] {
    const { known, tower, half, collectors: { coming } } = this, own = this.battle.structs.find(s => s.side === 0 && s.def?.role === 'radar'), project = own?.project
    return [
      { text: t('旧灯塔别让人拆了', 'Nobody takes the old lighthouse apart'), state: 'open', share: this.health(tower), left: this.until(SHIELDED), keep: true, spot: 'tower' },
      { text: !own && known < STUDIES ? t('造监听节点，做两项研究', 'Build a listening node, finish two studies') : t('完成两项雷达研究', 'Finish two radar studies'), state: known >= STUDIES ? 'done' : 'open', done: Math.min(known, STUDIES), of: STUDIES, ...project && { share: 1 - project.left / project.total } },
      ...coming ? [{ text: t('下一队收账的出发', 'The next collectors set out'), state: 'open' as const, left: this.until(coming.at) }] : [],
      { text: t('灯塔剩一半以上', 'Half of the lighthouse is left'), state: half ? 'lost' : 'open', extra: true },
    ]
  }
  override spots(): Spot[] {
    const [x, y] = this.battle.field.at(OLD.way, OLD.aside)
    return [{ key: 'tower', x, y, r: OLD.r, kind: 'guard', name: t('旧灯塔', 'The old lighthouse'), note: t('重新盖的不算，只有这一座', 'Only this one counts, no other can take its place'), share: this.health(this.tower), state: 'active', struct: this.tower }]
  }
}

// ---- 72: only borrowed for a second ---------------------------------------------------------------
const LOAN = 210, KINDS = 2
/** The listening node stands by the road, where it hears the most and where everybody comes past who gets through. */
const NODE = { way: .2, aside: 9 } as const
/** Dancers are all that comes at first, and one kind is not enough. With the third wave come chariots, but hijackers have to be drilled twice before they get one.
 * Whoever does not pay for that has to hold out until the archers come. */
const LENDERS: readonly Wave[] = [{ at: 40, troops: budget(84, { dancer: 1 }) }, { at: 80, troops: budget(160, { dancer: 1 }) }, { at: 120, troops: budget(200, { dancer: 2, prism: 3 }) }, { at: 160, troops: budget(220, { archer: 3, mirror: 2, dancer: 2 }) }]
/** Who comes with each of them, for the list on the screen: whoever wants to borrow has to know when there will be something to borrow. */
const WHO = [t('剑舞者出发', 'Blade dancers set out'), t('更多剑舞者出发', 'More blade dancers set out'), t('棱镜辇出发', 'Prism chariots set out'), t('晶弓手出发', 'Crystal archers set out')]
class Lending extends Mission {
  radar = 0
  /** The kinds of enemies that have been taken over, in their order, and how often it has been done in all. */
  readonly kinds: number[] = []
  loans = 0
  /** Whether two kinds have been taken over while the radar still stood. */
  reached = false
  /** Everybody whom somebody borrowed has hurt, for good (`crowd.idOf`). */
  readonly victims = new Set<number>()
  readonly lenders = new Waves(this.battle, LENDERS)
  /** Bodies that fight for us at the moment and will go home again. */
  private get borrowed() { const { crowd } = this.battle, list: number[] = []; for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && crowd.turnedUntil[i] && crowd.side[i] === 0 && crowd.home[i] === 1) list.push(i); return list }

  override open() { const { battle } = this, [x, y] = battle.field.at(NODE.way, NODE.aside); this.radar = battle.place(0, buildById.get('eavesdrop')!, x, y).id }
  override before() { if (this.lenders.step() >= 0) this.tell('wave', this.lenders.next) }
  override turned(i: number, _from: Side, side: Side, by: number, back: boolean) {
    if (back || side !== 0 || by < 0) return
    const kind = this.battle.crowd.type[i]
    if (!this.loans++) this.tell('loan')
    if (this.kinds.includes(kind)) return
    this.kinds.push(kind)
    if (this.kinds.length <= KINDS) this.tell('kind', this.kinds.length)
  }
  override hurt(j: number, by: number) { const { crowd } = this.battle; if (by >= 0 && crowd.side[j] === 1 && crowd.side[by] === 0 && crowd.turnedUntil[by] && crowd.home[by] === 1) this.victims.add(crowd.idOf(j)) }
  override fell(i: number) { const { crowd } = this.battle; if (!this.third && crowd.side[i] === 1 && this.victims.has(crowd.idOf(i))) { this.third = true; this.tell('helped') } }
  protected override judge() {
    const { battle } = this
    if (!this.reached) {
      if (!this.struct(this.radar)) { this.fail('radar'); return }
      if (this.kinds.length >= KINDS) this.reached = true
    }
    // Whatever has been borrowed may finish its turn first, if it has not lent a hand yet: it is home again within ten seconds.
    if (this.reached && (this.third || !this.borrowed.length || battle.time >= LOAN)) this.win()
    else if (!this.reached && battle.time >= LOAN) this.fail('late')
  }
  goals(): Goal[] {
    const { kinds, reached, third, lenders: { coming, next } } = this
    return [
      { text: reached ? t('借来的还在帮忙，等它回去', 'It is still helping out, wait until it goes home') : t('骇入两种不同的敌军', 'Take over two different kinds of enemies'), state: reached ? 'done' : 'open', done: Math.min(kinds.length, KINDS), of: KINDS, left: this.until(LOAN) },
      { text: t('监听节点别倒', 'The listening node stays up'), state: this.struct(this.radar) ? reached ? 'done' : 'open' : 'lost', share: this.health(this.radar), keep: true, spot: 'radar' },
      ...coming && !reached ? [{ text: WHO[next], state: 'open' as const, left: this.until(coming.at) }] : [],
      { text: t('倒戈的帮着击败一个', 'Somebody borrowed helps to bring one down'), state: third ? 'done' : 'open', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { crowd, time }, kinds } = this, s = this.struct(this.radar), list: Spot[] = s ? [{ key: 'radar', x: s.x, y: s.y, r: s.r, kind: 'guard', name: s.def!.name, note: t('借用登记在它里面，倒了就查不到了', 'It keeps the list of loans. Nothing can be looked up once it is gone'), share: this.health(s.id), state: 'active', struct: s.id }] : []
    for (const i of this.borrowed.slice(0, 6)) list.push({ key: 'loan' + crowd.idOf(i), x: crowd.x[i], y: crowd.y[i], r: 1.6, kind: 'way', name: unitById.get(this.kindOf(i))!.name, note: t(`借用中，${Math.ceil(crowd.turnedUntil[i] - time)} 秒后归还`, `On loan, goes back in ${Math.ceil(crowd.turnedUntil[i] - time)} s`), state: kinds.includes(crowd.type[i]) ? 'active' : 'idle', body: i })
    return list
  }
  private kindOf(i: number) { const { type } = this.battle.crowd; for (const [id, k] of unitIndex) if (k === type[i]) return id; return '' }
}

// ---- 73: stop first, then lift --------------------------------------------------------------------
const LINE = .3, NIGHT = 240, ENOUGH = 2, ASIDE = -7, SETS_OUT = .9
/** The three marked heavies: when they set out, how fast they walk, how much it takes to bring them down, and who comes along. They do not stop for anybody and do not fight
 * either: they only want to get through, and only a stasis field or an end of their strength stops them. That is why each of them is much tougher than its kind. */
const HEAVY: readonly (Wave & { unit: string; pace: number; hp: number })[] = [
  { at: 40, unit: 'thorn', pace: 1.7, hp: 14000, troops: budget(44, { slinger: 3, slab: 1 }) },
  { at: 95, unit: 'volcano', pace: 1.5, hp: 30000, troops: budget(78, { slinger: 3, slab: 2, roller: 2 }) },
  { at: 150, unit: 'hill', pace: 1.5, hp: 60000, troops: budget(116, { slinger: 3, slab: 2, ember: 2 }) }]
class Lifting extends Mission {
  readonly heavies: { escort: Escort | null; state: 'waiting' | 'coming' | 'beaten' | 'over'; held: boolean }[] = HEAVY.map(() => ({ escort: null, state: 'waiting', held: false }))
  readonly gangs = new Waves(this.battle, HEAVY)
  /** Metres of road for each whole share of the way, where they walk. */
  readonly length = (() => { const { field } = this.battle; let sum = 0; for (let k = 0; k < 24; k++) { const share = (SETS_OUT - LINE) / 24, [ax, ay] = field.at(LINE + share * k, ASIDE), [bx, by] = field.at(LINE + share * (k + 1), ASIDE); sum += Math.hypot(bx - ax, by - ay) } return sum / (SETS_OUT - LINE) })()
  private count(state: string) { return this.heavies.filter(heavy => heavy.state === state).length }
  private get gentle() { return this.heavies.some(heavy => heavy.held) }

  override before() {
    const { battle: { crowd, escorts } } = this, k = this.gangs.step()
    if (k < 0) return
    const { unit, pace, hp } = HEAVY[k], escort = escorts.send(unit, 1, SETS_OUT, LINE - .1, { aside: ASIDE, pace })
    if (!escort) return
    crowd.hp[escort.i] = crowd.max[escort.i] = hp
    Object.assign(this.heavies[k], { escort, state: 'coming' })
    this.tell('heavy', k + 1)
  }
  override frozen(j: number, by: number) {
    const { crowd } = this.battle, heavy = this.heavies.find(({ escort }) => escort && escort.i === j && escort.id === crowd.idOf(j))
    if (heavy && !heavy.held && heavy.state === 'coming' && by >= 0 && crowd.side[by] === 0) { heavy.held = true; this.tell('held') }
  }
  protected override judge() {
    const { battle } = this, { escorts } = battle
    for (const heavy of this.heavies) {
      if (!heavy.escort) continue
      if (heavy.state === 'coming') {
        if (!escorts.alive(heavy.escort)) { heavy.state = 'beaten'; heavy.escort = null; this.tell('beaten', this.count('beaten')) }
        else if (escorts.way(heavy.escort) < LINE) { heavy.state = 'over'; this.tell('over', this.count('over')) }
      } else if (!escorts.alive(heavy.escort)) heavy.escort = null
      else if (escorts.way(heavy.escort) < LINE - .08) { escorts.take(heavy.escort); heavy.escort = null }
    }
    const over = this.count('over'), beaten = this.count('beaten')
    this.third = !over && this.gentle
    if (over > HEAVY.length - ENOUGH) this.fail('line')
    else if (battle.time >= NIGHT) if (beaten >= ENOUGH) this.win(); else this.fail('heavy')
  }
  goals(): Goal[] {
    const { battle: { time }, gentle } = this, over = this.count('over'), beaten = this.count('beaten'), next = this.heavies.findIndex(heavy => heavy.state === 'waiting')
    return [
      { text: t('重装越线前把它们放倒', 'Bring the marked heavies down before the line'), state: beaten >= ENOUGH ? 'done' : 'open', done: beaten, of: ENOUGH, spot: 'line' },
      { text: t('守到天亮', 'Hold out until dawn'), state: 'open', left: this.until(NIGHT) },
      ...next >= 0 ? [{ text: t(`第 ${next + 1} 个重装出发`, `Heavy ${next + 1} sets out`), state: 'open' as const, left: HEAVY[next].at - time }] : [],
      { text: over ? t(`有 ${over} 个越过了警戒线`, `${over} of them crossed the line`) : t('一个都没越线，静滞场定住过一个', 'None crosses, and a stasis field holds one of them'), state: over ? 'lost' : gentle ? 'done' : 'open', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { field, escorts }, length } = this, [x, y] = field.at(LINE), [ax, ay] = field.at(LINE + .03), [bx, by] = field.at(LINE - .03)
    return [
      { key: 'line', x, y, r: field.half[0], line: Math.atan2(by - ay, bx - ax), kind: 'danger', name: t('警戒线', 'The warning line'), note: t('带标记的重装越过它就算没拦住', 'A marked heavy that gets past it counts as missed'), state: 'active' },
      ...this.heavies.flatMap(({ escort, state, held }, k): Spot[] => {
        if (!escort || !escorts.alive(escort)) return []
        const [hx, hy] = this.spotOf(escort), { zh, en } = unitById.get(HEAVY[k].unit)!.name, seconds = Math.ceil((escorts.way(escort) - LINE) * length / HEAVY[k].pace)
        return [{ key: 'heavy' + k, x: hx, y: hy, r: 2.6, kind: 'target', name: t(`${k + 1} 号：${zh}`, `No. ${k + 1}: ${en}`), note: state === 'over' ? t('已经越线', 'It has crossed the line') : t(`约 ${seconds} 秒后越线${held ? '' : '，还没被定住过'}`, `Crosses the line in about ${seconds} s${held ? '' : ', no stasis field has held it yet'}`), share: escorts.health(escort), state: state === 'over' ? 'lost' : 'active', body: escort.i }]
      }),
    ]
  }
}

export const DARK: readonly MissionDef[] = [
  { n: 62, kind: 'side', race: 'dark', foe: 'meteor', name: t('返工单', 'The Rework Order'), limit: SHIFT, seed: 6262,
    story: t('回收场里停着两台没人认领的旧设备。返工单上写着「修好，送走」，陨岩族却说它们早就算山的一部分。', 'Two old machines that nobody has claimed stand in the salvage yard. The rework order says “repair, send home”. The Meteor Kin say they have long been part of the mountain.'),
    goal: t('4:30 内占住回收场，依次修好两台停机装置，再守到拖车把它们接走', 'Within 4:30, hold the salvage yard, repair both machines one after the other and guard them until the carrier comes'), rule: t('占着回收场才能修，丢了只是暂停，进度都在。两台都修好就能叫拖车，15 秒后开到；不叫，它过 20 秒自己出发。任何一台毁了就失败。对面的裂隙打不坏。', 'Repairs go on while the yard is ours. Losing it only pauses them, nothing is lost. Once both are done you can call the carrier, which takes 15 s; without a call it sets out after 20 s. If either machine is destroyed, the task is lost. The rift on the far side cannot be destroyed.'), third: t('拖车来的 15 秒里，两台都没再挨一下', 'Neither machine takes a hit in the 15 s until the carrier is there'),
    config: { map: 'anvil', layout: 3, rift: true, line: .74, briefed: true, closed: ['giants', 'beam', 'dome', 'doom', 'bastion', 'vortex'], sides: [
      { race: 'dark', gold: 400, eco: 1, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'assault', crew: 'saws' }] },
      { race: 'meteor', gold: 320, eco: .5, core: 2, ready: [{ role: 'line', crew: 'slingers' }, { role: 'assault', crew: 'rollers' }] }] },
    leads: [{ side: 1, wit: .45, doctrine: 'reach', fond: ['slingers', 'rollers'] }],
    make: run => new Rework(run),
    ends: { done: t('拖车接走了两台装置', 'The carrier has picked up both machines'), machine: t('一台停机装置毁了', 'One of the machines was destroyed'), late: t('时间不够了，返工单没做完', 'There was not enough time left to finish the rework order') } },
  { n: 63, kind: 'side', race: 'dark', foe: 'radiant', name: t('禁止拆除', 'Do Not Dismantle'), limit: SHIELDED, seed: 6363,
    story: t('冰川路中间立着一座旧灯塔。光辉族说是当年借出去的，要拆走抵账。零七查不到检修记录，先把它登记成在用设备。', 'An old lighthouse stands in the middle of the glacier road. The Radiants say it was on loan and want to take it apart. Zero-Seven finds no service record and enters it as equipment in use.'),
    goal: t('守住旧灯塔 3:30，期间完成两项雷达研究', 'Keep the old lighthouse for 3:30 and finish two radar studies in that time'), rule: t('灯塔倒了就失败，重新盖的不算。研究在监听节点里做，一项接一项。对面的裂隙打不坏。', 'If the lighthouse falls, the task is lost, and no other can take its place. The studies are done in a listening node, one after the other. The rift on the far side cannot be destroyed.'), third: t('灯塔剩下一半以上', 'At least half of the lighthouse is left'),
    config: { map: 'glacier', layout: 1, rift: true, line: .7, briefed: true, closed: ['doom'], sides: [
      { race: 'dark', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'rapid' }] },
      { race: 'radiant', gold: 320, eco: .62, core: 2, ready: [{ role: 'line', crew: 'archers' }] }] },
    leads: [{ side: 1, wit: .48, doctrine: 'even', fond: ['archers', 'dancers'] }],
    make: run => new Protection(run),
    ends: { done: t('旧灯塔登记在册，谁也不拆', 'The old lighthouse is on the books, and nobody takes it apart'), lighthouse: t('旧灯塔被拆了', 'The old lighthouse was taken apart'), studies: t('剩下的时间不够做完两项雷达研究', 'There was not enough time left for two radar studies') } },
  { n: 72, kind: 'trial', race: 'dark', foe: 'radiant', name: t('只借一秒', 'Only Borrowed for a Second'), limit: LOAN, seed: 7272,
    story: t('光辉族问：借人干活，登记了吗？零七翻出监听节点里的借用单，决定当场填两张。', 'Borrowing somebody for work, ask the Radiants, has that been signed for? Zero-Seven finds the loan forms in the listening node and decides to fill in two on the spot.'),
    goal: t('3:30 内让骇入机借来两种不同的敌军，监听节点一直立着', 'Within 3:30, have hijackers take over two different kinds of enemies while the listening node stands'), rule: t('夜行车库换成骇入组才有骇入机，没练过的只借得动轻装。借来的几秒后自己回去。开局那座监听节点倒了或卖了就失败。对面的裂隙打不坏。', 'Hijackers come from a night garage set to them, and only manage light troops until they are drilled. Whoever is taken over goes home after some seconds. If the listening node from the start falls or is sold, the task is lost. The rift on the far side cannot be destroyed.'), third: t('倒戈的敌军帮忙击败一个敌人', 'Somebody taken over helps to bring an enemy down'),
    config: { map: 'glacier', layout: 13, rift: true, line: .7, briefed: true, closed: ['drop'], sides: [
      { race: 'dark', gold: 340, eco: 1, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'vehicles', crew: 'gravities' }, { role: 'rapid' }] },
      { race: 'radiant', gold: 300, eco: .75, core: 2, ready: [{ role: 'assault', crew: 'dancers', level: 3 }, { role: 'assault', crew: 'dancers', level: 2 }] }] },
    leads: [{ side: 1, wit: .7, doctrine: 'steel', duties: { base: false, sites: true, tactics: true, crews: false } }],
    make: run => new Lending(run),
    ends: { done: t('借用单填好，人也还了', 'The forms are filled in, and everybody is back home'), radar: t('监听节点没了，借用单也没了', 'The listening node is gone, and the loan forms with it'), late: t('天亮前没借到两种不同的敌军', 'Fewer than two different kinds were taken over before dawn') } },
  { n: 73, kind: 'trial', race: 'dark', foe: 'meteor', name: t('先停再抬', 'Stop First, Then Lift'), limit: NIGHT, seed: 7373,
    story: t('三个大块头要从检修区中间走过去，谁拦都不停，可地基撑不住。工单上写着：先停稳，再抬走。', 'Three big ones want to walk straight through the service area and stop for nobody, but the floor will not bear them. The work order says: stop first, then lift.'),
    goal: t('守 4:00，三个带标记的重装至少有两个没走到警戒线就被放倒', 'Hold out for 4:00 and bring down at least two of the three marked heavies before they reach the warning line'), rule: t('它们只管往前走，不还手，两个越过警戒线就失败。静滞机出自拆解熔炉的静滞组，巨像也定得住。对面的裂隙打不坏。', 'They just keep walking and never strike back. If two of them cross the line, the task is lost. Stasis engines come from a breaker forge set to them and hold even giants. The rift on the far side cannot be destroyed.'), third: t('三个都没越线，其中一个被静滞场定住过', 'None of the three crosses, and a stasis field holds at least one of them'),
    config: { map: 'anvil', layout: 11, rift: true, line: .72, briefed: true, sides: [
      { race: 'dark', gold: 420, eco: 1, core: 3, ready: [{ role: 'line', crew: 'nailers' }, { role: 'assault', crew: 'grapplers' }] },
      { race: 'meteor', gold: 380, eco: .95, core: 3, ready: [{ role: 'line', crew: 'slingers' }, { role: 'assault', crew: 'splitters' }] }] },
    leads: [{ side: 1, wit: .75, doctrine: 'steel', fond: ['thorns', 'slingers'] }],
    make: run => new Lifting(run),
    ends: { done: t('重装都轻轻放下了', 'The heavies were set down gently'), line: t('两个重装越过了警戒线', 'Two of the heavies crossed the warning line'), heavy: t('天亮时放倒的重装不够两个', 'Fewer than two heavies were down by dawn') } },
]
