import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,order} from '../games/jianghan/engine.js'
import {around,cities,cityName,edge,pair,regular} from '../games/jianghan/core.js'
import {payroll} from '../games/jianghan/politics-shared.js'
import {command} from '../games/jianghan/advisor-command.js'

function game(player='F1',scenario='standard',target='military'){
  const s=newGame({player,scenario,manual:false})
  s.target=target
  return s
}

function follow(s,mode){
  const orders=[]
  command(s,(o,zh,en)=>{
    assert.equal(s.cities[o.city].owner,s.player)
    assert.ok(zh.includes(s.cities[o.city].name))
    assert.ok(en.includes(cityName({cities:s.cities,lang:'en'},o.city)))
    assert.doesNotMatch(en,/\p{Script=Han}/u)
    assert.doesNotMatch(zh+en,/[<>]|undefined|NaN/)
    for(const line of [zh,en])assert.match(line,/\d/)
    assert.equal(order(s,o),undefined,JSON.stringify(o))
    orders.push(o)
    return true
  },mode)
  return orders
}

test('All military openings are legal player orders and preserve payroll',()=>{
  for(const scenario of ['standard','frontier','delta'])for(const player of ['F1','F2','F3','F4','F5','F6']){
    const s=game(player,scenario)
    const snapshot=structuredClone(s)
    command(s,()=>false)
    assert.deepEqual(s,snapshot)
    const orders=follow(s)
    assert.ok(orders.some(o=>o.type==='war.train'))
    assert.ok(orders.some(o=>o.type==='war.recruit'))
    assert.ok(s.factions[player].cash>=2*payroll(s,player))
    assert.ok(!s.auto)
  }
})

test('Only public garrison bands and current scout reports inform attacks',()=>{
  const s=game(),c=s.cities.C01
  c.troops.bow=270
  for(const d of Object.values(s.cities).filter(d=>d.owner!==s.player)){
    for(const key of ['troops','reserve','march','training','grain','general','scout']){
      Object.defineProperty(d,key,{get(){throw Error('Read through fog of war: '+key)}})
    }
  }
  const attempts=[]
  command(s,o=>{attempts.push(o);return false})
  assert.ok(attempts.some(o=>o.mission==='assault'))
  s.month=8
  s.intel[s.player]={}
  for(const d of around(s,c.id)){
    delete d.openingArmy
    s.intel[s.player][d.id]={month:6,owner:d.owner,estimate:0}
  }
  command(s,o=>{assert.notEqual(o.mission,'assault');return false})
})

test('Campaign orders respect pacts, blocked roads and pending accessions even on other paths',()=>{
  const s=game('F1','standard','politics'),c=s.cities.C01
  s.month=6
  c.troops.bow=270
  const [ally,closed,pending,free]=around(s,c.id)
  s.deals[pair(s.player,ally.owner)]={until:{alliance:s.month+3}}
  s.blocked.push(edge(c.id,closed.id).edge)
  s.accessions.push({a:s.player,city:pending.id})
  const grain=c.grain
  const assault=follow(s,true).find(o=>o.mission==='assault')
  assert.equal(s.target,'politics')
  assert.equal(assault.to,free.id)
  assert.equal(assault.declare,true)
  assert.ok(assault.units.bow>=140&&assault.units.spear>0)
  assert.equal(grain-c.grain,c.march.n)
  assert.ok(regular(c)-c.march.n>=60)
  assert.deepEqual(s.wars,[pair(s.player,free.owner)])
})

test('Defensive orders reinforce a vulnerable seat without launching attacks',()=>{
  const s=game(),seat=s.cities.C01,near=s.cities.C02
  seat.wall=10
  seat.troops.spear=30
  seat.troops.bow=0
  near.owner=s.player
  near.troops.bow=210
  const orders=follow(s,'defend')
  assert.ok(orders.some(o=>o.mode==='fort'&&o.city===seat.id))
  assert.ok(orders.every(o=>o.mission!=='assault'&&o.type!=='war.scout'))
  assert.equal(near.march.type,'transfer')
  assert.equal(near.march.to,seat.id)
  assert.equal(near.march.n+regular(seat),60)
  const peaceful=game('F1','standard','welfare')
  peaceful.cities.C01.troops.bow=170
  const steps=follow(peaceful,'defend')
  assert.ok(steps.some(o=>o.type==='war.train'))
  assert.ok(steps.every(o=>!o.declare&&o.mission!=='assault'))
})

test('Do not spend through a shortage, outside planning, or attack once the military objective is secured',()=>{
  const poor=game()
  poor.factions.F1.cash=0
  assert.deepEqual(follow(poor),[])
  poor.factions.F1.cash=10000
  poor.phase='over'
  assert.deepEqual(follow(poor),[])
  const s=game()
  for(const c of Object.values(s.cities).slice(0,10)){
    c.owner=s.player
    c.troops.bow=260
    c.order=60
    c.wall=60
  }
  assert.ok(cities(s,s.player).filter(c=>c.seat).length>=3)
  assert.ok(follow(s).every(o=>o.mission!=='assault'))
})
