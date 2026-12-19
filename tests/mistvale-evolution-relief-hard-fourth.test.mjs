import test from 'node:test'
import assert from 'node:assert/strict'
import {rim} from '../scripts/mistvale-evolution-relief-hard-fourth.mjs'
const scout={id:2,x:18,mp:5,hp:19},medic={id:3,x:18,mp:5,hp:16}
const c={line:[scout,medic],range:new Map([scout,medic].map(u=>[u,{reach:4,mp:5}])),
  foes:[],chief:{x:20},s:{fog:false}}
const p=(x,cost=5)=>({x,y:0,z:0,cost,path:[{x}]})
const M={distance:(a,b)=>Math.abs(a.x-b.x),formation:u=>u===scout?'bow':'mend',
  moves:()=>[p(15),p(13),p(14),p(14,4),p(11,7)]}
const pick=(role,slack=0,spent=new Set())=>rim(M,{},c,{x:0},spent,{role,slack,tight:1})
test('Rim requires two movement pools and attack reach, with a real legal landing',()=>{
  const hit=pick('bow')
  assert.equal(hit.gap,14)
  assert.equal(hit.action.id,2)
  assert.equal(pick('bow',1).gap,13)
  assert.equal(pick('bow',2),undefined)
  assert.equal(pick('mend').action.id,3)
  assert.equal(pick('bow',0,new Set([2])),undefined)
})
test('The reserve never moves an already spent unit or into fog',()=>{
  const input={...c,s:{fog:true}}
  assert.equal(rim({...M,explored:()=>false},{},input,{x:0},new Set(),{role:'mend',slack:0,tight:1}),undefined)
  const acted={...scout,acted:true}
  assert.equal(rim(M,{},{...c,line:[acted],range:new Map([[acted,c.range.get(scout)]])},
    {x:0},new Set(),{role:'mend',slack:0,tight:1}),undefined)
})
