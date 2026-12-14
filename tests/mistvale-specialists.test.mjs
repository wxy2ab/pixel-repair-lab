import test from 'node:test'
import assert from 'node:assert/strict'

for(const file of ['campaign','units','creatures','abilities','heroes','studies','items','economy','engine']){
  await import('../games/mistvale/'+file+'.js')
}
const M=globalThis.MV
function duel(type,foe='infantry',distance=2){
  const tiles=Array(11).fill('.'.repeat(11))
  const chapter=M.chapters.push({
    w:11,h:11,tiles,layers:[{z:0,tiles,w:11,h:11}],mission:'commander',gold:[0,0],limit:10,
    portals:[],loot:[],recruits:[],veterans:[],spawns:[],
  })-1
  const s=M.newGame(chapter,2026)
  const spawn=(side,type,y)=>M.spawn(s,{side,type,x:4,y,z:0})
  const a=spawn(0,type,3), b=spawn(1,foe,3+distance)
  const ground=(u,tile)=>{tiles[u.y]='....'+tile+'......'}
  const strike=(i=0)=>M.forecast(s,a,b,M.stats(a).attacks[i])
  return {s,a,b,spawn,ground,attack:(i)=>strike(i).attacker,reply:(i)=>strike(i).defender}
}
const effect=(strike,label)=>strike.tactics.filter(t=>t.label.en===label).map(t=>t.percent)

test('six native rosters add two distinct units each with both promotions, talents and attacks',()=>{
  const all=new Set()
  assert.equal(M.specialistUnits.length,12)
  assert.equal(M.clans.reduce((n,_,race)=>n+M.rosterFor(race).length,0),38)
  for(const [race,clan] of M.clans.entries()){
    assert.ok(clan.counter.zh&&clan.counter.en)
    const pair=M.specialistsFor(race)
    assert.equal(pair.length,2)
    for(const type of pair)for(const branch of [0,1,2]){
      const u={type,side:0,branch}
      const r=M.stats(u)
      all.add(r.name.zh)
      assert.ok(M.rosterFor(race).includes(type)&&M.clanOf(u)===race)
      assert.ok(M.unitTactic(u).zh&&M.unitTactic(u).en)
      assert.ok(M.abilities(u).length&&M.abilities(u).every(id=>M.skills[id]))
      assert.ok(Object.values(M.affinities(u)).every(n=>n>0))
      assert.ok(r.attacks.every(w=>w.reach>0&&w.school&&w.damage>0&&w.strikes>0))
    }
  }
  assert.equal(all.size,36)
})

test('air mages need a landing square, flying archers can hover and mounted archers pay different forest costs',()=>{
  const rank=type=>M.stats({type,side:0})
  for(const type of ['windward','wispwing'])assert.equal(rank(type).mobility.water,'soar')
  assert.equal(rank('skybow').mobility.water,'hover')
  assert.equal(rank('wispwing').attacks[0].school,'spell')
  assert.equal(rank('skybow').attacks[0].school,'bow')
  for(const type of ['reefbow','foamrider'])assert.equal(rank(type).mobility.water,'aquatic')
  for(const type of ['outrider','briarbow'])assert.ok(rank(type).mp>=8&&rank(type).reach===3)
  assert.equal(rank('outrider').mobility.woods,3)
  assert.equal(rank('briarbow').mobility.woods,1)
})

test('crossfire requires a spotter by the target, while a Lamplighter must choose the right damage channel',()=>{
  const d=duel('outrider')
  assert.deepEqual(effect(d.attack(),'Crossfire'),[])
  d.spawn(0,'infantry',6)
  assert.deepEqual(effect(d.attack(),'Crossfire'),[14])
  d.a.y++
  assert.deepEqual(effect(d.attack(),'Crossfire'),[])
  const m=duel('lamplancer','ironwall',1)
  assert.equal(m.attack().damageType,'physical')
  assert.equal(m.attack(1).damageType,'magic')
  assert.equal(m.attack(1).school,'spell')
  assert.equal(m.attack().aim,0)
  assert.equal(m.attack(1).aim,10)
  m.b.type='mage'
  assert.equal(m.attack(1).aim,0)
  const ally=m.spawn(0,'archer',2)
  assert.equal(M.skillEffects(m.s,ally).magicDefense,10)
})

test('the owl hunts isolated units after daylight and the sentinel retaliates beside a companion',()=>{
  const d=duel('wispwing')
  for(const round of [1,2,3,4,5]){
    d.s.round=round
    assert.deepEqual(effect(d.attack(),'Hunt alone'),[3,4].includes(round)?[16]:[])
  }
  d.s.round=3
  d.spawn(1,'mage',6)
  assert.deepEqual(effect(d.attack(),'Hunt alone'),[])
  const p=duel('infantry','gravepike',1)
  assert.deepEqual(effect(p.reply(),'Vigil'),[])
  const ally=p.spawn(1,'archer',5)
  assert.deepEqual(effect(p.reply(),'Vigil'),[20])
  ally.y++
  assert.deepEqual(effect(p.reply(),'Vigil'),[])
  assert.equal(M.skillEffects(p.s,ally).guard,10)
  assert.equal(M.skillEffects(p.s,p.b).guard,0)
  p.b.branch=1
  p.spawn(1,'gravepike',7)
  assert.equal(M.skillEffects(p.s,ally).guard,14)
  ally.y=9
  assert.equal(M.skillEffects(p.s,ally).guard,10)
  ally.y++
  assert.equal(M.skillEffects(p.s,ally).guard,0)
})

test('elves shoot out of forest, or initiate with melee magic to entangle a counter',()=>{
  const d=duel('briarbow')
  d.ground(d.a,'f')
  assert.equal(d.attack().aim,9)
  d.ground(d.b,'f')
  assert.equal(d.attack().aim,0)
  const m=duel('rootcaller','infantry',1)
  assert.deepEqual(effect(m.reply(),'Entangle'),[])
  for(const u of [m.a,m.b]){
    m.ground(u,'f')
    assert.deepEqual(effect(m.attack(),'Entangle'),[])
    assert.deepEqual(effect(m.reply(),'Entangle'),[-18])
    m.ground(u,'.')
  }
})

test('anti-air cover extends two hexes from a live partner on the same layer and never stacks',()=>{
  const d=duel('tempest','boltguard')
  assert.equal(d.reply().aim,10)
  assert.deepEqual(effect(d.attack(),'Sky cover'),[])
  const guard=d.spawn(1,'boltguard',7)
  assert.deepEqual(effect(d.attack(),'Sky cover'),[-20])
  d.b.type='runist'
  assert.deepEqual(effect(d.attack(),'Sky cover'),[-20])
  guard.y++
  assert.deepEqual(effect(d.attack(),'Sky cover'),[])
  guard.y--
  guard.z=1
  assert.deepEqual(effect(d.attack(),'Sky cover'),[])
  guard.z=0
  guard.hp=0
  assert.deepEqual(effect(d.attack(),'Sky cover'),[])
  guard.hp=1
  d.spawn(1,'boltguard',6)
  assert.deepEqual(effect(d.attack(),'Sky cover'),[-20])
  d.a.type='mage'
  assert.deepEqual(effect(d.attack(),'Sky cover'),[])
  const f=duel('boltguard','tempest')
  f.spawn(0,'miner',1)
  assert.deepEqual(effect(f.reply(),'Sky cover'),[-20])
})

test('a wounded Cantor rekindles magic and provides a non-stacking magic defense aura',()=>{
  const m=duel('cinderseer','infantry',1)
  m.a.hp=M.stats(m.a).hp/2+1
  assert.deepEqual(effect(m.attack(),'Rekindle'),[])
  m.a.hp--
  assert.deepEqual(effect(m.attack(),'Rekindle'),[18])
  const ally=m.spawn(0,'ironwall',2)
  m.spawn(0,'lamplancer',1)
  assert.equal(M.skillEffects(m.s,ally).magicDefense,10)
})

test('sea attacks distinguish a shoreline, open water and the existing bridge bonus',()=>{
  const d=duel('reefbow')
  assert.equal(d.attack().aim,0)
  d.ground(d.a,'w')
  assert.equal(d.attack().aim,8)
  d.ground(d.b,'w')
  assert.equal(d.attack().aim,0)
  const m=duel('foamrider','infantry',1)
  m.ground(m.a,'w')
  assert.deepEqual(effect(m.attack(),'Beachhead'),[18])
  m.ground(m.b,'b')
  assert.deepEqual(effect(m.attack(),'Beachhead'),[])
  assert.deepEqual(effect(m.attack(),'River assault'),[20])
})

test('Sailbow needs height contrast and Wind Guard never doubles the normal screen',()=>{
  const d=duel('skybow')
  d.ground(d.a,'w')
  assert.deepEqual(effect(d.attack(),'Crosswind'),[])
  d.ground(d.b,'h')
  assert.deepEqual(effect(d.attack(),'Crosswind'),[15])
  const m=duel('archer','falcon')
  const guard=m.spawn(1,'windward',6)
  assert.deepEqual(effect(m.attack(),'Wind wall'),[-12])
  assert.equal(M.skillEffects(m.s,m.b).physicalDefense,9)
  guard.y=4
  assert.deepEqual(effect(m.attack(),'Screen'),[-25])
  assert.deepEqual(effect(m.attack(),'Wind wall'),[])
  guard.y=6
  m.a.type='mage'
  assert.deepEqual(effect(m.attack(),'Wind wall'),[])
})

test('Soul anchor follows the Grave Mage roster, defensive tile and magic attack, including retaliation',()=>{
  const d=duel('mage','mage',1)
  for(const code of ['v','c','k']){
    d.ground(d.a,code)
    d.ground(d.b,code)
    assert.deepEqual(effect(d.attack(),'Soul anchor'),[])
    assert.deepEqual(effect(d.reply(),'Soul anchor'),[12])
    d.a.twilight=true
    assert.deepEqual(effect(d.attack(),'Soul anchor'),[12])
    assert.deepEqual(effect(d.attack(1),'Soul anchor'),[])
    delete d.a.twilight
  }
  d.ground(d.b,'h')
  assert.deepEqual(effect(d.reply(),'Soul anchor'),[])
  assert.equal(M.stats({...d.b,branch:2}).attacks[0].damage,8)
  assert.equal(M.stats({type:'runist',side:0,branch:1}).attacks[0].damage,14)
})
