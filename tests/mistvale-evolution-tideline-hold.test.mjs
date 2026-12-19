import test from 'node:test'
import assert from 'node:assert/strict'
import {branch,menu,order} from '../scripts/mistvale-evolution-tideline-hold-screen.mjs'

const entry=(n,kills,alive,early,hit)=>({n,report:{kills,alive,early,own:[{round:hit,removed:true}]},result:{losses:n}})
const M={v4Visible:v=>({units:v.units})}
const enemy={id:2,type:'leader',side:1,hp:24}
const fire={kind:'attack',id:1,target:2,attack:0}
const board=(units=[enemy],round=7)=>({units,round,get rng(){throw Error('No battle roll access')}})

test('the opening is selected only from successful kills, with separate timing and continuation choices',()=>{
  const history=[entry(1,1,16,12,8),entry(2,2,8,7,6),entry(3,0,33,20,12)]
  assert.deepEqual(order(history).map(t=>t.n),[2,1])
  const arms=menu(history)
  assert.equal(new Set(arms.map(t=>t.q.mode)).size,4)
  assert.deepEqual(arms.map(t=>t.q.after),[true,true,false,false])
  assert.deepEqual(arms.map(t=>t.q.start),[6,6,5,5])
  assert.ok(arms.every(t=>t.n===2))
  assert.equal(menu([entry(1,1,16,4,7)])[2].q.start,3)
})

test('a surviving target does not interrupt the opening, even past the earlier kill time',()=>{
  let shots=0
  const retired=new Set()
  const open=()=>({next(){shots++;return fire}})
  const failure=()=>assert.fail('Expected opening')
  const command=branch(M,open,failure,{after:true,start:4},retired)
  const turn=command(board())
  assert.equal(turn.next(),fire)
  assert.equal(turn.next(board([{...enemy,hp:1}])),fire)
  assert.equal(shots,2)
  assert.equal(retired.size,0)
})

test('a confirmed kill transfers command immediately, including subsequent turns',()=>{
  let shots=0,changes=0
  const retired=new Set()
  const open=()=>({next(){shots++;return fire}})
  const hold=()=>{changes++;return {next(){return {kind:'end'}}}}
  const command=branch(M,open,hold,{after:true,start:10},retired)
  const turn=command(board())
  assert.equal(turn.next(),fire)
  assert.equal(turn.next(board([])).kind,'end')
  assert.equal(command(board([],8)).next().kind,'end')
  assert.deepEqual([shots,changes,[...retired]],[1,2,[1]])
})

test('an ordinary unit disappearing cannot trigger the leader branch',()=>{
  const open=()=>({next:()=>fire})
  const command=branch(M,open,()=>assert.fail('Not a leader'),{after:true},new Set())
  const turn=command(board([{...enemy,type:'mage'}]))
  assert.equal(turn.next(),fire)
  assert.equal(turn.next(board([])),fire)
})

test('scheduled preparation never changes an earlier turn',()=>{
  const open=()=>({next:()=>({kind:'end'})})
  const hold=()=>({next:()=>({kind:'order',order:'ward',id:1})})
  const command=branch(M,open,hold,{after:false,start:7},new Set())
  assert.equal(command(board([],6)).next().kind,'end')
  assert.equal(command(board([],7)).next().order,'ward')
})
