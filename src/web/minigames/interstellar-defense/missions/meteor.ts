// What the stone people look after: a shoulder that somebody is cutting away, small stars that fall short of home, an edge without a
// rail, and somebody who is asleep. Two errands and two trials.
import { IS_AIR } from '../content'
import { ESCORT, LIVING } from '../crowd'
import type { Escort } from '../escorts'
import { NEUTRAL, t } from '../types'
import { hyp } from '../vec'
import { Mission, type Goal, type MissionDef, type Spot } from './kit'
import { budget, Drops, Waves, type Wave } from './waves'

// ---- 64: grandfather's shoulder -------------------------------------------------------------------
const WORKDAY = 240, KEEP = .75
/** Where the shoulder shows above the road, and the machines around it: a share of the way, and how far to the side as a share of the half width. */
const SHOULDER = [.575, .45] as const, MACHINES = [[.49, -.1], [.585, -.45], [.665, .35]] as const
/** Strength of a machine. It does not mend. The mountain itself is only a big stone in the way of everybody: what is left of it is counted here, so
 * that no boulder that runs into it by mistake can do any harm. */
const STEEL = 18000, STONE = 1e6
/** A machine bites once in so many seconds. The deeper it has got, the bigger the next bite: such a share of the mountain at first, and so much more every time. */
const BITE = 8, FIRST = .0015, DEEPER = .00115
/** The gangs that come to work with every change of shift. */
const GANGS: readonly Wave[] = [{ at: 40, troops: budget(30, { magnet: 2, nailer: 3, grappler: 2 }) }, { at: 85, troops: budget(50, { magnet: 2, nailer: 3, saw: 3 }) }, { at: 130, troops: budget(70, { magnet: 3, nailer: 4, gravity: 3 }) }, { at: 180, troops: budget(80, { magnet: 3, nailer: 4, grappler: 3 }) }]
class Shoulder extends Mission {
  readonly waves = new Waves(this.battle, GANGS)
  /** The mountain by the number of its struct, and what is left of it, from 1 to 0. */
  rock = 0; left = 1
  readonly machines: { id: number; bites: number; next: number }[] = []
  private get broken() { return this.machines.filter(m => !this.struct(m.id)).length }

  override open() {
    const { battle } = this, { field } = battle, spot = ([way, side]: readonly [number, number]) => field.at(way, side * field.half[0]), [x, y] = spot(SHOULDER)
    this.rock = battle.erect(2, 'shoulder', x, y, 4, STONE, { frail: true }).id
    MACHINES.forEach((at, k) => {
      const [mx, my] = spot(at), s = battle.erect(1, 'quarry', mx, my, 3, STEEL, { frail: true })
      s.aimX = x; s.aimY = y
      this.machines.push({ id: s.id, bites: 0, next: 6 + k * BITE / 3 })
    })
    this.third = true
  }
  override before() {
    const { battle } = this, rock = this.struct(this.rock)
    if (this.waves.step() >= 0) this.tell('gang', this.waves.next)
    for (const m of this.machines) {
      const s = this.struct(m.id)
      if (!s || !rock || battle.time < m.next) continue
      const whole = this.left
      this.left = Math.max(0, whole - FIRST - DEEPER * m.bites)
      s.firedAt = rock.hurtAt = battle.time; m.bites++; m.next += BITE
      if (m.bites === 1 && m === this.machines[0]) this.tell('bite');
      [.75, .5, .25].forEach((share, k) => { if (whole >= share && this.left < share) this.tell('crack', k + 1) })
    }
    if (rock) rock.hp = Math.max(1, rock.max * this.left)
  }
  override razed(s: { id: number }) { if (this.machines.some(m => m.id === s.id)) this.tell('machine', this.machines.filter(m => m.id === s.id || !this.struct(m.id)).length) }
  protected override judge() {
    if (this.left < KEEP) this.third = false
    if (this.left <= 0) this.fail('mountain')
    else if (this.broken === MACHINES.length) this.win()
    else if (this.battle.time >= WORKDAY) this.fail('late')
  }
  goals(): Goal[] {
    const { left, machines } = this, next = machines.reduce((best, m, k) => this.struct(m.id) && (best < 0 || m.next < machines[best].next) ? k : best, -1)
    return [
      { text: t('砸停采石机', 'Stop the quarry machines'), state: this.broken === 3 ? 'done' : 'open', done: this.broken, of: 3, left: this.until(WORKDAY), ...next >= 0 && { spot: 'machine' + next } },
      { text: t('老山的肩膀', 'Old Mountain’s shoulder'), state: left > 0 ? 'open' : 'lost', share: left, keep: true, spot: 'shoulder' },
      { text: t('肩膀留住七成五', 'Three quarters of the shoulder left'), state: this.third ? 'open' : 'lost', share: left, extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle, left } = this, rock = this.struct(this.rock)
    return [
      ...rock ? [{ key: 'shoulder', x: rock.x, y: rock.y, r: rock.r, kind: 'guard' as const, name: t('老山的肩膀', 'Old Mountain’s shoulder'), note: t(`还剩 ${Math.ceil(left * 100)}%，只有采石机伤得了它`, `${Math.ceil(left * 100)}% left. Only the machines can harm it`), state: 'active' as const, share: left, struct: rock.id }] : [],
      ...this.machines.flatMap((m, k): Spot[] => {
        const s = this.struct(m.id)
        return s ? [{ key: 'machine' + k, x: s.x, y: s.y, r: s.r, kind: 'target', name: t(`采石机 ${k + 1} 号`, `Quarry machine ${k + 1}`), note: t(`${Math.ceil(m.next - battle.time)} 秒后再凿一口，一口比一口深`, `Next bite in ${Math.ceil(m.next - battle.time)} s, each one deeper than the last`), state: 'active', share: this.health(m.id), struct: m.id }] : []
      }),
    ]
  }
}

// ---- 65: a small star comes home ------------------------------------------------------------------
const MORNING = 270
/** Next to which place each child comes down, when, and how strong a party the guards send out to bring the meteorite in: they have seen the glow as well. */
const STARS = [{ site: 1, at: 45, rivals: 55 }, { site: 3, at: 100, rivals: 85 }, { site: 4, at: 160, rivals: 120 }] as const
/** Seconds between the first glow in the sky and the landing, and for how long a child waits before a patrol takes it for an ordinary meteorite. */
const GLOW = 25, WAITS = 60
/** A child comes down this far from the middle of the place, towards home. Whoever of ours gets this close to it takes it by the hand. */
const BESIDE = 9.5, HAND = 7
type Child = { state: 'far' | 'seen' | 'down' | 'walking' | 'home' | 'hurt' | 'taken'; x: number; y: number; at: number; escort: Escort | null }
class SmallStars extends Mission {
  readonly children: Child[] = STARS.map(({ site, at }) => {
    const { field } = this.battle, { x, y } = field.spots[site], [cx, cy] = field.cores[0], d = hyp(cx - x, cy - y)
    return { state: 'far', x: x + (cx - x) / d * BESIDE, y: y + (cy - y) / d * BESIDE, at, escort: null }
  })
  private count(...states: Child['state'][]) { return this.children.filter(child => states.includes(child.state)).length }
  private get home() { return this.count('home') }
  private get lost() { return this.count('hurt', 'taken') }

  override before() {
    const { battle } = this
    this.children.forEach((child, k) => {
      if (child.state === 'far' && battle.time >= child.at - GLOW) { child.state = 'seen'; battle.contest.send(1, STARS[k].site, STARS[k].rivals); this.tell('glow', k + 1) }
      if (child.state !== 'seen' || battle.time < child.at) return
      // It lands with a thud that pushes whoever stands too close aside and hurts nobody.
      battle.plunge(child.x, child.y, 4, 0, 0, NEUTRAL, 'child', 0, 8)
      child.escort = battle.escorts.send('child', 0, [child.x, child.y], 0, { home: true, halt: true, pace: 4 })
      if (child.escort) { child.state = 'down'; this.tell('landed', k + 1) }
    })
  }
  /** Whether somebody of ours stands next to it, or the place beside it is ours already. */
  private met(child: Child, k: number) {
    const { crowd, contest } = this.battle, site = contest.sites[STARS[k].site]
    return site.owner === 0 && site.force > 0 || crowd.friends(0, child.x, child.y, HAND).some(i => crowd.duty[i] !== ESCORT)
  }
  protected override judge() {
    const { battle } = this, { escorts, field } = battle, [gx, gy] = field.rallyAt(0, -1)
    this.children.forEach((child, k) => {
      const { escort } = child
      if (!escort || child.state !== 'down' && child.state !== 'walking') return
      if (!escorts.alive(escort)) { child.state = 'hurt'; this.tell('hurt', this.lost); return }
      if (child.state === 'down') {
        if (this.met(child, k)) { escort.halt = false; child.state = 'walking'; this.tell('found', k + 1) }
        else if (battle.time >= child.at + WAITS) { escorts.take(escort); child.state = 'taken'; this.tell('taken', this.lost) }
        return
      }
      const [x, y] = this.spotOf(escort)
      if (hyp(gx - x, gy - y) < 3.4) { escorts.take(escort); child.state = 'home'; this.tell('home', this.home); if (this.home === STARS.length) this.tell('all') }
    })
    this.third = this.home === 3
    if (this.lost > 1) this.fail('children')
    // Whoever has two of them home waits for the third one: it may still make it.
    else if (this.home > 1 && this.home + this.lost === 3) this.win()
    else if (battle.time >= MORNING) if (this.home > 1) this.win(); else this.fail('late')
  }
  goals(): Goal[] {
    const { time } = this.battle, { home, lost } = this
    return [
      { text: t('石童到家', 'Children home'), state: home > 1 ? 'done' : 'open', done: home, of: 2, left: this.until(MORNING) },
      ...this.children.flatMap((child, k): Goal[] => child.state === 'seen' ? [{ text: t(`第 ${k + 1} 颗小星落地`, `Small star ${k + 1} lands`), state: 'open', left: child.at - time, spot: 'star' + k }]
        : child.state === 'down' ? [{ text: t(`接到第 ${k + 1} 名石童`, `Reach child ${k + 1}`), state: 'open', left: child.at + WAITS - time, spot: 'star' + k }] : []).slice(0, 2),
      { text: t('三名都到家', 'All three home'), state: lost ? 'lost' : home === 3 ? 'done' : 'open', extra: true },
    ]
  }
  override spots(): Spot[] {
    const { battle } = this, { escorts } = battle
    return this.children.flatMap((child, k): Spot[] => {
      const name = t(`石童 ${k + 1} 号`, `Child ${k + 1}`)
      if (child.state === 'seen') return [{ key: 'star' + k, x: child.x, y: child.y, r: 4, look: 'landing', kind: 'take', site: STARS[k].site, name: t(`落点 ${k + 1}`, `Landing site ${k + 1}`), note: t(`${Math.ceil(child.at - battle.time)} 秒后落地`, `Lands in ${Math.ceil(child.at - battle.time)} s`), state: 'idle' }]
      if (child.state === 'down' && child.escort) return [{ key: 'star' + k, x: child.x, y: child.y, r: 4, look: 'landing', kind: 'take', site: STARS[k].site, name, note: t(`自己人走到旁边，它就跟着回家。还能等 ${Math.ceil(child.at + WAITS - battle.time)} 秒`, `Goes home as soon as one of us stands next to it. Waits ${Math.ceil(child.at + WAITS - battle.time)} s more`), state: 'active', share: escorts.health(child.escort), body: child.escort.i }]
      if (child.state === 'walking' && child.escort) { const [x, y] = this.spotOf(child.escort); return [{ key: 'star' + k, x, y, r: 2, kind: 'guard', name, note: t('自己走回家，路上别让人碰着它', 'Walks home by itself. Keep it safe on the way'), state: 'active', share: escorts.health(child.escort), body: child.escort.i }] }
      return []
    })
  }
}

// ---- 74: keep away from the edge ------------------------------------------------------------------
const PASSAGE = 210, WARNED = 6, HEEDED = 12
/** Where the rail is missing on our half of the two bridges: road, share of the way, and which side of it. */
const GAPS = [[0, .27, -1], [0, .41, 1], [1, .27, 1], [1, .41, -1]] as const
/** A shove counts for so many seconds: whoever loses his balance later than that has stumbled over something else. */
const TRACE = 4
class NoRail extends Mission {
  /** Everybody our own blows have thrown over the edge, for good, and how many of them at each gap. */
  readonly fallen: number[] = []; readonly gaps = GAPS.map(() => 0)
  /** The middle of each gap, and the direction in which one falls. */
  private readonly edges = GAPS.map(([road, way, side]) => { const { field } = this.battle, [x, y] = field.at(way, side * (field.half[road] - .5), road), [mx, my] = field.at(way, 0, road); return [x, y, Math.atan2(y - my, x - mx)] as const })

  override brink(i: number) {
    const { battle: { crowd, time }, run: { ledger } } = this, id = crowd.idOf(i)
    if (crowd.side[i] !== 1 || ledger.pushSide[i] !== 0 || time > ledger.pushAt[i] + TRACE || this.fallen.includes(id)) return
    this.fallen.push(id)
    const far = this.edges.map(([x, y]) => hyp(crowd.x[i] - x, crowd.y[i] - y)), near = far.indexOf(Math.min(...far))
    if (far[near] < 22) this.gaps[near]++
    this.tell('edge', this.fallen.length)
    if (this.fallen.length === HEEDED) this.tell('dozen')
  }
  protected override judge() {
    this.third = this.fallen.length >= HEEDED
    if (this.battle.time >= PASSAGE) if (this.fallen.length >= WARNED) this.win(); else this.fail('few')
  }
  goals(): Goal[] {
    const { length: n } = this.fallen
    return [
      { text: t('守住两座桥', 'Hold both bridges'), state: 'open', left: this.until(PASSAGE) },
      { text: t('被我们推下桥边的敌军', 'Enemies pushed over the edge'), state: n >= WARNED ? 'done' : 'open', done: n, of: WARNED },
      { text: t('推下十二名', 'Twelve over the edge'), state: this.third ? 'done' : 'open', done: n, of: HEEDED, extra: true },
    ]
  }
  override spots(): Spot[] {
    return this.edges.map(([x, y, line], k) => ({ key: 'gap' + k, x, y, r: 5, line, kind: 'danger', name: t('没有栏杆的边', 'An edge without a rail'), note: this.gaps[k] ? t(`这一段掉下去 ${this.gaps[k]} 个`, `${this.gaps[k]} went over along here`) : t('边上就是深空', 'Beyond it there is nothing but space'), state: this.gaps[k] ? 'active' : 'idle' }))
  }
}

// ---- 75: do not wake it ---------------------------------------------------------------------------
const TILL_DAWN = 240, AWAKE = 12, DOZING = 3
/** How far from the core Old Mountain hears a step. */
const HEARING = 20
/** It lies this far behind the core. */
const LAIR = 11
/** The guards come marching along the roads: nobody leads them, so a broken line does not end in a flood that wakes it at one blow. */
const COLUMNS: readonly Wave[] = [30, 55, 80, 105, 130, 155, 180, 205].map((at, k) => ({ at, troops: budget(75 + 38 * k, { trooper: 4, aegis: 2, hammer: 2, sniper: 1 }) }))
/** And squads that drop out of the sky in front of one wing, between our line and the circle: seconds, wing, how far to its side. */
const SHORT = .2, PODS = [[50, 0, .3], [72, 1, -.3], [94, 0, -.3], [116, 1, .3], [136, 0, 0], [138, 1, 0], [160, 1, -.4], [182, 0, .4], [204, 0, -.2], [206, 1, .2], [224, 1, 0]] as const
class Asleep extends Mission {
  readonly waves = new Waves(this.battle, COLUMNS)
  readonly pods = new Drops(this.battle, PODS.map(([at, wing, aside], k) => { const { field } = this.battle, [x, y] = field.at(SHORT, aside * field.half[wing], wing); return { at, x, y, troops: budget(32 + 7 * k, { trooper: 3, hammer: 2 }) } }), 'droppods')
  /** Everybody whose steps it has heard, for good. */
  readonly heard: number[] = []
  private readonly bed = this.battle.sides[0].core
  /** The place where it lies, behind the core, by the number of its struct: it only takes up ground. */
  lair = 0

  override open() {
    const { battle, bed: { x, y } } = this, [ax, ay] = battle.field.ahead[0]
    this.lair = battle.erect(2, 'bed', x - ax * LAIR, y - ay * LAIR, 4, STONE).id
  }
  override before() {
    if (this.waves.step() >= 0) this.tell('column', this.waves.next)
    const pod = this.pods.step()
    if (pod >= 0) this.tell(PODS[pod][1] ? 'right' : 'left', pod + 1)
  }
  protected override judge() {
    const { battle: { crowd, time }, bed: { x, y } } = this
    for (let i = 0; i < crowd.top; i++) {
      if (crowd.alive[i] !== LIVING || crowd.side[i] !== 1 || IS_AIR[crowd.type[i]] || crowd.z[i] > 0 || (crowd.x[i] - x) ** 2 + (crowd.y[i] - y) ** 2 > HEARING * HEARING) continue
      const id = crowd.idOf(i)
      if (this.heard.includes(id)) continue
      this.heard.push(id); this.tell('step', this.heard.length)
    }
    this.third = this.heard.length <= DOZING
    if (this.heard.length >= AWAKE) this.fail('awake')
    else if (time >= TILL_DAWN) this.win()
  }
  goals(): Goal[] {
    const { length: n } = this.heard
    return [
      { text: t('让老山睡到天亮', 'Let Old Mountain sleep till dawn'), state: 'open', left: this.until(TILL_DAWN) },
      { text: t('走进睡眠圈的敌军，满十二名就醒', 'Enemies inside the circle. Twelve wake it'), state: n < AWAKE ? 'open' : 'lost', done: n, of: AWAKE, keep: true, spot: 'bed' },
      { text: t('最多三名', 'Three at the most'), state: this.third ? 'open' : 'lost', done: n, of: DOZING, extra: true },
    ]
  }
  override spots(): Spot[] {
    const { bed: { x, y }, heard: { length: n } } = this
    return [
      { key: 'bed', x, y, r: HEARING, kind: 'guard', name: t('睡眠圈', 'Sleeping circle'), note: n ? t(`已经听见 ${n} 个人的脚步，满 ${AWAKE} 个就醒`, `It has heard ${n} pairs of feet. ${AWAKE} wake it`) : t('还没有人踏进来过', 'Nobody has set foot in it yet'), state: n ? 'active' : 'idle', share: 1 - n / AWAKE },
      ...this.struct(this.lair) ? [{ key: 'lair', x: this.struct(this.lair)!.x, y: this.struct(this.lair)!.y, r: 4, struct: this.lair, look: 'bed' as const, kind: 'guard' as const, name: t('老山', 'Old Mountain'), note: n < DOZING + 1 ? t('睡得很沉', 'Fast asleep') : n < 8 ? t('翻了个身', 'It has turned over') : t('眼皮在动', 'Its eyelids are moving'), state: 'active' as const }] : [],
      ...this.pods.coming.map(({ k, x, y, at }): Spot => ({ key: 'pod' + k, x, y, r: 4, look: 'landing', kind: 'danger', name: t('空降点', 'Drop site'), note: t(`${Math.ceil(at - this.battle.time)} 秒后落地`, `Touches down in ${Math.ceil(at - this.battle.time)} s`), state: 'active' })),
    ]
  }
}

export const METEOR: readonly MissionDef[] = [
  { n: 64, kind: 'side', race: 'meteor', foe: 'dark', name: t('祖父的肩膀', 'Grandfather’s Shoulder'), limit: WORKDAY, seed: 6464,
    story: t('暗械翻出一张旧工单，上面把老山的肩膀写成石料。三台采石机开到山脚，隔一会儿就凿一口。', 'The machines have dug up an old work order that lists Old Mountain’s shoulder as raw stone. Three quarry machines are standing at its foot, and every now and then they take a bite.'),
    goal: t('4:00 内砸掉三台带标记的采石机', 'Break the three marked quarry machines within 4:00'), rule: t('每台隔 8 秒凿一口，一口比一口深，山体凿光就失败。只有采石机伤得了山。对面的裂隙打不坏。', 'Each of them bites every 8 seconds, and every bite goes deeper than the last. Once nothing is left of the mountain, the task is lost. Nobody but the machines can harm it. The rift on the far side cannot be destroyed.'), third: t('山体保住 75%', 'At least 75% of the mountain is left'),
    config: { map: 'canopy', layout: 0, rift: true, line: .75, briefed: true, closed: ['giants', 'beam', 'dome', 'doom', 'mortar'], sides: [
      { race: 'meteor', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'slingers' }] },
      { race: 'dark', gold: 300, eco: .8, core: 2, ready: [{ role: 'line', crew: 'nailers' }, { role: 'assault', crew: 'saws' }] }] },
    leads: [{ side: 1, wit: .45, doctrine: 'steel', fond: ['nailers', 'saws'] }],
    make: run => new Shoulder(run),
    ends: { done: t('三台都停了，肩膀还在', 'All three have stopped, and the shoulder is still there'), mountain: t('肩膀被凿光了', 'Nothing was left of the shoulder'), late: t('时间到了，采石机还在凿', 'Time was up, and a machine was still at it') } },
  { n: 65, kind: 'side', race: 'meteor', foe: 'human', name: t('一颗小星回家', 'A Small Star Comes Home'), limit: MORNING, seed: 6565,
    story: t('三个石童从陨石带里掉下来，比老山小几万岁。卫队的巡逻队也看见了光，当成普通陨石，要捡回去垫路。', 'Three stone children are falling out of the meteor belt, tens of thousands of years younger than Old Mountain. The patrols have seen the glow as well. They take it for ordinary meteorites, good for mending roads.'),
    goal: t('4:30 内至少让两名石童走到家', 'At least two stone children walk home within 4:30'), rule: t('落地前 25 秒，天上会先亮一下。争夺队占下旁边的据点，或者自己人走到石童身边，它就跟着回家。它最多等 60 秒。丢了两名就失败。对面的裂隙打不坏。', 'A glow shows 25 seconds ahead where one will land. Take the place beside it with a raiding party, or have anybody of ours stand next to the child, and it walks home. It waits for 60 seconds at most. Two lost children lose the task. The rift on the far side cannot be destroyed.'), third: t('三名都到家', 'All three get home'),
    config: { map: 'crater', layout: 2, sky: 'belt', rift: true, line: .62, briefed: true, closed: ['giants', 'beam', 'dome', 'doom'], sides: [
      { race: 'meteor', gold: 380, eco: 1, core: 2, ready: [{ role: 'line', crew: 'slingers' }] },
      { race: 'human', gold: 330, eco: 1, core: 2, ready: [{ role: 'line', crew: 'rifles' }, { role: 'assault', crew: 'hammers' }] }] },
    leads: [{ side: 1, wit: .45, doctrine: 'reach', fond: ['rifles', 'hammers'] }],
    make: run => new SmallStars(run),
    ends: { done: t('石童回到老山肩上了', 'The children are back on Old Mountain’s shoulder'), children: t('两名石童没能到家', 'Two of the children never got home'), late: t('时间到了，到家的还不到两名', 'Time was up with fewer than two of them home') } },
  { n: 74, kind: 'trial', race: 'meteor', foe: 'radiant', name: t('桥边留步', 'Keep Away from the Edge'), limit: PASSAGE, seed: 7474,
    story: t('碎环群岛的两座桥从来没有栏杆。光辉族走得快，又爱抄近路，一队接一队贴着边走。', 'The two bridges in the shattered ring have never had a rail. The Radiants walk fast and like a short cut, and one squad after the other keeps to the very edge.'),
    goal: t('守住 3:30，其间把至少六名敌军推下桥边', 'Hold for 3:30, and push at least six enemies over the edge in that time'), rule: t('被我们的滚石、投石或者爆炸推得站不稳，几秒内掉下去才算，自己滑倒的不算，同一个只算一次。对面的裂隙打不坏，只能守到时间。', 'It counts when somebody goes over within a few seconds of a push from our boulders, stones or blasts, and only once for each of them. Slipping by themselves does not. The rift on the far side cannot be destroyed, so this is about holding out.'), third: t('推下十二名', 'Twelve of them'),
    config: { map: 'shards', layout: 0, rift: true, line: .5, briefed: true, sides: [
      { race: 'meteor', gold: 330, eco: 1, core: 2, ready: [{ role: 'line', crew: 'slingers' }] },
      { race: 'radiant', gold: 360, eco: 1.05, core: 2, ready: [{ role: 'line', crew: 'archers' }, { role: 'assault', crew: 'dancers' }] }] },
    leads: [{ side: 1, wit: 1, doctrine: 'even', fond: ['archers', 'dancers'] }],
    make: run => new NoRail(run),
    ends: { done: t('桥守住了，栏杆也该装了', 'The bridges are held, and it is high time for a rail'), few: t('时间到了，推下去的不到六名', 'Time was up, and fewer than six had gone over') } },
  { n: 75, kind: 'trial', race: 'meteor', foe: 'human', name: t('不许吵醒它', 'Do Not Wake It'), limit: TILL_DAWN, seed: 7575,
    story: t('老山好不容易睡着了，就睡在我们的核心旁边。卫队从两翼推过来，新发的靴子一双比一双响。', 'Old Mountain has fallen asleep at last, right beside our core. The Ring Guard is coming up on both wings in new boots, every pair of them louder than the last.'),
    goal: t('4:00 内，走进睡眠圈的敌军不满十二名', 'For 4:00, fewer than twelve enemies set foot in the sleeping circle'), rule: t('核心周围 20 米就是睡眠圈。走进来一个记一个，同一个只记一次，飞着的没有脚步声，不记。空降点提前 8 秒标出来。对面的裂隙打不坏，只能守到时间。', 'The circle runs 20 metres around the core. Everybody who walks into it counts, once each; whoever flies makes no steps. Drop sites are marked 8 seconds ahead. The rift on the far side cannot be destroyed, so this is about holding out.'), third: t('走进来的不超过三名', 'No more than three walk in'),
    config: { map: 'crater', layout: 0, rift: true, line: .45, briefed: true, sides: [
      { race: 'meteor', gold: 330, eco: 1, core: 2, ready: [{ role: 'line', crew: 'slingers' }] },
      { race: 'human', gold: 0, eco: 1, core: 2 }] },
    leads: [],
    make: run => new Asleep(run),
    ends: { done: t('老山一觉睡到了时间', 'Old Mountain slept right through'), awake: t('第十二双靴子把老山吵醒了', 'The twelfth pair of boots woke Old Mountain') } },
]
