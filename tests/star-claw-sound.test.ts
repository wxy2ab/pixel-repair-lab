import assert from 'node:assert/strict'
import test from 'node:test'
import { buildById, RACES, UNITS } from '../src/web/minigames/star-claw/content'
import { RAID } from '../src/web/minigames/star-claw/crowd'
import { Battle, type Fx, type FxKind } from '../src/web/minigames/star-claw/engine'
import { Orchestra } from '../src/web/minigames/star-claw/mixer'
import { cueFor, CUES, placeOn, Soundscape, type CueName } from '../src/web/minigames/star-claw/sound'
import type { Side } from '../src/web/minigames/star-claw/types'

const event = (k: FxKind, more: Partial<Fx> = {}): Fx => ({ k, x: 90, y: 60, side: 0, a: 0, b: 0, id: '', n: 0, ...more })

/** Just enough of Web Audio to follow what is started, wired and let go. */
function desk() {
  const sources: object[] = []
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime(v: number, t: number) { assert.ok(v > 0 && Number.isFinite(t)) }, setTargetAtTime(v: number) { this.value = v } })
  const node = (more: object = {}) => ({ connect(to: unknown) { return to }, disconnect() {}, ...more })
  const source = (more: object): object => { const it = node({ ...more, start() { sources.push(it) }, stop() {}, onended: null }); return it }
  const audio = {
    currentTime: 0, sampleRate: 800, state: 'running',
    createGain: () => node({ gain: param() }), createConvolver: () => node({ buffer: null }), createWaveShaper: () => node({ curve: null }),
    createBiquadFilter: () => node({ frequency: param(), Q: param(), type: '' }), createStereoPanner: () => node({ pan: param() }),
    createDynamicsCompressor: () => node({ threshold: param(), ratio: param(), knee: param(), attack: param(), release: param() }),
    createBuffer: (_: number, n: number) => ({ getChannelData: () => new Float32Array(n) }),
    createOscillator: () => source({ frequency: param(), type: '' }), createBufferSource: () => source({ playbackRate: param(), buffer: null, loop: false }),
  }
  return { audio: audio as unknown as AudioContext, clock: audio, output: node() as unknown as GainNode, sources }
}
function listen(battle: Battle, side: Side = 0) {
  const { audio, clock, output, sources } = desk(), played: { name: CueName; gain: number }[] = []
  let on = true
  const sound = new Soundscape(battle, side, (x, y) => placeOn(x, y, 196, 132), () => on ? { audio, output } : null)
  const play = Orchestra.prototype.play
  return { sound, played, sources, mute: () => { on = false }, hearing(run: () => void) {
    Orchestra.prototype.play = function (name, at, ...more) { const ok = play.call(this, name, at, ...more); if (ok) played.push({ name: name as CueName, gain: at?.gain ?? 1 }); return ok }
    try { run() } finally { Orchestra.prototype.play = play }
  }, /** Lets a while go by for the battle and for the ear. */
  live(seconds: number) { for (let i = 0; i < seconds * 15; i++) { battle.step(); clock.currentTime += 1 / 15; sound.hear(battle.fx); battle.fx.length = 0; sound.tick(1 / 15, true) } } }
}
function field() {
  const battle = new Battle({ map: 'reef', sides: [{ race: 'human', gold: 0, eco: 0 }, { race: 'swarm', gold: 0, eco: 0 }] }, 5)
  battle.drawing = true
  return battle
}
/** Two lines that face each other in the middle of the field. */
function clash(battle: Battle, a: string, b: string, n: number, apart = 9) {
  const [x, y] = battle.field.at(.5)
  for (let k = 0; k < n; k++) { battle.crowd.spawn(a, 0, x - apart / 2 - (k >> 3), y + (k % 8) - 4); battle.crowd.spawn(b, 1, x + apart / 2 + (k >> 3), y + (k % 8) - 4) }
}
/** Nobody falls for a while. */
const harden = ({ crowd }: Battle) => { for (let i = 0; i < crowd.top; i++) crowd.hp[i] = 1e7 }

test('every kind of soldier can be heard shooting', () => {
  for (const unit of UNITS) {
    const battle = field(), { played, hearing, live } = listen(battle)
    if (unit.race === 'swarm') clash(battle, 'rifle', unit.id, 16); else clash(battle, unit.id, 'spit', 16)
    harden(battle)
    const own = new Set(unit.race === 'swarm' ? ['gun:tracer'] : ['gun:acid'])
    hearing(() => live(6))
    assert.ok(played.some(({ name }) => name.startsWith('gun:') && !own.has(name)) || unit.id === 'rifle' || unit.id === 'spit', `${unit.id}: ${[...new Set(played.map(p => p.name))]}`)
  }
})

test('the turrets of a place are heard defending it', () => {
  const battle = field(), { played, hearing, live } = listen(battle), site = battle.contest.sites[0], { crowd } = battle
  assert.ok(site.turrets.length)
  for (let i = 0; i < crowd.top; i++) if (crowd.post[i] === site.index) crowd.hp[i] = -1
  for (let k = 0; k < 9; k++) crowd.spawn('rifle', 0, site.x + 7 + k % 3, site.y + (k / 3 | 0), RAID, site.index)
  hearing(() => live(4))
  assert.ok(played.some(({ name }) => name === 'gun:relic'))
})

test('every tower sets out with a voice of its own', () => {
  const looks = RACES.flatMap(race => race.builds).flatMap(b => b.kind === 'tower' ? [b.gun!.look] : [])
  assert.equal(looks.length, RACES.length * 5)
  const heard = looks.map(id => cueFor(event('tower', { id }), 0))
  assert.ok(heard.every(Boolean), looks.filter((_, n) => !heard[n]).join())
  assert.equal(new Set(heard).size, new Set(looks).size)
})

test('tactics, last resorts, the gifts of a race and fallen giants are heard from either side', () => {
  const heard = (e: Fx) => { const name = cueFor(e, 0); assert.ok(name, e.k + ' ' + e.id); return name }
  for (const side of [0, 1]) for (const race of RACES) {
    for (const { id, effect } of race.tactics) { heard(event('cast', { id, side })); if (effect === 'strike') heard(event('strike', { id, side })) }
    heard(event('resort', { id: race.resort.id, side }))
  }
  assert.equal(new Set(RACES.map(race => heard(event('resort', { id: race.resort.id })))).size, RACES.length)
  for (const k of ['volley', 'hatch'] as const) for (const side of [0, 1]) heard(event(k, { side }))
  for (const unit of UNITS) assert.equal(cueFor(event('die', { a: UNITS.indexOf(unit) }), 0) !== null, !!unit.giant, unit.id)
  assert.equal(heard(event('raze', { id: 'core', side: 1 })), 'corefall')
})

test('a contest is followed by ear: marching out, taken, lost, beaten, under attack', () => {
  const [own, foe] = [0, 1], kinds = (['march', 'capture', 'beaten', 'sally', 'siteup'] as const).map(k => cueFor(event(k, { side: own }), own))
  assert.ok(kinds.every(Boolean)); assert.equal(new Set(kinds).size, kinds.length)
  assert.equal(cueFor(event('capture', { side: foe, a: own }), own), 'lost')
  assert.equal(cueFor(event('capture', { side: foe, a: 2 }), own), 'taken')
  for (const id of ['pulsar', 'nano', 'mercs', 'wrecks']) { assert.ok(cueFor(event('gift', { id }), own), id); assert.equal(cueFor(event('gift', { id, side: foe }), own), null, id) }
})

test('the player hears the own yard and not the enemy builders', () => {
  for (const k of ['build', 'upgrade', 'sell', 'learn', 'siteup', 'gold', 'raid', 'hunt'] as const) {
    assert.ok(cueFor(event(k, { side: 1 }), 1), k)
    assert.equal(cueFor(event(k, { side: 1 }), 0), null, k)
  }
  // The last level of a building is something else again, and so is the core.
  assert.deepEqual([2, 3, 4].map(a => cueFor(event('upgrade', { id: 'barracks', a }), 0)), ['upgrade', 'upgrade', 'crown'])
  assert.equal(cueFor(event('upgrade', { id: 'core', a: 4 }), 0), 'coreup')
})

test('no layer reaches zero or runs on for ever, and every sound has a measured loudness', () => {
  for (const [name, { layers, trim }] of Object.entries(CUES)) {
    assert.ok(layers.length, name)
    assert.ok(trim > .5 && trim < 12, `${name} ${trim}`)
    for (const l of layers) assert.ok(l.from > 0 && l.to > 0 && l.g > 0 && l.g <= .35 && l.s > 0 && l.at >= 0 && l.at + l.s < 5, name)
  }
})

test('left is left, and what lies outside a zoomed view is further away', () => {
  assert.ok(placeOn(0, 50, 100, 100).pan < -.5 && placeOn(100, 50, 100, 100).pan > .5)
  assert.deepEqual(placeOn(50, 50, 100, 100), { pan: 0, gain: 1 })
  assert.ok(placeOn(-100, 50, 100, 100).gain < .5)
  assert.ok(Math.abs(placeOn(-900, 50, 100, 100).pan) <= .65)
})

test('a great battle never piles up voices, and a disaster still gets through', () => {
  const battle = field(), { sound, sources, played, hearing, live } = listen(battle)
  for (const [a, b] of [['rifle', 'spit'], ['rocket', 'spine'], ['cannon', 'volt'], ['gunship', 'ray']]) clash(battle, a, b, 90)
  hearing(() => {
    live(4)
    // Shots are counted in thousands, sounds in dozens a second.
    assert.ok(battle.crowd.log.count > 1200, `${battle.crowd.log.count} shots`)
    assert.ok(played.length > 40 && played.length < 4 * 60, `${played.length} sounds`)
    const most = Math.max(...played.filter(({ name }) => name.startsWith('gun:')).map(p => p.gain)), least = Math.min(...played.filter(({ name }) => name.startsWith('gun:')).map(p => p.gain))
    assert.ok(most > least * 2, 'some shots are close and most are far away')
    for (let i = 0; i < 20; i++) sound.hear([event('raze', { id: 'barracks', side: 0 }), event('tower', { id: 'howitzer' }), event('strike', { id: 'orbital' })])
    sound.hear([event('raze', { id: 'core', side: 1 })])
    assert.equal(played.at(-1)!.name, 'corefall')
  })
  assert.ok(sources.length < 4000)
})

test('what the steward builds is only hinted at, what the player builds is heard at once', () => {
  const battle = field(), { sound, played, hearing } = listen(battle)
  const chores = Array.from({ length: 6 }, (_, n) => event(n % 2 ? 'build' : 'upgrade', { id: 'barracks', n }))
  assert.ok(buildById.has('barracks'))
  hearing(() => {
    sound.hear(chores, 1, 0, chores.length)
    assert.equal(played.length, 1); assert.ok(played[0].gain < .6)
    sound.hear([event('build')])
    assert.equal(played.length, 2); assert.ok(played[1].gain > .9)
  })
})

test('the armies murmur while they shoot, fall silent on pause, and muting lets go of everything', () => {
  const battle = field(), { sound, sources, mute, live } = listen(battle)
  clash(battle, 'rifle', 'spit', 80)
  live(3)
  const band = Reflect.get(sound, 'band') as Orchestra<CueName>, beds = Reflect.get(band, 'beds') as Map<string, { gain: GainNode }>, level = () => [...beds.values()].map(bed => bed.gain.gain.value)
  assert.ok(sources.length > 6)
  assert.equal(beds.size, 2); assert.ok(level().every(v => v > 0))
  sound.tick(1, false)
  assert.deepEqual(level(), [0, 0])
  mute(); sound.tick(1, true)
  assert.equal(Reflect.get(sound, 'band'), null)
  assert.equal(beds.size, 0)
})

test('listening changes nothing in the battle', () => {
  const plain = field(), loud = field(), { live } = listen(loud)
  for (const b of [plain, loud]) clash(b, 'marks', 'spine', 40)
  live(16)
  for (let i = 0; i < 240; i++) { plain.step(); plain.fx.length = 0 }
  assert.deepEqual([...loud.crowd.hp.slice(0, loud.crowd.top)], [...plain.crowd.hp.slice(0, plain.crowd.top)])
  assert.equal(loud.time, plain.time)
})
