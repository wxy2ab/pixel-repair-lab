import test from 'node:test'
import assert from 'node:assert/strict'

// Also exercise loading the optional creature roster after the skill system.
for (const file of ['campaign','legacy','units','abilities','creatures','heroes','studies','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions']) {
  await import('../games/mistvale/' + file + '.js')
}
const M = globalThis.MV
const roster = {
  antler: ['briarhart','mossbuck'], mist: ['mistlynx','shadefox'], reef: ['tidewyrm','shellback'],
  cinder: ['slagboar','emberlizard'], glow: ['glowmoth','lanternbee'], thunder: ['stormrook','galeowl'],
  prism: ['prismguard','shardling'], spore: ['capwarden','sporeling'], sand: ['duneserpent','sunscarab'],
}
const types = Object.values(roster).flat()
const game = () => M.newGame(0, 2026)

test('nine bilingual clans offer two distinct unit lines and separate promotion paths', () => {
  assert.deepEqual(M.neutralClans.map(c => c.id), Object.keys(roster))
  assert.equal(M.neutralClan({type:'leader'}), undefined)
  assert.equal(M.neutralClan({type:'ironwall'}), undefined)
  assert.equal(M.neutralClan({type:'constructor'}), undefined)
  for (const clan of M.neutralClans) {
    assert.deepEqual(clan.types, roster[clan.id])
    for (const field of [clan.name,clan.trait]) assert.ok(field.zh && field.en)
    for (const type of clan.types) {
      const paths = [1,2].map(branch => {
        const u = {type,branch,side:0}
        assert.equal(M.neutralClan(u), clan)
        const rank = M.stats(u)
        return [rank.attacks.map(a => [a.school,a.reach]), rank.heal, M.abilities(u), M.auraOf(u)?.stat]
      })
      assert.notDeepEqual(paths[0], paths[1], type)
    }
  }
})

function tame(type) {
  const s = game()
  const ward = {kind:'fragment',x:5,y:5,z:0,type,terms:{hp:100}}
  assert.ok(M.setWards(s,[ward]), type)
  const den = s.wild.length-1
  const {unit,previews} = M.wildInfo(s,den,2)
  assert.equal(M.neutralClan(unit), M.neutralClan({type}))
  assert.ok(previews[0]?.attacker.damage > 0, type)
  const events = M.act(s,{kind:'encounter',id:2,den})
  const {ally} = events.find(e => e.kind === 'bound')
  const u = s.units.find(v => v.id === ally)
  assert.equal(u.type,type)
  assert.equal(u.side,0)
  assert.ok(M.valid(s),type)
  return {s,u}
}

test('fragment guardians learn after recruitment and retain studies and clan through either promotion', () => {
  for (const type of types) for (const branch of [1,2]) {
    const {s,u} = tame(type)
    s.gold[0] = 1000
    for (const k of Object.keys(M.ecoStock(s))) M.ecoStock(s)[k] = 100
    const options = M.studyList(s,u).filter(k => !k.reason)
    assert.ok(options.length >= 2, type)
    const skill = options[0].id
    assert.ok(M.act(s,{kind:'learn',id:u.id,skill}))
    u.xp = M.stats(u).xp
    assert.ok(M.act(s,{kind:'promote',id:u.id,branch}))
    const save = JSON.parse(JSON.stringify(s))
    assert.ok(M.valid(save),type)
    const veteran = save.units.find(v => v.id === u.id)
    assert.equal(veteran.branch,branch)
    assert.equal(M.neutralClan(veteran),M.neutralClan({type}))
    assert.ok(M.abilities(veteran).includes(skill))
  }
})

test('innate actions spend SP and auras protect nearby allies after taming', () => {
  for (const type of types) for (const branch of [0,1,2]) {
    const {s,u} = tame(type)
    if (branch) {
      u.xp = M.stats(u).xp
      assert.ok(M.act(s,{kind:'promote',id:u.id,branch}))
    }
    u.acted = false
    const ally = s.units.find(v => v.id === 2)
    ally.hp -= 8
    const foe = s.units.find(v => v.side && v.type === 'infantry')
    Object.assign(foe,{x:6,y:5})
    const aura = M.auraOf(u)
    if (aura) assert.ok(M.skillEffects(s,ally).list.includes(aura), type)
    const innate = M.abilities(u)
    assert.ok(innate.length || aura, type)
    for (const skill of innate) {
      const state = structuredClone(s)
      const caster = state.units.find(v => v.id === u.id)
      const {enemy,kind,stat,power,name,description} = M.skills[skill]
      for (const field of [name,description]) assert.ok(field.zh && field.en)
      const target = state.units.find(v => v.id === (enemy ? foe : ally).id)
      const before = M.skillPoints(caster), hp = target.hp
      assert.ok(M.act(state,{kind:'skill',id:u.id,target:target.id,skill}), type+' '+skill)
      assert.ok(before > M.skillPoints(caster))
      if (kind === 'heal') assert.ok(target.hp > hp)
      else assert.ok(M.skillEffects(state,target).list.some(e => e.stat === stat && e.power === power))
      assert.ok(M.valid(state), type+' '+skill)
    }
  }
})

// Choose two adjacent cells on the first map and change only the condition under test.
const cells = {f:[4,5], '.':[5,5], r:[4,6], c:[3,5], v:[4,2], h:[6,6], b:[7,2], w:[7,3]}
function strike(type,side,{ground='.',foe='infantry',direction='attack',round=1,protectedFoe=false}) {
  const s = game(), [x,y] = cells[ground]
  assert.equal(M.atLayer(s,0).tiles[y][x],ground)
  const u = {id:side ? -1 : 2,type,x,y,z:0,side,branch:0}
  u.hp = M.stats(u).hp
  const other = {id:7,type:foe,side:side ? 0 : 1,branch:0}
  other.hp = M.stats(other).hp
  Object.assign(other,M.neighbors(x,y,0).find(p => M.canStand(s,p,other)))
  s.round = round
  s.units = side ? [other] : [u,other]
  if (protectedFoe) s.units.push({...other,id:8,x:other.x+1})
  const ownAttack = M.stats(u).attacks[0]
  if (direction === 'attack') return M.forecast(s,u,other,ownAttack).attacker
  const attacks = M.stats(other).attacks
  const incoming = direction === 'counter' ? attacks.find(a => a.range === ownAttack.range) : attacks[0]
  const result = M.forecast(s,other,u,incoming)
  return direction === 'counter' ? result.defender : result.attacker
}

test('battle forecasts activate each clan bonus only in its chosen situation, wild or recruited', () => {
  const defend = {direction:'defend'}, counter = {direction:'counter',foe:'archer'}
  const rules = {
    antler: [-10, [{...defend,ground:'f'}], [defend,{...defend,ground:'f',foe:'archer'}]],
    mist: [6, [{}], [{protectedFoe:true}], 'accuracy'],
    reef: [-10, ['w','b'].map(ground => ({...defend,ground,foe:'archer'})),
      [{...defend,ground:'b'},{...defend,foe:'archer'}]],
    cinder: [12, ['h','c'].map(ground => ({...counter,ground})), [counter,{ground:'h'}]],
    glow: [7, [{round:4},{...counter,round:8}], [{round:2}], 'accuracy'],
    thunder: [10, [{foe:'falcon'}], [{}]],
    prism: [-18, [{...defend,foe:'mage'}], [{...defend,foe:'archer'}]],
    spore: [14, ['f','v'].map(ground => ({...counter,ground})), [counter,{ground:'f'}], 'accuracy'],
    sand: [14, [{},{ground:'r'}], [{ground:'f'},counter]],
  }
  for (const clan of M.neutralClans) for (const type of clan.types) for (const side of [0,4]) {
    const [percent,active,inactive,stat] = rules[clan.id]
    for (const condition of [...active,...inactive]) {
      const weapon = strike(type,side,condition)
      const bonuses = weapon.tactics.filter(t => t.label === clan.name)
      assert.deepEqual(bonuses,active.includes(condition)
        ? [{label:clan.name,percent,...(stat ? {stat} : {})}] : [],type+' '+JSON.stringify(condition))
      if (stat && active.includes(condition)) assert.equal(weapon.aim,percent)
      assert.ok(M.expected(weapon) > 0)
    }
  }
})
