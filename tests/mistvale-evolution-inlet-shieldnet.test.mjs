import assert from 'node:assert/strict'
import test from 'node:test'
import {typeOf,pressure,project,optimum} from '../scripts/mistvale-evolution-inlet-shieldnet-policy.mjs'

const P={distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)}
P.canScreen=(a,l,g)=>g.wall&&P.distance(l,g)===1&&P.distance(a,l)>=2&&P.distance(a,g)===P.distance(a,l)-1
const lord={x:0,y:0}
const guard=x=>({x,y:0,wall:true})
const slot=(id,x)=>({id,guard:guard(x),cell:x+'/0',penalty:0})
const enemy=(x,value,type='physical')=>({x,y:0,value,type,id:4,screened:.75})

test('A second route becomes the worst threat after the first is covered',()=>{
  const sites=[enemy(-2,40),enemy(3,39)]
  const score=pressure(P,lord,sites,[guard(-1)])
  assert.equal(score.peak,39)
  assert.equal(score.best.x,3)
  assert.equal(pressure(P,lord,sites,[guard(-1),guard(1)]).peak,30)
})
test('Magical strikes ignore physical screens, and occupation can deny the melee endpoint',()=>{
  assert.equal(typeOf({magic:true},1),'magic')
  assert.equal(typeOf({},1),'close')
  assert.equal(typeOf({},2),'physical')
  assert.equal(pressure(P,lord,[enemy(2,20,'magic')],[guard(1)]).peak,20)
  assert.equal(pressure(P,lord,[enemy(1,20,'close')],[guard(1)]).peak,0)
  assert.equal(pressure(P,lord,[enemy(2,20)],[{x:1,y:0}]).peak,20)
})
test('A defender cannot serve twice and no two guards can share one position',()=>{
  const sites=[enemy(-2,40),enemy(3,39)]
  const a=optimum(P,lord,sites,[slot(1,-1),slot(1,1)],true)
  const b=optimum(P,lord,sites,[slot(1,-1),slot(2,1)],true)
  assert.equal(a.slots.length,1)
  assert.equal(b.slots.length,2)
  assert.ok(b.after.peak<a.after.peak)
  assert.equal(optimum(P,lord,sites,[slot(1,-1),slot(2,-1)],true).slots.length,1)
})
test('Reservation does not mutate the live board, spend attacks or suppress another unit',()=>{
  const view={units:[{id:1,side:0,mp:4,acted:false},{id:2,side:0,mp:6},{id:3,side:2,mp:8}]}
  const next=project(view,new Set([1,3]))
  assert.deepEqual(view.units.map(t=>t.mp),[4,6,8])
  assert.deepEqual(next.units.map(t=>t.mp),[0,6,8])
  assert.equal(next.units[0].acted,false)
})
