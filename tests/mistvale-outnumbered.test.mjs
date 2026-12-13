import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','units','items','abilities','heroes','studies','engine'])
  await import('../games/mistvale/'+name+'.js')

const M=globalThis.MV
// A short field engagement. Peaks seal off the two commanders required by
// the campaign format. Only the five troops in the valley can participate.
const tiles=[
  'mmmmkmmmm',
  'mmmmmmmmm',
  'm.......m',
  'm.......m',
  'm...h...m',
  'mwwwbwwwm',
  'mwwwbwwwm',
  'm.......m',
  'm.......m',
  'mmmmmmmmm',
  'mmmmkmmmm',
]
const chapter=M.chapters.push({
  w:tiles[0].length,h:tiles.length,tiles,mission:'commander',limit:8,
  gold:[0,0],recruits:[],portals:[],loot:[],treasure:{x:1,y:2},
  spawns:[
    {type:'infantry',side:1,x:4,y:7}, {type:'infantry',side:1,x:5,y:7},
    {type:'infantry',side:1,x:4,y:8},
    {type:'leader',side:0,x:4,y:0}, {type:'leader',side:1,x:4,y:10},
  ],
  veterans:[{x:4,y:3},{x:4,y:2}],
})-1
test.after(()=>M.chapters.pop())

const bridge={x:4,y:5},hill={x:4,y:4},bank={x:3,y:4}
function skirmish(seed,front,rear,kit) {
  const troops=[{type:'infantry'},{type:'archer'}]
  if(kit) {
    // The same two common level-one veterans, with the same two items.
    troops.forEach((u,i)=>{u.hero={id:i?'ryn':'bran',level:1,xp:0,origin:0,talents:{}}})
  }
  const s=M.newGame(chapter,seed,troops,kit?{mistorb:1,oathblade:1}:{})
  assert.ok(M.valid(s))
  const [guard,bow]=s.units.slice(-2)
  const foes=()=>s.units.filter(u=>u.side===1 && u.type!=='leader')
  const active=()=>s.phase==='playing' && (guard.hp || bow.hp) && foes().length
  const triggers=new Set()
  let orders=0
  function play(order) {
    assert.ok(++orders<100,'AI must finish its turn')
    if(order.kind==='attack') {
      const odds=M.preview(s,order.id,order.target,order.attack)
      for(const hit of [odds.attacker,odds.defender]) {
        for(const part of hit?.tactics??[])triggers.add(part.label.zh)
      }
    }
    const events=M.act(s,order)
    assert.ok(events,JSON.stringify(order))
    assert.ok(M.valid(s))
    for(const e of events)if(e.kind==='strike' && e.id===guard.id && e.first)triggers.add(e.first.zh)
  }
  if(kit) {
    assert.equal(M.heroInfo(guard).quality,0)
    assert.equal(M.heroInfo(bow).quality,0)
    play({kind:'equip',id:guard.id,item:kit==='matched'?'oathblade':'mistorb'})
    play({kind:'equip',id:bow.id,item:kit==='matched'?'mistorb':'oathblade'})
  }
  play({kind:'move',id:guard.id,...front})
  play({kind:'move',id:bow.id,...rear})
  // Hold both hexes. Fire first, then let the guard finish the nearest
  // attacker. The enemy uses the regular AI including flanking and promotions.
  while(active()) {
    if(s.side) {
      play(M.ai(s))
      continue
    }
    for(const u of [bow,guard]) {
      if(!u.hp)continue
      if(M.promotable(u))play({kind:'promote',id:u.id,branch:1})
      const target=foes().filter(v=>M.preview(s,u.id,v.id,0))
        .sort((a,b)=>M.distance(a,guard)-M.distance(b,guard)||a.hp-b.hp)[0]
      if(target)play({kind:'attack',id:u.id,target:target.id,attack:0})
    }
    if(active())play({kind:'end'})
  }
  const commanders=s.units.filter(u=>u.type==='leader')
  assert.equal(commanders.length,2)
  assert.ok(commanders.every(u=>u.hp===M.stats(u).hp && u.xp===0))
  return {won:foes().length===0,round:s.round,triggers}
}

function replay(front,rear,kit) {
  const runs=Array.from({length:100},(_,seed)=>skirmish(seed,front,rear,kit))
  return {
    wins:runs.filter(r=>r.won).length,
    sweeps:runs.filter(r=>r.won && r.round===1).length,
    rounds:runs.reduce((total,r)=>total+r.round,0)/runs.length,
    triggers:new Set(runs.flatMap(r=>[...r.triggers])),
  }
}

test('two ordinary troops beat three more often by holding the bridge beneath a hill', t=>{
  const pair=replay(bridge,hill)
  const exposed=replay(bank,hill)
  const low=replay(bridge,bank)
  t.diagnostic('Wins in 100 matched seeds, bridge and hill / bank and hill / bridge and bank = '+
    [pair.wins,exposed.wins,low.wins].join(' / '))
  assert.ok(pair.triggers.has('据险先击') && pair.triggers.has('居高临下'))
  assert.ok(!exposed.triggers.has('据险先击'))
  assert.ok(pair.wins>=80)
  assert.ok(pair.wins-exposed.wins>=25)
  assert.ok(pair.wins-low.wins>=10)
})

test('the same two common heroes finish a bridge defense faster with complementary gear', t=>{
  const matched=replay(bridge,hill,'matched')
  const swapped=replay(bridge,hill,'swapped')
  t.diagnostic('Oathblade on Bran / Oathblade on Ryn, mean rounds = '+matched.rounds+' / '+swapped.rounds+
    ', first-round victories = '+matched.sweeps+' / '+swapped.sweeps)
  for(const name of ['寸步不让','列阵齐射','誓约长剑','雾光宝珠'])assert.ok(matched.triggers.has(name),name)
  assert.ok(matched.wins>=95 && matched.wins>=swapped.wins)
  assert.ok(swapped.rounds-matched.rounds>=0.5)
  assert.ok(matched.sweeps-swapped.sweeps>=15)
})
