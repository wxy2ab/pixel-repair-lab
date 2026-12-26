// What is left of the fallen: how they come to rest, sink in, turn grey and fade away, and who has to go first when there are too many.
import assert from 'node:assert/strict'
import test from 'node:test'
import { Fallen, lengthOf, LIE, restOf, SINK, traceOf, TRACES } from '../src/web/minigames/horde-rush/fallen'
import type { Shapes } from '../src/web/minigames/horde-rush/models'
import shapes from '../src/web/minigames/horde-rush/sculpts.generated.json'
import type { UnitKind } from '../src/web/minigames/horde-rush/types'
import { UNITS } from '../src/web/minigames/horde-rush/units'

const KINDS = Object.keys(UNITS) as UnitKind[], blow = (kind: UnitKind, x = 0) => ({ x, y: UNITS[kind].y ?? 0, z: 0, a: 1, vx: 4, vz: 2 })
const lapse = (f: Fallen, seconds: number, hear?: () => void) => { for (let i = 0; i < seconds * 60; i++) f.step(1 / 60, { thud: hear }) }

test('whoever falls comes to rest on the ground, whatever struck him down', () => {
  for (const kind of KINDS) for (const [how, flung] of [[0, false], [1, true], [2, false], [3, true]] as const) {
    const f = new Fallen()
    f.add(kind, 0, blow(kind), how, flung)
    const [o] = f.list
    lapse(f, 4)
    if (!f.list.length) { assert.ok(kind === 'bomber' || kind === 'balloon', `nothing is left of a ${kind}`); continue }
    assert.ok(o.still && o.down && o.y === 0, `${kind}, ${how}: ${JSON.stringify(o)}`)
    const { roll } = restOf(kind), lean = Math.abs(Math.sin(o.turn))
    assert.ok(roll === undefined ? lean > .99 : Math.abs(lean - Math.sin(roll)) < .01, `${kind}, ${how}: it leans ${o.turn.toFixed(2)}`)
    assert.ok(Math.hypot(o.x, o.z) < 14, `${kind}, ${how}: it was thrown ${Math.hypot(o.x, o.z).toFixed(1)} m`)
  }
})

test('the ground takes in whoever lies there, until a third of a rough trace shows, smaller than the one who fell', () => {
  for (const kind of KINDS) for (const flung of [false, true]) {
    const f = new Fallen()
    f.add(kind, 0, blow(kind), flung ? 1 : 0, flung)
    const [o] = f.list, size = Math.max(UNITS[kind].height, 2.2 * UNITS[kind].r)
    let was = 0
    for (let i = 0; i < 240 && f.list.length; i++) {
      f.step(1 / 60)
      if (!o.down || o.turn !== o.goal) assert.equal(o.sunk, 0, `${kind} falls in one piece`)
      assert.ok(o.sunk >= was && o.sunk - was < .04, `${kind} goes down little by little`)
      was = o.sunk
    }
    if (!f.list.length) continue
    assert.equal(o.sunk, 1, kind)
    const whole = SINK.tall * o.long
    assert.ok(Math.abs(whole - Fallen.bury(o) - whole / 3) < 1e-9, `a third of a ${kind} shows`)
    assert.ok(o.long < size * .9 && whole / 3 < size * .16, `what is left of a ${kind} is ${o.long.toFixed(2)} m long`)
    lapse(f, o.life - o.t - .1)
    assert.ok(Fallen.bury(o) > whole * .8, 'at the end it sinks away')
  }
  // The bigger they were, the more of them is gone.
  for (const [small, big] of [['grunt', 'knight'], ['knight', 'ogre'], ['ogre', 'golem'], ['golem', 'titan']] as const) assert.ok(lengthOf(small) < lengthOf(big) && lengthOf(small) / UNITS[small].height > lengthOf(big) / UNITS[big].height)
})

test('the traces are rough shapes of a few faces that lie on the ground, not models of soldiers', () => {
  const faces = (model: string, joints: readonly string[]) => joints.flatMap(j => (shapes as Shapes)[model][j]).reduce((n, p) => n + p.faces.length / 3, 0)
  for (const [trace, joints] of Object.entries(TRACES)) {
    const at = [0, 1, 2].map(k => joints.filter(j => j !== 'blade').flatMap(j => (shapes as Shapes).remains[j]).flatMap(p => p.xyz.filter((_, i) => i % 3 === k)))
    const [wide, tall, long] = at.map(v => Math.max(...v) - Math.min(...v))
    assert.ok(Math.min(...at[1]) > -.1 && Math.abs(Math.max(...at[1]) - SINK.tall) < .1, `${trace} reaches up to ${Math.max(...at[1]).toFixed(2)}`)
    assert.ok(wide < 1.25 && long < 1.35 && tall < .62, `${trace}: ${[wide, long, tall].map(v => v.toFixed(2))}`)
    assert.ok(faces('remains', joints) <= 260, `${trace}: ${faces('remains', joints)} faces`)
  }
  for (const kind of KINDS) assert.ok(faces('remains', TRACES[traceOf(kind)]) < faces(kind, Object.keys((shapes as Shapes)[kind]).filter(j => !/[2-5]$/.test(j))) * .8, kind)
})

test('whoever comes down in the water goes under, and nothing is left', () => {
  for (const kind of ['grunt', 'eagle', 'drake'] as const) {
    const f = new Fallen()
    let asked = 0
    f.add(kind, 0, blow(kind), 1, true)
    const [o] = f.list
    for (let i = 0; i < 60 * 3; i++) f.step(1 / 60, { drowns: () => { asked++; return true }, thud: () => assert.fail('nobody hears it hit the ground') })
    assert.ok(asked === 1 && o.wet && !f.list.length, `${kind} was asked for ${asked} times`)
  }
})

test('whoever falls into a pit ends up inside it, lying flat, the last on top of the first', () => {
  const f = new Fallen(), pit = { x: 3, z: -2, r: 2.1 }
  for (let i = 0; i < 60; i++) {
    const turn = i * .37, x = pit.x + Math.cos(turn) * 2, z = pit.z + Math.sin(turn) * 2
    f.add(KINDS[i % 2 ? KINDS.indexOf('grunt') : KINDS.indexOf('rider')], 0, { x, y: 0, z, a: turn + Math.PI, vx: 0, vz: 0 }, 4, false, { ...pit, floor: -.05 - 1.1 * (1 - i / 60) })
    lapse(f, .05)
  }
  lapse(f, 2)
  assert.equal(f.list.length, 60)
  f.list.forEach((o, i) => {
    assert.ok(o.still && o.down && Math.abs(o.y + .05 + 1.1 * (1 - i / 60)) < 1e-9, `number ${i} lies at ${o.y.toFixed(2)}`)
    assert.ok(Math.abs(Math.sin(o.turn)) > .99 && Fallen.tilt(o) > 50, 'on one side, so that no spear stands up')
    assert.ok(Math.hypot(o.x - pit.x, o.z - pit.z) < pit.r + .1, `number ${i} lies ${Math.hypot(o.x - pit.x, o.z - pit.z).toFixed(1)} m from the middle`)
  })
  // They do not all lie where they stepped in.
  assert.ok(f.list.filter(o => Math.hypot(o.x - pit.x, o.z - pit.z) < 1.4).length > 12)
})

test('the fallen turn grey, lie there for a while and slowly fade away, giants too: ten seconds in all', () => {
  for (const kind of ['grunt', 'footman', 'knight', 'ogre', 'titan', 'ram', 'bat', 'drake'] as const) {
    const f = new Fallen()
    f.add(kind, 0, blow(kind), 0, false)
    const [o] = f.list
    assert.equal(Fallen.gone(o), 0, 'at first in all their colours')
    lapse(f, LIE.pale + .4)
    assert.equal(Fallen.gone(o), 1, `${kind} is grey`)
    lapse(f, o.life - LIE.fade - o.t - .05)
    assert.equal(Fallen.gone(o), 1, `${kind} is still all there`)
    let last = 1, steps = 0
    while (f.list.length) { f.step(1 / 60); const now = Fallen.gone(o); assert.ok(now >= last && now - last < .02, `${kind} goes little by little`); last = now; steps++ }
    assert.ok(last > 1.98 && steps / 60 > 3, `${kind} takes ${(steps / 60).toFixed(1)} s to fade`)
    assert.ok(o.t > 9 && o.t < 11, `${kind} is gone after ${o.t.toFixed(1)} s`)
  }
})

test('when there are too many of them the oldest go first, and none of them vanishes at one stroke', () => {
  const f = new Fallen()
  f.most = 100
  for (let i = 0; i < 100; i++) f.add('grunt', 0, blow('grunt', i), 0, false)
  lapse(f, 3)
  assert.equal(f.list.length, 100)
  for (let i = 100; i < 130; i++) f.add('grunt', 0, blow('grunt', i), 0, false)
  const before = [...f.list]
  lapse(f, .1)
  assert.equal(f.list.length, 130, 'they fade first')
  assert.ok(before.slice(0, 30).every(o => Fallen.gone(o) > 1) && before.slice(30).every(o => Fallen.gone(o) <= 1), 'the oldest')
  lapse(f, LIE.fade + .1)
  assert.ok(before.slice(0, 30).every(o => !f.list.includes(o)) && before.slice(100).every(o => f.list.includes(o)))
  // In the worst crush whoever falls now is hardly seen, but the number stays within bounds.
  for (let k = 0; k < 400; k++) { for (let i = 0; i < 5; i++) f.add('grunt', 0, blow('grunt'), 0, false); f.step(1 / 60); assert.ok(f.list.length < 300, String(f.list.length)) }
})

test('a giant shakes the ground once, when it hits it', () => {
  for (const kind of KINDS.filter(k => UNITS[k].big)) for (const flung of [false, true]) {
    const f = new Fallen()
    let thuds = 0
    f.add(kind, 0, blow(kind), flung ? 1 : 0, flung)
    lapse(f, 5, () => thuds++)
    assert.equal(thuds, 1, `${kind}${flung ? ', flung' : ''}`)
  }
})
