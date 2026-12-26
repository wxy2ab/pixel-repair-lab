// Supply in matches. Without these rules one troop could drink itself from keep to keep in a single turn, be drilled
// and armed at the enemy's gate and kill the lord, and most matches were over in round 6. So in a match
//   1. a troop that has regained movement cannot strike in the same turn, whether an item, the order to march or a
//      skill gave it. The view of the threats counts one march, so it could not warn of such a blow, and
//   2. drill and gear need supply, which reaches the hexes around the sites of one's own. A site that was taken or
//      built in this turn has none yet. There are deposits three and four hexes from every keep, and a raider who
//      stepped on one of them would be armed at the gate after all.
// The campaigns stay as they are.
//
// engine.js, economy.js and items.js know nothing of this, because the audits of the earlier AIs compare their bytes.
// This file wraps their functions, and each of them asks for the mark `supply` of the game first. It does so at once,
// not with the first match: whatever the computer players put around the same functions has to come off again in order.
;(() => {
  'use strict'
  const M = globalThis.MV, E = M.economy
  const text = (zh, en) => ({ zh, en })
  const RANGE = 3, refills = ['elixir', 'tailwind'], movers = ['use', 'order', 'skill']
  const winded = text('刚急行军赶到，下回合才能攻击', 'Winded from a forced march, can attack next round')
  const resting = text('下回合才能攻击', 'Cannot attack until next round')
  const remote = text('补给送不到这里，须在己方据点 ' + RANGE + ' 格以内', 'Out of supply, come within ' + RANGE + ' hexes of your sites')
  const early = text('新占或新建的据点，下回合才有补给', 'New sites give no supply until next round')

  const rushed = (s, u) => !!(s.supply && u?.rushed)
  const spot = p => p.x + ',' + p.y + ',' + (p.z ?? 0)
  // Whether an army has a site near its troop: the keep, a village, a source or a building, as in the list of the town.
  // Nobody is served in a keep on which an enemy stands. `s.fresh` lists the sites that have changed hands in this turn.
  function reached(s, u, fresh = s.fresh) {
    const { side } = u, { villages, sources, plots } = M.mapOf(s).economy
    const near = p => M.distance(p, u) <= RANGE && !fresh?.includes(spot(p))
    const home = E.keep(s, side)
    return !!home && near(home) && !s.units.some(v => v.side !== side && v.hp > 0 && M.distance(v, home) === 0) ||
      villages.some(p => near(p) && s.villages[M.villageKey(p)] === side) ||
      sources.some((p, i) => s.eco.owners[i] === side && near(p)) ||
      plots.some((p, i) => s.eco.sites[i]?.side === side && near(p))
  }
  const supplied = (s, u) => !s.supply || !s.eco || reached(s, u)
  const unsupplied = (s, u) => supplied(s, u) ? null : reached(s, u, null) ? early : remote
  const drill = a => ['equip', 'unequip', 'learn'].includes(a.kind) || a.kind === 'levelHero' && a.method !== 'xp' ||
    a.kind === 'economy' && a.op === 'train'
  const strikes = (s, a) => a.kind === 'attack' || a.kind === 'skill' && !!M.skills[a.skill]?.enemy ||
    a.kind === 'encounter' && (!!a.decline || !M.wildInfo(s, a.den, a.id)?.tamed)
  // Why these rules forbid an order, or null.
  function supplyReason(s, a) {
    const u = s.supply && a && s.units.find(v => v.id === a.id)
    return !u ? null : rushed(s, u) && strikes(s, a) ? winded : drill(a) ? unsupplied(s, u) : null
  }

  // Whether one of the troops that an order sets marching would have an enemy in reach by then.
  const wasted = (v, { id }) => M.recipients(v, id, 'march').some(u => {
    const { mp, reach } = M.stats(u)
    return v.units.some(e => e.side !== u.side && M.distance(u, e) <= Math.min(mp, u.mp + 3) + reach)
  })
  // The recipes belong to the page as well, so they are back before anything else can happen.
  function withoutRefills(plan) {
    const { recipes } = E, open = refills.map(k => recipes[k])
    refills.forEach((k, i) => { recipes[k] = { ...open[i], level: Infinity } })
    try { return plan() } finally { refills.forEach((k, i) => { recipes[k] = open[i] }) }
  }

  const { act, usable, targets, preview, skillTargets, skillPreview, wildInfo, studyList, heroUpgrade, ecoAI } = M
  const { quote } = E
  const held = (s, id) => s.supply && rushed(s, s.units.find(u => u.id === id))
  Object.assign(M, {
    act(s, action) {
      if (!s.supply) return act(s, action)
      if (supplyReason(s, action)) return null
      const { kind, item, id } = action ?? {}, before = movers.includes(kind) && new Map(s.units.map(u => [u, u.mp]))
      const events = act(s, action)
      if (!events) return events
      if (before) for (const u of s.units) if (u.mp > before.get(u)) u.rushed = true
      // The marks go with the turn. An enemy who weighs the next blows must not take these troops for harmless. The
      // hourglass gives back the attack as well, as it says.
      if (kind === 'end' || kind === 'use' && item === 'hourglass') for (const u of s.units) if (kind === 'end' || u.id === id) delete u.rushed
      for (const e of events) if (e.kind === 'capture' || e.kind === 'economy' && ['occupy', 'build'].includes(e.op)) (s.fresh ??= []).push(spot(e))
      if (kind === 'end') delete s.fresh
      return events
    },
    targets: (s, id, ...more) => held(s, id) ? [] : targets(s, id, ...more),
    preview: (s, id, ...more) => held(s, id) ? null : preview(s, id, ...more),
    skillTargets: (s, id, skill, ...more) => M.skills[skill]?.enemy && held(s, id) ? [] : skillTargets(s, id, skill, ...more),
    skillPreview(s, id, skill, ...more) {
      const p = M.skills[skill]?.enemy && held(s, id) ? null : skillPreview(s, id, skill, ...more)
      return !s.supply || !p?.move ? p : { ...p, detail: text(p.detail.zh + ' · ' + resting.zh, p.detail.en + ' · ' + resting.en) }
    },
    wildInfo(s, i, id) {
      const info = wildInfo(s, i, id)
      return info?.ready && held(s, id) ? { ...info, previews: info.previews.map(() => null) } : info
    },
    usable: (s, u, item) => usable(s, u, item) && (!s.supply || M.items[item].kind !== 'equip' || supplied(s, u)),
    studyList(s, u, ...more) {
      const rows = studyList(s, u, ...more), reason = s.supply && u && unsupplied(s, u)
      return reason ? rows.map(k => k.reason ? k : { ...k, reason }) : rows
    },
    heroUpgrade(s, u) {
      const info = heroUpgrade(s, u), reason = s.supply && info && unsupplied(s, u)
      return reason ? { ...info, methods: info.methods.map(m => m.id === 'xp' || m.reason ? m : { ...m, reason }) } : info
    },
    // The town adviser passes over guards. It asks for prices by itself, so the troops that no drill can reach are
    // guards to it.
    ecoAI: (s, ...more) => ecoAI(!s.supply ? s : { ...s, units: s.units.map(u =>
      u.side !== s.side || u.guard || supplied(s, u) ? u : { ...u, guard: true }) }, ...more),
    rushed, supplied, supplyReason,
    // The two rules in words, for the dialogs before a match.
    supplyText: [
      text('靠军令、道具或技能补回移动点的部队算急行军，下回合才能攻击。',
        'Troops that regain movement from an order, an item or a skill are on a forced march and cannot attack until the next round.'),
      text('特训、研习、资源升级和换装靠补给，补给只送到己方据点 ' + RANGE + ' 格以内。据点指主城、村庄、产地和建筑，新占或新建的下回合才有补给。',
        'Training, studies, hero levels paid with resources and changes of gear need supply, which reaches ' + RANGE + ' hexes from your keep, ' +
        'villages, deposits and buildings. A site that you have just taken or built has none until the next round.'),
    ],
    // What a refill or the order to march costs, to be read before it is used.
    supplyNote: (s, what) => !s.supply || what !== 'march' && !refills.includes(what) ? null : what === 'elixir' ?
      text('用后算急行军，下回合才能攻击。', 'The unit is then on a forced march and cannot attack until the next round.') :
      text('补到移动点的部队算急行军，下回合才能攻击。', 'Troops that regain movement are on a forced march and cannot attack until the next round.'),
    // Turns a game that has not begun into one with these rules.
    supplyRules(s) { s.supply = true },
    // The computer players know all this only as the way to a strike. `start` is one of them. Under these rules they
    // plan as if nobody could brew a refill, and they are asked again in two cases:
    //   - An order to march would take the blow from troops who have an enemy in reach. The next answer is given as if
    //     the order of this turn had been spent.
    //   - Some of them aim without asking for targets, and such an order may be forbidden. The next answer is given as if
    //     the troop had acted.
    supplyPlayer: start => first => {
      const turn = withoutRefills(() => start(first))
      return { next(v) {
        for (let i = v.units.length; i--;) {
          const a = withoutRefills(() => turn.next(v)), vain = a?.order === 'march' && !v.commands[0].used && wasted(v, a)
          if (!vain && !supplyReason(v, a)) return a
          v = structuredClone(v)
          if (vain) v.commands[0].used = true
          else v.units.find(u => u.id === a.id).acted = true
        }
        return { kind: 'end' }
      } }
    },
    // Nor do they see the refills that they have found. `v` is a board of their own.
    hideRefills(v) {
      for (const k of refills) delete v.bag?.[k]
      return v
    },
  })
  E.quote = (s, a, ...more) => {
    const request = quote(s, a, ...more)
    return request?.unit && !supplied(s, request.unit) ? null : request
  }
})()
