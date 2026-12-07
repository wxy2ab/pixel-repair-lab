import type { Locale } from '../../shared/types'
import { gateDistance, marchSpeed, type LegionRun } from './gate-legion-rules'

const files = ['grass', 'road', 'blue-step-a', 'blue-step-b', 'red-step-a', 'red-step-b', 'blue-gate', 'red-gate', 'camp', 'bush', 'spark'] as const
type Sprite = typeof files[number]
export type LegionArt = Record<Sprite, HTMLImageElement>
export function loadLegionArt() {
  const images = {} as LegionArt
  for (const name of files) {
    const img = new Image()
    img.src = `${import.meta.env.BASE_URL}minigames/gate-legion/${name}.webp`
    images[name] = img
  }
  return images
}

export function paintLegion(p: CanvasRenderingContext2D, art: LegionArt, run: LegionRun, locale: Locale, reduced: boolean) {
  const W = 360, H = 640, zh = locale === 'zh'
  const t = run.distance / marchSpeed + run.battleSeconds
  p.setTransform(p.canvas.width / W, 0, 0, p.canvas.height / H, 0, 0)
  p.imageSmoothingEnabled = false
  function rect(x: number, y: number, w: number, h: number, color: string) {
    p.fillStyle = color; p.fillRect(x, y, w, h)
  }
  function sprite(file: Sprite, x: number, y: number, w: number, h: number) {
    const image = art[file]
    if (image.complete && image.naturalWidth) {
      p.drawImage(image, x, y, w, h)
      return true
    }
    return false
  }
  function tile(file: Sprite, x: number, width: number, size: number, offset: number) {
    p.save(); p.beginPath(); p.rect(x, 0, width, H); p.clip()
    for (let yy = -size + offset % size; yy < H; yy += size) {
      for (let xx = x; xx < x + width; xx += size) sprite(file, xx, yy, size, size)
    }
    p.restore()
  }
  function text(value: string, x: number, y: number, size: number, color = '#fff5c3') {
    p.fillStyle = color; p.textAlign = 'center'; p.textBaseline = 'middle'
    p.font = `bold ${size}px system-ui,sans-serif`; p.lineJoin = 'round'
    p.strokeStyle = '#201a22'; p.lineWidth = Math.max(2.2, size / 7)
    p.strokeText(value, x, y); p.fillText(value, x, y)
  }
  function label(value: string, x: number, y: number, color: string, size: number) {
    p.font = `bold ${size}px system-ui,sans-serif`
    const width = p.measureText(value).width + 18
    rect(x - width / 2 - 2, y - size * .75 - 2, width + 4, size * 1.5 + 4, '#332c29')
    rect(x - width / 2, y - size * .75, width, size * 1.5, color)
    text(value, x, y, size)
  }
  function squad(n: number, center: number, y: number, red: boolean) {
    if (!n) return
    // The number is exact even when a large formation shares pixels on a phone.
    const shown = Math.min(n, 148), footprint = Math.min(Math.sqrt(n) * 3.2, 74)
    const size = n > 180 ? 13 : 19
    for (let i = 0; i < shown; i++) {
      const angle = i * 2.399963, radius = Math.sqrt((i + .5) / shown) * footprint
      const x = Math.max(47, Math.min(313, center + Math.cos(angle) * radius))
      const row = y + Math.sin(angle) * radius * .55
      const secondFrame = !reduced && (Math.floor(t * 7 + i) % 2 !== 0)
      const file = red ? secondFrame ? 'red-step-b' : 'red-step-a' : secondFrame ? 'blue-step-b' : 'blue-step-a'
      const bob = reduced ? 0 : Math.sin(t * 12 + i) * 1.15
      if (!sprite(file, x - size / 2, row - size + bob, size, size * 1.28)) {
        rect(x - 4, row - 8, 8, 11, red ? '#a73132' : '#2468b4')
        rect(x - 3, row - 11, 6, 4, '#efd2a5')
      }
    }
    label(String(n), center, y - footprint * .55 - size - 10, red ? '#792d30' : '#204d70', 18)
  }
  rect(0, 0, W, H, '#518542'); tile('grass', 0, W, 110, run.distance * .6)
  rect(38, 0, 284, H, '#6e713f')
  rect(43, 0, 274, H, '#b69664'); tile('road', 43, 274, 100, run.distance)
  for (let i = 0; i < 7; i++) {
    sprite('bush', 1, (i * 113 + run.distance) % 741 - 30, 34, 38)
    sprite('bush', 326, (i * 97 + run.distance) % 701 - 30, 32, 36)
  }
  const inCamp = run.enteringArmy > 0
  if (inCamp) {
    sprite('camp', 92, 79, 176, 134)
    const advance = reduced ? 1 : Math.min(1, run.battleSeconds * 2)
    squad(run.enemies, 180, 260 + advance * 38, true)
    squad(run.army, 180, 472 - advance * 60, false)
    if (run.phase === 'battle') {
      const scale = reduced ? 78 : 76 + Math.sin(t * 17) * 9
      sprite('spark', 180 - scale / 2, 348 - scale / 2, scale, scale)
    }
    return
  }
  const gateY = (i: number) => run.phase === 'ready' && i === 0 ? 286 : 470 + run.distance - gateDistance(i)
  const nextY = gateY(run.gates)
  if (nextY < 45 || nextY > 230) {
    sprite('camp', 111, 89, 138, 99)
    label(zh ? `敌军营地 ${run.course.garrison}` : `Enemy camp · ${run.course.garrison}`, 180, 84, '#603034', 12)
  }
  for (let i = run.gates; i < run.course.pairs.length; i++) {
    const y = gateY(i)
    if (y < -55) break
    for (const [side, op] of run.course.pairs[i].entries()) {
      const x = 45 + side * 136, loss = op.startsWith('−') || op.startsWith('÷')
      if (!sprite(loss ? 'red-gate' : 'blue-gate', x, y - 49, 132, 104)) rect(x + 7, y - 26, 118, 47, loss ? '#9b3439' : '#2774a5')
      text(op, x + 66, y - 2, 29, '#fffdee')
    }
  }
  squad(run.army, run.x, 493, false)
  if (run.lastGate) {
    const delta = run.distance - run.lastGate.distance
    if (delta < 100) {
      const good = run.army >= run.lastGate.prior
      const x = Math.max(86, Math.min(274, run.lastGate.x))
      p.save(); p.globalAlpha = Math.min(1, (100 - delta) / 25)
      if (!reduced && delta < 36) sprite('spark', x - 23, 435 - delta / 2, 46, 46)
      text(`${run.lastGate.prior} ${run.lastGate.op} → ${run.army}`, x, 410 - (reduced ? 0 : delta / 3.5), 20, good ? '#c5ffa1' : '#ffdbc9')
      p.restore()
    }
  }
}
