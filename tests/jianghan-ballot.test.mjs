import test from 'node:test'
import assert from 'node:assert/strict'
import {cities,around} from '../games/jianghan/core.js'
import {relation} from '../games/jianghan/politics-shared.js'
import {newGame,advance,proceed,order} from '../games/jianghan/engine.js'
import {monthlyPlan,visitDecision} from '../games/jianghan/advisor-plan.js'
import {ballotPolicy,contestValue,openFronts} from '../games/jianghan/advisor-ballot.js'
import {foreign} from '../games/jianghan/advisor-foreign.js'
import {rulers} from '../games/jianghan/realm.js'

test('A pledge must not consume the renewal window of an ally worth two counties',()=>{
 const s=newGame({player:'F6'})
 s.target='politics'
 s.month=24
 Object.assign(s.factions.F6,{rep:84,cash:30000,stats:{votes:3}})
 s.cities.C22.owner=s.cities.C23.owner='F3'
 for(const id of ['C07','C08','C22','C23'])Object.assign(s.cities[id],{approval:80,order:80})
 Object.assign(s.factions.F3,{stats:{votes:2},rep:80})
 Object.assign(relation(s,'F6','F3'),{affinity:80,until:{alliance:26,commerce:34}})
 const list=[]
 foreign(s,(o,zh)=>{
   if(order(s,o))return false
   list.push({o,zh})
   return true
 },ballotPolicy(s))
 const send=list.filter(x=>x.o.other==='F3')
 assert.equal(send.length,1)
 assert.equal(send[0].o.kind,'alliance')
 assert.match(send[0].zh,/续盟/)
 assert.doesNotMatch(send[0].zh,/undefined/)
})

test('Opening posture is seed-independent and allied borders stay protected',()=>{
 for(const scenario of ['standard','frontier','delta'])for(const player of rulers){
   const s=newGame({scenario,player})
   s.target='politics'
   const policy=ballotPolicy(s)
   assert.deepEqual(policy,ballotPolicy(newGame({scenario,player,seed:39401})))
   assert.ok(policy.limit<10)
   const own=cities(s,player)
   const d=own.flatMap(c=>around(s,c.id)).find(c=>c.owner.startsWith('N'))
   assert.ok(openFronts(s,policy,own).has(d.owner))
   relation(s,player,d.owner).until.alliance=s.month+6
   assert.ok(!openFronts(s,policy,own).has(d.owner))
   const ops=monthlyPlan(s).steps.map(x=>x.o)
   assert.ok(!ops.some(o=>o.type==='war.march'&&o.to===d.id))
   if(policy.coalition&&own.length===2&&own.every(t=>t.county===d.county))
     assert.ok(contestValue(policy,own,d,s.factions[d.owner])<0)
 }
})

function campaign(legacyPolitics){
 const s=newGame({player:'F6',scenario:'standard',manual:false})
 s.target='politics'
 const ballots=[]
 let maximum=0
 while(s.phase==='plan'){
   assert.ok(!s.auto&&!s.testing)
   const month=s.month
   const follow=plan=>{
     for(const {o} of plan.steps)assert.equal(order(s,structuredClone(o)),undefined)
   }
   follow(monthlyPlan(s,{legacyPolitics}))
   if(s.adventure.trip?.choice===null)follow(visitDecision(s))
   advance(s)
   while(s.phase==='asylum')proceed(s,false)
   const r=s.factions.F6.stats
   maximum=Math.max(maximum,r.owned)
   if(month%12===9)ballots.push(r.votes)
 }
 return {...s.result,maximum,ballots}
}

test('Bashan in River Dawn wins outright on the player path, not merely by securing two ballots',()=>{
 const before=campaign(true)
 assert.deepEqual(before.ballots,[1,3,6,8])
 assert.equal(before.winner,'F3')
 assert.equal(before.maximum,4)
 const after=campaign(false)
 assert.equal(after.winner,'F6')
 assert.ok(after.paths.includes('politics'))
 assert.ok(after.maximum<=6)
 assert.ok(after.ballots.slice(-2).every(n=>n>=6))
})
test('The political adviser orders domestic grain for a spring shortfall without double-booking or spending payroll',()=>{
 const s=newGame({player:'F6'})
 s.target='politics'
 const [home,other]=cities(s,s.player)
 other.grain=850
 other.market.stock.grain=850
 const ship=()=>monthlyPlan(s).steps.find(step=>step.o.type==='politics.buy'&&step.o.item==='grain'&&step.o.to===other.id&&step.o.from===home.id)
 const relief=ship()
 assert.ok(relief)
 assert.equal(relief.o.n,200)
 assert.ok(relief.o.limit>0)
 assert.match(relief.label,/本月预计缺 150 粮/)
 assert.equal(order(s,relief.o),undefined)
 assert.equal(ship(),undefined)
 const scarce=newGame({player:'F6'})
 scarce.target='politics'
 for(const c of cities(scarce,scarce.player))c.grain=850
 assert.ok(!monthlyPlan(scarce).steps.some(step=>step.o.type==='politics.buy'&&step.o.from===home.id))
})
