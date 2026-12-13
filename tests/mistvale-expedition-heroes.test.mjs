import test from 'node:test'
import '../games/mistvale/atlas-v2.js'
import assert from 'node:assert/strict'
for(const name of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
function act(s,action){
  const result=M.act(s,action)
  assert.ok(result,JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))),JSON.stringify(action))
  return result
}
function post(id){
  const s=['haro','tess'].includes(id)?M.oldFord(1,2026):M.newGame(0,2026)
  s.gold[0]=300
  for(const k in M.ecoStock(s))M.ecoStock(s)[k]=100
  act(s,{kind:'economy',op:'build',type:'hall'})
  act(s,{kind:'hireHero',hero:id})
  const hero=M.expeditionHero(s,id)
  assert.equal(M.heroTactic(id).kind,'expedition')
  return {s,hero,foot:s.units[1],enemy:s.units[5],lord:s.units[0]}
}
const place=(u,x,y,z=0)=>Object.assign(u,{x,y,z})
const end=s=>act(s,{kind:'end'})
const step=(s,u,p)=>M.moves(s,u.id).find(q=>!M.distance(q,p))
const move=(s,u,x,y)=>act(s,{kind:'move',id:u.id,x,y})

test('Sira scouts destinations, without moving the forest or granting enemy movement',()=>{
  const {s,hero,foot,enemy}=post('sira')
  const wood={x:4,y:5,z:0}
  place(hero,5,4,1)
  assert.equal(step(s,foot,wood).cost,2)
  place(hero,5,4)
  assert.equal(step(s,foot,wood).cost,1)
  assert.equal(M.terrainInfo(s,4,5,enemy).cost,2)
  const before=foot.mp
  move(s,foot,4,5)
  assert.equal(foot.mp,before-1)
  s.units.splice(s.units.indexOf(hero),1)
  assert.equal(M.terrainInfo(s,4,5,foot).cost,2)
  assert.ok(M.valid(s))
})

test('Nemi opens a transit-only crossing for bridge-bound armor, never a lava crossing',()=>{
  const {s,hero}=post('nemi')
  const heavy=M.spawn(s,{side:0,type:'ironwall',x:6,y:3,z:0})
  const water={x:7,y:3,z:0},bank={x:8,y:4,z:0}
  assert.equal(M.terrainInfo(s,7,3,heavy).cost,Infinity)
  place(hero,7,4)
  assert.equal(M.terrainInfo(s,7,3,heavy).cost,1)
  assert.equal(M.canStand(s,water,heavy),false)
  assert.equal(step(s,heavy,water),undefined)
  // The forest on the opposite bank still costs three moves.
  assert.equal(step(s,heavy,bank).cost,4)
  assert.ok(step(s,heavy,bank).path.some(p=>!M.distance(p,water)))
  move(s,heavy,8,4)
  place(hero,5,4,1)
  assert.equal(M.terrainInfo(s,5,3,heavy,1).cost,Infinity)
  assert.equal(M.terrainInfo(s,7,3,heavy).cost,Infinity)
})

test('Garr halves only hostile site fire and both the forecast and capture spend that HP',()=>{
  const {s,hero,foot}=post('garr')
  const target={x:4,y:2,z:0},key=M.villageKey(target)
  s.villages[key]=1
  s.eco.forts={'0:4,2':{level:3,side:1}}
  place(foot,4,3)
  foot.hp=14
  assert.equal(M.defensePreview(s,foot,target).failed,true)
  assert.equal(M.defensePreview(s,hero,target).damage,13)
  place(hero,5,2)
  const preview=M.defensePreview(s,foot,target)
  assert.deepEqual([preview.hp,preview.failed,preview.covered],[1,false,true])
  const events=move(s,foot,4,2)
  assert.equal(events.find(e=>e.kind==='defense').damage,13)
  assert.equal(foot.hp,1)
  assert.equal(s.villages[key],0)
  assert.equal(M.fortLevel(s,target),0)
})

test('Haro spends movement on each transfer, preserves the attack and never changes caves',()=>{
  for(const kind of ['rift','wind','cave']){
    const {s,hero,foot}=post('haro')
    const {a,b}=M.mapOf(s).portals.find(p=>p.kind===kind)
    Object.assign(foot,a)
    const adjacent=M.neighbors(a.x,a.y,a.z).find(p=>M.canStand(s,p,hero)&&!M.wildAt(s,p)&&!s.units.some(u=>!M.distance(u,p)))
    Object.assign(hero,adjacent)
    assert.equal(!!M.portalAt(s,foot).guided,kind!=='cave')
    const before=foot.mp
    act(s,{kind:'travel',id:foot.id})
    assert.equal(M.distance(foot,b),0)
    assert.equal(foot.acted,false)
    assert.equal(foot.mp,kind==='cave'?before-1:2)
    assert.ok(!M.portalAt(s,foot).guided)
  }
  const {s,hero}=post('haro')
  end(s);end(s)
  Object.assign(hero,M.mapOf(s).portals.find(p=>p.kind==='rift').a,{mp:1})
  act(s,{kind:'travel',id:hero.id})
  assert.equal(hero.mp,0)
  assert.equal(hero.acted,false)
  assert.equal(M.portalAt(s,hero).can,false)
})

test('Maeli purges allies on the next friendly turn, preserving buffs and distant curses',()=>{
  const {s,hero,foot,lord}=post('maeli')
  const enemy=s.units.find(u=>u.side&&M.abilities(u).includes('weaken'))
  place(hero,5,6)
  end(s)
  for(const u of [hero,foot,lord])u.effects=[{source:enemy.id,skill:'weaken',until:3}]
  foot.effects.push({source:lord.id,skill:'rally',until:3})
  assert.equal(end(s).filter(e=>e.kind==='dew').length,2)
  assert.ok(!hero.effects)
  assert.deepEqual(foot.effects.map(e=>e.skill),['rally'])
  assert.equal(lord.effects[0].skill,'weaken')
})

test('Vein trains a surviving recruit once per exchange on either side of a turn',()=>{
  for(const defending of [true,false]){
    const {s,hero,foot,enemy}=post('vein')
    place(hero,4,5)
    place(enemy,5,6)
    if(defending)end(s)
    const [a,b]=defending?[enemy,foot]:[foot,enemy]
    act(s,{kind:'attack',id:a.id,target:b.id,attack:0})
    assert.equal(foot.xp,defending?5:7)
    assert.equal(enemy.xp,defending?4:2)
  }
})

test('Vora adds one to production and the map label per held deposit, without changing caches',()=>{
  const {s,hero}=post('vora')
  const supply=()=>M.economy.production(s,0).metal
  const p=M.mapOf(s).economy.sources[4]
  place(hero,5,5)
  const unowned=supply()
  s.eco.owners[4]=0
  hero.z=1
  const base=supply()
  assert.ok(base>unowned)
  hero.z=0
  assert.equal(supply(),base+1)
  assert.equal(M.ecoInspect(s,p).amount,base+1-unowned)
  const n=M.ecoStock(s).metal
  end(s);end(s)
  assert.equal(M.ecoStock(s).metal,n+base+1)
})

test('Yuno must hold the village to double that village’s gold, including the actual payout',()=>{
  const {s,hero}=post('yuno')
  const p={x:4,y:2,z:0}
  s.villages[M.villageKey(p)]=0
  const normal=M.income(s,0)
  Object.assign(hero,p)
  assert.equal(M.income(s,0),normal+3)
  assert.equal(M.townSites(s).find(v=>!M.distance(p,v)).amount,6)
  const gold=s.gold[0]
  end(s);end(s)
  assert.equal(s.gold[0]-gold,normal+3)
  move(s,hero,4,3)
  assert.equal(M.income(s,0),normal)
})

test('Tess readies a newly bound guardian only on her layer and keeps the full price',()=>{
  for(const together of [false,true]){
    const {s,hero,lord}=post('tess')
    const den=1
    const check=()=>M.wildInfo(s,den,lord.id)
    const {x,y,z}=check().unit
    const [envoy,keeper]=M.neighbors(x,y,z).filter(p=>M.canStand(s,p,lord)&&M.canStand(s,p,hero)&&!M.wildAt(s,p))
    Object.assign(lord,envoy)
    if(together)Object.assign(hero,keeper)
    const cost=check().checks.find(c=>c.spend==='gold').required
    s.gold[0]=cost-1
    assert.ok(!check().tamed)
    s.gold[0]++
    assert.ok(check().tamed)
    const events=act(s,{kind:'encounter',id:lord.id,den})
    const beast=s.units.find(u=>u.id===events.find(e=>e.kind==='bound').ally)
    assert.equal(s.gold[0],0)
    assert.equal(beast.acted,!together)
    assert.equal(beast.mp,together?M.stats(beast).mp:0)
    assert.equal(M.moves(s,beast.id).length>0,together)
  }
})
