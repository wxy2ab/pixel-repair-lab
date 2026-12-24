// One shared pose atlas per troop type and detail tier. The close-up rig also
// bakes these frames, using the same bind matrices and combat poses as the hero.
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import type { Scene } from '@babylonjs/core/scene'
import { figure, silhouette } from './armyFigures'
import { LegionRig, mounted, turn } from './armyRig'
import type { UnitDef } from './types'

export const frames=12
// Five intervals for a quarter-second, non-looping impact. Only mounted
// units store these extra six rows, including the final planted pose.
export const impactFrames=5
export const clips = {
  walk:0, swing:frames+1, idle:2*(frames+1), fall:3*(frames+1),
  // The last two loops are shared slots. Infantry close their shield
  // line at a run while mounted troops peel off to regroup.
  charge:4*(frames+1), hook:4*(frames+1), regroup:5*(frames+1),
  wall:5*(frames+1),
  impact:6*(frames+1),
}
export const alternates=(id:string)=>id==='talon'||id==='warden'
// Three frames to coil, four across the cut, two for the check and three
// for the recovery. The contact at frame seven is exactly the combat beat.
// Nonlinear sampling preserves the atlas size and the two texture fetches.
export const strikeFrame=(t:number)=>t<.34 ? t*(3/.34):t<.51 ? 3+(t-.34)*(4/.17):
  t<.66 ? 7+(t-.51)*(2/.15):9+(t-.66)*(3/.34)
const strikeTime=(f:number)=>f<3 ? f*.34/3:f<7 ? .34+(f-3)*.17/4:f<9 ? .51+(f-7)*.15/2:.66+(f-9)*.34/3
// All unsigned 24-bit integers are exactly representable in an RGBA32F
// channel. Signed normal components occupy one byte each in the position's
// spare channel. This halves both atlas memory and animation texture reads.
const encodeAxis=(component:number)=>Math.round(127+127*Math.max(-1,Math.min(1,component)))
export const packDirection=(x:number,y:number,z:number)=>encodeAxis(x)*65536+encodeAxis(y)*256+encodeAxis(z)

export function bake(rig:LegionRig,id:string,data:VertexData) {
  const positions=data.positions!,normals=data.normals!,indices=data.matricesIndices!
  const count=positions.length/3, width=count
  const horse=mounted(id),height=horse ? clips.impact+impactFrames+1:(frames+1)*(alternates(id) ? 6:4)
  const atlas=new Float32Array(width*height*4)
  for(let row=0;row<height;row++) {
    const p=(row%(frames+1))/frames, swing=row>=clips.swing && row<clips.idle
    const extra=row>=clips.charge,fall=row>=clips.fall&&!extra
    const regroup=row>=clips.regroup,hook=extra&&!horse&&!regroup
    if(row>=clips.impact) {
      const impact=1-(row-clips.impact)/impactFrames
      rig.pose(id,.21,0,0,0,0,0,0,0,0,0,impact)
    } else if(!horse && row>=clips.wall) {
      rig.pose(id,p,0,1,0,p*turn,0,0,1)
    } else {
      const t=(swing||hook) && (horse||alternates(id)) ? strikeTime(row%(frames+1)):p
      rig.pose(id,t,hook ? 1+t:swing ? t:0,row<clips.swing||extra&&horse ? 1:0,
        swing||hook ? 1:0,t*turn,0,fall ? p:0,extra&&horse&&!regroup ? 1:0,regroup ? 1:0)
    }
    rig.skeleton.prepare(true)
    const m=rig.skeleton.getTransformMatrices(null)
    const sole=fall ? 0:rig.sole(id,m)
    for(let i=0;i<count;i++) {
      const k=indices[i*4]*16,j=i*3,t=(row*width+i)*4
      const x=positions[j],y=positions[j+1],z=positions[j+2],nx=normals[j],ny=normals[j+1],nz=normals[j+2]
      for(let a=0;a<3;a++) atlas[t+a]=x*m[k+a]+y*m[k+4+a]+z*m[k+8+a]+m[k+12+a]
      atlas[t+1]-=sole
      atlas[t+3]=packDirection(nx*m[k]+ny*m[k+4]+nz*m[k+8],
        nx*m[k+1]+ny*m[k+5]+nz*m[k+9],nx*m[k+2]+ny*m[k+6]+nz*m[k+10])
    }
  }
  return {atlas,width,height}
}

const instance = `
precision highp float;
attribute vec3 position;
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
attribute vec4 cycle;
uniform mat4 viewProjection;
`
const vertexSource=instance+`
attribute vec4 color;
attribute float column;
uniform sampler2D poses;
uniform vec2 texel;
varying vec3 shade;
vec3 decodeDirection(float code) {
  return mod(floor(code * vec3(1./65536.,1./256.,1.)),256.)-127.;
}
void main() {
  vec2 uv = texel * vec2(column, floor(cycle.x)+.5);
  vec2 dy = vec2(0.,texel.y);
  float f = fract(cycle.x);
  vec4 startPose = texture2D(poses,uv), endPose = texture2D(poses,uv+dy);
  vec3 p = mix(startPose.xyz,endPose.xyz,f);
  if(color.a>1.5 && cycle.y<1.5) p=vec3(0.,1.25,0.);
  vec3 n = mix(decodeDirection(startPose.w),decodeDirection(endPose.w),f);
  float chilled=step(1.5,cycle.w);
  float recoil=(cycle.w-2.*chilled)*clamp(p.y-.25,0.,1.72);
  p.z-=.29*recoil;
  p.y-=.078*recoil;
  n.y+=.17*recoil*n.z;
  mat4 model = mat4(world0,world1,world2,world3);
  gl_Position = viewProjection * model * vec4(p,1.);
  n = normalize(mat3(model)*n+vec3(.0001));
  vec3 lightDir=vec3(-.49,.79,.36);
  float sun = max(dot(n,lightDir),0.);
  float light = .3+.11*n.y+.46*sun;
  vec3 fabric = color.rgb;
  if(cycle.y > .5 && color.a<.5) fabric = vec3(1.,.51,.084);
  vec3 lit = sqrt(max(vec3(.001),fabric*light))+.018;
  vec3 eye = -vec3(viewProjection[0].w,viewProjection[1].w,viewProjection[2].w);
  float gloss = clamp(dot(2.*n*sun-lightDir,eye),0.,1.);
  gloss *= gloss; gloss *= gloss; gloss *= gloss;
  lit += (.3*gloss + .047*sun)*(1.-step(.75,color.a))*vec3(1.,.92,.77);
  lit *= .86+.14*min(max(0.,p.y),1.);
  shade = mix(lit,vec3(1.,.77,.47),cycle.z)+vec3(0.,.22,.44)*chilled;
}`
const fragmentSource=`precision highp float;
varying vec3 shade;
void main() { gl_FragColor=vec4(shade,1.); }`

const shadowVertex=instance+`
varying vec2 disc;
varying vec4 insignia;
void main() {
  disc = position.xz;
  insignia = cycle;
  mat4 model = mat4(world0,world1,world2,world3);
  gl_Position = viewProjection * model * vec4(position,1.);
}`
const shadowFragment=`precision highp float;
varying vec2 disc;
varying vec4 insignia;
void main() {
  float r=length(disc);
  float ring=(1.-smoothstep(.02,.11,abs(r-.79)))*insignia.w;
  gl_FragColor=vec4(mix(vec3(.04,.025,.09),insignia.rgb,ring),.37*(1.-smoothstep(0.,1.,r))+.8*ring);
}`

export function shadowBatch(scene:Scene,capacity:number) {
  const mesh=new Mesh('Footprints',scene)
  const plane=new VertexData()
  plane.positions=[-1,0,-1,1,0,-1,1,0,1,-1,0,1]
  plane.indices=[0,2,1,0,3,2]
  plane.applyToMesh(mesh)
  const mat=new ShaderMaterial('Contact',scene,{vertexSource:shadowVertex,fragmentSource:shadowFragment},{
    attributes:['position','cycle'],uniforms:['viewProjection'],needAlphaBlending:true,
  })
  mat.backFaceCulling=false
  mat.disableDepthWrite=true
  mesh.material=mat
  return new Platoon(mesh,capacity)
}

export function vatBatch(scene:Scene,unit:UnitDef,rig:LegionRig,far:boolean,capacity:number) {
  const mesh=new Mesh(unit.id+(far?' · far':' · mid'),scene)
  const data=far ? silhouette(unit):figure(unit,1,false)
  const {atlas,width,height}=bake(rig,unit.id,data)
  const pose=RawTexture.CreateRGBATexture(atlas,width,height,scene,false,false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT)
  const material=new ShaderMaterial(mesh.name,scene,{vertexSource,fragmentSource},{
    attributes:['position','color','column','cycle'],uniforms:['viewProjection','texel'],samplers:['poses'],
  })
  material.backFaceCulling=false
  material.setTexture('poses',pose)
  material.setVector2('texel',new Vector2(1/width,1/height))
  const columns=new Float32Array(width)
  for(let i=0;i<columns.length;i++) columns[i]=i+.5
  mesh.setVerticesData('position',data.positions!)
  mesh.setVerticesData('color',data.colors!)
  mesh.setVerticesData('column',columns,false,1)
  mesh.setIndices(data.indices!)
  mesh.material=material
  return new Platoon(mesh,capacity)
}

export class Platoon {
  private readonly world:Float32Array
  private readonly param:Float32Array
  count=0
  constructor(private readonly mesh:Mesh,capacity:number) {
    mesh.alwaysSelectAsActiveMesh=true
    mesh.isPickable=false
    mesh.doNotSyncBoundingInfo=true
    this.world=new Float32Array(capacity*16)
    this.param=new Float32Array(capacity*4)
    mesh.thinInstanceSetBuffer('matrix',this.world,16,false)
    mesh.thinInstanceSetBuffer('cycle',this.param,4,false)
  }
  put(x:number,y:number,z:number,yaw:number,scale:number,a:number,b:number,c:number,d:number) {
    const cs=Math.cos(yaw)*scale,sn=Math.sin(yaw)*scale
    const k=this.count*16,p=this.count*4,w=this.world
    w[k]=w[k+10]=cs
    w[k+5]=scale;w[k+2]=-sn;w[k+8]=sn
    w[k+12]=x;w[k+13]=y;w[k+14]=z;w[k+15]=1
    this.param[p]=a;this.param[p+1]=b;this.param[p+2]=c;this.param[p+3]=d
    this.count++
  }
  flush() {
    const n=this.count
    this.mesh.setEnabled(n>0)
    if(!n)return
    this.mesh.thinInstanceCount=n
    this.mesh.thinInstancePartialBufferUpdate('matrix',n,0)
    this.mesh.thinInstancePartialBufferUpdate('cycle',n,0)
    this.count=0
  }
}
