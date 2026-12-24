// Everything people have built: houses and workshops, main buildings, building sites, fields, and the halls below. It
// follows the simulation and changes only what has changed there. Trees, yards and bridges have files of their own.
import * as THREE from 'three'
import { gradeOf } from '../core'
import { hourOf, mainLevel, opens, seasonOf, seasonsOf, tierOf, type Folk, type Glen, type Site } from '../glen'
import { isLoft, type GraceId, type LoftId } from '../lofts'
import { TABLES } from '../places'
import { isMain, isSpan } from '../works'
import { BOARD, BOX, BRIDGES, dice, doorOf, ease, FIELDS, landOfPlot, mix, plotById, ROOMS, ROOT_GATE, SHAFT, SQUARE, TREE, WELL, type CivicId, type LandId, type MainId, type Plot, type RoomId, type XZ } from '../world'
import { AltarFire, altarGems, altarLevel, EMBER, HUES } from './altar'
import { Beads } from './beads'
import { Crossings } from './crossings'
import { Glades } from './glades'
import { Waterside } from './shore'
import type { SeasonLook } from './daylight'
import { around, graded, letGo } from './far'
import { avenue, shadeOf, trunkGeometry, type Plants, type Tree } from './flora'
import { groves } from './tokens'
import { nookFor, sizeOf, type Taken } from './graces'
import type { HallLights } from './ground'
import { modelOf } from './folk'
import type { Kit, Paint } from './kit'
import { drawn, heap, opened, parted, peakOf, ROOTED, SEATS, soar, soars, stretched } from './lofts'
import type { Rock } from './routes'
import { solidMaterial, type Look } from './look'
import type { CharmMap, Lamp, LampMap, Relief, RoadMap, Shade, ShelterMap } from './maps'
import { CHIMNEYS, FIRES, LATE, loftPaint, paintOf, TURNS, type Turning } from './paints'
import { D, fromPlot, lend, lightWith, merged, meshOf, spot, type Head, type Piece } from './pieces'
import { COURSE, course, courseAt, layers, type Layer } from './tower'
import { fell, GreatTree, healingCrown } from './tree'
import { Yard } from './yards'

type House = { id: string; plot: Plot; land: LandId; model: string; group: THREE.Group; /** Whatever moves up there goes up with the roof. */ top: THREE.Group; /** The top of a main building, and how far it still has to rise. */ sky: THREE.Group; climb: number; upper: THREE.Mesh | null; rooted: number; body: THREE.Mesh | null; roof: THREE.Mesh | null; inside: THREE.Mesh | null; crown: THREE.Mesh | null; turning: { way: Turning; o: THREE.Object3D }[]; lift: number; pop: number; box: THREE.Box3; /** How high the roof was before any floor went in under it. */ ridge: number; grown: boolean; now: number; to: number; /** Shapes made for this house alone. */ own: THREE.BufferGeometry[] } & Looks
/** The state a building is in: its level, for the temple the season whose door is open, its coat of paint, and all of that in one word. */
type Looks = { level: number; season: number; coat: number; /** Floors on top of the first ones, and the one that is being put in under the roof. */ lofts: readonly LoftId[]; gap?: LoftId; /** Gems of the altar that have been lit. */ gems?: readonly string[]; look: string }
type Work = { group: THREE.Group; /** Up to which height the new walls stand by now. */ cut: number; low: number; high: number; own?: THREE.BufferGeometry }
export type Chimney = XZ & { y: number; plot: string }
/** A land that can be seen: its ground, what grows there and the picture of its roads. */
export type Country = { land: LandId; group: THREE.Group; road: RoadMap; trees: readonly Tree[]; round: THREE.Sphere }

/** Where work that belongs to nobody's plot is heaped up. */
const HEAPS: Readonly<Record<string, XZ>> = { footbridge: { x: -7.6, z: -7.4 }, lamps: { x: SQUARE.x + 4.6, z: SQUARE.z + 1.6 }, paving: { x: .3, z: 5.2 }, avenue: { x: 8.7, z: .2 }, plaza: { x: 5.8, z: 5.1 }, riverlight: { x: -4, z: 11.6 }, woodlight: { x: -23.4, z: -11.8 } }
/** Where a building site is, for marks and taps. */
export function siteSpot(s: Pick<Site, 'work' | 'plot'>): XZ { const b = isSpan(s.work) ? BRIDGES.find(q => q.id === s.work) : undefined; return plotById.get(s.plot) ?? FIELDS.find(f => f.id === s.plot) ?? b?.a ?? HEAPS[s.work] ?? HEAPS.lamps }

export type TownParts = { look: Look; kit: Kit; relief: Relief; shelter: ShelterMap; lampMap: LampMap; charms: CharmMap; /** Trees on the coast, and the inlay of the great square. */ wild: readonly Tree[]; square: { value: number }; plants: Plants; lands: ReadonlyMap<LandId, Country>; tints: SeasonLook; halls: HallLights; night: { value: number }; direct: boolean; rich: number }
export class Town {
  readonly group = new THREE.Group()
  readonly houses = new Map<string, House>()
  readonly smoke: Chimney[] = []
  /** Lamp heads, for a little halo at night. */
  heads: Head[] = []
  /** Tops of roofs where birds like to sit. */
  readonly perches: (XZ & { y: number; plot: string })[] = []
  readonly tree: GreatTree; readonly crossings: Crossings; private readonly shore: Waterside; private readonly beads: Beads; private readonly glades: Glades; private woods = 0
  private readonly wall: THREE.ShaderMaterial; /** Snow does not stay where a fire burns below the roof. */ private readonly warm: THREE.ShaderMaterial; private readonly ghost: THREE.ShaderMaterial; private readonly room: THREE.ShaderMaterial; private readonly thing: THREE.ShaderMaterial; private readonly cutting: THREE.ShaderMaterial; private readonly hall: THREE.ShaderMaterial; private readonly soft: THREE.ShaderMaterial; private readonly cutDepth: THREE.ShaderMaterial
  private readonly own = new Set<THREE.BufferGeometry>(); private readonly yards = new Map<LandId, Yard>(); private readonly grounds = new Map<LandId, string>(); private readonly groves = new Map<LandId, { meshes: THREE.InstancedMesh[]; trees: Tree[] }>(); private readonly works = new Map<string, Work>()
  private lampSignature = ''; private cropSignature = ''; private peeked = ''; private first = true; private last = -1; private stale = true; private leaves: Tree[] = []; private plaza = 0; private trial: { id: string; coat: number } | null = null; private lanterns: Head[] = []; private readonly fire4: AltarFire; private sacred: string | null = null
  private readonly crops = new Map<string, THREE.InstancedMesh>(); private readonly beds = new Map<string, { x: number; y: number; z: number; turn: number; tone: number }[]>()
  private readonly rooms = new Map<RoomId, { woken: THREE.Mesh | null; prize: THREE.Mesh | null; lamp: THREE.Mesh; now: number; awake: number }>()
  private readonly strings = new THREE.Group(); private readonly flags: THREE.Mesh; private readonly feast = new THREE.Group(); private readonly lampions: THREE.InstancedMesh[] = []; private readonly fire: THREE.Mesh
  private readonly blankets: THREE.InstancedMesh; private readonly easels: THREE.InstancedMesh; private readonly snowman: THREE.Mesh

  constructor(private readonly o: TownParts) {
    const { look, kit, direct, halls, relief, night } = o
    this.wall = solidMaterial(look, { direct }); this.warm = solidMaterial(look, { direct, snow: false }); this.ghost = solidMaterial(look, { direct, ghost: true }); this.room = solidMaterial(look, { direct, inside: true, snow: false }); this.thing = solidMaterial(look, { direct, lamp: night, yields: true }); this.hall = solidMaterial(look, { direct, halls, snow: false }); this.soft = solidMaterial(look, { direct, sway: true })
    this.cutting = solidMaterial(look, { direct, cut: true, side: THREE.DoubleSide }); const uCut = { value: 0 }
    this.cutDepth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uCut }, vertexShader: 'varying vec2 vZW; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; vZW = gl_Position.zw; }', fragmentShader: '#include <packing>\n varying vec2 vZW; varying float vY; uniform float uCut; void main() { if (vY > uCut) discard; gl_FragColor = packDepthToRGBA(.5 * vZW.x / vZW.y + .5); }' })
    this.tree = new GreatTree({ look, kit, relief, atlas: o.plants.atlas, tints: o.tints, direct, rich: o.rich, wall: this.wall, thing: this.thing }); this.crossings = new Crossings({ kit, relief, thing: this.thing, night }); this.shore = new Waterside({ look, kit, relief, thing: this.thing, direct }); this.beads = new Beads(look, { direct, rich: o.rich }); this.glades = new Glades({ look, relief, trees: [...o.lands.get('glen')?.trees ?? [], ...o.wild], night, direct, rich: o.rich })
    this.fire4 = new AltarFire(look, { direct, rich: o.rich }); this.group.add(this.fire4.mesh, this.beads.mesh, this.glades.group, this.tree.group, this.crossings.group, this.shore.group, this.strings, this.feast)
    // Crops, one shape for all plants of a kind.
    for (const f of FIELDS) { const roll = dice(f.id.length * 31 + f.x), nx = Math.floor((f.w - .5) / .72), nz = Math.floor((f.d - .5) / .85), list: { x: number; y: number; z: number; turn: number; tone: number }[] = [], a = f.turn * D; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const u = (i - (nx - 1) / 2) * .72 + (roll() - .5) * .12, v = (j - (nz - 1) / 2) * .85 + (roll() - .5) * .08, x = f.x + u * Math.cos(a) + v * Math.sin(a), z = f.z - u * Math.sin(a) + v * Math.cos(a); list.push({ x, z, y: relief.at(x, z), turn: roll() * 360, tone: roll() }) } this.beds.set(f.id, list) }
    for (const kind of ['sprout', 'cabbage', 'wheat', 'pumpkin', 'greens']) { const shape = kit.build([{ m: kind }], { split: 9, key: 'crop-' + kind }), mat = shape.getAttribute('kind'); for (let i = 0; i < mat.count; i++) mat.setY(i, .34); const mesh = new THREE.InstancedMesh(shape, this.soft, 240); mesh.count = 0; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(-25, 1, 12), 14); mesh.castShadow = !direct; mesh.receiveShadow = true; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); graded(mesh); this.crops.set(kind, mesh); this.group.add(mesh) }
    const few = (m: string, n: number) => { const mesh = new THREE.InstancedMesh(kit.build([{ m }], { split: 3, key: m }), this.thing, n); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); return graded(mesh, around) }
    this.blankets = few('picnic', 8); this.easels = few('easel', 8)
    this.snowman = meshOf(kit.build([{ m: 'snowman' }], { key: 'snowman' }), this.thing); this.snowman.position.set(2, relief.at(2, 5.9), 5.9); this.snowman.rotation.y = 14 * D; this.group.add(this.snowman)
    this.flags = this.decorate()
    this.fire = meshOf(kit.build([{ m: 'campfire' }], { key: 'campfire' }), this.thing); this.fire.position.set(SQUARE.x, relief.at(SQUARE.x, SQUARE.z), SQUARE.z); this.fire.visible = false; this.group.add(this.fire)
    for (const [i, t] of TABLES.entries()) { const m = meshOf(this.shape('feast', ['root', 'glow', 'abc'[i]])!, this.thing); m.position.set(t.x, relief.at(t.x, t.z), t.z); m.rotation.y = t.face * D; this.feast.add(m) } this.feast.visible = false
    this.furnish()
  }
  private shape(m: string, joints: readonly string[], paint?: Paint, split = this.o.direct ? 1.7 : .85) { const have = joints.filter(j => this.o.kit.has(m, j)); if (!have.length) return null; const key = `${m}:${have.join('+')}:${split}`, g = this.o.kit.build([{ m, j: have }], { split, key }); return paint ? this.o.kit.painted(g, paint, key + JSON.stringify(paint)) : g }

  // ---- Houses ------------------------------------------------------------------------------------------------------
  private lookOf(g: Glen, id: string): Looks {
    if (id === 'tower') return { level: g.tower.length, season: 0, coat: 0, lofts: [], look: seasonsOf(g) }
    if (id === 'altar') { const gems = altarGems(g); return { level: altarLevel(g), season: 0, coat: 0, lofts: [], gems, look: gems.join() } }
    const level = isMain(id) ? mainLevel(g, id as MainId) : gradeOf(g, id), season = id === 'temple' ? seasonOf(g) : 0, coat = this.trial?.id === id ? this.trial.coat : g.coats[id] ?? 0, lofts = (g.lofts[id] ?? []).filter(isLoft), coming = g.sites.find(s => s.plot === id)?.loft, gap = coming && isLoft(coming) ? coming : undefined; return { level, season, coat, lofts, gap, look: `${level}s${season}c${coat}${lofts.join()}+${gap ?? ''}` }
  }
  /** Shows a building in another colour before anybody pays for the paint. Answers whether it is the first colour somebody tries on this building. */
  tryCoat(trial: { id: string; coat: number } | null): boolean { const first = trial?.id !== this.trial?.id; if (!first && trial?.coat === this.trial?.coat) return false; this.trial = trial; this.stale = true; return first }
  /** Which joints belong to the walls and which come off with the roof. Whatever cannot be opened is a single shape. */
  private parts(model: string, level: number, grown: boolean, season = 0, gems: readonly string[] = []): { body: string[]; roof: string[] } {
    const more = ['l2', 'l3', 'l4'].slice(0, Math.max(0, level - 1)), doors = model === 'temple' ? [0, 1, 2, 3].map(i => (i === season ? 'open' : 'shut') + i) : [], body = ['root', 'glow', ...doors, ...gems, ...(grown ? ['grown'] : [])]
    return this.o.kit.has(model, 'inside') ? { body, roof: ['roof', ...more] } : { body: [...body, 'roof', ...more], roof: [] }
  }
  /** The work to be done before `g` can be shown, in slices short enough for a progress bar. */
  slices(g: Glen): (() => void)[] {
    const seen = new Set<string>(), list: (() => void)[] = []
    for (const id of [...g.built, ...g.sites.filter(s => s.tier === 1 && plotById.has(s.plot)).map(s => s.plot)]) {
      const model = modelOf(id); if (!this.o.kit.has(model)) continue; const { level, look, lofts, gems } = this.lookOf(g, id), key = model + level + (lofts.length ? '^' : ''); if (seen.has(key)) continue; seen.add(key)
      if (id === 'tower') { list.push(() => { for (const l of layers(look || String(seasonOf(g)))) this.shape(id, [l.j]) }, () => { this.shape(id, ['cap']) }); continue }
      for (const l of (g.lofts[id] ?? []).filter(isLoft)) { const k = l + (SEATS[model].d ? 'square' : 'round'); if (!seen.has(k)) { seen.add(k); list.push(() => { this.shape('loft-' + l, [SEATS[model].d ? 'square' : 'round'], undefined, this.o.direct ? 2.4 : 1.3) }) } }
      if ((g.lofts[id] ?? []).some(isLoft)) { list.push(() => { const name = opened(this.o.kit, model); for (const j of ['low', 'tall', 'high']) this.shape(name, [j]) }); continue }
      const { body, roof } = this.parts(model, level || 1, false, seasonOf(g), gems)
      if (level > ROOTED && soars(model)) { list.push(() => { const name = parted(this.o.kit, model); for (const j of ['low', 'tall', 'high']) this.shape(name, [j]) }); for (const l of soar(model, level - ROOTED).list) if (!seen.has(l.j + model)) { seen.add(l.j + model); list.push(() => { this.shape(soar(model, 1).m, [l.j]) }) } continue }
      if (level > ROOTED && model === 'healtree') { list.push(() => { this.shape(stretched(this.o.kit, level - ROOTED), body) }); continue }
      list.push(() => { this.shape(model, body) }); if (roof.length) list.push(() => { this.shape(model, roof) }, () => { this.shape(model, ['inside']) })
    }
    return [...list, () => { this.tree.sync(g) }, () => { this.sync(g) }]
  }
  /** Something was done by hand: look at everything again. */
  touch() { this.stale = true }
  /** Compares the town with what is standing here and builds, moves or removes what differs. */
  sync(g: Glen) {
    if (!this.stale && g.t === this.last) return; this.stale = false; this.last = g.t
    const { lands, kit } = this.o, fresh = !this.first; let changed = false
    for (const id of g.built) { const p = plotById.get(id), land = landOfPlot(id); if (!p || !lands.has(land) || !kit.has(modelOf(id))) continue; const v = this.lookOf(g, id), h = this.houses.get(id); if (!h) { this.raise(p, land, v, fresh); changed = true } else if (h.look !== v.look) { const up = v.level > h.level || v.lofts.length > h.lofts.length, coat = v.coat !== h.coat; const was = h.level; Object.assign(h, v); this.furbish(h); if (up && fresh) { if (isMain(id) && v.level > ROOTED && v.level > was) h.climb = soars(h.model) ? soar(h.model, v.level - ROOTED).step * 1.02 : 1; else h.pop = 1 } changed ||= up || !coat } }
    this.tree.sync(g); this.crossings.sync(g); this.found(g); let busy = false; if (this.shore.sync(g)) changed = true
    for (const [land, c] of lands) {
      let yard = this.yards.get(land); if (!yard) { yard = new Yard(land, { look: this.o.look, kit, relief: this.o.relief, atlas: this.o.plants.atlas, direct: this.o.direct, rich: this.o.rich, blessed: this.o.tints.blessed, thing: this.thing }); this.yards.set(land, yard); this.group.add(yard.group) }
      // When a new season comes, one land after the other gets dressed, so that the picture does not stand still.
      if (busy && !this.first) this.stale = true; else if ((land === 'glen' || opens(g, land)) && yard.sync(g)) changed = busy = true
      this.mow(g, c, yard)
      const now = this.groundOf(g, land); if (now !== this.grounds.get(land)) { this.grounds.set(land, now); this.layGround(g, c); changed = true }
    }
    this.plaza = g.works.includes('plaza') ? tierOf(g, 'plaza') : 0; this.woods = g.works.includes('woodlight') ? tierOf(g, 'woodlight') : 0; this.charm(g)
    if (changed || this.first) { this.heads = [...this.tree.heads, ...this.crossings.heads, ...this.shore.heads, ...this.lanterns, ...[...this.yards.values()].flatMap(y => y.heads)]; this.lampSignature = '' } this.first = false
    const altar = this.houses.get('altar'); if (altar && this.sacred !== altar.look) {
      // It stands outside the valley, where nothing else throws a shade.
      if (this.sacred === null) this.o.shelter.paint('coast', [{ x: altar.plot.x, z: altar.plot.z, w: 5.6, d: 5.6, turn: 0, dark: .5, soft: .9 }], this.o.wild.map(shadeOf))
      this.sacred = altar.look; this.fire4.stand(altar.plot, altar.group.position.y, g)
    }
  }
  private charmed = ''
  /** Tells roofs, leaves, stones and moss how brightly they shine, whenever something has been improved. */
  private charm(g: Glen) {
    const { wild, lands } = this.o, tier = (w: CivicId) => (g.works.includes(w) ? tierOf(g, w) : 0) / 3, woods = tier('woodlight'), streets = tier('avenue'), now = [...[...this.houses.values()].map(h => h.id + h.level + h.lofts.length), woods, streets, tier('paving'), g.level, g.form, this.leaves.length, wild.length].join(); if (now === this.charmed) return; this.charmed = now
    const roofs = [...this.houses.values()].map(h => ({ x: h.plot.x, z: h.plot.z, w: h.plot.w, d: h.plot.d, turn: h.plot.face, much: h.id === 'tower' ? .8 : isMain(h.id) ? Math.min(1, .3 + h.level * .12) : h.lofts.length ? 1 : [0, 0, .45, .75][Math.min(3, h.level)] })).filter(r => r.much)
    const shine = (list: readonly Tree[], much: number) => much ? list.filter(t => t.kind !== 'bush').map(t => ({ x: t.x, z: t.z, r: 1.1, much })) : [], tame = (t: Tree) => t.kind === 'blossom' || t.kind === 'violet' || t.kind === 'willow' && t.s < 2, all = [...lands.values()].flatMap(l => l.trees), young = [...this.groves.values()].flatMap(l => l.trees)
    const forest = [...all.filter(t => !tame(t)), ...wild]
    this.o.charms.paint(roofs, [...shine(forest, .25 + .75 * woods).filter(() => woods > 0), ...shine(all.filter(tame), streets * .8), ...shine(young, .3 + .7 * streets), { x: TREE.x, z: TREE.z, r: 1.4, much: Math.min(1, .1 * g.level + .17 * g.form) }, ...[...this.houses.values()].filter(h => h.crown).map(h => ({ x: h.plot.x, z: h.plot.z, r: 1.4, much: Math.min(1, .2 + .12 * h.level) }))], tier('paving'), woods ? forest.filter(t => t.kind !== 'bush').map(t => ({ x: t.x, z: t.z, r: 2.6 * t.s, much: .3 + .7 * woods })) : [])
  }
  private readonly grown = new WeakMap<THREE.InstancedMesh, Float32Array>(); private readonly mown = new Map<LandId, string>()
  /** Grass, bushes and trees give way to ponds and arbours, and come back when the place is free again. */
  private mow(g: Glen, c: Country, yard: Yard) {
    const places = yard.gardens.places(g), now = places.map(t => `${t.x.toFixed(1)},${t.z.toFixed(1)}`).join('|'); if (now === (this.mown.get(c.land) ?? '')) return; this.mown.set(c.land, now)
    const cut = (o: THREE.Object3D, room: (t: Taken) => number) => {
      const mesh = o as THREE.InstancedMesh; if (!mesh.isInstancedMesh) return; let was = this.grown.get(mesh); if (!was) this.grown.set(mesh, was = Float32Array.from(mesh.instanceMatrix.array)); const a = mesh.instanceMatrix.array as Float32Array; a.set(was)
      for (let i = 0; i < mesh.count; i++) { const x = was[i * 16 + 12], z = was[i * 16 + 14]; if (places.some(t => Math.abs(t.x - x) < 2.4 && Math.hypot(t.x - x, t.z - z) < room(t))) for (let k = 0; k < 11; k++) a[i * 16 + k] = 0 } mesh.instanceMatrix.needsUpdate = true
    }
    for (const o of c.group.children) if ((o as THREE.InstancedMesh).isInstancedMesh) cut(o, t => t.room + .35); else for (const q of o.children) cut(q, t => t.room * .94)
  }
  private raise(p: Plot, land: LandId, v: Looks, fresh: boolean) {
    const model = modelOf(p.id), group = new THREE.Group(), y = this.o.relief.at(p.x, p.z) - .02, top = new THREE.Group(), sky = new THREE.Group(), h: House = { id: p.id, plot: p, land, model, group, top, sky, climb: 0, upper: null, rooted: 0, body: null, roof: null, inside: null, crown: null, turning: [], lift: 0, pop: fresh ? 1 : 0, box: new THREE.Box3(), ridge: 0, now: 0, to: 0, grown: false, own: [], ...v }
    group.position.set(p.x, y, p.z); group.rotation.y = p.face * D; top.matrixAutoUpdate = false; sky.add(top); group.add(sky); this.houses.set(p.id, h); this.group.add(group); this.furbish(h)
  }
  /** Where smoke rises from a house and where birds sit on it: both go up with the roof. */
  private crownOf(h: House) {
    const { plot: p, model } = h, y = h.group.position.y, c = CHIMNEYS[model], up = new THREE.Vector3(), rise = (list: (XZ & { y: number; plot: string })[], at: XZ & { y: number }) => { const was = list.find(q => q.plot === p.id); if (was) Object.assign(was, at); else list.push({ ...at, plot: p.id }) }
    if (c) { up.set(...c); if (h.lofts.length && c[1] > SEATS[model].cut && model !== 'glass') up.applyMatrix4(h.top.matrix); rise(this.smoke, { ...fromPlot(p, up.x, up.z), y: y + up.y }) }
    if (p.work === 'home' || p.work === 'school' || p.work === 'library') { up.set(-.6, h.ridge - (model === 'cottage-a' ? .95 : model === 'cottage-b' ? .62 : 1.2), 0).applyMatrix4(h.top.matrix); rise(this.perches, { ...fromPlot(p, up.x, up.z), y: y + up.y }) }
  }
  /** Puts up the walls and the roof that go with the present level. */
  private furbish(h: House) {
    if (h.id === 'tower') return this.stack(h)
    const { kit } = this.o, paint = paintOf(h.id, h.coat), { body, roof } = this.parts(h.model, h.level, h.grown, h.season, h.gems); for (const m of [h.body, h.roof, h.inside]) if (m) h.group.remove(m); h.inside = null; h.box.makeEmpty()
    const stand = (g: THREE.BufferGeometry | null) => { if (!g) return null; const m = meshOf(g, h.id === 'altar' ? this.warm : this.wall); lightWith(m, () => h.now); h.group.add(m); h.box.union(g.boundingBox!); return m }, add = (joints: readonly string[]) => stand(this.shape(h.model, joints, paint))
    for (const g of h.own) { this.own.delete(g); g.dispose() } h.own.length = 0; h.top.matrix.identity()
    if (h.lofts.length || h.gap) {
      const { list, top } = heap(h.model, h.id, h.lofts, h.gap), name = opened(kit, h.model), still = new THREE.Matrix4(), take = (joints: readonly string[], m: THREE.Matrix4, over?: number) => joints.flatMap(j => { const g = this.shape(name, [j], paint); return g ? [{ g, m, over }] : [] }), join = (pieces: Piece[]) => { const g = merged(pieces); g.computeBoundingBox(); this.own.add(g); h.own.push(g); return letGo(g) }
      const low = [...take(h.grown ? ['low', 'grownlow'] : ['low'], still), ...take(['tall'], top, SEATS[h.model].cut)], high = [...list.map(l => ({ g: this.shape('loft-' + l.id, [l.plan], loftPaint(h.id, h.coat), this.o.direct ? 2.4 : 1.3)!, m: l.m })), ...take(h.grown ? ['high', 'grownhigh'] : ['high'], top)]
      h.top.matrix.copy(top); if (roof.length) { h.body = stand(join(low)); h.roof = stand(join(high)) } else { h.body = stand(join([...low, ...high])); h.roof = null }
    } else if (h.level > ROOTED && soars(h.model)) {
      // The newest storey and all that stands on it are a mesh of their own, so that they can rise out of the one below.
      const { m, list, top, cut } = soar(h.model, h.level - ROOTED), name = parted(kit, h.model), flat = new THREE.Matrix4().makeTranslation(0, cut, 0).multiply(new THREE.Matrix4().makeScale(1, 0, 1)), last = list.length - 1
      const take = (joint: string, at: THREE.Matrix4, over?: number): Piece[] => { const g = this.shape(name, [joint], paint); return g ? [{ g, m: at, over }] : [] }, storey = (l: { j: string; m: THREE.Matrix4 }): Piece => ({ g: this.shape(m, [l.j], paint)!, m: l.m }), join = (pieces: Piece[]) => { const g = merged(pieces); g.computeBoundingBox(); this.own.add(g); h.own.push(g); return letGo(g) }
      const doors = body.filter(j => /^(open|shut)\d/.test(j)), still = new THREE.Matrix4(), low = [...take('low', still), ...take('tall', flat, cut), ...(doors.length ? [{ g: this.shape(h.model, doors, paint)!, m: still }] : [])]
      h.top.matrix.copy(top); h.body = stand(join([...low, ...list.slice(0, last).map(storey)])); const upper = stand(join([storey(list[last]), ...take('high', top)])); if (h.upper) h.sky.remove(h.upper); if (upper) h.sky.add(h.upper = upper); h.roof = null
    } else { if (h.upper) { h.sky.remove(h.upper); h.upper = null } h.body = h.level > ROOTED && h.model === 'healtree' ? stand(this.shape(stretched(kit, h.level - ROOTED), body, paint)) : add(body); h.roof = roof.length ? add(roof) : null }
    this.crowned(h); h.ridge = peakOf(kit, h.model, [...body, ...roof]); h.top.updateMatrixWorld(true); h.lift = h.id === this.peeked ? Math.max(h.lift, .01) : h.lift
    for (const way of TURNS[h.model] ?? []) {
      if (h.level < (way.from ?? 1) || h.turning.some(t => t.way === way)) continue
      const g = kit.build([{ m: h.model, j: [way.j], at: [-way.at[0], -way.at[1], -way.at[2]] }], { key: h.model + ':' + way.j, ground: false })
      for (const c of way.copies ?? [{ at: way.at, turn: 0 }]) { const m = meshOf(g, this.thing), holder = new THREE.Group(); holder.position.set(...c.at); holder.rotation.y = c.turn * D; holder.add(m); (soars(h.model) || SEATS[h.model] && c.at[1] > SEATS[h.model].cut ? h.top : h.group).add(holder); h.turning.push({ way, o: m }) }
    }
    this.crownOf(h); this.beads.hang(h.id, { plot: h.plot, y: h.group.position.y, shapes: [h.body?.geometry, h.roof?.geometry, h.upper?.geometry], much: isMain(h.id) ? h.level > 4 ? 3 : h.level > 1 ? 2 : 1 : h.lofts.length ? 3 : h.level - 1 })
  }

  /** The healing tree has leaves of its own. They are drawn anew for every storey of its trunk. */
  private crowned(h: House) {
    if (h.model !== 'healtree') return; const storeys = Math.max(0, h.level - ROOTED); if (h.crown && h.rooted === storeys) return
    if (h.crown) { h.group.remove(h.crown); fell(h.crown) } h.rooted = storeys; h.crown = healingCrown({ look: this.o.look, atlas: this.o.plants.atlas, direct: this.o.direct, rich: this.o.rich }, storeys, this.o.tints.blessed.great); h.group.add(h.crown)
    if (storeys) { const high = drawn(storeys)(0, 5.6, 0)[1], wide = 1.14 * (1 + .2 * storeys); h.box.union(new THREE.Box3(new THREE.Vector3(-3 * wide, high - 1.5 * wide, -3 * wide), new THREE.Vector3(3 * wide, high + 3.4 * wide, 3 * wide))) }
  }
  /** The tower is put together anew for every course. The sculpted pieces are shared, so that takes a moment only. */
  private stack(h: House) {
    if (h.body) { h.group.remove(h.body); this.own.delete(h.body.geometry); h.body.geometry.dispose() }
    const g = this.pile(layers(h.look)), cap = this.shape('tower', ['cap'])!, { y, s } = courseAt(h.level); h.body = meshOf(g, this.wall); lightWith(h.body, () => h.now); h.group.add(h.body)
    if (!h.roof) { h.roof = meshOf(cap, this.wall); lightWith(h.roof, () => h.now); h.group.add(h.roof); h.roof.position.y = y } h.roof.scale.setScalar(s); h.box.copy(g.boundingBox!).union(cap.boundingBox!.clone().applyMatrix4(spot(0, y, 0, 0, s)))
    const p = h.plot, at = (u: number, v: number, high: number, soft: number) => this.lanterns.push({ ...fromPlot(p, u, v), y: h.group.position.y + high, soft, high: true }); this.lanterns.length = 0; at(0, 0, y + .42 * s, 1.5 * Math.sqrt(s))
    for (const l of layers(h.look)) if (l.j === 'gala') for (const u of [-1, 1]) at(u * 1.32 * l.s, 1.32 * l.s, l.y + .78 * l.s, .8 * l.s); else if (l.j === 'deck') at(1.32 * l.s, 1.32 * l.s, l.y + .78 * l.s, .6 * l.s)
    this.beads.hang(h.id, { plot: p, y: h.group.position.y, shapes: [g], much: 3 })
  }
  private pile(list: readonly Layer[], more: readonly { j: string; y: number; s: number }[] = []): THREE.BufferGeometry { const g = merged([...list, ...more].map(l => ({ g: this.shape('tower', [l.j])!, m: spot(0, l.y, 0, 'turn' in l ? l.turn as number : 0, l.s) }))); g.computeBoundingBox(); g.computeBoundingSphere(); this.own.add(g); return g }

  // ---- Building sites ----------------------------------------------------------------------------------------------
  /** Every place where something is being built or improved right now. */
  private found(g: Glen) {
    const want = new Set<string>()
    for (const s of g.sites) {
      if (isSpan(s.work)) continue; const share = Math.min(1, s.done / s.need), id = `${s.plot}:${s.tier}${s.plot === 'tower' ? ':' + seasonOf(g) : ''}`; want.add(id); const was = this.works.get(id); if (was) { was.cut = was.low + was.high * share; continue }
      const p = plotById.get(s.plot), model = p ? modelOf(p.id) : ''; if (p && (!this.o.lands.has(landOfPlot(p.id)) || !this.o.kit.has(model))) continue
      const at = { ...siteSpot(s) }, group = new THREE.Group(), y = this.o.relief.at(at.x, at.z), w: Work = { group, cut: 0, low: y, high: 1 }, rising = (shape: THREE.BufferGeometry) => { const m = meshOf(shape, this.cutting), cut = () => w.cut; lend(m, 'uCut', cut); m.customDepthMaterial = this.cutDepth; m.onBeforeShadow = (_r, _o, _c, _s, _g, depth) => { const d = depth as THREE.ShaderMaterial; d.uniforms.uCut.value = cut(); d.uniformsNeedUpdate = true }; m.position.y = -.02; group.add(m) }
      if (p && s.loft && isLoft(s.loft)) {
        // The roof has been jacked up already; the new floor grows in the gap, inside a scaffold that hangs from the walls.
        const next = heap(model, p.id, (g.lofts[p.id] ?? []).filter(isLoft), s.loft).next!, shape = this.shape('loft-' + s.loft, [next.plan], loftPaint(p.id, g.coats[p.id]), this.o.direct ? 2.4 : 1.3)!, seat = SEATS[model]
        rising(shape); const m = group.children[0]; m.matrixAutoUpdate = false; m.matrix.copy(next.m); w.low = y + next.y - .05; w.high = next.high + .3; group.rotation.y = p.face * D
        const f = meshOf(this.shape('scaffold', ['root'])!, this.thing); f.position.set(seat.x ?? 0, next.y - 1.1, seat.z ?? 0); f.scale.set(seat.w / 4.3, (next.high + 1.5) / 3.4, (seat.d ?? seat.w) / 3.9); group.add(f)
      } else if (p && s.loft) {
        // Something for the yard: a pond, an arbour and a dovecote rise at their place, for the rest there is a heap of things by the door.
        const e = s.loft as GraceId, list = [...g.lofts[p.id] ?? [], e], n = e === 'pond' || e === 'arbor' || e === 'doves' ? nookFor(p.id, e, list) : undefined, q = n ?? fromPlot(p, p.w * .5 + .5, p.d * .5 - .2), high = this.o.relief.at(q.x, q.z); at.x = q.x; at.z = q.z; group.rotation.y = (n?.face ?? p.face) * D
        const shape = n ? this.shape('yard-' + e, ['root', 'glow'], undefined, 2) : null; if (shape) { const k = sizeOf(n!, e); rising(shape); group.scale.setScalar(k); w.low = high - .05; w.high = shape.boundingBox!.max.y * k + .15 }
        const heaps: readonly (readonly [string, number, number, number])[] = n ? [['crates', n.room + .1, n.room * .6, 20]] : [['crates', 0, 0, 10], ['barrel', .1, .75, 0], e === 'meadow' ? ['barrel', -.4, .5, 40] : ['ladder', -.3, -.6, 90]]
        for (const [m, x, z, r] of heaps) { const o = meshOf(this.shape(m, ['root'])!, this.thing); o.position.set(x, 0, z); o.rotation.y = r * D; group.add(o) }
        group.position.y = high
      } else if (p?.id === 'tower' && s.tier > 1) {
        // The roof stands on jacks while the next course goes in under it.
        const i = s.tier - 1, { y: up, s: k } = courseAt(i), jacks = meshOf(this.shape('tower', ['props'])!, this.thing); rising(w.own = this.pile(course(i, seasonOf(g)))); jacks.position.y = up; jacks.scale.setScalar(k); group.add(jacks); group.rotation.y = p.face * D; w.low = y + up; w.high = COURSE * k + .06
      } else if (p) {
        // Walls rise course by course; when a house is improved only its new parts do.
        const level = s.tier, { body, roof } = this.parts(model, 1, false, seasonOf(g)), shape = p.id === 'tower' ? w.own = this.pile(layers(String(seasonOf(g))), [{ j: 'cap', ...courseAt(1) }]) : this.shape(model, level > 1 ? ['l' + level] : [...body, ...roof], paintOf(p.id, g.coats[p.id])), whole = p.id === 'tower' ? null : this.shape(model, ['root', 'roof']), high = Math.max(shape?.boundingBox!.max.y ?? 1, 1); w.low = y + .25; w.high = high + .4; if (shape) rising(shape)
        const f = meshOf(this.shape('scaffold', ['root'])!, this.thing), k = level > 1 ? 1.12 : 1; f.scale.set(p.w / 4.5 * k, Math.min(1.7, Math.max(.8, (whole?.boundingBox!.max.y ?? high) / 4.6)), p.d / 4.1 * k); group.add(f); group.rotation.y = p.face * D
      } else for (const [m, x, z, r] of [['logpile', -.7, 0, 20], ['crates', .6, .3, 0], ['barrel', .2, -.7, 0]] as const) { const o = meshOf(this.shape(m, ['root'])!, this.thing); o.position.set(x, 0, z); o.rotation.y = r * D; group.add(o) }
      group.position.set(at.x, s.loft && !isLoft(s.loft) ? group.position.y : y, at.z); w.cut = w.low + w.high * share; this.group.add(group); this.works.set(id, w)
    }
    for (const [id, w] of this.works) if (!want.has(id)) { this.group.remove(w.group); this.works.delete(id); if (w.own) { this.own.delete(w.own); w.own.dispose() } }
  }

  // ---- Ground ------------------------------------------------------------------------------------------------------
  private groundOf(g: Glen, land: LandId) { const tier = (w: 'paving' | 'plaza' | 'avenue') => g.works.includes(w) ? tierOf(g, w) : 0, sites = g.sites.map(s => s.plot); return [land === 'glen' || opens(g, land), [...g.built, ...sites].filter(b => plotById.has(b) && landOfPlot(b) === land).join(), tier('paving'), tier('avenue'), g.works.filter(isSpan).join(), land === 'glen' ? `${tier('plaza')}${Math.min(14, g.built.length)}${g.fields.length}${g.works.includes('footbridge')}${g.form}${groves(g).map(q => q.dress.id)}` : '', this.places(g, land).map(t => t.x.toFixed(1)).join()].join('|') }
  private places(g: Glen, land: LandId) { return this.yards.get(land)?.gardens.places(g) ?? [] }
  /** Paths, young trees along them, and shade under the eaves. */
  private layGround(g: Glen, c: Country) {
    const { shelter, plants, relief } = this.o, { land } = c, shades: Shade[] = [], open = land === 'glen' || opens(g, land), tier = (w: 'paving' | 'plaza' | 'avenue') => g.works.includes(w) ? tierOf(g, w) : 0
    c.road.paint({ open, works: w => g.works.includes(w), built: id => g.built.includes(id) || g.fields.some(f => f.id === id), square: Math.max(0, Math.min(1, (g.built.length - 5) / 9)), paving: tier('paving'), plaza: tier('plaza') })
    const places = this.places(g, land), clear = (t: Tree) => !places.some(q => Math.hypot(q.x - t.x, q.z - t.z) < q.room + .4), order = tier('avenue'), old = this.groves.get(land), all = open && order ? avenue(land, c.trees).filter(clear) : [], young = order === 1 ? all.filter((_, i) => land === 'glen' ? i % 4 < 3 : i % 2 < 1) : order === 3 ? all.map(t => ({ ...t, s: t.s * 1.28 })) : all
    if (old) { for (const m of old.meshes) { c.group.remove(m); m.dispose() } this.groves.delete(land) }
    // Trees that a god has left keep a dress of their own.
    const given = land === 'glen' ? groves(g).map(q => ({ ...q, trees: q.trees.filter(clear) })) : [], up = (x: number, z: number) => relief.at(x, z), meshes = [...plants.stand(young, land, up, c.round), ...given.flatMap(q => plants.stand(q.trees, land, up, c.round, q.dress))], more = [...young, ...given.flatMap(q => q.trees)]
    if (meshes.length) { for (const m of meshes) c.group.add(m); this.groves.set(land, { meshes, trees: more }) }
    for (const id of new Set([...g.built, ...g.sites.map(s => s.plot)])) { const p = plotById.get(id); if (p && landOfPlot(id) === land && p.work !== 'dock') shades.push({ x: p.x, z: p.z, w: p.w * .88, d: p.d * .88, turn: p.face, dark: p.work === 'market' || p.work === 'apiary' || p.work === 'orchard' || p.work === 'moongarden' ? .4 : .62, soft: .75 }) }
    if (land === 'glen') shades.push({ ...WELL, w: 1.3, d: 1.3, turn: 0, dark: .4, soft: .3 }, { ...BOARD, w: 1.5, d: .2, turn: BOARD.face, dark: .35, soft: .3 }, { ...ROOT_GATE, w: 2.4, d: .6, turn: 0, dark: .45, soft: .4 }, { x: TREE.x, z: TREE.z, w: 2.2 + g.form * 1.1, d: 2.2 + g.form * 1.1, turn: 0, dark: .55, soft: 1.4 + g.form * .7 })
    shelter.paint(land, shades, [...c.trees.filter(clear), ...more].map(shadeOf)); this.leaves = [...this.o.lands.values()].flatMap(l => [...l.trees, ...this.groves.get(l.land)?.trees ?? []]); this.loose.clear()
  }

  // ---- The square and the halls --------------------------------------------------------------------------------------
  /** Poles, strings and paper lamps round the square, and the flags that go with a festival. Returns the flags. */
  private decorate() {
    const { kit, relief } = this.o, lines: [number, number, number, number][][] = [], anchors = Array.from({ length: 6 }, (_, i) => { const a = (i * 60 + 18) * D, x = SQUARE.x + Math.cos(a) * 5, z = SQUARE.z + Math.sin(a) * 5; return { x, z, y: relief.at(x, z) } }), places: THREE.Matrix4[] = [], xyz: number[] = [], normal: number[] = [], color: number[] = [], kind: number[] = [], index: number[] = []
    const cloth = [[.82, .2, .16], [.92, .68, .2], [.2, .5, .42], [.24, .42, .68], [.88, .82, .7]] as const; let n = 0
    for (const [i, p] of anchors.entries()) {
      lines.push([[p.x, p.y - .1, p.z, .055], [p.x, p.y + 1.4, p.z, .045], [p.x, p.y + 2.5, p.z, .035]]); const q = anchors[(i + 1) % 6], line: [number, number, number, number][] = [], hang = (t: number, drop: number, high: number) => [mix(p.x, q.x, t), mix(p.y, q.y, t) + high - Math.sin(t * Math.PI) * drop, mix(p.z, q.z, t)] as const
      for (let k = 0; k <= 8; k++) { const [x, y, z] = hang(k / 8, .5, 2.45); line.push([x, y, z, .012]); if (k && k < 8) places.push(spot(x, y - .37, z, k * 40, 1.05)) } lines.push(line)
      // A second string a little lower carries the flags.
      const low: [number, number, number, number][] = [], len = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / len * .13, dz = (q.z - p.z) / len * .13, nx = -(q.z - p.z) / len, nz = (q.x - p.x) / len
      for (let k = 0; k <= 12; k++) { const [x, y, z] = hang(k / 12, .34, 2.02); low.push([x, y, z, .009]); if (!k || k === 12) continue; const c = cloth[n++ % 5]; for (const s of [1, -1]) { const f = xyz.length / 3; xyz.push(x - dx, y, z - dz, x + dx, y, z + dz, x, y - .34, z); for (let v = 0; v < 3; v++) { normal.push(nx * s * .9, .4, nz * s * .9); color.push(...c); kind.push(6, 0, 1) } index.push(...(s > 0 ? [f, f + 2, f + 1] : [f, f + 1, f + 2])) } } lines.push(low)
    }
    const poles = trunkGeometry(lines, [.34, .2, .11], 5); this.own.add(poles); this.strings.add(meshOf(poles, this.thing))
    const colors: Paint[] = [{ ffc266: [1, .62, .36] }, { ffc266: [1, .84, .5] }, { ffc266: [.66, .86, .62] }, { ffc266: [.98, .55, .6] }]
    for (const [i, paint] of colors.entries()) { const mine = places.filter((_, k) => k % 4 === i), g = kit.painted(kit.build([{ m: 'lampion' }], { shelter: false, key: 'lampion' }), paint, 'lampion' + i), m = new THREE.InstancedMesh(g, this.thing, mine.length); for (const [k, at] of mine.entries()) m.setMatrixAt(k, at); this.lampions.push(m); this.strings.add(graded(m, around)) }
    this.strings.visible = false; const g = new THREE.BufferGeometry(); for (const [name, data] of [['position', xyz], ['normal', normal], ['color', color], ['kind', kind]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3)); g.setIndex(index); this.own.add(g); const flags = meshOf(g, this.thing); this.strings.add(flags); return flags
  }
  private furnish() {
    const { halls } = this.o, z = BOX.z1 - 2
    for (const [i, r] of ROOMS.entries()) {
      const part = (joint: string) => { const g = this.shape('hall-' + r.id, [joint], undefined, 2); if (!g) return null; const m = meshOf(g, this.hall, false); lightWith(m, () => 1); m.position.set(r.x, r.y + (r.id === 'mirror' ? .13 : 0), z + (r.id === 'mirror' ? .4 : 0)); this.group.add(m); return m }
      part('root'); const woken = part('woken'), prize = part('prize'), lamp = meshOf(this.shape('hall-lamp', ['root', 'glow'], undefined, 3)!, this.hall, false), v = halls.value[i], room = { woken, prize, lamp, now: 0, awake: 0 }; lightWith(lamp, () => room.now * .9); lamp.position.set(v.x, v.y, v.z); this.group.add(lamp); this.rooms.set(r.id, room)
    }
    const rungs = this.o.kit.build([{ m: 'ladder' }], { key: 'ladder' }), list = Array.from({ length: 6 }, (_, i) => ({ g: rungs, m: spot(SHAFT.x, -5.1 + i, BOX.z1 - 1.62) })), g = merged(list); this.own.add(g); const m = meshOf(g, this.hall, false); lightWith(m, () => 1); this.group.add(m)
  }

  // ---- Every moment ------------------------------------------------------------------------------------------------
  /** Lifts the roof of one house so that one can look inside; an empty name closes it again. */
  peek(id: string) { this.peeked = this.houses.has(id) && this.o.kit.has(modelOf(id), 'inside') ? id : '' }
  get open() { return this.peeked }

  /** Tells leaves and wires over an open house to make room. */
  private clear(h: House | null) {
    const { uOpen: { value: at }, uRoof: { value: roof } } = this.o.look; roof.w = 0; if (!h?.roof || !h.lift) return
    const b = h.box, eaves = h.roof.geometry.boundingBox?.min.y ?? 1.6, mid = fromPlot(h.plot, (b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2), a = h.plot.face * D; at.set(mid.x, mid.z, Math.cos(a), Math.sin(a)); roof.set((b.max.x - b.min.x) / 2 + .15, (b.max.z - b.min.z) / 2 + .15, h.group.position.y + eaves + .1, h.lift * h.lift * (3 - 2 * h.lift))
  }
  private windowReply = 0
  /** A wave of lamplight answers the first light on the tree, even if the household is asleep. */
  answerLight() { this.windowReply = 7 }
  update(g: Glen, s: { now: number; dt: number; dark: number; snow: number; wind: number; party: boolean; feast: boolean; folk: readonly Folk[]; boats: boolean }) {
    this.windowReply = Math.max(0, this.windowReply - s.dt)
    const { now, dt, dark } = s, hour = hourOf(g), slow = Math.min(1, dt * 1.6), night = this.o.night
    night.value += ((dark > .12 ? 1 : 0) - night.value) * Math.min(1, dt * 1.2)
    const inside = new Map<string, number>(), glad = new Map<string, [number, number]>(); for (const f of s.folk) { if (f.inside) inside.set(f.inside, Math.max(inside.get(f.inside) ?? 0, f.act === 'sleep' ? .13 : 1)); const j = glad.get(f.home); if (j) { j[0] += f.joy; j[1]++ } else glad.set(f.home, [f.joy, 1]) }
    let open: House | null = null; for (const h of this.houses.values()) {
      h.to = dark > .12 ? inside.get(h.id) ?? (h.plot.work === 'home' ? .1 : isMain(h.id) || h.id === 'tower' || h.id === 'altar' ? .85 : hour > 23 || hour < 5 ? .1 : LATE.has(h.model) ? .9 : .4) : h.id === 'altar' ? .4 : FIRES.has(h.model) ? .3 : 0
      if (this.windowReply > 0 && h.plot.work === 'home') {
        const since = 7 - this.windowReply - (h.id === 'h1' ? 0 : .9)
        if (since > 0) h.to = Math.max(h.to, 1.4 + .75 * Math.sin(Math.min(2 * Math.PI, since * 3.2)))
      }
      h.now += (h.to * (.93 + .07 * Math.sin(now * 3.1 + h.plot.x)) - h.now) * slow
      // The roof comes back while somebody is choosing a colour for it.
      const up = h.id === this.peeked && this.trial?.id !== h.id ? 1 : 0; if (h.lift && (h.id === this.peeked || !open)) open = h; if (h.lift !== up || h.lift) {
        h.lift = up ? Math.min(1, h.lift + dt * 1.7) : Math.max(0, h.lift - dt * 1.7); const k = h.lift * h.lift * (3 - 2 * h.lift)
        if (h.lift && !h.inside) { const g2 = this.shape(h.model, ['inside'], paintOf(h.id, h.coat)); if (g2) { h.inside = meshOf(g2, this.room); lightWith(h.inside, () => .35 + .65 * Math.max(h.now, night.value * .9)); h.group.add(h.inside) } }
        if (h.roof) { h.roof.position.y = k * 2.6; h.roof.material = h.lift ? this.ghost : this.wall; h.roof.visible = k < .98; h.roof.castShadow = k < .5; if (h.lift) h.roof.onBeforeRender = (_r, _s, _c, _g, m) => { const u = m as THREE.ShaderMaterial; u.uniforms.uFlame.value = h.now; if (u.uniforms.uGhost) u.uniforms.uGhost.value = h.lift ? k * 1.05 : 0; u.uniformsNeedUpdate = true } }
        for (const t of h.turning) t.o.visible = !h.lift || t.way.j === 'wheel'
        if (h.inside) h.inside.visible = h.lift > 0
      }
      if (h.pop > 0) { h.pop = Math.max(0, h.pop - dt * 1.4); const k = 1 - h.pop, b = 1 - Math.cos(k * 14) * Math.exp(-k * 5) * .22; h.group.scale.set(2 - b, b, 2 - b) }
      if (h.id === 'tower' && h.roof) { const { y, s: k } = courseAt(h.level); h.roof.position.y += (y + (g.sites.some(q => q.plot === h.id) ? COURSE * k : 0) - h.roof.position.y) * Math.min(1, dt * 2.4) }
      for (const t of h.turning) t.o.rotation[t.way.axis] = this.turned(h.model, t.way.j, now, hour, dark, s.wind)
      if (h.climb > 0) {
        h.climb = Math.max(0, h.climb - dt * (.16 + h.climb * .75)); if (h.crown) { const k = 1 - .16 * h.climb; h.group.scale.set(1, k, 1) } else h.sky.position.y = -h.climb
      }
      if (h.crown) { const size = h.rooted ? 1 : .74 + .1 * h.level; h.crown.scale.setScalar(size); h.crown.position.y = (1 - size) * 5.6 }
      // Homes where people are glad put up a porch and window boxes.
      const joy = glad.get(h.id); if (h.plot.work === 'home' && !h.grown && joy && joy[0] / joy[1] >= 70) { h.grown = true; this.furbish(h) }
    }
    this.fire4.update(g, now, dt, dark); this.clear(open); this.tree.update(g, s); this.crossings.update(g, { now, dt, seen: s.boats }); this.shore.update(now, dt, s.wind); for (const y of this.yards.values()) y.update(now, dt, s.wind)
    this.feast.visible = s.feast; this.strings.visible = s.party || this.plaza > 1; this.flags.visible = s.party || this.plaza > 2; this.fire.visible = s.party && dark > .05; if (this.fire.visible) this.fire.scale.y = 1 + .12 * Math.sin(now * 11) * Math.sin(now * 7.3)
    this.snowman.visible = s.snow > .45; this.o.square.value += (this.plaza - this.o.square.value) * Math.min(1, dt * .6 + (this.o.square.value ? 0 : 1)); this.beads.update(); this.glades.update(dt, this.woods, this.o.square.value, this.o.look.uFocus.value.x)
    this.plant(g); this.visit(s.folk)
    for (const [i, r] of ROOMS.entries()) { const room = this.rooms.get(r.id)!, state = g.halls[r.id], light = this.o.halls.value[i]; room.now += ((state ? 1 : 0) - room.now) * Math.min(1, dt * 1.1); room.awake += ((state > 1 ? 1 : 0) - room.awake) * Math.min(1, dt * .9); light.w = room.now * (.95 + .3 * room.awake + .06 * Math.sin(now * 2.3 + i * 2)); if (room.woken) { room.woken.visible = room.awake > .02; room.woken.scale.setScalar(.6 + .4 * room.awake); room.woken.position.y = r.y + (r.id === 'mirror' ? .13 : 0) + (1 - room.awake) * .5 + (r.id === 'heart' ? 0 : .02 * Math.sin(now * 1.3 + i)) } if (room.prize) { room.prize.visible = state > 0 && state < 3; room.prize.position.y = r.y + (r.id === 'mirror' ? .13 : .03 * Math.sin(now * 2 + i)) } }
    this.shine(g, dark, s.party || this.plaza > 1)
  }
  /** How far a turning part has gone round. */
  private turned(model: string, joint: string, now: number, hour: number, dark: number, wind: number) {
    if (joint === 'short') return -hour / 12 * Math.PI * 2; if (joint === 'long') return -(hour % 1) * Math.PI * 2
    if (model === 'mill') return now * -(.25 + wind * .9); if (model === 'sawmill') return now * .9; if (model === 'beacon') return now * .42; if (model === 'altar') return now * .3
    if (model === 'school') return hour > 7.4 && hour < 7.9 || hour > 11.9 && hour < 12.2 ? .5 * Math.sin(now * 6) : .02 * Math.sin(now)
    return joint === 'rings' ? now * .22 : dark > .4 ? now * .03 : .4
  }
  /** The lamp of the lighthouse, for its two long rays: where it is and which way it looks. */
  get beam() { const h = this.houses.get('beacon'); return h ? { x: h.group.position.x, y: h.group.position.y + h.sky.position.y + this.meet.set(0, 6.7, 0).applyMatrix4(h.top.matrix).y, z: h.group.position.z, turn: h.plot.face * D + (h.turning[0]?.o.rotation.y ?? 0), power: h.now } : null }
  /** Tells the ground where lamps throw their light, whenever that has changed. */
  private shine(g: Glen, dark: number, party: boolean) {
    const now = `${this.heads.length}|${[...this.houses.values()].map(h => h.to > .5 ? 2 : h.to > .2 ? 1 : 0).join('')}|${g.level}${g.form}|${party}|${dark > .05}|${this.houses.has('altar') ? this.fire4.whose(g) : ''}`; if (now === this.lampSignature) return; this.lampSignature = now
    const list: Lamp[] = this.heads.filter(h => !h.high).map(h => ({ x: h.x, z: h.z, r: 5.4 * h.soft, color: [1, .68, .32], power: 1.05 * h.soft }))
    for (const h of this.houses.values()) if (h.id === 'altar') { if (dark > .05) { const god = this.fire4.whose(g), [r, q, b] = god < 0 ? EMBER : HUES[god]; list.push({ x: h.plot.x, z: h.plot.z, r: 10, color: [r * .62, q * .62, b * .62], power: 1.1 }) } } else if (h.to > .05) { const p = h.plot, d = doorOf(p, .9), k = Math.min(1, h.to); list.push({ ...d, r: 4, color: [1, .66, .3], power: .85 * k }, { x: p.x, z: p.z, r: 5.2, color: [1, .62, .28], power: .5 * k }) }
    list.push({ x: TREE.x, z: TREE.z + 1.4 + g.form * .6, r: 7 + g.level + g.form * 2.6, color: [1, .8, .34], power: .5 + .14 * g.level }); if (party) list.push({ x: SQUARE.x, z: SQUARE.z, r: 8.5, color: [1, .56, .24], power: .8 })
    this.o.lampMap.stand(list)
  }
  private plant(g: Glen) {
    const now = g.fields.map(f => `${f.id}${f.crop}${Math.round(f.grow * 40)}${f.wet < .14 ? 'd' : ''}`).join(); if (now === this.cropSignature) return; this.cropSignature = now
    const n: Record<string, number> = {}, c = new THREE.Color()
    for (const f of g.fields) {
      if (f.grow < .015) continue; const young = f.grow < .24, kind = young ? 'sprout' : f.crop === 'sprout' ? 'greens' : f.crop, mesh = this.crops.get(kind)!, t = ease(.2, 1, f.grow), wide = kind === 'wheat' ? 2.3 : 1, dry = f.wet < .14
      for (const p of this.beds.get(f.id)!) { const k = n[kind] ?? 0; if (k >= 240) break; n[kind] = k + 1; const s = (young ? 1.5 + f.grow * 5 : .42 + .82 * t) * (.88 + .24 * p.tone); mesh.setMatrixAt(k, spot(p.x, p.y - (young ? .01 : .02), p.z, p.turn, [s * wide, s, s * wide])); const v = .9 + .2 * p.tone; mesh.setColorAt(k, kind === 'wheat' && t < .6 ? c.setRGB(.62 * v, .95 * v, .45 * v) : dry ? c.setRGB(1.05 * v, .86 * v, .6 * v) : c.setRGB(v, v, v)) }
    }
    for (const [kind, mesh] of this.crops) { mesh.count = n[kind] ?? 0; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  }
  /** Easels and blankets are there only while somebody uses them. */
  private visit(folk: readonly Folk[]) {
    let e = 0, b = 0; const seen: XZ[] = [], { relief } = this.o
    for (const f of folk) { if (f.way.length || f.inside) continue
      if (f.act === 'paint' && e < 8 && f.job !== 'kiln') { const a = (f.face + 14) * D, x = f.x + Math.sin(a) * .62, z = f.z + Math.cos(a) * .62; this.easels.setMatrixAt(e++, spot(x, relief.at(x, z), z, f.face + 180)) }
      if (f.act === 'picnic' && b < 8 && !seen.some(q => Math.hypot(q.x - f.x, q.z - f.z) < 1.7)) { seen.push(f); this.blankets.setMatrixAt(b++, spot(f.x + .3, relief.at(f.x + .3, f.z + .2) + .01, f.z + .2, f.face, 1.35)) } }
    this.easels.count = e; this.blankets.count = b; if (e) this.easels.instanceMatrix.needsUpdate = true; if (b) this.blankets.instanceMatrix.needsUpdate = true
  }

  /** Trees that lose petals in spring or leaves in autumn. */
  private readonly loose = new Map<number, readonly Tree[]>()
  shedding(season: number) { let list = this.loose.get(season); if (!list) { list = this.leaves.filter(t => season ? t.kind !== 'pine' && t.kind !== 'bush' : t.kind === 'blossom' || t.kind === 'violet'); this.loose.set(season, list) } return list }

  /** The nearest house a line of sight goes through. */
  private readonly local = new THREE.Ray(); private readonly back = new THREE.Matrix4(); private readonly meet = new THREE.Vector3()
  pick(ray: THREE.Ray): { id: string; far: number } | null {
    let best: { id: string; far: number } | null = null
    for (const h of this.houses.values()) { this.back.copy(h.group.matrixWorld).invert(); this.local.copy(ray).applyMatrix4(this.back); const hit = this.local.intersectBox(h.box, this.meet); if (!hit) continue; const far = hit.applyMatrix4(h.group.matrixWorld).distanceTo(ray.origin); if (!best || far < best.far) best = { id: h.id, far } }
    return best
  }
  /** Changes whenever a building goes up or grows. */
  get shapes() { let n = this.houses.size; for (const h of this.houses.values()) n = (n * 31 + Math.round(h.box.max.y * 10)) | 0; return n }
  /** Everything that somebody who comes flying has to look out for. */
  get reef(): Rock[] {
    const { relief } = this.o, out: Rock[] = []; for (const h of this.houses.values()) { const p = h.plot; out.push({ x: p.x, z: p.z, r: Math.hypot(p.w, p.d) * .5 + .3, top: relief.at(p.x, p.z) + h.box.max.y }) }
    for (const t of this.leaves) if (t.kind !== 'bush') out.push({ x: t.x, z: t.z, r: 1.3 * t.s, top: relief.at(t.x, t.z) + (t.kind === 'pine' ? 6 : 4.4) * t.s }); return out
  }
  /** Height of a building, for a mark above it. */
  tall(id: string) { const h = this.houses.get(id); return h ? h.box.max.y : 3.6 }
  /** How steeply one has to look down on a spot to see it over the roofs in front of it: metres of height for every metre on the ground, from a side and a distance. */
  steep(at: XZ & { y: number }, dx: number, dz: number, far: number): number {
    let most = 0
    for (const { plot: p, box: b, group } of this.houses.values()) {
      const high = group.position.y + b.max.y * .94 - at.y, ox = at.x - p.x, oz = at.z - p.z; if (high < .8 || ox * ox + oz * oz > (far + 8) ** 2) continue
      const a = p.face * D, c = Math.cos(a), s = Math.sin(a), x = ox * c - oz * s, z = ox * s + oz * c, u = dx * c - dz * s, w = dx * s + dz * c; let near = -1e9, end = 1e9
      for (const [q, v, lo, hi] of [[x, u, b.min.x, b.max.x], [z, w, b.min.z, b.max.z]]) if (Math.abs(v) < 1e-4) { if (q < lo || q > hi) end = -1e9 } else { const i = (lo - q) / v, j = (hi - q) / v; near = Math.max(near, Math.min(i, j)); end = Math.min(end, Math.max(i, j)) }
      if (near > 0 && near < end && near < far) most = Math.max(most, high / Math.max(.4, near + (end - near) * .3), .5 * high / Math.max(.2, near))
    }
    return most
  }
  dispose() {
    this.fire4.dispose(); this.beads.dispose(); this.glades.dispose(); this.tree.dispose(); this.crossings.dispose(); this.shore.dispose(); for (const y of this.yards.values()) y.dispose(); for (const g of this.own) g.dispose(); for (const h of this.houses.values()) if (h.crown) { h.crown.geometry.dispose(); (h.crown.material as THREE.Material).dispose(); h.crown.customDepthMaterial?.dispose() }
    for (const m of [this.wall, this.warm, this.ghost, this.room, this.thing, this.cutting, this.hall, this.soft, this.cutDepth]) m.dispose(); for (const m of [...this.crops.values(), ...this.lampions, this.blankets, this.easels, ...[...this.groves.values()].flatMap(l => l.meshes)]) m.dispose()
  }
}
