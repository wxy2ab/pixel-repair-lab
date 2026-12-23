// Resolve each army exactly once. Pending marches and retreats are owner-tagged
// records independent of the cities so a mid-battle save needs no object links.
import {
  D, level, around, edge, civ, pop, regular, log, cityName, takeCiv, hostile, clamp,
} from './core.js'
import {skillSummary} from './regiment.js'
import { openBattle, advanceBattle, losses } from './war-battle.js'
import { openCrossing, evacuate } from './war-crossing.js'
import { regularKinds, batchSum, estimate, countTroops } from './war-tables.js'

const byCity = (a, b) => a.id.localeCompare(b.id)
const playerControls = s => s.manual && !s.auto
const slots = c => [900, 1200, 1600, 2000][level(c, 'housing')]

function scoutReport(s, c, target) {
  const high = s.people[c.scoutGeneral]?.intellect >= 70
  const intel = s.intel[c.owner] ??= {}
  intel[target.id] = {
    month: s.month, owner: target.owner, troops: { ...target.troops }, reserve: target.reserve,
    estimate: estimate(target.troops) + 6 * target.reserve + 8 * target.wall, general: target.general, label: String(regular(target) + target.reserve),
    order: target.march?.type ?? 'hold', to: target.march?.to, n: target.march?.n ?? 0,
    grain: high ? target.grain : undefined,
    training: high ? target.training.map(t => ({ kind: t.kind, due: s.month + t.remaining })) : [],
  }
  const n = intel[target.id].label
  log(s, cityName(s,target.id) + ' · 侦知驻兵及乡勇 ' + n + ' 人', cityName(s,target.id) + ' · ' + n + ' defenders sighted', c.owner, target.id)
}

export function lock(s) {
  if (s.front) return
  const all = Object.values(s.cities)
  const f = s.front = {
    owners: Object.fromEntries(all.map(c => [c.id,c.owner])),
    closed: [...s.blocked],
    meetings: [], returns: [], sieges: [], retreats: [], crossings: [], stage: 'edges',
  }
  const outgoing = {}
  for (const c of all) {
    const m = c.march
    if (!m) continue
    const target = s.cities[m.to]
    const eligible = m.type === 'transfer' ? c.owner === target.owner : hostile(s, c.owner, target.owner)
    if (!eligible || target.owner !== m.enemy || f.closed.includes(m.edge)) {
      c.grain += m.n
      if (c.imported) c.imported.grain = (c.imported.grain || 0) + (m.importedGrain || 0)
      if (m.general) s.people[m.general].busy = false
      c.march = null
      log(s, '路权变化，军队留守', 'Orders invalidated. Troops held back.', c.owner, c.id)
      continue
    }
    for (const k of regularKinds) c.troops[k] -= m.units[k]
    if (m.general) {
      c.general = ''
      s.people[m.general].role = 'field'
    }
    s.marches.push({ ...m, units: { ...m.units } })
    outgoing[c.id] = { ...m, units: { ...m.units }, drill: level(c,'drill'), penalty: c.penalty || 0, wounded: [] }
    c.ledger.marchGrain = m.n
  }
  for (const c of all) {
    if (c.scout && !f.closed.includes(edge(c.id, c.scout).edge)) scoutReport(s, c, s.cities[c.scout])
  }
  for (const c of all) c.march = null
  for (const e of D.edges) {
    const moves = [outgoing[e.a], outgoing[e.b]].filter(m => m?.edge === e.edge)
    if (moves.length === 2 && moves[0].owner !== moves[1].owner) {
      const [a,b] = moves
      if (a.type !== b.type ? b.type === 'assault' : a.from === e.claim) moves.reverse()
      const field = e.mode === 'water' ? 'river' : e.node === 'pass' ? 'ridge' : 'plain'
      f.meetings.push({ left: moves[0], right: moves[1], field, passSide: moves[0].from === e.claim ? 0 : 1 })
    } else {
      for (const army of moves) finishEdge(s, army, true)
    }
  }
}

function finishEdge(s, m, won) {
  if (won && m.type === 'assault') {
    s.front.sieges.push(m)
    return
  }
  if (won && m.type === 'blockade') {
    s.blocked.push(m.edge)
    log(s, cityName(s, m.from) + ' 至 ' + cityName(s, m.to) + ' 遭截运，沿途本月停产',
      cityName(s, m.from) + ' – ' + cityName(s, m.to) + ' blockaded for this month', '*', m.to)
  }
  s.front.returns.push(m)
}

function station(s, c, m) {
  for (const k of regularKinds) c.troops[k] += m.units[k] ?? 0
  c.reserve += m.reserve || 0
  c.wounded.push(...m.wounded)
  if (m.fought && countTroops(m.units)) c.veterans = true
  const person = s.people[m.general]
  if (person) {
    person.city = c.id
    person.role = c.general ? 'idle' : 'general'
    if (!c.general) c.general = person.id
  }
}

function detachGarrison(c) {
  const units = { ...c.troops, levy: c.reserve }
  return {
    from: c.id, to: c.id, owner: c.owner, units, general: c.general,
    fought: !!c.veterans, wounded: [], drill: c.changed ? 0 : level(c, 'drill'),
    penalty: c.changed ? c.invaderPenalty : c.penalty,
  }
}

function canRetreat(s, m, defense) {
  if (!defense && s.cities[m.from].owner === m.owner) return true
  return around(s, m.to).some(c => c.owner === m.owner && !s.front.closed.includes(edge(m.to,c.id).edge))
}

function begin(s, task) {
  const { left, right, field } = task
  const city = s.cities[left.to]
  const human = left.owner === s.player ? 0 : right.owner === s.player ? 1 : -1
  const b = {
    type: 'field', human, task,
    id: [s.month, field === 'siege' ? city.id : left.edge, s.clashes.length+1].join('/'),
    board: openBattle({
      field, gate: city.wall, wall: level(city, 'wall'), passSide: task.passSide,
      left: { ...left, officer: s.people[left.general], canRetreat: canRetreat(s, left, false) },
      right: { ...right, officer: s.people[right.general], canRetreat: canRetreat(s, right, field === 'siege') },
    }),
  }
  if (human >= 0 && playerControls(s) && b.board.step !== 'done') {
    s.battle = b
    advanceBattle(b.board, human)
  } else {
    advanceBattle(b.board)
    conclude(s, b)
  }
}

function conclude(s, encounter) {
  const { task, board, human } = encounter
  const { left, right, field } = task
  const attackerWon = board.winner === 0
  const winner = attackerWon ? left : right
  const loser = attackerWon ? right : left
  const outcomes = [losses(board, 0), losses(board, 1)]
  const city = s.cities[left.to]
  const siege = field === 'siege'
  const record = {
    id: encounter.id, month: s.month, winner: winner.owner,
    loser: loser.owner, wonBy: winner.general, lostBy: loser.general, city: city.id, field,
    conquest: siege && attackerWon, losses: outcomes, reason: board.reason, skills:skillSummary(board,task),
  }
  s.clashes.push(record)
  if (human >= 0) {
    const us = outcomes[human], foe = outcomes[1 - human]
    const result = board.winner === human
    const where = cityName(s, city.id)
    log(s, where + (result ? ' · 胜' : ' · 负') + '　敌损 ' + (foe.wounded + foe.dead) + '，我军阵亡 ' + us.dead + '、伤 ' + us.wounded,
      where + (result ? ' · Victory' : ' · Defeat') + ' · Enemy losses ' + (foe.wounded + foe.dead) + ', ' + us.dead + ' dead, ' + us.wounded + ' wounded', s.player, city.id)
    s.campaigns.push({ ...record, log: board.log, side: human, field })
    if (s.campaigns.length > 16) s.campaigns.shift()
  }
  for (const [i,m] of [left,right].entries()) {
    const result = outcomes[i]
    m.units = result.counts
    m.first = ''
    m.fought = true
    if (result.wounded) m.wounded.push({ n: result.wounded, due: s.month + 2 })
  }
  if (!siege) {
    finishEdge(s, left, attackerWon)
    finishEdge(s, right, !attackerWon)
    return
  }
  city.wall = board.gate
  city.veterans = true
  const { levy = 0, ...regulars } = right.units
  city.troops = Object.fromEntries(regularKinds.map(k => [k, regulars[k] || 0]))
  city.reserve = levy
  city.wounded.push(...right.wounded)
  if (!attackerWon) {
    const intel = s.intel[left.owner] ??= {}
    const prior = intel[city.id]?.month===s.month ? intel[city.id] : null
    intel[city.id] = {
      ...prior, month:s.month, owner:city.owner, troops:{ ...city.troops }, reserve:city.reserve,
      estimate:estimate(city.troops)+6*city.reserve+8*city.wall, general:city.general,
      label:String(regular(city)+city.reserve), order:prior?.order || 'hold', n:prior?.n || 0,
      observed:true,
    }
    s.front.retreats.push(left)
    return
  }
  // Cancel training, including the pre-existing and the incoming class. Survivors
  // retain one military household while retreating, never both a recruit and a unit.
  s.front.retreats.push({
    ...right, units: { ...city.troops }, defense: true, wounded: city.wounded,
    reserve: city.reserve + city.recruits + batchSum(city.training),
  })
  city.wounded = []
  city.reserve = city.recruits = 0
  city.training = []
  for (const k of regularKinds) city.troops[k] = 0
  city.general = ''
  city.changed = true
  city.owner = left.owner
  city.approval = clamp(city.approval - 12)
  city.order = clamp(city.order - 10)
  city.invaderPenalty = left.penalty
  station(s, city, left)
}

function settleRetreat(s, army) {
  const { from, to, owner, defense, general } = army
  const possible = id => around(s, id).filter(c => c.owner === owner && !s.front.closed.includes(edge(id, c.id).edge)).sort(byCity)
  const home = s.cities[from]
  const target = !defense && home.owner === owner ? home : possible(to)[0] || possible(from)[0]
  if (target) return station(s, target, army)
  const c = s.cities[to]
  const count = countTroops(army.units) + (army.reserve ?? 0) + batchSum(army.wounded)
  c.labor += count
  c.ledger.arrivals = (c.ledger.arrivals || 0) + count
  c.ledger.disarmed = (c.ledger.disarmed || 0) + count
  const p = s.people[general]
  if (p) Object.assign(p, { role: 'captive', captor: c.owner, city: c.id, captureMonth: s.month })
  if (count || p) log(s, cityName(s,to) + ' 无退路，' + count + ' 人缴械入籍',
    cityName(s,to) + ' · No retreat, ' + count + ' troops disarmed', owner, to)
}

function prepareCrossing(s, city) {
  const old = s.front.owners[city.id]
  if (old === city.owner || city.lastEvac + 12 > s.month) return
  const n = Math.min(20, Math.floor((civ(city) - (city.ledger.arrivals || 0)) / 6))
  if (n < 1) return
  const room = c => slots(c) - pop(c)
  const options = around(s, city.id).filter(c => {
    const e = edge(city.id, c.id)
    return c.owner === old && !c.changed && e.mode === 'water' && !s.blocked.includes(e.edge)
  }).sort((a,b) => room(b) - room(a) || b.grain - a.grain || byCity(a,b))
  if (options.length) s.front.crossings.push({ type: 'crossing', owner: old, from: city.id, to: options[0].id,
    options: options.map(c => c.id), n, crossing: openCrossing() })
}

function settleCrossing(s,b) {
  const from = s.cities[b.from], to = s.cities[b.to]
  const n = b.n * b.crossing.boats
  // Disarmed troops already added to labor cannot be smuggled into the boats.
  const arrivals = from.ledger.arrivals || 0
  from.labor -= arrivals
  takeCiv(from, n)
  from.labor += arrivals
  from.lastEvac = s.month
  to.labor += n
  to.ledger.arrivals = (to.ledger.arrivals || 0) + n
  log(s, '孤城六渡 · ' + n + ' 户撤至' + cityName(s, to.id),
    'Six crossings · ' + n + ' households rescued to ' + cityName(s, to.id), b.owner, to.id)
}

// Each transition either consumes a task or hands control to exactly one
// interaction. A human action only resumes this queue after accepting a result.
export function fight(s) {
  const f = s.front
  if (!f) return false
  if (s.battle) {
    if (!s.battle.accepted) return true
    if (s.battle.type === 'field') conclude(s,s.battle)
    else settleCrossing(s,s.battle)
    s.battle = null
  }
  if (f.stage === 'edges') {
    while (f.meetings.length) {
      begin(s, f.meetings.shift())
      if (s.battle) return true
    }
    f.returns.sort((a,b) => Number(a.type === 'transfer') - Number(b.type === 'transfer')
      || (s.people[b.general]?.command || 0) - (s.people[a.general]?.command || 0) || a.general.localeCompare(b.general))
    for (const m of f.returns) station(s, s.cities[m.type === 'transfer' ? m.to : m.from], m)
    f.returns = []
    f.sieges.sort((a,b) => a.to.localeCompare(b.to) || a.from.localeCompare(b.from))
    f.stage = 'sieges'
  }
  if (f.stage === 'sieges') {
    while (f.sieges.length) {
      const m = f.sieges.shift()
      const target = s.cities[m.to]
      if (target.owner === m.owner) station(s, target, m)
      else if (!hostile(s, target.owner, m.owner)) f.retreats.push(m)
      else begin(s, { left: m, right: detachGarrison(target), field: 'siege' })
      if (s.battle) return true
    }
    for (const m of f.retreats) settleRetreat(s, m)
    f.retreats = []
    for (const c of Object.values(s.cities).sort(byCity)) prepareCrossing(s,c)
    f.stage = 'evacuate'
  }
  while (f.crossings.length) {
    const b = f.crossings.shift()
    if (b.owner === s.player && playerControls(s)) {
      s.battle = b
      return true
    }
    evacuate(b.crossing)
    settleCrossing(s,b)
  }
  s.front = null
  return false
}
