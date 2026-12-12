import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import * as THREE from 'three'
import { createStationModels } from '../src/web/station3d/models'
import { createWarehousePanels } from '../src/web/station3d/boardScenery'
import { sculptGeometry } from '../src/web/sculptGeometry'
import arcade from '../src/web/arcade-sculpts.generated.json'

test('checked-in meshes match the strict Sculta builds, including the classic offline player', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/sculta.mjs', import.meta.url)), 'check'])
})

test('every arcade joint has matching flat normals and colours without preview-only copies', () => {
  for (const id of Object.keys(arcade) as (keyof typeof arcade)[]) {
    for (const group of Object.keys(arcade[id])) {
      assert.notEqual(group, 'preview')
      const geometry = sculptGeometry(id, group)
      try {
        const { position, normal, color } = geometry.attributes
        assert.ok(!geometry.index && position.count > 0 && position.count % 3 === 0, id)
        assert.equal(normal.count, position.count)
        assert.equal(color.count, position.count)
        const n = new THREE.Vector3()
        for (let i = 0; i < normal.count; i += 3) {
          assert.ok(Math.abs(n.fromBufferAttribute(normal, i).lengthSq() - 1) < .001, id + '/' + group)
        }
      } finally { geometry.dispose() }
    }
  }
})

test('cargo and warehouse walls keep their footprint, repeated tiles share meshes and preserve picks', () => {
  const models = createStationModels(), panels = createWarehousePanels()
  const terrain = new THREE.Group()
  try {
    for (const finish of [undefined, 'red', 'blue', 'blocker'] as const) {
      const crate = models.cargoCrate(finish)
      const bounds = new THREE.Box3().setFromObject(crate)
      assert.ok(bounds.min.x > -.43 && bounds.max.x < .43 && bounds.min.z > -.43 && bounds.max.z < .43)
      assert.ok(bounds.max.y < .70 && bounds.min.y >= 0)
      assert.ok(crate.userData.parkedBadge)
    }
    const floors = [{ x: 1, y: 0 }, { x: 2, y: 0 }]
    panels.populate(terrain, floors, [{ x: 0, y: 0 }])
    assert.equal(terrain.children.length, 2)
    terrain.updateMatrixWorld()
    const ray = new THREE.Raycaster(new THREE.Vector3(2, 3, 0), new THREE.Vector3(0, -1, 0))
    const [hit] = ray.intersectObjects(terrain.children)
    assert.equal(hit.object.userData.cells[hit.instanceId!], floors[1])
    ray.ray.origin.x = 0
    const [wall] = ray.intersectObjects(terrain.children)
    assert.ok(wall.point.y > .4 && wall.point.y < .5)
  } finally {
    for (const mesh of terrain.children) if (mesh instanceof THREE.InstancedMesh) mesh.dispose()
    panels.dispose()
    models.dispose()
  }
})
