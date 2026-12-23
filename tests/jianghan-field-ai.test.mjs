import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  act, activeUnit, advanceBattle, autoAction, autoDeploy, autoOrder, deploy, openBattle,
  orderBattle, reachable, tileAt,
} from '../games/jianghan/war-battle.js'
import {regiments, skillSummary} from '../games/jianghan/regiment.js'
import {newGame} from '../games/jianghan/engine.js'
import {battleView} from '../games/jianghan/war-play.js'

const army=(from,units)=>({from,units})
const siege=(left,right)=>openBattle({field:'siege',gate:60,wall:1,left,right})
const invaders=army('C16',{spear:85,bow:60})
const garrison=army('C11',{spear:85,bow:40,levy:10})

test('Regional siege ground has usable shooting positions on both flanks and keeps the central approach',()=>{
  for(const [city,terrain,a,d] of [['C11','f',13,16],['C17','h',31,34]]){
    const board=siege(invaders,army(city,{spear:80,bow:50,crossbow:30}))
    assert.equal(tileAt(board,a),terrain)
    assert.equal(tileAt(board,d),terrain)
    assert.equal(tileAt(board,24),'g')
    board.gate=0
    for(let p=18;p<27;p++)assert.equal(tileAt(board,p),'p')
    const restored=JSON.parse(JSON.stringify(board))
    assert.equal(tileAt(restored,d),terrain)
    delete restored.terrain // Prior saves resolve the old, flat firing lanes.
    assert.equal(tileAt(restored,a),'p')
    assert.equal(tileAt(restored,d),'p')
  }
})

test('An AI deployment uses one legal exchange, leaving the player free to keep or exchange their own positions',()=>{
  const board=siege(invaders,garrison)
  const before=structuredClone(board)
  advanceBattle(board,0)
  assert.equal(board.step,'deploy')
  assert.equal(board.log.length,1)
  const [{side,first,second}]=board.log
  assert.equal(side,1)
  assert.ok(first&&second)
  assert.ok(deploy(before,1,first,second))
  assert.deepEqual(board,before)
  assert.equal(board.units.find(u=>u.id==='1:bow').at,16)
  assert.ok(deploy(board,0,'0:bow','0:spear'))
  assert.equal(board.step,'orders')
  assert.equal(autoDeploy(board,1),false)
  assert.equal(board.units.find(u=>u.id==='0:bow').at,10)
})

test('Both languages expose the actual regional terrain and the opponent’s completed swap before a human deployment',()=>{
  const state=newGame()
  for(const [right,positions] of [[garrison,['B5','B8']],[army('C17',{spear:85,crossbow:40,levy:10}),['D5','D8']]]){
    const board=advanceBattle(siege(invaders,right),0)
    state.battle={type:'field',human:0,board,task:{
      left:{...invaders,to:right.from,owner:'F6'},right:{...right,owner:'F4'},
    }}
    for(const lang of ['zh','en']){
      state.lang=lang
      const text=battleView(state)
      assert.match(text,lang==='zh'?/敌军换位/:/Enemy swap/)
      for(const p of positions)assert.ok(text.includes(p))
      assert.doesNotMatch(text,/undefined|NaN/)
    }
  }
})

test('Ten previously missing doctrines trigger during legal automatic battles with no board edits',()=>{
  const cases=[
    // Enough attackers survive the new through-gate thrust to engage the pikes in melee.
    ['siege',army('C01',{engine:50,spear:120,horse:60}),army('C02',{spear:85,bow:40,levy:10}),['C02']],
    ['plain',army('C07',{spear:70,horse:60}),army('C25',{spear:85,bow:40}),['C07']],
    ['siege',army('C09',{engine:50,spear:85,horse:60}),army('C08',{spear:85,bow:40,levy:10}),['C09']],
    ['siege',invaders,garrison,['C11']],
    ['river',army('C13',{spear:85,navy:90,engine:60}),army('C14',{spear:85,navy:70,bow:20}),['C13','C14']],
    ['siege',army('C22',{spear:110,bow:60}),army('C17',{spear:85,crossbow:40,levy:10}),['C17']],
    ['plain',army('C22',{horse:70,spear:30}),army('C23',{horse:70,spear:30}),['C22','C23']],
    ['river',army('C27',{spear:80,bow:70}),army('C25',{spear:40,bow:60}),['C27']],
  ]
  for(const [field,left,right,expected] of cases){
    const start=openBattle({field,left,right,gate:60,wall:1})
    const board=advanceBattle(structuredClone(start))
    const records=skillSummary(board,{left,right})
    for(const city of expected){
      const hits=board.log.filter(l=>l.mods?.['skill'+city]===regiments[city].rate)
      assert.ok(hits.length,city)
      assert.ok(hits.every(l=>l.damage>0),city)
      const allHits=board.log.filter(l=>l.mods?.['skill'+city])
      assert.equal(allHits.length,records.find(r=>r.city===city).triggers)
      if(city==='C02')assert.ok(hits.every(l=>l.type==='counter'))
    }
    // Repeat in the other order, as when a human takes the left seat, then
    // delegates. Both sides' deployments must be independent of submit order.
    assert.ok(autoDeploy(start,1))
    assert.ok(autoDeploy(start,0))
    while(start.step!=='done'){
      if(start.step==='orders') assert.ok(orderBattle(start,[autoOrder(start,0),autoOrder(start,1)]))
      if(start.step==='move'){
        const unit=activeUnit(start)
        const {at,target}=autoAction(start)
        assert.ok(reachable(start,unit).some(choice=>choice.at===at))
        assert.ok(act(start,at,target))
      }
    }
    assert.deepEqual(start.log.slice(2),board.log.slice(2))
    assert.equal(start.winner,board.winner)
  }
})
