// Everything around the town that is only there to be looked at: the coast with its woods, beach and harbour, the bay, the
// clouds that still hide the other isles, and the hills on the far shore.
import * as THREE from 'three'
import { coastY, HEAD, HEAD_PATH, QUAY, RUN, SEA, SHORE, SPRING } from '../coast'
import { ISLES, type LandId } from '../isles'
import { BOX, BRIDGES, dice, noise, type XZ } from '../world'
import { Clouds } from './clouds'
import type { SeasonLook } from './daylight'
import { shadeOf, type Plants, type Tree } from './flora'
import { earthMaterial, geometry, ROOT, turfMaterial, type Turf, type WaterWays } from './ground'
import { crests, hills } from './hills'
import { FROM } from './lands'
import type { Look } from './look'
import { CoastMap, type Relief, type ShelterMap } from './maps'
import { sea, type Sea } from './sea'
import { fromProps } from './shore'
import type { SkyLook } from './sky'

const line = (p: XZ, a: XZ, b: XZ) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) }
const lines = (p: XZ, list: readonly XZ[]) => { let best = 99; for (let i = 1; i < list.length; i++) best = Math.min(best, line(p, list[i - 1], list[i])); return best }
/** Nothing grows on paths, on the quay, by the spring, where a bridge begins or where people have put something. */
export const kept = (x: number, z: number) => { const p = { x, z }; return Math.min(Math.hypot(x - HEAD.x, z - HEAD.z) - HEAD.r, lines(p, HEAD_PATH) - 1.1, lines(p, RUN) - 1.3, Math.hypot(x - SPRING.pool.x, z - SPRING.pool.z) - SPRING.pool.r - .7, x > BOX.x1 - 1 ? Math.max(QUAY.x0 - 1.4 - x, QUAY.z0 - 1.6 - z) : 9, fromProps(x, z) - .3, ...BRIDGES.map(b => line(p, b.a, b.b) - 2.2)) }
const outside = (x: number, z: number) => x < BOX.x0 || x > BOX.x1 || z < BOX.z0
/** From the town one looks up to the clearing on the headland: nothing tall grows in between. */
const vista = (x: number, z: number) => { const dz = z - HEAD.z; return dz > 1 && dz < 13 && Math.abs(x - HEAD.x - .4 * dz) < 5.2 + .3 * dz }
function wilderness(relief: Relief): Tree[] {
  const roll = dice(6120), out: Tree[] = [], grid = { at: (x: number, z: number) => relief.shore(x, z) }
  const wild = (n: number, x0: number, x1: number, z0: number, z1: number, gap: number, pick: (x: number, z: number, h: number) => Tree['kind'] | undefined, size = 1, steep = .72) => {
    for (let i = 0; i < n; i++) { const x = x0 + roll() * (x1 - x0), z = z0 + roll() * (z1 - z0); if (!outside(x, z) || kept(x, z) < .4) continue; const h = grid.at(x, z); if (h < SEA + 1.5 || relief.slope(x, z, grid).y < steep || out.some(t => Math.hypot(t.x - x, t.z - z) < gap * (t.kind === 'bush' ? .6 : 1))) continue; const kind = pick(x, z, h); if (!kind) continue; const t: Tree = { kind, x, z, s: size * (.8 + .4 * roll()), turn: roll() * 6.28, tone: roll() }; if (kind === 'bush' || !vista(x, z)) out.push(t) }
  }
  const wood = (x: number, z: number) => noise(x * .13 + 4, z * .13)
  // Blossom round the clearing on the headland, tall pines behind it.
  for (let i = 0; i < 6; i++) { const a = -2.6 + i * .62, x = HEAD.x + Math.cos(a) * (HEAD.r + 1.1), z = HEAD.z + Math.sin(a) * (HEAD.r + .9); if (lines({ x, z }, HEAD_PATH) > 1.4 && grid.at(x, z) > SEA + 2) out.push({ kind: 'blossom', x, z, s: .95 + roll() * .2, turn: roll() * 6.28, tone: roll() }) }
  wild(900, SHORE.x0, -33, -31, -8, 1.7, (x, z, h) => h > 3.6 && wood(x, z) > .4 || roll() < .3 ? 'pine' : roll() < .3 ? 'birch' : 'oak', 1.06)
  wild(700, 33, SHORE.x1, -46, -9, 1.75, (x, z, h) => h > 4.4 && roll() < .7 || wood(x, z) > .58 ? 'pine' : roll() < .4 ? 'birch' : 'oak', 1.06)
  wild(700, -36, 34, -36, -26.6, 1.75, (x, z, h) => h > 4 || wood(x, z) > .5 ? 'pine' : roll() < .3 ? 'birch' : 'oak', 1.04)
  wild(1500, -42, -17, -56, -30, 1.3, () => 'pine', .92, .56)
  wild(160, -40, -33, -9, 9, 2.1, () => roll() < .6 ? 'birch' : 'oak', .9); wild(160, 33, 38, -11, 12, 2.1, (_x, z) => z > 4 ? 'birch' : 'oak', .92)
  // On the dunes only a few old pines hold out against the wind.
  wild(70, -44, -34, 9, 22.4, 4.4, () => 'pine', .84); wild(400, SHORE.x0, SHORE.x1, -46, 22.6, 1.5, (x, z) => noise(x * .4, z * .4 + 8) > .55 ? 'bush' : undefined, .8)
  return out
}

export type CoastParts = { look: Look; sky: SkyLook; relief: Relief; shelter: ShelterMap; tints: SeasonLook; plants: Plants; streams: WaterWays; direct: boolean; soft: boolean; rich: number }
export class Coast {
  readonly group = new THREE.Group(); readonly bay: Sea; readonly trees: Tree[] = []; private readonly detail = new THREE.Group(); private clouds: Clouds | null = null; private readonly road = new CoastMap()
  /** For every isle how thickly the clouds lie on it: 1 nothing can be seen, 0 all gone. */
  private readonly hidden = { value: ISLES.map(() => 1) }; private stale = true
  constructor(private readonly o: CoastParts) { this.bay = sea(o.look, o.sky, o.streams.rain, o.direct); this.group.add(this.bay.group, this.detail) }
  slices(): (() => void)[] {
    const { look, sky, relief, shelter, tints, plants, direct, rich } = this.o, turf: Turf = { road: this.road, tints, base: new THREE.Vector3(0, -99, 0), theme: new THREE.Vector4(1, 1, 1, 0), glint: 0, shift: new THREE.Vector3(), shore: true }, round = new THREE.Sphere(new THREE.Vector3(0, 4, -16), 74), high = (x: number, z: number) => relief.coast.at(x, z)
    return [
      ...this.bay.slices,
      () => { this.group.add(this.ground(turf)) }, () => { this.group.add(this.cut()) },
      () => { this.trees.push(...wilderness(relief)); shelter.paint('coast', [], this.trees.map(shadeOf)) },
      () => { for (const m of plants.stand(this.trees, 'glen', high, round)) this.group.add(m) },
      () => { for (const m of plants.verge(turf, high, { ...SHORE, x0: SHORE.x0 + 4, x1: SHORE.x1 - 4, z0: -40 }, (x, z) => !outside(x, z) || kept(x, z) < .1 || relief.slope(x, z, { at: high }).y < .8 ? 0 : { grass: high(x, z) - SEA > 1.7 ? .3 + .7 * noise(x * .28, z * .28) : high(x, z) - SEA > .9 && noise(x * .5, z * .5) > .5 ? .5 : 0 }.grass, round)) this.detail.add(m) },
      () => { this.group.add(hills(look, sky, tints, { direct, rich })) }, ...(rich > .5 ? [() => { this.group.add(crests(look, tints, { direct, rich })) }] : []),
      () => { this.clouds = new Clouds(look, sky, this.bay, this.hidden, { direct, rich: this.o.soft ? .3 : rich }); this.group.add(this.clouds.mesh) },
    ]
  }
  /** The ground outside the valley, as far as it can be seen through the water. */
  private ground(turf: Turf) {
    const { look, relief, direct } = this.o, { coast } = relief, { nx, nz, y } = coast, xyz: number[] = [], normals: number[] = [], index: number[] = [], ids = new Int32Array(nx * nz).fill(-1), all = { at: (x: number, z: number) => relief.shore(x, z) }
    const id = (k: number) => { if (ids[k] < 0) { const x = SHORE.x0 + k % nx / 2, z = SHORE.z0 + Math.floor(k / nx) / 2, n = relief.slope(x, z, all); ids[k] = xyz.length / 3; xyz.push(x, y[k], z); normals.push(n.x, n.y, n.z) } return ids[k] }
    for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) {
      const k = j * nx + i, x = SHORE.x0 + i / 2, z = SHORE.z0 + j / 2; if (x > BOX.x0 && x <= BOX.x1 && z > BOX.z0) continue; if (Math.max(y[k], y[k - 1], y[k - nx], y[k - nx - 1]) < SEA - .5) continue
      const a = k - nx - 1, b = k - nx, c = k - 1; index.push(...(Math.abs(y[k] - y[a]) > Math.abs(y[c] - y[b]) ? [a, c, b, b, c, k] : [a, c, k, a, k, b]).map(id))
    }
    const mesh = new THREE.Mesh(geometry(xyz, index, {}, normals), turfMaterial(look, turf, direct)); mesh.receiveShadow = true; mesh.castShadow = true; return mesh
  }
  /** On both sides of the valley the coast is cut open like the valley itself. */
  private cut() {
    const { look, sky, tints, direct } = this.o, xyz: number[] = [], normals: number[] = [], index: number[] = [], z = BOX.z1
    for (const [from, to] of [[SHORE.x0, BOX.x0], [BOX.x1, SHORE.x1]] as const) { const n = (to - from) * 2, first = xyz.length / 3; for (let i = 0; i <= n; i++) { const x = from + i / 2; xyz.push(x, coastY(x, z), z, x, ROOT, z); normals.push(0, 0, 1, 0, 0, 1); if (i) { const k = first + i * 2; index.push(k - 2, k - 1, k, k, k - 1, k + 1) } } }
    const mesh = new THREE.Mesh(geometry(xyz, index, {}, normals), earthMaterial(look, sky, { value: tints.grassA }, direct)); mesh.receiveShadow = true; return mesh
  }
  /** `away` tells for every isle how far it is from its place: 1 all the way out, 0 arrived. */
  update(s: { camera: THREE.Camera; d: number; eye: XZ; away(land: LandId): number }) {
    let changed = this.stale; this.stale = false
    for (const [n, i] of ISLES.entries()) { const away = s.away(i.id), shown = 1 - Math.min(1, away / .4), hidden = away >= .97 ? 1 : away * .72; if (Math.abs(this.bay.shown.value[n] - shown) > .003 || Math.abs(this.hidden.value[n] - hidden) > .003 || shown === 1 && this.bay.shown.value[n] !== 1) { this.bay.shown.value[n] = shown; this.hidden.value[n] = hidden; const [dx, , dz] = FROM[i.id]; this.bay.places.value[n].set(i.x + dx * away, i.z + dz * away, i.rx, i.rz); changed = true } }
    this.clouds?.update(s.camera, changed); const dx = Math.max(-46 - s.eye.x, 0, s.eye.x - 46); this.detail.visible = s.d < 134 && dx < 20
  }
  dispose() { this.clouds?.dispose(); this.bay.shores.texture.dispose(); this.road.texture.dispose(); this.group.traverse(o => { const m = o as THREE.Mesh; if (m === this.clouds?.mesh) return; m.geometry?.dispose(); for (const one of [m.material, m.customDepthMaterial].flat()) one?.dispose(); if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose() }) }
}
