import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','tide-early','atlas-v2','legacy','units','creatures','abilities','heroes','studies','hero-ai',
  'items','scenarios','expeditions','puzzles','economy','tactics','engine','operations','tide','tide-ai','wild','missions','stories','library']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
const move = (id,x,y) => ({kind:'move',id,x,y})
const equip = (id,item) => ({kind:'equip',id,item})
const orders = {style:'balanced',focus:0,heroMode:'full'}

// Each opening ends before the first enemy reply. The armies, supplies,
// combat RNG and AI settings for the remainder of a pair are identical.
const openings = [
  {
    title:'I — protect the north swimmer and heal the party instead of racing into the crossfire',
    direct:[move(2,9,2),move(4,10,5),move(5,7,3),move(3,8,6),move(1,8,5)],
    plan:[move(2,5,3),equip(2,'cloak'),move(3,3,9),equip(3,'bell'),move(3,7,9),move(5,6,3)],
  },
  {
    title:'II — use the ebb for supplies and delay capturing the western sluice',
    direct:[move(3,4,6),move(4,14,6),move(2,9,8)],
    plan:[move(2,9,9),equip(2,'bell'),move(2,9,8),move(3,5,9),equip(3,'cloak'),
      move(4,13,9),equip(4,'prism'),move(4,14,6)],
  },
  {
    title:'III — give the relay team boots and shield the carrier before collecting the dispatch',
    direct:[move(2,6,7)],
    plan:[move(4,5,7),equip(6,'boots'),move(4,6,8),equip(2,'cloak'),move(2,6,7)],
  },
  {
    title:'IV — secure southern income and outfit both wings before the shipyard fight',
    direct:[move(2,8,5),move(5,8,6),move(3,8,11),move(4,7,11)],
    plan:[move(2,8,5),move(8,6,7),equip(5,'prism'),move(4,7,13),equip(4,'boots'),
      move(3,8,11),move(7,5,15)],
  },
]

function act(s, command) {
  assert.ok(M.act(s,command), 'Rejected ' + JSON.stringify(command))
  assert.ok(M.valid(s), 'Broken save after ' + JSON.stringify(command))
}

function replay(index,seed,opening) {
  const s = M.startTide(index,1,seed)
  for (const command of opening) act(s,command)
  assert.equal(s.round,1)
  assert.equal(s.side,0)
  let firstCourier=s.tide.carrier, handoff=false
  for (let i=0; i<700 && s.phase==='playing'; i++) {
    act(s,M.ai(s,s.side ? undefined : orders))
    if (index===2) {
      if (s.tide.letter===1) firstCourier=s.tide.carrier
      if (s.tide.letter===2) {
        assert.notEqual(s.tide.carrier,firstCourier)
        handoff=true
      }
    }
  }
  assert.notEqual(s.phase,'playing')
  if (s.phase==='won') {
    assert.equal(s.reason,'tide')
    if (index===0) assert.deepEqual(s.tide.boats,[-1,-1])
    if (index===1) {
      assert.equal(s.tide.locks,2)
      assert.equal(s.round%2,0)
      assert.ok(s.round>=4)
      assert.ok(M.mapOf(s).landmarks.every((p,i)=>M.tideDone(s,i)))
    }
    if (index===2) assert.ok(handoff)
    if (index===3) assert.ok(s.tide.ships[0]>=12)
  }
  return s.phase==='won'
}

for (const [index,{title,direct,plan}] of openings.entries()) {
  test(title, t => {
    const seeds=[2026,2027,2028,2029,2030]
    const wins = orders => seeds.filter(seed=>replay(index,seed,orders)).length
    const rushed=wins(direct), prepared=wins(plan)
    t.diagnostic('Wins in five paired starts. Direct '+rushed+', prepared '+prepared)
    assert.ok(prepared>=3)
    assert.ok(prepared>rushed)
  })
}

test('IV — ignoring both occupied rivals lets them launch their fleet before timeout', () => {
  const s=M.startTide(3,1,2026)
  // Pass on both sides. Even with no mobile pressure, two enemy yards
  // produce sixteen rams before a player who stays at home can respond.
  for (let i=0; i<16; i++) act(s,{kind:'end'})
  assert.deepEqual(s.tide.ships,[0,16])
  assert.equal(s.phase,'lost')
  assert.equal(s.reason,'fleet')
  assert.ok(s.round<M.mapOf(s).limit)
})
