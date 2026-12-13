import test from 'node:test'
import assert from 'node:assert/strict'
import { openings } from './mistvale-openings.mjs'

for (const file of ['campaign','atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV

function replay(s, steps = []) {
  const orders = {style:'balanced',focus:0,heroMode:'full'}
  const label = 'Chapter ' + (s.chapter+1)
  for (let i=0; i<900 && s.phase==='playing'; i++) {
    const act = steps[i] ?? M.ai(s,s.side ? undefined : orders)
    assert.ok(M.act(s,act),label + ' rejected ' + JSON.stringify(act))
    assert.ok(M.valid(s),label + ' invalid after ' + JSON.stringify(act))
  }
  assert.equal(s.phase,'won',label + ' round ' + s.round + ' ' + s.reason)
  assert.ok(s.round <= M.mapOf(s).limit)
  assert.equal(s.reason,M.mapOf(s).mission)
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
}

test('all twelve current chapters have a hard victory route with the base company', t => {
  // These are solvability witnesses, selected for successful runs. Use the
  // unfiltered simulation batch, not these seeds, to compare difficulties.
  const seeds = [2026,2026,2026,2031,2028,2026,2026,2026,2027,2031,2027,2027]
  for (const [index,seed] of seeds.entries()) {
    const s = M.startClassic(index,2,seed)
    replay(s,openings[index+1])
    t.diagnostic(M.mapOf(s).title.en+' '+seed+' won on turn '+s.round)
  }
})

for (const [difficulty,seed] of [[1,2027],[2,2026]]) {
  const label = difficulty===1 ? 'standard autopilot' : 'hard with planned openings'
  test('a continuous campaign carries the lord, veterans and gear to the court on '+label, () => {
    let party = [], bag = {}
    for (const [i,map] of M.chapters.entries()) {
      const s = M.startClassic(i,difficulty,seed,party,bag)
      assert.equal(M.mapOf(s),M.classicMap(map,i,difficulty))
      assert.deepEqual(s.bag,bag)
      const incoming = s.units.slice(map.spawns.length)
      assert.equal(incoming.length,Math.max(0,party.length-1))
      if (i) assert.deepEqual(M.veterans(s,incoming.map(u=>u.id)),party)
      replay(s,difficulty===2 ? openings[i+1] : [])
      const escort = s.units.filter(u => !u.side && u.type!=='leader')
        .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2)
      party = M.veterans(s,escort.map(u=>u.id))
      bag = M.carryItems(s)
    }
    assert.ok(party[0].hero.level>1)
  })
}
