// Everything small that stands still on one land: yards, lamps, benches, decorations and the keepsakes of stories. It is
// put together anew whenever something there has changed, as one single shape.
import * as THREE from 'three'
import { isBuilt, seasonOf, tierOf, type Glen } from '../glen'
import { CHART, CORNERS as TALES } from '../cornerStories'
import { isLoft } from '../lofts'
import type { StoryId } from '../tales'
import { decoById, type DecoId } from '../works'
import { BOARD, BOX, BRIDGES, FIELDS, LANDMARKS, landAt, landOf, landOfPlot, plotById, ROOT_GATE, SLOTS, WELL, type LandId, type XZ } from '../world'
import { Gardens, type GardenParts } from './graces'
import { letGo } from './far'
import type { Paint } from './kit'
import { BENCHES, CORNERS, decoModel, FEW, GLOWS, MOVES, postsOn, STAY, WORKYARDS, type Moving } from './paints'
import { D, fromPlot, merged, meshOf, spot, type Head, type Piece } from './pieces'
import { sway, swinging, type Swing } from './tree'

type RGB = readonly [number, number, number]
/** What grows in a flower bed: two colours for every season. */
const BEDDING: readonly (readonly [RGB, RGB])[] = [[[.96, .62, .72], [.98, .88, .5]], [[.42, .58, .9], [.97, .95, .9]], [[.88, .4, .2], [.96, .72, .24]], [[.95, .95, .97], [.62, .5, .8]]]
const fieldSpot = (id: string, u: number, v: number): XZ => { const f = FIELDS.find(q => q.id === id)!, a = f.turn * D; return { x: f.x + u * Math.cos(a) + v * Math.sin(a), z: f.z - u * Math.sin(a) + v * Math.cos(a) } }
/** The jetties of the haven reach out over the clouds. */
export const JETTIES = [{ x: 60.4, z: -29 }, { x: 73, z: -29.2 }] as const
export type YardParts = GardenParts & { thing: THREE.Material }
const teaTime = (g: Glen) => g.chapter === 50 ? g.won : !g.chapter && !!g.journey?.first
// Window ledges on cottage-a, -b and -c. These stay on the ground floor even after extensions.
const LEDGES = [[1.32, 2.04, 1.23, 0], [.75, 1.95, .88, 0], [1.72, 1.35, .98, 52]] as const

export class Yard {
  readonly group = new THREE.Group(); readonly heads: Head[] = []; private boats: THREE.Object3D[] = []; private readonly swings: Swing[] = []; private readonly own: THREE.BufferGeometry[] = []; private signature = ''; private readonly still = new THREE.Group(); readonly gardens: Gardens
  constructor(readonly land: LandId, private readonly o: YardParts) { this.gardens = new Gardens(land, o); this.group.add(this.still, this.gardens.group) }
  /** Returns true when something here has changed. */
  sync(g: Glen): boolean {
    const { land } = this, glen = land === 'glen', { kit } = this.o, slots = SLOTS.filter(s => g.decos[s.id] && landOf(s.gate) === land)
    const little = g.corners && [teaTime(g), glen && !!g.corners.chart, ...TALES.filter(c => c.land === land).map(c => {
      const p = g.corners?.places?.[c.id]
      return p?.built ? p.side : p?.ready ? 'ready' : ''
    })].join()
    const now = [little, g.built.filter(b => landOfPlot(b) === land).join(), g.works.includes('lamps') ? tierOf(g, 'lamps') : 0, g.marks.filter(m => landAt(LANDMARKS[m].x, LANDMARKS[m].z) === land).join(), slots.map(s => s.id + g.decos[s.id]).join(), g.folk.filter(f => landOfPlot(f.home) === land).map(f => f.home + f.job[0] + f.age[0]).join(), seasonOf(g), kit.size, Object.keys(g.lofts).filter(id => landOfPlot(id) === land && !g.lofts[id].every(isLoft)).map(id => id + g.lofts[id] + (g.coats[id] ?? '')).join(), g.sites.filter(s => s.loft && !isLoft(s.loft) && landOfPlot(s.plot) === land).map(s => s.plot + s.loft).join(), glen ? `${g.gate}${g.fields.map(f => f.id).join()}${g.works.includes('footbridge')}` : ''].join('|')
    if (now === this.signature) return false; this.signature = now
    for (const q of this.own) q.dispose(); this.own.length = 0; this.still.clear(); this.swings.length = 0; this.heads.length = 0; this.boats = []
    this.dress(g, slots); return true
  }
  private dress(g: Glen, slots: typeof SLOTS) {
    const { land, o: { kit, relief, thing } } = this, glen = land === 'glen', list: Piece[] = [], y = (p: XZ) => relief.at(p.x, p.z)
    const put = (m: string, x: number, z: number, turn = 0, size: number | readonly [number, number, number] = 1, joints?: readonly string[], at = relief.at(x, z)) => { list.push({ g: kit.build([{ m, j: joints }], { split: 2, key: `still:${m}:${joints ?? ''}` }), m: spot(x, at - .01, z, turn, size) }) }
    const light = (x: number, high: number, z: number, soft: number) => this.heads.push({ x, y: relief.at(x, z) + high, z, soft })
    const move = (m: string, ways: readonly Moving[], x: number, z: number, turn: number, own: number) => { const holder = new THREE.Group(); holder.position.set(x, relief.at(x, z), z); holder.rotation.y = turn * D; for (const way of ways) { const part = swinging(kit, m, way, thing); if (part) { holder.add(part); this.swings.push({ ...way, o: part, own }) } } this.still.add(holder) }
    /** Something with moving parts: what stands still joins the rest, what moves gets a mesh of its own. */
    const whole = (m: string, key: keyof typeof MOVES | '', x: number, z: number, turn: number, own: number, paint?: Paint) => {
      const ways = key ? MOVES[key] ?? [] : [], joints = Object.keys(kit.shapes[m]).filter(j => !ways.some(w => w.j === j)); if (!paint && !ways.length) put(m, x, z, turn)
      else { const shape = kit.build([{ m, j: joints }], { split: 2, key: `still:${m}:${joints}` }); list.push({ g: paint ? kit.painted(shape, paint, `still:${m}:${JSON.stringify(paint)}`) : shape, m: spot(x, relief.at(x, z) - .01, z, turn) }) }
      if (ways.length) move(m, ways, x, z, turn, own)
    }
    for (const [m, x, z, r] of STAY[land]) put(m, x, z, r)
    if (g.corners) {
      if (glen && g.corners.chart) put('sky-chart', CHART.x, CHART.z, CHART.face, .82)
      for (const c of TALES) {
        const p = g.corners.places?.[c.id]
        if (land !== c.land || !p?.ready) continue
        const a = p.side === 'a', { x, z, face } = c
        const piece = (model: string, size = 1, dx = 0, dz = 0, up = 0) => {
          if (!kit.has(model)) return
          const q = fromPlot(c, dx, dz)
          put(model, q.x, q.z, face, size, undefined, up ? y(c) + up : y(q))
        }
        if (!p.built) { piece('logpile', .5); continue }
        switch (c.id) {
          case 'storyseat':
            piece('stump', 1.7)
            if (a) piece('held-book', 2, 0, -.08, .62)
            else piece('picnic', 1, 0, .9)
            break
          case 'windpost':
            piece('signpost')
            if (a) piece('kite', 1.15, .26, .14, 1.27)
            else piece('stump', 1, -.65, .22)
            break
          case 'bridgebell':
            if (a) whole('chimes', 'chimes', x, z, face, 4)
            else { piece('lantern'); light(x, 1.46, z + .4, 1) }
            break
          case 'swap': piece('bookbox'); if (!a) piece('paperboat', .6, -.55, .35, .37); break
          case 'seedbox': piece(a ? 'flowerbed' : 'flowercart'); break
          case 'bath': piece(a ? 'birdbath' : 'lilypool', .85); break
          case 'shadow': piece(a ? 'sundial' : 'stonecat'); break
          case 'weather':
            if (a) piece('ribbons', .77)
            else if (kit.has('pinwheel')) whole('pinwheel', 'pinwheel', x, z, face, 3)
            break
          case 'shelter':
            piece('gazebo', .8)
            if (a) piece('teapot', .34, -.76, .46, .18)
            else { piece('lantern', .77, .74, .88); light(x + .74, 1.12, z + 1.2, .9) }
            break
          case 'post': piece(a ? 'postbox' : 'wishjar'); break
          case 'orbit':
            if (a && kit.has('armillary')) whole('armillary', 'armillary', x, z, face, 2)
            else if (!a) piece('spyglass')
            break
          case 'dawn': piece(a ? 'teapot' : 'icelamp'); if (!a) piece('windowcup', .88, .6, .1, .06); break
        }
      }
    }
    for (const b of BENCHES) if (landOf(b.gate) === land) put('bench', b.x, b.z, b.face ?? 0)
    // Lamps. Better ones carry baskets of flowers, first in the middle of town and then everywhere.
    const posts = postsOn(land), order = g.works.includes('lamps') ? tierOf(g, 'lamps') : 0, grand = kit.has('flowerpost') ? order > 2 ? posts.length : order > 1 ? Math.ceil(posts.length * .4) : 0 : 0
    for (const [i, [x, z, r]] of posts.slice(0, order ? posts.length : FEW[land]).entries()) if (i < grand) { put('flowerpost', x, z, r + 90); light(x, 2.26, z, 1.15) } else { put('lantern', x, z, r); this.heads.push({ x: x + Math.sin(r * D) * .4, y: relief.at(x, z) + 1.46, z: z + Math.cos(r * D) * .4, soft: 1 }) }
    // Whatever has been laid out by hand comes first; crates and barrels keep out of its way.
    this.gardens.dress(g, list, this.heads); const free = (q: XZ) => !this.gardens.taken.some(t => Math.hypot(t.x - q.x, t.z - q.z) < t.room + .55)
    // Yards show who lives there: washing where there are children, logs at the woodcutter's, a bench for the old.
    for (const id of g.built) {
      const p = plotById.get(id); if (!p || landOfPlot(id) !== land) continue
      if (p.work === 'home' && g.corners && teaTime(g)) {
        const [u, v, high, turn] = LEDGES[(+id.slice(1) - 1) % 3], at = fromPlot(p, u, v)
        put('windowcup', at.x, at.z, p.face + turn, 1.16, undefined, y(p) + high)
      }
      if (p.work !== 'home') { for (const [m, u, v, r] of WORKYARDS[p.id] ?? []) { const q = fromPlot(p, u, v); if (free(q)) put(m, q.x, q.z, p.face + r) } continue }
      const folk = g.folk.filter(f => f.home === id), jobs = folk.map(f => f.job), n = +id.slice(1), things = [folk.some(f => f.age === 'kid') ? 'laundry' : '', jobs.includes('farm') || jobs.includes('greenhouse') ? 'crates' : '', jobs.includes('wood') || jobs.includes('sawmill') || jobs.includes('smithy') ? 'logpile' : '', folk.some(f => f.age === 'old') ? 'bench' : '', 'barrel'].filter(Boolean).slice(0, 4)
      for (const [i, m] of things.entries()) { const c = CORNERS[(i + n) % 4], q = fromPlot(p, c[0] + (m === 'laundry' ? Math.sign(c[0]) * .7 : 0), c[1]), turn = p.face + c[2] + (m === 'bench' ? c[2] ? Math.sign(c[0]) * 90 - c[2] : 0 : 0); if (!free(q)) continue; if (m === 'laundry') whole(m, 'laundry', q.x, q.z, turn, n); else put(m, q.x, q.z, turn) }
    }
    // Something pretty on the corners.
    for (const [i, s] of slots.entries()) {
      const id: DecoId = g.decos[s.id], m = decoModel(id); if (!kit.has(m)) continue
      const [rose, butter] = BEDDING[seasonOf(g)]; whole(m, id, s.x, s.z, s.face, i, id === 'flowerbed' ? { ed7887: rose, fad46b: butter } : undefined)
      const glow = GLOWS[id]; if (glow) light(s.x, glow[0], s.z, glow[1])
    }
    // Keepsakes of stories that ended well.
    for (const id of g.marks) {
      const l = LANDMARKS[id], m = id === 'scarecrow' ? 'smilecrow' : id; if (landAt(l.x, l.z) !== land || id === 'redsail' || !kit.has(m)) continue
      whole(m, id as 'chimes', l.x, l.z, l.face, 2); if (id === 'snowlamp') light(l.x, .4, l.z, .9); if (id === 'twinlamps') light(l.x, 1.5, l.z, 1.2); if (id === 'moonswing') light(l.x, 2.4, l.z, .9)
    }
    if (land === 'haven' && kit.has('spanstep')) for (const j of JETTIES) for (let i = 0; i < 5; i++) put('spanstep', j.x, j.z + i, 0, [.82, .8, 1], undefined, y(j) + .02)
    if (glen) this.valley(g, put)
    if (list.length) { const all = letGo(merged(list)), m = meshOf(all, thing); this.own.push(all); this.still.add(m) }
  }
  /** What only the valley has: well and notice board, bridges, the gate of roots, fields and boats. */
  private valley(g: Glen, put: (m: string, x: number, z: number, turn?: number, size?: number | readonly [number, number, number], joints?: readonly string[], y?: number) => void) {
    const { kit, relief, thing } = this.o, mark = (id: StoryId) => g.marks.includes(id), foot = g.works.includes('footbridge')
    put('well', WELL.x, WELL.z, WELL.face); put('board', BOARD.x, BOARD.z, BOARD.face)
    // Until the tree is grown the light of the gate is out.
    put('rootgate', ROOT_GATE.x, ROOT_GATE.z, ROOT_GATE.face, 1, g.gate ? undefined : ['root']); if (g.gate) this.heads.push({ x: ROOT_GATE.x - .98, y: relief.at(ROOT_GATE.x, ROOT_GATE.z) + 1.3, z: ROOT_GATE.z + .62, soft: .8 })
    for (const b of BRIDGES) if (b.id === 'arch' || b.id === 'footbridge' && foot) { const x = (b.a.x + b.b.x) / 2, z = (b.a.z + b.b.z) / 2, turn = Math.atan2(-(b.b.z - b.a.z), b.b.x - b.a.x) / D, len = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z); put(b.id === 'arch' ? 'archbridge' : 'footbridge', x, z, turn, b.id === 'arch' ? [len / 5.6, 1, 1] : [len / 4.7, 1, 1], undefined, (b.a.y + b.b.y) / 2) }
    if (foot) for (const b of BRIDGES) if (b.id === 'arch') for (const s of [-1, 1]) this.heads.push({ x: (b.a.x + b.b.x) / 2 + s * 3.05, y: b.a.y + 1, z: 3.8, soft: .5 })
    if (g.fields.length) { const at = fieldSpot('field1', -1.6, .6); put('scarecrow', at.x, at.z, 24); if (seasonOf(g) === 1 || seasonOf(g) === 2) { put('haystack', -16.1, 7.3, 0); put('haystack', -15.2, 8, 50, .8) } }
    if (g.fields.some(f => f.id === 'field3')) put('cart', -18.9, 19.2, 110)
    if (mark('lamb')) for (let i = 0; i < 9; i++) { const a = (i + .5) / 10 * Math.PI * 2 + .6, x = -30.7 + Math.cos(a) * 2.75, z = -11.7 + Math.sin(a) * 2.75; if (x > BOX.x0 + .4) put('fence', x, z, 90 - a / D) }
    const boat = (m: string, x: number, z: number, turn: number) => { const o = meshOf(kit.build([{ m, j: ['hull'] }], { key: m + ':hull' }), thing); o.position.set(x, .02, z); o.rotation.y = turn * D; o.userData.turn = turn; this.still.add(o); this.boats.push(o) }
    boat('rowboat', -6.9, 17.4, 24); if (mark('redsail')) boat('redsail', LANDMARKS.redsail.x, LANDMARKS.redsail.z, 168); if (isBuilt(g, 'dock')) boat('rowboat', -9.1, 13.2, 100)
  }
  update(now: number, dt: number, wind: number) {
    sway(this.swings, now, dt, wind)
    for (const [i, b] of this.boats.entries()) { b.position.y = .03 + .025 * Math.sin(now * 1.1 + i * 2); b.rotation.set(.03 * Math.sin(now * .9 + i), ((b.userData.turn as number) + 4 * Math.sin(now * .23 + i)) * D, .04 * Math.sin(now * 1.2 + i * 3)) }
  }
  dispose() { for (const g of this.own) g.dispose(); this.gardens.dispose() }
}
/** How wide a decoration is, for picking it with a finger. */
export const decoReach = (id: DecoId) => decoById.get(id)?.big ? 1.7 : .9
