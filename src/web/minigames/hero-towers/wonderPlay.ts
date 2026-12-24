// The rules of every wonder: what a touch does to a riddle, how pressure builds and tides turn, what the chests say. A rule only
// moves the state of its wonder along and names the deeds to carry out; wonderWorks.ts carries them out. No engine in here.
import { tx, type Text } from './types'
import { MARKS, priced, type ActDef, type Deed, type Mark, type Play } from './wonders'
import { seconds, type Spot, type WonderWorks } from './wonderWorks'

export interface Rule<P> {
  start?(w: WonderWorks, play: P): void
  /** Runs while the battle does, not before it. */
  tick?(w: WonderWorks, dt: number, play: P): void
  /** A wave has been called; field.wave already counts it. */
  wave?(w: WonderWorks, play: P): void
  /** Acts to leave out at a spot for now. */
  offers?(w: WonderWorks, s: Spot, act: ActDef): boolean
  /** Why an act on offer is of no use now. Asked again when the hero arrives. */
  why?(w: WonderWorks, s: Spot, act: ActDef, play: P): Text | null
  /** The act is done. Returns the deeds to carry out, none when it only moved things on, null when it was the wrong touch. */
  act?(w: WonderWorks, s: Spot, act: ActDef, play: P): readonly Deed[] | null
  say?(w: WonderWorks, s: Spot, play: P): Text | null
  /** What a player who knows it would do now: a spot and an act, null to wait. Left out for plain levers. */
  hint?(w: WonderWorks, play: P): [spot: number, act: string] | null
}
type PlayOf<K extends Play['kind']> = Extract<Play, { kind: K }>

const NONE: readonly Deed[] = []
const deedsOf = (act: ActDef) => act.deeds ?? NONE
/** The same deeds at a part of their strength. */
const scaled = (deeds: readonly Deed[], k: number): Deed[] => deeds.map(d => {
  const out = { ...d } as Deed & { hit?: number; push?: number }
  if (out.hit !== undefined) out.hit *= k
  if (out.push !== undefined) out.push *= k
  return out
})
const pick = <T>(w: WonderWorks, list: readonly T[]): T => list[Math.floor(w.rng() * list.length)]
function shuffled<T>(w: WonderWorks, list: readonly T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(w.rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}
const dark = (w: WonderWorks) => { for (const s of w.spots) s.lit = false }
const percent = (v: number) => Math.round(v * 100)
/** The spot whose stretch of road is the most crowded. */
function busiest(w: WonderWorks, reach: number, may: (s: Spot) => boolean = () => true): [Spot, number] | null {
  let best: [Spot, number] | null = null
  for (const s of w.spots) {
    if (!may(s)) continue
    const n = w.crowd(s, { ...s.acts[0], span: [-reach, reach] })
    if (!best || n > best[1]) best = [s, n]
  }
  return best
}

// ---------------------------------------------------------------- chests that speak
interface Line { text: Text; true: (gold: number) => boolean; about: number }
const COUNT = ['一', '二', '三', '四'], ORDINAL = ['1', '2', '3', '4']
function lines(i: number, n: number): Line[] {
  const out: Line[] = [
    { text: tx('金子在我这里。', 'The gold is in me.'), true: g => g === i, about: i },
    { text: tx('我这里没有金子。', 'There is no gold in me.'), true: g => g !== i, about: i },
  ]
  for (let j = 0; j < n; j++) {
    if (j === i) continue
    out.push({ text: tx(`金子在${COUNT[j]}号箱。`, `The gold is in chest ${ORDINAL[j]}.`), true: g => g === j, about: j },
      { text: tx(`${COUNT[j]}号箱里没有金子。`, `There is no gold in chest ${ORDINAL[j]}.`), true: g => g !== j, about: j })
  }
  return out
}
/** One line for each of n chests, exactly one of them true, so that only one chest can hold the gold. */
export function chestRiddle(rng: () => number, n: number): { gold: number; lines: Text[] } {
  const all = Array.from({ length: n }, (_, i) => lines(i, n))
  for (;;) {
    const chosen = all.map(list => list[Math.floor(rng() * list.length)])
    const fits = [...Array(n).keys()].filter(g => chosen.filter(l => l.true(g)).length === 1)
    // Three chests that all talk about the same one are no riddle.
    if (fits.length === 1 && new Set(chosen.map(l => l.about)).size > 1) return { gold: fits[0], lines: chosen.map(l => l.text) }
  }
}
function newChests(w: WonderWorks) {
  const n = w.spots.length, { gold, lines } = chestRiddle(w.rng, n)
  const others = shuffled(w, w.spots.map(s => s.i).filter(i => i !== gold))
  // One box is always empty, the others that do not hold the gold are cursed.
  w.picks = w.spots.map(s => (s.i === gold ? 1 : s.i === others[0] ? 0 : 2))
  w.value = 0
  w.step++
  w.spots.forEach((s, i) => { s.lit = false; s.stage = 0; s.line = lines[i] })
}

// ---------------------------------------------------------------- brews and spells
export interface Recipe { name: Text; note: Text; deeds: Deed[] }
/** Keyed by the two jars in alphabetical order. */
export const BREWS: Record<string, Recipe> = {
  'frog+toadstool': { name: tx('烂泥毒雾', 'Bog Fumes'), note: tx('10 米路面毒 9 秒，每秒 6% 生命', '10 m of road poisoned for 9 s, 6% of health a second'),
    deeds: [{ do: 'flood', what: 'poison', from: -5, to: 5, dur: 9, burn: .06, slow: .8 }] },
  'frog+moongrass': { name: tx('变蛙药水', 'Frog Draught'), note: tx('6 米内的敌人变成青蛙 3.5 秒', 'Foes within 6 m are frogs for 3.5 s'),
    deeds: [{ do: 'daze', what: 'frog', r: 6, stun: 3.5, air: true }] },
  'frog+scale': { name: tx('大力药', 'Giant\'s Tonic'), note: tx('塔的伤害加 30%，24 秒，英雄和士兵回满', 'Towers deal 30% more for 24 s; hero and soldiers healed'),
    deeds: [{ do: 'bless', dmg: 1.3, t: 24 }, { do: 'mend', heal: 1 }] },
  'moongrass+toadstool': { name: tx('昏睡汤', 'Sleepy Broth'), note: tx('全场敌人慢一半，9 秒', 'All foes at half speed for 9 s'),
    deeds: [{ do: 'daze', what: 'mist', r: 0, slow: [.5, 9], air: true }] },
  'scale+toadstool': { name: tx('爆裂药', 'Bursting Brew'), note: tx('炸掉路上 3.4 米内敌人 60% 生命', '60% of health to all within 3.4 m'),
    deeds: [{ do: 'fall', what: 'blast', at: [0], r: 3.4, hit: .6, delay: .5, stun: 1 }] },
  'moongrass+scale': { name: tx('点金药', 'Midas Drops'), note: tx('得 {130} 金币', '{130} gold'), deeds: [{ do: 'gold', n: 130 }] },
}
/** Keyed by the first and the second book opened. */
export const SPELLS: Record<string, Recipe> = {
  'flame+frost': { name: tx('长燃之火', 'Lasting Fire'), note: tx('10 米路面烧 10 秒', '10 m of road burns for 10 s'), deeds: [{ do: 'flood', what: 'fire', from: -5, to: 5, dur: 10, burn: .055 }] },
  'flame+thunder': { name: tx('爆燃', 'Conflagration'), note: tx('两团火球，每团打掉 40% 生命', 'Two fireballs, 40% of health each'),
    deeds: [{ do: 'fall', what: 'fireball', at: [-2, 2], r: 3, hit: .4, burn: .12, gap: .3 }] },
  'frost+flame': { name: tx('漫天霜幕', 'Curtain of Frost'), note: tx('全场敌人慢一半，9 秒', 'All foes at half speed for 9 s'), deeds: [{ do: 'daze', what: 'mist', r: 0, slow: [.5, 9], air: true }] },
  'frost+thunder': { name: tx('冰封', 'Deep Freeze'), note: tx('6 米内冻住 3.4 秒', 'Freezes all within 6 m for 3.4 s'), deeds: [{ do: 'daze', what: 'sleep', r: 6, stun: 3.4, air: true }] },
  'thunder+flame': { name: tx('雷网', 'Net of Lightning'), note: tx('劈中 16 个敌人，各掉 22% 生命', 'Strikes 16 foes for 22% of health'), deeds: [{ do: 'bolt', what: 'ray', n: 16, hit: .22, r: 0, air: true }] },
  'thunder+frost': { name: tx('不息雷暴', 'Endless Storm'), note: tx('8 秒里劈 18 下，每下 16% 生命', '18 bolts in 8 s, 16% of health each'),
    deeds: [{ do: 'rain', what: 'ember', n: 18, every: .45, hit: .16, r: 0, stun: .4 }] },
}
/** Metres along the road the wind can blow a cloud, and where a prism can throw its beam. */
export const WINDS = [-12, -4.5, 4.5, 12]
export const BEAMS = [-8, -3.2, 3.2, 8]
const SONG_BEAT = .62
/** Seconds a burning house holds out, and an egg until it hatches. */
export const RESCUE_TIME = 46, HATCH_TIME = 40

/** Which pillars to touch, for a start that is lit like this. */
export function lampsToTouch(lit: boolean[]): number[] {
  const n = lit.length
  let best: number[] | null = null
  for (let mask = 0; mask < 1 << n; mask++) {
    const out = [...lit], touched: number[] = []
    for (let i = 0; i < n; i++) if (mask >> i & 1) { touched.push(i); for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < n) out[j] = !out[j] }
    if (out.every(Boolean) && (!best || touched.length < best.length)) best = touched
  }
  return best ?? []
}
/** The first spot in this list where the act is possible. */
const first = (w: WonderWorks, list: number[], id: string): [number, string] | null => (list.length ? [list[0], id] : null)
/** Whether the hero can be spared for a walk: nobody is close to him or to the gate. */
const quiet = (w: WonderWorks) => {
  const u = w.field.hero.unit
  return !w.field.enemies.some(e => !e.dead && (e.def.boss || (e.x - u.x) ** 2 + (e.z - u.z) ** 2 < 5 * 5 || e.dist > w.act.length(e.path) * .75))
}
const ripeAct = (w: WonderWorks, id: string): [number, string] | null => {
  let best: [number, string] | null = null, most = 0
  for (const s of w.spots) {
    const a = s.acts.findIndex(x => x.id === id)
    if (a < 0 || w.why(s.i, a) || !w.ripe(s, s.acts[a])) continue
    const n = w.crowd(s, s.acts[a])
    if (n > most) { most = n; best = [s.i, id] }
  }
  return best
}

export const RULES: { [K in Play['kind']]: Rule<PlayOf<K>> } = {
  lever: {},

  order: {
    start(w, p) {
      w.marks = [...p.marks]
      shuffled(w, p.marks).forEach((m, i) => { w.spots[i].mark = m })
    },
    tick(w, dt) {
      if (w.clock <= 0 || (w.clock -= dt) > 0) return
      w.clock = w.step = 0
      dark(w)
      w.act.emit({ t: 'wonder', on: 'ready', spot: 0 })
    },
    why(w, s, act, p) {
      if (act.when === 'solved') return null
      if (w.clock > 0) return seconds(w.clock)
      return s.lit && p.marks.length > 1 ? tx('这里已经亮着', 'This one is lit already') : null
    },
    act(w, s, act, p) {
      if (act.when === 'solved') return deedsOf(act)
      if (s.mark !== w.marks[w.step]) {
        dark(w)
        w.step = 0
        // A wrong touch may still be the right beginning.
        if (s.mark === w.marks[0]) { s.lit = true; w.step = 1 }
        w.news(tx('次序不对，全灭了，从头再来', 'Out of order: they all go dark, start again'), 'bad', s)
        return null
      }
      s.lit = true
      if (++w.step < p.marks.length) return NONE
      if (!p.keep) { w.solve(s); w.news(tx('次序对了，钟声应和', 'The right order: the bells answer each other'), 'good', s); return NONE }
      w.clock = p.keep
      w.step = 0
      if (p.turn) w.marks.reverse()
      return deedsOf(act)
    },
    say(w, s, p) {
      if (w.solved || w.clock > 0) return w.clock > 0 ? seconds(w.clock) : null
      const turned = p.turn ? w.marks[0] === p.marks[0] ? tx('这回从新月点到满月。', 'This time from the new moon to the full.') : tx('这回倒着来，从满月点到新月。', 'This time backwards, from the full moon to the new.') : tx('', '')
      return tx(`${turned.zh}已对 ${w.step}/${p.marks.length}`, `${turned.en} ${w.step} of ${p.marks.length} right`.trim())
    },
    hint(w) {
      const ready = w.solved ? ripeAct(w, 'toll') : null
      if (ready || w.solved || w.clock > 0 || !quiet(w)) return ready
      const s = w.spots.find(o => o.mark === w.marks[w.step])
      return s ? [s.i, s.acts[0].id] : null
    },
  },

  tune: {
    start(w, p) { compose(w, p.notes) },
    tick(w, dt, p) {
      if (w.clock > 0) {
        if ((w.clock -= dt) <= 0) { w.clock = 0; compose(w, p.notes); w.act.emit({ t: 'wonder', on: 'ready', spot: 0 }) }
        return
      }
      // value is the time since the tune began, below zero a rest before it, none while it is quiet.
      for (const s of w.spots) if (s.t > 0 && (s.t -= dt) <= 0) s.lit = false
      if (w.value === -9) return
      const before = Math.floor(w.value / SONG_BEAT)
      w.value += dt
      const now = Math.floor(w.value / SONG_BEAT)
      if (now === before || now < 0) return
      if (now >= p.notes) { w.value = -9; return }
      sing(w, w.spots[w.picks[now]])
    },
    why(w, _, act) {
      if (w.clock > 0) return seconds(w.clock)
      if (act.id === 'listen') return w.value !== -9 ? tx('正在唱', 'It is singing') : null
      if (!w.known.has('heard')) return tx('先听一遍旋律', 'Listen to the tune first')
      return w.value !== -9 ? tx('先听它唱完', 'Let it finish') : null
    },
    act(w, s, act, p) {
      if (act.id === 'listen') { w.known.add('heard'); w.value = -.3; w.step = 0; dark(w); return NONE }
      sing(w, s)
      if (w.picks[w.step] !== s.i) {
        w.step = 0
        w.value = -1.1
        w.news(tx('走调了，再听一遍', 'Out of tune. Listen again'), 'bad', s)
        return null
      }
      if (++w.step < p.notes) return NONE
      w.clock = p.keep
      w.step = 0
      return deedsOf(act)
    },
    say(w, _, p) {
      if (w.clock > 0) return seconds(w.clock)
      return w.value !== -9 ? tx('正在唱，记住次序', 'Singing: remember the order') : w.known.has('heard') ? tx(`唱对 ${w.step}/${p.notes}`, `${w.step} of ${p.notes} right`) : tx('点「再听一遍」听旋律', 'Ask to hear the tune')
    },
    hint(w) {
      if (w.clock > 0 || w.value !== -9) return null
      if (!w.known.has('heard')) return [0, 'listen']
      return quiet(w) || w.step ? [w.picks[w.step], 'strike'] : null
    },
  },

  lamps: {
    start(w) { dealLamps(w) },
    tick(w, dt) {
      if (w.clock <= 0 || (w.clock -= dt) > 0) return
      w.clock = 0
      dealLamps(w)
      w.act.emit({ t: 'wonder', on: 'ready', spot: 0 })
    },
    why: w => (w.clock > 0 ? tx(`极光还在，${Math.ceil(w.clock)} 秒`, `The aurora lasts another ${Math.ceil(w.clock)} s`) : null),
    act(w, s, act, p) {
      for (const j of [s.i - 1, s.i, s.i + 1]) if (w.spots[j]) w.spots[j].lit = !w.spots[j].lit
      if (!w.spots.every(o => o.lit)) return NONE
      w.clock = p.keep
      return deedsOf(act)
    },
    say: w => (w.clock > 0 ? tx(`极光还在，${Math.ceil(w.clock)} 秒`, `The aurora lasts another ${Math.ceil(w.clock)} s`)
      : tx(`亮着 ${w.spots.filter(s => s.lit).length}/${w.spots.length}`, `${w.spots.filter(s => s.lit).length} of ${w.spots.length} lit`)),
    hint: w => (w.clock > 0 || !quiet(w) ? null : first(w, lampsToTouch(w.spots.map(s => s.lit)), 'touch')),
  },

  dials: {
    start(w, p) { for (const s of w.spots) s.turn = 1 + Math.floor(w.rng() * (p.sides - 1)) },
    why: (w, s, act) => (act.when === 'unsolved' && s.turn === 0 ? tx('它已经望着落日了', 'It already watches the sunset') : null),
    act(w, s, act, p) {
      if (act.when === 'solved') return deedsOf(act)
      s.turn = (s.turn + 1) % p.sides
      s.lit = s.turn === 0
      if (w.spots.some(o => o.turn)) return NONE
      w.solve(s)
      w.news(tx('三尊石像一起望向落日，金库开了', 'All three watch the sunset, and the vault opens'), 'good', s)
      return deedsOf(act)
    },
    say: (w, s) => (w.solved ? null : s.turn === 0 ? tx('它望着落日', 'It watches the sunset')
      : tx(['', '它望着北边（地图上方）', '它望着东边（地图右边）', '它望着南边（地图下方）'][s.turn], ['', 'It looks north, up the map', 'It looks east, to the right', 'It looks south, down the map'][s.turn])),
    hint(w) {
      if (w.solved) return ripeAct(w, 'beam')
      return quiet(w) ? first(w, w.spots.filter(s => s.turn).map(s => s.i), 'turn') : null
    },
  },

  seek: {
    start(w) { w.picks = [Math.floor(w.rng() * w.spots.length)] },
    offers: (w, s, act) => act.when !== 'solved' || s.lit,
    why: (_, s, act) => (act.when === 'unsolved' && s.stage ? tx('这丛已经看过了', 'You have looked here') : null),
    act(w, s, act) {
      if (act.when === 'solved') return deedsOf(act)
      s.stage = 1
      const far = Math.abs(s.i - w.picks[0])
      if (!far) { s.lit = true; w.solve(s); w.news(tx('找到灵龟了，它愿意和你做买卖', 'You found the tortoise. It will trade with you'), 'good', s); return NONE }
      s.line = far === 1 ? tx('扑了个空，水纹很急：它就在旁边那丛', 'Nothing, but the water ripples: it is in the next bed') : tx('扑了个空，水面很静：它离得还远', 'Nothing, and the water is still: it is far from here')
      w.news(s.line, 'plain', s)
      return null
    },
    say: (w, s) => (w.solved ? s.lit ? null : tx('灵龟不在这里', 'The tortoise is not here') : s.line),
    hint(w) {
      if (!w.solved) {
        if (!quiet(w)) return null
        // Looks where every ripple so far agrees.
        const fits = w.spots.filter(s => !s.stage && w.spots.every(o => !o.stage || (Math.abs(o.i - s.i) === 1) === (Math.abs(o.i - w.picks[0]) === 1)))
        return first(w, fits.map(s => s.i), 'part')
      }
      const s = w.spots.find(o => o.lit)!
      if (w.field.lives < w.field.maxLives - 1 && !w.why(s.i, 1)) return [s.i, 'life']
      return w.field.enemies.length >= 18 && !w.why(s.i, 2) ? [s.i, 'calm'] : null
    },
  },

  trace: {
    start(w) { w.value = 7 },
    tick(w, dt, p) {
      if (w.value > 0) { if ((w.value -= dt) <= 0) { w.value = 0; flit(w, p.stay) } return }
      const at = w.spots.find(s => s.lit)!
      // They do not leave a hero who has caught up with them.
      if ((w.clock -= dt) > 0 || w.working(at, 'follow')) return
      if (w.step) w.news(tx('萤火虫飞走了，要从头追', 'The fireflies are gone. Start again'), 'bad', at)
      w.step = 0
      flit(w, p.stay)
    },
    offers: (_, s) => s.lit,
    why: (_, s) => (s.lit ? null : tx('萤火虫已经不在这儿了', 'The fireflies have left this place')),
    act(w, s, act, p) {
      if (++w.step < p.want) { flit(w, p.stay); return NONE }
      w.step = 0
      w.value = p.keep
      dark(w)
      return deedsOf(act)
    },
    say: (w, s, p) => (w.value > 0 ? tx(`萤火虫歇着，${Math.ceil(w.value)} 秒后再来`, `The fireflies rest and return in ${Math.ceil(w.value)} s`)
      : s.lit ? tx(`就在这儿，还停 ${Math.max(0, Math.ceil(w.clock))} 秒，已追到 ${w.step}/${p.want}`, `Here for another ${Math.max(0, Math.ceil(w.clock))} s, ${w.step} of ${p.want}`) : tx('萤火虫不在这儿', 'No fireflies here')),
    hint(w) {
      const s = w.spots.find(o => o.lit), u = w.field.hero.unit
      return s && (quiet(w) || w.step) && Math.hypot(s.x - u.x, s.z - u.z) < w.clock * 3 ? [s.i, 'follow'] : null
    },
  },

  casket: {
    start(w) { newChests(w) },
    wave(w, p) {
      if (w.value && w.field.wave >= w.value) { newChests(w); w.news(p.waves ? tx('新的箱子来了', 'New chests are here') : tx('', ''), 'plain') }
    },
    why(w, s) {
      if (!w.value) return null
      if (s.stage) return tx('已经打开了', 'It is open')
      return w.value > w.field.waveCount ? tx('不会再有新箱子了', 'No more chests will come') : tx(`锁死了，第 ${w.value} 波换新的`, `Locked. New ones come with wave ${w.value}`)
    },
    act(w, s, act, p) {
      s.stage = 1
      s.lit = w.picks[s.i] === 1
      w.value = w.field.wave + p.waves
      const what = w.picks[s.i]
      if (what === 1) {
        w.news(tx('开对了，金子到手！', 'The right one. The gold is yours!'), 'good', s)
        return deedsOf(act).filter(d => d.do === 'gold')
      }
      const gold = w.spots[w.picks.indexOf(1)]
      w.news(what ? tx('箱子里爬出了守宝的骷髅', 'The guards of the hoard climb out') : tx('空的。其他箱子也锁死了', 'Empty, and the others have locked themselves'), 'bad', s)
      gold.line = tx('金子原来在我这里。', 'The gold was in me all along.')
      return what ? deedsOf(act).filter(d => d.do === 'wake') : null
    },
    // An open one shows what it held, not what it claimed.
    say: (w, s) => s.stage ? [tx('打开了，里面是空的', 'Open. It was empty'), tx('打开了，金子就在里面', 'Open. It held the gold'), tx('打开了，里面是诅咒', 'Open. It held the curse')][w.picks[s.i]] : s.line && tx(`箱盖上写着：「${s.line.zh}」`, `The lid says: “${s.line.en}”`),
    hint: w => (w.value || !quiet(w) ? null : [w.picks.indexOf(1), 'open']),
  },

  moment: {
    tick(w, dt, p) {
      for (const s of w.spots) {
        if (s.cool > 0) { s.lit = false; s.gauge = 0; w.clock = 0; continue }
        w.clock = (w.clock + dt) % p.period
        s.lit = w.clock > p.period - p.window
        s.gauge = Math.min(1, w.clock / (p.period - p.window))
      }
    },
    act(w, s, act, p) {
      if (!s.lit) { w.news(tx('没赶上，等符文亮起那一下', 'Missed it. Wait for the rune to light up'), 'bad', s); return null }
      w.clock = 0
      if (!w.solved && ++w.step < p.wants) { w.news(tx(`拍准了，还差 ${p.wants - w.step} 回`, `Well timed, ${p.wants - w.step} to go`), 'good', s); return NONE }
      if (!w.solved) { w.solve(s); w.news(tx('巨龟醒了，往后拍准一回就翻身', 'The giant is awake. From now on one good knock is enough'), 'good', s) }
      return deedsOf(act)
    },
    say: (w, s, p) => (s.cool > 0 ? seconds(s.cool) : tx(`${s.lit ? '符文亮了，快拍' : '巨龟正在吸气'}${w.solved ? '' : `，已拍准 ${w.step}/${p.wants}`}`,
      `${s.lit ? 'The rune is lit: now' : 'It is breathing in'}${w.solved ? '' : `, ${w.step} of ${p.wants}`}`)),
    hint(w) {
      const s = w.spots[0], u = w.field.hero.unit
      if (s.cool > 0) return null
      if (Math.hypot(u.x - s.stand.x, u.z - s.stand.z) > 1.2) return quiet(w) ? [0, 'knock'] : null
      return s.lit && w.clock > 3.7 && (!w.solved || w.field.enemies.length >= 14) ? [0, 'knock'] : null
    },
  },

  swell: {
    tick(w, dt, p) { w.clock += dt; w.spots[0].gauge = .5 - .5 * Math.cos(w.clock / p.period * Math.PI * 2) },
    act: (_, s, act) => scaled(deedsOf(act), .3 + .7 * s.gauge),
    say: (_, s) => (s.cool > 0 ? seconds(s.cool) : tx(`浪高 ${percent(s.gauge)}%`, `Swell ${percent(s.gauge)}%`)),
    hint: w => (w.spots[0].gauge > .93 ? ripeAct(w, 'open') : null),
  },

  tide: {
    start(w) { w.clock = 6; w.spots[0].lit = true },
    tick(w, dt, p) {
      w.clock = (w.clock + dt) % (p.low + p.high)
      const s = w.spots[0], low = w.clock < p.low
      if (low && !s.lit) w.act.emit({ t: 'wonder', on: 'ready', spot: 0 })
      s.lit = low
      s.gauge = low ? 0 : Math.min(1, (w.clock - p.low) / 2, (p.low + p.high - w.clock) / 2)
    },
    why(w, s, act, p) {
      if (act.id === 'fire') return w.step ? null : tx('还没有充能', 'It holds no charge')
      if (w.step >= p.max) return tx('已经充满了', 'Fully charged')
      return s.lit ? null : tx(`涨潮了，${Math.ceil(p.low + p.high - w.clock)} 秒后退`, `High tide, out in ${Math.ceil(p.low + p.high - w.clock)} s`)
    },
    act(w, s, act) {
      if (act.id === 'charge') { s.stage = ++w.step; return NONE }
      const n = w.step
      w.step = s.stage = 0
      return deedsOf(act).map(d => (d.do === 'bolt' ? { ...d, n: d.n * n } : d))
    },
    say: (w, s, p) => tx(`${s.lit ? `退潮，还有 ${Math.ceil(p.low - w.clock)} 秒` : `涨潮，${Math.ceil(p.low + p.high - w.clock)} 秒后退`}，充能 ${w.step}/${p.max}`,
      `${s.lit ? `Low tide for ${Math.ceil(p.low - w.clock)} s` : `High tide, out in ${Math.ceil(p.low + p.high - w.clock)} s`}, ${w.step} of ${p.max} charges`),
    hint(w, p) {
      if (w.step >= 2 && w.field.enemies.filter(e => !e.def.boss && e.maxHp > 900).length >= w.step) return [0, 'fire']
      if (w.step >= p.max) return w.field.enemies.length >= 10 ? [0, 'fire'] : null
      return w.spots[0].lit && w.clock < p.low - 4 && quiet(w) ? [0, 'charge'] : null
    },
  },

  pressure: {
    start(w) { w.spots.forEach((s, i) => { s.gauge = i % 2 ? .45 : .1 }) },
    tick(w, dt, p) {
      for (const s of w.spots) {
        if (s.gauge < 1) { s.gauge = Math.min(1, s.gauge + dt / p.full); s.lit = s.gauge >= 1; s.t = 0; continue }
        if ((s.t += dt) < p.hold) continue
        s.gauge = s.t = 0
        s.lit = false
        w.act.emit({ t: 'wonder', on: 'note', spot: s.i })
        w.news(tx('蒸汽憋不住，自己泄光了', 'The vent blew off by itself'), 'plain', s)
      }
    },
    why: (_, s) => (s.gauge < .3 ? tx('压力还不够', 'Not enough pressure yet') : null),
    act(_, s, act) { const k = s.gauge; s.gauge = s.t = 0; s.lit = false; return scaled(deedsOf(act), k) },
    say: (_, s, p) => tx(`压力 ${percent(s.gauge)}%${s.gauge >= 1 ? `，还撑 ${Math.ceil(p.hold - s.t)} 秒` : ''}`, `Pressure ${percent(s.gauge)}%${s.gauge >= 1 ? `, holds ${Math.ceil(p.hold - s.t)} s more` : ''}`),
    hint(w) { const best = busiest(w, 3, s => s.gauge > .75); return best && best[1] >= 5 ? [best[0].i, 'vent'] : null },
  },

  channel: {
    tick(w, dt, p) {
      const s = w.spots[0]
      if (!w.working(s, 'gather')) { s.gauge = Math.max(0, s.gauge - dt * .06); s.t = 0; s.lit = s.gauge > .15; return }
      s.gauge = Math.min(1, s.gauge + dt / p.full)
      s.lit = true
      if (s.gauge < 1 || (s.t += dt) < 1.1) return
      s.gauge = s.t = 0
      w.drop()
      w.rest(s, 26)
      w.field.hero.unit.stunT = 3
      w.act.emit({ t: 'wonder', on: 'note', spot: 0 })
      w.news(tx('贪过头了，魔核炸了一下，英雄被震晕', 'Too greedy: the core bursts and stuns the hero'), 'bad', s)
    },
    why: (_, s, act) => (act.id === 'burst' && s.gauge < .15 ? tx('还没蓄上力', 'Nothing gathered yet') : null),
    act(w, s, act) { const k = s.gauge; s.gauge = 0; w.drop(); return scaled(deedsOf(act), k) },
    say: (_, s) => (s.cool > 0 ? seconds(s.cool) : tx(`怒气 ${percent(s.gauge)}%`, `Anger ${percent(s.gauge)}%`)),
    hint(w) {
      const s = w.spots[0]
      if (s.cool > 0) return null
      if (s.gauge > .9 || (s.gauge > .5 && !w.job)) return [0, 'burst']
      return w.field.enemies.length >= 16 && quiet(w) ? [0, 'gather'] : null
    },
  },

  load: {
    why(w, s, act, p) {
      if (act.id === 'load') return w.step >= p.max ? tx('装满了', 'It is full') : null
      return w.step || s.cool > 0 ? null : tx('车里还是空的', 'The cart is empty')
    },
    act(w, s, act) {
      if (act.id === 'load') { s.stage = ++w.step; return NONE }
      const n = w.step
      w.step = s.stage = 0
      return scaled(deedsOf(act), n).map(d => (d.do === 'roll' ? { ...d, mass: 4 + n * 3 } : d))
    },
    say: (w, s, p) => (s.cool > 0 ? seconds(s.cool) : tx(`已装 ${w.step}/${p.max} 铲`, `${w.step} of ${p.max} shovels`)),
    hint(w, p) {
      if (w.step >= p.max - 1) { const go = ripeAct(w, 'go'); if (go) return go }
      return w.step < p.max && quiet(w) ? [0, 'load'] : null
    },
  },

  brew: {
    why: (w, s, act) => (s.cool <= 0 && w.marks.includes(act.id as Mark) ? tx('锅里已经有了', 'Already in the pot') : null),
    act(w, s, act) {
      w.marks.push(act.id as Mark)
      s.stage = w.marks.length
      if (w.marks.length < 2) return NONE
      const key = [...w.marks].sort().join('+'), brew = BREWS[key]
      w.marks = []
      s.stage = 0
      w.known.add(key)
      w.rest(s, 44)
      const note = priced(brew.note, n => w.worth(n))
      w.news(tx(`熬出了「${brew.name.zh}」：${note.zh}`, `${brew.name.en}: ${note.en}`), 'good', s)
      return brew.deeds
    },
    say: (w, s) => (s.cool > 0 ? seconds(s.cool) : w.marks.length ? tx('锅里有一样料了，再加一样', 'One thing in the pot, add another') : tx('锅是空的', 'The pot is empty')),
    hint(w) {
      if (w.spots[0].cool > 0 || w.field.enemies.length < 14) return null
      return [0, w.marks.length ? 'scale' : 'frog']
    },
  },

  combo: {
    why: (w, s) => (w.cool > 0 ? seconds(w.cool) : w.marks.includes(s.mark!) ? tx('这本已经翻开了', 'This one is open already') : null),
    act(w, s) {
      w.marks.push(s.mark!)
      s.lit = true
      if (w.marks.length < 2) return NONE
      const spell = SPELLS[w.marks.join('+')]
      w.known.add(w.marks.join('+'))
      w.marks = []
      dark(w)
      w.rest(s, 40, true)
      w.news(tx(`「${spell.name.zh}」：${spell.note.zh}`, `${spell.name.en}: ${spell.note.en}`), 'good', s)
      return spell.deeds
    },
    say: w => (w.cool > 0 ? seconds(w.cool) : w.marks.length ? tx('第一本翻开了，再翻一本就施法', 'One is open. Open another to cast') : null),
    hint(w) {
      if (w.cool > 0) return null
      if (!w.marks.length) return w.field.enemies.length >= 12 && quiet(w) ? [2, 'open'] : null
      return [0, 'open']
    },
  },

  feed: {
    offers: (w, _, act) => act.id !== 'stoke' || !w.solved,
    tick(w, dt, p) {
      const s = w.spots[0]
      if (p.ends) { if (w.clock > 0 && (w.clock -= dt) <= 0) { w.clock = w.step = s.stage = 0; s.lit = false } return }
      if (!w.solved || (w.clock -= dt) > 0) return
      const act = s.acts[0], at = w.thickest(w.place(s), 5)
      if (!w.field.enemies.some(e => !e.dead && !e.def.flying)) { w.clock = 1; return }
      w.clock = p.every!
      w.act.emit({ t: 'wonder', on: 'act', spot: 0, act: act.id })
      w.run(deedsOf(act), at)
    },
    why: (w, _, __, p) => (p.ends && w.clock > 0 ? tx(`傀儡还在场上，${Math.ceil(w.clock)} 秒`, `The golem fights for another ${Math.ceil(w.clock)} s`) : null),
    act(w, s, act, p) {
      s.stage = ++w.step
      if (w.step < p.stages) { if (act.cool) w.rest(s, act.cool); return NONE }
      s.lit = true
      if (p.ends) { const golem = act.deeds?.find(d => d.do === 'squad'); w.clock = golem && 'life' in golem ? golem.life : 60; return deedsOf(act) }
      w.solve(s)
      w.news(tx(`凤凰破壳了，往后每 ${p.every} 秒自己去喷一次火`, `The phoenix has hatched and breathes fire every ${p.every} s from now on`), 'good', s)
      w.clock = 2
      return NONE
    },
    say: (w, s, p) => (w.clock > 0 && p.ends ? tx(`傀儡还在场上，${Math.ceil(w.clock)} 秒`, `The golem fights for another ${Math.ceil(w.clock)} s`)
      : w.solved ? tx(`${Math.max(0, Math.ceil(w.clock))} 秒后再喷火`, `Breathes fire again in ${Math.max(0, Math.ceil(w.clock))} s`)
        : tx(`已经 ${w.step}/${p.stages}${s.cool > 0 ? `，${seconds(s.cool).zh}` : ''}`, `${w.step} of ${p.stages}${s.cool > 0 ? `, ${seconds(s.cool).en.toLowerCase()}` : ''}`)),
    hint(w) {
      const s = w.spots[0], act = s.acts[0]
      return !w.why(0, 0) && w.price(s, 0) < w.field.gold * .45 ? [0, act.id] : null
    },
  },

  rebuild: {
    tick(w, dt, p) {
      for (const s of w.spots) {
        if (!s.stage || (s.t -= dt) > 0) continue
        s.t = p.every
        w.run(deedsOf(s.acts[0]), w.place(s))
      }
    },
    offers: (_, s) => !s.stage,
    act(w, s, _, p) { s.stage = 1; s.lit = true; s.t = 1 + s.i * p.every / w.spots.length; w.spots.forEach(o => { o.used[0] = w.spots.filter(q => q.stage).length }); return NONE },
    why: () => null,
    say: (_, s) => (s.stage ? tx(`${Math.ceil(s.t)} 秒后起风`, `The next gust in ${Math.ceil(s.t)} s`) : tx('只剩一副架子', 'Only a frame is left')),
    hint(w) {
      const s = w.spots.find(o => !o.stage && !w.why(o.i, 0))
      return s && quiet(w) && w.price(s, 0) < w.field.gold * .4 ? [s.i, 'mend'] : null
    },
  },

  rescue: {
    start(w) { w.picks = shuffled(w, w.spots.map(s => s.i)) },
    wave(w, p) {
      const k = p.waves.indexOf(w.field.wave)
      if (k < 0) return
      const s = w.spots[w.picks[k]]
      s.lit = true
      s.t = RESCUE_TIME
      w.news(tx(`${s.def.name!.zh}着火了，派英雄去救`, `${s.def.name!.en} are trapped in the fire. Send the hero`), 'bad', s)
    },
    tick(w, dt) {
      for (const s of w.spots) {
        if (!s.lit || w.working(s, 'save') || (s.t -= dt) > 0) continue
        s.lit = false
        s.gone = true
        s.stage = -1
        w.news(tx(`没赶上，${s.def.name!.zh}的房子塌了`, `Too late: the house of ${s.def.name!.en.toLowerCase()} has fallen in`), 'bad', s)
      }
    },
    why: (_, s) => (s.lit ? null : tx('这家还没有危险', 'They are safe for now')),
    act(_, s, act) { s.lit = false; s.gone = true; s.stage = 1; return deedsOf(act) },
    say: (_, s) => (s.stage > 0 ? tx('人已经救出来了', 'They are safe') : s.stage < 0 ? tx('烧没了', 'Burnt down') : s.lit ? tx(`还能撑 ${Math.ceil(s.t)} 秒`, `Holds for ${Math.ceil(s.t)} s`) : tx('还没有危险', 'No danger yet')),
    hint: w => first(w, w.spots.filter(s => s.lit).map(s => s.i), 'save'),
  },

  light: {
    tick(w, dt) {
      for (const s of w.spots) {
        if (!s.lit) continue
        if ((s.t -= dt) <= 0) { s.lit = false; continue }
        for (const e of w.field.enemies) if (!e.dead && (e.x - s.x) ** 2 + (e.z - s.z) ** 2 <= 5.5 * 5.5) { w.mark(e, .3, .25); if (e.rival) e.rival.shownT = Math.max(e.rival.shownT, .25) }
      }
    },
    act(w, s, act, p) { s.lit = true; s.t = p.t; if (act.cool) w.rest(s, act.cool); return NONE },
    say: (_, s) => (s.lit ? tx(`还亮 ${Math.ceil(s.t)} 秒`, `Shines for ${Math.ceil(s.t)} s`) : null),
    hint: w => ripeAct(w, 'strike'),
  },

  upkeep: {
    start(w, p) { w.spots.forEach((s, i) => { s.t = p.t * (1 - i * .2); s.lit = true; s.gauge = s.t / p.t }); shine(w) },
    tick(w, dt, p) {
      for (const s of w.spots) {
        if (!s.lit) continue
        s.t -= dt
        s.gauge = Math.max(0, s.t / p.t)
        if (s.t > 0) continue
        s.lit = false
        w.news(tx('一盏长明灯灭了', 'One of the lamps has gone out'), 'bad', s)
      }
      shine(w)
    },
    why: (_, s) => (s.gauge > .85 ? tx('灯油还满着', 'It is still full') : null),
    act(w, s, _, p) { s.t = p.t; s.gauge = 1; s.lit = true; shine(w); return NONE },
    say: (w, s) => tx(`${s.lit ? `还能烧 ${Math.ceil(s.t)} 秒` : '灭了'}，塔的伤害 +${Math.round((w.glow - 1) * 100)}%`, `${s.lit ? `Burns for ${Math.ceil(s.t)} s` : 'It is out'}, towers +${Math.round((w.glow - 1) * 100)}%`),
    hint(w) {
      const low = [...w.spots].sort((a, b) => a.t - b.t)[0]
      return low.gauge < .35 && quiet(w) ? [low.i, 'oil'] : null
    },
  },

  invest: {
    why(w, _, __, p) {
      if (w.value) return tx(`金子在炉里，第 ${w.value} 波取回`, `Your gold is in the melt until wave ${w.value}`)
      return w.field.wave + p.waves > w.field.waveCount ? tx('仗快打完了，来不及', 'The battle is almost over') : null
    },
    act(w, s, act, p) {
      w.clock = w.price(s, s.acts.indexOf(act))
      w.value = w.field.wave + p.waves
      w.step = w.field.stats.leaked
      s.stage = 1
      s.lit = true
      return NONE
    },
    tick(w) {
      if (!w.value || w.field.stats.leaked === w.step) return
      const s = w.spots[0]
      w.field.gold += w.clock
      w.value = s.stage = 0
      s.lit = false
      w.rest(s, 20)
      w.news(tx('漏了敌人，师傅吓得退了股', 'Someone got through. The caster gives your gold back'), 'bad', s)
    },
    wave(w, p) {
      if (!w.value || w.field.wave < w.value) return
      const s = w.spots[0], pay = Math.round(w.clock * p.pay / 5) * 5
      w.field.gold += pay
      w.field.stats.earned += pay - w.clock
      w.value = s.stage = 0
      s.lit = false
      w.act.emit({ t: 'wonder', on: 'gold', amount: pay, x: s.x, z: s.z })
      w.news(tx(`铸金坊还你 ${pay} 金币`, `The caster pays you ${pay} gold`), 'good', s)
    },
    say: w => (w.value ? tx(`炉里有 ${w.clock} 金币，第 ${w.value} 波取回`, `${w.clock} gold in the melt until wave ${w.value}`) : null),
    hint: w => (!w.why(0, 0) && w.price(w.spots[0], 0) < w.field.gold * .4 && !w.field.enemies.some(e => e.def.boss) ? [0, 'put'] : null),
  },

  wander: {
    start(w) { w.value = 9 },
    tick(w, dt, p) {
      const s = w.spots.find(o => o.lit)
      if (!s) { if ((w.value -= dt) > 0) return; flit(w, p.stay); w.news(tx('白鹿停下来了', 'The white deer has come to rest'), 'good', w.spots.find(o => o.lit)!); return }
      if ((w.clock -= dt) > 0 || w.job?.spot === s.i && w.job.begun) return
      s.lit = false
      w.value = p.away
    },
    offers: (_, s) => s.lit,
    why: (_, s) => (s.lit ? null : tx('白鹿已经走了', 'The deer has moved on')),
    act(w, s, act, p) { s.lit = false; w.value = p.away; return deedsOf(act) },
    say: (w, s) => (s.lit ? tx(`白鹿在这儿，还停 ${Math.max(0, Math.ceil(w.clock))} 秒`, `The deer rests here for ${Math.max(0, Math.ceil(w.clock))} s`) : tx('白鹿不在这儿', 'The deer is not here')),
    hint(w) {
      const s = w.spots.find(o => o.lit), u = w.field.hero.unit
      if (!s || !quiet(w) || Math.hypot(s.x - u.x, s.z - u.z) > w.clock * 3) return null
      return [s.i, w.field.lives < w.field.maxLives - 2 ? 'peace' : 'wealth']
    },
  },

  grow: {
    start(w) { w.value = -1 },
    why: (w, _, __, p) => (w.step >= p.most ? tx('年轮长满了', 'It has grown all its rings') : w.value === w.field.wave ? tx('这一波已经浇过了', 'Watered for this wave') : null),
    act(w, s, act, p) {
      w.value = w.field.wave
      s.stage = ++w.step
      s.gauge = w.step / p.most
      if (w.step % p.every) return NONE
      w.news(tx(`古树长到第 ${w.step} 圈，塔的伤害共加 ${Math.round((1.06 ** (w.step / p.every) - 1) * 100)}%`, `Ring ${w.step}: towers now deal ${Math.round((1.06 ** (w.step / p.every) - 1) * 100)}% more`), 'good', s)
      return deedsOf(act)
    },
    say: (w, _, p) => tx(`${w.step}/${p.most} 圈，再浇 ${p.every - w.step % p.every} 次加伤害`, `${w.step} of ${p.most} rings, ${p.every - w.step % p.every} more until the next blessing`),
    hint: w => (!w.why(0, 0) && quiet(w) ? [0, 'water'] : null),
  },

  storm: {
    start(w, p) { w.clock = p.every; w.picks = [1]; w.spots[1].lit = true },
    tick(w, dt, p) {
      if ((w.clock -= dt) > 0) { for (const s of w.spots) s.gauge = s.lit ? 1 - w.clock / p.every : 0; return }
      w.clock = p.every
      const s = w.spots[w.picks[0]]
      w.run(deedsOf(s.acts[0]), w.place(s))
    },
    why: (_, s) => (s.lit ? tx('它已经是最高的了', 'It is the highest already') : null),
    act(w, s) { dark(w); s.lit = true; w.picks = [s.i]; return NONE },
    say: (w, s) => tx(`${Math.ceil(w.clock)} 秒后打雷${s.lit ? '，劈在这里' : ''}`, `Thunder in ${Math.ceil(w.clock)} s${s.lit ? ', right here' : ''}`),
    hint(w) {
      if (w.clock > 9 || w.clock < 2.5) return null
      const best = busiest(w, 5)
      return best && best[1] >= 4 && !best[0].lit ? [best[0].i, 'raise'] : null
    },
  },

  seal: {
    start(w) { w.picks = shuffled(w, w.spots.map(s => s.i)) },
    wave(w, p) {
      const k = p.waves.indexOf(w.field.wave)
      if (k < 0) return
      const s = w.spots[w.picks[k]]
      s.lit = true
      s.t = HATCH_TIME
      w.news(tx('一枚魔卵开始跳动，快去封住它', 'A demon egg begins to beat. Seal it'), 'bad', s)
    },
    tick(w, dt, p) {
      for (const s of w.spots) {
        if (!s.lit) continue
        if (!w.working(s, 'seal')) s.t -= dt
        s.gauge = 1 - s.t / HATCH_TIME
        if (s.t > 0) continue
        s.lit = false
        s.gone = true
        s.stage = -1
        w.news(tx('魔卵破壳，兵俑从你的腹地杀出来了', 'The egg has hatched, right in the middle of your defence'), 'bad', s)
        w.run([{ do: 'wake', kind: p.foe, n: p.n }], w.place(s))
      }
    },
    why: (_, s) => (s.lit ? null : tx('它还睡着，封不住', 'It is asleep and cannot be sealed yet')),
    act(_, s, act) { s.lit = false; s.gone = true; s.stage = 1; return deedsOf(act) },
    say: (_, s) => (s.stage > 0 ? tx('封住了', 'Sealed') : s.stage < 0 ? tx('已经破壳', 'Hatched') : s.lit ? tx(`${Math.ceil(s.t)} 秒后破壳`, `Hatches in ${Math.ceil(s.t)} s`) : tx('还睡着', 'Asleep')),
    hint: w => first(w, w.spots.filter(s => s.lit).map(s => s.i), 'seal'),
  },

  theft: {
    act(w, s, act, p) {
      w.step++
      if (w.step % p.angry) return deedsOf(act)
      w.news(tx('守巢的毒蛛醒了', 'The guardians of the nest are awake'), 'bad', s)
      return [...deedsOf(act), { do: 'wake', kind: p.foe, n: p.n }]
    },
    say: (w, s, p) => (s.cool > 0 ? seconds(s.cool) : tx(`再偷 ${p.angry - w.step % p.angry} 次会惊醒毒蛛`, `${p.angry - w.step % p.angry} more thefts until the spiders wake`)),
    hint: w => (quiet(w) && w.field.enemies.length >= 8 && !w.why(0, 0) ? [0, 'steal'] : null),
  },

  domino: {
    act(w, s, act, p) {
      let k = 0
      for (const o of w.spots) {
        if (o.i <= s.i || o.cool > 0) continue
        k++
        w.rest(o, act.cool!)
        w.later(k * p.gap, () => w.run(deedsOf(act), w.place(o)))
      }
      return deedsOf(act)
    },
    hint(w) { const best = busiest(w, 2.6, s => s.cool <= 0); return best && best[1] >= 4 ? [best[0].i, 'push'] : null },
  },

  beam: {
    start(w) { w.step = 1; w.spots[0].turn = 1; w.spots[0].lit = true },
    tick(w, dt, p) {
      const s = w.spots[0], to = w.place(s, BEAMS[w.step]), dx = to.x - s.x, dz = to.z - s.z, len = Math.hypot(dx, dz) || 1
      for (const e of w.field.enemies) {
        if (e.dead) continue
        const t = Math.max(0, Math.min(1, ((e.x - s.x) * dx + (e.z - s.z) * dz) / (len * len)))
        if ((e.x - s.x - dx * t) ** 2 + (e.z - s.z - dz * t) ** 2 <= 1.5 * 1.5 && !w.act.slips(e)) w.act.crush(e, e.maxHp * p.burn * dt * [1, .12, .08, .05][e.def.boss ?? 0])
      }
    },
    act(w, s) { s.turn = w.step = (w.step + 1) % BEAMS.length; return NONE },
    say: (_, s) => tx(`光束照着第 ${s.turn + 1} 处，共 ${BEAMS.length} 处`, `The beam rests on place ${s.turn + 1} of ${BEAMS.length}`),
    hint(w) {
      const s = w.spots[0]
      const n = BEAMS.map(d => w.crowd(s, { ...s.acts[0], span: [d - 2, d + 2] }))
      const best = n.indexOf(Math.max(...n))
      return n[best] >= 5 && n[w.step] < n[best] * .4 ? [0, 'turn'] : null
    },
  },

  wind: {
    start(w, p) { w.clock = p.turn; w.step = Math.floor(w.rng() * WINDS.length); w.spots[0].turn = w.step },
    tick(w, dt, p) {
      if ((w.clock -= dt) > 0) return
      w.clock = p.turn
      w.step = (w.step + 1 + Math.floor(w.rng() * (WINDS.length - 1))) % WINDS.length
      w.spots[0].turn = w.step
      w.act.emit({ t: 'wonder', on: 'note', spot: 0 })
    },
    act: (w, _, act) => deedsOf(act).map(d => (d.do === 'flood' ? { ...d, from: d.from + WINDS[w.step], to: d.to + WINDS[w.step] } : d)),
    say: (w, s) => tx(`风还往这边吹 ${Math.ceil(w.clock)} 秒${s.cool > 0 ? `，阀门 ${Math.ceil(s.cool)} 秒后可开` : ''}`, `The wind holds for ${Math.ceil(w.clock)} s${s.cool > 0 ? `, the valve is ready in ${Math.ceil(s.cool)} s` : ''}`),
    hint(w) {
      const s = w.spots[0], d = WINDS[w.step]
      return s.cool <= 0 && w.crowd(s, { ...s.acts[0], span: [d - 4.5, d + 4.5] }) >= 5 ? [0, 'open'] : null
    },
  },

  gather: {
    act(w, s, act) {
      if (act.id !== 'fetch') return deedsOf(act)
      s.gone = true
      const body = w.spots[0]
      body.stage++
      if (body.stage < 3) { w.news(tx(`拼回${s.def.name!.zh}，还差 ${3 - body.stage} 件`, `${s.def.name!.en} is in place, ${3 - body.stage} to go`), 'good', s); return NONE }
      body.lit = true
      w.solve(body)
      w.news(tx('龙骨拼好了，眼窝里亮起了火', 'The dragon is whole, and fire lights up in its eyes'), 'good', body)
      return NONE
    },
    say: (w, s) => (s.i ? s.gone ? tx('已经送回骨架', 'Back with the skeleton') : null : w.solved ? null : tx(`拼好 ${s.stage}/3`, `${s.stage} of 3 in place`)),
    hint(w) {
      if (w.solved) return ripeAct(w, 'breathe')
      return quiet(w) ? first(w, w.spots.filter(s => s.i && !s.gone).map(s => s.i), 'fetch') : null
    },
  },

  friend: {
    act(w, s, act) {
      if (act.id !== 'meet') return deedsOf(act)
      s.lit = true
      w.solve(s)
      w.news(tx('见过面了，往后随时能谈，英雄不必再来', 'You have met. From now on a word is enough'), 'good', s)
      return NONE
    },
    say: w => (w.solved ? null : tx('还没有见过面', 'You have not met yet')),
    hint(w) {
      if (!w.solved) return quiet(w) ? [0, 'meet'] : null
      const s = w.spots[0], may = (id: string) => { const a = s.acts.findIndex(x => x.id === id); return a >= 0 && !w.why(0, a) && w.price(s, a) < w.field.gold * .4 }
      if (w.field.lives < w.field.maxLives - 1 && may('buy')) return [0, 'buy']
      if (w.field.enemies.length >= 16) for (const id of ['tribute', 'dance']) if (may(id)) return [0, id]
      return null
    },
  },

  rampart: {
    tick(w, _, p) {
      if (w.step && !w.field.barriers.some(b => b.wonder === 'rampart')) {
        w.step = w.spots[0].stage = 0
        w.news(tx('城门被拆了，可以重新筑起', 'The gate is down. You can build it again'), 'bad')
      }
      if (w.step > p.walls.length) w.step = p.walls.length
    },
    why: (w, _, __, p) => (w.step >= p.walls.length ? tx('已经筑到顶了', 'It is as high as it gets') : null),
    act(w, s, _, p) {
      const old = w.field.barriers.find(b => b.wonder === 'rampart')
      if (old) w.act.unblock(old)
      w.act.block('rampart', p.walls[w.step], w.place(s), Infinity)
      s.stage = ++w.step
      w.rest(s, 8)
      return NONE
    },
    say: (w, _, p) => tx(`筑好 ${w.step}/${p.walls.length} 层`, `${w.step} of ${p.walls.length} layers`),
    hint: (w, p) => (w.step < p.walls.length && !w.why(0, 0) && w.price(w.spots[0], 0) < w.field.gold * .4 && quiet(w) ? [0, 'build'] : null),
  },

  pair: {
    tick(w, dt) { for (const s of w.spots) if (s.t > 0) s.t -= dt },
    act(w, s, act, p) {
      s.t = p.within
      const other = w.spots.find(o => o !== s && o.t > 0), d = deedsOf(act)[0]
      if (!other || d.do !== 'sweep' || other.path !== s.path) return deedsOf(act)
      const from = Math.min(0, other.along - s.along), to = Math.max(0, other.along - s.along)
      w.news(tx('两头都断了，中间整段塌了下去', 'Both ends gone: everything between them falls'), 'good', s)
      return [...deedsOf(act), { ...d, from, to, hit: .4, push: 8 }]
    },
    say: (w, s) => {
      const other = w.spots.find(o => o !== s && o.t > 0)
      return other && s.cool <= 0 ? tx(`另一头刚断，${Math.ceil(other.t)} 秒内拉这头`, `The other end is down: pull within ${Math.ceil(other.t)} s`) : s.cool > 0 ? seconds(s.cool) : null
    },
    hint(w) {
      const open = w.spots.find(o => o.cool <= 0 && w.spots.some(q => q !== o && q.t > 0))
      return open ? [open.i, 'pull'] : ripeAct(w, 'pull')
    },
  },
}

function compose(w: WonderWorks, notes: number) {
  w.picks = []
  while (w.picks.length < notes) { const i = Math.floor(w.rng() * w.spots.length); if (i !== w.picks.at(-1)) w.picks.push(i) }
  w.value = -9
  w.step = 0
  w.known.delete('heard')
  dark(w)
}
function sing(w: WonderWorks, s: Spot) {
  s.lit = true
  s.t = SONG_BEAT * .7
  w.act.emit({ t: 'wonder', on: 'note', spot: s.i })
}
function dealLamps(w: WonderWorks) {
  // Starts that take two or three touches.
  const start = pick(w, [[0, 1, 0], [1, 1, 0], [0, 1, 1], [1, 0, 1]])
  w.spots.forEach((s, i) => { s.lit = !!start[i] })
}
/** Whoever does not stay anywhere for long flies or walks on to another spot. */
function flit(w: WonderWorks, stay: number) {
  const now = w.spots.find(s => s.lit)
  dark(w)
  const next = pick(w, w.spots.filter(s => s !== now))
  next.lit = true
  w.clock = stay
  w.act.emit({ t: 'wonder', on: 'note', spot: next.i })
}
function shine(w: WonderWorks) {
  const lit = w.spots.filter(s => s.lit).length
  w.glow = 1 + lit * .05 + (lit === w.spots.length ? .1 : 0)
}
export const isMark = (v: string): v is Mark => Object.hasOwn(MARKS, v)
