import * as THREE from 'three'
import type { RunnerState } from '../shared/runner'
import { RUNNER_TICK_MS } from '../shared/runnerTiming'
import type { RunnerTrack } from '../shared/types'
import type { RunnerPicture } from './runnerArt'
import { createRunnerTrack, laneX } from './runner3dTrack'
import { createStationModels } from './station3d/models'
import { createRunnerPanorama, createRunnerWater } from './runner3dScenery'

export function createRunner3D(canvas: HTMLCanvasElement, track: RunnerTrack) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  try {
    return makeCourseView(gl, track)
  } catch (error) {
    gl.dispose()
    gl.forceContextLoss()
    throw error
  }
}

function makeCourseView(gl: THREE.WebGLRenderer, track: RunnerTrack) {
  gl.toneMapping = THREE.ACESFilmicToneMapping
  gl.toneMappingExposure = 1.06
  const vertical = track.orientation === 'vertical'
  const setting = track.setting ?? 'harbor'
  const scene = new THREE.Scene()
  const sky = createRunnerPanorama(setting)
  scene.background = sky
  const water = createRunnerWater(setting, track.length)
  scene.add(water.mesh)
  const haze = setting === 'observatory' ? 0x778ca8 : setting === 'alpine' ? 0xabccc3 : 0xe1c2b3
  scene.fog = new THREE.Fog(haze, vertical ? 260 : 450, vertical ? 840 : 880)
  scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x88999f, 1.4))
  const sun = new THREE.DirectionalLight(setting === 'observatory' ? 0xffe8cf : 0xffddb0, 2.75)
  sun.position.set(140, 220, 145)
  scene.add(sun)
  const fill = new THREE.DirectionalLight(0x86e3ff, 1.35)
  fill.position.set(-120, 90, 80)
  scene.add(fill)

  const side = new THREE.OrthographicCamera(-210, 210, 88, -88, 1, 1600)
  const chase = new THREE.PerspectiveCamera(47, 1, 2, 1600)
  const camera = vertical ? chase : side
  scene.add(camera)
  const models = createStationModels()
  const course = createRunnerTrack(scene, track, models)
  const bot = models.robot()
  const shadowBot = models.robot()
  const hologram = new THREE.MeshBasicMaterial({ color: 0xc3abff, transparent: true, opacity: .48,
    depthWrite: false, toneMapped: false })
  shadowBot.traverse(child => {
    if (child instanceof THREE.Mesh) child.material = hologram
  })
  scene.add(bot, shadowBot)
  const disk = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2)
  const shade = new THREE.MeshBasicMaterial({ color: 0x182b3d, transparent: true, opacity: .46, depthWrite: false })
  const contact = new THREE.Mesh(disk, shade)
  scene.add(contact)
  const ring = new THREE.RingGeometry(.83, 1, 32).rotateX(-Math.PI / 2)
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xc2a0ff, transparent: true, opacity: .86,
    depthWrite: false, toneMapped: false, side: THREE.DoubleSide })
  const halo = new THREE.Mesh(ring, haloMaterial)
  scene.add(halo)
  const arrowShape = new THREE.Shape()
  arrowShape.moveTo(0, 1)
  arrowShape.lineTo(-.85, -.55)
  arrowShape.lineTo(0, -.12)
  arrowShape.lineTo(.85, -.55)
  arrowShape.closePath()
  const arrowGeometry = new THREE.ShapeGeometry(arrowShape)
  const arrowMaterial = new THREE.MeshBasicMaterial({ color: 0xdac5ff, depthTest: false, depthWrite: false,
    toneMapped: false, fog: false })
  const ghostArrow = new THREE.Mesh(arrowGeometry, arrowMaterial)
  ghostArrow.renderOrder = 3
  camera.add(ghostArrow)
  const flashMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false,
    side: THREE.DoubleSide })
  const flash = new THREE.Mesh(ring, flashMaterial)
  scene.add(flash)

  const streakGeometry = new THREE.IcosahedronGeometry(1)
  const streakMaterial = new THREE.MeshBasicMaterial({ color: 0x92f8dc, transparent: true, opacity: .8, depthWrite: false })
  const streaks = new THREE.InstancedMesh(streakGeometry, streakMaterial, 4)
  const streakPose = new THREE.Object3D()
  streaks.frustumCulled = false
  scene.add(streaks)

  const tube = new THREE.CylinderGeometry(.95, .95, 1, 7)
  const bead = new THREE.SphereGeometry(2.1, 8, 6)
  const probes = Array.from({ length: 3 }, () => {
    const material = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false })
    const shaft = new THREE.Mesh(tube, material), tip = new THREE.Mesh(bead, material)
    shaft.renderOrder = tip.renderOrder = 2
    scene.add(shaft, tip)
    return { shaft, tip, material }
  })
  const a = new THREE.Vector3(), b = new THREE.Vector3(), delta = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
  let viewWidth = 400, chaseDistance = 188, overlayWidth = 1, overlayHeight = 1

  function resize(width: number, height: number, ratio: number) {
    gl.setPixelRatio(Math.min(ratio, 1.6))
    gl.setSize(width, height, false)
    const aspect = width / Math.max(height, 1)
    // Preserve nearly two seconds of approach on phones. The taller framing makes
    // room for the jump arc, open trestles and skyline without shrinking the rider.
    viewWidth = THREE.MathUtils.clamp(width / 1.62, 374, 780)
    const h = viewWidth / aspect
    side.left = -viewWidth / 2
    side.right = viewWidth / 2
    side.top = h / 2
    side.bottom = -h / 2
    side.updateProjectionMatrix()
    chase.aspect = aspect
    chaseDistance = Math.max(178, 116 / aspect)
    chase.updateProjectionMatrix()
    // The chase camera tilts down towards the water. Keep the sky above the
    // horizon instead of showing the moon directly below a missing lane.
    sky.repeat.y = vertical ? .39 : 1
    sky.repeat.x = aspect * 768 / 2048 * sky.repeat.y
    overlayHeight = vertical ? 16 * Math.tan(THREE.MathUtils.degToRad(chase.fov / 2)) : h
    overlayWidth = overlayHeight * aspect
    ghostArrow.scale.setScalar(overlayHeight * 8 / height)
  }

  function rider(object: THREE.Group, state: RunnerState, prior: RunnerState | undefined, amount: number, ghost: boolean, idleTime = 0) {
    const before = prior ?? state
    const distance = THREE.MathUtils.lerp(before.x, state.x, amount)
    const lane = THREE.MathUtils.lerp(before.lanePosition, state.lanePosition, amount)
    const y = THREE.MathUtils.lerp(before.y, state.y, amount)
    const tick = THREE.MathUtils.lerp(before.tick, state.tick, amount)
    const crouch = THREE.MathUtils.lerp(Number(before.slideTicks > 0), Number(state.slideTicks > 0), amount)
    const active = state.tick > 0 && state.status === 'running'
    models.pose(object, active ? 'walk' : state.status === 'finished' ? 'wave' : 'idle', tick * RUNNER_TICK_MS / 780 + idleTime)
    const rig = models.robotRig(object)!
    if (crouch) {
      rig.spine.rotation.x = .34 * crouch
      for (const leg of rig.legs) leg.rotation.x = -.85 * crouch
      rig.head.rotation.x = -.23 * crouch
    } else if (y > 0) {
      const lift = Math.min(1, y / 20)
      rig.arms.forEach((arm, index) => { arm.rotation.z += (index ? 1 : -1) * lift * .55 })
      rig.legs[0].rotation.x = -.55 * lift
      rig.legs[1].rotation.x = .45 * lift
    }
    // Give the translucent runner a distinct silhouette even when times are identical.
    const lateral = vertical ? laneX(lane) : 0
    object.position.set(lateral + (ghost ? (vertical ? -6 : -9) : 0), y + (ghost ? 1.5 : 0), -distance)
    const lean = vertical ? THREE.MathUtils.clamp(state.lane - lane, -.75, .75) : 0
    object.rotation.set(0, vertical ? Math.PI - lean * .42 : 2.30, lean * .19, 'YXZ')
    object.scale.set(32, 32 * (1 - .61 * crouch), 32 * (1 + .13 * crouch))
    return { distance, lateral, y, tick }
  }

  function paint(picture: RunnerPicture, amount: number, idleTime = 0) {
    const { state, previous, ghost, rays } = picture
    const { distance, lateral, y, tick } = rider(bot, state, previous, amount, false, state.tick === 0 ? idleTime : 0)
    models.setRobotDamaged(bot, state.hits > 0)
    streaks.visible = !rays && state.status === 'running' && (state.jumpTick > 0 || state.slideTicks > 0 || state.shiftTicks > 0)
    if (streaks.visible) {
      streakMaterial.color.setHex(state.slideTicks ? 0xffd798 : 0x92f8dc)
      for (let i = 0; i < streaks.count; i++) {
        const age = (tick / 7 + i * .23) % 1
        const foot = i % 2 === 0 ? -4 : 4
        streakPose.position.set(lateral + foot, y + 4 + (i % 2) * 3 - age * 2, -distance + 5 + age * 17)
        streakPose.scale.set(.7, .9, (1 - age) * 3.6 + .25)
        streakPose.updateMatrix()
        streaks.setMatrixAt(i, streakPose.matrix)
      }
      streaks.instanceMatrix.needsUpdate = true
    }
    sky.offset.x = 610 / 2048 - sky.repeat.x * .69 + (vertical ? 0 : distance / 17_500)
    course.animate(tick + idleTime * 1000 / RUNNER_TICK_MS, vertical ? 0 : distance * .42)
    if (vertical) {
      chase.position.set(0, chaseDistance * .87, -distance + chaseDistance * .73)
      chase.lookAt(0, 2, -distance - 115)
    } else {
      const center = distance + viewWidth * .28
      const height = 9 + side.top * .285
      side.position.set(365, height + 86, -center + 52)
      side.lookAt(0, height, -center)
    }
    const overGap = (o: { kind: string; x: number; width: number }) => o.kind === 'gap' && distance >= o.x && distance < o.x + o.width
    contact.visible = !(vertical ? track.obstacles.some(o => overGap(o) && Math.abs(laneX(o.lane) - lateral) < 23)
      : track.obstacles.some(overGap))
    contact.position.set(lateral, .47, -distance)
    const spread = 1 - Math.min(.4, y / 155)
    contact.scale.set(12 * spread, 1, 9 * spread)
    shadowBot.visible = halo.visible = Boolean(ghost)
    ghostArrow.visible = false
    if (ghost) {
      rider(shadowBot, ghost, picture.previousGhost, amount, true)
      halo.position.copy(shadowBot.position)
      halo.position.y += 1
      halo.scale.set(14, 1, 14)
      camera.updateMatrixWorld()
      b.copy(shadowBot.position)
      b.y += 16
      b.project(camera)
      ghostArrow.visible = Math.abs(b.x) > 1 || Math.abs(b.y) > 1 || b.z > 1 || b.z < -1
      if (ghostArrow.visible) {
        const forward = ghost.x > distance
        const u = vertical ? THREE.MathUtils.clamp(b.x, -.85, .85) : forward ? .94 : -.94
        const v = !vertical ? THREE.MathUtils.clamp(b.y, -.78, .78) : forward ? .88 : -.88
        ghostArrow.position.set(u * overlayWidth / 2, v * overlayHeight / 2, -8)
        ghostArrow.rotation.z = vertical ? (forward ? 0 : Math.PI) : (forward ? -Math.PI / 2 : Math.PI / 2)
      }
    }
    const collected = picture.collectedAt ?? -Infinity, hit = picture.collisionAt ?? -Infinity
    const since = tick - Math.max(collected, hit)
    flash.visible = since >= 0 && since < 10
    if (flash.visible) {
      const radius = 10 + since * 2.4
      flash.position.set(lateral, y + 1.7, -distance)
      flash.scale.set(radius, 1, radius)
      flashMaterial.opacity = 1 - since / 10
      flashMaterial.color.setHex(hit >= collected ? 0xff8467 : 0xffdf71)
    }
    course.cells.forEach((cell, index) => {
      cell.visible = !state.cells.includes(index)
      cell.rotation.y = (vertical ? .1 : 1.25) + Math.sin(tick * .10 + index * .7) * .44
    })
    for (const [i, probe] of probes.entries()) {
      const ray = rays?.[i]
      probe.shaft.visible = probe.tip.visible = Boolean(ray)
      if (!ray) continue
      if (vertical) {
        a.set(laneX(ray.y1), 8, -ray.x1)
        b.set(laneX(ray.y2), 8, -ray.x2)
      } else {
        a.set(11, ray.y1, -ray.x1)
        b.set(11, ray.y2, -ray.x2)
      }
      delta.subVectors(b, a)
      probe.material.color.setHex(ray.hit === 'floor' ? 0x84ffe0 : ray.hit || ray.sensor === 'floor_ahead' ? 0xff926c : 0x90edff)
      probe.tip.position.copy(b)
      probe.shaft.position.copy(a).lerp(b, .5)
      const length = delta.length()
      probe.shaft.scale.set(1, length, 1)
      if (length > 0) probe.shaft.quaternion.setFromUnitVectors(up, delta.divideScalar(length))
    }
    gl.render(scene, camera)
  }
  function dispose() {
    course.dispose()
    water.dispose()
    models.dispose()
    sky.dispose()
    for (const resource of [hologram, disk, shade, ring, haloMaterial, arrowGeometry, arrowMaterial,
      flashMaterial, tube, bead]) resource.dispose()
    for (const probe of probes) probe.material.dispose()
    scene.clear()
    streaks.dispose()
    streakMaterial.dispose()
    streakGeometry.dispose()
    gl.dispose()
    gl.forceContextLoss()
  }
  return { resize, paint, dispose }
}
