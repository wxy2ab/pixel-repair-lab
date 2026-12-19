import assert from 'node:assert/strict'
import test from 'node:test'
import {create,rankRetry,trainRetry} from '../scripts/mistvale-evolution-inlet-lance-retry.mjs'

const c={goal:'leaders',n:3,slots:2,city:0,race:1,first:1,rich:2,fog:'partial'}
const x={nearMeet:4,shop_income:11,shop_heroLack:12,army_shielded:3}
const state={c,x,incumbent:'base'}
const loss={win:false,timeout:false,rounds:22,losses:16,actions:850}
const win={...loss,win:true}
const timeout={...loss,timeout:true,rounds:48,losses:4}
function repeat(m,r,n=12,s=state){
  for(let i=0;i<n;i++)trainRetry(m,s,r)
}

test('returns every unplayed arm once, with no mutation or dependence on insertion order',()=>{
  const m=create()
  const records={base:loss,foundry:timeout}
  const order=rankRetry(m,state,records)
  assert.deepEqual(order.toSorted(),['caravan','guild','line'])
  assert.deepEqual(rankRetry(m,state,{foundry:timeout,base:loss}),order)
  assert.deepEqual(rankRetry(m,state,{...records,guild:win,line:win,caravan:loss}),[])
  assert.deepEqual(m,create())
})

test('a sparse panel never labels an untried arm and can use fractional sample weights',()=>{
  const m=create(),panel={base:loss,foundry:win}
  assert.equal(trainRetry(m,state,panel,0),m)
  trainRetry(m,state,{base:loss})
  assert.deepEqual(m,create())
  trainRetry(m,state,panel,.25)
  assert.deepEqual(Object.keys(m.rescue),['foundry'])
  assert.deepEqual(m.rescue.foundry.joint,{})
  assert.equal(m.rescue.foundry.weight,.25)
  assert.equal(m.rescue.foundry.success,.25)
  assert.equal(rankRetry(m,state,{base:loss})[0],'foundry')
})

test('win protection requires both metrics nonworse and at least one strictly better',()=>{
  const m=create()
  repeat(m,{base:win,caravan:win,guild:{...win,rounds:21,losses:17},
    line:{...win,rounds:23,losses:15},foundry:{...win,losses:15}})
  assert.deepEqual(m.rescue,{})
  for(const arm of ['guild','line','caravan'])assert.equal(m.polish[arm].success,0)
  assert.equal(m.polish.foundry.success,12)
  assert.equal(rankRetry(m,state,{base:win})[0],'foundry')
  trainRetry(m,state,{base:win,line:{...win,rounds:18},guild:{...loss,rounds:1,losses:0}})
  assert.equal(m.polish.line.success,1)
  assert.equal(m.polish.guild.success,0)
})

test('after a rescue the next try protects the new win, even if the initial incumbent lost',()=>{
  const m=create()
  repeat(m,{base:loss,line:loss,foundry:win})
  repeat(m,{guild:win,line:{...win,rounds:17},foundry:loss},12,{...state,incumbent:'guild'})
  assert.equal(rankRetry(m,state,{base:loss})[0],'foundry')
  assert.equal(rankRetry(m,state,{base:loss,guild:win})[0],'line')
})

test('failed companion evidence distinguishes alternatives with identical marginal performance',()=>{
  const m=create()
  for(let i=0;i<12;i++){
    trainRetry(m,state,{base:loss,guild:win,line:win,caravan:loss,foundry:timeout})
    trainRetry(m,state,{base:loss,guild:loss,line:loss,caravan:win,foundry:timeout})
  }
  assert.equal(m.rescue.line.success,m.rescue.caravan.success)
  assert.equal(rankRetry(m,state,{base:loss,guild:loss})[0],'caravan')
  assert.equal(rankRetry(m,state,{base:loss,guild:loss,foundry:timeout})[0],'caravan')
})

test('the parent result separates timeouts from ordinary defeats',()=>{
  const m=create()
  repeat(m,{base:timeout,guild:win,caravan:loss},18)
  repeat(m,{base:loss,guild:loss,caravan:win},18)
  assert.equal(rankRetry(m,state,{base:loss})[0],'caravan')
  assert.equal(rankRetry(m,state,{base:timeout})[0],'guild')
})

test('charge estimates prefer the cheaper of equally successful alternatives',()=>{
  const m=create()
  repeat(m,{base:loss,guild:{...win,actions:1700},line:{...win,actions:500}})
  assert.equal(rankRetry(m,state,{base:loss})[0],'line')
})

test('early shared-prefix outcomes defer actions that begin in round five',()=>{
  const m=create()
  const early=rankRetry(m,state,{base:{...loss,rounds:4}})
  assert.deepEqual(early.slice(0,2).toSorted(),['caravan','foundry'])
  assert.deepEqual(early.slice(-2).toSorted(),['guild','line'])
  assert.equal(rankRetry(m,state,{base:{...loss,rounds:5}})[0],'guild')
})

test('only public feature names and completed terminals may be accessed, JSON roundtrip preserves ranking',()=>{
  const forbidden={get seed(){throw Error('private')},get opponent(){throw Error('private')},
    get i(){throw Error('id')},get otherSeats(){throw Error('cross-seat')}}
  const protect=o=>Object.assign(Object.create(forbidden),o)
  const s=protect({c:protect(c),x:protect(x),incumbent:'base'})
  const known=protect({base:protect(loss),line:protect(timeout)})
  const m=create()
  trainRetry(m,s,protect({base:loss,line:timeout,foundry:win}))
  const saved=JSON.stringify(m),parsed=JSON.parse(saved)
  assert.deepEqual(rankRetry(parsed,s,known),rankRetry(m,state,{base:loss,line:timeout}))
  assert.equal(JSON.stringify(parsed),saved)
  assert.equal(JSON.stringify(m),saved)
})

test('incomplete data and invalid weights fail before updating the model',()=>{
  const m=create()
  assert.throws(()=>rankRetry(m,state,{line:loss}))
  assert.throws(()=>trainRetry(m,state,{base:loss,guild:win,foundry:{...win,timeout:true}}))
  assert.throws(()=>trainRetry(m,state,{base:loss,line:{...win,actions:NaN}}))
  assert.throws(()=>trainRetry(m,state,{base:loss,line:win},-1))
  assert.deepEqual(m,create())
})
