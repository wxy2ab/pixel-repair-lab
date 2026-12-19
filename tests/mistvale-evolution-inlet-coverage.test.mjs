import test from 'node:test'
import assert from 'node:assert/strict'
import {summarize} from '../scripts/mistvale-evolution-inlet-coverage.mjs'
import {queue} from '../scripts/mistvale-evolution-inlet-uncovered.mjs'
import {indexSeat} from '../scripts/mistvale-evolution-inlet-frontier.mjs'
import {worthwhile,withMargin} from '../scripts/mistvale-evolution-inlet-rally-margin.mjs'

test('whole map coverage is distinct from the number of solved seats',()=>{
  const maps=[1,2,3].map(i=>({group:'grid',i,players:2}))
  const records=maps.flatMap(({i})=>[0,1].map(seat=>{
    const win=i===1||i===2&&!seat
    const a={page:'batch-185',stream:'grid',y:{hash:'a',win,rounds:9,losses:2}}
    return {i,seat,...indexSeat([a,a])}
  }))
  assert.deepEqual(summarize(records),{maps:3,all:1,partial:1,none:1,seats:6,attempts:12,unique:6,
    wins:3,frontier:3,original:3,rescued:0,improved:0,pending:3})
  assert.deepEqual(queue(maps,records),[{...maps[2],index:185}])
  assert.throws(()=>queue(maps,records.slice(1)))
})

test('the surplus rule accounts for extra effective health and rejects negligible gains',()=>{
  assert.equal(worthwhile({need:20,standing:28,expected:33}),false)
  assert.equal(worthwhile({need:20,standing:28,expected:36}),false)
  assert.equal(worthwhile({need:20,standing:21,expected:33}),true)
  assert.equal(worthwhile({need:35,standing:28,expected:33}),false)
  assert.equal(worthwhile({need:35,standing:28,expected:35}),true)
})

test('a declined intervention keeps the already requested action once, and retries next turn',()=>{
  const notices=[],plans=[]
  const base=()=>{let n=0;return {next:()=>({kind:'base',step:++n})}}
  const mock=(M,ctx,driver,record)=>state=>{
    const current=driver(state)
    return {next(){
      record({proposed:current.next(),plan:state})
      ctx.notify('takeover')
      return {kind:'takeover'}
    }}
  }
  const play=withMargin(mock)({}, {notify:t=>notices.push(t)},base,t=>plans.push(t))
  const first=play({need:20,standing:28,expected:33})
  assert.deepEqual([first.next(),first.next()],[{kind:'base',step:1},{kind:'base',step:2}])
  assert.deepEqual([plans,notices],[[],[]])
  assert.equal(play({need:20,standing:15,expected:23}).next().kind,'takeover')
  assert.equal(plans.length,1)
  assert.deepEqual(notices,['takeover'])
})
