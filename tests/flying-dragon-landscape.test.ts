import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { BUILDS, MAX_LEVEL } from '../src/web/minigames/flying-dragon-legion/content'
import { Battle } from '../src/web/minigames/flying-dragon-legion/engine'
import { Landscape } from '../src/web/minigames/flying-dragon-legion/landscape'
import { Collapse, condition, fortYaw, rubble } from '../src/web/minigames/flying-dragon-legion/landscapeDamage'
import { fort } from '../src/web/minigames/flying-dragon-legion/landscapeFort'
import type { Batch } from '../src/web/minigames/flying-dragon-legion/landscapeMesh'
import { Relief, waterline } from '../src/web/minigames/flying-dragon-legion/landscapeRelief'
import { buildField, H, MAPS, W } from '../src/web/minigames/flying-dragon-legion/maps'
import { pathsOf } from '../src/web/minigames/flying-dragon-legion/paths'
import type { Award } from '../src/web/minigames/flying-dragon-legion/wardrobe'
import { BattlefieldFx } from '../src/web/minigames/flying-dragon-legion/vfx'

const setup = { slots: 10, points: 5, gold: 500, eco: 1 }

function valid(b: Batch) {
  const count = b.xyz.length / 3
  assert.ok(count > 0 && b.indices.length > 0)
  assert.equal(b.normals.length, count * 3)
  assert.equal(b.rgb.length, count * 4)
  assert.equal(b.uv.length, count * 2)
  assert.equal(b.indices.length % 3, 0)
  assert.ok(b.indices.every(i => i >= 0 && i < count && Number.isInteger(i)))
  for (const values of [b.xyz, b.rgb, b.normals, b.uv]) assert.ok(values.every(Number.isFinite))
}

test('open cells along rivers, lakes and lava stay dry at both landscape resolutions', () => {
  for (const map of MAPS) {
    if (!map.rivers?.length && !map.hills?.some(h => h.kind === 'lake' || h.kind === 'oasis')) continue
    for (const quality of [0, 2]) for (const mirror of [false, true]) {
      const field = buildField(map.id, mirror), relief = new Relief(field, quality)
      for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
        if (field.rock[z * W + x]) continue
        for (const [dx, dz] of [[.5, .5], [.02, .02], [.98, .02], [.02, .98], [.98, .98]]) {
          if (relief.shore(x + dx, z + dz) > 2.05) continue
          assert.ok(relief.walk(x + dx, z + dz) >= waterline, [map.id, mirror, quality, x + dx, z + dz].join(' '))
        }
      }
    }
  }
})

test('adjacent terrain sectors and the unit height sampler meet at every tessellated vertex', () => {
  const relief = new Relief(buildField('bridges'), 2)
  for (const b of relief.chunks()) {
    valid(b)
    for (let i = 0; i < b.xyz.length; i += 3) {
      const x = b.xyz[i] / 2, z = b.xyz[i + 2] / 2
      if (x >= 0 && z >= 0 && x <= W && z <= H) assert.ok(relief.bed(x, z) === b.xyz[i + 1])
    }
  }
})

test('both factions, building schools, walls, gates and towers have finite, indexed geometry', () => {
  const battle = new Battle({ map: 'bridges', sides: [setup, setup] }, 7)
  for (const s of battle.structs) valid(fort(s, 2, false).b)
  for (const def of BUILDS) {
    const building = { ...battle.sides[def.side].core, def, kind: def.kind }
    valid(fort(building, 0, false).b)
    for (const path of pathsOf(def.id)) valid(fort({ ...building, level: MAX_LEVEL, path }, 2, true).b)
  }
})

test('a commissioned circlet and banner change the keep while preserving its faction roof', () => {
  const battle = new Battle({ map: 'bridges', sides: [setup, setup] }, 7)
  const item: Award = { id: 'crest', slot: 'banner', name: { zh: '军旗', en: 'Banner' },
    hue: [12, 21], color: '#ab33ff', element: 'storm', cut: 1 }
  for (const side of battle.sides) {
    const common = fort(side.core, 2, false)
    const special = fort(side.core, 2, false, { banner: item, fort: { ...item, slot: 'fort', color: '#61ff98' } })
    assert.ok(special.b.indices.length > common.b.indices.length)
    assert.equal(special.dye, common.dye)
    assert.equal(special.jewel, 0x61ff98)
    assert.ok(special.flags.length > 0 && special.flags.every(f => f.dye === 0xab33ff && f.cut === 1))
    assert.ok(common.flags.every(f => f.dye === common.dye))
  }
})

test('each building has three repeatable damage stages and a finite fracture partition', () => {
  const battle = new Battle({ map: 'bridges', sides: [setup, setup] }, 7)
  const structures = [
    battle.sides[0].core, battle.sides[1].core, battle.structs.find(s => s.kind === 'gate')!,
    battle.structs.find(s => s.kind === 'wall')!, { ...battle.sides[0].core, kind: 'bastion' as const },
    ...BUILDS.map(def => ({ ...battle.sides[def.side].core, def, kind: def.kind, level: MAX_LEVEL })),
  ]
  for (const s of structures) {
    const intact = fort(s, 2, false)
    for (const [stage, ratio] of [[1, .72], [2, .45], [3, .22]]) {
      const damaged = { ...s, hp: s.max * ratio }
      assert.equal(condition(damaged), stage)
      const { b } = fort(damaged, 2, false)
      valid(b)
      assert.notDeepEqual(b.rgb, intact.b.rgb)
      assert.equal(b.pieces?.at(-1), b.xyz.length)
      assert.ok(b.pieces!.every((n, i, arr) => !(n % 3) && (i === 0 || n > arr[i - 1])))
      if (stage !== 3) continue
      const fall = new Collapse(b.xyz, b.pieces!, s)
      assert.deepEqual(fall.step(0), new Float32Array(b.xyz))
      const moving = fall.step(.36).slice()
      assert.ok(moving.every(Number.isFinite))
      assert.notDeepEqual(moving, new Float32Array(b.xyz))
      assert.deepEqual(fall.step(.36), moving)
    }
    assert.deepEqual(fort(s, 2, false).b, intact.b)
  }
})

test('breach rubble stays below boots across the centre of every gate and wall', () => {
  for (const map of MAPS) for (const mirror of [false, true]) {
    const field = buildField(map.id, mirror)
    for (const wall of field.walls) {
      const site = { ...wall, wall, side: 1 as const, slot: -1 }, b = rubble(site)
      const yaw = fortYaw(site)
      const half = Math.hypot(wall.bx - wall.ax, wall.by - wall.ay)
      assert.ok(Math.abs(Math.cos(yaw) * half - (wall.bx - wall.ax)) < 1e-5)
      assert.ok(Math.abs(Math.sin(yaw) * half + (wall.by - wall.ay)) < 1e-5)
      const clear = wall.kind === 'gate' ? 3.3 : Math.min(1, half * .31)
      for (let i = 0; i < b.xyz.length; i += 3) if (Math.abs(b.xyz[i]) < clear) {
        assert.ok(b.xyz[i + 1] <= .12, [map.id, wall.kind, half, b.xyz[i], b.xyz[i + 1]].join(' '))
      }
    }
  }
})

test('repairs, collapse, save and rebuild release old meshes and keep simulation state untouched', t => {
  const engine = new NullEngine()
  t.after(() => engine.dispose())
  const battle = new Battle({ map: 'bridges', sides: [setup, setup] }, 9)
  const start = (battle: Battle) => {
    const scene = new Scene(engine)
    const camera = new FreeCamera('watch', new Vector3(80, 15, 40), scene)
    const ctx = { scene, camera, battle, scale: 2, cast() {}, shadow: null, quality: 0 as const, ground: () => 0 }
    const landscape = new Landscape(ctx)
    const effects = new BattlefieldFx(ctx)
    const draw = (now: number, dt = .067) => {
      landscape.update(now, dt)
      effects.begin(now, dt)
      effects.finish()
      battle.fx.length = 0
    }
    return { scene, draw }
  }
  const { scene, draw } = start(battle)
  const gate = battle.structs.find(s => s.kind === 'gate')!
  const nearGate = () => scene.meshes.find(m => m.name === 'fort-gate' && m.position.z === gate.y * 2)!
  const resources = () => [scene.meshes.length, scene.geometries.length, scene.materials.length, scene.textures.length]
  const initial = resources(), fresh = nearGate(), old = fresh.getVerticesData('position')!
  battle.time = 1
  for (let i = 0; i < 3; i++) {
    for (const hp of [.74, .46, .18, 1]) {
      gate.hp = gate.max * hp
      gate.hurtAt = battle.time
      draw(battle.time)
      battle.time += .2
      assert.deepEqual(resources(), initial)
    }
  }
  assert.ok(fresh.isDisposed())
  assert.deepEqual(nearGate().getVerticesData('position'), old)
  assert.ok(!battle.passable(0, gate.x, gate.y))
  battle['batter'](gate, gate.max * 2)
  const destroyed = battle.checkpoint(), dropping = nearGate()
  assert.ok(battle.passable(0, gate.x, gate.y))
  draw(battle.time)
  draw(battle.time + .39, .39)
  const frozen = dropping.getVerticesData('position')!.slice()
  draw(battle.time + .39, 0)
  assert.deepEqual(dropping.getVerticesData('position'), frozen)
  draw(battle.time + 1.3)
  assert.ok(dropping.isDisposed())
  assert.equal(scene.meshes.filter(m => m.name === 'rubble').length, 1)
  assert.deepEqual(battle.checkpoint(), destroyed)
  const pools = scene.meshes.filter(m => m.name.includes('cinders') || m.name.includes('sparks'))
  assert.equal(pools.length, 2)
  assert.ok(pools.every(m => m instanceof Mesh && m.thinInstanceCount <= 480))
  battle.time += 2
  assert.equal(battle.build(0, 0, 'talons'), null)
  draw(battle.time)
  battle['batter'](battle.slots[0][0].struct!, 100000)
  draw(battle.time + .2)
  draw(battle.time + 1.5)
  assert.equal(scene.meshes.filter(m => m.name === 'rubble').length, 2)
  scene.dispose()
  assert.equal(engine.scenes.length, 0)
  const resumed = Battle.resume(battle.checkpoint())
  const second = start(resumed)
  const ruins = () => second.scene.meshes.filter(m => m.name === 'rubble').length
  assert.equal(ruins(), 2)
  assert.equal(resumed.build(0, 0, 'talons'), null)
  second.draw(resumed.time)
  assert.equal(ruins(), 1)
  assert.equal(resumed.demolish(resumed.slots[0][0].struct!), null)
  second.draw(resumed.time)
  second.draw(resumed.time + 2)
  assert.equal(ruins(), 1)
  second.scene.dispose()
  assert.equal(engine.scenes.length, 0)
})
