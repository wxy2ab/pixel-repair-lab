// Draws one sample sheet per model the way the game shows it: its camera, its paint, both army colours and every level.
import * as THREE from 'three'
import { unitById } from '../src/web/minigames/star-claw/content'
import { buildPaint, figurePaint, Kit, life, mood, type Shapes } from '../src/web/minigames/star-claw/kit'

declare const MODELS: { id: string; title: string; triangles: number; crease: number; shapes: Shapes[string] }[]
const TILT = 54 * Math.PI / 180, BLUE = new THREE.Color('#2f86ff'), RED = new THREE.Color('#ff4a36'), LIGHT = [new THREE.Color('#9fdcff'), new THREE.Color('#ffc08a')]
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1); renderer.autoClear = false
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap

function eye(tilt: number, turn: number, half: number, lift: number) {
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, .1, 80)
  camera.position.set(Math.sin(turn) * Math.cos(tilt) * 30, Math.sin(tilt) * 30 + lift, Math.cos(turn) * Math.cos(tilt) * 30); camera.lookAt(0, lift, 0); camera.updateMatrixWorld()
  return camera
}
const light = mood()
function lit(camera: THREE.Camera) { light.up.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); light.sun.value.set(-.45, .62, .64).normalize() }

const page = document.body
page.style.cssText = 'margin:0;background:#0d1220;color:#dfe8ff;font:14px system-ui'
for (const { id, title, triangles, crease, shapes } of MODELS) {
  const joints = Object.keys(shapes), name = id.split('/')[1], kit = new Kit([{ shapes: { [name]: shapes }, crease }])
  const building = !unitById.has(name) && joints.some(j => /^[au]\d/.test(j)), top = Math.max(...joints.map(j => Number(/a(\d)/.exec(j)?.[1] ?? 0)))
  // Troops get one row for each level at which their gear changes.
  const ranks = [1, ...[2, 3, 4].filter(level => joints.some(j => j.startsWith('a' + level)))], row = 196
  const wide = 1500, high = building ? 760 : ranks.length * row
  renderer.setSize(wide, high)
  renderer.setScissorTest(false); renderer.setClearColor('#1b2136', 1); renderer.clear(); renderer.setScissorTest(true)
  const cell = (x: number, y: number, w: number, h: number) => { renderer.setViewport(x, high - y - h, w, h); renderer.setScissor(x, high - y - h, w, h) }
  if (building) {
    const levels = Array.from({ length: Math.max(1, top) }, (_, k) => k + 1), size = Math.floor(wide / levels.length)
    const box = new THREE.Box3()
    for (const level of levels) box.union(kit.build(name, level).boundingBox!)
    const reach = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z, 1), half = Math.max(reach * 1.25, (box.max.y * Math.cos(TILT) + reach * 2 * Math.sin(TILT)) / 2 * 1.12)
    const show = (level: number, team: number, camera: THREE.OrthographicCamera) => {
      const scene = new THREE.Scene(), state = life(team ? RED : BLUE, LIGHT[team]), sun = new THREE.DirectionalLight('#fff0dc', 2)
      state.time.value = 1.3; state.aim.value = -.5
      sun.position.set(-9, 13, 9).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(camera.position.x, camera.position.z)); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 })
      const mesh = new THREE.Mesh(kit.build(name, level), buildPaint(state, light)), floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#39405c' }))
      mesh.castShadow = mesh.receiveShadow = floor.receiveShadow = true
      const plot = new THREE.Mesh(new THREE.RingGeometry(reach * .98, reach, 48).rotateX(-Math.PI / 2).translate(0, .02, 0), new THREE.MeshBasicMaterial({ color: '#7f8cb8' }))
      scene.add(mesh, floor, plot, sun, new THREE.HemisphereLight('#b9ccff', '#3a3354', 1.25))
      lit(camera); renderer.render(scene, camera)
    }
    levels.forEach((level, k) => {
      const side = Math.min(size, 380)
      cell(k * size + (size - side) / 2, 0, side, side); show(level, 0, eye(TILT, 0, half, box.max.y * .42))
      cell(k * size + (size - side) / 2, side, side, side * .74); const low = eye(.42, .62, half, box.max.y * .42); low.top *= .74; low.bottom *= .74; low.updateProjectionMatrix(); show(level, 1, low)
      cell(k * size + size / 2 - 46, high - 92, 92, 92); show(level, k % 2, eye(TILT, 0, half, box.max.y * .42))
    })
  } else {
    const box = ranks.reduce((all, level) => all.union(kit.build(name, level).boundingBox!), new THREE.Box3()), half = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z, (box.max.y * Math.cos(TILT) + (box.max.z - box.min.z) * Math.sin(TILT)) / 2) * 1.12, lift = box.max.y * .5
    ranks.forEach((level, line) => {
      const paint = figurePaint(light), mesh = new THREE.Mesh(kit.build(name, level), paint), scene = new THREE.Scene(), y = line * row; scene.add(mesh)
      const { uniforms } = paint; uniforms.span.value.set(1, 0); uniforms.cell.value.set(0, 0, 1, 1); mesh.frustumCulled = false
      const show = (heading: number, walk: number, fire: number, team: number, camera = eye(TILT, 0, half, lift)) => {
        mesh.rotation.y = heading; uniforms.walk.value = walk; uniforms.kick.value = fire; uniforms.sweep.value = fire ? 0 : 1; uniforms.spun.value = walk * 3
        uniforms.uTeam.value = team ? RED : BLUE; uniforms.uGlow.value = LIGHT[team]
        lit(camera); renderer.render(scene, camera)
      }
      // From low down, front and back; then in the camera of the game: walking right, towards the viewer at an angle, straight at the viewer, and firing.
      const views = [[.5, .25, 0, 0, true], [Math.PI * .85, .75, 0, 1, true], [Math.PI / 2, .25, 0, 0], [Math.PI / 4, .75, 0, 1], [0, .25, 0, 0], [Math.PI / 5, 0, 1, 1]] as const
      views.forEach(([heading, walk, fire, team, low], k) => { cell(k * row, y, row, row); show(heading, walk, fire, team, low ? eye(.3, .4, half, lift) : undefined) })
      // As large as they really are, at a close zoom and in the overview.
      for (let k = 0; k < 10; k++) { cell(1190 + k % 5 * 60, y + 6 + Math.floor(k / 5) * 58, 56, 56); show(k * .8, k * .25, k % 3 === 0 ? 1 : 0, k > 4 ? 1 : 0) }
      for (let k = 0; k < 20; k++) { cell(1190 + k % 10 * 30, y + 130 + Math.floor(k / 10) * 30, 26, 26); show(k > 9 ? -Math.PI / 2 : Math.PI / 2, k * .25, k % 3 === 0 ? 1 : 0, k > 9 ? 1 : 0) }
    })
  }
  const image = document.createElement('canvas'), head = 30
  image.width = wide; image.height = high + head; image.id = 'sheet-' + name
  const ctx = image.getContext('2d')!
  ctx.fillStyle = '#0d1220'; ctx.fillRect(0, 0, wide, head); ctx.drawImage(renderer.domElement, 0, head)
  ctx.fillStyle = '#dfe8ff'; ctx.font = '15px system-ui'; ctx.fillText(`${id}   ${title}   ${triangles} triangles in all, ${ranks.length > 1 || building ? (building ? Array.from({ length: Math.max(1, top) }, (_, k) => k + 1) : ranks).map(level => `level ${level}: ${kit.build(name, level).index!.count / 3}`).join(', ') : ''}`, 10, 20)
  page.append(image); kit.dispose()
}
;(window as unknown as { ready: boolean }).ready = true
