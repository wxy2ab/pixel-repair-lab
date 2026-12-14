import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
for(const file of ['campaign','dusk','dusk-early','dusk-middle','dusk-finale','atlas-v2','legacy','units',
  'creatures','abilities','heroes','studies','hero-ai','items','gear-advisor','pack-gear','scenarios',
  'expeditions','puzzles','economy','tactics','engine','operations','chronicles','wild','missions','stories',
  'library','world','transport','domains','fog'])await import('../games/mistvale/'+file+'.js')
const M=globalThis.MV
const trial=bag=>M.newGame(0,2026,[],bag,undefined,undefined,1,2)
const town=(op,type,fields)=>({kind:'economy',op,type,...fields})
const use=(item,id=2)=>({kind:'use',id,item})
const equip=(item,id=2)=>({kind:'equip',id,item})
const pass={kind:'end'}
const reload=s=>JSON.parse(JSON.stringify(s))
function play(s,...actions){
  for(const action of actions){
    assert.ok(M.act(s,action),JSON.stringify(action))
    assert.ok(M.valid(reload(s)),JSON.stringify(action))
  }
}
function reject(s,action){
  const before=structuredClone(s)
  assert.equal(M.act(s,action),null)
  assert.deepEqual(s,before)
}
function city(race=0){
  const s=race===1?M.startBook('dusk',0,1,2026):M.createExpedition({mode:'city',seed:74,sides:2,race,project:'either'})
  s.gold[0]=900
  for(const k in M.ecoStock(s))M.ecoStock(s)[k]=300
  for(const type in M.ecoBuildings)play(s,town('build',type))
  for(const level of [2,3,4])play(s,town('capital','citadel',{level}))
  return s
}
function upgrade(s,type,branch,level){
  play(s,town('upgrade',type,{index:M.economy.plotIndex(s,type),level,branch}))
}

test('specialist gear separates physical, magic and true hits, tempering follows a swap',()=>{
  const s=trial({keenlens:1,moonquartz:1,lamellar:1,unityseal:1,prism:1})
  const u=s.units[1],foe=s.units.find(v=>v.side),base=M.combatProfile(s,u)
  const hits=()=>['physical','magic','true'].map(damageType=>M.skillImpact(s,u,foe,20,{damageType}))
  const plain=hits()
  play(s,equip('keenlens'))
  assert.equal(M.combatProfile(s,u).crit,base.crit+10)
  assert.deepEqual(hits().map(h=>h.damageBonus),[14,0,0])
  play(s,equip('moonquartz'))
  assert.equal(M.combatProfile(s,u).magicDefense,base.magicDefense+8)
  assert.deepEqual(hits().map(h=>h.damageBonus),[0,19,0])
  play(s,equip('lamellar'))
  const armor=M.combatProfile(s,u)
  assert.equal(armor.physicalDefense,base.physicalDefense+15)
  assert.equal(armor.magicDefense,base.magicDefense+6)
  assert.equal(M.skillImpact(s,foe,u,20,{damageType:'true'}).damage,20)
  play(s,equip('unityseal'))
  assert.deepEqual(hits().map(h=>h.damageBonus),[13,13,13])
  assert.equal(hits()[2].damage,23)
  play(s,equip('prism'))
  assert.deepEqual(hits(),plain)
  const c=city()
  upgrade(c,'forge',1,2)
  upgrade(c,'forge',1,3)
  play(c,town('craft','keenlens'),equip('keenlens'),town('train','temper',{id:2}))
  assert.deepEqual(M.gearCombat(c.units[1]),{crit:13,physicalDamage:14})
  upgrade(c,'forge',1,4)
  play(c,town('craft','lamellar'),equip('lamellar'))
  assert.deepEqual(M.gearCombat(c.units[1]),{physicalDefense:15,magicDefense:12})
})

test('combat tonics survive an enemy turn and a reload, then expire together without consuming another dose',()=>{
  let s=trial({hawkbrew:2,oakbalm:1,veilmist:1})
  const base=M.combatProfile(s,s.units[1])
  play(s,use('hawkbrew'))
  const boosted=M.combatProfile(s,s.units[1])
  assert.equal(boosted.crit,base.crit+16)
  assert.equal(boosted.magicCrit,base.magicCrit+16)
  reject(s,use('hawkbrew'))
  reject(s,use('oakbalm'))
  for(const tonic of [null,{item:'potion',until:2},{item:'hawkbrew',until:3},{item:'hawkbrew',until:2,power:30}]){
    const bad=reload(s)
    bad.units[1].tonic=tonic
    assert.equal(M.valid(bad),false)
  }
  play(s,pass,pass)
  s=reload(s)
  play(s,pass)
  assert.equal(M.tonicCombat(s,s.units[1]).crit,16)
  play(s,pass)
  assert.equal(s.units[1].tonic,undefined)
  assert.equal(s.bag.hawkbrew,1)
  play(s,use('oakbalm'),use('veilmist',3))
  assert.deepEqual(M.tonicCombat(s,s.units[1]),{physicalDefense:18,magicDefense:4})
  assert.deepEqual(M.tonicCombat(s,s.units[2]),{magicDefense:20,physicalDefense:4})
})

test('both branches unlock specialist recipes at the stated tier with an original icon and bilingual text',()=>{
  const source=readFileSync(new URL('../games/mistvale/symbols.js',import.meta.url),'utf8')
  for(const branch of [1,2]){
    const s=city()
    play(s,town('craft','hawkbrew'))
    for(const [type,level,left,right] of [['sanctum',2,'veilmist','oakbalm'],['forge',3,'keenlens','moonquartz'],['forge',4,'lamellar','unityseal']]){
      const [wanted,other]=branch===1?[left,right]:[right,left]
      reject(s,town('craft',wanted))
      if(level===3)upgrade(s,type,branch,2)
      upgrade(s,type,branch,level)
      reject(s,town('craft',other))
      play(s,town('craft',wanted))
      assert.equal(s.bag[wanted],1)
    }
    for(const id of Object.keys(s.bag)){
      for(const lang of ['zh','en'])assert.ok(M.items[id].name[lang]&&M.items[id].desc[lang])
      const sprite=source.split(id+':[')[1].split(']]')[0]
      assert.equal(sprite.match(/'[.xdgmlw]{15}'/g).length,15,id)
    }
  }
})

test('six heritage bonuses replace earlier tiers, apply only after one exclusive discipline and have similar payback',()=>{
  const expected=[{physicalDefense:3,magicDefense:3},{physicalDamage:6,magicDamage:6},{crit:6},{physicalDefense:3},{magicDefense:6},{physicalDamage:3}]
  const cycles=[]
  for(const race of expected.keys()){
    const s=city(race),plan=M.heritagePlan(s),[u,v]=s.units
    const value=table=>Object.entries(table).reduce((n,[k,qty])=>n+qty*(k==='gold'?1:M.economy.prices(s,k,0).buy),0)
    cycles.push(plan.stages.reduce((n,t)=>n+value(t.cost),0)/value(plan.stages[2].output))
    const train=type=>town('train',type,{id:u.id})
    const branch=race%2+1
    upgrade(s,'academy',branch,2)
    reject(s,train('aimcraft'))
    upgrade(s,'academy',branch,3)
    play(s,train('aimcraft'))
    reject(s,train('ironhide'))
    assert.deepEqual(M.townCombat(s,u),{crit:8})
    for(const level of [1,2,3])play(s,town('heritage',plan.type,{level}))
    assert.deepEqual(M.townCombat(s,u),{...expected[race],crit:8+(expected[race].crit??0)})
    assert.deepEqual(M.townCombat(s,v),{})
    for(const type of ['ironhide','warding']){
      const alt=reload(s)
      play(alt,town('train',type,{id:v.id}))
      const stat=type==='ironhide'?'physicalDefense':'magicDefense'
      assert.equal(M.townCombat(alt,alt.units[1])[stat],(type==='ironhide'?10:12)+(expected[race][stat]??0))
    }
  }
  assert.ok(Math.max(...cycles)/Math.min(...cycles)<1.10,cycles.join(','))
})

test('equipment advice matches damage channels and the AI saves a dose for a visible engagement',()=>{
  const value=(type,item)=>M.gearAdvisor(null,{type,side:0},item).score
  assert.ok(value('archer','keenlens')>value('mage','keenlens'))
  assert.ok(value('mage','moonquartz')>value('archer','moonquartz'))
  assert.ok(value('ironwall','lamellar')>value('archer','lamellar'))
  const s=trial({hawkbrew:1})
  assert.equal(M.ordersAI(s),null)
  play(s,{kind:'move',id:2,x:8,y:6})
  assert.deepEqual(M.ordersAI(s),use('hawkbrew'))
  play(s,M.ordersAI(s))
  assert.equal(s.bag.hawkbrew,undefined)
})
