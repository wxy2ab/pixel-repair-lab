// One continuous skin and one draw call per dragon. Rest pose faces +Z, all
// joint offsets and cross-sections below are in metres in the model's bind space.
import { Bone } from '@babylonjs/core/Bones/bone'
import { Skeleton } from '@babylonjs/core/Bones/skeleton'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import type { Award } from './wardrobe'
import { dragonAtlas, enamel } from './dragonsPaint'

export const skins = {
  // scales, deep shadow, ridges, inner membrane, belly plates, iris
  wyvern: [0x246ade, 0x112c70, 0x61e6fc, 0x28cce1, 0xffe3a2, 0xffbe13],
  drake: [0xdd3f2d, 0x701336, 0xffaa2a, 0xff9233, 0xf9d289, 0x6dfafa],
  frost: [0x53b6cf, 0x245695, 0xeaedff, 0xabdcff, 0xb3fff8, 0xc2ffff],
  black: [0x443589, 0x150f41, 0xee7dfd, 0xa451dc, 0x8685ca, 0xff95ef],
  bone: [0xbcb39c, 0x302837, 0xffefd5, 0x53ed89, 0xe7d4b4, 0x92ff7f],
  loong: [0x117eaa, 0x0d3466, 0xf8b32d, 0x86fcfa, 0xffecb4, 0xffc727],
  emperor: [0xe84b33, 0x781841, 0xffbe40, 0xff6c24, 0xffe09b, 0x53ffff],
}
export type DragonKind = keyof typeof skins
// Roughness and metal content stay independent of pigment. Frost catches
// small sharp highlights, chalky bones scatter them, lacquered armour glints.
const finish: Record<DragonKind, [number,number]> = {
  wyvern:[.57,.12], drake:[.64,.09], frost:[.32,.12], bone:[.82,.025],
  black:[.42,.26], loong:[.46,.19], emperor:[.48,.22]
}
const wings = {
  // Span, five fingertip offsets (fore to aft), scallop depth, atlas panel.
  wyvern:[1.05, .04,-1.35,-2.16,-2.48,-2.22,.163,0],
  drake:[.974, 1.16,-.92,-2.45,-3.28,-2.87,.118,1],
  frost:[1, .79,-1.04,-2.55,-3.09,-2.53,.154,2],
  black:[1.16, -.34,-2.1,-3.05,-3.29,-2.91,.29,3],
  bone:[.984, .62,-1.29,-2.26,-2.86,-2.4,.225,4]
}
export const VERTEBRAE = 22
export const STEP_LENGTH = .78
// End of the first wing finger in the distal bone's local coordinates.
// Keep the exhaust trail socket and the last knuckle on the same profile.
export function wingSocket(kind:DragonKind,side:number) {
  if (kind==='loong' || kind==='emperor') return new Vector3()
  const [span,reach]=wings[kind]
  return new Vector3(side*(6.54-4.519)*span,.92-1.05,reach-.74)
}
interface Joint { name: string; parent: number; x: number; y: number; z: number }
type P = [x: number, y: number, z: number]
type Knot = [point: P, radius: number, color: number, joint?: number]
type Section = [z: number, y: number, width: number, height: number, joint: number, color?: number]
const tau = Math.PI * 2, gold = 0xffbf4e, bronze = 0xa55426, ivory = 0xfff0d0, ink = 0x180f28
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const lerp = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const wash = (a:number, b:number, amount:number) => Math.round(mix(a>>16,b>>16,amount))<<16 |
  Math.round(mix((a>>8)&255,(b>>8)&255,amount))<<8 | Math.round(mix(a&255,b&255,amount))
const linear = Array.from({length: 256}, (_, i) => (i / 255) ** 2.2)

export function awardColor(item?: Award) {
  return item && /^#[0-9a-f]{6}$/i.test(item.color) ? parseInt(item.color.slice(1),16) : undefined
}

class Sculpt {
  readonly rig: Joint[] = []
  private readonly xyz: number[] = []
  private readonly index: number[] = []
  private readonly rgba: number[] = []
  private readonly uv: number[] = []
  private readonly finishUV: number[] = []
  private readonly joints: number[] = []
  private readonly weights: number[] = []
  private readonly dye: number[]
  private readonly long: boolean
  constructor(private readonly kind: DragonKind, private readonly fine: boolean, private readonly royal: boolean,
    private readonly crown?: Award) {
    this.long = kind === 'loong' || kind === 'emperor'
    this.dye = skins[kind]
    if (this.long) this.serpent()
    else this.drake()
  }
  private joint(name: string, parent: number, x: number, y: number, z: number) {
    return this.rig.push({ name, parent, x, y, z }) - 1
  }
  private vertex(x: number, y: number, z: number, c: number, joint: number, shade = 1, second = 0, share = 0) {
    this.xyz.push(x, y, z)
    this.uv.push(.5,.96875)
    if (this.fine) {
      const polish=c===gold ? .73 : c===bronze ? .44 : c===ivory ? .05 :
        c===this.dye[2] ? .33 : finish[this.kind][1]
      const glow=c===this.dye[2] ? (shade>1.3 ? .73 : .16) :
        c===this.dye[3] ? (shade>1.4 ? .93 : .34) : 0
      this.finishUV.push(.25+.5*polish,.25+.5*glow)
    }
    this.rgba.push(linear[c >> 16] * shade, linear[c >> 8 & 255] * shade, linear[c & 255] * shade, 1)
    this.joints.push(joint, second, 0, 0)
    this.weights.push(1 - share, share, 0, 0)
    return this.xyz.length / 3 - 1
  }
  private stitch(base: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = base + i, b = base + (i + 1) % n
      this.index.push(a, b, b + n, a, b + n, a + n)
    }
  }
  // Cross-sections with a slightly flattened chest and an optional second
  // skin influence halfway between joints. Shared vertices smooth the bend.
  private loft(rings: Section[], color: number, belly = 0, n = this.fine ? 16 : 10, x = 0) {
    const length = rings[rings.length-1][0]-rings[0][0]
    const rows = length>10 ? 22 : length>4 ? 20 : 7
    const section = ([z,y,w,h,j,c]: Section, joint2 = 0, share = 0) => {
      const base = this.xyz.length / 3
      for (let k = 0; k < n; k++) {
        const a = tau * k / n, s = Math.sin(a)
        const id = this.vertex(x + w * Math.cos(a), y + h * s, z, s < -.64 && belly ? belly : c ?? color, j, 1.02 + .14 * s, joint2, share)
        // The two jaws use a separate, finer strip. Keep the coordinates
        // angular so the scales do not converge into bars over the muzzle.
        const snout=length<4, along=(z-rings[0][0])/length
        this.uv[id*2]=.5+(snout ? .49 : .985)*(Math.acos(s)/Math.PI-.5)
        this.uv[id*2+1]=(snout ? 469+along*23 : 264+along*rows*9)/512
      }
      if (base > first) this.stitch(base - n, n)
    }
    const first = this.xyz.length / 3
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i], b = rings[i + 1]
      section(r)
      if (b && b[4] !== r[4]) section([(r[0]+b[0])/2, (r[1]+b[1])/2, (r[2]+b[2])/2, (r[3]+b[3])/2, r[4], r[5]], b[4], .5)
    }
    // Split the cap UVs from the cylindrical unwrap. Sharing them would
    // squeeze several rings of scales across the tip of the nose.
    const end = this.xyz.length / 3 - n
    for (const base of [first,end]) {
      const seam=this.xyz.length/3
      for (let i=base;i<base+n;i++) {
        this.vertex(this.xyz[i*3],this.xyz[i*3+1],this.xyz[i*3+2],color,this.joints[i*4],base===end ? .82 : .65)
      }
      for (let k = 2; k < n; k++) {
        if (base===first) this.index.push(seam,seam+k,seam+k-1)
        else this.index.push(seam,seam+k-1,seam+k)
      }
    }
  }
  private oval(j: number, color: number, x: number, y: number, z: number, w: number, h: number, d: number, n = this.fine ? 9 : 6, light = 1) {
    const rows = this.fine ? n<=6 ? 4 : 5 : 3
    const pole=this.vertex(x,y,z-d,color,j,light)
    for (let i = 1; i < rows; i++) {
      const a = Math.PI * (i / rows - .5), r = Math.cos(a), base = this.xyz.length / 3
      for (let k = 0; k < n; k++) {
        const t = tau * k / n
        this.vertex(x+w*r*Math.cos(t), y+h*r*Math.sin(t), z+d*Math.sin(a), color, j, light)
      }
      if (i>1) this.stitch(base - n, n)
    }
    const end=this.vertex(x,y,z+d,color,j,light)
    for (let i=0;i<n;i++) {
      const k=(i+1)%n
      this.index.push(pole,pole+1+k,pole+1+i,end,end-n+i,end-n+k)
    }
  }
  private rod(j: number, color: number, a: P, b: P, start: number, end = .004, n = this.fine ? 7 : 4, j2 = j) {
    const axis = new Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize()
    const u = Vector3.Cross(axis, Math.abs(axis.y) < .88 ? Vector3.Up() : Vector3.Right()).normalize()
    const v = Vector3.Cross(axis, u)
    const base = this.xyz.length / 3
    for (const [p,r,joint] of [[a,start,j], [b,end,j2]] as const) {
      // Terminate a taper at a single point instead of a sub-pixel cap.
      if (p===b && r<.01) {
        const point=this.vertex(...p,color,joint,1.41)
        for(let k=0;k<n;k++)this.index.push(base+k,base+(k+1)%n,point)
        for(let k=2;k<n;k++)this.index.push(base,base+k,base+k-1)
        return
      }
      for (let k = 0; k < n; k++) {
        const t = tau * k / n, c = Math.cos(t) * r, s = Math.sin(t) * r
        this.vertex(p[0]+u.x*c+v.x*s, p[1]+u.y*c+v.y*s, p[2]+u.z*c+v.z*s, color, joint)
      }
    }
    this.stitch(base,n)
    for (let k = 2; k < n; k++) this.index.push(base,base+k,base+k-1,base+n,base+n+k-1,base+n+k)
  }
  private spur(j: number, x: number, y: number, z: number, h: number, c = this.dye[2]) {
    const a: P = [x, y-.09, z], b: P = [x, y+h*.49, z-h*.28], tip: P = [x*1.15, y+h, z-h*.94]
    this.rod(j,this.dye[1],a,b,h*.4,h*.22,5)
    this.rod(j,c,b,tip,h*.23,.006,5)
  }
  // Sweep a tapered, ridged profile through a curved claw, flame or horn.
  // Transport the cross-section instead of rotating it at every bend.
  private ridge(j:number, knots:Knot[], n=this.fine ? 6 : 4, breadth=1) {
    let side = Vector3.Right()
    for (let i=0;i<knots.length;i++) {
      const [p,radius,c,bone=j]=knots[i]
      if(i===knots.length-1 && radius<.01) {
        const point=this.vertex(...p,c,bone,1.46)
        for(let k=0;k<n;k++)this.index.push(point-n+k,point-n+(k+1)%n,point)
        return
      }
      const prev=knots[Math.max(i-1,0)][0], next=knots[Math.min(i+1,knots.length-1)][0]
      const axis=new Vector3(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]).normalize()
      if (Math.abs(Vector3.Dot(side,axis))>.998) side=Vector3.Up()
      const up=Vector3.Cross(axis,side).normalize()
      side=Vector3.Cross(up,axis)
      const base=this.xyz.length/3
      for (let k=0;k<n;k++) {
        const a=k*tau/n, u=Math.cos(a)*radius*breadth, v=Math.sin(a)*radius
        this.vertex(p[0]+side.x*u+up.x*v,p[1]+side.y*u+up.y*v,p[2]+side.z*u+up.z*v,c,bone,1+.27*Math.cos(2*a))
      }
      if (i) this.stitch(base-n,n)
    }
  }
  private eye(head:number, s:number, y:number, z:number) {
    const [skin,deep,crest,,,iris]=this.dye
    const center: P=[s*.536,y+.159,z+.548]
    const lens=this.joint('iris'+s,head,...center)
    const n=this.fine ? 20 : 10
    // Almond-shaped lids sit in the facial plane. The bright iris rolls
    // forward into an elongated vertical pupil with two raised catchlights.
    const surface=(u:number,v:number,d:number):P =>
      [center[0]+s*(d*.83-u*.557),center[1]+v-u*.28,center[2]+d*.557+u*.83]
    // The outer socket stays on the skull through a blink. A recessed
    // floor hides the facial scales when the moving cornea closes.
    const layers=[
      [.349,.248,-.042,skin,.88],[.31,.226,.019,deep,.73],
      [.274,.187,.062,ink,.72],[.215,.126,.049,ink,.34],
      [.232,.156,.074,wash(iris,deep,.68),.88],[.193,.145,.112,iris,1.67],
      [.128,.138,.134,wash(iris,ivory,.31),2.06],[.066,.123,.144,iris,1.52],
      [.042,.119,.15,ink,.32],[.002,.002,.152,ink,.38]
    ]
    for (let l=0;l<layers.length;l++) {
      const [w,h,d,c,light]=layers[l], base=this.xyz.length/3
      for (let k=0;k<n;k++) {
        const a=-s*tau*k/n,x=Math.cos(a),v=Math.sin(a)
        const point=surface(w*x,h*v*(1-.31*Math.abs(x)),d)
        const ray=(l===5 || l===6) && k%2 ? .55 : 1
        const shade=v<0 && l===1 ? wash(skin,crest,.29) : v<0 && l===2 ? deep : c
        this.vertex(...point,shade,l<4 ? head : lens,light*(1-.54*v)*ray)
      }
      if (l && l!==4) this.stitch(base-n,n)
      if (l===3) {
        const floor=this.vertex(...surface(0,0,.042),ink,head,.28)
        for(let i=0;i<n;i++)this.index.push(base+i,base+(i+1)%n,floor)
      }
    }
    this.oval(lens,0xffffff,...surface(.058,.061,.144),.034,.031,.031,6,3.9)
    if (this.fine) {
      this.oval(lens,ivory,...surface(-.079,-.052,.136),.016,.016,.016,5,3)
      this.ridge(head,[[surface(.236,.021,.053),.01,deep],[surface(.097,.151,.069),.031,ink],
        [surface(-.087,.165,.066),.04,deep],[surface(-.252,.085,.061),.049,skin],
        [surface(-.444,.106,.023),.004,crest]],5)
    }
  }
  // Overlapping diamond-shaped scutes. A raised medial ridge and a beveled
  // trailing edge catch the sun even when the scale is only a few pixels wide.
  private scute(j:number,p:P,c:number,w:number,d:number,roll:number) {
    const a = Math.cos(roll), b = Math.sin(roll)
    const at = (x:number,y:number,z:number,shade:number) =>
      this.vertex(p[0]+x*a+y*b,p[1]+y*a-x*b,p[2]+z,c,j,shade)
    const apex = at(0,w*.32,d*.02,1.44)
    const ends = [at(0,0,d*.64,.94),at(-w,0,d*.24,.78),at(-w*.84,0,-d*.27,.81),
      at(0,-w*.14,-d*.68,.38),at(w*.84,0,-d*.27,.73),at(w,0,d*.24,.87)]
    for(let i=0;i<6;i++) this.index.push(apex,ends[(i+1)%6],ends[i])
  }
  /** A bevel with a light cutting edge and a shaded root. These wide
   * profiles remain visible when the whole dragon spans a few dozen pixels. */
  private fin(j:number, root:P, spine:P, tip:P, trail:P, width:number, rim=this.dye[2]) {
    const [skin,deep]=this.dye, pivot=lerp(spine,trail,.42)
    const axis=Vector3.Cross(new Vector3(tip[0]-root[0],tip[1]-root[1],tip[2]-root[2]),
      new Vector3(spine[0]-trail[0],spine[1]-trail[1],spine[2]-trail[2])).normalize().scaleInPlace(width)
    const a=this.vertex(...root,deep,j,.76),b=this.vertex(...spine,rim,j,1.32)
    const c=this.vertex(...tip,rim,j,1.59), d=this.vertex(...trail,deep,j,.86)
    const inner=wash(skin,rim,.43)
    const front=this.vertex(pivot[0]+axis.x,pivot[1]+axis.y,pivot[2]+axis.z,inner,j,1.19)
    const back=this.vertex(pivot[0]-axis.x,pivot[1]-axis.y,pivot[2]-axis.z,inner,j,.89)
    this.index.push(front,b,a,front,c,b,front,d,c,front,a,d,back,a,b,back,b,c,back,c,d,back,d,a)
  }
  // Stretch the folds beside the tongue between the two actual jaw bones.
  // The dark inner lining closes the see-through gap behind the fangs.
  private palate(head:number,jaw:number,y:number,z:number) {
    const bands=this.fine ? 6 : 3, rows=this.fine ? 5 : 2
    const n=bands*2
    for(let row=0;row<=rows;row++) {
      const t=row/rows, fold=Math.sin(t*Math.PI)
      for(let k=-bands;k<=bands;k++) {
        const angle=k/bands*1.52, flare=Math.abs(k/bands)
        const x=(.362-.081*t)*Math.sin(angle)
        const back=.766-.396*Math.cos(angle)-.041*fold+.021*Math.cos(angle*9)
        const c=flare>.86 ? 0xbd5160 : flare>.5 ? 0x77243f : 0x401833
        const v=this.vertex(x,y-.136-t*.161,z+back,c,head,.73+.24*fold,jaw,t)
        if(k>-bands && row>0) {
          const p=v-n-1
          this.index.push(p-1,v-1,v,p-1,v,p)
        }
      }
    }
    if(this.fine) {
      for(const side of [-1,1]) {
        this.ridge(jaw,[[[side*.083,y-.173,z+.714],.061,0xb4304d],
          [[side*.092,y-.152,z+.982],.055,0xf5656b],[[side*.048,y-.15,z+1.236],.013,0xf38b76]],5,.64)
      }
    }
  }
  // Recessed nasal slit angled outwards, with a raised cartilage rim.
  // The opening is backed by a dark floor just above the snout surface.
  private nostril(j:number,s:number,y:number,z:number) {
    const [skin,deep,crest]=this.dye, n=this.fine ? 10 : 6
    const first=this.xyz.length/3
    const breadth=this.kind==='drake' ? .098 : .086
    const lip=wash(skin,crest,.46)
    for (const [r,d,c] of [[1.48,-.081,skin],[1.27,.019,skin],[.91,.076,lip],
      [.61,.071,deep],[.51,.061,ink],[.29,.035,ink]]) {
      const row=this.xyz.length/3
      for(let i=0;i<n;i++) {
        const a=i*s*tau/n,v=Math.sin(a)*.135*r
        const u=Math.cos(a)*breadth*r*(1-.39*Math.sin(a))+.265*v
        this.vertex(s*(.219+.71*u-.47*v+.534*d),y+.17+.75*v+.661*d,
          z+1.342-.71*u-.47*v+.534*d,c,j,c===ink ? .23 : 1+3.7*v)
      }
      if(row>first)this.stitch(row-n,n)
    }
    const point=this.vertex(.233*s,y+.185,z+1.357,ink,j,.1)
    for(let i=0;i<n;i++)this.index.push(point-n+i,point-n+(i+1)%n,point)
  }
  private head(j: number, y: number, z: number) {
    const [skin,deep,crest,vein,belly,eye] = this.dye
    const fire=this.kind==='drake', blue=this.kind==='wyvern'
    const chin = this.joint('jaw', j, 0, y-.14, z+.25)
    const face = (x: number, dy: number, dz: number): P => [x, y+dy, z+dz]
    this.loft([[z-.29,y,.28,.3,j],[z,y+.04,.59,.51,j],[z+.34,y+.06,.63,.48,j],
      [z+.68,y,.48,.31,j], [z+.99,y-.02,fire ? .422 : .38,.22,j], [z+1.27,y+.008,.427,.247,j],
      [z+1.451,y-.012,fire ? .41 : .364,.189,j],[z+1.552,y-.053,fire ? .284 : .214,.119,j,wash(skin,deep,.23)],
      [z+1.598,y-.086,.015,.012,j,wash(skin,deep,.57)]],skin)
    this.loft([[z+.05,y-.21,.27,.14,chin],[z+.37,y-.26,.51,.19,chin],[z+.91,y-.32,.37,.12,chin],
      [z+1.29,y-.31,.344,.119,chin],[z+1.48,y-.27,.223,.09,chin],[z+1.53,y-.263,.041,.032,chin]],belly)
    this.oval(chin,0x6d2644,0,y-.225,z+.97,.34,.074,.49)
    this.oval(chin,0xe75b61,0,y-.202,z+1.06,.2,.063,.34)
    this.oval(j,deep,0,y-.199,z+.94,.39,.053,.54)
    this.palate(j,chin,y,z)
    this.spur(j,0,y+.47,z+.27,.4)
    this.scute(j,face(0,.238,.88),wash(skin,crest,.32),.156,.242,0)
    this.scute(j,face(0,.354,.684),wash(skin,crest,.44),.182,.226,0)
    this.scute(j,face(0,.489,.471),this.royal ? gold : wash(skin,crest,.62),.197,.258,0)
    if (blue) {
      // A backward-facing ice keel on the wyvern, opposed by the pair
      // of short forward nasal horns on the fire drake.
      this.ridge(j,[[face(0,.107,1.18),.128,deep],[face(0,.268,1.047),.147,skin],
        [face(0,.514,.811),.109,crest],[face(0,.726,.446),.006,ivory]],6,.56)
      this.fin(j,face(0,.391,.494),face(0,.762,.291),face(0,1.19,-.491),
        face(0,.508,-.167),.099,vein)
    } else if (fire) {
      this.fin(j,face(0,.278,.766),face(0,.615,.597),face(0,1.135,.137),
        face(0,.488,.048),.146,0xff9529)
    } else if (this.kind==='black') {
      this.ridge(j,[[face(0,.124,1.264),.159,deep],[face(0,.34,1.243),.148,skin],
        [face(0,.512,1.284),.089,crest],[face(0,.705,1.463),.005,ivory]],7)
    } else if (this.kind==='emperor') {
      this.ridge(j,[[face(0,.46,.184),.194,bronze],[face(0,.873,.034),.226,gold],
        [face(0,1.23,-.314),.163,0xff6a21],[face(0,1.618,-.451),.004,gold]],8)
    }
    if (this.royal) {
      this.spur(j,0,y+.53,z+.04,.73,gold)
      this.oval(j,gold,0,y+.41,z+.52,.19,.13,.22)
      this.oval(j,eye,0,y+.47,z+.57,.12,.115,.145,8,1.7)
    }
    if (this.crown) {
      const gem = awardColor(this.crown) ?? gold, high = this.crown.cut ? .24 : 0
      for (const s of [-1,1]) {
        this.rod(j,gold,face(0,.52,.637),face(s*.54,.48,.139),.078,.116)
        this.rod(j,bronze,face(s*.34,.47,.346),face(s*.465,.836+high,.221),.103,.065)
        this.oval(j,gem,s*.465,y+.836+high,z+.221,.092,.138,.106,6,1.84)
      }
      this.rod(j,gold,face(0,.489,.577),face(0,.932+high,.412),.176,.036,6)
      this.oval(j,gem,0,y+.697+high*.54,z+.584,.132,.193,.094,6,2.1)
    }
    for (const s of [-1,1]) {
      if (!this.long) {
        // A folding gill behind the jaw. Narrow ribs open to reveal
        // the brighter web as the dragon draws a breath.
        const hinge=this.joint('frill'+s,j,...face(.476*s,.016,.143))
        const length=fire ? 1.33 : this.kind==='bone' ? .94 : 1.14
        const hingeColor=this.kind==='bone' ? ivory : skin
        let previous:P|undefined, priorRoot:P|undefined
        for (let i=0;i<4;i++) {
          const a=.225-i*.151, h=.503-.344*i
          const foot=face(.498*s,a,.176)
          const knuckle=face(.739*s,a*1.19,-.29)
          const tip=face(s*((fire ? 1.046 : .928)-.026*i),h*(blue ? 1.26 : fire ? 1.55 : 1),-length*(1.31-i*.143))
          const edge=face(.669*s,a-.172,-.438)
          if(previous && priorRoot && (blue || fire)) {
            // A pleated, scalloped web shows through when the gill opens.
            const cols=this.fine ? 5 : 3
            for(let row=0;row<=3;row++) for(let k=0;k<=cols;k++) {
              const t=k/cols, peak=Math.sin(t*Math.PI)
              const p=lerp(lerp(priorRoot,foot,t),lerp(previous,tip,t),row/3*(1-.249*peak))
              const color=row===3 ? deep : row===0 ? skin : row===1 ? vein : crest
              p[0]+=s*peak*(row===1 ? .09 : row===2 ? .127 : .036)
              const v=this.vertex(...p,color,hinge,.77+.89*peak)
              if(row&&k) {
                const m=v-cols-1
                if(s>0)this.index.push(m-1,v-1,v,m-1,v,m)
                else this.index.push(m-1,v,v-1,m-1,m,v)
              }
            }
          }
          previous=tip
          priorRoot=foot
          this.fin(hinge,foot,knuckle,tip,edge,.073,this.dye[3])
          this.ridge(hinge,[[face(.368*s,a*.69,.303),.052,skin,j],
            [foot,.084,hingeColor],[knuckle,.083,blue || fire ? wash(deep,skin,.53) : hingeColor],
            [lerp(knuckle,tip,.53),.041,crest],[tip,.003,ivory]],5,.63)
          if(this.fine && (blue || fire)) {
            this.fin(hinge,face(s*.444,a-.033,.21),face(s*.664,a+.083,-.072),
              face(s*.863,a*1.271,-.422),face(s*.617,a-.095,-.059),.048,wash(skin,crest,.62))
          }
        }
      }
      if (fire) {
        // Horned snout and open cheek sails, with golden cartilage at each rib.
        this.ridge(j,[[face(.18*s,.157,1.042),.132,bronze],[face(.217*s,.318,.986),.113,gold],
          [face(.238*s,.45,1.044),.086,ivory],[face(.284*s,.673,1.259),.003,ivory]],6)
        for (let i=0;i<4;i++) {
          const h=.258-i*.231
          this.fin(j,face(.414*s,h,.046),face(.851*s,h+.17,-.127),
            face((1.367-.039*i)*s,h*1.4+.2,-.544),face(.604*s,h-.269,-.385),.084,0xff8422)
        }
      } else if (this.kind==='wyvern') {
        this.fin(j,face(.385*s,.26,.04),face(.727*s,.543,-.226),face(1.387*s,.71,-1.192),
          face(.854*s,.296,-.583),.079)
      } else if (this.kind==='bone') {
        this.ridge(j,[[face(.101*s,.141,1.362),.063,ivory],[face(.164*s,.196,1.047),.103,ivory],
          [face(.209*s,.284,.708),.128,belly],[face(.26*s,.444,.331),.127,ivory],
          [face(.34*s,.446,-.086),.052,belly]])
        this.ridge(j,[[face(.263*s,.033,1.416),.114,ivory],[face(.404*s,-.102,1.272),.117,belly],
          [face(.397*s,-.345,1.121),.072,ivory],[face(.337*s,-.587,.901),.004,ivory]])
      } else if (this.kind==='frost') {
        for (let n=0;n<4;n++) {
          const d=.233*n
          this.fin(chin,face((.385-d*.14)*s,-.244,.543+d),face((.483-d*.15)*s,-.394,.587+d),
            face((.672-d*.31)*s,-1.08+d*.72,.18+d),face(.342*s,-.391,.403+d),.103,0xc1fcff)
        }
      }
      this.eye(j,s,y,z)
      // Paired nasal ridges frame a recessed forehead gem. Carry their
      // colour up into the horn socket instead of covering the brow.
      this.ridge(j,[[face(s*.078,.189,1.119),.018,skin],
        [face(s*.124,.306,.83),.061,wash(crest,skin,.36)],
        [face(s*.192,.433,.614),.079,crest],
        [face(s*.292,.535,.372),.083,this.long ? gold : skin],
        [face(s*.396,.562,.148),.026,deep]],5,.68)
      this.fin(j,face(.129*s,.356,.583),face(.323*s,.576,.39),
        face(.437*s,.882,-.211),face(.121*s,.46,.124),.065,this.long ? gold : crest)
      if(this.fine) {
        // A row of scales flows from the nose to the inner eye corner.
        for(let i=0;i<4;i++) {
          const h=i*.112
          this.scute(j,face(s*(.309+.27*h),.145+.148*h,1.148-h),
            wash(skin,crest,.113+.517*h),.076,.151,s*.946)
        }
      }
      const brow = this.long ? gold : crest
      this.ridge(j,[[face(.26*s,.208,.86),.047,skin],[face(.475*s,.286,.61),.103,deep],
        [face(.663*s,.396,.313),.16,skin],[face(.792*s,.41,-.01),.024,deep]])
      this.ridge(j,[[face(.238*s,.215,.939),.024,skin],[face(.467*s,.331,.672),.073,brow],
        [face(.688*s,.481,.322),.126,brow],[face(.862*s,.596,.067),.077,brow],
        [face(1.041*s,.717,-.319),.003,ivory]])
      this.nostril(j,s,y,z)
      this.ridge(j,[[face(s*.102,.146,1.467),.012,skin],[face(s*.19,.259,1.31),.049,wash(skin,crest,.41)],
        [face(s*.253,.253,1.204),.039,skin],[face(s*.23,.141,1.061),.014,deep]],5)
      this.ridge(j,[[face(s*.313,-.145,1.448),.023,belly],[face(s*.378,-.127,1.242),.039,skin],
        [face(s*.36,-.104,.953),.05,skin],[face(s*.497,-.092,.622),.077,skin],
        [face(s*.648,-.055,.369),.094,deep],[face(s*.838,.118,-.05),.011,crest]],5)
      this.ridge(j,[[face(.414*s,-.051,.439),.147,deep],[face(.539*s,-.041,.304),.171,skin],
        [face(.732*s,.016,-.081),.174,skin],
        [face(.982*s,.095,-.473),.109,wash(crest,skin,.36)],[face(1.093*s,.241,-.781),.003,crest]],6,.64)
      if(this.fine && (blue || fire)) {
        // A rolled muzzle edge and the narrow gum behind it follow the
        // upper jaw. The centre of the mouth stays clear for the breath.
        this.ridge(j,[[face(0,-.146,1.555),.031,deep],[face(s*.19,-.122,1.512),.052,skin],
          [face(s*.343,-.11,1.373),.054,wash(skin,crest,.28)],
          [face(s*.411,-.064,1.209),.041,skin],[face(s*.41,.014,.951),.004,deep]],5)
        this.ridge(j,[[face(0,-.184,1.465),.024,0x542033],[face(s*.23,-.18,1.415),.034,0x843444],
          [face(s*.33,-.158,1.29),.046,0xa45245],[face(s*.336,-.154,.838),.042,0x782439]],5)
        for(let i=0;i<3;i++) this.scute(chin,face(s*(.229+.048*i),-.345-.038*i,1.352-.159*i),
          wash(belly,skin,.135+i*.191),.091,.205,2.264*s)
        // Raised lip and chin rails stop the lower fangs floating above
        // the gums when the throat is stretched all the way open.
        this.ridge(chin,[[face(s*.167,-.271,1.469),.034,belly],[face(s*.307,-.262,1.297),.067,belly],
          [face(s*.335,-.241,.976),.052,wash(skin,belly,.54)],[face(s*.432,-.154,.446),.062,skin]],5)
        this.ridge(chin,[[face(s*.133,-.304,1.418),.057,belly],[face(s*.224,-.411,1.251),.079,skin],
          [face(s*.318,-.46,.89),.065,crest],[face(s*.426,-.533,.541),.006,vein]],5)
        this.fin(j,face(s*.271,.104,1.398),face(s*.371,.128,1.239),
          face(s*.454,.14,.781),face(s*.387,.036,1.039),.029,wash(skin,crest,.39))
      }
      if (this.long) for (let n=0;n<2;n++) {
        const h=n*.146
        this.ridge(j,[[face(s*.512,.16-h,.216),.116,skin],[face(s*.787,.18-h,-.174),.111,deep],
          [face(s*1.035,.176-h*2,-.528),.077,crest],[face(s*(1.18-n*.11),.323-h*3,-.897),.005,ivory]],5,.55)
      }
      for (let m=0;m<3;m++) this.scute(j,face(s*(.481+.053*m),-.066,.557-.164*m),
        wash(skin,deep,.18*m),.139,.282,s*1.72)
      for (let k = 0; k < (this.fine ? 5 : 3); k++) {
        const p = k * .19 + .58, f = k === 3 ? .264 : .121
        if (this.fine) {
          this.ridge(j,[[face(s*.328,-.141,p),.059,0xf4b578],[face(s*.341,-.164-f*.42,p+.009),.045,ivory],
            [face(s*.307,-.154-f,p-.052),.002,ivory]],5)
          this.rod(chin,ivory,face(s*.283,-.266,p+.058),face(s*.289,-.145,p+.037),.042)
        } else this.rod(j,ivory,face(s*.335,-.154,p),face(s*.312,-.154-f,p-.025),.061)
      }
      this.ridge(chin,[[face(s*.282,-.306,1.338),.078,0xe0aa64],[face(s*.322,-.209,1.371),.052,ivory],
        [face(s*.33,-.122,1.365),.031,ivory],[face(s*.304,-.046,1.309),.004,ivory]],5)
      const onyx=this.kind==='black'
      const horn = onyx ? 0x8968d9 : this.kind==='frost' ? 0xaaf3ff : ivory
      const ring = onyx ? 0x35244d : fire ? 0xbe6c3a : 0xd7a267
      const a=face(.365*s,.287,.132), b=face(.654*s,.682,-.271), c=face(s*(fire ? 1.126 : .876),.933,-.798)
      const tip=face(s*(onyx ? 1.51 : fire ? 1.104 : .72),this.long ? 1.77 : fire ? 1.512 : 1.496,
        onyx ? -1.968 : fire ? .395 : -1.35)
      const hornPath:Knot[]=[[a,.258,bronze],[lerp(a,b,.21),.27,gold],[lerp(a,b,.37),.247,ring],[b,.165,horn]]
      if (this.fine) for (let i=0;i<5;i++) {
        const l=.04+i*.186, r=.192-.052*l, band=i===0 || this.royal ? gold : ring
        hornPath.push([lerp(b,c,l),r,horn],[lerp(b,c,l+.023),r+.021,band],
          [lerp(b,c,l+.074),r+.013,band],[lerp(b,c,l+.085),r-.004,horn])
      }
      if (fire) hornPath.push([c,.155,horn],[face(1.413*s,1.076,-.628),.154,horn],
        [face(1.559*s,1.261,-.256),.128,horn],[face(1.519*s,1.353,-.097),.134,gold],
        [face(1.488*s,1.397,.032),.114,horn],[face(1.315*s,1.483,.243),.073,horn],[tip,.003,ivory])
      else hornPath.push([c,.149,horn],[face(s*(onyx ? 1.061 : .932),1.134,-1.062),.116,horn],
        [lerp(c,tip,.71),.071,onyx ? crest : ivory],[tip,.002,ivory])
      this.ridge(j,hornPath,this.fine ? 9 : 6)
      this.rod(j,gold,lerp(a,b,.26),lerp(a,b,.337),.278,.271,8)
      if (this.fine) {
        this.ridge(j,[[lerp(a,b,.48),.209,bronze],[lerp(a,b,.56),.244,gold],
          [lerp(a,b,.633),.244,gold],[lerp(a,b,.68),.208,bronze]],8)
        this.oval(j,this.dye[3],...face(s*.662,.512,.109),.076,.091,.081,6,1.73)
      }
      if (this.long || this.kind === 'frost') {
        this.rod(j,ivory,b,face(.66*s,1.22,-.39),.09)
        this.rod(j,ivory,c,face(1.17*s,1.12,-.97),.086)
        this.ridge(j,[[lerp(c,tip,.368),.083,horn],[face(.92*s,1.35,-1.21),.068,horn],
          [face(1.098*s,1.515,-1.271),.003,gold]],6)
      } else if (onyx || this.kind==='bone') {
        this.ridge(j,[[face(s*.579,.041,.053),.132,skin],[face(s*.796,.142,-.627),.138,ring],
          [face(s*.944,.281,-1.106),.093,horn],[face(s*1.11,.496,-1.316),.002,crest]],6)
      }
      if (this.long) {
        // Three delayed bends along each whisker keep the root on the jaw.
        const w = this.joint('wisp'+s,j,.32*s,y-.046,z+1.3)
        let bend=w
        const whisker:Knot[]=[]
        for (let i = 0; i <= 24; i++) {
          const t=i/24
          const p=face(s*(.32+1.95*Math.sin(t*2.73)+.24*Math.sin(t*10)),
            .42*Math.sin(t*7)-.063-.12*t,1.3-4.06*t*t+.229*Math.sin(t*7))
          if (i===7 || i===15) bend=this.joint((i===7 ? 'curl' : 'tuft')+s,bend,...p)
          whisker.push([p,.073-.061*t,i<4 ? bronze : i<17 ? gold : ivory,bend])
        }
        this.ridge(w,whisker)
        for (let k = 0; k < 9; k++) {
          const a=k*.349-1.36, c=Math.cos(a), t=Math.sin(a)
          const origin=face(c*s*.42,t*.375,.17), knot=face(c*s*.843,t*.813,-.207)
          const emperor=this.kind==='emperor'
          const end=face(c*s*(emperor ? 1.513 : 1.24),t*1.17+(emperor ? .51 : .12),-1.46+(k%2)*.37)
          this.ridge(j,[[origin,.257,emperor ? bronze : deep],[knot,.25,emperor ? 0xd63219 : 0x19729a],
            [face(c*s*1.043,t*1.02,-.573),.197,k%2 ? gold : emperor ? 0xf78a1b : 0x1ed4de],
            [face(c*s*1.046,t*1.11-.035,-.891),.128,emperor ? gold : 0x94f6ff],[end,.002,ivory]],7,.76)
          if (this.fine) this.ridge(j,[[lerp(origin,knot,.43),.113,gold],
            [face(c*s*.981,t*.84,.04),.103,0xffdb6c],
            [face(c*s*1.18,t*1.01,-.38),.004,ivory]],5)
        }
        this.ridge(chin,[[face(s*.11,-.35,1.02),.137,gold],[face(s*.169,-.59,1.07),.135,ivory],
          [face(s*.324,-.957,.754),.086,gold],[face(s*.28,-1.191,.378),.041,0xffdb6c],
          [face(s*.107,-1.214,.115),.004,ivory]],7)
      }
    }
  }
  private leg(parent: number, s: number, back: boolean, z: number) {
    const [skin,deep,crest] = this.dye
    const x = back ? .67 : .61, j = this.joint('thigh'+s+back,parent,s*x,-.12,z)
    const k = this.joint('hock'+s+back,j,s*(x+.149),-.89,z-.14)
    const hip: P = [s*x,-.23,z], knee: P = [s*(x+.149),-.89,z-.14], heel: P = [s*(x+.215),-1.42,z+.12]
    this.oval(j,skin,...hip,back ? .418 : .313,.55,back ? .586 : .361)
    const r = back ? .404 : .351
    // A single stepped escutcheon replaces the overlapping metal shells.
    // Lowering the bottom corner gives the bent leg a pointed silhouette.
    const first=this.xyz.length/3
    const layers=this.fine ? [[.84,.41,bronze],[1,.74,bronze],[.947,1.02,gold],
      [.82,1.12,gold],[.794,1.113,deep],[.512,1.181,skin],[.404,1.23,gold],[.319,1.281,crest]] :
      [[.85,.41,bronze],[1,.88,gold],[.79,1.12,deep],[.374,1.21,crest]]
    for(const [size,depth,c] of layers) {
      const row=this.xyz.length/3
      for(let i=0;i<8;i++) {
        const a=i*s*tau/8, u=Math.cos(a), v=Math.sin(a)
        this.vertex(s*(x+r*depth),-.183+.368*size*u*(i===4 ? 1.33 : 1),
          z+r*size*(v*(i%2 ? 1.143 : 1)+.13*u),c,j,.975+.416*u+.123*(i%2))
      }
      if(row>first)this.stitch(row-8,8)
    }
    const cap=this.vertex(s*(x+r*1.44),-.148,z+.037,crest,j,1.827)
    for(let i=0;i<8;i++)this.index.push(cap-8+i,cap-8+(i+1)%8,cap)
    this.rod(j,skin,hip,knee,.287,.186)
    this.oval(k,deep,...knee,.199,.216,.228)
    this.rod(k,deep,knee,heel,.194,.148)
    this.rod(k,this.royal ? gold : crest,lerp(knee,heel,.35),lerp(knee,heel,.57),.212,.202)
    this.oval(k,skin,...heel,.244,.185,.296)
    const claw=this.long ? k : this.joint('claw'+s+back,k,...heel)
    this.rod(k,bronze,lerp(knee,heel,.64),lerp(knee,heel,.732),.19,.181,7)
    this.rod(k,ivory,[knee[0],knee[1],knee[2]-.13],[s*(x+.24),-.86,z-.53],.077)
    const raptor=!back && (this.kind==='wyvern' || this.kind==='drake')
    if(raptor && this.fine) {
      // Overlap the heel and wrist with a fan of hinged gauntlet plates.
      // The upper edge follows the hock even while the talons turn back.
      const palm=lerp(knee,heel,.74)
      for(let n=-1;n<=1;n++) {
        this.ridge(k,[[[palm[0]+n*.094,palm[1]+.073,palm[2]+.13],.082,deep],
          [[heel[0]+n*.141,-1.267,z+.267],.109,n ? skin : gold,claw],
          [[heel[0]+n*.186,-1.311,z+.387],.09,n ? crest : this.dye[3],claw],
          [[heel[0]+n*.236,-1.348,z+.54],.006,n ? skin : gold,claw]],5)
      }
    }
    for (let toe = -1; toe <= 1; toe++) {
      const tx = heel[0] + toe*(raptor ? .213 : .184), tip=z+.69-.071*Math.abs(toe)
      this.oval(claw,deep,tx,-1.46,z+.31,.115,.142,.235,6)
      this.scute(claw,[tx,-1.335,z+.321],wash(skin,crest,.45),.105,.245,0)
      if(raptor) {
        // Splayed toes with a raised knuckle and a recurved cutting edge.
        const fire=this.kind==='drake', tipColor=fire ? 0xffecbe : 0xd6faff
        this.ridge(claw,[[[tx,-1.452,z+.385],.121,deep],[[tx+toe*.048,-1.395,tip-.146],.143,gold],
          [[tx+toe*.128,-1.364,tip-.037],.121,fire ? 0xd68a4e : 0x80bee3],
          [[tx+toe*.189,-1.382,tip+.105],.098,ivory],
          [[tx+toe*.222,-1.482,tip+.192],.059,tipColor],[[tx+toe*.218,-1.627,tip+.147],.003,ivory]],6,fire ? .87 : .69)
        this.scute(claw,[tx+toe*.057,-1.269,tip-.131],crest,.089,.179,0)
      } else this.ridge(claw,[[[tx,-1.454,z+.411],.105,0xe2ac67],[[tx+toe*.041,-1.43,tip-.124],.088,ivory],
        [[tx+toe*.069,-1.479,tip-.035],.062,ivory],[[tx+toe*.073,-1.59,tip],.027,ivory],
        [[tx+toe*.069,-1.627,tip-.009],.002,ivory]],5)
    }
    this.ridge(claw,[[heel,.114,skin],[[heel[0]+.16*s,-1.435,z-.101],.089,deep],
      [[heel[0]+.221*s,-1.516,z-.204],.057,ivory],[[heel[0]+.25*s,-1.588,z-.182],.004,ivory]],5)
  }
  private wing(root: number, s: number) {
    const [skin,deep,crest,membrane] = this.dye
    const shoulder: P = [s*.59,.34,.59], elbow: P = [s*1.69,.63,.14], wrist: P = [s*2.89,1.09,1.29]
    const a = this.joint('shoulder'+s,root,...shoulder)
    const b = this.joint('elbow'+s,a,...elbow)
    const f = this.joint('fan'+s,b,...wrist)
    this.rod(a,skin,shoulder,elbow,.323,.177)
    this.rod(b,deep,elbow,wrist,.192,.129)
    this.rod(b,skin,[elbow[0],elbow[1]+.09,elbow[2]],[wrist[0],wrist[1]+.091,wrist[2]],.131,.07)
    this.oval(b,skin,...elbow,.214,.211,.216)
    this.oval(f,this.royal ? gold : skin,...wrist,.219,.19,.227)
    this.rod(b,bronze,lerp(elbow,wrist,.61),lerp(elbow,wrist,.84),.203,.196,9)
    this.rod(b,gold,lerp(elbow,wrist,.63),lerp(elbow,wrist,.68),.213,.21,9)
    this.rod(b,gold,lerp(elbow,wrist,.79),lerp(elbow,wrist,.842),.216,.208,9)
    this.oval(f,gold,wrist[0],wrist[1]+.028,wrist[2],.239,.176,.248)
    this.oval(f,crest,wrist[0],wrist[1]+.119,wrist[2],.181,.183,.166,8,1.37)
    this.fin(f,wrist,[s*3.027,1.383,1.29],[s*3.266,1.743,1.163],
      [s*2.885,1.189,1.103],.084,crest)
    this.ridge(f,[[wrist,.146,bronze],[[s*3.048,1.341,1.416],.109,ivory],
      [[s*3.212,1.451,1.593],.069,ivory],[[s*3.319,1.418,1.821],.002,ivory]],7)
    if (this.fine) {
      for (let i=0;i<5;i++) {
        const p=lerp(elbow,wrist,.1+.105*i)
        this.scute(b,[p[0],p[1]+.163,p[2]],i%2 ? wash(skin,crest,.42) : crest,.156,.349,0)
        this.scute(b,[p[0]-s*.085,p[1]-.047,p[2]+.116],wash(skin,crest,.19+i*.106),.123,.271,s*2.39)
      }
      for (let i=0;i<5;i++) {
        const p=lerp(shoulder,elbow,.223+.146*i)
        this.scute(a,[p[0],p[1]+.222,p[2]+.043],wash(skin,crest,.19+i*.068),.159,.441,0)
        this.scute(a,[p[0],p[1]-.062,p[2]+.236-i*.018],i===0 ? gold : wash(skin,crest,.39),.139,.282,s*1.377)
      }
      this.ridge(b,[[elbow,.157,deep],[[elbow[0]+s*.12,.746,-.164],.089,skin],
        [[elbow[0]+s*.293,.976,-.417],.005,crest]],5)
    }
    const [w,z0,z1,z2,z3,z4,dip,panel] = wings[this.kind as keyof typeof wings]
    const ice=this.kind==='frost', fire=this.kind==='drake', dark=this.kind==='black', bone=this.kind==='bone'
    const points: P[] = [[s*6.54*w,.92,z0],[s*5.68*w,.417,z1],[s*4.33*w,.08,z2],
      [s*2.91,-.18,z3],[s*1.535,-.173,z4],[s*.412,.05,-1.24],shoulder,elbow]
    // The wrist is a fan hub. Curve each web between two ribs with a
    // scalloped trailing edge and a convex belly under lift.
    const boneAt = (i: number) => i === 7 ? b : i === 6 ? a : i === 5 ? root : f
    const tip=this.joint('tip'+s,f,s*4.519*w,1.05,.74)
    const first=this.xyz.length/3
    for (let i = 0; i < points.length-1; i++) {
      const p = points[i], q = points[i+1]
      if (i < 5) {
        const tendon=bone ? ivory : ice ? wash(skin,crest,.61) : i ? wash(deep,skin,.25) : skin
        const phalanges:Knot[]=[]
        for (const along of this.fine ? [0,.32,.494,.526,.575,.632,.85,1] : [0,.526,.632,1]) {
          const knot=lerp(wrist,p,along)
          knot[1]+=Math.sin(along*Math.PI)*.116
          const joint=along>=.526 && along<.632
          phalanges.push([knot,(i ? .112 : .175)*(1-along)+.033*along+(joint ? .027 : 0),
            joint ? i===0 ? gold : wash(skin,crest,.43) : tendon])
        }
        this.ridge(f,phalanges,this.fine ? 6 : 4)
        if (this.fine && i===0) {
          // Small raised tiles break up the silhouette of the leading spar.
          for(let k=0;k<9;k++) {
            const t=.094+k*.049, r=lerp(wrist,p,t)
            r[1]+=.166+Math.sin(t*Math.PI)*.045
            this.scute(f,r,k===8 ? gold : wash(skin,crest,.29+.039*k),.122,.324,s*.338)
          }
        }
        const barb=dark || ice ? .75 : fire ? .42 : .31
        this.ridge(f,[[p,dark || ice ? .134 : .059,dark ? skin : bronze],
          [[p[0]+s*(.119-.026*i),p[1]-.013,p[2]-barb*.37],ice ? .149 : dark ? .102 : .053, dark ? deep : ivory],
          [[p[0]+s*(.257-i*.077),p[1]-(dark ? .29 : .07),p[2]-barb],.003,dark || ice ? crest : ivory]],5)
        if (i===0 && (fire || dark)) {
          for (let k=1;k<=3;k++) {
            const r=lerp(wrist,p,.23*k)
            r[1]+=.095
            this.ridge(f,[[r,.126,deep],[[r[0]+.13*s,r[1]+.26,r[2]+.227],.091,skin],
              [[r[0]+.39*s,r[1]+.391,r[2]+.32],.004,crest]],5)
          }
        }
        if (this.royal || this.kind === 'frost') {
          const knot=lerp(wrist,p,.56)
          knot[1]+=.116
          this.spur(f,...knot,.212)
        }
      }
      const u = this.fine ? i<5 ? 9 : 5 : 4, v = this.fine ? 11 : 5
      for (let row = 0; row <= v; row++) for (let col = 0; col <= u; col++) {
        const t = col/u, wave = Math.sin(t*Math.PI)
        // Concentrate the penultimate loop at the hem to turn the edge
        // back against the airflow. Keep matching samples on every rib.
        const along = this.fine ? row===v ? 1 : .963*row/(v-1) : row/v
        const scallop = fire ? .038*Math.sin(Math.PI*(3*t+.56*i)) : panel===0 ? .042*(1-2*t) : 0
        const edge = i < 5 ? dip*wave+(bone ? .113*Math.abs(Math.sin(t*Math.PI*4)) :
          ice ? .063*Math.abs(Math.sin(t*Math.PI*3)) : scallop*wave) : 0
        const snap = along * (1-edge*along**2)
        const [x,y,z] = lerp(wrist,lerp(p,q,t),snap)
        const bow = Math.sin(along*Math.PI)
        const curl = i<5 ? wave*along**3*(.073*Math.cos(t*Math.PI*4)-.117+(row===v ? .081 : 0)) : 0
        const ribs=i<5 ? wave*.068*Math.sin(t*Math.PI*5)*along : 0
        const billow=i>4 ? .217 : fire ? .423 : .351
        const dy = bow*(wave*billow+(i<5 ? .116*(i===4 ? 1-t : 1) : 0))+curl+ribs
        // Pigment follows each web rather than the whole span: suspended veins,
        // a pale chevron and a darker reinforced seam along the scallop.
        const bar = Math.abs(along-.75+.132*wave)
        const primary = i > 4 ? wash(deep,skin,.54+.31*wave) : row===v ? wash(deep,membrane,.18) :
          row===v-1 && this.fine && (fire || panel===0) ? wash(crest,ivory,.32*wave) :
          fire ? wash(skin,crest,.89*wave*along) : ice ? wash(0x749be2,ivory,.29+.55*wave) :
          dark ? wash(deep,membrane,.25+.42*wave+.23*along) : bone ? wash(deep,membrane,.23+.53*wave) :
          bar<.064 ? wash(membrane,ivory,.63) : wash(deep,membrane,.36+.35*wave+.29*along)
        const joint = i === 4 ? root : boneAt(i+1)
        const transmittance = i<5 ? .164*wave*bow-.123*(1-wave) : 0
        // Thin inner sails glow towards their centres. On backlit wings
        // retain the dark radial fingers and the lighter secondaries.
        const film=i>4 ? primary : wash(primary,fire ? 0xffd76a : ice ? ivory : dark ? 0xffa3f3 :
          bone ? 0xc4ff84 : 0xacebff, Math.min(.67,.57*wave*wave*bow+.21*(bar<.042 ? 1 : 0)))
        const h = this.vertex(x,y+dy,z,film,f,.8+along*.43+wave*.23+transmittance,joint,i === 4 ? snap*t : i > 4 ? snap : 0)
        if (i<5) {
          this.uv[h*2]=(panel+.024+.952*t)/5
          this.uv[h*2+1]=.006+.482*along
          if (this.fine) this.finishUV[h*2+1]+=.5*(fire ? .48*wave*along :
            bone ? .34*wave : ice ? .14 : bar<.058 ? .37 : 0)
        }
        if (i >= 5) {
          // Carry tension lines and the brighter secondary web through
          // to the shoulder, leaving the dark ribs at the leading edge.
          this.uv[h*2]=(panel+.024+.952*t)/5
          this.uv[h*2+1]=.036+.274*along
          const offset = h * 4
          this.joints[offset+2] = boneAt(i)
          this.weights[offset+1] = snap*t
          this.weights[offset+2] = snap*(1-t)
        }
        if (row && col) {
          // Worn through between the long finger bones. Leave both edges
          // and the attachment at the shoulder intact even at coarse LOD.
          if (bone && i<4 && col<u && col>1 &&
            (row===v && (i+col)%3 || row===v-1 && col===2+i%2 || row===v-3 && col===u-2)) continue
          const m = h-u-1
          // The wrist is the common apex. Its first strip is a triangle
          // fan, so a second triangle there would have zero area.
          if (s > 0) {
            this.index.push(m-1,h-1,h)
            if(row>1)this.index.push(m-1,h,m)
          } else {
            this.index.push(m-1,h,h-1)
            if(row>1)this.index.push(m-1,m,h)
          }
        }
      }
    }
    // Feather the distal hinge into both membrane and phalanges. The last
    // third keeps travelling briefly after a reversal at the shoulder.
    for (let v=first;v<this.xyz.length/3;v++) {
      const t=Math.min(1,Math.max(0,(s*this.xyz[v*3]/w-4.124)*.926))
      if (t<=0) continue
      const weight=t*t*(3-2*t)
      this.joints[v*4+3]=tip
      this.weights[v*4+3]=weight
      this.weights[v*4]-=weight
    }
  }
  private tailFan(j:number,z:number) {
    const [skin,deep,crest,vein]=this.dye
    const base:P=[0,0,z+.13]
    if(this.kind==='wyvern' || this.kind==='drake') {
      // Opposed sickles on the lightning wyvern, swept embers on the drake.
      // All blades share the last tail joint, which feathers them in a bank.
      const fire=this.kind==='drake'
      this.ridge(j,[[[0,0,z+.32],.074,deep],[base,.143,gold],[[0,0,z-.118],.195,bronze],
        [[0,.067,z-.41],.202,skin],[[0,.175,z-.831],.148,crest],
        [[0,fire ? .735 : .221,z-(fire ? 1.932 : 1.404)],.003,ivory]],6)
      for(const s of [-1,1]) {
        const tip:P=fire ? [s*.636,.625,z-1.661] : [s*.649,.183,z-1.879]
        const hook:P=fire ? [s*.603,.168,z-.526] : [s*.978,.164,z-.674]
        const blade:P=fire ? [s*.47,.426,z-1.109] : [s*.902,.198,z-1.216]
        this.fin(j,base,hook,blade,[0,.02,z-.966],.13)
        this.fin(j,hook,blade,tip,[s*.221,.058,z-.769],.103)
        this.ridge(j,[[base,.109,bronze],[[s*.375,.107,z-.184],.106,gold],
          [hook,.079,crest],[blade,.057,vein],[tip,.003,ivory]],5)
        if(fire) {
          this.fin(j,base,[s*.658,.037,z-.182],[s*1.051,.217,z-.915],[s*.297,0,z-.507],.092,0xff7024)
          this.fin(j,base,[s*.25,.462,z-.39],[s*.34,.893,z-1.145],[0,.083,z-.859],.086,crest)
        } else {
          this.fin(j,base,[s*.578,.188,z-.451],[s*.333,.284,z-1.241],[0,.087,z-.761],.122,vein)
        }
        if(this.fine) this.ridge(j,[[base,.043,deep],[[s*.321,.201,z-.383],.037,crest],
          [[s*.526,.252,z-.606],.033,ivory],[[s*.339,.291,z-.975],.003,crest]],5)
      }
      return
    }
    this.ridge(j,[[[0,0,z+.29],.11,deep],[base,.192,skin],[[0,.055,z-.512],.178,crest],
      [[0,.141,z-1.24],.006,ivory]],6)
    for (const s of [-1,1]) {
      if (this.kind==='bone') {
        for (let k=0;k<3;k++) {
          const d=.259*k
          this.ridge(j,[[[0,0,z+.14-d],.136,deep],[[s*.261,.014,z-.068-d],.114,ivory],
            [[s*.36,.14,z-.37-d],.07,ivory],[[s*.266,.241,z-.494-d],.005,vein]],5)
        }
      } else if (this.kind==='black') {
        const w=1.07
        this.fin(j,base,[w*s,.153,z-.378],[s*w*.67,.137,z-1.73],[0,0,z-.764],.133)
        this.fin(j,[0,.064,z-.127],[.28*s,.22,z-.62],[.498*s,.209,z-1.23],[0,.1,z-.92],.083,vein)
        this.fin(j,base,[s*.141,.584,z-.245],[s*.517,.977,z-.638],[0,.12,z-.71],.118)
      } else {
        const glacial=this.kind==='frost', fire=this.kind==='emperor'
        const count=this.long ? 6 : 4
        for (let k=0;k<count;k++) {
          const t=k/(count-1), end=this.long ? 1.71 : 1.2
          const w=s*(.19+.723*t), h=fire ? .971-t*.817 : .364-t*.479
          this.fin(j,base,[w*.76,h*.61,z-.426],[w,h,z-end*(1.297-.842*t)],
            [s*.076,h*.38,z-.799],.118,k%2 ? vein : glacial ? ivory : crest)
        }
      }
    }
  }
  // Ventral armour follows the body sections, including both influences of
  // the cervical and caudal joints. The central keel leads each curved row.
  private plastron(spine:Section[]) {
    const fire=this.kind==='drake', base=this.dye[4], n=this.fine ? 8 : 4
    const bevel=this.fine ? [0,.106,.252,.911,1] : [0,.214,1]
    for(let i=this.fine ? 2 : 8; i<spine.length-1;i++) {
      const [z,y,w,h,j]=spine[i], [end,cy,rx,ry,next]=spine[i+1]
      const count=end-z>.431 ? 2 : 1
      for(let r=0;r<count;r++) for(const v of bevel) {
        for(let k=0;k<=n;k++) {
          const u=k/n*2-1, side=Math.abs(u), a=u*.783
          const t=(r+v)/count
          const lip=(1-side**3)*(.116*Math.sin(Math.PI*v)**.57+.027)
          const x=Math.sin(a)*mix(w,rx,t)*(1+lip)
          const height=mix(y,cy,t)-Math.cos(a)*mix(h,ry,t)*(1+lip)
          const hue=v===0 || v===1 ? (fire ? 0xb1542f : 0x9d5733) :
            v<.2 ? ivory : wash(base,fire ? 0xee8626 : 0xe89a33,side*.61)
          const offset=.18*side*(1-side*.39)*mix(w,rx,t)
          const id=this.vertex(x,height,mix(z,end,t)+offset,hue,j,(1.23-.45*v)*(1-.29*side),next,t)
          if(k && v>0) this.index.push(id-n-2,id-n-1,id,id-n-2,id,id-1)
        }
      }
    }
  }
  private drake() {
    const [skin,deep,crest,,belly] = this.dye
    const root = this.joint('chest',-1,0,0,0)
    const neck = this.joint('neck',root,0,.13,.92)
    const nape = this.joint('nape',neck,0,.47,1.51)
    const head = this.joint('head',nape,0,.968,2.05)
    const fire=this.kind==='drake', bone=this.kind==='bone', dark=this.kind==='black'
    const broad = fire ? 1.193 : bone ? .72 : dark ? 1.086 : .954
    const bulk = fire ? 1.126 : bone ? .79 : dark ? 1.077 : .982
    const spine: Section[] = [[-1.47,.024,.447,.438,root],[-.93,-.023,.783*broad,.627*bulk,root],
      [-.41,-.016,.856*broad,.792*bulk,root],[.42,0,.91*broad,.88*bulk,root],[.93,.104,.725*bulk,.739,neck],
      [1.25,.241,.563*bulk,.59,neck],[1.57,.519,.463*bulk,.521,nape],[1.84,.781,.417,.464,nape],[2.1,.938,.38,.393,head]]
    let last = root
    for (let i = 0; i < 10; i++) {
      const z = -1.52 - i*.396, radius = .435 - i*.041
      last = this.joint('tail'+i,last,0,0,z)
      spine.unshift([z,0,radius,radius,last])
      if (i%2 === 0 || this.fine) this.spur(last,0,radius-.04,z,.4-i*.026)
      if (bone) this.oval(last,ivory,0,0,z,radius+.076,radius+.076,.117,6)
    }
    this.loft(spine,bone ? deep : skin,belly)
    this.tailFan(last,spine[0][0])
    for (const s of [-1,1]) {
      this.leg(root,s,true,-.835)
      this.leg(root,s,false,.66)
      this.wing(root,s)
      // Overlapping enameled scales on each side of the ribcage.
      for (let i = 10; i < spine.length-1; i++) {
        const [z,y,w,h,j] = spine[i]
        this.scute(j,[s*w*.659,y+h*.731,z],wash(skin,crest,.32),w*.34,.55,s*.754)
        this.scute(j,[s*w*.901,y+h*.438,z-.075],wash(skin,crest,.16),w*.268,.49,s*1.09)
        if (this.fine) this.scute(j,[s*w*.994,y+h*.129,z-.106],wash(skin,deep,.29),.134,.367,s*1.436)
        const peak=y+h*.918
        if (bone) {
          this.ridge(j,[[[s*w*.21,peak,z],.134,belly],[[s*w*.914,y+h*.64,z-.098],.121,ivory],
            [[s*w*1.249,y+h*.16,z-.20],.093,ivory],[[s*w*1.216,y-h*.391,z-.205],.071,belly],
            [[s*w*.589,y-h*.721,z-.138],.018,ivory]],5)
          this.scute(j,[s*w,y,z+.127],this.dye[3],w*.26,.392,s*1.571)
        } else if (fire || dark) {
          const height=(i<16 ? 1 : .61)*(i%2 ? .89 : 1)
          this.fin(j,[s*w*.26,peak-.132,z+.17],[s*w*.49,peak+height*.461,z-.087],
            [s*w*(dark ? 1.27 : .63),peak+height*(dark ? .9 : .757),z-(dark ? 1.16 : .51)],
            [s*w*.211,peak-.101,z-.65],.139,dark ? 0xba65e9 : 0xff8732)
        } else if (this.kind==='frost') {
          const reach=i%2 ? .63 : .97
          this.fin(j,[s*w*.266,peak-.068,z+.067],[s*w*.66,peak+reach*.51,z-.011],
            [s*w*1.21,peak+reach,z-.35],[s*w*.75,peak-.099,z-.45],.158,0xafeeff)
        } else if (i<16) {
          this.fin(j,[s*w*.169,peak-.021,z+.13],[s*w*.424,peak+.23,z-.196],
            [s*w*.81,peak+.323,z-.882],[s*w*.51,peak-.109,z-.455],.095)
        }
      }
    }
    const plated=fire || this.kind==='wyvern'
    if(plated) this.plastron(spine)
    for (let i = 10; i < spine.length; i++) {
      const [z,y,w,h,j] = spine[i]
      if(plated) {
        const a=(i%2 ? .87 : 1)*(fire ? 1.07 : .759), sy=y+h
        this.ridge(j,[[[0,sy-.134,z+.049],.225,deep],[[0,sy+.118,z-.017],.213,skin],
          [[0,sy+a*.475,z-a*.216],.172,fire ? 0xff6c1f : 0x2698ee],
          [[0,sy+a*.69,z-a*.552],.095,crest],[[0,sy+a*(fire ? 1 : .747),z-a*.972],.004,crest]],
          this.fine ? 6 : 4,.77)
        if(this.fine) for(const s of [-1,1]) {
          this.fin(j,[0,sy-.04,z+.081],[s*.14,sy+.152,z+.117],
            [s*.098,sy+a*.49,z-a*.197],[s*.152,sy+.078,z-.232],.033,fire ? 0xffc23d : 0x8ceeff)
        }
        continue
      }
      this.spur(j,0,y+h-.046,z,this.kind === 'frost' ? .888 : i%2 ? .47 : .59)
      this.oval(j,i%2 ? belly : 0xe5b278,0,y-h*.853,z,w*.576,h*.21,.317,9)
    }
    if(plated) {
      for(const s of [-1,1]) {
        this.ridge(neck,[[[s*.034,-.249,1.468],.143,bronze],[[s*.312,-.266,1.374],.142,gold],
          [[s*.569,-.129,1.24],.128,gold],[[s*.659,.169,1.16],.105,bronze],
          [[s*.532,.499,1.158],.079,gold],[[s*.146,.791,1.201],.004,gold]],7)
        this.fin(neck,[s*.036,-.278,1.526],[s*.387,-.414,1.318],
          [s*.677,-.282,1.135],[s*.262,-.184,1.44],.076,gold)
        if(this.fine) this.ridge(neck,[[[s*.132,-.185,1.566],.048,this.dye[3]],
          [[s*.357,-.149,1.473],.049,crest],[[s*.551,-.004,1.345],.034,crest],
          [[s*.677,.162,1.253],.003,ivory]],5)
      }
    } else {
      this.oval(neck,bronze,0,.047,1.197,.74,.623,.269)
      this.oval(neck,gold,0,.052,1.234,.711,.619,.266)
    }
    this.oval(neck,deep,0,-.176,1.45,.254,.258,.125)
    this.oval(neck,crest,0,-.157,1.529,.168,.167,.117,8,1.9)
    // A cut jewel sits where the throat inflates. Nest the bright core
    // inside a bezel so the edge is legible while the breath is glowing.
    const throat=this.joint('throat',neck,0,-.17,1.566)
    const first=this.xyz.length/3
    for (const [r,depth,c] of [[1,.008,bronze],[1.04,.074,gold],[.87,.106,gold],[.79,.115,deep],
      [.735,.128,skin],[.414,.181,this.dye[3]]]) {
      const row=this.xyz.length/3
      for(let i=0;i<8;i++) {
        const a=i*tau/8, d=i%2 ? .85 : 1
        this.vertex(.172*r*d*Math.cos(a),-.17+.203*r*d*Math.sin(a),1.566+depth,c,throat,
          .898+.283*Math.sin(a)+.207*(i%2))
      }
      if(row>first)this.stitch(row-8,8)
    }
    const center=this.vertex(0,-.17,1.775,this.dye[3],throat,1.79)
    for(let i=0;i<8;i++)this.index.push(center-8+i,center-8+(i+1)%8,center)
    for (const s of [-1,1]) {
      for(let i=0;i<3;i++) {
        const h=.134*i, a=.497+i*.091
        this.fin(neck,[s*.095,-.267+h,1.479],[s*.264,-.364+h,1.481],
          [s*a,-.51+h,1.016],[s*.337,-.236+h,1.245],.062,i===0 ? gold : this.dye[3])
      }
    }
    this.head(head,.968,2.05)
  }
  private serpent() {
    const [skin,deep,crest,,belly] = this.dye
    const rings: Section[] = []
    for (let i = 0; i <= VERTEBRAE; i++) {
      const z = -STEP_LENGTH*i, r = .517 - Math.max(0,i-11)*.038
      const j = this.joint(i ? 'link'+i : 'head',-1,0,0,z)
      rings.unshift([z,0,r,r*.958,j,i%2 ? skin : deep])
      if (i === 0) { this.head(j,0,0); continue }
      const fiery=this.kind==='emperor'
      this.spur(j,0,r*.816,z,r*(fiery ? 1.48 : .89))
      this.spur(j,0,r*.825,z+.302,r*.72,fiery ? 0xff8121 : 0x99f4ff)
      if (i===VERTEBRAE) this.tailFan(j,z)
      for (const s of [-1,1]) {
        if (i === 4 || i === 13) this.leg(j,s,i===13,z)
        for (let row=0;row<3;row++) {
          const a = .65+row*.481
          this.scute(j,[s*r*Math.sin(a),r*Math.cos(a),z-.21*(row%2)],
            wash(skin,this.dye[3],.48-row*.16),.41*r,.82,a*s)
        }
        if (s===1 && (i === 4 || i === 13 || i === 2)) this.oval(j,gold,0,0,z,r+.068,r+.069,.212)
        if (i<20 && (fiery || i%3===0)) {
          this.fin(j,[s*r*.451,r*.684,z+.213],[s*r*.85,1.47*r,z-.077],
            [s*r*(fiery ? 1.29 : 2.03),r*(fiery ? 1.96 : .94),z-(fiery ? .648 : 1.17)],
            [s*r*.762,r*.592,z-.583],.108,fiery ? 0xffb331 : 0x7af4f8)
        }
      }
    }
    this.loft(rings,skin,belly)
  }
  finish() {
    const data = new VertexData(), normals: number[] = []
    VertexData.ComputeNormals(this.xyz,this.index,normals,{useRightHandedSystem:true})
    data.positions = this.xyz
    data.normals = normals
    data.indices = this.index
    data.colors = this.rgba
    data.uvs = this.uv
    if (this.fine) data.uvs2 = this.finishUV
    data.matricesIndices = this.joints
    data.matricesWeights = this.weights
    return { rig: this.rig, data }
  }
}

export class DragonSkins {
  private atlas?: ReturnType<typeof dragonAtlas>
  private inlays?: ReturnType<typeof enamel>
  private readonly materials = new Map<DragonKind,PBRMaterial>()
  private readonly sources = new Map<string,{ mesh: Mesh; rig: Joint[] }>()
  constructor(private readonly scene: Scene, private readonly fine: boolean) {}
  private material(kind: DragonKind) {
    const cached = this.materials.get(kind)
    if (cached) return cached
    const m = new PBRMaterial('Legion • '+kind+' scales', this.scene)
    m.albedoTexture = this.atlas ??= dragonAtlas(this.scene)
    m.roughness = finish[kind][0]
    m.metallic = finish[kind][1]
    if (this.fine) {
      const {metal,glow}=this.inlays ??= enamel(this.scene)
      m.useRoughnessFromMetallicTextureAlpha=false
      m.useRoughnessFromMetallicTextureGreen=true
      m.useMetallnessFromMetallicTextureBlue=true
      m.metallicTexture=metal
      m.metallic=.78
      m.emissiveTexture=glow
      const c=skins[kind][3]
      m.emissiveColor.set(linear[c>>16]*.69,linear[c>>8&255]*.69,linear[c&255]*.69)
    }
    m.backFaceCulling = false
    m.twoSidedLighting = false
    this.materials.set(kind,m)
    return m
  }
  private model(kind: DragonKind, royal: boolean, crown?: Award) {
    const key = kind + (royal ? '-regal' : '') + (crown ? '-'+crown.id : '')
    let source = this.sources.get(key)
    if (!source) {
      const mesh = new Mesh(key, this.scene)
      const { rig, data } = new Sculpt(kind,this.fine,royal,crown).finish()
      data.applyToMesh(mesh)
      mesh.setEnabled(false)
      mesh.material = this.material(kind)
      this.sources.set(key, source = {mesh,rig})
    }
    return source
  }
  // The serpent can coil beyond its bind-pose bounds in any direction.
  private bounds(mesh: Mesh, kind: DragonKind) {
    const r = kind === 'loong' || kind === 'emperor' ? 21 : 8
    mesh.setBoundingInfo(new BoundingInfo(new Vector3(-r,-r,-r),new Vector3(r,r,r)))
  }
  // Promotion changes the decoration only. Reuse the bind matrices and
  // shadow caster so even an airborne dragon keeps its current attack pose.
  promote(mesh: Mesh, kind: DragonKind, crown?: Award) {
    this.model(kind,true,crown).mesh.geometry!.applyToMesh(mesh)
    this.bounds(mesh,kind)
  }
  make(kind: DragonKind, royal: boolean, id: number, crown?: Award) {
    const source = this.model(kind,royal,crown)
    const mesh = source.mesh.clone(source.mesh.name+'-'+id,null,true)
    mesh.setEnabled(true)
    mesh.isPickable = false
    mesh.receiveShadows = true
    this.bounds(mesh,kind)
    const skeleton = mesh.skeleton = new Skeleton(mesh.name,mesh.name,this.scene)
    // Babylon's geometry pass expects boneSampler on skinned meshes.
    // Simpler pipelines can keep the small joint array in uniforms.
    skeleton.useTextureToStoreBoneMatrices = !!this.scene.geometryBufferRenderer
    const joint: Record<string,Bone> = {}
    for (const {name,parent,x,y,z} of source.rig) {
      const p = source.rig[parent]
      const local = p ? Matrix.Translation(x-p.x,y-p.y,z-p.z) : Matrix.Translation(x,y,z)
      joint[name] = new Bone(name,skeleton,skeleton.bones[parent] ?? null,local)
    }
    return {mesh,joint,skeleton}
  }
}
