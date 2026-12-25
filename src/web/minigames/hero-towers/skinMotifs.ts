import * as THREE from 'three'
import { LAID } from './laid'
import { makeMotif, type MotifKind } from './skinMotifArt'

type Art = ReturnType<typeof makeMotif>
type Palette = readonly [string,string,string]

const shapes = (kind: MotifKind) => Array.from({length:6}, (_,theme)=>makeMotif(theme,kind))
const motifs = {cast:shapes('cast'), hit:shapes('hit'), slash:shapes('slash'), shot:shapes('shot')}
const duration = {cast:.96, hit:.27, slash:.31, shot:.22}
const casts = 4, bursts = 16
const maxVertices = (...art:Art[]) => Math.max(...art.map(p => (p.floor.length+p.crest.length+p.gold.length)/5))
const capacity = casts * maxVertices(...motifs.cast) + bursts * maxVertices(...motifs.hit,...motifs.slash,...motifs.shot)
const palette = (colors: Palette) => {
  const dye = new THREE.Color(colors[0]), metal = new THREE.Color(colors[1]), glow = new THREE.Color(colors[2])
  // The dark side of each facet reads against snow. A pale edge also picks out a dark costume on lava.
  return [dye.clone().multiplyScalar(.14), dye, metal, glow, new THREE.Color('#fffdf5'), new THREE.Color('#ffb72e')]
}
interface Active {
  kind: MotifKind
  art: Art
  elite: boolean
  tint: THREE.Color[]
  x: number; y: number; z: number
  radius: number; heading: number
  reverse: boolean
  age: number
}

/** The entire army shares a single transient triangle buffer. Stamps have no collision, RNG or timing hooks into combat. */
export class SkinMotifs {
  readonly group = new THREE.Group()
  reduced = false
  private readonly position = new THREE.BufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage)
  private readonly color = new THREE.BufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage)
  private readonly mesh: THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>
  private readonly tint = new WeakMap<Palette,THREE.Color[]>()
  private readonly pool: Active[] = Array.from({length:casts+bursts},()=>({
    kind:'cast', art:motifs.cast[0], elite:false, tint:[], x:0, y:0, z:0, radius:0, heading:0, age:-1, reverse:false,
  }))
  private count = 0

  constructor() {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position',this.position)
    geometry.setAttribute('color',this.color)
    geometry.setDrawRange(0,0)
    const material = new THREE.MeshBasicMaterial({
      vertexColors:true, side:THREE.DoubleSide, ...LAID, toneMapped:false,
    })
    material.forceSinglePass = true
    const mesh = this.mesh = new THREE.Mesh(geometry,material)
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.renderOrder = 6
    mesh.name = 'skin-motifs'
    this.group.add(mesh)
  }

  play(theme:number, legendary:boolean, kind:MotifKind, x:number, y:number, z:number, radius:number, heading:number, colors:Palette, reverse=false) {
    const art = motifs[kind][theme]
    if (!art || !(radius > 0)) return
    // Reserve the front of the pool for long casts. A dense volley cannot erase a spell in progress.
    const begin = kind==='cast' ? 0 : casts
    const end = kind==='cast' ? casts : this.pool.length
    let slot = this.pool[begin]
    for (let i=begin;i<end;i++) {
      const item = this.pool[i]
      if (item.age < 0) { slot=item; continue }
      if (kind==='hit' && item.kind===kind && item.age<.08 && (x-item.x)**2+(z-item.z)**2+(y-item.y)**2<.64) return
      if (slot.age >= 0 && item.age/duration[item.kind] > slot.age/duration[slot.kind]) slot=item
    }
    if (slot.age >= 0 && kind!=='cast' && slot.age < duration[slot.kind]*.58) return
    let tint = this.tint.get(colors)
    if (!tint) this.tint.set(colors, tint=palette(colors))
    slot.x=x; slot.y=y; slot.z=z
    slot.heading=heading; slot.radius=radius; slot.elite=legendary
    slot.reverse=reverse
    slot.art=art; slot.kind=kind; slot.tint=tint; slot.age=0
  }

  private layer(m:Active, part:Float32Array, yaw:number, spread:number, height:number, lift:number,
                opacity:number, camera:THREE.Camera) {
    const c = Math.cos(yaw)*m.radius*spread, s = Math.sin(yaw)*m.radius*spread
    const matrix = m.kind==='hit' ? camera.matrixWorld.elements : null
    const pos = this.position.array, tint = this.color.array
    let n = this.count
    for (let i=0;i<part.length;i+=5) {
      const x = part[i]*c + part[i+2]*s
      const y = (part[i+1]*height + lift)*m.radius
      const z = part[i+2]*c - part[i]*s
      // Impacts face the camera, including those above flyers. Other effects turn around world Y.
      if (matrix) {
        pos[3*n] = m.x + matrix[0]*x + matrix[4]*z + matrix[8]*y
        pos[3*n+1] = m.y + matrix[1]*x + matrix[5]*z + matrix[9]*y
        pos[3*n+2] = m.z + matrix[2]*x + matrix[6]*z + matrix[10]*y
      } else {
        pos[3*n]=m.x+x; pos[3*n+1]=m.y+y; pos[3*n+2]=m.z+z
      }
      const color = m.tint[part[i+3]]
      tint[4*n]=color.r; tint[4*n+1]=color.g; tint[4*n+2]=color.b
      tint[4*n+3]=opacity*part[i+4]
      n++
    }
    this.count=n
  }

  update(dt:number, camera:THREE.Camera) {
    this.count = 0
    for (const m of this.pool) {
      if (m.age < 0) continue
      m.age += Math.max(0,dt)
      const k = m.age/duration[m.kind]
      if (k>=1) { m.age=-1; continue }
      const progress = this.reduced ? .42 : k
      const opacity = this.reduced ? .65 : Math.min(1, (1-k)*3.4)
      const lift = Math.sin(progress*Math.PI)
      const size = 1-.53*Math.max(0,1-progress*3)**2
      const cast = m.kind==='cast'
      const spin = cast ? progress*1.1 : m.kind==='slash' ? (progress-.45)*(m.reverse ? -1.7 : 1.7) : 0
      const yaw = m.heading + spin
      const depth = m.kind==='shot' ? .32 : 1
      const outward = m.kind==='hit' ? .79 + progress*.29 : 1
      this.layer(m,m.art.floor,yaw,size,.7,0,opacity,camera)
      this.layer(m,m.art.crest,cast ? m.heading-spin*.72 : yaw,size*outward,lift*depth,.045*lift,opacity,camera)
      if (m.elite) {
        const turn = cast ? m.heading + progress*2.35 : yaw
        this.layer(m,m.art.gold,turn,size,.9*lift,.24*lift,opacity,camera)
      }
    }
    this.mesh.visible = this.count > 0
    this.mesh.geometry.setDrawRange(0,this.count)
    if (!this.count) return
    for (const attr of [this.position,this.color]) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0,this.count*attr.itemSize)
      attr.needsUpdate=true
    }
  }

  clear() {
    for (const m of this.pool) m.age=-1
    this.count=0
    this.mesh.geometry.setDrawRange(0,0)
    this.mesh.visible=false
  }
  dispose() {
    this.clear()
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
  }
}
