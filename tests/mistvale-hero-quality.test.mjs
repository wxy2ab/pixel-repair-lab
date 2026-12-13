import test from 'node:test'
import assert from 'node:assert/strict'
for (const name of ['campaign','legacy','units','creatures','abilities','heroes','studies','items',
  'scenarios','expeditions','puzzles','economy','tactics','engine','operations','wild','missions','stories','library'])
  await import('../games/mistvale/'+name+'.js')

const M = globalThis.MV
const legacy = { odan:'ironwall', feye:'thornbow', mira:'coral', sol:'tempest', lark:'rider', ves:'runist' }
const reload = s => JSON.parse(JSON.stringify(s))
const variant = ({quality, variation, perks}) => ({quality, variation, perks})
const slate = s => M.heroOffers(s).map(o => ({id:o.id, ...variant(o), rank:o.rank, traits:o.traits}))
function play(s, order) {
  const events = M.act(s, order)
  assert.ok(events, JSON.stringify(order))
  assert.ok(M.valid(reload(s)), JSON.stringify(order))
  return events
}
function hall(seed) {
  const s = M.newGame(0, seed)
  s.gold[0] = 1000
  for (const key of Object.keys(M.ecoStock(s))) M.ecoStock(s)[key] = 100
  play(s, {kind:'economy', op:'build', type:'hall'})
  return s
}
function hire(s, hero) {
  const [{id}] = play(s, {kind:'hireHero', hero})
  return s.units.find(u => u.id === id)
}

test('the five quality brackets cover every roll, including the one-in-a-hundred final tier', () => {
  const weights = [65, 25, 7, 2, 1]
  const rolls = Array.from({length:100}, (_, i) => M.heroQuality(i))
  assert.deepEqual(rolls, weights.flatMap((n, tier) => Array(n).fill(tier)))
  for (const roll of [-1, 100, 2.5, '42', null]) assert.throws(() => M.heroQuality(roll), RangeError)

  // Exercise the seeded draw too. A fixed set of origins keeps the sample reproducible.
  const ids = M.heroOffers(M.newGame(0, 6)).map(o => o.id)
  const counts = weights.map(() => 0)
  for (let origin = 0; origin < 256; origin++) for (const id of ids) {
    const {quality, variation, perks} = M.heroVariant(id, origin)
    assert.ok(Number.isInteger(quality) && quality >= 0 && quality < weights.length)
    counts[quality]++
    const changes = Object.values(variation)
    assert.ok(changes.every(Number.isInteger))
    assert.ok(changes.some(n => n > 0))
    assert.equal(changes.some(n => n < 0), quality === 0)
    assert.equal(perks.length, quality)
    assert.deepEqual(perks.map(p => p.quality).sort(), Array.from({length:quality}, (_, i) => i+1))
    assert.equal(new Set(perks.map(p => p.id)).size, quality)
    for (const p of perks) {
      assert.ok(p.id && p.name.zh && p.name.en && p.description.zh && p.description.en)
      assert.ok(Object.values(p.effect).some(n => n > 0))
    }
  }
  const sample = ids.length * 256
  for (const [tier, count] of counts.entries()) {
    const p = weights[tier] / 100
    assert.ok(Math.abs(count - sample * p) < 5 * Math.sqrt(sample * p * (1-p)), JSON.stringify(counts))
  }
})

test('variation and perk effects add to template stats, study slots, attributes and XP exactly once', () => {
  // The same templates without an origin are the unmodified legacy baselines.
  const checked = new Set()
  for (const [id,type] of Object.entries(legacy)) {
    const base = {type, side:0, hero:{id, level:1, xp:0, talents:{}}}
    const stats = M.stats(base), traits = M.affinities(base)
    for (let origin = 0; origin < 64; origin++) {
      const u = {...base, hero:{...base.hero, origin}}
      const {variation, perks} = M.heroInfo(u)
      const bonus = {...variation}
      for (const {effect} of perks) for (const [key,n] of Object.entries(effect)) {
        bonus[key] = (bonus[key] ?? 0) + n
        checked.add(key)
      }
      const rank = M.stats(u), actual = M.affinities(u)
      for (const key of Object.keys(traits)) assert.equal(actual[key], traits[key] + (bonus[key] ?? 0))
      for (const key of ['hp','mp','heal','evade']) assert.equal(rank[key], stats[key] + (bonus[key] ?? 0))
      for (const [i,attack] of rank.attacks.entries()) {
        assert.equal(attack.damage, stats.attacks[i].damage + (bonus.damage ?? 0))
        assert.equal(attack.strikes, stats.attacks[i].strikes + (i ? 0 : bonus.strikes ?? 0))
      }
      assert.equal(M.studySlots(u), 4 + (bonus.slots ?? 0))
      assert.equal(M.heroPower(u), bonus.power ?? 0)
      M.gainHeroXP(u, 100)
      assert.equal(u.hero.xp, 100 + (bonus.xp ?? 0))
    }
  }
  for (const key of ['hp','mp','heal','evade','damage','strikes','slots','power','xp']) assert.ok(checked.has(key), key)
})

test('opening the hall, reloading and retrying preserve the slate without advancing combat randomness', () => {
  const initial = M.newGame(0, 407)
  const before = structuredClone(initial)
  const preview = structuredClone(slate(initial))
  assert.deepEqual(slate(initial), preview)
  assert.deepEqual(initial, before)
  assert.deepEqual(slate(reload(initial)), preview)
  for (const difficulty of [0,1,2]) assert.deepEqual(slate(M.retryClassic(initial, difficulty)), preview)
  const s = hall(407)
  s.rng = 0xffffffff
  assert.deepEqual(slate(s), preview)
  const [a,b] = preview
  const first = hire(s, a.id)
  const second = hire(s, b.id)
  assert.equal(first.hero.origin, second.hero.origin)
  assert.deepEqual(variant(M.heroInfo(first)), variant(a))
  assert.deepEqual(variant(M.heroInfo(second)), variant(b))
  assert.equal(s.rng, 0xffffffff)
  assert.notDeepEqual(slate(M.newGame(0, 408)).map(variant), preview.map(variant))
  for (let i = 1; i < M.chapters.length; i++) {
    const candidates = slate(M.newGame(i, 407))
    assert.deepEqual(candidates.map(o => o.id).sort(), preview.map(o => o.id).sort())
    assert.notDeepEqual(candidates.map(variant), preview.map(variant))
  }
  const tour = {seed:407, mode:'war', length:2}
  const firstMap = slate(M.createExpedition(tour, 0))
  assert.deepEqual(slate(M.createExpedition(tour, 0)), firstMap)
  assert.notDeepEqual(slate(M.createExpedition(tour, 1)).map(variant), firstMap.map(variant))
})

test('the preview includes campaign legacies without mixing them into the personal quality roll', () => {
  const config = M.storyConfig(M.storySamples.campaign)
  const s = M.createExpedition(config, 2, [], undefined, [0,1])
  play(s, {kind:'economy', op:'build', type:'hall'})
  const row = M.heroOffers(s).find(o => o.id === 'odan')
  const u = hire(s, row.id)
  const base = M.stats({...u, perks:undefined})
  assert.deepEqual(M.stats(u), row.rank)
  assert.equal(row.rank.hp, base.hp + 4)
  assert.equal(row.rank.mp, base.mp + 1)
  assert.deepEqual(variant(M.heroVariant(row.id, u.hero.origin)), variant(row))
})

test('all five tiers match the preview on recruitment, level up and follow their owner into a new chapter', () => {
  const seen = new Set()
  for (let seed = 0; seed < 100 && seen.size < 5; seed++) {
    const base = hall(seed)
    for (const row of M.heroOffers(base)) {
      if (seen.has(row.quality)) continue
      seen.add(row.quality)
      const s = reload(base)
      const u = hire(s, row.id)
      const {origin} = u.hero
      assert.ok(Number.isInteger(origin) && origin >= 0 && origin <= 0xffffffff)
      assert.deepEqual(u.hero, {id:row.id, level:1, xp:0, talents:{}, origin})
      assert.deepEqual(variant(M.heroVariant(row.id, origin)), variant(row))
      assert.deepEqual(variant(M.heroInfo(u)), variant(row))
      assert.deepEqual(M.stats(u), row.rank)
      assert.deepEqual(M.affinities(u), row.traits)
      play(s, {kind:'levelHero', id:u.id, method:'resources'})
      assert.equal(u.hp, row.rank.hp + 1)
      const next = reload(M.newGame(1, seed + 500, M.veterans(s, [u.id])))
      assert.ok(M.valid(next))
      const veteran = next.units.find(v => v.hero?.id === row.id)
      assert.equal(veteran.hero.origin, origin)
      assert.deepEqual(variant(M.heroInfo(veteran)), variant(row))
      assert.deepEqual(M.stats(veteran), M.stats(u))
      const returning = M.heroOffers(next).find(o => o.id === row.id)
      assert.ok(returning.hired && returning.reason)
      assert.deepEqual(variant(returning), variant(row))
      assert.deepEqual(returning.rank, M.stats(veteran))
    }
  }
  assert.deepEqual([...seen].sort(), [0,1,2,3,4])
})

test('the lord and all six original heroes can load without an origin and retain their original eligibility', () => {
  for (const [id,type] of Object.entries(legacy)) {
    const hero = {id, level:1, xp:0, talents:{}}
    const s = M.newGame(1, 711, [{type, branch:0, xp:0, hero}], {oathblade:1})
    const u = s.units.find(v => v.hero?.id === id)
    assert.ok(M.valid(reload(s)))
    for (const actor of [s.units[0],u]) {
      assert.deepEqual(variant(M.heroInfo(actor)), {quality:null, variation:{}, perks:[]})
      assert.ok(M.usable(s, actor, 'oathblade'))
    }
    if (id === 'odan') {
      assert.equal(M.stats(u).hp, M.baseRank(u).hp + 8)
      assert.equal(M.affinities(u).might, 7)
      u.learned = ['earthshaker']
    }
    play(s, {kind:'equip', id:u.id, item:'oathblade'})
    M.gainHeroXP(u, 8)
    play(s, {kind:'levelHero', id:u.id, method:'xp'})
    assert.equal(M.heroInfo(u).quality, null)
  }
})

test('a save cannot inject quality or perks, omit the origin of a new hero or roll a quality for the lord', () => {
  const s = hall(123)
  const row = M.heroOffers(s).find(o => !Object.hasOwn(legacy, o.id))
  const u = hire(s, row.id)
  for (const origin of [0, 0xffffffff]) {
    const veteran = {...u.hero, origin}
    const next = M.newGame(1, 901, [{type:u.type, branch:0, xp:0, hero:veteran}])
    assert.ok(M.valid(reload(next)))
  }
  for (const origin of [-1, 2**32, 0.5, '42', null, undefined]) {
    const broken = structuredClone(s)
    broken.units.find(v => v.id === u.id).hero.origin = origin
    assert.equal(M.valid(reload(broken)), false, String(origin))
  }
  for (const patch of [{quality:4}, {perks:[]}, {variation:{hp:99}}, {origin:0, quality:0}]) {
    const broken = structuredClone(s)
    Object.assign(broken.units.find(v => v.id === u.id).hero, patch)
    assert.equal(M.valid(broken), false, JSON.stringify(patch))
  }
  const lord = s.units[0]
  M.gainHeroXP(lord, 1)
  assert.ok(M.valid(s))
  lord.hero.origin = 0
  assert.equal(M.valid(s), false)
})
