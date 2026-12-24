// Battle openings ported from the project's campaign verifier. Only the new engine is used.
import assert from 'node:assert/strict'
import { LESSON_STEPS } from '../src/web/minigames/flying-dragon-legion/lessons.ts'
import { pathsOf } from '../src/web/minigames/flying-dragon-legion/paths.ts'
import { aidById } from '../src/web/minigames/flying-dragon-legion/content.ts'
import { STEP } from '../src/web/minigames/flying-dragon-legion/engine.ts'
import { W } from '../src/web/minigames/flying-dragon-legion/maps.ts'
export const preferred = ["guided","guided","guided","guided","guided","raid","raid","raid","raid","raid","raid","raid","raid","raid","raid","raid","raid","raid","mixed","raid","flank","raid","raid","raid","reserve","raid","raid","raid","pilot","raid","raid","raid","raid","raid","raid","raid","raid","raid","raid","raid","mixed","raid","raid","mixed","raid","bastions","handoff","raid","pilot","pilot","watch","mixed","mixed","pilot","raid","pilot","pilot","dispatch","pilot","handoff","pilot","pilot","pilot","mixed","pilot","pilot","pilot","pilot","dispatch","dispatch","dispatch","mixed","pilot","pilot","dispatch"]
export const openings = {
  58: ['wyverns'],
  60: 'handoff',
  64: 'mixed',
  69: ['blockade'],
  70: ['talons', 'galers', 'core', 'airdrop', 'core', 'core'],
  71: ['gunners', 'gunners', 'wardens'],
  75: ['wardens', 'gunners', 'core', 'treasury', 'boars', 'core', 'core'],
}

// A manual opening orders one purchase every two seconds and waits for funds.
export function opening(plan, orders) {
  return (_, b, { side }, aide) => {
    let next = 0
    return { update() {
      if (orders.length === plan.length) return aide.update()
      if (b.ticks < next) return
      const command = plan[orders.length]
      const refused = command === 'core' ? b.upgrade(b.sides[side].core)
        : aidById.has(command) ? b.summon(side, command)
        : b.build(side, b.slots[side].find(s => !s.struct).index, command)
      if (refused) {
        assert.equal(refused, 'gold', command)
        next = b.ticks + Math.round(1 / STEP)
        return
      }
      orders.push({ command, tick: b.ticks })
      next = b.ticks + Math.round(2 / STEP)
      if (orders.length === plan.length) aide.update()
    } }
  }
}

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
        const spot = b.densest(side, 0, W)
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
