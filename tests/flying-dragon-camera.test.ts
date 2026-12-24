import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Lens } from '../src/web/minigames/flying-dragon-legion/lens'
import { Sortie } from '../src/web/minigames/flying-dragon-legion/sortie'

test('camera keeps the current fight in view at a crossing, behind a ridge and outside a gate',()=>{
  const engine=new NullEngine(), scene=new Scene(engine)
  scene.useRightHandedSystem=true
  const camera=new FreeCamera('Bank',new Vector3(0,40,60),scene)
  const canvas=Object.assign(new EventTarget(),{clientWidth:1360,clientHeight:780}) as HTMLCanvasElement
  const sortie=new Sortie({n:1}), battle=sortie.battle
  const ground=(_x:number,z:number)=>z>25.4 && z<26.6 ? 9 : 0
  const ctx={scene,camera,battle,scale:2,quality:1 as const,shadow:null,cast(){},ground}
  Object.defineProperty(globalThis,'window',{configurable:true,value:new EventTarget()})
  try {
    const lens=new Lens(ctx,canvas,0,new Map(),true)
    try {
      sortie.issue(['build',0,'talons'])
      sortie.issue(['build',1,'galers'])
      lens.view('formation',0)
      lens.update(3)
      assert.ok(lens.y<15 && lens.x>27 && lens.x<35)
      lens.view('formation',60)
      lens.update(3)
      assert.ok(lens.y>30)
      lens.view('front')
      for(let i=0;i<60;i++) {sortie.advance();lens.update(1/15)}
      assert.ok(lens.y>30)
      lens.view('clash')
      for(let i=0;i<15;i++) {sortie.advance();lens.update(1/15)}
      assert.ok(lens.y>28)
      assert.ok(camera.position.asArray().every(Number.isFinite))
      lens.view('normal')
      lens.focusOn(42,23,9)
      lens.update(4)
      const slope=(camera.position.y-lens.rise)/(camera.position.z-2*lens.y)
      assert.ok(lens.rise+6*slope>9)
      const p=lens.project(lens.x,lens.y,lens.rise)
      assert.ok(Math.abs(p.x-680)<.01 && Math.abs(p.y-390)<.01)

      for(let i=0;i<15;i++)sortie.advance()
      const gate=battle.structs.find(s=>s.kind==='gate' && s.alive)!
      assert.ok(gate)
      for(let i=0;i<battle.top;i++) if(battle.alive[i]) {
        battle.x[i]=gate.x-1.3
        battle.y[i]=gate.y
        battle.fighting[i]=1
      }
      lens.view('front')
      lens.update(4)
      assert.ok(camera.position.x<gate.x*2-5)
      assert.ok(camera.position.y>lens.rise)
    } finally { lens.dispose() }
  } finally {
    Reflect.deleteProperty(globalThis,'window')
    scene.dispose()
    engine.dispose()
  }
})
