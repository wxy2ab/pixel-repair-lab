import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { type InstancedBufferGeometry, type Mesh, Scene } from 'three'
import { openVault, pinPosition, pullPin, runVaultReference, stepVault, vaultHz, type PinRescueLevel } from '../src/shared/pinRescue'
import { createPinEffects, type PinCue } from '../src/web/pinRescueFx'
import { createPinParticles } from '../src/web/pinRescueVfx'

const vaults = readdirSync('levels').filter(file => file.includes('-pin-rescue-')).sort()
  .map(file => (JSON.parse(readFileSync('levels/' + file, 'utf8')) as PinRescueLevel).pinRescue)

test('all vaults including mirrored chutes emit at their real pins and contacts without changing the reference run', () => {
  for (const config of vaults) {
    const v = openVault(config), effects = createPinEffects(v)
    const cues: PinCue[] = [], contacts: string[] = []
    while (v.status === 'playing') {
      const id = config.solution[v.tick / (vaultHz * 2)]
      if (id && pullPin(v, id)) effects.pull(id)
      stepVault(v, (kind, x, y) => {
        contacts.push(kind)
        effects.contact(kind, x, y)
      })
      effects.advance(true, cue => {
        cues.push(cue)
        if (cue.kind === 'quench') assert.ok(v.drops.some(d => d.kind === 'stone' && d.x === cue.x && d.y === cue.y))
        if (cue.kind === 'ready') assert.equal(v.cooled, config.lava)
        if (cue.kind === 'win') assert.equal(v.status, 'won')
      })
    }
    assert.deepEqual(v, runVaultReference(config))
    assert.deepEqual(cues.filter(c => c.kind === 'pull').map(({ x, y }) => ({ x, y })),
      config.solution.map(id => pinPosition(id, config.mirrored)))
    assert.equal(contacts.filter(k => k === 'quench').length, config.lava)
    assert.equal(contacts.filter(k => k === 'deposit').length, config.gold)
    assert.equal(cues.filter(c => c.kind === 'ready').length, 1)
    assert.equal(cues.filter(c => c.kind === 'win').length, 1)
    assert.ok(cues.some(c => c.kind === 'quench'))
    assert.ok(cues.every(c => c.kind !== 'melt'))
    const final = structuredClone(v)
    for (let tick = 0; tick < vaultHz; tick++) effects.advance(false, () => assert.fail('replayed a contact'))
    assert.equal(effects.advance(false), false)
    assert.deepEqual(v, final)
  }
})

test('a closed lower pin stops the gold trail, then only the real melt point flashes', () => {
  const v = openVault(vaults.at(-1)!), effects = createPinEffects(v)
  const cues: PinCue[] = []
  function step() {
    stepVault(v, effects.contact)
    effects.advance(true, cue => cues.push(cue))
  }
  pullPin(v, 'gold')
  for (let i = 0; i < vaultHz * 2; i++) step()
  const gold = effects.flows.find(f => f.material === 'gold')!
  assert.ok(gold.row.every(r => !r.path.length))
  assert.equal(cues.filter(c => c.kind === 'splash' && c.material === 'gold').length, 1)
  assert.ok(cues.every(c => c.y < pinPosition('gold-stop', false).y))
  pullPin(v, 'gold-stop')
  while (v.status === 'playing') step()
  const melt = cues.filter(c => c.kind === 'melt')
  assert.equal(melt.length, 1)
  assert.ok(v.drops.some(d => d.kind === 'gold' && melt[0].x === d.x && melt[0].y === d.y))
  assert.ok(cues.every(c => !['deposit', 'win', 'ready'].includes(c.kind)))
})

test('waiting lava sheds embers and melts a coin before it reaches the collector', () => {
  const v = openVault(vaults[0]), effects = createPinEffects(v)
  const cues: PinCue[] = []
  pullPin(v, 'lava')
  while (v.status === 'playing') {
    if (v.tick === 2 * vaultHz) pullPin(v, 'gold')
    stepVault(v, effects.contact)
    effects.advance(true, cue => cues.push(cue))
  }
  assert.ok(cues.some(c => c.kind === 'ember' && c.y === 340))
  const melt = cues.find(c => c.kind === 'melt')!
  assert.ok(melt.y < 376)
  assert.ok(v.drops.some(d => d.kind === 'lava' && Math.hypot(d.x - melt.x, d.y - melt.y) < 15))
  assert.equal(v.delivered, 0)
})

test('GameFactory handles a dense release, drains after the verdict, clears on restart and detaches on exit', () => {
  const v = openVault(vaults.at(-1)!), effects = createPinEffects(v)
  const scene = new Scene(), particles = createPinParticles()
  scene.add(particles.container)
  const batches = particles.container.children.map(child => (child as Mesh<InstancedBufferGeometry>).geometry)
  const live = () => batches.reduce((n, g) => n + g.instanceCount, 0)
  for (const id of v.config.pins) if (pullPin(v, id)) effects.pull(id)
  let peak = 0
  for (let i = 0; i < vaultHz * 2; i++) {
    const playing = v.status === 'playing'
    if (playing) stepVault(v, effects.contact)
    effects.advance(playing, particles.emit)
    particles.advance()
    peak = Math.max(peak, live())
  }
  assert.ok(peak > 0 && Number.isFinite(peak))
  assert.equal(live(), 0)
  particles.emit({ kind: 'flow', x: 75, y: 127, material: 'water' })
  assert.ok(particles.advance())
  assert.ok(live() > 0)
  particles.clear()
  assert.equal(live(), 0)
  assert.equal(particles.advance(), false)
  particles.dispose()
  assert.equal(scene.children.length, 0)
  assert.equal(particles.container.children.length, 0)
})
