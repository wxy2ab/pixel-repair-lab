// Matches between equals. The campaigns send the Duskborn against the player, so their lord and the five troops that
// they share with the Dawnfolk are weaker for the same price. In a match these get the strength of the Dawnfolk. They
// keep their names, resistances and hours.
//
// units.js and engine.js know nothing of this, because the audits of the earlier AIs compare the bytes of both files.
// evenMatch() wraps three of their functions when the first such match begins. Until then nothing differs.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  let wrapped = false
  function wrap() {
    const { baseRank, twilightUnit, act } = M, peers = new Map()
    const shared = ['leader', ...M.rosterFor(0).filter(type => M.rosterFor(1).includes(type))]
    for (const type of shared) for (const branch of [0, 1, 2]) {
      const { hp, mp, heal, attacks } = baseRank({ type, side: 0, branch }), dusk = baseRank({ type, side: 1, branch })
      peers.set(dusk, { ...dusk, hp, mp, heal, attacks: dusk.attacks.map((a, i) =>
        ({ ...a, damage: attacks[i].damage, strikes: attacks[i].strikes })) })
    }
    // A rank is looked up without its game. So every unit of such a match carries the mark.
    M.baseRank = u => {
      const rank = baseRank(u)
      return u.even && peers.get(rank) || rank
    }
    M.twilightUnit = (s, u) => twilightUnit(s, s.even ? { ...u, even: true } : u)
    M.act = (s, action) => {
      const events = act(s, action)
      if (s.even) enlist(s)
      return events
    }
    wrapped = true
  }
  // Marks the troops that have just come onto the board. They are unhurt, and a recruit has no moves yet.
  function enlist(s) {
    for (const u of s.units) if (!u.even) {
      const old = M.stats(u)
      u.even = true
      const { hp, mp } = M.stats(u)
      u.hp += hp - old.hp
      if (u.mp) u.mp += mp - old.mp
    }
  }
  // Turns a match that has not begun into one between equals.
  M.evenMatch = s => {
    if (!wrapped) wrap()
    s.even = true
    enlist(s)
  }
})()
