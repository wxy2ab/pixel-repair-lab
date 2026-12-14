import assert from 'node:assert/strict'
import test from 'node:test'

for (const name of ['campaign','tide-early','tide-middle','tide-finale','atlas-v2','legacy',
  'units','creatures','abilities','heroes','studies','hero-ai','items','scenarios','expeditions',
  'puzzles','economy','tactics','engine','operations','tide','tide-ai','wild','missions','stories','library']) {
  await import('../games/mistvale/'+name+'.js')
}
const M = globalThis.MV
const move = (id,x,y) => ({kind:'move',id,x,y})
const equip = (id,item) => ({kind:'equip',id,item})
const build = type => ({kind:'economy',op:'build',type})
const strike = (id,target) => ({kind:'attack',id,target,attack:0})
const byId = (s,id) => s.units.find(u=>u.id===id)
const orders = {style:'balanced',focus:0,heroMode:'full'}

// Only the opening differs. No imports, artificial resources, state edits,
// disabled opponents or scripted dice. Both routes can recover after a mistake.
function act(s,action) {
  assert.ok(M.act(s,action),'Rejected '+JSON.stringify(action))
  assert.ok(M.valid(s),'Invalid save after '+JSON.stringify(action))
}
function replay(chapter,seed,steps) {
  const s = M.startTide(chapter-1,1,seed)
  for (const step of steps) act(s,step)
  const opening = structuredClone(s)
  const history = []
  for (let i=0; i<900 && s.phase==='playing'; i++) {
    const command = M.ai(s,s.side ? undefined : orders)
    if (command.kind==='end' && s.side) history.push({round:s.round,...s.tide})
    act(s,command)
  }
  assert.notEqual(s.phase,'playing')
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))))
  return {opening,history,end:s}
}
function trials(t,chapter,rush,plan) {
  const games = [2026,2027,2028,2029,2030].map(seed =>
    [replay(chapter,seed,rush),replay(chapter,seed,plan)])
  const wins = i => games.filter(pair=>pair[i].end.phase==='won').length
  t.diagnostic('Five matched starts. Rush '+wins(0)+', planned '+wins(1))
  assert.ok(wins(1)>=3,'The safer opening should work on several seeds')
  assert.ok(wins(1)>wins(0),'The safer opening should beat a direct rush')
  return games
}

test('V · split the surface and mine crews and send the boots into the east shaft',t=>{
  const games = trials(t,5,
    [move(2,9,3),move(3,8,10),move(4,8,7),move(5,7,6)],
    [move(5,5,8),equip(12,'boots'),move(4,8,10),equip(4,'prism'),move(2,9,3),
      move(3,7,11),move(12,16,8),move(13,8,5),move(6,7,4)])
  for (const [,b] of games) {
    assert.equal(byId(b.opening,12).z,1)
    assert.equal(byId(b.opening,12).gear,'boots')
    assert.equal(b.opening.villages['9,3'],0)
    assert.deepEqual(b.opening.tide,{proof:0,charts:0})
    // Evidence alone never settles a chart. Each certified pair stays done.
    let verified = 0
    for (const {proof,charts} of [...b.history,b.end.tide]) {
      assert.equal(charts&proof,charts)
      assert.equal(charts&verified,verified)
      verified = charts
    }
    if (b.end.phase==='won') assert.equal(verified,3)
  }
})

test('VI · split the crews between wood, stone and iron before investing in the dikes',t=>{
  const games = trials(t,6,
    [move(2,12,11),move(3,16,10),move(4,15,11),move(8,14,9)],
    [move(2,10,13),move(2,9,12),move(3,20,13),move(6,21,12),move(4,15,11),
      move(8,14,13),equip(3,'prism'),equip(5,'bell'),build('mill'),build('quarry'),
      move(3,23,11),strike(3,13),move(5,14,12)])
  for (const [a,b] of games) {
    const production = M.economy.production(b.opening,0)
    assert.deepEqual([production.wood,production.stone,production.metal],[7,7,2])
    assert.ok(M.economy.production(a.opening,0).stone < production.stone)
    if (b.end.phase!=='won') continue
    assert.equal(b.end.round%2,0)
    assert.equal(b.end.tide.wall,2)
    assert.equal(b.history.at(-2).wall,1)
    assert.equal(b.history.at(-1).wall,1)
    assert.ok(M.capitalLevel(b.end,0)>=3)
    assert.ok(M.mapOf(b.end).landmarks.filter(p=>
      b.end.villages[M.villageKey(p)]===0 && M.fortLevel(b.end,p)>=2).length>=2)
  }
})

test('VII · a prism protects the east flank while a march to the jetty leaves the rear open',t=>{
  const games = trials(t,7,
    [move(2,9,6),move(3,9,4),move(4,9,8),move(5,10,7),move(6,8,6)],
    [move(2,5,10),equip(2,'cloak'),move(3,12,10),equip(3,'prism'),move(3,14,10),move(6,5,9)])
  for (const [a,b] of games) {
    assert.equal(a.opening.tide.lights,5)
    assert.equal(M.lampPlan(a.opening.tide.lights).length,2)
    assert.equal(b.opening.tide.lights,7)
    assert.deepEqual(M.lampPlan(b.opening.tide.lights),[3])
    assert.equal(byId(b.opening,3).mp,2)
    if (b.end.phase==='won') assert.deepEqual(b.end.tide,{lights:15,answer:1})
  }
})

test('VIII · a covered lift and a ridge shot protect the bell carrier on the return voyage',t=>{
  const games = trials(t,8,
    [move(11,8,6),move(12,8,7),move(13,8,9),move(2,11,8),move(3,12,9)],
    [move(5,7,11),equip(13,'boots'),move(3,10,10),equip(3,'prism'),move(3,11,9),
      strike(3,10),move(11,8,8),strike(11,14),move(12,9,8),equip(12,'bell')])
  for (const [,b] of games) {
    const archer = byId(b.opening,11)
    assert.equal(M.atLayer(b.opening,archer.z).tiles[archer.y][archer.x],'h')
    assert.equal(byId(b.opening,13).gear,'boots')
    if (b.end.phase!=='won') continue
    const courier = byId(b.end,b.end.tide.carrier)
    assert.ok(b.history.some(turn=>turn.carrier===courier.id))
    assert.equal(M.villageKey(courier),'7,13')
    assert.equal(b.end.villages['12,8'],0)
  }
})
