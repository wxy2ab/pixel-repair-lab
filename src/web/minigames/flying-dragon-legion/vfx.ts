import { meleePhase, arrowTicks, FLING, STEP } from './engine'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { StageContext } from './stage'
import type { Fx, Strike, Struct } from './engine'
import { condition, fortYaw } from './landscapeDamage'
import { UNITS } from './content'
import { mounted } from './formations'
import { W,H } from './maps'
import { awardColor, skins, type DragonKind } from './dragonsSkin'
import { FxPool, Shape } from './vfxPool'

const tint: Record<string,number> = { wyvern:0x2495ff, drake:0xff4817, frost:0x89edff, black:0xa44dff, bone:0x7dea48,
  loong:0x2ab7ff, emperor:0xff621a, bolt:0x469eff, flame:0xff691e, meteor:0xff4515, spark:0x39b9ff, ember:0xef4914 }
const amber = 0xffc855, ice = 0x7addff, dust = 0xbd9360, ash = 0x544149
const tau = Math.PI*2
const from = new Vector3(), to = new Vector3()
const cos = Math.cos, sin = Math.sin

/** Streaks, debris and smoke are bounded independently. One shared local
 * light follows the closest strong flash. There are no per-emitter meshes,
 * timers or changes to the battle's simulation RNG. */
export class BattlefieldFx {
  private readonly solid: FxPool
  private readonly sparks: FxPool
  private readonly lamp?: PointLight
  private readonly echoes = new WeakSet<Strike>()
  private readonly chips = new WeakMap<Struct,number>()
  private readonly reduced = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null
  private seed = 14
  private now = 0
  private dt = 0
  private intensity = 1
  private nearest = Infinity
  private troopBudget = 0
  private jetBudget = 0
  private plumeBudget = 0
  private impactBudget = 0
  private wingBudget = 0
  private readonly tips = new WeakMap<Vector3,{x:number;y:number;z:number;time:number}>()
  private slamBudget = 0
  private masonryBudget = 0
  private fireBudget = 0
  // Last few dive angles, in world coordinates. A tower's imitated
  // breath has no positive time-to-hit and never occupies a slot.
  private readonly approaches = Array.from({length:16},()=>({at:-1,x:0,z:0,angle:0,run:0,kind:''}))
  private approachIndex = 0
  private readonly hitTime = new Float32Array(W*H)
  private readonly slamTime = new Float32Array(W*H)
  private readonly dustTime = new Float32Array(W*H)
  private readonly stride:Float64Array
  private readonly riderGeneration:Uint32Array
  private readonly deck = new Uint8Array(W*H)
  private front = 0
  private readonly strikeColor?: number
  private readonly defeatColor?: number
  constructor(private readonly ctx: StageContext) {
    // Cache the same traversable cells and decking as landscapeRiver.
    // 0 = soil, 1 = sawn timber, 2 = masonry.
    const {bridges,map}=ctx.battle.field
    for (let i=0;i<bridges.length;i++) {
      const {at:[x,z],width,length}=bridges[i]
      const x0=Math.ceil(x-length/2-.5),x1=Math.floor(x+length/2+.5)
      const material=map.theme==='marsh'||(map.theme==='forest' && i%2) ? 1:2
      for (let j=Math.ceil(z-width/2-.5);j<Math.floor(z+width/2+.5);j++)
        this.deck.fill(material,j*W+x0,j*W+x1)
    }
    this.stride=new Float64Array(ctx.battle.x.length)
    this.riderGeneration=new Uint32Array(this.stride.length)
    const budget = [480,980,1536,2304][ctx.quality]
    this.solid = new FxPool(ctx.scene,budget,false)
    this.sparks = new FxPool(ctx.scene,budget,true)
    const {strike,kill}=ctx.regalia ?? {}
    this.strikeColor=awardColor(strike)
    this.defeatColor=awardColor(kill)
    if (ctx.quality >= 2) {
      const lamp = this.lamp = new PointLight('Legion • firelight',new Vector3(0,3,0),ctx.scene)
      lamp.intensity = 0
      // Keep the short-range fill diffuse, especially on bridge planks.
      lamp.specular.set(0,0,0)
      lamp.range = 12
    }
  }
  private rand() {
    this.seed = (Math.imul(this.seed,1664525)+1013904223) >>> 0
    return this.seed / 4294967296
  }
  private scatter() { return this.rand() * 2 - 1 }
  private count(n: number) { return Math.floor(n*this.intensity+this.rand()) }
  private glint(x:number,y:number,z:number,c:number,value:number) {
    const {lamp} = this
    if (!lamp || this.intensity < .22) return
    const eye = this.ctx.camera.position
    const d = ((eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2)/value
    if (d > this.nearest) return
    this.nearest = d
    lamp.position.set(x,y,z)
    lamp.diffuse.set((c>>16)/255,((c>>8)&255)/255,(c&255)/255)
    lamp.intensity=Math.min(8,value*.28)
  }
  private flash(x:number,y:number,z:number,c:number,size:number,opacity=1.14) {
    this.sparks.put(this.now,Shape.Flash,x,y,z,0,0,0,.21,c,size,opacity)
  }
  private debris(x:number,y:number,z:number,n:number,strength:number,rock=false) {
    for (let i=this.count(n);i>0;i--) {
      const a=this.rand()*tau, d=strength*(.25+.83*this.rand())
      if (rock) this.solid.put(this.now,Shape.Spall,x,y,z,d*cos(a),-y*.1-1,d*sin(a),
        .57+this.rand()*.28,i%3===0?0x534742:0x948273,.092+.19*this.rand(),1.27,a,d*.58)
      else this.sparks.put(this.now,Shape.Spark,x,y,z,d*cos(a),this.scatter()*.48,d*sin(a),
        .22+.27*this.rand(),i%2 ? amber : 0xffebb8,.051+.042*this.rand(),1.76,3.7,d*.37)
    }
  }
  private mist(x:number,y:number,z:number,size:number,c=dust) {
    this.solid.put(this.now,Shape.Smoke,x,y,z,this.scatter()*.63,1.18*size,this.scatter()*.71,
      .55+.5*this.rand(),c,size,.47,this.rand()*tau)
  }
  private flare(x:number,y:number,z:number,size:number,c:number) {
    this.solid.put(this.now,Shape.Flame,x,y,z,this.scatter()*.56,size*2.55,this.scatter()*.48,
      .46+.2*this.rand(),c,size,1.25,this.rand()*tau)
    this.sparks.put(this.now,Shape.Spark,x,y,z,this.scatter()*.9,size*3.09,this.scatter()*.97,
      .75,amber,.095,1.39,2.6)
  }
  /** Distance and spin are cosmetic. One impact per short interval per
   * structure keeps a crowd hitting one stone from draining both pools. */
  private chip(x:number,y:number,z:number,height:number,dx:number,dz:number) {
    const size=.76+this.rand()*.43, eye=this.ctx.camera.position
    this.flash(x,y,z,0xffbe71,size,this.intensity<.2 ? .31:.64)
    if(this.intensity<.2 || this.masonryBudget--<=0)return
    const close=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2<49**2
    this.solid.put(this.now,Shape.Smoke,x,y,z,dx,.51,dz,.41,0xd9bf94,size,.58,this.rand()*tau)
    if(close) this.sparks.put(this.now,Shape.Shock,x,y,z,dx,0,dz,.19,0xffb04a,size*1.42,.93,.17)
    for(let n=this.count(close ? 7:3);n>0;n--){
      const forward=.73+this.rand()*1.81, spread=this.scatter()*1.54
      const vx=dx*forward-dz*spread,vz=dz*forward+dx*spread
      const life=.19+Math.sqrt(height*.061)+this.rand()*.13, large=close && n%3===1
      this.solid.put(this.now,Shape.Spall,x,y,z,vx,-height+.07,vz,life,
        n%3?0xb4a28c:0x786054,(large ? .192:.083)+.087*this.rand(),1.17,this.rand()*tau,.37+height*.29)
      // After the first collision only the larger pieces bounce and kick
      // dust back up. The two arcs share the same time and contact point.
      if(large) {
        const t=this.now+life, floor=y-height+.072
        this.solid.put(t,Shape.Spall,x+vx,floor,z+vz,vx*.32,0,vz*.32,.29,0x9e846c,.145,1,.4,.23)
        this.solid.put(t,Shape.Smoke,x+vx,floor,z+vz,vx*.26,.44,vz*.26,.42,0xe2c9a4,.81,.6,spread)
      }
    }
  }
  private structure(s:Struct) {
    const stage=condition(s), when=s.hurtAt, age=this.now-when
    const hit=age>=0 && age<.22 && when-(this.chips.get(s)??-99)>.122
    if (!hit && stage<2) return
    const {scale,ground}=this.ctx, yaw=fortYaw(s), u=cos(yaw), v=sin(yaw), k=scale*.5
    const x=s.x*scale,y=ground(s.x,s.y),z=s.y*scale
    const gate=s.kind==='gate',core=s.kind==='core'
    if(hit) {
      this.chips.set(s,when)
      const h=gate ? 5.88+this.scatter()*.51 : core ? 2.91+this.scatter()*1.38 : 2.17+this.scatter()*.96
      const side=s.wall ? (v<0?1:-1) : s.side ? -1 : 1
      const dx=(s.wall ? v : u)*side, dz=(s.wall ? u : -v)*side
      const r=gate ? 2.13 : s.wall ? 1.44 : core ? 5.09 : 2.61
      const l=gate ? (this.rand()>.5 ? 1:-1)*(3.04+this.rand()*2.42) : this.scatter()*(core?3.41:1.58)
      this.chip(x+k*(dx*r-dz*l),y+k*h,z+k*(dz*r+dx*l),k*h,dx,dz)
    }
    if(stage<2) return
    const large=gate||core
    const burning=stage===3
    const sources=large && burning ? 2 : 1
    for(let i=0;i<sources;i++) {
      // Breach shoulders, roof trusses and merlons stay above the soldiers.
      const px=gate ? (i ? 7.97 : burning ? 3.36 : 1.44) : core ? (i ? -.43 : 3.91) : s.wall ? .11 : 1.36
      const pz=gate ? (i ? 0 : 1.31) : core ? (i ? -.37 : 3.34) : s.wall ? .24 : -.19
      const h=gate ? (i ? 7.62 : 6.04) : core ? (i ? 12.42+s.level*.44 : 6.23+s.level*.44) :
        s.wall ? (burning ? 1.86 : 2.93) : 3.87+s.level*.31
      const size=k*(large ? 1.83 : s.wall ? 1.06 : 1.31)
      const a=x+k*(u*px+v*pz), b=y+k*h, c=z+k*(u*pz-v*px)
      for(let n=this.count(Math.min(3,this.dt*(burning?6:4)));n>0;n--) {
        this.solid.put(this.now,Shape.Smoke,a+this.scatter()*.43,b+.25,c,1.31+this.rand(),size*2.56,this.scatter()*.78,
          1.12+this.rand()*.41,burning ? 0x382e36 : 0x67585a,size*1.14,.68,this.rand()*tau)
      }
      if (!burning) continue
      for(let n=this.count(Math.min(5,this.dt*14));n>0;n--)
        this.flare(a+this.scatter()*.58,b,c+this.scatter()*.51,size*(.72+this.rand()*.44),0xff5716)
      this.glint(a,b+1,c,0xff650d,22+sin(this.now*17)*6)
    }
  }
  private wreck(e:Fx,x:number,y:number,z:number) {
    const gate=e.id==='gate', core=e.id==='core', k=this.ctx.scale*.5
    const wall=(gate||e.id==='wall') && this.ctx.battle.field.walls.find(w=>w.x===e.x && w.y===e.y)
    const yaw=wall ? -Math.atan2(wall.by-wall.ay,wall.bx-wall.ax) : 0
    const size=core ? 5.48 : gate ? 3.16 : wall ? 2.19 : 3.12
    if (e.k==='raze') this.burst(x,y,z,size*k,0xf35a1f)
    // The first chips fly off the arch. Heavier puffs arrive when the
    // towers land. Future particles use the same paused simulation clock.
    this.debris(x,y+(gate?5.19:2.46)*k,z,gate||core?34:19,4.91,true)
    for(const side of [-1,1]) {
      const t=this.now+.36+(gate ? .19 : 0)+.073*this.rand(), span=k*side*(gate?6.91:core?4.44:1.63)
      const u=x+cos(yaw)*span,v=z-sin(yaw)*span
      for(let n=this.count(gate||core?15:8);n>0;n--) {
        const a=tau*this.rand(),d=(.41+this.rand()*.85)*size*k
        this.solid.put(t,Shape.Smoke,u+.21*d*cos(a),y+.34,v+.21*d*sin(a),d*cos(a),.61+this.rand()*1.48,d*sin(a),
          .59+this.rand()*.48,n%4 ? 0xc2a485 : ash,1.19+this.rand()*1.23,.58,a)
        this.solid.put(t,Shape.Spall,u,y+.68,v,1.29*d*cos(a),-.61,1.29*d*sin(a),
          .53+this.rand()*.26,n%3 ? 0x998776 : 0x533e3b,.12+this.rand()*.15,1.46,a,1.16+this.rand()*1.39)
      }
    }
  }
  private lightning(x:number,y:number,z:number,tx:number,ty:number,tz:number,c:number,width:number,at=this.now) {
    const d=Math.hypot(tx-x,ty-y,tz-z)
    let a=x,b=y,h=z
    const n=Math.min(11,Math.ceil(d*.74))
    for (let i=1;i<=n;i++) {
      const t = i/n, v = i === n ? 0 : Math.min(1.6,.077*d)
      const ex=x+(tx-x)*t+v*this.scatter(), ey=y+(ty-y)*t+v*this.scatter(), ez=z+(tz-z)*t+v*this.scatter()
      this.sparks.put(at,Shape.Beam,a,b,h,ex-a,ey-b,ez-h,.103,c,width*3.4,.45)
      this.sparks.put(at,Shape.Beam,a,b,h,ex-a,ey-b,ez-h,.071,0xc5faff,width*.87,.69)
      a=ex; b=ey; h=ez
    }
  }
  /** At a bridge entrance the left and right grades can be quite different.
   * Preserve a continuous UV at the strike centre and fit the two halves. */
  private groundMark(form:Shape.Scorch|Shape.Cinders,x:number,y:number,z:number,life:number,color:number,r:number,alpha:number) {
    const {ground,scale}=this.ctx
    const lift=form===Shape.Cinders ? .095:.055
    const left=ground((x-r)/scale,z/scale)-y,right=ground((x+r)/scale,z/scale)-y
    if(Math.max(Math.abs(left),Math.abs(right))<.055 || r<1) {
      this.solid.put(this.now,form,x,y+lift,z,0,0,0,life,color,r,alpha)
      return
    }
    this.solid.put(this.now,form,x,y+lift,z,0,Math.min(r*.32,left),0,life,color,r,alpha,1,-1)
    this.solid.put(this.now,form,x,y+lift,z,0,Math.min(r*.32,right),0,life,color,r,alpha,1,1)
  }
  private burst(x:number,y:number,z:number,r:number,c:number,dragon=false) {
    this.flash(x,y+1,z,c,dragon ? r*.68:r,dragon ? .57:1.14)
    this.glint(x,y+2,z,c,49)
    this.sparks.put(this.now,Shape.Wave,x,y+.28,z,0,0,0,.46,c,r,dragon ? .57:1.11)
    this.groundMark(Shape.Scorch,x,y,z,4,0x291820,r*.97,.57)
    for (let i=this.count(6+r*1.74);i>0;i--) {
      const a=this.rand()*tau, k=this.rand()*r*.84
      this.solid.put(this.now,Shape.Flame,x,y+.6,z,k*cos(a),.94+this.rand()*2,k*sin(a),
        .28+this.rand()*.42,c,.88+r*.19,dragon ? .73:.97,a,this.rand()*.84)
      if (i%3===0) this.mist(x+k*cos(a),y+.41,z+k*sin(a),.74+r*.21,ash)
    }
    this.debris(x,y+.58,z,6+r*2,r*1.16)
  }
  /** Each segment travels on its own terrain chord. The edge can climb a
   * convex bridge without lifting the entire effect above the road. */
  private frontEdge(x:number,y:number,z:number,r:number,angle:number,fire:boolean,run=0) {
    const {scale,ground,quality}=this.ctx
    const surface=this.deck[Math.floor(x/scale)+W*Math.floor(z/scale)]
    const pieces=fire ? 7+quality*2:3
    for(let i=0;i<pieces;i++) {
      const spread=fire ? (i-(pieces-1)*.5)*tau/pieces:(i-1)*.89
      const dir=angle+spread, forward=cos(spread)
      const length=r*(fire ? .94+.14*forward : .83+.16*forward)
      const dx=length*cos(dir),dz=length*sin(dir)
      const dy=ground((x+dx)/scale,(z+dz)/scale)-y
      if(Math.abs(dy)>length*.48)continue
      const start=this.now+(fire ? .013:.015)+.018*this.rand()
      const life=(fire ? .54:.29)+this.rand()*.092
      const height=(fire ? 1.37+.46*forward:1.13-.37*forward)*(.84+this.rand()*.43)
      const color=fire ? (i%2 ? 0xff5710:0xff3714):surface===2 ? 0xbeb6a6:(i%2 ? 0xd5a476:0xe3bc8e)
      this.solid.put(start,fire ? Shape.FireFront:Shape.EarthFront,x,y+.093,z,dx,dy,dz,life,
        color,fire ? length*4.32/pieces:length*.59,fire ? .96:.83,height*.67,height)
      if(fire) {
        // The jet bends forward across the floor. Its footprint is long
        // for a grazing hit and shorter when a dragon dives almost vertically.
        if (quality && Math.abs(spread)<.94) {
          const sign=spread<0 ? -1:1
          const slide=.62+.5*run
          this.solid.put(start,Shape.Backwash,x,y+.077,z,dx*slide,dy*slide,dz*slide,.43,
            i%2 ? 0xff6412:0xff360d,Math.min(3.2,length*.55),.91,.16*sign)
        }
        if(quality) this.solid.put(start,Shape.Scoria,x,y+.087,z,dx,dy,dz,1.31,color,length*.153,.91)
        // Embers break away from the moving lip, then rise and cool
        // separately from the brief blast and the longer burn zone.
        const t=start+.31*life
        this.sparks.put(t,Shape.Ember,x+dx*.55,y+dy*.55+.18,z+dz*.55,dx*.39,dy*.39+1.27,dz*.39,
          .56+this.rand()*.42,i%2 ? 0xffc857:0xff8529,.113,1.18,2.41,.24+.47*this.rand())
      }
    }
  }
  private impact(x:number,y:number,z:number,r:number,c:number,id:string,side:number) {
    const dragon=id in skins
    if(dragon && this.impactBudget--<=0) {
      if(this.impactBudget>=-4) this.sparks.put(this.now,Shape.Wave,x,y+.16,z,0,0,0,.34,c,r,.38)
      return
    }
    if (dragon) {
      // Surface shock arrives with the combat event, never with the charge.
      const scale=Math.min(7.8,Math.max(2.45,r))
      this.pressure(x,y,z,scale,0xffdf98,true)
      this.sparks.put(this.now,Shape.Focus,x,y+.58,z,0,0,0,.14,c,scale*.43,this.intensity<.2 ? .18:.46)
      // A short fan of embers skims along the heated ground just after
      // contact. The slower pressure front catches it as the jet breaks.
      if(this.intensity>.2 && (id==='drake'||id==='emperor')) {
        let best=13*13, angle=side ? Math.PI:0, run=.5
        for(let i=0;i<this.approaches.length;i++) {
          const approach=this.approaches[(this.approachIndex+this.approaches.length-1-i)%this.approaches.length]
          if (approach.kind!==id || Math.abs(this.now-approach.at)>.26) continue
          const distance=(x-approach.x)**2+(z-approach.z)**2
          if(distance<best) { best=distance; angle=approach.angle; run=approach.run }
        }
        this.frontEdge(x,y,z,scale,angle,true,run)
        const count=4+this.ctx.quality*2, turn=this.rand()*tau
        for(let i=0;i<count;i++) {
          const a=turn+tau*i/count, r=scale*(.59+.39*this.rand())
          const dx=r*cos(a), dz=r*sin(a)
          this.sparks.put(this.now+.036,Shape.Spark,x+dx*.16,y+.31,z+dz*.16,dx,.28,dz,
            .23+.105*this.rand(),i%3 ? 0xff8031:0xffe1a2,.104,1.06,5.67,.25+this.rand()*.26)
        }
      }
    }
    if (id==='frost' || id==='bone' || id==='black') {
      const frost=id==='frost', gravity=id==='black'
      this.flash(x,y+1,z,c,r*.81,.76)
      this.glint(x,y+2,z,c,43)
      this.sparks.put(this.now,Shape.Wave,x,y+.18,z,0,0,0,.51,c,r,1.17)
      this.sparks.put(this.now,Shape.Seal,x,y+.16,z,0,0,0,frost ? 2.2 : 1.2,c,r,.66)
      for (let i=this.count(9+r*2.8);i>0;i--) {
        const a=this.rand()*tau, d=(.46+.48*this.rand())*r, dx=d*cos(a),dz=d*sin(a)
        if (frost) {
          this.solid.put(this.now,Shape.Crystal,x+dx,y+.21,z+dz,dx*.11,1.45+this.rand()*1.14,dz*.11,
            1.17+this.rand()*.93,i%2 ? c : 0x60cbff,.22+this.rand()*.18,1.03,3.4)
          this.mist(x+dx,y+.39,z+dz,1.35,0xd6eeff)
        } else {
          this.sparks.put(this.now,Shape.Spark,x+dx,y+.48,z+dz,gravity ? -dx : this.scatter(),
            gravity ? .65 : 3+this.rand()*2,gravity ? -dz : this.scatter(),.81,c,.133,1.48,4.3)
          this.mist(x+dx,y+.37,z+dz,1.7,gravity ? 0x391556 : 0x377564)
        }
      }
      return
    }
    const electric=id==='wyvern' || id==='loong'
    if (electric) {
      this.glint(x,y+2,z,c,39)
      this.sparks.put(this.now,Shape.Wave,x,y+.17,z,0,0,0,.37,c,r,.73)
      this.groundMark(Shape.Scorch,x,y,z,1.27,0x19213e,r,.62)
      // Spread the discharge over several frames so the branches can
      // be seen between ranks without covering them in a ball of light.
      if (dragon && this.intensity>.2) {
        const n=this.count(5), turn=this.rand()*tau
        for (let i=0;i<n;i++) {
          const a=turn+tau*(i+.25*this.scatter())/n, at=this.now+i*.047
          const tx=x+r*cos(a),tz=z+r*sin(a)
          this.lightning(x,y+.47,z,tx,y+.27,tz,c,.074,at)
          this.sparks.put(at,Shape.Spark,tx,y+.23,tz,.23*cos(a),1.45,.23*sin(a),.22,ice,.084,1.11,3.8)
        }
      }
    } else this.burst(x,y,z,r,c,dragon)
    if (dragon && this.intensity>.2) {
      // The radial fissures stay pinned to the impact, underneath the
      // dissipating plume. Lightning cools much faster than burning ground.
      this.groundMark(Shape.Cinders,x,y,z,electric ? .66:1.47,
        electric ? 0x47baff:0xff5513,Math.min(7.8,Math.max(2.45,r))*1.14,.97)
    }
  }
  private pressure(x:number,y:number,z:number,r:number,c:number,blast:boolean,heading?:number) {
    if(this.intensity<.2)return
    if(heading===undefined) this.solid.put(this.now,Shape.Gust,x,y+.135,z,0,.04,0,blast ? .46:.34,c,r*1.16,.74)
    else {
      const dx=cos(heading),dz=sin(heading)
      this.sparks.put(this.now,Shape.BowWave,x,y+.24,z,dx,0,dz,.275,c,r*1.21,.74,1,.32)
      this.solid.put(this.now+.045,Shape.BowWave,x,y+.11,z,dx,0,dz,.47,0xc69255,r*1.48,.89,1,.15)
      this.solid.put(this.now,Shape.Skid,x+dx*r*.22,y+.071,z+dz*r*.22,dx,0,dz,1.04,0x4f331d,r*.74,.88)
      // Loose soil rolls out to either side behind the point of the wedge.
      if(this.ctx.quality) this.frontEdge(x,y,z,r,heading,false)
      if (this.ctx.quality) for(let sign=-1;sign<=1;sign+=2) {
        const lateral=sign*r*.62
        this.solid.put(this.now+.036,Shape.Smoke,x-dz*sign*.41,y+.22,z+dx*sign*.41,
          -dx*.77-dz*lateral,.68,-dz*.77+dx*lateral,.46,0xcfab79,1.11,.62,heading+sign,.22)
      }
    }
    const surface=this.deck[Math.floor(x/this.ctx.scale)+W*Math.floor(z/this.ctx.scale)]
    const n=this.count(blast ? 12:6), a0=this.rand()*tau
    for(let i=0;i<n;i++) {
      const angle=heading===undefined ? a0+tau*i/n : heading+3.22*((i+this.rand())/n-.5)
      const dx=cos(angle),dz=sin(angle),d=r*(.61+this.rand()*.51)
      const t=.35+this.rand()*.27
      const chip=surface===1 ? Shape.Splinter:surface===2 ? Shape.Spall:Shape.Shard
      const color=surface===1 ? 0xb57336:surface===2 ? 0xb5a68e:0x886348
      this.solid.put(this.now+.046,Shape.Smoke,x+dx*r*.19,y+.18,z+dz*r*.19,dx*d,.32+this.rand()*.47,dz*d,t,
        surface===2 ? 0xbfb6af:i%3 ? 0xd6b183:0xb29372,blast ? 1.04:.82,surface ? .33:.48,angle,.21)
      if(i%2===0)this.solid.put(this.now,chip,x,y+.35,z,dx*d,-.24,dz*d,t,color,
        .063+this.rand()*.092,1.14,angle,.49+this.rand()*(blast ? 1.09:.48))
    }
  }
  private rune(x:number,y:number,z:number,c:number,r:number,seconds=1.25) {
    this.sparks.put(this.now,Shape.Seal,x,y+.21,z,0,0,0,seconds,c,r,1.04)
    for (let i=this.count(23);i>0;i--) {
      const a=this.rand()*tau, radius=r*(.72+.2*this.rand())
      this.sparks.put(this.now,Shape.Spark,x+cos(a)*radius,y+.2,z+sin(a)*radius,
        .24,2.17+this.rand()*3.7,.41,.75+this.rand()*.58,c,.132,1.41,4.6)
    }
  }
  /** Short condensation ribbons from actual wing tips. A break in sampling
   * resets the anchor so a new dive cannot connect to an earlier flight. */
  wing(tip:Vector3,kind:DragonKind,force:number,dt:number) {
    if(dt<=0 || this.intensity<.2)return
    const {x,y,z}=tip, last=this.tips.get(tip)
    if(!last) {
      this.tips.set(tip,{x,y,z,time:this.now})
      return
    }
    const dx=x-last.x,dy=y-last.y,dz=z-last.z,elapsed=this.now-last.time
    const d2=dx*dx+dy*dy+dz*dz
    if(elapsed>0 && elapsed<.135 && d2<100 && d2>elapsed*elapsed*56 && force>.11 && this.wingBudget>0) {
      this.wingBudget--
      const strength=Math.min(1,Math.sqrt(d2)/(elapsed*32))*force
      this.sparks.put(this.now,Shape.Beam,last.x,last.y,last.z,dx,dy,dz,.145,0xb2e6ff,.039+.062*strength,.39*strength)
      if(this.ctx.quality>1 && strength>.52 && this.rand()<dt*22) {
        this.sparks.put(this.now,Shape.Spark,x,y,z,-dx*.8,-dy*.77,-dz*.8,.21,tint[kind],.044,.77,4.9)
      }
    }
    last.x=x;last.y=y;last.z=z;last.time=this.now
  }
  wind(v:Vector3) {
    const {x,y,z}=v
    const floor=this.ctx.ground(x/this.ctx.scale,z/this.ctx.scale)
    this.pressure(x,floor,z,5.89,0xe7e9d5,false)
    this.sparks.put(this.now,Shape.Wave,x,y-1.34,z,0,0,0,.64,0xa8dcff,4.26,.58)
    for(let i=this.count(17);i>0;i--) {
      const a=tau*this.rand(),dx=cos(a),dz=sin(a)
      this.solid.put(this.now,Shape.Smoke,x+dx,y-1.27,z+dz,dx*3.16,-1.66,dz*3.16,.77,0xdfc7a3,1.07,.47,a)
    }
  }
  charge(mouth:Vector3,kind:DragonKind,force:number,dt:number) {
    const {x,y,z}=mouth, c=tint[kind]
    const n=this.count(Math.min(6,dt*81))
    for (let i=0;i<n;i++) {
      const angle=this.now*15+i*2.4, r=(.69+this.rand()*1.04)*force
      const dx=cos(angle)*r, dy=sin(angle)*r, dz=r*this.scatter()
      this.sparks.put(this.now,Shape.Spark,x+dx,y+dy,z+dz,-dx,-dy,-dz,.082,c,.072*force,1.27,3.3)
    }
    this.sparks.put(this.now,Shape.Focus,x,y,z,0,0,0,.045,c,1.04*force,
      Math.min(1,dt*41)*(this.intensity<.2 ? .32:.88+.18*cos(this.now*31)))
    this.glint(x,y,z,c,3.8*force)
  }
  breath(a:Vector3,b:Vector3,kind:DragonKind,force:number,dt:number,hit=0) {
    if(dt<=0 || this.jetBudget--<=0)return
    const c=tint[kind],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
    const lightning=kind==='loong' || kind==='wyvern'
    const pulse = (hit<0 && hit+dt>=0) || Math.floor(this.now*19)!==Math.floor((this.now-dt)*19)
    if (pulse && this.intensity>.2) this.flash(a.x,a.y,a.z,c,force*1.16,.51)
    if (force<.12) return
    // The core reaches the ground at the simulation hit, while the
    // widening flame shell follows on its own short ballistic trajectory.
    const fire=kind==='drake'||kind==='emperor'
    const release=fire && hit<0
    const reach=release ? 1:Math.min(1,force*1.65,Math.max(.086,1-hit/.46))
    // Once the jaw closes, the last length of burning gas is still
    // travelling toward the surface. Fade and detach at the mouth.
    const tail=release ? Math.min(.89,(1-force)**2*1.28):0
    const pulseWidth=.96+.085*sin(this.now*31)
    const width=(lightning ? .86:2.11)*(.31+.69*reach)*(.51+.49*force)*pulseWidth
    const opacity=Math.min(1,dt*48)*(this.intensity<.2 ? .48:lightning ? .86:1.04)
    this.solid.put(this.now,Shape.Jet,a.x+dx*tail,a.y+dy*tail,a.z+dz*tail,dx*(reach-tail),dy*(reach-tail),dz*(reach-tail),
      Math.max(.033,Math.min(.082,dt*1.46)),c,width,opacity*force,this.now*29%12.566)
    if (pulse && lightning && this.intensity>.2) this.lightning(a.x,a.y,a.z,a.x+dx*reach,a.y+dy*reach,a.z+dz*reach,c,.119)
    const count=Math.min(this.plumeBudget,this.count(Math.min(14,dt*(lightning?68:141))))
    this.plumeBudget-=count
    const span=Math.max(.001,Math.hypot(dx,dz))
    if(fire && hit>0 && hit<.27 && this.intensity>.2) {
      const approach=this.approaches[this.approachIndex++%this.approaches.length]
      approach.at=this.now+hit; approach.x=b.x; approach.z=b.z
      approach.kind=kind; approach.angle=Math.atan2(dz,dx)
      approach.run=span/Math.hypot(dy,span)
    }
    for(let i=count;i>0;i--) {
      const t=tail+this.rand()*.94*(reach-tail), r=.093+1.31*t
      const x=a.x+dx*t+r*this.scatter()*.57, y=a.y+dy*t+r*this.scatter()*.51, z=a.z+dz*t+r*this.scatter()*.57
      const len=Math.min(.53*(1-t),reach-t)
      if (kind==='frost') {
        this.solid.put(this.now,Shape.Crystal,x,y,z,dx*len,dy*len,dz*len,.26,
          i%2 ? ice : 0xdbfcff,.129,1.39,3.59)
        if (i%2) this.mist(x,y,z,.74+r*.49,0xbbecff)
        continue
      }
      // Curls peel off opposite sides of the jet as the hot core expands.
      // They replace some round puffs and stay behind the advancing tip.
      const curl=fire && i%3!==0 ? sin(t*14-this.now*21)*r*.92/span:0
      this.solid.put(this.now,Shape.Flame,x,y,z,dx*len-dz*curl,dy*len,dz*len+dx*curl,.147+this.rand()*.14,
        curl ? 0xff6c19:c,(.32+r)*(lightning ? .66 : curl ? .84:1.13),lightning ? .61 : .94,t*27,curl ? .37:0)
      this.sparks.put(this.now,Shape.Spark,x,y,z,dx*len+this.scatter(),dy*len,dz*len+this.scatter(),.188,
        lightning ? ice : 0xffc756,.091,.87,3.49)
    }
    this.glint(a.x+dx*reach,a.y+dy*reach+1.17,a.z+dz*reach,c,44*force)
  }
  wisp(path:Vector3[],kind:DragonKind,dt:number) {
    for (let i=this.count(dt*53);i>0;i--) {
      const v=path[Math.floor(this.rand()*path.length)]
      this.solid.put(this.now,Shape.Smoke,v.x,v.y-.59,v.z,this.scatter()*1.51,-.43,this.scatter(),
        .82,0xe1f8ff,1.27,.4,this.rand()*tau)
      this.sparks.put(this.now,Shape.Flash,v.x,v.y,v.z,this.scatter(),1.47,this.scatter(),.78,tint[kind],.79,.94)
    }
  }
  echo(s:Strike) { this.echoes.add(s) }
  private projectile(s:Strike) {
    if (s.from===-2 || (s.look in skins && !this.echoes.has(s))) return
    const {scale,ground}=this.ctx
    const p=(this.now-s.launched)/(s.lands-s.launched)
    if (p<0 || p>=1) return
    const c=tint[s.look], y=s.from<0?39:ground(s.x0,s.y0)+6.81
    const x=(s.x0+(s.x-s.x0)*p)*scale, z=(s.y0+(s.y-s.y0)*p)*scale
    const arc=s.from<0 ? 0 : s.look==='meteor' ? 23 : s.look==='bolt'?13:3
    const h=y+(ground(s.x,s.y)+.45-y)*p+4*p*(1-p)*arc
    if (s.look==='flame') {
      // Batteries run before the airborne actors. Reserve some full jets
      // for the dive even when every flame tower fires simultaneously.
      if (this.jetBudget<=5+this.ctx.quality*3) return
      this.breath(from.set(s.x0*scale,y,s.y0*scale),to.set(s.x*scale,ground(s.x,s.y)+.4,s.y*scale),'drake',
        Math.min(1,p*2+.21),this.dt)
      return
    }
    this.solid.put(this.now,Shape.Flame,x,h,z,.1,.72,.1,.39,c,s.look==='meteor'?1.76:.91,1.26,p*11)
    this.flash(x,h,z,c,1.63,Math.min(1,this.dt*16))
    const a=Math.min(p,.11/(s.lands-s.launched))
    this.sparks.put(this.now,Shape.Beam,x,h,z,(s.x0-s.x)*scale*a,
      (y-ground(s.x,s.y)-.45)*a+(4*(p-a)*(1-p+a)-4*p*(1-p))*arc,(s.y0-s.y)*scale*a,
      .16,c,s.look==='meteor'?.46:.2,1.22)
  }
  private event(e: Fx) {
    const {k,a,b,id,side,n}=e
    const {scale,ground}=this.ctx
    const x=e.x*scale,y=ground(e.x,e.y),z=e.y*scale, c=side?0xff6c31:ice
    const accent=side===this.ctx.player ? this.strikeColor : undefined
    switch (k) {
      case 'shot': {
        if (this.troopBudget--<=0) return
        const dx=(a-e.x)*scale,dz=(b-e.y)*scale, d=Math.hypot(dx,dz)
        const high=UNITS[n].armor==='air' ? 4.83 : 1.34
        this.solid.put(this.now,Shape.Arrow,x,y+high,z,dx,ground(a,b)-y+.68-high,dz,arrowTicks(dx,dz)*STEP,
          accent ?? (side ? 0xffba5e:0x9deeff),.077,1,8.8,d*.137)
        break
      }
      case 'blast': if (a<=2 && this.rand()<.39) this.debris(x,y+.63,z,3,1.87); break
      case 'slam': {
        const cell=Math.floor(e.x)+W*Math.floor(e.y)
        if (this.slamBudget<=0 || this.slamTime[cell]>this.now) break
        this.slamBudget--
        this.hitTime[cell]=this.slamTime[cell]=this.now+.22
        const radius=a*scale, tone=accent ?? (side ? 0xffab41:0x9decff)
        const direction=id!=='' && Number.isFinite(+id) && mounted(UNITS[n]) ? +id:undefined
        if (direction===undefined || this.intensity<.2)
          this.sparks.put(this.now,Shape.Wave,x,y+.18,z,0,0,0,.31,tone,radius,this.intensity<.2 ? .32:.83)
        this.pressure(x,y,z,radius,direction===undefined ? 0xe7c591:tone,false,direction)
        if(this.intensity>.2) {
          if(direction===undefined)
            this.sparks.put(this.now,Shape.Focus,x,y+1.04,z,0,.12,0,.126,amber,Math.min(1.36,radius*.41),.71)
          else this.sparks.put(this.now,Shape.Clash,x,y+1.09,z,cos(direction),.27,sin(direction),
            .15,tone,Math.min(1.26,radius*.37),.93,1.92)
          if(direction===undefined) this.debris(x,y+.98,z,7,Math.min(3.2,radius))
          else for(let i=this.count(8);i>0;i--) {
            const a=direction+this.scatter()*.93,d=radius*(.56+.26*this.rand())
            this.sparks.put(this.now,Shape.Spark,x,y+.93,z,cos(a)*d,.42+this.scatter()*.67,sin(a)*d,
              .17+.105*this.rand(),i%3 ? amber:tone,.063,1.34,4.19,.32)
          }
          this.mist(x,y+.21,z,1.43)
        }
        break
      }
      case 'die':
        if (this.defeatColor && side!==this.ctx.player && this.troopBudget-- > 0) {
          this.sparks.put(this.now,Shape.Spark,x,y+.3,z,.1,2.6,.1,.57,this.defeatColor,.173,1.48,5.2)
          if (this.ctx.regalia?.kill?.cut) this.sparks.put(this.now,Shape.Wave,x,y+.16,z,0,0,0,.47,this.defeatColor,1.54,.94)
        }
        if (UNITS[a].blast) this.burst(x,y,z,UNITS[a].blast![1]*scale,0xff5d16)
        else if (this.rand()<.16) this.mist(x,y+.35,z,.67)
        break
      case 'meteor': this.rune(x,y,z,amber,a*scale,1.4); break
      case 'impact': this.impact(x,y,z,a*scale,tint[id] ?? c,id,side)
        if (accent) this.rune(x,y,z,accent,a*scale,.76)
        break
      case 'turret': case 'tower': case 'screen':
        this.lightning(a*scale,ground(a,b)+(k==='tower'?3.34:7.54),b*scale,x,y+.71,z,c,k==='tower'?.066:.116)
        this.burst(x,y,z,k==='tower'?1.35:2.4,c); break
      case 'arc': this.lightning(x,y+1.48,z,a*scale,ground(a,b)+1.48,b*scale,c,.141); break
      case 'raze': case 'ruin': this.wreck(e,x,y,z); break
      case 'mend':
        if (id==='demolish') this.debris(x,y+1.6,z,20,4.8,true)
        else this.rune(x,y,z,0x71fc92,3.4)
        break
      case 'build': case 'upgrade': case 'bastion': case 'art': case 'research':
        this.rune(x,y,z,k==='build' ? c:amber,id==='core'?5.5:4.28)
        this.mist(x,y+.2,z,1.72); break
      case 'heal': case 'rise': this.flash(x,y+1.16,z,0x86ffaa,1.38); break
      case 'zone': this.groundMark(Shape.Scorch,x,y,z,b,0x321922,a*scale,.61); break
      case 'cast':
        if (id==='thunder') {
          this.lightning(x+2,y+25,z+1,x,y+.29,z,ice,.326)
          this.burst(x,y,z,a*scale,c)
        }
        this.rune(x,y,z,c,a?a*scale:5.72); break
      case 'aid': case 'raise': case 'resort': case 'gift': case 'moon': case 'relief': case 'gust': case 'rain':
        this.rune(x,y,z,k==='rain'?0x64ffba:c,k==='gust' || k==='rain'?a*scale:5.83)
        break
    }
  }
  /** Follow the hind-foot cycle used by Army. Only dust from a moving,
   * charging mount can claim this patch of ground for the next few frames. */
  private hoof(i:number,rush:number) {
    const {battle:b,scale,ground}=this.ctx
    if (this.riderGeneration[i]!==b.gen[i]) {
      this.riderGeneration[i]=b.gen[i]
      this.stride[i]=i*.3627+b.gen[i]*.714
    }
    const stride=this.stride[i]
    const speed=Math.hypot(b.x[i]-b.px[i],b.y[i]-b.py[i])/STEP
    const next=this.stride[i]=stride+this.dt*speed*(.48-.129*rush)
    const beat=Math.floor(next*2+.24)
    if (rush<.35 || speed<1 || b.fighting[i] || b.regroup[i] || b.flung[i]>this.now ||
        beat===Math.floor(stride*2+.24)) return false
    const cell=Math.floor(b.x[i])+W*Math.floor(b.y[i])
    if (this.dustTime[cell]>this.now)return false
    this.dustTime[cell]=this.now+.105
    const h=b.heading[i],dx=cos(h),dz=sin(h),foot=beat%2 ? .31:-.31
    const x=b.x[i]*scale-.87*dx+foot*dz,z=b.y[i]*scale-.87*dz-foot*dx
    const y=ground(b.x[i],b.y[i])+.105
    this.solid.put(this.now,Shape.Smoke,x,y,z,-dx*1.46+foot*dz,.39,-dz*1.46-foot*dx,.42,
      0xe1c599,.44+.39*rush,.54,this.rand()*tau,.095)
    if(this.ctx.quality && rush>.68) {
      const deck=this.deck[cell]
      this.solid.put(this.now,deck===1 ? Shape.Splinter:deck===2 ? Shape.Spall:Shape.Shard,x,y,z,
        -dx*1.95+foot*dz,.03,-dz*1.95-foot*dx,.31,deck===2 ? 0xbcb6b1:0x99714d,.072,1.19,h,.29)
      this.solid.put(this.now,Shape.Smoke,x,y,z,-dx*.74+foot*dz*2,.26,-dz*.74-foot*dx*2,.29,0xc29464,.54,.68,h)
      if (rush>.88) {
        if(!deck) this.solid.put(this.now,Shape.Skid,x-dx*.57,y-.041,z-dz*.57,-dx,0,-dz,.75,0x53311d,.77,.79)
        else this.sparks.put(this.now,Shape.Spark,x,y,z,-dx*.86+foot*dz,.13,-dz*.86-foot*dx,
          .16,deck===2 ? 0xffcc76:0xd99f53,.056,.95,3.92,.14)
        this.solid.put(this.now,Shape.Beam,x,y,z,-dx*1.73+foot*dz,.042,-dz*1.73-foot*dx,
          .145,0xffe0ac,.089,.47)
      }
    }
    return true
  }
  private contact(i:number) {
    const {battle:b,scale,ground,camera}=this.ctx, now=this.now
    const def=UNITS[b.type[i]], heavy=!!def.splash, phase=meleePhase(now,i,heavy)
    if (Math.floor(phase-.51+1e-8)===Math.floor(meleePhase(now-this.dt,i,heavy)-.51+1e-8))return false
    const odd=(Math.floor(phase)&1)!==0, rider=mounted(def)
    const ram=def.id==='ram', bash=(def.id==='warden' && odd) || (heavy && !rider)
    const h=b.heading[i],dx=cos(h),dz=sin(h), reach=ram ? 2.54:rider ? 1.59:heavy ? 1.77:1.21
    const x=b.x[i]*scale+dx*reach,z=b.y[i]*scale+dz*reach
    const base=ground(b.x[i],b.y[i]), y=base+(def.armor==='air' ? 5.96:rider ? 1.47:ram ? .98:1.11)
    const cell=Math.floor(x/scale)+W*Math.floor(z/scale)
    if(this.hitTime[cell]>now)return false
    const eye=camera.position, close=(eye.x-x)**2+(eye.z-z)**2+(eye.y-y)**2<44**2
    this.hitTime[cell]=now+(close ? .074:.158)
    const accent=b.side[i]===this.ctx.player ? this.strikeColor : undefined
    const color=accent ?? (b.side[i]?amber:ice)
    if(this.intensity<.2) {
      this.flash(x,y,z,color,.56,.35)
    } else if (ram) {
      this.sparks.put(now,Shape.Shock,x,y,z,dx,0,dz,.25,accent ?? 0xffbc65,1.73,1.01,.84)
      this.solid.put(now,Shape.BowWave,x,base+.106,z,dx,0,dz,.39,0xe2bb7e,2.89,.92,1,.15)
      if(close) for(const side of [-1,1]) {
        this.solid.put(now+.046,Shape.Smoke,x,base+.21,z,dx-dz*side,1.04,dz+dx*side,.46,
          0xdabc91,.89,.59,side,.11)
      }
    } else if (bash) {
      this.sparks.put(now,Shape.Bash,x,y,z,dx*.27,-.14,dz*.27,.184,color,heavy ? 1.42:.84,1.02)
      if(heavy && close)this.pressure(x,base,z,1.86,0xd7bb8c,false)
    } else {
      // Sweep in the actual plane of the overhead cut, side cut, or
      // rising lance. Turning the camera must not reverse the motion.
      const tilt=rider ? .83:odd ? -.31:-.88
      const lateral=-Math.sqrt(1-tilt*tilt)
      this.sparks.put(now,Shape.Cut,x,y,z,dx,tilt,dz,.181,color,rider ? 1.29:1.13,1.23,lateral)
      if(rider && close)this.sparks.put(now,Shape.Beam,x-dx*1.43,y+.15,z-dz*1.43,dx*1.93,.18,dz*1.93,
        .104,color,.117,1.05)
    }
    if(close && this.intensity>.2) {
      if (accent && this.ctx.regalia?.strike?.cut) this.flash(x,y,z,accent,1.13)
      this.sparks.put(now,Shape.Clash,x,y,z,dx,bash ? .16:odd ? -.39:.66,dz,
        .126,accent ?? (bash ? ice:0xffc75a),heavy || ram ? 1.16:.91,.93,1.29)
      for(let n=this.count(heavy || ram ? 6:4);n>0;n--) {
        const parry=bash && n%2===0
        const spread=this.scatter()*(bash ? .73:1.1), kick=(parry ? -1:1)*(.42+this.rand()*.81)
        this.sparks.put(now+(parry ? .036:0),Shape.Spark,x,y,z,dx*kick-dz*spread,
          this.scatter()*.79-(parry ? .72:0),dz*kick+dx*spread,.134+this.rand()*.129,
          parry ? ice:n%2 ? 0xffd45b:0xfff6c9,.047+this.rand()*.03,1.31,parry || rider ? 5.26:3.58,.31)
      }
    }
    return true
  }
  begin(now:number,dt:number) {
    this.now=now
    this.dt=dt
    this.intensity=this.reduced?.matches ? .13 : [.47,.72,1,1.21][this.ctx.quality]
    this.nearest=Infinity
    this.troopBudget=43+this.ctx.quality*45
    this.jetBudget=14+this.ctx.quality*8
    this.plumeBudget=16+this.ctx.quality*12
    this.impactBudget=2+this.ctx.quality
    this.wingBudget=4+this.ctx.quality*3
    this.slamBudget=3+this.ctx.quality*2
    this.masonryBudget=3+this.ctx.quality*2
    this.fireBudget=this.intensity<.2 ? 0:7+this.ctx.quality*6
    if (this.lamp) this.lamp.intensity*=Math.exp(-9*dt)
    const {battle}=this.ctx
    for(const e of battle.fx) this.event(e)
    if (dt>0) for(const s of battle.strikes) this.projectile(s)
  }
  finish() {
    const {battle,scale,ground,quality}=this.ctx, dt=this.dt, now=this.now
    if (dt>0) {
      // Rotate through units under load, so one flank cannot starve all
      // later spawns of their sparks. Leave room for a camera pan or a jump.
      const view=this.ctx.scene.getTransformMatrix().m
      let remaining=9+quality*7, hoofBudget=this.intensity<.2 ? 0:4+quality*3
      let landingBudget=this.intensity<.2 ? 0:3+quality
      let liftBudget=this.intensity<.2 || !quality ? 0:2+quality
      for (let n=0;n<battle.top && remaining>0;n++) {
        if (this.front>=battle.top) this.front=0
        const i=this.front++
        if (!battle.alive[i]) continue
        if (battle.top>256) {
          const x=battle.x[i]*scale,z=battle.y[i]*scale
          const w=view[3]*x+view[11]*z+view[15]
          if (w < -8 || Math.abs(view[0]*x+view[8]*z+view[12])>w*1.17+12 ||
              Math.abs(view[1]*x+view[9]*z+view[13])>w*1.17+23) continue
        }
        // The same airborne clock drives the model. Draw two short cuts
        // of displaced air behind the shoulders, only on the launch frame.
        const start=battle.flung[i]-FLING
        if(liftBudget>0 && start<=now && start>now-dt && now-start<.13) {
          const vx=(battle.x[i]-battle.px[i])*scale,vz=(battle.y[i]-battle.py[i])*scale
          const step=Math.hypot(vx,vz)
          if(step>.36) {
            const x=battle.px[i]*scale,z=battle.py[i]*scale,y=ground(battle.px[i],battle.py[i])
            const reach=Math.min(3.6,step*2.38)
            for(let side=-1;side<=1;side+=2) {
              this.sparks.put(start,Shape.Slipstream,x-vz*side*.33/step,y+.86+side*.17,z+vx*side*.33/step,
                vx*reach/step,1.47+side*.24,vz*reach/step,.19,0xffe1ab,.111,.78,.23)
            }
            liftBudget--
          }
        }
        if(landingBudget>0 && battle.flung[i]>now-dt && battle.flung[i]<=now) {
          const x=battle.x[i]*scale,z=battle.y[i]*scale,y=ground(battle.x[i],battle.y[i])
          this.solid.put(now,Shape.Gust,x,y+.081,z,0,0,0,.21,0xf5d099,1.23,.59)
          const vx=battle.x[i]-battle.px[i], vz=battle.y[i]-battle.py[i], speed=Math.hypot(vx,vz)
          if(speed>.095) {
            const dx=vx/speed,dz=vz/speed
            this.solid.put(now,Shape.Skid,x,y+.057,z,dx,0,dz,.54,0x68472b,.94,.73)
            this.solid.put(now,Shape.Smoke,x,y+.18,z,dx*1.03,.34,dz*1.03,.34,0xdab884,.89,.56,dx,.23)
          }
          this.mist(x,y+.12,z,.82)
          landingBudget--
        }
        if (hoofBudget>0 && mounted(UNITS[battle.type[i]]) && this.hoof(i,battle.rushing[i])) hoofBudget--
        if (battle.fighting[i] && UNITS[battle.type[i]].range<2) {
          if(this.contact(i))remaining--
        } else if (battle.burning[i]>now && this.rand()<dt*9) {
          this.flare(battle.x[i]*scale,ground(battle.x[i],battle.y[i])+.68,battle.y[i]*scale,.56,0xff571b)
          remaining--
        } else if (this.rand()<.48*dt && !battle.fighting[i] && UNITS[battle.type[i]].armor!=='air') {
          this.mist(battle.x[i]*scale,ground(battle.x[i],battle.y[i])+.084,battle.y[i]*scale,.59)
          remaining--
        }
      }
      for (const s of battle.structs) if (s.alive && s.hp<s.max) this.structure(s)
      for (const zone of battle.zones) {
        for(let n=Math.min(this.fireBudget,this.count(23*dt*zone.r));n>0;n--) {
          this.fireBudget--
          const a=tau*this.rand(),r=zone.r*Math.sqrt(this.rand())
          const sx=zone.x+r*cos(a),sy=zone.y+r*sin(a)
          const px=sx*scale, py=ground(sx,sy)+.19, pz=sy*scale
          if(n%3===0) this.flare(px,py,pz,.57+this.rand()*.51,0xff591b)
          else {
            this.solid.put(now,Shape.Flame,px,py,pz,.27,.61,.13,.44,0xff6617,.62,.78,a)
            this.sparks.put(now,Shape.Ember,px,py,pz,.44+this.scatter()*.61,1.47,.43*this.scatter(),
              .71,0xffb73c,.107,1.16,2.21,.36)
          }
        }
        this.glint(zone.x*scale,ground(zone.x,zone.y)+2,zone.y*scale,0xff7722,34)
      }
    }
    this.solid.render(now)
    this.sparks.render(now)
  }
}
