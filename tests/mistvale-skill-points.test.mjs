import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','units','creatures','abilities','heroes','studies','items','economy','engine']) {
  await import('../games/mistvale/' + name + '.js')
}
const M = globalThis.MV

const game = bag => M.startClassic(0, 1, 2026, [], bag)
const use = (id, item) => ({kind:'use', id, item})
const cast = (id, skill, target) => ({kind:'skill', id, skill, target})
const save = s => JSON.parse(JSON.stringify(s))
function play(s, action) {
  const events = M.act(s, action)
  assert.ok(events, JSON.stringify(action))
  assert.ok(M.valid(save(s)))
  return events
}
function reject(s, action) {
  const before = structuredClone(s)
  assert.equal(M.act(s, action), null)
  assert.deepEqual(s, before)
}

test('every innate, learned and signature skill has a cost and legacy armies start full', () => {
  const s = game(), [lord, troop] = s.units
  for (const skill of Object.values(M.skills))
    assert.ok(Number.isInteger(skill.spCost) && skill.spCost >= 2 && skill.spCost <= M.skillCap(troop), skill.id)
  assert.deepEqual(['heal', 'art_fiora', 'cinderfall', 'eclipse'].map(M.skillCost), [2,3,3,4])
  assert.ok(s.units.every(u => u.sp === undefined))
  assert.deepEqual([M.skillPoints(lord), M.skillPoints(troop)], [8,6])
  for (const value of [null, -1, 2.5, '3', 7, 999]) {
    const forged = save(s)
    forged.units[1].sp = value
    assert.equal(M.valid(forged), false)
  }
  lord.sp = 2
  const order = cast(1, 'rally', 2)
  const before = save(s)
  assert.equal(M.skillPreview(s,1,'rally',2).spCost, 2)
  assert.deepEqual(save(s), before)
  play(s, {...order, spCost:0})
  assert.equal(lord.sp, 0)
  const next = M.startClassic(1, 1, 2027, M.veterans(s, []))
  assert.equal(M.skillPoints(next.units[0]), 8)
})

test('one lightning arc spends a single cost even when it hits two enemies', () => {
  const s = game()
  const [, , , , , first, second] = s.units
  Object.assign(first, {x:4,y:5})
  Object.assign(second, {x:5,y:5})
  s.hired = ['kolan']
  const hero = {id:'kolan', origin:1, xp:0, level:1, talents:{}}
  const storm = M.spawn(s, {type:'tempest', x:2, y:5, side:0, hero})
  const events = play(s, cast(storm.id, 'art_kolan', first.id))
  assert.equal(events.filter(e => e.kind === 'skill').length, 2)
  assert.equal(storm.sp, 5)
})

test('refreshes keep outstanding costs and an exhausted caster can use a tonic at full HP', () => {
  const s = game({hourglass:1, potion:2}), [lord] = s.units
  reject(s, use(1, 'potion'))
  lord.sp = 2
  play(s, cast(1, 'rally', 2))
  play(s, use(1, 'hourglass'))
  assert.equal(lord.acted, false)
  assert.deepEqual(M.skillTargets(s,1,'rally'), [])
  assert.equal(M.skillPreview(s,1,'rally',3), null)
  reject(s, cast(1, 'rally', 3))
  play(s, use(1, 'potion'))
  assert.equal(lord.sp, 3)
  assert.equal(lord.hp, M.stats(lord).hp)
  play(s, cast(1, 'rally', 3))
  assert.equal(lord.sp, 1)
  lord.hp -= 8
  play(s, use(1, 'potion'))
  assert.equal(lord.sp, 4)
  assert.equal(lord.hp, M.stats(lord).hp)
  assert.equal(lord.acted, true)
})

test('only the incoming side regenerates, and Meditation and an adjacent channeler do not stack', () => {
  const s = game(), [lord, foot, bow, priest, rival] = s.units
  lord.hero = {id:'regent',level:4,xp:0,talents:{insight:1}}
  for (const u of [lord,foot,bow,priest,rival]) u.sp = 0
  assert.equal(M.skillRegen(s, lord, 2), 2)
  assert.equal(M.skillRegen(s, foot, 2), 2)
  assert.equal(M.skillRegen(s, {...foot,z:1}, 2), 1)
  play(s, {kind:'end'})
  assert.deepEqual([lord.sp,foot.sp,rival.sp], [0,0,1])
  play(s, {kind:'end'})
  assert.deepEqual([lord.sp,foot.sp,bow.sp,priest.sp,rival.sp], [2,2,1,1,1])
  play(s, {kind:'end'})
  play(s, {kind:'end'})
  assert.deepEqual([lord.sp,foot.sp,bow.sp], [3,3,2])
})

test('Wellspring restores only missing SP and cannot charge its own caster or a foe', () => {
  const s = game(), [lord,,,priest,rival] = s.units
  for (const type of ['priest','dryad','coral']) assert.ok(M.abilities({type,side:0}).includes('channel'))
  reject(s, cast(4, 'channel', 1))
  lord.sp = 7
  priest.sp = 3
  rival.sp = 0
  reject(s, cast(4, 'channel', 4))
  reject(s, cast(4, 'channel', rival.id))
  assert.deepEqual(M.skillTargets(s,4,'channel'), [1])
  assert.equal(M.skillPreview(s,4,'channel',1).sp, 1)
  const [event] = play(s, cast(4,'channel',1))
  assert.equal(event.sp, 1)
  assert.deepEqual([lord.sp,lord.acted,priest.sp,priest.acted], [8,false,0,true])
})

test('autoplay refuels a finishing spell with support or a tonic, never inventing points', () => {
  for (const support of [true, false]) {
    const s = game({potion:1}), [lord,,,priest,,foe] = s.units
    lord.sp = 0
    lord.learned = ['cinderfall']
    if (!support) priest.sp = 0
    Object.assign(foe,{x:4, y:5, hp:8})
    const action = M.skillAI(s)
    assert.deepEqual(action, support ? cast(4,'channel',1) : use(1,'potion'))
    play(s, action)
    assert.deepEqual(M.skillAI(s), cast(1,'cinderfall',6))
    play(s, M.skillAI(s))
    assert.equal(lord.sp, support ? 1 : 0)
    assert.ok(!s.units.includes(foe))
  }
})

test('field effects apply in estimates and casts, while status strength stays locked after moving', t => {
  const s = game(), [lord, foot, bow, priest,, foe] = s.units
  M.domainBuff = state => ({power:4, recovery:state.round%2 ? 0 : 1})
  M.travelBuff = (s,u) => ({power:u === bow ? -5 : 2})
  t.after(() => { delete M.domainBuff; delete M.travelBuff })
  Object.assign(foe,{x:4,y:5})
  lord.learned = ['cinderfall']
  lord.hp = 2
  assert.equal(M.skillPreview(s,1,'cinderfall',6).damage,23)
  assert.equal(M.skillPreview(s,4,'heal',1).amount, 9+M.stats(priest).heal+6)
  assert.equal(M.skillRegen(s,lord,2),3)
  play(s,cast(1,'rally',2))
  play(s,cast(3,'mark',6))
  delete M.domainBuff
  delete M.travelBuff
  assert.equal(M.skillEffects(s,foot).damage,26)
  assert.equal(M.skillEffects(s,foe).evade,-11)
  assert.ok(M.valid(save(s)))
  for (const bad of [11, -11, '5', 0, .5]) {
    const forged = save(s)
    forged.units[1].effects[0].fieldPower = bad
    assert.equal(M.valid(forged), false)
  }
})

test('both languages preview costs, shortage, next regeneration and transfer amounts', async () => {
  await import('../games/mistvale/battle-ui.js')
  await import('../games/mistvale/academy-ui.js')
  const s = game(), [lord,,,priest] = s.units
  lord.sp = 0
  const before = structuredClone(s)
  for (const lang of ['zh', 'en']) {
    let html
    const ui = {
      s, T:(zh,en) => lang === 'zh' ? zh : en, L:value => value[lang],
      icon:() => '', portrait:() => '', btn:(id,text) => text, dialog:{},
      box:(page,title,body) => { html = body },
    }
    assert.match(M.battleStrip(ui,priest,''), /3 SP/)
    M.showProfile(ui,lord)
    assert.match(html, /SP 0\/8/)
    assert.match(html, lang === 'zh' ? /还差 2 点/ : /Need 2 more SP/)
    assert.match(html, lang === 'zh' ? /恢复 2 SP/ : /restores 2 SP/)
    M.confirmSkill(ui,priest,'channel',lord)
    assert.match(html, /SP 6 → 3/)
    assert.match(html, /SP 0 → 4/)
  }
  assert.deepEqual(s,before)
})
