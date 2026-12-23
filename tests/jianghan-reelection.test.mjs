import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order,advance,proceed} from '../games/jianghan/engine.js'
import {pair} from '../games/jianghan/core.js'
import {objectives,warningText} from '../games/jianghan/realm.js'
import {relation} from '../games/jianghan/politics-shared.js'
import {monthlyPlan,visitDecision} from '../games/jianghan/advisor-plan.js'
import {monthFocus} from '../games/jianghan/advisor-itinerary.js'
import {closestRival,electionOutlook,raceAdvice} from '../games/jianghan/advisor-reelection.js'
import {briefing,question,strategy} from '../games/jianghan/advisor.js'

const opening=seed=>{
  const s=newGame({player:'F1',scenario:'standard',manual:false,seed})
  s.target='politics'
  return s
}
function back(s,b,end){
  Object.assign(relation(s,s.player,b),{
    backer:b,candidate:s.player,until:{alliance:end+3,endorse:end}
  })
}
function alert(s,id,path,month){
  const f=s.factions[id],goal=objectives(s).find(t=>t.id===path)
  Object.assign(f,{warning:true,alerts:[path]})
  s.logs.push({month,zh:warningText(f,goal)})
}

test('A public warning only counts its current run. Sort by the next possible win, not realm order',()=>{
  const s=opening(2)
  s.month=39
  s.factions.F1.streak={politics:1}
  alert(s,'F3','military',30)
  alert(s,'F3','military',38)
  alert(s,'F4','welfare',33)
  alert(s,'F5','economy',37)
  const threat=closestRival(s)
  assert.equal(threat.id,'F4')
  assert.equal(threat.due,39)
  assert.match(monthFocus(s),/江陵.*本月末.*万民来归/)
  const before=raceAdvice(s,strategy(s))
  s.factions.F4.streak={welfare:0,military:2}
  s.factions.F3.stats={owned:26,trade:999999}
  assert.deepEqual(raceAdvice(s,strategy(s)),before)
  s.factions.F4.alerts=[]
  assert.equal(closestRival(s).due,40)
  assert.equal(briefing(s,'C01').rival.id,'rival')
  assert.match(monthFocus(s),/朔原.*40 月/)
  s.factions.F3.alerts=[]
  assert.equal(closestRival(s).due,42)
  s.logs=[]
  assert.equal(closestRival(s).due,undefined)
  assert.doesNotMatch(monthFocus(s),/最早第/)
  s.sandbox=true
  assert.equal(closestRival(s),undefined)
  assert.equal(raceAdvice(s,strategy(s)),undefined)
})

test('A county with two expiring partners loses only one vote, when its second town lapses',()=>{
  const s=opening(2)
  s.month=34
  s.factions.F1.streak={politics:1}
  for(const c of Object.values(s.cities))Object.assign(c,{approval:90,order:90,foodGap:0})
  back(s,'N02',37)
  back(s,'N03',42)
  const report=electionOutlook(s,45)
  assert.equal(report.risks.length,1)
  assert.equal(report.risks[0].end,42)
  assert.equal(report.through,report.current-1)
  assert.match(monthFocus(s),/若不续签/)
  s.deals[pair('F1','N03')].until.endorse=45
  assert.equal(electionOutlook(s,45).risks.length,0)
  assert.equal(question(s,'怎么保住连任').topic,'politics')
  assert.equal(question(s,'How do I secure re-election?').topic,'politics')
})

test('An allied rival keeps its pledge and receives a warning in both languages',()=>{
  const s=opening(2)
  s.month=34
  s.factions.F1.streak={politics:1}
  back(s,'F5',48)
  alert(s,'F5','economy',33)
  assert.match(monthFocus(s),/临海.*38 月.*勿毁约/)
  s.lang='en'
  assert.match(monthFocus(s),/month 38.*Keep the pact/)
  const plan=monthlyPlan(s)
  assert.ok(!plan.steps.some(({o})=>o.type==='politics.break'||o.declare&&s.cities[o.to].owner==='F5'))
})

function play(seed,check){
  const s=opening(seed)
  let first=0,hasBreach=false
  function submit(plan){
    for(const {o} of plan.steps)assert.equal(order(s,structuredClone(o)),undefined)
  }
  while(s.phase==='plan'){
    const m=s.month
    const plan=monthlyPlan(s)
    check(s,plan.steps)
    submit(plan)
    if(s.adventure.trip?.choice===null)submit(visitDecision(s))
    advance(s)
    while(s.phase==='asylum')proceed(s,false)
    assert.equal(s.cities.C01.owner,'F1')
    if(!first&&s.factions.F1.streak?.politics)first=m
    if(s.factions.F1.breach===m)hasBreach=true
  }
  assert.equal(hasBreach,false)
  assert.equal(first,33)
  assert.equal(s.result.winner,'F1')
  assert.ok(s.result.paths.includes('politics'))
  assert.equal(s.result.month,45)
}

test('Keep the trade pact, compete with domestic goods and preserve the second ballot',()=>{
  let seen=false
  play(4065814629,(s,steps)=>{
    if(steps.some(x=>x.label.includes('客源')))seen=true
    assert.ok(!steps.some(x=>x.o.type==='politics.break'))
  })
  assert.ok(seen)
})

test('Reserve strategic goods before a militarist takes its tenth town',()=>{
  play(2738046284,(s,steps)=>{
    if(s.month!==22)return
    const materials=steps.filter(t=>t.o.type==='politics.sell'&&t.o.off)
    assert.deepEqual(new Set(materials.map(x=>x.o.item)),new Set(['horse','iron']))
    assert.ok(materials.every(t=>t.label.includes('朔原')))
    assert.ok(!monthlyPlan(s,{legacyV11:true}).steps.some(t=>t.label.includes('留作军备')))
  })
})

test('Only buy horses at an affordable first ballot and respect existing purchases',()=>{
  play(625467,(s,steps)=>{
    if(s.month!==33)return
    const horses=plan=>plan.filter(t=>t.o.type==='politics.buy'&&t.o.item==='horse')
    const bids=horses(steps)
    assert.equal(bids.length,2)
    assert.equal(bids.reduce((v,t)=>v+t.o.n,0),47)
    const guarded=structuredClone(s)
    guarded.factions.F3.alerts=['economy']
    assert.equal(horses(monthlyPlan(guarded).steps).length,0)
    const manual=structuredClone(s)
    assert.equal(order(manual,structuredClone(bids[0].o)),undefined)
    assert.equal(horses(monthlyPlan(manual).steps).length,0)
  })
})
