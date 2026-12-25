import assert from 'node:assert/strict'
import test from 'node:test'
import { RACES, UNITS } from '../src/web/minigames/interstellar-defense/content'
import { CUES, PLACES, TOWERS, type CueName } from '../src/web/minigames/interstellar-defense/cues'
import { Battle, type Fx, type FxKind } from '../src/web/minigames/interstellar-defense/engine'
import { MAPS } from '../src/web/minigames/interstellar-defense/maps'
import { cueFor, placeOn, Soundscape } from '../src/web/minigames/interstellar-defense/sound'
import type { RaceId, Side } from '../src/web/minigames/interstellar-defense/types'
import { Orchestra } from '../src/web/minigames/star-claw/mixer'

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
    // Which of many sounds speaks for the others is left to chance. Here it always falls the same way.
    const { random } = Math; let seed = 7
    Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    Orchestra.prototype.play = function (name, at, ...more) { const ok = play.call(this, name, at, ...more); if (ok) played.push({ name: name as CueName, gain: at?.gain ?? 1 }); return ok }
    try { run() } finally { Orchestra.prototype.play = play; Math.random = random }
  }, /** Lets a while go by for the battle and for the ear. */
  live(seconds: number, each?: () => void) { for (let i = 0; i < seconds * 30; i++) { battle.step(); each?.(); clock.currentTime += 1 / 30; sound.hear(battle.fx); battle.fx.length = 0; sound.tick(1 / 30, true) } } }
}
function field(races: [RaceId, RaceId] = ['human', 'swarm'], drills: { unit: string; rank: number }[] = []) {
  const battle = new Battle({ map: 'causeway', layout: 0, calm: true, sides: races.map(race => ({ race, gold: 0, eco: 0, drills })) as never }, 5)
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

test('every kind of unit is heard at work', () => {
  for (const unit of UNITS) {
    if (unit.minor || unit.race === 'neutral') continue
    const foe = unit.race === 'swarm' ? 'trooper' : 'stinger', battle = field([unit.race as RaceId, unit.race === 'swarm' ? 'human' : 'swarm']), { played, hearing, live } = listen(battle)
    clash(battle, unit.id, foe, 14, 7)
    if (unit.klass !== 'support' && unit.klass !== 'bomber') harden(battle)
    const other = new Set<string>(foe === 'stinger' ? ['gun:spine'] : ['gun:tracer', 'gun:grenade', 'pop'])
    hearing(() => live(unit.klass === 'support' ? 5 : 7))
    const own = new Set(played.map(p => p.name).filter(name => !other.has(name) && !['fling', 'thud', 'squish', 'fall', 'bowl'].includes(name)))
    assert.ok(own.size || unit.id === 'trooper' || unit.id === 'stinger', `${unit.id}: ${[...new Set(played.map(p => p.name))]}`)
  }
})

test('a blow sounds like what it meets', () => {
  const met = (a: string, b: string, races: [RaceId, RaceId]) => { const battle = field(races), { played, hearing, live } = listen(battle); clash(battle, a, b, 12, 4); harden(battle); hearing(() => live(8)); return new Set(played.map(p => p.name)) }
  const shield = met('hammer', 'shellback', ['human', 'swarm']), flesh = met('hammer', 'stinger', ['human', 'swarm'])
  assert.ok(shield.has('met:shield'), [...shield].join()); assert.ok(flesh.has('blow:heavy') && !flesh.has('met:shield'), [...flesh].join())
})

test('every tower and every tactic has a voice of its own', () => {
  const shots: (CueName | null)[] = []
  for (const race of RACES) {
    for (const def of race.builds) if (def.gun) { shots.push(cueFor(event('tower', { id: def.gun.look }), 0, race.id, def.role)); assert.ok(shots.at(-1), def.id); assert.ok(TOWERS[race.id][def.role], def.id) }
    for (const side of [0, 1]) for (const { id, effect } of race.tactics) { assert.ok(cueFor(event('cast', { id, side }), 0), id); if (effect === 'strike') assert.ok(cueFor(event('strike', { id, side }), 0), id) }
  }
  assert.equal(shots.length, 25); assert.equal(new Set(shots).size, 25)
  assert.equal(new Set(RACES.flatMap(race => race.tactics.map(({ id }) => cueFor(event('cast', { id }), 0)))).size, 20)
  assert.equal(cueFor(event('raze', { id: 'core', side: 1 }), 0), 'corefall')
  assert.equal(new Set(RACES.map(race => cueFor(event('raze', { id: 'pit', side: 1 }), 0, race.id))).size, 4, 'steel falls like steel, everything else has its own way')
})

test('the player hears the own yard and radar, and not the builders and the radar of the enemy', () => {
  for (const k of ['build', 'upgrade', 'sell', 'learn', 'siteup', 'gold', 'raid', 'hunt', 'retool', 'sweep', 'march', 'beaten', 'sally', 'gate'] as const) {
    assert.ok(cueFor(event(k, { side: 1 }), 1), k)
    assert.equal(cueFor(event(k, { side: 1 }), 0), null, k)
  }
  assert.deepEqual([2, 3, 4].map(a => cueFor(event('upgrade', { id: 'barracks', a }), 0)), ['upgrade', 'upgrade', 'crown'])
  assert.equal(cueFor(event('capture', { side: 1, a: 0 }), 0), 'lost'); assert.equal(cueFor(event('capture', { side: 1, a: 2 }), 0), 'taken')
})

test('no layer reaches zero or runs on for ever, and every sound has a measured loudness', () => {
  for (const [name, { layers, trim }] of Object.entries(CUES)) {
    assert.ok(layers.length, name)
    assert.ok(trim > .5 && trim < 12 && trim !== 1 || name === 'start', `${name} ${trim}`)
    for (const l of layers) assert.ok(l.from > 0 && l.to > 0 && l.g > 0 && l.g <= .35 && l.s > 0 && l.at >= 0 && l.at + l.s < 5, name)
  }
  for (const { id } of MAPS) assert.ok(PLACES[id], id)
})

test('a great battle never piles up voices, and a disaster still gets through', () => {
  const battle = field(['dark', 'radiant']), { sound, sources, played, hearing, live } = listen(battle)
  for (const [a, b] of [['nailer', 'archer'], ['magnet', 'mirror'], ['saw', 'monk'], ['dart', 'seraph']]) clash(battle, a, b, 60)
  hearing(() => {
    live(4)
    assert.ok(battle.crowd.events > 2000, `${battle.crowd.events} events`)
    assert.ok(played.length > 40 && played.length < 4 * 60, `${played.length} sounds`)
    const small = played.filter(({ name }) => CUES[name].rank < 2).map(p => p.gain)
    assert.ok(Math.max(...small) > Math.min(...small) * 2, 'some are close and most are far away')
    for (let i = 0; i < 20; i++) sound.hear([event('raze', { id: 'assembler' }), event('strike', { id: 'railstorm' })])
    sound.hear([event('raze', { id: 'core', side: 1 })])
    assert.equal(played.at(-1)!.name, 'corefall')
  })
  assert.ok(sources.length < 4000)
})

test('what the steward does is only hinted at, what the player does is heard at once', () => {
  const battle = field(), { sound, played, hearing } = listen(battle), chores = Array.from({ length: 6 }, (_, n) => event(n % 2 ? 'build' : 'retool', { id: 'barracks', n }))
  hearing(() => {
    sound.hear(chores, 1, 0, chores.length)
    assert.equal(played.length, 1); assert.ok(played[0].gain < .6)
    sound.hear([event('build')])
    assert.equal(played.length, 2); assert.ok(played[1].gain > .9)
  })
})

test('the own core cries out when it is hit hard, and its pulse is heard when it is about to fall', () => {
  const battle = field(), { played, hearing, live } = listen(battle), { core } = battle.sides[0]
  hearing(() => { live(.5); assert.ok(!played.some(p => p.name === 'alarm')); core.hp = core.max * .6; live(.5); assert.equal(played.filter(p => p.name === 'alarm').length, 1); core.hp = core.max * .2; live(3); assert.ok(played.filter(p => p.name === 'heart').length >= 2) })
})

test('the armies murmur while they fight, fall silent on pause, and muting lets go of everything', () => {
  const battle = field(), { sound, sources, mute, live } = listen(battle)
  clash(battle, 'trooper', 'stinger', 60); clash(battle, 'hammer', 'rhino', 12, 4)
  live(3)
  const band = Reflect.get(sound, 'band') as Orchestra<CueName>, beds = Reflect.get(band, 'beds') as Map<string, { gain: GainNode }>, level = () => [...beds.values()].map(bed => bed.gain.gain.value)
  assert.ok(sources.length > 6)
  assert.deepEqual([...beds.keys()].sort(), ['army0', 'army1', 'clash', 'place']); assert.ok(level().every(v => v > 0))
  sound.tick(1, false)
  assert.ok(level().every(v => v === 0))
  mute(); sound.tick(1, true)
  assert.equal(Reflect.get(sound, 'band'), null)
  assert.equal(beds.size, 0)
})

test('listening changes nothing in the battle', () => {
  const plain = field(), loud = field(), { live } = listen(loud)
  for (const b of [plain, loud]) clash(b, 'sniper', 'mantis', 30)
  live(8)
  for (let i = 0; i < 240; i++) { plain.step(); plain.fx.length = 0 }
  assert.deepEqual([...loud.crowd.hp.slice(0, loud.crowd.top)], [...plain.crowd.hp.slice(0, plain.crowd.top)])
  assert.equal(loud.time, plain.time)
})
