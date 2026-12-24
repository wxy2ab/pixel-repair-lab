import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { CHAPTERS } from '../src/web/minigames/firefly-glen/chapters'
import { act, createGlen, FEATURES } from '../src/web/minigames/firefly-glen/glen'
import { POND, river, riverGap, TREE } from '../src/web/minigames/firefly-glen/world'
import { sharedLook } from '../src/web/minigames/firefly-glen/view/look'
import type { Lamp } from '../src/web/minigames/firefly-glen/view/maps'
import { RIVER_BEND, RiverTide } from '../src/web/minigames/firefly-glen/view/riverTide'
import { SummerPond, inPond } from '../src/web/minigames/firefly-glen/view/summerPond'
import { ValleyBreezes } from '../src/web/minigames/firefly-glen/view/valleyBreezes'

test('Heart of the Tide stays in the channel, even at the falls, bridges and mouth', () => {
  const tide = new RiverTide(sharedLook(), false, 1, false)
  const { group } = tide
  for (const at of [TREE, POND, {x: 0, z: 0}]) {
    tide.play(at)
    tide.update(.5, false)
    assert.equal(group.visible, false)
  }
  for (const at of river) {
    tide.play(at, true)
    tide.update(.5, false)
    const {x, y, z} = group.position
    assert.ok(group.visible)
    assert.equal(y, 0)
    assert.ok(riverGap(x, z) < -group.scale.x * 4)
    assert.ok(Math.abs(z - 2.7) > 3 && Math.abs(z + 5.75) > 2.5)
    assert.ok(z > -19.8 && z < 20)
  }
  tide.dispose()
})

test('Koi share a clock with their wakes, freeze on pause, rebound twice and retire', () => {
  const tide = new RiverTide(sharedLook(), false, 1, false)
  const { group } = tide
  const layers = group.children as THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>[]
  const koi = layers.find(l => l.geometry.hasAttribute('part'))!
  const active = (family: number) => layers.some(l => l.visible && l.geometry.hasAttribute('stream') && l.material.uniforms.family.value === family)
  const { seconds, grain } = koi.material.uniforms
  assert.equal(koi.geometry.instanceCount, 8)
  assert.ok(layers.every(l => l.material.uniforms.seconds === seconds))
  tide.play()
  tide.update(3.5, false)
  assert.ok(koi.visible && active(0) && active(1) && !active(2))
  tide.play(river[0])
  tide.update(0, true)
  assert.equal(group.visible, false)
  assert.equal(seconds.value, 3.5)
  assert.equal(group.position.x, RIVER_BEND.x)
  tide.update(2.6, false)
  assert.ok(group.visible && koi.visible && active(2))
  tide.update(1.3, false)
  assert.ok(!koi.visible && active(3) && !active(4))
  tide.update(.7, false)
  assert.ok(active(4))
  tide.update(1.4, false)
  assert.ok(koi.visible)
  tide.update(1, false)
  assert.equal(group.visible, false)
  let released = 0
  const count = layers.length
  grain.value.addEventListener('dispose', () => released++)
  for (const l of layers) {
    l.material.addEventListener('dispose', () => released++)
    l.geometry.addEventListener('dispose', () => released++)
  }
  tide.dispose()
  assert.equal(released, count * 2 + 1)
  assert.equal(group.children.length, 0)
})

test('The pond opens in summer, keeps its blossoms, and can replay outside summer', () => {
  assert.ok(inPond(POND.x, POND.z) && !inPond(TREE.x, TREE.z))
  for (const rich of [1, .7, .34, .16]) {
    const pond = new SummerPond(sharedLook(), rich < .5, rich, rich < .5)
    const active = () => pond.group.children.filter(o => o.visible).length
    pond.update(3, false, false)
    assert.equal(active(), 0)
    pond.update(1, true, false)
    pond.update(40, true, false)
    assert.equal(active(), 2)
    const lamps: Lamp[] = []
    pond.glow(lamps, 1)
    assert.equal(lamps[0].x, POND.x)
    pond.update(0, true, true)
    pond.glow(lamps, 1)
    assert.equal(lamps.length, 1)
    pond.update(3, false, false)
    assert.equal(active(), 0)
    pond.play()
    pond.update(3, false, false)
    assert.equal(active(), 2)
    pond.update(12, false, false)
    assert.equal(active(), 0)
    pond.dispose()
  }
})

test('Real lamp, bloom and breeze events use bounded batches and leave town state alone', () => {
  const g = createGlen({ ...CHAPTERS[49].setup, chapter: 0, season: 0, day: 2, hour: 19, can: FEATURES })
  for (const kind of ['lamp','breeze','bloom'] as const) assert.ok(act(g, {type:'cast', kind, x:0, z:2, x2:8, z2:2}))
  const before = JSON.stringify(g)
  let sparks = 0
  const fx = new ValleyBreezes(sharedLook(), false, 1, false, {spark() { sparks++ }})
  const layers = fx.group.children as THREE.Mesh<THREE.InstancedBufferGeometry>[]
  for (let i = 0; i < 32; i++) {
    for (const event of g.events) fx.tell(event, g, () => 1)
    fx.lantern(4, 1, 3)
    fx.update(.01, false)
  }
  assert.equal(layers.length, 4)
  assert.equal(sparks, 32)
  for (const l of layers) {
    assert.ok(l.visible)
    assert.equal(l.geometry.instanceCount, l.geometry.getAttribute('seeds').count)
  }
  fx.update(0, true)
  assert.equal(fx.group.visible, false)
  fx.update(6, false)
  assert.equal(fx.group.visible, false)
  assert.ok(layers.every(l => !l.visible && !l.geometry.instanceCount))
  assert.equal(JSON.stringify(g), before)
  fx.dispose()
  assert.equal(layers.length, 0)
})
