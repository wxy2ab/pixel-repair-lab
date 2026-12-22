import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { SURVIVAL_HOLD_RADIUS, type SurvivalConfig, type SurvivalEnemy, type SurvivalState } from '../shared/survival'
import { createStationModels } from './station3d/models'
import { sculptGeometry } from './sculptGeometry'
import { survivalView } from './survivalSceneArt'
import { createSurvivalTerrain } from './survivalTerrain'
import { createSurvivalVfx } from './survivalVfx'
import { enemyBearing } from './survivalBattleArt'
import { supplyColors } from './survivalFieldArt'
import type { SurvivalSupply } from '../shared/survivalSupplies'

const tilt = .65
const cameraRise = 1200 * tilt
const cameraOffset = 1200 * Math.sqrt(1 - tilt * tilt)
const steel = '#344851'
const deckLights = { harbor: '#88dbca', foundry: '#ffa665', observatory: '#9dbdff' }

// Batch repeated robot parts and pickups, keeping the number of draws independent of wave size.
function instances(scene: THREE.Scene, moving = true) {
  const shape = {
    box: new THREE.BoxGeometry(1, 1, 1),
    drum: new THREE.CylinderGeometry(.5, .5, 1, 12),
    crown: new THREE.CylinderGeometry(.41, .51, 1, 8),
    gem: new THREE.OctahedronGeometry(.5),
    halo: new THREE.RingGeometry(.46, .5, 48).rotateX(-Math.PI/2),
    shadow: new THREE.CircleGeometry(.5, 16).rotateX(-Math.PI/2),
  }
  const shell = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
  const painted = new THREE.MeshLambertMaterial({ vertexColors: true })
  const light = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  const shade = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .44, depthWrite: false })
  const batch = {
    box: new THREE.InstancedMesh(shape.box, shell, 1800),
    lamp: new THREE.InstancedMesh(shape.box, light, 560),
    drum: new THREE.InstancedMesh(shape.drum, shell, 840),
    crown: new THREE.InstancedMesh(shape.crown, shell, 120),
    gem: new THREE.InstancedMesh(shape.gem, light, 130),
    halo: new THREE.InstancedMesh(shape.halo, light, 120),
    shadow: new THREE.InstancedMesh(shape.shadow, shade, 220),
    hoverbot: moving ? new THREE.InstancedMesh(sculptGeometry('hoverbot'), painted, 80) : null,
    rotor: moving ? new THREE.InstancedMesh(sculptGeometry('hoverbot','rotor').translate(-1.14,0,0), painted, 160) : null,
    core: moving ? new THREE.InstancedMesh(sculptGeometry('core'), painted, 1) : null,
  }
  const meshes = Object.values(batch).filter(mesh => mesh !== null)
  const geometries = new Set(meshes.map(mesh => mesh.geometry))
  for (const mesh of meshes) {
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    scene.add(mesh)
  }
  const pose = new THREE.Object3D(), colors = new THREE.Color()
  return {
    add(kind: keyof typeof batch, color: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, lean = 0) {
      const mesh = batch[kind]
      if (!mesh || mesh.count >= mesh.instanceMatrix.count) return
      pose.position.set(x,y,z); pose.rotation.set(lean,yaw,0,'YXZ'); pose.scale.set(w,h,d)
      pose.updateMatrix()
      mesh.setMatrixAt(mesh.count,pose.matrix)
      mesh.setColorAt(mesh.count,colors.set(color))
      mesh.count++
    },
    reset() { for (const mesh of meshes) mesh.count = 0 },
    upload() {
      for (const mesh of meshes) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
    },
    dispose() {
      meshes.forEach(mesh => mesh.dispose())
      geometries.forEach(geometry => geometry.dispose())
      shell.dispose(); painted.dispose(); light.dispose(); shade.dispose()
    },
  }
}

type Parts = ReturnType<typeof instances>
const robotColors = {
  scout: ['#de784e','#ffc28d','#fff3ae'],
  dasher: ['#d9a141','#ffe8a0','#83f1ea'],
  brute: ['#8874ad','#d6c2ed','#ffd092'],
  sentinel: ['#af4d4a','#ffb164','#ffeb90'],
  gunner: ['#824955','#c79a97','#ff8c7a'],
  volley: ['#8b5572','#daa2bb','#ff9fbb'],
  bomber: ['#95583e','#e2a16c','#ffad68'],
  battery: ['#9e4643','#e18864','#ffce8c'],
}

// Preserve the station's original layered helmets, eyes and tool rigs for the closest drones.
// Baking the pose once lets the squad share two draw calls per livery.
function scoutModels(scene: THREE.Scene, models: ReturnType<typeof createStationModels>) {
  const kinds = ['scout','dasher','brute','sentinel'] as const
  const groups = new Map<SurvivalEnemy['kind'],THREE.InstancedMesh[]>()
  const pose = new THREE.Object3D()
  const capacity = 16
  for (const [index,kind] of kinds.entries()) {
    const robot = models.robot(true,index)
    robot.updateMatrixWorld(true)
    const layers = new Map<THREE.Material,THREE.BufferGeometry[]>()
    robot.traverse(part => {
      if (!(part instanceof THREE.Mesh) || Array.isArray(part.material)) return
      const fragments = layers.get(part.material) ?? []
      fragments.push(part.geometry.clone().applyMatrix4(part.matrixWorld))
      layers.set(part.material,fragments)
    })
    const meshes: THREE.InstancedMesh[] = []
    for (const [material,fragments] of layers) {
      const geometry = mergeGeometries(fragments)
      fragments.forEach(fragment=>fragment.dispose())
      if (!geometry) continue
      const batch = new THREE.InstancedMesh(geometry,material,capacity)
      batch.count = 0; batch.frustumCulled = false
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      scene.add(batch); meshes.push(batch)
    }
    groups.set(kind,meshes)
  }
  return {
    reset() { for (const meshes of groups.values()) for (const mesh of meshes) mesh.count = 0 },
    draw(enemy: SurvivalEnemy, yaw: number, time: number, quiet: boolean) {
      const chassis = enemy.kind === 'gunner' ? 'scout' : enemy.kind === 'volley' ? 'dasher' : enemy.kind === 'bomber' ? 'brute' : enemy.kind
      const meshes = groups.get(chassis)
      if (!meshes?.length || meshes[0].count >= capacity) return false
      const bob = quiet || enemy.charging ? 0 : Math.sin(time * (enemy.dashing ? 20 : 9) + enemy.id)
      pose.position.set(enemy.x,.8+Math.abs(bob),enemy.y); pose.rotation.set(0,yaw,bob*.032,'YXZ'); pose.scale.setScalar(enemy.radius*2.9)
      pose.updateMatrix()
      for (const mesh of meshes) mesh.setMatrixAt(mesh.count++,pose.matrix)
      return true
    },
    upload() { for (const meshes of groups.values()) for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true },
    dispose() {
      for (const meshes of groups.values()) for (const mesh of meshes) { mesh.geometry.dispose(); mesh.dispose() }
    },
  }
}

function drone(parts: Parts, e: SurvivalEnemy, yaw: number, time: number, reduced: boolean, marked: boolean, detailed: boolean) {
  const r = e.radius
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const [body, cap, eye] = robotColors[e.kind]
  const big = e.kind === 'brute' || e.kind === 'sentinel'
  const stride = reduced || e.charging ? 0 : Math.sin(time * (e.dashing ? 18 : 8) + e.id)
  function part(kind: Parameters<Parts['add']>[0], color: string, x: number, h: number, z: number, w: number, height: number, d: number) {
    parts.add(kind,color,e.x + (x*c + z*s)*r,h*r,e.y + (z*c-x*s)*r,w*r,height*r,d*r,yaw)
  }
  part('shadow','#101d27',-.11,.022,-.17,2.35,1,1.65)
  const alternate = e.id % 2 === 1
  if (e.kind === 'scout') {
    const hover = reduced ? 0 : stride*.06
    part('hoverbot','#ffffff',0,hover,0,1,1,1)
    const spin = reduced ? 0 : time * 12 + e.id
    for (const side of [-1,1]) {
      const offset = side * 1.14 * r
      parts.add('rotor','#ffffff',e.x+offset*c,hover*r,e.y-offset*s,r,r,r,yaw+spin*side)
    }
    if (alternate) part('drum',steel,0,1.71+hover,-.33,.10,.44,.10)
    return
  } else if (e.kind === 'dasher') {
    part('crown',body,0,.59,.03,1.48,.62,2.05)
    part('box',cap,0,.86,-.06,.73,.30,1.29)
    part('box',steel,0,.72,.77,.80,.26,.36)
    part('lamp',eye,0,.76,.96,.52,.11,.04)
    for (const side of [-1,1]) {
      part('box',steel,side*.68,.23,.04,.40,.29,2.05)
      part('lamp','#97fbdf',side*.68,.33,-.88,.28,.15,.10)
      part('box',cap,side*.68,.7,-.59,.16,.83,.66)
      if (alternate) part('box',body,side*.68,1.18,-.72,.13,.25,.39)
    }
    return
  } else if (e.kind === 'brute' || e.kind === 'bomber') {
    for (const side of [-1,1]) {
      part('box',steel,side*.71,.32,0,.53,.56,1.67)
      for (const z of [-.60,0,.60]) part('box','#a8acac',side*.98,.30,z,.06,.16,.25)
      if (alternate || e.kind === 'bomber') part('box',cap,side*.71,.63,0,.56,.12,1.45)
    }
    if (e.kind === 'brute') {
      part('crown',body,0,.96,0,2.08,.75,1.71)
      part('box',cap,0,1.39,-.10,1.57,.29,1.29)
      part('box',steel,0,1.15,.80,1.17,.33,.16)
      part('lamp',eye,0,1.18,.89,.80,.11,.05)
      for (const side of [-1,1]) {
        part('box',steel,side*.78,1.30,-.39,.33,.23,.73)
        if (alternate) part('lamp','#e4b573',side*.78,1.44,-.39,.22,.04,.25)
      }
      if (marked) part('gem','#ffd77d',0,2.14,0,.37,.5,.37)
      return
    }
  }
  if (!detailed) {
    for (const side of [-1,1]) {
      part('box',steel,side*.39,.26,side*stride*.14,.45,.38,.81)
      part('box',body,side*.39,.40,.13+side*stride*.14,.48,.23,.67)
    }
    part('crown',body,0,.94,0,1.32,1.02,.95)
    part('box',steel,0,.93,.45,.77,.29,.11)
    part('lamp',eye,-.13,.95,.52,.37,.075,.05)
    part('box',cap,0,1.71,-.04,1.66,.68,1.08)
    part('box',body,0,1.49,0,1.69,.29,1.10)
    part('box','#172d38',0,1.65,.51,1.32,.44,.17)
    for (const side of [-1,1]) {
      part('lamp',eye,side*.27,1.69,.604,.18,.11,.04)
      part('box',big ? body : cap,side*.81,1.05,0,big ? .57 : .32,big ? .65 : .48,.59)
      part('box',steel,side*.81,.70,.11,.32,.29,.42)
      if (big) part('lamp',eye,side*.91,1.12,.306,.21,.14,.04)
    }
    if (big) {
      part('drum',steel,-.47,2.14,-.23,.12,.42,.12)
      part('gem',eye,-.47,2.4,-.23,.29,.26,.29)
    }
  }
  if (e.kind === 'sentinel') {
    part('halo','#fa8a66',0,.10,0,2.65,1,2.65)
    for (const side of [-1,1]) {
      for (const z of [-.65,.65]) {
        part('box',body,side*1.04,.68,z,1.02,.33,.36)
        part('box',steel,side*1.42,.35,z,.36,.52,.42)
        part('box',cap,side*1.50,.15,z+.14,.48,.17,.60)
      }
      part('gem',cap,side*.54,2.91,-.24,.30,.69,.32)
      part('box',steel,side*1.04,1.44,-.12,.54,.69,1.16)
      part('lamp','#ff755c',side*1.04,1.45,.49,.36,.28,.06)
      part('box',cap,side*1.04,1.84,-.23,.54,.19,1.02)
    }
  }
  if (e.kind === 'gunner') {
    part('box',steel,.58,1.28,.96,.39,.39,1.72)
    part('lamp',eye,.58,1.28,1.70,.42,.42,.13)
    part('box',cap,.58,1.55,.40,.37,.23,.38)
  } else if (e.kind === 'volley') {
    for (const side of [-1,1]) {
      part('box',body,side*.89,1.65,-.23,.29,.63,1.21)
      part('box',cap,side*1.06,2.0,-.49,.13,.87,.59)
    }
    for (const offset of [-.39,0,.39]) {
      const bearing = yaw + offset
      const x = e.x + Math.sin(bearing)*r*1.05, z = e.y + Math.cos(bearing)*r*1.05
      parts.add('box',steel,x,r*1.38,z,r*.22,r*.28,r*1.12,bearing)
      parts.add('lamp',eye,x+Math.sin(bearing)*r*.55,r*1.38,z+Math.cos(bearing)*r*.55,r*.23,r*.26,r*.10,bearing)
    }
  } else if (e.kind === 'bomber') {
    for (const side of [-1,1]) {
      part('drum',steel,side*.86,1.65,-.15,.66,1.27,.66)
      part('drum',eye,side*.86,2.30,-.15,.62,.11,.62)
      part('drum',steel,side*.86,2.37,-.15,.36,.09,.36)
    }
  }
  if (marked) part('gem','#ffd77d',0,2.98,0,.37,.5,.37)
}

function artillery(parts: Parts, e: SurvivalEnemy, yaw: number, tick: number) {
  const {x,y:z} = e
  parts.add('shadow','#18232d',x,.3,z,56,1,49)
  for (const dx of [-16,16]) for (const dz of [-13,13]) {
    parts.add('box',steel,x+dx,4,z+dz,14,8,13)
    parts.add('lamp','#ffb276',x+dx,8,z+dz,9,2,3)
  }
  parts.add('crown','#864947',x,7,z,41,11,38)
  parts.add('crown','#bd6851',x,13,z,34,6,30)
  parts.add('drum',steel,x,17,z,23,5,23)
  parts.add('crown','#a64743',x,23,z,29,12,24,yaw)
  parts.add('lamp','#ffbb7c',x,30,z,8,2,5,yaw)
  const s = Math.sin(yaw), c = Math.cos(yaw)
  for (const side of [-5,5]) {
    const bx = x+side*c, bz = z-side*s
    parts.add('box',steel,bx+17*s,24,bz+17*c,6.7,7,25,yaw)
    parts.add('lamp',tick < (e.aimUntil ?? 0) ? '#ffedaa' : '#eb9c76',bx+29*s,24,bz+29*c,6,5,3,yaw)
  }
}

function supplyModel(parts: Parts, supply: SurvivalSupply, time: number, quiet: boolean) {
  const {x,y:z} = supply
  parts.add('shadow','#152b39',x,.5,z,29,1,19)
  if (supply.kind === 'chest') {
    const band = supply.quality === 'rare' ? '#c59ae2' : '#dda35d'
    parts.add('box','#5c4e54',x,6,z,24,12,17)
    parts.add('crown',band,x,14,z,28,6,21,Math.PI/8)
    for (const dx of [-8,8]) {
      parts.add('box',band,x+dx,9,z,3,15,18)
      parts.add('lamp','#fff1c7',x+dx,17.2,z,2.6,1,14)
    }
    parts.add('lamp','#ffe4a2',x,10,z+9,5,5,1)
    if (supply.quality === 'rare') parts.add('gem','#ebc5ff',x,20,z,9,9,9)
  } else {
    const h = quiet ? 12 : 12+Math.sin(time*2.4+supply.id)*1.2
    const color = supplyColors[supply.buff]
    parts.add('drum',steel,x,3,z,22,5,22)
    parts.add('crown',color,x,h,z,18,15,18)
    parts.add('lamp',color,x,h+8,z,8,1,8)
  }
}

function turret(parts: Parts, tower: SurvivalState['turrets'][number]) {
  const {x,y:z,angle} = tower
  const yaw = Math.PI/2 - angle
  parts.add('shadow','#16252d',x,.3,z,40,1,34)
  parts.add('crown','#3e5964',x,4,z,32,8,28)
  parts.add('crown','#729795',x,8.5,z,26,4,21)
  parts.add('drum',steel,x,12,z,17,8,17)
  parts.add('box','#6e9895',x,19,z,22,12,19,yaw)
  for (const side of [-1,1]) {
    parts.add('lamp','#91f4b2',x+Math.cos(yaw)*side*11,19,z-Math.sin(yaw)*side*11,2,3,8,yaw)
  }
  parts.add('box',steel,x+Math.sin(yaw)*15,19,z+Math.cos(yaw)*15,6,6,19,yaw)
  parts.add('lamp','#96fbd8',x+Math.sin(yaw)*24,19,z+Math.cos(yaw)*24,6,5,2,yaw)
}

export function createSurvival3D(canvas: HTMLCanvasElement, config: SurvivalConfig, deck: HTMLImageElement) {
  const gl = new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'})
  try {
    return createDeck(gl,config,deck)
  } catch (error) {
    gl.dispose(); gl.forceContextLoss()
    throw error
  }
}

function createDeck(gl: THREE.WebGLRenderer, config: SurvivalConfig, deck: HTMLImageElement) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(config.setting === 'observatory' ? '#26344c' : config.setting === 'foundry' ? '#44353b' : '#2f4d58')
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,1,3000)
  scene.add(new THREE.HemisphereLight(0xe5f9ff,0x657984,1.42))
  const sun = new THREE.DirectionalLight(0xffe9cf,1.85)
  sun.position.set(-280,560,340); scene.add(sun)
  const models = createStationModels()
  const sprout = models.robot()
  const drones = scoutModels(scene,models)
  sprout.scale.setScalar(48)
  scene.add(sprout)
  const box = new THREE.BoxGeometry(1,1,1)
  const groundMaterial = new THREE.MeshBasicMaterial({color:0xffffff})
  const slab = new THREE.Mesh(box,new THREE.MeshLambertMaterial({color:steel}))
  slab.position.set(config.width/2,-19,config.height/2)
  slab.scale.set(config.width,36,config.height)
  const plane = new THREE.PlaneGeometry(config.width,config.height).rotateX(-Math.PI/2)
  const floor = new THREE.Mesh(plane,groundMaterial)
  floor.position.set(config.width/2,0,config.height/2)
  scene.add(slab,floor)
  // Bake the actual navigation deck so positions and landmarks match the flat map.
  const chart = document.createElement('canvas')
  const density = Math.min(1,2048 / Math.max(config.width,config.height))
  chart.width = Math.round(config.width*density)
  chart.height = Math.round(config.height*density)
  const pencil = chart.getContext('2d')!
  pencil.scale(chart.width/config.width,chart.height/config.height)
  const paintFloor = createSurvivalTerrain(pencil,config,deck)
  const map = new THREE.CanvasTexture(chart)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = Math.min(4,gl.capabilities.getMaxAnisotropy())
  groundMaterial.map = map
  function texture() {
    paintFloor({left:0,top:0,right:config.width,bottom:config.height}); map.needsUpdate = true
  }
  texture()
  const fixtures = instances(scene,false)
  const lightColor = deckLights[config.setting]
  // Raised caps sit beyond the safety stripes, keeping the playable surface clear.
  for (const edge of [0,config.height]) {
    fixtures.add('box',steel,config.width/2,5,edge,config.width,10,9)
    for (let x=70;x<config.width;x+=150) {
      fixtures.add('box','#476572',x,12,edge,27,25,15)
      fixtures.add('lamp',lightColor,x,25,edge,20,3,10)
    }
  }
  for (const edge of [0,config.width]) {
    fixtures.add('box',steel,edge,5,config.height/2,9,10,config.height)
    for (let z=70;z<config.height;z+=150) {
      fixtures.add('box','#476572',edge,12,z,15,25,27)
      fixtures.add('lamp',lightColor,edge,25,z,10,3,20)
    }
  }
  fixtures.upload()
  const parts = instances(scene)
  const vfx = createSurvivalVfx(scene,camera)
  let width = 1, height = 1
  let lastX = -1, lastY = -1, moving = false, lastTick = -1
  return {
    texture,
    resize(w: number,h: number,ratio: number) {
      width = w; height = h; gl.setPixelRatio(Math.min(ratio,1.5)); gl.setSize(w,h,false)
    },
    paint(state: SurvivalState | undefined, reduced: boolean) {
      const player = state?.player ?? {x:config.width/2,y:config.height/2,angle:0,hp:1,maxHp:1}
      const view = survivalView(config,player,width,height,tilt)
      const cx = view.x + view.width/2, cz = view.y + view.height/2
      const halfHeight = height / view.scale / 2
      camera.left = -view.width/2; camera.right = view.width/2; camera.top = halfHeight; camera.bottom = -halfHeight
      camera.position.set(cx,cameraRise,cz+cameraOffset)
      camera.lookAt(cx,0,cz); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
      const visible = (p: {x:number;y:number}) => p.x > view.x-80 && p.x < view.x+view.width+80 && p.y > view.y-80 && p.y < view.y+view.height+100
      const time = state?.elapsed ?? 0, tick = state?.tick ?? 0
      if (tick !== lastTick) {
        moving = lastTick >= 0 && (player.x !== lastX || player.y !== lastY)
        lastX = player.x; lastY = player.y; lastTick = tick
      }
      const firing = state?.shots.findLast(shot => shot.kind !== 'coil' && shot.kind !== 'nova' && shot.kind !== 'turret')
      const yaw = firing ? Math.atan2(firing.to.x-player.x,firing.to.y-player.y) : Math.PI/2-player.angle
      sprout.position.set(player.x,0,player.y)
      sprout.rotation.y = yaw
      models.pose(sprout,moving && !reduced ? 'walk' : 'idle',reduced ? 0 : time)
      parts.reset()
      drones.reset()
      parts.add('shadow','#152532',player.x,.34,player.y,41,1,29)
      parts.add('halo','#9cf6c8',player.x,.7,player.y,43,1,43)
      if (state && state.shield > 0) parts.add('halo','#9bcfff',player.x,2,player.y,55,1,55)
      const tx = player.x + Math.sin(yaw)*15+Math.cos(yaw)*8
      const tz = player.y + Math.cos(yaw)*15-Math.sin(yaw)*8
      parts.add('box',steel,tx,22,tz,6,7,22,yaw)
      parts.add('lamp','#73e2ce',tx+Math.sin(yaw)*10,22,tz+Math.cos(yaw)*10,5,5,3,yaw)
      const task = state?.task, target = task?.target
      if (target && visible(target)) {
        const inside = Math.hypot(player.x-target.x,player.y-target.y) <= SURVIVAL_HOLD_RADIUS
        if (task.kind === 'hold') parts.add('halo',inside ? '#9be9bd' : '#edb968',target.x,.6,target.y,SURVIVAL_HOLD_RADIUS*2,1,SURVIVAL_HOLD_RADIUS*2)
        parts.add('core','#ffffff',target.x,-2,target.y,50,34,50)
        parts.add('halo',lightColor,target.x,4.3,target.y,46,1,46)
        parts.add('gem','#ffda96',target.x,36,target.y,18,23,18,reduced ? 0 : time)
      }
      for (const item of state?.drops ?? []) if (visible(item)) {
        const bob = reduced ? 0 : Math.sin(time*4+item.id)*1.5
        if (item.kind === 'coin') {
          const r = item.value > 3 ? 15 : 12
          parts.add('drum','#cb832b',item.x,4+bob,item.y,r,3,r)
          parts.add('drum','#ffe084',item.x,6+bob,item.y,r*.83,1.5,r*.83)
          parts.add('lamp','#fff0bb',item.x,7+bob,item.y,2,1,r*.42)
        } else parts.add('gem','#7bf3c2',item.x,6+bob,item.y,13,14,13,reduced ? 0 : time+item.id)
      }
      for (const tower of state?.turrets ?? []) if (visible(tower)) turret(parts,tower)
      for (const supply of state?.supplies ?? []) if (visible(supply)) supplyModel(parts,supply,time,reduced)
      const nearby = (state?.enemies ?? []).filter(visible).sort((a,b) =>
        ((a.x-player.x)**2+(a.y-player.y)**2) - ((b.x-player.x)**2+(b.y-player.y)**2))
      for (const [index,enemy] of nearby.entries()) {
        const direction = Math.PI/2 - enemyBearing(enemy,state!)
        if (enemy.kind === 'battery') artillery(parts,enemy,direction,tick)
        else {
          const atlasRobot = enemy.kind === 'sentinel' || enemy.kind === 'gunner' || enemy.kind === 'volley' || enemy.kind === 'bomber'
          const detailed = atlasRobot && (index < 12 || enemy.kind === 'sentinel') && drones.draw(enemy,direction,time,reduced)
          drone(parts,enemy,direction,time,reduced,(enemy.kind === 'brute' || enemy.kind === 'sentinel') && task?.kind === 'intercept',detailed)
        }
        if ((enemy.kind === 'sentinel' || enemy.kind === 'battery' || enemy.hp < enemy.maxHp) && enemy.hp > 0) {
          const low = enemy.kind === 'brute' || enemy.kind === 'dasher'
          const y = enemy.kind === 'battery' ? 39 : enemy.radius*(low ? 2.12 : 3.25)
          parts.add('box','#233541',enemy.x,y,enemy.y,enemy.radius*2.1,4,1)
          const hp = enemy.hp/enemy.maxHp
          parts.add('lamp',enemy.kind === 'sentinel' || enemy.kind === 'battery' ? '#ff8d70' : '#b5dfbc',enemy.x-(1-hp)*enemy.radius,y+.5,enemy.y+.8,enemy.radius*2*hp,2,1)
        }
      }
      parts.upload()
      drones.upload()
      vfx.paint(state,reduced,visible)
      gl.render(scene,camera)
      return view
    },
    dispose() {
      vfx.dispose()
      parts.dispose(); fixtures.dispose(); drones.dispose(); models.dispose(); box.dispose(); plane.dispose()
      slab.material.dispose(); groundMaterial.dispose(); map.dispose()
      gl.dispose(); gl.forceContextLoss()
    },
  }
}
