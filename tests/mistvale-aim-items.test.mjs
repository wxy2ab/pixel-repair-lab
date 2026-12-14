import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

for(const f of ['campaign','units','creatures','abilities','heroes','studies','hero-ai','items','gear-advisor',
  'pack-gear','scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions',
  'stories','library','transport','domains','world','fog'])await import('../games/mistvale/'+f+'.js')
const M=globalThis.MV
const town=(op,type,fields)=>({kind:'economy',op,type,...fields})
const equip=(id,item='trueglass')=>({kind:'equip',id,item})
const train=(id,type)=>town('train',type,{id})
const craft=town('craft','trueglass')
function play(s,...orders){
  for(const order of orders){
    assert.ok(M.act(s,order),JSON.stringify(order))
    assert.ok(M.valid(JSON.parse(JSON.stringify(s))),JSON.stringify(order))
  }
}
function reject(s,order){
  const before=structuredClone(s)
  assert.equal(M.act(s,order),null)
  assert.deepEqual(s,before)
}
function city(race=0,townLimits={}){
  const s=M.createExpedition({seed:74,mode:'city',sides:2,race,townLimits})
  for(const k of Object.keys(M.ecoStock(s)))M.ecoStock(s)[k]=100
  play(s,town('build','forge'),town('build','academy'))
  return s
}
function upgrade(s,branch=1){
  for(const type of ['forge','academy'])
    play(s,town('upgrade',type,{index:M.economy.plotIndex(s,type),branch,level:2}))
}

test('every race and both branches unlock the same paid gear and mutually exclusive attributes at tier II',()=>{
  for(let race=0;race<6;race++)for(const branch of [1,2]){
    const s=city(race)
    const [lord,unit]=s.units.filter(u=>!u.side)
    reject(s,craft)
    reject(s,train(lord.id,'sight'))
    reject(s,train(unit.id,'footwork'))
    upgrade(s,branch)
    for(const [action,cost] of [[craft,{wood:2,metal:2,gem:2}],
      [train(lord.id,'sight'),{wood:2,metal:1,gem:1}],
      [train(unit.id,'footwork'),{stone:2,wood:2,crystal:1}]]){
      const before={...M.ecoStock(s)}
      play(s,action)
      for(const k in before)assert.equal(before[k]-M.ecoStock(s)[k],cost[k]??0)
    }
    assert.equal(s.bag.trueglass,1)
    assert.equal(M.stats(lord).accuracy,6)
    assert.equal(M.stats(unit).evade,(M.stats({...unit,training:undefined}).evade??0)+5)
    for(const id of ['vigor','march','footwork','sight'])reject(s,train(lord.id,id))
    reject(s,train(unit.id,'sight'))
    const bad=structuredClone(s)
    bad.units[0].training={skill:'sight'}
    assert.equal(M.valid(bad),false)
  }
})

test('a tempered Starfinder follows real gear swaps and applies aim once to every offensive channel',()=>{
  const s=city()
  upgrade(s)
  const u=s.units[1],foe=s.units.find(v=>v.side),ally=s.units[2]
  const initial=M.attackAim(s,u)
  const dodge=M.evasion(s,ally)
  const channels=['physical','magic','true'].map(damageType=>({damageType,school:damageType==='magic'?'magic':'skill'}))
  const hits=()=>channels.map(k=>M.skillImpact(s,u,foe,11,k))
  const baseline=hits()
  const strike=()=>M.forecast(s,u,foe,M.stats(u).attacks[0]).attacker
  const weapon=strike()
  play(s,craft,equip(u.id))
  assert.equal(M.attackAim(s,u)-initial,10)
  play(s,train(u.id,'temper'))
  assert.equal(M.attackAim(s,u)-initial,13)
  play(s,train(u.id,'sight'),train(ally.id,'footwork'))
  assert.equal(M.attackAim(s,u)-initial,19)
  assert.equal(strike().accuracy-weapon.accuracy,19)
  assert.equal(M.evasion(s,ally)-dodge,5)
  for(const [i,hit] of hits().entries()){
    assert.equal(hit.accuracy-baseline[i].accuracy,19)
    assert.equal(hit.chance,M.hitChance(hit.evade,hit.accuracy))
    assert.equal(hit.damage,baseline[i].damage)
  }
  play(s,town('craft','cloak'),equip(u.id,'cloak'))
  assert.equal(M.attackAim(s,u)-initial,6)
  assert.equal(M.stats(u).evade,20)
  play(s,equip(u.id))
  assert.equal(M.stats(u).accuracy,19)
  assert.equal(M.stats(u).evade,0)
})

test('the new options obey shortages, map limits and native validation',()=>{
  const s=city(0,{craft:1,train:1})
  upgrade(s,2)
  const u=s.units[1]
  M.ecoStock(s).gem=0
  reject(s,craft)
  reject(s,train(u.id,'sight'))
  M.ecoStock(s).gem=50
  play(s,craft,equip(u.id),train(u.id,'sight'))
  reject(s,craft)
  reject(s,train(u.id,'temper'))
  play(s,{kind:'end'},{kind:'end'},train(u.id,'temper'))
  assert.equal(M.stats(u).accuracy,19)
})

test('advice accounts for attack power and tempering, and the icon is a complete bilingual pack entry',()=>{
  const s=city()
  upgrade(s)
  play(s,craft)
  assert.equal(M.packCategory('trueglass'),'normal')
  const short={type:'archer',side:0}
  const score=u=>M.gearAdvisor(null,u,'trueglass').score
  assert.ok(score({...short,training:{temper:true}})>score(short))
  assert.ok(score({...short,branch:1})>score(short))
  const before=structuredClone(s)
  const candidates=M.gearCandidates(s,'trueglass')
  assert.ok(candidates.length>1)
  const plans=M.gearPlan(s,{scope:'all'})
  assert.equal(plans.length,1)
  assert.equal(plans[0].item,'trueglass')
  assert.equal(plans[0].score,candidates[0].score)
  assert.deepEqual(s,before)
  for(const lang of ['zh','en']){
    assert.match(candidates[0].reason[lang],/10/)
    for(const course of ['sight','footwork']){
      assert.ok(M.economy.courses[course].name[lang])
      assert.ok(M.economy.courses[course].effect[lang])
    }
    assert.match(M.items.trueglass.desc[lang],/10/)
    assert.match(M.economy.gearEffects.trueglass[lang],/3/)
  }
  const source=readFileSync(new URL('../games/mistvale/symbols.js',import.meta.url),'utf8')
  const sprite=source.split('trueglass:[')[1].split(']]')[0]
  assert.equal(sprite.match(/'[.xdgmlw]{15}'/g).length,15)
})
