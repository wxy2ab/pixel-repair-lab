// The players that take the battles of Horde Rush by themselves, and the crew of workers they play in. Every script that tunes
// or checks the levels takes them from here, so that the same name means the same player.
//
//   plain       the player in bot.ts: towers and camps in turn, every soldier charges, no commands, no tactics
//   tactician   the stand-in with all its tactics, who needs a few seconds after each command as people do and leaves the horn alone. The levels are made for this one
//   bugler      the tactician who also blows the horn for the next wave when all is calm
//   tentless    the tactician who never pitches the command tent
//   unschooled  the tactician, but without a lab: no studies, and so nobody who flanks or lies in ambush unless the level says so
//   stand-in    the tactician without the rest, as it plays in the game. "build" and "hero" are its two halves, the second beside a plain player who builds
//   careless    looks at the battle every five seconds, leaves the walls alone and studies nothing
//   camps       one idea only: camps, camps and more camps, all of them charging
//   towers      one idea only as well: nothing but towers
import { fork } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { battleFor } from '../games/horde-rush/trials.ts'
import { Autopilot } from '../src/web/minigames/horde-rush/autopilot.ts'
import { Bot } from '../src/web/minigames/horde-rush/bot.ts'
import { Battle, DT } from '../src/web/minigames/horde-rush/engine.ts'
import { endlessDef, levelDef, waveAt } from '../src/web/minigames/horde-rush/levels.ts'
import { isCamp, isLab, isTower, planOf, SKILL_RANKS, skillCost, topLevel } from '../src/web/minigames/horde-rush/tech.ts'
import { UNITS } from '../src/web/minigames/horde-rush/units.ts'

/** Puts all its gold into one kind of building, as many of them as the plain player would have in all, and then into the cheapest upgrade there is. */
class Stubborn extends Bot {
  constructor(b, options) { super(b, { ...options, walls: false }); this.fancy = options.taste ?? 0 }
  get late() { return this.b.wave / this.b.level.waves.length }
  get due() { return 3 + Math.floor((this.b.wave + 1) * [1.6, 1.1, .85, .75, .7][this.b.level.tier]) }
  /** The next kind on the list that is open and finds room, and another taste starts further down. False while it saves for one, nothing when there is none. */
  next(list, from, place) {
    for (let k = 0; k < list.length; k++) {
      const kind = list[(from + k + this.fancy * 2) % list.length]
      if (!this.b.has(kind)) continue
      if (this.purse < planOf(kind).cost) return false
      if (place(kind)) return true
    }
  }
  improve() {
    const { b } = this
    let best = null, price = Infinity
    for (const x of b.buildings) {
      if (x.raise > 0) continue
      const up = b.upgradePrice(x)
      if (x.level < topLevel(x.kind) && up < price && (!isLab(x.kind) || x.level < 1 + Math.floor(this.late * 4))) { price = up; best = () => b.upgrade(x.id, 1 + (x.id + this.fancy) % 2) }
      x.skills.forEach((rank, i) => { const cost = skillCost(x.kind, rank + 1) * 1.05; if (rank < SKILL_RANKS && cost < price) { price = cost; best = () => b.train(x.id, i) } })
    }
    return !!best && this.purse >= price && best()
  }
}
class Camps extends Stubborn {
  buy() {
    const { b } = this, flies = x => !!UNITS[x.camp.unit].air, camps = this.count(x => isCamp(x.kind) && !flies(x)), wings = this.count(x => isCamp(x.kind) && flies(x))
    const sky = b.crowd.count[2] > 0 || [0, 1].some(k => waveAt(b.level, b.wave + k).some(g => UNITS[g.kind].air))
    const flock = sky && wings < 1 + Math.floor(this.late * b.level.tier * .8) && ['griffins', 'eagles', 'balloons'].find(k => b.has(k) && this.purse >= planOf(k).cost)
    if (flock) return !!this.placeYard(flock)
    // More of them than the fortress can feed would only slow each other down, and even this player reads that.
    const bought = camps < Math.min(b.fed, this.due) ? this.next(['barracks', 'warriors', 'barracks', 'warriors', 'knights', 'barracks', 'warriors', 'spellblades', 'mechs', 'arcknights', 'barracks'], camps, k => this.placeYard(k)) : undefined
    return bought ?? this.improve()
  }
}
class Towers extends Stubborn {
  buy() {
    const { b } = this, towers = this.count(x => isTower(x.kind)), lab = ['workshop', 'university'].find((k, i) => towers >= 4 + i && b.has(k) && !this.count(x => x.kind === k))
    if (lab) return this.purse >= planOf(lab).cost && !!this.placeYard(lab)
    return (towers < Math.min(26, this.due) ? this.next(['arrow', 'cannon', 'magic', 'arrow', 'flame', 'bomb', 'holy'], towers, k => this.placeTower(k)) : undefined) ?? this.improve()
  }
}

/** Some players need two pairs of hands. */
export function hands(b, who, taste) {
  const lead = (mode, slack = 0, labs = true, horn = !slack) => { const p = new Autopilot(b, { taste, labs }); p.lead(mode); p.slack = slack; p.horn = horn; return p }
  switch (who) {
    case 'plain': return [new Bot(b, { taste })]
    case 'tactician': return [lead('all', 7)]
    case 'bugler': return [lead('all', 7, true, true)]
    case 'tentless': { const p = lead('all', 7); p.tents = false; return [p] }
    case 'unschooled': return [lead('all', 7, false)]
    case 'stand-in': return [lead('all')]
    case 'build': return [lead('build')]
    case 'hero': return [lead('hero'), new Bot(b, { taste, walls: false })]
    case 'careless': return [new Bot(b, { taste, skill: .1, walls: false, labs: false })]
    case 'camps': return [new Camps(b, { taste })]
    case 'towers': return [new Towers(b, { taste })]
  }
  throw new Error(`Nobody here is called ${who}`)
}

/** "22" is a level of the campaign, "s22" a mission of the story, "s51" to "s60" its trials, and "f3" a field of the free mode. "22h" and "s22x" are played on the hard and the extreme difficulty. `times` and `room` ask for another horde than the one in the files. */
export function battle(id, times, room) {
  const [, kind, digits, mark] = /^([sf]?)(\d+)([hx]?)$/.exec(id), n = Number(digits), grade = ' hx'.indexOf(mark || ' ')
  return kind === 's' ? battleFor(n, grade, times, room) : kind === 'f' ? endlessDef(n) : levelDef(n, grade, times, room)
}
/** The numbers behind a list such as "11-50 s7 s31-34 1-50h". */
export const spread = asked => [...new Set(asked.flatMap(a => { const [, kind, from, to = from, mark] = /^([sf]?)(\d+)(?:-[sf]?(\d+))?([hx]?)$/.exec(a) ?? []; if (!from) throw new Error(`What is ${a}? Levels are written like 11-50, s7, f3 or 1-50h.`); return Array.from({ length: to - from + 1 }, (_, i) => `${kind}${+from + i}${mark}`) }))]

/**
 * Plays one battle to its end and tells how it went. With `lasting` the core cannot fall, and `loss` says how many times over
 * it would have: won or lost turns on a few per cent, but this grows evenly with the size of the horde, before and beyond the fall.
 * Nobody needs to know how it goes on once `enough` of them are gone.
 */
export function play({ id, who, taste = 0, times, room, lasting, enough = Infinity, cap = 4000 }) {
  const b = new Battle(battle(id, times, room)), all = hands(b, who, taste)
  b.start()
  const { max } = b.core
  let loss = 0, near = 0, steps = 0
  while (b.phase === 'playing' && b.clock < cap && loss < enough) {
    if (lasting) b.core.hp = b.core.max = 1e9
    for (const p of all) p.step(DT)
    b.step()
    b.fx.length = 0
    if (lasting) loss += Math.max(0, 1e9 - b.core.hp) / max / (1 + .2 * (b.studies['core-hp'] ?? 0))
    if (b.wave > 2) { steps++; if (b.closest < 26) near++ }
  }
  const { tally: t } = b, won = b.phase === 'won'
  return { won, core: won ? b.core.hp / b.core.max : 0, loss, stars: b.stars, phase: b.phase, seconds: b.clock, wave: b.wave, cleared: b.cleared, near: near / Math.max(1, steps), most: t.most, slain: t.slain, chiefs: t.major, share: t.byTroops / Math.max(1, t.slain) }
}

/** Players at work, as many at a time as the machine has room for, or as JOBS says. */
export function crew() {
  const waiting = [], jobs = new Map()
  let seq = 0
  const hired = Array.from({ length: Number(process.env.JOBS) || Math.max(1, availableParallelism() - 2) }, () => {
    // The plain way of talking to a child turns Infinity into null.
    const child = fork(new URL(import.meta.url), [], { execArgv: process.execArgv, serialization: 'advanced', env: { ...process.env, HORDE_RUSH_PLAYER: '1' } })
    child.next = () => { const j = waiting.shift(); child.busy = !!j; if (j) { jobs.set(j.job, j); child.send({ job: j.job, ask: j.ask }) } }
    child.on('message', ({ job, result }) => { jobs.get(job).done(result); jobs.delete(job); child.next() })
    child.on('exit', code => { if (code) { console.error('A player has left the game', code); process.exit(1) } })
    return child
  })
  return {
    play: ask => new Promise(done => { waiting.push({ job: ++seq, done, ask }); hired.find(c => !c.busy)?.next() }),
    dismiss: () => { for (const c of hired) c.disconnect() },
  }
}
if (process.env.HORDE_RUSH_PLAYER && process.send) process.on('message', ({ job, ask }) => process.send({ job, result: play(ask) }))
