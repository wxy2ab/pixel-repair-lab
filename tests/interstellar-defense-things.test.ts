// What the tasks from 56 on and the rewards put on the battlefield, as far as it can be judged without a picture: that everything a task
// can ask for has a figure, that the figures are sound and not too heavy, that nothing of them hangs in the air, and that scenery comes
// and goes with the list of the task. How it looks is judged on `games/interstellar-defense/dev/things.html`.
import assert from 'node:assert/strict'
import test from 'node:test'
import { Forge } from '../src/web/minigames/interstellar-defense/art/forge'
import { MODELS } from '../src/web/minigames/interstellar-defense/art/models'
import { UNITS } from '../src/web/minigames/interstellar-defense/content'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { REWARDS } from '../src/web/minigames/interstellar-defense/honours/rewards'
import { SHAPES } from '../src/web/minigames/interstellar-defense/honours/types'
import { MISSIONS } from '../src/web/minigames/interstellar-defense/missions'
import type { Spot } from '../src/web/minigames/interstellar-defense/missions/kit'
import { Kit, libraryOf, type Shape } from '../src/web/minigames/interstellar-defense/scene/kit'
import { DRAWN, painted, wardrobe, type Look } from '../src/web/minigames/interstellar-defense/scene/regalia'
import type { Solids } from '../src/web/minigames/interstellar-defense/scene/solid'
import { FIGURES, glyphOf, MARKS } from '../src/web/minigames/interstellar-defense/scene/spots'
import { ACTIVE, burning, DONE, figureOf, FORMS, IDLE, RULES, type Figure } from '../src/web/minigames/interstellar-defense/scene/things'
import { modelOf, Works } from '../src/web/minigames/interstellar-defense/scene/works'
import { Session } from '../src/web/minigames/interstellar-defense/session'
import { planOf } from '../src/web/minigames/interstellar-defense/tasks'
import { THINGS, type ThingId } from '../src/web/minigames/interstellar-defense/things'
import type { RaceId } from '../src/web/minigames/interstellar-defense/types'

const IDS = Object.keys(THINGS) as ThingId[], ALL = IDS.flatMap(id => Array.from({ length: FORMS[id] ?? 1 }, (_, k) => ({ id, form: k + 1, figure: figureOf(id, k + 1) })))
const finite = (list: ArrayLike<number>) => { for (let k = 0; k < list.length; k++) if (!Number.isFinite(list[k])) return false; return true }
/** Whatever would break the picture or slow it down. */
function sound(name: string, { position, normal, color, skin, pivot, chunk, index, tall, wide, glows, muzzles }: Figure, most: number) {
  const many = position.length / 3
  assert.ok([position, normal, color, skin, pivot, chunk, index].every(finite), `${name} holds something that is no number`)
  assert.ok(glows.every(o => finite(o.at) && finite(o.rgb) && Number.isFinite(o.r + o.pool)) && muzzles.every(finite), `${name} has a lamp nowhere`)
  assert.ok(index.length % 3 === 0 && index.every(k => k < many), `${name} points to corners it has not got`)
  assert.ok(index.length / 3 >= 200 && index.length / 3 <= most, `${name} has ${index.length / 3} triangles`)
  assert.ok(many < 65536 && [normal, color, skin, chunk].every(list => list.length === many * 4) && pivot.length === many * 3, `${name} is incomplete`)
  assert.ok(tall > 1 && tall < 11 && wide > .4 && wide < 5.5, `${name} is ${tall} tall and ${wide} wide`)
  let low = Infinity; for (let k = 1; k < position.length; k += 3) low = Math.min(low, position[k])
  assert.ok(low > -1.6 && low < .1, `${name} begins at ${low}`)
}

test('every thing of a task has a figure, in every kind it comes in, sound and not too heavy', () => {
  assert.equal(IDS.length, 21)
  for (const { id, form, figure } of ALL) sound(id + form, figure, 7500)
  // Kinds can be told apart, and nothing else than what is known is asked for.
  for (const id of IDS) if (FORMS[id]) assert.equal(new Set(ALL.filter(o => o.id === id).map(o => o.figure.position.length + ':' + o.figure.wide.toFixed(3))).size, FORMS[id], id)
  assert.equal(figureOf('echo', 9), figureOf('echo', 3)); assert.equal(figureOf('pier', 4), figureOf('pier'))
})

test('whatever loses pieces under fire leaves none of them in the air', () => {
  // The same rule as in the shader of the buildings: pieces that are small and not on the ground come off one after the other.
  const fract = (x: number) => x - Math.floor(x), chance = (n: number) => fract(Math.sin(n * 12.9898) * 43758.5453), smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  for (const { id, form, figure: f } of ALL) {
    const pieces = new Map<string, { lo: number[]; hi: number[]; size: number; y: number; id: number }>()
    for (let k = 0; k < f.position.length / 3; k++) {
      const key = [0, 1, 2, 3].map(q => f.chunk[k * 4 + q].toFixed(3)).join(); let o = pieces.get(key); if (!o) pieces.set(key, o = { lo: [9e9, 9e9, 9e9], hi: [-9e9, -9e9, -9e9], size: f.chunk[k * 4 + 3], y: f.chunk[k * 4 + 1], id: f.skin[k * 4 + 3] })
      for (let q = 0; q < 3; q++) { o.lo[q] = Math.min(o.lo[q], f.position[k * 3 + q]); o.hi[q] = Math.max(o.hi[q], f.position[k * 3 + q]) }
    }
    const list = [...pieces.values()], touch = (a: typeof list[0], b: typeof list[0]) => [0, 1, 2].every(q => a.lo[q] - .1 < b.hi[q] && a.hi[q] + .1 > b.lo[q])
    const standing = (left: typeof list) => { const held = new Set(left.filter(o => o.lo[1] < .35)), open = [...held]; for (const o of open) for (const next of left) if (!held.has(next) && touch(o, next)) { held.add(next); open.push(next) } return held }
    // What floats by itself on purpose does so from the beginning.
    const whole = standing(list), floats = new Set(list.filter(o => !whole.has(o)))
    let bad = 0
    for (let n = 0; n < 16; n++) for (const wear of [.45, .6, .72]) {
      const seed = fract(n * .6180339), left = list.filter(o => { const at = chance(o.id * 1.7 + seed * 91) * .6; return !(o.size < 2.6 && o.y > .5 && smooth(.34 + at, .4 + at, wear) > .3) }), held = standing(left)
      bad += left.filter(o => !held.has(o) && !floats.has(o)).length
    }
    assert.ok(bad <= 1, `${id}${form} leaves ${bad} pieces in the air`)
  }
})

test('lamps burn as far as the work has got, and dark windows stay dark until the light has arrived', () => {
  const lit = (id: ThingId, state: number, share: number) => figureOf(id).glows.map(o => burning(o.rule, o.t, o.many, state, share))
  // One after the other.
  let before = -1
  for (const share of [0, .2, .4, .6, .8, 1]) { const n = lit('relay', ACTIVE, share).filter(v => v > .9).length; assert.ok(n >= before, 'the relay loses light'); before = n }
  assert.ok(before >= 5)
  // The mirror on the roof shines while it waits for a beam, but no window does.
  assert.ok(figureOf('refuge').glows.every(o => o.rule === RULES.lit || burning(o.rule, o.t, o.many, ACTIVE, 0) < .5), 'somebody has light who has not got any yet')
  assert.ok(lit('refuge', DONE, 1).filter(v => v > .9).length >= 6)
  assert.ok(lit('wick', IDLE, 0).every(v => v < .5) && lit('wick', DONE, 1).filter(v => v > .9).length > lit('wick', ACTIVE, .3).filter(v => v > .9).length)
  // Every rule stays between dark and full, at any moment.
  for (const rule of Object.values(RULES)) for (let state = 0; state <= 3; state += .25) for (const share of [0, .5, 1]) for (const now of [0, .7, 1.9, 3.3]) { const v = burning(rule, .5, 5, state, share, now); assert.ok(v >= 0 && v <= 1, `rule ${rule} burns with ${v}`) }
})

test('whatever can be earned can be worn, and is the shape it is called', () => {
  for (const slot of ['banner', 'halo', 'lamp', 'sweep', 'paint'] as const) assert.deepEqual([...DRAWN[slot]].sort(), [...SHAPES[slot]].sort(), slot)
  for (const { id, slot, look } of REWARDS) {
    if (slot !== 'lamp' && slot !== 'banner') continue
    const { has, shape } = wardrobe({ [slot]: look }), name = slot === 'lamp' ? 'worn-lamp' : 'worn-pole'
    assert.ok(has(name) && !has(slot === 'lamp' ? 'worn-pole' : 'worn-lamp') && has('thing-relay') && !has('barracks'), id)
    sound(id, shape(name, 1) as Shape as Figure, 1600)
  }
  assert.ok(!wardrobe().has('worn-lamp') && wardrobe().has('thing-gate'))
})

test('no paint of one\'s own can be taken for the colour of the others', () => {
  const parts = (hex: string) => [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16)), hue = (hex: string) => { const [r, g, b] = parts(hex); return Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) }, apart = (a: string, b: string) => { const d = Math.abs(hue(a) - hue(b)); return Math.min(d, Math.PI * 2 - d) }
  const paint = (color: string): Look => ({ shape: 'plain', color })
  // The lights of the two sides, whichever of them the player is.
  for (const [own, foe] of [['#8fd8ff', '#ff8a6a'], ['#ff8a6a', '#8fd8ff']]) {
    assert.equal(painted(own, undefined, foe), own)
    for (const { look } of REWARDS.filter(o => o.slot === 'paint')) { const got = painted(own, look, foe); assert.match(got, /^#[0-9a-f]{6}$/); assert.ok(apart(got, foe) > .3, `${look.color} on ${own} looks like ${foe}: ${got}`) }
    // Not even the colour of the others itself.
    const worst = painted(own, paint(foe), foe), far = (hex: string) => Math.hypot(...parts(hex).map((v, k) => v - parts(foe)[k])); assert.ok(far(worst) > far(own) * .7, worst)
  }
})

test('those whom a task sends on their way have bodies, and so does everybody else', () => {
  for (const id of ['shuttle', 'ferry', 'child']) {
    const model = MODELS[id]; assert.ok(UNITS.some(o => o.id === id) && model?.rig.clips.idle, id)
    const rest = model.rig.clips.idle!.at(0), sizes = ([0, 1, 2] as const).map(far => {
      const f = new Forge(far); model.build(f); const { position, normal, index } = f.finish((bone, x, y, z) => rest.spot(bone, [x, y, z]))
      assert.ok([position, normal, index].every(finite) && index.every(k => k < position.length / 3), id); return index.length / 3
    })
    assert.ok(sizes[0] > 600 && sizes[0] < 6500 && sizes[0] >= sizes[1] && sizes[1] >= sizes[2] && sizes[2] > 60, `${id} has ${sizes.join(', ')} triangles`)
  }
  for (const { id } of UNITS) assert.ok(MODELS[id], `${id} has no body`)
})

// ---- with the rules of the game, but without a picture ------------------------------------------------------
const libraries = Promise.all((['neutral', 'human', 'swarm', 'radiant', 'dark', 'meteor'] as const).map(libraryOf))
const nobody = { put() {}, ready() {} } as unknown as Solids
const worksOf = async (battle: Battle) => { const works = new Works(battle, new Kit(await libraries, wardrobe()), nobody); for (const _ of works.fill()); return works }
const quiet = (foe: RaceId = 'swarm') => new Battle({ map: 'glacier', layout: 0, calm: true, sides: [{ race: 'human', gold: 0, eco: 0 }, { race: foe, gold: 0, eco: 0 }] }, 3)
const name = { zh: '灯', en: 'Lamp' }

test('scenery stands as long as the task speaks of it, and is the same however often the list is made anew', async () => {
  const battle = quiet(), works = await worksOf(battle), [x, y] = battle.field.at(.5), list = (state: Spot['state'], share: number): Spot[] => [
    { key: 'a', x, y, r: 2.6, look: 'relay', kind: 'lamp', name, state, share }, { key: 'b', x: x + 9, y, r: 2.6, look: 'echo', glyph: 'square', kind: 'take', name, state }, { key: 'c', x, y: y + 9, r: 6, kind: 'danger', name },
  ]
  works.tasks(list('idle', 0), 0, true)
  const first = [...works.shown()]; assert.deepEqual(first.map(o => [o.thing, o.level]), [['relay', 1], ['echo', 3]]); assert.equal(first[0].stand.state, IDLE)
  for (let k = 0; k < 30; k++) { works.tasks(list('active', .6), 0, false); works.frame(.12, .12) }
  const later = [...works.shown()]; assert.ok(later.every((o, k) => o.stand === first[k].stand), 'it has been built anew')
  assert.ok(Math.abs(later[0].stand.state! - ACTIVE) < .02 && Math.abs(later[0].stand.share! - .6) < .02); assert.ok(works.heightOf(list('active', .6)[0]) > 5)
  assert.equal(works.heightOf(list('active', .6)[2]), 0)
  works.tasks([], 0, false); assert.equal([...works.shown()].length, 2); for (let k = 0; k < 20; k++) works.frame(.12, .12)
  assert.equal([...works.shown()].length, 0, 'it has not gone away')
})

test('buildings without a plan of their own stand, are hit, change hands and fall like all others', async () => {
  const battle = quiet(), [x, y] = battle.field.at(.4), tower = battle.erect(0, 'lighthouse', x, y, 2.6, 1000), strange = battle.erect(2, 'nobody knows', x, y + 12, 2.6, 500), works = await worksOf(battle)
  assert.equal(modelOf(tower, battle), 'thing-lighthouse')
  const spot = (): Spot => ({ key: 'tower', x, y, r: 2.6, kind: 'guard', name, state: 'active', share: tower.hp / tower.max, struct: tower.id })
  works.tasks([spot()], 0, true); works.frame(.1, .1); assert.ok(works.heightOf(spot()) > 8); assert.equal(works.aboutOf(tower.id)?.key, 'tower'); assert.equal(works.aboutOf(strange.id), null)
  tower.hp = 300; for (let k = 0; k < 20; k++) { works.tasks([spot()], 0, false); works.settle(); works.frame(.1, .1) }
  const seen = [...works.shown()].find(o => o.thing === 'lighthouse')!; assert.ok(seen.stand.wear > .5 && Math.abs(seen.stand.share! - .3) < .03)
  battle.hand(tower, 1); works.settle(); works.frame(.1, .1); assert.equal(seen.stand.side, 1)
  battle.clear(tower); battle.clear(strange); works.settle(); for (let k = 0; k < 40; k++) works.frame(.2, .2)
  assert.equal([...works.shown()].length, 0)
})

test('whoever is about to land announces himself in his own way, and a child gets moss in any case', async () => {
  for (const [foe, form] of [['swarm', 2], ['human', 3], ['radiant', 4], ['dark', 3]] as const) {
    const battle = quiet(foe), works = await worksOf(battle), [x, y] = battle.field.at(.5), at = (key: string, kind: Spot['kind'], more: Partial<Spot> = {}): Spot => ({ key, x, y, r: 4, look: 'landing', kind, name, state: 'active', ...more })
    works.tasks([at('a', 'danger'), at('b', 'take'), at('c', 'danger'), at('d', 'danger', { form: 1 })], 0, true)
    assert.deepEqual([...works.shown()].map(o => o.level), [form, 1, form, 1], foe)
  }
})

test('the stages of a workbench are its work and not its strength, and what is lost does not rise from the ground', async () => {
  const battle = quiet(), [x, y] = battle.field.at(.3), bench = battle.erect(0, 'bench', x, y, 2.8, 1000), works = await worksOf(battle), spot = (more: Partial<Spot>): Spot => ({ key: 'bench', x, y, r: 2.8, kind: 'guard', name, state: 'active', share: 1, struct: bench.id, ...more })
  const after = (spots: Spot[]) => { for (let k = 0; k < 30; k++) { works.tasks(spots, 0, !k); works.settle(); works.frame(.1, .1) } return [...works.shown()].at(-1)!.stand }
  assert.equal(after([spot({})]).share, 0); assert.ok(Math.abs(after([spot({ work: .5 })]).share! - .5) < .01); assert.equal(after([spot({ state: 'done' })]).share, 1)
  battle.clear(bench); works.settle()
  const what = (key: string, state: Spot['state']): Spot => ({ key, x, y, r: 2.8, look: 'bench', kind: 'guard', name, state })
  works.tasks([what('up', 'idle'), what('down', 'lost')], 0, false); works.frame(.01, .01)
  const [up, down] = [...works.shown()].filter(o => o.stand.z === y).slice(0, 2); assert.ok(up.stand.rise < 1, 'it is there at once'); assert.ok(down.stand.rise > 50, 'a ruin rises from the ground')
})

test('towers and harbour lights carry their shape on their signs, whether the task names it or not', () => {
  const at = (more: Partial<Spot>): Spot => ({ key: 'a', x: 0, y: 0, r: 2, kind: 'lamp', name, ...more })
  assert.deepEqual([at({ look: 'echo', form: 2 }), at({ look: 'marker', form: 3 }), at({ look: 'echo', form: 1, glyph: 'square' }), at({ look: 'seal', form: 2 }), at({ glyph: 'unknown' }), at({})].map(glyphOf), ['triangle', 'square', 'square', undefined, undefined, undefined])
})

test('whatever hangs on a resource place says on which one, and a building the task needs is there', () => {
  // The way between two places is lit by the one that lies nearest to it, so a buoy may lie far away from its own.
  const on: Record<number, number> = { 57: 2, 58: 3, 59: 3, 60: 2, 61: 1, 62: 1 }
  for (let n = 56; n <= 80; n++) {
    const session = new Session(planOf(n, 1), 'places-' + n), { battle } = session
    for (let k = 0; k < 30; k++) session.step()
    const spots = session.mission!.spots(), hung = spots.filter(o => o.site !== undefined)
    assert.equal(hung.length, on[n] ?? 0, `task ${n}`); assert.equal(new Set(hung.map(o => o.site)).size, hung.length, `task ${n} asks for a place once`)
    for (const o of hung) { const site = battle.contest.sites[o.site!]; assert.ok(site, `${n} ${o.key}`); if (n !== 60) assert.ok(Math.hypot(o.x - site.x, o.y - site.y) < 7, `${n} ${o.key} stands beside it`) }
    for (const o of spots) if (o.struct !== undefined) assert.ok(battle.structById(o.struct), `${n} ${o.key}`)
  }
})
test('three howitzers stand in pits that were dug for them, and marked ships carry their ring of white lamps', async () => {
  // The pit by itself has a gun, the other one has room for a gun that stands there anyway, and a wall of sandbags around it.
  const [own, bare] = [1, 2].map(form => figureOf('gunpit', form)); assert.ok(own.muzzles.length && !bare.muzzles.length)
  const wall = new Set<number>(); for (let k = 0; k < bare.position.length; k += 3) { const [x, y, z] = [0, 1, 2].map(q => bare.position[k + q]), r = Math.hypot(x, z); if (r < 2.4) assert.ok(y < .35, `something ${y.toFixed(2)} tall is where the gun turns`); else if (y > .5 && r < 3.5) wall.add(Math.round(Math.atan2(z, x) * 3)) }
  assert.ok(wall.size > 14, 'the wall has gaps')
  const seen: { model: string; x: number; z: number }[] = [], watch = { put(model: string, _: number, { x, z }: { x: number; z: number }) { seen.push({ model, x, z }) }, ready() {} } as unknown as Solids, after = async (n: number, seconds: number) => {
    const session = new Session(planOf(n, 1), 'test'), { battle } = session, works = new Works(battle, new Kit(await libraries, wardrobe()), watch), spots = () => session.mission!.spots()
    for (let k = 0; k <= seconds * 30; k++) { session.step(); if (k % 30 === 0) { works.settle(); works.tasks(spots(), 0, !k); seen.length = 0; works.frame(.1, .1) } } return { battle, spots: spots() }
  }
  const { battle, spots } = await after(68, 8), guns = spots.filter(o => o.look === 'gunpit'), base = (x: number, y: number) => seen.filter(o => o.model.startsWith('plinth') && Math.hypot(o.x - x, o.z - y) < .5).length; assert.equal(guns.length, 3)
  for (const { form, struct, x, y } of guns) { const gun = battle.structs.find(o => o.id === struct)!; assert.equal(form, 2); assert.ok(gun && Math.hypot(gun.x - x, gun.y - y) < .1, 'the gun stands beside its pit'); assert.ok(seen.some(o => o.model === 'howitzer' && Math.hypot(o.x - x, o.z - y) < .5)); assert.equal(base(x, y), 0, 'a plinth sticks out of a pit') }
  assert.ok(battle.structs.some(o => o.def && base(o.x, o.y)), 'nothing at all has a plinth')
  const ships = (await after(66, 108)).spots.filter(o => o.kind === 'target' && o.body !== undefined); assert.ok(ships.length && ships.every(o => o.lamps === 9), 'a marked ship flies without its lamps')
})

test('all that stands on the field has been put together before the battle is drawn', async () => {
  const made = new Set<string>(), asked = new Set<string>(), solids = { put: (model: string, level: number) => { asked.add(model + ':' + level) }, ready: (model: string, level: number) => { made.add(model + ':' + level) } } as unknown as Solids
  const { battle } = new Session(planOf(15, 1), 'test'), works = new Works(battle, new Kit(await libraries, wardrobe()), solids); let steps = 0; for (const _ of works.fill()) steps++
  works.frame(.03, .03); assert.ok(asked.size > 4 && steps >= asked.size); assert.deepEqual([...asked].filter(o => !made.has(o)), [])
})

test('no task speaks of anything that cannot be shown', async () => {
  for (const [n] of MISSIONS) {
    const session = new Session(planOf(n, 1), 'test'), { battle } = session, mission = session.mission!, works = await worksOf(battle), keys = new Map<string, string | undefined>()
    // Some of them show nothing before something falls from the sky.
    for (let step = 0; step < (keys.size ? 90 : 900) && !session.over; step++) {
      session.step(); works.settle(); if (step % 30) continue
      const spots = mission.spots(); works.tasks(spots, 0, !step); works.frame(.12, .12)
      assert.equal(new Set(spots.map(o => o.key)).size, spots.length, `${n}: two spots have the same key`)
      for (const o of spots) {
        assert.ok(MARKS[o.kind], `${n} ${o.key}: ${o.kind}`); assert.ok(o.look === undefined || THINGS[o.look], `${n} ${o.key}: ${o.look}`); assert.ok(o.glyph === undefined || FIGURES[o.glyph], `${n} ${o.key}: ${o.glyph}`)
        assert.ok([o.x, o.y, o.r, o.turn ?? 0, o.line ?? 0].every(Number.isFinite) && o.r > 0, `${n} ${o.key} is nowhere`); assert.ok(o.share === undefined || o.share >= -.001 && o.share <= 1.001, `${n} ${o.key}: ${o.share}`); assert.ok(o.name.zh && o.name.en, `${n} ${o.key}`)
        if (keys.has(o.key) && o.look && keys.get(o.key)) assert.equal(o.look, keys.get(o.key), `${n} ${o.key} turns into something else`); keys.set(o.key, o.look)
      }
    }
    assert.ok(keys.size, `${n} shows nothing at all`)
  }
})
