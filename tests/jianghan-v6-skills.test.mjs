import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advanceBattle,act,deploy,openBattle,orderBattle,targets} from '../games/jianghan/war-battle.js'
import {skillSummary} from '../games/jianghan/regiment.js'

const company=(from,units)=>({from,units})
const pikes=company('C02',{spear:40})
const foot=company('C04',{spear:70})

test('Xinhe can thrust through its intact gate and still counter after the gate falls',()=>{
  const task={field:'siege',wall:1,gate:60,
    left:company('C01',{engine:50,spear:120,horse:60}),
    right:company('C02',{spear:85,bow:40,levy:10})}
  const b=advanceBattle(openBattle(task))
  const record=skillSummary(b,task).find(r=>r.city==='C02')
  assert.ok(record.main>0&&record.drill>0)
  const hit=b.log.find(e=>e.mods?.skillC02===9)
  assert.ok(hit.damage>hit.without.C02&&hit.gate>0)
  assert.ok(b.log.some(e=>e.mods?.skillC02===18&&e.type==='counter'&&!e.gate))

  for(const [attacks,gate] of [[false,40],[false,0],[true,40]]){
    const board=openBattle({field:'siege',left:attacks?pikes:foot,right:attacks?foot:pikes,gate})
    board.units[0].at=23
    board.units[1].at=25
    const u=board.units[attacks?0:1]
    const hits=targets(board,u,u.at).filter(e=>e.target!=='gate')
    assert.equal(hits.length,gate&&!attacks?1:0)
  }
})

test('A straight two-space lunge needs a run-up, clear lane and Xinhe pikes',()=>{
  for(const [from,start,target,screen,field,allowed] of [
    ['C02',18,22,false,'plain',true],
    ['C02',19,22,false,'plain',false],
    ['C02',18,12,false,'plain',false],
    ['C02',18,22,true,'plain',false],
    ['C12',18,22,false,'plain',false],
  ]){
    const left=company(from,{spear:40,...(screen?{levy:10}:{})})
    const b=openBattle({field,left,right:foot})
    const u=b.units.find(v=>v.id==='0:spear')
    u.at=start
    b.units.find(v=>v.id==='1:spear').at=target
    if(screen)b.units.find(v=>v.id==='0:levy').at=21
    deploy(b,0)
    deploy(b,1)
    orderBattle(b,['wait','wait'])
    const shot=targets(b,u,20).find(t=>t.target==='1:spear')
    assert.equal(Boolean(shot),allowed)
    assert.equal(act(b,20,'1:spear'),allowed)
    if(allowed){
      assert.equal(shot.mods.skillC02,9)
      assert.equal(shot.counter,null)
      assert.equal(b.log.at(-1).damage,shot.damage)
      assert.ok(b.log.at(-1).without.C02<shot.damage)
    }
  }
})

test('Baisha needs a shield neighbour or an active guard beside a surviving ally to shelter from arrows',()=>{
  for(const [kind,guard,dead,protectedHit] of [
    ['shield',false,false,true],['bow',false,false,false],['bow',true,false,true],
    ['shield',false,true,false],['bow',true,true,false],
  ]){
    const b=openBattle({left:company('C04',{bow:30}),right:company('C12',{spear:80,[kind]:30})})
    const guardUnit=b.units.find(u=>u.id==='1:spear')
    const ally=b.units.find(u=>u.id==='1:'+kind)
    b.units[0].at=20
    guardUnit.at=23
    guardUnit.blocked=guard
    ally.at=24
    if(dead)ally.hp=0
    const shot=targets(b,b.units[0],20).find(t=>t.target==='1:spear')
    assert.equal(shot.mods.skillC12,protectedHit?-8:undefined)
  }
})
