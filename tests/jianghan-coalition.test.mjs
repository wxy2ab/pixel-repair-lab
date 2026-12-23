import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order,advance,proceed} from '../games/jianghan/engine.js'
import {ballotPolicy,openFronts} from '../games/jianghan/advisor-ballot.js'
import {cities,around} from '../games/jianghan/core.js'
import {relation} from '../games/jianghan/politics-shared.js'
import {monthlyPlan,visitDecision} from '../games/jianghan/advisor-plan.js'
import {monthFocus} from '../games/jianghan/advisor-itinerary.js'

function political(player='F1',scenario='standard'){
  const s=newGame({player,scenario,manual:false})
  s.target='politics'
  return s
}

test('A one-seat start seeks multi-county sponsors in all three scenarios, without changing V9',()=>{
  for(const scenario of ['standard','frontier','delta']){
    const s=political('F1',scenario)
    assert.equal(ballotPolicy(s,true).limit,8)
    const policy=ballotPolicy(s)
    assert.equal(policy.limit,6)
    assert.equal(policy.rival,null)
    assert.equal(policy.coalition,true)
    assert.match(monthFocus(s),/单城起家/)
    assert.ok(!openFronts(s,policy,cities(s,s.player)).has('F5'))
    assert.equal(ballotPolicy(political('F3',scenario)).lone,false)
  }
})

test('A merchant house at its cap can court nearby neutrals without opening new wars',()=>{
  const s=political('F5')
  const own=()=>cities(s,s.player)
  for(const id of ['C01','C02','C04','C05'])s.cities[id].owner=s.player
  assert.equal(own().length,6)
  const neighbor=own().flatMap(c=>around(s,c.id)).find(c=>c.owner.startsWith('N'))
  assert.ok(openFronts(s,ballotPolicy(s,true),own()).has(neighbor.owner))
  assert.ok(!openFronts(s,ballotPolicy(s),own()).has(neighbor.owner))
  assert.ok(!monthlyPlan(s).steps.some(({o})=>o.type==='politics.war'))
})

test('The monthly brief names a pivotal pact and respects inclusive expiry and a spare vote',()=>{
  const s=political()
  s.month=7
  for(const c of [s.cities.C01,s.cities.C02,s.cities.C03])Object.assign(c,{approval:80,order:80,foodGap:0})
  const r=relation(s,'F1','N02')
  Object.assign(r,{backer:'N02',candidate:'F1',until:{alliance:14,endorse:8}})
  assert.match(monthFocus(s),/清江郡.*新禾.*拥立.*2 个月/)
  r.until.endorse=9
  assert.doesNotMatch(monthFocus(s),/这票依赖/)
  r.until.alliance=8
  s.lang='en'
  assert.match(monthFocus(s),/J1 depends on .*alliance has 2 months/)
  s.cities.C03.owner='F1'
  assert.doesNotMatch(monthFocus(s),/depends on/)
  r.until.alliance=0
  s.lang='zh'
  s.cities.C03.approval=45
  assert.match(monthFocus(s),/清江郡.*石津.*45.*55/)
  s.cities.C03.foodGap=1
  assert.match(monthFocus(s),/补足口粮/)
  s.cities.C01.owner='F4'
  assert.match(monthFocus(s),/失去全部郡治/)
})

test('Political export controls allow for settlement lag and do not displace manual offers',()=>{
  const s=political()
  s.month=23
  s.factions.F1.cash=50000
  s.tradeHistory=['C04','C07','C10'].map(to=>({from:'C01',to,seller:s.player,buyer:s.cities[to].owner,item:'wood',value:2100,month:21,n:100}))
  const held=options=>monthlyPlan(s,options).steps.some(({o})=>o.type==='politics.sell'&&o.off&&o.item==='wood')
  assert.ok(!held({legacyV9:true}))
  assert.ok(held())
  s.month=22
  assert.ok(!held())
  s.month=23
  assert.equal(order(s,{type:'politics.sell',city:'C01',item:'wood',min:200,off:false}),undefined)
  assert.ok(!held())
})

test('Linchuan on seed 3359311144 loses the seat in V9, recovers it in V10 and holds it in V11 and V12',()=>{
  for(const version of [9,10,11,12]){
    const legacyV9=version===9,legacyV10=version===10
    const w=newGame({scenario:'standard',seed:3359311144,player:'F1',manual:false})
    w.target='politics'
    const ballots=[]
    while(w.phase==='plan'){
      const month=w.month
      const follow=plan=>{for(const {o} of plan.steps)assert.equal(order(w,structuredClone(o)),undefined)}
      follow(monthlyPlan(w,{legacyV9,legacyV10,legacyV11:version===11}))
      if(w.adventure.trip?.choice===null)follow(visitDecision(w))
      advance(w)
      while(w.phase==='asylum')proceed(w,false)
      if(month===10)assert.equal(w.factions.F1.stats.seats,version>=11?1:0)
      if(version>=11)assert.equal(w.cities.C01.owner,w.player)
      if(month===39)assert.equal(w.factions.F1.stats.seats,legacyV9?0:1)
      if(month%12===9)ballots.push(w.factions.F1.stats.votes)
    }
    if(legacyV9)assert.equal(w.result.winner,'F4')
    else{
      assert.equal(w.result.winner,'F1')
      assert.ok(w.result.paths.includes('politics'))
      assert.equal(w.result.month,version===12?45:57)
      if(legacyV10)assert.deepEqual(ballots.slice(-2),[6,8])
      else assert.ok(ballots.slice(-2).every(v=>v>=6))
    }
  }
})

test('A seatless house keeps a path home while respecting a binding alliance',()=>{
  const s=political()
  s.cities.C01.owner='F4'
  s.cities.C03.owner=s.player
  const canRecover=()=>openFronts(s,ballotPolicy(s),cities(s,s.player)).has('F4')
  assert.ok(canRecover())
  assert.match(monthFocus(s),/暂不与江陵新签条约/)
  assert.ok(!monthlyPlan(s).steps.some(({o})=>o.type==='politics.letter'&&o.other==='F4'))
  relation(s,s.player,'F4').until.alliance=15
  assert.ok(!canRecover())
  assert.ok(!monthlyPlan(s).steps.some(({o})=>o.type==='war.march'&&o.to==='C01'))
})
