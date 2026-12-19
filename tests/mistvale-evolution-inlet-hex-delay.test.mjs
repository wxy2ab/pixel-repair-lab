import {test} from 'node:test'
import assert from 'node:assert/strict'
import {get,digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {root,build,analyze} from '../scripts/mistvale-evolution-inlet-hex-delay.mjs'
import {root as choices} from '../scripts/mistvale-evolution-inlet-hex-choice.mjs'
import {compare} from '../scripts/mistvale-evolution-inlet-hex-review.mjs'
const eq=assert.deepEqual
test('waiting changes only opening weights and passes the parity test',()=>{
  const f=build(),prior=get(choices,'hex')
  eq(f,get(root,'model'))
  eq([f.choice,f.draft],[prior.choice,prior.draft])
  assert.notEqual(digest(f.start),digest(prior.start))
  assert.ok(f.maxError<1e-5)
})
test('lost baselines, wrong alternatives, and positions without a winning branch are disjoint',()=>{
  const row=(winning,hex)=>({routes:{hex},results:Object.fromEntries(['base','caravan','foundry','guild','line'].map(a=>
    [a,{win:winning.includes(a),timeout:a==='line'}]))})
  const s=analyze([row(['base'],'line'),row([],'base'),row(['guild'],'base'),
    row(['foundry','guild'],'guild'),row(['caravan'],'caravan'),row(['base','line'],'base')],'hex')
  eq([s.preserved,s.lost,s.unsolved,s.missed,s.saved,s.timeout],[1,1,1,1,2,1])
  eq([s.earlyOnly,s.lateOnly,s.both,s.possible,s.recoverable],[1,1,1,5,3])
})
test('paired comparison keeps all seats on one map and agrees with frozen outcomes',()=>{
  const s=get(root,'summary'),test=get(root,'test')
  eq(digest(test),s.test.key)
  eq(compare(test,'delay','hex'),s.test.vsHex)
  eq(compare(test,'delay','base'),s.test.vsBase)
  eq(analyze(test,'delay'),s.test.delay)
  eq([s.test.delay.n,s.test.delay.possible,s.test.vsBase.all.a,s.test.vsBase.all.b],[432,266,141,139])
  assert.throws(()=>compare(test.slice(1),'delay','base'))
})
