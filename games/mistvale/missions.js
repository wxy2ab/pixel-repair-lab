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
  function missionAI(s) {
    if (!s.mission || s.side || s.phase !== 'playing' || complete(s)) return null
    const { sites, quest, w, h } = M.mapOf(s)
    const allies = s.units.filter(u => !u.side)
    if (quest.kind === 'hold' && allies.length === 1) return M.objectiveReinforcement(s, allies[0])
    const { carrier } = s.mission
    if (carrier !== null) return M.objectiveStep(s, allies.find(u => u.id === carrier), sites[1])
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
    return next ? M.objectiveStep(s, next.u, next.p) : null
  }
  Object.assign(M, {
    initMission, missionAfter, missionProgress, validMission, missionAI, missionReserved, siteDone, missionKind, missionHelp,
  })
})()
