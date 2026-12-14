import assert from 'node:assert/strict'
import test from 'node:test'

for (const file of ['campaign','units','creatures','abilities','heroes','studies','items','scenarios',
  'expeditions','puzzles','economy','tactics','engine','operations','wild','world','domains']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
const fresh = overrides => M.createExpedition({seed:74,mode:'city',sides:2,race:0,frontier:'sanctums',...overrides})
const act = (s,a) => {
  const events = M.act(s,a)
  assert.ok(events, JSON.stringify(a))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))), 'Invalid save after '+JSON.stringify(a))
  return events
}
const reject = (s,a) => {
  const before = structuredClone(s)
  assert.equal(M.act(s,a), null)
  assert.deepEqual(s,before)
}
const end = s => act(s,{kind:'end'})
const funds = s => {
  s.gold[s.side]=100
  for (const type of Object.keys(M.ecoStock(s))) M.ecoStock(s)[type]=50
}
const grow = (index,branch,level) => ({kind:'domain',index,branch,level})
// Position the test unit next to the destination. Use normal movement to
// acquire the site and test every upgrade through the public action engine.
function capture(s,index,unit) {
  const {x,y,z} = M.mapOf(s).sanctums[index]
  const from = M.neighbors(x,y,z).find(p=>M.canStand(s,p,unit)&&!M.wildAt(s,p)&&
    !s.units.some(v=>!M.distance(p,v))&&M.atLayer(s,z).tiles[p.y][p.x]!=='v')
  assert.ok(from)
  Object.assign(unit,from)
  const events = act(s,{kind:'move',id:unit.id,x,y,z})
  assert.equal(unit.mp,0)
  assert.ok(events.some(e=>e.op==='domain'&&e.index===index&&e.level===1))
}

test('an AI can claim and evolve a neutral tree, and an opponent starts over on capture',()=>{
  const s=fresh()
  assert.deepEqual(M.domainMarkers(s).map(p=>p.side),[-1,-1,-1])
  reject(s,grow(0,1,2))
  const order=M.domainAI(s)
  assert.equal(order.kind,'move')
  act(s,order)
  const scout=s.units.find(u=>u.id===order.id)
  assert.equal(scout.mp,0)
  assert.equal(s.domains[0].side,0)
  s.gold[0]=0
  reject(s,grow(0,1,2))
  funds(s)
  reject(s,grow(0,1,3))
  const upgrade=M.domainAI(s)
  assert.equal(upgrade.kind,'domain')
  act(s,upgrade)
  const branch=upgrade.branch
  reject(s,grow(0,3-branch,3))
  act(s,grow(0,branch,3))
  assert.equal(M.townCounts(s).build,2)
  assert.ok(s.gold[0]<100&&M.ecoStock(s).stone<50)
  assert.equal(M.domainMarkers(s)[0].radius,6)
  reject(s,grow(0,branch,3))
  end(s)
  end(s)
  const exit=M.moves(s,scout.id).find(p=>M.distance(p,scout)===1)
  act(s,{kind:'move',id:scout.id,x:exit.x,y:exit.y})
  end(s)
  capture(s,0,s.units.find(u=>u.side===1&&u.type!=='leader'))
  assert.deepEqual(s.domains[0],{side:1,level:1,branch:0})
  assert.equal(M.domainMarkers(s)[0].radius,4)
  assert.equal(M.domainBuff(s,scout).trail,false)
})

test('tree routes affect movement within range or improve linked production, respecting town limits',()=>{
  const s=fresh({townLimits:{build:1}}), map=M.mapOf(s)
  const u=s.units.find(v=>v.type==='infantry')
  const forest={x:12,y:1,z:0}
  const travel=()=>M.terrainInfo(s,forest.x,forest.y,u).cost
  assert.ok(travel()>1)
  funds(s)
  const village=map.economy.villages.find(v=>M.distance(v,map.sanctums[0])<=4)
  s.villages[M.villageKey(village)]=0
  const source=map.economy.sources[0]
  s.eco.owners[0]=0
  const before=M.economy.production(s)
  capture(s,0,u)
  assert.equal(M.economy.production(s).gold,before.gold+1)
  assert.equal(M.economy.production(s).wood,before.wood+1)
  const roots=structuredClone(s)
  act(s,grow(0,1,2))
  assert.equal(travel(),1)
  reject(s,grow(0,1,3))
  end(s)
  end(s)
  act(s,grow(0,1,3))
  assert.equal(M.domainBuff(s,{...u,x:13,y:6}).accuracy,8)
  assert.equal(M.domainBuff(s,{...u,x:13,y:7}).accuracy,0)
  assert.equal(M.domainBuff(s,{...u,z:1}).accuracy,0)
  act(roots,grow(0,2,2))
  assert.equal(M.economy.production(roots).wood,before.wood+2)
  end(roots)
  end(roots)
  act(roots,grow(0,2,3))
  end(roots)
  end(roots)
  act(roots,{kind:'economy',op:'fortify',type:'node',x:source.x,y:source.y,z:source.z,level:1})
  const yieldPerTurn=M.economy.production(roots).wood
  assert.equal(yieldPerTurn,before.wood+3)
  const wood=M.ecoStock(roots).wood
  end(roots)
  end(roots)
  assert.equal(M.ecoStock(roots).wood,wood+yieldPerTurn)
  roots.eco.owners[0]=1
  assert.equal(M.economy.production(roots).wood,yieldPerTurn-5)
})

test('a watchfire can amplify a favorable matchup or fortify counterattacks',()=>{
  const s=fresh()
  funds(s)
  const u=s.units.find(v=>v.type==='infantry')
  capture(s,1,u)
  const foe=s.units.find(v=>v.type==='falcon')
  Object.assign(foe,{x:11,y:8})
  const defense=structuredClone(s)
  const duel=(game,a,b)=>M.forecast(game,a,b,M.stats(a).attacks[0])
  const normal=duel(s,u,foe)
  assert.ok(normal.attacker.counter>0)
  act(s,grow(1,1,2))
  act(s,grow(1,1,3))
  const buffed=duel(s,u,foe)
  assert.equal(buffed.attacker.multiplier,normal.attacker.multiplier+20)
  assert.equal(buffed.attacker.accuracy,normal.attacker.accuracy+6)
  assert.equal(buffed.defender.multiplier,normal.defender.multiplier)
  const before=duel(defense,foe,u)
  act(defense,grow(1,2,2))
  act(defense,grow(1,2,3))
  const after=duel(defense,foe,u)
  assert.equal(after.attacker.multiplier,before.attacker.multiplier-12)
  assert.equal(after.defender.multiplier,before.defender.multiplier+12)
})

test('a spring awards SP on even rounds and grants a choice of skill power or crystals',()=>{
  const s=fresh()
  funds(s)
  const u=s.units.find(v=>v.type==='priest')
  u.sp=0
  capture(s,2,u)
  const crystal=structuredClone(s)
  const power=()=>M.skillInfo(u,'heal',0,s).power
  const initial=power()
  act(s,grow(2,1,2))
  act(s,grow(2,1,3))
  assert.equal(power(),initial+4)
  assert.equal(M.skillRegen(s,u),1)
  end(s)
  end(s)
  assert.equal(u.sp,2)
  end(s)
  end(s)
  assert.equal(u.sp,3)
  const income=M.economy.production(crystal).crystal
  act(crystal,grow(2,2,2))
  act(crystal,grow(2,2,3))
  assert.equal(M.economy.production(crystal).crystal,income+2)
  assert.equal(M.domainBuff(crystal,u).power,0)
  assert.equal(M.domainBuff(crystal,u).accuracy,8)
})

test('malformed path data and unowned upgrades are rejected, old saves remain playable',()=>{
  const s=fresh()
  const valid={side:0,level:2,branch:1}
  for(const bad of [{...valid,branch:0},{...valid,side:2},{...valid,level:4},{...valid,radius:100}]){
    assert.equal(M.valid({...s,domains:[bad,null,null]}),false)
  }
  assert.equal(M.valid({...s,domains:[]}),false)
  assert.equal(M.valid({...s,domains:undefined}),false)
  // Earlier saves have no frontier option. Their campaigns still load.
  assert.equal(M.valid(M.createExpedition({seed:74,mode:'city',sides:2,race:0})),true)
  assert.equal(M.valid({...fresh({frontier:'off'}),domains:s.domains}),false)
  const u=s.units.find(v=>v.type==='infantry')
  capture(s,1,u)
  funds(s)
  Object.assign(u,{x:16,y:4})
  reject(s,grow(1,1,2))
  reject(s,grow('0',2,2))
  reject(s,grow(1,4,2))
})

test('overlapping fields grant the best bonus once per node, village or stat',()=>{
  const sanctums=[{x:13,y:0,kind:'harvest'},{x:14,y:0,kind:'harvest'},
    {x:12,y:1,kind:'bastion'},{x:13,y:1,kind:'bastion'}]
  const s=fresh({world:{sanctums}})
  funds(s)
  const units=s.units.filter(u=>!u.side&&u.type!=='leader')
  s.villages[M.villageKey({x:13,y:4})]=0
  s.eco.owners[0]=0
  const before=M.economy.production(s)
  for(let i=0;i<4;i++){
    capture(s,i,units[i])
    act(s,grow(i,2,2))
  }
  act(s,grow(3,2,3))
  const after=M.economy.production(s)
  assert.equal(after.gold-before.gold,1)
  assert.equal(after.wood-before.wood,3) // two trees, one timber camp
  assert.equal(M.domainBuff(s,units[0]).guard,20)
})
