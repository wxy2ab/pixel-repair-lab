import assert from 'node:assert/strict'
import test from 'node:test'
import {advance,newGame,order,proceed} from '../games/jianghan/engine.js'
import {homeCity,routes} from '../games/jianghan/advisor.js'
import {rulers} from '../games/jianghan/realm.js'
import {currentCard} from '../games/jianghan/adventure-rules.js'
import {monthlyPlan} from '../games/jianghan/advisor-plan.js'
import {applyProposal,proposed,itinerary,atVisit} from '../games/jianghan/advisor-itinerary.js'
import {decode} from '../games/jianghan/saves.js'

test('All 72 novice openings in both languages are reproducible, read-only and use legal player orders',()=>{
 for(const scenario of ['standard','frontier','delta'])for(const player of rulers)for(const target of routes){
  let zh
  for(const lang of ['zh','en']){
    const s=newGame({scenario,player,lang})
    s.target=target
    const before=structuredClone(s),plan=proposed(s,[])
    const html=itinerary(s,[],plan)
    assert.equal(s.auto,false)
    assert.equal(s.testing,false)
    assert.deepEqual(s,before)
    assert.ok(plan.steps.length)
    assert.doesNotMatch(html,/undefined|NaN|\[object Object\]/)
    if(lang==='en')assert.doesNotMatch(html,/[\u4e00-\u9fff]/)
    const ops=plan.steps.map(x=>x.o)
    if(lang==='zh')zh=ops
    else assert.deepEqual(ops,zh)
    const manual=structuredClone(s)
    for(const o of ops)assert.equal(order(manual,o),undefined)
    const result=applyProposal(s,[],plan)
    assert.deepEqual(result.s,manual)
    assert.deepEqual(s,before)
    assert.equal(plan.after,manual.factions[player].cash)
    assert.equal(result.orders.length,ops.length)
    assert.ok(!ops.some(o=>o.type==='adventure.decide'))
    if(atVisit(manual)){
      const decision=proposed(result.s,result.orders)
      assert.equal(decision.steps.length,1)
      assert.equal(decision.steps[0].o.type,'adventure.decide')
      assert.equal(order(manual,decision.steps[0].o),undefined)
      const resolved=applyProposal(result.s,result.orders,decision)
      assert.deepEqual(resolved.s,manual)
      assert.equal(proposed(resolved.s,resolved.orders),null)
    }
  }
 }
})

test('Stale proposals, altered amounts, hidden choices and a second full draft are refused',()=>{
 const s=newGame(),before=structuredClone(s)
 const proposal=monthlyPlan(s)
 const modified=structuredClone(proposal)
 modified.steps[0].delta--
 assert.equal(applyProposal(s,[],modified),undefined)
 modified.steps[0].o={type:'war.march',city:'C01',declare:true}
 assert.equal(applyProposal(s,[],modified),undefined)
 const next=applyProposal(s,[],proposal)
 assert.ok(next)
 assert.equal(applyProposal(next.s,next.orders,proposal),undefined)
 assert.deepEqual(s,before)
 assert.equal(order(s,{type:'war.train',city:'C01',kind:'spear',n:40}),undefined)
 assert.equal(applyProposal(s,[],proposal),undefined)
})

test('A player-led visit can be resolved without locking the rest of the month',()=>{
 const s=newGame()
 const o={type:'adventure.go',route:'court',city:'C01',person:'P001'}
 assert.equal(order(s,o),undefined)
 const orders=[{o,label:'visit'}]
 const action=proposed(s,orders)
 assert.equal(action.steps.length,1)
 const card=currentCard(s.adventure.trip)
 assert.ok(action.steps[0].label.includes(card.zh))
 const next=applyProposal(s,orders,action)
 assert.ok(!atVisit(next.s))
 const rest=proposed(next.s,next.orders)
 assert.ok(rest.steps.length)
 assert.ok(!rest.steps.some(x=>x.o.type==='adventure.go'))
})

test('Saving and replaying a novice campaign preserves the ledger, route and all orders',()=>{
 let s=newGame({scenario:'standard',player:'F3',manual:false})
 s.target='military'
 for(let i=0;i<12&&s.phase==='plan';i++){
   const base=s
   let data=applyProposal(base,[],monthlyPlan(base))
   if(!data)data={s:base,orders:[]}
   if(atVisit(data.s))data=applyProposal(data.s,data.orders,proposed(data.s,data.orders))
   const loaded=decode(JSON.stringify({...data,base,cid:homeCity(data.s).id}))
   const replay=structuredClone(loaded.base)
   for(const {o} of loaded.orders)assert.equal(order(replay,o),undefined,o.type)
   assert.deepEqual(JSON.parse(JSON.stringify(replay)),loaded.s)
   assert.ok(!loaded.s.auto&&!loaded.s.testing&&!loaded.s.manual)
   s=loaded.s
   advance(s)
   while(s.phase==='asylum')proceed(s,false)
 }
 assert.ok(s.month>10)
})
test('Ballot guidance distinguishes the first and second votes, a broken pledge and public rival alerts',()=>{
 const s=newGame()
 s.target='politics'
 const html=()=>itinerary(s,[],proposed(s,[]))
 assert.match(html(),/先争首届/)
 s.month=21
 s.factions[s.player].streak={politics:1}
 s.factions.F5.alerts=['economy']
 assert.match(html(),/守住第二届/)
 assert.match(html(),/本月表决/)
 assert.match(html(),/临海正在争取「四海通商」/)
 s.factions[s.player].breach=s.month
 assert.doesNotMatch(html(),/守住第二届/)
 s.lang='en'
 assert.match(html(),/Seek the first ballot/)
})
test('A political trade restraint requires review, excludes pending sales and never applies on the merchant path',()=>{
 const s=newGame()
 s.month=20
 s.target='politics'
 s.factions[s.player].cash=85000
 s.tradeHistory=['C04','C07','C10','C13','C16'].map(to=>({from:'C01',to,seller:s.player,buyer:s.cities[to].owner,item:'wood',value:1900,month:19,n:100}))
 const hold=x=>x.o.type==='politics.sell'&&x.o.off
 const plan=monthlyPlan(s)
 assert.ok(plan.steps.some(hold))
 assert.match(itinerary(s,[],plan),/撤回停销令/)
 s.target='economy'
 assert.ok(!monthlyPlan(s).steps.some(hold))
 s.target='politics'
 assert.equal(order(s,{type:'politics.sell',city:'C01',item:'wood',min:200,off:false}),undefined)
 assert.ok(!monthlyPlan(s).steps.some(hold))
})
