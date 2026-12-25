// What Horde Rush looks and sounds like when something happens. The battle itself is covered by horde-rush.test.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as THREE from 'three'
import { ACES } from '../src/web/minigames/horde-rush/aces'
import { Blasts } from '../src/web/minigames/horde-rush/blasts'
import { fireTowers, moveShots, runCore, runHero, runMines, runPools } from '../src/web/minigames/horde-rush/combat'
import { CrowdView } from '../src/web/minigames/horde-rush/crowdview'
import { cues, NEWS, QUIET, STRUCK } from '../src/web/minigames/horde-rush/cues'
import { Din, STAGE } from '../src/web/minigames/horde-rush/din'
import { Battle, DT, type Fx as Event } from '../src/web/minigames/horde-rush/engine'
import { Fx } from '../src/web/minigames/horde-rush/fx'
import { Land } from '../src/web/minigames/horde-rush/land'
import { levelDef } from '../src/web/minigames/horde-rush/levels'
import { ModelLibrary, type Shapes } from '../src/web/minigames/horde-rush/models'
import { LOOPS, loop, loudness, make, NOISES, RATE, render, SOUNDS, type Noise, type Piece } from '../src/web/minigames/horde-rush/sounds'
import type { Made } from '../src/web/minigames/horde-rush/sounds.worker'
import { COMMANDS } from '../src/web/minigames/horde-rush/tactics'
import { BUILDS, HOUSES, MINES, TOWERS, WALLS, type TowerKind } from '../src/web/minigames/horde-rush/tech'
import { UNITS } from '../src/web/minigames/horde-rush/units'
import { TONES, Vfx } from '../src/web/minigames/horde-rush/vfx'
import { Works } from '../src/web/minigames/horde-rush/works'

const folder = new URL('../src/web/minigames/horde-rush/', import.meta.url), shapes = JSON.parse(readFileSync(new URL('sculpts.generated.json', folder), 'utf8')) as Shapes
/** Everything the battle can report, taken from its own source: a new kind of event has to be given a look and a sound. */
const kinds = [...new Set(['engine.ts', 'combat.ts', 'wrath.ts', 'aces.ts'].flatMap(f => [...readFileSync(new URL(f, folder), 'utf8').matchAll(/emit\(\{ k: ([^,]+),/g)].flatMap(m => [...m[1].matchAll(/'([a-z]+)'/g)].map(q => q[1]))))].filter(k => k !== 'ward').sort()
/** The kinds within a kind, with what else such an event says. */
const VARIANTS: Record<string, Partial<Event>[]> = {
  die: Object.values(UNITS).flatMap(d => [0, 1, 2, 3, 4].map(n => ({ kind: d.kind, r: d.r, y: d.y ?? 0, n, side: 0, vx: 1, vz: 2 }))),
  shoot: ['arrow', 'heavy', 'spark', 'ball', 'bomb', 'pot'].map(kind => ({ kind, y: 3, a: 1, n: 4 })), grape: [{ a: 1, y: 2, r: 9 }], beam: [{ y: 4, x2: 34, z2: 40, y2: 1 }], spark: [{ y: 1 }],
  bolt: [{ pts: [30, 4, 40, 33, 1, 42, 35, 1, 44] }, { kind: 'core', pts: [30, 4, 40, 33, 4, 42, 35, 1, 44] }], nova: ['frost', 'light'].map(kind => ({ kind, r: 5 })),
  boom: ['ball', 'bomb', 'quake', 'shell', 'pot', 'shard', ...MINES.map(m => `mine-${m}`)].map(kind => ({ kind, r: 2.6 })), burst: ['spellblade', 'balloon', 'mech', 'griffin'].map(kind => ({ kind, r: 1.6, y: 0 })),
  shieldhit: [{ y: 1 }], wardhit: [{ y: 1 }], shieldbreak: [{ r: 4 }], wardbreak: [{ r: 4 }], wreck: [{ a: 1, kind: 'ram' }],
  slam: WALLS.map((_, n) => ({ n, a: 0, side: 1 })), smite: WALLS.map((_, n) => ({ n, a: 0, side: 1, r: 1 })), wallfall: WALLS.map((_, n) => ({ n, a: 0, side: 1 })), wall: WALLS.map((_, n) => ({ n, a: 0 })),
  build: HOUSES.map(kind => ({ kind })), ready: HOUSES.map(kind => ({ kind })), upgrade: HOUSES.flatMap(kind => [2, 3, 4, 5].map(n => ({ kind, n }))), sell: [{ kind: 'arrow', n: 40 }], ruin: HOUSES.map(kind => ({ kind, r: 1.5 })),
  learnt: [{ kind: 'arrows' }, { kind: 'core-guard' }], corehit: [{ kind: 'grunt', r: .32, y: 0, a: 0 }], wave: [{ n: 3 }], mine: MINES.map(kind => ({ kind })), crack: [{ kind: 'arrow', r: 1.5, n: .5 }], drum: [{ r: 6 }], exhume: [{ r: 2 }],
  windup: ['sweep', 'slam', 'rock', 'stomp', 'boulder', 'blaze', 'meteor', 'breath', 'bomb', 'butt', 'pot', 'stone'].map(kind => ({ kind, r: 1.5, y: 0 })), hurl: ['rock', 'boulder', 'meteor', 'bomb', 'pot', 'stone'].map(kind => ({ kind, y: 3 })),
  blow: ['sweep', 'slam', 'rock', 'stomp', 'boulder', 'blaze', 'meteor', 'breath', 'bomb', 'butt', 'pot', 'stone', 'powder'].map(kind => ({ kind, r: 3, y: 0 })),
  horn: [{ n: 30 }], purse: [{ n: 30 }], order: COMMANDS.map(kind => ({ kind, r: 4, n: 6 })), rested: [...COMMANDS, ...ACES].map(kind => ({ kind })), raid: [{ kind: 'runner', n: 40, a: 0 }], rift: [{ r: 16, n: 1 }, { r: 16, n: 2 }],
  spring: [{ r: 3, n: 20 }], ambush: [{ r: 3, n: 20 }], disband: [{ r: 3, n: 12 }],
  aceback: ACES.map(kind => ({ kind })), acefall: ACES.map(kind => ({ kind })), feat: ACES.map(kind => ({ kind, r: 12, n: 10 })), pit: [{ r: 2.6 }], pitfull: [{ r: 2.6 }], snare: [{ kind: 'ogre', r: 1.4 }],
}
const events = kinds.flatMap(k => (VARIANTS[k] ?? [{}]).map(v => ({ k, x: 32, z: 40, ...v }) as Event))

/** The models take the longest to build, and nothing changes them. */
const lib = new ModelLibrary(shapes)
/** The parts of the view that show what happens, without a screen. */
function stage(level = 12, battle = new Battle({ ...levelDef(level), prep: .5, gold: 1e6, open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true })) {
  const land = new Land(battle.map), fx = new Fx(), vfx = new Vfx(), rim = { value: new THREE.Color('#ffffff') }
  const crowd = new CrowdView(battle, lib, land, fx, vfx, rim), works = new Works(battle, lib, land, fx, vfx, rim), camera = new THREE.PerspectiveCamera(34, 1.6, 1, 260)
  camera.position.set(32, 40, 70); camera.lookAt(32, 0, 40); camera.updateMatrixWorld()
  const s = {
    battle, fx, vfx, camera, crowd, blasts: new Blasts(battle, fx, vfx, crowd, works, land, rim),
    /** Forgets everything that is still going on. */
    fresh() { s.blasts.dispose(); s.blasts = new Blasts(battle, fx, vfx, crowd, works, land, rim); fx.clear(); vfx.clear() },
    /** One picture, `dt` seconds of the battle after the last one. */
    frame(dt: number, happened: readonly Event[] = []) { fx.open(); vfx.age(dt, camera); for (const e of happened) s.blasts.event(e); s.blasts.draw(1, dt, DT); fx.close(dt); vfx.frame(dt, camera) },
    dispose() { for (const x of [s.blasts, works, crowd, vfx, fx, land]) x.dispose() },
  }
  return s
}
const system = (vfx: Vfx, kind: string) => vfx.group.getObjectByName(kind) as THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>
const name = (e: Event) => VARIANTS[e.k]?.length > 1 && e.kind ? `${e.k} ${e.kind}` : e.k

// ---- what is seen ------------------------------------------------------------------------------------------------------------

test('everything the battle reports can be seen, but for what another part of the game shows', () => {
  assert.ok(kinds.length > 35, `only ${kinds.length} kinds of events were found in the source`)
  const s = stage(), unseen = new Set<string>(), bodies = s.crowd.fallen.list
  for (const e of events) {
    s.fresh()
    bodies.length = 0
    s.frame(1 / 60, [e])
    if (!s.fx.count && !s.vfx.count && !bodies.length) unseen.add(e.k === 'windup' ? e.k : name(e))
  }
  // Arrows, bombs and meteors are seen in flight, and a giant's wind-up by its arms and the mark on the ground. An empty purse is a
  // message, and a wave has a banner and a horn. The button of a command lights up when it can be given again.
  assert.deepEqual([...unseen].sort(), ['hurl bomb', 'hurl meteor', 'poor', ...COMMANDS.map(k => `rested ${k}`).sort(), 'shoot arrow', 'shoot heavy', 'wave', 'windup'])
  s.dispose()
})

test('a battle runs the same whether anybody watches it or not', () => {
  const play = (watched: boolean) => {
    const s = watched ? stage(14) : null, b = s?.battle ?? new Battle({ ...levelDef(14), prep: .5, gold: 1e6, open: [...BUILDS], walls: [...WALLS], mines: [...MINES], studies: () => true }), road = b.roads[0], seen = new Set<string>()
    let placed = 0
    for (let i = Math.round(road.n * .45); i < road.n && placed < 6; i += 3) for (const side of [-5, 5]) { const kind = BUILDS[placed % 6], at = b.snap(road.x[i] + side, road.z[i]); if (placed < 6 && b.canPlace(kind, at.x, at.z).ok && b.build(kind, at.x, at.z)) placed++ }
    assert.ok(placed >= 4)
    b.start()
    for (let t = 0; t < 26 && b.phase === 'playing'; t += DT) { b.step(); for (const e of b.fx) seen.add(e.k); s?.frame(DT, b.fx); b.fx.length = 0 }
    const { crowd: c } = b, state = { rng: b.rng.state, gold: b.gold, core: b.core.hp, count: [...c.count], x: Array.from(c.x.slice(0, c.n)), z: Array.from(c.z.slice(0, c.n)) }
    s?.dispose()
    return { state, seen }
  }
  const watched = play(true), alone = play(false)
  for (const k of ['shoot', 'boom', 'die']) assert.ok(watched.seen.has(k), `no ${k} in the battle`)
  assert.deepEqual(watched.state, alone.state)
})

function range(kind: TowerKind, level: number, spec = 0) {
  const b = new Battle({ ...levelDef(1), open: [...BUILDS], gold: 1e6 })
  const o = b.build(kind, 24.5, 65.5)!
  o.raise = 0
  for (let n = 2; n <= level; n++) assert.ok(b.upgrade(o.id, n === 5 ? spec : 0))
  const i = b.crowd.add(UNITS.grunt, o.x + 5.3, o.z, 0, -1, 1)
  b.crowd.move(DT)
  b.fx.length = 0
  fireTowers(b, DT)
  return { b, o, i }
}

test('artillery can fire on a lone enemy far from the core in standalone battles and retains the classic cutoff in replays', () => {
  for (const kind of ['cannon', 'bomb'] as const) for (const standalone of [false, true]) {
    const b = new Battle({ ...levelDef(1), open: [...BUILDS], gold: 1e6, chief: standalone ? () => null : undefined })
    const o = b.build(kind, 19.5, 42.5)!
    o.raise = 0
    const target = b.crowd.add(UNITS.grunt, o.x + 5.3, o.z, 0, -1, 1)
    b.crowd.move(DT)
    assert.ok(b.left(target) > 20)
    fireTowers(b, DT)
    assert.equal(b.shots.length, Number(standalone), kind)
  }
})

test('six towers by six forms keep their own launch and hit profiles, sound and kill credit', () => {
  for (const kind of TOWERS) {
    const signature = new Set<string>()
    for (const [level, spec] of [[1,0], [2,0], [3,0], [4,0], [5,1], [5,2]]) {
      const { b, o, i } = range(kind, level, spec)
      const launch = b.fx.find(x => x.tower === kind)!
      assert.ok(launch, [kind,level,spec].join(' '))
      assert.deepEqual([launch.level, launch.spec], [level, spec])
      signature.add(JSON.stringify(cues(launch)))
      for (const [, volume = 1, pitch = 1] of cues(launch)) assert.ok(volume > .3 && pitch >= .7 && pitch <= 1.35)
      if (b.shots.length) {
        const shot = b.shots[0]
        assert.equal(shot.s, o.tower)
        if (level < 5) assert.ok(b.upgrade(o.id, level === 4 ? 1 : 0))
        assert.equal(shot.s?.level, level)
        b.sell(o.id)
        b.shots = structuredClone(b.shots)
        moveShots(b, 3)
        const hit = b.fx.find(e => e.k === 'boom' || e.k === 'pin')
        assert.deepEqual([hit?.level, hit?.spec, hit?.tower], [level, spec, kind])
        for (const p of b.shots) assert.equal(p.s?.spec, spec, 'child projectile inherits the same specialization')
      } else if (o.tower?.style === 'cone') {
        const flame = o.tower
        if (level < 5) b.upgrade(o.id, 1)
        assert.equal(o.breath, flame)
      }
      assert.equal(b.crowd.alive[i], 0, kind + ' ' + level)
      assert.equal(b.tally.sources[kind], 1, kind + ' ' + level)
    }
    assert.equal(signature.size, 6, kind + ' has six audible forms')
  }
})

test('mines, lingering fire, the hero and the core receive separate credit', () => {
  for (const source of ['mines', 'hero', 'core', 'bomb']) {
    const b = new Battle(levelDef(1)), { x, z } = b.map.core
    b.crowd.add(UNITS.grunt, x, z - 4, 0, -1, 1)
    b.crowd.move(DT)
    if (source === 'core') { b.core.cool = 0; runCore(b, DT) }
    if (source === 'hero') { b.hero.cool = 0; runHero(b, DT); moveShots(b, 2) }
    if (source === 'mines') {
      b.mines.push({ id: 1, x, z: z - 4, kind: 'blast', arm: 0, fuse: 0 })
      runMines(b, DT)
    }
    if (source === 'bomb') {
      b.pools.push({ x, z: z - 4, kind: 'fire', source, left: 1, total: 1, tick: 0, dps: 10, slow: 0, slowT: 0, r: 2, type: 'fire' })
      runPools(b, DT)
    }
    assert.equal(b.tally.sources[source], 1, source)
  }
})

test('a flood of blasts stays within the room there is for particles, and a held battle keeps them where they are', () => {
  const s = stage(), sizes = () => s.vfx.group.children.map(o => (o as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.attributes.aOffset?.count ?? 0), room = sizes()
  for (let i = 0; i < 60; i++) s.frame(1 / 60, Array.from({ length: 12 }, (_, k) => ({ k: 'blow', x: 28 + k, z: 40, r: 6, kind: k % 2 ? 'blaze' : 'stomp' })))
  assert.deepEqual(sizes(), room)
  assert.ok(s.vfx.count > 900 && s.vfx.count < 3500, `${s.vfx.count} particles`)
  const smoke = system(s.vfx, 'smoke').geometry, before = Array.from(smoke.attributes.aOffset.array), n = s.vfx.count
  assert.ok(smoke.instanceCount > 0)
  for (let i = 0; i < 5; i++) s.frame(0)
  assert.equal(s.vfx.count, n)
  assert.deepEqual(Array.from(smoke.attributes.aOffset.array), before)
  // Everything burns out in the end, and what is empty is not drawn.
  for (let i = 0; i < 400; i++) s.frame(1 / 30)
  assert.equal(s.vfx.count, 0)
  assert.ok(s.vfx.group.children.every(o => !o.visible))
  s.dispose()
})

test('slow machines and players who want less motion get fewer particles, and the latter no flashes', () => {
  const s = stage(), blow: Event = { k: 'blow', x: 32, z: 40, r: 6.6, kind: 'stomp' }
  const count = () => { let n = 0; for (let k = 0; k < 6; k++) { s.fresh(); s.frame(1 / 60, [blow]); n += s.vfx.count } return n / 6 }, flash = system(s.vfx, 'flash').geometry
  const full = count()
  assert.equal(flash.instanceCount, 1)
  s.vfx.thrift = .35
  const thrifty = count()
  s.vfx.thrift = 1; s.vfx.calm = true
  const calm = count()
  assert.ok(thrifty < full * .55 && thrifty > full * .15, `${full} become ${thrifty}`)
  assert.ok(calm < full * .55 && calm > full * .15, `${full} become ${calm}`)
  assert.ok(!system(s.vfx, 'flash').visible)
  s.dispose()
})

test('a flash is on the screen for one picture at least, however long that picture took', () => {
  const s = stage()
  for (const dt of [1 / 60, .05, .1]) {
    s.fresh()
    s.frame(dt, [{ k: 'boom', x: 32, z: 40, r: 3, kind: 'bomb' }])
    assert.equal(system(s.vfx, 'flash').geometry.instanceCount, 1, `after ${dt} s`)
    s.frame(.2)
    assert.ok(!system(s.vfx, 'flash').visible)
  }
  s.dispose()
})

test('every kind of particle takes part in the first picture, unseen, and is gone with the second one', () => {
  const s = stage(), sent: THREE.Texture[] = [], all = s.vfx.group.children.length
  s.vfx.warm({ initTexture: (t: THREE.Texture) => sent.push(t) } as unknown as THREE.WebGLRenderer, s.camera)
  assert.equal(sent.length, 4)
  assert.equal(s.vfx.count, all)
  assert.ok(s.vfx.group.children.every(o => o.visible))
  s.vfx.drawn()
  assert.equal(s.vfx.count, 0)
  s.frame(1 / 60, [{ k: 'boom', x: 32, z: 40, r: 3, kind: 'bomb' }])
  s.vfx.drawn()
  assert.ok(s.vfx.count > 10)
  s.dispose()
})

test('fire and smoke use the shaders of the GameFactory kit with two changes, and give everything back at the end', () => {
  const vfx = new Vfx()
  for (const k of ['smoke', 'fire', 'flame', 'jet', 'dust']) assert.match(system(vfx, k).material.vertexShader, /fore\.z/)
  for (const k of ['fire', 'flame', 'jet']) assert.match(system(vfx, k).material.fragmentShader, /pow\(max\(vColor/)
  for (const k of ['smoke', 'spark']) assert.doesNotMatch(system(vfx, k).material.fragmentShader, /pow\(max\(vColor/)
  let left = 0
  for (const o of vfx.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) for (const thing of [o.geometry, o.material]) { left++; thing.addEventListener('dispose', () => left--) }
  assert.ok(left >= 20)
  vfx.spray('fire', 5, 0, 0, 0, TONES.fire)
  vfx.dispose()
  assert.equal(left, 0)
})

// ---- what is heard -----------------------------------------------------------------------------------------------------------

test('everything the battle reports has a sound or is silent on purpose, and no sound is left over', () => {
  const heard = new Set<Noise>(['clash', 'sizzle', 'heart', ...STRUCK]), silent = new Set<string>()
  for (const e of events) {
    const list = cues(e)
    if (!list.length) silent.add(e.k === 'die' ? (UNITS[e.kind as 'grunt'].big ? `die ${e.kind}` : 'die') : e.k === 'windup' ? name(e) : e.k)
    for (const [noise, loud = 1, pitch = 1, wait = 0] of list) { heard.add(noise); assert.ok(loud > .3 && loud <= 1.6 && pitch >= .7 && pitch <= 1.35 && wait >= 0 && wait < 4, `${name(e)}: ${noise} ${loud} ${pitch} ${wait}`) }
  }
  // Small runners are counted by the dozen, a wreck speaks for its ram or wagon, and only the largest blows are announced.
  assert.deepEqual([...silent].sort(), ['die', 'die ram', 'die wagon', ...QUIET, ...['bomb', 'boulder', 'butt', 'pot', 'rock', 'stone', 'sweep'].map(k => `windup ${k}`)].sort())
  assert.deepEqual([...heard].sort(), [...NOISES].sort())
  for (const k of NEWS) assert.ok(kinds.includes(k), k)
})

test('each sound is clean, as loud as it should be, and the same every time', () => {
  const same = (a: Float32Array, b: Float32Array) => a.length === b.length && a.every((v, i) => v === b[i])
  for (const n of NOISES) {
    const { long, many, db } = SOUNDS[n], takes = Array.from({ length: many }, (_, v) => render(n, v))
    for (const [v, d] of takes.entries()) {
      let peak = 0, end = 0
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); assert.ok(a <= .98, `${n} ${v} has ${d[i]} at ${i}`); if (a > peak) peak = a; if (i > d.length - 30 && a > end) end = a }
      assert.equal(d.length, Math.ceil(long * RATE))
      assert.ok(Math.abs(d[0]) < .02 && end < .003, `${n} ${v} clicks`)
      assert.ok(Math.abs(loudness(d) - db) < .4 || peak > .96 && loudness(d) < db, `${n} ${v} is ${loudness(d).toFixed(1)} dB instead of ${db}`)
      for (let w = 0; w < v; w++) assert.ok(!same(d, takes[w]), `${n} ${w} and ${v} are the same`)
    }
  }
  assert.ok(same(render('clash', 1), render('clash', 1)))
  // The large ones are the loud ones.
  for (const [a, b] of [['arrow', 'gun'], ['gun', 'boom'], ['boom', 'quake'], ['quake', 'stomp'], ['clash', 'crash']] as const) assert.ok(SOUNDS[a].db < SOUNDS[b].db)
})

test('the loops go on without a seam', () => {
  for (const k of LOOPS) {
    const d = loop(k)
    let step = 0
    for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i] - d[i - 1]))
    assert.equal(d.length, 4 * RATE)
    assert.ok(Math.abs(d[0] - d[d.length - 1]) <= step, `${k} jumps by ${Math.abs(d[0] - d[d.length - 1])}`)
  }
})

/** A loudspeaker that only keeps count. */
class Speaker {
  static all: Speaker[] = []
  currentTime = 0
  state = 'running'
  destination = {}
  sampleRate = 48000
  live: { buffer: { duration: number }; loop: boolean; ends: number; fading: boolean; onended?: () => void }[] = []
  begun: { buffer: unknown; loop: boolean; at: number }[] = []
  gains: { gain: { value: number } }[] = []
  constructor() { Speaker.all.push(this) }
  private param(value: number) { const set = function (this: { value: number }, v: number) { this.value = v }; return { value, setTargetAtTime: set, setValueAtTime: set, exponentialRampToValueAtTime: set } }
  private node<T extends object>(o: T) { const n = Object.assign(o, { connect: (to: object) => to, disconnect() {} }); return n }
  createGain() { const g = this.node({ gain: this.param(1) }); this.gains.push(g); return g }
  createStereoPanner() { return this.node({ pan: this.param(0) }) }
  createBiquadFilter() { return this.node({ type: '', frequency: this.param(350) }) }
  createOscillator() { return this.node({ type: '', frequency: this.param(440), start() {}, stop() {} }) }
  createDynamicsCompressor() { return this.node(Object.fromEntries(['threshold', 'knee', 'ratio', 'attack', 'release'].map(k => [k, this.param(0)]))) }
  createBuffer(_: number, n: number, rate: number) { const d = new Float32Array(n); return { duration: n / rate, getChannelData: () => d } }
  createBufferSource() {
    const s = this.node({ buffer: { duration: 0 }, loop: false, ends: 0, fading: false, playbackRate: this.param(1), onended: undefined as (() => void) | undefined, start: () => { s.ends = s.loop ? 1e9 : this.currentTime + s.buffer.duration / s.playbackRate.value; this.live.push(s); this.begun.push({ buffer: s.buffer, loop: s.loop, at: this.currentTime }) }, stop: (at: number) => { s.ends = Math.min(s.ends, at); s.fading = true } })
    return s
  }
  async resume() { this.state = 'running' }
  async suspend() { this.state = 'suspended' }
  async close() { this.state = 'closed' }
  /** Lets time pass: what has been played to its end says so. */
  pass(seconds: number) { if (this.state !== 'running') return; this.currentTime += seconds; for (let i = this.live.length - 1; i >= 0; i--) { const s = this.live[i]; if (s.ends <= this.currentTime) { this.live.splice(i, 1); s.onended?.() } } }
}
Object.assign(globalThis, { window: Object.assign(globalThis, { AudioContext: Speaker }), document: { hidden: false } })
const player = () => { const din = new Din(); din.wake(); return { din, speaker: Speaker.all.at(-1)! } }
/** How many sounds can be heard that are not about to go. */
const sounds = (s: Speaker) => s.live.filter(x => !x.loop && !x.fading).length

test('however much goes on, only so many sounds are heard at once, and a giant is always one of them', () => {
  const { din, speaker } = player(), room = Object.values(STAGE).reduce((a, b) => a + b)
  let most = 0
  for (let i = 0; i < 240; i++) {
    speaker.pass(1 / 60)
    din.frame(true, { feet: 1, wings: 1, fire: 1, fray: 1 })
    for (const n of NOISES) if (n !== 'stomp') din.play(n, .4 + (i * 7 + n.length) % 10 / 12)
    most = Math.max(most, sounds(speaker))
    assert.equal(din.busy, sounds(speaker))
    if (i === 200) { const n = speaker.begun.length; din.play('stomp', 1); assert.equal(speaker.begun.length, n + 1) }
  }
  assert.ok(most <= room && most > room * .7, `${most} of ${room}`)
  assert.equal(speaker.live.filter(x => x.loop).length, LOOPS.length)
  for (let i = 0; i < 300; i++) { speaker.pass(1 / 60); din.frame(true) }
  assert.equal(din.busy, 0)
  din.dispose()
  assert.equal(speaker.state, 'closed')
})

test('a full stage makes room for something louder and turns away what is quieter, and never repeats itself', () => {
  const { din, speaker } = player(), blasts = NOISES.filter(n => SOUNDS[n].cast === 'blast')
  for (const n of blasts.slice(0, STAGE.blast)) din.play(n, .3)
  assert.equal(din.busy, STAGE.blast)
  din.play(blasts[STAGE.blast], .06)
  assert.equal(speaker.begun.length, STAGE.blast)
  din.play('ruin', 1)
  assert.equal(speaker.begun.length, STAGE.blast + 1)
  assert.equal(din.busy, STAGE.blast)
  speaker.pass(.1)
  assert.equal(sounds(speaker), STAGE.blast)
  const clashes: unknown[] = []
  for (let i = 0; i < 40; i++) { speaker.pass(.3); const n = speaker.begun.length; din.play('clash'); din.play('clash'); assert.equal(speaker.begun.length, n + 1); clashes.push(speaker.begun.at(-1)!.buffer) }
  for (let i = 1; i < clashes.length; i++) assert.notEqual(clashes[i], clashes[i - 1])
  assert.ok(new Set(clashes).size === SOUNDS.clash.many)
  din.dispose()
})

test('a held battle falls silent, and what was still to come waits for it to go on', async () => {
  const { din, speaker } = player(), out = speaker.gains[0].gain
  din.frame(true, { feet: 1 })
  din.play('fall', 1, 0, 1, .5)
  speaker.pass(.3); din.frame(true)
  assert.equal(sounds(speaker), 0)
  din.frame(false)
  assert.equal(out.value, 0)
  await new Promise(r => setTimeout(r, 120))
  assert.equal(speaker.state, 'suspended')
  din.play('ruin')
  speaker.pass(9); din.frame(false)
  assert.equal(sounds(speaker), 0)
  din.frame(true)
  await Promise.resolve()
  assert.equal(speaker.state, 'running')
  assert.ok(out.value > 0)
  speaker.pass(.25); din.frame(true)
  assert.equal(sounds(speaker), 1)
  din.dispose()
})

test('with the sound switched off nothing is played, and it starts when it is switched on in the middle of a battle', async () => {
  const { toggleChallengeSound, gameSoundEnabled } = await import('../src/web/challengeSound')
  if (gameSoundEnabled()) toggleChallengeSound()
  assert.ok(!gameSoundEnabled())
  const before = Speaker.all.length, din = new Din()
  din.wake(); din.frame(true, { feet: 1 }); din.play('boom')
  assert.equal(Speaker.all.length, before)
  toggleChallengeSound()
  din.frame(true, { feet: 1 })
  const speaker = Speaker.all.at(-1)!
  din.play('boom')
  assert.equal(sounds(speaker), 1)
  toggleChallengeSound()
  din.play('quake')
  assert.equal(sounds(speaker), 1)
  toggleChallengeSound()
  din.dispose()
})

test('the sounds are worked out beside the page, and what a broken helper leaves undone the page does itself', async () => {
  class Helper {
    static all: Helper[] = []
    list: Piece[] = []; ended = false; onmessage!: (e: { data: Made }) => void; onerror!: () => void
    constructor() { Helper.all.push(this) }
    postMessage(list: Piece[]) { this.list = [...list] }
    terminate() { this.ended = true }
    answer(n: number) { for (const piece of this.list.splice(0, n)) this.onmessage({ data: { piece, sound: make(piece) } }) }
  }
  // Each has a shelf of its own, as after a reload.
  const visit = async (name: string) => { const { Din } = await import(`../src/web/minigames/horde-rush/din.ts?${name}`) as typeof import('../src/web/minigames/horde-rush/din'); return () => { const din = new Din(() => new Helper() as unknown as Worker); din.wake(); return { din, speaker: Speaker.all.at(-1)! } } }
  const battle = await visit('helped'), { din, speaker } = battle()
  din.frame(true, { feet: 1 })
  const [helper] = Helper.all
  assert.equal(new Set(helper.list.map(String)).size, LOOPS.length + NOISES.reduce((n, k) => n + SOUNDS[k].many, 0))
  assert.equal(speaker.begun.length, 0, 'the page works out no loop')
  din.play('boom')
  assert.equal(speaker.begun.length, 1, 'a sound that is needed at once is not left out')
  helper.answer(1)
  din.frame(true, { feet: 1 })
  assert.equal(speaker.live.filter(x => x.loop).length, 1, 'the feet are heard as soon as they are there')
  helper.answer(1e9)
  assert.ok(helper.ended)
  const next = battle()
  next.din.frame(true, { feet: 1, wings: 1, fire: 1, fray: 1 })
  assert.equal(next.speaker.live.filter(x => x.loop).length, LOOPS.length)
  assert.equal(Helper.all.length, 1, 'once a visit is enough')

  const alone = (await visit('alone'))()
  alone.din.frame(true, { feet: 1 })
  const broken = Helper.all[1]
  broken.answer(1)
  broken.onerror()
  assert.ok(broken.ended)
  alone.din.frame(true, { feet: 1, wings: 1, fire: 1, fray: 1 })
  assert.equal(alone.speaker.live.filter(x => x.loop).length, LOOPS.length)
  for (const d of [din, next.din, alone.din]) d.dispose()
})
