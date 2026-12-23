import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order} from '../games/jianghan/engine.js'
import {cities,pop} from '../games/jianghan/core.js'
import {rulers} from '../games/jianghan/realm.js'
import {payroll} from '../games/jianghan/politics-shared.js'
import {welfareAdvice,urgentAdvice} from '../games/jianghan/advisor-cities.js'

test('Opening advice is bilingual, read-only, actionable and free of routine alerts',()=>{
  for(const player of rulers)for(const lang of ['zh','en']){
    const s=newGame({player,lang}),city=cities(s,player)[0]
    const before=structuredClone(s)
    const tips=welfareAdvice(s,city)
    assert.deepEqual(urgentAdvice(s,city),[])
    assert.deepEqual(s,before)
    assert.ok(tips.length>=2&&tips.length<=3)
    assert.ok(tips.some(t=>t.tab==='diplomacy'&&t.local.target.startsWith('N')))
    for(const t of tips){
      assert.equal(s.cities[t.city].owner,player)
      assert.match(t.why,/\d/)
      assert.doesNotMatch(t.title+t.why+t.how,/[<>]/)
      assert.equal(/[\u4e00-\u9fff]/.test(t.title),lang==='zh')
    }
    const policy=tips.find(t=>t.order?.field==='tax')
    assert.equal(order(s,policy.order),undefined)
    assert.equal(city.tax,'light')
    assert.ok(!welfareAdvice(s,city).some(t=>t.id===policy.id))
  }
})

test('Payroll alerts count taxes and grain alerts consider planned shipments across the realm',()=>{
  const s=newGame({player:'F4'}),{C10:home,C11:target}=s.cities
  s.factions.F4.cash=1
  assert.deepEqual(urgentAdvice(s,home),[])
  home.tax=target.tax='exempt'
  target.grain=pop(target)-300
  const tips=urgentAdvice(s,home)
  assert.equal(tips.length,2)
  assert.equal(tips[0].tab,'plan')
  assert.equal(tips[1].city,target.id)
  assert.equal(tips[1].local.item,'grain')
  assert.ok(tips.every(t=>!t.order))
  s.factions.F4.cash=5000
  const transfer={type:'politics.buy',city:target.id,from:home.id,to:target.id,n:300,min:300,item:'grain'}
  assert.equal(order(s,transfer),undefined)
  const before=structuredClone(s)
  assert.deepEqual(urgentAdvice(s,home),[])
  assert.deepEqual(s,before)
})

test('Welfare protects established streaks and distinguishes capacity from rations',()=>{
  const s=newGame({player:'F4'}),{C10:home,C11:c}=s.cities
  c.goodMonths=5
  c.damaged.push('housing')
  const first=()=>welfareAdvice(s,home)[0]
  assert.equal(first().city,c.id)
  assert.equal(first().local.building,'housing')
  c.damaged=[]
  c.ration='short'
  assert.equal(first().order.field,'ration')
  assert.equal(order(s,first().order),undefined)
  assert.equal(c.ration,'full')
  c.grain=3*pop(c)
  assert.equal(first().tab,'trade')
  assert.ok(first().local.qty>0)
  s.factions.F4.cash=payroll(s,'F4')
  assert.ok(!welfareAdvice(s,home).some(t=>t.order?.field==='tax'))
})

test('A civic fair costs exactly ten goods and cannot be drafted twice',()=>{
  const s=newGame(),c=s.cities.C01
  s.month=3
  c.tax='light'
  const goods=c.goods
  const fair=welfareAdvice(s,c).find(t=>t.order?.fair==='people')
  assert.ok(fair)
  assert.equal(order(s,fair.order),undefined)
  assert.equal(c.goods,goods-10)
  assert.ok(!welfareAdvice(s,c).some(t=>t.id===fair.id))
})
