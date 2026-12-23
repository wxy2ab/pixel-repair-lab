import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,advance,order,continueCampaign} from '../games/jianghan/engine.js'
import {recordAllies,settleRealms} from '../games/jianghan/realm.js'
import {decode} from '../games/jianghan/saves.js'
import {getAdventure,validate,end,open,reconcile} from '../games/jianghan/adventure-rules.js'
import {prepare,auto} from '../games/jianghan/adventure-ai.js'
import {openPeople} from '../games/jianghan/politics-officers.js'
import {freePerson,relation} from '../games/jianghan/politics-shared.js'

const ids=['F1','F2','F3','F4','F5','F6']
const restored=s=>decode(JSON.stringify({s,cid:'C01',orders:[],base:null})).s
const ledgers=s=>ids.map(id=>getAdventure(s,id))

test('A rival finances the same journey, decisions and two contracts as a player, without touching the player journal',()=>{
  const s=newGame({player:'F2'}),human=newGame({player:'F1'})
  const player=structuredClone(s.adventure)
  prepare(s,'F1')
  auto(s,'F1')
  const a=getAdventure(s,'F1')
  assert.equal(s.player,'F2')
  assert.deepEqual(s.adventure,player)
  assert.deepEqual(s.logs,[])
  assert.equal(a.won,0)
  assert.equal(a.accepted,2)
  assert.equal(a.trips,1)
  assert.equal(a.equipped,1)
  assert.equal(s.people[a.trip.person].busy,true)
  assert.equal(a.trip.route,'court')
  assert.ok(Number.isInteger(a.trip.choice))
  assert.equal(s.cities.C01.grain,10500-550-20)
  assert.ok(s.cities.C01.wood<=300-15)
  assert.ok(s.factions.F1.cash<=6000-50)
  const act=(type,fields)=>assert.equal(order(human,{type:'adventure.'+type,...fields}),undefined)
  act('equip',{item:10,person:a.gear[10]})
  for(const key of ['justice','relief'])act('quest',{key,accept:true,until:3})
  act('deliver',{key:'relief',start:1})
  const {city,route,index,person,choice}=a.trip
  act('go',{city,route,person})
  act('decide',{route,index,choice})
  assert.deepEqual(human.adventure,a)
  assert.deepEqual(human.cities.C01,s.cities.C01)
  assert.deepEqual(human.people.P001,s.people.P001)
  assert.equal(human.factions.F1.cash,s.factions.F1.cash)
  end(s)
  end(s)
  assert.equal(a.won,2)
  assert.equal(a.inventory[12],1)
  s.month++
  openPeople(s)
  open(s)
  prepare(s,'F1')
  prepare(s,'F1')
  assert.equal(a.used,1)
  assert.equal(a.inventory[12],0)
  assert.equal(s.cities.C01.blessings.cropPct,6)
  assert.equal(s.cities.C04.blessings.cropPct,0)
  validate(s)
})

test('All five non-player houses take real adventure actions in a human campaign; independent towns do not',()=>{
  let s=newGame({manual:false,player:'F1'})
  for(let i=0;i<4;i++){
    advance(s)
    s=restored(s)
  }
  const a=s.adventure
  assert.deepEqual([a.trips,a.accepted,a.won,a.used,a.equipped],[0,0,0,0,0])
  assert.equal(getAdventure(s,'N02'),undefined)
  assert.equal(new Set(ledgers(s)).size,6)
  for(const id of ids.slice(1)){
    const x=getAdventure(s,id)
    assert.ok(x.trips&&x.won&&x.used&&x.equipped,id)
    assert.equal(x.accepted,x.won+x.failed+x.active.length)
    for(const pid of Object.values(x.gear))assert.equal(s.people[pid].owner,id)
  }
})

// Seed 0 visits all four destinations. In seed 4 the opening border war
// interrupts some journeys, so compare the partially explored ledgers too.
for(const seed of [0,4])test('Observer, language and reload preserve expedition ledgers in frontier seed '+seed,()=>{
  const a=newGame({auto:true,player:'F1',scenario:'frontier',seed})
  let b=newGame({auto:true,player:'F6',scenario:'frontier',seed,lang:'en'})
  for(let i=0;i<15;i++){
    advance(a)
    advance(b)
    b=restored(b)
    assert.deepEqual(ledgers(a),ledgers(b))
    for(const id of ids)assert.equal(a.factions[id].cash,b.factions[id].cash)
  }
  assert.ok(ledgers(a).every(x=>x.trips>1&&x.used&&x.won&&x.equipped))
  assert.ok(ledgers(a).some(x=>x.recruited>0))
  const explored=ledgers(a).map(x=>Object.keys(x.cursors).length)
  if(seed===0)assert.ok(explored.every(n=>n===4))
  else assert.ok(explored.includes(3)&&explored.includes(4))
})

test('A ruler on its last reserves avoids trips and unsuitable deliveries and may decline without losing reputation',()=>{
  const s=newGame(),f=s.factions.F2
  f.cash=0
  for(const c of Object.values(s.cities))if(c.owner===f.id)c.grain=5
  const a=getAdventure(s,f.id),rep=f.rep
  s.month=3
  auto(s,f.id)
  assert.equal(a.trips,0)
  assert.equal(a.refused,2)
  assert.equal(a.accepted,0)
  assert.equal(a.failed,0)
  assert.equal(f.rep,rep)
  assert.equal(f.cash,0)
})

test('AI equipment returns to its own vault after departure and cannot be forged across ledgers',()=>{
  const s=newGame({player:'F3'})
  prepare(s,'F1')
  prepare(s,'F2')
  const owner=getAdventure(s,'F1'),id=owner.gear[10]
  assert.equal(s.people[id].politics,79)
  for(const damage of [
    x=>delete x.rivalAdventures.F5,
    x=>delete x.rivalAdventures,
    x=>x.rivalAdventures.F1.gear[10]=x.rivalAdventures.F2.gear[6],
    x=>x.rivalAdventures.F1.used=-1,
    x=>x.rivalAdventures.F2.accepted++,
    x=>x.rivalAdventures.F2.recruited++,
    x=>x.rivalAdventures.F1.inventory[10]=0
  ]){
    const copy=structuredClone(s)
    damage(copy)
    assert.throws(()=>restored(copy))
  }
  freePerson(s,s.people[id])
  reconcile(s)
  assert.equal(s.people[id].politics,75)
  assert.equal(owner.inventory[10],1)
  assert.equal(owner.gear[10],undefined)
  assert.equal(s.adventure.inventory[10],0)
  assert.deepEqual(restored(s).rivalAdventures,s.rivalAdventures)
})

test('V2 migration retains pending contracts, equipped items, city upgrades and exploration choices',()=>{
  const s=newGame({player:'F1'})
  assert.equal(order(s,{type:'adventure.equip',item:10,person:'P001'}),undefined)
  assert.equal(order(s,{type:'adventure.quest',key:'justice',until:3,accept:true}),undefined)
  assert.equal(order(s,{type:'adventure.go',route:'court',city:'C01',person:'P001'}),undefined)
  s.cities.C01.blessings.cropPct=6
  s.expansion=2
  delete s.rivalAdventures
  for(const k of ['trips','accepted','used','equipped','recruited'])delete s.adventure[k]
  const upgraded=restored(s)
  assert.equal(upgraded.expansion,3)
  assert.deepEqual(upgraded.adventure.trip,s.adventure.trip)
  assert.deepEqual(upgraded.adventure.gear,s.adventure.gear)
  assert.deepEqual(upgraded.adventure.active,s.adventure.active)
  assert.equal(upgraded.adventure.accepted,1)
  assert.equal(upgraded.cities.C01.blessings.cropPct,6)
  assert.equal(upgraded.rivalAdventures.F2.inventory[6],1)
  assert.deepEqual(restored(upgraded).rivalAdventures,upgraded.rivalAdventures)
})

test('V2 observer saves start all six AI houses on the same terms',()=>{
  const legacy=newGame({auto:true})
  const expected=ledgers(legacy).map(x=>structuredClone(x))
  legacy.expansion=2
  delete legacy.rivalAdventures
  delete legacy.adventure.opened
  legacy.adventure.inventory.fill(0)
  legacy.adventure.offers=[]
  const next=restored(legacy)
  assert.deepEqual(ledgers(next),expected)
})

test('A save cannot skip the due month for either a player or a rival',()=>{
  const s=newGame({testing:true,player:'F1'})
  assert.equal(order(s,{type:'adventure.quest',key:'justice',until:3,accept:true}),undefined)
  advance(s)
  advance(s)
  assert.equal(s.adventure.active[0].due,s.month)
  for(const id of ['F1','F2']){
    const copy=structuredClone(s)
    getAdventure(copy,id).lastEnd=s.month
    assert.throws(()=>restored(copy),/Invalid adventure data/)
  }
  const copy=restored(s)
  advance(copy)
  assert.equal(restored(copy).adventure.failed,1)
})

test('Settlement markers survive asylum, final scoring and continued play',()=>{
  const host=newGame({testing:true,player:'F2'})
  const deal=relation(host,'F1','F2')
  deal.until.alliance=99
  deal.affinity=60
  host.cities.C01.owner='F3'
  recordAllies(host)
  end(host)
  assert.equal(settleRealms(host),false)
  assert.equal(host.phase,'asylum')
  assert.ok(ledgers(restored(host)).every(a=>a.lastEnd===host.month))

  const s=newGame({testing:true})
  s.month=120
  advance(s)
  assert.equal(s.phase,'over')
  const copy=restored(s)
  assert.ok(ledgers(copy).every(a=>a.lastEnd===copy.month))
  continueCampaign(copy)
  assert.equal(copy.phase,'plan')
  assert.equal(copy.month,121)
  assert.ok(ledgers(restored(copy)).every(a=>a.lastEnd===120))
})

test('Resuming a manual battle preserves AI duties until the common month end',()=>{
  const s=newGame({player:'F1'})
  assert.equal(order(s,{type:'war.march',city:'C01',to:'C02',declare:true,lead:true,mission:'assault',units:{spear:60,bow:40}}),undefined)
  advance(s)
  assert.equal(s.phase,'battle')
  assert.ok(getAdventure(s,'F2').trip)
  const copy=restored(s)
  assert.deepEqual(copy.rivalAdventures,s.rivalAdventures)
  assert.equal(copy.rivalAdventures.F2.won,0)
  assert.ok(copy.rivalAdventures.F2.active.length)
  copy.rivalAdventures.F2.lastEnd=copy.month
  assert.throws(()=>restored(copy),/Invalid adventure data/)
  const corrupt=structuredClone(s)
  corrupt.battle.board.sides[0].origin='C07'
  assert.throws(()=>restored(corrupt),/battle origin/)
})
