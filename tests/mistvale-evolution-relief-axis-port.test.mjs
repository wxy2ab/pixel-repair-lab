import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {kernel,pilot,route} from '../scripts/mistvale-evolution-relief-axis-port.mjs'
import {policy} from '../scripts/mistvale-evolution-relief-trial.mjs'

test('六种受支持的人数与胜利条件均遵循冻结试验规则',()=>{
  for(const victory of ['leaders','eliminate'])for(const sides of [2,3,4]){
    assert.equal(route(sides,victory),policy(sides,victory))
  }
  assert.equal(route(1,'leaders'),'shared')
  assert.equal(route(3,'story'),'shared')
})
test('初次判定分流，只有多人领主战回传一次选向诊断',()=>{
  for(const [sides,victory,target] of [[4,'leaders','flank'],[3,'leaders','flank'],
    [2,'leaders','budget'],[2,'eliminate','both'],[4,'eliminate','both']]){
    const seen=[],records=[],end={kind:'end'},intent={},bid={round:2,assignment:2,bids:[{side:2}]}
    const factory=(M,ctx,model,k,log)=>{
      assert.equal(model,intent)
      if(typeof k==='object')assert.equal(k.intent,true)
      seen.push(typeof k==='object'?'budget':k)
      return v=>{
        if(k==='flank'&&v.round===2)log.push(bid)
        return {next:()=>end}
      }
    }
    const dispatch=runInNewContext('('+pilot.toString()+')',{route,axis:factory,staged:factory,budget:factory})
    const start=dispatch({}, {},intent,t=>records.push(t))
    for(const round of [1,2,3]){
      const v={round,config:{sides,victory},get rng(){assert.fail('private')}}
      const driver=start(v)
      assert.equal(driver.next(),end)
      assert.equal(driver.next(),end)
    }
    assert.deepEqual(seen,[target])
    assert.deepEqual(records,target==='flank'?[bid]:[])
  }
})
test('自包含内核不读训练历史，非比赛场景回交 Shared',()=>{
  const src=kernel()
  // The view copier explicitly skips keys named rng and seed.
  assert.doesNotMatch(src,/\.(?:seed|rng)\b|\b(?:readFileSync|attempts|opponentPool|traceHash|readPanel|workerData)\b/)
  const start=runInNewContext(src+'\nstartSentry',{})
  const v={round:1,config:{}},end={kind:'end'}
  const fallback=live=>{assert.equal(live,v);return {next:()=>end}}
  assert.equal(start({},{fallback},{intent:[]})(v).next(v),end)
})
