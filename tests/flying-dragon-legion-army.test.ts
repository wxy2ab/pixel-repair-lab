import assert from 'node:assert/strict'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Army } from '../src/web/minigames/flying-dragon-legion/army'
import { Battle, STEP } from '../src/web/minigames/flying-dragon-legion/engine'
import { armourSwatches, figure, silhouette } from '../src/web/minigames/flying-dragon-legion/armyFigures'
import { J, LegionRig, mounted, contactPose } from '../src/web/minigames/flying-dragon-legion/armyRig'
import { bake, clips, frames, impactFrames, alternates, packDirection, strikeFrame } from '../src/web/minigames/flying-dragon-legion/armyVat'
import { UNITS } from '../src/web/minigames/flying-dragon-legion/content'

test('every legion unit has skinned close geometry, a smaller animated mesh and a distant silhouette',()=>{
  for(const unit of UNITS) {
    const fine=figure(unit,3,true), medium=figure(unit,1,false), far=silhouette(unit)
    assert.ok(fine.indices!.length>medium.indices!.length && medium.indices!.length>far.indices!.length,unit.id)
    assert.ok(far.indices!.length<=125*3,unit.id)
    for(const data of [fine,medium,far]) {
      const n=data.positions!.length/3
      assert.equal(data.normals!.length,n*3)
      assert.equal(data.colors!.length,n*4)
      assert.equal(data.matricesIndices!.length,n*4)
      assert.equal(data.matricesWeights!.length,n*4)
      assert.ok(Array.from(data.indices!).every(i=>i>=0 && i<n))
      assert.ok(Array.from(data.normals!).every(Number.isFinite))
      assert.ok(Array.from(data.matricesIndices!).every(i=>Number.isInteger(i) && i>=0 && i<=J.arrow))
    }
    const uv=fine.uvs!
    assert.equal(uv.length,fine.positions!.length/3*2)
    assert.ok(Array.from(uv).every(v=>v>0 && v<1))
  }
})

test('an earned enamel changes metal accents without replacing the team colours or moving the rig',()=>{
  for(const unit of UNITS.filter(u=>u.id==='talon'||u.id==='warden')) {
    const normal=figure(unit,2,true), enamel=figure(unit,2,true,'#35cc89')
    assert.deepEqual(normal.positions,enamel.positions)
    assert.deepEqual(normal.matricesIndices,enamel.matricesIndices)
    const colors=normal.colors!, dyed=enamel.colors!
    let changes=0, unchanged=0
    for(let i=0;i<colors.length;i+=4) {
      if(colors[i]!==dyed[i]) changes++
      else if(Math.abs(colors[i]-colors[i+2])>.6) unchanged++
    }
    assert.ok(changes>0 && unchanged>0,unit.id)
  }
})

test('close armour atlas keeps the undyed patch neutral and all four finishes separate',()=>{
  const {pixels,width,height}=armourSwatches()
  assert.equal(pixels.length,width*height*4)
  assert.equal(width,height*4)
  for(let j=0;j<height;j++) {
    assert.equal(pixels[(j*width+8)*4],255)
    assert.equal(pixels[(j*width+height*3+27)*4],255)
  }
  for(let i=0;i<3;i++) {
    const row=pixels.subarray(i*height*4,(i+1)*height*4)
    assert.ok(row.some((v,j)=>j%4===0 && v<245))
    assert.ok(row.every((v,j)=>j%4!==3 || v===255))
  }
})

test('animated normal bytes survive a single float channel without crossing byte boundaries',()=>{
  for(let i=0;i<512;i++) {
    const x=i/255.5-1,y=Math.sin(i),z=Math.cos(i)
    const packed=Math.fround(packDirection(x,y,z))
    for(const [axis,scale] of [[x,65536],[y,256],[z,1]]) {
      const decoded=Math.floor(packed/scale)%256/127-1
      assert.ok(Math.abs(axis-decoded)<.004)
    }
  }
})

test('all troop clips and the mounted sprint fit the shared vertex animation layout',()=>{
  const engine=new NullEngine()
  const scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Legion test')
    assert.equal(rig.skeleton.bones.length,J.arrow+1)
    for(const unit of UNITS) {
      const model=figure(unit,1,false)
      const {atlas,width,height}=bake(rig,unit.id,model)
      assert.equal(width,model.positions!.length/3)
      assert.equal(atlas.length,width*height*4)
      assert.ok(width<=4096,unit.id)
      assert.equal(height,mounted(unit.id) ? 6*(frames+1)+impactFrames+1:(alternates(unit.id) ? 6:4)*(frames+1))
      assert.ok(atlas.every(Number.isFinite),unit.id)
      const row=(n:number)=>atlas.subarray(n*width*4,(n+1)*width*4)
      for(const clip of [clips.walk,clips.swing,clips.fall]) {
        const middle=row(clip+frames/2)
        assert.ok(row(clip).some((v,i)=>i%4!==3 && Math.abs(v-middle[i])>.02),unit.id+' clip '+clip)
      }
      if(mounted(unit.id)) {
        const walking=row(clips.walk), charging=row(clips.charge)
        assert.ok(walking.some((v,i)=>i%4!==3 && Math.abs(v-charging[i])>.73),unit.id)
        const reset=row(clips.regroup)
        assert.ok(charging.some((v,i)=>i%4!==3 && Math.abs(v-reset[i])>.91),unit.id)
        const contact=row(clips.impact),compression=row(clips.impact+2),lift=row(clips.impact+4)
        assert.ok(contact.some((v,i)=>i%4===1 && v-compression[i]>.16),unit.id+' braking')
        assert.ok(lift.some((v,i)=>i%4===1 && v-compression[i]>.76),unit.id+' lance recovery')
      }
      if(alternates(unit.id)) {
        const cut=row(clips.swing+3),hook=row(clips.hook+3)
        assert.ok(cut.some((v,i)=>i%4!==3 && Math.abs(v-hook[i])>.17),unit.id)
        const wall=row(clips.wall+3)
        assert.ok(wall.some((v,i)=>i%4===2 && model.matricesIndices![i-2]===J.handL && v-row(clips.walk+3)[i]>.22),
          unit.id+' shield stays in front of the marching line')
      }
    }
  } finally {scene.dispose();engine.dispose()}
})

test('bowstring meets the drawing hand, sword crosses the front and a reused rider rig can fly',()=>{
  const engine=new NullEngine(), scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Grip test')
    const point=(joint:J,x:number,y:number,z:number)=>{
      const m=rig.skeleton.getTransformMatrices(null)
      return [0,1,2].map(component=>{
        const i=joint*16+component
        return x*m[i]+y*m[i+4]+z*m[i+8]+m[i+12]
      })
    }
    const pose=(id:string,t:number)=>{
      rig.pose(id,0,t,0,1,0)
      rig.skeleton.prepare(true)
    }
    for(const weapon of ['galer','gunner']) for(const time of [.46,.7,.92,.998]) {
      pose(weapon,time)
      const top=point(J.stringTop,-.33,.965,.16)
      const bottom=point(J.stringBottom,-.33,.965,.16)
      const grip=point(J.handR,.33,.965,.33)
      for(let i=0;i<3;i++) {
        assert.ok(Math.abs(top[i]-bottom[i])<.001)
        assert.ok(Math.abs(grip[i]-bottom[i])<.065)
      }
    }
    for(const time of [.22,.26,.32,.35,.39,.44,.5,.78,.94]) {
      pose('galer',time)
      const nock=point(J.arrow,-.33,.965,.16)
      const hand=point(J.handR,.33,.965,.33)
      assert.ok(Math.hypot(...nock.map((x,i)=>x-hand[i]))<.046,'arrow separated from glove at '+time)
    }
    pose('talon',.32)
    assert.ok(point(J.handR,.33,2.081,.33)[2]<0)
    pose('talon',.52)
    assert.ok(point(J.handR,.33,2.081,.33)[2]>1.8)
    const cut=point(J.handL,-.33,.965,.425)
    pose('talon',.78)
    const block=point(J.handL,-.33,.965,.425)
    assert.ok(Math.abs(block[0])<Math.abs(cut[0]) && block[1]>cut[1] && block[2]>cut[2])
    pose('warden',.51)
    const shield=point(J.handL,-.33,.965,.33)[2]
    const foot=point(J.footL,-.145,.103,.066)[2]
    pose('warden',1.51)
    assert.ok(point(J.handL,-.33,.965,.33)[2]>shield+.24)
    assert.ok(point(J.footL,-.145,.103,.066)[2]>foot+.4)
    for(const rider of ['wolf','boar']) {
      rig.pose(rider,.25,0,1,0,0,0,0,1)
      rig.skeleton.prepare(true)
      const tip=point(J.handR,.33,2.936,.33),grip=point(J.handR,.33,.965,.33)
      assert.ok(tip[2]-grip[2]>1.66 && Math.abs(tip[1]-grip[1])<.52)
      const knot=point(J.pennon,.33,2,.33),shaft=point(J.handR,.33,2,.33)
      assert.ok(knot.every((v,i)=>Math.abs(v-shaft[i])<1e-5))
      assert.ok(point(J.pennon,.43,2,-.335)[2]<knot[2]-.49)
    }
    pose('falcon',.2)
    const beak=point(J.head,0,1.212,.968)
    pose('wolf',.48)
    pose('falcon',.2)
    // Babylon decomposes reused transforms into Float32 joint matrices.
    assert.ok(point(J.head,0,1.212,.968).every((v,i)=>Math.abs(v-beak[i])<1e-6))
  } finally {scene.dispose();engine.dispose()}
})

test('a frontal wind-up raises the opposing guard and a mounted opponent lifts the cut',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const side={gold:0,eco:0,points:0,slots:0}
    const battle=new Battle({map:'meadow',metresPerCell:2,sides:[side,side]},67)
    battle.spawn('talon',0,40,23)
    battle.spawn('warden',1,41.1,23)
    scene.useRightHandedSystem=true
    const camera=new FreeCamera('close',new Vector3(80,2,51),scene)
    camera.setTarget(new Vector3(80,1.2,46))
    const army=new Army({camera,scene,battle,quality:2,ground:()=>0,cast:()=>{},shadow:null,scale:2})
    battle.fighting[0]=battle.fighting[1]=1
    const sample=()=>{
      army.update(.34,.5)
      const hand=(index:number,joint:J,x:number,y:number,z:number)=>{
        const m=scene.getMeshByName('Guard '+index)!.skeleton!.getTransformMatrices(null)
        const k=joint*16
        return [0,1,2].map(i=>x*m[k+i]+y*m[k+i+4]+z*m[k+i+8]+m[k+i+12])
      }
      return {shield:hand(1,J.handL,-.33,.965,.33),tip:hand(0,J.handR,.33,2.186,.33)}
    }
    battle.heading[0]=Math.PI
    const away=sample()
    battle.heading[0]=0
    const foot=sample()
    assert.ok(foot.shield[2]>away.shield[2]+.14)
    battle.type[1]=UNITS.findIndex(u=>u.id==='boar')
    const rider=sample()
    assert.ok(rider.tip[1]>foot.tip[1]+.19)
    assert.equal(battle.time,0,'visual reactions must not step the simulation')
  } finally {scene.dispose();engine.dispose()}
})

test('an actual shot leaves the animated bow on the launch tick',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const side={gold:0,eco:0,points:0,slots:0}
    const battle=new Battle({map:'meadow',metresPerCell:2,sides:[side,side]},67)
    battle.spawn('galer',0,40,23)
    battle.spawn('warden',1,46,23)
    battle.drawing=true
    scene.useRightHandedSystem=true
    const camera=new FreeCamera('close',new Vector3(80,2,51),scene)
    camera.setTarget(new Vector3(80,1.2,46))
    const army=new Army({camera,scene,battle,quality:1,ground:()=>0,cast:()=>{},shadow:null,scale:2})
    let arrowLength=0,launched=false
    for(let tick=0;tick<12;tick++) {
      battle.step()
      army.update(battle.time,STEP)
      const skeleton=scene.getMeshByName('Guard 0')!.skeleton!
      const pose=skeleton.getTransformMatrices(null)
      const axis=J.arrow*16+8
      const length=Math.hypot(pose[axis],pose[axis+1],pose[axis+2])
      if(battle.fx.some(e=>e.k==='shot')) {
        assert.ok(arrowLength>.92 && length<.005)
        launched=true
        break
      }
      arrowLength=length
    }
    assert.ok(launched)
  } finally {scene.dispose();engine.dispose()}
})

test('rear boot stays planted through the strike, the lead boot steps, lands and returns',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Footing')
    for(const id of ['talon','warden','colossus','magma']) {
      const poses=[.058,.309,.37,.51,.577,.713,.99].map(t=>{
        rig.pose(id,0,t,0,1,0)
        rig.skeleton.prepare(true)
        const m=rig.skeleton.getTransformMatrices(null)
        const ankle=(bone:J,x:number)=>[0,1,2].map(i=>{
          const j=bone*16+i
          return m[j]*x+m[j+4]*.103+m[j+8]*.066+m[j+12]
        })
        return {rear:ankle(J.footL,-.145),front:ankle(J.footR,.145)}
      })
      for(const p of poses) {
        assert.ok(p.rear.every((v,i)=>Math.abs(v-poses[0].rear[i])<.001),id+' rear foot slides')
      }
      assert.ok(poses[1].front[1]>poses[0].front[1]+.06)
      assert.ok(poses[3].front[2]>poses[0].front[2]+.24)
      assert.ok(Math.abs(poses[3].front[1]-poses[3].rear[1])<.001)
      assert.ok(Math.abs(poses[6].front[2]-poses[0].front[2])<.001)
    }
  } finally {scene.dispose();engine.dispose()}
})

test('hit stop preserves the shared contact and recovery beats',()=>{
  for(const strength of [0,.2,.67,1]) {
    let previous=0
    for(let tick=0;tick<=200;tick++) {
      const phase=tick*.01,now=contactPose(phase,strength)
      assert.ok(now>=previous-1e-8 && now<=phase)
      if(phase%1<=.51||phase%1>=.75) assert.equal(now,phase)
      previous=now
    }
  }
  assert.ok(Math.abs(contactPose(.58,1)-.51)<.001)
})

test('shield, sword and lance arrive on the same contact frame in the near and middle tiers',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Contact samples')
    assert.equal(strikeFrame(0),0)
    assert.equal(strikeFrame(1),frames)
    assert.equal(strikeFrame(.51),7)
    for(let j=1;j<=100;j++)assert.ok(strikeFrame(j*.01)>strikeFrame((j-1)*.01))
    for(const def of UNITS.filter(u=>alternates(u.id)||mounted(u.id))) {
      const mesh=figure(def,1,false)
      const {width,atlas}=bake(rig,def.id,mesh)
      for(const clip of alternates(def.id)?[clips.swing,clips.hook]:[clips.swing]) {
        for(const t of [.34,.51,.66]) {
          rig.pose(def.id,t,clip===clips.hook ? 1+t:t,0,1,t*Math.PI*2)
          rig.skeleton.prepare(true)
          const m=rig.skeleton.getTransformMatrices(null),floor=rig.sole(def.id,m)
          const row=(clip+strikeFrame(t))*width
          for(let i=0;i<width;i++) {
            const bone=mesh.matricesIndices![4*i]
            if(bone!==J.handL&&bone!==J.handR)continue
            const p=mesh.positions!
            for(let axis=0;axis<3;axis++) {
              const k=bone*16+axis
              const near=p[3*i]*m[k]+p[3*i+1]*m[k+4]+p[3*i+2]*m[k+8]+m[k+12]-(axis===1?floor:0)
              assert.ok(Math.abs(near-atlas[(row+i)*4+axis])<.0001,def.id+' phase '+t)
            }
          }
        }
      }
    }
  } finally {scene.dispose();engine.dispose()}
})

test('pooled sockets follow the lip and the jaw hinge through a charge after carrying a ram',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Charge')
    for(const id of ['wolf','boar']) {
      rig.pose('ram',0,.51,0,1,0)
      const sample=(rush:number)=>{
        rig.pose(id,.25,0,1,0,.37,0,0,rush,0,.45)
        rig.skeleton.prepare(true)
        const m=rig.skeleton.getTransformMatrices(null)
        const point=(j:J,x:number,y:number,z:number)=>Vector3.FromArray([0,1,2].map(i=>{
          const k=16*j+i
          return x*m[k]+y*m[k+4]+z*m[k+8]+m[k+12]
        }))
        assert.ok(Vector3.Distance(point(J.neck,0,1.073,.977),point(J.yoke,0,1.073,.977))<.0001)
        const lip=point(J.arrow,-.33,.965,.16)
        assert.ok(Vector3.Distance(lip,point(J.head,0,1.493,.269))<.0001)
        return {cry:Vector3.Distance(lip,point(J.arrow,-.33,.891,.16)),
          gape:Vector3.Distance(point(J.neck,0,1.21,1.36),point(J.yoke,0,1.09,1.36))}
      }
      const walk=sample(0),rush=sample(1)
      assert.ok(rush.cry>walk.cry+.047)
      assert.ok(rush.gape>walk.gape+.043)
    }
  } finally {scene.dispose();engine.dispose()}
})

test('mounted impact plants the hooves before lifting the lance back to guard',()=>{
  const engine=new NullEngine(), scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Lance and stirrups')
    for(const id of ['wolf','boar']) {
      const sample=(collision:number)=>{
        rig.pose(id,.25,0,1,0,0,0,0,collision===0 ? 1:0,0,0,collision)
        rig.skeleton.prepare(true)
        const m=rig.skeleton.getTransformMatrices(null),ground=rig.sole(id,m)
        const height=(bone:J,x:number,y:number,z:number)=>{
          const k=bone*16
          return x*m[k+1]+y*m[k+5]+z*m[k+9]+m[k+13]-ground
        }
        let hoof=Infinity
        for(let leg=0;leg<4;leg++) {
          hoof=Math.min(hoof,height(J.pawFL+leg,leg%2 ? .24:-.24,.111,leg<2 ? .528:-.452)-.111)
        }
        return {hoof,lance:height(J.handR,.33,2.936,.33),brow:height(J.neck,0,1.5,1.19)}
      }
      const airborne=sample(0),lock=sample(1),brake=sample(.68),raise=sample(.34)
      assert.ok(airborne.hoof>.12,id+' suspended stride')
      for(const pose of [lock,brake,raise])assert.ok(Math.abs(pose.hoof)<.001,id+' planted contact')
      assert.ok(brake.brow<lock.brow-.08,id+' brakes on the forelegs')
      assert.ok(raise.lance>lock.lance+1,id+' lifts the point clear')
    }
  } finally {scene.dispose();engine.dispose()}
})

test('front and rear paws keep clearance during the gathered phase of a gallop',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Gallop')
    for(const id of ['wolf','boar'])for(const charge of [0,.5,1])for(let frame=0;frame<48;frame++) {
      rig.pose(id,frame/48,0,1,0,0,0,0,charge)
      rig.skeleton.prepare(true)
      const m=rig.skeleton.getTransformMatrices(null)
      const forward=(leg:number)=>{
        const k=(J.pawFL+leg)*16
        return m[k+2]*(leg%2 ? .24:-.24)+m[k+6]*.111+m[k+10]*(leg<2 ? .528:-.452)+m[k+14]
      }
      for(let side=0;side<2;side++)assert.ok(forward(side)-forward(side+2)>.28,id+' stride '+frame)
    }
  } finally {scene.dispose();engine.dispose()}
})

test('all four feet stay planted while the shoulders compress, including the baked impact rows',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Four point support')
    for(const unit of UNITS.filter(u=>mounted(u.id))) {
      const mesh=figure(unit,1,false),{width,atlas}=bake(rig,unit.id,mesh)
      const paw=[0,1,2,3].map(leg=>mesh.matricesIndices!.findIndex((joint,k)=>k%4===0 && joint===J.pawFL+leg)/4)
      let startY=0
      const stance:number[]=[]
      for(let frame=0;frame<=2;frame++) {
        rig.pose(unit.id,.21,0,0,0,0,0,0,0,0,0,1-frame/impactFrames)
        rig.skeleton.prepare(true)
        const m=rig.skeleton.getTransformMatrices(null),ground=rig.sole(unit.id,m)
        const shoulder=m[J.saddle*16+5]+.49*m[J.saddle*16+9]+m[J.saddle*16+13]-ground
        if(frame===0)startY=shoulder
        if(frame===2)assert.ok(shoulder<startY-.113,unit.id+' absorbs the collision on the front pair')
        for(let leg=0;leg<4;leg++) {
          const i=paw[leg],k=(J.pawFL+leg)*16
          assert.ok(i>=0)
          const height=m[k+1]*mesh.positions![3*i]+m[k+5]*mesh.positions![3*i+1]+m[k+9]*mesh.positions![3*i+2]+m[k+13]-ground
          const offset=((clips.impact+frame)*width+i)*4
          assert.ok(Math.abs(height-.003)<.001,unit.id+' leg '+leg+' planted')
          assert.ok(Math.abs(height-atlas[offset+1])<.0001)
          if(frame===0)stance.push(atlas[offset+2])
          else assert.ok(Math.abs(stance[leg]-atlas[offset+2])<.002,unit.id+' leg '+leg+' holds')
        }
      }
    }
  } finally {scene.dispose();engine.dispose()}
})

test('a braced shield rolls under contact while the knees take the blow',()=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  try {
    const rig=new LegionRig(scene,'Receiving a cut')
    for(const id of ['talon','warden']) {
      const stance=(hit:number,guard:number)=>{
        rig.pose(id,0,.16,0,1,0,hit,0,0,0,0,0,guard)
        rig.skeleton.prepare(true)
        const m=rig.skeleton.getTransformMatrices(null)
        const height=m[J.waist*16+5]*.82+m[J.waist*16+13]
        return {height,normal:new Vector3(...m.slice(J.handL*16+8,J.handL*16+11))}
      }
      const braced=stance(.87,1),exposed=stance(.87,0),recover=stance(0,1)
      assert.ok(braced.height<exposed.height-.046)
      assert.ok(recover.height>braced.height+.1)
      assert.ok(Vector3.Distance(braced.normal,recover.normal)>.16)
    }
  } finally {scene.dispose();engine.dispose()}
})
