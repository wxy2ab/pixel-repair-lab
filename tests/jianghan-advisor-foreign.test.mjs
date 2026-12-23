import assert from 'node:assert/strict'
import test from 'node:test'
import {newGame,order} from '../games/jianghan/engine.js'
import {rulers} from '../games/jianghan/realm.js'
import {payroll,relation} from '../games/jianghan/politics-shared.js'
import {foreign} from '../games/jianghan/advisor-foreign.js'

test('Political and commercial openings change only through player orders',()=>{
  for(const scenario of ['standard','frontier','delta'])for(const player of rulers)for(const target of ['politics','economy']){
    const s=newGame({scenario,player})
    s.target=target
    const replay=structuredClone(s)
    foreign(s,()=>false)
    assert.deepEqual(s,replay)
    const orders=[]
    foreign(s,(o,zh,en)=>{
      assert.match(zh,/[\u4e00-\u9fff]/)
      assert.doesNotMatch(en,/[\u4e00-\u9fff]|undefined|NaN/)
      if(order(s,o))return false
      orders.push(o)
      return true
    })
    assert.ok(orders.length>0)
    for(const o of orders)assert.equal(order(replay,o),undefined)
    assert.deepEqual(s,replay)
    assert.ok(s.factions[player].cash>=2*payroll(s,player))
  }
})

test('A pledged county needs its alliance renewed even while the endorsement lasts',()=>{
  const s=newGame({player:'F1'})
  s.target='politics'
  const r=relation(s,'F1','N02')
  Object.assign(r,{candidate:'F1',backer:'N02',affinity:80,until:{alliance:2,endorse:18}})
  const actions=[]
  foreign(s,o=>{
    if(order(s,o))return false
    actions.push(o)
    return true
  })
  assert.ok(actions.some(o=>o.kind==='alliance'&&o.other==='N02'))
})
