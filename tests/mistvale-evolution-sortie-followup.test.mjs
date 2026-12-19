import assert from 'node:assert/strict'
import test from 'node:test'
import {commonTurns} from '../scripts/mistvale-evolution-sortie-followup.mjs'

const row=(seat,orders)=>({terrain:'board',combat:4,
  job:{config:{seed:123,sides:3},i:0,seat,stream:0},trigger:seat<0?null:{round:2},
  orders:orders.map(([r,kind,k=1])=>[k,r,{kind}])})

test('count only shared physical-seat rounds including 15, excluding gaps and opponent orders',()=>{
  const base=row(-1,[[9,'attack'],[14,'attack'],[15,'attack'],[15,'attack'],[16,'attack'],[17,'hireHero']])
  const trial=row(1,[[9,'attack'],[10,'attack'],[15,'end'],[16,'attack',0],[17,'attack'],
    [17,'recruit'],[17,'hireHero',2],[18,'attack']])
  assert.deepEqual(commonTurns(base,trial),{seed:123,sides:3,round:2,turns:2,early:[1,1],late:[3,2],
    attack:[2,1],hireHero:[1,0],recruit:[0,1]})
})

test('never pair records across boards, streams or reference seats',()=>{
  const base=row(-1,[]),trial=row(1,[])
  assert.equal(commonTurns(base,trial).turns,0)
  for(const patch of [{terrain:'other'},{combat:5},{job:{...base.job,stream:1}},{job:trial.job}])
    assert.throws(()=>commonTurns({...base,...patch},trial))
})
