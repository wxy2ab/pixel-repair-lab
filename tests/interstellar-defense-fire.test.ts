// What the fighting looks like, without a screen: every weapon, skill, building and tactic has a look of its own, light never lies over
// the fight, nothing stays behind when it is over, and a battle that is looked at runs exactly like one that is not.
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Scene } from '@babylonjs/core/scene'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ARMS, HEIGHT, MASS, RACES, raceById, RADIUS, UNITS, unitIndex } from '../src/web/minigames/interstellar-defense/content'
import * as events from '../src/web/minigames/interstellar-defense/crowd'
import { Battle } from '../src/web/minigames/interstellar-defense/engine'
import { Arms } from '../src/web/minigames/interstellar-defense/scene/arms'
import { Bodies } from '../src/web/minigames/interstellar-defense/scene/bodies'
import type { Layer } from '../src/web/minigames/interstellar-defense/scene/layer'
import { Light } from '../src/web/minigames/interstellar-defense/scene/shade'
import { Cover, FIRE, GLOW, HIDES, PACE, RIPPLE, Sparks, STAR, type Rgb } from '../src/web/minigames/interstellar-defense/scene/sparks'
import { raceOf, STUFF, styleOf } from '../src/web/minigames/interstellar-defense/scene/stuff'
import { DRAG, ROPE, Traces } from '../src/web/minigames/interstellar-defense/scene/traces'
import { ARC, BEAM, BREATH } from '../src/web/minigames/interstellar-defense/shots'
import type { RaceId } from '../src/web/minigames/interstellar-defense/types'

const { BLAST, EVENT_FIELDS, EVENTS, HIT, LIVING, MUZZLE, SWUNG } = events, inside = (o: unknown) => o as Record<string, any>
const FOE: Record<RaceId, RaceId> = { human: 'swarm', swarm: 'human', meteor: 'radiant', radiant: 'dark', dark: 'meteor' }, SOMEBODY: Record<RaceId, readonly string[]> = { human: ['trooper', 'aegis', 'hammer', 'swift'], swarm: ['stinger', 'shellback', 'mantis', 'wasp'], meteor: ['slinger', 'slab', 'splitter', 'comet'], radiant: ['archer', 'mirror', 'dancer', 'seraph'], dark: ['nailer', 'magnet', 'saw', 'dart'] }
/** The middle of the widest open ground. */
const X = 98, Y = 66
/** What the rules tell the picture. */
const TOLD = ['HIT', 'BLAST', 'THUD', 'SLAM', 'LAUNCHED', 'DEATH', 'MUZZLE', 'HALO_BREAK', 'PULSE', 'QUAKE', 'LEAPT', 'RUSHED', 'GRABBED', 'HURLED', 'DEFLECTED', 'WAVE', 'HOOKED', 'VORTEX', 'RICOCHET', 'SWUNG', 'DOME_HIT', 'DOME_BREAK', 'OVER_BRINK', 'GUARD_BREAK', 'HEAL', 'CRASH', 'SPAWNED', 'FIZZLE', 'REBOUND', 'DIVED', 'SURFACED', 'MENDED', 'REVIVED', 'SPLIT', 'HACKED', 'CLOAKED', 'REVEALED', 'STASIS', 'PILLAR', 'WITHERED', 'PRICKED', 'SET_UP'] as const
const nameOf = new Map<number, string>([...TOLD.map(name => [events[name], name] as const), [BEAM, 'BEAM'], [ARC, 'ARC'], [BREATH, 'BREATH']])

interface Drawn { what: string; x: number; y: number; at: number; r: number; seconds: number }
/** A battle and its fire, seen by an eye that has no screen. */
class Range {
  readonly engine = new NullEngine({ renderWidth: 1440, renderHeight: 900, textureSize: 64, deterministicLockstep: false, lockstepMaxSteps: 4 }); readonly scene = new Scene(this.engine); readonly camera = new FreeCamera('eye', Vector3.Zero(), this.scene)
  readonly battle: Battle; readonly light: Light; readonly sparks: Sparks; readonly traces: Traces; readonly bodies: Bodies; readonly arms: Arms
  now = 0; jolts = 0; specks = 0; readonly drawn: Drawn[] = []; readonly shown = new Set<string>(); readonly silent = new Set<string>()
  constructor(readonly race: RaceId, readonly foe: RaceId = FOE[race], quality: 0 | 1 | 2 | 3 = 2, calm = false, map = 'causeway') {
    const battle = this.battle = new Battle({ map, layout: 1, calm: true, sides: [{ race, core: 6, gold: 0, eco: 1 }, { race: foe, core: 6, gold: 0, eco: 1 }] } as ConstructorParameters<typeof Battle>[0], 7), { crowd } = battle, light = this.light = new Light(quality)
    battle.drawing = true; for (const own of battle.sides) { own.volleyAt = Infinity; own.mods.shield = 0 }
    this.camera.fov = .62; const sparks = this.sparks = new Sparks(this.scene, light), traces = this.traces = new Traces(this.scene, light), bodies = this.bodies = new Bodies(this.scene, light); sparks.rich = [.45, .7, 1, 1.25][quality]
    this.look(X, Y, 44, .9)
    const tones: Rgb[] = [[.42, 1.02, 1.5], [1.5, .66, .24], [1.2, 1.1, .8]]
    this.arms = new Arms(battle, {
      light, sparks, traces, bodies, works: { kick() {}, kickPlace() {}, barrel: () => false, ailing: () => [] } as never, solids: { put() {} } as never,
      troops: { muzzle: (i: number, _: number, out: number[]) => { const a = crowd.face[i], r = RADIUS[crowd.type[i]]; out[0] = crowd.x[i] + Math.cos(a) * r; out[1] = crowd.z[i] + HEIGHT[crowd.type[i]] * .6; out[2] = crowd.y[i] + Math.sin(a) * r; return true } } as never,
      scar: () => {}, jolt: force => { this.jolts += force }, near: () => .6, linger: () => {},
    }, tones); this.arms.calm = calm; battle.fx.length = 0
    // Whatever is drawn is written down, with the place where it can be seen.
    const note = (what: string, x: number, y: number, r = 0, seconds = 0) => { this.drawn.push({ what, x, y, at: battle.time, r, seconds }) }, wrap = (o: object, name: string, tell: (...rest: any[]) => void) => { const own = inside(o)[name].bind(o); inside(o)[name] = (...rest: any[]) => { tell(...rest); return own(...rest) } }
    wrap(traces, 'mark', (kind, x, z, r, _, seconds) => note('mark ' + kind, x, z, r, seconds)); wrap(traces, 'ring', (kind, x, z, r) => note('ring ' + kind, x, z, r)); wrap(traces, 'beam', (kind, _x, _y, _z, x, _up, z) => note('beam ' + kind, x, z)); wrap(traces, 'slash', (x, _, z, _h, _r, _a, _c, _s, _t, _hand, _p, edge) => note('slash ' + (edge ?? 0), x, z))
    wrap(traces.bolts, 'push', (x, _, z, _l, _wx, _wu, _wz, _w, _r, _g, _b, streak) => note('bolt ' + streak, x, z)); wrap(bodies, 'put', (body, x, _, z) => note('body ' + body, x, z)); wrap(sparks, 'add', (shape, x, _, z) => { this.specks++; note('speck ' + shape, x, z) })
    // Every kind of event has to show, somewhere, some time.
    wrap(this.arms, 'event', () => {}); const event = inside(this.arms).event; inside(this.arms).event = (kind: number, ...rest: any[]) => { const before = this.drawn.length; event(kind, ...rest); (this.drawn.length > before ? this.shown : this.silent).add(nameOf.get(kind) ?? String(kind)) }
  }
  /** From here on seen from `span` metres of width above a spot, `pitch` telling how steeply. */
  look(x: number, y: number, span: number, pitch: number) { const d = span / 2 / Math.tan(this.camera.fov / 2); this.light.eye.set(x, Math.sin(pitch) * d + 1, y - Math.cos(pitch) * d); this.camera.position.copyFrom(this.light.eye); this.aim = [x, 1, y] }
  aim: [number, number, number] = [X, 1, Y]
  put(side: 0 | 1, unit: string, dx: number, dy: number, rank = 0) { const { crowd } = this.battle, i = crowd.spawn(unit, side, X + dx, Y + dy, 0, -1, 0, 0, rank); crowd.cool[i] = crowd.cool2[i] = .3; crowd.face[i] = crowd.heading[i] = side ? Math.PI : 0; crowd.readyAt[i] = 1e9; return i }
  /** They hold out for as long as it takes. */
  target(unit: string, dx: number, dy: number) { const i = this.put(1, unit, dx, dy), { crowd } = this.battle; crowd.max[i] = crowd.hp[i] = 1e6; return i }
  frame(dt: number, share = 1) {
    const { light, sparks, traces, bodies, arms } = this; this.now += dt; light.tick(this.now); sparks.now = traces.now = this.now
    traces.begin(); bodies.begin(); arms.frame(dt, share); arms.ail(dt); bodies.end(); traces.end(); sparks.flush()
  }
  step(frames = 1) { this.battle.step(); this.arms.stepped(); for (let k = 1; k <= frames; k++) this.frame(1 / 30 / frames, k / frames) }
  run(seconds: number, each?: () => void) { for (let k = 0; k < seconds * 30; k++) { each?.(); this.step() } }
  get layers(): Layer[] { const { traces, sparks } = this; return [sparks.body, sparks.shine, ...Object.values(inside(traces)).filter(o => inside(o)?.mesh && inside(o)?.data)] as Layer[] }
  /** Numbers that are none would make a whole layer vanish. */
  sound() { for (const { data, mesh } of this.layers) for (let k = 0; k < data.length; k++) if (!Number.isFinite(data[k])) assert.fail(`${mesh.name}: number ${k % 16} of ${Math.floor(k / 16)} is ${data[k]}`) }
  close() { this.arms.stepped(); this.sparks.dispose(); this.traces.dispose(); this.scene.dispose(); this.engine.dispose() }
  /** The share of the picture in which light dazzles: every bright speck and every beam, painted on a coarse canvas. */
  dazzle(width = 96, height = 60) {
    const { light: { eye }, sparks, traces, now, aim } = this, canvas = new Uint8Array(width * height), f = 1 / Math.tan(this.camera.fov / 2), way = [aim[0] - eye.x, aim[1] - eye.y, aim[2] - eye.z], l = Math.hypot(...way), [ax, ay, az] = way.map(v => v / l), side = Math.hypot(ax, az), [rx, rz] = [az / side, -ax / side], [ux, uy, uz] = [-ay * rz * -1 * 0 - ay * ax / side, side, -ay * az / side]
    const spot = (x: number, y: number, z: number, r: number) => {
      const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, far = dx * ax + dy * ay + dz * az; if (far < .3) return
      const u = (dx * rx + dz * rz) / far * f * height / width * .5 + .5, v = (dx * ux + dy * uy + dz * uz) / far * f * .5 + .5, R = r / far * f * .5 * height, cx = u * width, cy = v * height
      for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(height - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(width - 1, cx + R); i++) if ((i + .5 - cx) ** 2 + (j + .5 - cy) ** 2 < R * R) canvas[j * width + i] = 1
    }
    for (const { data, count } of [sparks.body, sparks.shine]) for (let q = 0; q < count * 16; q += 16) {
      const shape = data[q + 14], t = now - data[q + 3], life = data[q + 7]; if (t < 0 || t >= life || ![GLOW, FIRE, STAR, RIPPLE].includes(shape)) continue
      const k = t / life, drag = data[q + 11], reach = shape === RIPPLE ? 0 : drag > .01 ? (1 - Math.exp(-drag * t)) / drag : t, x = data[q] + data[q + 4] * reach, y = data[q + 1] + data[q + 5] * reach - data[q + 10] * t * t * .5, z = data[q + 2] + data[q + 6] * reach
      const far = Math.hypot(x - eye.x, y - eye.y, z - eye.z), size = Math.min(data[q + 8] + (data[q + 9] - data[q + 8]) * k, far * .18); if (far - size * .7 > 1.5) spot(x, y, z, size * HIDES[shape] * (1 - k * .5))
    }
    const { data, count } = traces.beams
    for (let q = 0; q < count * 16; q += 16) {
      const t = now - data[q + 3], kind = data[q + 12]; if (t < 0 || t >= data[q + 7] || kind === ROPE || kind === DRAG) continue
      const long = Math.hypot(data[q + 4] - data[q], data[q + 5] - data[q + 1], data[q + 6] - data[q + 2]), n = Math.min(80, Math.ceil(long / Math.max(.15, data[q + 11] * .5)))
      for (let k = 0; k <= n; k++) { const x = data[q] + (data[q + 4] - data[q]) * k / n, y = data[q + 1] + (data[q + 5] - data[q + 1]) * k / n, z = data[q + 2] + (data[q + 6] - data[q + 2]) * k / n; if (Math.hypot(x - eye.x, y - eye.y, z - eye.z) > 9) spot(x, y, z, data[q + 11] * .3) }
    }
    return canvas.reduce((sum, v) => sum + v, 0) / canvas.length
  }
  /** Two armies of every kind of unit, face to face. */
  army(heads = 215) {
    const { battle, race, foe } = this
    for (const side of [0, 1] as const) {
      const all = UNITS.filter(u => u.race === (side ? foe : race) && !u.minor); let n = 0
      for (let k = 0; n < heads; k++) { const u = all[k % all.length], many = u.giant ? 1 : MASS[unitIndex.get(u.id)!] > 5 ? 2 : 6; for (let j = 0; j < many && n < heads; j++, n++) { const i = this.put(side, u.id, (side ? 1 : -1) * (5 + Math.floor(n / 24) * 1.9 + j % 2 * .5), (n % 24 - 11.5) * 1.6, k % 4); battle.crowd.readyAt[i] = battle.time + 1 + n % 7 } }
      raceById.get(side ? foe : race)!.builds.filter(b => b.gun).forEach((def, k) => { battle.place(side, def, X + (side ? 1 : -1) * (30 + k % 2 * 6), Y + k * 8 - 16, 3) })
    }
  }
  /** Everything the rules know about the state of the battle, in one number. */
  static print({ crowd, sides, structs, time }: Battle) {
    let h = 2166136261; const add = (v: number) => { h = Math.imul(h ^ Math.round(v * 1024), 16777619) }
    for (let i = 0; i < crowd.top; i++) { add(crowd.alive[i]); add(crowd.x[i]); add(crowd.y[i]); add(crowd.hp[i]) }
    for (const s of structs) { add(s.id); add(s.hp) } for (const own of sides) { add(own.gold); add(own.count) } add(time); return h
  }
}
const near = (list: readonly Drawn[], x: number, y: number, r: number) => list.filter(o => Math.hypot(o.x - x, o.y - y) < r)

test('every weapon of every people has colours that can be told, muted ones, and none of them pink', () => {
  // The green of the Swarm is loud because the player wants it to be; pink and magenta are nobody's.
  const hueOf = ([r, g, b]: Rgb) => { const m = Math.max(r, g, b), d = m - Math.min(r, g, b); return { hue: d ? (m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, full: m ? d / m : 0 } }, pink = (c: Rgb) => { const { hue, full } = hueOf(c); return full > .5 && hue > 285 && hue < 352 }
  for (let arm = 0; arm < ARMS.length; arm++) {
    const style = styleOf(arm); assert.ok(style, `weapon ${arm} has no look`)
    for (const [key, value] of Object.entries(style)) if (typeof value === 'number') assert.ok(Number.isFinite(value), `${key} of weapon ${arm}`)
    assert.ok(style.hue.every(v => v >= 0 && v <= 2.4), `weapon ${arm} shines too much`); assert.ok(!pink(style.hue), `weapon ${arm} (${ARMS[arm].look}) of ${raceOf(arm)} is pink`)
  }
  for (const { way, light, ...rest } of Object.values(STUFF)) { assert.ok(!pink(light), way); for (const [key, v] of Object.entries(rest)) assert.ok(!pink([(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]), `${way}: ${key}`) }
})

test('nothing in the shaders beats faster than three times a second', () => {
  for (const file of ['arms', 'blasts', 'traces', 'sparks', 'bodies']) {
    const text = readFileSync(new URL(`../src/web/minigames/interstellar-defense/scene/${file}.ts`, import.meta.url), 'utf8')
    // What only has the time in it goes on and off; together with a place on a body it is a wave that travels.
    for (const [whole, speed] of text.matchAll(/(?:sin|cos)\(uTime \* (\d+(?:\.\d*)?)(?: \+ seed \* [\d.]+)?\)/g)) assert.ok(Number(speed) <= 18.9, `${file}: ${whole}`)
  }
})

test('light over the field is rationed: by place, by the share of the picture and by what matters', () => {
  const cover = new Cover(.32, .09)
  assert.equal(cover.take(0, 50, 50, 1, 1, .3, .001), 1); assert.equal(cover.take(0, 50, 50, 40, .5, 0, .5), 0, 'a little thing does not get the whole picture')
  let sum = 0; for (let k = 0; k < 400; k++) sum += cover.take(0, 50, 50, 1.2, 1, .3, .0001) ** 2 * Math.PI * 1.44
  assert.ok(sum < 4 * 64 * .32, `${sum.toFixed(1)} square metres of light over one spot`); assert.equal(cover.take(0, 50, 50, 1.2, 1, .1, .0001), 0); assert.ok(cover.take(0, 50, 50, 1.2, 1, 1, .0001) > 0, 'something great still finds room')
  assert.ok(cover.take(0, 100, 50, 1.2, 1, .3, .0001) > 0, 'next to it nothing has changed')
  for (let k = 0; k < 400; k++) cover.take(0, 5 + k * 7 % 190, 5 + k * 13 % 120, 3, 1, 1, .01)
  assert.ok(cover.total <= .0901, `${cover.total} of the picture`); cover.turn(5); assert.equal(cover.total, 0); assert.equal(cover.take(5, 50, 50, 1.2, 1, .1, .0001), 1)
})

test('every weapon, skill and building shows where it comes from, on its way and where it arrives', () => {
  const faults: string[] = [], shown = new Set<string>(), silent = new Set<string>()
  for (const race of [...RACES.map(r => r.id), 'neutral'] as const) {
    const range = new Range(race === 'neutral' ? 'human' : race), { battle, battle: { crowd, fields, shots } } = range, foe = SOMEBODY[range.foe], meshes = () => range.scene.meshes.length
    const clear = () => { for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i); for (const s of [...battle.structs]) if (s.def || s.kind === 'thing' || s.kind === 'turret') battle.clear(s); battle.falling = []; fields.domes = []; fields.pools = []; fields.waves = []; fields.holes = []; fields.pillars = []; for (let n = 0; n < shots.top; n++) if (shots.alive[n]) inside(shots).stop(n); inside(battle.skills).later = []; inside(battle.fight).due = []; battle.step(); range.arms.stepped(); range.now += 60; range.frame(.02); range.drawn.length = 0 }
    clear()
    for (const u of UNITS) {
      if (u.race !== race) continue
      for (const [n, w] of [...u.arms.entries(), [2, u.arms[0]] as const]) {
        // The third time the skill is ready at its highest rank.
        const hand = w.kind === 'swing', air = w.prey === 'air', d = hand ? w.range * .5 + RADIUS[unitIndex.get(u.id)!] + .7 : Math.min(w.range * .72, 12), rank = n === 2 ? 3 : 0
        if (rank) battle.drill(0, u.id, rank)
        const star = range.put(0, u.id, -d / 2, 0, rank), gen = crowd.gen[star], prey = Array.from({ length: rank ? 7 : 2 }, (_, k) => range.target(foe[air ? 3 : k % 3], d / 2 + k % 3 * .5, k * 1.1 * (k & 1 ? 1 : -1) * .6)), mate = rank ? range.put(0, SOMEBODY[range.race][0], -d / 2 - 1.2, 1) : -1; if (rank) crowd.readyAt[star] = 0
        let first = -1, blow = -1, from = [0, 0], to = [0, 0], read = crowd.events
        range.run(rank || u.giant ? 5 : 3.2, () => {
          if (n === 0) crowd.cool2[star] = 9; else if (n === 1) crowd.cool[star] = 9; else if (crowd.alive[mate] === LIVING) { crowd.hp[mate] = crowd.max[mate] * .3; crowd.cool[mate] = 9 } if (rank && u.skill.kind === 'thorns' && battle.ticks % 30 === 0) inside(battle.skills).pricked(star, prey[0], 20, true)
          for (const i of prey) { crowd.hp[i] = 1e6; crowd.cool[i] = crowd.cool2[i] = 9 }
          for (; read < crowd.events; read++) { const k = read % EVENTS * EVENT_FIELDS, kind = crowd.log[k], mine = crowd.log[k + 7] === 0; if (mine && first < 0 && (kind === MUZZLE || kind === BEAM || kind === ARC || kind === BREATH || kind === SWUNG)) { first = battle.time; from = [crowd.x[star], crowd.y[star]] } if (blow < 0 && first >= 0 && (kind === HIT || kind === BLAST)) { blow = battle.time; to = [crowd.log[k + 1], crowd.log[k + 2]] } }
        })
        const name = `${u.id}${n === 1 ? ', second weapon' : n === 2 ? ', with its skill' : ''}`
        if (first < 0) { if (n < 2 && u.id !== 'popper' && u.id !== 'child' && u.id !== 'shuttle' && u.id !== 'ferry') faults.push(`${name} never fights`) }
        else if (n < 2) {
          const start = range.drawn.filter(o => o.at >= first - .05 && o.at < first + .12), there = blow < 0 ? [] : range.drawn.filter(o => o.at >= blow - .05 && o.at < blow + .15)
          if (!near(start, from[0], from[1], RADIUS[unitIndex.get(u.id)!] + w.range * (hand ? 1 : .3) + 1.5).length) faults.push(`${name}: nothing to be seen where it comes from`)
          if (blow >= 0 && !near(there, to[0], to[1], 4).length) faults.push(`${name}: nothing to be seen where it arrives`)
          if (!hand && !range.drawn.some(o => /^(bolt|body|beam)/.test(o.what)) && start.length < 12) faults.push(`${name}: nothing on its way`)
        }
        if (crowd.gen[star] === gen && crowd.alive[star] === LIVING) { crowd.hp[star] = 0; crowd.jolt[star] = 3; const at = [crowd.x[star], crowd.y[star]], before = range.drawn.length; range.run(1.2); if (n === 0 && !near(range.drawn.slice(before), at[0], at[1], 5).length) faults.push(`${u.id}: nobody sees it fall`) }
        if (rank) battle.drill(0, u.id, 0); clear()
      }
    }
    if (race !== 'neutral') for (const def of raceById.get(race)!.builds) {
      if (!def.gun && def.role !== 'dome') continue
      const { gun } = def, s = battle.place(0, def, X - 9, Y, 4), prey = [0, 1, 2].map(k => range.target(foe[gun?.prey === 'air' ? 3 : k], 6 + k, k * 1.4 - 1.4)); if (gun) s.clock = gun.every - .6
      range.run(gun ? 3 : 1.5, () => prey.forEach((i, k) => { crowd.hp[i] = 1e6; crowd.cool[i] = 9; crowd.x[i] = X + 6 + k; crowd.y[i] = Y + k * 1.4 - 1.4 }))
      const kinds = new Set(range.drawn.map(o => o.what)); if (gun && (!near(range.drawn, X - 9, Y, 4).length || !range.drawn.some(o => o.x > X + 2))) faults.push(`${def.id}: nothing to be seen (${[...kinds].join(', ')})`)
      if (!gun) { const [dome] = fields.domes, before = range.drawn.length; if (!dome) faults.push(`${def.id} raises no dome`); else { fields.strike(dome, 1e9); range.run(.6); if (range.drawn.length - before < 20) faults.push(`${def.id}: nobody sees the dome break`) } }
      clear()
    }
    range.sound(); for (const kind of range.shown) shown.add(kind); for (const kind of range.silent) silent.add(kind)
    const before = meshes(); range.run(1); assert.equal(meshes(), before); range.close()
  }
  assert.ok(!faults.length, faults.join('\n')); assert.deepEqual([...silent].filter(kind => !shown.has(kind)), [], 'events that never show')
  for (const kind of ['HIT', 'BLAST', 'DEATH', 'MUZZLE', 'SWUNG', 'BEAM', 'ARC', 'BREATH', 'GRABBED', 'HURLED', 'HOOKED', 'WAVE', 'VORTEX', 'LEAPT', 'RUSHED', 'QUAKE', 'DIVED', 'SURFACED', 'SPLIT', 'PILLAR', 'STASIS', 'MENDED', 'PRICKED', 'DOME_BREAK']) assert.ok(shown.has(kind), `${kind} was never to be seen`)
})

test('every tactic is announced on the ground, has a climax of its own and leaves something behind, but not for long', () => {
  const looks = new Map<string, string>()
  for (const { id: race, tactics } of RACES) for (const tactic of tactics) {
    const range = new Range(race), { battle, battle: { crowd } } = range, { effect } = tactic
    for (let k = 0; k < 12; k++) { const i = range.target(SOMEBODY[range.foe][k % 3], k % 4 * 2 - 3, Math.floor(k / 4) * 2 - 2); crowd.cool[i] = 99 } for (let k = 0; k < 8; k++) { const i = range.put(0, SOMEBODY[race][k % 3], -9 - k % 3, k * 1.5 - 5); crowd.hp[i] *= .4 }
    range.run(.3); range.drawn.length = 0; battle.sides[0].tactics.find(o => o.def.id === tactic.id)!.charge = 1; assert.equal(battle.cast(0, tactic.id, X, Y), null); const cast = battle.time
    range.run(5, () => { for (let i = 0; i < crowd.top; i++) if (crowd.side[i] === 1) crowd.cool[i] = 9 })
    const { drawn } = range, early = drawn.filter(o => o.at < cast + .2), ground = early.filter(o => /^(mark|ring)/.test(o.what) && o.r > 2.4); assert.ok(ground.length, `${tactic.id} is not announced`)
    // By what a people writes on the ground, by what comes down and by what becomes of it one knows which one it is.
    const kinds = [...new Set(drawn.filter(o => /^(mark|ring|beam|body)/.test(o.what)).map(o => o.what))].sort().join(' '), twin = [...looks].find(([, other]) => other === kinds)?.[0]; assert.ok(!twin, `${tactic.id} looks like ${twin}`); looks.set(tactic.id, kinds)
    if (effect === 'strike' || effect === 'drop' || effect === 'vortex') assert.ok(drawn.some(o => o.what.startsWith('mark') && o.at > cast + .8 && o.seconds > 2.5), `${tactic.id} leaves nothing behind`)
    assert.ok(drawn.filter(o => o.at < cast + .3 && o.what.startsWith('mark')).every(o => o.seconds < 14)); range.sound(); range.close()
  }
  assert.equal(looks.size, 20)
})

test('in a thick battle light covers less than a twentieth of the picture from above and a tenth from close by, specks keep to their budget, and the rules do not notice that anybody looks', () => {
  for (const [race, foe, quality] of [['human', 'swarm', 2], ['radiant', 'meteor', 3], ['dark', 'human', 0]] as const) {
    const range = new Range(race, foe, quality), bare = new Range(race, foe, 0); range.army(); bare.army(); bare.battle.drawing = false
    let most = 0, close = 0, rate = 0; const last: number[] = []
    for (let k = 0; k < 270; k++) {
      range.step(); bare.battle.step(); bare.battle.fx.length = 0
      last.push(range.specks); range.specks = 0; if (last.length > 60) last.shift(); if (last.length === 60) rate = Math.max(rate, last.reduce((a, b) => a + b) / 2)
      if (k % 6 === 0) most = Math.max(most, range.dazzle())
      range.drawn.length = 0
    }
    assert.equal(Range.print(range.battle), Range.print(bare.battle), `${race} against ${foe} goes another way when somebody looks`); assert.ok(range.battle.random() === bare.battle.random(), 'the picture has thrown dice of the battle')
    // The same fight from two metres above the ground, right beside it.
    range.look(X, Y, 18, .16)
    for (let k = 0; k < 90; k++) { range.step(); if (k % 6 === 0) close = Math.max(close, range.dazzle()); range.drawn.length = 0 }
    assert.ok(most > .0005, 'one sees that they shoot'); assert.ok(most < .05, `${race} against ${foe}: ${(most * 100).toFixed(1)} % from above`); assert.ok(close < .1, `${race} against ${foe}: ${(close * 100).toFixed(1)} % from close by`)
    assert.ok(rate < PACE[quality] * 1.35, `${race} against ${foe}: ${rate.toFixed(0)} specks a second, ${PACE[quality]} are meant`); assert.ok(range.sparks.haze.total <= .2001)
    range.sound(); bare.close(); range.close()
  }
})

test('when everybody is gone nothing is left of the fight, however long it was', () => {
  const range = new Range('human', 'swarm', 2), { battle, battle: { crowd }, scene, arms, sparks, traces, bodies } = range
  range.army(120); range.run(6); const meshes = scene.meshes.length, materials = scene.materials.length
  for (const { id, effect } of [...raceById.get('human')!.tactics]) if (effect !== 'frenzy') { battle.sides[0].tactics.find(o => o.def.id === id)!.charge = 1; battle.cast(0, id, X, Y); range.run(2) }
  // What a longer battle needs is there after the first minute at the latest.
  range.run(8); assert.ok(scene.meshes.length - meshes < 12); const later = scene.meshes.length; range.drawn.length = 0
  for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i); for (const s of [...battle.structs]) if (s.def || s.kind === 'turret') battle.clear(s); battle.falling = []; battle.fields.domes = []; battle.fields.pools = []
  range.run(30, () => { for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i) }); range.now += 60; range.frame(.02); range.frame(.02)
  for (const layer of range.layers) assert.equal(layer.count, 0, `${layer.mesh.name} still shows ${layer.count}`)
  for (const [key, value] of Object.entries(inside(arms))) if (['ruins', 'ropes', 'stuck', 'calls', 'rains'].includes(key)) assert.equal(value.length, 0, key)
  assert.equal(sparks.glare.total, 0); assert.equal(sparks.haze.total, 0); assert.equal(scene.meshes.length, later); assert.ok(scene.materials.length - materials < 4)
  sparks.dispose(); traces.dispose(); assert.equal(scene.meshes.length, inside(bodies).piles.size, 'only the shapes of the shots are left, and they go with the scene'); assert.equal(scene.materials.length, 1); scene.dispose(); range.engine.dispose()
})

test('a flier that is shot down bursts once, however often the rules let its body come down again', () => {
  const range = new Range('human', 'swarm', 2), { battle, battle: { crowd }, arms } = range, down: { id: number; at: number }[] = [], shown: { id: number; at: number }[] = []
  const event = inside(arms).event; inside(arms).event = (kind: number, ...rest: any[]) => { if (kind === events.CRASH) shown.push({ id: rest[10], at: battle.time }); event.call(arms, kind, ...rest) }
  let read = crowd.events; const falls = (seconds: number) => range.run(seconds, () => { for (; read < crowd.events; read++) { const k = read % EVENTS * EVENT_FIELDS; if (crowd.log[k] === events.CRASH) down.push({ id: crowd.log[k + 11], at: battle.time }) } })
  const wasps = [-8, 0, 8].map(dy => range.put(1, 'wasp', 0, dy)); falls(.4); for (const i of wasps) { crowd.hp[i] = 0; crowd.jolt[i] = 3 }
  falls(9); assert.deepEqual(shown.map(o => o.id).sort((a, b) => a - b), [...wasps].sort((a, b) => a - b), `${down.length} times down, ${shown.length} times seen`)
  // Whoever gets the number of a dead one afterwards bursts like anybody else.
  crowd.remove(wasps[0]); for (let i = 0; i < crowd.top; i++) if (crowd.alive[i]) crowd.remove(i); const next = range.put(1, 'wasp', 0, 0); falls(.2); crowd.hp[next] = 0; crowd.jolt[next] = 3; falls(3); assert.equal(shown.length, 4); assert.equal(shown[3].id, next); range.close()
})

test('whoever jumps ahead does not see all of it at once, and calm pictures have no flashes', () => {
  const range = new Range('human', 'swarm', 2), { battle, sparks, traces } = range; range.army(150)
  for (let k = 0; k < 600; k++) { battle.step(); range.arms.stepped() }
  range.frame(1 / 30); const alive = (layer: Layer) => { let n = 0; for (let q = 0; q < layer.count * 16; q += 16) if (layer.data[q + 3] + layer.data[q + 7] > range.now) n++; return n }
  assert.ok(alive(sparks.shine) + alive(sparks.body) < 700, `${alive(sparks.shine)} lights and ${alive(sparks.body)} clouds after a jump`); assert.ok(range.dazzle() < .1); assert.ok(traces.beams.count < 60); range.close()
  const [loud, quiet] = [false, true].map(calm => { const range = new Range('human', 'swarm', 2, calm); let stars = 0; range.army(120); for (let k = 0; k < 150; k++) { range.step(); stars += range.drawn.filter(o => o.what === 'speck ' + STAR).length; range.drawn.length = 0 } range.close(); return stars })
  assert.ok(quiet < loud * .5, `${quiet} flashes instead of ${loud}`)
  // What burns is still there in calm pictures, but it does not blaze up.
  const [bright, dim] = [false, true].map(calm => { const range = new Range('human', 'swarm', 2, calm); range.arms.burst(X, Y, .3, 4, STUFF.fire, 1); const { data, count } = range.sparks.body, fires = Array.from({ length: count }, (_, k) => k * 16).filter(q => data[q + 14] === FIRE).map(q => data[q + 13]); range.close(); return Math.max(0, ...fires) })
  assert.ok(dim > .2 && dim < bright * .7, `fire of ${dim.toFixed(2)} instead of ${bright.toFixed(2)}`)
})
