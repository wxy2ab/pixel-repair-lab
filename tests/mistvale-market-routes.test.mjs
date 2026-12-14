import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
const move = (id,x,y) => ({ kind:'move',id,x,y })
import { openings } from './mistvale-openings.mjs'
const orders = { style:'balanced', focus:0, heroMode:'full' }

// Compare legal openings on the same standard map without veterans, supplies
// from earlier maps or edits to either army. After the opening both armies
// use their regular AI, so even the comparison route can recover or win.
function play(s, command) {
  assert.ok(M.act(s,command), JSON.stringify(command))
  assert.ok(M.valid(s), 'Invalid save after ' + JSON.stringify(command))
}
function replay(chapter, seed, opening) {
  const s = M.startClassic(chapter - 1,1,seed)
  for (const command of opening) play(s,command)
  const start = structuredClone(s)
  for (let i = 0; i < 800 && s.phase === 'playing'; i++) play(s,M.ai(s,s.side ? undefined : orders))
  assert.notEqual(s.phase,'playing')
  return { start, end:s }
}
function pairs(t, chapter, direct, planned) {
  const games = [2026,2027,2029].map(seed => {
    const a = replay(chapter,seed,direct), b = replay(chapter,seed,planned)
    const outcome = s => s.phase + ' (' + s.reason + ', round ' + s.round + ')'
    t.diagnostic('Seed ' + seed + ', direct ' + outcome(a.end) + ', planned ' + outcome(b.end))
    return [a,b]
  })
  assert.ok(games.some(([,b]) => b.end.phase === 'won'), 'The opening must be playable through victory')
  return games
}

test('VI — taking both mines and the stone pit accelerates tier IV construction and casting', t => {
  const [purse,,,,bell,equipBell] = openings[6]
  // Commit the miner to the central road. Leaving him idle now lets the
  // deployment AI take the northern mine before the first turn ends.
  const games = pairs(t,6,[purse,move(2,11,8),bell,equipBell],openings[6])
  for (const [a,b] of games) {
    const output = s => M.economy.production(s,0)
    assert.equal(M.income(b.start) - M.income(a.start),8)
    assert.equal(output(b.start).stone - output(a.start).stone,3)
    assert.equal(output(b.start).metal - output(a.start).metal,2)
    if (b.end.phase === 'won') {
      assert.equal(M.capitalLevel(b.end),4)
      assert.ok(M.ecoCount(b.end,0) >= 5)
      assert.equal(b.end.firing,3)
    }
  }
  assert.ok(games.some(([a,b]) => b.end.phase === 'won' && (a.end.phase === 'lost' || b.end.round < a.end.round)))
})

test('IX — a shellback in boots and a cloaked falcon can sustain the trade route past the counterattack', t => {
  const games = pairs(t,9,openings[9].filter(a=>a.kind!=='equip'),openings[9])
  for (const [a,b] of games) {
    assert.equal(M.portYield(a.start,0),2)
    assert.equal(M.portYield(b.start,0),2)
    assert.equal(M.portYield(b.start,1),3)
    if (b.end.phase === 'won') {
      assert.ok(b.end.trade[0] >= 48)
      assert.ok(M.progress(b.end).current >= 5)
    }
  }
  assert.ok(games.some(([a,b]) => b.end.phase === 'won' && b.end.trade[1] < a.end.trade[1]))
})

test('XI — the western quarry still supplies a comeback after losing the first beacon', t => {
  const west = openings[11].slice(0,2), ridge = openings[11].slice(-4)
  const games = pairs(t,11,[...west,move(3,29,9),...ridge],openings[11])
  for (const [a,b] of games) {
    // The supply detour reaches the same post in time with a relic shard
    // and healing gear. Taking the direct route leaves them on the ground.
    assert.equal(M.income(a.start),M.income(b.start))
    assert.equal(M.fragments(b.start),M.fragments(a.start) + 1)
    assert.equal(b.start.units.find(u => u.id === 3).gear,'bell')
  }
  // The usual rider now holds West. Test the fallback separately by sending
  // it to reinforce the central ridge immediately after taking the quarry.
  // The relief bow holds the ridge directly beside the central guard,
  // within its screen as the western column breaks through.
  const fallback = replay(11,2026,[west[0],move(2,15,10),...openings[11].slice(2),move(4,18,8)]).end
  assert.equal(fallback.phase,'won')
  assert.equal(fallback.signals,0b110)
  assert.ok(M.ecoMarkers(fallback).some(p => p.kind === 'node' && p.type === 'stone' && p.x === 9 && p.side === 0),
    'Hold East and Center after West falls while retaining production behind the line')
})
