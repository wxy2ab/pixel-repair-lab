// The lands of the town: the valley, every isle that has been reached, and the next one, which comes closer as the town
// prospers. A land is put together in short steps, so that it can arrive while somebody is playing.
import * as THREE from 'three'
import { opens, prosperity, type Glen } from '../glen'
import { isleById } from '../isles'
import { isSpan, STAGES } from '../works'
import { dice, LANDS, type LandId } from '../world'
import type { SeasonLook } from './daylight'
import { plantTrees, type Plants } from './flora'
import { cutFaces, terrain, type HallLights, type Turf, type WaterWays } from './ground'
import { isleGround, lilies, lilyPond, turfOf } from './isle'
import { solidMaterial, type Look } from './look'
import { areaOf, RoadMap, type Relief, type ShelterMap } from './maps'
import type { SkyLook } from './sky'
import type { Country } from './town'

type Far = Exclude<LandId, 'glen'>
/** Where an isle comes from, measured from its own place: from further out, low in the clouds that lie on the water. */
export const FROM: Readonly<Record<Far, readonly [number, number, number]>> = { wish: [-30, -6, -5], herb: [30, -6, -5], mount: [2, -7, -30], haven: [17, -6, -24], star: [-17, -8, -24] }
type Shore = Country & { /** Grass and flowers, only worth drawing from close by. */ detail: THREE.Group; shift: THREE.Vector3; /** 1 as far out as it can be seen, 0 at its own place. */ away: number }

export class Lands {
  readonly group = new THREE.Group()
  /** Every land that is ready to be seen. */
  readonly all = new Map<LandId, Shore>()
  /** How far a land is from its place, for the clouds around it. */
  away(land: LandId) { return this.all.get(land)?.away ?? 1 }
  private readonly begun = new Set<LandId>(); private readonly queue: (() => void)[] = []; private pads: THREE.Material | null = null
  constructor(private readonly o: { look: Look; sky: SkyLook; relief: Relief; shelter: ShelterMap; tints: SeasonLook; plants: Plants; streams: WaterWays; halls: HallLights; /** How far the inlay of the great square has come. */ square: { value: number }; direct: boolean; soft: boolean }) { this.group.add(o.streams.group) }
  /** Lands that belong in the picture now: open ones, one that wants its bridge, and in the free valley the next to come. */
  wanted(g: Glen): LandId[] {
    const next = STAGES[g.stage]?.land, coming = !g.chapter && g.can.includes('stage') && !this.o.soft
    return LANDS.filter(l => opens(g, l) || l === g.near || g.sites.some(s => isSpan(s.work) && s.work === isleById.get(l as Far)?.span) || coming && l === next)
  }
  /** What has to be done before a land can be shown. */
  slices(land: LandId): (() => void)[] {
    if (this.begun.has(land)) return []; this.begun.add(land)
    const { look, relief, shelter, tints, plants, streams, halls, direct } = this.o, group = new THREE.Group(), detail = new THREE.Group(), area = areaOf(land), wide = Math.hypot(area.x1 - area.x0, area.z1 - area.z0) / 2, glen = land === 'glen', isle = isleById.get(land as Far), shift = new THREE.Vector3()
    const c: Shore = { land, group, detail, shift, away: 0, road: null as never, trees: [], round: new THREE.Sphere(new THREE.Vector3((area.x0 + area.x1) / 2, (isle?.y ?? 0) + 3, (area.z0 + area.z1) / 2), wide + 3) }; let turf: Turf | undefined; group.add(detail)
    const list = [
      () => { relief.of(land); if (!glen) shelter.lay(land) },
      () => { const road = new RoadMap(land); Object.assign(c, { road }); turf = isle ? turfOf(isle, road, tints, shift) : { road, tints, base: new THREE.Vector3(), theme: new THREE.Vector4(1, 1, 1, 0), glint: 0, shift, square: this.o.square } },
      () => { group.add(isle ? isleGround(look, relief, isle, turf!, direct) : terrain(look, relief, turf!, direct)) },
      () => { Object.assign(c, { trees: plantTrees(relief, land) }) },
      () => { for (const m of plants.stand(c.trees, land, (x, z) => relief.of(land).at(x, z), c.round)) group.add(m) },
      () => { for (const m of plants.meadow(land, relief, turf!, c.round)) detail.add(m) },
    ]
    if (glen) list.push(() => { group.add(cutFaces(look, this.o.sky, relief.glen, halls, { value: tints.grassA }, direct)) }); else if (isle!.y > 3) list.push(() => { for (const m of plants.rim(land as Far, relief, c.round)) group.add(m) })
    if (land === 'wish') list.push(() => { this.pads ??= solidMaterial(look, { direct, side: THREE.DoubleSide, snow: false }); const pads = new THREE.Mesh(lilies(dice(311)), this.pads); pads.receiveShadow = true; group.add(lilyPond(streams), pads) })
    return [...list, () => { this.all.set(land, c); this.group.add(group) }]
  }
  /** How far out a land is at the moment. */
  private awayOf(g: Glen, land: LandId) {
    if (land === 'glen' || opens(g, land) || land === g.near || g.sites.some(s => s.work === isleById.get(land)?.span)) return 0
    const next = STAGES[g.stage]; return next?.land === land ? 1 - .58 * Math.min(1, prosperity(g) / Math.max(1, next.needs)) : 1
  }
  private asked = -1
  /** Looks after what is missing and lets isles drift. `eye` is where the picture is centred, `d` how far away it is taken from. */
  update(g: Glen, s: { now: number; dt: number; eye: { x: number; z: number }; d: number; calm: boolean }) {
    // A new land is started at most once a second and then built bit by bit.
    if (Math.floor(s.now) !== this.asked) { this.asked = Math.floor(s.now); for (const l of this.wanted(g)) this.queue.push(...this.slices(l)); for (const c of this.all.values()) this.drift(g, c, s) }
    const slice = this.queue.shift(); if (slice) slice()
    for (const c of this.all.values()) {
      if (c.away > 0) this.drift(g, c, s)
      const a = areaOf(c.land), dx = Math.max(a.x0 - s.eye.x, 0, s.eye.x - a.x1), dz = Math.max(a.z0 - s.eye.z, 0, s.eye.z - a.z1); c.detail.visible = c.away < .004 && s.d < 134 && Math.hypot(dx, dz) < Math.max(14, s.d * .4)
    }
  }
  private drift(g: Glen, c: Shore, s: { now: number; dt: number; calm: boolean }) {
    if (c.land === 'glen') return; const want = this.awayOf(g, c.land), was = c.shift.lengthSq() === 0 && c.away === 0 && want > 0
    c.away = was || s.calm ? want : c.away + (want - c.away) * (1 - Math.exp(-s.dt * .3)); if (!want && c.away < .0004) c.away = 0
    const from = FROM[c.land]; c.shift.set(from[0] * c.away, from[1] * c.away + Math.sin(s.now * .37) * Math.min(.3, c.away * 4), from[2] * c.away); c.group.position.copy(c.shift); c.group.visible = c.away < .97
  }
  /** Shows a land in its right place at once. */
  settle(g: Glen) { for (const c of this.all.values()) this.drift(g, c, { now: 0, dt: 0, calm: true }) }
  /** An isle on its way, for a finger that points at it. */
  passing(ray: THREE.Ray): { land: LandId; far: number } | null {
    let best: { land: LandId; far: number } | null = null; const v = new THREE.Vector3(), ball = new THREE.Sphere()
    for (const c of this.all.values()) { if (c.land === 'glen') continue; ball.copy(c.round); ball.center.add(c.shift); ball.radius *= .72; const hit = ray.intersectSphere(ball, v); if (hit) { const far = hit.distanceTo(ray.origin); if (!best || far < best.far) best = { land: c.land, far } } }
    return best
  }
  dispose() {
    for (const c of this.all.values()) c.road?.texture.dispose()
    this.group.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const one of [m.material, m.customDepthMaterial].flat()) one?.dispose(); if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose() }); this.pads?.dispose()
  }
}
