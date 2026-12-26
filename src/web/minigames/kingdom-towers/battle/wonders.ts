// The wonders of the maps, one on every level from the sixteenth on: a slide full of logs, three bells, a tortoise older than the road.
// This is where their parts come together: what stands there (wondersProps), the signs over it (wondersSigns), what they let loose on
// the road (wondersRoad) and do to the armies (wondersSpells). Here is what the player points at, what lights up around a place, and
// how far an act would reach.
import type { Enemy } from '../../hero-towers/engine'
import type { ActDef, Deed, Flooding } from '../../hero-towers/wonders'
import { BEAMS, WINDS } from '../../hero-towers/wonderPlay'
import type { Spot, WonderWorks } from '../../hero-towers/wonderWorks'
import { ARMS } from '../art/arms'
import { turn } from '../art/moves'
import { GLOBE, PILLAR } from '../scene/domes'
import { ink, type Paint } from '../scene/fx'
import { POOL, RING, RIPPLE } from '../scene/marks'
import { DUST, EMBER, SMOKE, SPARK, STAR, WISP } from '../scene/motes'
import { ARCANE, BEAM, LIGHTLINE, SMOKY, WINDY } from '../scene/strands'
import type { Handlers } from './events'
import type { Extra } from './extra'
import type { Foe, Guise } from './foes'
import { Bands, CIRCLE, REACH, SPOT, type Step } from './wondersBand'
import { COCONUT, FROG, LEAF, MOON, POST, ROOT, SLAB, STRAW } from './wondersForge'
import { hue } from './wondersKit'
import { Props, type Site } from './wondersProps'
import { Road, type Wonder } from './wondersRoad'
import { WonderSigns } from './wondersSigns'
import { Charms } from './wondersSpells'
import { clamp, cos, ease, hypot, max, min, random, sin, some, toward, type World } from './world'

const { PI } = Math, TAU = PI * 2, mix = (a: number, b: number, k: number) => a + (b - a) * k
const ALARM = 0xf07a5a, CREAM = 0xffeec4
/** Where everybody is marked at once, a mark is a quiet one. */
const MOONLIT: Guise = { plight: { mark: .3 } }
const HIDDEN: Guise = { hidden: true }, BURNS: Guise = { plight: { burn: .6 } }, CHOKES: Guise = { plight: { venom: .7 } }
/** What becomes of those who stand in it. */
const SUFFERS: Partial<Record<Flooding, Guise>> = { lava: BURNS, iron: BURNS, birdfire: BURNS, soulfire: { tone: 0x8ca4bc, much: .4, plight: { burn: 0 } }, sun: { plight: { burn: .5 } }, sulfur: CHOKES, spore: CHOKES, poison: CHOKES }
/** Plays in which a place that is lit sends up a column of light. */
const COLUMNS = new Set(['lamps', 'order', 'light', 'dials', 'trace'])

export class Wonders implements Extra {
  private readonly works: WonderWorks | null; private readonly props!: Props; private readonly bands!: Bands; private readonly road!: Road; private readonly charms!: Charms; private readonly signs!: WonderSigns
  private focused: { spot: number; act: number } | null = null; private aurora = 0; private aimed = 0; private away = 0; private hatched = -1; private pet = false
  constructor(private readonly w: World) {
    const works = this.works = w.engine.wonder; if (!works) return
    this.props = new Props(w, works); this.bands = new Bands(w.stage.scene, w.light); this.road = new Road(w, works, this.props, this.bands); this.charms = new Charms(w, works, this.props, this.road); this.signs = new WonderSigns(w, works, this.props.sites); this.pet = works.def.id === 'phoenix-egg' && works.solved
  }
  soon(wave: number) {
    if (!this.works || wave > 0) return []; const { crowd, roster } = this.w, { id } = this.works.def, near = [ROOT, SLAB, STRAW, FROG, COCONUT, POST, LEAF], big = [...id === 'moon-dial' ? [MOON] : [], .../dragon|guardians/.test(id) ? [roster.troop('dragon')] : []]
    return [...this.props.soon(), () => crowd.warm([...near, ARMS.meteor, ARMS.plank, ARMS.boulder, ARMS.stone], 1), ...big.flatMap(model => [() => crowd.warm([model], 1), () => crowd.warm([model], 0)])]
  }
  redress() { if (!this.works) return; this.road.clear(); this.charms.clear() }
  dispose() { if (!this.works) return; this.signs.dispose(); this.bands.dispose() }
  guise(en: Enemy, f: Foe): Guise | null {
    if (!this.works) return null; if (this.charms.hides(en.id)) return HIDDEN; const moon = en.markT > 0 && (this.charms.moonlit > this.w.now || this.works.def.play.kind === 'light') ? MOONLIT : null; if (en.def.flying) return moon; const deep = this.road.wades(f.x, f.z, f.tall); if (deep < .02) return this.lies(f) ?? moon
    if (this.w.often(1.6)) this.w.fx.marks.keep(this.w.now, .9, RIPPLE, f.x, f.z, 1, [.7, .86, .9], .8, { y: .09 }); return { y: -deep + sin(this.w.now * 2.6 + en.id) * .05, roll: sin(this.w.now * 3.1 + en.id * 2) * .07 }
  }

  /** Fire and fumes get at whoever stands in them; only the cold lets frost grow on him. */
  private lies(f: Foe): Guise | null { const what = this.road.lying(f.x, f.z); if (!what || what === 'cold') return null; f.hexed = max(f.hexed, this.w.now + .5); return SUFFERS[what] ?? null }

  // ---- what happens ---------------------------------------------------------------------------------------------------
  readonly on: Handlers = { wonder: ev => { if (this.works) this.event(ev) } }
  readonly also: Handlers = { kill: ev => { if (this.works) this.road.kill(ev) } }
  private event(ev: Wonder) {
    const { w, road, charms, props } = this, { fx } = w, works = this.works!, tone = ink(hue(works.def)).p, at = 'spot' in ev ? props.sites[ev.spot] : undefined
    switch (ev.on) {
      case 'work': if (at) { fx.ring(at.spot.x, at.spot.z, .4, at.spot.r + .4, CREAM, .4, .8); fx.skirt(at.spot.x, at.spot.z, at.spot.r * .8, 5) } break
      case 'act': if (at) this.act(at, tone, ev.act); break
      case 'wrong': if (at) { const { x, z, r } = at.spot; at.since = 0; fx.ring(x, z, r + 1.2, .3, ALARM, .5, 1); fx.spray(SMOKE, x, 1, z, 0x4a4048, 8, 1.4, { size: .3, end: .9, life: 1, power: .6 }); fx.after(.1, () => fx.ring(x, z, r + 1.2, .3, ALARM, .5, .7)) } break
      case 'solved': this.solved(tone); break
      case 'ready': if (at) { const { x, z, r } = at.spot; fx.ring(x, z, .3, r + .7, tone, .6, .9); fx.rise(x, z, r * .7, tone, 14); fx.star(x, at.top + .4, z, .7, CREAM, .4) } break
      case 'note': if (at) this.note(at, tone); break
      case 'news': break
      case 'fall': if (at) at.stands = false; road.fall(ev); break
      case 'land': road.land(ev); break
      case 'gate': road.gate(ev); break
      case 'open': road.opened(ev); break
      case 'sweep': road.sweep(ev); break
      case 'crash': road.crash(ev); break
      case 'daze': charms.daze(ev); break
      case 'bolt': charms.bolt(ev); break
      case 'drop': charms.drop(ev); break
      case 'gust': { charms.gust(ev); const near = props.sites.find(s => hypot(s.spot.x - ev.x, s.spot.z - ev.z) < .5); if (near) near.since = 0; break }
      case 'gold': charms.gold(ev); break
      case 'lives': charms.lives(ev); break
      case 'ally': charms.ally(ev); break
      case 'bless': charms.bless(ev); break
      case 'back': charms.back(ev); break
      case 'lure': charms.lure(ev); break
      case 'bare': charms.bare(ev); break
    }
  }
  /** Something has been done at a place. */
  private act(at: Site, tone: Paint, id: string) {
    const { w, charms, road } = this, { fx } = w, works = this.works!, { x, z, r } = at.spot; at.since = 0; at.aim = null; fx.ring(x, z, .5, r + 1.1, tone, .5, 1); fx.glow(x, 1.1, z, 1.3, tone, .3, .8); fx.rise(x, z, r * .7, tone, 8)
    if (works.def.id === 'echo-horn') for (let k = 0; k < 3; k++) { road.wide(x, z, 11, tone, 1.1, .95 - k * .2, k * .17); fx.after(k * .17, () => fx.shell(x, 1.2, z, 3.4, tone, .5, .8, 'wave', .3)) }
    // The bird that has hatched leaves its circles and burns the road; the bird of the south comes from far away.
    if (works.def.id === 'phoenix-egg' && works.solved) { const f = works.floods.at(-1), p = f?.pts[f.pts.length >> 1] ?? at.spot.stand; this.away = 1.9; charms.pass('phoenix', x, z, p.x, p.z, { long: 1.9, at: .2 }) }
    if (works.def.id === 'four-guardians' && at.spot.mark === 'south') { const p = at.spot.stand; charms.pass('phoenix', x, z, p.x, p.z, { size: 1.8, at: .3, long: 2.6, low: 3.6 }) }
    if (works.def.play.kind === 'tune') this.sing(at); for (const d of at.spot.acts.find(a => a.id === id)?.deeds ?? []) if (d.do === 'sabotage') charms.sabotage(x, z); else if (d.do === 'rain' && d.what === 'crow') charms.flock(at, d.n * d.every)
  }
  private sing(at: Site) { const tone = at.props[0]?.tone ?? hue(this.works!.def); at.since = 0; this.charms.ringing(at.spot.x, at.spot.z, tone, 3, at.spot.r + 2.2); this.w.fx.flash(at.spot.x, 1.2, at.spot.z, 5, tone, .3, .7) }
  private solved(tone: Paint) {
    const { w, props } = this, { fx } = w, works = this.works!; props.sites.forEach(({ spot: s }, k) => { if (!s.gone) fx.after(k * .08, () => { fx.ring(s.x, s.z, .4, s.r + 1.6, tone, .8, 1); fx.coil(s.x, s.z, s.r * .8, 3.2, tone, CREAM, .9, 1.8, .16); fx.rise(s.x, s.z, s.r, tone, 18, 0, 1.4) }) })
    if (works.def.play.kind !== 'feed') return
    // What has been fed long enough breaks out of its shell.
    const { x, z } = works.spots[0]; fx.pillar(x, z, 1.4, 9, 0xff9a48, 1.4, .5); fx.blast(x, .8, z, 2.2, { big: true, scar: false }); fx.feathers(x, 2, z, 0xf0a048, 18, 4); w.shake(.3); if (works.def.id === 'phoenix-egg') { this.pet = true; this.hatched = w.now }
  }
  private note(at: Site, tone: Paint) {
    const { w } = this, { fx } = w, works = this.works!, { x, z, r } = at.spot
    switch (works.def.play.kind) {
      case 'tune': this.sing(at); break
      case 'trace': for (let k = 0; k < 5; k++) { const from = works.spots[works.step > 0 ? max(0, at.spot.i - 1) : at.spot.i], side = some(1.4), h = 1 + random(); fx.streak(0xf0e2a0, .1, 1.1, (u, o) => { const e = ease(u); o.x = mix(from.x, x, e) + sin(u * 9 + k) * .5; o.z = mix(from.z, z, e) + cos(u * 8 + k) * .5; o.y = h + sin(u * PI) * (1.4 + side * .4) }, { kind: LIGHTLINE, tail: .24, late: k * .07 }) } fx.after(1, () => fx.rise(x, z, r, 0xf0e2a0, 16)); break
      case 'pressure': at.since = 0; this.road.land({ t: 'wonder', on: 'land', what: 'steam', x, z, r: r + .4, heading: 0 }); break
      case 'channel': at.since = 0; fx.blast(x, 1, z, 2, { tone: 0xb04a34 }); w.shake(.24); break
      default: fx.ring(x, z, .3, r + .8, tone, .5, .7)
    }
  }

  // ---- what the player points at --------------------------------------------------------------------------------------
  /** The place whose sign, or whose ground, is under the pointer. */
  wonderAt(ground: { x: number; z: number }, x: number, y: number, touch: number, first: boolean): number {
    if (!this.works) return -1; const hit = this.signs.hit(x, y, (first ? 23 : 30) * touch); if (hit >= 0 || first) return hit
    return this.props.sites.findIndex(({ spot }) => !spot.gone && hypot(spot.x - ground.x, spot.z - ground.z) < spot.r * 1.05)
  }
  /** Tells what is chosen, for whoever has no page. */
  focus(spot: number, act = -1) { this.focused = spot >= 0 ? { spot, act } : null }
  private chosen(): { spot: number; act: number } | null {
    if (this.focused) return this.focused; const picked = this.w.chosen.wonder; return picked ? { spot: picked.spot, act: picked.act ?? -1 } : null
  }
  /** Shows how far an act would reach: a stretch of road, or a circle where it has one. */
  private reach(spot: Spot, act: number) {
    const works = this.works!, { bands, w } = this, { play } = works.def, tone = ink(hue(works.def)), a = (.78 + .14 * sin(w.now * 4)) * this.aimed, offers = works.offers(spot).map(i => spot.acts[i]), all = act >= 0 ? [spot.acts[act]] : offers, one = all.find((x): x is ActDef => !!x?.span) ?? all.find(x => !!x), at = works.place(spot)
    const span: readonly [number, number] | null = play.kind === 'wind' ? [WINDS[works.step] - 4.5, WINDS[works.step] + 4.5] : play.kind === 'beam' ? [BEAMS[works.step] - 1.4, BEAMS[works.step] + 1.4] : one?.span ?? null, deeds: readonly Deed[] = one?.deeds ?? []
    // Where something comes down the circles say it all.
    if (span && !deeds.some(d => d.do === 'fall')) { const pts = works.stretch(at, span[0], span[1]), flow = span[1] - span[0] < 6 ? 0 : span[1] <= 2 ? -1 : span[0] >= -2 ? 1 : 0; bands.strip(REACH, pts, 1.75, tone.l, a, { share: flow, over: .5, y: .09 }) }
    for (const d of deeds) {
      if (d.do === 'fall') for (const off of d.at) { const [p] = works.stretch(at, off, off); if (p) bands.disc(CIRCLE, p.x, p.z, d.r, tone.l, a, { y: .095 }) }
      if ((d.do === 'daze' || d.do === 'mark') && d.r && d.r < 30) bands.disc(CIRCLE, at.x, at.z, d.r, tone.l, a * .8, { y: .09 })
      if (d.do === 'gust') bands.disc(CIRCLE, spot.x, spot.z, d.r, tone.l, a * .7, { y: .09 }); if (d.do === 'bolt' && d.r && d.r < 30 && !span) bands.disc(CIRCLE, at.x, at.z, d.r, tone.l, a * .7, { y: .09 })
    }
    if (play.kind === 'light') bands.disc(CIRCLE, spot.x, spot.z, 5.5, tone.l, a, { y: .09 })
    // What reaches the whole map has no edge to paint: whoever it would catch stands in a ring, and so does every tower it helps.
    const wide = deeds.find(d => d.do === 'sweep' ? !!d.all : d.do === 'bare' || (d.do === 'daze' || d.do === 'mark' || d.do === 'rain' || d.do === 'bolt') && (!d.r || d.r >= 30)), { marks } = w.fx
    if (wide) {
      const flyers = wide.do === 'rain' || wide.do === 'mark' || wide.do === 'bare' || 'air' in wide && !!wide.air; let caught = [...w.foes.all.values()].filter(f => !f.e.dead && f.seen && (flyers || !f.e.def.flying))
      if (wide.do === 'bolt') caught = caught.sort((p, q) => Number(!!p.e.def.boss) - Number(!!q.e.def.boss) || q.e.hp - p.e.hp).slice(0, wide.n)
      for (const f of caught) marks.put(RING, f.x, f.z, max(.5, f.wide * 1.25), tone.l, a, { own: 6, own2: .25, y: .09 })
    }
    if (deeds.some(d => d.do === 'bless')) for (const s of w.towers.all.values()) if (w.near(s.x, 1, s.z, 1.5)) marks.put(RING, s.x, s.z, 1.5, tone.l, a * .8, { own: 8, own2: .2, y: .09 })
  }

  // ---- every picture --------------------------------------------------------------------------------------------------
  frame() {
    const { works, w } = this; if (!works) return; const { props, bands, road, charms, signs } = this, plain = w.fx.domes.plain, picked = plain ? null : this.chosen()
    this.away = max(0, this.away - w.dt); props.begin(); bands.begin(); road.frame(); charms.frame(); props.frame(); if (!plain) props.sites.forEach((s, k) => this.around(s, k, picked?.spot === k)); this.lights()
    const site = picked ? props.sites[picked.spot] : undefined; this.aimed = toward(this.aimed, site ? 1 : 0, w.dt * 9 + Number(w.dt === 0)); if (site && !site.spot.gone) { if (!this.focused) w.eye.place = { x: site.spot.x, z: site.spot.z }; this.reach(site.spot, picked!.act) }
    bands.end(); signs.frame(picked?.spot ?? -1)
  }
  /** The ring of a place on the ground: faint while it rests, beating when it wants something. */
  private around(site: Site, k: number, chosen: boolean) {
    const { w, signs } = this, { fx, now } = w, { spot: s } = site, works = this.works!, state = signs.state(k); if (s.gone || works.spent(s)) return
    const alarm = state === 'alarm', beat = .55 + .35 * sin(now * 8), a = chosen ? .95 : alarm || state === 'ripe' ? beat : state === 'dark' || state === 'rest' ? .2 : .42, c = ink(alarm ? ALARM : hue(works.def)).l; fx.marks.put(RING, s.x, s.z, s.r + .16, c, a, { y: .062, ...state === 'rest' && { own: 14, own2: .15 } }); if (chosen) fx.marks.put(RING, s.x, s.z, s.r + .34 + .05 * sin(now * 5), ink(CREAM).l, .5, { y: .064, own: 10, own2: .5 })
    if (alarm && w.often(3)) this.mote(SPARK, s.x + some(s.r), .2, s.z + some(s.r), some(.4), 1.6, some(.4), .6, .06, .02, 1, .3, ALARM, 1.6)
  }
  private mote(shape: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, from: number, to: number, gravity: number, drag: number, tone: Paint, power: number) { this.w.fx.motes.add(shape, x, y, z, vx, vy, vz, life, from, to, gravity, drag, ink(tone).p, power) }
  /** Columns, pools and beams that belong to the play of a wonder and stay as long as it says. */
  private lights() {
    const { w, props, bands } = this, { fx, now } = w, { domes, marks, strands } = fx, works = this.works!, { kind } = works.def.play, tone = hue(works.def), c = ink(tone).l
    if (COLUMNS.has(kind)) for (const { spot: s, lit } of props.sites) {
      if (lit < .02 || kind === 'order' && works.solved) continue; const strong = kind === 'trace' ? .8 : 1, flick = .9 + .1 * sin(now * 3 + s.i); domes.tube(PILLAR, s.x, 0, s.z, .5 * strong, 8, c, .2 * lit * flick * strong); domes.tube(PILLAR, s.x, 0, s.z, .24 * strong, 8.6, ink(CREAM).l, .12 * lit * flick)
      if (kind === 'trace') { marks.put(POOL, s.x, s.z, s.r + 1, c, .7 * lit); if (w.often(26 * lit)) { const a = random() * TAU, d = random() * (s.r + .6), h = .3 + random() * 1.8; this.mote(EMBER, s.x + cos(a) * d, h, s.z + sin(a) * d, some(.8), .3 + random() * .4, some(.8), 1.3 + random(), .085, .05, -.02, .5, 0xf0e2a0, 1.6) } }
      if (kind === 'light') { const left = clamp(s.t / 22); bands.disc(SPOT, s.x, s.z, 5.5, c, lit, { share: left, y: .058 }); marks.put(POOL, s.x, s.z, 5.4, c, .4 * lit); if (w.often(7 * lit)) { const a = random() * TAU, d = random() * 5; this.mote(EMBER, s.x + cos(a) * d, .1, s.z + sin(a) * d, 0, .5, 0, 1.6, .06, .02, -.05, .4, tone, 1.3) } }
    }
    if (kind === 'tide') for (const { spot: s } of props.sites) this.tide(s)
    if (kind === 'lamps' && props.sites.length > 1) this.curtains()
    if (kind === 'beam') this.ray(props.sites[0])
    if (this.pet) this.circling()
    // A riddle is played over and over until it is solved: the way there shows how far one has come.
    if (kind === 'order' && !works.solved && works.step > 0) { const known = props.sites.filter(s => s.spot.lit).slice(0, 6); for (let i = 1; i < known.length; i++) { const a = known[i - 1].spot, b = known[i].spot; strands.span(a.x, 1.5, a.z, b.x, 1.5, b.z, .12, c, .5 + .2 * sin(now * 5 + i), ARCANE, -.6, .3 + i * .1) } }
    if (kind === 'swell') { const s = works.spots[0], g = s.gauge; if (g > .55 && w.often((g - .5) * 40)) this.mote(DUST, s.x + some(1.6), .5, s.z + some(1.6), some(.6), 1.2, some(.6), 1, .16, .6, .4, .6, 0xe4f2f6, .6) }
  }
  /** Water that stands higher and higher around the stone until it draws back. */
  private tide(s: Spot) {
    const { w } = this, { fx, now } = w, g = s.gauge; if (g < .02) return; const y = .05 + .5 * g, r = s.r * (1.25 + .5 * g), c = [.16, .4, .5] as const, a = min(1, g * 2.6)
    for (let k = 0; k < 4; k++) { const u = 1 - k * .2, h = y * (1 - u * u * .92) + .05; fx.marks.put(RIPPLE, s.x, s.z, r * u, [.75, .9, .95], .7 * a, { share: (now * .5 + k * .25) % 1, y: h + .01 }) } fx.domes.ball(GLOBE, s.x, 0, s.z, r, c, .5 * a, { high: y * 1.1, own: s.i }); fx.marks.put(POOL, s.x, s.z, r * 1.25, [.3, .6, .7], .45 * a)
    if (w.often(12 * g)) { const b = random() * TAU; this.mote(DUST, s.x + cos(b) * r, .12, s.z + sin(b) * r, cos(b) * .5, .4, sin(b) * .5, .9, .1, .34, .2, .8, 0xeef8fa, .6) }
  }
  /** Northern lights between the lamps, as long as their blessing holds. */
  private curtains() {
    const { w, props } = this, { fx, now, dt } = w, works = this.works!, on = works.clock > 0; this.aurora += ((on ? 1 : 0) - this.aurora) * min(1, dt * 2.5); if (this.aurora < .02) return
    const a = this.aurora * (on ? min(1, works.clock / 3) : 1), { sites } = props, n = sites.length; for (let i = 0; i < (n > 2 ? n : 1); i++) {
      const p = sites[i].spot, q = sites[(i + 1) % n].spot, steps = 9, dx = q.x - p.x, dz = q.z - p.z, l = hypot(dx, dz) || 1
      // Each of them hangs from both pillars towards the middle, so that it is thin at its ends. Under a clear sky it is light, on snow it has to be a veil.
      for (let k = 0; k < 4; k++) {
        const layer = k >> 1, sheet = new Float32Array(steps * 6), own = .2 + layer * .4 + i * .13
        for (let m = 0; m < steps; m++) { const e = m / (steps - 1) / 2, u = k % 2 ? 1 - e : e, sway = (sin(u * 7 + now * .9 + i * 2 + layer * 1.7) * .8 + sin(u * 13 - now * .6) * .3) * sin(u * PI), x = p.x + dx * u - dz / l * sway, z = p.z + dz * u + dx / l * sway, low = 1.4 + .4 * sin(u * 9 + now * 1.1 + layer), high = low + 4 + sin(u * 11 - now * .8 + layer * 2) * 1.1; sheet.set([x, low, z, x - dz / l * .5, high, z + dx / l * .5], m * 6) }
        fx.strands.sweep(sheet, steps, layer ? ink(0x5a4a9c).l : ink(0x1c7a7c).l, 1.3 * a, SMOKY, own); fx.strands.sweep(sheet, steps, layer ? ink(0xa894d8).l : ink(0x7cc0b4).l, .8 * a, WINDY, own)
      }
    }
    if (w.often(6 * a)) { const s = sites[Math.floor(random() * n)].spot; this.mote(STAR, s.x + some(3), 2 + random() * 2.5, s.z + some(3), 0, .1, 0, .7, .2, .03, 0, .4, 0xd4ece8, 1.2) }
  }
  /** The ray that a prism throws on the road, to where it has been turned. */
  private ray(site: Site | undefined) {
    if (!site) return; const { w, props, bands } = this, { fx, now } = w, works = this.works!, s = site.spot, p = props.spot(site, 'prism'), to = works.place(s, BEAMS[works.step] ?? 0), c = ink(hue(works.def)).l, y = (p?.y ?? 0) + 1.5 * (p?.size ?? 1), pts: readonly Step[] = works.stretch(to, -.7, .7)
    fx.strands.span(s.x, y, s.z, to.x, .12, to.z, .62, c, .62 + .06 * sin(now * 9), BEAM, 0, .3); fx.strands.span(s.x, y, s.z, to.x, .12, to.z, 1.5, c, .2, LIGHTLINE, 0, .5); if (p) fx.strands.span(s.x - 2.4, y + 7, s.z - 3, s.x, y, s.z, .9, ink(CREAM).l, .28, BEAM, 0, .6)
    if (pts.length) bands.disc(SPOT, to.x, to.z, 1.5, c, .95, { share: 1, y: .07 }); fx.marks.put(POOL, to.x, to.z, 2.6, c, 1); if (w.often(16)) this.mote(SPARK, to.x + some(1), .1, to.z + some(1), some(.5), 1.6, some(.5), .7, .06, .016, 1, .4, hue(works.def), 1.7); if (w.often(4)) this.mote(WISP, to.x + some(.8), .3, to.z + some(.8), 0, .8, 0, .8, .2, .05, 0, .4, hue(works.def), 1)
  }
  /** The young bird stays with whoever has hatched it and draws its circles over the nest. */
  private circling() {
    if (this.away > 0) return; const { w, charms } = this, works = this.works!, { now } = w, s = works.spots[0], came = this.hatched < 0 ? 1 : ease(min(1, (now - this.hatched) / 1.4)), a = now * .9, r = 2.7 * came, y = 1 + 3.7 * came + .3 * sin(now * 1.7); charms.phoenix({ x: s.x + cos(a) * r, y, z: s.z + sin(a) * r }, turn(a + PI / 2, .08 + .1 * sin(now * 1.7)), 1.35 * (.25 + .75 * came), now * 6); w.fx.marks.shade(s.x + cos(a) * r, s.z + sin(a) * r, .9, .24);
  }
}
