import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compare} from '../scripts/mistvale-evolution-delta-port-learn-audit.mjs'

test('compare fixed first choice with final continuation on the same seat',()=>{
  const outcome=(win,hash,losses,timeout=false)=>({win,hash,losses,timeout})
  const pair=(fixed,final,name='spear')=>({first:'funded',name,
    base:outcome(true,'base',50),fixed,final})
  const result=compare([
    pair(outcome(true,'a',1),outcome(true,'a',1)),
    pair(outcome(true,'b',2),outcome(false,'c',4)),
    pair(outcome(false,'d',7),outcome(true,'e',3)),
    pair(outcome(false,'f',4,true),outcome(false,'g',5)),
    pair(outcome(true,'h',20),outcome(true,'h',20),'funded')
  ])
  assert.deepEqual(result,{switches:4,changed:3,gained:1,lost:1,bothWon:1,neitherWon:1,
    fixedLosses:14,finalLosses:13,fixedTimeouts:1,finalTimeouts:0})
})
