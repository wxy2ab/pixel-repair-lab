import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { campaignLevel } from '../src/web/minigames/flying-dragon-legion/campaign'
import { Battle, STEP, arrowTicks, meleePhase } from '../src/web/minigames/flying-dragon-legion/engine'
import { H,W } from '../src/web/minigames/flying-dragon-legion/maps'
import { Sortie, rulesVersion } from '../src/web/minigames/flying-dragon-legion/sortie'

test('75 stable game-specific level IDs and a physical twin-bridge valley',()=>{
  const dir=new URL('../levels/minigames/flying-dragon-legion/',import.meta.url)
  const files=readdirSync(dir).filter(f=>f.endsWith('.json')).sort()
  assert.equal(files.length,75)
  for(const [i,file] of files.entries()){
    const json=JSON.parse(readFileSync(new URL(file,dir),'utf8'))
    const spec=campaignLevel(i+1)
    assert.equal(json.game,'flying-dragon-legion')
    assert.equal(json.id,'mini-flying-dragon-legion-'+file.slice(0,2))
    assert.equal(json.order,i+1)
    assert.equal(json.scenario,i+1)
    assert.deepEqual(json.title,spec.name)
    assert.deepEqual([W*spec.config.metresPerCell!,H*spec.config.metresPerCell!],[168,92])
  }
  const s=new Sortie({n:1})
  assert.equal(s.battle.field.bridges.length,2)
  assert.equal(s.battle.field.lanes.length,2)
  assert.ok(s.battle.field.hills.length>=3)
  assert.equal(s.battle.top,120)
  assert.ok(s.battle.slots.every(slots=>slots.some(p=>p.struct?.def?.weapon)))
})

function duel(){
  const side={gold:0,eco:0,points:0,slots:0}
  return new Battle({map:'meadow',metresPerCell:2,sides:[side,side]},67)
}
test('a sword hits at contact and an arrow only after its measured flight',()=>{
  const b=duel(),s=b.spawn('talon',0,42,23),r=b.spawn('warden',1,43,23)
  const max=b.hp[r]
  for(let n=0;n<12&&b.hp[r]===max;n++)b.step()
  assert.ok(b.hp[r]<max)
  const phase=meleePhase(b.time,s,false)
  assert.ok(phase>=.51 && phase<.61)
  const a=duel(),archer=a.spawn('galer',0,40,23),foe=a.spawn('warden',1,46,23)
  a.drawing=true
  for(let n=0;n<12&&!a.fx.some(e=>e.k==='shot');n++)a.step()
  const shot=a.fx.find(e=>e.k==='shot')!
  assert.ok(shot)
  assert.equal(shot.x,a.px[archer])
  const steps=arrowTicks((shot.a-shot.x)*2,(shot.b-shot.y)*2)
  for(let i=1;i<steps;i++)a.step()
  assert.equal(a.hp[foe],a.max[foe])
  a.step()
  assert.ok(a.hp[foe]<a.max[foe])
})

test('replaying real orders on a different render cadence keeps the same winner, economy and troop state',()=>{
  const session=new Sortie({n:1})
  assert.equal(session.issue(['build',0,'talons']),null)
  assert.equal(session.issue(['build',1,'galers']),null)
  for(let i=0;i<35;i++) session.advance()
  assert.equal(session.issue(['lane',session.battle.slots[0][0].struct!.id,1]),null)
  assert.equal(session.issue(['pilot']),null)
  while(session.battle.winner===null && session.battle.time<800) {
    session.advance()
    session.clearEffects()
  }
  assert.ok(session.won)
  const replay=new Sortie(session.mission,{version:rulesVersion,mission:session.mission,tick:session.battle.ticks,commands:structuredClone(session.commands)})
  while(replay.battle.winner===null && replay.battle.ticks<session.battle.ticks) {
    replay.advance()
    if(replay.battle.ticks%7===0)replay.clearEffects()
  }
  assert.deepEqual(replay.battle.checkpoint(),session.battle.checkpoint())
  assert.equal(replay.battle.ticks,Math.round(replay.battle.time/STEP))
  assert.deepEqual(replay.trace,session.trace)
})

test('a commander who never deploys loses the keep, a fresh mission restores it',()=>{
  const fight=new Sortie({free:{map:'bridges',side:0,band:'medium',twist:'none',mirror:false},seed:2026})
  while(fight.battle.time<850 && fight.battle.winner===null){fight.advance();fight.clearEffects()}
  assert.equal(fight.battle.winner,1)
  assert.equal(fight.stars,0)
  const fresh=new Sortie(fight.mission)
  assert.equal(fresh.battle.winner,null)
  assert.equal(fresh.own.core.hp,fresh.own.core.max)
  assert.equal(fresh.battle.time,0)
})
