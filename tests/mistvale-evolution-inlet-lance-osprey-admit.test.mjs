import test from 'node:test'
import assert from 'node:assert/strict'
import {explore} from '../scripts/mistvale-evolution-inlet-lance-osprey-admit.mjs'
import {firstEvents} from '../scripts/mistvale-evolution-inlet-lance-osprey-follow-run.mjs'
import {detail,value} from '../scripts/mistvale-evolution-inlet-lance-osprey-match.mjs'
const eq=assert.deepEqual
test('A shared escort or retreat must match both the cache key and the actual tactic',()=>{
  const event={kind:'escort',arm:'escort',round:7,offset:11,action:{kind:'move',id:29,x:1,y:1,z:0}}
  eq(firstEvents([event],'escort'),[{...event,arm:'once'}])
  eq(event.arm,'escort')
  assert.throws(()=>firstEvents([event],'once'))
  assert.throws(()=>firstEvents([{...event,arm:'evade'}],'evade'))
  assert.throws(()=>firstEvents([event,event],'escort'))
  assert.throws(()=>firstEvents([{...event,arm:'initiative'}],'initiative'))
})
test('Neutral treatment explores until its first win change, without rewriting the past model',()=>{
  const ctx={keep:1,risk:.34,phase:'end',round:7,n:2,goal:'leaders'}
  const f=detail(ctx,{kind:'escort'})
  const input={escort:{n:7,delta:0,flips:0}}
  eq(value(input,f),0)
  assert.ok(value(explore(input),f)>0)
  eq(input,{escort:{n:7,delta:0,flips:0}})
  for(const delta of [-1,0,1]){
    const t={escort:{n:12,flips:delta?1:2,delta}}
    eq(value(explore(t),f),value(t,f))
  }
  assert.ok(value(explore({}),f)>0)
  eq(value(explore({},['early-vigor']),f),0)
})
