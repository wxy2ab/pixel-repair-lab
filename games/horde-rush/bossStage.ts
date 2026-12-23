import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Batch } from '../../src/web/minigames/horde-rush/batch'
import { POSE } from '../../src/web/minigames/horde-rush/crowdview'
import { ModelLibrary, type Shapes } from '../../src/web/minigames/horde-rush/models'
import shapes from '../../src/web/minigames/horde-rush/sculpts.generated.json'
import { crowdMaterial, GAITS } from '../../src/web/minigames/horde-rush/style'
import { UNITS } from '../../src/web/minigames/horde-rush/units'
import { TONES, Vfx } from '../../src/web/minigames/horde-rush/vfx'
import { volleySize } from '../../src/web/minigames/horde-rush/wrath'
import type { BossEntry } from './bossRecords'

// One isolated model. The stand uses the battle's joint shader, rig and weapon timings.
// No Battle or Tracker is instantiated. Watching a move cannot alter a run or its awards.
export function createStage(canvas: HTMLCanvasElement, entry: BossEntry, finished: () => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new THREE.Scene(), lib = new ModelLibrary(shapes as unknown as Shapes)
  const kind = entry.kind, def = UNITS[kind], gait = GAITS[kind], pose = POSE[kind]!
  const h = def.height, flying = !!def.air, span = flying ? 7.5 : h * 1.6
  const mat = crowdMaterial(gait, h, { value: new THREE.Color(0x94c7ff).multiplyScalar(.7) })
  const model = new Batch(lib.body(kind), mat, [['iPos',4], ['iAct',4], ['iLook',4]], 1)
  const key = new THREE.DirectionalLight(0xffebca, 2.8)
  key.position.set(-3, 5, 4)
  const back = new THREE.DirectionalLight(0xff904e, 2.2)
  back.position.set(0, 3, -4)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100)
  const controls = new OrbitControls(camera, canvas)
  const y = flying ? 1.45 : 0, center = y + h * .52
  camera.position.set(10, center + 8, 20)
  controls.target.set(0, center, 0)
  controls.minZoom = .65
  controls.maxZoom = 2.1
  controls.minPolarAngle = .35
  controls.maxPolarAngle = Math.PI * .49
  controls.enablePan = false
  controls.update()
  controls.saveState()
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(span * .37, span * .4, span * .055, 12), new THREE.MeshStandardMaterial({color:0x31455d, roughness: .7}))
  platform.position.y = -span * .033
  const trim = new THREE.Mesh(new THREE.RingGeometry(span * .328, span * .336, 12), new THREE.MeshBasicMaterial({color:0xf8c777}))
  trim.rotation.x = -Math.PI / 2
  const shade = new THREE.Mesh(new THREE.CircleGeometry(span * .22, 32),new THREE.MeshBasicMaterial({color:0x040b17,transparent:true,opacity:flying ? .28 : .5}))
  shade.rotation.x = -Math.PI / 2
  shade.scale.y = .66
  shade.position.y = .002
  const vfx = new Vfx()
  vfx.thrift = .55
  const marks = new THREE.RingGeometry(.92, 1, 44)
  const rock = new THREE.IcosahedronGeometry(.33, 1)
  const alarm = new THREE.MeshBasicMaterial({color:0xff634a, side:THREE.DoubleSide,transparent:true,opacity:.85})
  const coal = new THREE.MeshStandardMaterial({color:0xbd7657,emissive:0xf64824,flatShading:true})
  const signals = Array.from({length:11}, () => {
    const ring = new THREE.Mesh(marks, alarm), ball = new THREE.Mesh(rock, coal)
    ring.rotation.x = -Math.PI / 2
    ring.visible = ball.visible = false
    scene.add(ring, ball)
    return {ring, ball}
  })
  scene.add(key, back, new THREE.HemisphereLight(0xeaf4ff,0x917283,2.1), model.mesh, platform, trim, shade, vfx.group)
  let now = 0, frame = 0, last = 0, dirty = true, aspect = 1, running = true
  let demo: { move: BossEntry['skills'][number]; time: number; many: number } | undefined
  function resetDemo() {
    demo = undefined
    vfx.clear()
    for (const { ring, ball } of signals) ring.visible = ball.visible = false
    dirty = true
  }
  function resize() {
    const width = Math.max(1,canvas.clientWidth), height = Math.max(1,canvas.clientHeight)
    aspect = width / height
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
    renderer.setSize(width, height, false)
    dirty = true
  }
  const invalidate = () => { dirty = true }
  controls.addEventListener('change', invalidate)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function draw(stamp: number) {
    frame = requestAnimationFrame(draw)
    const calm = !!canvas.closest('.still')
    const dt = Math.min(.06, (stamp - last) / 1000)
    last = stamp
    if (!dirty && (!running || calm && !demo)) return
    dirty = false
    const step = running && (!calm || demo) ? dt : 0
    now += step
    let hit = 0, twist = 0, hop = 0
    const show = demo
    const width = span * (show ? 1.47 : 1) / Math.min(aspect,1)
    camera.top = width / 2
    camera.bottom = -camera.top
    camera.right = camera.top * aspect
    camera.left = -camera.right
    camera.updateProjectionMatrix()
    vfx.calm = calm
    vfx.age(step, camera)
    if (show) {
      const {move: s, many} = show
      const t = show.time += step
      const f = Math.min(t / s.wind, 1), up = f * (2 - f), down = Math.max(0, 1 - (t - s.wind) * 2.6)
      const fall = Math.max(0, Math.min(1, (down - .8) / .2))
      hit = f < 1 ? -pose.up * up : -(pose.up * fall + .45 * Math.min(1,down / .8) * (1 - fall))
      twist = (pose.twist ?? 0) * (f < 1 ? -up : (1 - fall) * down - fall)
      hop = (pose.hop ?? 0) * (f < 1 && f > .55 ? Math.sin((f - .55) / .45 * Math.PI * .62) : f >= 1 ? fall * .9 : 0)
      // Compress ranged target distance so all impact sites stay on the inspection table.
      const fly = s.fly ?? 0, bomb = s.k === 'bomb', meteor = s.k === 'meteor'
      for (let j = 0; j < many; j++) {
        const {ring, ball} = signals[j]
        const strike = t - s.wind - j * (bomb ? .16 : .15) - fly
        const offset = many === 1 || bomb ? 0 : Math.cos(j * 2.4) * span * .33
        const x = offset, z = bomb ? .8 + j * 1.1 : fly ? span * (.39 + .16 * Math.sin(j * 2.4)) : Math.min(span * .4, s.ahead ?? 0)
        const floor = s.air ? center : .03, radius = Math.min(s.r, span * (fly ? .115 : .38))
        ring.visible = strike < .22
        ring.position.set(x,floor,z)
        ring.scale.setScalar(radius * (strike > 0 ? 1 + strike : 1))
        ball.visible = fly > 0 && strike < 0 && strike >= -fly
        if (ball.visible) {
          const u = 1 + strike / fly
          ball.position.set(meteor ? x - 2 * (1-u) : x * u, (meteor ? span : h * .83 + y) * (1-u) + 4 * u * (1-u) * Math.min(s.arc ?? 0, span * .5), z * u)
          ball.rotation.set(t*5,t*2,0)
        }
        if (strike >= 0 && strike < step) {
          if (s.fire || s.air) vfx.blast(x,floor,z,radius * .7,TONES.wrath,.55)
          else vfx.roll(10,x,z,radius,.8,radius * .25,TONES.core)
        }
        if (strike > 0 && strike < Math.min(s.fire ?? 0, .8)) vfx.burn(x,floor,z,radius * .7,step,.38)
      }
      if (t > s.wind + fly + many * .16 + 1.15) { resetDemo(); finished() }
    }
    const phase = now * Math.PI * 2 * (flying ? 9 / (3 + h * 3) : def.speed / gait.stride)
    model.begin()
    model.next()
    const [P,A,L] = model.data
    P.set([0, y + hop, 0, twist])
    A.set([phase, flying ? 1 : show ? .1 : .65, hit, 0])
    L.set([1,1,1,1])
    model.end()
    vfx.frame(step, camera)
    renderer.render(scene, camera)
  }
  frame = requestAnimationFrame(draw)
  return {
    play(move: BossEntry['skills'][number], wounded: boolean) {
      resetDemo()
      running = true
      coal.emissive.setHex(move.fire ? 0xfb551d : 0x452f23)
      demo = { move, time: 0, many: move.fly ? volleySize(move,wounded) : 1 }
    },
    pause(on: boolean) { running = !on; dirty = true },
    zoom(by: number) {
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * by, controls.minZoom, controls.maxZoom)
      dirty = true
    },
    reset() { controls.reset(); dirty = true },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      controls.removeEventListener('change', invalidate)
      controls.dispose()
      vfx.dispose()
      for (const mesh of [trim, shade, platform]) { mesh.material.dispose(); mesh.geometry.dispose() }
      for (const o of [marks, rock, alarm, coal, model, lib, mat]) o.dispose()
      renderer.dispose()
    },
  }
}
