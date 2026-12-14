import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/' + file + '.js')
const M = globalThis.MV
function setup() {
  const s = M.newGame(0,2026)
  s.gold[0] = 400
  for (const k in M.ecoStock(s)) M.ecoStock(s)[k] = 100
  const [lord,foot,bow,priest,,foe] = s.units
  Object.assign(lord,{x:3,y:5})
  Object.assign(foe,{x:5,y:6})
  return {s,lord,foot,bow,priest,foe}
}
function play(s,command) {
  const events = M.act(s,command)
  assert.ok(events,JSON.stringify(command))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))),JSON.stringify(command))
  return events
}
const learn = (s,id,skill) => play(s,{kind:'learn',id,skill})
const cast = (s,id,skill,target) => play(s,{kind:'skill',id,skill,target})

test('all attacks declare a channel independently of their school and true hits ignore skill power',()=>{
  const channels = {physical:['impact','swiftshot','earthshaker','art_corven'],
    magic:['skybolt','cinderfall','eclipse','cometfall','art_tamu','art_kolan'],
    true:['piercingtip','soulshard','art_sethi']}
  for (const skill of Object.values(M.skills).filter(a=>a.kind==='attack')) {
    assert.ok(channels[skill.damageType]?.includes(skill.id),skill.id)
    assert.equal(M.skillInfo(null,skill.id,6).power,skill.power+(skill.damageType==='true'?0:6))
  }
  assert.equal(M.skills.piercingtip.school,'skill')
  assert.equal(M.skills.soulshard.school,'magic')
})

test('true hits ignore armor, critical chance and typed damage, pay SP and keep generic damage',()=>{
  for (const [status,bonus,damage] of [['manaflow',0,9],['deadeye',0,9],['whetstone',0,9],['rally',20,11],['farcall',16,10]]) {
    const {s,priest,foe} = setup()
    learn(s,4,'soulshard')
    if(status!=='rally')learn(s,1,status)
    cast(s,1,status,4)
    const hp=foe.hp,sp=M.skillPoints(priest),before=s.rng
    const p=M.skillPreview(s,4,'soulshard',6)
    assert.deepEqual([p.damageType,p.damageBonus,p.resistance,p.damage,p.crit,p.precision],['true',bonus,0,damage,undefined,undefined])
    const events=cast(s,4,'soulshard',6)
    assert.equal(events[0].damage,damage)
    assert.deepEqual([hp-foe.hp,sp-M.skillPoints(priest),s.rng],[damage,3,before])
  }
  const {s,foot,foe} = setup()
  learn(s,2,'piercingtip')
  foot.sp=2
  assert.equal(M.skillPreview(s,2,'piercingtip',6),null)
  foot.sp=3
  assert.equal(M.skillPreview(s,2,'piercingtip',6).damage,12)
  foe.hp=10
  assert.equal(M.skillPreview(s,2,'piercingtip',6).damage,10)
  cast(s,2,'piercingtip',6)
  assert.ok(!s.units.includes(foe))
  assert.equal(M.skillPoints(foot),0)
})

test('specialist buffs and curses modify only the stated field and expire after the displayed duration',()=>{
  for(const [skill,key,delta] of [
    ['ironlayers','physicalDefense',36],['spellguard','magicDefense',36],
    ['leverage','physicalDefense',-34],['runesplit','magicDefense',-34],
    ['whetstone','physicalDamage',34],['manaflow','magicDamage',34],
    ['deadeye','crit',18],['dimlight','crit',-18]
  ]) {
    const {s,foot,foe,lord}=setup()
    const target=delta<0?foe:foot, before=M.combatProfile(s,target)
    const sp=M.skillPoints(lord)
    learn(s,1,skill)
    const preview=M.skillPreview(s,1,skill,target.id)
    cast(s,1,skill,target.id)
    assert.equal(sp-M.skillPoints(lord),2)
    assert.equal(M.skillEffects(s,target)[key],delta,skill)
    const after=M.combatProfile(s,target)
    for(const field of ['physicalDefense','magicDefense','physicalDamage','magicDamage','crit','magicCrit']) {
      const changed=field===key||key==='crit'&&field==='magicCrit'
      const floor=field.endsWith('Defense')?-30:0
      assert.equal(after[field],changed?Math.max(floor,before[field]+delta):before[field],skill+' '+field)
    }
    while(s.round < preview.until||s.side<target.side)play(s,{kind:'end'})
    assert.deepEqual(M.combatProfile(s,target),before)
  }
})

test('a generic and a specialized buff share a slot. Forged duplicates are invalid in saves',()=>{
  const {s,foot}=setup()
  learn(s,4,'manaflow')
  cast(s,1,'rally',2)
  assert.equal(M.skillPreview(s,4,'manaflow',2),null)
  assert.equal(M.skills.ironlayers.group,M.skills.ward.group)
  assert.equal(M.skills.spellguard.group,M.skills.ward.group)
  assert.equal(M.skills.runesplit.group,M.skills.fracture.group)
  foot.effects.push({...foot.effects[0],source:4,skill:'manaflow'})
  assert.equal(M.validSkills(s),false)
})

test('support AI checks actual threat types and follows its preview',()=>{
  for (const skill of ['spellguard','ironlayers']) {
    const {s}=setup()
    learn(s,1,skill)
    const action=M.skillAI(s)
    if (skill==='spellguard')assert.equal(action,null)
    else {
      assert.deepEqual(action,{kind:'skill',id:1,skill:'ironlayers',target:2})
      play(s,action)
    }
  }
})

test('warden heroes learn the counter to the enemy army after their opening lesson',()=>{
  for(const [type,skill] of [['mage','spellguard'],['infantry','ironlayers']]) {
    const {s}=setup()
    for(const u of s.units.filter(v=>v.side&&v.type!=='leader'))Object.assign(u,{type,hp:20,mp:0})
    learn(s,1,'swiftshot')
    const action=M.heroAI(s,{heroMode:'full',style:'warden'})
    assert.deepEqual(action,{kind:'learn',id:1,skill})
    play(s,action)
  }
})

test('a physical lens and arcane gem do not empower true hits, a universal seal does',()=>{
  for(const [item,bonus] of [['keenlens',0],['moonquartz',0],['unityseal',13]]) {
    const {s,foe}=setup()
    learn(s,4,'soulshard')
    s.bag[item]=1
    play(s,{kind:'equip',id:4,item})
    const p=M.skillPreview(s,4,'soulshard',6)
    assert.equal(p.damageBonus,bonus)
    assert.equal(p.damage,Math.round(9*(100+bonus)/100))
    const hp=foe.hp
    cast(s,4,'soulshard',6)
    assert.equal(hp-foe.hp,p.damage)
  }
})
