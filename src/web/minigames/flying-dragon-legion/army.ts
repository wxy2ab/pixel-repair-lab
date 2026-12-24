import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { type StageContext } from './stage'
import { UNITS } from './content'
import { STEP, FLING, meleePhase } from './engine'
import { LegionRig, sizeOf, turn, airborne, mounted, contactPose } from './armyRig'
import { armourSwatches, figure } from './armyFigures'
import { type Platoon, frames, clips, impactFrames, strikeFrame, shadowBatch, vatBatch, alternates } from './armyVat'

const near=[14,20,27,33], medium=[39,55,72,84], rigLimit=[6,14,24,36]
const bodies=80
const clamp=(n:number)=>Math.min(1,Math.max(0,n))
const square=(x:number)=>x*x

class Fighter {
  readonly mesh:Mesh
  readonly rig:LegionRig
  constructor(ctx:StageContext,material:PBRMaterial,index:number) {
    const name='Guard '+index
    // Babylon 9.40's geometry pass defines BONETEXTURE even when its value
    // is false. Its shader tests #ifdef, so bind an actual bone texture before
    // the first prepare(). The CPU pose baker never enters this pass.
    this.rig=new LegionRig(ctx.scene,name,!!ctx.scene.geometryBufferRenderer)
    const mesh=this.mesh=new Mesh(name,ctx.scene)
    mesh.material=material
    mesh.isPickable=false
    mesh.numBoneInfluencers=1
    mesh.skeleton=this.rig.skeleton
    mesh.receiveShadows=true
    mesh.alwaysSelectAsActiveMesh=true
    ctx.cast(mesh)
  }
}

/** The renderer only reads the battle. All movement phases belong to this view.
 * The active rig pool is hard-capped, regardless of density at the bridge. */
export class Army {
  private readonly material:PBRMaterial
  private readonly baker:LegionRig
  private readonly contact:Platoon
  private readonly pool:Fighter[]=[]
  private readonly models:Geometry[]=[]
  private readonly batches:Platoon[]=[]
  private readonly fallen=Array.from({length:bodies},()=>({time:-99,x:0,z:0,type:0,yaw:0,rank:0}))
  private dead=0
  private readonly members
  private readonly used=new Int32Array(rigLimit[3])
  private readonly distance=new Float32Array(rigLimit[3])
  private readonly owners=new Int32Array(rigLimit[3])
  private readonly capacity:number
  private crowd=1
  constructor(private readonly ctx:StageContext) {
    const {scene,battle}=ctx,capacity=this.capacity=battle.x.length+bodies
    const mat=this.material=new PBRMaterial('Enamel, steel and wool',scene)
    // One lookup separates wool, silver, gold and polished stone without
    // splitting a mounted soldier into multiple skinned draws.
    mat.metallicTexture=RawTexture.CreateRGBATexture(new Uint8Array([
      255,213,8,255, 255,105,72,255, 255,92,61,255, 255,56,29,255,
    ]),4,1,scene,false,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE)
    if(ctx.quality>=2) {
      const {pixels,width,height}=armourSwatches()
      mat.albedoTexture=RawTexture.CreateRGBATexture(pixels,width,height,
        scene,false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
    }
    mat.metallic=1
    mat.roughness=1
    mat.useRoughnessFromMetallicTextureAlpha=false
    mat.useRoughnessFromMetallicTextureGreen=true
    mat.useMetallnessFromMetallicTextureBlue=true
    mat.backFaceCulling=false
    mat.twoSidedLighting=false
    this.baker=new LegionRig(scene,'Pose bake')
    this.contact=shadowBatch(scene,capacity)
    // The generic geometry pass would draw every animated atlas in its
    // unposed bind shape. Keep the instanced contact discs for those troops
    // and reserve screen-space occlusion for the real rigs and scenery.
    const buffer=scene.geometryBufferRenderer?.getGBuffer()
    if(buffer) {
      const solids:AbstractMesh[]=[]
      buffer.getCustomRenderList=(_,active,count)=>{
        if(!active)return null
        solids.length=0
        for(let i=0;i<count;i++) {
          const mesh=active[i]
          if(!mesh.isVerticesDataPresent('column'))solids.push(mesh)
        }
        return solids
      }
    }
    this.members=Array.from({length:capacity},()=>({
      x:0,y:0,z:0,yaw:0,size:1,distance:0,generation:-1,visible:false,
      attack:0,stride:0,charge:0,regroup:0,bank:0,cycle:0,strike:0,health:0,hit:0,rig:-1,ground:0,fall:0,
      rounds:0,collision:0,guard:0,elevation:0,
    }))
  }
  update(now:number,dt:number) {
    const {battle:b,quality:q,camera,scale,ground,scene}=this.ctx
    const elapsed=clamp((now-b.time)/STEP)
    const smoothing=1-Math.exp(-dt*13)
    const cap=rigLimit[q]
    // Keep the clash in full detail. When thousands of units occupy both
    // bridges, the second bridge only needs the animated silhouettes.
    const density=Math.min(1,Math.sqrt(960/Math.max(1,b.sides[0].count+b.sides[1].count)))
    this.crowd+=(density-this.crowd)*(1-Math.exp(-dt*2.8))
    // Keep both ends of the formation camera's focus in the animated tier
    // when the grand battlefield uses a longer world-space camera boom.
    const focusRange=q>=2?scale*(q===3?24:21):0
    const middleDistance=square(Math.max(near[q]+9,medium[q]*this.crowd,focusRange))
    let count=0
    const eye=camera.position
    camera.getViewMatrix()
    camera.getProjectionMatrix()
    const m=camera.getTransformationMatrix().m
    for(let i=0;i<b.top+bodies;i++) {
      const body=i>=b.top ? this.fallen[i-b.top]:undefined
      if (body && now-body.time>.84) continue
      const s=this.members[body ? b.x.length+i-b.top:i]
      s.visible=false
      if(!body && !b.alive[i]) {s.generation=-1;continue}
      const type=body ? body.type:b.type[i], def=UNITS[type], id=def.id
      const x=body ? body.x:b.px[i]+(b.x[i]-b.px[i])*elapsed
      const z=body ? body.z:b.py[i]+(b.y[i]-b.py[i])*elapsed
      const wx=s.x=x*scale,wz=s.z=z*scale
      const fall=s.fall=body ? clamp((now-body.time)/.84):0
      const base=s.ground=ground(x,z)
      const toss=body ? 0:clamp((b.flung[i]-now)/FLING)
      const air=airborne(id)
      const wy=s.y=base+(air ? 5*(1-fall)+.27*Math.sin(3*now+i):1.8*Math.sin(toss*Math.PI))
      // Reject whole soldiers (not individual parts) before any animation work.
      const w=m[3]*wx+m[7]*(wy+1)+m[11]*wz+m[15]
      if(w< -2 || Math.abs(m[0]*wx+m[4]*(wy+1)+m[8]*wz+m[12])>w+5 ||
        Math.abs(m[1]*wx+m[5]*(wy+1)+m[9]*wz+m[13])>w+6) continue
      s.visible=true
      const yaw=body ? body.yaw:Math.PI*.5-b.heading[i]
      const d=s.distance=square(wx-eye.x)+square(wy-eye.y)+square(wz-eye.z)
      const gen=body ? 0:b.gen[i]
      const moving=body ? 0:Math.sqrt(square(b.x[i]-b.px[i])+square(b.y[i]-b.py[i]))/STEP
      const stride=clamp(moving/def.speed), fighting=body ? 0:b.fighting[i]
      if(body || s.generation!==gen) {
        s.generation=gen
        s.yaw=yaw;s.attack=fighting;s.stride=stride
        s.health=body ? 0:b.hp[i]
        s.hit=s.charge=s.regroup=s.bank=s.collision=s.guard=s.elevation=0
        s.rounds=body ? 0:b.charges[i]
        s.cycle=i*.3627+gen*.714
      }
      const diff=yaw-s.yaw, arc=diff-Math.round(diff/turn)*turn
      const rider=mounted(id),reset=rider&&!body ? b.regroup[i]:0
      if(rider&&!body) {
        // The simulation drops rushing to zero on contact. Keep the couched
        // pose through that impulse before resuming the ordinary melee clock.
        const slam=b.charges[i]!==s.rounds || s.charge>.64 && fighting && s.attack<.1
        s.rounds=b.charges[i]
        s.collision=slam ? 1:Math.max(0,s.collision-dt*4.2)
      }
      s.regroup+=(reset-s.regroup)*smoothing
      s.bank+=(Math.max(-1,Math.min(1,arc*.78))*(rider||air ? 1:0)-s.bank)*smoothing
      s.yaw+=arc*smoothing*(1-.56*s.regroup)
      s.stride+=(stride-s.stride)*smoothing
      s.attack+=(fighting-s.attack)*smoothing
      const charge=body ? 0:Math.max(b.rushing[i],b.primed[i]*stride*.38)
      s.charge+=(charge-s.charge)*smoothing
      s.cycle+=dt*(air ? 2.65:moving*(id==='ram' ? scale/(.39*turn):rider ? .48-.129*s.charge:.669))
      const impact=body ? 0:b.impact[i]
      s.strike=def.range>3 ? b.archeryPhase(i,elapsed) :
        contactPose(meleePhase(now,i,!!def.splash),Math.max(impact,.66*fighting))
      s.size=sizeOf(id)*(1+.034*((body ? body.rank:b.rank[i])-1))
      if(!body) {
        s.hit=Math.max(0,s.hit-dt*4.7)
        if(b.hp[i]<s.health && s.hit<=0) s.hit=clamp(.19+3*(s.health-b.hp[i])/b.max[i])
        s.hit=Math.max(s.hit,Math.sin(toss*Math.PI),impact*.74)
        s.health=b.hp[i]
      }
      // Priority queue of the closest visible models. Cold units never acquire a rig.
      if(d<=square(near[q]) && (count<cap || d<this.distance[cap-1])) {
        let index=Math.min(count,cap-1)
        while(index>0 && d<this.distance[index-1]) {
          this.distance[index]=this.distance[index-1];this.used[index]=this.used[index-1]
          index--
        }
        this.distance[index]=d;this.used[index]=body ? b.x.length+i-b.top:i
        count=Math.min(count+1,cap)
      }
    }
    // Retain the already skinned mesh while its owner stays in the priority
    // set. Simply assigning by distance rank swaps geometry on every crossing.
    this.owners.fill(-1)
    for(let k=0;k<count;k++) {
      const i=this.used[k],r=this.members[i].rig
      if(r>=0 && r<count && this.owners[r]<0) this.owners[r]=i
      else this.members[i].rig=-1
    }
    for(let k=0,next=0;k<count;k++) {
      const i=this.used[k]
      if(this.members[i].rig>=0)continue
      while(this.owners[next]>=0)next++
      this.members[i].rig=next
      this.owners[next]=i
    }
    for(let k=count;k<this.pool.length;k++) this.pool[k].mesh.setEnabled(false)
    // Respond only to visible wind-ups in front of a shield. The simulation
    // owns damage and targeting. This bounded pass has at most 36 actors and
    // never queries, copies or sorts the entire army for an individual pose.
    const response=1-Math.exp(-dt*27)
    for(let k=0;k<count;k++) {
      const i=this.owners[k]
      if(i>=b.top)continue
      const actor=this.members[i],kind=UNITS[b.type[i]].id,rider=mounted(kind)
      if(!rider && !alternates(kind))continue
      let guard=0, elevation=0, best=rider ? 17:11
      if(actor.attack>.08 || actor.charge>.35) {
        const dx=Math.sin(actor.yaw),dz=Math.cos(actor.yaw)
        for(let n=0;n<count;n++) {
          const j=this.owners[n]
          if(j>=b.top || b.side[i]===b.side[j])continue
          const foe=this.members[j],x=foe.x-actor.x,z=foe.z-actor.z
          const distance=x*x+z*z,forward=x*dx+z*dz
          if(distance>best || forward<=0 || forward*forward<.53*distance)continue
          const unit=UNITS[b.type[j]]
          if(airborne(unit.id))continue
          best=distance
          const targetHeight=foe.y+(mounted(unit.id) ? 1.73:1.12)*foe.size
          elevation=Math.max(-.37,Math.min(.44,(targetHeight-actor.y-(rider ? 1.76:.877))*.49))
          const beat=foe.strike%1
          const facing=x*Math.sin(foe.yaw)+z*Math.cos(foe.yaw)<0
          guard=unit.range<3 && facing ? Math.max(foe.collision,
            foe.attack*clamp((beat-.22)*5.1)*clamp((.707-beat)*6.4)):0
        }
      }
      actor.guard+=(guard-actor.guard)*response
      actor.elevation+=(elevation-actor.elevation)*smoothing
    }
    for(let i=0;i<b.top+bodies;i++) {
      const dead=i>=b.top ? this.fallen[i-b.top]:undefined
      if(dead && now-dead.time>.84) continue
      const s=this.members[dead ? b.x.length+i-b.top:i]
      if(!s.visible)continue
      const type=dead ? dead.type:b.type[i],def=UNITS[type],id=def.id
      const rank=dead ? dead.rank:b.rank[i],tier=rank>=4 ? 3:rank>=2 ? 2:1
      const blessed=!dead && (b.sheltered[i]>now||b.sides[def.side].safeUntil>now)
      const hot=!dead && b.burning[i]>now
      const cold=!dead && b.slow[i]>now
      if(!dead && (q || s.distance<6400)) {
        const ring=blessed||hot||cold||rank>=5
        this.contact.put(s.x,s.ground+.045,s.z,s.yaw,def.r*scale*1.38,
          cold ? .4:1,hot ? .32:.83,cold ? 1:.22,ring ? .82:0)
      }
      const hero=s.rig>=0 && this.owners[s.rig]===(dead ? b.x.length+i-b.top:i)
      if(hero) {
        const slot=this.pool[s.rig]??=new Fighter(this.ctx,this.material,s.rig)
        const key=type*3+tier
        const colour=this.ctx.player===def.side ? this.ctx.regalia?.armor?.color : undefined
        const geometry=this.models[key]??=new Geometry(id+' '+tier,scene,figure(def,tier,true,colour))
        // Babylon reuses short submesh ranges when the replacement is larger.
        // Release the range first or a rider can lose its mount after a swap.
        if (geometry !== slot.mesh.geometry) {
          slot.mesh.releaseSubMeshes()
          geometry.applyToMesh(slot.mesh)
        }
        slot.mesh.setEnabled(true)
        slot.mesh.position.set(s.x,s.y,s.z)
        slot.mesh.rotation.y=s.yaw
        slot.mesh.scaling.setAll(s.size)
        slot.rig.pose(id,s.cycle,s.strike,s.stride,s.attack,now*3.4+i,s.hit,s.fall,s.charge,s.regroup,s.bank,s.collision,
          s.guard,s.elevation)
        if(!dead) {
          slot.rig.skeleton.prepare(true)
          slot.mesh.position.y-=s.size*slot.rig.sole(id,slot.rig.skeleton.getTransformMatrices(null))
        }
      } else {
        s.rig=-1
        const far=s.distance>middleDistance
        const key=type*2+Number(far)
        const batch=this.batches[key]??=vatBatch(scene,def,this.baker,far,this.capacity)
        const swing=alternates(id)&&(Math.floor(s.strike)&1) ? clips.hook:clips.swing
        const frame=dead ? clips.fall+frames*s.fall : s.collision>0 ? clips.impact+impactFrames*(1-s.collision):
          s.attack>.48 ? swing+(alternates(id)||mounted(id) ? strikeFrame(s.strike%1):frames*(s.strike%1)):
          s.regroup>.46 ? clips.regroup+frames*(s.cycle%1):
          alternates(id)&&s.charge>.45 ? clips.wall+frames*(s.cycle%1):
          mounted(id)&&s.charge>.45 ? clips.charge+frames*(s.cycle%1):
          s.stride>.07||airborne(id) ? clips.walk+frames*(s.cycle%1):clips.idle+frames*((now*.52+i*.37)%1)
        batch.put(s.x,s.y,s.z,s.yaw,s.size,frame,tier-1,hot ? .46:s.hit*.32,(cold ? 2:0)+s.hit)
      }
    }
    this.contact.flush()
    for(const batch of this.batches)batch?.flush()
    // Events retain the old heading even when a simulation slot has already
    // been recycled for a reinforcement. Do not consume this shared event list.
    for(const f of b.fx) if(f.k==='die') {
      const record=this.fallen[this.dead++%bodies]
      record.x=f.x;record.z=f.y;record.time=now;record.type=f.a
      record.yaw=Math.PI*.5-f.b;record.rank=1
    }
  }
}
