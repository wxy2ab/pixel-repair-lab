import { useLayoutEffect, useRef, useState } from 'react'
import * as T from 'three'
import type { Locale } from '../../src/shared/types'
import { BOSSES } from '../../src/web/minigames/hero-towers/bosses'
import { ASCEND_SECONDS, bossProfile, type BossDuel } from '../../src/web/minigames/hero-towers/bossDuels'
import { BOSS_HUES } from '../../src/web/minigames/hero-towers/bossGlyphs'
import { BossMantle } from '../../src/web/minigames/hero-towers/bossMantle'
import { bossBody, chisel, extentOf, FACET, WING_MOUNT } from '../../src/web/minigames/hero-towers/bosslook'
import { disposeGaits, gaitMaterial, gaitOf, lordMaterial } from '../../src/web/minigames/hero-towers/gait'
import { lordForm, lordMatrix } from '../../src/web/minigames/hero-towers/lordRig'
import { ModelLibrary, type Shapes } from '../../src/web/minigames/hero-towers/models'
import shapes from '../../src/web/minigames/hero-towers/sculpts.generated.json'
import { BattleVfx } from '../../src/web/minigames/hero-towers/vfx'

export type BossAction = 'idle' | 'attack' | 'cast' | 'transform'
type Phase = 1 | 2
interface Props {
  kind: string
  phase: Phase
  action: BossAction
  paused: boolean
  overhead: boolean
  locale: Locale
  onPhase?: (phase: Phase) => void
}

const smooth = (x: number) => T.MathUtils.smoothstep(x, 0, 1)
const morphStart = 1.2
const morphPeriod = morphStart + ASCEND_SECONDS + 2.2

/** The display uses battle meshes but has no gameplay state and dispatches no combat events. */
export function bossExhibit(kind: string) {
  const def = BOSSES[kind]
  const profile = bossProfile(kind)!
  const duel: BossDuel = { profile, phase: 1, ascendT: 0, cooldown: 0, casts: 0 }
  const mount = WING_MOUNT[def.model]
  const gait = gaitOf(def.model)
  const group = new T.Group()
  const lib = new ModelLibrary(shapes as unknown as Shapes)
  const solid = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
  const glow = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: T.DoubleSide })
  const gaitPose = new T.Vector4()
  const cut: T.BufferGeometry[] = []
  const mantle = def.chapterModels ? undefined : new BossMantle()
  const lord = def.chapterModels && lordMaterial()
  if (mantle) {
    group.add(mantle.mesh)
    // Match the game's minimum tint brightness and sculpted highlights.
    solid.color.set(def.tint ?? '#ffffff')
    const max = Math.max(solid.color.r, solid.color.g, solid.color.b)
    if (max === 0) solid.color.setScalar(.5)
    else if (max < .5) solid.color.multiplyScalar(.5/max)
    glow.color.copy(solid.color)
    if (def.boss! > 1) Object.assign(solid, { defines: { HT_RIM: '' } })
  }
  const actors = (def.chapterModels ?? [def.model]).map(model => {
    const body = bossBody(def, extentOf(lib, model))
    const actor = new T.Group()
    group.add(actor)
    const extent = Math.max(body.w, body.l, body.h - body.low)
    const zoom = 3.02 / extent
    const joints = lib.joints(model).map(joint => {
      const part = new T.Group()
      const g = lib.get(model, joint)
      const walking = !lord && joint !== 'wing'
      if (g.solid) {
        const geometry = !lord && body.tier > 1 ? chisel(g.solid, FACET/body.scale) : g.solid
        if (geometry !== g.solid) cut.push(geometry)
        part.add(new T.Mesh(geometry, lord ?? (walking ? gaitMaterial(solid, model, gaitPose) : solid)))
      }
      if (g.glow) part.add(new T.Mesh(g.glow, walking ? gaitMaterial(glow, model, gaitPose) : glow))
      actor.add(part)
      part.matrixAutoUpdate = !lord
      if (mount && !lord && joint === 'wing') {
        part.position.set(...mount)
        const left = part.clone()
        left.position.x *= -1
        left.scale.x = -1
        actor.add(left)
        return { joint, part, left }
      }
      return { joint, part }
    })
    return { model, body, actor, zoom, joints }
  })

  function pose(action: BossAction, phase: Phase, elapsed: number, reduced: boolean) {
    const morph = elapsed % morphPeriod
    const transforming = action === 'transform'
    duel.phase = transforming ? (morph < morphStart ? 1 : 2) : phase
    duel.ascendT = transforming && duel.phase === 2 ? Math.max(0, ASCEND_SECONDS + morphStart - morph) : 0
    const form = lord ? lordForm(duel, reduced) : { phase: duel.phase, fold: 0 }
    const chosen = actors[form.phase-1] ?? actors[0]
    for (const a of actors) a.actor.visible = a === chosen
    const { model, body, actor, zoom, joints } = chosen
    const skill = form.phase === 1 ? profile.first : profile.second
    const time = reduced ? elapsed*.25 : elapsed
    const walk = time * (gait.kind === 'gallop' ? 6 : 4.6)
    const stride = action === 'idle' ? 1 : 0
    const a = elapsed % 1.85
    const wind = action === 'attack' ? smooth((a-.12)/.47) * smooth((.78-a)/.19) : 0
    const attack = action === 'attack' ? smooth((a-.59)/.19) * smooth((1.39-a)/.61) : 0
    const t = elapsed % (skill.windup + 1.38) - skill.windup
    const cast = action === 'cast' ? smooth(1+t/skill.windup) * smooth(1-t/.19) : 0
    const release = action === 'cast' ? smooth(t/.14) * smooth((.82-t)/.68) : 0
    const factor = mantle && form.phase === 2 ? 1 - .14*smooth(1-duel.ascendT/ASCEND_SECONDS) : 1
    const size = zoom * factor
    const lift = def.flying ? .5 - body.low * size + .06*Math.sin(time*3) : 0
    actor.scale.setScalar(body.scale * size)
    actor.position.set(0, lift + stride*Math.abs(Math.sin(walk))*.055, .23*attack - .11*wind + .17*release)
    actor.rotation.set(-.1*cast + .11*release + (lord ? 0 : .23*attack - .14*wind), 0, stride*gait.roll*Math.sin(walk))
    const p = { time, walk, stride, wind, attack, cast, release, phase: form.phase }
    gaitPose.set(walk, stride, .48*wind - .75*attack + .3*cast, .28*attack - .19*cast + .25*release)
    for (const { joint, part, left } of joints) {
      if (lord) {
        lordMatrix(part.matrix, model, joint, p, form.fold)
        part.matrixWorldNeedsUpdate = true
      } else if (left) {
        const flap = Math.sin(time * (6.5-body.tier*1.1)) * (model === 'dragon' ? .45 : .6)
        part.rotation.z = flap + .36*cast - .28*attack
        left.rotation.z = -part.rotation.z
      }
    }
    if (mantle) {
      duel.cast = cast ? { skill, duration: skill.windup, remaining: (1-cast)*skill.windup, threshold: 1, broken: 0, zones: [] } : undefined
      actor.updateMatrix()
      mantle.begin()
      mantle.draw(kind, duel, body, actor.matrix, time, reduced)
      mantle.end()
    }
    return { ...p, height: body.h*size + lift, hue: BOSS_HUES[profile.aspect], impact: a-.78, discharge: t,
      morph: morph-morphStart-ASCEND_SECONDS*.47 }
  }


  // Fit the entire move once. A raised spear, a flying wheel or an expanding crown
  // can extend well outside the bind pose. Never pump the camera on every swing.
  function frame(action: BossAction, phase: Phase, yaw: number, tilt: number) {
    const cast = phase === 1 ? profile.first.windup : profile.second.windup
    const times = action === 'cast' ? [0,cast*.53,cast-.12,cast+.06,cast+.18,cast+.37]
      : action === 'attack' ? [0,.38,.59,.68,.78,1] : [0,.36,.82,1.38,2.24,2.72,3.4]
    const rotation = new T.Matrix4().makeRotationX(tilt)
    const part = new T.Matrix4(), view = new T.Matrix4(), v = new T.Vector3()
    let top = 0, bottom = -.26*Math.cos(tilt) - 1.72*Math.sin(tilt), width = 1.72
    group.rotation.y = yaw
    for (const t of times) {
      pose(action,phase,t,false)
      group.updateMatrixWorld(true)
      group.traverseVisible(obj => {
        if (!(obj instanceof T.Mesh)) return
        const points = obj.geometry.getAttribute('position')
        const count = obj instanceof T.InstancedMesh ? obj.count : 1
        for (let i=0; i<count; i++) {
          view.multiplyMatrices(rotation, obj.matrixWorld)
          if (obj instanceof T.InstancedMesh) {
            obj.getMatrixAt(i,part)
            view.multiply(part)
          }
          for (let k=0; k<points.count; k++) {
            v.fromBufferAttribute(points,k).applyMatrix4(view)
            width = Math.max(width,Math.abs(v.x))
            top = Math.max(top,v.y)
            bottom = Math.min(bottom,v.y)
          }
        }
      })
    }
    return { center:(top+bottom)*.5, half:Math.max(1.82,(top-bottom)*.56), width:width*1.12 }
  }

  function dispose() {
    group.removeFromParent()
    mantle?.dispose()
    disposeGaits(solid, glow)
    lord?.dispose()
    solid.dispose()
    glow.dispose()
    for (const geometry of cut) geometry.dispose()
    lib.dispose()
  }
  return { group, pose, frame, dispose }
}

function pedestal() {
  const base = new T.Group()
  const stone = new T.MeshLambertMaterial({ color: 0x26314b, flatShading: true })
  const brass = new T.MeshLambertMaterial({ color: 0xb28250, flatShading: true })
  const trim = new T.MeshBasicMaterial({ transparent: true, opacity: .7 })
  const lower = new T.Mesh(new T.CylinderGeometry(1.63,1.72,.17,32), stone)
  const lip = new T.Mesh(new T.CylinderGeometry(1.68,1.67,.048,32), brass)
  const top = new T.Mesh(new T.CylinderGeometry(1.6,1.68,.08,32), stone)
  lower.position.y = -.21
  lip.position.y = -.104
  top.position.y = -.04
  base.add(lower,lip,top)
  for (const [radius, width] of [[1.46,.013],[1.2,.022]]) {
    const band = new T.Mesh(new T.RingGeometry(radius-width,radius,64),trim)
    band.rotation.x = -Math.PI/2
    band.position.y = .007
    base.add(band)
  }
  const tooth = new T.OctahedronGeometry(.083)
  for (let i = 0; i < 16; i++) {
    const rune = new T.Mesh(tooth, i%4 ? brass : trim)
    const a = i*Math.PI/8
    rune.position.set(Math.cos(a)*1.33,.01,Math.sin(a)*1.33)
    rune.scale.set(i%4 ? .7 : 1.38,.3,.62)
    rune.rotation.y = -a
    base.add(rune)
  }
  return { base, trim, dispose() {
    base.removeFromParent()
    for (const mesh of base.children) if (mesh instanceof T.Mesh && mesh.geometry !== tooth) mesh.geometry.dispose()
    tooth.dispose()
    stone.dispose()
    brass.dispose()
    trim.dispose()
  } }
}

function previewStage(canvas: HTMLCanvasElement, renderer: T.WebGLRenderer) {
  const camera = new T.OrthographicCamera(-2,2,2,-2,.1,40)
  const scene = new T.Scene()
  const key = new T.DirectionalLight(0xfff0db,1.83)
  key.position.set(-5,9,8)
  const edge = new T.DirectionalLight(0xb7dfff,1.57)
  edge.position.set(4,4,-6)
  const stand = pedestal()
  scene.add(stand.base, key, edge, new T.HemisphereLight(0xfffaff,0xb6cfff,1.67))
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let actor: ReturnType<typeof bossExhibit> | undefined, fx: BattleVfx | undefined
  let props: Props, reported: Phase | undefined
  let last = 0, frame = 0, clock = 0, yaw = -.38, zoom = 1, tilt = .37
  let aspect = 1, visible = false
  let framing: ReturnType<ReturnType<typeof bossExhibit>['frame']>

  function render(dt = 0) {
    if (!actor) return
    const { action } = props
    const reduced = motion.matches
    const pose = actor.pose(action, props.phase, clock, reduced)
    if (action === 'transform' && reported !== pose.phase) {
      reported = pose.phase
      props.onPhase?.(pose.phase)
    }
    actor.group.rotation.y = yaw
    stand.trim.color.set(pose.hue)
    stand.trim.opacity = .48 + .52*pose.cast
    const half = Math.max(framing.half,framing.width/aspect)/zoom
    camera.left = -half*aspect
    camera.right = half*aspect
    camera.top = framing.center + half
    camera.bottom = framing.center - half
    const mid = Math.min(1.32, pose.height*.46)
    camera.position.set(0,12*Math.sin(tilt),12*Math.cos(tilt))
    camera.lookAt(0,0,0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    if (!reduced && action !== 'idle' && dt > 0) {
      if (!fx) {
        fx = new BattleVfx()
        scene.add(fx.group)
      }
      // Emit once at the contact frame, even if the viewer is paused and then rotated.
      const mark = action === 'attack' ? pose.impact : action === 'cast' ? pose.discharge : pose.morph
      const melee = action === 'attack'
      if (mark >= 0 && mark < dt) {
        const x = melee ? Math.sin(yaw)*1.28 : 0, z = melee ? Math.cos(yaw)*1.28 : 0
        const y = action === 'transform' ? 1.15 : mid
        fx.glow(x,y,z,melee ? .73 : 1.65,pose.hue,.24)
        fx.play(melee ? 'spark' : 'ray', { position: [x,y,z], count: melee ? 9 : 21,
          direction: [0,1,0], speed: [1.4,4], spread: 2.4, colorStart: ['#ffefcd',pose.hue], colorEnd: pose.hue })
      }
      if (pose.cast && Math.floor(clock*16) !== Math.floor((clock-dt)*16)) {
        const a = clock*5, x = Math.sin(a), z = Math.cos(a)
        fx.play('ray', { position: [x*1.48,mid,z*1.48], count: 2, speed: [2,4], spread: .13,
          direction: [-x,.44,-z], colorStart: pose.hue, colorEnd: '#fff3cb' })
      }
    }
    fx?.update(dt,camera)
    renderer.render(scene,camera)
  }
  function tick(now: number) {
    const dt = Math.min(.08,Math.max(0,(now-last)*.001))
    last = now
    clock += dt
    render(dt)
    frame = requestAnimationFrame(tick)
  }
  function update(next: Props) {
    const changed = !props || props.kind !== next.kind
    const restart = changed || props.action !== next.action || (next.action !== 'transform' && props.phase !== next.phase)
    if (changed) {
      actor?.dispose()
      actor = bossExhibit(next.kind)
      scene.add(actor.group)
      yaw = -.38
    }
    if (changed || props.overhead !== next.overhead) {
      zoom = 1
      tilt = next.overhead ? 1.02 : .37
    }
    if (restart || props.overhead !== next.overhead) framing = actor!.frame(next.action,next.phase,yaw,tilt)
    props = next
    cancelAnimationFrame(frame)
    if (restart) {
      reported = undefined
      fx?.clear()
      clock = 0
    }
    render()
    if (visible && !props.paused) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight
    // A narrow screen shows either the roster or the dossier. Suspend the hidden viewport.
    visible = width > 0 && height > 0
    cancelAnimationFrame(frame)
    if (!visible) return
    aspect = width/height
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
    renderer.setSize(width,height,false)
    if (props) update(props)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()

  const touches = new Map<number, PointerEvent>()
  function start(ev: PointerEvent) {
    canvas.setPointerCapture(ev.pointerId)
    touches.set(ev.pointerId,ev)
  }
  function move(ev: PointerEvent) {
    const previous = touches.get(ev.pointerId)
    if (!previous) return
    const peer = [...touches.values()].find(t => t.pointerId !== ev.pointerId)
    if (peer) {
      const gap = (t: PointerEvent) => Math.max(5,Math.hypot(peer.clientX-t.clientX,peer.clientY-t.clientY))
      zoom = T.MathUtils.clamp(zoom*gap(ev)/gap(previous),.62,2.15)
    } else {
      yaw += (ev.clientX-previous.clientX)*.015
      tilt = T.MathUtils.clamp(tilt + (ev.clientY-previous.clientY)*.009,.08,1.38)
    }
    touches.set(ev.pointerId,ev)
    render()
  }
  function end(ev: PointerEvent) {
    touches.delete(ev.pointerId)
    if (!touches.size) { framing = actor!.frame(props.action,props.phase,yaw,tilt); render() }
  }
  function wheel(ev: WheelEvent) {
    ev.preventDefault()
    zoom = T.MathUtils.clamp(zoom*Math.exp(-ev.deltaY*.001),.62,2.15)
    render()
  }
  function reset() {
    yaw = -.38; tilt = props.overhead ? 1.02 : .37; zoom = 1
    framing = actor!.frame(props.action,props.phase,yaw,tilt)
    render()
  }
  function motionChange() { fx?.clear(); update(props) }
  motion.addEventListener('change',motionChange)
  canvas.addEventListener('pointerdown',start)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('lostpointercapture',end)
  canvas.addEventListener('wheel',wheel,{ passive:false })
  canvas.addEventListener('dblclick',reset)
  return { update, dispose() {
    cancelAnimationFrame(frame)
    observer.disconnect()
    motion.removeEventListener('change',motionChange)
    canvas.removeEventListener('pointerdown',start)
    canvas.removeEventListener('pointermove',move)
    canvas.removeEventListener('lostpointercapture',end)
    canvas.removeEventListener('wheel',wheel)
    canvas.removeEventListener('dblclick',reset)
    actor?.dispose()
    fx?.dispose()
    stand.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  } }
}

export function BossPreview(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<ReturnType<typeof previewStage> | undefined>(undefined)
  const [failed,setFailed] = useState(false)
  useLayoutEffect(() => {
    if (!canvas.current) return
    let renderer: T.WebGLRenderer
    try { renderer = new T.WebGLRenderer({ canvas:canvas.current, alpha:true, antialias:true }) }
    catch { setFailed(true); return }
    stage.current = previewStage(canvas.current, renderer)
    return () => { stage.current?.dispose(); stage.current = undefined }
  }, [])
  useLayoutEffect(() => { stage.current?.update(props) })
  if (failed) return <span>{props.locale === 'zh' ? '设备暂不支持 3D 预览' : '3D preview unavailable'}</span>
  return <canvas ref={canvas} aria-label={BOSSES[props.kind].name[props.locale]}
    style={{ width:'100%', height:'100%', display:'block', touchAction:'none', cursor:'grab' }} />
}
