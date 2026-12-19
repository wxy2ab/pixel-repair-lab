import test from 'node:test'
import assert from 'node:assert/strict'
import {frontier,summarize} from '../scripts/mistvale-evolution-inlet-scout-book.mjs'
import {admit,board,estimate,schedule,make} from '../scripts/mistvale-evolution-inlet-scout-pool.mjs'

const y=(win,rounds=8,losses=2,hash='x')=>({win,rounds,losses,actions:250,hash})
const arm=(name,r,l)=>({arm:name,y:y(true,r,l,name)})
test('trades speed for casualties without retaining dominated or duplicate paths',()=>{
  const a=arm('wing1',10,2),b=arm('wing5',12,1)
  const out=frontier([a,b,a,arm('wing2',11,2),arm('wing3',10,4),{y:y(false,4,0)}])
  assert.deepEqual(out,[a,b])
  assert.deepEqual(frontier([{y:y(false)}]),[])
})
test('report counts seats once and separates a proven win from the live choice',()=>{
  const rows=[{i:1,base:y(false),live:y(false),first:'flank',front:[arm('wing5',10,1),arm('wing6',9,2)]},
    {i:1,base:y(true),live:y(true),first:'base',front:[arm('pair',6,2)]},
    {i:2,seat:2,base:y(false),live:y(false),first:null,front:[]}]
  assert.deepEqual(summarize(rows),{maps:2,seats:3,byStep:{base:1,six:1,twelve:1,flank:2,relay:2},
    live:1,missed:1,improved:1,open:[[2,2]],actions:500})
})
test('a new hard victory enters the proposal pool without being deployed',()=>{
  const pool=admit(['wing1'],[{first:'relay',front:[arm('hunt22',21,4)]},
    {first:'flank',front:[arm('wing1',10,3)]},{first:'six',front:[arm('pair',7,1)]}])
  assert.deepEqual(pool,['hunt22','wing1'])
  assert.equal(schedule(pool,[],3).live,'incumbent')
  assert.equal(typeof make('hunt22'),'function')
  assert.throws(()=>admit([],[{first:'relay',front:[arm('unknown',8,4)]}]))
  assert.throws(()=>make('no-such-plan'))
})
test('the third opposing army cannot be selected on three-player boards',()=>{
  assert.equal(schedule(['wing6'],[],3).test,null)
  assert.equal(schedule(['wing6'],[],4).test,'wing6')
})
test('win gain is measured on full rotations with paired costs',()=>{
  assert.throws(()=>board([y(true),y(false)],[y(true)]))
  const a=board([y(true),y(false),y(false)],[y(false),y(true),y(true)])
  assert.deepEqual(a,{n:3,delta:1/3,saved:2,lost:1,cost:1})
})
test('promotion is local to game size and requires repeated evidence. Regression reverts to incumbent',()=>{
  const pool=['hunt0','wing5']
  const rows=Array.from({length:4},(_,j)=>({name:'hunt0',j,n:3,delta:2/3,cost:1}))
  assert.equal(schedule(pool,rows.slice(0,2),3).live,'incumbent')
  assert.equal(schedule(pool,rows,4).live,'incumbent')
  assert.equal(estimate(rows,3,'hunt0').positives,4)
  const decision=schedule(pool,rows,3)
  assert.equal(decision.live,'hunt0')
  assert.equal(decision.test,'wing5')
  const reversal=rows.concat(rows.map(t=>({...t,j:t.j+4,delta:-2/3})))
  assert.equal(schedule(pool,reversal,3).live,'incumbent')
})
