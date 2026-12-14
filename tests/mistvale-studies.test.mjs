import assert from 'node:assert/strict'
import test from 'node:test'
for (const file of ['campaign','legacy','units','creatures','abilities','heroes','studies','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','battle-ui']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
function game(config) {
  const s = M.newGame(0, 2026, [], undefined, config)
  s.gold[0] = 1000
  for (const k of Object.keys(M.ecoStock(s))) M.ecoStock(s)[k] = 100
  return s
}
function play(s, action) {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.ok(M.valid(JSON.parse(JSON.stringify(s))), JSON.stringify(action))
  return events
}
function reject(s, action) {
  const before = structuredClone(s)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, before)
}
const learn = (id, skill) => ({kind:'learn',id,skill})
const cast = (id, skill, target) => ({kind:'skill',id,skill,target})
const move = (u, x, y, z = 0) => Object.assign(u, {x,y,z})
const lordRank = (u, level) => { u.hero = {id:'regent',level,xp:0,talents:{}} }

test('both schools cover all three kinds and every troop has several compatible studies', () => {
  const s = game(), [lord] = s.units
  const all = M.studyList(s, lord)
  for (const school of ['magic','skill']) for (const kind of ['attack','buff','debuff']) {
    const matches = all.filter(a => a.school === school && a.kind === kind)
    assert.ok(matches.length >= 2)
    for (const a of matches) {
      for (const field of [a.name,a.description,a.requirement]) assert.ok(field.zh && field.en)
      assert.ok(a.reach > 0 && a.cost.gold && Object.keys(a.cost).length > 1)
      assert.equal(a.enemy, kind !== 'buff')
    }
  }
  for (const type of M.unitTypes) {
    const u = {type,side:0}
    const base = M.affinities(u)
    assert.ok(all.filter(k => Object.entries(k.need).every(([key,n]) => base[key] >= n)).length >= 2, type)
    assert.deepEqual(M.affinities({...u,branch:2,gear:'bell',order:'charge'}), base)
  }
})

test('the hall previews the permanent traits used to unlock studies for every hero', () => {
  const base = game()
  play(base, {kind:'economy',op:'build',type:'hall'})
  const offers = M.heroOffers(base)
  assert.equal(offers.length, 50)
  for (const {id:hero, traits} of offers) {
    const s = structuredClone(base)
    const [{id}] = play(s, {kind:'hireHero',hero})
    const u = s.units.find(unit => unit.id === id)
    assert.deepEqual(M.affinities(u), traits, hero)
    const courses = M.studyList(s, u)
    for (const course of courses) {
      const eligible = Object.entries(course.need).every(([key,minimum]) => traits[key] >= minimum)
      assert.equal(!course.reason, eligible, hero + ' ' + course.id)
    }
    const available = courses.filter(c => !c.reason)
    assert.ok(available.length, hero)
    const choice = available.at(-1)
    play(s, learn(id, choice.id))
    assert.ok(M.abilities(u).includes(choice.id))
    assert.equal(M.skills[choice.id].power + Math.sign(choice.power) * M.heroPower(u), choice.power)
  }
})

test('learning pays only once and shares training limits without consuming the soldier’s action', () => {
  const s = game(), [,foot] = s.units
  for (const a of [learn(2,'skybolt'),learn(2,'heal'),learn(6,'impact'),learn(99,'impact'),learn(2,'__proto__')]) reject(s,a)
  const stock = M.ecoStock(s)
  stock.metal = 1
  reject(s, learn(2,'impact'))
  stock.metal = 2
  const action = learn(2,'impact')
  assert.deepEqual(play(s,action), [action])
  assert.deepEqual([s.gold[0],stock.metal,stock.stone], [992,0,98])
  assert.equal(M.townCounts(s).train, 1)
  assert.equal(foot.acted, false)
  reject(s,action)
  play(s,learn(2,'sidestep'))
  assert.equal(M.studySlots(foot),2)
  reject(s,learn(2,'battlecry'))
  const limited = game(M.scenario({townLimits:{train:1}}))
  play(limited,learn(1,'battlecry'))
  reject(limited,learn(1,'cinderfall'))
  do { play(limited,{kind:'end'}) } while (limited.side)
  play(limited,learn(1,'cinderfall'))
})

test('an attack art costs the action, cannot hit allies or another layer and awards promotion XP', () => {
  const s = game(), [,foot,,,,foe] = s.units
  const action = cast(2,'impact',6)
  move(foe,5,6)
  reject(s,action)
  play(s,learn(2,'impact'))
  reject(s,cast(2,'impact',4))
  move(foe,5,6,1)
  reject(s,action)
  move(foe,6,6)
  reject(s,action)
  move(foe,5,6)
  assert.deepEqual(M.skillTargets(s,2,'impact'),[6])
  const strike=M.skillPreview(s,2,'impact',6)
  assert.deepEqual([strike.damageType,strike.resistance,strike.damage],['physical',5,19])
  assert.deepEqual(play(s,action),[{...action,amount:0,damage:19,chance:strike.chance}])
  assert.deepEqual([foe.hp,foot.hp,foot.mp,foot.acted,foot.xp],[11,34,0,true,4])
  reject(s,action)
})

test('direct magic uses the normal death path and the AI recognizes a high-probability finishing blow', () => {
  const s = game(), [lord,,,,,foe] = s.units
  play(s,learn(1,'cinderfall'))
  move(foe,4,5)
  foe.hp = 9
  const action = cast(1,'cinderfall',6)
  assert.deepEqual(M.skillAI(s),action)
  assert.equal(M.skillPreview(s,1,'cinderfall',6).damage,9)
  const events = play(s,action)
  assert.deepEqual(events[0],{...action,damage:9,amount:0,chance:86})
  assert.equal(events[1].kind,'death')
  assert.equal(s.units.includes(foe),false)
  assert.equal(lord.xp,12)
  assert.ok(M.heroInfo(lord).xp > 0)
})

test('advanced studies unlock at seven points with distinct costs and hero power', () => {
  const s = game(), [lord,,,,,foe] = s.units
  for (const id of ['impact','skybolt','eclipse','earthshaker','mirage']) reject(s,learn(1,id))
  lordRank(lord,40)
  for (const id of ['eclipse','earthshaker','mirage']) reject(s,learn(1,id))
  lord.hero.talents = {insight:1,strength:1,footwork:1}
  assert.deepEqual(M.affinities(lord),{might:7,agility:7,spirit:7})
  for (const id of ['eclipse','earthshaker','mirage']) play(s,learn(1,id))
  assert.equal(s.gold[0],945)
  move(foe,2,7)
  assert.equal(M.skillInfo(lord,'earthshaker').power,30)
  assert.equal(M.skillPreview(s,1,'earthshaker',6).damage,29)
  move(foe,5,6)
  assert.equal(M.skillPreview(s,1,'eclipse',6).damage,25)
  play(s,cast(1,'mirage',6))
  assert.equal(M.skillEffects(s,foe).evade,-28)
})

test('a phoenix can save a unit from an enemy’s learned attack', () => {
  const s = game(), [,foot,,,,foe] = s.units
  play(s,{kind:'end'})
  s.gold[1] = 100
  move(foe,5,6)
  foot.hp = 10
  foot.gear = 'phoenix'
  play(s,learn(6,'impact'))
  assert.equal(s.gold[0],1000)
  const events = play(s,cast(6,'impact',2))
  assert.deepEqual(events.map(e=>e.kind),['skill','revive'])
  assert.equal(foot.hp,17)
  assert.equal(foot.gear,undefined)
})

test('hero power affects healing, innate states and learned attacks and snapshots active bonuses', () => {
  const s = game(), [lord,foot,,priest,,foe] = s.units
  lordRank(lord,30)
  lord.gear = 'bell'
  priest.hp = 5
  assert.equal(M.skillPreview(s,1,'aid',4).amount,7 + M.stats(lord).heal + 2)
  play(s,learn(1,'skybolt'))
  move(foe,6,6)
  assert.equal(M.skillPreview(s,1,'skybolt',6).damage,14)
  play(s,cast(1,'rally',2))
  assert.equal(M.skillEffects(s,foot).damage,22)
  lord.hero.level = 60
  assert.equal(M.skillEffects(s,foot).damage,22)
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  play(s,learn(1,'battlecry'))
  reject(s,cast(1,'battlecry',2))
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  play(s,cast(1,'battlecry',2))
  assert.equal(M.skillEffects(s,foot).damage,30)
  assert.match(M.skillEffects(s,foot).list.at(-1).description.en,/30%/)
})

test('a mythic caster can save a maximum-power buff which lasts after the caster falls', () => {
  // Origin 8959 draws Resonance, Seer’s blood and Starborn on Neva.
  const hero = {id:'neva', level:60, xp:0, origin:8959, talents:{neva0:1, insight:1, focus:2}}
  const s = M.newGame(1, 13, [{type:'siren', branch:0, xp:0, hero, learned:['sunmantle']}])
  const lord = s.units[0], neva = s.units.find(u => u.hero?.id === 'neva')
  assert.equal(M.heroInfo(neva).quality, 4)
  assert.equal(M.heroPower(neva), 15)
  assert.equal(M.heroPower(neva), M.maxHeroPower)
  play(s, cast(neva.id, 'sunmantle', lord.id))
  assert.equal(lord.effects[0].boost, 15)
  assert.equal(M.skillEffects(s, lord).guard, M.skills.sunmantle.power + 15)
  s.units = s.units.filter(u => u !== neva)
  const loaded = JSON.parse(JSON.stringify(s))
  assert.ok(M.valid(loaded))
  assert.equal(M.skillEffects(loaded, loaded.units[0]).guard, M.skills.sunmantle.power + 15)
  loaded.units[0].effects[0].boost++
  assert.equal(M.valid(loaded), false)
})

test('learned debuffs affect combat forecasts and can be cleansed by a priest', () => {
  const s = game(), [,foot,,,,foe] = s.units
  play(s,{kind:'end'})
  s.gold[1] = 100
  move(foe,5,6)
  play(s,learn(6,'shieldcrack'))
  play(s,cast(6,'shieldcrack',2))
  play(s,{kind:'end'})
  assert.equal(M.skillEffects(s,foot).guard,-32)
  assert.equal(M.preview(s,2,6).defender.guard,-32)
  assert.equal(M.skillPreview(s,4,'heal',2).cleanses,1)
  play(s,cast(4,'heal',2))
  assert.equal(M.skillEffects(s,foot).guard,0)
})

test('the lord, a soldier and a bonded hero carry studies into another chapter', () => {
  const s = game()
  play(s,{kind:'economy',op:'build',type:'hall'})
  const [{id}] = play(s,{kind:'hireHero',hero:'odan'})
  play(s,learn(1,'cinderfall'))
  play(s,learn(2,'impact'))
  play(s,learn(id,'impact'))
  play(s,{kind:'end'})
  play(s,{kind:'end'})
  const hero = s.units.find(u=>u.id===id)
  const before = M.affinities(hero)
  play(s,{kind:'bond',id,type:'priest',branch:0})
  assert.deepEqual(M.affinities(hero),before)
  const next = M.newGame(1,2026,M.veterans(s,[2,id]))
  assert.ok(M.valid(next))
  assert.deepEqual(next.units.filter(u=>u.learned).map(u=>[u.type,u.learned]),
    [['leader',['cinderfall']],['infantry',['impact']],['ironwall',['impact']]])
  assert.deepEqual(next.units.find(u=>u.hero?.id==='odan').hero.bond,{type:'priest',branch:0})
})

test('loaded studies and effect snapshots cannot forge extra slots, damage or attributes', () => {
  const s = game()
  assert.ok(M.valid(s))
  for (const list of [null,'impact',['heal'],['skybolt'],['impact','impact'],['constructor'],
    ['sidestep','impact','battlecry']]) {
    const copy = structuredClone(s)
    copy.units[1].learned = list
    assert.equal(M.valid(copy),false)
  }
  play(s,learn(1,'sunmantle'))
  play(s,cast(1,'sunmantle',2))
  for (const patch of [{boost:4},{boost:-1},{skill:'impact'},{skill:'starpath'},{power:99}]) {
    const copy = structuredClone(s)
    Object.assign(copy.units[1].effects[0],patch)
    assert.equal(M.valid(copy),false)
  }
})
