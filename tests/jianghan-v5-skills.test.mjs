import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advanceBattle,openBattle,targets} from '../games/jianghan/war-battle.js'
import {regiments,skillSummary,skillText} from '../games/jianghan/regiment.js'

const army=(from,units)=>({from,units})

test('Secondary tactics change real hits in automatic battles and preserve a single credit per blow',()=>{
  const invaders=army('C07',{horse:50,spear:80,bow:50,engine:20})
  for(const [city,field,bonus] of [
    ['C02','plain',9],['C03','siege',9],['C06','siege',12],
    ['C12','ridge',8],['C14','river',8],['C27','plain',9],
  ]){
    const r=regiments[city]
    for(const lang of ['zh','en']){
      const t=skillText({lang},city)
      assert.ok(t.includes('+'+bonus+'%') && t.includes('+'+r.rate+'%'))
      assert.ok(t.includes(r.drill.when[Number(lang==='en')]))
    }
    const task=city==='C12'
      ? {field,left:army(city,{spear:60,shield:30,horse:30}),right:army('C18',{horse:60,bow:50,engine:20,spear:60})}
      : {field,gate:60,wall:1,left:invaders,right:army(city,{spear:60,bow:40,[r.unit]:50})}
    const b=advanceBattle(openBattle(task))
    const hits=b.log.filter(h=>h.mods?.['skill'+city])
    const secondary=hits.filter(h=>h.mods['skill'+city]===bonus)
    assert.ok(secondary.some(h=>h.damage>h.without[city]),city)
    const record=skillSummary(b,task).find(v=>v.city===city)
    assert.equal(record.triggers,hits.length)
    assert.equal(record.effective,hits.filter(h=>h.damage!==h.without[city]).length)
    assert.equal(record.effective,record.main+record.drill+record.cover)
    assert.ok(hits.every(h=>[bonus,r.rate,r.cover?.rate].includes(h.mods['skill'+city])))
  }
})

test('Nanqiao range is measured from the gate to the invader, or against a foe on a bridge',()=>{
  for(const [field,side,from,to,rate] of [
    ['siege',1,25,22,12],['siege',1,25,21,0],['siege',0,22,25,0],
    ['river',0,19,22,12],['river',0,19,21,0],['plain',0,19,22,0],
  ]){
    const local=army('C06',{engine:40}),foe=army('C01',{spear:70})
    const b=openBattle({field,left:side?foe:local,right:side?local:foe,gate:80,wall:1})
    const u=b.units[side],v=b.units[1-side]
    u.at=from
    v.at=to
    const shots=targets(b,u,from)
    const hit=shots.find(shot=>shot.target===v.id)
    assert.equal(hit.mods.skillC06??0,rate)
    if(field==='siege' && !side){
      assert.equal(shots.find(shot=>shot.target==='gate').mods.skillC06,22)
    }
  }
})

test('Boarding and Frostline retain their original bonus when both conditions apply',()=>{
  for(const [city,from,at,to] of [['C03',19,21,22],['C27',19,19,22]]){
    const left=army(city,{[regiments[city].unit]:40}),right=army('C01',{spear:70})
    const b=openBattle({field:'river',left,right})
    b.units[0].at=from
    b.units[1].at=to
    b.units[1].blocked=true
    const shot=targets(b,b.units[0],at)[0]
    assert.equal(shot.mods['skill'+city],regiments[city].rate)
    assert.equal(shot.mods.guard,-25)
  }
})

test('Guard positions mitigate ranged hits only while the relevant protection is present',()=>{
  for(const city of ['C02','C06','C12']){
    const shots=protectedPosition=>{
      const left=army('C01',{bow:50})
      const right=army(city,{[regiments[city].unit]:80,shield:30})
      const board=openBattle({field:'siege',left,right,gate:80,wall:1})
      const archer=board.units.find(u=>!u.side)
      const victim=board.units.find(u=>u.side&&u.kind===regiments[city].unit)
      const shield=board.units.find(u=>u.side&&u.kind==='shield')
      archer.at=23
      victim.at=city==='C02'&&!protectedPosition?26:25
      shield.at=protectedPosition?16:35
      if(city==='C06'&&!protectedPosition)board.gate=0
      return targets(board,archer,archer.at).find(t=>t.target===victim.id)
    }
    const hit=shots(true), open=shots(false)
    assert.equal(hit.mods['skill'+city],regiments[city].cover.rate)
    assert.equal(open.mods['skill'+city],undefined)
    assert.ok(hit.damage<open.damage)
  }
})
