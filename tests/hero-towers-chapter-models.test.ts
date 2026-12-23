import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { Matrix4, Vector3 } from 'three'
import { BOSSES, FINAL_BOSSES } from '../src/web/minigames/hero-towers/bosses'
import { ASCEND_SECONDS, bossProfile } from '../src/web/minigames/hero-towers/bossDuels'
import { bossBody, extentOf } from '../src/web/minigames/hero-towers/bosslook'
import { Engine } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { jointMatrix, lordAction, lordForm, lordMatrix, lordMoves } from '../src/web/minigames/hero-towers/lordRig'
import type { LordPose } from '../src/web/minigames/hero-towers/lordPose'
import { ModelLibrary, type Shapes } from '../src/web/minigames/hero-towers/models'

const shapes: Shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8'))
const library = new ModelLibrary(shapes)
const rest: LordPose = { time: .38, phase: 1, walk: 1, stride: 0, wind: 0, attack: 0, cast: 0, release: 0 }

test('20 chapter finales own 40 distinct meshes, including the trunk, independent of palette', () => {
  const ids = new Set<string>(), trunks = new Set<string>()
  for (const def of Object.values(BOSSES)) {
    const end = bossProfile(def.id)!.chapter
    assert.equal(!!def.chapterModels, end, def.id)
    if (!end) continue
    assert.equal((FINAL_BOSSES.indexOf(def.id)+1)%4, 0)
    for (const id of def.chapterModels!) {
      assert.ok(library.has(id),id)
      assert.ok(library.joints(id).length >= 3,id)
      const body = bossBody(def, extentOf(library,id))
      assert.ok(body.crest.length === 16 && body.scale > 0 && body.h > 1 && Number.isFinite(body.front),id)
      ids.add(id)
      trunks.add(JSON.stringify(shapes[id].root.map(part => part.xyz)))
    }
  }
  assert.equal(ids.size,40)
  assert.equal(trunks.size,40)
  assert.deepEqual(ids,new Set(Object.keys(lordMoves)))
})

test('each weapon has a distinct attack, wind-up and spell choreography in both forms', () => {
  const attacks = new Set<string>(), casts = new Set<string>()
  for (const [id, motion] of Object.entries(lordMoves)) {
    const bind = { ...rest, phase: (id.endsWith('b') ? 2 : 1) as 1 | 2 }
    const joints = library.joints(id)
    for (const j of joints) if (j !== 'root') assert.ok(motion(j, bind), id+'/'+j)
    const signature = (anim: Partial<LordPose>) => JSON.stringify(joints.map(j => {
      const matrix = lordMatrix(new Matrix4(),id,j,{ ...bind,...anim })
      assert.ok(matrix.elements.every(Number.isFinite), id+'/'+j)
      return matrix.elements.map(n => +n.toFixed(4))
    }))
    const idle = signature({}), swing = signature({attack:1}), spell = signature({cast:1})
    assert.notEqual(swing, idle, id)
    assert.notEqual(signature({wind:1}), swing, id)
    assert.notEqual(spell, swing, id)
    assert.notEqual(spell, idle, id)
    assert.notEqual(signature({release:1}), spell, id)
    attacks.add(swing)
    casts.add(spell)
  }
  assert.equal(attacks.size,40)
  assert.equal(casts.size,40)
})

test('Sculta pivot stays fixed and a forward-pointing blade swings down around X', () => {
  const matrix = jointMatrix(new Matrix4(), [1,2,3,Math.PI/2,0,0])
  assert.ok(new Vector3(1,3,-2).applyMatrix4(matrix).distanceTo(new Vector3(1,3,-2)) < 1e-6)
  assert.ok(new Vector3(1,3,-1).applyMatrix4(matrix).distanceTo(new Vector3(1,2,-2)) < 1e-6)
})

test('a replayed boss selects the same rig from the simulation timer and recovers straight into melee', () => {
  const game = new Engine(getLevel(28))
  const e = game.spawnEnemy('glacierColossus',0,5)
  const duel = e.duel!
  assert.deepEqual(lordForm(duel), {phase:1,fold:0})
  duel.phase = 2
  duel.ascendT = ASCEND_SECONDS
  assert.equal(lordForm(duel).phase,1)
  assert.deepEqual(lordForm(duel,true),{phase:2,fold:0})
  duel.ascendT = .58
  assert.equal(lordForm(duel).phase,2)
  assert.ok(lordForm(duel).fold > .5)
  duel.ascendT = 0
  assert.deepEqual(lordForm(duel),{phase:2,fold:0})
  duel.releasedAt = 1
  e.age = 1.12
  e.attackAnim = .12
  assert.ok(lordAction(e,2,0,0).release > .9)
  assert.equal(lordAction(e,2,0,0).attack,0)
  e.attackAnim = 0
  assert.equal(lordAction(e,2,0,0).release,0)
  assert.equal(lordAction(e,2,0,0).attack,1)
})
