// Use a four-unit in-memory FFA setup with the actual seat changes,
// combat rolls, command validation and screening rule. No archive access.
import test from 'node:test'
import assert from 'node:assert/strict'
import {M} from '../scripts/mistvale-v136-forks.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {retention} from '../scripts/mistvale-evolution-inlet-lance-merlin-retention.mjs'
const config={seed:76,sides:2,size:2,races:[0,0],fog:'off'}
const move=(id,x,y)=>({kind:'move',id,x,y,z:0}),end={kind:'end'}
const shot={kind:'attack',id:9,target:1}
const guard=move(2,20,3)
const create=c=>{
  const g=open(c)
  const pos={1:[20,4],2:[21,3],7:[1,8],9:[20,1]}
  g.s.units=g.s.units.filter(t=>pos[t.id])
  for(const t of g.s.units)[t.x,t.y]=pos[t.id]
  return g
}
const seal=(ours,replies)=>{
  const trace=[...ours.map(a=>[0,1,a]),...replies.map(a=>[1,1,a])]
  const e={stage:'command/merlin-company',kind:'shield',round:1,offset:0,action:guard,target:1,direct:1,future:0,proposed:end}
  return {data:{trace},orders:[[e],[]]}
}
const run=(one,make=create)=>retention({M},{config},one,0,make)

const eq=assert.deepEqual
test('records a physical screen once per actual exchange, not once per strike',()=>{
  const one=seal([guard,end],[shot,end]),copy=structuredClone(one)
  const [row]=run(one)
  eq([row.shield,row.target,row.directHeld,row.futureHeld,row.retained],[2,1,1,0,true])
  eq([row.nextSeat,row.nextOffset,row.shieldMoved,row.targetMoved],[1,2,false,false])
  eq([row.targetAttacks,row.shieldAttacks,row.screened,row.soleScreened],[1,0,1,1])
  assert.ok(row.screenedHits>0&&row.targetDamage>0)
  eq(one,copy)
})

test('tracks either unit moving again even when the final exposure is unchanged',()=>{
  const leave=move(2,21,3)
  const [open]=run(seal([guard,leave,end],[shot]))
  eq([open.shieldMoved,open.targetMoved,open.retained,open.targetAttacks,open.screened],[true,false,false,1,0])
  const [back]=run(seal([guard,leave,guard,end],[shot]))
  eq([back.shieldMoved,back.retained,back.screened],[true,true,1])
  const [away]=run(seal([guard,move(1,20,5),end],[{...shot,target:2}]))
  eq([away.targetMoved,away.retained,away.shieldAttacks,away.screened],[true,false,1,0])
  assert.ok(away.shieldDamage>0)
})

test('future pressure stays distinct from a shot even when the opponent later moves into range',()=>{
  const one=seal([guard,end],[move(9,20,1),shot])
  Object.assign(one.orders[0][0],{direct:0,future:1})
  const [row]=run(one,c=>{
    const g=create(c)
    g.s.units.find(t=>t.id===1).acted=true
    g.s.units.find(t=>t.id===9).y=0
    return g
  })
  eq([row.directHeld,row.futureHeld,row.retained,row.screened],[0,1,true,1])
})

test('a wrapped opponent cycle tracks physical IDs and stops before a new friendly turn',()=>{
  const action=move(8,20,3)
  const order={stage:'command/merlin-company',kind:'shield',round:1,offset:1,action,target:7,direct:1,future:0}
  const trace=[[0,1,end],[1,1,action],[1,1,end],[0,2,{kind:'attack',id:3,target:7}],[0,2,end],
    [1,2,move(8,21,3)]]
  const [row]=retention({M},{config},{data:{trace},orders:[[],[order]]},1,c=>{
    const g=open(c),pos={7:[20,4],8:[21,3],1:[1,8],3:[20,1]}
    g.s.units=g.s.units.filter(t=>pos[t.id])
    for(const t of g.s.units)[t.x,t.y]=pos[t.id]
    return g
  })
  eq([row.nextSeat,row.nextOffset,row.shieldMoved,row.retained,row.screened],[0,3,false,true,1])
})

test('no opposing order is censored, and inconsistent receipts cannot silently pass',()=>{
  const one=seal([guard],[])
  const [row]=run(one)
  eq([row.nextSeat,row.retained,row.directHeld,row.futureHeld],[null,null,null,null])
  one.orders[0][0].direct=2
  assert.throws(()=>run(one),/Screen sources/)
  one.orders[0][0].offset=1
  assert.throws(()=>run(one))
  one.orders[0][0].kind='shift'
  eq(run(one,()=>assert.fail('No replay for a non-shield event')),[])
  Object.assign(one.orders[0][0],{kind:'shield',target:guard.id})
  eq(run(one,()=>assert.fail('A self-screen is not an escort')),[])
})
