import test from 'node:test'
import assert from 'node:assert/strict'
import {advance,newGame,order} from '../games/jianghan/engine.js'
import {adviser,briefing,homeCity,proactive,question,roadmap,routes,strategy,topics} from '../games/jianghan/advisor.js'
import {consultation,draftCost,followUp,monthlyAdvice} from '../games/jianghan/advisor-view.js'
import {court,payroll} from '../games/jianghan/politics-shared.js'
import {objectives,rulers} from '../games/jianghan/realm.js'
import {decode} from '../games/jianghan/saves.js'
import {tabs} from '../games/jianghan/scenes.js'

const save=(s,orders=[],base=null)=>decode(JSON.stringify({s,cid:homeCity(s).id,orders,base}))
const ids=(s,topic='now',orders=[])=>briefing(s,homeCity(s).id,topic,orders).steps.map(step=>step.id)

test('Every opening, house, language and topic uses the current world without spending or rolling',t=>{
  t.mock.method(Math,'random',()=>assert.fail('Advice consumed a random roll'))
  for(const scenario of ['standard','frontier','delta'])for(const player of rulers)for(const lang of ['zh','en']){
    const s=newGame({scenario,player,lang})
    const before=structuredClone(s)
    const cid=homeCity(s).id
    assert.equal(homeCity(s,'unknown').id,cid)
    assert.ok(adviser(s))
    assert.match(monthlyAdvice(s,cid,[]),lang==='zh'?/军师进言/:/Counsel/)
    for(const topic of topics){
      const b=briefing(s,cid,topic)
      assert.equal(b.topic,topic)
      assert.ok(b.steps.length>=1&&b.steps.length<=3)
      assert.equal(new Set(b.steps.map(v=>v.id)).size,b.steps.length)
      if(routes.includes(topic))assert.equal(b.id,topic)
      for(const step of b.steps){
        assert.equal(s.cities[step.city]?.owner,player,step.id)
        assert.ok(step.title&&step.how&&step.why&&Object.hasOwn(tabs,step.tab),step.id)
        if(step.order)assert.notEqual(draftCost(s,step),null,step.id)
      }
      const html=consultation(s,cid,{topic},[])
      assert.match(html,topic==='strategy'?/adv-road/:/adv-actions/)
      assert.doesNotMatch(html,/undefined|NaN|\[object Object\]/)
      if(lang==='en')assert.doesNotMatch(html,/[\u4e00-\u9fff]/)
    }
    assert.deepEqual(s,before)
  }
})

test('Repeated consultations leave the next real settlement, weather and adventure streams identical',()=>{
  const a=newGame({scenario:'delta',player:'F4',seed:4294967295,manual:false}),b=structuredClone(a)
  for(let i=0;i<3;i++){
    for(const topic of topics)consultation(a,'C11',{topic},[])
    advance(a)
    advance(b)
    assert.deepEqual(a,b)
  }
})

test('Questions recognize owned cities, prioritize specific requests and escape unknown wording',()=>{
  const s=newGame({player:'F4'})
  for(const [q,topic] of [
    ['下一步做什么','now'],['How can I win?','strategy'],['如何守住边防','defense'],
    ['养兵缺粮怎么办','supplies'],['Which quest should I take?','errands'],
    ['怎么出征','military'],['High Protector','politics'],['哪里能出口','economy'],['如何提高民心','welfare']
  ]){
    const answer=question(s,q)
    assert.equal(answer.topic,topic,q)
    assert.equal(answer.unknown,false,q)
  }
  assert.equal(question(s,'柳溪缺粮').cid,'C11')
  assert.equal(question(s,'FOOD in LiUxi').cid,'C11')
  assert.equal(question(s,'朔原缺粮').cid,undefined)
  for(const text of ['Unknown topic','really?','<b>春风</b>']){
    const ask=question(s,text)
    assert.ok(ask.unknown,text)
    const view=consultation(s,'C10',{...ask,text},[])
    assert.match(view,/adv-unknown/)
    assert.doesNotMatch(view,/<b>春风<\/b>/)
  }
})

test('A vacant court, legacy hints and non-planning phases retain usable fallbacks',()=>{
  const s=newGame({guidance:false})
  delete s.counsel
  const old=save(s).s
  assert.equal(proactive(old),false)
  assert.equal(monthlyAdvice(old,'C01',[]),'')
  for(const p of court(old,old.player))p.busy=true
  assert.equal(adviser(old),undefined)
  assert.match(consultation(old,'C01',{topic:'now'},[]),/军师府/)
  old.counsel=true
  assert.match(monthlyAdvice(old,'C01',[]),/adv-month/)
  for(const phase of ['battle','asylum','over']){
    old.phase=phase
    assert.equal(briefing(old,'C01'),null)
    assert.equal(monthlyAdvice(old,'C01',[]),'')
    assert.equal(consultation(old,'C01',{},[]),'')
  }
})

test('Campaign thresholds, September windows and free play follow the active victory rules',()=>{
  for(const classic of [true,false]){
    const s=newGame({classic,player:'F5'})
    const plan=strategy(s),market=objectives(s).find(x=>x.id==='economy')
    assert.equal(plan.target,'economy')
    assert.deepEqual(plan.byId.economy.metrics.map(v=>v[2]),[market.target_a,market.target_b,market.target_c,market.target_d,market.target_e])
    assert.equal(plan.byId.economy.goal.streak,classic?3:6)
    assert.match(consultation(s,'C13',{topic:'strategy',path:'economy'},[]),classic?/18,000/:/42,000/)
    s.month=117
    assert.equal(strategy(s).byId.economy.late,!classic)
  }
  const s=newGame()
  s.month=105
  assert.equal(strategy(s).byId.politics.late,false)
  s.month=106
  assert.equal(strategy(s).byId.politics.late,true)
  s.month=109
  assert.equal(ids(s)[0],'score')
  s.factions.F1.streak={politics:1}
  assert.equal(strategy(s).byId.politics.late,false)
  s.month=118
  assert.equal(strategy(s).byId.politics.late,true)
  s.sandbox=true
  assert.ok(!ids(s).includes('score'))
  assert.match(roadmap(s,strategy(s),'politics').watch,/自由演进/)
})

test('Food and payroll outrank an encounter, a due commission and a public warning',()=>{
  const s=newGame({testing:true,manual:false})
  const offer=s.adventure.offers.find(o=>o.key==='justice')
  assert.equal(order(s,{type:'adventure.quest',key:offer.key,until:offer.until,accept:true}),undefined)
  const due=s.adventure.active[0].due
  for(let turn=s.month;turn<due;turn++)advance(s)
  assert.equal(s.month,due)
  const rival=s.factions.F3
  rival.warning=true
  rival.alerts=['military']
  assert.deepEqual(ids(s).slice(0,2),['deadline','rival'])
  assert.equal(order(s,{type:'adventure.go',city:'C01',route:'court',person:'P001'}),undefined)
  assert.deepEqual(ids(s,'errands').slice(0,2),['decision','deadline'])
  assert.equal(ids(s)[0],'decision')
  s.factions.F1.cash=0
  s.cities.C01.tax='exempt'
  s.cities.C01.grain=0
  const b=briefing(s,'C01')
  assert.equal(b.urgent.length,2)
  assert.deepEqual(b.steps.slice(0,2),b.urgent)
  assert.equal(b.steps[2].id,'decision')
  assert.doesNotMatch(consultation(s,'C01',{topic:'military'},[]),/ask:draft:/)
  s.sandbox=true
  assert.equal(briefing(s,'C01').rival,undefined)
})

test('An unavoidable breach loses this September and the last recorded ballot cannot carry over',()=>{
  const s=newGame()
  for(const month of [105,106]){
    s.month=month
    s.factions.F1.streak={politics:1}
    s.factions.F1.breach=month
    const plan=strategy(s)
    assert.equal(plan.byId.politics.streak,1)
    assert.equal(plan.byId.politics.usable,0)
    assert.equal(plan.byId.politics.late,true)
    assert.notEqual(plan.pick.id,'politics')
    assert.equal(ids(s)[0],'score')
  }
  s.month=120
  assert.doesNotMatch(consultation(s,'C01',{topic:'strategy'},[]),/军师建议/)
})

test('Multiple commissions due this month show together, with a separate warning for delivery',()=>{
  const s=newGame()
  const due=key=>({city:'C01',key,due:s.month,n:0})
  s.adventure.active=[due('battle'),due('study')]
  const task=()=>briefing(s,'C01','errands').steps[0]
  assert.match(task().why,/赢得 1 场战斗/)
  assert.match(task().why,/研究收入/)
  assert.doesNotMatch(task().how,/交付/)
  s.adventure.active.push(due('relief'))
  assert.match(task().title,/3 项/)
  assert.match(task().how,/交付/)
  s.adventure.active[2].n=1
  assert.doesNotMatch(task().why,/550/)
})

test('Only valid low-risk proposals can be priced and they must leave payroll intact',()=>{
  const s=newGame()
  const cost=o=>draftCost(s,{order:{city:'C01',...o}})
  const scout={type:'war.scout',to:'C02'}
  const before=structuredClone(s)
  assert.equal(cost(scout),20)
  assert.equal(cost({type:'war.train',kind:'spear',n:40}),120)
  assert.equal(cost({type:'politics.letter',kind:'commerce',other:'N02'}),60)
  assert.equal(cost({type:'economy.policy',field:'tax',value:'light'}),0)
  for(const o of [
    {type:'war.march',to:'C02',declare:true,mission:'assault',units:{spear:60,bow:40}},
    {type:'war.recruit',n:40},{type:'war.train',kind:'horse',n:9000},
    {type:'politics.letter',kind:'alliance',other:'N02'},
    {type:'economy.policy',field:'tax',value:'heavy'},
    {type:'economy.policy',field:'ration',value:'crisis'},
    {type:'economy.policy',field:'welcome',value:true,city:'C02'},
    {type:'adventure.go',route:'court',person:'P001'}
  ])assert.equal(cost(o),null,o.type)
  assert.deepEqual(s,before)
  s.factions.F1.cash=payroll(s,'F1')+19
  assert.equal(cost(scout),null)
  s.factions.F1.cash++
  assert.equal(cost(scout),20)
  s.phase='battle'
  assert.equal(cost(scout),null)
})

test('A real counsel draft survives save, replay and reassessment without changing the base world',()=>{
  const s=newGame({player:'F4',guidance:true})
  s.counsel=false
  const base=structuredClone(s),cid=homeCity(s).id
  const tip=briefing(s,cid,'welfare').steps.find(q=>q.order)
  const delta=-draftCost(s,tip)
  assert.equal(order(s,tip.order),undefined)
  const orders=[{advice:tip.id,o:tip.order,label:tip.title,delta}]
  const saved=save(s,orders,base)
  assert.equal(saved.s.counsel,false)
  assert.equal(proactive(saved.s),false)
  assert.equal(saved.orders[0].advice,tip.id)
  assert.ok(!ids(saved.s,'welfare',saved.orders).includes(tip.id))
  assert.match(consultation(saved.s,cid,{topic:'welfare'},saved.orders),/undo:0/)
  const lesson={title:tip.title,how:tip.how,lang:s.lang,count:0}
  assert.ok(followUp(base,lesson,[]).includes(tip.how))
  assert.match(followUp(saved.s,lesson,saved.orders),/重新审议/)
  assert.equal(saved.base.cities[cid].tax,'standard')
  assert.equal(order(saved.base,saved.orders[0].o),undefined)
  assert.deepEqual(saved.base,saved.s)
  assert.equal(save({...s,counsel:true}).s.counsel,true)
  assert.throws(()=>save({...s,counsel:'false'}))
  assert.throws(()=>save(s,orders,{...base,counsel:1}))
  for(const advice of [{},'x'.repeat(101)])assert.throws(()=>save(s,[{...orders[0],advice}],base))
})
