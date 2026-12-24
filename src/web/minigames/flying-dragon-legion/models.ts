import { Color3 } from '@babylonjs/core/Maths/math.color'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import '@babylonjs/loaders/glTF'
import '@babylonjs/core/Animations/animatable'
import type { Scene } from '@babylonjs/core/scene'
import type { StageContext } from './stage'
import sigil from './assets/sky-sigil.glb?url'

/** Load an intact local GLB. Passing the binary avoids any external file lookup on file://.
 * The caller can instantiate rigs with distinct skeletons and animation groups in the same scene. */
export async function loadModel(scene: Scene, url: string) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Cannot load local GLB')
  const bytes = new Uint8Array(await response.arrayBuffer())
  return LoadAssetContainerAsync(bytes,scene,{pluginExtension:'.glb'})
}

export async function standard(ctx: StageContext, side: number) {
  const model = await loadModel(ctx.scene,sigil)
  model.addAllToScene()
  const root = model.rootNodes[0] as typeof model.meshes[number]
  const core = ctx.battle.sides[side].core
  root.position.set(core.x*ctx.scale,ctx.ground(core.x,core.y)+ctx.scale*8.5,core.y*ctx.scale)
  root.scaling.scaleInPlace(ctx.scale*.59)
  root.rotationQuaternion=null
  const crystal=model.meshes.find(m=>m.name.startsWith('orb__'))
  if(crystal) crystal.rotationQuaternion=null
  const dye = ctx.regalia?.badge?.color
  if (dye && crystal?.material instanceof PBRMaterial) {
    const tint = Color3.FromHexString(dye).toLinearSpace()
    crystal.material.albedoColor = tint
    crystal.material.emissiveColor = tint.scale(.72)
  }
  return (now:number) => {
    if (crystal) crystal.rotation.y=now*.84
    root.rotation.y=.18*Math.sin(now*.7)
    root.setEnabled(core.alive)
  }
}
