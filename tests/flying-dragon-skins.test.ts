import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { DragonSkins, skins, wingSocket, type DragonKind } from '../src/web/minigames/flying-dragon-legion/dragonsSkin'
import { Dragons } from '../src/web/minigames/flying-dragon-legion/dragons'
import { Sortie } from '../src/web/minigames/flying-dragon-legion/sortie'
import { STEP } from '../src/web/minigames/flying-dragon-legion/engine'
import { BattlefieldFx } from '../src/web/minigames/flying-dragon-legion/vfx'
import type { Award } from '../src/web/minigames/flying-dragon-legion/wardrobe'

test('each dragon has a bounded GPU skin, shared geometry and independent bones', t => {
  const engine=new NullEngine(), scene=new Scene(engine)
  t.after(()=>engine.dispose())
  const high=new DragonSkins(scene,true), low=new DragonSkins(scene,false)
  const textures=high.make('wyvern',false,0).mesh.material!.getActiveTextures()
  assert.equal(textures.length,3)
  for (const kind of Object.keys(skins) as DragonKind[]) {
    const {mesh,joint,skeleton}=high.make(kind,false,1)
    const sibling=high.make(kind,false,2)
    assert.equal(sibling.mesh.geometry,mesh.geometry)
    assert.equal(mesh.subMeshes.length,1)
    assert.ok(mesh.material!.getActiveTextures().every((texture,i)=>texture===textures[i]))
    const uv=mesh.getVerticesData('uv')!
    assert.equal(uv.length,mesh.getTotalVertices()*2)
    assert.ok(uv.every(t=>t>=0 && t<=1))
    const finish=mesh.getVerticesData('uv2')!
    assert.equal(finish.length,uv.length)
    assert.ok(finish.every(t=>t>=0 && t<=1))
    assert.ok(finish.some((v,i)=>i%2===0 && v>.5))
    assert.ok(finish.some((v,i)=>i%2===1 && v>.5))
    assert.notEqual(sibling.joint.jaw,joint.jaw)
    const small=low.make(kind,false,3).mesh
    assert.equal(small.subMeshes.length,1)
    assert.equal(small.material!.getActiveTextures().length,1)
    assert.equal(small.getVerticesData('uv2'),null)
    assert.ok(small.getTotalIndices()<mesh.getTotalIndices())
    assert.ok(mesh.getTotalIndices()/3<18000)
    assert.ok(skeleton.bones.length<=40)
    assert.ok(joint.head && joint.jaw && joint.iris1 && joint['iris-1'])
    if (kind==='loong' || kind==='emperor') assert.ok(joint.link22 && joint.wisp1 && joint.curl1 && joint.tuft1)
    else {
      assert.ok(joint.shoulder1 && joint.elbow1 && joint.fan1 && joint.tip1 && joint.claw1true && joint.tail9)
      assert.ok(joint.throat && joint.frill1 && joint['frill-1'])
    }
    const weights=mesh.getVerticesData('matricesWeights')!, indices=mesh.getVerticesData('matricesIndices')!
    assert.equal(weights.length,mesh.getTotalVertices()*4)
    assert.ok(weights.every(w=>w>=0 && w<=1))
    let bends=0
    for (let n=0;n<weights.length;n+=4) {
      assert.ok(Math.abs(weights[n]+weights[n+1]+weights[n+2]+weights[n+3]-1)<1e-5)
      if (weights[n+1]>.01) bends++
    }
    assert.ok(bends>50)
    assert.ok(indices.every(i=>Number.isInteger(i) && i>=0 && i<skeleton.bones.length))
    assert.ok(mesh.getVerticesData('normal')!.every(Number.isFinite))
  }
})

test('crown and promotion preserve the active jaw, bone order and sibling meshes', t => {
  const engine=new NullEngine(), scene=new Scene(engine)
  t.after(()=>engine.dispose())
  const models=new DragonSkins(scene,true)
  const crown: Award={ id:'test',slot:'dragon',name:{zh:'龙冠',en:'Crown'},color:'#84DAFF',
    hue:[190,210],element:'storm',cut:1 }
  for (const kind of ['wyvern','drake','loong'] as const) {
    const {mesh,joint,skeleton}=models.make(kind,false,1,crown)
    const sibling=models.make(kind,false,2,crown)
    const decorated=mesh.getTotalVertices()
    assert.ok(decorated>models.make(kind,false,3).mesh.getTotalVertices())
    joint.jaw.setYawPitchRoll(.1,.4,.2)
    models.promote(mesh,kind,crown)
    const upgraded=models.make(kind,true,4,crown)
    assert.equal(mesh.geometry,upgraded.mesh.geometry)
    assert.ok(mesh.getTotalVertices()>decorated)
    assert.ok(mesh.getTotalIndices()/3<18000)
    assert.equal(sibling.mesh.getTotalVertices(),decorated)
    assert.equal(mesh.skeleton,skeleton)
    assert.deepEqual(Object.keys(upgraded.joint),Object.keys(joint))
    assert.ok(Math.abs(joint.jaw.rotation.x-.4)<1e-5)
  }
})

test('launch, impact, pause and demolition are visual only at Twin Bridges', t => {
  const engine=new NullEngine(), scene=new Scene(engine)
  t.after(()=>engine.dispose())
  const camera=new FreeCamera('watch',new Vector3(48,8,51),scene)
  const game=new Sortie({n:1}), reference=new Sortie({n:1})
  const {battle}=game
  const flight=new Dragons({battle,scene,camera,cast(){},shadow:null,scale:2,quality:1,ground:()=>0})
  const charging=t.mock.method(BattlefieldFx.prototype,'charge')
  const breath=t.mock.method(BattlefieldFx.prototype,'breath')
  const wakes=t.mock.method(BattlefieldFx.prototype,'wing')
  flight.update(0,0)
  const nest=battle.structs.find(s=>s.def?.id==='wyverns')!
  const start=flight.positions.get(nest.id)!.clone()
  assert.equal(start.x,nest.x*2)
  assert.equal(start.z,nest.y*2)
  for (const g of [game,reference]) {
    assert.equal(g.issue(['build',0,'talons']),null)
    assert.equal(g.issue(['build',1,'galers']),null)
  }
  const dragon=scene.getMeshByName('wyvern-'+nest.id)!
  const throat=dragon.skeleton!.bones.find(b=>b.name==='throat')!
  const frill=dragon.skeleton!.bones.find(b=>b.name==='frill1')!
  const eyes=dragon.skeleton!.bones.filter(b=>b.name.startsWith('iris'))
  const resting=eyes.map(eye=>eye.position.clone())
  let high=start.y, firstHit=false, impactTick=-1, braced=false, charged=false
  for (let tick=0;tick<107;tick++) {
    game.advance()
    reference.advance()
    flight.update(battle.time,STEP)
    const pos=flight.positions.get(nest.id)!
    high=Math.max(high,pos.y)
    if(!firstHit && throat.scaling.x>1.27 && Math.abs(frill.rotation.y)>.39) charged=true
    if(tick===impactTick+1 && firstHit) {
      const dx=dragon.position.x-pos.x, dz=dragon.position.z-pos.z
      const backward=-dx*Math.sin(dragon.rotation.y)-dz*Math.cos(dragon.rotation.y)
      assert.ok(backward>.38 && dragon.position.y>pos.y+.33)
      braced=true
    }
    const impact=battle.fx.find(e=>e.k==='impact' && e.n===nest.id)
    if (!firstHit && impact) {
      firstHit=true
      impactTick=tick
      assert.ok(charged && high-pos.y>10 && pos.y>4)
      assert.ok(charging.mock.calls.some(c=>c.arguments[1]==='wyvern' && c.arguments[2]>.85))
      const beams=breath.mock.calls.filter(c=>c.arguments[2]==='wyvern')
      assert.ok(beams.length>=3)
      const [from,to,,force,,remaining]=beams.at(-1)!.arguments
      assert.ok(force>.9)
      assert.ok(Math.abs(remaining!)<1e-6)
      assert.ok(beams.slice(0,-1).every(c=>c.arguments[5]!>0))
      assert.equal(to.x,impact.x*2)
      assert.equal(to.z,impact.y*2)
      assert.ok(Vector3.Distance(start,pos)>15)
      const jaw=dragon.skeleton!.bones.find(b=>b.name==='jaw')!
      assert.ok(jaw.rotation.x>.65)
      const head=dragon.skeleton!.bones.find(b=>b.name==='head')!
      assert.equal(eyes.length,2)
      eyes.forEach((eye,i)=>{
        assert.ok(eye.position.z>resting[i].z+.02)
        assert.ok(Math.abs(eye.position.x)<Math.abs(resting[i].x))
      })
      const upper=head.getAbsolutePositionFromLocal(new Vector3(0,-.19,1.49),dragon)
      const lower=jaw.getAbsolutePositionFromLocal(new Vector3(0,-.07,1.209),dragon)
      const gap=Vector3.Distance(upper,lower)
      assert.ok(gap>.65)
      assert.ok(Vector3.Distance(upper,from)>.3*gap && Vector3.Distance(lower,from)>.3*gap)
      assert.ok(Math.abs(Vector3.Distance(upper,from)+Vector3.Distance(lower,from)-gap)<1e-5)
      const tips=wakes.mock.calls.filter(c=>c.arguments[1]==='wyvern').map(c=>c.arguments[0])
      assert.ok(tips.length>=6)
      assert.equal(new Set(tips).size,2)
      assert.ok(Vector3.Distance(tips[0],tips[1])>8)
      const paused=pos.clone()
      const samples=wakes.mock.callCount()
      game.clearEffects()
      flight.update(battle.time,0)
      assert.ok(paused.equalsWithEpsilon(pos))
      assert.equal(wakes.mock.callCount(),samples)
    }
    for (const m of scene.meshes) if (m instanceof Mesh) assert.ok(m.thinInstanceCount<=980)
    game.clearEffects()
    reference.clearEffects()
  }
  assert.ok(firstHit && braced)
  eyes.forEach((eye,i)=>assert.ok(eye.position.equalsWithEpsilon(resting[i])))
  assert.ok(flight.positions.get(nest.id)!.equalsWithEpsilon(start))
  assert.deepEqual(battle.checkpoint(),reference.battle.checkpoint())
  assert.equal(game.issue(['demolish',nest.id]),null)
  flight.update(battle.time,0)
  flight.update(battle.time+1.4,1.4)
  assert.equal(flight.positions.has(nest.id),false)
  assert.equal(scene.getMeshByName('wyvern-'+nest.id),null)
  assert.equal(scene.getSkeletonByName('wyvern-'+nest.id),null)
})

test('each diving dragon opens its gills before the dive, extends the lead paw and pulls up', t => {
  const engine=new NullEngine(), scene=new Scene(engine)
  t.after(()=>engine.dispose())
  const camera=new FreeCamera('watch',new Vector3(72,9,67),scene)
  const game=new Sortie({n:1}), {battle}=game
  const flight=new Dragons({battle,scene,camera,cast(){},shadow:null,scale:2,quality:2,ground:()=>0})
  flight.update(0,0)
  game.issue(['build',0,'talons'])
  game.issue(['build',1,'galers'])
  const runs=(['wyvern','drake'] as const).map(kind=>{
    const nest=battle.structs.find(s=>s.def?.id===kind+'s')!
    const body=scene.getMeshByName(kind+'-'+nest.id)!
    const bones=body.skeleton!.bones
    const bone=(name:string)=>bones.find(b=>b.name===name)!
    const lead=kind==='drake' ? 1 : -1
    const wingHeight=()=>{
      body.computeWorldMatrix(true)
      body.skeleton!.computeAbsoluteMatrices(true)
      const tip=(s:number)=>bone('tip'+s).getAbsolutePositionFromLocal(wingSocket(kind,s),body)
      return (tip(-1).y+tip(1).y)*.5-body.position.y
    }
    return {nest,lead,body,wingHeight,claw:bone('claw'+lead+'false'),front:bone('thigh'+lead+'false'),far:bone('thigh'+(-lead)+'false'),
      tail:bone('tail9'),jaw:bone('jaw'),web:bone('frill1'),loaded:false,diving:false,hit:-1}
  })
  for(let i=0;i<92;i++) {
    game.advance()
    flight.update(battle.time,STEP)
    for(const run of runs) {
      if(run.hit===-1 && run.web.scaling.y>1.3 && run.jaw.rotation.x<.58) run.loaded=true
      if(run.loaded && run.body.rotation.x>.6 && run.jaw.rotation.x>.75 && run.web.scaling.z>1.1) run.diving=true
      if(run.hit===-1 && battle.fx.some(e=>e.k==='impact' && e.n===run.nest.id)) {
        assert.ok(run.loaded && run.diving)
        assert.ok(run.front.rotation.x<run.far.rotation.x-.15)
        run.hit=i
      }
      if(run.hit>=0 && i===run.hit+1) {
        assert.ok(run.tail.rotation.z*run.lead>.05)
        assert.ok(run.wingHeight()>2 && run.claw.rotation.x<.22)
      }
      // Both species must finish the loaded downstroke below the chest,
      // independent of the phase of the free-running cruising animation.
      if(run.hit>=0 && i===run.hit+5) {
        assert.ok(run.wingHeight() < -1.4)
        assert.ok(run.claw.rotation.x>.9)
      }
      if(run.hit>=0 && i===run.hit+6) {
        assert.ok(run.tail.rotation.z*run.lead<-.03)
        assert.ok(run.body.rotation.x<-.3 && run.web.scaling.y<1 && run.jaw.rotation.x<.2)
        assert.ok(Math.abs(run.front.rotation.x-run.far.rotation.x)<.001)
      }
    }
    game.clearEffects()
  }
  assert.ok(runs.every(run=>run.hit>=0 && run.hit+6<92))
})

test('one summoned loong tracks all six impacts, including repeats at the map edge', t => {
  const engine=new NullEngine(), scene=new Scene(engine)
  t.after(()=>engine.dispose())
  const camera=new FreeCamera('watch',new Vector3(48,8,51),scene)
  const game=new Sortie({n:1}), {battle}=game
  battle.sides[0].aids=['skyfall']
  battle.sides[0].points=5
  assert.equal(battle.summon(0,'skyfall'),null)
  assert.equal(battle.strikes.length,6)
  for (const shot of battle.strikes) shot.y=Math.max(2,shot.y-20)
  assert.equal(battle.strikes[0].y,battle.strikes[1].y)
  const flight=new Dragons({battle,scene,camera,cast(){},shadow:null,scale:2,quality:0,ground:()=>0})
  flight.update(0,0)
  game.clearEffects()
  const loong=scene.getMeshByName('loong-regal--1')!
  let t0=0
  for (const shot of [...battle.strikes]) {
    battle.strikes.shift()
    flight.update(shot.lands,shot.lands-t0)
    t0=shot.lands
    assert.ok(Math.abs(loong.position.z+6.3-shot.y*2)<1e-5)
    assert.equal(scene.skeletons.filter(s=>s.name.startsWith('loong')).length,1)
  }
  flight.update(3.5,3.5-t0)
  assert.ok(loong.isDisposed())
})
