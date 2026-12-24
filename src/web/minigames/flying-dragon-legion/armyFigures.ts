// The armoury. A profile is a stack of elliptical sections. The same joints
// carry the reduced shapes, so feet and hands stay put across LOD boundaries.
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { J, airborne, mounted, turn } from './armyRig'
import type { UnitDef } from './types'

type P = [number,number,number]
type Section = [y:number,r:number,d?:number,x?:number,z?:number]
type Contour = [z:number,y:number,rx:number,ry:number,x?:number]
const gold=0xffc052, bright=0xffeb94, steel=0xd7e6f6, pewter=0x8194af, silk=0xfffcdf, black=0x212033,
  hair=0x5b3029, skin=0xf1a375, belt=0x713d2d, wood=0xbf7344, coal=0x393044
const blue = [0x155df2,0x0d2866,0x63eaff], red = [0xea2434,0x641532,0xff8b38]
const linear = (c:number) => Math.pow((c&255)/255,2.2)

// Four bind-space swatches shared by every close formation. White leaves
// the vertex dye intact. Only broad threads and changes of grain survive
// at formation distance, where the instanced mesh uses solid dye instead.
export function armourSwatches() {
  const side=256, width=side*4, pixels=new Uint8Array(width*side*4)
  let state=9876281
  const noise=()=>((state=Math.imul(state,1664525)+1013904223)>>>24)/255
  for(let y=0;y<side;y++) {
    const grain=12*noise(),slope=8*Math.sin(y*.13)
    for(let x=0;x<side;x++) {
      const cell=(y*width+x)*4
      const warp=(x+y)%12, weft=(x+side*3-y)%12
      const dye=246-((warp===0||weft===0) ? 14:0)+((x^y)&1 ? 5:-3)
      const steel=244-12*noise()+grain+5*Math.sin(x*.26+slope)
      const gold=250-12*noise()+5*Math.sin(y*.39+x*.22)
      for(let material=0;material<4;material++) {
        const offset=cell+material*side*4
        const value=material===0 ? (x<16 ? 255:dye):material===1 ? steel:material===2 ? gold:255
        pixels[offset]=pixels[offset+1]=pixels[offset+2]=Math.min(255,value)
        pixels[offset+3]=255
      }
    }
  }
  return {width,height:side,pixels}
}

class Armoury {
  readonly p:number[]=[]
  readonly i:number[]=[]
  readonly c:number[]=[]
  readonly surface:number[]=[]
  readonly joints:number[]=[]
  readonly weights:number[]=[]
  readonly sides:number
  constructor(readonly fine:boolean,private readonly enamel?:number) { this.sides=fine ? 12 : 6 }
  private vertex(j:J,col:number,x:number,y:number,z:number) {
    this.p.push(x,y,z)
    if(this.fine) {
      const finish=col===steel||col===pewter ? 1:col===gold||col===bright ? 2:
        col===blue[2]||col===red[2] ? 3:0
      const grain=finish!==0||col===blue[0]||col===red[0]||col===blue[1]||col===red[1]
      // The mesh is assembled in bind space so that the pattern never
      // slides over a turning shield, cape, blade or airborne rider.
      const u=grain ? Math.min(.98,Math.max(.07,.5+.209*x+.166*z)):.03125
      const v=grain ? Math.min(.98,Math.max(.02,.254+.228*y-.108*z)):.5
      this.surface.push((finish+u)/4,v)
    }
    // A collected finish replaces the metal inlays only. Livery, shield and
    // plume retain the combat colour even when an enemy-coloured award is worn.
    if(this.enamel!==undefined && (col===gold||col===steel))col=this.enamel
    // The opaque VAT shader reserves alpha as an inlay mask. Only the
    // helmet and shoulder rims turn gold when a regiment is promoted.
    const inlay=!this.fine && col===steel && (j===J.left||j===J.right||j===J.head)
    const metal=!this.fine && (col===gold||col===steel||col===pewter||col===bright)
    // Bake the contact darkening under the helmet, belt and saddle into both
    // detail tiers. No extra sampling or material switch in a formation.
    const occlusion=j===J.head && col===skin ? 1-.31*Math.min(1,Math.max(0,(y-1.55)*8)):
      j===J.saddle && y<1.12 ? .74+.23*y:
      j===J.chest && y<1.26 ? .69+.31*Math.min(1,Math.max(0,(y-.85)*2.48)):
      j===J.cape ? .68+.3*Math.min(1,Math.max(0,1.48-y)):1
    this.c.push(occlusion*linear(col>>16),occlusion*linear(col>>8),occlusion*linear(col),inlay ? 0:metal ? .5:1)
    this.joints.push(j===J.cape && y<.893 ? J.hem:j,0,0,0)
    this.weights.push(1,0,0,0)
    return this.p.length/3-1
  }
  private join(start:number,n:number) {
    for(let k=0;k<n;k++) {
      const a=start+k,b=start+(k+1)%n
      this.i.push(a,a+n,b,b,a+n,b+n)
    }
  }
  private cap(start:number,n:number,top:boolean) {
    for(let k=2;k<n;k++) {
      if(top) this.i.push(start,start+k,start+k-1)
      else this.i.push(start,start+k-1,start+k)
    }
  }
  profile(j:J,col:number,sections:Section[],n=this.sides) {
    const first=this.p.length/3
    for(let r=0;r<sections.length;r++) {
      const [y,a,d=a,x=0,z=0]=sections[r]
      for(let k=0;k<n;k++) {
        const angle=k*turn/n
        this.vertex(j,col,x+a*Math.cos(angle),y,z+d*Math.sin(angle))
      }
      if(r) this.join(first+(r-1)*n,n)
    }
    this.cap(first,n,false)
    this.cap(first+(sections.length-1)*n,n,true)
  }
  // Cross sections through an animal, from the haunches toward the muzzle.
  // Separate dorsal, flank and underside colours wrap around one continuous skin.
  hide(j:J,back:number,side:number,underside:number,outline:Contour[],n=this.sides) {
    const first=this.p.length/3
    for(let r=0;r<outline.length;r++) {
      const [z,y,w,h,x=0]=outline[r]
      for(let k=0;k<n;k++) {
        const u=Math.cos(k*turn/n),v=-Math.sin(k*turn/n)
        const colour=v>.51 ? back:v<-.51 ? underside:side
        this.vertex(j,colour,x+u*w,y+v*h,z)
      }
      if(r) this.join(first+(r-1)*n,n)
    }
    this.cap(first,n,false)
    this.cap(first+(outline.length-1)*n,n,true)
  }
  oval(j:J,col:number,x:number,y:number,z:number,rx:number,ry=rx,rz=rx,n=this.sides) {
    const rings:Section[]=[]
    const steps=this.fine ? Math.max(3,Math.floor(n*.56)) : 2
    for(let k=0;k<=steps;k++) {
      const a=k*Math.PI/steps,r=Math.max(.025,Math.sin(a))
      rings.push([y-ry*Math.cos(a),rx*r,rz*r,x,z])
    }
    this.profile(j,col,rings,n)
  }
  rod(j:J,col:number,a:P,b:P,r:number,s=r,n=this.fine ? 7 : 4,flat=1) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],d=Math.hypot(x,y,z)
    const h=Math.hypot(x,y), u=h ? y/h : 1,v=h ? -x/h : 0
    const w=v*z/d,q=-u*z/d,t=(u*y-v*x)/d, start=this.p.length/3
    for(let k=0;k<2*n;k++) {
      const p=k<n ? a:b, size=k<n ? r:s
      const f=Math.cos(k*turn/n)*size,g=Math.sin(k*turn/n)*size*flat
      this.vertex(j,col,p[0]+u*f+w*g,p[1]+v*f+q*g,p[2]+t*g)
    }
    this.join(start,n)
    this.cap(start,n,false)
    this.cap(start+n,n,true)
  }
  face(j:J,col:number,...points:P[]) {
    const first=this.p.length/3
    points.forEach(([x,y,z])=>this.vertex(j,col,x,y,z))
    this.cap(first,points.length,false)
  }
  finish() {
    const data=new VertexData()
    const normals:number[]=[]
    VertexData.ComputeNormals(this.p,this.i,normals,{useRightHandedSystem:true})
    data.positions=this.p;data.normals=normals;data.colors=this.c;data.indices=this.i
    if(this.fine)data.uvs=this.surface
    data.matricesIndices=this.joints; data.matricesWeights=this.weights
    return data
  }
}

function soldier(a:Armoury,id:string,team:number[],rank:number) {
  const fine=a.fine, [coat,trim,gem]=team, crest=rank>1 ? gold:steel
  const ranger=id==='galer'||id==='gunner', rider=mounted(id), priest=id==='tide'
  const guardian=id==='warden', brute=id==='magma'||id==='colossus'
  const duelist=rider||guardian||id==='talon'
  const hot=id==='magma', imp=id==='bomber', hide=imp ? 0xee6347:skin
  const plate=brute ? hot ? 0x453448:0x6b828c : ranger ? trim:pewter
  // Swept temple wings for the round-shield line. Keep the outer quill
  // visible in the animated instanced mesh, even against a matching cloak.
  for(const s of [-1,1]) {
    if(id==='talon'||id==='wolf') {
      for(let k=0;k<(fine ? 3:1);k++) {
        const at=(u:number,v:number,w:number):P=>[s*(.289+u+.008*k),1.615+v,.127+w]
        const root=at(-.021,-.014,-.011), ridge=at(.039,.146-.043*k,-.179)
        const tip=at(.099-.022*k,.38-.114*k,-.394-.036*k)
        const top=at(.023,.221-.049*k,-.144)
        const bottom=at(.024,.061-.035*k,-.226)
        a.face(J.head,k===0 ? gold:steel,root,top,tip,ridge)
        a.face(J.head,k===1 ? gem:trim,root,ridge,tip,bottom)
        if(fine) {
          a.rod(J.head,bright,top,tip,.015,.003,4)
          a.rod(J.head,k===0 ? silk:gold,ridge,tip,.012,.002,4)
        }
      }
    }
    if(fine && (guardian||id==='boar')) {
      // Layered nape armour pivots below the horn with the jaw.
      for(let k=0;k<3;k++) {
        const at=(u:number,v:number,w:number):P=>[s*(.274+.008*k+u),1.677+v-.069*k,w]
        const point=at(.011,-.099,-.22), cheek=at(.009,-.063,.079)
        a.face(J.head,k===1 ? trim:coat,at(0,.036,.098),at(-.055,.019,-.245),point,cheek)
        a.rod(J.head,gold,point,cheek,.014,.011,5)
        a.rod(J.head,bright,at(.004,-.046,-.051),at(.035,-.046,-.051),.023,.014,5)
      }
    }
  }
  // Torso slopes, cuirass and hanging two-colour tabard.
  a.profile(J.waist,trim,[[.64,.32,.25],[.92,.216,.19]])
  a.profile(J.chest,coat,[[.83,.22,.19],[1.23,brute ? .41:.31,.241],[1.415,.205,.162]])
  a.profile(J.waist,belt,[[.795,.264,.229],[.914,.24,.208]])
  a.face(J.waist,coat,[-.143,.8,.231],[0,.458,.313],[.143,.8,.231])
  a.rod(J.waist,gold,[0,.86,.202],[0,.86,.251],.079,.056,4)
  a.rod(J.chest,gold,[0,1.228,.211],[0,1.228,.253],.079,.074,4)
  a.rod(J.chest,gem,[0,1.228,.251],[0,1.228,.301],.05,.012,4)
  if(fine) {
    a.rod(J.waist,gem,[0,.86,.245],[0,.86,.269],.038,.018,4)
    if(!brute&&!rider&&!priest&&!imp) {
      // A short reserve knife hangs behind the hip so the drawing arm
      // and the free edge of the shield can pass without striking it.
      a.rod(J.waist,belt,[.264,.79,.037],[.323,.512,-.347],.053,.021,7,.59)
      a.rod(J.waist,gold,[.311,.553,-.297],[.328,.499,-.363],.039,.006,6)
      a.rod(J.waist,crest,[.174,.784,.031],[.341,.784,.031],.021,.021,6)
      a.rod(J.waist,trim,[.264,.79,.037],[.236,.91,.194],.03,.025,6)
      a.oval(J.waist,gold,.236,.91,.194,.037,.037,.037,7)
    }
    for (let k=0;k<3;k++) {
      const y=.939+k*.071
      a.profile(J.chest,k===2 ? crest:plate,[[y,.256+k*.013,.221+k*.01],[y+.064,.249+k*.013,.217+k*.01]])
    }
    for(const s of [-1,1]) {
      a.rod(J.chest,rank>1 ? gold:silk,[s*.22,1.32,.13],[0,1.139,.242],.033,.043,5)
      a.rod(J.chest,bright,[s*.23,1.34,.128],[s*.19,1.3,.192],.044,.034,6)
      a.rod(J.waist,gold,[s*.144,.812,.234],[0,.46,.311],.014,.018)
      a.oval(J.waist,belt,s*.268,.789,0,.073,.097,.117,7)
      for(let j=0;j<3;j++) {
        const y=1.12-j*.072
        a.rod(J.chest,j===0 ? bright:crest,[0,y,.255],[s*.202,y+.047,.157],.021,.009,5)
        a.oval(J.chest,gold,s*.151,y+.016,.209,.016,.017,.019,6)
      }
      a.face(J.waist,trim,[s*.126,.795,.242],[s*.243,.775,.132],[s*.299,.559,.121],[s*.177,.502,.197])
      a.rod(J.waist,crest,[s*.295,.568,.139],[s*.173,.503,.206],.014,.017,5)
      if(duelist) {
        // Bridged breastplate. The outer lames return behind the upper
        // arm so even a raised buckler leaves the collar in silhouette.
        const plateAt=(x:number,y:number,z:number):P=>[x*s,y,z]
        const throat=plateAt(0,1.178,.268),tip=plateAt(.249,1.386,.127)
        const flare=plateAt(.291,1.265,.157),wing=plateAt(.19,1.234,.235)
        a.face(J.chest,crest,throat,tip,flare,wing)
        a.face(J.chest,trim,throat,wing,plateAt(.221,1.173,.189),plateAt(0,1.114,.269))
        a.face(J.chest,bright,throat,wing,plateAt(.221,1.263,.215))
        a.rod(J.chest,gold,wing,flare,.011,.022,5)
        for(let l=0;l<2;l++) {
          const z=.216-.012*l
          a.face(J.waist,l ? trim:coat,plateAt(.115,.807-.108*l,z),plateAt(.254,.783-.092*l,z-.071),
            plateAt(.293,.673-.096*l,z-.079),plateAt(.191,.637-.108*l,z+.019))
          a.rod(J.waist,crest,plateAt(.293,.673-.096*l,z-.079),plateAt(.191,.637-.108*l,z+.019),.011,.015,5)
        }
      }
    }
  }
  // The cape follows the shoulders before it flares over the back of the
  // belt. Paired bands follow the folds rather than intersecting a flat decal.
  const pleats=fine ? 12:4
  const cloth=(k:number,t:number,d=0):P=>{
    const u=k/pleats-.5
    return [u*(.524+.342*t),1.365-t*(.98-.3*Math.abs(u)-.031*(k%2)),
      -.191-.343*t+.047*t*t+.059*(k%2)*t+.05*u*u-d]
  }
  for(let k=0;k<pleats;k++) {
    const col=k%2 ? trim:coat
    const strip=(color:number,u:number,v:number)=>{
      a.face(J.cape,color,cloth(k+1,u),cloth(k+1,v),cloth(k,v),cloth(k,u))
    }
    if(fine) {
      strip(k%2 ? coat:trim,0,.126)
      strip(rank>1 ? gold:steel,.126,.153)
      strip(k===0||k===pleats-1 ? gold:col,.153,.537)
      strip(k===0||k===pleats-1 ? gold:col,.537,.864)
      strip(rank===3 ? gem:gold,.864,.902)
      strip(col,.902,1)
      if(k%2) a.face(J.cape,k===pleats-1 ? bright:silk,
        cloth(k,.919,.003),cloth(k,.976,.003),cloth(k+1,.919,.003))
    } else {
      strip(col,0,.537)
      strip(col,.537,1)
    }
  }
  if(fine) {
    const insignia=(x:number,y:number):P=>[x,y,-.253-(1.26-y)*.324]
    for(const s of [-1,1]) {
      for(let i=0;i<3;i++) {
        const h=1.18-i*.068,u=.246-i*.047
        a.face(J.cape,i===0 ? gold:silk,insignia(s*.024,h-.16),insignia(s*u,h),
          insignia(s*(u-.035),h-.076),insignia(s*.043,h-.199))
      }
    }
    a.face(J.cape,gold,insignia(0,1.189),insignia(.067,1.029),insignia(0,.776),insignia(-.067,1.029))
    a.rod(J.cape,gem,[0,1.029,-.331],[0,1.029,-.377],.046,.006,4)
  } else a.face(J.cape,silk,[0,1.26,-.235],[.087,1.062,-.31],[0,.91,-.384],[-.087,1.062,-.31])
  a.profile(J.chest,trim,[[1.278,.269,.214],[1.404,.245,.211]])
  // Face, hair, eye whites and brows are recessed beneath the brow guard.
  const face=brute ? plate:hide
  const locks=imp ? 0x601c22:ranger ? id==='galer' ? 0xaa5029:0x532236:rider ? 0x312334:hair
  if(fine) a.profile(J.head,face,[
    [1.377,.075,.082,0,.119],[1.424,.157,.136,0,.099],
    [1.492,.208,.182,0,.075],[1.577,.232,.219,0,.054],
    [1.687,.224,.224,0,.051],[1.793,.175,.181,0,.034],
  ],16)
  else {
    a.profile(J.head,face,[[1.377,.13,.14,0,.065],[1.56,.227,.23,0,.051],[1.71,.219,.226,0,.052]],8)
    a.profile(J.head,hair,[[1.425,.182,.164,0,-.06],[1.717,.282,.221,0,-.065]])
    if(!duelist)for(const s of [-1,1])
      a.face(J.head,0x792f32,[0,1.468,.269],[0,1.493,.269],[.064*s,1.476,.248])
    for(const s of [-1,1]) {
      const x=s*.103
      const eye=(u:number,v:number,w:number):P=>[x+s*u,v,w-.57*u]
      a.face(J.head,silk,eye(-.059,1.621,.266),eye(-.052,1.582,.266),eye(.052,1.563,.266),eye(.059,1.65,.266))
      a.face(J.head,brute ? gem:black,eye(-.047,1.627,.273),eye(-.042,1.571,.273),eye(.018,1.562,.273),eye(.024,1.641,.273))
      a.face(J.head,hair,eye(-.074,1.622,.278),eye(.072,1.681,.278),eye(.064,1.644,.278))
      a.face(J.head,silk,eye(-.036,1.621,.277),eye(-.026,1.596,.277),eye(-.007,1.627,.277))
      a.rod(J.head,plate,[s*.215,1.731,.143],[s*.199,1.47,.153],.066,.042)
      a.face(J.head,gold,[s*.297,1.676,.131],[s*.236,1.432,.183],[s*.235,1.603,.228])
      if(guardian||id==='boar') {
        a.face(J.head,coat,[s*.28,1.68,.101],[s*.286,1.44,.106],[s*.255,1.487,-.203],[s*.242,1.681,-.243])
        a.face(J.head,gold,[s*.291,1.503,.112],[s*.286,1.466,.097],[s*.265,1.501,-.218])
      }
      if (guardian || brute || id==='boar' || imp) a.rod(J.head,gold,[s*.181,1.793,0],[s*.383,2.07,-.036],.095,.003)
    }
  }
  if (fine) {
    a.oval(J.head,locks,0,1.611,-.062,.257,.239,.217)
    a.profile(J.head,face,[[1.54,.026,.026,0,.26],[1.563,.037,.041,0,.275],[1.64,.013,.017,0,.269]],8)
    for(let k=-3;k<=3;k++) {
      const z=-.241+.009*k*k
      a.rod(J.head,k%2 ? locks:hair,[k*.061,1.584,z],[k*.077,1.36+.025*(k%2),z-.064],.077,.003,6)
      if(!brute && Math.abs(k)>1)
        a.rod(J.head,locks,[k*.063,1.719,.181],[(k-.32)*.056,1.636+.013*k,.229],.044,.004,5)
    }
    for(const s of [-1,1]) {
      a.oval(J.head,silk,s*.099,1.611,.243,.058,.049,.03,10)
      a.oval(J.head,brute ? gem:rider ? trim:0x663126,s*.091,1.605,.266,.038,.045,.018,9)
      a.oval(J.head,brute ? bright:black,s*.089,1.613,.279,.024,.033,.008,8)
      a.oval(J.head,silk,s*.08,1.629,.287,.011,.012,.005,6)
      a.rod(J.head,locks,[s*.031,1.643,.282],[s*.16,1.673,.233],.014,.022,6)
      a.rod(J.head,locks,[s*.155,1.671,.239],[s*.173,1.654,.201],.02,.01,5)
      if(!duelist)a.rod(J.head,0x792f32,[s*.058,1.477+.006*s,.236],[0,1.483,.261],.006,.011,6)
      else {
        // Lowered brows, a shadow at the outer eyelid and reflected light
        // beneath the pupil hold the expression under the visor.
        a.rod(J.head,black,[s*.027,1.631,.286],[s*.145,1.661,.253],.012,.021,5)
        a.rod(J.head,locks,[s*.117,1.568,.256],[s*.153,1.581,.238],.006,.002,4)
        a.face(J.head,rider ? gem:0xe6904a,[s*.073,1.583,.28],[s*.106,1.58,.279],[s*.084,1.572,.277])
        a.face(J.head,0xdf855f,[s*.061,1.54,.262],[s*.142,1.548,.228],[s*.147,1.532,.219])
      }
      a.rod(J.head,locks,[s*.201,1.694,.153],[s*.176,1.47,.199],.047,.006)
      a.oval(J.head,face,s*.221,1.523,.036,.049,.069,.041,7)
      a.rod(J.head,plate,[s*.222,1.734,.139],[s*.2,1.445,.151],.066,.036)
      a.rod(J.head,gold,[s*.241,1.612,.174],[s*.218,1.438,.174],.018,.013)
      a.rod(J.head,trim,[s*.198,1.612,.124],[s*.287,1.612,.124],.081,.073,8)
      a.rod(J.head,crest,[s*.281,1.612,.124],[s*.306,1.612,.124],.055,.047,8)
      a.rod(J.head,gem,[s*.301,1.612,.124],[s*.331,1.612,.124],.029,.003,5)
      // Raised fluted cheek plates, turned back to leave the eyes visible.
      if(!ranger && !priest && !imp) {
        const tab=(u:number,y:number,z:number):P=>[s*u,y,z]
        const hinge=tab(.263,1.607,.159),ridge=tab(.253,1.487,.177),end=tab(.192,1.409,.14)
        a.face(J.head,crest,hinge,tab(.199,1.546,.218),tab(.165,1.437,.196),end,ridge)
        a.face(J.head,trim,hinge,ridge,end,tab(.235,1.476,.097))
        a.rod(J.head,bright,hinge,ridge,.012,.01,4)
        a.rod(J.head,gold,ridge,end,.011,.006,4)
        a.face(J.head,coat,tab(.248,1.531,.189),tab(.205,1.523,.218),tab(.191,1.461,.193))
      }
      if(guardian||rider) {
        a.rod(J.head,0x903d33,[s*.113,1.565,.251],[s*.147,1.524,.212],.007,.002,4)
        a.rod(J.head,locks,[s*.128,1.418,.196],[s*.06,1.361,.238],.044,.008,6)
      }
      if(imp||brute||guardian||id==='boar') {
        a.rod(J.head,gold,[s*.202,1.822,0],[s*.34,1.962,-.026],.083,.051)
        a.rod(J.head,bright,[s*.34,1.962,-.026],[s*.336,2.126,-.04],.051,.003)
      }
    }
  }
  if(duelist) {
    // The upper lip remains fixed. Its socket opens the mouth vertically
    // for a cry at the instant of the charge, then draws it shut again.
    for(const s of [-1,1]) {
      const lip=(u:number,y:number,d=0):P=>[-.33+s*u,.965-y,.16-u*.28-y*.091+d]
      a.face(J.arrow,0x591d29,lip(0,0),lip(.057,.009),lip(.069,.043),lip(.033,.069),lip(0,.074))
      if(fine) {
        a.face(J.arrow,0xffebc3,lip(0,.008,.004),lip(.052,.013,.004),lip(.048,.026,.004),lip(0,.022,.004))
        a.face(J.arrow,0xcb5e57,lip(0,.047,.004),lip(.039,.052,.004),lip(.027,.065,.004),lip(0,.068,.004))
        a.face(J.arrow,0x832b2b,lip(.056,.008),lip(.079,.046),lip(.047,.057))
      }
    }
  }
  const helm=brute ? plate : ranger||priest ? coat : crest
  if(ranger||priest) {
    a.profile(J.head,helm,[[1.69,.319,.33,0,-.031],[1.87,.26,.29,0,-.08],[2.025,.039,.041,0,-.229]])
    a.oval(J.head,trim,0,1.638,-.097,.289,.296,.247)
    a.profile(J.head,rank>1 ? gold:silk,[[1.69,.321,.331,0,-.028],[1.724,.315,.33,0,-.04]])
    if(fine) {
      for(const s of [-1,1]) {
        a.rod(J.head,coat,[s*.274,1.705,.074],[s*.205,1.383,.095],.046,.082)
        a.rod(J.head,bright,[s*.215,1.78,.172],[s*.392,1.993,-.011],.042,.003)
        for(let j=0;j<3;j++) {
          a.rod(J.head,j===1 ? gold:gem,[s*.249,1.719+j*.031,.144-j*.039],
            [s*(.33+j*.03),1.846+j*.04,-.175-j*.036],.044,.004,6,.46)
        }
      }
      a.rod(J.head,gold,[0,1.711,.266],[0,1.74,.321],.061,.038,4)
      a.rod(J.head,gem,[0,1.736,.317],[0,1.76,.343],.043,.004,4)
    }
  } else {
    a.profile(J.head,helm,[[1.68,.295,.31],[1.824,.274,.275],[1.937,.13,.179],[1.962,.064,.084]])
    a.profile(J.head,trim,[[1.653,.294,.316],[1.719,.315,.333]])
    a.profile(J.head,gold,[[1.688,.318,.336],[1.722,.316,.337]])
    if(rider||guardian||id==='talon') {
      // Peaked visor with an enamel brow and a raised double arch. The
      // coloured field stays visible over a shield, even at map elevation.
      for(const s of [-1,1]) {
        const brow=(u:number,h:number,d:number):P=>[s*u,h,d]
        const spine=brow(0,1.938,.169),corner=brow(.176,1.725,.297)
        const crown=brow(.163,1.884,.211),root=brow(0,1.718,.352)
        a.face(J.head,trim,root,spine,crown,corner)
        a.face(J.head,coat,root,brow(.056,1.863,.27),crown,corner)
        a.face(J.head,bright,root,corner,brow(.128,1.757,.319))
        // Extend a fluted ridge back from the visor. Keep the dark and
        // bright facets in the reduced mesh so the casque reads in profile.
        const peak=brow(.139,1.941,.117),temple=brow(.308,1.721,.126)
        const nape=brow(.281,1.724,-.161),flute=brow(.318,1.843,.022)
        const rear=brow(.151,1.942,-.099),ridge=brow(.282,1.841,-.143)
        a.face(J.head,trim,temple,flute,ridge,nape)
        a.face(J.head,coat,peak,flute,ridge,rear)
        a.face(J.head,gold,peak,temple,flute)
        a.face(J.head,bright,temple,flute,brow(.346,1.761,.057))
        if(!fine) {
          a.face(J.head,bright,root,spine,brow(.044,1.779,.334))
          a.face(J.head,gem,root,brow(.05,1.725,.342),brow(0,1.658,.351))
        }
        if(fine) {
          a.rod(J.head,gold,peak,temple,.016,.022,5)
          a.rod(J.head,bright,flute,ridge,.015,.008,5)
          a.rod(J.head,gold,flute,rear,.014,.012,5)
          a.face(J.head,rider ? bright:gem,brow(.244,1.901,.024),brow(.295,1.86,-.065),brow(.216,1.916,-.087))
          a.rod(J.head,gold,corner,crown,.013,.01,5)
          a.rod(J.head,bright,crown,spine,.012,.009,5)
          a.face(J.head,silk,brow(.031,1.77,.329),brow(.13,1.817,.273),brow(.063,1.811,.301))
          a.face(J.head,crest,brow(.033,1.783,.321),brow(.056,1.902,.231),brow(.093,1.824,.284))
        }
      }
    }
    if(fine) {
      for(const s of [-1,1]) {
        a.rod(J.head,trim,[s*.074,1.938,.137],[s*.165,1.854,.208],.022,.031,6)
        a.rod(J.head,trim,[s*.165,1.854,.208],[s*.208,1.716,.217],.031,.019,6)
        a.rod(J.head,gold,[s*.066,1.924,.176],[s*.139,1.822,.245],.019,.015,6)
        a.rod(J.head,gold,[s*.139,1.822,.245],[s*.151,1.716,.267],.015,.023,6)
        for(let j=0;j<4;j++) {
          const angle=.342+j*.48
          a.oval(J.head,bright,s*.308*Math.sin(angle),1.704,.337*Math.cos(angle),.018,.018,.021,6)
        }
      }
      a.rod(J.head,gold,[0,1.911,.102],[0,1.72,.329],.046,.041)
      a.rod(J.head,gold,[0,1.72,.326],[0,1.546,.31],.036,.018,5)
      a.rod(J.head,gem,[0,1.724,.347],[0,1.724,.393],.055,.018,4)
    }
    a.profile(J.mane,coat,[[1.919,.078,.11],[2.064,.094,.191,0,-.034],[2.16,.06,.163,0,-.112],[2.189,.022,.113,0,-.161]])
    if(!fine) {
      a.face(J.mane,coat,[0,1.958,-.016],[.034,2.156,-.136],[0,2.097,-.392],[-.018,1.883,-.511])
      a.face(J.mane,gem,[0,2.055,-.187],[0,1.976,-.382],[0,1.924,-.429])
    } else {
      for(let k=0;k<4;k++) {
        const y=1.976+k*.047
        a.hide(J.mane,k===3 ? gem:coat,k===2 ? gem:coat,trim,[
          [-.529+k*.014,y-.217+k*.043,.004,.006],[-.298,y-.029,.055,.069],[-.141,y,.082,.064],
        ],7)
      }
      for(const s of [-1,1])
        a.rod(J.mane,trim,[s*.071,1.973,.027],[s*.059,2.091,-.191],.025,.009,5)
      a.profile(J.head,gold,[[1.918,.127,.138],[1.98,.126,.146]])
    }
  }
  for(let k=0;k<2;k++) {
    const s=k ? 1:-1, x=s*.33, leg=s*.145
    const shoulder=J.left+k,fore=J.elbowL+k,palm=J.handL+k,thigh=J.thighL+k,shin=J.shinL+k,foot=J.footL+k
    a.rod(thigh,trim,[leg,.812,0],[leg,.442,.015],.131,.097)
    a.rod(shin,plate,[leg,.49,.015],[leg,.11,0],.123,.082)
    if(fine) a.oval(foot,black,leg,.103,.066,.127,.111,.194)
    else {
      a.profile(foot,black,[[.002,.122,.185,leg,.066],[.121,.126,.194,leg,.07],[.184,.092,.111,leg,.041]],5)
      a.rod(shin,crest,[leg,.41,.092],[leg,.411,.164],.114,.079,4)
    }
    a.rod(shoulder,trim,[s*.289,1.293,0],[x,.957,0],.117,.094)
    a.rod(fore,plate,[x,.966,-.04],[x,.965,.302],.101,.078)
    a.oval(palm,brute ? plate:belt,x,.965,.328,brute ? .199:.104,brute ? .2:.11,brute ? .228:.11)
    const width=brute ? .269:ranger ? .142:.185
    a.profile(shoulder,coat,[[1.155,width,.19,x],[1.316,width*.91,.191,x],[1.424,.084,.105,x]])
    a.profile(shoulder,crest,[[1.153,width*1.04,.201,x],[1.215,width*1.035,.205,x]])
    if(!fine) {
      a.face(shoulder,gold,[x+s*width,1.15,.015],[x+s*(width+.064),1.438,-.093],[x+.036*s,1.316,.154])
      a.face(shoulder,gem,[x-.05,1.261,.201],[x,1.349,.191],[x+.05,1.261,.201],[x,1.203,.206])
      a.face(J.chest,gold,[s*.244,1.347,.119],[0,1.165,.263],[0,1.084,.25])
      a.face(J.waist,crest,[s*.119,.764,.213],[s*.278,.712,.086],[s*.213,.5,.173])
      if(duelist) {
        a.face(J.chest,bright,[.239*s,1.357,.154],[0,1.185,.274],[.107*s,1.189,.257])
        a.face(J.chest,trim,[.201*s,1.208,.215],[.232*s,1.108,.189],[0,1.013,.243],[0,1.071,.254])
        a.face(J.chest,gold,[.212*s,1.126,.204],[0,1.061,.264],[0,1.021,.252])
        a.face(shoulder,trim,[x+s*.122,1.196,.152],[x+s*.276,1.365,-.178],[x+s*.264,1.131,-.038])
      }
    }
    if(fine) {
      if(!brute && !ranger) {
        // Convex shoulder lames sweep back over the arm. A bright outer
        // bevel reads from the side even with a raised guard.
        const lame=(u:number,y:number,z:number):P=>[x+s*u,y,z]
        for(let layer=0;layer<2;layer++) {
          const lift=layer*.073
          const front=lame(.105+lift,1.257-lift,.162),spine=lame(.199+lift,1.335-lift,.015)
          const back=lame(.234+lift,1.39-lift,-.219),below=lame(.194+lift,1.218-lift,-.071)
          a.face(shoulder,layer ? trim:coat,front,spine,back,below)
          a.face(shoulder,layer ? plate:crest,front,spine,back,lame(.056,1.291-lift,-.135))
          a.rod(shoulder,gold,front,below,.017,.014,5)
          a.rod(shoulder,bright,below,back,.013,.005,5)
          a.rod(shoulder,crest,lame(.184+lift,1.266-lift,.039),lame(.226+lift,1.266-lift,.039),.029,.016,5)
        }
      }
      if(duelist) {
        // A three-piece sabot follows the toe, independent of the greave.
        const toe=(u:number,y:number,z:number):P=>[leg+u,y,z]
        for(const dir of [-1,1]) {
          const outer=toe(.135*dir,.084,.191),tip=toe(.086*dir,.066,.281)
          const arch=toe(0,.203,.216),seam=toe(.103*dir,.173,.194)
          a.face(foot,crest,arch,seam,outer,tip)
          a.face(foot,plate,arch,toe(0,.073,.304),tip)
          a.rod(foot,bright,arch,seam,.011,.006,4)
          a.rod(foot,trim,toe(0,.069,.299),tip,.019,.013,5)
          const crestAt=toe(.1*dir,.358,.087)
          a.face(shin,trim,crestAt,toe(0,.389,.153),toe(0,.167,.127),toe(.073*dir,.222,.091))
          a.face(shin,crest,crestAt,toe(0,.319,.168),toe(0,.167,.127))
        }
        a.rod(shin,bright,toe(0,.416,.168),toe(0,.179,.139),.02,.006,4)
        // Vambrace extending onto the back of the hand. Keep the fingers
        // separate from the grip as the wrist snaps around a shield.
        const cuff=(u:number,y:number,z:number):P=>[x+s*u,.965+y,.33+z]
        a.rod(palm,trim,cuff(0,0,-.102),cuff(0,0,-.041),.112,.118,7)
        a.rod(palm,crest,cuff(0,0,-.07),cuff(0,0,-.047),.118,.124,7)
        for(const axis of [-1,1]) {
          const pin=cuff(.124,0,.054)
          const knuckle=cuff(.081,.079*axis,.081)
          a.face(palm,axis===1 ? crest:plate,cuff(.081,.068*axis,-.073),knuckle,pin,cuff(.117,0,-.078))
          a.rod(palm,bright,pin,knuckle,.011,.008,4)
        }
        a.rod(palm,gem,cuff(.119,0,.002),cuff(.145,0,.002),.038,.006,4)
      }
      if(rider) {
        const ankle=J.footL+k
        a.rod(ankle,gold,[leg-.133,.024,.108],[leg+.133,.024,.108],.021,.023,6)
        for(const dir of [-1,1]) a.rod(ankle,wood,[leg+dir*.133,.024,.108],[leg,.264,.09],.017,.019,6)
      }
      a.oval(shin,crest,leg,.436,.111,.114,.129,.054,9)
      a.rod(shin,gold,[leg,.274,0],[leg,.314,0],.115,.118)
      a.rod(shin,belt,[leg,.158,0],[leg,.204,0],.109,.111)
      a.oval(foot,plate,leg,.104,.179,.128,.092,.104,8)
      a.rod(shin,trim,[leg,.416,.142],[leg,.417,.176],.079,.062,5)
      a.rod(shin,bright,[leg,.4,.173],[leg,.477,.176],.034,.005,5)
      a.rod(foot,black,[leg,.036,.059],[leg,.069,.059],.126,.136,9,1.46)
      a.rod(foot,crest,[leg-.101,.144,.186],[leg+.101,.144,.186],.035,.035,6)
      a.profile(shoulder,plate,[[1.079,width*.772,.141,x],[1.162,width*.956,.175,x]])
      a.profile(shoulder,gold,[[1.079,width*.786,.151,x],[1.106,width*.835,.164,x]])
      a.rod(shoulder,trim,[x,1.261,.171],[x,1.261,.221],.09,.071,5)
      a.rod(shoulder,gem,[x,1.261,.214],[x,1.261,.25],.055,.005,5)
      a.profile(shoulder,gold,[[1.311,width*.954,.194,x],[1.344,width*.85,.177,x]])
      if(rank>1) for(let j=0;j<rank;j++) {
        a.rod(shoulder,j%2 ? gold:steel,[x+s*.06,1.291,.105-j*.092],[x+s*(.175+j*.044),1.512-j*.042,.083-j*.131],.076,.005,5)
      }
      for(const z of [.064,.24]) a.rod(fore,gold,[x,.965,z],[x,.965,z+.033],.112,.106)
      for(let j=0;j<2;j++) {
        const z=.088+j*.077
        a.rod(fore,j===0 ? trim:coat,[x,.965,z],[x,.965,z+.068],.101,.092,8)
        a.rod(fore,gold,[x+s*.095,.974,z],[x+s*.089,1.018,z+.064],.014,.011,5)
      }
      a.rod(fore,crest,[x+s*.083,.965,.131],[x+s*.116,.965,.131],.047,.038,6)
      a.rod(fore,gem,[x+s*.116,.965,.131],[x+s*.143,.965,.131],.029,.005,5)
      a.oval(palm,belt,x-s*.078,1.027,.367,.049,.06,.053,7)
      for(let j=0;j<3;j++) a.oval(palm,crest,x+s*.069,1.018-j*.052,.361,.042,.029,.069,6)
    }
  }
  if(rank===3 || !fine) {
    const marker=a.c.length
    a.rod(J.chest,wood,[-.21,.94,-.228],[-.21,2.38,-.32],.023,.023,fine ? 7:3)
    if(fine) a.rod(J.chest,gold,[-.21,2.346,-.319],[-.21,2.475,-.325],.054,.004,5)
    const flag=(t:number,h:number,d=0):P=>[-.21+.066*Math.sin(t*turn)+d,2.314-.399*h-.075*t,-.316-.738*t+.024*h]
    const panels=fine ? 4:1
    for(let h=0;h<panels;h++) {
      const p=h/panels,q=(h+1)/panels
      const notch=q===1 ? .79:q
      a.face(J.standard,coat,flag(p,.06),flag(q,.06),flag(notch,.5),flag(p,.5))
      a.face(J.standard,trim,flag(p,.5),flag(notch,.5),flag(q,.94),flag(p,.94))
      if(fine) for(const edge of [0,.94]) a.face(J.standard,gold,flag(p,edge),flag(q,edge),flag(q,edge+.06),flag(p,edge+.06))
    }
    if(fine) {
      for(const s of [-1,1]) {
        const offset=.021*s
        for(const dx of [-1,1]) {
          const tip=.37+.146*dx
          a.face(J.standard,bright,flag(.37,.119,offset),flag(tip,.469,offset),flag(.37,.859,offset))
          a.face(J.standard,silk,flag(tip,.49,offset),flag(tip+.124*dx,.214,offset),flag(tip+.07*dx,.541,offset))
        }
      }
    } else {
      // Use the existing instance tier to show standards only after promotion.
      for(let j=marker+3;j<a.c.length;j+=4)a.c[j]=2
    }
  }
  if(priest) {
    // The hanging stole stays with the waist rather than the casting hand.
    a.profile(J.waist,silk,[[.239,.407,.329],[.365,.368,.291],[.824,.228,.205]])
    a.profile(J.waist,gem,[[.274,.409,.329],[.325,.395,.325]])
    for(const s of [-1,1]) {
      a.face(J.waist,coat,[s*.064,.814,.237],[s*.163,.817,.211],[s*.235,.331,.316],[s*.131,.173,.34])
      a.rod(J.head,gold,[s*.183,1.917,.032],[s*.269,2.142,-.117],.053,.002)
    }
    a.rod(J.head,gem,[0,1.797,.248],[0,2.192,.024],.069,.007,4)
    if(fine) for(let k=0;k<12;k++) {
      const angle=k*turn/12
      a.oval(J.head,gold,.394*Math.cos(angle),1.846+.393*Math.sin(angle),-.333,.032,.034,.054,6)
      a.rod(J.head,bright,[.394*Math.cos(angle),1.846+.393*Math.sin(angle),-.333],
        [.394*Math.cos(angle+turn/12),1.846+.393*Math.sin(angle+turn/12),-.333],.012,.012,5)
    }
  }
  if(brute) {
    // Hexagonal jaw plates, exposed elemental core and a fan of mineral spines.
    a.profile(J.head,plate,[[1.368,.249,.249,0,.024],[1.529,.307,.29,0,.044]],8)
    a.rod(J.chest,trim,[0,1.18,.177],[0,1.18,.304],.196,.17,6)
    a.rod(J.chest,gem,[0,1.18,.284],[0,1.18,.393],.139,.054,6)
    for(let k=0;k<2;k++) {
      const s=k ? 1:-1
      a.rod(J.head,plate,[s*.064,1.408,.262],[s*.117,1.498,.308],.053,.033,4)
      a.rod(J.head,gem,[s*.055,1.62,.29],[s*.162,1.648,.244],.021,.034,4)
      if(fine) {
        for(let q=0;q<4;q++) {
          const x=.039+q*.052
          a.rod(J.head,q%2 ? gem:trim,[s*x,1.498,.328-.3*x],[s*x,1.412,.289-.33*x],.017,.011,4)
        }
        a.rod(J.chest,gem,[s*.137,1.225,.261],[s*.237,1.319,.186],.016,.01,5)
        a.rod(J.chest,gem,[s*.186,1.119,.243],[s*.272,1.061,.177],.015,.008,4)
        a.rod(J.shinL+k,plate,[s*.145,.15,0],[s*.145,.389,0],.148,.161,8)
        a.rod(J.shinL+k,gem,[s*.145,.238,0],[s*.145,.273,0],.168,.166,8)
      }
      for(let p=0;p<(fine ? 4:2);p++) {
        const x=.334+p*.07
        a.rod(J.left+k,hot ? 0x402936:0xaaaebd,[s*x,1.264,-.066],
          [s*(x+.09),1.768-p*.107,-.269],.117,.026,5)
        a.rod(J.left+k,gem,[s*x,1.301,-.034],[s*(x+.103),1.661-p*.092,-.15],.062,.002,4)
      }
    }
  }
  if(imp) for(const s of [-1,1]) {
    a.rod(J.head,hide,[s*.187,1.567,.057],[s*.472,1.744,-.014],.107,.004,5)
    a.rod(J.head,silk,[s*.067,1.46,.252],[s*.086,1.569,.265],.026,.004,5)
    if(fine) a.rod(J.head,gold,[s*.319,1.541,.016],[s*.319,1.641,.016],.018,.033)
  }
  weapons(a,id,team,rank)
}

function weapons(a:Armoury,id:string,[coat,trim,gem]:number[],rank:number) {
  const L=J.handL,R=J.handR, f=a.fine
  if(id==='galer' || id==='gunner') {
    // Bow tips are the pivots of two independently stretched string bones.
    const cross=id==='gunner'
    for(let k=0;k<2;k++) {
      const s=k ? 1:-1
      const p=(d:number,z:number):P=>cross ? [-.33+s*d*.88,.968,z]:[-.33,.965+s*d,z]
      a.rod(L,wood,p(0,.33),p(.422,.329),.044,.036)
      a.rod(L,gold,p(.422,.329),p(.725,.16),.042,.016)
      if(f) {
        a.rod(L,trim,p(.397,.33),p(.115,.327),.046,.039)
        a.rod(L,bright,p(.691,.18),p(.756,.145),.032,.008)
        a.rod(L,gold,p(.115,.327),p(.142,.327),.051,.048,7)
        a.rod(L,gold,p(.372,.329),p(.433,.329),.058,.048,7)
        a.rod(L,gem,p(.398,.36),p(.402,.425),.052,.013,5)
        a.rod(L,coat,p(.422,.336),p(.642,.347),.047,.007,5)
        a.rod(L,gem,p(.644,.212),p(.726,.283),.027,.004,5)
        // Both weapons share string pivots. The arbalest rotates them
        // through a quarter turn and shortens their span in the rig.
        a.rod(k ? J.stringTop:J.stringBottom,silk,[-.33,.965+s*.725,.16],[-.33,.965,.16],.006,.006,4)
      } else {
        a.face(k ? J.stringTop:J.stringBottom,silk,[-.33,.965+s*.725,.16],[-.348,.965,.153],[-.322,.965,.168])
      }
    }
    if(cross) a.rod(L,wood,[-.33,.965,-.334],[-.33,.965,.631],.064,.049)
    a.rod(J.chest,belt,[.048,.838,-.213],[.297,1.457,-.267],.108,.129)
    if(f) {
      a.rod(J.chest,gold,[.27,1.409,-.262],[.296,1.47,-.267],.137,.132)
      a.rod(J.chest,trim,[.056,.853,-.213],[.258,1.337,-.262],.113,.132)
      for(const p of [0,.36,.84]) a.rod(J.chest,gold,
        [.056+.202*p,.853+.484*p,-.213-.049*p],[.068+.202*p,.883+.484*p,-.216-.049*p],.122+.018*p,.122+.018*p)
      if(cross) {
        a.rod(L,trim,[-.33,.965,-.364],[-.33,.965,-.144],.078,.056)
        a.rod(L,gold,[-.33,.965,.551],[-.33,.965,.632],.062,.067)
        a.rod(L,gold,[-.33,1.022,-.124],[-.33,1.11,-.124],.028,.016)
      }
      for (let k=0;k<4;k++) {
        const x=.33+.039*k
        a.rod(J.chest,wood,[.251+k*.052,1.45,-.26],[x,1.821-k*.041,-.32],.015)
        a.rod(J.chest,silk,[x-.025,1.673-k*.041,-.296],[x,1.817-k*.041,-.319],.021,.034,4)
      }
      a.rod(J.arrow,wood,[-.33,.965,.16],[-.33,.965,1.014],.013)
      a.rod(J.arrow,steel,[-.33,.965,1.014],[-.33,.965,1.119],.044,.001,4)
      a.rod(J.arrow,silk,[-.33,.965,.208],[-.33,.965,.312],.028,.014,4)
    } else {
      a.rod(J.arrow,wood,[-.33,.965,.16],[-.33,.965,1.08],.019,.013,3)
      a.face(J.arrow,silk,[-.33,.965,1.142],[-.33,1.013,.998],[-.33,.917,.998])
    }
  } else if(id==='drummer') {
    a.profile(J.chest,trim,[[.678,.351,.341,0,.491],[1.064,.334,.339,0,.49]])
    a.profile(J.chest,gold,[[1.022,.356,.36,0,.49],[1.079,.357,.36,0,.49]])
    a.profile(J.chest,silk,[[1.076,.334,.337,0,.49],[1.088,.334,.336,0,.49]])
    a.profile(J.chest,gold,[[.663,.363,.356,0,.491],[.712,.362,.351,0,.491]])
    if(f) for(let i=0;i<12;i++) {
      const angle=i*turn/12,next=angle+turn/12
      const from:P=[.362*Math.cos(angle),.712,.49+.362*Math.sin(angle)]
      const to:P=[.362*Math.cos(next),1.028,.49+.362*Math.sin(next)]
      a.rod(J.chest,silk,from,to,.012,.012,4)
      a.rod(J.chest,silk,from,[.362*Math.cos(angle-turn/12),1.028,.49+.362*Math.sin(angle-turn/12)],.012,.012,4)
      a.oval(J.chest,gold,...from,.024,.023,.023,6)
      a.oval(J.chest,gold,...to,.029,.029,.029,6)
    }
    for(let k=0;k<2;k++) {
      const s=k ? .33:-.33
      a.rod(L+k,wood,[s,.849,.33],[s,1.297,.33],.028)
      a.oval(L+k,gold,s,1.289,.33,.066)
      if(f) {
        a.rod(L+k,coat,[s,1.171,.33],[s,1.224,.33],.039,.044)
        a.rod(J.chest,wood,[s*.718,1.36,.13],[s*.965,1.05,.413],.039,.041,6)
      }
    }
  } else if(id==='bomber') {
    a.oval(J.chest,coal,0,.977,.469,.389,.398,.4)
    a.rod(J.chest,wood,[0,1.34,.469],[.198,1.54,.4],.05)
    a.oval(J.chest,gem,.198,1.54,.4,.095)
    a.profile(J.chest,gold,[[1.308,.163,.152,0,.469],[1.398,.106,.123,0,.469]])
    for(const s of [-1,1]) a.rod(J.chest,gem,[s*.08,.868,.869],[s*.213,1.047,.811],.029)
    if(f) {
      a.profile(J.chest,pewter,[[.914,.396,.399,0,.469],[.985,.404,.401,0,.469]])
      a.profile(J.chest,belt,[[.704,.296,.307,0,.469],[.774,.349,.351,0,.469]])
      for(let i=0;i<12;i++) {
        const u=Math.sin(i*turn/12),v=Math.cos(i*turn/12)
        a.oval(J.chest,gold,.404*u,.949,.469+.399*v,.027,.025,.027,6)
        a.rod(J.chest,bright,[.205,1.539,.399],[.205+.163*u,1.539+.163*v,.436],.028,.003,4)
      }
    }
  } else if(id==='tide') {
    a.rod(R,gold,[.33,.195,.33],[.33,1.863,.33],.037)
    a.profile(R,gem,[[1.77,.008,.008,.33,.33],[1.981,.142,.136,.33,.33],[2.219,.005,.005,.33,.33]],6)
    for(const s of [-1,1]) a.rod(R,gold,[.33,1.761,.33],[.33+s*.209,2.05,.33],.061,.002)
    if(f) {
      for(let p=0;p<10;p++) {
        const u=p*turn/10,v=(p+1)*turn/10
        a.rod(R,bright,[.33+.209*Math.cos(u),1.966+.217*Math.sin(u),.33],
          [.33+.209*Math.cos(v),1.966+.217*Math.sin(v),.33],.015,.014,5)
      }
      for(const y of [.221,.743,1.108,1.541,1.698])
        a.rod(R,trim,[.33,y,.33],[.33,y+.069,.33],.056,.053,6)
      a.rod(R,gem,[.33,.069,.33],[.33,.237,.33],.004,.064,5)
      for(const s of [-1,1]) for(let h=0;h<3;h++) {
        const y=1.702+h*.06
        a.rod(R,h===1 ? gem:silk,[.33,y,.33],[.33+s*(.187+h*.056),y+.058+h*.04,.33],.039,.003,6,.38)
      }
    }
  } else if(id==='colossus'||id==='magma') {
    for(let k=0;k<2;k++) {
      const x=k ? .33:-.33
      a.rod(L+k,gem,[x,.965,.498],[x,.965,.636],.135,.01,5)
      a.rod(L+k,gem,[x,.863,.336],[x,.887,.336],.225,.235)
      if(f) {
        for(let j=0;j<3;j++) {
          const y=.857+j*.112
          a.rod(L+k,coal,[x,y,.284],[x,y,.506],.129,.108,6,.52)
          a.rod(L+k,j===1 ? gem:pewter,[x,y,.496],[x,y,.548],.097,.079,6,.49)
        }
        a.rod(L+k,pewter,[x,.934,.379],[x,.951,.379],.237,.242,8)
      }
    }
  } else {
    const heavy=id==='warden', pole=mounted(id)
    const fierce=heavy||id==='boar',height=heavy ? 1.42:1, edges=heavy ? f ? 12:8:f ? 16:10
    const shieldStart=a.p.length
    const shield=(x:number,y:number,z:number):P=>[-.33+x,.965+y*height,.425+z]
    const rim=(colour:number,from:number,to:number,r:number,s:number)=>
      a.rod(L,colour,shield(0,0,from),shield(0,0,to),r,s,edges,height)
    if(f) {
      rim(wood,0,.047,.336,.384)
      rim(trim,.045,.105,.408,.413)
      rim(gold,.098,.144,.415,.389)
      rim(bright,.141,.155,.391,.371)
      rim(trim,.147,.169,.362,.35)
      for(let i=0;i<edges;i++) {
        const t=i*turn/edges,x=Math.cos(t),y=Math.sin(t)
        a.rod(L,bright,shield(.356*x,.356*y,.139),shield(.356*x,.356*y,.181),.023,.014,6)
        if(i%2===0) a.rod(L,gold,shield(.417*x,.417*y,.048),shield(.417*x,.417*y,.111),.019,.02,5)
      }
    } else {
      rim(trim,0,.091,.403,.414)
      rim(gold,.09,.154,.414,.368)
    }
    rim(coat,.139,.181,.349,.317)
    // The two forces carry a swept wing or a horned crown around the boss.
    for(const s of [-1,1]) {
      if(fierce) {
        a.face(L,gold,shield(.054*s,-.088,.19),shield(.275*s,.193,.19),
          shield(.248*s,.003,.19),shield(.092*s,-.138,.19))
        a.face(L,silk,shield(.035*s,.017,.19),shield(.143*s,.253,.19),shield(.167*s,.084,.19))
        if(f) a.face(L,gem,shield(.129*s,-.176,.19),shield(.254*s,-.072,.19),shield(.178*s,-.19,.19))
      } else {
        for(let j=0;j<(f ? 3:2);j++) {
          const y=.191-j*.115,u=.256+.047*(j%2)
          a.face(L,j===0 ? gold:silk,shield(.053*s,y-.101,.19),shield(s*u,y,.19),
            shield(s*(u-.048),y-.093,.19),shield(.058*s,y-.153,.19))
        }
      }
    }
    a.face(L,gold,shield(0,.286,.198),shield(.091,.005,.2),shield(0,-.297,.198),shield(-.091,.005,.2))
    a.rod(L,gold,shield(0,0,.197),shield(0,0,.237),.139,.121,8)
    if(f) a.rod(L,trim,shield(0,0,.236),shield(0,0,.257),.104,.093,8)
    a.rod(L,trim,shield(0,.011,.232),shield(0,.011,.271),.126,.112,8)
    // Repoussé dragon head around the central boss. High swept horns
    // distinguish the garrison's kite from the winged round shield.
    for(const sign of [-1,1]) {
      const at=(x:number,y:number,z:number):P=>shield(sign*x,y,z)
      const bridge=at(0,.062,.319),ear=at(.141,.141,.252)
      const brow=at(.09,.065,.306),cheek=at(.136,-.021,.272)
      const nose=at(0,-.119,.314),jaw=at(.071,-.103,.269)
      const horn=at(fierce ? .112:.216,fierce ? .283:.159,.224)
      a.face(L,trim,at(0,.046,.281),ear,cheek,jaw,at(0,-.113,.276))
      a.face(L,gold,bridge,ear,horn,at(.059,.128,.231))
      a.face(L,bright,bridge,ear,brow)
      a.face(L,gold,cheek,jaw,nose,at(.069,-.033,.293))
      a.face(L,gem,at(.018,.021,.306),at(.127,.066,.289),at(.104,.012,.298),at(.053,-.012,.302))
      a.face(L,sign>0 ? bright:gold,bridge,at(.042,-.035,.302),nose,at(0,-.054,.341))
      if(f) {
        a.face(L,silk,at(.043,.03,.309),at(.097,.051,.301),at(.062,.018,.309))
        a.face(L,fierce ? bright:steel,at(.089,.083,.289),horn,ear)
        a.rod(L,gold,bridge,brow,.013,.02,5)
        a.rod(L,bright,brow,ear,.016,.007,5)
        a.rod(L,gold,ear,horn,.021,.002,6)
        a.rod(L,silk,jaw,at(.057,-.169,.228),.024,.003,5)
        a.face(L,bright,at(0,-.054,.341),nose,at(.068,-.073,.294))
        a.rod(L,trim,at(.025,-.076,.315),at(.025,-.076,.333),.009,.008,5)
      }
    }
    if(f)a.rod(L,gem,shield(0,.128,.252),shield(0,.128,.308),.043,.011,4)
    // The camera follows the cavalry through a pass. The reverse side
    // should still show how the shield is strapped and which unit owns it.
    if(f) {
      for(let i=-2;i<=2;i++) {
        const u=i*.114,v=Math.sqrt(.329*.329-u*u)
        a.rod(L,belt,shield(u,-v,-.006),shield(u,v,-.006),.006,.006,4)
      }
      for(const s of [-1,1]) {
        const h=.219*s
        a.rod(L,trim,shield(-.252,h,-.011),shield(.252,h,-.011),.028,.028,5,.63)
        for(const dx of [-1,1]) {
          const u=dx*.206
          a.rod(L,gold,shield(u,h,-.021),shield(u,h,-.056),.029,.019,6)
        }
        a.rod(L,belt,shield(0,.179*s,-.015),shield(0,.084*s,-.096),.034,.029,6)
        a.rod(L,gold,shield(0,.179*s,-.019),shield(0,.179*s,-.049),.046,.027,5)
      }
      a.rod(L,coal,shield(0,-.088,-.096),shield(0,.088,-.096),.03,.03,6)
    }
    // Roll the shield round the wrist. Keep all inlays and the boss on the
    // same curved surface, including the reduced version in the shield line.
    // The heavy guard carries a broad-topped kite, the swordsman a buckler.
    if(!pole) for(const s of [-1,1]) {
      if(heavy) {
        const corner=shield(.241*s,.436,.11)
        a.face(L,trim,shield(.288*s,.174,.096),corner,shield(.075*s,.346,.071))
        a.face(L,gold,shield(.284*s,.215,.124),corner,shield(.193*s,.311,.158))
        a.face(L,bright,shield(.195*s,.326,.165),corner,shield(.133*s,.327,.126))
        if(f) {
          a.rod(L,gold,shield(0,-.352,.159),shield(.089*s,-.319,.166),.026,.018,5)
          a.rod(L,gold,shield(.246*s,.417,.109),shield(.235*s,.474,.113),.018,.003,5)
        }
      } else if(f) {
        const lower=shield(.139*s,-.273,.181)
        a.face(L,bright,shield(.24*s,-.158,.188),lower,shield(.095*s,-.181,.191))
        a.face(L,silk,shield(.035*s,.163,.209),shield(.099*s,.262,.195),shield(.047*s,.243,.203))
      }
      if(f) {
        // Backplate braces still read in a rear three-quarter camera.
        a.rod(L,belt,shield(.08*s,-.291,-.002),shield(.18*s,.252,-.004),.024,.029,5)
        a.rod(L,bright,shield(.103*s,.008,.219),shield(.164*s,.042,.242),.024,.006,6)
      }
    }
    for(let k=shieldStart;k<a.p.length;k+=3) {
      const x=a.p[k]+.33,y=(a.p[k+1]-.965)/height
      const t=y/.41
      if(heavy) {
        a.p[k]=-.33+x*(1.125+.303*t-.257*Math.min(t,0)**2)
        a.p[k+1]=.965+height*y*(.957-.228*t)
      } else if(!pole) {
        a.p[k]=-.33+1.079*x
        a.p[k+1]=.965+1.079*y
      }
      a.p[k+2]-=(heavy ? .428:.215)*x*x+.133*y*y
    }
    const tip=pole ? 2.936:2.186
    const base=pole ? 2.166:1.217
    a.rod(R,pole ? wood:belt,[.33,pole ? .131:.762,.33],[.33,base,.33],pole ? .055:.041,.042)
    // Hooked wing lugs keep the war lance distinct from a straight sword.
    // Both broad faces carry the colours of their own squadron.
    if(pole) for(const s of [-1,1]) {
      const lug=(u:number,y:number,w:number):P=>[.33+s*u,base+y,.33+w]
      const tip=lug(.263,.361,0),heel=lug(.126,.129,0)
      for(const dir of [-1,1]) {
        const ridge=lug(.168,.117,dir*.036)
        a.face(R,gold,lug(.018,.002,dir*.063),ridge,tip,heel)
        a.face(R,steel,ridge,lug(.211,.113,0),tip)
        if(f) {
          a.face(R,trim,lug(.052,.041,dir*.071),lug(.165,.134,dir*.042),lug(.235,.287,dir*.021))
          a.rod(R,bright,lug(.205,.109,0),tip,.013,.002,4)
        }
      }
    }
    if(f) {
      a.oval(R,gold,.33,.789,.33,.076,.079,.079,8)
      for(let j=0;j<4;j++) {
        const y=base-.134-j*(pole ? .169:.077)
        a.rod(R,j%2===0 ? gold:trim,[.33,y,.33],[.33,y+.036,.33],.052,.05,7)
      }
      a.rod(R,gold,[.33,base-.139,.33],[.33,base+.092,.33],.039,.122,5)
      a.rod(R,trim,[.33,base-.048,.254],[.33,base-.048,.41],.086,.086,4)
      a.rod(R,gem,[.33,base-.048,.406],[.33,base-.048,.449],.052,.01,4)
      a.rod(R,gem,[.33,base-.048,.254],[.33,base-.048,.211],.052,.01,4)
      // A narrow spiral grip and a flared vamplate protect the lance hand.
      if(pole) {
        a.rod(R,trim,[.33,1.094,.33],[.33,1.332,.33],.067,.064,8)
        a.profile(R,gold,[[1.103,.094,.094,.33,.33],[1.173,.168,.168,.33,.33],[1.252,.077,.077,.33,.33]],8)
        a.profile(R,coat,[[1.164,.169,.169,.33,.33],[1.188,.161,.161,.33,.33]],8)
        for(let j=0;j<16;j++) {
          const bound=(k:number):P=>[.33+.055*Math.cos(k*.84),.73+k*.01,.33+.055*Math.sin(k*.84)]
          a.rod(R,j%4===0 ? bright:belt,bound(j),bound(j+1),.013,.013,4)
        }
      }
      for(const s of [-1,1]) {
        const x=.33+s*.202
        a.rod(R,gold,[.33,base-.056,.33],[x,base,.33],.061,.031,6)
        a.rod(R,bright,[x,base-.021,.33],[x+s*.048,base+.098,.33],.039,.003,6)
        // The blade has a fuller between two individually bevelled edges.
        const face=(u:number,v:number,w:number):P=>[.33+s*u,base+v,.33+w]
        const h=tip-base
        for(const dir of [-1,1]) {
          const ridge=.063*dir,edge=pole ? .166:heavy ? .143:.124
          a.face(R,dir*s===1 ? steel:0x9caed6,face(0,0,ridge),face(.084,0,0),face(edge,h-.263,0),face(0,h-.257,ridge))
          a.face(R,silk,face(.084,0,0),face(.106,0,0),face(edge+.018,h-.273,0),face(edge,h-.263,0))
          a.face(R,dir*s===1 ? silk:steel,face(0,h-.257,ridge),face(edge+.018,h-.273,0),face(0,h,0))
          a.face(R,gem,face(0,.038,ridge*1.08),face(.023,.112,ridge*1.02),face(0,h-.192,ridge*1.033))
          a.face(R,gold,face(0,.071,ridge*1.17),face(.068,.145,ridge*.43),face(0,.251,ridge*1.17))
          a.face(R,trim,face(0,.099,ridge*1.21),face(.04,.145,ridge*.82),face(0,.197,ridge*1.21))
          for(let j=0;j<(pole ? 2:3);j++) {
            const y=.247+j*.091
            a.face(R,j===0 ? gold:trim,face(.016,y,ridge),face(.061,y+.097,ridge*.52),
              face(.017,y+.039,ridge))
          }
        }
      }
      if(pole) {
        a.rod(R,trim,[.33,.148,.33],[.33,.32,.33],.06,.047)
        a.rod(R,gold,[.33,.029,.33],[.33,.182,.33],.002,.082)
        a.rod(R,coat,[.33,1.943,.33],[.33,2.045,.33],.064,.06,7)
        for(let j=0;j<2;j++) {
          const h=j ? -.099:.096
          const knot:P=[.33,2,.33],tip:P=[.43,2+h*.3,-.335+j*.109]
          a.face(J.pennon,j===0 ? coat:trim,knot,[.41,2+h,.136],tip,[.37,1.99,-.061])
          a.rod(J.pennon,gold,knot,[.41,2+h,.136],.013,.012,4)
          a.rod(J.pennon,gold,[.41,2+h,.136],tip,.012,.002,4)
        }
      }
    } else {
      a.rod(R,gold,[.133,base-.034,.33],[.53,base-.034,.33],.045,.045)
      // Split the leading bevel to catch a highlight on the actual swing.
      for(const s of [-1,1]) {
        const edge=(u:number,y:number,w:number):P=>[.33+s*u,y,.33+w]
        const width=pole ? .179:heavy ? .151:.134
        for(const d of [-1,1]) {
          const ridge=.066*d
          a.face(R,d*s===1 ? steel:pewter,edge(0,base,ridge),edge(.098,base,0),edge(width,tip-.218,0),edge(0,tip-.218,ridge))
          a.face(R,silk,edge(0,tip-.218,ridge),edge(width,tip-.218,0),edge(0,tip,0))
          a.face(R,silk,edge(.098,base,0),edge(width+.014,tip-.218,0),edge(width-.032,tip-.218,ridge*.29))
          a.face(R,gem,edge(0,base,ridge*1.13),edge(.033,base+.12,ridge*.87),edge(0,tip-.228,ridge*1.09))
        }
      }
      if(pole) {
        a.face(J.pennon,coat,[.33,2,.33],[.397,1.808,.131],[.477,1.997,-.378])
        a.face(J.pennon,bright,[.33,2,.33],[.404,1.92,.145],[.477,1.997,-.378])
      }
    }
  }
}

function mount(a:Armoury,boar:boolean,[coat,trim,gem]:number[]) {
  const f=a.fine,B=J.saddle,N=J.neck,T=J.tail
  const fur=boar ? 0x824231:0x596e92, mantle=boar ? 0x431f26:0x2e3b63
  const cheek=boar ? 0xbc7250:0xa3bbd8, belly=boar ? 0xd99464:0xedf3f2
  const lip=boar ? 0x512332:0x2b1d39, nose=boar ? 0xce7360:0x272036
  // The pig carries its weight in the withers. The running wolf tucks up
  // behind the ribcage and has a much deeper, paler throat.
  a.hide(B,mantle,fur,cheek,boar ? [
    [-.918,.87,.182,.217],[-.712,.909,.394,.39],[-.325,.94,.411,.457],
    [.228,.971,.449,.505],[.561,.994,.469,.53],[.824,1.073,.286,.311],
  ]:[
    [-.871,.938,.143,.192],[-.64,.946,.355,.34],[-.308,.988,.294,.252],
    [.179,.932,.352,.359],[.531,.947,.408,.485],[.862,1.024,.213,.295],
  ])
  const low=boar ? -.064:0
  a.hide(N,mantle,fur,belly,[
    [.317,1.224,.227,.222],[.531,1.279,.383,.384],[.802,1.34+low,boar ? .429:.377,.387],
    [1.026,1.312+low,.339,.296],[1.188,1.292+low,.217,.188],
  ])
  // Split upper and lower jaws. An inset dark gum line keeps the pale
  // guard teeth readable even when a rider is viewed against snow.
  a.hide(N,fur,cheek,belly,boar ? [
    [1.017,1.212,.294,.201],[1.248,1.192,.229,.146],[1.405,1.235,.201,.124],
  ]:[
    [1.054,1.267,.252,.155],[1.207,1.213,.217,.124],[1.44,1.211,.109,.077],
  ])
  a.hide(J.yoke,boar ? cheek:belly,cheek,fur,[
    [.974,1.076+low,.238,.105],[1.156,1.043+low,.19,.093],[1.36,1.086+low,.106,.045],
  ])
  // A deep palate behind the tusks, with the lower teeth moving alongside
  // the jaw. The throat is dark enough to hold its shape against pale ground.
  a.hide(J.yoke,0xaa4750,lip,lip,[[1.04,1.112+low,.216,.068],[1.185,1.117+low,.17,.041],
    [1.334,1.123+low,.107,.021]],f ? 8:5)
  if(boar) {
    a.hide(N,0xec9b79,nose,0x863d38,[[1.345,1.219,.194,.121],[1.438,1.243,.226,.146],[1.479,1.248,.193,.125]],f ? 14:6)
    for(const s of [-1,1]) a.oval(N,lip,s*.084,1.267,1.483,.045,.063,.014,f ? 8:4)
    // Bristled ridge along the spine and a spiral tail.
    for(let k=0;k<(f?7:3);k++) {
      const z=.931-k*(f ? .078:.179)
      a.rod(N,k%2 ? 0x723034:mantle,[0,1.558,z],[0,1.894-.021*k,z-.218],.141,.005,5,.61)
    }
    if(f) {
      let last:P=[0,.982,-.791]
      for(let j=0;j<10;j++) {
        const ang=turn*(j/8-.48),r=.16-.009*j
        const p:P=[.061*j/10,1.106+r*Math.sin(ang),-1.016-r*Math.cos(ang)]
        a.rod(T,j>7 ? nose:fur,last,p,.035,.032,6)
        last=p
      }
    }
  } else {
    a.hide(N,coal,nose,black,[[1.363,1.243,.107,.063],[1.444,1.233,.129,.078],[1.501,1.222,.074,.048]],f ? 10:5)
    a.hide(T,fur,cheek,belly,[[-1.683,.802,.008,.009],[-1.433,.676,.147,.139],[-1.273,.669,.202,.219],[-.956,.807,.129,.15],[-.631,1.018,.105,.118]])
    if(f) for(let k=0;k<6;k++) {
      const x=Math.cos(k*turn/6),y=Math.sin(k*turn/6)
      a.rod(T,k<3 ? cheek:belly,[x*.118,.734+y*.099,-1.209],[x*.139,.692+y*.186,-1.525],.093,.004,5)
    }
  }
  // High-backed saddle above a scalloped saddlecloth with hanging gold braid.
  a.hide(B,coat,coat,trim,[[-.641,1.064,.351,.158],[-.458,1.048,.459,.267],[.201,1.07,.467,.279],[.338,1.119,.393,.208]])
  if(f) a.hide(B,wood,belt,mantle,[[-.451,1.336,.322,.134],[-.271,1.284,.393,.109],[.039,1.261,.37,.126],[.26,1.324,.28,.133]],9)
  // Flared cantle and a rolled wool blanket strapped across the croup.
  a.rod(B,trim,[-.384,1.321,-.479],[.384,1.321,-.479],.123,.123,f ? 10:5)
  if(f) {
    a.hide(B,coat,trim,wood,[[-.433,1.361,.383,.093],[-.369,1.391,.368,.132],[-.273,1.344,.351,.103]],9)
    for(const s of [-1,1]) {
      a.rod(B,coat,[s*.355,1.321,-.479],[s*.417,1.321,-.479],.126,.104,10)
      a.rod(B,belt,[s*.224,1.321,-.479],[s*.286,1.321,-.479],.134,.134,10)
      a.rod(B,gold,[s*.261,1.284,-.578],[s*.261,1.284,-.632],.049,.022,5)
      a.rod(B,gold,[s*.404,1.321,-.479],[s*.424,1.321,-.479],.074,.059,10)
      a.rod(B,gem,[s*.422,1.321,-.479],[s*.441,1.321,-.479],.042,.006,6)
    }
  }
  for(let k=0;k<2;k++) {
    const s=k ? 1:-1
    // Tailguard scales flare clear of the rear leg on the extended stride.
    // A single bevel keeps the same silhouette in the instanced regiments.
    for(let h=0;h<(f ? 3:1);h++) {
      const pos=(x:number,y:number,z:number):P=>[s*(x+.009*h),y-.107*h,z+.019*h]
      const point=pos(.315,1.062,-.922),edge=pos(.436,1.241,-.575)
      const fold=pos(.386,1.214,-.768),bottom=pos(.442,1.113,-.586)
      a.face(B,h===1 ? coat:trim,edge,fold,point,bottom)
      a.face(B,h===1 ? trim:coat,fold,pos(.155,1.208,-.826),point)
      a.face(B,gold,bottom,point,pos(.41,1.126,-.679))
      if(f) {
        a.rod(B,gold,bottom,point,.018,.007,4)
        a.rod(B,boar ? bright:steel,fold,point,.016,.002,5)
        a.rod(B,gold,pos(.424,1.163,-.643),pos(.474,1.163,-.643),.037,.019,5)
      }
    }
    if(boar) {
      // Wide folded pinnae and recurved lower tusks.
      a.rod(N,mantle,[s*.262,1.474,.753],[s*.589,1.673,.601],.136,.006,5)
      a.rod(J.yoke,silk,[s*.157,1.018,1.168],[s*.378,1.157,1.358],.117,.086,7)
      a.rod(J.yoke,silk,[s*.373,1.142,1.347],[s*.462,1.376,1.379],.089,.059,7)
      a.rod(J.yoke,silk,[s*.46,1.367,1.378],[s*.411,1.571,1.323],.062,.003,7)
      if(f) {
        a.rod(J.yoke,gold,[s*.24,1.07,1.243],[s*.287,1.099,1.283],.113,.105)
        a.rod(J.yoke,trim,[s*.281,1.095,1.279],[s*.304,1.112,1.298],.106,.099,7)
        a.face(N,nose,[s*.296,1.508,.864],[s*.415,1.449,.756],[s*.553,1.646,.637])
        a.rod(N,silk,[s*.149,1.062,1.282],[s*.199,1.175,1.444],.043,.003)
      }
    } else {
      a.profile(N,mantle,[[1.491,.171,.127,s*.227,.763],[1.728,.129,.091,s*.266,.704],[1.981,.004,.009,s*.321,.568]],f ? 8:4)
      a.rod(N,silk,[s*.167,1.164,1.283],[s*.183,.973,1.306],.047,.002,6)
      if(f) {
        a.face(N,cheek,[s*.176,1.65,.832],[s*.339,1.656,.783],[s*.309,1.927,.625])
        a.face(N,0x986278,[s*.215,1.681,.828],[s*.298,1.693,.796],[s*.305,1.841,.695])
        for(let h=0;h<3;h++) a.rod(N,silk,[s*(.128+.019*h),1.158,1.349-h*.073],[s*(.131+.017*h),1.082,1.341-h*.074],.023,.002,5)
      }
    }
    // Cheek ruff and brow form two converging slopes around the eye.
    a.rod(N,black,[s*.143,1.395+low,1.148],[s*.284,1.46+low,1.023],.072,.071)
    a.oval(N,gem,s*.213,1.423+low,1.136,.061,.046,.052,f ? 8:4)
    a.rod(N,gold,[s*.301,1.517+low,1.039],[0,1.425+low,1.208],.044,.05,6)
    a.rod(N,cheek,[s*.28,1.254+low,1.005],[s*.522,1.132+low,.618],.155,.005,5)
    // A ridge over each eye links the nose plate and a swept temple fin.
    // Keep the same brow silhouette in both detail tiers.
    const brow=(u:number,h:number,z:number):P=>[s*u,h+low,z]
    const bridge=brow(0,1.456,1.233),temple=brow(.33,1.546,1.047),ear=brow(.461,1.726,.769)
    a.face(N,coat,bridge,temple,brow(.211,1.661,.918),brow(0,1.746,.798))
    a.face(N,gold,temple,brow(.191,1.614,1.008),ear)
    a.face(N,trim,temple,ear,brow(.411,1.376,.803))
    a.face(N,bright,bridge,brow(.331,1.506,1.057),temple)
    const vane=brow(.553,boar ? 1.621:1.808,.545)
    a.face(N,coat,temple,ear,vane,brow(.459,1.539,.781))
    a.face(N,boar ? bright:steel,temple,brow(.444,1.669,.794),vane,ear)
    a.face(N,trim,temple,brow(.459,1.539,.781),brow(.382,1.408,.904))
    if(f) {
      a.rod(N,gold,ear,vane,.026,.003,5)
      a.rod(N,gem,brow(.422,1.538,.874),vane,.024,.003,4)
    }
    if(!f) {
      a.face(N,gold,brow(.041,1.511,1.221),brow(0,1.719,.951),brow(0,1.454,1.262))
      const panel=(z:number,h:number):P=>[s*.461,h,z]
      for(let j=0;j<2;j++) {
        const z=-.594+j*.39
        a.face(B,j===0 ? trim:coat,panel(z,1.228),panel(z+.39,1.228),panel(z+.39,.863),panel(z,.863))
        a.face(B,gold,panel(z,.863),panel(z+.39,.863),panel(z+.195,.738))
        a.face(B,silk,[s*.467,1.124,z+.092],[s*.467,1.124,z+.311],[s*.467,.917,z+.193])
      }
    }
    if(f) {
      a.rod(N,bright,bridge,temple,.023,.022,6)
      a.rod(N,gold,temple,ear,.026,.003,5)
      a.rod(N,trim,temple,brow(.341,1.549,1.077),.062,.051,6)
      a.rod(N,gem,brow(.341,1.549,1.067),brow(.352,1.561,1.097),.051,.004,5)
      a.rod(N,gold,brow(.073,1.542,1.169),brow(.209,1.624,1.016),.018,.024,6)
      a.rod(N,bright,brow(.209,1.624,1.016),ear,.024,.003,5)
      for(let row=0;row<3;row++) {
        const x=.26+row*.045,h=1.322+low-.081*row,z=1.078-.067*row
        const fang:P=[s*(x+.17),h-.11,z-.343]
        a.rod(N,row===1 ? trim:coat,[s*x,h,z],fang,.075,.007,6,.76)
        a.rod(N,bright,[s*(x+.062),h-.016,z-.014],fang,.015,.002,5)
      }
      a.oval(N,black,s*.224,1.423+low,1.181,.02,.036,.012,7)
      a.oval(N,silk,s*.206,1.439+low,1.187,.013,.012,.009,6)
      a.rod(J.yoke,lip,[s*.183,1.091+low,1.076],[s*.087,1.129+low,1.373],.071,.027,6)
      if(!boar) for(let n=0;n<3;n++) {
        const z=1.263-.058*n,x=s*(.146+.013*n)
        a.rod(J.yoke,silk,[x,1.088,z],[x,1.159+.018*n,z+.019],.026,.002,5)
      }
      a.rod(N,trim,[s*.338,1.566+low,.882],[s*.412,1.234+low,.691],.064)
      a.rod(N,gold,[s*.385,1.36+low,.766],[s*.442,1.36+low,.766],.096,.083,8)
      a.rod(N,gem,[s*.441,1.36+low,.766],[s*.482,1.36+low,.766],.064,.009,5)
      a.rod(N,belt,[s*.443,1.356+low,.765],[s*.505,1.267,.423],.019)
      a.rod(N,belt,[s*.505,1.267,.423],[s*.381,1.526,.084],.018)
      for(let i=0;i<3;i++) {
        const y=1.099-.106*i,z=.521-.031*i
        const point=(o:number,d:number,h:number):P=>[s*(.442+o),y+h,z+d]
        a.face(B,i===1 ? trim:coat,point(0,-.136,.077),point(.016,.128,.105),
          point(.038,.213,.044),point(.047,.041,-.087),point(.039,-.149,-.007))
        a.rod(B,gold,point(.038,.213,.044),point(.047,.041,-.087),.014,.013,5)
        a.rod(B,gold,point(.047,.041,-.087),point(.039,-.149,-.007),.014,.013,5)
        a.rod(B,boar ? bright:steel,point(.034,.014,.008),point(.089,.014,.008),.033,.018,6)
      }
      const n=boar ? 4:5
      for(let i=0;i<n;i++) {
        const z=.602-.07*i
        a.rod(N,i%2 ? trim:coat,[s*.272,1.436+low,z],[s*(.445-.024*i),1.701-.084*i,z-.109],.08,.005,6,.59)
      }
      for(let l=0;l<4;l++) {
        a.rod(N,[fur,belly,cheek,fur][l],[s*.311,1.371+low-l*.083,.939-l*.048],
          [s*(.505-.013*l),1.39+low-.155*l,.674-l*.071],.093,.003,6)
        a.rod(B,l%2 ? cheek:belly,[s*.195,.988-l*.061,.748-l*.024],[s*.089,.804-l*.081,.887-l*.043],.113,.005,6)
      }
      for(let h=0;h<3;h++) {
        const z=-.593+.262*h
        const at=(y:number,along:number):P=>[s*(.45+.012*h),y,z+along]
        a.face(B,h===1 ? trim:coat,at(1.252,0),at(1.252,.261),at(.874,.257),at(.767,.126),at(.874,0))
        a.rod(B,gold,at(.874,0),at(.767,.126),.018,.017,5)
        a.rod(B,gold,at(.874,.257),at(.767,.126),.018,.017,5)
        a.rod(B,gold,at(1.236,.117),at(1.271,.117),.047,.046,6)
        const badge=(x:number,y:number):P=>[s*(.471+.012*h),y,z+.126+x]
        for(const wing of [-1,1]) a.face(B,h===1 ? gold:silk,badge(0,1.039),badge(.092*wing,1.106),
          badge(.053*wing,.973),badge(0,.894))
        a.rod(B,h===1 ? gem:coat,badge(0,1.018),[s*(.509+.012*h),1.018,z+.126],.053,.027,4)
      }
    }
    // Rear knees travel ahead of the hock. The front ankle bends in the
    // opposite direction. Toes and paired hooves keep their distinct shapes.
    for(let l=0;l<2;l++) {
      const j=J.foreL+k+l*2,paw=J.pawFL+k+l*2,x=s*.24,z=l ? -.49:.49
      if(!l) {
        // Articulated leg guard. Fix it to the leading arm, so the rim
        // travels with the elbow while the chest plates stay on the saddle.
        const shell=(u:number,h:number,d:number):P=>[s*(.24+u),h,.49+d]
        const lip=shell(.102,.723,.134),point=shell(.142,.421,.041)
        const ridge=shell(.195,.62,.044),rear=shell(.196,.668,-.157)
        a.face(j,coat,lip,ridge,point)
        a.face(j,trim,ridge,rear,point)
        a.face(j,gold,lip,shell(.156,.684,.131),ridge)
        a.face(j,bright,shell(.156,.684,.131),shell(.205,.611,.061),point)
        if(f) {
          a.rod(j,gold,lip,point,.018,.009,5)
          a.rod(j,gold,rear,point,.02,.009,5)
          a.rod(j,boar ? gold:steel,ridge,shell(.231,.623,.051),.057,.04,5)
          a.rod(j,gem,shell(.226,.623,.052),shell(.254,.623,.057),.034,.003,5)
        }
      }
      if(f) {
        const bend=l ? .147:-.086
        a.profile(j,fur,[[.354,.093,.101,x,z],[.561,.126,.135,x,z+bend],[.841,.187,.209,x,z+bend*.63],[1.064,.141,.161,x,z]],9)
        a.oval(j,l ? fur:cheek,x+s*.022,.877,z,.203,.289,.241,9)
        a.profile(j+4,boar ? fur:belly,[[.083,.081,.104,x,z+.013],[.271,.075,.084,x,z-.034],[.411,.115,.122,x,z]],8)
        a.rod(j+4,gold,[x,.239,z-.03],[x,.272,z-.031],.108,.105)
        a.rod(j+4,trim,[x,.27,z-.029],[x,.34,z-.019],.108,.123)
        for(let h=0;h<(boar?2:3);h++) {
          const dx=x+(h-(boar ? .5:1))*(boar ? .114:.081)
          a.profile(paw,boar ? coal:cheek,[[.003,.059,.119,dx,z+.084],[.084,.069,.134,dx,z+.075],[.161,.044,.07,dx,z+.027]],7)
          if(!boar) a.rod(paw,coal,[dx,.064,z+.172],[dx,.022,z+.243],.037,.005,5)
        }
      } else {
        a.rod(j,fur,[x,.969,z],[x,.386,z],.168,.093)
        a.rod(j+4,boar ? fur:belly,[x,.411,z],[x,.113,z],.103,.081)
        a.rod(j+4,trim,[x,.233,z],[x,.317,z],.103,.118,3)
      }
      if(f) a.oval(paw,boar ? coal:cheek,x,.111,z-.027,.127,.112,.134,8)
      else a.profile(paw,boar ? coal:cheek,[[.003,.125,.158,x,z+.049],[.108,.129,.172,x,z+.056],[.178,.088,.105,x,z+.019]],5)
    }
  }
  // A breast collar carries the central clasp into the shoulder harness.
  // Three articulated-looking lamellae overlap at the neck, leaving the
  // running legs and reins free. A reduced outer plate persists in mid LOD.
  for(const sign of [-1,1]) {
    for(let row=0;row<(f ? 3:1);row++) {
      const angle=(u:number,h:number,z:number):P=>[sign*u,h-.092*row,z-.028*row]
      const clasp=angle(.026,.835,1.023),upper=angle(.338,1.138,.874)
      const outside=angle(.471,1.22,.603),rear=angle(.455,1.067,.618)
      const ridge=angle(.283,.901,.933),point=angle(.118,.735,.992)
      a.face(B,row===1 ? trim:coat,clasp,upper,ridge,point)
      a.face(B,row===1 ? coat:trim,upper,outside,rear,ridge)
      a.face(B,boar ? gold:steel,point,ridge,angle(.283,.938,.936))
      if(f) {
        a.rod(B,gold,point,ridge,.014,.017,5)
        a.rod(B,bright,ridge,rear,.016,.008,5)
        a.rod(B,gold,angle(.251,.938,.952),angle(.273,.94,.982),.032,.019,6)
        if(!row) {
          a.rod(B,boar ? gold:steel,clasp,upper,.017,.027,5)
          a.rod(B,gold,upper,outside,.024,.017,5)
        }
      }
    }
  }
  if(f) {
    a.rod(N,coat,[0,1.708+low,.797],[0,1.46+low,1.178],.115,.081,5)
    a.rod(N,gold,[0,1.536+low,1.125],[0,1.536+low,1.188],.103,.087,4)
    a.rod(N,gem,[0,1.536+low,1.168],[0,1.536+low,1.231],.082,.009,4)
    a.rod(B,trim,[0,.704,.852],[0,.99,.862],.154,.188,6)
    a.rod(B,gold,[0,.838,.886],[0,.838,1.026],.141,.126,5)
    a.rod(B,gem,[0,.838,1.026],[0,.838,1.093],.091,.003,5)
  }
}

function ram(a:Armoury,[coat,trim,gem]:number[]) {
  const j=J.saddle,h=J.neck,f=a.fine
  for(let k=0;k<4;k++) {
    const side=k%2 ? 1:-1,x=side*.742,z=k<2 ? .49:-.49,w=J.ankleFL+k
    const hub=(d:number):P=>[x+side*d,.39,z]
    a.rod(w,wood,hub(-.156),hub(.156),.368,.368,f ? 18:7)
    a.rod(w,pewter,hub(-.116),hub(.116),.39,.39,f ? 18:7)
    a.rod(w,steel,hub(.136),hub(.184),.145,.134)
    a.rod(j,belt,[x*.79,.328,z],[x*.79,1.487,z],.09)
    if(f) {
      a.rod(w,gold,hub(.184),hub(.223),.113,.082,8)
      a.rod(w,gem,hub(.214),hub(.249),.079,.008,6)
      for(let p=0;p<8;p++) {
        const y=.325*Math.sin(p*turn/8),dz=.325*Math.cos(p*turn/8)
        const rim:P=[x+side*.151,.39+y,z+dz]
        a.rod(w,belt,hub(.151),rim,.044,.025,5)
        a.rod(w,gold,rim,[rim[0]+side*.046,rim[1],rim[2]],.032,.024,5)
      }
    }
  }
  for(const z of [-.49,.49]) a.rod(j,coal,[-.844,.39,z],[.844,.39,z],.106)
  for(const s of [-1,1]) {
    a.rod(j,wood,[s*.529,.448,-1.154],[s*.529,.448,1.154],.14)
    a.rod(j,belt,[s*.529,1.331,-1.137],[s*.529,1.331,1.137],.098)
    a.face(j,coat,[0,1.874,1.163],[s*.891,1.321,1.163],[s*.891,1.321,-1.163],[0,1.874,-1.163])
    a.rod(j,trim,[s*.874,1.321,1.184],[s*.874,1.321,-1.184],.091)
    a.rod(J.yoke,pewter,[s*.274,1.53,0],[s*.274,.884,0],.033)
    a.rod(h,gold,[s*.25,.99,1.442],[s*.413,1.285,1.116],.094,.004)
    a.rod(j,trim,[s*.536,.471,1.065],[s*.536,1.478,1.065],.096)
    if(f) {
      // Braced wood panniers with backed plates and a riveted iron tyre.
      for(const end of [-1,1]) {
        a.rod(j,wood,[s*.59,.481,end*.146],[s*.59,1.327,end*1.023],.061,.066)
        a.rod(j,wood,[s*.536,.407,end*1.065],[s*.536,1.478,end*1.065],.064)
        for(const y of [.48,1.312])
          a.rod(j,gold,[s*.536,y-.048,end*1.065],[s*.536,y+.048,end*1.065],.124,.127,6)
        for(let p=0;p<3;p++) {
          const x=s*(.443+.054*p),y=.61+.231*p
          a.face(j,coat,[x,y,end*1.163],[x+s*.238,y+.042,end*1.163],
            [x+s*.287,y+.248,end*1.163],[x+s*.04,y+.207,end*1.163])
          a.rod(j,gold,[x,y,end*1.17],[x+s*.238,y+.042,end*1.17],.025,.025,5)
        }
      }
      for(let l=0;l<6;l++) a.rod(J.yoke,l%2 ? gold:steel,[s*.274,.884+l*.107,0],[s*.274,.932+l*.107,0],.052,.052,6)
      for(let p=0;p<4;p++) {
        const x=.229*p
        a.rod(j,p%2===0 ? trim:coat,[s*x,1.92-x*.61,-1.145],[s*x,1.92-x*.61,1.146],.063,.06)
      }
      a.rod(h,trim,[s*.172,.971,1.61],[s*.318,1.062,1.464],.101,.128,6)
      a.rod(h,gem,[s*.202,1.026,1.658],[s*.32,1.109,1.55],.041,.007,5)
      for(let i=0;i<3;i++) a.rod(h,silk,[s*(.091+.038*i),.778,1.834-i*.076],
        [s*(.101+.039*i),.642,1.84-i*.076],.043,.003,6)
      a.rod(h,gold,[s*.103,.889,1.746],[s*.253,.969,1.636],.073,.012)
    }
  }
  for(const z of [-1.11,0,1.11]) {
    a.rod(j,belt,[-.721,1.483,z],[.721,1.483,z],.082)
    for(const s of [-1,1]) a.rod(j,gold,[s*.893,1.321,z],[0,1.884,z],.067)
  }
  a.rod(j,gold,[0,1.879,-1.184],[0,1.879,1.184],.091)
  // The two suspension straps follow the barrel as it recoils.
  a.rod(h,wood,[0,.884,-1.267],[0,.884,1.274],.248)
  for(const z of [-1.173,-.053,.897]) a.rod(h,pewter,[0,.884,z],[0,.884,z+.106],.281,.281)
  a.hide(h,steel,pewter,coal,[[1.157,.884,.301,.312],[1.414,.892,.359,.32],[1.68,.89,.267,.218]])
  a.hide(h,gold,wood,belt,[[1.593,.876,.273,.216],[1.813,.881,.206,.166],[1.987,.873,.153,.11]],8)
  a.rod(h,steel,[0,.876,1.942],[0,.876,2.033],.147,.133,8)
}
function flier(a:Armoury,bat:boolean,[coat,trim,gem]:number[]) {
  a.oval(J.saddle,coat,0,1.188,0,.27,.261,.622)
  a.oval(J.head,bat ? trim:silk,0,1.323,.573,.244,.247,.243)
  if(bat) a.oval(J.head,black,0,1.312,.81,.094,.063,.049)
  else {
    a.rod(J.head,gold,[0,1.311,.678],[0,1.295,.906],.119,.056)
    a.rod(J.head,wood,[0,1.295,.896],[0,1.172,.95],.059,.003)
  }
  a.rod(J.tail,trim,[0,1.188,-.427],[0,1.054,-.942],.153,.271,5,.28)
  if(a.fine) {
    a.rod(J.saddle,trim,[0,1.169,.146],[0,1.219,.382],.268,.245,11)
    a.rod(J.saddle,gold,[0,1.195,.325],[0,1.203,.364],.264,.264,12)
    a.rod(J.saddle,gem,[0,1.005,.368],[0,.896,.491],.1,.006,5)
    if(!bat) for(let j=-2;j<=2;j++) {
      const c=Math.abs(j)
      a.rod(J.tail,j%2 ? coat:silk,[.041*j,1.188,-.396],[.257*j,1.054,-1.18+c*.107],.106,.017,6,.31)
      a.rod(J.head,c===2 ? gold:trim,[.074*j,1.505,.546],[.12*j,1.627-c*.036,.191],.062,.004,6)
    }
  }
  for(let k=0;k<2;k++) {
    const s=k ? 1:-1
    if(bat) a.rod(J.head,coat,[s*.119,1.495,.576],[s*.276,1.787,.591],.108,.004)
    a.oval(J.head,black,s*.134,1.394,.759,.041)
    a.rod(J.head,bat?silk:gem,[s*.098,1.286,.808],[s*.134,1.18,.811],.031,.002)
    if(a.fine) {
      if(bat) a.face(J.head,gem,[s*.125,1.552,.629],[s*.238,1.713,.626],[s*.212,1.495,.653])
      a.rod(J.head,gold,[s*.062,1.419,.791],[s*.231,1.489,.666],.027,.042)
      a.oval(J.head,gem,s*.125,1.408,.792,.022,.014,.008,7)
      a.rod(J.saddle,gold,[s*.119,1.056,-.02],[s*.149,.892,.045],.048,.033,6)
      for(let p=0;p<3;p++)
        a.rod(J.saddle,coal,[s*.143,.917,.049],[s*(.094+p*.063),.821,.146],.027,.005,4)
    }
    a.face(J.left+k,coat,[s*.083,1.29,.309],[s*.626,1.412,.25],[s*.721,1.248,-.486],[s*.102,1.093,-.335])
    const wing=J.elbowL+k
    a.rod(J.left+k,trim,[s*.139,1.261,.195],[s*.714,1.29,.22],.144,.094)
    if(bat) {
      const wrist:P=[s*.714,1.29,.22]
      const fingers:P[]=[[s*1.72,1.34,.122],[s*1.444,1.26,-.448],[s*1.193,1.215,-.747],[s*.659,1.24,-.564]]
      for(let j=0;j<fingers.length;j++) {
        const tip=fingers[j], prev=fingers[j-1]
        a.rod(wing,trim,wrist,tip,.048,.016,5)
        if(a.fine) {
          a.rod(wing,gem,[wrist[0],wrist[1]+.038,wrist[2]],[tip[0],tip[1]+.02,tip[2]],.011,.003,4)
          a.rod(wing,silk,tip,[tip[0]+s*.059,tip[1]-.075,tip[2]-.051],.027,.003,5)
        }
        if(!prev) continue
        const fold:P=[(tip[0]+prev[0])*.48,1.279,(tip[2]+prev[2])*.45+.127]
        a.face(wing,coat,wrist,tip,fold)
        a.face(wing,0xb32350,wrist,fold,prev)
      }
      a.rod(wing,silk,wrist,[s*.779,1.481,.291],.062,.004)
      continue
    }
    const n=a.fine ? 6:3
    for(let h=0;h<n;h++) {
      const z=.28-h*.75/n
      a.rod(wing,h%2 ? trim:coat,[s*.597,1.306,z],[s*(1.729-h*.84/n),1.286,z-.422],.134,.014,5,.45)
      if(a.fine) a.rod(wing,gem,[s*.616,1.343,z],[s*1.124,1.316,z-.282],.029,.003,4)
    }
  }
}
export function figure(unit:UnitDef,rank:number,fine:boolean,armour?:string) {
  const enamel=armour && /^#[a-f0-9]{6}$/i.test(armour) ? parseInt(armour.slice(1),16):undefined
  const a=new Armoury(fine,enamel),id=unit.id,team=unit.side ? red:blue
  if(airborne(id)) flier(a,id==='bat',team)
  else if(id==='ram') ram(a,team)
  else {
    soldier(a,id,team,rank)
    if(mounted(id)) mount(a,id==='boar',team)
  }
  return a.finish()
}

// Distant miniatures use the same vertex animation as their larger counterparts.
// A closed double pyramid costs eight triangles at three independent radii.
export function silhouette(unit:UnitDef) {
  const a = new Armoury(false), [coat,trim,gem]=unit.side ? red:blue
  const id=unit.id
  const peak=(joint:J,color:number,x:number,y:number,z:number,w:number,h:number,d:number) => {
    const up:P=[x,y+h,z],down:P=[x,y-h,z]
    const outline:P[]=[[x+w,y,z],[x,y,z+d],[x-w,y,z],[x,y,z-d]]
    for(let i=0;i<4;i++) {
      const left=outline[i],right=outline[(i+1)%4]
      a.face(joint,color,left,up,right,down)
    }
  }
  if(id==='ram') {
    peak(J.saddle,wood,0,.611,0,1,.645,1.59)
    peak(J.saddle,coat,0,1.239,0,1.34,.722,1.724)
    a.rod(J.neck,steel,[0,.861,.39],[0,.861,1.889],.425,.191,4)
    for(let k=0;k<4;k++) peak(J.ankleFL+k,black,k%2 ? .74:-.74,.39,k<2 ? .49:-.49,.186,.39,.391)
  } else if (airborne(id)) {
    peak(J.saddle,coat,0,1.208,0,.452,.369,.948)
    peak(J.head,gem,0,1.313,.578,.264,.278,.377)
    for(let s=0;s<2;s++) {
      const dir=s ? 1:-1
      a.face(J.left+s,coat,[0,1.39,.35],[dir*1.754,1.46,0],[dir*.721,1.18,-.58],[0,1.149,-.41])
      a.face(J.left+s,trim,[0,1.04,.19],[dir*1.754,1.46,0],[dir*.721,1.18,-.58])
    }
  } else {
    if(mounted(id)) {
      peak(J.saddle,trim,0,.896,0,.661,.609,1.19)
      peak(J.neck,id==='boar' ? belt:pewter,0,1.341,.842,.531,.609,.732)
      for(let i=0;i<4;i++) peak(J.foreL+i,black,i%2 ? .237:-.237,.506,i<2 ? .49:-.49,.153,.51,.222)
    }
    for(let s=0;s<2;s++) peak(J.thighL+s,black,s ? .18:-.18,.436,0,.181,.436,.24)
    peak(J.chest,coat,0,1.119,0,.647,.668,.379)
    // Preserve the collar, metal shoulders and helmet rim at map distance.
    peak(J.cape,trim,0,.876,-.264,.481,.526,.204)
    if(!mounted(id)){
      for(const s of [0,1]){
        const sign=s?1:-1
        peak(J.left+s,unit.range>3?trim:steel,sign*.38,1.333,0,.232,.216,.28)
        peak(J.handL+s,belt,sign*.335,.976,.23,.124,.221,.13)
      }
      peak(J.head,skin,0,1.58,.265,.275,.212,.173)
    }
    peak(J.head,gold,0,1.69,.076,.419,.111,.363)
    peak(J.head,unit.range>3 ? coat:steel,0,1.693,0,.402,.404,.407)
    peak(J.head,unit.range>3 ? gem:coat,0,1.955,-.061,.155,.286,.393)
    if(id==='galer'||id==='gunner') a.rod(J.handL,gold,[-.33,.244,.35],[-.33,1.722,.35],.07,.07,3)
    else if(id==='bomber'||id==='drummer') peak(J.chest,id==='bomber' ? black:gold,0,1.041,.492,.456,.432,.46)
    else {
      peak(J.handL,coat,-.373,.97,.43,.429,.484,.22)
      if(unit.armor==='heavy' && !mounted(id)) peak(J.handR,gem,.362,.971,.412,.268,.299,.242)
      else a.rod(J.handR,silk,[.331,.946,.341],[.331,mounted(id) ? 2.906:2.164,.346],.12,.041,3)
    }
  }
  return a.finish()
}
