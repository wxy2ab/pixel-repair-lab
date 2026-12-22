// Everything people have built: houses and workshops, main buildings, building sites, fields, and the halls below. It
// follows the simulation and changes only what has changed there. Trees, yards and bridges have files of their own.
import * as THREE from 'three'
import { hourOf, mainLevel, opens, seasonOf, seasonsOf, tierOf, type Folk, type Glen, type Site } from '../glen'
import { TABLES } from '../places'
import { isMain, isSpan } from '../works'
import { BOARD, BOX, BRIDGES, dice, doorOf, ease, FIELDS, landOfPlot, mix, plotById, ROOMS, ROOT_GATE, SHAFT, SQUARE, TREE, WELL, type LandId, type MainId, type Plot, type RoomId, type XZ } from '../world'
import { Crossings } from './crossings'
import type { SeasonLook } from './daylight'
import { avenue, trunkGeometry, type Plants, type Tree } from './flora'
import type { HallLights } from './ground'
import { modelOf } from './folk'
import type { Kit, Paint } from './kit'
import { solidMaterial, type Look } from './look'
import type { Lamp, LampMap, Relief, RoadMap, Shade, ShelterMap } from './maps'
import { CHIMNEYS, FIRES, LATE, paintOf, TURNS, type Turning } from './paints'
import { D, fromPlot, lend, lightWith, merged, meshOf, spot, type Head } from './pieces'
import { COURSE, course, courseAt, layers, type Layer } from './tower'
import { GreatTree, healingCrown } from './tree'
import { Yard } from './yards'

type House = { id: string; plot: Plot; land: LandId; model: string; group: THREE.Group; body: THREE.Mesh | null; roof: THREE.Mesh | null; inside: THREE.Mesh | null; crown: THREE.Mesh | null; turning: { way: Turning; o: THREE.Object3D }[]; lift: number; pop: number; box: THREE.Box3; grown: boolean; now: number; to: number } & Looks
/** The state a building is in: its level, for the temple the season whose door is open, its coat of paint, and all of that in one word. */
type Looks = { level: number; season: number; coat: number; look: string }
type Work = { group: THREE.Group; /** Up to which height the new walls stand by now. */ cut: number; low: number; high: number; own?: THREE.BufferGeometry }
export type Chimney = XZ & { y: number; plot: string }
/** A land that can be seen: its ground, what grows there and the picture of its roads. */
export type Country = { land: LandId; group: THREE.Group; road: RoadMap; trees: readonly Tree[]; round: THREE.Sphere }

/** Where work that belongs to nobody's plot is heaped up. */
const HEAPS: Readonly<Record<string, XZ>> = { footbridge: { x: -7.6, z: -7.4 }, lamps: { x: SQUARE.x + 4.6, z: SQUARE.z + 1.6 }, paving: { x: .3, z: 5.2 }, avenue: { x: 8.7, z: .2 }, plaza: { x: 5.8, z: 5.1 } }
/** Where a building site is, for marks and taps. */
export function siteSpot(s: Pick<Site, 'work' | 'plot'>): XZ { const b = isSpan(s.work) ? BRIDGES.find(q => q.id === s.work) : undefined; return plotById.get(s.plot) ?? FIELDS.find(f => f.id === s.plot) ?? b?.a ?? HEAPS[s.work] ?? HEAPS.lamps }

export type TownParts = { look: Look; kit: Kit; relief: Relief; shelter: ShelterMap; lampMap: LampMap; plants: Plants; lands: ReadonlyMap<LandId, Country>; tints: SeasonLook; halls: HallLights; night: { value: number }; direct: boolean; rich: number }
export class Town {
  readonly group = new THREE.Group()
  readonly houses = new Map<string, House>()
  readonly smoke: Chimney[] = []
  /** Lamp heads, for a little halo at night. */
  heads: Head[] = []
  /** Tops of roofs where birds like to sit. */
  readonly perches: (XZ & { y: number })[] = []
  readonly tree: GreatTree; readonly crossings: Crossings
  private readonly wall: THREE.ShaderMaterial; private readonly ghost: THREE.ShaderMaterial; private readonly room: THREE.ShaderMaterial; private readonly thing: THREE.ShaderMaterial; private readonly cutting: THREE.ShaderMaterial; private readonly hall: THREE.ShaderMaterial; private readonly soft: THREE.ShaderMaterial; private readonly cutDepth: THREE.ShaderMaterial
  private readonly own = new Set<THREE.BufferGeometry>(); private readonly yards = new Map<LandId, Yard>(); private readonly grounds = new Map<LandId, string>(); private readonly groves = new Map<LandId, { meshes: THREE.InstancedMesh[]; trees: Tree[] }>(); private readonly works = new Map<string, Work>()
  private lampSignature = ''; private cropSignature = ''; private peeked = ''; private first = true; private last = -1; private stale = true; private leaves: Tree[] = []; private plaza = 0; private trial: { id: string; coat: number } | null = null; private lanterns: Head[] = []
  private readonly crops = new Map<string, THREE.InstancedMesh>(); private readonly beds = new Map<string, { x: number; y: number; z: number; turn: number; tone: number }[]>()
  private readonly rooms = new Map<RoomId, { woken: THREE.Mesh | null; prize: THREE.Mesh | null; lamp: THREE.Mesh; now: number; awake: number }>()
  private readonly strings = new THREE.Group(); private readonly flags: THREE.Mesh; private readonly feast = new THREE.Group(); private readonly lampions: THREE.InstancedMesh[] = []; private readonly fire: THREE.Mesh
  private readonly blankets: THREE.InstancedMesh; private readonly easels: THREE.InstancedMesh; private readonly snowman: THREE.Mesh

  constructor(private readonly o: TownParts) {
    const { look, kit, direct, halls, relief, night } = o
    this.wall = solidMaterial(look, { direct }); this.ghost = solidMaterial(look, { direct, ghost: true }); this.room = solidMaterial(look, { direct, inside: true, snow: false }); this.thing = solidMaterial(look, { direct, lamp: night }); this.hall = solidMaterial(look, { direct, halls, snow: false }); this.soft = solidMaterial(look, { direct, sway: true })
    this.cutting = solidMaterial(look, { direct, cut: true, side: THREE.DoubleSide }); const uCut = { value: 0 }
    this.cutDepth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uCut }, vertexShader: 'varying vec2 vZW; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; vZW = gl_Position.zw; }', fragmentShader: '#include <packing>\n varying vec2 vZW; varying float vY; uniform float uCut; void main() { if (vY > uCut) discard; gl_FragColor = packDepthToRGBA(.5 * vZW.x / vZW.y + .5); }' })
    this.tree = new GreatTree({ look, kit, relief, atlas: o.plants.atlas, tints: o.tints, direct, rich: o.rich, wall: this.wall, thing: this.thing }); this.crossings = new Crossings({ kit, relief, thing: this.thing, night })
    this.group.add(this.tree.group, this.crossings.group, this.strings, this.feast)
    // Crops, one shape for all plants of a kind.
    for (const f of FIELDS) { const roll = dice(f.id.length * 31 + f.x), nx = Math.floor((f.w - .5) / .72), nz = Math.floor((f.d - .5) / .85), list: { x: number; y: number; z: number; turn: number; tone: number }[] = [], a = f.turn * D; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const u = (i - (nx - 1) / 2) * .72 + (roll() - .5) * .12, v = (j - (nz - 1) / 2) * .85 + (roll() - .5) * .08, x = f.x + u * Math.cos(a) + v * Math.sin(a), z = f.z - u * Math.sin(a) + v * Math.cos(a); list.push({ x, z, y: relief.at(x, z), turn: roll() * 360, tone: roll() }) } this.beds.set(f.id, list) }
    for (const kind of ['sprout', 'cabbage', 'wheat', 'pumpkin', 'greens']) { const shape = kit.build([{ m: kind }], { split: 9, key: 'crop-' + kind }), mat = shape.getAttribute('kind'); for (let i = 0; i < mat.count; i++) mat.setY(i, .34); const mesh = new THREE.InstancedMesh(shape, this.soft, 240); mesh.count = 0; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(-25, 1, 12), 14); mesh.castShadow = !direct; mesh.receiveShadow = true; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); this.crops.set(kind, mesh); this.group.add(mesh) }
    const few = (m: string, n: number) => { const mesh = new THREE.InstancedMesh(kit.build([{ m }], { split: 3, key: m }), this.thing, n); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh); return mesh }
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
    if (id === 'tower') return { level: g.tower.length, season: 0, coat: 0, look: seasonsOf(g) }
    const level = isMain(id) ? mainLevel(g, id as MainId) : tierOf(g, id), season = id === 'temple' ? seasonOf(g) : 0, coat = this.trial?.id === id ? this.trial.coat : g.coats[id] ?? 0; return { level, season, coat, look: `${level}s${season}c${coat}` }
  }
  /** Shows a building in another colour before anybody pays for the paint. */
  /** Answers whether this is the first colour somebody tries on this building. */
  tryCoat(trial: { id: string; coat: number } | null): boolean { const first = trial?.id !== this.trial?.id; if (!first && trial?.coat === this.trial?.coat) return false; this.trial = trial; this.stale = true; return first }
  /** Which joints belong to the walls and which come off with the roof. Whatever cannot be opened is a single shape. */
  private parts(model: string, level: number, grown: boolean, season = 0): { body: string[]; roof: string[] } {
    const more = ['l2', 'l3', 'l4'].slice(0, level - 1), doors = model === 'temple' ? [0, 1, 2, 3].map(i => (i === season ? 'open' : 'shut') + i) : [], body = ['root', 'glow', ...doors, ...(grown ? ['grown'] : [])]
    return this.o.kit.has(model, 'inside') ? { body, roof: ['roof', ...more] } : { body: [...body, 'roof', ...more], roof: [] }
  }
  /** The work to be done before `g` can be shown, in slices short enough for a progress bar. */
  slices(g: Glen): (() => void)[] {
    const seen = new Set<string>(), list: (() => void)[] = []
    for (const id of [...g.built, ...g.sites.filter(s => s.tier === 1 && plotById.has(s.plot)).map(s => s.plot)]) {
      const model = modelOf(id); if (!this.o.kit.has(model)) continue; const { level, look } = this.lookOf(g, id), key = model + level; if (seen.has(key)) continue; seen.add(key)
      if (id === 'tower') { list.push(() => { for (const l of layers(look || String(seasonOf(g)))) this.shape(id, [l.j]) }, () => { this.shape(id, ['cap']) }); continue }
      const { body, roof } = this.parts(model, level || 1, false, seasonOf(g)); list.push(() => { this.shape(model, body) }); if (roof.length) list.push(() => { this.shape(model, roof) }, () => { this.shape(model, ['inside']) })
    }
    return [...list, () => { this.tree.sync(g) }, () => { this.sync(g) }]
  }
  /** Something was done by hand: look at everything again. */
  touch() { this.stale = true }
  /** Compares the town with what is standing here and builds, moves or removes what differs. */
  sync(g: Glen) {
    if (!this.stale && g.t === this.last) return; this.stale = false; this.last = g.t
    const { lands, kit } = this.o, fresh = !this.first; let changed = false
    for (const id of g.built) { const p = plotById.get(id), land = landOfPlot(id); if (!p || !lands.has(land) || !kit.has(modelOf(id))) continue; const v = this.lookOf(g, id), h = this.houses.get(id); if (!h) { this.raise(p, land, v, fresh); changed = true } else if (h.look !== v.look) { const up = v.level > h.level, coat = v.coat !== h.coat; Object.assign(h, v); this.furbish(h); if (up && fresh) h.pop = 1; changed ||= up || !coat } }
    this.tree.sync(g); this.crossings.sync(g); this.found(g)
    for (const [land, c] of lands) {
      let yard = this.yards.get(land); if (!yard) { yard = new Yard(land, { kit, relief: this.o.relief, thing: this.thing }); this.yards.set(land, yard); this.group.add(yard.group) }
      if (land === 'glen' || opens(g, land)) changed = yard.sync(g) || changed
      const now = this.groundOf(g, land); if (now !== this.grounds.get(land)) { this.grounds.set(land, now); this.layGround(g, c); changed = true }
    }
    this.plaza = g.works.includes('plaza') ? tierOf(g, 'plaza') : 0
    if (changed || this.first) { this.heads = [...this.tree.heads, ...this.crossings.heads, ...this.lanterns, ...[...this.yards.values()].flatMap(y => y.heads)]; this.lampSignature = '' } this.first = false
  }
  private raise(p: Plot, land: LandId, v: Looks, fresh: boolean) {
    const model = modelOf(p.id), group = new THREE.Group(), y = this.o.relief.at(p.x, p.z) - .02, h: House = { id: p.id, plot: p, land, model, group, body: null, roof: null, inside: null, crown: null, turning: [], lift: 0, pop: fresh ? 1 : 0, box: new THREE.Box3(), now: 0, to: 0, grown: false, ...v }
    group.position.set(p.x, y, p.z); group.rotation.y = p.face * D; this.houses.set(p.id, h); this.group.add(group); this.furbish(h)
    if (model === 'healtree') { h.crown = healingCrown({ look: this.o.look, atlas: this.o.plants.atlas, direct: this.o.direct, rich: this.o.rich }); group.add(h.crown) }
    const c = CHIMNEYS[model]; if (c) { const q = fromPlot(p, c[0], c[2]); this.smoke.push({ ...q, y: y + c[1], plot: p.id }) }
    if (p.work === 'home' || p.work === 'school' || p.work === 'library') { const q = fromPlot(p, -.6, 0); this.perches.push({ ...q, y: y + h.box.max.y - (model === 'cottage-a' ? .95 : model === 'cottage-b' ? .62 : 1.2) }) }
  }
  /** Puts up the walls and the roof that go with the present level. */
  private furbish(h: House) {
    if (h.id === 'tower') return this.stack(h)
    const { kit } = this.o, paint = paintOf(h.id, h.coat), { body, roof } = this.parts(h.model, h.level, h.grown, h.season); for (const m of [h.body, h.roof, h.inside]) if (m) h.group.remove(m); h.inside = null; h.box.makeEmpty()
    const add = (joints: readonly string[]) => { const g = this.shape(h.model, joints, paint); if (!g) return null; const m = meshOf(g, this.wall); lightWith(m, () => h.now); h.group.add(m); h.box.union(g.boundingBox!); return m }
    h.body = add(body); h.roof = roof.length ? add(roof) : null; h.lift = h.id === this.peeked ? Math.max(h.lift, .01) : h.lift
    for (const way of TURNS[h.model] ?? []) {
      if (h.level < (way.from ?? 1) || h.turning.some(t => t.way === way)) continue
      const g = kit.build([{ m: h.model, j: [way.j], at: [-way.at[0], -way.at[1], -way.at[2]] }], { key: h.model + ':' + way.j, ground: false })
      for (const c of way.copies ?? [{ at: way.at, turn: 0 }]) { const m = meshOf(g, this.thing), holder = new THREE.Group(); holder.position.set(...c.at); holder.rotation.y = c.turn * D; holder.add(m); h.group.add(holder); h.turning.push({ way, o: m }) }
    }
  }

  /** The tower is put together anew for every course. The sculpted pieces are shared, so that takes a moment only. */
  private stack(h: House) {
    if (h.body) { h.group.remove(h.body); this.own.delete(h.body.geometry); h.body.geometry.dispose() }
    const g = this.pile(layers(h.look)), cap = this.shape('tower', ['cap'])!, { y, s } = courseAt(h.level); h.body = meshOf(g, this.wall); lightWith(h.body, () => h.now); h.group.add(h.body)
    if (!h.roof) { h.roof = meshOf(cap, this.wall); lightWith(h.roof, () => h.now); h.group.add(h.roof); h.roof.position.y = y } h.roof.scale.setScalar(s); h.box.copy(g.boundingBox!).union(cap.boundingBox!.clone().applyMatrix4(spot(0, y, 0, 0, s)))
    const p = h.plot, at = (u: number, v: number, high: number, soft: number) => this.lanterns.push({ ...fromPlot(p, u, v), y: h.group.position.y + high, soft, high: true }); this.lanterns.length = 0; at(0, 0, y + .42 * s, 1.5 * Math.sqrt(s))
    for (const l of layers(h.look)) if (l.j === 'gala') for (const u of [-1, 1]) at(u * 1.32 * l.s, 1.32 * l.s, l.y + .78 * l.s, .8 * l.s); else if (l.j === 'deck') at(1.32 * l.s, 1.32 * l.s, l.y + .78 * l.s, .6 * l.s)
  }
  private pile(list: readonly Layer[], more: readonly { j: string; y: number; s: number }[] = []): THREE.BufferGeometry { const g = merged([...list, ...more].map(l => ({ g: this.shape('tower', [l.j])!, m: spot(0, l.y, 0, 'turn' in l ? l.turn as number : 0, l.s) }))); g.computeBoundingBox(); g.computeBoundingSphere(); this.own.add(g); return g }

  // ---- Building sites ----------------------------------------------------------------------------------------------
  /** Every place where something is being built or improved right now. */
  private found(g: Glen) {
    const want = new Set<string>()
    for (const s of g.sites) {
      if (isSpan(s.work)) continue; const share = Math.min(1, s.done / s.need), id = `${s.plot}:${s.tier}${s.plot === 'tower' ? ':' + seasonOf(g) : ''}`; want.add(id); const was = this.works.get(id); if (was) { was.cut = was.low + was.high * share; continue }
      const p = plotById.get(s.plot), model = p ? modelOf(p.id) : ''; if (p && (!this.o.lands.has(landOfPlot(p.id)) || !this.o.kit.has(model))) continue
      const at = siteSpot(s), group = new THREE.Group(), y = this.o.relief.at(at.x, at.z), w: Work = { group, cut: 0, low: y, high: 1 }, rising = (shape: THREE.BufferGeometry) => { const m = meshOf(shape, this.cutting), cut = () => w.cut; lend(m, 'uCut', cut); m.customDepthMaterial = this.cutDepth; m.onBeforeShadow = (_r, _o, _c, _s, _g, depth) => { const d = depth as THREE.ShaderMaterial; d.uniforms.uCut.value = cut(); d.uniformsNeedUpdate = true }; m.position.y = -.02; group.add(m) }
      if (p?.id === 'tower' && s.tier > 1) {
        // The roof stands on jacks while the next course goes in under it.
        const i = s.tier - 1, { y: up, s: k } = courseAt(i), jacks = meshOf(this.shape('tower', ['props'])!, this.thing); rising(w.own = this.pile(course(i, seasonOf(g)))); jacks.position.y = up; jacks.scale.setScalar(k); group.add(jacks); group.rotation.y = p.face * D; w.low = y + up; w.high = COURSE * k + .06
      } else if (p) {
        // Walls rise course by course; when a house is improved only its new parts do.
        const level = s.tier, { body, roof } = this.parts(model, 1, false, seasonOf(g)), shape = p.id === 'tower' ? w.own = this.pile(layers(String(seasonOf(g))), [{ j: 'cap', ...courseAt(1) }]) : this.shape(model, level > 1 ? ['l' + level] : [...body, ...roof], paintOf(p.id, g.coats[p.id])), whole = p.id === 'tower' ? null : this.shape(model, ['root', 'roof']), high = Math.max(shape?.boundingBox!.max.y ?? 1, 1); w.low = y + .25; w.high = high + .4; if (shape) rising(shape)
        const f = meshOf(this.shape('scaffold', ['root'])!, this.thing), k = level > 1 ? 1.12 : 1; f.scale.set(p.w / 4.5 * k, Math.min(1.7, Math.max(.8, (whole?.boundingBox!.max.y ?? high) / 4.6)), p.d / 4.1 * k); group.add(f); group.rotation.y = p.face * D
      } else for (const [m, x, z, r] of [['logpile', -.7, 0, 20], ['crates', .6, .3, 0], ['barrel', .2, -.7, 0]] as const) { const o = meshOf(this.shape(m, ['root'])!, this.thing); o.position.set(x, 0, z); o.rotation.y = r * D; group.add(o) }
      group.position.set(at.x, y, at.z); w.cut = w.low + w.high * share; this.group.add(group); this.works.set(id, w)
    }
    for (const [id, w] of this.works) if (!want.has(id)) { this.group.remove(w.group); this.works.delete(id); if (w.own) { this.own.delete(w.own); w.own.dispose() } }
  }

  // ---- Ground ------------------------------------------------------------------------------------------------------
  private groundOf(g: Glen, land: LandId) { const tier = (w: 'paving' | 'plaza' | 'avenue') => g.works.includes(w) ? tierOf(g, w) : 0, sites = g.sites.map(s => s.plot); return [land === 'glen' || opens(g, land), [...g.built, ...sites].filter(b => plotById.has(b) && landOfPlot(b) === land).join(), tier('paving'), tier('avenue'), g.works.filter(isSpan).join(), land === 'glen' ? `${tier('plaza')}${Math.min(14, g.built.length)}${g.fields.length}${g.works.includes('footbridge')}` : ''].join('|') }
  /** Paths, young trees along them, and shade under the eaves. */
  private layGround(g: Glen, c: Country) {
    const { shelter, plants, relief } = this.o, { land } = c, shades: Shade[] = [], open = land === 'glen' || opens(g, land), tier = (w: 'paving' | 'plaza' | 'avenue') => g.works.includes(w) ? tierOf(g, w) : 0
    c.road.paint({ open, works: w => g.works.includes(w), built: id => g.built.includes(id) || g.fields.some(f => f.id === id), square: Math.max(0, Math.min(1, (g.built.length - 5) / 9)), paving: tier('paving'), plaza: tier('plaza') })
    const order = tier('avenue'), old = this.groves.get(land), all = open && order ? avenue(land, c.trees) : [], young = order === 1 ? all.filter((_, i) => land === 'glen' ? i % 4 < 3 : i % 2 < 1) : order === 3 ? all.map(t => ({ ...t, s: t.s * 1.28 })) : all
    if (old) { for (const m of old.meshes) { c.group.remove(m); m.dispose() } this.groves.delete(land) }
    if (young.length) { const meshes = plants.stand(young, land, (x, z) => relief.at(x, z), c.round); for (const m of meshes) c.group.add(m); this.groves.set(land, { meshes, trees: young }) }
    for (const id of new Set([...g.built, ...g.sites.map(s => s.plot)])) { const p = plotById.get(id); if (p && landOfPlot(id) === land && p.work !== 'dock') shades.push({ x: p.x, z: p.z, w: p.w * .88, d: p.d * .88, turn: p.face, dark: p.work === 'market' || p.work === 'apiary' || p.work === 'orchard' || p.work === 'moongarden' ? .4 : .62, soft: .75 }) }
    if (land === 'glen') shades.push({ ...WELL, w: 1.3, d: 1.3, turn: 0, dark: .4, soft: .3 }, { ...BOARD, w: 1.5, d: .2, turn: BOARD.face, dark: .35, soft: .3 }, { ...ROOT_GATE, w: 2.4, d: .6, turn: 0, dark: .45, soft: .4 }, { x: TREE.x, z: TREE.z, w: 2.2, d: 2.2, turn: 0, dark: .55, soft: 1.4 })
    shelter.paint(land, shades, [...c.trees, ...young].map(t => ({ x: t.x, z: t.z, r: t.kind === 'bush' ? .5 * t.s : 1.1 * t.s }))); this.leaves = [...this.o.lands.values()].flatMap(l => [...l.trees, ...this.groves.get(l.land)?.trees ?? []]); this.loose.clear()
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
    for (const [i, paint] of colors.entries()) { const mine = places.filter((_, k) => k % 4 === i), g = kit.painted(kit.build([{ m: 'lampion' }], { shelter: false, key: 'lampion' }), paint, 'lampion' + i), m = new THREE.InstancedMesh(g, this.thing, mine.length); for (const [k, at] of mine.entries()) m.setMatrixAt(k, at); this.lampions.push(m); this.strings.add(m) }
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

  update(g: Glen, s: { now: number; dt: number; dark: number; snow: number; wind: number; party: boolean; feast: boolean; folk: readonly Folk[]; boats: boolean }) {
    const { now, dt, dark } = s, hour = hourOf(g), slow = Math.min(1, dt * 1.6), night = this.o.night
    night.value += ((dark > .12 ? 1 : 0) - night.value) * Math.min(1, dt * 1.2)
    const inside = new Map<string, number>(), glad = new Map<string, [number, number]>(); for (const f of s.folk) { if (f.inside) inside.set(f.inside, Math.max(inside.get(f.inside) ?? 0, f.act === 'sleep' ? .13 : 1)); const j = glad.get(f.home); if (j) { j[0] += f.joy; j[1]++ } else glad.set(f.home, [f.joy, 1]) }
    for (const h of this.houses.values()) {
      h.to = dark > .12 ? inside.get(h.id) ?? (h.plot.work === 'home' ? .1 : isMain(h.id) || h.id === 'tower' ? .85 : hour > 23 || hour < 5 ? .1 : LATE.has(h.model) ? .9 : .4) : FIRES.has(h.model) ? .3 : 0
      h.now += (h.to * (.93 + .07 * Math.sin(now * 3.1 + h.plot.x)) - h.now) * slow
      // The roof comes back while somebody is choosing a colour for it.
      const up = h.id === this.peeked && this.trial?.id !== h.id ? 1 : 0; if (h.lift !== up || h.lift) {
        h.lift = up ? Math.min(1, h.lift + dt * 1.7) : Math.max(0, h.lift - dt * 1.7); const k = h.lift * h.lift * (3 - 2 * h.lift)
        if (h.lift && !h.inside) { const g2 = this.shape(h.model, ['inside'], paintOf(h.id, h.coat)); if (g2) { h.inside = meshOf(g2, this.room); lightWith(h.inside, () => .35 + .65 * Math.max(h.now, night.value * .9)); h.group.add(h.inside) } }
        if (h.roof) { h.roof.position.y = k * 2.6; h.roof.material = h.lift ? this.ghost : this.wall; h.roof.visible = k < .98; h.roof.castShadow = k < .5; if (h.lift) h.roof.onBeforeRender = (_r, _s, _c, _g, m) => { const u = m as THREE.ShaderMaterial; u.uniforms.uFlame.value = h.now; if (u.uniforms.uGhost) u.uniforms.uGhost.value = h.lift ? k * 1.05 : 0; u.uniformsNeedUpdate = true } }
        for (const t of h.turning) t.o.visible = !h.lift || t.way.j === 'wheel'
        if (h.inside) h.inside.visible = h.lift > 0
      }
      if (h.pop > 0) { h.pop = Math.max(0, h.pop - dt * 1.4); const k = 1 - h.pop, b = 1 - Math.cos(k * 14) * Math.exp(-k * 5) * .22; h.group.scale.set(2 - b, b, 2 - b) }
      if (h.id === 'tower' && h.roof) { const { y, s: k } = courseAt(h.level); h.roof.position.y += (y + (g.sites.some(q => q.plot === h.id) ? COURSE * k : 0) - h.roof.position.y) * Math.min(1, dt * 2.4) }
      for (const t of h.turning) t.o.rotation[t.way.axis] = this.turned(h.model, t.way.j, now, hour, dark, s.wind)
      if (h.crown) { const size = .74 + .1 * h.level; h.crown.scale.setScalar(size); h.crown.position.y = (1 - size) * 5.6 }
      // Homes where people are glad put up a porch and window boxes.
      const joy = glad.get(h.id); if (h.plot.work === 'home' && !h.grown && joy && joy[0] / joy[1] >= 70) { h.grown = true; this.furbish(h) }
    }
    this.tree.update(g, s); this.crossings.update(g, { now, dt, seen: s.boats }); for (const y of this.yards.values()) y.update(now, dt, s.wind)
    this.feast.visible = s.feast; this.strings.visible = s.party || this.plaza > 1; this.flags.visible = s.party || this.plaza > 2; this.fire.visible = s.party && dark > .05; if (this.fire.visible) this.fire.scale.y = 1 + .12 * Math.sin(now * 11) * Math.sin(now * 7.3)
    this.snowman.visible = s.snow > .45
    this.plant(g); this.visit(s.folk)
    for (const [i, r] of ROOMS.entries()) { const room = this.rooms.get(r.id)!, state = g.halls[r.id], light = this.o.halls.value[i]; room.now += ((state ? 1 : 0) - room.now) * Math.min(1, dt * 1.1); room.awake += ((state > 1 ? 1 : 0) - room.awake) * Math.min(1, dt * .9); light.w = room.now * (.95 + .3 * room.awake + .06 * Math.sin(now * 2.3 + i * 2)); if (room.woken) { room.woken.visible = room.awake > .02; room.woken.scale.setScalar(.6 + .4 * room.awake); room.woken.position.y = r.y + (r.id === 'mirror' ? .13 : 0) + (1 - room.awake) * .5 + (r.id === 'heart' ? 0 : .02 * Math.sin(now * 1.3 + i)) } if (room.prize) { room.prize.visible = state > 0 && state < 3; room.prize.position.y = r.y + (r.id === 'mirror' ? .13 : .03 * Math.sin(now * 2 + i)) } }
    this.shine(g, dark, s.party || this.plaza > 1)
  }
  /** How far a turning part has gone round. */
  private turned(model: string, joint: string, now: number, hour: number, dark: number, wind: number) {
    if (joint === 'short') return -hour / 12 * Math.PI * 2; if (joint === 'long') return -(hour % 1) * Math.PI * 2
    if (model === 'mill') return now * -(.25 + wind * .9); if (model === 'sawmill') return now * .9; if (model === 'beacon') return now * .42
    if (model === 'school') return hour > 7.4 && hour < 7.9 || hour > 11.9 && hour < 12.2 ? .5 * Math.sin(now * 6) : .02 * Math.sin(now)
    return joint === 'rings' ? now * .22 : dark > .4 ? now * .03 : .4
  }
  /** The lamp of the lighthouse, for its two long rays: where it is and which way it looks. */
  get beam() { const h = this.houses.get('beacon'); return h ? { x: h.group.position.x, y: h.group.position.y + 6.7, z: h.group.position.z, turn: h.plot.face * D + (h.turning[0]?.o.rotation.y ?? 0), power: h.now } : null }
  /** Tells the ground where lamps throw their light, whenever that has changed. */
  private shine(g: Glen, dark: number, party: boolean) {
    const now = `${this.heads.length}|${[...this.houses.values()].map(h => h.to > .5 ? 2 : h.to > .2 ? 1 : 0).join('')}|${g.level}|${party}|${dark > .05}`; if (now === this.lampSignature) return; this.lampSignature = now
    const list: Lamp[] = this.heads.filter(h => !h.high).map(h => ({ x: h.x, z: h.z, r: 5.4 * h.soft, color: [1, .68, .32], power: 1.05 * h.soft }))
    for (const h of this.houses.values()) if (h.to > .05) { const p = h.plot, d = doorOf(p, .9), k = Math.min(1, h.to); list.push({ ...d, r: 4, color: [1, .66, .3], power: .85 * k }, { x: p.x, z: p.z, r: 5.2, color: [1, .62, .28], power: .5 * k }) }
    list.push({ x: TREE.x, z: TREE.z + 1.4, r: 7 + g.level, color: [1, .8, .34], power: .5 + .14 * g.level }); if (party) list.push({ x: SQUARE.x, z: SQUARE.z, r: 8.5, color: [1, .56, .24], power: .8 })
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
  /** Height of a building, for a mark above it. */
  tall(id: string) { const h = this.houses.get(id); return h ? h.box.max.y : 3.6 }
  dispose() {
    this.tree.dispose(); this.crossings.dispose(); for (const y of this.yards.values()) y.dispose(); for (const g of this.own) g.dispose(); for (const h of this.houses.values()) if (h.crown) { h.crown.geometry.dispose(); (h.crown.material as THREE.Material).dispose(); h.crown.customDepthMaterial?.dispose() }
    for (const m of [this.wall, this.ghost, this.room, this.thing, this.cutting, this.hall, this.soft, this.cutDepth]) m.dispose(); for (const m of [...this.crops.values(), ...this.lampions, this.blankets, this.easels, ...[...this.groves.values()].flatMap(l => l.meshes)]) m.dispose()
  }
}
