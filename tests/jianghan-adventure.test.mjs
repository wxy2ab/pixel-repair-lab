import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order,advance} from '../games/jianghan/engine.js'
import {permanentGain} from '../games/jianghan/heroes.js'
import * as adv from '../games/jianghan/adventure.js'
import {currentCard,sceneIndex} from '../games/jianghan/adventure-rules.js'
import {encounters,missions,relics,routes} from '../games/jianghan/adventure-content.js'
import {production} from '../games/jianghan/economy-model.js'
import {openPeople,personOrder} from '../games/jianghan/politics-officers.js'
import {applyMilitary} from '../games/jianghan/war-camp.js'
import {freePerson} from '../games/jianghan/politics-shared.js'
import {decode} from '../games/jianghan/saves.js'

function begin(opts={}){
  return newGame({testing:true,...opts})
}
const action=(s,type,fields={})=>adv.order(s,{type:'adventure.'+type,...fields})
function issue(s,type,fields){
  assert.equal(action(s,type,fields),undefined)
}
function reject(s,type,fields){
  const before=JSON.stringify(s)
  assert.ok(action(s,type,fields))
  assert.equal(JSON.stringify(s),before)
}
function roll(s){
  adv.end(s)
  s.month++
  openPeople(s)
  adv.open(s)
  adv.validate(s)
}
const quest=(s,key,accept=true)=>issue(s,'quest',{key,until:s.adventure.offers.find(x=>x.key===key).until,accept})
const explore=(s,route,person='P001',city='C01')=>issue(s,'go',{route,city,person})
const decision=(s,choice)=>({route:s.adventure.trip.route,index:s.adventure.trip.index,choice})
const reward=(s,key)=>s.adventure.inventory[missions[key].reward]
const load=s=>decode(JSON.stringify({s,cid:'C01',orders:[],base:null})).s

test('A real campaign survives save and plan replay, awards both first commissions and consumes the charter',()=>{
  const s=newGame({manual:false})
  const base=structuredClone(s),orders=[]
  const click=act=>adv.action(s,'C01','explore',{},'adventure:'+act,o=>{
    assert.equal(order(s,o),undefined)
    orders.push({o,label:act})
  })
  click('equip:10:P001')
  click('quest:justice:yes:3')
  click('quest:relief:yes:3')
  click('deliver:relief:1')
  click('go:court:P001')
  click('decide:'+currentCard(s.adventure.trip).choices.findIndex(v=>v.credit&&!v.need))
  const saved=decode(JSON.stringify({s,cid:'C01',orders,base}))
  assert.equal(saved.orders.length,6)
  for(const {o} of saved.orders)assert.equal(order(saved.base,o),undefined)
  assert.deepEqual(saved.base,saved.s)
  for(const state of [s,saved.s,saved.base]){
    advance(state)
    assert.equal(state.month,2)
    assert.equal(state.adventure.won,2)
    assert.equal(reward(state,'justice'),1)
    assert.equal(reward(state,'relief'),1)
    assert.equal(order(state,{type:'adventure.use',item:12,city:'C01'}),undefined)
    assert.equal(state.adventure.inventory[12],0)
    assert.equal(load(state).cities.C01.blessings.cropPct,6)
  }
  assert.deepEqual(s.adventure,saved.s.adventure)
})

test('Permanent growth can consume a capped temporary bonus without losing training on unequip',()=>{
  const s=begin(),p=s.people.P001
  p.intellect=98
  issue(s,'equip',{item:10,person:p.id})
  assert.equal(permanentGain(p,'intellect',1),1)
  assert.equal(p.intellect,100)
  assert.equal(p.gearBonus.intellect,1)
  roll(s)
  issue(s,'equip',{item:10,person:''})
  assert.equal(p.intellect,99)
  assert.equal(p.gearBonus,undefined)
})

test('Exploration charges once, occupies the officer and survives a save before the verdict',()=>{
  const s=begin()
  const c=s.cities.C01, p=s.people.P001
  const initial=[s.factions.F1.cash,c.grain]
  quest(s,'justice')
  explore(s,'court')
  const v=s.adventure.trip
  assert.equal(adv.pending(s),1)
  assert.equal(p.busy,true)
  assert.deepEqual([s.factions.F1.cash,c.grain],[initial[0]-50,initial[1]-20])
  reject(s,'go',{city:c.id,person:'P002',route:'bandit'})
  reject(s,'decide',{...decision(s,0),index:77})
  const copy=load(s)
  for(const x of [s,copy]){
    const choice=currentCard(v).choices.findIndex(o=>o.credit&&!o.need)
    issue(x,'decide',decision(x,choice))
    reject(x,'decide',decision(x,choice))
    assert.equal(adv.pending(x),0)
    adv.end(x)
    adv.end(x)
    assert.equal(x.adventure.won,1)
    assert.equal(reward(x,'justice'),1)
  }
  assert.deepEqual(s.adventure,copy.adventure)
  assert.ok(p.history.length)
})

test('Decline is free, a wrong ruling does not clear a contract, timeout is charged exactly once',()=>{
  const s=begin({seed:0})
  const f=s.factions.F1, cash=f.cash, rep=f.rep
  quest(s,'relief',false)
  assert.deepEqual([f.cash,f.rep],[cash,rep])
  assert.equal(s.adventure.refused,1)
  reject(s,'quest',{key:'relief',accept:true,until:3})
  quest(s,'justice')
  explore(s,'court')
  const card=currentCard(s.adventure.trip)
  issue(s,'decide',decision(s,card.choices.findIndex(x=>!x.credit)))
  roll(s);roll(s)
  assert.equal(s.adventure.failed,0)
  assert.equal(adv.pending(s),1)
  const prior=s.cities.C01.order
  adv.end(s);adv.end(s)
  assert.deepEqual([s.adventure.failed,f.rep,s.cities.C01.order],[1,rep-2,prior-2])
  assert.equal(reward(s,'justice'),0)
})

test('Commissions must be accepted first. The due month is playable. Losing a host never penalizes its new owner',()=>{
  const s=begin()
  const c=s.cities.C01
  explore(s,'court')
  const card=currentCard(s.adventure.trip)
  issue(s,'decide',decision(s,card.choices.findIndex(x=>x.credit&&!x.need)))
  quest(s,'justice')
  assert.equal(s.adventure.active[0].n,0)
  roll(s);roll(s)
  explore(s,'court')
  issue(s,'decide',decision(s,currentCard(s.adventure.trip).choices.findIndex(x=>x.credit&&!x.need)))
  quest(s,'relief')
  adv.end(s)
  assert.equal(s.adventure.won,1)
  roll(s)
  const prior=c.approval
  c.owner='F2'
  adv.end(s)
  assert.equal(c.approval,prior)
  assert.equal(s.adventure.failed,1)
})

test('Garrison strength matters and a field leader cannot also investigate the road',()=>{
  const s=begin({seed:2}), g=s.people.P002
  explore(s,'bandit',g.id)
  const c=s.cities.C01
  assert.ok(applyMilitary(s,{type:'war.march',mission:'assault',city:c.id,to:'C02',units:{spear:60},lead:true,declare:true},s.player))
  c.march={n:90}
  reject(s,'decide',decision(s,0))
  c.march=null
  issue(s,'decide',decision(s,0))
  assert.equal(s.adventure.inventory[8],1)
  assert.ok(c.order>65)
})

test('Travel is local, respects cash and grain, never rerolls after reload and returns by month end',()=>{
  const s=begin(),c=s.cities.C01,cmd={city:'C01',route:'inn',person:'P001'}
  reject(s,'go',{...cmd,city:'C02'})
  reject(s,'go',{...cmd,person:'P003'})
  reject(s,'go',{...cmd,route:'bad'})
  s.factions.F1.cash=49
  reject(s,'go',cmd)
  s.factions.F1.cash=50
  c.grain=19
  reject(s,'go',cmd)
  c.grain=20
  const copy=load(s)
  issue(s,'go',cmd);issue(copy,'go',cmd)
  assert.deepEqual(s.adventure.trip,copy.adventure.trip)
  roll(s)
  assert.equal(s.factions.F1.cash,0)
  assert.equal(c.grain,0)
  assert.equal(s.adventure.trip,null)
  assert.equal(s.people.P001.busy,false)
})

test('Inn recruitment uses the existing local hire slot and ordinary transfer queue',()=>{
  const s=begin({seed:0})
  explore(s,'inn')
  const id=s.adventure.trip.candidate
  assert.equal(s.people[id].role,'free')
  issue(s,'decide',decision(s,1))
  assert.equal(s.transfers.length,1)
  assert.ok(personOrder(s,{type:'politics.hire',id,gift:360},s.player))
  assert.equal(s.people[id].busy,true)
  roll(s)
  assert.deepEqual([s.people[id].owner,s.people[id].role,s.people[id].loyalty],['F1','idle',70])
  adv.validate(load(s))
})

test('An inn without available talent offers medical relief instead',()=>{
  const s=begin()
  for(const p of Object.values(s.people))if(p.role==='free'&&p.city==='C01')p.left=s.month
  explore(s,'inn')
  assert.equal(s.adventure.trip.index,3)
  issue(s,'decide',decision(s,0))
  assert.equal(s.cities.C01.health,80)
})

test('A delivery consumes actual stock once, gives a charter on review, and charter use is permanent',()=>{
  const s=begin(), c=s.cities.C01
  const initial=[c.grain,c.wood]
  quest(s,'relief')
  const delivery={key:'relief',start:1}
  c.imported.grain=10
  issue(s,'deliver',delivery)
  assert.equal(c.imported.grain,0)
  assert.deepEqual([c.grain,c.wood],[initial[0]-550,initial[1]-15])
  reject(s,'deliver',delivery)
  assert.equal(reward(s,'relief'),0)
  roll(s)
  assert.equal(reward(s,'relief'),1)
  const before=production(s,c).contribution
  reject(s,'use',{item:12,city:'C02'})
  issue(s,'use',{item:12,city:'C01'})
  assert.equal(reward(s,'relief'),0)
  assert.equal(c.blessings.cropPct,6)
  assert.ok(production(s,c).contribution>before)
  s.adventure.inventory[12]++
  reject(s,'use',{item:12,city:'C01'})
  assert.equal(reward(s,'relief'),1)
  assert.equal(load(s).cities.C01.blessings.cropPct,6)
})

test('Every city charter changes a live production output',()=>{
  for(const [item,field] of [[12,'contribution'],[13,'tax'],[14,'wood'],[15,'research']]){
    const s=begin(),c=s.cities.C01
    s.adventure.inventory[item]=1
    const before=production(s,c)[field]
    issue(s,'use',{item,city:c.id})
    assert.ok(production(s,c)[field]>before)
    assert.equal(s.adventure.inventory[item],0)
  }
})

test('Three gear slots preserve natural advancement, cap stats, transfer, replace and return on departure',()=>{
  const s=begin(), a=s.adventure, governor=s.people.P001,general=s.people.P002
  const item=10
  governor.intellect=98
  const politics=governor.politics
  issue(s,'equip',{item,person:governor.id})
  assert.deepEqual([governor.intellect,governor.politics],[100,politics+4])
  reject(s,'equip',{item,person:general.id})
  reject(s,'equip',{item:9,person:general.id})
  governor.politics++
  roll(s)
  issue(s,'equip',{item,person:general.id})
  assert.deepEqual([governor.intellect,governor.politics],[98,politics+1])
  assert.equal(governor.gearBonus,undefined)
  a.inventory[8]=1;a.inventory[4]=1;a.inventory[3]=1
  reject(s,'equip',{item:8,person:general.id})
  roll(s)
  const base=general.command
  issue(s,'equip',{item:8,person:general.id})
  assert.equal(a.gear[item],undefined)
  issue(s,'equip',{item:4,person:general.id})
  issue(s,'equip',{item:3,person:general.id})
  assert.equal(general.command,base+19)
  assert.equal(Object.keys(a.gear).length,3)
  roll(s)
  issue(s,'equip',{item:4,person:''})
  assert.equal(general.command,base+11)
  freePerson(s,general)
  adv.reconcile(s)
  assert.equal(general.command,base)
  assert.equal(Object.keys(a.gear).length,0)
  assert.equal(a.inventory[8],1)
  adv.validate(s)
})

test('Repeating the opening hook cannot refresh declined offers or unlock equipment',()=>{
  const s=begin()
  quest(s,'justice',false)
  quest(s,'relief',false)
  issue(s,'equip',{item:10,person:'P001'})
  adv.open(s)
  assert.equal(s.adventure.offers.length,0)
  reject(s,'equip',{item:10,person:'P002'})
  roll(s)
  issue(s,'equip',{item:10,person:'P002'})
  const offered=new Set()
  for(let i=0;i<35;i++){
    roll(s)
    for(const x of s.adventure.offers)offered.add(x.key)
  }
  assert.deepEqual(offered,new Set(Object.keys(missions)))
})

test('The travel journal counts different routes across months and pays only once',()=>{
  const s=begin()
  while(!s.adventure.offers.some(x=>x.key==='journeys')&&s.month<18)roll(s)
  quest(s,'journeys')
  for(const [route,n] of [['court',1],['court',1],['inn',2],['ruins',3]]){
    explore(s,route)
    issue(s,'decide',decision(s,2))
    assert.equal(s.adventure.active[0].n,n)
    roll(s)
  }
  assert.equal(s.adventure.won,1)
  assert.equal(reward(s,'journeys'),1)
  roll(s)
  assert.equal(s.adventure.won,1)
})

test('Returning to a route every four months still reveals all its stories without a reload reroll',()=>{
  let s=begin()
  const seen=new Set()
  for(let i=0;i<4;i++){
    explore(s,'court')
    seen.add(s.adventure.trip.index)
    assert.equal(load(s).adventure.trip.index,s.adventure.trip.index)
    roll(s)
    explore(s,'ruins')
    roll(s)
    roll(s)
    roll(s)
    s=load(s)
  }
  assert.equal(seen.size,4)
})

test('Every written choice can be played, saved and resolved once with enough supplies and a capable officer',()=>{
  let choices=0
  for(const [route,list] of Object.entries(encounters))for(const [index,card] of list.entries()){
    const healer=route==='inn'&&index===3
    const seed=healer?0:[0,1,2,3].find(n=>sceneIndex({seed:n,month:1},'C01',route)===index)
    for(const [choice,def] of card.choices.entries()){
      const s=begin({seed})
      Object.assign(s.people.P001,{command:85,charm:85,politics:85,might:85,intellect:85})
      if(healer)for(const p of Object.values(s.people))if(p.role==='free'&&p.city==='C01')p.left=s.month
      explore(s,route)
      assert.equal(s.adventure.trip.index,index)
      const cash=s.factions.F1.cash
      issue(s,'decide',decision(s,choice))
      reject(s,'decide',decision(s,choice))
      const a=load(s).adventure
      if(def.relic===10){
        assert.equal(a.inventory[10],1)
        assert.equal(a.trip.duplicate,true)
        assert.equal(s.factions.F1.cash,cash+90+(def.delta.cash||0))
      }
      assert.equal(a.trip.choice,choice)
      choices++
    }
  }
  assert.equal(choices,48)
})

test('All route cards, contracts and inventory entries render in both languages without mutating saves',()=>{
  assert.deepEqual([relics.length,Object.keys(missions).length,Object.keys(routes).length],[16,16,4])
  const s=begin()
  for(const lang of ['zh','en']){
    s.lang=lang
    const before=JSON.stringify(s)
    for(const [route,list] of Object.entries(encounters)){
      const visited=new Set()
      for(let i=0;i<=8;i++)visited.add(sceneIndex({...s,seed:i},'C01',route))
      assert.equal(visited.size,route==='inn'?3:4)
      for(const [index,card] of list.entries()){
        const trip={route,index,person:'P001',city:'C01',candidate:route==='inn'&&index!==3?'P003':'',month:1,choice:null}
        const data={...s,adventure:{...s.adventure,trip}}
        const html=adv.view(data,'C01','explore',{})
        assert.ok(html.includes(card[lang]))
        assert.doesNotMatch(html,/undefined|NaN/)
      }
    }
    for(const key of Object.keys(missions)){
      const data={...s,adventure:{...s.adventure,active:[{key,city:'C01',due:4,start:1,n:0}]}}
      const html=adv.view(data,'C01','quests',{})
      assert.ok(html.includes(missions[key][lang]))
      assert.doesNotMatch(html,/undefined|NaN/)
    }
    for(const r of relics){
      const html=adv.view(s,'C01','relics',{item:r.id})
      assert.ok(html.includes(r[lang]))
      assert.doesNotMatch(html,/undefined|NaN/)
    }
    assert.equal(JSON.stringify(s),before)
  }
})

test('Legacy saves migrate. Invalid equipment, duplicate commissions and broken references are rejected',()=>{
  const legacy=begin()
  delete legacy.adventure
  delete legacy.expansion
  const s=load(legacy)
  assert.equal(s.expansion,3)
  issue(s,'equip',{item:10,person:'P001'})
  explore(s,'court')
  for(const mutate of [
    x=>x.adventure.inventory[1]=-1,
    x=>x.adventure.inventory[2]=3,
    x=>x.adventure.gear[10]='P999',
    x=>x.people.P001.gearBonus.politics=90,
    x=>x.cities.C01.blessings.taxPct=8,
    x=>x.adventure.offers.push(x.adventure.offers[0]),
    x=>x.adventure.cursors.court=-1,
    x=>x.adventure.trip.route='ghost',
    x=>x.adventure.trip.choice=99
  ]){
    const copy=structuredClone(s)
    mutate(copy)
    assert.throws(()=>adv.validate(copy))
  }
})
