// Achievements about the radar and about answers to what it reports, A21 to A34. Every one of them in a scene that just meets it, and in
// scenes that stop just short.
import assert from 'node:assert/strict'
import test from 'node:test'
import { GUARD } from '../src/web/minigames/interstellar-defense/crowd'
import type { Hand } from '../src/web/minigames/interstellar-defense/orders'
import { advise } from '../src/web/minigames/interstellar-defense/radar'
import { chainsOf } from '../src/web/minigames/interstellar-defense/report'
import { again, changed, giant, NONE, out, pair, post, RADAR, scan, stage, STEP, study } from './interstellar-defense-honours-stage'

pair('A21', () => { const s = post(); s.put('nailer', 1, 30, 0, { still: true }); s.run(13.9); assert.ok(!s.earned('A21')); return scan(s) }, {
  'nobody is there': () => scan(post()),
  'the only enemy falls right before the round is over': () => { const s = post(), foe = s.put('nailer', 1, 30, 0, { still: true }), own = s.put('trooper', 0, 0); s.run(13.8); return scan(s.kill(foe, own)) },
  'the radar is sold in the middle of its round': () => { const s = post(); s.put('nailer', 1, 30, 0, { still: true }); return s.run(13.8).give({ k: 'sell', s: s.house('radar').id }).run(2) },
  'it is the radar of the enemy': () => { const s = stage({ theirs: { ready: [RADAR] } }); s.put('nailer', 1, 30, 0, { still: true }); return s.run(15) },
  'the battle is only watched': () => { const s = post({ purpose: 'watch', task: undefined }); s.put('nailer', 1, 30, 0, { still: true }); return scan(s) },
  'it is a task that is still locked': () => { const s = post({ trial: true }); s.put('nailer', 1, 30, 0, { still: true }); return scan(s) },
})

pair('A22', [
  () => { const s = stage(); s.built('armory', 1, 'advice'); assert.ok(!s.earned('A22')); out(s, 'rocketeer'); return s },
  // Whoever finds out by himself what the radar would say has followed it as well.
  () => { const { s, camp } = giant(); s.give({ k: 'retool', s: camp.id, crew: 1 }).run(5); assert.ok(!s.earned('A22')); out(s, 'sniper'); return s },
], {
  'it was no advice': () => { const s = stage(); s.built('armory', 1); out(s, 'rocketeer'); return s },
  'the aide has done it': () => { const { s, camp } = giant(); s.give({ k: 'retool', s: camp.id, crew: 1 }, 'aide'); out(s, 'sniper'); return s },
  'the camp is still changing over': () => { const { s, camp } = giant(); return s.give({ k: 'retool', s: camp.id, crew: 1 }).run(4.9) },
  'the player has thought better of it': () => { const { s, camp } = giant(); s.give({ k: 'retool', s: camp.id, crew: 1 }).run(3).give({ k: 'retool', s: camp.id, crew: 0 }); out(s, 'trooper'); return s.run(6) },
  'the camp is sold before anybody has come out': () => { const s = stage(); return s.give({ k: 'sell', s: s.built('armory', 1, 'advice').id }).run(8) },
  'the camp is lost before anybody has come out': () => { const s = stage(); s.battle.batter(s.built('armory', 1, 'advice'), 1e9, 1); return s.run(8) },
})

pair('A23', [
  () => { const { s, crane, sniper } = changed(); s.strike(crane, sniper, 1).run(STEP); assert.ok(!s.earned('A23')); s.kill(crane, sniper); assert.ok(s.has('answers', 'human')); return s },
  () => changed('advice').s && (() => { const { s, crane, sniper } = changed('advice'); return again(s).kill(crane, sniper) })(),
], {
  'somebody who had come out before the change has done it': () => { const { s, camp, crane } = giant(), old = s.army(0, 'trooper')[0]; s.give({ k: 'retool', s: camp.id, crew: 1 }); out(s, 'sniper'); return s.kill(crane, old) },
  'the sniper has come from somewhere else': () => { const { s, crane } = changed(); return s.kill(crane, s.put('sniper', 0, 0)) },
  'the report had not shown that enemy': () => { const { s, sniper } = changed(); return s.kill(s.put('hacker', 1, 20), sniper) },
  'the aide has changed the camp': () => { const { s, crane, sniper } = changed('aide'); return s.kill(crane, sniper) },
  'the change is not finished': () => { const { s, camp, crane } = giant(); s.give({ k: 'retool', s: camp.id, crew: 1 }).run(4.8); return s.kill(crane, s.army(0, 'trooper')[0]) },
  'the enemy has come over to our side before he falls': () => { const { s, crane, sniper } = changed(); s.strike(crane, sniper, 1); s.crowd.defect(crane, 0, 0); return s.kill(crane, s.put('nailer', 1, 20)) },
  'the radar had advised something else': () => {
    // Snipers are no answer to saws, whatever they may hit.
    const s = post(), camp = s.built('barracks'), crane = s.put('crane', 1, 30, 0, { still: true }); s.row(40, 'saw', 1, 34, .8, { still: true }); scan(s)
    assert.ok(!advise(s.battle, 0, s.battle.sides[0].report!.mix).some(o => o.struct === camp.id && o.crew === 1))
    s.give({ k: 'retool', s: camp.id, crew: 1 }); return s.kill(crane, out(s, 'sniper'))
  },
})

/** After a giant has been answered, shooters come, and a second camp changes over to hammers. */
const twice = (second: 'nailer' | 'crane') => {
  const { s, crane, sniper } = changed(), camp = s.built('armory', second === 'nailer' ? 1 : 0)
  s.kill(crane, sniper); s.army(0).forEach(i => s.crowd.remove(i))
  const foes = s.row(second === 'nailer' ? 12 : 1, second, 1, 30, 1, { still: true })
  scan(s).give({ k: 'retool', s: camp.id, crew: second === 'nailer' ? 0 : 1 })
  return { s, foe: foes[0], own: out(s, second === 'nailer' ? 'hammer' : 'rocketeer') }
}
pair('A24', () => { const { s, foe, own } = twice('nailer'); assert.equal(s.best('A24'), 1); return again(s).kill(foe, own) }, {
  'the second change has not struck anybody yet': () => twice('nailer').s,
  'both were meant for the same main force': () => { const { s, foe, own } = twice('crane'); return s.kill(foe, own) },
  'the second one fells somebody who is not their main force': () => { const { s, own } = twice('nailer'); return s.kill(s.put('hacker', 1, 20), own) },
})

/** The enemy has one camp of riflemen, and a forecast of it is in. Our rocketeers would be no match for them, hammers are. */
const forecast = (known = true, crew = 1) => {
  const s = post({ theirs: { ready: [{ role: 'line', crew: 'nailers' }], pace: .05 } }), camp = s.built('armory', crew), theirs = s.house('line', 1)
  if (known) study(s, 'h-forecast')
  theirs.clock = 0; theirs.batch = 0
  return { s: scan(s), camp, theirs }
}
pair('A25', [
  () => { const { s, camp } = forecast(); s.give({ k: 'retool', s: camp.id, crew: 0 }).run(4.9); assert.ok(!s.earned('A25')); return s.run(.2) },
  () => { const { s, camp } = forecast(); return again(s.give({ k: 'retool', s: camp.id, crew: 0 }).run(2)).run(3.1) },
], {
  'they march a moment before the camp is ready': () => { const { s, camp, theirs } = forecast(); s.give({ k: 'retool', s: camp.id, crew: 0 }).run(4); theirs.clock = 1e3; return s.run(2) },
  'nobody has studied forecasts': () => { const { s, camp } = forecast(false); return s.give({ k: 'retool', s: camp.id, crew: 0 }).run(5.1) },
  'the new squad is no answer to theirs': () => { const { s, camp } = forecast(true, 0); return s.give({ k: 'retool', s: camp.id, crew: 1 }).run(5.1) },
  'their camp is gone by then': () => { const { s, camp, theirs } = forecast(); s.give({ k: 'retool', s: camp.id, crew: 0 }).run(4); s.battle.batter(theirs, 1e9, 0); return s.run(2) },
  'they have changed their mind': () => { const { s, camp, theirs } = forecast(); s.give({ k: 'retool', s: camp.id, crew: 0 }).run(4); assert.equal(s.battle.retool(theirs, 1), null); return s.run(2) },
  'the order was given before the forecast was there': () => {
    const s = post({ theirs: { ready: [{ role: 'line', crew: 'nailers' }], pace: .05 } }), camp = s.built('armory', 1)
    study(s.run(5), 'h-forecast'); s.until(() => s.house('radar').clock > 12, 16)
    return scan(s.give({ k: 'retool', s: camp.id, crew: 0 })).run(4)
  },
})

const fast = () => { const s = study(post(), 'h-sweep'); return scan(s) }
pair('A26', () => { const s = scan(fast()); assert.ok(!s.earned('A26')); s.run(6.9); assert.ok(!s.earned('A26')); return again(s).run(.2) }, {
  'only one round has been a fast one': () => scan(fast()).run(6.9),
  'nobody has studied fast sweeps': () => scan(post(), 4),
  'the radar is sold and built anew between the two': () => { const s = scan(fast()); s.give({ k: 'sell', s: s.house('radar').id }).built('radar'); return scan(s) },
})

pair('A27', () => { const s = study(post(), 'h-sweep'), shade = s.put('shade', 1, 30, 0, { still: true }); assert.ok(s.crowd.unseen(shade)); return scan(s, 2) }, {
  'the ring of a slow sweep shows nobody': () => { const s = post(); s.put('shade', 1, 30, 0, { still: true }); return scan(s, 2) },
  'nobody hides': () => { const s = study(post(), 'h-sweep'); s.put('nailer', 1, 30, 0, { still: true }); return scan(s, 2) },
  'he falls before the ring has reached him': () => { const s = scan(study(post(), 'h-sweep')), shade = s.put('shade', 1, 50, 0, { still: true }), own = s.put('trooper', 0, 0); s.run(.3).kill(shade, own); return scan(s) },
  'it is one of ours, and the sweep is theirs': () => {
    const s = stage({ races: ['dark', 'human'], theirs: { ready: [RADAR] } }); s.battle.sides[1].sees.add('sweep')
    const shade = s.put('shade', 0, 0, 0, { still: true }); s.run(8); assert.ok(!s.crowd.unseen(shade)); return s
  },
})

pair('A28', () => { const s = study(post(), 'h-mark'); s.row(10, 'nailer', 1, 30, 1, { still: true }); assert.ok(!s.earned('A28')); return scan(s) }, {
  'nobody has studied marks': () => { const s = post(); s.row(10, 'nailer', 1, 30, 1, { still: true }); return scan(s) },
  'there is nobody to mark': () => scan(study(post(), 'h-mark')),
  'the next round is not over yet': () => { const s = scan(study(post(), 'h-mark')); s.row(10, 'nailer', 1, 30, 1, { still: true }); return s.run(13.5) },
})

const marked = () => { const s = post(); s.battle.sides[0].sees.add('mark'); const foes = s.row(12, 'nailer', 1, 30, 1, { still: true }), own = s.put('hammer', 0, 0, 0, { still: true }); return { s: scan(s), foes, own } }
pair('A29', () => { const { s, foes, own } = marked(); for (const foe of foes.slice(0, 9)) s.kill(foe, own); assert.ok(!s.earned('A29')); assert.equal(s.best('A29'), 9); return again(s).kill(foes[9], own) }, {
  'nine of them and somebody else': () => { const { s, foes, own } = marked(); for (const foe of [...foes.slice(0, 9), s.put('magnet', 1, 20)]) s.kill(foe, own); return s },
  'the mark has moved on in between': () => {
    const { s, foes, own } = marked()
    for (const foe of foes.slice(0, 5)) s.kill(foe, own)
    const saws = s.row(12, 'saw', 1, 36, 1, { still: true }); scan(s); assert.equal(s.battle.sides[0].quarry, 'breaker')
    for (const saw of saws) s.crowd.remove(saw)
    const more = s.row(4, 'nailer', 1, 33, 1, { still: true }); scan(s); assert.equal(s.battle.sides[0].quarry, 'shooter')
    for (const foe of [...foes.slice(5, 10), ...more.slice(0, 4)]) s.kill(foe, own)
    return s
  },
  'the radar is lost after nine': () => { const { s, foes, own } = marked(); for (const foe of foes.slice(0, 9)) s.kill(foe, own); s.battle.batter(s.house('radar'), 1e9, 1); return s.kill(foes[9], own) },
  'the tenth falls to somebody of nobody’s side': () => { const { s, foes, own } = marked(); for (const foe of foes.slice(0, 9)) s.kill(foe, own); return s.kill(foes[9], s.put('merc', 2, 26, 0, { duty: GUARD, post: 0 })) },
  'the tenth has come over before he falls': () => { const { s, foes, own } = marked(); for (const foe of foes.slice(0, 9)) s.kill(foe, own); s.crowd.defect(foes[9], 0, 0); return s.kill(foes[9], s.put('saw', 1, 26)) },
})

pair('A30', () => { const s = study(study(study(post(), 'h-forecast'), 'h-sweep'), 'h-mark'); assert.ok(!s.earned('A30')); return scan(s) }, {
  'one study is missing': () => scan(study(study(post(), 'h-forecast'), 'h-sweep'), 2),
  'no round has been completed since the third': () => study(study(study(post(), 'h-forecast'), 'h-sweep'), 'h-mark'),
})

pair('A31', () => { const s = post(); s.battle.batter(s.house('radar'), 1e9, 1); s.run(STEP).built('radar'); s.run(13.8); assert.ok(!s.earned('A31')); return again(s).run(.4) }, {
  'the first one was sold': () => { const s = post(); s.give({ k: 'sell', s: s.house('radar').id }).built('radar'); return scan(s) },
  'the new one has not completed a round': () => { const s = post(); s.battle.batter(s.house('radar'), 1e9, 1); s.run(STEP).built('radar'); return s.run(13.8) },
  'nobody has built a new one, and only the enemy has a radar': () => { const s = post({ theirs: { ready: [RADAR] } }); s.battle.batter(s.house('radar'), 1e9, 1); return s.run(30) },
  'something else was lost': () => { const s = post(); s.battle.batter(s.built('barracks'), 1e9, 1); return scan(s.run(STEP)) },
})

pair('A32', () => { const s = stage(); s.kill(s.put('hacker', 1, 20), s.put('trooper', 0, 0)).kill(s.put('nailer', 1, 20), s.put('hammer', 0, 0)); assert.ok(!s.earned('A32')); const t = again(s); return t.kill(t.put('crane', 1, 20), t.put('sniper', 0, 0)) }, {
  'the third one is of a kind that has done it already': () => { const s = stage(); return s.kill(s.put('hacker', 1, 20), s.put('trooper', 0, 0)).kill(s.put('nailer', 1, 20), s.put('hammer', 0, 0)).kill(s.put('stasis', 1, 20), s.put('trooper', 0, 0)) },
  'the third one is not good against whom it beats': () => { const s = stage(); return s.kill(s.put('hacker', 1, 20), s.put('trooper', 0, 0)).kill(s.put('nailer', 1, 20), s.put('hammer', 0, 0)).kill(s.put('crane', 1, 20), s.put('aegis', 0, 0)) },
  'the third one is a guest': () => { const s = stage(); return s.kill(s.put('hacker', 1, 20), s.put('trooper', 0, 0)).kill(s.put('nailer', 1, 20), s.put('hammer', 0, 0)).kill(s.put('hacker', 1, 20), s.put('archer', 0, 0)) },
})

/** Six darts have been reported, and flak has been put up against them. */
const flak = () => { const s = post(), darts = s.row(6, 'dart', 1, 30, 2, { still: true }); scan(s); return { s, darts, gun: s.built('flak') } }
pair('A33', [
  () => { const { s, darts, gun } = flak(); for (const dart of darts.slice(0, 4)) s.shoot(dart, gun); assert.ok(!s.earned('A33')); const t = again(s); return t.shoot(darts[4], t.house('flak')) },
  () => { const s = post(), camp = s.built('armory'), darts = s.row(6, 'dart', 1, 30, 2, { still: true }); scan(s).give({ k: 'retool', s: camp.id, crew: 1 }, 'aide'); const own = out(s, 'rocketeer'); for (const dart of darts.slice(0, 5)) s.kill(dart, own); return s },
], {
  'only four': () => { const { s, darts, gun } = flak(); for (const dart of darts.slice(0, 4)) s.shoot(dart, gun); return s },
  'the fifth does not fly': () => { const { s, darts, gun } = flak(); for (const dart of darts.slice(0, 4)) s.shoot(dart, gun); return s.shoot(s.put('nailer', 1, 20), gun) },
  'the flak had been there before the report': () => { const s = post(), gun = s.built('flak'), darts = s.row(6, 'dart', 1, 30, 2, { still: true }); scan(s); for (const dart of darts) s.shoot(dart, gun); return s },
  'others bring them down': () => { const { s, darts } = flak(), own = s.put('trooper', 0, 0); for (const dart of darts) s.kill(dart, own); return s },
})

/** The aide looks after the squads from the start, and the player takes that back in the middle of the battle. */
const taken = ({ back = true, by = 'player' as Hand, before = false, struck = true } = {}) => {
  const s = post({ duties: { ...NONE, crews: true } })
  s.run(1)
  if (back && !before) s.give({ k: 'duty', duties: NONE })
  // Whatever he would like to do himself, he is not to get in the way here.
  s.session.aide.duties.crews = false
  const camp = s.built('barracks'), crane = s.put('crane', 1, 30, 0, { still: true })
  scan(s).give({ k: 'retool', s: camp.id, crew: 1 }, by)
  const sniper = out(s, 'sniper')
  if (before) s.give({ k: 'duty', duties: NONE })
  return struck ? s.kill(crane, sniper) : s
}
pair('A34', () => { const s = taken(); assert.ok(!s.earned('A34')); return again(s).win() }, {
  'the battle is lost': () => taken().lose(),
  'the aide still had the squads in hand': () => taken({ back: false }).win(),
  'the change was his': () => taken({ by: 'aide' }).win(),
  'nothing had ever been handed over': () => { const { s, crane, sniper } = changed(); return s.kill(crane, sniper).give({ k: 'duty', duties: NONE }).win() },
  'it was changed before, and taken back only afterwards': () => taken({ before: true }).win(),
  'nobody has struck the giant': () => taken({ struck: false }).win(),
})

test('a change that is taken back leaves nothing behind in the books, and the report never speaks of it', () => {
  const { s, camp } = giant(), { ledger, battle } = s, before = ledger.answers.length
  s.give({ k: 'retool', s: camp.id, crew: 1 }).run(3); assert.equal(ledger.answers.length, before + 1)
  s.give({ k: 'retool', s: camp.id, crew: 0 }).run(6); assert.equal(ledger.answers.length, before); assert.equal(camp.crew, 0)
  battle.decide(1); assert.deepEqual(chainsOf(s.session), [])
  // Soldiers point at answers by their number: one that has sent somebody stays, also when a later change of the same camp is taken back.
  const { s: t, camp: other } = giant(); t.give({ k: 'retool', s: other.id, crew: 1 }); const own = out(t, 'sniper'), [kept] = t.ledger.answers.slice(-1)
  t.give({ k: 'retool', s: other.id, crew: 0 }).run(2).give({ k: 'retool', s: other.id, crew: 1 }).run(1)
  assert.equal(t.ledger.answers.at(-1), kept); assert.ok(kept.ready >= 0 && kept.sent > 0); assert.equal(t.ledger.answers[t.ledger.part[own] - 1], kept)
})
