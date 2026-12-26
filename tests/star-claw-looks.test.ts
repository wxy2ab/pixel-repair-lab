import assert from 'node:assert/strict'
import test from 'node:test'
import type { BufferGeometry } from 'three'
import { MAX_CORE, MAX_LEVEL, RACES } from '../src/web/minigames/star-claw/content'
import dark from '../src/web/minigames/star-claw/dark.generated.json'
import human from '../src/web/minigames/star-claw/human.generated.json'
import { Kit, type Library, type Part } from '../src/web/minigames/star-claw/kit'
import meteor from '../src/web/minigames/star-claw/meteor.generated.json'
import neutral from '../src/web/minigames/star-claw/neutral.generated.json'
import { GAP } from '../src/web/minigames/star-claw/placement'
import { founded, LEVEL_SIZE, plinths, RIM } from '../src/web/minigames/star-claw/plinth'
import { coreModel } from '../src/web/minigames/star-claw/portraits'
import radiant from '../src/web/minigames/star-claw/radiant.generated.json'
import { NEUTRALS, SITES, SOLID } from '../src/web/minigames/star-claw/sites'
import swarm from '../src/web/minigames/star-claw/swarm.generated.json'
import type { RaceId } from '../src/web/minigames/star-claw/types'

const kit = new Kit([...[human, swarm, radiant, dark, meteor, neutral].map(shapes => ({ shapes, crease: 40 }) as unknown as Library), ...plinths()])
const LEVELS = [1, 2, 3, 4] as const
/** Height above the ground and distance from the middle that a model reaches, and whether every corner is a number. */
function reach(geometry: BufferGeometry) {
  const { array } = geometry.attributes.position
  let high = 0, far = 0, sound = array.length > 0
  for (let i = 0; i < array.length; i += 3) { high = Math.max(high, array[i + 1]); far = Math.max(far, Math.hypot(array[i], array[i + 2])); sound &&= Number.isFinite(array[i] + array[i + 1] + array[i + 2]) }
  return { high, far, sound }
}

test('every upgrade shows: buildings, cores and places get new parts at every single level', () => {
  const look = (model: string, levels: number) => {
    assert.ok(kit.has(model), model)
    for (let level = 1; level <= levels; level++) assert.equal(kit.stageAt(model, level), level, `${model} looks the same at level ${level} as before`)
  }
  for (const race of RACES) { look(coreModel(race.id), MAX_CORE); for (const build of race.builds) look(build.id, MAX_LEVEL) }
  for (const site of SITES) look(site.id, MAX_LEVEL)
})

test('soldiers carry new gear for every level of their camp', () => {
  for (const race of RACES) for (const { troops } of race.builds) troops?.forEach(({ unit }, second) => {
    // The second kind joins at level 3 and is seen at two levels only.
    const looks = new Set(LEVELS.filter(level => !second || level >= 3).map(level => kit.stageAt(unit, level)))
    assert.equal(looks.size, second ? 2 : 4, `${race.id} ${unit}: ${[...looks]}`)
  })
  for (const { id } of NEUTRALS) assert.ok(kit.has(id), id)
})

test('a platform grows with its building, differs from race to race and never reaches into the neighbour', () => {
  for (const race of ['human', 'swarm', 'radiant', 'dark', 'meteor', 'neutral'] as (RaceId | 'neutral')[]) {
    const model = 'plinth-' + race
    let before = { high: 0, far: 0 }
    for (const level of LEVELS) {
      const now = reach(kit.build([{ m: model, level }]))
      assert.ok(now.sound, model)
      assert.equal(kit.stageAt(model, level), level, model)
      assert.ok(now.far <= 3.13, `${model} at level ${level} reaches ${now.far.toFixed(2)}`)
      assert.ok(now.far >= before.far && now.high >= before.high && now.far + now.high > before.far + before.high + .05, `${model} hardly grows at level ${level}`)
      before = now
    }
  }
  assert.ok(RIM * 2 <= GAP + .01, 'two neighbours just touch')
  for (const race of RACES) for (const build of race.builds) for (const level of LEVELS) {
    const [own, plinth] = founded(build.id, level, race.id, build.r)
    assert.equal(own.s, LEVEL_SIZE[level - 1]); assert.equal(plinth.level, level)
    assert.ok(reach(kit.build([plinth])).far <= build.r + RIM + .03, build.id)
  }
  assert.equal(founded('core-human', 6, 'human', 4.6)[1].level, 4)
  assert.equal(founded('ore', 2, 'neutral', SOLID).length, 2)
  assert.equal(founded('turret', 2, 'neutral', 0).length, 1, 'turrets of places stand on the ground')
})

test('corners that agree are kept once and none is mistaken for another, however many a mesh has', () => {
  // A ball of 60 by 40 points, more than the first table of corners holds, and a cube with sharp edges.
  const xyz: number[] = [], faces: number[] = [], [wide, high] = [60, 40]
  for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) { const a = i / wide * Math.PI * 2, b = (j + 1) / (high + 1) * Math.PI; xyz.push(Math.cos(a) * Math.sin(b) * 2, Math.cos(b) * 2, Math.sin(a) * Math.sin(b) * 2) }
  for (let j = 1; j < high; j++) for (let i = 0; i < wide; i++) { const a = (j - 1) * wide + i, b = (j - 1) * wide + (i + 1) % wide; faces.push(a, b, a + wide, b, b + wide, a + wide) }
  const cube = { color: 0x808080, xyz: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], faces: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 6, 2, 3, 7, 6, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3] }
  const own = new Kit([{ shapes: { ball: { body: [{ color: 0x808080, xyz, faces }] }, red: { body: [{ color: 0x803020, xyz, faces }] }, cube: { body: [cube] } }, crease: 40 } as unknown as Library])
  const count = (...parts: Part[]) => own.build(parts).attributes.position.count, points = wide * high
  assert.equal(count({ m: 'ball' }), points, 'a smooth surface needs every point once')
  assert.equal(count({ m: 'cube' }), 24, 'three directions meet at every corner of a cube')
  assert.equal(count({ m: 'ball' }, { m: 'ball' }), points, 'the same thing at the same place')
  assert.equal(count({ m: 'ball' }, { m: 'red' }), points * 2, 'another colour')
  assert.equal(count({ m: 'ball' }, { m: 'ball', at: [5, 0, 0] }), points * 2, 'another place')
  const turned = own.build([{ m: 'red' }, { m: 'ball', at: [-90, 1, 60], s: 1.5, r: 90 }]), { position, color } = turned.attributes, index = turned.index!
  assert.equal(index.count, faces.length * 2)
  faces.forEach((corner, n) => {
    const at = index.getX(faces.length + n), [x, y, z] = xyz.slice(corner * 3, corner * 3 + 3)
    for (const [is, should] of [[position.getX(at), -90 + z * 1.5], [position.getY(at), 1 + y * 1.5], [position.getZ(at), 60 - x * 1.5]]) assert.ok(Math.abs(is - should) < .002, `corner ${n}: ${is} instead of ${should}`)
    assert.equal(color.getX(at), color.getY(at), 'the grey ball keeps its colour')
  })
})
