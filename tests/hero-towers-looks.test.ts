import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import shapes from '../src/web/minigames/hero-towers/sculpts.generated.json'
import { Batch } from '../src/web/minigames/hero-towers/batches'
import { CASTLE_FIT } from '../src/web/minigames/hero-towers/castleRig'
import { CastleDress, castleLook, type Free } from '../src/web/minigames/hero-towers/castleSkins'
import { CastleWorks } from '../src/web/minigames/hero-towers/castleWorks'
import type { Shapes } from '../src/web/minigames/hero-towers/models'
import { REWARDS } from '../src/web/minigames/hero-towers/rewards'
import { skinShapes, TOWER_MODEL } from '../src/web/minigames/hero-towers/skins'
import { mixSize, rankOf, TALLEST, TOWER_RANKS, towerSize } from '../src/web/minigames/hero-towers/towerSize'
import type { CastleStyle, TowerKind } from '../src/web/minigames/hero-towers/types'

const sculpts = shapes as unknown as Shapes
const JOINTS = ['base', 'tier2', 'tier3', 'tier4']
/** How high the sculpted body of a tower stands at each rank, before the game draws it any larger. */
function tops(kind: TowerKind) {
  const model = sculpts[TOWER_MODEL[kind]], top: number[] = []
  let high = 0
  for (const joint of [...JOINTS, 'trim']) {
    for (const part of model[joint] ?? []) for (let i = 1; i < part.xyz.length; i += 3) high = Math.max(high, part.xyz[i])
    top.push(high)
  }
  return top
}

test('a tower is drawn larger than its model and grows with every upgrade, in width, in height and at its foot', () => {
  for (const kind of Object.keys(TOWER_MODEL) as TowerKind[]) {
    const top = tops(kind)
    let last = { wide: 1, high: 0, pad: 1 }, tall = 0
    for (let rank = 0; rank < TOWER_RANKS; rank++) {
      const size = towerSize(rank, top[rank])
      assert.ok(size.wide > last.wide && size.pad > last.pad, `${kind} ${rank}: ${JSON.stringify(size)}`)
      assert.ok(size.wide >= 1.15)
      // A slim one stops where it would hide the road behind it, but never looks squashed.
      assert.ok(size.high >= size.wide * .9 && size.high <= size.wide * 1.15, `${kind} ${rank}: ${JSON.stringify(size)}`)
      const height = top[rank] * size.high
      assert.ok(height > tall - .05, `${kind} shrinks at rank ${rank}`)
      assert.ok(height <= Math.max(TALLEST, top[rank] * size.wide * .92) + .001, `${kind} ${rank} stands ${height.toFixed(2)} m tall`)
      last = size; tall = height
    }
  }
})

test('ranks run from a fresh tower to its mastery, and growth passes smoothly from one to the next', () => {
  const t = (level: number, spec: string | null = null) => rankOf({ level, spec } as Parameters<typeof rankOf>[0])
  assert.deepEqual([t(1), t(2), t(3), t(4), t(4, 'x')], [0, 1, 2, 3, 4])
  const a = towerSize(0, 2), b = towerSize(1, 2)
  assert.deepEqual(mixSize(a, b, 0), a)
  for (const key of ['wide', 'high', 'pad'] as const) {
    assert.ok(Math.abs(mixSize(a, b, 1)[key] - b[key]) < 1e-9)
    assert.ok(Math.abs(mixSize(a, b, .5)[key] - (a[key] + b[key]) / 2) < 1e-9)
  }
})

test('a castle look repaints every keep, leaves the sculpts and the kingdom alone, and is not mixed up with another', () => {
  const before = JSON.stringify(sculpts.castle) + JSON.stringify(sculpts.flag)
  const looks = REWARDS.filter(r => r.kind === 'castle')
  const seen = new Set<string>()
  for (const look of looks) {
    const dressed = skinShapes(sculpts, [look])
    for (const model of ['castle', 'citadel', 'palace', 'greatgate', 'walltower', 'castleflag']) {
      const plain = sculpts[model === 'castleflag' ? 'flag' : model], colors = (s: Shapes[string]) => s.root.map(p => p.color)
      assert.equal(dressed[model].root.length, plain.root.length)
      const changed = colors(dressed[model]).filter((c, i) => c !== colors(plain)[i]).length
      // Only windows, doorways and burning coals keep their colour.
      assert.ok(changed >= plain.root.length * .7, `${look.id} leaves ${model} mostly plain`)
      dressed[model].root.forEach((p, i) => assert.equal(p.xyz, plain.root[i].xyz))
    }
    assert.equal(dressed.flag, sculpts.flag)
    assert.equal(dressed.archer, sculpts.archer)
    seen.add(dressed.castle.root.map(p => p.color).join())
  }
  assert.equal(seen.size, 3)
  assert.equal(JSON.stringify(sculpts.castle) + JSON.stringify(sculpts.flag), before)
})

test('what stands around a dressed castle keeps the gate, the roads and the tower pads free', () => {
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true })
  for (const style of Object.keys(CASTLE_FIT) as CastleStyle[]) for (const variant of [0, 1, 2]) {
    const keep = new THREE.Group()
    new CastleDress(keep, style, variant, stone, stone)
    assert.ok(keep.children.length > 0)
    const spot = new THREE.Vector3()
    let low = 0
    for (const mesh of keep.children) {
      const pos = (mesh as THREE.Mesh).geometry.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        spot.fromBufferAttribute(pos, i)
        assert.ok([spot.x, spot.y, spot.z].every(Number.isFinite))
        // Enemies walk up to the gate along +z; only strings of lanterns may hang above them.
        if (spot.z > CASTLE_FIT[style].front[1] && spot.y < 2.4) assert.ok(Math.abs(spot.x) > 1.2, `${style} ${variant} blocks its gate`)
        if (spot.y < 1) low++
      }
    }
    // Where every spot is taken by a road, nothing is put down at all.
    const none: Free = () => false, bare = new THREE.Group()
    new CastleDress(bare, style, variant, stone, stone, none)
    let left = 0
    for (const mesh of bare.children) {
      const pos = (mesh as THREE.Mesh).geometry.getAttribute('position')
      for (let i = 0; i < pos.count; i++) if (pos.getY(i) < .3) left++
    }
    assert.ok(low > 0 && left < low * .12, `${style} ${variant}: ${left} of ${low}`)
  }
})

test('storeys bought in battle take the colours of the look', () => {
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true })
  const paint = (works?: ReturnType<typeof castleLook>['works']) => {
    const keep = new THREE.Group()
    new CastleWorks(keep, 'keep', 4, stone, () => [], works)
    const colors = new Set<string>()
    keep.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return
      const rgb = o.geometry.getAttribute('color')
      for (let i = 0; i < rgb.count; i++) colors.add(new THREE.Color().fromBufferAttribute(rgb, i).getHexString())
    })
    return colors
  }
  const plain = paint()
  assert.ok(plain.has('2254ae') && plain.has('ffcb52'))
  for (const variant of [0, 1, 2]) {
    const { works } = castleLook(variant), dyed = paint(works)
    assert.ok(dyed.has(works.roof.slice(1)) && dyed.has(works.gold.slice(1)))
    assert.ok(!dyed.has('2254ae'))
  }
})

test('a batch takes its shapes along when a battle ends, for the next one is drawn on the same canvas', () => {
  for (const posed of [false, true]) {
    const scene = new THREE.Scene(), given = new THREE.BoxGeometry(), batch = new Batch(given, new THREE.MeshBasicMaterial(), scene, 2, posed)
    // A crowd it has no room for makes it grow, and what it grew into counts.
    for (let i = 0; i < 5; i++) batch.push(new THREE.Matrix4(), new THREE.Color())
    const freed: string[] = []
    batch.mesh.geometry.addEventListener('dispose', () => freed.push('shape'))
    batch.mesh.addEventListener('dispose', () => freed.push('places'))
    assert.equal(scene.children.length, 1)
    batch.dispose()
    assert.deepEqual([freed.sort(), scene.children.length], [['places', 'shape'], 0])
  }
})
