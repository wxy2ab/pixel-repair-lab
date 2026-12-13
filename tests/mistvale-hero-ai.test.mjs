import test from 'node:test'
import assert from 'node:assert/strict'

for (const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','hero-ai','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
const full = { heroMode:'full' }, manual = { heroMode:'manual' }
const game = chapter => M.newGame(chapter ?? 0,2026)
const lord = s => s.units.find(u => !u.side && u.type === 'leader')
const build = type => ({kind:'economy',op:'build',type})
const craft = type => ({kind:'economy',op:'craft',type})
function rich(s = game()) {
  s.gold[0] = 400
  for (const k in M.ecoStock(s)) M.ecoStock(s)[k] = 100
  return s
}
function play(s, cmd) {
  const events = M.act(s,cmd)
  assert.ok(events,JSON.stringify(cmd))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))),JSON.stringify(cmd))
  return events
}
function suggest(s, orders) {
  const old = structuredClone(s)
  const action = M.heroAI(s,orders)
  assert.deepEqual(s,old)
  assert.deepEqual(M.heroAI(JSON.parse(JSON.stringify(s)),orders),action)
  return action
}

test('default assist spends XP and talents only on the player turn, without changing the suggestion preview', () => {
  const s = rich(), u = lord(s)
  const gold = s.gold[0], before = { ...M.ecoStock(s) }
  M.gainHeroXP(u,17)
  assert.equal(suggest(s,manual),null)
  for (const level of [2,3]) {
    const cmd = suggest(s)
    assert.deepEqual(cmd,{kind:'levelHero',id:u.id,method:'xp'})
    assert.deepEqual(M.ai(s,{style:'balanced'}),cmd)
    play(s,cmd)
    assert.equal(u.hero.level,level)
  }
  const point = suggest(s)
  assert.equal(point.talent,'strength')
  play(s,point)
  assert.equal(suggest(s),null)
  assert.equal(s.gold[0],gold)
  assert.deepEqual(M.ecoStock(s),before)
  assert.equal(M.townCounts(s).train,0)
  play(s,{kind:'end'})
  assert.equal(suggest(s,full),null)
})

test('hero talent paths and promotions reflect class, squad role and orders', () => {
  for (const [id,path] of Object.entries({
    odan:'strength', feye:'footwork', lark:'footwork', sol:'insight', mira:'insight', ves:'insight',
  })) {
    const s = rich()
    play(s,build('hall'))
    const [joined] = play(s,{kind:'hireHero',hero:id})
    const u = s.units.find(v => v.id === joined.id)
    u.hero.level = 3
    const point = suggest(s)
    assert.deepEqual(point,{kind:'talent',id:u.id,talent:path})
    play(s,point)
    assert.equal(M.heroPromotion(s,u,manual),undefined)
    if (id === 'odan') {
      u.xp = M.stats(u).xp
      assert.equal(M.ai(s,{style:'warden'}).branch,1)
      assert.equal(M.ai(s,{style:'raider'}).branch,2)
    }
    u.hero.level = 25
    u.hp = M.stats(u).hp
    const own = suggest(s)
    assert.equal(own.talent,id+'0')
    play(s,own)
  }
})

test('a hero changes attacks to reach a distant target, then keeps the bond and does not move the donor', () => {
  const s = game(), u = lord(s), archer = s.units[2], foe = s.units[5]
  const before = structuredClone(archer)
  Object.assign(foe,{x:5,y:5})
  assert.equal(M.preview(s,u.id,foe.id),null)
  assert.equal(suggest(s,manual),null)
  const bond = suggest(s)
  assert.deepEqual(bond,{kind:'bond',id:u.id,type:'archer',branch:0})
  play(s,bond)
  assert.ok(M.preview(s,u.id,foe.id))
  assert.equal(suggest(s),null)
  assert.deepEqual(archer,before)
  assert.equal(u.acted,false)
  delete u.hero.bondRound
  assert.equal(suggest(s),null)
  u.acted = true
  u.mp = 0
  delete u.hero.bond
  assert.equal(suggest(s),null)
})

test('full management fills missing roles, studies only eligible courses and honors shared training limits', () => {
  for (const [style,id] of [['raider','feye'],['warden','odan'],['explore','lark']]) {
    const s = rich()
    const hall = suggest(s,{...full,style})
    assert.deepEqual(hall,build('hall'))
    assert.deepEqual(M.ai(s,{...full,style}),hall)
    play(s,hall)
    assert.deepEqual(suggest(s,{...full,style}),{kind:'hireHero',hero:id})
  }
  const s = rich(M.createExpedition({mode:'war',seed:20,sides:2,townLimits:{train:1}}))
  s.units = s.units.filter(u => u.side || !M.stats(u).heal)
  play(s,build('hall'))
  const hire = suggest(s,full)
  assert.equal(hire.hero,'mira')
  const [joined] = play(s,hire)
  const study = suggest(s,full)
  assert.deepEqual(study,{kind:'learn',skill:'sunmantle',id:joined.id})
  play(s,study)
  assert.equal(M.townCounts(s).train,1)
  for (const cmd of [build('armory'),craft('mistorb'),{kind:'equip',id:joined.id,item:'mistorb'}]) {
    assert.deepEqual(suggest(s,full),cmd)
    play(s,cmd)
  }
  assert.equal(suggest(s,full),null)
  assert.equal(s.hired.length,1)
})

test('a paid hero level respects the level 25 transition and the town cap', () => {
  const s = rich(M.createExpedition({mode:'war',townLimits:{train:1}})), u = lord(s)
  u.hero = {id:'regent',level:25,xp:20,talents:{strength:2,force:2,regent0:1}}
  const cost = M.heroUpgrade(s,u).cost
  const crystals = M.ecoStock(s).crystal
  assert.equal(suggest(s),null)
  const cmd = suggest(s,full)
  assert.deepEqual(cmd,{kind:'levelHero',id:u.id,method:'both'})
  play(s,cmd)
  assert.equal(u.hero.level,26)
  assert.equal(u.hero.xp,0)
  assert.equal(M.ecoStock(s).crystal,crystals-cost.crystal)
  M.gainHeroXP(u,200)
  assert.notEqual(suggest(s,full)?.kind,'levelHero')
})

test('late specialization studies only qualified advanced skills and conserves a bond for a sure spell kill', () => {
  const s = rich(), u = lord(s), foe = s.units[5]
  u.hero = {id:'regent',level:25,xp:0,talents:{strength:2,force:2,regent0:1}}
  u.learned = ['impact','skybolt']
  Object.assign(u,{x:2,y:5})
  const command = suggest(s,full)
  assert.deepEqual(command,{kind:'learn',skill:'earthshaker',id:u.id})
  play(s,command)
  Object.assign(foe,{x:5,y:5,hp:8})
  assert.equal(suggest(s),null)
  const spell = M.skillAI(s)
  assert.equal(spell.skill,'skybolt')
  assert.equal(spell.target,foe.id)
  play(s,spell)
})

test('a prepared hero with no XP invests surplus materials before level 25 without spending the recruitment reserve', () => {
  const s = rich(), u = lord(s)
  u.learned = ['cinderfall','swiftshot']
  M.ecoStock(s).metal = 0
  s.gold[0] = 18
  const command = suggest(s,full)
  assert.deepEqual(command,{kind:'levelHero',id:u.id,method:'resources'})
  play(s,command)
  assert.equal(u.hero.level,2)
  assert.equal(u.hero.xp,0)
  assert.equal(s.gold[0],15)
  assert.equal(suggest(s,full),null)
})

test('full management protects the foundry, project budget and essential second troop', () => {
  assert.equal(suggest(rich(game(5)),full),null)
  const town = rich(M.createExpedition({mode:'city',seed:9,project:'either',buildings:2}))
  assert.equal(suggest(town,full),null)
  assert.equal(M.ai(town,full).kind,'economy')
  assert.equal(suggest(M.createExpedition({mode:'puzzle'}),full),null)
  assert.equal(suggest(game(),full),null)
  const chord = rich(game(7))
  chord.units = chord.units.filter(u => u.side || u === lord(chord))
  assert.equal(suggest(chord,full),null)
})

test('a returning veteran can be joined by a flier on an island map without exhausting the recruiting budget', () => {
  const prev = rich()
  play(prev,build('hall'))
  const [joined] = play(prev,{kind:'hireHero',hero:'odan'})
  const chapter = M.newGame(8,2026,M.veterans(prev,[joined.id]))
  const hall = suggest(chapter,full)
  assert.deepEqual(hall,build('hall'))
  play(chapter,hall)
  const companion = suggest(chapter,full)
  assert.deepEqual(companion,{kind:'hireHero',hero:'sol'})
  play(chapter,companion)
  assert.deepEqual(chapter.hired,['odan','sol'])
  assert.ok(M.recruitTypes(chapter).some(type => M.stats({type,side:0}).cost <= chapter.gold[0]))
})

test('the hall needs funds for a recruit, an open plot, and current ownership', () => {
  const s = rich()
  assert.equal(suggest(s,manual),null)
  assert.equal(suggest(s),null)
  Object.assign(M.ecoStock(s),{wood:2,stone:2,metal:1,gem:0,crystal:0})
  assert.ok(M.economy.quote(s,build('hall')))
  assert.equal(suggest(s,full),null)
  rich(s)
  const hall = suggest(s,full)
  assert.deepEqual(hall,build('hall'))
  play(s,hall)
  assert.equal(suggest(s,full).kind,'hireHero')
  s.eco.sites[M.economy.plotIndex(s,'hall')].side = 1
  const alternate = suggest(s,full)
  assert.notEqual(alternate?.kind,'hireHero')
  assert.notDeepEqual(alternate,build('hall'))
  if (alternate) play(s,alternate)
})

test('full management respects the shared town limit before planning a new hall', () => {
  const s = rich(M.createExpedition({mode:'war',sides:2,seed:20,townLimits:{actions:1}}))
  play(s,build('mill'))
  assert.equal(suggest(s,full),null)
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  const hall = suggest(s,full)
  assert.deepEqual(hall,build('hall'))
  play(s,hall)
  assert.equal(M.townBlocked(s,'build'),'actions')
  const hire = suggest(s,full)
  assert.equal(hire.kind,'hireHero')
  play(s,hire)
  assert.equal(suggest(s,full),null)
})

test('armory plans budget for both orders and can finish crafting on the following turn', () => {
  const s = rich(M.createExpedition({mode:'war',sides:2,seed:20,townLimits:{actions:1}}))
  const u = lord(s)
  u.learned = ['cinderfall','swiftshot']
  play(s,{kind:'move',id:u.id,...M.recruitCells(s)[0]})
  Object.assign(M.ecoStock(s),{metal:2,gem:0,crystal:0})
  assert.ok(M.economy.quote(s,build('armory')))
  assert.notDeepEqual(suggest(s,full),build('armory'))
  M.ecoStock(s).metal++
  const armory = suggest(s,full)
  assert.deepEqual(armory,build('armory'))
  play(s,armory)
  assert.equal(suggest(s,full),null)
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  const order = suggest(s,full)
  assert.deepEqual(order,craft('oathblade'))
  play(s,order)
  assert.ok(!M.usable(s,s.units.find(v => !v.side && v !== u),'oathblade'))
  const equip = suggest(s,full)
  assert.deepEqual(equip,{kind:'equip',id:u.id,item:'oathblade'})
  play(s,equip)
  assert.equal(suggest(s,full),null)
  assert.equal(M.townCounts(s).craft,1)
})

test('the armory uses the unlocked specialization and crafts for a matching hero', () => {
  for (const [branch,tier,item,hero] of [
    [1,2,'sunlance','feye'], [1,4,'lionheart','odan'],
    [2,2,'moonaegis','mira'], [2,4,'starveil','mira'],
  ]) {
    const s = rich()
    play(s,build('hall'))
    const [joined] = play(s,{kind:'hireHero',hero})
    play(s,build('armory'))
    play(s,build('mill'))
    for (let level=2; level<=3; level++) play(s,{kind:'economy',op:'capital',type:'citadel'})
    const index = M.economy.plotIndex(s,'armory')
    for (let level=2; level<=tier; level++) play(s,{kind:'economy',op:'upgrade',type:'armory',index,branch})
    for (const skill of ['swiftshot','cinderfall']) play(s,{kind:'learn',skill,id:lord(s).id})
    for (const cmd of [craft(item),{kind:'equip',id:joined.id,item}]) {
      assert.deepEqual(suggest(s,full),cmd)
      play(s,cmd)
    }
    assert.equal(suggest(s,full),null)
  }
})

test('full management assigns high-tier equipment without swapping it away or cycling', () => {
  const s = rich()
  play(s,build('hall'))
  const [mira] = play(s,{kind:'hireHero',hero:'mira'})
  s.bag.starlamp = 1
  assert.equal(suggest(s),null)
  const action = suggest(s,full)
  assert.deepEqual(action,{kind:'equip',id:mira.id,item:'starlamp'})
  play(s,action)
  for (let n=0; n<8; n++) {
    const cmd = suggest(s,full)
    if (!cmd) break
    play(s,cmd)
  }
  assert.equal(suggest(s,full),null)
  assert.equal(s.units.find(u => u.id === mira.id).gear,'starlamp')
  assert.equal(M.townCounts(s).train,2)
})

test('the lord can bolster an exposed ally and a healer can still save the lord after a support cast', () => {
  const s = game(), [u,foot,,priest,,enemy] = s.units
  Object.assign(enemy,{x:5,y:6})
  const action = M.skillAI(s)
  assert.deepEqual(action,{kind:'skill',skill:'rally',id:u.id,target:foot.id})
  play(s,action)
  u.hp = 5
  Object.assign(enemy,{x:3,y:5})
  const heal = M.skillAI(s)
  assert.deepEqual(heal,{kind:'skill',skill:'heal',id:priest.id,target:u.id})
  s.dispatch = {step:1,carrier:priest.id}
  assert.equal(M.skillAI(s),null)
  delete s.dispatch
  play(s,heal)
  assert.ok(u.hp>5)
})
