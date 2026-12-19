import test from 'node:test'
import assert from 'node:assert/strict'
import {M,empty,schedule} from '../scripts/mistvale-v13-auto-search.mjs'
import {match} from '../scripts/mistvale-evolution-jobs.mjs'
import {search} from '../scripts/mistvale-evolution-search.mjs'
import {replayMatch} from '../scripts/mistvale-evolution-prefix.mjs'

const pool={champion:empty(),previous:empty()}
const clean=x=>JSON.parse(JSON.stringify(x))
function job(rival,limit=1,index=0){
  const j=schedule({maps:index+1,seed:1313},1,'search')[index]
  Object.assign(j.config,{fog:'all',limit})
  return {...j,rival}
}

test('Replaying a serialized search row skips only the opponent next calls',t=>{
  const j=job('previous',4,1)
  const row=clean(search(j,pool,1))
  const expected=match(j,pool,pool.champion)
  const turn=M.v1313Turn
  let built=0,rivalCalls=0,ownCalls=0
  t.mock.method(M,'v1313Turn',(v,m)=>{
    const rival=m.weights===pool.previous
    if(rival)built++
    const driver=turn(v,m)
    return {next(live){
      if(rival)rivalCalls++
      else ownCalls++
      return driver.next(live)
    }}
  })
  const {reused,...actual}=replayMatch(row,pool,pool.champion)
  assert.deepEqual(actual,expected)
  assert.equal(built,(j.config.sides-1)*j.config.limit)
  assert.equal(rivalCalls,0)
  assert.equal(ownCalls,row.original.length)
  assert.equal(reused,row.trace.length-ownCalls)
  assert.ok(reused>0)
  for(const [n,[k,,action]] of actual.trace.entries())
    if(k!==j.seat)assert.notEqual(action,row.trace[n][2])
})

test('The first changed order ends reuse permanently, preserving later turns and hashes',()=>{
  const j=job('previous',9)
  const row=clean(match(j,pool,pool.champion))
  const weights={...empty(),program:{wind:2,force:1,armor:0,commit:80,horn:0}}
  const expected=match(j,pool,weights)
  const first=expected.trace.findIndex((entry,n)=>JSON.stringify(entry)!==JSON.stringify(row.trace[n]))
  assert.ok(first>0)
  assert.deepEqual(expected.trace[first].slice(0,2),[j.seat,6])
  const {reused,...actual}=replayMatch(row,pool,weights)
  assert.deepEqual(actual,expected)
  assert.ok(reused>0&&expected.trace.slice(first).some(([k])=>k!==j.seat))
  assert.equal(reused,row.trace.slice(0,first).filter(([k])=>k!==j.seat).length)
})

test('Historical policies and a plain champion match the full driver on every seat',()=>{
  for(const [i,rival] of ['v1310','v1311','v1312','champion'].entries()){
    const j=job(rival,1,i+3)
    const expected=match(j,pool,empty())
    const {reused,...actual}=replayMatch(clean(expected),pool,empty())
    assert.deepEqual(actual,expected)
    assert.equal(reused,expected.trace.filter(([k])=>k!==j.seat).length)
  }
})

test('Invalid training records and opponents fail closed before replay',()=>{
  const j=job('champion'),row=clean(search(j,pool,1))
  const check=patch=>replayMatch({...row,...patch},pool,empty())
  for(const seed of [0,-1,.5,0x80000000,0xffffffff])
    assert.throws(()=>check({config:{...j.config,seed}}),/training seed/)
  assert.throws(()=>check({split:'arena'}))
  assert.throws(()=>check({seat:j.config.sides}),/seat/)
  assert.throws(()=>check({trace:undefined}),/full training trace/)
  assert.throws(()=>check({trace:row.original}),/trace entry/)
  assert.throws(()=>check({trace:row.trace.slice(0,-1)}),/trace hash/)
  assert.throws(()=>check({root:{...row.root,hash:'0'.repeat(64)}}),/trace hash/)
  assert.throws(()=>check({terrain:'0'.repeat(64)}),/terrain/)
  assert.throws(()=>check({rival:'unknown'}),/Unsupported opponent/)
  for(const champion of [undefined,{...empty(),program:{}},{...empty(),strategyLimit:1}])
    assert.throws(()=>replayMatch(row,{champion},empty()),/plain V13.13/)
})
