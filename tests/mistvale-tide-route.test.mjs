import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','tide-early','tide-middle','tide-finale','atlas-v2','legacy','units','creatures',
  'abilities','heroes','studies','hero-ai','items','scenarios','expeditions','puzzles','economy','tactics',
  'engine','operations','tide','tide-ai','wild','missions','stories','library']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV

// These opening orders match the prepared routes from the first two acts.
// From night IX the party relies entirely on its accumulated strength and AI.
const move = (id,x,y) => ({kind:'move',id,x,y})
const equip = (id,item) => ({kind:'equip',id,item})
const build = type => ({kind:'economy',op:'build',type})
const strike = (id,target) => ({kind:'attack',id,target,attack:0})
const plans = [
  [move(2,5,3),equip(2,'cloak'),move(3,3,9),equip(3,'bell'),move(3,7,9),move(5,6,3)],
  [move(2,9,9),equip(2,'bell'),move(2,9,8),move(3,5,9),equip(3,'cloak'),
    move(4,13,9),equip(4,'prism'),move(4,14,6)],
  [move(4,5,7),equip(6,'boots'),move(4,6,8),equip(2,'cloak'),move(2,6,7)],
  [move(2,8,5),move(8,6,7),equip(5,'prism'),move(4,7,13),equip(4,'boots'),
    move(3,8,11),move(7,5,15)],
  [move(5,5,8),equip(12,'boots'),move(4,8,10),equip(4,'prism'),move(2,9,3),
    move(3,7,11),move(12,16,8),move(13,8,5)],
  [move(2,10,13),move(2,9,12),move(3,20,13),move(6,21,12),move(4,15,11),
    move(8,14,13),equip(3,'prism'),equip(5,'bell'),build('mill'),build('quarry'),
    move(3,23,11),strike(3,13),move(5,14,12)],
  [move(2,5,10),equip(2,'cloak'),move(3,12,10),equip(3,'prism'),move(3,14,10)],
  [move(5,7,11),equip(13,'boots'),move(3,10,10),equip(3,'prism'),move(3,11,9),
    strike(3,10),move(11,8,8),strike(11,14),move(12,9,8),equip(12,'bell')],
]

const orders = {style:'balanced',focus:0,heroMode:'full'}
function restore(s) {
  const saved = JSON.parse(JSON.stringify(s))
  assert.ok(M.valid(saved))
  assert.equal(M.mapOf(saved),M.classicMap(M.tideChapters[s.chapter],s.chapter,M.difficultyOf(s)))
  return saved
}

const campaigns=[
  {name:'Standard',difficulty:1,seeds:[2027,2026,2026,2026,2026,2026,2026,2026,2026,2026,2028,2026]},
  {name:'Hard',difficulty:2,seeds:[2029,2026,2026,2026,2028,2027,2029,2027,2027,2026,2026,2027]},
]
for(const {name,difficulty,seeds} of campaigns)test(name+' — twelve continuous nights with real saves and returning veterans', t => {
  assert.equal(M.tideChapters.length,12)
  let party = [], bag = {}, rounds = 0
  for (const [i,map] of M.tideChapters.entries()) {
    const label = 'Night '+(i+1)+' '+map.title.en
    let s = restore(M.startTide(i,difficulty,seeds[i],party,bag))
    assert.equal(M.difficultyOf(s),difficulty)
    const incoming = s.units.slice(map.spawns.length)
    assert.equal(incoming.length,Math.max(0,party.length-1))
    if (i) assert.deepEqual(M.veterans(s,incoming.map(u=>u.id)),party)
    assert.deepEqual(s.bag,bag)
    const lord = s.units.find(u=>!u.side && u.type==='leader')
    assert.ok(lord.tideLord)
    assert.equal(M.clanOf(lord),4)
    assert.equal(M.heroInfo(lord).id,'regent')
    assert.deepEqual(M.heroInfo(lord).name,{zh:'澜汐',en:'Lansi'})

    for (let n=0; n<900 && s.phase==='playing'; n++) {
      const command = plans[i]?.[n] ?? M.ai(s,s.side ? undefined : orders)
      assert.ok(M.act(s,command),label+' rejected '+JSON.stringify(command))
      assert.ok(M.valid(s),label+' invalid after '+JSON.stringify(command))
      // Continue playing the deserialized state after the rival's reply.
      if (command.kind==='end' && !s.side) s=restore(s)
    }
    s=restore(s)
    assert.equal(s.phase,'won',label+' round '+s.round+' '+s.reason)
    assert.equal(s.reason,'tide')
    assert.ok(s.round<=M.mapOf(s).limit)
    rounds+=s.round
    const escort = s.units.filter(u=>!u.side && u.type!=='leader')
      .sort((a,b)=>(b.hero?.level??0)-(a.hero?.level??0)||b.branch-a.branch||b.xp-a.xp).slice(0,2)
    party=M.veterans(s,escort.map(u=>u.id))
    bag=M.carryItems(s)
    t.diagnostic(label+' won on turn '+s.round+'. Lord level '+party[0].hero.level)
  }
  assert.ok(party[0].hero.level>1)
  assert.ok(Object.keys(bag).length)
  t.diagnostic('Campaign rounds '+rounds)
})
