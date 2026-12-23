import test from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, OrthographicCamera, type BufferAttribute } from 'three'
import { SkinMotifs } from '../src/web/minigames/hero-towers/skinMotifs'
import type { MotifKind } from '../src/web/minigames/hero-towers/skinMotifArt'

const camera = new OrthographicCamera(-2,2,2,-2,.01,100)
camera.position.set(0,12,8)
camera.lookAt(0,0,0)
camera.updateMatrixWorld()
const palette = ['#cc3734','#ffb542','#fff1a4'] as const

function batch(fx:SkinMotifs) {
  const mesh = fx.group.getObjectByName('skin-motifs')
  assert.ok(mesh instanceof Mesh)
  return mesh
}
function positions(fx:SkinMotifs) {
  const mesh = batch(fx)
  const pos = mesh.geometry.getAttribute('position') as BufferAttribute
  const color = mesh.geometry.getAttribute('color') as BufferAttribute
  const n = mesh.geometry.drawRange.count
  assert.equal(n%3,0)
  assert.ok(n<=pos.count && n<=color.count)
  const result = pos.array.slice(0,n*3)
  assert.ok(result.every(Number.isFinite))
  assert.ok(color.array.slice(0,n*4).every((c:number)=>Number.isFinite(c) && c>=0 && c<=1))
  return result
}

test('all six motifs have distinct 3D outlines on casts, hits, weapon swings and launches, plus a separate legendary sword layer',()=>{
  const fx = new SkinMotifs()
  const outlines = new Set<string>()
  for (const kind of ['cast','hit','slash','shot'] as const) {
    for (let theme=0; theme<6; theme++) {
      const trigger = (legendary:boolean)=>{
        fx.clear()
        fx.play(theme,legendary,kind,0,0,0,1,0,palette)
        fx.update(kind==='cast' ? .4 : .11,camera)
        return positions(fx)
      }
      const plain = trigger(false)
      assert.ok(plain.length>0)
      if (kind==='cast') {
        assert.ok(plain.some((p:number,i:number)=>i%3===1 && p>.18))
        assert.ok(plain.every((p:number,i:number)=>i%3!==1 || p>=0))
      }
      outlines.add(plain.join(','))
      const elite = trigger(true)
      assert.ok(elite.length>plain.length)
      assert.deepEqual(elite.slice(0,plain.length),plain)
      fx.update(0,camera)
      assert.deepEqual(positions(fx),elite)
      fx.update(.05,camera)
      assert.notDeepEqual(positions(fx),elite)
      fx.update(1,camera)
      assert.equal(positions(fx).length,0)
    }
  }
  assert.equal(outlines.size,24)
  fx.dispose()
})

test('launches turn with the muzzle, slashes can reverse and reduced motion keeps the ornament at rest',()=>{
  const fx = new SkinMotifs()
  function sample(kind:MotifKind,yaw=0,reverse=false) {
    fx.clear()
    fx.play(0,true,kind,0,0,0,1,yaw,palette,reverse)
    fx.update(.06,camera)
    return positions(fx)
  }
  const z = sample('shot'), x = sample('shot', Math.PI/2)
  for(let i=0;i<z.length;i+=3) {
    assert.ok(Math.abs(z[i+2]-x[i])<.00001)
    assert.ok(Math.abs(z[i]+x[i+2])<.00001)
  }
  assert.notDeepEqual(sample('slash'), sample('slash',0,true))
  fx.reduced=true
  const frozen = sample('cast')
  fx.update(.35,camera)
  assert.deepEqual(positions(fx),frozen)
  fx.update(1,camera)
  assert.equal(positions(fx).length,0)
  fx.dispose()
})

test('a crowd shares one bounded draw call, preserves cast capacity, coalesces close hits and reuses the buffers on restart',()=>{
  const fx = new SkinMotifs()
  const mesh = batch(fx)
  const geometry = mesh.geometry
  const initial = geometry.getAttribute('position')
  for(let i=0;i<300;i++) fx.play(1,true,'hit',1,1,1,1,0,palette)
  fx.update(.02,camera)
  const group = positions(fx)
  fx.clear()
  fx.play(1,true,'hit',1,1,1,1,0,palette)
  fx.update(.02,camera)
  assert.deepEqual(positions(fx),group)
  fx.clear()
  for(let i=0;i<300;i++) fx.play(1,true,'slash',i,0,0,1,0,palette)
  fx.update(.05,camera)
  const volleys = positions(fx)
  for(let i=0;i<300;i++) fx.play(3,true,'cast',i,1,0,1.5,0,palette)
  fx.update(.05,camera)
  assert.ok(positions(fx).length>volleys.length)
  assert.equal(fx.group.children.length,1)
  assert.equal(geometry.getAttribute('position'),initial)
  fx.update(.33,camera)
  assert.ok(positions(fx).length>0)
  fx.clear()
  assert.equal(mesh.visible,false)
  assert.equal(geometry.drawRange.count,0)
  let released=0
  geometry.addEventListener('dispose',()=>released++)
  mesh.material.addEventListener('dispose',()=>released++)
  fx.dispose()
  assert.equal(released,2)
  assert.equal(fx.group.children.length,0)
})
