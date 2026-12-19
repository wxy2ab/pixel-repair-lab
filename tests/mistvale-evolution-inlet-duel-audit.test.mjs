import assert from 'node:assert/strict'
import test from 'node:test'
import {first,compareSwitch,switchStats} from '../scripts/mistvale-evolution-inlet-duel-audit.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'
function trial(kind,win=false,tag=null,round=7){
  const trace=[[0,6,{kind:'end'}],[1,6,{kind:'end'}],[0,7,{kind:'end'}]]
  if(kind)trace.push([1,round,{kind}])
  const orders=tag?[{stage:'command/'+tag,round,offset:3}]:[]
  return {trace,win,steps:trace.map(t=>JSON.stringify(t)),orders,hash:traceHash(trace)}
}

test('a seventh round by the opponent alone gives the second player no switch opportunity',()=>{
  const g=trial()
  const t=compareSwitch(g,g,1,false)
  assert.equal(t.length,2)
  assert.equal(t.later,false)
  assert.equal(t.fork,null)
  const e=trial('end')
  const other=trial('end',false,'intercept')
  assert.equal(first(e,other,1),null)
  const same=compareSwitch(e,other,1,false)
  const {noTurn,unchanged,unchangedSilent}=switchStats([t,same])
  assert.deepEqual([noTurn,unchanged,unchangedSilent],[1,1,0])
})
test('fork-only rescue counts distinguish unique and overlapping wins',()=>{
  const a=trial('move',true,'charge')
  const b=trial('end',true,'intercept')
  const both=compareSwitch(a,b,1,false)
  assert.deepEqual([both.fork.round,both.fork.offset],[7,3])
  const only=compareSwitch(a,trial('end'),1,false)
  const wins=compareSwitch(b,b,1,false)
  const stats=switchStats([both,only,wins])
  assert.deepEqual([stats.different,stats.both,stats.onlyRapid,stats.rapidRescues,stats.shortRescues,stats.commonRescues],[2,1,1,2,1,1])
  assert.throws(()=>compareSwitch(a,trial('end',false,'charge'),1,false),/continued/)
  assert.throws(()=>compareSwitch(trial('move',true,null,6),b,1,false))
  assert.throws(()=>first(a,b,0))
})
