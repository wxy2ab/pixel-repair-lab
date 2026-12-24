import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { HEROES } from '../../src/web/minigames/hero-towers/hero'
import { TOWERS } from '../../src/web/minigames/hero-towers/towers'
import { CastleDress, castleLook } from '../../src/web/minigames/hero-towers/castleSkins'
import { CastleWorks } from '../../src/web/minigames/hero-towers/castleWorks'
import { TowerLife } from '../../src/web/minigames/hero-towers/towerlife'
import { BattleVfx } from '../../src/web/minigames/hero-towers/vfx'
import { ModelLibrary, type Shapes } from '../../src/web/minigames/hero-towers/models'
import shapes from '../../src/web/minigames/hero-towers/sculpts.generated.json'
import { skinShapes, TOWER_MODEL } from '../../src/web/minigames/hero-towers/skins'
import type { Reward } from '../../src/web/minigames/hero-towers/rewards'

const original = shapes as unknown as Shapes
type Demo = 'attack' | 'cast'
/** The keep each castle look is shown on, raised to its highest rank. */
const KEEPS = [['citadel', 'citadel'], ['palace', 'palace'], ['keep', 'castle']] as const
export const previewAngle = (item:Reward) => item.hero ? .43 : -.46

// The display stand uses the game's joint positions and geometry, without a battle engine.
export function exhibit(item: Reward, plain = false) {
  const scene = new THREE.Scene()
  const stand = new THREE.Group()
  const light = new THREE.DirectionalLight(0xfff4de, 2.05)
  light.position.set(4, 7, 5)
  const rim = new THREE.DirectionalLight(0xadcaff, 1.65)
  rim.position.set(-3, 5, -5)
  scene.add(stand, light, rim, new THREE.HemisphereLight(0xfffaff, 0xb1bbef, 1.85))
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .01, 48)
  const solid = new THREE.MeshLambertMaterial({vertexColors:true, flatShading:true})
  const trim = solid.clone()
  const glow = new THREE.MeshBasicMaterial({vertexColors:true})
  const isModel = !!(item.hero || item.tower || item.kind === 'castle')
  const lib = new ModelLibrary(isModel && !plain ? skinShapes(original,[item]) : original)
  const model = item.hero ? HEROES[item.hero].model : item.tower ? TOWER_MODEL[item.tower] :
    item.kind === 'castle' ? KEEPS[item.variant][1] : ''
  function joint(name: string, x = 0, y = 0, z = 0) {
    const obj = new THREE.Group()
    const g = lib.get(model,name)
    if (g.solid) obj.add(new THREE.Mesh(g.solid, name === 'trim' ? trim : solid))
    if (g.glow) obj.add(new THREE.Mesh(g.glow,glow))
    obj.position.set(x,y,z)
    stand.add(obj)
    return obj
  }
  let vfx: BattleVfx | undefined
  let idle: TowerLife | undefined
  let dress: CastleDress | undefined
  let weapon: THREE.Group | undefined
  let width = 4, target = .85
  if (item.hero) {
    joint('body')
    weapon = joint('arm',.34,.8)
    weapon.rotation.set(.21,.12,0)
  } else if (item.tower) {
    const def = TOWERS[item.tower]
    trim.color.set(def.color)
    for (const j of ['base','tier2','tier3','tier4','trim']) joint(j)
    weapon = joint('head',0,def.headHeight,item.tower === 'ratnest' ? -.05 : item.tower === 'outriders' ? -.1 : 0)
    idle = new TowerLife(item.tower, lib.has(model,'idle') ? joint('idle') : null, stand, 1)
  } else if (item.kind === 'castle') {
    const style = KEEPS[item.variant][0]
    trim.color.set(plain ? '#5a8be0' : item.colors[1])
    joint('root')
    joint('trim')
    new CastleWorks(stand, style, 4, solid, () => {
      const g = lib.get('ballista','head')
      return [...g.solid ? [new THREE.Mesh(g.solid,solid)] : [], ...g.glow ? [new THREE.Mesh(g.glow,glow)] : []]
    }, plain ? undefined : castleLook(item.variant).works)
    if (!plain) {
      dress = new CastleDress(stand, style, item.variant, solid, glow)
      vfx = new BattleVfx()
      scene.add(vfx.group)
    }
  } else {
    vfx = new BattleVfx()
    scene.add(vfx.group)
    vfx.equip(item.kind === 'kill' ? item : undefined, item.kind === 'aura' ? item : undefined)
    if (item.kind === 'aura') {
      vfx.auraAt(0,0,true)
      target = 0
    }
  }
  if (isModel) {
    const box = new THREE.Box3().setFromObject(stand)
    const dims = box.getSize(new THREE.Vector3())
    width = Math.max(dims.y * 1.24, Math.hypot(dims.x, dims.z) * .97, 1)
    target = (box.max.y + box.min.y) / 2
  }
  const tilt = item.kind === 'aura' ? 1.01 : item.tower || item.kind === 'castle' ? .51 : .66
  if (item.hero || item.kind === 'castle') {
    // Leave enough space for the highest wingtip or the treasure at a gate, even when the stand turns a full revolution.
    const p = new THREE.Vector3()
    let top = -Infinity, low = Infinity, radius = 0
    stand.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return
      const vertices = mesh.geometry.getAttribute('position')
      for (let i=0;i<vertices.count;i++) {
        p.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld)
        const distance = Math.hypot(p.x,p.z)
        radius = Math.max(radius,distance)
        top = Math.max(top,p.y*Math.cos(tilt)+distance*Math.sin(tilt))
        low = Math.min(low,p.y*Math.cos(tilt)-distance*Math.sin(tilt))
      }
    })
    target = (top+low)/2/Math.cos(tilt)
    width = Math.max(radius*2,top-low)*1.055
  }
  camera.position.set(0, target + Math.sin(tilt) * 9, Math.cos(tilt) * 9)
  camera.lookAt(0,target,0)
  camera.left = camera.bottom = -width / 2
  camera.right = camera.top = width / 2
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  let until = 0
  let action: Demo | undefined, age = 0
  const restZ = weapon?.position.z ?? 0
  const rest = weapon?.rotation.clone()
  const melee = item.hero === 'knight' || item.hero === 'beastcaller' || item.tower === 'barracks' || item.tower === 'cavalry'
  function demo(move: Demo, reduced: boolean) {
    if (!weapon || plain) return
    if (!vfx) {
      vfx = new BattleVfx()
      scene.add(vfx.group)
      vfx.equipWeapons(item.hero ? item : undefined, item.tower ? {[item.tower]:item} : {})
    }
    vfx.clear()
    vfx.reduced = reduced
    action = move
    age = 0
    idle?.strike()
  }
  function perform(fx: BattleVfx, heading: number) {
    const arms = fx.weapons!
    const reach = width * .48
    if (action === 'cast') {
      arms.cast(item,0,0,reach,heading)
    } else if (melee) {
      arms.slash(item,{x:0,y:target,z:0},heading,reach,false)
    } else {
      const muzzle = new THREE.Vector3(0,weapon!.position.y || target,width*.18).applyAxisAngle(stand.up,heading)
      const hit = new THREE.Vector3(Math.sin(heading)*reach,target*.76,Math.cos(heading)*reach)
      arms.fire(item,muzzle,heading)
      if (!fx.reduced) fx.streak(item.colors[2],item.colors[0],.18,.23,(k,out)=>out.lerpVectors(muzzle,hit,k),true)
      fx.after(.22,()=>arms.impact(item,hit.x,hit.y,hit.z,width*.2))
    }
  }
  function draw(renderer: THREE.WebGLRenderer, dt: number, angle: number) {
    stand.rotation.y = angle
    idle?.update(dt,false)
    if (vfx) {
      if (weapon && rest && action) {
        dt *= .64
        if (age < .13 && age+dt >= .13) perform(vfx,angle)
        age += dt
        const swing = Math.sin(Math.PI*Math.min(1,age/.44))
        const pose = action === 'cast' ? -1.95 : melee ? -.82 : -.45
        weapon.rotation.set(rest.x+swing*pose*(item.tower ? .25 : 1),rest.y+(melee ? swing*(.5-age)*2 : 0),0)
        if (item.tower) weapon.position.z = restZ - swing*.15
        camera.zoom = 1 - Math.min(1,age/.17,Math.max(0,(1.28-age)/.3))*.22
        camera.updateProjectionMatrix()
        if (age >= 1.28) action = undefined
      }
      if (item.kind === 'kill' && (until -= dt) <= 0) {
        vfx.finish(0,0,0,0)
        until = .55
      }
      dress?.update(dt,vfx,4)
      vfx.update(dt,camera)
    }
    renderer.render(scene,camera)
  }
  return { draw, demo, dispose() {
    vfx?.dispose()
    stand.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    lib.dispose()
    solid.dispose()
    trim.dispose()
    glow.dispose()
  }}
}

export function RewardPreview({item,zh}: {item: Reward; zh:boolean}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [plain, setPlain] = useState(false)
  const [failed, setFailed] = useState(false)
  const angle = useRef(previewAngle(item))
  const demo = useRef<(move:Demo)=>void>(undefined)
  const drag = useRef<number | null>(null)
  const redraw = useRef<() => void>(undefined)
  const armed = !!(item.hero || item.tower), model = armed || item.kind === 'castle'
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({canvas:el, alpha:true, antialias:true}) }
    catch { setFailed(true); return }
    renderer.setSize(550,550,false)
    const display = exhibit(item,plain)
    let last = performance.now(), loop = 0, elapsed = 0
    const frame = (now:number) => {
      const dt = Math.min(.06,Math.max(0,now-last) / 1000)
      last = now
      if (drag.current === null && !reduced) elapsed += dt
      // Slow down the brief kill mark so its detail is legible between bursts.
      display.draw(renderer,item.kind === 'kill' ? dt*.48 : dt,angle.current + Math.sin(elapsed*.9)*.22)
      loop = requestAnimationFrame(frame)
    }
    display.draw(renderer,.15,angle.current)
    if (reduced) redraw.current = () => display.draw(renderer,0,angle.current)
    let reset: number | undefined
    demo.current = move => {
      display.demo(move,reduced)
      if (reduced) {
        // A deliberate preview shows one still of the strike and then restores the pose.
        display.draw(renderer,.33,angle.current)
        window.clearTimeout(reset)
        reset = window.setTimeout(()=>display.draw(renderer,2,angle.current),1300)
      }
    }
    if (!reduced) loop = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(loop)
      window.clearTimeout(reset)
      demo.current = undefined
      redraw.current = undefined
      display.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }, [item,plain])
  return <div className="reward-stage">
    <div className="reward-orbit" aria-hidden="true"/>
    {failed ? <span>{zh ? '设备暂不支持 3D 预览' : '3D preview unavailable'}</span> :
      <canvas key={String(plain)} ref={canvas} data-draggable={model} aria-label={item.name[zh?'zh':'en']}
        onPointerDown={event => {
          if (!model) return
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = event.clientX
        }}
        onPointerMove={e => {
          if (drag.current === null) return
          angle.current += (e.clientX - drag.current) * .019
          drag.current = e.clientX
          redraw.current?.()
        }}
        onLostPointerCapture={() => { drag.current = null }}/>}
    {model && !failed && <span className="reward-drag">{zh?'拖动旋转':'Drag to rotate'}</span>}
    {model && !failed && <div className="reward-controls">
      <div className="reward-compare">
        <button type="button" aria-pressed={plain} onClick={()=>setPlain(!plain)}>{plain ? (zh?'查看皮肤':'Show skin') : (zh?'对比原装':'Compare original')}</button>
      </div>
      {armed && <div className="reward-demo">
        <button type="button" disabled={plain} onClick={()=>demo.current?.('attack')}>{zh?'攻击':'Attack'}</button>
        <button type="button" disabled={plain} onClick={()=>demo.current?.('cast')}>{zh?'施法':'Cast'}</button>
      </div>}
    </div>}
  </div>
}
