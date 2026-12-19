import test from 'node:test'
import assert from 'node:assert/strict'
import {relay} from '../scripts/mistvale-evolution-inlet-retry-brief.mjs'
import {student,course} from '../scripts/mistvale-evolution-inlet-retry-school.mjs'
import {invest} from '../scripts/mistvale-evolution-inlet-retry-town.mjs'
const foe={id:9,side:1,type:'leader',hp:10}
const fire={kind:'attack',target:9}
const board=(round,units)=>({round,units,get rng(){throw Error('private')}})
const M={v4Visible:v=>v}
const start=()=>({next:()=>fire})
const extra={kind:'move',id:3}
const burst=()=>({next:()=>extra})

test('a single-round intervention waits for a real elimination and then gives control back',()=>{
  const retired=new Set()
  const plan=relay(M,{},start,burst,retired,{kind:'strike',count:1,at:4})
  const turn=plan(board(5,[foe]))
  assert.equal(turn.next(),fire)
  assert.equal(turn.next(board(5,[{...foe,hp:1}])),fire)
  assert.equal(retired.size,0)
  assert.equal(turn.next(board(5,[])),extra)
  assert.equal(retired.has(1),true)
  assert.equal(plan(board(6,[])).next(),fire)
})
test('the delayed intervention does not interrupt the first kill in a two-kill opening',()=>{
  const plan=relay(M,{},start,burst,new Set(),{kind:'bow',count:2,at:7})
  const turn=plan(board(6,[foe]))
  assert.equal(turn.next(),fire)
  assert.equal(turn.next(board(6,[])),fire)
  const next=plan(board(7,[{...foe,side:2}]))
  assert.equal(next.next(),fire)
  assert.equal(next.next(board(7,[])),extra)
  assert.equal(plan(board(8,[])).next(),fire)
})
test('train a fast striker or an archer according to the role, and pay the prerequisite first',()=>{
  const P={stats:u=>({...u,attacks:[{damage:6,strikes:3}]}),v11Orders:{build:()=>({kind:'economy',op:'build'}),lesson:()=>({kind:'economy',op:'train'})}}
  const b={s:{},friends:[{id:1,hp:35,mp:8,reach:1},{id:2,hp:30,mp:5,reach:3}]}
  assert.equal(student(P,b,'fast').id,1)
  assert.equal(student(P,b,'bow').id,2)
  assert.equal(course(P,b,{student:'fast'},1).op,'build')
  P.v11Orders.build=()=>undefined
  assert.equal(course(P,b,{student:'fast'},1).op,'train')
})
test('the capital offer uses the real prerequisites and never changes an existing path',()=>{
  const stages=[{need:1,cost:{gold:3}},{need:3,cost:{gold:6}}]
  const P={v11Orders:{build:()=>undefined,pay:(s,a,cost)=>({a,cost})},
    capitalPaths:{haven:{stages}},capitalLevel:s=>s.round,ecoCount:s=>s.count}
  const want={city:'haven',branch:1}
  assert.equal(invest(P,{round:1,count:0,eco:{}},want),undefined)
  const first=invest(P,{round:1,count:1,eco:{}},want)
  assert.deepEqual([first.a.type,first.cost],['haven',{gold:3}])
  const second=invest(P,{round:2,count:3,eco:{capitals:[{type:'haven'}]}},{city:'guild'})
  assert.deepEqual([second.a.type,second.cost],['haven',{gold:6}])
})
