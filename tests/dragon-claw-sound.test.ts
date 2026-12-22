import assert from 'node:assert/strict'
import test from 'node:test'
import { AIDS, BASTION_WEAPON, BUILDS, RESORTS, SKILLS } from '../src/web/minigames/dragon-claw/content'
import { Battle, type Fx, type FxKind } from '../src/web/minigames/dragon-claw/engine'
import { getLevel } from '../src/web/minigames/dragon-claw/levels'
import { cueFor, CUES, Orchestra, placeOn, Soundscape, type CueName } from '../src/web/minigames/dragon-claw/sound'

const event = (k: FxKind, more: Partial<Fx> = {}): Fx => ({ k, x: 40, y: 20, side: 0, a: 0, b: 0, id: '', n: 0, ...more })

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
  return { audio: audio as unknown as AudioContext, output: node() as unknown as GainNode, sources }
}
function listen(battle: Battle, side = 0) {
  const { audio, output, sources } = desk(), played: CueName[] = []
  let on = true
  const sound = new Soundscape(battle, side, (x, y) => placeOn(x, y, 84, 46), () => on ? { audio, output } : null)
  const play = Orchestra.prototype.play
  return { sound, played, sources, mute: () => { on = false }, hearing(run: () => void) {
    Orchestra.prototype.play = function (name, ...more) { const ok = play.call(this, name, ...more); if (ok) played.push(name); return ok }
    try { run() } finally { Orchestra.prototype.play = play }
  } }
}
const field = (level = 30) => { const battle = new Battle(getLevel(level)!.config, 5); battle.drawing = true; return battle }

test('every weapon sets out and lands with a sound of its own', () => {
  const looks = new Set([...BUILDS.flatMap(b => b.weapon ? [b.weapon.look] : []), ...BASTION_WEAPON.map(w => w.look)])
  assert.ok(looks.size >= 12)
  const heard = [...looks].flatMap(id => [cueFor(event('launch', { id }), 0), cueFor(event('impact', { id }), 0)])
  assert.ok(heard.every(Boolean))
  assert.equal(new Set(heard).size, heard.length)
})

test('skills, summons, last resorts and collapses are all heard, from either side', () => {
  const heard = (e: Fx) => { const name = cueFor(e, 0); assert.ok(name, e.k + ' ' + e.id); return name }
  for (const { id, side } of SKILLS) heard(event('cast', { id, side }))
  for (const { id, side } of AIDS) heard(event('aid', { id, side }))
  for (const { id, side } of RESORTS) heard(event('resort', { id, side }))
  assert.notEqual(heard(event('resort', { id: 'wrath', side: 0 })), heard(event('resort', { id: 'doomsday', side: 1 })))
  assert.equal(heard(event('raze', { id: 'core', side: 1 })), 'corefall')
  assert.equal(heard(event('raze', { id: 'gate', side: 1 })), 'gate')
  assert.notEqual(heard(event('turret', { side: 0 })), heard(event('turret', { side: 1 })))
})

test('the player hears the own yard and not the enemy builders', () => {
  for (const k of ['build', 'upgrade', 'mend', 'research', 'bastion', 'relief', 'gold'] as const) {
    assert.ok(cueFor(event(k, { side: 1 }), 1), k)
    assert.equal(cueFor(event(k, { side: 1 }), 0), null, k)
  }
})

test('no layer reaches zero or runs on for ever', () => {
  for (const [name, { layers }] of Object.entries(CUES)) {
    assert.ok(layers.length, name)
    for (const l of layers) assert.ok(l.from > 0 && l.to > 0 && l.g > 0 && l.g <= .35 && l.s > 0 && l.at >= 0 && l.at + l.s < 5, name)
  }
})

test('left is left, and what lies outside a zoomed view is further away', () => {
  assert.ok(placeOn(0, 50, 100, 100).pan < -.5 && placeOn(100, 50, 100, 100).pan > .5)
  assert.deepEqual(placeOn(50, 50, 100, 100), { pan: 0, gain: 1 })
  assert.ok(placeOn(-100, 50, 100, 100).gain < .5)
  assert.ok(Math.abs(placeOn(-900, 50, 100, 100).pan) <= .65)
})

test('hundreds of shots and deaths become one volley and one fall, and never crowd out a disaster', t => {
  t.mock.method(Math, 'random', () => .5)
  const { sound, played, sources, hearing } = listen(field())
  hearing(() => {
    sound.hear([...Array.from({ length: 400 }, () => event('shot')), ...Array.from({ length: 200 }, () => event('die')), ...Array.from({ length: 60 }, (_, i) => event('blast', { a: 2, x: i }))])
    assert.deepEqual([...played].sort(), ['arrows', 'blast', 'fall'])
    assert.ok(sources.length < 30)
    // Even with the desk full of lesser things.
    for (let i = 0; i < 20; i++) sound.hear([event('impact', { id: 'loong' }), event('impact', { id: 'meteor' }), event('impact', { id: 'black' })])
    sound.hear([event('raze', { id: 'core', side: 1 })])
    assert.equal(played.at(-1), 'corefall')
    assert.ok(sources.length < 170)
  })
})

test('the murmur follows the melee, falls silent on pause, and muting lets go of everything', () => {
  const battle = field(), { sound, sources, mute } = listen(battle)
  for (let i = 0; i < 30; i++) { battle.spawn('talon', 0, 42, 20 + i * .2, -1, 1); battle.spawn('warden', 1, 42.6, 20 + i * .2, -1, 1) }
  for (let i = 0; i < 30; i++) battle.step()
  assert.ok(battle.fighting.some(Boolean))
  sound.tick(1, true)
  const band = Reflect.get(sound, 'band') as Orchestra, level = () => (Reflect.get(band, 'crowd') as { gain: GainNode }).gain.gain.value
  assert.ok(sources.length >= 3 && level() > 0)
  sound.tick(1, false)
  assert.equal(level(), 0)
  mute(); sound.tick(1, true)
  assert.equal(Reflect.get(sound, 'band'), null)
  assert.equal(Reflect.get(band, 'crowd'), null)
})

test('listening changes nothing in the battle', () => {
  const plain = field(), loud = field(), { sound } = listen(loud)
  for (const b of [plain, loud]) for (let i = 0; i < 20; i++) { b.spawn('talon', 0, 40, 20 + i * .3, -1, 1); b.spawn('warden', 1, 44, 20 + i * .3, -1, 1) }
  for (let i = 0; i < 240; i++) { plain.step(); loud.step(); sound.hear(loud.fx); sound.tick(.066, true); plain.fx.length = loud.fx.length = 0 }
  assert.deepEqual([...loud.hp.slice(0, loud.top)], [...plain.hp.slice(0, plain.top)])
  assert.equal(loud.time, plain.time)
})
