import { ENEMIES, ENEMY_UNLOCK } from './enemies'
import type { WaveDef } from './types'

const FILES = 6, BLOCK_ROWS = 6
const size = (wave: WaveDef) => wave.groups.reduce((sum, g) => sum + g.count, 0)
export const HORDE_COMMANDERS = ['windbanner', 'tidepriest', 'stormchief']
const TROOPS = ['pikeling', 'scarab', 'pikeling', 'gremlin']

/** Leave the regular army in place. Rotate the light infantry through the entrances
 * in blocks so each road gets a break between volleys, even on a one-road map. */
function reinforce(wave: WaveDef, rows: number, lanes: number, lead: number, variant: number, limit: number, dense: boolean, commander?: string) {
  const blocks = Math.ceil(rows / BLOCK_ROWS)
  const start = 3
  const interval = dense ? Math.max(2.1, 4.8 / lanes) : Math.max(3, 6.5 / lanes)
  // Reserve time for the last block. Only compress the march on short waves.
  const stride = Math.min(interval, (limit - start - 3) / Math.max(1, blocks - 1))
  const first = wave.groups.length
  for (let i = 0; i < blocks; i++) {
    const path = (lead + i) % lanes
    // A road keeps the same marching speed so faster rear ranks never merge with the front.
    const escort = path === lead && commander && commander !== 'windbanner'
    const kind = escort ? 'pikeling' : TROOPS[variant < 0 ? path % 2 : (variant + path) % TROOPS.length]
    const depth = Math.ceil(rows / (blocks - i))
    const gap = Math.min(.66 / ENEMIES[kind].speed, (stride * lanes - 1.6) / (BLOCK_ROWS - 1))
    wave.groups.push({ kind, path, delay: start + i * stride, count: depth * FILES, gap, ranks: FILES, horde: true })
    rows -= depth
  }
  if (!dense || size(wave) < 100) return
  wave.horde = true
  if (!commander) return
  // The officer takes one soldier's place in the headcount, but always has
  // full strength. The priest and marshal march at the speed of pikelings.
  const front = wave.groups[first]
  wave.groups[wave.groups.length - 1].count--
  const delay = commander === 'stormchief' ? start - 1
    : commander === 'windbanner' ? start + front.gap * 1.5
    : start + Math.ceil(front.count / FILES) * front.gap
  wave.groups.push({ kind: commander, count: 1, path: lead, delay, gap: 1 })
}

// These maps already have particularly demanding flanking attacks or finales.
const SKIP = new Set([44, 62, 64, 77, 78])

export function addCampaignHordes(waves: WaveDef[], n: number, lanes: number, scale: number, marchTime: (w: number) => number) {
  if (n < 11 || SKIP.has(n)) return
  const sizes = waves.map(size)
  const used = new Set(sizes)
  const busy = sizes.reduce((t, s) => t + s, 0) > 125 * scale * waves.length
  // Prefer underpopulated ground waves. Protect the teaching waves, bosses,
  // airborne raids and the heavy-first timing of vanguards.
  const candidates = waves.flatMap((wave, i) => {
    if (i < 4 || wave.boss || wave.elite || wave.formation === 'vanguard'
      || wave.theme === 'air' || wave.theme === 'skyswarm') return []
    const score = sizes[i] + (wave.groups.some(g => g.ranks || g.drop) ? 80 : 0)
    return [{ wave, i, score }]
  }).sort((a, b) => a.score - b.score)
  const officers = HORDE_COMMANDERS.filter(kind => ENEMY_UNLOCK[kind] <= n).reverse()
  let first = -1
  for (const { wave, i } of candidates) {
    if (first >= 0 && Math.abs(i - first) < 3) continue
    const target = Math.max(105, (110 + (n - 11) * 3.6) * scale * (first < 0 ? 1 : .8))
    const maxRows = busy ? 12 : Math.min(36, Math.ceil((14 + n * .45) * scale))
    let rows = Math.max(4, Math.min(maxRows, Math.ceil((target - sizes[i]) / FILES)))
    while (rows >= 4 && used.has(sizes[i] + rows * FILES)) rows--
    if (rows < 4 || sizes[i] + rows * FILES < 100) continue
    const turn = officers.length ? (n - ENEMY_UNLOCK[officers[0]] + (first < 0 ? 0 : 1)) % officers.length : 0
    reinforce(wave, rows, lanes, (n + i) % lanes, n < 18 ? -1 : n + i, marchTime(i + 1), true, officers[turn])
    used.add(size(wave))
    if (first >= 0 || n < 20 || busy) break
    first = i
  }
}

export function addEndlessHorde(wave: WaveDef, w: number, lanes: number, lead: number, scale: number) {
  if (w <= 15) return
  // Numbers must grow every wave, including just after a boss. Alternate a
  // tightly packed assault with more widely separated escort companies.
  const rows = Math.min(30, Math.max(w >= 23 ? 11 : 2, 1 + Math.ceil((w - 15) * scale)))
  const dense = w >= 23 && w % 5 === 3
  const commander = dense ? HORDE_COMMANDERS[((w - 23) / 5) % HORDE_COMMANDERS.length] : undefined
  reinforce(wave, rows, lanes, lead, Math.floor(w / 5) + lead, 34, dense, commander)
}
