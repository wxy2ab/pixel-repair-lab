import assert from 'node:assert/strict'
import test from 'node:test'
import { InstancedMesh, Matrix4, Mesh } from 'three'
import { bossExhibit } from '../games/hero-towers/BossPreview'
import { BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { ASCEND_SECONDS, bossProfile } from '../src/web/minigames/hero-towers/bossDuels'

test('the codex can pose every boss rank, with real meshes and the correct second form', () => {
  const matrix = new Matrix4()
  for (const kind of Object.keys(BOSSES)) {
    const display = bossExhibit(kind)
    const profile = bossProfile(kind)!
    try {
      const bodies = new Set<Mesh>()
      for (const phase of [1,2] as const) {
        const spell = phase === 1 ? profile.first : profile.second
        const march = display.pose('idle',phase,.3,false)
        assert.equal(march.stride,1,kind)
        assert.equal(march.phase,phase,kind)
        const hit = display.pose('attack',phase,.78,false)
        assert.equal(hit.attack,1,kind)
        const charge = display.pose('cast',phase,spell.windup-.02,false)
        assert.ok(charge.cast > .98 && charge.release === 0,kind)
        const release = display.pose('cast',phase,spell.windup+.15,false)
        assert.ok(release.release > .95,kind)
        const bounds = display.frame('cast',phase,-.38,1.02)
        assert.ok(Number.isFinite(bounds.center) && bounds.width > 0 && bounds.half > 0,kind)
        display.group.updateMatrixWorld(true)
        let meshes = 0, ornaments = 0
        display.group.traverseVisible(obj => {
          assert.ok(obj.matrixWorld.elements.every(Number.isFinite),kind)
          if (obj instanceof InstancedMesh) {
            ornaments += obj.count
            for (let i=0; i<obj.count; i++) {
              obj.getMatrixAt(i,matrix)
              assert.ok(matrix.elements.every(Number.isFinite),kind)
            }
          } else if (obj instanceof Mesh) {
            assert.ok(obj.geometry.getAttribute('position').count,kind)
            assert.equal(bodies.has(obj), phase === 2 && !profile.chapter,kind)
            if (phase === 1) bodies.add(obj)
            meshes++
          }
        })
        assert.ok(meshes > 0,kind)
        assert.equal(ornaments > 0,phase === 2 && !profile.chapter,kind)
      }
      for (const reduced of [false,true]) {
        assert.equal(display.pose('transform',2,0,reduced).phase,1,kind)
        assert.equal(display.pose('transform',1,ASCEND_SECONDS+1.5,reduced).phase,2,kind)
      }
    } finally {
      display.dispose()
    }
  }
})
