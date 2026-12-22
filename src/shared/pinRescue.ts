import type { LevelMetadata } from './types'

export const pinIds = ['water', 'lava', 'gold', 'water-stop', 'lava-stop', 'gold-stop'] as const
export type PinId = typeof pinIds[number]
type Material = 'water' | 'lava' | 'gold'
export type PinRescueConfig = {
  water: number; lava: number; gold: number; seconds: number; mirrored: boolean
  pins: PinId[]; solution: PinId[]
}
export type PinRescueLevel = LevelMetadata & { kind: 'pin-rescue'; pinRescue: PinRescueConfig }
type Drop = { kind: Material | 'stone'; x: number; y: number; speed: number; done: boolean }
export type Vault = {
  config: PinRescueConfig; tick: number; pulled: PinId[]; drops: Drop[]
  cooled: number; delivered: number; status: 'playing' | 'won' | 'burned' | 'timeout'
}
export const vaultHz = 30
export const pinMaterial = (id: PinId): Material => id.startsWith('water') ? 'water' : id.startsWith('lava') ? 'lava' : 'gold'
function lane(type: Material, mirrored: boolean) {
  if (type === 'gold') return 180
  return (type === 'water') !== mirrored ? 75 : 285
}
export function pinPosition(id: PinId, mirrored: boolean) {
  const material = pinMaterial(id)
  return { x: lane(material, mirrored), y: (material === 'gold' ? 216 : 107) + (id.endsWith('-stop') ? 58 : 0) }
}
export function openVault(config: PinRescueConfig): Vault {
  const drops: Drop[] = []
  for (const kind of ['water', 'lava', 'gold'] as const) {
    for (let i = 0; i < config[kind]; i++) {
      drops.push({ kind, x: lane(kind, config.mirrored) + (i % 5 - 2) * 10,
        y: (kind === 'gold' ? 194 : 89) - Math.floor(i / 5) * 9, speed: 0, done: false })
    }
  }
  return { config, tick: 0, pulled: [], drops, cooled: 0, delivered: 0, status: 'playing' }
}
export function pullPin(vault: Vault, id: PinId) {
  if (vault.status !== 'playing' || vault.pulled.includes(id) || !vault.config.pins.includes(id)) return false
  vault.pulled.push(id)
  return true
}

// A frame can cover several steps. Report the exact contact before a drop disappears.
export type VaultContact = (event: 'quench' | 'deposit' | 'melt', x: number, y: number) => void
export function stepVault(v: Vault, contact?: VaultContact) {
  if (v.status !== 'playing') return
  v.tick++
  const stops: Record<Material, number[]> = { water: [], lava: [], gold: [] }
  for (const id of v.config.pins) if (!v.pulled.includes(id)) {
    stops[pinMaterial(id)].push(pinPosition(id, v.config.mirrored).y - 6)
  }
  for (const d of v.drops) {
    if (d.done || d.kind === 'stone') continue
    d.speed += 500 / vaultHz
    const next = d.y + d.speed / vaultHz
    const boundary = Math.min(...stops[d.kind].filter(stop => d.y <= stop && next >= stop))
    d.y = Math.min(next, boundary)
    if (d.y === boundary) d.speed = 0
    if (d.y > 280) d.x += (180 - d.x) * .10
    if (d.kind !== 'gold' && d.y >= 340) { d.y = 340; d.speed = 0 }
  }
  for (const lava of v.drops) if (lava.kind === 'lava') {
    const water = v.drops.find(d => d.kind === 'water' && !d.done && Math.hypot(d.x - lava.x, d.y - lava.y) < 20)
    if (water) {
      water.done = true; lava.kind = 'stone'; v.cooled++
      contact?.('quench', lava.x, lava.y)
    }
  }
  for (const gold of v.drops) if (gold.kind === 'gold' && !gold.done) {
    const touchedLava = v.drops.some(d => d.kind === 'lava' && Math.hypot(d.x - gold.x, d.y - gold.y) < 15)
    // The collector glows while the furnace is hot. Gold reaching it too early melts.
    if (touchedLava || (gold.y >= 376 && v.cooled < v.config.lava)) {
      v.status = 'burned'
      contact?.('melt', gold.x, gold.y)
      return
    }
    if (gold.y >= 376) {
      gold.done = true; v.delivered++
      contact?.('deposit', gold.x, 376)
    }
  }
  if (v.delivered === v.config.gold) v.status = 'won'
  else if (v.tick >= v.config.seconds * vaultHz) v.status = 'timeout'
}
export function runVaultReference(config: PinRescueConfig) {
  const vault = openVault(config)
  for (const id of config.solution) {
    if (!pullPin(vault, id)) return vault
    for (let i = 0; i < vaultHz * 2 && vault.status === 'playing'; i++) stepVault(vault)
  }
  while (vault.status === 'playing') stepVault(vault)
  return vault
}
