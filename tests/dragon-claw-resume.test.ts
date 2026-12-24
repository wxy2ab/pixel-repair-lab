import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../src/web/minigames/dragon-claw/engine'
import { Commander } from '../src/web/minigames/dragon-claw/commander'
import { freeBattle } from '../src/web/minigames/dragon-claw/levels'
import { buildById } from '../src/web/minigames/dragon-claw/content'
import { advance, startExpedition } from '../src/web/minigames/dragon-claw/expedition'
import { clock, Front } from '../games/dragon-claw/ledger'

test('the debrief counts a short-lived clash between chart samples, even after a save', () => {
  const front = new Front({
    free:{map:'bridges',side:1,band:'medium',mirror:false,twist:'none'},seed:8275,general:'blue-sky',
  },undefined,true)
  const b = front.battle
  const total = () => b.sides[0].count + b.sides[1].count
  let peak = total()
  while (b.time < 240 && b.winner === null) {
    front.general.update()
    front.aide.update()
    b.step()
    front.observe(b.fx)
    b.fx.length = 0
    peak = Math.max(peak,total())
  }
  const sampled = Math.max(total(),...front.trace.map(p=>p.counts[0]+p.counts[1]))
  assert.ok(peak >= 1000 && peak > sampled)
  assert.equal(front.peakHost,peak)
  const save = structuredClone(front.snapshot())
  assert.ok(save.kind === 'battle')
  assert.equal(new Front(save.order,save.snapshot).peakHost,peak)
  delete save.snapshot.peakHost
  assert.equal(new Front(save.order,save.snapshot).peakHost,sampled)
})

test('a convoy save preserves paid projects, production, active cooldowns, scouting and the pilot handoff', () => {
  const run = advance(startExpedition({seed:2026,side:0,terrain:'random',band:'medium',lanes:2}),0)
  const front = new Front({run,assisted:false})
  const b = front.battle
  assert.equal(b.sides[0].gold,420)
  const rear = b.slots[0].toSorted((a,b)=>a.x-b.x)[0].index
  assert.equal(b.build(0,rear,'smith'),null)
  assert.equal(b.build(0,0,'galers'),null)
  assert.equal(b.summon(0,'airdrop'),null)
  function tick(f:Front,count:number) {
    for (let i=0; i<count; i++) {
      f.general.update()
      if (f.piloted) f.aide.update()
      f.battle.step()
      f.observe(f.battle.fx)
    }
  }
  tick(front,420)
  const hall=b.slots[0][rear].struct!
  assert.equal(b.research(hall,'edge1'),null)
  assert.equal(b.research(hall,'edge2'),null)
  assert.equal(b.summon(0,'wolfpack'),null)
  tick(front,45)
  front.piloted=true
  const save=structuredClone(front.snapshot('manual-2'))
  assert.ok(save.kind==='battle')
  const loaded=new Front(save.order,save.snapshot)
  assert.ok(loaded.piloted && loaded.resumed && !loaded.assisted)
  assert.deepEqual(loaded.order,{run,assisted:false})
  assert.deepEqual(loaded.battle.slots[0][rear].struct?.queue.map(p=>[p.id,Math.round(p.left)]),[['edge1',13],['edge2',22]])
  assert.equal(loaded.battle.summon(0,'wolfpack'),'cooling')
  assert.equal(clock(142.999999999997),'2:23')
  tick(front,580)
  tick(loaded,580)
  assert.ok(loaded.battle.sides[0].done.has('edge2'))
  const original=front.snapshot(), resumed=loaded.snapshot()
  assert.ok(original.kind==='battle' && resumed.kind==='battle')
  assert.deepEqual(resumed.snapshot,original.snapshot)
})

for (const side of [0, 1] as const) test('structured save continues both AI orders, targets, clocks and damage for side ' + side, () => {
  const level = freeBattle({ side, map:'bridges', band:'medium', mirror:!!side, twist:'starfall' }, 92)
  const setup = (b:Battle) => [
    new Commander(b, side ? 0 : 1, { general:side ? 'blue-sky' : 'red-sky', grand:true, wit:.6, seed:92 }),
    new Commander(b, side, { steward:true, seed:109 }),
  ]
  const b = new Battle(level.config, 92), players = setup(b)
  const run = (game:Battle, ai:Commander[], n:number) => {
    for (let i = 0; i < n; i++) { ai[0].update(); ai[1].update(); game.step() }
  }
  run(b,players,1102)
  assert.ok(b.top && b.winner === null && b.time > 70)
  const snapshot = b.checkpoint(), states = structuredClone(players.map(a => a.state()))
  const loaded = Battle.resume(snapshot), restored = setup(loaded)
  restored.forEach((a,i) => a.restore(states[i]))
  for (const s of loaded.structs) if (s.def) {
    assert.equal(s.def,buildById.get(s.def.id))
    assert.equal(loaded.slots[s.side][s.slot].struct,s)
  }
  assert.ok(loaded.sides.every(s => s.done instanceof Set && s.core === loaded.structById(s.core.id)))
  run(b,players,612)
  run(loaded,restored,612)
  assert.deepEqual(restored.map(a => a.state()),players.map(a => a.state()))
  assert.deepEqual(loaded.checkpoint(), b.checkpoint())
  assert.equal(snapshot.state.ticks,1102)
})

test('visible projectiles never advance the simulation dice or a soldier’s attack clock', () => {
  const spec = freeBattle({ side:0, map:'bridges', band:'medium', mirror:false, twist:'none' }, 2026)
  const hidden = new Battle(spec.config, spec.seed)
  const drawn = new Battle(spec.config, spec.seed)
  drawn.drawing = true
  for (const game of [hidden, drawn]) {
    assert.equal(game.build(0,0,'galers'),null)
    assert.equal(game.build(1,0,'gunners'),null)
  }
  let shots = 0
  for (let i=0; i<740; i++) {
    hidden.step(); drawn.step()
    shots += drawn.fx.filter(e=>e.k === 'shot').length
    drawn.fx.length = 0
    assert.equal(drawn.top,hidden.top)
    assert.equal(drawn.front,hidden.front)
    assert.deepEqual(drawn.hp,hidden.hp)
  }
  assert.ok(shots > 10)
  assert.deepEqual(drawn.checkpoint(),hidden.checkpoint())
})
