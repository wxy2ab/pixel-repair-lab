import * as T from 'three'
import { BOSSES, FINAL_BOSSES } from '../../src/web/minigames/hero-towers/bosses'
import { ASCEND_SECONDS, bossProfile } from '../../src/web/minigames/hero-towers/bossDuels'
import { BOSS_HUES } from '../../src/web/minigames/hero-towers/bossGlyphs'
import { ModelLibrary, type Shapes } from '../../src/web/minigames/hero-towers/models'
import { extentOf } from '../../src/web/minigames/hero-towers/bosslook'
import { lordForm, lordMatrix } from '../../src/web/minigames/hero-towers/lordRig'
import type { Text } from '../../src/web/minigames/hero-towers/types'

const $ = <E extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<E>(selector)!
const { labels, shapes }: { labels: Record<string, Text>, shapes: Shapes } = JSON.parse($('#models').textContent!)
const locale = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'zh'
const word = (zh: string, en: string) => locale === 'zh' ? zh : en
document.documentElement.lang = locale
document.title = $('#title').textContent = word('烽火之誓 · 首领图鉴','Hero Towers · Boss Gallery')
$('#hint').textContent = word('拖动模型转动视角　·　滚轮缩放　·　左右键切换章节','Drag to orbit  ·  Scroll to zoom  ·  Arrow keys to change chapters')
$('#prev').ariaLabel = word('上一章','Previous chapter')
$('#next').ariaLabel = word('下一章','Next chapter')
const pick = $<HTMLSelectElement>('#pick')
pick.ariaLabel = word('选择首领','Choose boss')
const roster = FINAL_BOSSES.map(id => BOSSES[id]).filter(b => b.chapterModels)
roster.forEach((boss,i) => pick.add(new Option(String(i+1).padStart(2,'0')+'　'+boss.name[locale],String(i))))
const library = new ModelLibrary(shapes)
const canvas = $('canvas') as HTMLCanvasElement
const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, preserveDrawingBuffer:true})
const scene = new T.Scene()
const camera = new T.OrthographicCamera(-5,5,3,-3,.1,80)
const key = new T.DirectionalLight(0xffefdb,2.14)
key.position.set(-5,9,8)
const rim = new T.DirectionalLight(0x9eecff,2.17)
rim.position.set(4,4,-6)
scene.add(key,rim,new T.HemisphereLight(0xfffaff,0xb6cfff,1.78))
const solid = new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
const glow = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const rimMat = new T.MeshBasicMaterial({transparent:true,opacity:.62})
const base = new T.CylinderGeometry(1.65,1.75,.145,48)
const stone = new T.MeshLambertMaterial({color:0x19233b})
const outer = new T.RingGeometry(1.48,1.492,56), inner = new T.RingGeometry(1.37,1.392,42,1)
function createModel(id: string) {
  const group = new T.Group(), body = new T.Group()
  const extent = extentOf(library,id)
  const scale = Math.min(3.54/extent.w,3.03/extent.h,3.94/extent.l)
  body.scale.setScalar(scale)
  const parts = library.joints(id).map(joint => {
    const piece = new T.Group()
    const g = library.get(id,joint)
    if (g.solid) piece.add(new T.Mesh(g.solid,solid))
    if (g.glow) piece.add(new T.Mesh(g.glow,glow))
    piece.matrixAutoUpdate = false
    body.add(piece)
    return {piece,joint}
  })
  const plinth = new T.Mesh(base,stone)
  plinth.position.y = -.074
  group.add(body,plinth)
  for (const geometry of [outer,inner]) {
    const hoop = new T.Mesh(geometry,rimMat)
    hoop.rotation.x = -Math.PI/2
    group.add(hoop)
  }
  scene.add(group)
  return { id, group, body, parts }
}

const actions = {idle:word('行进','March'), attack:word('普攻','Attack'), cast:word('施法','Cast'), transform:word('变身','Transform')}
type Action = keyof typeof actions
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-act]')
const names = document.querySelectorAll('article')
const rigs: ReturnType<typeof createModel>[] = []
let current = 0, time = 0, frozen = matchMedia('(prefers-reduced-motion: reduce)').matches, action: Action = 'idle'
let altitude = .36, yaw = -.35, zoom = 1
function select(index: number) {
  current = (index+roster.length)%roster.length
  pick.value = String(current)
  const def = roster[current]
  const profile = bossProfile(def.id)!
  const color = BOSS_HUES[profile.aspect]
  $('main').style.setProperty('--hue',color)
  rimMat.color.set(color)
  for (const {group} of rigs) scene.remove(group)
  rigs.length = 0
  for (const id of def.chapterModels!) rigs.push(createModel(id))
  time = 0
  refresh()
}
function refresh() {
  for (const b of buttons) b.setAttribute('aria-pressed', String(action === b.dataset.act))
  $('#pause').textContent = frozen ? word('播放','Play') : word('暂停','Pause')
  $('#angle').textContent = altitude > .7 ? word('正视','Front') : word('俯视','Battle view')
}

const smooth = (x: number) => T.MathUtils.smoothstep(x,0,1)
function render() {
  const width = canvas.clientWidth, height = canvas.clientHeight, aspect = width/height
  const solo = action === 'transform'
  const span = Math.max(solo ? 5.7 : 9.4, aspect*4.45)/zoom
  camera.left = -span/2
  camera.right = span/2
  camera.top = span/(2*aspect)
  camera.bottom = -camera.top
  camera.position.set(0,1.21+12*Math.sin(altitude),12*Math.cos(altitude))
  camera.lookAt(0,1.21,0)
  camera.updateProjectionMatrix()
  const t = time%4.85, a = time%1.9
  const morph = lordForm({phase:t<1.45?1:2,ascendT:t<1.45?0:Math.max(0,ASCEND_SECONDS+1.45-t)})
  const profile = bossProfile(roster[current].id)!
  for (const [i,{id,parts,group,body}] of rigs.entries()) {
    group.visible = !solo || i===morph.phase-1
    names[i].hidden = !group.visible
    if (!group.visible) continue
    const phase = i===0 ? 1 : 2
    const skill = i===0 ? profile.first : profile.second
    if (names[i].dataset.id !== id) {
      names[i].innerHTML = '<h2><i>'+ (i===0?'Ⅰ':'Ⅱ') +'</i>　'+labels[id][locale]+'</h2><p>'+skill.name[locale]+'</p>'
      names[i].dataset.id = id
    }
    const pose = {
      time, phase, stride:action==='idle'?1:0, walk:time*4,
      wind:action==='attack'?smooth((a-.2)/.41)*smooth((.79-a)/.18):0,
      attack:action==='attack'?smooth((a-.61)/.18)*smooth((1.39-a)/.6):0,
      cast:action==='cast'?smooth((t-.25)/2.6)*smooth((3.23-t)/.23):0,
      release:action==='cast'?smooth((t-3)/.16)*smooth((3.96-t)/.8):0,
    } as const
    group.position.x = solo ? 0 : (i-.5)*span*.5
    body.rotation.y = yaw
    body.position.y = (roster[current].flying?.44:0) + .044*Math.abs(Math.sin(pose.walk))*pose.stride
    for (const {joint,piece} of parts) {
      lordMatrix(piece.matrix,id,joint,pose,solo?morph.fold:0)
      piece.matrixWorldNeedsUpdate = true
    }
  }
  renderer.render(scene,camera)
}
function resize() {
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
  render()
}
for (const b of buttons) {
  const act = b.dataset.act as Action
  b.textContent = actions[act]
  b.onclick = () => { action = act; time = 0; frozen = false; refresh(); render() }
}
pick.onchange = () => {select(+pick.value); render()}
$('#prev').onclick = () => {select(current-1); render()}
$('#next').onclick = () => {select(current+1); render()}
$('#pause').onclick = () => {frozen = !frozen; refresh()}
$('#angle').onclick = () => {altitude = altitude>.7?.36:1.02; zoom = 1; yaw = -.35; refresh(); render()}
window.addEventListener('keydown', ev => {
  if (ev.target === pick) return
  if (ev.key === 'ArrowLeft') $('#prev').click()
  if (ev.key === 'ArrowRight') $('#next').click()
})
canvas.onpointerdown = ev => canvas.setPointerCapture(ev.pointerId)
canvas.onpointermove = ev => {
  if (canvas.hasPointerCapture(ev.pointerId)) {
    yaw += ev.movementX*.013
    altitude = T.MathUtils.clamp(altitude+ev.movementY*.009,.08,1.38)
    refresh()
    render()
  }
}
canvas.onwheel = ev => {
  ev.preventDefault()
  zoom = T.MathUtils.clamp(zoom*Math.exp(-ev.deltaY*.001),.67,1.85)
  render()
}
select(Math.max(0,Math.min(roster.length-1,parseInt(location.hash.slice(1),10)-1 || 0)))
resize()
new ResizeObserver(resize).observe(canvas)
let last = performance.now()
renderer.setAnimationLoop(now => {
  if (!frozen) {
    time += Math.min(.09,(now-last)/1000)
    render()
  }
  last = now
})
