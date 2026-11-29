import * as THREE from 'three'
import type { RunnerSetting } from '../shared/types'

// A seamless panorama is painted only once per track. Scrolling its UVs gives
// the distant peaks a much slower parallax than the trackside gantries.
const skies = {
  alpine: { zenith: '#448ca8', sky: '#a9e2df', horizon: '#fdedc1', cloud: '#fff6dd', shadow: '#aed0d4',
    peaks: ['#9abbb8', '#6a9698', '#457d78'], face: '#e6f1de', water: '#68b4a5', mist: '#c4dfd1' },
  harbor: { zenith: '#718bb7', sky: '#f5b59f', horizon: '#ffdc9b', cloud: '#fff0c6', shadow: '#dcabb1',
    peaks: ['#b59fa9', '#8c8da0', '#5f798b'], face: '#f0d7bd', water: '#9bb6ba', mist: '#eed2bf' },
  observatory: { zenith: '#202e59', sky: '#475986', horizon: '#83a0b1', cloud: '#94abc2', shadow: '#586c98',
    peaks: ['#6c85a2', '#526d8d', '#374e6f'], face: '#94aabd', water: '#587a90', mist: '#90a8ba' },
}

function hill(x: number, phase: number) {
  const theta = x * Math.PI * 2
  return Math.sin(3 * theta + phase) * .51 + Math.sin(7 * theta - phase) * .29
    + Math.sin(13 * theta + phase * 2) * .14 + Math.sin(23 * theta + 1) * .06
}

function sceneryRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

export function createRunnerPanorama(theme: RunnerSetting) {
  const colors = skies[theme]
  const night = theme === 'observatory'
  const width = 2048, height = 768
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  const ctx = surface.getContext('2d')!
  const gradient = ctx.createLinearGradient(0, 0, 0, height)
  gradient.addColorStop(0, colors.zenith)
  gradient.addColorStop(.35, colors.sky)
  gradient.addColorStop(.62, colors.horizon)
  gradient.addColorStop(.83, colors.water)
  gradient.addColorStop(1, colors.peaks[2])
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  function polygon(points: number[][], color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(points[0][0], points[0][1])
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1])
    ctx.closePath()
    ctx.fill()
  }
  const random = sceneryRandom(0x7a64f5)
  if (night) {
    for (let i = 0; i < 95; i++) {
      const x = random() * width, y = random() * 265
      ctx.fillStyle = i % 6 ? '#d0e2ed77' : '#fff3d2'
      ctx.fillRect(x, y, i % 6 ? 1.4 : 2.4, i % 6 ? 1.4 : 2.4)
    }
  }
  const glow = ctx.createRadialGradient(610, 142, 18, 610, 142, 128)
  glow.addColorStop(0, night ? '#c6f8ff85' : '#ffe5aa9c')
  glow.addColorStop(1, night ? '#c6f8ff00' : '#ffe5aa00')
  ctx.fillStyle = glow
  ctx.fillRect(480, 12, 260, 260)
  ctx.fillStyle = night ? '#e1f4f4' : '#fff0c4'
  ctx.beginPath()
  ctx.arc(610, 142, night ? 26 : 36, 0, Math.PI * 2)
  ctx.fill()
  function cloud(x: number, y: number, scale: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.fillStyle = colors.shadow
    ctx.beginPath()
    ctx.moveTo(-115, 10)
    ctx.bezierCurveTo(-94, 4, -87, -2, -67, -6)
    ctx.bezierCurveTo(-57, -23, -43, -36, -22, -30)
    ctx.bezierCurveTo(-1, -58, 28, -53, 45, -30)
    ctx.bezierCurveTo(62, -32, 68, -24, 77, -14)
    ctx.bezierCurveTo(101, -14, 111, 2, 132, 5)
    ctx.bezierCurveTo(96, 13, 17, 12, -18, 11)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = colors.cloud
    ctx.beginPath()
    ctx.moveTo(-112, 9)
    ctx.bezierCurveTo(-91, 4, -84, -4, -66, -6)
    ctx.bezierCurveTo(-50, -30, -40, -36, -21, -29)
    ctx.bezierCurveTo(1, -58, 28, -51, 44, -29)
    ctx.bezierCurveTo(58, -32, 70, -22, 75, -15)
    ctx.bezierCurveTo(62, -18, 51, -15, 44, -10)
    ctx.bezierCurveTo(24, -19, 13, -15, -1, -7)
    ctx.bezierCurveTo(-27, -11, -38, -4, -46, 1)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.globalAlpha = night ? .36 : .78
  for (const [x, y, size] of [[110, 112, .68], [454, 240, .95], [845, 80, .54], [1120, 204, 1.14],
    [1470, 122, .88], [1860, 196, .82], [1565, 279, .42]]) cloud(x, y, size)
  ctx.globalAlpha = 1
  for (let i = 0; i < 3; i++) {
    const base = [384, 436, 500][i], relief = [55, 69, 62][i] * (theme === 'alpine' ? 1.7 : .94)
    const peaks = Array.from({ length: 97 }, (_, j) =>
      [j * width / 96, base - hill(j / 96, .34 + i * 2.4) * relief])
    polygon([...peaks, [width, height], [0, height]], colors.peaks[i])
    for (let j = 1; j < peaks.length - 1; j++) {
      const [x, y] = peaks[j]
      if (peaks[j - 1][1] < y || peaks[j + 1][1] <= y) continue
      ctx.globalAlpha = .48 - .12 * i
      polygon([[x, y], [x + 7 + 3 * i, y + 13], [x + 4, y + 11], [x + 13, y + 27],
        [x - 3, y + 13], [x - 9, y + 14]], colors.face)
      ctx.globalAlpha = 1
    }
  }
  const lake = ctx.createLinearGradient(0, 538, 0, height)
  lake.addColorStop(0, colors.mist)
  lake.addColorStop(.13, colors.water)
  lake.addColorStop(1, colors.peaks[2])
  ctx.fillStyle = lake
  ctx.fillRect(0, 538, width, height - 538)
  ctx.fillStyle = colors.mist
  for (let i = 0; i < 240; i++) {
    const x = random() * width, y = 540 + random() * 222
    ctx.globalAlpha = .10 + random() * .19
    const size = 3 + random() * 30
    ctx.fillRect(x, y, size, .8 + (y - 538) / 210)
    if (x + size > width) ctx.fillRect(x - width, y, size, .8 + (y - 538) / 210)
  }
  ctx.globalAlpha = 1
  const texture = new THREE.CanvasTexture(surface)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  return texture
}

/** A strip of water under the elevated deck anchors the pylons. Its far edge
 * fades into the painted estuary rather than ending at a rectangular skybox. */
export function createRunnerWater(theme: RunnerSetting, length: number) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = 256
  const ctx = surface.getContext('2d')!
  ctx.fillStyle = theme === 'harbor' ? '#719eaa' : theme === 'alpine' ? '#599d9c' : '#476484'
  ctx.fillRect(0, 0, 256, 256)
  ctx.fillStyle = '#d9e8df'
  const random = sceneryRandom(1379)
  for (let i = 0; i < 100; i++) {
    const x = random() * 256, z = random() * 256
    ctx.globalAlpha = .08 + (i % 5) * .032
    for (const tile of [x, x - 256]) ctx.fillRect(tile, z, 2 + (i * 7 % 17), .7 + (i % 3) * .25)
  }
  const map = new THREE.CanvasTexture(surface)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  const geometry = new THREE.BufferGeometry()
  const positions: number[] = [], colors: number[] = [], uv: number[] = [], indices: number[] = []
  for (const [column, [x, alpha]] of [[-740, 0], [-325, .60], [-150, .94], [150, .94], [325, .60], [740, 0]].entries()) {
    for (const distance of [-900, length + 1600]) {
      positions.push(x, -107, -distance)
      colors.push(1, 1, 1, alpha)
      uv.push(distance / 145, x / 126)
    }
    if (column > 0) {
      const n = column * 2
      indices.push(n - 2, n, n + 1, n - 2, n + 1, n - 1)
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.renderOrder = -1
  return { mesh, dispose() { geometry.dispose(); material.dispose(); map.dispose() } }
}
