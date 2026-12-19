import test from 'node:test'
import assert from 'node:assert/strict'
import {canonical} from '../scripts/mistvale-evolution-inlet-stance-canonical.mjs'
import {allocate,decide,estimate} from '../scripts/mistvale-evolution-inlet-stance-space.mjs'
import {shots,paid,summary,fit} from '../scripts/mistvale-evolution-inlet-stance-space-train.mjs'

test('recomputed zero interactions survive JSON round trips exactly',()=>{
  const q={pair:[{v:[0,-0,0*-.7,-1e-9,2],x:[-0,0]}],cost:0}
  assert.deepEqual(canonical(q),JSON.parse(JSON.stringify(q)))
  assert.ok(Object.is(q.pair[0].v[2],-0))
  assert.throws(()=>canonical([NaN]),/Non-finite/)
  assert.throws(()=>canonical({a:Infinity}),/Non-finite/)
})
const edge=(id,cell,target,hp=12)=>({id,cell,target,hp,kill:1,dealt:hp,bonus:13,cost:1,position:0})
test('one target can pay at most one full kill and health reward',()=>{
  const q=[edge(1,'a',7),edge(2,'b',7),edge(3,'c',7)]
  const outcome=allocate(q)
  assert.equal(outcome.total,24)
  assert.equal(outcome.best.length,1)
  const conflict=[...q,edge(2,'a',8),edge(3,'b',9)]
  assert.equal(allocate(conflict).total,48)
  const next=allocate([...conflict,edge(1,'c',7)])
  assert.equal(next.total,72)
  assert.equal(new Set(next.best.map(t=>t.cell)).size,3)
  assert.equal(new Set(next.best.map(t=>t.target)).size,3)
  assert.throws(()=>allocate([...q,edge(4,'d',10)]))
})
test('a scarce firing cell is left to the unit with no substitute',()=>{
  const match=allocate([edge(1,'a',8,13),edge(1,'b',8,10),edge(2,'a',9)])
  assert.deepEqual(match.best.map(t=>t.cell),['b','a'])
})
test('fewer firing lines do not help when the same lethal shot remains',()=>{
  const z={hp:1,before:{lethal:1},after:{lethal:1},risk:0,trade:0,safety:6.8,change:-2.79,
    current:{best:[],claims:[31]},proposed:{best:[]}}
  const e={orders:[{strike:1.896,screen:6.52,v:Array(27).fill(0)}]}
  const {model}=fit([],0)
  assert.ok(estimate(z).value<0)
  assert.equal(decide(model,e,z),null)
  assert.equal(decide(model,e,{...z,risk:.79,after:{lethal:.21}}).limit,1)
})
test('a later shot cannot change weapons unnoticed',()=>{
  const move={kind:'move',id:9},shot={kind:'attack',id:9,target:4,attack:0}
  const events=[0,2].flatMap(offset=>[
    {stage:'command/stance',action:move,offset,round:1,prior:{...shot},shot},
    {stage:'command/stance-fire',action:shot,offset:offset+1,round:1}])
  const data={trace:[move,shot,move,shot].map(a=>[0,1,a])}
  assert.ok(shots(data,events,0))
  assert.equal(shots(data,events.slice(0,3),0),false)
  events[2].prior.attack=1
  assert.throws(()=>shots(data,events,0))
})
test('the budget counts the partial branch but never its result',()=>{
  const b={actions:10,win:false}
  const r=paid(b,[4,1],n=>n===4?{actions:12,win:false}:{actions:10,win:true})
  assert.deepEqual(r,{hit:null,paid:20})
  assert.deepEqual(paid(b,[1,4],()=>({actions:10,win:true})),{hit:1,paid:10})
  const inactive=summary([{b,y:b,prior:{win:true},limit:0}])
  assert.equal(inactive.seats,1)
  assert.equal(inactive.active,0)
  assert.equal(inactive.prior,1)
  assert.equal(inactive.live,0)
})
