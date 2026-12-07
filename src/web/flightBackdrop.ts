import type { FlightConfig } from '../shared/flight'

const width = 480
export const flightBackdropPeriod = 1024
const period = flightBackdropPeriod
type Pen = CanvasRenderingContext2D
type Setting = FlightConfig['setting']
type Point = readonly [number, number]

function polygon(p: Pen, color: string, points: readonly Point[]) {
  p.fillStyle = color
  p.beginPath()
  points.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
  p.closePath()
  p.fill()
}

function roof(p: Pen, x: number, y: number, w: number, h: number, fill: string, edge: string) {
  p.fillStyle = '#182f3d66'
  p.fillRect(x + 3, y + 5, w, h)
  p.fillStyle = edge
  p.fillRect(x, y, w, h)
  p.fillStyle = fill
  p.fillRect(x + 1, y + 1, w - 2, h - 4)
  p.fillStyle = '#d7e3d739'
  p.fillRect(x + 1, y + 1, w - 2, 1)
  p.fillRect(x + 1, y + 2, 1, h - 5)
}

function bank(y: number, side: number, coast: boolean) {
  const phase = (y * Math.PI * 2) / period + side * 2.8
  if (!coast) {
    // Alternating cliff ledges have abrupt, angular faces above the canyon floor.
    return (
      36 + 34 * Math.abs(Math.sin(3 * phase)) + 30 * Math.cos(2 * phase) + 8 * Math.round(2 * Math.sin(7 * phase))
    )
  }
  return Math.round(
    38 +
      34 * Math.sin(2 * phase) +
      18 * Math.sin(5 * phase + 1.3) +
      11 * Math.cos(8 * phase) +
      6 * Math.sin(13 * phase),
  )
}

function landscape(p: Pen, coast: boolean, rand: () => number) {
  const tones = coast
    ? ['#347886', '#418d91', '#76a99b', '#8f9b80', '#596f65', '#6c8171']
    : ['#594959', '#73565b', '#997165', '#ac7464', '#5b5360', '#78616a']
  p.fillStyle = coast ? '#28617b' : '#484658'
  p.fillRect(0, 0, width, period)
  const stripes = coast ? ['#32758a', '#347c8c', '#467f92'] : ['#575263', '#574e5c', '#605260']
  for (let i = 0; i < (coast ? 770 : 360); i++) {
    const x = rand() * width,
      y = rand() * period,
      wide = 3 + rand() * 27
    p.fillStyle = stripes[i % stripes.length]
    p.globalAlpha = 0.35 + rand() * 0.4
    if (coast) {
      p.fillRect(Math.round(x), Math.round(y), Math.round(wide), i % 5 === 0 ? 2 : 1)
    } else {
      polygon(p, stripes[i % stripes.length], [
        [x, y],
        [x + wide * 0.25, y - 4],
        [x + wide * 0.7, y - 1],
        [x + wide, y + 5],
      ])
    }
  }
  p.globalAlpha = 1
  for (const side of [0, 1]) {
    p.save()
    if (side) {
      p.translate(width, 0)
      p.scale(-1, 1)
    }
    for (const [index, offset] of [40, 28, 17, 8, 0, -9].entries()) {
      const edge: Point[] = [[-1, 0]]
      for (let y = 0; y <= period; y += 8) edge.push([bank(y, side, coast) + offset, y])
      edge.push([-1, period])
      polygon(p, tones[index], edge)
    }
    if (!coast) {
      for (let y = 16; y < period - 30; y += 28) {
        const rim = bank(y, side, false)
        polygon(p, '#664f575c', [
          [rim, y],
          [rim + 14, y + 7],
          [rim + 31, y + 24],
          [rim + 8, y + 13],
        ])
      }
    }
    for (let i = 0; i < 200; i++) {
      const y = rand() * period,
        x = rand() * Math.max(0, bank(y, side, coast) - 6),
        s = 3 + rand() * 8
      polygon(p, coast ? '#63776a' : '#695560', [
        [x, y],
        [x + s, y - 2],
        [x + s * 1.4, y + 1],
        [x + s * 0.35, y + 4],
      ])
    }
    for (let i = 0; i < 3; i++) {
      const y = 96 + i * 342 + side * 55,
        x = Math.max(7, bank(y, side, coast) - 10)
      if (coast && (i + side) % 3 === 2) {
        // Marker buoys beside a shallow spit are distinct from the working docks.
        for (let n = 0; n < 3; n++) {
          const bx = x + 8 + n * 15,
            by = y + n * 19
          polygon(p, '#72959a', [
            [bx - 6, by + 4],
            [bx - 2, by + 3],
            [bx + 6, by + 4],
            [bx + 1, by + 6],
          ])
          roof(p, bx - 2, by - 3, 4, 6, '#bf966f', '#536c73')
        }
        continue
      }
      if (coast) {
        roof(p, x - 28, y - 10, 43, 28, '#697c79', '#465f63')
        roof(p, x + 12, y - 8, 34, 6, '#82908a', '#476874')
        for (let c = 0; c < 3; c++) {
          roof(p, x - 19 + 9 * c, y - 8, 7, 18, c === 1 ? '#ab8672' : '#758e8d', '#4c6569')
          p.fillStyle = '#435e6355'
          for (let j = 0; j < 14; j += 4) p.fillRect(x - 18 + 9 * c, y - 6 + j, 5, 1)
        }
        // A moored workboat lies across the grain of the waves.
        polygon(p, '#385e70', [
          [x + 26, y + 3],
          [x + 36, y + 3],
          [x + 39, y + 19],
          [x + 33, y + 28],
          [x + 27, y + 18],
        ])
        roof(p, x + 29, y + 6, 5, 12, '#b3ac8d', '#697d78')
      } else {
        roof(p, x - 25, y - 11, 45, 24, '#89747a', '#5d5360')
        roof(p, x - 20, y - 7, 21, 14, '#a48779', '#63586a')
        p.strokeStyle = '#534b5b'
        p.lineWidth = 5
        p.beginPath()
        p.moveTo(x - 5, y + 12)
        p.lineTo(x - 5, y + 32)
        p.lineTo(x + 15, y + 32)
        p.stroke()
        p.strokeStyle = '#9c827a'
        p.lineWidth = 2
        p.stroke()
        for (let c = 0; c < 2; c++) {
          p.fillStyle = '#5f5867'
          p.beginPath()
          p.arc(x + 8 + c * 9, y - 2, 5, 0, Math.PI * 2)
          p.fill()
          p.fillStyle = '#ab9080'
          p.fillRect(x + 5 + c * 9, y - 5, 5, 2)
        }
      }
    }
    p.restore()
  }
}

function orbit(p: Pen, rand: () => number) {
  const sky = p.createLinearGradient(0, 0, width, 0)
  sky.addColorStop(0, '#19283e')
  sky.addColorStop(0.56, '#273047')
  sky.addColorStop(1, '#1c3446')
  p.fillStyle = sky
  p.fillRect(0, 0, width, period)
  for (let i = 0; i < 370; i++) {
    const x = Math.floor(rand() * width),
      y = Math.floor(rand() * period)
    p.fillStyle = ['#576b83', '#38475f', '#6d7688'][i % 3]
    p.fillRect(x, y, i % 13 === 0 ? 2 : 1, i % 13 === 0 ? 2 : 1)
    if (i % 67 === 0) {
      p.fillRect(x - 2, y, 6, 1)
      p.fillRect(x, y - 2, 1, 6)
    }
  }
  p.save()
  p.beginPath()
  p.arc(10, 218, 78, 0, Math.PI * 2)
  p.clip()
  const surface = p.createLinearGradient(-15, 144, 90, 277)
  surface.addColorStop(0, '#95968e')
  surface.addColorStop(0.16, '#778589')
  surface.addColorStop(0.6, '#4e6476')
  surface.addColorStop(1, '#273a50')
  p.fillStyle = surface
  p.fillRect(-70, 138, 160, 160)
  p.translate(15, 209)
  p.rotate(-0.25)
  for (let i = 0; i < 15; i++) {
    const y = -100 + i * 15,
      h = 2 + rand() * 7
    polygon(p, i % 3 === 0 ? '#8a8b8842' : '#35475961', [
      [-100, y],
      [-35, y + h],
      [18, y + h * 0.4],
      [67, y + 4],
      [100, y],
      [100, y + h],
      [-100, y + h + 3],
    ])
  }
  p.restore()
  for (const [x, y] of [
    [438, 140],
    [58, 616],
    [409, 805],
  ]) {
    p.save()
    p.translate(x, y)
    p.rotate(0.16)
    for (const side of [-1, 1]) {
      roof(p, side < 0 ? -37 : 10, -11, 27, 23, '#394e6b', '#283543')
      p.fillStyle = '#687389'
      p.fillRect(side < 0 ? -38 : 9, 0, 29, 2)
      for (let i = 1; i < 4; i++) p.fillRect((side < 0 ? -38 : 9) + i * 7, -10, 1, 21)
    }
    roof(p, -7, -14, 14, 30, '#8b8a88', '#50596b')
    roof(p, -3, -21, 6, 11, '#b79e83', '#737281')
    p.fillStyle = '#48626e'
    p.fillRect(-5, -6, 10, 3)
    p.fillRect(-5, 2, 10, 3)
    p.restore()
  }
}

/** A ringed planet and pairs of metal pylons frame each arcade launch corridor. */
function arcadeSector(p: Pen, rand: () => number, setting: Setting) {
  const ink = setting === 'canyon' ? '#652e57' : setting === 'coast' ? '#154e63' : '#453266'
  const rim = setting === 'canyon' ? '#a47675' : setting === 'coast' ? '#61a399' : '#9186b0'
  p.fillStyle = '#121929'
  p.fillRect(0, 0, width, period)
  for (const [x, y, radius] of [
    [50, 290, 225],
    [360, 650, 246],
  ]) {
    const cloud = p.createRadialGradient(x, y, 8, x, y, radius)
    cloud.addColorStop(0, ink)
    cloud.addColorStop(1, '#12192900')
    p.fillStyle = cloud
    p.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  for (let i = 0; i < 520; i++) {
    const x = Math.floor(rand() * width),
      y = Math.floor(rand() * period)
    p.fillStyle = i % 4 ? '#65718a' : '#9a9bad'
    p.fillRect(x, y, 1, i % 9 ? 1 : 3)
    if (i % 113 === 0) {
      p.fillRect(x - 2, y, 5, 1)
      p.fillRect(x, y - 2, 1, 5)
    }
  }
  p.save()
  p.translate(397, 216)
  p.rotate(-0.41)
  p.strokeStyle = rim
  p.lineWidth = 4
  p.beginPath()
  p.ellipse(0, 0, 90, 15, 0, 0, Math.PI * 2)
  p.stroke()
  const planet = p.createRadialGradient(-18, -18, 2, 1, 4, 56)
  planet.addColorStop(0, rim)
  planet.addColorStop(0.47, ink)
  planet.addColorStop(1, '#1b2035')
  p.fillStyle = planet
  p.beginPath()
  p.arc(0, 0, 43, 0, Math.PI * 2)
  p.fill()
  p.strokeStyle = '#8d92aa'
  p.lineWidth = 2
  p.beginPath()
  p.ellipse(0, 0, 92, 16, 0, 0, Math.PI)
  p.stroke()
  p.restore()
  for (const side of [0, 1]) {
    p.save()
    if (side) {
      p.translate(width, 0)
      p.scale(-1, 1)
    }
    for (let i = 0; i < 3; i++) {
      const y = 74 + i * 318 + side * 99
      polygon(p, '#34445c', [
        [0, y],
        [12, y + 8],
        [20, y + 28],
        [20, y + 61],
        [10, y + 72],
        [0, y + 71],
      ])
      polygon(p, '#53667b', [
        [0, y + 3],
        [10, y + 10],
        [16, y + 25],
        [5, y + 18],
        [0, y + 19],
      ])
      roof(p, 2, y + 27, 13, 28, '#344354', '#232d43')
      for (let r = 0; r < 3; r++) {
        p.fillStyle = r === 1 ? rim : '#687f90'
        p.fillRect(5, y + 32 + r * 7, 7, 2)
      }
    }
    p.restore()
  }
}

export function createFlightBackdrop(config: FlightConfig) {
  const { setting } = config
  const tile = document.createElement('canvas')
  tile.width = width
  tile.height = period
  const p = tile.getContext('2d')!
  let seed = setting === 'coast' ? 291 : setting === 'canyon' ? 547 : 1087
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  if (config.variant === 'plane-fight-arcade') arcadeSector(p, rand, setting)
  else if (setting === 'orbit') orbit(p, rand)
  else landscape(p, setting === 'coast', rand)
  return tile
}

export function flightGroundOffset(setting: Setting, elapsed: number, reduced: boolean) {
  return reduced ? 0 : elapsed * (setting === 'orbit' ? 22 : 49)
}

export function drawFlightBackdrop(
  p: Pen,
  tile: HTMLCanvasElement,
  setting: Setting,
  elapsed: number,
  reduced: boolean,
  xMin: number,
  yMin: number,
  xMax: number,
  yMax: number,
) {
  const scroll = flightGroundOffset(setting, elapsed, reduced)
  const yStart = Math.floor((yMin - scroll) / period) * period + scroll
  const xStart = Math.floor(xMin / width) * width
  for (let x = xStart; x < xMax; x += width)
    for (let y = yStart; y < yMax; y += period) {
      // Extend by a device-independent pixel so sub-pixel scrolling never shows a tile seam.
      p.drawImage(tile, x, y, width, period + 1)
    }
  if (setting !== 'orbit') {
    const cloudSpeed = reduced ? 0 : elapsed * 29
    for (let i = -1; i < 6; i++) {
      const idx = i + Math.floor(cloudSpeed / 237)
      const x = idx % 2 === 0 ? 55 : 418,
        y = 640 - i * 237 + (cloudSpeed % 237)
      p.fillStyle = setting === 'coast' ? '#d9e8cb19' : '#dac6ab10'
      polygon(p, p.fillStyle, [
        [x - 65, y],
        [x - 48, y - 8],
        [x - 28, y - 8],
        [x - 20, y - 13],
        [x + 8, y - 13],
        [x + 21, y - 5],
        [x + 51, y - 5],
        [x + 68, y + 3],
        [x + 37, y + 4],
        [x + 20, y + 9],
        [x - 30, y + 8],
        [x - 40, y + 3],
      ])
    }
  }
}
