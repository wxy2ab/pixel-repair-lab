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

test('all 50 hero templates can be hired, trained, promoted, bonded and carried into a new chapter', t => {
  const offers = M.heroOffers, roster = offers(game())
  assert.equal(roster.length,50)
  assert.equal(new Set(roster.map(o => o.id)).size,50)
  const troops = M.unitTypes.filter(type => type !== 'leader' && !M.creatures[type] && !M.specialistUnits.includes(type))
  assert.equal(troops.length,21)
  assert.deepEqual(new Set(roster.map(o => o.type)),new Set(troops))
  for (const type of troops) assert.ok(roster.filter(o => o.type === type).length >= 2,type)
  // Make each candidate the last one available, then execute the real orders.
  let remaining
  t.mock.method(M,'heroOffers',s => offers(s).filter(o => o.id === remaining))
  for (const {id,type} of roster) {
    remaining = id
    const s = rich()
    play(s,build('hall'))
    const hire = suggest(s,full)
    assert.deepEqual(hire,{kind:'hireHero',hero:id})
    const [joined] = play(s,hire)
    const u = s.units.find(v => v.id === joined.id)
    const study = suggest(s,full)
    assert.equal(study.id,u.id)
    assert.equal(study.kind,'learn')
    assert.ok(M.studyList(s,u).some(k => k.id === study.skill && !k.reason))
    play(s,study)
    const path = ['infantry','ironwall','tidelance','turtle'].includes(type) ? 'strength' :
      ['priest','mage','coral','runist','tempest','siren','dryad','sunwing','smith'].includes(type) ? 'insight' : 'footwork'
    const item = path === 'insight' ? 'mistorb' : 'oathblade'
    s.bag[item] = 1
    const gear = suggest(s,full)
    assert.deepEqual(gear,{kind:'equip',id:u.id,item})
    play(s,gear)
    M.gainHeroXP(u,17)
    for (const level of [2,3]) {
      const command = suggest(s)
      assert.deepEqual(command,{kind:'levelHero',id:u.id,method:'xp'})
      play(s,command)
      assert.equal(u.hero.level,level)
    }
    const point = suggest(s)
    assert.deepEqual(point,{kind:'talent',id:u.id,talent:path})
    play(s,point)
    assert.equal(M.heroPromotion(s,u,manual),undefined)
    u.xp = M.stats(u).xp
    const promotion = M.ai(s,{style:'balanced'})
    assert.equal(promotion.kind,'promote')
    assert.ok([1,2].includes(M.heroPromotion(s,u)))
    assert.equal(promotion.branch,M.heroPromotion(s,u))
    if (id === 'odan' || type === 'infantry') {
      assert.equal(M.ai(s,{style:'warden'}).branch,1)
      assert.equal(M.ai(s,{style:'raider'}).branch,2)
    }
    play(s,promotion)
    for (const [tier,level] of [25,45].entries()) {
      u.hero.level = level
      u.hp = M.stats(u).hp
      const own = suggest(s)
      assert.equal(own.talent,id+tier)
      play(s,own)
    }
    play(s,{kind:'end'})
    play(s,{kind:'end'})
    play(s,{kind:'bond',id:u.id,type:'archer',branch:0})
    const saved = JSON.parse(JSON.stringify(s))
    const next = M.newGame(1,909,M.veterans(saved,[u.id]))
    assert.ok(M.valid(next),id)
    const veteran = next.units.find(v => v.hero?.id === id)
    assert.deepEqual(M.heroInfo(veteran),M.heroInfo(u))
    assert.deepEqual(veteran.hero.talents,u.hero.talents)
    assert.deepEqual(veteran.learned,u.learned)
    assert.deepEqual(veteran.hero.bond,{type:'archer',branch:0})
    assert.equal(veteran.hero.bondRound,undefined)
    assert.equal(M.abilities(veteran).includes('art_'+id),M.heroTactic(id).kind === 'active')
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

test('same-troop hiring weighs formations, skill partners, route objectives and terrain', t => {
  const offers = M.heroOffers
  let type
  t.mock.method(M,'heroOffers',s => offers(s).filter(o => o.type === type))
  const ready = chapter => {
    const s = rich(game(chapter))
    play(s,build('hall'))
    return s
  }
  function choose(s, troop, hero) {
    type = troop
    const command = suggest(s,full)
    assert.deepEqual(command,{kind:'hireHero',hero})
    return play(s,command)[0].id
  }
  // Keep the encounter identical except for the flier at the crossing.
  const base = ready(0), airRaid = structuredClone(base)
  const rider = base.units.find(u=>u.side && u.type==='rider')
  rider.type = 'infantry'
  rider.hp = M.stats(rider).hp
  rider.mp = M.stats(rider).mp
  const first = choose(base,'archer','ryn')
  const flier = airRaid.units.find(u=>u.id===rider.id)
  flier.type = 'falcon'
  flier.hp = M.stats(flier).hp
  flier.mp = M.stats(flier).mp
  choose(airRaid,'archer','corven')
  const both = rich(M.newGame(1,2026,M.veterans(base,[first])))
  play(both,build('hall'))
  assert.equal(M.atCapacity(both),true)
  const veteran = both.units.find(u=>u.hero?.id==='ryn')
  const regular = both.units.find(u=>!u.side && u.type==='archer' && u!==veteran)
  both.units = both.units.filter(u=>u!==regular)
  choose(both,'archer','corven')
  assert.deepEqual(both.hired,['ryn','corven'])
  assert.ok(both.units.some(u => u.hero?.id === 'ryn' && !M.abilities(u).includes('art_corven')))
  assert.ok(both.units.some(u => u.hero?.id === 'corven' && M.abilities(u).includes('art_corven')))

  const armor = ready(0), enemy = armor.units[5]
  enemy.type = 'ironwall'
  enemy.hp = M.stats(enemy).hp
  enemy.mp = M.stats(enemy).mp
  const noMark = structuredClone(armor)
  noMark.units = noMark.units.filter(u => u.side || u.type !== 'archer')
  choose(armor,'runist','tamu')
  choose(noMark,'runist','ves')
  choose(ready(0),'rider','lark')
  choose(ready(4),'rider','haro')
  choose(ready(1),'groveblade','syl')
  choose(ready(2),'groveblade','ivny')
})

test('a reliable finishing art conserves the formation switch after increasing aim', () => {
  const s = rich()
  play(s,build('hall'))
  const [hero] = play(s,{kind:'hireHero',hero:'sethi'})
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  Object.assign(lord(s),{acted:true,mp:0})
  const target = s.units[5]
  Object.assign(target,{x:5,y:5,hp:8})
  assert.equal(M.preview(s,hero.id,target.id),null)
  assert.ok(M.skillPreview(s,hero.id,'art_sethi',target.id).killChance<.9)
  assert.equal(suggest(s).kind,'bond')
  s.bag.trueglass=1
  play(s,{kind:'equip',id:hero.id,item:'trueglass'})
  assert.ok(M.skillPreview(s,hero.id,'art_sethi',target.id).killChance>=.9)
  assert.equal(suggest(s),null)
  const cast = M.skillAI(s)
  assert.deepEqual(cast,{kind:'skill',skill:'art_sethi',id:hero.id,target:target.id})
  play(s,cast)
  assert.ok(!s.units.includes(target))
})

test('an army without a fast flier recruits a scout on the long siege and courier routes of the previous atlas', async () => {
  await import('../games/mistvale/atlas-v2.js')
  const scout = rank => rank.mobility.fly && rank.mp >= 7
  for (const chapter of [2,3]) {
    const s = M.newGame(chapter,2026,[],undefined,undefined,undefined,1,2)
    assert.ok(M.mapOf(s).w >= 30)
    assert.ok(!s.units.some(u => !u.side && scout(M.stats(u))))
    const hall = suggest(s,full)
    assert.deepEqual(hall,build('hall'))
    play(s,hall)
    const command = suggest(s,full)
    assert.equal(command.kind,'hireHero')
    const [joined] = play(s,command)
    assert.ok(scout(M.stats(s.units.find(u => u.id === joined.id))))
  }
})

test('full management fills missing roles, studies only eligible courses and honors shared training limits', () => {
  for (const [style,fits] of [
    ['raider',r => r.reach >= 3],
    ['warden',r => r.role === 'armor' && r.hp >= 45],
    ['explore',r => r.mobility.fly && r.mp >= 7],
    ['mystic',r => r.attacks.some(a => a.magic)],
  ]) {
    const s = rich()
    const hall = suggest(s,{...full,style})
    assert.deepEqual(hall,build('hall'))
    assert.deepEqual(M.ai(s,{...full,style}),hall)
    play(s,hall)
    const action = suggest(s,{...full,style})
    assert.equal(action.kind,'hireHero')
    assert.ok(fits(M.heroOffers(s).find(o => o.id === action.hero).rank),style)
    play(s,action)
  }
  const s = rich(M.createExpedition({mode:'war',seed:20,sides:2,townLimits:{train:1}}))
  s.units = s.units.filter(u => u.side || !M.stats(u).heal)
  play(s,build('hall'))
  const hire = suggest(s,full)
  assert.ok(M.heroOffers(s).find(o => o.id === hire.hero).rank.heal >= 7)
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

test('a strong mythic roll is attractive but does not override missing healing or a depleted stock', () => {
  const s = rich(M.newGame(0,1))
  play(s,build('hall'))
  const rare = M.heroOffers(s).find(o => o.quality === 4)
  assert.equal(rare.rank.heal,0)
  const unstaffed = structuredClone(s), depleted = structuredClone(s)
  const recruit = suggest(s,full)
  assert.deepEqual(recruit,{kind:'hireHero',hero:rare.id})
  const [joined] = play(s,recruit)
  const candidate = s.units.find(u => u.id === joined.id)
  assert.deepEqual(M.stats(candidate),rare.rank)
  assert.deepEqual(M.heroInfo(candidate).perks,rare.perks)
  unstaffed.units = unstaffed.units.filter(u => u.side || !M.stats(u).heal)
  const healer = suggest(unstaffed,full)
  assert.ok(M.heroOffers(unstaffed).find(o => o.id === healer.hero).rank.heal > 0)
  play(unstaffed,healer)
  assert.ok(rare.cost.gem)
  M.ecoStock(depleted).gem = 0
  const alternate = suggest(depleted,full)
  assert.equal(alternate.kind,'hireHero')
  assert.notEqual(alternate.hero,rare.id)
  play(depleted,alternate)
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
  assert.equal(companion.kind,'hireHero')
  assert.ok(M.heroOffers(chapter).find(o => o.id === companion.hero).rank.mobility.fly)
  play(chapter,companion)
  assert.deepEqual(chapter.hired,['odan',companion.hero])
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
