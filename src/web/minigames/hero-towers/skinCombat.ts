import * as THREE from 'three'
import { isLegendary, skinTheme, type Reward } from './rewards'
import type { TowerKind } from './types'
import type { BattleVfx, Spot } from './vfx'
import { SkinMotifs } from './skinMotifs'

const turn = Math.PI * 2
type Armory = Partial<Record<TowerKind, Reward>>

/** Shared by the battlefield and the wardrobe's sparring stand. No simulation units, damage or timers are edited here. */
export class SkinCombat {
  readonly motifs = new SkinMotifs()
  private ribbons = new Set<number>()
  private readonly sample = new THREE.Vector3()
  private budget = 20
  private castBudget = 3
  constructor(private fx: BattleVfx, readonly hero?: Reward, readonly towers: Armory = {}) {
    fx.group.add(this.motifs.group)
  }
  tower(kind?: TowerKind) { return kind && this.towers[kind] }

  /** A skill starts with the caster's silhouette, followed by a themed shape at the target.
   * Range rings, elemental indicators and enemy telegraphs stay with the normal battle renderer. */
  cast(item: Reward, x: number, z: number, radius: number, heading = 0, y = 0) {
    if (this.castBudget < 1 && !item.hero) return
    if (!item.hero) this.castBudget--
    const theme = skinTheme(item), rare = isLegendary(item), [main, edge, lit] = item.colors
    const r = Math.min(rare ? 3 : 2.55, radius)
    const fx = this.fx
    this.motifs.reduced = fx.reduced
    this.motifs.play(theme,rare,'cast',x,y+.14,z,r,heading,item.colors)
    if (fx.reduced) return
    const n = rare ? 5 : 3
    if (theme === 0) {
      // A spinning, expanding corona.
      for (let i=0;i<n;i++) {
        const theta = heading + i*turn/n
        fx.streak(lit,main,.23,.49,(k,v) => {
          const a = theta + k*2.8, reach = r*(.18+.78*k)
          v.set(x+Math.sin(a)*reach,y+.25+.46*Math.sin(Math.PI*k),z+Math.cos(a)*reach)
        }, rare)
      }
    } else if (theme === 1) {
      // A curtain of crystal lances descends point first.
      for (let i=0;i<n+1;i++) {
        const a = heading + i*turn/(n+1), dx = Math.sin(a)*r*.77, dz = Math.cos(a)*r*.77
        fx.streak(lit,main,.22,.4,(k,v)=>v.set(x+dx*(1.3-.3*k),y+.22+(1-k*k)*r*1.52,z+dz*(1.3-.3*k)),true)
      }
      fx.play('shard',{position:[x,y+.4,z],count:n+3,scale:.74,colorStart:edge,colorEnd:main})
    } else if (theme === 2) {
      // Two intersecting lunar orbits.
      for (const side of [-1,1]) fx.streak(lit,main,.19,.67,(k,v)=>{
        const a = side*k*turn + heading, p = Math.sin(a)*r*.94
        v.set(x+p, y+r*(.64+Math.cos(a)*.58), z+side*p*.4+Math.cos(a)*r*.42)
      },true)
    } else if (theme === 3) {
      // Intertwined climbing vines.
      for (let i=0;i<3;i++) fx.streak(edge,main,.17,.65,(k,v)=>{
        const a = k*5+heading+i*turn/3, w = (.92-.51*k)*r
        v.set(x+Math.sin(a)*w,y+.1+k*r,z+Math.cos(a)*w)
      },true)
    } else if (theme === 4) {
      // Petals blossom out from the centre, then fall away.
      for (let i=0;i<5;i++) {
        const a = heading + i*turn/5
        fx.streak(edge,main,.2,.73,(k,v)=>{
          const p = a+k*.75, d = r*(.12+.8*k)
          v.set(x+Math.sin(p)*d,y+.33+Math.sin(k*Math.PI)*r*.94,z+Math.cos(p)*d)
        },true)
      }
    } else {
      // Twin ascending wing tips fold back in towards the crown.
      for (const side of [-1,1]) for (let i=0;i<2;i++) fx.streak(edge,main,.26-i*.09,.59,(k,v)=>{
        const d=side*Math.sin(k*2.14)*r*(.99-i*.26), back = k*k*r*.54
        v.set(x+Math.cos(heading)*d-Math.sin(heading)*back, y+.2+k*k*r*(1.3-i*.34), z-Math.sin(heading)*d-Math.cos(heading)*back)
      },true)
    }
    if (rare) {
      fx.play('ray',{position:[x,y+.58,z],count:11,scale:1.1,colorStart:[lit,edge],colorEnd:main})
      fx.rise(x,z,r*.84,edge,16,r*.62,1.2)
    }
  }

  /** Paired trails are sampled only on visible, moving projectiles. */
  follow(item:Reward, id:number, at:THREE.Vector3, time:number, heading:number, dt:number) {
    if (dt <= 0 || this.fx.reduced || !isLegendary(item)) return
    if (!this.ribbons.has(id) && this.ribbons.size >= 5) return
    this.ribbons.add(id)
    const a = time * 19 + id, d = Math.cos(a)*.22
    this.sample.set(at.x+Math.cos(heading)*d,at.y+.22*Math.sin(a),at.z-Math.sin(heading)*d)
    this.fx.shot('orbit'+id,'orbit',this.sample,item.colors[1],dt)
  }
  land(id:number) { if (this.ribbons.delete(id)) this.fx.landed('orbit'+id) }

  /** Registered once at the real muzzle, not per frame or per victim. */
  fire(item:Reward, from:Spot, heading:number) {
    if (this.budget < 1 && !item.hero) return
    if (!item.hero) this.budget--
    const {x,y,z} = from, rare = isLegendary(item), [tone, edge, lit] = item.colors
    const large = item.tower && ['cannon','rocket','bomb','ballista'].includes(item.tower)
    const size = (large ? 1.08 : .76) * (rare ? 1.18 : 1)
    this.motifs.reduced = this.fx.reduced
    this.motifs.play(skinTheme(item),rare,'shot',x,y,z,size,heading,item.colors)
    if (this.fx.reduced) return
    this.fx.play(large ? 'spark' : 'mote',{position:[x,y,z],direction:[Math.sin(heading),.2,Math.cos(heading)],
      count:rare?9:4, speed:large?[3,6]:[1,3],lifetime:[.15,.34],spread:.55,colorStart:[lit,edge],colorEnd:tone})
  }
  impact(item:Reward, x:number, y:number, z:number, r=.78) {
    if (this.budget < 1 && !item.hero) return
    if (!item.hero) this.budget--
    const rare = isLegendary(item)
    this.motifs.reduced = this.fx.reduced
    this.motifs.play(skinTheme(item),rare,'hit',x,y,z,Math.min(r,1.5),0,item.colors)
    if (this.fx.reduced) return
    const [main,edge,lit] = item.colors
    if (rare) this.fx.play('ray',{position:[x,y,z],count:5,scale:.65,colorStart:edge,colorEnd:main})
    this.fx.play('mote',{position:[x,y,z],size:[.12,.21],count:rare?7:4,speed:[1,3],lifetime:[.18,.52],colorStart:[edge,lit],colorEnd:main})
  }
  slash(item:Reward, at:Spot, heading:number, reach:number, reverse:boolean) {
    if (this.budget < 1 && !item.hero) return
    if (!item.hero) this.budget--
    const {x,y,z} = at, rare = isLegendary(item), [base,metal,light] = item.colors
    this.motifs.reduced = this.fx.reduced
    this.motifs.play(skinTheme(item),rare,'slash',x,y,z,reach,heading,item.colors,reverse)
    if (this.fx.reduced) return
    const arc = reverse ? -2.65 : 2.65
    if (item.hero === 'beastcaller') {
      for (const i of [-1,0,1]) this.fx.slash(x,y+i*.23,z,reach,heading+i*.14,arc,i?metal:light,base,.2)
    } else {
      this.fx.slash(x,y,z,reach,heading,arc,light,base,.19)
      if (rare) this.fx.slash(x,y+.32,z,reach*.86,heading,-arc,metal,base,.27)
    }
  }
  update(dt:number,camera:THREE.Camera) {
    this.budget = Math.min(20,this.budget + dt*46)
    this.castBudget = Math.min(3,this.castBudget + dt*4)
    this.motifs.reduced = this.fx.reduced
    this.motifs.update(dt,camera)
  }
  clear() {
    for (const id of this.ribbons) this.fx.landed('orbit'+id)
    this.ribbons.clear()
    this.budget=20
    this.castBudget=3
    this.motifs.clear()
  }
  dispose() {
    this.clear()
    this.motifs.group.removeFromParent()
    this.motifs.dispose()
  }
}
