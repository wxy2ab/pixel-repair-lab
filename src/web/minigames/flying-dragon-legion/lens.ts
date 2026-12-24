import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { StageContext } from './stage'
import { W, H } from './maps'
import type { Company } from './formations'
import type { Side } from './types'

const clamp = (v:number, a:number, b:number) => Math.min(b, Math.max(a,v))
type Finger = { x:number; y:number; moved:boolean }
export type Selection = { kind:'site'|'struct'|'unit'; id:number; gen?:number }
export type Mode = 'normal' | 'map' | 'clash' | 'dragon' | 'unit' | 'manual' | 'front' | 'formation'
export class Lens {
  mode: Mode = 'normal'
  x = W/2; y = H/2; rise = 0
  private tx = this.x; private ty = this.y; private lift = 0
  private az = 0; private targetAz = 0
  private pitch = 1; private targetPitch = 1
  distance = 65; private radius = 65
  private focus = -1; private generation = 0
  private touches = new Map<number,Finger>()
  private keys = new Set<string>()
  private lastClick = -999
  private lastX = 0; private lastY = 0
  private preview = false
  private clearance = 0
  private company:Readonly<Company> | null=null
  private nextShot = -1
  private mass = new Uint16Array(Math.ceil(W/7)*Math.ceil(H/7))
  private center = Vector3.Zero()
  private cleanup = new AbortController()
  private width = 1; private height = 1; private focal = 1
  aim?: [number,number]
  onPick = (_x:number,_y:number,_double:boolean) => {}
  constructor(private ctx: StageContext, private canvas: HTMLCanvasElement, readonly side:Side, private dragons:Map<number,Vector3>, private opening=false) {
    const signal = this.cleanup.signal
    ctx.camera.fov = .81
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      return {x:e.clientX-r.left,y:e.clientY-r.top, moved:false}
    }
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      this.zoom(Math.exp(clamp(e.deltaY*(e.deltaMode ? .035 : .00135),-.5,.5)))
    },{passive:false,signal})
    canvas.addEventListener('pointerdown',e=>{
      canvas.focus({preventScroll:true})
      canvas.setPointerCapture(e.pointerId)
      this.touches.set(e.pointerId,local(e))
      if (this.touches.size > 1) for(const f of this.touches.values()) f.moved=true
    },{signal})
    canvas.addEventListener('pointermove',e=>{
      const cur = local(e), prev = this.touches.get(e.pointerId)
      this.aim = this.floor(cur.x,cur.y)
      if (!prev) return
      const dx=cur.x-prev.x, dy=cur.y-prev.y
      if (!prev.moved && Math.hypot(dx,dy)<4) return
      cur.moved=true
      if (this.touches.size===2) {
        const other = [...this.touches.values()].find(p=>p!==prev)!
        const ax=prev.x-other.x, ay=prev.y-other.y, bx=cur.x-other.x, by=cur.y-other.y
        this.zoom(Math.max(10,Math.hypot(ax,ay))/Math.max(10,Math.hypot(bx,by)))
        this.orbit(Math.atan2(ax*by-ay*bx,ax*bx+ay*by),dy*.003)
      } else if ((e.buttons&6) || e.shiftKey) this.orbit(-dx*.006,dy*.005)
      else this.pan(-dx,-dy)
      this.touches.set(e.pointerId,cur)
    },{signal})
    canvas.addEventListener('pointerup',e=>{
      const f=this.touches.get(e.pointerId), p=local(e)
      this.touches.delete(e.pointerId)
      if (f && !f.moved && e.button===0) {
        const double=e.timeStamp-this.lastClick<340 && Math.hypot(p.x-this.lastX,p.y-this.lastY)<30
        this.lastClick=double ? -999 : e.timeStamp
        this.lastX=p.x; this.lastY=p.y
        this.onPick(p.x,p.y,double)
      }
    },{signal})
    canvas.addEventListener('lostpointercapture',e=>this.touches.delete(e.pointerId),{signal})
    window.addEventListener('keydown',e=>{
      if (!e.ctrlKey && !e.metaKey && !/SELECT|INPUT/.test((e.target as HTMLElement)?.tagName)) this.keys.add(e.code)
    },{signal})
    window.addEventListener('keyup',e=>this.keys.delete(e.code),{signal})
    window.addEventListener('blur',()=>this.keys.clear(),{signal})
    this.resize()
    this.view('normal')
    this.update(1)
  }
  dispose() { this.cleanup.abort() }
  resize() {
    this.width=this.canvas.clientWidth || 1; this.height=this.canvas.clientHeight || 1
    this.focal=this.height*.5/Math.tan(this.ctx.camera.fov/2)
    if(this.mode==='map'||this.mode==='normal') this.view(this.mode)
  }
  private get far() { return Math.max(W*1.35, W*1.48*this.height/this.width)*this.ctx.scale }
  zoom(factor:number) {
    this.radius=clamp(this.radius*factor,2.3*this.ctx.scale,this.far)
    if (this.mode==='map'||this.mode==='normal'||this.mode==='front') this.mode='manual'
    if (this.mode==='manual') this.targetPitch=clamp(.25+this.radius/this.ctx.scale*.018,.28,1.32)
  }
  orbit(dx:number,dy:number) {
    this.targetAz+=dx; this.targetPitch=clamp(this.targetPitch+dy,.12,1.53)
    if(this.mode==='map'||this.mode==='normal'||this.mode==='front')this.mode='manual'
  }
  private pan(dx:number,dy:number) {
    const m=this.distance/this.focal/this.ctx.scale
    const c=Math.cos(this.az), s=Math.sin(this.az)
    dy/=Math.max(.35,Math.sin(this.pitch))
    this.jump(this.tx+(dx*c+dy*s)*m,this.ty+(dy*c-dx*s)*m)
  }
  jump(x:number,y:number) {
    this.mode='manual'
    this.tx=clamp(x,0,W); this.ty=clamp(y,0,H); this.lift=0
  }
  focusOn(x:number,y:number,size:number,unit?:Selection) {
    this.jump(x,y)
    this.radius=size*this.ctx.scale; this.targetPitch=.38; this.lift=size*.18*this.ctx.scale
    if (unit) { this.mode='unit'; this.focus=unit.id; this.generation=unit.gen! }
  }
  view(mode: 'normal'|'map'|'clash'|'dragon'|'front'|'formation',id?:number) {
    this.preview=false
    this.mode=mode; this.lift=0; this.targetAz=0
    const { battle:b, scale }=this.ctx
    if(mode==='formation') {
      this.company=id===undefined?null:b.formationOf(id)
      this.radius=scale*17.7*Math.max(1,Math.min(1.8,1.42*this.height/this.width))
      this.targetPitch=1.02
      this.targetAz=this.side?.21:-.21
      this.lift=1.1
      this.frameCompany()
    } else if(mode==='front') {
      this.nextShot=-1
      this.frameFront()
    } else if (mode==='normal') {
      this.tx=this.side ? W*.685 : W*.315; this.ty=H*.5
      this.radius=scale*Math.min(71,Math.max(38,54*this.height/this.width))
      this.targetPitch=.91; this.targetAz=this.side ? .16 : -.16
    } else if (mode==='map') {
      this.tx=W/2; this.ty=H*.53
      this.radius=this.far; this.targetPitch=1.48
    } else if(mode==='dragon') {
      this.focus=id ?? [...this.dragons.keys()].find(k=>b.structById(k)?.side===this.side) ?? this.dragons.keys().next().value ?? -1
      this.radius=scale*9.5; this.targetPitch=.42; this.targetAz=this.side ? -.75 : .75
    } else {
      this.tx=b.front; this.ty=this.y
      // Dense lines need a steeper angle so the nearest crests do not hide the opposing ranks.
      const depth=clamp((b.sides[0].count+b.sides[1].count-650)/1700,0,1)
      this.radius=scale*(9+depth*3); this.targetPitch=.32+.26*depth; this.targetAz=this.side ? .42 : -.42
    }
  }
  /** Stay with the surviving members even when the selected rider falls.
   * Reacquire only after the last one goes down, avoiding jumps between lanes. */
  private frameCompany() {
    const b=this.ctx.battle
    let c=this.company
    if(!c || !c.members.some(i=>b.alive[i]&&b.formationOf(i)===c)){
      let best=-Infinity
      c=null
      for(let i=0;i<b.top;i++) {
        if(!b.alive[i] || b.side[i]!==this.side)continue
        const team=b.formationOf(i)
        if(!team)continue
        const distance=Math.hypot(b.x[i]-this.tx,b.y[i]-this.ty)
        const score=(b.flank[i]?15:0)+b.rushing[i]*8+b.fighting[i]*4+
          (team.drill==='wedge'?5:0)-Math.abs(b.x[i]-b.front)-.24*distance
        if(score>best){best=score;c=team}
      }
      this.company=c
    }
    if(!c)return
    let x=0,z=0,n=0,engaged=0
    for(const j of c.members)if(b.alive[j] && b.formationOf(j)===c){
      x+=b.x[j];z+=b.y[j];n++;engaged+=b.fighting[j]
    }
    if(!n)return
    // Leave space ahead for the opposing line, then centre on contact.
    const lead=(c.drill==='volley'?3.5:2.55)*(1-.8*engaged/n)
    this.tx=x/n+(c.side?-lead:lead)
    this.ty=z/n
  }
  /** A low camera beside the road. Sample fighting density a few times per second
   * and favour the current group to avoid ping-ponging between distant fronts. */
  private frameFront() {
    const { battle:b,scale,ground }=this.ctx
    const clock=b.time
    const bridge=b.field.bridges[1]
    if(b.config.map==='bridges' && bridge && clock<5.4 && this.opening) {
      const [x,z]=bridge.at
      // Follow the shield line from the near end of the bridge, then look
      // diagonally over it to separate the two dives against the gate.
      const t=clamp((clock-1.47)/1.39,0,1), spread=t*t*(3-2*t)
      // Hold over the bridge mouth as the red drake banks across the road.
      // On a taller viewport, pull back along the road to miss the treetops.
      const wide=clamp(1.56*this.height/this.width,1,1.6+.8*spread)
      this.tx=x-8.25+Math.min(clock,2.8)*4.08-spread*.68
      this.ty=z-1.5*spread
      this.lift=1.3+spread*5.54-ground(this.tx,this.ty)
      this.radius=scale*(6.9+2.9*spread)*wide
      this.targetPitch=.17-(.236-.26*(wide-1))*spread
      this.targetAz=.38-(.38+.68/wide)*spread
      return
    }
    if(clock<this.nextShot)return
    this.nextShot=clock+.35
    const columns=Math.ceil(W/7)
    this.mass.fill(0)
    for(let i=0;i<b.top;i++) if(b.alive[i])
      this.mass[Math.floor(b.x[i]/7)+columns*Math.floor(b.y[i]/7)]+=b.fighting[i]?12:1
    let best=0,center=-1
    for(let i=0;i<this.mass.length;i++)if(this.mass[i]) {
      const x=(i%columns+.5)*7,z=(Math.floor(i/columns)+.5)*7
      const score=this.mass[i]*(Math.hypot(x-this.tx,z-this.ty)<7?1.8:1)/(1+Math.abs(x-b.front)*.04)
      if(score>best) { best=score;center=i }
    }
    if(center<0)return
    const x=(center%columns+.5)*7, z=(Math.floor(center/columns)+.5)*7
    let n=0,sx=0,sz=0
    for(let i=0;i<b.top;i++) if(b.alive[i] && (b.x[i]-x)**2+(b.y[i]-z)**2<36) {
      const weight=b.fighting[i]?12:1
      sx+=b.x[i]*weight;sz+=b.y[i]*weight;n+=weight
    }
    this.tx=n?sx/n:x; this.ty=n?sz/n:z
    const wide=this.mass[center]>600
    this.lift=wide?1.9:1.25
    this.radius=scale*(wide?13:8.3)
    this.targetAz=.47*Math.sin(clock*.31)
    this.targetPitch=wide?.36:.19
    // Track a siege diagonally from the approaching army's side. Keep a
    // little clearance after a breach, while the two ranks pass the gate.
    let nearest=36
    for (const s of b.structs) if (s.wall && s.alive) {
      const d=(this.tx-s.x)**2+(this.ty-s.y)**2
      if(d>=nearest)continue
      nearest=d
      const behind=this.tx>s.x+1.6
      this.targetAz=(behind?1:-1)*(.73+.1*Math.sin(clock*.31))
      this.targetPitch=wide?.54:.34
    }
    // Keep the line of sight clear when the camera passes behind a ridge.
    for(let i=2;i<9;i++) {
      const height=ground(clamp(this.tx+i*Math.sin(this.targetAz),0,W),clamp(this.ty+i*Math.cos(this.targetAz),0,H))
      this.targetPitch=Math.max(this.targetPitch,Math.atan2(height-ground(this.tx,this.ty),i*scale)+.12)
    }
  }
  /** The opening shot yields as soon as the player moves the camera. */
  openingShot() {
    if(!this.opening || this.mode!=='normal' || matchMedia('(prefers-reduced-motion: reduce)').matches)return
    this.view('front')
    this.preview=true
  }
  update(dt:number) {
    const {battle:b,camera,scale,ground}=this.ctx
    const axis=(a:string,c:string)=>Number(this.keys.has('Key'+a))-Number(this.keys.has('Key'+c))
    const dx=axis('D','A'), dy=axis('S','W'), spin=axis('E','Q'), tilt=axis('R','T')
    if(dx||dy) this.pan(dx*dt*this.height*.68,dy*dt*this.height*.68)
    if(spin||tilt)this.orbit(spin*dt*1.45,tilt*dt)
    if(this.preview && this.mode==='front' && b.time>=6.4)this.view('normal')
    if(this.mode==='formation') this.frameCompany()
    else if(this.mode==='front') this.frameFront()
    else if(this.mode==='dragon') {
      const dragon=this.dragons.get(this.focus)
      if(dragon) {
        this.tx=dragon.x/scale; this.ty=dragon.z/scale
        this.lift=dragon.y-ground(this.tx,this.ty)
      } else this.mode='manual'
    } else if(this.mode==='unit') {
      if (b.alive[this.focus] && b.gen[this.focus]===this.generation) {
        this.tx=b.x[this.focus]; this.ty=b.y[this.focus]
      } else this.mode='clash'
    } else if(this.mode==='clash') {
      // Stay with one engagement until it breaks up, then move to the next.
      let score=-Infinity, next=-1
      for(let i=0;i<b.top;i++) if(b.alive[i]) {
        const d=(b.x[i]-this.tx)**2+(b.y[i]-this.ty)**2
        const v=(b.fighting[i]?150:0) - Math.sqrt(d)*1.7 - Math.abs(b.x[i]-b.front)
        if(v>score) {score=v;next=i}
      }
      if(next>=0) { this.tx=b.x[next]; this.ty=b.y[next]; this.lift=.64*scale }
    }
    const k=1-Math.exp(-dt*(this.mode==='front'?5:10)), track=this.mode==='clash'?1-Math.exp(-dt*3):k
    const direct=this.mode==='dragon'?1-Math.exp(-dt*26):track
    this.x+=(this.tx-this.x)*direct;this.y+=(this.ty-this.y)*direct
    this.rise+=((ground(this.x,this.y)+this.lift)-this.rise)*direct
    this.az+=(this.targetAz-this.az)*k;this.pitch+=(this.targetPitch-this.pitch)*k
    this.distance+=(this.radius-this.distance)*k
    // A clear camera position alone is insufficient: a crest can lie between
    // the eye and its target. Raise the sightline immediately, ease it back down.
    const ux=Math.sin(this.az), uz=Math.cos(this.az)
    let obstruction=-.1
    if(this.pitch<.95 && this.distance<scale*34) {
      const reach=this.distance*Math.cos(this.pitch)/scale
      for(let i=1;i<=14;i++) {
        const along=reach*i/14
        const x=this.x+along*ux, z=this.y+along*uz
        let h=ground(clamp(x,0,W),clamp(z,0,H))
        for(const hill of b.field.hills) {
          if(hill.kind==='lake'||hill.kind==='oasis')continue
          const r=hill.r, d=Math.hypot(x-hill.at[0],z-hill.at[1])
          if(d<r) h+=scale*Math.min(2.4,(r-d)*2)
        }
        obstruction=Math.max(obstruction,Math.atan2(h+Math.min(1.2,along*.36)-this.rise,along*scale))
      }
    }
    this.clearance=Math.max(obstruction,this.clearance+(obstruction-this.clearance)*k*.55)
    const angle=Math.max(this.pitch,this.clearance)
    const d=Math.cos(angle)*this.distance
    this.center.set(this.x*scale,this.rise,this.y*scale)
    const x=this.center.x+ux*d,z=this.center.z+uz*d
    camera.position.set(x,Math.max(ground(clamp(x/scale,0,W),clamp(z/scale,0,H))+1.5,this.rise+this.distance*Math.sin(angle)),z)
    camera.setTarget(this.center)
    camera.getViewMatrix(true)
  }
  /** Coefficients from the live view also cover the extra pitch over a cliff. */
  project(x:number,y:number,h:number) {
    const {scale,camera}=this.ctx, m=camera.getViewMatrix().m
    x*=scale;y*=scale
    const depth=-(x*m[2]+h*m[6]+y*m[10]+m[14])
    const k=this.focal/depth
    return {x:this.width/2+(x*m[0]+h*m[4]+y*m[8]+m[12])*k,y:this.height/2-(x*m[1]+h*m[5]+y*m[9]+m[13])*k,k}
  }
  floor(px:number,py:number):[number,number] {
    const {camera,scale,ground}=this.ctx,m=camera.getViewMatrix().m, p=camera.position
    const u=(px-this.width/2)/this.focal, v=(this.height/2-py)/this.focal
    const dx=m[0]*u+m[1]*v-m[2], dy=Math.min(-.015,m[4]*u+m[5]*v-m[6]), dz=m[8]*u+m[9]*v-m[10]
    let x=0,y=0,h=0
    for(let i=0;i<4;i++){
      const t=(h-p.y)/dy
      x=clamp((p.x+t*dx)/scale,0,W);y=clamp((p.z+t*dz)/scale,0,H)
      h=ground(x,y)
    }
    return [x,y]
  }
}
