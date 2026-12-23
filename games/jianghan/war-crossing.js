import { D } from './core.js'

export function openCrossing() {
  return {
    day: 1, force: [5, 5], reserves: 2, grain: 3, gate: 3, boats: 0, raid: 0,
    camp: '', fire: 0, missed: 0, history: [], result: '',
  }
}

export function autoCrossing(c) {
  const r = D.crossing[c.day - 1]
  return { camp: 'hall', fire: !!r.auto_fire, commands: [r.auto_spear, r.auto_bow], add: [r.auto_add_spear, r.auto_add_bow] }
}

export function canBurn(c) {
  return !c.missed && !c.fire && !(c.day % 2)
}

export function threats(c, fire = false, tomorrow = false) {
  const d = c.day + Number(tomorrow)
  const r = D.crossing[d - 1]
  if (!r) return []
  const safe = fire || (c.fire > 0 && d <= c.fire + 1)
  return ['west', 'east'].map((side, i) => ({
    kind: r[side + '_type'],
    n: safe ? 0 : Math.max(0, r[side + '_force'] - (!tomorrow && c.raid === 4 + i ? 3 : 0)),
  }))
}

// Compute the complete preview on a fresh set of values. Invalid orders cannot
// consume food or reserves, including after a save made during the third dawn.
export function crossingPreview(c, plan) {
  const { commands, add, fire } = plan
  if (c.result || (fire && !canBurn(c))) return { error: 'fire' }
  if (c.day === 3 && !['hall', 'levy'].includes(plan.camp)) return { error: 'camp' }
  const camp = c.day === 3 ? plan.camp : c.camp
  const force = [...c.force]
  let reserves = c.reserves + (c.day === 3 && camp === 'levy' ? 4 : 0)
  const enemy = threats(c, fire)
  const next = threats(c, fire, true)
  let grain = c.grain, gate = c.gate, boats = c.boats, missed = c.missed
  let rest = -1, raid = 0
  for (const i of [0, 1]) {
    const action = commands[i]
    if (!Number.isInteger(action) || action < 0 || action > 5 || !Number.isInteger(add[i]) || add[i] < 0 || add[i] > reserves) return { error: 'reserve' }
    if (add[i] && (action !== 1 && action !== 2 || force[i] + add[i] > 6)) return { error: 'reserve' }
    force[i] += add[i]
    reserves -= add[i]
    if ((action === 1 || action === 2) && !force[i]) return { error: 'empty' }
    if (action === 3) {
      if (force[i] === 6 || rest >= 0 || grain < 2) return { error: 'rest' }
      rest = i
      grain -= 2
    }
    if (action >= 4) {
      if (raid || force[i] < 2 || !next[action - 4]?.n) return { error: 'raid' }
      raid = action
      force[i]--
    }
  }
  const fronts = enemy.map(({ kind, n }, i) => {
    const defense = [0, 1].filter(team => commands[team] === i + 1)
    const power = defense.reduce((p, j) => p + force[j] + (kind === ['horse', 'spear'][j] ? 2 : 0), 0)
    const held = power >= n
    if (held && n) {
      for (const j of defense) force[j] = Math.max(0, force[j] - (defense.length === 2 || n < 6 ? 1 : 2))
    }
    return { kind, n, power, held }
  })
  if (!fronts[0].held) gate--
  if (gate && !(c.day % 2)) {
    if (fronts[1].held && !fire) boats++
    else missed++
  }
  if (rest >= 0 && gate && missed < 2) {
    force[rest] = Math.min(6, force[rest] + 3)
    if (camp === 'hall') reserves++
  }
  return {
    day: c.day, force, reserves, grain, gate, boats, missed, raid, camp, fronts,
    fire: fire ? c.day : c.fire, commands: [...commands], add: [...add],
    result: !gate || missed > 1 ? 'lost' : c.day < 12 ? '' : boats === 6 ? 'full' : 'safe',
  }
}

export function crossingDay(c, plan) {
  const preview = crossingPreview(c, plan)
  if (preview.error) return false
  const { commands, add, fronts, ...values } = preview
  c.history.push(preview)
  Object.assign(c, values)
  c.force = [...values.force]
  if (!c.result) {
    c.day++
    c.grain = Math.min(c.grain + 1, 5)
  }
  return true
}

export function evacuate(c) {
  while (!c.result && crossingDay(c, autoCrossing(c))) { /* one complete day */ }
  return c
}
