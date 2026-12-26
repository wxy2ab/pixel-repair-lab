// The land a battle is fought on, as far as it can be judged without a picture: that it ends in cliffs all around and not in the void, that the
// patterns of its ground have no seams, that nothing stands in anybody's way, and that all of it is made in small steps while the page goes on
// living. How it looks is judged on `games/interstellar-defense/dev/things.html`.
import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { InternalTexture, InternalTextureSource } from '@babylonjs/core/Materials/Textures/internalTexture'
import { Logger } from '@babylonjs/core/Misc/logger'
import { Scene } from '@babylonjs/core/scene'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import type { Theme } from '../src/web/minigames/interstellar-defense/maps'
import { rest, unhurried } from '../src/web/minigames/interstellar-defense/scene/breath'
import { carve } from '../src/web/minigames/interstellar-defense/scene/crag'
import { GATE, gatework } from '../src/web/minigames/interstellar-defense/scene/far'
import { Kit, libraryOf } from '../src/web/minigames/interstellar-defense/scene/kit'
import { broken, Ground, LANDS } from '../src/web/minigames/interstellar-defense/scene/land'
import { wardrobe } from '../src/web/minigames/interstellar-defense/scene/regalia'
import { Light } from '../src/web/minigames/interstellar-defense/scene/shade'
import { closeTile, plateTile, TILE } from '../src/web/minigames/interstellar-defense/scene/soil'
import { Solids, type Stand } from '../src/web/minigames/interstellar-defense/scene/solid'
import { EDGE, H, W } from '../src/web/minigames/star-claw/terrain'

Logger.LogLevels = Logger.NoneLogLevel
const finite = (list: ArrayLike<number>) => { for (let k = 0; k < list.length; k++) if (!Number.isFinite(list[k])) return false; return true }
/** Works off all steps at once and says how many there were. */
function through<T>(steps: Generator<unknown, T>): { made: T; many: number } { for (let many = 1; ; many++) { const next = steps.next(); if (next.done) return { made: next.value, many } } }
/** One map of every land. */
const WHERE: readonly (readonly [string, number])[] = [['causeway', 18], ['crater', 0], ['glacier', 0], ['anvil', 0], ['canopy', 0], ['shards', 0]]
const fieldOf = (map: string, layout: number) => new Battle({ map, layout, calm: true, sides: [{ race: 'human', gold: 0, eco: 0 }, { race: 'swarm', gold: 0, eco: 0 }] }, 3).field
const libraries = Promise.all((['neutral', 'human', 'swarm'] as const).map(libraryOf))

test('every land ends in cliffs all around, in every quality, and none of them is too heavy', () => {
  const themes = new Set<string>()
  for (const [map, layout] of WHERE) {
    const field = fieldOf(map, layout), brink = field.shore, islands = broken(field, 3), whole = through(carve(brink, 3, field.theme, islands)), few = through(carve(brink, 3, field.theme, islands, true)); themes.add(field.theme)
    assert.ok(whole.many > 20, `${map} is cut in ${whole.many} steps`)
    for (const { top, topIndex, wall, made, lip, firm, fading } of [whole.made, few.made]) {
      const many = wall.length / 3
      assert.ok([top, wall, made, lip].every(finite), `${map} holds something that is no number`); assert.equal(made.length, many * 4, map)
      assert.ok(topIndex.every(k => k < top.length / 3) && [firm, fading].every(list => list.length % 3 === 0 && list.every(k => k < many)), `${map} points to corners it has not got`)
      // The flat top covers what one can stand on: neither a hole nor a tongue that hangs over the void.
      let area = 0, land = 0
      for (let k = 0; k < topIndex.length; k += 3) { const [a, b, c] = [0, 1, 2].map(q => topIndex[k + q] * 3); area += Math.abs((top[b] - top[a]) * (top[c + 2] - top[a + 2]) - (top[c] - top[a]) * (top[b + 2] - top[a + 2])) / 2 }
      for (let y = .25 - EDGE; y < H + EDGE; y += .5) for (let x = .25 - EDGE; x < W + EDGE; x += .5) if (brink(x, y) < 0) land += .25
      assert.ok(Math.abs(area / land - 1) < .01, `${map}: ${area.toFixed(0)} of ${land.toFixed(0)} square metres`)
      // The cliffs hang below the edge, and at every place of it.
      const under = new Set<string>(), key = (x: number, y: number) => Math.round(x / 3) + ':' + Math.round(y / 3); for (let k = 0; k < wall.length; k += 3) if (wall[k + 1] < -3) under.add(key(wall[k], wall[k + 2]))
      const bare = Array.from({ length: lip.length / 4 }, (_, k) => [lip[k * 4], lip[k * 4 + 1]]).filter(([x, y]) => ![-1, 0, 1].some(i => [-1, 0, 1].some(j => under.has(key(x + i * 3, y + j * 3)))))
      assert.ok(lip.length > 800 && !bare.length, `${map}: nothing below ${bare.slice(0, 3).join(' and ')}`)
      // What the sky shines through is drawn after everything else, so nothing near the edge may be among it.
      assert.ok(fading.length && firm.length, map); for (let k = 0; k < fading.length; k += 3) assert.ok(Math.min(...[0, 1, 2].map(q => wall[fading[k + q] * 3 + 1])) < -6, `${map} fades at its edge`)
    }
    const [heavy, light] = [whole, few].map(({ made }) => (made.firm.length + made.fading.length) / 3), flat = whole.made.topIndex.length / 3
    assert.ok(heavy < 135_000 && flat < 50_000 && light < heavy * .65, `${map}: ${heavy} triangles of cliffs, ${light} where it has to be simple, ${flat} of ground`)
  }
  assert.equal(themes.size, 6)
})

test('small islands hang clear of the land and of each other', () => {
  for (const [map, layout] of WHERE) {
    const field = fieldOf(map, layout), all = broken(field, 3); assert.ok(all.length > 8, `${map} has ${all.length}`)
    for (const o of all) {
      assert.ok(o.high < -3 && o.r > 2, map); for (const p of all) assert.ok(p === o || Math.hypot(p.x - o.x, p.y - o.y) > o.r + p.r, `${map}: two of them touch`)
      for (let a = 0; a < 6.28; a += .4) { const x = o.x + Math.cos(a) * o.r, y = o.y + Math.sin(a) * o.r; if (x > -EDGE && y > -EDGE && x < W + EDGE && y < H + EDGE) assert.ok(field.shore(x, y) > 0, `${map}: one reaches under the land`) }
    }
  }
})

test('the patterns of the ground go on over their edges, and every land has its own', () => {
  const seen = new Set<string>()
  for (const [theme, { plates }] of Object.entries(LANDS) as [Theme, (typeof LANDS)[Theme]][]) for (const [what, tile, channels] of [['close', through(closeTile(theme)), [0, 1, 2, 3]], ['plates', through(plateTile(theme, plates)), [0, 1, 2]]] as const) {
    const { made: data, many } = tile; assert.ok(many > 3, `${theme} ${what} is made in ${many} steps`); assert.equal(data.length, TILE * TILE * 4)
    // How much changes from one row to the next, along both ways: from the last to the first nowhere more than anywhere else.
    for (const c of channels) for (const [along, across] of [[4, TILE * 4], [TILE * 4, 4]]) {
      const steps = Array.from({ length: TILE }, (_, k) => { let sum = 0; for (let q = 0; q < TILE; q++) sum += Math.abs(data[k * along + q * across + c] - data[(k + 1) % TILE * along + q * across + c]); return sum / TILE })
      assert.ok(steps[TILE - 1] <= Math.max(...steps.slice(0, -1)) * 1.05 + .5, `${theme} ${what} ${c} has a seam: ${steps[TILE - 1].toFixed(1)}`)
    }
    let low = 255, high = 0; for (let k = 2; k < data.length; k += 4) { low = Math.min(low, data[k]); high = Math.max(high, data[k]) }
    assert.ok(high - low > 60, `${theme} ${what} is flat`); seen.add(what + data.subarray(0, 4000).join())
  }
  assert.equal(seen.size, 12)
})

test('the great gate is whole, stands upright in the distance and is no burden', () => {
  const { made: { p, n, c, meta, index }, many } = through(gatework()), corners = p.length / 3, wide = p.filter((_, k) => k % 3 === 0), up = p.filter((_, k) => k % 3 === 2)
  assert.ok(many > 8 && finite(p) && finite(n) && c.length === corners * 3 && meta.length === corners * 4 && index.every(k => k < corners))
  assert.ok(index.length / 3 > 5000 && index.length / 3 < 32_000, `${index.length / 3} triangles`)
  assert.ok(Math.max(...wide) > GATE.outer && Math.max(...wide.map(Math.abs)) < GATE.outer + 30 && Math.max(...up.map(Math.abs)) < GATE.outer + 50)
  // Nothing stands in the opening that ships pass through.
  for (let k = 0; k < corners; k++) assert.ok(Math.hypot(p[k * 3], p[k * 3 + 2]) > GATE.inner - 3, 'something blocks the gate')
})

test('nothing of the scenery stands where somebody walks, and the ground is made in many small steps', async () => {
  const kit = new Kit(await libraries, wardrobe())
  for (const [map, layout] of [WHERE[0], WHERE[4]]) {
    const engine = new NullEngine(), scene = new Scene(engine), field = fieldOf(map, layout), stands: [string, Stand][] = [], solids = { begin() {}, end() {}, put(model: string, _: number, s: Stand) { stands.push([model, s]) } } as unknown as Solids, ground = new Ground(scene, new Light(2), field)
    assert.equal(scene.meshes.length, 0, 'it is made before anybody asks for it'); const { many } = through(ground.fill(kit, solids, 3)); assert.ok(many > 400, `${map} is made in ${many} steps`)
    assert.deepEqual(['ground', 'cliffs', 'feet of cliffs', 'sky'].filter(name => !scene.getMeshByName(name)), [])
    assert.ok(stands.length > 150, `${map} has ${stands.length}`)
    for (const [model, { x, z, y, size }] of stands) {
      assert.ok([x, y, z, size].every(Number.isFinite) && size > 0, model); if (y < -1) continue
      // On a rock, or beside it where nobody passes any more.
      const clear = [-1, 0, 1].every(i => [-1, 0, 1].every(j => { const a = Math.floor(x) + i, b = Math.floor(z) + j; return a < 0 || b < 0 || a >= W || b >= H || field.open[b * W + a] && !field.rock[b * W + a] }))
      assert.ok(!clear || x < 0 || z < 0 || x >= W || z >= H, `${map}: ${model} stands in the way at ${x.toFixed(1)} ${z.toFixed(1)}`)
    }
    // A blow shakes something loose near it, which falls and is gone after a while.
    const falling = () => { stands.length = 0; return stands }, [cx, cy] = field.at(.5); ground.drift(solids, 1); const still = stands.length; falling(); ground.crumble(1, cx, cy); for (let k = 1; k < 9; k++) { falling(); ground.drift(solids, 1 + k * .1) }
    assert.ok(stands.length > 0 && still >= 0); const most = stands.length; for (let k = 9; k < 90; k++) { falling(); ground.drift(solids, 1 + k * .1) } assert.ok(stands.length < most, 'the stones never land'); ground.dispose(); scene.dispose(); engine.dispose()
  }
})

test('buildings are put together before they are needed, and the simplest picture shares their corners', async () => {
  const kit = new Kit(await libraries, wardrobe()), size = (quality: 0 | 2, model: string) => {
    // Without a graphics card there are no textures with depth, and nobody looks at them here.
    const engine = new NullEngine(); engine.createRawTexture3D = () => new InternalTexture(engine, InternalTextureSource.Raw3D)
    const scene = new Scene(engine), solids = new Solids(scene, new Light(quality), kit, () => {}); solids.ready(model, 9); const [mesh] = solids.meshes, found = [mesh.getTotalVertices(), mesh.getTotalIndices() / 3]
    solids.ready(model, 9); assert.equal(solids.meshes.length, 1); scene.dispose(); engine.dispose(); return found
  }
  for (const model of ['core-human', 'core-swarm', 'barracks']) { const [whole, faces] = size(2, model), [less, same] = size(0, model); assert.equal(faces, same, model); assert.ok(less < whole * .75, `${model}: ${less} of ${whole} corners`) }
})

test('whatever takes long is made in pieces, with a breath now and then, and nobody goes on for someone who has left', async () => {
  let turns = 0, going = true; const others = (async () => { while (going) { turns++; await rest(0) } })(), busy = (ms: number) => { const until = performance.now() + ms; while (performance.now() < until); }
  const done: number[] = []; function* work(): Generator<Promise<void> | void, string> { for (let k = 0; k < 12; k++) { busy(4); done.push(k); yield } yield rest(5); return 'made' }
  assert.equal(await unhurried(work()), 'made'); assert.deepEqual(done, Array.from({ length: 12 }, (_, k) => k)); assert.ok(turns > 2, `the others had ${turns} turns`)
  // Somebody leaves in the middle: it ends with an error everybody can tell from a crash, and the rest is never made.
  done.length = 0; await assert.rejects(unhurried(work(), () => done.length > 3), { message: 'gone' }); assert.ok(done.length < 12, 'it has been finished all the same')
  await assert.rejects(unhurried(work(), () => true), { message: 'gone' }); going = false; await others
})
