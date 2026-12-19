import assert from 'node:assert/strict'
import test from 'node:test'
import {Script} from 'node:vm'
import {constants,setPriority} from 'node:os'
import {compile,pack} from '../scripts/mistvale-evolution-inlet-lance-web.mjs'
import {sample} from '../scripts/mistvale-evolution-inlet-lance-web-check.mjs'
import {runtime,audit} from '../scripts/mistvale-evolution-inlet-ladder-arena-game.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
test('the offline controller falls through to Shoal outside limited commander games',async()=>{
  const {code}=await compile()
  const api=new Script(code+'\n;stancePlayer').runInNewContext({})
  for(const victory of ['leaders','eliminate'])for(const actions of [0,1,2,3,4]){
    const config={victory,townLimits:{actions}},eligible=!!actions&&victory==='leaders'
    assert.equal(api.enabled(config),eligible)
    if(eligible)continue
    let builds=0
    const turn=api.wrap(()=>{builds++;return v=>v})()
    for(const round of [1,2,20,45,46]){
      const v={config,round}
      assert.equal(turn(v),v)
    }
    assert.equal(builds,1)
  }
  const bundle=await pack(true)
  assert.equal(bundle.manifest.promotion,false)
})
test('both closed SEARCH examples have an audited first volley in the expected round',()=>{
  const rt=runtime()
  try{
    for(const [j,seat,r] of [[14,3,23],[19,2,20]]){
      const {one,m,receipt,row}=sample(j,seat)
      assert.deepEqual(audit(rt,m,one,seat),receipt)
      assert.equal(row.first,r)
      assert.ok(row.fires>0)
    }
  }finally{rt.close()}
})
