import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance, proceed } from '../games/jianghan/engine.js'
import { decode } from '../games/jianghan/saves.js'
import { army, around, civ, regular, pair, pop } from '../games/jianghan/core.js'
import * as war from '../games/jianghan/war.js'
import { applyMilitary } from '../games/jianghan/war-camp.js'
import {
  act, activeUnit, autoOrder, autoAction, advanceBattle, deploy, openBattle,
  orderBattle, targets, losses, reachable,
} from '../games/jianghan/war-battle.js'
import { openCrossing, crossingDay, evacuate } from '../games/jianghan/war-crossing.js'

const game = (options={})=>newGame({testing:true,...options})
const load = s=>JSON.parse(JSON.stringify(s))
const march = (city,to,units,mission='assault')=>({type:'war.march',city,to,mission,units,declare:true})
const households = s=>Object.values(s.cities).reduce((n,c)=>n+pop(c),0)

test('W01 · recruit, train, reject an additional class, and turn over a month',()=>{
  const s=game(), c=s.cities.C01
  assert.equal(war.homePower(c),1820)
  assert.equal(war.order(s,{type:'war.recruit',city:c.id,n:40}),undefined)
  const train={type:'war.train',city:c.id,n:40,kind:'spear'}
  assert.ok(war.order(s,{...train,n:50}))
  assert.equal(war.order(s,train),undefined)
  assert.ok(war.order(s,train))
  assert.equal(war.homePower(c),1580)
  assert.deepEqual([c.wood,c.iron,s.factions.F1.cash,army(c),civ(c),pop(c)],[284,96,5800,190,810,1000])
  war.produce(s)
  war.pay(s)
  assert.equal(c.ledger.salary,190)
  s.month++
  war.open(s)
  assert.deepEqual([c.reserve,c.recruits,c.troops.spear,c.training.length],[50,0,100,0])
})

test('Temporary slots persist and inactive facilities suspend training',()=>{
  const s=game(), c=s.cities.C01
  Object.assign(c.buildings,{recruit:1,armory:1})
  const train={type:'war.train',city:c.id,n:10,kind:'crossbow'}
  assert.ok(war.order(s,{...train,proposal:'extra'}))
  assert.equal(war.order(s,train),undefined)
  assert.equal(war.order(s,train),undefined)
  assert.equal(war.order(s,{...train,proposal:'extra'}),undefined)
  assert.ok(war.order(s,{...train,proposal:'extra'}))
  c.damaged=['armory']
  war.produce(s)
  assert.deepEqual(c.training.map(x=>x.remaining),[2,2,2])
  c.damaged=[]
  war.produce(s)
  s.month++
  war.open(s)
  assert.equal(c.training.length,3)
  war.produce(s)
  s.month++
  war.open(s)
  assert.equal(c.troops.crossbow,30)
})

test('W02 · a transfer consumes march rations once and the destination pays troops',()=>{
  const s=game({player:'F2'}), a=s.cities.C04, d=s.cities.C05
  a.grain=100
  a.troops.spear=61
  assert.match(war.order(s,march(a.id,d.id,{spear:61,bow:40},'transfer')),/1/)
  assert.equal(a.grain,100)
  assert.equal(war.order(s,march(a.id,d.id,{spear:60,bow:40},'transfer')),undefined)
  war.lock(s)
  assert.equal(war.fight(s),false)
  assert.deepEqual([a.grain,regular(a),regular(d)],[0,1,200])
  war.pay(s)
  assert.equal(d.ledger.salary,250)
})

test('W03 · a blockade intercepts an assault once and closes the border only on success',()=>{
  const s=game(), a=s.cities.C01, d=s.cities.C02
  assert.equal(war.order(s,march(a.id,d.id,{spear:20})),undefined)
  assert.equal(applyMilitary(s,march(d.id,a.id,{spear:40},'blockade'),d.owner),undefined)
  war.lock(s)
  assert.equal(war.fight(s),true)
  assert.equal(s.battle.board.field,'plain')
  assert.equal(s.battle.task.right.from,'C02')
  for (const key of ['askRetreat','retreat','accept']) war.battleAction(s,'battle:'+key)
  assert.equal(war.fight(s),false)
  assert.deepEqual(s.blocked,['E01'])
  assert.equal(s.clashes.length,1)
  assert.equal(households(s),27000)
})

test('W04–05 · pass defender, river movement, flooded roads, rescinded war and scout snapshots',()=>{
  const s=game({player:'F3'}), a=s.cities.C07, d=s.cities.C08
  d.owner='F2'
  d.general=''
  s.wars.push(pair(a.owner,d.owner))
  assert.equal(war.order(s,march(a.id,d.id,{spear:30})),undefined)
  assert.equal(applyMilitary(s,march(d.id,a.id,{spear:50}),d.owner),undefined)
  assert.equal(war.order(s,{type:'war.scout',city:a.id,to:d.id}),undefined)
  war.lock(s)
  const scout=war.intelligence(s,d)
  assert.equal(scout.estimate,100+440+300+480)
  assert.equal(scout.n,50)
  war.fight(s)
  const b=s.battle.board
  assert.deepEqual([b.field,b.passSide,b.sides[1].command],['ridge',1,40])
  const river=openBattle({field:'river',left:{units:{horse:30,navy:20}},right:{units:{bow:40}}})
  for (const [kind,max] of [['horse',2],['navy',5]]) {
    assert.equal(Math.max(...reachable(river,river.units.find(u=>u.kind===kind)).map(p=>p.cost)),max)
  }
  const t=game()
  const command={...march('C01','C03',{spear:30}),lead:true}
  const general=t.people[t.cities.C01.general]
  t.blocked.push('E03')
  assert.ok(war.order(t,command))
  t.blocked=[]
  assert.equal(war.order(t,command),undefined)
  t.wars=[]
  war.lock(t)
  assert.equal(war.fight(t),false)
  assert.equal(t.cities.C01.grain,10500)
  assert.equal(general.busy,false)
})

test('W06 · close counter damage, ranged minimum, and siege gate hits cap correctly',()=>{
  const b=openBattle({left:{units:{spear:40,bow:10}},right:{units:{horse:30}}})
  const [a,bow,d]=b.units
  a.at=20
  d.at=21
  const strike=targets(b,a,20)[0]
  assert.deepEqual([strike.damage,strike.counter.damage],[1280,124])
  assert.equal(targets(b,bow,12).length,0)
  assert.equal(targets(b,bow,11).length,1)
  const siege=openBattle({field:'siege',left:{units:{engine:40}},right:{units:{spear:50}},gate:60,wall:1})
  siege.units[0].at=20
  deploy(siege,0)
  deploy(siege,1)
  for (const target of [35,10,0]) {
    orderBattle(siege,['wait','wait'])
    assert.ok(act(siege,activeUnit(siege).at,'stop'))
    assert.ok(act(siege,20,'gate'))
    assert.equal(siege.gate,target)
  }
  assert.deepEqual(siege.log.filter(l=>l.type==='gate').map(l=>l.damage),[25,25,10])
  assert.equal(siege.sides[1].morale,58)
})

test('W07 · a manually repeated automatic move list and round-trip saves agree on all four fields',()=>{
  for (const field of ['plain','ridge','river','siege']) {
    const units={spear:60,horse:20,shield:20,bow:20,crossbow:10,engine:20,navy:15}
    let b=openBattle({field,left:{units},right:{units},wall:1,gate:60})
    const done=advanceBattle(load(b))
    deploy(b,0)
    deploy(b,1)
    while (b.step!=='done') {
      if (b.step==='orders') orderBattle(b,[autoOrder(b,0),autoOrder(b,1)])
      if (b.step==='move') {
        const a=autoAction(b)
        assert.ok(act(b,a.at,a.target))
      }
      b=load(b)
    }
    assert.deepEqual(b,load(done))
  }
})

test('W07 · UI mid-battle save resumes on the same turn with no duplicate settlement',()=>{
  const s=game()
  const local={}
  const show=()=>war.view(s,'C02','march',local)
  assert.match(show(),/war:declare/)
  const dispatch=act=>war.action(s,'C02','march',local,'war:'+act,o=>!war.order(s,o))
  dispatch('fill:0')
  dispatch('declare')
  dispatch('march')
  advance(s)
  assert.equal(s.phase,'battle')
  const play=(s,key)=>{
    assert.equal(war.battleAction(s,'battle:'+key),true)
    proceed(s)
  }
  play(s,'deploy')
  play(s,'order:wait')
  const unit=activeUnit(s.battle.board)
  play(s,'cell:'+unit.at)
  const restore=decode(JSON.stringify({s,orders:[],cid:'C01'})).s
  assert.equal(war.battleView(restore),war.battleView(s))
  for (const state of [s,restore]) {
    play(state,'guard')
    play(state,'auto')
    play(state,'accept')
    proceed(state)
    assert.deepEqual([state.month,state.phase,state.campaigns.length],[2,'plan',1])
  }
  assert.deepEqual(load(restore),load(s))
})

test('W08 · an undefended city loses trainees to disarmament and stops construction',()=>{
  const s=game(), a=s.cities.C01, d=s.cities.C02
  d.reserve=40
  d.troops.spear=d.troops.bow=0
  const before=households(s)
  assert.equal(applyMilitary(s,{type:'war.train',kind:'bow',city:d.id,n:40},d.owner),undefined)
  assert.equal(war.order(s,march(a.id,d.id,{spear:60})),undefined)
  war.lock(s)
  assert.equal(war.fight(s),false)
  assert.deepEqual([d.owner,d.changed,d.training.length,d.ledger.disarmed,regular(d)],['F1',true,0,40,60])
  assert.equal(households(s),before)
})

test('W09 · starved armies lose wounded first and cannot draft the next month',()=>{
  const s=game(), c=s.cities.C01
  c.wounded.push({n:5,due:3})
  c.recruits=10
  c.grain=105
  s.factions.F1.cash=0
  war.pay(s)
  assert.deepEqual([c.ledger.armyShortage,c.ledger.salaryGap,c.wounded.length,c.recruits,c.penalty],[60,165,0,9,18])
  s.month++
  war.open(s)
  s.factions.F1.cash=500
  assert.ok(war.order(s,{type:'war.recruit',city:c.id,n:1}))
})

test('W10 · six crossings, manual full rescue and automatic five-boat rescue',()=>{
  const auto=evacuate(openCrossing())
  assert.deepEqual([auto.force,auto.reserves,auto.grain,auto.gate,auto.boats],[[4,3],0,4,3,5])
  let manual=openCrossing()
  const spears=[1,3,1,1,5,1,3,2,1,1,3,2], bows=[0,2,3,2,1,2,1,1,3,2,1,2]
  for (let i=0;i<12;i++) {
    const add=[Number(i===5 || i===9),i===6 ? 2 : Number(i===10)]
    assert.ok(crossingDay(manual,{commands:[spears[i],bows[i]],add,camp:'hall'}))
    manual=load(manual)
  }
  assert.deepEqual([manual.force,manual.reserves,manual.grain,manual.gate,manual.boats],[[4,2],1,4,2,6])
  const s=game()
  const a=s.cities.C02,d=s.cities.C01,room=s.cities.C03
  room.owner='F1'
  d.troops.spear=d.troops.bow=d.reserve=0
  s.wars=[pair(a.owner,d.owner)]
  const before=households(s)
  assert.equal(applyMilitary(s,march(a.id,d.id,{spear:60}),a.owner),undefined)
  war.lock(s)
  assert.equal(war.fight(s),true)
  assert.match(war.battleView(s),/battle:auto/)
  s.phase='battle'
  const saved=decode(JSON.stringify({s,orders:[],cid:'C01'})).s
  assert.ok(war.battleAction(saved,'battle:auto'))
  assert.ok(war.battleAction(saved,'battle:accept'))
  assert.equal(war.fight(saved),false)
  assert.equal(saved.cities.C03.ledger.arrivals,100)
  assert.equal(households(saved),before)
})

test('W11 · 20 spears vs 20 cavalry reproduces all eight blows including morale 20',()=>{
  const b=openBattle({left:{units:{spear:20}},right:{units:{horse:20}}})
  deploy(b,0)
  deploy(b,1)
  for (let i=0;i<3;i++) {
    orderBattle(b,['wait','wait'])
    assert.ok(act(b,21,i===0?'stop':'0:spear'))
    if (i<2) assert.ok(act(b,20,'1:horse'))
  }
  assert.deepEqual(b.log.filter(x=>x.damage).map(x=>x.damage),[640,96,270,349,544,34,69,329])
  assert.equal(b.winner,0)
  assert.equal(b.reason,'rout')
  assert.deepEqual(losses(b,0),{counts:{spear:16},dead:2,wounded:2})
  assert.deepEqual(losses(b,1),{counts:{horse:2},dead:8,wounded:10})
})

test('Simultaneous orders from every city conserve all households through multi-front warfare',()=>{
  for (let seed=0;seed<4;seed++) {
    let s=game()
    for (const [i,c] of Object.values(s.cities).entries()) {
      c.wall=i%4*10
      c.reserve=(i+seed)%5*10
      Object.assign(c.troops,{engine:25,navy:10,horse:25})
      c.training=[{n:20,kind:'bow',remaining:1,slot:1}]
      c.recruits=(i%3)*10
      c.wounded=[{n:10,due:3}]
      const neighbors=around(s,c.id)
      const d=neighbors[(seed+i)%neighbors.length]
      const enemy=pair(c.owner,d.owner)
      if (c.owner!==d.owner && !s.wars.includes(enemy)) s.wars.push(enemy)
      const mission=c.owner===d.owner ? 'transfer' : (seed+i)%4 ? 'assault' : 'blockade'
      const command={...march(c.id,d.id,{...c.troops},mission),lead:true}
      assert.equal(applyMilitary(s,command,c.owner),undefined)
    }
    const before=households(s)
    war.lock(s)
    s.phase='battle'
    const automatic=load(s)
    automatic.auto=true
    assert.equal(war.fight(automatic),false)
    while (war.fight(s)) {
      s=decode(JSON.stringify({s,orders:[],cid:'C01'})).s
      assert.ok(war.battleAction(s,'battle:auto'))
      assert.ok(war.battleAction(s,'battle:accept'))
    }
    const dead=s.clashes.flatMap(record=>record.losses).reduce((n,loss)=>n+loss.dead,0)
    assert.equal(households(s)+dead,before)
    assert.deepEqual(load(s.cities),load(automatic.cities))
    assert.deepEqual(load(s.people),load(automatic.people))
    assert.ok(Object.values(s.people).every(p=>p.role!=='field'))
  }
})
