import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { bastionParts, coreParts, crown, dressed, LIFE, ORB, orbHeight, RIDERS } from '../../src/web/minigames/dragon-claw/buildings'
import { buildById, unitById } from '../../src/web/minigames/dragon-claw/content'
import { Glyph } from '../../src/web/minigames/dragon-claw/glyphs'
import { Kit, paintMaterial, type Part, type Shapes } from '../../src/web/minigames/dragon-claw/kit'
import sculpts from '../../src/web/minigames/dragon-claw/sculpts.generated.json'
import { LOOK_AT, lookOf, marchParts, pose } from '../../src/web/minigames/dragon-claw/sprites'
import type { School } from '../../src/web/minigames/dragon-claw/types'
import { Spectacle } from '../../src/web/minigames/dragon-claw/vfx'
import { dragonFin, regaliaParts, type Award } from '../../src/web/minigames/dragon-claw/wardrobe'

type Item = { id:string; rank?:number; award?:Award; school?:School }
export function exhibitParts({ id, rank = 1, award, school }: Item, frame: number): Part[] {
  const unit = unitById.get(id)
  if (unit) {
    const pose = lookOf(id, LOOK_AT[rank - 1])
    return marchParts(id, pose, frame, award)
  }
  if (id === 'banner') return regaliaParts({ banner: award }, 0, false)
  if (id === 'sigil') return [{ m: 'regalia', j: [award?.cut ? 'corona' : 'sigil'], hue: award?.hue }]
  if (id.startsWith('core')) {
    const side = +id.endsWith('1')
    return [...coreParts(side, rank), { ...ORB(side, rank)[0], at: [0, orbHeight(rank), 0] }, ...regaliaParts(award ? { [award.slot]:award } : {}, side, true)]
  }
  if (id.startsWith('bastion')) return bastionParts(+id.endsWith('1'), 2)
  const def = buildById.get(id)!, rider = RIDERS[id]
  if (rider) {
    const { m, dye, wing: [x,y,z] } = rider, flap = [33, 6, -37, 8][frame]
    return [{ m, dye, j: ['body'] }, ...dragonFin(award, m, rank, school, !!def.side), { m, dye, j: ['wing'], at: [x,y,z], tilt: [0,flap] },
      { m, dye, j: ['wing'], at: [-x,y,z], s: [-1,1,1], tilt: [0,-flap] }]
  }
  if (id === 'loongs' || id === 'emperors') {
    const dye = def.side ? 'crimson' : 'none'
    const body = Array.from({ length: 17 }, (_, i): Part => {
      const a = -.68 + i * .34
      return { m: 'loong', dye, j: [i === 0 ? 'head' : i === 16 ? 'tail' : i === 3 || i === 10 ? 'leg' : 'seg'],
        s: i === 0 ? 1.22 : i > 10 ? 1 - .061 * (i - 10) : 1,
        r: a * 180 / Math.PI - 90, at: [Math.sin(a) * 2.75, 1.1 * Math.sin(a * 1.4 + frame * .15), Math.cos(a) * 2.75] }
    })
    const head = body[0], [x,y,z] = head.at!, theta = head.r! * Math.PI / 180
    for (const p of dragonFin(award,'loong',rank,school,!!def.side)) {
      const [dx,dy,dz] = p.at!
      body.push({ ...p, r:head.r, at:[x+dx*Math.cos(theta)+dz*Math.sin(theta), y+dy, z+dz*Math.cos(theta)-dx*Math.sin(theta)] })
    }
    return body
  }
  return [...dressed(id, def.side, rank, school), ...(school ? crown(school) : []), ...(LIFE[id]?.(rank) ?? [])]
}

function showcase(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,90)
  camera.position.set(0,4,10); camera.lookAt(0,0,0)
  const light = new THREE.DirectionalLight('#fff3de', 2.9)
  light.position.set(-4,7,5)
  const rim = new THREE.DirectionalLight('#90baff', 2.2)
  rim.position.set(2,3,-4)
  const stage = new THREE.Group(), body = new THREE.Group()
  const kit = new Kit(sculpts as unknown as Shapes), time = { value:0 }, material = paintMaterial({ time })
  const frames: THREE.Mesh[] = []
  scene.add(stage, light, rim, new THREE.HemisphereLight('#d9f1ff','#876d55',1.65))
  stage.add(body)
  let vfx: Spectacle | undefined, award: Award | undefined, flying = false, yaw = -.48, tilt = 0, zoom = 1, running = false
  let raf = 0, last = 0, lastEffect = -2, dirty = true
  const pointers = new Map<number, [number, number]>()
  const setZoom = (x: number) => { zoom = THREE.MathUtils.clamp(x, .62, 2.1); dirty = true }
  const resize = () => {
    const w = Math.max(canvas.clientWidth,1), h = Math.max(canvas.clientHeight,1)
    renderer.setSize(w,h,false)
    const dx = 1.24 * Math.max(1,w/h), dy = 1.24 * Math.max(1,h/w)
    Object.assign(camera, { left:-dx,right:dx,top:dy,bottom:-dy })
    camera.updateProjectionMatrix()
    dirty = true
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas); resize()
  const pointer = (e: PointerEvent) => {
    if (e.type === 'pointerdown') canvas.setPointerCapture(e.pointerId)
    if (!canvas.hasPointerCapture(e.pointerId)) return
    const pos = pointers.get(e.pointerId)
    if (pos) {
      const other = [...pointers.entries()].find(([i]) => i !== e.pointerId)?.[1]
      if (other) setZoom(zoom * Math.hypot(e.clientX-other[0],e.clientY-other[1]) / Math.max(1,Math.hypot(pos[0]-other[0],pos[1]-other[1])))
      else { yaw += (e.clientX-pos[0])*.014; tilt = THREE.MathUtils.clamp(tilt + (e.clientY-pos[1]) * .009,-.9,.9); dirty = true }
    }
    pointers.set(e.pointerId, [e.clientX,e.clientY])
  }
  const end = (e: PointerEvent) => pointers.delete(e.pointerId)
  const wheel = (e: WheelEvent) => { e.preventDefault(); setZoom(zoom * Math.exp(-.0012 * e.deltaY)) }
  canvas.addEventListener('pointerdown',pointer); canvas.addEventListener('pointermove',pointer)
  canvas.addEventListener('lostpointercapture',end); canvas.addEventListener('wheel',wheel,{ passive:false })
  const draw = (now: number) => {
    raf = requestAnimationFrame(draw)
    if (!dirty && (!running || now - last < 33)) return
    const dt = running ? Math.min(.06,(now-last)/1000) : 0
    dirty = false; last = now
    const t = time.value += dt
    const action = flying ? Math.floor(t*6)%4 : [0,1,2,1,0,1,2,1,3,3,1,1][Math.floor(t*8)%12]
    frames.forEach((frame,i)=>{frame.visible = i === (running && frames.length > 1 ? action : Math.min(1,frames.length-1))})
    stage.rotation.set(tilt, yaw + (running ? .21*Math.sin(t*1.7) : 0), running && flying ? .09 * Math.sin(t*2) : 0, 'YXZ')
    stage.position.y = running && flying ? .075*Math.sin(t*3) : 0
    stage.scale.setScalar(zoom)
    if (running && vfx && award) {
      if (t - lastEffect > 1.5) {
        lastEffect = t
        if (award.slot === 'kill') vfx.pillar(0,0,.7,award.element,9,.5)
        else vfx.gather(0,0,1.6,award.element,15)
        vfx.embers(0,.3,0,award.element,award.cut ? 20 : 10,.8)
      }
      vfx.update(dt)
    }
    renderer.render(scene,camera)
  }
  raf = requestAnimationFrame(draw)
  const clear = () => {
    frames.forEach(mesh=>mesh.geometry.dispose()); body.clear(); frames.length = 0
    vfx?.dispose(); vfx = undefined
  }
  return {
    show(item: Item) {
      clear()
      award = item.award; zoom = 1; yaw = -.48; tilt = 0; time.value = 0; lastEffect = -2
      const unit = unitById.get(item.id)
      flying = !!RIDERS[item.id] || item.id === 'loongs' || item.id === 'emperors' || unit?.armor === 'air'
      const bounds = new THREE.Box3()
      for (let i = 0; i < (unit || flying ? 4 : 1); i++) {
        const geo = kit.build(exhibitParts(item,i))
        if (unit) pose(geo, lookOf(unit.id, LOOK_AT[(item.rank ?? 1)-1]), i)
        geo.computeBoundingBox(); bounds.union(geo.boundingBox!)
        const mesh = new THREE.Mesh(geo,material)
        frames.push(mesh); body.add(mesh)
      }
      const center = bounds.getCenter(new THREE.Vector3())
      let r = .001
      const pt = new THREE.Vector3()
      for (const mesh of frames) {
        const attr = mesh.geometry.attributes.position
        for (let i = 0; i < attr.count; i++) r = Math.max(r,pt.fromBufferAttribute(attr,i).distanceTo(center))
      }
      body.scale.setScalar(1/r); body.position.copy(center).multiplyScalar(-1/r)
      if (award && (award.slot === 'strike' || award.slot === 'kill')) vfx = new Spectacle(scene,camera)
      dirty = true
    },
    play(on:boolean) { running = on; dirty = true },
    zoom(by:number) { setZoom(zoom * by) },
    turn(by:number) { yaw += by; dirty = true },
    dispose() {
      observer.disconnect(); cancelAnimationFrame(raf)
      canvas.removeEventListener('wheel',wheel); canvas.removeEventListener('pointerdown',pointer)
      canvas.removeEventListener('pointermove',pointer); canvas.removeEventListener('lostpointercapture',end)
      clear(); kit.dispose(); material.dispose(); renderer.dispose(); renderer.forceContextLoss()
    },
  }
}

export function Exhibit({ item, zh, calm }: { item:Item; zh:boolean; calm:boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), gallery = useRef<ReturnType<typeof showcase> | null>(null)
  const [running, setRunning] = useState(!calm), [broken, setBroken] = useState(false)
  useEffect(() => {
    try { gallery.current = showcase(canvas.current!) }
    catch { setBroken(true) }
    return () => { gallery.current?.dispose(); gallery.current = null }
  }, [])
  useEffect(() => { gallery.current?.show(item) }, [item.id, item.rank, item.award, item.school])
  useEffect(() => { gallery.current?.play(running) }, [running])
  if (broken) return <p>{zh ? '需要 WebGL 才能预览模型' : 'WebGL is required to preview models'}</p>
  const label = zh ? '拖动旋转，滚轮或双指缩放' : 'Drag to rotate, scroll or pinch to zoom'
  return <div className="dcx-exhibit">
    <canvas ref={canvas} aria-label={label} title={label} />
    <div>
      <button aria-label={zh ? '左转' : 'Rotate left'} onClick={()=>gallery.current?.turn(-.5)}>↶</button>
      <button aria-label={zh ? '缩小' : 'Zoom out'} onClick={()=>gallery.current?.zoom(.84)}>−</button>
      <button aria-pressed={running} onClick={()=>setRunning(!running)}><Glyph name={running ? 'pause' : 'play'} size={16} />
        {running ? zh ? '暂停演示' : 'Pause' : zh ? '动作演示' : 'Animate'}</button>
      <button aria-label={zh ? '放大' : 'Zoom in'} onClick={()=>gallery.current?.zoom(1.19)}>+</button>
      <button aria-label={zh ? '右转' : 'Rotate right'} onClick={()=>gallery.current?.turn(.5)}>↷</button>
    </div>
  </div>
}
