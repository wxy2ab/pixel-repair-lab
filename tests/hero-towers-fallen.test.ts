// The dead: their colours go, the ground presses them flat, and a rough grey trace lies there for five seconds.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import * as THREE from 'three'
import { JointBatch } from '../src/web/minigames/hero-towers/batches'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { deathStyle, deathStyleOf, Fallen, NO_BLOW, traceLength, traceOf, TRACES, type Remains, type Trace } from '../src/web/minigames/hero-towers/fallen'
import type { Effects } from '../src/web/minigames/hero-towers/fx'
import { ModelLibrary, type Shapes } from '../src/web/minigames/hero-towers/models'
import { bridgeFrame, clearOfParapets } from '../src/web/minigames/hero-towers/roads'
import type { SoldierModel } from '../src/web/minigames/hero-towers/types'

const shapes = JSON.parse(readFileSync(new URL('../src/web/minigames/hero-towers/sculpts.generated.json', import.meta.url), 'utf8')) as Shapes
const lib = new ModelLibrary(shapes), DT = 1 / 30

/** A field of the dead without a screen. `rings` counts what the water shows. */
function field(more: { wet?: (p: { x: number; z: number }) => { glint: string; shallow: string } | null; beside?: (p: { x: number; z: number }, r: number) => { x: number; z: number } } = {}) {
  const seen = { rings: 0 }, none = () => {}, vfx = { skirt: none, play: none, quake: none }
  const fx = { reduced: false, ring: () => { seen.rings++ }, burst: none, particle: none, vfx } as unknown as Effects
  const world = new THREE.Group(), fallen = new Fallen(fx, world, none, trace => lib.get('remains', trace).solid, more.wet, more.beside)
  /** Every trace that is drawn now, with its place. */
  const traces = () => {
    const out: { m: THREE.Matrix4; color: THREE.Color }[] = []
    for (const mesh of world.children as THREE.InstancedMesh[]) {
      if (mesh.renderOrder !== -1) continue
      assert.equal(mesh.visible, mesh.count > 0, 'an empty batch costs nothing')
      for (let i = 0; i < mesh.count; i++) { const m = new THREE.Matrix4(), color = new THREE.Color(); mesh.getMatrixAt(i, m); mesh.getColorAt(i, color); out.push({ m, color }) }
    }
    return out
  }
  return { fallen, seen, traces, white: () => new THREE.Color(1, 1, 1) }
}
const man = (more: Partial<Remains> = {}): Remains => ({
  model: 'pikeling', joint: '', x: 0, y: 0, z: 0, heading: 0, scale: 1.35, flying: false, body: null, style: 'topple', blow: NO_BLOW, char: false, cold: false, h: 1.35, thick: .25, long: 1.1, light: 1, ...more,
})

test('whoever leaves a body leaves the trace of one like his, and spirits and flames leave none', () => {
  const used = new Set<Trace>()
  for (const def of Object.values(ENEMIES)) {
    const style = deathStyle(def), trace = traceOf(def.model, style, !!def.boss)
    assert.equal(trace === null, style === 'fade' || style === 'burst', `${def.model} ${style}`)
    if (trace) used.add(trace)
  }
  const own: Record<SoldierModel, Trace> = { footman: 'person', skeleton: 'bones', cavalry: 'beast', elf: 'person', treant: 'rubble', wolf: 'beast', bear: 'beast', angel: 'wings', golem: 'rubble', hydra: 'beast', whitetiger: 'beast' }
  for (const [model, trace] of Object.entries(own)) assert.equal(traceOf(model, deathStyleOf(model, false, false)), trace, model)
  // Half of the people lie curled up.
  assert.deepEqual([...used, 'curled'].sort(), [...TRACES].sort())
  assert.ok(traceLength(1.1, .8) > .75 && traceLength(1.1, .8) < 1, 'a runt is still seen')
  assert.ok(traceLength(6, 6) <= 2.2, 'a giant does not cover the road')
  assert.equal(traceLength(3.2, 1.4), traceLength(2.35, 1.4), 'stilts make nobody longer')
})

test('the traces are grey, rough and low: a third of a body above the road, and nothing upright', () => {
  assert.deepEqual(Object.keys(shapes.remains).sort(), [...TRACES].sort())
  for (const [trace, pieces] of Object.entries(shapes.remains)) {
    let low = 9, high = -9, back = 9, front = -9, faces = 0
    for (const p of pieces) {
      const rgb = [p.color >> 16, p.color >> 8 & 255, p.color & 255], top = Math.max(...rgb)
      assert.ok(top - Math.min(...rgb) < .06 * top && !(p.glow! > .05), `${trace} has a colour`)
      faces += p.faces.length / 3
      for (let i = 0; i < p.xyz.length; i += 3) {
        low = Math.min(low, p.xyz[i + 1]); high = Math.max(high, p.xyz[i + 1]); back = Math.min(back, p.xyz[i + 2]); front = Math.max(front, p.xyz[i + 2])
      }
    }
    assert.ok(high <= .21, `${trace} rises ${high}`)
    assert.ok(low <= -.09, `${trace} has no foot in the ground`)
    assert.ok(front - back > .75 && front - back < 1.25, `${trace} is ${front - back} long`)
    assert.ok(faces <= 260, `${trace} has ${faces} faces`)
  }
})

test('a body keeps its colours for a tenth of a second, nothing it held stands up, and its trace lies there for five seconds', () => {
  const { fallen, traces, white } = field(), up = new THREE.Vector3(), seen: { t: number; grey: boolean; pike: number }[] = []
  // The blow comes from the front, so that the pike he levelled points to the sky when he lies on his back.
  fallen.add(man({ blow: { dx: 0, dz: -1, force: .2, blast: false } }))
  let first = 0, last = 0
  for (let i = 1; i <= 8 * 30; i++) {
    const t = i * DT
    fallen.draw(DT, (_b, m, _c, _w, grey) => {
      const e = m.elements
      seen.push({ t, grey, pike: Math.abs(up.set(e[8], e[9], e[10]).y) / 1.35 })
    }, white)
    const now = traces()
    assert.ok(now.length <= 1)
    if (!now.length) continue
    first ||= t; last = t
    const e = now[0].m.elements
    assert.ok(Math.abs(e[1]) + Math.abs(e[9]) < 1e-6, 'it lies level')
    assert.ok(Math.abs(now[0].color.r - now[0].color.g) < .01 && Math.abs(now[0].color.b - now[0].color.g) < .01)
  }
  assert.ok(seen.filter(o => !o.grey).every(o => o.t < .11) && seen.some(o => !o.grey), 'the flash of the blow')
  const lands = .44
  assert.ok(seen.filter(o => o.t > lands).every(o => o.pike < .35), 'the pike is pressed down as he lands')
  assert.ok(seen.at(-1)!.pike < .08 && seen.at(-1)!.t < 1, 'and the ground has taken the body soon after')
  assert.ok(first < .65, `the trace is out at ${first}`)
  assert.ok(last - first > 5.5 && last - first < 6.6, `it is seen for ${last - first} s`)
  assert.equal(fallen.falling + fallen.lying, 0)
})

test('the trace lies where the body fell, with its head to the same side', () => {
  for (const [dx, dz] of [[1, 0], [0, 1], [-.6, .8]]) {
    const { fallen, traces, white } = field()
    fallen.add(man({ x: 5, z: 7, blow: { dx, dz, force: .2, blast: false } }))
    for (let i = 0; i < 40; i++) fallen.draw(DT, () => {}, white)
    const { m } = traces()[0], e = m.elements, size = Math.hypot(e[8], e[10])
    assert.ok(Math.hypot(e[12] - 5 - dx * 1.35 / 2, e[14] - 7 - dz * 1.35 / 2) < .05, 'half a body away from his feet')
    // Heads lie towards the front of the model.
    assert.ok((e[8] * dx + e[10] * dz) / size > .95, 'the head points away from the blow')
  }
})

test('a heap never grows: three on one spot, a few hundred on the whole field', () => {
  const pile = field()
  for (let i = 0; i < 14; i++) { pile.fallen.add(man({ blow: { dx: 1, dz: 0, force: .2, blast: false } })); for (let k = 0; k < 4; k++) pile.fallen.draw(DT, () => {}, pile.white) }
  for (let i = 0; i < 60; i++) pile.fallen.draw(DT, () => {}, pile.white)
  assert.equal(pile.fallen.lying, 3)
  const wide = field()
  for (let i = 0; i < 400; i++) wide.fallen.add(man({ x: i % 20 * 3, z: Math.floor(i / 20) * 3 }))
  for (let i = 0; i < 75; i++) wide.fallen.draw(DT, () => {}, wide.white)
  assert.equal(wide.fallen.lying, 240)
})

test('nothing lies on water or in the footing of a tower, and whoever is woken takes his trace along', () => {
  const pond = field({ wet: () => ({ glint: '#fff', shallow: '#8cf' }) })
  pond.fallen.add(man())
  for (let i = 0; i < 40; i++) pond.fallen.draw(DT, () => {}, pond.white)
  assert.deepEqual([pond.fallen.lying, pond.fallen.falling, pond.seen.rings], [0, 0, 1])
  const pad = field({ beside: (p, r) => ({ x: p.x + 2 + r, z: p.z }) })
  pad.fallen.add(man({ blow: { dx: 0, dz: 1, force: .2, blast: false } }))
  for (let i = 0; i < 40; i++) pad.fallen.draw(DT, () => {}, pad.white)
  assert.ok(pad.traces()[0].m.elements[12] > 2)
  pad.fallen.rouse(9, 9)
  assert.equal(pad.fallen.lying, 1)
  pad.fallen.rouse(0, 0)
  assert.equal(pad.fallen.lying, 0)
  // Also while the ground is still taking the body.
  const quick = field()
  quick.fallen.add(man())
  for (let i = 0; i < 20; i++) quick.fallen.draw(DT, () => {}, quick.white)
  assert.deepEqual([quick.fallen.falling, quick.fallen.lying], [1, 1])
  quick.fallen.rouse(0, 0)
  assert.deepEqual([quick.fallen.falling, quick.fallen.lying], [0, 0])
})

test('whoever falls onto the wall of a bridge lies on its planks, and whoever goes over it beside it', () => {
  for (const rot of [0, .7, -2]) {
    const bridge = { x: 12, z: 9, rot, length: 3.4 }, inner = 1.6, at = (along: number, side: number) =>
      ({ x: 12 + along * Math.sin(rot) + side * Math.cos(rot), z: 9 + along * Math.cos(rot) - side * Math.sin(rot) })
    const lands = (along: number, side: number) => { const f = bridgeFrame(bridge, clearOfParapets(bridge, inner, at(along, side), .4)); return [f.along, f.side].map(v => Math.round(v * 100) / 100 + 0) }
    // The wall stands from 1.6 to 1.9 m beside the axis.
    assert.deepEqual(lands(.5, 1.7), [.5, 1.14])
    assert.deepEqual(lands(-.5, -1.3), [-.5, 1.14])
    assert.deepEqual(lands(0, 1.8), [0, 2.34])
    for (const [along, side] of [[0, 0], [1, .9], [0, 2.6], [2.4, 1.7]]) assert.deepEqual(lands(along, side), [along, side], 'nothing in the way')
  }
})

test('the grey twin of a body has its shape but none of its colours, and its lights are out', () => {
  const world = new THREE.Group(), { solid } = lib.get('shaman'), glow = solid!.clone()
  const batch = new JointBatch([solid, glow], [new THREE.MeshLambertMaterial(), new THREE.MeshBasicMaterial()], world)
  assert.equal(world.children.length, 2, 'nobody has died yet')
  const grey = batch.ashes
  assert.equal(batch.ashes, grey)
  const [, , body, lamp] = world.children as THREE.InstancedMesh[], color = body.geometry.getAttribute('color'), was = solid!.getAttribute('color')
  assert.equal(body.geometry.getAttribute('position'), solid!.getAttribute('position'))
  let lively = 0
  for (let i = 0; i < color.count; i++) {
    assert.ok(color.getX(i) === color.getY(i) && color.getY(i) === color.getZ(i))
    lively = Math.max(lively, Math.abs(was.getX(i) - was.getY(i)))
  }
  assert.ok(lively > .1, 'a shaman is colourful')
  assert.ok(lamp.geometry.getAttribute('color').getX(0) < .1)
  batch.begin(); grey.push(new THREE.Matrix4(), new THREE.Color()); batch.end()
  assert.deepEqual(world.children.map(o => o.visible), [false, false, true, true])
  batch.dispose()
  assert.equal(world.children.length, 0)
})
