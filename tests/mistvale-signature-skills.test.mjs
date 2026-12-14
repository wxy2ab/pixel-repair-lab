import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign', 'units', 'creatures', 'abilities', 'heroes', 'studies', 'items', 'economy', 'engine'])
  await import('../games/mistvale/' + name + '.js')

const M = globalThis.MV
const templates = M.heroOffers(M.newGame(0, 2026))
const tiles = Array(11).fill('.'.repeat(11))
const chapter = M.chapters.push({
  w: 11, h: 11, tiles, layers: [0, 1].map(z => ({ w: 11, h: 11, tiles, z })),
  gold: [0, 0], limit: 10, mission: 'commander', portals: [], recruits: [], loot: [], veterans: [{ x: 0, y: 1 }],
  spawns: [{ type: 'leader', side: 0, x: 0, y: 0 }, { type: 'leader', side: 1, x: 10, y: 10 }],
}) - 1
const saved = s => JSON.parse(JSON.stringify(s))
const action = (u, skill, target) => ({ kind: 'skill', id: u.id, skill, target: target.id })
const activeIds = ['sethi', 'enno', 'nalia', 'loven', 'fiora', 'tamu', 'herro', 'reesha', 'kolan', 'corven']

function field(id, type = 'infantry') {
  const s = M.newGame(chapter, 2026)
  const skill = 'art_' + id, art = M.skills[skill]
  const spawn = (side, x, y, type = 'infantry', z = 0) => M.spawn(s, { type, side, x, y, z })
  let origin = 1
  while (M.heroVariant(id, origin).quality) origin++
  s.hired = [id]
  const hero = { id, level: 1, xp: 0, talents: {}, origin }
  const u = M.spawn(s, { x: 4, y: 4, side: 0, type: templates.find(o => o.id === id).type, hero })
  const v = spawn(Number(art.enemy), 4, 4 + art.reach, type)
  const preview = () => M.skillPreview(s, u.id, skill, v.id)
  const cast = () => {
    const before = structuredClone(s)
    const p = preview()
    assert.ok(p, id)
    assert.ok(M.skillTargets(s, u.id, skill).includes(v.id))
    assert.deepEqual(s, before)
    assert.equal(M.valid(saved(s)), true)
    const events = M.act(s, { ...action(u, skill, v), damage: 999, extra: [{ id: 1, damage: 999 }] })
    const hits = events.filter(e => e.kind === 'skill')
    assert.equal(hits.length, 1 + (p.extra?.length ?? 0))
    for (const effect of [{ id: v.id, ...p }, ...p.extra ?? []]) {
      const original = before.units.find(unit => unit.id === effect.id)
      const receiver = s.units.find(unit => unit.id === effect.id)
      const hit = hits.find(e => e.target === effect.id)
      assert.equal(hit.amount, effect.amount)
      assert.equal(hit.damage, effect.damage)
      assert.equal(receiver?.hp ?? 0, original.hp + effect.amount - (effect.damage ?? 0))
      if (effect.move) assert.equal(receiver.mp, original.mp + effect.move)
      if (effect.until) assert.equal(receiver.effects.find(e => e.skill === skill).until, effect.until)
    }
    if (p.extra?.length || p.bonus || p.move || p.selfCost) assert.ok(p.detail.zh && p.detail.en)
    assert.equal(s.units[0].hp, before.units[0].hp)
    assert.equal(u.hp, before.units.find(unit => unit.id === u.id).hp - (p.selfCost ?? 0))
    assert.equal(s.skillCasts, (before.skillCasts ?? 0) + 1)
    assert.equal(s.rng, before.rng)
    assert.ok(u.acted && !u.mp)
    assert.equal(M.act(s, action(u, skill, v)), null)
    assert.equal(M.valid(saved(s)), true)
    return p
  }
  return { s, u, v, spawn, skill, preview, cast }
}

test('signature arts are template-bound from level one and cannot be learned or copied via a bond', () => {
  assert.deepEqual(templates.filter(o => M.heroTactic(o.id).kind === 'active').map(o => o.id).sort(), [...activeIds].sort())
  for (const id of activeIds) {
    const { s, u, v, skill, spawn, preview } = field(id)
    const art = M.skills[skill], tactic = M.heroTactic(id)
    assert.deepEqual(art.name, tactic.name)
    assert.ok(art.description.zh && art.description.en)
    for (const branch of [0, 1, 2]) {
      const bonded = { ...u, branch, hero: { ...u.hero, bond: { type: 'miner', branch: 0 } } }
      assert.deepEqual(M.abilities(bonded).filter(key => M.skills[key].art), [skill])
    }
    const copy = spawn(0, 5, v.y, u.type)
    assert.ok(!M.abilities({ ...copy, learned: [skill] }).includes(skill))
    assert.equal(M.act(s, action(copy, skill, v)), null)
    assert.equal(M.act(s, { kind: 'learn', id: copy.id, skill }), null)
    assert.equal(M.act(s, action(u, skill, u)), null)
    assert.equal(M.act(s, action(u, skill, spawn(Number(!art.enemy), 4, 3))), null)
    v.hp--
    v.mp--
    assert.ok(preview())
    v.z = 1
    assert.equal(preview(), null)
    v.z = 0
    v.y++
    assert.equal(preview(), null)
    const next = M.newGame(chapter, 2027, M.veterans(s, [u.id]))
    assert.ok(M.valid(next))
    assert.ok(M.abilities(next.units.find(unit => unit.hero?.id === id)).includes(skill))
  }
})

test('Sethi dispels timed buffs without stripping debuffs or auras', () => {
  const { s, u, v, spawn, preview, cast } = field('sethi')
  const ward = spawn(1, 5, 7, 'smith')
  spawn(1, 3, 7, 'ironwall')
  assert.equal(preview().damage, 8)
  v.effects = [{ skill: 'ward', source: ward.id, until: 3 }, { skill: 'haze', source: u.id, until: 2 }]
  assert.equal(cast().damage, 14)
  assert.deepEqual(v.effects.map(e => e.skill), ['haze'])
  assert.equal(M.skillEffects(s, v).guard, 10)
})

test('Enno pays a nonlethal HP cost and can save an ally beyond prayer range', () => {
  const { s, u, v, preview, cast } = field('enno')
  v.hp = 1
  u.hp = 6
  assert.equal(preview(), null)
  u.hp = 7
  assert.equal(M.skillPreview(s, u.id, 'heal', v.id), null)
  assert.equal(cast().amount, 16 + M.stats(u).heal)
  assert.equal(u.hp, 1)
})

test('Nalia can center the mist on a healthy ally and only heals adjacent friendly wounds on this layer', () => {
  const { u, v, spawn, preview, cast } = field('nalia')
  const other = spawn(0, 5, v.y, 'infantry', 1)
  const foe = spawn(1, 5, v.y)
  other.hp = foe.hp = u.hp = 3
  assert.equal(preview(), null)
  const a = spawn(0, 3, v.y), b = spawn(0, 4, v.y + 1)
  a.hp -= 10
  b.hp -= 2
  assert.equal(preview().amount, 0)
  v.hp = 1
  assert.equal(cast().amount, 6 + M.stats(u).heal)
  assert.equal(M.stats(a).hp - a.hp, 5)
  assert.equal(b.hp, M.stats(b).hp)
  assert.deepEqual([u.hp, foe.hp, other.hp], [3, 3, 3])
})

test('Loven suppresses at most two extra eligible troops and cannot stack with Weaken', () => {
  const { s, v, spawn, cast } = field('loven')
  const weak = spawn(1, 3, 6), medium = spawn(1, 4, 7), strong = spawn(1, 5, 6)
  const protectedFoe = spawn(1, 5, 5)
  protectedFoe.effects = [{ skill: 'weaken', source: spawn(0, 6, 5, 'tempest').id, until: 2 }]
  weak.hp = 2
  medium.hp = 15
  assert.deepEqual(cast().extra.map(e => e.id), [strong.id, medium.id])
  assert.equal(weak.effects, undefined)
  assert.equal(M.skillEffects(s, protectedFoe).damage, -20)
  M.act(s, { kind: 'end' })
  for (const unit of [v, medium, strong]) assert.equal(M.skillEffects(s, unit).damage, -14)
  M.act(s, { kind: 'end' })
  M.act(s, { kind: 'end' })
  assert.equal(v.effects, undefined)
})

test('Fiora grants movement without resetting attacks, exceeding max movement or reviving a spent turn', () => {
  const { s, v, preview, cast } = field('fiora')
  assert.equal(preview(), null)
  v.mp = 0
  v.acted = true
  assert.equal(preview(), null)
  v.acted = false
  assert.equal(preview().move, 3)
  v.mp = M.stats(v).mp - 1
  assert.equal(cast().move, 1)
  assert.ok(M.moves(s, v.id).length)
})

test('Tamu follows up on a live debuff, never on an expired one', () => {
  const { s, v, spawn, preview, cast } = field('tamu')
  const source = spawn(0, 5, v.y, 'archer')
  s.round = 2
  v.effects = [{ skill: 'mark', source: source.id, until: 2 }]
  assert.equal(preview().damage, 18)
  s.round = 3
  assert.equal(preview().damage, 8)
  M.skillTurn(s)
  assert.ok(M.act(s, action(source, 'mark', v)))
  assert.equal(cast().damage, 18)
})

test('Herro repairs a wound and wards the same ally. A save locks the original power and source.', () => {
  const { s, u, v, spawn, cast } = field('herro')
  const other = spawn(0, 5, v.y, 'smith')
  v.hp -= 8
  u.hero.level = 15
  assert.equal(cast().amount, 6)
  assert.equal(M.skillPreview(s, other.id, 'ward', v.id), null)
  u.hero.level = 30
  assert.equal(M.skillEffects(s, v).guard, 17)
  assert.equal(M.valid(saved(s)), true)
  v.effects[0].source = other.id
  assert.equal(M.valid(saved(s)), false)
  v.effects[0].source = u.id
  s.units.splice(s.units.indexOf(u), 1)
  assert.equal(M.valid(saved(s)), true)
  delete s.hired
  assert.equal(M.valid(saved(s)), false)
})

test('Reesha combines a cleanse and evasion without removing an existing friendly buff', () => {
  const { s, v, spawn, cast } = field('reesha')
  const archer = spawn(1, 5, v.y, 'archer')
  v.effects = [{ skill: 'mark', source: archer.id, until: 2 }, { skill: 'rally', source: s.units[0].id, until: 3 }]
  assert.equal(cast().cleanses, 1)
  assert.equal(M.skillEffects(s, v).damage, 20)
  assert.equal(M.skillEffects(s, v).evade, 10)
})

test('Kolan can finish a commander with an arc and gets a single action for both hits', () => {
  const { s, v, spawn, cast } = field('kolan')
  const ally = spawn(0, 3, v.y)
  ally.hp = 1
  const spare = spawn(1, 5, v.y)
  v.hp = 10
  const lord = Object.assign(s.units[1], { x: 4, y: 8, hp: 4 })
  assert.deepEqual(cast().extra, [{ id: lord.id, amount: 0, damage: 4, damageType:'magic', resistance:6, damageBonus:0,
    accuracy:8,evade:15,chance:93,expected:3.72,killChance:.93 }])
  assert.equal(s.phase, 'won')
  assert.equal(spare.hp, M.stats(spare).hp)
  assert.equal(ally.hp, 1)
})

test('Corven reserves the bonus for flight and autoplay favors the airborne target at range four', () => {
  const { s, u, v, skill, spawn, preview, cast } = field('corven', 'gryphon')
  const ground = spawn(1, 5, 7)
  assert.equal(M.skillPreview(s, u.id, skill, ground.id).damage, 9)
  const p = preview()
  assert.deepEqual([p.damageType,p.bonus,p.resistance,p.damage],['physical',10,4,18])
  assert.deepEqual(M.skillAI(s), action(u, skill, v))
  assert.equal(cast().damage, 18)
})

test('autoplay values each specialist’s extra effect and refuses a dangerous health trade', () => {
  function prefer({ s, u, v, skill }) {
    const before = structuredClone(s)
    assert.deepEqual(M.skillAI(s), action(u, skill, v), skill)
    assert.deepEqual(s, before)
  }
  const mage = field('sethi')
  mage.v.effects = [{ skill: 'ward', source: mage.spawn(1, 5, 7, 'smith').id, until: 3 }]
  prefer(mage)
  const priest = field('enno')
  priest.v.hp = 1
  prefer(priest)
  priest.u.hp = 8
  assert.equal(M.skillAI(priest.s), null)
  const dryad = field('nalia')
  dryad.v.hp = dryad.spawn(0, 4, 7).hp = 1
  prefer(dryad)
  const siren = field('loven', 'archer')
  siren.spawn(1, 5, 5, 'archer')
  prefer(siren)
  const guide = field('fiora')
  guide.v.mp -= 2
  prefer(guide)
  const rune = field('tamu')
  rune.v.hp = 17
  rune.v.effects = [{ skill: 'mark', source: rune.spawn(0, 5, 6, 'archer').id, until: 2 }]
  prefer(rune)
  const smith = field('herro')
  smith.v.hp -= 6
  smith.spawn(1, 4, 6)
  prefer(smith)
  const coral = field('reesha')
  coral.v.effects = [{ skill: 'mark', source: coral.spawn(1, 4, 7, 'archer').id, until: 2 }]
  prefer(coral)
  const storm = field('kolan')
  storm.spawn(1, 4, 8).hp = 5
  prefer(storm)
})
