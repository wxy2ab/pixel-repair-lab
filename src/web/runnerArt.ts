import { RUNNER_GEOMETRY, type RunnerState, type RunnerSensors } from '../shared/runner'
import type { RunnerTrack } from '../shared/types'

type Pen = CanvasRenderingContext2D
type Rays = RunnerSensors['rays']
export type RunnerPicture = {
  track: RunnerTrack; state: RunnerState; previous?: RunnerState; ghost?: RunnerState; previousGhost?: RunnerState
  rays?: Rays; collectedAt?: number; collisionAt?: number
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
  rect(p, '#172e40', left, floor, w, bottom - floor)
  rect(p, '#293f50', left, floor + 8, w, 9)
  const start = Math.floor(x / 40) * 40
  for (let mark = start; mark < end; mark += 40) {
    const mx = mark - camera
    stroke(p, '#315061', 3, [[mx - 2, floor + 30], [mx + 17, floor + 14], [mx + 38, floor + 30]])
    rect(p, '#86c1b1', mx, floor + 6, 14, 1.6)
    dot(p, '#819697', mx + 3, floor + 12, 1)
  }
  rect(p, '#7f9c96', left, floor, w, 3.6)
  rect(p, '#c4ded2', left, floor, w, 1.4)
  p.restore()
}

function cell(p: Pen, x: number, y: number, tick: number) {
  p.save()
  p.translate(x, y)
  const pulse = .5 + .5 * Math.sin(tick * .18 + x * .008)
  dot(p, 'rgba(255, 215, 101,' + (.09 + pulse * .06) + ')', 0, 0, 13)
  p.rotate(-.18)
  panel(p, '#563f37', -5.9, -8.4, 12, 17, 2.4)
  panel(p, '#ffe18a', -4.6, -7, 9.3, 14, 1.8)
  rect(p, '#ffd06c', -2.3, -9.6, 4.6, 2)
  stroke(p, '#aa6729', 1.8, [[.7, -4], [-1.6, .5], [1.4, .5], [-.9, 4.3]])
  p.restore()
}

function robot(p: Pen, x: number, feet: number, state: RunnerState, tick: number, ghost: boolean) {
  const sliding = state.slideTicks > 0
  const airborne = state.y > 0
  const stride = airborne || sliding ? 0 : Math.sin(tick * .82) * 3.6
  const bob = airborne || sliding ? 0 : -Math.abs(stride) * .33
  p.save()
  p.translate(x, feet)
  if (ghost) { p.globalAlpha = .65; p.translate(0, -3) }
  const shell = ghost ? '#c6aeff' : '#a8efb1'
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
    panel(p, shadow, -7.4, -21, 12.8, 11.8, 3)
    panel(p, shell, -4.8, -21, 10.8, 9.3, 2.6)
    rect(p, light, -.5, -18.4, 4, 2)
    stroke(p, shadow, 3.2, [[-6, -19], [-8.8, -15], [-9.4 - front * .45, -16]])
    stroke(p, light, 3, [[3.5, -18.7], [6 + front * .5, -15.5], [8.2 + front * .55, -17.1]])
    panel(p, dark, -9.3, -32.2, 19.2, 13.1, 3.9)
    panel(p, shell, -8.7, -33, 18.4, 12, 3.7)
    panel(p, dark, -3.8, -30.7, 12.6, 6.9, 2.1)
    rect(p, light, .2, -29.1, 2.1, 3.4)
    rect(p, light, 5.1, -29.1, 2, 3.4)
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

export function paintRunner(p: Pen, width: number, height: number, picture: RunnerPicture, amount: number) {
  const { state, track, previous, ghost, previousGhost, rays, collisionAt, collectedAt } = picture
  const robotX = blend(previous?.x ?? state.x, state.x, amount)
  const robotY = blend(previous?.y ?? state.y, state.y, amount)
  const tick = blend(previous?.tick ?? state.tick, state.tick, amount)
  // Keep at least 285 world units ahead on phones, independent of viewport aspect.
  const worldW = Math.max(356, Math.min(900, width / 1.21))
  const scale = width / worldW
  const worldH = height / scale
  const floor = worldH * .76
  const camera = robotX - Math.min(worldW * .17, 112)
  p.save()
  p.scale(scale, scale)
  skyline(p, robotX, worldW, worldH, floor)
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
      panel(p, '#432f36', x - .6, floor - 20.5, w + 1.2, 20.5, 1.8)
      panel(p, '#c97949', x + 1, floor - 19, w - 2, 18, 1.4)
      rect(p, '#f0b778', x + 1, floor - 19, w - 2, 3)
      stroke(p, '#854d3a', 2.4, [[x + 3, floor - 3], [x + w - 3, floor - 16]])
      stroke(p, '#f2ad6c', 2, [[x + 3, floor - 16], [x + w - 3, floor - 3]])
    } else if (obstacle.kind === 'beam') {
      const top = floor - RUNNER_GEOMETRY.beamTop
      stroke(p, '#435366', 2, [[x + w * .25, 0], [x + w * .25, top]])
      stroke(p, '#435366', 2, [[x + w * .75, 0], [x + w * .75, top]])
      rect(p, '#36465a', x, top, w, RUNNER_GEOMETRY.beamTop - RUNNER_GEOMETRY.beamBottom)
      rect(p, '#6896a0', x, top, w, 3)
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
  robot(p, screenX, floor - robotY, state, tick, false)
  const hitAge = collisionAt === undefined ? Infinity : tick - collisionAt
  const cellAge = collectedAt === undefined ? Infinity : tick - collectedAt
  if ((hitAge >= 0 && hitAge < 10) || (cellAge >= 0 && cellAge < 10)) {
    const hit = hitAge < cellAge
    const age = hit ? hitAge : cellAge
    p.globalAlpha = 1 - age / 10
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      const r = 8 + age * 1.65
      const cx = screenX + 4 + Math.cos(a) * r, cy = floor - robotY - 15 + Math.sin(a) * r
      stroke(p, hit ? '#ffb391' : '#ffdc7e', 2, [[cx, cy], [cx + Math.cos(a) * 3, cy + Math.sin(a) * 3]])
    }
  }
  p.restore()
}
