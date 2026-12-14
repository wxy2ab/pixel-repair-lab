import test from 'node:test'
import assert from 'node:assert/strict'
for(const name of ['campaign','legacy','units','creatures','abilities','heroes','studies','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+name+'.js')
const M=globalThis.MV
const copy=s=>JSON.parse(JSON.stringify(s))
function funded(s=M.newGame(0,2026)){
  for(const key in M.ecoStock(s))M.ecoStock(s)[key]=5000
  s.gold[0]=5000
  return s
}
function accept(s,a){
  const events=M.act(s,a)
  assert.ok(events,JSON.stringify(a))
  assert.ok(M.valid(copy(s)),JSON.stringify(a))
  return events
}
function reject(s,a){
  const old=structuredClone(s)
  assert.equal(M.act(s,a),null,JSON.stringify(a))
  assert.deepEqual(s,old)
}
const level=(u,method)=>({kind:'levelHero',id:u.id,method})
const study=(u,skill)=>({kind:'learn',id:u.id,skill})
const hire=hero=>({kind:'hireHero',hero})
const buildHall={kind:'economy',op:'build',type:'hall'}
const bond=(u,type,branch=0)=>({kind:'bond',id:u.id,type,branch})
const talent=(u,talent)=>({kind:'talent',id:u.id,talent})

test('a hero needs a completed hall even with ample funds, while troop recruitment stays open',()=>{
  const s=funded()
  assert.ok(M.recruitCells(s).length>1)
  const offers=M.heroOffers(s)
  assert.equal(offers.length,50)
  for(const o of offers){
    assert.match(o.reason.zh,/会馆/)
    assert.match(o.reason.en,/hall/i)
    reject(s,hire(o.id))
  }
  const [troop]=accept(s,{kind:'recruit',type:'infantry',...M.recruitCells(s)[0]})
  assert.equal(s.units.find(u=>u.id===troop.id).type,'infantry')
  reject(s,hire('odan'))
  const before=copy(M.ecoStock(s)),gold=s.gold[0]
  accept(s,buildHall)
  assert.deepEqual(M.ecoStock(s),{...before,wood:before.wood-2,stone:before.stone-2})
  assert.equal(s.gold[0],gold)
  assert.equal(M.townCounts(s).build,1)
  assert.ok(M.heroOffers(s).every(o=>!o.reason))
  const [recruit]=accept(s,hire('odan'))
  assert.equal(s.units.find(u=>u.id===recruit.id).hero.id,'odan')
  assert.equal(M.townCounts(s).build,1)
})

test('a hall cannot replace the lord on the keep or an open adjacent rampart',()=>{
  const s=funded(),lord=s.units[0]
  const home={x:lord.x,y:lord.y,z:lord.z}
  accept(s,buildHall)
  accept(s,{kind:'move',id:lord.id,...M.recruitCells(s)[0]})
  assert.equal(M.recruitCells(s).length,0)
  reject(s,hire('odan'))
  accept(s,{kind:'move',id:lord.id,...home})
  const cells=M.recruitCells(s)
  assert.ok(cells.length)
  for(const p of cells)accept(s,{kind:'recruit',type:'infantry',...p})
  assert.equal(M.recruitCells(s).length,0)
  reject(s,hire('odan'))
})

test('a failed build cannot unlock recruitment and a new hall takes effect on the same turn',()=>{
  const s=funded(M.createExpedition({mode:'war',sides:2,townLimits:{build:1}}))
  accept(s,{kind:'economy',op:'build',type:'mill'})
  reject(s,buildHall)
  reject(s,hire('feye'))
  accept(s,{kind:'end'})
  accept(s,{kind:'end'})
  accept(s,buildHall)
  assert.equal(M.townBlocked(s,'build'),'build')
  accept(s,hire('feye'))
})

test('losing the last hall suspends new hires until a surviving hero recaptures it',()=>{
  const s=funded(M.createExpedition({mode:'war',sides:2,seed:2026}))
  accept(s,buildHall)
  const [{id}]=accept(s,hire('odan'))
  const odan=s.units.find(u=>u.id===id)
  const hall=M.ecoMarkers(s).find(p=>p.kind==='building'&&p.type==='hall')
  const rival=s.units.find(u=>u.side===1&&u.type!=='leader'&&!u.guard)
  function takeHall(u){
    for(let step=0;step<24&&M.distance(u,hall);step++){
      const move=s.side===u.side?M.pursue(s,u,hall):null
      accept(s,move??{kind:'end'})
    }
    assert.equal(M.distance(u,hall),0)
    assert.equal(M.ecoInspect(s,hall).side,u.side)
  }
  takeHall(rival)
  accept(s,{kind:'end'})
  reject(s,hire('feye'))
  accept(s,{kind:'end'})
  const home=s.units.find(u=>u.side===1&&u.type==='leader')
  accept(s,M.pursue(s,rival,home))
  accept(s,{kind:'end'})
  assert.ok(M.recruitCells(s).length)
  reject(s,hire('feye'))
  takeHall(odan)
  accept(s,hire('feye'))
})

test('the lord starts as a hero, every recruit has a distinct signature and a real deployment cost',()=>{
  const base=M.newGame(0,12)
  assert.equal(M.heroInfo(base.units[0]).level,1)
  assert.equal(M.heroInfo(base.units[1]),null)
  assert.equal(M.heroInfo(base.units.find(u=>u.side)),null)
  accept(base,buildHall)
  const offers=M.heroOffers(base)
  const signatures=new Set()
  // Specialist formations are bond partners. The original hero templates
  // continue to represent all the founding professions.
  const troopTypes=M.unitTypes.filter(type=>type!=='leader'&&!M.creatures[type]&&!M.specialistUnits.includes(type))
  assert.equal(troopTypes.length,21)
  assert.deepEqual(new Set(offers.map(o=>o.type)),new Set(troopTypes))
  assert.equal(new Set(offers.map(o=>o.id)).size,50)
  assert.equal(M.heroCount,50)
  const effects=offers.flatMap(o=>o.talents.map(t=>JSON.stringify(Object.entries(t.effect).sort())))
  assert.equal(new Set(effects).size,100,'All signature talents have a distinct combination of effects')
  for(const type of troopTypes)assert.ok([2,3].includes(offers.filter(o=>o.type===type).length))
  for(const lang of ['zh','en']){
    for(const field of ['name','title'])assert.equal(new Set(offers.map(o=>o[field][lang])).size,50)
    for(const field of ['name','description'])assert.equal(new Set(offers.map(o=>M.heroTactic(o.id)[field][lang])).size,50)
    assert.equal(new Set(offers.flatMap(o=>o.talents.map(n=>n.name[lang]))).size,100)
  }
  assert.deepEqual(['field','active','expedition'].map(kind=>offers.filter(o=>M.heroTactic(o.id).kind===kind).length),[31,10,9])
  for(const offer of offers){
    const s=funded(copy(base))
    const [event]=accept(s,hire(offer.id))
    const u=s.units.find(v=>v.id===event.id)
    assert.equal(M.heroInfo(u).id,offer.id)
    assert.equal(u.type,offer.type)
    assert.deepEqual(M.stats(u),offer.rank)
    assert.deepEqual(M.affinities(u),offer.traits)
    assert.equal(M.stats(u).hp,u.hp)
    assert.equal(u.acted,true)
    assert.equal(u.mp,0)
    assert.equal(M.distance(s.units[0],u),1)
    assert.equal(s.gold[0],5000-offer.cost.gold)
    for(const [k,n] of Object.entries(offer.cost))if(k!=='gold')assert.equal(M.ecoStock(s)[k],5000-n)
    const tree=M.heroTree(s,u)
    assert.deepEqual(offer.talents.map(n=>[n.level,n.name,n.effect]),tree.slice(-2).map(n=>[n.level,n.name,n.effect]))
    assert.ok(tree.every(n=>n.name.zh&&n.name.en&&n.description.zh&&n.description.en))
    signatures.add(tree.at(-1).name.zh)
    reject(s,hire(offer.id))
    reject(s,bond(u,'infantry'))
    accept(s,{kind:'end'})
    reject(s,level(u,'resources'))
    accept(s,{kind:'end'})
    assert.equal(u.acted,false)
    accept(s,bond(u,'infantry'))
    assert.ok(M.heroInfo(u).bond)
  }
  assert.equal(signatures.size,offers.length)
  reject(base,hire('regent'))
  reject(base,hire('__proto__'))
  base.gold[0]=0
  reject(base,hire(offers[0].id))
})

test('advancing from level 25 requires XP plus materials and level 60 cannot overflow',()=>{
  const s=funded(),u=s.units[0],soldier=s.units[1]
  reject(s,level(soldier,'resources'))
  reject(s,level(u,'both'))
  reject(s,level(u,'xp'))
  M.gainHeroXP(u,8)
  const prior=copy(M.ecoStock(s)),gold=s.gold[0]
  accept(s,level(u,'xp'))
  assert.equal(u.hero.level,2)
  assert.equal(u.hero.xp,0)
  assert.deepEqual(prior,M.ecoStock(s))
  assert.equal(s.gold[0],gold)
  M.gainHeroXP(u,7)
  while(u.hero.level<25)accept(s,level(u,'resources'))
  assert.equal(u.hero.xp,7)
  reject(s,level(u,'xp'))
  reject(s,level(u,'resources'))
  reject(s,level(u,'both'))
  const price=M.heroUpgrade(s,u)
  M.gainHeroXP(u,2000)
  M.ecoStock(s).crystal=0
  reject(s,level(u,'both'))
  M.ecoStock(s).crystal=200
  const wallet=s.gold[0]
  accept(s,level(u,'both'))
  assert.equal(u.hero.xp,2007-price.xp)
  assert.equal(s.gold[0],wallet-price.cost.gold)
  assert.equal(M.ecoStock(s).crystal,200-price.cost.crystal)
  while(u.hero.level<60)accept(s,level(u,'both'))
  assert.equal(M.heroInfo(u).points,12)
  assert.equal(M.heroInfo(u).slots,10)
  assert.equal(u.hp,M.stats(u).hp)
  assert.equal(u.xp,0)
  assert.ok(M.stats(u).attacks[0].damage>8)
  assert.equal(M.heroUpgrade(s,u).methods.length,0)
  for(const method of ['xp','resources','both'])reject(s,level(u,method))
})

test('talent requirements and learned spells use permanent affinities, separate from gear and promotion',()=>{
  const s=funded(),u=s.units[0]
  reject(s,study(u,'impact'))
  reject(s,talent(u,'strength'))
  accept(s,level(u,'resources'))
  accept(s,level(u,'resources'))
  reject(s,talent(u,'regent0'))
  accept(s,talent(u,'strength'))
  assert.equal(M.affinities(u).might,5)
  accept(s,study(u,'impact'))
  reject(s,talent(u,'footwork'))
  while(u.hero.level<18)accept(s,level(u,'resources'))
  reject(s,talent(u,'onslaught'))
  accept(s,talent(u,'force'))
  accept(s,talent(u,'onslaught'))
  accept(s,talent(u,'insight'))
  assert.equal(M.heroInfo(u).slots,6)
  assert.equal(M.stats(u).attacks[0].strikes,4)
  const spells=['skybolt','moonmist','feint','battlecry','swiftshot']
  for(const skill of spells)accept(s,study(u,skill))
  reject(s,study(u,'cinderfall'))
  const known=M.abilities(u)
  u.xp=M.stats(u).xp
  accept(s,{kind:'promote',id:u.id,branch:2})
  assert.ok(u.learned.every(k=>known.includes(k)&&M.abilities(u).includes(k)))
  assert.equal(u.hero.level,18)
})

test('bond copies a fielded formation, preserves the soldier and recomputes the hero’s own attack bonuses',()=>{
  const s=funded(),lord=s.units[0],archer=s.units.find(u=>u.type==='archer'&&!u.side)
  const original=copy(M.stats(lord))
  reject(s,bond(lord,'mage'))
  reject(s,bond(lord,'leader'))
  reject(s,bond(lord,'archer',1))
  reject(s,bond(archer,'infantry'))
  archer.xp=M.stats(archer).xp
  accept(s,{kind:'promote',id:archer.id,branch:1})
  s.bag.prism=1
  accept(s,{kind:'equip',id:archer.id,item:'prism'})
  const snapshot=copy(archer)
  accept(s,bond(lord,'archer',1))
  assert.deepEqual(copy(archer),snapshot)
  assert.equal(M.stats(lord).reach,4)
  assert.deepEqual(M.stats(lord).attacks,M.baseRank(archer).attacks)
  assert.equal(M.stats(lord).hp,original.hp)
  assert.equal(M.stats(lord).role,'lord')
  reject(s,bond(lord,null))
  accept(s,{kind:'end'})
  accept(s,{kind:'end'})
  accept(s,bond(lord,null))
  assert.deepEqual(copy(M.stats(lord)),original)
})

test('casting and killing award hero XP and promotion XP without granting free turns',()=>{
  const s=funded(),lord=s.units[0],enemy=s.units.find(u=>u.side&&u.type==='infantry')
  const p=M.neighbors(lord.x,lord.y,0).find(p=>!s.units.some(u=>M.distance(u,p)===0)&&M.canStand(s,p,enemy))
  Object.assign(enemy,p,{hp:12})
  accept(s,study(lord,'cinderfall'))
  const result=accept(s,{kind:'skill',skill:'cinderfall',id:lord.id,target:enemy.id})
  assert.ok(result.some(e=>e.kind==='death'))
  assert.equal(lord.hero.xp,18)
  assert.equal(lord.xp,12)
  assert.equal(lord.mp,0)
  assert.equal(lord.acted,true)
  accept(s,level(lord,'xp'))
  assert.equal(lord.hero.xp,10)
  assert.equal(lord.acted,true)
  assert.equal(lord.mp,0)
  reject(s,bond(lord,'archer'))
})

test('chapter transfer preserves a hero, the lord and a trained soldier and clears turn-specific bond locks',()=>{
  const s=funded(),lord=s.units[0],troop=s.units[1]
  accept(s,buildHall)
  const [recruit]=accept(s,hire('feye')),hero=s.units.find(u=>u.id===recruit.id)
  accept(s,study(troop,'impact'))
  accept(s,study(hero,'swiftshot'))
  accept(s,level(hero,'resources'))
  accept(s,level(hero,'resources'))
  accept(s,talent(hero,'footwork'))
  accept(s,bond(lord,'infantry'))
  accept(s,study(lord,'cinderfall'))
  M.gainHeroXP(hero,111)
  const carry=M.veterans(s,[hero.id,troop.id])
  const next=M.newGame(1,909,carry)
  assert.ok(M.valid(copy(next)))
  assert.equal(M.ecoCount(next,0),0)
  const heir=next.units.find(u=>u.hero?.id==='feye')
  assert.deepEqual(M.heroInfo(heir),M.heroInfo(hero))
  assert.deepEqual(heir.learned,['swiftshot'])
  assert.ok(next.units.some(u=>u.type==='infantry'&&u.learned?.includes('impact')))
  const nextLord=next.units.find(u=>!u.side&&u.type==='leader')
  assert.equal(M.heroInfo(nextLord).bond.type,'infantry')
  assert.equal(nextLord.hero.bondRound,undefined)
  assert.ok(M.abilities(nextLord).includes('cinderfall'))
  accept(next,bond(nextLord,null))
  funded(next)
  reject(next,hire('odan'))
  accept(next,buildHall)
  reject(next,hire('feye'))
  assert.ok(M.atCapacity(next))
  reject(next,hire('odan'))
  next.units = next.units.filter(u => u.side || u.type === 'leader' || u.hero || u.learned?.length)
  assert.ok(!M.atCapacity(next))
  accept(next,hire('odan'))
  for(const change of [
    h=>h.level=61,h=>h.xp=-1,h=>h.id='mira',h=>h.talents={farshot:1},h=>h.bond={type:'leader',branch:0},
    h=>h.talents={footwork:2},h=>h.bondRound=5,h=>h.talents={unknown:1},
  ]){
    const broken=copy(next)
    change(broken.units.find(v=>v.id===heir.id).hero)
    assert.equal(M.valid(broken),false)
  }
})

test('optional training caps apply jointly to study and resource leveling, never to XP alone',()=>{
  const s=funded(M.createExpedition({mode:'city',townLimits:{train:1}}))
  const u=s.units.find(v=>v.type==='leader'&&!v.side)
  accept(s,study(u,'swiftshot'))
  reject(s,level(u,'resources'))
  M.gainHeroXP(u,12)
  accept(s,level(u,'xp'))
  assert.equal(M.townCounts(s).train,1)
  const puzzle=M.createExpedition({mode:'puzzle'})
  const explorer=puzzle.units.find(v=>v.type==='leader'&&!v.side)
  reject(puzzle,level(explorer,'resources'))
  reject(puzzle,study(explorer,'cinderfall'))
  reject(puzzle,hire('odan'))
})
