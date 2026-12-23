// P3 tactical combat. The board and all decisions are plain, serializable values.
// A position is a zero-based row-major index; only the UI and source tables use A1…E9.
import { unitStats, fields, counters, kinds } from './war-tables.js'

import {combatModifiers,breachModifiers,regimentOf,regiments} from './regiment.js'

const GATE = 24
const cells = Array.from({ length: 45 }, (_, i) => i)
const row = p => Math.floor(p / 9)
const col = p => p % 9
const distance = (a, b) => Math.abs(row(a) - row(b)) + Math.abs(col(a) - col(b))
const adj = cells.map(p => cells.filter(q => distance(p, q) === 1))
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const position = name => 9 * (name.charCodeAt(0) - 65) + Number(name[1]) - 1
const stat = u => unitStats[u.kind]
const member = (b, id) => b.units.find(u => u.id === id)
const enemy = (b, u) => b.units.filter(v => v.side !== u.side && v.hp > 0)
const head = hp => Math.ceil(hp / 100)
const alive = u => u.hp > 0
const sum = list => list.reduce((n, u) => n + head(u.hp), 0)
const commandList = ['wait', 'charge', 'volley', 'form', 'rally', 'retreat']

export const coordinate = p => 'ABCDE'[row(p)] + (col(p) + 1)
export const activeUnit = b => member(b, b.queue[0])
export const soldiers = u => head(u.hp)
// Both ranks have a usable flanking position. The centre stays open to rams.
// A board saved before the terrain update keeps its original siege layout.
export function tileAt(b,p) {
  if (b.field==='siege') {
    if (p===GATE && !b.gate) return 'p'
    if (b.terrain==='grove' && (p===13 || p===16)) return 'f'
    if (b.terrain==='slope' && (p===31 || p===34)) return 'h'
  }
  return fields[b.field][p]
}
export const remaining = (b, side) => sum(b.units.filter(u => u.side === side))
export const commands = side => commandList.filter(c => side.tokens || c === 'wait' || c === 'retreat')

export function openBattle({ field = 'plain', left, right, gate = 0, wall = 0, passSide = -1 }) {
  const b = {
    field, gate: field === 'siege' ? gate : 0, wall, passSide,
    units: [], sides: [], round: 1, limit: field === 'siege' ? 10 : 8,
    step: 'deploy', winner: null, queue: [], log: [],
  }
  if (field==='siege') {
    const zone=regiments[right.from]?.zone
    if (zone==='south') b.terrain='grove'
    if (zone==='west') b.terrain='slope'
  }
  for (const [side, army] of [left, right].entries()) {
    const { command = 40, might = 40, intellect = 40 } = army.officer ?? {}
    for (const kind of kinds) {
      if (!army.units[kind]) continue
      const at = position(unitStats[kind].slot)
      const n = army.units[kind]
      b.units.push({
        id: side + ':' + kind, kind, side, initial: n, hp: n * 100,
        at: side ? row(at) * 9 + 8 - col(at) : at,
        blocked: false, countered: false,
      })
    }
    const morale = 65 + Math.floor((command - 40) / 3) + (army.drill ?? 0) * 3
      + (side && field === 'siege' ? 5 : 0) - (army.fought ? 8 : 0) - (army.penalty ?? 0)
    b.sides.push({
      command, might, intellect, origin: army.from, initial: remaining(b, side),
      morale: clamp(morale, 20, 95), loss: 0, tokens: 2, order: 'wait',
      first: army.first, canRetreat: army.canRetreat !== false, deployed: false,
    })
  }
  if (!b.sides[0].initial || !b.sides[1].initial) finish(b, b.sides[0].initial ? 0 : 1, 'vacant')
  return b
}

export function deploy(b, side, first, second) {
  if (b.step !== 'deploy' || b.sides[side].deployed) return false
  if (first && second) {
    const a = member(b, first), d = member(b, second)
    if (a?.side !== side || d?.side !== side || a === d) return false
    ;[a.at, d.at] = [d.at, a.at]
  }
  b.sides[side].deployed = true
  if (b.sides.every(s => s.deployed)) b.step = 'orders'
  b.log.push({ round: 1, side, type: 'deploy', first, second })
  return true
}

// Evaluate exactly the swaps offered to the player. Do not inspect an
// opponent's pending deployment: a manual takeover can reverse submit order.
export function autoDeploy(b,side) {
  const own=b.units.filter(u=>u.side===side)
  const quality=(u,at)=>{
    const front=side?col(at)===7:col(at)===1
    const centre=row(at)===2, native=regimentOf(b,u)
    const archer=stat(u).range_min>1
    const ground=tileAt(b,at)
    let score=front===!archer ? 4 : 0
    if (b.gate && side) {
      if (at===GATE+1) {
        score+=archer?-6:u.kind==='shield'||native?.city==='C02'?14:3
      }
      if (archer && front) score+=6
      if (archer && ground==='h') score+=native?.city==='C17'?22:10
      if (ground==='f') score+=native?.city==='C11'?18:archer?7:2
    } else if (b.gate && u.kind==='engine') {
      score+=centre?front?16:11:0
    } else if (centre && front && (u.kind==='horse'||u.kind==='navy')) {
      score+=b.field==='river'&&u.kind==='navy'?14:6
    }
    return score*Math.min(60,10+soldiers(u))
  }
  let swap=[],best=0
  if (b.sides[side].origin) for (let i=0;i<own.length;i++) for(let j=i+1;j<own.length;j++){
    const a=own[i],d=own[j]
    const gain=quality(a,d.at)+quality(d,a.at)-quality(a,a.at)-quality(d,d.at)
    if (gain>best) {best=gain;swap=[a.id,d.id]}
  }
  return deploy(b,side,...swap)
}

function finish(b, winner, reason) {
  b.winner = winner
  b.reason = reason
  b.step = 'done'
  b.queue = []
}

export function orderBattle(b, orders) {
  if (b.step !== 'orders' || !b.sides.every((s, i) => commands(s).includes(orders[i]))) return false
  b.log.push({ round: b.round, type: 'order', orders: [...orders] })
  if (orders.includes('retreat')) {
    finish(b, orders[0] === 'retreat' ? 1 : 0, 'retreat')
    return true
  }
  for (const [i, side] of b.sides.entries()) {
    side.order = orders[i]
    if (side.order !== 'wait') side.tokens--
    if (side.order === 'rally') side.morale = Math.min(100, side.morale + 15)
  }
  for (const u of b.units) u.countered = u.blocked = false
  b.queue = b.units.filter(alive).sort((a, d) =>
    stat(d).speed - stat(a).speed ||
    b.sides[d.side].command - b.sides[a.side].command ||
    (b.round % 2 ? a.side - d.side : d.side - a.side) ||
    kinds.indexOf(a.kind) - kinds.indexOf(d.kind)
  ).map(u => u.id)
  b.step = 'move'
  return true
}

function moveBudget(b, u, order) {
  if (order === 'form') return 0
  const limit = b.field === 'river' ? (u.kind === 'navy' ? 5 : Math.min(2, stat(u).move)) : stat(u).move
  return limit + (order === 'charge' ? 1 : 0)
}

function movementCosts(b, unit) {
  const costs = cells.map(p => {
    const t = tileAt(b, p)
    return 'xg'.includes(t) ? Infinity : 'fh'.includes(t) ? 2 : 1
  })
  for (const u of b.units) if (alive(u) && u !== unit) costs[u.at] = Infinity
  return costs
}

// Reverse search charges the square being exited. This makes all potential
// firing positions usable as simultaneous goals even on weighted terrain.
function flood(costs, seeds, max, reverse) {
  const dist = cells.map(() => Infinity)
  const q = [...seeds]
  for (const p of seeds) dist[p] = 0
  for (let i = 0; i < q.length; i++) {
    const p = q[i]
    for (const n of adj[p]) {
      const next = dist[p] + costs[reverse ? p : n]
      if (next <= max && next < dist[n] && costs[n] < Infinity) {
        dist[n] = next
        q.push(n)
      }
    }
  }
  return dist
}

export function reachable(b, u = activeUnit(b), order = b.sides[u.side].order) {
  const dist = flood(movementCosts(b, u), [u.at], moveBudget(b, u, order), false)
  return cells.filter(p => Number.isFinite(dist[p])).map(at => ({ at, cost: dist[at] }))
}

// Reconstruct the lexicographically first minimum-cost route. Reverse costs
// let the preview and the recorded move use identical tie breaks at every fork.
export function routeTo(b, u, dest) {
  if (dest === u.at) return [dest]
  const costs = movementCosts(b, u)
  const dist = flood(costs, [dest], moveBudget(b, u, b.sides[u.side].order), true)
  if (!Number.isFinite(dist[u.at])) return []
  const path = [u.at]
  while (path.at(-1) !== dest) {
    const p = path.at(-1)
    path.push(adj[p].find(q => costs[q] + dist[q] === dist[p]))
  }
  return path
}

function inRange(u, at, to, order) {
  const d = distance(at, to)
  return d >= stat(u).range_min && d <= stat(u).range_max + (order === 'volley' && at === u.at && stat(u).range_max > 1 ? 1 : 0)
}

// Xinhe pikes can reach through their own gate or lunge after a run-up.
// The intervening cell must be empty. Only a straight line is legal.
function pikeThrust(b,u,at,to){
  if (u.kind!=='spear'||b.sides[u.side].origin!=='C02'||distance(at,to)!==2 ||
      (row(at)!==row(to)&&col(at)!==col(to))) return false
  const middle=(at+to)/2
  if(b.units.some(v=>v!==u&&alive(v)&&v.at===middle))return false
  if(b.field==='siege'&&u.side===1&&b.gate&&middle===GATE)return true
  return distance(u.at,at)>=2 && !'xg'.includes(tileAt(b,middle))
}

function canBreach(b, u, at) {
  return u.side === 0 && b.gate > 0 && stat(u).breach && inRange(u, at, GATE)
}

// Use the same cap and rounding for the actual attack and for the
// single-modifier comparison in the campaign report.
const hitPoints=(count,src,dst,factor)=>clamp(Math.floor(count*stat(src).attack*factor/stat(dst).armor),1,dst.hp)
const gatePoints=(b,u,factor)=>clamp(Math.floor(soldiers(u)*stat(u).breach*factor/10000),1,b.gate)
const modifierTotal=mods=>Object.values(mods).reduce((n,v)=>n+v,100)

function damage(b, src, at, dst, dstAt, isCounter, count, morale) {
  const officer = b.sides[src.side]
  const ranged = distance(at, dstAt) > 1
  const key = u => u.kind === 'levy' ? 'spear' : u.kind
  const mods = {
    matchup:counters[key(src)][key(dst)],
    officer:Math.floor(((ranged ? officer.intellect : officer.might) - 40) / 4),
    morale:morale >= 80 ? 10 : morale < 40 ? -20 : 0,
  }
  if (isCounter) mods.counter = -50
  if (officer.order === (ranged ? 'volley' : 'charge')) mods.command = 20
  if (dst.blocked) mods.guard = -25
  if (b.sides[dst.side].order === 'form') mods.form = -20
  if (b.field === 'ridge' && b.passSide === dst.side) mods.ridge = -10
  if (b.field === 'river') {
    if (src.kind === 'navy') mods.river = 30
    if (src.kind === 'horse' || src.kind === 'engine') mods.river = -25
  } else if (!ranged && !isCounter && src.kind === 'horse' && distance(src.at, at) >= 3) mods.cavalry = 20
  if (ranged) {
    if (tileAt(b, at) === 'h') mods.hill = 15
    if (tileAt(b, dstAt) === 'f') mods.forest = -20
    if (dst.kind !== 'shield' && b.units.some(u => alive(u) && u.kind === 'shield' && u.side === dst.side && distance(u.at, dstAt) === 1)) mods.shield = -15
    if (b.gate && dst.side === 1 && col(dstAt) >= 7) mods.cover = -25
  }
  combatModifiers(b,src,at,dst,dstAt,isCounter,mods,p=>tileAt(b,p))
  const factor = clamp(modifierTotal(mods),25,250)
  return { factor, mods, damage:hitPoints(count,src,dst,factor) }
}

function predictLoss(b, u, d) {
  const side = b.sides[u.side]
  const survivors = soldiers(u) - Math.ceil((u.hp - d) / 100)
  const loss = side.loss + survivors
  const morale = Math.max(0, side.morale - Math.floor(60 * loss / side.initial) + Math.floor(60 * side.loss / side.initial) - (u.hp === d ? 5 : 0))
  return { loss, morale, rout: loss === side.initial || morale < 20 }
}

export function targets(b, u, at) {
  const result = []
  for (const v of enemy(b, u)) {
    if (!inRange(u, at, v.at, b.sides[u.side].order)&&!pikeThrust(b,u,at,v.at)) continue
    const hit = damage(b, u, at, v, v.at, false, soldiers(u), b.sides[u.side].morale)
    const after = predictLoss(b, v, hit.damage)
    const counter = !after.rout && hit.damage < v.hp && !v.countered && stat(v).range_min === 1 && distance(at, v.at) === 1
      ? damage(b, v, v.at, u, at, true, head(v.hp - hit.damage), after.morale) : null
    const score = hit.damage - (counter?.damage ?? 0) + (hit.damage === v.hp ? 300 : 0) + (after.rout ? 150 : 0) + (v.kind === 'engine' ? 80 : 0)
    result.push({ target: v.id, to: v.at, ...hit, counter, score, rout: after.rout })
  }
  if (canBreach(b, u, at)) {
    const mods = breachModifiers(b,u,at)
    const factor = 100 - 10 * b.wall + (mods ? Object.values(mods)[0] : 0)
    const d = gatePoints(b,u,factor)
    result.push({ target: 'gate', to: GATE, damage: d, mods, score: 50 * d + (d === b.gate ? 500 : 0) + (u.kind === 'engine' ? 100 : 0) })
  }
  return result
}

function strike(b, victim, d, type, src, hit) {
  const side = b.sides[victim.side]
  const { morale, loss, rout } = predictLoss(b, victim, d)
  side.morale = morale
  side.loss = loss
  const without={}
  for(const [key,rate] of Object.entries(hit?.mods||{})){
    if(!key.startsWith('skill'))continue
    const attacker=member(b,src)
    without[key.slice(5)]=hitPoints(soldiers(attacker),attacker,victim,clamp(modifierTotal(hit.mods)-rate,25,250))
  }
  victim.hp -= d
  b.log.push({ type, round: b.round, unit: src, target: victim.id, damage: d,
    factor:hit?.factor, mods:hit?.mods, without, hp:victim.hp, morale, gate:b.gate })
  if (rout) finish(b, 1 - victim.side, loss === side.initial ? 'annihilation' : 'rout')
}

function nextRound(b) {
  if (b.gate && b.wall) {
    const v = b.units.filter(u => !u.side && alive(u) && distance(u.at, GATE) <= 3)
      .sort((a, d) => distance(a.at, GATE) - distance(d.at, GATE) || a.at - d.at)[0]
    if (v) strike(b, v, Math.min(v.hp, 100 * b.wall), 'tower')
  }
  if (b.step === 'done') return
  if (b.round === b.limit) return finish(b, 1, 'timeout')
  b.round++
  b.step = 'orders'
}

export function act(b, at, target) {
  if (b.step !== 'move') return false
  const u = activeUnit(b)
  if (!reachable(b, u).some(pos => pos.at === at)) return false
  const shot = targets(b, u, at).find(s => s.target === target)
  if (!shot && !['guard', 'stop'].includes(target)) return false
  b.log.push({ round: b.round, type: 'move', unit: u.id, from: u.at, at, path: routeTo(b, u, at), target })
  u.at = at
  if (target === 'guard') u.blocked = true
  else if (target === 'gate') {
    const without=shot.mods?{[b.sides[u.side].origin]:gatePoints(b,u,100-10*b.wall)}:undefined
    b.gate -= shot.damage
    const defender = b.sides[1]
    if (!b.gate) defender.morale = Math.max(0, defender.morale - 12)
    b.log.push({ round: b.round, type: 'gate', unit: u.id, damage: shot.damage, mods:shot.mods, without, hp: b.gate, morale: defender.morale })
    if (defender.morale < 20) finish(b, 0, 'rout')
  } else if (shot) {
    const v = member(b, target)
    strike(b, v, shot.damage, 'hit', u.id, shot)
    if (shot.counter) {
      v.countered = true
      strike(b, u, shot.counter.damage, 'counter', v.id, shot.counter)
    }
  }
  b.queue.shift()
  while (b.queue.length && !alive(activeUnit(b))) b.queue.shift()
  if (!b.queue.length && b.step === 'move') nextRound(b)
  return true
}

export function autoOrder(b, side) {
  const s = b.sides[side]
  if (b.round === 1 && commands(s).includes(s.first)) return s.first
  const own = b.units.filter(u => alive(u) && u.side === side)
  const size = sum(own)
  if (s.canRetreat && (side !== 1 || !b.gate) && size * 5 < s.initial * 2 && size * 2 < remaining(b, 1 - side)) return 'retreat'
  if (!s.tokens) return 'wait'
  if (s.morale <= 36) return 'rally'
  const sees = (u, at, order) => enemy(b, u).some(v => inRange(u, at, v.at, order))
  // A cavalry wing or a landing party may need the extra step even in a
  // mixed force. Do not spend the token racing to a sealed gate.
  if (!b.gate && own.some(u=>(u.kind==='horse'||u.kind==='navy') &&
    reachable(b,u,'charge').some(m=>distance(m.at,u.at)>=(u.kind==='horse'?3:1) &&
      enemy(b,u).some(v=>distance(m.at,v.at)===1)))) return 'charge'
  if (side && own.some(u=>regimentOf(b,u)?.city==='C08') &&
    own.some(u=>enemy(b,u).some(v=>distance(u.at,v.at)===1))) return 'form'
  if (sum(own.filter(u => stat(u).range_max > 1 && sees(u, u.at, 'volley'))) * 3 >= size) return 'volley'
  if (sum(own.filter(u => stat(u).range_max === 1)) * 2 >= size &&
    own.some(u => stat(u).range_max === 1 && reachable(b, u, 'charge').some(p => sees(u, p.at, 'charge')))) return 'charge'
  if (side && own.some(u => enemy(b, u).some(v => distance(u.at, v.at) === 1)) &&
    sum(own.filter(u => sees(u, u.at))) * 2 >= size) return 'form'
  return 'wait'
}

export function autoAction(b) {
  const u = activeUnit(b)
  const moves = reachable(b, u)
  const own=b.units.filter(v=>v!==u&&v.side===u.side&&alive(v))
  const local=regimentOf(b,u)
  const ranged=stat(u).range_min>1
  // Let the ram or a full company of infantry break the gate. A small
  // mounted detachment on C6 would block the stronger unit and lose its run-up.
  const reserve=b.gate && !u.side && u.kind==='horse' &&
    own.some(v=>v.kind==='engine'||stat(v).range_max===1 && soldiers(v)*stat(v).breach>soldiers(u)*stat(u).breach)
  const positionScore=at=>{
    const terrain=tileAt(b,at)
    const close=own.filter(v=>distance(v.at,at)===1)
    let score=0
    if (terrain==='f') score+=local?.city==='C11'?120:22
    if (terrain==='h'&&ranged) score+=local?.city==='C17'?120:35
    if (close.some(v=>v.kind==='shield')) score+=25
    if (u.kind==='shield' && close.some(v=>stat(v).range_min>1)) score+=38
    if (local?.city==='C10' && close.some(v=>v.kind==='spear')) score+=35
    if (close.length && (local?.city==='C04'||local?.city==='C12')) score+=32
    if (b.gate && u.side && at===GATE+1 && !ranged) score+=local?.city==='C02'||u.kind==='shield'?120:40
    return score
  }
  const shots = moves.flatMap(m => targets(b, u, m.at).map(hit => ({ ...m, ...hit })))
  for (const shot of shots) {
    if (shot.target==='gate') {
      if (reserve) shot.score=0
      else if (shot.damage===b.gate) shot.score+=900
      else if (u.kind==='engine' && own.some(v=>stat(v).range_min===1)) shot.score+=300
    } else {
      const foe=member(b,shot.target)
      // Militia make a poor target when a trained unit or an enemy bow
      // can be hit instead, unless taking them out breaks enemy morale.
      if (foe.kind==='levy') shot.score*=.65
      if (stat(foe).range_min>1) shot.score+=Math.min(100,shot.damage*.1)
      if (shot.rout) shot.score+=100000
      if (shot.damage===foe.hp && b.queue.includes(foe.id)) shot.score+=350
      if (foe.hp<foe.initial*100) shot.score+=Math.min(120,shot.damage*.12)
      if (shot.score>0) shot.score+=positionScore(shot.at)
    }
  }
  const best = shots.filter(s => s.score > 0).sort((a, d) => d.score - a.score ||
    (a.counter?.damage ?? 0) - (d.counter?.damage ?? 0) || a.cost - d.cost || a.at - d.at || a.to - d.to)[0]
  if (best) return best
  if (reserve) {
    const rally=at=>Math.abs(distance(at,GATE)-4)*100+(row(at)===2?40:0)-positionScore(at)
    const move=moves.sort((a,d)=>rally(a.at)-rally(d.at)||a.cost-d.cost)[0]
    return {at:move.at,target:'guard'}
  }
  const costs = movementCosts(b, u)
  const foes = enemy(b, u)
  const goals = cells.filter(p => Number.isFinite(costs[p]) &&
    (canBreach(b, u, p) || foes.some(v => inRange(u, p, v.at))))
  const dist = flood(costs, goals, Infinity, true)
  // When the gate is still intact, melee defenders have no reachable enemy.
  // Contest the threshold and cover the marksmen instead of passing in place.
  const guardGate=b.gate&&u.side&&!ranged
  const rank=m=>positionScore(m.at)-(guardGate?distance(m.at,GATE)*10:0)
  const move = moves.sort((a, d) => dist[a.at] - dist[d.at] || rank(d)-rank(a) || a.cost - d.cost || a.at - d.at)[0]
  return { at: move.at, target: 'guard' }
}

// Stop at every decision for the human side. Negative side plays to completion.
export function advanceBattle(b, human = -1) {
  while (b.step !== 'done') {
    if (b.step === 'deploy') {
      for (const side of [0, 1]) if (side !== human && !b.sides[side].deployed) autoDeploy(b, side)
      if (b.step === 'deploy') break
    }
    if (b.step === 'orders') {
      if (human >= 0) break
      orderBattle(b, [autoOrder(b, 0), autoOrder(b, 1)])
    }
    if (b.step === 'move') {
      if (activeUnit(b).side === human) break
      const action = autoAction(b)
      act(b, action.at, action.target)
    }
  }
  return b
}

export function losses(b, side) {
  const counts = {}
  let dead = 0, wounded = 0
  for (const u of b.units.filter(u => u.side === side)) {
    counts[u.kind] = soldiers(u)
    const n = u.initial - counts[u.kind]
    const hurt = Math.floor(n * .6)
    wounded += hurt
    dead += n - hurt
  }
  return { counts, dead, wounded }
}
