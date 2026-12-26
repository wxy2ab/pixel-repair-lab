// How much of the sky every corner of a figure or a building sees. Found out once when it is made: the body is filled into a coarse
// grid, and from every corner a few rays look for a way out of it. Corners between two parts, armpits and the underside of a roof stay dark.

/** Cells along the longest side of a body, with two of air around it, and how many cells far a ray looks. */
const CELLS = 26, FAR = 7
const RAYS = 22, WAY = Float32Array.from(Array.from({ length: RAYS }, (_, k) => { const y = 1 - (k + .5) / 11, a = k * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r] }).flat())
const grid = new Uint8Array(CELLS ** 3)

/** `ways` holds the normals of the corners, `each` numbers for every one of them. Triangles whose first corner is `loose` throw no shade: not everybody has them. */
export function opennessOf(spots: ArrayLike<number>, ways: ArrayLike<number>, each: number, index: ArrayLike<number>, loose?: (corner: number) => boolean): Float32Array {
  const many = spots.length / 3, out = new Float32Array(many)
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let k = 0; k < many * 3; k += 3) {
    const x = spots[k], y = spots[k + 1], z = spots[k + 2]
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z
  }
  const span = Math.max(x1 - x0, y1 - y0, z1 - z0) || 1, cell = span / (CELLS - 4), N = CELLS, by = 1 / cell
  grid.fill(0)
  for (let t = 0; t < index.length; t += 3) {
    if (loose?.(index[t])) continue
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3
    // In cells from here on.
    const ax = (spots[a] - x0) * by + 2, ay = (spots[a + 1] - y0) * by + 2, az = (spots[a + 2] - z0) * by + 2, ux = (spots[b] - spots[a]) * by, uy = (spots[b + 1] - spots[a + 1]) * by, uz = (spots[b + 2] - spots[a + 2]) * by, vx = (spots[c] - spots[a]) * by, vy = (spots[c + 1] - spots[a + 1]) * by, vz = (spots[c + 2] - spots[a + 2]) * by
    const long = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)), steps = Math.min(24, Math.ceil(long * 1.4) + 1)
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps - i; j++) { const u = i / steps, v = j / steps; grid[(((ax + ux * u + vx * v) | 0) * N + ((ay + uy * u + vy * v) | 0)) * N + ((az + uz * u + vz * v) | 0)] = 1 }
  }
  for (let k = 0; k < many; k++) {
    let nx = ways[k * each], ny = ways[k * each + 1], nz = ways[k * each + 2]; const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= size; ny /= size; nz /= size
    const x = (spots[k * 3] - x0) * by + 2 + nx * .9, y = (spots[k * 3 + 1] - y0) * by + 2 + ny * .9, z = (spots[k * 3 + 2] - z0) * by + 2 + nz * .9
    let open = 0, all = 0
    for (let r = 0; r < RAYS * 3; r += 3) {
      const wx = WAY[r], wy = WAY[r + 1], wz = WAY[r + 2], dot = wx * nx + wy * ny + wz * nz
      if (dot < .15) continue
      // Light from above counts more than light from below.
      const weight = dot * (1 + wy * .6); let free = 1; all += weight
      for (let s = 2; s <= FAR; s++) {
        const i = (x + wx * s) | 0, j = (y + wy * s) | 0, l = (z + wz * s) | 0
        if (i < 0 || j < 0 || l < 0 || i >= N || j >= N || l >= N) break
        if (grid[(i * N + j) * N + l]) { free = (s - 2) / 9; break }
      }
      open += weight * free
    }
    // It gets darker towards the ground, which hides half of the sky.
    out[k] = Math.max(.12, Math.min(1, (.22 + .86 * (all ? open / all : 1)) * Math.min(1, .62 + (spots[k * 3 + 1] - y0) / span * 1.1)))
  }
  return out
}
