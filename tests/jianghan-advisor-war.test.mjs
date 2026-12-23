import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order} from '../games/jianghan/engine.js'
import {around,cities,edge,pair,regular} from '../games/jianghan/core.js'
import {payroll} from '../games/jianghan/politics-shared.js'
import {warAdvice} from '../games/jianghan/advisor-war.js'
import {view} from '../games/jianghan/war-ui.js'

test('Military and defensive advice is bilingual, read-only and can only draft affordable scouting or training',()=>{
  for(const scenario of ['standard','frontier','delta'])for(const player of ['F1','F2','F3','F4','F5','F6']){
    const s=newGame({scenario,player})
    for(const mode of ['military','defense'])for(const lang of ['zh','en']){
      s.lang=lang
      const snapshot=structuredClone(s)
      const trial=structuredClone(s)
      const steps=warAdvice(s,cities(s,player)[0],mode)
      assert.ok(steps.length>=2&&steps.length<=3)
      assert.equal(new Set(steps.map(a=>a.id)).size,steps.length)
      for(const a of steps){
        assert.equal(s.cities[a.city].owner,player)
        assert.match(a.why,/\d/)
        assert.match(a.id,/^[a-z-]+$/)
        const text=a.title+a.why+a.how
        assert.doesNotMatch(text,/[<>]|undefined|NaN/)
        if(lang==='en')assert.doesNotMatch(text,/\p{Script=Han}/u)
        else assert.match(text,/\p{Script=Han}/u)
        if(a.order){
          assert.ok(['war.train','war.scout'].includes(a.order.type))
          assert.equal(a.order.city,a.city)
          assert.equal(order(trial,a.order),undefined)
          assert.ok(trial.factions[player].cash>=2*payroll(trial,player))
        }
        if(a.local&&['army','march'].includes(a.tab)){
          const html=view(s,a.city,a.tab,a.local)
          assert.doesNotMatch(html,/undefined|NaN/)
          if(a.order?.type==='war.scout')assert.equal(a.local.to,a.order.to)
          if(a.order?.type==='war.train')assert.equal(a.local.train,a.order.n)
          assert.equal(a.local.declare,false)
        }
      }
      assert.deepEqual(s,snapshot)
    }
  }
})

test('Enemy troop lists, resources, orders and training are never read through fog',()=>{
  const s=newGame()
  const before=warAdvice(s,s.cities.C01)
  for(const c of Object.values(s.cities))if(c.owner!==s.player){
    for(const field of ['troops','reserve','grain','march','general','training']){
      Object.defineProperty(c,field,{get(){throw Error('Private field accessed '+field)}})
    }
  }
  assert.deepEqual(warAdvice(s,s.cities.C01),before)
  const scout=before.find(v=>v.id==='war-scout')
  const d=s.cities[scout.order.to]
  s.intel.F1={[d.id]:{month:s.month,owner:d.owner,estimate:25,label:'2'}}
  const reviewed=warAdvice(s,s.cities.C01)
  assert.ok(!reviewed.some(v=>v.order?.type==='war.scout'))
  assert.match(reviewed.find(v=>v.id==='war-front').why,/侦得守备军力 25/)
  s.month+=2
  assert.equal(warAdvice(s,s.cities.C01)[0].order.type,'war.scout')
  delete d.openingArmy
  assert.match(warAdvice(s,s.cities.C01)[0].why,/未知/)
})

test('A fragile seat in another city outranks the focus, and a proposed departure can be recalled',()=>{
  const s=newGame({player:'F2'}),seat=s.cities.C04,other=s.cities.C05
  seat.wall=10
  let first=warAdvice(s,other)[0]
  assert.equal(first.id,'war-wall')
  assert.equal(first.city,seat.id)
  seat.wall=60
  seat.order=42
  assert.equal(warAdvice(s,other)[0].id,'war-order')
  seat.order=70
  assert.equal(order(s,{type:'war.march',mission:'transfer',city:seat.id,to:other.id,units:{spear:60}}),undefined)
  first=warAdvice(s,other)[0]
  assert.equal(first.id,'war-recall')
  assert.match(first.why,/40/)
  assert.equal(first.tab,'plan')
})

test('No spending during a supply crisis, against protected partners or on closed roads',()=>{
  const s=newGame(),c=s.cities.C01
  s.factions.F1.cash=payroll(s,s.player)-1
  c.grain=20
  const aid=warAdvice(s,c)
  assert.deepEqual(aid.slice(0,2).map(a=>a.id),['war-pay','war-grain'])
  assert.ok(aid.every(a=>!a.order))
  c.grain=10000
  s.factions.F1.cash=10000
  for(const d of around(s,c.id)){
    if(d.id==='C02')s.deals[pair(c.owner,d.owner)]={until:{truce:s.month+3}}
    else s.blocked.push(edge(c.id,d.id).edge)
  }
  c.troops.spear=300
  const steps=warAdvice(s,c)
  assert.ok(steps.length>=2)
  assert.ok(!steps.some(a=>a.tab==='march'))
  s.phase='battle'
  assert.deepEqual(warAdvice(s,c),[])
})

test('Defensive advice can point to a legal friendly reinforcement without ordering troops to move',()=>{
  const s=newGame({player:'F2'}),seat=s.cities.C04,other=s.cities.C05
  seat.troops.spear=0
  other.troops.spear+=80
  const help=warAdvice(s,seat,'defense').find(a=>a.id==='war-relief')
  assert.equal(help.city,other.id)
  assert.equal(help.local.to,seat.id)
  assert.equal(help.order,undefined)
  assert.ok(regular(other)>80)
  s.blocked.push(edge(other.id,seat.id).edge)
  assert.ok(!warAdvice(s,seat,'defense').some(a=>a.id==='war-relief'))
})

test('An existing war and recent report can identify an attack opportunity but never pre-authorize combat',()=>{
  const s=newGame(),c=s.cities.C01,d=s.cities.C02
  s.intel.F1={[d.id]:{month:s.month,owner:d.owner,estimate:900,label:'60'}}
  c.troops.spear=200
  c.troops.engine=50
  assert.ok(!warAdvice(s,c).some(a=>a.id==='war-target'))
  s.wars.push(pair(c.owner,d.owner))
  const target=warAdvice(s,c).find(a=>a.id==='war-target')
  assert.equal(target.local.to,d.id)
  assert.equal(target.local.declare,false)
  assert.equal(target.order,undefined)
  assert.match(target.how,/230 行粮/)
  assert.ok(!warAdvice(s,c,'defense').some(a=>a.id==='war-target'))
  s.intel.F1[d.id].estimate=5000
  assert.ok(!warAdvice(s,c).some(a=>a.id==='war-target'))
})
