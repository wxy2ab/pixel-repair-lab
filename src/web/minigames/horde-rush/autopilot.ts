// The player's stand-in. It runs everything, only the building or only the hero, and it gives way as soon as the player lends a
// hand. It builds the way the plain player in bot.ts does, whose results the levels were balanced with. The hero is led with more
// care, because people watch what he does: he falls back beside the foremost foes, out of the way of their charge, goes to meet
// the flyers, and puts up walls where the towers reach whoever is held up by them. Unlike the plain player it knows its tactics:
// its troops go round the horde or lie in wait for it, it calls for fire, drums and militia when they are worth it, and somebody
// is waiting before the core when a raid gets there. When a wave has been stopped well before the crystal and everybody is back
// at his post, it blows the horn for the next one rather than wait for it.
import { ACE_PLANS } from './aces'
import { Bot, STUDY_ORDER, type Dam } from './bot'
import { FOE } from './crowd'
import type { Building, Work } from './engine'
import { nearestOn, type Point, type Route } from './ground'
import { waveAt, type Group } from './levels'
import type { Squad } from './squads'
import { COMMANDS, COMMAND_PLANS, CRACKS, STANCES, type Stance } from './tactics'
import { CORE, HERO, LIMITS, MINES, MINE_PLANS, WALLS, isCamp, isLab, isTower, labNeed, planOf, researchCost, RESEARCH_BY_ID, topLevel, type BuildKind, type Mine, type Research } from './tech'
import type { AceKind, FoeKind } from './types'
import { UNITS, worth } from './units'
import { escape } from './wrath'

export const AUTO_MODES = ['off', 'all', 'build', 'hero'] as const
export type AutoMode = (typeof AUTO_MODES)[number]
const builds = (mode: AutoMode) => mode === 'all' || mode === 'build'

/** Seconds of battle after the player's last order before the hero is led again. */
const GRACE = 8
/** With this much gold in hand money is no object. */
const RICH = 3000
/** How raiders are met: how many metres before the core, by what share of the camps, and how slow they are at worst. */
const RAID = { stand: 17, share: 1 / 3, pace: 2.6 }
/** Metres round the core within which a tower guards it against raiders from the sky. */
const BESIDE = 10
/**
 * When it blows the horn for the next wave. The last one did the crystal no harm, nor did those before it for `sore` waves. The
 * further out it was stopped, the bolder the stand-in grows: for every `far` metres that were left before the crystal the next one
 * may be as strong again as the strongest that was held like that, and up to `leap` times as strong. So much of the crystal is left
 * above its next crack, and so many of the beds in the camps are taken. For a chief everybody has to be at his post and every
 * command ready. It saves at least so many seconds, or it is not worth the trouble.
 */
const DARE = { far: 12, sore: 2, spare: .12, beds: .8, leap: 3.5, least: 6 }
/** Which tactic answers which foe: a swarm is rolled up from its sides, whoever is worth ten of us is struck from behind, and powder is met as far out as can be. */
const ANSWERS: { [kind in FoeKind]?: Stance } = {
  grunt: 'flank', runner: 'flank', skeleton: 'flank', rider: 'flank', legion: 'flank', drummer: 'flank', ram: 'flank', wagon: 'flank', catapult: 'flank', bomber: 'charge',
  pikeman: 'ambush', hurler: 'ambush', berserker: 'ambush', acolyte: 'ambush', brute: 'ambush', necromancer: 'ambush', ogre: 'ambush', golem: 'ambush', titan: 'ambush', overlord: 'ambush',
}
/** What helps every camp and every tower comes first, and a few things learnt well are worth more than many learnt a little: every further rank waits for this many other studies. */
const DEEPER = 6
/** A new lab pays only with so many waves still to come. */
const LAB_WAVES = 5
const FIRST = ['open-tent', 'tac-hold', 'tac-pin', 'weapon', 'armour', 'tac-flank', 'shot', 'runes', 'open-cannon', 'tac-ambush', 'open-knights', 'supply', 'tac-pass', 'open-holy', 'way-barracks', 'gears', 'core-hp', 'tac-orders']
/**
 * The command tent pays only for a big army with some time left to fight: gold spent so far, and waves still to come. Then it
 * comes before every other lesson. Between two of the specialists so many times the price of the last one goes into everything else,
 * and it saves for nobody while the horde is nearer to the core than so many metres.
 */
const COURT = { spent: 3600, waves: 5, pause: 2.5, calm: 16 }
const SYLLABUS = [...FIRST, ...STUDY_ORDER.filter(id => !FIRST.includes(id))]

export class Autopilot extends Bot {
  mode: AutoMode = 'off'
  /** Seconds of rest after each command. A person needs longer to look round than a machine does, and the levels are tuned for people. */
  slack = 0
  /** Set while the player holds something in hand, so that the gold for it is not spent meanwhile. */
  busy = false
  private hands = 0
  private heroT = 0
  /** Gold the hero is waiting for. The builder leaves it alone. */
  private want = 0
  /** The same for the study that comes next. */
  private saving = 0
  private mendT = 0
  /** The line where he puts up his wall, and the wave he chose it for. */
  private dam: Dam | null = null
  private scouted = -1
  /** The block of foes he goes along with. */
  private foe = 0
  private post: Point | null = null
  private goal: Point | null = null
  private postT = 0
  /** Buildings it has put up itself, and a sign of all the others. */
  private own = new Set<number>()
  private others = 7
  /** Places the player has cleared by hand, with half the width of what stood there. Nothing is put up there again. */
  private cleared: (Point & { half: number })[] = []
  /** The orders it hands out, camp by camp, and the wave it drew them up for. */
  private turns: Stance[] = ['hold', 'hold', 'hold']
  private drawn = -1
  private callT = 0
  /** The raid it has heard of last, until when it expects trouble from it, and the camps that wait for it with their flags before the core. */
  private alarm: { gate: number; due: number; over: number; flags: Set<number> } | null = null
  /** Whether raiders have come from the sky before. */
  private harried = false
  /** Whether it may blow the horn, and how many waves had been called early when it last did. */
  horn = true
  blown = 0
  /** What it remembers of the wave on the field: its number, how much of the crystal was left when it came and how near to it anybody has got; for how many waves it is still sore, and the strongest wave that was held without a scratch. */
  private log = { wave: 0, hp: 0, near: Infinity, sore: 0, held: 0 }

  /** Hands over the whole battle, a part of it or nothing at all. */
  lead(mode: AutoMode) {
    if (mode === this.mode) return
    if (builds(mode) && !builds(this.mode)) this.studied = Object.entries(this.b.studies).reduce((s, [id, rank]) => { const r = RESEARCH_BY_ID.get(id); for (let k = 1; r && k <= rank; k++) s += researchCost(r, k); return s }, this.b.buildings.reduce((s, o) => s + (isLab(o.kind) ? o.spent + this.b.owed(o) : 0), 0))
    if (!builds(mode)) this.dismiss()
    // While it only led the hero it had no eye for the ground.
    if (this.mode === 'hero') this.others = -1
    this.mode = mode
    // Whoever hands over everything hands over the specialists too.
    if (mode === 'all') for (const a of this.b.aces) this.b.leadAce(a.kind, false)
    this.t = this.heroT = .4
    this.scouted = -1
    this.hands = this.want = 0
    this.post = null
  }
  /** The player has just told the hero what to do. */
  yield() { this.hands = GRACE }
  /** The player has just taken something down. The gold that came back is theirs for a moment. */
  clear({ x, z, half = 0 }: Point & { half?: number }) { this.cleared.push({ x, z, half }); this.t = 4 }
  private barred(p: Point, half: number) { return this.cleared.some(c => Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) < c.half + half) }
  get leadsHero() { return this.mode === 'all' || this.mode === 'hero' }

  // ---- the purse -------------------------------------------------------------------------------------------------------

  /** What the hero has been told to put up is paid for piece by piece, so the builder leaves that gold alone. A hero in the player's own hands gets a small share. */
  protected get purse() {
    const { b } = this, owed = b.hero.work.reduce((s, w) => s + (w.do === 'wall' ? b.wallPrice(w.grade) : MINE_PLANS[w.kind].cost), 0)
    return b.gold - owed - (this.mode === 'build' ? this.pocket : this.mode === 'all' ? this.want : 0)
  }
  private get pocket() {
    const { b } = this, wall = WALLS.reduce((p, k, i) => (b.hasWall(k) ? b.wallPrice(i) : p), 0), mine = MINES.some(k => b.hasMine(k)) ? 50 : 0
    return Math.max(0, Math.min(wall * 5 + mine, 40 + b.tally.spent * .14 - b.tally.field))
  }
  private get rich() { return this.b.gold > RICH }
  /** Gold the hero may still put into walls and mines. A tower earns its price over the rest of the battle and a mine at once, so his share grows as the end comes nearer. */
  private get allowance() {
    const { b } = this, late = b.level.endless ? Math.min(.8, b.wave / 20) : b.wave / b.level.waves.length
    return this.rich ? b.gold : b.tally.spent * Math.max(0, late - .4) * .3 - b.tally.field
  }
  protected get most() { return this.rich ? 60 : super.most }
  /** Takes up the studies in their order and saves for the next one, instead of whatever happens to be cheap. */
  protected labs() {
    const { b } = this
    this.saving = 0
    if (this.rich) { super.labs(); return }
    const { courting } = this
    if (this.tuition <= 0 && !courting) return
    const rank = (r: Research) => (b.studies[r.id] ?? 0) + 1, place = (r: Research) => { const at = this.syllabus.indexOf(r.id); return (at < 0 ? 40 : at) + (rank(r) - 1) * DEEPER }
    const wanted = (lab: 'workshop' | 'university') => b.studiesFor(lab).filter(r => rank(r) <= r.max && this.useful(r)).sort((p, q) => place(p) - place(q))[0] as Research | undefined
    // A lab that is still missing has its turn as soon as it could teach what is wanted most.
    const missing = (['workshop', 'university'] as const).filter(k => b.has(k) && !this.count(o => o.kind === k)).map(wanted).filter(r => !!r).map(r => place(r!)), turn = Math.min(Infinity, ...missing)
    for (const lab of b.buildings) {
      if (!isLab(lab.kind) || lab.study || lab.raise > 0) continue
      const next = wanted(lab.kind as 'workshop' | 'university')
      if (this.tuition <= 0 && next?.unlocks !== 'tent') continue
      if (!next || place(next) > turn) continue
      // What is taught only in a bigger house has to wait until it is built.
      const small = lab.level < labNeed(next, rank(next)), price = small ? b.upgradePrice(lab) : researchCost(next, rank(next))
      if (this.purse >= price && (small ? b.upgrade(lab.id, 0) : b.study(lab.id, next.id))) this.studied += price
      else this.saving = Math.max(this.saving, price)
    }
  }
  /** Tactics come first for somebody who makes use of them, and they are taught at the university. */
  protected get school() { return { ...super.school, first: 'university' as const } }
  protected get tuition() { return this.rich ? Infinity : super.tuition }
  protected get syllabus() { return SYLLABUS }
  /** On a short mission the gold for a lab comes together so late that a tower does more for it. */
  protected get inTime() { return this.rich || this.ahead >= LAB_WAVES }
  protected useful(r: Research) { return r.id.startsWith('tac-') || r.unlocks === 'tent' && this.courting || super.useful(r) }
  /** Whether it has an eye for the command tent, and how many waves are still to come. */
  tents = true
  private get ahead() { const { level, wave } = this.b; return level.endless ? 99 : level.waves.length - wave }
  /** Whether it is time to learn how to pitch the tent. */
  private get courting() { const { b } = this; return this.tents && !b.has('tent') && b.level.studies(RESEARCH_BY_ID.get('open-tent')!) && b.tally.spent > COURT.spent && this.ahead > COURT.waves + 1 }
  /** What has to have been spent before it calls the next specialist. */
  private nextCall = 0
  /** The command tent and its four specialists, those first who help what there is most of. True when something was bought, and false as long as it has to save for it. */
  private court(): boolean | undefined {
    const { b } = this, { tent } = b
    if (!this.tents || !b.has('tent') || this.ahead < (tent ? 3 : COURT.waves)) return
    if (!tent) { const { cost } = planOf('tent'); return this.purse >= cost ? !!this.placeYard('tent') || undefined : false }
    if (tent.raise > 0 || b.tally.spent < this.nextCall) return
    const guns = this.count(o => isTower(o.kind)), camps = this.count(o => isCamp(o.kind)), order: AceKind[] = guns > camps ? ['engineer', 'tambour', 'sapper', 'sergeant'] : ['tambour', 'engineer', 'sergeant', 'sapper']
    const next = order.find(k => !b.ace(k).hired)
    if (!next) return
    const { cost } = ACE_PLANS[next]
    if (this.purse < cost) return false
    this.nextCall = b.tally.spent + cost * (1 + COURT.pause)
    return b.hire(next)
  }

  // ---- building --------------------------------------------------------------------------------------------------------

  /** The player's buildings change what is free and which way the horde takes. */
  private look() {
    const others = this.b.buildings.reduce((s, o) => (this.own.has(o.id) ? s : (s * 31 + o.id) | 0), 7)
    if (others === this.others) return
    this.others = others
    this.scouted = -1
    if (builds(this.mode)) this.survey()
  }
  /** Looks for the best place for a wall. Before each wave it looks again, for the towers that stand by then. */
  private scout() {
    const { b } = this
    if (this.scouted === b.wave || this.dam && b.walls.some(p => Math.hypot(p.x - this.dam!.x, p.z - this.dam!.z) < 13)) return
    this.scouted = b.wave
    this.dam = null
    const guns = b.buildings.filter(t => t.tower?.ground)
    let best = -Infinity
    for (const r of b.roads) for (let i = Math.floor(r.n * .3); i < r.n * .88; i += 3) {
      // Whoever is held up has to stand where the towers can shoot.
      const cover = guns.reduce((n, t) => n + (Math.hypot(t.x - r.x[i - 4], t.z - r.z[i - 4]) < t.tower!.range ? 1 : 0), 0)
      if (cover < 3 || cover < guns.length / 2) continue
      const x = r.x[i], z = r.z[i], [a, c] = b.spanWall(x, z, 12), wide = Math.hypot(a.x - c.x, a.z - c.z)
      if (wide < 4) continue
      const { ways, gaps } = b.dams(a, c), worth = cover * 4 - wide * 1.2 - Math.abs(i / r.n - .64) * 22 + (ways - gaps * .5) / b.roads.length * 34
      if (worth > best) { best = worth; this.dam = { a, b: c, x, z } }
    }
  }
  protected free(kind: BuildKind, p: Point) { return !this.barred(p, planOf(kind).size / 2 - .1) && super.free(kind, p) }
  private note(o: Building | null) { if (o) this.own.add(o.id); return o }
  protected placeTower(kind: BuildKind) { return this.note(super.placeTower(kind)) }
  protected placeYard(kind: BuildKind) { return this.note(super.placeYard(kind)) }
  /** Drakes and airships shrug off a few towers. With some of them on the way and nobody to meet them in the air, a camp of flyers comes before everything else. */
  private get grounded() {
    const { b } = this, raid = (w: number) => waveAt(b.level, w).some(g => g.kind === 'drake' || g.kind === 'airship')
    return (raid(b.wave - 1) || raid(b.wave) || raid(b.wave + 1)) && !b.buildings.some(o => o.camp && UNITS[o.camp.unit].air)
  }
  protected buy() {
    const { b } = this
    // With the horde at the door nobody saves for school.
    if (this.saving && b.closest > 30 && this.purse < this.saving + 60) return false
    // Raiders from the sky go straight for the core. Once some have been seen, two towers beside it reach up to them, if there is any room for them.
    if (this.harried && b.buildings.filter(o => o.tower?.air && Math.hypot(o.x - b.map.core.x, o.z - b.map.core.z) < BESIDE).length < 2) {
      const kind = (['arrow', 'magic', 'holy'] as const).find(k => b.has(k)), site = kind && this.siteBy(kind, b.map.core, BESIDE)
      if (kind && site) { if (this.purse < planOf(kind).cost) return false; if (this.note(b.build(kind, site.x, site.z))) return true }
    }
    if (this.grounded) {
      const flock = (['griffins', 'eagles', 'balloons'] as const).filter(k => b.has(k)), kind = flock.find(k => this.purse >= planOf(k).cost)
      if (kind) return !!this.placeYard(kind) || super.buy()
      // Until there is enough for the cheapest of them nothing else is bought.
      if (flock.length) return false
    }
    // With the horde at the door a wall of soldiers is worth more than the finest drummer.
    if (b.closest > COURT.calm) { const called = this.court(); if (called !== undefined) return called }
    if (super.buy()) return true
    // More gold than there is to improve: grown labs and a second one of each kind, then more towers and camps wherever there is room.
    if (this.purse < RICH) return false
    for (const o of b.buildings) if (isLab(o.kind) && o.raise <= 0 && o.level < topLevel(o.kind) && this.purse >= b.upgradePrice(o) && b.upgrade(o.id, 0)) return true
    for (const lab of ['workshop', 'university'] as const) if (b.has(lab) && this.count(o => o.kind === lab) < LIMITS.labs && this.placeYard(lab)) return true
    const towers = this.count(o => isTower(o.kind)), camps = this.count(o => isCamp(o.kind))
    if (towers + camps >= this.most) return false
    const open = (towers <= camps ? ['holy', 'cannon', 'magic', 'arrow', 'bomb', 'flame'] : ['arcknights', 'mechs', 'spellblades', 'knights', 'warriors', 'barracks']) as BuildKind[], list = open.filter(k => b.has(k) && this.purse >= planOf(k).cost)
    const kind = list[(towers + camps) % Math.max(1, Math.min(3, list.length))]
    return !!kind && !!(towers <= camps ? this.placeTower(kind) : this.placeYard(kind))
  }

  // ---- the hero --------------------------------------------------------------------------------------------------------

  /** Called once for every engine step. */
  step(dt: number) {
    if (this.mode === 'off') return
    const { b } = this, h = b.hero
    if (h.px || h.pz) this.hands = GRACE
    else if (this.hands > 0 && !h.route && !h.work.length) this.hands -= dt
    this.mendT -= dt
    this.postT -= dt
    if (this.leadsHero && (this.heroT -= dt) <= 0) { this.heroT = .3; this.scout(); if (this.hands <= 0) this.guide() }
    if (this.mode === 'all' && (this.callT -= dt) <= 0) { const given = b.tally.commands; this.call(); this.callT = b.tally.commands > given ? Math.max(.5, this.slack) : .5 }
    if ((this.t -= dt) > 0) return
    this.t = .5
    this.look()
    if (this.mode === 'all') { this.keep(); if (this.horn && !this.busy && this.hands <= 0 && this.calm() && this.b.callWave() >= 0) this.blown = this.b.tally.early }
    if (!builds(this.mode) || this.busy) return
    this.meet()
    this.deploy()
    this.labs()
    for (let k = 0; k < 3; k++) if (!this.buy()) break
  }

  // ---- tactics ---------------------------------------------------------------------------------------------------------

  /** Standing orders: two camps in three do what answers the horde of the moment best, the third waits behind the towers. Until they have learnt how, they all hold. */
  private deploy() {
    const { b } = this
    if (this.drawn !== b.wave) {
      this.drawn = b.wave
      const weight = { charge: 0, hold: 0, flank: 0, ambush: 0 }
      for (const q of b.squads.list) if (!q.side && !q.air) weight[ANSWERS[q.def.kind as FoeKind] ?? 'hold'] += q.count * worth(q.def)
      for (const g of waveAt(b.level, b.wave)) if (!UNITS[g.kind].air) weight[ANSWERS[g.kind] ?? 'hold'] += g.count * worth(UNITS[g.kind]) * .6
      const [first, second] = STANCES.filter(s => s !== 'hold').sort((p, q) => weight[q] - weight[p])
      this.turns = [first, weight[second] > weight[first] * .35 ? second : first, 'hold']
    }
    let k = 0
    for (const o of b.buildings) {
      if (!o.camp || UNITS[o.camp.unit].air) continue
      const turn = this.turns[k++ % 3]
      // Where the player has given the order himself it has no say.
      if (o.ordered || this.alarm?.flags.has(o.id)) continue
      // A flag from a raid that was still on when the battle was put away.
      if (o.flag) b.plant(o.id, null, false)
      b.order(o.id, b.knows(turn) && !(turn === 'ambush' && UNITS[o.camp.unit].big) ? turn : turn !== 'hold' && b.knows('flank') ? 'flank' : 'hold', false)
    }
  }
  /** Raiders come where nobody stands. As soon as they are announced some camps plant their flags on their way, a stone's throw before the core, and take them back when it is over. */
  private meet() {
    const { b } = this, now = this.alarm, next = b.raids[0]
    if (now && (b.clock > now.over || next && next.gate !== now.gate || b.clock > now.due + 4 && !b.squads.list.some(q => !q.side && q.count && q.entry === now.gate))) this.dismiss()
    if (!next || this.alarm) return
    const r = b.way(next.gate), i = Math.max(4, r.n - RAID.stand), at = { x: r.x[i], z: r.z[i] }, flags = new Set<number>()
    this.alarm = { gate: next.gate, due: b.clock + next.left, over: b.clock + next.left + r.n / RAID.pace, flags }
    if (b.queue.every(g => !g.raid || g.gate !== next.gate || UNITS[g.kind].air)) { this.harried = true; return }
    const camps = b.buildings.filter(o => o.camp && !UNITS[o.camp.unit].air && !o.ordered)
    const far = (o: Building) => Math.hypot(o.x - at.x, o.z - at.z) - (o.stance === 'hold' ? 30 : 0)
    for (const o of camps.sort((p, q) => far(p) - far(q)).slice(0, Math.max(1, Math.round(camps.length * RAID.share)))) {
      b.order(o.id, 'hold', false)
      if (b.plant(o.id, at, false)) flags.add(o.id)
    }
  }
  /** Sends those who have waited for raiders back to their places. */
  private dismiss() {
    const { b } = this, { flags } = this.alarm ?? {}
    this.alarm = null
    for (const id of flags ?? []) if (b.byId(id)?.flag && !b.byId(id)!.ordered) b.plant(id, null, false)
  }
  /** Keeps a log of how each wave goes. */
  private keep() {
    const { b, log } = this
    if (b.wave !== log.wave) {
      if (log.wave && !log.sore) log.held = Math.max(log.held, this.might(waveAt(b.level, log.wave - 1)))
      Object.assign(log, { wave: b.wave, hp: b.core.hp, near: Infinity, sore: Math.max(0, log.sore - 1) })
    }
    if (b.core.hp < log.hp - 1) { log.sore = DARE.sore; log.hp = b.core.hp }
    // Raiders come right up to the crystal, and somebody is waiting for them there. Flyers have only a short way to it from anywhere.
    for (const q of b.squads.list) if (!q.side && q.count && !q.raider) log.near = Math.min(log.near, q.air ? Math.hypot(q.x - b.map.core.x, q.z - b.map.core.z) * 1.5 : q.rem)
  }
  private might(groups: Group[]) { return groups.reduce((s, g) => s + g.count * worth(UNITS[g.kind]) + (g.vehicle ? worth(UNITS[g.vehicle]) : 0), 0) }
  /** Whether the battle is so well in hand that the next wave may come right away. */
  private calm() {
    const { b, log } = this, next = waveAt(b.level, b.wave)
    if (!b.wave || !next.length || b.horn < 1 || b.nextIn < DARE.least || log.sore || b.queue.length || b.raids.length || this.alarm) return false
    const { core } = b, crack = CRACKS.at[core.cracks] ?? 0, chief = next.some(g => g.chief || worth(UNITS[g.kind]) > 1000)
    if (core.hp / core.max < crack + DARE.spare || this.might(next) > Math.max(log.held, this.might(waveAt(b.level, b.wave - 1))) * Math.min(DARE.leap, log.near / DARE.far)) return false
    if (chief && COMMANDS.some(k => b.can(k) && b.readiness(k) < 1)) return false
    const camps = b.buildings.filter(o => o.camp && !UNITS[o.camp.unit].air), men = new Map<number, number>()
    for (const q of b.squads.list) if (q.side) men.set(q.home, (men.get(q.home) ?? 0) + q.count)
    const beds = camps.reduce((n, o) => n + o.camp!.cap, 0), taken = camps.reduce((n, o) => n + Math.min(o.camp!.cap, o.stock + o.out + (men.get(o.id) ?? 0)), 0)
    return taken >= beds * (chief ? .97 : DARE.beds)
  }
  /** Commands in the thick of it, each as soon as it is worth its wait. */
  private call() {
    const { b } = this, foes = b.squads.list.filter(q => !q.side && q.count && (q.air || q.ri - q.back > 7)), ready = (k: 'focus' | 'drums' | 'militia') => b.can(k) && b.readiness(k) >= 1
    if (!foes.length) return
    if (ready('focus')) {
      let best: Squad | null = null, most = 0
      for (const q of foes) {
        const guns = b.buildings.reduce((n, o) => n + (o.tower && o.raise <= 0 && (q.air ? o.tower.air : o.tower.ground) && Math.hypot(o.x - q.x, o.z - q.z) < o.tower.range ? o.level : 0), 0)
        const s = guns * (q.count * worth(q.def) + (q.vehicle >= 0 ? 60 : 0)) * (q.rem < 40 ? 1.6 : 1)
        if (guns >= 3 && s > most) { most = s; best = q }
      }
      if (best && most > 90) { const p = b.squads.place(best, Math.min(2.5, best.len / 2) - best.v * COMMAND_PLANS.focus.last * .3, 0); if (b.give('focus', p.x, p.z)) return }
    }
    if (ready('drums')) {
      const met = b.squads.list.reduce((n, q) => n + (q.side && q.near ? q.count : 0), 0)
      if ((met > 70 || met > 25 && b.closest < 32) && b.give('drums')) return
    }
    if (ready('militia')) {
      // Behind whoever has got furthest and is not held up yet.
      const first = foes.filter(q => !q.air && q.rem < 46 && q.rem > 9 && q.count * worth(q.def) > 6 && (!this.alarm || q.entry === this.alarm.gate)).sort((p, q) => p.rem - q.rem)[0]
      if (first) {
        const back = b.squads.place(first, first.len + 4.5 - first.v * .8, 0), ahead = b.squads.place(first, -7 - first.v, 0)
        if (!foes.some(q => q !== first && Math.hypot(q.x - back.x, q.z - back.z) < 5 + q.len) && b.give('militia', back.x, back.z)) return
        b.give('militia', ahead.x, ahead.z)
      }
    }
  }

  private guide() {
    const { b } = this, h = b.hero, c = b.crowd, w = this.dam ?? this.wallAt
    this.want = 0
    if (h.i < 0) { this.post = null; return }
    const x = c.x[h.i], z = c.z[h.i], out = escape(b, x, z)
    // A red circle under his feet comes before everything else.
    if (out) { this.post = null; b.moveHero(out.x, out.z); return }
    const road = w && b.roads.reduce<Route>((m, r) => (nearestOn(r, w.x, w.z).distance < nearestOn(m, w.x, w.z).distance ? r : m), b.roads[0])
    const near = c.around(FOE, x, z, 3) > 0, sky = this.flyers()
    // In the way of the charge nothing is worth finishing.
    if (h.work.length && !near) return
    if (w && road && !near) {
      const at = nearestOn(road, w.x, w.z).index, gap = this.gap(road, at)
      if (!this.busy && (this.dam && this.wall(this.dam, gap, x, z) || !sky && !this.want && this.lay(road, at, gap))) return
    }
    const front = sky ? null : this.front(), goal = sky ?? front?.at ?? w ?? this.home()
    if (!this.post || !this.goal || near || this.postT <= 0 || Math.hypot(goal.x - this.goal.x, goal.z - this.goal.z) > (front ? 3 : 5)) { this.post = this.stand(goal, sky ? null : front?.road ?? road, x, z); this.goal = goal; this.postT = 5 }
    const p = this.post
    if (!p || Math.hypot(p.x - x, p.z - z) < 1.3) return
    const r = h.route, end = r ? r.n - 1 : 0
    if (!r || Math.hypot(r.x[end] - p.x, r.z[end] - p.z) > 1.5) b.moveHero(p.x, p.z)
  }
  /** A place by the core, on the side the horde comes from. */
  private home(): Point { const { core } = this.b.map, r = this.b.roads[0], i = Math.max(0, r.n - 9); return this.b.roads.length ? { x: r.x[i], z: r.z[i] } : core }
  /** Where the foremost foes on the ground are, once they come near the towers. He stays with them until somebody else is well ahead. */
  private front(): { at: Point; road: Route } | null {
    const { b } = this, on = b.squads.list.filter(q => !q.side && !q.air && q.count)
    let first = on[0]
    for (const q of on) if (q.rem < first.rem) first = q
    const last = on.find(q => q.id === this.foe)
    if (last && last.rem < first.rem + 14) first = last
    this.foe = first?.id ?? 0
    if (!first) return null
    const aside = first.entry >= b.roads.length, road = aside ? b.way(first.entry) : b.roads.reduce<Route>((m, r) => (nearestOn(r, first.x, first.z).distance < nearestOn(m, first.x, first.z).distance ? r : m), b.roads[0]), i = nearestOn(road, first.x, first.z).index
    if (!aside && i < road.n * .4) return null
    const k = Math.max(0, Math.min(i + 3, road.n - 8))
    return { at: { x: road.x[k], z: road.z[k] }, road }
  }
  /** Between the core and the flyers that are closest to it, once they are near enough to worry about. */
  private flyers(): Point | null {
    const { b } = this, { core } = b.map
    let best: Point | null = null, bd = 48
    for (const q of b.squads.list) if (q.air && !q.side && q.count) { const d = Math.hypot(q.x - core.x, q.z - core.z); if (d < bd) { bd = d; best = q } }
    const k = 6 / Math.max(6, bd)
    return best && { x: core.x + (best.x - core.x) * k, z: core.z + (best.z - core.z) * k }
  }
  /** Metres of empty road before a place, as far as he cares to look. */
  private gap(road: Route, at: number) {
    for (let d = 0; d <= 30; d += 5) { const i = at - d; if (i < 0) break; if (this.b.crowd.around(FOE, road.x[i], road.z[i], 5) > 0) return d }
    return 99
  }
  /** Keeps the wall whole: all of it while the road is empty, and in the thick of it only what he can reach from where he stands. */
  private wall(w: Dam, gap: number, x: number, z: number) {
    const { b } = this
    if (this.mendT > 0 || !WALLS.some(k => b.hasWall(k))) return false
    const grade = WALLS.reduce((g, k, i) => (b.hasWall(k) && (g < 0 || b.gold > b.wallPrice(i) * 14) ? i : g), -1), price = b.wallPrice(grade), all = b.planWall(w.a, w.b, grade).filter(p => !this.barred(p, 1.2))
    const work = gap > 12 ? all : all.filter(p => Math.hypot(p.x - x, p.z - z) < HERO.build - .5), whole = Math.round(Math.hypot(w.a.x - w.b.x, w.a.z - w.b.z) / 2)
    // Half a wall lets half of them run past, so a new one waits until all of it can be paid.
    const least = price * (all.length >= whole ? work.length : Math.min(5, work.length))
    if (!work.length || this.allowance < least) return false
    if (b.gold < least + this.spare) { this.want = least; return false }
    this.mendT = gap > 12 ? 1.5 : 5
    return b.orderWork(work.slice(0, Math.floor(Math.min(this.allowance, b.gold - this.spare) / price)) as Work[]) > 0
  }
  /** Gold he does not touch while the player is the one who builds. */
  private get spare() { return this.mode === 'hero' && !this.rich ? 110 : 0 }
  /** Lays mines before the wall while nobody is about. */
  private lay(road: Route, at: number, gap: number) {
    const { b } = this, kinds = MINES.filter(k => b.hasMine(k))
    if (!kinds.length || gap < 30 || b.mines.length >= b.mineLimit) return false
    const giants = b.coming().some(k => UNITS[k.kind].big) || b.squads.list.some(q => !q.side && q.def.big)
    for (let n = 0, d = 3; n < b.mineLimit; n++, d += 5) {
      const i = at - d, x = road.x[i], z = road.z[i]
      if (i < 5) break
      if (b.mines.some(m => Math.hypot(m.x - x, m.z - z) < 3.5)) continue
      // Whoever is held up by the wall stands in the fire; further out come bolts for the giants, ice and plain powder.
      const want: Mine[] = n ? [...(giants ? ['storm'] as Mine[] : []), n % 2 ? 'frost' : 'blast', 'blast', 'frost', 'fire'] : ['fire', 'blast', 'frost', 'storm'], kind = want.find(k => kinds.includes(k))!
      const { cost } = MINE_PLANS[kind]
      if (this.allowance < cost) return false
      if (b.gold < cost + this.spare) { this.want = cost; return false }
      if (b.orderMine(x, z, kind)) return true
    }
    return false
  }
  /** The best place to stand: within reach of where he is needed, clear of the charge, and behind the wall rather than before it. */
  private stand(goal: Point, road: Route | null, x: number, z: number): Point | null {
    const { b } = this, { ground, core } = b.map, c = b.crowd
    const at = road ? nearestOn(road, goal.x, goal.z).index : 0, i = Math.max(0, at - 2), j = road ? Math.min(road.n - 1, at + 2) : 0
    const dx = road ? road.x[j] - road.x[i] : 0, dz = road ? road.z[j] - road.z[i] : 0, l = Math.hypot(dx, dz) || 1
    // If nothing there is safe, he falls back along the road.
    const spots: Point[] = [goal, ...(road ? [8, 16, 26].map(d => Math.min(road.n - 1, at + d)).map(k => ({ x: road.x[k], z: road.z[k] })) : [])]
    let best: Point | null = null, bs = -1e9
    spots.forEach((g, n) => {
      for (const r of [3.5, 5.5, 7.5]) for (let a = 0; a < 16; a++) {
        const px = g.x + Math.sin(a / 8 * Math.PI) * r, pz = g.z + Math.cos(a / 8 * Math.PI) * r
        if (!ground.inside(px, pz) || ground.clearAt(px, pz) < .7 || ground.roomAt(px, pz) < .7 || Math.hypot(px - core.x, pz - core.z) < CORE.radius + 1.6) continue
        const off = Math.min(...b.roads.map(o => nearestOn(o, px, pz).distance)), before = road && !n ? ((px - goal.x) * dx + (pz - goal.z) * dz) / l : 0
        const s = Math.min(off, 7.5) * 1.5 - Math.max(0, 5.5 - off) * 2 - r * .5 - n * 7 - Math.max(0, 1.5 - before) * 1.6 * (road && !n ? 1 : 0) - Math.hypot(px - x, pz - z) * .1 - Math.min(9, c.around(FOE, px, pz, 4.5)) * 2.5
        if (s > bs) { bs = s; best = { x: px, z: pz } }
      }
    })
    return best
  }
}
