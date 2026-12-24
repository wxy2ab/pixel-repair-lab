// node --import tsx scripts/bench-dragon-claw.mjs march [seed] [side] [strategy] [count]
// node --import tsx scripts/bench-dragon-claw.mjs story [from] [to] [seeds]
// node --import tsx scripts/bench-dragon-claw.mjs compare [seeds]
// node --import tsx scripts/bench-dragon-claw.mjs tactics 21 25 46 47 51
// node --import tsx scripts/bench-dragon-claw.mjs counter 46 51
// node --import tsx scripts/bench-dragon-claw.mjs foundry 46
// node --import tsx scripts/bench-dragon-claw.mjs forge 46
// node --import tsx scripts/bench-dragon-claw.mjs economy 46
// All player actions use the regular command surface. No gifts, direct production or health edits.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isMainThread, parentPort, workerData, Worker } from 'node:worker_threads'
import { Commander, playOut } from '../src/web/minigames/dragon-claw/commander.ts'
import { Battle, BURNING, DECISIVE } from '../src/web/minigames/dragon-claw/engine.ts'
import { advance, expeditionLevel, startExpedition } from '../src/web/minigames/dragon-claw/expedition.ts'
import { generalFor } from '../src/web/minigames/dragon-claw/generals.ts'
import { LESSON_STEPS, prepareLesson } from '../src/web/minigames/dragon-claw/lessons.ts'
import { campaignLevel, campaignInfo, objectiveState } from '../src/web/minigames/dragon-claw/campaign.ts'
import { freeBattle } from '../src/web/minigames/dragon-claw/levels.ts'
import { UNITS } from '../src/web/minigames/dragon-claw/content.ts'
import { pathsOf } from '../src/web/minigames/dragon-claw/paths.ts'

const [mode, ...args] = process.argv.slice(2).filter(arg => !['--muster','--flank','--bastion','--crossing','--harvest'].includes(arg))
const cli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
const harvest = process.argv.includes('--harvest')
const crossing = harvest || process.argv.includes('--crossing')
const bastion = crossing || process.argv.includes('--bastion')
const flank = bastion || process.argv.includes('--flank')
const muster = flank || process.argv.includes('--muster')
const dir = resolve('games/dragon-claw/balance', harvest ? 'harvest' : crossing ? 'crossing' : bastion ? 'bastion' : flank ? 'flank' : muster ? 'muster' : 'siege')
if (cli) mkdirSync(dir, { recursive: true })
const rounded = n => Math.round(n * 100) / 100

// Fast raid. Send the vanguard as one column. Bomb works smash a defensive screen and
// make way for heavy cavalry. If checked at the gate switch over to economic development.
class Raid {
  next = 0
  turn = 0
  constructor(b, side, aide, tactic) { this.b = b; this.side = side; this.aide = aide; this.tactic = tactic }
  update() {
    const { b, side } = this
    if (b.time >= 85) return this.aide.update()
    if (b.time < this.next) return
    this.next = b.time + 1
    const own = b.sides[side]
    const aids = side ? ['treasury', 'sabotage', 'tuskers', 'giants'] : ['airdrop', 'blockade', 'wolfpack', 'statues']
    const mixed = this.tactic === 'mixed'
    const delayed = mixed || this.tactic === 'reserve'
    const shock = side ? ['bombers', 'bombers', 'bombers', 'bombers', 'wardens', 'gunners'] : ['wolves', 'wolves', 'talons', 'galers']
    const screen = side ? ['wardens', 'gunners', 'bombers', 'gunners', 'bombers'] : ['talons', 'wolves', 'galers', 'wolves', 'wyverns']
    const flank = this.tactic === 'flank'
    const wings = this.tactic === 'wings'
    const patrol = this.tactic === 'patrol'
    const airGuard = wings ? ['bombers', 'bombers', 'bombers', 'bombers', 'gunners', 'gunners'] : ['bombers', 'bombers', 'gunners', 'drakes', 'gunners']
    const plan = (wings || patrol ? airGuard : mixed ? screen : shock).filter(id => !own.builds || own.builds.includes(id))
    const slots = b.slots[side]
    if (!this.turn) {
      b.summon(side, aids[0])
      if (!delayed) b.summon(side, aids[1])
      b.summon(side, this.tactic === 'starve' || patrol ? 'raid' : aids[2])
      b.summon(side, this.tactic === 'deny' ? 'raid' : aids[3])
    }
    if (delayed && this.turn === 16) b.summon(side, aids[1])
    this.turn++
    for (let i = 0; i < plan.length; i++) {
      const j = [2, 0, 1, 3, 4, 5][i]
      const s = slots[j]
      if (!s) continue
      if (!s.struct && b.build(side, j, plan[i]) === 'gold') return
      if (s.struct) s.struct.lane = mixed || flank ? 0 : Math.floor(b.field.lanes.length / 2)
    }
    if (own.core.level < 2 && b.upgrade(own.core) === 'gold') return
    for (const s of slots) if (s.struct && s.struct.level < 3) {
      if (b.upgrade(s.struct) === 'gold') return
    }
  }
}

class Student {
  step = 0
  constructor(b, spec, aide) {
    this.b = b; this.side = spec.side; this.aide = aide
    this.steps = LESSON_STEPS[spec.n]
  }
  update() {
    const { b, side, steps } = this, own = b.sides[side]
    while (this.step < steps.length - 1) {
      const now = steps[this.step]
      if (now.read || now.done?.(b, side)) { this.step++; continue }
      const [verb, id] = (now.mark ?? '').split(':')
      const at = now.at === 'core' ? own.core : b.structs.find(s => s.side === side && s.def?.id === now.at)
      const free = b.slots[side].find(s => !s.struct)
      if (verb === 'card' && free) b.build(side, free.index, id)
      else if (verb === 'upgrade' && at) b.upgrade(at)
      else if (verb === 'hand' && at) b.repair(at)
      else if (verb === 'research' && at) b.research(at, id)
      else if (verb === 'demolish' && at) b.demolish(at)
      else if (verb === 'auto') own.auto = !own.auto
      else if (verb === 'aid') b.summon(side, id)
      else if (verb === 'skills') {
        const spot = b.densest(side, 0, 84)
        if (spot) b.cast(side, own.skills[0].id, spot[0], spot[1])
      }
      if (now.done?.(b, side)) continue
      if (now.hold) throw new Error('Stuck at tutorial instruction ' + this.step)
      return
    }
    this.aide.update()
  }
}

// The city has to face two upgraded claw barracks on stage 46. Try different investments
// in the first 100 seconds, then let the regular steward look after the resulting position.
const formations = {
  powder: ['bombers', 'bombers', 'bombers', 'bombers', 'furnace', 'powder', 'core', 'blade1', 'bombers', 'drakes'],
  tusks: ['core', 'boars', 'boars', 'boars', 'bombers', 'bombers', 'core', 'drakes'],
  swarm: ['bombers', 'bombers', 'bombers', 'bombers', 'bombers', 'bombers', 'furnace', 'powder', 'blade1', 'core'],
  wingspan: ['core', 'gunners', 'bats', 'bats', 'bats', 'bats', 'bats', 'drakes', 'gunners'],
  fire: ['bombers', 'bombers', 'bombers', 'drakes', 'drakes', 'core', 'bones', 'bones'],
}
const forges = {
  engineers: ['bombers', 'bombers', 'bombers', 'bombers', 'bureau', 'cast1', 'core', 'bombers', 'cast2', 'bombers'],
  drum: ['bombers', 'bombers', 'bombers', 'bombers', 'core', 'pyre', 'drumroll', 'bombers', 'rage'],
  walls: ['flames', 'flames', 'bombers', 'bombers', 'bombers', 'core', 'bureau', 'cast1', 'bombers'],
  guards: ['wardens', 'wardens', 'gunners', 'wardens', 'gunners', 'furnace', 'blade1', 'shield1', 'core', 'drums'],
  giants: ['bombers', 'bombers', 'bombers', 'core', 'bureau', 'core', 'magmas', 'cast1', 'bombers'],
}
const investments = {
  command: ['bombers', 'bombers', 'bombers', 'bombers', 'core', 'core', 'core', 'core', 'core'],
  horde: ['core', 'boars', 'boars', 'boars', 'core', 'core', 'core', 'core'],
  bastions: ['bombers', 'bombers', 'bombers', 'furnace', 'powder', 'core', 'core', 'core', 'core', 'core'],
  drought: ['core', 'boars', 'boars', 'boars', 'bombers', 'bombers', 'core', 'core', 'core', 'core'],
  watch: ['bombers', 'bombers', 'flames', 'flames', 'core', 'core', 'core', 'core', 'core'],
}
class Foundry {
  next = 0
  step = 0
  constructor(b, aide, style) {
    this.b = b; this.aide = aide
    this.plan = formations[style] ?? forges[style] ?? investments[style]
    this.end = style in investments ? 290 : 100
  }
  update() {
    const { b, plan } = this
    if (this.step >= plan.length || b.time >= this.end) return this.aide.update()
    if (b.time < this.next) return
    const slots = b.slots[1]
    if (!this.next) for (const aid of ['treasury', 'sabotage', 'raid', 'giants']) b.summon(1, aid)
    this.next = b.time + 2
    while (this.step < plan.length) {
      const order = plan[this.step]
      const site = slots.find(s => !s.struct)
      if (order === 'core') {
        if (b.upgrade(b.sides[1].core)) return
      } else if (['powder', 'blade1', 'shield1', 'cast1', 'cast2', 'drumroll', 'rage'].includes(order)) {
        const forge = slots.find(s => s.struct?.def?.research?.includes(order))?.struct
        if (forge && b.research(forge, order)) return
      } else if (site && b.build(1, site.index, order)) return
      this.step++
    }
  }
}

// For the control groups use at most one purchase every four seconds, including failed attempts.
class Specialist {
  next = 0
  constructor(b, side, strategy) {
    this.b = b; this.side = side
    this.sites = {
      dragons: side ? ['drakes', 'bones', 'drakes', 'bones'] : ['wyverns', 'blacks', 'frosts', 'blacks'],
      defence: side ? ['flames', 'bureau', 'flames', 'drakes'] : ['wyverns', 'guild', 'frosts', 'wyverns'],
      slow: side ? ['wardens', 'gunners', 'bombers', 'drakes', 'boars'] : ['talons', 'galers', 'wolves', 'wyverns', 'rams'],
    }[strategy]
    this.strategy = strategy
    if (strategy === 'defence') b.sides[side].relief = false
  }
  update() {
    const { b, side, sites } = this
    if (b.time < this.next) return
    this.next = b.time + 4
    const slots = b.slots[side], core = b.sides[side].core
    const open = slots.find(s => !s.struct)
    const occupied = slots.filter(s => s.struct).length
    if (this.strategy === 'defence' && occupied >= 3 && core.level <= 4) { b.upgrade(core); return }
    if (open) {
      const id = sites[open.index % sites.length]
      if (b.unlocked(side, id) === 'core') b.upgrade(core)
      else b.build(side, open.index, id)
      return
    }
    const low = slots.map(s => s.struct).filter(s => b.upgradePrice(s) !== null).sort((a, b) => a.level - b.level)[0]
    if (!low || b.upgrade(low, pathsOf(low.def.id)[0]?.id) === 'core') b.upgrade(core)
  }
}

export function controls(strategy, b, spec, aide) {
  if (spec.band === 'lesson') return new Student(b, spec, aide)
  if ((strategy in formations || strategy in forges || strategy in investments) && spec.side) return new Foundry(b, aide, strategy)
  if (['slow', 'defence', 'dragons'].includes(strategy)) return new Specialist(b, spec.side, strategy)
  if (['raid', 'scout', 'mixed', 'reserve', 'flank', 'starve', 'wings', 'deny', 'patrol'].includes(strategy)) return new Raid(b, spec.side, aide, strategy)
  if (strategy === 'handoff') {
    const human = new Specialist(b, spec.side, 'slow')
    return { update() {
      if (b.time < 35 || b.time >= 90 && b.time < 135) human.update()
      else aide.update()
    } }
  }
  if (strategy === 'pilot') return aide
  throw Error('Unknown strategy ' + strategy)
}

export function simulate(spec, strategy, goal, createPlayer = controls, trace = false) {
  const { side, seed } = spec, foe = 1 - side
  const b = new Battle(spec.config, seed)
  prepareLesson(spec.n, b)
  const general = new Commander(b, foe, { seed, wit: spec.wit, doctrine: spec.doctrine,
    general: spec.band === 'lesson' ? undefined : generalFor(spec).id, grand: spec.grand })
  const aide = new Commander(b, side, { seed: seed + 17, wit: 1, steward: true })
  const player = createPlayer(strategy, b, spec, aide)
  const orders = []
  let manual
  if (trace) {
    const assist = aide.update.bind(aide)
    aide.update = () => {
      manual ??= orders.length
      assist()
    }
    // Observe successful player purchases through the same methods the UI uses.
    for (const action of ['build', 'upgrade', 'summon', 'research', 'cast', 'resort', 'study', 'demolish', 'besiege']) {
      const issue = b[action].bind(b)
      b[action] = (...args) => {
        const [target, ...values] = args
        const owner = typeof target === 'number' ? target : target.side
        const result = issue(...args)
        if (result === null && owner === side) {
          const slot = typeof target === 'number' ? [] : [target.slot]
          orders.push([b.ticks, action, ...slot, ...values])
        }
        return result
      }
    }
  }
  const repairs = [0, 0], spent = [0, 0], advance = [0, 0], army = [{}, {}]
  const opening = [[], []], known = new Set(), seen = b.gen.slice()
  const repair = b.repair.bind(b)
  b.repair = s => {
    const price = b.repairPrice(s), result = repair(s)
    if (!result) repairs[s.side] += price
    return result
  }
  const reader = { update() {
    for (let s = 0; s < 2; s++) repairs[s] += b.sides[s].stats.spent - spent[s]
    for (let i = 0; i < b.top; i++) if (b.gen[i] !== seen[i]) {
      seen[i] = b.gen[i]
      const id = UNITS[b.type[i]].id, group = army[b.side[i]]
      group[id] = (group[id] ?? 0) + 1
    }
    advance[0] = Math.max(advance[0], b.front - 7)
    advance[1] = Math.max(advance[1], 77 - b.front)
  } }
  const ledger = { update() {
    for (const own of b.sides) spent[own.side] = own.stats.spent
    if (b.time < 45) for (const s of b.structs) if (s.def && !known.has(s.id)) {
      known.add(s.id)
      opening[s.side].push([rounded(b.time), s.def.id])
    }
  } }
  let failed
  const check = goal && (() => {
    const objective = goal(spec, b)
    if (objective.failed && !failed) failed = { at: rounded(b.time), reason: objective.reason.zh }
    return !!failed
  })
  const r = playOut(b, [reader, general, player, ledger], 1000, check)
  reader.update()
  if (!failed && r.winner === null) throw Error('Battle did not end')
  const core = b.sides[1 - r.winner].core
  const reason = failed ? 'objective' : r.time > BURNING && core.hurtAt < r.time ? 'burn' : 'assault'
  return { n: spec.n, stage: spec.index, side, seed, map: spec.config.map, twist: spec.config.twist, strategy, commander: general.general?.id,
    ...(trace && muster && { mobilizedUntil: b.mobilizedUntil }),
    ...(trace && { band: spec.band, orders, lanes:player.lanes, handoff:player.handoff, manual: manual ?? orders.length,
      pilotShifts: aide.reports.map(d => [rounded(d.time), d.phase, d.lane]),
      points: spec.config.sides.map(s=>s.points), endTick: b.ticks }),
    wit: rounded(spec.wit), won: !failed && r.winner === side, reason, failed, time: rounded(r.time), peak: r.peak,
    decisive: r.time > DECISIVE, burning: r.time > BURNING, shifts: general.reports.map(d => [rounded(d.time), d.phase, d.lane]),
    sides: b.sides.map((s, i) => ({ ...s.stats, earned: rounded(s.stats.earned), spent: rounded(s.stats.spent),
      repairs: rounded(repairs[i]), repairShare: rounded(repairs[i] / Math.max(1, s.stats.spent)), opening: opening[i],
      start: spec.config.sides[i].gold, eco: s.eco, gold: rounded(s.gold), army: army[i], advance: rounded(advance[i]),
      core: rounded(r.core[i]), coreLevel: s.core.level, research: [...s.done] })) }
}

function log(file, row) {
  appendFileSync(file, JSON.stringify(row) + '\n')
  console.log(row.n || row.stage, row.commander, row.won ? 'win' : 'loss', row.time, row.reason, row.failed?.reason ?? '')
}

if (cli && !isMainThread) {
  for (const job of workerData) {
    if (job.mode === 'compare') {
      const spec = freeBattle({ map: job.map, side: job.side, band: job.band, mirror: false, twist: 'none' }, job.seed)
      parentPort.postMessage({ ...simulate({ ...spec, general: job.general }, job.strategy), band: job.band })
      continue
    }
    const spec = campaignLevel(job.n)
    spec.seed += job.offset * 37
    const row = simulate({ ...spec, grand: campaignInfo(job.n).finale }, job.strategy, job.n >= 56 ? objectiveState : null)
    parentPort.postMessage(row)
  }
} else if (cli && ['story', 'compare', 'tactics', 'counter', 'foundry', 'forge', 'economy'].includes(mode)) {
  const [from = '1', to = '75', seeds = '1', strategy = 'pilot'] = args
  const out = resolve(dir, mode !== 'story' ? mode + '.jsonl' : 'story-' + from + '-' + to + '-' + strategy + '.jsonl')
  const jobs = []
  if (['tactics', 'counter', 'foundry', 'forge', 'economy'].includes(mode)) {
    const strategies = mode === 'tactics' ? ['reserve', 'mixed', 'slow', 'handoff']
      : mode === 'economy' ? Object.keys(investments) : mode === 'foundry' ? Object.keys(formations)
      : mode === 'forge' ? Object.keys(forges) : ['starve', 'flank', 'wings', 'deny', 'patrol']
    for (const n of args.map(Number)) for (const style of strategies) {
      jobs.push({ n, offset: 0, strategy: style })
    }
  } else if (mode === 'compare') {
    for (let index = 0; index < Number(args[0] ?? 3); index++) for (const side of [0, 1]) {
      const general = (side ? 'blue-' : 'red-') + ['rush', 'fort', 'sky', 'feint', 'trade'][index % 5]
      const map = ['bridges', 'fork', 'pass', 'double', 'meadow'][index % 5]
      for (const k of ['pilot', 'slow', 'handoff', 'defence', 'dragons', 'raid']) {
        jobs.push({ mode, map, side, general, seed: 8001 + index * 41, band: 'medium', strategy: k })
        if (k === 'raid') jobs.push({ mode, map, side, general, seed: 8001 + index * 41, band: 'expert', strategy: k })
      }
    }
  } else for (let offset = 0; offset < Number(seeds); offset++) for (let n = Number(from); n <= Number(to); n++) {
    jobs.push({ n, offset, strategy: n <= 5 ? 'guided' : strategy })
  }
  const workers = Math.min(jobs.length, 5)
  writeFileSync(out, '')
  const rows = []
  await Promise.all(Array.from({ length: workers }, (_, i) => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { execArgv: ['--import', 'tsx'], workerData: jobs.filter((_, j) => j % workers === i) })
    worker.on('message', row => { rows.push(row); log(out, row) })
    worker.on('error', fail)
    worker.on('exit', code => code ? fail(new Error('Worker exit ' + code)) : done())
  })))
  rows.sort((a, b) => a.n - b.n || a.seed - b.seed || a.side - b.side ||
    a.strategy.localeCompare(b.strategy) || a.band?.localeCompare(b.band))
  writeFileSync(out, rows.map(row => JSON.stringify(row)).join('\n') + '\n')
} else if (cli && mode === 'march') {
  const [seed = '2026', side = '1', strategy = 'raid', count = '100'] = args
  if (!['0','1'].includes(side)) throw Error('Expected side 0 or 1')
  const Column = (strategy === 'column' || ['combined','battery','escort','flank','line','settle','adaptive','vanguard'].includes(strategy) && side === '0') && (side === '1'
    ? (await import('./dragon-claw-red.mjs')).RedColumn : (await import('./dragon-claw-blue.mjs')).BlueColumn)
  const player = Column ? (_, b, spec, aide) => new Column(b, spec.side, aide, strategy, spec.general) : controls
  const out = resolve(dir, 'march-' + seed + '-' + side + '-' + strategy + '.jsonl')
  writeFileSync(out, '')
  let run = startExpedition({ seed: Number(seed), side: Number(side), band: 'medium', terrain: 'random', lanes: 2 })
  while (run.round <= Number(count)) {
    const row = simulate(expeditionLevel(run), strategy, null, player, true)
    const route = strategy === 'scout' ? 2 : 0
    log(out, { ...row, supply: run.supply, route, runSeed: run.seed })
    if (!row.won) break
    run = advance(run, route)
  }
}
