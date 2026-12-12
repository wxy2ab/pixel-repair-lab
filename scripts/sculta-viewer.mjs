import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

const get = id => document.getElementById(id)
const models = JSON.parse(get('models').textContent)
const picker = get('picker')
const canvas = document.querySelector('canvas')
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
const scene = new THREE.Scene()
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 30)
const controls = new OrbitControls(camera, canvas)
controls.enablePan = false
controls.minZoom = .4
controls.maxZoom = 8
const light = new THREE.DirectionalLight(0xffecc6, 2.65)
light.position.set(3, 5, 4)
const rim = new THREE.DirectionalLight(0xaffcff, 2.15)
rim.position.set(-2, 3, -4)
scene.add(light, rim, new THREE.HemisphereLight(0xeefaff, 0xdcd1e7, 1.9))
const loader = new GLTFLoader()
let current, revision = 0, en = false

function labels() {
  const item = models[picker.selectedIndex]
  const title = item.titles[Number(en)] || item.id.split('/')[1]
  document.documentElement.lang = en ? 'en' : 'zh'
  document.title = title + ' · Sculta'
  get('name').textContent = title
  get('metrics').textContent = en ? item.triangles + ' triangles · ' + item.joints.length + ' groups'
    : item.triangles + ' 面 · ' + item.joints.length + ' 组'
  for (const [id, zh, english] of [
    ['brand', '像素维修站', 'Pixel Repair Lab'], ['lang', 'EN', '中文'], ['wire', '线框', 'Wireframe'],
    ['front', '正面', 'Front'], ['top', '俯视', 'Top'], ['reset', '复位', 'Reset'],
    ['quad', '四视图', 'Four views'], ['save', '下载 GLB', 'Download GLB'],
    ['hint', '拖动旋转 · 滚轮或双指缩放', 'Drag to orbit · Scroll or pinch to zoom'],
  ]) get(id).textContent = en ? english : zh
  picker.setAttribute('aria-label', en ? 'Select model' : '选择模型')
  canvas.setAttribute('aria-label', get('hint').textContent)
}
get('lang').onclick = () => { en = !en; labels() }

function draw() { renderer.render(scene, camera) }
controls.addEventListener('change', draw)
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (!w || !h) return
  renderer.setSize(w, h, false)
  camera.right = Math.max(1, w / h) * 1.35
  camera.top = Math.max(1, h / w) * 1.35
  camera.left = -camera.right
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  view(camera.position.x, camera.position.y, camera.position.z || .001)
}
resize()
new ResizeObserver(resize).observe(canvas)

function view(x, y, z) {
  camera.position.set(x, y, z)
  camera.zoom = 1
  camera.updateProjectionMatrix()
  controls.update()
  // Fit the actual projection. A wide, flat wing can occupy a small fraction
  // of a bounding sphere when seen edge-on.
  if (current) {
    const screen = new THREE.Box3(), point = new THREE.Vector3()
    current.updateMatrixWorld()
    camera.updateMatrixWorld()
    current.traverse(node => {
      if (!node.isMesh) return
      const positions = node.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        screen.expandByPoint(point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld).project(camera))
      }
    })
    const extent = screen.max.max(screen.min.negate())
    camera.zoom = Math.min(.77 / extent.x, .69 / extent.y, 2.25)
    camera.updateProjectionMatrix()
  }
  draw()
}

const wire = get('wire')
wire.onclick = () => {
  const flag = wire.getAttribute('aria-pressed') !== 'true'
  wire.setAttribute('aria-pressed', String(flag))
  current?.traverse(child => { if (child.isMesh) child.material.wireframe = flag })
  draw()
}
get('front').onclick = () => view(0, 0, 5)
get('top').onclick = () => view(0, 5, .001)
get('reset').onclick = () => view(2.85, 3.3, 5)

async function load() {
  const ticket = ++revision
  const item = models[picker.selectedIndex]
  const raw = Uint8Array.from(atob(item.glb), c => c.charCodeAt(0))
  const { scene: next } = await loader.parseAsync(raw.buffer, '')
  if (ticket !== revision) return
  if (current) {
    scene.remove(current)
    current.traverse(node => {
      if (node.isMesh) { node.geometry.dispose(); node.material.dispose() }
    })
  }
  const bounds = new THREE.Box3().setFromObject(next)
  const { center, radius } = bounds.getBoundingSphere(new THREE.Sphere())
  next.position.copy(center).multiplyScalar(-1 / radius)
  next.scale.setScalar(1 / radius)
  next.traverse(node => {
    if (node.isMesh) node.material.wireframe = wire.getAttribute('aria-pressed') === 'true'
  })
  scene.add(next)
  current = next
  labels()
  get('joints').textContent = item.joints.join('  /  ')
  get('quad').href = item.id + '-quad.png'
  get('save').href = item.id + '.glb'
  get('save').download = item.id.split('/')[1] + '.glb'
  get('reset').click()
}
for (const { id } of models) picker.add(new Option(id, id))
function select() {
  const id = location.hash.slice(1)
  picker.value = models.find(m => m.id === id)?.id ?? models.find(m => m.id === 'station/sprout')?.id ?? models[0].id
  load()
}
picker.onchange = () => { location.hash = picker.value }
window.addEventListener('hashchange', select)
select()
