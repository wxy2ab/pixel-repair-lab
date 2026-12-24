import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender'
import '@babylonjs/core/Engines/Extensions/engine.multiRender'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline'
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline'
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent'
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent'
import type { StageContext } from './stage'
import { W,H } from './maps'

export function atmosphere(ctx: StageContext) {
  const { scene, camera, quality, scale, battle:b } = ctx
  const theme = b.field.map.theme
  const night = theme==='marsh' || b.config.twist==='bloodmoon'
  const sunset = theme==='lava' || theme==='maple' || theme==='autumn'
  const snow = theme==='snow'
  const horizon = night ? '#767fae' : sunset ? '#ffce99' : snow ? '#e4f5ff' : '#c1e8f3'
  const sky = night ? '#19204c' : sunset ? '#685289' : '#3086cf'
  scene.fogMode=3
  scene.fogColor = Color3.FromHexString(horizon)
  scene.clearColor = Color4.FromColor3(scene.fogColor,1)
  const sun = new DirectionalLight('Sun',new Vector3(.45,-.9,-.5).normalize(),scene)
  sun.diffuse = Color3.FromHexString(night?'#ced8ff':sunset?'#ffcd99':'#fff1d6')
  sun.intensity = night ? .76 : .91
  sun.shadowMinZ=2; sun.shadowMaxZ=scale*200
  const hemi=new HemisphericLight('Skylight',Vector3.Up(),scene)
  hemi.groundColor = Color3.FromHexString(night?'#917aab':'#a18b82')
  hemi.diffuse = Color3.FromHexString(night?'#8495db':'#c5ddff')
  hemi.intensity = night ? .69 : .72
  if(quality>0) {
    sun.shadowFrustumSize=scale*[0,100,98,100][quality]
    const shadow=ctx.shadow=new ShadowGenerator([0,1024,2048,4096][quality],sun)
    shadow.bias=.00045; shadow.normalBias=.115; shadow.setDarkness(.31)
    shadow.usePercentageCloserFiltering=true
    shadow.filteringQuality=quality===3?ShadowGenerator.QUALITY_MEDIUM:ShadowGenerator.QUALITY_LOW
  }
  if (quality>=2) {
    const post=new DefaultRenderingPipeline('Sunlight',false,scene,[camera])
    post.bloomThreshold=.86; post.bloomWeight=.18; post.bloomKernel=34
    post.bloomScale=.35; post.bloomEnabled=true
    post.fxaaEnabled=true
    if(quality===3 && SSAO2RenderingPipeline.IsSupported) {
      const occlusion=new SSAO2RenderingPipeline('Contact',scene,{ssaoRatio:.5,blurRatio:.5},[camera],true)
      occlusion.radius=1.6; occlusion.totalStrength=.72; occlusion.samples=8; occlusion.maxZ=140
    }
  }
  const globe=CreateSphere('Sky',{diameter:700*scale,segments:24,sideOrientation:1},scene)
  globe.infiniteDistance=true;globe.applyFog=false;globe.isPickable=false
  const material=new StandardMaterial('Sky',scene)
  material.disableLighting=true;material.backFaceCulling=false
  globe.material=material
  const clouds = new DynamicTexture('Clouds',{width:2048,height:512},scene,false)
  const c=clouds.getContext() as CanvasRenderingContext2D
  const grad=c.createLinearGradient(0,0,0,278)
  grad.addColorStop(0,sky);grad.addColorStop(.53,sky);grad.addColorStop(.97,horizon)
  c.fillStyle=grad;c.fillRect(0,0,2048,512)
  for(let i=0;i<64;i++) {
    const x=(i*773)%2048,y=140+Math.sin(i*13)*78
    c.fillStyle=night?'#b9bfe135':'#fff9e679'
    c.beginPath()
    for (let j=-3;j<=3;j++) {
      const r=7+9*Math.cos(j*.5)+4*Math.sin(i+j)
      c.moveTo(x+j*16+r*1.5,y)
      c.ellipse(x+j*16,y,r*1.5,r,0,0,Math.PI*2)
    }
    c.fill()
  }
  clouds.update()
  material.emissiveTexture=clouds
  return (now:number,distance:number) => {
    globe.rotation.y=now*.004
    scene.fogStart=Math.max(18, distance*.92)
    scene.fogEnd=scene.fogStart+Math.max(67*scale,distance*.96)
    sun.position.copyFrom(sun.direction).scaleInPlace(-scale*100)
    sun.position.x+=W*scale*.5; sun.position.z+=H*scale*.5
  }
}
