// What the swarm has to settle: two errands and two trials.
import { buildById, drillId, researchById, unitIndex } from '../content'
import type { Struct } from '../engine'
import { THINGS } from '../things'
import { t, type Squad, type Text } from '../types'
import { Mission, type Choice, type Goal, type MissionDef, type Spot } from './kit'
import { budget, Waves, type Wave } from './waves'

// ---- 58: not one nest missing ----------------------------------------------------------------------
/** The places whose egg chambers have to be kept warm until the clutch hatches. */
const NESTS = [3, 2, 0] as const, HATCH = 210, SHELL = 2200
/** Which nest a party is after is thrown anew in every battle: `to` and `then` count in that order. Whoever has a `then` thinks better of it on his way. */
const PARTIES: readonly { at: number; to: number; then?: number; troops: readonly Squad[] }[] = [
  { at: 14, to: 0, troops: budget(38, { trooper: 3, hammer: 1 }) }, { at: 50, to: 1, troops: budget(60, { trooper: 2, aegis: 1, hammer: 2 }) }, { at: 84, to: 0, then: 2, troops: budget(84, { trooper: 2, aegis: 1, sniper: 2 }) },
  { at: 116, to: 1, troops: budget(74, { trooper: 2, hammer: 2 }) }, { at: 118, to: 2, troops: budget(74, { trooper: 2, aegis: 1, rocketeer: 2 }) }, { at: 148, to: 2, then: 0, troops: budget(130, { trooper: 2, aegis: 2, hammer: 3 }) },
]
/** Seconds after which a party changes its mind, and metres a second on the march. */
const DOUBTS = 17, STRIDE = 4.4
/** Three nests, and an enemy who never says for long which one he is after. */
class NotOneMissing extends Mission {
  readonly nests: { site: number; id: number; lost: boolean }[] = []
  /** In which order the parties count the nests. */
  order: number[] = []
  /** What has set out so far: which nest it is after, when it thinks better of it or -1, for which one, and whether it is still about. */
  readonly parties: { nest: number; turn: number; then: number; gone: boolean }[] = []
  /** How many parties have changed their minds, and how many have been beaten. */
  swerved = 0; beaten = 0
  readonly waves = new Waves(this.battle, [])
  private get lost() { return this.nests.filter(nest => nest.lost).length }

  override open() {
    const { battle } = this
    for (const site of NESTS) { const [x, y] = this.beside(site, THINGS.nest.r); this.nests.push({ site, id: battle.erect(0, 'nest', x, y, THINGS.nest.r, SHELL, { site }).id, lost: false }) }
    const rest = NESTS.map((_, k) => k)
    while (rest.length) this.order.push(...rest.splice(Math.floor(battle.random() * rest.length), 1))
  }
  /** The nest itself, or the next one that still stands. */
  private aim(to: number) { const { order, nests } = this; for (let k = 0; k < order.length; k++) { const nest = order[(to + k) % order.length]; if (!nests[nest].lost) return nest } return order[to] }
  override before() {
    const { battle: { time }, nests, parties } = this
    for (const { at, to, then, troops } of PARTIES.slice(parties.length)) {
      if (time < at) break
      const nest = this.aim(to), next = then === undefined ? -1 : this.aim(then)
      this.waves.sent.push(this.waves.release({ at, site: nests[nest].site, troops }))
      parties.push({ nest, turn: next >= 0 && next !== nest ? time + DOUBTS : -1, then: next, gone: false })
      this.tell('party', parties.length)
    }
    parties.forEach((party, k) => {
      if (party.gone) return
      const doubts = party.turn >= 0 && time >= party.turn, lost = nests[party.nest].lost
      if (!doubts && !lost) return
      // Whoever has nothing left to go for looks for the next nest.
      party.nest = this.aim(this.order.indexOf(doubts && !nests[party.then].lost ? party.then : party.nest)); party.turn = -1
      this.waves.turn(k, nests[party.nest].site)
      if (doubts) this.tell('turn', ++this.swerved)
    })
  }
  protected override judge() {
    const { battle, nests, parties } = this
    nests.forEach(nest => {
      if (nest.lost) return
      const chamber = this.struct(nest.id), fallen = battle.contest.sites[nest.site].owner !== 0
      if (chamber && !fallen) return
      // The clutch goes with the place it lies in.
      if (chamber) battle.clear(chamber)
      nest.lost = true; this.tell('lost', this.lost)
    })
    if (battle.ticks % 15 === 0) parties.forEach((party, k) => { if (!party.gone && this.waves.left(k) < 3) { party.gone = true; if (!nests[party.nest].lost) this.tell('beaten', ++this.beaten) } })
    this.third = !this.lost
    if (this.lost > 1) this.fail('nests'); else if (battle.time >= HATCH) this.win()
  }
  private place(k: number) { return this.battle.contest.sites[NESTS[k]].def.name }
  /** Whoever of a party is closest to the nest it is after, and about how many seconds he still needs. */
  private vanguard(k: number): { i: number; left: number } | null {
    const { crowd } = this.battle, { nest } = this.parties[k], { x, y } = this.battle.contest.sites[this.nests[nest].site], own = new Set(this.waves.sent[k])
    let best = -1, far = Infinity
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === 1 && crowd.side[i] === 1 && own.has(crowd.idOf(i))) { const d = Math.hypot(crowd.x[i] - x, crowd.y[i] - y); if (d < far) { far = d; best = i } }
    return best < 0 ? null : { i: best, left: Math.max(0, far - 9) / STRIDE }
  }
  goals(): Goal[] {
    const { nests, parties, lost } = this, now = parties.flatMap((party, k) => { const first = party.gone ? null : this.vanguard(k); return first ? [{ nest: party.nest, left: first.left }] : [] }).sort((a, b) => a.left - b.left)[0], next = PARTIES[parties.length]
    return [
      { text: t('守到这一窝孵出来', 'Hold until the clutch hatches'), state: 'open', left: this.until(HATCH) },
      { text: t('还在的卵室，至少留两处', 'Egg chambers left, at least two'), state: lost > 1 ? 'lost' : 'open', done: nests.length - lost, of: nests.length, keep: true },
      ...now ? [{ text: now.left < 1 ? t(`${this.place(now.nest).zh}的卵室正挨打`, `The chamber at the ${this.place(now.nest).en.toLowerCase()} is under attack`) : t(`一队人朝${this.place(now.nest).zh}去了`, `A party is after the ${this.place(now.nest).en.toLowerCase()}`), state: 'open' as const, ...now.left >= 1 && { left: now.left }, spot: 'nest' + now.nest }]
        : next ? [{ text: t('下一队人出发', 'The next party sets out'), state: 'open' as const, left: this.until(next.at) }] : [],
      { text: t('三处都还在', 'All three are still there'), state: lost ? 'lost' : 'open', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle: { crowd }, nests, parties } = this, first = parties.map((party, k) => party.gone ? null : this.vanguard(k))
    return [
      ...nests.map((nest, k): Spot => {
        const [x, y] = this.beside(nest.site, THINGS.nest.r), { zh, en } = this.place(k), left = Math.min(...parties.map((party, n) => party.nest === k && first[n] ? first[n].left : Infinity))
        return { key: 'nest' + k, x, y, r: THINGS.nest.r, kind: 'guard', site: nest.site, name: t(`${zh}的卵室`, `Egg chamber at the ${en.toLowerCase()}`), note: nest.lost ? t('这一窝没了', 'This clutch is gone') : left < 1 ? t('正在挨打', 'Under attack') : left < Infinity ? t(`有一队人过来，大约 ${Math.ceil(left)} 秒`, `A party is on its way, about ${Math.ceil(left)} s`) : t('里面还在敲', 'Something keeps knocking in there'), share: this.health(nest.id), state: nest.lost ? 'lost' : left < Infinity ? 'active' : 'idle', ...!nest.lost && { struct: nest.id } }
      }),
      ...parties.flatMap((party, k): Spot[] => { const one = first[k]; return one ? [{ key: 'party' + k, x: crowd.x[one.i], y: crowd.y[one.i], r: 3, kind: 'danger', name: t('突击小队', 'Raiding party'), note: t(`冲着${this.place(party.nest).zh}去的`, `After the ${this.place(party.nest).en.toLowerCase()}`), state: 'active', body: one.i }] : [] }),
    ]
  }
}

// ---- 59: the beat they got wrong --------------------------------------------------------------------
/** The places beside the three echo towers, and what each tower looks and sounds like. */
const TOWERS = [2, 3, 4] as const, SONG = 240
const TONES: readonly { glyph: string; name: Text; sound: Text }[] = [
  { glyph: 'circle', name: t('圆', 'circle'), sound: t('一声长的', 'one long note') }, { glyph: 'triangle', name: t('三角', 'triangle'), sound: t('三声短的', 'three short notes') }, { glyph: 'square', name: t('方', 'square'), sound: t('两声重的', 'two heavy notes') },
]
/** Seconds a tower says nothing after somebody has rung it out of turn. */
const HUSH = 12
/** Three towers and one song. Taking the place rings the tower; out of turn it falls silent for a while and has to be rung once more. */
class WrongBeat extends Mission {
  /** The song: which tower comes when. */
  order: number[] = []
  readonly towers = TOWERS.map(site => ({ site, held: false, lit: false, hush: -1 }))
  wrong = 0
  /** Towers the player has rung by hand since the last step. */
  private readonly rung: number[] = []
  private get lit() { return this.towers.filter(tower => tower.lit).length }
  /** The tower whose turn it is, or undefined at the end. */
  private get turn(): number | undefined { return this.order[this.lit] }

  override open() { const rest = TOWERS.map((_, k) => k); while (rest.length) this.order.push(...rest.splice(Math.floor(this.battle.random() * rest.length), 1)) }
  private ring(k: number) {
    const tower = this.towers[k]
    if (tower.lit) return
    if (k === this.turn) { tower.lit = true; this.tell('right', this.lit) } else { tower.hush = this.battle.time + HUSH; this.tell('wrong', ++this.wrong) }
  }
  private ready(k: number) { const { held, lit, hush } = this.towers[k]; return held && !lit && this.battle.time >= hush && !this.rung.includes(k) }
  override act(act: string, a = -1) {
    if (act !== 'ring' || !this.towers[a]) return 'unknown'
    if (this.towers[a].lit) return 'done'
    if (!this.towers[a].held) return 'foreign'
    if (!this.ready(a)) return 'cooling'
    this.rung.push(a)
    return null
  }
  protected override judge() {
    const { battle: { contest, time }, towers } = this
    towers.forEach((tower, k) => {
      const held = contest.sites[tower.site].owner === 0
      if (held === tower.held) return
      tower.held = held
      if (held) this.ring(k); else if (!tower.lit) this.tell('taken', k + 1)
    })
    for (const k of this.rung.splice(0)) if (towers[k].held) this.ring(k)
    this.third = !this.wrong && this.lit === towers.length
    if (this.lit === towers.length) this.win(); else if (time >= SONG) this.fail('late')
  }
  private place(k: number) { return this.battle.contest.sites[TOWERS[k]].def.name }
  goals(): Goal[] {
    const { order, lit, turn, wrong } = this, [a, b, c] = order.map(k => TONES[k].name)
    return [
      { text: t(`依次唱响：${a.zh}、${b.zh}、${c.zh}`, `Ring in this order: ${a.en}, ${b.en}, ${c.en}`), state: lit === order.length ? 'done' : 'open', done: lit, of: order.length, left: this.until(SONG) },
      ...turn !== undefined ? [{ text: t(`现在轮到${TONES[turn].name.zh}，在${this.place(turn).zh}`, `Now the ${TONES[turn].name.en}, at the ${this.place(turn).en.toLowerCase()}`), state: 'open' as const, spot: 'echo' + turn }] : [],
      { text: t('一次都没唱错', 'Not one wrong beat'), state: wrong ? 'lost' : 'open', extra: true },
    ]
  }
  override choices(): Choice[] {
    return this.order.map(k => { const { lit, hush, held } = this.towers[k], { glyph, name, sound } = TONES[k]; return { act: 'ring', a: k, name: t(`敲${name.zh}的`, `Ring the ${name.en}`), tip: lit ? t('已经唱响了', 'It is singing already') : held && this.battle.time < hush ? t(`刚才没轮到它，再安静 ${Math.ceil(hush - this.battle.time)} 秒`, `It was not its turn. Silent for ${Math.ceil(hush - this.battle.time)} s more`) : held ? t(`${sound.zh}。轮到它的时候再敲`, `It gives ${sound.en}. Ring it when its turn comes`) : t('占下旁边的据点，它自己就会响', 'It rings by itself once the place beside it is ours'), ready: this.ready(k), done: lit, glyph } })
  }
  override spots(): Spot[] {
    const { turn, battle: { time } } = this
    return this.towers.map(({ site, held, lit, hush }, k) => {
      const [x, y] = this.beside(site, THINGS.echo.r), { name, sound, glyph } = TONES[k]
      return { key: 'echo' + k, x, y, r: THINGS.echo.r, look: 'echo', site, form: k + 1, glyph, kind: lit ? 'lamp' : 'take', name: t(`${name.zh}形回声台`, `Echo tower with the ${name.en}`), note: lit ? t('唱响了', 'It is singing') : time < hush ? t(`唱早了，再安静 ${Math.ceil(hush - time)} 秒`, `Too early. Silent for ${Math.ceil(hush - time)} s more`) : k === turn ? held ? t('轮到它了，再敲一次', 'Its turn has come, ring it once more') : t(`轮到它了，${sound.zh}`, `Its turn: ${sound.en}`) : t(`还没轮到它，${sound.zh}`, `Not its turn yet: ${sound.en}`), state: lit ? 'done' : k === turn ? 'active' : 'idle', ...!lit && held && { act: { act: 'ring', a: k, name: t('敲一下', 'Ring it'), ready: this.ready(k) } } }
    })
  }
}

// ---- 68: hush, cannon -------------------------------------------------------------------------------
/** The three guns, by road, share of the way and metres beside its middle. */
const PITS = [{ road: 0, way: .54, aside: 3 }, { road: 1, way: .54, aside: -3 }, { road: 0, way: .66, aside: 0 }] as const, CURFEW = 180, EARLY = 120
/** Whoever comes to look after the guns. */
const GUARDS: readonly Wave[] = [{ at: 40, troops: budget(18, { trooper: 3, aegis: 2 }) }, { at: 80, troops: budget(26, { trooper: 2, aegis: 1, hammer: 2 }) }, { at: 125, troops: budget(56, { trooper: 2, aegis: 2, hammer: 2, cannon: 1 }) }]
/** Three guns that never stop, and brood pits that cannot stand the noise. */
class HushCannon extends Mission {
  readonly guns: { id: number; x: number; y: number; down: boolean }[] = []
  /** The pits that stood there from the start. Whatever is dug later is not one of them. */
  pits: number[] = []
  private gone = 0
  readonly waves = new Waves(this.battle, GUARDS)
  private get down() { return this.guns.filter(gun => gun.down).length }

  override open() {
    const { battle } = this, howitzer = buildById.get('howitzer')!
    for (const { road, way, aside } of PITS) { const [x, y] = battle.field.at(way, aside, road), { id } = battle.place(1, howitzer, x, y); this.guns.push({ id, x, y, down: false }) }
    this.pits = battle.structs.filter(s => s.side === 0 && s.def?.role === 'line').map(s => s.id)
  }
  override before() { const wave = this.waves.step(); if (wave >= 0) this.tell('wave', wave + 1) }
  protected override judge() {
    const { battle: { time }, guns, pits } = this, left = pits.filter(id => this.struct(id)).length
    for (const gun of guns) if (!gun.down && !this.struct(gun.id)) { gun.down = true; this.tell('hush', this.down) }
    if (pits.length - left > this.gone) { this.gone = pits.length - left; this.tell('pit', this.gone) }
    this.third = this.down === guns.length && time < EARLY
    if (!left) this.fail('pits'); else if (this.down === guns.length) this.win(); else if (time >= CURFEW) this.fail('late')
  }
  goals(): Goal[] {
    const { guns, down, pits } = this, left = pits.filter(id => this.struct(id)).length, late = this.battle.time >= EARLY
    return [
      { text: t('让三门重炮闭嘴', 'Silence the three guns'), state: down === guns.length ? 'done' : 'open', done: down, of: guns.length, left: this.until(CURFEW), spot: 'gun' + Math.max(0, guns.findIndex(gun => !gun.down)) },
      { text: t('开局的育虫坑，至少留一座', 'Brood pits from the start, at least one'), state: left ? 'open' : 'lost', done: left, of: pits.length, keep: true, spot: 'pit0' },
      { text: t('2:00 之前全部闭嘴', 'All silent before 2:00'), state: late && down < guns.length ? 'lost' : 'open', ...!late && { left: this.until(EARLY) }, extra: true },
    ]
  }
  override spots(): Spot[] {
    return [
      ...this.guns.map((gun, k): Spot => ({ key: 'gun' + k, x: gun.x, y: gun.y, r: THINGS.gunpit.r, look: 'gunpit', form: 2, kind: 'target', name: t(`${k + 1} 号炮位`, `Gun pit ${k + 1}`), note: gun.down ? t('安静了', 'It is quiet') : t('撼星重炮，一直在响', 'A starshaker howitzer that never stops'), share: this.health(gun.id), state: gun.down ? 'done' : 'active', ...!gun.down && { struct: gun.id } })),
      ...this.pits.flatMap((id, k): Spot[] => { const s = this.struct(id); return s ? [{ key: 'pit' + k, x: s.x, y: s.y, r: s.r, kind: 'guard', name: t('开局的育虫坑', 'Brood pit from the start'), note: t('后来再挖的不算', 'Pits dug later do not count'), share: this.health(id), state: 'idle', struct: id }] : [] }),
    ]
  }
}

// ---- 69: first, let them hear ------------------------------------------------------------------------
const LESSON = 240, STINGER = unitIndex.get('stinger')!, RHINO = unitIndex.get('rhino')!, LAST = 3
const PUPILS = [{ unit: 'stinger', type: STINGER, role: 'line', name: t('刺虫', 'stingers'), show: t('毒雾', 'a cloud of venom') }, { unit: 'rhino', type: RHINO, role: 'assault', name: t('犀角虫', 'rhinos'), show: t('冲撞', 'the great charge') }] as const
const NOISE: readonly Wave[] = [{ at: 40, troops: budget(100, { nailer: 3, saw: 1 }) }, { at: 80, troops: budget(380, { nailer: 3, magnet: 1, saw: 2 }) }, { at: 125, troops: budget(480, { nailer: 2, magnet: 1, grappler: 2 }) }, { at: 168, troops: budget(900, { nailer: 2, magnet: 1, saw: 2, gravity: 2 }) }, { at: 204, troops: budget(1200, { nailer: 1, saw: 2, grappler: 2, gravity: 1 }) }]
/** The young ones have to learn a whole verse while the machines are at the door. */
class LetThemHear extends Mission {
  /** Up to which verse each of the two has been told about, and whether somebody has really shown the last one. */
  readonly learnt = PUPILS.map(() => 0)
  readonly shown = PUPILS.map(() => false)
  readonly waves = new Waves(this.battle, NOISE)
  private rank(k: number) { return this.battle.drillOf(0, PUPILS[k].type) }
  /** The camp that is at it, if any. */
  private lesson(k: number): Struct | undefined { return this.battle.structs.find(s => s.side === 0 && s.alive && s.project?.id.startsWith(`drill-${PUPILS[k].unit}-`)) }
  /** Seconds it takes at best until everything has been learned. */
  private needs(k: number) {
    const rank = this.rank(k), now = this.lesson(k)?.project
    let sum = 0
    for (let n = rank + 1; n <= LAST; n++) sum += n === rank + 1 && now ? now.left : researchById.get(drillId(PUPILS[k].unit, n))!.seconds
    return sum
  }
  private show(k: number) { if (!this.shown[k]) { this.shown[k] = true; this.tell(k ? 'charge' : 'cloud') } }
  override before() { const wave = this.waves.step(); if (wave >= 0) this.tell('wave', wave + 1) }
  override skill(i: number, rank: number) { const { crowd } = this.battle; if (rank >= LAST && crowd.type[i] === RHINO && crowd.side[i] === 0) this.show(1) }
  /** The last thing a stinger learns happens when its venom has done its work: whoever falls to it leaves a cloud behind. */
  override fell(i: number) { const { battle } = this, { crowd } = battle; if (crowd.side[i] !== 0 && crowd.bySide[i] === 0 && crowd.venom[i] && battle.time < crowd.slowUntil[i] && this.rank(0) >= LAST) this.show(0) }
  protected override judge() {
    PUPILS.forEach((_, k) => { const rank = this.rank(k); if (rank > this.learnt[k]) { this.learnt[k] = rank; this.tell(k ? 'rhino' : 'stinger', rank) } })
    const ready = PUPILS.every((_, k) => this.rank(k) >= LAST)
    this.third = this.shown.every(Boolean)
    if (this.battle.time >= LESSON) { if (ready) this.win(); else this.fail('late') }
    else if (!ready && PUPILS.some((_, k) => this.needs(k) > this.until(LESSON) + 1e-6)) this.fail('short')
  }
  goals(): Goal[] {
    return [
      { text: t('守到唱完这一节', 'Hold until the verse is over'), state: 'open', left: this.until(LESSON) },
      ...PUPILS.map(({ name }, k): Goal => { const rank = this.rank(k), now = this.lesson(k)?.project; return { text: t(`${name.zh}练到三级`, `Drill the ${name.en} to rank three`), state: rank >= LAST ? 'done' : 'open', done: rank, of: LAST, ...now && { share: 1 - now.left / now.total }, spot: 'camp' + k } }),
      { text: t('两种都亮过最后一招', 'Both have shown their last trick'), state: this.shown.every(Boolean) ? 'done' : 'open', done: this.shown.filter(Boolean).length, of: PUPILS.length, extra: true },
    ]
  }
  override spots(): Spot[] {
    return PUPILS.flatMap(({ role, name, show }, k): Spot[] => {
      const s = this.lesson(k) ?? this.battle.structs.find(o => o.side === 0 && o.alive && o.def?.role === role), rank = this.rank(k)
      return s ? [{ key: 'camp' + k, x: s.x, y: s.y, r: s.r, kind: 'way', name: t(`${s.def!.name.zh}：${name.zh}的课`, `${s.def!.name.en}: lessons for the ${name.en}`), note: rank >= LAST ? this.shown[k] ? t('练成了，也亮过招了', 'Learned, and shown') : t(`练成了，还没亮过${show.zh}`, `Learned, but nobody has seen ${show.en} yet`) : s.project ? t(`正在练第 ${rank + 1} 级，还要 ${Math.ceil(s.project.left)} 秒`, `At rank ${rank + 1}, ${Math.ceil(s.project.left)} s to go`) : t(`还差 ${LAST - rank} 级`, `${LAST - rank} ${LAST - rank > 1 ? 'ranks' : 'rank'} to go`), share: rank / LAST, state: rank >= LAST ? 'done' : 'active', struct: s.id }] : []
    })
  }
}

export const SWARM: readonly MissionDef[] = [
  { n: 58, kind: 'side', race: 'swarm', foe: 'human', name: t('一窝都不能少', 'Not One Nest Missing'), limit: HATCH, seed: 5858,
    story: t('三窝卵分开孵，这样最暖。卫队以为里面装的是炸弹，一队一队摸过来。', 'Three clutches lie in three places, because that keeps them warmest. The Ring Guard takes them for bombs and sends one party after the other.'),
    goal: t('守住 3:30，三处卵室至少留下两处', 'Hold for 3:30 with at least two of the three egg chambers left'), rule: t('卵室被打坏，或者旁边的据点丢了，那一窝就没了。没了两窝就失败。来的人会半路改主意，改了会马上报。裂隙打不坏。', 'A clutch is gone when its chamber is broken or the place beside it is lost. Two gone and it is over. A party may change its mind on the way, and you will hear of it at once. The rift cannot be destroyed.'), third: t('三处卵室都还在', 'All three chambers are still there'),
    config: { map: 'canopy', layout: 3, rift: true, line: .72, briefed: true, closed: ['giants', 'beam', 'dome', 'doom', 'bastion', 'vortex'], sides: [
      { race: 'swarm', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'stingers' }, { role: 'line', crew: 'stingers' }, { role: 'rapid' }], holds: [{ kind: 'ore' }, { kind: 'nano' }, { kind: 'salvage' }] },
      { race: 'human', gold: 350, eco: .7, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'hammers' }] }] },
    leads: [{ side: 1, wit: .3, doctrine: 'even', fond: ['rifles', 'hammers'], duties: { base: true, sites: false, tactics: true, crews: true } }],
    make: run => new NotOneMissing(run),
    ends: { done: t('敲壳的声音一窝接一窝响起来', 'One clutch after the other begins to knock'), nests: t('两处卵室没了', 'Two of the egg chambers are gone') } },
  { n: 59, kind: 'side', race: 'swarm', foe: 'swarm', name: t('唱错的那一拍', 'The Beat They Got Wrong'), limit: SONG, seed: 5959,
    story: t('陨坑里有三座回声台，两窝虫群各唱各的，谁都说对面抢拍。', 'There are three echo towers in the crater. Two nests are singing at each other, and each says the other one comes in too early.'),
    goal: t('4:00 内按顺序唱响三座回声台', 'Ring the three echo towers in the right order within 4:00'), rule: t('派争夺队占下据点，旁边的回声台就会响。顺序写在任务单上，形状也画着。没轮到就响了，它会安静 12 秒，等轮到时再敲一次。唱对的一直算数。', 'Once a raiding party has taken a place, the tower beside it rings. The order is on your list, with the shapes. A tower that rings out of turn falls silent for 12 seconds and has to be rung once more when its turn comes. A right one counts for good.'), third: t('一次唱完，没有错拍', 'The whole song without one wrong beat'),
    config: { map: 'crater', layout: 7, rift: true, briefed: true, closed: ['giants', 'beam', 'dome', 'doom', 'bastion', 'vortex'], sides: [
      { race: 'swarm', gold: 420, eco: 1, core: 2, ready: [{ role: 'line', crew: 'stingers' }, { role: 'line', crew: 'stingers' }, { role: 'rapid' }] },
      { race: 'swarm', gold: 350, eco: .95, core: 2, ready: [{ role: 'line', crew: 'stingers' }, { role: 'assault', crew: 'mantises' }] }] },
    leads: [{ side: 1, wit: .3, doctrine: 'flood', fond: ['stingers', 'mantises'] }],
    make: run => new WrongBeat(run),
    ends: { done: t('三座台子接上了同一首歌', 'All three towers sing the same song'), late: t('时间到了，歌还没唱完', 'Time ran out before the song was over') } },
  { n: 68, kind: 'trial', race: 'swarm', foe: 'human', name: t('闭嘴的大炮', 'Hush, Cannon'), limit: CURFEW, seed: 6868,
    story: t('卫队在陨坑里架了三门重炮，一响就是一整夜。幼虫听不见自己的拍子。', 'The Ring Guard has set up three heavy guns in the crater, and they go on all night. The young ones cannot hear their own beat.'),
    goal: t('3:00 内拆掉三个指定的炮位', 'Destroy the three marked gun pits within 3:00'), rule: t('开局的育虫坑至少要留下一座，后来再挖的不算。炮打得到整张地图。裂隙打不坏。', 'At least one of the brood pits you start with has to survive, and pits dug later do not count. The guns reach the whole map. The rift cannot be destroyed.'), third: t('2:00 之前三门都安静', 'All three are silent before 2:00'),
    config: { map: 'crater', layout: 11, rift: true, briefed: true, closed: ['giants', 'doom', 'vortex'], sides: [
      { race: 'swarm', gold: 520, eco: 1, core: 2, ready: [{ role: 'line', crew: 'stingers' }, { role: 'line', crew: 'stingers' }, { role: 'assault', crew: 'mantises' }] },
      // Poor at the start and better off later, so that it pays to be quick.
      { race: 'human', gold: 150, eco: .36, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'hammers' }, { role: 'rapid' }] }] },
    // Any less wit and the garrison would only grow as fast as the player spends: whoever did nothing at all won.
    leads: [{ side: 1, wit: .5, doctrine: 'steel', fond: ['rifles', 'hammers'], duties: { base: true, sites: false, tactics: true, crews: true } }],
    make: run => new HushCannon(run),
    ends: { done: t('炮停了，回声回来了', 'The guns are silent, and the echo is back'), pits: t('开局的育虫坑一座都没留下', 'Not one of the first brood pits is left'), late: t('时间到了，炮还在响', 'Time was up, and the guns were still at it') } },
  { n: 69, kind: 'trial', race: 'swarm', foe: 'dark', name: t('先让它们听见', 'First, Let Them Hear'), limit: LESSON, seed: 6969,
    story: t('门那边一夜没有声音，幼虫们决定自己唱。暗械从天桥那头过来，一边走一边拧螺丝。', 'Not a sound from behind the gate all night, so the young ones are going to sing by themselves. The machines are coming over the skybridge, tightening screws as they walk.'),
    goal: t('守住 4:00，并把刺虫和犀角虫都练到三级', 'Hold for 4:00, and drill both the stingers and the rhinos to rank three'), rule: t('刺虫在育虫坑里练，犀角虫在刀螳穴里练，一座营地一次只练一项。到时候少一级都不算。裂隙打不坏。', 'Stingers learn in the brood pit, rhinos in the mantis burrow, and a camp takes one lesson at a time. One rank short at the end and it does not count. The rift cannot be destroyed.'), third: t('练成三级的刺虫和犀角虫都在战场上亮过最后一招', 'Stingers and rhinos of rank three both show their last trick in battle'),
    config: { map: 'canopy', layout: 9, rift: true, line: .7, briefed: true, closed: ['doom', 'vortex'], sides: [
      { race: 'swarm', gold: 420, eco: 1, core: 3, ready: [{ role: 'line', crew: 'stingers' }, { role: 'assault', crew: 'rhinos' }, { role: 'rapid' }] },
      { race: 'dark', gold: 350, eco: 2, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'line', crew: 'nailers' }, { role: 'assault', crew: 'saws' }] }] },
    leads: [{ side: 1, wit: .6, doctrine: 'steel', fond: ['nailers', 'saws'], duties: { base: true, sites: false, tactics: true, crews: true } }],
    make: run => new LetThemHear(run),
    ends: { done: t('幼虫自己唱完了一整节', 'The young ones have sung a whole verse by themselves'), late: t('时间到了，还有一课没上完', 'Time was up, and one lesson was still unfinished'), short: t('剩下的时间不够把课上完', 'There was no time left to finish the lessons') } },
]
