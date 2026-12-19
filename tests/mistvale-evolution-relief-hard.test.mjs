import test from 'node:test'
import assert from 'node:assert/strict'
import {talent} from '../scripts/mistvale-evolution-relief-hard-hire.mjs'
import {protectedBy} from '../scripts/mistvale-evolution-relief-hard-wall.mjs'
import {boost,conserve,chooseShot} from '../scripts/mistvale-evolution-relief-hard-aim.mjs'
import {destination} from '../scripts/mistvale-evolution-relief-hard-rush.mjs'
import {material} from '../scripts/mistvale-evolution-relief-hard-rest.mjs'
import {route} from '../scripts/mistvale-evolution-relief-hard-divide.mjs'
const distance=(a,b)=>Math.abs(a.x-b.x)
test('Purchase only a legal visible hire who leaves the requested gold',()=>{
  const s={units:[],gold:[31],fog:true}
  const offer=(id,type,gold)=>({id,type,cell:{x:1},cost:{gold},quality:1,
    rank:{hp:36,mp:6,reach:3,attacks:[{strikes:4,damage:7}]}})
  const M={formation:t=>t.type,twilightUnit:(_,t)=>t,explored:(_,p)=>p.x>0}
  const list=[offer('e','bow',13),offer('f','line',17),{...offer('h','line',2),reason:{}},
    {...offer('unseen','line',2),cell:{x:0}}]
  assert.equal(talent(M,s,list,{keep:16,escort:true}).action.hero,'e')
  assert.equal(talent(M,s,list,{keep:14,escort:true}).action.hero,'f')
  assert.equal(talent(M,s,list,{keep:22,escort:true}),undefined)
})
test('The screen must reduce expected physical damage from a valid direction and appear in the engine tactics',()=>{
  const field={units:[{id:1,x:0},{id:2,x:4},{id:3,x:6}]}
  const ray={enemy:1,victim:2,from:field.units[0],index:0,base:24}
  const M={canScreen:(e,t,g)=>g.x===t.x-1,
    preview:()=>({distance:4,attacker:{tactics:[{label:{en:'Screen'}}]}}),expected:()=>18}
  const post={id:3,x:3}
  assert.equal(protectedBy(M,field,ray,post),6)
  assert.equal(protectedBy(M,field,ray,{id:3,x:5}),0)
  assert.equal(field.units[2].x,6)
  M.preview=()=>({distance:4,attacker:{magic:true,tactics:[{label:{en:'Screen'}}]}})
  assert.equal(protectedBy(M,field,ray,post),0)
  M.preview=()=>({distance:4,attacker:{tactics:[]}})
  assert.equal(protectedBy(M,field,ray,post),0)
})
test('Save means not spending an existing order. It does not add command points',()=>{
  const s={commands:[{points:2,used:false}]}
  const plan=conserve(s)
  assert.equal(plan.commands[0].points,2);assert.equal(s.commands[0].used,false)
  const c={units:[{id:2},{id:3}]}
  c.range=new Map(c.units.map(t=>[t,{attacks:[{strikes:3}]}]))
  const M={recipients:()=>c.units,commandTypes:{charge:{cost:3}}}
  const shots=c.units.map((u,i)=>({u,attack:0,here:false,out:15+i,counter:i*5}))
  assert.equal(boost(M,s,c,shots),undefined)
  s.commands[0].points=3
  assert.equal(boost(M,s,c,[...shots,shots[0]]).score,6)
  assert.equal(chooseShot(shots,0).u.id,3)
  assert.equal(chooseShot(shots,1).u.id,2)
})
test('Buy metal only with a shortfall and an affordable quote',()=>{
  const M={ecoStock:()=>({metal:0}),heroOffers:()=>[{cell:{},cost:{metal:2}}],
    economy:{quote:(_,a)=>({gold:-4*a.amount})}}
  const s={eco:{},gold:[28]}
  assert.equal(material(M,s,{buy:5}).action.amount,3)
  s.gold=[19]
  assert.equal(material(M,s,{buy:5}),undefined)
})
test('Assign to the secondary wing only when too far for the primary volley',()=>{
  const near={x:2,type:'leader',side:1,hp:40},far={x:33,type:'leader',side:2,hp:80}
  const c={foes:[near,far,{x:20,hp:450,side:2}],line:[{id:1,x:7,mp:5,hp:30},{id:2,x:24,mp:5,hp:30}]}
  c.range=new Map(c.line.map(t=>[t,{mp:5,reach:3}]))
  assert.equal(destination({distance},c,'large').side,2)
  assert.deepEqual(route({distance},c,near,far,new Set(),2).map(t=>t.id),[1])
  c.line[0].acted=true
  assert.deepEqual(route({distance},c,near,far,new Set(),2),[])
})
