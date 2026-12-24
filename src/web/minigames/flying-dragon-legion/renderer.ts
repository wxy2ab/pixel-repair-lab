import { readRegalia } from './wardrobe'
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import { Engine } from '@babylonjs/core/Engines/engine'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture'
import glslangJS from '@babylonjs/core/assets/glslang/glslang.js?url'
import glslangWASM from '@babylonjs/core/assets/glslang/glslang.wasm?url'
import tintJS from '@babylonjs/core/assets/twgsl/twgsl.js?url'
import tintWASM from '@babylonjs/core/assets/twgsl/twgsl.wasm?url'
import { atmosphere } from './atmosphere'
import { standard } from './models'
import { Landscape } from './landscape'
import { Army } from './army'
import { Dragons } from './dragons'
import { Lens } from './lens'
import { Insignia } from './insignia'
import type { Quality, StageContext } from './stage'
import type { Sortie } from './sortie'

type Backend = WebGPUEngine | Engine
export async function startEngine(canvas: HTMLCanvasElement, quality:Quality, compatibility:boolean):Promise<Backend> {
  if(!compatibility && await WebGPUEngine.IsSupportedAsync.catch(()=>false)) {
    const gpu = new WebGPUEngine(canvas,{ antialias:quality>1, powerPreference:'high-performance' })
    try {
      await gpu.initAsync({jsPath:glslangJS,wasmPath:glslangWASM},{jsPath:tintJS,wasmPath:tintWASM})
      await gpu.prepareGlslangAndTintAsync()
      return gpu
    } catch(e) {
      console.warn('WebGPU initialization',e)
      gpu.dispose()
      // The canvas might already have a GPU context. Retry with a fresh canvas.
      throw Error('WebGPU')
    }
  }
  const engine=new Engine(canvas,quality>=1,{stencil:true,preserveDrawingBuffer:false,powerPreference:'high-performance'})
  if(engine.webGLVersion<2) {engine.dispose();throw Error('WebGL 2')}
  return engine
}

export class Battlefield {
  readonly ctx: StageContext
  readonly lens: Lens
  readonly hud: Insignia
  readonly world: Landscape
  readonly army: Army
  readonly dragons: Dragons
  private skies
  private banner?: (now:number)=>void
  private resize: ResizeObserver
  private time=-1
  constructor(readonly game:Sortie, readonly engine:Backend, canvas:HTMLCanvasElement, overlay:HTMLCanvasElement,
    map:HTMLCanvasElement,quality:Quality) {
    const scene=new Scene(engine)
    scene.useRightHandedSystem=true
    scene.skipPointerMovePicking=true; scene.detachControl()
    const camera=new FreeCamera('Command',new Vector3(0,40,60),scene)
    const scale=game.battle.config.metresPerCell ?? 2
    camera.inputs.clear(); camera.minZ=.15; camera.maxZ=600*scale
    const ctx: StageContext=this.ctx={scene,player:game.side,regalia:readRegalia(),battle:game.battle,quality,scale,camera,shadow:null,
      cast(mesh) {
        const list=ctx.shadow?.getShadowMap()?.renderList
        if (list && list.length<[0,58,110,170][quality] && !list.includes(mesh)) ctx.shadow!.addShadowCaster(mesh,false)
      },
      ground:(x,y)=>this.world.ground(x,y)}
    this.skies=atmosphere(ctx)
    this.world=new Landscape(ctx)
    this.dragons=new Dragons(ctx,game.side)
    this.lens=new Lens(ctx,canvas,game.side,this.dragons.positions,game.spec.n===1)
    this.army=new Army(ctx)
    this.hud=new Insignia(ctx,this.lens,overlay,map)
    this.resize=new ResizeObserver(()=>this.fit())
    this.resize.observe(canvas)
    this.fit()
  }
  async prepare() {
    this.banner=await standard(this.ctx,this.game.side)
    this.engine.beginFrame()
    this.render(this.game.battle.time,0)
    this.engine.endFrame()
    await this.ctx.scene.whenReadyAsync()
  }
  fit() {
    this.engine.resize()
    this.lens.resize()
    this.hud.resize()
  }
  render(now:number,dt:number) {
    const elapsed=this.time<0 ? 0 : Math.max(0,now-this.time)
    this.time=now
    this.world.update(now,elapsed)
    this.banner?.(now)
    this.dragons.update(now,elapsed)
    this.lens.update(dt)
    this.army.update(now,elapsed)
    this.skies(now,this.lens.distance)
    this.game.clearEffects()
    this.ctx.scene.render()
    this.hud.draw(this.dragons.positions)
  }
  dispose() {
    this.resize.disconnect()
    this.lens.dispose()
    this.ctx.scene.dispose()
  }
}
