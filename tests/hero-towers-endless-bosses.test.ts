import assert from 'node:assert/strict'
import test from 'node:test'
import { BOSSES } from '../src/web/minigames/hero-towers/bosses'
import type { BossEvent } from '../src/web/minigames/hero-towers/bossDuels'
import { CheckpointEngine, isCheckpoint, restoreCheckpoint, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel, endlessWave } from '../src/web/minigames/hero-towers/endless'
import { Engine, STEP, type Enemy } from '../src/web/minigames/hero-towers/engine'
import { BossEntrance } from '../src/web/minigames/hero-towers/motion'

const options = {seed:719,lanes:1,biome:'meadow'} as const
const events = (e: Engine) => e.drainEvents().filter((ev): ev is BossEvent => ev.t === 'duel')
const steps = (e: Engine, time: number) => {
  for (let i = 0; i < Math.ceil(time/STEP); i++) {
    e.step()
    assert.ok(e.enemies.filter(x => x.duel?.cast).length <= 1)
  }
}
const fight = (wave: number, lanes: 1 | 4 = 1) => {
  const e = new Engine(endlessLevel({...options,lanes}))
  e.wave = wave - 1
  const preview = e.upcoming()!.encounter!
  assert.ok(e.callWave())
  steps(e,3.25)
  const team = e.enemies.filter(o => o.duel)
  assert.deepEqual(team.map(o => o.kind),preview.members.map(m => m.kind))
  assert.ok(team.every(o => o.duel?.bond?.wave === wave))
  return {e, preview, team}
}
const lethal = (e: Engine, o: Enemy) => e.damage(o,2 * o.maxHp,'true',null,0)

test('endless deals actual two-form chapter lords without repetition, independent of preview order or difficulty', () => {
  const deck = (seed: number) => Array.from({length:20}, (_,i) => {
    const n = (i+1)*25
    const def = endlessWave(seed,1,'easy',n)
    const {members,finisher} = def.encounter!
    assert.ok(finisher && finisher.windup >= 3)
    for (const skill of [finisher,...members.map(m => m.skill)]) {
      assert.ok(skill.windup >= 2.5)
      for (const lang of ['zh','en'] as const) assert.ok(skill.name[lang] && skill.detail[lang] && skill.counter[lang])
    }
    const head = members[0]
    assert.equal(BOSSES[head.kind].chapterModels?.length,2)
    assert.equal(head.kind,endlessWave(seed,4,'expert',n).encounter!.members[0].kind)
    assert.equal(new Set(members.map(m => m.lateral)).size,members.length)
    assert.ok(head.hp * (1 + (BOSSES[head.kind].revive?.hp ?? 0)) > 4400)
    assert.ok(head.bounty >= 500 && members.slice(1).every(m => m.bounty <= 90))
    return head.kind
  })
  const first = deck(719)
  assert.equal(new Set(first).size,20)
  assert.notDeepEqual(first,deck(2019))
  assert.deepEqual(first,deck(719))
  assert.equal(first[0],endlessWave(719,1,'easy',525).encounter!.members[0].kind)
})

test('a shieldguard links across lanes and breaking either end interrupts the team spell', () => {
  for (const lanes of [1,4] as const) for (const victim of [0,1]) {
    const {e,team:[leader,guard]} = fight(30,lanes)
    steps(e,1)
    const cast = guard.duel!.cast!
    assert.equal(cast.skill.art,'ward')
    assert.deepEqual(cast.partners,[leader.id])
    assert.ok(!leader.duel!.cast)
    lethal(e,[leader,guard][victim])
    assert.equal(guard.duel!.cast,undefined)
    assert.ok(events(e).some(ev => ev.stage === 'interrupt' && ev.cooperation && ev.by === guard.id))
    steps(e,3)
    assert.equal(leader.wardT,0)
    assert.equal(guard.wardT,0)
    assert.ok(!events(e).some(ev => ev.cooperation && ev.stage === 'release'))
  }
})

test('wards and marching horns reach only their own leader, even with another boss beside it', () => {
  for (const wave of [30,40]) {
    const {e,team:[leader,escort]} = fight(wave,4)
    const other = e.spawnEnemy('icefang',leader.path,leader.dist)
    other.duel!.cooldown = 30
    if (wave === 40) leader.duel!.cooldown = 25
    leader.slowF = .8
    leader.slowT = 20
    steps(e,wave === 30 ? 3.6 : 5.1)
    assert.ok(events(e).some(ev => ev.by === escort.id && ev.stage === 'release' && ev.cooperation))
    if (wave === 30) assert.ok(leader.wardT > 3 && leader.ward === .34)
    else {
      assert.ok(leader.hasteT > 3 && leader.hasteMul >= 1.36)
      assert.equal(leader.slowT,0)
    }
    assert.ok(other.ward < .34) // A nearby fortify aura can still grant its normal 30%.
    assert.ok(other.hasteMul < 1.36)
  }
})

test('a three-boss attack links both escorts, cancels on a loss and never takes an earlier wave as a partner', () => {
  const {e,team:[leader,guard,herald]} = fight(100,4)
  const stray = e.spawnEnemy(herald.kind,herald.path,0)
  stray.duel!.bond!.wave = 95
  for (const o of [guard,herald,stray]) o.duel!.cooldown = 30
  steps(e,1.5)
  assert.deepEqual(leader.duel!.cast!.partners,[guard.id,herald.id])
  lethal(e,stray)
  assert.ok(leader.duel!.cast)
  lethal(e,guard)
  assert.ok(!leader.duel!.cast)
  assert.ok(events(e).some(ev => ev.stage === 'interrupt' && ev.by === leader.id))
  assert.equal(leader.duel!.bond!.usedPhase,1)
})

test('chapter bosses retain their signature phase change and get a single breakable last stand', () => {
  for (const wave of [25,50,75,100]) {
    const {e,team:[lord,...guards],preview} = fight(wave)
    for (const o of guards) o.duel!.cooldown = 80
    const duel = lord.duel!
    e.damage(lord,lord.maxHp*.51,'true',null,0)
    assert.equal(duel.phase,2)
    steps(e,1.8)
    if (duel.cast) assert.equal(duel.cast.skill,duel.profile.second)
    e.damage(lord,lord.maxHp*.26,'true',null,0)
    steps(e,.15)
    const finish = duel.cast!
    assert.deepEqual(finish.skill,preview.finisher)
    assert.ok(finish.remaining > 3 && finish.zones.length > 0)
    assert.ok(duel.bond!.finisherUsed)
    e.damage(lord,finish.threshold + 1,'true',null,0)
    assert.ok(!duel.cast)
    assert.equal(events(e).filter(ev => ev.stage === 'interrupt' && ev.finisher).length,1)
    steps(e,7)
    assert.notEqual(lord.duel!.cast?.skill,finish.skill)
    assert.equal(lord.bounty,510)
  }
})

test('the final storm seals marked batteries but moving the hero off a locked mark really dodges it', () => {
  const {e,team:[lord,escort]} = fight(50)
  escort.duel!.cooldown = 40
  const unit = e.hero.unit
  const pad = e.level.map.pads.findIndex((p,i) => Math.hypot(p.x-lord.x,p.z-lord.z) < 11 && e.build(i,'archer'))
  assert.ok(pad >= 0)
  const tower = e.towers[pad]!
  e.damage(lord,lord.maxHp*.77,'true',null,0)
  steps(e,1.5)
  const cast = lord.duel!.cast!
  assert.ok(cast.pads?.includes(pad))
  const aim = cast.zones.at(-1)!
  const hp = unit.hp
  assert.ok(Math.hypot(aim.x-unit.x,aim.z-unit.z) < .1)
  assert.equal(tower.disabledT,0)
  assert.ok(e.moveHero(unit.x + (unit.x > 5 ? -4 : 4),unit.z))
  steps(e,cast.remaining + .1)
  assert.ok(tower.disabledT > 2.7)
  assert.ok(Math.hypot(aim.x-unit.x,aim.z-unit.z) > aim.r)
  assert.equal(unit.hp,hp)
  assert.equal(events(e).filter(ev => ev.stage === 'release' && ev.finisher).length,1)
})

test('when no tower can be silenced, the chapter boss still commands a phase-two linked attack', () => {
  const e = new Engine(endlessLevel({...options,seed:2019,lanes:4}))
  e.wave = 49
  e.callWave()
  steps(e,3)
  const [lord,escort] = e.enemies.filter(o => o.duel)
  assert.equal(lord.duel!.profile.second.art,'silence')
  escort.duel!.cooldown = 20
  e.damage(lord,lord.maxHp*.51,'true',null,0)
  steps(e,1.7)
  assert.deepEqual(lord.duel!.cast?.partners,[escort.id])
  assert.equal(lord.duel!.bond!.usedPhase,2)
})

test('prolonged passive recovery is bounded only for new endless runs, and arrivals respect reduced motion', () => {
  const level = endlessLevel(options)
  const previous = endlessLevel(options,'normal',true,true,true,true,true,false)
  for (const def of [level,previous]) {
    const e = new Engine(def)
    const tank = e.spawnEnemy('rootbound',0,0)
    tank.hp = tank.maxHp*.55
    tank.duel!.cooldown = 80
    steps(e,50)
    const ratio = tank.hp / tank.maxHp
    assert.ok(def.bossTeams ? Math.abs(ratio-.75) < .001 : ratio > .78)
  }
  const entrance = new BossEntrance()
  assert.equal(entrance.arrive(previous,25,3,false),false)
  assert.equal(entrance.arrive(level,25,3,true),false)
  assert.equal(entrance.arrive(level,25,3,false),true)
  assert.equal(entrance.arrive(level,25,3,false),false)
  assert.equal(entrance.arrive(level,30,2,false),false)
  assert.equal(entrance.arrive(level,50,3,false),true)
})

test('previous formation checkpoints retain the single-boss roster after loading and re-saving', () => {
  const level = endlessLevel(options)
  const previous = endlessLevel(options,'normal',true,true,true,true,true,false)
  const save = saveCheckpoint(new CheckpointEngine(previous))
  assert.equal(save.formations,true)
  assert.equal(save.bossTeams,undefined)
  assert.ok(!isCheckpoint({...save,bossTeams:true,formations:undefined}))
  assert.ok(!isCheckpoint({...save,bossTeams:1}))
  const old = restoreCheckpoint(level,save)!
  assert.equal(old.upcoming(99)?.boss,2)
  assert.equal(old.upcoming(99)?.encounter,undefined)
  assert.equal(saveCheckpoint(old).bossTeams,undefined)
  const upgraded = saveCheckpoint(new CheckpointEngine(level))
  assert.equal(upgraded.bossTeams,true)
  const preview = restoreCheckpoint(previous,upgraded)!.upcoming(99)!
  assert.equal(preview.boss,3)
  assert.equal(preview.encounter!.members.length,3)
})
