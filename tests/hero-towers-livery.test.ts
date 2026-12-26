import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as THREE from 'three'
import shapes from '../src/web/minigames/hero-towers/sculpts.generated.json'
import { Bolts } from '../src/web/minigames/hero-towers/bolts'
import { CHAPTERS } from '../src/web/minigames/hero-towers/chapters'
import { ENEMIES, ENEMY_UNLOCK, TROOP_ORDER } from '../src/web/minigames/hero-towers/enemies'
import { Engine, STEP, type GameEvent } from '../src/web/minigames/hero-towers/engine'
import { Fields } from '../src/web/minigames/hero-towers/fields'
import { gaitOf, strideOf } from '../src/web/minigames/hero-towers/gait'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { coatOf, dyeOf, grownMen, roofOf } from '../src/web/minigames/hero-towers/livery'
import { ModelLibrary, type Shapes } from '../src/web/minigames/hero-towers/models'
import { isRival } from '../src/web/minigames/hero-towers/rivals'
import { planRoads } from '../src/web/minigames/hero-towers/roads'
import { SIZE } from '../src/web/minigames/hero-towers/scenery'
import { drawnSizes } from '../src/web/minigames/hero-towers/sceneSize'
import { TOWER_MODEL } from '../src/web/minigames/hero-towers/skins'
import { Tethers } from '../src/web/minigames/hero-towers/tethers'
import { toneOf } from '../src/web/minigames/hero-towers/tones'
import { TOWER_ORDER, TOWERS } from '../src/web/minigames/hero-towers/towers'
import { isTrick } from '../src/web/minigames/hero-towers/tricks'

const sculpts = shapes as unknown as Shapes
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
const coloursOf = (model: string) => new Set(Object.values(sculpts[model]).flatMap(parts => parts.map(p => p.color)))
/** How far apart two colours look, from 0 to about 1. */
function apart(a: number, b: number) {
  const lab = (n: number) => { const c = new THREE.Color(n), l = .3 * c.r + .59 * c.g + .11 * c.b; return [Math.cbrt(l), Math.cbrt(c.r) - Math.cbrt(l), Math.cbrt(c.b) - Math.cbrt(l)] }
  const [x, y] = [lab(a), lab(b)]
  return Math.hypot(...x.map((v, i) => v - y[i]))
}
const specs = TOWER_ORDER.flatMap(kind => TOWERS[kind].specs.map(s => [kind, s.id] as const))

test('every specialisation paints its tower, and no two of one kind look alike from above', () => {
  for (const [kind, spec] of specs) {
    const paint = roofOf(kind, spec), model = coloursOf(TOWER_MODEL[kind])
    assert.ok(paint, `${kind}/${spec} looks like a plain tower`)
    for (const [from, to] of dyeOf(paint)) {
      assert.ok(model.has(from), `${kind}/${spec}: the model has no ${hex(from)}`)
      assert.ok(Number.isInteger(to) && to > 0, `${kind}/${spec}: no colour for ${hex(from)}`)
    }
  }
  for (const kind of TOWER_ORDER) {
    const paints = TOWERS[kind].specs.map(s => [...dyeOf(roofOf(kind, s.id)!).values()])
    paints.forEach((a, i) => paints.slice(i + 1).forEach((b, k) =>
      assert.ok(Math.max(...a.map((c, j) => apart(c, b[j]))) > .12, `${kind}: ${TOWERS[kind].specs[i].id} and ${TOWERS[kind].specs[i + k + 1].id}`)))
  }
  assert.equal(roofOf('archer', null), undefined, 'a tower without one keeps the colours of its model')
  assert.equal(roofOf('archer', 'nobody'), undefined)
})

test('the men of a specialised tower wear its colours, and every colour that is dyed is one they have', () => {
  for (const [kind, spec] of specs) {
    const coat = coatOf(kind, spec)
    if (!coat) { assert.ok(!['barracks', 'elves', 'cavalry', 'necro', 'outriders', 'ratnest'].includes(kind), `${kind}/${spec} sends men in plain clothes`); continue }
    assert.equal(coatOf(kind, spec), coat, 'the same name every time, so that a batch is found again')
    // Dyes only repaint: every colour they start from belongs to one of the sculpted men.
    for (const from of dyeOf(coat).keys())
      assert.ok(Object.keys(sculpts).some(model => coloursOf(model).has(from)), `${kind}/${spec}: nobody wears ${hex(from)}`)
  }
  assert.equal(coatOf('barracks', null), undefined)
  assert.equal(coatOf(undefined, 'paladin'), undefined)
})

test('a coat changes the colours of a model and nothing else, and leaves the plain one alone', () => {
  const lib = new ModelLibrary(sculpts), model = TOWER_MODEL.mage, joint = lib.joints(model).find(j => sculpts[model][j].some(p => dyeOf(roofOf('mage', 'chrono')!).has(p.color)))!
  const plain = lib.get(model, joint), painted = lib.get(model, joint, roofOf('mage', 'chrono'))
  const at = (g: THREE.BufferGeometry | null, name: string) => [...(g?.getAttribute(name).array ?? [])]
  assert.deepEqual([...at(plain.solid, 'position'), ...at(plain.glow, 'position')], [...at(painted.solid, 'position'), ...at(painted.glow, 'position')])
  assert.notDeepEqual([...at(plain.solid, 'color'), ...at(plain.glow, 'color')], [...at(painted.solid, 'color'), ...at(painted.glow, 'color')])
  assert.equal(lib.get(model, joint), plain)
  assert.equal(lib.get(model, joint, roofOf('mage', 'chrono')), painted, 'painted once')
  lib.dispose()
})

test('men grow a little with their barracks, never so much that one takes the place of two', () => {
  const sizes = [1, 2, 3, 4].map(level => grownMen(level)).concat(grownMen(4, 'paladin'))
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] > sizes[i - 1])
  assert.equal(sizes[0], 1)
  assert.ok(sizes[4] <= 1.2)
})

test('the shots of every specialisation have a colour, and the event of a shot says whose it was', () => {
  for (const [kind, spec] of specs) assert.match(toneOf(kind, spec) ?? '', /^#[0-9a-f]{6}$/i, `${kind}/${spec}`)
  assert.equal(toneOf('archer', undefined), undefined)
  for (const kind of ['archer', 'mage', 'fire', 'lightning', 'binding'] as const) {
    const e = new Engine({ ...getLevel(20), gold: 1e6 }, 1), spec = TOWERS[kind].specs[0].id, { pads } = e.level.map, road = e.level.map.paths[0]
    // On the open pad nearest to the first road.
    const far = (p: { x: number; z: number }) => Math.min(...road.map(q => Math.hypot(p.x - q.x, p.z - q.z)))
    const at = pads.map((_, i) => i).sort((a, b) => far(pads[a]) - far(pads[b])).find(i => e.build(i, kind))!, pad = pads[at]
    for (let i = 0; i < 3; i++) assert.ok(e.upgrade(at))
    assert.ok(e.chooseSpec(at, spec))
    const { pts, cum } = e.paths[0], d = cum[pts.reduce((best, p, i) => (Math.hypot(p.x - pad.x, p.z - pad.z) < Math.hypot(pts[best].x - pad.x, pts[best].z - pad.z) ? i : best), 0)]
    for (let i = 0; i < 4; i++) { const foe = e.spawnEnemy('orc', 0, d - i * .4, 0)!; foe.hp = foe.maxHp = 1e6 }
    e.phase = 'play'
    const seen: GameEvent[] = []
    for (let t = 0; t < 6; t += STEP) { e.step(); seen.push(...e.events.splice(0)) }
    const badges = seen.filter(ev => 'towerKind' in ev && ev.towerKind === kind) as { spec?: string }[]
    assert.ok(badges.length, `${kind} never fired`)
    assert.ok(badges.every(ev => ev.spec === spec), `${kind}: a shot without its specialisation`)
  }
})

test('chains and briars hold a body fast, bolts leave no more pieces behind than there is room for', () => {
  const tethers = new Tethers(), bolts = new Bolts(), camera = new THREE.PerspectiveCamera(42, 1.6, .1, 200)
  camera.position.set(0, 20, 12)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const links = () => { let n = 0; tethers.group.traverse(o => { if ((o as THREE.InstancedMesh).isInstancedMesh) n += (o as THREE.InstancedMesh).count }); return n }
  for (const kind of ['chain', 'briar'] as const) {
    tethers.cast(kind, { x: 0, y: 2, z: 0 }, { x: 5, y: .5, z: 1 }, '#cccccc', 1)
    tethers.wrap(kind, 2, 0, 2, .5, 1.4, 3, new THREE.Color('#cccccc'))
  }
  tethers.update(1 / 60)
  assert.ok(links() > 20, `${links()} links`)
  for (let i = 0; i < 400; i++) tethers.update(1 / 60)
  assert.equal(links(), 0, 'nothing is left hanging in the air')
  for (let i = 0; i < 90; i++) bolts.add([{ x: 0, y: 3, z: 0 }, { x: 4 + i % 5, y: .5, z: i % 7 }], '#8fd0ff', i % 2 ? .3 : .05)
  bolts.update(1 / 60, camera, 900)
  // The library's shader is patched by its text, so a new version of it must not lose the soft rim without a word.
  const shaders = new Set(bolts.group.children.map(o => ((o as THREE.Mesh).material as THREE.ShaderMaterial).fragmentShader))
  assert.equal(shaders.size, 2)
  assert.ok([...shaders].some(s => s.includes('float past')))
  const lit = () => bolts.group.children.filter(o => o.visible).length
  assert.ok(lit() > 8 && lit() <= 40, `${lit()} lines`)
  for (let i = 0; i < 60; i++) bolts.update(1 / 60, camera, 900)
  assert.equal(lit(), 0)
  tethers.dispose()
})

test('a lasting spell is drawn while it lasts, wherever it lies', () => {
  const fields = new Fields(), zone = (fx: string, id: number) => ({ id, x: id, z: 0, r: 2, t: .5, dur: 4, fx })
  const all = ['fire', 'poison', 'darkblast', 'frostnova', 'roots', 'sanctuary', 'eclipse'].map(zone)
  fields.draw(all)
  assert.equal(fields.mesh.geometry.instanceCount, all.length)
  fields.draw([])
  assert.equal(fields.mesh.visible, false)
  fields.dispose()
})

test('a boss sets his feet down where the ground is, whatever his size', () => {
  for (const [kind, d] of Object.entries(ENEMIES)) {
    if (!d.boss) continue
    const model = d.model ?? kind, gait = gaitOf(model, d.boss), { cycle, reach } = strideOf(gait, d.scale * 1.35, d.speed, d.boss)
    // Whole cycles a second. A giant strolls, but he never seems to wade through syrup, and nobody drums with his feet.
    const legs = ['stride', 'trot', 'crawl'].includes(gait.kind), pace = d.speed / cycle
    assert.notEqual(gait.kind, 'gallop', `${kind} is far too heavy to gallop`)
    if (legs) assert.ok(pace > .36 && pace < 3.7, `${kind} takes ${pace.toFixed(2)} strides a second`)
    assert.ok(reach >= .5 && reach <= 1, `${kind} swings ${reach} of his stride`)
  }
})

test('houses and trees are drawn larger, but never on to a road, a tower or the water', () => {
  let grown = 0, all = 0
  for (const n of [1, 9, 18, 27, 36, 45, 54, 63, 72, 80]) {
    const { map } = getLevel(n), { decor } = map, roads = planRoads(map)
    const sizes = drawnSizes(map, decor, roads, () => 1.5, () => 5)
    assert.equal(sizes.length, decor.length)
    sizes.forEach((s, i) => {
      const d = decor[i]
      all++
      assert.ok(s.wide >= 1 && s.high >= 1 && s.wide <= 1.7 && s.high <= 1.7, `level ${n} ${d.model}: ${JSON.stringify(s)}`)
      if (s.wide <= 1.001) return
      grown++
      if (['lamp', 'spiritlamp', 'signpost', 'flag', 'fence', 'ironfence', 'citywall', 'citywalltower', 'gatehouse', 'wallbreach'].includes(d.model)) return
      const r = (SIZE[d.model] ?? .6) * d.scale * s.wide
      for (const p of map.pads) assert.ok(Math.hypot(p.x - d.x, p.z - d.z) > r + .5, `level ${n}: ${d.model} on a tower pad`)
    })
  }
  assert.ok(grown > all * .3, `${grown} of ${all}`)
})

test('the light changes from map to map, and no three dark ones follow each other', () => {
  const moods = Array.from({ length: 80 }, (_, i) => getLevel(i + 1).map.scene.mood), dark = (m: string) => m === 'night' || m === 'dusk'
  for (let i = 2; i < moods.length; i++) assert.ok(!(dark(moods[i]) && dark(moods[i - 1]) && dark(moods[i - 2])), `levels ${i - 1} to ${i + 1} are ${moods.slice(i - 2, i + 1)}`)
  for (let i = 0; i < CHAPTERS.length; i++) assert.ok(new Set(moods.slice(i * 4, i * 4 + 4)).size > 1, `chapter ${i + 1} has one light: ${moods.slice(i * 4, i * 4 + 4)}`)
})

test('everybody who turns up has a face, and the sheet has a place for each of the older troops', () => {
  for (const kind of Object.keys(ENEMY_UNLOCK)) assert.ok(isRival(kind) || isTrick(kind) || TROOP_ORDER.includes(kind), `${kind} has no face for the start card`)
  assert.equal(new Set(TROOP_ORDER).size, TROOP_ORDER.length)
  for (const kind of TROOP_ORDER) assert.ok(ENEMIES[kind] && !ENEMIES[kind].boss && !isRival(kind) && !isTrick(kind), kind)
  // Twelve faces to a row, as TroopFace and tricks.css have it. Whoever adds a kind has to draw the sheet again.
  const sheet = readFileSync(new URL('../src/web/minigames/hero-towers/troops.webp', import.meta.url)), rows = Math.ceil(TROOP_ORDER.length / 12)
  assert.equal(sheet.toString('latin1', 12, 16), 'VP8X')
  assert.deepEqual([sheet.readUIntLE(24, 3) + 1, sheet.readUIntLE(27, 3) + 1], [12 * 128, rows * 128])
  const css = readFileSync(new URL('../src/web/minigames/hero-towers/tricks.css', import.meta.url), 'utf8')
  assert.ok(css.includes(`calc(var(--row) / ${rows - 1} * 100%); background-size: 1200% ${rows * 100}%`), 'the style knows the number of rows')
})
