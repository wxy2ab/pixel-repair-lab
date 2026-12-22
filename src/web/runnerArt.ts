import { RUNNER_GEOMETRY, type RunnerFrame, type RunnerState, type RunnerSensors } from '../shared/runner'
import type { RunnerTrack, VerticalRunnerTrack } from '../shared/types'
import { paintPanorama } from './runnerScenery'

type Pen = CanvasRenderingContext2D
type Rays = RunnerSensors['rays']
export type PlaceRunnerEffect = (xFraction: number, yFraction: number, size: number) => void
export type RunnerFeedback = { effect: 'impact' | 'pickup'; tick: number; startedAt: number }
export type RunnerPicture = {
  track: RunnerTrack; state: RunnerState; previous?: RunnerState; ghost?: RunnerState; previousGhost?: RunnerState
  rays?: Rays; feedback?: RunnerFeedback; frames?: readonly RunnerFrame[]
}

const fraction = (value: number) => value - Math.floor(value)
const noise = (i: number) => fraction(Math.sin(i * 19.27 + 5.9) * 7143.682)
const blend = (before: number, after: number, amount: number) => before + (after - before) * amount

function rect(p: Pen, color: string, x: number, y: number, w: number, h: number) {
  p.fillStyle = color
  p.fillRect(x, y, w, h)
}
function panel(p: Pen, color: string, x: number, y: number, w: number, h: number, r: number) {
  p.fillStyle = color
  p.beginPath()
  p.roundRect(x, y, w, h, r)
  p.fill()
}
function stroke(p: Pen, color: string, width: number, points: number[][]) {
  p.beginPath()
  points.forEach(([x, y], index) => index ? p.lineTo(x, y) : p.moveTo(x, y))
  p.lineWidth = width
  p.strokeStyle = color
  p.stroke()
}
function dot(p: Pen, color: string, x: number, y: number, r: number) {
  p.fillStyle = color
  p.beginPath()
  p.arc(x, y, r, 0, Math.PI * 2)
  p.fill()
}

function skyline(p: Pen, x: number, w: number, h: number, floor: number) {
  const sky = p.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#152440')
  sky.addColorStop(.5, '#405477')
  sky.addColorStop(1, '#ef9e77')
  p.fillStyle = sky
  p.fillRect(0, 0, w, h)
  const sunX = w * .77 - Math.sin(x / 1700) * w * .045
  const sunY = floor * .54
  const radius = Math.min(22, h * .12)
  const glow = p.createRadialGradient(sunX, sunY, 0, sunX, sunY, radius * 4.5)
  glow.addColorStop(0, '#ffcc9a88')
  glow.addColorStop(1, '#ffab8c00')
  p.fillStyle = glow
  p.fillRect(sunX - radius * 5, sunY - radius * 5, radius * 10, radius * 10)
  dot(p, '#ffd4a9', sunX, sunY, radius)
  for (let j = 0; j < 2; j++) {
    const step = j === 0 ? 48 : 73
    const shift = x * (j === 0 ? .075 : .21)
    const col = j === 0 ? '#414e70' : '#283c58'
    const base = floor + (j === 0 ? -7 : 21)
    const first = Math.floor(shift / step) - 1
    for (let i = first; i <= first + w / step + 2; i++) {
      const bx = i * step - shift
      const height = Math.min(floor * .51, 10 + noise(i + j * 99) * floor * .42)
      const by = base - height
      const bw = step * (.48 + noise(i + j + 2) * .41)
      rect(p, col, bx, by, bw, height + 70)
      rect(p, col, bx + 4, by - 4, bw * .35, 4)
      if (noise(i - 7) > .7) {
        stroke(p, col, 1.4, [[bx + 7, by], [bx + 7, by - 15]])
        dot(p, '#efb19c', bx + 7, by - 15, 1)
      }
      for (let k = 5; k < bw - 4; k += 9) {
        rect(p, noise(i + k) > .58 ? '#e6aa86' : '#667491', bx + k, by + 5, 3.4, 2.2)
      }
    }
  }
  // The overhead power line travels with the city, behind the interactive track.
  const span = 198
  const move = x * .35
  const first = Math.floor(move / span) - 1
  p.strokeStyle = '#263c56'
  p.lineWidth = 1.4
  for (let i = first; i < first + w / span + 3; i++) {
    const left = i * span - move
    const top = floor * .33
    p.beginPath()
    p.moveTo(left, top)
    p.quadraticCurveTo(left + span / 2, top + 29, left + span, top)
    p.stroke()
    stroke(p, '#263c56', 3, [[left, top - 4], [left, floor]])
    rect(p, '#314c67', left - 5, top - 3, 10, 3)
  }
}

function catwalk(p: Pen, x: number, end: number, floor: number, bottom: number, camera: number) {
  if (end <= x) return
  const left = x - camera
  const w = end - x
  p.save()
  p.beginPath()
  p.rect(left, floor, w, bottom - floor)
  p.clip()
  // Draw open steel spans. The scenery remains visible through them and across a broken span.
  for (let mark = Math.floor(x / 96) * 96; mark < end; mark += 96) {
    const mx = mark - camera
    stroke(p, '#263d4c', 7, [[mx, floor + 11], [mx + 24, floor + 34], [mx + 48, floor + 11], [mx + 72, floor + 34], [mx + 96, floor + 11]])
    stroke(p, '#648083', 2, [[mx, floor + 10], [mx + 24, floor + 33], [mx + 48, floor + 10], [mx + 72, floor + 33], [mx + 96, floor + 10]])
    if (mark % 192 === 0) {
      rect(p, '#29404c', mx - 5, floor + 25, 12, bottom - floor)
      rect(p, '#637a79', mx - 5, floor + 26, 3, bottom - floor)
      panel(p, '#3e5962', mx - 10, floor + 30, 22, 7, 2)
    }
  }
  rect(p, '#304652', left, floor + 33, w, 3)
  rect(p, '#223846', left, floor, w, 12)
  rect(p, '#577074', left, floor + 2, w, 4)
  rect(p, '#d9e3c9', left, floor, w, 2.3)
  for (let mark = Math.floor(x / 44) * 44; mark < end; mark += 44) {
    const mx = mark - camera
    rect(p, '#f6bd68', mx, floor + 6.5, 15, 2.3)
    dot(p, '#91a5a2', mx + 30, floor + 7, 1.2)
  }
  p.restore()
}

function cell(p: Pen, x: number, y: number, tick: number) {
  p.save()
  p.translate(x, y)
  const pulse = .5 + .5 * Math.sin(tick * .18 + x * .008)
  dot(p, 'rgba(255, 215, 101,' + (.09 + pulse * .06) + ')', 0, 0, 13)
  p.rotate(-.18)
  panel(p, '#273b45', -6.8, -8.9, 13.6, 18, 2.6)
  panel(p, '#ffd459', -4.8, -7.1, 9.6, 14.3, 1.8)
  rect(p, '#3e4a43', -3.3, -11, 6.6, 3.4)
  rect(p, '#fff2ba', -2.2, -10, 4.4, 1.7)
  rect(p, '#fff0ae', -4, -6, 1.2, 10)
  stroke(p, '#804621', 1.8, [[1.1, -4.7], [-1.9, .4], [1.6, .4], [-1.1, 4.9]])
  p.restore()
}

function restingPose(seconds: number) {
  const lift = (1 - Math.cos(seconds * Math.PI * 2 / 3.6)) * .8
  const blink = Math.max(0, 1 - Math.abs(seconds % 4.8 - 3.2) / .18)
  return { lift, eyes: 1 - blink * .82 }
}

// Only this small patch changes while the child is at the starting line.
function paintPlayer(p: Pen, x: number, y: number, idle: boolean, draw: (seconds: number) => void) {
  let redraw: typeof draw | undefined
  if (idle) {
    const matrix = p.getTransform()
    const left = Math.floor((x - 20) * matrix.a + matrix.e)
    const top = Math.floor((y - 44) * matrix.d + matrix.f)
    const background = document.createElement('canvas')
    background.width = Math.ceil((x + 20) * matrix.a + matrix.e) - left
    background.height = Math.ceil((y + 23) * matrix.d + matrix.f) - top
    const patch = background.getContext('2d')
    if (patch) {
      patch.drawImage(p.canvas, left, top, background.width, background.height, 0, 0, background.width, background.height)
      redraw = seconds => {
        p.save()
        p.resetTransform()
        p.drawImage(background, left, top)
        p.setTransform(matrix)
        draw(seconds)
        p.restore()
      }
    }
  }
  draw(0)
  return redraw
}

function robot(p: Pen, x: number, feet: number, state: RunnerState, tick: number, ghost: boolean, idleSeconds = 0) {
  const sliding = state.slideTicks > 0
  const airborne = state.y > 0
  const stride = airborne || sliding ? 0 : Math.sin(tick * .82) * 3.6
  const bob = airborne || sliding ? 0 : -Math.abs(stride) * .33
  p.save()
  p.translate(x, feet)
  if (ghost) { p.globalAlpha = .65; p.translate(0, -3) }
  const shell = ghost ? '#c6aeff' : '#89e9a0'
  const shadow = ghost ? '#645482' : '#35747b'
  const light = ghost ? '#f1e7ff' : '#e5ffe0'
  const dark = ghost ? '#504169' : '#173a48'
  p.lineCap = 'round'
  p.lineJoin = 'round'
  if (sliding) {
    stroke(p, light, 2, [[-9, -1], [6, -1], [10, -3]])
    panel(p, shadow, -9, -9, 15, 6, 2.4)
    panel(p, shell, -1, -14, 13, 10.5, 3.2)
    panel(p, dark, 3, -12, 9, 5, 1.8)
    rect(p, light, 8, -11, 2.3, 2.3)
    stroke(p, shell, 1.9, [[2, -13], [-2, -17], [-5, -17]])
    stroke(p, ghost ? '#daceff' : '#f3c878', 1.4, [[-11, -1], [-18, 0]])
  } else {
    p.translate(0, bob)
    const back = airborne ? -5 : -stride
    const front = airborne ? 3.8 : stride
    stroke(p, shadow, 3.2, [[-3.7, -10], [-4.5 + back, -5], [-4 + back, -2.3]])
    stroke(p, light, 2.9, [[-4.5 + back, -2.3], [-1 + back, -2.3]])
    stroke(p, shell, 3.6, [[2.5, -10], [3.3 + front, -6], [3 + front, -2]])
    stroke(p, light, 3.1, [[2.7 + front, -2], [6.4 + front, -2]])
    const pose = restingPose(idleSeconds)
    p.translate(0, -pose.lift)
    panel(p, shadow, -7.4, -21, 12.8, 11.8, 3)
    panel(p, shell, -4.8, -21, 10.8, 9.3, 2.6)
    rect(p, light, -.5, -18.4, 4, 2)
    stroke(p, shadow, 3.2, [[-6, -19], [-8.8, -15], [-9.4 - front * .45, -16]])
    stroke(p, light, 3, [[3.5, -18.7], [6 + front * .5, -15.5], [8.2 + front * .55, -17.1]])
    panel(p, dark, -9.3, -32.2, 19.2, 13.1, 3.9)
    panel(p, shell, -8.7, -33, 18.4, 12, 3.7)
    panel(p, dark, -3.8, -30.7, 12.6, 6.9, 2.1)
    const eyeY = -29.1 + (1 - pose.eyes) * 1.7
    rect(p, light, .2, eyeY, 2.1, 3.4 * pose.eyes)
    rect(p, light, 5.1, eyeY, 2, 3.4 * pose.eyes)
    stroke(p, shell, 1.8, [[-1.8, -32.5], [-3, -36.7]])
    p.fillStyle = light
    p.beginPath()
    p.ellipse(-4.4, -37.3, 3.4, 1.6, .38, 0, Math.PI * 2)
    p.fill()
    p.fillStyle = shell
    p.beginPath()
    p.ellipse(-.7, -37.2, 2.8, 1.6, -.45, 0, Math.PI * 2)
    p.fill()
  }
  if (ghost) {
    stroke(p, '#efe1ff', 1.4, [[-3, -44], [0, -41], [3, -44]])
  }
  p.restore()
}

// Sample just the visible tail of the lap. Fractional ticks keep the leading end
// on the boots even when a frame spans several physics steps or a lane change.
function paintWake(p: Pen, { track, frames, state }: RunnerPicture, time: number,
  project: (s: RunnerState) => [number, number]) {
  if (!frames?.length || !state.tick) return
  const vertical = track.orientation === 'vertical'
  p.save()
  p.lineCap = 'round'
  const end = Math.min(state.tick, frames.length, Math.ceil(time))
  for (let i = Math.max(0, Math.floor(time) - 8); i < end; i++) {
    const { before, after, collision, executed } = frames[i]
    const age = time - after.tick
    const [x, y] = project(after)
    const [px, py] = project(before)
    const slide = before.slideTicks > 0 || after.slideTicks > 0
    const boost = slide || before.y || after.y || before.shiftTicks || after.shiftTicks
    const fade = 1 - Math.max(age, 0) / (boost ? 8 : 5)
    if (fade > 0 && !collision && !after.slowTicks) {
      const t = Math.min(1, time - before.tick)
      const dx = vertical ? 6 : -7, dy = vertical ? 11 : slide ? -1 : -3
      p.beginPath()
      p.moveTo(px + dx, py + dy)
      p.lineTo(blend(px, x, t) + dx, blend(py, y, t) + dy)
      if (vertical) {
        p.moveTo(px - dx, py + dy)
        p.lineTo(blend(px, x, t) - dx, blend(py, y, t) + dy)
      }
      p.globalAlpha = fade * (boost ? .65 : .3)
      p.lineWidth = fade * (boost ? 6 : 3)
      p.strokeStyle = slide ? '#ff8528' : '#1cd7fa'
      p.stroke()
      p.globalAlpha = fade * (boost ? 1 : .62)
      p.lineWidth = fade * (boost ? 2.4 : 1.3)
      p.strokeStyle = slide ? '#fff395' : '#bdfff0'
      p.stroke()
      if (boost && age >= 0) {
        const lift = age * (.6 + noise(i) * 2) * fade
        const sx = vertical ? x + (i % 2 ? -1 : 1) * (8 + age * 1.7) : x - 9 - age * 2
        const sy = vertical ? y + 12 + age * 2 : y + dy - lift
        rect(p, slide ? '#ffcf5c' : '#6dfff1', sx, sy, vertical ? 1.8 : 3.5, vertical ? 4 : 1.6)
      }
    }
    // The departure flash stays where the jump began. A missed landing over
    // open water must never leave a contact ripple.
    const takeoff = executed === 'jump'
    const t = (time - (takeoff ? before.tick : after.tick)) / 6
    if ((takeoff || (before.y && !after.y && !collision)) && t >= 0 && t < 1) {
      p.globalAlpha = (1 - t) * .85
      p.strokeStyle = '#abfff4'
      p.lineWidth = 2 - t
      p.beginPath()
      p.ellipse(takeoff ? px : x, takeoff ? py : y, 8 + t * 17, 1 + t * 3, 0, 0, Math.PI * 2)
      p.stroke()
    }
  }
  const progress = (time - state.tick) / 18
  if (state.status === 'finished' && progress >= 0 && progress < 1) {
    const [x, y] = project(state)
    p.globalAlpha = Math.min(1, (1 - progress) * 3)
    for (let i = 0; i < 28; i++) {
      const u = (i % 2 ? 1 : -1) * (9 + (12 + noise(i) * 72) * progress)
      const v = (vertical ? 0 : 18) + (70 + noise(i + 23) * 148) * progress - 155 * progress ** 2
      const color = i % 3 === 0 ? '#ffe773' : i % 3 === 1 ? '#77fff2' : '#ff9494'
      rect(p, color, x + u, y - v, 3 * Math.cos(i + progress * 12), 4)
    }
  }
  p.restore()
}

export function paintRunner(p: Pen, width: number, height: number, picture: RunnerPicture, amount: number,
  background?: HTMLImageElement, idle = false, placeEffect?: PlaceRunnerEffect, fxTime?: number) {
  const { state, track, previous, ghost, previousGhost, rays } = picture
  if (track.orientation === 'vertical') {
    return paintLaneTrack(p, width, height, picture, track, amount, idle, placeEffect, fxTime)
  }
  const robotX = blend(previous?.x ?? state.x, state.x, amount)
  const robotY = blend(previous?.y ?? state.y, state.y, amount)
  const tick = blend(previous?.tick ?? state.tick, state.tick, amount)
  // Keep at least 285 world units ahead on phones, independent of viewport aspect.
  const worldW = Math.max(356, Math.min(900, width / 1.21))
  const scale = width / worldW
  const worldH = height / scale
  const floor = worldH * .72
  const camera = robotX - Math.min(worldW * .17, 112)
  p.save()
  p.scale(scale, scale)
  if (background?.complete && background.naturalWidth > 0) {
    paintPanorama(p, background, robotX, worldW, worldH)
    // Separate the moving silhouettes from the illustrated shoreline at their height.
    const haze = p.createLinearGradient(0, floor - 135, 0, floor + 32)
    haze.addColorStop(0, '#44637b00')
    haze.addColorStop(.65, '#425e7491')
    haze.addColorStop(1, '#314c6250')
    p.fillStyle = haze
    p.fillRect(0, floor - 135, worldW, worldH - floor + 135)
  } else {
    skyline(p, robotX, worldW, worldH, floor)
  }
  // On a phone widen the visible separation between a slide and a jump without losing any look-ahead.
  const heightScale = Math.max(1, Math.min(1.35, 1.18 / scale, floor / 120))
  p.translate(0, floor * (1 - heightScale))
  p.scale(1, heightScale)
  const left = Math.floor(camera) - 6
  const right = camera + worldW + 7
  const trackObstacles = track.obstacles.filter(o => o.x + o.width >= left && o.x <= right)
  let from = left
  for (const gap of trackObstacles.filter(o => o.kind === 'gap').sort((a, b) => a.x - b.x)) {
    catwalk(p, from, gap.x, floor, worldH, camera)
    from = Math.max(from, gap.x + gap.width)
    stroke(p, '#ef9a61', 2.5, [[gap.x - camera - 4, floor + 4], [gap.x - camera - 1, floor + 1]])
    stroke(p, '#ef9a61', 2.5, [[gap.x + gap.width - camera + 1, floor + 4], [gap.x + gap.width - camera + 4, floor + 1]])
  }
  catwalk(p, from, right, floor, worldH, camera)
  p.lineJoin = 'round'
  for (const obstacle of trackObstacles) {
    const x = obstacle.x - camera, w = obstacle.width
    if (obstacle.kind === 'crate') {
      panel(p, '#392f3b', x, floor - 20, w, 20, Math.min(w / 2, 2))
      rect(p, '#ca623a', x + 1, floor - 18, w - 2, 15)
      rect(p, '#ffb65e', x + 1, floor - 19, w - 2, 3)
      rect(p, '#974731', x + 1, floor - 5, w - 2, 3)
      if (w > 12) {
        for (const brace of [x + w * .14, x + w * .79]) {
          rect(p, '#5a5050', brace, floor - 19, 2.8, 18)
          rect(p, '#f0cd9c', brace, floor - 18, 2.8, 2)
        }
        const middle = x + w * .5
        stroke(p, '#ffdc95', 1.8, [[middle - 3, floor - 9], [middle, floor - 12], [middle + 3, floor - 9]])
      }
    } else if (obstacle.kind === 'beam') {
      const top = floor - RUNNER_GEOMETRY.beamTop
      // A cantilever and two short chains attach the shutter to the back of the bridge.
      const mast = x + w * .65
      rect(p, '#586b70', mast + 8, top - 18, 5, RUNNER_GEOMETRY.beamTop - RUNNER_GEOMETRY.beamBottom + 8)
      stroke(p, '#849794', 3, [[mast + 10, top - 2], [x + 3, top - 17]])
      rect(p, '#435a63', x - 2, top - 19, w + 12, 4)
      for (const anchor of [.22, .76]) {
        rect(p, '#293f4b', x + w * anchor, top - 15, 2, 16)
      }
      rect(p, '#274654', x, top, w, RUNNER_GEOMETRY.beamTop - RUNNER_GEOMETRY.beamBottom)
      rect(p, '#7dbbb5', x, top, w, 3)
      for (let rib = top + 7; rib < floor - 26; rib += 7) rect(p, '#43566a', x + 1, rib, w - 2, 1.4)
      rect(p, '#fbcd78', x, floor - 23, w, 6)
      p.save()
      p.beginPath(); p.rect(x, floor - 23, w, 6); p.clip()
      for (let stripe = 1; stripe < w + 7; stripe += 10) {
        stroke(p, '#59453e', 4, [[x + stripe, floor - 24], [x + stripe - 5, floor - 16]])
      }
      p.restore()
      dot(p, '#ffab78', x + w / 2, top + 12, 2.2)
    }
  }
  const finish = track.length - camera
  if (finish <= worldW + 24) {
    rect(p, '#c4f3dc', finish - 1, floor - 66, 2.3, 66)
    for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) {
      rect(p, (row + col) % 2 ? '#234959' : '#d6ffe1', finish + col * 4, floor - 66 + row * 4, 4, 4)
    }
  }
  track.cells.forEach((item, i) => {
    if (!state.cells.includes(i) && item.x >= left && item.x <= right) cell(p, item.x - camera, floor - item.y, tick)
  })
  if (fxTime !== undefined) paintWake(p, picture, fxTime, s => [s.x - camera, floor - s.y])
  if (rays) for (const ray of rays) {
    const c = ray.sensor === 'floor_ahead' ? (ray.hit ? '#86ffe0' : '#ffaf83') : ray.hit ? '#ff998d' : '#8ce6fa'
    stroke(p, '#0c213b99', 3, [[ray.x1 - camera, floor - ray.y1], [ray.x2 - camera, floor - ray.y2]])
    p.setLineDash(ray.hit ? [] : [3, 3])
    stroke(p, c, 1.25, [[ray.x1 - camera, floor - ray.y1], [ray.x2 - camera, floor - ray.y2]])
    p.setLineDash([])
    dot(p, c, ray.x2 - camera, floor - ray.y2, 2.3)
  }
  if (ghost) {
    const gx = blend(previousGhost?.x ?? ghost.x, ghost.x, amount)
    const gy = blend(previousGhost?.y ?? ghost.y, ghost.y, amount)
    const ghostX = gx - camera
    if (ghostX >= 0 && ghostX <= worldW) {
      const tail = floor - gy - (ghost.slideTicks > 0 ? 6 : 14)
      stroke(p, '#d1b5ffbd', 2, [[ghostX - 26, tail], [ghostX - 11, tail]])
      stroke(p, '#c2a4fba8', 1.3, [[ghostX - 20, tail - 4], [ghostX - 9, tail - 4]])
      robot(p, ghostX, floor - gy, ghost, tick, true)
    } else {
      const side = ghostX < 0 ? 7 : worldW - 7
      const inward = ghostX < 0 ? 1 : -1
      stroke(p, '#dac9ff', 2, [[side + 5 * inward, floor - 15], [side, floor - 11], [side + 5 * inward, floor - 7]])
    }
  }
  const screenX = robotX - camera
  const onGap = trackObstacles.some(o => o.kind === 'gap' && robotX >= o.x && robotX < o.x + o.width)
  if (!onGap) {
    p.fillStyle = '#0c26365e'
    p.beginPath(); p.ellipse(screenX, floor + 1, Math.max(4, 10 - robotY * .09), 2, 0, 0, 2 * Math.PI); p.fill()
  }
  const feet = floor - robotY
  const redraw = paintPlayer(p, screenX, feet, idle, seconds => robot(p, screenX, feet, state, tick, false, seconds))
  const chest = robotY + (state.slideTicks ? 8 : 17)
  placeEffect?.(screenX / worldW, (floor - chest * heightScale) / worldH, 52 * scale)
  p.restore()
  return redraw
}

function laneRobot(p: Pen, x: number, y: number, lane: number, state: RunnerState, tick: number, ghost: boolean, idleSeconds = 0) {
  const shell = ghost ? '#c4a6ff' : '#91e6af'
  const light = ghost ? '#ecdcff' : '#d8ffe2'
  const shade = ghost ? '#61507d' : '#467c79'
  const stride = Math.sin(tick * .8) * 3
  p.save()
  p.translate(x, y)
  p.rotate(Math.max(-1, Math.min(1, state.lane - lane)) * .25)
  if (ghost) {
    p.globalAlpha = .68
    stroke(p, light, 2, [[-6, 23], [0, 18], [6, 23]])
    stroke(p, shell, 2, [[-5, 28], [0, 24], [5, 28]])
  }
  p.fillStyle = '#10223399'
  p.beginPath()
  p.ellipse(2, 4, 15, 16, 0, 0, Math.PI * 2)
  p.fill()
  for (const side of [-1, 1]) {
    panel(p, shade, side * 12 - 3, -3 + stride * side, 6, 11, 2)
    panel(p, light, side * 12 - 3, -3 + stride * side, 6, 3, 1)
    panel(p, shade, side * 5 - 3.5, 6 - stride * side, 7, 9, 2)
    rect(p, light, side * 5 - 2.5, 12 - stride * side, 5, 2)
  }
  const pose = restingPose(idleSeconds)
  p.translate(0, -pose.lift)
  panel(p, shade, -9, -8, 18, 19, 5)
  panel(p, shell, -10, -14, 20, 21, 5)
  panel(p, '#1a3c47', -8, -10, 16, 8, 2.5)
  const eyeY = -8 + (1 - pose.eyes) * 1.5
  rect(p, light, -5.5, eyeY, 3, 3 * pose.eyes)
  rect(p, light, 2.5, eyeY, 3, 3 * pose.eyes)
  stroke(p, shade, 1.7, [[0, 3], [-1.2, -1], [-3.5, -2]])
  for (const side of [-1, 1]) {
    p.fillStyle = side < 0 ? light : shell
    p.beginPath()
    p.ellipse(side * 2.2, .7, 3, 1.5, side * -.62, 0, Math.PI * 2)
    p.fill()
  }
  p.restore()
}

function paintLaneTrack(p: Pen, width: number, height: number, picture: RunnerPicture, track: VerticalRunnerTrack,
  amount: number, idle: boolean, placeEffect?: PlaceRunnerEffect, fxTime?: number) {
  const { state, previous, ghost, previousGhost, rays } = picture
  const x = blend(previous?.x ?? state.x, state.x, amount)
  const lane = blend(previous?.lanePosition ?? state.lanePosition, state.lanePosition, amount)
  const tick = blend(previous?.tick ?? state.tick, state.tick, amount)
  // Fit all three lanes and at least 320 units of approaching track, including on a narrow phone.
  const scale = Math.min(height / 420, width / 230, 1.45)
  const w = width / scale, h = height / scale
  const laneWidth = Math.min(145, w * .245)
  const roadLeft = w / 2 - laneWidth * 1.5, roadRight = w - roadLeft
  const laneX = (index: number) => w / 2 + (index - 1) * laneWidth
  const screenY = (distance: number) => h * .79 + x - distance
  const low = x - h * .21, high = x + h * .79
  p.save()
  p.scale(scale, scale)
  const night = track.setting === 'observatory'
  const alpine = track.setting === 'alpine'
  const siding = p.createLinearGradient(0, 0, w, 0)
  siding.addColorStop(0, night ? '#414b75' : alpine ? '#719594' : '#529e9c')
  siding.addColorStop(.5, night ? '#222940' : '#234653')
  siding.addColorStop(1, night ? '#46547a' : alpine ? '#587e74' : '#487f91')
  p.fillStyle = siding
  p.fillRect(0, 0, w, h)
  for (const side of [-1, 1]) {
    for (let row = Math.floor(low / 76) - 1; row <= Math.ceil(high / 76); row++) {
      const edge = side < 0 ? roadLeft : roadRight
      for (let col = 0; col * 68 < roadLeft; col++) {
        const seed = row * 17 + side * 23 + col * 7
        const cx = edge + side * (34 + col * 68 + noise(seed) * 17)
        const cy = screenY(row * 76 + noise(seed + 1) * 27)
        if (alpine) {
          // Clusters of conifers seen past the outside edge of the service deck.
          for (let crown = 0; crown < 3; crown++) {
            const px = cx + crown * 7, py = cy + crown % 2 * 8
            dot(p, '#385d60', px + 3, py + 4, 8)
            for (const [radius, color] of [[8, '#436f68'], [5, '#5b8477']] as const) {
              p.fillStyle = color
              p.beginPath()
              p.moveTo(px, py - radius * 1.6)
              p.lineTo(px + radius, py + radius * .65)
              p.lineTo(px - radius, py + radius * .65)
              p.closePath()
              p.fill()
            }
          }
        } else if (night) {
          p.save()
          p.translate(cx, cy)
          p.rotate(-.25)
          panel(p, '#303951', -16, -11, 35, 26, 2)
          rect(p, '#55688a', -18, -14, 34, 24)
          for (let panelX = -16; panelX < 14; panelX += 8) {
            for (let panelY = -12; panelY < 8; panelY += 7) rect(p, '#394c70', panelX, panelY, 7, 6)
          }
          p.restore()
        } else {
          const glint = Math.sin(tick * .035 + seed) * 2
          stroke(p, '#86bcb166', 1.3, [[cx - 10 + glint, cy], [cx - 1, cy - 1], [cx + 11 + glint, cy]])
          stroke(p, '#81c6bc66', 1, [[cx + 3, cy + 4], [cx + 11, cy + 4]])
          if (row % 3 === 0 && col === 0) {
            dot(p, '#316e78', cx, cy + 3, 6)
            dot(p, '#e2aa79', cx, cy, 5)
            dot(p, '#e7dbb8', cx - 1, cy - 1, 2.3)
          }
        }
      }
    }
  }
  // Service panels, fans and guide lamps scroll along the outside of the track.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? roadLeft : roadRight
    const center = edge + side * 25
    rect(p, '#132633', edge + (side < 0 ? -13 : 0), 0, 13, h)
    for (let n = Math.floor(low / 212); n <= Math.ceil(high / 212); n++) {
      const y = screenY(n * 212)
      panel(p, '#1b2b38', center - 18, y - 29, 36, 60, 3)
      panel(p, '#3b4c58', center - 16, y - 28, 32, 56, 2)
      if (n % 2 === 0) {
        dot(p, '#213240', center, y - 3, 12)
        p.save()
        p.translate(center, y - 3)
        p.rotate(tick * .035)
        for (let blade = 0; blade < 4; blade++) {
          stroke(p, '#566772', 3, [[2, 0], [8, 2]])
          p.rotate(Math.PI / 2)
        }
        p.restore()
      } else {
        for (let i = -17; i <= 18; i += 6) rect(p, '#253642', center - 11, y + i, 22, 2)
      }
      panel(p, '#91d6c8', edge + side * 8 - 1, y - 13, 2.5, 19, 1)
    }
  }
  rect(p, '#7b9698', roadLeft - 3, 0, laneWidth * 3 + 6, h)
  for (let i = 0; i < 3; i++) rect(p, i === 1 ? '#304b58' : '#2b4352', roadLeft + i * laneWidth, 0, laneWidth, h)
  for (let n = Math.floor(low / 62); n <= Math.ceil(high / 62); n++) {
    const y = screenY(n * 62)
    rect(p, '#243b47', roadLeft, y, laneWidth * 3, 1.3)
    for (const divider of [laneX(.5), laneX(1.5)]) rect(p, '#9cb3ae', divider - 1, y - 20, 2, 15)
    for (const edge of [roadLeft, roadRight - 4]) rect(p, '#82b4ab', edge + 1, y - 6, 2, 3)
  }
  for (const obstacle of track.obstacles) {
    if (obstacle.x > high || obstacle.x + obstacle.width < low) continue
    const cx = laneX(obstacle.lane), top = screenY(obstacle.x + obstacle.width)
    const boxWidth = laneWidth - 6, left = cx - boxWidth / 2
    if (obstacle.kind === 'gap') {
      rect(p, '#101823', left, top, boxWidth, obstacle.width)
      rect(p, '#463a3a', left, top, boxWidth, Math.min(obstacle.width, 6))
      rect(p, '#f59a67', left, top + obstacle.width - 2, boxWidth, 2)
      for (let mark = 2; mark < boxWidth - 7; mark += 12) {
        stroke(p, '#a66454', 2, [[left + mark, top + 1], [left + mark + 3, top + 4]])
      }
    } else {
      const inset = 3, d = obstacle.width
      panel(p, '#563f34', left + 1, top, boxWidth - 2, d, Math.min(2, d / 2))
      rect(p, '#c78652', left + inset, top + 2, boxWidth - inset * 2, Math.max(1, d - 5))
      if (d > 10) {
        stroke(p, '#8d583e', 2.5, [[left + 6, top + 5], [cx - 1, top + d - 5], [left + boxWidth - 6, top + 5]])
        stroke(p, '#ebb477', 1.2, [[left + 6, top + 4], [cx, top + d - 6], [left + boxWidth - 6, top + 4]])
      }
      for (const band of [left + boxWidth * .21, left + boxWidth * .77]) rect(p, '#795644', band, top, 3.5, d)
      rect(p, '#ffd392', left + 3, top + d - 3, boxWidth - 6, 1.6)
    }
  }
  const finish = screenY(track.length)
  if (finish > -12 && finish < h + 12) {
    for (let row = 0; row < 2; row++) for (let col = 0; col < 24; col++) {
      rect(p, (row + col) % 2 ? '#173541' : '#d1f4db', roadLeft + col * laneWidth / 8, finish - row * 5, laneWidth / 8, 5)
    }
  }
  track.cells.forEach((item, i) => {
    if (!state.cells.includes(i) && item.x > low - 12 && item.x < high + 12) cell(p, laneX(item.lane), screenY(item.x), tick)
  })
  if (fxTime !== undefined) paintWake(p, picture, fxTime, s => [laneX(s.lanePosition), screenY(s.x)])
  if (rays) for (const ray of rays) {
    const start = [laneX(ray.y1), screenY(ray.x1)], end = [laneX(ray.y2), screenY(ray.x2)]
    const color = ray.hit ? '#ffa28a' : '#98f4e3'
    stroke(p, '#10223599', 4, [start, end])
    if (!ray.hit) p.setLineDash([5, 3])
    stroke(p, color, 1.8, [start, end])
    p.setLineDash([])
    dot(p, color, end[0], end[1], 3)
  }
  if (ghost) {
    const gx = blend(previousGhost?.x ?? ghost.x, ghost.x, amount)
    const gl = blend(previousGhost?.lanePosition ?? ghost.lanePosition, ghost.lanePosition, amount)
    const gy = screenY(gx)
    if (gy > -20 && gy < h + 20) laneRobot(p, laneX(gl), gy, gl, ghost, tick, true)
    else {
      const edge = gy < 0 ? 8 : h - 8, inward = gy < 0 ? 1 : -1
      stroke(p, '#d9c3ff', 2, [[laneX(gl) - 5, edge + inward * 5], [laneX(gl), edge], [laneX(gl) + 5, edge + inward * 5]])
    }
  }
  const playerX = laneX(lane), playerY = screenY(x)
  const redraw = paintPlayer(p, playerX, playerY, idle, seconds => laneRobot(p, playerX, playerY, lane, state, tick, false, seconds))
  placeEffect?.(playerX / w, playerY / h, 54 * scale)
  p.restore()
  return redraw
}
