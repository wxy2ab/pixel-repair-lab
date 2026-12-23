import { Vector3 } from 'three'
import type { GameEvent } from './engine'
import { isLegendary, type Reward } from './rewards'
import type { BattleVfx, Spot } from './vfx'

const turn = 2*Math.PI
// Level one and non-tower projectiles retain their normal appearance.
const rank = (level = 1) => level >= 4 ? 3 : level >= 3 ? 2 : level >= 2 ? 1 : 0
const sizes = [1,1.10,1.22,1.36]
export const towerShotScale = (level=1) => level>=5 ? 1.45 : sizes[rank(level)]
const star = [[1,0,0],[-1,0,0],[0,.2,-1],[0,-.2,1]] as const

const spell = (style:string) => style==='magic' || style==='element' || style==='boneBolt'
const shell = (style:string) => style==='cannon' || style==='bomb' || style==='rocket' || style==='balloon'
const colors:Record<string,string> = {
  arrow:'#ffb23d', elfArrow:'#87e750', bolt:'#75bfff', magic:'#ae5dff', boneBolt:'#4be982',
  cannon:'#ff9236', bomb:'#ff6032', balloon:'#ff82c1', rocket:'#ff733d', flame:'#ff531e',
  lightning:'#60caff', poison:'#7de436', roots:'#8cd94b', frostnova:'#5acbff', darkblast:'#864bff',
  arcane:'#9a69ff', portal:'#cf69ff', earthspike:'#ea9849', quake:'#ebae57', overdrive:'#ff875c',
}
// Keep an elemental shot's gameplay colour even when it carries a skin's trim.
const tone = (style:string, skin?:Reward, tint?:string|null) =>
  (style==='element' && tint) || skin?.colors[0] || tint || colors[style] || '#ffc65c'

interface Wake {
  at:Vector3
  distance:number
  phase:number
  trail?:string
}

/** Cosmetic accents on top of the ordinary tower attacks. All batches and ribbons belong
 * to BattleVfx. Separate allowances prevent a stream of arrows from consuming the budget
 * for hits or for the longer strokes used by spells. */
export class TowerPower {
  private bursts = 20
  private strokes = 5
  private flecks = 24
  private launches = 4
  private glints = 4
  private readonly flying = new Map<number,Wake>()
  private readonly spare:Wake[] = Array.from({length:16},()=>({at:new Vector3(), distance:0, phase:0}))
  private readonly sample = new Vector3()
  private trails = 0

  constructor(private readonly fx:BattleVfx) {}

  update(dt:number) {
    if (dt<=0) return
    this.bursts = Math.min(20,this.bursts + dt*44)
    this.strokes = Math.min(5,this.strokes + dt*8)
    this.flecks = Math.min(24,this.flecks + dt*90)
    this.launches = Math.min(4,this.launches + dt*10)
    this.glints = Math.min(4,this.glints + dt*10)
    if (this.fx.reduced && this.flying.size) this.clear()
  }
  land(id:number) {
    const wake = this.flying.get(id)
    if (!wake) return
    if (wake.trail) {
      this.fx.landed(wake.trail)
      wake.trail = undefined
      this.trails--
    }
    this.flying.delete(id)
    this.spare.push(wake)
  }
  clear() {
    for (const id of this.flying.keys()) this.land(id)
    this.bursts = 20
    this.strokes = 5
    this.flecks = 24
    this.launches = 4
    this.glints = 4
  }
  dispose() { this.clear() }

  /** Sample where the mesh really was, including its correction for a large boss.
   * Distance controls the spacing, so extra display frames don't shed more particles. */
  follow(id:number, style:string, at:Vector3, level:number|undefined, heading:number, dt:number, skin?:Reward, tint?:string|null) {
    const n = rank(level)
    if (!n || dt<=0 || this.fx.reduced) return
    let wake = this.flying.get(id)
    if (!wake) {
      wake = this.spare.pop()
      if (!wake) return
      wake.at.copy(at)
      wake.distance = 0
      wake.phase = id
      this.flying.set(id,wake)
      // Legendary weapons already have an orbit of their own.
      if (n===3 && this.trails<4 && this.launches>=1 && !(skin && isLegendary(skin))) {
        wake.trail = 'power'+id
        this.trails++
        this.launches--
      }
    } else {
      const moved = at.distanceTo(wake.at)
      if (moved<.001) return
      wake.at.copy(at)
      wake.phase += moved*2
      wake.distance += moved
    }
    const stride = 1.36-.25*n
    if (!wake.trail && wake.distance<stride) return
    const color = tone(style,skin,tint), edge = skin?.colors[1] ?? color
    const magic = spell(style), heavy = shell(style)
    const dx = Math.cos(heading), dz = -Math.sin(heading)
    if (wake.trail) {
      // An orbit around a spell, a hot filament beneath a shell, a straight quill over an arrow.
      const d = magic ? .4*Math.cos(wake.phase) : 0
      const h = magic ? .4*Math.sin(wake.phase) : heavy ? -.33 : .24
      this.sample.set(at.x+d*dx, at.y+h, at.z+d*dz)
      // Particles are metered separately below. The zero interval only pushes the ribbon.
      this.fx.shot(wake.trail,'power',this.sample,heavy && !skin ? '#ef3218' : edge,0)
    }
    if (wake.distance<stride) return
    wake.distance %= stride
    const cost = n>1 && !heavy ? 2 : 1
    if (this.flecks<cost) return
    this.flecks -= cost
    if (heavy) {
      this.fx.play('flame',{position:at,count:1,size:[.14+.1*n,.26+.12*n],speed:[.2,.5],lifetime:[.15,.26],
        colorStart:skin?.colors[2] ?? '#ffb242',colorEnd:skin ? color : '#e93f0b'})
    } else if (magic) {
      this.fx.play('mote',{position:at,count:cost,size:[.13,.18+.055*n],speed:[.7,1.8],lifetime:[.18,.33],
        colorStart:[edge,'#ffffff'],colorEnd:color})
    } else {
      // Feather barbs peel away from both sides of the shaft.
      for (let i=0;i<cost;i++) {
        const side = i ? -1 : 1
        this.fx.play('ray',{position:at,count:1,direction:[dx*side+dz,.12,dz*side-dx],spread:.08,
          speed:[3.8,5.1],lifetime:[.13,.22],size:[.08,.10+.015*n],colorStart:edge,colorEnd:color})
      }
    }
  }

  private admit(level:number|undefined, at:{x:number; y?:number; z:number}) {
    const n = rank(level)
    if (!n || this.fx.reduced || this.bursts<1) return 0
    this.bursts--
    // Specialisation is displayed as a fifth tier. One gold four-point glint marks
    // the promotion without thickening all the trails or replacing elemental colours.
    if (level && level>=5 && this.glints>=1) {
      this.glints--
      const position = [at.x,at.y ?? .78,at.z] as const
      for (const direction of star) this.fx.play('ray',{position,direction,spread:.025,count:1,
        speed:7,size:.15,lifetime:.23,colorStart:'#fff5af',colorEnd:'#f39111'})
    }
    return n
  }
  private stroke(color:string, end:string, width:number, duration:number, path:(k:number,out:Vector3)=>void) {
    if (this.strokes<1) return
    this.strokes--
    this.fx.streak(color,end,width,duration,path)
  }

  event(ev:GameEvent, level:number|undefined, skin?:Reward) {
    switch (ev.t) {
      case 'shot': {
        const n = this.admit(level,ev)
        if (!n) return
        const color = tone(ev.style,skin,ev.color), edge = skin?.colors[1] ?? '#fff7c2'
        const dx = ev.tx-ev.x, dy = ev.ty-ev.y, dz = ev.tz-ev.z
        const length = Math.hypot(dx,dy,dz) || 1
        const flame = ev.style==='flame', heavy = shell(ev.style)
        this.fx.play(heavy ? 'spark' : 'ray',{position:ev,count:2*n,direction:[dx,dy,dz],spread:heavy ? .52 : .21,
          speed:flame ? [length*2.5,length*3.4] : [4,8], lifetime:[.14,.28],size:[.09,.13+.02*n],
          colorStart:[edge,skin?.colors[2] ?? color],colorEnd:color})
        if (flame && n>1) {
          // The two jets braid together and meet at the target, never extending past it.
          for (let i=0;i<n-1;i++) this.stroke(edge,color,.17+.05*n,.27,(k,v)=>{
            const a = k*turn+i*Math.PI, w = .38*Math.sin(k*Math.PI)
            const d = w*Math.cos(a)/length
            v.set(ev.x+dx*k+dz*d,ev.y+dy*k+Math.sin(a)*w,ev.z+dz*k-dx*d)
          })
        } else if (heavy && n===3) {
          for (const side of [-1,1]) this.fx.play('fire',{position:ev,direction:[dz*side,.5,-dx*side],count:2,
            speed:[2,4],lifetime:[.12,.19],size:[.18,.4],colorStart:edge,colorEnd:color})
        }
        break
      }
      case 'impact': {
        if (spell(ev.style) || ev.style==='arrows') {
          this.hit(ev.style,{x:ev.x,y:.65,z:ev.z},level,skin,ev.color)
          return
        }
        const n = this.admit(level,ev)
        if (n) this.blast(ev.x,.25,ev.z,ev.r,n,tone(ev.style,skin,ev.color),skin?.colors[1])
        break
      }
      case 'chain': {
        if (ev.pts.length<2) return
        const n = this.admit(level,ev.pts[ev.pts.length-1])
        if (!n) return
        const color = ev.towerKind==='elemental' ? ev.color : skin?.colors[0] ?? ev.color
        const edge = skin?.colors[1] ?? '#ebffff'
        // Follow the existing arc in sequence. Don't add links to unaffected enemies.
        const links = Math.min(ev.pts.length-1,5)
        for (let i=1;i<=links;i++) this.fx.play('spark',{position:ev.pts[i],count:n+1,speed:[2,4],
          lifetime:[.15,.25],colorStart:edge,colorEnd:color})
        for (let i=0;i<n-1;i++) this.stroke(edge,color,.14+.03*n,.12+.04*links,(k,v)=>{
          const segment = Math.min(links-1,Math.floor(k*links)), f = k*links-segment
          const a = ev.pts[segment], b = ev.pts[segment+1]
          const fork = (i ? -1 : 1)*Math.sin(Math.PI*f)*(.38+.16*Math.sin(f*18))
          v.set(a.x+(b.x-a.x)*f+fork,a.y+(b.y-a.y)*f+Math.abs(fork),a.z+(b.z-a.z)*f-fork*.6)
        })
        break
      }
      case 'bind': {
        const n = this.admit(level,ev.from)
        if (!n) return
        const color = skin?.colors[0] ?? ev.color, edge = skin?.colors[1] ?? '#ddff85'
        for (let i=0;i<Math.min(ev.to.length,4);i++) {
          const p = ev.to[i]
          this.fx.play('mote',{position:p,count:n+1,speed:[1,2],colorStart:edge,colorEnd:color})
          if (i<n-1) this.helix(p.x,.13,p.z,.68,Math.max(1.5,p.y+.65),n-1,color,edge)
        }
        break
      }
      case 'pulse': {
        const n = this.admit(level,{x:ev.x,z:ev.z+ev.r*.64})
        if (n) this.quake(ev.x,ev.z,ev.r,n,skin?.colors[0] ?? ev.color,skin?.colors[1])
        break
      }
      case 'fx': {
        if (!ev.towerKind) return
        const n = this.admit(level,ev)
        if (!n) return
        const {x,z,y=0,r=1,name} = ev
        const color = tone(name,skin,ev.color), edge = skin?.colors[1] ?? '#fff7cc'
        if (name==='quake' || name==='earthspike') this.quake(x,z,r,n,color,edge)
        else if (name==='impact') this.blast(x,y+.2,z,r,n,color,edge)
        else if (name==='meteor' || name==='arrows' || name==='blast' || name==='flamepillar') {
          // Rain abilities have a separate impact event half a second later.
          this.fx.rise(x,z,r,color,3*n,r*.76,1.2)
        } else {
          this.fx.play(name==='frostnova' ? 'shard' : 'ray',{position:[x,y+.55,z],count:n*3,
            direction:[0,1,0],spread:1.1,colorStart:[edge,color],colorEnd:color})
          this.helix(x,y+.12,z,Math.min(1.5,r*.85),name==='lightning' ? 3.2 : 2.1,n-1,color,edge)
        }
        break
      }
    }
  }

  /** Contact for a homing projectile without splash damage, or each pierced enemy. */
  hit(style:string, at:Spot, level:number|undefined, skin?:Reward, tint?:string|null) {
    const n = this.admit(level,at)
    if (!n) return
    const {x,y,z} = at, color = tone(style,skin,tint), edge = skin?.colors[1] ?? '#fffbd4'
    if (spell(style)) {
      this.fx.play('shard',{position:at,count:2*n,scale:.56+.12*n,speed:[2,4.5],lifetime:[.24,.42],
        colorStart:[color,edge],colorEnd:color})
      if (n===3) this.helix(x,Math.max(.08,y-.45),z,.71,1.53,2,color,edge)
    } else {
      this.fx.play('ray',{position:at,count:2*n+1,colorStart:[edge,color],colorEnd:color})
      if (n===3) for (const side of [-1,1]) this.stroke(edge,color,.15,.15,(k,v)=>{
        const d = (k-.5)*(style==='bolt' ? 2.1 : 1.44)
        v.set(x+d,y+side*d,z-side*d*.43)
      })
    }
  }

  melee(level:number|undefined, at:Spot, from:number, skin?:Reward) {
    const n = this.admit(level,at)
    if (!n) return
    const {x,y,z} = at, dx = Math.sin(from), dz = Math.cos(from)
    const color = skin?.colors[0] ?? '#ed8a30', edge = skin?.colors[1] ?? '#fff3bf'
    this.fx.play('spark',{position:at,direction:[dx,.8,dz],spread:.64,count:2*n,
      speed:[3,5+n],size:[.1,.14],colorStart:edge,colorEnd:color})
    // Slanted cuts pass through the contact point. The fourth level leaves a second backhand.
    for (let i=0;i<n-1;i++) this.stroke(edge,color,.16+n*.025,.14+i*.08,(k,v)=>{
      const d = (k-.5)*1.86, inset = d*d*.43
      v.set(x+dz*d+dx*inset,Math.max(.1,y+(i ? -.62 : .62)*d),z-dx*d+dz*inset)
    })
  }

  private helix(x:number,y:number,z:number,r:number,h:number,arms:number,color:string,edge:string) {
    for (let i=0;i<arms;i++) this.stroke(edge,color,.185,.32,(k,v)=>{
      const a = i*Math.PI+turn*k, d = r*(1-.74*k)
      v.set(x+Math.sin(a)*d,y+h*k,z+Math.cos(a)*d)
    })
  }

  private blast(x:number,y:number,z:number,r:number,n:number,color:string,edge='#fff19b') {
    // Incandescent fragments leave the existing fireball on parabolic paths.
    const radius = Math.min(3,r)
    this.fx.play('spark',{position:[x,y+.43,z],direction:[0,1,0],spread:1.1,count:4*n,
      speed:[4,5+n],size:[.12,.19],colorStart:[edge,color],colorEnd:color})
    if (n>1) for (let i=0;i<n;i++) {
      const a = (i+.1)*turn/n
      this.stroke(edge,color,.14+n*.035,.34+i*.04,(k,v)=>{
        const d = radius*(.1+.86*k)
        v.set(x+Math.cos(a)*d,y+(4.5+radius*1.5)*k*(1-k),z+Math.sin(a)*d)
      })
    }
  }

  private quake(x:number,z:number,r:number,n:number,color:string,edge='#fff1a2') {
    // Broken spokes run along the floor, inside the ordinary radius indicator.
    for (let i=0;i<2+n;i++) {
      const a = (i+.33)*turn/(2+n), dx = Math.sin(a), dz = Math.cos(a)
      this.fx.play('spark',{position:[x+dx*r*.5,.24,z+dz*r*.5],count:n+1,
        direction:[dx,.75,dz],spread:.36,speed:[2,4],colorStart:edge,colorEnd:color})
      if (n>1) this.stroke(edge,color,.14+.05*n,.27,(k,v)=>{
        const d = r*(.17+.78*k), crack = Math.sin(k*21)*.14
        v.set(x+dx*d+dz*crack,.15+.1*Math.sin(k*Math.PI),z+dz*d-dx*crack)
      })
    }
  }
}
