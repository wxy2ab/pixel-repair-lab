// A story milestone is permanent. Actual control of a station, or possession
// of an escort, can still be lost until the second milestone is reached.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const words = (zh, en) => ({ zh, en })
  const missionKind = {
    visit: words('接力探访', 'Relay'),
    escort: words('护送', 'Escort'),
    hold: words('双点驻守', 'Twin posts'),
  }
  const missionHelp = {
    visit: words('先停在第一处，再派任意友军停在第二处。两支部队可以接力。',
      'Stop at the first site, then the second. Different units can take each leg.'),
    escort: words('让同一支部队在第一处接应，到第二处交接。护送队阵亡后，派另一队回第一处重新出发。',
      'Send the same unit from the pickup site to the delivery site. If it falls, send a replacement to the first site.'),
    hold: words('让两支友军同时驻守两处地标，顺序不限。完成后可以撤离。',
      'Station an ally at each site at the same time, in either order. Both can leave once the task is complete.'),
  }
  const same = (a, b) => M.distance(a, b) === 0
  const occupant = (s, p) => s.units.find(u => same(u, p))
  const siteDone = (s, index) => s.mission?.done[index] === true
  const complete = s => siteDone(s, 0) && siteDone(s, 1)
  const missionProgress = s => ({
    current: s.mission?.done.filter(Boolean).length ?? 0,
    required: s.mission ? 2 : 0,
  })
  function initMission(s) {
    if (M.mapOf(s).quest) s.mission = { done: [false, false], carrier: null, seen: 0 }
  }
  function missionAfter(s, action, events) {
    if (!s.mission || complete(s)) return
    const { sites, quest } = M.mapOf(s)
    const m = s.mission
    if (quest.kind === 'hold') {
      m.done = sites.map(p => occupant(s, p)?.side === 0)
    } else {
      if (m.carrier !== null && !s.units.some(u => u.id === m.carrier)) {
        m.done[0] = false
        m.carrier = null
      }
      if (action.kind !== 'move' && action.kind !== 'travel') return
      const actor = s.units.find(u => u.id === action.id)
      const next = m.done[0] ? 1 : 0
      if (!actor || actor.side || !same(actor, sites[next])) return
      if (m.carrier !== null && m.carrier !== actor.id) return
      m.done[next] = true
      m.carrier = quest.kind === 'escort' && !next ? actor.id : null
    }
    const { current } = missionProgress(s)
    if (current > m.seen) {
      m.seen = current
      events.push({ kind: 'scene', step: current })
    }
  }
  function validMission(s) {
    const { sites, quest } = M.mapOf(s)
    const m = s.mission
    if (!quest) return m === undefined
    if (!m || !Array.isArray(m.done) || m.done.length !== 2 ||
        typeof m.done[0] !== 'boolean' || typeof m.done[1] !== 'boolean' || ![0, 1, 2].includes(m.seen)) return false
    const { current } = missionProgress(s)
    if (m.seen < current || (m.seen === 2 && current !== 2)) return false
    if (quest.kind === 'hold') {
      return m.carrier === null && (complete(s) ||
        sites.every((p, i) => m.done[i] === (occupant(s, p)?.side === 0)))
    }
    if (m.done[1] && !m.done[0]) return false
    if (quest.kind === 'escort' && current === 1) {
      return s.units.some(u => u.id === m.carrier && !u.side)
    }
    return m.carrier === null && (quest.kind !== 'visit' || m.seen === current)
  }

  function missionReserved(s, u) {
    if (!s.mission || complete(s) || u.side) return false
    if (s.mission.carrier === u.id) return true
    const { sites, quest } = M.mapOf(s)
    return quest.kind === 'hold' && (sites.some(p => same(p, u)) ||
      (u.type === 'leader' && !s.units.some(v => !v.side && v !== u)))
  }
  function stepAside(s, u) {
    const free = M.moves(s, u.id).filter(p => !M.mapOf(s).sites.some(site => same(p, site)) && !M.portalAt(s, p))
    const p = free.sort((a, b) => a.cost - b.cost)[0]
    if (p) return { kind: 'move', id: u.id, x: p.x, y: p.y, z: p.z }
    return null
  }
  const expected = a => a ? a.chance * a.damage * a.strikes : 0
  function clearPost(s, u, foe) {
    let best = -Infinity, choice = null
    for (const attack of M.stats(u).attacks.keys()) {
      const { attacker, defender } = M.preview(s, u.id, foe.id, attack)
      const score = expected(attacker) - expected(defender) / 2
      if (score > best) {
        best = score
        choice = { kind: 'attack', id: u.id, target: foe.id, attack }
      }
    }
    return choice
  }
  function reach(s, u, goal) {
    if (u.acted) return null
    const blocked = occupant(s, goal)
    if (blocked?.side && M.distance(u, goal) === 1) return clearPost(s, u, blocked)
    if (!u.mp) return null
    // A scout might have reached the destination before the escort. Clear
    // the destination or a blocked gate with an ordinary, paid move.
    if (blocked && !blocked.side) return stepAside(s, blocked)
    const action = M.pursue(s, u, goal)
    if (action) return action
    // In a narrow tunnel the next hex may be the only route forward. A
    // reserved carrier never joins the normal combat planner, so handle a
    // hostile blockade here as well as friendly traffic at a portal.
    const next = M.routes(s, u, [goal]).get(M.villageKey(u))?.prev
    const other = next && occupant(s, next)
    if (other?.side && M.distance(u, other) === 1) return clearPost(s, u, other)
    if (other && !other.side && !missionReserved(s, other)) return stepAside(s, other)
    return null
  }
  function reinforce(s, lord) {
    const cells = M.recruitCells(s)
    if (cells.length) {
      const cost = type => M.stats({ type, side: 0 }).cost
      const type = [...M.recruitTypes(s)].sort((a, b) => cost(a) - cost(b))[0]
      if (s.gold[0] >= cost(type)) return { kind: 'recruit', type, ...cells[0] }
      return null
    }
    const keeps = M.mapOf(s).spawns.filter(p => p.type === 'leader' && !same(lord, p))
    keeps.sort((a, b) => M.distance(lord, a) - M.distance(lord, b))
    const target = keeps.find(p => !occupant(s, p)) ?? keeps[0]
    return target ? reach(s, lord, target) : null
  }
  function missionAI(s) {
    if (!s.mission || s.side || s.phase !== 'playing' || complete(s)) return null
    const { sites, quest, w, h } = M.mapOf(s)
    const allies = s.units.filter(u => !u.side)
    if (quest.kind === 'hold' && allies.length === 1) return reinforce(s, allies[0])
    const { carrier } = s.mission
    if (carrier !== null) return reach(s, allies.find(u => u.id === carrier), sites[1])
    const available = allies.filter(u => !missionReserved(s, u))
    const scouts = available.length > 1 ? available.filter(u => u.type !== 'leader') : available
    const goals = quest.kind === 'hold' ? sites.filter((p, i) => !siteDone(s, i)) : [sites[Number(siteDone(s, 0))]]
    // Rank all scouts, including ones with spent movement. Otherwise each
    // invocation sends another soldier to the same site during a single turn.
    const plans = goals.flatMap(p => scouts.map(u => {
      const d = M.distance(u, p)
      return { u, p, score: (Number.isFinite(d) ? d : w + h) / M.stats(u).mp }
    }))
    const next = plans.sort((a, b) => a.score - b.score)[0]
    return next ? reach(s, next.u, next.p) : null
  }
  Object.assign(M, {
    initMission, missionAfter, missionProgress, validMission, missionAI, missionReserved, siteDone, missionKind, missionHelp,
  })
})()
