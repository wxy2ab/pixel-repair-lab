import * as THREE from 'three'
import { towerRange, type TowerDefenseConfig, type TowerEnemy, type TowerKind } from '../shared/towerDefense'
import type { Position } from '../shared/types'
import { robotShell, towerLamps, towerFireEffects, towerRoadNetwork, towerRobots, towerSoldierPictures, towerSurfaces, towerVolley, type TowerFrame } from './towerDefenseArt'

export function createTowerMap3D(canvas: HTMLCanvasElement, config: TowerDefenseConfig) {
  const gl = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  try {
    return workshop(gl, config)
  } catch (err) {
    gl.dispose()
    gl.forceContextLoss()
    throw err
  }
}

function workshop(gl: THREE.WebGLRenderer, config: TowerDefenseConfig) {
  const world = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 150)
  const center = new THREE.Vector3((config.width - 1) / 2, .1, (config.height - 1) / 2)
  camera.position.copy(center).add(new THREE.Vector3(3.5, 18, 13))
  camera.lookAt(center)
  camera.updateMatrixWorld()
  world.add(new THREE.HemisphereLight(0xfff4dc, 0x7aabbc, 1.75))
  const sun = new THREE.DirectionalLight(0xffe2bc, 2)
  sun.position.set(-5, 12, 6)
  world.add(sun)
  const shapes = {
    box: new THREE.BoxGeometry(1, 1, 1),
    drum: new THREE.CylinderGeometry(.5, .5, 1, 12),
    dish: new THREE.CylinderGeometry(.5, .3, 1, 16),
    sphere: new THREE.SphereGeometry(.5, 10, 8),
    tripod: new THREE.CylinderGeometry(.5, .5, 1, 3),
    gem: new THREE.OctahedronGeometry(.5),
    rail: new THREE.TorusGeometry(.5, .012, 5, 80).rotateX(-Math.PI / 2),
    ripple: new THREE.RingGeometry(.466, .5, 64).rotateX(-Math.PI / 2),
  }
  const materials = new Map<string, THREE.Material>()
  function material(color: string, lit = true) {
    const key = (lit ? 'surface' : 'lamp') + color
    let mat = materials.get(key)
    if (!mat) {
      mat = lit ? new THREE.MeshLambertMaterial({ color }) : new THREE.MeshBasicMaterial({ color })
      materials.set(key, mat)
    }
    return mat
  }
  type Shape = keyof typeof shapes
  function part(parent: THREE.Object3D, shape: Shape, color: string, x: number, y: number, z: number, w: number, h: number, d: number, lit = true) {
    const mesh = new THREE.Mesh(shapes[shape], material(color, lit))
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }
  const scenery = new THREE.Group()
  const steel = '#314952', jade = '#41736f', gold = '#ffc879'
  const setting = config.setting ?? 'freight'
  const { tiles: deck, light: edgeLight } = towerSurfaces[setting]
  part(scenery, 'box', steel, center.x, -.31, center.z, config.width + .12, .52, config.height + .12)
  part(scenery, 'box', '#3e8990', center.x, -.32, center.z, config.width + .15, .065, config.height + .15)
  for (let x = 0; x < config.width; x += 2) {
    part(scenery, 'box', '#263c4a', x, -.25, config.height - .42, .53, .24, .08)
    part(scenery, 'box', edgeLight, x, -.245, config.height - .37, .3, .048, .025, false)
  }
  const network = towerRoadNetwork(config)
  const free = new Set([...network.tiles, ...config.pads].map(tile => tile.x + ',' + tile.y))
  for (let z = 0; z < config.height; z++) {
    for (let x = 0; x < config.width; x++) {
      part(scenery, 'box', deck[(x + z) % 2], x, -.027, z, .975, .06, .975)
      if (free.has(x + ',' + z)) continue
      const detail = (x * 3 + z * 7) % 9
      if (detail === 0 || detail === 3) {
        part(scenery, 'box', '#365457', x, .035, z, .51, .065, .34)
        for (let j = -1; j <= 1; j++) part(scenery, 'box', '#738f87', x + j * .12, .076, z, .048, .025, .24)
      } else if (detail === 5) {
        // Short coolant housings keep the approach visible even from an inclined camera.
        part(scenery, 'box', steel, x, .08, z, .56, .13, .47)
        for (const dx of [-.13, .13]) {
          part(scenery, 'drum', '#748e83', x + dx, .19, z, .19, .17, .19)
          part(scenery, 'drum', '#9be5cc', x + dx, .284, z, .13, .032, .13, false)
        }
      }
    }
  }
  for (const { x, y: z } of network.tiles) {
    part(scenery, 'box', '#687a7b', x, .031, z, .81, .055, .81)
    part(scenery, 'box', '#385568', x, .061, z, .69, .028, .69)
  }
  for (const { a: last, b: { x, y: z }, both } of network.edges) {
    const dx = x - last.x, dz = z - last.y
    const mx = x - dx / 2, mz = z - dz / 2
    part(scenery, 'box', '#687a7b', mx, .031, mz, dx ? .19 : .81, .055, dz ? .19 : .81)
    part(scenery, 'box', '#385568', mx, .061, mz, dx ? .31 : .69, .028, dz ? .31 : .69)
    for (const sign of both ? [-1, 1] : [1]) {
      const shift = both ? .13 * sign : 0
      for (const side of [-1, 1]) {
        const mark = part(scenery, 'box', '#b3be9c', mx + shift * dx - side * dz * .055, .08, mz + shift * dz + side * dx * .055, .043, .012, .15)
        mark.rotation.y = Math.atan2(dx, dz) + sign * side * .64
      }
    }
  }
  const routePlacards: THREE.SpriteMaterial[] = []
  function routePlacard(parent: THREE.Object3D, routes: number[], color: string, height: number) {
    if (!config.routes?.length) return
    const canvas = document.createElement('canvas')
    const pen = canvas.getContext('2d')!
    const label = routes.join('/')
    const font = 'bold 40px sans-serif'
    pen.font = font
    canvas.width = Math.ceil(pen.measureText(label).width + 22)
    canvas.height = 52
    pen.fillStyle = '#203543'
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.strokeStyle = color
    pen.lineWidth = 3
    pen.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3)
    pen.fillStyle = color
    pen.font = font
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText(label, canvas.width / 2, canvas.height / 2 + 1)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    const mat = new THREE.SpriteMaterial({ map, toneMapped: false })
    routePlacards.push(mat)
    const sign = new THREE.Sprite(mat)
    sign.position.y = height
    sign.scale.set(.28 * canvas.width / canvas.height, .28, 1)
    parent.add(sign)
  }
  for (const { at, next, shared, routes } of network.entrances) {
    const mouth = new THREE.Group()
    mouth.position.set(at.x - (shared ? .23 : 0), .08, at.y)
    if (shared) mouth.scale.setScalar(.6)
    mouth.rotation.y = Math.atan2(next.x - at.x, next.y - at.y)
    scenery.add(mouth)
    part(mouth, 'box', '#48505a', 0, .04, 0, .91, .10, .79)
    const arch = new THREE.Group()
    arch.position.z = -.34
    mouth.add(arch)
    for (const side of [-1, 1]) {
      part(arch, 'box', '#b86345', side * .36, .32, 0, .17, .55, .24)
      part(arch, 'box', gold, side * .36, .37, .125, .085, .26, .032, false)
      part(arch, 'box', '#ffe1a3', side * .16, .715, 0, .063, .015, .18, false).rotation.y = -.4
    }
    part(arch, 'box', '#bc734e', 0, .63, 0, .89, .16, .24)
    part(arch, 'box', '#ffbe85', 0, .63, .13, .5, .058, .025, false)
    const placard = new THREE.Group()
    placard.position.copy(mouth.position)
    placard.scale.copy(mouth.scale)
    world.add(placard)
    routePlacard(placard, routes, '#ffd39e', .82)
  }
  const cores = network.exits.map(({ at, shared, routes }) => {
    const base = new THREE.Group(), lights = new THREE.Group()
    base.position.set(at.x + (shared ? .23 : 0), 0, at.y)
    if (shared) base.scale.setScalar(.62)
    lights.position.copy(base.position)
    lights.scale.copy(base.scale)
    scenery.add(base)
    world.add(lights)
    part(base, 'drum', steel, 0, .17, 0, .94, .21, .94)
    part(base, 'drum', '#32827c', 0, .36, 0, .72, .28, .72)
    part(base, 'drum', '#b0ffdf', 0, .46, 0, .74, .07, .74, false)
    part(base, 'drum', '#335c68', 0, .52, 0, .72, .09, .72)
    const core = part(lights, 'gem', '#92ffdd', 0, .83, 0, .53, .7, .53, false)
    const cage = new THREE.Group()
    cage.position.y = .72
    lights.add(cage)
    part(cage, 'rail', edgeLight, 0, 0, 0, .70, 2, .70, false).rotation.z = .28
    for (const side of [-1, 1]) {
      part(cage, 'sphere', edgeLight, side * .34, side * .097, 0, .073, .073, .073, false)
      part(base, 'box', '#547981', side * .32, .56, 0, .13, .52, .22)
      part(base, 'box', '#bcffdf', side * .32, .79, 0, .14, .08, .23, false)
    }
    routePlacard(lights, routes, '#a3ffe5', 1.30)
    return { core, cage }
  })
  for (const pad of config.pads) {
    part(scenery, 'drum', '#344e53', pad.x + .024, .011, pad.y + .029, .94, .022, .92)
    part(scenery, 'drum', steel, pad.x, .065, pad.y, .84, .13, .84)
    part(scenery, 'drum', '#9db9a7', pad.x, .135, pad.y, .79, .065, .79)
    part(scenery, 'drum', jade, pad.x, .175, pad.y, .68, .035, .68)
    part(scenery, 'box', '#d8e4bb', pad.x, .199, pad.y, .26, .02, .057)
    part(scenery, 'box', '#d8e4bb', pad.x, .199, pad.y, .057, .02, .26)
  }
  // Fixtures sit on the rear service sill so towers, roads and hit targets remain clear.
  part(scenery, 'box', steel, center.x, -.18, -.70, config.width, .25, .52)
  if (setting === 'cooling') {
    const pipe = part(scenery, 'drum', '#649da1', center.x, .10, -.88, .13, config.width - .18, .13)
    pipe.rotation.z = Math.PI / 2
  }
  for (let x = .48; x < config.width - .55; x += 2.15) {
    if (setting === 'freight') {
      part(scenery, 'box', '#946a4e', x, .13, -.73, 1.10, .47, .38)
      part(scenery, 'box', '#d3aa77', x, .39, -.73, 1.13, .065, .40)
      for (const dx of [-.4, -.2, 0, .2, .4]) part(scenery, 'box', '#bd9064', x + dx, .14, -.53, .036, .37, .03)
      if (x < 1) {
        for (const dx of [-.45, .45]) {
          part(scenery, 'box', steel, x + dx, .40, -.93, .08, .92, .09)
          part(scenery, 'box', '#c79a5c', x + dx, .86, -.73, .09, .085, .48)
        }
        part(scenery, 'box', '#c79a5c', x, .86, -.55, 1.04, .11, .12)
        part(scenery, 'box', steel, x + .14, .73, -.55, .09, .26, .06)
        part(scenery, 'box', gold, x + .14, .58, -.55, .31, .065, .09)
      }
    } else if (setting === 'cooling') {
      for (const dx of [-.24, .24]) {
        part(scenery, 'drum', '#5d99a6', x + dx, .26, -.74, .38, .64, .38)
        for (const y of [.13, .48]) part(scenery, 'drum', '#c1dbcd', x + dx, y, -.74, .40, .055, .40)
        part(scenery, 'dish', steel, x + dx, .61, -.74, .39, .10, .39)
        part(scenery, 'drum', '#748e91', x + dx, .666, -.74, .25, .027, .25)
      }
      part(scenery, 'box', '#83bdc4', x, .45, -.74, .53, .11, .12)
    } else {
      part(scenery, 'box', '#586077', x, .01, -.72, .54, .15, .36)
      part(scenery, 'drum', steel, x, .34, -.72, .08, .62, .08)
      if (x < 1) {
        const dish = new THREE.Group()
        dish.position.set(x, .66, -.73)
        dish.rotation.set(.78, 0, -.25)
        scenery.add(dish)
        part(dish, 'dish', '#9395ac', 0, 0, 0, .62, .15, .62)
        part(dish, 'drum', '#636982', 0, .083, 0, .49, .015, .49)
        part(dish, 'drum', '#d2c1da', 0, .18, 0, .039, .20, .039)
        part(dish, 'sphere', edgeLight, 0, .29, 0, .081, .081, .081, false)
      } else {
        const lamp = part(scenery, 'box', '#687788', x, .69, -.72, .51, .30, .16)
        lamp.rotation.x = -.16
        part(scenery, 'box', edgeLight, x, .68, -.626, .40, .16, .028, false)
      }
    }
  }
  // The platform shares a small number of draw calls even on a board with many tiles.
  scenery.updateMatrixWorld()
  const batches = new Map<THREE.Material, Map<THREE.BufferGeometry, THREE.Matrix4[]>>()
  scenery.traverse(obj => {
    if (!(obj instanceof THREE.Mesh)) return
    const mat = obj.material as THREE.Material
    const batch = batches.get(mat) ?? new Map<THREE.BufferGeometry, THREE.Matrix4[]>()
    const matrices = batch.get(obj.geometry) ?? []
    matrices.push(obj.matrixWorld.clone())
    batch.set(obj.geometry, matrices)
    batches.set(mat, batch)
  })
  const instances: THREE.InstancedMesh[] = []
  for (const [mat, geometries] of batches) {
    for (const [geometry, matrices] of geometries) {
      const group = new THREE.InstancedMesh(geometry, mat, matrices.length)
      matrices.forEach((m, i) => group.setMatrixAt(i, m))
      instances.push(group)
      world.add(group)
    }
  }
  const ring = part(world, 'rail', '#ffe18f', 0, .21, 0, .89, 1, .89, false)
  const outline: number[] = []
  for (let i = 0; i < 72; i++) {
    for (const angle of [i * Math.PI / 36, (i + .7) * Math.PI / 36]) outline.push(Math.cos(angle), 0, Math.sin(angle))
  }
  const rangeGeometry = new THREE.BufferGeometry()
  rangeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(outline, 3))
  const rangeMaterial = new THREE.LineBasicMaterial({ color: '#bdffe6', transparent: true, opacity: .85,
    clippingPlanes: [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), .49),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), config.width - .51),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), .49),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), config.height - .51),
    ] })
  gl.localClippingEnabled = true
  const range = new THREE.LineSegments(rangeGeometry, rangeMaterial)
  world.add(range)
  const towerModels = new Map<string, ReturnType<typeof buildTower>>()
  function buildTower(pad: Position, kind: TowerKind) {
    const base = new THREE.Group(), head = new THREE.Group()
    const ice = kind === 'frost', lamp = towerLamps[kind]
    const color = { pulse: '#d99556', frost: '#61bfd8', burst: '#d56b50', arc: '#9278bc', prism: '#71aa8c',
      barracks: '#579f85', flak: '#73b5c6', cannon: '#bb7962', rune: '#a777a7' }[kind]
    base.position.set(pad.x, .2, pad.y)
    world.add(base)
    part(base, 'drum', steel, 0, .10, 0, .57, .20, .57)
    part(base, 'drum', color, 0, .20, 0, .55, .07, .55)
    head.position.y = .27
    base.add(head)
    if (kind === 'burst') {
      for (let i = 0; i < 3; i++) {
        const angle = i * Math.PI * 2 / 3
        part(head, 'box', color, Math.cos(angle) * .24, .06, Math.sin(angle) * .24, .13, .25, .13)
      }
      part(head, 'dish', color, 0, .105, 0, .54, .23, .54)
      part(head, 'drum', steel, 0, .226, 0, .47, .028, .47)
      part(head, 'rail', lamp, 0, .255, 0, .44, 2, .44, false)
      part(head, 'dish', lamp, 0, .252, 0, .23, .06, .23, false)
    } else if (kind === 'arc') {
      part(head, 'box', color, 0, .03, 0, .45, .12, .23)
      for (const side of [-1, 1]) {
        part(head, 'drum', steel, side * .15, .205, 0, .085, .34, .085)
        for (let i = 0; i < 3; i++) part(head, 'drum', color, side * .15, .11 + i * .08, 0, .18, .037, .18)
        part(head, 'sphere', lamp, side * .15, .385, 0, .16, .16, .16, false)
      }
    } else if (kind === 'prism') {
      part(head, 'tripod', color, 0, .025, 0, .57, .13, .57)
      for (let i = 0; i < 3; i++) {
        const angle = i * Math.PI * 2 / 3
        part(head, 'gem', '#e4eaa3', Math.sin(angle) * .22, .14, Math.cos(angle) * .22, .12, .31, .12)
      }
      part(head, 'gem', lamp, 0, .34, 0, .37, .50, .37)
      part(head, 'rail', '#e8ffa5', 0, .37, 0, .40, .8, .40, false).rotation.z = .34
    } else if (kind === 'barracks') {
      part(head, 'box', color, 0, .095, 0, .52, .31, .42)
      part(head, 'box', '#c1d4a2', 0, .27, 0, .60, .065, .49)
      part(head, 'box', steel, 0, .064, .218, .17, .22, .022)
      part(head, 'box', lamp, -.15, .15, .218, .085, .07, .024, false)
      part(head, 'drum', steel, .16, .41, -.14, .035, .31, .035)
      part(head, 'box', lamp, .24, .50, -.14, .16, .11, .022, false)
    } else if (kind === 'cannon' || kind === 'flak') {
      const cannon = kind === 'cannon'
      part(head, 'box', color, 0, .09, -.035, .39, .25, .33)
      for (const x of cannon ? [0] : [-.13, .13]) {
        const barrel = new THREE.Group()
        barrel.rotation.x = cannon ? -.19 : -.59
        barrel.position.set(x, .15, .06)
        head.add(barrel)
        const w = cannon ? .21 : .11
        part(barrel, 'box', steel, 0, 0, .18, w, w, .38)
        part(barrel, 'box', lamp, 0, 0, .32, w * 1.22, w * 1.22, .083, false)
        part(barrel, 'box', steel, 0, 0, .375, w * .75, w * .75, .038)
      }
    } else if (kind === 'rune') {
      part(head, 'tripod', color, 0, .07, 0, .50, .18, .50)
      for (const side of [-1, 1]) {
        part(head, 'gem', '#d99dcb', side * .18, .20, 0, .14, .40, .14)
      }
      part(head, 'gem', lamp, 0, .37, 0, .23, .29, .23, false)
      const seal = part(head, 'rail', '#ffddf3', 0, .37, 0, .43, 2, .43, false)
      seal.rotation.x = .7
    } else {
      part(head, 'box', color, 0, .08, 0, .33, .23, .35)
      part(head, 'box', steel, 0, .14, .22, .14, .14, .32)
      part(head, 'box', lamp, 0, .14, .39, .15, .13, .075, false)
      if (ice) part(head, 'gem', lamp, 0, .27, -.055, .23, .36, .23, false)
      else part(head, 'box', lamp, 0, .204, -.035, .19, .03, .09, false)
    }
    const badges = [-.15, -.05, .05, .15].map(x => part(base, 'box', lamp, x, .11, .26, .057, .078, .04, false))
    const branchLights = [-.1, 0, .1].map(z => part(base, 'gem', '#a5f8ff', .25, .16, z, .08, .12, .08, false))
    return { base, head, kind, badges, branchLights }
  }
  function buildEnemy(enemy: TowerEnemy) {
    const root = new THREE.Group()
    const flying = enemy.kind === 'flier'
    if (flying) {
      for (const side of [-1, 1]) {
        part(root, 'box', '#a9cbd0', side * .21, .25, -.03, .23, .047, .12)
        part(root, 'drum', steel, side * .31, .26, -.03, .20, .12, .20)
        part(root, 'drum', '#aff3ff', side * .31, .19, -.03, .14, .037, .14, false)
        part(root, 'rail', '#9fe4ef', side * .31, .329, -.03, .20, 1, .20, false)
      }
      part(root, 'gem', '#ffe4a0', 0, .28, -.20, .13, .19, .26)
    } else {
      for (const side of [-1, 1]) part(root, 'box', steel, side * .216, .12, 0, .12, .21, .38)
    }
    const body = part(root, 'box', '#de825b', 0, .26, 0, flying ? .21 : .36, flying ? .19 : .26, flying ? .47 : .36)
    if (enemy.kind === 'armored') {
      for (const side of [-1, 1]) part(root, 'box', '#6c7b90', side * .19, .31, -.02, .14, .28, .38)
      part(root, 'box', '#d5ddda', 0, .405, -.02, .28, .08, .30)
    } else if (enemy.kind === 'warded') {
      part(root, 'rail', '#f3bbff', 0, .33, 0, .68, 1.4, .68, false).rotation.z = -.31
      for (const side of [-1, 1]) part(root, 'gem', '#e5a6ff', side * .29, .33 - side * .096, 0, .10, .14, .10, false)
    } else if (enemy.maxHp >= 12 && !flying) {
      for (const side of [-1, 1]) part(root, 'box', '#78919a', side * .155, .38, -.05, .14, .105, .30)
    } else if (enemy.speed >= 1.5) {
      part(root, 'box', '#f3cf7a', 0, .37, -.12, .10, .095, .31)
    }
    const nose = flying ? .239 : .187
    part(root, 'box', '#383e48', 0, .27, nose, flying ? .18 : .28, .10, .043)
    part(root, 'box', '#fff1ac', 0, .275, nose + .025, flying ? .13 : .20, .04, .02, false)
    const indicator = new THREE.Group()
    indicator.quaternion.copy(camera.quaternion)
    part(indicator, 'box', steel, 0, 0, 0, .49, .078, .015)
    const hp = part(indicator, 'box', '#ffe4a3', 0, 0, .016, .45, .044, .015, false)
    world.add(root, indicator)
    const shadow = flying ? part(world, 'drum', '#33495a', 0, .081, 0, .40, .011, .29) : undefined
    return { root, hp, body, indicator, shadow }
  }
  const units = new Map<number, ReturnType<typeof buildEnemy>>()
  function buildSoldier() {
    const root = new THREE.Group()
    for (const side of [-1, 1]) part(root, 'box', steel, side * .065, .058, 0, .079, .11, .12)
    part(root, 'box', '#58a690', 0, .17, 0, .19, .16, .13)
    part(root, 'box', '#b3debc', 0, .306, 0, .22, .14, .20)
    part(root, 'box', '#304b58', 0, .30, .105, .16, .047, .014)
    part(root, 'box', towerLamps.barracks, -.13, .165, .032, .072, .16, .15)
    const bar = new THREE.Group()
    bar.quaternion.copy(camera.quaternion)
    bar.position.y = .45
    root.add(bar)
    part(bar, 'box', steel, 0, 0, 0, .31, .052, .014)
    const hp = part(bar, 'box', towerLamps.barracks, 0, 0, .012, .29, .027, .012, false)
    world.add(root)
    return { root, hp }
  }
  const soldiers = new Map<string, ReturnType<typeof buildSoldier>>()
  const effects: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []
  const up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3()
  function paint(frame: TowerFrame) {
    const { state, amount, selected } = frame
    for (const { core } of cores) core.material = material(state.health > 0 ? '#92ffdd' : '#ed795a', false)
    const site = config.pads.find(pad => pad.id === selected)
    ring.visible = !!site
    range.visible = false
    if (site) ring.position.set(site.x, .23, site.y)
    for (const [id, model] of towerModels) {
      if (state.towers.some(tower => tower.pad === id && tower.kind === model.kind)) continue
      world.remove(model.base)
      towerModels.delete(id)
    }
    for (const tower of state.towers) {
      const pad = config.pads.find(tile => tile.id === tower.pad)!
      const model = towerModels.get(tower.pad) ?? buildTower(pad, tower.kind)
      towerModels.set(tower.pad, model)
      model.badges.forEach((badge, index) => { badge.visible = index < tower.level })
      model.branchLights.forEach((light, index) => {
        light.visible = index < (tower.branchLevel ?? 0)
        if (light.visible) light.material = material(tower.branch === 'pierce' ? '#ffb86f' : '#a5f8ff', false)
      })
      const shot = state.shots.find(s => s.pad === tower.pad)
      if (tower.kind === 'prism' || tower.kind === 'rune') model.head.rotation.y = (state.turn + amount) * .34
      else if (shot && tower.kind !== 'barracks') model.head.rotation.y = Math.atan2(shot.at.x - pad.x, shot.at.y - pad.y)
      if (tower.kind === 'burst') model.head.position.y = .27 - (shot ? .08 * Math.sin(amount * Math.PI) : 0)
      if (selected === pad.id) {
        const defender = state.soldiers?.find(soldier => soldier.pad === pad.id)
        const center = defender?.at ?? pad
        const radius = defender ? .44 : towerRange(tower)
        range.visible = radius > 0
        range.position.set(center.x, .099, center.y)
        range.scale.setScalar(radius)
      }
    }
    const volley = towerVolley(state.shots, state.towers)
    const robots = towerRobots(config, frame, volley)
    for (const [id, model] of units) {
      if (robots.some(r => r.enemy.id === id)) continue
      world.remove(model.root, model.indicator)
      if (model.shadow) world.remove(model.shadow)
      units.delete(id)
    }
    for (const { enemy, pos, angle, scale, hit } of robots) {
      const model = units.get(enemy.id) ?? buildEnemy(enemy)
      units.set(enemy.id, model)
      model.root.rotation.y = angle
      model.root.scale.setScalar(scale)
      const height = enemy.kind === 'flier' ? .63 : .09
      model.root.position.set(pos.x, height, pos.y)
      model.indicator.position.set(pos.x, height + .55 * scale, pos.y)
      if (model.shadow) {
        model.shadow.position.set(pos.x, .081, pos.y)
        model.shadow.scale.set(.4 * scale, .011, .29 * scale)
      }
      model.indicator.scale.setScalar(scale)
      model.hp.scale.x = .45 * enemy.hp / enemy.maxHp
      model.hp.position.x = (model.hp.scale.x - .45) / 2
      model.body.material = material(hit ? '#fff3ba' : enemy.slow ? '#74cbdf' : robotShell(enemy), !hit)
    }
    const defenders = towerSoldierPictures(config, frame)
    for (const [pad, model] of soldiers) {
      if (defenders.some(({ soldier }) => soldier.pad === pad)) continue
      world.remove(model.root)
      soldiers.delete(pad)
    }
    for (const { soldier, pos, scale } of defenders) {
      const model = soldiers.get(soldier.pad) ?? buildSoldier()
      soldiers.set(soldier.pad, model)
      model.root.position.set(pos.x, .09, pos.y)
      model.root.scale.setScalar(scale)
      model.hp.scale.x = .29 * soldier.hp / soldier.maxHp
      model.hp.position.x = (model.hp.scale.x - .29) / 2
    }
    const marks = towerFireEffects(config, volley, amount)
    for (let i = marks.length; i < effects.length; i++) effects[i].visible = false
    for (const [i, mark] of marks.entries()) {
      let mesh = effects[i]
      if (!mesh) {
        mesh = new THREE.Mesh(shapes.drum, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
        effects.push(mesh)
        world.add(mesh)
      }
      mesh.visible = mark.opacity > 0
      mesh.material.color.set(mark.color)
      mesh.material.opacity = mark.opacity
      mesh.renderOrder = i + 1
      if (mark.kind === 'beam') {
        mesh.geometry = shapes.drum
        a.set(mark.a.x, mark.a.height, mark.a.y)
        b.set(mark.b.x, mark.b.height, mark.b.y)
        d.subVectors(b, a)
        mesh.position.copy(a).lerp(b, .5)
        mesh.scale.set(mark.width, d.length(), mark.width)
        mesh.quaternion.setFromUnitVectors(up, d.normalize())
      } else {
        mesh.geometry = mark.kind === 'ring' ? shapes.ripple : shapes.sphere
        mesh.quaternion.identity()
        mesh.position.set(mark.at.x, mark.at.height, mark.at.y)
        mesh.scale.setScalar(mark.radius * 2)
      }
    }
    gl.render(world, camera)
  }
  let width = 1, height = 1
  function resize(w: number, h: number, ratio: number) {
    width = w
    height = h
    gl.setPixelRatio(ratio)
    gl.setSize(w, h, false)
    let extentX = 0, extentY = 0
    const top = config.routes?.length ? 1.48 : 1
    for (const x of [-.66, config.width - .34]) for (const z of [-.99, config.height - .34]) for (const y of [-.60, top]) {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse)
      extentX = Math.max(extentX, Math.abs(v.x))
      extentY = Math.max(extentY, Math.abs(v.y))
    }
    const half = Math.max(extentY, extentX * h / w) * 1.03
    camera.top = half
    camera.bottom = -half
    camera.right = half * w / h
    camera.left = -camera.right
    camera.updateProjectionMatrix()
  }
  return { resize, paint,
    ambient(time: number, render: boolean) {
      for (const { core, cage } of cores) {
        core.rotation.y = time * .55
        core.position.y = .84 + .045 * Math.sin(time * 1.62)
        cage.rotation.y = -time * .67
      }
      if (render) gl.render(world, camera)
    },
    project(pad: Position, elevation = .27) {
      const v = new THREE.Vector3(pad.x, elevation, pad.y).project(camera)
      return { x: (v.x + 1) * width / 2, y: (1 - v.y) * height / 2 }
    },
    dispose() {
      rangeMaterial.dispose()
      rangeGeometry.dispose()
      effects.forEach(mesh => mesh.material.dispose())
      routePlacards.forEach(mat => { mat.map?.dispose(); mat.dispose() })
      instances.forEach(instance => instance.dispose())
      Object.values(shapes).forEach(g => g.dispose())
      materials.forEach(m => m.dispose())
      gl.dispose()
      gl.forceContextLoss()
    },
  }
}
