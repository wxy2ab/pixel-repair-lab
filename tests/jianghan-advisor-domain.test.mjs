import test from 'node:test'
import assert from 'node:assert/strict'
import {cities,civ} from '../games/jianghan/core.js'
import {newGame,order,advance} from '../games/jianghan/engine.js'
import {payroll,relation} from '../games/jianghan/politics-shared.js'
import {rulers} from '../games/jianghan/realm.js'
import {domain,welfareCampaign} from '../games/jianghan/advisor-domain.js'

function follow(s){
  const list=[]
  domain(s,(o,zh,en)=>{
    assert.equal(s.cities[o.city].owner,s.player)
    assert.match(zh,/\p{Script=Han}/u)
    assert.doesNotMatch(en,/\p{Script=Han}/u)
    assert.doesNotMatch(zh+en,/NaN|undefined|[<>]/)
    for(const text of [zh,en])assert.match(text,/\d/)
    assert.equal(order(s,o),undefined,JSON.stringify(o))
    list.push(o)
    return true
  })
  return list
}

test('Domain suggestions are optional, bilingual and executable in every opening without changing sides',()=>{
  for(const scenario of ['standard','frontier','delta'])for(const player of rulers){
    for(const target of ['politics','military','economy','welfare']){
      const s=newGame({scenario,player,manual:false})
      s.target=target
      const before=structuredClone(s)
      domain(s,()=>false)
      assert.deepEqual(s,before)
      const list=follow(s)
      assert.ok(list.some(o=>o.type==='economy.jobs'))
      assert.equal(list.some(o=>o.type==='politics.letter'||o.type==='politics.gift'),target==='welfare')
      assert.equal(s.auto,false)
      assert.ok(s.factions[player].cash>=2*payroll(s,player))
      for(const c of cities(s,player)){
        assert.equal(c.farm+c.work+c.merchant+c.labor,civ(c))
        assert.ok(c.labor>=(c.project?.labor||0))
      }
    }
  }
})

test('Player policy and workforce orders survive advice, including a month with only payroll in hand',()=>{
  const s=newGame({player:'F1'}),c=s.cities.C01
  s.target='welfare'
  s.factions.F1.cash=payroll(s,'F1')
  assert.equal(order(s,{type:'economy.policy',city:c.id,field:'tax',value:'exempt'}),undefined)
  assert.equal(order(s,{type:'economy.jobs',city:c.id,farm:500,work:125,merchant:75,labor:150}),undefined)
  const list=follow(s)
  assert.equal(c.tax,'exempt')
  assert.equal(c.labor,150)
  assert.ok(!list.some(o=>o.type==='economy.jobs'||o.field==='tax'))
  assert.equal(s.factions.F1.cash,payroll(s,'F1'))
})

test('Winter changes jobs without releasing a crew, and public fairs support the next welfare milestone',()=>{
  const s=newGame({player:'F3'}),c=s.cities.C07
  s.target='welfare'
  s.month=12
  assert.equal(order(s,{type:'economy.build',city:c.id,id:'hall'}),undefined)
  follow(s)
  assert.equal(c.farm,0)
  assert.ok(c.labor>=c.project.labor)
  assert.equal(c.fair,'people')
  assert.equal(c.tax,'light')
})

test('An endorsed bordering town joins through an actual proposal and monthly settlement',()=>{
  const s=newGame({player:'F2',manual:false})
  s.target='welfare'
  s.factions.F2.rep=85
  Object.assign(relation(s,'F2','N06'),{affinity:95,candidate:'F2',backer:'N06',until:{alliance:10,endorse:20}})
  assert.equal(welfareCampaign(s),'defend')
  const list=follow(s)
  assert.ok(list.some(o=>o.type==='politics.letter'&&o.kind==='accede'&&o.other==='N06'))
  assert.equal(s.cities.C06.owner,'N06')
  advance(s)
  assert.equal(s.cities.C06.owner,'N06')
  advance(s)
  assert.equal(s.cities.C06.owner,'F2')
  assert.deepEqual(s.factions.F2.peaceful,[3])
  follow(s)
  assert.equal(s.cities.C06.tax,'light')
})
