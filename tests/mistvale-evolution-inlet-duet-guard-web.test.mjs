import test from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {size} from '../scripts/mistvale-evolution-inlet-rung-stop-policy.mjs'
import {publicModel,compile} from '../scripts/mistvale-evolution-inlet-duet-guard-web.mjs'

function sample(){
  const head=n=>({heads:Array.from({length:4},()=>Array(n).fill(.002)),mix:.2,penalty:1.4,margin:.03})
  return {duet:{attack:{...head(55),live:Array(33).fill(.002),maxLoss:.2,margin2:.04},
    space:head(50),gate:{weights:Array(12).fill(.004),mix:.4}},
    enabled:true,stance:head(34),stop:{threshold:.035,weights:Array(size).fill(.001)}}
}
test('the exporter rejects invalid stopping and formation inputs before bundling',()=>{
  assert.deepEqual(publicModel(sample()),sample())
  for(const change of [m=>m.stop=null,m=>m.stop.weights.pop(),m=>m.stop.weights[0]=Infinity,
    m=>m.stop.threshold=NaN,m=>m.stop.history=[],m=>m.duet.attack.search=[],
    m=>m.stance.heads[0].push(0),m=>m.enabled=1,m=>m.seed=1]){
    const model=sample()
    change(model)
    assert.throws(()=>publicModel(model))
  }
})
test('the browser dispatches a single original opening through the guarded wrapper',async()=>{
  const code=await compile(sample())
  const api=new Script(code+'\n;stancePlayer').runInNewContext({},
    {contextCodeGeneration:{strings:false,wasm:false}})
  assert.deepEqual(Object.keys(api),['wrap'])
  const end={kind:'end'},base=()=>({next:()=>end})
  let count=0
  const start=api.wrap(()=>{count++;return base})({}, {notify:assert.fail},base)
  assert.equal(start({}).next(),end)
  assert.equal(start({}).next(),end)
  assert.equal(count,1)
})
