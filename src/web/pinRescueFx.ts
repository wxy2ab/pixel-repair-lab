import { pinMaterial, pinPosition, vaultHz, type PinId, type Vault, type VaultContact } from '../shared/pinRescue'

type Material = ReturnType<typeof pinMaterial>
type Point = { x: number; y: number }
type Burst = Point & {
  kind: 'pull' | 'splash' | Parameters<VaultContact>[0] | 'ready' | 'win'
  material: Material
  age: number
}
export type PinCue = Burst | (Point & { kind: 'flow' | 'ember'; material: Material })
export const pinColors = { water: '#32cfff', lava: '#ff5114', gold: '#ffbd20' }
const highlights = { water: '#afffff', lava: '#ffbd37', gold: '#fff9a8' }

// Drops in a column settle on top of one another. Track just the leading row of
// each material so a full chamber draws the same number of trails as one row.
export function createPinEffects(vault: Vault) {
  const flows = (['water', 'lava', 'gold'] as const).map(material => ({
    material, moving: false,
    row: vault.drops.filter(d => d.kind === material && !d.done).slice(0, 5)
      .map((drop, i) => ({ drop, length: [6, 9, 7, 10, 5][i], path: [] as Point[] })),
  }))
  const bursts: Burst[] = []
  function pull(id: PinId) {
    bursts.push({ ...pinPosition(id, vault.config.mirrored), material: pinMaterial(id), kind: 'pull', age: 0 })
  }
  const contact: VaultContact = (kind, x, y) => {
    // Rows meet within a few ticks. Let the steam disperse before another puff.
    if (!bursts.some(b => b.kind === kind && b.age < .12))
      bursts.push({ x, y, kind, material: kind === 'quench' ? 'water' : 'gold', age: 0 })
    if (kind === 'quench' && vault.cooled === vault.config.lava)
      bursts.push({ x: 180, y: 367, kind: 'ready', material: 'water', age: 0 })
    if (kind === 'deposit' && vault.delivered === vault.config.gold)
      bursts.push({ x: 180, y: 373, kind: 'win', material: 'gold', age: 0 })
  }

  function advance(stepped: boolean, emit?: (cue: PinCue) => void) {
    for (const flow of flows) {
      const { material, row } = flow
      const tip = row[Math.floor(row.length / 2)]?.drop
      const live = stepped && tip && !tip.done && tip.kind === material
      const moving = !!live && tip.speed > 125
      if (live && flow.moving && tip.speed === 0)
        bursts.push({ x: tip.x, y: tip.y, kind: 'splash', material, age: 0 })
      flow.moving = moving
      for (const { drop, path, length } of row) {
        if (moving && !drop.done && drop.kind === material) {
          path.unshift({ x: drop.x, y: drop.y })
          if (path.length > length) path.pop()
        } else path.pop()
      }
      if (moving) {
        const { x, y } = row[(vault.tick * 3) % row.length].drop
        emit?.({ x, y, kind: 'flow', material })
      } else if (live && material === 'lava' && !tip.speed && vault.status === 'playing'
          && vault.pulled.includes('lava') && vault.tick % 5 === 0) {
        emit?.({ x: tip.x, y: tip.y, kind: 'ember', material })
      }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]
      if (!b.age) emit?.(b)
      b.age += 1 / vaultHz
      if (b.age >= (b.kind === 'pull' ? .26 : .75)) bursts.splice(i, 1)
    }
    return bursts.length > 0 || flows.some(f => f.row.some(r => r.path.length))
  }
  return { flows, bursts, pull, contact, advance }
}
export type PinEffects = ReturnType<typeof createPinEffects>

export function vaultLight(p: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, strength: number) {
  p.save()
  p.globalCompositeOperation = 'lighter'
  p.globalAlpha = strength
  const light = p.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, color); light.addColorStop(1, color + '00')
  p.fillStyle = light
  p.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  p.restore()
}

export function drawPinTrails(p: CanvasRenderingContext2D, { flows }: PinEffects) {
  p.save()
  p.globalCompositeOperation = 'lighter'
  p.lineCap = 'round'
  for (const { material, row } of flows) {
    const color = pinColors[material]
    for (const { path, length } of row) {
      if (path.length < 2) continue
      const tip = path[0], tail = path[path.length - 1]
      const gradient = p.createLinearGradient(tail.x, tail.y, tip.x, tip.y)
      gradient.addColorStop(0, color + '00')
      gradient.addColorStop(.64, color)
      gradient.addColorStop(1, highlights[material])
      p.strokeStyle = gradient
      p.beginPath()
      p.moveTo(tip.x, tip.y)
      for (let i = 1; i < path.length - 1; i++) {
        const a = path[i], b = path[i + 1]
        p.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2)
      }
      p.lineTo(tail.x, tail.y)
      p.globalAlpha = path.length / length * .16; p.lineWidth = 18; p.stroke()
      p.globalAlpha *= 2.6; p.lineWidth = material === 'gold' ? 1.7 : length * .36; p.stroke()
    }
  }
  p.restore()
}

export function drawPinBursts(p: CanvasRenderingContext2D, { bursts }: PinEffects, pin?: HTMLImageElement) {
  for (const { x, y, kind, material, age } of bursts) {
    const color = kind === 'ready' ? '#44ffba' : kind === 'melt' ? '#ff4918' : pinColors[material]
    const t = Math.min(1, age / (kind === 'pull' ? .26 : kind === 'win' ? .72 : .46))
    if (t === 1) continue
    p.save()
    if (kind === 'pull') {
      // The handle on the pin sprite always faces right, including mirrored vaults.
      const offset = 94 * (1 - (1 - t) ** 3)
      p.globalAlpha = 1 - t * t
      if (pin?.naturalWidth) p.drawImage(pin, x - 50 + offset, y - 44, 101, 88)
      vaultLight(p, x - 38 + offset, y, 21, highlights[material], 1 - t)
    } else {
      const large = kind === 'win' || kind === 'ready' || kind === 'melt'
      vaultLight(p, x, y, large ? 55 : 30, color, (large ? .56 : .28) * (1 - t))
      const r = 5 + (large ? 52 : 27) * t ** .6
      p.globalCompositeOperation = 'lighter'
      p.globalAlpha = (1 - t) ** 1.4
      p.strokeStyle = color; p.lineWidth = 3 - t * 2
      p.beginPath(); p.ellipse(x, y, r, r * .35, 0, 0, Math.PI * 2); p.stroke()
    }
    p.restore()
  }
}
