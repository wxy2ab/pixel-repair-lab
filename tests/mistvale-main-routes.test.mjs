import test from 'node:test'
import assert from 'node:assert/strict'
import { openings } from './mistvale-openings.mjs'

for (const file of ['campaign','atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
const move=(id,x,y)=>({kind:'move',id,x,y})
// Independent Hard starts have no veteran screen. Split the escort, fire
// from the water, promote a guard and let the first port pay for its market.
const hardStarts={
  ...openings,
  4:[...openings[4],move(4,11,10)],
  5:[...openings[5],move(2,10,8)],
  8:[move(10,7,9),{kind:'use',id:9,item:'medal'}],
  9:openings[9].filter(a=>a.kind!=='economy'),
  10:[move(1,14,10),move(10,16,11),{kind:'use',id:11,item:'medal'}],
}
const campaignStarts={
  ...openings,
  // Use the carried cloak on the courier. The stag archer can go north
  // to cover the second stamp instead of detouring for a second cloak.
  4:[{kind:'equip',id:2,item:'cloak'},move(2,6,9),move(4,7,5)],
  // A veteran pack can arm the miner and send the rider to the northern fork.
  12:[{kind:'equip',id:4,item:'prism'},{kind:'equip',id:2,item:'boots'}],
}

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
  const seeds = [2026,2026,2027,2035,2027,2027,2026,2026,2026,2026,2026,2030]
  for (const [index,seed] of seeds.entries()) {
    const s = M.startClassic(index,2,seed)
    replay(s,hardStarts[index+1])
    t.diagnostic(M.mapOf(s).title.en+' '+seed+' won on turn '+s.round)
  }
})

// A new map has its own RNG stream. Carry every surviving veteran and item
// through these recorded victories without retrying a chapter during the test.
for (const [difficulty,seeds] of [
  [1,[2030,2030,2030,2030,2030,2030,2030,2030,2030,2030,2026,2030]],
  [2,[2026,2026,2026,2028,2026,2026,2026,2026,2026,2026,2026,2026]],
]) {
  const label = difficulty===1 ? 'standard autopilot' : 'hard with planned openings'
  test('a continuous campaign carries the lord, veterans and gear to the court on '+label, () => {
    let party = [], bag = {}
    for (const [i,map] of M.chapters.entries()) {
      const s = M.startClassic(i,difficulty,seeds[i],party,bag)
      assert.equal(M.mapOf(s),M.classicMap(map,i,difficulty))
      assert.deepEqual(s.bag,bag)
      const incoming = s.units.slice(map.spawns.length)
      assert.equal(incoming.length,Math.max(0,party.length-1))
      if (i) assert.deepEqual(M.veterans(s,incoming.map(u=>u.id)),party)
      replay(s,difficulty===2 ? campaignStarts[i+1] : [])
      const escort = s.units.filter(u => !u.side && u.type!=='leader')
        .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2)
      party = M.veterans(s,escort.map(u=>u.id))
      bag = M.carryItems(s)
    }
    assert.ok(party[0].hero.level>1)
  })
}
