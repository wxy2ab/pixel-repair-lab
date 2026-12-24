import assert from 'node:assert/strict'
import test from 'node:test'
import type { BufferGeometry } from 'three'
import { MAX_CORE, MAX_LEVEL, RACES } from '../src/web/minigames/star-claw/content'
import dark from '../src/web/minigames/star-claw/dark.generated.json'
import human from '../src/web/minigames/star-claw/human.generated.json'
import { Kit, type Library } from '../src/web/minigames/star-claw/kit'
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
