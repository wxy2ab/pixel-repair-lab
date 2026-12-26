// The grain of things: two small pictures that repeat without a seam. Skin, stone, bark, soil and water all take their irregularity
// from them, so that no shader has to work out noise for every point of the picture.
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { Scene } from '@babylonjs/core/scene'

const hashed = (x: number, y: number, seed: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296 }
const soft = (u: number) => u * u * u * (u * (u * 6 - 15) + 10)
/** Noise on a grid of `cells` by `cells` that joins up with itself. */
function layer(size: number, cells: number, seed: number, into: Float32Array, by: number) {
  const step = cells / size, grid = new Float32Array(cells * cells)
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) grid[j * cells + i] = hashed(i, j, seed)
  for (let y = 0; y < size; y++) {
    const v = y * step, j = Math.floor(v), fv = soft(v - j), j1 = (j + 1) % cells
    for (let x = 0; x < size; x++) {
      const u = x * step, i = Math.floor(u), fu = soft(u - i), i1 = (i + 1) % cells, a = grid[j * cells + i], b = grid[j * cells + i1], c = grid[j1 * cells + i], d = grid[j1 * cells + i1]
      into[y * size + x] += (a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv) * by
    }
  }
}
const picture = (scene: Scene, data: Uint8Array, size: number) => {
  const texture = new RawTexture(data, size, size, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE)
  texture.wrapU = texture.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE; texture.anisotropicFilteringLevel = 4
  return texture
}
const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))

let grains: { size: number; grain: Uint8Array; cells: Uint8Array } | null = null
function made(size: number) {
  if (grains?.size === size) return grains
  const soil = new Float32Array(size * size), fine = new Float32Array(size * size), streak = new Float32Array(size * size)
  for (const [cells, by] of [[8, .5], [16, .27], [32, .15], [64, .08]] as const) layer(size, cells, cells, soil, by)
  layer(size, size / 4, 91, fine, .6); layer(size, size / 2, 92, fine, .4)
  // Long strands along one way, for hair, grass and wood.
  { const across = size / 4, along = 8, grid = new Float32Array(across * along); for (let k = 0; k < grid.length; k++) grid[k] = hashed(k % across, Math.floor(k / across), 17); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * across, v = y / size * along + hashed(Math.floor(u), 0, 5) * along, i = Math.floor(u), j = Math.floor(v), fu = soft(u - i), fv = soft(v - j), at = (a: number, b: number) => grid[(b % along) * across + a % across]; streak[y * size + x] = (at(i, j) * (1 - fv) + at(i, j + 1) * fv) * (1 - fu) + (at(i + 1, j) * (1 - fv) + at(i + 1, j + 1) * fv) * fu } }
  const grain = new Uint8Array(size * size * 4), cells = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = y * size + x, right = y * size + (x + 1) % size, down = ((y + 1) % size) * size + x, slope = size / 26
    grain[k * 4] = byte((soil[k] - .5) * 1.5 + .5); grain[k * 4 + 1] = byte((soil[right] - soil[k]) * slope + .5); grain[k * 4 + 2] = byte((soil[down] - soil[k]) * slope + .5); grain[k * 4 + 3] = byte((fine[k] - .5) * 1.5 + .5)
  }
  // Cells like cobbles, cracks and scales: how near the middle of its own one, how far from the edge, and which one it is.
  const many = 12, spots = Array.from({ length: many * many }, (_, k) => [k % many + .15 + hashed(k, 1, 3) * .7, Math.floor(k / many) + .15 + hashed(k, 2, 3) * .7, hashed(k, 3, 3)])
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + (soil[y * size + x] - .5) * size * .035) / size * many, v = (y + (soil[x * size + y] - .5) * size * .035) / size * many, i = Math.floor(u), j = Math.floor(v)
    let near = 9, next = 9, who = 0, nx = 0, ny = 0, mx = 0, my = 0
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const c = (i + p + many) % many, r = (j + q + many) % many, s = spots[r * many + c], sx = s[0] - c + i + p, sy = s[1] - r + j + q, d = Math.hypot(sx - u, sy - v); if (d < near) { next = near; mx = nx; my = ny; near = d; nx = sx; ny = sy; who = s[2] } else if (d < next) { next = d; mx = sx; my = sy } }
    const edge = Math.abs(((nx + mx) / 2 - u) * (mx - nx) + ((ny + my) / 2 - v) * (my - ny)) / (Math.hypot(mx - nx, my - ny) || 1), k = (y * size + x) * 4
    cells[k] = byte(near * .9); cells[k + 1] = byte(edge * 2.2); cells[k + 2] = byte(who); cells[k + 3] = byte((streak[y * size + x] - .5) * 1.25 + .5)
  }
  return grains = { size, grain, cells }
}
/** `grain`: height, its slope to the right and down, fine specks. `cells`: middle, edge, which cell, strands. */
export function weave(scene: Scene, size: 256 | 512) { const { grain, cells } = made(size); return { grain: picture(scene, grain, size), cells: picture(scene, cells, size) } }
