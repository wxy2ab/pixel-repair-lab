import test from 'node:test'
import assert from 'node:assert/strict'
import {suggestion} from '../scripts/mistvale-evolution-estuary-rescue.mjs'

const quiet={out:9,attacks:0,duplicate:false,result:{win:false}}
const reached={...quiet,attacks:2}
test('each four-trial prefix contains two different executions per tempo, even after a win',()=>{
  for(const base of [{rounds:8},{rounds:13},{rounds:55,timeout:true}]){
    const plans=[],paid=[]
    for(let n=0;n<4;n++){
      plans.push(suggestion(base,paid))
      paid.push({...quiet,result:{win:true}})
    }
    assert.equal(plans[0].tempo,base.rounds<=9||base.timeout?'rush':'cover')
    for(const tempo of ['rush','cover']){
      const pair=plans.filter(t=>t.tempo===tempo)
      assert.equal(pair.length,2)
      assert.notEqual(pair[0].build.arm,pair[1].build.arm)
      assert.notEqual(pair[0].build.first,pair[1].build.first)
      assert.equal(pair[0].march,null)
      assert.ok(pair[1].march)
    }
  }
})
test('postmortem selects a scout and cover timing without changing past plans',()=>{
  const base={rounds:8},paid=[quiet,quiet],a=suggestion(base,paid)
  const b=suggestion(base,[quiet,{...reached,out:6}])
  assert.deepEqual([a.march.runner,a.guard,a.at],['bow','gather',8])
  assert.deepEqual([b.march.runner,b.guard,b.at],['fast','brace',5])
  assert.deepEqual(suggestion(base,paid),a)
  assert.equal(suggestion(base,[quiet,{...reached,duplicate:true}]).march.runner,'bow')
  assert.equal(suggestion(base,[quiet,{...reached,out:2}]).at,4)
})
