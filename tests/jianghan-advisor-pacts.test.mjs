import test from 'node:test'
import assert from 'node:assert/strict'
import {cities} from '../games/jianghan/core.js'
import {newGame,order} from '../games/jianghan/engine.js'
import {rulers} from '../games/jianghan/realm.js'
import {relation,payroll} from '../games/jianghan/politics-shared.js'
import {politicsAdvice,tradeAdvice} from '../games/jianghan/advisor-pacts.js'

const topics=[politicsAdvice,tradeAdvice]

test('Political and trade advice stays read-only and any drafts work through real player orders',()=>{
  for(const scenario of ['standard','frontier','delta'])for(const player of rulers)for(const lang of ['zh','en']){
    const s=newGame({scenario,player,lang}), home=cities(s,player)[0], before=structuredClone(s)
    for(const advice of topics){
      const cards=advice(s,home)
      assert.ok(cards.length>=2&&cards.length<=3)
      assert.equal(new Set(cards.map(c=>c.id)).size,cards.length)
      assert.deepEqual(cards,advice(s,home))
      for(const card of cards){
        assert.equal(s.cities[card.city].owner,player)
        assert.match(card.why,/\d/)
        for(const key of ['title','why','how']){
          assert.ok(card[key].length)
          assert.doesNotMatch(card[key],/undefined|NaN|[<>]/)
          if(lang==='en')assert.doesNotMatch(card[key],/[\u4e00-\u9fff]/)
        }
        if(!card.order)continue
        const copy=structuredClone(s)
        assert.equal(card.order.kind,'commerce')
        assert.equal(card.order.other,card.local.target)
        assert.equal(order(copy,card.order),undefined)
        assert.ok(copy.factions[player].cash>=2*payroll(copy,player))
        assert.ok(!advice(copy,home).some(c=>c.order?.other===card.order.other))
      }
    }
    assert.deepEqual(s,before)
  }
})

test('A one-ballot district leads from trade to alliance, endorsement and renewal',()=>{
  const s=newGame(), c=s.cities.C01
  const first=()=>politicsAdvice(s,c)[0]
  assert.equal(first().order.other,'N02')
  assert.match(first().why,/1\/2/)
  s.factions.F1.rep=80
  const pact=relation(s,'F1','N02')
  pact.until.commerce=12
  pact.affinity=20
  assert.equal(first().id,'courtesy-N02')
  pact.affinity=80
  assert.equal(first().id,'pact-alliance-N02')
  assert.equal(first().order,undefined)
  pact.until.alliance=12
  assert.equal(first().id,'pact-endorse-N02')
  assert.equal(first().order,undefined)
  s.month=9
  Object.assign(pact,{backer:'N02',candidate:'F1',until:{alliance:10,endorse:15}})
  assert.match(first().title,/续签/)
  const ballot=politicsAdvice(s,c).at(-1)
  assert.match(ballot.title,/本月/)
  assert.match(ballot.why,/1\/6/)
  c.approval=54
  assert.equal(first().id,'restore-C01')
  assert.match(politicsAdvice(s,c).at(-1).why,/0\/6/)
})

test('An action limit, payroll or pending letter blocks a repeated proposal',()=>{
  for(const advice of topics){
    const s=newGame(),c=s.cities.C01,f=s.factions.F1
    const card=advice(s,c).find(x=>x.order)
    s.letters.push({a:card.order.other,b:s.player,month:s.month-1,kind:'commerce'})
    assert.ok(!advice(s,c).some(x=>x.order?.other===card.order.other))
    s.letters=[]
    f.actions=['N03','F2']
    assert.ok(advice(s,c).every(x=>!x.order))
    f.actions=[]
    f.cash=2*payroll(s,s.player)+59
    assert.ok(advice(s,c).every(x=>!x.order))
  }
})

test('A profitable quote is navigable, respects pending purchases and uses both trade rulesets',()=>{
  const s=newGame({scenario:'delta'}),c=s.cities.C01,d=s.cities.C10
  s.factions.F1.actions=['F2','F3']
  c.iron=c.market.stock.iron=0
  d.iron=d.market.stock.iron=400
  d.market.price.iron=600
  c.market.price.iron=1800
  const list=()=>tradeAdvice(s,c)
  const pick=list().find(a=>a.id==='purchase-C01-C10-iron')
  const {qty:n,from,item,limit,road:path}=pick.local
  assert.equal(pick.order,undefined)
  assert.equal(order(s,{type:'politics.buy',from,to:c.id,city:c.id,item,n,limit,path}),undefined)
  assert.ok(!list().some(a=>a.id===pick.id))
  assert.match(list().at(-1).why,/42000/)
  s.classic=true
  assert.match(list().at(-1).why,/18000/)
  c.buildings.market=0
  assert.equal(list()[0].tab,'build')
})
