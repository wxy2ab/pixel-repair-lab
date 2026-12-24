import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Commander } from '../src/web/minigames/dragon-claw/commander'
import { Battle, OVERRUN, SIEGE } from '../src/web/minigames/dragon-claw/engine'
import { freeBattle } from '../src/web/minigames/dragon-claw/levels'
import { W } from '../src/web/minigames/dragon-claw/maps'

function field(map: string) {
  const spec = freeBattle({side:0, band:'medium', map, twist:'none', mirror:false}, 8138)
  return new Battle(spec.config, spec.seed)
}
const officer = {general:'red-fort', wit:.6, seed:8138}
function train(b: Battle) {
  b.sides[0].gold = 1500
  assert.equal(b.upgrade(b.sides[0].core), null)
  for (const [i,id] of ['rams','talons','galers'].entries()) assert.equal(b.build(0,i,id), null)
}

test('split gates require two rams and eight supporting troops physically together, even before the stable', () => {
  for (const map of ['bridges','fork','pass']) {
    const b = field(map)
    train(b)
    const ai = new Commander(b,1,officer)
    const lanes = b.field.lanes, road = lanes.length - 1
    const y = lanes[road].way[0][1]
    b.sides[1].gold = b.sides[1].points = 0
    for (let i=0; i<2; i++) b.spawn('ram',0,39,y,0)
    for (let i=0; i<7; i++) b.spawn(i%2 ? 'galer' : 'talon',0,38,y,0)
    const last = b.spawn('talon',0,38,lanes[0].way[0][1],road)
    b.time = 5
    ai.update()
    assert.ok(!ai.state().screen)
    b.y[last] = y
    b.time = 9
    ai.update()
    if (map === 'pass') { assert.ok(!ai.state().screen); continue }
    assert.equal(ai.state().screen?.lane,road)
    assert.match(ai.reports.at(-1)!.text.zh,/步弩护车/)
    // The attackers can still split up before the guards commit.
    b.y[last] = lanes[0].way[0][1]
    b.time = 14
    ai.update()
    assert.equal(ai.state().screen,null)
    assert.equal(ai.state().recoveryUntil,undefined)
  }
})

test('opening a second yard cannot shake an existing escort screen, and a stable cannot keep it without a column', () => {
  const b = field('fork')
  train(b)
  const ai = new Commander(b,1,officer)
  b.sides[1].gold = 1000
  b.sides[1].points = 0
  for (let i=0;i<6;i++) {
    assert.equal(b.build(1,i,'wardens'),null)
    b.slots[1][i].struct!.lane = 0
  }
  b.sides[1].gold = 0
  const column = ['ram','ram',...Array<string>(8).fill('talon')].map(id=>b.spawn(id,0,40,23,1))
  b.time = 8
  ai.update()
  const initial = ai.state().screen!
  b.time = 12
  ai.update()
  assert.ok(ai.state().screen?.active)
  const lanes = (battle:Battle)=>battle.slots[1].slice(0,6).map(s=>s.struct!.lane)
  assert.deepEqual(lanes(b),[1,1,1,1,1,0])
  assert.equal(b.build(0,3,'rams'),null)
  b.time = 18
  ai.update()
  assert.ok(ai.state().screen?.active)
  assert.equal(b.build(0,4,'wolves'),null)
  b.time = initial.until-1
  ai.update()
  assert.ok(ai.state().screen!.until > initial.until)
  const copy = Battle.resume(b.checkpoint()), restored = new Commander(copy,1,officer)
  restored.restore(ai.state())
  for (const [battle,general] of [[b,ai],[copy,restored]] as const) {
    for (const i of column) battle.x[i]=10
    battle.time += 10
    general.update()
    assert.equal(general.state().screen,null)
    assert.deepEqual(lanes(battle),[0,0,0,0,0,0])
  }
  assert.deepEqual(ai.state(),restored.state())
  assert.deepEqual(b.checkpoint(),copy.checkpoint())
})

test('the counter-blockade spends real points and pays for its core before drawing treasury funds', () => {
  for (const points of [2,3,10]) {
    const b = field('bridges')
    train(b)
    const own = b.sides[1]
    own.points = points
    own.gold = b.upgradePrice(own.core)!
    const cost = own.gold
    assert.equal(b.summon(0,'blockade'),null)
    assert.equal(b.summon(0,'famine'),null)
    const ai = new Commander(b,1,officer)
    b.time = 1
    ai.update()
    assert.equal(b.sides[0].jamUntil > b.time, points >= 3)
    assert.equal(b.sides[0].starveUntil > b.time, points === 2)
    assert.equal(own.points, points === 10 ? 5 : 0)
    if (points === 10) {
      assert.equal(own.core.level,2)
      assert.equal(own.gold + own.stats.spent - cost, b.aidAmount(1,'treasury'))
      assert.ok(own.aidReady.treasury > b.time)
    } else {
      assert.equal(own.aidReady.treasury,undefined)
      assert.equal(own.gold + own.stats.spent, cost)
    }
  }
})

test('late pressure and live assault scouts can each double a hit, never stack or magnify core damage', () => {
  for (const side of [0,1] as const) {
    const b=field('bridges'), enemy=side ? 0 : 1
    for(const team of b.sides) team.gold = 1500
    for (const team of [0,1] as const) for(let i=0;i<2;i++)
      assert.equal(b.build(team,i,team?'wardens':'talons'),null)
    const camp=b.slots[enemy][0].struct!, core=b.sides[enemy].core
    const hit = (target:typeof camp) => {
      const hp=target.hp
      b['batter'](target,1)
      return hp-target.hp
    }
    const near=(x:number,y:number)=>assert.ok(Math.abs(x-y)<1e-8)
    const lead = W/2 + (side ? -1 : 1) * OVERRUN.lead
    b.time = OVERRUN.after - SIEGE.prepare
    assert.equal(b.besiege(side,0,0),null)
    const normal=hit(camp)
    b.front=lead
    near(hit(camp),normal)
    b.time=OVERRUN.after
    b.front=W/2
    const base=hit(camp), direct=hit(core)
    b.front=lead
    near(hit(camp),base*2)
    near(hit(core),direct)
    b.spawn(side?'magma':'colossus',side,42,b.field.lanes[0].way[0][1],0)
    b['spot'](side)
    assert.ok(b.assault(side)?.spotted)
    near(hit(camp),base*2)
    b.front=W/2
    near(hit(camp),base*2)
    near(hit(core),direct)
    b.sides[side].jamUntil=b.time+1
    near(hit(camp),base)
    b.front=W-lead
    near(hit(camp),base)
  }
})
