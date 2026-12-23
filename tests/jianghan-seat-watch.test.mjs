import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order,advance,proceed} from '../games/jianghan/engine.js'
import {around,cities,regular} from '../games/jianghan/core.js'
import {relation} from '../games/jianghan/politics-shared.js'
import {ballotPolicy,openFronts,seatNeighbor,exposedReserve} from '../games/jianghan/advisor-ballot.js'
import {monthFocus} from '../games/jianghan/advisor-itinerary.js'
import {monthlyPlan,visitDecision} from '../games/jianghan/advisor-plan.js'
import {standing} from '../games/jianghan/realm.js'

function play(s){
  function follow(plan){
    for(const {o} of plan.steps)assert.equal(order(s,structuredClone(o)),undefined)
  }
  follow(monthlyPlan(s))
  if(s.adventure.trip?.choice===null)follow(visitDecision(s))
  advance(s)
  while(s.phase==='asylum')proceed(s,false)
}

test('The first envoy covers the exposed seat. Pending letters never substitute for a pact',()=>{
  const s=newGame({scenario:'standard',player:'F1',manual:false})
  s.target='politics'
  const plan=monthlyPlan(s)
  const request=plan.steps.find(v=>v.o.kind==='commerce'&&v.o.other==='F4')
  assert.ok(request)
  assert.match(monthFocus(s),/江陵.*100.*180/)
  assert.ok(!monthlyPlan(s,{legacyV10:true}).steps.some(v=>v.o.other==='F4'))
  play(s)
  assert.ok(s.letters.some(v=>v.a===s.player&&v.b==='F4'&&v.kind==='commerce'))
  assert.equal(seatNeighbor(s,s.cities.C01,ballotPolicy(s)),'F4')
  assert.match(monthFocus(s),/函件/)
  play(s)
  assert.equal(seatNeighbor(s,s.cities.C01,ballotPolicy(s)),undefined)
  assert.match(monthFocus(s),/江陵.*商约.*60/)
  s.lang='en'
  assert.match(monthFocus(s),/Trade with .*60 defenders/)
})

test('If the agreement is missing the march must leave a full garrison behind',()=>{
  const s=newGame({scenario:'standard',player:'F1',manual:false})
  s.target='politics'
  for(let i=0;i<3;i++)play(s)
  const home=s.cities.C01
  const attack=()=>monthlyPlan(s).steps.find(({o})=>o.city===home.id&&o.type==='war.march'&&o.mission==='assault')
  assert.ok(attack())
  relation(s,'F1','F4').until={}
  assert.equal(seatNeighbor(s,home,ballotPolicy(s)),'F4')
  assert.ok(!attack())
  home.troops.bow+=200
  const raised=attack()
  assert.ok(raised)
  assert.ok(regular(home)-Object.values(raised.o.units).reduce((a,b)=>a+b,0)>=exposedReserve)
  assert.equal(exposedReserve,180)
  assert.equal(seatNeighbor(s,home,ballotPolicy(s,false,true)),undefined)
})

test('A six-town merchant with a pending pledge waits for the early ballot before approaching neighbors',()=>{
  const s=newGame({scenario:'delta',player:'F5',manual:false})
  s.target='politics'
  s.month=21
  for(const id of ['C01','C02','C04','C05'])s.cities[id].owner=s.player
  const own=cities(s,s.player)
  for(const c of own)Object.assign(c,{approval:90,order:90,foodGap:0})
  assert.equal(standing(s,s.player).votes,3)
  const d=own.flatMap(c=>around(s,c.id)).find(c=>c.owner.startsWith('N'))
  const deferred=()=>openFronts(s,ballotPolicy(s),own).has(d.owner)
  assert.ok(!deferred())
  s.letters.push({a:s.player,b:'F4',kind:'endorse',month:20})
  assert.ok(deferred())
  assert.match(monthFocus(s),/先看表决/)
  assert.ok(!openFronts(s,ballotPolicy(s,false,true),own).has(d.owner))
  s.month=22
  assert.ok(!deferred())
})

test('Trade restraint responds to partner coverage, county votes and an active trade streak',()=>{
  const s=newGame({scenario:'standard',player:'F5',manual:false})
  s.target='politics'
  s.month=23
  s.factions.F5.cash=70000
  for(const id of ['C01','C02'])s.cities[id].owner=s.player
  for(const c of cities(s,s.player))Object.assign(c,{approval:90,order:90,foodGap:0})
  assert.equal(standing(s,s.player).votes,2)
  s.tradeHistory=['C04','C07','C10'].map(to=>({from:'C13',to,seller:'F5',buyer:s.cities[to].owner,item:'wood',value:2100,month:21,n:100}))
  const holds=options=>monthlyPlan(s,options).steps.filter(v=>v.o.type==='politics.sell'&&v.o.off)
  assert.equal(holds().length,0)
  assert.ok(holds({legacyV10:true}).length)
  s.factions.F5.streak={economy:1}
  assert.ok(holds().length)
  s.target='economy'
  assert.equal(holds().length,0)
})
test('Redistribute a crowded county garrison only while the destination can receive it',()=>{
  const s=newGame({scenario:'standard',player:'F5',seed:1527790360,manual:false})
  s.target='politics'
  for(let i=1;i<15;i++)play(s)
  const relief=options=>monthlyPlan(s,options).steps.find(v=>v.o.mission==='transfer')
  assert.equal(relief({legacyV10:true}),undefined)
  const move=relief()
  assert.equal(move.o.city,'C19')
  assert.equal(move.o.to,'C13')
  const n=Object.values(move.o.units).reduce((a,b)=>a+b,0)
  assert.equal(n,61)
  assert.equal(regular(s.cities.C19)-n,106)
  assert.match(move.label,/广泽.*46.*61.*临海.*106/)
  const backup=structuredClone(s)
  s.cities.C13.grain=0
  assert.notEqual(relief()?.o.to,'C13')
  play(backup)
  assert.equal(backup.month,16)
})

test('A late burst in trade matters near the sixth county vote, an old shipment does not',()=>{
  const s=newGame({scenario:'standard',player:'F5',manual:false})
  s.target='politics'
  s.month=23
  s.factions.F5.cash=70000
  for(const id of ['C01','C02','C04','C05','C07','C08','C10','C11'])s.cities[id].owner=s.player
  for(const c of cities(s,s.player))Object.assign(c,{approval:90,order:90,foodGap:0})
  const holds=month=>{
    s.tradeHistory=['C03','C06','C09','C16'].map(to=>({from:'C13',to,seller:'F5',buyer:s.cities[to].owner,item:'wood',value:1600,month,n:100}))
    return monthlyPlan(s).steps.filter(v=>v.o.type==='politics.sell'&&v.o.off)
  }
  assert.equal(standing(s,s.player).votes,5)
  assert.equal(holds(15).length,0)
  assert.match(holds(22)[0].label,/近三个月成交 6400 文/)
  s.lang='en'
  assert.match(holds(22)[0].label,/last three months/)
})
test('The quarterly forecast warns of a trade win without counting old deals as recent growth',()=>{
  const s=newGame({scenario:'standard',player:'F5',manual:false})
  s.target='politics'
  s.month=23
  s.factions.F5.cash=70000
  for(const id of ['C01','C02'])s.cities[id].owner=s.player
  for(const c of cities(s,s.player))Object.assign(c,{approval:90,order:90,foodGap:0})
  const sales=value=>{
    s.tradeHistory=['C04','C07','C10','C16'].map((to,i)=>({
      from:'C13',to,seller:'F5',buyer:s.cities[to].owner,item:'wood',n:100,
      month:i<2?15:22,value:i<2?2100:value
    }))
    return monthlyPlan(s).steps.filter(v=>v.o.type==='politics.sell'&&v.o.off)
  }
  assert.equal(sales(1000).length,0)
  assert.match(sales(1500)[0].label,/3000 文.*到期旧单.*7200/)
  s.lang='en'
  assert.match(sales(1500)[0].label,/older deals expire/)
  s.month=25
  assert.equal(sales(1500).length,0)
})
